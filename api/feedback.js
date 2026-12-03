// GET  /api/feedback → 지금까지의 표시 목록
// POST /api/feedback  { link, title, action: 'reject' | 'approve' | 'recat' | 'clear', cat? }
//   reject  : 관련 없는 기사 → 화면에서 숨김
//   approve : 맞는 기사로 확인
//   recat   : 카테고리 바꾸기 (cat 필수)
//   clear   : 표시 취소
// 팀원 모두에게 똑같이 반영됩니다(저장소 연결 필요).

import { CATEGORIES } from './_lib/config.js';
import { hgetall, hset, hdel, kvConfigured } from './_lib/store.js';

const CAT_IDS = new Set(CATEGORIES.map((c) => c.id));

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      const { link, title = '', action, cat } = await readBody(req);
      if (!link || typeof link !== 'string' || !/^https?:\/\//.test(link)) {
        return res.status(400).json({ error: 'link가 필요해요' });
      }
      if (action === 'clear') {
        await hdel('fb', link);
      } else if (action === 'reject' || action === 'approve' || (action === 'recat' && CAT_IDS.has(cat))) {
        await hset('fb', { [link]: { action, cat: action === 'recat' ? cat : undefined, title: String(title).slice(0, 200), at: new Date().toISOString() } });
      } else {
        return res.status(400).json({ error: 'action이 올바르지 않아요' });
      }
      return res.status(200).json({ ok: true, kvConfigured });
    }
    const all = await hgetall('fb');
    const list = Object.entries(all).map(([link, v]) => ({ link, ...v }));
    res.status(200).json({
      feedback: {
        approved: list.filter((x) => x.action === 'approve'),
        rejected: list.filter((x) => x.action === 'reject'),
        corrections: list.filter((x) => x.action === 'recat'),
      },
      kvConfigured,
    });
  } catch (e) {
    res.status(500).json({ error: e.message, kvConfigured });
  }
}
