// 네이버 뉴스 검색 (NAVER API HUB)
// https://api.ncloud-docs.com/docs/naver-api-hub-search-news

const ENDPOINT = 'https://naverapihub.apigw.ntruss.com/search/v1/news';

export function decode(s = '') {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hostOf(u) {
  try { return new URL(u).hostname.replace(/^www\.|^m\./, ''); } catch { return ''; }
}

async function searchOne(query) {
  const id = process.env.NAVER_CLIENT_ID;
  const secret = process.env.NAVER_CLIENT_SECRET;
  const url = `${ENDPOINT}?query=${encodeURIComponent(query)}&display=100&start=1&sort=date&format=json`;
  const r = await fetch(url, {
    headers: { 'X-NCP-APIGW-API-KEY-ID': id, 'X-NCP-APIGW-API-KEY': secret },
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw new Error(`naver_http_${r.status}: ${body.slice(0, 160)}`);
  }
  const j = await r.json();
  return (j.items || []).map((it) => {
    const link = it.originallink || it.link;
    return {
      title: decode(it.title),
      desc: decode(it.description),
      link,
      naverLink: it.link,
      source: hostOf(link),
      pubDate: new Date(it.pubDate).toISOString(),
      query,
    };
  });
}

// 검색어 여러 개를 10개씩 나눠 동시에 요청
export async function searchAll(queries) {
  const items = [];
  const errors = [];
  for (let i = 0; i < queries.length; i += 10) {
    const chunk = queries.slice(i, i + 10);
    const res = await Promise.allSettled(chunk.map(searchOne));
    res.forEach((r, k) => {
      if (r.status === 'fulfilled') items.push(...r.value);
      else errors.push(`${chunk[k]} → ${r.reason?.message || r.reason}`);
    });
  }
  return { items, errors };
}
