(() => {
  'use strict';

  const STORAGE_KEY = 'ant_survival_v1';
  const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function kstDateStr(nowMs = Date.now()) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    return new Date(t + KST_OFFSET_MS).toISOString().slice(0, 10);
  }

  function kstYesterdayStr(nowMs = Date.now()) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    return new Date(t + KST_OFFSET_MS - DAY_MS).toISOString().slice(0, 10);
  }

  function formatCountdownToKstMidnight(nowMs = Date.now()) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    const msInDay = ((t + KST_OFFSET_MS) % DAY_MS + DAY_MS) % DAY_MS;
    const remSec = Math.max(0, Math.floor((DAY_MS - msInDay) / 1000));
    const h = String(Math.floor(remSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((remSec % 3600) / 60)).padStart(2, '0');
    const s = String(remSec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  function readGameStore(storage) {
    try {
      if (!storage || typeof storage.getItem !== 'function') return null;
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw || typeof raw !== 'string' || raw.length > 65536) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const count = Number(parsed?.streak?.count);
      const lastDate = typeof parsed?.streak?.lastDate === 'string'
        ? parsed.streak.lastDate.slice(0, 10)
        : '';
      const streak = {
        count: Number.isInteger(count) && count >= 0 && count <= 3650 ? count : 0,
        lastDate: DATE_RE.test(lastDate) ? lastDate : '',
      };
      const daily = parsed.daily && typeof parsed.daily === 'object' && !Array.isArray(parsed.daily)
        ? parsed.daily
        : {};
      return { streak, daily };
    } catch {
      return null;
    }
  }

  function summarizeState(store, nowMs = Date.now()) {
    const today = kstDateStr(nowMs);
    const yesterday = kstYesterdayStr(nowMs);
    const countdown = formatCountdownToKstMidnight(nowMs);

    if (!store) {
      return {
        today,
        countdown,
        badge: '오늘 오픈',
        statusText: '연도·종목 가림 · 실제 급락장 60거래일 1회 시드',
        cta: '60초 블라인드 도전 →',
      };
    }

    const todayRec = store.daily?.[today];
    if (todayRec && typeof todayRec === 'object') {
      const grade = typeof todayRec.grade === 'string' && todayRec.grade.trim()
        ? todayRec.grade.trim().slice(0, 8)
        : '완주';
      const streakCnt = store.streak.count > 0 ? store.streak.count : 1;
      return {
        today,
        countdown,
        badge: `${streakCnt}일 연속`,
        statusText: `오늘 블라인드 완료 (${grade}) · 내일 새 시드까지 ${countdown}`,
        cta: '오늘 기록 보기 · 10대 위기 시나리오 →',
      };
    }

    if (store.streak.count > 0 && store.streak.lastDate === yesterday) {
      return {
        today,
        countdown,
        badge: `${store.streak.count}일 연속 중`,
        statusText: `오늘 마감 전 완주하면 ${store.streak.count + 1}일 연속 달성`,
        cta: '연속 기록 이어가기 (60초) →',
      };
    }

    if (store.streak.count > 0 && store.streak.lastDate && store.streak.lastDate < yesterday) {
      return {
        today,
        countdown,
        badge: '다시 1일',
        statusText: '연속 기록이 끊겼습니다. 오늘 시드부터 다시 시작해 보세요.',
        cta: '60초 블라인드 도전 →',
      };
    }

    return {
      today,
      countdown,
      badge: '오늘 오픈',
      statusText: '연도·종목 가림 · 실제 급락장 60거래일 1회 시드',
      cta: '60초 블라인드 도전 →',
    };
  }

  function createEl(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (typeof text === 'string') el.textContent = text;
    return el;
  }

  function mount(host) {
    if (!host || host.dataset.blindMounted === '1') return;
    host.dataset.blindMounted = '1';

    const store = readGameStore(typeof window !== 'undefined' ? window.localStorage : null);
    const state = summarizeState(store);

    const card = createEl('div', 'gt-blind');
    const top = createEl('div', 'gt-blind-top');
    top.appendChild(createEl('p', 'gt-blind-kicker', `오늘의 블라인드 · ${state.today}`));
    const timer = createEl('span', 'gt-blind-timer', `마감까지 ${state.countdown}`);
    top.appendChild(timer);

    const title = createEl('h2', 'gt-blind-title', '실제 급락장 60거래일, 3배 들고 버틸 수 있나?');
    const sub = createEl('p', 'gt-blind-sub', '연도·종목을 가린 실제 시장 시나리오를 60초 동안 체험하고 끝나면 정답을 공개합니다.');

    const status = createEl('div', 'gt-blind-status');
    status.appendChild(createEl('span', 'gt-blind-pill', state.badge));
    const statusText = createEl('span', '', state.statusText);
    status.appendChild(statusText);

    const cta = createEl('a', 'gt-blind-cta', state.cta);
    cta.href = '/game/#daily';

    const note = createEl('p', 'gt-blind-note', '교육용 모의매매 · 실제 돈 아님 · 기록은 이 기기에만 저장');

    card.append(top, title, sub, status, cta, note);
    host.replaceChildren(card);

    const tick = () => {
      const next = summarizeState(readGameStore(window.localStorage));
      timer.textContent = `마감까지 ${next.countdown}`;
    };
    const intervalId = window.setInterval(tick, 1000);
    window.addEventListener('pagehide', () => window.clearInterval(intervalId), { once: true });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      STORAGE_KEY,
      kstDateStr,
      kstYesterdayStr,
      formatCountdownToKstMidnight,
      readGameStore,
      summarizeState,
    };
    return;
  }

  const init = () => {
    document.querySelectorAll('[data-blind-card]').forEach(mount);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
