# Foundation Impact Daily — LG공익재단 뉴스 브리핑

네이버 뉴스 검색(NAVER API HUB)으로 LG 재단·사업장 11곳과 경쟁 재단 3곳의 기사를 모아,
사업장별로 분류해 보여주는 사이트입니다. Vercel에 올려서 씁니다.

## 구성

| 파일 | 하는 일 |
|---|---|
| `index.html` | 화면 |
| `api/news.js` | 네이버에서 기사 수집 → 분류 → 같은 소식 묶기 (30분마다 새로 수집) |
| `api/trend.js` | 날짜별 보도량 기록 |
| `api/feedback.js` | "관련 없음 / 카테고리 변경" 표시 저장 (팀 전체에 반영) |
| `api/_lib/config.js` | **검색어·분류 규칙·카테고리** — 수정은 대부분 여기서 |

## Vercel 환경변수 (Settings → Environment Variables)

| 이름 | 값 | 필수 |
|---|---|---|
| `NAVER_CLIENT_ID` | NAVER API HUB 인증 정보의 Client ID (API 키 ID) | 필수 |
| `NAVER_CLIENT_SECRET` | NAVER API HUB 인증 정보의 Client Secret (API 키) | 필수 |
| `GEMINI_API_KEY` | Google AI Studio API 키 — 없으면 키워드 규칙만으로 분류 | 선택 |
| `GEMINI_MODEL` | 기본 `gemini-3.5-flash-lite` | 선택 |
| `WINDOW_DAYS` | 화면에 보여줄 기간(일), 기본 30 | 선택 |
| `REFRESH_MIN` | 다시 수집하기까지 간격(분), 기본 30 | 선택 |

저장소는 Vercel → Storage → Upstash (Redis)를 프로젝트에 연결하면
`KV_REST_API_URL`, `KV_REST_API_TOKEN`이 자동으로 들어갑니다.

## 네이버 호출량

검색어 22개 × 30분마다 = 하루 최대 약 1,056회 (하루 한도 25,000회의 약 4%).
누가 화면을 열었을 때만 수집하므로 실제로는 더 적습니다.

## 검색어·분류를 바꾸려면

`api/_lib/config.js`의 `QUERIES`(검색어)와 `RULES`(분류 규칙)를 고친 뒤
GitHub에 다시 올리면 Vercel이 자동으로 다시 배포합니다.
