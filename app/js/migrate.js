// ☁️ v228 서버 모드 켜기·끄기 때 한 번 옮기는 기록 (학습·일지·설정·보유)
//  item: {sid, k, i, n, h, enc, b} · k = 'pt.' 뺀 이름 · h = fnv2(전체 글자) · enc 'gz'(CompressionStream) 또는 'raw' · b = base64url 조각 (본문 48KB 아래)
//  · 키(빗썸·Claude·텔레그램·서버 비밀번호·fenceTok)는 stripSettings 로 빼고, 나가는 글 전체에서 이 폰의 실제 키 값을 한 번 더 찾음 → 있으면 멈춤
//  · 끊겨도 이어서: 서버 /migr/have 가 다 받은 키와 h 를 알려 줌
//  · 끄기(서버 → 폰): 받은 기록은 임시 저장소 'pt-mig' (IndexedDB) 에 두었다가 서버가 끄기를 확정한 뒤에만 진짜 기록으로 넣음
import { fnv2, classify, stripSettings } from './synccore.js';
import { SKIP, SECRET_KEYS, LEVER_KEYS } from './backup.js';
import { u8len } from './datause.js';

export const MIG = Object.freeze({ partBytes: 34000, maxRawKey: 32 * 1024 * 1024, maxTotal: 200 * 1024 * 1024, tries: 3, stageDb: 'pt-mig', stageTtlMs: 864e5 });
export const MIG_MSG = Object.freeze({ secret: '키가 섞여 있어 멈췄어요', big: '기록이 너무 커요', fail: '서버로 못 옮겼어요 · 다시 눌러 주세요', bad: '받은 기록이 깨졌어요 · 다시 받아요' });
// 학습 기록 없이 옮길 때 (가벼운 옮기기)
export const LITE_KEYS = ['state', 'run', 'settings', 'journal', 'notes', ...LEVER_KEYS];
// 늘 따로 만드는 것 (맨 마지막 · 멈춘 뒤 다시 보냄)
export const LAST_KEYS = ['state', 'run', 'settings'];

// ── base64url · gzip (아이폰 16.4+ CompressionStream · 없으면 raw)
export function b64u(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function unb64u(s) { const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function pipe(u8, T) { const s = new Blob([u8]).stream().pipeThrough(T); return new Uint8Array(await new Response(s).arrayBuffer()); }
export const canGz = () => typeof globalThis.CompressionStream === 'function' && typeof globalThis.DecompressionStream === 'function';
export async function encode(raw, { gz = canGz() } = {}) {
  const u8 = new TextEncoder().encode(String(raw));
  if (gz) { try { return { enc: 'gz', bytes: await pipe(u8, new CompressionStream('gzip')) }; } catch { /* raw 로 */ } }
  return { enc: 'raw', bytes: u8 };
}
export async function decode(enc, bytes) {
  const u8 = enc === 'gz' ? await pipe(bytes, new DecompressionStream('gzip')) : bytes;
  return new TextDecoder().decode(u8);
}
// 글 하나 → 조각들 (보낼 모양)
export async function partsOf(sid, k, raw, opt = {}) {
  const h = fnv2(raw), { enc, bytes } = await encode(raw, opt), pb = opt.partBytes || MIG.partBytes;
  const n = Math.max(1, Math.ceil(bytes.length / pb)), out = [];
  for (let i = 0; i < n; i++) out.push({ sid, k, i, n, h, enc, b: b64u(bytes.subarray(i * pb, (i + 1) * pb)) });
  return out;
}
// 조각들 → 글 (h 확인) · 모자라거나 다르면 null
export async function joinItem(parts) {
  if (!parts?.length) return null;
  const n = +parts[0].n, h = parts[0].h, enc = parts[0].enc;
  const by = new Map(); for (const p of parts) if (p && p.h === h && +p.n === n && p.enc === enc) by.set(+p.i, unb64u(p.b));
  if (by.size !== n) return null;
  let len = 0; for (let i = 0; i < n; i++) len += by.get(i).length;
  const all = new Uint8Array(len); let o = 0;
  for (let i = 0; i < n; i++) { all.set(by.get(i), o); o += by.get(i).length; }
  let raw; try { raw = await decode(enc, all); } catch { return null; }
  return fnv2(raw) === h ? raw : null;
}

// ── 이 폰의 실제 키 값 (8글자 이상) → 나가는 글에 있으면 멈춤
export function secretVals(cfg) { return SECRET_KEYS.map(k => cfg?.[k]).filter(v => typeof v === 'string' && v.trim().length >= 8).map(v => v.trim()); }
export function leakIn(raw, vals) { const s = String(raw ?? ''); return vals.some(v => s.includes(v)); }

// ── 옮길 키 목록 · 글
//  S: store.js (rawOf · IDB_KEYS) · run: 이 폰의 근무 상태 {run, auto, kill} · full=false 면 가벼운 옮기기
export function migKeys({ ls = globalThis.localStorage, S, full = true } = {}) {
  const names = new Set();
  try { for (let i = 0; i < (ls?.length || 0); i++) { const k = ls.key(i); if (typeof k === 'string' && k.startsWith('pt.')) names.add(k.slice(3)); } } catch { /* 그대로 */ }
  for (const k of S?.IDB_KEYS || []) names.add(k);
  const ok = k => classify(k) !== 'deny' && !SKIP.has(k) && !LAST_KEYS.includes(k);
  let ks = [...names].filter(ok);
  if (!full) ks = ks.filter(k => LITE_KEYS.includes(k));
  return [...ks.sort(), ...LAST_KEYS];
}
export function rawOfKey(k, { S, run = null } = {}) {
  if (k === 'run') return JSON.stringify(run && typeof run === 'object' ? { run: !!run.run, auto: !!run.auto, kill: !!run.kill } : { run: false, auto: false, kill: false });
  const raw = S.rawOf(k);
  if (raw == null) return null;
  if (k === 'settings') { try { return JSON.stringify(stripSettings(JSON.parse(raw))); } catch { return null; } }
  return raw;
}
// 지금 기록의 지문 목록 {k: h} (+ 글 · 크기)
export function snapshot({ ls, S, run, full = true, cfg }) {
  const vals = secretVals(cfg), out = new Map();
  let total = 0;
  for (const k of migKeys({ ls, S, full })) {
    const raw = rawOfKey(k, { S, run });
    if (raw == null) continue;
    if (leakIn(raw, vals)) throw Object.assign(new Error(MIG_MSG.secret), { code: 'secret', k });
    const size = u8len(raw);
    if (size > MIG.maxRawKey) throw Object.assign(new Error(MIG_MSG.big), { code: 'toolarge', k });
    total += size;
    out.set(k, { raw, h: fnv2(raw), size });
  }
  if (total > MIG.maxTotal) throw Object.assign(new Error(MIG_MSG.big), { code: 'toolarge' });
  return { items: out, total };
}
export const manifestOf = snap => Object.fromEntries([...snap.items].map(([k, x]) => [k, x.h]));

// ── 켜기: 폰 → 서버 (link: srvlink makeLink 의 post/get)
//  have: 서버가 다 받은 {k:h} · only: 이 키만 · onProgress(sentBytes, totalBytes, k)
//  stop(): true 면 조각 사이에서 바로 그만 (켜기 멈춤 중 손절이 뜸 · 🔧 v228b 검사)
export async function upload({ link, sid, snap, keys = null, onProgress = () => {}, gz, partBytes, wait = ms => new Promise(r => setTimeout(r, ms)), stop = () => false }) {
  let have = {};
  try { const r = await link.get(`migr/have?sid=${encodeURIComponent(sid)}`); if (r.j?.ok && r.j.have && typeof r.j.have === 'object') have = r.j.have; } catch { /* 처음부터 */ }
  const list = [...snap.items].filter(([k, x]) => (!keys || keys.includes(k)) && have[k] !== x.h);
  const total = list.reduce((a, [, x]) => a + x.size, 0);
  let sent = 0;
  onProgress(0, total, '');
  for (const [k, x] of list) {
    const parts = await partsOf(sid, k, x.raw, { gz, partBytes });
    for (const p of parts) {
      if (stop()) throw Object.assign(new Error('stop'), { code: 'stop' });
      let ok = false, last = null;
      for (let t = 0; t < MIG.tries && !ok; t++) {
        try {
          const r = await link.post('migr/put', p);
          if (r.j?.ok) ok = true;
          else if (r.j && r.j.ok === false) throw Object.assign(new Error(String(r.j.msg || MIG_MSG.fail)), { code: r.j.why || 'fail', hard: true });
          else last = new Error(`http ${r.status}`);
        } catch (e) { if (e.hard) throw e; last = e; }
        if (!ok) await wait(800 * (t + 1));
      }
      if (!ok) throw Object.assign(last || new Error(MIG_MSG.fail), { code: 'net' });
    }
    sent += x.size; onProgress(sent, total, k);
  }
  return { sent: list.map(([k]) => k), bytes: total };
}

// ── 끄기: 서버 → 폰 (임시 저장소)
//  stage: { getMany(keys), putMany(obj, del) } (IndexedDB 'pt-mig' · 시험은 메모리)
export async function openStage(factory = globalThis.indexedDB) {
  const { openKV } = await import('./idb.js');
  return openKV(factory, MIG.stageDb);
}
export async function stageMeta(stage) { try { const o = await stage.get('meta'); return o && typeof o === 'object' ? o : null; } catch { return null; } }
export async function clearStage(stage) {
  const m = await stageMeta(stage);
  const del = ['meta', 'commit', ...Object.keys(m?.have || {}).map(k => 'k:' + k)];
  try { await stage.putMany({}, del); } catch { /* 그대로 */ }
}
// manifest {k: {h, size, n}} 중 임시 저장소에 없거나 다른 것만 받음
export async function download({ link, sid, manifest, stage, keys = null, onProgress = () => {}, now = () => Date.now() }) {
  let meta = await stageMeta(stage);
  if (!meta || meta.sid !== sid || now() - (+meta.at || 0) > MIG.stageTtlMs) { await clearStage(stage); meta = { sid, at: now(), have: {} }; }
  const list = Object.entries(manifest || {}).filter(([k, x]) => (!keys || keys.includes(k)) && meta.have[k] !== x?.h);
  const total = list.reduce((a, [, x]) => a + (+x?.size || 0), 0);
  let got = 0; onProgress(0, total, '');
  for (const [k, x] of list) {
    const n = Math.max(1, +x.n || 1), parts = [];
    for (let i = 0; i < n; i++) {
      const r = await link.get(`migr/get?sid=${encodeURIComponent(sid)}&k=${encodeURIComponent(k)}&i=${i}`, 20e3);
      if (!r.j?.ok && !(r.j && 'b' in r.j)) throw Object.assign(new Error(String(r.j?.msg || MIG_MSG.fail)), { code: r.j?.why || 'net' });
      parts.push({ k, i: +r.j.i, n: +r.j.n, h: r.j.h, enc: r.j.enc, b: r.j.b });
    }
    const raw = await joinItem(parts);
    if (raw == null || fnv2(raw) !== x.h) throw Object.assign(new Error(MIG_MSG.bad), { code: 'mismatch', k });
    meta.have[k] = x.h;
    await stage.putMany({ ['k:' + k]: raw, meta: { ...meta, at: now() } });
    got += +x.size || 0; onProgress(got, total, k);
  }
  return meta;
}
// 서버가 끄기를 확정한 뒤: 임시 저장소 → 진짜 기록 (설정은 이 폰 키·서버 주소와 합침) · state 는 맨 뒤 · 다시 읽어 지문 확인
//  S: store.js (importRaw · rawOf · settings) · 돌려줌 {ok, bad:[k], run}
export async function applyStage({ stage, S, manifest, phoneCfg }) {
  const meta = await stageMeta(stage);
  if (!meta) return { ok: false, bad: ['meta'] };
  const keys = Object.keys(manifest || {}).filter(k => meta.have[k] === manifest[k]?.h);
  const missing = Object.keys(manifest || {}).filter(k => meta.have[k] !== manifest[k]?.h);
  if (missing.length) return { ok: false, bad: missing };
  const got = await stage.getMany(keys.map(k => 'k:' + k));
  const order = [...keys.filter(k => !LAST_KEYS.includes(k)), ...LAST_KEYS.filter(k => keys.includes(k))];
  const bad = [], soft = []; let run = null;
  // 🔧 v228b 검사: importRaw 가 폰 저장소에 못 쓰면(용량) 메모리에만 남아 rawOf 는 맞게 읽힘 → 쓴 결과(true/false)도 봄
  //  보유·설정·근무(LAST_KEYS) 를 못 쓰면 실패 (엔진 안 켬 · 다시 시도) · 학습 기록은 한 번 더 써 보고 안 되면 soft (메모리 값으로 매매는 가능 · 오류 기록)
  const wrote = (k, raw) => { let w = false; try { w = S.importRaw(k, raw) !== false; } catch { w = false; } return w && S.rawOf(k) === raw; };
  const put = (k, raw) => { if (wrote(k, raw) || wrote(k, raw)) return; (LAST_KEYS.includes(k) ? bad : soft).push(k); };
  for (const k of order) {
    let raw = got['k:' + k];
    if (typeof raw !== 'string' || fnv2(raw) !== manifest[k].h) { bad.push(k); continue; }
    if (k === 'run') { try { run = JSON.parse(raw); } catch { run = null; } continue; }
    if (k === 'settings') {
      try {
        const srv = stripSettings(JSON.parse(raw)), mine = phoneCfg || {};
        const keep = Object.fromEntries([...SECRET_KEYS.filter(x => x !== 'fenceTok'), 'relayIP', 'srvMode'].filter(x => x in mine).map(x => [x, mine[x]]));
        raw = JSON.stringify({ ...srv, ...keep });
      } catch { bad.push(k); continue; }
    }
    if (k === 'state' && bad.length) { bad.push(k); continue; } // 다른 게 깨졌으면 보유는 넣지 않음 (다시 시도)
    put(k, raw);
  }
  if (soft.length) { try { console.error(`☁️ 받은 기록 ${soft.join(',')} 을(를) 폰에 못 씀 (메모리에만)`); } catch { /* 기록만 */ } }
  return { ok: !bad.length, bad, soft, run };
}
// 메모리 임시 저장소 (시험 · IndexedDB 가 없을 때)
export function memStage() {
  const m = new Map();
  return {
    getMany: async ks => Object.fromEntries(ks.filter(k => m.has(k)).map(k => [k, m.get(k)])),
    get: async k => (m.has(k) ? m.get(k) : null),
    putMany: async (o, del = []) => { for (const [k, v] of Object.entries(o)) m.set(k, v); for (const k of del) m.delete(k); return true; },
    close() {}, _m: m,
  };
}
