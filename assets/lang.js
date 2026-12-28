/* 언어 단추 (2026-12-28) — 고른 언어를 쿠키 gt_lang 에 1년 적어 둔다. functions/_middleware.js 가 접속 지역보다 먼저 본다.
   한국어로 가는 링크에는 ?lang=ko 가 붙어 있어 쿠키를 막은 브라우저에서도 옮겨 간다. 쿠키가 적혔으면 주소에서 그 꼬리를 뗀다. */
(function () {
  "use strict";
  try {
    var url = new URL(location.href);
    if (url.searchParams.get("lang") === "ko" && /(?:^|;\s*)gt_lang=ko(?:;|$)/.test(document.cookie)) {
      url.searchParams.delete("lang");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
  } catch (err) { /* 옛 브라우저 */ }
  document.addEventListener("click", function (e) {
    var link = e.target && e.target.closest ? e.target.closest("a[data-lang]") : null;
    var lang = link && link.getAttribute("data-lang");
    if (lang !== "ko" && lang !== "en") return;
    try { document.cookie = "gt_lang=" + lang + "; path=/; max-age=31536000; samesite=lax; secure"; } catch (err) { /* 쿠키를 막은 브라우저 */ }
  }, true);
})();
