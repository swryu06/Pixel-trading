// 🔁 v227 폰 ⇄ 서버 기록 맞추기 (바뀐 기록만 · 조각으로 · 같은 것을 두 번 받아도 그대로)
//  매매 주인(lease)만 보냄 (take → 보내기 → ack) · 주인이 아니면 받기만 (importItems)
//  · 'auth' 기록(보유·설정·일지 …): 주인 값이 그대로 덮음 · 'learn' 목록: 주인 줄이 이기고 이 기계에만 있는 줄은 붙임 (주인이 되면 보냄)
//  · 키·비밀번호는 절대 안 보냄 (설정에서 빼고 · 'deny' 기록은 안 다룸)
import { fnv2, diffRows, applyOps, classify, stripSettings, SETTINGS_DROP, isNewestFirst } from './synccore.js';

export const SYNC = Object.freeze({ bodyMax: 48 * 1024, pullPageBytes: 512 * 1024, bigEveryMs: 30e3, smallEveryMs: 10e3, scanMs: 30e3, stagingTtlMs: 10 * 60e3, batchMax: 8 * 1024 * 1024, takeMax: 2 * 1024 * 1024, bigRaw: 64 * 1024 });
export const META_KEY = 'pt.syncMeta';
const utf8 = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xd800 && c < 0xdc00) ? (i++, 4) : 3; } return n; };
export const bytesOf = v => utf8(typeof v === 'string' ? v : JSON.stringify(v));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const parse = r => { try { return JSON.parse(r); } catch { return undefined; } };

// S: store 모듈 (rawOf · importRaw · IDB_KEYS · onWrite · mergeRaw · keyVer) · side: 'phone' | 'server' · getRun: 폰의 근무 상태 { run, auto, kill }
export function makeSync({ S, ls = globalThis.localStorage, side = 'phone', getRun = () => null, kv = null, now = () => Date.now() } = {}) {
  const IDB = new Set(S.IDB_KEYS || []);
  const loadMeta = () => { try { const o = JSON.parse(ls?.getItem(META_KEY) || 'null'); if (isObj(o)) return { s: +o.s || 0, pulledRev: +o.pulledRev || 0, have: isObj(o.have) ? o.have : {} }; } catch { /* 처음부터 */ } return { s: 0, pulledRev: 0, have: {} }; };
  const meta = loadMeta();
  const saveMeta = () => { try { ls?.setItem(META_KEY, JSON.stringify(meta)); } catch { /* 다음에 */ } };
  const rows = new Map(); // k → [[rowId, 지문]...] 서버에 있는 값의 줄 목록 (바뀐 줄만 보내는 기준)
  let rowsLoaded = !kv;
  const dirty = new Set(), pend = new Map(), stage = new Map(), full = new Set(), shadow = new Map(); // shadow: 합친 기록의 서버 값 (다음 줄 바뀜을 그 위에)
  let lastScan = 0, lastBig = 0, lastRun = null;
  const off = S.onWrite?.((k, quiet) => { if (!quiet && classify('pt.' + k) !== 'deny') dirty.add(k); });

  async function loadRows() {
    if (rowsLoaded) return;
    rowsLoaded = true;
    try { const d = await kv; const got = await d.getMany(Object.keys(meta.have).map(k => 'r:' + k)); for (const [kk, v] of Object.entries(got || {})) { const m = parse(v); if (Array.isArray(m)) rows.set(kk.slice(2), new Map(m)); } } catch { /* 줄 목록 없으면 통째로 */ }
  }
  function keepRows(obj) { if (!kv) return; (async () => { try { const d = await kv; await d.putMany(obj); } catch { /* 다음에 통째로 */ } })(); }

  // 이 기계의 값 (설정은 키 뺀 것) · 없으면 null
  function localRaw(k) {
    if (k === 'run') { const r = side === 'phone' ? getRun() : null; return r ? JSON.stringify({ run: !!r.run, auto: !!r.auto, kill: !!r.kill }) : null; }
    const raw = S.rawOf(k);
    if (raw == null) return null;
    if (k === 'settings') { const o = parse(raw); return isObj(o) ? JSON.stringify(stripSettings(o)) : null; }
    return raw;
  }
  // 다룰 기록 이름 전부 (폰 저장소 pt.* + 큰 기록 + run)
  function allKeys() {
    const out = new Set();
    try { for (let i = 0; i < (ls?.length || 0); i++) { const n = ls.key(i); if (n && n.startsWith('pt.') && classify(n) !== 'deny') out.add(n.slice(3)); } } catch { /* 그대로 */ }
    for (const k of IDB) if (S.rawOf(k) != null) out.add(k);
    for (const k of Object.keys(meta.have)) if (classify('pt.' + k) !== 'deny' || k === 'run') out.add(k);
    if (side === 'phone') out.add('run');
    return [...out].filter(k => k === 'run' || classify('pt.' + k) !== 'deny');
  }
  const isBig = (k, raw) => IDB.has(k) || k === 'journal' || (raw && raw.length > SYNC.bigRaw);
  const hashOf = k => { const r = localRaw(k); return r == null ? null : fnv2(r); };
  // 서버 값과 다른 기록 (scan: 폰 저장소를 직접 쓰는 기록까지 지문으로 다시 봄)
  function changed({ scan = false } = {}) {
    const t = now();
    const keys = scan || t - lastScan >= SYNC.scanMs ? (lastScan = t, allKeys()) : [...new Set([...dirty, ...(side === 'phone' ? ['run'] : [])])];
    const out = [];
    for (const k of keys) {
      if (k === 'run' && side !== 'phone') continue;
      const h = hashOf(k), hv = meta.have[k]?.h ?? null;
      if (h !== hv) out.push(k); else dirty.delete(k);
    }
    return out;
  }

  // ── 보내기 (주인만): 바뀐 기록 → 항목 [{ k, e, s, base, kind, raw|ops, h }] · 보낸 뒤 ack 로 확정
  async function take({ epoch, all = false, force = false, max = SYNC.takeMax, only = null } = {}) {
    await loadRows();
    const t = now(), bigOk = force || all || !!only || t - lastBig >= SYNC.bigEveryMs;
    const keys = only ? only.filter(k => (k !== 'run' || side === 'phone') && hashOf(k) !== (meta.have[k]?.h ?? null) && (k === 'run' || classify('pt.' + k) !== 'deny')) : changed({ scan: all || force });
    // 보유(state)를 맨 앞에 (따로 한 묶음)
    keys.sort((a, b) => (a === 'state' ? -1 : b === 'state' ? 1 : 0));
    const items = []; let size = 0, more = false, tookBig = false;
    for (const k of keys) {
      const raw = localRaw(k), big = isBig(k, raw);
      if (big && !bigOk) { more = true; continue; }
      if (size > 0 && size >= max) { more = true; break; }
      const it = { k, e: +epoch || 0, s: ++meta.s, base: meta.have[k]?.rev ?? null };
      if (raw == null) { if (!meta.have[k]) continue; Object.assign(it, { kind: 'del', h: null }); pend.set(k, { h: null, map: null, s: it.s }); items.push(it); size += 64; continue; }
      const h = fnv2(raw);
      let map = null, ops = null;
      if (big) {
        const v = parse(raw);
        if (Array.isArray(v)) {
          const prev = rows.get(k);
          const d = diffRows(it.base != null && !full.has(k) ? prev : null, v, isNewestFirst(k));
          map = d.map; if (prev && it.base != null && !full.has(k)) ops = d.ops;
          if (ops && bytesOf(ops) > raw.length * 0.7) ops = null; // 거의 다 바뀌었으면 통째로
        }
        tookBig = true;
      }
      if (ops) Object.assign(it, { kind: 'rows', ops, h }); else Object.assign(it, { kind: 'full', raw, h });
      pend.set(k, { h, map, s: it.s });
      items.push(it); size += ops ? bytesOf(ops) : raw.length;
    }
    if (tookBig && !more) lastBig = t;
    saveMeta();
    return { items, more };
  }
  // 보낸 것 확정: acked { k: rev } · need [k]: 통째로 다시
  function ack(acked = {}, need = []) {
    const keep = {};
    for (const [k, rev] of Object.entries(acked || {})) {
      const p = pend.get(k); if (!p) continue;
      pend.delete(k); full.delete(k); shadow.delete(k);
      if (p.h == null) { delete meta.have[k]; rows.delete(k); continue; }
      meta.have[k] = { rev: +rev, h: p.h };
      if (p.map) { rows.set(k, p.map); keep['r:' + k] = JSON.stringify([...p.map]); }
      if (hashOf(k) === p.h) dirty.delete(k); // 그사이 또 바뀌었으면 다음에 또
    }
    for (const k of need || []) { full.add(k); pend.delete(k); dirty.add(k); }
    if (Object.keys(keep).length) keepRows(keep);
    saveMeta();
  }
  // 못 보냄 (연결 끊김 · 409): 다음에 다시 (같은 값은 지문이 같아 한 번만 바뀜)
  function unsent() { for (const k of pend.keys()) dirty.add(k); pend.clear(); }

  // ── 받기 (주인이 아닐 때 · 넘겨받기 직전): 항목들을 rev 순서로 넣음 → { rev, needFull, applied }
  function importItems(items = [], { upto = null } = {}) {
    const t = now();
    for (const [key, st] of stage) if (t - st.at > SYNC.stagingTtlMs) stage.delete(key);
    const list = (Array.isArray(items) ? items : []).filter(x => x && typeof x.k === 'string').sort((a, b) => (+a.rev || 0) - (+b.rev || 0));
    let rev = meta.pulledRev, applied = 0, needFull = false, cap = Infinity;
    const keep = {};
    for (let x of list) {
      if (x.parts > 1) { // 조각: 다 모이면 하나로
        const key = `${x.k}|${x.rev}|${x.e}|${x.s}`;
        const st = stage.get(key) || { at: t, n: +x.parts, got: new Map() };
        st.got.set(+x.part, x.raw ?? ''); stage.set(key, st);
        if (st.got.size < st.n) { cap = Math.min(cap, (+x.rev || 0) - 1); continue; }
        stage.delete(key);
        let raw = ''; for (let i = 0; i < st.n; i++) { if (!st.got.has(i)) { raw = null; break; } raw += st.got.get(i); }
        if (raw == null) { cap = Math.min(cap, (+x.rev || 0) - 1); continue; }
        x = { ...x, raw, part: undefined, parts: undefined };
      }
      const k = x.k;
      if (k !== 'run' && classify('pt.' + k) === 'deny') { rev = Math.max(rev, +x.rev || 0); continue; }
      if (k === 'run') { if (x.kind === 'full') lastRun = parse(x.raw); meta.have.run = { rev: +x.rev || 0, h: x.h ?? null }; rev = Math.max(rev, +x.rev || 0); applied++; continue; }
      const cls = classify('pt.' + k), have = meta.have[k], local = localRaw(k), lh = local == null ? null : fnv2(local);
      if (have && +x.rev > 0 && +x.rev <= have.rev) { rev = Math.max(rev, +x.rev || 0); continue; } // 이미 받은 것 (두 번 와도 그대로)
      const localDirty = local != null && lh !== (have?.h ?? null);
      let srvRaw = null;
      if (x.kind === 'del') srvRaw = null;
      else if (x.kind === 'full') srvRaw = typeof x.raw === 'string' ? x.raw : null;
      else if (x.kind === 'rows') {
        const baseRaw = have && have.rev === x.base ? (shadow.has(k) ? shadow.get(k) : !localDirty ? local : null) : null;
        if (baseRaw == null) { needFull = k; break; }
        try { srvRaw = applyOps(baseRaw, x.ops, isNewestFirst(k)); } catch { srvRaw = null; }
        if (srvRaw == null) { needFull = k; break; } // 못 맞춤 → 통째로 (null 을 지움으로 보지 않음)
      } else { rev = Math.max(rev, +x.rev || 0); continue; }
      if (srvRaw != null && x.h && fnv2(srvRaw) !== x.h) { needFull = k; break; } // 지문이 다름 → 되돌리고 통째로
      // 넣을 값
      let put = srvRaw;
      if (srvRaw != null && localDirty && cls === 'learn') {
        const a = parse(srvRaw), b = parse(local);
        if (Array.isArray(a) && Array.isArray(b)) put = S.mergeRaw(k, srvRaw, local, true); // 주인 줄이 이김 · 이 기계에만 있는 줄은 붙임
      }
      if (k === 'settings' && put != null) {
        const inc = parse(put), cur = parse(S.rawOf('settings')) || {};
        if (!isObj(inc)) { rev = Math.max(rev, +x.rev || 0); continue; }
        const dev = {}; for (const f of SETTINGS_DROP) if (f in cur) dev[f] = cur[f];
        put = JSON.stringify({ ...dev, ...stripSettings(inc) });
      }
      S.importRaw(k, put);
      dirty.delete(k);
      if (srvRaw == null) { delete meta.have[k]; rows.delete(k); shadow.delete(k); }
      else {
        meta.have[k] = { rev: +x.rev || 0, h: x.h || fnv2(srvRaw) };
        if (isBig(k, srvRaw)) { const v = parse(srvRaw); if (Array.isArray(v)) { const m = diffRows(null, v).map; rows.set(k, m); keep['r:' + k] = JSON.stringify([...m]); } }
        if (put !== srvRaw && k !== 'settings') { dirty.add(k); shadow.set(k, srvRaw); } else shadow.delete(k); // 합친 값은 주인이 되면 보냄
      }
      rev = Math.max(rev, +x.rev || 0); applied++;
    }
    if (!needFull && upto != null) rev = Math.max(rev, +upto || 0);
    rev = Math.min(rev, cap);
    let needKey = null;
    if (needFull) { needKey = needFull; delete meta.have[needFull]; rows.delete(needFull); shadow.delete(needFull); needFull = true; } // 그 기록은 통째로 다시 받음 (?full=k)
    if (!needFull) meta.pulledRev = Math.max(meta.pulledRev, rev);
    if (Object.keys(keep).length) keepRows(keep);
    saveMeta();
    return { rev: meta.pulledRev, needFull, needKey, applied };
  }

  return {
    take, ack, unsent, importItems, changed, allKeys, localRaw,
    get pulledRev() { return meta.pulledRev; }, set pulledRev(v) { meta.pulledRev = Math.max(0, +v || 0); saveMeta(); },
    resetPull() { meta.pulledRev = 0; saveMeta(); },
    // 서버가 '같은 번호에서 순번이 뒤로 갔다'(smax)고 하면 그보다 크게 (다음 보내기부터)
    seqAtLeast(n) { if (Number.isFinite(+n) && +n > meta.s) { meta.s = Math.floor(+n); saveMeta(); } },
    get lastRun() { return lastRun; },
    get meta() { return meta; },
    dirtyKeys: () => [...dirty],
    pending: () => pend.size,
    stop() { try { off?.(); } catch { /* 그대로 */ } },
    _rows: rows, _stage: stage,
  };
}

// ── 보내는 길 (폰): 항목을 48KB 아래 조각으로 · 보유(state)는 첫 묶음 혼자 · 한 묶음 8MB 아래
//  send(body) → { ok, done, acked, need } | throw (연결) | { stale: true } (409: 주인 아님)
export function chunkItems(items, { bodyMax = SYNC.bodyMax } = {}) {
  const room = bodyMax - 512, out = [];
  for (const it of items) {
    if (it.kind === 'full' && bytesOf(JSON.stringify(it)) > room) {
      // 큰 값은 조각 (글자 단위로 자름 · 받는 쪽이 다 모아 이음)
      const raw = it.raw, parts = [];
      let i = 0;
      while (i < raw.length) {
        let n = Math.min(raw.length - i, Math.max(256, Math.floor(room / 3)));
        while (n > 256 && bytesOf(JSON.stringify(raw.slice(i, i + n))) > room - 400) n = Math.floor(n * 0.8);
        parts.push(raw.slice(i, i + n)); i += n;
      }
      parts.forEach((p, j) => out.push({ ...it, raw: p, part: j, parts: parts.length }));
    } else out.push(it);
  }
  // 조각들을 요청 하나에 48KB 아래로 묶음
  const reqs = []; let cur = [], sz = 0;
  for (const it of out) {
    const b = bytesOf(JSON.stringify(it)) + 1;
    if (cur.length && sz + b > room) { reqs.push(cur); cur = []; sz = 0; }
    cur.push(it); sz += b;
  }
  if (cur.length) reqs.push(cur);
  return reqs;
}
export function batchesOf(items, { batchMax = SYNC.batchMax } = {}) {
  const st = items.filter(x => x.k === 'state'), rest = items.filter(x => x.k !== 'state'), out = [];
  if (st.length) out.push(st);
  let cur = [], sz = 0;
  for (const it of rest) { const b = it.raw ? it.raw.length : bytesOf(it.ops || ''); if (cur.length && sz + b > batchMax) { out.push(cur); cur = []; sz = 0; } cur.push(it); sz += b; }
  if (cur.length) out.push(cur);
  return out;
}
let BID = 0;
export async function pushNet(sync, send, { epoch, all = false, force = false, max } = {}) {
  const { items, more } = await sync.take({ epoch, all, force, max });
  if (!items.length) return { ok: true, n: 0, more };
  let acked = {}, need = [];
  try {
    for (const b of batchesOf(items)) {
      const batch = `${Date.now().toString(36)}${(++BID).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const reqs = chunkItems(b);
      let last = null;
      for (let i = 0; i < reqs.length; i++) {
        last = await send({ batch, i, n: reqs.length, items: reqs[i] });
        if (last?.stale) { sync.unsent(); return { ok: false, stale: true, epoch: last.epoch, holder: last.holder }; }
        if (!last?.ok) throw new Error(last?.msg || '보내기 실패');
        if (+last.smax > 0) sync.seqAtLeast?.(+last.smax);
      }
      if (!last?.done) throw new Error('묶음이 끝나지 않음');
      acked = { ...acked, ...(last.acked || {}) }; need = [...need, ...(last.need || [])];
      sync.ack(last.acked || {}, last.need || []);
    }
  } catch (e) { sync.unsent(); return { ok: false, err: String(e?.message || e).slice(0, 120) }; }
  sync.unsent(); // 확정 안 된 것 (서버가 ack 안 한 기록)은 다음에
  return { ok: true, n: items.length, acked, need, more: more || need.length > 0 };
}
// 받는 길 (폰): since 부터 끝까지 (한 번에 512KB) · get(since, full) → { ok, rev, upto, more, items }
//  줄 차이를 못 맞춘 기록은 그 기록만 통째로 다시 (full=[k]) · 계속 안 되면 처음부터
export async function pullNet(sync, get, { maxPages = 200 } = {}) {
  let pages = 0, head = 0, full = [], miss = 0;
  for (;;) {
    const j = await get(sync.pulledRev, full);
    if (!j || !j.ok) throw new Error(String(j?.msg || '받기 실패'));
    head = +j.rev || 0;
    const r = sync.importItems(j.items || [], { upto: j.upto });
    if (r.needFull) {
      if (++miss > 3) { sync.resetPull(); full = []; miss = 0; } else full = r.needKey ? [r.needKey] : [];
      if (++pages > maxPages) break;
      continue;
    }
    full = [];
    if (!j.more || ++pages > maxPages) break;
  }
  return { rev: sync.pulledRev, head };
}
