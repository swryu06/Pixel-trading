// ☁️ v228 보기만 폰 (서버 모드 켜짐): 서버 스트림으로 실시간 · 버튼은 서버 명령 (먼저 화면을 바꾸고 서버 답으로 확정·되돌림)
//  · 이 폰은 매매 안 함: 엔진 안 켬 · AI 안 부름 · 텔레그램 쉼 · 주문 문지기(🆘 때 팔기만)
//  · 가격·손익·차트는 이 폰이 빗썸 공개 시세로 바로 계산 (서버 보유 P 에 가격 없음)
//  · 끊겼다 다시 이으면: 짧으면 차례대로 보여 주고 · 길면 상태만 + '끊긴 동안 회의 2번 · 매수 1건' 한 줄
import * as S from './store.js';
import { setOrderGate, setFenceHook, relayBase, fenced } from './bithumb.js';
import { makeLink, playQueue, countCnt, summaryText, MSG, SL } from './srvlink.js';
import { sosState, makeViewGate, sosSell, sosLog, flushExtsell, sosCardHtml, openBithumb, SOS_MSG } from './sos.js';
import { loadOn, saveOn, fenceNow, switchOn, switchOffFlat, resumeArming, bootRule, resolveRule, offDone, abortText, offProgText, SM, SM_MSG } from './srvmode.js';
import { snapshot, pullRecords, secretVals } from './migrate.js';
import { dataLine } from './datause.js';
import { LivePrices } from './live.js';
import { UI_FWD, srvIdle } from './srvhost.js';

export const VMSG = Object.freeze({
  bar: '☁️ 서버가 매매 중 · 이 폰은 보기·조종만', viewOnly: '☁️ 서버가 매매 중 · 버튼은 서버로 보내요', enter: '☁️ 서버 모드가 켜져 있어 이 폰은 보기만 해요',
  orphan: n => `📱 이 폰 보유 ${n}개는 서버가 몰라요`, stopAsk: '서버 근무를 끌까요? 보유 감시도 멈춰요', autoOff: '서버 오토를 멈출까요?', sellAsk: n => `서버가 ${n}을(를) 지금 팔까요?`,
  offOrphan: list => `📱 이 폰만의 보유 ${list.length}개(${list.join('·')})는 서버가 팔지 않아요 → 끈 뒤 이 폰이 계속 감시`,
  keptOrphan: list => `📱 이 폰만의 보유 ${list.length}개(${list.join('·')})는 그대로 두고 이 폰이 감시해요 (서버가 팔지 않음)`,
  sosAsk: n => `🆘 이 폰에서 ${n}을(를) 시장가로 팔까요?`, sosAll: '🆘 서버가 알던 보유를 모두 시장가로 팔까요?', importBlock: '서버 모드에선 불러오기 안 돼요', exportNote: '폰 기록은 서버 모드 켠 때까지예요',
});
// 서버 보유 P → 이 폰 화면용 보유 (저장 안 함)
export const toPos = (p, mode = 'live') => ({ id: 'srv:' + p.m, market: p.m, name: p.n || String(p.m).replace(/^KRW-/, ''), qty: +p.q || 0, entry: +p.e || 0, cost: (+p.q || 0) * (+p.e || 0), stop: +p.s || 0, initStop: +p.s || 0, target: +p.tg || 0, via: p.via || 'meet', openedAt: +p.o || Date.now(), mode, srv: true, ...(p.add ? { adding: true } : {}) });
// 이 폰 기록에만 있는 보유 (서버가 모름)
export function orphansOf(localPos, srvPos) {
  const have = new Set((srvPos || []).map(p => p.m));
  return (localPos || []).filter(p => p?.market && !have.has(p.market) && (+p.qty || 0) > 0);
}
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
// 🔧 v228 2회차: 펜스가 꺼졌는데 서버가 코인을 가진 채 쉼 (pt-fence off --force · 다시 확인에서 보유 남음) → 이 폰이 맡을 때
const RESUME_HELD = n => `서버가 남긴 보유 ${n}개를 이 폰이 맡아 손절·목표를 봐요 (빗썸 잔고에 있는 만큼만 · 그 밖의 예전 폰 보유는 되살리지 않아요). 이어서 할까요?`;
// 서버가 코인을 가진 채 꺼졌나 (쉼 · 보유 0 이 아님)
export const srvHeld = m => !!(m && (+m.held > 0 || (m.forced && !m.parked)));
// 🔧 v228 3회차: 펜스가 꺼졌는데 서버 상태를 모름(답 없음 · 서버 프로그램이 죽은 채 pt-fence off --force) 또는 서버가 아직 켜짐이라 함 = 서버 코인이 남았을 수 있음 → 보유 카드
export const srvMaybeHeld = m => m == null || srvHeld(m) || m.on === true || m.mode === 'on';
const coinOf = (acc, c) => { const a = (Array.isArray(acc) ? acc : []).find(x => x?.currency === c); return a ? (+a.balance || 0) + (+a.locked || 0) : 0; };
// 서버 보유 P 목록 → 이 폰 보유 (빗썸 잔고에 있는 만큼 · 5천원 아래는 뺌) · 잔고를 못 읽으면 throw
export async function adoptHeld(list, { api, mode = 'live', now = () => Date.now() } = {}) {
  const acc = mode === 'live' ? await api.accounts() : null;
  const out = [];
  for (const p of list || []) {
    if (!p || typeof p.m !== 'string' || !/^KRW-[A-Z0-9]{1,15}$/.test(p.m) || out.some(x => x.market === p.m)) continue;
    const q = acc ? Math.min(+p.q || 0, coinOf(acc, p.m.slice(4))) : +p.q || 0;
    if (!(q > 0) || q * (+p.e || 0) < 5000) continue;
    const x = toPos({ ...p, q }, mode);
    delete x.srv; delete x.adding; x.id = `held-${now()}-${out.length}`; x.cost = q * (+p.e || 0);
    out.push(x);
  }
  return out;
}
export const RECS_KEY = 'pt.srvRecs';
// 🔧 v228 2회차: 마지막으로 받은 서버 보유 (앱을 다시 열었는데 서버가 답이 없을 때 🆘 카드가 쓸 것) · { sid, at, pos }
export const POS_KEY = 'pt.srvPos';
// 🔧 v228 4회차: 보는 동안 서버가 한 번이라도 가졌던 코인 (끄기 뒤 이 폰 보유 중 무엇을 지울지 · 끄는 동안 서버 보유는 줄어들어 마지막 목록만으로는 모름)
export const srvMkOf = ls => { try { const o = JSON.parse(ls?.getItem(POS_KEY) || 'null'); return new Set([...(Array.isArray(o?.mk) ? o.mk : []), ...(Array.isArray(o?.pos) ? o.pos.map(p => p?.m) : [])].filter(m => typeof m === 'string')); } catch { return new Set(); } };
const posGet = ls => { try { const o = JSON.parse(ls?.getItem(POS_KEY) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const posPut = (ls, patch) => { try { ls?.setItem(POS_KEY, JSON.stringify({ ...(posGet(ls) || {}), ...patch })); } catch { /* 메모리만 */ } };
// 🔧 v228 r2회차: 코인마다 서버가 가졌던 가장 많은 양 (같은 코인을 이 폰도 따로 가졌을 때 서버 몫만 빼려고) · { 'KRW-ADA': 20 }
export const srvMqOf = ls => { const o = posGet(ls), q = {}; for (const [m, v] of Object.entries(o?.mq && typeof o.mq === 'object' ? o.mq : {})) if (Number.isFinite(+v) && +v >= 0) q[m] = +v; for (const p of Array.isArray(o?.pos) ? o.pos : []) if (typeof p?.m === 'string' && Number.isFinite(+p.q)) q[p.m] = Math.max(q[p.m] || 0, +p.q); return q; };
// 🔧 v228 r2회차: 서버가 그 코인을 안 가졌을 때 본 이 폰만의 보유 (📱 카드에 뜬 것) · { 'KRW-ADA': 50 } → 서버가 나중에 같은 코인을 사고팔아도 이 폰 몫은 남김
export const phoneOnlyOf = ls => { const o = posGet(ls); return o?.ph && typeof o.ph === 'object' ? o.ph : {}; };
// 📱 카드에서 이 폰이 판 코인 (orphanDone 이 문자열 = 전부 끝 · 맡기기) · { sid, ms: [...] } = 판 코인만
export const orphanSoldOf = o => new Set(o?.orphanDone && typeof o.orphanDone === 'object' && Array.isArray(o.orphanDone.ms) ? o.orphanDone.ms : []);
// 끄기 뒤 이 폰에 남길 보유 = 서버에 넘긴 적 없는 이 폰만의 보유 (서버가 팔지 않았음 → 이 폰이 계속 감시)
//  🔧 v228 r2회차: 코인 이름만으로 지우지 않음 · 📱 카드에 뜬 이 폰만의 보유는 남김 (서버가 같은 코인을 사고팔았어도 · 서버는 제 몫만 팖)
//   그 밖에 서버가 가졌던 코인은 서버가 가졌던 가장 많은 양만큼 뺌 (양을 모르면 지움 · 예전과 같음) · 📱 카드에서 판 코인은 지움
//   남긴 것은 빗썸 잔고로 다시 맞춤 (trimKept)
export function keepOnOff(o, localPos, srvMk, { mq = {}, ph = {} } = {}) {
  if (o?.handed || (o?.orphanDone && typeof o.orphanDone !== 'object')) return [];
  const done = orphanSoldOf(o);
  const mk = srvMk instanceof Set ? srvMk : new Set(srvMk || []);
  const out = [];
  for (const p of localPos || []) {
    if (!p?.market || !((+p.qty || 0) > 0) || String(p.id || '').startsWith('srv:') || done.has(p.market)) continue;
    if (Object.prototype.hasOwnProperty.call(ph || {}, p.market) || !mk.has(p.market)) { out.push(p); continue; }
    const m = +mq?.[p.market];
    if (!(Number.isFinite(m) && m >= 0)) continue;
    const q = +p.qty - m;
    if (q > 1e-12 && q * (+p.entry || 0) >= 5000) out.push({ ...p, qty: q, cost: q * (+p.entry || 0) });
  }
  return out;
}
export function loadSrvPos(ls, sid = '') { try { const o = JSON.parse(ls?.getItem(POS_KEY) || 'null'); return o && Array.isArray(o.pos) && (!sid || sid === '?' || !o.sid || o.sid === sid) ? o : null; } catch { return null; } }
// 이 폰 보유 기록을 지워도 되나: 서버에 넘겼거나(켠 폰 · 맡기기) 서버가 판 것 → 예전 보유를 되살리지 않음 · 서버가 모르는 이 폰만의 보유는 그대로
export const resetOk = o => !!(o?.handed || o?.orphanDone || o?.sid);
// 이 폰 기록을 보유 0 으로 (끄기 뒤 · 팔지 않고 꺼진 뒤 이어서) · 오토 끔 · 주문 기록 · 승인 카드 지움 (날짜별 손익은 그대로)
export function resetLocal(S, { kill = null, keep = [] } = {}) {
  const st = S.state();
  // 🔧 v228 4회차: 이 폰만의 보유(서버가 안 판 것)는 남김
  st.positions = Array.isArray(keep) ? keep.slice() : []; st.orderIntents = []; st.pending = null; if (Array.isArray(st.waits)) st.waits = [];
  if (st.auto && typeof st.auto === 'object') st.auto = { ...st.auto, on: false };
  if (kill != null) st.kill = !!kill;
  S.saveState(st);
  return st;
}

export function makeViewer({ engine, ui, doc = globalThis.document, esc = s => String(s ?? ''), render = () => {}, pushLog = () => {}, toast = () => {}, tgMute = () => {}, du = null, ls = globalThis.localStorage, dev = 'phone',
  confirm = q => globalThis.confirm(q), now = () => Date.now(), fetchImpl = (...a) => globalThis.fetch(...a), setI = setInterval, setT = setTimeout, LP = LivePrices, onLeave = () => {}, keepAwake = () => {} } = {}) {
  const V = { on: false, sid: '', M: { pos: [], run: {}, day: {}, mode: {} }, pend: null, sos: 'off', net: { phone: true, relay: true }, alert: null, orphan: null, stale: null, offMsg: '', offProg: '', finishing: false, busy: '', lastHealthAt: 0, playing: false, workers: new Set(), prices: null, flushing: false, flushAt: 0, lastRender: 0, switching: false, checking: false, fenceAt: 0, unk: 0, visAt: 0, lastWatchAt: 0, sellOn: false, jSince: 0, jLocal: null };
  const cfg = () => engine.cfg || {};
  // 🔧 v228b 검사: 서버가 '모드 꺼짐' 이라고 하면 (hi · snap · mode) 펜스로 확인 → 꺼졌으면 보기만을 그만둠 (아무도 매매 안 하는 틈 막기)
  const link = makeLink({ cfg, dev, fetchImpl, now, ls, du, onFrame: (f, m) => frame(f, m), onBacklog: p => backlog(p), onHi: d => { V.M.mode = d.mode || V.M.mode; if (d.mode && d.mode.on === false) recheck(); pullJournalSoon(1500); }, onStatus: () => {} });
  const keepH = o => (o?.handed ? { handed: true } : {}); // 이 폰 보유를 서버에 넘긴 적 있음 (옛 보유는 '서버가 모르는 보유' 가 아님)
  const slog = sosLog(ls);
  let orphanSell = false;
  const gate = makeViewGate({ armed: () => V.sos === 'arm' || orphanSell, dev, now });
  // 🔧 v228 2회차: 서버가 코인을 가진 채 꺼짐 → 이 폰은 팔기·취소만 (맡기 전까지 사지 않음)
  const heldGate = makeViewGate({ armed: () => !!V.stale?.held, dev, now });
  const heldList = () => (V.stale?.held || []);

  // ── 화면용 엔진 값 (저장 안 함: leaseHold 'srv' → store 가 state 를 안 씀)
  function syncEngine() {
    const M = V.M, st = engine.st;
    const mode = cfg().mode === 'hand' ? 'hand' : cfg().mode === 'live' ? 'live' : 'dry';
    st.positions = (M.pos || []).map(p => toPos(p, mode));
    const run = V.pend ? V.pend.run : M.run || {};
    st.kill = !!run.kill;
    st.auto = run.auto ? { ...(st.auto?.on ? st.auto : {}), on: true, bought: st.auto?.bought || 0, maxBuys: st.auto?.maxBuys ?? null } : null;
    st.pending = null; st.waits = []; st.orderIntents = [];
    st.day = { ...(st.day || {}), realized: +M.day?.real || 0, trades: +M.day?.n || 0, startEquity: +M.day?.start || st.day?.startEquity || 0 };
    if (Number.isFinite(+M.cash) && M.cash != null) st.cash = +M.cash;
    try { V.prices?.set(st.positions.map(p => p.market)); } catch { /* 시세만 */ }
  }
  function renderSoon() { const t = now(); if (t - V.lastRender < 200) return; V.lastRender = t; try { render(); } catch (e) { console.error(e); } }
  const callUi = (f, a, { quiet = false } = {}) => {
    if (!FWD.has(f) || typeof ui[f] !== 'function') return;
    if (f === 'busy' && Array.isArray(a)) { if (a[1]) V.workers.add(String(a[0])); else V.workers.delete(String(a[0])); }
    if (quiet && (f === 'fx' || f === 'alert')) return; // 소리·진동은 마지막 것만
    const aa = Array.isArray(a) ? a : [];
    if (f === 'sellMeet') V.sellOn = !!aa[0];
    try { ui[f](...aa); } catch (e) { console.error(e); }
  };
  function applyState(f) {
    const d = f.d || {};
    if (f.t === 'st') { Object.assign(V.M, d); if (d.pos && V.M.snapAt) keepPos(); if (d.run && V.pend && V.pend.done) V.pend = null; syncEngine(); }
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
  function keepPos() { try { const j = JSON.stringify(V.M.pos || []); if (j === posJ) return; posJ = j; const mk = srvMkOf(ls), mq = srvMqOf(ls); for (const p of V.M.pos || []) if (typeof p?.m === 'string') { mk.add(p.m); mq[p.m] = Math.max(mq[p.m] || 0, +p.q || 0); } posPut(ls, { sid: V.M.mode?.sid || V.sid || '', at: now(), pos: V.M.pos || [], mk: [...mk].slice(-300), mq }); } catch { /* 메모리만 */ } }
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
        if (o.meet?.on && o.stage) callUi('stage', [o.stage.n, o.stage.s]); else callUi('stage', ['', -1]);
        const now1 = new Set((o.busy || []).map(String));
        for (const w of [...V.workers]) if (!now1.has(w)) callUi('busy', [w, false]); // 끊긴 동안 일이 끝난 직원
        for (const w of now1) callUi('busy', [w, true]);
        if (!!o.sell !== V.sellOn) callUi('sellMeet', [!!o.sell]);
      }
      if (meta.prevAt) {
        const c = countCnt(f.d?.cnt, meta.prevAt), t = summaryText(c, meta.newBoot ? 0 : meta.gapMs || 0); // 서버가 다시 켜졌으면 '별일 없었어요' 라고 하지 않음 (모름)
        if (t) { pushLog('SYS', t); toast(t); }
      }
      if (f.d?.mode && f.d.mode.on === false) recheck();
      checkOrphans();
      renderSoon(); return;
    }
    if (f.t === 'ui') { if (uiHold) uiHold.push(f); else callUi(f.d?.f, f.d?.a); return; }
    if (f.t === 'trade') { if (f.d?.s === 'S') pullJournalSoon(2500); return; } // 말풍선·소리는 ui 프레임이 함 · 보유는 st 가 바꿈 · 판 것은 기록 탭용으로 받아 둠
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
      V.playing = true;
      try { await playQueue(plan.play.filter(f => f.t === 'ui'), { setT, apply: (f, o) => { if (V.on) callUi(f.d?.f, f.d?.a, { quiet: o.quiet }); } }); }
      catch (e) { console.error(e); }
      V.playing = false;
      if (uiHold === hold) { uiHold = null; if (V.on) for (const f of hold) callUi(f.d?.f, f.d?.a, { quiet: true }); }
      renderSoon(); return;
    }
    if (plan.mode === 'long') {
      for (const f of plan.state) if (f.t !== 'trade') applyState(f);
      for (const f of plan.office) callUi(f.d.f, f.d.a, { quiet: true });
      if (plan.summary) { pushLog('SYS', plan.summary); toast(plan.summary); }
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
  async function watch() {
    if (!V.on) return;
    const t0 = now();
    const gap = V.lastWatchAt ? t0 - V.lastWatchAt : 0; V.lastWatchAt = t0;
    if (doc?.hidden) { if (V.sos !== 'off') { V.sos = 'off'; paint(); } return; } // 화면이 꺼짐: 🆘 판단 안 함
    if (gap > 5e3) woke(t0); // 아이폰이 앱을 멈췄다 깨움 (visibilitychange 보다 먼저 올 수 있음)
    let st = sosSt(t0), t = t0;
    if (st.silentMs > SL.silentMs && t - V.lastHealthAt > 10e3) {
      V.lastHealthAt = t;
      const [h, bx] = await Promise.all([health(), bithumbUp()]);
      V.net = { phone: (globalThis.navigator?.onLine !== false) && (h || bx), relay: h };
      if (!V.on || doc?.hidden) return;
      t = now(); st = sosSt(t); // 🔧 v228b 검사: 기다리는 사이 바뀐 연결 상태로 (그사이 화면이 켜졌을 수 있음)
    } else if (st.silentMs <= SL.silentMs) V.net = { phone: true, relay: true };
    V.sos = sosState(st, V.net, t, V.sos);
    // 🆘 로 판 것 알리기: 스트림이 10초 넘게 건강하면 (켤 때 · 지난번에 못 보낸 것도) · 30초마다 다시
    if (V.sos === 'off' && st.conn && st.streamOkSince && t - st.streamOkSince >= SL.healthyMs && !V.flushing && t - V.flushAt > 30e3 && slog.unsent().length) {
      V.flushing = true; V.flushAt = t; flushExtsell({ log: slog, cmd: link.cmd }).finally(() => { V.flushing = false; });
    }
    if (!doc?.hidden && t - V.fenceAt > (loadOn(ls).offing || V.checkOff ? SM.offPollMs : 60e3)) recheck(); // 1분마다 펜스 (다른 폰·pt-fence off --force 로 꺼졌는지) · 끄는 중이면 5초마다
    paint();
  }
  function bannerText() {
    const st = link.status();
    if (st.silentMs > SL.silentMs) return { k: 'red', t: V.net.phone === false || globalThis.navigator?.onLine === false ? MSG.offline : `${MSG.silent} · 다시 연결 중…` };
    if (V.alert) return { k: 'yellow', t: V.alert.x, audit: V.alert.k === 'audit' };
    return null;
  }
  function paint() {
    if (!doc) return;
    const chip = el('srv-chip');
    if (chip) {
      chip.classList.toggle('hide', !V.on);
      if (V.on) { const c = link.chip(); chip.textContent = c.t; chip.className = `chip srvchip srv-${c.k}`; const g = du?.get?.(); chip.title = g ? dataLine(g) : ''; }
    }
    const bn = el('srv-banner');
    if (bn) {
      const b = V.on ? bannerText() : null, stale = V.stale;
      let h = '';
      if (V.on && V.offProg) h += `<div class="srvb srv-yellow"><b>${esc(V.offProg)}</b></div>`;
      else if (V.on && V.checkOff) h += `<div class="srvb srv-yellow"><b>${esc(SM_MSG.offCheck)}</b></div>`;
      if (V.on && V.offMsg) h += `<div class="srvb srv-red"><b>${esc(V.offMsg)}</b></div>`;
      if (stale) h += `<div class="srvb srv-yellow"><b>${esc(stale.why || SM_MSG.stale)}</b><div class="btnrow"><button type="button" data-vw="resume">${stale.held?.length ? '이 폰이 맡아 이어서 매매' : '이 폰으로 이어서 매매'}</button><button type="button" data-vw="watch">보기만</button></div></div>`;
      if (stale?.held) h += `<div class="srvb sos">${sosCardHtml({ state: 'arm', pos: stale.held, prices: engine.prices || {}, esc, msg: V.busy, unknown: !stale.held.length })}</div>`;
      if (b) h += `<div class="srvb srv-${b.k}"><b>${esc(b.t)}</b>${b.audit ? ' <button type="button" data-vw="ack">확인</button>' : ''}</div>`;
      if (V.on && V.sos !== 'off') h += `<div class="srvb sos">${sosCardHtml({ state: V.sos, pos: V.M.pos, prices: engine.prices || {}, esc, msg: V.busy, unknown: !V.M.snapAt, cachedAt: V.M.cachedAt || 0 })}</div>`;
      if (V.on && V.orphan?.length) h += `<div class="srvb srv-yellow"><b>${esc(VMSG.orphan(V.orphan.length))}</b> <small>${esc(V.orphan.map(p => p.name || p.market).join(' · '))}</small><div class="btnrow"><button type="button" data-vw="adopt">서버에 맡기기</button><button type="button" data-vw="osell">이 폰에서 팔기</button></div></div>`;
      if (bn.innerHTML !== h) bn.innerHTML = h;
      bn.classList.toggle('hide', !h);
    }
    if (!V.on) return;
    const run = V.pend ? V.pend.run : V.M.run || {}, pend = !!V.pend;
    const bs = el('b-start'); if (bs) { bs.classList.toggle('running', !!run.on); bs.classList.toggle('pending', pend && ['start', 'stop'].includes(V.pend?.cmd)); const t = run.on ? '● 서버 근무 중' : '▶ 서버 근무 시작'; if (bs.textContent !== t) bs.textContent = t; }
    const bk = el('b-kill'); if (bk) bk.classList.toggle('pending', pend && ['pause', 'resume'].includes(V.pend?.cmd));
    const ba = el('b-auto'); if (ba) ba.classList.toggle('pending', pend && V.pend?.cmd === 'auto');
    const bm = el('bar-msg'); if (bm) { const b = bannerText(); const t = b?.k === 'red' ? b.t : `${VMSG.bar}${run.exitOnly ? ' · 넘기는 중' : run.kill ? ' · ⏸ 새 매수 멈춤' : ''}${V.M.down ? ` · 🚧 ${V.M.down}` : ''}`; if (bm.textContent !== t) bm.textContent = t; }
    // 보유 '지금 매도' → 서버가 팖
    doc.querySelectorAll?.('[data-sell]')?.forEach(b => { if (String(b.dataset.sell).startsWith('srv:')) b.onclick = () => { B.sell(String(b.dataset.sell).slice(4)); }; });
  }
  async function onBanner(e) {
    const b = e.target?.closest?.('[data-vw],[data-sos-sell],[data-sos-all],[data-sos-app]'); if (!b) return;
    if (b.dataset.sosApp) { e.preventDefault?.(); openBithumb(); return; }
    if (b.dataset.vw === 'ack') { const m = V.alert?.m; V.alert = null; paint(); link.cmd('ackAudit', m ? { m } : {}).catch(() => {}); return; }
    if (b.dataset.vw === 'resume') { if (!(await resumeStale())) return; paint(); onLeave({ resume: true }); return; }
    if (b.dataset.vw === 'watch') {
      if (V.stale?.held) { toast('보기만 해요 · 서버가 남긴 코인은 아래에서 팔거나 맡아 주세요'); return; } // 🔧 v228 2회차: 손절을 아무도 안 보는 코인 카드는 안 지움
      V.stale = { watch: true }; saveOn({ ...keepH(loadOn(ls)), on: false, stale: true }, ls); toast('보기만 해요 · 이 폰은 매매 안 해요'); V.stale = null; paint(); return;
    }
    if (b.dataset.vw === 'adopt') { const list = V.orphan || []; const r = await link.cmd('adopt', { positions: list }); toast(r?.msg || ''); if (r?.ok) { V.orphan = null; saveOn({ ...loadOn(ls), orphanDone: V.M.mode?.sid || V.sid || '?' }, ls); } paint(); return; }
    if (b.dataset.vw === 'osell') {
      // 🔧 v228 r2회차: 판 코인(또는 빗썸에 이미 없음)만 끝 · 안 판 코인(아니요 · 실패)은 카드에 남고 끈 뒤에도 이 폰이 감시
      const list = V.orphan || [], sold = [];
      for (const p of list) {
        if (!confirm(`${VMSG.sosAsk(p.name || p.market)}\n(이 폰 기록 ${+(+p.qty || 0).toFixed(8)}개 · 빗썸 잔고와 다르면 적은 쪽만 팔아요)`)) continue;
        orphanSell = true;
        try { const r = await sosSell({ api: engine.api, pos: { m: p.market, q: p.qty }, px: engine.prices?.[p.market] || p.entry, log: row => slog.add({ ...row, sent: true }), now }); toast(r.msg); if (r?.ok || r?.gone) sold.push(p.market); } catch (x) { toast(String(x?.message || x).slice(0, 80)); } finally { orphanSell = false; }
      }
      const o1 = loadOn(ls);
      if (sold.length && typeof o1.orphanDone !== 'string') saveOn({ ...o1, orphanDone: { sid: V.M.mode?.sid || V.sid || '?', ms: [...new Set([...orphanSoldOf(o1), ...sold])] } }, ls);
      V.orphan = list.filter(p => !sold.includes(p.market)); paint(); return;
    }
    // 🔧 v228 2회차: 서버가 코인을 가진 채 꺼진 때(V.stale.held)도 같은 카드 · 서버는 쉬므로 서버에 알릴 것 없음 (sent)
    const heldMode = !V.on && !!V.stale?.held, list = heldMode ? heldList() : (V.M.pos || []);
    const all = !!b.dataset.sosAll, ms = all ? list.map(p => p.m) : [b.dataset.sosSell];
    if (!confirm(all ? VMSG.sosAll : VMSG.sosAsk(list.find(p => p.m === ms[0])?.n || ms[0]))) return;
    for (const m of ms) {
      const p = (heldMode ? heldList() : (V.M.pos || [])).find(x => x.m === m); if (!p) continue;
      if (!heldMode && V.sos !== 'arm') { toast('서버가 돌아왔어요 · 서버가 팔게 해 주세요'); break; }
      V.busy = `${p.n || m} 파는 중…`; paint();
      try {
        const r = await sosSell({ api: engine.api, pos: p, px: engine.prices?.[m] || p.e, log: row => slog.add(heldMode ? { ...row, sent: true } : row), now }); V.busy = r.msg; pushLog('SYS', `🆘 ${p.n || m} ${r.msg}`);
        if (heldMode && (r.ok || r.gone) && V.stale?.held) { V.stale.held = V.stale.held.filter(x => x.m !== m); saveHeld(); }
      } catch (x) { V.busy = `✗ ${String(x?.message || x).slice(0, 80)}`; }
      paint();
    }
  }
  function checkOrphans() {
    if (V.orphan != null) return;
    const on = loadOn(ls), sidNow = V.M.mode?.sid || '';
    if (on.handed) { V.orphan = []; return; } // 🔧 v228b 검사: 이 폰 보유는 예전에 서버로 넘겼음 (서버에 없으면 그사이 팔린 것 · 옛 기록으로 팔거나 맡기지 않음)
    if (typeof on.orphanDone === 'string' && on.orphanDone === (sidNow || on.orphanDone)) { V.orphan = []; return; }
    if (on.sid && sidNow && on.sid === sidNow) { V.orphan = []; return; } // 이 폰이 켠 서버 모드: 서버가 이 폰 보유를 받았음
    let local = []; try { local = (JSON.parse(S.rawOf('state') || 'null')?.positions) || []; } catch { local = []; }
    const sold = orphanSoldOf(on);
    const o = orphansOf(local, V.M.pos).filter(p => !sold.has(p.market));
    V.orphan = o;
    if (o.length) posPut(ls, { ph: { ...phoneOnlyOf(ls), ...Object.fromEntries(o.map(p => [p.market, +p.qty || 0])) } }); // 🔧 v228 r2회차: 서버가 안 가진 때 본 이 폰만의 보유
  }
  // 🔧 v228b 검사: 보기만을 그만두면 화면용 서버 보유(srv:…)를 버리고 이 폰 기록을 다시 읽음 (안 그러면 ⏸ 등이 서버 보유를 이 폰에 저장)
  function reloadLocal() { try { engine.reload?.(); } catch (e) { console.error(e); } }
  // 펜스가 꺼졌는데 서버가 '쉼 · 보유 0' 이 아님 (pt-fence off --force · 서버 보유 남음) → 멈춤 화면 (이 폰은 대표님 확인 뒤에만 매매)
  const staleWhy = m => (m == null ? SM_MSG.staleDown : m?.held > 0 ? SM_MSG.staleHeld : (m?.forced || m?.on === true || m?.mode === 'on') && !m?.parked ? SM_MSG.staleForced : SM_MSG.stale);
  // 🔧 v228 2회차: 서버가 코인을 가진 채 꺼짐 → 마지막으로 받은 서버 보유를 카드로 (🆘 팔기 · 이 폰이 맡기) · 팔기·취소만 되는 문지기
  //  🔧 v228 r2회차: 서버가 가졌던 코인 목록(mk · mq)과 이 폰만의 보유(ph)는 그대로 둠 (안 그러면 서버가 이미 판 코인이 이 폰 보유로 되살아남)
  function saveHeld() { try { const c = loadSrvPos(ls) || {}, mk = srvMkOf(ls), mq = srvMqOf(ls); posPut(ls, { sid: c.sid || '', at: c.at || now(), pos: V.stale?.held || [], mk: [...mk].slice(-300), mq }); } catch { /* 메모리만 */ } }
  function holdStale(why, held) {
    V.stale = { at: now(), why, held: Array.isArray(held) ? held.slice(0, 50) : [] };
    setOrderGate(heldGate);
  }
  function goStale(m = null) {
    // 🔧 v228 3회차: 펜스 꺼짐 + 서버 상태 모름(m 없음 · 서버 프로그램이 죽은 채 pt-fence off --force 등) = 서버 코인이 남았을 수 있음 → 보유 카드 (목록이 비어도 '모름 · 빗썸 앱 확인')
    const o = loadOn(ls), held = srvMaybeHeld(m) ? ((V.M.snapAt || V.M.cachedAt) ? (V.M.pos || []).slice() : (loadSrvPos(ls, o.sid)?.pos || [])) : null;
    leave(); reloadLocal();
    if (held) holdStale(staleWhy(m), held); else V.stale = { at: now(), why: staleWhy(m) };
    saveOn({ ...keepH(o), ...(o.sid ? { sid: o.sid } : {}), ...(o.orphanDone ? { orphanDone: o.orphanDone } : {}), on: false, stale: true, ...(held ? { held: 1 } : {}) }, ls);
    if (held) saveHeld();
    pushLog('GUARD', V.stale.why); paint();
  }
  // 🔧 v228 r1회차: 지우기 전에 남길 이 폰만의 보유 (keepOnOff · 서버가 가진 적 있는 코인은 뺌) · 지운 뒤 srvMk 비움
  function keptLocal(o) { let local = []; try { local = (JSON.parse(S.rawOf('state') || 'null')?.positions) || []; } catch { local = []; } return keepOnOff(o, local, srvMkOf(ls), { mq: srvMqOf(ls), ph: phoneOnlyOf(ls) }); }
  function clearMk() { if (posGet(ls)) posPut(ls, { mk: [], mq: {}, ph: {} }); }
  // 🔧 v228 r2회차: 남긴 이 폰 보유를 빗썸 잔고로 맞춤 (adoptHeld 와 같게: 수량 = min(기록, 잔고) · 5천원 아래는 뺌) · 예전 기록이 '있는 척하는 보유' 가 되지 않게
  //  실전만 · 잔고를 못 읽으면 그대로 두고 false (손절 감시를 잃지 않게 · 매도가 잔고 부족이면 엔진이 다시 맞춤)
  async function trimKept(ms) {
    const want = new Set(ms || []); if (!want.size || cfg().mode !== 'live' || !engine.api?.accounts) return true;
    let acc; try { acc = await engine.api.accounts(); } catch { pushLog('GUARD', '📱 남긴 보유를 빗썸 잔고로 확인하지 못했어요 · 빗썸 앱에서 확인해 주세요'); return false; }
    const live = !!engine.timer && engine.st && Array.isArray(engine.st.positions);
    const st = live ? engine.st : S.state();
    const out = [], cut = [];
    for (const p of st.positions || []) {
      if (!want.has(p?.market)) { out.push(p); continue; }
      const q = Math.min(+p.qty || 0, coinOf(acc, String(p.market).slice(4)));
      if (!(q > 0) || q * (+p.entry || 0) < 5000) { cut.push(p.name || p.market); continue; }
      out.push(q < +p.qty ? { ...p, qty: q, cost: q * (+p.entry || 0) } : p);
    }
    if (out.length !== (st.positions || []).length || out.some((p, i) => p !== st.positions[i])) {
      st.positions = out; try { S.saveState(st); } catch (e) { console.error(e); }
      if (!live) reloadLocal();
      if (cut.length) pushLog('GUARD', `📱 빗썸에 없는 예전 보유 ${cut.length}개는 지웠어요 (${cut.join('·')})`);
    }
    return true;
  }
  // 멈춤 화면 → 이 폰으로 이어서: 두 번 묻고 · 예전 보유를 되살리지 않음 (넘긴 폰은 보유 0 으로)
  //  🔧 v228 2회차: 서버가 남긴 보유가 있으면 빗썸 잔고를 확인해 이 폰이 맡음 (손절·목표 그대로) · 잔고를 못 읽으면 안 넘어감
  async function resumeStale() {
    const held = V.stale?.held || null;
    if (!confirm(RESUME_ASK) || !confirm(held?.length ? RESUME_HELD(held.length) : RESUME_ASK2)) return false;
    let mine = [];
    if (held?.length) {
      const mode = cfg().mode === 'hand' ? 'hand' : cfg().mode === 'live' ? 'live' : 'dry';
      try { mine = await adoptHeld(held, { api: engine.api, mode, now }); } catch { toast('빗썸 잔고를 못 읽었어요 · 다시 눌러 주세요 (서버 보유는 아직 아무도 안 봐요)'); return false; }
    }
    const o = loadOn(ls);
    // 🔧 v228 r1회차: 서버가 가진 적 없는 이 폰만의 보유(펜스로 보기만이 된 폰 등)는 남김 (finishOff 와 같음 · 서버가 팔지 않았음 → 이 폰이 감시)
    let kept = [];
    //  🔧 v228 r2회차: 서버가 남긴 코인과 같은 코인을 이 폰도 따로 가졌으면 (📱 카드에 뜬 것) 지우지 않고 합침 → 빗썸 잔고로 맞춤 (trimKept)
    if (resetOk(o) || held) { try { kept = keptLocal(o); resetLocal(S, { keep: kept }); } catch (e) { console.error(e); kept = []; } clearMk(); }
    if (mine.length) {
      try {
        const st = S.state(), by = new Map();
        for (const p of [...kept, ...mine]) {
          if (!p?.market) continue;
          const a = by.get(p.market);
          if (!a) { by.set(p.market, p); continue; }
          const q = (+a.qty || 0) + (+p.qty || 0), cost = (+a.qty || 0) * (+a.entry || 0) + (+p.qty || 0) * (+p.entry || 0);
          by.set(p.market, { ...p, qty: q, cost, entry: q > 0 ? cost / q : +p.entry || 0 }); // 손절·목표는 서버가 쓰던 것
        }
        st.positions = [...by.values()]; S.saveState(st);
      } catch (e) { console.error(e); toast('보유를 저장하지 못했어요'); return false; }
      pushLog('GUARD', `📱 서버가 남긴 보유 ${mine.length}개를 이 폰이 맡았어요`);
    }
    reloadLocal();
    await trimKept([...kept, ...mine].map(p => p.market));
    if (held) { setOrderGate(null); try { ls?.removeItem(POS_KEY); } catch { /* 그대로 */ } }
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
      const o = loadOn(ls), kill = !!V.M.run?.kill;
      leave();
      const rec = { sid: String(m?.sid || ''), since: Math.max(0, (+o.at || 0) - 60e3), done: false };
      try { ls?.setItem(RECS_KEY, JSON.stringify(rec)); } catch { /* 그대로 */ }
      // 🔧 v228 4회차: 서버가 모르는 이 폰만의 보유(펜스로 보기만이 된 폰 등)는 안 지움 (서버가 팔지 않았음 → 이 폰이 감시)
      let kept = [];
      if (resetOk(o) || o.offing) {
        try { kept = keptLocal(o); resetLocal(S, { kill, keep: kept }); } catch (e) { console.error(e); kept = []; }
      }
      clearMk();
      saveOn({ on: false }, ls);
      V.stale = null; V.offMsg = ''; V.offProg = '';
      await pullRecs().catch(() => false);
      reloadLocal();
      if (kept.length) { await trimKept(kept.map(p => p.market)); try { const ms = new Set((S.state().positions || []).map(p => p.market)); kept = kept.filter(p => ms.has(p.market)); } catch { /* 그대로 */ } }
      const msg = SM_MSG.offDoneFlat(+m?.sold || 0, m?.dust || []) + (kept.length ? ` · ${VMSG.keptOrphan(kept.map(p => p.name || String(p.market).replace(/^KRW-/, '')))}` : '');
      pushLog('GUARD', msg); toast(msg);
      onLeave({ flat: true, boot, kill: false, msg });
      paint();
    } finally { V.finishing = false; }
  }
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
    // 🔧 v228 2회차: 서버가 남긴 보유가 있으면 카드의 '이 폰이 맡아 이어서' 로 (빗썸 잔고 확인이 필요해 여기서 바로 못 함)
    if (V.stale?.held) { toast('위 카드에서 \'이 폰이 맡아 이어서 매매\' 를 눌러 주세요 (서버가 남긴 보유)'); paint(); return false; }
    if (V.stale || loadOn(ls).stale) {
      // 다시 연 앱: 확인 화면은 resumeStale 이 (두 번 묻기 · 비동기) → 여기서는 같은 두 번 묻기만 하고 보유 0 으로
      if (!confirm(RESUME_ASK) || !confirm(RESUME_ASK2)) return false;
      const o = loadOn(ls);
      if (resetOk(o)) { let kept = []; try { kept = keptLocal(o); resetLocal(S, { keep: kept }); } catch (e) { console.error(e); } clearMk(); reloadLocal(); if (kept.length) trimKept(kept.map(p => p.market)).catch(() => {}); } // 🔧 r2회차: 남긴 보유는 빗썸 잔고로 곧 맞춤
      V.stale = null; saveOn({ on: false }, ls); paint(); return true;
    }
    return true;
  }
  // ── 기록 탭: 서버 거래 일지 (화면용 · 저장 안 함)
  let jT = null, jBusy = false;
  const jAt = x => (x && typeof x === 'object' ? Date.parse(x.at) || +x.at || +x.t || 0 : 0);
  function pullJournalSoon(ms = 0) { if (!V.on || jT) return; jT = setT(() => { jT = null; pullJournal().catch(() => {}); }, ms); }
  async function pullJournal() {
    if (!V.on || jBusy || doc?.hidden) return false;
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
    if (!o.on || (sid && sid !== '?' && o.sid !== sid)) saveOn({ ...keepH(o), ...(o.offing ? { offing: o.offing, offAt: o.offAt } : {}), on: true, sid: sid || o.sid || '?' }, ls); // pt.srvOn 이 먼저 (끄는 중이었으면 그대로)
    // 🔧 v228 2회차: 이 페이지가 서버 상태(snap)를 아직 못 받았으면 마지막으로 받은 서버 보유로 시작 (🆘 카드용 · snap 이 오면 바뀜)
    // 🔧 v228 r4회차: 같은 페이지에서 다시 켬 (나왔다 다시 들어옴) → 지난번 서버 상태(snap)를 지금 것처럼 쓰지 않음 · 첫 snap 전까지 '모름 / 마지막으로 받은'
    V.M = { pos: [], run: {}, day: {}, mode: {} };
    { const c = loadSrvPos(ls, sid); V.M = { ...V.M, pos: c ? c.pos : [], cachedAt: c ? +c.at || 0 : 0 }; }
    V.on = true; V.sid = sid; V.stale = null; V.offMsg = ''; V.orphan = null; V.unk = 0; woke(now()); V.fenceAt = now(); V.jLocal = null; V.sellOn = false;
    S.setLeaseHold('srv'); try { S.storeIssue.switchHold = 0; } catch { /* 그대로 */ }
    try { engine.stop(); } catch { /* 그대로 */ }
    try { engine.stopRt?.(); } catch { /* 그대로 */ }
    setOrderGate(gate); tgMute(true);
    try { if (!V.prices && LP) V.prices = new LP({ onPrice: (m, px) => { engine.prices[m] = px; }, onBytes: n => du?.add('p', n) }); } catch { V.prices = null; } // 📶 🔧 v228b 받은 크기 그대로
    try { syncEngine(); } catch { /* 화면만 */ }
    link.start(); paint();
    pullJournalSoon(1500);
    try { onEnterHook(); } catch (e) { console.error(e); }
  }
  function leave() {
    if (!V.on) return;
    V.on = false; link.stop(); setOrderGate(null); try { S.clearViewData?.(); } catch { /* 그대로 */ } S.setLeaseHold(''); tgMute(false);
    if (jT) { try { clearTimeout(jT); } catch { /* 시험 */ } jT = null; } V.jLocal = null;
    try { V.prices?.set([]); } catch { /* 시세만 */ }
    V.pend = null; V.sos = 'off'; V.playing = false; V.checkOff = false; uiHold = null; paint();
  }
  // 이 폰이 매매 중인데 Caddy 가 '서버 모드' 라고 막음 → 바로 보기만
  setFenceHook(name => {
    if (name === 'pt_srvmode' && !V.on && !S.storeIssue.switchHold) { saveOn({ on: true, sid: '?' }, ls); pushLog('GUARD', VMSG.enter); enter('?'); }
    else if (name === 'pt_srvoff') { try { console.error('pt_srvoff on phone'); } catch { /* 기록만 */ } }
  });
  let onEnterHook = () => {};
  if (doc) { doc.addEventListener?.('visibilitychange', () => { if (V.on) { link.vis(); if (doc.hidden) { V.prices?.set([]); V.sos = 'off'; } else { woke(now()); syncEngine(); recheck(); pullJournalSoon(1500); } paint(); } }); }
  globalThis.addEventListener?.('online', () => { if (V.on) link.kick(); });
  globalThis.addEventListener?.('pageshow', () => { if (V.on) { woke(now()); link.kick(); } });
  try { el('srv-banner')?.addEventListener('click', onBanner); } catch { /* 화면 없음 */ }
  try { setI(() => { watch().catch(() => {}); }, 1000); } catch { /* 시험 */ }

  // ── 서버 모드 켜기·끄기 (⚙)
  // 🔧 v228 r2회차: 켜기 답을 잃음 → 팔기만 (손절·매도·취소는 나감 · 새 매수 · 새 회의는 안 함) · 펜스가 정해질 때까지 주인으로 안 돌아감
  //  🔧 r3회차: 앱이 꺼졌다 다시 열려도 (pt.srvOn.arming) 같은 '팔기만' + 뒤에서 확인 (boot → armingBoot)
  const sellOnly = () => { S.storeIssue.switchHold = 1; setOrderGate({ headers(body, method) { if (method === 'DELETE' || body?.side === 'ask') return {}; throw fenced('☁️ 서버가 켰는지 확인 중 · 이 폰은 팔기만 해요', 'switch'); } }); };
  const unSellOnly = () => { try { if (!V.on) { S.storeIssue.switchHold = 0; setOrderGate(null); } } catch { /* 그대로 */ } };
  const armView = sid => { saveOn({ on: true, sid, handed: true, at: now() }, ls); V.lostAt = 0; S.storeIssue.switchHold = 0; enter(sid, { fresh: true }); };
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
  async function turnOn({ full = true, onProgress = () => {} } = {}) {
    if (V.on) return { ok: false, msg: '이미 서버 모드예요' };
    if (V.lostAt) return { ok: false, msg: SM_MSG.lostWait };
    let sellTried = false;
    const hold = on => {
      if (on) { S.storeIssue.switchHold = 1; setOrderGate({ headers(body, method) { if (method === 'DELETE' || body?.side === 'ask') sellTried = true; throw fenced('☁️ 서버로 넘기는 중 (잠깐)', 'switch'); } }); }
      else { S.storeIssue.switchHold = 0; setOrderGate(null); }
    };
    const r = await switchOn({ link, engine, S, ls, dev, full, cfg, idle: () => srvIdle(engine), hold, sellOnly, onLate, cancelled: () => V.on, sellTried: () => sellTried, runOf: () => ({ run: !!engine.timer, auto: !!engine.st.auto?.on, kill: !!engine.st.kill }), onProgress, fence: () => fenceNow(cfg(), { fetchImpl, du }), enterView: armView });
    if (!r.ok && !r.pending) { try { S.storeIssue.switchHold = 0; if (!V.on) setOrderGate(null); } catch { /* 그대로 */ } }
    if (r.pending) pushLog('GUARD', `☁️ ${r.msg}`);
    return r;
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
    // 🔧 v228 r4회차: 켜기 답을 잃고 앱이 꺼졌다가 펜스 on 으로 다시 열림 → armView 와 같은 길 (handed 표시를 남김 · 끌 때 넘긴 보유를 이 폰 보유로 되살리지 않음)
    if (rule === 'viewer' && o.arming && !o.on) { armView(o.arming); return 'viewer'; }
    if (rule === 'viewer') { enter(o.sid || o.arming || '?'); return 'viewer'; }
    if (rule === 'arming') { V.armP = armingBoot(o.arming); return 'arming'; } // 🔧 v228 r3회차: 팔기만으로 시작 (보유 감시는 이 폰이 계속) · 확인되면 보기만 또는 주인 // 끄는 중(offing)이었으면 watch 가 5초마다 확인
    if (rule === 'resolveOff') {
      let m = null; try { m = (await link.get('mode')).j; } catch { m = null; }
      if (offDone(m)) { await finishOff(m, { boot: true }); return 'owner'; }
      // 🔧 v228 1회차: /srv/mode 를 한 번 못 받음 (LTE·서버 프로그램 다시 켜짐) 또는 서버가 빗썸으로 다시 확인하는 중 (held -1)
      //  → 바로 '멈춤' 이 아님: 보기만(주문 안 함)으로 두고 5초마다 다시 확인 (recheck · 세 번 못 받으면 그때 멈춤) · 서버가 '쉼 · 보유 0' 이라고 할 때만 이 폰이 주인
      if (resolveRule('off', m, o.offing || '') === 'unknown') { enter(o.sid || '?'); V.checkOff = true; V.fenceAt = now() - 60e3; paint(); return 'checking'; }
      const held = srvMaybeHeld(m); // 🔧 v228 3회차
      if (held) holdStale(staleWhy(m), loadSrvPos(ls, o.sid)?.pos || []); else V.stale = { at: now(), why: staleWhy(m) };
      saveOn({ ...o, offing: undefined, on: false, stale: true, ...(held ? { held: 1 } : {}) }, ls); paint(); return 'stale';
    }
    pullRecs().catch(() => {}); // 지난 끄기 뒤 못 받은 기록
    if (o.stale && o.held) { holdStale(SM_MSG.staleHeld, loadSrvPos(ls, o.sid)?.pos || []); paint(); return 'stale'; } // 🔧 v228 2회차: 서버가 남긴 보유 카드 그대로
    if (o.stale) { V.stale = { at: now() }; paint(); return 'stale'; }
    return 'normal';
  }
  return {
    get on() { return V.on; }, get V() { return V; }, link, enter, leave, press, B, paint, frame, backlog, boot, turnOn, turnOff, checkOrphans, gate, syncEngine, recheck, localOk, resumeStale, watch, finishOff, pullRecs, get offing() { return loadOn(ls).offing || ''; }, get lostWait() { return !!V.lostAt; },
    set onEnter(f) { onEnterHook = typeof f === 'function' ? f : () => {}; },
    exportNote: VMSG.exportNote, importBlock: VMSG.importBlock,
    estimate: full => { try { return snapshot({ ls, S, run: { run: !!engine.timer, auto: !!engine.st.auto?.on, kill: !!engine.st.kill }, full, cfg: cfg() }).total; } catch { return 0; } },
  };
}
