/**
 * 접속 지역에 맞춘 언어 (2026-12-28 대표 "접속지역이 해외이면 영어로 보이게").
 *   - 한국어 = 원래 주소(/guide), 영어 = /en 을 붙인 주소(/en/guide). 영어판이 있는 쪽은 아래 PAGES 뿐이다.
 *   - 한국 밖에서 온 사람이 PAGES 의 한국어 주소를 열면 영어 주소로 302. 언어 단추로 고른 값(쿠키 gt_lang)이 접속 지역보다 먼저다.
 *   - 검색 로봇·미리보기 로봇·지역을 모르는 접속은 옮기지 않는다 — 한국어 쪽도 그대로 색인된다(두 주소는 hreflang 이 잇는다).
 *   - ?lang=ko 가 붙은 주소는 어디서 열든 한국어 쪽을 준다 — 쿠키를 막은 브라우저에서도 한국어로 갈 수 있다.
 *   - 어떤 까닭이든 판단에 실패하면 원래 쪽을 그대로 준다.
 * redalert.red 의 server/lang.js 와 같은 규칙이다. 이 함수가 도는 주소는 _routes.json 이 정한다 — PAGES 를 바꾸면 거기도 같이 바꾼다
 * (fear_greed tests/test_english_pages.mjs 가 둘을 대조한다).
 * Cloudflare Pages 함수 안에서만 도는 코드라 이 언어로 쓴다.
 */
export const PAGES = ["/", "/guide", "/levels", "/faq", "/about", "/privacy", "/disclaimer"];
const BOT = /bot|crawl|spider|slurp|yeti|daum|preview|facebookexternalhit|facebot|embedly|lighthouse|headless|monitor|mediapartners|google-|-google|googleother|curl|wget|python|axios|node-fetch|go-http/i;

/** 영어 주소로 옮길 요청이면 그 주소, 아니면 null */
export function englishTarget(request, country) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  if (!PAGES.includes(url.pathname)) return null;
  if (url.searchParams.get("lang") === "ko") return null;
  const mode = request.headers.get("sec-fetch-mode");
  if (mode && mode !== "navigate") return null;
  const agent = request.headers.get("user-agent") || "";
  if (!agent || BOT.test(agent)) return null;
  const picked = (request.headers.get("cookie") || "").match(/(?:^|;\s*)gt_lang=(ko|en)(?:;|$)/)?.[1];
  const from = String(country || "").toUpperCase();
  const abroad = /^[A-Z]{2}$/.test(from) && from !== "XX" && from !== "KR";
  if (picked ? picked !== "en" : !abroad) return null;
  return "/en" + url.pathname + url.search;
}

export async function onRequest(context) {
  let target = null;
  try {
    target = englishTarget(context.request, context.request.cf?.country);
  } catch { /* 원래 쪽을 준다 */ }
  if (!target) return context.next();
  return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "private, no-store" } });
}
