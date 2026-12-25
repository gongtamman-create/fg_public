(() => {
'use strict';
// BEGIN generated scorer
const tiers = [
  [80, "철벽 방어", "내 방어력의 일등 공신은 뭘까?"],
  [60, "균형 방어", "생활비 한 달이 늘면 몇 점이 될까?"],
  [40, "주의 구간", "한 칸만 바꾼다면 어디부터 짚어볼까?"],
  [20, "위험 노출", "장이 흔들릴 때 잠은 잘 올까?"],
  [0, "비상 경보", "오늘 내 마음에 여유가 얼마나 남았을까?"],
];
const bands = [
  [20, "극단적 공포"],
  [40, "공포"],
  [60, "중립"],
  [80, "탐욕"],
  [100, "극단적 탐욕"],
];
const verdicts = ["방어력이 공탐지수보다 낮아요", "두 점수가 딱 맞아떨어졌어요", "방어력이 공탐지수보다 높아요", "오늘은 방어력만 표시해요"];
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const integer = (n, min, max) => Number.isFinite(n) ? clamp(Math.trunc(n), min, max) : min;
const tierAt = score => tiers.find(row => score >= row[0]);
function computeScore(stockPct, leverage, cashMonths, hasStoploss, market) {
  const stock = integer(stockPct, 0, 100);
  const lev = integer(leverage, 1, 3);
  const cash = integer(cashMonths, 0, 24);
  const alert = Number(hasStoploss === true);
  const score = clamp(100 - stock - lev * 15 + cash * 2 + alert * 10, 0, 100);
  const [, tier, copy] = tierAt(score);
  const market_fg = typeof market === 'number' && !Number.isNaN(market) ? clamp(market, 0, 100) : null;
  const market_grade = market_fg === null ? null : bands.find(row => market_fg <= row[0])[1];
  const verdict = verdicts[market_fg === null ? 3 : score < market_fg ? 0 : score > market_fg ? 2 : 1];
  return {score, tier, market_fg, market_grade, verdict, copy};
}
// END generated scorer

const key = 'gt_survival_v1';
const note = '참고용 자가진단 · 투자 권유 아님';
const day = (now = Date.now()) => new Date(now + 32400000).toISOString().slice(0, 10);
function previous() {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 160) return null;
    const record = JSON.parse(raw);
    if (!record || Object.keys(record).sort().join() !== 'bucket,date,score') return null;
    const {score, bucket, date} = record;
    if (!Number.isInteger(score) || score < 0 || score > 100 || bucket !== tierAt(score)[1]) return null;
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || date > day() ||
        new Date(date).toISOString().slice(0, 10) !== date) return null;
    return record;
  } catch { return null; }
}
function remember({score, tier}) {
  try { localStorage.setItem(key, JSON.stringify({score, bucket: tier, date: day()})); }
  catch { /* Storage may be disabled. */ }
}

function marketValue(data, now = Date.now()) {
  const row = data?.current;
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 100;
  if (!row || Array.isArray(row)) return null;
  if (row.realtime === true) {
    const stamp = row.realtime_time;
    if (typeof stamp === 'string' && /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d$/.test(stamp)) {
      const t = Date.parse(stamp.replace(' ', 'T') + '+09:00');
      if (valid(row.score) && t <= now && now - t <= 7200000 && day(t) === stamp.slice(0, 10)) return row.score;
    }
  }
  if (row.date !== day(now)) return null;
  const daily = row.realtime === true ? row.daily_score : row.score ?? row.daily_score;
  return valid(daily) ? daily : null;
}

async function loadMarket() {
  if (location.protocol === 'file:') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch('/data.json', {
      credentials: 'omit', mode: 'same-origin', redirect: 'error',
      referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal
    });
    return response.ok ? (await response.json())?.current ?? null : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

function marketText(r) {
  return r.market_fg === null ? '오늘 공탐 확인 불가' : '오늘 공탐 ' + r.market_fg + ' · ' + r.market_grade;
}

function draw(ctx, r) {
  const ink = '#10392f', lime = '#d2f871', paper = '#fffdf3', mint = '#b8d5c8';
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function text(value, x, y, size, color = paper, weight = 700, max = 938) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
    ctx.fillText(String(value), x, y, max);
  }
  box(0, 0, 1080, 1350, ink);
  text('개미공탐지수', 72, 104, 46, lime);
  text(day().replaceAll('-', '.'), 746, 102, 38, mint, 600, 262);
  box(72, 153, 936, 3, '#548071');
  text('내 계좌 방어력', 72, 265, 55);
  text(r.score, 56, 545, 286, paper, 800, 544);
  // A shield with nested contour lines and a four-point glint.
  ctx.save();
  ctx.translate(828, 384);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, -174);
    ctx.lineTo(161, -113);
    ctx.bezierCurveTo(161, 55, 125, 114, 0, 188);
    ctx.bezierCurveTo(-125, 114, -161, 55, -161, -113);
    ctx.closePath();
    ctx.lineWidth = 6;
    ctx.strokeStyle = lime;
    ctx.stroke();
    ctx.scale(0.85, 0.85);
  }
  ctx.fillStyle = lime;
  ctx.beginPath();
  ctx.moveTo(0, -130);
  ctx.quadraticCurveTo(16, -16, 130, 0);
  ctx.quadraticCurveTo(16, 16, 0, 130);
  ctx.quadraticCurveTo(-16, 16, -130, 0);
  ctx.quadraticCurveTo(-16, -16, 0, -130);
  ctx.fill();
  ctx.restore();
  text(r.tier, 76, 657, 72, lime);
  function bar(y, value, color) {
    box(72, y, 936, 23, '#396253');
    if (value !== null) box(72, y, value * 9.36, 23, color);
  }
  bar(708, r.score, lime);
  text(marketText(r), 72, 838, 56);
  bar(876, r.market_fg, paper);
  box(0, 972, 1080, 378, paper);
  text(r.verdict, 72, 1083, 59, ink, 800);
  text(r.copy, 72, 1165, 45, ink, 500);
  box(72, 1221, 936, 3, '#cadace');
  text(note, 72, 1298, 35, ink, 600, 640);
  text('gongtam.com', 747, 1298, 35, ink, 800, 261);
}

async function exportCard(canvas, share) {
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!png) throw new Error('PNG');
  const name = 'gongtam-' + day() + '.png';
  if (share && navigator.share && typeof File === 'function') {
    try {
      const files = [new File([png], name, {type: 'image/png'})];
      if (!navigator.canShare || navigator.canShare({files})) {
        await navigator.share({files});
        return '공유를 마쳤어요.';
      }
    } catch (error) {
      if (error?.name === 'AbortError') return '공유를 취소했어요.';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(png);
  link.download = name;
  document.body.append(link);
  try { link.click(); }
  finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  return 'PNG 저장을 요청했어요.';
}

function mount(root) {
  if (root.querySelector('.gt-check')) return;
  function add(parent, tag, style, text) {
    const el = document.createElement(tag);
    if (style) el.className = 'gt-' + style;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }
  function button(parent, text, style, action) {
    const el = add(parent, 'button', style, text);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }

  const panel = add(root, 'div', 'check');
  const form = add(panel, 'div', 'form');
  add(form, 'div', 'kicker', '개미공탐지수   /   10초 자가진단');
  add(form, 'h2', 'title', '내 계좌, 오늘 공탐 몇 점에 버티나?');
  add(form, 'p', 'fine', note);
  const last = previous();
  if (last) add(form, 'p', 'fine', '지난 기록 · ' + last.date + ' · ' + last.score + '점 · ' + last.bucket);

  function slider(title, max, initial, unit) {
    const label = add(form, 'label', 'field');
    const line = add(label, 'span', 'line');
    add(line, 'span', '', title);
    const value = add(line, 'b');
    const input = add(label, 'input');
    Object.assign(input, {type: 'range', min: '0', max: String(max), value: String(initial)});
    input.setAttribute('aria-label', title);
    function show() {
      value.textContent = input.value + unit;
      input.setAttribute('aria-valuetext', value.textContent);
      input.style.setProperty('--fill', (input.valueAsNumber / max * 100) + '%');
    }
    show();
    input.addEventListener('input', () => { show(); render(true); });
    return () => input.valueAsNumber;
  }
  function choices(title, options) {
    const group = add(form, 'div', 'field');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', title);
    add(group, 'span', '', title);
    const row = add(group, 'div', 'options');
    let active = 0;
    const buttons = options.map((name, i) => button(row, name, 'choice', () => {
      active = i;
      select();
      render(true);
    }));
    function select() {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));
    }
    select();
    return () => active;
  }
  const stock = slider('주식 비중', 100, 50, '%');
  const leverage = choices('레버리지', ['1배', '2배', '3배']);
  const cash = slider('현금으로 버틸 개월', 24, 3, '개월');
  const alert = choices('손절 알림 켜뒀나?', ['OFF', 'ON']);
  const live = add(form, 'div', 'live');
  live.setAttribute('role', 'status');
  const headline = add(live, 'strong');
  const contrast = add(live, 'span');
  add(form, 'p', 'fine', '입력값은 전송하지 않아요. 점수·등급·날짜만 이 기기에 남아요.');

  const result = add(panel, 'div', 'result');
  const canvas = add(result, 'canvas', 'card');
  canvas.width = 1080;
  canvas.height = 1350;
  canvas.setAttribute('role', 'img');
  const ctx = canvas.getContext?.('2d');
  const actions = add(result, 'div', 'options');
  const status = add(result, 'div', 'message');
  status.setAttribute('role', 'status');
  const buttons = ['카드 공유', 'PNG 저장'].map((label, i) =>
    button(actions, label, 'action', async () => {
      buttons.forEach(b => b.disabled = true);
      try {
        render(true);
        status.textContent = await exportCard(canvas, i === 0);
      } catch { status.textContent = '카드를 저장하지 못했어요. 다시 시도해 주세요.'; }
      finally { buttons.forEach(b => b.disabled = false); }
    }));
  if (!ctx) {
    canvas.hidden = actions.hidden = true;
    status.textContent = '이 브라우저에서는 카드 저장이 어려워요.';
  }

  let current = null;
  function render(save = false) {
    const r = computeScore(stock(), leverage() + 1, cash(), alert() === 1, marketValue({current}));
    headline.textContent = '내 방어력 ' + r.score + '점 · ' + r.tier;
    contrast.textContent = marketText(r) + (r.market_fg === null ? ' · 비교 보류' : ' · ' + r.verdict);
    canvas.setAttribute('aria-label', headline.textContent + ' · ' + contrast.textContent + ' · ' + r.copy);
    if (ctx) draw(ctx, r);
    if (save) remember(r);
  }
  let pending = false;
  async function refresh() {
    if (pending) return;
    render();
    if (document.hidden) return;
    pending = true;
    try { current = await loadMarket(); }
    finally { pending = false; render(); }
  }
  refresh();
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
  setInterval(refresh, 300000);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {computeScore, previous, remember, marketValue, exportCard, draw, loadMarket, mount};
} else {
  document.querySelectorAll('[data-survival-card]').forEach(mount);
}
})();
