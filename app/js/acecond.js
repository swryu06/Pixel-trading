// ⏳ v228.67 승우 조건부 승인 (대표님 '승인률 높이기' 1번)
//  승우가 기각(관망)하면서 "체결 속도 1배 넘으면 삼" 같은 조건 하나를 고정 목록에서 고를 수 있음 (cond · 없으면 kind 'none')
//   kind: flowSpeed 체결 속도 배(≥) · buyRatio 1분 시장가 매수 %(≥) · bigShare 큰 체결 비중 %(≤) · wallEaten 위 매도벽 소진 %(≥)
//         priceAbove 가격 원(≥ · 지금보다 위 · 추격 한도 안) · pullbackTo 가격 원(≤ · 지금보다 아래 · 손절 위)  · ttlMin 1~5분
//   목록 밖·범위 밖·방향이 다른 조건은 버림 (없는 것과 같음) · AI 추가 호출 없음
//  코드가 최대 5분 지켜봄 (빗썸 체결·호가 · 이미 쓰는 주소만 · 10초마다 · 한 번에 3개까지)
//   👻 그림자(증명 전 · ⚙ shadow): 조건 닿음·시각·가격만 기록 → 65분 뒤 1분봉으로 채점: x0(회의 때 바로 샀다면) · x1(조건 닿을 때 샀다면) (비용 뺌 · 규칙대로)
//   ✅ 증명: 닿은 조건 30건↑ · x1 평균 > 0 · t > 1 · 보통 승인(점수판 xr) 평균보다 0.1%p 넘게 나쁘지 않음 → 실전 (⚙ auto)
//   🟢 실전: 닿으면 회의 결과 그대로(리스크 위원회 결론 포함) 지금 가격으로 손절·목표를 같은 % 로 다시 맞춰 엔진 propose (확신도 관문·한도·새 매수 멈춤·브레이커·기대 수익·호가 깊이·타임머신 등 그대로)
//         회의 가격보다 min(0.5%, 손절 폭 × 0.5) 넘게 올랐으면 안 삼 · 손절 값 아래로 내려가면 끝 · 보유·결재 대기·대기 작전 코인이면 안 삼
//   🟢 v228.221 (대표님 결정): 증명을 안 기다리고 바로 실전 · 크기 ×0.5 까지 · 코드 결함(큰 악재·얇은 호가·목표 앞 매도벽·손익 비율)이면 안 삼 · 대기 작전·👔 작게 사기는 줄이지 않고 같이 둠 (먼저 닿은 쪽만 삼 · waitgo.js)
//   ↩ 실전 조건부 매수 최근 20건 합 < 0 → 3일 그림자 → 다시 실전
import { refOk, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, srvView } from './store.js';
import { tapeOf, TAPE } from './tape.js';
import { simTrade, kstTo } from './backtest.js';
import { nowBars } from './entry.js';
import { normCandles } from './ta.js';
import { trades as jTrades, preds as jPreds, roundTrip } from './journal.js';
import { aceXr, tStat } from './acenote.js';
import { bmCheck, bmRow } from './buymore.js';

export const AC = Object.freeze({ keep: 300, ttlMax: 5, pollMs: 10e3, maxOn: 3, k: 0.5, runPct: 0.5, runR: 0.5, minMet: 30, t: 1, slack: 0.1, revN: 20, offDays: 3, gradeMin: 65, gradeEvery: 5 * 60e3, dropH: 16, perRun: 2, st: 'aceCondSt', log: 'aceCondLog' });
export const AC_KINDS = Object.freeze(['flowSpeed', 'buyRatio', 'bigShare', 'wallEaten', 'priceAbove', 'pullbackTo']);
// 고정 목록: 방향 · 범위
const SPEC = Object.freeze({ flowSpeed: { op: '>=', lo: 0.5, hi: 10 }, buyRatio: { op: '>=', lo: 50, hi: 100 }, bigShare: { op: '<=', lo: 0, hi: 90 }, wallEaten: { op: '>=', lo: 10, hi: 100 }, priceAbove: { op: '>=' }, pullbackTo: { op: '<=' } });
const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100, r3 = x => +(+x).toFixed(3);
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const won = v => (+v).toLocaleString('ko-KR', { maximumFractionDigits: 8 });

export const acMode = cfg => (cfg?.aceCond === 'off' ? 'off' : cfg?.aceCond === 'shadow' ? 'shadow' : 'auto');
// 🟢 v228.221 바로 실전 (go): 한 번도 안 옮긴 기록은 실전으로 봄 → 첫 점검 때 그 시각부터 셈 (그 뒤 거래로만 3일 연습)
export const acState = () => { let s = null; try { s = load(AC.st, null); } catch { s = null; } s = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; return s.go ? s : { ...s, ph: 'live', until: 0 }; };
export const acLog = () => { try { const a = load(AC.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const putLog = a => { try { save(AC.log, a.slice(-AC.keep)); } catch { /* 기록만 */ } };
const acRest = (now, st) => st.ph === 'rest' && fin(st.until) && now < st.until;
// 실전으로 사나 (⚙ auto · 증명됨 · 쉬는 중 아님)
export const acLive = (cfg, now = Date.now(), st = acState()) => acMode(cfg) === 'auto' && st.ph === 'live' && !acRest(now, st);

// 조건만 두고 대기 작전·👔 작게 사기를 안 붙이는 예전 방식인가 (⚙ waitGo 끔일 때만 · 켬이면 먼저 닿은 쪽이 사고 나머지는 정리)
export const acSolo = cfg => (cfg?.waitGo === false || cfg?.waitGo === 'off') && acLive(cfg);

// 승우 답 칸 (구조화 출력) · 지시문 한 문장 (고정 · 캐시 그대로)
export const AC_SCHEMA = () => ({ type: 'object', properties: { kind: { type: 'string', enum: [...AC_KINDS, 'none'] }, op: { type: 'string', enum: ['>=', '<='] }, value: { type: 'number' }, ttlMin: { type: 'number' } }, required: ['kind', 'op', 'value', 'ttlMin'], additionalProperties: false });
export const AC_RULE = ' ⏳ 조건부: reject 이지만 근거는 괜찮고 지금 체결 힘·가격 타이밍만 모자라 5분 안에 아래 조건 하나가 채워지면 사도 될 때만 cond 에 적습니다: flowSpeed(체결 속도 평소 대비 배, >=) · buyRatio(1분 시장가 매수 %, >=) · bigShare(큰 체결 비중 %, <=) · wallEaten(위 매도벽 소진 %, >=) · priceAbove(가격 원, >= · 지금보다 조금 위) · pullbackTo(가격 원, <= · 지금보다 아래 · 손절 위). ttlMin 1~5. 조건이 없거나 approve·modify 면 kind 는 none. 조건이 채워지면 코드가 같은 검사를 모두 다시 거쳐 삽니다.';

// 회의 가격 대비 추격 한도 % (min(0.5%, 손절 폭 × 0.5))
export const acRunPct = sp => r3(fin(sp) && sp > 0 ? Math.min(AC.runPct, sp * AC.runR) : AC.runPct);
// 승우 cond → 정리된 조건 { k, op, v, ttl } · 목록 밖·범위 밖이면 null
export function acParse(c, { px0, sp } = {}) {
  if (!c || typeof c !== 'object' || !AC_KINDS.includes(c.kind)) return null;
  const S = SPEC[c.kind], v = +c.value;
  if (c.op !== S.op || !fin(v)) return null;
  const ttl = Math.round(+c.ttlMin);
  const t = fin(ttl) && ttl >= 1 ? Math.min(AC.ttlMax, ttl) : AC.ttlMax;
  if (c.kind === 'priceAbove') { if (!(px0 > 0) || !(v > px0) || v > px0 * (1 + acRunPct(sp) / 100)) return null; }
  else if (c.kind === 'pullbackTo') { if (!(px0 > 0) || !(v < px0) || (fin(sp) && sp > 0 && v <= px0 * (1 - sp / 100))) return null; }
  else if (v < S.lo || v > S.hi) return null;
  return { k: c.kind, op: S.op, v: r3(v), ttl: t };
}
const KO = { flowSpeed: v => `체결 속도 ${v}배 넘으면`, buyRatio: v => `1분 시장가 매수 ${v}% 넘으면`, bigShare: v => `큰 체결 비중 ${v}% 아래면`, wallEaten: v => `위 매도벽 소진 ${v}% 넘으면`, priceAbove: v => `${won(v)}원 넘으면`, pullbackTo: v => `${won(v)}원까지 내려오면` };
export const acText = c => (c && KO[c.k] ? `${KO[c.k](c.v)} 삼 (${c.ttl}분)` : '');
export const acSay = (c, live) => `⏳ 승우 조건부: ${acText(c)}${live ? '' : ' · 👻 기록만'}`;

// 지금 값 (체결 tapeOf · 가격) → 조건 값 · 모르면 null
//  o.ob: 이번에 호가를 읽었나 · o.wallPx: 전에 본 위 매도벽 가격 (벽이 없어졌을 때 먹혔는지 보려고)
export function acVal(k, t, px, o = {}) {
  if (k === 'priceAbove' || k === 'pullbackTo') return px > 0 ? px : null;
  if (!t || !(t.n >= TAPE.minTrades)) return null; // 체결이 너무 적으면 모름
  if (k === 'flowSpeed') return fin(t.paceX) ? t.paceX : null;
  if (k === 'buyRatio') return fin(t.buyPct1) ? t.buyPct1 : fin(t.buyPct) ? t.buyPct : null;
  if (k === 'bigShare') return t.valKRW > 0 ? Math.round(((t.whaleBuy || 0) + (t.whaleSell || 0)) / t.valKRW * 100) : null;
  if (k === 'wallEaten') { // 호가 못 읽음 → 모름 · 벽이 없어졌으면 그 가격 위에서 거래됐을 때만 다 먹힌 것 (그냥 치운 벽은 모름)
    if (!o.ob) return null;
    if (t.askWall) return t.askWall.eatPct || 0;
    return o.wallPx > 0 && px >= o.wallPx ? 100 : null;
  }
  return null;
}
export function acMet(c, t, px, o) { const x = acVal(c?.k, t, px, o); return x == null ? false : c.op === '>=' ? x >= c.v : x <= c.v; }
const lastPx = ticks => { let b = null; for (const k of ticks || []) { const ts = +k.timestamp; if (ts > 0 && +k.trade_price > 0 && (!b || ts > b.t)) b = { t: ts, p: +k.trade_price }; } return b?.p || null; };

// 기록 한 줄 (회의 결과 r → 줄)
export function acRow(r, c, now = Date.now(), live = false) {
  const px0 = +r?.pick?.ticker?.price, st = +r?.plan?.stop_price, tg = +r?.plan?.target_price;
  const sp = px0 > 0 && st > 0 && st < px0 ? r3((1 - st / px0) * 100) : null, tp = px0 > 0 && tg > px0 ? r3((tg / px0 - 1) * 100) : null;
  return { id: Math.random().toString(36).slice(2, 9), at: now, m: r.market, n: String(r.name || '').slice(0, 20), ...(Number.isInteger(r.mno) && r.mno > 0 ? { mno: r.mno } : {}), k: c.k, op: c.op, v: c.v, ttl: c.ttl, px0, ...(sp ? { sp } : {}), ...(tp ? { tp } : {}), ...(live ? { live: 1 } : {}) };
}
// 채점 (1분봉 · 규칙대로 · 비용 rt 뺌): x0 회의 때 바로 · x1 조건 닿을 때 (안 닿았으면 x1 없음)
export function acGradeRow(e, bars, rt) {
  if (!(e?.px0 > 0 && e.sp > 0 && e.tp > 0)) return null;
  const p = { stopPct: e.sp, targetPct: e.tp, rtPct: rt };
  const r0 = simTrade(nowBars(bars, e.px0, e.at), e.px0, e.at, p);
  if (!r0) return null;
  const o = { x0: r3(r0.pct) };
  if (e.mAt > 0 && e.mPx > 0) { const r1 = simTrade(nowBars(bars, e.mPx, e.mAt), e.mPx, e.mAt, p); if (!r1) return null; o.x1 = r3(r1.pct); }
  return o;
}
const mean = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
// 증명 (그림자 줄 · 닿은 것만): n · 평균 · t · 보통 승인 평균
export function acProof(log = acLog(), preds = [], P = AC) {
  const x = (log || []).filter(e => !e.live && fin(e.x1)).map(e => e.x1);
  const ap = aceXr(preds).filter(r => r.v === 'BUY').slice(-200).map(r => r.xr);
  const m = mean(x), t = tStat(x), am = mean(ap);
  const ok = x.length >= P.minMet && m > 0 && fin(t) && t > P.t && !(am != null && m < am - P.slack);
  return { n: x.length, mean: m == null ? null : r3(m), t: fin(t) ? r2(t) : null, am: am == null ? null : r3(am), ok };
}
const liveT = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && t.ai?.acd;
// 🔁 점검 (회의마다 · 채점 뒤): 증명 → 실전 · 실전 손해 → 3일 그림자 → 다시 실전
export function acTick(cfg, { trades = () => jTrades(), preds = () => jPreds() } = {}, now = Date.now()) {
  if (acMode(cfg) !== 'auto') return null;
  let st = acState();
  if (!st.go) { st = { ...st, go: 1, from: now }; save(AC.st, st); return { say: '⏳ 승우 조건부: 이제 바로 실전 (×0.5 · 최근 20건 손해면 3일 연습)' }; } // 🟢 v228.221
  if (acRest(now, st)) return null;
  const acEv = () => ({ rows: acLog().filter(e => !e.live && fin(e.x1)).map(e => ({ m: e.m, at: e.at, v: e.x1 })) });
  // 🧮 v228.92 증명 심판: 3일 그림자 끝 → 예전엔 증명 없이 바로 실전 · 이제 심판이 그림자 근거를 보고 보류면 그림자(증명 길)로
  if (st.ph === 'rest') { if (!refOk('aceCond', acEv, { ko: '⏳ 승우 조건부', now })) { save(AC.st, { ...st, ph: 'shadow', from: st.until }); return { say: `⏳ 승우 조건부: 3일 그림자 끝 → ${refWhy('aceCond') || RF_SAY} (다시 증명부터)` }; } save(AC.st, { ...st, ph: 'live', from: st.until }); return { say: '⏳ 승우 조건부: 3일 그림자 끝 → 다시 실전 (그 뒤 거래만 셈)' }; }
  if (st.ph !== 'live') {
    let P = []; try { P = preds(); } catch { P = []; }
    const pr = acProof(acLog(), P);
    if (!pr.ok) return null;
    if (!refOk('aceCond', acEv, { ko: '⏳ 승우 조건부', now })) return null; // 🧮 심판 보류 → 그림자 그대로
    save(AC.st, { ...st, ph: 'live', from: now, proofAt: now });
    return { say: `⏳ 승우 조건부 증명: 닿은 조건 ${pr.n}건 · 그때 샀다면 평균 ${pc(pr.mean)} (t ${pr.t}) · 보통 승인 ${pc(pr.am)} → 실전으로 삽니다` };
  }
  let T = []; try { T = trades(); } catch { T = []; }
  const L = (T || []).filter(t => liveT(t) && (Date.parse(t.at) || 0) >= (st.from || 0)).slice(-AC.revN), s = L.reduce((x, t) => x + +t.pct, 0);
  if (L.length < AC.revN || !(s < 0)) return null;
  const until = now + AC.offDays * 86400e3;
  save(AC.st, { ...st, ph: 'rest', until, offAt: now, sum: r2(s) });
  return { until, say: `↩ ⏳ 승우 조건부 실전 최근 ${AC.revN}건 합 ${pc(s)} < 0 → ${AC.offDays}일 그림자 (${md(until)} 뒤 다시 실전)` };
}
// ☁️ 서버 → 폰 · 📋 한 줄
export function acLine(cfg, preds = [], trades = [], now = Date.now()) {
  if (acMode(cfg) === 'off') return '⏳ 승우 조건부 승인: ⚙ 끔';
  const st = acState(), lg = acLog(), pr = acProof(lg, preds);
  const n = lg.length, met = lg.filter(e => e.mAt > 0).length, x0 = lg.filter(e => fin(e.x0)).map(e => e.x0);
  const L = (trades || []).filter(liveT), ls = L.slice(-AC.revN).reduce((x, t) => x + +t.pct, 0);
  const ph = acRest(now, st) ? `↩ 손해라 그림자 ~${md(st.until)}` : acLive(cfg, now, st) ? '🟢 실전 (닿으면 같은 검사로 삼)' : acMode(cfg) === 'shadow' ? '👻 그림자 (⚙ 기록만)' : `👻 그림자 · 증명까지 닿은 조건 ${pr.n}/${AC.minMet}건`;
  return `⏳ 승우 조건부 승인: ${ph} · 조건 ${n}건 중 닿음 ${met}건 · 닿을 때 샀다면 평균 ${pc(pr.mean)}${pr.t != null ? ` (t ${pr.t})` : ''} · 그냥 기각(회의 때 샀다면) 평균 ${pc(mean(x0))} · 보통 승인 ${pc(pr.am)} · 실전 ${L.length}건 최근 ${AC.revN} 합 ${pc(ls)} · 최대 ${AC.ttlMax}분 · 추격 한도 min(${AC.runPct}%, 손절×${AC.runR})`;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐
export const acMethods = {
  // 회의가 끝난 뒤 (buyStep): 조건부 기각 후보 → 지켜보기 시작
  acAdd(r, now = Date.now()) {
    try {
      const c = r?.acd; if (!c || !r.market || r.decision === 'BUY' || acMode(this.cfg) === 'off' || srvView()) return null;
      const live = acLive(this.cfg, now), row = acRow(r, c, now, live);
      putLog([...acLog().map(e => (e.m === r.market && !e.out ? { ...e, out: 'repl', end: now } : e)), row]); // 같은 코인 앞 조건은 새 조건이 덮음
      for (const o of this.acOn || []) if (o.m === r.market) o.done = 1;
      this.acOn = (this.acOn || []).filter(x => x.m !== r.market);
      const on = this.acOn.filter(x => !x.done);
      if (on.length >= AC.maxOn) { const o = on[0]; o.done = 1; this.acEnd(o, 'trim', now); }
      this.acOn.push({ id: row.id, m: r.market, c, until: now + c.ttl * 60e3, live, res: live ? r : null, px0: row.px0, sp: row.sp, tp: row.tp, n: row.n, at: now });
      if (live) this.acShow?.();
      return row;
    } catch { return null; }
  },
  acShow() {
    try {
      const x = (this.acOn || []).find(o => o.live && !o.done);
      if (!x) { if (this.st?.acW) { delete this.st.acW; this.save?.(); } return; }
      const px = x.c.k === 'priceAbove' || x.c.k === 'pullbackTo' ? x.c.v : x.px0;
      this.st.acW = { m: x.m, n: x.n, px, s: x.at, u: x.until, ...(x.sp ? { sp: x.sp } : {}), ...(x.tp ? { tp: x.tp } : {}), px0: x.px0 };
      this.save?.();
    } catch { /* 그림만 */ }
  },
  acEnd(x, out, now = Date.now(), extra = {}) {
    try {
      x.done = 1;
      const lg = acLog(), e = lg.find(y => y.id === x.id);
      if (e && !e.out) { Object.assign(e, { out, end: now, ...extra }); putLog(lg); }
      this.acOn = (this.acOn || []).filter(y => y !== x);
      if (x.live) this.acShow();
    } catch { /* 기록만 */ }
  },
  // 10초마다 (tick 뒤): 조건 보기 · 그림자 기록 · 실전 매수 · 채점
  async acTickE(now = Date.now()) {
    if (this.acBusy || srvView()) return;
    if (now - (this.acAt || 0) < AC.pollMs) return;
    if (this.acLoaded && !(this.acOn || []).length && now - (this.acGrAt || 0) <= AC.gradeEvery) return; // 볼 것 없음
    this.acAt = now; this.acBusy = true;
    try {
      // 앱을 다시 켰으면 기록에서 그림자로 다시 (실전 결과 객체는 없으니 기록만)
      if (!this.acLoaded) { this.acLoaded = 1; for (const e of acLog()) if (!e.out && now - e.at < e.ttl * 60e3 && !(this.acOn || []).some(x => x.id === e.id)) (this.acOn ||= []).push({ id: e.id, m: e.m, c: { k: e.k, op: e.op, v: e.v, ttl: e.ttl }, until: e.at + e.ttl * 60e3, live: false, res: null, px0: e.px0, sp: e.sp, tp: e.tp, n: e.n, at: e.at }); }
      { const lg = acLog(); let ch = 0; for (const e of lg) if (!e.out && now - e.at > (e.ttl || AC.ttlMax) * 60e3 + 60e3 && !(this.acOn || []).some(x => x.id === e.id)) { e.out = 'lost'; e.end = now; ch = 1; } if (ch) putLog(lg); }
      for (const x of [...(this.acOn || [])]) {
        if (x.done) continue;
        if (now > x.until) { this.acEnd(x, 'exp', now); continue; }
        if (acMode(this.cfg) === 'off') { this.acEnd(x, 'off', now); continue; }
        let t = null, px = null, ob = null;
        try {
          const ticks = await this.api.ticks(x.m, TAPE.count);
          ob = x.c.k === 'wallEaten' ? ((await this.api.orderbook([x.m]).catch(() => [])) || []).find(b => b.market === x.m) || null : null;
          t = tapeOf(ticks, ob, now); px = lastPx(ticks);
        } catch { continue; } // 다음에 다시
        if (x.done) continue; // 기다리는 사이 멈춤·덮음
        if (acMode(this.cfg) === 'off') { this.acEnd(x, 'off', now); continue; } // 기다리는 사이 ⚙ 끔
        if (!(px > 0)) continue;
        if (x.sp > 0 && px <= x.px0 * (1 - x.sp / 100)) { this.acEnd(x, 'stop', now, { fp: px }); continue; } // 손절 값 아래 → 근거 깨짐
        const met = acMet(x.c, t, px, { ob: !!ob, wallPx: x.wallPx });
        if (ob && t?.askWall?.price > 0) x.wallPx = t.askWall.price; // 이번에 본 벽 가격 (다음에 없어지면 먹혔는지 봄)
        if (!met) continue;
        // 실전이 안 살 경우(추격 한도·보유·대기 작전·킬·새 매수 막힘)는 그림자도 닿음으로 안 셈 (증명 = 실전이 살 수 있던 것만)
        const no = this.acNo(x, px);
        if (no) { this.acEnd(x, no, now, { fp: px }); continue; }
        const lg = acLog(), e = lg.find(y => y.id === x.id);
        if (e && !e.mAt) { Object.assign(e, { mAt: now, mPx: px }); putLog(lg); }
        if (!x.live || !x.res || !acLive(this.cfg, now)) { this.acEnd(x, 'met', now); this.ui?.say?.('SIM', `⏳👻 ${x.n || x.m}: 승우 조건(${acText(x.c)}) 닿음 · ${won(px)}원 (그림자: 주문 없이 기록만 · 65분 뒤 채점)`); continue; }
        const r = await this.acGo(x, px, now);
        if (r !== 'busy') this.acEnd(x, r === 'buy' || r === 'probe' ? 'buy' : String(r || 'no').slice(0, 12), now, { fp: px });
      }
      if (now - (this.acGrAt || 0) > AC.gradeEvery) { // 5분마다: 채점 · 증명·되돌림 점검 (점수판 기록을 읽으니 자주 안 함)
        this.acGrAt = now; await this.acGrade(now);
        try { const tk = acTick(this.cfg, {}, now); if (tk?.say) this.ui?.say?.('ACE', tk.say); } catch { /* 말만 */ }
      }
    } catch { /* 매매 그대로 */ } finally { this.acBusy = false; }
  },
  // 🟢 실전: 회의 결과 그대로 · 지금 가격으로 손절·목표 % 다시 · 엔진 propose (모든 검사 그대로)
  // 닿았어도 안 사는 이유 (실전·그림자 같이) · 없으면 ''
  acNo(x, px) {
    const run = acRunPct(x.sp);
    if (px > x.px0 * (1 + run / 100)) { if (x.live) this.ui?.say?.('GUARD', `⏳ ${x.n}: 승우 조건은 닿았지만 회의 가격보다 ${r2((px / x.px0 - 1) * 100)}% 올라 추격 한도(+${run}%)를 넘어 안 삽니다.`); return 'run'; }
    let lot = null; try { lot = this.lotCodeOnly?.(x.m) || null; } catch { lot = null; } // 🤝 v228.126 코드 몫만 있는 코인은 따로 회의 몫 (propose 가 한도)
    if (!lot && (this.st?.positions || []).some(p => p.market === x.m)) return 'held';
    if (lot) { try { if (!(this.lotRoom(lot) >= 6000)) return 'held'; } catch { return 'held'; } } // 한 코인 한도 − 코드 몫 < 회의 몫 최소 (lots.js LOT.minBuy)
    if ((this.cfg?.waitGo === false || this.cfg?.waitGo === 'off') && (this.st?.waits || []).some(w => w.market === x.m)) return 'wait'; // 🟢 v228.x 조건 닿으면 그냥 삼: 같은 코인 대기 작전은 막지 않고 산 뒤 정리 (⚙ 끄면 예전 그대로)
    if (this.st?.kill) return 'kill';
    try { if (lot ? this.block?.(this.ph?.(), x.m, lot, false) : this.block?.(this.ph?.(), x.m)) return 'block'; } catch { return 'block'; }
    return '';
  },
  async acGo(x, px, now = Date.now()) {
    const r0 = x.res;
    if (this.busy || this.busyFloor || this.st.pending || this.buyN > 0 || this.waitIn) return 'busy'; // 🔧 v228.x 검토: 🛎 바닥 매수가 도는 중에도 기다림 (같은 코인 두 번 안 사게)
    if (!this.timer || this.reloading) return 'halt'; // 기다리는 사이 멈춤·다시 불러오기 → 주문 안 함
    if (!acLive(this.cfg, now)) return 'off';
    const k = px / x.px0, pl = r0.plan || {}, pk0 = { ...r0.pick, ...(x.c.k === 'wallEaten' ? { aw: [] } : {}) }; // 매도벽 소진 조건은 방금 그 벽이 먹힌 것을 봄
    const bad = bmCheck({ pick: pk0, plan: pl, hv: bmRow(r0)?.hv || '', cfg: this.cfg, btc15: this.btc15?.() ?? null }), bw = bad.fatal || bad.rr; // 🟢 v228.221
    if (bw) { this.ui?.say?.('GUARD', `⏳ ${x.n}: 승우 조건은 닿았지만 ${bw} → 안 삽니다.`); return 'fatal'; }
    const gz = Math.min(AC.k, +r0.guard?.size_multiplier > 0 ? +r0.guard.size_multiplier : AC.k);
    const res = { ...r0, decision: 'BUY', pick: { ...r0.pick, ticker: { ...(r0.pick?.ticker || {}), price: px }, seenAt: now }, plan: { ...pl, ...(pl.stop_price > 0 ? { stop_price: pl.stop_price * k } : {}), ...(pl.target_price > 0 ? { target_price: pl.target_price * k } : {}) },
      ace: { ...(r0.ace || {}), decision: 'BUY', verdict: 'approve', confidence: Math.max(+r0.ace?.confidence || 0, +this.needConf?.() || 0), noCal: true, acd: 1 }, guard: { ...(r0.guard || {}), approve: true, size_multiplier: gz }, wait: null, ai: { ...(r0.ai || {}), acd: 1 }, extra: false };
    this.busy = true; this.ui?.busy?.('ACE', true);
    try {
      this.ui?.say?.('ACE', `⏳ ${x.n}: 제가 건 조건(${acText(x.c)})이 닿았어요 · ${won(px)}원 → 같은 검사를 다시 거쳐 ×${gz} 로 삽니다 (손절·목표 같은 %).`);
      let mg = 0; try { mg = (this.wgOthers?.(x.m, x) || []).length; } catch { mg = 0; } // 🟢 v228.x 같은 코인 다른 작전 → 산 뒤 정리 (waitgo.js)
      if (mg) this.ui?.say?.('ACE', `👔 ${x.n}: 조건 닿음 → 삽니다 (같은 코인 다른 작전은 정리)`);
      x.going = 1;
      let tag; try { tag = (await this.propose(res)) || 'buy'; } finally { x.going = 0; }
      if ((tag === 'buy' || tag === 'probe') && this.st.reMeet?.market === x.m) { this.st.reMeet = null; this.save?.(); } // 이미 샀으니 재회의 안 함
      return tag;
    } catch (e) { this.ui?.say?.('GUARD', `⏳ ${x.n}: 조건부 매수 중 문제 (${String(e?.message || e).slice(0, 60)})`); return 'err'; }
    finally { this.busy = false; this.ui?.busy?.('ACE', false); }
  },
  // 65분 뒤 1분봉 채점 (2개씩) · 16시간 넘게 못 하면 버림
  async acGrade(now = Date.now()) {
    const lg = acLog(), ok = e => e.px0 > 0 && e.sp > 0 && e.tp > 0;
    // 손절·목표가 없는 줄은 채점 못 함 → 바로 버림 (앞자리를 막지 않게)
    { let ch = 0; for (const e of lg) if (e.out && !fin(e.x0) && !e.ng && !ok(e)) { e.ng = 1; ch = 1; } if (ch) putLog(lg); }
    // 실패한 줄은 이번 5분엔 건너뜀 (돌아가며 · 앞 두 줄이 다른 채점을 막지 않게)
    const due = lg.filter(e => e.out && !fin(e.x0) && !e.ng && ok(e) && now >= (Math.max(e.end || e.at, e.mAt || 0) + AC.gradeMin * 60e3))
      .sort((a, b) => (a.gTry || 0) - (b.gTry || 0)).slice(0, AC.perRun);
    if (!due.length) return 0;
    let n = 0;
    for (const e of due) {
      try {
        const bars = normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, Math.max(e.at, e.mAt || 0) + 62 * 60e3))));
        const g = acGradeRow(e, bars, roundTrip(this.cfg, e.m));
        const l2 = acLog(), x = l2.find(y => y.id === e.id); if (!x) continue;
        if (g) Object.assign(x, g); else if (now - e.at > AC.dropH * 3600e3) x.ng = 1; else x.gTry = now;
        putLog(l2); n++;
      } catch { try { const l2 = acLog(), x = l2.find(y => y.id === e.id); if (x) { x.gTry = now; putLog(l2); } } catch { /* 다음에 */ } }
    }
    return n;
  },
};
// 엔진에 붙임: buyStep 뒤 조건부 후보 받기 · tick 뒤 10초마다 보기 (simpass installSp 설치 자리 · engine.js 안 바꿈)
export function acInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.acInst) return;
  P.acInst = 1;
  Object.assign(P, acMethods);
  const b0 = P.buyStep;
  P.buyStep = async function (res, ...a) {
    const out = await b0.call(this, res, ...a);
    try { for (const r of [res, ...(res?.others || [])]) if (r?.acd && r.decision !== 'BUY' && this.st?.reMeet?.market !== r.market) this.acAdd(r); } catch { /* 기록만 · 🔁 재회의 기다리는 코인은 안 받음 (실전이 못 사니 그림자도 안 셈) */ }
    return out;
  };
  // 멈춤·다시 불러오기: 실전 조건은 끝냄 (기다리는 사이 주문 안 나가게)
  const s0 = P.stop;
  if (typeof s0 === 'function') P.stop = function (...a) {
    const out = s0.apply(this, a);
    try { for (const x of [...(this.acOn || [])]) if (x.live && !x.done) this.acEnd(x, 'halt'); } catch { /* 멈춤 그대로 */ }
    return out;
  };
  const t0 = P.tick;
  P.tick = async function (...a) {
    const out = await t0.apply(this, a);
    try { if (acMode(this.cfg) !== 'off' || (this.acOn || []).length) this.acTickE().catch?.(() => {}); } catch { /* 매매 그대로 */ }
    return out;
  };
}
