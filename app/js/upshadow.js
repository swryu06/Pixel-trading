// 🏯 v228.x 업비트 그림자 (대표님 결정 '업비트 그림자 (키 없이)')
//  빗썸에서 실제로 사고판 거래마다 '같은 거래를 업비트에서 했다면' 을 기록 → 나중에 업비트도 쓸지(투 배럭) 정하는 자료
//   · 업비트 키 없음 · 업비트 주문 없음 · 공개 호가만 (빗썸 실제 체결 한 번에 업비트 호가 1번 · 같은 코인 3초 안이면 같이 씀)
//   · 업비트에 없는 코인은 건너뜀 (업비트 코인 목록 6시간 기억 · 엔진이 받은 목록이 있으면 그것)
//   · 산 때: 빗썸에 쓴 돈 그대로 업비트 매도 호가를 차례로 먹음 · 판 때: 빗썸에서 판 양 그대로 업비트 매수 호가를 차례로 먹음
//   · 비용: 업비트 수수료 ⚙ upFeePct (한쪽 · 기본 0.05%) · 빗썸은 실제 체결(수수료 포함) 그대로
//   · 호가를 못 받으면 (서버 경로 아직 없음 등) 지금 값 ± 어림 호가 반폭 (0.05%) → '어림' 표시
//  손절 밀림: 손절류 매도면 빗썸 = 체결가가 손절선보다 몇 % 아래 · 업비트 = 같은 % 손절선(업비트 산 값 기준)보다 몇 % 아래
//  기록 upShadowLog (600줄 · 30일 · 큰 저장소) · 열린 거래 upShadowSt · ⚙ upShadow 'on'(기본) | 'off'
//  engine.js · broker.js · notify.js · exitx.js · labhr.js 안 바꿈 (simpass installSp 자리에서 엔진의 브로커 인스턴스만 감쌈) · 새 타이머·폴러 없음
//  서버 → 폰 숫자만 (작게)
import { load, save, srvView, roWatch } from './store.js';
import { upGet } from './upbit.js';
import { bookNow } from './book.js';

export const UP = Object.freeze({
  log: 'upShadowLog', st: 'upShadowSt', keep: 600, days: 30, mkMs: 6 * 3600e3, openMax: 40, openMs: 3 * 864e5,
  half: 0.05, coalMs: 3000, minN: 30, memoMs: 30e3, fee: 0.05, pxMs: 60e3, missMs: 3600e3, thin: 0.5,
});
const fin = Number.isFinite, DAY = 864e5;
const STOP_WHY = new Set(['stop', 'trailstop']); // 손절선에 닿아 판 것만 (시간 정리·반납 정리·선발대 피함은 손절선과 상관없음)
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const okM = m => /^KRW-[A-Z0-9]{1,12}$/.test(m || '');
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%` : '—');
const pp = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%p` : '—');
const ro = () => { try { return srvView() || roWatch(); } catch { return false; } };

export const upsMode = cfg => (cfg?.upShadow === 'off' ? 'off' : 'on');
export const upFee = cfg => { const x = +cfg?.upFeePct; return cfg?.upFeePct != null && cfg.upFeePct !== '' && fin(x) && x >= 0 && x <= 1 ? x : UP.fee; };

// ── 호가 걷기 (업비트 호가 [{ a 매도가, as 양, b 매수가, bs 양 }] · 위에서부터)
export function unitsOf(j, m) {
  const o = (Array.isArray(j) ? j : []).find(x => x && x.market === m) || null;
  const u = (Array.isArray(o?.orderbook_units) ? o.orderbook_units : []).map(x => ({ a: +x.ask_price, as: +x.ask_size, b: +x.bid_price, bs: +x.bid_size }))
    .filter(x => x.a > 0 && x.b > 0 && x.as >= 0 && x.bs >= 0);
  return u.length && u[0].a >= u[0].b ? u : null;
}
// 돈 funds(수수료 뺀 원) 으로 매도 호가를 차례로 → { qty, avg, thin } (모자라면 마지막 값 + 0.5% 로 나머지)
export function walkAsks(units, funds) {
  let left = funds, qty = 0;
  for (const x of units) { if (left <= 0) break; const c = Math.min(left, x.a * x.as); qty += c / x.a; left -= c; }
  let thin = 0;
  if (left > 1e-9) { const p = units.at(-1).a * (1 + UP.thin / 100); qty += left / p; thin = 1; }
  return qty > 0 ? { qty, avg: funds / qty, thin } : null;
}
// 양 qty 를 매수 호가에 차례로 → { avg, thin }
export function walkBids(units, qty) {
  let left = qty, got = 0;
  for (const x of units) { if (left <= 0) break; const q = Math.min(left, x.bs); got += q * x.b; left -= q; }
  let thin = 0;
  if (left > 1e-12) { got += left * units.at(-1).b * (1 - UP.thin / 100); thin = 1; }
  return qty > 0 ? { avg: got / qty, thin } : null;
}
const spOf = (a, b) => (a > 0 && b > 0 && a >= b ? (a - b) / ((a + b) / 2) * 100 : null);

// ── 상태 { open: { [코인]: 열린 거래 }, mk: { at, l } }
let mem = null, miss = 0, inflight = new Map(), mkP = null, chain = new Map();
export function upsReset() { mem = null; miss = 0; inflight = new Map(); mkP = null; chain = new Map(); sumMemo = null; }
export function upsState() {
  if (mem) return mem;
  let s; try { s = obj0(load(UP.st, null)); } catch { s = {}; }
  mem = { open: obj0(s.open), mk: obj0(s.mk) }; return mem;
}
function stSave(s, now = Date.now()) {
  for (const [m, o] of Object.entries(s.open)) if (!o || !(now - (+o.at || 0) < UP.openMs)) delete s.open[m];
  const ks = Object.keys(s.open).sort((a, b) => (+s.open[a].at || 0) - (+s.open[b].at || 0));
  for (const k of ks.slice(0, Math.max(0, ks.length - UP.openMax))) delete s.open[k];
  mem = s; try { if (!ro()) save(UP.st, s); } catch { /* 기록 못 해도 매매 그대로 */ }
}
export function upsRows() { try { const v = load(UP.log, []); return Array.isArray(v) ? v : []; } catch { return []; } }
function addRow(r, now = Date.now()) {
  const lo = now - UP.days * DAY;
  try { if (!ro()) save(UP.log, [...upsRows().filter(x => x && +x.at >= lo), r].slice(-UP.keep)); } catch { /* 기록만 */ }
  sumMemo = null;
}

// ── 업비트에 있는 코인? (엔진 목록 1시간 · 없으면 6시간 기억 · 모르면 null = 건너뜀)
export async function upListed(m, eng, cfg, o = {}) {
  const now = o.now ?? Date.now(), up = eng?.up;
  if (up?.markets instanceof Set && up.markets.size && now - (+up.marketsAt || 0) < UP.mkMs) return up.markets.has(m);
  const s = upsState();
  if (Array.isArray(s.mk.l) && s.mk.l.length && now - (+s.mk.at || 0) < UP.mkMs && now >= +s.mk.at) return s.mk.l.includes(m);
  try {
    mkP ||= upGet('markets', null, cfg, { now, ...(o.fetchImpl ? { fetchImpl: o.fetchImpl } : {}) }).finally(() => { mkP = null; });
    const { j } = await mkP;
    const l = (Array.isArray(j) ? j : []).map(x => x?.market).filter(okM);
    if (!l.length) return null;
    s.mk = { at: now, l }; stSave(s, now);
    return l.includes(m);
  } catch { return null; }
}

// ── 업비트 호가 한 번 (같은 코인·같은 쪽(산·판) 3초 안이면 같이 씀) → { u: 호가 | null, px: 어림 값, sp: 호가 차이 %, e: 1 정확 | 0 어림 } | null
export function upQuote(m, eng, cfg, o = {}) {
  const now = o.now ?? Date.now(), key = `${o.side || ''}:${m}`, c = inflight.get(key);
  if (c && now - c.at < UP.coalMs && now >= c.at) return c.p;
  const p = (async () => {
    const fx = o.fetchImpl ? { fetchImpl: o.fetchImpl } : {};
    try {
      const { j } = await upGet('orderbook', [m], cfg, { now, ...fx });
      const u = unitsOf(j, m);
      if (u) { miss = 0; return { u, sp: spOf(u[0].a, u[0].b), e: 1 }; }
    } catch (e) { if (/경로 없음|HTTP 404/.test(String(e?.message || ''))) miss = now; }
    // 어림: 엔진이 15초마다 받는 업비트 값 (1분 안) → 없으면 시세 한 번
    let px = null;
    try { const h = eng?.up?.h, last = Array.isArray(h) ? h.at(-1) : null; if (last && now - last.at <= UP.pxMs && +last.up?.[m] > 0) px = +last.up[m]; } catch { px = null; }
    if (!(px > 0)) { try { const { j } = await upGet('ticker', [m], cfg, { now, ...fx }); px = +(Array.isArray(j) ? j.find(x => x?.market === m) : null)?.trade_price || null; } catch { px = null; } }
    return px > 0 ? { u: null, px, sp: UP.half * 2, e: 0 } : null;
  })();
  inflight.set(key, { at: now, p });
  if (inflight.size > 50) for (const [k, v] of inflight) if (!(now - v.at < UP.coalMs)) inflight.delete(k);
  return p;
}
const bkSp = (m, now, f) => { let b = null; try { b = bookNow(m, now); } catch { b = null; } const q = b || f?.ob || f?.ex || null; return spOf(+q?.ask, +q?.bid); };

export const upsIdle = () => Promise.all([...chain.values()]); // 시험·점검: 지금 하는 기록이 끝날 때까지
// 같은 코인 일은 차례로 (산 기록이 끝나기 전에 판 기록이 오지 않게)
function queue(m, fn) { const p = (chain.get(m) || Promise.resolve()).then(fn, fn).catch(() => null); chain.set(m, p); p.finally(() => { if (chain.get(m) === p) chain.delete(m); }); return p; }

// ── 빗썸 실제 매수 체결 → 업비트 같은 돈으로 샀다면
//  o.fresh: 빗썸에 이 코인 보유가 없던 새 매수 → 예전에 못 닫힌 그림자 거래(앱 밖에서 판 것 등)와 섞지 않음
export function upsBuy(eng, m, r, o = {}) {
  const cfg = eng?.cfg || {}, now = o.now ?? Date.now();
  if (upsMode(cfg) === 'off' || ro() || !okM(m) || !r?.uuid || r.recon || !(+r.qty > 0) || !(+r.cost > 0) || !(+r.avg > 0)) return null;
  const bs = bkSp(m, now, r);
  return queue(m, async () => {
    if ((await upListed(m, eng, cfg, o)) !== true) return null;
    const q = await upQuote(m, eng, cfg, { ...o, side: 'b' }); if (!q) return null;
    const fee = upFee(cfg), funds = +r.cost / (1 + fee / 100);
    const w = q.u ? walkAsks(q.u, funds) : { qty: funds / (q.px * (1 + UP.half / 100)), avg: q.px * (1 + UP.half / 100), thin: 0 };
    if (!w) return null;
    const s = upsState(), x = !o.fresh && s.open[m] && now - (+s.open[m].at || 0) < UP.openMs ? s.open[m] : { at: now, bQ: 0, bC: 0, bF: 0, uQ: 0, uC: 0, uF: 0, sQ: 0, sP: 0, uP: 0, e: 1, bs: [], us: [] };
    x.bQ += +r.qty; x.bC += +r.cost; x.bF += +r.qty * +r.avg; x.uQ += w.qty; x.uC += +r.cost; x.uF += funds; x.e = x.e && q.e ? 1 : 0;
    if (fin(bs)) x.bs.push(r3(bs)); if (fin(q.sp)) x.us.push(r3(q.sp)); x.bs = x.bs.slice(-6); x.us = x.us.slice(-6);
    if (w.thin) x.th = 1;
    s.open[m] = x; stSave(s, now);
    return x;
  });
}

// ── 빗썸 실제 매도 체결 → 업비트에서 같은 양을 팔았다면 · 다 팔면 한 줄
export function upsSell(eng, pos, price, why, f, opt = {}, o = {}) {
  const cfg = eng?.cfg || {}, now = o.now ?? Date.now(), m = pos?.market;
  if (upsMode(cfg) === 'off' || ro() || !okM(m) || !f) return null;
  if (f.gone || f.recon || !f.uuid || !(+f.qty > 0) || !(+f.avg > 0) || !fin(+f.proceeds)) { // 앱 밖에서 판 것·결과 확인 매도: 비교 못 함 → 그 코인 그림자 거래를 닫음 (다음 매수와 안 섞임)
    if (f.gone || f.recon) queue(m, () => { const s = upsState(); if (s.open[m]) { delete s.open[m]; stSave(s, now); } return null; });
    return null;
  }
  const bs = bkSp(m, now, f), stop = +pos?.stop || 0;
  return queue(m, async () => {
    const s = upsState(), x = s.open[m];
    if (!x || !(x.bQ > 0) || !(x.uQ > 0)) return null; // 이 기능 전에 산 것 · 업비트에 없는 코인
    const q = await upQuote(m, eng, cfg, { ...o, side: 's' });
    if (!q) { delete s.open[m]; stSave(s, now); return null; }
    const fee = upFee(cfg), qty = +f.qty;
    const w = q.u ? walkBids(q.u, qty) : { avg: q.px * (1 - UP.half / 100), thin: 0 };
    if (!w) return null;
    x.sQ += qty; x.sP += +f.proceeds; x.uP += qty * w.avg * (1 - fee / 100); x.e = x.e && q.e ? 1 : 0;
    if (fin(bs)) x.bs.push(r3(bs)); if (fin(q.sp)) x.us.push(r3(q.sp)); x.bs = x.bs.slice(-6); x.us = x.us.slice(-6);
    if (w.thin) x.th = 1;
    if (STOP_WHY.has(why) && stop > 0 && x.bF > 0 && x.uF > 0) {
      const bE = x.bF / x.bQ, uE = x.uF / x.uQ, sp = 1 - stop / bE, uLine = uE * (1 - sp);
      x.sb = r3((1 - +f.avg / stop) * 100); x.su = r3((1 - w.avg / uLine) * 100);
    }
    x.why = String(why || '').slice(0, 12);
    const done = opt?.whole === true || x.sQ >= x.bQ * 0.995;
    if (!done) { s.open[m] = x; stSave(s, now); return null; }
    delete s.open[m]; stSave(s, now);
    const b = (x.sP / x.sQ) / (x.bC / x.bQ) * 100 - 100, u = (x.uP / x.sQ) / (x.uC / x.uQ) * 100 - 100;
    if (!fin(b) || !fin(u) || Math.abs(b) > 50 || Math.abs(u) > 50) return null;
    const row = { at: now, m, b: r3(b), u: r3(u), bs: r3(mean(x.bs)), us: r3(mean(x.us)), e: x.e ? 1 : 0, k: Math.round(x.bC), w: x.why, ...(fin(x.sb) ? { sb: x.sb, su: x.su } : {}), ...(x.th ? { th: 1 } : {}) };
    addRow(row, now);
    return row;
  });
}

// ── 붙이기: 엔진의 브로커 인스턴스 (생성자에서 묶인 매수 길까지 그대로 감쌈 · 결과·오류는 그대로 돌려줌 · 기다리지 않음)
export function upsAttach(eng) {
  const b = eng?.broker; if (!b || b.__ups) return false;
  const b0 = b.buy, s0 = b.sell;
  if (typeof b0 !== 'function' || typeof s0 !== 'function') return false;
  b.buy = async function (st, market, krw, price, plan = {}, ...a) {
    let fresh = false; try { const P = eng.st?.positions; fresh = Array.isArray(P) && !P.some(p => p?.market === market); } catch { fresh = false; } // 보유 목록을 모르면 합침 (예전 그대로)
    const r = await b0.call(b, st, market, krw, price, plan, ...a);
    try { if (b.live) upsBuy(eng, market, r, { fresh }); } catch { /* 기록만 */ }
    return r;
  };
  b.sell = async function (st, pos, price, why = '', opt = {}, ...a) {
    const f = await s0.call(b, st, pos, price, why, opt, ...a);
    try { if ((pos?.mode || b.cfg?.mode) === 'live') upsSell(eng, pos, price, why, f, opt); } catch { /* 기록만 */ }
    return f;
  };
  Object.defineProperty(b, '__ups', { value: true });
  return true;
}
export function upsInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.upsInst) return;
  P.upsInst = 1;
  for (const k of ['tick', 'save']) {
    const f = P[k]; if (typeof f !== 'function') continue;
    P[k] = function (...a) { try { upsAttach(this); } catch { /* 예전 그대로 */ } return f.apply(this, a); };
  }
}

// ── 카드 · 서버 → 폰 (숫자만 · 작게)
//  { p: 0 켬 · 1 끔, n, b 빗썸 평균, u 업비트 평균, w 업비트가 나은 %, bs·us 평균 호가 차이, sn 손절 수, sb·su 손절 밀림 평균, e 정확, a 어림, o 열린 거래, x 1 = 서버 경로 없음 }
let sumMemo = null;
export function upsSum(cfg = {}, now = Date.now(), o = {}) {
  const R0 = Array.isArray(o.rows) ? o.rows : null;
  if (!R0 && sumMemo && now - sumMemo.at < UP.memoMs && now >= sumMemo.at && sumMemo.k === upsMode(cfg)) return sumMemo.v;
  const lo = now - UP.days * DAY, R = (R0 || upsRows()).filter(r => r && +r.at >= lo && fin(+r.b) && fin(+r.u));
  const sp = k => r3(mean(R.filter(r => r[k] != null && fin(+r[k])).map(r => +r[k])));
  const S = R.filter(r => r.sb != null && fin(+r.sb) && fin(+r.su));
  const v = {
    p: upsMode(cfg) === 'off' ? 1 : 0, n: R.length,
    b: r3(mean(R.map(r => +r.b))), u: r3(mean(R.map(r => +r.u))),
    w: R.length ? Math.round(R.filter(r => +r.u > +r.b).length / R.length * 100) : null,
    bs: sp('bs'), us: sp('us'),
    sn: S.length, sb: r3(mean(S.map(r => +r.sb))), su: r3(mean(S.map(r => +r.su))),
    e: R.filter(r => r.e).length, a: R.filter(r => !r.e).length,
    o: (() => { try { return Object.keys(upsState().open).length; } catch { return 0; } })(),
    ...(miss && now - miss < UP.missMs ? { x: 1 } : {}),
  };
  if (!R0) sumMemo = { at: now, k: upsMode(cfg), v };
  return v;
}
export function upsIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0)), nn = v => (v == null || !fin(+v) ? null : +v);
  return { p: c(x.p) % 2, n: c(x.n), b: nn(x.b), u: nn(x.u), w: nn(x.w), bs: nn(x.bs), us: nn(x.us), sn: c(x.sn), sb: nn(x.sb), su: nn(x.su), e: c(x.e), a: c(x.a), o: c(x.o), ...(x.x ? { x: 1 } : {}) };
}
export function upsVerdict(x) {
  if (!x?.n) return '아직 기록 없음 (빗썸 실제 매매가 끝나면 쌓여요)';
  if (x.n < UP.minN) return `${UP.minN}건 모이면 판정 (지금 ${x.n}건)`;
  const d = r3(x.u - x.b);
  return d > 0 ? `업비트가 평균 ${pp(d)} 나아요 → 투 배럭 검토` : `빗썸이 나아요 (업비트 ${pp(d)})`;
}
export function upsLines(x) {
  if (!x) return [];
  const d = fin(x.u) && fin(x.b) ? r3(x.u - x.b) : null;
  return [
    `${x.p === 1 ? '꺼짐 · ' : ''}${x.n}건 (30일 · 비용 뺀) · 빗썸 평균 ${pc(x.b)} vs 업비트 ${pc(x.u)} · 차이 ${pp(d)}`,
    `업비트가 나은 거래 ${x.w ?? '—'}% · 평균 호가 차이 빗썸 ${pc(x.bs)} · 업비트 ${pc(x.us)}`,
    x.sn ? `손절 밀림 (${x.sn}건 · 손절선보다 아래) 빗썸 ${pc(x.sb)} · 업비트 ${pc(x.su)}` : '손절 밀림: 아직 손절 매도 없음',
    `호가 정확 ${x.e} · 어림 ${x.a}${x.o ? ` · 보유 중 ${x.o}` : ''}`,
    `→ ${upsVerdict(x)}`,
  ];
}
export const UPS_RULE = '빗썸 실제 체결 때 업비트 호가 1번 · 같은 돈·같은 양 · 업비트 수수료 한쪽 0.05% · 업비트 키·주문 없음 (기록만)';
export function upsCard(x) {
  if (!x) return '<p class="empty">업비트 그림자 기록 없음</p>';
  const L = upsLines(x), tail = L.pop();
  return L.map(l => `<p class="note">${esc(l)}</p>`).join('') + `<p class="note"><b>${esc(tail)}</b></p>`
    + (x.x || x.a ? `<p class="note muted">${esc('어림 = 지금 값 ± 호가 반폭 0.05% · 정확한 호가는 서버 업데이트 뒤')}</p>` : '')
    + `<p class="note muted">${esc(UPS_RULE)}</p>`;
}
