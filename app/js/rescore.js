// 🧭 v228.202 회의 점수 다시 맞추기 (대표님: "직원별로 실제 결과와 맞는 점수만 살리는 새 계산을 연습으로 · 지금 점수보다 확실히 나을 때만 실전" · 코드 · AI 0원)
//  왜: 점수가 높을수록 결과가 더 좋지 않음. 🎯 기대 수익 관문·🏆 토너먼트는 '거래가 1.5배로 늘 때만' 열림 → '같은 횟수로 더 잘 고르기'가 비어 있었음
//  새 점수: 직원 점수마다 "높게 준 후보가 실제로(xr · 비용 뺌) 더 벌었나"를 봐서 맞은 직원만 남기고 (t ≥ keepT) 능형 회귀로 다시 무게를 정함 (evgate.js evTrain 다시 씀 · 거꾸로 무게는 뺌)
//  고르기: 장 분위기마다 지금 기준을 넘는 비율과 똑같은 비율만 새 점수 위에서부터 → 회의에 올라가는 수는 비슷
//  엿보기 없음: 날짜 d 는 d 시작 1.5시간 전까지 채점된 줄로만 배움 · 하루 요약 sfxDaily (날짜 다시 안 읽음)
//  실전 증명 (지금 점수와 같은 날 짝 비교): 8일↑ · 새 점수 30묶음↑ · 고른 수가 지금의 0.8~1.25배 · 앞뒤 반쪽 모두 나음 · t ≥ barCrit · 새로 들인 것 > 뺀 것 · 2번 연속 · 🧮 심판
//  실전: 기준을 넘었어도 새 점수가 낮으면 보류 · 기준 아래여도 새 점수가 높으면 회의에 (🏆 와 같은 길 · 토론·다인·승우·리스크 팀 그대로 · 처음 5일은 들인 후보 ×0.5)
//  되돌림: 실전 뒤 5일부터 지금 점수보다 낫지 않거나 증명이 풀리면 끔 → 그 뒤 날짜로만 다시 증명
//  🎯 관문·🏆 토너먼트가 열려 있으면 그쪽이 먼저 (관문은 한 번에 하나) · ⚙ reScore 'auto'(기본) · 'shadow' 연습만 · 'off'
import { load, save, storeIssue } from './store.js';
import { preds } from './journal.js';
import { clusterRows } from './numbers.js';
import { dayT, kstDay, barCrit } from './scorebar.js';
import { evRows, evTrain, featOf, liveRow, FEATS, EV } from './evgate.js';
import { refOk } from './labrf.js';

const fin = Number.isFinite, obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const rnd = (v, d) => (+(+v).toFixed(d)) || 0, r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const dayStart = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3;
export const SFX = Object.freeze({ day: 'sfxDaily', st: 'sfxState', md: 'sfxModel', who: Object.freeze(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE', 'Q', 'KNN', 'SQ']), keepT: 1, minNz: 30, regMin: 40,
  trainDays: 30, retrainH: 6, everyMin: 10, dayCap: 2, keep: 180, minDays: 8, minN: 30, nLo: 0.8, nHi: 1.25, minSwap: 8, looks: 2, stageDays: 5, stageX: 0.5 });
export const SFX_KO = Object.freeze({ TARO: '민재 차트', DIANA: '재윤', NOVA: '기찬 뉴스', LEVI: '헌재', VIBE: '영민 분위기', TAPE: '하준 체결', Q: '후보 품질', KNN: '시완 장면', SQ: '스퀴즈' });
export const SFX_MODES = ['auto', 'shadow', 'off'];
export const sfxMode = cfg => (SFX_MODES.includes(cfg?.reScore) ? cfg.reScore : 'auto');
const IX = Object.fromEntries(SFX.who.map(k => [k, FEATS.indexOf(k)])), ON = FEATS.indexOf('RON'), OFF = FEATS.indexOf('ROFF');
const regX = x => (x[ON] ? 'on' : x[OFF] ? 'off' : 'mid');

// ── 배우기 (순수) ─────────────────────────────────────────────────────────
// 직원 하나: 준 점수 ↔ 실제 결과 상관 t (0 아닌 점수가 minNz 개 안 되면 null)
export function sfxStaffT(R, k) {
  const j = IX[k], n = R.length; if (R.filter(r => r.x[j]).length < SFX.minNz) return null;
  let mx = 0, my = 0; for (const r of R) { mx += r.x[j]; my += r.y; } mx /= n; my /= n;
  let sxy = 0, sxx = 0, syy = 0; for (const r of R) { const a = r.x[j] - mx, b = r.y - my; sxy += a * b; sxx += a * a; syy += b * b; }
  if (!(sxx > 0 && syy > 0)) return null;
  const c = sxy / Math.sqrt(sxx * syy); return c * Math.sqrt((n - 2) / Math.max(1e-9, 1 - c * c));
}
export const sfxScore = (m, x) => { let s = 0; for (const [k, w, mu, sd] of m.w) s += w * (x[IX[k]] - mu) / sd; return s; };
export function sfxTrain(rows) {
  const R = clusterRows((rows || []).filter(r => r && fin(r.y)), EV.clusterMin); if (R.length < EV.minTrain) return null; // 같은 코인 60분 안은 한 번 (겹친 결과로 t 가 부풀지 않게)
  const ts = Object.fromEntries(SFX.who.map(k => [k, r2(sfxStaffT(R, k))]));
  let keep = SFX.who.filter(k => ts[k] != null && ts[k] >= SFX.keepT), m = null;
  while (keep.length) { // 함께 볼 때 거꾸로인 무게는 빼고 다시
    m = evTrain(R, { drop: FEATS.filter(f => !keep.includes(f)) }); if (!m) return null;
    const ok = keep.filter(k => m.w[IX[k]] > 0); if (ok.length === keep.length) break; keep = ok;
  }
  const out = { n: R.length, ts, w: keep.map(k => [k, m.w[IX[k]], m.mu[IX[k]], m.sd[IX[k]]]), c: {} };
  if (!out.w.length) return out; // 맞은 직원이 하나도 없음 → 지금 점수 그대로
  for (const g of ['on', 'mid', 'off']) { // 지금 기준과 같은 비율이 넘는 선 (표본이 적은 분위기는 지금 기준 그대로)
    const G = R.filter(r => regX(r.x) === g); if (G.length < SFX.regMin) continue;
    const k = G.filter(r => r.pass).length; out.c[g] = k ? G.map(r => sfxScore(out, r.x)).sort((a, b) => b - a)[k - 1] : null;
  }
  return out;
}
// 새 점수로 고르나 (순수): 모델·선이 없으면 지금 기준 그대로
export function sfxPick(m, x, pass) {
  const g = regX(x); if (!m?.w?.length || !Object.hasOwn(m.c || {}, g)) return !!pass;
  return m.c[g] == null ? false : sfxScore(m, x) >= m.c[g] - 1e-9;
}

// ── 하루 요약 (순수) ──────────────────────────────────────────────────────
const cell = rs => { const C = clusterRows(rs, EV.clusterMin); return [C.length, rnd(C.reduce((a, r) => a + r.y, 0), 4), C.filter(r => r.y > 0).length]; };
export function sfxDay(rows, d) {
  const day = rows.filter(r => r.d === d && fin(r.y)); if (!day.length) return null;
  const end = dayStart(d) - EV.gapH * 3600e3, from = dayStart(d) - SFX.trainDays * 864e5, m = sfxTrain(rows.filter(r => r.t < end && r.t >= from));
  if (!m) return null; // 배울 줄이 모자란 날은 비교하지 않음
  const P = day.map(r => ({ ...r, nw: sfxPick(m, r.x, r.pass) }));
  return { b: cell(P.filter(r => r.pass)), n: cell(P.filter(r => r.nw)), a: cell(P.filter(r => r.nw && !r.pass)), h: cell(P.filter(r => !r.nw && r.pass)), k: m.w.length };
}
const good = x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && ['b', 'n', 'a', 'h'].every(k => Array.isArray(x[k]));
// 닫힌 날만 · 날짜 순 · 채점 중이면 멈춤 · 한 번에 dayCap 일
export function sfxRoll(list, days, last, now, cap = SFX.dayCap) {
  const rows = evRows(list), today = kstDay(now), ks = [...new Set(rows.map(r => r.d))].sort(), out = [...(days || []).filter(good)]; let L = last || null, n = 0, more = false;
  if (!L) { if (!ks.length) return { days: out, last: null, more }; L = ks[0]; } // 가장 오래된 날은 잘렸을 수 있어 비교에서 뺌
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    if (n >= cap) { more = true; break; }
    if (rows.some(r => r.d === d && r.pend) && now < dayStart(d) + 864e5 + EV.waitH * 3600e3) { more = true; break; }
    const r = sfxDay(rows, d); if (r) out.push({ d, ...r }); L = d; n++;
  }
  return { days: out.slice(-SFX.keep), last: L, more };
}

// ── 증명 (순수) ───────────────────────────────────────────────────────────
const sum = (R, k) => { const c = R.reduce((a, x) => [a[0] + x[k][0], a[1] + x[k][1], a[2] + x[k][2]], [0, 0, 0]); return { n: c[0], m: c[0] ? r3(c[1] / c[0]) : null, win: c[0] ? Math.round(c[2] / c[0] * 100) : null }; };
export function sfxProof(days, from = null) {
  const R = (days || []).filter(x => good(x) && (!from || x.d > from)), P = R.filter(x => x.b[0] > 0 && x.n[0] > 0), ds = P.map(x => x.n[1] / x.n[0] - x.b[1] / x.b[0]);
  const T = dayT(ds), h = Math.floor(ds.length / 2), av = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), h1 = av(ds.slice(0, h)), h2 = av(ds.slice(h));
  const b = sum(R, 'b'), n = sum(R, 'n'), a = sum(R, 'a'), o = sum(R, 'h'), crit = r2(barCrit(T.B));
  const ok = T.B >= SFX.minDays && n.n >= SFX.minN && n.n >= SFX.nLo * b.n && n.n <= SFX.nHi * b.n && T.m > 0 && T.t != null && T.t >= crit && h1 > 0 && h2 > 0 && n.m > b.m && a.n >= SFX.minSwap && o.n >= SFX.minSwap && a.m > o.m;
  return { D: T.B, diff: r3(T.m), t: r2(T.t), crit, b, n, a, h: o, ok: !!ok };
}
export function sfxStep(s0, days, last, now = Date.now(), mode = 'auto', ref = refOk) {
  const s = { ...obj(s0) }; if (!last || s.seen === last) return { s, change: null };
  s.seen = last; const live = s.live === 1; let change = null;
  if (!live || mode !== 'auto') {
    if (live) Object.assign(s, { live: 0, up: 0 }); // ⚙ 연습만으로 바꿈 → 다시 켜면 처음부터 2번 확인
    const p = sfxProof(days, s.cut || null); s.up = p.ok ? Math.min(SFX.looks, (s.up || 0) + 1) : 0;
    if (mode === 'auto' && s.up >= SFX.looks && ref('reScore', { t: p.t, df: p.D - 1, n: p.n.n }, { ko: '🧭 회의 점수 다시 맞추기', now })) { Object.assign(s, { live: 1, from: last, at: now, up: 0 }); change = { k: 'open', p }; }
  } else {
    const all = sfxProof(days, s.cut || null), aft = sfxProof(days, s.from), bad = aft.D >= SFX.stageDays && !(aft.diff > 0);
    if (bad || !(all.diff > 0)) { Object.assign(s, { live: 0, cut: last, up: 0, at: now }); change = { k: 'close', p: bad ? aft : all }; }
    else if (!s.full && aft.D >= SFX.stageDays) { s.full = 1; change = { k: 'full', p: aft }; }
  }
  if (change?.k === 'open' || change?.k === 'close') delete s.full;
  return { s, change };
}

// ── 저장 · 틱 (매매하는 앱만) ──────────────────────────────────────────────
export const sfxDays = () => { try { const v = load(SFX.day, []); return Array.isArray(v) ? v.filter(good) : []; } catch { return []; } };
export const sfxState = () => { try { return obj(load(SFX.st, null)); } catch { return {}; } };
export const sfxModel = () => { try { const m = obj(load(SFX.md, null)); return Array.isArray(m.w) && m.w.every(x => Array.isArray(x) && IX[x[0]] >= 0 && x.slice(1).every(fin) && x[3] > 0) ? m : null; } catch { return null; } };
export function sfxTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = sfxMode(cfg); if (mode === 'off' || (!list && (storeIssue.bad?.preds || storeIssue.bigHold))) return null;
  const st = sfxState(), today = kstDay(now), m0 = sfxModel(), due = !m0 || !fin(m0.at) || now < m0.at || now - m0.at >= SFX.retrainH * 3600e3; let change = null;
  if (st.chk === today && !due) return null;
  const L = list || preds();
  if (due) { const m = sfxTrain(evRows(L).filter(r => fin(r.y) && r.t <= now && r.t >= now - SFX.trainDays * 864e5)); save(SFX.md, m ? { ...m, at: now } : { at: now, n: 0, w: [], c: {}, ts: {} }); }
  if (st.chk !== today) {
    const R = sfxRoll(L, sfxDays(), st.last, now); save(SFX.day, R.days); st.last = R.last;
    if (!R.more) { const x = sfxStep(st.g, R.days, R.last, now, mode); st.g = x.s; change = x.change; st.chk = today; if (change) st.hist = [{ at: now, k: change.k, d: change.p.diff }, ...(Array.isArray(st.hist) ? st.hist : [])].slice(0, 20); }
    save(SFX.st, st);
  }
  return { change };
}
export const sfxLive = (cfg, st = sfxState()) => sfxMode(cfg) === 'auto' && st.g?.live === 1;
export const sfxSize = (st = sfxState()) => (st.g?.full ? 1 : SFX.stageX);
export const sfxPhase = cfg => (sfxMode(cfg) === 'off' ? 'off' : sfxLive(cfg) ? 'live' : 'shadow');
export function sfxProg(cfg) { if (sfxMode(cfg) === 'off') return null; const p = sfxProof(sfxDays(), sfxState().g?.cut || null); return { n: p.n.n, need: SFX.minN, d: p.D, dNeed: SFX.minDays, t: p.t, tNeed: p.D >= 2 ? p.crit : null, m: p.diff, mNeed: 0, noEta: 1 }; }
// 회의 ctx.pickGate 모양 (🏆 와 같음) · 실전이 아니거나 모델이 없으면 null = 지금 점수 그대로
export function sfxBoard(cfg, board, { need, needBase, btc15 = null, now = Date.now(), m = sfxModel(), st = sfxState() } = {}) {
  if (!sfxLive(cfg, st) || !m?.w?.length || !fin(m.at) || now - m.at > 2 * 864e5) return null;
  const map = new Map();
  for (const b of board || []) {
    if (!b || b.ai0 || b.pre || !fin(b.total)) continue;
    const pass = b.total >= need, p = sfxPick(m, featOf(liveRow(b, null, { /* 쓰는 칸(직원 점수·품질·장면·스퀴즈)은 모두 점수판 줄에 있음 */ need, needBase, btc15, now })), pass);
    map.set(b.market, { pick: p ? 1 : 0, act: p ? (pass ? null : 'in') : (pass ? 'hold' : null) });
  }
  return { map, w: 'rs', ko: '🧭 다시 맞춘 점수', open: true, mode: 'auto', size: sfxSize(st) };
}
export const sfxSay = c => (c.k === 'open' ? `🧭 다시 맞춘 회의 점수가 증명됐어요 (${c.p.D}일 · 지금 점수보다 평균 +${c.p.diff}%p · t ${c.p.t}) → 이제 이 점수로 골라요. 처음 ${SFX.stageDays}일은 새로 들인 후보 절반 크기`
  : c.k === 'full' ? `🧭 다시 맞춘 점수 시험 기간 끝 (지금 점수보다 +${c.p.diff}%p) → 보통 크기` : `🧭 다시 맞춘 점수가 이제 더 낫지 않아요 (${c.p.diff}%p) → 예전 점수로 되돌림`);
// 엔진에 붙이기 (바깥에서 감쌈 · 실패하면 예전 그대로)
export function sfxInstall(eng, { on = () => true } = {}) {
  if (!eng || eng._sfx) return; eng._sfx = 1; let at = 0, src = '';
  const tick0 = eng.tnTick, gate0 = eng.pickGateFor, live0 = eng.pickLive, size0 = eng.pickSizeX;
  eng.tnTick = function (...a) { const r = tick0?.apply(this, a);
    try { const now = Date.now(); if (on() && (now - at >= SFX.everyMin * 60e3 || now < at)) { at = now; const c = sfxTick(this.cfg, now)?.change; if (c) this.ui?.say?.('ZEN', sfxSay(c)); } } catch { /* 기록만 */ } return r; };
  eng.pickGateFor = function (...a) { const g = gate0?.apply(this, a) || null;
    return (board, regime, need, needBase, evg) => { const x = g ? g(board, regime, need, needBase, evg) : null; if (x) { src = 'tn'; return x; }
      try { if (evg?.open || this.evLive?.()) return null; const y = sfxBoard(this.cfg, board, { need, needBase, btc15: this.btc15?.() ?? null }); if (y) src = 'rs'; return y; } catch { return null; } }; };
  eng.pickLive = function (...a) { if (src !== 'rs') return live0?.apply(this, a) ?? false; try { return sfxLive(this.cfg); } catch { return false; } };
  eng.pickSizeX = function (...a) { if (src !== 'rs') return size0?.apply(this, a) ?? 1; try { return sfxSize(); } catch { return SFX.stageX; } };
}

// ── 카드 (기록 탭) ────────────────────────────────────────────────────────
const pc = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`), cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
export function sfxCard(cfg, esc = s => String(s), srv = false) {
  if (sfxMode(cfg) === 'off') return '<p class="empty">⚙ 설정에서 꺼져 있어요.</p>';
  const m = sfxModel(), st = sfxState(), p = sfxProof(sfxDays(), st.g?.cut || null), live = sfxLive(cfg, st);
  if (!m && !p.D) return `<p class="note">아직 계산 전이에요${srv ? ' · 서버 앱이 새 버전이 되면 채워져요' : ''}</p>`;
  const ts = obj(m?.ts), on = new Set((m?.w || []).map(x => x[0])), S = [...on].map(k => SFX_KO[k]), rev = SFX.who.filter(k => !on.has(k) && ts[k] != null && ts[k] <= -SFX.keepT).map(k => SFX_KO[k]), no = SFX.who.filter(k => !on.has(k) && !(ts[k] <= -SFX.keepT && ts[k] != null)).map(k => SFX_KO[k]);
  const row = (ko, c) => `<tr><td>${ko}</td><td>${c.n}번</td><td class="${cl(c.m)}">${pc(c.m)}</td><td>${c.win == null ? '—' : `${c.win}%`}</td></tr>`;
  return `<p><b>${live ? `✅ 실전${st.g?.full ? '' : ' (시험 기간 · 새로 들인 후보 ×0.5)'}` : '🧪 연습 중 (매매는 지금 점수 그대로)'}</b></p>`
    + (m?.n ? `<p class="note">✅ 결과와 맞은 점수: ${esc(S.join(' · ') || '아직 없음')}<br>❌ 거꾸로였던 점수: ${esc(rev.join(' · ') || '없음')}<br>➖ 아직 모름: ${esc(no.join(' · ') || '없음')}<br>후보 ${m.n}개로 배움</p>` : `<p class="note">배울 후보가 ${EV.minTrain}개 모이면 시작해요</p>`)
    + `<table class="sb"><tr><th>고르는 방법</th><th>후보</th><th>평균</th><th>이긴 비율</th></tr>${row('지금 점수', p.b)}${row('<b>다시 맞춘 점수</b>', p.n)}${row('새로 들였을 후보', p.a)}${row('뺐을 후보', p.h)}</table>`
    + `<p class="note">${live ? '' : `실전까지: ${p.D}/${SFX.minDays}일 · 후보 ${p.n.n}/${SFX.minN}번 · 지금보다 ${p.diff == null ? '—' : `${pc(p.diff)}p`} · 확실한 정도 ${p.t ?? '—'}${p.D >= 2 ? `/${p.crit}` : ''}<br>`}그날 전 기록으로만 배워서 비교해요 (비용 뺌). 고르는 횟수는 지금과 비슷하게 맞춰요. 더 낫다고 꼭 플러스인 건 아니에요.</p>`;
}
