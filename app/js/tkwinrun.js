// 🎯 유진 겹침 보너스 · 이긴 매매 키우기 — 엔진 고리 (techrun.js 가 얇게 부름 · 계산은 tkwin.js 순수 함수)
//  저장 'tkWinLog' { st: { cb: 겹침 상태, w: { 묶음: W 상태 } }, cr: 겹침·단독 결과 줄, wr: W 흉내 줄 } · 따라가는 값 길은 저장 안 함 (다시 켜지면 그 보유는 건너뜀)
//  어떤 오류도 매매로 안 던짐
import { TW, TW_FAMS, twComboOf, twCbK, twCbJudge, twWJudge, twAtr, twPlanOf, twSimBase, twSimW, twStat, twTrail } from './tkwin.js';
import { refOk } from './labrf.js';
import { load, save, roWatch } from './store.js';

const fin = Number.isFinite;
let D = null;
export function twLoad() {
  if (D) return D;
  let v = {}; try { v = load(TW.key, {}) || {}; } catch { v = {}; }
  const st = v.st && typeof v.st === 'object' ? v.st : {};
  D = { st: { cb: st.cb && typeof st.cb === 'object' ? st.cb : { mode: 'shadow' }, w: st.w && typeof st.w === 'object' ? st.w : {} }, cr: Array.isArray(v.cr) ? v.cr.filter(r => r && fin(+r.d)) : [], wr: Array.isArray(v.wr) ? v.wr.filter(r => r && fin(+r.b) && fin(+r.w)) : [] };
  return D;
}
export function twReset() { D = null; }
const ro = () => { try { return roWatch(); } catch { return false; } };
export function twSave(d = twLoad()) {
  if (ro()) return;
  d.cr = d.cr.slice(-TW.keep); d.wr = d.wr.slice(-TW.keep * 2);
  try { save(TW.key, { st: d.st, cr: d.cr, wr: d.wr }); } catch { /* 기록만 */ }
}
const rtOf = R => (R.tw ||= { seen: [], T: new Map() });
export const twCbLive = () => twLoad().st.cb.mode === 'live';
export const twWLive = fam => twLoad().st.w?.[fam]?.mode === 'live';

// ── ① 겹침 ───────────────────────────────────────────────────────────
// 걸러짐을 통과해 나온 신호 (techrun 신호 줄 · 되돌림은 확인된 때)
export function twSeen(R, s, fam, now = Date.now()) {
  const T = rtOf(R); if (!s?.m || !fam) return;
  T.seen.push({ id: s.id, fam, m: s.m, at: +s.at || now });
  T.seen = T.seen.filter(x => now - x.at <= TW.seenMs).slice(-300);
}
// 사려는 신호 → { cb: 겹침?, with: 다른 묶음 기술, k: 크기 배수 }
export function twBuyK(R, s, fam, other = 1) {
  const w = twComboOf(rtOf(R).seen, s, fam), cb = w.length > 0;
  return { cb, with: w, k: twCbK(cb, twCbLive(), other) };
}
// 샀으면 그 코인 신호는 다 씀 (한 코인 한 번만)
export function twBought(R, m) { for (const x of rtOf(R).seen) if (x.m === m) x.used = 1; }
// 보유 tk 에 붙일 것: cb 겹침 · cbl 실전 ×1.5 로 삼 · w W 실전 · atr 1분 ATR % · rc 왕복 비용 %
export function twTk(fam, cbx, S, rtc) {
  const atr = twAtr(S);
  return { ...(cbx?.cb ? { cb: 1, ...(cbx.k > 1 ? { cbl: 1 } : {}) } : {}), ...(twWLive(fam) ? { w: 1 } : {}), ...(atr != null ? { atr } : {}), ...(fin(+rtc) ? { rc: Math.round(+rtc * 1e3) / 1e3 } : {}) };
}

// ── ③ W 그림자: 산 뒤 값 길 따라가기 ───────────────────────────────────
export function twOpen(eng, R, pos, now = Date.now()) {
  try {
    if (!pos?.tk || !pos.id) return null;
    const P = twPlanOf(pos, eng.cfg); if (!P) return null;
    const x = { pid: pos.id, m: pos.market, f: pos.tk.fam, i: pos.tk.id, at: +pos.openedAt || now, P, path: [], l: pos.tk.w ? 1 : 0, cl: 0 };
    rtOf(R).T.set(pos.id, x); return x;
  } catch { return null; }
}
export function twTick(eng, R, now = Date.now()) {
  const T = rtOf(R).T; if (!T.size) return 0;
  let n = 0;
  for (const [id, x] of [...T]) {
    const px = +eng.prices?.[x.m];
    if (px > 0 && now >= x.at && (!x.path.length || now - x.path.at(-1)[0] >= TW.sampleMs) && x.path.length < TW.maxSamples) x.path.push([now, px]);
    const end = now - x.at >= x.P.mm * 60e3;
    if (!x.cl && !end) continue;
    const b = twSimBase(x.path, x.P, x.at, end), w = twSimW(x.path, x.P, x.at, end);
    if (!end && !(b && w)) continue;
    T.delete(id);
    if (!b || !w || !x.f) continue;
    const d = twLoad();
    d.wr.push({ f: x.f, i: x.i, m: String(x.m).replace(/^KRW-/, ''), a: x.at, b: b.d, w: w.d, l: x.l, ...(x.P.split ? { s: 1 } : {}), ...(w.wt ? { wt: 1 } : {}), ...(fin(x.x) ? { x: x.x } : {}) });
    n++;
  }
  if (n) twSave();
  return n;
}
// 판 보유 → W 따라가기 표시 · 겹침·단독 결과 줄
export function twClosed(eng, R, pos, r) {
  try {
    const x = rtOf(R).T.get(pos?.id); if (x) { x.cl = 1; x.x = +r?.d; }
    if (!r || r.k || !fin(+r.d)) return null;
    const row = { c: pos.tk?.cb ? 1 : 0, ...(pos.tk?.cbl ? { l: 1 } : {}), d: +r.d, m: r.m, a: r.a, i: r.i };
    const d = twLoad(); d.cr.push(row); twSave(d); return row;
  } catch { return null; }
}

// ── 상태 (techrun 5분 판단과 같이) ─────────────────────────────────────
export function twJudge(eng, now = Date.now()) {
  const d = twLoad(); let ch = false; const ev = [];
  try {
    const { st, ev: e } = twCbJudge(d.st.cb, d.cr, now, P => { try { return refOk('tk:combo', { rows: P.rows, t: P.t, n: P.n, df: P.n - 1 }, { now, ko: '🤝 기술 겹침' }); } catch { return true; } });
    if (JSON.stringify(st) !== JSON.stringify(d.st.cb)) { d.st.cb = st; ch = true; }
    for (const x of e) ev.push(`🤝 겹침 ${x.kind === 'on' ? `실전 ×${TW.cbK}` : '3일 연습으로 되돌림'} · ${x.why}`);
  } catch { /* 다음에 */ }
  for (const f of TW_FAMS) {
    try {
      const { st, ev: e } = twWJudge(d.st.w[f], d.wr, f, now, P => { try { return refOk(`tk:win:${f}`, { rows: P.rows, t: P.t, n: P.n, df: P.n - 1 }, { now, ko: `🏃 이긴 매매 ${f}` }); } catch { return true; } });
      if (JSON.stringify(st) !== JSON.stringify(d.st.w[f] || null) && (d.st.w[f] || st.mode !== 'shadow' || st.from || st.until)) { d.st.w[f] = st; ch = true; }
      for (const x of e) ev.push(`🏃 이긴 매매 키우기(${f}) ${x.kind === 'on' ? '실전' : '3일 연습으로 되돌림'} · ${x.why}`);
    } catch { /* 다음에 */ }
  }
  if (ch) twSave(d);
  for (const line of ev) { try { eng?.ui?.say?.('DESK', `🎯 유진 · ${line}`); } catch { /* 말만 */ } }
  return d.st;
}

// ── 엔진: W 손절선 올림 말 (한 보유 한 종류 한 번 · 예전 '본전으로 올립니다' 말 대신) ────────
export function twInstall(eng) {
  if (!eng || eng.__twOn || typeof eng.exitAct !== 'function') return false;
  eng.__twOn = true;
  const x0 = eng.exitAct;
  eng.exitAct = async function (pos, why, px, was = {}) {
    const k = pos?.tk;
    if (why === 'trail' && k?.w && k.wq) {
      const q = k.wq; delete k.wq; const said = (k.wsd ||= {});
      if ((q === 'be' || q === 'sw') && !said[q]) {
        said[q] = 1;
        const P = twPlanOf(pos, this.cfg), nm = pos.name || String(pos.market).slice(4);
        try { this.ui?.say?.('DESK', q === 'be' ? `🎯 유진 · 🏃 ${nm}: +0.5R 넘어 손절선을 본전+비용으로 올림 (이긴 매매 키우기)` : `🎯 유진 · 🏃 ${nm}: 목표의 80% 넘어 걸린 목표 지정가 취소 → 최고가 아래 ${P ? P.trW : twTrail(0, 0)}% 따라 팔기 (시간 한도 그대로)`); } catch { /* 말만 */ }
      }
      this.save?.();
      return undefined;
    }
    return x0.call(this, pos, why, px, was);
  };
  return true;
}

// ── 카드 ──────────────────────────────────────────────────────────────
export function twView(now = Date.now()) {
  const d = twLoad(), cb = d.st.cb || {}, cbSt = cb.mode === 'live' ? 'l' : now < (+cb.until || 0) ? 'r' : 's';
  const cr = d.cr.filter(r => r.a >= (cb.from || 0)), C = twStat(cr.filter(r => r.c).map(r => r.d)), S = twStat(cr.filter(r => !r.c).map(r => r.d));
  const w = {};
  for (const f of TW_FAMS) {
    const s = d.st.w[f] || {}, rs = d.wr.filter(r => r.f === f && r.a >= (s.from || 0)), st = s.mode === 'live' ? 'l' : now < (+s.until || 0) ? 'r' : 's';
    if (!rs.length && st === 's') continue;
    const sh = rs.filter(r => !r.l), D2 = twStat(rs.map(r => r.w - r.b));
    w[f] = [sh.length, D2.mean, st];
  }
  return { c: [C.n, C.mean, S.mean, cbSt], w };
}
