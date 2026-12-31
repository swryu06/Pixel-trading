// 📌 v228.125 연구소 메모 게시판 (대표님이 고른 2: '회의를 통한 매수율이 너무 떨어져' → B1 연구 회의 결과를 1층 직원이 실제로 쓰게)
//  ① 🗣 연구 회의가 끝나면 (labMeetSt.last.id 가 바뀜) 🔬 은호가 B1 에서 계단으로 올라와 📚 복기·매도실(대표실 앞 회의실) 코르크 판에 메모를 붙임 (3D 는 labmemo3d.js)
//  ② 메모 고르기 (코드 · AI 0원): 📌 공용 게시판 글 + 🔬 AI 자리 쪼개 보기 칸 중 |t| 3↑ · n 30↑ (날 3↑ · 코인 8↑ 을 알면) · 3개까지
//     · ⚠ 주의 (평균 −) 와 ✅ 괜찮다 (평균 +) 둘 다 · ⚠ 만 있으면 가장 좋은 ✅ (t 3↑ · 없으면 2.5↑) 를 넣음 (전부 나쁜 말만 붙지 않게)
//     · 메모마다 정해진 말(조건)로 바꿈: 거래대금 몰린 오름(15분 +1%↑ & 5분/1시간 2배↑ · 쪼개 보기와 같은 셈) · 자리 출신 · 시간대 · 손절 거리 · 호가 차이 · 회의 종류 …
//       바꿀 수 없는 메모는 판에만 ('보기만')
//  ③ 쓰기: 🎯 유진 기술·데스크 매수가 ⚠ 메모에 맞으면 크기 ×0.85 · ✅ 면 ×1.15 (원래 크기의 ×0.5 ~ ×1.5 안 · 유진 공부가 이미 줄인 것보다 더 안 줄임)
//          👔 승우 · 📝 다인(Haiku 계획일 때만) 요청에 '📌 연구소 메모: …' 한 줄 (그 후보가 맞을 때만 · 80자 · 2줄까지)
//     메모마다 그림자 먼저: 맞는 후보에 무엇이 바뀌었을지만 적고 (크기·한 줄 안 넣음) → 맞은 것 vs 안 맞은 것 60분 뒤 성적
//     → 🧮 규리 심판 refOk('lm:<id>') (맞은 20↑ · 메모 쪽으로 t 1.5↑ · 앞뒤 절반) 통과 → 실전 · 실전에서도 계속 좋으면 '✅ 검증됨' (7일)
//     → 실전 맞은 15↑ 인데 t −1 아래 · 또는 승우 매수율이 그림자 때보다 30%↓ 인데 이득 없음 → '떼어짐' · 3일 (검증됨 7일) 지나면 떼어짐
//  ⚙ labMemo: 'auto' 그림자 → 증명 → 실전 | 'shadow' 기록만 | 'off' 끔
//  서버(엔진 호스트)만 셈 · 폰은 stSlice lmo (≤1.5KB) 로 보기만
import { load, save } from './store.js';
import { labKst, labStats } from './lab.js';
import { refOk } from './labrf.js';
import { ssKeys, SS_KO, ssName } from './seatsplit.js';
import { priceOf } from './llm.js';

export const LM = Object.freeze({
  key: 'labMemoSt', max: 3, tMin: 3, tPos: 2.5, nMin: 30, dMin: 3, cMin: 8, share: 0.7,
  expD: 3, keepD: 7, offD: 1, kNeg: 0.85, kPos: 1.15, lo: 0.5, hi: 1.5,
  nProof: 20, tProof: 1.5, revN: 15, revT: -1, buyDrop: 0.3, buyN: 10,
  lineMax: 80, lines: 2, slim: 1500, cap: 400, keepDays: 8, fillMin: 60, staleMin: 180, techWaitD: 2, lineMs: 15 * 60e3,
  tok: 45, fx: 1450, memoMs: 30e3, ssDays: 7, ssDedup: 60,
});
const DAY = 864e5, fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const clean = (s, n) => String(s ?? '').replace(/[<>\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const lmMode = cfg => (cfg?.labMemo === 'off' ? 'off' : cfg?.labMemo === 'shadow' ? 'shadow' : 'auto');
export const LM_PH = Object.freeze({ shadow: '👻 그림자', live: '🟢 실전', ok: '✅ 검증됨', off: '떼어짐' });

// ── 정해진 말 (조건) ───────────────────────────────────────────────
//  쪼개 보기 칸 그대로 (ssKeys 와 같은 버킷) · 회의 후보는 전부 · 유진 기술 매수는 시세로 알 수 있는 칸만
export const LM_DIMS = Object.freeze(['mo', 'o', 'h', 'sp', 'hs', 'k', 'w', 'c', 'q', 'x', 's', 'v']);
export const LM_TECH = Object.freeze(['mo', 'h', 'sp', 'hs', 'q', 'x']);
export const lmCondOk = c => !!c && typeof c === 'object' && LM_DIMS.includes(c.d) && !!SS_KO[c.d]?.[c.b] && !(c.d === 'o' && c.b === '-') && !(c.d === 'sp' && c.b === 'z');
export const lmCondKey = c => (lmCondOk(c) ? `${c.d}:${c.b}` : '');
export const lmCondKo = c => (lmCondOk(c) ? (c.d === 'mo' ? (c.b === 'y' ? '거래대금 몰린 오름' : '몰린 오름 아님') : ssName(c.d, c.b)) : '');
const OPK = { '>': 'gt', '>=': 'ge', '<': 'lt', '<=': 'le' };
const ruleKey = r => `rule:${r.when.map(c => `${c.f}.${OPK[c.op] || 'x'}.${c.v}`).sort().join('&')}|${r.stop}|${r.target}|${r.hold}`.slice(0, 60); // labmeet bmRuleKey 와 같은 셈
export const LM_RK = Object.freeze({
  mom: ruleKey({ when: [{ f: 'ch15', op: '>', v: 1 }, { f: 'vr', op: '>', v: 2 }], stop: 1, target: 1.5, hold: 30 }), // 🩺 보미 R_MOM
  tight: ruleKey({ when: [{ f: 'ch15', op: '>', v: 0.8 }, { f: 'spr', op: '<', v: 0.1 }], stop: 1, target: 1.5, hold: 30 }), // 🩺 보미 R_TIGHT
});
// 게시판 글 꼬리표(what) → 조건 (없으면 null = 보기만)
export function lmMap(what) {
  const s = String(what || '');
  if (s === 'ext:sg:base') return { d: 'o', b: 'n' };
  if (s === 'ext:sg:inj') return { d: 'o', b: 'j' };
  if (s === 'ext:sg:ubs') return { d: 'o', b: 'u' };
  if (s === 'chase' || s.startsWith('ed:chase')) return { d: 'mo', b: 'y' };
  let m = s.match(/^ed:hour:(\d{1,2})/); if (m) { const h = +m[1]; return h >= 0 && h < 24 ? { d: 'h', b: String(Math.floor(h / 3) * 3) } : null; }
  m = s.match(/^ed:sp:([abc])$/); if (m) return { d: 'hs', b: m[1] };
  m = s.match(/^ss:([a-z]+):(.+)$/); if (m) { const c = { d: m[1], b: m[2] }; return lmCondOk(c) ? c : null; }
  if (s === LM_RK.mom) return { d: 'mo', b: 'y' };
  if (s === LM_RK.tight) return { d: 'hs', b: 'a' };
  return null; // hb:* · up:* · be · bp(BE+ 본전선) · ed:sc · ed:lane · ext:tgt … → 보기만
}
const hash = s => { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
export const lmId = (cond, dir, src) => `lm${hash(`${lmCondKey(cond) || `src:${src}`}|${dir > 0 ? 1 : -1}`)}`.slice(0, 12);

// ── 발견 모으기 ───────────────────────────────────────────────────
//  (a) 📌 공용 게시판 글 (평균이 있는 것만 · 합친 글 빼고)
export function lmFromPosts(posts = []) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    if (!p || p.merged || !p.effect) continue;
    const n = +p.effect.n, mean = p.effect.mean, t = p.effect.t;
    if (!fin(n) || mean == null || !fin(+mean) || t == null || !fin(+t) || +mean === 0) continue;
    out.push({ src: clean(p.what, 60), ko: clean(p.ko || p.what, 40), n: Math.round(n), mean: +mean, t: +t, cond: lmMap(p.what) });
  }
  return out;
}
//  (b) 🔬 AI 자리 쪼개 보기 칸 (7일 · 같은 코인 60분 안 앞 줄만 · 쪼개 보기와 같은 셈) → 칸마다 n · 평균 · t · 날 · 코인
const nearest = (list, at) => { let best = null; for (const y of list || []) { const d = Math.abs(y.at - at); if (d <= 60e3 && (!best || d < best.d)) best = { d, y }; } return best?.y || null; };
export function lmFromSeats({ sg = [], ss = [], now = Date.now() } = {}) {
  const c = (sg || []).filter(r => r && r.k === 'c' && typeof r.m === 'string' && fin(r.at) && fin(r.g?.[1]) && r.at <= now && now - r.at <= LM.ssDays * DAY).sort((a, b) => a.at - b.at);
  const last = {}, rows = [];
  for (const r of c) { if (fin(last[r.m]) && r.at - last[r.m] < LM.ssDedup * 60e3) continue; last[r.m] = r.at; rows.push(r); }
  const by = {}; for (const y of ss || []) if (y && typeof y.m === 'string' && fin(y.at)) (by[y.m] ||= []).push(y);
  const acc = {}, tot = {};
  for (const r of rows) {
    const K = ssKeys(r, nearest(by[r.m], r.at), null), v = +r.g[1];
    for (const d of LM_DIMS) { const b = K[d]; if (b == null) continue; tot[d] = (tot[d] || 0) + 1; ((acc[d] ||= {})[b] ||= []).push({ m: r.m, at: r.at, v }); }
  }
  const out = [];
  for (const [d, bs] of Object.entries(acc)) for (const [b, xs] of Object.entries(bs)) {
    const cond = { d, b }; if (!lmCondOk(cond)) continue;
    if (xs.length > LM.share * tot[d]) continue; // 거의 전부인 칸은 (전체 장세와 같음) 메모 안 함
    const S = labStats(xs.map(x => x.v));
    out.push({ src: `ss:${d}:${b}`, ko: clean(`${lmCondKo(cond)} 60분 뒤`, 40), n: S.n, mean: S.mean, t: S.t, days: new Set(xs.map(x => labKst(x.at).day)).size, coins: new Set(xs.map(x => x.m)).size, cond });
  }
  return out;
}

// ── 고르기 (순수) · keep = 지금 판에 붙은 메모(떼어짐 빼고) → { add: [메모], drop: [id] }
const score = f => Math.abs(f.mean) * f.n;
export function lmPass(f, tMin = LM.tMin) {
  if (!f || !fin(+f.n) || !fin(+f.mean) || !fin(+f.t) || +f.mean === 0) return false;
  if (f.n < LM.nMin || Math.abs(f.t) < tMin) return false;
  if (f.days != null && fin(+f.days) && f.days < LM.dMin) return false;
  if (f.coins != null && fin(+f.coins) && f.coins < LM.cMin) return false;
  return Math.sign(f.mean) === Math.sign(f.t);
}
export function lmMemo(f, now = Date.now()) {
  const dir = f.mean > 0 ? 1 : -1, cond = lmCondOk(f.cond) ? { d: f.cond.d, b: f.cond.b } : null;
  return { id: lmId(cond, dir, f.src), dir, ko: clean(f.ko, 40), cond, src: clean(f.src, 60), n: Math.round(f.n), mean: r3(f.mean), t: r2(f.t), at: now, ph: 'shadow' };
}
export function lmPick(finds = [], keep = [], now = Date.now(), max = LM.max) {
  const on = (keep || []).filter(m => m && m.ph !== 'off');
  const seen = new Set(on.map(m => m.id)), seenK = new Set(on.map(m => (m.cond ? lmCondKey(m.cond) : `src:${m.src}`)));
  const ok = f => { const mm = lmMemo(f, now), ck = mm.cond ? lmCondKey(mm.cond) : `src:${mm.src}`; return seen.has(mm.id) || seenK.has(ck) ? null : mm; };
  const rank = (a, b) => (b.cond ? 1 : 0) - (a.cond ? 1 : 0) || score(b) - score(a);
  const strong = (finds || []).filter(f => lmPass(f)).sort(rank);
  const add = [], drop = [];
  for (const f of strong) {
    if (on.length + add.length >= max) break;
    const mm = ok(f); if (!mm) continue;
    add.push(mm); seen.add(mm.id); seenK.add(mm.cond ? lmCondKey(mm.cond) : `src:${mm.src}`);
  }
  // ⚖ 균형: ⚠ 만 있으면 가장 좋은 ✅ (t 3↑ · 없으면 2.5↑)
  const board = [...on, ...add];
  if (board.some(m => m.dir < 0) && !board.some(m => m.dir > 0)) {
    const pos = [LM.tMin, LM.tPos].map(tt => (finds || []).filter(f => f && f.mean > 0 && lmPass(f, tt)).sort(rank).map(ok).find(Boolean)).find(Boolean);
    if (pos) {
      if (board.length < max) add.push(pos);
      else {
        const w = [...add].filter(m => m.dir < 0).sort((a, b) => score(a) - score(b))[0];
        if (w) add.splice(add.indexOf(w), 1, pos);
        else { const k = on.filter(m => m.dir < 0 && m.ph === 'shadow').sort((a, b) => score(a) - score(b))[0]; if (k) { drop.push(k.id); add.push(pos); } }
      }
    }
  }
  return { add, drop };
}

// ── 맞추기 ─────────────────────────────────────────────────────────
//  회의 후보 (pick · 💪 출신 · 1분 혼자 강함 by[m] · 회의 종류) → 칸 · 유진 매수 (o0 · by[m]) → 시세 칸만
const halfSp = pick => { const v = +pick?.book?.spreadPct; return fin(v) && v > 0 ? v / 2 : 0; };
export function lmFeatMeet(pick, { o = null, x = null, via = 'meet', now = Date.now() } = {}) {
  if (!pick) return {};
  const sp = +(pick?.sim?.stopPct), v = +pick?.ticker?.value24hKRW, c24 = +pick?.ticker?.chg24h;
  const rec = { k: via || 'meet', w: pick.focus ? 'fo' : pick.sgInj ? 'ij' : pick.sim?.near ? 'nr' : 'ps' };
  if (fin(+x?.r15)) rec.q = +x.r15; if (fin(+x?.vx)) rec.x = +x.vx;
  const s = fin(+x?.s) ? +x.s : fin(+pick?.sgr?.s) ? +pick.sgr.s : null; if (fin(s)) rec.s = s;
  if (fin(v) && v > 0) rec.v = v / 1e8; if (pick.ticker && fin(c24)) rec.c = c24;
  const K = ssKeys({ at: now, sp: fin(sp) && sp > 0 ? sp : null, hs: halfSp(pick), o: o || (pick.sgInj ? 'j' : null) }, rec, null);
  delete K.r; delete K.g; delete K.vk;
  if (!o && !pick.sgInj) delete K.o; // 출신 모르면 안 맞춤
  return K;
}
export function lmFeatTech(o0, { x = null, now = Date.now() } = {}) {
  const sp = +o0?.stopPct, s = +o0?.spread;
  const rec = {}; if (fin(+x?.r15)) rec.q = +x.r15; if (fin(+x?.vx)) rec.x = +x.vx;
  const K = ssKeys({ at: now, sp: fin(sp) && sp > 0 ? sp : null, hs: fin(s) && s > 0 ? s / 2 : 0 }, rec, null);
  const out = {}; for (const d of LM_TECH) if (K[d] != null && !(d === 'sp' && K[d] === 'z')) out[d] = K[d];
  return out;
}
export function lmMatch(keys, mem = [], side = 'meet') {
  const T = side === 'tech' ? LM_TECH : LM_DIMS;
  return (mem || []).filter(m => m && m.ph !== 'off' && lmCondOk(m.cond) && T.includes(m.cond.d) && keys?.[m.cond.d] === m.cond.b);
}
export const lmLive = m => m?.ph === 'live' || m?.ph === 'ok';
// 크기 배수 (⚠ ×0.85 · ✅ ×1.15 · 방향마다 하나만)
export const lmKOf = ms => ((ms || []).some(m => m.dir < 0) ? LM.kNeg : 1) * ((ms || []).some(m => m.dir > 0) ? LM.kPos : 1);
// 크기 조이기: sz 지금(유진 공부 뒤) · B 원래 크기 · k → ×0.5B ~ ×1.5B 안 (유진 공부가 이미 ×0.5B 아래로 줄였으면 더 안 줄임 · 이미 ×1.5B 위면 더 안 키움)
export function lmSize(sz, B, k) {
  if (!fin(+sz) || !(+sz > 0) || !fin(+k) || k === 1) return sz;
  const b = fin(+B) && +B > 0 ? +B : +sz, w = +sz * k;
  const v = k < 1 ? Math.max(w, Math.min(+sz, LM.lo * b)) : Math.min(w, Math.max(+sz, LM.hi * b));
  return Math.round(v * 1000) / 1000;
}

// ── 저장 ───────────────────────────────────────────────────────────
export function lmLoad() {
  let v = null; try { v = load(LM.key, null); } catch { v = null; }
  if (!v || typeof v !== 'object') v = {};
  return { ...v, mem: Array.isArray(v.mem) ? v.mem.filter(m => m && typeof m.id === 'string') : [], log: Array.isArray(v.log) ? v.log.filter(r => r && typeof r.m === 'string' && fin(r.at)) : [], tk: Array.isArray(v.tk) ? v.tk.filter(r => r && typeof r.m === 'string' && fin(r.at)) : [] };
}
export const lmSave = s => { try { save(LM.key, s); } catch { /* 기록만 */ } C = null; return s; };
const prune = (rows, now) => rows.filter(r => r.at <= now + 60e3 && now - r.at <= LM.keepDays * DAY).slice(-LM.cap);

// ── 증명 (순수): 메모가 붙은 뒤 줄 · 맞은 것 vs 안 맞은 것 (출처마다 안 맞은 평균을 뺌 · 메모 쪽으로 부호)
export function lmEval(memo, srcs = [], from = +memo?.at || 0, to = Infinity) {
  const mt = [], un = [];
  for (const rows of srcs) {
    const R = (rows || []).filter(r => fin(r.v) && r.at >= from && r.at < to), U = R.filter(r => !(r.ids || []).includes(memo.id)), M = R.filter(r => (r.ids || []).includes(memo.id));
    if (U.length < 3 || !M.length) continue;
    const mu = U.reduce((a, r) => a + r.v, 0) / U.length;
    for (const r of M) mt.push({ m: r.m, at: r.at, v: memo.dir * (r.v - mu), d: r.d });
    for (const r of U) un.push(memo.dir * (r.v - mu));
  }
  const a = labStats(mt.map(r => r.v)), b = labStats(un);
  const se = Math.sqrt((a.n > 1 ? a.sd ** 2 / a.n : 0) + (b.n > 1 ? b.sd ** 2 / b.n : 0));
  const t = a.n > 1 && se > 0 ? (a.mean - b.mean) / se : 0;
  return { n: a.n, mean: r3(a.mean), t: r2(t), df: Math.max(1, a.n - 1), rows: mt };
}
const buyRate = (rows, id, from, to, line = false) => { const R = (rows || []).filter(r => r.at >= from && r.at < to && (r.ids || []).includes(id) && fin(+r.d) && (!line || (r.ln || []).includes(id))); return { n: R.length, b: R.filter(r => r.d === 1).length }; };
// 한 메모 상태 다시 보기 (s 를 고침) → 바뀐 것 '' | 'live' | 'ok' | 'off'
export function lmStep(memo, s, now = Date.now(), { md = 'auto', judge = refOk } = {}) {
  if (!memo || memo.ph === 'off') return '';
  const life = (memo.ph === 'ok' ? LM.keepD : LM.expD) * DAY;
  const off = why => { memo.ph = 'off'; memo.offAt = now; memo.why = clean(why, 24); if (!/지남/.test(why) && s && typeof s === 'object') (s.ban = s.ban && typeof s.ban === 'object' ? s.ban : {})[memo.id] = now + LM.expD * DAY; return 'off'; }; // 🔧 검사: 성적으로 떼어진 메모는 3일 다시 안 붙임
  if (now - memo.at > life) return off(memo.ph === 'ok' ? '7일 지남' : '3일 지남');
  if (!memo.cond) return ''; // 보기만
  const srcs = [s.log, s.tk];
  if (memo.ph === 'shadow') {
    const e = lmEval(memo, srcs, memo.at); memo.e = [e.n, e.mean, e.t];
    if (md !== 'auto' || e.n < LM.nProof || !(e.t > LM.tProof)) return '';
    const ok = (() => { try { return judge(`lm:${memo.id}`, { rows: e.rows.map(r => ({ m: r.m, at: r.at, v: r.v })), t: e.t, df: e.df }, { ko: `📌 ${memo.ko}`.slice(0, 24), now }); } catch { return false; } })();
    if (!ok) return '';
    const b = buyRate(s.log, memo.id, memo.at, now); memo.b0 = [b.n, b.b]; memo.m0 = e.mean;
    memo.ph = 'live'; memo.liveAt = now; return 'live';
  }
  // 실전 · 검증됨
  const e = lmEval(memo, srcs, +memo.liveAt || memo.at); memo.e = [e.n, e.mean, e.t];
  if (e.n >= LM.revN && e.t < LM.revT) return off('실전 성적 나쁨');
  const [n0, b0] = Array.isArray(memo.b0) ? memo.b0 : [0, 0], b1 = buyRate(s.log, memo.id, +memo.liveAt || memo.at, now, true);
  if (n0 >= LM.buyN && b1.n >= LM.buyN && b0 > 0 && b1.b / b1.n < (b0 / n0) * (1 - LM.buyDrop) && !(fin(e.mean) && fin(+memo.m0) && e.mean > +memo.m0)) return off('승우 매수 30%↓ · 이득 없음');
  if (memo.ph === 'live' && e.n >= LM.nProof && e.t > LM.tProof) { memo.ph = 'ok'; memo.okAt = now; return 'ok'; }
  return '';
}

// ── 엔진 고리 · 1분 틱 (엔진 호스트만) ───────────────────────────────
let ENG = null, OPT = { on: () => true, trades: () => [] };
const lines = new Map(); // m → { at, ln: [실전으로 넣은 id], sh: [그림자로 넣었을 id] }
export const lmReset = () => { ENG = null; lines.clear(); C = null; };
const cfgOf = () => { try { return ENG?.cfg || {}; } catch { return {}; } };
const act = () => { try { return !!ENG && OPT.on() !== false && !ENG.roOn && lmMode(cfgOf()) !== 'off'; } catch { return false; } };
const isYj = via => via === 'desk' || (typeof via === 'string' && via.startsWith('tk:'));
const rsOf = (eng, now) => { try { return eng?.skFresh?.(now) || null; } catch { return null; } };
// 🎯 유진 크기: 안쪽 고리 (진짜 codeBuy 바로 위 · 유진 공부 고리 아래) — main.js 에서 yjlInstall 바로 앞
export function lmInstall(eng, o = {}) {
  if (!eng || eng.__lmOn) return false;
  eng.__lmOn = true; ENG = eng; OPT = { on: o.on || (() => true), trades: o.trades || (() => []) };
  const b0 = eng.codeBuy;
  if (typeof b0 === 'function') eng.codeBuy = async function (o0, now = Date.now(), onBuy = null) {
    if (!o0 || !isYj(o0.via) || o0.add || !act()) return b0.call(this, o0, now, onBuy);
    let ox = o0, row = null;
    try {
      const s = lmLoad(); if (!s.mem.some(m => m.ph !== 'off' && m.cond)) throw 0; // 붙은 메모가 없으면 기록도 안 함
      const md = lmMode(this.cfg), K = lmFeatTech(o0, { x: rsOf(this, now)?.by?.[o0.m] || null, now }), hit = lmMatch(K, s.mem, 'tech');
      const sz = +(o0.sizeK ?? o0.size ?? 0.5), B = fin(+o0.lmB) && +o0.lmB > 0 ? +o0.lmB : sz;
      const kw = lmKOf(hit), live = md === 'auto' ? hit.filter(lmLive) : [], ka = lmKOf(live);
      row = { m: o0.m, at: now, ids: hit.map(m => m.id), ...(kw !== 1 ? { kw: r3(kw) } : {}) };
      if (ka !== 1 && sz > 0) { const z = lmSize(sz, B, ka); if (z !== sz) { ox = { ...o0, sizeK: z, ...(z > sz ? { szx: { ...(o0.szx && typeof o0.szx === 'object' ? o0.szx : {}), lm: z / sz } } : {}) }; delete ox.size; row.ka = r3(z / sz); } } // 🔧 점검: 키움 배수 적음 (codeBuy 가 다 합쳐 ×1.5 까지)
    } catch { ox = o0; row = null; }
    if (ox.lmB != null) { ox = { ...ox }; delete ox.lmB; }
    const r = await b0.call(this, ox, now, onBuy);
    try { if (row && r?.pos?.id) { const s = lmLoad(); s.tk = prune([...s.tk, { ...row, pid: r.pos.id }], now); lmSave(s); } } catch { /* 기록만 */ }
    return r;
  };
  return true;
}
// 바깥 고리 (yjlInstall 뒤): 유진 공부가 줄이기 전 원래 크기를 적어 둠 (lmB)
//  🔧 점검 ②: lmB = 키우기 전 길 기본 크기 (sizeK ÷ 🤝 겹침 upK) → ✅ ×1.15 도 기본 × 1.5 안 (예전엔 겹침 ×1.5 가 든 크기를 기본으로 봐 ×1.725) · szB 로 codeBuy 까지 넘김 (pos.szx.b)
export function lmInstallOuter(eng) {
  if (!eng || eng.__lmOut || typeof eng.codeBuy !== 'function') return false;
  eng.__lmOut = true;
  const b0 = eng.codeBuy;
  eng.codeBuy = function (o0, ...a) { try { if (o0 && isYj(o0.via) && !o0.add && o0.lmB == null) { const b = +(o0.sizeK ?? o0.size ?? 0.5) / Math.max(1, +o0.upK || 1); o0 = { ...o0, ...(act() ? { lmB: b } : {}), ...(o0.szB == null ? { szB: Math.round(b * 1e6) / 1e6 } : {}) }; } } catch { /* 그대로 */ } return b0.call(this, o0, ...a); };
  return true;
}
// 👔 승우 · 📝 다인 한 줄 (그 후보가 실전 메모에 맞을 때만) · 그림자면 '' + 넣었을 것만 적음
export function lmLine(pick, ctx = {}, who = 'ACE', now = Date.now()) {
  if (!pick?.market || !act()) return '';
  const s = lmLoad(); if (!s.mem.length) return '';
  const m = pick.market, eng = ENG, md = lmMode(ctx?.cfg || cfgOf());
  const K = lmFeatMeet(pick, { o: ctx?.snap?.sgM?.o?.[m] || null, x: rsOf(eng, now)?.by?.[m] || null, via: eng?.viaFor?.(m) || eng?.via || 'meet', now });
  const hit = lmMatch(K, s.mem, 'meet'); if (!hit.length) return '';
  const live = md === 'auto' ? hit.filter(lmLive) : [], sh = hit.filter(x => !live.includes(x));
  const L = lines.get(m) && now - lines.get(m).at < LM.lineMs ? lines.get(m) : { at: now, ln: [], sh: [] };
  L.at = now; L.ln = [...new Set([...L.ln, ...live.map(x => x.id)])]; L.sh = [...new Set([...L.sh, ...sh.map(x => x.id)])]; lines.set(m, L);
  if (lines.size > 40) lines.delete(lines.keys().next().value);
  return live.sort((a, b) => score(b) - score(a)).slice(0, LM.lines).map(lmText).join('\n');
}
const sgp = v => (fin(+v) ? `${+v > 0 ? '+' : '−'}${Math.abs(+v).toFixed(2)}%` : '—');
const sgt = v => (fin(+v) ? `${+v < 0 ? '−' : ''}${Math.abs(+v).toFixed(1)}` : '—');
export const lmText = x => `📌 연구소 메모: ${x.dir > 0 ? '✅' : '⚠'} ${clean(lmCondKo(x.cond) || x.ko, 30)} 60분 ${sgp(x.mean)} (n${x.n} t${sgt(x.t)})`.slice(0, LM.lineMax);
// 회의 끝 (v175Res 고리 · simpass 설치 자리) → 후보마다 한 줄 (맞은 메모 · 결정 · 한 줄 넣었나)
export function lmMeetRows(res, snap, { rs = null, via = 'meet', now = Date.now(), mem = [] } = {}) {
  if (!res) return [];
  const picks = Array.isArray(snap?.picks) ? snap.picks : [], O = snap?.sgM?.o || null, out = [], seen = new Set();
  for (const r of [res, ...(res.others || []), ...(res.extras || [])]) {
    const m = r?.market; if (!m || !r.decision || seen.has(m)) continue; seen.add(m);
    const p = picks.find(x => x?.market === m), px = +p?.ticker?.price; if (!p || !(px > 0)) continue;
    const K = lmFeatMeet(p, { o: O?.[m] || null, x: rs?.by?.[m] || null, via, now }), hit = lmMatch(K, mem, 'meet'), L = lines.get(m);
    const ln = L && now - L.at < LM.lineMs ? L.ln.filter(id => hit.some(x => x.id === id)) : [];
    out.push({ m, at: now, px, ids: hit.map(x => x.id), d: r.decision === 'BUY' ? 1 : 0, ...(ln.length ? { ln } : {}) });
  }
  return out;
}
export function lmInstallProto(Engine) {
  const P = Engine?.prototype; if (!P || P.lmInst) return;
  P.lmInst = 1;
  const o = P.v175Res;
  P.v175Res = function (...a) {
    const r = typeof o === 'function' ? o.apply(this, a) : undefined;
    try {
      if (this === ENG && act()) {
        const now = Date.now(), s = lmLoad(); if (!s.mem.some(m => m.ph !== 'off' && m.cond)) return r;
        const add = lmMeetRows(a[0], a[1], { rs: rsOf(this, now), via: this.via || 'meet', now, mem: s.mem });
        if (add.length) { s.log = prune([...s.log, ...add], now); lmSave(s); }
      }
    } catch { /* 📌 기록만 */ }
    return r;
  };
}
// 결과 채우기 (순수 · s 를 고침): 회의 줄 60분 뒤 값 · 유진 줄은 판 거래 %
export function lmFill(s, { prices = {}, trades = [], now = Date.now() } = {}) {
  let n = 0;
  s.log = s.log.filter(r => {
    if (fin(r.v)) return true;
    const age = now - r.at;
    if (age < LM.fillMin * 60e3) return true;
    const p = +prices?.[r.m];
    if (p > 0 && r.px > 0 && age <= LM.staleMin * 60e3) { r.v = r3((p / r.px - 1) * 100); n++; return true; }
    return age <= LM.staleMin * 60e3;
  });
  const by = new Map(); for (const t of trades || []) if (t?.pid != null && !t.gone && fin(+t.pct)) by.set(t.pid, +t.pct);
  s.tk = s.tk.filter(r => { if (fin(r.v)) return true; const v = by.get(r.pid); if (v != null) { r.v = v; n++; return true; } return now - r.at <= LM.techWaitD * DAY; });
  return n;
}
// 회의가 끝났나 (labMeetSt.last.id) → 메모 고르기 · 붙이기
const bmRead = () => { try { const v = load('labMeetSt', null); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const sgRead = () => { try { const v = load('sgBook', null); return Array.isArray(v?.rows) ? v.rows : []; } catch { return []; } };
const ssRead = () => { try { const v = load('seatSplit', null); return Array.isArray(v?.rows) ? v.rows : []; } catch { return []; } };
export function lmBoardUpdate(s, now = Date.now(), src = null) {
  const bm = src?.bm || bmRead(), mid = bm?.last?.id ? String(bm.last.id) : '';
  if (!mid || s.mid === mid) return 0;
  s.mid = mid;
  const finds = [...lmFromPosts(bm.posts), ...lmFromSeats({ sg: src?.sg || sgRead(), ss: src?.ss || ssRead(), now })];
  const ban = s.ban && typeof s.ban === 'object' ? s.ban : {};
  const { add, drop } = lmPick(finds.filter(f => !(+ban[lmMemo(f, now).id] > now)), s.mem, now); // 🔧 검사: 떼어진 메모를 다음 회의에 바로 다시 붙이지 않음
  for (const m of s.mem) if (drop.includes(m.id) && m.ph !== 'off') { m.ph = 'off'; m.offAt = now; m.why = '⚖ ✅ 메모 자리'; }
  s.mem.push(...add);
  if (add.length) { s.pin = now; s.pinN = (+s.pinN || 0) + 1; }
  return add.length;
}
export function lmTick(eng = ENG, { now = Date.now(), judge = refOk, trades = null, src = null } = {}) {
  const cfg = eng?.cfg || {}, md = lmMode(cfg);
  if (md === 'off') return null;
  const s = lmLoad(), mid0 = s.mid;
  lmBoardUpdate(s, now, src);
  if (!s.mem.length && !s.log.length && !s.tk.length && s.mid === mid0) return s; // 붙은 메모도 기록도 없으면 저장 안 함
  try { lmFill(s, { prices: eng?.prices || {}, trades: trades || OPT.trades() || [], now }); } catch { /* 다음 분 */ }
  for (const m of s.mem) lmStep(m, s, now, { md, judge });
  s.mem = s.mem.filter(m => m.ph !== 'off' || now - (+m.offAt || 0) <= LM.offD * DAY).slice(-12);
  s.log = prune(s.log, now); s.tk = prune(s.tk, now);
  if (s.ban && typeof s.ban === 'object') { for (const [k, u] of Object.entries(s.ban)) if (!(+u > now)) delete s.ban[k]; } // 기한 지난 금지 지움
  lmSave(s);
  return s;
}
export function lmTickInstall(eng, { on = () => true, every = 60e3, setI = setInterval } = {}) {
  if (!eng || eng.__lmTick) return false;
  eng.__lmTick = true;
  const go = () => { try { if (on() && !eng.roOn) lmTick(eng); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 95e3)?.unref?.();
  return true;
}

// ── 보기 (서버 · 폰 혼자) → 작게 (stSlice lmo ≤1.5KB) ─────────────────
//  mem: [id, dir, ko, cond 'd:b'|'', ph, n, 평균×100, t×10, 맞은 n, 효과×100, 쓰임 'b'(유진 크기+한 줄)|'m'(한 줄만)|''(보기만), 떼어진 이유]
const use = m => (!m.cond ? '' : LM_TECH.includes(m.cond.d) ? 'b' : 'm');
export function lmView(cfg = {}, now = Date.now(), s = lmLoad()) {
  const md = lmMode(cfg); if (md === 'off') return { on: 0 };
  const act0 = s.mem.filter(m => m.ph !== 'off').slice(-LM.max), off = s.mem.filter(m => m.ph === 'off').slice(-2);
  const day = s.log.filter(r => now - r.at < DAY && (r.ids || []).some(id => act0.some(m => m.id === id && m.cond))).length;
  const pr = (() => { try { return priceOf('claude-sonnet-5-6')[0]; } catch { return 3; } })();
  const cost = Math.round(day * LM.tok * 2 * pr / 1e6 * LM.fx); // 승우 + 다인 · 맞은 후보만
  return {
    on: md === 'shadow' ? 2 : 1, pin: +s.pin || 0, pn: +s.pinN || 0, cost,
    mem: [...act0, ...off].map(m => [m.id, m.dir > 0 ? 1 : -1, clean(m.ko, 40), lmCondKey(m.cond), m.ph, Math.round(+m.n || 0), fin(+m.mean) ? Math.round(+m.mean * 100) : null, fin(+m.t) ? Math.round(+m.t * 10) : null, Math.round(+m.e?.[0] || 0), fin(+m.e?.[1]) ? Math.round(+m.e[1] * 100) : null, use(m), m.ph === 'off' ? clean(m.why, 24) : '']),
  };
}
let C = null;
export function lmViewC(cfg = {}, now = Date.now()) {
  const md = lmMode(cfg);
  if (C && C.md === md && now - C.at < LM.memoMs && now >= C.at) return C.v;
  const v = lmSlim(lmView(cfg, now)); C = { at: now, md, v }; return v;
}
const Bn = o => new TextEncoder().encode(JSON.stringify(o)).length;
export function lmSlim(v, max = LM.slim) {
  if (!v || typeof v !== 'object') return null;
  if (!v.on) return { on: 0 };
  const o = { on: v.on, pin: v.pin, pn: v.pn, cost: v.cost, mem: (v.mem || []).slice(0, LM.max + 2).map(a => a.slice()) };
  for (const a of o.mem) a[2] = String(a[2]).slice(0, 40);
  while (Bn(o) > max && o.mem.length) { const i = o.mem.findIndex(a => a[4] === 'off'); o.mem.splice(i >= 0 ? i : o.mem.length - 1, 1); }
  return o;
}
const PH = Object.keys(LM_PH);
export function lmIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const T = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n), nn = v => (v == null || v === '' || !fin(+v) ? null : Math.round(+v));
  const mem = (Array.isArray(x.mem) ? x.mem : []).filter(Array.isArray).slice(0, LM.max + 2).map(a => {
    const [d, b] = String(a[3] || '').split(':'), cond = lmCondOk({ d, b }) ? `${d}:${b}` : '';
    return [T(a[0], 12), +a[1] > 0 ? 1 : -1, T(a[2], 40), cond, PH.includes(a[4]) ? a[4] : 'shadow', Math.max(0, nn(a[5]) || 0), nn(a[6]), nn(a[7]), Math.max(0, nn(a[8]) || 0), nn(a[9]), ['b', 'm'].includes(a[10]) ? a[10] : '', T(a[11], 24)];
  });
  return { on: x.on === 2 ? 2 : 1, pin: Math.max(0, +x.pin || 0), pn: Math.max(0, Math.round(+x.pn || 0)), cost: Math.max(0, Math.round(+x.cost || 0)), mem };
}

// ── 화면 (📌 연구소 메모 카드 · 📚 복기·매도실 시트) ─────────────────────
const pc = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${(Math.abs(v) / 100).toFixed(2)}%`);
const tt = v => (v == null ? '—' : `${v < 0 ? '−' : ''}${(Math.abs(v) / 10).toFixed(1)}`);
const USE_KO = { b: '🎯 유진 크기 · 👔 승우·📝 다인 한 줄', m: '👔 승우·📝 다인 한 줄', '': '보기만 (정해진 말로 못 바꿈)' };
export function lmCardHtml(v, esc = s => String(s), now = Date.now()) {
  if (!v) return '<p class="empty">아직 값이 없어요 (서버 값을 기다리는 중일 수 있어요)</p>';
  if (!v.on) return '<p class="empty">⚙ 연구소 메모 게시판이 꺼져 있어요</p>';
  const out = [];
  if (!v.mem.length) out.push('<p class="empty">아직 붙은 메모가 없어요 (🗣 연구 회의가 끝나면 🔬 은호가 |t| 3↑ 발견을 3개까지 붙여요)</p>');
  for (const [, dir, ko, cond, ph, n, m, t, mn, eff, u, why] of v.mem) {
    const col = ph === 'off' ? '#9a948c' : dir > 0 ? '#1f7a3a' : '#b3261e';
    const st = ph === 'off' ? `떼어짐${why ? ` (${why})` : ''}` : LM_PH[ph];
    out.push(`<div class="lmm" style="border-left:4px solid ${col};padding:2px 8px;margin:6px 0"><b style="color:${col}">${dir > 0 ? '✅ 괜찮다' : '⚠ 주의'}</b> ${esc(ko)} <small class="muted">(${pc(m)} · n ${n} · t ${tt(t)})</small><br><small>${esc(st)} · 맞은 후보 ${mn}${eff != null ? ` · 효과 ${pc(eff)}` : ''} · ${esc(USE_KO[u] ?? USE_KO[''])}</small></div>`);
  }
  const last = v.pin ? (() => { const d = new Date(v.pin + 9 * 3600e3), k = labKst(v.pin).day === labKst(now).day; return `${k ? '' : `${d.toISOString().slice(5, 10).replace('-', '/')} `}${d.toISOString().slice(11, 16)}`; })() : '';
  out.push(`<p class="note"><small>${v.on === 2 ? '⚙ 기록만 (그림자) · ' : ''}${last ? `마지막 붙임 ${last} · ` : ''}예상 +${v.cost}원/일 (맞은 후보 한 줄만) · 메모마다 그림자 먼저 → 🧮 심판 통과하면 실전 · 실전에서 나쁘면 떼어짐 · 3일 (검증됨 7일)</small></p>`);
  return out.join('');
}
// 📚 복기·매도실 시트 아래 붙임
export const lmRvHtml = (v, esc) => { try { return `<section class="ldsec"><h4>📌 연구소 메모 게시판</h4>${lmCardHtml(v, esc)}</section>`; } catch { return ''; } };
// 3D 코르크 판: 쪽지 [dir, 짧은 글, ph] (떼어짐 빼고 3개)
export function lmNotes(v) {
  if (!v || !v.on || !Array.isArray(v.mem)) return [];
  return v.mem.filter(a => a[4] !== 'off').slice(0, LM.max).map(a => [a[1], String(a[2]).slice(0, 18), a[4]]);
}
