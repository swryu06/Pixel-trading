// ☁️ v228 서버 모드 (서버 = 고정 매매 주인) · 켜고 끄는 두 절차만 (폰이 누를 때만)
// pt-srv-ver: srv-5
//  한 비트: /var/lib/pt-fence/mode-on (있으면 서버만 매수 · Caddy 가 폰 매수를 409) · 바꾸는 곳은 commitOn(만듦) · commitOff(지움) 두 곳뿐
//  /var/lib/pt-srv/mode.json = 설명 { mode:'off'|'on', sid, dev, at, phase:'idle'|'arming'|'handing', step, err, legacy?, forced?, unknown? } · 파일(비트)이 이김
//  임대·번호·정책·넘겨받기·T1..T8 없음 · 저절로 바뀌는 일 없음 (runner 다시 켜짐·크롬 죽음도 바꾸지 않음)
//  옮기기 조각은 거울 staging/mig-<sid>/ (30분 · 조각마다 시간 갱신 · runner 가 다시 켜져도 남음)
import { openSync, writeSync, fsyncSync, fdatasyncSync, closeSync, readFileSync, renameSync, mkdirSync, readdirSync, rmSync, statSync, existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fnv2, classify, validKey } from './synccore.mjs';

export const MODE = {
  offIdleMs: 90e3, // OFF-3: 주문이 끝나길 기다림
  offCommitWaitMs: 10e3, // OFF-5: 얼린 뒤 남은 주문
  offSilentMs: 60e3, // OFF-3 뒤 폰이 말이 없으면 되돌림
  stagingTtlMs: 30 * 60e3,
  pollMs: 500,
  partBytes: 33 * 1024, // gz 조각 (base64url 로 약 45KB · 본문 ≤ 48KB)
  keyMax: 32 << 20,
  totalMax: 200 << 20,
  phoneLogEveryMs: 10e3,
  journalMax: 4 << 20,
};
export const WHY = ['busy', 'nokeys', 'notidle', 'mismatch', 'need', 'changed', 'aborted', 'mode', 'old', 'toolarge', 'badsid'];
const MSG = {
  busy: '다른 전환이 진행 중이에요', nokeys: '서버에 빗썸 키가 없어요 (sudo pt-keys)', notidle: '주문 중이라 잠시 뒤 다시', mismatch: '옮긴 기록이 맞지 않아요 · 다시 보내요',
  need: '빠진 기록이 있어요 · 다시 보내요', changed: '그새 기록이 바뀌었어요 · 다시 받아요', aborted: '이미 취소된 전환이에요', mode: '서버 모드가 이미 그 상태예요',
  old: '서버 앱이 예전 것이에요 (새 앱 받기)', toolarge: '기록이 너무 커요', badsid: '전환 번호가 맞지 않아요',
};
export const no = (why, extra = {}) => ({ ok: false, why, msg: MSG[why] || why, ...extra });
const SID_RE = /^[0-9a-f]{16}$/;
const DEV_RE = /^[A-Za-z0-9_-]{1,40}$/;
const H_RE = /^[0-9a-f]{16}:\d{1,10}$/;
const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);
const sleepReal = ms => new Promise(r => setTimeout(r, ms));
// 폰이 받는 키: 서버 자신의 것(장치마다 다름)은 빼고 · state·run·settings 는 꼭
export const MIG_ALWAYS = ['state', 'run', 'settings'];
export const okKey = k => typeof k === 'string' && validKey(k) && (MIG_ALWAYS.includes(k) || classify(k) !== 'deny');
// 매니페스트 지문 (OFF-5 manifestH) = 키 이름 순으로 'k:h' 줄을 이은 글자의 fnv2 · run 은 뺌 (얼리면 근무 표시가 바뀜 · 폰은 얼리기 전 run 을 씀)
export const manifestHash = m => fnv2(Object.keys(m || {}).filter(k => k !== 'run').sort().map(k => `${k}:${typeof m[k] === 'object' ? m[k]?.h : m[k]}`).join('\n'));

// ── 디스크 (v227 lease.mjs 에서 가져옴)
export function fsyncDir(d) { try { const fd = openSync(d, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); } } catch { /* 일부 파일 시스템은 안 됨 */ } }
export function writeDurable(file, data, mode = 0o600) {
  const fd = openSync(file, 'w', mode);
  try { writeSync(fd, data); fsyncSync(fd); } finally { closeSync(fd); }
}
// tmp → fsync → rename → 폴더 fsync (중간에 꺼져도 예전 것 아니면 새 것)
export function atomicWrite(file, data, mode = 0o600) {
  const tmp = `${file}.tmp${process.pid}`;
  writeDurable(tmp, data, mode);
  renameSync(tmp, file);
  fsyncDir(path.dirname(file));
}

// X-PT-Ord: base64url(JSON) · 600 바이트까지 (폰 매도 기록용)
export function decodeOrd(s) {
  if (typeof s !== 'string' || !s || s.length > 800 || !/^[A-Za-z0-9_-]+={0,2}$/.test(s)) return null;
  let o;
  try { const b = Buffer.from(s, 'base64url'); if (b.length > 600) return null; o = JSON.parse(b.toString('utf8')); } catch { return null; }
  if (!plain(o)) return null;
  const out = {};
  if (o.m != null) { if (typeof o.m !== 'string' || !/^[A-Z]{2,5}-[A-Z0-9]{1,20}$/.test(o.m)) return null; out.m = o.m; }
  if (o.s != null) { if (o.s !== 'bid' && o.s !== 'ask') return null; out.s = o.s; }
  if (o.t != null) { if (!['price', 'limit', 'market'].includes(o.t)) return null; out.t = o.t; }
  for (const k of ['p', 'v']) if (o[k] != null) { const n = +o[k]; if (!Number.isFinite(n) || n < 0) return null; out[k] = n; }
  if (o.u != null) { if (typeof o.u !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(o.u)) return null; out.u = o.u; }
  if (o.ct != null) { if (!Number.isFinite(+o.ct)) return null; out.ct = +o.ct; }
  if (o.i != null) { if (typeof o.i !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(o.i)) return null; out.i = o.i; }
  return out;
}
// 펜스 기록 한 줄 (fdatasync · 4MB 넘으면 .1 로)
export function journalAppend(file, entry, maxBytes = MODE.journalMax) {
  try { if (statSync(file).size > maxBytes) renameSync(file, file + '.1'); } catch { /* 처음 */ }
  const fd = openSync(file, 'a', 0o600);
  try { writeSync(fd, JSON.stringify(entry) + '\n'); fdatasyncSync(fd); } finally { closeSync(fd); }
}
export function readJournal(file) {
  const out = [];
  for (const f of [file + '.1', file]) {
    let s = '';
    try { s = readFileSync(f, 'utf8'); } catch { continue; }
    for (const line of s.split('\n')) { if (!line) continue; try { const o = JSON.parse(line); if (plain(o)) out.push(o); } catch { /* 반쪽 줄 */ } }
  }
  return out;
}
// Caddy 폰 기록(phone.log) 한 줄 → { at, mth, side, uri, ord, dev, fb } · 통과(200)만 · 키·토큰은 Caddy 가 지운 뒤 씀
const h0 = (H, k) => { const v = H?.[k]; return Array.isArray(v) ? String(v[0] ?? '') : v == null ? '' : String(v); };
export function phoneLogEntry(line) {
  let o; try { o = JSON.parse(line); } catch { return null; }
  if (!plain(o) || o.status !== 200 || !plain(o.request) || !plain(o.request.headers)) return null;
  const H = {}; for (const [k, v] of Object.entries(o.request.headers)) H[k.toLowerCase()] = v;
  const at = Math.round(+o.ts * 1e3);
  if (!(at > 0)) return null;
  const mth = h0(H, 'x-forwarded-method').toUpperCase().slice(0, 10);
  if (mth !== 'POST' && mth !== 'DELETE') return null;
  const raw = h0(H, 'x-pt-ord'), side = h0(H, 'x-pt-side').slice(0, 4);
  const ord = raw ? decodeOrd(raw) : null;
  const dev = h0(H, 'x-pt-dev').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 8);
  const uri = h0(H, 'x-forwarded-uri').slice(0, 200).replace(/([?&](uuid|identifier)=)[^&]*/g, '$1…').slice(0, 120);
  return { at, mth, side, uri, ord, dev, fb: `${o.ts}:${h0(o.request, 'remote_port')}:${raw.slice(0, 60)}` };
}

// 🧰 예전 설치(v226·v227)에서 처음 켜질 때: 서버 앱이 하던 매매가 있으면 서버 모드 켜짐으로 이어 감
//  lease = v227 lease.json (있으면 그 주인) · status = 서버 앱 상태
export function legacyDecide({ status = null, lease = null } = {}) {
  if (lease && typeof lease.holder === 'string') return lease.holder === 'server' ? 'on' : 'off';
  const st = plain(status) ? status : null;
  if (!st) return 'wait'; // 앱 상태를 아직 모름 → 정하지 않음 (아무도 안 바뀜)
  // 가상(paper) 매매였으면 진짜 돈이 아님 → 꺼짐 (폰이 실전으로 계속 · 가상 보유를 진짜로 맡기지 않게) · 모드를 모르면 진짜로 봄
  if (st.mode === 'paper' || st.mode === 'dry') return 'off';
  const pos = Array.isArray(st.positions) ? st.positions.length : 0;
  const intents = Number.isFinite(+st.intents) ? +st.intents : 0;
  if (pos > 0 || intents > 0 || (st.running && st.mode === 'live')) return 'on';
  return 'off';
}

export class ModeCtl {
  // d = { dir (/var/lib/pt-srv), flagFile, mirror, app, now, log, alert(text, kind), emit(type, data), hasKeys(), secrets() → 키 값 목록,
  //       journalFile, phoneLog, cfg, sleep }
  constructor(d) {
    this.d = d;
    this.cfg = { ...MODE, ...(d.cfg || {}) };
    this.now = d.now || Date.now;
    this.log = d.log || (() => {});
    this.sleep = d.sleep || sleepReal;
    this.file = path.join(d.dir, 'mode.json');
    this.m = { mode: 'off', sid: '', dev: '', at: 0, phase: 'idle', step: '', err: '' };
    this.q = Promise.resolve(); this.qBusy = 0;
    this.inCommit = ''; // 'on' | 'off' (그동안은 비트가 바뀌어도 바깥 일로 보지 않음)
    this.aborted = new Set();
    this.seenAt = 0; // OFF: 폰이 마지막으로 부른 때
    this.frozenAt = 0;
    this.cache = new Map(); // OFF: k → { ah (앱 지문), h, size, n, parts }
    this.needLegacy = false;
    this.fbSeen = new Map(); this.fbKeys = null;
    this.alertAt = new Map();
  }
  get app() { return this.d.app; }
  flagOn() { try { return existsSync(this.d.flagFile); } catch { return false; } }
  on() { return this.flagOn(); }
  // 서버 앱이 매매해도 되나 (비트 있음 · 정체 모를 비트 아님)
  shouldTrade() { return this.flagOn() && this.m.mode === 'on' && !this.m.unknown; }
  summary() { const m = this.m; return { on: this.flagOn(), sid: m.sid || '', phase: m.phase, step: m.step || '', since: m.at || 0, ...(m.legacy ? { legacy: true } : {}), ...(m.forced ? { forced: true } : {}), ...(m.unknown ? { unknown: true } : {}), ...(m.err ? { err: m.err } : {}) }; }
  frame() { const m = this.m; return { on: this.flagOn(), sid: m.sid || '', phase: m.phase, step: m.step || '' }; }
  emit(extra = {}) { try { this.d.emit?.('mode', { ...this.frame(), ...extra }); } catch { /* 스트림 문제는 넘김 */ } }
  alertOnce(text, kind, gap = 30 * 60e3) {
    const t = this.now();
    if (t - (this.alertAt.get(kind) ?? -Infinity) < gap) return;
    this.alertAt.set(kind, t);
    try { this.d.alert?.(text, kind); } catch { /* 그대로 */ }
  }

  serial(fn) {
    const p = this.q.then(async () => { this.qBusy++; try { return await fn(); } finally { this.qBusy--; } });
    this.q = p.catch(() => {});
    return p;
  }

  save(patch = {}) {
    this.needLegacy = false; // mode.json 을 쓰면 예전 설치 판단은 끝
    this.m = { ...this.m, ...patch, at: this.now() };
    try { atomicWrite(this.file, JSON.stringify(this.m)); } catch (e) { this.log('mode.json 저장 실패: ' + (e.code || e.message)); }
  }
  load() {
    try { const o = JSON.parse(readFileSync(this.file, 'utf8')); return plain(o) && (o.mode === 'on' || o.mode === 'off') ? o : null; } catch { return null; }
  }
  writeFlag(sid) {
    const dir = path.dirname(this.d.flagFile);
    mkdirSync(dir, { recursive: true });
    atomicWrite(this.d.flagFile, JSON.stringify({ sid, at: this.now() }), 0o640);
  }
  dropFlag() {
    try { unlinkSync(this.d.flagFile); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    fsyncDir(path.dirname(this.d.flagFile));
  }

  // 켤 때: 파일(비트)이 이김 · 전환 중간에 꺼졌으면 어디까지 됐는지로 끝냄 (사람 개입 없이 새 주인을 만들지 않음)
  boot() {
    for (const dd of [this.d.dir]) mkdirSync(dd, { recursive: true, mode: 0o700 });
    const flag = this.flagOn(), m = this.load();
    if (!m) {
      if (flag) { this.m = { ...this.m, mode: 'on', sid: 'unknown', phase: 'idle', unknown: true }; this.save(); this.alertOnce('모르는 펜스 파일이 있어요 · 서버는 매매하지 않아요 (폰 ☁️ 서버 모드 끄기 또는 sudo pt-fence off --force)', 'unknown'); }
      else this.needLegacy = true; // 예전 설치 → 앱 상태를 본 뒤 legacy()
      this.log(`서버 모드: ${this.flagOn() ? '켜짐(모름)' : '처음 (예전 설치 확인 대기)'}`);
      return this;
    }
    this.m = { ...this.m, ...m };
    if (flag) {
      if (m.mode === 'off' && m.phase === 'arming' && m.sid) { this.m = { ...this.m, mode: 'on', phase: 'idle', step: '', err: '' }; this.log('켜기 확정 뒤 꺼졌음 → 서버 모드 켜짐으로'); }
      else if (m.mode === 'off') { this.m = { ...this.m, mode: 'on', sid: 'unknown', phase: 'idle', step: '', unknown: true }; this.alertOnce('모르는 펜스 파일이 있어요 · 서버는 매매하지 않아요', 'unknown'); }
      else if (m.phase !== 'idle') { this.log('끄기 중간에 꺼졌음 → 서버 모드 그대로 (폰은 보기만)'); this.m = { ...this.m, phase: 'idle', step: '' }; if (m.phase === 'handing' && m.sid2) this.aborted.add(m.sid2); }
    } else if (m.mode === 'on') {
      if (m.phase === 'handing' && m.sid2) { this.m = { ...this.m, mode: 'off', sid: m.sid2, phase: 'idle', step: '' }; this.log('끄기 확정 뒤 꺼졌음 → 서버 모드 꺼짐으로'); }
      else { this.m = { ...this.m, mode: 'off', phase: 'idle', step: '', forced: true }; this.alertOnce('펜스 파일이 없어져 서버 모드가 꺼졌어요 · 서버는 매매하지 않아요', 'forced'); }
    } else if (m.phase !== 'idle') { this.m = { ...this.m, phase: 'idle', step: '' }; this.log('켜기 준비 중에 꺼졌음 → 꺼짐 그대로 (옮긴 조각은 30분 남김)'); }
    delete this.m.sid2;
    this.save();
    this.log(`서버 모드: ${this.flagOn() ? '켜짐' : '꺼짐'} · ${this.m.sid || '-'}`);
    return this;
  }

  // 예전 설치 첫 켜짐: 서버 앱이 매매 중이었으면 켜짐으로 (서버가 이어서) · 아니면 꺼짐 (폰이 v226 처럼)
  legacy({ status = null, lease = null } = {}) {
    if (!this.needLegacy) return null;
    const d = legacyDecide({ status, lease });
    if (d === 'wait') return null;
    this.needLegacy = false;
    if (d === 'on') {
      try { this.writeFlag('legacy'); } catch (e) { this.log('펜스 파일을 못 씀: ' + (e.code || e.message)); this.needLegacy = true; return null; }
      this.save({ mode: 'on', sid: 'legacy', dev: '', phase: 'idle', step: '', legacy: true });
      this.alertOnce('서버가 하던 매매를 이어서 해요 (☁️ 서버 모드 켜짐) · 폰에서 끄기 가능', 'legacy', 0);
    } else this.save({ mode: 'off', sid: '', phase: 'idle', step: '' });
    this.emit();
    return d;
  }

  // ── 옮기기 조각 (거울 staging)
  sdir(sid) { return path.join(this.d.mirror.dir, 'staging', 'mig-' + sid); }
  touch(sid) { const d = this.sdir(sid); mkdirSync(d, { recursive: true, mode: 0o700 }); writeFileSync(path.join(d, 'at'), String(this.now()), { mode: 0o600 }); return d; }
  doneMap(sid) { try { const o = JSON.parse(readFileSync(path.join(this.sdir(sid), 'done.json'), 'utf8')); return plain(o) ? o : {}; } catch { return {}; } }
  dropStaging(keep = null) {
    const root = path.join(this.d.mirror.dir, 'staging');
    let list = []; try { list = readdirSync(root); } catch { return; }
    for (const x of list) if (x.startsWith('mig-') && x !== 'mig-' + keep) { try { rmSync(path.join(root, x), { recursive: true, force: true }); } catch { /* 그대로 */ } }
  }
  stagingAt(sid) { try { return +readFileSync(path.join(this.sdir(sid), 'at'), 'utf8') || 0; } catch { return 0; } }

  // ── ON-1 · OFF-1
  prep(b) {
    return this.serial(async () => {
      if (!plain(b)) return no('badsid');
      const sid = String(b.sid || ''), dev = String(b.dev || '').slice(0, 40);
      if (!SID_RE.test(sid) || (dev && !DEV_RE.test(dev))) return no('badsid');
      if (this.aborted.has(sid)) return no('aborted');
      if (b.dir === 'on') {
        if (this.flagOn()) return this.m.sid === sid && this.m.mode === 'on' ? { ok: true, mode: 'on', sid, have: {} } : no('mode');
        if (this.m.phase === 'arming' && this.m.sid !== sid && this.now() - Math.max(this.stagingAt(this.m.sid), this.m.at || 0) < this.cfg.stagingTtlMs) return no('busy');
        if (this.m.phase === 'handing') return no('busy');
        if ((+(await this.app.proto().catch(() => 0)) || 0) !== 2) return no('old');
        if (this.d.hasKeys && !this.d.hasKeys()) return no('nokeys');
        if (Number.isFinite(+b.est) && +b.est > this.cfg.totalMax) return no('toolarge');
        await this.app.park().catch(() => null); // 혹시 돌고 있으면 멈춤 (꺼짐 = 서버는 매매 안 함)
        this.needLegacy = false;
        this.dropStaging(sid);
        this.touch(sid);
        this.save({ mode: 'off', sid, dev, phase: 'arming', step: 'prep', err: '' });
        this.emit();
        return { ok: true, sid, have: this.haveOf(sid) };
      }
      if (b.dir === 'off') {
        if (!this.flagOn()) return this.m.sid === sid && this.m.mode === 'off' ? { ok: true, mode: 'off', sid } : no('mode');
        if (this.m.phase === 'handing' && this.m.sid2 !== sid) {
          if (this.now() - this.seenAt < this.cfg.stagingTtlMs && !(this.frozenAt && this.now() - this.seenAt > this.cfg.offSilentMs)) return no('busy');
          await this.undoHanding('timeout');
        }
        this.save({ phase: 'handing', sid2: sid, dev2: dev, step: 'prep', err: '' });
        this.seenAt = this.now(); this.frozenAt = 0;
        const manifest = await this.manifest();
        this.emit();
        return { ok: true, sid, manifest };
      }
      return no('badsid', { msg: 'dir 은 on 또는 off' });
    });
  }

  // ── ON-2: 조각 받기 { sid, k, i, n, h, enc, b }
  put(b) {
    return this.serial(async () => {
      if (!plain(b)) return no('badsid');
      const sid = String(b.sid || '');
      if (!SID_RE.test(sid) || this.flagOn() || this.m.phase !== 'arming' || this.m.sid !== sid) return no(this.aborted.has(sid) ? 'aborted' : 'badsid');
      const k = b.k, i = b.i, n = b.n, h = String(b.h || ''), enc = b.enc;
      if (!okKey(k) || !Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > 2000 || i < 0 || i >= n || !H_RE.test(h) || (enc !== 'gz' && enc !== 'raw') || typeof b.b !== 'string' || !/^[A-Za-z0-9_-]*={0,2}$/.test(b.b)) return no('mismatch', { msg: '조각 모양이 틀려요', need: okKey(k) ? [k] : [] });
      const d = this.touch(sid);
      const done = this.doneMap(sid);
      if (done[k]?.h === h) return { ok: true, done: true, k };
      const hid = h.replace(':', '_');
      const pf = i => path.join(d, `p.${k}.${hid}.${enc}.${n}.${i}`);
      writeDurable(pf(i), Buffer.from(b.b, 'base64url'));
      for (let j = 0; j < n; j++) if (!existsSync(pf(j))) { this.step('put'); return { ok: true, done: false, k, i }; }
      // 다 모임 → 합치고 풀고 지문 확인
      const drop = () => { for (let j = 0; j < n; j++) { try { unlinkSync(pf(j)); } catch { /* 그대로 */ } } };
      let raw;
      try {
        const buf = Buffer.concat(Array.from({ length: n }, (_, j) => readFileSync(pf(j))));
        if (buf.length > this.cfg.keyMax) { drop(); return no('toolarge', { need: [k] }); }
        const bytes = enc === 'gz' ? gunzipSync(buf, { maxOutputLength: this.cfg.keyMax }) : buf;
        raw = bytes.toString('utf8');
      } catch (e) { drop(); return no(e?.code === 'ERR_BUFFER_TOO_LARGE' || /larger than/i.test(String(e?.message)) ? 'toolarge' : 'mismatch', { need: [k] }); }
      drop();
      if (fnv2(raw) !== h) return no('mismatch', { need: [k] });
      const sv = (this.d.secrets?.() || []).filter(v => typeof v === 'string' && v.length >= 8);
      if (sv.some(v => raw.includes(v))) return no('mismatch', { msg: '키가 섞여 있어 멈췄어요', need: [k] });
      const total = Object.values(done).reduce((s, x) => s + (+x.size || 0), 0) + raw.length;
      if (total > this.cfg.totalMax) return no('toolarge', { need: [k] });
      writeDurable(path.join(d, `c.${k}`), raw);
      done[k] = { h, size: raw.length };
      atomicWrite(path.join(d, 'done.json'), JSON.stringify(done));
      this.step('put');
      return { ok: true, done: true, k };
    });
  }
  step(s) { if (this.m.step !== s) { this.m.step = s; this.emit(); } }
  haveOf(sid) { const out = {}; for (const [k, v] of Object.entries(this.doneMap(sid))) out[k] = v.h; return out; }
  have(q) {
    const sid = String(q?.sid || '');
    if (!SID_RE.test(sid)) return no('badsid');
    if (this.m.phase !== 'arming' || this.m.sid !== sid) return no(this.aborted.has(sid) ? 'aborted' : 'badsid');
    this.touch(sid);
    return { ok: true, sid, have: this.haveOf(sid) };
  }

  // ── ON-4: 확정 { sid, manifest: {k:h}, stateH }
  commitOn(b) {
    return this.serial(async () => {
      if (!plain(b) || !SID_RE.test(String(b.sid || ''))) return no('badsid');
      const sid = b.sid;
      if (this.flagOn()) return this.m.sid === sid && this.m.mode === 'on' ? { ok: true, mode: 'on', sid } : no('mode');
      if (this.aborted.has(sid)) return no('aborted');
      if (this.m.phase !== 'arming' || this.m.sid !== sid) return no('badsid');
      const man = plain(b.manifest) ? b.manifest : null;
      if (!man || !Object.keys(man).length || !man.state || b.stateH !== man.state) return no('mismatch', { msg: '보유 기록(state)이 빠졌어요', need: ['state'] });
      const done = this.doneMap(sid), need = [];
      for (const [k, h] of Object.entries(man)) if (!okKey(k) || done[k]?.h !== h) need.push(k);
      if (need.length) return no('need', { need });
      this.inCommit = 'on';
      try {
        this.step('adopt');
        const items = [];
        for (const k of Object.keys(man)) items.push({ k, raw: readFileSync(path.join(this.sdir(sid), `c.${k}`), 'utf8') });
        let r;
        try { r = await this.app.adopt({ items }); } catch (e) { r = { ok: false, msg: String(e?.message || e).slice(0, 80) }; }
        const bad = Object.keys(man).filter(k => !r?.h || r.h[k] !== man[k]);
        if (!r?.ok || bad.length) {
          await this.app.park().catch(() => null);
          this.save({ step: 'prep', err: 'adopt' });
          this.emit();
          return no('mismatch', { need: bad.length ? bad : Object.keys(man), msg: r?.ok ? '서버 앱에 넣은 기록이 달라요' : '서버 앱이 기록을 못 받았어요' });
        }
        // 서버 사본 (크롬과 상관없이 · 다시 켜질 때 되살리기용)
        try { this.d.mirror.store(items.filter(x => ['state', 'settings', 'run', 'journal'].includes(x.k))); } catch (e) {
          await this.app.park().catch(() => null);
          this.save({ step: 'prep', err: 'disk' });
          return no('busy', { msg: '서버 디스크에 못 써요 · 잠시 뒤 다시' });
        }
        // ★ 확정 지점: 비트 만들기
        try { this.writeFlag(sid); } catch (e) {
          await this.app.park().catch(() => null);
          this.save({ step: 'prep', err: 'flag' });
          this.emit();
          return no('busy', { msg: '서버 디스크에 못 써요 · 잠시 뒤 다시' });
        }
        this.save({ mode: 'on', sid, phase: 'idle', step: '', err: '', legacy: false, forced: false, unknown: false });
        this.dropStaging(null);
        let warn = '';
        try {
          await this.app.mode(true);
          let run = null; try { run = JSON.parse(items.find(x => x.k === 'run')?.raw || 'null'); } catch { run = null; }
          const s = await this.app.start(plain(run) ? run : { run: true });
          if (s && s.ok === false) throw new Error(s.msg || 'start');
        } catch (e) {
          warn = '서버 근무를 켜지 못했어요';
          this.alertOnce(`${warn} · 보유 감시는 다시 열 때 이어져요`, 'start-fail', 0);
          this.d.onStartFail?.(e);
        }
        this.emit();
        this.log(`☁️ 서버 모드 켜짐 (${sid})${warn ? ' · ' + warn : ''}`);
        return { ok: true, mode: 'on', sid, ...(warn ? { warn } : {}) };
      } finally { this.inCommit = ''; }
    });
  }

  // ── OFF: 폰에 보낼 기록 목록 (가린 뒤 지문 · gz 조각 수)
  async manifest() {
    const dump = (await this.app.dump().catch(() => null)) || {};
    const keys = new Set([...Object.keys(dump), ...MIG_ALWAYS]);
    const out = {};
    for (const k of keys) {
      if (!okKey(k)) continue;
      const c = await this.entry(k, dump[k]?.h);
      if (c) out[k] = { h: c.h, size: c.size, n: c.n };
    }
    return out;
  }
  async entry(k, ah) {
    const c = this.cache.get(k);
    if (c && ah && c.ah === ah) return c;
    const raw = await this.app.read(k).catch(() => null);
    if (typeof raw !== 'string') { this.cache.delete(k); return null; }
    const clean = this.d.mirror.clean(k, raw);
    const gz = gzipSync(Buffer.from(clean, 'utf8'));
    const parts = [];
    for (let i = 0; i < gz.length || i === 0; i += this.cfg.partBytes) parts.push(gz.subarray(i, i + this.cfg.partBytes).toString('base64url'));
    const e = { ah: ah || fnv2(raw), h: fnv2(clean), size: clean.length, n: parts.length, parts };
    this.cache.set(k, e);
    return e;
  }
  handingOk(sid) { return this.flagOn() && this.m.phase === 'handing' && this.m.sid2 === sid; }
  async list(q) {
    const sid = String(q?.sid || '');
    if (!this.handingOk(sid)) return no(this.aborted.has(sid) ? 'aborted' : 'badsid');
    this.seenAt = this.now();
    return { ok: true, sid, manifest: await this.manifest() };
  }
  async get(q) {
    const sid = String(q?.sid || ''), k = String(q?.k || ''), i = +q?.i;
    if (!this.handingOk(sid)) return no(this.aborted.has(sid) ? 'aborted' : 'badsid');
    if (!okKey(k) || !Number.isInteger(i) || i < 0) return no('need', { need: [k] });
    this.seenAt = this.now();
    let c = this.cache.get(k);
    if (!c || (q.h && c.h !== q.h)) {
      const d = (await this.app.dump().catch(() => null)) || {};
      c = await this.entry(k, d[k]?.h);
    }
    if (!c) return no('need', { need: [k] });
    if (q.h && c.h !== q.h) return no('changed', { k, h: c.h, n: c.n });
    if (i >= c.n) return no('need', { need: [k] });
    return { ok: true, sid, k, i, n: c.n, h: c.h, enc: 'gz', b: c.parts[i] };
  }
  async waitIdle(ms) {
    for (let t = 0; ; t += this.cfg.pollMs) {
      if (await this.app.idle().catch(() => false)) return true;
      if (t >= ms) return false;
      await this.sleep(this.cfg.pollMs);
    }
  }
  async readState() { const raw = await this.app.read('state').catch(() => null); return typeof raw === 'string' ? fnv2(this.d.mirror.clean('state', raw)) : ''; }

  // ── OFF-3: 새 매수 막고 (손절·매도는 계속) 주문이 끝나길
  freeze(b) {
    return this.serial(async () => {
      const sid = String(b?.sid2 || b?.sid || '');
      if (!this.handingOk(sid)) return no(this.aborted.has(sid) ? 'aborted' : 'badsid');
      this.seenAt = this.now();
      await this.app.cmd('exitOnly', { on: true }).catch(() => null);
      this.step('wait');
      const idle = await this.waitIdle(this.cfg.offIdleMs);
      if (!idle) { await this.app.cmd('undrain').catch(() => null); this.step('prep'); return no('busy', { msg: '주문이 안 끝나요 · 잠시 뒤 다시' }); }
      this.frozenAt = this.seenAt = this.now();
      this.cache.clear();
      const manifest = await this.manifest();
      this.step('frozen');
      return { ok: true, sid, stateH: manifest.state?.h || '', manifest };
    });
  }

  // ── OFF-5: 확정 { sid2, stateH, manifestH? }
  commitOff(b) {
    return this.serial(async () => {
      const sid = String(b?.sid2 || b?.sid || '');
      if (!SID_RE.test(sid)) return no('badsid');
      if (!this.flagOn()) return this.m.mode === 'off' && this.m.sid === sid ? { ok: true, mode: 'off', sid } : no(this.aborted.has(sid) ? 'aborted' : 'mode');
      if (this.aborted.has(sid)) return no('aborted');
      if (!this.handingOk(sid) || this.m.step !== 'frozen') return no('badsid');
      this.seenAt = this.now();
      this.inCommit = 'off';
      try {
        await this.app.cmd('freeze').catch(() => null); // 모든 주문 막음 · 엔진 멈춤
        await this.waitIdle(this.cfg.offCommitWaitMs);
        this.cache.clear();
        const sh = await this.readState();
        let mh = '';
        if (b.manifestH) mh = manifestHash(await this.manifest());
        if (!sh || sh !== b.stateH || (b.manifestH && mh !== b.manifestH)) {
          await this.app.cmd('unfreeze').catch(() => null); // 얼림 풀기 (엔진 다시 · 손절 감시 이어서)
          await this.app.cmd('exitOnly', { on: true }).catch(() => null); // 새 매수만 계속 막음 (다시 확정할 때 commitOff 가 또 얼림)
          return no('changed', { stateH: sh });
        }
        // ★ 확정 지점: 비트 지우기
        try { this.dropFlag(); } catch (e) {
          await this.app.cmd('unfreeze').catch(() => null);
          await this.app.cmd('exitOnly', { on: true }).catch(() => null);
          return no('busy', { msg: '서버 디스크 문제 · 잠시 뒤 다시' });
        }
        this.save({ mode: 'off', sid, phase: 'idle', step: '', err: '', legacy: false, forced: false, unknown: false, sid2: undefined, dev2: undefined });
        delete this.m.sid2; delete this.m.dev2;
        try { await this.app.mode(false); } catch { /* 그대로 */ }
        await this.app.park().catch(() => null);
        this.emit();
        this.log(`☁️ 서버 모드 꺼짐 (${sid}) · 폰이 매매`);
        return { ok: true, mode: 'off', sid };
      } finally { this.inCommit = ''; }
    });
  }

  async undoHanding(why) {
    const sid = this.m.sid2;
    if (sid) this.aborted.add(sid);
    await this.app.cmd('unfreeze').catch(() => null); // 얼렸으면 풀기 (엔진 다시 · 손절 감시)
    await this.app.cmd('undrain').catch(() => null);
    this.save({ phase: 'idle', step: '', err: why || '' });
    delete this.m.sid2; delete this.m.dev2; this.save();
    this.frozenAt = 0; this.cache.clear();
    this.emit({ abort: true });
    this.log(`끄기 취소 (${why})`);
  }

  // 취소 { sid } (켜기 준비 · 끄기 준비 모두) · 같은 걸 두 번 불러도 됨
  abort(b) {
    return this.serial(async () => {
      const sid = String(b?.sid || b?.sid2 || '');
      if (!SID_RE.test(sid)) return no('badsid');
      if (this.m.phase === 'arming' && this.m.sid === sid && !this.flagOn()) {
        this.aborted.add(sid);
        this.dropStaging(null);
        this.save({ phase: 'idle', step: '', err: 'abort' });
        this.emit({ abort: true });
        return { ok: true, mode: 'off' };
      }
      if (this.m.phase === 'handing' && this.m.sid2 === sid) { await this.undoHanding('abort'); return { ok: true, mode: 'on' }; }
      // 비트가 켜져 있으면 '취소됐다' 가 아님 (켜기 확정이 먼저 끝났을 수 있음 · 폰은 이걸 보고 보기만으로)
      if (this.flagOn()) { if (this.m.sid !== sid) this.aborted.add(sid); return no('mode', { mode: 'on', sid: this.m.sid || '' }); }
      this.aborted.add(sid);
      return { ok: true, mode: 'off' };
    });
  }

  // 1초마다: 끄기 중 폰이 말이 없음 · 옮기기 조각 30분 · 비트가 바깥에서 바뀜
  async tick() {
    const now = this.now();
    if (this.m.phase === 'handing' && !this.inCommit && this.qBusy === 0) {
      const silent = now - this.seenAt;
      if ((this.frozenAt && silent > this.cfg.offSilentMs) || silent > this.cfg.stagingTtlMs) await this.serial(() => this.undoHanding('timeout'));
    }
    if (this.m.phase === 'arming' && this.qBusy === 0 && now - Math.max(this.stagingAt(this.m.sid), this.m.at || 0) > this.cfg.stagingTtlMs) {
      this.dropStaging(null); this.save({ phase: 'idle', step: '', err: 'ttl' }); this.emit({ abort: true });
    }
    if (this.inCommit || this.qBusy) return;
    const flag = this.flagOn();
    if (!flag && this.m.mode === 'on') {
      // pt-fence off --force (또는 누가 지움) → 서버는 바로 매매 멈춤
      this.save({ mode: 'off', phase: 'idle', step: '', forced: true });
      delete this.m.sid2;
      await this.app.mode(false).catch(() => null);
      await this.app.park().catch(() => null);
      this.alertOnce('펜스 파일이 없어져 서버 모드를 껐어요 · 서버는 매매하지 않아요 (폰에서 이어서)', 'forced', 0);
      this.emit({ forced: true });
      this.d.onForcedOff?.();
    } else if (flag && this.m.mode === 'off' && !this.needLegacy) {
      this.save({ mode: 'on', sid: 'unknown', phase: 'idle', step: '', unknown: true });
      this.alertOnce('모르는 펜스 파일이 생겼어요 · 서버는 매매하지 않아요 (폰 매수도 막힘 · 폰 ☁️ 서버 모드 끄기 또는 sudo pt-fence off --force)', 'unknown', 0);
      this.emit();
    }
  }

  // ── 🆘 폰 매도 기록 (Caddy phone.log) → fence.jsonl · 스트림 sos · 서버 앱 extsell
  mergePhoneLog() {
    const f = this.d.phoneLog;
    if (!f) return [];
    const dir = path.dirname(f), base = path.basename(f).replace(/\.log$/, '');
    let names;
    try { names = readdirSync(dir).filter(x => x.startsWith(base) && x.endsWith('.log')).sort(); } catch { return []; }
    if (!this.fbKeys) { this.fbKeys = new Set(); for (const j of readJournal(this.d.journalFile)) if (typeof j.fb === 'string') this.fbKeys.add(j.fb); }
    const got = [];
    for (const x of names) {
      const p = path.join(dir, x);
      let st; try { st = statSync(p); } catch { continue; }
      const sig = `${st.ino}:${st.size}:${st.mtimeMs}`;
      if (this.fbSeen.get(p) === sig) continue;
      let txt = '';
      try { txt = readFileSync(p, 'utf8'); } catch (e) { this.alertOnce('폰 매도 기록을 못 읽음: ' + (e.code || e.message), 'fblog'); continue; }
      for (const line of txt.split('\n')) {
        if (!line) continue;
        const j = phoneLogEntry(line);
        if (!j || this.fbKeys.has(j.fb)) continue;
        const ent = { ...j, o: 'phone', via: 'sos' };
        try { journalAppend(this.d.journalFile, ent, this.cfg.journalMax); } catch { this.alertOnce('서버 디스크에 폰 매도 기록을 못 써요', 'journal'); }
        this.fbKeys.add(j.fb);
        got.push(ent);
      }
      this.fbSeen.set(p, sig);
    }
    if (got.length) this.log(`🆘 폰 매도·취소 ${got.length}건 기록`);
    return got;
  }
}
