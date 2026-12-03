// GET /api/trend → { history: { 'YYYY-MM-DD': { 카테고리id: 기사수 } }, kvConfigured }
// 기록은 /api/news가 수집할 때마다 쌓입니다. 저장소(Upstash)를 연결해야 날짜가 계속 쌓여요.

import { hgetall, kvConfigured } from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const history = await hgetall('trend');
    res.status(200).json({ history, kvConfigured });
  } catch (e) {
    res.status(200).json({ history: {}, kvConfigured, error: e.message });
  }
}
