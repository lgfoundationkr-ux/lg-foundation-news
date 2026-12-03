// (선택) Gemini로 '정말 이 재단·사업장 이야기인지' 한 번 더 거릅니다.
// GEMINI_API_KEY가 없으면 이 단계는 건너뛰고 키워드 규칙만 씁니다.
// 무료 한도(429)에 걸리면 60분 쉬고, 그동안은 키워드 규칙만 씁니다.

import { GEMINI_MODEL, CATEGORIES } from './config.js';
import { getJSON, setJSON } from './store.js';

const BATCH = 40;
const MAX_BATCHES = 6; // 한 번 수집할 때 최대 240건까지 새로 판정 (나머지는 다음 수집 때)

export const isGeminiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

async function judge(batch) {
  const names = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.name]));
  const lines = batch.map((a, i) => `${i}. [${names[a.cat]}] ${a.title} — ${a.desc.slice(0, 120)}`).join('\n');
  const prompt =
    '당신은 LG공익재단 홍보팀의 뉴스 모니터링 담당입니다. 다음은 키워드로 모은 뉴스입니다.\n' +
    '대괄호 안의 기관(재단·사업장·대학)이 기사의 중심 주제이거나, 그 기관의 사업·행사·공연·전시·교육·인사·수상이 ' +
    '기사의 주요 내용이면 true로 판정하세요.\n' +
    '다음은 false입니다: 여러 소식을 모은 기사에서 한 줄만 언급, 관광지·장소 목록 중 하나로만 언급, ' +
    '주식·지분·재산 기사에서 주주로만 언급, 다른 기관 기사에 이름만 스치듯 등장.\n' +
    '애매하면 false로 판정하세요.\n' +
    '반드시 JSON 배열만 출력: [{"i":0,"ok":true}, ...]\n\n' + lines;

  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    },
  );
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    const e = new Error(`gemini_http_${r.status}: ${body.slice(0, 160)}`);
    e.status = r.status;
    throw e;
  }
  const j = await r.json();
  const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '[]';
  const arr = JSON.parse(text.replace(/^```(json)?|```$/g, '').trim());
  const out = {};
  for (const x of arr) if (batch[x.i]) out[batch[x.i].link] = x.ok ? 1 : 0;
  return out;
}

// cache: { [link]: 1|0 } — 이미 판정한 기사는 다시 묻지 않음
export async function aiFilter(articles, cache) {
  const stat = { cached: 0, fresh: 0, judged: 0, skipped: 0, error: null };
  const todo = [];
  for (const a of articles) {
    if (a.link in cache) stat.cached++;
    else todo.push(a);
  }
  stat.fresh = todo.length;
  if (!isGeminiConfigured() || !todo.length) return { verdicts: {}, stat };

  const cool = await getJSON('ai:cooldown');
  if (cool && Date.now() < cool.until) {
    stat.error = `쉬는 중(${new Date(cool.until).toISOString()}까지): ${cool.reason}`;
    stat.skipped = todo.length;
    return { verdicts: {}, stat };
  }

  const verdicts = {};
  for (let b = 0; b < Math.min(MAX_BATCHES, Math.ceil(todo.length / BATCH)); b++) {
    const batch = todo.slice(b * BATCH, (b + 1) * BATCH);
    try {
      Object.assign(verdicts, await judge(batch));
      stat.judged += batch.length;
    } catch (e) {
      stat.error = e.message;
      if (e.status === 429 || e.status === 403) {
        await setJSON('ai:cooldown', { until: Date.now() + 60 * 60 * 1000, reason: e.message.slice(0, 120) }, 3600);
      }
      break;
    }
  }
  stat.skipped = todo.length - stat.judged;
  return { verdicts, stat };
}
