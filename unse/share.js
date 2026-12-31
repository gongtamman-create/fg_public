/**
 * 결과를 이미지 한 장으로 그린다.
 *
 * 링크만 공유하면 og.png 가 뜨는데, 그건 누구에게나 같은 그림이라 자랑할 거리가 없다.
 * 여기서는 그 사람의 오늘 결과를 그대로 담아 이미지로 만든다.
 *
 * 서버가 없으므로 캔버스로 그려 그 자리에서 파일을 만든다.
 * 카톡·인스타에 잘 맞는 4:5 비율(1080×1350)을 쓴다.
 *
 * JPEG 으로 내보낸다. 배경을 꽉 채워 그리므로 투명도가 필요 없고,
 * 같은 그림이 PNG 797KB / JPEG(92%) 117KB 였다. WebP 는 더 작지만
 * 메신저마다 처리가 달라 공유용으로는 JPEG 이 무난하다.
 */

const W = 1080;
const H = 1350;
const PAD = 76;

/**
 * 색은 화면과 같은 한 곳(style.css 의 :root)에서 읽는다. 여기에 색 값을 따로 적지 않는다.
 * 스타일을 못 읽은 경우에만 아래 흑백 기본값으로 그린다(그림이 비지 않게).
 */
const INK = '#131722';
const PAPER = '#ffffff';
const TOKENS = {
  bg: ['--bg', PAPER],
  card: ['--card-1', PAPER],
  sky: ['--sky-card', PAPER],
  line: ['--line', INK],
  text: ['--text', INK],
  muted: ['--muted', INK],
  faint: ['--faint', INK],
  gold: ['--gold', INK],
  goldHi: ['--gold-hi', INK],
  goldDim: ['--gold-dim', INK],
  down: ['--down', INK],
};

/** 캔버스가 색으로 읽을 수 있는 값인지 본다(그라디언트 같은 값이 들어오면 그리기가 죽는다). */
function isColor(v) {
  try { return Boolean(v) && CSS.supports('color', v); } catch { return false; }
}

/** 그림을 그릴 때마다 한 번 읽는다. */
function palette() {
  let cs = null;
  try { cs = getComputedStyle(document.documentElement); } catch { /* 기본값으로 */ }
  const out = {};
  for (const [key, [name, fallback]] of Object.entries(TOKENS)) {
    const v = cs?.getPropertyValue(name).trim();
    out[key] = isColor(v) ? v : fallback;
  }
  return out;
}

const FONT = `'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo',
  'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif`;

const f = (size, weight = 400) => `${weight} ${size}px ${FONT}`;

/** 네 갈래 별. 폰트에 ✦ 글리프가 없는 기기가 있어 직접 그린다. */
function sparkle(g, cx, cy, r, color) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * 45 - 90) * Math.PI / 180;
    const rad = i % 2 === 0 ? r : r * 0.26;
    const x = cx + rad * Math.cos(a);
    const y = cy + rad * Math.sin(a);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

/** 주어진 폭에 맞춰 줄을 나눈다. 한국어는 어절 단위로 끊는다. */
function wrap(g, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * 머리말은 한 줄이 되도록 글씨를 줄여 맞춘다(42px → 30px).
 * 30px 로도 넘치면 두 줄까지만 쓰고 나머지는 말줄임표로 끊는다.
 * 종목 카드 셋과 꼬리말 사이 여유가 44px 이라, 머리말 칸이 한 줄(56px)보다
 * 그만큼 이상 길어지면 셋째 카드가 꼬리말을 덮는다. 두 줄(30px, 줄 간격 44)은 88px 이다.
 */
const HEAD_MAX = 42;
const HEAD_MIN = 30;
function fitHeadline(g, text, maxWidth) {
  for (let size = HEAD_MAX; size >= HEAD_MIN; size -= 2) {
    g.font = f(size, 700);
    if (g.measureText(text).width <= maxWidth) return { size, lineHeight: 56, lines: [text] };
  }
  g.font = f(HEAD_MIN, 700);
  const lines = wrap(g, text, maxWidth);
  if (lines.length > 2) {
    let last = lines.slice(1).join(' ');
    while (last && g.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines.splice(1, lines.length - 1, `${last.trimEnd()}…`);
  }
  return { size: HEAD_MIN, lineHeight: HEAD_MIN + 14, lines };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 여섯 효를 그린다. lines 는 아래에서 위 순서. */
function hexagram(g, C, x, y, w, lines, movingLine) {
  const bh = 9;
  const gap = 9;
  [...lines].reverse().forEach((v, i) => {
    const yy = y + i * (bh + gap);
    const idx = 6 - i; // 위에서부터 그리므로 효 번호는 거꾸로
    g.fillStyle = idx === movingLine ? C.goldHi : C.goldDim;
    if (v) {
      roundRect(g, x, yy, w, bh, 3);
      g.fill();
    } else {
      const half = (w - 18) / 2;
      roundRect(g, x, yy, half, bh, 3);
      g.fill();
      roundRect(g, x + w - half, yy, half, bh, 3);
      g.fill();
    }
  });
}

const fmtPrice = (v, market) =>
  !Number.isFinite(v)
    ? '—'
    : market === 'KR'
      ? `₩${Math.round(v).toLocaleString('ko-KR')}`
      : `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

/**
 * 결과 카드를 그려 JPEG Blob 으로 돌려준다.
 * @param {object} fortune buildFortune() 결과
 */
export async function renderShareCard(fortune) {
  // 웹폰트가 아직 안 실려 있으면 시스템 폰트로 그려져 화면과 달라 보인다.
  try { await document.fonts?.ready; } catch { /* 무시 */ }

  const C = palette();

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // 배경
  g.fillStyle = C.bg;
  g.fillRect(0, 0, W, H);

  // 위쪽의 은은한 금빛 — 화면 배경과 같은 결. 불투명한 두 색 사이로만 흐르게 한다.
  const glow = g.createRadialGradient(W * 0.5, -120, 40, W * 0.5, -120, 900);
  glow.addColorStop(0, C.sky);
  glow.addColorStop(1, C.bg);
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  let y = PAD + 16;

  // 머리말
  sparkle(g, PAD + 14, y + 14, 17, C.gold);
  g.fillStyle = C.gold;
  g.font = f(31, 700);
  g.textAlign = 'left';
  g.fillText('오늘의 투자 운세', PAD + 42, y + 25);

  g.fillStyle = C.faint;
  g.font = f(24, 500);
  g.textAlign = 'right';
  g.fillText(fortune.date, W - PAD, y + 25);
  g.textAlign = 'left';

  y += 92;

  // 별자리 × 띠
  g.textAlign = 'center';
  g.font = f(60);
  g.fillText(fortune.western.emoji, W / 2 - 150, y + 56);
  g.fillText(fortune.chinese.emoji, W / 2 + 150, y + 56);
  g.fillStyle = C.muted;
  g.font = f(30, 500);
  g.fillText('×', W / 2, y + 46);

  g.fillStyle = C.text;
  g.font = f(30, 700);
  g.fillText(fortune.western.ko, W / 2 - 150, y + 106);
  g.fillText(`${fortune.chinese.ko}띠`, W / 2 + 150, y + 106);

  y += 168;

  // 총운
  // '점'은 숫자 폭(150px 글꼴로 잰 값)의 오른쪽 끝에서 띄운다. 작은 글꼴로 재면 두 자리 숫자에 붙거나 겹친다.
  const scoreText = String(fortune.score);
  g.fillStyle = C.goldHi;
  g.font = f(150, 800);
  g.fillText(scoreText, W / 2, y + 118);
  const scoreRight = W / 2 + g.measureText(scoreText).width / 2;
  g.fillStyle = C.muted;
  g.font = f(30, 500);
  g.textAlign = 'left';
  g.fillText('점', scoreRight + 10, y + 118);
  g.textAlign = 'center';

  y += 168;

  g.fillStyle = C.text;
  const head = fitHeadline(g, fortune.headline ?? '', W - PAD * 2 - 40);
  g.font = f(head.size, 700);
  for (const line of head.lines) {
    g.fillText(line, W / 2, y);
    y += head.lineHeight;
  }

  y += 30;
  g.textAlign = 'left';

  // 근거 — 괘와 일주
  const b = fortune.basis;
  g.strokeStyle = C.line;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(PAD, y);
  g.lineTo(W - PAD, y);
  g.stroke();
  y += 46;

  hexagram(g, C, PAD, y - 6, 96, b.hexagram.lines, b.hexagram.movingLine);

  g.fillStyle = C.text;
  g.font = f(32, 700);
  g.fillText(`${b.hexagram.ko} ${b.hexagram.hanja}`, PAD + 128, y + 22);
  g.fillStyle = C.muted;
  g.font = f(25, 500);
  g.fillText(
    `${b.pillar.name}일생 · 오늘 ${b.tenGod.label} · ${b.hexagram.verdict}`,
    PAD + 128, y + 62
  );

  y += 128;

  g.strokeStyle = C.line;
  g.beginPath();
  g.moveTo(PAD, y);
  g.lineTo(W - PAD, y);
  g.stroke();
  y += 44;

  // 인연 종목
  const tickers = Array.isArray(fortune?.tickers)
    ? fortune.tickers.filter((t) => t !== null && typeof t === 'object' && !Array.isArray(t))
    : [];
  if (tickers.length === 0) {
    g.save();
    g.fillStyle = C.muted;
    g.font = f(30, 500);
    g.textAlign = 'center';
    g.fillText('표시할 인연 종목이 없습니다', W / 2, (y + H - PAD) / 2);
    g.restore();
  } else {
    g.fillStyle = C.gold;
    g.font = f(24, 800);
    g.fillText('오늘 인연이 닿은 종목', PAD, y);
    y += 30;
  }

  for (const t of tickers.slice(0, 3)) {
    roundRect(g, PAD, y, W - PAD * 2, 108, 18);
    g.fillStyle = C.card;
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = C.text;
    g.font = f(32, 700);
    g.fillText(t.ticker, PAD + 26, y + 44);

    g.fillStyle = C.faint;
    g.font = f(23, 500);
    const nm = (t.name ?? '').slice(0, 22);
    g.fillText(nm, PAD + 26, y + 78);

    g.textAlign = 'right';
    g.fillStyle = C.text;
    g.font = f(29, 700);
    g.fillText(fmtPrice(t.price, t.market), W - PAD - 26, y + 44);

    if (t.compat) {
      g.fillStyle = t.compat.score >= 62 ? C.goldHi : t.compat.score >= 42 ? C.muted : C.down;
      g.font = f(24, 600);
      g.fillText(`궁합 ${t.compat.score} · ${t.compat.label}`, W - PAD - 26, y + 78);
    }
    g.textAlign = 'left';

    y += 124;
  }

  // 꼬리말
  g.fillStyle = C.gold;
  g.font = f(26, 700);
  g.textAlign = 'center';
  g.fillText('gongtam.com/unse', W / 2, H - PAD + 6);
  g.fillStyle = C.faint;
  g.font = f(19, 500);
  g.fillText('오락 목적이며 투자 자문이 아닙니다', W / 2, H - PAD + 40);

  // 그림을 못 만들면 toBlob 은 null 을 준다. 그대로 넘기면 'null' 네 글자 파일이 JPEG 으로 공유된다.
  return new Promise((resolve, reject) => c.toBlob(
    (blob) => (blob ? resolve(blob) : reject(new Error('공유 그림을 만들지 못했습니다.'))),
    'image/jpeg', 0.92
  ));
}

/**
 * 동일 출처 SVG URL 을 캔버스에 그려 PNG Blob 으로 변환한다.
 * CSP(img-src 'self' data:)를 지키기 위해 blob: 대신 동일 출처 SVG 주소를 바로 로드한다.
 */
export async function exportSvgToPng(svgUrl, width = W, height = H) {
  if (typeof svgUrl !== 'string' || !svgUrl.trim()) {
    throw new Error('SVG 주소가 비어 있습니다.');
  }
  const w = Number.isFinite(width) && width > 0 ? Math.round(width) : W;
  const h = Number.isFinite(height) && height > 0 ? Math.round(height) : H;

  try { await document.fonts?.ready; } catch { /* 무시 */ }

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('카드 이미지를 불러오지 못했습니다.'));
    el.src = svgUrl;
  });

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('캔버스 컨텍스트를 열지 못했습니다.');

  const C = palette();
  g.fillStyle = C.bg;
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);

  return new Promise((resolve, reject) => c.toBlob(
    (blob) => (blob ? resolve(blob) : reject(new Error('PNG 이미지를 만들지 못했습니다.'))),
    'image/png'
  ));
}

export const UNSE_SHARE_URL = 'https://gongtam.com/unse/';

/** 개인 운세 결과 공유 문구를 조립한다(생년월일·내부 정보 미포함, null 안전). */
export function formatFortuneShareText(fortune, url = UNSE_SHARE_URL) {
  const cleanUrl = typeof url === 'string' && url.trim() ? url.trim() : UNSE_SHARE_URL;
  if (!fortune || typeof fortune !== 'object') {
    return `[오늘의 투자 운세] 오늘의 기운과 인연 종목을 확인해 보세요\n${cleanUrl}`;
  }
  const western = typeof fortune.western?.ko === 'string' ? fortune.western.ko.trim() : '';
  const chinese = typeof fortune.chinese?.ko === 'string' ? `${fortune.chinese.ko.trim()}띠` : '';
  const pair = [western, chinese].filter(Boolean).join(' × ');
  const score = Number.isFinite(fortune.score) ? `${Math.round(fortune.score)}점` : '';
  const head = [pair, score].filter(Boolean).join(' — ');
  const headline = typeof fortune.headline === 'string' ? fortune.headline.trim() : '';
  const lines = [head ? `[오늘의 투자 운세] ${head}` : '[오늘의 투자 운세]'];
  if (headline) lines.push(headline);
  lines.push(cleanUrl);
  return lines.join('\n');
}

/** 오늘의 투자운세 카드(정적 카드) 공유·복사 문구를 조립한다(null 안전). */
export function formatFortuneCardShareText(meta, url = UNSE_SHARE_URL) {
  const cleanUrl = typeof url === 'string' && url.trim() ? url.trim() : UNSE_SHARE_URL;
  if (!meta || typeof meta !== 'object') {
    return `[오늘의 투자운세 카드]\n${cleanUrl}`;
  }
  const day = typeof meta.dates?.fortune_day_kst === 'string' ? meta.dates.fortune_day_kst.trim() : '';
  const sign = typeof meta.zodiac?.name_ko === 'string' ? meta.zodiac.name_ko.trim() : '';
  const score = Number.isFinite(meta.fortune?.score) ? `${Math.round(meta.fortune.score)}점` : '';
  const lead = [day, [sign, score].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  const parts = [lead ? `[오늘의 투자운세 카드] ${lead}` : '[오늘의 투자운세 카드]'];
  const headline = typeof meta.fortune?.headline === 'string' ? meta.fortune.headline.trim() : '';
  if (headline) parts.push(headline);
  const extras = [];
  if (typeof meta.lucky_sector?.name_ko === 'string' && meta.lucky_sector.name_ko.trim()) {
    extras.push(`행운 업종: ${meta.lucky_sector.name_ko.trim()}`);
  }
  if (typeof meta.lucky_color?.name_ko === 'string' && meta.lucky_color.name_ko.trim()) {
    extras.push(`행운 색: ${meta.lucky_color.name_ko.trim()}`);
  }
  if (extras.length) parts.push(extras.join(' · '));
  parts.push(cleanUrl);
  return parts.join('\n');
}

/** 클립보드 API → 레거시 execCommand('copy') 순으로 안전하게 복사한다. */
export async function copyTextWithFallback(text) {
  const value = typeof text === 'string' ? text : '';
  if (!value) return false;
  try {
    if (typeof globalThis.navigator?.clipboard?.writeText === 'function') {
      await globalThis.navigator.clipboard.writeText(value);
      return true;
    }
  } catch { /* 아래 폴백 시도 */ }
  const doc = globalThis.document;
  if (typeof doc?.createElement === 'function'
    && typeof doc?.execCommand === 'function'
    && typeof doc?.body?.appendChild === 'function') {
    let ta = null;
    try {
      ta = doc.createElement('textarea');
      ta.value = value;
      ta.setAttribute?.('readonly', '');
      if (ta.style) {
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.pointerEvents = 'none';
      }
      doc.body.appendChild(ta);
      ta.select?.();
      return Boolean(doc.execCommand('copy'));
    } catch {
      return false;
    } finally {
      ta?.remove?.();
    }
  }
  return false;
}

/** Web Share API(navigator.share)를 우선 시도하고 미지원·실패 시 클립보드 복사로 안전 폴백한다. */
export async function shareTextWithFallback({
  title = '오늘의 투자 운세',
  text = '',
  url = UNSE_SHARE_URL,
} = {}) {
  const cleanUrl = typeof url === 'string' && url.trim() ? url.trim() : UNSE_SHARE_URL;
  const fullText = typeof text === 'string' && text.trim() ? text.trim() : cleanUrl;
  const escapedUrl = cleanUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const shareBody = fullText.includes(cleanUrl)
    ? (fullText.replace(new RegExp(`(?:\\s*\\n)?${escapedUrl}$`), '').trim() || fullText)
    : fullText;

  try {
    if (typeof globalThis.navigator?.share === 'function') {
      await globalThis.navigator.share({ title, text: shareBody, url: cleanUrl });
      return { ok: true, method: 'share', aborted: false };
    }
  } catch (e) {
    if (e?.name === 'AbortError') return { ok: false, method: 'share', aborted: true };
  }

  const clipPayload = fullText.includes(cleanUrl) ? fullText : `${fullText}\n${cleanUrl}`;
  const copied = await copyTextWithFallback(clipPayload);
  return { ok: copied, method: copied ? 'clipboard' : 'none', aborted: false };
}
