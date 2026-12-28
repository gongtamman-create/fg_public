/* 영어 첫 화면(/en/)의 숫자 — 공개 data.json 하나만 읽는다. 값이 없으면 "–" 로 두고 지어내지 않는다. */
(function () {
  "use strict";
  var NONE = "\u2013", MINUS = "\u2212";
  var css = getComputedStyle(document.documentElement);
  var tok = function (name) { return css.getPropertyValue(name).trim(); };
  var $ = function (id) { return document.getElementById(id); };
  var num = function (v) { return typeof v === "number" && isFinite(v) ? v : null; };
  var score = function (v) { v = num(v); return v !== null && v >= 0 && v <= 100 ? v : null; };
  var list = function (v) { return Array.isArray(v) ? v : []; };
  var set = function (id, text, color) { var el = $(id); if (el) { el.textContent = text; el.style.color = color || ""; } };
  var signed = function (v, digits) {
    var s = Math.abs(v).toFixed(digits);
    return (Number(s) === 0 ? "" : v > 0 ? "+" : MINUS) + s;
  };

  var LEVELS = [
    [20, "Extreme Fear", "--red", "--red-soft"], [40, "Fear", "--orange", "--orange-soft"],
    [60, "Neutral", "--yellow", "--yellow-soft"], [80, "Greed", "--green", "--green-soft"],
    [100, "Extreme Greed", "--green-dark", "--green-soft"]
  ];
  function level(v) {
    for (var i = 0; i < LEVELS.length; i++) if (v <= LEVELS[i][0]) return { name: LEVELS[i][1], color: tok(LEVELS[i][2]), soft: tok(LEVELS[i][3]) };
    return null;
  }

  // CNN 의 구간 경계는 우리와 다르다 — CNN 이 준 등급을 옮기기만 하고 다시 계산하지 않는다
  var CNN_GRADES = { "극단적 공포": 0, "공포": 1, "중립": 2, "탐욕": 3, "극단적 탐욕": 4 };
  function cnnLevel(word) {
    var i = typeof word === "string" && Object.prototype.hasOwnProperty.call(CNN_GRADES, word) ? CNN_GRADES[word] : -1;
    return i < 0 ? null : level(LEVELS[i][0]);
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function day(iso) {
    var m = typeof iso === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
    if (!m) return null;
    var at = Date.UTC(+m[1], m[2] - 1, +m[3]);
    if (new Date(at).toISOString().slice(0, 10) !== iso) return null;   // 2월 31일 같은 없는 날짜
    return { text: MONTHS[m[2] - 1] + " " + Number(m[3]), at: at };
  }
  // 실시간 점수를 잰 때 — data.json 의 "2026-12-28 13:30:11"(한국 시간) 꼴만 받는다
  function moment(text) {
    var m = typeof text === "string" ? /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(text) : null, d = m && day(m[1]);
    if (!d) return null;
    var h = Number(m[2]);
    return { text: d.text + ", " + (h % 12 || 12) + ":" + m[3] + (h < 12 ? " a.m." : " p.m."), at: d.at + (h * 60 + Number(m[3]) - 540) * 60000 };
  }
  function ago(at) {
    var min = Math.floor((Date.now() - at) / 60000);
    if (!(min >= 0)) return "";
    if (min < 1) return "just now";
    if (min < 60) return min + " min ago";
    var h = Math.floor(min / 60);
    if (h < 48) return h + (h === 1 ? " hour ago" : " hours ago");
    return Math.floor(h / 24) + " days ago";
  }

  /* ── 게이지 — 한국어 첫 화면(app.js)과 같은 눈금 ── */
  function gauge(v) {
    if (v === null) {
      ["gauge-needle", "gauge-needle-inner"].forEach(function (id) { $(id).setAttribute("cx", "-100"); });
      set("gauge-score", NONE, tok("--dim"));
      set("gauge-grade", "No score right now", tok("--dim"));
      $("gauge-grade").style.background = $("gauge-grade").style.borderColor = "";
      return;
    }
    var angle = Math.PI * 0.985 + (v / 100) * Math.PI * 1.03;
    ["gauge-needle", "gauge-needle-inner"].forEach(function (id) {
      $(id).setAttribute("cx", (140 + 120 * Math.cos(angle)).toFixed(2));
      $(id).setAttribute("cy", (155 + 120 * Math.sin(angle)).toFixed(2));
    });
    var lv = level(v);
    $("gauge-needle-inner").setAttribute("fill", lv.color);
    set("gauge-score", String(Math.round(v)), lv.color);
    set("gauge-grade", lv.name, lv.color);
    $("gauge-grade").style.background = lv.soft;
    $("gauge-grade").style.borderColor = lv.color;
  }

  function showScore(id, v) { set(id, v === null ? NONE : String(Math.round(v)), v === null ? null : level(v).color); }
  function showChange(id, v, digits, unit) {
    set(id, v === null ? NONE : signed(v, digits) + unit, v === null || Number(Math.abs(v).toFixed(digits)) === 0 ? null : tok(v > 0 ? "--green" : "--red"));
  }

  function summary(days) {
    var last = days[days.length - 1];
    if (!last) return "The daily score is not available right now. Please check again later.";
    var text = "On " + last.day.text + ", the daily score was " + last.score.toFixed(1) + ", in the " + level(last.score).name + " range.";
    var before = days[days.length - 2];
    if (before && last.day.at - before.day.at === 86400000) {
      var diff = Math.round((last.score - before.score) * 10) / 10;
      text += diff === 0 ? " That is the same as the day before." :
        " That is " + Math.abs(diff).toFixed(1) + " points " + (diff > 0 ? "higher" : "lower") + " than the day before (" + before.score.toFixed(1) + ").";
    }
    var week = days.filter(function (d) { return last.day.at - d.day.at < 7 * 86400000; });
    if (week.length >= 4) {
      text += (week.length === 7 ? " The average over the last 7 days is " : " The average of the " + week.length + " scores recorded in the last 7 days is ") + (week.reduce(function (a, d) { return a + d.score; }, 0) / week.length).toFixed(1) + ".";
    }
    return text;
  }

  function table(days) {
    var body = $("en-days");
    body.textContent = "";
    days.slice(-10).reverse().forEach(function (d) {
      var before = days[days.indexOf(d) - 1];
      var next = before && d.day.at - before.day.at === 86400000;
      var row = document.createElement("tr"), lv = level(d.score);
      [[d.day.text, "th"], [d.score.toFixed(1), "td", lv.color], [lv.name, "td", lv.color], [next ? signed(d.score - before.score, 1) : NONE, "td"]].forEach(function (c) {
        var cell = document.createElement(c[1]);
        if (c[1] === "th") cell.scope = "row";
        cell.textContent = c[0];
        if (c[2]) cell.style.color = c[2];
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
  }

  /* ── 추이 차트 — 빈 날은 잇지 않는다 ── */
  var SVG = "http://www.w3.org/2000/svg";
  function chart(days, span) {
    var svg = $("en-trend"), W = Math.max(280, Math.round(svg.getBoundingClientRect().width) || 720), H = Math.max(200, Math.round(svg.getBoundingClientRect().height) || 260);
    var L = 34, R = 10, T = 12, B = 26, last = days[days.length - 1];
    svg.textContent = "";
    svg.onpointermove = svg.onpointerdown = svg.onpointerleave = null;
    set("en-point", "");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    if (!last) return;
    var from = last.day.at - (span - 1) * 86400000;
    var x = function (at) { return L + (W - L - R) * (at - from) / Math.max(1, last.day.at - from); };
    var y = function (v) { return T + (H - T - B) * (1 - v / 100); };
    var add = function (tag, attrs, text) {
      var el = document.createElementNS(SVG, tag);
      Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
      if (text) el.textContent = text;
      svg.appendChild(el);
      return el;
    };
    [0, 25, 50, 75, 100].forEach(function (v) {
      add("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: tok("--card-border") });
      add("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end", "class": "en-axis" }, String(v));
    });
    var seen = days.filter(function (d) { return d.day.at >= from; });
    var ticks = W < 480 ? 3 : 5;
    for (var i = 0; i < ticks; i++) {
      var at = from + Math.round((span - 1) * i / (ticks - 1)) * 86400000;
      add("text", { x: x(at), y: H - 6, "text-anchor": i === 0 ? "start" : i === ticks - 1 ? "end" : "middle", "class": "en-axis" }, day(new Date(at).toISOString().slice(0, 10)).text);
    }
    var line = function (key, attrs) {
      var d = "", prev = null;
      seen.forEach(function (p) {
        if (p[key] === null) return;
        d += (prev !== null && p.day.at - prev === 86400000 ? "L" : "M") + x(p.day.at).toFixed(1) + " " + y(p[key]).toFixed(1);
        prev = p.day.at;
      });
      // 앞뒤가 다 빈 하루는 선이 안 생긴다 — 점으로 찍는다
      seen.forEach(function (p, i) {
        var near = function (q) { return q && q[key] !== null && Math.abs(q.day.at - p.day.at) === 86400000; };
        if (p[key] !== null && !near(seen[i - 1]) && !near(seen[i + 1])) add("circle", { cx: x(p.day.at), cy: y(p[key]), r: 2, fill: attrs.stroke });
      });
      if (d) add("path", Object.assign({ d: d, fill: "none", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, attrs));
    };
    line("hybrid", { stroke: tok("--orange"), "stroke-dasharray": "4 4", "stroke-width": 1.5 });
    line("score", { stroke: tok("--blue") });
    var dot = add("circle", { r: 4, fill: tok("--blue"), stroke: tok("--card"), "stroke-width": 2 });
    var show = function (p) {
      dot.setAttribute("cx", x(p.day.at));
      dot.setAttribute("cy", y(p.score));
      set("en-point", p.day.text + ": " + p.score.toFixed(1) + " (" + level(p.score).name + ")" + (p.hybrid === null ? "" : ", with AI " + p.hybrid.toFixed(1)));
    };
    if (!seen.length) return;
    show(seen[seen.length - 1]);
    svg.onpointermove = svg.onpointerdown = function (e) {
      var px = e.clientX - svg.getBoundingClientRect().left;
      show(seen.reduce(function (a, b) { return Math.abs(x(b.day.at) - px) < Math.abs(x(a.day.at) - px) ? b : a; }));
    };
    svg.onpointerleave = function () { show(seen[seen.length - 1]); };
  }

  function render(data) {
    var now = data.current || {}, delta = data.realtime_delta || {}, nasdaq = data.nasdaq || {}, cnn = data.cnn_comparison || {};
    var live = score(now.score), daily = score(now.daily_score);
    // 실시간 값이 없으면 current.score 는 일일 점수다 — 이름도 그렇게 바꾼다
    var isLive = now.realtime === true, time = isLive ? moment(now.realtime_time) : null, d = day(now.date);
    gauge(live);
    set("en-kind", isLive ? "Live score" : "Daily score");
    set("en-asof", time ? time.text + " Korea time" + (ago(time.at) ? " \u00b7 " + ago(time.at) : "") : d ? d.text : "");
    showScore("en-daily", daily);
    showScore("en-hybrid", score(now.hybrid_score));
    showChange("en-gap", live !== null && daily !== null && isLive ? live - daily : null, 0, "");
    var change = function (v) { v = num(v); return delta.stale === false && v !== null && Math.abs(v) <= 100 ? v : null; };
    showChange("en-1h", change(delta.delta_1h), 1, " pts");
    showChange("en-24h", change(delta.delta_24h), 1, " pts");
    var price = num(nasdaq.price);
    if (price !== null && price <= 0) price = null;
    set("en-nasdaq", price === null ? NONE : Math.round(price).toLocaleString("en-US"));
    showChange("en-nasdaq-pct", price === null ? null : num(nasdaq.change_pct), 2, "%");
    var theirs = score(cnn.cnn_score), cnnLv = theirs === null ? null : cnnLevel(cnn.cnn_grade);
    showScore("en-our", live);
    set("en-cnn", theirs === null ? NONE : String(Math.round(theirs)), cnnLv && cnnLv.color);
    set("en-our-grade", live === null ? "" : level(live).name, live === null ? null : level(live).color);
    set("en-cnn-grade", cnnLv ? cnnLv.name : "", cnnLv && cnnLv.color);
    var gap = live !== null && theirs !== null ? live - theirs : null;
    set("en-vs-gap", gap === null ? NONE : Math.abs(gap).toFixed(1));
    set("en-vs-note", gap === null ? "" : Math.abs(gap) < 0.05 ? "about the same" : gap > 0 ? "Gongtam is higher" : "Gongtam is lower");
    var byDay = {};   // 같은 날이 둘이면 뒤의 것
    list(data.history).forEach(function (h) {
      var at = h && day(h.date);
      if (at && score(h.score) !== null) byDay[at.at] = { day: at, score: h.score, hybrid: score(h.hybrid) };
    });
    var days = Object.keys(byDay).map(function (k) { return byDay[k]; }).sort(function (a, b) { return a.day.at - b.day.at; });
    set("en-summary", summary(days));
    table(days);
    return days;
  }

  var days = [], span = 30, tabs = document.querySelectorAll(".chart-tab");
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      span = Number(tab.getAttribute("data-days")) || 30;
      tabs.forEach(function (t) { t.classList.toggle("active", t === tab); t.setAttribute("aria-pressed", String(t === tab)); });
      chart(days, span);
    });
  });
  var width = 0;
  window.addEventListener("resize", function () {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    chart(days, span);
  });

  function load() {
    fetch("/data.json?v=" + Date.now()).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      days = render(data && typeof data === "object" ? data : {});
      chart(days, span);
    }).catch(function () {
      if (days.length) { set("en-asof", "Update failed. Showing the last data received."); return; }
      set("en-asof", "");
      set("gauge-grade", "Could not load");
      set("en-summary", "The numbers could not be loaded. Please refresh the page in a moment.");
    });
  }
  load();
  setInterval(function () { if (!document.hidden) load(); }, 300000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
})();
