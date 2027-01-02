import{SoundEngine}from "./audio.js?v=17337985e0cfe10b";import{buildEndlessAttemptLabel,buildPerformanceSegments,buildShareText,formatSignedWon,formatWon,renderResultCardDataUrl,triggerPngDownload,}from "./card.js?v=17337985e0cfe10b";const STORAGE_KEY="ant_survival_v1";const STEPS_PER_SEC=20;const FIXED_DT=1 / STEPS_PER_SEC;const MAX_STEPS_PER_FRAME=6;const MAX_CANDLES_RING=240;const MAX_EQUITY_RING=240;const MAX_SUMMARY_EQUITY=240;const MAX_MARKERS_RING=120;const PALETTES={kr:{up:"#f04452",upSoft:"rgba(240, 68, 82, 0.30)",dn:"#3182f6",dnSoft:"rgba(49, 130, 246, 0.30)",label:"빨강/파랑",},us:{up:"#00c076",upSoft:"rgba(0, 192, 118, 0.30)",dn:"#f04452",dnSoft:"rgba(240, 68, 82, 0.30)",label:"초록/빨강",},};const POS_MAP={};const hasDocument=typeof document!=="undefined";const $=(id)=>hasDocument?document.getElementById(id):null;function safeFinite(v,fallback=0){return typeof v==="number"&&Number.isFinite(v)?v:fallback;}
function formatRoi(v){const raw=safeFinite(v,0);const n=Math.abs(raw)<0.05?0:raw;return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;}
function formatAlpha(v){const raw=safeFinite(v,0);const n=Math.abs(raw)<0.05?0:raw;return `${n > 0 ? "+" : ""}${n.toFixed(1)}%p`;}
function formatMdd(v){const raw=Math.abs(safeFinite(v,0));return raw<0.05?"0.0%":`-${raw.toFixed(1)}%`;}
function formatDuration(sec,isEndless){if(!isEndless) return `${getRules().duration_seconds}일`;const s=Math.max(0,safeFinite(sec,0));if(s<60) return `${s.toFixed(1)}초`;const mins=Math.floor(s / 60);const rem=Math.floor(s%60);return `${mins}분 ${rem}초`;}
function formatIsoToDot(dateStr){if(typeof dateStr!=="string"||dateStr.length<10) return "";return dateStr.slice(0,10).replace(/-/g,".");}
function activePalette(){return PALETTES[app.store.colorScheme==="us"?"us":"kr"];}
function posAccentColor(posId){const pal=activePalette();if(posId==="long1") return pal.up;if(posId==="long3") return "#f59e0b";if(posId==="short1") return pal.dn;return "#848e9c";}
function mulberry32Next(sObj){sObj.s=(sObj.s+0x6d2b79f5)>>>0;let t=sObj.s;t=Math.imul(t^(t>>>15),t|1)>>>0;const inner=Math.imul(t^(t>>>7),t|61)>>>0;t=(t^((t+inner)>>>0))>>>0;return((t^(t>>>14))>>>0)/ 4294967296;}
function nextCausalPrice(rngObj,currPrice,stepDrift,stepVol){const u1=mulberry32Next(rngObj);const u2=mulberry32Next(rngObj);const u3=mulberry32Next(rngObj);const u4=mulberry32Next(rngObj);const z=(u1+u2+u3+u4-2.0)*1.7320508;const stepRet=Math.max(-0.028,Math.min(0.028,stepDrift+z*stepVol));return Math.max(40,currPrice*(1+stepRet));}
function buildIdlePreviewCandles(){const rng={s:0xcafebabe>>>0};const out=[];let p=1000;for(let t=0;t<32;t+=1){const o=p;let h=o;let l=o;const waveDrift=Math.sin(t*0.42)*0.0005;for(let s=0;s<12;s+=1){p=nextCausalPrice(rng,p,waveDrift,0.003);if(p>h) h=p;if(p<l) l=p;}
const vol=Math.round(80+Math.abs(p-o)*4+(t%5)*18);out.push({t,o,h,l,c:p,fg:50,vix:18.5,volume:vol,date:""});}
return out;}
const IDLE_PREVIEW_CANDLES=buildIdlePreviewCandles();function parseSeedLow32(seedHex){if(typeof seedHex!=="string"||seedHex.length===0) return 0x12345678;const tail=seedHex.slice(-8);const parsed=Number.parseInt(tail,16);return Number.isFinite(parsed)?parsed>>>0:0x12345678;}
function hydrateActionsFromSsot(actions){for(const a of actions){if(!a||typeof a.id!=="string") continue;POS_MAP[a.id]={id:a.id,key:String(a.key??""),label:String(a.label??a.id),shortLabel:String(a.short_label??a.label??a.id),badge:String(a.badge??a.id.toUpperCase()),leverage:safeFinite(a.leverage,0),desc:String(a.desc??""),};const btn=$(`btn-pos-${a.id}`);if(btn){const b=btn.querySelector(".action-badge");const k=btn.querySelector(".action-key");const m=btn.querySelector(".action-main");const s=btn.querySelector(".action-sub");if(b) b.textContent=POS_MAP[a.id].badge;if(k) k.textContent=POS_MAP[a.id].key;if(m) m.textContent=POS_MAP[a.id].label;if(s) s.textContent=POS_MAP[a.id].desc;}
}
}
function setOverlayMetaItems(items){dom.overlayMeta.textContent="";for(const[label,strongVal] of items){const span=document.createElement("span");span.appendChild(document.createTextNode(`${label} `));const st=document.createElement("strong");st.textContent=strongVal;span.appendChild(st);dom.overlayMeta.appendChild(span);}
}
function fgGradeOf(score){if(score<20) return{label:"극단공포",cls:"is-fear"};if(score<40) return{label:"공포",cls:"is-fear"};if(score<60) return{label:"중립",cls:""};if(score<80) return{label:"탐욕",cls:"is-greed"};return{label:"극단탐욕",cls:"is-greed"};}
function riverVerdict(equity,startingCap,liquidated){if(liquidated||equity<=startingCap*0.45){return{label:"입수 경보",cls:"is-alert",pct:96};}
if(equity<startingCap*0.72){return{label:"발목 입수",cls:"is-alert",pct:74};}
if(equity<startingCap*0.94){return{label:"서늘함",cls:"is-warn",pct:46};}
if(equity>=startingCap*1.35){return{label:"안정권",cls:"",pct:10};}
return{label:"여유",cls:"",pct:22};}
function defaultStore(){return{v:1,muted:false,colorScheme:"kr",daily:{},streak:{count:0,lastDate:""},scenarios:{},endless:{bestRoi:null,bestSeconds:0,bestRank:"",plays:0},lastHash:"#daily",};}
function finiteOrNull(v){return typeof v==="number"&&Number.isFinite(v)?v:null;}
function isRealDate(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;const ms=Date.parse(`${s}T00:00:00Z`);return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===s;}
function loadStore(){try{return parseStore(window.localStorage.getItem(STORAGE_KEY));}catch{return defaultStore();}
}
export function parseStore(raw){const base=defaultStore();try{if(!raw) return base;const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=="object") return base;base.muted=Boolean(parsed.muted);base.colorScheme=parsed.colorScheme==="us"?"us":"kr";if(typeof parsed.lastHash==="string"&&parsed.lastHash.startsWith("#")){base.lastHash=parsed.lastHash.slice(0,64);}
if(parsed.streak&&typeof parsed.streak==="object"){const{count,lastDate}=parsed.streak;if(Number.isInteger(count)&&count>=0&&count<10000&&isRealDate(lastDate)){base.streak={count,lastDate};}
}
if(parsed.daily&&typeof parsed.daily==="object"){for(const[k,v] of Object.entries(parsed.daily)){if(!isRealDate(k)||!v||typeof v!=="object") continue;const officialRoi=finiteOrNull(v.officialRoi!==undefined?v.officialRoi:v.firstRoi);const validStatus=
v.status==="in_progress"||v.status==="abandoned"
?v.status
:officialRoi!==null
?"completed"
:"abandoned";const officialRank=
typeof v.officialRank==="string"
?v.officialRank.slice(0,8)
:typeof v.firstRank==="string"
?v.firstRank.slice(0,8)
:"";base.daily[k]={seedCode:typeof v.seedCode==="string"?v.seedCode.slice(0,20):"",status:validStatus,officialRoi,officialRank,firstRoi:officialRoi,firstRank:officialRank,bestRoi:finiteOrNull(v.bestRoi),bestRank:typeof v.bestRank==="string"?v.bestRank.slice(0,8):"",plays:Number.isInteger(v.plays)&&v.plays>0?v.plays:1,completedPlays:
Number.isInteger(v.completedPlays)&&v.completedPlays>=0?v.completedPlays:0,};}
const dailyDates=Object.keys(base.daily).sort();if(dailyDates.length>400){for(let i=0;i<dailyDates.length-400;i+=1){delete base.daily[dailyDates[i]];}
}
}
if(parsed.scenarios&&typeof parsed.scenarios==="object"){for(const[k,v] of Object.entries(parsed.scenarios)){if(/^[a-z0-9_-]{2,40}$/.test(k)&&v&&typeof v==="object"){const bestRoi=finiteOrNull(v.bestRoi);if(bestRoi!==null){base.scenarios[k]={bestRoi,bestRank:typeof v.bestRank==="string"?v.bestRank.slice(0,4):"B",plays:Number.isInteger(v.plays)&&v.plays>0?v.plays:1,};}
}
}
}
if(parsed.endless&&typeof parsed.endless==="object"){const{bestRoi,bestSeconds,bestRank,plays}=parsed.endless;base.endless={bestRoi:finiteOrNull(bestRoi),bestSeconds:Math.max(0,Math.floor(finiteOrNull(bestSeconds)??0)),bestRank:typeof bestRank==="string"?bestRank.slice(0,4):"",plays:Number.isInteger(plays)&&plays>=0?plays:0,};}
}catch{return defaultStore();}
return base;}
function saveStore(store){try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify(store));return true;}catch(err){const isQuota=
err&&(err.name==="QuotaExceededError"||err.code===22||err.code===1014);showToast(isQuota
?"저장 공간 부족으로 기록을 저장하지 못했습니다."
:"브라우저 저장소 제한으로 기록을 저장하지 못했습니다."
);return false;}
}
function isNextDay(prevDate,currDate){if(!isRealDate(prevDate)||!isRealDate(currDate)) return false;const p=Date.parse(`${prevDate}T00:00:00Z`);const c=Date.parse(`${currDate}T00:00:00Z`);return Math.round((c-p)/ 86400000)===1;}
export function activeStreak(streak,today){if(!streak||!isRealDate(streak.lastDate)||!isRealDate(today)) return 0;return streak.lastDate>=today||isNextDay(streak.lastDate,today)?streak.count:0;}
const BUNDLE_RECHECK_MS=5*60*1000;export function kstDay(ms){return Number.isFinite(ms)?new Date(ms+9*3600000).toISOString().slice(0,10):"";}
export async function refreshStaleBundle(state,{load,adopt,nowMs,hidden=false}){const loadedDay=state.bundle?.market_context?.date;if(!loadedDay||hidden||state.phase!=="idle"||state.refreshing) return false;if(kstDay(nowMs)<=loadedDay) return false;if(Math.abs(nowMs-state.lastRefreshMs)<BUNDLE_RECHECK_MS) return false;state.refreshing=true;state.lastRefreshMs=nowMs;try{const next=await load();if(state.phase!=="idle"||next.market_context.date<=loadedDay) return false;adopt(next);return true;}catch{state.lastRefreshMs=-Infinity;return false;}finally{state.refreshing=false;}
}
export function spaceBelongsToControl(phase,target){if(phase==="playing") return false;try{return Boolean(target.closest("button, a[href], summary"))&&target.matches(":focus-visible");}catch{return false;}
}
const app={bundle:null,store:loadStore(),sound:null,eventsBound:false,mode:"daily",activeScenarioId:null,phase:"idle",refreshing:false,lastRefreshMs:-Infinity,rafId:0,runToken:0,lastFrameMs:null,accumulator:0,simSteps:0,elapsed:0,scenarioCandles:[],scenarioSeed32:0,newsList:[],newsFired:new Set(),observedCandles:[],liveCandle:null,candleRng:null,currentPrice:1000,lastPrice:1000,entryPrice:null,entryEquity:null,currentFg:50,currentVix:20,currentDate:"",vixPeakObserved:20,equity:1000000,peakEquity:1000000,maxDrawdownPct:0,pos:"cash",trades:0,nonCashTrades:0,activeExposureSeconds:0,liquidated:false,milestoneLevel:0,isOfficialDailyRun:false,liveEquityRing:[],summaryEquity:[],markers:[],buyPos:"long1",ledger:null,profile:null,marginTimers:{},marginLevel:"",smsTimer:0,ghostCurves:{},activeGhost:null,lastSummary:null,lastCardDataUrl:"",toastTimer:0,endlessRng:null,endlessNextNewsAt:6,endlessShockTicks:0,endlessShockDrift:0,endlessStepDrift:0,endlessStepVol:0.004,endlessFg:50,};const dom={canvas:$("game-canvas"),stageWrap:$("stage-wrap"),startOverlay:$("start-overlay"),startOverlayCard:$("start-overlay")?.querySelector(".overlay-card"),pauseOverlay:$("pause-overlay"),overlayKicker:$("overlay-kicker"),overlayTitle:$("overlay-title"),overlayDesc:$("overlay-desc"),overlayMeta:$("overlay-meta"),scenarioStrip:$("scenario-strip"),btnColorScheme:$("btn-color-scheme"),colorSchemeLabel:$("color-scheme-label"),streakText:$("streak-text"),btnMute:$("btn-mute"),hudEquity:$("hud-equity"),hudRoi:$("hud-roi"),hudPos:$("hud-pos"),hudTimerLabel:$("hud-timer-label"),hudTimer:$("hud-timer"),hudTrades:$("hud-trades"),hudDayProgress:$("hud-day-progress"),hudVix:$("hud-vix"),hudFg:$("hud-fg"),hudFgGrade:$("hud-fg-grade"),hudTemp:$("hud-temp"),hudStation:$("hud-station"),hudDd:$("hud-dd"),hudRiverStatus:$("hud-river-status"),riverFill:$("river-fill"),newsTicker:$("news-ticker"),newsTag:$("news-tag"),newsText:$("news-text"),chartSym:$("chart-sym"),chartDate:$("chart-date"),indMa5:$("ind-ma5"),indMa20:$("ind-ma20"),indEntry:$("ind-entry"),indEntryVal:$("ind-entry-val"),fillLog:$("fill-log"),sms:$("margin-toast"),marginMeter:$("margin-meter"),marginLabel:$("margin-label"),marginFill:$("margin-fill"),marginVal:$("margin-val"),btnStart:$("btn-start"),btnRetryLoad:$("btn-retry-load"),btnResume:$("btn-resume"),btnRestartPaused:$("btn-restart-paused"),btnPause:$("btn-pause"),btnCashout:$("btn-cashout"),btnRestart:$("btn-restart"),marketRef:$("market-ref"),recordList:$("record-list"),rankTable:$("rank-table"),rankSeedCaption:$("rank-seed-caption"),dailyRecordBadge:$("daily-record-badge"),resultModal:$("result-modal"),resModeTag:$("res-mode-tag"),resAttemptTag:$("res-attempt-tag"),resRevealBanner:$("res-reveal-banner"),resRevealKicker:$("res-reveal-kicker"),resRevealText:$("res-reveal-text"),resTierBadge:$("res-tier-badge"),resRankTitle:$("res-rank-title"),resVerdict:$("res-verdict"),resRankGap:$("res-rank-gap"),resEquity:$("res-equity"),resPnlWon:$("res-pnl-won"),resRoi:$("res-roi"),resAlphaBox:$("res-alpha-box"),resAlphaBmLabel:$("res-alpha-bm-label"),resAlphaBh:$("res-alpha-bh"),resAlphaDiff:$("res-alpha-diff"),resPeak:$("res-peak"),resMdd:$("res-mdd"),resTrades:$("res-trades"),resVix:$("res-vix"),resRiver:$("res-river"),resTimelineCaption:$("res-timeline-caption"),resSegmentBar:$("res-segment-bar"),resDailyNote:$("res-daily-note"),resCardImg:$("res-card-img"),btnCloseModal:$("btn-close-modal"),btnDownloadCard:$("btn-download-card"),btnCopyShare:$("btn-copy-share"),shareFallbackText:$("share-fallback-text"),btnPlayAgain:$("btn-play-again"),toast:$("toast"),};export function hideSharePreview(previewEl){if(previewEl) previewEl.hidden=true;}
export function syncSharePreview(previewEl,summary){if(!previewEl) return;hideSharePreview(previewEl);previewEl.value=summary?.rank?buildShareText(summary):"";}
export async function runShareFlow({summary,previewEl,share,writeText,notify,isCurrent=()=>true,}={}){if(!summary?.rank||!isCurrent()) return;hideSharePreview(previewEl);const text=buildShareText(summary);if(share){try{await share({title:"개미 생존 60초",text});if(isCurrent()) notify?.("공유를 완료했습니다.");return;}catch(err){if(err?.name==="AbortError"||!isCurrent()) return;}
}
if(writeText){try{await writeText(text);if(isCurrent()) notify?.("매매 기록을 클립보드에 복사했습니다.");return;}catch{}
}
if(!isCurrent()||!previewEl) return;previewEl.value=text;previewEl.hidden=false;try{previewEl.focus();}catch{}
try{previewEl.select();}catch{}
try{previewEl.setSelectionRange(0,text.length);}catch{}
notify?.("자동 복사에 실패했습니다. 매매 기록을 직접 선택해 주세요.");}
function showToast(msg){if(!dom.toast) return;dom.toast.textContent=msg;dom.toast.hidden=false;window.clearTimeout(app.toastTimer);app.toastTimer=window.setTimeout(()=>{dom.toast.hidden=true;},2600);}
function applyColorScheme(){const scheme=app.store.colorScheme==="us"?"us":"kr";document.documentElement.setAttribute("data-color-scheme",scheme);if(dom.colorSchemeLabel){dom.colorSchemeLabel.textContent=PALETTES[scheme].label;}
if(app.lastSummary&&!dom.resultModal.hidden){app.lastSummary.colorScheme=scheme;app.lastCardDataUrl=renderResultCardDataUrl(app.lastSummary);if(app.lastCardDataUrl) dom.resCardImg.src=app.lastCardDataUrl;}
renderCanvas();}
function stopLoop(){if(app.rafId){window.cancelAnimationFrame(app.rafId);app.rafId=0;}
app.runToken+=1;}
function getRules(){return app.bundle?app.bundle.rules:null;}
function evaluateRank(roiPct,liquidated){const ranks=app.bundle.ranks;if(liquidated||!Number.isFinite(roiPct)){return ranks[ranks.length-1];}
for(const r of ranks){if(roiPct>=r.min_roi_pct) return r;}
return ranks[ranks.length-1];}
function computeRankGapText(rank,equity,startingCapital){if(rank.unranked){return "포지션 10초 이상 진입 시 공식 등급(B+) 및 기록이 인정됩니다.";}
const ranks=app.bundle.ranks;if(rank.tier===ranks[0].tier){return "S+ 최고 등급 달성 · 역대 최고 수익률 갱신 도전";}
const idx=ranks.findIndex((r)=>r.tier===rank.tier);const nextRank=ranks[Math.max(0,(idx>0?idx:ranks.length-1)-1)];const targetEquity=startingCapital*(1+nextRank.min_roi_pct / 100);const gapWon=Math.max(1,Math.ceil(targetEquity-equity));return `${nextRank.tier} 등급(${nextRank.title})까지 ${formatWon(gapWon)} 부족`;}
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
function formatDailyBestLabel(rec){if(!rec) return "공식 첫 도전 대기";if(rec.status==="completed"&&rec.officialRoi!==null){const bestPart=rec.bestRoi!==null?` · 최고 ${formatRoi(rec.bestRoi)}`:"";return `공식 ${rec.officialRank} (${formatRoi(rec.officialRoi)})${bestPart}`;}
if(rec.status==="abandoned"){return rec.bestRoi!==null
?`공식 기권 · 연습 ${formatRoi(rec.bestRoi)}`
:"공식 기권 (연습 가능)";}
return "공식 도전 진행중";}
function syncModeUi(){if(!app.bundle) return;const rules=getRules();const seedStr=formatWon(rules.starting_capital);const durStr=`${rules.duration_seconds}일 · ${rules.duration_seconds}초`;document.querySelectorAll(".mode-tab").forEach((btn)=>{const active=btn.dataset.mode===app.mode;btn.classList.toggle("is-active",active);btn.setAttribute("aria-selected",active?"true":"false");});dom.scenarioStrip.hidden=app.mode!=="scenario";if(app.mode==="scenario"){renderScenarioStrip();}
dom.streakText.textContent=`${activeStreak(app.store.streak, app.bundle.market_context.date)}일 연속`;if(app.mode==="daily"){const sc=app.bundle.daily;const rec=app.store.daily[app.bundle.market_context.date];dom.overlayKicker.textContent=`블라인드 · ${rec ? "연습" : "공식 첫 판"} · ${sc.seed_code}`;dom.overlayTitle.textContent=sc.title;dom.overlayDesc.textContent=
"종목과 연도를 가린 과거 시장입니다. 60초 동안 매매한 뒤 실제 구간과 존버 대비 초과수익을 확인하세요.";setOverlayMetaItems([["시드",seedStr],["기간",durStr],["기록",formatDailyBestLabel(rec)],]);dom.btnStart.textContent=`주문 시작 · ${rules.duration_seconds}일`;}else if(app.mode==="scenario"){const sc=getActiveScenario();const rec=app.store.scenarios[sc.id];dom.overlayKicker.textContent=`${sc.symbol} · ${sc.real_period}`;dom.overlayTitle.textContent=sc.title;dom.overlayDesc.textContent=sc.subtitle;setOverlayMetaItems([["시드",seedStr],["기준가",fmtPrice(sc.start_price)],["기간",durStr],["기록",rec?`${rec.bestRank} (${formatRoi(rec.bestRoi)})`:"미도전"],]);dom.btnStart.textContent=`주문 시작 · ${rules.duration_seconds}일`;}else{const end=app.bundle.endless;const rec=app.store.endless;dom.overlayKicker.textContent=`${end.tag} · 변동성 점진 확대`;dom.overlayTitle.textContent=end.title;dom.overlayDesc.textContent=end.subtitle;setOverlayMetaItems([["시드",seedStr],["제한","청산 또는 수익 확정까지"],["기록",rec.bestRoi!==null?`${formatRoi(rec.bestRoi)} (${rec.bestSeconds}초)`:"미도전",],]);dom.btnStart.textContent="무한 변동성 시작";}
}
function renderScenarioStrip(){if(!app.bundle) return;dom.scenarioStrip.textContent="";for(const sc of app.bundle.historical){const btn=document.createElement("button");btn.type="button";btn.className=`scenario-chip${sc.id === app.activeScenarioId ? " is-active" : ""}`;const rec=app.store.scenarios[sc.id];const top=document.createElement("span");top.className="chip-top";const sym=document.createElement("span");sym.className="chip-sym";sym.textContent=sc.symbol;const bh=document.createElement("span");bh.className=`chip-bh ${sc.buy_hold_pct >= 0 ? "is-up" : "is-dn"}`;bh.textContent=`존버 ${formatRoi(sc.buy_hold_pct)}`;top.append(sym,bh);const name=document.createElement("span");name.className="chip-name";name.textContent=sc.short_title||sc.title;const sub=document.createElement("span");sub.className="chip-rec";sub.textContent=rec
?`최고 ${rec.bestRank} ${formatRoi(rec.bestRoi)}`
:`VIX ${safeFinite(sc.vix_peak, 20).toFixed(0)} · MDD -${safeFinite(sc.buy_hold_mdd_pct, 0).toFixed(0)}%`;btn.append(top,name,sub);btn.addEventListener("click",()=>{app.activeScenarioId=sc.id;applyHash(`#scenario/${sc.id}`,true);});dom.scenarioStrip.appendChild(btn);}
const active=dom.scenarioStrip.querySelector(".is-active");if(active) dom.scenarioStrip.scrollLeft=active.offsetLeft-dom.scenarioStrip.offsetLeft-12;}
function renderDeck(){if(!app.bundle) return;const rules=getRules();if(dom.rankSeedCaption){dom.rankSeedCaption.textContent=`시드 ${formatWon(rules.starting_capital)} 기준`;}
dom.rankTable.textContent="";for(const r of app.bundle.ranks){const row=document.createElement("div");row.className="rank-item";const code=document.createElement("span");code.className="rank-code";code.style.color=r.color;code.textContent=r.tier;const lbl=document.createElement("span");lbl.className="rank-label";lbl.textContent=r.title;const req=document.createElement("span");req.className="rank-req";req.textContent=
r.tier==="F"?"청산 / <-50%":`${r.min_roi_pct >= 0 ? "+" : ""}${r.min_roi_pct}%+`;row.append(code,lbl,req);dom.rankTable.appendChild(row);}
const todayRec=app.store.daily[app.bundle.market_context.date];dom.dailyRecordBadge.textContent=todayRec
?formatDailyBestLabel(todayRec)
:`오늘 미도전 (${app.bundle.daily.seed_code})`;dom.recordList.textContent="";const items=[{hash:"#daily",name:`${app.bundle.daily.title} ${app.bundle.daily.seed_code}`,desc:"실제 과거 시장 60거래일 블라인드 챌린지 · 종료 후 종목·기간 공개",score:
todayRec&&todayRec.bestRoi!==null
?`${todayRec.bestRank} ${formatRoi(todayRec.bestRoi)}`
:todayRec&&todayRec.status==="abandoned"
?"기권 · 연습"
:"도전",isUp:todayRec&&todayRec.bestRoi!==null?todayRec.bestRoi>=0:null,},...app.bundle.historical.map((sc)=>{const rec=app.store.scenarios[sc.id];return{hash:`#scenario/${sc.id}`,name:`${sc.title} (${sc.symbol})`,desc:`${sc.real_period} · 존버 ${formatRoi(sc.buy_hold_pct)} · MDD -${safeFinite(sc.buy_hold_mdd_pct, 0).toFixed(1)}% · 최고 VIX ${safeFinite(sc.vix_peak, 20).toFixed(1)}`,score:rec?`${rec.bestRank} ${formatRoi(rec.bestRoi)}`:"도전",isUp:rec?rec.bestRoi>=0:null,};}),{hash:"#endless",name:app.bundle.endless.title,desc:app.bundle.endless.subtitle,score:
app.store.endless.bestRoi!==null
?`${app.store.endless.bestRank} ${formatRoi(app.store.endless.bestRoi)} (${app.store.endless.bestSeconds}s)`
:"도전",isUp:app.store.endless.bestRoi!==null?app.store.endless.bestRoi>=0:null,},];for(const item of items){const btn=document.createElement("button");btn.type="button";btn.className="record-row";const info=document.createElement("div");info.className="record-info";const nm=document.createElement("div");nm.className="record-name";nm.textContent=item.name;const ds=document.createElement("div");ds.className="record-desc";ds.textContent=item.desc;info.append(nm,ds);const sc=document.createElement("span");sc.className="record-score";sc.textContent=item.score;if(item.isUp===true) sc.style.color="var(--up)";else if(item.isUp===false) sc.style.color="var(--dn)";else sc.style.color="var(--muted)";btn.append(info,sc);btn.addEventListener("click",()=>{applyHash(item.hash,true);window.scrollTo({top:0,behavior:"smooth"});});dom.recordList.appendChild(btn);}
}
const priceFormats=[0,1,2].map(d=>new Intl.NumberFormat("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d,}));function fmtPrice(value,compact=false){const sc=getActiveScenario()||app.bundle?.rules;const prefix=compact||sc?.currency==="pt"?"":sc?.currency||"";const price=safeFinite(value);const tick=Array.isArray(sc?.tick_sizes)?sc.tick_sizes.find(band=>price>=band?.[0])?.[1]:0;return prefix+(priceFormats[sc?.decimals]||priceFormats[1]).format(tick?Math.round(price/tick)*tick:price);}
function initTicket(rules){const sc=getActiveScenario()||rules;app.ledger=newLedger();open_account(app.ledger,rules.starting_capital);app.profile=rules.fee_profiles[sc.fee_profile];const{fee_bps,sell_tax_bps}=app.profile;$("ticket-fee").textContent=sell_tax_bps
?`위탁수수료 ${(fee_bps / 100).toFixed(3)}% · 매도세 ${(sell_tax_bps / 100).toFixed(2)}%`
:`수수료 ${(fee_bps / 100).toFixed(2)}% · 추정`;$("ticket-symbol").textContent=sc.is_blind?"블라인드":sc.symbol||"무한 모의투자";dom.fillLog.textContent="체결 내역이 없습니다.";app.buyPos="long1";app.marginTimers={};app.marginLevel="";clearTimeout(app.smsTimer);dom.sms.hidden=true;}
function showFill(pos,previous){const{fee,tax}=app.ledger;const row=document.createElement("li");const direction=POS_MAP[pos].leverage<POS_MAP[previous].leverage?"매도":"매수";const label=pos==="cash"?direction+" 청산":direction+" "+POS_MAP[pos].badge;const time=new Date().toTimeString().slice(0,8);const values=[time,label,fmtPrice(app.currentPrice),formatWon(fee)+"/"+formatWon(tax)];for(const value of values){const cell=document.createElement("span");cell.textContent=value;row.append(cell);}
row.children[1].className=direction==="매도"?"is-dn":"is-up";row.title=`수수료 ${formatWon(fee)} · 세금 ${formatWon(tax)}`;if(!dom.fillLog.childElementCount) dom.fillLog.textContent="";dom.fillLog.prepend(row);if(dom.fillLog.childElementCount>3) dom.fillLog.lastElementChild.remove();try{navigator.vibrate?.(8);}catch{}
}
function updateMarginBar(){const rules=getRules();const ratio=app.equity / rules.starting_capital;const pct=Math.floor(ratio*100+1e-9);const critical=ratio<rules.margin_critical_ratio;const warn=ratio<rules.margin_warning_ratio;const level=app.liquidated?"done":critical?"urgent":warn?"warning":"";dom.marginFill.style.width=`${Math.min(100,pct)}%`;dom.marginVal.textContent=`${pct}%`;dom.marginMeter.classList.toggle("is-critical",critical);dom.marginMeter.classList.toggle("is-warn",warn&&!critical);document.body.classList.toggle("is-critical",critical);dom.marginLabel.textContent=app.liquidated?"반대매매 집행 완료":critical?"반대매매 임박":"담보유지비율";if(app.marginLevel===level) return;app.marginLevel=level;clearTimeout(app.smsTimer);dom.sms.hidden=true;if(!level||app.phase!=="playing"||app.elapsed<(app.marginTimers[level]||0)) return;app.marginTimers[level]=app.elapsed+rules.margin_cooldown_sec;dom.sms.textContent=app.liquidated?"08:00  반대매매 집행 완료"
:critical?`08:00  [긴급] 담보비율 ${pct}% · 반대매매 예정`
:`08:00  [알림] 담보유지비율 ${pct}%\n이대로면 내일 아침 반대매매 문자의 주인공은 당신입니다.`;dom.sms.hidden=false;app.smsTimer=setTimeout(()=>{dom.sms.hidden=true;},3200);}
function pushObservedCandle(candle){app.observedCandles.push(candle);if(app.observedCandles.length>MAX_CANDLES_RING){app.observedCandles.shift();}
}
function recordEquityPoint(val){app.liveEquityRing.push(val);if(app.liveEquityRing.length>MAX_EQUITY_RING){app.liveEquityRing.shift();}
app.summaryEquity.push(val);if(app.summaryEquity.length>MAX_SUMMARY_EQUITY){const decimated=[app.summaryEquity[0]];for(let i=2;i<app.summaryEquity.length-1;i+=2){decimated.push(app.summaryEquity[i]);}
decimated.push(app.summaryEquity[app.summaryEquity.length-1]);app.summaryEquity=decimated;}
}
function pushMarker(marker){app.markers.push(marker);if(app.markers.length>MAX_MARKERS_RING){app.markers.shift();}
}
function resetToIdle(){stopLoop();app.phase="idle";hideSharePreview(dom.shareFallbackText);if(!app.bundle) return;const rules=getRules();const ctx=app.bundle.market_context;dom.resRevealText.textContent="";dom.resAlphaBmLabel.textContent="";dom.resModeTag.textContent="";app.simSteps=0;app.elapsed=0;app.accumulator=0;app.lastFrameMs=null;app.equity=rules.starting_capital;app.peakEquity=rules.starting_capital;app.maxDrawdownPct=0;app.pos="cash";app.entryPrice=null;app.entryEquity=null;app.trades=0;app.nonCashTrades=0;app.activeExposureSeconds=0;app.liquidated=false;app.milestoneLevel=0;app.isOfficialDailyRun=false;app.liveEquityRing=[rules.starting_capital];app.summaryEquity=[rules.starting_capital];app.observedCandles=[];app.liveCandle=null;app.candleRng=null;app.markers=[];initTicket(rules);app.newsFired=new Set();app.activeGhost=null;if(app.mode==="endless"){app.scenarioCandles=[];app.newsList=[];app.currentPrice=1000;app.lastPrice=1000;app.currentFg=ctx.fg_score;app.currentVix=20.0;app.vixPeakObserved=20.0;app.currentDate="";app.endlessNextNewsAt=6;app.endlessShockTicks=0;app.endlessShockDrift=0;app.endlessStepDrift=0;app.endlessStepVol=app.bundle.endless.base_volatility / Math.sqrt(STEPS_PER_SEC);app.endlessFg=ctx.fg_score;}else{const sc=getActiveScenario();app.scenarioCandles=sc.candles;app.scenarioSeed32=parseSeedLow32(sc.seed);app.newsList=sc.news;app.currentPrice=sc.start_price;app.lastPrice=sc.start_price;app.currentFg=sc.candles[0]?sc.candles[0].fg:ctx.fg_score;app.currentVix=sc.candles[0]?sc.candles[0].vix:20.0;app.vixPeakObserved=app.currentVix;app.currentDate=sc.is_blind?"":sc.candles[0]?.date||"";}
document.body.classList.remove("is-playing","is-critical");dom.startOverlay.scrollTop=0;dom.startOverlay.hidden=false;dom.pauseOverlay.hidden=true;dom.resultModal.hidden=true;dom.btnPause.disabled=true;dom.btnRestart.disabled=true;dom.btnCashout.hidden=true;setNewsTicker("시황","주문 시작 후 1~4 단축키 또는 주문 버튼으로 포지션을 바꾸세요.","");syncModeUi();syncPositionButtons();updateHud();renderCanvas();}
function reserveDailyAttemptOnStart(){if(app.mode!=="daily"||!app.bundle){app.isOfficialDailyRun=false;return;}
const today=app.bundle.market_context.date;const sc=app.bundle.daily;const existing=app.store.daily[today];if(!existing||(existing.seedCode&&existing.seedCode!==sc.seed_code)){app.store.daily[today]={seedCode:sc.seed_code,status:"in_progress",officialRoi:null,officialRank:"",firstRoi:null,firstRank:"",bestRoi:null,bestRank:"",plays:1,completedPlays:0,};app.isOfficialDailyRun=true;saveStore(app.store);}else{if(existing.status==="in_progress"){existing.status="abandoned";existing.officialRank="기권";existing.firstRank="기권";}
existing.plays+=1;app.isOfficialDailyRun=false;saveStore(app.store);}
}
function startRun(opts={}){if(!app.bundle) return;app.sound.unlock();abandonActiveOfficialDailyIfNeeded(true);const hashKey=currentHashForState();const savedGhost=app.ghostCurves[hashKey]||null;resetToIdle();reserveDailyAttemptOnStart();app.activeGhost=savedGhost;if(app.mode==="endless"){const seed=((Date.now()&0xffffffff)^Math.floor(Math.random()*0xffffffff))>>>0;app.endlessRng={s:seed||0x13579bdf};}
app.phase="playing";document.body.classList.add("is-playing");window.scrollTo(0,0);syncPositionButtons();dom.startOverlay.hidden=true;dom.btnPause.disabled=false;dom.btnRestart.disabled=false;dom.btnCashout.hidden=app.mode!=="endless";app.lastFrameMs=null;app.accumulator=0;app.sound.playSwitch("long1");if(opts.isRematch&&savedGhost){showToast("이전 기록 고스트 라인과 재대결을 시작합니다.");}else if(app.mode==="daily"&&app.isOfficialDailyRun){showToast(`오늘 공식 첫 판 시작 (${app.bundle.daily.seed_code})`);}
const token=app.runToken;updateHud();renderCanvas();if(app.phase==="playing"&&app.runToken===token){app.rafId=window.requestAnimationFrame(loop);}
}
function togglePause(){if(!app.bundle) return;if(app.phase==="playing"){app.phase="paused";stopLoop();syncPositionButtons();dom.pauseOverlay.hidden=false;renderCanvas();}else if(app.phase==="paused"){app.phase="playing";syncPositionButtons();dom.pauseOverlay.hidden=true;app.lastFrameMs=null;app.rafId=window.requestAnimationFrame(loop);}
}
function commitEquityAndCheckLiquidation(){const rules=getRules();if(!Number.isFinite(app.equity)||app.equity<=rules.liquidation_equity){app.equity=0;app.liquidated=true;app.maxDrawdownPct=100;recordEquityPoint(0);updateHud();finishRun("liquidated");return true;}
if(app.equity>app.peakEquity) app.peakEquity=app.equity;if(app.peakEquity>0){const dd=((app.peakEquity-app.equity)/ app.peakEquity)*100;if(dd>app.maxDrawdownPct) app.maxDrawdownPct=dd;}
return false;}
function switchPosition(nextPos){if(!app.bundle||!POS_MAP[nextPos]) return;if(app.phase!=="playing"||app.liquidated||nextPos===app.pos) return;const prev=app.pos;const{fee_bps,sell_tax_bps}=app.profile;fill_order(app.ledger,POS_MAP[nextPos].leverage,Math.floor(app.elapsed)+1,fee_bps,sell_tax_bps,getRules().liquidation_equity);app.equity=app.ledger.equity;app.entryPrice=nextPos==="cash"?null:app.currentPrice;app.entryEquity=nextPos==="cash"?null:app.equity;if(nextPos!=="cash") app.nonCashTrades+=1;if(POS_MAP[nextPos].leverage>0) app.buyPos=nextPos;app.pos=nextPos;app.trades+=1;showFill(nextPos,prev);if(commitEquityAndCheckLiquidation()) return;app.sound.playSwitch(nextPos);pushMarker({t:app.elapsed,price:app.currentPrice,pos:nextPos});syncPositionButtons();updateHud();}
function syncPositionButtons(){document.querySelectorAll(".action-btn").forEach(btn=>{const selected=btn.dataset.pos===app.pos;btn.disabled=app.phase!=="playing";btn.classList.toggle("is-selected",selected);btn.classList.toggle("is-armed",btn.dataset.pos===app.buyPos&&!selected);btn.setAttribute("aria-pressed",String(selected));});$("ticket-buy").textContent=POS_MAP[app.buyPos].label;$("ticket-buy").disabled=$("ticket-sell").disabled=app.phase!=="playing";}
function setNewsTicker(tag,text,tone){dom.newsTag.textContent=`[${tag}]`;dom.newsText.textContent=text;dom.newsTicker.className=`news-ticker${tone ? ` is-${tone}` : ""}`;}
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
);if(secIdx>=app.endlessNextNewsAt&&cfg.news_pool.length>0){const idx=Math.floor(mulberry32Next(app.endlessRng)*cfg.news_pool.length);const pick=cfg.news_pool[Math.min(cfg.news_pool.length-1,idx)];app.endlessShockTicks=4;app.endlessShockDrift=pick.drift;app.endlessNextNewsAt=secIdx+9+Math.floor(mulberry32Next(app.endlessRng)*6);setNewsTicker("속보",pick.headline,pick.tone);app.sound.playNews(pick.tone);}
let secDrift=0;if(app.endlessShockTicks>0){secDrift=app.endlessShockDrift;app.endlessShockTicks-=1;}
app.endlessStepDrift=secDrift / STEPS_PER_SEC;app.endlessStepVol=vol / Math.sqrt(STEPS_PER_SEC);const estVix=Math.max(12,Math.min(85,16+vol*950));app.currentVix=estVix;if(estVix>app.vixPeakObserved) app.vixPeakObserved=estVix;app.liveCandle={t:secIdx,o:app.currentPrice,h:app.currentPrice,l:app.currentPrice,c:app.currentPrice,fg:app.endlessFg,vix:estVix,volume:Math.round(90+vol*4500),date:"",};}
function stepFixedTick(nowMs){const rules=getRules();const maxSteps=rules.duration_seconds*STEPS_PER_SEC;const candleIdx=Math.floor(app.simSteps / STEPS_PER_SEC);const subStep=app.simSteps%STEPS_PER_SEC;app.lastPrice=app.currentPrice;let nextPrice=app.currentPrice;if(app.mode==="endless"){if(subStep===0){initEndlessSecond(candleIdx);}
nextPrice=nextCausalPrice(app.endlessRng,app.currentPrice,app.endlessStepDrift,app.endlessStepVol
);const rStep=app.currentPrice>0?(nextPrice-app.currentPrice)/ app.currentPrice:0;app.endlessFg=Math.max(2,Math.min(98,app.endlessFg+rStep*280));app.currentFg=app.endlessFg;app.liveCandle.h=Math.max(app.liveCandle.h,nextPrice);app.liveCandle.l=Math.min(app.liveCandle.l,nextPrice);app.liveCandle.c=nextPrice;app.liveCandle.fg=app.endlessFg;}else{const sc=getActiveScenario();const scCandle=app.scenarioCandles[Math.min(app.scenarioCandles.length-1,candleIdx)];if(subStep===0){for(const n of app.newsList){if(n.t<=candleIdx&&!app.newsFired.has(n.t)){app.newsFired.add(n.t);const prefix=sc.is_blind?`${candleIdx + 1}일차 `:formatIsoToDot(n.date||scCandle.date).slice(5)+" ";setNewsTicker(n.impact==="high"?"속보":"시황",prefix+n.headline,n.tone);app.sound.playNews(n.tone);}
}
app.candleRng={s:(app.scenarioSeed32^Math.imul(candleIdx>>>0,0x9e3779b1))>>>0,};app.currentPrice=scCandle.o;app.lastPrice=scCandle.o;app.currentVix=scCandle.vix;if(scCandle.vix>app.vixPeakObserved) app.vixPeakObserved=scCandle.vix;app.currentDate=sc.is_blind?"":scCandle.date;app.liveCandle={t:candleIdx,o:scCandle.o,h:scCandle.o,l:scCandle.o,c:scCandle.o,fg:scCandle.fg,vix:scCandle.vix,volume:0,date:scCandle.date,};}
nextPrice=nextCausalPrice(app.candleRng,app.currentPrice,scCandle.d,scCandle.v);if(subStep===STEPS_PER_SEC-1){nextPrice=scCandle.c;}
app.liveCandle.volume=Math.round(scCandle.volume*(subStep+1)/ STEPS_PER_SEC);app.currentFg=scCandle.fg;app.liveCandle.h=Math.max(app.liveCandle.h,nextPrice);app.liveCandle.l=Math.min(app.liveCandle.l,nextPrice);app.liveCandle.c=nextPrice;}
app.currentPrice=nextPrice;app.simSteps+=1;app.elapsed=app.simSteps*FIXED_DT;if(app.pos!=="cash"){app.activeExposureSeconds+=FIXED_DT;}
const r=Math.max(-0.95,Math.min(3,(app.currentPrice-app.lastPrice)/ app.lastPrice));mark_price(app.ledger,r,rules.liquidation_equity);app.equity=app.ledger.equity;if(commitEquityAndCheckLiquidation()) return;if(subStep===STEPS_PER_SEC-1){if(app.liveCandle){pushObservedCandle({...app.liveCandle});app.liveCandle=null;}
recordEquityPoint(app.equity);}
const danger=app.equity<rules.starting_capital*rules.margin_warning_ratio;if(danger) app.sound.playHeartbeat(nowMs);const nextMilestone=Math.floor(((app.equity-rules.starting_capital)/ rules.starting_capital)*4
);if(nextMilestone>app.milestoneLevel&&nextMilestone>=1){app.milestoneLevel=nextMilestone;app.sound.playProfitMilestone();}
updateHud();if(app.mode!=="endless"&&app.simSteps>=maxSteps){finishRun("completed");}
}
function computeSma(candles,period){if(!candles||candles.length<period) return null;let sum=0;for(let i=candles.length-period;i<candles.length;i+=1){sum+=candles[i].c;}
return sum / period;}
function updateChartHeader(observedList){if(!app.bundle) return;const sc=getActiveScenario();const compact=dom.stageWrap.clientWidth<580;const c=app.phase==="idle"?null:observedList.at(-1);const day=c?c.t+1:0;dom.chartSym.textContent=sc?.is_blind?"블라인드":sc?.symbol||"무한";dom.chartDate.textContent=sc&&!sc.is_blind
?formatIsoToDot(app.currentDate).slice(compact?5:0)
:`${day}일차`;const fields=c?[c.o,c.h,c.l,c.c]:[];$("ohlc").textContent=c?fields.map((value,i)=>
"시고저종"[i]+fmtPrice(value,compact)).join(" "):`기준가 ${fmtPrice(app.currentPrice)}`;const ret=c?(c.c / c.o-1)*100:0;const delta=$("chart-change");delta.textContent=c?(ret>0?"▲":ret<0?"▼":"")+Math.abs(ret).toFixed(2)+"%":"";delta.className=ret>0?"is-up":ret<0?"is-dn":"";$("chart-volume").textContent=c?"거래량 "+safeFinite(c.volume).toLocaleString("ko-KR"):"";if(!c) observedList=[];const ma5=computeSma(observedList,5);const ma20=computeSma(observedList,20);dom.indMa5.textContent=ma5!==null?fmtPrice(ma5):"—";dom.indMa20.textContent=ma20!==null?fmtPrice(ma20):"—";if(app.pos!=="cash"&&app.entryPrice&&app.phase!=="idle"){const posRet=app.entryEquity&&app.entryEquity>0
?((app.equity / app.entryEquity)-1)*100
:0;dom.indEntry.hidden=false;dom.indEntryVal.textContent=`${fmtPrice(app.entryPrice)} (${formatRoi(posRet)})`;dom.indEntryVal.style.color=posRet>0.05?"var(--up)":posRet<-0.05?"var(--dn)":"var(--muted)";}else{dom.indEntry.hidden=true;}
}
function updateHud(){if(!app.bundle) return;const rules=getRules();const ctx=app.bundle.market_context;const roiPct=app.liquidated
?-100
:((app.equity-rules.starting_capital)/ rules.starting_capital)*100;dom.hudEquity.textContent=formatWon(app.equity);dom.hudRoi.textContent=formatRoi(roiPct);dom.hudRoi.className=`roi-badge ${roiPct > 0.05 ? "is-up" : roiPct < -0.05 ? "is-dn" : "is-flat"}`;const pInfo=POS_MAP[app.pos]||POS_MAP.cash;dom.hudPos.textContent=pInfo.shortLabel;$("ticket-price").textContent=fmtPrice(app.currentPrice);$("ticket-avail").textContent=formatWon(app.equity);dom.hudPos.className=`pos-pill is-${app.pos}`;if(app.mode==="endless"){dom.hudTimerLabel.textContent="생존 시간";dom.hudTimer.textContent=`${app.elapsed.toFixed(1)}s`;dom.hudDayProgress.textContent="무제한";dom.hudTimer.parentElement.parentElement.classList.remove("is-urgent");}else{const rem=Math.max(0,rules.duration_seconds-app.elapsed);const dayNow=Math.min(rules.duration_seconds,Math.floor(app.elapsed));dom.hudTimerLabel.textContent="남은 시간";dom.hudTimer.textContent=`${rem.toFixed(1)}s`;dom.hudDayProgress.textContent=`${dayNow}/${rules.duration_seconds}일`;dom.hudTimer.parentElement.parentElement.classList.toggle("is-urgent",rem<=10&&app.phase==="playing"
);}
dom.hudTrades.textContent=`체결 ${app.trades}회`;dom.hudVix.textContent=`${(getActiveScenario() || rules).vol_label} ${safeFinite(app.currentVix, 20).toFixed(1)}`;dom.hudFg.textContent=`공탐 ${Math.round(app.currentFg)}`;const fg=fgGradeOf(app.currentFg);dom.hudFgGrade.textContent=fg.label;dom.hudFgGrade.className=`fg-pill ${fg.cls}`;dom.hudTemp.textContent=`${ctx.hangang_temp.toFixed(1)}°C`;dom.hudStation.textContent=ctx.hangang_station;dom.hudDd.textContent=`MDD ${formatMdd(app.maxDrawdownPct)}`;const rv=riverVerdict(app.equity,rules.starting_capital,app.liquidated);dom.hudRiverStatus.textContent=rv.label;dom.hudRiverStatus.className=`river-status ${rv.cls}`;dom.riverFill.style.width=`${rv.pct}%`;dom.riverFill.className=`river-fill ${rv.cls}`;updateMarginBar();}
function finishRun(reason){stopLoop();app.phase="ended";document.body.classList.remove("is-playing","is-critical");syncPositionButtons();dom.btnPause.disabled=true;dom.btnCashout.hidden=true;const rules=getRules();const ctx=app.bundle.market_context;const isEndless=app.mode==="endless";const sc=getActiveScenario();if(app.summaryEquity.length===0||
Math.abs(app.summaryEquity[app.summaryEquity.length-1]-app.equity)>0.01
){recordEquityPoint(app.equity);}
const roiPct=app.liquidated
?-100
:((app.equity-rules.starting_capital)/ rules.starting_capital)*100;const peakRoiPct=((app.peakEquity-rules.starting_capital)/ rules.starting_capital)*100;const netPnlWon=app.equity-rules.starting_capital;const minExposureReq=isEndless?Math.min(10,Math.max(3,app.elapsed*0.25)):10;const isCashOnlyIdle=
!app.liquidated&&(app.nonCashTrades===0||app.activeExposureSeconds<minExposureReq);const rank=isCashOnlyIdle
?{tier:"—",min_roi_pct:0,title:"관망 개미 (무매매)",verdict:`포지션 보유 시간이 ${Math.ceil(minExposureReq)}초 미만이라 등급과 기록을 산정하지 않습니다.`,color:"#848e9c",unranked:true,}
:evaluateRank(roiPct,app.liquidated);const rv=riverVerdict(app.equity,rules.starting_capital,app.liquidated);const segments=buildPerformanceSegments(app.summaryEquity,rules.starting_capital);const durationLabel=formatDuration(app.elapsed,isEndless);const rankGapText=computeRankGapText(rank,app.equity,rules.starting_capital);const canonicalHash=currentHashForState();app.sound.playFinish(rank.tier,app.liquidated);let hasBenchmark=false;let isBlind=false;let revealTitle="";let revealPeriod="";let benchmarkLabel="";let symbol="";let buyHoldPct=0;let buyHoldMddPct=0;let alphaPct=0;let vixPeak=app.vixPeakObserved;let buyHoldCurve=null;if(!isEndless&&sc){hasBenchmark=true;isBlind=Boolean(sc.is_blind);buyHoldPct=safeFinite(sc.buy_hold_pct,0);buyHoldMddPct=safeFinite(sc.buy_hold_mdd_pct,0);alphaPct=roiPct-buyHoldPct;vixPeak=safeFinite(sc.vix_peak,app.vixPeakObserved);if(isBlind){try{const bytes=Uint8Array.from(sc.blind_reveal);const fields=JSON.parse(new TextDecoder().decode(bytes));if(Array.isArray(fields)&&fields.length===4&&fields.every(v=>typeof v==="string")){[revealTitle,revealPeriod,symbol,benchmarkLabel]=fields;}
}catch{revealTitle="구간 정보 없음";}
}else{revealTitle=sc.title;revealPeriod=sc.real_period;benchmarkLabel=sc.benchmark_label;symbol=sc.symbol;}
const baseP=safeFinite(sc.start_price,1000);buyHoldCurve=[rules.starting_capital,...sc.candles.map((c)=>rules.starting_capital*(c.c / baseP)),];}
let dailyNote="";let modeLabel="";let fileSlug="";let seedCode="";let attemptLabel="";let attemptCls="";if(app.mode==="daily"){const today=ctx.date;modeLabel=sc.title;fileSlug=`daily-${today}`;seedCode=sc.seed_code;let rec=app.store.daily[today];if(!rec){rec={seedCode:sc.seed_code,status:"in_progress",officialRoi:null,officialRank:"",firstRoi:null,firstRank:"",bestRoi:null,bestRank:"",plays:1,completedPlays:0,};app.store.daily[today]=rec;}
if(app.isOfficialDailyRun&&rec.status==="in_progress"){rec.status="completed";rec.officialRoi=roiPct;rec.officialRank=rank.unranked?"무매매":rank.tier;rec.firstRoi=roiPct;rec.firstRank=rec.officialRank;rec.completedPlays+=1;if(!rank.unranked){rec.bestRoi=roiPct;rec.bestRank=rank.tier;}
attemptLabel="공식 첫 판";attemptCls="is-official";dailyNote=`공식 첫 판 확정: ${rec.officialRank} (${formatRoi(roiPct)}) · ${sc.seed_code}`;}else{rec.completedPlays+=1;if(!rank.unranked&&(rec.bestRoi===null||roiPct>rec.bestRoi)){rec.bestRoi=roiPct;rec.bestRank=rank.tier;}
attemptLabel="연습 재도전";attemptCls=rec.status==="abandoned"?"is-abandoned":"";if(rec.status==="completed"&&rec.officialRoi!==null){const bestStr=
rec.bestRoi!==null?` · 최고 ${rec.bestRank} (${formatRoi(rec.bestRoi)})`:"";dailyNote=`연습 · 공식 첫판 ${rec.officialRank} (${formatRoi(rec.officialRoi)})${bestStr}`;}else{const bestStr=
rec.bestRoi!==null?` · 연습 최고 ${rec.bestRank} (${formatRoi(rec.bestRoi)})`:"";dailyNote=`연습 · 공식 첫판 기권(중단)${bestStr}`;}
}
app.isOfficialDailyRun=false;if(app.store.streak.lastDate<today){app.store.streak.count=isNextDay(app.store.streak.lastDate,today)
?app.store.streak.count+1
:1;app.store.streak.lastDate=today;}
}else if(app.mode==="scenario"){modeLabel=sc.title;fileSlug=sc.id;seedCode=sc.seed_code||"";const prev=app.store.scenarios[sc.id];if(!rank.unranked){if(!prev){app.store.scenarios[sc.id]={bestRoi:roiPct,bestRank:rank.tier,plays:1};}else{prev.plays+=1;if(roiPct>prev.bestRoi){prev.bestRoi=roiPct;prev.bestRank=rank.tier;}
}
}
}else{const secs=Math.floor(app.elapsed);modeLabel="무한 변동성";attemptLabel=buildEndlessAttemptLabel(app.liquidated);fileSlug=`endless-${secs}s`;app.store.endless.plays+=1;if(!rank.unranked&&(app.store.endless.bestRoi===null||roiPct>app.store.endless.bestRoi)){app.store.endless.bestRoi=roiPct;app.store.endless.bestRank=rank.tier;app.store.endless.bestSeconds=secs;}
}
const existingGhost=app.ghostCurves[canonicalHash];if(!existingGhost||roiPct>=existingGhost.finalRoi){app.ghostCurves[canonicalHash]={points:app.summaryEquity.slice(),finalRoi:roiPct,};}
saveStore(app.store);renderDeck();syncModeUi();const totalFees=app.ledger.fees;const summary={modeLabel,fileSlug,seedCode,attemptLabel,canonicalHash,durationLabel,elapsedSec:app.elapsed,isEndless,colorScheme:app.store.colorScheme,dateStr:ctx.date,startingCapital:rules.starting_capital,finalEquity:app.equity,roiPct,peakRoiPct,maxDrawdownPct:app.maxDrawdownPct,trades:app.trades,fees:totalFees,liquidated:app.liquidated,hangangTemp:ctx.hangang_temp,hangangStation:ctx.hangang_station,riverStatus:rv.label,riverPct:rv.pct,rank,rankGapText,segments,equityHistory:app.summaryEquity.slice(),hasBenchmark,isBlind,revealTitle,revealPeriod,benchmarkLabel,symbol,buyHoldPct,buyHoldMddPct,alphaPct,vixPeak,buyHoldCurve,};app.lastSummary=summary;syncSharePreview(dom.shareFallbackText,summary);app.lastCardDataUrl=renderResultCardDataUrl(summary);const date=formatIsoToDot(app.currentDate);dom.resModeTag.textContent=`계좌평가내역 · ${date || modeLabel} ${app.liquidated ? "반대매매 집행 완료" : "장종료"}`;$("res-fees").textContent=formatWon(totalFees);$("res-taxes").textContent=formatWon(app.ledger.taxes);review(app.ledger,rules.starting_capital);const{worst_day,worst_lev,worst,cash_delta,one_roi}=app.ledger;$("replay-worst").textContent=worst_day
?`최악 보유구간 · ${worst_day}일차 ${worst_lev}X 진입 후 최저 ${formatRoi(worst)} · 현금 유지 시 ${formatAlpha(cash_delta)}`
:"최악 보유구간 · 보유 이력 없음";$("replay-one").textContent=`1X 고정 시 ${formatRoi(one_roi)} · 실제 ${formatRoi(roiPct)}`;if(attemptLabel){dom.resAttemptTag.textContent=attemptLabel;dom.resAttemptTag.className=`res-attempt-tag ${attemptCls}`;dom.resAttemptTag.hidden=false;}else{dom.resAttemptTag.hidden=true;}
if(hasBenchmark){dom.resRevealBanner.hidden=false;dom.resRevealKicker.textContent=isBlind?"블라인드 정답":sc.title;dom.resRevealText.textContent=isBlind
?`${revealPeriod} · ${benchmarkLabel} · ${revealTitle}`
:`${revealPeriod} · ${benchmarkLabel} · 존버 최대낙폭 ${formatMdd(buyHoldMddPct)}`;dom.resAlphaBox.hidden=false;dom.resAlphaBmLabel.textContent=`당시 존버 (${symbol})`;dom.resAlphaBh.textContent=formatRoi(buyHoldPct);dom.resAlphaBh.className=`alpha-val ${buyHoldPct >= 0 ? "is-up" : "is-dn"}`;dom.resAlphaDiff.textContent=formatAlpha(alphaPct);dom.resAlphaDiff.className=`alpha-val ${alphaPct >= 0 ? "is-up" : "is-dn"}`;}else{dom.resRevealBanner.hidden=true;dom.resAlphaBox.hidden=true;}
dom.resTierBadge.textContent=rank.tier;dom.resTierBadge.style.borderColor=rank.color;dom.resTierBadge.style.color=rank.color;dom.resRankTitle.textContent=rank.title;dom.resVerdict.textContent=app.liquidated
?"유지증거금 미달로 반대매매 강제청산되었습니다. 레버리지 비중 조절이 필수입니다."
:rank.verdict;dom.resRankGap.textContent=rankGapText;dom.resRankGap.className=`res-rank-gap${rank.tier === "S+" ? " is-top" : ""}`;dom.resRankGap.hidden=false;dom.resEquity.textContent=formatWon(app.equity);dom.resPnlWon.textContent=formatSignedWon(netPnlWon);dom.resPnlWon.className=`res-pnl-won ${netPnlWon > 0 ? "is-up" : netPnlWon < 0 ? "is-dn" : ""}`;dom.resRoi.textContent=formatRoi(roiPct);dom.resRoi.className=`res-big-roi ${roiPct >= 0 && !app.liquidated ? "is-up" : "is-dn"}`;dom.resPeak.textContent=formatRoi(peakRoiPct);dom.resMdd.textContent=formatMdd(app.maxDrawdownPct);dom.resTrades.textContent=`${app.trades}회`;dom.resVix.textContent=vixPeak.toFixed(1);dom.resRiver.textContent=`한강 ${ctx.hangang_temp.toFixed(1)}°C · ${rv.label}`;dom.resTimelineCaption.textContent=`${durationLabel} 구간별 성과`;dom.resSegmentBar.textContent="";for(const seg of segments){const cell=document.createElement("span");cell.className=`seg-cell is-${seg}`;dom.resSegmentBar.appendChild(cell);}
if(dailyNote){dom.resDailyNote.textContent=dailyNote;dom.resDailyNote.hidden=false;}else{dom.resDailyNote.hidden=true;}
if(app.lastCardDataUrl){dom.resCardImg.src=app.lastCardDataUrl;}
dom.resultModal.hidden=false;dom.resultModal.scrollTop=0;}
function renderCanvas(){const canvas=dom.canvas;const rect=canvas.getBoundingClientRect();if(rect.width<10||rect.height<10) return;const dpr=Math.min(3,window.devicePixelRatio||1);const w=Math.floor(rect.width);const h=Math.floor(rect.height);const targetW=Math.round(w*dpr);const targetH=Math.round(h*dpr);if(canvas.width!==targetW||canvas.height!==targetH){canvas.width=targetW;canvas.height=targetH;}
const ctx=canvas.getContext("2d");if(!ctx) return;const pal=activePalette();ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle="#0a0a0b";ctx.fillRect(0,0,w,h);const padL=10;const padR=84;const padT=10;const padB=19;const totalPlotW=Math.max(40,w-padL-padR);const totalPlotH=Math.max(50,h-padT-padB);const priceH=Math.floor(totalPlotH*0.68);const volGap=4;const volTop=padT+priceH+volGap;const volH=Math.floor(totalPlotH*0.17)-volGap;const bandTop=volTop+volH+volGap;const bandH=Math.floor(totalPlotH*0.15)-volGap;const windowSize=38;let allObs=[];let displayPrice=app.currentPrice;if(app.phase==="idle"||!app.bundle){const factor=displayPrice / IDLE_PREVIEW_CANDLES.at(-1).c;allObs=IDLE_PREVIEW_CANDLES.map(c=>({...c,o:c.o*factor,h:c.h*factor,l:c.l*factor,c:c.c*factor}));}else{allObs=app.liveCandle
?[...app.observedCandles,app.liveCandle]
:app.observedCandles.slice();if(allObs.length===0){allObs=[{t:0,o:app.currentPrice,h:app.currentPrice,l:app.currentPrice,c:app.currentPrice,volume:90,},];}
}
updateChartHeader(allObs);const sliceStart=Math.max(0,allObs.length-windowSize);const visible=allObs.slice(sliceStart);const startTick=visible[0].t;const endTick=visible[visible.length-1].t;let minP=Infinity;let maxP=-Infinity;let maxVol=100;for(const c of visible){if(c.l<minP) minP=c.l;if(c.h>maxP) maxP=c.h;if(safeFinite(c.volume,80)>maxVol) maxVol=c.volume;}
if(app.pos!=="cash"&&app.entryPrice&&app.phase!=="idle"){minP=Math.min(minP,app.entryPrice);maxP=Math.max(maxP,app.entryPrice);}
if(!Number.isFinite(minP)||!Number.isFinite(maxP)){minP=displayPrice*.95;maxP=displayPrice*1.05;}
const padPrice=Math.max(displayPrice*0.004,(maxP-minP)*0.14);minP-=padPrice;maxP+=padPrice;const spanP=Math.max(0.001,maxP-minP);const priceToY=(p)=>padT+priceH-((p-minP)/ spanP)*priceH;const slotStep=totalPlotW / windowSize;const tickToX=(t)=>padL+(t-startTick+0.5)*slotStep;const liveY=priceToY(displayPrice);const previous=visible.at(-1).o;const prevY=priceToY(previous);const prevLabel=Math.abs(prevY-liveY)>18?prevY:
liveY+20<=padT+priceH?liveY+20:liveY-20;ctx.font='600 10px "SF Mono", Menlo, monospace';ctx.textAlign="left";for(let g=0;g<=4;g+=1){const y=Math.round(padT+(priceH*g)/ 4)+0.5;ctx.strokeStyle="#212124";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(padL+totalPlotW,y);ctx.stroke();if(Math.abs(y-liveY)>=15&&Math.abs(y-prevLabel)>=12){const pVal=maxP-(spanP*g)/ 4;ctx.fillStyle="#9898a2";ctx.textAlign="right";ctx.fillText(fmtPrice(pVal),w-5,y+3.5);ctx.textAlign="left";}
}
ctx.strokeStyle="#303034";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(Math.round(padL+totalPlotW)+0.5,padT);ctx.lineTo(Math.round(padL+totalPlotW)+0.5,padT+totalPlotH);ctx.moveTo(padL,Math.round(volTop-volGap / 2)+0.5);ctx.lineTo(padL+totalPlotW,Math.round(volTop-volGap / 2)+0.5);ctx.stroke();ctx.font='500 10px Menlo, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';ctx.fillStyle="#ababaf";ctx.fillText("거래량",w-padR+5,volTop+11);if(app.phase!=="idle"&&volH>=24){ctx.fillText(safeFinite(visible.at(-1).volume).toLocaleString("ko-KR"),w-padR+5,volTop+23,padR-8);}
ctx.fillText(app.activeGhost?"계좌 / 이전":"계좌",w-padR+5,bandTop+10);ctx.fillStyle="#2b2b30";ctx.fillRect(padL,bandTop-2,totalPlotW,1);ctx.fillStyle="#acacb5";ctx.save();ctx.setLineDash([4,4]);ctx.strokeStyle="rgba(255,255,255,.4)";ctx.beginPath();ctx.moveTo(padL,prevY);ctx.lineTo(w-padR,prevY);ctx.stroke();ctx.textAlign="right";ctx.fillText("전일 "+fmtPrice(previous),w-5,prevLabel+3,padR-8);ctx.textAlign="center";for(const c of visible){if(app.phase==="idle"||c.t%(w<480?15:10)) continue;const label=formatIsoToDot(c.date).slice(5)||`D+${c.t + 1}`;const x=tickToX(c.t);ctx.fillText(label,Math.max(20,x),h-5);ctx.fillStyle="#29292b";ctx.fillRect(Math.floor(x),padT,1,priceH);ctx.fillStyle="#acacb5";}
ctx.restore();const bodyW=Math.max(3,Math.min(13,slotStep*0.64));visible.forEach((c)=>{const x=tickToX(c.t);const vRatio=Math.min(1,safeFinite(c.volume,80)/ Math.max(100,maxVol));const barH=Math.max(2,vRatio*(volH-3));const isBull=c.c>=c.o;ctx.fillStyle=isBull?pal.upSoft:pal.dnSoft;ctx.fillRect(x-bodyW / 2,volTop+volH-barH,bodyW,barH);});if(app.bundle&&app.phase!=="idle"&&app.liveEquityRing.length>0){const rules=getRules();const eqPts=app.liveEquityRing.slice(-windowSize);if(app.liveCandle){eqPts.push(app.equity);if(eqPts.length>windowSize) eqPts.shift();}
const ghostPtsAll=
app.activeGhost&&Array.isArray(app.activeGhost.points)?app.activeGhost.points:null;let ghostSlice=null;if(ghostPtsAll&&ghostPtsAll.length>1){const gStart=Math.max(0,Math.min(startTick,ghostPtsAll.length-1));const gEnd=Math.min(ghostPtsAll.length,gStart+eqPts.length);if(gEnd-gStart>1){ghostSlice=ghostPtsAll.slice(gStart,gEnd);}
}
const scaleValues=ghostSlice?eqPts.concat(ghostSlice):eqPts;const eqMin=Math.min(...scaleValues,rules.starting_capital*0.9);const eqMax=Math.max(...scaleValues,rules.starting_capital*1.1);const eqSpan=Math.max(1,eqMax-eqMin);if(ghostSlice&&ghostSlice.length>1){ctx.save();ctx.setLineDash([4,4]);ctx.strokeStyle="rgba(148, 163, 184, 0.58)";ctx.lineWidth=1.5;ctx.beginPath();ghostSlice.forEach((v,i)=>{const x=padL+(i+0.5)*slotStep;const y=bandTop+bandH-((v-eqMin)/ eqSpan)*bandH;if(i===0) ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();ctx.restore();}
if(eqPts.length>1){const eqUp=app.equity>=rules.starting_capital;const eqColor=
app.equity>=rules.starting_capital*rules.fever_ratio
?"#f59e0b"
:eqUp
?pal.up
:pal.dn;ctx.beginPath();eqPts.forEach((v,i)=>{const x=padL+(i+0.5)*slotStep;const y=bandTop+bandH-((v-eqMin)/ eqSpan)*bandH;if(i===0) ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.strokeStyle=`${eqColor}99`;ctx.lineWidth=1.8;ctx.stroke();}
}
visible.forEach((c,idx)=>{const x=Math.round(tickToX(c.t))+0.5;const yO=priceToY(c.o);const yC=priceToY(c.c);const yH=priceToY(c.h);const yL=priceToY(c.l);const isBull=c.c>=c.o;const color=isBull?pal.up:pal.dn;ctx.strokeStyle=color;ctx.lineWidth=1.25;ctx.beginPath();ctx.moveTo(x,yH);ctx.lineTo(x,yL);ctx.stroke();const top=Math.min(yO,yC);const bh=Math.max(2,Math.abs(yC-yO));ctx.fillStyle=color;ctx.fillRect(x-bodyW / 2,top,bodyW,bh);if(idx===visible.length-1&&app.phase==="playing"){ctx.beginPath();ctx.arc(x,yC,3.2,0,Math.PI*2);ctx.fillStyle="#ffffff";ctx.fill();}
});const drawMaLine=(period,strokeColor)=>{if(allObs.length<period) return;ctx.beginPath();let started=false;let rollingSum=0;for(let i=0;i<allObs.length;i+=1){rollingSum+=allObs[i].c;if(i>=period) rollingSum-=allObs[i-period].c;if(i>=period-1&&i>=sliceStart){const ma=rollingSum / period;const x=tickToX(allObs[i].t);const y=priceToY(ma);if(!started){ctx.moveTo(x,y);started=true;}else{ctx.lineTo(x,y);}
}
}
if(started){ctx.strokeStyle=strokeColor;ctx.lineWidth=1.4;ctx.stroke();}
};drawMaLine(5,"#f59e0b");drawMaLine(20,"#06b6d4");for(const m of app.markers){if(m.t<startTick||m.t>endTick+1) continue;const x=tickToX(Math.floor(m.t));const y=priceToY(m.price);const dir=m.pos==="short1"||m.pos==="cash"?-1:1;ctx.fillStyle=posAccentColor(m.pos);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4,y+7*dir);ctx.lineTo(x-4,y+7*dir);ctx.closePath();ctx.fill();}
if(app.pos!=="cash"&&app.entryPrice&&app.phase!=="idle"){const ey=priceToY(app.entryPrice);const pColor=posAccentColor(app.pos);const posRet=app.entryEquity&&app.entryEquity>0
?((app.equity / app.entryEquity)-1)*100
:0;ctx.save();ctx.setLineDash([5,3]);ctx.strokeStyle=pColor;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(padL,ey);ctx.lineTo(padL+totalPlotW,ey);ctx.stroke();ctx.restore();const pillText=`평단 ${fmtPrice(app.entryPrice)} · ${formatRoi(posRet)}`;ctx.font='800 10px "SF Mono", "Apple SD Gothic Neo", sans-serif';const pw=ctx.measureText(pillText).width+12;const py=Math.max(padT+2,Math.min(padT+priceH-18,ey-18));let leftBusy=false;for(const m of app.markers){if(m.t<startTick||m.t>endTick+1) continue;const mx=padL+(m.t-startTick+0.5)*slotStep;const my=priceToY(m.price);if(mx<padL+pw+28&&Math.abs(my-ey)<28){leftBusy=true;break;}
}
const px=leftBusy?Math.max(padL+6,padL+totalPlotW-pw-6):padL+6;ctx.fillStyle="#111113";ctx.fillRect(px,py,pw,16);ctx.strokeStyle=pColor;ctx.lineWidth=1;ctx.strokeRect(px,py,pw,16);ctx.fillStyle=pColor;ctx.fillText(pillText,px+6,py+11.5);}
const livePosColor=displayPrice>=previous?pal.up:pal.dn;ctx.save();ctx.setLineDash([2,3]);ctx.strokeStyle=`${livePosColor}88`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(padL,liveY);ctx.lineTo(padL+totalPlotW,liveY);ctx.stroke();ctx.restore();ctx.fillStyle=livePosColor;ctx.fillRect(padL+totalPlotW+1,liveY-9,padR-4,18);ctx.fillStyle="#ffffff";ctx.font='800 10px "SF Mono", Menlo, monospace';ctx.textAlign="right";ctx.fillText(fmtPrice(displayPrice),w-6,liveY+3.5,padR-10);ctx.restore();}
function bindEvents(){if(app.eventsBound) return;app.eventsBound=true;document.querySelectorAll(".mode-tab").forEach((btn)=>{btn.addEventListener("click",()=>{if(!app.bundle) return;const m=btn.dataset.mode;if(m==="daily") applyHash("#daily",true);else if(m==="endless") applyHash("#endless",true);else{const id=app.activeScenarioId||app.bundle.historical[0].id;applyHash(`#scenario/${id}`,true);}
});});document.querySelectorAll(".action-btn").forEach((btn)=>{btn.addEventListener("click",()=>{const pos=btn.dataset.pos;if(window.matchMedia("(min-width:1024px)").matches&&POS_MAP[pos]?.leverage>0){app.buyPos=pos;syncPositionButtons();}else switchPosition(pos);});});$("ticket-buy").addEventListener("click",()=>switchPosition(app.buyPos));$("ticket-sell").addEventListener("click",()=>switchPosition("short1"));dom.btnColorScheme.addEventListener("click",()=>{app.store.colorScheme=app.store.colorScheme==="kr"?"us":"kr";saveStore(app.store);applyColorScheme();showToast(app.store.colorScheme==="kr"
?"한국식 색상 적용: 상승 빨강 / 하락 파랑"
:"글로벌 색상 적용: 상승 초록 / 하락 빨강"
);});dom.btnStart.addEventListener("click",()=>startRun({isRematch:false}));dom.btnRetryLoad.addEventListener("click",()=>loadBundleAndInit());dom.btnResume.addEventListener("click",togglePause);dom.btnPause.addEventListener("click",togglePause);dom.btnRestart.addEventListener("click",()=>startRun({isRematch:false}));dom.btnRestartPaused.addEventListener("click",()=>startRun({isRematch:false}));dom.btnPlayAgain.addEventListener("click",()=>startRun({isRematch:true}));dom.btnCashout.addEventListener("click",()=>{if(app.bundle&&app.mode==="endless"&&app.phase==="playing"){switchPosition("cash");if(!app.liquidated) finishRun("cashout");}
});dom.btnCloseModal.addEventListener("click",closeResult);dom.btnMute.addEventListener("click",()=>{app.store.muted=!app.store.muted;app.sound.setMuted(app.store.muted);saveStore(app.store);syncMuteBtn();});dom.btnDownloadCard.addEventListener("click",()=>{if(!app.lastCardDataUrl||!app.lastSummary) return;triggerPngDownload(app.lastCardDataUrl,`ant-survival-${app.lastSummary.fileSlug}-${app.lastSummary.rank.tier}.png`
);showToast("수익률 인증서 PNG(1080×1350)를 저장했습니다.");});dom.btnCopyShare.addEventListener("click",()=>{const targetSummary=app.lastSummary;return runShareFlow({summary:targetSummary,previewEl:dom.shareFallbackText,share:navigator.share?.bind(navigator),writeText:(text)=>navigator.clipboard.writeText(text),notify:showToast,isCurrent:()=>app.lastSummary===targetSummary&&!dom.resultModal.hidden,});});window.addEventListener("keydown",(e)=>{if(!app.bundle||e.metaKey||e.ctrlKey||e.altKey||e.repeat) return;if(e.target?.tagName==="INPUT"||(e.target?.tagName==="TEXTAREA"&&e.key!=="Escape")) return;if(e.key==="1") switchPosition("cash");else if(e.key==="2") switchPosition("long1");else if(e.key==="3") switchPosition("long3");else if(e.key==="4") switchPosition("short1");else if(e.code==="Space"){if(spaceBelongsToControl(app.phase,e.target)) return;e.preventDefault();if(app.phase==="idle") startRun({isRematch:false});else if(app.phase==="ended") startRun({isRematch:true});else togglePause();}else if(e.key==="Escape"&&!dom.resultModal.hidden){closeResult();}
});window.addEventListener("hashchange",()=>{if(app.bundle) applyHash(window.location.hash,false);});window.addEventListener("resize",()=>{renderCanvas();});document.addEventListener("visibilitychange",()=>{if(document.hidden&&app.phase==="playing"){togglePause();}
checkNewDay();});window.addEventListener("pageshow",checkNewDay);window.addEventListener("online",checkNewDay);}
function checkNewDay(){return refreshStaleBundle(app,{load:fetchBundle,adopt:(next)=>{adoptBundle(next,currentHashForState());showToast(`새 챌린지로 바꿨습니다 (${next.daily.seed_code})`);},nowMs:Date.now(),hidden:document.hidden,});}
function closeResult(){dom.resultModal.hidden=true;resetToIdle();checkNewDay();}
function syncMuteBtn(){dom.btnMute.classList.toggle("is-muted",app.store.muted);dom.btnMute.setAttribute("aria-pressed",app.store.muted?"true":"false");}
function validateTape(sc,rules){const profile=rules.fee_profiles?.[sc?.fee_profile];if(!profile||!Number.isFinite(profile.fee_bps)||!Number.isFinite(profile.sell_tax_bps)
||!priceFormats[sc.decimals]||!Array.isArray(sc.news)||sc.news.some(n=>!n?.headline)
||!Array.isArray(sc.candles)||sc.candles.length!==rules.duration_seconds
||!(sc.start_price>0)||!Number.isFinite(sc.start_price)) return false;if(sc.is_blind&&(!Array.isArray(sc.blind_reveal)||sc.symbol!=="BLIND")) return false;return sc.candles.every(c=>c&&[c.o,c.h,c.l,c.c,c.fg,c.d,c.v,c.vix,c.volume].every(Number.isFinite)
&&c.o>0&&c.c>0&&(!sc.is_blind||/^D\+\d{2}$/.test(c.date)));}
export function validateBundle(data){const{rules,ranks,daily,historical,endless,market_context:ctx}=data||{};if(!rules||!daily||!endless||!ctx) return false;const numbers=[rules.liquidation_equity,rules.margin_warning_ratio,rules.margin_critical_ratio,rules.margin_cooldown_sec,rules.fever_ratio,ctx.hangang_temp,ctx.fg_score,endless.base_volatility,endless.vol_step_per_20s,endless.max_volatility,];return numbers.every(Number.isFinite)
&&rules.starting_capital>0&&Number.isFinite(rules.starting_capital)
&&rules.duration_seconds>0&&Number.isInteger(rules.duration_seconds)
&&isRealDate(ctx.date)
&&Array.isArray(ranks)&&ranks.length>0
&&ranks.every(r=>r&&typeof r.tier==="string"&&Number.isFinite(r.min_roi_pct))
&&Array.isArray(endless.news_pool)&&endless.news_pool.every(n=>n?.headline&&Number.isFinite(n.drift))
&&Boolean(rules.fee_profiles?.[rules.fee_profile])
&&Array.isArray(rules.actions)&&rules.actions.some(a=>a?.id==="long1")
&&daily.is_blind===true&&validateTape(daily,rules)
&&Array.isArray(historical)&&historical.length>0
&&historical.every(sc=>sc?.is_blind===false&&validateTape(sc,rules));}
class BundleError extends Error{}
async function fetchBundle(){const res=await fetch("./scenarios.json",{cache:"no-cache",signal:globalThis.AbortSignal?.timeout?.(30000),});if(!res.ok) throw new BundleError(`서버 응답 오류 (HTTP ${res.status})`);const data=await res.json();if(!validateBundle(data)) throw new BundleError("시나리오 데이터 형식이 올바르지 않습니다.");return data;}
function showLoadErrorState(msg){dom.startOverlay.hidden=false;if(dom.startOverlayCard) dom.startOverlayCard.classList.add("is-error");dom.overlayKicker.textContent="연결 오류";dom.overlayTitle.textContent="실전 차트 데이터를 불러오지 못했습니다";dom.overlayDesc.textContent=msg||"네트워크 상태를 확인한 뒤 다시 불러와 주세요.";setOverlayMetaItems([["상태","오프라인 / 응답 오류"]]);dom.btnStart.hidden=true;dom.btnStart.disabled=true;dom.btnRetryLoad.hidden=false;dom.btnRetryLoad.disabled=false;renderCanvas();}
async function loadBundleAndInit(){if(dom.startOverlayCard) dom.startOverlayCard.classList.remove("is-error");dom.overlayKicker.textContent="시장 데이터 연결 중";dom.overlayTitle.textContent="실전 차트 데이터 로딩 중...";dom.overlayDesc.textContent="2008~2026 역사적 시장 데이터를 불러오고 있습니다.";dom.btnStart.hidden=false;dom.btnStart.disabled=true;dom.btnRetryLoad.hidden=true;renderCanvas();let data;try{data=await fetchBundle();}catch(err){app.bundle=null;showLoadErrorState(err instanceof BundleError?err.message:"");return;}
dom.btnStart.hidden=false;dom.btnStart.disabled=false;dom.btnRetryLoad.hidden=true;adoptBundle(data,window.location.hash||app.store.lastHash||"#daily");}
function adoptBundle(data,hash){app.bundle=data;reconcileAbandonedDailyOnBoot();const ctx=app.bundle.market_context;hydrateActionsFromSsot(app.bundle.rules.actions||[]);$("scenario-count").textContent=`${app.bundle.historical.length}종`;dom.marketRef.textContent=`기준 ${ctx.date} · 공탐 ${Math.round(ctx.fg_score)}점(${ctx.fg_grade}) · 한강 ${ctx.hangang_temp.toFixed(1)}°C`;renderDeck();applyHash(hash,true);}
function boot(){app.sound=new SoundEngine(app.store.muted);applyColorScheme();syncMuteBtn();bindEvents();loadBundleAndInit();}
if(hasDocument) boot();
function newLedger(){return {segment:0,skipped:0,fee:0,tax:0,fees:0,taxes:0,entry:0,day:0,leverage:0,worst:0,worst_day:0,worst_lev:0,skip:0,one:0,equity:0,one_roi:0,cash_delta:0}}
function open_account(s,capital){ s.equity = capital; s.one = capital; s.skip = capital; }
function fill_order(s,next,day,fee_bps,sell_bps,floor){
    if (s.leverage != next && s.equity > floor)
    {
        s.fee = s.equity * fee_bps / 10000.0; s.tax = 0.0; if
        (next < s.leverage) { s.tax = s.equity * sell_bps / 10000.0; } s.fees
        += s.fee; s.taxes += s.tax; let cost = s.fee + s.tax; s.one -= cost;
        s.skip -= cost; s.equity -= cost; s.entry = s.equity; s.day = day;
        s.segment += 1.0; s.leverage = next; settle(s, floor);
    }
}
function mark_price(s,change,floor){
    if (s.leverage != 0.0 && s.equity > floor)
    {
        let factor = 1.0 + s.leverage * change; s.equity *= factor; s.one *=
        1.0 + change; if (s.skipped != s.segment) { s.skip *= factor; }
        settle(s, floor); let draw = (s.equity / s.entry - 1.0) * 100.0; if
        (draw < s.worst || s.worst_day == 0.0)
        {
            s.skipped = s.segment; s.worst = draw; if (s.worst > 0.0)
            { s.worst = 0.0; } s.worst_day = s.day; s.worst_lev = s.leverage;
            s.skip = s.entry;
        }
    }
}
function settle(s,floor){
    if (s.equity <= floor) { s.equity = 0.0; } if (s.one <= floor)
    { s.one = 0.0; } if (s.skip <= floor) { s.skip = 0.0; }
}
function review(s,capital){
    if (capital > 0.0)
    {
        s.one_roi = (s.one / capital - 1.0) * 100.0; s.cash_delta =
        (s.skip - s.equity) / capital * 100.0;
    }
}
