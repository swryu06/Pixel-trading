// 💾 v228.17 자동 백업 (대표님 손 안 대고 · 매일 · 키 안 넣음)
//  · 엔진이 도는 기기(보통 폰 · ☁️ 서버 모드면 서버 안의 앱)가 하루 한 번 (근무가 끝난 뒤 · 아니면 24시간마다) backup.js makeBackup 그대로 사본을 만듦
//    + 새 버전 적용 직전('새 버전 전') · 되돌리기 직전('되돌리기 전') 사본 · 주문·회의가 도는 중엔 절대 안 만듦 (update.js updBusy 그대로)
//  · 보관: 이 기기의 큰 저장소(IndexedDB) 안 따로 만든 DB 'ptbak' (기록 DB 'pt' 와 판(version)·칸이 따로 → 기록 DB 를 절대 안 건드림)
//    gzip(CompressionStream · 안 되면 그대로) · 매일 7개 + 새 버전 전/되돌리기 전 3개 · 서버에서 받은 사본 7개 (폰)
//  · 키: makeBackup 이 설정의 키 칸(SECRET_KEYS)을 빼고 · 여기서 기록마다 이 기기의 실제 키 값(빗썸·Claude·서버 비밀번호·텔레그램)을 찾아
//    섞인 기록은 통째로 빼고 알림 · 마지막으로 다 만든 글 전체를 한 번 더 찾아 있으면 사본을 아예 안 만듦 (migrate.js secretVals · leakIn)
//  · 크기: 너무 크면(AB.rawCap) 다시 쌓이는 큰 기록(장면·이때 샀다면·뉴스·대화…)부터 빼고 · 그래도 크면 안 만들고 알림 · 거래 기록·보유는 절대 안 지움
//  · ☁️ 서버 모드 폰: 하루 한 번 서버의 가장 새 자동 백업을 조각으로 받아(ackAudit 'KRW-ZZBK…' 터널 · viewdata.js 와 같은 길 · 서버 프로그램 안 바꿈)
//    지문(fnv2) 확인 → 이 폰 키 값으로 한 번 더 찾기 → 이 폰 큰 저장소에 7개까지 · 다른 서버·텔레그램으로는 절대 안 보냄
import { makeBackup, BACKUP_APP, SECRET_KEYS } from './backup.js';
import { encode, decode, b64u, joinItem, secretVals, leakIn } from './migrate.js';
import { openKV } from './idb.js';
import { fnv2 } from './synccore.js';
import { tag6 } from './viewdata.js';

export const AB_DB = 'ptbak';
export const AB = Object.freeze({
  keepDay: 7, keepPre: 3, keepSrv: 7,
  dayMs: 24 * 3600e3, preGapMs: 10 * 60e3, tickMs: 60e3,
  rawCap: 48 * 1024 * 1024, zCap: 16 * 1024 * 1024, storeCap: 160 * 1024 * 1024,
  part: 30000, maxParts: 600, pullGapMs: 30 * 60e3, oldGapMs: 6 * 3600e3, tries: 3, verMs: 180e3,
});
export const KIND_KO = Object.freeze({ day: '매일', upd: '새 버전 전', rst: '되돌리기 전', srv: '서버에서 받음' });
// 너무 클 때 먼저 빼는 기록 (다시 쌓이거나 화면용 · 큰 순서로) — 거래 일지·보유·설정·교훈·수칙은 절대 안 뺌
export const AB_DROP = Object.freeze(['scene2', 'iftrail', 'newsLog', 'newsLogCn', 'themeLog', 'meetings', 'sellmeets', 'asks', 'chiefLog', 'makerLog', 'simcal', 'eqsnap', 'deskLog', 'bigLog']);
const NEVER_DROP = new Set(['journal', 'settings', 'lessons', 'outcomes', 'rules', 'idSeq']);
export const kstDay = ms => (Number.isFinite(+ms) ? new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
export const kstHM = ms => new Date(+ms + 9 * 3600e3).toISOString().slice(11, 16);
const ID_RE = /^[0-9A-Z]{6}$/;

// ── 사본 만들기 (순수 · 시험용) ─────────────────────────────────────────
//  ls: store.backupLS() · cfg: 이 기기 설정 (키 값 찾기용) → { obj, raw, dropped: [기록], trimmed: [기록], skip?: 'secret'|'big' }
export function buildCopy({ ls, cfg, now = Date.now(), rawCap = AB.rawCap } = {}) {
  const obj = makeBackup(ls, now), vals = secretVals(cfg), dropped = [], trimmed = [];
  for (const [k, v] of Object.entries(obj.data)) if (leakIn(v, vals) || leakIn(k, vals)) { delete obj.data[k]; dropped.push(k); }
  // settings 안에 키 칸이 남아 있으면 (makeBackup 이 빼지만 한 번 더)
  try { if (obj.data.settings) { const o = JSON.parse(obj.data.settings); if (SECRET_KEYS.some(s => s in o)) { for (const s of SECRET_KEYS) delete o[s]; obj.data.settings = JSON.stringify(o); } } } catch { delete obj.data.settings; dropped.push('settings'); }
  let raw = JSON.stringify(obj);
  if (raw.length > rawCap) {
    const cands = AB_DROP.filter(k => typeof obj.data[k] === 'string').sort((a, b) => obj.data[b].length - obj.data[a].length);
    for (const k of cands) { if (raw.length <= rawCap) break; if (NEVER_DROP.has(k)) continue; delete obj.data[k]; trimmed.push(k); raw = JSON.stringify(obj); }
    if (trimmed.length) obj.trim = trimmed;
    raw = JSON.stringify(obj);
    if (raw.length > rawCap) return { obj: null, raw: '', dropped, trimmed, skip: 'big' };
  }
  if (leakIn(raw, vals)) return { obj: null, raw: '', dropped, trimmed, skip: 'secret' }; // 마지막 검사: 어디에도 키 값이 있으면 안 만듦
  return { obj, raw, dropped, trimmed };
}

// ── 보관 개수 (순수): 매일 7 · 새 버전 전/되돌리기 전 합쳐 3 · 서버에서 받은 것 7 → { keep, drop } (최신이 앞)
export function prune(list, { keepDay = AB.keepDay, keepPre = AB.keepPre, keepSrv = AB.keepSrv } = {}) {
  const by = [...(list || [])].sort((a, b) => b.at - a.at), keep = [], drop = [], n = { day: 0, pre: 0, srv: 0 };
  for (const m of by) {
    const g = m.kind === 'day' ? 'day' : m.kind === 'srv' ? 'srv' : 'pre';
    const lim = g === 'day' ? keepDay : g === 'srv' ? keepSrv : keepPre;
    if (n[g] < lim) { n[g]++; keep.push(m); } else drop.push(m);
  }
  return { keep, drop };
}
// 전체 크기 한도: 넘으면 가장 오래된 백업 사본만 지움 (방금 만든 것 · 기록 DB 는 안 건드림)
export function capStore(list, { cap = AB.storeCap, keepId = '' } = {}) {
  const by = [...list].sort((a, b) => a.at - b.at), drop = [];
  let tot = by.reduce((s, m) => s + (+m.z || 0), 0);
  for (const m of by) { if (tot <= cap) break; if (m.id === keepId) continue; drop.push(m); tot -= +m.z || 0; }
  return { keep: list.filter(m => !drop.includes(m)), drop };
}

// ── 언제 만들지 (순수): 켜짐 · 한가함 · 오늘 매일 사본 없음 · (근무 끝 'off' 또는 지난 매일 사본에서 24시간)
export function dayDue(list, { now = Date.now(), phase = '', idle = true, on = true } = {}) {
  if (!on || !idle) return false;
  const days = (list || []).filter(m => m.kind === 'day').sort((a, b) => b.at - a.at), last = days[0];
  if (!last) return true;
  if (last.day === kstDay(now)) return false;
  return phase === 'off' || now - last.at >= AB.dayMs;
}
// 같은 종류 사본을 방금(10분 안) 만들었으면 또 안 만듦
export const preDue = (list, kind, now = Date.now()) => !(list || []).some(m => m.kind === kind && now - m.at < AB.preGapMs);
// 오늘 자동 백업이 있는 날 (🔔 '오늘 기록 백업' 알림을 안 띄움)
export function lastDay(list, srvList = []) { let at = 0; for (const m of [...(list || []), ...(srvList || [])]) if (+m.at > at) at = +m.at; return at ? kstDay(at) : ''; }

// ── 터널 이름 (A-Z0-9 · 서버 프로그램의 코인 이름 모양 'KRW-' + 20자 안) ──
export const BK_PRE = 'KRW-ZZBK';
export const isBkM = m => typeof m === 'string' && m.startsWith(BK_PRE) && /^KRW-[A-Z0-9]{1,20}$/.test(m);
export const mList = () => `${BK_PRE}L000000`;
export function mBkPart(id, i) { if (!ID_RE.test(String(id)) || !(Number.isInteger(i) && i >= 0 && i < 36 ** 3)) return null; return `${BK_PRE}P${id}${i.toString(36).toUpperCase().padStart(3, '0')}`; }
export function parseBk(m) {
  if (!isBkM(m)) return null;
  const r = m.slice(BK_PRE.length);
  if (r === 'L000000') return { op: 'L' };
  if (/^P[0-9A-Z]{9}$/.test(r)) return { op: 'P', id: r.slice(1, 7), i: parseInt(r.slice(7), 36) };
  return null;
}
const metaOut = m => ({ id: m.id, kind: m.kind, at: m.at, n: m.n, raw: m.raw, z: m.z, h: m.h, enc: m.enc, np: Math.max(1, Math.ceil((+m.z || 0) / AB.part)), ver: m.ver || '' });
const okMeta = m => m && typeof m === 'object' && ID_RE.test(String(m.id)) && Number.isFinite(+m.at) && +m.at > 0 && typeof m.h === 'string' && (m.enc === 'gz' || m.enc === 'raw');

// 받은 사본 글 검사 (순수): 픽셀 트레이딩 백업 · 설정에 키 칸 없음 · 이 기기의 키 값 없음 → { ok, obj, why }
export function checkIn(raw, vals = []) {
  let obj; try { obj = JSON.parse(raw); } catch { return { ok: false, why: 'bad' }; }
  if (!obj || obj.app !== BACKUP_APP || !obj.data || typeof obj.data !== 'object') return { ok: false, why: 'bad' };
  try { if (obj.data.settings) { const o = JSON.parse(obj.data.settings); if (SECRET_KEYS.some(s => o && o[s] != null && o[s] !== '')) return { ok: false, why: 'secret' }; } } catch { return { ok: false, why: 'bad' }; }
  if (leakIn(raw, vals)) return { ok: false, why: 'secret' };
  return { ok: true, obj };
}

// ── 실행기 ──────────────────────────────────────────────────────────────
//  S: store.js (backupLS) · cfg(): 이 기기 설정 · busy(): '' 이면 한가 (update.js updBusy) · phase(): 근무 단계
//  srv(): ☁️ 서버 모드 폰이면 { link } (link.vdPost(m) → {j:{run}}) · 아니면 null · srvBusy(): 켜기/끄기 중
//  open(): 백업 DB 열기 (시험: 가짜) · log(t): 대화 기록
export function makeAutoBak({ S, cfg = () => ({}), busy = () => '', phase = () => '', ver = () => '', srv = () => null, srvBusy = () => false,
  factory = globalThis.indexedDB, open = null, now = () => Date.now(), log = () => {}, gz, wait = ms => new Promise(r => setTimeout(r, ms)), onChange = () => {} } = {}) {
  let db = null, opening = null, idx = { v: 1, list: [], pull: { day: '', at: 0, tryAt: 0, srv: [], old: 0, err: '' } }, loaded = false, working = false, lastErr = '', lastSkip = '';
  const on = () => { try { return cfg()?.autoBak !== false; } catch { return true; } };
  async function kv() {
    if (db) return db;
    if (!opening) opening = (open ? open() : openKV(factory, AB_DB, () => { db = null; })).then(d => { db = d; return d; }).finally(() => { opening = null; });
    return opening;
  }
  async function load() {
    if (loaded) return idx;
    const d = await kv(); const o = await d.get('idx');
    if (o && typeof o === 'object' && Array.isArray(o.list)) idx = { v: 1, ver: typeof o.ver === 'string' ? o.ver : '', list: o.list.filter(okMeta), pull: { ...idx.pull, ...(o.pull && typeof o.pull === 'object' ? o.pull : {}) } };
    loaded = true; return idx;
  }
  const saveIdx = (put = {}, del = []) => kv().then(d => d.putMany({ ...put, idx: JSON.parse(JSON.stringify(idx)) }, del));
  // 사본 하나 넣기 (보관 개수·크기 정리를 같은 거래로)
  async function store(meta, bytes) {
    await load();
    const list = [...idx.list.filter(m => m.id !== meta.id), meta];
    const p = prune(list), c = capStore(p.keep, { keepId: meta.id });
    const drop = [...p.drop, ...c.drop];
    if (!c.keep.includes(meta)) { lastSkip = 'cap'; return null; }
    idx.list = c.keep;
    await saveIdx({ ['c:' + meta.id]: { enc: meta.enc, b: bytes } }, drop.map(m => 'c:' + m.id));
    onChange(); return meta;
  }
  // 사본 만들기 (kind: day · upd · rst) · force: 켜짐·한가 검사를 건너뜀 (되돌리기 전 — 대표님이 누름)
  async function take(kind = 'day', { force = false } = {}) {
    for (let i = 0; force && working && i < 30; i++) await wait(300); // 되돌리기 전: 하던 일(매일 사본·받기)이 끝나길 잠깐 기다림
    if (working) return null;
    if (!force && (!on() || busy())) return null;
    working = true;
    try {
      const t = now(), c = cfg() || {};
      const r = buildCopy({ ls: S.backupLS(), cfg: c, now: t });
      if (r.dropped.length) log(`💾 자동 백업: ${r.dropped.join('·')} 기록에 키 값이 섞여 있어 그 기록은 빼고 만들었어요`);
      if (r.trimmed.length) log(`💾 자동 백업: 너무 커서 다시 쌓이는 기록(${r.trimmed.join('·')})은 빼고 만들었어요`);
      if (r.skip) { lastSkip = r.skip; log(r.skip === 'secret' ? '💾 자동 백업을 안 만들었어요: 키 값이 섞여 있어요' : '💾 자동 백업을 안 만들었어요: 기록이 너무 커요 (거래 기록은 그대로)'); return null; }
      if (!force && busy()) return null; // 만드는 사이 주문이 시작됨 → 다음에
      const { enc, bytes } = await (gz || encode)(r.raw);
      if (bytes.length > AB.zCap) { lastSkip = 'big'; log('💾 자동 백업을 안 만들었어요: 기록이 너무 커요 (거래 기록은 그대로)'); return null; }
      const h = fnv2(r.raw);
      const meta = { id: tag6(`${t}:${h}:${kind}`), kind, at: t, day: kstDay(t), ver: String(ver() || ''), n: Object.keys(r.obj.data).length, raw: r.raw.length, z: bytes.length, h, enc, ...(r.trimmed.length ? { trim: r.trimmed } : {}) };
      const ok = await store(meta, bytes);
      if (ok) { lastErr = ''; lastSkip = ''; }
      return ok;
    } catch (e) { lastErr = String(e?.message || e).slice(0, 80); return null; } finally { working = false; }
  }
  async function getRaw(id) {
    await load();
    const m = idx.list.find(x => x.id === id); if (!m) return null;
    const v = await (await kv()).get('c:' + id); if (!v || !v.b) return null;
    const raw = await decode(v.enc || m.enc, v.b instanceof Uint8Array ? v.b : new Uint8Array(v.b));
    return fnv2(raw) === m.h ? raw : null; // 깨진 사본은 안 씀
  }
  async function getObj(id) { const raw = await getRaw(id); if (raw == null) return null; try { return JSON.parse(raw); } catch { return null; } }

  // ── 서버 페이지: 폰이 묻는 터널 (srvhost cmd 'ackAudit' + 'KRW-ZZBK…') · 절대 던지지 않음 · 저장 안 함
  const cache = { id: '', bytes: null, at: 0, ok: false };
  async function tunnel(m) {
    const R = run => ({ ok: true, msg: '', run: { bk: 1, ...run } });
    try {
      const q = parseBk(m); if (!q) return R({ err: 'bad' });
      await load();
      if (q.op === 'L') return R({ op: 'L', list: idx.list.filter(x => x.kind !== 'srv').sort((a, b) => b.at - a.at).map(metaOut), at: now() });
      const meta = idx.list.find(x => x.id === q.id); if (!meta) return R({ err: 'gone', id: q.id });
      if (busy()) return R({ wait: 3000, id: q.id }); // 주문·회의 중: 뒤로
      if (cache.id !== q.id || !cache.bytes || now() - cache.at > AB.verMs) {
        const v = await (await kv()).get('c:' + q.id); if (!v?.b) return R({ err: 'gone', id: q.id });
        const bytes = v.b instanceof Uint8Array ? v.b : new Uint8Array(v.b);
        let raw = null; try { raw = await decode(meta.enc, bytes); } catch { raw = null; }
        const ok = raw != null && fnv2(raw) === meta.h && !leakIn(raw, secretVals(cfg())); // 보내기 전 서버 키 값으로 한 번 더
        Object.assign(cache, { id: q.id, bytes, at: now(), ok });
        if (!ok) log('💾 자동 백업 사본이 깨졌거나 키 값이 섞여 폰에 안 보냈어요');
      }
      if (!cache.ok) return R({ err: 'secret', id: q.id });
      const np = Math.max(1, Math.ceil(cache.bytes.length / AB.part));
      if (q.i >= np) return R({ err: 'need', id: q.id });
      return R({ op: 'P', id: q.id, i: q.i, n: np, h: meta.h, enc: meta.enc, b: b64u(cache.bytes.subarray(q.i * AB.part, (q.i + 1) * AB.part)) });
    } catch (e) { return R({ err: 'fail', m: String(e?.message || e).slice(0, 60) }); }
  }

  // ── 폰 (서버 모드): 서버의 가장 새 사본을 하루 한 번 받음
  const runOf = r => { const j = r?.j; return j && typeof j === 'object' && j.run && typeof j.run === 'object' && j.run.bk ? j.run : null; };
  async function call(link, m) {
    for (let t = 0, w = 0; ; t++) {
      let r = null; try { r = await link.vdPost(m); } catch (e) { if (t >= AB.tries - 1) throw e; await wait(800 * (t + 1)); continue; }
      const run = runOf(r);
      if (!run) { const j = r?.j; if (j && j.ok === true && !('run' in j)) throw Object.assign(new Error('old'), { old: true }); if (t >= AB.tries - 1) throw new Error(String(j?.why || j?.msg || 'busy').slice(0, 40)); await wait(800 * (t + 1)); continue; }
      if (run.wait && w < 5) { w++; t--; await wait(Math.min(10e3, +run.wait || 1500)); continue; }
      return run;
    }
  }
  async function pull({ force = false } = {}) {
    const s = srv(); if (!s?.link) return { skip: 'off' };
    if (srvBusy() || working) return { skip: 'busy' };
    await load();
    const t = now(), P = idx.pull, today = kstDay(t);
    if (!force && P.day === today) return { skip: 'done' };
    if (!force && t - (+P.tryAt || 0) < AB.pullGapMs) return { skip: 'gap' };
    if (!force && +P.old && t - +P.old < AB.oldGapMs) return { skip: 'old' };
    working = true; P.tryAt = t;
    try {
      const L = await call(s.link, mList());
      if (!Array.isArray(L.list)) throw new Error('bad');
      const list = L.list.filter(okMeta).map(m => ({ id: m.id, kind: String(m.kind || 'day'), at: +m.at, n: +m.n || 0, z: +m.z || 0, h: m.h, enc: m.enc, np: +m.np || 1 }));
      P.srv = list.slice(0, 20); P.srvAt = t; P.old = 0;
      const top = [...list].sort((a, b) => b.at - a.at)[0];
      if (!top) { P.day = today; P.err = ''; await saveIdx(); onChange(); return { ok: true, none: true }; }
      if (idx.list.some(m => m.kind === 'srv' && m.src === top.id)) { P.day = today; P.err = ''; await saveIdx(); onChange(); return { ok: true, have: true }; }
      if (top.np > AB.maxParts) throw new Error('big');
      const parts = []; let n = 1;
      for (let i = 0; i < n; i++) {
        const mp = mBkPart(top.id, i); if (!mp) throw new Error('bad');
        const r = await call(s.link, mp);
        if (r.err || typeof r.b !== 'string') throw new Error(String(r.err || 'bad'));
        if (i === 0) { n = Math.max(1, Math.min(AB.maxParts, +r.n || 1)); if (r.h !== top.h || r.enc !== top.enc) throw new Error('bad'); }
        else if (+r.n !== n || r.h !== top.h || r.enc !== top.enc || r.id !== top.id) throw new Error('bad');
        parts.push({ k: 'bak', i, n, h: top.h, enc: top.enc, b: r.b });
      }
      const raw = await joinItem(parts); // 조각 순서·지문(fnv2) 확인 · 하나라도 깨지면 null
      if (raw == null) throw new Error('bad');
      const ck = checkIn(raw, secretVals(cfg())); // 이 폰 키 값으로 한 번 더
      if (!ck.ok) { if (ck.why === 'secret') log('💾 서버 자동 백업에 키 값이 섞여 있어 이 폰에 안 넣었어요'); throw new Error(ck.why); }
      const { enc, bytes } = await (gz || encode)(raw);
      const meta = { id: tag6(`srv:${top.id}:${top.at}`), kind: 'srv', src: top.id, srcKind: top.kind, at: top.at, got: t, day: kstDay(top.at), ver: String(ck.obj.ver || ''), n: Object.keys(ck.obj.data).length, raw: raw.length, z: bytes.length, h: top.h, enc };
      const ok = await store(meta, bytes);
      if (ok) { P.day = today; P.err = ''; P.at = t; }
      await saveIdx(); onChange();
      return ok ? { ok: true, got: meta.id } : { err: 'cap' };
    } catch (e) {
      if (e?.old) P.old = t;
      P.err = e?.old ? 'old' : String(e?.message || e).slice(0, 40);
      try { await saveIdx(); } catch { /* 다음에 */ }
      return { err: P.err };
    } finally { working = false; }
  }

  // 1분마다: 서버 모드 폰이면 받기만 (이 폰 기록은 낡음) · 아니면 이 기기에서 매일 사본
  async function tick() {
    try {
      await load();
      if (!on()) return { skip: 'off' };
      if (srv()) return await pull();
      // 새 버전으로 처음 켜짐: 바뀐 판의 첫 사본 (서버는 프로그램이 페이지를 다시 열어 새 버전이 됨 · 다시 열기 전 신호가 없음)
      const v = String(ver() || '');
      if (v && idx.ver !== v) {
        let m = null;
        if (idx.ver && preDue(idx.list, 'upd', now())) { if (busy()) return { skip: 'busy' }; m = await take('upd'); } // 적용 직전 사본(10분 안)이 있으면 또 안 만듦
        idx.ver = v; await saveIdx(); // 한 판에 한 번만 (못 만들었어도 매분 다시 만들지 않음)
        if (m) return { took: m.id };
      }
      if (dayDue(idx.list, { now: now(), phase: phase(), idle: !busy(), on: true })) { const m = await take('day'); return { took: m?.id || '' }; }
      return { skip: 'none' };
    } catch (e) { lastErr = String(e?.message || e).slice(0, 80); return { err: lastErr }; }
  }
  // 새 버전 적용 직전 · 되돌리기 직전 (기다리는 시간은 부르는 쪽이 정함)
  async function before(kind) {
    try { await load(); if (kind === 'upd' && !preDue(idx.list, 'upd', now())) return null; return await take(kind, { force: kind === 'rst' }); } catch { return null; }
  }
  async function remove(id) { await load(); idx.list = idx.list.filter(m => m.id !== id); await saveIdx({}, ['c:' + id]); onChange(); }
  function status() {
    const list = [...idx.list].sort((a, b) => b.at - a.at), P = idx.pull;
    return { on: on(), loaded, list, srv: P.srv || [], srvAt: +P.srvAt || 0, pullDay: P.day || '', pullErr: P.err || '', err: lastErr, skip: lastSkip, last: list[0] || null, day: lastDay(list, srv() ? P.srv : []) };
  }
  return { tick, take, before, pull, tunnel, getRaw, getObj, remove, status, load, get idx() { return idx; } };
}

// 화면 한 줄: '💾 자동 백업: 마지막 오늘 14:05 · 서버 3개 · 이 폰 5개'
export function abLine(s, { now = Date.now(), srvMode = false } = {}) {
  if (!s) return '';
  if (!s.on) return '💾 자동 백업: 꺼짐 (⚙ 🛡 안전장치에서 켜요)';
  const mine = s.list.length, srvN = (s.srv || []).length;
  const all = [...s.list, ...(srvMode ? s.srv || [] : [])].sort((a, b) => b.at - a.at)[0];
  const when = !all ? '아직 없음' : kstDay(all.at) === kstDay(now) ? `오늘 ${kstHM(all.at)}` : `${kstDay(all.at).slice(5).replace('-', '/')} ${kstHM(all.at)}`;
  return `💾 자동 백업: 마지막 ${when}${srvMode ? ` · 서버 ${srvN}개` : ''} · 이 폰 ${mine}개`;
}
// 목록 한 줄 글
export function abRow(m, now = Date.now()) {
  const d = kstDay(m.at) === kstDay(now) ? '오늘' : kstDay(m.at).slice(5).replace('-', '/');
  const mb = (+m.raw || 0) / 1048576;
  return `${d} ${kstHM(m.at)} · ${KIND_KO[m.kind] || m.kind} · 기록 ${m.n}종 · ${mb >= 0.1 ? mb.toFixed(1) + 'MB' : Math.max(1, Math.round((+m.raw || 0) / 1024)) + 'KB'}`;
}
export const AB_MSG = Object.freeze({
  srvRestore: '서버 되돌리기는 파일로 받아서 기존 이전 기능으로 (파일로 받기 → ☁️ 서버 모드 끄기 → 📂 백업 불러오기 → 다시 켜기)',
  busy: '주문·회의 중이에요 · 끝난 뒤 다시 눌러 주세요',
  ask: (when) => `${when} 자동 백업으로 기록을 되돌립니다. 지금 기록은 '되돌리기 전' 사본으로 먼저 남겨요. 보유 코인·키·가상/실전 모드·전달 서버는 그대로 둡니다. 계속할까요?`,
  gone: '그 사본을 못 읽었어요 (깨졌거나 지워짐)',
});
