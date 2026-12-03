// 저장소(Upstash Redis, Vercel Storage에서 연결) — REST 방식이라 별도 패키지가 필요 없습니다.
// 연결하지 않으면 서버 메모리만 쓰고, 추이·피드백은 저장되지 않습니다.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const kvConfigured = Boolean(URL_ && TOKEN);

const mem = globalThis.__lgfMem || (globalThis.__lgfMem = new Map());

async function cmd(...args) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`kv_http_${r.status}`);
  const j = await r.json();
  if (j.error) throw new Error(`kv_${j.error}`);
  return j.result;
}

export async function getJSON(key) {
  if (!kvConfigured) return mem.has(key) ? mem.get(key) : null;
  const v = await cmd('GET', key);
  return v ? JSON.parse(v) : null;
}

export async function setJSON(key, value, ttlSec) {
  if (!kvConfigured) { mem.set(key, value); return; }
  const args = ['SET', key, JSON.stringify(value)];
  if (ttlSec) args.push('EX', String(ttlSec));
  await cmd(...args);
}

// 해시: 필드마다 JSON 값
export async function hgetall(key) {
  if (!kvConfigured) return { ...(mem.get(key) || {}) };
  const arr = (await cmd('HGETALL', key)) || [];
  const out = {};
  for (let i = 0; i < arr.length; i += 2) {
    try { out[arr[i]] = JSON.parse(arr[i + 1]); } catch { out[arr[i]] = arr[i + 1]; }
  }
  return out;
}

export async function hset(key, obj) {
  const entries = Object.entries(obj);
  if (!entries.length) return;
  if (!kvConfigured) { mem.set(key, { ...(mem.get(key) || {}), ...obj }); return; }
  const args = ['HSET', key];
  for (const [f, v] of entries) args.push(f, JSON.stringify(v));
  await cmd(...args);
}

export async function hdel(key, field) {
  if (!kvConfigured) { const o = mem.get(key) || {}; delete o[field]; mem.set(key, o); return; }
  await cmd('HDEL', key, field);
}
