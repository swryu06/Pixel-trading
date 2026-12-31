// 📊 시가총액 · 유통량 (영민 VIBE 가 받아 둠 · 기록만 · 매매는 안 바뀜 · AI 0원)
//  CoinGecko 공개 시세 /coins/markets (원화 · 시가총액 순 250개 × 4쪽 = 상위 1,000개). 폰에서 바로 받음 (주소는 영민 커뮤니티와 같음)
//  · 6시간에 한 번만 다시 받음 · CoinGecko 공용 문 하나(community.js cgFree·cgTake·cgSaw)로: 배경 요청은 20초에 하나 · 켠 직후 60초 쉼 · 429면 모두 쉼
//    → 4쪽이 한꺼번에 안 나가고 🧩 테마 목록과 번갈아 20초씩 띄워짐 (하루 최악 계산은 community.js 위)
//  · 실패하면 10분(요청 한도 429면 30분) 쉬고, 화면엔 '못 받음' · 못 받아도 아무것도 막지 않음 (숫자만 null)
//  · 폰 저장 'mcap': 빗썸 원화 코인 기호만 짧게 { pg: { 쪽: { at, rows: [[기호, 시총(억원), 유통량, 총공급, 최대공급, 완전희석가치(억원), 이름, id]] } } }
//  · 같은 기호가 여럿(다른 코인): 빗썸 영문 이름과 같은 것 → 없으면 시가총액이 가장 큰 것 · amb(겹친 수)로 표시
//  숫자 (🧮 숫자표): mcapB 시가총액(억원) · floatPct 유통 비율(유통량 ÷ 최대 공급, 없으면 총공급 · %) · fdvX 완전 희석 가치 ÷ 시가총액(배)
import { load, save } from './store.js';
import { cgWhy, cgTake, cgSaw } from './community.js';

const CG = 'https://api.coingecko.com/api/v3';
export const MCAP = Object.freeze({ key: 'mcap', pages: 4, per: 250, everyMs: 6 * 3600e3, waitMs: 10 * 60e3, wait429Ms: 30 * 60e3, maxAgeMs: 48 * 3600e3, timeoutMs: 10e3 });
export const mcapUrl = page => `${CG}/coins/markets?vs_currency=krw&order=market_cap_desc&per_page=${MCAP.per}&page=${page}&sparkline=false`;
const fin = Number.isFinite;
const posN = v => { const x = typeof v === 'number' || typeof v === 'string' ? +v : NaN; return fin(x) && x > 0 ? x : null; };
const sig = v => { const x = posN(v); return x == null ? null : +x.toPrecision(5); };
const SYM = /^[A-Z0-9]{1,15}$/;
const symOf = m => String(m || '').replace(/^KRW-/, '').toUpperCase();
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// CoinGecko 한 쪽 → 짧은 줄 [기호, 시총 억원, 유통량, 총공급, 최대공급, 완전희석가치 억원, 이름, id] (keep: 남길 기호 · 없으면 전부)
//  배열이 아니면(오류 응답) 던짐 · 망가진 줄은 건너뜀
export function parseMarkets(j, keep = null) {
  if (!Array.isArray(j)) throw new Error(`목록 대신 다른 응답: ${String(JSON.stringify(j) ?? j).slice(0, 80)}`);
  const rows = [];
  for (const x of j) {
    if (!x || typeof x !== 'object') continue;
    const s = String(x.symbol ?? '').trim().toUpperCase();
    if (!SYM.test(s) || (keep && !keep.has(s))) continue;
    const mc = posN(x.market_cap), fdv = posN(x.fully_diluted_valuation);
    rows.push([s, mc ? +(mc / 1e8).toPrecision(5) : null, sig(x.circulating_supply), sig(x.total_supply), sig(x.max_supply), fdv ? +(fdv / 1e8).toPrecision(5) : null, String(x.name ?? '').slice(0, 40), String(x.id ?? '').slice(0, 60)]);
  }
  return rows;
}
// 한 줄 → 숫자 { mcB, flt, fdvX } (없는 건 null)
export function deriveRow(r) {
  const mcB = posN(r?.[1]), circ = posN(r?.[2]), tot = posN(r?.[3]), max = posN(r?.[4]), fdvB = posN(r?.[5]);
  const den = max ?? tot;
  const flt = circ && den ? Math.min(100, circ / den * 100) : null;
  const x = fdvB && mcB ? fdvB / mcB : den && circ ? den / circ : null;
  return { mcB, flt: flt == null ? null : +flt.toFixed(1), fdvX: x == null || !fin(x) ? null : +Math.min(1000, x).toFixed(2) };
}

// ── 저장 (메모리에 한 번 읽어 둠) ─────────────────────────────────────────────
const EMPTY = () => ({ v: 1, pg: {}, last: 0, wait: 0, ok: 0, fail: null });
let cur = null, ver = 0;
const st = () => { if (!cur) { const s = load(MCAP.key, null); cur = s && typeof s === 'object' && s.pg && typeof s.pg === 'object' ? { ...EMPTY(), ...s } : EMPTY(); } return cur; };
const put = s => { cur = s; ver++; try { save(MCAP.key, s); } catch { /* 메모리에만 */ } };
export function _resetMcap() { cur = null; ver++; memo = { k: '', by: null }; busy = false; }

// 기호 → [{ r, at }] (maxAgeMs 넘은 쪽은 안 씀 · 같은 코인(id)이 두 쪽에 있으면 새 것만)
let memo = { k: '', by: null };
function byNow(now) {
  const k = `${ver}|${Math.floor(now / 3600e3)}`;
  if (memo.k === k && memo.by) return memo.by;
  const by = new Map(), s = st();
  for (const pg of Object.values(s.pg || {})) {
    if (!pg || !Array.isArray(pg.rows) || !fin(pg.at) || now - pg.at > MCAP.maxAgeMs) continue;
    for (const r of pg.rows) {
      if (!Array.isArray(r) || !SYM.test(String(r[0]))) continue;
      const a = by.get(r[0]) || [], same = a.findIndex(x => (r[7] && x.r[7] === r[7]) || (!r[7] && x.r[6] === r[6]));
      if (same >= 0) { if (pg.at > a[same].at) a[same] = { r, at: pg.at }; } else a.push({ r, at: pg.at });
      by.set(r[0], a);
    }
  }
  memo = { k, by };
  return by;
}
// 코인 하나 (market 'KRW-XXX' 또는 기호 · en: 빗썸 영문 이름) → { mcB, flt, fdvX, amb, at } | null
export function mcapOf(market, en = '', now = Date.now()) {
  try {
    const list = byNow(now).get(symOf(market));
    if (!list?.length) return null;
    const big = list.reduce((a, b) => ((posN(b.r[1]) || 0) > (posN(a.r[1]) || 0) ? b : a));
    const named = list.length > 1 && norm(en) ? list.find(x => norm(x.r[6]) === norm(en) || norm(x.r[7]) === norm(en)) : null;
    const pick = named || big, d = deriveRow(pick.r);
    if (d.mcB == null && d.flt == null && d.fdvX == null) return null;
    return { ...d, amb: list.length > 1 ? list.length : 0, at: pick.at };
  } catch { return null; }
}

// 🏦 시총 순위 (받아 둔 빗썸 원화 코인 중 시가총액 큰 순 · 1부터 · 모르면 null · 요청 0) → bigcap.js 대형 코인
export function mcapRank(market, now = Date.now()) {
  try {
    const me = posN(mcapOf(market, '', now)?.mcB);
    if (me == null) return null;
    let n = 1;
    for (const list of byNow(now).values()) { const top = Math.max(...list.map(x => posN(x.r[1]) || 0)); if (top > me) n++; }
    return n;
  } catch { return null; }
}

// ── 받기 (엔진이 5초마다 부름 · 기다리지 않음) ────────────────────────────────
// 다시 받을 쪽: 안 받았거나 6시간 지난 쪽 중 가장 오래된 것 (없으면 0) · 받은 시각이 1분 넘게 미래(폰 시계가 앞서 있다 돌아옴)면 오래된 것으로
export function duePage(s = st(), now = Date.now()) {
  let best = 0, bestAt = Infinity;
  for (let p = 1; p <= MCAP.pages; p++) { const a = s.pg?.[p]?.at, at = fin(a) && a <= now + 60e3 ? a : 0; if (now - at >= MCAP.everyMs && at < bestAt) { best = p; bestAt = at; } }
  return best;
}
let busy = false;
// keep: 빗썸 원화 코인 기호 (Set · 배열 · 함수) — 없으면 안 받음 (빗썸 목록을 알아야 짧게 저장)
export async function mcapTick({ now = Date.now(), fetchImpl = globalThis.fetch?.bind(globalThis), keep = null } = {}) {
  if (busy) return { did: false, why: 'busy' };
  const s = st(), page = duePage(s, now);
  if (!page) return { did: false, why: 'fresh' };
  if (now < (s.wait || 0) && s.wait <= now + MCAP.wait429Ms) return { did: false, why: 'wait' }; // 쉼이 가장 긴 쉼(30분)보다 멀면 시계가 돌아온 것 → 무시
  const cw = cgWhy(now); // 'cg' 429 쉼 · 'boot' 켠 직후 · 'gap' 다른 CoinGecko 요청 20초 안
  if (cw) return { did: false, why: cw === 'boot' ? 'cg' : cw };
  let ks = typeof keep === 'function' ? keep() : keep;
  ks = ks instanceof Set ? ks : new Set((ks || []).map(symOf));
  if (!ks.size || typeof fetchImpl !== 'function') return { did: false, why: 'nokeep' };
  busy = true; s.last = now; cgTake('mcap', now);
  try {
    const sigT = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(MCAP.timeoutMs) } : {};
    const r = await fetchImpl(mcapUrl(page), { cache: 'no-store', ...sigT });
    cgSaw(r?.status ?? (r?.ok ? 200 : 0), now, (() => { try { return r?.headers?.get?.('retry-after') ?? null; } catch { return null; } })());
    if (!r?.ok) throw Object.assign(new Error(`HTTP ${r?.status}`), { status: r?.status });
    const rows = parseMarkets(await r.json(), ks);
    put({ ...s, pg: { ...s.pg, [page]: { at: now, rows } }, ok: now, fail: null, wait: 0 });
    return { did: true, page, n: rows.length };
  } catch (e) {
    const lim = e?.status === 429; // (모두 쉬는 것은 위 cgSaw 가 함)
    put({ ...s, fail: { at: now, page, why: String(e?.message || e).slice(0, 80) }, wait: now + (lim ? MCAP.wait429Ms : MCAP.waitMs) });
    return { did: true, page, err: String(e?.message || e) };
  } finally { busy = false; }
}
// 화면용: { n: 숫자 있는 코인 수, amb: 기호 겹친 코인 수, pages: 6시간 안 받은 쪽 수, at: 마지막으로 받은 시각, fail: 마지막 실패(그 뒤 성공 없으면) }
export function mcapStatus(now = Date.now()) {
  try {
    const s = st(), by = byNow(now), at = Math.max(0, ...Object.values(s.pg || {}).map(p => (fin(p?.at) ? p.at : 0)));
    const pages = Object.values(s.pg || {}).filter(p => fin(p?.at) && now - p.at < MCAP.everyMs).length;
    return { n: by.size, amb: [...by.values()].filter(a => a.length > 1).length, pages, at: at || null, fail: s.fail && (!s.ok || s.fail.at > s.ok) ? s.fail : null };
  } catch { return { n: 0, amb: 0, pages: 0, at: null, fail: { why: '못 읽음' } }; }
}
