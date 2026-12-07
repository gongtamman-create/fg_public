/* ══════════════════════════════════════════
   개미공탐지수 — 실시간 채팅 (chat.js)
   Firebase Realtime Database · XSS 방지
   접속자 수·밴 표시 = /api/presence 하트비트 (2026-10-05, ipify·클라이언트 IP 해시 제거)
   ══════════════════════════════════════════ */
(function () {
  "use strict";

  /* ── Firebase 설정 (공개 키) ── */
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCL08aiP4C_wVvjkbmg-rpNsIN6IO___q0",
    authDomain: "gongtamcom.firebaseapp.com",
    databaseURL: "https://gongtamcom-default-rtdb.firebaseio.com",
    projectId: "gongtamcom",
    storageBucket: "gongtamcom.firebasestorage.app",
    messagingSenderId: "378137903214",
    appId: "1:378137903214:web:33c7d0f64c4720b562a67f",
  };

  /* ── 상수 ── */
  const MAX_MSG_LEN = 20;
  const COOLDOWN_MS = 5000;
  const MAX_DISPLAY = 50;
  const MSG_EXPIRE_MS = 10 * 60 * 1000; // 10분
  const ADMIN_UID = "pVNCtNqzoGgmmUSnshkBIICaz452";

  /* ── 금칙어 ──
     SSOT = assets/banned-words.json (서버 functions/api/chat.js와 공유).
     여기 로드분은 **즉시 피드백용 UX**일 뿐이고 실제 차단은 서버가 한다 —
     로드 전이거나 실패해도 서버가 막으므로 폴백 목록을 두지 않는다.
     금칙어 추가는 JSON 한 곳만 고치면 클라이언트·서버 양쪽에 반영된다. */
  let BANNED_WORDS = [];
  fetch("/assets/banned-words.json")
    .then((r) => r.json())
    .then((j) => { BANNED_WORDS = j.words || []; })
    .catch(() => {});

  /* ── 닉네임 풀 ── */
  const ADJ = [
    "폭락하는","반토막난","손절하는","물타는","멸망한","나락가는","쪽박찬","멘붕온",
    "도망치는","떨리는","겁먹은","패닉온","떡락한","무서운","절망한","눈물나는",
    "횡보하는","관망하는","고민하는","눈치보는","불안한","걱정하는","헷갈리는",
    "올인한","영끌한","떡상한","풀매수한","레버리지탄","존버하는","텐배거친",
    "인생역전한","몰빵한","풀베팅한","매수하는","익절한","줍줍하는","가즈아외치는",
    "탑승한","양전한","수익난","돌파한","반등하는","희망찬","신난","든든한",
    "버티는","화이팅하는","돈복사하는",
  ];
  const ANIMALS = [
    "개미","황소","곰","독수리","여우","다람쥐","햄스터","펭귄","코끼리","거북이",
    "돌고래","올빼미","사자","판다","코알라","토끼","수달","원숭이","두더지","고래",
  ];

  /* ── 닉네임 색상 (12색) — 색값은 style.css :root 의 --nick-1~12 (2026-12-08). 여기서는 번호만 고른다 ── */
  const NICK_COLORS = Array.from({ length: 12 }, (_, i) => `var(--nick-${i + 1})`);

  /* ── DOM 참조 ── */
  const $ = (s) => document.querySelector(s);
  const chatWrap = $("#chat-wrap");
  const chatBody = $("#chat-body");
  const chatMessages = $("#chat-messages");
  const chatInput = $("#chat-input");
  const chatSend = $("#chat-send");
  const chatNick = $("#chat-nick");
  const chatOnline = $("#chat-online");
  const chatToggle = $("#chat-toggle");
  const chatArrow = $("#chat-arrow");
  const chatBanned = $("#chat-banned");
  const chatInputRow = $("#chat-input-row");

  /* ── 상태 ── */
  let db = null;
  let myNick = "";
  let isAdmin = false;
  let isBanned = false;
  let lastSendTime = 0;
  let msgCount = 0;
  let firebaseReady = false;

  /* ════════════════════════════════════════
     초기화
     ════════════════════════════════════════ */
  function init() {
    initToggle();
    myNick = getOrCreateNick();
    renderNick();

    // 접속자 수는 서버 경유라 Firebase 와 무관 — SDK 로드가 실패해도 뜬다
    const firstBeat = startPresence();

    // Firebase 초기화
    if (typeof firebase !== "undefined" && FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY") {
      try {
        firebase.initializeApp(FIREBASE_CONFIG);
        db = firebase.database();
        firebaseReady = true;
        checkAdmin();
        // 첫 하트비트의 banned 판정을 기다린 뒤 수신 시작(구 checkBan 과 같은 순서). 실패(null)면 열람은
        // 허용 — 전송은 서버가 매번 다시 판정하므로 여기서 fail-open 이어도 우회가 아니다.
        firstBeat.then(() => { if (!isBanned) listenMessages(); });
      } catch (e) {
        console.warn("Firebase 초기화 실패:", e);
      }
    }

    // 이벤트 — 버튼 터치 시 input 포커스 유지 (모바일 키보드 안 내려감)
    chatSend.addEventListener("touchstart", (e) => { e.preventDefault(); sendMessage(); }, { passive: false });
    chatSend.addEventListener("mousedown", (e) => { e.preventDefault(); });
    chatSend.addEventListener("click", (e) => { e.preventDefault(); sendMessage(); });
    chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); sendMessage(); }
    });

    initKeyboardAdjust();
  }

  /* 모바일 키보드 대응 — position:fixed 채팅창이 키보드 아래로 가려 입력 불가하던 문제 (2026-06-09).
     visualViewport로 키보드 높이를 측정해 chat-wrap을 그만큼 위로 올린다. */
  function initKeyboardAdjust() {
    const vv = window.visualViewport;
    if (!vv) return; // 미지원 브라우저는 기존 동작 유지
    const apply = () => {
      // 키보드 높이 ≈ 레이아웃 높이 − 보이는 뷰포트 높이 − 스크롤 오프셋
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      chatWrap.style.transform = `translateX(-50%) translateY(${kb > 0 ? -kb : 0}px)`;
      if (kb > 0) scrollToBottom();
    };
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    chatInput.addEventListener("focus", () => setTimeout(apply, 100));
    chatInput.addEventListener("blur", () => {
      chatWrap.style.transform = "translateX(-50%)";
    });
  }

  /* ════════════════════════════════════════
     접기 / 펼치기
     ════════════════════════════════════════ */
  function initToggle() {
    const saved = localStorage.getItem("chat_collapsed");
    const collapsed = saved === null ? true : saved === "true";
    setCollapsed(collapsed);

    chatToggle.addEventListener("click", () => {
      const isCollapsed = chatWrap.classList.contains("collapsed");
      setCollapsed(!isCollapsed);
    });
  }

  function setCollapsed(collapsed) {
    chatWrap.classList.toggle("collapsed", collapsed);
    chatWrap.classList.toggle("expanded", !collapsed);
    localStorage.setItem("chat_collapsed", collapsed);
    if (!collapsed) scrollToBottom();
  }

  /* ════════════════════════════════════════
     닉네임
     ════════════════════════════════════════ */
  function getOrCreateNick() {
    // 관리자 체크는 별도
    let nick = sessionStorage.getItem("chat_nick");
    if (nick) return nick;

    const adj = ADJ[Math.floor(Math.random() * ADJ.length)];
    const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
    const num = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    nick = adj + animal + num;
    sessionStorage.setItem("chat_nick", nick);
    return nick;
  }

  function renderNick() {
    chatNick.textContent = myNick;
    chatNick.style.color = isAdmin ? "var(--red)" : nickColor(myNick);
  }

  function nickColor(nick) {
    let hash = 0;
    for (let i = 0; i < nick.length; i++) {
      hash = nick.charCodeAt(i) + ((hash << 5) - hash);
    }
    return NICK_COLORS[Math.abs(hash) % NICK_COLORS.length];
  }

  /* ════════════════════════════════════════
     관리자 모드 (Firebase Auth)
     ════════════════════════════════════════ */
  function checkAdmin() {
    if (!ADMIN_UID) return;
    // ?admin 파라미터 있으면 로그인 폼 먼저 표시
    if (new URLSearchParams(location.search).has("admin")) {
      showAdminLogin();
    }
    // Firebase Auth 상태 감지
    try {
      if (firebase.auth) {
        firebase.auth().onAuthStateChanged((user) => {
          if (user && user.uid === ADMIN_UID) {
            isAdmin = true;
            myNick = "살충제";
            sessionStorage.setItem("chat_nick", myNick);
            renderNick();
          }
        });
      }
    } catch (e) {}
  }

  function showAdminLogin() {

    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:var(--overlay-bg);z-index:9999;display:flex;align-items:center;justify-content:center;";
    overlay.innerHTML = `<div style="background:var(--track);border:1px solid var(--card-border);border-radius:12px;padding:24px;width:280px;text-align:center;">
      <div style="font-size:24px;margin-bottom:12px;">살충제 로그인</div>
      <input id="adm-email" type="email" placeholder="이메일" style="width:100%;padding:10px;margin:6px 0;border-radius:8px;border:1px solid var(--card-border);background:var(--bg);color:var(--text);box-sizing:border-box;">
      <input id="adm-pw" type="password" placeholder="비밀번호" style="width:100%;padding:10px;margin:6px 0;border-radius:8px;border:1px solid var(--card-border);background:var(--bg);color:var(--text);box-sizing:border-box;">
      <button id="adm-btn" style="width:100%;padding:10px;margin-top:8px;border-radius:8px;border:none;background:var(--red);color:var(--on-accent);font-weight:700;cursor:pointer;">로그인</button>
      <div id="adm-msg" style="margin-top:8px;font-size:12px;color:var(--orange);"></div>
      <button id="adm-close" style="margin-top:8px;background:none;border:none;color:var(--dim);cursor:pointer;font-size:12px;">닫기</button>
    </div>`;
    document.body.appendChild(overlay);

    overlay.querySelector("#adm-close").onclick = () => overlay.remove();
    overlay.querySelector("#adm-btn").onclick = async () => {
      const email = overlay.querySelector("#adm-email").value;
      const pw = overlay.querySelector("#adm-pw").value;
      const msg = overlay.querySelector("#adm-msg");
      try {
        await firebase.auth().signInWithEmailAndPassword(email, pw);
        msg.style.color = "var(--green)";
        msg.textContent = "살충 준비 완료. 새로고침합니다...";
        setTimeout(() => { location.href = location.pathname; }, 1000);
      } catch (e) {
        msg.textContent = "실패: " + e.message;
      }
    };
  }

  /* ════════════════════════════════════════
     밴 표시 (UX) — 실제 차단은 서버(/api/chat 403)
     ════════════════════════════════════════
     구 checkBan: ipify 로 내 IP 를 알아내 SHA-256 → bans/<hash> 직접 조회. ipify 의존 + 키 없는 해시
     (서버가 HMAC 으로 바뀌어 클라이언트는 자기 키를 계산할 수도 없다) → 2026-10-05 제거.
     지금은 /api/presence 하트비트 응답의 banned 와 전송 시 403 으로 표시한다. */
  function markBanned() {
    isBanned = true;
    chatInputRow.style.display = "none";
    chatBanned.style.display = "flex";
  }

  /* 밴 생성 (관리자) — 키는 메시지에 실린 서버 해시 msg.ip. 규칙이 auth.uid 로 검증. */
  async function banUser(ipHash) {
    if (!firebaseReady || !isAdmin) return;
    const user = firebase.auth().currentUser;
    if (!user || user.uid !== ADMIN_UID) return;
    await db.ref("bans/" + ipHash).set({
      banned_at: Date.now(),
      banned_by: user.uid,
    });
  }

  /* ════════════════════════════════════════
     접속자 수 (Presence) — 서버 경유 하트비트 (2026-10-05)
     ════════════════════════════════════════
     이전: 브라우저가 presence/<sha256(ip)> 를 직접 set + onDisconnect().remove() (규칙 .write:true).
       ① 누구나 임의 키 무제한 생성(라이브 노드에 'test123' 쓰레기 키 실측) ② 키=IP 해시가 공개 읽기
       ③ ipify 로 자기 IP 를 자기가 조회.
     지금: POST /api/presence 를 45초마다. 서버가 CF-Connecting-IP 를 키 기반 해시로 바꿔
       presence/<hash>=하트비트 시각 으로 기록하고, 2분 넘게 조용한 항목을 정리한 뒤 count 만 돌려준다.
       onDisconnect 대체 = pagehide 의 leave 비콘 + 서버 TTL. 응답 banned 로 밴 표시도 겸한다.
     본문은 text/plain — 단순 요청(preflight 없음) + sendBeacon 호환. */
  const PRESENCE_URL = "/api/presence";
  const HEARTBEAT_MS = 45 * 1000;

  async function heartbeat() {
    try {
      const res = await fetch(PRESENCE_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({}),
      });
      const j = await res.json().catch(() => null);
      if (!j || typeof j !== "object") return null;
      // 429(같은 IP 의 다른 탭이 방금 보냄)에도 count 는 실려 온다
      if (typeof j.count === "number") chatOnline.textContent = j.count + "명";
      if (j.banned === true) markBanned();
      return j;
    } catch {
      return null; // 네트워크 실패 — 표시는 이전 값 유지
    }
  }

  function leavePresence() {
    const body = JSON.stringify({ leave: true });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(PRESENCE_URL, new Blob([body], { type: "text/plain" }));
        return;
      }
    } catch {}
    try {
      fetch(PRESENCE_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body, keepalive: true }).catch(() => {});
    } catch {}
  }

  /** 첫 하트비트 Promise 를 돌려준다(밴 판정 대기용). */
  function startPresence() {
    const first = heartbeat();
    setInterval(heartbeat, HEARTBEAT_MS);
    // 탭이 다시 보이면 즉시 갱신 — 백그라운드에서 타이머가 늦춰져 TTL 을 넘겼을 수 있다
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") heartbeat();
    });
    window.addEventListener("pagehide", leavePresence);
    return first;
  }

  /* ════════════════════════════════════════
     금칙어 필터
     ════════════════════════════════════════ */
  function containsBannedWord(text) {
    const lower = text.toLowerCase();
    return BANNED_WORDS.some((w) => lower.includes(w.toLowerCase()));
  }

  /* ════════════════════════════════════════
     메시지 전송
     ════════════════════════════════════════ */
  async function sendMessage() {
    if (isBanned) return;
    const text = chatInput.value.trim();
    if (!text) return;
    if (text.length > MAX_MSG_LEN) return;

    // 쿨다운 (관리자 면제)
    if (!isAdmin) {
      const now = Date.now();
      if (now - lastSendTime < COOLDOWN_MS) {
        const remaining = Math.ceil((COOLDOWN_MS - (now - lastSendTime)) / 1000);
        chatInput.value = "";
        chatInput.placeholder = remaining + "초 후 전송 가능";
        chatInput.focus();
        setTimeout(() => { chatInput.placeholder = "메시지 (20자)"; }, 2000);
        return;
      }
      lastSendTime = now;
    }

    // 금칙어 (관리자 면제)
    if (!isAdmin && containsBannedWord(text)) {
      chatInput.value = "";
      chatInput.placeholder = "부적절한 단어 포함";
      chatInput.focus();
      setTimeout(() => { chatInput.placeholder = "메시지 (20자)"; }, 2000);
      return;
    }

    chatInput.value = "";
    chatInput.focus();

    // ── 관리자: Firebase Auth로 직접 쓰기 (규칙이 auth.uid로 검증) ──
    // 일반 경로(/api/chat)는 admin=false를 고정하므로 관리자는 이쪽을 써야 한다.
    if (isAdmin && firebaseReady) {
      // ip 는 규칙상 필수 문자열이지만 관리자 메시지엔 살충 버튼이 붙지 않아 쓰이지 않는다.
      // 구 코드는 ipify 로 얻은 관리자 IP 의 SHA-256 을 공개 노드에 실었다 → 상수로 대체 (2026-10-05).
      db.ref("messages").push({
        nick: myNick, text: text, ts: Date.now(),
        ip: "admin", admin: true,
      });
      return;
    }

    // ── 일반 유저: 서버 경유 (2026-08-05) ──
    // 직접 쓰기를 하지 않는 이유: 브라우저가 자기 IP를 자기가 신고하는 구조라
    // ipify 요청을 막거나 콘솔에서 push()를 직접 부르면 밴이 뚫렸다. 이제 서버가
    // CF-Connecting-IP로 해싱하므로 클라이언트가 거짓말할 수 없다.
    // ⚠ 실패 시 직접 쓰기로 폴백하지 않는다(fail-closed) — 폴백을 두면 함수를
    //    죽이는 것만으로 우회가 되어 서버 검증이 무의미해진다.
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text, nick: myNick }),
      });
      if (res.ok) return;

      const err = await res.json().catch(() => ({}));
      if (res.status === 403 && err.error === "banned") { markBanned(); return; }
      if (res.status === 429) {
        notifyInput((err.retry_in || 5) + "초 후 전송 가능");
        return;
      }
      notifyInput(err.error === "banned word" ? "부적절한 단어 포함" : "전송 실패");
    } catch {
      notifyInput("전송 실패 — 연결 확인");
    }
  }

  // 입력창 placeholder로 2초간 안내 (기존 쿨다운·금칙어 안내와 동일한 방식)
  function notifyInput(message) {
    chatInput.placeholder = message;
    setTimeout(() => { chatInput.placeholder = "메시지 (" + MAX_MSG_LEN + "자)"; }, 2000);
  }

  /* ════════════════════════════════════════
     메시지 수신
     ════════════════════════════════════════ */
  function listenMessages() {
    if (!firebaseReady) return;
    const now = Date.now();

    db.ref("messages")
      .orderByChild("ts")
      .startAt(now - MSG_EXPIRE_MS)
      .limitToLast(MAX_DISPLAY)
      .on("child_added", (snap) => {
        const msg = snap.val();
        if (!msg || !msg.text || !msg.nick) return;
        // 10분 이상 된 메시지 무시
        if (Date.now() - msg.ts > MSG_EXPIRE_MS) return;
        appendMessage(msg);
      });
  }

  /* ════════════════════════════════════════
     메시지 렌더 (XSS 방지: textContent만 사용)
     ════════════════════════════════════════ */
  function appendMessage(msg) {
    // 최대 50건 유지
    while (chatMessages.children.length >= MAX_DISPLAY) {
      chatMessages.removeChild(chatMessages.firstChild);
    }

    const div = document.createElement("div");
    div.className = "chat-msg" + (msg.admin ? " chat-msg-admin" : "");

    // 닉네임
    const nickSpan = document.createElement("span");
    nickSpan.className = "chat-msg-nick";
    nickSpan.textContent = msg.nick;
    nickSpan.style.color = msg.admin ? "var(--red)" : nickColor(msg.nick);

    // 관리자: 닉 클릭 시 살충 버튼
    if (isAdmin && !msg.admin && msg.ip) {
      nickSpan.addEventListener("click", () => {
        // 이미 살충 버튼이 있으면 제거
        const existing = div.querySelector(".chat-admin-action");
        if (existing) { existing.remove(); return; }

        const btn = document.createElement("button");
        btn.className = "chat-admin-action";
        btn.textContent = "살충하기";
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          await banUser(msg.ip);
          btn.textContent = "살충 완료";
          btn.disabled = true;
        });
        div.appendChild(btn);
      });
    }

    // 메시지 텍스트
    const textSpan = document.createElement("span");
    textSpan.className = "chat-msg-text";
    textSpan.textContent = msg.text;

    // 시간
    const timeSpan = document.createElement("span");
    timeSpan.className = "chat-msg-time";
    const d = new Date(msg.ts);
    timeSpan.textContent = d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");

    div.appendChild(nickSpan);
    div.appendChild(textSpan);
    div.appendChild(timeSpan);
    chatMessages.appendChild(div);
    scrollToBottom();

    msgCount++;
  }

  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  /* ── 시작 ── */
  init();

})();
