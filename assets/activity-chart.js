/* ══════════════════════════════════════════════════════════════════════════
   활동량 추이 차트 (activity-chart.js)

   일별 투자자 활동량을 평소 대비 지수(100 = 같은 요일 최근 4주 중앙값)로 그린다.
   사용법:
     <script src="assets/activity-chart.js" data-mount="#activity-slot" defer></script>
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const SCRIPT = document.currentScript;
  const DATA_SRC = (SCRIPT && SCRIPT.dataset.src) || "data.json";
  const MOUNT_SEL = (SCRIPT && SCRIPT.dataset.mount) || "";

  const DISPLAY_DAYS = 60;
  const CLAMP_INDEX = 300;
  const HOT_INDEX = 150;
  const QUIET_INDEX = 70;

  const VIEW_W = 360;
  const VIEW_H = 104;

  const _rootStyle = (() => { try { return getComputedStyle(document.documentElement); } catch (_) { return null; } })();
  const tok = (name) => ((_rootStyle && _rootStyle.getPropertyValue(name)) || "").trim() || "currentColor";
  const COLOR_HOT = tok("--red");
  const COLOR_WARM = tok("--orange");
  const COLOR_NORMAL = tok("--calm");
  const COLOR_QUIET = tok("--quiet");

  const CSS = `
#activity-section{display:flex;flex-direction:column;height:100%;}
.act-wrap{position:relative;margin-top:6px;flex:1;display:flex;align-items:flex-end;}
.act-svg{width:100%;height:112px;display:block;overflow:visible;}
.act-bar{transition:opacity .15s ease;cursor:pointer;}
.act-bar:hover{opacity:.78;}
.act-axis{display:flex;justify-content:space-between;font-size:11.5px;color:var(--dim);margin-top:6px;font-variant-numeric:tabular-nums;}
.act-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:var(--dim);margin-top:10px;}
.act-legend span{display:inline-flex;align-items:center;gap:5px;}
.act-dot{width:8px;height:8px;border-radius:2px;display:inline-block;}
.act-note{font-size:12px;color:var(--dim);margin-top:10px;line-height:1.55;word-break:keep-all;}
.act-tip{position:absolute;pointer-events:none;background:var(--tooltip-bg);border:0;
  border-radius:6px;padding:6px 10px;font-size:11.5px;font-weight:600;color:var(--on-accent);white-space:nowrap;
  opacity:0;transition:opacity .12s;z-index:5;box-shadow:var(--shadow-tooltip);}
.act-tip.on{opacity:1;}
`;

  function barColor(index) {
    if (index >= HOT_INDEX) return COLOR_HOT;
    if (index >= 110) return COLOR_WARM;
    if (index >= QUIET_INDEX) return COLOR_NORMAL;
    return COLOR_QUIET;
  }

  function mountPoint() {
    if (MOUNT_SEL) {
      const el = document.querySelector(MOUNT_SEL);
      if (el) return { parent: el, before: null };
    }
    const app = document.querySelector("#app") || document.body;
    const footer = app.querySelector("footer");
    return { parent: app, before: footer };
  }

  function render(activity) {
    if (!Array.isArray(activity) || activity.length < 7) return;

    const rows = activity.slice(-DISPLAY_DAYS);

    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    const section = document.createElement("section");
    section.className = "card";
    section.id = "activity-section";
    section.innerHTML = `
      <div class="card-head">
        <h3 class="section-title">투자자 활동량 추이</h3>
        <span class="card-kicker mono">최근 ${rows.length}일</span>
      </div>
      <p class="bt-sub">
        평소(같은 요일 최근 4주 중앙값) 대비 활동량 지수 · 100 = 평소 수준
      </p>
      <div class="act-wrap">
        <svg class="act-svg" id="act-svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" preserveAspectRatio="none"></svg>
        <div class="act-tip" id="act-tip"></div>
      </div>
      <div class="act-axis"><span id="act-from"></span><span id="act-to"></span></div>
      <div class="act-legend">
        <span><i class="act-dot" style="background:${COLOR_HOT}"></i>급증 (150%+)</span>
        <span><i class="act-dot" style="background:${COLOR_WARM}"></i>활발</span>
        <span><i class="act-dot" style="background:${COLOR_NORMAL}"></i>평소</span>
        <span><i class="act-dot" style="background:${COLOR_QUIET}"></i>한산</span>
      </div>
      <p class="act-note">
        급증은 대체로 급락·급등 같은 큰 장세 변동에 대한 반응입니다. 방향(공포·탐욕)은 알려 주지 않으므로 공탐지수와 함께 보세요.
      </p>`;

    const mp = mountPoint();
    if (mp.before) mp.parent.insertBefore(section, mp.before);
    else mp.parent.appendChild(section);

    const svg = section.querySelector("#act-svg");
    const tip = section.querySelector("#act-tip");
    const NS = "http://www.w3.org/2000/svg";

    const n = rows.length;
    const slot = VIEW_W / n;
    const barW = Math.max(1.5, slot * 0.68);
    const scale = (idx) => (Math.min(idx, CLAMP_INDEX) / CLAMP_INDEX) * VIEW_H;

    const baseY = VIEW_H - scale(100);
    const line = document.createElementNS(NS, "line");
    line.setAttribute("x1", 0); line.setAttribute("x2", VIEW_W);
    line.setAttribute("y1", baseY); line.setAttribute("y2", baseY);
    line.setAttribute("stroke", tok("--dim"));
    line.setAttribute("stroke-width", "1");
    line.setAttribute("stroke-dasharray", "3 3");
    line.setAttribute("vector-effect", "non-scaling-stroke");
    svg.appendChild(line);

    rows.forEach((row, i) => {
      const h = Math.max(2, scale(row.index));
      const rect = document.createElementNS(NS, "rect");
      rect.setAttribute("class", "act-bar");
      rect.setAttribute("x", i * slot + (slot - barW) / 2);
      rect.setAttribute("y", VIEW_H - h);
      rect.setAttribute("width", barW);
      rect.setAttribute("height", h);
      rect.setAttribute("fill", barColor(row.index));
      rect.setAttribute("rx", "1.5");
      svg.appendChild(rect);

      if (row.index > CLAMP_INDEX) {
        const cut = document.createElementNS(NS, "rect");
        cut.setAttribute("x", i * slot + (slot - barW) / 2);
        cut.setAttribute("y", 4);
        cut.setAttribute("width", barW);
        cut.setAttribute("height", 2);
        cut.setAttribute("fill", tok("--card"));
        cut.setAttribute("pointer-events", "none");
        svg.appendChild(cut);
      }

      const show = () => {
        const wrap = section.querySelector(".act-wrap");
        const wr = wrap.getBoundingClientRect();
        const br = rect.getBoundingClientRect();
        tip.textContent = row.date + " · 평소의 " + row.index + "%";
        tip.classList.add("on");
        const x = br.left - wr.left + br.width / 2;
        tip.style.left = Math.max(0, Math.min(wr.width - tip.offsetWidth, x - tip.offsetWidth / 2)) + "px";
        tip.style.top = Math.max(0, br.top - wr.top - 28) + "px";
      };
      const hide = () => tip.classList.remove("on");

      rect.addEventListener("mouseenter", show);
      rect.addEventListener("mouseleave", hide);
      rect.addEventListener("touchstart", show, { passive: true });
      rect.addEventListener("touchend", hide);
    });

    section.querySelector("#act-from").textContent = rows[0].date;
    section.querySelector("#act-to").textContent = rows[n - 1].date;
  }

  function init() {
    fetch(DATA_SRC, { cache: "no-cache" })
      .then((r) => r.json())
      .then((d) => render(d && d.activity))
      .catch(() => {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
