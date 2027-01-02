// ☁️ v228 보기만 폰 (서버 모드 켜짐): 서버 스트림으로 실시간 · 버튼은 서버 명령 (먼저 화면을 바꾸고 서버 답으로 확정·되돌림)
//  · 이 폰은 매매 안 함: 엔진 안 켬 · AI 안 부름 · 텔레그램 쉼 · 주문 문지기(🆘 때 팔기만)
//  · 가격·손익·차트는 이 폰이 빗썸 공개 시세로 바로 계산 (서버 보유 P 에 가격 없음)
//  · 끊겼다 다시 이으면: 짧으면 차례대로 보여 주고 · 길면 상태만 + '끊긴 동안 회의 2번 · 매수 1건' 한 줄
import * as S from './store.js';
import { setOrderGate, setFenceHook, relayBase, fenced } from './bithumb.js';
import { makeLink, playQueue, countCnt, summaryText, MSG, SL } from './srvlink.js';
import { sosState, makeViewGate, sosSell, sosLog, flushExtsell, sosCardHtml, openBithumb, SOS_MSG, lotsByCoin } from './sos.js';
import { loadOn, saveOn, fenceNow, switchOn, switchOffFlat, resumeArming, bootRule, resolveRule, offDone, abortText, offProgText, zeroOf, SM, SM_MSG } from './srvmode.js';
import { snapshot, pullRecords, secretVals } from './migrate.js';
import { RC_MSG } from './recrecover.js'; // 🧾 v228.x 멈춤으로 나가도 서버 거래 기록 받기
import { dataLine } from './datause.js';
import { LivePrices } from './live.js';
import { UI_FWD, srvIdle, openMine } from './srvhost.js';
import { makeViewData } from './viewdata.js';
import { APP_URGENT } from './update.js'; // ⏳ v228.41 급한 버전이면 30분 간격 안 기다림
import { makeSrvUpd, SU_MSG, suVer } from './srvupd.js'; // 🔄 v228.35 서버 앱 새 버전은 회의·결재·주문이 없을 때만 (예전 v228.16 makeAutoUpd: 3분마다 바로 보냄 → 회의 도중 새 매수가 막혔음)
import { spIn } from './simpass.js'; // 🎯 v228.51
import { sgIn } from './softgate.js'; // 🟠🏜 v228.43
import { drOk } from './deskrg.js'; // 📉 v228.53
import { i4Ok } from './ind4.js'; // 📊 v228.70
import { wnIn } from './binance.js'; // 🌍 v228.89 서버 감시 상태 · 바이낸스 시세 기록
import { scOk } from './deskscore.js'; // 🧠 v228.70
import { yjmOk } from './deskfam.js'; // 🟢📦 v228.68
import { wbIn } from './waitshow.js'; // ⏳ v228.52
import { drIn } from './deskres.js'; // 🎯 v228.50
import { plIn } from './poslock.js'; // 🔒 v228.66
import { tlIn } from './tline.js'; // 📐✅📈 v228.70
import { nrIn, gwIn } from './upgate.js'; // 🔓 v228.89
import { edIn } from './entrydip.js'; // 🩺 v228.89
import { tkIn } from './techlanes.js'; // 📐 v228.108
import { ylIn } from './yjlearn.js'; // 🎯 v228.111
import { rcIn } from './routecard.js'; // 👥 v228.119
import { ssIn } from './seatsplit.js'; // 🔬 v228.120
import { lmIn as lmoIn } from './labmemo.js'; // 📌 v228.125
import { hwIn } from './hwatch.js'; import { kcIn } from './keychk.js'; import { shIn } from './srvhealth.js'; import { blIn } from './btclead.js'; import { ewIn } from './exitwho.js'; // 🔐🩺 v228.69
import { daIn } from './deskadd.js'; // ➕ v228.62
import { waitEndAt } from './waitlive.js'; // 📈 v228.14 끝난 대기 작전은 차트에서 없앰 (서버 end · 없으면 expiresAt)
import { dxIn } from './dainmix.js'; // 🤝 v228.102
import { stfIn } from './stf.js'; import { dhIn } from './crewnow.js'; // 📝 v228.89 // 🧠 v228.76
import { blIn as brlIn } from './barlow.js'; // 📉 v228.98
import { ubIn } from './unblock.js'; // 🚪 v228.97
import { ggIn } from './gridguard.js'; // 🛠 v228.106
import { wkIn } from './wgtkeep.js'; import { lmIn } from './learnmore.js'; // ⚖️📐 v228.92
import { mxIn } from './mixa.js'; // 🤝 v228.84
import { mrIn } from './mixre.js'; // 🤝 v228.100
import { sgIn as skIn } from './strong.js'; // 💪🎯 v228.91
import { hbIn } from './holdbook.js'; // 🔭🧱 v228.89
import { lcIn } from './lowconf.js'; // 🎚 v228.x 확신도로 막힌 매수 성적표
import { rlIn } from './risklearn.js'; // 🛡 v228.99
import { mbIn } from './morebuy.js'; // 🛒 v228.106
import { adIn } from './acedain.js'; // 📝 v228.126
import { s4In } from './strong4.js'; // 💪 v228.x
import { tuIn } from './tgtup.js'; // 🎯 v228.218
import { ybIn } from './yjbuy.js'; // 📒 v228.220
import { mfIn } from './meetfloor.js'; // 🛎 v228.x
import { tdIn } from './tidebar.js'; // 🌊 v228.x
import { abIn } from './abmeet.js'; // 🔎 v228.x
import { dgIn } from './dangol.js'; // 🎯 v228.x
import { upsIn } from './upshadow.js'; // 🏯 v228.x
import { csIn } from './candscene.js'; import { swIn } from './siwanup.js'; // 🚧📈 v228.x // 🔎🛡 v228.x 후보 고치기 · 장면 막기
import { mtIn } from './meettwo.js'; // 👯 v228.x
import { wfIn } from './wfloor.js'; import { agIn } from './aceaggr.js'; import { alIn } from './acelearn.js'; import { zcIn } from './scorezc.js'; // ⚖ v228.x // ⚖🗣 v228.x
import { dpIn } from './dainpass.js'; // 🏅 v228.175
import { slIn } from './stocklivectl.js'; // 🔴 v228.176 서버 주식 실전 상태 (카드)
import { sbIn } from './scorebonus.js'; // 🏅 v228.x
import { m3In } from './meet3.js'; import { dwIn } from './dupwait.js'; import { amIn } from './acemore.js'; import { awIn } from './amwait.js'; // ⏳ v228.127 // 👔 v228.111
import { tfIn } from './tgtfit.js'; // 🎯 v228.91
import { ahIn } from './acehk.js'; // 👔 v228.46
import { labIn } from './lab.js'; import { cwIn } from './labcw.js'; import { mjIn } from './labmj.js'; import { ehIn } from './labeh.js'; // 🧪 v228.79 B1 1차 출근
import { bmIn } from './labmeet.js'; // 🏛 v228.103 B1 연구실 회의실
import { rfIn } from './labrf.js'; import { qaIn } from './labqa.js'; // 🧮🩺 v228.92 B1 3차 출근
import { iaIn } from './labia.js'; import { hrIn } from './labhr.js'; import { tyIn } from './labty.js'; import { syIn } from './labsy.js'; // 🧪 v228.82 B1 2차 출근
import { ldIn } from './labdet.js'; // 🧪 v228.83 B1 직원 자세히 (서버 값 · 보기만)
import { pbTake } from './proofboard.js'; // 🧪 v228.92
import { rpIn } from './replay.js'; import { spIn as shpIn } from './shprune.js'; // ⏩🧹 v228.69

export const CHK_GIVEUP_MS = 60e3;
export const CHK_LONG = '서버 확인이 오래 걸려요 · 서버 보유가 0 이면 그만 기다려도 돼요 (SSH: sudo pt-srv-status)';
export const CHK_STALE = '☁️ 서버 확인을 그만 기다렸어요 · ⚙ 에서 ☁️ 서버 모드 켜기 (또는 이 폰으로 이어서)';
export const VMSG = Object.freeze({
  bar: '☁️ 서버가 매매 중 · 이 폰은 보기·조종만', viewOnly: '☁️ 서버가 매매 중 · 버튼은 서버로 보내요', enter: '☁️ 서버 모드가 켜져 있어 이 폰은 보기만 해요',
  stopAsk: '서버 근무를 끌까요? 보유 감시도 멈춰요', autoOff: '서버 오토를 멈출까요?', sellAsk: n => `서버가 ${n}을(를) 지금 팔까요?`,
  localLeft: n => `⚠ 이 폰 기록에 보유 ${n}개가 남은 채 서버 모드로 바뀌었어요 · 서버는 이 코인을 모르고 이 폰도 손절을 안 봐요 → 빗썸 앱에서 확인해 주세요`,
  onHeld: '☁️ 서버가 남긴 코인이 있어 켜지 않았어요 · 위 카드의 🆘 로 팔거나 빗썸 앱에서 정리한 뒤 \'이 폰으로 이어서 매매 (보유 0)\' 를 누르고 다시 켜 주세요',
  sosAsk: n => `🆘 이 폰에서 ${n}을(를) 시장가로 팔까요?`, sosAll: '🆘 서버가 알던 보유를 모두 시장가로 팔까요?', importBlock: '서버 모드에선 불러오기 안 돼요', exportNote: '폰 기록은 서버 모드 켠 때까지예요',
  offNoDay: '⚠ 서버가 끄기를 끝낸 뒤의 오늘 손익·매수 수를 못 받았어요 · 하루 손실 한도가 서버 손실을 모를 수 있어 새 매수를 멈춰 둡니다 (오늘 손익을 확인한 뒤 ▶ 새 매수 다시)',
});
// 🔄 v228.46 서버 토론 기여도 요약 dcb → 숫자만 (모르는 칸·글은 버림)
const dcbNums = o => { if (!o || typeof o !== 'object') return null; const r = {}; for (const k of ['n', 'g', 'p', 'mi', 's', 'o', 'bn', 'bs', 'rn', 'rs']) r[k] = Number.isFinite(+o[k]) ? +o[k] : 0; return r; };
export const dcbIn = d => (d && typeof d === 'object' && d.d30 ? { at: +d.at || 0, mode: ['auto', 'show', 'off'].includes(d.mode) ? d.mode : 'auto', k: Math.min(1, Math.max(0.25, +d.k || 1)), day: dcbNums(d.day) || dcbNums({}), d30: dcbNums(d.d30) } : undefined);
// 서버 보유 P → 이 폰 화면용 보유 (저장 안 함)
export const toPos = (p, mode = 'live') => ({ id: 'srv:' + p.m + (p.i ? '|' + p.i : ''), // 🤝 v228.32 같은 코인 두 몫은 줄 id 따로
   market: p.m, name: p.n || String(p.m).replace(/^KRW-/, ''), qty: +p.q || 0, entry: +p.e || 0, cost: (+p.q || 0) * (+p.e || 0), stop: +p.s || 0, initStop: +p.s || 0, target: +p.tg || 0, via: p.via || 'meet', openedAt: +p.o || Date.now(), mode, srv: true, ...(p.add ? { adding: true } : {}), ...(+p.t1 > 0 ? { tp1Px: +p.t1 } : {}), ...(Array.isArray(p.dc) && p.dc.some(v => +v > 0) ? { dcaPx: p.dc.map(Number).filter(v => v > 0).slice(0, 2) } : {}), ...(Array.isArray(p.ys) && +p.ys[0] > 0 && +p.ys[1] > 0 ? { dk: { ys: { s: +p.ys[0], s0: +p.ys[1], ...(p.ys[2] ? { a: 1 } : {}) } } } : {}), ...(+p.mt?.L > 0 ? { mft: { L: +p.mt.L, act: p.mt.a ? 1 : 0, t0: +p.mt.t0 || 0 } } : {}), ...(Array.isArray(p.lk) && +p.lk[0] > 0 ? { dlk: { lsv: +p.lk[0], X: +p.lk[1] || 0.7, act: p.lk[2] ? 1 : 0 } } : {}), ...(Array.isArray(p.tl) && +p.tl[0] > 0 ? { tl: { px: +p.tl[0], qty: +p.tl[1] || 0 } } : {}), ...(Array.isArray(p.da) && +p.da[0] > 0 && +p.da[1] > 0 && +p.da[2] > 0 ? { dka: { n: Math.round(+p.da[0]), a0: +p.da[1], a1: +p.da[2] } } : {}), ...(p.sc ? { scalp: true } : {}), ...(+p.is > 0 ? { initStop: +p.is } : {}), ...(+p.mx > 0 ? { maxMin: +p.mx } : {}), ...(p.ck ? { checked: true } : {}), ...(+p.tr > 0 ? { trailPct: +p.tr } : {}), ...(p.rn ? { ran: true } : {}), ...(Array.isArray(p.pl) && ['a', 'b', 'c'].includes(p.pl[0]) && +p.pl[1] > 0 ? { pl: { k: p.pl[0], s: +p.pl[1], ...(+p.pl[2] > 0 ? { x: +p.pl[2] } : {}) } } : {}) }); // 🔒 v228.66 서버와 같은 규칙 글 (예전 서버면 예전대로) // ➕ v228.62 // 🛑 v228.47 학습 손절 // 📈 v228.9 t1 1차 익절 · dc 추가 매수 (차트 선)
// 📈 v228.9 서버 대기 작전 wt → 폰 차트 (sp·tp 계획 손절·익절 · tch 닿은 뒤 최저가 · at ATR %) · 없는 칸은 그냥 없음 (예전 서버)
export const waitIn = w => {
  const { sp, tp, tch, at, ...o } = w; // end: 📈 v228.14 서버가 센 끝나는 시각 (그대로 둠)
  const plan = +sp > 0 || +tp > 0 ? { ...(+sp > 0 ? { stop_price: +sp } : {}), ...(+tp > 0 ? { target_price: +tp } : {}) } : null;
  return { ...o, ...(plan ? { plan } : {}), ...(+tch?.low > 0 ? { touch: { low: +tch.low } } : {}), ...(+at > 0 ? { atrPct: +at } : {}), srv: true };
};
export const bwIn = a => (Array.isArray(a) ? a : []).filter(b => b && typeof b.m === 'string' && /^KRW-[A-Z0-9]{1,20}$/.test(b.m) && +b.lv > 0).slice(0, 11).map(b => ({ m: b.m, name: String(b.name || b.m.slice(4)), k: b.k === 'reb' ? 'reb' : 'dip', lv: +b.lv, ...(+b.lv2 > 0 ? { lv2: +b.lv2 } : {}), ...(+b.px > 0 ? { px: +b.px } : {}), ...(Number.isFinite(+b.rsi) && b.rsi != null ? { rsi: +b.rsi } : {}), ...(+b.at > 0 ? { at: +b.at } : {}) }));
// 낙관적 화면: 누른 버튼 → 바로 바뀔 run · 서버 답이 오면 서버가 이김
export function optimistic(run, cmd, arg) {
  const r = { ...(run || {}) };
  if (cmd === 'start') r.on = true; else if (cmd === 'stop') r.on = false;
  else if (cmd === 'pause') r.kill = true; else if (cmd === 'resume') r.kill = false;
  else if (cmd === 'auto') { r.auto = !!arg?.on; if (r.auto) r.on = true; }
  return r;
}
const FWD = new Set(UI_FWD);
const RESUME_ASK = '이 폰에서 다시 매매할까요? (서버 모드는 꺼져 있어요 · 서버가 팔지 않았을 수 있어요)';
const RESUME_ASK2 = '이 폰은 보유 0 으로 시작해요 (예전 폰 보유는 되살리지 않아요 · 빗썸 앱에서 코인을 확인해 주세요). 이어서 할까요?';
// 🔧 v228 'ON = 0개일 때만': 서버가 코인을 남긴 채 꺼짐 → 이 폰은 그 코인을 맡지 않음 (넘기기 없음) · 🆘 로 팔거나 빗썸 앱에서 정리
const RESUME_LEFT = n => `서버가 남긴 보유 ${n}개는 이 폰이 맡지 않아요 (손절·목표를 아무도 안 봐요) → 위 🆘 로 팔거나 빗썸 앱에서 정리해 주세요. 이 폰은 보유 0 으로 시작할까요?`;
// 서버가 코인을 가진 채 꺼졌나 (쉼 · 보유 0 이 아님)
export const srvHeld = m => !!(m && (+m.held > 0 || (m.forced && !m.parked)));
// 🔧 v228 3회차: 펜스가 꺼졌는데 서버 상태를 모름(답 없음 · 서버 프로그램이 죽은 채 pt-fence off --force) 또는 서버가 아직 켜짐이라 함 = 서버 코인이 남았을 수 있음 → 보유 카드
export const srvMaybeHeld = m => m == null || srvHeld(m) || m.on === true || m.mode === 'on';
export const RECS_KEY = 'pt.srvRecs';
// 🔧 v228 2회차: 마지막으로 받은 서버 보유 (앱을 다시 열었는데 서버가 답이 없을 때 🆘 카드가 쓸 것) · { sid, at, pos }
export const POS_KEY = 'pt.srvPos';
const posGet = ls => { try { const o = JSON.parse(ls?.getItem(POS_KEY) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const posPut = (ls, patch) => { try { ls?.setItem(POS_KEY, JSON.stringify({ sid: '', at: 0, pos: [], ...(posGet(ls) || {}), ...patch })); } catch { /* 메모리만 */ } };
export function loadSrvPos(ls, sid = '') { try { const o = JSON.parse(ls?.getItem(POS_KEY) || 'null'); return o && Array.isArray(o.pos) && (!sid || sid === '?' || !o.sid || o.sid === sid) ? o : null; } catch { return null; } }
// 🔧 v228 z1회차: 마지막으로 받은 서버 하루 장부 { d, t, ai, real, start } (끄기 뒤 이어받기 · 앱이 다시 열려도)
export const DAY_KEY = 'pt.srvDay';
export const kstToday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// 서버 하루 장부가 오늘 것이면 이 폰 하루 장부로 (더 조심스러운 쪽: 손익은 작은 쪽 · 매수 수·AI 비용은 큰 쪽) · 아니면 그대로
export function carryDay(st, srv, today) {
  if (!st || !srv || typeof srv !== 'object' || !srv.d || srv.d !== today) return false;
  const same = st.day && st.day.date === today ? st.day : null, f = v => (Number.isFinite(+v) ? +v : 0);
  st.day = { ...(same || {}), date: today, realized: Math.min(same ? f(same.realized) : Infinity, f(srv.real)), trades: Math.max(same ? f(same.trades) : 0, f(srv.t)), aiKRW: Math.max(same ? f(same.aiKRW) : 0, f(srv.ai)), ...(Math.max(same ? f(same.aiTrue) : 0, f(srv.at)) > 0 ? { aiTrue: Math.max(same ? f(same.aiTrue) : 0, f(srv.at)) } : {}) /* 💸 v228.41 큰 쪽 · 초기화로 안 줄어듦 */, startEquity: f(same?.startEquity) || f(srv.start), blocked: same?.blocked || '' };
  for (const k of ['s2', 'code', 'cl', 'nm', 'hunt', 'desk']) { const v = Math.max(same ? f(same[k]) : 0, Math.max(0, Math.round(f(srv[k])))); if (v > 0) st.day[k] = v; else delete st.day[k]; } // 🔧 z3회차: 길별 하루 매수 수도 큰 쪽
  // 🔧 v228 z5회차: 다른 길·곁 일 하루 수 (fast·lead·cs·aiSide …) 도 큰 쪽 · 어젯밤 넘어온 보유 몫(carry)은 실현 손익을 가져온 쪽 것 · 코인별 다시 사기 수는 큰 쪽
  const ln = srv.ln && typeof srv.ln === 'object' ? srv.ln : {};
  for (const [k, x] of Object.entries(ln)) { if (['date', 'trades', 'realized', 'aiKRW', 'startEquity', 'blocked', 'carry'].includes(k) || !/^[A-Za-z][A-Za-z0-9]{0,15}$/.test(k)) continue; const v = Math.max(same ? f(same[k]) : 0, Math.max(0, f(x))); if (v > 0) st.day[k] = v; }
  const fromSrv = !same || f(srv.real) <= f(same.realized);
  const carry = fromSrv ? f(srv.carry) : f(same?.carry);
  if (carry) st.day.carry = carry; else delete st.day.carry;
  if (srv.re && typeof srv.re === 'object') {
    const n = st.reDay?.d === today && st.reDay.n && typeof st.reDay.n === 'object' ? { ...st.reDay.n } : {};
    for (const [m, x] of Object.entries(srv.re)) if (/^KRW-[A-Z0-9]{1,20}$/.test(m)) n[m] = Math.max(f(n[m]), Math.max(0, Math.round(f(x))));
    st.reDay = { d: today, n };
  }
  return true;
}
// 이 폰 기록을 보유 0 으로 (끄기 뒤 · 팔지 않고 꺼진 뒤 이어서) · 오토 끔 · 주문 기록 · 승인 카드 지움 (날짜별 손익은 그대로 · 끄기 뒤엔 서버의 오늘 장부를 이어받음)
export function resetLocal(S, { kill = null, day = null, today = '' } = {}) {
  const st = S.state();
  st.positions = []; st.orderIntents = []; st.pending = null; if (Array.isArray(st.waits)) st.waits = [];
  if (day) carryDay(st, day, today);
  if (st.auto && typeof st.auto === 'object') st.auto = { ...st.auto, on: false };
  if (kill != null) st.kill = !!kill;
  S.saveState(st);
  return st;
}

export function makeViewer({ engine, ui, doc = globalThis.document, esc = s => String(s ?? ''), render = () => {}, pushLog = () => {}, logAt = null, toast = () => {}, tgMute = () => {}, du = null, ls = globalThis.localStorage, dev = 'phone',
  confirm = q => globalThis.confirm(q), now = () => Date.now(), fetchImpl = (...a) => globalThis.fetch(...a), setI = setInterval, setT = setTimeout, LP = LivePrices, onLeave = () => {}, keepAwake = () => {}, onOutcome = () => {}, onViewData = () => {}, lastRes = () => null, appV = '', appUrgent = APP_URGENT, reload = null } = {}) {
  const V = { on: false, sid: '', M: { pos: [], run: {}, day: {}, mode: {} }, pend: null, sos: 'off', net: { phone: true, relay: true }, alert: null, wz: null, stale: null, offMsg: '', offProg: '', finishing: false, busy: '', lastHealthAt: 0, playing: false, workers: new Set(), prices: null, flushing: false, flushAt: 0, lastRender: 0, switching: false, checking: false, fenceAt: 0, unk: 0, visAt: 0, lastWatchAt: 0, sellOn: false, jSince: 0, jLocal: null };
  const cfg = () => engine.cfg || {};
  // 🔧 v228b 검사: 서버가 '모드 꺼짐' 이라고 하면 (hi · snap · mode) 펜스로 확인 → 꺼졌으면 보기만을 그만둠 (아무도 매매 안 하는 틈 막기)
  // 👀 v228.262 아이폰이 앱이 돌아온 뒤에도 '숨김' 이라고 잘못 알려 줄 때가 있음 → 만짐·그려짐(rAF)·focus 가 있으면 보이는 것으로 봄 (안 그러면 다시 잇기를 영영 안 함)
  let hideAt = 0, seenAt = 0;
  const hid = () => !!doc?.hidden && !(seenAt > hideAt + 1500);
  const seen = why => { const was = hid(); seenAt = now(); if (was && !hid() && V.on) { link.resume(why); woke(now()); syncEngine(); recheck(); pullJournalSoon(1500); paint(); } };
  const link = makeLink({ cfg, dev, fetchImpl, now, ls, du, hidden: hid, onFrame: (f, m) => frame(f, m), onBacklog: p => backlog(p), onHi: d => { V.M.mode = d.mode || V.M.mode; V.newVer = String(d?.newVer || ''); if (d.mode && d.mode.on === false) recheck(); pullJournalSoon(1500); }, onStatus: () => {} });
  // 🐞 v228.16 서버가 '새 앱 있음(newVer)' 이고 그 버전이 이 폰 버전과 같으면 '🆕 새 앱 받기' 를 대신 보냄
  // 🔄 v228.35 서버가 알려 주는 바쁜 이유(st.bz)를 30초마다 봄 → 회의·결재·주문·대기 처리가 없을 때만 · 20분 넘게 회의·결재면 그래도 (주문 중엔 절대 안 함) · srvupd.js
  //  이 폰이 끄는 중·바꾸는 중·0 기다림·끄기 확인 중이면 안 보냄 · 보기 모드(V.on)일 때만 · 보낸 뒤 서버 버전(st.v)이 바뀔 때까지 칩 '🔄 서버 새 버전으로 바꾸는 중'
  const srvUpd = makeSrvUpd({ appV, ls, now, urgent: () => appUrgent, checkMs: 5e3 /* 🔄 v228.262 회의 사이 짧은 틈도 잡게 */, log: t => { try { pushLog('SYS', t); } catch { /* 기록만 */ } }, local: () => !!(loadOn(ls).offing || V.switching || V.finishing || V.wz || V.checkOff), send: () => link.cmd('update', {}) });
  // 🔄 v228.35 이 연결의 hi 뒤 snap(또는 이어 받기)이 와서 서버 바쁨(bz)을 지금 값으로 알 때만 (hi 는 snap 보다 먼저 옴 · 예전 bz·빈 bz 로 회의 중에 보내던 것)
  //  bz 칸이 아예 없는 snap = 예전 서버 (그때만 undefined)
  function autoUpdGo() { if (!V.on || !appV) return; try { const ls1 = link.status(); if (!ls1.conn || !(ls1.syncAt > 0)) return; srvUpd.step({ ...suVer(V.newVer, V.M.v, appV), bz: 'bz' in V.M ? V.M.bz : undefined, v: V.M.v }); } catch { /* 다음에 */ } }
  // ☁️ v228.3 끊긴 동안 회의 기록: 서버 대화 기록(/srv/console)에서 마지막으로 본 뒤의 줄을 받아 제 시각 자리에 (말풍선·소리 없음)
  //  conAt = 이 폰이 본 서버 말의 마지막 시각 (실시간 say 프레임으로도 올림) · 예전 서버(길 없음)면 조용히 넘어감 (밀린 프레임 say 로만)
  const CON_KEY = 'pt.srvConAt';
  const logAt1 = (w, t, at) => { try { return logAt ? logAt(w, t, at) : (pushLog(w, t), true); } catch { return false; } };
  const conGet = () => { try { return +JSON.parse(ls?.getItem(CON_KEY) || 'null')?.at || 0; } catch { return 0; } };
  let conAt = conGet(), conSaved = 0, conBusy = false;
  const conSee = (at, force = false) => { if (!(+at > conAt)) return; conAt = +at; const t = now(); if (!force && t - conSaved < 15e3) return; conSaved = t; try { ls?.setItem(CON_KEY, JSON.stringify({ at: conAt })); } catch { /* 메모리만 */ } };
  async function pullConsole() {
    if (!V.on || conBusy || hid()) return 0;
    conBusy = true;
    try {
      const since = conAt > 0 ? conAt : now() - SL.conFirstMs;
      const r = await link.get(`console?since=${Math.floor(since)}`);
      const list = r?.j?.ok && Array.isArray(r.j.list) ? r.j.list : null;
      if (!list || !V.on) return 0;
      let n = 0, top = conAt;
      for (const x of list.slice(-SL.conMax)) {
        if (!x || typeof x.who !== 'string' || typeof x.text !== 'string' || !(+x.t > since)) continue;
        if (logAt1(x.who, x.text, +x.t)) n++;
        top = Math.max(top, +x.t);
      }
      conSee(top, true);
      if (n) renderSoon();
      return n;
    } catch { return 0; } finally { conBusy = false; }
  }
  function logSays(frames) {
    let n = 0;
    for (const f of frames || []) {
      if (f?.t !== 'ui' || f.d?.f !== 'say' || !Array.isArray(f.d.a)) continue;
      const [w, t] = f.d.a;
      if (typeof w === 'string' && typeof t === 'string' && logAt1(w, t, +f.at || 0)) { n++; conSee(+f.at || 0); }
    }
    if (n) renderSoon();
    return n;
  }
  // ☁️ v228.6 '모든 내용을 폰에도': 화면이 읽는 기록을 서버 것으로 (화면용 · 메모리만 · 바뀐 것만 · 📶 'd')
  let vdT = null;
  const vdSoon = () => { renderSoon(); if (vdT) return; vdT = setT(() => { vdT = null; if (V.on) { try { onViewData(); } catch (e) { console.error(e); } } }, 400); }; // 받은 기록으로 기록 탭 등 다시 그림 (여러 기록이면 한 번)
  const vd = makeViewData({ link, S, du, now, setT, setI, hidden: () => !!hid(), isOn: () => V.on, renderSoon: vdSoon, wait: ms => new Promise(r => setT(r, ms)), capMB: () => cfg().vdCap });
  const pullConsoleSoon = (ms = 1500) => { try { setT(() => { pullConsole().catch(() => {}); }, ms); } catch { /* 시험 */ } };
  const slog = sosLog(ls);
  const gate = makeViewGate({ armed: () => V.sos === 'arm', dev, now });
  // 🔧 v228 2회차: 서버가 코인을 가진 채 꺼짐 → 이 폰은 팔기·취소만 (맡기 전까지 사지 않음)
  const heldGate = makeViewGate({ armed: () => !!V.stale?.held, dev, now });
  const heldList = () => (V.stale?.held || []);

  // ── 화면용 엔진 값 (저장 안 함: leaseHold 'srv' → store 가 state 를 안 씀)
  function syncEngine() {
    const M = V.M, st = engine.st;
    const mode = cfg().mode === 'hand' ? 'hand' : cfg().mode === 'live' ? 'live' : 'dry';
    st.positions = (M.pos || []).map(p => toPos(p, mode)); { const seen = new Set(); for (const [k, p] of st.positions.entries()) { if (seen.has(p.id)) p.id += '|' + k; seen.add(p.id); } } // 🤝 v228.32 예전 서버 snap 이 같은 코인 두 몫을 i 없이 보내도 줄 id 가 겹치지 않게
    const run = V.pend ? V.pend.run : M.run || {};
    st.kill = !!run.kill;
    st.killWhy = run.kill && run.why && typeof run.why === 'object' ? run.why : null; // ⏸ v228.34 서버 자동 멈춤 이유 (버튼 아래)
    st.auto = run.auto ? { ...(st.auto?.on ? st.auto : {}), on: true, bought: st.auto?.bought || 0, maxBuys: st.auto?.maxBuys ?? null } : null;
    st.pending = null; st.orderIntents = [];
    if (Array.isArray(M.wc)) st.watch = { ...(st.watch && typeof st.watch === 'object' ? st.watch : {}), coins: M.wc.filter(c => c && typeof c.m === 'string' && /^KRW-[A-Z0-9]{1,20}$/.test(c.m)).slice(0, 6).map(c => ({ m: c.m, name: String(c.name || '') })) }; // ☁️ v228.7 서버 SIM 코인 (폰에 남은 옛 SIM 칩 대신) · 🔧 v228.10 wc 가 없는 예전 서버면 폰 코인 그대로 (비우면 차트에 비트코인만)
    st.waits = (Array.isArray(M.wt) ? M.wt : []).filter(w => w && typeof w.market === 'string' && +w.entry > 0 && !(now() > waitEndAt(waitIn(w)))).map(waitIn); // ☁️ v228.4 서버 대기 작전 (보기만 · 폰 엔진은 멈춰 있어 안 삼)
    // 📈 v228.9 🐘 큰 코인 눌림·반등 대기 (예전 서버면 없음 → undefined · 폰이 직접 봄) · 결재 대기 칩 (st.pending 은 늘 null: 이 폰은 결재 안 함)
    st.bw = Array.isArray(M.bw) ? bwIn(M.bw) : undefined;
    st.spView = M.sp ? spIn(M.sp) : undefined; // 🎯 v228.51 서버의 시완 통과 순서 (📋 장치 현황판 · 예전 서버면 없음)
    st.brl = brlIn(M.brl) || undefined; // 📉 v228.98 (서버 값 · 화면용)
    st.gg = ggIn(M.gg) || undefined; // 🛠 v228.106 그리드 지키기 (서버 값 · 화면용)
    st.ub = ubIn(M.ub) || undefined; // 🚪 v228.97 회의 막힘 풀기 (서버 값 · 화면용)
    st.wk = wkIn(M.wk) || undefined; st.lm = lmIn(M.lm) || undefined; // ⚖️📐 v228.92 (서버 값 · 화면용)
    st.sf = stfIn(M.sf) || undefined; // 🧠 v228.76 1층 모델 (서버 값 · 화면용)
    st.mx = mxIn(M.mx) || undefined; // 🤝 v228.84 코드+Haiku 해석 (서버 값 · 화면용)
    st.mr = mrIn(M.mr) || undefined; // 🤝 v228.100 합의·재정리 (서버 값 · 화면용)
    st.sk = skIn(M.sk) || undefined; // 💪🎯 v228.91 강한 코인 · 유진 막힘 이유 (서버 값 · 화면용)
    st.tp = M.tp === 1 ? 1 : undefined; // 📈 v228.89 민재 코드 승격 (서버 값 · ⚙ 👥 표)
    st.dx = dxIn(M.dx) || undefined; // 🤝 v228.102 다인 코드+하이쿠 같이 (서버 값 · 화면용)
    st.dh = dhIn(M.dh) || undefined; // 📝 v228.89 다인 계획 (서버 값 · ⚙ 👥 표)
    st.mb = mbIn(M.mb) || undefined; // 🛒 v228.106 매수 횟수 늘리기 (서버 값 · 화면용)
    st.ad = adIn(M.ad) || undefined; // 📝 v228.126 다인·승우 더 사기 (서버 값 · 화면용)
    st.awView = awIn(M.amw) || undefined; // ⏳ v228.127 👔 승우 조건 주문 (서버 값 · 대기 목록·차트 선)
    st.s4 = s4In(M.s4) || undefined; // 💪 v228.x 압도적 합의 매수 (서버 값 · 화면용)
    st.slView = slIn(M.sl) || undefined; // 🔴 v228.176 서버 주식 실전 상태 (켜짐·켜는 단계·토스 확인·막힘 · 키 없음 · 예전 서버면 없음)
    st.dp = dpIn(M.dp) || undefined; // 🏅 v228.175 고득점 다인 통과 한 줄 (서버 값 · 화면용)
    st.sb = sbIn(M.sb) || undefined; // 🏅 v228.x 점수 가산 한 줄 (서버 값 · 화면용)
    st.ups = upsIn(M.ups) || undefined; // 🏯 v228.x 업비트 그림자 (서버 값)
    st.dg = dgIn(M.dg) || undefined; // 🎯 v228.x 유진 단골 10 (서버 값)
    st.zc = zcIn(M.zc) || undefined; // ⚖ v228.x 점수 영점 (서버 값 · 📉 점수 진단)
    st.mt = mtIn(M.mt) || undefined; // 👯 v228.x 한 회의에서 2개 사기 (서버 값)
    st.wf = wfIn(M.wf) || undefined; // ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 (서버 값)
    st.ag = agIn(M.ag) || undefined; // 🔥 v228.x 승우 공격 (서버 값 · 숫자 5개)
    st.al = alIn(M.al) || undefined; // 📈 v228.x 승우 결재 성적표 (서버 값)
    st.ab = abIn(M.ab) || undefined; // 🔎 v228.x 회의 관문 현황 (서버 값 · 화면용)
    st.sw = swIn(M.sw) || undefined; // 🚧📈 v228.x 흔들림 거르기 · 장면 기대 수익 (서버 값 · 🎲 카드)
    st.cs = csIn(M.cs) || undefined; // 🔎🛡 v228.x 후보 고치기 · 장면 막기 (서버 값 · 🎲 카드)
    st.yb = ybIn(M.yb) || undefined; // 📒 v228.220
    st.tu = tuIn(M.tu) || undefined; // 🎯 v228.218 태오 목표 올리기 연습 (서버 값 · 화면용)
    st.mf = mfIn(M.mf) || undefined; // 🛎 v228.x 회의 매수 바닥 · 깔때기 (서버 값 · 화면용)
    st.td = tdIn(M.td) || undefined; // 🌊 v228.x 상승장 회의 기준 완화 (서버 값 · 화면용)
    st.dwx = dwIn(M.dwx) || undefined; // ⏳⏳ v228.137 작전 겹침 ×1.5 (서버 값 · 화면용)
    st.m3 = m3In(M.m3) || undefined; // 👔 v228.x 회의 매수 늘리기 3가지 (서버 값 · 화면용)
    st.am = amIn(M.am) || undefined; // 👔 v228.111 승우 매수 늘리기 (서버 값 · 화면용)
    st.rl = rlIn(M.rl) || undefined; // 🛡 v228.99 리스크팀 규칙 성적 (서버 값 · 화면용)
    st.lcb = lcIn(M.lcb) || undefined; // 🎚 v228.x 확신도로 막힌 매수 성적표 (서버 값 · 화면용)
    st.hb = hbIn(M.hb) || undefined; // 🔭🧱 v228.89 관망 성적표 · 저항 완화 연습 (서버 값 · 화면용)
    st.tf = tfIn(M.tf) || undefined; // 🎯 v228.91 목표가 맞추기 (서버 값 · 화면용)
    st.pg = typeof M.pg === 'string' ? M.pg.slice(0, 200) : undefined; // 🧪 v228.181 맛보기 성적표 (서버 값 · 화면용)
    st.ah = ahIn(M.ah) || undefined; // 👔 v228.46 승우 Haiku (서버 값 · 화면용)
    st.plView = M.pk ? plIn(M.pk) : undefined; // 🔒 v228.66 서버의 보유 이익 잠금 (📋)
    st.sfxView = Array.isArray(M.sfx) ? M.sfx.filter(x => typeof x === 'string').slice(0, 2).map(x => x.slice(0, 600)) : undefined; // 🔒🪜 v228.179 서버의 번 돈 지키기 · 길 크기 사다리 (📋)
    st.tlView = M.tl ? tlIn(M.tl) || undefined : undefined; // 📐✅📈 v228.70 서버의 추세선 묶음 (📋 · 차트 선)
    st.kcView = M.kc ? kcIn(M.kc) : undefined; st.shView = M.sh ? shIn(M.sh) : undefined; st.blView = M.bl ? blIn(M.bl) : undefined; st.tkView = M.tk ? tkIn(M.tk) : undefined; /* 📐 v228.108 */ st.ylView = M.yl ? ylIn(M.yl) : undefined; /* 🎯 v228.111 */ st.rcView = M.rc ? rcIn(M.rc) : undefined; /* 👥 v228.119 */ st.ssView = M.ss ? ssIn(M.ss) : undefined; /* 🔬 v228.120 */ st.lmoView = M.lmo ? lmoIn(M.lmo) : undefined; /* 📌 v228.125 */ st.xwView = M.xw ? ewIn(M.xw) : undefined; st.edView = M.ed ? edIn(M.ed) : undefined; /* 🩺 v228.89 */ /* 🔗🧑‍⚖ v228.69 */ // 🔐🩺 v228.69 서버의 키 점검 · 서버 건강 (📋)
    st.daView = M.da ? daIn(M.da) : undefined; // ➕ v228.62 서버의 유진 추가 매수 (📋)
    st.drView = M.dr ? drIn(M.dr) : undefined; // 🎯 v228.50 서버의 유진 결과 셈 (📋 · 예전 서버면 없음)
    st.dcb = dcbIn(M.dcb); // 🔄 v228.46 토론 기여도 요약 (카드·장치 현황판)
    st.hwView = hwIn(M.hw); // 🩺 v228.133 서버의 고장 알림 (시세 연결 · AI 키 · 예전 서버면 [])
    st.rgView = typeof M.rg === 'string' && /^🧭 [가-힣]{3}$/.test(M.rg) ? M.rg : ''; // 🧭 v228.46 서버 시장 상황 칩
    st.gwView = gwIn(M.gw); // 🔓 v228.89 서버 문턱의 💱 · 🔓 기준 문장 (예전 서버면 undefined → 폰 기록으로)
    st.nrView = M.nr ? nrIn(M.nr) || undefined : undefined; // 🔓 v228.89 서버의 노이즈 손절 위험 풀기 진행 (🚧 카드)
    st.rckView = M.rck ? rpIn(M.rck) || undefined : undefined; // ⏩ v228.69 서버의 과거 기록 검사 (📋 · 예전 서버면 없음)
    st.pbView = M.pb ? pbTake(M.pb) || undefined : undefined; // 🧪 v228.92 서버의 연습 중인 길
    st.shpView = M.shp ? shpIn(M.shp) || undefined : undefined; // 🧹 v228.69 서버의 그림자 정리 후보 (📋)
    st.auView = typeof M.au === 'string' ? M.au.slice(0, 1500) : undefined; // ⏳📊📝 v228.67 서버의 승우 승인률 세 줄
    st.dlkView = typeof M.dlk === 'string' ? M.dlk.slice(0, 800) : undefined; // 🔒📏 v228.64 서버의 유진 이익 잠금 · 길별 학습 목표 줄
    st.dscView = scOk(M.dsc); // 🧠 v228.70 서버의 유진 점수 줄
    st.drgView = drOk(M.drg); // 📉 v228.53 서버의 유진 상황별 신호 줄
    st.i4View = i4Ok(M.i4); // 📊 v228.70 서버의 새 지표 4개 줄
    st.wnView = wnIn(M.wn); // 🌍 v228.89 서버의 📡 감시 개수 · 마지막 바이낸스 시세 (예전 서버면 undefined)
    st.lbView = M.lb && typeof M.lb === 'object' ? { cw: cwIn(M.lb.cw), mj: mjIn(M.lb.mj), eh: ehIn(M.lb.eh) } : undefined; if (M.lb && typeof M.lb === 'object') { try { labIn(M.lb.s); } catch { /* 그림만 */ } } // 🧪 v228.79 서버의 B1 직원 상태 · 📋 줄
    st.lb2View = M.lb2 && typeof M.lb2 === 'object' ? { ia: iaIn(M.lb2.ia), hr: hrIn(M.lb2.hr), ty: tyIn(M.lb2.ty), sy: syIn(M.lb2.sy) } : undefined; // 🧪 v228.82 서버의 B1 이안·하람·태윤·소율 📋 줄 · 🧯 보고
    st.lbmView = M.lbm && typeof M.lbm === 'object' ? bmIn(M.lbm) : undefined; // 🏛 v228.103 서버의 B1 연구실 회의실 (게시판 · 마지막 회의)
    st.lb3View = M.lb3 && typeof M.lb3 === 'object' ? { rf: rfIn(M.lb3.rf), qa: qaIn(M.lb3.qa) } : undefined; // 🧮🩺 v228.92 서버의 B1 규리·보미 📋 줄
    if (!V.ldc || V.ldc.ld !== M.ld || V.ldc.t !== M.ldt) V.ldc = { ld: M.ld, t: M.ldt, v: M.ld && typeof M.ld === 'object' ? ldIn(M.ld, M.ldt) || undefined : undefined }; // 🧪 v228.83 서버의 B1 직원 자세히 (말풍선 누르면) · 시각은 ldt · 바뀐 때만 다시 다듬음
    st.ldView = V.ldc.v;
    st.yjmView = yjmOk(M.yjm); // 🟢📦 v228.68 서버의 유진 종류 증명 · 자리 두 줄
    st.sgView = M.sg ? sgIn(M.sg) : undefined; // 🟠🏜 v228.43 서버의 쉼 절반 매수 · 가뭄 모드 (📋 장치 현황판 · 예전 서버면 없음)
    st.wbView = wbIn(M.wb); // ⏳ v228.52 서버의 대기 매수 (예전 서버면 없음 → null)
    st.pdView = M.pd && typeof M.pd.m === 'string' && /^KRW-[A-Z0-9]{1,20}$/.test(M.pd.m) ? { market: M.pd.m, name: String(M.pd.n || M.pd.m.slice(4)), ...(+M.pd.px > 0 ? { price: +M.pd.px } : {}), ...(+M.pd.s > 0 ? { stop: +M.pd.s } : {}), ...(+M.pd.t > 0 ? { target: +M.pd.t } : {}) } : null; // ⏳ v228.52 서버 결재 값 (결정 카드)
    st.day = { ...(st.day || {}), ...(typeof M.day?.d === 'string' && M.day.d ? { date: M.day.d } : {}), realized: +M.day?.real || 0, trades: +(M.day?.t ?? M.day?.n) || 0, startEquity: +M.day?.start || st.day?.startEquity || 0, ...(Number.isFinite(+M.day?.ai) && M.day?.ai != null ? { aiKRW: +M.day.ai } : {}), ...(M.day && typeof M.day === 'object' ? { aiTrue: +M.day.at > 0 ? +M.day.at : 0 } : {}) }; // 💸 v228.41 서버의 오늘 진짜 AI 사용 (없으면 0 · 어제 값이 남지 않게) // 🐞 v228.18 서버의 오늘 AI 비용·날짜·매수 수 (예전엔 폰에 남은 예전 AI 비용이 메뉴 칩에 보였음)
    keepDay();
    if (M.acct && +M.acct.at > 0 && Number.isFinite(+M.acct.total) && Number.isFinite(+M.acct.krw)) st.acct = { at: Math.min(+M.acct.at, now()), krw: +M.acct.krw, coin: +M.acct.coin || 0, total: +M.acct.total, n: +M.acct.n || 0, ...(M.acct.est ? { est: 1 } : {}) }; // 💰 v228.34 서버의 빗썸 계좌 → 원화·자산 칸
    if (Number.isFinite(+M.cash) && M.cash != null) st.cash = +M.cash;
    try { V.prices?.set(st.positions.map(p => p.market)); } catch { /* 시세만 */ }
  }
  function renderSoon() { const t = now(); if (t - V.lastRender < 200) return; V.lastRender = t; try { render(); } catch (e) { console.error(e); } }
  // 🔧 v228.295 회의 표시가 3분 넘게 새 소식이 없으면 '대기 중' 으로 (끝났다는 신호를 못 받은 것)
  const MEET_MS = 180e3; let stN = 0, playN = 0;
  function stageSeen(on) { const k = ++stN; if (on) try { setT(() => { if (k === stN && V.on) idleOffice(); }, MEET_MS)?.unref?.(); } catch { /* 화면만 */ } }
  function idleOffice() { callUi('stage', ['', -1]); for (const w of [...V.workers]) callUi('busy', [w, false]); }
  const callUi = (f, a, { quiet = false } = {}) => {
    if (!FWD.has(f) || typeof ui[f] !== 'function') return;
    if (f === 'result' && V.resSeen && !Array.isArray(a?.[0]?.board)) return; // ☁️ v228.7 점수판 뺀 것(runner)이 받은 후보를 지우지 않게 (st 'res' 가 곧 옴)
    if (f === 'stage' && Array.isArray(a)) stageSeen(+a[1] >= 0);
    if (f === 'busy' && Array.isArray(a)) { if (a[1]) V.workers.add(String(a[0])); else V.workers.delete(String(a[0])); }
    if (quiet && (f === 'fx' || f === 'alert')) return; // 소리·진동은 마지막 것만
    const aa = Array.isArray(a) ? a : [];
    if (f === 'sellMeet') V.sellOn = !!aa[0];
    try { ui[f](...aa); } catch (e) { console.error(e); }
  };
  // ☁️ v228.7 서버의 마지막 회의 결과 (점수판 위 8줄) → 폰 (차트 탭 '후보' 칩 · 최근 분석 후보) · 폰이 가진 것보다 새 것만
  //  runner 는 ui 'result' 의 점수판을 버림 → st 'res' · snap office.res 로 받음 · 그걸 받은 뒤엔 점수판 없는 ui 'result' 로 덮지 않음
  function takeRes(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.board)) return false;
    const sat = +r.sat || 0; if (!(sat > 0)) return false;
    V.resSeen = true;
    let loc = null; try { loc = lastRes(); } catch { loc = null; }
    const locAt = loc && typeof loc === 'object' ? (+loc.sat || (Array.isArray(loc.board) && loc.board.length ? +loc.at || 0 : 0)) : 0;
    if (sat <= Math.max(+V.resAt || 0, locAt)) return false;
    V.resAt = sat;
    callUi('result', [r]); return true;
  }
  function applyState(f) {
    const d = f.d || {};
    if (f.t === 'st') { Object.assign(V.M, d); if (d.pos && V.M.snapAt) keepPos(); if (d.run && V.pend && V.pend.done) V.pend = null; syncEngine(); if (d.res) takeRes(d.res); if (d.cn) callUi('consensusAll', [d.cn]); } // 🤝 v228.17 합의 카드 (st 로도 옴)
    else if (f.t === 'mode') {
      V.M.mode = d;
      const o = loadOn(ls);
      if (d.phase === 'flatten') { V.offProg = offProgText(d); V.offMsg = ''; }
      else V.offProg = '';
      // 끄기가 멈춤 (서버가 계속 주인) → 이유를 보여 주고 끄는 중 표시를 지움
      if (d.offFail && o.offing && (!d.offFail.sid || d.offFail.sid === o.offing)) { V.offMsg = abortText(d, o.offing); saveOn({ ...o, offing: undefined, offAt: undefined }, ls); toast(V.offMsg); pushLog('GUARD', V.offMsg); }
      // 꺼짐 프레임은 펜스(Caddy)로 확인 (이어 받기로 온 예전 프레임 · 켜는 중(arming) 프레임에 속지 않게)
      if (d.on === false && !d.abort && V.on && d.phase !== 'arming') recheck();
    } else if (f.t === 'alert') { V.alert = { k: d.k, x: String(d.x || ''), m: d.m || null, at: f.at || now() }; pushLog('SYS', `☁️ ${String(d.x || '')}`); }
    else if (f.t === 'sos') pushLog('SYS', `🆘 폰 매도 기록됨: ${String(d.m || '')}`);
    else if (f.t === 'ack') { if (d.run) { V.M.run = { ...V.M.run, ...d.run }; syncEngine(); } }
  }
  // 서버 보유를 받을 때마다 저장 (바뀐 때만)
  let posJ = '';
  function keepPos() { try { const j = JSON.stringify(V.M.pos || []); if (j === posJ) return; posJ = j; posPut(ls, { sid: V.M.mode?.sid || V.sid || '', at: now(), pos: V.M.pos || [] }); } catch { /* 메모리만 */ } }
  let dayJ = '';
  function keepDay() { try { const d = V.M.day; if (!d || !d.d) return; const j = JSON.stringify(d); if (j === dayJ) return; dayJ = j; ls?.setItem(DAY_KEY, j); } catch { /* 메모리만 */ } }
  // 🔧 v228 z2회차: 서버 모드 뒤 이 폰이 주인이 되는 모든 길 (끄기 끝 · 멈춤 화면 '이 폰으로 이어서' · 다시 연 앱) 은 서버의 오늘 장부를 이어받음
  //  (오늘 손실·매수 수가 0 부터 다시 시작하지 않게) · 오늘 서버 장부를 모르면 알림 (하루 손실 한도·매수 수가 서버 몫을 모름)
  function ownLocal(opt = {}) {
    const day = opt.day || srvDay(), today = kstToday(now());
    resetLocal(S, { ...opt, day, today });
    try { ls?.removeItem(DAY_KEY); } catch { /* 그대로 */ }
    if (!day || day.d !== today) pushLog('GUARD', '⚠ 서버의 오늘 손익·매수 수를 못 받았어요 · 하루 손실 한도·하루 매수 수는 이 폰 기록으로만 세요 (서버가 오늘 산 것은 빠짐)');
  }
  const srvDay = () => { if (V.M.day?.d) return V.M.day; try { const o = JSON.parse(ls?.getItem(DAY_KEY) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
  function frame(f, meta = {}) {
    if (!V.on) return;
    if (f.t === 'snap') {
      const prev = V.M;
      V.M = { ...prev, ...(f.d || {}), snapAt: now(), cachedAt: 0 };
      keepPos();
      if (V.pend?.done) V.pend = null;
      syncEngine();
      // 사무실을 지금 상태로 (순간이동 없이: 평소 부름으로 걸어감)
      const o = f.d?.office;
      if (o) {
        // 🔄 v228.20 회의 시작 시각 → 다시 열어도 이번 회의 합의를 '지난 회의' 로 안 봄 · 🔧 v228.285 끝난 회의는 꼭 '대기 중' 으로 (예전엔 이 처리가 주석에 묻혀 끊긴 사이 끝난 회의가 계속 '분석 중' 으로 보임)
        // 🔧 v228.295 서버 화면이 답이 없어 온 옛 사진(down)·3분 넘은 회의는 '분석 중' 으로 안 봄 (앱을 켤 때마다 시완이 분석하는 것처럼 보이던 것) · 시완은 회의 중일 때만 일함
        const live = !!o.meet?.on && !!o.stage && !f.d.down && !(+o.meet.id > 0 && now() - +o.meet.id > MEET_MS);
        playN++; uiHold = null; // 예전 이어 보기가 새 상태를 덮지 않게
        if (live) callUi('stage', [o.stage.n, o.stage.s, +o.meet.id || 0]);
        else callUi('stage', ['', -1]);
        const now1 = new Set(f.d.down ? [] : (o.busy || []).map(String).filter(w => live || w !== 'SIM'));
        for (const w of [...V.workers]) if (!now1.has(w)) callUi('busy', [w, false]); // 끊긴 동안 일이 끝난 직원
        for (const w of now1) callUi('busy', [w, true]);
        if (!!o.sell !== V.sellOn) callUi('sellMeet', [!!o.sell]);
        if (o.cn) callUi('consensusAll', [o.cn]); // ☁️ v228.5 합의 카드 (서버의 마지막 것)
        if (o.lo?.r) { try { onOutcome(o.lo); } catch { /* 화면만 */ } } // ☁️ v228.5 판정 상자 '마지막 회의' 줄
      }
      { const a = o?.res, b = f.d?.res; takeRes(a && b ? ((+b.sat || 0) > (+a.sat || 0) ? b : a) : a || b); } // ☁️ v228.7 마지막 회의 후보 (페이지가 답 없을 때 runner snap 은 st 'res' 를 위에 덧씀)
      if (meta.prevAt) {
        const c = countCnt(f.d?.cnt, meta.prevAt), t = summaryText(c, meta.newBoot ? 0 : meta.gapMs || 0); // 서버가 다시 켜졌으면 '별일 없었어요' 라고 하지 않음 (모름)
        if (t) { pushLog('SYS', t); toast(t); }
        if (c.M || c.B || c.S || c.A || meta.newBoot) { // ☁️ v228.3 끊긴 동안 회의·매매 대화를 기록에: 서버가 아직 가진 20분은 peek · 더 오래면 /console (새 서버만)
          const pkB = meta.pkBoot, pkQ = +meta.pkQ || 0, hd = +f.q || 0;
          if (pkB && hd > pkQ && typeof link.peek === 'function') link.peek(pkB, pkQ, hd).then(r => { logSays(r.frames); pullConsoleSoon(500); }).catch(() => pullConsoleSoon(500));
          else pullConsoleSoon(800);
        }
      }
      if (f.d?.mode && f.d.mode.on === false) recheck();
      renderSoon(); return;
    }
    if (f.t === 'ui') { if (f.d?.f === 'say' && !meta.replay) conSee(+f.at || 0); if (f.d?.f === 'meetEnd') vd.kick('trade', 5000); if (uiHold) uiHold.push(f); else callUi(f.d?.f, f.d?.a); return; }
    if (f.t === 'trade') { vd.kick('trade', 5000); if (f.d?.s === 'S') pullJournalSoon(2500); return; } // 말풍선·소리는 ui 프레임이 함 · 보유는 st 가 바꿈 · 판 것은 기록 탭용으로 받아 둠
    applyState(f); renderSoon();
  }
  // 밀린 장면을 보여 주는 동안 새로 온 그림(ui)은 잠깐 모았다가 끝나면 바로 (상태는 늘 바로 · 차례대로 → 예전 st 가 새 st 를 덮지 않음)
  let uiHold = null;
  async function backlog(plan) {
    if (plan.mode === 'short') {
      for (const f of plan.play) if (f.t !== 'ui' && f.t !== 'trade') applyState(f);
      const hold = uiHold || (uiHold = []);
      for (const f of plan.live || []) frame(f);
      renderSoon();
      // 🔧 v228.295 지난 회의 단계·일하는 표시는 다시 틀지 않고 마지막 상태만 바로 (말은 차례대로) · 도중에 새 상태가 오면 그만
      const gen = ++playN, off = f => f.t === 'ui' && (f.d?.f === 'stage' || f.d?.f === 'busy'), last = new Map();
      for (const f of plan.play) if (off(f)) last.set(f.d.f === 'busy' ? `busy:${f.d.a?.[0]}` : 'stage', f);
      for (const f of last.values()) callUi(f.d.f, f.d.a, { quiet: true });
      V.playing = true;
      try { await playQueue(plan.play.filter(f => f.t === 'ui' && !off(f)), { setT, apply: (f, o) => { if (V.on && gen === playN) callUi(f.d?.f, f.d?.a, { quiet: o.quiet }); } }); }
      catch (e) { console.error(e); }
      V.playing = false;
      if (uiHold === hold) { uiHold = null; if (V.on) for (const f of hold) callUi(f.d?.f, f.d?.a, { quiet: true }); }
      renderSoon(); return;
    }
    if (plan.mode === 'long') {
      for (const f of plan.state) if (f.t !== 'trade') applyState(f);
      for (const f of plan.office) callUi(f.d.f, f.d.a, { quiet: true });
      logSays(plan.say); // ☁️ v228.3 끊긴 동안 직원 말 → 기록 (말풍선 없이 · 제 시각)
      if (plan.summary) { pushLog('SYS', plan.summary); toast(plan.summary); }
      pullConsoleSoon(800);
    }
    for (const f of plan.live || []) frame(f);
    renderSoon();
  }

  // ── 버튼 → 서버 명령 (먼저 화면 · 서버 답으로 확정/되돌림)
  async function press(cmd, arg = {}) {
    if (V.pend && !V.pend.done) { toast('앞 명령을 보내는 중이에요'); return { ok: false, msg: 'busy' }; }
    const before = { ...(V.M.run || {}) }, want = optimistic(before, cmd, arg);
    const changed = Object.fromEntries(Object.entries(want).filter(([k, v]) => before[k] !== v)); // 이 명령이 바꾸는 칸만
    V.pend = { cmd, run: want, at: now() };
    syncEngine(); paint(); renderSoon();
    const r = await link.cmd(cmd, arg);
    if (r?.ok) {
      if (r.run && typeof r.run === 'object') V.M.run = { ...V.M.run, ...r.run };
      else V.M.run = { ...V.M.run, ...changed }; // 서버가 run 을 안 줌: 이 명령이 바꾼 칸만 (기다리는 동안 st 로 온 새 값은 그대로)
      V.pend = null;
    } else {
      V.pend = null; // 되돌림 = 누른 화면만 버림 · V.M.run 은 그사이 온 서버 st·ack 그대로 (🔧 v228b 검사: 누르기 전 값으로 덮지 않음)
      toast(r?.msg || MSG.lost); pushLog('SYS', `☁️ ${r?.msg || MSG.lost}`);
    }
    syncEngine(); paint(); try { render(); } catch { /* 화면만 */ }
    return r;
  }
  const B = {
    start: () => (V.M.run?.on ? (confirm(VMSG.stopAsk) ? press('stop') : null) : press('start')),
    kill: () => press(V.M.run?.kill ? 'resume' : 'pause'),
    now: () => press('analyze'),
    autoOff: () => (confirm(VMSG.autoOff) ? press('auto', { on: false }) : null),
    auto: o => press('auto', { on: true, ...o }),
    sell: m => { const p = (V.M.pos || []).find(x => x.m === m); if (!p) return null; return confirm(VMSG.sellAsk(p.n || m)) ? press('sell', { m }) : null; },
  };

  // ── 머리 칩 · 빨간 줄 · 🆘
  const el = id => doc?.getElementById?.(id);
  async function health() {
    const b = relayBase(cfg().relayIP); if (!b) return false;
    try { const r = await fetchImpl(`${b}/health`, { cache: 'no-store', signal: AbortSignal.timeout(4e3) }); du?.req('o', 0, 20); return r.ok; } catch { return false; }
  }
  async function bithumbUp() { try { const r = await fetchImpl('https://api.bithumb.com/v1/ticker?markets=KRW-BTC', { cache: 'no-store', signal: AbortSignal.timeout(4e3) }); const t = await r.text(); du?.req('p', 0, t.length); return r.ok; } catch { return false; } }
  // 화면이 다시 보인 때부터 잼 (화면이 꺼진 동안 조용한 건 서버 탓이 아님 · 🆘 는 화면이 켜진 뒤 새로 1분)
  function sosSt(t = now()) {
    const st = link.status(), v = V.visAt || 0;
    return { ...st, silentMs: Math.min(+st.silentMs || 0, t - v), connectAt: Math.max(+st.connectAt || 0, v) };
  }
  function woke(t = now()) { V.visAt = t; V.sos = 'off'; V.net = { phone: true, relay: true }; V.lastHealthAt = 0; }
  // 🔁 v228.262 돌아온 뒤 25초 동안 한 글자도 못 받음 + 폰 인터넷은 됨 → 앱을 한 번 저절로 새로 엶 (대표님이 나갔다 오던 것을 대신 · 보기만 폰이라 매매에 영향 없음)
  //  10분에 한 번만 · 서버가 새 버전으로 바뀌는 중·끄는 중·글 쓰는 중·🆘 로 파는 중이면 안 함
  function selfReload(st, t) {
    try {
      if (!reload || hid() || st.silentMs < 25e3 || !V.net.phone || globalThis.navigator?.onLine === false || srvUpd.going() || V.busy || V.switching || V.finishing || V.flushing || loadOn(ls).offing || V.sos !== 'off') return false;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(doc?.activeElement?.tagName || '')) return false;
      const k = 'pt.selfRe', last = +(ls?.getItem(k) || 0); if (last > 0 && t - last < 600e3 && t >= last) return false;
      ls?.setItem(k, String(t)); if (+ls?.getItem(k) !== t) return false; // 못 적으면 안 함 (되풀이 막기)
      pushLog('SYS', '🔁 서버와 다시 안 이어져서 앱을 새로 열어요'); reload(); return true;
    } catch { return false; }
  }
  async function watch() {
    if (!V.on) return;
    const t0 = now();
    const gap = V.lastWatchAt ? t0 - V.lastWatchAt : 0; V.lastWatchAt = t0;
    if (doc?.hidden) { try { globalThis.requestAnimationFrame?.(() => { if (doc.hidden && now() > hideAt + 1500) seen('raf'); }); } catch { /* 그대로 */ } } // 👀 진짜 숨어 있으면 안 그려짐
    if (hid()) { if (V.sos !== 'off') { V.sos = 'off'; paint(); } return; } // 화면이 꺼짐: 🆘 판단 안 함
    if (gap > 5e3) { woke(t0); link.resume('gap'); } // 아이폰이 앱을 멈췄다 깨움 (visibilitychange 보다 먼저 올 수 있음) · 🔄 v228.35 바로 다시 잇기
    let st = sosSt(t0), t = t0;
    if (st.silentMs > SL.silentMs && t - V.lastHealthAt > 10e3) {
      V.lastHealthAt = t;
      const [h, bx] = await Promise.all([health(), bithumbUp()]);
      V.net = { phone: (globalThis.navigator?.onLine !== false) && (h || bx), relay: h };
      if (!V.on || hid()) return;
      t = now(); st = sosSt(t); // 🔧 v228b 검사: 기다리는 사이 바뀐 연결 상태로 (그사이 화면이 켜졌을 수 있음)
    } else if (st.silentMs <= SL.silentMs) V.net = { phone: true, relay: true };
    V.sos = sosState(st, V.net, t, V.sos);
    // 🆘 로 판 것 알리기: 스트림이 10초 넘게 건강하면 (켤 때 · 지난번에 못 보낸 것도) · 30초마다 다시
    if (V.sos === 'off' && st.conn && st.streamOkSince && t - st.streamOkSince >= SL.healthyMs && !V.flushing && t - V.flushAt > 30e3 && slog.unsent().length) {
      V.flushing = true; V.flushAt = t; flushExtsell({ log: slog, cmd: link.cmd }).finally(() => { V.flushing = false; });
    }
    if (selfReload(st, t)) return;
    autoUpdGo(); // 🐞 v228.16 (간격·횟수는 makeAutoUpd 가)
    if (!hid() && t - V.fenceAt > (loadOn(ls).offing || V.checkOff ? SM.offPollMs : 60e3)) recheck(); // 1분마다 펜스 (다른 폰·pt-fence off --force 로 꺼졌는지) · 끄는 중이면 5초마다
    paint();
  }
  // 🔄 v228.35 연결 보기: 앱 복귀 20초 · 짧은 끊김 30초까지는 빨강 대신 '🔄 다시 잇는 중 · 서버는 매매 중' (srvlink linkView)
  //  서버가 새 버전으로 다시 켜지는 중이면 '🔄 서버 새 버전으로 바꾸는 중' (90초 넘게 말이 없으면 진짜 끊김) · 🆘 는 sos.js 그대로 (1분 조용 + 핑 실패)
  function linkNow() {
    const v = link.view();
    if (srvUpd.going() && (v.reconn || (v.down && !(link.status().silentMs > 90e3)))) return { k: 'blue', t: SU_MSG.chip, down: false, reconn: true, upd: true };
    if (srvUpd.going() && !v.down) return { ...v, t: `${SU_MSG.chip} · ${String(v.t).replace(/^☁️ /, '')}`, upd: true };
    return v;
  }
  function bannerText() {
    const v = linkNow();
    if (v.down) return { k: 'red', t: V.net.phone === false || globalThis.navigator?.onLine === false ? MSG.offline : `${MSG.silent} · 다시 연결 중…` };
    if (V.alert) return { k: 'yellow', t: V.alert.x, audit: V.alert.k === 'audit' };
    return null;
  }
  function paint() {
    if (!doc) return;
    const chip = el('srv-chip');
    if (chip) {
      chip.classList.toggle('hide', !V.on);
      if (V.on) { const c = linkNow(); const sh = String(c.t).split(' · ')[0]; if (chip.textContent !== sh) chip.textContent = sh; chip.className = `chip srvchip srv-${c.k}`; const g = du?.get?.(); chip.title = c.t + (g ? ` · ${dataLine(g)}` : ''); } // 📱 v228.2 머리 칩은 짧게 (☁️ 정상/느림/끊김 · 색으로 · 자세한 건 title·⚙) — 좁은 폰에서 제목을 덮지 않게
    }
    const bn = el('srv-banner');
    if (bn) {
      const b = V.on ? bannerText() : null, stale = V.stale;
      let h = '';
      if (V.on && V.offProg) h += `<div class="srvb srv-yellow"><b>${esc(V.offProg)}</b></div>`;
      else if (V.on && V.checkOff) h += `<div class="srvb srv-yellow"><b>${esc(SM_MSG.offCheck)}</b>${now() - (+V.checkAt || 0) > CHK_GIVEUP_MS ? `<div>${esc(CHK_LONG)}</div><div class="btnrow"><button type="button" data-vw="giveup">그만 기다리기 · 설정 열기</button></div>` : ''}</div>`;
      if (V.on && V.offMsg) h += `<div class="srvb srv-red"><b>${esc(V.offMsg)}</b></div>`;
      if (stale) h += `<div class="srvb srv-yellow"><b>${esc(stale.why || SM_MSG.stale)}</b><div class="btnrow"><button type="button" data-vw="resume">이 폰으로 이어서 매매 (보유 0)</button><button type="button" data-vw="watch">보기만</button></div></div>`;
      if (stale?.held) h += `<div class="srvb sos">${sosCardHtml({ state: 'arm', pos: lotsByCoin(stale.held), prices: engine.prices || {}, esc, msg: V.busy, unknown: !stale.held.length })}</div>`;
      if (b) h += `<div class="srvb srv-${b.k}"><b>${esc(b.t)}</b>${b.audit ? ' <button type="button" data-vw="ack">확인</button>' : ''}</div>`;
      if (V.on && V.sos !== 'off') h += `<div class="srvb sos">${sosCardHtml({ state: V.sos, pos: lotsByCoin(V.M.pos), prices: engine.prices || {}, esc, msg: V.busy, unknown: !V.M.snapAt, cachedAt: V.M.cachedAt || 0 })}</div>`;
      if (bn.innerHTML !== h) bn.innerHTML = h;
      bn.classList.toggle('hide', !h);
    }
    if (!V.on) return;
    const run = V.pend ? V.pend.run : V.M.run || {}, pend = !!V.pend;
    const bs = el('b-start'); if (bs) { bs.classList.toggle('running', !!run.on); bs.classList.toggle('pending', pend && ['start', 'stop'].includes(V.pend?.cmd)); const t = run.on ? '● 서버 근무 중' : '▶ 서버 근무 시작'; if (bs.textContent !== t) bs.textContent = t; }
    const bk = el('b-kill'); if (bk) bk.classList.toggle('pending', pend && ['pause', 'resume'].includes(V.pend?.cmd));
    const ba = el('b-auto'); if (ba) ba.classList.toggle('pending', pend && V.pend?.cmd === 'auto');
    const bm = el('bar-msg'); if (bm) { const b = bannerText(), lv = linkNow(); const t = b?.k === 'red' ? b.t : lv.reconn ? lv.t : `${VMSG.bar}${run.exitOnly ? ' · 잠깐 새 매수 멈춤 (손절·매도는 그대로)' : run.kill ? ' · ⏸ 새 매수 멈춤' : ''}${V.M.down ? ` · 🚧 ${V.M.down}` : ''}`; if (bm.textContent !== t) bm.textContent = t; }
    // 보유 '지금 매도' → 서버가 팖
    doc.querySelectorAll?.('[data-sell]')?.forEach(b => { if (String(b.dataset.sell).startsWith('srv:')) b.onclick = () => { B.sell(String(b.dataset.sell).slice(4).split('|')[0]); }; }); // 🤝 v228.32 몫 표시(|…)는 빼고 코인으로 (서버 'sell' = 두 몫 다)
  }
  async function onBanner(e) {
    const b = e.target?.closest?.('[data-vw],[data-sos-sell],[data-sos-all],[data-sos-app]'); if (!b) return;
    if (b.dataset.sosApp) { e.preventDefault?.(); openBithumb(); return; }
    if (b.dataset.vw === 'ack') { const m = V.alert?.m; V.alert = null; paint(); link.cmd('ackAudit', m ? { m } : {}).catch(() => {}); return; }
    if (b.dataset.vw === 'giveup') { giveUpCheck(); return; }
    if (b.dataset.vw === 'resume') { if (!(await resumeStale())) return; paint(); onLeave({ resume: true }); return; }
    if (b.dataset.vw === 'watch') {
      if (V.stale?.held) { toast('보기만 해요 · 서버가 남긴 코인은 아래 🆘 로 팔거나 빗썸 앱에서 정리해 주세요 (이 폰은 맡지 않아요)'); return; } // 🔧 v228 2회차: 손절을 아무도 안 보는 코인 카드는 안 지움
      V.stale = { watch: true }; saveOn({ on: false, stale: true }, ls); toast('보기만 해요 · 이 폰은 매매 안 해요'); V.stale = null; paint(); return;
    }
    // 🔧 v228 2회차: 서버가 코인을 가진 채 꺼진 때(V.stale.held)도 같은 카드 · 서버는 쉬므로 서버에 알릴 것 없음 (sent)
    const heldMode = !V.on && !!V.stale?.held, list = lotsByCoin(heldMode ? heldList() : (V.M.pos || [])); // 🤝 v228.32 같은 코인 두 몫은 한 줄 (합친 양을 팖)
    const all = !!b.dataset.sosAll, ms = all ? list.map(p => p.m) : [b.dataset.sosSell];
    if (!confirm(all ? VMSG.sosAll : VMSG.sosAsk(list.find(p => p.m === ms[0])?.n || ms[0]))) return;
    for (const m of ms) {
      const p = lotsByCoin(heldMode ? heldList() : (V.M.pos || [])).find(x => x.m === m); if (!p) continue;
      if (!heldMode && V.sos !== 'arm') { toast('서버가 돌아왔어요 · 서버가 팔게 해 주세요'); break; }
      V.busy = `${p.n || m} 파는 중…`; paint();
      try {
        // 🔧 v228 z3회차: 판 기록(book)으로 같은 코인을 두 번 팔지 않음 · 카드 사진(since) 뒤 판 양만큼 덜 팖 · 결과 모름이면 다시 안 팖
        const since = heldMode ? (+loadSrvPos(ls)?.at || 0) : (+V.M.snapAt || +V.M.cachedAt || 0);
        const r = await sosSell({ api: engine.api, pos: p, px: engine.prices?.[m] || p.e, book: slog, since, log: row => { if (heldMode && row.aid) slog.set(row.aid, { sent: true }); }, now }); V.busy = r.msg; pushLog('SYS', `🆘 ${p.n || m} ${r.msg}`);
        if (heldMode && (r.ok || r.gone) && V.stale?.held) { V.stale.held = V.stale.held.filter(x => x.m !== m); saveHeld(); }
        if (!heldMode && (r.ok || r.gone)) V.M.pos = (V.M.pos || []).filter(x => x.m !== m); // 판 코인은 카드에서 뺌 (서버가 돌아오면 서버 snap 으로 다시 그림)
      } catch (x) { V.busy = `✗ ${String(x?.message || x).slice(0, 80)}`; }
      paint();
    }
  }
  // 🔧 v228b 검사: 보기만을 그만두면 화면용 서버 보유(srv:…)를 버리고 이 폰 기록을 다시 읽음 (안 그러면 ⏸ 등이 서버 보유를 이 폰에 저장)
  function reloadLocal() { try { engine.reload?.(); } catch (e) { console.error(e); } }
  // 펜스가 꺼졌는데 서버가 '쉼 · 보유 0' 이 아님 (pt-fence off --force · 서버 보유 남음) → 멈춤 화면 (이 폰은 대표님 확인 뒤에만 매매)
  const staleWhy = m => (m == null ? SM_MSG.staleDown : m?.held > 0 ? SM_MSG.staleHeld : (m?.forced || m?.on === true || m?.mode === 'on') && !m?.parked ? SM_MSG.staleForced : SM_MSG.stale);
  // 🔧 v228 2회차: 서버가 코인을 가진 채 꺼짐 → 마지막으로 받은 서버 보유를 카드로 (🆘 팔기 · 이 폰이 맡기) · 팔기·취소만 되는 문지기
    function saveHeld() { try { const c = loadSrvPos(ls) || {}; posPut(ls, { sid: c.sid || '', at: c.at || now(), pos: V.stale?.held || [] }); } catch { /* 메모리만 */ } }
  function holdStale(why, held) {
    V.stale = { at: now(), why, held: Array.isArray(held) ? held.slice(0, 50) : [] };
    setOrderGate(heldGate);
  }
  function goStale(m = null) {
    // 🔧 v228 3회차: 펜스 꺼짐 + 서버 상태 모름(m 없음 · 서버 프로그램이 죽은 채 pt-fence off --force 등) = 서버 코인이 남았을 수 있음 → 보유 카드 (목록이 비어도 '모름 · 빗썸 앱 확인')
    const o = loadOn(ls), held = srvMaybeHeld(m) ? ((V.M.snapAt || V.M.cachedAt) ? (V.M.pos || []).slice() : (loadSrvPos(ls, o.sid)?.pos || [])) : null;
    markRecs(o, 'stale'); // 🧾 v228.x 멈춤으로 나가도 서버 거래 기록은 받아야 함 (서버가 답하면 저절로)
    leave(); reloadLocal();
    if (held) holdStale(staleWhy(m), held); else V.stale = { at: now(), why: staleWhy(m) };
    saveOn({ ...(o.sid ? { sid: o.sid } : {}), ...(recSids(o)[0] ? { rsid: recSids(o)[0] } : {}), ...(o.at ? { at: o.at } : {}), on: false, stale: true, ...(held ? { held: 1 } : {}) }, ls);
    if (held) saveHeld();
    pushLog('GUARD', V.stale.why); paint();
    pullRecs().catch(() => false);
  }
  // 🔧 v228.152 서버가 '빗썸으로 다시 확인 중'(held -1) 에서 오래 멈춤 → 노란 띠가 영영 남고 ⚙ 서버 모드 켜기가 숨음
  //  → 1분 뒤 '그만 기다리기': 보기만을 끝내고 멈춤 화면(보유 0 으로 이어서 · 보기만)으로
  function giveUpCheck() {
    if (!V.on || !V.checkOff) return;
    // 🧾 v228.x 사고 (12-28): 여기서 서버 번호(sid)·켠 때(at)를 지우고 기록 받기(pullRecs)를 건너뜀 → 서버 거래 기록을 영영 못 받았음
    const o = loadOn(ls);
    markRecs(o, 'giveup');
    leave(); reloadLocal();
    V.stale = { at: now(), why: CHK_STALE };
    saveOn({ ...(o.sid ? { sid: o.sid } : {}), ...(recSids(o)[0] ? { rsid: recSids(o)[0] } : {}), ...(o.at ? { at: o.at } : {}), on: false, stale: true }, ls);
    pushLog('GUARD', CHK_STALE); paint();
    pullRecs().catch(() => false);
  }
  // 멈춤 화면 → 이 폰으로 이어서: 두 번 묻고 · 보유 0 으로 (🔧 'ON = 0개일 때만': 서버가 남긴 코인도 맡지 않음 · 🆘 카드는 남김)
  async function resumeStale() {
    const held = V.stale?.held || null;
    if (!confirm(RESUME_ASK) || !confirm(held?.length ? RESUME_LEFT(held.length) : RESUME_ASK2)) return false;
    try { ownLocal(); } catch (e) { console.error(e); }
    reloadLocal();
    if (held) { setOrderGate(null); try { ls?.removeItem(POS_KEY); } catch { /* 그대로 */ } }
    if (held?.length) pushLog('GUARD', `⚠ 서버가 남긴 보유 ${held.length}개(${held.map(p => p.n || String(p.m).replace(/^KRW-/, '')).join('·')})는 아무도 손절을 안 봐요 · 빗썸 앱에서 정리해 주세요`);
    V.stale = null; saveOn({ on: false }, ls);
    return true;
  }
  // 펜스(Caddy) + /srv/mode 로 확인 (resolveOff): 꺼졌고 '쉼 · 보유 0 · 주문 0' 이면 이 폰이 주인 · 끄는 중이면 진행 · 멈췄으면 이유
  async function recheck() {
    if (!V.on || V.switching || V.checking) return;
    V.checking = true; V.fenceAt = now();
    try {
      const f = await fenceNow(cfg(), { fetchImpl, du });
      if (!V.on || V.switching || f == null) return;
      const o = loadOn(ls);
      if (f === 'on' && !o.offing) { V.unk = 0; V.checkOff = false; return; }
      let m = null; try { m = (await link.get('mode')).j; } catch { m = null; }
      if (!V.on || V.switching) return;
      const rule = resolveRule(f, m, o.offing || '', +o.offAt || 0, now());
      if (rule === 'owner') { await finishOff(m); return; }
      if (rule === 'wait') { V.unk = 0; V.offProg = m?.phase === 'flatten' ? offProgText(m) : SM_MSG.offWait; paint(); return; }
      if (rule === 'aborted') { V.unk = 0; V.offProg = ''; V.offMsg = abortText(m, o.offing); saveOn({ ...o, offing: undefined, offAt: undefined }, ls); toast(V.offMsg); pushLog('GUARD', V.offMsg); paint(); return; }
      if (rule === 'stale') { goStale(m); return; }
      if (f === 'off' && ++V.unk >= 3 && !(m && m.held === -1)) goStale(m); // 서버 프로그램이 답을 안 함: 조금 더 (1분씩) · 세 번째엔 멈춤 화면
    } catch (e) { console.error(e); } finally { V.checking = false; }
  }
  // 끄기 끝: 서버 기록 덧붙이기 (실패해도 주인은 됨 · 다음에 다시) → 이 폰 보유 0 → pt.srvOn 지움 → 보기만 그만 → 이 폰이 매매 (오토 끔)
  async function finishOff(m, { boot = false } = {}) {
    if (V.finishing) return; V.finishing = true;
    try {
      // 🔧 v228 z4회차: 서버가 끄기 끝에 준 오늘 장부(m.day · 전부 팔기 손익 포함)를 이어받음 (pt.srvDay 는 보던 때 것이라 끄기 손실이 빠짐)
      //  못 받았으면 (예전 서버 · 답 잃음) 낡은 것을 조용히 쓰지 않음: 알리고 새 매수 멈춤 (대표님이 하루 손실을 확인한 뒤 다시)
      const fin = m?.day && typeof m.day === 'object' && typeof m.day.d === 'string' ? m.day : null;
      const o = loadOn(ls), kill = !!V.M.run?.kill || !fin;
      leave();
      const rec = { sid: String(m?.sid || ''), since: Math.max(0, (+o.at || 0) - 60e3), done: false };
      try { ls?.setItem(RECS_KEY, JSON.stringify(rec)); } catch { /* 그대로 */ }
      // 🔧 'ON = 0개일 때만': 이 폰은 늘 보유 0 으로 주인 (서버가 다 팔았음 · 넘겨받는 코인 없음)
      try { ownLocal({ kill, ...(fin ? { day: fin } : {}) }); } catch (e) { console.error(e); }
      // 🔧 v228 z5회차: 기록을 받기(await · LTE 로 몇 초) 전에 화면용 서버 보유(srv:…)를 엔진에서 버림 (그 사이 ⏸·설정 저장이 서버 코인을 이 폰 보유로 쓰거나 '지금 매도' 가 진짜 매도를 내지 않게)
      reloadLocal();
      if (!fin) pushLog('GUARD', VMSG.offNoDay);
      saveOn({ on: false }, ls);
      V.stale = null; V.offMsg = ''; V.offProg = '';
      await pullRecs().catch(() => false);
      reloadLocal();
      const msg = SM_MSG.offDoneFlat(+m?.sold || 0, m?.dust || []);
      pushLog('GUARD', msg); toast(msg);
      onLeave({ flat: true, boot, kill: false, msg });
      paint();
    } finally { V.finishing = false; }
  }
  // 🧾 v228.x 멈춤(그만 기다리기 · 펜스 꺼짐 · 다시 연 앱)으로 나갈 때도 받을 기록 표시 (같은 sid 가 이미 기다리면 그대로)
  //  서버는 끄기가 끝나면 끄기 번호(offing · sid2)를 자기 번호로 씀 → 끄는 중이었으면 그 번호 먼저 (rsid: 멈춤 화면에 남긴 것) · 아니면 켠 번호
  function recSids(o) { return [o?.offing, o?.rsid, o?.sid].map(x => String(x || '')).filter(x => /^[0-9a-f]{16}$/.test(x)); }
  function markRecs(o, why = '') {
    const ids = recSids(o), sid = ids[0] || '';
    if (!sid) return false;
    let r = null; try { r = JSON.parse(ls?.getItem(RECS_KEY) || 'null'); } catch { r = null; }
    if (r && !r.done && ids.includes(String(r.sid || ''))) return true;
    try { ls?.setItem(RECS_KEY, JSON.stringify({ sid, since: Math.max(0, (+o.at || 0) - 60e3), done: false, ...(why ? { why } : {}) })); } catch { /* 그대로 */ }
    return true;
  }
  function recsPending() { try { const r = JSON.parse(ls?.getItem(RECS_KEY) || 'null'); return r && !r.done && /^[0-9a-f]{16}$/.test(String(r.sid || '')) ? r : null; } catch { return null; } }
  // 받을 기록이 남음: 한 줄 알림 (한 번) · 서버 모드가 아닐 때 1분마다 다시 받기 (서버가 답하면 저절로)
  let recSaid = false, recTryAt = 0;
  function recsRetry() {
    const r = recsPending(); if (!r || V.on || V.finishing || V.recBusy) return;
    if (!recSaid) { recSaid = true; pushLog('GUARD', RC_MSG.pend); }
    if (now() - recTryAt < (+r.tries > 30 ? 600e3 : 60e3)) return; // 30번 넘게 못 받으면 10분마다 (서버를 계속 두드리지 않게)
    recTryAt = now(); V.recBusy = true;
    pullRecs().then(ok => { if (ok) { pushLog('GUARD', '🧾 서버 거래 기록을 받았어요'); paint(); } }).catch(() => false).finally(() => { V.recBusy = false; });
  }
  try { setI(() => { try { recsRetry(); } catch { /* 다음에 */ } }, 5e3); } catch { /* 시험 */ }
  // 끄기 뒤 기록 받기 (pt.srvRecs 가 남아 있으면 · 켤 때·보일 때 다시) · 같은 줄은 두 번 안 들어감
  async function pullRecs() {
    let r = null; try { r = JSON.parse(ls?.getItem(RECS_KEY) || 'null'); } catch { r = null; }
    if (!r || r.done || !/^[0-9a-f]{16}$/.test(String(r.sid || ''))) return false;
    const x = await pullRecords({ link, sid: r.sid, since: r.since, S, vals: secretVals(cfg()) });
    if (x.ok) { try { ls?.removeItem(RECS_KEY); } catch { /* 그대로 */ } }
    else { try { ls?.setItem(RECS_KEY, JSON.stringify({ ...r, tries: (+r.tries || 0) + 1 })); } catch { /* 그대로 */ } }
    if (Object.values(x.n || {}).some(n => n > 0)) { try { render(); } catch { /* 화면만 */ } }
    return x.ok;
  }
  // 이 폰에서 근무·분석·오토를 켜도 되나 (서버 모드가 다른 곳에서 꺼짐 → 대표님 두 번 확인 · 보유 0 으로)
  function localOk() {
    if (V.on) return false;
    // 🔧 v228 2회차: 서버가 남긴 보유가 있으면 카드에서 (🆘 로 팔거나 '이 폰으로 이어서 매매 (보유 0)')
    if (V.stale?.held) { toast('위 카드에서 서버가 남긴 보유를 🆘 로 팔거나 \'이 폰으로 이어서 매매 (보유 0)\' 를 눌러 주세요'); paint(); return false; }
    if (V.stale || loadOn(ls).stale) {
      // 다시 연 앱: 확인 화면은 resumeStale 이 (두 번 묻기 · 비동기) → 여기서는 같은 두 번 묻기만 하고 보유 0 으로
      if (!confirm(RESUME_ASK) || !confirm(RESUME_ASK2)) return false;
      try { ownLocal(); } catch (e) { console.error(e); } reloadLocal();
      V.stale = null; saveOn({ on: false }, ls); paint(); return true;
    }
    return true;
  }
  // ── 기록 탭: 서버 거래 일지 (화면용 · 저장 안 함)
  let jT = null, jBusy = false;
  const jAt = x => (x && typeof x === 'object' ? Date.parse(x.at) || +x.at || +x.t || 0 : 0);
  function pullJournalSoon(ms = 0) { if (!V.on || jT) return; jT = setT(() => { jT = null; pullJournal().catch(() => {}); }, ms); }
  async function pullJournal() {
    if (!V.on || jBusy || hid()) return false;
    jBusy = true;
    try {
      if (!V.jLocal) { try { const a = JSON.parse(S.rawOf?.('journal') || '[]'); V.jLocal = Array.isArray(a) ? a : []; } catch { V.jLocal = []; } V.jSince = V.jLocal.reduce((m, x) => Math.max(m, jAt(x)), 0); V.jSrv = []; }
      const r = await link.get(`journal?since=${V.jSince}`);
      const list = Array.isArray(r?.j?.list) ? r.j.list.filter(x => jAt(x) > V.jSince) : null;
      if (!list || !V.on) return false;
      if (list.length) { V.jSrv = [...(V.jSrv || []), ...list]; V.jSince = Math.max(V.jSince, ...list.map(jAt)); }
      S.setViewData?.('journal', JSON.stringify([...V.jLocal, ...(V.jSrv || [])]));
      renderSoon(); return true;
    } finally { jBusy = false; }
  }

  // ── 들어가기 · 나오기
  function enter(sid = '?', { fresh = false } = {}) {
    if (V.on) return;
    if (fresh) { try { link.reset(); } catch { /* 그대로 */ } }
    const o = loadOn(ls);
    if (!o.on || (sid && sid !== '?' && o.sid !== sid)) saveOn({ ...(o.offing ? { offing: o.offing, offAt: o.offAt } : {}), on: true, sid: sid || o.sid || '?' }, ls); // pt.srvOn 이 먼저 (끄는 중이었으면 그대로)
    // 🔧 v228 2회차: 이 페이지가 서버 상태(snap)를 아직 못 받았으면 마지막으로 받은 서버 보유로 시작 (🆘 카드용 · snap 이 오면 바뀜)
    // 🔧 v228 r4회차: 같은 페이지에서 다시 켬 (나왔다 다시 들어옴) → 지난번 서버 상태(snap)를 지금 것처럼 쓰지 않음 · 첫 snap 전까지 '모름 / 마지막으로 받은'
    V.M = { pos: [], run: {}, day: {}, mode: {} };
    { const c = loadSrvPos(ls, sid); V.M = { ...V.M, pos: c ? c.pos : [], cachedAt: c ? +c.at || 0 : 0 }; }
    V.on = true; V.sid = sid; V.stale = null; V.offMsg = ''; V.unk = 0; woke(now()); V.fenceAt = now(); V.jLocal = null; V.sellOn = false;
    V.wz = null; // 서버 모드가 됨 (다른 곳에서 켬 · 펜스): 0개 기다림은 끝
    { let n = 0; try { n = (JSON.parse(S.rawOf?.('state') || 'null')?.positions || []).length; } catch { n = 0; } if (n) { const t = VMSG.localLeft(n); pushLog('GUARD', t); toast(t); } } // 넘기기 없음: 생기면 안 되는 일 (다른 폰이 켬 등) · 알리기만
    S.setLeaseHold('srv'); try { S.storeIssue.switchHold = 0; } catch { /* 그대로 */ }
    try { engine.stop(); } catch { /* 그대로 */ }
    try { engine.stopRt?.(); } catch { /* 그대로 */ }
    setOrderGate(gate); tgMute(true);
    try { if (!V.prices && LP) V.prices = new LP({ onPrice: (m, px) => { engine.prices[m] = px; }, onBytes: n => du?.add('p', n) }); } catch { V.prices = null; } // 📶 🔧 v228b 받은 크기 그대로
    try { syncEngine(); } catch { /* 화면만 */ }
    link.start(); paint();
    vd.start(); vd.kick('enter', 1500); // ☁️ v228.6 서버 기록 (화면이 읽은 것만)
    pullJournalSoon(1500);
    pullConsoleSoon(3000); // ☁️ v228.3 앱을 다시 연 뒤: 마지막으로 본 뒤의 서버 대화
    try { onEnterHook(); } catch (e) { console.error(e); }
  }
  function leave() {
    if (!V.on) return;
    V.on = false; try { vd.stop(); } catch { /* 그대로 */ } link.stop(); setOrderGate(null); try { S.clearViewData?.(); } catch { /* 그대로 */ } S.setLeaseHold(''); tgMute(false); // ☁️ v228.6 늦게 온 서버 기록은 버림 (gen) → 화면용 칸 비움 → 이 폰 기록 그대로
    if (jT) { try { clearTimeout(jT); } catch { /* 시험 */ } jT = null; } V.jLocal = null;
    try { V.prices?.set([]); } catch { /* 시세만 */ }
    V.pend = null; V.sos = 'off'; V.playing = false; V.checkOff = false; uiHold = null; V.resAt = 0; V.resSeen = false; paint();
  }
  // 이 폰이 매매 중인데 Caddy 가 '서버 모드' 라고 막음 → 바로 보기만
  setFenceHook(name => {
    if (name === 'pt_srvmode' && !V.on && !V.lostAt && (!S.storeIssue.switchHold || V.wz)) { saveOn({ on: true, sid: '?' }, ls); pushLog('GUARD', VMSG.enter); enter('?'); }
    else if (name === 'pt_srvoff') { try { console.error('pt_srvoff on phone'); } catch { /* 기록만 */ } }
  });
  let onEnterHook = () => {};
  if (doc) { doc.addEventListener?.('visibilitychange', () => { if (doc.hidden) { hideAt = now(); seenAt = 0; } if (V.on) { link.vis(); if (doc.hidden) { V.prices?.set([]); V.sos = 'off'; } else { woke(now()); syncEngine(); recheck(); pullJournalSoon(1500); vd.kick('vis', 1500); } paint(); } }); }
  // 🔄 v228.35 앱 복귀 (pageshow · focus · 인터넷 돌아옴): 쉬는 시간 없이 바로 다시 잇기 + 빠른 상태 확인 (같은 복귀에 여러 번 와도 link.resume 이 한 번만)
  const back = why => { if (!V.on || hid()) return; if (!link.resume(why)) return; woke(now()); syncEngine(); paint(); };
  globalThis.addEventListener?.('online', () => back('online'));
  globalThis.addEventListener?.('pageshow', () => { seen('pageshow'); back('pageshow'); });
  globalThis.addEventListener?.('focus', () => { seen('focus'); back('focus'); });
  for (const k of ['pointerdown', 'touchstart']) doc?.addEventListener?.(k, () => { if (doc.hidden) seen('touch'); }, { passive: true });
  try { el('srv-banner')?.addEventListener('click', onBanner); } catch { /* 화면 없음 */ }
  try { setI(() => { watch().catch(() => {}); }, 1000); } catch { /* 시험 */ }

  // ── 서버 모드 켜기·끄기 (⚙)
  // 🔧 v228 r2회차: 켜기 답을 잃음 → 팔기만 (손절·매도·취소는 나감 · 새 매수 · 새 회의는 안 함) · 펜스가 정해질 때까지 주인으로 안 돌아감
  //  🔧 r3회차: 앱이 꺼졌다 다시 열려도 (pt.srvOn.arming) 같은 '팔기만' + 뒤에서 확인 (boot → armingBoot)
  const sellOnly = () => { S.storeIssue.switchHold = 1; setOrderGate({ headers(body, method) { if (method === 'DELETE' || body?.side === 'ask') return {}; throw fenced('☁️ 서버가 켰는지 확인 중 · 이 폰은 팔기만 해요', 'switch'); } }); };
  const unSellOnly = () => { try { if (!V.on) { S.storeIssue.switchHold = 0; setOrderGate(null); } } catch { /* 그대로 */ } };
  const armView = sid => { saveOn({ on: true, sid, at: now() }, ls); V.lostAt = 0; V.wz = null; S.storeIssue.switchHold = 0; enter(sid, { fresh: true }); };
  const onLate = p => {
    V.lostAt = now();
    p.then(x => {
      V.lostAt = 0;
      if (x?.cancelled) return;
      if (!x?.ok) unSellOnly();
      const t = x?.ok ? SM_MSG.onDone : String(x?.msg || ''); if (t) { toast(t); pushLog('GUARD', `☁️ ${t}`); }
      try { render(); } catch { /* 화면만 */ }
    }).catch(e => console.error(e));
  };
  function armingBoot(sid) {
    sellOnly();
    pushLog('GUARD', `☁️ ${SM_MSG.lostWait}`);
    const p = resumeArming({ link, sid, ls, now, wait: ms => new Promise(r => setT(r, ms)), cancelled: () => V.on || !!V.armStop, fence: () => fenceNow(cfg(), { fetchImpl, du }), enterView: armView, unhold: unSellOnly });
    onLate(p);
    return p;
  }
  // 🔧 v228 'ON = 0개일 때만': 켜기를 누름 → 이 폰 보유·주문·빗썸 미체결이 0 이면 바로 · 아니면 '0개 기다림'
  //  기다리는 동안: 새 매수만 멈춤 (새 회의 안 엶 · 매수 주문은 문지기가 막음 · 손절·목표·시간 정리·취소는 그대로) · 5초마다 다시 봄 → 0 이 되는 순간 저절로 켬
  //  [그만두기] = 평소대로 · 앱이 꺼졌다 켜져도 pt.srvOn.wz 로 이어서 기다림
  const zeroGate = () => { S.storeIssue.switchHold = 1; setOrderGate({ headers(body, method) { if (method === 'DELETE' || body?.side === 'ask') return {}; throw fenced('☁️ 서버로 넘어가길 기다리는 중 · 새 매수 멈춤 (손절·매도는 나감)', 'switch'); } }); };
  const unZero = () => { try { if (!V.on && !V.lostAt) { S.storeIssue.switchHold = 0; setOrderGate(null); } } catch { /* 그대로 */ } };
  function waitZero(opt = {}) {
    V.wz = { at: now(), msg: '', next: 0, full: opt.full !== false, onProgress: opt.onProgress || (() => {}) };
    zeroGate();
    saveOn({ on: false, wz: { at: V.wz.at, full: V.wz.full } }, ls);
  }
  function cancelWait() {
    if (!V.wz) return { ok: false, msg: '기다리는 중이 아니에요' };
    if (V.wzBusy) return { ok: false, msg: '지금 서버로 넘기는 중이에요 · 잠시 뒤' };
    V.wz = null; unZero();
    const o = loadOn(ls); if (o.wz) saveOn({ on: false }, ls);
    pushLog('GUARD', `☁️ ${SM_MSG.waitCancel}`); paint();
    return { ok: true, msg: SM_MSG.waitCancel };
  }
  async function tryZero() {
    if (!V.wz || V.wzBusy || V.on || V.lostAt) return null;
    V.wzBusy = true;
    const w = V.wz;
    let r;
    try {
      r = await switchOn({ link, engine, S, ls, dev, full: w.full, cfg, idle: () => srvIdle(engine), openMine: () => openMine(engine), sellOnly, unhold: unSellOnly, onLate, cancelled: () => V.on || !!V.armStop, runOf: () => ({ run: !!engine.timer, auto: !!engine.st.auto?.on, kill: !!engine.st.kill }), onProgress: w.onProgress, fence: () => fenceNow(cfg(), { fetchImpl, du }), enterView: armView, now, wait: ms => new Promise(res => setT(res, ms)) });
    } catch (e) { r = { ok: false, msg: String(e?.message || e).slice(0, 80) }; }
    finally { V.wzBusy = false; }
    if (V.wz !== w) return r; // 그사이 그만둠
    if (r.wait) { w.msg = r.msg; w.next = now() + (r.open || r.msg === SM_MSG.ordUnknown ? SM.zeroOrdMs : SM.zeroPollMs); paint(); return { ok: false, waiting: true, msg: r.msg }; }
    V.wz = null;
    if (r.pending) { pushLog('GUARD', `☁️ ${r.msg}`); return r; } // 답을 잃음: 팔기만으로 뒤에서 확인 (pt.srvOn.arming)
    if (!r.ok) { unZero(); const o = loadOn(ls); if (o.wz) saveOn({ on: false }, ls); const t = `서버 모드를 켜지 못했어요: ${r.msg || ''} · 이 폰이 계속 매매해요`; pushLog('GUARD', `☁️ ${t}`); toast(t); }
    else { const t = SM_MSG.onDone + (r.warn ? ` · ${r.warn}` : ''); pushLog('GUARD', `☁️ ${t}`); toast(t); }
    try { render(); } catch { /* 화면만 */ }
    paint();
    return r;
  }
  // 🔧 v228 z5회차: 기다리는 중 근무가 꺼짐 (대표님이 멈춤 · 다시 연 앱) → 손절을 아무도 안 본다고 알림 (기다림은 그대로 · 근무를 켜면 다시 평소 안내)
  try { setI(() => { if (V.wz && !V.wzBusy && now() >= (V.wz.next || 0)) { V.wz.next = now() + SM.zeroPollMs; const z = zeroOf(engine); if (z.zero) tryZero().catch(() => {}); else { const t = engine.timer ? SM_MSG.waitZero(z.n + z.intents) : SM_MSG.waitStopped(z.n + z.intents); if (V.wz.msg !== t && (!engine.timer || V.wz.msg === SM_MSG.waitStopped(z.n + z.intents))) { V.wz.msg = t; if (!engine.timer) pushLog('GUARD', `☁️ ${t}`); paint(); } } } }, 1000); } catch { /* 시험 */ }
  // 🔧 v228 z1회차: 서버가 코인을 남긴 채 꺼짐 (보유 카드) → 켜지 않음 (켜기가 서버 장부를 0 개로 바꿔 그 코인을 아무도 안 보게 됨 · 카드도 사라짐)
  const heldBlock = () => !V.on && (!!V.stale?.held || (() => { const o = loadOn(ls); return !!(o.stale && o.held); })());
  // 🔧 v228 z4회차: 이 폰이 깨끗한 주인이 아닌 채(멈춤 화면 · 보기만 · 다시 연 앱의 stale) 켜면 올릴 하루 장부에 서버 몫이 빠짐
  //  → 켜기 전에 서버의 오늘 장부(pt.srvDay · 받은 것)를 이 폰 장부에 더 조심스러운 쪽으로 합침 (몇 번 해도 같음 · pt.srvDay 는 남김)
  function carryStale() {
    const day = srvDay(), today = kstToday(now());
    try {
      const st = S.state();
      if (carryDay(st, day, today)) { S.saveState(st); reloadLocal(); }
      else if (!day) pushLog('GUARD', '⚠ 서버의 오늘 손익·매수 수를 못 받았어요 · 서버 모드는 이 폰 기록으로 하루 한도를 세요 (서버가 오늘 산 것은 빠짐)');
    } catch (e) { console.error(e); }
  }
  async function turnOn({ full = true, onProgress = () => {} } = {}) {
    if (V.on) return { ok: false, msg: '이미 서버 모드예요' };
    if (heldBlock()) { pushLog('GUARD', VMSG.onHeld); paint(); return { ok: false, held: true, msg: VMSG.onHeld }; }
    if (V.lostAt) return { ok: false, msg: SM_MSG.lostWait };
    if (V.wz) return { ok: false, waiting: true, msg: V.wz.msg || SM_MSG.waitZero(zeroOf(engine).n) };
    { const z0 = zeroOf(engine); if (!z0.zero && !engine.timer) { const t = SM_MSG.waitStopped(z0.n + z0.intents); pushLog('GUARD', `☁️ ${t}`); paint(); return { ok: false, stopped: true, msg: t }; } } // 🔧 v228 z5회차
    if (recsPending()) { const ok = await pullRecs().catch(() => false); if (!ok) { pushLog('GUARD', `🧾 ${RC_MSG.pendOn}`); toast(RC_MSG.pendOn); } } // 🧾 v228.x 못 받은 서버 기록 먼저 (못 받아도 켜기는 서버 기록을 지우지 않고 합침)
    if (V.stale || loadOn(ls).stale) carryStale(); // 🔧 v228 z4회차: 멈춤 화면·보기만에서 바로 켬 → 서버의 오늘 장부를 먼저 이어받음 (서버가 0 부터 다시 세지 않게)
    waitZero({ full, onProgress });
    const z = zeroOf(engine);
    if (!z.zero) {
      const t = SM_MSG.waitZero(z.n + z.intents);
      V.wz.msg = t; V.wz.next = now() + SM.zeroPollMs; pushLog('GUARD', `☁️ ${t}`); paint();
      return { ok: false, waiting: true, msg: t };
    }
    return (await tryZero()) || { ok: false, msg: SM_MSG.busy };
  }
  // 끄기: 서버가 전부 팔고 끔 · 이 폰은 보내기만 (진행·끝은 스트림 · recheck)
  async function turnOff() {
    if (!V.on) return { ok: false, msg: '서버 모드가 아니에요' };
    if (V.switching) return { ok: false, msg: '바꾸는 중이에요' };
    V.switching = true;
    let r;
    try { r = await switchOffFlat({ link, ls, dev, now }); }
    finally { V.switching = false; }
    if (r?.ok) { V.offMsg = ''; V.offProg = r.lost ? SM_MSG.offLost : offProgText({ step: 'stop' }); V.fenceAt = now() - 60e3; }
    paint();
    if (r?.ok) setT(() => { recheck(); }, 1500);
    return r;
  }
  // 켤 때: 펜스·서버 상태로 이 폰 역할 정하기
  async function boot({ ver }) {
    const o = loadOn(ls);
    const fence = cfg().relayIP && (ver === 'srv-5.1' || (o.arming && !o.on)) ? await fenceNow(cfg(), { fetchImpl, du }) : null;
    const rule = bootRule({ relayIP: cfg().relayIP, ver, fence, srvOn: o });
    // 🔧 v228 r4회차: 켜기 답을 잃고 앱이 꺼졌다가 펜스 on 으로 다시 열림 → armView 와 같은 길
    if (rule === 'viewer' && o.arming && !o.on) { armView(o.arming); return 'viewer'; }
    if (rule === 'viewer') { enter(o.sid || o.arming || '?'); return 'viewer'; }
    if (rule === 'arming') { V.armP = armingBoot(o.arming); return 'arming'; } // 🔧 v228 r3회차: 팔기만으로 시작 (보유 감시는 이 폰이 계속) · 확인되면 보기만 또는 주인 // 끄는 중(offing)이었으면 watch 가 5초마다 확인
    if (rule === 'resolveOff') {
      let m = null; try { m = (await link.get('mode')).j; } catch { m = null; }
      if (offDone(m)) { await finishOff(m, { boot: true }); return 'owner'; }
      // 🔧 v228 1회차: /srv/mode 를 한 번 못 받음 (LTE·서버 프로그램 다시 켜짐) 또는 서버가 빗썸으로 다시 확인하는 중 (held -1)
      //  → 바로 '멈춤' 이 아님: 보기만(주문 안 함)으로 두고 5초마다 다시 확인 (recheck · 세 번 못 받으면 그때 멈춤) · 서버가 '쉼 · 보유 0' 이라고 할 때만 이 폰이 주인
      if (resolveRule('off', m, o.offing || '') === 'unknown') { enter(o.sid || '?'); V.checkOff = true; V.checkAt = now(); V.fenceAt = now() - 60e3; paint(); return 'checking'; }
      const held = srvMaybeHeld(m); // 🔧 v228 3회차
      markRecs(o, 'boot'); // 🧾 v228.x
      if (held) holdStale(staleWhy(m), loadSrvPos(ls, o.sid)?.pos || []); else V.stale = { at: now(), why: staleWhy(m) };
      saveOn({ ...o, offing: undefined, ...(recSids(o)[0] ? { rsid: recSids(o)[0] } : {}), on: false, stale: true, ...(held ? { held: 1 } : {}) }, ls); paint(); pullRecs().catch(() => false); return 'stale';
    }
    pullRecs().catch(() => {}); // 지난 끄기 뒤 못 받은 기록
    if (o.wz && !o.on && !o.arming) { waitZero({ full: o.wz.full !== false }); V.wz.at = +o.wz.at || now(); V.wz.msg = SM_MSG.waitZero(zeroOf(engine).n); pushLog('GUARD', `☁️ ${V.wz.msg}`); return 'normal'; } // 0개 기다림 이어서 (새 매수 멈춤)
    if (o.stale && o.held) { holdStale(SM_MSG.staleHeld, loadSrvPos(ls, o.sid)?.pos || []); paint(); return 'stale'; } // 🔧 v228 2회차: 서버가 남긴 보유 카드 그대로
    if (o.stale) { if (!markRecs(o, 'boot') && !recsPending()) pushLog('GUARD', RC_MSG.stale); V.stale = { at: now() }; paint(); return 'stale'; } // 🧾 v228.x 예전 '그만 기다리기' 는 sid 를 지웠음 → 찾기 안내
    return 'normal';
  }
  return {
    resetDayAi() { try { const d = V.M.day; if (d) d.ai = 0; const j = ls?.getItem(DAY_KEY); if (j) { const o = JSON.parse(j); o.ai = 0; ls.setItem(DAY_KEY, JSON.stringify(o)); } } catch { /* 메모리만 */ } }, // 🧹 v228.34 오늘 AI 비용 0원 (폰이 이어받는 값도)
    get recsPending() { return recsPending(); }, markRecs, giveUpCheck, goStale, jReset() { V.jLocal = null; pullJournalSoon(300); }, // 🧾 v228.x
    get on() { return V.on; }, get V() { return V; }, link, vd, enter, leave, press, B, paint, frame, backlog, boot, pullConsole, logSays, turnOn, turnOff, cancelWait, tryZero, get waiting() { return V.wz ? { at: V.wz.at, msg: V.wz.msg, busy: !!V.wzBusy } : null; }, gate, syncEngine, recheck, localOk, resumeStale, watch, finishOff, srvUpd, linkNow, bannerText, back, pullRecs, get offing() { return loadOn(ls).offing || ''; }, get lostWait() { return !!V.lostAt; }, get heldBlock() { return heldBlock(); },
    set onEnter(f) { onEnterHook = typeof f === 'function' ? f : () => {}; },
    exportNote: VMSG.exportNote, importBlock: VMSG.importBlock,
    estimate: full => { try { return snapshot({ ls, S, run: { run: !!engine.timer, auto: !!engine.st.auto?.on, kill: !!engine.st.kill }, full, cfg: cfg() }).total; } catch { return 0; } },
  };
}
