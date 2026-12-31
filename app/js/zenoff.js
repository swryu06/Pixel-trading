// 🧑‍⚖️ v191 도현 빼기 (⚙ zenOff · 기본 켬 · 끄면 예전 그대로: 토론 → 도현 → 성안 → 리스크 팀 → 다인 → 승우)
//  켜면 후보마다: 🔍 다인(코드 · inspPre 같은 판정 객체 · 토론 전에) → 토론(강혁·동헌 · 그대로 · 서로 안 봄) → 리스크 팀(코드) → 승우(최종) → 성안 주문
//  ① 도현(ZEN) AI 를 안 부름 → 코드가 도현 자리를 채움 (판정 BUY 자리표 · zo:1 · 확신 없음 · 계획·손절·목표는 예전처럼 성안 코드)
//     🗣 숫자 주장 검산(dc ✅❌)은 코드라 그대로 → 예측 기록 src 'DEB' 줄 (zo:1 · 같은 dc 모양 · 🗣 숫자 토론 성적·적중률이 그대로 읽음)
//     도현 줄(src 'ZEN')은 안 씀 → 도현 성적표·관망 이유·장면 채점에 가짜 BUY 가 안 섞임
//     승우는 토론 글을 직접 + 도현에게 가던 참고 줄(📊 참고 점수 · 🗣 적중률 · 📈 1년)을 늘 바뀌는 user 쪽에서 받음 (🤝 합의 줄 규칙 그대로)
//  ② 다인 거부권은 처음부터 (증명 없이): 다인이 '사기'가 아니면 (안 사기 · 🪝 대기) 토론 전에 멈춤 (결과 'insp' · ipre · inspStop 그대로 → 다음 순위 안 봄 · 토론·승우 AI 0원)
//     다인 판정은 토론 전에 (같은 판정 객체 · 거를 후보에 토론 AI 를 안 씀) · 🎲 표본 감사: 증명 전이든 뒤든 거른 4개 중 1개는 회의를 끝까지 → 승우 판단만 기록 (안 삼 · 승우 한도에 셈)
//     → 증명 전 다인도 '회의실이 살 것을 막음' 자료가 계속 쌓임 (증명·되돌리기)
//     🔧 v192: 다인이 못 봄(⚙ 다인 끔 · 🧮 규칙 전 · 검사 실패) 또는 ⚙ 다인 그림자 → 다인 단계만 건너뜀 → 토론 → 리스크 팀 → 승우 ('확실' 아님 · 한도에 셈)
//      zenOff 가 ⚙ 다인 설정보다 우선: 켜져 있으면 도현(ZEN) AI 는 어떤 길에서도 안 부름 (⭐ 빠른 길·⭐ 추가·재회의 포함)
//      화면에서 도현(ZEN) 이름으로 나오던 말·기록은 다인으로 보여 줌 (dispWho · 기록 키는 'ZEN' 그대로)
//  ③ "다인 확실" = 사기 (v B) · 사기 쪽 표 P ≥ 1 · 안 사기 쪽 표 C ≤ 0.25
//     (P·C 는 검사원 무게 × 세기 합: 한 사람이 무게 1 · 세기 1 로 말한 만큼 = 1 · 0.25 = 거부 문턱 차이 INSP.gap 만큼도 안 됨)
//  ④ 승우 하루 한도: 한국 날짜마다 회의 매수 결재(승우 AI) ⚙ aceCap 번 (🔧 v226.33 기본 40 → 80 · 20~200) · 넘으면 '다인 확실' 후보만 승우에게 (아니면 '승우 한도 · 다인 확실 아님' · 토론도 안 함)
//     세는 곳 = 이 앱 저장소 'zoCap' { d: 날짜, n } (다시 켜도 그대로 · 날짜가 바뀌면 0) · 답을 받은 결재만 셈
//     대기 작전 도착 결재(waitReview)·눌림 재확인(recheckWait)도 승우라 같이 셈 (이미 회의를 거친 작전이라 막지는 않음 → 회의 결재가 그만큼 줄어듦)
//     창 두 개가 같이 세면 한두 번 덜 셀 수 있음 (같은 저장소 · 잠금 없음)
//  ⑤ 성안 타이밍 그림자: 승우가 매수로 통과시킨 후보만 성안(AI)에게 짧게 "지금 · x% 눌림 · 돌파, 최대 30분" 계획을 물음 → 실제 주문은 안 바꿈
//     기록 'zoTiming' → 95분 뒤(대기 30분 + 최대 보유 60분 + 5분) 1분봉으로 "성안 방식이었으면" vs 실제 들어간 값 (같은 손절·목표 출구 규칙 simTrade · 비용 뺌)
//  ⑥ 🧑‍⚖️ 다인 성적표 (기록 탭): 예전 짝 자료(도현 판정 + 다인 감사 + 점수판 xr) · 도현 빼기 뒤 자료 · 성안 타이밍 그림자
import { load, save } from './store.js';
import { preds } from './journal.js';
import { REPLAY, CAL, clusterRows, tCrit, autoText } from './numbers.js';
import { simTrade, kstTo } from './backtest.js';
import { normCandles } from './ta.js';
import { SCALP } from './sim.js';

export const ZO = { cap: 160, capW: 80, capMin: 20, capMax: 200, sureP: 1, sureC: 0.25, waitMax: 30, pctMax: 2, keep: 200, scoreMin: 95, sureDays: 5, sureP2: 0.025, minDays: 3 };
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r3 = v => (v == null || !fin(v) ? null : +v.toFixed(3) || 0), r2 = v => (v == null || !fin(v) ? null : +v.toFixed(2) || 0);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 켜짐: 엔진이 켠 회의(ctx.zenOff === true)면 늘 (엔진 표시 없는 시험·옛 길은 예전 그대로)
//  📝 v229 도현 빼기가 유일한 길: ⚙ zenOff 끔은 더 이상 안 봄 (키는 남김 · 옛 기록 그대로 읽힘)
export const zoOn = ctx => ctx?.zenOff === true;
export const ZO_NOTICE_OFF = true; // 📝 v229
// ③ 다인 확실
//  🔧 v192.1 🧮 임시 규칙(ip.tmp · 정식 규칙 전) 판정은 절대 '확실' 아님 (승우 한도를 못 넘김)
export const zoSure = ip => !!ip && !ip.tmp && ip.v === 'B' && fin(+ip.P) && fin(+ip.C) && +ip.P >= ZO.sureP && +ip.C <= ZO.sureC;

// ④ 승우 하루 한도 (한국 날짜)
//  🔧 v226.33 ⚙ aceCap (정수 20~200 · 기본 80 · 비었거나 숫자 아님 → 80 · 범위 밖 → 끝값) · 세는 곳 'zoCap' { d, n } 모양 그대로 (오늘 센 수 이어서)
export const aceCapOf = cfg => { const r = cfg?.aceCap, v = r == null || r === '' ? NaN : Math.round(+r); return fin(v) ? clamp(v, ZO.capMin, ZO.capMax) : ZO.cap; };
//  🔓 v228.x A안 2: 기본 80 → 160 · 대기 작전 재확인·결재(kind 'w')는 따로 셈 ('zoCapW' · 자기 한도 ZO.capW · 회의 결재 한도를 안 깎음 · 막지는 않음 예전처럼)
//   at: 그날 한도를 다 쓴 시각 (🔎 관문 현황 카드 '다 쓴 때')
// ♾ v228.237 (대표님 "결재 한도도 없애") ⚙ aceNoCap 'on'(기본) = 회의 결재 한도 없음 (횟수는 계속 셈 · 하루 AI 예산은 그대로)
export const aceNoCap = cfg => cfg?.aceNoCap === 'on';
export function capRead(now = Date.now(), cfg, kind = 'm') {
  const k = kind === 'w' ? 'w' : 'm', d = kstDay(now), s = load(k === 'w' ? 'zoCapW' : 'zoCap', null), ok = s && s.d === d;
  return { d, n: ok && fin(+s.n) ? +s.n : 0, max: k === 'w' ? ZO.capW : aceNoCap(cfg) ? Infinity : aceCapOf(cfg), ...(ok && fin(+s.at) ? { at: +s.at } : {}) };
}
export function capTake(now = Date.now(), kind = 'm', cfg) {
  const k = kind === 'w' ? 'w' : 'm', c = capRead(now, cfg, k), n = c.n + 1;
  const v = { d: c.d, n, ...(fin(c.at) ? { at: c.at } : n >= c.max ? { at: now } : {}) };
  if (k === 'w') save('zoCapW', v); else save('zoCap', v);
  return n;
}
// 🔓 v228.x A안 2: ⚙ 다인 감사 끔이면 '확실' 이 생길 수 없음 → 점수가 기준 + 1 이상이면 그 후보도 한도 면제 (압도적 점수 · 다인 확실 대신)
export const ZO_OFF_M = 1;
export const zoSureOff = (cfg, total, need) => cfg?.inspectPanel === 'off' && fin(+total) && fin(+need) && +total >= +need + ZO_OFF_M;
// 한도가 찼으면 확실한 후보만: true = 승우에게 가도 됨
export const capOk = (c, sure) => !c || c.n < c.max || !!sure;

// 🔧 v192 다인 판정 이유 노트: 다인이 말한 감사(inspPre rec)를 최근 ALOG.keep 개 저장 (새것 먼저) → 다인을 누르면 보임
//  같은 회의·같은 코인(k)은 한 줄 (리스크 팀 뒤에 다시 말하면 덮어씀) · mark = 그 뒤 결과 (승우 한도로 멈춤 · 승우 매수/관망)
export const ALOG = { keep: 10, key: 'inspLog' };
export const auditLog = () => { try { const a = load(ALOG.key, []); return Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : []; } catch { return []; } };
export function auditPush(rec, now = Date.now()) {
  if (!rec?.m) return false;
  try { const a = auditLog().filter(x => !(rec.k && x.k === rec.k)); a.unshift({ ...rec, at: now }); save(ALOG.key, a.slice(0, ALOG.keep)); return true; } catch { return false; }
}
export function auditMark(k, patch) {
  try { const a = auditLog(), i = a.findIndex(x => x.k === k); if (i < 0) return false; a[i] = { ...a[i], ...patch }; save(ALOG.key, a); return true; } catch { return false; }
}
const ACE_KO = { BUY: '매수', HOLD: '관망' };
const kt = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(11, 16) : '');
const vv = x => String(x ?? '');
// 노트 (main 직원 노트 모양 { summary, sections: [{ h, items: [{ t, sub, body }] }] })
export function auditNote(list = auditLog()) {
  if (!list.length) return { summary: '아직 다인이 감사한 후보가 없어요. 회의에서 후보를 보면 여기에 판정 이유가 쌓여요 (최근 10개).', sections: [] };
  const vk = x => (x.v === 'B' ? '사기' : x.v === 'W' ? '🪝 대기' : '안 사기');
  const sections = list.map(x => {
    const sure = zoSure(x), act = x.act && x.act !== x.v ? ` → ${x.act === 'B' ? '사기' : x.act === 'W' ? '🪝 대기' : '안 사기'}` : '';
    const items = [
      { t: `판정: ${vk(x)}${act}${x.v === 'B' ? (sure ? ' · ✅ 확실' : ' · 확실 아님') : ''}`, sub: `사기 쪽 P ${x.P ?? 0} vs 안 사기 쪽 C ${x.C ?? 0} (확실 = 사기 · P ≥ ${ZO.sureP} · C ≤ ${ZO.sureC})`, body: x.fate ? `결과: ${x.fate}` : '' },
      { t: x.tmp ? `🧮 임시 규칙 (${x.z ? `정식 규칙 0개 · 문턱 위 기록 ${x.nA ?? 0}건` : `정식 규칙 전 · 문턱 위 기록 ${x.nA ?? 0}/${CAL.needN}건`} · 확실한 '안 사기'만 거름 · '확실' 없음)` : `🧮 정식 규칙${x.cv != null ? ` v${x.cv}` : ''}` },
      ...(x.by || []).map(y => ({ t: `${y.ico || ''} ${y.ko || y.id} (${y.side === 'pro' ? '사기 쪽' : '안 사기 쪽'}) ${y.f?.length ? `· 표 ${r2((+y.S || 0) * (+y.w || 0))}` : '· 말 안 함'}`,
        sub: y.f?.length ? `세기 ${y.S} × 무게 ${y.w}` : '걸린 규칙 없음',
        body: (y.f || []).map(f => `${f.t}${f.v != null && f.v !== '' ? ` (지금 ${vv(f.v)}${f.v2 != null ? ` · ${vv(f.v2)}` : ''})` : ''}`).join(' · ') })),
      ...(x.pro || x.con ? [{ t: '주장', body: [x.pro && `사기 쪽: ${x.pro}`, x.con && `안 사기 쪽: ${x.con}`].filter(Boolean).join(' / ') }] : []),
      ...(x.cap ? [{ t: '⏳ 승우 한도로 멈춤 (오늘 승우 결재 다 씀 · 다인 확실 아님)' }] : []),
      ...(x.ace ? [{ t: `👑 승우 ${ACE_KO[x.ace] || x.ace}${x.audit ? ' (🎲 표본 감사: 기록만 · 안 삼)' : ''}` }] : []),
    ];
    return { h: `${kt(x.at)} ${x.name || x.m} · ${vk(x)}${x.v === 'B' && sure ? ' ✅' : ''}${x.audit && !x.cap ? ' · 🎲' : ''}${x.tmp ? ' · 🧮 임시' : ''}${x.live ? ' · 실전' : x.zo ? '' : ' · 👻'}`, items };
  });
  const x0 = list[0];
  return { summary: `최근 감사 ${list.length}개 (새것 먼저) · 마지막: ${x0.name || x0.m} ${vk(x0)}${x0.fate ? ` · ${x0.fate}` : ''}`, sections };
}

// ⑤ 성안 타이밍 그림자 기록
export function timingPlanOf(j) {
  const m = ['now', 'pullback', 'breakout'].includes(j?.mode) ? j.mode : 'now';
  const pct = m === 'now' ? 0 : clamp(Math.abs(+j?.pct || 0), 0, ZO.pctMax), wait = m === 'now' ? 0 : clamp(Math.round(+j?.wait_min || 0), 1, ZO.waitMax);
  return { mode: m === 'now' || !(pct > 0) ? 'now' : m, pct: m === 'now' || !(pct > 0) ? 0 : r2(pct), wait: m === 'now' || !(pct > 0) ? 0 : wait };
}
export function logTiming(rec) {
  try { const a = load('zoTiming', []); a.push(rec); save('zoTiming', a.slice(-ZO.keep)); return true; } catch { return false; }
}
export const timingLog = () => { try { const a = load('zoTiming', []); return Array.isArray(a) ? a : []; } catch { return []; } };
// 채점 (순수): bars 1분봉 (normCandles) · e = { at, px, mode, pct, wait, sp, tp } · act = 실제 들어간 값 (없으면 px)
//  성안 방식: now → px · pullback → wait 분 안에 저가 ≤ px(1−pct) 면 그 값 · breakout → 고가 ≥ px(1+pct) 면 그 값 · 안 오면 안 삼 (0%)
//  둘 다 같은 출구 규칙 (simTrade · 손절 sp · 목표 tp · 비용 rt) → { a: 실제 %, s: 성안 %, f: 들어감 1/0, d: s − a }
const barMs = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export function scoreTiming(e, bars, rt = 0.2, act = null) {
  if (!e || !(e.px > 0) || !(e.sp > 0) || !(e.tp > 0)) return null;
  const xs = (bars || []).filter(b => barMs(b) + 60e3 > e.at).sort((a, b) => barMs(a) - barMs(b));
  if (xs.length < 30) return null;
  const p = { stopPct: e.sp, targetPct: e.tp, rtPct: rt }, entry = act > 0 ? act : e.px;
  const A = simTrade(xs, entry, e.at, p);
  // 1분봉이 최대 보유 끝까지 안 왔는데 잘렸으면 채점 안 함 (나중에 다시 · 거래 없는 분이 빠진 코인은 끝까지 왔으면 그대로)
  const short = (R, t0) => !!R?.cut && barMs(xs[xs.length - 1]) < t0 + (SCALP.maxMin - 1) * 60e3;
  if (!A || short(A, e.at)) return null;
  let s = null, f = 0;
  if (e.mode === 'now' || !(e.pct > 0)) { s = A.pct; f = 1; }
  else {
    const lvl = e.mode === 'pullback' ? e.px * (1 - e.pct / 100) : e.px * (1 + e.pct / 100);
    const i = xs.slice(0, e.wait).findIndex(b => (e.mode === 'pullback' ? b.low <= lvl : b.high >= lvl));
    if (i < 0) { s = 0; f = 0; } else { const S = simTrade(xs.slice(i), lvl, barMs(xs[i]), p); if (short(S, barMs(xs[i]))) return null; s = S ? S.pct : null; f = S ? 1 : 0; }
  }
  if (s == null) return null;
  return { a: r3(A.pct), s: r3(s), f, d: r3(s - A.pct) };
}
export function timingStats(log = timingLog()) {
  const sc = log.filter(e => e?.sc && fin(e.sc.d));
  const ds = sc.map(e => e.sc.d), byDay = new Map();
  for (const e of sc) { const d = kstDay(e.at); byDay.set(d, [...(byDay.get(d) || []), e.sc.d]); }
  const dm = [...byDay.values()].map(mean);
  let t = null;
  if (dm.length >= ZO.minDays) { const m = mean(dm), sd = Math.sqrt(dm.reduce((s, x) => s + (x - m) ** 2, 0) / (dm.length - 1)); t = sd > 1e-9 ? r2(clamp(m / (sd / Math.sqrt(dm.length)), -99, 99)) : null; }
  const modes = {}; for (const e of log) modes[e.mode || 'now'] = (modes[e.mode || 'now'] || 0) + 1;
  return { all: log.length, n: sc.length, pend: log.filter(e => !e?.sc && !e?.x).length, d: r3(mean(ds)), a: r3(mean(sc.map(e => e.sc.a))), s: r3(mean(sc.map(e => e.sc.s))), fill: sc.length ? Math.round(sc.filter(e => e.sc.f).length / sc.length * 100) : null, t, days: dm.length, modes };
}

// ── ⑥ 성적표 (순수 · 예측 기록) ─────────────────────────────────────────────
// 칸 하나: n · 평균(−2~+2.5% 자름) · 이긴 비율(xr > 0)
const cell = rs => ({ n: rs.length, mean: r3(mean(rs.map(r => r.w))), win: rs.length ? Math.round(rs.filter(r => r.y > 0).length / rs.length * 100) : null });
// 하루 묶음 t: 날짜마다 값 하나(fn) → 평균 / (표준편차/√날짜)
function dayT(rows, fn) {
  const by = new Map(); for (const r of rows) by.set(r.day, [...(by.get(r.day) || []), r]);
  const ds = [...by.values()].map(fn).filter(fin);
  if (ds.length < ZO.minDays) return { m: r3(mean(ds)), t: null, days: ds.length };
  const m = mean(ds), sd = Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (ds.length - 1));
  return { m: r3(m), t: sd > 1e-9 ? r2(clamp(m / (sd / Math.sqrt(ds.length)), -99, 99)) : null, days: ds.length };
}
export const zoSureT = c => !!c && c.t != null && c.days >= ZO.sureDays && Math.abs(c.t) >= (tCrit(ZO.sureP2, c.days - 1) ?? Infinity);
// 거르는 실력: 통과 평균 − 막은 평균 (날짜마다 두 쪽이 다 있는 날만)
const filt = (rows, pass) => ({ pass: cell(rows.filter(pass)), block: cell(rows.filter(r => !pass(r))), ...dayT(rows, rs => { const a = rs.filter(pass), b = rs.filter(r => !pass(r)); return a.length && b.length ? mean(a.map(r => r.w)) - mean(b.map(r => r.w)) : NaN; }) });

export function zoStats(list = []) {
  const team = new Map(), zen = [], deb = [], ace = new Map();
  for (const p of list || []) {
    if (!p || typeof p !== 'object') continue;
    const k = `${p.at}|${p.market}`;
    if (p.src === 'TEAM') team.set(k, p);
    else if (p.src === 'ZEN' && (p.verdict === 'BUY' || p.verdict === 'HOLD' || p.verdict === 'AVOID')) zen.push(p);
    else if (p.src === 'DEB' && p.zo) deb.push(p);
    else if (p.src === 'ACE') ace.set(k, p);
  }
  const row = (p, extra) => { const tm = team.get(`${p.at}|${p.market}`), t = Date.parse(p.at); if (!tm || tm.expired || !fin(tm.xr) || !fin(t)) return null; return { t, m: p.market, y: tm.xr, w: clamp(tm.xr, REPLAY.lo, REPLAY.hi), day: kstDay(t), tm, ...extra(tm) }; };
  const sortC = rs => clusterRows(rs.filter(Boolean).sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0)), REPLAY.clusterMin);
  // (a) 예전 짝: 도현 판정 + 다인 감사(점수판 줄 ip) + xr
  //  실전 다인이 토론 전에 거른 날(ip.pre · 🎲 표본 cf)은 뺌: 그날은 다인이 막은 후보 4개 중 1개만 도현까지 가서 칸이 치우침
  //  ⭐ 빠른 길 후보는 도현 판정이 없어 원래 없음
  const cutD = new Set();
  for (const tm of team.values()) if (tm?.ip && (tm.ip.pre || tm.ip.cf)) { const t = Date.parse(tm.at); if (fin(t)) cutD.add(kstDay(t)); }
  let pendA = 0;
  for (const p of zen) { const tm = team.get(`${p.at}|${p.market}`); if (tm?.ip?.v && !tm.ip.tmp && !tm.expired && tm.xr == null && !cutD.has(kstDay(Date.parse(p.at)))) pendA++; }
  const A0 = sortC(zen.map(p => row(p, tm => (tm.ip?.v && !tm.ip.tmp ? { z: p.verdict === 'BUY', d: tm.ip.v === 'B' } : null))).filter(r => r && r.z != null));
  const A = A0.filter(r => !cutD.has(r.day));
  const cells = { zPdP: cell(A.filter(r => r.z && r.d)), zPdB: cell(A.filter(r => r.z && !r.d)), zBdP: cell(A.filter(r => !r.z && r.d)), zBdB: cell(A.filter(r => !r.z && !r.d)) };
  // 바꾸면 얼마: 날짜마다 둘이 갈린 후보 평균 (도현 막음·다인 통과 = +xr · 도현 통과·다인 막음 = −xr) (승우 결재 전 기준 · 산다고 치면 xr · 안 사면 0)
  //  합이 아니라 평균: 하루 후보 수가 달라도 날짜마다 같은 무게
  const sw = dayT(A.filter(r => r.z !== r.d), rs => mean(rs.map(r => (r.d ? r.w : -r.w))) ?? NaN);
  const past = { n: A.length, cut: A0.length - A.length, cutDays: [...new Set(A0.filter(r => cutD.has(r.day)).map(r => r.day))].length, pend: pendA, zen: filt(A, r => r.z), dain: filt(A, r => r.d), cells, sw };
  // (b) 도현 빼기 뒤: DEB 줄 (zo) + xr
  let pendB = 0;
  for (const p of deb) { const tm = team.get(`${p.at}|${p.market}`); if (tm && !tm.expired && tm.xr == null) pendB++; }
  const B = sortC(deb.map(p => row(p, tm => ({ ia: p.ia ?? null, tp: !!tm.ip?.tmp, s: !!p.s, cap: !!p.cap, b: !!p.b || ace.get(`${p.at}|${p.market}`)?.verdict === 'BUY' }))));
  const known = B.filter(r => r.ia && !r.tp); // 🔧 v192.1 🧮 임시 규칙 판정은 따로 (정식 다인 성적에 안 섞음)
  const now = { all: deb.length, n: B.length, pend: pendB, pass: cell(known.filter(r => r.ia === 'B')), block: cell(known.filter(r => r.ia !== 'B')), sure: cell(known.filter(r => r.s)), nosee: cell(B.filter(r => !r.ia)), tmp: cell(B.filter(r => r.ia && r.tp)), cap: cell(B.filter(r => r.cap)), buy: cell(B.filter(r => r.b)), dain: filt(known, r => r.ia === 'B') };
  // 판정: 예전 짝 '바꾸면 얼마'가 확실할 때만
  const verdict = !zoSureT(sw) ? 'few' : sw.m > 0 ? 'dain' : sw.m < 0 ? 'zen' : 'few';
  return { past, now, verdict };
}
export const VERDICT_TXT = { few: '아직 자료 부족', dain: '다인이 잘 거름', zen: '옛 판정이 더 잘 걸렀음' };

// ── 카드 (기록 탭 · 읽기만 · 접기) ──────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const pc = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const cl = (nm, c) => `<div class="row"><span>${nm}</span><small>${c.n}번${c.n ? ` · 평균 <b class="${cls(c.mean)}">${pc(c.mean)}</b> · 이김 ${c.win ?? '—'}%` : ''}</small></div>`;
const tTxt = c => (c.t != null ? `t ${c.t} · ${c.days}일${zoSureT(c) ? ' · 확실' : ''}` : `${c.days}일 (t 는 ${ZO.minDays}일부터)`);
export function zoCard(list = preds(), cfg = {}, log = timingLog(), now = Date.now()) {
  const s = zoStats(list), on = cfg?.zenOff !== false, c = capRead(now, cfg), ts = timingStats(log);
  const chip = (t, k = '') => `<span class="chip${k ? ' ' + k : ''}">${esc(t)}</span>`;
  const head = `<div class="chips">${chip(on ? '🧑‍⚖️ 판정 단계 빼기 켬' : '⚙ 꺼짐 (예전: 옛 판정)', on ? 'live' : 'dim')}${chip(`판정: ${VERDICT_TXT[s.verdict]}`, s.verdict === 'zen' ? 'flatten' : s.verdict === 'dain' ? 'trade' : 'dim')}${chip(fin(c.max) ? `오늘 승우 ${c.n}/${c.max}` : `오늘 승우 ${c.n}번 · 한도 없음`, c.n >= c.max ? 'flatten' : '')}</div>`;
  const P = s.past, N = s.now;
  const past = `<details><summary>예전 짝 자료 (옛 판정·다인 둘 다 본 후보 ${P.n}개${P.pend ? ` · 채점 대기 ${P.pend}` : ''})</summary>`
    + (P.n ? cl('옛 판정 통과 (매수 판정)', P.zen.pass) + cl('옛 판정 막음 (관망·회피)', P.zen.block) + `<p class="note">옛 판정 거르는 실력 (통과 − 막음): ${tTxt(P.zen)}${P.zen.m != null ? ` · 하루 평균 ${pc(P.zen.m)}` : ''}</p>`
      + cl('다인 통과 (사기)', P.dain.pass) + cl('다인 막음 (안 사기·🪝 대기)', P.dain.block) + `<p class="note">다인 거르는 실력 (통과 − 막음): ${tTxt(P.dain)}${P.dain.m != null ? ` · 하루 평균 ${pc(P.dain.m)}` : ''}</p>`
      + `<h3>둘이 갈린 후보</h3>` + cl('옛 판정 막음 · 다인 통과', P.cells.zBdP) + cl('옛 판정 통과 · 다인 막음', P.cells.zPdB) + cl('둘 다 통과', P.cells.zPdP) + cl('둘 다 막음', P.cells.zBdB)
      + `<p class="note">다인으로 바꾸면 갈린 후보 하나에 (날짜마다 평균 · 옛 판정 막음·다인 통과 +결과 · 옛 판정 통과·다인 막음 −결과): ${P.sw.m != null ? `<b class="${cls(P.sw.m)}">${pc(P.sw.m)}</b> · ` : ''}${tTxt(P.sw)}</p>`
      : '<p class="empty">옛 판정과 다인 감사가 같이 있는 채점된 후보가 아직 없어요.</p>')
    + `<p class="note">뺀 것: ⭐ 빠른 길 후보 (옛 판정 없음)${P.cut ? ` · 실전 다인이 토론 전에 거른 날 ${P.cutDays}일의 ${P.cut}개 (그날은 다인이 막은 후보 4개 중 1개만 옛 판정까지 가서 치우침)` : ' · 실전 다인이 토론 전에 거른 날'}</p></details>`;
  const nw = `<details><summary>판정 단계 빼기 뒤 (다인이 본 후보 ${N.all}개 · 채점 ${N.n}${N.pend ? ` · 대기 ${N.pend}` : ''})</summary>`
    + (N.n ? cl('다인 통과', N.pass) + cl('다인 막음', N.block) + cl('다인 확실 (사기 ≥ 1 · 안 사기 ≤ 0.25)', N.sure) + cl('다인 🧮 임시 규칙으로 봄 (정식 규칙 전 · 따로 셈)', N.tmp) + cl('다인 못 봄', N.nosee) + cl('승우 한도로 안 봄', N.cap) + cl('실제 매수 결정', N.buy)
      + `<p class="note">다인 거르는 실력 (통과 − 막음): ${tTxt(N.dain)}</p>` : '<p class="empty">아직 채점된 후보가 없어요 (1시간 뒤 "규칙대로 팔았으면"으로 채점).</p>') + '</details>';
  const tm = `<details><summary>⏱ 옛 계획 타이밍 그림자 (${ts.all}번 · 채점 ${ts.n})</summary>`
    + (ts.n ? `<div class="row"><span>옛 계획 방식이었으면 − 실제</span><small><b class="${cls(ts.d)}">${pc(ts.d)}</b> (실제 ${pc(ts.a)} · 옛 계획 ${pc(ts.s)} · 들어감 ${ts.fill}%) · ${ts.t != null ? `t ${ts.t} · ${ts.days}일` : `${ts.days}일`}</small></div>` : '<p class="empty">승우가 산 후보가 생기면 옛 계획이 "지금 · 눌림 · 돌파" 계획을 그림자로 내요 (실제 주문은 그대로).</p>')
    + `<p class="note">계획 ${Object.entries(ts.modes).map(([k, v]) => `${{ now: '지금', pullback: '눌림', breakout: '돌파' }[k] || k} ${v}`).join(' · ') || '없음'}${ts.pend ? ` · 채점 대기 ${ts.pend}` : ''} · 같은 손절·목표 출구 규칙 · 비용 뺌</p></details>`;
  let calH = ''; try { calH = `<p class="note">🧮 ${autoText().map(esc).join(' · ')}</p>`; } catch { calH = ''; } // 🔧 v226.36 정식 규칙 상태 · 다음 자동 다시 맞추기
  return head + calH + past + nw + tm + `<p class="note">채점 = 점수판 "규칙대로 팔았으면"(비용 뺌 · −2~+2.5% 자름 · 같은 코인 60분 안 재회의는 첫 번만). t 는 하루(한국 시간)씩 묶어서. '확실'은 ${ZO.sureDays}일부터 날짜 수에 맞는 기준을 넘을 때만. 판정은 예전 짝 자료의 "바꾸면 얼마"로만 (승우 결재 전 기준 · 자동으로 안 바꿔요).</p>`;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) ─────────────────────────
export const methods = {
  // ⏱ 성안 타이밍 그림자 채점 (shadowScore 가 5분마다 · 1분봉 최대 2번)
  async zoScore(now = Date.now()) {
    const log = timingLog(), due = log.filter(e => !e.sc && !e.x && now - e.at >= ZO.scoreMin * 60e3).slice(0, 2);
    if (!due.length) return 0;
    let n = 0;
    const rt = (+this.cfg.feePct + +this.cfg.slippagePct) * 2 || 0.2;
    for (const e of due) {
      try {
        const bars = normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3))));
        const tr = (this.st?.positions || []).concat(load('journal', []) || []).find(t => t?.market === e.m && fin(+t.entry) && Math.abs((t.opened ? Date.parse(t.opened) : +t.openedAt) - e.at) <= 15 * 60e3);
        const sc = scoreTiming(e, bars, rt, tr ? +tr.entry : null);
        if (sc) { e.sc = { ...sc, ...(tr ? { real: 1 } : {}) }; n++; } else if (now - e.at > 8 * 3600e3) e.x = 1;
      } catch { if (now - e.at > 8 * 3600e3) e.x = 1; }
    }
    const all = timingLog(), byK = new Map(due.map(e => [`${e.at}|${e.m}`, e]));
    save('zoTiming', all.map(e => byK.get(`${e.at}|${e.m}`) || e));
    return n;
  },
  // 📣 예전 짝 자료가 "도현이 확실히 더 잘 걸렀음"이면 하루 한 번 알림 (자동으로 안 바꿈)
  zoNotice(now = Date.now()) {
    try {
      if (this.cfg?.zenOff === false || ZO_NOTICE_OFF) return null; // 📝 v229 도현 길이 없어져 '도현이 더 잘 걸렀음' 알림은 안 띄움 (기록 카드는 그대로)
      const d = kstDay(now); if (load('zoNote', null) === d) return null;
      save('zoNote', d);
      const s = zoStats(preds());
      if (s.verdict !== 'zen') return null;
      const t = `📣 🧑‍⚖️ 예전 기록으로는 옛 판정이 다인보다 확실히 더 잘 걸렀어요 (갈린 후보 하나에 ${pc(s.past.sw.m)} · t ${s.past.sw.t} · ${s.past.sw.days}일). ⚙ '판정 단계 빼기'를 끌지 대표님이 정하세요 (자동으로 안 바꿔요).`;
      this.ui?.say?.('INSP', t);
      return t;
    } catch { return null; }
  },
};
