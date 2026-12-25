import{SoundEngine}from "./audio.js";import{buildEmojiTimeline,buildShareText,formatWon,renderResultCardDataUrl,triggerPngDownload,}from "./card.js";const STORAGE_KEY="ant_survival_v1";const STEPS_PER_SEC=20;const FIXED_DT=1 / STEPS_PER_SEC;const MAX_STEPS_PER_FRAME=6;const MAX_CANDLES_RING=240;const MAX_EQUITY_RING=240;const MAX_SUMMARY_EQUITY=240;const MAX_MARKERS_RING=120;const POS_COLORS={cash:"#94a3b8",long1:"#00e676",long3:"#ff9f1c",short1:"#a78bfa",};const POS_MAP={};const $=(id)=>document.getElementById(id);function safeFinite(v,fallback=0){return typeof v==="number"&&Number.isFinite(v)?v:fallback;}
function formatRoi(v){const n=safeFinite(v,0);return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;}
function formatDuration(sec,isEndless){if(!isEndless) return `${getRules().duration_seconds}초`;const s=Math.max(0,safeFinite(sec,0));if(s<60) return `${s.toFixed(1)}초`;const mins=Math.floor(s / 60);const rem=Math.floor(s%60);return `${mins}분 ${rem}초`;}
function mulberry32Next(sObj){sObj.s=(sObj.s+0x6d2b79f5)>>>0;let t=sObj.s;t=Math.imul(t^(t>>>15),t|1)>>>0;const inner=Math.imul(t^(t>>>7),t|61)>>>0;t=(t^((t+inner)>>>0))>>>0;return((t^(t>>>14))>>>0)/ 4294967296;}
function nextCausalPrice(rngObj,currPrice,stepDrift,stepVol){const u1=mulberry32Next(rngObj);const u2=mulberry32Next(rngObj);const u3=mulberry32Next(rngObj);const u4=mulberry32Next(rngObj);const z=(u1+u2+u3+u4-2.0)*1.7320508;const stepRet=Math.max(-0.028,Math.min(0.028,stepDrift+z*stepVol));return Math.max(40,currPrice*(1+stepRet));}
function buildIdlePreviewCandles(){const rng={s:0xcafebabe>>>0};const out=[];let p=1000;for(let t=0;t<28;t+=1){const o=p;let h=o;let l=o;const waveDrift=Math.sin(t*0.42)*0.0005;for(let s=0;s<12;s+=1){p=nextCausalPrice(rng,p,waveDrift,0.0032);if(p>h) h=p;if(p<l) l=p;}
out.push({t,o,h,l,c:p,fg:50});}
return out;}
const IDLE_PREVIEW_CANDLES=buildIdlePreviewCandles();function parseSeedLow32(seedHex){if(typeof seedHex!=="string"||seedHex.length===0) return 0x12345678;const tail=seedHex.slice(-8);const parsed=Number.parseInt(tail,16);return Number.isFinite(parsed)?parsed>>>0:0x12345678;}
function hydrateActionsFromSsot(actions){for(const a of actions){if(!a||typeof a.id!=="string") continue;POS_MAP[a.id]={id:a.id,key:String(a.key??""),label:String(a.label??a.id),shortLabel:String(a.short_label??a.label??a.id),leverage:safeFinite(a.leverage,0),desc:String(a.desc??""),color:POS_COLORS[a.id]||"#94a3b8",};const btn=$(`btn-pos-${a.id}`);if(btn){const k=btn.querySelector(".action-key");const m=btn.querySelector(".action-main");const s=btn.querySelector(".action-sub");if(k) k.textContent=POS_MAP[a.id].key;if(m) m.textContent=POS_MAP[a.id].label;if(s) s.textContent=POS_MAP[a.id].desc;}
}
}
function setOverlayMetaItems(items){dom.overlayMeta.textContent="";for(const[label,strongVal] of items){const span=document.createElement("span");span.appendChild(document.createTextNode(`${label} `));const st=document.createElement("strong");st.textContent=strongVal;span.appendChild(st);dom.overlayMeta.appendChild(span);}
}
function fgGradeOf(score){if(score<20) return{label:"극단공포",cls:"is-fear"};if(score<40) return{label:"공포",cls:"is-fear"};if(score<60) return{label:"중립",cls:""};if(score<80) return{label:"탐욕",cls:"is-greed"};return{label:"극단탐욕",cls:"is-greed"};}
function riverVerdict(equity,startingCap,liquidated){if(liquidated||equity<=startingCap*0.45){return{label:"입수 경보!",cls:"is-alert",pct:96};}
if(equity<startingCap*0.72){return{label:"발목 입수",cls:"is-alert",pct:74};}
if(equity<startingCap*0.94){return{label:"서늘함",cls:"is-warn",pct:46};}
if(equity>=startingCap*1.35){return{label:"따뜻한 안방",cls:"",pct:10};}
return{label:"여유",cls:"",pct:22};}
function defaultStore(){return{v:1,muted:false,daily:{},streak:{count:0,lastDate:""},scenarios:{},endless:{bestRoi:null,bestSeconds:0,bestRank:"",plays:0},lastHash:"#daily",};}
function loadStore(){const base=defaultStore();try{const raw=window.localStorage.getItem(STORAGE_KEY);if(!raw) return base;const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=="object") return base;base.muted=Boolean(parsed.muted);if(typeof parsed.lastHash==="string"&&parsed.lastHash.startsWith("#")){base.lastHash=parsed.lastHash.slice(0,64);}
if(parsed.streak&&typeof parsed.streak==="object"){const cnt=Number(parsed.streak.count);const ld=typeof parsed.streak.lastDate==="string"?parsed.streak.lastDate.slice(0,10):"";if(Number.isInteger(cnt)&&cnt>=0&&cnt<10000){base.streak={count:cnt,lastDate:ld};}
}
if(parsed.daily&&typeof parsed.daily==="object"){for(const[k,v] of Object.entries(parsed.daily)){if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!v||typeof v!=="object") continue;const rawStatus=typeof v.status==="string"?v.status:"";const validStatus=
rawStatus==="in_progress"||rawStatus==="completed"||rawStatus==="abandoned"
?rawStatus
:Number.isFinite(Number(v.firstRoi))
?"completed"
:"abandoned";const rawOff=v.officialRoi!==undefined?v.officialRoi:v.firstRoi;const officialRoi=rawOff===null||rawOff===undefined?null:Number(rawOff);const rawBest=v.bestRoi;const bestRoi=rawBest===null||rawBest===undefined?null:Number(rawBest);const officialRank=
typeof v.officialRank==="string"
?v.officialRank.slice(0,8)
:typeof v.firstRank==="string"
?v.firstRank.slice(0,8)
:"";base.daily[k]={seedCode:typeof v.seedCode==="string"?v.seedCode.slice(0,20):"",status:validStatus,officialRoi:Number.isFinite(officialRoi)?officialRoi:null,officialRank,firstRoi:Number.isFinite(officialRoi)?officialRoi:null,firstRank:officialRank,bestRoi:Number.isFinite(bestRoi)?bestRoi:null,bestRank:typeof v.bestRank==="string"?v.bestRank.slice(0,8):"",plays:Number.isInteger(v.plays)&&v.plays>0?v.plays:1,completedPlays:
Number.isInteger(v.completedPlays)&&v.completedPlays>=0?v.completedPlays:0,};}
}
if(parsed.scenarios&&typeof parsed.scenarios==="object"){for(const[k,v] of Object.entries(parsed.scenarios)){if(/^[a-z0-9-]{2,40}$/.test(k)&&v&&typeof v==="object"){const bestRoi=Number(v.bestRoi);if(Number.isFinite(bestRoi)){base.scenarios[k]={bestRoi,bestRank:typeof v.bestRank==="string"?v.bestRank.slice(0,4):"B",plays:Number.isInteger(v.plays)&&v.plays>0?v.plays:1,};}
}
}
}
if(parsed.endless&&typeof parsed.endless==="object"){const br=parsed.endless.bestRoi;const bs=Number(parsed.endless.bestSeconds);if(br===null||Number.isFinite(Number(br))){base.endless={bestRoi:br===null?null:Number(br),bestSeconds:Number.isFinite(bs)&&bs>=0?Math.floor(bs):0,bestRank:typeof parsed.endless.bestRank==="string"?parsed.endless.bestRank.slice(0,4):"",plays:Number.isInteger(parsed.endless.plays)&&parsed.endless.plays>=0?parsed.endless.plays:0,};}
}
}catch{return defaultStore();}
return base;}
function saveStore(store){try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify(store));return true;}catch(err){const isQuota=
err&&(err.name==="QuotaExceededError"||err.code===22||err.code===1014);showToast(isQuota
?"저장 공간이 부족해 기록 저장에 실패했습니다."
:"브라우저 저장소 제한으로 기록을 저장하지 못했습니다."
);return false;}
}
function isNextDay(prevDate,currDate){if(!/^\d{4}-\d{2}-\d{2}$/.test(prevDate)||!/^\d{4}-\d{2}-\d{2}$/.test(currDate)) return false;const p=Date.parse(`${prevDate}T00:00:00Z`);const c=Date.parse(`${currDate}T00:00:00Z`);return Math.round((c-p)/ 86400000)===1;}
const app={bundle:null,store:loadStore(),sound:null,eventsBound:false,mode:"daily",activeScenarioId:null,phase:"idle",rafId:0,runToken:0,lastFrameMs:null,accumulator:0,simSteps:0,elapsed:0,scenarioCandles:[],scenarioSeed32:0,newsList:[],newsFired:new Set(),observedCandles:[],liveCandle:null,candleRng:null,currentPrice:1000,lastPrice:1000,currentFg:50,equity:1000000,peakEquity:1000000,maxDrawdownPct:0,pos:"cash",trades:0,nonCashTrades:0,activeExposureSeconds:0,liquidated:false,milestoneLevel:0,isOfficialDailyRun:false,liveEquityRing:[],summaryEquity:[],markers:[],popups:[],ghostCurves:{},activeGhost:null,lastSummary:null,lastCardDataUrl:"",toastTimer:0,endlessRng:null,endlessNextNewsAt:6,endlessShockTicks:0,endlessShockDrift:0,endlessStepDrift:0,endlessStepVol:0.004,endlessFg:50,};const dom={canvas:$("game-canvas"),stageWrap:$("stage-wrap"),startOverlay:$("start-overlay"),startOverlayCard:$("start-overlay").querySelector(".overlay-card"),pauseOverlay:$("pause-overlay"),overlayKicker:$("overlay-kicker"),overlayTitle:$("overlay-title"),overlayDesc:$("overlay-desc"),overlayMeta:$("overlay-meta"),scenarioStrip:$("scenario-strip"),hudEquity:$("hud-equity"),hudRoi:$("hud-roi"),hudPos:$("hud-pos"),hudTimerLabel:$("hud-timer-label"),hudTimer:$("hud-timer"),hudTrades:$("hud-trades"),hudFg:$("hud-fg"),hudFgGrade:$("hud-fg-grade"),hudTemp:$("hud-temp"),hudStation:$("hud-station"),hudRiverStatus:$("hud-river-status"),riverFill:$("river-fill"),newsTicker:$("news-ticker"),newsTag:$("news-tag"),newsText:$("news-text"),streakPill:$("streak-pill"),btnMute:$("btn-mute"),btnStart:$("btn-start"),btnRetryLoad:$("btn-retry-load"),btnResume:$("btn-resume"),btnRestartPaused:$("btn-restart-paused"),btnPause:$("btn-pause"),btnCashout:$("btn-cashout"),btnRestart:$("btn-restart"),marketRef:$("market-ref"),recordList:$("record-list"),rankTable:$("rank-table"),rankSeedCaption:$("rank-seed-caption"),dailyRecordBadge:$("daily-record-badge"),resultModal:$("result-modal"),resModeTag:$("res-mode-tag"),resAttemptTag:$("res-attempt-tag"),resTierBadge:$("res-tier-badge"),resRankTitle:$("res-rank-title"),resVerdict:$("res-verdict"),resRankGap:$("res-rank-gap"),resEquity:$("res-equity"),resRoi:$("res-roi"),resPeak:$("res-peak"),resMdd:$("res-mdd"),resTrades:$("res-trades"),resRiver:$("res-river"),resTimelineCaption:$("res-timeline-caption"),resEmojiBar:$("res-emoji-bar"),resDailyNote:$("res-daily-note"),resCardImg:$("res-card-img"),btnCloseModal:$("btn-close-modal"),btnDownloadCard:$("btn-download-card"),btnCopyShare:$("btn-copy-share"),btnPlayAgain:$("btn-play-again"),toast:$("toast"),};function showToast(msg){if(!dom.toast) return;dom.toast.textContent=msg;dom.toast.hidden=false;window.clearTimeout(app.toastTimer);app.toastTimer=window.setTimeout(()=>{dom.toast.hidden=true;},2600);}
function stopLoop(){if(app.rafId){window.cancelAnimationFrame(app.rafId);app.rafId=0;}
app.runToken+=1;}
function getRules(){return app.bundle?app.bundle.rules:null;}
function evaluateRank(roiPct,liquidated){const ranks=app.bundle.ranks;if(liquidated||!Number.isFinite(roiPct)){return ranks[ranks.length-1];}
for(const r of ranks){if(roiPct>=r.min_roi_pct) return r;}
return ranks[ranks.length-1];}
function computeRankGapText(rank,equity,startingCapital){if(rank.unranked){return "💡 포지션 10초 이상 진입 시 공식 등급(B+) 인정";}
const ranks=app.bundle.ranks;if(rank.tier===ranks[0].tier){return "🏆 S+ 최고 등급 달성! 다음 목표: 역대 최고 수익률 갱신";}
const idx=ranks.findIndex((r)=>r.tier===rank.tier);const nextRank=ranks[Math.max(0,(idx>0?idx:ranks.length-1)-1)];const targetEquity=startingCapital*(1+nextRank.min_roi_pct / 100);const gapWon=Math.max(1,Math.ceil(targetEquity-equity));return `🎯 ${nextRank.tier} 등급(${nextRank.title})까지 ${formatWon(gapWon)} 부족`;}
function getActiveScenario(){if(!app.bundle) return null;if(app.mode==="daily") return app.bundle.daily;if(app.mode==="scenario"){return(app.bundle.historical.find((s)=>s.id===app.activeScenarioId)||
app.bundle.historical[0]
);}
return null;}
function currentHashForState(){if(!app.bundle) return "#daily";if(app.mode==="endless") return "#endless";if(app.mode==="scenario"){const s=getActiveScenario();return `#scenario/${s ? s.id : app.bundle.historical[0].id}`;}
return "#daily";}
function abandonActiveOfficialDailyIfNeeded(notify=false){if(!app.bundle||app.mode!=="daily"||!app.isOfficialDailyRun) return;if(app.phase!=="playing"&&app.phase!=="paused") return;const today=app.bundle.market_context.date;const rec=app.store.daily[today];if(rec&&rec.status==="in_progress"){rec.status="abandoned";rec.officialRank="기권";rec.firstRank="기권";saveStore(app.store);if(notify){showToast("공식 첫 판이 중단되어 기권 처리되었습니다. 이후 도전은 연습으로 기록됩니다.");}
}
app.isOfficialDailyRun=false;}
function reconcileAbandonedDailyOnBoot(){if(!app.bundle) return;const today=app.bundle.market_context.date;const rec=app.store.daily[today];if(rec&&rec.status==="in_progress"){rec.status="abandoned";rec.officialRank="기권";rec.firstRank="기권";saveStore(app.store);}
}
function applyHash(rawHash,updateUrl=false){if(!app.bundle) return;abandonActiveOfficialDailyIfNeeded(true);stopLoop();const hash=(rawHash||"").trim();if(hash==="#endless"){app.mode="endless";}else if(hash.startsWith("#scenario/")){const id=hash.slice("#scenario/".length);const match=app.bundle.historical.find((s)=>s.id===id);app.mode="scenario";app.activeScenarioId=match?match.id:app.bundle.historical[0].id;}else{app.mode="daily";}
const canonical=currentHashForState();app.store.lastHash=canonical;saveStore(app.store);if(updateUrl&&window.location.hash!==canonical){try{window.history.replaceState(null,"",canonical);}catch{window.location.hash=canonical;}
}
resetToIdle();}
function formatDailyBestLabel(rec){if(!rec) return "오늘 공식 첫 도전";if(rec.status==="completed"&&rec.officialRoi!==null){const bestPart=rec.bestRoi!==null?` · 최고 ${formatRoi(rec.bestRoi)}`:"";return `공식 ${rec.officialRank} (${formatRoi(rec.officialRoi)})${bestPart}`;}
if(rec.status==="abandoned"){return rec.bestRoi!==null
?`공식 기권 · 연습 ${formatRoi(rec.bestRoi)}`
:"공식 기권 (연습 가능)";}
return "공식 도전 진행중";}
function syncModeUi(){if(!app.bundle) return;const rules=getRules();const seedStr=formatWon(rules.starting_capital);const durStr=`${rules.duration_seconds}초`;document.querySelectorAll(".mode-tab").forEach((btn)=>{const active=btn.dataset.mode===app.mode;btn.classList.toggle("is-active",active);btn.setAttribute("aria-selected",active?"true":"false");});dom.scenarioStrip.hidden=app.mode!=="scenario";if(app.mode==="scenario"){renderScenarioStrip();}
dom.streakPill.textContent=`🔥 ${app.store.streak.count}일`;if(app.mode==="daily"){const sc=app.bundle.daily;const rec=app.store.daily[app.bundle.market_context.date];dom.overlayKicker.textContent=`${sc.tag} · ${app.bundle.market_context.date} · ${sc.seed_code}`;dom.overlayTitle.textContent=sc.title;dom.overlayDesc.textContent=sc.subtitle;setOverlayMetaItems([["시드",seedStr],["제한",durStr],["파동",sc.seed_code],["기록",formatDailyBestLabel(rec)],]);dom.btnStart.textContent=!rec?"▶ 오늘 공식 첫 판 시작":"▶ 연습 재도전 시작";}else if(app.mode==="scenario"){const sc=getActiveScenario();const rec=app.store.scenarios[sc.id];dom.overlayKicker.textContent=`${sc.tag} · 난이도 ${"★".repeat(sc.difficulty)}`;dom.overlayTitle.textContent=sc.title;dom.overlayDesc.textContent=sc.subtitle;setOverlayMetaItems([["시드",seedStr],["제한",durStr],["기록",rec?`${rec.bestRank} (${formatRoi(rec.bestRoi)})`:"미도전"],]);dom.btnStart.textContent="▶ 60초 생존 시작";}else{const end=app.bundle.endless;const rec=app.store.endless;dom.overlayKicker.textContent=`${end.tag} · 변동성 무한 상승`;dom.overlayTitle.textContent=end.title;dom.overlayDesc.textContent=end.subtitle;setOverlayMetaItems([["시드",seedStr],["제한","제한 없음 (생존/익절 탈출)"],["기록",rec.bestRoi!==null?`${formatRoi(rec.bestRoi)} (${rec.bestSeconds}초)`:"미도전",],]);dom.btnStart.textContent="▶ 무한 변동성 시작";}
}
function renderScenarioStrip(){if(!app.bundle) return;dom.scenarioStrip.textContent="";for(const sc of app.bundle.historical){const btn=document.createElement("button");btn.type="button";btn.className=`scenario-chip${sc.id === app.activeScenarioId ? " is-active" : ""}`;const rec=app.store.scenarios[sc.id];const top=document.createElement("span");top.className="chip-top";const tag=document.createElement("span");tag.className="chip-tag";tag.textContent=sc.tag;const stat=document.createElement("span");stat.textContent=rec?`${rec.bestRank} ${formatRoi(rec.bestRoi)}`:"★".repeat(sc.difficulty);top.append(tag,stat);const name=document.createElement("span");name.className="chip-name";name.textContent=sc.title;btn.append(top,name);btn.addEventListener("click",()=>{app.activeScenarioId=sc.id;applyHash(`#scenario/${sc.id}`,true);});dom.scenarioStrip.appendChild(btn);}
}
function renderDeck(){if(!app.bundle) return;const rules=getRules();if(dom.rankSeedCaption){dom.rankSeedCaption.textContent=`시드 ${formatWon(rules.starting_capital)} 기준`;}
dom.rankTable.textContent="";for(const r of app.bundle.ranks){const row=document.createElement("div");row.className="rank-item";const code=document.createElement("span");code.className="rank-code";code.style.color=r.color;code.textContent=r.tier;const lbl=document.createElement("span");lbl.className="rank-label";lbl.textContent=r.title;const req=document.createElement("span");req.className="rank-req";req.textContent=r.tier==="F"?"청산 / <-50%":`${r.min_roi_pct >= 0 ? "+" : ""}${r.min_roi_pct}%+`;row.append(code,lbl,req);dom.rankTable.appendChild(row);}
const todayRec=app.store.daily[app.bundle.market_context.date];dom.dailyRecordBadge.textContent=todayRec
?formatDailyBestLabel(todayRec)
:`오늘 챌린지 미도전 (${app.bundle.daily.seed_code})`;dom.recordList.textContent="";const items=[{hash:"#daily",name:`${app.bundle.daily.title} ${app.bundle.daily.seed_code}`,desc:app.bundle.daily.subtitle,score:
todayRec&&todayRec.bestRoi!==null
?`${todayRec.bestRank} ${formatRoi(todayRec.bestRoi)}`
:todayRec&&todayRec.status==="abandoned"
?"기권 · 연습 →"
:"도전하기 →",isUp:todayRec&&todayRec.bestRoi!==null?todayRec.bestRoi>=0:null,},...app.bundle.historical.map((sc)=>{const rec=app.store.scenarios[sc.id];return{hash:`#scenario/${sc.id}`,name:sc.title,desc:sc.subtitle,score:rec?`${rec.bestRank} ${formatRoi(rec.bestRoi)}`:"도전하기 →",isUp:rec?rec.bestRoi>=0:null,};}),{hash:"#endless",name:app.bundle.endless.title,desc:app.bundle.endless.subtitle,score:
app.store.endless.bestRoi!==null
?`${app.store.endless.bestRank} ${formatRoi(app.store.endless.bestRoi)} (${app.store.endless.bestSeconds}s)`
:"도전하기 →",isUp:app.store.endless.bestRoi!==null?app.store.endless.bestRoi>=0:null,},];for(const item of items){const btn=document.createElement("button");btn.type="button";btn.className="record-row";const info=document.createElement("div");info.className="record-info";const nm=document.createElement("div");nm.className="record-name";nm.textContent=item.name;const ds=document.createElement("div");ds.className="record-desc";ds.textContent=item.desc;info.append(nm,ds);const sc=document.createElement("span");sc.className="record-score";sc.textContent=item.score;if(item.isUp===true) sc.style.color="var(--profit)";else if(item.isUp===false) sc.style.color="var(--crash)";else sc.style.color="var(--muted)";btn.append(info,sc);btn.addEventListener("click",()=>{applyHash(item.hash,true);window.scrollTo({top:0,behavior:"smooth"});});dom.recordList.appendChild(btn);}
}
function pushObservedCandle(candle){app.observedCandles.push(candle);if(app.observedCandles.length>MAX_CANDLES_RING){app.observedCandles.shift();}
}
function recordEquityPoint(val){app.liveEquityRing.push(val);if(app.liveEquityRing.length>MAX_EQUITY_RING){app.liveEquityRing.shift();}
app.summaryEquity.push(val);if(app.summaryEquity.length>MAX_SUMMARY_EQUITY){const decimated=[app.summaryEquity[0]];for(let i=2;i<app.summaryEquity.length-1;i+=2){decimated.push(app.summaryEquity[i]);}
decimated.push(app.summaryEquity[app.summaryEquity.length-1]);app.summaryEquity=decimated;}
}
function pushMarker(marker){app.markers.push(marker);if(app.markers.length>MAX_MARKERS_RING){app.markers.shift();}
}
function resetToIdle(){stopLoop();app.phase="idle";if(!app.bundle) return;const rules=getRules();const ctx=app.bundle.market_context;app.simSteps=0;app.elapsed=0;app.accumulator=0;app.lastFrameMs=null;app.equity=rules.starting_capital;app.peakEquity=rules.starting_capital;app.maxDrawdownPct=0;app.pos="cash";app.trades=0;app.nonCashTrades=0;app.activeExposureSeconds=0;app.liquidated=false;app.milestoneLevel=0;app.isOfficialDailyRun=false;app.liveEquityRing=[rules.starting_capital];app.summaryEquity=[rules.starting_capital];app.observedCandles=[];app.liveCandle=null;app.candleRng=null;app.markers=[];app.popups=[];app.newsFired=new Set();app.activeGhost=null;if(app.mode==="endless"){app.scenarioCandles=[];app.newsList=[];app.currentPrice=1000;app.lastPrice=1000;app.currentFg=ctx.fg_score;app.endlessNextNewsAt=6;app.endlessShockTicks=0;app.endlessShockDrift=0;app.endlessStepDrift=0;app.endlessStepVol=app.bundle.endless.base_volatility / Math.sqrt(STEPS_PER_SEC);app.endlessFg=ctx.fg_score;}else{const sc=getActiveScenario();app.scenarioCandles=sc.candles;app.scenarioSeed32=parseSeedLow32(sc.seed);app.newsList=sc.news;app.currentPrice=sc.start_price;app.lastPrice=sc.start_price;app.currentFg=sc.candles[0]?sc.candles[0].fg:ctx.fg_score;}
document.body.classList.remove("is-danger","is-fever","is-shake");dom.startOverlay.hidden=false;dom.pauseOverlay.hidden=true;dom.resultModal.hidden=true;dom.btnPause.disabled=true;dom.btnRestart.disabled=true;dom.btnCashout.hidden=true;setNewsTicker("LIVE","속보를 읽고 1~4 버튼으로 즉시 포지션을 전환하세요.","");syncModeUi();syncPositionButtons();updateHud();renderCanvas();}
function reserveDailyAttemptOnStart(){if(app.mode!=="daily"||!app.bundle){app.isOfficialDailyRun=false;return;}
const today=app.bundle.market_context.date;const sc=app.bundle.daily;const existing=app.store.daily[today];if(!existing||(existing.seedCode&&existing.seedCode!==sc.seed_code)){app.store.daily[today]={seedCode:sc.seed_code,status:"in_progress",officialRoi:null,officialRank:"",firstRoi:null,firstRank:"",bestRoi:null,bestRank:"",plays:1,completedPlays:0,};app.isOfficialDailyRun=true;saveStore(app.store);}else{if(existing.status==="in_progress"){existing.status="abandoned";existing.officialRank="기권";existing.firstRank="기권";}
existing.plays+=1;app.isOfficialDailyRun=false;saveStore(app.store);}
}
function startRun(opts={}){if(!app.bundle) return;app.sound.unlock();abandonActiveOfficialDailyIfNeeded(true);const hashKey=currentHashForState();const savedGhost=app.ghostCurves[hashKey]||null;resetToIdle();reserveDailyAttemptOnStart();app.activeGhost=savedGhost;if(app.mode==="endless"){const seed=((Date.now()&0xffffffff)^Math.floor(Math.random()*0xffffffff))>>>0;app.endlessRng={s:seed||0x13579bdf};}
app.phase="playing";dom.startOverlay.hidden=true;dom.btnPause.disabled=false;dom.btnRestart.disabled=false;dom.btnCashout.hidden=app.mode!=="endless";app.lastFrameMs=null;app.accumulator=0;app.sound.playSwitch("long1");if(opts.isRematch&&savedGhost){showToast("👻 이전 기록 고스트 라인과 재대결 시작!");}else if(app.mode==="daily"&&app.isOfficialDailyRun){showToast(`🏆 오늘 공식 첫 판 시작 (${app.bundle.daily.seed_code})`);}
const token=app.runToken;renderCanvas();if(app.phase==="playing"&&app.runToken===token){app.rafId=window.requestAnimationFrame(loop);}
}
function togglePause(){if(!app.bundle) return;if(app.phase==="playing"){app.phase="paused";stopLoop();dom.pauseOverlay.hidden=false;renderCanvas();}else if(app.phase==="paused"){app.phase="playing";dom.pauseOverlay.hidden=true;app.lastFrameMs=null;app.rafId=window.requestAnimationFrame(loop);}
}
function commitEquityAndCheckLiquidation(){const rules=getRules();if(!Number.isFinite(app.equity)||app.equity<=rules.liquidation_equity){app.equity=0;app.liquidated=true;app.maxDrawdownPct=100;spawnPopup("💀 강제 청산!","#ff3b5c");triggerShake();recordEquityPoint(0);updateHud();finishRun("liquidated");return true;}
if(app.equity>app.peakEquity) app.peakEquity=app.equity;if(app.peakEquity>0){const dd=((app.peakEquity-app.equity)/ app.peakEquity)*100;if(dd>app.maxDrawdownPct) app.maxDrawdownPct=dd;}
return false;}
function switchPosition(nextPos){if(!app.bundle||!POS_MAP[nextPos]) return;if(app.phase==="idle"){app.pos=nextPos;syncPositionButtons();updateHud();return;}
if(app.phase!=="playing"||app.liquidated||nextPos===app.pos) return;const rules=getRules();if(nextPos!=="cash"){app.equity*=1-rules.trade_fee_bps / 10000;app.nonCashTrades+=1;}
app.pos=nextPos;app.trades+=1;if(commitEquityAndCheckLiquidation()) return;app.sound.playSwitch(nextPos);pushMarker({t:app.elapsed,price:app.currentPrice,pos:nextPos,label:POS_MAP[nextPos].shortLabel,color:POS_MAP[nextPos].color,});spawnPopup(POS_MAP[nextPos].shortLabel,POS_MAP[nextPos].color);syncPositionButtons();updateHud();}
function syncPositionButtons(){document.querySelectorAll(".action-btn").forEach((btn)=>{btn.classList.toggle("is-selected",btn.dataset.pos===app.pos);});}
function spawnPopup(text,color){app.popups.push({text,color,bornAt:app.elapsed,xRatio:0.66+(Math.random()-0.5)*0.14,});if(app.popups.length>10) app.popups.shift();}
function setNewsTicker(tag,text,tone){dom.newsTag.textContent=tag;dom.newsText.textContent=text;dom.newsTicker.className=`news-ticker${tone ? ` is-${tone}` : ""}`;}
function loop(nowMs){if(app.phase!=="playing") return;const token=app.runToken;if(app.lastFrameMs===null){app.lastFrameMs=nowMs;renderCanvas();if(app.phase==="playing"&&app.runToken===token){app.rafId=window.requestAnimationFrame(loop);}
return;}
const rawDt=Math.min(0.25,Math.max(0,(nowMs-app.lastFrameMs)/ 1000));app.lastFrameMs=nowMs;app.accumulator+=rawDt;let steps=0;while(app.accumulator>=FIXED_DT-1e-9&&
steps<MAX_STEPS_PER_FRAME&&
app.phase==="playing"&&
app.runToken===token
){app.accumulator-=FIXED_DT;if(app.accumulator<0) app.accumulator=0;stepFixedTick(nowMs);steps+=1;}
if(app.accumulator>FIXED_DT*MAX_STEPS_PER_FRAME){app.accumulator=0;}
if(app.runToken!==token) return;renderCanvas();if(app.phase==="playing"){app.rafId=window.requestAnimationFrame(loop);}
}
function initEndlessSecond(secIdx){const cfg=app.bundle.endless;const vol=Math.min(cfg.max_volatility,cfg.base_volatility+Math.floor(secIdx / 20)*cfg.vol_step_per_20s
);if(secIdx>=app.endlessNextNewsAt&&cfg.news_pool.length>0){const idx=Math.floor(mulberry32Next(app.endlessRng)*cfg.news_pool.length);const pick=cfg.news_pool[Math.min(cfg.news_pool.length-1,idx)];app.endlessShockTicks=4;app.endlessShockDrift=pick.drift;app.endlessNextNewsAt=secIdx+9+Math.floor(mulberry32Next(app.endlessRng)*6);setNewsTicker(pick.tone==="bull"?"호재 속보":"악재 경보",pick.headline,pick.tone);app.sound.playNews(pick.tone);}
let secDrift=0;if(app.endlessShockTicks>0){secDrift=app.endlessShockDrift;app.endlessShockTicks-=1;}
app.endlessStepDrift=secDrift / STEPS_PER_SEC;app.endlessStepVol=vol / Math.sqrt(STEPS_PER_SEC);app.liveCandle={t:secIdx,o:app.currentPrice,h:app.currentPrice,l:app.currentPrice,c:app.currentPrice,fg:app.endlessFg,};}
function stepFixedTick(nowMs){const rules=getRules();const maxSteps=rules.duration_seconds*STEPS_PER_SEC;const candleIdx=Math.floor(app.simSteps / STEPS_PER_SEC);const subStep=app.simSteps%STEPS_PER_SEC;app.lastPrice=app.currentPrice;let nextPrice=app.currentPrice;if(app.mode==="endless"){if(subStep===0){initEndlessSecond(candleIdx);}
nextPrice=nextCausalPrice(app.endlessRng,app.currentPrice,app.endlessStepDrift,app.endlessStepVol
);const rStep=app.currentPrice>0?(nextPrice-app.currentPrice)/ app.currentPrice:0;app.endlessFg=Math.max(2,Math.min(98,app.endlessFg+rStep*280));app.currentFg=app.endlessFg;app.liveCandle.h=Math.max(app.liveCandle.h,nextPrice);app.liveCandle.l=Math.min(app.liveCandle.l,nextPrice);app.liveCandle.c=nextPrice;app.liveCandle.fg=app.endlessFg;}else{const scCandle=app.scenarioCandles[Math.min(app.scenarioCandles.length-1,candleIdx)];if(subStep===0){for(const n of app.newsList){if(n.t<=candleIdx&&!app.newsFired.has(n.t)){app.newsFired.add(n.t);const tag=
n.tone==="bull"?"🔥 호재 속보":n.tone==="bear"?"⚠️ 악재 경보":"⚡ 변동성 속보";setNewsTicker(tag,n.headline,n.tone);app.sound.playNews(n.tone);}
}
app.candleRng={s:(app.scenarioSeed32^Math.imul(candleIdx>>>0,0x9e3779b1))>>>0,};app.currentPrice=scCandle.o;app.lastPrice=scCandle.o;app.liveCandle={t:candleIdx,o:scCandle.o,h:scCandle.o,l:scCandle.o,c:scCandle.o,fg:scCandle.fg,};}
nextPrice=nextCausalPrice(app.candleRng,app.currentPrice,scCandle.d,scCandle.v);if(subStep===STEPS_PER_SEC-1){nextPrice=scCandle.c;}
app.currentFg=scCandle.fg;app.liveCandle.h=Math.max(app.liveCandle.h,nextPrice);app.liveCandle.l=Math.min(app.liveCandle.l,nextPrice);app.liveCandle.c=nextPrice;}
app.currentPrice=nextPrice;app.simSteps+=1;app.elapsed=app.simSteps*FIXED_DT;if(app.pos!=="cash"){app.activeExposureSeconds+=FIXED_DT;}
const lev=POS_MAP[app.pos].leverage;if(lev!==0&&app.lastPrice>0){const r=Math.max(-0.95,Math.min(3.0,(app.currentPrice-app.lastPrice)/ app.lastPrice));const before=app.equity;const mult=1+lev*r;app.equity=mult<=0?0:app.equity*mult;const diffMan=(app.equity-before)/ 10000;if(Math.abs(diffMan)>=3.2){spawnPopup(`${diffMan > 0 ? "+" : ""}${diffMan.toFixed(1)}만!`,diffMan>0?"#00e676":"#ff3b5c"
);if(diffMan<=-5.5) triggerShake();}
}
if(commitEquityAndCheckLiquidation()) return;if(subStep===STEPS_PER_SEC-1){if(app.liveCandle){pushObservedCandle({...app.liveCandle});app.liveCandle=null;}
const prevEq=app.liveEquityRing[app.liveEquityRing.length-1]??rules.starting_capital;recordEquityPoint(app.equity);const deltaMan=(app.equity-prevEq)/ 10000;if(Math.abs(deltaMan)>=4.0){spawnPopup(`${deltaMan > 0 ? "+" : ""}${deltaMan.toFixed(1)}만`,deltaMan>0?"#00e676":"#ff3b5c"
);}
}
const danger=app.equity<rules.starting_capital*rules.margin_warning_ratio;const fever=app.equity>=rules.starting_capital*rules.fever_ratio;document.body.classList.toggle("is-danger",danger);document.body.classList.toggle("is-fever",fever);if(danger) app.sound.playHeartbeat(nowMs);const nextMilestone=Math.floor(((app.equity-rules.starting_capital)/ rules.starting_capital)*4);if(nextMilestone>app.milestoneLevel&&nextMilestone>=1){app.milestoneLevel=nextMilestone;app.sound.playProfitMilestone();spawnPopup(fever?"🔥 FEVER 돌파!":"💰 수익 돌파!","#ffd166");}
updateHud();if(app.mode!=="endless"&&app.simSteps>=maxSteps){finishRun("completed");}
}
function triggerShake(){document.body.classList.remove("is-shake");void dom.stageWrap.offsetWidth;document.body.classList.add("is-shake");}
function updateHud(){if(!app.bundle) return;const rules=getRules();const ctx=app.bundle.market_context;const roiPct=app.liquidated
?-100
:((app.equity-rules.starting_capital)/ rules.starting_capital)*100;dom.hudEquity.textContent=formatWon(app.equity);dom.hudRoi.textContent=formatRoi(roiPct);dom.hudRoi.className=`roi-badge ${roiPct > 0.05 ? "is-up" : roiPct < -0.05 ? "is-dn" : "is-flat"}`;const pInfo=POS_MAP[app.pos]||{shortLabel:"관망"};dom.hudPos.textContent=pInfo.shortLabel;dom.hudPos.className=`pos-pill is-${app.pos}`;if(app.mode==="endless"){dom.hudTimerLabel.textContent="생존 시간";dom.hudTimer.textContent=`${app.elapsed.toFixed(1)}s`;dom.hudTimer.parentElement.parentElement.classList.remove("is-urgent");}else{const rem=Math.max(0,rules.duration_seconds-app.elapsed);dom.hudTimerLabel.textContent="남은 시간";dom.hudTimer.textContent=`${rem.toFixed(1)}s`;dom.hudTimer.parentElement.parentElement.classList.toggle("is-urgent",rem<=10&&app.phase==="playing"
);}
dom.hudTrades.textContent=`매매 ${app.trades}`;dom.hudFg.textContent=Math.round(app.currentFg).toString();const fg=fgGradeOf(app.currentFg);dom.hudFgGrade.textContent=fg.label;dom.hudFgGrade.className=`fg-pill ${fg.cls}`;dom.hudTemp.textContent=`${ctx.hangang_temp.toFixed(1)}°C`;dom.hudStation.textContent=ctx.hangang_station;const rv=riverVerdict(app.equity,rules.starting_capital,app.liquidated);dom.hudRiverStatus.textContent=rv.label;dom.hudRiverStatus.className=`river-status ${rv.cls}`;dom.riverFill.style.width=`${rv.pct}%`;}
function finishRun(reason){stopLoop();app.phase="ended";dom.btnPause.disabled=true;dom.btnCashout.hidden=true;const rules=getRules();const ctx=app.bundle.market_context;const isEndless=app.mode==="endless";if(app.summaryEquity.length===0||
Math.abs(app.summaryEquity[app.summaryEquity.length-1]-app.equity)>0.01
){recordEquityPoint(app.equity);}
const roiPct=app.liquidated
?-100
:((app.equity-rules.starting_capital)/ rules.starting_capital)*100;const peakRoiPct=((app.peakEquity-rules.starting_capital)/ rules.starting_capital)*100;const minExposureReq=isEndless?Math.min(10,Math.max(3,app.elapsed*0.25)):10;const isCashOnlyIdle=
!app.liquidated&&(app.nonCashTrades===0||app.activeExposureSeconds<minExposureReq);const rank=isCashOnlyIdle
?{tier:"—",min_roi_pct:0,title:"관망 개미 (무매매)",verdict:"최소 10초 이상 포지션에 진입해야 공식 B+ 등급과 기록이 인정됩니다.",color:"#94a3b8",unranked:true,}
:evaluateRank(roiPct,app.liquidated);const rv=riverVerdict(app.equity,rules.starting_capital,app.liquidated);const emojiBar=buildEmojiTimeline(app.summaryEquity,rules.starting_capital);const durationLabel=formatDuration(app.elapsed,isEndless);const rankGapText=computeRankGapText(rank,app.equity,rules.starting_capital);const canonicalHash=currentHashForState();const shareUrl=`https://gongtam.com/game/${canonicalHash}`;app.sound.playFinish(rank.tier,app.liquidated);let dailyNote="";let modeLabel="";let fileSlug="";let seedCode="";let attemptLabel="";let attemptCls="";if(app.mode==="daily"){const today=ctx.date;const sc=app.bundle.daily;modeLabel=sc.title;fileSlug=`daily-${today}`;seedCode=sc.seed_code;let rec=app.store.daily[today];if(!rec){rec={seedCode:sc.seed_code,status:"in_progress",officialRoi:null,officialRank:"",firstRoi:null,firstRank:"",bestRoi:null,bestRank:"",plays:1,completedPlays:0,};app.store.daily[today]=rec;}
if(app.isOfficialDailyRun&&rec.status==="in_progress"){rec.status="completed";rec.officialRoi=roiPct;rec.officialRank=rank.unranked?"무매매":rank.tier;rec.firstRoi=roiPct;rec.firstRank=rec.officialRank;rec.completedPlays+=1;if(!rank.unranked){rec.bestRoi=roiPct;rec.bestRank=rank.tier;}
attemptLabel="공식 첫 판";attemptCls="is-official";dailyNote=`🏆 공식 첫 판 확정: ${rec.officialRank} (${formatRoi(roiPct)}) · ${sc.seed_code}`;}else{rec.completedPlays+=1;if(!rank.unranked&&(rec.bestRoi===null||roiPct>rec.bestRoi)){rec.bestRoi=roiPct;rec.bestRank=rank.tier;}
attemptLabel="연습 재도전";attemptCls=rec.status==="abandoned"?"is-abandoned":"";if(rec.status==="completed"&&rec.officialRoi!==null){const bestStr=rec.bestRoi!==null?` · 최고 ${rec.bestRank} (${formatRoi(rec.bestRoi)})`:"";dailyNote=`연습 · 공식 첫판 ${rec.officialRank} (${formatRoi(rec.officialRoi)})${bestStr}`;}else{const bestStr=rec.bestRoi!==null?` · 연습 최고 ${rec.bestRank} (${formatRoi(rec.bestRoi)})`:"";dailyNote=`연습 · 공식 첫판 기권(중단)${bestStr}`;}
}
app.isOfficialDailyRun=false;if(app.store.streak.lastDate<today){app.store.streak.count=isNextDay(app.store.streak.lastDate,today)
?app.store.streak.count+1
:1;app.store.streak.lastDate=today;}
}else if(app.mode==="scenario"){const sc=getActiveScenario();modeLabel=sc.title;fileSlug=sc.id;seedCode=sc.seed_code||"";const prev=app.store.scenarios[sc.id];if(!rank.unranked){if(!prev){app.store.scenarios[sc.id]={bestRoi:roiPct,bestRank:rank.tier,plays:1};}else{prev.plays+=1;if(roiPct>prev.bestRoi){prev.bestRoi=roiPct;prev.bestRank=rank.tier;}
}
}
}else{const secs=Math.floor(app.elapsed);modeLabel=
reason==="cashout"?`무한 모드 (${durationLabel} 탈출)`:`무한 모드 (${durationLabel} 생존)`;fileSlug=`endless-${secs}s`;app.store.endless.plays+=1;if(!rank.unranked&&(app.store.endless.bestRoi===null||roiPct>app.store.endless.bestRoi)){app.store.endless.bestRoi=roiPct;app.store.endless.bestRank=rank.tier;app.store.endless.bestSeconds=secs;}
}
const existingGhost=app.ghostCurves[canonicalHash];if(!existingGhost||roiPct>=existingGhost.finalRoi){app.ghostCurves[canonicalHash]={points:app.summaryEquity.slice(),finalRoi:roiPct,};}
saveStore(app.store);renderDeck();syncModeUi();const summary={modeLabel,fileSlug,seedCode,attemptLabel,canonicalHash,shareUrl,durationLabel,elapsedSec:app.elapsed,isEndless,dateStr:ctx.date,startingCapital:rules.starting_capital,finalEquity:app.equity,roiPct,peakRoiPct,maxDrawdownPct:app.maxDrawdownPct,trades:app.trades,liquidated:app.liquidated,hangangTemp:ctx.hangang_temp,hangangStation:ctx.hangang_station,riverStatus:rv.label,riverPct:rv.pct,rank,rankGapText,emojiBar,equityHistory:app.summaryEquity.slice(),};app.lastSummary=summary;app.lastCardDataUrl=renderResultCardDataUrl(summary);dom.resModeTag.textContent=seedCode?`${modeLabel} · ${seedCode}`:modeLabel;if(attemptLabel){dom.resAttemptTag.textContent=attemptLabel;dom.resAttemptTag.className=`res-attempt-tag ${attemptCls}`;dom.resAttemptTag.hidden=false;}else{dom.resAttemptTag.hidden=true;}
dom.resTierBadge.textContent=rank.tier;dom.resTierBadge.style.borderColor=rank.color;dom.resTierBadge.style.color=rank.color;dom.resRankTitle.textContent=rank.title;dom.resVerdict.textContent=app.liquidated
?"강제 청산으로 모든 시드를 잃었습니다. 레버리지는 양날의 검입니다."
:rank.verdict;dom.resRankGap.textContent=rankGapText;dom.resRankGap.className=`res-rank-gap${rank.tier === "S+" ? " is-top" : ""}`;dom.resRankGap.hidden=false;dom.resEquity.textContent=formatWon(app.equity);dom.resRoi.textContent=formatRoi(roiPct);dom.resRoi.className=`res-big-roi ${roiPct >= 0 && !app.liquidated ? "is-up" : "is-dn"}`;dom.resPeak.textContent=formatRoi(peakRoiPct);dom.resMdd.textContent=`-${Math.abs(app.maxDrawdownPct).toFixed(1)}%`;dom.resTrades.textContent=`${app.trades}회`;dom.resRiver.textContent=rv.label;dom.resTimelineCaption.textContent=`${durationLabel} 생존 타임라인`;dom.resEmojiBar.textContent=emojiBar;if(dailyNote){dom.resDailyNote.textContent=dailyNote;dom.resDailyNote.hidden=false;}else{dom.resDailyNote.hidden=true;}
if(app.lastCardDataUrl){dom.resCardImg.src=app.lastCardDataUrl;}
dom.resultModal.hidden=false;}
function renderCanvas(){const canvas=dom.canvas;const rect=canvas.getBoundingClientRect();if(rect.width<10||rect.height<10) return;const dpr=Math.min(3,window.devicePixelRatio||1);const w=Math.floor(rect.width);const h=Math.floor(rect.height);const targetW=Math.round(w*dpr);const targetH=Math.round(h*dpr);if(canvas.width!==targetW||canvas.height!==targetH){canvas.width=targetW;canvas.height=targetH;}
const ctx=canvas.getContext("2d");if(!ctx) return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const padL=12;const padR=54;const padT=18;const padB=26;const plotW=Math.max(40,w-padL-padR);const plotH=Math.max(40,h-padT-padB);const windowSize=36;let visible=[];let displayPrice=app.currentPrice;if(app.phase==="idle"||!app.bundle){visible=IDLE_PREVIEW_CANDLES;displayPrice=visible[visible.length-1].c;}else{const allObs=app.liveCandle
?[...app.observedCandles,app.liveCandle]
:app.observedCandles.slice();visible=allObs.slice(-windowSize);if(visible.length===0){visible=[{t:0,o:app.currentPrice,h:app.currentPrice,l:app.currentPrice,c:app.currentPrice}];}
}
const startTick=visible[0].t;const endTick=visible[visible.length-1].t;let minP=Infinity;let maxP=-Infinity;for(const c of visible){if(c.l<minP) minP=c.l;if(c.h>maxP) maxP=c.h;}
if(!Number.isFinite(minP)||!Number.isFinite(maxP)){minP=950;maxP=1050;}
const padPrice=Math.max(12,(maxP-minP)*0.14);minP-=padPrice;maxP+=padPrice;const spanP=Math.max(1,maxP-minP);const priceToY=(p)=>padT+plotH-((p-minP)/ spanP)*plotH;const slotStep=plotW / windowSize;const tickToX=(t)=>padL+(t-startTick+0.5)*slotStep;const liveY=priceToY(displayPrice);ctx.font='600 10.5px "SF Mono", Menlo, monospace';ctx.textAlign="left";for(let g=0;g<=4;g+=1){const y=padT+(plotH*g)/ 4;ctx.strokeStyle="rgba(148,163,184,0.1)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(padL+plotW,y);ctx.stroke();if(Math.abs(y-liveY)>=16){const pVal=maxP-(spanP*g)/ 4;ctx.fillStyle="#64748b";ctx.fillText(pVal.toFixed(0),padL+plotW+6,y+3.5);}
}
if(1000>=minP&&1000<=maxP){const y1000=priceToY(1000);ctx.save();ctx.setLineDash([4,4]);ctx.strokeStyle="rgba(148,163,184,0.28)";ctx.beginPath();ctx.moveTo(padL,y1000);ctx.lineTo(padL+plotW,y1000);ctx.stroke();ctx.restore();}
if(app.bundle&&app.phase!=="idle"&&app.liveEquityRing.length>0){const rules=getRules();const eqPts=app.liveEquityRing.slice(-windowSize);if(app.liveCandle){eqPts.push(app.equity);if(eqPts.length>windowSize) eqPts.shift();}
const ghostPtsAll=
app.activeGhost&&Array.isArray(app.activeGhost.points)?app.activeGhost.points:null;let ghostSlice=null;if(ghostPtsAll&&ghostPtsAll.length>1){const gStart=Math.max(0,Math.min(startTick,ghostPtsAll.length-1));const gEnd=Math.min(ghostPtsAll.length,gStart+windowSize);if(gEnd-gStart>1){ghostSlice=ghostPtsAll.slice(gStart,gEnd);}
}
const scaleValues=ghostSlice?eqPts.concat(ghostSlice):eqPts;const eqMin=Math.min(...scaleValues,rules.starting_capital*0.9);const eqMax=Math.max(...scaleValues,rules.starting_capital*1.1);const eqSpan=Math.max(1,eqMax-eqMin);const bandTop=padT+plotH*0.64;const bandH=plotH*0.34;if(ghostSlice&&ghostSlice.length>1){ctx.save();ctx.setLineDash([5,4]);ctx.strokeStyle="rgba(148, 163, 184, 0.62)";ctx.lineWidth=1.8;ctx.beginPath();ghostSlice.forEach((v,i)=>{const x=padL+(i+0.5)*slotStep;const y=bandTop+bandH-((v-eqMin)/ eqSpan)*bandH;if(i===0) ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();ctx.restore();const gLabel="--- 이전 기록";ctx.font='700 10.5px "SF Mono", "Apple SD Gothic Neo", sans-serif';const gw=ctx.measureText(gLabel).width+14;const gx=padL+plotW-gw-6;const gy=padT+4;ctx.fillStyle="rgba(11,15,23,0.82)";ctx.fillRect(gx,gy,gw,18);ctx.strokeStyle="rgba(148,163,184,0.35)";ctx.lineWidth=1;ctx.strokeRect(gx,gy,gw,18);ctx.fillStyle="rgba(203, 213, 225, 0.9)";ctx.fillText(gLabel,gx+7,gy+12.5);}
if(eqPts.length>1){const eqUp=app.equity>=rules.starting_capital;const eqColor=
app.equity>=rules.starting_capital*rules.fever_ratio
?"#ffd166"
:eqUp
?"#00e676"
:"#ff3b5c";ctx.beginPath();eqPts.forEach((v,i)=>{const x=padL+(i+0.5)*slotStep;const y=bandTop+bandH-((v-eqMin)/ eqSpan)*bandH;if(i===0) ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.strokeStyle=`${eqColor}bb`;ctx.lineWidth=2.4;ctx.stroke();}
}
const bodyW=Math.max(4,Math.min(14,slotStep*0.64));visible.forEach((c,idx)=>{const x=tickToX(c.t);const yO=priceToY(c.o);const yC=priceToY(c.c);const yH=priceToY(c.h);const yL=priceToY(c.l);const isBull=c.c>=c.o;const color=isBull?"#00e676":"#ff3b5c";ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,yH);ctx.lineTo(x,yL);ctx.stroke();const top=Math.min(yO,yC);const bh=Math.max(2.5,Math.abs(yC-yO));ctx.fillStyle=color;ctx.fillRect(x-bodyW / 2,top,bodyW,bh);if(idx===visible.length-1&&app.phase==="playing"){ctx.beginPath();ctx.arc(x,yC,4.5,0,Math.PI*2);ctx.fillStyle="#ffffff";ctx.fill();ctx.beginPath();ctx.arc(x,yC,9,0,Math.PI*2);ctx.fillStyle=isBull?"rgba(0,230,118,0.28)":"rgba(255,59,92,0.28)";ctx.fill();}
});const posColor=(POS_MAP[app.pos]&&POS_MAP[app.pos].color)||"#94a3b8";ctx.save();ctx.setLineDash([3,3]);ctx.strokeStyle=`${posColor}88`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(padL,liveY);ctx.lineTo(padL+plotW,liveY);ctx.stroke();ctx.restore();ctx.fillStyle=posColor;ctx.fillRect(padL+plotW+2,liveY-9,48,18);ctx.fillStyle="#080c14";ctx.font='800 10.5px "SF Mono", Menlo, monospace';ctx.fillText(displayPrice.toFixed(0),padL+plotW+6,liveY+3.5);if(app.phase!=="idle"){ctx.font='800 10px "Apple SD Gothic Neo", sans-serif';ctx.textAlign="center";for(const m of app.markers){if(m.t<startTick||m.t>endTick+1) continue;const x=padL+(m.t-startTick+0.5)*slotStep;const y=Math.max(padT+22,Math.min(padT+plotH-12,priceToY(m.price)));ctx.fillStyle=m.color;ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x+5,y);ctx.lineTo(x,y+5);ctx.lineTo(x-5,y);ctx.closePath();ctx.fill();const tw=ctx.measureText(m.label).width+8;ctx.fillStyle="rgba(11,15,23,0.88)";ctx.fillRect(x-tw / 2,y-22,tw,14);ctx.strokeStyle=`${m.color}aa`;ctx.lineWidth=1;ctx.strokeRect(x-tw / 2,y-22,tw,14);ctx.fillStyle=m.color;ctx.fillText(m.label,x,y-11.5);}
ctx.textAlign="left";}
const activePopups=[];ctx.font='900 15px "SF Mono", "Apple SD Gothic Neo", sans-serif';ctx.textAlign="center";for(const p of app.popups){const age=app.elapsed-p.bornAt;if(age<0||age>1.15) continue;activePopups.push(p);const alpha=Math.max(0,1-age / 1.15);const px=padL+plotW*p.xRatio;const py=padT+plotH*0.42-age*46;ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle="#080c14";ctx.fillText(p.text,px+1,py+1);ctx.fillStyle=p.color;ctx.fillText(p.text,px,py);ctx.restore();}
app.popups=activePopups;if(app.bundle&&app.mode!=="endless"&&app.phase!=="idle"){const pct=Math.min(1,app.elapsed / getRules().duration_seconds);ctx.fillStyle="rgba(148,163,184,0.16)";ctx.fillRect(padL,h-10,plotW,4);ctx.fillStyle=pct>0.83?"#ff3b5c":"#00e676";ctx.fillRect(padL,h-10,plotW*pct,4);}
ctx.restore();}
function bindEvents(){if(app.eventsBound) return;app.eventsBound=true;document.querySelectorAll(".mode-tab").forEach((btn)=>{btn.addEventListener("click",()=>{if(!app.bundle) return;const m=btn.dataset.mode;if(m==="daily") applyHash("#daily",true);else if(m==="endless") applyHash("#endless",true);else{const id=app.activeScenarioId||app.bundle.historical[0].id;applyHash(`#scenario/${id}`,true);}
});});document.querySelectorAll(".action-btn").forEach((btn)=>{btn.addEventListener("click",()=>switchPosition(btn.dataset.pos));});dom.btnStart.addEventListener("click",()=>startRun({isRematch:false}));dom.btnRetryLoad.addEventListener("click",()=>loadBundleAndInit());dom.btnResume.addEventListener("click",togglePause);dom.btnPause.addEventListener("click",togglePause);dom.btnRestart.addEventListener("click",()=>startRun({isRematch:false}));dom.btnRestartPaused.addEventListener("click",()=>startRun({isRematch:false}));dom.btnPlayAgain.addEventListener("click",()=>startRun({isRematch:true}));dom.btnCashout.addEventListener("click",()=>{if(app.bundle&&app.mode==="endless"&&app.phase==="playing"){finishRun("cashout");}
});dom.btnCloseModal.addEventListener("click",()=>{dom.resultModal.hidden=true;resetToIdle();});dom.btnMute.addEventListener("click",()=>{app.store.muted=!app.store.muted;app.sound.setMuted(app.store.muted);saveStore(app.store);syncMuteBtn();});dom.btnDownloadCard.addEventListener("click",()=>{if(!app.lastCardDataUrl||!app.lastSummary) return;triggerPngDownload(app.lastCardDataUrl,`ant-survival-${app.lastSummary.fileSlug}-${app.lastSummary.rank.tier}.png`
);showToast("결과 카드 PNG(1080×1350)를 저장했습니다!");});dom.btnCopyShare.addEventListener("click",async()=>{if(!app.lastSummary) return;const text=buildShareText(app.lastSummary);try{if(navigator.share){await navigator.share({title:"개미 생존 60초",text,url:app.lastSummary.shareUrl,});showToast("공유를 완료했습니다!");return;}
}catch{}
try{await navigator.clipboard.writeText(text);showToast("생존 기록을 클립보드에 복사했습니다!");}catch{showToast("복사 권한이 없어 텍스트를 선택해 주세요.");}
});window.addEventListener("keydown",(e)=>{if(!app.bundle) return;if(e.target&&(e.target.tagName==="INPUT"||e.target.tagName==="TEXTAREA")) return;if(e.key==="1") switchPosition("cash");else if(e.key==="2") switchPosition("long1");else if(e.key==="3") switchPosition("long3");else if(e.key==="4") switchPosition("short1");else if(e.code==="Space"){e.preventDefault();if(app.phase==="idle") startRun({isRematch:false});else if(app.phase==="ended") startRun({isRematch:true});else togglePause();}else if(e.key==="Escape"&&!dom.resultModal.hidden){dom.resultModal.hidden=true;resetToIdle();}
});window.addEventListener("hashchange",()=>{if(app.bundle) applyHash(window.location.hash,false);});window.addEventListener("resize",()=>{renderCanvas();});document.addEventListener("visibilitychange",()=>{if(document.hidden&&app.phase==="playing"){togglePause();}
});}
function syncMuteBtn(){dom.btnMute.textContent=app.store.muted?"🔇":"🔊";dom.btnMute.setAttribute("aria-pressed",app.store.muted?"true":"false");}
function normalizeScenarioCandles(sc){if(!sc||!Array.isArray(sc.candles)) return;sc.candles=sc.candles.map((c,idx)=>{if(Array.isArray(c)){return{t:idx,o:safeFinite(c[0],1000),h:safeFinite(c[1],1000),l:safeFinite(c[2],1000),c:safeFinite(c[3],1000),fg:safeFinite(c[4],50),d:safeFinite(c[5],0),v:safeFinite(c[6],0.003),};}
return c;});}
function showLoadErrorState(msg){dom.startOverlay.hidden=false;if(dom.startOverlayCard) dom.startOverlayCard.classList.add("is-error");dom.overlayKicker.textContent="DATA LOAD ERROR";dom.overlayTitle.textContent="시나리오 데이터를 불러오지 못했습니다";dom.overlayDesc.textContent=msg||"네트워크 상태를 확인한 뒤 다시 불러와 주세요.";setOverlayMetaItems([["상태","오프라인 / 응답 오류"]]);dom.btnStart.hidden=true;dom.btnStart.disabled=true;dom.btnRetryLoad.hidden=false;dom.btnRetryLoad.disabled=false;renderCanvas();}
async function loadBundleAndInit(){if(dom.startOverlayCard) dom.startOverlayCard.classList.remove("is-error");dom.overlayKicker.textContent="LOADING";dom.overlayTitle.textContent="차트 데이터 불러오는 중...";dom.overlayDesc.textContent="오늘의 공포·탐욕 파동을 준비하고 있습니다.";dom.btnStart.hidden=false;dom.btnStart.disabled=true;dom.btnRetryLoad.hidden=true;renderCanvas();try{const res=await fetch("./scenarios.json",{cache:"no-cache"});if(!res.ok) throw new Error(`서버 응답 오류 (HTTP ${res.status})`);const data=await res.json();if(!data||
!data.rules||
!Array.isArray(data.ranks)||
!data.daily||
!Array.isArray(data.historical)||
!data.endless
){throw new Error("시나리오 데이터 형식이 올바르지 않습니다.");}
normalizeScenarioCandles(data.daily);data.historical.forEach(normalizeScenarioCandles);app.bundle=data;}catch(err){app.bundle=null;showLoadErrorState(err instanceof Error?err.message:"잠시 후 다시 시도해 주세요.");return;}
dom.btnStart.hidden=false;dom.btnStart.disabled=false;dom.btnRetryLoad.hidden=true;reconcileAbandonedDailyOnBoot();const ctx=app.bundle.market_context;hydrateActionsFromSsot(app.bundle.rules.actions||[]);dom.marketRef.textContent=`기준 ${ctx.date} · 공탐 ${Math.round(ctx.fg_score)}점(${ctx.fg_grade}) · 한강 ${ctx.hangang_temp.toFixed(1)}°C`;renderDeck();const initialHash=window.location.hash||app.store.lastHash||"#daily";applyHash(initialHash,true);}
function boot(){app.sound=new SoundEngine(app.store.muted);syncMuteBtn();bindEvents();loadBundleAndInit();}
boot();