// 📈 v189 1년 차트 저장 (AI 0원 · 빗썸 공개 봉만 · 새 주소·릴레이 없음 · 키 안 씀)
//  15분봉 1년 · 5분봉 90일을 '중요한 코인'(BTC · 보유 · 회의 후보 · 최근 거래, 최대 40개)만 천천히 받아
//  같은 폰 IndexedDB 'ptc'(기록 DB 'pt' 와 따로 · 옮기기·읽기만 창·구조 손대지 않음)에 저장
//  · 봉 하나 = 시각(분, Uint32) + 시가·고가·저가·종가·거래대금(Float32 5개) = 24바이트 → 1년 15분봉 약 0.84MB · 90일 5분봉 약 0.62MB
//  · 2048봉씩 조각(chunk)으로 나눠 저장 → 한 번 받을 때 바뀐 조각만 씀 (전체를 매번 다시 쓰지 않음)
//  · 백업(backupLS)은 'pt' 기록만 → 이 차트는 백업에 안 들어감 (언제든 다시 받으면 됨)
//  · 한 번에 하나씩 · 요청 사이 쉼 · 20번마다 더 쉼 · 이어받기(가장 옛 봉부터 계속) · 다 받은 뒤엔 새 봉만 채움 (빈 구간은 메움)
//  · 마감 안 된 봉(지금 만들어지는 봉)은 저장 안 함 · 60MB 넘거나 40개 넘으면 오래 안 쓴 코인부터 지움
import { lsHold } from './loadshed.js'; // 🪶 v228.276 서버가 느리면 공부를 미룸
import { openKV } from './idb.js';
import { normCandles } from './ta.js';
import { kstTo } from './backtest.js';

export const CC = { db: 'ptc', series: [{ u: 15, days: 365 }, { u: 5, days: 90 }], maxCoins: 40, maxMB: 60, page: 200, gapMs: 350, perTick: 8, restEvery: 20, restMs: 3000, errMs: 60e3, errMax: 600e3, failMax: 6 * 3600e3, topMin: 15, chunk: 2048 };
export const BAR_BYTES = 24;
const IDX = 'idx';
const fin = Number.isFinite;
export const skey = (m, u) => `${m}|${u}`;
const ckey = (m, u, c) => `${m}|${u}|${c}`;
export const barMin = b => Math.round(Date.parse(String(b.t).slice(0, 19) + '+09:00') / 60e3);
const okBar = b => b && b.open > 0 && b.high > 0 && b.low > 0 && b.close > 0 && fin(barMin(b));
const chunkOf = (min, u) => Math.floor(min / (u * CC.chunk));

// 봉 배열 → 꾸러미 { n, t: Uint32Array(분), f: Float32Array(n×5: 시·고·저·종·대금) } (시각 순 · 같은 시각은 뒤 것)
export function pack(bars) {
  const m = new Map();
  for (const b of bars || []) if (okBar(b)) m.set(barMin(b), b);
  const ks = [...m.keys()].sort((a, b) => a - b), n = ks.length, t = new Uint32Array(n), f = new Float32Array(n * 5);
  ks.forEach((k, i) => { const b = m.get(k); t[i] = k; f.set([b.open, b.high, b.low, b.close, b.value || 0], i * 5); });
  return { n, t, f };
}
// 꾸러미 여러 개(시각 순) → 계산용 열 { n, t, o, h, l, c, v } (Float64)
export function unpack(ps) {
  const arr = [].concat(ps || []).filter(p => p?.n > 0), n = arr.reduce((s, p) => s + p.n, 0);
  const t = new Uint32Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n), v = new Float64Array(n);
  let j = 0;
  for (const p of arr) for (let i = 0; i < p.n; i++, j++) { t[j] = p.t[i]; const k = i * 5; o[j] = p.f[k]; h[j] = p.f[k + 1]; l[j] = p.f[k + 2]; c[j] = p.f[k + 3]; v[j] = p.f[k + 4]; }
  return { n, t, o, h, l, c, v };
}
// 꾸러미 + 새 봉 → 합친 꾸러미 (같은 시각은 새 봉) · from(분) 보다 옛 봉은 버림
export function mergePack(p, bars, from = 0) {
  const m = new Map();
  if (p?.n) for (let i = 0; i < p.n; i++) { const k = i * 5; m.set(p.t[i], [p.f[k], p.f[k + 1], p.f[k + 2], p.f[k + 3], p.f[k + 4]]); }
  for (const b of bars || []) if (okBar(b)) m.set(barMin(b), [b.open, b.high, b.low, b.close, b.value || 0]);
  const ks = [...m.keys()].filter(k => k >= from).sort((a, b) => a - b), n = ks.length, t = new Uint32Array(n), f = new Float32Array(n * 5);
  ks.forEach((k, i) => { t[i] = k; f.set(m.get(k), i * 5); });
  return { n, t, f };
}
// 앞에서 end 개만 (계산용 열 · 🔭 미래 엿보기 검사)
export const sliceS = (S, end) => ({ n: Math.min(end, S.n), t: S.t.subarray(0, end), o: S.o.subarray(0, end), h: S.h.subarray(0, end), l: S.l.subarray(0, end), c: S.c.subarray(0, end), v: S.v.subarray(0, end), u: S.u, m: S.m });

// 다음 요청 하나 (이어받기 · 채우기). meta: { n, from, to(가장 최근 봉 시작 분), full, hole:{hi,lo}, top } · 없으면 처음
//  돌려줌: { kind: new|hole|back|top, to('' = 최신) } | null (할 일 없음)
export function planReq(meta, u, now, days) {
  const target = Math.floor((now - days * 86400e3) / 60e3);
  if (!meta?.n) return meta?.full && now - (meta.upd || 0) < 86400e3 ? null : { kind: 'new', to: '' }; // 빈 코인은 하루에 한 번만 다시 봄
  if (meta.hole) return { kind: 'hole', to: kstTo(meta.hole.hi * 60e3) };
  if (!meta.full && meta.from > target) return { kind: 'back', to: kstTo(meta.from * 60e3) };
  const lastClosed = Math.floor(now / 60e3 / u) * u - u; // 마감된 가장 최근 봉의 시작 (분)
  if (meta.to < lastClosed && now - (meta.top || 0) >= CC.topMin * 60e3) return { kind: 'top', to: '' };
  return null;
}
// 받은 봉 반영 → 새 meta (꾸러미 합치기는 저장소가) · bars: normCandles 모양 · 마감 안 된 봉은 뺌
export function applyMeta(meta, plan, bars, u, now, days) {
  const nowMin = Math.floor(now / 60e3), closed = (bars || []).filter(b => okBar(b) && barMin(b) + u <= nowMin);
  const ms = (bars || []).filter(okBar).map(barMin), pMin = ms.length ? Math.min(...ms) : null;
  const target = Math.floor((now - days * 86400e3) / 60e3), m = { ...(meta || {}), upd: now };
  const short = (bars || []).length < CC.page;
  if (plan.kind === 'new') { m.top = now; if (short) m.full = true; }
  if (plan.kind === 'back' && (pMin == null || pMin >= meta.from || pMin <= target || short)) m.full = true;
  if (plan.kind === 'hole') m.hole = pMin == null || pMin <= meta.hole.lo || pMin >= meta.hole.hi ? null : { ...meta.hole, hi: pMin };
  if (plan.kind === 'top') { m.top = now; if (pMin != null && meta?.to != null && pMin > meta.to + u) m.hole = { hi: pMin, lo: meta.to }; }
  if (!m.hole) delete m.hole;
  return { meta: m, closed };
}

// 메모리 가짜 저장소 (시험 · IndexedDB 가 없는 폰): idb.js wrap 과 같은 모양
export function memKV() {
  const s = new Map();
  return { s, getMany: async ks => { const o = {}; for (const k of ks) if (s.has(k)) o[k] = s.get(k); return o; }, get: async k => (s.has(k) ? s.get(k) : null), putMany: async (obj, del = []) => { for (const [k, v] of Object.entries(obj)) s.set(k, v); for (const k of del) s.delete(k); return true; }, close() {} };
}

export class ChartCache {
  constructor({ kv = null, open = () => openKV(globalThis.indexedDB, CC.db) } = {}) { this.kv = kv; this.open = open; this.idx = null; this.err = ''; this.req = 0; this.errs = 0; this.pauseUntil = 0; this.chunks = new Map(); this.fails = new Map(); }
  async init() {
    if (this.idx) return true;
    try { this.kv ||= await this.open(); this.idx = (await this.kv.get(IDX)) || {}; return true; } catch (e) { this.err = String(e?.message || e).slice(0, 80); this.kv = null; return false; }
  }
  meta(m, u) { return this.idx?.[skey(m, u)] || null; }
  // 코인 하나 열 (없으면 null) · 쓴 시각 갱신 (오래 안 쓴 코인부터 지움)
  async load(m, u, now = Date.now(), touch = true) { // 📐 v195 touch=false: 읽기만 (자리 성적 계산이 지우기 순서를 안 바꿈)
    const x = this.meta(m, u); if (!x?.n || !this.kv) return null;
    const ks = (x.ch || []).map(c => ckey(m, u, c)), got = await this.kv.getMany(ks);
    if (touch) x.at = now;
    const S = unpack(ks.map(k => got[k]).filter(Boolean));
    return S.n ? Object.assign(S, { m, u }) : null;
  }
  // 할 일 고르기: 원하는 코인 순서대로 · 새 봉 채우기(top·hole) 먼저 → 5분봉 90일 → 15분봉 1년
  //  🔧 v199: 📐 기대 수익은 5분봉 성적만 씀(EV_U) → 5분봉 먼저 (예전엔 화면 참고용 15분봉 1년을 먼저 받아 5분봉이 늦게 쌓였음)
  //  실패한 줄(상장 폐지 등)은 쉬는 동안 건너뛰고 쉼이 끝나도 맨 뒤로 (다른 코인 받기가 막히지 않게 · 한 번 되면 다시 제 순서)
  pick(want, now) {
    const list = [], fl = k => this.fails.get(k) || { n: 0, until: 0 };
    for (const { u, days } of CC.series) for (const m of want) { if (fl(skey(m, u)).until > now) continue; const p = planReq(this.meta(m, u), u, now, days); if (p) list.push({ m, u, days, p }); }
    const rank = x => (x.p.kind === 'top' || x.p.kind === 'hole' ? 0 : x.u === 5 ? 1 : 2);
    const fn = x => fl(skey(x.m, x.u)).n;
    return list.sort((a, b) => (fn(a) > 0) - (fn(b) > 0) || rank(a) - rank(b) || fn(a) - fn(b))[0] || null;
  }
  // 요청 하나 → 저장. 돌려줌: { m, u, kind, got } | null (할 일 없음) · 오류는 던짐 (부르는 쪽이 쉼)
  async step(api, want, now = Date.now()) {
    if (!(await this.init())) return null;
    const j = this.pick(want, now); if (!j) return null;
    const { m, u, days, p } = j, k = skey(m, u), old = this.idx[k] || null;
    this.req++;
    let bars;
    try { bars = normCandles(await api.candles(m, u, CC.page, p.to)); this.fails.delete(k); }
    catch (e) { const f = this.fails.get(k) || { n: 0 }; f.n++; f.until = now + Math.min(CC.failMax, CC.errMs * 2 ** (f.n - 1)); this.fails.set(k, f); throw e; } // 이 줄만 점점 길게 쉼 (최대 6시간)
    const { meta, closed } = applyMeta(old, p, bars, u, now, days);
    const from = Math.floor((now - (days + 1) * 86400e3) / 60e3);
    // 바뀐 조각만 다시 씀
    const by = new Map();
    for (const b of closed) { const c = chunkOf(barMin(b), u); if (!by.has(c)) by.set(c, []); by.get(c).push(b); }
    const put = {}, ch = new Set((old?.ch || []).filter(c => (c + 1) * u * CC.chunk > from)), del = (old?.ch || []).filter(c => !ch.has(c)).map(c => ckey(m, u, c));
    const cur = by.size ? await this.kv.getMany([...by.keys()].map(c => ckey(m, u, c))) : {};
    for (const [c, bs] of by) { const nk = ckey(m, u, c), pk = mergePack(cur[nk], bs, from); if (pk.n) { put[nk] = pk; ch.add(c); } }
    // 숫자 다시 셈: 조각마다 [봉 수, 첫 분, 끝 분] 만 meta 에 (조각을 다시 읽지 않음)
    const cs = {}, chs = [...ch].sort((a, b) => a - b);
    for (const c of chs) { const pk = put[ckey(m, u, c)]; cs[c] = pk ? [pk.n, pk.t[0], pk.t[pk.n - 1]] : old?.cs?.[c]; }
    let n = 0, f0 = null, t1 = null;
    for (const c of chs) { const x = cs[c]; if (!x?.[0]) continue; n += x[0]; f0 ??= x[1]; t1 = x[2]; }
    Object.assign(meta, { m, u, n, from: f0, to: t1, ch: chs, cs, bytes: n * BAR_BYTES, at: old?.at || now });
    if (!n) { meta.n = 0; if (p.kind === 'new') meta.full = true; } // 빈 코인 (상장 폐지 등): 다시 안 받음
    const nidx = { ...this.idx, [k]: meta }; // 저장이 끝난 뒤에만 바꿈 (저장 실패 → 받은 줄 그대로 → 다음에 같은 구간 다시 받음)
    await this.kv.putMany({ ...put, [IDX]: nidx }, del);
    this.idx = nidx;
    return { m, u, kind: p.kind, got: closed.length };
  }
  // 원하는 코인은 쓴 시각을 지금으로 · 40개 · 60MB 넘으면 오래 안 쓴 코인부터 지움
  async evict(want, now = Date.now()) {
    if (!(await this.init())) return [];
    const ws = new Set(want);
    for (const x of Object.values(this.idx)) if (ws.has(x.m)) x.at = now;
    const coins = {};
    for (const x of Object.values(this.idx)) { const c = coins[x.m] ||= { m: x.m, at: 0, bytes: 0 }; c.at = Math.max(c.at, x.at || 0); c.bytes += x.bytes || 0; }
    const order = Object.values(coins).sort((a, b) => a.at - b.at), gone = [];
    let mb = order.reduce((s, c) => s + c.bytes, 0) / 1048576, left = order.length;
    for (const c of order) {
      if (left <= CC.maxCoins && mb <= CC.maxMB) break;
      if (c.m === 'KRW-BTC') continue;
      gone.push(c.m); left--; mb -= c.bytes / 1048576;
    }
    if (!gone.length) { await this.kv.putMany({ [IDX]: this.idx }); return []; }
    const del = [], nidx = { ...this.idx };
    for (const [k, x] of Object.entries(this.idx)) if (gone.includes(x.m)) { for (const c of x.ch || []) del.push(ckey(x.m, x.u, c)); delete nidx[k]; }
    await this.kv.putMany({ [IDX]: nidx }, del); // 지운 뒤에만 목록에서 뺌 (실패하면 다음에 다시 지움)
    this.idx = nidx;
    return gone;
  }
  // 화면: 코인 · 봉 · MB · 다 받은 줄
  usage() {
    const xs = Object.values(this.idx || {}), coins = new Set(xs.map(x => x.m));
    const done = xs.filter(x => x.full && !x.hole).length, bars = xs.reduce((s, x) => s + (x.n || 0), 0);
    return { coins: coins.size, series: xs.length, done, bars, mb: +(xs.reduce((s, x) => s + (x.bytes || 0), 0) / 1048576).toFixed(1), req: this.req, err: this.err };
  }
  // 15분봉이 거의 1년치(days 일 넘게) 다 받아진 코인
  fullCoins(days = 300) { return Object.values(this.idx || {}).filter(x => x.u === 15 && x.full && x.n && (x.to - x.from) >= days * 1440).map(x => x.m); }
}

// 한 번에 몇 번 (틱마다 · 겹치지 않게): 요청 사이 gapMs · restEvery 번마다 restMs 더 쉼 · 오류면 점점 길게 쉼 (최대 10분)
//  stop(): 오프라인 · 읽기만 창 · ⚙ 끔 이면 true → 바로 멈춤
export async function burst(cache, api, want, { now = () => Date.now(), stop = () => false, n = CC.perTick, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const out = { did: 0, err: '' };
  if (now() < cache.pauseUntil || lsHold('chart', now())) return out;
  for (let i = 0; i < n; i++) {
    if (stop()) break;
    let r;
    try { r = await cache.step(api, want, now()); cache.errs = 0; }
    catch (e) { cache.errs++; cache.err = out.err = String(e?.message || e).slice(0, 80); cache.pauseUntil = now() + Math.min(CC.errMax, CC.errMs * 2 ** (cache.errs - 1)); break; }
    if (!r) break;
    out.did++;
    if (cache.req % CC.restEvery === 0) { await sleep(CC.restMs); } else await sleep(CC.gapMs);
  }
  return out;
}
