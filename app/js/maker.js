// 💱 v173 매수호가 대기 지정가 (성안 BLITZ · 코드 · AI 0원 · 그림자 먼저 → 증명되면 실전 매수만)
//  왜: 지금 실전 매수는 최우선 매도호가(ask)에 지정가 → 약 5초 뒤 남은 돈은 시장가 (broker.js _limitFirst). 빗썸 수수료는 같으니
//   매수호가(bid)에 걸어 두고 기다리면 호가 차이 + 미끄러짐만큼 싸게 삼. 대신 안 사지거나(오르는 코인을 놓침)
//   떨어질 때만 사지는(나쁜 체결) 위험 → 앱 기록으로 먼저 증명
//  ① 그림자 (모든 '보통 회의' 매수 · 실전·가상): 결정 순간 1호가 bid·ask (실전은 _limitFirst 가 이미 읽은 값 · 가상은 호가 1번)
//     산 뒤 그 코인 시세(⚡ 빗썸 웹소켓 · 1.5초 조회: 엔진이 이미 받는 값 · 새 요청·새 주소 없음)로 "bid에 T초 걸어 뒀다면"을 셈
//     체결 규칙 (보수적): 체결가가 내 bid보다 '아래'(<)로 찍혀야 체결로 봄. 같은 값(=)은 내 앞 줄(먼저 건 주문)이 먼저 사서
//     내 차례가 안 왔을 수 있음 → 안 셈. bid 아래 체결은 그 가격대 줄이 다 팔렸다는 뜻이라 내 주문도 사진 것.
//     시세는 0.3~1.5초 간격이라 잠깐 찍은 아래 값을 놓칠 수 있음 → 체결을 덜 세는 쪽 (P1 이득은 작게 셈)
//     작은 매도 한 번이 내 주문 전부를 채운다고 보지 않게 bid 아래 시세가 따로 2번 찍혀야 체결 (MAKER.prints)
//     시세가 중간에 끊긴 기록(앱 멈춤·일찍 팜)은 '안 사짐'으로 치지 않고 그 방식에서 뺌 (마지막 시세 T−5초 뒤 · T÷4 번↑ · armSeen)
//     자르기는 양쪽 같은 폭 ±2.5 (한쪽만 넓으면 효과 없는 방식도 + 로 기울어 증명 쪽으로 쏠림) · 가상(ap) 기록은 화면 숫자만
//     T = 20초 · 60초. 기록: 체결? · 몇 초 · T초 때 마지막 시세
//  ② 짝 비교 (거래마다 · 실제 매도 결과 pct 로): 지금 방식(ask 지정가 → 시장가) 대비
//     체결: + (실제 평균가 ÷ bid − 1) (같은 출구 가격 · 수수료 같음) — 실전은 실제 평균가, 가상은 ask (미끄러짐 0으로 · 보수적)
//     P1 (bid T초 → 안 사지면 지금 방식): 안 사짐 = + (결정 때 시세 ÷ T초 때 시세 − 1) (T초 늦게 사서 오른 만큼 손해 · 내린 만큼 이득)
//     P2 (bid T초 → 안 사지면 안 삼): 안 사짐 = − 실제 거래 % (이긴 거래를 놓치면 손해 · 진 거래를 피하면 이득)
//     같은 출구 가격으로 봄 (손절·목표 폭은 손절 폭보다 훨씬 작은 호가 차이만큼만 달라짐)
//  ③ 증명 (v169 점수판·v171 회색 구간과 같은 방식): 한국 날짜가 닫히면 그날 기록을 한 번 요약 (같은 코인 60분 안은 첫 번만 · 날짜 다시 안 읽음)
//     방식 4개(P1·P2 × 20·60초) 각각 날짜 8일↑ · 묶음 20개↑ · 날짜 평균 > 0 · 날짜 t ≥ 기준(한쪽 p 0.003 ÷ 방식 4개 · 최소 2) · 새 날짜로 2번 연속
//     → ⚙ makerBuy 자동이면 실전 매수를 그 방식으로. P1 을 먼저 고름 (P2 는 증명되고 + 같은 날 P1 보다 확실히 나을 때만)
//     닫기 (빨리): 증명이 한 번이라도 풀림 · 연 뒤 새 날짜 3일↑ 평균이 + 가 아님 (🎲 4개 중 1개는 지금 방식으로 사서 계속 정직하게 채점)
//     · P1 실제 매수(연 뒤)의 실제 이득(ask ÷ 실제 평균가 − 1)이 3일↑ + 가 아님
//  ④ 실전 (broker.js _makerFirst): bid 지정가 → 기존 체결 조회(_waitFill)로 T초 → 남은 주문 취소 → 체결된 만큼 기록 →
//     P1 은 남은 돈을 기존 ask 지정가·시장가로 (P2 는 하나도 안 사졌으면 안 삼 · 조금이라도 사졌으면 남은 돈은 P1 처럼).
//     주문 기록(it.lims)·결과를 모르는 주문 확인·다시 켠 뒤 확인을 그대로 씀 (두 번 사지 않음). 매도·손절엔 절대 안 씀.
//  쓰는 매수 (보통 회의 매수만): 정기 회의(meet) · 🔁 재회의(remeet) · 지금 분석(manual) 의 새 매수
//  안 쓰는 매수 (급한 매수 · 늘 지금 방식): ⚡ 빠른 돌파(fast) · 🚩 선발대 · 📰 뉴스 · 🧩 테마 · 📢 상장 · 📈 업비트 · 🌏 바이낸스 선행 ·
//   ⚡ 급등·박스 돌파 회의 · ⏳ 대기 작전(눌림·돌파) · 🔬 눌림·⏳ 확인 대기 · 🧪 맛보기 · ⏱ 타이밍 · 🔍 구조 매수 · ✂ 나눠 사기 나머지 · ➕ 추가 매수 · ⭐ 빠른 길(p.fast) · 🚩 선발대 채우기(topUp)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, room, storeIssue } from './store.js';
import { trades as jTrades } from './journal.js';
import { tCrit, clusterRows } from './numbers.js';
import { dayT, kstDay, dayAdd, BAR, sgn } from './scorebar.js';
import { nameOf } from './names.js';
import { riskCrit, heldCrit, famK } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 · 켜진 뒤 시험 기간
export { makerTries } from './broker.js'; // 실전 대기 시간 → 체결 조회 횟수

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayEnd = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + 86400e3;

export const MAKER = { Ts: [20, 60], grace: 3, lo: -2.5, hi: 2.5, prints: 2, tailS: 5, tickPerS: 1 / 4, clusterMin: 60, minDays: 8, minN: 20, looks: 2, closeDays: 3, p: BAR.p, tMin: BAR.tMin, waitH: 16, keepDays: 180, get keepLog() { return room(600, 3000); }, /* 💽 v180 큰 저장소면 3000 */ hold: 4, everyMin: 10, hist: 30 };
export const ARMS = ['p1_20', 'p1_60', 'p2_20', 'p2_60'];
export const ARM_SHORT = { p1_20: 'P1 20초', p1_60: 'P1 60초', p2_20: 'P2 20초', p2_60: 'P2 60초' };
export const ARM_KO = { p1_20: 'P1 20초 (안 사지면 지금 방식)', p1_60: 'P1 60초 (안 사지면 지금 방식)', p2_20: 'P2 20초 (안 사지면 안 삼)', p2_60: 'P2 60초 (안 사지면 안 삼)' };
export const armOf = a => ({ T: +a.split('_')[1], skip: a.startsWith('p2') });
export const MAKER_MODES = ['auto', 'shadow', 'off'];
export const makerMode = cfg => (MAKER_MODES.includes(cfg?.makerBuy) ? cfg.makerBuy : 'auto');
export const MAKER_VIA = Object.freeze(['meet', 'remeet', 'manual']); // 보통 회의 매수만 (위 목록)
export const LOG_KEY = 'makerLog', DAILY_KEY = 'makerDaily', STATE_KEY = 'makerBar';

// 이 매수가 매수호가 대기 대상인가 (보통 회의의 새 매수만 · 급한 매수는 늘 아님)
export function makerOk(p) {
  if (!p || typeof p !== 'object') return false;
  if (!MAKER_VIA.includes(p.via || 'meet')) return false;
  // 🔬 눌림·🪝 추격·⏳ 확인 대기로 산 매수는 대기 표시를 지운 뒤 approve 로 옴 → 남는 흔적(px0·dipD·ch·cfw)으로도 뺌
  return !(p.probe || p.forceProbe || p.fast || p.dip || p.confirm || p.cfw || p.dipD || p.ch || p.px0 || p.topUp || p.scout || p.urgent);
}
// 🎲 4개 중 1개는 지금 방식으로 (증명이 열린 뒤에도 짝 비교를 계속 정직하게) · 같은 id 면 늘 같음
export function holdout(id) {
  let h = 2166136261; for (const c of String(id ?? '')) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h % MAKER.hold === 0;
}

// ── 그림자 기록 (엔진이 시세마다 부름) ─────────────────────────────────────
// 새 기록: 결정 순간 시각 t · bid · ask · 시세 px0 · 기준 가격 ref (실전 = 실제 평균가 · 가상 = ask)
export function makerRec({ id, t, m, pid, md, via, bid, ask, px0, ref, h = 0, lv = null, avg = null }) {
  if (!(bid > 0 && ask >= bid && px0 > 0 && ref > 0 && fin(t))) return null;
  return { id: String(id ?? pid), t, m, pid, md, via, bid, ask, px0, ref, h: h ? 1 : 0, ...(lv ? { lv, avg } : {}), fill: MAKER.Ts.map(() => null), pT: MAKER.Ts.map(() => null), k: MAKER.Ts.map(() => 0), le: MAKER.Ts.map(() => null), b: MAKER.Ts.map(() => 0), n: 0 };
}
// 시세 한 건 (순수): 아직 진행 중인 기록 r 에 반영
export function makerSeeOne(r, px, now) {
  if (!r || !(px > 0)) return r;
  const e = (now - r.t) / 1e3;
  if (e < 0 || e > MAKER.Ts.at(-1)) return r;
  r.n++;
  for (const f of ['k', 'le', 'b']) if (!Array.isArray(r[f])) r[f] = MAKER.Ts.map(() => (f === 'le' ? null : 0));
  // 체결: bid 아래(<) 시세가 따로 2번 찍혀야 (한 번 작은 매도로 내 주문 전부가 사졌다고 보지 않음)
  MAKER.Ts.forEach((T, i) => {
    if (e > T) return;
    r.pT[i] = px; r.k[i]++; r.le[i] = rnd(e, 1);
    if (r.fill[i] == null && px < r.bid && ++r.b[i] >= MAKER.prints) r.fill[i] = Math.max(0, Math.round(e));
  });
  return r;
}
export const makerDue = (r, now) => now - r.t > (MAKER.Ts.at(-1) + MAKER.grace) * 1e3;
export const makerLog = () => { try { const a = load(LOG_KEY, []); return Array.isArray(a) ? a.filter(r => r && fin(r.t) && typeof r.m === 'string') : []; } catch { return []; } };
export function makerPush(r, last = makerState().last) {
  const keep = last ? dayAdd(last, -2) : null;
  save(LOG_KEY, [...makerLog().filter(x => !keep || kstDay(x.t) > keep), r].slice(-MAKER.keepLog));
}

// ── 짝 비교 (순수) ─────────────────────────────────────────────────────────
// r: 기록 · pct: 실제 거래 % (수수료 포함) → { p1_20, p1_60, p2_20, p2_60, dF, f: [체결?] } (값 없으면 null)
// 안 사짐을 믿을 만큼 T초 끝까지 시세를 봤나: 마지막 시세가 T−5초 뒤 · 시세 T÷4 번↑
export const armSeen = (r, i, T) => Array.isArray(r.le) && Array.isArray(r.k) && r.le[i] != null && r.le[i] >= T - MAKER.tailS && r.k[i] >= Math.ceil(T * MAKER.tickPerS);
export function armDelta(r, pct) {
  if (!r || !(r.n > 0) || !(r.bid > 0) || !(r.ref > 0)) return null;
  const dF = (r.ref / r.bid - 1) * 100, out = { dF: r3(dF), f: r.fill.map(x => x != null) }, c = v => (fin(v) ? rnd(clamp(v, MAKER.lo, MAKER.hi), 4) : null);
  MAKER.Ts.forEach((T, i) => {
    const filled = r.fill[i] != null, seen = armSeen(r, i, T); // 시세가 끊겼으면(앱 멈춤·일찍 팜) '안 사짐'으로 치지 않고 뺌
    out[`p1_${T}`] = c(filled ? dF : seen && r.pT[i] > 0 ? (r.px0 / r.pT[i] - 1) * 100 : null);
    out[`p2_${T}`] = c(filled ? dF : seen && fin(pct) ? -pct : null);
  });
  return out;
}
const add3 = (o, k, w) => { if (!fin(w)) return; const c = o[k] || (o[k] = [0, 0, 0]); c[0]++; c[1] = rnd(c[1] + w, 4); c[2] = rnd(c[2] + w * w, 4); };
// 하루 요약 (순수): recs 그날 기록 · pctOf(pid) 실제 거래 % → { a: { 방식: [n, Σ, Σ²] }, f: [묶음, 20초 체결, 60초 체결], sp: [n, Σ호가%], sv: [n, Σ아낀%], mw: [안 사짐, 그중 이긴 거래, Σ그 %], L: 실전 실제 이득 }
export function summarizeMakerDay(recs = [], pctOf = () => null) {
  const o = {}, rows = [], live = [];
  for (const r of recs) {
    const pct = pctOf(r.pid);
    if (!fin(pct) || !(r.n > 0 || r.lv)) continue; // 실전 매수(lv)는 시세 없이도 L 칸 (60초 대기면 산 뒤엔 이미 60초가 지남)
    (r.lv ? live : rows).push({ t: r.t, m: r.m, r, pct });
  }
  const by = (a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0);
  for (const x of clusterRows(rows.sort(by), MAKER.clusterMin)) {
    const d = armDelta(x.r, x.pct); if (!d) continue;
    if (!x.r.ap && ARMS.some(k => fin(d[k]))) { o.a ||= {}; for (const k of ARMS) add3(o.a, k, d[k]); } // 가상(ap: 호가를 시세 양쪽에 둔 값)은 증명에 안 씀 · 화면 숫자만
    o.f ||= [0, 0, 0]; o.f[0]++; d.f.forEach((v, i) => { if (v) o.f[1 + i]++; });
    o.sp ||= [0, 0]; o.sp[0]++; o.sp[1] = rnd(o.sp[1] + (x.r.ask / x.r.bid - 1) * 100, 4);
    if (d.f[0]) { o.sv ||= [0, 0]; o.sv[0]++; o.sv[1] = rnd(o.sv[1] + d.dF, 4); }
    else if (armSeen(x.r, 0, MAKER.Ts[0])) { o.mw ||= [0, 0, 0]; o.mw[0]++; if (x.pct > 0) { o.mw[1]++; o.mw[2] = rnd(o.mw[2] + x.pct, 4); } }
  }
  for (const x of clusterRows(live.sort(by), MAKER.clusterMin)) if (x.r.avg > 0) add3(o, 'L', rnd(clamp((x.r.ask / x.r.avg - 1) * 100, MAKER.lo, MAKER.hi), 4)); // 연 뒤 실전: ask 대비 실제로 얼마나 싸게 샀나
  return o;
}
export function pctMap(list = jTrades()) {
  const m = new Map();
  for (const t of list || []) if (t?.pid != null && fin(t.pct) && !t.gone) m.set(t.pid, t.pct);
  return m;
}
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.r && typeof x.r === 'object';
export const makerDaily = () => { try { const a = load(DAILY_KEY, []); return Array.isArray(a) ? a.filter(goodRec) : []; } catch { return []; } };
export const makerState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 닫힌 날 요약 채우기 (순수 · 날짜 다시 안 읽음): last 마지막으로 요약한 날 → { days, last, added }
export function rollMaker(log, pcts, days = [], last = null, now = Date.now()) {
  const today = kstDay(now), by = new Map();
  for (const r of log || []) { const d = kstDay(r.t); if (!by.has(d)) by.set(d, []); by.get(d).push(r); }
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : 1)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : out.length ? out.at(-1).d : null, stop = null;
  const added = [], pctOf = pid => (pcts.has(pid) ? pcts.get(pid) : null);
  for (const d of [...by.keys()].sort()) {
    if ((L && d <= L) || d >= today) continue;
    const rs = by.get(d), end = dayEnd(d);
    if (now < end || (rs.some(r => (r.n > 0 || r.lv) && !pcts.has(r.pid)) && now < end + MAKER.waitH * 3600e3)) { stop = d; break; } // 아직 안 판 거래가 있음 → 기다림
    const r = summarizeMakerDay(rs, pctOf);
    if (Object.keys(r).length) { out.push({ d, r }); added.push(d); }
    L = d;
  }
  if (!stop) { const y = dayAdd(today, -1); if (!L || y > L) L = y; }
  return { days: out.slice(-MAKER.keepDays), last: L, added, stop };
}
// 화면용: 저장된 요약 + 아직 요약 안 된 날을 기록에서 바로 (판 거래만)
export function makerAll(log = makerLog(), pcts = pctMap(), days = makerDaily(), last = makerState().last) {
  const L = typeof last === 'string' ? last : null, by = new Map();
  for (const r of log) { const d = kstDay(r.t); if (L && d <= L) continue; if (!by.has(d)) by.set(d, []); by.get(d).push(r); }
  const roll = [...by.keys()].sort().map(d => ({ d, r: summarizeMakerDay(by.get(d), pid => (pcts.has(pid) ? pcts.get(pid) : null)), roll: true }));
  return [...days.filter(x => !L || x.d <= L), ...roll];
}

// ── 증명 ─────────────────────────────────────────────────────────────────
const makerOwn = B => Math.max(MAKER.tMin, (B >= 2 ? tCrit(MAKER.p / ARMS.length, B - 1) : null) ?? 99);
export const makerCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, makerOwn(B), ARMS.length) : heldCrit(B, makerOwn(B), ARMS.length, held)); // 🔧 v176 검사: held = 켤 때 K (켜진 동안 끄기 검사) // 📋 v176 전체 기준 (주문 방식이 보통 매수 전부에 걸림)
// 칸 하나(방식 · 'L')의 날짜 평균 · t (from 이 날 뒤만)
export function makerPool(recs, cell, from = null) {
  const ds = []; let n = 0;
  for (const x of recs || []) {
    if (from && x.d <= from) continue;
    const c = cell === 'L' ? x.r?.L : x.r?.a?.[cell];
    if (Array.isArray(c) && c[0] > 0 && fin(c[1])) { ds.push({ d: x.d, m: c[1] / c[0] }); n += c[0]; }
  }
  const st = dayT(ds.map(x => x.m));
  return { n, B: st.B, mean: r3(st.m), t: r2(st.t), days: ds };
}
export function makerTest(recs, arm, from = null, held = undefined) {
  const P = makerPool(recs, arm, from), crit = r2(makerCrit(P.B, held)), enough = P.B >= MAKER.minDays && P.n >= MAKER.minN;
  return { ...P, crit, enough, ok: enough && P.mean > 0 && P.t != null && P.t >= crit };
}
const pairT = (a, b) => { const mb = new Map(b.days.map(x => [x.d, x.m])), st = dayT(a.days.filter(x => mb.has(x.d)).map(x => x.m - mb.get(x.d))); return { B: st.B, mean: r3(st.m), t: r2(st.t) }; };
// 하루 한 번 (순수): s0 상태 · recs 요약 → { s, change }
//  새로 요약된 날(마지막 확인 뒤 · 방식 칸이 있는 날)이 없으면 확인으로 안 셈 (같은 자료로 '2번 연속'이 안 되게)
export function makerStep(s0, recs, now = Date.now()) {
  const s = { on: null, up: {}, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = recs?.length ? recs.at(-1).d : null;
  if (!s.up || typeof s.up !== 'object') s.up = {};
  if (s.on && !ARMS.includes(s.on)) s.on = null;
  const fresh = (recs || []).some(x => (!s.seen || x.d > s.seen) && (x.r?.a || x.r?.L));
  if (!ld || !fresh) return { s, change: null };
  s.seen = ld;
  const T = Object.fromEntries(ARMS.map(a => [a, makerTest(recs, a, null, a === s.on ? (s.k ?? null) : undefined)])); // 🔧 v176 검사: 열린 방식은 열 때 K 기준
  for (const a of ARMS) s.up[a] = T[a].ok ? Math.min(MAKER.looks, (s.up[a] || 0) + 1) : 0;
  s.look = { day: kstDay(now), arms: Object.fromEntries(ARMS.map(a => [a, { B: T[a].B, n: T[a].n, m: T[a].mean, t: T[a].t, crit: T[a].crit, ok: T[a].ok }])) };
  let change = null;
  if (!s.on) {
    const best = pre => ARMS.filter(a => a.startsWith(pre) && s.up[a] >= MAKER.looks).sort((a, b) => T[b].mean - T[a].mean)[0] || null;
    const p1 = best('p1'), p2 = best('p2');
    let pick = p1;
    if (p2) { const v = pairT(T[p2], T[p1 || p2.replace('p2', 'p1')]); if (v.B >= MAKER.minDays && v.mean > 0 && v.t != null && v.t >= makerCrit(v.B)) pick = p2; } // P2 는 같은 날 P1 보다 확실히 나을 때만 (P1 이 증명 전이어도 같은 T초 P1 과 비교)
    if (pick && !refOk(`maker:${pick}`, refDay(T[pick]), { ko: `🏷 지정가 ${pick}`, now })) pick = null; // 🧮 v228.92 심판 보류 → 닫힌 그대로
    if (pick) change = { kind: 'mopen', arm: pick, B: T[pick].B, n: T[pick].n, m: T[pick].mean, t: T[pick].t, crit: T[pick].crit };
  } else {
    const a = s.on, A = makerPool(recs, a, s.from), Lv = makerPool(recs, 'L', s.from);
    Object.assign(s.look, { aB: A.B, aM: A.mean, lB: Lv.B, lM: Lv.mean });
    if (!T[a].ok) change = { kind: 'mclose', arm: a, why: 'proof', B: T[a].B, n: T[a].n, m: T[a].mean, t: T[a].t, crit: T[a].crit };
    else if (A.B >= MAKER.closeDays && !(A.mean > 0)) change = { kind: 'mclose', arm: a, why: 'after', B: A.B, n: A.n, m: A.mean };
    else if (!armOf(a).skip && Lv.B >= MAKER.closeDays && !(Lv.mean > 0)) change = { kind: 'mclose', arm: a, why: 'live', B: Lv.B, n: Lv.n, m: Lv.mean };
  }
  if (change) { Object.assign(s, { on: change.kind === 'mopen' ? change.arm : null, from: ld, at: now, k: change.kind === 'mopen' ? famK() : null }); for (const k of ARMS) s.up[k] = 0; }
  return { s, change };
}
// 엔진 틱 (10분마다 · 하루 한 번 확인): 닫힌 날 요약 → 방식 증명 → { added, change } | null
export function makerTick(cfg, now = Date.now(), { log = null, trades = null } = {}) {
  const mode = makerMode(cfg), st = makerState(), today = kstDay(now);
  if (mode === 'off') { if (st.on || st.up || st.seen) save(STATE_KEY, { last: st.last || null, chk: today, v: 1 }); return null; } // ⚙ 끔 → 증명 기록 지움 (다시 켜면 새로 2번)
  if (!log && storeIssue.bigHold) return null; // 🔧 v180 큰 저장소를 못 연 동안은 날짜를 닫지 않음 (일부 기록으로 닫으면 영영 빠짐)
  if (st.chk === today && st.v === 1) return null;
  const R = rollMaker(log || makerLog(), pctMap(trades || jTrades()), makerDaily(), st.last, now);
  if (R.added.length) save(DAILY_KEY, R.days);
  st.v = 1; st.last = R.last;
  if (R.stop) { save(STATE_KEY, st); return { added: R.added, change: null, wait: true }; }
  const { s, change } = makerStep(st, R.days, now);
  const out = { ...s, last: R.last, v: 1, chk: today };
  if (change) out.hist = [{ at: now, day: today, ...change, mode }, ...(st.hist || [])].slice(0, MAKER.hist);
  save(STATE_KEY, out);
  return { added: R.added, change: change ? { ...change, mode } : null, wait: false };
}
// 실전 매수에 쓸 방식 (⚙ 자동 · 증명돼 열림 · 실전 · 보통 회의 매수 · 🎲 표본 아님) → { T, skip, arm } | null
export function makerPlan(cfg, p, st = makerState()) {
  if (makerMode(cfg) !== 'auto' || cfg?.mode !== 'live' || cfg?.limitBuy === false || !makerOk(p) || holdout(p.id)) return null;
  if (globalThis.document?.visibilityState === 'hidden') return null; // 화면이 꺼지면 앱이 멈춰 걸린 주문을 못 챙길 수 있음 → 지금 방식 (5초)
  return ARMS.includes(st.on) ? { ...armOf(st.on), arm: st.on } : null;
}
export function makerText(c) {
  const sh = c.mode && c.mode !== 'auto';
  if (c.kind === 'mopen') return `💱 매수호가 대기 ${sh ? '증명됨 (그림자)' : '켬'}: ${ARM_KO[c.arm]}가 지금 방식보다 거래당 ${sgn(c.m)}% (${c.B}일 · 묶음 ${c.n}개 · t ${sgn(c.t)} ≥ ${c.crit} · ${MAKER.looks}번 연속)${sh ? ' → 실전 매수는 그대로' : ' → 보통 회의 매수부터 이렇게 삽니다'}`;
  const why = c.why === 'after' ? `연 뒤 ${c.B}일 ${sgn(c.m)}% (+ 아님)` : c.why === 'live' ? `연 뒤 실제 매수 ${c.B}일 ${sgn(c.m)}% (+ 아님)` : `증명 풀림 (${c.B}일 ${sgn(c.m)}% · t ${sgn(c.t)})`;
  return `💱 매수호가 대기 ${sh ? '그림자 증명 풀림' : '끔'}: ${why} → 지금 방식(매도호가 지정가 → 시장가)으로 삽니다`;
}

// ── 화면 ─────────────────────────────────────────────────────────────────
const pc = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 3))}%`);
export function makerStats(recs) {
  const S = { n: 0, f20: 0, f60: 0, spN: 0, sp: 0, svN: 0, sv: 0, mU: 0, mW: 0, mS: 0 };
  for (const x of recs || []) {
    const r = x.r || {};
    if (Array.isArray(r.f)) { S.n += r.f[0]; S.f20 += r.f[1]; S.f60 += r.f[2]; }
    if (Array.isArray(r.sp)) { S.spN += r.sp[0]; S.sp += r.sp[1]; }
    if (Array.isArray(r.sv)) { S.svN += r.sv[0]; S.sv += r.sv[1]; }
    if (Array.isArray(r.mw)) { S.mU += r.mw[0]; S.mW += r.mw[1]; S.mS += r.mw[2]; }
  }
  return { n: S.n, fill20: S.n ? Math.round(S.f20 / S.n * 100) : null, fill60: S.n ? Math.round(S.f60 / S.n * 100) : null, sp: S.spN ? r3(S.sp / S.spN) : null, saved: S.svN ? r3(S.sv / S.svN) : null, unfilled: S.mU, missWin: S.mW, missAvg: S.mW ? r3(S.mS / S.mW) : null, missCost: S.mU ? r3(S.mS / S.mU) : null };
}
export function makerKit(cfg = {}, now = Date.now()) {
  const mode = makerMode(cfg);
  if (mode === 'off') return ['⚙ 끔', '기록 안 함'];
  const st = makerState(), recs = makerAll(), S = makerStats(recs), on = ARMS.includes(st.on) ? st.on : null;
  const best = ARMS.map(a => ({ a, ...makerTest(recs, a) })).sort((x, y) => y.n - x.n || (y.mean ?? -9) - (x.mean ?? -9))[0];
  return [on ? (mode === 'auto' ? `✓ 켬: ${on.replace('_', ' ').toUpperCase()}초` : '증명됨 (그림자)') : '기록만 (증명 전)', S.n ? `매수 ${S.n}묶음 · 20초 체결 ${S.fill20}% · ${best.a.replace('_', ' ').toUpperCase()}초 ${pc(best.mean)} (${best.B}/${MAKER.minDays}일)` : '아직 기록 없음'];
}
export function makerCard(cfg = {}, now = Date.now()) {
  const mode = makerMode(cfg);
  if (mode === 'off') return '<p class="empty">⚙ 끔: 기록도 안 해요 (실전 매수는 지금 방식).</p>';
  const st = makerState(), recs = makerAll(), S = makerStats(recs), on = ARMS.includes(st.on) ? st.on : null;
  const head = on ? (mode === 'auto' ? `✓ 켬: ${esc(ARM_KO[on])} · 보통 회의 매수만 (🎲 4개 중 1개는 지금 방식으로 계속 비교)` : `증명됨 · 그림자라 실전 매수는 그대로 (${esc(ARM_KO[on])})`) : '기록만 (증명 전 · 실전 매수는 지금 방식)';
  const head2 = head + (mode === 'shadow' ? ' · 그림자만 (계산·기록만)' : '');
  const rows = ARMS.map(a => { const T = makerTest(recs, a); return `<tr><td style="white-space:nowrap">${ARM_SHORT[a]}${on === a ? ' ✓' : ''}</td><td>${T.n}</td><td>${T.B}</td><td>${pc(T.mean)}</td><td>${T.t == null ? '—' : sgn(T.t)}</td><td>${T.crit}</td><td>${T.ok ? `✓ ${st.up?.[a] || 0}/${MAKER.looks}` : '—'}</td></tr>`; }).join('');
  const h = (st.hist || [])[0];
  return `<p><b>상태</b> ${head2}</p>`
    + (S.n ? `<div class="grid3"><div><span>매수호가 체결</span><b>${S.fill20}%<br>${S.fill60}%</b><span>20초 · 60초 (${S.n}묶음)</span></div><div><span>체결 때 아낀 값</span><b>${pc(S.saved)}</b><span>평균 호가 차이 ${pc(S.sp)}</span></div><div><span>안 사진 ${S.unfilled}개 중 이긴 거래</span><b>${S.missWin}개</b><span>${S.missAvg == null ? '20초 동안 안 사진 거래 중' : `평균 ${pc(S.missAvg)} · 안 사진 거래당 ${pc(-S.missCost)}`}</span></div></div>`
      + `<table class="sb"><tr><th>방식 (지금 대비)</th><th style="white-space:nowrap">묶음</th><th style="white-space:nowrap">날짜</th><th>날짜 평균</th><th>t</th><th style="white-space:nowrap">기준</th><th style="white-space:nowrap">증명</th></tr>${rows}</table>`
      : '<p class="empty">아직 채점된 매수가 없어요. 보통 회의 매수가 끝나면(판 뒤) 쌓여요.</p>')
    + (h ? `<p class="note">마지막 변경 ${esc(h.day)}: ${esc(makerText(h))}</p>` : '')
    + `<p class="note">P1 = 매수호가에 T초 걸고 안 사지면 지금 방식 · P2 = 안 사지면 안 삼. 체결은 시세가 내 매수호가보다 아래로 찍힐 때만 셈 (같은 값은 앞 줄이 먼저 사서 안 셈). 증명 = ${MAKER.minDays}일↑ · ${MAKER.minN}묶음↑ · 날짜 평균 + · t ≥ 기준 · ${MAKER.looks}번 연속 (같은 코인 60분 안은 한 번). 매도·손절·급한 매수엔 안 써요 (AI 0원).</p>`;
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────
export const methods = {
  // 매수 직전 (approveNow · 새 매수만): 그림자 기록 준비 + 실전 방식 { t0, h, plan?, ob? } | null (실패해도 매수는 그대로)
  makerPre(p, now = Date.now()) {
    try {
      if (makerMode(this.cfg) === 'off' || this.cfg.mode === 'hand' || !makerOk(p)) return null;
      const plan = makerPlan(this.cfg, p), h = holdout(p.id);
      const sp = fin(p.spNow) ? p.spNow : fin(p.spM) ? p.spM : null; // 가상: 호가를 더 읽지 않고 회의(또는 주문 직전)에 본 호가 차이로 bid·ask 를 시세 양쪽에 둠 (ap:1)
      return { t0: now, h: h ? 1 : 0, ...(plan ? { plan } : {}), ...(sp != null && sp >= 0 ? { sp } : {}) };
    } catch { return null; }
  },
  // 산 뒤: 그림자 기록 시작 (시세는 fastCheck 가 makerSee 로)
  makerStart(p, f, px0, mk) {
    try {
      if (!mk || !f) return;
      if (f.ex?.sty && f.ex.sty !== 'mkt') return; // 🧑‍💼 v228.13 승우가 지정가·나눠 사기로 산 것은 '매도호가 → 시장가' 기준 줄에 안 섞음
      const live = this.cfg.mode === 'live', lv = f.mk ? mk.plan?.arm || null : null;
      let bid = f.ob?.bid, ask = f.ob?.ask;
      if (!live && !(bid > 0) && fin(mk.sp) && px0 > 0) { bid = px0 * (1 - mk.sp / 200); ask = px0 * (1 + mk.sp / 200); }
      const r = makerRec({ id: p.id, t: mk.t0, m: p.market, pid: p.id, md: this.cfg.mode, via: p.via || 'meet', bid, ask, px0, ref: live && !lv ? f.avg : ask, h: mk.h, lv, avg: f.avg });
      if (r) (this.mkAct ||= []).push(live ? r : { ...r, ap: 1 });
    } catch { /* 기록만: 실패해도 매매 그대로 */ }
  },
  makerSee(m, px, now = Date.now()) {
    const a = this.mkAct; if (!a?.length) return;
    for (const r of a) if (r.m === m) makerSeeOne(r, px, now);
    if (a.some(r => makerDue(r, now))) this.makerFlush(now);
  },
  makerFlush(now = Date.now()) {
    const a = this.mkAct; if (!a?.length) return;
    const done = a.filter(r => makerDue(r, now)); if (!done.length) return;
    this.mkAct = a.filter(r => !done.includes(r));
    for (const r of done) try { makerPush(r); } catch { /* 기록만 */ }
  },
  // 10분마다 (하루 한 번 확인 · 어떤 오류도 매매로 안 넘어옴) · 바뀌면 성안이 한 줄
  makerTick(now = Date.now()) {
    this.makerFlush(now);
    if (this.mkLm !== makerMode(this.cfg)) this.makerModeSay();
    if (now - (this.makerPolled || 0) < MAKER.everyMin * 60e3) return null;
    this.makerPolled = now;
    let r = null;
    try { r = makerTick(this.cfg, now); } catch { return null; }
    const c = r?.change;
    if (c) { const t = makerText(c); if (c.mode === 'auto') this.ui.say('BLITZ', t); else this.log(t, 'BLITZ'); }
    return r;
  },
  // ⚙ 그림자에서 증명된 채로 자동으로 바꾸면 그때부터 실전 적용 → 성안이 한 줄 (증명 변경 알림과 따로)
  makerModeSay() {
    const mode = makerMode(this.cfg); this.mkLm = mode;
    try {
      const s = makerState();
      if (mode === 'auto' && ARMS.includes(s.on) && s.lm && s.lm !== 'auto') this.ui.say('BLITZ', `💱 매수호가 대기: 증명된 방식(${ARM_KO[s.on]})으로 지금부터 실전 매수에 씁니다 (⚙ 자동).`);
      if (s.lm !== mode && mode !== 'off') save(STATE_KEY, { ...s, lm: mode });
    } catch { /* 알림만 */ }
  },
  makerMissSay(p) { this.ui.say('BLITZ', `💱 ${p.name || nameOf(p.market)}: 매수호가에 ${armOf(makerState().on || 'p2_20').T}초 걸었는데 안 사져서 사지 않았어요 (증명된 P2 방식).`); },
};
