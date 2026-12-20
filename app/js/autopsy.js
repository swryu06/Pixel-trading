// 🔬 손실 부검 + 방지 규칙 자동 시험 (AI 0원, 빗썸 공개 1분봉)
//  1) 부검: 끝난 거래마다 (매도 35분 뒤) 그 코인·BTC 1분봉을 한 번 받아
//     - 손실이면 원인을 숫자로 분류 (BTC 동반 하락 · 흔들림 손절 · 가짜 돌파 · 꼭대기 추격 · 얇은 호가 · 힘 없음 · 기타)
//     - 모든 거래(수익 포함)에 "손절 한 칸 넓혔다면" 1분봉 재시뮬 결과도 남김 (흔들림 손절 규칙 백테스트용)
//  2) 방지 규칙: 손실 금액이 큰 원인 2개만 골라, 그 원인을 막는 규칙 후보를 지난 "전체" 거래로 백테스트
//     - 막혔을 수익 거래까지 빼고 계산 (손실만 보고 고치면 과적합)
//     - 통과 조건: 거래 20건 이상 · 막는 거래 3건 이상 · 절반 넘게 막지 않음 · 거래당 +0.05%p 이상 나아짐 ·
//       기록을 앞·뒤 절반으로 나눠도 둘 다 나아짐 (한쪽 운 방지)
//     - 통과한 규칙만 적용(최대 2개). 부검 때마다 다시 시험해서 더는 안 맞으면 자동으로 내림
//  3) 👻 막힌 매수(유령 거래): 규칙이 막은 매수는 거래 기록이 안 남아 규칙이 제 증거를 지움 →
//     막힌 순간 가격·계획을 남기고 1시간 뒤 같은 1분봉 재시뮬(− 재시뮬 보정)로 '샀다면'을 채점해 시험에 넣음.
//     적용 중인 규칙은 기준에 조금 못 미쳐도 아직 이득이면 유지 (소음으로 켰다 껐다 방지)
//  4) 🎲 무작위 기준: 거래 평균이 마이너스면 아무 거래나 막아도 '막힌 비율 × 평균 손실'만큼 나아 보임 →
//     막기 규칙마다 같은 만큼 무작위로 막았을 때 값을 옆에 보여 줌 (그보다 커야 진짜 나쁜 거래를 골라 막는 것)
//  손절·하루 손실 한도 같은 안전 숫자는 건드리지 않음. 사는 걸 막거나 손절을 한 칸 넓히는 것만
import { load, save } from './store.js';
import { simTrade, openedOf, kstTo } from './backtest.js';
import { SCALP } from './sim.js';
import { normCandles } from './ta.js';

export const AUT = { v: 3, dips: [0.2, 0.3], dipThru: 0.03, dipMin: 5, waitMin: 35, perRun: 3, everyMin: 10, keep: 300, after: 30, noiseMin: 20, minN: 20, minBlock: 3, maxBlock: 0.5, minGain: 0.05, topCauses: 2, minLoss: 3, maxActive: 2, last: 200, wideX: 1.25, ghostKeep: 300, ghostTries: 2 };
export const CAUSE_KO = { btc: '📉 BTC 동반 하락', noise: '〰 흔들림 손절 (판 뒤 회복)', fakebo: '🎭 가짜 돌파', chase: '🏔 꼭대기 추격', thin: '🕳 얇은 호가', weak: '😴 힘 없음 (시간 정리)', drop: '⬇ 진짜 하락 (판 뒤에도 회복 없음)', meet: '🗣 매도 회의 정리', other: '❔ 기타' };
const ORDER = ['btc', 'noise', 'fakebo', 'chase', 'thin', 'weak', 'drop', 'meet'];
const fin = Number.isFinite;
const barMs = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export const autKey = t => `${t.at}|${t.market}`;
export const autLog = () => load('autopsy', {});

// 매수 때 숫자 (회의 매수만): 코드 위험 점검 입력 + 박스 돌파 · 스퀴즈
export function entSnap(rk, pick) {
  const bo = pick?.sim?.breakout;
  return { ...(rk || {}), bo: bo ? (bo.late ? 2 : 1) : 0, ...(pick?.sim?.squeeze?.fired ? { sq: 1 } : {}) };
}
// 규칙이 보는 값: 매수 때 숫자(ent) + 상황 태그(sit, 예전 거래에도 있음)
const has = (t, k) => (t.sit || []).includes(k);

// 손실 원인 (여러 개 가능). a: 1분봉으로 잰 것 { recov: 판 뒤 30분 안에 산 값 위로 회복, btc: 보유 중 BTC 변화 % }
export function causesOf(t, a = {}) {
  if (!(t.pct < 0)) return [];
  const e = t.ent || {}, out = [];
  if (fin(a.btc) && a.btc <= -0.4) out.push('btc');
  if (['stop', 'trailstop'].includes(t.why) && (t.holdMin ?? 99) <= AUT.noiseMin && a.recov) out.push('noise');
  if ((e.bo || has(t, 'breakout') || has(t, 'late_breakout')) && (t.maxPct ?? 0) < 0.3) out.push('fakebo');
  if (e.pos >= 85 || e.r15 >= 1.5 || e.rsi >= 70 || has(t, 'surge') || has(t, 'overheat') || has(t, 'far_vwap') || has(t, 'late_breakout')) out.push('chase');
  if (e.spread >= 0.15) out.push('thin');
  if (['scalptime', 'scalpmax', 'time'].includes(t.why)) out.push('weak');
  if (['stop', 'trailstop'].includes(t.why) && a.recov === false) out.push('drop');
  if (['meetsell', 'meethalf'].includes(t.why)) out.push('meet');
  return out.length ? out : ['other'];
}
export const mainCause = cs => ORDER.find(c => cs.includes(c)) || 'other';

// 1분봉으로 한 거래 부검. bars: 코인 1분봉, btc: BTC 1분봉 (산 때 ~ 판 뒤 30분)
export function autopsyOf(t, bars, btc, rtPct) {
  const o = openedOf(t), x = Date.parse(t.at);
  const after = (bars || []).filter(b => barMs(b) >= x && barMs(b) < x + AUT.after * 60e3);
  const recov = after.length ? Math.max(...after.map(b => b.high)) >= t.entry * (1 + rtPct / 100) : null;
  const bw = (btc || []).filter(b => barMs(b) >= o - 60e3 && barMs(b) <= x);
  const btcMv = bw.length >= 2 ? +((bw.at(-1).close / bw[0].open - 1) * 100).toFixed(2) : null;
  // 기준(지금 방식) = 바로 시장가로 샀다면: 눌림 규칙으로 산 거래는 원래 값·시각(px0·t0), 손절 넓힘으로 산 거래는 원래 손절·목표(sp0·tp0)
  const e0 = t.px0 > 0 ? t.px0 : t.entry, o0 = t.t0 > 0 ? t.t0 : o, w0 = t.sp0 > 0 && t.tp0 > 0;
  const p = { stopPct: w0 ? t.sp0 : t.stopPct0, targetPct: w0 ? t.tp0 : t.targetPct0, rtPct };
  const base = p.stopPct > 0 && p.targetPct > 0 ? simTrade(bars, e0, o0, p) : null;
  const wide = base ? simTrade(bars, e0, o0, w0 ? { ...p, stopPct: t.stopPct0, targetPct: t.targetPct0 } : { ...p, stopPct: Math.min(SCALP.stopMax, +(p.stopPct * AUT.wideX).toFixed(2)) }) : null; // 이미 넓혀 샀으면 실제 손절 (두 번 안 넓힘)
  // ⬇ 조금 아래에서 사기: 산 뒤 5분 안에 d% 아래로 내려왔으면 그 값에 샀다고 보고 같은 규칙으로 다시 (안 내려오면 안 산 것)
  //  산 시각 뒤에 시작한 1분봉만 (산 봉의 저점은 사기 전일 수 있음) · 그 값을 dipThru% 넘게 뚫어야 체결로 봄 (닿기만 하면 호가 차이로 못 살 수 있음)
  //  눌림 규칙으로 실제로 산 거래: 그 칸(dipD, 예전 기록은 산 값으로 추정)은 실제 체결 그대로 · 다른 칸은 기다리기 시작한 봉부터 (그 봉 안에서 체결될 수 있음)
  const dip = {}, dd = t.px0 > 0;
  const real = d => dd && (t.dipD > 0 ? d === t.dipD : t.entry <= t.px0 * (1 - d / 100) * (1 + 1e-4));
  if (base) for (const d of AUT.dips) {
    if (real(d)) { const r = simTrade(bars, t.entry, o, p); dip[d] = { f: 1, pct: r?.pct ?? t.pct }; continue; }
    const px = e0 * (1 - d / 100), f = (bars || []).find(b => (dd ? barMs(b) + 60e3 > o0 : barMs(b) >= o0) && barMs(b) < o0 + AUT.dipMin * 60e3 && b.low <= px * (1 - AUT.dipThru / 100));
    const r = f ? simTrade(bars, px, Math.max(barMs(f), o0), p) : null;
    dip[d] = f ? (r ? { f: 1, pct: r.pct } : null) : { f: 0 };
  }
  // 🗣 손실 중 회의 매도를 규칙이 막은 거래: 그때 회의대로 팔았다면 (절반이면 나머지는 실제와 같다고 봄)
  //  code: AI 없이 코드가 그대로 둔 것 (회의가 팔자고 했는지 모름) → 막은 회의 매도로 안 셈
  const mp = t.nml?.px > 0 && !t.nml.code && t.entry > 0 ? (t.nml.px / t.entry - 1) * 100 - rtPct : null;
  const nml = mp == null ? null : +(t.nml.half && fin(t.pct) ? (mp + t.pct) / 2 : mp).toFixed(3);
  const cs = causesOf(t, { recov, btc: btcMv });
  return { v: AUT.v, dip, k: autKey(t), at: t.at, market: t.market, name: t.name, pct: t.pct, pnl: t.pnl, recov, btc: btcMv, cs, main: cs.length ? mainCause(cs) : null, base: base?.pct ?? null, wide: wide?.pct ?? null, ...(nml != null ? { nml } : {}) };
}

// 원인별 손실 장부
export function ledger(rows) {
  const loss = rows.filter(r => r.main), m = {};
  for (const r of loss) { const g = m[r.main] ||= { c: r.main, n: 0, krw: 0, pct: 0 }; g.n++; g.krw += Math.min(0, r.pnl || 0); g.pct += r.pct; }
  const tot = loss.reduce((s, r) => s + Math.min(0, r.pnl || 0), 0);
  return Object.values(m).map(g => ({ ...g, krw: Math.round(g.krw), avg: +(g.pct / g.n).toFixed(2), share: tot < 0 ? Math.round(g.krw / tot * 100) : 0 })).sort((a, b) => a.krw - b.krw);
}

// 방지 규칙 후보 (원인별). skip: 이 거래를 안 샀을 조건. wide: 손절 한 칸 넓힘 (1분봉 재시뮬로 비교)
export const RULES = [
  { id: 'btc02', e: 1, c: 'btc', ko: 'BTC 15분 −0.2% 이하면 안 삼', skip: t => t.ent?.btc <= -0.2 },
  { id: 'btc01', e: 1, c: 'btc', ko: 'BTC 15분 −0.1% 이하면 안 삼', skip: t => t.ent?.btc <= -0.1 },
  { id: 'dip02', c: ['noise', 'drop'], ko: '바로 안 사고 0.2% 아래 지정가로 5분 (안 오면 안 삼)', dip: 0.2 },
  { id: 'dip03', c: ['noise', 'drop'], ko: '바로 안 사고 0.3% 아래 지정가로 5분 (안 오면 안 삼)', dip: 0.3 },
  { id: 'down1h', c: 'drop', ko: '1시간 하락 추세면 안 삼', skip: t => has(t, 'trend_down_1h') },
  { id: 'emaDn', e: 1, c: 'drop', ko: '5분봉 EMA20 아래면 안 삼', skip: t => t.ent?.ema === false },
  { id: 'noMeetLoss', c: 'meet', ko: '손실 중엔 매도 회의로 안 팖 (손절·시간 규칙에 맡김)', meet: true },
  { id: 'wide', c: 'noise', ko: `손절 한 칸 넓힘 (×${AUT.wideX}, 최대 ${SCALP.stopMax}%)`, wide: true },
  { id: 'boVal2', e: 1, c: 'fakebo', ko: '돌파인데 거래대금 2배 미만이면 안 삼', skip: t => (t.ent?.bo || has(t, 'breakout') || has(t, 'late_breakout')) && fin(t.ent?.valX) && t.ent.valX < 2 },
  { id: 'boLate', c: 'fakebo', ko: '늦은 돌파(박스 1% 넘게 지남)면 안 삼', skip: t => t.ent?.bo === 2 || has(t, 'late_breakout') },
  { id: 'pos85', e: 1, c: 'chase', ko: '1시간 범위 85% 넘는 꼭대기면 안 삼', skip: t => t.ent?.pos >= 85 },
  { id: 'surge', c: 'chase', ko: '30분 새 +1% 넘게 오른 뒤면 안 삼', skip: t => has(t, 'surge') },
  { id: 'hot', c: 'chase', ko: '5분봉 RSI 68 이상이면 안 삼', skip: t => has(t, 'overheat') || t.ent?.rsi >= 68 },
  { id: 'vwap', c: 'chase', ko: '1시간 평균가보다 0.8% 넘게 위면 안 삼', skip: t => has(t, 'far_vwap') },
  { id: 'sp012', e: 1, c: 'thin', ko: '호가 차이 0.12% 넘으면 안 삼', skip: t => t.ent?.spread > 0.12 },
  { id: 'val1', e: 1, c: 'weak', ko: '최근 5분 거래대금이 평소보다 적으면 안 삼', skip: t => fin(t.ent?.valX) && t.ent.valX < 1 },
  { id: 'buy55', e: 1, c: 'weak', ko: '시장가 매수 55% 미만이면 안 삼', skip: t => fin(t.ent?.buy) && t.ent.buy < 55 },
];
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
// 한 규칙 백테스트: 거래마다 바뀐 수익(%p). skip 규칙은 막힌 거래의 실제 결과를 0으로 (수익 거래도 놓친 걸로 셈)
const RULE_EXIT = ['stop', 'trailstop', 'target', 'partial', 'scalptime', 'scalpmax', 'time'];
const isMeetLoss = t => ['meetsell', 'meethalf'].includes(t.why) && t.pct < 0;
// 재시뮬이 실제보다 얼마나 좋게 나오나: 규칙대로 끝난 거래의 (재시뮬 − 실제) 평균 → 회의 대신 규칙이었다면에서 뺌
//  재시뮬 방식이 바뀌면(v3: 손절선 아래에서 열린 봉은 시가에 팔림) 같은 방식 기록이 5건 넘을 때 그것만 씀 (예전 낙관분을 두 번 빼지 않게)
//  눌림·넓힘 규칙으로 산 거래(px0·sp0)는 base 가 '규칙 없이 바로 샀다면'이라 규칙 효과가 섞임 → 뺌
export function simBias(trades, aut = {}) {
  const xs = trades.filter(t => RULE_EXIT.includes(t.why) && !(t.px0 > 0) && !(t.sp0 > 0)).map(t => [aut[autKey(t)], t.pct]).filter(([a, p]) => fin(a?.base - p));
  const cur = xs.filter(([a]) => a.v >= AUT.v), use = cur.length >= 5 ? cur : xs;
  return use.length >= 5 ? +avg(use.map(([a, p]) => a.base - p)).toFixed(3) : 0;
}
export function testRule(rule, trades, aut = {}) {
  const ds = [], ps = [], bias = rule.meet ? simBias(trades, aut) : 0;
  let blocked = 0, missed = 0;
  for (const t of trades) {
    if (t.gone) continue; // 🧹 '수동 정리'(빗썸 앱에서 직접 판 것): 매수 때 정보·실제 판 값이 없어 규칙 시험에 안 씀
    if (t.ghost) { // 👻 막힌 매수: skip 규칙엔 '샀다면' 결과로, 눌림 규칙엔 안 내려와서 못 산 것(0 − 바로 샀다면)으로
      if (rule.dip) { if (t.kind === 'dipmiss' && rule.dip >= t.d && fin(t.base)) { blocked++; if (t.base > 0) missed++; ds.push(-t.base); } continue; }
      if (!rule.skip || t.kind !== 'skip') continue;
    }
    if (rule.meet) { const a = aut[autKey(t)]; if (a && fin(a.nml)) { const d = t.pct - a.nml; blocked++; if (d < 0) missed++; ds.push(d); continue; } if (!a || !fin(a.base)) continue; if (isMeetLoss(t)) { const d = a.base - bias - t.pct; blocked++; if (d < 0) missed++; ds.push(d); } else ds.push(0); continue; }
    if (rule.dip) { const a = aut[autKey(t)], x = a?.dip?.[rule.dip]; if (!x || !fin(a.base)) continue; if (!x.f) { blocked++; if (a.base > 0) missed++; } ds.push((x.f ? x.pct : 0) - a.base); continue; }
    if (rule.wide) { const a = aut[autKey(t)]; if (a && fin(a.base) && fin(a.wide)) { ds.push(a.wide - a.base); if (a.wide !== a.base) blocked++; } continue; }
    if (rule.e && !t.ent) continue; // 매수 때 숫자가 없는 예전 거래는 뺌
    const s = !!rule.skip(t);
    if (s) { blocked++; if (t.pct > 0) missed++; }
    ds.push(s ? -t.pct : 0); ps.push(t.pct || 0);
  }
  const n = ds.length, h = Math.floor(n / 2), gain = +avg(ds).toFixed(3), g1 = +avg(ds.slice(0, h)).toFixed(3), g2 = +avg(ds.slice(h)).toFixed(3);
  // 🎲 막기 규칙: 같은 비율을 무작위로 막았다면 (막힌 비율 × −평균). 눌림 규칙: 지정가가 실제로 체결된 비율
  const extra = rule.skip && n ? { rnd: +(blocked / n * -avg(ps)).toFixed(3) } : rule.dip && n ? { fill: Math.round((n - blocked) / n * 100) } : {};
  const why = n < AUT.minN ? `거래 ${n}/${AUT.minN}건` : blocked < AUT.minBlock ? `해당 거래 ${blocked}건뿐` : !rule.wide && !rule.dip && !rule.meet && blocked / n > AUT.maxBlock ? `거래의 ${Math.round(blocked / n * 100)}%를 막음 (너무 많음)` : gain < AUT.minGain ? `거래당 ${gain >= 0 ? '+' : ''}${gain}%p (기준 +${AUT.minGain})` : !(g1 >= AUT.minGain / 2 && g2 >= AUT.minGain / 2) ? `앞 절반 ${g1}%p · 뒤 절반 ${g2}%p (둘 다 +${AUT.minGain / 2} 이상이어야)` : '';
  return { id: rule.id, c: rule.c, ko: rule.ko, ...(rule.meet ? { bias } : {}), ...extra, n, blocked, missed, gain, g1, g2, pass: !why, why };
}
// 손실 금액 큰 원인 2개 → 그 원인 규칙만 시험 (여러 개 시험할수록 우연히 통과하는 규칙이 늘어서)
// prev: 지금 적용 중인 규칙. 원인이 줄어 상위에서 빠져도(규칙이 막아서) 계속 시험하고, 거래당·뒤 절반이 0 이하로 확실히 안 맞을 때만 내림
export function evalRules(trades, aut, prev = []) {
  // 막는 규칙이 없는 원인(기타)은 고르지 않음. 규칙이 전부 손해로 나온 원인(지금 방식이 더 나음)은 건너뛰고 다음 원인
  const rows = Object.values(aut), led = ledger(rows).filter(g => g.n >= AUT.minLoss && RULES.some(r => cOf(r).includes(g.c)));
  const top = [], skip = [], seen = new Map();
  const test = r => { if (!seen.has(r.id)) seen.set(r.id, testRule(r, trades, aut)); return seen.get(r.id); };
  for (const g of led) {
    if (top.length >= AUT.topCauses) break;
    const ts = RULES.filter(r => cOf(r).includes(g.c)).map(test);
    if (ts.every(x => x.n >= AUT.minN && x.gain < 0)) skip.push(g.c); else top.push(g.c);
  }
  for (const id of prev) { const r = RULES.find(x => x.id === id); if (r) test(r); }
  const tests = [...seen.values()], stay = x => prev.includes(x.id) && (x.pass || (x.gain > 0 && x.g2 > 0));
  for (const x of tests) if (stay(x) && !x.pass) x.hold = true;
  const pass = tests.filter(x => stay(x) || (x.pass && cOf(x).some(c => top.includes(c)))).sort((a, b) => stay(b) - stay(a) || b.gain - a.gain);
  const active = [];
  for (const x of pass) if (active.length < AUT.maxActive && !active.some(y => cOf(y).some(c => cOf(x).includes(c)))) active.push(x); // 원인마다 하나
  return { at: Date.now(), led: ledger(rows), top, skip, tests, active: active.map(x => x.id) };
}
const cOf = r => [].concat(r.c);
export const autRules = () => load('autRules', { active: [] });

// 매수 직전 검사: 적용 중인 skip 규칙에 걸리면 이유 글, wide 적용 중이면 { wide: true }
export function autCheck(t, st = autRules()) {
  const hit = RULES.filter(r => st.active?.includes(r.id) && r.skip && r.skip(t));
  const dip = RULES.find(r => r.dip && st.active?.includes(r.id))?.dip || 0;
  return { block: hit.length ? hit.map(r => r.ko).join(', ') : '', ids: hit.map(r => r.id), wide: !!st.active?.includes('wide'), dip, noMeetLoss: !!st.active?.includes('noMeetLoss') };
}

// 👻 막힌 매수 기록 (최대 300건). g: { kind: skip(부검 규칙)|dipmiss(눌림 안 옴)|entry(유형 쉼), market, price, stopPct, targetPct, mode, ent, sit, ids, d, type, pre }
//  🛡 보호 장치 유령(kind protect, type: streak|cool|week|dd)은 따로 'protGhost'에 규칙마다 최근 PROT_KEEP건 (부검 규칙 증거를 밀어내지 않게)
export const PROT_GHOST = 'protGhost', PROT_KEEP = 80;
export const ghosts = (key = 'autGhost') => load(key, []);
const keepPer = (a, n) => { const c = {}, out = []; for (let i = a.length - 1; i >= 0; i--) if ((c[a[i].type] = (c[a[i].type] || 0) + 1) <= n) out.push(a[i]); return out.reverse(); };
export function addGhost(g, now = Date.now(), key = 'autGhost') {
  if (!g?.market || !(g.price > 0) || !(g.stopPct > 0) || !(g.targetPct > 0)) return null;
  const x = { at: now, ...g }, gs = ghosts(key);
  if (gs.some(y => y.market === x.market && y.kind === x.kind && y.type === x.type && !y.pre === !x.pre && Math.abs(x.at - y.at) < AUT.after * 60e3)) return null; // 같은 코인·같은 이유는 30분에 한 번
  const all = gs.concat([x]);
  save(key, key === PROT_GHOST ? keepPer(all, PROT_KEEP) : all.slice(-AUT.ghostKeep));
  return x;
}
// 샀다면: 실제 거래 부검과 같은 1분봉 재시뮬 − 재시뮬 보정(bias). sim: 보정 전 (눌림 규칙끼리 비교용)
export function scoreGhost(g, bars, rtPct, bias = 0) {
  const r = simTrade(bars, g.price, g.at, { stopPct: g.stopPct, targetPct: g.targetPct, rtPct });
  return r ? { ...g, sim: r.pct, pct: +(r.pct - bias).toFixed(3) } : { ...g, tries: (g.tries || 0) + 1 };
}
// 시험용 거래 목록에 채점된 유령을 시각 순서로 끼움 (부검 규칙에 막힌 것 · 눌림 안 와서 못 산 것만)
//  회의 전 점검(pre)에 막힌 것은 뺌: AI가 사자고 한 적 없는 후보라 '샀다면'이 아님 (비용만큼 마이너스라 규칙이 제 자리를 지킴)
//  대신 회의 전 점검이 4번에 1번은 회의로 보내서, AI가 사자고 한 것을 매수 직전(propose)이 막은 유령이 계속 쌓임
export function withGhosts(trades, gs, mode) {
  const from = trades.length ? openedOf(trades[0]) : 0;
  const xs = gs.filter(g => (g.kind === 'skip' || g.kind === 'dipmiss') && !g.pre && fin(g.sim) && g.at >= from && (!mode || g.mode === mode))
    .map(g => ({ ghost: 1, kind: g.kind, at: new Date(g.at).toISOString(), market: g.market, ent: g.ent, sit: g.sit || [], pct: g.pct, base: g.sim, d: g.d, ids: g.ids }));
  return xs.length ? [...trades, ...xs].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) : trades;
}
// 적용 뒤 막은 매수: { n, scored, avg(샀다면 평균 %) }
export function ghostStat(id, st = autRules(), gs = ghosts()) {
  const r = RULES.find(x => x.id === id), from = st.since?.[id] || 0;
  const xs = gs.filter(g => g.at >= from && (r?.dip ? g.kind === 'dipmiss' && r.dip >= g.d : g.kind === 'skip' && (g.ids || []).includes(id)));
  const sc = xs.map(g => (r?.dip ? g.sim : g.pct)).filter(fin);
  return { n: xs.length, scored: sc.length, avg: sc.length ? +avg(sc).toFixed(2) : null };
}

// 👻 막힌 매수 채점: 최대 보유(60분) 지난 것만 몇 개씩 (코인 1분봉 한 번). 돌려줌: 채점 반영한 유령 목록
async function scoreGhosts(api, key, rtPct, bias, { now, max, wait }) {
  const todo = ghosts(key).filter(g => !fin(g.sim) && !g.failed && now - g.at >= (SCALP.maxMin + 5) * 60e3).slice(0, max);
  for (const g of todo) {
    try { Object.assign(g, scoreGhost(g, normCandles(await api.candles(g.market, 1, 200, kstTo(g.at + (SCALP.maxMin + 2) * 60e3))), rtPct, bias)); }
    catch { g.tries = (g.tries || 0) + 1; }
    if (!fin(g.sim) && g.tries >= AUT.ghostTries) g.failed = 1;
    if (wait) await new Promise(r => setTimeout(r, wait));
  }
  const gs = ghosts(key); // 채점하는 사이 새로 막힌 것도 살림
  if (todo.length) { for (const g of todo) { const i = gs.findIndex(y => y.at === g.at && y.market === g.market && y.kind === g.kind && y.type === g.type); if (i >= 0) gs[i] = g; } save(key, gs); }
  return gs;
}
// 엔진에서 부르기: 매도 35분 지난 거래를 몇 개씩 부검 → 규칙 다시 시험. 돌려줌: { done, added, dropped }
export async function autopsyRun(api, trades, rtPct, { now = Date.now(), max = AUT.perRun, wait = 120, mode } = {}) {
  // 예전 방식(v) 부검은 다시 함 (새 거래 부검이 먼저). 다시 하다 1분봉을 못 받으면 예전 부검을 그대로 두고(눌림 결과만 뺌: 예전 체결 기준이 낙관적) 다시 안 함
  const redo = a => a && !a.failed && (a.v || 1) < AUT.v && a.redo !== AUT.v;
  const aut = autLog(), due = trades.filter(t => t.entry > 0 && fin(t.pct) && t.mode !== 'hand' && !t.gone && now - Date.parse(t.at) >= AUT.waitMin * 60e3);
  // 기록이 꽉 찼으면(300건) 남은 가장 오래된 기록보다 새 거래만 (지운 옛 거래를 다시 부검하고 또 지우느라 새 거래·다시 하기가 밀리던 것)
  const rows = Object.values(aut), full = rows.length >= AUT.keep, oldest = full ? rows.reduce((m, r) => (r.at < m ? r.at : m), '\uffff') : '';
  const fresh = due.filter(t => !aut[autKey(t)] && (!full || t.at > oldest));
  const todo = [...fresh.slice(-max), ...due.filter(t => redo(aut[autKey(t)])).slice(-max * 10)].slice(0, max);
  for (const t of todo) {
    const old = aut[autKey(t)], keep = () => ({ ...old, dip: {}, redo: AUT.v });
    try {
      const to = kstTo(Date.parse(t.at) + (AUT.after + 2) * 60e3);
      const bars = normCandles(await api.candles(t.market, 1, 200, to));
      const btc = t.market === 'KRW-BTC' ? bars : normCandles(await api.candles('KRW-BTC', 1, 200, to));
      const a = autopsyOf(t, bars, btc, rtPct);
      aut[autKey(t)] = old && fin(old.base) && !fin(a.base) ? keep() : a;
    } catch { aut[autKey(t)] = old ? keep() : { k: autKey(t), at: t.at, market: t.market, name: t.name, pct: t.pct, pnl: t.pnl, failed: true, cs: [], main: null }; }
    if (wait) await new Promise(r => setTimeout(r, wait));
  }
  const ks = Object.keys(aut).sort((a, b) => (aut[a].at < aut[b].at ? -1 : 1));
  for (const k of ks.slice(0, Math.max(0, ks.length - AUT.keep))) delete aut[k];
  if (todo.length) save('autopsy', aut);
  const last = trades.slice(-AUT.last), bias = simBias(last, aut);
  const gs = await scoreGhosts(api, 'autGhost', rtPct, bias, { now, max, wait });
  await scoreGhosts(api, PROT_GHOST, rtPct, bias, { now, max, wait }); // 🛡 보호 장치 유령도 같은 방식으로
  const old = autRules(), prev = old.active || [], ev = evalRules(withGhosts(last, gs, mode), aut, prev);
  ev.since = Object.fromEntries(ev.active.map(id => [id, old.since?.[id] || now])); // 규칙을 켠 시각 (카드: 그 뒤 막은 매수)
  save('autRules', ev);
  return { done: todo.length, added: ev.active.filter(x => !prev.includes(x)), dropped: prev.filter(x => !ev.active.includes(x)), ev };
}
export const ruleKo = id => RULES.find(r => r.id === id)?.ko || id;
