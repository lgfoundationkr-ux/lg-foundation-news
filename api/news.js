// GET /api/news            → 저장된 최신 결과 (REFRESH_MIN분이 지났으면 새로 수집)
// GET /api/news?refresh=1  → 지금 새로 수집 (단, 직전 수집 후 5분 이내면 저장된 결과)

import { createHash } from 'node:crypto';
import { CATEGORIES, QUERIES, RULES, EXCLUDE, WINDOW_DAYS, REFRESH_MIN } from './_lib/config.js';
import { searchAll } from './_lib/naver.js';
import { aiFilter, isGeminiConfigured } from './_lib/gemini.js';
import { getJSON, setJSON, hgetall, hset, kvConfigured } from './_lib/store.js';

const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);
export const kstDate = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

export function classify(title, desc) {
  const text = `${title} ${desc}`;
  if (EXCLUDE.test(text)) return null;
  for (const [cat, re, scope] of RULES) if (re.test(scope === 'title' ? title : text)) return cat;
  return null;
}

// 제목 글자 2개씩 묶어 겹치는 정도로 같은 소식을 묶습니다
function grams(t) {
  const s = t.replace(/\[[^\]]*\]|\([^)]*\)|[^0-9A-Za-z가-힣]/g, '');
  const g = new Set();
  for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2));
  return g;
}
function similar(a, b) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / Math.min(a.size, b.size);
}

export function cluster(articles) {
  const sorted = [...articles].sort((a, b) => b.pubDate.localeCompare(a.pubDate));
  const groups = [];
  for (const a of sorted) {
    const g = grams(a.title);
    const t = Date.parse(a.pubDate);
    const hit = groups.find((c) => c.cat === a.cat && Math.abs(c.t - t) < 3 * 864e5 && similar(c.g, g) >= 0.6);
    if (hit) hit.items.push(a);
    else groups.push({ cat: a.cat, g, t, items: [a] });
  }
  return groups.map(({ cat, items }) => {
    const [head, ...rest] = items;
    const sources = new Set(items.map((x) => x.source));
    return {
      id: hash(head.link), cat, title: head.title, desc: head.desc, link: head.link,
      source: head.source, pubDate: head.pubDate, outlets: sources.size,
      related: rest.map((x) => ({ title: x.title, link: x.link, source: x.source, pubDate: x.pubDate })),
    };
  });
}

async function collect() {
  if (!process.env.NAVER_CLIENT_ID || !process.env.NAVER_CLIENT_SECRET) {
    throw Object.assign(new Error('NAVER_CLIENT_ID / NAVER_CLIENT_SECRET이 설정되지 않았어요. Vercel → Settings → Environment Variables에서 넣은 뒤 Redeploy 해주세요.'), { code: 'naver_not_configured' });
  }
  const { items, errors } = await searchAll(QUERIES);
  if (!items.length && errors.length) {
    throw Object.assign(new Error(errors[0]), { code: 'naver_failed' });
  }
  const since = Date.now() - WINDOW_DAYS * 864e5;
  const seen = new Map();
  for (const it of items) {
    if (!it.link || Date.parse(it.pubDate) < since) continue;
    if (!seen.has(it.link)) seen.set(it.link, it);
  }
  const naverTotal = seen.size;

  const matched = [];
  for (const a of seen.values()) {
    const cat = classify(a.title, a.desc);
    if (cat) matched.push({ ...a, cat });
  }

  // (선택) AI 판정 — 판정 결과는 저장해 두고 재사용
  const cache = (await getJSON('ai:verdicts')) || {};
  const { verdicts, stat } = await aiFilter(matched, cache);
  Object.assign(cache, verdicts);
  const keepLinks = new Set(matched.map((a) => a.link));
  for (const k of Object.keys(cache)) if (!keepLinks.has(k)) delete cache[k];
  if (Object.keys(verdicts).length) await setJSON('ai:verdicts', cache);

  const kept = matched.filter((a) => cache[a.link] !== 0);
  const news = cluster(kept);

  // 날짜별·카테고리별 기사 수를 추이 기록에 저장
  const days = {};
  for (const a of kept) {
    const d = kstDate(a.pubDate);
    days[d] = days[d] || {};
    days[d][a.cat] = (days[d][a.cat] || 0) + 1;
  }
  await hset('trend', days);

  return {
    fetchedAt: new Date().toISOString(),
    news,
    stats: { naverTotal, matched: matched.length, kept: kept.length, aiRejected: matched.length - kept.length },
    collect: { queries: QUERIES.length, failed: errors.length, errors: errors.slice(0, 5) },
    ai: { configured: isGeminiConfigured(), ...stat },
  };
}

function applyFeedback(data, fb) {
  const news = [];
  for (const n of data.news) {
    const f = fb[n.link];
    if (f?.action === 'reject') continue;
    news.push(f?.action === 'recat' && f.cat ? { ...n, cat: f.cat, recat: true } : { ...n, approved: f?.action === 'approve' });
  }
  return { ...data, news };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let data = null;
  let error = null;
  try {
    data = await getJSON('news:latest');
    const age = data ? Date.now() - Date.parse(data.fetchedAt) : Infinity;
    const force = req.query?.refresh === '1' && age > 5 * 60 * 1000;
    if (force || age > REFRESH_MIN * 60 * 1000) {
      try {
        data = await collect();
        await setJSON('news:latest', data);
      } catch (e) {
        error = { code: e.code || 'collect_failed', message: e.message };
      }
    }
  } catch (e) {
    error = { code: 'store_failed', message: e.message };
  }

  let fb = {};
  try { fb = await hgetall('fb'); } catch { /* 피드백 없이 진행 */ }

  res.status(200).json({
    ...(data ? applyFeedback(data, fb) : { news: [], fetchedAt: null }),
    categories: CATEGORIES,
    windowDays: WINDOW_DAYS,
    refreshMin: REFRESH_MIN,
    kvConfigured,
    error,
  });
}
