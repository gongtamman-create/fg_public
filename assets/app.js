/* ══════════════════════════════════════════
   개미공탐지수 — app.js
   순수 Vanilla JS · SVG 게이지/차트 · Firebase 연동 준비
   ══════════════════════════════════════════ */
(function () {
  "use strict";

  const _raw$ = (s) => document.querySelector(s);
  const _noop = new Proxy({}, { get: () => () => {}, set: () => true });
  const $ = (s) => _raw$(s) || _noop;
  const $$ = (s) => document.querySelectorAll(s);
  let DATA = null;
  let calendarMonth = null; // 현재 표시 중인 월 (YYYY-MM)

  /* 색은 assets/style.css 의 :root 한 곳에서 정한다 — 여기서는 그 값을 읽기만 한다(2026-12-08).
     값을 못 읽으면 글자색(currentColor)을 따른다. */
  const _rootStyle = (() => { try { return getComputedStyle(document.documentElement); } catch (_) { return null; } })();
  const tok = (name) => ((_rootStyle && _rootStyle.getPropertyValue(name)) || "").trim() || "currentColor";
  const C = {
    red: tok("--red"), redSoft: tok("--red-soft"),
    orange: tok("--orange"), orangeSoft: tok("--orange-soft"),
    yellow: tok("--yellow"), yellowSoft: tok("--yellow-soft"),
    green: tok("--green"), greenSoft: tok("--green-soft"),
    greenDark: tok("--green-dark"), blue: tok("--blue"), dim: tok("--dim"), line: tok("--card-border"),
    track: tok("--track"), cool: tok("--cool"), mild: tok("--mild"), warm: tok("--warm"),
  };

  /* ════════════════════════════════════════
     등급 판정
     ════════════════════════════════════════ */
  function getGrade(score) {
    if (score == null) return { label: "--", color: C.dim, bg: "var(--bg2)" };
    if (score <= 20) return { label: "극단적 공포", color: C.red, bg: C.redSoft };
    if (score <= 40) return { label: "공포", color: C.orange, bg: C.orangeSoft };
    if (score <= 60) return { label: "중립", color: C.yellow, bg: C.yellowSoft };
    if (score <= 80) return { label: "탐욕", color: C.green, bg: C.greenSoft };
    return { label: "극단적 탐욕", color: C.greenDark, bg: C.greenSoft };
  }


  function scoreColor(score) {
    return getGrade(score).color;
  }

  /* ════════════════════════════════════════
     SVG 게이지
     ════════════════════════════════════════ */
  const GAUGE_CX = 140, GAUGE_CY = 155, GAUGE_R = 120;
  // 눈금의 양 끝(0점·100점)이 그림 틀(높이 170) 안에 들어오게 거의 반원으로 둔다 — 0.8π~0.2π 였을 때는
  // 11점 아래·89점 위에서 바늘이 틀 밖(y=225)으로 나가 보이지 않았다(2026-12-08).
  const START_ANGLE = Math.PI * 0.985;
  const END_ANGLE = Math.PI * 0.015;
  const ARC_SPAN = (2 * Math.PI) - (START_ANGLE - END_ANGLE);

  function polarToXY(cx, cy, r, angle) {
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  }

  function describeArc(cx, cy, r, startAngle, endAngle) {
    const start = polarToXY(cx, cy, r, startAngle);
    const end = polarToXY(cx, cy, r, endAngle);
    const sweep = endAngle - startAngle;
    const large = sweep > Math.PI ? 1 : 0;
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`;
  }

  function initGauge() {
    const bgPath = describeArc(GAUGE_CX, GAUGE_CY, GAUGE_R, START_ANGLE, START_ANGLE + ARC_SPAN);
    $("#gauge-bg").setAttribute("d", bgPath);
    $("#gauge-arc").setAttribute("d", bgPath);
    // 니들 초기 위치
    const pos = polarToXY(GAUGE_CX, GAUGE_CY, GAUGE_R, START_ANGLE);
    $("#gauge-needle").setAttribute("cx", pos.x);
    $("#gauge-needle").setAttribute("cy", pos.y);
    $("#gauge-needle-inner").setAttribute("cx", pos.x);
    $("#gauge-needle-inner").setAttribute("cy", pos.y);
  }

  let _lastGaugeScore = 0;
  function animateGauge(targetScore) {
    const grade = getGrade(targetScore);
    let current = _lastGaugeScore;
    const startScore = _lastGaugeScore;
    _lastGaugeScore = targetScore;
    const duration = 1200;
    const startTime = performance.now();

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      current = startScore + (targetScore - startScore) * easeOut(progress);

      // 활성 아크
      const currentAngle = START_ANGLE + (current / 100) * ARC_SPAN;
      const activePath = describeArc(GAUGE_CX, GAUGE_CY, GAUGE_R, START_ANGLE, currentAngle);
      const activeEl = $("#gauge-active");
      activeEl.setAttribute("d", activePath);
      activeEl.setAttribute("stroke", scoreColor(current));

      // 니들
      const pos = polarToXY(GAUGE_CX, GAUGE_CY, GAUGE_R, currentAngle);
      $("#gauge-needle").setAttribute("cx", pos.x);
      $("#gauge-needle").setAttribute("cy", pos.y);
      $("#gauge-needle-inner").setAttribute("cx", pos.x);
      $("#gauge-needle-inner").setAttribute("cy", pos.y);
      $("#gauge-needle-inner").setAttribute("fill", scoreColor(current));

      // 숫자
      $("#gauge-score").textContent = Math.round(current);
      $("#gauge-score").style.color = scoreColor(current);

      if (progress < 1) requestAnimationFrame(step);
      else {
        const gradeEl = $("#gauge-grade");
        gradeEl.textContent = grade.label;
        gradeEl.style.color = grade.color;
        if (grade.bg && grade.bg !== "currentColor") gradeEl.style.background = grade.bg;
        gradeEl.style.borderColor = grade.color;
      }
    }

    requestAnimationFrame(step);
  }

  /* ════════════════════════════════════════
     데이터 로드 & 렌더
     ════════════════════════════════════════ */
  async function loadData() {
    try {
      const res = await fetch("data.json?v=" + Date.now());
      DATA = await res.json();
      render();
    } catch (e) {
      $("#updated").textContent = "갱신 정보를 불러오지 못함";
      showLoadError();
    }
  }

  // 불러오지 못했을 때: 숫자 자리에 '--' 만 남기지 않고 무엇이 안 됐는지와 다시 시도 단추를 보인다.
  function showLoadError() {
    if (document.getElementById("load-error")) return;
    const box = document.createElement("div");
    box.id = "load-error";
    box.className = "state-note";
    box.setAttribute("role", "alert");
    box.innerHTML = '<p class="state-note__title">지수를 불러오지 못했습니다</p>' +
      '<p class="state-note__body">잠시 뒤 다시 시도해 주세요. 네트워크가 불안정하면 생길 수 있습니다.</p>' +
      '<button type="button">다시 시도</button>';
    box.querySelector("button").addEventListener("click", () => { box.remove(); loadData(); });
    const layout = document.querySelector(".layout");
    if (layout && layout.parentNode) layout.parentNode.insertBefore(box, layout);
    else document.body.insertBefore(box, document.body.firstChild);
    const g = $("#gauge-grade"); if (g) g.textContent = "자료 없음";
  }

  /* ── 타임스탬프 파싱 & 상대 갱신 시각(방어적) ── */
  function parseTimestamp(raw) {
    if (typeof raw !== "string") return null;
    const s = raw.trim();
    if (!s) return null;
    const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)
      ? s.replace(" ", "T") + "+09:00"
      : s;
    const ms = Date.parse(normalized);
    return Number.isFinite(ms) ? ms : null;
  }

  function formatRelativeFreshness(rawTs, nowMs) {
    const ms = parseTimestamp(rawTs);
    if (ms == null) return null;
    const refNow = Number.isFinite(nowMs) ? nowMs : Date.now();
    const diffMs = refNow - ms;
    // 약간의 시계 오차(2분 이내)는 방금 전으로 흡수, 비정상 미래 시각은 숨김
    if (diffMs < -120000) return null;
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 1) return { text: "마지막 갱신: 방금 전", stale: false };
    if (mins < 60) return { text: `마지막 갱신: ${mins}분 전`, stale: false };
    const hours = Math.floor(mins / 60);
    if (hours < 24) return { text: `마지막 갱신: ${hours}시간 전`, stale: true };
    const days = Math.floor(hours / 24);
    if (days <= 365) return { text: `마지막 갱신: ${days}일 전`, stale: true };
    return null;
  }

  function renderHeroTimestamp(d) {
    const el = _raw$("#gauge-date");
    if (!el || !d || !d.current) return;
    const c = d.current;
    const baseText = (c.realtime && typeof c.realtime_time === "string" && c.realtime_time.length >= 16)
      ? `실시간 ${c.realtime_time.slice(11, 16)} · ${c.realtime_time.slice(0, 10)}`
      : (typeof c.date === "string" ? c.date : "");
    const freshness = formatRelativeFreshness(d.updated_at) || formatRelativeFreshness(c.realtime_time);
    el.textContent = "";
    if (baseText) {
      const mainSpan = document.createElement("span");
      mainSpan.textContent = baseText;
      el.appendChild(mainSpan);
    }
    if (freshness) {
      if (baseText) el.appendChild(document.createTextNode(" "));
      const hint = document.createElement("span");
      hint.className = "hero-freshness";
      hint.id = "hero-freshness";
      if (freshness.stale) hint.dataset.stale = "1";
      hint.textContent = freshness.text;
      el.appendChild(hint);
    }
  }

  function render() {
    const d = DATA;
    // 방어: data.json 이 비었거나 핵심 필드(current/history_full)가 없으면 크래시 대신 안내만.
    if (!d || !d.current || !Array.isArray(d.history_full)) {
      $("#updated").textContent = "데이터 준비 중";
      return;
    }
    const c = d.current;

    // 헤더
    const updatedMs = parseTimestamp(d.updated_at);
    if (updatedMs != null) {
      const ts = new Date(updatedMs);
      const hm = ts.toTimeString().slice(0, 5);
      $("#updated").textContent = `${d.history_full.length}일 분석 · ${hm} 갱신`;
    } else {
      $("#updated").textContent = `${d.history_full.length}일 분석`;
    }

    // 게이지
    animateGauge(c.score ?? 0);
    // 3눈금 병기 (개선안 A) — 게이지=실시간, 필=일일/AI/괴리. 갈라지는 날이 정보다.
    const hasDaily = c.daily_score != null;
    const hasHybrid = c.hybrid_score != null;
    if (hasDaily || hasHybrid) $("#realtime-badge").style.display = "flex";
    if (hasDaily) {
      $("#pill-daily").style.display = "";
      const dv = $("#pill-daily-v");
      dv.textContent = Math.round(c.daily_score);
      dv.style.color = scoreColor(c.daily_score);
      // 괴리 = 실시간 − 일일 (실시간이 게이지 점수)
      if (c.score != null) {
        $("#pill-gap").style.display = "";
        const gap = Math.round(c.score - c.daily_score);
        const gv = $("#pill-gap-v");
        gv.textContent = (gap >= 0 ? "+" : "") + gap;
        // 방향 색: 공포 쪽 이동=빨강, 탐욕 쪽=초록, 미미(±3)는 회색 — 서술이지 신호 아님
        gv.style.color = Math.abs(gap) <= 3 ? C.dim : gap < 0 ? C.red : C.green;
      }
    }
    if (hasHybrid) {
      $("#pill-hybrid").style.display = "";
      const hv = $("#pill-hybrid-v");
      hv.textContent = Math.round(c.hybrid_score);
      hv.style.color = scoreColor(c.hybrid_score);
    }
    // 게이지 하단 날짜줄(실시간 시각 + 상대 갱신 힌트)
    renderHeroTimestamp(d);

    // 1시간·24시간 변화량 + 중립 구간 24시간 추이 연결 (2026-12-22 UX 업그레이드)
    const delta24h = renderDeltaStrip(d);

    // 24시간 스파크라인 (히어로 변화량과 같은 24h 기준값 사용)
    renderSparkline(d.realtime_24h, delta24h);

    // 시그널
    // 스탯 카드
    renderStats(d);

    const today = voteDay();
    renderYesterdayVote(today).catch(() => {});
    renderMyVoteRecord(today);

    // 차트
    renderTrendChart(_currentTrendDays);
    initChartTabs();

    // 숏 군중 (개미 하락 베팅 관찰) — initChipNav 보다 먼저 표시 상태를 정한다
    renderShortpos(d.shortpos);

    // 달력
    if (!calendarMonth) calendarMonth = c.date.slice(0, 7);
    renderCalendar();
    initCalendarNav();

    // 섹션 칩 내비 (shortpos 등 조건부 섹션 표시 확정 뒤 갱신)
    initChipNav();

    // CNN 비교 (실시간 점수 반영)
    renderVsStrip(d.cnn_comparison);

    // 일별 기록
    renderDayTable(d.history);

    // 밈카드 갱신(새 updated_at 일 때만 재조회)
    loadMemeCard(d.updated_at).catch(() => {});
  }

  /* ── 1시간·24시간 변화량 + 중립 구간 추이 연결 ── */
  let _lastDelta24h = null;
  function renderDeltaStrip(d) {
    const strip = $("#delta-strip");
    if (!strip || !d || !d.current) return null;
    const r24 = Array.isArray(d.realtime_24h) ? d.realtime_24h.filter((x) => x && Number.isFinite(x.score)) : [];
    const curScore = Number.isFinite(d.current.score) ? d.current.score : (r24.length ? r24[r24.length - 1].score : null);
    if (curScore == null) return null;

    // 서버 Rust realtime_delta(SSOT, 2시간 창 평균 비교)가 신선하면 우선 사용해 SSR·스파크라인과 일치시킨다.
    const rd = d.realtime_delta && typeof d.realtime_delta === "object" && d.realtime_delta.stale === false
      ? d.realtime_delta
      : null;

    let d1h = (rd && Number.isFinite(rd.delta_1h)) ? rd.delta_1h : null;
    if (d1h == null) {
      if (r24.length >= 3) d1h = curScore - r24[r24.length - 3].score;
      else if (r24.length >= 2) d1h = curScore - r24[r24.length - 2].score;
    }

    let d24h = (rd && Number.isFinite(rd.delta_24h)) ? rd.delta_24h : null;
    if (d24h == null) {
      if (r24.length >= 2) {
        d24h = curScore - r24[0].score;
      } else if (Array.isArray(d.history) && d.history.length >= 2) {
        const prev = d.history[d.history.length - 2];
        if (prev && Number.isFinite(prev.score)) d24h = curScore - prev.score;
      }
    }

    _lastDelta24h = d24h;
    if (d1h == null && d24h == null) return null;
    strip.style.display = "block";

    const fmt = (val) => {
      if (val == null || !Number.isFinite(val)) return { text: "--", color: C.dim };
      const r = Math.round(val * 10) / 10;
      const sign = r > 0 ? "+" : "";
      const color = Math.abs(r) < 1 ? C.dim : r > 0 ? C.green : C.red;
      return { text: `${sign}${r.toFixed(1)}p`, color };
    };
    const f1 = fmt(d1h);
    const f24 = fmt(d24h);
    const el1 = $("#delta-1h");
    const el24 = $("#delta-24h");
    el1.textContent = f1.text; el1.style.color = f1.color;
    el24.textContent = f24.text; el24.style.color = f24.color;

    // 24시간 변동 폭 + 중립 구간(41~60) 체류 안내
    const scores = r24.map((x) => x.score);
    const min24 = scores.length ? Math.min(...scores) : null;
    const max24 = scores.length ? Math.max(...scores) : null;
    const swing = min24 != null && max24 != null ? Math.round((max24 - min24) * 10) / 10 : null;
    const isNeutral = curScore > 40 && curScore <= 60;
    const ctxEl = $("#delta-context");
    if (ctxEl) {
      if (isNeutral && swing != null) {
        ctxEl.textContent = `중립 구간 체류 중 · 최근 24시간 변동폭 ${swing.toFixed(1)}p (${Math.round(min24)}~${Math.round(max24)})`;
      } else if (swing != null) {
        ctxEl.textContent = `최근 24시간 범위 ${Math.round(min24)}~${Math.round(max24)} (변동폭 ${swing.toFixed(1)}p)`;
      } else {
        ctxEl.textContent = "";
      }
    }

    const link = $("#delta-trend-link");
    if (link && !link.dataset.bound) {
      link.dataset.bound = "1";
      link.addEventListener("click", (e) => {
        const target = document.getElementById("spark-section");
        if (!target || target.style.display === "none") return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.classList.add("spark-pulse");
        setTimeout(() => target.classList.remove("spark-pulse"), 1400);
      });
    }
    return d24h;
  }

  /* ── 24시간 스파크라인 ── */
  function renderSparkline(data, d24hOverride) {
    if (!data || data.length < 3) return;
    const section = $("#spark-section");
    section.style.display = "block";

    const svg = $("#spark-svg");
    const W = svg.clientWidth || 520;
    const H = 60;
    const PAD = { left: 4, right: 4, top: 12, bottom: 12 };
    const cw = W - PAD.left - PAD.right;
    const ch = H - PAD.top - PAD.bottom;

    const scores = data.map((d) => d.score);
    const minS = Math.min(...scores);
    const maxS = Math.max(...scores);
    const minIdx = scores.indexOf(minS);
    const maxIdx = scores.indexOf(maxS);
    const range = maxS - minS || 1;
    const xStep = cw / (data.length - 1);

    const points = data.map((d, i) => {
      const x = PAD.left + i * xStep;
      const y = PAD.top + ch - ((d.score - minS) / range) * ch;
      return { x, y, score: d.score, time: d.time };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPath = linePath + ` L${points[points.length - 1].x.toFixed(1)},${H} L${points[0].x.toFixed(1)},${H} Z`;

    let html = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
    html += `<defs><linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">`;
    html += `<stop offset="0%" stop-color="${scoreColor(scores[scores.length - 1])}" stop-opacity="0.3"/>`;
    html += `<stop offset="100%" stop-color="${scoreColor(scores[scores.length - 1])}" stop-opacity="0.02"/>`;
    html += `</linearGradient></defs>`;

    // 50점 기준선
    const y50 = PAD.top + ch - ((50 - minS) / range) * ch;
    if (y50 > PAD.top && y50 < H - PAD.bottom) {
      html += `<line x1="0" y1="${y50}" x2="${W}" y2="${y50}" stroke="${C.line}" stroke-width="0.5" stroke-dasharray="3,3"/>`;
    }

    html += `<path d="${areaPath}" fill="url(#sparkGrad)"/>`;

    // 라인
    for (let i = 1; i < points.length; i++) {
      const color = scoreColor(points[i].score);
      html += `<line x1="${points[i - 1].x.toFixed(1)}" y1="${points[i - 1].y.toFixed(1)}" x2="${points[i].x.toFixed(1)}" y2="${points[i].y.toFixed(1)}" stroke="${color}" stroke-width="2"/>`;
    }

    // 최고점 표시
    const hi = points[maxIdx];
    const hiLabelY = hi.y - 6 < PAD.top ? hi.y + 13 : hi.y - 6;
    html += `<circle cx="${hi.x}" cy="${hi.y}" r="3.5" fill="${scoreColor(hi.score)}"/>`;
    html += `<text x="${hi.x}" y="${hiLabelY}" fill="${scoreColor(hi.score)}" font-size="10.5" font-weight="700" text-anchor="middle" font-family="Pretendard Variable, -apple-system, sans-serif">${Math.round(maxS)}</text>`;

    // 최저점 표시
    const lo = points[minIdx];
    const loLabelY = lo.y + 13 > H - PAD.bottom ? lo.y - 6 : lo.y + 13;
    html += `<circle cx="${lo.x}" cy="${lo.y}" r="3.5" fill="${scoreColor(lo.score)}"/>`;
    html += `<text x="${lo.x}" y="${loLabelY}" fill="${scoreColor(lo.score)}" font-size="10.5" font-weight="700" text-anchor="middle" font-family="Pretendard Variable, -apple-system, sans-serif">${Math.round(minS)}</text>`;

    // 마지막 점 (현재)
    const last = points[points.length - 1];
    if (points.length - 1 !== maxIdx && points.length - 1 !== minIdx) {
      html += `<circle cx="${last.x}" cy="${last.y}" r="3" fill="${scoreColor(last.score)}"/>`;
      html += `<circle cx="${last.x}" cy="${last.y}" r="6" fill="${scoreColor(last.score)}" opacity="0.25"/>`;
    }

    // 호버 영역
    points.forEach((p, i) => {
      html += `<rect x="${p.x - xStep / 2}" y="0" width="${xStep}" height="${H}" fill="transparent" class="spark-hit" data-idx="${i}"/>`;
    });

    html += `</svg>`;
    svg.innerHTML = html;

    // 범위 텍스트 + 요약
    $("#spark-min").textContent = data[0].time;
    $("#spark-max").textContent = data[data.length - 1].time;
    const sumEl = $("#spark-summary");
    if (sumEl) {
      const rawDiff = Number.isFinite(d24hOverride) ? d24hOverride : (scores[scores.length - 1] - scores[0]);
      const diff24 = Math.round(rawDiff * 10) / 10;
      const sign = diff24 > 0 ? "+" : "";
      sumEl.textContent = `최저 ${Math.round(minS)} · 최고 ${Math.round(maxS)} · 24h ${sign}${diff24.toFixed(1)}p`;
    }

    // 호버 툴팁
    const tooltip = $("#spark-tooltip");
    svg.querySelectorAll(".spark-hit").forEach((rect) => {
      rect.addEventListener("mouseenter", () => {
        const i = +rect.dataset.idx;
        const p = points[i];
        tooltip.style.display = "block";
        tooltip.innerHTML = `<strong>${data[i].time}</strong> · ${Math.round(p.score)}점`;
      });
      rect.addEventListener("mousemove", (e) => {
        const r = section.getBoundingClientRect();
        let left = e.clientX - r.left + 10;
        const maxLeft = r.width - tooltip.offsetWidth - 4;
        if (left > maxLeft) left = maxLeft;
        tooltip.style.left = left + "px";
        tooltip.style.top = "6px";
      });
      rect.addEventListener("mouseleave", () => { tooltip.style.display = "none"; });
    });
  }

  /* ── 스탯 카드 ── */
  function renderStats(d) {
    // 나스닥
    const nq = d.nasdaq;
    if (nq && nq.price) {
      $("#stat-nasdaq").textContent = Math.round(nq.price).toLocaleString();
      const pct = nq.change_pct || 0;
      const cls = pct >= 0 ? "up" : "down";
      const sign = pct >= 0 ? "+" : "";
      $("#stat-nasdaq-pct").className = `stat-sub ${cls}`;
      $("#stat-nasdaq-pct").textContent = `${sign}${pct.toFixed(2)}%`;
    }


    // (개선안 A) CNN 스탯 카드는 히어로 VS 스트립으로 승격 — 그 자리는 숏 군중(renderShortposStrength가 채움)

    // 한강 수온 (data.json에 서버가 굽는다 — 구 api.hangang.life 직접 fetch는 서비스 사망으로 제거)
    renderHangang(d.hangang);
    // 나스닥 실시간
    fetchNasdaq();
  }

  async function fetchNasdaq() {
    try {
      const res = await fetch("/api/nasdaq");
      const j = await res.json();
      if (j.price) {
        $("#stat-nasdaq").textContent = Math.round(j.price).toLocaleString();
        const pct = j.change_pct || 0;
        const cls = pct >= 0 ? "up" : "down";
        const sign = pct >= 0 ? "+" : "";
        $("#stat-nasdaq-pct").className = `stat-sub ${cls}`;
        $("#stat-nasdaq-pct").textContent = `${sign}${pct.toFixed(2)}%`;
        // 라벨 업데이트
        const label = document.querySelector('.stats-row .stat-card:first-child .stat-label');
        if (label) label.textContent = j.is_open ? "나스닥 (1분갱신)" : "나스닥 (종가)";
      }
    } catch (e) {}
  }

  function renderHangang(h) {
    // 한강 수온 — 서버가 서울 열린데이터광장에서 받아 data.json에 포함.
    // 구 api.hangang.life 클라이언트 fetch는 서비스 사망+CORS로 2026-08-16 제거.
    try {
      if (!h || h.temp == null) {
        $("#stat-hangang").textContent = "--";
        $("#stat-hangang-time").textContent = "";
        return;
      }
      $("#stat-hangang").textContent = h.temp + "°C";
      $("#stat-hangang-time").textContent = h.time ? h.time + " 측정" : "";
      // 수온별 색상
      if (h.temp <= 10) $("#stat-hangang").style.color = C.cool;
      else if (h.temp <= 20) $("#stat-hangang").style.color = C.mild;
      else $("#stat-hangang").style.color = C.warm;
    } catch (e) {
      $("#stat-hangang").textContent = "--";
    }
  }

  /* ── 오늘의 투표 (KST) ── */
  const VOTE_STREAK_KEY = "gt_vote_streak_v1";
  const MAX_VOTE_STREAK = 36500;
  const VOTE_QUESTIONS = [
    "이번 주 나스닥 오를까?", // 일
    "이번 주 나스닥 오를까?",
    "오늘 나스닥 오를까?",
    "이번 주 반등할까?",
    "오늘 미장, 종가는 오를까?",
    "금요일 미장, 종가는 오를까?",
    "다음 주 나스닥, 오를까?",
  ];

  function voteDay() {
    return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  }

  // Only a confirmed vote advances the streak. No storage value goes into a request.
  function recordVoteStreak(today) {
    let count = 1;
    const raw = readStore(VOTE_STREAK_KEY);
    if (typeof raw === "string" && raw.length <= 128) {
      try {
        const saved = JSON.parse(raw);
        if (saved && typeof saved === "object" && !Array.isArray(saved) &&
            Object.keys(saved).length === 2 && isStrictIsoDate(saved.lastDate) &&
            Number.isSafeInteger(saved.count) && saved.count > 0 && saved.count <= MAX_VOTE_STREAK) {
          if (saved.lastDate === today) return saved.count;
          if (saved.lastDate === prevIsoDay(today)) count = Math.min(saved.count + 1, MAX_VOTE_STREAK);
        }
      } catch { /* 손상된 기록은 오늘부터 다시 센다 */ }
    }
    writeStore(VOTE_STREAK_KEY, JSON.stringify({ lastDate: today, count }));
    return count;
  }

  function isVoteAggregate(data) {
    if (!data || data.error || data.unavailable || data.available === false) return false;
    const { total, up, down } = data;
    if (!Number.isSafeInteger(total) || total < 0) return false;
    if (total === 0) return up == null && down == null;
    if (!Number.isInteger(up) || !Number.isInteger(down) || up < 0 || down < 0 || up + down !== 100) return false;
    // 소수 표본은 실제 정수 표수로 만들 수 있는 비율만 허용한다.
    const upVotes = Math.round(total * up / 100);
    return Math.round(upVotes / total * 100) === up;
  }

  function savedChoice(day) {
    const raw = readStore("vote_" + day);
    if (!raw || raw.length > 512) return null;
    try {
      const saved = JSON.parse(raw);
      // Older receipts lack date. Never render the stored percentages.
      if (isVoteAggregate(saved) && saved.total > 0 && (saved.date === undefined || saved.date === day) &&
          (saved.my === "up" || saved.my === "down")) return saved.my;
    } catch { /* 무효 영수증은 무시한다 */ }
    return null;
  }

  function initVote() {
    const status = _raw$("#vote-status");
    if (!status) return;
    const buttons = $("#vote-buttons");
    const choices = $$(".vote-btn");
    const result = $("#vote-result");
    const retry = $("#vote-retry");
    let day, mine, pending, midnightTimer, retryChoice;

    function resetDay() {
      day = voteDay();
      mine = savedChoice(day);
      retryChoice = null;
      $("#vote-question").textContent = VOTE_QUESTIONS[new Date(day).getUTCDay()];
      buttons.hidden = !!mine;
      result.hidden = true;
      _raw$("#vote-prev")?.remove();
      clearTimeout(midnightTimer);
      const midnight = Date.parse(day + "T00:00:00+09:00") + 86400000;
      midnightTimer = setTimeout(() => refresh(), Math.max(1, midnight - Date.now()));
    }

    async function refresh(choice) {
      if (day !== voteDay()) {
        resetDay();
        choice = null; // A tap on yesterday's question cannot vote on the new day.
      }
      if (choice && mine) return;
      if (pending?.submitting && pending.day === day) return;
      pending?.controller.abort();
      const controller = new AbortController();
      pending = { controller, day, submitting: !!choice };
      const timeout = setTimeout(() => controller.abort(), 8000);
      retry.hidden = true;
      choices.forEach(btn => { btn.disabled = !!choice; });
      status.textContent = choice ? "투표를 저장하고 있습니다" : "참여 인원을 확인하고 있습니다";

      try {
        const response = await fetch("/api/vote", {
          signal: controller.signal,
          cache: "no-store",
          ...(choice && {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vote: choice }),
          }),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (pending?.controller !== controller) return;
        if (day !== voteDay()) return refresh();
        if (!isVoteAggregate(data) || data.date !== day) throw new Error();
        if (data.total === 0) {
          if (mine || choice) throw new Error();
          status.textContent = "오늘 첫 투표를 남겨 보세요";
          return;
        }
        if (choice) {
          if (data.my !== "up" && data.my !== "down") throw new Error();
          mine = data.my; // 중복 요청이면 서버에 먼저 저장된 선택이 정본이다.
          writeStore("vote_" + day, JSON.stringify(data));
          writeStore("myvote_" + day, mine);
        }
        const total = data.total.toLocaleString("ko-KR");
        if (!mine) {
          status.textContent = `${total}명 참여 · 투표하면 결과를 볼 수 있어요`;
          return;
        }
        buttons.hidden = true;
        $("#vote-bar-up").style.width = data.up + "%";
        $("#vote-up-pct").textContent = `오른다 ${data.up}%`;
        $("#vote-down-pct").textContent = `내린다 ${data.down}%`;
        $("#vote-mine").textContent = `내 선택은 ‘${mine === "up" ? "오른다" : "내린다"}’ · 내일 아침 7시에 결과를 확인하세요`;
        $("#vote-streak").textContent = `${recordVoteStreak(day)}일 연속 투표 중`;
        status.textContent = `투표 완료 · ${total}명 참여`;
        result.hidden = false;
      } catch {
        if (pending?.controller !== controller) return;
        result.hidden = true;
        status.textContent = "집계를 불러오는 중입니다. 잠시 후 다시 시도해 주세요";
        retryChoice = choice;
        retry.textContent = choice ? "같은 선택으로 투표 다시 시도" : "집계 다시 보기";
        retry.hidden = false;
      } finally {
        clearTimeout(timeout);
        if (pending?.controller === controller) {
          pending = null;
          choices.forEach(btn => { btn.disabled = false; });
        }
      }
    }

    choices.forEach(btn => btn.addEventListener("click", () => refresh(btn.dataset.vote)));
    retry.addEventListener("click", () => refresh(retryChoice));
    window.addEventListener("storage", event => {
      if (event.key === "vote_" + day && !mine && !pending?.submitting) {
        mine = savedChoice(day);
        if (mine) {
          buttons.hidden = true;
          refresh();
        }
      }
    });
    window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") refresh();
    });
    refresh();
  }

  // localStorage 를 못 쓰는 브라우저(사생활 모드 등)에서도 화면이 죽지 않게
  function readStore(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, value); } catch { /* 저장 못 해도 투표는 된다 */ }
  }

  // 내 예측 기록 — 이 기기에 남긴 내 선택을 그날 나스닥 등락과 맞춰 본다(서버에 보내지 않는다)
  function renderMyVoteRecord(today) {
    const history = Array.isArray(DATA.history) ? DATA.history.slice(-90) : [];
    let n = 0, hit = 0, streak = 0, last = null;
    for (const day of history) {
      if (!day || day.date >= today || typeof day.nasdaq_pct !== "number") continue;
      const mine = readStore("myvote_" + day.date);
      if (mine !== "up" && mine !== "down") continue;
      const ok = (mine === "up") === (day.nasdaq_pct >= 0);
      n += 1; if (ok) { hit += 1; streak += 1; } else { streak = 0; }
      last = { date: day.date, mine, ok, pct: day.nasdaq_pct };
    }
    if (!n) return;
    let el = _raw$("#vote-my-record");
    if (!el) {
      el = document.createElement("div");
      el.id = "vote-my-record";
      el.style.cssText = "margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--bg);font-size:12px;color:var(--text);line-height:1.6;";
      $("#vote-section").appendChild(el);
    }
    const pct = `${last.pct >= 0 ? "+" : ""}${last.pct.toFixed(2)}%`;
    const lastLine = `${last.date.slice(5)} 내 선택 ${last.mine === "up" ? "오른다" : "내린다"} → ${last.ok ? "적중" : "빗나감"} (나스닥 ${pct})`;
    el.textContent = `내 예측 기록: ${n}번 중 ${hit}번 적중${streak >= 2 ? ` · ${streak}연속 적중` : ""}\n${lastLine}`;
    el.style.whiteSpace = "pre-line";
  }

  async function renderYesterdayVote(today) {
    const prevDate = prevIsoDay(today);
    const db = typeof firebase !== "undefined" && firebase.apps?.length ? firebase.database() : null;

    // 어제 투표 결과 + 나스닥 등락으로 정답 여부
    let prevResult = null;
    if (db) {
      const snap = await db.ref(`votes/${prevDate}`).once("value");
      const data = snap.val();
      if (data && typeof data === "object" && !Array.isArray(data)) {
        let up = 0, down = 0;
        for (const row of Object.values(data)) {
          if (row?.vote === "up") up++;
          else if (row?.vote === "down") down++;
        }
        const total = up + down;
        if (total === 0) return; // 유효 투표 0건 — 0 나눗셈 방지
        const pct = Math.round((up / total) * 100);
        prevResult = { up: pct, down: 100 - pct, total, tied: up === down, majorityUp: up > down };
      }
    }

    if (!prevResult || today !== voteDay()) return;

    // 나스닥 등락으로 정답 판정
    const prevDay = Array.isArray(DATA.history) && DATA.history.find((h) => h?.date === prevDate);
    let verdict = "";
    if (prevResult.tied) verdict = "동률";
    else if (Number.isFinite(prevDay?.nasdaq_pct)) {
      const nasdaqUp = prevDay.nasdaq_pct >= 0;
      if (prevResult.majorityUp === nasdaqUp) {
        verdict = `다수 의견 적중 (나스닥 ${prevDay.nasdaq_pct >= 0 ? "+" : ""}${prevDay.nasdaq_pct.toFixed(2)}%)`;
      } else {
        verdict = `다수 의견 빗나감 (나스닥 ${prevDay.nasdaq_pct >= 0 ? "+" : ""}${prevDay.nasdaq_pct.toFixed(2)}%)`;
      }
    }

    // 어제 결과 DOM 삽입
    let prevEl = _raw$("#vote-prev"); // $() 는 없을 때도 참인 대체 객체를 돌려줘 아래 생성 분기가 영영 안 돌았다(2026-12-08)
    if (!prevEl) {
      prevEl = document.createElement("div");
      prevEl.id = "vote-prev";
      prevEl.style.cssText = "margin-top:10px;padding-top:10px;border-top:1px solid var(--card-border);font-size:11px;color:var(--dim);";
      $("#vote-section").appendChild(prevEl);
    }
    prevEl.textContent = `어제 (${prevDate.slice(5)}): 오른다 ${prevResult.up}% · 내린다 ${prevResult.down}% (${prevResult.total}명) ${verdict}`;
  }

  /* ════════════════════════════════════════
     SVG 추이 차트
     ════════════════════════════════════════ */
  let _currentTrendDays = 30;
  let _trendTouchState = null;
  function renderTrendChart(days) {
    _currentTrendDays = days;
    const history = DATA.history;
    const data = history.slice(-days);
    if (!data.length) return;

    const svg = $("#trend-svg");
    const W = svg.clientWidth || 560;
    const H = svg.clientHeight || 220;
    const PAD = { top: 12, right: 12, bottom: 26, left: 34 };
    const cw = W - PAD.left - PAD.right;
    const ch = H - PAD.top - PAD.bottom;

    // 점수 범위: 0~100
    const xStep = cw / (data.length - 1 || 1);

    // 구간 배경 밴드
    const bands = [
      { y1: 0, y2: 20, fill: C.red, op: 0.06 },
      { y1: 20, y2: 40, fill: C.orange, op: 0.05 },
      { y1: 40, y2: 60, fill: C.yellow, op: 0.04 },
      { y1: 60, y2: 80, fill: C.green, op: 0.05 },
      { y1: 80, y2: 100, fill: C.greenDark, op: 0.07 },
    ];

    let html = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // 밴드
    bands.forEach((b) => {
      const ry1 = PAD.top + ch - (b.y2 / 100) * ch;
      const ry2 = PAD.top + ch - (b.y1 / 100) * ch;
      html += `<rect x="${PAD.left}" y="${ry1}" width="${cw}" height="${ry2 - ry1}" fill="${b.fill}" fill-opacity="${b.op}"/>`;
    });

    // Y축 눈금
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = PAD.top + ch - (v / 100) * ch;
      const dash = v === 50 ? ' stroke-dasharray="3 3"' : '';
      html += `<line x1="${PAD.left}" y1="${y}" x2="${W - PAD.right}" y2="${y}" stroke="${C.line}" stroke-width="${v === 50 ? 1 : 0.6}"${dash}/>`;
      html += `<text x="${PAD.left - 6}" y="${y + 3.5}" fill="${C.dim}" font-size="10.5" font-weight="600" text-anchor="end" font-family="Pretendard Variable, -apple-system, sans-serif">${v}</text>`;
    });

    // 데이터 포인트
    const points = data.map((d, i) => {
      const x = PAD.left + i * xStep;
      const score = d.score ?? 50;
      const y = PAD.top + ch - (score / 100) * ch;
      return { x, y, score, date: d.date, hybrid: d.hybrid };
    });

    // 키워드 라인 + 은은한 면 채움
    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const baseLineY = PAD.top + ch;
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseLineY} L ${points[0].x.toFixed(1)} ${baseLineY} Z`;
    html += `<defs><linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${C.blue}" stop-opacity="0.09"/><stop offset="100%" stop-color="${C.blue}" stop-opacity="0"/></linearGradient></defs>`;
    html += `<path d="${areaPath}" fill="url(#trendArea)"/>`;
    html += `<path d="${linePath}" fill="none" stroke="${C.blue}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;

    // AI보강 라인
    const hybridPoints = points.filter((p) => p.hybrid != null);
    if (hybridPoints.length > 1) {
      const hPath = data.map((d, i) => {
        if (d.hybrid == null) return null;
        const x = PAD.left + i * xStep;
        const y = PAD.top + ch - (d.hybrid / 100) * ch;
        return { x, y };
      }).filter(Boolean);
      const hLine = hPath.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
      html += `<path d="${hLine}" fill="none" stroke="${C.orange}" stroke-width="1.6" stroke-dasharray="4 3" stroke-linejoin="round"/>`;
    }

    // 마지막 점 강조
    const lastPt = points[points.length - 1];
    if (lastPt) {
      html += `<circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="4" fill="${scoreColor(lastPt.score)}" stroke="var(--card)" stroke-width="1.5"/>`;
    }

    // 인터랙션 영역 (투명 사각형)
    points.forEach((p, i) => {
      html += `<rect x="${p.x - xStep / 2}" y="${PAD.top}" width="${xStep}" height="${ch}" fill="transparent" class="chart-hit" data-idx="${i}"/>`;
      html += `<circle cx="${p.x}" cy="${p.y}" r="0" fill="${scoreColor(p.score)}" class="chart-dot" data-idx="${i}"/>`;
    });

    // X축 날짜 (좁은 화면 겹침 방지: 최소 42px 간격)
    const maxTicks = cw < 320 ? 4 : 6;
    const labelInterval = Math.max(1, Math.ceil((data.length - 1) / maxTicks));
    const lastX = PAD.left + (data.length - 1) * xStep;
    let prevLabelX = -Infinity;
    data.forEach((d, i) => {
      const isLast = i === data.length - 1;
      const x = PAD.left + i * xStep;
      if (i === 0 || isLast || (i % labelInterval === 0 && (x - prevLabelX) >= 52 && (lastX - x) >= 58)) {
        const anchor = i === 0 ? "start" : isLast ? "end" : "middle";
        html += `<text x="${x}" y="${H - 6}" fill="${C.dim}" font-size="10.5" font-weight="600" text-anchor="${anchor}" font-family="Pretendard Variable, -apple-system, sans-serif">${d.date.slice(5)}</text>`;
        prevLabelX = x;
      }
    });

    html += `</svg>`;
    svg.innerHTML = html;

    // 호버 이벤트
    const tooltip = $("#chart-tooltip");
    svg.querySelectorAll(".chart-hit").forEach((rect) => {
      rect.addEventListener("mouseenter", (e) => {
        const idx = +rect.dataset.idx;
        const p = points[idx];
        const d = data[idx];
        tooltip.style.display = "block";
        tooltip.innerHTML = `<strong>${d.date}</strong><br>키워드: ${d.score ?? "—"} · AI: ${d.hybrid ?? "—"}`;
        // 점 표시
        const dot = svg.querySelector(`.chart-dot[data-idx="${idx}"]`);
        if (dot) dot.setAttribute("r", "4");
      });
      rect.addEventListener("mousemove", (e) => {
        const wrap = $(".svg-chart-wrap");
        const rect2 = wrap.getBoundingClientRect();
        let left = e.clientX - rect2.left + 10;
        const maxLeft = rect2.width - tooltip.offsetWidth - 4;
        if (left > maxLeft) left = maxLeft;
        tooltip.style.left = left + "px";
        tooltip.style.top = (e.clientY - rect2.top - 30) + "px";
      });
      rect.addEventListener("mouseleave", () => {
        tooltip.style.display = "none";
        svg.querySelectorAll(".chart-dot").forEach((d) => d.setAttribute("r", "0"));
      });
    });

    // 터치 지원 (60초 갱신·리사이즈·탭 전환 시 중복 바인딩·구 클로저 방지)
    _trendTouchState = { data, points, padLeft: PAD.left, xStep };
    const rawSvg = _raw$("#trend-svg");
    if (rawSvg && !rawSvg.dataset.touchBound) {
      rawSvg.dataset.touchBound = "1";
      rawSvg.addEventListener("touchmove", (e) => {
        const st = _trendTouchState;
        if (!st || !e.touches || !e.touches[0]) return;
        const touch = e.touches[0];
        const wrap = $(".svg-chart-wrap");
        const rect2 = wrap.getBoundingClientRect();
        const x = touch.clientX - rect2.left;
        const idx = Math.round((x - st.padLeft) / st.xStep);
        if (idx >= 0 && idx < st.points.length) {
          const d = st.data[idx];
          const tt = $("#chart-tooltip");
          tt.style.display = "block";
          tt.innerHTML = `<strong>${d.date}</strong><br>키워드: ${d.score ?? "—"} · AI: ${d.hybrid ?? "—"}`;
          let left = touch.clientX - rect2.left + 10;
          const maxLeft = Math.max(4, rect2.width - tt.offsetWidth - 4);
          if (left > maxLeft) left = maxLeft;
          tt.style.left = Math.max(4, left) + "px";
          tt.style.top = Math.max(4, touch.clientY - rect2.top - 40) + "px";
        }
      }, { passive: true });
      rawSvg.addEventListener("touchend", () => { $("#chart-tooltip").style.display = "none"; });
    }
  }

  function initChartTabs() {
    $$(".chart-tab").forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        $$(".chart-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderTrendChart(+btn.dataset.days);
      });
    });
  }


  // 개미 베팅 지형 관찰 — 종목별 순숏(하락 베팅) vs 순롱(상승 베팅).
  // ⚠ 검증된 신호 아님(백테스트 누적 중). 군중심리 관찰 데이터만. 성과 숫자/출처 노출 없음.
  function renderShortpos(sp) {
    const sec = $("#shortpos-section");
    if (!sec) return;
    const shorts = (sp && Array.isArray(sp.shorts)) ? sp.shorts : [];
    const longs = (sp && Array.isArray(sp.longs)) ? sp.longs : [];
    if (shorts.length === 0 && longs.length === 0) {
      sec.style.display = "none";
      return;
    }
    sec.style.display = "";
    const sub = $("#shortpos-sub");
    if (sub) sub.textContent = `${sp.date} · 개미 베팅 언급 기준`; // 건수는 공개 화면에 쓰지 않는다(공개 규칙)
    const maxAll = Math.max(1, ...shorts.map((t) => t.count || 0), ...longs.map((t) => t.count || 0));
    const rows = (arr, color) => arr.map((t, i) => {
      const pct = Math.round(((t.count || 0) / maxAll) * 100);
      return `<div class="sp-row">
        <span class="mono sp-ticker" style="color:${i === 0 ? color : C.dim};">${t.ticker}</span>
        <div class="sp-bar-wrap">
          <div class="sp-bar-fill" style="width:${pct}%;background:${color};opacity:${i === 0 ? 1 : 0.78};"></div>
        </div>
        <span class="mono sp-count">${t.count}</span>
      </div>`;
    }).join("") || '<div style="color:var(--dim);font-size:12px;">—</div>';
    if ($("#shortpos-short-list")) $("#shortpos-short-list").innerHTML = rows(shorts, C.orange);
    if ($("#shortpos-long-list")) $("#shortpos-long-list").innerHTML = rows(longs, C.greenDark);
    renderShortposStrength(sp);
    renderShortposTrend(sp);
    const note = $("#shortpos-note");
    if (note) note.textContent = "※ 개미 투자자들의 순(純) 베팅 방향 — 숏(하락)에서 빼고 롱(상승)에서 더한 순포지션. 쏠릴수록 역발상 후보로 회자되나, 검증된 신호는 아닙니다 — 군중심리 참고용.";
  }

  function renderShortposStrength(sp) {
    const wrap = $("#shortpos-strength");
    if (!wrap) return;
    const st = sp && sp.strength;
    if (!st || typeof st.score !== "number") {
      wrap.style.display = "none";
      // 강도 데이터가 없으면 '자료 준비 중' — 글 건수는 공개 화면에 쓰지 않는다(공개 규칙, 2026-12-08).
      const stv = $("#stat-short");
      if (stv) { stv.textContent = "—"; stv.style.color = C.dim; const sts = $("#stat-short-sub"); if (sts) sts.textContent = "자료 준비 중"; }
      return;
    }
    wrap.style.display = "";
    const score = Math.max(0, Math.min(100, st.score));
    // 색: 약함(회색)→중간(주황)→강함(빨강)
    const color = score >= 80 ? C.red : score >= 50 ? C.orange : C.dim;
    const tier = score >= 80 ? "역대급 쏠림" : score >= 50 ? "평균 이상" : "평이";
    const lbl = $("#shortpos-str-label");
    if (lbl) lbl.textContent = `${st.ticker || ""} 숏 쏠림 강도`.trim();
    const sc = $("#shortpos-str-score");
    if (sc) { sc.textContent = `${score} / 100`; sc.style.color = color; }
    const bar = $("#shortpos-str-bar");
    if (bar) { bar.style.width = score + "%"; bar.style.background = color; }
    const sub = $("#shortpos-str-sub");
    if (sub) {
      const heat = (typeof st.heatZ === "number" && st.heatZ > 0) ? `과열 +${st.heatZ}σ · ` : "";
      const lead = st.ticker ? `오늘 글의 ${st.share}%가 ${st.ticker} 숏 · ` : "";   // 숏 종목이 없는 날 "null 숏" 이 화면에 나오던 것
      sub.textContent = `${tier} · ${lead}${heat}글당 댓글 ${st.repPerPost} (활동량 보정·역대 백분위)`;
    }
    // 스탯 3열의 숏 군중 카드 — 위 강도 계산과 같은 값(별도 계산 금지)
    const stv = $("#stat-short");
    if (stv) { stv.textContent = score; stv.style.color = color; }
    const sts = $("#stat-short-sub");
    if (sts) { sts.textContent = `${st.ticker || ""} ${tier}`; sts.style.color = color; }
  }

  function renderShortposTrend(sp) {
    const wrap = $("#shortpos-trend-wrap");
    const svg = $("#shortpos-trend-svg");
    if (!wrap || !svg) return;
    const trend = (sp && Array.isArray(sp.trend)) ? sp.trend : [];
    if (trend.length < 3) { wrap.style.display = "none"; return; }
    wrap.style.display = "";
    const sTk = sp.trendShortTicker || "숏";
    const lTk = sp.trendLongTicker || "롱";
    const title = $("#shortpos-trend-title");
    if (title) title.innerHTML = `최근 ${trend.length}일 쏠림 추이 · ` +
      `<span style="color:var(--orange);">▲ ${sTk} 숏</span> / <span style="color:var(--green-dark);">▼ ${lTk} 롱</span>`;
    const W = 520, H = 90, mid = H / 2, n = trend.length;
    const gap = 1.5;
    const bw = Math.max(2, (W - gap * (n - 1)) / n);
    const maxV = Math.max(1, ...trend.map((t) => Math.max(t.short || 0, t.long || 0)));
    const sc = (mid - 6) / maxV; // 위/아래 여유 6px
    let html = `<line x1="0" y1="${mid}" x2="${W}" y2="${mid}" stroke="${C.line}" stroke-width="1"/>`;
    trend.forEach((t, i) => {
      const x = i * (bw + gap);
      const sh = (t.short || 0) * sc;
      const lh = (t.long || 0) * sc;
      if (sh > 0) html += `<rect x="${x.toFixed(1)}" y="${(mid - sh).toFixed(1)}" width="${bw.toFixed(1)}" height="${sh.toFixed(1)}" fill="${C.orange}"/>`;
      if (lh > 0) html += `<rect x="${x.toFixed(1)}" y="${mid.toFixed(1)}" width="${bw.toFixed(1)}" height="${lh.toFixed(1)}" fill="${C.greenDark}"/>`;
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML = html;
    const axis = $("#shortpos-trend-axis");
    if (axis) {
      const fmt = (d) => (d || "").slice(5); // MM-DD
      axis.innerHTML = `<span>${fmt(trend[0].date)}</span><span>${fmt(trend[n - 1].date)}</span>`;
    }
  }


  /* ════════════════════════════════════════
     달력 히트맵
     ════════════════════════════════════════ */
  function renderCalendar() {
    if (!DATA) return;
    const month = calendarMonth;
    $("#cal-month").textContent = month;

    const year = +month.slice(0, 4);
    const mon = +month.slice(5, 7);
    const firstDay = new Date(year, mon - 1, 1);
    const lastDay = new Date(year, mon, 0).getDate();
    let startDow = firstDay.getDay(); // 0=일
    startDow = startDow === 0 ? 6 : startDow - 1; // 월=0

    // 해당 월 점수 맵
    const scoreMap = {};
    DATA.history_full.forEach((d) => {
      if (d.date.startsWith(month)) scoreMap[d.date] = d.score;
    });

    const grid = $("#cal-grid");
    let html = "";

    // 앞쪽 빈칸
    for (let i = 0; i < startDow; i++) {
      html += `<div class="cal-cell empty"></div>`;
    }

    for (let day = 1; day <= lastDay; day++) {
      const dateStr = `${month}-${String(day).padStart(2, "0")}`;
      const score = scoreMap[dateStr];
      const bg = score != null ? scoreColor(score) : C.track;
      const title = score != null ? `${dateStr}: ${Math.round(score)}점` : dateStr;
      html += `<div class="cal-cell" style="background:${bg}" data-date="${dateStr}" data-score="${score ?? ''}" title="${title}">${day}</div>`;
    }

    grid.innerHTML = html;

    // 클릭 툴팁
    const tooltip = $("#cal-tooltip");
    grid.querySelectorAll(".cal-cell:not(.empty)").forEach((cell) => {
      cell.addEventListener("click", (e) => {
        const date = cell.dataset.date;
        const score = cell.dataset.score;
        if (!score) { tooltip.style.display = "none"; return; }
        const g = getGrade(+score);
        tooltip.innerHTML = `<strong>${date}</strong><br>${Math.round(+score)}점 — ${g.label}`;
        tooltip.style.display = "block";
        const maxLeft = Math.max(8, window.innerWidth - tooltip.offsetWidth - 8);
        tooltip.style.left = Math.max(8, Math.min(e.clientX + 10, maxLeft)) + "px";
        tooltip.style.top = Math.max(8, e.clientY - 40) + "px";
        setTimeout(() => { tooltip.style.display = "none"; }, 2000);
      });
    });
  }

  function initCalendarNav() {
    const prev = _raw$("#cal-prev");
    const next = _raw$("#cal-next");
    if (!prev || !next || prev.dataset.bound) return;
    prev.dataset.bound = "1";
    next.dataset.bound = "1";
    prev.addEventListener("click", () => {
      calendarMonth = shiftMonth(calendarMonth, -1);
      renderCalendar();
    });
    next.addEventListener("click", () => {
      calendarMonth = shiftMonth(calendarMonth, 1);
      renderCalendar();
    });
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  /* ════════════════════════════════════════
     CNN 비교
     ════════════════════════════════════════ */
  // 섹션 칩 내비 (개선안 A) — 앵커 스크롤 + 활성 표시. 숨겨진 섹션(display:none)은 칩도 숨김.
  function initChipNav() {
    const nav = _raw$("#chip-nav");
    if (!nav) return;
    nav.querySelectorAll(".chip").forEach((chip) => {
      const target = document.getElementById(chip.dataset.target);
      if (!target || target.hidden || target.style.display === "none") {
        chip.style.display = "none";
        return;
      }
      chip.style.display = "";
      if (chip.dataset.bound) return;
      chip.dataset.bound = "1";
      chip.addEventListener("click", () => {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        nav.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
        chip.classList.add("active");
      });
    });
  }

  function renderVsStrip(cnn) {
    // 개미 vs 월가 — 구 CNN 비교 카드(9번째 섹션)의 히어로 직하 승격판 (개선안 A).
    // CNN 비교: 현재 점수 차이만 표시한다.
    if (!cnn || cnn.our_score == null) return;
    const el = $("#vs-strip");
    if (!el) return;
    el.style.display = "";
    $("#vs-our").textContent = Math.round(cnn.our_score);
    $("#vs-our").style.color = scoreColor(cnn.our_score);
    $("#vs-our-grade").textContent = cnn.our_grade || "";
    $("#vs-our-grade").style.color = scoreColor(cnn.our_score);

    if (cnn.cnn_score != null) {
      $("#vs-cnn").textContent = Math.round(cnn.cnn_score);
      $("#vs-cnn").style.color = scoreColor(cnn.cnn_score);
      $("#vs-cnn-grade").textContent = cnn.cnn_grade || "";
      $("#vs-cnn-grade").style.color = scoreColor(cnn.cnn_score);
      const gap = Math.abs(cnn.our_score - cnn.cnn_score);
      $("#vs-gap").textContent = gap.toFixed(1) + "p";
      // 괴리 바: 0~100 축 위에 두 점수 사이 구간 칠하기
      const lo = Math.min(cnn.our_score, cnn.cnn_score);
      const fill = $("#vs-bar-fill");
      fill.style.left = lo + "%";
      fill.style.width = Math.max(2, gap) + "%";
      const diff = Math.round(cnn.our_score - cnn.cnn_score);
      const sign = diff >= 0 ? "+" : "";
      $("#vs-note").textContent = `차이 ${sign}${diff}점`;
    } else {
      $("#vs-cnn").textContent = "--";
      $("#vs-note").textContent = "CNN 데이터 없음";
    }
  }

  /* ════════════════════════════════════════
     일별 기록
     ════════════════════════════════════════ */
  function renderDayTable(history) {
    if (!history) return;
    const tbody = $("#day-tbody");
    // D일 점수(D일 07:00 집계)는 그 전 미장 종가에 대한 반응 — 나스닥 칸은 앞 줄(직전 기록)의 종가를 둔다.
    // history.nasdaq_pct 자체는 투표 적중 판정이 D일 값으로 쓰므로 바꾸지 않는다.
    const rows = history.map((d, i) => {
      const prev = i > 0 ? history[i - 1] : null;
      return { ...d, nasdaq_close: prev ? prev.nasdaq_close : null, nasdaq_pct: prev ? prev.nasdaq_pct : null };
    });
    const recent = rows.slice(-10).reverse();
    tbody.innerHTML = recent.map((d) => {
      const pctCls = d.nasdaq_pct > 0 ? "up" : d.nasdaq_pct < 0 ? "down" : "dim";
      const pctStr = d.nasdaq_pct != null ? `${d.nasdaq_pct > 0 ? "+" : ""}${d.nasdaq_pct.toFixed(2)}%` : "—";
      return `<tr>
        <td class="dim">${d.date.slice(5)}</td>
        <td style="color:${scoreColor(d.score)};font-weight:700;" class="mono">${d.score != null ? Math.round(d.score) : "—"}</td>
        <td class="dim mono">${d.nasdaq_close ? Math.round(d.nasdaq_close).toLocaleString() : "—"}</td>
        <td class="${pctCls} mono" style="font-weight:600;">${pctStr}</td>
      </tr>`;
    }).join("");
  }

  /* ════════════════════════════════════════
     공유 유틸 · 토스트 · 초기화
     ════════════════════════════════════════ */
  const GONGTAM_SHARE_URL = "https://gongtam.com/";
  let _shareToastTimer = null;
  let _quickShareBusy = false;

  function showShareToast(msg) {
    if (typeof msg !== "string" || !msg.trim()) return;
    if (!document || typeof document.createElement !== "function" || !document.body || typeof document.body.appendChild !== "function") {
      return;
    }
    let el = document.getElementById("share-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "share-toast";
      el.className = "share-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.hidden = true;
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.hidden = false;
    el.classList.add("is-visible");
    if (_shareToastTimer !== null) clearTimeout(_shareToastTimer);
    _shareToastTimer = setTimeout(() => {
      el.classList.remove("is-visible");
      el.hidden = true;
      _shareToastTimer = null;
    }, 2400);
  }

  async function copyTextSafe(text) {
    const value = typeof text === "string" ? text : "";
    if (!value) return false;
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch { /* 아래 레거시 폴백 시도 */ }
    }
    if (document && typeof document.createElement === "function"
      && typeof document.execCommand === "function"
      && document.body && typeof document.body.appendChild === "function") {
      let ta = null;
      try {
        ta = document.createElement("textarea");
        ta.value = value;
        if (typeof ta.setAttribute === "function") ta.setAttribute("readonly", "");
        if (ta.style) {
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          ta.style.pointerEvents = "none";
        }
        document.body.appendChild(ta);
        if (typeof ta.select === "function") ta.select();
        return Boolean(document.execCommand("copy"));
      } catch {
        return false;
      } finally {
        if (ta && typeof ta.remove === "function") ta.remove();
      }
    }
    return false;
  }

  async function shareTextWithFallback(opts) {
    const title = opts && typeof opts.title === "string" && opts.title.trim() ? opts.title.trim() : "개미공탐지수";
    const url = opts && typeof opts.url === "string" && opts.url.trim() ? opts.url.trim() : GONGTAM_SHARE_URL;
    const rawText = opts && typeof opts.text === "string" && opts.text.trim() ? opts.text.trim() : url;
    const escapedUrl = url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const shareBody = rawText.replace(new RegExp(`(?:\\s*—\\s*|\\s*\\n)?${escapedUrl}$`), "").trim() || rawText;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: shareBody, url });
        return { ok: true, method: "share", aborted: false };
      } catch (e) {
        if (e && e.name === "AbortError") {
          return { ok: false, method: "share", aborted: true };
        }
      }
    }
    const clipPayload = rawText.includes(url) ? rawText : `${rawText} — ${url}`;
    const copied = await copyTextSafe(clipPayload);
    return { ok: copied, method: copied ? "clipboard" : "none", aborted: false };
  }

  function buildQuickShareSummary() {
    const c = DATA && DATA.current ? DATA.current : null;
    const scoreText = c && Number.isFinite(c.score)
      ? String(Math.round(c.score))
      : ((_raw$("#gauge-score")?.textContent || "--").trim() || "--");
    const gradeText = c && typeof c.grade === "string" && c.grade.trim()
      ? c.grade.trim()
      : (_raw$("#gauge-grade")?.textContent || "").trim();
    return `오늘 개미공탐지수 ${scoreText}점${gradeText ? ` (${gradeText})` : ""} — ${GONGTAM_SHARE_URL}`;
  }

  function initQuickShare() {
    const btn = _raw$("#btn-share-score");
    if (!btn) return;
    btn.addEventListener("click", async () => {
      if (_quickShareBusy) return;
      _quickShareBusy = true;
      const orig = btn.textContent;
      btn.disabled = true;
      try {
        const summary = buildQuickShareSummary();
        const res = await shareTextWithFallback({
          title: "개미공탐지수",
          text: summary,
          url: GONGTAM_SHARE_URL,
        });
        if (res.aborted) return;
        const msg = res.method === "share"
          ? "오늘 점수를 공유했습니다 ✓"
          : res.method === "clipboard"
            ? "점수·링크를 복사했습니다 ✓"
            : "공유·복사를 지원하지 않는 브라우저입니다.";
        showShareToast(msg);
        if (res.ok) {
          btn.textContent = res.method === "share" ? "공유 완료 ✓" : "점수·링크 복사됨 ✓";
          setTimeout(() => { btn.textContent = orig; }, 2400);
        }
      } finally {
        _quickShareBusy = false;
        btn.disabled = false;
      }
    });
  }

  /* ════════════════════════════════════════
     오늘의 공탐 밈카드 + 일일 미니 투표
     ════════════════════════════════════════ */
  const MEME_POLL_STORE_KEY = "gongtam.meme_poll.v1";
  const MEME_POLL_MAX_DAYS = 60;
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MEME_CARD_STALE_MS = 6 * 60 * 60 * 1000;
  const MEME_CARD_DATA_SKEW_MS = 2 * 60 * 60 * 1000;

  let _memeMeta = null;
  let _memeSvgUrl = null;
  let _memeLoadedStamp = null;
  let _memeRequestSeq = 0;
  let _memePendingUrl = null;
  let _memeSaveBusy = false;
  let _memeShareBusy = false;
  let _memePollMemory = {};

  function isStrictIsoDate(str) {
    if (typeof str !== "string" || !ISO_DATE_RE.test(str)) return false;
    const ms = Date.parse(str + "T00:00:00Z");
    if (!Number.isFinite(ms)) return false;
    return new Date(ms).toISOString().slice(0, 10) === str;
  }

  function isValidMemeCardMeta(meta) {
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) return false;
    if (meta.schema_version !== 1) return false;
    if (meta.sanitizer_passed !== true) return false;
    if (meta.stale === true) return false;
    if (Boolean(meta.deltas && meta.deltas.stale === true)) return false;
    if (!isStrictIsoDate(meta.date)) return false;
    if (!meta.dimensions || meta.dimensions.width !== 1080 || meta.dimensions.height !== 1350) return false;
    if (typeof meta.score !== "number" || !Number.isFinite(meta.score) || meta.score < 0 || meta.score > 100) return false;
    if (typeof meta.grade !== "string" || !meta.grade.trim()) return false;
    if (typeof meta.meme_caption !== "string" || !meta.meme_caption.trim()) return false;
    if (meta.updated_at != null) {
      const ts = parseTimestamp(meta.updated_at);
      if (ts == null) return false;
      const ageMs = Date.now() - ts;
      if (ageMs > MEME_CARD_STALE_MS || ageMs < -3600000) return false;
      const dataTs = DATA && DATA.updated_at != null ? parseTimestamp(DATA.updated_at) : null;
      if (dataTs != null && (dataTs - ts) > MEME_CARD_DATA_SKEW_MS) return false;
    }
    return true;
  }

  function hideMemeCard() {
    const sec = _raw$("#meme-card-section");
    if (sec) {
      sec.hidden = true;
      sec.style.display = "none";
    }
    const chip = _raw$("#chip-meme-card");
    if (chip) chip.style.display = "none";
  }

  function clearMemeCardState() {
    _memeMeta = null;
    _memeSvgUrl = null;
    _memeLoadedStamp = null;
    _memePendingUrl = null;
    hideMemeCard();
  }

  function revealMemeCard() {
    const sec = _raw$("#meme-card-section");
    if (sec) {
      sec.hidden = false;
      sec.style.display = "";
    }
    const chip = _raw$("#chip-meme-card");
    if (chip) {
      chip.style.display = "";
      if (!chip.dataset.bound) {
        chip.dataset.bound = "1";
        chip.addEventListener("click", () => {
          const target = document.getElementById("meme-card-section");
          if (!target || target.hidden) return;
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          const nav = _raw$("#chip-nav");
          if (nav) {
            nav.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
            chip.classList.add("active");
          }
        });
      }
    }
  }

  function setMemeStatus(msg) {
    const el = _raw$("#meme-card-status");
    if (!el) return;
    if (!msg) {
      el.textContent = "";
      el.hidden = true;
      return;
    }
    el.textContent = msg;
    el.hidden = false;
    setTimeout(() => {
      if (el.textContent === msg) {
        el.textContent = "";
        el.hidden = true;
      }
    }, 2400);
  }

  function readMemePollVotes() {
    const clean = {};
    const raw = readStore(MEME_POLL_STORE_KEY);
    if (typeof raw === "string" && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        const src = parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.votes && typeof parsed.votes === "object" && !Array.isArray(parsed.votes)
          ? parsed.votes
          : null;
        if (src) {
          Object.keys(src).forEach((day) => {
            const v = src[day];
            if (isStrictIsoDate(day) && (v === "up" || v === "down")) {
              clean[day] = v;
            }
          });
        }
      } catch { /* 손상된 localStorage 값은 무시하고 빈 상태 사용 */ }
    }
    Object.keys(_memePollMemory).forEach((day) => {
      const v = _memePollMemory[day];
      if (isStrictIsoDate(day) && (v === "up" || v === "down") && !clean[day]) {
        clean[day] = v;
      }
    });
    return clean;
  }

  function writeMemePollVote(dayStr, choice) {
    if (!isStrictIsoDate(dayStr) || (choice !== "up" && choice !== "down")) return readMemePollVotes();
    const votes = readMemePollVotes();
    if (votes[dayStr]) return votes; // 1일 1회 유지
    votes[dayStr] = choice;
    const pruned = {};
    const sortedDays = Object.keys(votes).sort().slice(-MEME_POLL_MAX_DAYS);
    sortedDays.forEach((d) => { pruned[d] = votes[d]; });
    _memePollMemory = pruned;
    writeStore(MEME_POLL_STORE_KEY, JSON.stringify({ v: 1, votes: pruned }));
    return pruned;
  }

  function prevIsoDay(dayStr) {
    const ms = Date.parse(dayStr + "T00:00:00Z");
    if (!Number.isFinite(ms)) return null;
    return new Date(ms - 86400000).toISOString().slice(0, 10);
  }

  function computeMemePollStreak(votes, dayStr) {
    if (!votes || !isStrictIsoDate(dayStr) || !votes[dayStr]) return 0;
    let streak = 0;
    let cur = dayStr;
    while (cur && (votes[cur] === "up" || votes[cur] === "down") && streak < MEME_POLL_MAX_DAYS) {
      streak += 1;
      cur = prevIsoDay(cur);
    }
    return streak;
  }

  function getMemePollQuestion(meta) {
    if (meta && typeof meta.poll_question === "string" && meta.poll_question.trim()) {
      return meta.poll_question.trim();
    }
    const level = meta && typeof meta.grade_level === "number" ? meta.grade_level : 2;
    if (level <= 1) return "오늘 공포 구간, 다음 장 방향은 어떻게 보시나요?";
    if (level >= 3) return "오늘 탐욕 구간, 다음 장 방향은 어떻게 보시나요?";
    return "오늘 개미 심리 기준, 다음 장 방향은 어떻게 보시나요?";
  }

  function renderMemePoll(meta) {
    if (!meta || !isStrictIsoDate(meta.date)) return;
    const qEl = _raw$("#meme-poll-question");
    const statusEl = _raw$("#meme-poll-status");
    const buttons = $$(".meme-poll-btn");
    if (qEl) qEl.textContent = getMemePollQuestion(meta);

    const votes = readMemePollVotes();
    const chosen = votes[meta.date] || null;
    buttons.forEach((btn) => {
      const val = btn.dataset.choice;
      const isSelected = chosen === val;
      btn.classList.toggle("is-selected", isSelected);
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      btn.disabled = Boolean(chosen);
    });
    if (statusEl) {
      if (chosen) {
        const label = chosen === "up" ? "상승 우세" : "하락 우세";
        const streak = computeMemePollStreak(votes, meta.date);
        const streakText = streak >= 2 ? ` · ${streak}일 연속 참여` : "";
        statusEl.textContent = `${meta.date} 참여 완료 · 내 선택: ${label}${streakText} (이 기기에 저장됨)`;
      } else {
        statusEl.textContent = "하루 한 번 선택할 수 있습니다. 선택한 기록은 이 브라우저에만 남습니다.";
      }
    }
  }

  function exportMemeSvgToPng(svgUrl, width, height) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) { reject(new Error("no-canvas")); return; }
          ctx.fillStyle = tok("--card");
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error("null-blob"));
          }, "image/png");
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error("svg-load-error"));
      img.src = svgUrl;
    });
  }

  function triggerMemeDownload(href, filename) {
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    a.click();
  }

  function buildMemeOneLiner(meta) {
    if (!meta || typeof meta !== "object") {
      return `[개미공탐지수] 오늘의 공탐 밈카드 — ${GONGTAM_SHARE_URL}`;
    }
    const score = Number.isFinite(meta.score) ? meta.score.toFixed(1) : "--";
    const grade = typeof meta.grade === "string" && meta.grade.trim() ? meta.grade.trim() : "";
    const caption = typeof meta.meme_caption === "string" ? meta.meme_caption.trim() : "";
    const hangang = meta.hangang && meta.hangang.available === true && typeof meta.hangang.display_text === "string" && meta.hangang.display_text.trim()
      ? ` · 한강수온 ${meta.hangang.display_text.trim()}`
      : "";
    const head = grade ? `[개미공탐지수] ${score}점 (${grade})` : `[개미공탐지수] ${score}점`;
    const body = caption ? ` · ${caption}` : "";
    return `${head}${body}${hangang} — ${GONGTAM_SHARE_URL}`;
  }

  async function loadMemeCard(stamp, opts) {
    const sec = _raw$("#meme-card-section");
    if (!sec) return false;
    const force = Boolean(opts && opts.force);
    const key = typeof stamp === "string" && stamp.trim() ? stamp.trim() : null;
    if (!force && key && _memeLoadedStamp === key && _memeMeta && isValidMemeCardMeta(_memeMeta)) {
      renderMemePoll(_memeMeta);
      return true;
    }

    const reqSeq = ++_memeRequestSeq;
    const bust = force
      ? (key ? `${key}-${reqSeq}` : `${Date.now()}-${reqSeq}`)
      : (key || `${Date.now()}-${reqSeq}`);
    const jsonUrl = "./assets/meme-card.json?v=" + encodeURIComponent(bust);
    const svgUrl = "./assets/meme-card.svg?v=" + encodeURIComponent(bust);

    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const res = await fetch(jsonUrl, ctrl ? { signal: ctrl.signal } : undefined);
      if (reqSeq !== _memeRequestSeq) return false;
      if (!res || !res.ok) {
        clearMemeCardState();
        return false;
      }
      const meta = await res.json();
      if (reqSeq !== _memeRequestSeq) return false;
      if (!isValidMemeCardMeta(meta)) {
        clearMemeCardState();
        return false;
      }

      const imgEl = _raw$("#meme-card-img");
      if (!imgEl) {
        clearMemeCardState();
        return false;
      }

      const commitMemeCard = () => {
        if (reqSeq !== _memeRequestSeq || _memePendingUrl !== svgUrl) return;
        _memePendingUrl = null;
        if (!isValidMemeCardMeta(meta)) {
          clearMemeCardState();
          return;
        }
        _memeMeta = meta;
        _memeSvgUrl = svgUrl;
        _memeLoadedStamp = key || meta.updated_at || meta.date;

        const dateEl = _raw$("#meme-card-date");
        const capEl = _raw$("#meme-card-caption");
        const badgesEl = _raw$("#meme-card-badges");
        const discEl = _raw$("#meme-card-disc");

        if (dateEl) {
          const mode = meta.realtime ? "실시간" : "일일 집계";
          dateEl.textContent = `${meta.date} · ${mode}`;
        }
        if (capEl) capEl.textContent = meta.meme_caption.trim();
        if (badgesEl) {
          badgesEl.textContent = "";
          const badgeTexts = [];
          if (meta.divergence && typeof meta.divergence.extreme_badge === "string" && meta.divergence.extreme_badge.trim()) {
            badgeTexts.push(meta.divergence.extreme_badge.trim());
          }
          if (meta.divergence && typeof meta.divergence.divergence_badge === "string" && meta.divergence.divergence_badge.trim()) {
            badgeTexts.push(meta.divergence.divergence_badge.trim());
          }
          if (meta.hangang && meta.hangang.available === true && typeof meta.hangang.badge_label === "string" && meta.hangang.badge_label.trim()) {
            badgeTexts.push(meta.hangang.badge_label.trim());
          }
          badgeTexts.forEach((txt) => {
            const span = document.createElement("span");
            span.className = "meme-card-badge";
            span.textContent = txt;
            badgesEl.appendChild(span);
          });
        }
        if (discEl) {
          discEl.textContent = typeof meta.disclaimer === "string" && meta.disclaimer.trim()
            ? meta.disclaimer.trim()
            : "본 카드는 시장 심리 관찰 참고용이며 투자 권유가 아닙니다.";
        }

        renderMemePoll(meta);
        revealMemeCard();
      };

      _memePendingUrl = svgUrl;
      imgEl.onload = commitMemeCard;
      imgEl.onerror = () => {
        if (reqSeq !== _memeRequestSeq) return;
        clearMemeCardState();
      };
      imgEl.loading = "eager";
      imgEl.alt = `${meta.date} 개미공탐지수 ${Math.round(meta.score)}점 (${meta.grade}) 밈카드`;
      imgEl.src = svgUrl;
      if (imgEl.complete && Number.isFinite(imgEl.naturalWidth) && imgEl.naturalWidth > 0) {
        commitMemeCard();
      }
      return true;
    } catch {
      if (reqSeq === _memeRequestSeq) clearMemeCardState();
      return false;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  function initMemeCard() {
    const saveBtn = _raw$("#btn-meme-save");
    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        if (!_memeMeta || !_memeSvgUrl || _memeSaveBusy) return;
        _memeSaveBusy = true;
        const orig = saveBtn.textContent;
        saveBtn.disabled = true;
        saveBtn.textContent = "이미지 준비 중…";
        const day = _memeMeta.date;
        try {
          const blob = await exportMemeSvgToPng(_memeSvgUrl, 1080, 1350);
          const href = URL.createObjectURL(blob);
          try {
            triggerMemeDownload(href, `gongtam-meme-${day}.png`);
          } finally {
            setTimeout(() => URL.revokeObjectURL(href), 1500);
          }
          setMemeStatus("PNG 이미지를 저장했습니다 ✓");
          showShareToast("PNG 이미지를 저장했습니다 ✓");
        } catch {
          try {
            triggerMemeDownload(_memeSvgUrl, `gongtam-meme-${day}.svg`);
            setMemeStatus("SVG 이미지로 저장했습니다 ✓");
            showShareToast("SVG 이미지로 저장했습니다 ✓");
          } catch {
            setMemeStatus("이미지 저장에 실패했습니다.");
            showShareToast("이미지 저장에 실패했습니다.");
          }
        } finally {
          _memeSaveBusy = false;
          saveBtn.disabled = false;
          saveBtn.textContent = orig;
        }
      });
    }

    const shareBtn = _raw$("#btn-meme-share");
    if (shareBtn) {
      shareBtn.addEventListener("click", async () => {
        if (!_memeMeta || _memeShareBusy) return;
        _memeShareBusy = true;
        shareBtn.disabled = true;
        try {
          const line = buildMemeOneLiner(_memeMeta);
          const res = await shareTextWithFallback({
            title: "오늘의 개미공탐지수 밈카드",
            text: line,
            url: GONGTAM_SHARE_URL,
          });
          if (res.aborted) return;
          const msg = res.method === "share"
            ? "밈카드를 공유했습니다 ✓"
            : res.method === "clipboard"
              ? "공유 문구와 링크를 복사했습니다 ✓"
              : "공유·복사를 지원하지 않는 브라우저입니다.";
          setMemeStatus(msg);
          showShareToast(msg);
        } finally {
          _memeShareBusy = false;
          shareBtn.disabled = false;
        }
      });
    }

    const copyBtn = _raw$("#btn-meme-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        if (!_memeMeta) return;
        const line = buildMemeOneLiner(_memeMeta);
        const copied = await copyTextSafe(line);
        if (copied) {
          setMemeStatus("한줄 요약을 복사했습니다 ✓");
          showShareToast("한줄 요약을 복사했습니다 ✓");
          return;
        }
        const res = await shareTextWithFallback({
          title: "개미공탐지수 밈카드",
          text: line,
          url: GONGTAM_SHARE_URL,
        });
        if (res.aborted) return;
        const msg = res.method === "share"
          ? "한줄 요약을 공유했습니다 ✓"
          : "복사 기능을 지원하지 않는 브라우저입니다.";
        setMemeStatus(msg);
        showShareToast(msg);
      });
    }

    $$(".meme-poll-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!_memeMeta || !isStrictIsoDate(_memeMeta.date)) return;
        const choice = btn.dataset.choice;
        if (choice !== "up" && choice !== "down") return;
        writeMemePollVote(_memeMeta.date, choice);
        renderMemePoll(_memeMeta);
      });
    });

    const revalidateMemeCard = () => {
      if (_memeMeta && !isValidMemeCardMeta(_memeMeta)) {
        clearMemeCardState();
      } else if (_memeMeta) {
        renderMemePoll(_memeMeta);
      }
      const stamp = DATA && typeof DATA.updated_at === "string" ? DATA.updated_at : undefined;
      loadMemeCard(stamp, { force: true }).catch(() => {});
    };
    window.addEventListener("pageshow", revalidateMemeCard);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") revalidateMemeCard();
    });
  }

  initGauge();
  initVote();
  initQuickShare();
  initMemeCard();
  loadData();
  loadMemeCard().catch(() => {});

  // 화면 폭이 바뀔 때 SVG 차트를 선명하게 다시 그린다
  let _resizeTimer = null;
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("resize", () => {
      if (!DATA) return;
      clearTimeout(_resizeTimer);
      _resizeTimer = setTimeout(() => {
        renderTrendChart(_currentTrendDays);
        if (DATA && DATA.realtime_24h) renderSparkline(DATA.realtime_24h, _lastDelta24h);
      }, 150);
    });
  }

  // 1분마다 자동 갱신 (채팅/투표/스크롤 건드리지 않음)
  setInterval(loadData, 60 * 1000);

})();
