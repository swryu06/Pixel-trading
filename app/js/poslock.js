// 🔒 v228.66 보유 이익 잠금 (엔진 고리 · 채점 · 배우기 · 되돌림 · 📋 한 줄)
//  잠금 자체는 risk.js (checkExit → plStep · 올리기만 · 팔지 않음) · 여기는 엔진 본문을 안 바꾸고 main.js 가 plInstall(engine) 로 고리만 닮
//  · 잠금만 올린 'trail' → 예전 본전 말(수익이 손절 폭만큼…) 대신 🔒 한 줄 · 저장
//  · 판 뒤 1분봉으로 채점: 실제로 판 값 vs 잠금이 없었다면 (잠금 전 손절선 · 목표 · 시간 한도) → 지킨 %·원
//  · b 목표 잠금 (x, y) 9칸 그림자: 같은 길을 칸마다 다시 걸어 봄 → 30건↑ · 줄인 평균 > 0 · t > 1 일 때만 가장 나은 칸으로 바꿈
//  · 되돌림: b·c 가 손절선을 실제로 올린 최근 20번 (잠금 − 안 잠금) 합 < 0 → 그 몫만 3일 그림자 (한 줄)
import { load, save } from './store.js';
import { PL, PLX, plMode, plOk, roundTripPct, exitRules, plSnap } from './risk.js';
import { replayAdj, rpMinN, rpT } from './rpadj.js'; // ⏩ v228.69 과거 기록 검사
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (새 칸으로 바꿀 때만 · 기본 칸으로 돌리기는 안 막음)

export const PLK = Object.freeze({ key: 'posLock', keep: 200, gridKeep: 300, waitMin: 2, maxAgeMin: 190, minN: 30, shrinkK: 10, tMin: 1, revN: 20, offDays: 3, xs: [0.6, 0.7, 0.8], ys: [0.3, 0.5, 0.7], everyMs: 60e3 });
const fin = Number.isFinite, r3 = x => Math.round(x * 1000) / 1000, r4 = x => Math.round(x * 1e4) / 1e4;
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const K_KO = { a: '본전 보호', b: '목표 잠금', c: '막판 본전' };
export const cellOf = (x, y) => `${x},${y}`;

export function plLoad() {
  try { const v = load(PLK.key, null); if (v && typeof v === 'object') return { q: Array.isArray(v.q) ? v.q : [], rows: Array.isArray(v.rows) ? v.rows : [], grid: Array.isArray(v.grid) ? v.grid : [], off: v.off && typeof v.off === 'object' ? v.off : {}, best: v.best && fin(+v.best.x) && fin(+v.best.y) ? v.best : null, ...(v.said ? { said: v.said } : {}) }; } catch { /* 새로 */ }
  return { q: [], rows: [], grid: [], off: {}, best: null };
}
export function plSave(v) {
  try { for (const [k, n] of [['rows', PLK.keep], ['grid', PLK.gridKeep], ['q', 60]]) if (v[k].length > n) v[k].splice(0, v[k].length - n); save(PLK.key, v); } catch { /* 기록만 */ }
  return v;
}
// 지금 쓸 x·y · b·c 실전/그림자 (설정 'shadow' 면 모두 그림자 · 되돌림 3일)
export function plSync(cfg, now = Date.now(), v = plLoad()) {
  const b = v.best; PLX.x = b ? +b.x : PL.x; PLX.y = b ? +b.y : PL.y;
  for (const p of ['b', 'c']) PLX[p] = +v.off?.[p] > now ? 'shadow' : 'on';
  return { mode: plMode(cfg), x: PLX.x, y: PLX.y, b: PLX.b, c: PLX.c };
}

// ── 1분봉 길 걷기 (같은 규칙 · 손절 먼저 · 목표 · 시간 끝은 마지막 종가) → 판 값
//  o: { e, from, stop, tg, end, be, rt, lock: null | { x, y, a, b, c, lim, open }, sn?, cf? }
//  🔧 v228.66 검사 2: sn(보유 모습)·cf(비용·시간 손절 설정)가 있으면 예전 규칙(exitRules · 잠금 끔)도 봉마다 같이 돌림
//   (1R·beR 본전 · ⚡ 20분 점검·추적 · 60분 정리 · 스윙 0.5R 시간 손절) → '안 잠갔다면'도 실제처럼 · 없으면(예전 줄) 손절선 그대로
const PH_W = Object.freeze({ phase: 'trade' });
const OUT = new Set(['target', 'partial']), STOPW = new Set(['stop', 'hard', 'close']);
export function plWalk(bars, o) {
  let stop = +o.stop, mx = 0, last = null;
  const L = o.lock, cost = o.e * PL.costK * (o.rt || 0) / 100, R = Math.max(0, o.e - (o.s0 || o.stop));
  const p = o.sn && typeof o.sn === 'object' ? { ...JSON.parse(JSON.stringify(o.sn)), stop, stopHi: stop } : null;
  const cf = p ? { feePct: 0.04, slippagePct: 0.05, ...(o.cf || {}), posLock: 'off', fakeDropStop: 'off', wickConfirm: 'off' } : null;
  for (const k of bars) {
    if (k.t + 60e3 <= o.from) continue;
    if (k.t >= o.end) break;
    if (k.l <= stop) return { px: Math.min(stop, k.o), why: 'stop', t: k.t };
    if (p) { // 예전 규칙: 고가 → 종가 순서로 (손절은 위에서 저가로 먼저)
      for (const [px, t] of [[k.h, k.t + 30e3], [k.c, k.t + 60e3]]) {
        p.stop = stop; p.stopHi = stop;
        let w = ''; try { w = exitRules(p, px, PH_W, cf, t); } catch { w = ''; }
        if (p.stop > stop) stop = p.stop;
        if (w && w !== 'trail') return { px: OUT.has(w) ? Math.min(px, +p.target || px) : STOPW.has(w) ? stop : k.c, why: w, t: k.t }; // 시간 정리 등은 그 봉 종가 (고가로 팔았다고 치지 않음) · 📈 반 익절은 목표가 전량으로 셈
      }
    } else if (o.tg > 0 && k.h >= o.tg) return { px: o.tg, why: 'target', t: k.t };
    mx = Math.max(mx, k.h); last = k;
    if (L) { // 봉 끝 값으로 잠금 (실전처럼 올리기만 · 지금 값 − 버퍼 위로는 안 올림)
      const cap = k.c * (1 - PL.bufPct / 100); let s = 0;
      if (L.a && mx >= o.e + Math.max(PL.beR * R, cost)) s = Math.max(s, o.be);
      if (L.b && o.tg > o.e && mx >= o.e + L.x * (o.tg - o.e)) s = Math.max(s, o.be, o.e + L.y * (mx - o.e));
      if (L.c && L.lim > 0 && k.t + 60e3 >= L.open + (L.lim - PL.lateMin) * 60e3 && k.t + 60e3 <= L.open + L.lim * 60e3 && k.c >= o.e * (1 + (o.rt || 0) / 100)) s = Math.max(s, o.be);
      s = Math.min(s, cap); if (s > stop) stop = s;
    }
  }
  return last ? { px: last.c, why: 'end', t: last.t } : null;
}
const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);

// 판 때 줄 (wallClose 고리에서 · 일지 trade 에 pl 도 붙임)
export function plQueue(pos, trade, cfg, now = Date.now(), v = plLoad()) {
  if (!pos || !(pos.entry > 0) || !trade || !(+trade.exit > 0)) return null;
  if (!plOk(pos, cfg)) return null;
  const pl = pos.pl || {}, rt = roundTripPct(cfg), lim = pos.scalp ? +pos.maxMin || 60 : +pos.tp3?.maxMin || (cfg.timeStopMin > 0 ? +cfg.timeStopMin : 0);
  const be = pos.entry * (1 + Math.max(rt, +pos.beLvl > rt ? +pos.beLvl : 0) / 100), o = +pos.openedAt || now;
  const it = { pid: String(pos.id || ''), m: pos.market, e: +pos.entry, x: +trade.exit, q: +pos.qty || 0, o, c: now, end: lim > 0 ? o + lim * 60e3 : now + 60 * 60e3, lim, tg: +pos.target || 0, s0: +(pos.initStop || pos.stop), be: r4(be), rt,
    ...(pl.t1 ? { lk: { base: +pl.base, t1: +pl.t1, ka: pl.ka ? 1 : 0, kb: pl.kb ? 1 : 0, kc: pl.kc ? 1 : 0, n: +pl.n || 0, s: +pl.s, x: +pl.x || PLX.x, y: +pl.y || PLX.y } } : {}),
    ...(pl.sh && Object.keys(pl.sh).length ? { sh: pl.sh } : {}),
    ...(pl.sn ? { sn: pl.sn } : {}), s1: plSnap({ ...pos, checked: false, peak: null, ran: false, extendUntil: 0, partialDone: false, xh: undefined }, +(pos.initStop || pos.stop)), // 🔧 검사 2: 예전 규칙 다시 걷기 (잠그기 직전 · 처음 산 때)
    cf: { feePct: +cfg.feePct, slippagePct: +cfg.slippagePct, timeStopMin: +cfg.timeStopMin || 0, partialTakePct: +cfg.partialTakePct || 0 } };
  if (pl.t1) trade.pl = { k: pl.k, n: +pl.n || 0, ...(pl.kb ? { b: 1 } : {}), ...(pl.kc ? { c: 1 } : {}) };
  v.q.push(it); plSave(v);
  return it;
}

// 줄 하나 채점 (bars 받은 뒤) → { row?, grid? }
export function plGrade(it, bars, now = Date.now()) {
  if (!bars.length || bars[0].t > it.o + 60e3) return { drop: '봉 모자람' };
  const base = { e: it.e, tg: it.tg, end: Math.max(it.end, it.c), be: it.be, rt: it.rt, s0: it.s0 }, out = {};
  const act = (it.x / it.e - 1) * 100;
  // 실전 줄: 잠금이 실제로 손절선을 올림 → 실제 − 안 잠금 (잠금 전 손절선으로 그 뒤를 걸음)
  if (it.lk) {
    const w = plWalk(bars, { ...base, from: it.lk.t1, stop: it.lk.base, lock: null, ...(it.sn ? { sn: it.sn, cf: it.cf } : {}) });
    if (w) { const d = r3((it.x - w.px) / it.e * 100); out.row = { at: now, d: kst(it.c), pid: it.pid, m: it.m, kb: it.lk.kb, kc: it.lk.kc, ka: it.lk.ka, dp: d, krw: Math.round((it.x - w.px) * it.q), act: r3(act), live: 1 }; }
  } else if (it.sh) { // 그림자 줄 (몫이 그림자였음): 잠갔다면 − 실제
    out.rows = []; // 🔧 검사 4: 몫마다 한 줄 (a 도 a 를 켜고 걸음)
    for (const p of ['b', 'c', 'a']) {
      const sh = it.sh[p]; if (!sh) continue;
      const w = plWalk(bars, { ...base, from: +sh.t, stop: +sh.b || it.s0, lock: { a: p === 'a' ? 1 : 0, b: p === 'b' ? 1 : 0, c: p === 'c' ? 1 : 0, x: PLX.x, y: PLX.y, lim: it.lim, open: it.o }, ...(sh.sn ? { sn: sh.sn, cf: it.cf } : {}) });
      if (w) out.rows.push({ at: now, d: kst(it.c), pid: it.pid, m: it.m, ['k' + p]: 1, dp: r3((w.px - it.x) / it.e * 100), krw: Math.round((w.px - it.x) * it.q), act: r3(act), sh: 1 });
    }
    if (out.rows.length) out.row = out.rows[0]; else delete out.rows;
  }
  // b 칸 그림자: 처음부터 같은 길을 칸마다 (a·c 는 그대로 켬)
  const g = {};
  for (const x of PLK.xs) for (const y of PLK.ys) { const w = plWalk(bars, { ...base, from: it.o, stop: it.s0, lock: { a: 1, b: 1, c: 1, x, y, lim: it.lim, open: it.o }, ...(it.s1 ? { sn: it.s1, cf: it.cf } : {}) }); if (w) g[cellOf(x, y)] = r3((w.px / it.e - 1) * 100); }
  if (Object.keys(g).length === PLK.xs.length * PLK.ys.length) out.grid = { at: now, pid: it.pid, m: it.m, g, act: r3(act) };
  return out;
}

// 칸 고르기: 지금 칸 대비 차이의 줄인 평균 > 0 · t > 1 · 30건↑ 일 때만
export function plPick(grid, cur = { x: PLX.x, y: PLX.y }, a = replayAdj('posLock')) { // ⏩ v228.69 a: 과거 기록 검사 조정
  const rows = grid.filter(r => r?.g), n = rows.length, ck = cellOf(cur.x, cur.y), minN = rpMinN(PLK.minN, a), tMin = rpT(PLK.tMin, a);
  if (n < minN) return { n, why: `그림자 ${n}/${minN}건` };
  let best = null;
  for (const x of PLK.xs) for (const y of PLK.ys) {
    const k = cellOf(x, y); if (k === ck) continue;
    const ds = rows.map(r => r.g[k] - r.g[ck]).filter(fin); if (ds.length < minN) continue;
    const m = ds.reduce((s, d) => s + d, 0) / ds.length, sd = Math.sqrt(ds.reduce((s, d) => s + (d - m) ** 2, 0) / Math.max(1, ds.length - 1)), t = sd > 1e-9 ? m / (sd / Math.sqrt(ds.length)) : 0;
    const ms = m * ds.length / (ds.length + PLK.shrinkK);
    if (ms > 0 && t > tMin && (!best || ms > best.ms)) best = { x, y, ms: r4(ms), t: +t.toFixed(2), n: ds.length };
  }
  return best ? { n, best, why: `x ${best.x} · y ${best.y} 이 지금(${ck})보다 평균 +${best.ms}%p (t ${best.t})` } : { n, why: `지금 칸(${ck})보다 확실히 나은 칸 없음` };
}
// ⏩ 과거 나쁨: 이미 고른 칸도 엄한 t 를 넘었어야 계속 (고를 때 t · 또는 그 뒤 줄에서 고른 칸 − 기본 칸) · 아니면 기본 칸으로 (줄은 그대로 둠)
export function plReplayChk(v, a = replayAdj('posLock'), now = Date.now()) {
  const b = v?.best; if (a?.vd !== 'bad' || !b) return null;
  const tMin = rpT(PLK.tMin, a), minN = rpMinN(PLK.minN, a);
  if (fin(+b.t) && +b.t > tMin) return null;
  const kb = cellOf(+b.x, +b.y), k0 = cellOf(PL.x, PL.y);
  if (kb === k0) return null;
  const ds = (v.grid || []).filter(r => r?.g).map(r => r.g[kb] - r.g[k0]).filter(fin);
  if (ds.length >= minN) {
    const m = ds.reduce((q, d) => q + d, 0) / ds.length, sd = Math.sqrt(ds.reduce((q, d) => q + (d - m) ** 2, 0) / Math.max(1, ds.length - 1)), t = sd > 1e-9 ? m / (sd / Math.sqrt(ds.length)) : 0;
    if (m > 0 && t > tMin) { b.t = +t.toFixed(2); return null; }
  }
  delete v.best; v.rpOff = now;
  return { x: +b.x, y: +b.y, tMin };
}
// 되돌림 판정: b·c 가 손절선을 실제로 올린 최근 20번 → 몫별 합 < 0 이면 그 몫 3일 그림자
export function plRevert(v, now = Date.now()) {
  const out = [];
  for (const p of ['b', 'c']) {
    if (+v.off?.[p] > now) continue;
    const last = v.rows.filter(r => r.live && (r.kb || r.kc) && +r.at > (+v.off?.['a' + p] || 0)).slice(-PLK.revN); // 지난 되돌림 뒤 새 증거만
    if (last.length < PLK.revN) continue;
    const rs = last.filter(r => r['k' + p]); if (!rs.length) continue;
    const sum = r3(rs.reduce((s, r) => s + (+r.dp || 0), 0));
    if (sum < 0) { v.off = { ...(v.off || {}), [p]: now + PLK.offDays * 86400e3, ['a' + p]: now }; out.push({ p, sum, n: rs.length }); }
  }
  return out;
}
// 📋 장치 현황판 한 줄 셈 (오늘 잠금 수 · 오늘 지킨 원 · 최근 20번 합 %)
export function plSum(now = Date.now(), v = plLoad(), day = null) {
  const td = kst(now), live = v.rows.filter(r => r.live), today = live.filter(r => r.d === td), l20 = live.slice(-PLK.revN);
  const n = Math.max(today.length, +day?.plN || 0); // 오늘 잠근 수 (엔진 하루 장부는 날마다 새로 · 없으면 채점된 수)
  return { n, krw: today.reduce((s, r) => s + (+r.krw || 0), 0), s20: r3(l20.reduce((s, r) => s + (+r.dp || 0), 0)), n20: l20.length, x: PLX.x, y: PLX.y, b: PLX.b, c: PLX.c };
}
export const plIn = x => (x && typeof x === 'object' && fin(+x.n) ? { n: Math.max(0, Math.round(+x.n)), krw: Math.round(+x.krw || 0), s20: fin(+x.s20) ? +x.s20 : 0, n20: Math.max(0, Math.round(+x.n20 || 0)), x: fin(+x.x) ? +x.x : PL.x, y: fin(+x.y) ? +x.y : PL.y, b: x.b === 'shadow' ? 'shadow' : 'on', c: x.c === 'shadow' ? 'shadow' : 'on' } : null);
export function plLine(x, cfg = {}) {
  const v = plIn(x); if (!v) return '';
  const md = plMode(cfg), sg = n => (n >= 0 ? '+' : '') + n;
  return `🔒 보유 이익 잠금: 오늘 ${v.n}번 · 지킨 금액 ${sg(v.krw.toLocaleString('ko-KR'))}원 · 최근 ${v.n20 || 20}번 합 ${sg(v.s20)}%`
    + (md === 'off' ? ' · 꺼짐' : md === 'shadow' ? ' · 그림자' : `${v.b === 'shadow' ? ' · 목표 잠금 3일 그림자' : ''}${v.c === 'shadow' ? ' · 막판 본전 3일 그림자' : ''}`) + ` · 목표 ${Math.round(v.x * 100)}% 넘으면 ${Math.round(v.y * 100)}% 지킴`;
}
export function plHtml(x, cfg = {}, esc = s => String(s)) { try { const t = plLine(x, cfg); return t ? `<p class="note">${esc(t)}</p>` : ''; } catch { return ''; } }

// ── 엔진 고리 (main.js · 서버 페이지도 같은 main.js) · 어떤 오류도 매매로 안 던짐
export function plInstall(eng) {
  if (!eng || eng.__plOn || typeof eng.exitAct !== 'function') return false;
  eng.__plOn = true;
  try { plSync(eng.cfg); } catch { /* 기본값 */ }
  const x0 = eng.exitAct;
  eng.exitAct = async function (pos, why, px, was = {}) {
    const pl = pos?.pl;
    if (why === 'trail' && pl?.fresh) {
      delete pl.fresh;
      if (!pl.cnt) { pl.cnt = 1; try { this.st.day.plN = (+this.st.day.plN || 0) + 1; } catch { /* 셈만 */ } } // 🔧 검사 3: 오늘 n번 = 잠근 보유 수 (올릴 때마다 아님)
      if (pl.only) { // 잠금만 올림: 예전 본전 말·표시(beDone) 없이 🔒 한 줄
        delete pl.only;
        try { plSay(this, pos, px); } catch { /* 말만 */ }
        this.save?.();
        return undefined;
      }
    }
    return x0.call(this, pos, why, px, was);
  };
  const w0 = eng.wallClose;
  eng.wallClose = function (pos, trade, ...a) {
    try { plQueue(pos, trade, this.cfg); } catch { /* 채점 줄만 */ }
    return typeof w0 === 'function' ? w0.call(this, pos, trade, ...a) : undefined;
  };
  const t0 = eng.tick;
  if (typeof t0 === 'function') eng.tick = async function (...a) {
    try { return await t0.apply(this, a); } finally { try { plTick(this).catch(() => {}); } catch { /* 채점만 */ } }
  };
  return true;
}
// 🔒 한 줄 (같은 보유 같은 종류는 한 번 · b 는 처음 잠글 때만)
export function plSay(eng, pos, px) {
  const pl = pos.pl || {}, said = (pl.said ||= {});
  if (said[pl.k]) return false; said[pl.k] = 1;
  const f = n => Math.round(n).toLocaleString('ko-KR'), g = ((pos.stop / pos.entry - 1) * 100).toFixed(2);
  const why = pl.k === 'b' ? `목표까지 ${Math.round((+pl.x || PLX.x) * 100)}% 넘게 올라 최고 수익의 ${Math.round((+pl.y || PLX.y) * 100)}%를 지킴` : pl.k === 'c' ? '시간 한도 10분 전 · 수익 중이라 본전은 지킴' : '수익이 손절 폭(또는 비용 2.5배)만큼 나서 본전(비용 포함)';
  eng.ui?.say?.('WATCH', `🔒 ${pos.name || pos.market} ${K_KO[pl.k] || '잠금'}: ${why} → 손절선 ${f(pos.stop)}원 (산 값 대비 +${g}% · 지금 ${f(px)}원 · 손절선은 내리지 않음)`);
  return true;
}
// 1분마다: 설정 맞춤 · 채점할 줄 (판 뒤 시간 한도 끝 + 2분) · 칸 고르기 · 되돌림
export async function plTick(eng, now = Date.now()) {
  if (eng.__plBusy || now - (eng.__plAt || 0) < PLK.everyMs) return null;
  eng.__plAt = now; eng.__plBusy = true;
  try {
    let v = plLoad(); plSync(eng.cfg, now, v);
    if (plMode(eng.cfg) === 'off' || !eng.api?.candles) return null;
    const due = v.q.filter(it => now >= Math.max(it.end, it.c) + PLK.waitMin * 60e3);
    for (const it of due.slice(0, 2)) {
      let out = { drop: '너무 지남' };
      if (now - it.o <= PLK.maxAgeMin * 60e3) { try { out = plGrade(it, barsOf(await eng.api.candles(it.m, 1, 200)), now); } catch { out = null; } }
      if (!out) continue; // 다음 1분에 다시
      v = plLoad();
      v.q = v.q.filter(x => !(x.pid === it.pid && x.c === it.c));
      if (out.rows) v.rows.push(...out.rows); else if (out.row) v.rows.push(out.row);
      if (out.grid) v.grid.push(out.grid);
      plSave(v);
    }
    v = plLoad();
    const rb = plReplayChk(v, replayAdj('posLock', now), now);
    if (rb) { plSync(eng.cfg, now, v); eng.ui?.say?.('SIM', `🔒 보유 이익 잠금: ⏩ 과거 기록 검사가 '과거 나쁨'이라 고른 칸(x ${rb.x} · y ${rb.y})을 기본 칸으로 돌립니다 (그림자가 t ${rb.tMin} 을 넘으면 다시 고름).`); }
    const pk = plPick(v.grid, { x: PLX.x, y: PLX.y });
    if (pk.best && !(v.best && v.best.x === pk.best.x && v.best.y === pk.best.y) && refOk('posLock:b', { t: pk.best.t, df: (pk.best.n || 0) - 1, n: pk.best.n }, { ko: '🔒 이익 잠금 칸', now })) { // 🧮 v228.92 심판 보류 → 지금 칸 그대로
      v.best = { x: pk.best.x, y: pk.best.y, at: now, why: pk.why, t: pk.best.t }; v.grid = []; // 바꾼 뒤엔 새 칸 기준으로 다시 셈
      eng.ui?.say?.('SIM', `🔒 보유 이익 잠금 배움: ${pk.why} → 목표 ${Math.round(pk.best.x * 100)}% 넘으면 최고 수익의 ${Math.round(pk.best.y * 100)}% 지킴으로 바꿉니다.`);
    }
    for (const r of plRevert(v, now)) eng.ui?.say?.('GUARD', `🔒 보유 이익 잠금 '${K_KO[r.p]}'이(가) 최근 ${PLK.revN}번 중 ${r.n}번 손절선을 올려 합 ${r.sum}% 손해라 ${PLK.offDays}일 그림자로 돌립니다 (본전 보호는 그대로).`);
    plSave(v); plSync(eng.cfg, now, v);
    return pk;
  } finally { eng.__plBusy = false; }
}
