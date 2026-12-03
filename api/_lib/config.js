// ─────────────────────────────────────────────────────────────
// 검색어와 분류 규칙 — 대부분의 수정은 이 파일에서만 하면 됩니다.
//
// CATEGORIES: 화면 탭 순서대로. group 'lg' = 우리 사업장, 'comp' = 경쟁 재단
// QUERIES:    네이버 뉴스 검색어. 검색어 하나 = 수집 1회 호출(최신 100건)
// RULES:      기사 제목+요약에 아래 패턴이 있으면 그 카테고리로 분류.
//             위에서부터 차례로 검사하므로 더 구체적인 것을 위에 둡니다.
//             (예: '화담채'를 '화담숲'보다, '연암공대'를 '연암대'보다 먼저)
//             어느 규칙에도 맞지 않는 기사는 버립니다.
//             세 번째 칸에 'title'을 쓰면 '제목'에 있을 때만 인정합니다
//             (요약에 이름만 스치듯 나오는 관광·지역소식 기사를 거르기 위해)
// ─────────────────────────────────────────────────────────────

export const CATEGORIES = [
  { id: 'yeonam',     name: '연암문화재단',      emoji: '🎭', group: 'lg' },
  { id: 'sangrok',    name: '상록재단',          emoji: '🌿', group: 'lg' },
  { id: 'hakwon',     name: '연암학원',          emoji: '🏫', group: 'lg' },
  { id: 'artcenter',  name: 'LG아트센터',        emoji: '🎼', group: 'lg' },
  { id: 'dlseoul',    name: '디스커버리랩 서울', emoji: '🤖', group: 'lg' },
  { id: 'dlbusan',    name: '디스커버리랩 부산', emoji: '🛰️', group: 'lg' },
  { id: 'ailab',      name: '찾아가는 AI랩',     emoji: '🚐', group: 'lg' },
  { id: 'hwadam',     name: '화담숲',            emoji: '🌳', group: 'lg' },
  { id: 'hwadamchae', name: '화담채',            emoji: '🏠', group: 'lg' },
  { id: 'yonam',      name: '연암대학교',        emoji: '🌾', group: 'lg' },
  { id: 'yit',        name: '연암공과대학교',    emoji: '⚙️', group: 'lg' },
  { id: 'samsung',    name: '삼성문화재단',      emoji: '🏛️', group: 'comp' },
  { id: 'sk',         name: 'SK행복나눔재단',    emoji: '🤝', group: 'comp' },
  { id: 'hyundai',    name: '현대차 정몽구 재단', emoji: '🚗', group: 'comp' },
];

export const QUERIES = [
  // LG 재단·사업장
  'LG연암문화재단', 'LG공익재단', 'LG상록재단', 'LG연암학원',
  'LG아트센터', 'LG디스커버리랩', '디스커버리랩 부산', '디스커버리랩 서울',
  '찾아가는 AI랩', '찾아가는 AI 랩',
  '화담숲', '화담채',
  '연암대학교', '연암대', '연암공과대학교', '연암공대',
  // 경쟁 재단
  '삼성문화재단', '리움미술관',
  'SK행복나눔재단', '행복나눔재단',
  '현대차 정몽구 재단', '정몽구재단',
];

export const RULES = [
  ['hwadamchae', /화담채/],
  ['ailab',      /찾아가는\s*AI\s*랩/i],
  ['dlbusan',    /디스커버리\s*랩[^.]{0,30}부산|부산[^.]{0,30}디스커버리\s*랩/],
  ['dlseoul',    /디스커버리\s*랩/],
  ['artcenter',  /LG\s*아트센터|엘지아트센터/i],
  ['hwadam',     /화담숲/],
  ['yit',        /연암공과대|연암공대/],
  ['yonam',      /연암대(학교)?(?!학원)/, 'title'],
  ['hakwon',     /연암학원/, 'title'],
  ['sangrok',    /상록재단/],
  ['yeonam',     /연암문화재단|LG\s*공익재단/i],
  ['samsung',    /삼성문화재단/],
  ['samsung',    /(^|[^가-힣])리움(\s*미술관|[^가-힣]|$)|호암미술관/, 'title'],
  ['sk',         /행복나눔재단/],
  ['hyundai',    /정몽구\s*재단/],
];

// 제목·요약에 이 단어가 있으면 버립니다 (광고·부고·운세 등 잡음)
export const EXCLUDE = /부고|운세|오늘의 날씨|\[포토\]\s*$|주식부호|지분가치|지분 ?매도|주식 ?증여|상속세/;

export const WINDOW_DAYS = Number(process.env.WINDOW_DAYS || 30);   // 화면에 보여줄 기간
export const REFRESH_MIN = Number(process.env.REFRESH_MIN || 30);   // 이 시간(분)이 지나야 네이버에 다시 요청
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
