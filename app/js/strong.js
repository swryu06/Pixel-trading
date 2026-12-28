// 💪 v228.91 혼자 강한 코인 찾기 + 🎯 유진 막힘 이유 (모두 코드 · AI 0원 · 새 요청 주소 없음)
//  왜: 대표님 — "하락장이어도 지금 이 순간 오르는 코인은 있어. 그런 걸 잘 찾아줘" · "회의 시작 분석 때 코인을 잘 봤으면" · "유진이 거래량이 아예 없어"
//  A 💪 혼자 강한 점수 (1분마다 · 엔진이 이미 받는 전체 시세 기록 polls 만 · 요청 0):
//    원화 코인마다 5·15·30·60분 수익 − 시장(전체 코인 가운데값과 BTC 의 평균) = 시장보다 더 오른 몫 e
//    확인: 5분 거래대금이 자기 평소(1시간 ÷ 12)보다 늘었나 · 1시간 거래대금 평균가(VWAP) 위 · 10분씩 저점이 높아짐 · 1분마다 BTC 보다 덜 빠짐(꾸준함) · 눌렸다 버팀
//    벌점 (은호가 손해로 증명한 추격): 막 터진 급등(5분 거래대금 3배↑ + 15분 오름의 대부분이 최근 5분) · 과열(15분 +2.5%↑ · 1시간 범위 꼭대기 + 5분 +1%) ·
//      1시간 평균가보다 +2.5%↑ 위 · 비트 따라 오름(올랐는데 시장보다 더 오른 몫이 거의 없음 → 점수 0.5 상한)
//    점수 1.5↑ · 15분·60분 둘 다 시장보다 강함 · 급등·과열 벌점 없음 · 버팀(눌림 버팀 또는 저점 높아짐+평균가 위+5분 +0.2% 이하) = '혼자 강한 코인'
//    (검사: 과열 = entry.js 추격 규칙(15분 +1%↑ · 1시간 범위 85%↑)도 · 15분 많이 앞선 뒤 5분 더 오름·5분 오르며 거래 늘어남은 가점 없음)
//  B 회의 AI 자리 (strongslot.sgAlt): 시장 몫(1시간 추세) 뺀 점수 + 혼자 강함 순서로 AI 자리 5개를 고르면? → 그림자로 그때 샀다면 채점 (🔭 관망 성적표와 같은 채점)
//    · 그림자 줄 = 새 순서엔 있는데 지금 순서엔 없는 코인 (a) + 회의 후보 밖 혼자 강한 코인 최대 2개 (i) · 비교 = 지금 순서가 AI 에 보낸 코인 (c)
//    · 증명: 그림자 30건↑ · 3일↑ · 평균 > 0 · t > 1.5 · 앞뒤 절반 + · 지금 순서 평균 이상 → ⚙ strongPick 자동이면 실전 (AI 자리 순서 · 후보에 2개 더함)
//    · 되돌림: 실전 뒤 새 순서 덕분에 AI 에 간 코인을 실제로 산 거래 20건↑ 평균 < 0 · t < −1 → 3일 예전 방식 → 다시 그림자 (새로 셈)
//  C 🎯 유진 막힘 이유: 유진 코인마다 1분에 한 번 '가장 멀리 간 단계에서 막힌 관문' + 가족 합의에서 빠진 것 전부 · 오늘·시간별 · 관문마다 시간당 1개 표본 → 30분 뒤 채점
//  D 유진 강한 코인 완화 연습: 시장 전체 관문(BTC 5분 약함)에만 막힌 신호인데 코인이 혼자 강하면 → 그림자 매수 (손절·목표·기대 관문 그대로 계산) → 채점 · 증명(B 와 같음 · 유진 실전 평균 이상)
//    → ⚙ deskStrong 자동이면 실전: 그 관문만 풂 (손절 거리·기대 관문·코인 증명·유의·보유 수·하루 횟수·쉼·BTC 15분 급락·시장 폭·서킷 브레이커는 그대로) · 되돌림 같음
//  보관: 7일 · 종류별 300줄 · 실전 줄 120줄 30일 · 막힘 셈 3일 · 서버가 계산해 폰엔 요약만 (stSlice sk · 1.6KB 안)
import { load, save } from './store.js';
import { warnBlock } from './market.js';
import { hbOutcome, hbBought, refPx } from './holdbook.js';
import { rtOf, tOf, kstDay } from './rsoft.js';
import { ubLive, ubRecord } from './unblock.js';
import { soLive, soTick, soSlim, soIn, soHtml, soLine } from './seatorg.js'; // 🛠 v228.106 AI 자리 코인 출신 (꼬리표 o · 표 · 💪 더하기·🚪 자리 3일 기록만) // 🚪 v228.97 회의 막힘 풀기 (강한 코인 후보 더하기 · 회의 번호 기록)
import { refOk } from './labrf.js'; // 🧮 v228.96 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)
import { SQ_SRC } from './seatq.js'; // 🪑 v228.x 바꾼 자리 꼬리표 q
import { SGP, SG_MEET_VIA, sgMode, sgState, sgPut, sgPhase, sgLive, sgLiveNow, sgMemoReset } from './strongslot.js';

export const SG = Object.freeze({ key: 'sgBook', gk: 'yjGate', days: 7, kCap: 300, lvCap: 120, lvDays: 30, dedupMin: 30, gradeMin: 65, maxAgeH: 16, perRun: 16, tickMs: 10 * 60e3, minHv: 5e7, top: 40, strongS: 1.5, show: 5, gDays: 3, gSampDay: 80, slimMax: 1600, memoMs: 15e3, injHs: 0.05, ageMs: 3 * 60e3, yjMin: 5, csCap: 500, waitMin: 8 });
export const RS_KO = Object.freeze({ ex: '시장보다 강함', vol: '거래 늘어남', vw: '평균가 위', hl: '저점 높아짐', st: '꾸준히 강함', pb: '눌림 버팀', sp: '막 터진 급등', hot: '과열', far: '1시간 평균보다 너무 위', sync: '비트 따라 오름', thin: '체결 없음' });
export const GATE_KO = Object.freeze({
  data: '시세·호가 없음', btc5: 'BTC 5분 약함', ae: '자리·눌림 없음', bc: '체결·호가 약함', de: '추세 없음', n2: '신호 2개 미만', st_rg: '🌦 장세 필터', st_tr: '🧭 1·4시간 내림', st_pump: '🎈 빗썸만 오름', st: '🎓 공부 필터', strict: '🎓 신호 더 필요',
  stop: '손절이 너무 멂', ev: '기대 < 비용', cool: '같은 코인 5분', proof: '이 코인 증명 전', deep: '깊은 거르기', lx: '완화 신호',
  cap: '보유 한도', day: '하루 횟수', rest: '쉬는 코인', warn: '유의 종목', held: '이미 보유', busy: '다른 매수 중', time: '매수 시간·모드 아님', brk: '서킷 브레이커', brd: '시장 폭 좁음', btc15: 'BTC 15분 급락', macro: '경제 일정', hour: '나쁜 시간', loss: '하루 한도', rgd: '📉 지는 장세', insp: '다인 감사', move: '값이 움직임', order: '주문 안 됨', etc: '기타', buy: '샀음',
});
export const GATE_MKT = new Set(['btc5', 'st_rg', 'brk', 'brd', 'btc15', 'macro', 'hour', 'rgd']); // 시장 전체 관문 (코인 탓 아님)
const RANK = { data: 0, conf: 1, stop: 2, ev: 3, lx: 3.5, cool: 4, proof: 5, deep: 6, try: 7, buy: 9 };
const fin = Number.isFinite;
const DAY = 86400e3;
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();
const STABLE = /^KRW-(USDT|USDC|USDS|USDE|USD1|USDP|DAI|TUSD|FDUSD|PYUSD|BUSD|RLUSD|USDD|GUSD|EURC)$/;

// ── A 💪 혼자 강한 점수 (순수) ─────────────────────────────────────────
// polls: [{ at, acc{m: 누적 거래대금}, px{m: 가격} }] (엔진 1분 시세 · 75분) → { at, n, mk{5,15,60}, btc{…}, by{m: item}, list(점수 순 top), strong[m] }
export function rsScan(polls, o = {}) {
  const h = Array.isArray(polls) ? polls.filter(p => p && fin(p.at) && p.px) : [];
  if (h.length < 6) return null;
  const last = h.at(-1), now = last.at, skip = typeof o.skip === 'function' ? o.skip : () => false, BTC = o.btc || 'KRW-BTC';
  const back = k => { for (let i = h.length - 1; i >= 0; i--) if (h[i].at <= now - k * 60e3 + 30e3) return h[i]; return null; };
  const P = { 5: back(5), 15: back(15), 30: back(30), 60: back(60) || (now - h[0].at >= 45 * 60e3 ? h[0] : null) };
  const w60 = h.filter(p => now - p.at <= 61 * 60e3), w5i = w60.findIndex(p => p.at > now - 5.5 * 60e3);
  const ret = (m, k) => { const a = +last.px[m], b = +P[k]?.px?.[m]; return a > 0 && b > 0 ? (a / b - 1) * 100 : null; };
  // 거래 규모 (1시간 · 5분 거래대금): 누적값 차이 (0 으로 돌아가면 새 값)
  const dAcc = (m, i) => { const x = w60[i].acc?.[m], y = w60[i - 1].acc?.[m]; return x == null || y == null ? 0 : x >= y ? x - y : x; };
  const uni = [];
  for (const m of Object.keys(last.px)) {
    if (!/^KRW-/.test(m) || STABLE.test(m) || skip(m)) continue;
    let v1 = 0, v5 = 0, pv = 0, vv = 0, lo = Infinity, hi = -Infinity, sum = 0, cnt = 0;
    for (let i = 0; i < w60.length; i++) {
      const p = +w60[i].px?.[m]; if (!(p > 0)) continue;
      lo = Math.min(lo, p); hi = Math.max(hi, p); sum += p; cnt++;
      if (i > 0) { const d = dAcc(m, i); v1 += d; if (w5i >= 0 && i >= Math.max(1, w5i)) v5 += d; pv += p * d; vv += d; }
    }
    const span = (w60.at(-1).at - w60[0].at) / 60e3, hv = span > 0 ? v1 * Math.max(1, 60 / span) : 0;
    if (m !== BTC && !(hv >= (o.minHv ?? SG.minHv))) continue;
    uni.push({ m, hv, v5, vw: vv > 0 ? pv / vv : null, lo, hi, avg: cnt ? sum / cnt : null, r5: ret(m, 5), r15: ret(m, 15), r30: ret(m, 30), r60: ret(m, 60) });
  }
  const isB = x => x.m === BTC, alt = uni.filter(x => !isB(x)), bx = uni.find(isB) || { r5: ret(BTC, 5), r15: ret(BTC, 15), r30: ret(BTC, 30), r60: ret(BTC, 60) };
  const mk = {}, bt = {};
  for (const k of [5, 15, 30, 60]) { const md0 = med(alt.map(x => x[`r${k}`]).filter(fin)), b = bx[`r${k}`]; bt[k] = r2(b); mk[k] = fin(md0) && fin(b) ? (md0 + b) / 2 : fin(md0) ? md0 : fin(b) ? b : null; }
  // 꾸준함: 최근 10번 1분 걸음 중 코인 걸음 ≥ BTC 걸음 비율
  const tail = h.slice(-11), bStep = []; for (let i = 1; i < tail.length; i++) { const a = +tail[i].px?.[BTC], b = +tail[i - 1].px?.[BTC]; bStep.push(a > 0 && b > 0 ? a / b - 1 : 0); }
  const lowOf = (m, a, b) => { let lo = Infinity; for (const p of h) if (p.at > now - a * 60e3 && p.at <= now - b * 60e3) { const x = +p.px?.[m]; if (x > 0) lo = Math.min(lo, x); } return lo; };
  const by = {};
  for (const x of alt) {
    const ex = k => (fin(x[`r${k}`]) && fin(mk[k]) ? x[`r${k}`] - mk[k] : null);
    const e5 = ex(5), e15 = ex(15), e30 = ex(30), e60 = ex(60);
    if (!fin(e15)) continue;
    const px = +last.px[x.m], vx = x.hv > 0 ? x.v5 / (x.hv / 12) : null;
    const above = fin(x.vw) && px > x.vw, far = fin(x.avg) && x.avg > 0 ? (px / x.avg - 1) * 100 : null, pos = x.hi > x.lo ? (px - x.lo) / (x.hi - x.lo) * 100 : 50;
    const l1 = lowOf(x.m, 30, 20), l2 = lowOf(x.m, 20, 10), l3 = lowOf(x.m, 10, -1), hl = fin(l1) && fin(l2) && fin(l3) && l3 > l2 && l2 >= l1;
    let up = 0, nn = 0; for (let i = 1; i < tail.length; i++) { const a = +tail[i].px?.[x.m], b = +tail[i - 1].px?.[x.m]; if (a > 0 && b > 0) { nn++; if (a / b - 1 >= bStep[i - 1] - 1e-12) up++; } }
    const steady = nn >= 6 && up / nn >= 0.6;
    const tg = [];
    // 🔧 v228.91 검사: 15분에 이미 많이 앞섰으면 5분 더 오름(e5 > 0 · r5 ≥ 0.3)은 점수 안 줌 (막 뛰는 코인 = 은호가 증명한 추격)
    const pump = e15 >= 0.8 && ((fin(e5) && e5 > 0) || (fin(x.r5) && x.r5 >= 0.3));
    let s = 0.9 * cl(e15 / 0.8, -1.5, 1.5) + (fin(e60) ? 0.7 * cl(e60 / 1.5, -1, 1.5) : 0) + (fin(e5) ? 0.3 * cl(e5 / 0.4, -0.5, pump ? 0 : 0.5) : 0) + (fin(e30) ? 0.3 * cl(e30 / 1, -0.5, 0.8) : 0);
    if (e15 > 0.3 && (!fin(e60) || e60 > 0)) tg.push('ex');
    if (fin(vx) && vx >= 1.3 && vx <= 4 && !(fin(x.r5) && x.r5 > 0.3)) { s += 0.3; tg.push('vol'); } // 🔧 검사: 5분에 오르는 중 거래 늘어남은 가점 없음 (터지는 중)
    if (above) { s += 0.3; tg.push('vw'); }
    if (hl) { s += 0.4; tg.push('hl'); }
    if (steady) { s += 0.3; tg.push('st'); }
    if (fin(e60) && e60 >= 1 && fin(x.r5) && x.r5 <= 0 && x.r5 >= -0.8 && above && hl) { s += 0.3; tg.push('pb'); }
    const spike = fin(vx) && vx >= 3 && fin(x.r5) && x.r5 >= 0.6 && (!fin(x.r15) || x.r5 >= 0.6 * x.r15);
    const hot = (fin(x.r15) && x.r15 >= 2.5) || (pos >= 95 && fin(x.r5) && x.r5 >= 1) || (fin(x.r15) && x.r15 >= 1 && pos >= 85); // 🔧 검사: entry.js 추격 규칙과 같게 (15분 +1%↑ · 1시간 범위 85%↑)
    if (spike) { s -= 1.2; tg.push('sp'); }
    if (hot) { s -= 1; tg.push('hot'); }
    if (fin(far) && far >= 2.5) { s -= 0.7; tg.push('far'); }
    if (fin(x.r15) && x.r15 > 0.5 && e15 < 0.3) { s = Math.min(s, 0.5); tg.push('sync'); }
    if (!(x.v5 > 0)) { s -= 0.5; tg.push('thin'); }
    const held = tg.includes('pb') || (hl && above && fin(x.r5) && x.r5 <= 0.2); // 🔧 검사: '강함' = 버팀 (눌림 버팀 · 또는 저점 높아짐 + 평균가 위 + 5분 +0.2% 이하) · 아직 뛰는 중은 아님
    const strong = s >= SG.strongS && e15 > 0 && (!fin(e60) || e60 > 0) && !spike && !hot && x.v5 > 0 && held;
    by[x.m] = { m: x.m, s: r2(s), e5: r2(e5), e15: r2(e15), e60: r2(e60), r15: r2(x.r15), vx: r1(vx), px, tg, ...(strong ? { ok: 1 } : {}) };
  }
  const all = Object.values(by).sort((a, b) => (b.ok || 0) - (a.ok || 0) || b.s - a.s);
  return { at: now, n: all.length, mk: { 5: r2(mk[5]), 15: r2(mk[15]), 60: r2(mk[60]) }, btc: bt, by, list: all.slice(0, SG.top), strong: all.filter(x => x.ok).map(x => x.m) };
}
// 🚪 v228.97 회의 막힘 풀기 실전인가 (훑기마다 · 10초 기억)
let ubMemo = null;
const ubOnNow = (cfg, now = Date.now()) => { if (ubMemo && ubMemo.cfg === cfg && now - ubMemo.at <= 10e3 && now >= ubMemo.at) return ubMemo.v; let v = false; try { v = ubLive(cfg || {}, now); } catch { v = false; } ubMemo = { at: now, cfg, v }; return v; };
// 회의 후보에 붙일 작은 값
export const rsSlim = x => (x ? { s: x.s, e5: x.e5, e15: x.e15, e60: x.e60, tg: x.tg.slice(0, 4), ...(x.ok ? { ok: 1 } : {}), ...(x.tg.includes('far') ? { far: 1 } : {}) } : null); // 🚪 v228.97 far: 1시간 평균보다 너무 위 (태그가 4개 넘어 잘려도 회의 막힘 풀기가 빼게)
export const rsTags = x => (x?.tg || []).map(t => RS_KO[t] || t);

// ── 기록 (그림자 · 비교 · 실전 · 유진 막힘 표본) ─────────────────────────
// 줄 { m, at, px, rt, k: 'c'(지금 AI) | 'a'(새 순서만) | 'i'(후보 밖 강한 코인) | 'y'(유진 강한 코인) | 'g'(유진 막힘 표본), s(그림자), lv(실전 영향), hs, sp, tp, c[관문], g[30,60,최고], gx, b, x }
export const sgRows = () => { try { const s = load(SG.key, null); return Array.isArray(s?.rows) ? s.rows.filter(r => r && typeof r === 'object' && typeof r.m === 'string' && fin(r.at)) : []; } catch { return []; } };
export function sgPrune(rows, now = Date.now()) {
  const ok = rows.filter(r => r.at <= now + 60e3 && now - r.at <= (r.lv ? SG.lvDays : SG.days) * DAY).sort((a, b) => a.at - b.at);
  const lv = ok.filter(r => r.lv).slice(-SG.lvCap), grp = r => (r.k === 'i' ? 'a' : r.k);
  const by = {}; for (const r of ok) if (!r.lv) (by[grp(r)] ||= []).push(r);
  return [...lv, ...Object.values(by).flatMap(a => a.slice(-SG.kCap))].sort((a, b) => a.at - b.at);
}
let slim = null;
export const sgSlimReset = () => { slim = null; };
const sgSave = (rows, now) => { save(SG.key, { v: 1, rows: sgPrune(rows, now) }); slim = null; };
// 30분 안 같은 코인 · 같은 묶음(그림자 a·i · 나머지 종류별)은 한 줄 · 실전 표시는 합침
export function sgMerge(rows, add) {
  const out = [...rows]; let n = 0;
  const grp = r => (r.k === 'i' ? 'a' : r.k === 'o' ? `o${r.o || ''}` : r.k); // 🛠 v228.106 그림자 출신 줄(o)은 출신별로 따로 (j·u 가 서로 지우지 않게)
  for (const x of add) {
    const i = out.findIndex(y => y.m === x.m && grp(y) === grp(x) && !y.g && !y.gx && Math.abs(x.at - y.at) < SG.dedupMin * 60e3 && (x.k !== 'g' || (y.c?.[0] === x.c?.[0])));
    if (i < 0) { out.push(x); n++; continue; }
    if (x.lv && !out[i].lv) { out[i] = { ...out[i], lv: 1 }; n++; }
  }
  return { rows: out, n };
}
// 회의 한 번 → 줄 (순수): snap.sgM = { old, alt, live } (agents 가 AI 자리 고를 때 남김) · rs = 이번 1분 혼자 강함
const halfSp = pick => { const v = +pick?.book?.spreadPct; return fin(v) && v > 0 ? v / 2 : 0; };
export function sgMeetRows(res, snap, rs, cfg = {}, now = Date.now(), held = [], so = {}) {
  const M = snap?.sgM; if (!M || !Array.isArray(M.old) || !Array.isArray(M.alt)) return [];
  const picks = snap?.picks || [], board = Array.isArray(res?.board) ? res.board : [], rt = r3(rtOf(cfg)), out = [];
  const one = (m, k, extra = {}) => {
    const pick = picks.find(p => p.market === m) || null, b = board.find(x => x.market === m) || null;
    const px = refPx(pick, b); if (!px) return;
    const sp = +(b?.plan?.sp ?? pick?.sim?.stopPct), tp = +(b?.plan?.tp ?? pick?.sim?.targetPct), hs = halfSp(pick);
    out.push({ m, at: now, px, rt, k, ...(hs > 0 ? { hs: r3(hs) } : {}), ...(fin(sp) && sp > 0 ? { sp: r3(sp) } : {}), ...(fin(tp) && tp > 0 ? { tp: r3(tp) } : {}), ...extra });
  };
  const live = !!M.live, cur = live ? M.alt : M.old;
  const inj = m => !!picks.find(p => p.market === m)?.sgInj; // 실전에서 혼자 강해서 더한 후보 (예전 순서에도 들어가도 실전 영향)
  const O = M.o && typeof M.o === 'object' ? M.o : null, oOf = m => (O ? { o: ['n', 'j', 'u', 'b', 'y', 's'].includes(O[m]) ? O[m] : 'n' } : {}); // 🛠 v228.106 자리 출신 (새 회의만 · 예전 줄은 없음) · 🪑 v228.x 's' ⏳ 시완 장면
  const Q = M.q && typeof M.q === 'object' ? M.q : null, qOf = m => (Q && SQ_SRC.includes(Q[m]) ? { q: Q[m] } : {}); // 🪑 v228.x 보통 자리를 바꾼 자리 (출처 · 🪑 자동 끔·카드가 셈)
  for (const m of cur) one(m, 'c', { ...(live && O?.[m] !== 'y' && !Q?.[m] && (!M.old.includes(m) || inj(m)) ? { lv: 1 } : {}), ...oOf(m), ...qOf(m) }); // 👔 v228.x o 'y' 🎯 유진 신호 자리 (💪 되돌림 lv 에는 안 셈 · 기준 평균에서 뺌)
  for (const m of (Array.isArray(M.sh?.u) ? M.sh.u : []).filter(m => typeof m === 'string' && !cur.includes(m)).slice(0, 3)) one(m, 'o', { s: 1, o: 'u' }); // 🛠 🚪 자리 기록만: 받았을 자리 그림자
  if (!live) {
    for (const m of M.alt) if (!M.old.includes(m)) one(m, 'a', { s: 1 });
    const have = new Set([...picks.map(p => p.market), ...held]);
    for (const m of (rs?.strong || []).filter(m => !have.has(m)).slice(0, SGP.inject)) { const x = rs.by[m]; if (x?.px > 0) { out.push({ m, at: now, px: +(x.px * (1 + SG.injHs / 100)).toPrecision(8), rt, k: 'i', s: 1, hs: SG.injHs }); if (so.jSh) out.push({ m, at: now, px: +(x.px * (1 + SG.injHs / 100)).toPrecision(8), rt, k: 'o', s: 1, o: 'j', hs: SG.injHs }); } } // 🛠 v228.106 💪 더하기 기록만(3일): 더했을 코인 그림자 (출신 표·다시 켤 때 셈)
  }
  return out;
}

// ── 채점 (🔭 관문 성적표와 같은 방법 · 10분마다 · 65분 뒤 · 16시간 안 · 한 번에 코인 16개) ─────
const MEETV = new Set(SG_MEET_VIA); // 🔧 검사: 회의 길로 산 거래만 (유진·코드 길 거래는 AI 자리 되돌림에 안 셈)
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
let busy = null;
export const sgBusy = () => !!busy;
export function sgGrade(api, cfg = {}, now = Date.now(), o = {}) {
  if (busy) return busy;
  busy = sgGrade0(api, cfg, now, o).finally(() => { busy = null; });
  return busy;
}
async function sgGrade0(api, cfg, now, o) {
  const rows = [...sgRows(), ...(o.pend || [])], trades = o.trades || [], pos = o.positions || [];
  let n = (o.pend || []).length;
  for (const r of rows) {
    if (r.k !== 'c' || (r.b && fin(r.x)) || now - r.at < 2 * 60e3) continue;
    const B = hbBought(r, trades, pos, { via: MEETV }); if (B && (!r.b || (B.x != null && r.x !== B.x))) { Object.assign(r, B); n++; }
  }
  const byM = {};
  for (const r of rows.filter(r => !r.g && !r.gx && now - r.at >= SG.gradeMin * 60e3)) { if (now - r.at > SG.maxAgeH * 3600e3) { r.gx = 1; n++; continue; } (byM[r.m] ||= []).push(r); }
  for (const [m, list] of Object.entries(byM).slice(0, SG.perRun)) {
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).filter(k => fin(k.t) && k.close > 0).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) { const g = hbOutcome(r, cs.filter(k => k.t >= r.at && k.t < r.at + 60 * 60e3)); if (g) { r.g = g; n++; } }
  }
  if (n) { const cur = sgRows(), keep = new Map(rows.map(r => [`${r.m}|${r.at}|${r.k}`, r])), seen = new Set(cur.map(r => `${r.m}|${r.at}|${r.k}`)); sgSave([...cur.map(r => keep.get(`${r.m}|${r.at}|${r.k}`) || r), ...rows.filter(r => !seen.has(`${r.m}|${r.at}|${r.k}`))], now); }
  return n;
}

// ── 증명 · 되돌림 (순수) ─────────────────────────────────────────────
function proofOf(xs, base) {
  xs = xs.filter(r => fin(r.g?.[1])).sort((a, b) => a.at - b.at);
  const v = xs.map(r => r.g[1]), n = v.length, h = Math.floor(n / 2), days = new Set(xs.map(r => kstDay(r.at))).size;
  const m = mean(v), t = tOf(v), h1 = h ? mean(v.slice(0, h)) : null, h2 = n - h ? mean(v.slice(h)) : null;
  const b = fin(base) ? base : 0, vs = fin(m) && m >= b;
  const pass = n >= SGP.minN && days >= SGP.minDays && m > 0 && t > SGP.t && h1 > 0 && h2 > 0 && vs;
  return { n, days, m: r3(m), t, h1: r3(h1), h2: r3(h2), base: r3(fin(base) ? base : null), vs, pass };
}
// B: 그림자(a·i) vs 지금 순서가 AI 에 보낸 코인(c · 실전 영향 아님) 평균 (없으면 0)
export const sgBase = (rows, since = 0) => { const v = rows.filter(r => r.k === 'c' && !r.lv && r.o !== 'y' /* 👔 v228.x 유진 신호 자리는 기준에서 뺌 */ && r.at >= since && fin(r.g?.[1])).map(r => r.g[1]); return v.length ? r3(mean(v)) : null; };
export const sgProofB = (rows, since = 0, base = sgBase(rows, since)) => proofOf(rows.filter(r => (r.k === 'a' || r.k === 'i') && r.s && r.at >= since), base);
export function sgRevertB(rows, since = 0) {
  const v = rows.filter(r => r.k === 'c' && r.lv && r.b && fin(r.x) && r.at >= since).sort((a, b) => a.at - b.at).map(r => r.x);
  const n = v.length, m = mean(v), t = tOf(v); return { n, m: r3(m), t, bad: n >= SGP.revN && m < 0 && t < SGP.revT };
}
// D: 그림자(y) vs 유진 실제 거래 평균 (7일 · 같은 모드 · 없으면 0)
export function deskAvg(trades = [], mode = 'dry', now = Date.now()) {
  const mm = mode === 'live' ? 'live' : 'dry', v = trades.filter(t => t && !t.gone && t.via === 'desk' && (t.mode || 'dry') === mm && fin(+t.pct) && now - Date.parse(t.at) <= SG.days * DAY).map(t => +t.pct);
  return { n: v.length, m: v.length ? r3(mean(v)) : null };
}
export const sgProofD = (rows, since = 0, base = null) => proofOf(rows.filter(r => r.k === 'y' && r.s && r.at >= since), base);
export function sgRevertD(trades = [], since = 0) {
  const v = trades.filter(t => t && !t.gone && t.ai?.sgF && fin(+t.pct) && Date.parse(t.at) >= since).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map(t => +t.pct);
  const n = v.length, m = mean(v), t = tOf(v); return { n, m: r3(m), t, bad: n >= SGP.revN && m < 0 && t < SGP.revT };
}
const NAME = { pick: '💪 혼자 강한 코인 AI 자리', desk: '💪 유진 강한 코인 완화' };
// 한 걸음 (채점 뒤): 쉼 끝 → 그림자(새로 셈) · 그림자 증명 → 실전 · 실전 나쁨 → 3일 쉼 → { say }
export function sgStep(w, cfg, rows, trades = [], now = Date.now()) {
  const st = sgState(w), mode = sgMode(cfg, w);
  if (!st.since) { st.since = now; sgPut(w, st); }
  if (st.ph === 'rest' && fin(st.until) && now >= st.until) { sgPut(w, { ph: 'shadow', since: st.until }); return { ph: 'shadow', say: `${NAME[w]}: 3일 쉼 끝 → 다시 연습 (새로 셈)` }; }
  if (mode !== 'auto') return null;
  const ph = sgPhase(now, st);
  if (ph === 'shadow') {
    const P = w === 'pick' ? sgProofB(rows, st.since || 0) : sgProofD(rows, st.since || 0, deskAvg(trades, cfg.mode, now).m);
    if (!P.pass) return null;
    if (!refOk(`sg:${w}`, () => ({ h: [P.h1, P.h2], rows: rows.filter(r => (w === 'pick' ? r.k === 'a' || r.k === 'i' : r.k === 'y') && r.s && r.at >= (st.since || 0) && fin(r.g?.[1])).map(r => ({ m: r.m, at: r.at, v: r.g[1] })) }), { ko: NAME[w], now })) return null; // 🧮 v228.96 심판 보류 → 그림자 그대로
    sgPut(w, { ph: 'live', since: st.since, liveAt: now, proof: { n: P.n, d: P.days, m: P.m, t: P.t } });
    return { ph: 'live', say: `${NAME[w]} 증명 (${P.n}건 · ${P.days}일 · 평균 +${P.m}% · t ${P.t}) → 실전` };
  }
  if (ph === 'live') {
    const R = w === 'pick' ? sgRevertB(rows, st.liveAt || 0) : sgRevertD(trades, st.liveAt || 0);
    if (!R.bad) return null;
    sgPut(w, { ph: 'rest', since: st.since, until: now + SGP.offDays * DAY, rev: { n: R.n, m: R.m, t: R.t, at: now } });
    return { ph: 'rest', say: `${NAME[w]}로 산 거래 ${R.n}건 평균 ${R.m}% (t ${R.t}) → ${SGP.offDays}일 예전 방식` };
  }
  return null;
}

// ── C 🎯 유진 막힘 이유 (순수 부분) ─────────────────────────────────────
// deskConf 실패 → 빠진 관문 전부 (deskConf 순서: F → A·E → B·C·G → D·E → 2개)
export function confFails(f = {}, why = '', o = {}) {
  const a = [];
  if (!f.F) a.push('btc5');
  if (!(f.A || f.E)) a.push(o.rg ? 'st_rg' : 'ae');
  if (!(f.B || f.C || f.G)) a.push('bc');
  if (!(f.D || f.E)) a.push('de');
  const n = ['A', 'B', 'C', 'D', 'E', 'G'].filter(k => f[k]).length;
  if (n < 2) a.push('n2');
  const w = String(why || '');
  if (/🧭|1시간·4시간/.test(w)) a.push('st_tr'); else if (/🎈|빗썸만/.test(w)) a.push('st_pump'); else if (/반무게/.test(w)) a.push('strict'); else if (/^🎓|^🌦/.test(w)) a.push('st');
  return [...new Set(a)];
}
// 매수 길 거절 글 → 관문
export function tryGate(no = '') {
  const w = String(no);
  if (!w) return 'buy';
  if (/서킷/.test(w)) return 'brk';
  if (/시장 폭|breadth|넓이/.test(w)) return 'brd';
  if (/BTC.*15분|15분.*급락/.test(w)) return 'btc15';
  if (/📅|경제 일정|FOMC|CPI/.test(w)) return 'macro';
  if (/🕒|시간대/.test(w)) return 'hour';
  if (/📉|지는 상황|장세/.test(w)) return 'rgd';
  if (/다인 감사|🔍/.test(w)) return 'insp';
  if (/값이 움직임|호가 모름/.test(w)) return 'move';
  if (/유의/.test(w)) return 'warn';
  if (/이미 보유/.test(w)) return 'held';
  if (/😴|쉼/.test(w)) return 'rest';
  if (/이 코인 뺌|증명/.test(w)) return 'proof';
  if (/번을 다 씀|하루|오늘/.test(w)) return /손실/.test(w) ? 'loss' : 'day';
  if (/보유|자리|개까지|한도/.test(w)) return /손실/.test(w) ? 'loss' : 'cap';
  if (/매수 중|사는 중|대기 중|회의/.test(w)) return 'busy';
  if (/멈춤|매매 시간|자동 매수|모드|그림자만|꺼짐/.test(w)) return 'time';
  if (/주문|안 사짐|계획/.test(w)) return 'order';
  return 'etc';
}
// 1분 칸에 표시 (가장 멀리 간 단계가 남음) · cur = { m: [{ min, r, c, a, px }] }
export function ygMark(cur, m, now, stage, code, all = null, px = null) {
  const min = Math.floor(now / 60e3), r = RANK[stage] ?? 0, L = (cur[m] ||= []);
  let e = L.find(x => x.min === min);
  if (!e) { e = { min, r: -1, c: '', a: [], px: null }; L.push(e); if (L.length > 3) { const i = L.findIndex(x => !(x.w > 0)); L.splice(i < 0 ? 0 : i, 1); } } // 결과 기다리는 칸은 안 버림
  if (r >= e.r) { e.r = r; e.c = code; if (px > 0) e.px = px; }
  if (Array.isArray(all) && all.length) e.a = [...new Set([...e.a, ...all])].slice(0, 8);
  else if (code && !e.a.includes(code)) e.a = [...e.a, code].slice(0, 8);
  return e;
}
// 2분 넘게 지난 칸을 셈에 넣음 (주문 결과가 늦게 와도 같은 칸) → 표본 줄 [{ m, at, px, c }]
export function ygFlush(state, cur, now, o = {}) {
  const lim = Math.floor(now / 60e3) - 2, samp = [];
  const days = (state.days ||= {});
  for (const [m, L] of Object.entries(cur)) {
    const keep = [];
    for (const e of L) {
      if (e.min > lim || (e.w > 0 && e.min > lim - SG.waitMin)) { keep.push(e); continue; } // 매수 길 결과 기다리는 칸은 8분까지 둠 (늦게 와도 같은 칸 · 두 번 안 셈)
      if (!e.c) continue;
      const at = e.min * 60e3, d = (days[kstDay(at)] ||= { n: 0, buy: 0, nc: 0, cs: [], f: {}, a: {}, h: {}, smN: 0, smH: {} }), hh = String(kstHour(at));
      d.n++; if (!d.cs.includes(m)) { d.nc = (d.nc ?? d.cs.length) + 1; if (d.cs.length < SG.csCap) d.cs.push(m); } // 🔧 검사: 본 코인 수는 따로 셈 (목록은 원화 코인 수만큼까지)
      if (e.c === 'buy') d.buy++;
      d.f[e.c] = (d.f[e.c] || 0) + 1;
      for (const c of e.a) d.a[c] = (d.a[c] || 0) + 1;
      const H = (d.h[hh] ||= {}); H[e.c] = (H[e.c] || 0) + 1;
      const sk = `${hh}|${e.c}`;
      if (e.c !== 'buy' && e.px > 0 && !d.smH[sk] && d.smN < SG.gSampDay) { d.smH[sk] = 1; d.smN++; samp.push({ m, at, px: e.px, c: e.c }); }
    }
    if (keep.length) cur[m] = keep; else delete cur[m];
  }
  for (const k of Object.keys(days).sort().slice(0, -(o.keep || SG.gDays))) delete days[k];
  return samp;
}
export const ygState = () => { try { const s = load(SG.gk, null); return s && typeof s === 'object' && s.days && typeof s.days === 'object' ? s : { v: 1, days: {} }; } catch { return { v: 1, days: {} }; } };
// 오늘 요약: 본 코인 · 산 것 · 관문별 [코드, 처음 막음, 빠진 것 전부, 30분 뒤 평균, 채점 수] · 시장 전체 관문 몫 %
export function ygSum(state = ygState(), rows = sgRows(), now = Date.now()) {
  const d = state.days?.[kstDay(now)];
  if (!d) return { seen: 0, buy: 0, n: 0, g: [], mk: null };
  const g30 = {}; for (const r of rows) if (r.k === 'g' && kstDay(r.at) === kstDay(now) && fin(r.g?.[0])) (g30[r.c?.[0]] ||= []).push(r.g[0]);
  const g = Object.entries(d.f).filter(([c]) => c !== 'buy').sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, n]) => [c, n, d.a?.[c] || n, r3(mean(g30[c] || [])), (g30[c] || []).length]);
  const blk = Object.entries(d.f).filter(([c]) => c !== 'buy').reduce((s, [, n]) => s + n, 0), mkN = Object.entries(d.f).filter(([c]) => GATE_MKT.has(c)).reduce((s, [, n]) => s + n, 0);
  return { seen: d.nc ?? d.cs.length, buy: d.buy || 0, n: d.n, g, mk: blk ? Math.round(mkN / blk * 100) : null };
}

// ── 요약 (서버 계산 → 폰) ────────────────────────────────────────────
export function sgSum(eng, cfg = {}, now = Date.now(), o = {}) {
  const rows = o.rows || sgRows(), trades = o.trades || [];
  const rs = eng?.skRs && now - eng.skRs.at <= 10 * 60e3 ? eng.skRs : null;
  const top = rs ? rs.list.filter(x => x.s > 0).slice(0, SG.show).map(x => [x.m.slice(4), x.s, x.e15, x.e60, x.tg.slice(0, 3), x.ok ? 1 : 0]) : [];
  const ph = (w, P, R) => { const st = sgState(w), p = sgPhase(now, st); return { md: sgMode(cfg, w), ph: p, n: P.n, d: P.days, m: P.m, t: P.t, h1: P.h1, h2: P.h2, b: P.base, vs: P.vs ? 1 : 0, ln: R.n, lm: R.m, lt: R.t, ...(fin(st.until) && p === 'rest' ? { u: st.until } : {}) }; };
  const sB = sgState('pick'), sD = sgState('desk');
  const B = ph('pick', sgProofB(rows, sB.since || 0), sgRevertB(rows, sB.liveAt || 0));
  const D = ph('desk', sgProofD(rows, sD.since || 0, deskAvg(trades, cfg.mode, now).m), sgRevertD(trades, sD.liveAt || 0));
  const wait = rows.filter(r => r.s && !r.g && !r.gx && now - r.at <= SG.maxAgeH * 3600e3).length;
  let O; try { O = soSlim(cfg, now, rows); } catch { O = undefined; } // 🛠 v228.106 AI 자리 출신 표
  return { at: rs?.at || null, nAll: rs?.n || 0, mk15: rs?.mk?.[15] ?? null, top, B, D, C: ygSum(o.yg || ygState(), rows, now), w: wait, ...(O ? { O } : {}) };
}
export function sgSlim(eng, cfg = {}, now = Date.now(), o = {}) {
  const key = `${sgMode(cfg, 'pick')}|${sgMode(cfg, 'desk')}|${cfg?.mode || ''}|${eng?.skRs?.at || 0}`;
  if (!o.force && slim && slim.key === key && now - slim.at < SG.memoMs && now >= slim.at) return slim.v;
  let v = null;
  try { const s = sgSum(eng, cfg, now, o); v = JSON.stringify(s).length <= SG.slimMax ? s : { ...s, top: s.top.slice(0, 3), C: { ...s.C, g: s.C.g.slice(0, 4) } }; } catch { v = null; }
  slim = { at: now, key, v };
  return v;
}
// 폰에서 받기 (검사 · 크기 제한)
const nOr = v => (v != null && fin(+v) ? +v : null);
const nat = v => Math.max(0, Math.round(+v || 0));
const phIn = p => { p = p && typeof p === 'object' ? p : {}; return { md: ['auto', 'off', 'on'].includes(p.md) ? p.md : 'auto', ph: ['shadow', 'live', 'rest'].includes(p.ph) ? p.ph : 'shadow', n: nat(p.n), d: nat(p.d), m: nOr(p.m), t: nOr(p.t), h1: nOr(p.h1), h2: nOr(p.h2), b: nOr(p.b), vs: p.vs ? 1 : 0, ln: nat(p.ln), lm: nOr(p.lm), lt: nOr(p.lt), ...(fin(+p.u) ? { u: +p.u } : {}) }; };
export function sgIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.top)) return null;
  const top = M.top.slice(0, SG.show).filter(x => Array.isArray(x) && /^[A-Z0-9]{1,20}$/.test(String(x[0]))).map(x => [String(x[0]), nOr(x[1]), nOr(x[2]), nOr(x[3]), (Array.isArray(x[4]) ? x[4] : []).filter(t => t in RS_KO).slice(0, 3), x[5] ? 1 : 0]);
  const C = M.C && typeof M.C === 'object' ? M.C : {};
  const g = (Array.isArray(C.g) ? C.g : []).slice(0, 8).filter(x => Array.isArray(x) && String(x[0]) in GATE_KO).map(x => [String(x[0]), nat(x[1]), nat(x[2]), nOr(x[3]), nat(x[4])]);
  const O = soIn(M.O);
  return { at: nOr(M.at), nAll: nat(M.nAll), mk15: nOr(M.mk15), top, B: phIn(M.B), D: phIn(M.D), C: { seen: nat(C.seen), buy: nat(C.buy), n: nat(C.n), g, mk: nOr(C.mk) }, w: nat(M.w), ...(O ? { O } : {}) };
}

// ── 글 (📋 줄 · 카드) ─────────────────────────────────────────────────
const phTxt = (p, unit) => {
  const nums = `평균 ${sg(p.m)} · t ${p.t ?? '—'}`;
  if (p.md === 'off') return `⚙ 끔 (예전 방식 · 그림자 ${p.n}건 기록만) · ${nums}`;
  if (p.md === 'on') return `⚙ 켬 (늘 실전) · ${unit} ${p.ln}건 ${sg(p.lm)}`;
  if (p.ph === 'rest') return `↩ 쉼 ~${fin(p.u) ? md(p.u) : '—'} (예전 방식)`;
  if (p.ph === 'live') return `🟢 실전 · ${unit} ${p.ln}/${SGP.revN}건 ${sg(p.lm)} · t ${p.lt ?? '—'}`;
  return `연습 ${p.n}/${SGP.minN} · ${p.d}/${SGP.minDays}일 · ${nums} · 비교 ${sg(p.b ?? 0)}`;
};
const topTxt = x => `${x[0]} ${x[1]}점${fin(x[2]) ? ` (15분 시장보다 ${sg(x[2])})` : ''}${x[4].length ? ` ${x[4].map(t => RS_KO[t]).join('·')}` : ''}${x[5] ? ' 💪' : ''}`;
export const SG_WAIT = '💪 강한 코인: 서버 값 기다리는 중';
export function sgLines(S) {
  if (!S) return [SG_WAIT];
  const C = S.C, g0 = C.g[0];
  return [
    `💪 강한 코인 (지금): ${S.top.length ? S.top.slice(0, 3).map(topTxt).join(' · ') : S.at ? '시장보다 강한 코인 없음' : '1분 시세 쌓는 중'}`,
    `💪 AI 자리 연습 ${phTxt(S.B, '새 순서로 산 거래')}`,
    `🎯 유진이 오늘 본 코인 ${C.seen} · 산 것 ${C.buy}${g0 ? ` · 가장 많이 막은 조건 ${GATE_KO[g0[0]] || g0[0]} (${g0[1]}번)` : ''}`,
    `💪 유진 강한 코인 완화 ${phTxt(S.D, '완화로 산 거래')}`,
    ...(S.O ? [soLine(S.O)].filter(Boolean) : []), // 🛠 v228.106
  ];
}
export const sgHtml = S => { try { return sgLines(S).map(l => `<p class="note strong">${esc(l)}</p>`).join(''); } catch { return ''; } };
export const SG_RULE = `💪 혼자 강한 점수: 원화 코인마다 5·15·30·60분 수익에서 시장(전체 코인 가운데값과 BTC 평균)을 뺀 몫 + 거래 늘어남·평균가 위·저점 높아짐·꾸준함·눌림 버팀. 막 터진 급등·과열·1시간 평균보다 너무 위는 벌점, BTC 따라 오른 코인은 점수 상한 (은호: 추격은 손해). 💪 표시는 아직 뛰는 중이 아니라 버티는 코인만. 요청 0 (이미 받는 1분 시세만).`;
export const SG_RULE_B = `💪 AI 자리 연습: 시장 분위기 몫(1시간 추세)을 뺀 점수 + 혼자 강함 순서로 AI 자리 ${SGP.inject + 3}개를 골랐다면? 새 순서에만 있는 코인과 후보 밖 강한 코인(최대 ${SGP.inject}개)을 그림자로 30·60분 채점 (규칙대로 팔았으면 · 비용 뺌). ${SGP.minN}건↑ · ${SGP.minDays}일↑ · 평균 + · t > ${SGP.t} · 앞뒤 절반 + · 지금 순서 평균 이상이면 실전. AI 자리 수·AI 비용·매수 기준·리스크 팀·승우는 그대로. 실전 뒤 ${SGP.revN}건↑ 평균 − · t < ${SGP.revT} 면 ${SGP.offDays}일 예전 방식.`;
export const SG_RULE_D = `💪 유진 강한 코인 완화: 'BTC 5분 약함'(시장 전체 관문)에만 막힌 신호인데 코인이 혼자 강하면 그림자 매수 (손절·기대 관문은 그대로 계산). 증명 기준은 위와 같고 유진 실제 거래 평균 이상이어야 실전. 실전이어도 손절 거리·기대·코인 증명·유의·보유 수·하루 횟수·쉼·BTC 15분 급락·시장 폭·서킷 브레이커는 그대로.`;
export function sgCard(S, srv = false) {
  if (!S) return `<p class="empty">${srv ? '서버 값 기다리는 중' : '아직 기록이 없어요'}</p>`;
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const L = [];
  L.push(`<p class="note"><b>💪 강한 코인 (지금)</b>${S.at ? ` · ${S.nAll}개 중 · 시장 15분 ${sg(S.mk15)}` : ' · 1분 시세 쌓는 중 (6분↑)'}</p>`);
  if (S.top.length) L.push(`<table class="sb"><tr><th>코인</th><th>점수</th><th>15분 시장보다</th><th>60분</th><th>이유</th></tr>${S.top.map(x => `<tr><td>${esc(x[0])}${x[5] ? ' 💪' : ''}</td><td>${x[1]}</td><td class="${cls(x[2])}">${sg(x[2])}</td><td class="${cls(x[3])}">${sg(x[3])}</td><td>${esc(x[4].map(t => RS_KO[t]).join('·'))}</td></tr>`).join('')}</table>`);
  L.push(`<p class="note"><b>💪 AI 자리 연습 ${esc(phTxt(S.B, '새 순서로 산 거래'))}</b>${S.B.ph === 'shadow' && S.B.md === 'auto' ? ` · 앞·뒤 ${sg(S.B.h1)} · ${sg(S.B.h2)}` : ''}${S.w ? ` · 채점 대기 ${S.w}` : ''}</p>`);
  const C = S.C;
  L.push(`<p class="note"><b>🎯 유진이 오늘 본 코인 ${C.seen} · 산 것 ${C.buy}</b>${C.g[0] ? ` · 가장 많이 막은 조건 ${esc(GATE_KO[C.g[0][0]] || C.g[0][0])}` : ''}${fin(C.mk) ? ` · 시장 전체 관문 몫 ${C.mk}%` : ''}</p>`);
  if (C.g.length) L.push(`<table class="sb"><tr><th>조건</th><th>막은 수</th><th>빠진 수</th><th>30분 뒤 평균</th></tr>${C.g.map(x => `<tr><td>${esc(GATE_KO[x[0]] || x[0])}${GATE_MKT.has(x[0]) ? ' 🌐' : ''}</td><td>${x[1]}</td><td>${x[2]}</td><td class="${cls(x[3])}">${x[4] ? `${sg(x[3])} (${x[4]})` : '—'}</td></tr>`).join('')}</table><p class="note muted">막은 수 = 1분마다 코인 하나가 가장 멀리 가서 막힌 조건 · 빠진 수 = 함께 빠진 조건 전부 · 🌐 = 시장 전체 관문 · 30분 뒤 = 막힌 코인 표본(조건·시간마다 1개)을 샀다면 (비용 뺌)</p>`);
  L.push(`<p class="note"><b>💪 유진 강한 코인 완화 ${esc(phTxt(S.D, '완화로 산 거래'))}</b></p>`);
  if (S.O) L.push(`<p class="note"><b>🪑 AI 자리 출신 (7일)</b></p>${soHtml(S.O)}`); // 🛠 v228.106
  L.push(`<p class="note muted">${esc(SG_RULE)}</p><p class="note muted">${esc(SG_RULE_B)}</p><p class="note muted">${esc(SG_RULE_D)}</p>`);
  return L.join('');
}

// ── 엔진에 붙이기 (simpass installSp 자리 · engine.js 안 바꿈) ─────────────
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
export function sgInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.skInst) return;
  P.skInst = 1;
  const wrap = (k, fn) => { const o = P[k]; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // A: 1분 시세를 받은 뒤 (pollAll 성공 → kimpPollTick 자리)
  wrap('kimpPollTick', function (o, a) { try { this.skScanTick(a[0] ?? Date.now()); } catch { /* 💪 기록만 */ } return typeof o === 'function' ? o.apply(this, a) : undefined; });
  // B 실전: 혼자 강한 코인 2개를 1단계 깊게 볼 목록·회의 후보에
  wrap('v175Wide', function (o, a) { const w = typeof o === 'function' ? o.apply(this, a) : null; try { if (!sgLiveNow('pick', Date.now(), this.cfg) && !(ubOnNow(this.cfg) && soLive('j', Date.now(), undefined, this.cfg))) return w; /* 🛠 v228.106 💪 더하기 자리가 보통보다 나빠 3일 기록만이면 🚪 길로는 안 더함 (💪 AI 자리 증명 실전은 그대로) */ /* 🚪 v228.97 회의 막힘 풀기가 실전이면 💪 AI 자리 증명 없이도 더함 */ const rs = this.skFresh(); if (!rs?.strong?.length) return w; const held = new Set((this.st?.positions || []).map(p => p.market)); return { ...(w || {}), strong: rs.strong.filter(m => !held.has(m)).slice(0, SGP.inject) }; } catch { return w; } });
  wrap('v175Picks', function (o, a) {
    const r = typeof o === 'function' ? o.apply(this, a) : undefined;
    try {
      const rs = this.skFresh(), ps = a[0]?.picks || []; if (!rs) return r;
      for (const p of ps) { const x = rsSlim(rs.by[p.market]); if (x) p.sgr = x; }
      const now = Date.now(); // 회의 시작 분석 한 줄 (10분에 한 번 · 기록 줄만 · 매매 그대로)
      if (rs.strong.length && now - (this.skLogAt || 0) >= 10 * 60e3) { this.skLogAt = now; const inP = new Set(ps.map(p => p.market)); this.log?.(`💪 지금 시장보다 혼자 강한 코인: ${rs.strong.slice(0, 4).map(m => `${this.names?.[m] || m.slice(4)}(15분 시장보다 ${sg(rs.by[m].e15)}${inP.has(m) ? ' · 후보' : ''})`).join(', ')} · 시장 15분 ${sg(rs.mk[15])}`, 'SIM'); }
    } catch { /* 표시만 */ }
    return r;
  });
  wrap('v175Res', function (o, a) { const r = typeof o === 'function' ? o.apply(this, a) : undefined; try { this.skMeet(a[0], a[1]); } catch { /* 💪 기록만 */ } try { ubRecord(a[0], a[1]); } catch { /* 🚪 v228.97 회의 번호 기록만 */ } return r; });
  wrap('v175Tick', function (o, a) { const r = typeof o === 'function' ? o.apply(this, a) : null; try { this.skTick(a[0] ?? Date.now()); } catch { /* 💪 채점 (기다리지 않음) */ } return r; });
  // C: 유진 매수 길 결과 (산 것 · 막은 관문)
  wrap('deskTry', async function (o, a) {
    const [m, x, now0] = a, now = now0 ?? Date.now(); let e = null;
    try { e = ygMark((this.ygCur ||= {}), m, now, 'data', ''); e.w = (e.w || 0) + 1; } catch { e = null; } // 결과 올 때까지 이 칸을 셈에 안 넣음
    let r; try { r = await o.apply(this, a); } finally { if (e) e.w = Math.max(0, (e.w || 1) - 1); }
    try { if (r?.pos) this.yjMark(m, now, 'buy', 'buy'); else this.yjMark(m, now, 'try', tryGate(r?.no || '주문 안 됨')); } catch { /* 셈만 */ }
    void x; return r;
  });
  Object.assign(P, {
    skFresh(now = Date.now()) { const rs = this.skRs; return rs && now - rs.at <= SG.ageMs + 60e3 ? rs : null; },
    skScanTick(now = Date.now()) {
      const last = this.polls?.at?.(-1); if (!last || last.at === this.skScanAt) return null;
      this.skScanAt = last.at;
      if (!this.soBoot) { this.soBoot = 1; try { soTick(this.cfg || {}, sgRows(), now); } catch { /* 🛠 v228.106 켤 때 저장된 줄로 한 번 (이미 나쁘면 바로 기록만) */ } }
      const skip = m => { try { return /종목$/.test(warnBlock(m, now)); } catch { return false; } }; // 빗썸 유의·투자유의 코인은 뺌
      this.skRs = rsScan(this.polls, { skip });
      try { this.ygTick(now); } catch { /* 셈만 */ }
      return this.skRs;
    },
    // 혼자 강한가 (유진 · 3분 안 값만)
    skStrong(m, now = Date.now()) { const rs = this.skFresh(now); const x = rs?.by?.[m]; return x?.ok ? x : null; },
    skMeet(res, snap, now = Date.now()) {
      const held = (this.st?.positions || []).map(p => p.market);
      let jSh = false; try { jSh = !sgLiveNow('pick', now, this.cfg) && ubOnNow(this.cfg, now) && !soLive('j', now, undefined, this.cfg); } catch { jSh = false; }
      const add = sgMeetRows(res, snap, this.skFresh(now), this.cfg || {}, now, held, { jSh });
      if (!add.length) return 0;
      const M = sgMerge(sgRows(), add); if (M.n) sgSave(M.rows, now);
      return M.n;
    },
    skTick(now = Date.now()) {
      if (!this.api?.candles || now - (this.skAt || 0) < SG.tickMs) return null;
      if (sgBusy()) return null; // 🔧 검사: 채점 중이면 표본을 안 꺼냄 (다음 1분에 다시 · 표본 안 잃음)
      this.skAt = now;
      const pend = this.skPend || []; this.skPend = [];
      const trades = jTrades(), say = t => { try { this.ui?.say?.('GUARD', t); } catch { /* 말만 */ } };
      return sgGrade(this.api, this.cfg || {}, now, { pend, trades, positions: this.st?.positions || [] }).then(n => {
        for (const w of ['pick', 'desk']) { try { const s = sgStep(w, this.cfg || {}, sgRows(), trades, now); if (s) { slim = null; say(s.say); } } catch { /* 기록만 */ } }
        try { if (soTick(this.cfg || {}, sgRows(), now)) slim = null; } catch { /* 🛠 v228.106 자리 출신 확인 (카드 글만 · 텔레그램 없음) */ }
        return n;
      }).catch(() => 0);
    },
    // C: 유진 막힘 표시 (1초 판단·주문 결과 · 가벼움) → 1분마다 셈
    yjMark(m, now, stage, code, all = null) {
      if (stage === 'conf' && all && !Array.isArray(all)) { const L = confFails(all.f, all.why, { rg: all.rg }); code = L[0] || 'etc'; all = L; }
      const cur = (this.ygCur ||= {}), px = this.prices?.[m];
      ygMark(cur, m, now, stage, code, all, px > 0 ? px : null);
      const min = Math.floor(now / 60e3); if (this.ygMin !== min) { this.ygMin = min; this.ygTick(now); }
    },
    ygTick(now = Date.now()) {
      const cur = this.ygCur; if (!cur || !Object.keys(cur).length) return 0;
      const st = this.ygSt || (this.ygSt = ygState());
      const samp = ygFlush(st, cur, now);
      const rt = r3(rtOf(this.cfg || {}));
      if (samp.length) this.skPend = [...(this.skPend || []), ...samp.map(s => ({ m: s.m, at: s.at, px: s.px, rt, k: 'g', c: [s.c] }))].slice(-200);
      if (now - (this.ygSaveAt || 0) >= 60e3) { this.ygSaveAt = now; try { save(SG.gk, st); slim = null; } catch { /* 저장 못 해도 매매 그대로 */ } }
      return samp.length;
    },
    // D: 'BTC 5분 약함'에만 막힌 신호 · 코인이 혼자 강함 → 'live'(관문 풂) · 'sh'(그림자) · null
    yjStrongF(m, now = Date.now()) {
      if (!this.skStrong(m, now)) return null;
      return sgLiveNow('desk', now) ? 'live' : 'sh';
    },
    // D 그림자 매수 한 줄 (코인마다 5분에 한 번)
    yjStrongRow(m, now, o = {}) {
      const c = (this.ygSh ||= {}); if (now - (c[m] || 0) < SG.yjMin * 60e3) return null;
      c[m] = now;
      if (!(o.ask > 0) || !(o.sp > 0) || !(o.tp > 0)) return null;
      const row = { m, at: now, px: o.ask, rt: r3(o.rt ?? rtOf(this.cfg || {})), k: 'y', s: 1, sp: r3(o.sp), tp: r3(o.tp), ...(o.hs > 0 ? { hs: r3(o.hs) } : {}) };
      this.skPend = [...(this.skPend || []), row].slice(-200);
      return row;
    },
  });
}
export { sgMode, sgState, sgPhase, sgLive, sgLiveNow, sgMemoReset, SGP };
