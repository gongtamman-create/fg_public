/**
 * 프론트엔드.
 *
 * 운세를 여기서 직접 계산한다. 일주(60)까지 넣으면 경우의 수가 8천을 넘어
 * 미리 구워 둘 수 없기 때문이다. 서버와 같은 엔진 파일을 그대로 불러 쓰므로
 * 로직이 갈라질 일은 없다.
 *
 * data.json 에는 시장 데이터와 종목 표만 담긴다.
 * 생년월일은 이 브라우저를 떠나지 않으며 localStorage 외에 남지 않는다.
 */

import { buildFortune, isoDay, kstDate, marketAge } from './engine.js?v=f1b27851';
import { stockCompatibility, compatLine, josa } from './compat.js?v=f1b27851';
import { SECTOR_KO } from './zodiac.js?v=f1b27851';
import {
  renderShareCard,
  exportSvgToPng,
  UNSE_SHARE_URL,
  formatFortuneShareText,
  formatFortuneCardShareText,
  copyTextWithFallback,
  shareTextWithFallback,
} from './share.js?v=f1b27851';

const $ = (id) => document.getElementById(id);
const STORE_KEY = 'fortune.birth';
const MARKET_KEY = 'fortune.market';
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

let DATA = null;
let TICKERS = null;   // 짧은 키를 엔진이 아는 이름으로 편 것
let CURRENT = null;   // 마지막으로 그린 운세 (공유에 쓴다)
let MARKET = 'KR';    // 인연 종목을 어느 시장에서 고를지
let displayedDay = null; // 머리말과 시세 경고를 그린 한국 날짜
let DATA_KEY = null;     // 지금 화면에 실린 data.json 을 받은 15분 구간
let pendingKey = null;   // 복귀와 주기 확인이 겹쳐도 같은 구간은 한 번만 받는다.
let LAST_LOOKUP = null;  // 마지막으로 검색한 말. 새 시세로 검색 결과를 다시 그릴 때 쓴다.
let suggestIndex = -1;   // 커스텀 자동완성 키보드 선택 위치
let shareBusy = false;   // 공유 이미지 생성 중복 실행 방지
let CARD_META = null;         // 정적 오늘의 투자운세 카드 메타데이터(fortune-card.json)
let CARD_SVG_URL = null;      // 캐시 버스팅이 붙은 fortune-card.svg 경로
let CARD_DAY_KST = null;      // 표시 확정된 카드의 KST 기준일
let cardRequestSeq = 0;       // 비동기 카드 요청 경쟁 방지
let cardLastAttemptKey = null; // 같은 날짜·15분 구간 중복 재시도 방지
let cardPngBusy = false;      // 카드 PNG 변환 중복 실행 방지
let cardShareBusy = false;    // 카드 공유 중복 실행 방지
let toastTimer = null;        // 공유 토스트 자동 숨김 타이머

/** 시장별 검색창 안내 문구와 원탭 인기 종목 칩(단일 원본). */
const MARKET_UI = {
  KR: {
    placeholder: '예: 삼성전자, SK하이닉스, 005930',
    chips: [
      { label: '삼성전자', query: '005930' },
      { label: 'SK하이닉스', query: '000660' },
      { label: '현대차', query: '005380' },
      { label: 'NAVER', query: '035420' },
      { label: '카카오', query: '035720' },
    ],
  },
  US: {
    placeholder: '예: NVDA, AAPL, Tesla',
    chips: [
      { label: 'NVDA', query: 'NVDA' },
      { label: 'TSLA', query: 'TSLA' },
      { label: 'AAPL', query: 'AAPL' },
      { label: 'MSFT', query: 'MSFT' },
      { label: 'AMZN', query: 'AMZN' },
    ],
  },
};

/** 내 운세 등급(band) × 시장 공포탐욕 결(tone) 한 줄 연결 문구. 투자 판단·권유 표현은 쓰지 않는다. */
const FG_BRIDGE = {
  high: {
    'extreme-fear': '시장 공기가 잔뜩 식은 날이지만 당신의 기운은 맑습니다 — 휩쓸리기보다 차분히 흐름을 살펴보십시오.',
    'fear': '조심스러운 시장 분위기 속에서 당신의 판단이 또렷한 날입니다 — 차분한 시선이 돋보입니다.',
    'neutral': '고른 시장 위에 당신의 좋은 흐름이 얹힌 날입니다 — 세워 둔 기준을 점검하기 알맞습니다.',
    'greed': '시장의 온기와 당신의 기운이 나란히 오르는 날입니다 — 들뜸보다 처음의 기준을 챙기십시오.',
    'extreme-greed': '시장 열기와 내 기운이 함께 높은 날입니다 — 밝은 날일수록 한 걸음 여유를 두는 편이 낫습니다.',
  },
  mid: {
    'extreme-fear': '시장이 크게 움츠러든 날, 당신의 잔잔한 기운이 버팀목이 됩니다 — 서두르지 않고 지켜보십시오.',
    'fear': '무거운 시장 분위기 속에서도 당신의 결은 고릅니다 — 급한 결론보다 차분한 관찰이 어울립니다.',
    'neutral': '시장도 당신도 어느 한쪽으로 치우치지 않은 날입니다 — 숨을 고르며 전체 흐름을 보기 좋습니다.',
    'greed': '시장에 온기가 돌지만 당신은 차분함을 지키기 좋은 날입니다 — 남의 속도에 맞추지 않아도 됩니다.',
    'extreme-greed': '시장의 열기가 뜨거운 날일수록 당신의 침착함이 빛납니다 — 한 박자 늦춰 살펴보십시오.',
  },
  low: {
    'extreme-fear': '시장도 당신도 잠시 숨을 고르는 날입니다 — 무리하게 움직이기보다 마음을 가다듬으십시오.',
    'fear': '시장의 조심스러움과 당신의 신중함이 겹치는 날입니다 — 오늘은 지키며 돌아보는 편이 편안합니다.',
    'neutral': '시장은 잔잔하지만 당신은 쉬어 갈 때입니다 — 중요한 결정은 컨디션이 맑은 날로 미뤄 보십시오.',
    'greed': '시장 분위기가 밝아 보여도 당신은 무리하지 않을 날입니다 — 바깥 열기에 흔들리지 마십시오.',
    'extreme-greed': '시장이 유난히 뜨거울수록 당신의 기운은 신중함을 이릅니다 — 한 걸음 물러서서 바라보십시오.',
  },
};

/* ── 유틸 ──────────────────────────────────────────── */

/** 한국은 원화 정수, 미국은 달러 소수 둘째 자리. */
const fmtPrice = (v, market) => {
  if (!Number.isFinite(v)) return '—';
  return market === 'KR'
    ? `₩${Math.round(v).toLocaleString('ko-KR')}`
    : `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
};

const fmtPct = (v) =>
  Number.isFinite(v) ? `${v > 0 ? '+' : ''}${v.toFixed(2)}%` : '—';

function formatRsi(rsi) {
  if (typeof rsi !== 'number' || !Number.isFinite(rsi)) return '—';
  const rounded = rsi.toFixed(1);
  // src/engine.js tickerOmen의 판정 경계와 함께 고친다.
  if (rsi < 70 && rounded === '70.0') return '69.9';
  if (rsi > 30 && rounded === '30.0') return '30.1';
  return rounded;
}

const signClass = (v) => (!Number.isFinite(v) ? '' : v > 0 ? 'up' : v < 0 ? 'down' : '');

/**
 * 오늘 날짜(KST) 'YYYY-MM-DD'.
 *
 * 운세의 '오늘'은 시세 날짜가 아니라 달력의 오늘이어야 한다. 예전엔 data.json 의
 * 미국 시세 날짜를 그대로 썼는데, 그러면 일진·괘·태양각이 늘 하루(월요일엔 사흘) 늦었다.
 * 한국 서비스이므로 시간대를 서울로 못 박는다. 해외에서 열어도 같은 날짜가 나온다.
 */
const todayKST = () => kstDate(new Date());

/** 15분 단위 캐시 키. 빌드가 나간 뒤 최대 15분 안에 새 data.json 을 받게 한다. */
const cacheKey = () => {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  const q = String(Math.floor(Number(g('minute')) / 15) * 15).padStart(2, '0');
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}${q}`;
};

/** localStorage는 사생활 보호 모드 등에서 접근 자체가 throw 할 수 있다. */
function safeStore(fn, fallback = null) {
  try { return fn(); } catch { return fallback; }
}

/* ── 렌더 ──────────────────────────────────────────── */

function renderBridge(fortune, market) {
  const el = $('fg-bridge');
  const fg = market?.fearGreed;
  const hasScore = Number.isFinite(fg?.score) && Array.isArray(fg?.parts) && fg.parts.some(p => Number.isFinite(p?.value));
  const line = fortune && hasScore ? FG_BRIDGE[fortune.band]?.[fg.tone] : null;
  if (line) {
    el.textContent = line;
    el.hidden = false;
  } else {
    el.textContent = '';
    el.hidden = true;
  }
}

function renderMarket(market, usDate, krDate, today) {
  const fg = market.fearGreed;
  const parts = Array.isArray(fg.parts) ? fg.parts.filter(p => p && Number.isFinite(p.value)) : [];
  // 구성요소가 하나도 없으면 실린 점수가 있어도 믿지 않는다(옛 빌드는 이때 50 을 냈다).
  const hasScore = Number.isFinite(fg.score) && parts.length > 0;
  $('fg-score').textContent = hasScore ? fg.score : '--';
  $('fg-label').textContent = hasScore ? (fg.label ?? '--') : '산출 불가';
  $('fg-score').parentElement.dataset.tone = hasScore ? (fg.tone ?? 'neutral') : 'unavailable';
  $('fg-mood').textContent = hasScore ? (market.mood ?? '') : '오늘은 시장의 기운을 셈할 재료가 모이지 않았습니다.';
  renderBridge(CURRENT, market);

  const partialEl = $('fg-partial');
  const missingText = Array.isArray(fg.missing) && fg.missing.length
    ? ` (빠진 요소: ${fg.missing.join(', ')})`
    : '';
  if (!hasScore) {
    partialEl.textContent = `구성요소가 모두 빠져 오늘은 지수를 내지 않았습니다${missingText}.`;
    partialEl.hidden = false;
  } else if (fg.partial || parts.length < 6) {
    partialEl.textContent = `일부 요소가 빠져 남은 ${parts.length}개 요소만으로 계산한 값입니다${missingText}.`;
    partialEl.hidden = false;
  } else {
    partialEl.hidden = true;
  }

  $('fg-parts').innerHTML = parts
    .map(
      (p) => `
      <div class="fg-part">
        <div class="fp-head"><span>${escapeHTML(p.label)}</span><b>${escapeHTML(p.raw)}</b></div>
        <div class="bar"><i style="width:${Math.max(0, Math.min(100, p.value)).toFixed(0)}%"></i></div>
        <small>${escapeHTML(p.desc)}</small>
      </div>`
    )
    .join('');

  const marketAsof = $('market-asof');
  const usAge = marketAge(usDate, today);
  const krAge = marketAge(krDate, today);
  function dateLabel(date, age) {
    if (!age) return '확인 불가';
    return age.stale ? `${date} (${age.days}일 전)` : date;
  }
  const dates = `한국 ${dateLabel(krDate, krAge)} · 미국 ${dateLabel(usDate, usAge)}`;
  marketAsof.hidden = !krAge && !usAge;
  if (krAge?.stale || usAge?.stale) {
    const scope = krAge?.stale && usAge?.stale ? '' : '지연 표시 시장의 ';
    marketAsof.textContent = `기준일 알림: ${dates} — ${scope}최신 시세가 아직 반영되지 않았습니다`;
    marketAsof.classList.add('stale-note');
  } else {
    marketAsof.textContent = marketAsof.hidden ? '' : `시세 기준일: ${dates}`;
    marketAsof.classList.remove('stale-note');
  }
}

function renderDay(today) {
  if (displayedDay === today) return;
  $('asof').textContent = `오늘 ${today}`;
  renderMarket(DATA.market, DATA.date, DATA.krDate, today);
  displayedDay = today;
}

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * 총운 점수를 0에서 세어 올리고 게이지를 함께 채운다.
 * conic-gradient 의 각도는 CSS transition 이 안 먹어서 프레임마다 직접 갱신한다.
 */
function animateScore(target) {
  const num = $('score-num');
  const gauge = $('gauge');

  if (reducedMotion()) {
    num.textContent = target;
    gauge.style.setProperty('--pct', `${target}%`);
    return;
  }

  const DURATION = 1100;
  let start = null;

  const step = (now) => {
    if (start === null) start = now;
    const t = Math.min(1, (now - start) / DURATION);
    const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
    const v = target * eased;
    num.textContent = Math.round(v);
    gauge.style.setProperty('--pct', `${v}%`);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** 결과 카드들을 시차를 두고 띄운다. */
function revealCards() {
  const cards = [...$('result').children].filter((el) => !el.hidden);
  cards.forEach((el, i) => {
    el.classList.add('reveal');
    // 레이아웃이 한 번 잡힌 뒤에 클래스를 붙여야 전환이 실제로 일어난다.
    requestAnimationFrame(() => {
      setTimeout(() => el.classList.add('in'), reducedMotion() ? 0 : i * 90);
    });
  });
}

/** 점수를 부호와 함께 표기. 0이면 영향 없음으로 적는다. */
const fmtScore = (v) => (v === 0 ? '영향 없음' : `${v > 0 ? '+' : ''}${v}`);

const scoreClass = (v) => (v > 0 ? 'plus' : v < 0 ? 'minus' : 'zero');

/**
 * 여섯 효를 직접 그린다. 유니코드 괘 기호(U+4DC0~)는 기기별 폰트 지원이 고르지 않아
 * 안드로이드 등에서 네모로 깨지기 때문에 쓰지 않는다.
 * lines는 아래에서 위 순서라 화면에 그릴 때 뒤집는다. 동효는 따로 표시한다.
 */
function hexagramLines(lines, movingLine) {
  return lines
    .map((v, i) => {
      const isMoving = i + 1 === movingLine;
      const cls = `yao ${v ? 'yang' : 'yin'}${isMoving ? ' moving' : ''}`;
      return `<div class="${cls}"><i></i><i></i></div>`;
    })
    .reverse()
    .join('');
}

/**
 * 오늘 닿은 세 가지를 그린다.
 *
 * 앞면에는 문장만 내보내고, 용어·각도·점수 같은 셈의 재료는 접힌 영역으로 보낸다.
 * 근거는 보여주되 계산서처럼 읽히지 않게 하려는 것이다.
 */
function renderBasis(b, total) {
  const hx = b.hexagram;

  const setVerdict = (id, word, score) => {
    $(id).textContent = word;
    $(id).className = `br-verdict ${scoreClass(score)}`;
  };

  $('hx-glyph').innerHTML = hexagramLines(hx.lines, hx.movingLine);
  $('hx-name').textContent = `${hx.ko} ${hx.hanja}`;
  $('hx-struct').textContent = `위는 ${hx.upper.nature}, 아래는 ${hx.lower.nature}`;
  $('hx-text').textContent = hx.text;
  $('hx-moving').textContent = hx.movingText;
  setVerdict('hx-verdict', hx.verdict, hx.score);

  $('god-title').textContent =
    `당신은 ${b.pillar.name}(${b.pillar.hanja})일에 태어났습니다. 오늘의 기운은 ${b.tenGod.label}(${b.tenGod.hanja}).`;
  $('god-text').textContent = b.tenGod.text;
  setVerdict('god-verdict', b.tenGod.verdict, b.tenGod.score);

  $('rel-title').textContent = `오늘은 ${b.ganji.name}(${b.ganji.hanja})의 날입니다.`;
  $('rel-text').textContent = b.dayRelation.text;
  setVerdict('rel-verdict', b.dayRelation.verdict, b.dayRelation.score);

  $('asp-title').textContent = `해는 오늘 ${b.aspect.sunSignKo}에 머뭅니다.`;
  $('asp-text').textContent = b.aspect.text;
  setVerdict('asp-verdict', b.aspect.verdict, b.aspect.score);

  // 접힌 셈법 — 여기서만 용어와 숫자를 드러낸다.
  const rows = [
    ['나', `일주 ${b.pillar.name} · 오늘 천간과 ${b.tenGod.label}`, b.tenGod.score],
    ['날', `${b.ganji.name}일 · 일지 ${b.pillar.ji}${josa(b.pillar.ji, '과', '와')} ${b.dayRelation.detail}`, b.dayRelation.score],
    ['띠', `${b.yearRelation.detail} · ${b.yearRelation.label}`, b.yearRelation.score],
    ['괘', `제${hx.no}괘 ${hx.ko} · ${hx.movingLine}효 동 · ${hx.fortuneLabel}`, hx.score],
    ['하늘', `${b.aspect.label}${b.aspect.key === 'none' ? '' : ` ${b.aspect.separation}°`}`, b.aspect.score],
  ];
  $('method-list').innerHTML =
    rows
      .map(
        ([tag, desc, s]) => `
        <li>
          <span class="ml-tag">${tag}</span>
          <span class="ml-desc">${desc}</span>
          <span class="ml-score ${scoreClass(s)}">${fmtScore(s)}</span>
        </li>`
      )
      .join('') +
    `<li class="ml-total">
       <span class="ml-tag">합</span>
       <span class="ml-desc">축마다 무게를 달리해 더한 값</span>
       <span class="ml-score">${total}점</span>
     </li>`;
}

/**
 * 종목 궁합 블록.
 * 상장일을 못 구한 종목은 궁합 자체가 없으므로 아무것도 그리지 않는다.
 * 없는 궁합을 지어내느니 비워 두는 편이 낫다.
 */
function compatBlock(t) {
  if (!t.compat) return '';
  const c = t.compat;
  return `
    <div class="tk-compat" data-tone="${c.tone}">
      <div class="tc-head">
        <span class="tc-title">궁합</span>
        <span class="tc-verdict"><b>${c.score}</b> · ${c.label}</span>
      </div>
      <div class="bar tc-bar"><i style="width:${c.score}%"></i></div>
      <p class="tc-line">${escapeHTML(t.compatLine)}</p>
      ${c.element.text ? `<p class="tc-elem">${c.element.text}</p>` : ''}
    </div>`;
}

/** 종목 카드 한 장. 인연 종목과 검색 결과가 같은 모양이어야 하므로 함수로 둔다. */
function tickerCard(t) {
  return `
    <li class="ticker">
      <div class="tk-top">
        <div class="tk-id">
          <b>${escapeHTML(t.ticker)}</b>
          <span>${escapeHTML(t.name)}</span>
        </div>
        <div class="tk-price">
          <b>${fmtPrice(t.price, t.market)}</b>
          <span class="${signClass(t.chg1d)}">${fmtPct(t.chg1d)}</span>
        </div>
      </div>
      ${t.omen ? `<p class="tk-omen">${escapeHTML(t.omen)}</p>` : ''}
      ${compatBlock(t)}
      <div class="tk-meta">
        ${t.marketKo ? `<span class="tk-mkt">${escapeHTML(t.marketKo)}</span>` : ''}
        <span>${escapeHTML(t.sectorKo || '업종 미분류')}</span>
        <span>RSI ${formatRsi(t.rsi14)}</span>
        <span>20일 ${fmtPct(t.ret_20d)}</span>
      </div>
    </li>`;
}

/**
 * 별자리·띠 배지에 일러스트를 얹는다.
 *
 * 이미지를 먼저 받아 본 뒤 성공했을 때만 배경으로 깐다. 배경만 바꾸면 404 일 때
 * 이모지까지 지워져 빈 원이 남기 때문이다. 실패하면 이모지가 그대로 남는다.
 * 파일은 img/<kind>/<id>.webp — id 는 zodiac.js 의 것과 같다.
 */
function applySignImage(el, kind, id) {
  el.classList.remove('has-img');
  el.style.backgroundImage = '';
  const url = `./img/${kind}/${id}.webp`;
  const probe = new Image();
  probe.onload = () => {
    // 그 사이 다른 결과로 바뀌었으면 덮어쓰지 않는다.
    if (el.dataset.imgId !== id) return;
    el.style.backgroundImage = `url("${url}")`;
    el.classList.add('has-img');
  };
  el.dataset.imgId = id;
  probe.src = url;
}

function renderTickers(f) {
  const marketDate = f.market === 'KR' ? DATA.krDate : DATA.date;
  const marketAgeNow = marketAge(marketDate, f.date);
  const dateNote = $('data-date');
  if (!marketAgeNow) dateNote.textContent = '시세 기준일을 확인할 수 없습니다.';
  else if (marketAgeNow.stale) dateNote.textContent = `마지막 시세는 ${marketAgeNow.days}일 전인 ${marketDate} 기준입니다.`;
  else dateNote.textContent = `${marketDate} 기준 시세입니다.`;
  $('tickers').innerHTML = f.tickers.map(tickerCard).join('');
}

function renderFortune(f, { quiet = false } = {}) {
  $('w-emoji').textContent = f.western.emoji;
  applySignImage($('w-emoji'), 'sign', f.western.id);
  $('w-name').textContent = f.western.ko;
  $('w-el').textContent = `${f.western.element}의 기운`;

  $('c-emoji').textContent = f.chinese.emoji;
  applySignImage($('c-emoji'), 'animal', f.chinese.id);
  $('c-name').textContent = `${f.chinese.ko}띠`;
  $('c-el').textContent = `${f.chinese.element}의 기운`;

  $('gauge').dataset.band = f.band;
  animateScore(f.score);
  $('headline').textContent = f.headline;
  $('advice').textContent = f.advice;

  for (const [k, id] of [['wealth', 'wealth'], ['timing', 'timing'], ['insight', 'insight']]) {
    $(`bar-${id}`).style.width = `${f.detail[k]}%`;
    $(`num-${id}`).textContent = f.detail[k];
  }

  $('lk-num').textContent = f.lucky.number;
  $('lk-color').textContent = f.lucky.color;
  // '오시 (11시~13시)' 가 좁은 칸에서 괄호 안이 잘려 접히지 않게, 시 이름 뒤에서만 줄을 바꾼다.
  $('lk-time').textContent = String(f.lucky.time ?? '').replace(' (', '\n(');

  renderBasis(f.basis, f.score);
  renderBridge(f, DATA?.market);

  $('sector-line').textContent =
    `오늘 당신의 기운과 맞닿은 분야: ${f.sectors.map((s) => s.ko).join(' · ')}`;

  renderTickers(f);

  $('input-card').hidden = true;
  for (const el of $('result').children) el.classList.remove('reveal', 'in');
  $('result').hidden = false;
  $('change-birth-btn').hidden = false;
  // 광고 자리는 실제 광고가 들어 있을 때만 연다. 빈 자리를 열면 '광고 영역' 상자가 공간만 차지한다.
  for (const el of document.querySelectorAll('.ad-slot')) el.hidden = !el.firstElementChild;
  // 백그라운드 새 시세로 다시 그릴 때는 읽고 있던 자리를 건드리지 않는다.
  if (!quiet) window.scrollTo({ top: 0, behavior: 'smooth' });
  if (!quiet) revealCards();
}


/* ── 내 종목 궁합 ──────────────────────────────────── */

/**
 * 티커 또는 회사 이름으로 종목을 찾는다.
 * 칩 이름이 정확히 맞으면 해당 티커를 먼저 보여 준다. 나머지는 티커·이름 완전 일치,
 * 티커·이름 시작 일치, 이름 포함 순으로 정렬한 뒤 개수를 제한한다.
 * 위 결과가 없을 때만 검색어와 종목명에서 공백을 모두 빼고 이름의 완전·시작·포함
 * 일치를 다시 찾는다. 칩과 티커는 다시 비교하지 않는다.
 * 이름 완전 일치를 따로 두지 않으면 'SK'·'GS'·'CJ' 같은 지주사가 같은 말로 시작하는
 * 계열사에 밀려 세 자리 밖으로 빠진다.
 */
function findTickers(query, limit = 3) {
  const q = String(query ?? '').trim().toUpperCase();
  if (!q || !Array.isArray(TICKERS)) return [];

  let chipTicker;
  for (const market of Object.values(MARKET_UI)) {
    if (!Array.isArray(market?.chips)) continue;
    const chip = market.chips.find(c =>
      c && typeof c === 'object' &&
      typeof c.label === 'string' && c.label.trim().toUpperCase() === q &&
      typeof c.query === 'string' && c.query.trim()
    );
    if (chip) {
      chipTicker = chip.query.trim().toUpperCase();
      break;
    }
  }

  const promoted = [];
  const exact = [];
  const starts = [];
  const contains = [];

  for (const t of TICKERS) {
    const tk = t.ticker.toUpperCase();
    if (tk === chipTicker) {
      if (!promoted.length) promoted.push(t);
      continue;
    }
    const nm = (t.name ?? '').toUpperCase();
    if (tk === q || nm === q) exact.push(t);
    else if (tk.startsWith(q) || nm.startsWith(q)) starts.push(t);
    else if (nm.includes(q)) contains.push(t);
  }

  if (promoted.length + exact.length + starts.length + contains.length === 0) {
    const compactQuery = q.replace(/\s+/g, '');
    if (!compactQuery) return [];
    for (const t of TICKERS) {
      const name = (t.name ?? '').toUpperCase().replace(/\s+/g, '');
      if (name === compactQuery) exact.push(t);
      else if (name.startsWith(compactQuery)) starts.push(t);
      else if (name.includes(compactQuery)) contains.push(t);
    }
  }
  return [...promoted, ...exact, ...starts, ...contains].slice(0, limit);
}

function closeSuggest() {
  const list = $('lookup-suggest');
  list.innerHTML = '';
  list.hidden = true;
  suggestIndex = -1;
  $('lookup').removeAttribute?.('aria-activedescendant');
  $('lookup').setAttribute?.('aria-expanded', 'false');
}

function renderSuggest(query) {
  const q = String(query ?? '').trim();
  if (!q || !Array.isArray(TICKERS)) {
    closeSuggest();
    return;
  }
  const matches = findTickers(q, 5);
  if (!matches.length) {
    closeSuggest();
    return;
  }
  const list = $('lookup-suggest');
  list.innerHTML = matches
    .map((t, i) => {
      const mkt = t.market === 'KR' ? '한국' : '미국';
      const label = t.market === 'KR' ? t.name : t.ticker;
      return `
      <li role="presentation">
        <button type="button" class="ls-item" id="ls-opt-${i}" role="option" aria-selected="false"
                data-ticker="${escapeHTML(t.ticker)}" data-label="${escapeHTML(label)}">
          <span class="ls-main">
            <b class="ls-name">${escapeHTML(t.name)}</b>
            <span class="ls-ticker">${escapeHTML(t.ticker)}</span>
          </span>
          <span class="ls-mkt">${mkt}</span>
        </button>
      </li>`;
    })
    .join('');
  list.hidden = false;
  suggestIndex = -1;
  $('lookup').removeAttribute?.('aria-activedescendant');
  $('lookup').setAttribute?.('aria-expanded', 'true');
}

function highlightSuggest(nextIndex) {
  const items = [...($('lookup-suggest').querySelectorAll?.('.ls-item') ?? [])];
  if (!items.length) return;
  suggestIndex = ((nextIndex % items.length) + items.length) % items.length;
  items.forEach((btn, i) => {
    const active = i === suggestIndex;
    btn.classList.toggle('active', active);
    btn.setAttribute?.('aria-selected', active ? 'true' : 'false');
  });
  $('lookup').setAttribute?.('aria-activedescendant', items[suggestIndex].id);
}

function pickSuggestion(ticker, label) {
  $('lookup').value = label || ticker || '';
  closeSuggest();
  runLookup(ticker || label || '');
}

function renderLookupMarket(market) {
  const cfg = MARKET_UI[market] ?? MARKET_UI.KR;
  $('lookup').placeholder = cfg.placeholder;
  $('lookup-chips').innerHTML = cfg.chips
    .map(
      (c) => `<button type="button" class="lookup-chip" data-query="${escapeHTML(c.query)}" data-label="${escapeHTML(c.label)}">${escapeHTML(c.label)}</button>`
    )
    .join('');
}

function scrollActiveNavIntoView() {
  const active = document.querySelector?.('.site-nav a[aria-current="page"]');
  if (typeof active?.scrollIntoView === 'function') {
    active.scrollIntoView({ inline: 'end', block: 'nearest' });
  }
}

function runLookup(query) {
  const msg = $('lookup-msg');
  const list = $('lookup-result');

  LAST_LOOKUP = String(query ?? '');
  if (!CURRENT) return;

  const q = LAST_LOOKUP.trim();
  if (!q) {
    // 빈 칸으로 누르면 "'' 로는 찾지 못했습니다" 가 나가던 것을 입력 안내로 바꾼다.
    list.innerHTML = '';
    msg.textContent = '종목 티커나 회사 이름을 넣어 주세요. 예: AAPL, 삼성전자';
    msg.hidden = false;
    return;
  }

  const found = findTickers(q);
  if (!found.length) {
    list.innerHTML = '';
    msg.textContent = `'${q}' 로는 찾지 못했습니다. 미국 S&P 500과 한국 코스피 종목을 검색할 수 있습니다.`;
    msg.hidden = false;
    return;
  }

  msg.hidden = true;
  const { jiIndex, element } = CURRENT.self;

  const items = found.map((t) => {
    const compat = stockCompatibility(jiIndex, element, DATA.ipo?.[t.ticker], t.sector);
    return {
      ...t,
      sectorKo: SECTOR_KO[t.sector] ?? t.sector,
      marketKo: t.market === 'KR' ? '한국' : '미국',
      compat,
      compatLine: compatLine(compat, CURRENT.chinese.ko),
    };
  });
  list.innerHTML = items.map(tickerCard).join('');

  // 상장일이 없거나 형식이 깨져 궁합을 못 낸 경우를 알려 준다. 조용히 빈 카드가 나가면 고장으로 보인다.
  if (items.every((t) => !t.compat)) {
    msg.textContent = '이 종목은 상장일을 구하지 못해 궁합을 낼 수 없습니다.';
    msg.hidden = false;
  }
}

/* ── 동작 ──────────────────────────────────────────── */

/** 전송량을 줄이려고 짧게 줄여 둔 키를 엔진이 아는 이름으로 되돌린다. */
const expandTicker = (r) => ({
  ticker: r.t, name: typeof r.n === 'string' ? r.n : r.t, sector: typeof r.s === 'string' ? r.s : '', market: r.m === 'KR' ? 'KR' : 'US', candidate: r.b === 1,
  price: r.p, chg1d: r.c, rsi14: r.rsi, trend: r.tr, cross: r.x,
  ret_20d: r.r20, pct_from_high52: r.ph, pct_from_low52: r.pl,
  vol_ratio: r.v, rs_rank: r.rs,
});

function show(birthStr, today = todayKST(), quiet = false) {
  if (!DATA || typeof birthStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthStr)) return false;
  const [y, m, d] = birthStr.split('-').map(Number);
  if (!y || !m || !d) return false;

  const next = buildFortune({ y, m, d }, today, TICKERS, DATA.ipo ?? {}, MARKET);
  if (!next) return false;
  renderDay(next.date);
  const sameReading = !$('result').hidden && CURRENT?.birth === next.birth && CURRENT.date === next.date;
  CURRENT = next;
  if (sameReading) {
    renderTickers(next);
  } else {
    if (!quiet) safeStore(() => localStorage.setItem(STORE_KEY, birthStr));
    renderFortune(next, { quiet });
  }
  return true;
}

/** 응답을 확인한 뒤 한꺼번에 바꾼다. 실패하면 같은 구간에서도 다시 시도한다. */
async function loadData(key) {
  const res = await fetch(`./data.json?v=${key}`, { signal: globalThis.AbortSignal?.timeout?.(30000) });
  if (!res.ok) throw new Error(`시장 데이터 HTTP ${res.status}`);
  const next = await res.json();
  if (DATA && key !== pendingKey) return false; // 다음 구간 요청 뒤에 도착한 옛 응답
  const fg = next?.market?.fearGreed;
  const tickers = Array.isArray(next?.tickers)
    ? next.tickers.filter(r => typeof r?.t === 'string' && /^[A-Za-z0-9.^=-]+$/.test(r.t)).map(expandTicker) : [];
  if (!tickers.length || isoDay(next?.date) === null || !fg || typeof fg !== 'object' || Array.isArray(fg)
    || (DATA && (!Number.isFinite(fg.score) || !Array.isArray(fg.parts) || !fg.parts.some(p => Number.isFinite(p?.value))))) {
    throw new Error('시장 데이터 형식이 올바르지 않습니다.');
  }
  if (DATA && Date.parse(next.generatedAt) < Date.parse(DATA.generatedAt)) return false;

  DATA = next;
  DATA_KEY = key;
  TICKERS = tickers;
  displayedDay = null;

  // 시세와 자동완성 목록을 함께 갱신한다.
  $('ticker-list').innerHTML = TICKERS
    .map((t) => `<option value="${escapeHTML(t.ticker)}">${escapeHTML(t.name)}</option>`)
    .join('');
  if ($('lookup-suggest').hidden === false) renderSuggest($('lookup').value);
  return true;
}

function refreshScreen(dataChanged) {
  const today = todayKST();
  renderDay(today);
  if (!CURRENT || $('result').hidden) return;
  if (dataChanged || CURRENT.date !== today) show(CURRENT.birth, today, true);
  if (dataChanged && LAST_LOOKUP !== null) runLookup(LAST_LOOKUP);
}

async function syncScreen(fromEvent = false) {
  if (document.visibilityState !== 'visible' || !TICKERS) return;
  refreshScreen(false); // 한국 자정은 네트워크가 끊겨도 적용한다.
  const today = todayKST();
  const key = cacheKey();
  const cardSection = $('fortune-card-section');
  if (cardSection?.dataset?.cardJson && CARD_DAY_KST !== today) {
    hideFortuneCard();
    const attemptKey = `${today}|${key}`;
    if (fromEvent || cardLastAttemptKey !== attemptKey) {
      cardLastAttemptKey = attemptKey;
      loadFortuneCard({ bust: key }).catch(() => {});
    }
  }
  if (key === DATA_KEY || key === pendingKey) return;
  pendingKey = key;
  try {
    if (await loadData(key)) refreshScreen(true);
  } catch (e) {
    console.error(e);
  } finally {
    if (pendingKey === key) pendingKey = null;
  }
}

async function init() {
  scrollActiveNavIntoView();
  $('lookup-suggest').hidden = true;
  $('change-birth-btn').hidden = Boolean($('result').hidden);

  await loadData(cacheKey());
  renderDay(todayKST());

  // 데이터가 다 실린 뒤에야 버튼을 연다.
  const btn = $('submit-btn');
  btn.disabled = false;
  btn.textContent = '운세 보기';

  const hashMarket = new URLSearchParams(location.hash.slice(1)).get('market');
  const savedMarket = safeStore(() => localStorage.getItem(MARKET_KEY));
  selectMarket(['KR', 'US'].includes(hashMarket) ? hashMarket : savedMarket || 'KR');

  const saved = safeStore(() => localStorage.getItem(STORE_KEY));
  if (typeof saved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved)) {
    if (show(saved)) $('birth').value = saved;
    else safeStore(() => localStorage.removeItem(STORE_KEY));
  }

  // 정적 오늘의 투자운세 카드 미리보기 로드(실패·지연 시 조용히 접힘, 본 화면 차단 안 함).
  loadFortuneCard().catch(() => {});
}

$('birth-form').addEventListener('submit', (e) => {
  e.preventDefault();
  show($('birth').value);
});

document.addEventListener('visibilitychange', () => syncScreen(true));
window.addEventListener('pageshow', () => syncScreen(true));
window.setInterval(() => syncScreen(false), 60 * 1000);

function selectMarket(market) {
  if (!['KR', 'US'].includes(market)) market = 'KR';
  MARKET = market;
  for (const button of $('market-tabs').children) {
    button.classList.toggle('active', button.dataset.market === MARKET);
    button.setAttribute('aria-selected', String(button.dataset.market === MARKET));
  }
  renderLookupMarket(MARKET);
  safeStore(() => localStorage.setItem(MARKET_KEY, MARKET));
  history.replaceState(null, '', `#market=${MARKET}`);
  if (CURRENT && !$('result').hidden) show(CURRENT.birth);
}

$('market-tabs').addEventListener('click', event => {
  const button = event.target.closest('.mkt');
  if (button && button.dataset.market !== MARKET) selectMarket(button.dataset.market);
});
window.addEventListener('hashchange', () => selectMarket(new URLSearchParams(location.hash.slice(1)).get('market')));

$('lookup').addEventListener('input', () => renderSuggest($('lookup').value));
$('lookup').addEventListener('focus', () => {
  if (String($('lookup').value ?? '').trim()) renderSuggest($('lookup').value);
});
$('lookup').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSuggest();
    return;
  }
  if ($('lookup-suggest').hidden) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    highlightSuggest(suggestIndex + 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    highlightSuggest(suggestIndex <= 0 ? -1 : suggestIndex - 1);
  } else if (e.key === 'Enter' && suggestIndex >= 0) {
    const items = [...($('lookup-suggest').querySelectorAll?.('.ls-item') ?? [])];
    const chosen = items[suggestIndex];
    if (chosen) {
      e.preventDefault();
      pickSuggestion(chosen.dataset.ticker, chosen.dataset.label);
    }
  }
});

$('lookup-suggest').addEventListener('click', (e) => {
  const item = e.target?.closest?.('.ls-item');
  if (!item) return;
  pickSuggestion(item.dataset.ticker, item.dataset.label);
});

$('lookup-chips').addEventListener('click', (e) => {
  const chip = e.target?.closest?.('.lookup-chip');
  if (!chip) return;
  const query = chip.dataset.query ?? '';
  const label = chip.dataset.label ?? query;
  const match = findTickers(query, 1)[0];
  const effectiveQuery = match ? match.ticker : label;
  const inputText = match ? (match.market === 'KR' ? match.name : match.ticker) : label;
  pickSuggestion(effectiveQuery, inputText);
});

document.addEventListener('click', (e) => {
  if ($('lookup-suggest').hidden === false && !$('lookup-form').contains?.(e.target)) {
    closeSuggest();
  }
});

$('lookup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  closeSuggest();
  runLookup($('lookup').value);
});

function resetToInput() {
  $('lookup').value = '';
  LAST_LOOKUP = null;
  closeSuggest();
  $('lookup-result').innerHTML = '';
  $('lookup-msg').hidden = true;
  $('result').hidden = true;
  $('input-card').hidden = false;
  $('change-birth-btn').hidden = true;
  renderBridge(null, null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('again-btn').addEventListener('click', resetToInput);
$('change-birth-btn').addEventListener('click', resetToInput);

const shareButtons = () => [$('share-top-btn'), $('share-btn')].filter(Boolean);

function showToast(msg) {
  if (typeof msg !== 'string' || !msg.trim()) return;
  const doc = globalThis.document;
  if (typeof doc?.createElement !== 'function' || typeof doc?.body?.appendChild !== 'function') return;
  let el = doc.getElementById?.('share-toast');
  if (!el) {
    el = doc.createElement('div');
    el.id = 'share-toast';
    el.className = 'share-toast';
    el.setAttribute?.('role', 'status');
    el.setAttribute?.('aria-live', 'polite');
    el.hidden = true;
    doc.body.appendChild(el);
  }
  el.textContent = msg;
  el.hidden = false;
  el.classList?.add('is-visible');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList?.remove('is-visible');
    el.hidden = true;
    toastTimer = null;
  }, 2400);
}

async function shareFortune(triggerBtn) {
  const f = CURRENT;
  if (!f || shareBusy) return;
  shareBusy = true;

  const btn = triggerBtn || $('share-btn');
  // 결과 문구가 떠 있는 동안 다시 눌러도 그 문구를 원래 글자로 읽지 않게 처음 글자만 기억한다.
  if (btn) btn.dataset.shareLabel ||= btn.textContent || '결과 공유하기';
  const label = btn?.dataset.shareLabel;
  for (const b of shareButtons()) b.disabled = true;
  if (btn) btn.textContent = '이미지 만드는 중…';

  // 생년월일은 로컬 전용 원칙을 지켜 공유 문구·URL에 절대 싣지 않는다.
  const fullText = formatFortuneShareText(f, UNSE_SHARE_URL);
  const text = fullText.replace(new RegExp(`\\n?${UNSE_SHARE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '').trim();
  const url = UNSE_SHARE_URL;

  let feedback = null;
  try {
    const blob = await renderShareCard(f);
    const file = new File([blob], 'today-fortune.jpg', { type: 'image/jpeg' });

    // 1순위: 이미지를 그대로 공유. 카톡·인스타에 결과가 그림으로 올라간다.
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: '오늘의 투자 운세', text, url });
      feedback = '운세 카드를 공유했습니다';
      return;
    }

    // 2순위: 이미지 저장. 공유 시트가 없는 데스크톱 브라우저용.
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = '오늘의운세.jpg';
    a.click();
    URL.revokeObjectURL(href);
    feedback = '이미지를 저장했습니다';
    return;
  } catch (e) {
    if (e?.name === 'AbortError') return; // 사용자가 공유를 취소한 것
    console.error(e);
  } finally {
    shareBusy = false;
    for (const b of shareButtons()) b.disabled = false;
    if (feedback) {
      showToast(feedback);
      if (btn) {
        btn.textContent = feedback;
        setTimeout(() => { if (btn.textContent === feedback) btn.textContent = label; }, 2000);
      }
    } else if (btn && btn.textContent === '이미지 만드는 중…') {
      btn.textContent = label;
    }
  }

  // 3순위: 이미지 생성·공유가 안 되면 Web Share API → 클립보드 복사로 안전 폴백한다.
  const res = await shareTextWithFallback({
    title: '오늘의 투자 운세',
    text: fullText,
    url,
  });
  if (res.aborted) return;
  const fallbackMsg = res.method === 'share'
    ? '운세 요약을 공유했습니다'
    : res.method === 'clipboard'
      ? '내용을 복사했습니다'
      : '공유·복사를 사용할 수 없습니다';
  showToast(fallbackMsg);
  if (btn && res.ok) {
    btn.textContent = fallbackMsg;
    setTimeout(() => { if (btn.textContent === fallbackMsg) btn.textContent = label; }, 2000);
  }
}

for (const btn of shareButtons()) {
  btn.addEventListener('click', () => shareFortune(btn));
}

/* ── 오늘의 투자운세 카드 (정적 공유 카드 미리보기) ──── */

function isValidFortuneCard(meta, today) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false;
  if (meta.schema !== 'fortune_card/v1') return false;
  if (meta.watermark !== 'gongtam.com/unse') return false;
  if (meta.dimensions?.width !== 1080 || meta.dimensions?.height !== 1350) return false;
  if (meta.disclaimer?.entertainment_only !== true || meta.disclaimer?.not_investment_advice !== true) return false;
  if (!Number.isFinite(meta.fortune?.score) || meta.fortune.score < 0 || meta.fortune.score > 100) return false;
  if (typeof meta.fortune?.headline !== 'string' || !meta.fortune.headline.trim()) return false;
  if (typeof meta.zodiac?.name_ko !== 'string' || !meta.zodiac.name_ko.trim()) return false;
  const day = meta.dates?.fortune_day_kst;
  if (typeof day !== 'string' || isoDay(day) === null) return false;
  // "오늘의 투자운세 카드"는 반드시 오늘(KST) 날짜와 정확히 일치해야 노출한다.
  if (day !== today) return false;
  return true;
}

function hideFortuneCard() {
  const section = $('fortune-card-section');
  if (section) section.hidden = true;
  CARD_META = null;
  CARD_SVG_URL = null;
  CARD_DAY_KST = null;
}

function withCardBust(rawUrl, bust) {
  if (!bust) return rawUrl;
  const sep = rawUrl.includes('?') ? '&' : '?';
  return `${rawUrl}${sep}t=${encodeURIComponent(bust)}`;
}

function setCardStatus(msg) {
  const el = $('fcp-status');
  if (!el) return;
  if (!msg) {
    el.textContent = '';
    el.hidden = true;
    return;
  }
  el.textContent = msg;
  el.hidden = false;
  setTimeout(() => {
    if (el.textContent === msg) {
      el.textContent = '';
      el.hidden = true;
    }
  }, 2400);
}

function triggerDownload(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
}

function buildCardSummary(meta) {
  return formatFortuneCardShareText(meta, UNSE_SHARE_URL);
}

async function loadFortuneCard({ bust } = {}) {
  const section = $('fortune-card-section');
  const baseJsonUrl = section?.dataset?.cardJson;
  const baseSvgUrl = section?.dataset?.cardSvg;
  if (!section || !baseJsonUrl || !baseSvgUrl) return false;

  const reqSeq = ++cardRequestSeq;
  const jsonUrl = withCardBust(baseJsonUrl, bust);
  const svgUrl = withCardBust(baseSvgUrl, bust);

  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
  try {
    const res = await fetch(jsonUrl, ctrl ? { signal: ctrl.signal } : undefined);
    if (reqSeq !== cardRequestSeq) return false;
    if (!res?.ok) {
      hideFortuneCard();
      return false;
    }
    const meta = await res.json();
    if (reqSeq !== cardRequestSeq) return false;
    if (!isValidFortuneCard(meta, todayKST())) {
      hideFortuneCard();
      return false;
    }

    const day = meta.dates.fortune_day_kst;
    const score = Math.round(meta.fortune.score);
    const metaEl = $('fcp-meta');
    const headEl = $('fcp-headline');
    const imgEl = $('fcp-img');
    const svgLink = $('fcp-save-svg');
    if (!imgEl) {
      hideFortuneCard();
      return false;
    }

    const commitCard = () => {
      if (reqSeq !== cardRequestSeq) return;
      if (!isValidFortuneCard(meta, todayKST())) {
        hideFortuneCard();
        return;
      }
      CARD_META = meta;
      CARD_SVG_URL = svgUrl;
      CARD_DAY_KST = day;
      if (metaEl) metaEl.textContent = `${day} · ${meta.zodiac.name_ko} · ${score}점`;
      if (headEl) headEl.textContent = meta.fortune.headline.trim();
      if (svgLink) {
        svgLink.href = svgUrl;
        svgLink.download = `오늘의투자운세카드-${day}.svg`;
      }
      section.hidden = false;
    };

    imgEl.onload = commitCard;
    imgEl.onerror = () => {
      if (reqSeq === cardRequestSeq) hideFortuneCard();
    };
    imgEl.loading = 'eager';
    imgEl.alt = `${day} ${meta.zodiac.name_ko} 오늘의 투자운세 카드 (${score}점)`;
    imgEl.src = svgUrl;
    if (imgEl.complete && Number.isFinite(imgEl.naturalWidth) && imgEl.naturalWidth > 0) {
      commitCard();
    }
    return true;
  } catch {
    if (reqSeq === cardRequestSeq) hideFortuneCard();
    return false;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

$('fcp-save-png')?.addEventListener?.('click', async () => {
  if (!CARD_META || !CARD_SVG_URL || cardPngBusy) return;
  cardPngBusy = true;
  const btn = $('fcp-save-png');
  const prevLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'PNG 준비 중…';
  const day = CARD_META.dates.fortune_day_kst;
  try {
    const blob = await exportSvgToPng(CARD_SVG_URL, 1080, 1350);
    const href = URL.createObjectURL(blob);
    try {
      triggerDownload(href, `오늘의투자운세카드-${day}.png`);
    } finally {
      setTimeout(() => URL.revokeObjectURL(href), 1500);
    }
    setCardStatus('PNG 카드를 저장했습니다.');
  } catch {
    try {
      triggerDownload(CARD_SVG_URL, `오늘의투자운세카드-${day}.svg`);
      setCardStatus('PNG 변환이 지원되지 않아 SVG 카드로 저장했습니다.');
    } catch {
      setCardStatus('카드 저장에 실패했습니다. 아래 SVG 저장을 이용해 주세요.');
    }
  } finally {
    cardPngBusy = false;
    btn.disabled = false;
    btn.textContent = prevLabel;
  }
});

$('fcp-share')?.addEventListener?.('click', async () => {
  if (!CARD_META || cardShareBusy) return;
  cardShareBusy = true;
  const btn = $('fcp-share');
  if (btn) btn.disabled = true;
  try {
    const summary = buildCardSummary(CARD_META);
    const res = await shareTextWithFallback({
      title: '오늘의 투자운세 카드',
      text: summary,
      url: UNSE_SHARE_URL,
    });
    if (res.aborted) return;
    const msg = res.method === 'share'
      ? '오늘의 투자운세 카드를 공유했습니다.'
      : res.method === 'clipboard'
        ? '카드 요약과 링크를 복사했습니다.'
        : '공유·복사 기능을 사용할 수 없습니다.';
    setCardStatus(msg);
    showToast(msg);
  } finally {
    cardShareBusy = false;
    if (btn) btn.disabled = false;
  }
});

$('fcp-copy')?.addEventListener?.('click', async () => {
  if (!CARD_META) return;
  const summary = buildCardSummary(CARD_META);
  const copied = await copyTextWithFallback(summary);
  if (copied) {
    setCardStatus('카드 요약을 복사했습니다.');
    showToast('카드 요약을 복사했습니다.');
    return;
  }
  const res = await shareTextWithFallback({
    title: '오늘의 투자운세 카드',
    text: summary,
    url: UNSE_SHARE_URL,
  });
  if (res.aborted) return;
  const msg = res.method === 'share'
    ? '카드 요약을 공유했습니다.'
    : '복사 기능을 사용할 수 없습니다.';
  setCardStatus(msg);
  showToast(msg);
});

init().catch((e) => {
  console.error(e);
  const btn = $('submit-btn');
  btn.disabled = true;
  btn.textContent = '불러오지 못했습니다';
  $('input-card').insertAdjacentHTML(
    'beforeend',
    '<div class="err" role="alert"><p><b>운세 재료를 불러오지 못했습니다</b></p><p>잠시 뒤 다시 시도해 주세요.</p>' +
    '<button type="button" class="err-retry">다시 시도</button></div>'
  );
  const retry = document.querySelector('.err-retry');
  if (retry) retry.addEventListener('click', () => location.reload());
});
