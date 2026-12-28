// ☁️ v228 서버 모드 (서버 = 고정 매매 주인) · 켜고 끄는 두 절차만 (폰이 누를 때만)
// pt-srv-ver: srv-5.1
//  한 비트: /var/lib/pt-fence/mode-on (있으면 서버만 매수 · Caddy 가 폰 매수를 409) · 바꾸는 곳은 commitOn(만듦) · 끄기 flatten 의 마지막(지움) 두 곳뿐
//  /var/lib/pt-srv/mode.json = 설명 { mode:'off'|'on', sid, dev, at, phase:'idle'|'arming'|'flatten', step, err, sid2, offMk, offFail, parked, held, intents, dust, forced?, unknown?, fresh? } · 파일(비트)이 이김
//  ☁️ v228 끄기 = 전부 팔고 끄기 (대표님 결정): 서버가 새 매수 멈춤 → 주문 끝 → 빗썸 미체결 취소(다시 읽어 확인) → 보유 전부 평소 매도 길로 팔고 확인 → 빗썸 잔고로 0 확인 → 비트 지움 → 쉼
//   폰에 보유·주문 기록을 넘기지 않음 (폰은 보유 0 으로 주인) · 하나라도 확인 못 하면 멈추고 서버가 계속 주인 · 폰이 사라져도 서버가 혼자 끝까지 (다시 켜져도 이어서)
//  임대·번호·정책·넘겨받기·T1..T8 없음 · 저절로 바뀌는 일 없음 (runner 다시 켜짐·크롬 죽음도 바꾸지 않음)
//  옮기기 조각은 거울 staging/mig-<sid>/ (30분 · 조각마다 시간 갱신 · runner 가 다시 켜져도 남음)
import { openSync, writeSync, fsyncSync, fdatasyncSync, closeSync, readFileSync, renameSync, mkdirSync, readdirSync, rmSync, statSync, chownSync, existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fnv2, classify, validKey } from './synccore.mjs';

// 🔧 v228 빠진 것 (#23): 이 서버 상자의 정체 (스냅샷에서 새로 만든 상자는 cloud-init instance-id 가 바뀜)
//  바깥 주소(169.254 IMDS)는 안 부름 · 파일만 읽음 · 못 읽으면 '' (확인 안 함)
export const INSTANCE_FILES = ['/var/lib/cloud/data/instance-id'];
export function readInstanceId(files = INSTANCE_FILES) {
  for (const f of files) { try { const v = readFileSync(f, 'utf8').trim(); if (/^[\w.:-]{1,128}$/.test(v)) return v; } catch { /* 다음 */ } }
  return '';
}

export const MODE = {
  offSettleMs: 90e3, // 끄기 F2: 진행 중 주문이 끝나길 기다림
  offCancelTries: 3, // 끄기 F3: 취소 → 다시 읽기 (2초 간격)
  offCancelWaitMs: 2e3,
  offSellTries: 2, // 끄기 F4: 한 코인 매도 (실패하면 다시 읽고 한 번 더)
  dustKrw: 5000, // 빗썸 최소 주문 (이 아래는 먼지 · 장부만 닫고 알림)
  stagingTtlMs: 30 * 60e3,
  pollMs: 500,
  partBytes: 33 * 1024, // gz 조각 (base64url 로 약 45KB · 본문 ≤ 48KB)
  keyMax: 32 << 20,
  totalMax: 200 << 20,
  phoneLogEveryMs: 10e3,
  journalMax: 4 << 20,
};
export const WHY = ['held', 'srvheld', 'busy', 'nokeys', 'notidle', 'mismatch', 'need', 'changed', 'aborted', 'mode', 'old', 'toolarge', 'badsid', 'unknown'];
// 끄기가 멈춘 까닭 (폰에 보여 줌 · 서버가 계속 주인)
export const OFF_WHY = { intent: '진행 중 주문이 안 끝나요', pos: '서버 보유를 못 읽었어요', cancel: '빗썸 주문 취소를 확인 못 했어요', sell: '매도를 확인 못 했어요', verify: '빗썸 잔고에 코인이 남아 있어요', unknown: '모르는 펜스 파일이라 팔지 않았어요 (sudo pt-fence off --force)', page: '서버 앱이 답이 없어요', disk: '서버 디스크에 못 써요', sos: '폰 🆘 매도를 서버 장부에 아직 못 맞췄어요', unkord: '누구 것인지 모르는 빗썸 미체결 주문이 있어요 · 대표님 주문이면 빗썸 앱에서 직접 취소한 뒤 다시 끄기' };
export const offWhyText = (why, markets = []) => `${OFF_WHY[why] || why}${markets?.length ? ` (${markets.map(m => String(m).replace(/^KRW-/, '')).join('·')})` : ''} · 서버가 계속 관리해요`;
// 끄기 뒤 폰이 받는 기록 (이력·증명용 · 덧붙이기만 · 보유·주문·설정·학습 무게는 안 줌)
export const OFF_APPEND = Object.freeze(['journal', 'lessons', 'outcomes']);
// 줄 시각 (없으면 0 = 늘 보냄 · 폰이 id 로 중복을 거름)
export const rowAt = x => (plain(x) ? Date.parse(x.at) || +x.at || +x.t || +x.ts || 0 : 0);
// 🧾 v228.x 켜기 전 서버 기록 사본 (/var/lib/pt-srv/preimport-<ts>.json · 600 · 3개) · 키 값이 섞이면 안 씀 · 설치 때 pt-srv-old 로 옮겨 감
export const PRE_KEYS = Object.freeze(['journal', 'lessons', 'outcomes', 'aicost']);
export const PRE_KEEP = 3;
export const PRE_RE = /^preimport-(\d{10,16})\.json$/;
const MSG = {
  held: '폰에 보유·주문이 남아 있어요 · 0개일 때만 서버로 넘어가요',
  srvheld: '서버에 예전에 산 코인(보유·주문)이 남아 있어요 · 🆘 로 팔거나 빗썸 앱에서 정리한 뒤 켜 주세요 · 이미 정리했다면 빗썸 앱에서 확인한 뒤 서버에서 PT_SRV_EMPTY=1 로 다시 깔고 켜 주세요',
  busy: '다른 전환이 진행 중이에요', nokeys: '서버에 빗썸 키가 없어요 (sudo pt-keys)', notidle: '주문 중이라 잠시 뒤 다시', mismatch: '옮긴 기록이 맞지 않아요 · 다시 보내요',
  need: '빠진 기록이 있어요 · 다시 보내요', changed: '그새 기록이 바뀌었어요 · 다시 받아요', aborted: '이미 취소된 전환이에요', mode: '서버 모드가 이미 그 상태예요',
  old: '서버 앱이 예전 것이에요 (새 앱 받기)', toolarge: '기록이 너무 커요', badsid: '전환 번호가 맞지 않아요', unknown: '서버가 모르는 펜스 파일이에요 (sudo pt-fence off --force)',
};
export const no = (why, extra = {}) => ({ ok: false, why, msg: MSG[why] || why, ...extra });
const SID_RE = /^[0-9a-f]{16}$/;
const DEV_RE = /^[A-Za-z0-9_-]{1,40}$/;
const H_RE = /^[0-9a-f]{16}:\d{1,10}$/;
function plain(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
const sleepReal = ms => new Promise(r => setTimeout(r, ms));
// 폰이 받는 키: 서버 자신의 것(장치마다 다름)은 빼고 · state·run·settings 는 꼭
export const MIG_ALWAYS = ['state', 'run', 'settings'];
export const okKey = k => typeof k === 'string' && validKey(k) && (MIG_ALWAYS.includes(k) || classify(k) !== 'deny');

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

// 🔧 v228 z4회차: 서버 앱이 끄기 끝에 준 오늘 장부 (숫자만 · 날짜 YYYY-MM-DD) → mode.json · offInfo.day
export const DAY_KEYS = Object.freeze(['t', 'ai', 'real', 'start', 's2', 'code', 'cl', 'nm', 'hunt', 'desk']);
export function dayClean(d) {
  if (!plain(d) || typeof d.d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.d)) return null;
  const o = { d: d.d };
  for (const k of DAY_KEYS) if (d[k] != null && Number.isFinite(+d[k])) o[k] = Math.round(+d[k]);
  // 🔧 v228 z5회차: 다른 길·곁 일 하루 수 (ln) · 어젯밤 넘어온 보유 몫 (carry) · 코인별 다시 사기 수 (re)
  if (Number.isFinite(+d.carry) && d.carry != null) o.carry = Math.round(+d.carry);
  const num = (obj, re, max) => { const r = {}; if (!plain(obj)) return null; for (const [k, v] of Object.entries(obj)) { if (!re.test(k) || typeof v !== 'number' || !Number.isFinite(v) || !(v > 0)) continue; r[k] = Math.min(Math.round(v), 1e9); if (Object.keys(r).length >= max) break; } return Object.keys(r).length ? r : null; };
  const ln = num(d.ln, /^[A-Za-z][A-Za-z0-9]{0,15}$/, 40); if (ln) o.ln = ln;
  const re = num(d.re, /^KRW-[A-Z0-9]{1,20}$/, 200); if (re) o.re = re;
  return o;
}
// 🔧 v228 'ON = 0개일 때만': 폰이 올린 state 가 0 개인가 (보유·주문 기록·대기 작전·결재 카드 없음) · 서버는 0 개로 시작 (코인을 넘겨받지 않음)
export function stateFlat(raw) {
  let o; try { o = JSON.parse(raw); } catch { return false; }
  if (!plain(o)) return false;
  const empty = v => v == null || (Array.isArray(v) && v.length === 0);
  return empty(o.positions) && empty(o.orderIntents) && empty(o.waits) && o.pending == null;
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
    this.inCommit = ''; // 'on' | 'flatten' (그동안은 비트가 바뀌어도 바깥 일로 보지 않음)
    this.aborted = new Set();
    this.cache = new Map(); // 끄기 뒤 기록: 'sid|k|since' → { h, n, parts }
    this.resumeFlatten = ''; // 끄기(전부 팔기) 중간에 꺼졌음 → 페이지가 열리면 이어서
    this.needVerify = false; // 비트는 지웠는데 mode.json 을 못 씀 → 빗썸으로 다시 확인한 뒤에만 '쉼'
    this.flatP = null; // 지금 도는 끄기 (시험이 기다림)
    this.flatStop = ''; // 🔧 v228 1회차: 감시(runner watch)가 '페이지 죽음' 을 알림 → 끄기를 바로 멈춤 (서버가 계속 주인 · 페이지를 다시 엶)
    this.flatRes = false; // 지금 끄기가 다시 켜진 뒤 이어서 하는 것 (멈추면 끄기 전 근무로 되돌림)
    this.fbSeen = new Map(); this.fbKeys = null;
    this.alertAt = new Map();
    this.sosFile = path.join(d.dir, 'sos-pending.json'); // 🔧 v228 2회차: 서버 장부에 아직 못 맞춘 🆘 매도 (extsell 이 ok 일 때만 지움)
    this.sosRun = null;
  }
  get app() { return this.d.app; }
  inst() { try { return String((this.d.instanceId || readInstanceId)() || ''); } catch { return ''; } }
  flagOn() { try { return existsSync(this.d.flagFile); } catch { return false; } }
  on() { return this.flagOn(); }
  // 서버 앱이 매매해도 되나 (비트 있음 · 정체 모를 비트 아님)
  shouldTrade() { return this.flagOn() && this.m.mode === 'on' && !this.m.unknown; }
  // 🔧 v228 z3회차: 강제로 꺼진 뒤(pt-fence off --force · 끝 확인 안 됨) 낡은 서버 장부를 맞추는 일만 (extsell = 주문 없이 장부만 닫음)
  //  꺼져 쉬는 중이고 · 전환 중이 아니고 · 서버 보유가 0 으로 확인되지 않았을 때만 (폰이 주인이어도 서버는 주문을 안 냄)
  bookFix() { const m = this.m; return !this.flagOn() && m.mode === 'off' && m.phase === 'idle' && !m.unknown && !this.inCommit && (!!m.forced || !!this.needVerify || (m.held != null && +m.held !== 0)); }
  summary() {
    const m = this.m;
    return { on: this.flagOn(), sid: m.sid || '', phase: m.phase, step: m.step || '', since: m.at || 0, ...(m.forced ? { forced: true } : {}), ...(m.unknown ? { unknown: true } : {}), ...(m.restored ? { restored: true } : {}), ...(m.err ? { err: m.err } : {}), ...this.offInfo() };
  }
  // 끄기 정보 (폰이 '주인이 돼도 되나' 를 봄: 쉼 · 보유 0 · 주문 0)
  offInfo() {
    const m = this.m, o = {};
    if (m.phase === 'flatten') { o.offing = m.sid2 || ''; if (m.prog) o.progress = m.prog; }
    if (m.mode === 'off' && !this.flagOn()) { o.parked = !!m.parked && !this.needVerify; o.held = Number.isFinite(+m.held) ? +m.held : -1; o.intents = Number.isFinite(+m.intents) ? +m.intents : -1; if (m.dust?.length) o.dust = m.dust; if (o.parked && Number.isFinite(+m.sold) && m.sold != null) o.sold = +m.sold; if (o.parked && m.day) o.day = m.day; }
    if (m.offFail) o.offFail = m.offFail;
    return o;
  }
  // 🔧 v228 r5회차: rs = 끄기 중간에 꺼졌다 켜져 아직 이어서 못 함 (서버가 파는 중이 아님 → 폰은 '엔진 멈춤' 🆘 를 막지 않음)
  frame() { const m = this.m; return { on: this.flagOn(), sid: m.sid || '', phase: m.phase, step: m.step || '', ...(this.resumeFlatten ? { rs: 1 } : {}), ...this.offInfo() }; }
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
    this.m = { ...this.m, ...patch, at: this.now() };
    try { atomicWrite(this.file, JSON.stringify(this.m)); } catch (e) { this.log('mode.json 저장 실패: ' + (e.code || e.message)); }
  }
  load() {
    try { const o = JSON.parse(readFileSync(this.file, 'utf8')); return plain(o) && (o.mode === 'on' || o.mode === 'off') ? o : null; } catch { return null; }
  }
  // 🔧 v228 설치 리허설: 비트 파일은 폴더와 같은 무리(pt-relay)여야 Caddy 가 읽음 (pt-srv 무리 640 이면 Caddy 에 '꺼짐'으로 보여
  //  폰 매수는 통과 · 서버 주문·손절은 409) → 설치가 폴더에 setgid(2750) · 여기서도 tmp 를 폴더 무리로 바꾼 뒤 이름 바꿈 (못 바꾸면 setgid 에 맡김)
  writeFlag(sid) {
    const dir = path.dirname(this.d.flagFile);
    mkdirSync(dir, { recursive: true });
    const tmp = `${this.d.flagFile}.tmp${process.pid}`;
    writeDurable(tmp, JSON.stringify({ sid, at: this.now() }), 0o640);
    try { const g = statSync(dir).gid; if (statSync(tmp).gid !== g) chownSync(tmp, -1, g); } catch { /* setgid 폴더면 이미 같음 */ }
    renameSync(tmp, this.d.flagFile);
    fsyncDir(dir);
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
      else this.save({ mode: 'off', sid: '', phase: 'idle', step: '' }); // 새 설치: 꺼짐 (폰이 매매 · 예전 설치에서 이어 가는 길은 없음)
      this.log(`서버 모드: ${this.flagOn() ? '켜짐(모름)' : '처음 · 꺼짐'}`);
      return this;
    }
    this.m = { ...this.m, ...m };
    const cur = this.inst();
    if (flag && m.mode === 'on' && !m.unknown && m.inst && cur && m.inst !== cur) {
      // 🔧 #23: 스냅샷에서 되살아난 서버 (켜짐 비트·mode.json 은 예전 상자 것) → 매매 안 함 · 예전 보유를 팔지도 사지도 않음
      this.m = { ...this.m, phase: 'idle', step: '', unknown: true, restored: m.inst };
      this.resumeFlatten = '';
      this.alertOnce('스냅샷에서 되살아난 서버 · 서버는 매매하지 않아요 · sudo pt-fence off --force', 'restored', 0);
      this.log(`스냅샷에서 되살아난 서버 (${m.inst} → ${cur}) → 매매 안 함`);
    } else if (flag) {
      if (m.mode === 'off' && m.phase === 'arming' && m.sid) { this.m = { ...this.m, mode: 'on', phase: 'idle', step: '', err: '', inst: cur || null, fresh: null }; this.log('켜기 확정 뒤 꺼졌음 → 서버 모드 켜짐으로'); }
      else if (m.mode === 'off') { this.m = { ...this.m, mode: 'on', sid: 'unknown', phase: 'idle', step: '', unknown: true }; this.alertOnce('모르는 펜스 파일이 있어요 · 서버는 매매하지 않아요', 'unknown'); }
      else if (m.phase === 'flatten' && SID_RE.test(String(m.sid2 || ''))) { this.resumeFlatten = m.sid2; this.log('전부 팔고 끄기 중간에 꺼졌음 → 페이지가 열리면 서버가 이어서 끝냄'); }
      else if (m.phase !== 'idle') { this.log('전환 중간에 꺼졌음 → 서버 모드 그대로'); this.m = { ...this.m, phase: 'idle', step: '' }; }
      if (this.m.mode === 'on' && !this.m.unknown && !this.m.inst && cur) this.m.inst = cur; // 예전 mode.json (정체 없음) → 지금 상자로 적어 둠
    } else if (m.mode === 'on') {
      if (m.phase === 'flatten' && SID_RE.test(String(m.sid2 || ''))) {
        // 비트는 지웠는데 mode.json 을 못 씀 (지우기와 쓰기 사이) → 빗썸으로 다시 확인한 뒤에만 '쉼 · 보유 0'
        this.m = { ...this.m, oldSids: this.sidsWith(m.sid2), mode: 'off', sid: m.sid2, phase: 'idle', step: '', parked: false, held: -1, intents: -1 }; // 🧾 v228.x 켠 번호도 기록 받기에 (폰이 멈춤으로 나가면 켠 번호만 앎)
        this.needVerify = true;
        this.log('끄기 확정 직후 꺼졌음 → 빗썸으로 다시 확인할 때까지 폰은 기다림');
      } else { this.m = { ...this.m, mode: 'off', phase: 'idle', step: '', forced: true, parked: false, held: -1, intents: -1 }; this.alertOnce('펜스 파일이 없어져 서버 모드가 꺼졌어요 · 서버는 매매하지 않아요', 'forced'); }
    } else if (m.phase !== 'idle') { this.m = { ...this.m, phase: 'idle', step: '' }; this.log('켜기 준비 중에 꺼졌음 → 꺼짐 그대로 (옮긴 조각은 30분 남김)'); }
    if (!this.resumeFlatten) { delete this.m.sid2; delete this.m.dev2; delete this.m.prog; delete this.m.run0; }
    this.save();
    this.log(`서버 모드: ${this.flagOn() ? '켜짐' : '꺼짐'} · ${this.m.sid || '-'}`);
    return this;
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
        // 다른 켜기 준비가 살아 있으면 기다림 · 같은 폰(dev)이 다시 시작한 거면 (앱이 죽었다 켜짐) 바로 넘겨받음 (critic #12: 죽은 준비가 30분 막지 않게)
        if (this.m.phase === 'arming' && this.m.sid !== sid && !(dev && this.m.dev === dev) && this.now() - Math.max(this.stagingAt(this.m.sid), this.m.at || 0) < this.cfg.stagingTtlMs) return no('busy');
        if (this.m.phase === 'arming' && this.m.sid !== sid) this.aborted.add(this.m.sid);
        if (this.m.phase === 'flatten') return no('busy');
        if ((+(await this.app.proto().catch(() => 0)) || 0) !== 2) return no('old');
        if (this.d.hasKeys && !this.d.hasKeys()) return no('nokeys');
        if (Number.isFinite(+b.est) && +b.est > this.cfg.totalMax) return no('toolarge');
        await this.app.park().catch(() => null); // 혹시 돌고 있으면 멈춤 (꺼짐 = 서버는 매매 안 함)
        const sf = await this.srvFlat(); // 🔧 z1회차: 서버도 0 개일 때만 (pt-fence off --force 뒤 남은 서버 코인을 켜기가 지우지 않게)
        if (sf) return sf;
        this.dropStaging(sid);
        this.touch(sid);
        // 🔧 z2회차: fresh = 서버가 0 개로 확인된 뒤 켜기를 아직 확정 안 함 (commitOn 이 지움) → 켜기가 중간에 멈춰도 다시 깔기가 막히지 않게
        this.save({ oldSids: this.sidsWith(sid), mode: 'off', sid, dev, phase: 'arming', step: 'prep', err: '', fresh: 1 }); // 🧾 v228.x 지난 끄기 번호는 남김
        this.emit();
        return { ok: true, sid, have: this.haveOf(sid) };
      }
      if (b.dir === 'off') return no('old', { msg: '끄기는 /mode/off 하나로 바뀌었어요 (새 앱 받기)' });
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
      // 🔧 'ON = 0개일 때만': 보유·주문이 담긴 state 는 안 받음 (서버는 0 개로 시작 · 코인 넘기기 없음)
      let sraw = ''; try { sraw = readFileSync(path.join(this.sdir(sid), 'c.state'), 'utf8'); } catch { sraw = ''; }
      if (!stateFlat(sraw)) return no('held');
      const sf = await this.srvFlat(); // 🔧 z1회차: 넣기(adopt) 바로 앞에서 서버 쪽 0 개를 한 번 더
      if (sf) return sf;
      this.inCommit = 'on';
      try {
        await this.preimport(); // 🧾 v228.x 폰 기록으로 바꾸기 전 서버 거래 기록을 디스크에 (실패해도 켜기는 그대로 · 페이지도 합침)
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
        this.save({ oldSids: this.sidsWith(sid), mode: 'on', sid, inst: this.inst() || null, restored: null, fresh: null, phase: 'idle', step: '', err: '', forced: false, unknown: false, parked: false, held: 0, intents: 0, dust: null, sold: null, day: null, offFail: null, offMk: null, run0: null, runFix: null });
        this.needVerify = false;
        this.dropStaging(null);
        let warn = '';
        try {
          await this.app.mode(true);
          let run = null; try { run = JSON.parse(items.find(x => x.k === 'run')?.raw || 'null'); } catch { run = null; }
          const s = await this.app.start(plain(run) ? run : { run: true });
          if (s && s.ok === false) throw new Error(s.msg || 'start');
          this.d.onStarted?.();
        } catch (e) {
          warn = '서버 근무를 켜지 못했어요';
          this.alertOnce(`${warn} · 서버가 30초 뒤부터 다시 켜 봐요`, 'start-fail', 0); // 🔧 r5회차: runner 가 onStartFail 로 다시 함
          this.d.onStartFail?.(e);
        }
        this.emit();
        this.log(`☁️ 서버 모드 켜짐 (${sid})${warn ? ' · ' + warn : ''}`);
        return { ok: true, mode: 'on', sid, ...(warn ? { warn } : {}) };
      } finally { this.inCommit = ''; }
    });
  }

  // 🧾 v228.x 지난 끄기 번호 (못 받은 서버 기록을 다음 끄기 뒤에도 받게 · 5개)
  sidsWith(sid) { return [...new Set([...(Array.isArray(this.m.oldSids) ? this.m.oldSids : []), this.m.sid].filter(x => SID_RE.test(String(x || '')) && x !== sid))].slice(-5); }
  // 🧾 v228.x 켜기 직전 서버 기록(거래 일지·교훈·결과·AI 비용) → preimport-<ts>.json (600 · 마지막 3개) · 키 값이 섞이면 안 씀
  async preimport() {
    try {
      const dir = this.d.dir; if (!dir) return false;
      const data = {}; let n = 0;
      for (const k of PRE_KEYS) {
        let raw = null; try { raw = await this.app.read(k); } catch { raw = null; }
        if (typeof raw !== 'string') { try { raw = k === 'journal' ? this.d.mirror?.get?.(k) ?? null : null; } catch { raw = null; } }
        if (typeof raw !== 'string' || raw.length > this.cfg.keyMax) continue;
        data[k] = this.d.mirror?.clean ? this.d.mirror.clean(k, raw) : raw; n++;
      }
      if (!n) return false;
      const body = JSON.stringify({ v: 1, kind: 'pre', at: this.now(), sid: this.m.sid || '', data });
      const sv = (this.d.secrets?.() || []).filter(v => typeof v === 'string' && v.length >= 8);
      if (sv.some(v => body.includes(v))) { this.log('켜기 전 사본: 키 값이 섞여 안 씀'); return false; }
      atomicWrite(path.join(dir, `preimport-${this.now()}.json`), body, 0o600);
      const old = readdirSync(dir).filter(f => PRE_RE.test(f)).sort((a, b) => +b.match(PRE_RE)[1] - +a.match(PRE_RE)[1]);
      for (const f of old.slice(PRE_KEEP)) { try { unlinkSync(path.join(dir, f)); } catch { /* 그대로 */ } }
      return true;
    } catch (e) { this.log('켜기 전 사본을 못 씀: ' + String(e?.code || e?.message || e).slice(0, 60)); return false; }
  }

  // 🔧 v228 z1회차: 켜기 전에 서버 자신도 0 개인가 (켜기는 서버 장부(state)를 폰의 0 개 state 로 바꿈 → 남은 서버 코인을 아무도 안 보게 됨)
  //  · 서버 앱 장부에 보유·주문 기록이 있으면 → 빗썸으로 확인 (잔고·미체결) · 빗썸에도 없으면 (🆘·빗썸 앱으로 이미 정리) 진행
  //  · 끝이 확인 안 된 꺼짐 (pt-fence off --force · 다시 확인 중 · 다시 확인에서 코인 남음) → 빗썸으로 확인한 뒤에만
  //  · 깨끗한 꺼짐 (처음 · 끄기 끝 '쉼 · 보유 0 · 주문 0') 이고 장부도 0 이면 바로 진행
  //  → null (진행) | no('srvheld', {markets}) · 못 읽으면 멈춤 (모름 = 안 켬)
  async srvFlat({ check = false } = {}) {
    const m = this.m;
    let p = null; try { p = await this.app.offPos(); } catch { p = null; }
    if (!p?.ok) return no('srvheld', { msg: '서버 보유를 못 읽었어요 · 잠시 뒤 다시 켜 주세요' });
    const pm = (p.positions || []).map(x => x?.m).filter(Boolean);
    const clean = !m.forced && !this.needVerify && !m.unknown && (m.held == null || +m.held === 0) && (m.intents == null || +m.intents === 0);
    if (clean && !check && !pm.length && !(+p.intents > 0)) return null;
    const mk = [...new Set([...pm, ...(p.intentMk || []), ...(p.markets || []), ...(m.offMk || [])].filter(x => typeof x === 'string' && /^KRW-[A-Z0-9]{1,20}$/.test(x)))].slice(0, 200);
    let v = null; try { v = await this.app.offVerify({ markets: mk, dustKrw: this.cfg.dustKrw, bithumb: true }); } catch { v = null; }
    if (!v?.ok) {
      const held = Array.isArray(v?.held) && v.held.length ? v.held : pm;
      this.log(`☁️ 켜기 멈춤: 서버에 코인이 남았거나 확인 못 함 (${held.join(',') || '-'})`);
      return no('srvheld', { markets: held.slice(0, 20), ...(v ? {} : { msg: '서버 보유를 빗썸으로 확인하지 못했어요 · 잠시 뒤 다시 켜 주세요' }) });
    }
    // 빗썸에 서버 코인·미체결이 없음 → 장부에 남은 것은 이미 정리된 것 (켜기가 0 개 state 로 바꿈)
    this.needVerify = false;
    this.save({ forced: false, held: 0, intents: 0, parked: true });
    delete this.m.offMk; this.save();
    this.log(`☁️ 켜기 전 확인: 빗썸에 서버 코인 없음${pm.length ? ` (장부에 남았던 ${pm.join(',')} 은 이미 정리됨)` : ''}`);
    return null;
  }

  // 한가해질 때까지 · stop() 이 참이면 (페이지 죽음) 바로 'page'
  async waitIdle(ms, stop = () => false) {
    for (let t = 0; ; t += this.cfg.pollMs) {
      if (stop()) return 'page';
      if (await this.app.idle().catch(() => false)) return true;
      if (stop()) return 'page';
      if (t >= ms) return false;
      await this.sleep(this.cfg.pollMs);
    }
  }
  // 🔧 v228 1회차: 끄기 중 서버 앱(페이지)이 살아 있나 (runner: 크롬 페이지가 열려 있고 안 죽음 · 감시가 죽음을 알렸으면 아님)
  pageOk() {
    if (this.flatStop) return false;
    try { return this.d.pageOk ? !!this.d.pageOk() : true; } catch { return false; }
  }
  // 감시(runner watch)가 부름: 끄기 중 페이지가 죽었거나 멈춤 → 끄기를 멈추게 (다음 걸음에서 'page' 로 멈춤)
  stopFlat(why = 'page') { if (this.m.phase === 'flatten' && !this.resumeFlatten) { this.flatStop = why; this.log(`☁️ 끄기: 서버 앱이 답이 없어 멈춰요 (${why})`); } }

  // ── 끄기 = 전부 팔고 끄기 { sid, dev } · 바로 답함 ({ok, sid, phase:'flatten'}) · 나머지는 서버가 혼자 (폰 답·LTE 와 상관없음)
  //  같은 sid 를 다시 보내면 지금 진행을 돌려줌 · 끝난 뒤 다시 보내면 { mode:'off', parked } (답을 잃은 폰이 확인)
  off(b) {
    return this.serial(async () => {
      const sid = String(b?.sid || ''), dev = String(b?.dev || '').slice(0, 40);
      if (!SID_RE.test(sid) || (dev && !DEV_RE.test(dev))) return no('badsid');
      if (this.m.phase === 'flatten') return this.m.sid2 === sid ? { ok: true, sid, phase: 'flatten', step: this.m.step || '', progress: this.m.prog || null } : no('busy');
      if (!this.flagOn()) return this.m.mode === 'off' && this.m.sid === sid ? { ok: true, mode: 'off', sid, ...this.offInfo() } : no('mode', { mode: 'off', ...this.offInfo() });
      if (this.m.phase !== 'idle') return no('busy');
      if ((+(await this.app.proto().catch(() => 0)) || 0) !== 2) return no('old');
      // 끄기 전 근무 (새 매수 멈춤·오토) · 끄기가 멈추면 이대로 되돌림 (다시 켜진 뒤 이어서 한 끄기도)
      let run0 = null; try { run0 = this.d.mirror?.getJSON?.('run') ?? null; } catch { run0 = null; }
      run0 = plain(run0) ? { run: !!run0.run, auto: !!run0.auto, kill: !!run0.kill } : null;
      this.save({ phase: 'flatten', sid2: sid, dev2: dev, step: 'stop', err: '', offFail: null, prog: { sold: 0, left: -1, dust: [] }, run0 });
      this.emit();
      this.log(`☁️ 끄기 시작 (${sid}) · 서버가 전부 팔고 꺼요`);
      this.flatP = this.serial(() => this.flatten(sid)).catch(e => this.log('끄기 오류: ' + (e?.message || e)));
      return { ok: true, sid, phase: 'flatten', step: 'stop' };
    });
  }
  // 다시 켜진 뒤 (runner 가 페이지를 연 다음 부름): 끄기 중이었으면 이어서
  resumeOff() {
    const sid = this.resumeFlatten;
    if (!sid) return null;
    this.resumeFlatten = '';
    this.log(`☁️ 끄기 이어서 (${sid})`);
    this.emit();
    this.flatP = this.serial(() => this.flatten(sid, { resume: true })).catch(e => this.log('끄기 오류: ' + (e?.message || e)));
    return this.flatP;
  }
  prog(step, patch = {}) {
    this.m.step = step;
    this.m.prog = { ...(this.m.prog || {}), ...patch };
    this.save();
    this.emit();
  }
  // F1..F6 (serial 안 · inCommit 'flatten' 동안 tick 은 비트 바뀜을 바깥 일로 보지 않음)
  async flatten(sid, { resume = false } = {}) {
    if (this.m.phase !== 'flatten' || this.m.sid2 !== sid) return no('badsid');
    if (!this.flagOn()) return this.flatAbort(sid, 'verify', [], '펜스 파일이 이미 없어요 (pt-fence off --force?)');
    this.inCommit = 'flatten';
    this.flatStop = ''; this.flatRes = !!resume;
    const dustKrw = this.cfg.dustKrw;
    // 🔧 v228 1회차: 페이지가 죽거나 멈추면 (던진 오류 · 시간 넘김 · 감시가 알림) 다음 걸음 없이 바로 'page' 로 멈춤
    //  (전엔 죽은 페이지로 90초 기다리고 코인마다 2번 × 120초 → 그동안 감시도 꺼져 손절을 아무도 안 봄)
    const gone = () => !this.pageOk();
    const pageErr = e => gone() || /앱 응답 없음|열리는 중|Target|closed|crash/i.test(String(e?.message || e));
    const thrown = e => ({ ok: false, thrown: true, page: pageErr(e), msg: String(e?.message || e).slice(0, 80) });
    try {
      if (gone()) return this.flatAbort(sid, 'page');
      // F1 새 매수·회의·AI 멈춤 (손절·매도는 계속)
      this.prog('stop');
      const d = await this.app.cmd('exitOnly', { on: true }).catch(() => null);
      if (!d || gone()) return this.flatAbort(sid, 'page');
      // 🔧 v228 2회차: 폰 🆘 매도를 장부에 먼저 맞춤 (안 맞추면 F4 가 대표님 코인을 팖) · 못 맞추면 멈춤
      try { this.mergePhoneLog(); } catch { /* 아래에서 남은 것으로 봄 */ }
      if (this.sosList().some(x => x.sid === (this.m.sid || ''))) {
        const left = await this.applySos().catch(() => -1);
        if (gone()) return this.flatAbort(sid, 'page');
        if (left !== 0) return this.flatAbort(sid, 'sos', this.sosLeft().map(x => x.m));
      }
      // F2 진행 중 주문이 끝나길 (결과 모르는 주문은 엔진 settleIntents 가 맞춤)
      this.prog('settle');
      const w = await this.waitIdle(this.cfg.offSettleMs, gone);
      if (w !== true) return this.flatAbort(sid, w === 'page' || gone() ? 'page' : 'intent');
      const p0 = await this.app.offPos().catch(thrown);
      if (p0?.page || gone()) return this.flatAbort(sid, 'page');
      if (!p0?.ok) return this.flatAbort(sid, 'pos');
      if (p0.intents > 0) return this.flatAbort(sid, 'intent', p0.intentMk || []);
      if (this.m.unknown && (p0.positions || []).length) return this.flatAbort(sid, 'unknown', (p0.positions || []).map(p => p.m)); // 모르는 비트: 서버 것이 아닐 수 있는 보유는 안 팖
      // 서버가 맡은 코인 (보유 · 주문 기록 · 24시간 안에 거래한 코인 · 이 끄기에서 이미 본 것) · 대표님이 따로 가진 코인은 안 건드림
      const mk = [...new Set([...(this.m.offMk || []), ...(p0.positions || []).map(p => p.m), ...(p0.markets || [])].filter(m => typeof m === 'string' && /^KRW-[A-Z0-9]{1,20}$/.test(m)))].slice(0, 200);
      this.m.offMk = mk; this.save();
      // F3 미체결 주문 취소 → 다시 읽어 없을 때까지 (3번 · 2초)
      this.prog('cancel');
      let c = null;
      for (let t = 0; t < this.cfg.offCancelTries; t++) {
        c = await this.app.offCancel(mk).catch(thrown);
        if (c?.page || gone()) return this.flatAbort(sid, 'page', c?.markets || []);
        if (Array.isArray(c?.unk) && c.unk.length) return this.flatAbort(sid, 'unkord', c.unk); // 🔧 v228 4회차: 대표님 주문일 수 있음 → 취소 안 함
        if (c?.ok && !(c.left > 0)) break;
        await this.sleep(this.cfg.offCancelWaitMs);
      }
      if (!c?.ok || c.left > 0) return this.flatAbort(sid, 'cancel', c?.markets || []);
      // F4 보유를 하나씩 평소 매도 길로 (주문 결과로 확인 · 먼지는 장부만)
      const list = (p0.positions || []).filter(p => p && typeof p.id === 'string');
      const dust = [...(this.m.prog?.dust || [])];
      let sold = +this.m.prog?.sold || 0;
      this.prog('sell', { left: list.length, sold, dust });
      const failed = [];
      for (let ix = 0; ix < list.length; ix++) {
        const p = list[ix];
        let r = null;
        for (let t = 0; t < this.cfg.offSellTries; t++) {
          r = await this.app.offSell({ id: p.id, dustKrw }).catch(thrown);
          if (r?.ok || r?.page || gone()) break;
          await this.sleep(this.cfg.offCancelWaitMs);
        }
        // 페이지가 죽었거나 멈춤: 남은 코인을 더 팔려 하지 않고 바로 멈춤 (서버가 계속 주인 · 다시 연 페이지가 손절을 봄)
        if (!r?.ok && (r?.page || gone())) return this.flatAbort(sid, 'page', [...failed, ...list.slice(ix).map(x => x.m)]);
        if (!r?.ok) { failed.push(p.m); continue; }
        if (r.dust) dust.push({ m: p.m, krw: Math.round(+r.krw || 0) }); else sold++;
        this.prog('sell', { sold, left: list.length - sold - dust.length - failed.length, dust: dust.slice(0, 20) });
      }
      if (failed.length) return this.flatAbort(sid, 'sell', failed);
      // F5 아무것도 없나: 장부 보유·주문 기록 0 · 빗썸 미체결 0 · 맡은 코인 잔고가 먼지 아래
      this.prog('verify');
      const v = await this.app.offVerify({ markets: mk, dustKrw }).catch(thrown);
      if (v?.page || gone()) return this.flatAbort(sid, 'page');
      if (!v?.ok) return this.flatAbort(sid, 'verify', v?.held || []);
      // F6 쉼: 사본(거울)에 평평한 상태 → ★ 비트 지움 (확정) → mode.json → 앱 쉼
      this.prog('park');
      try { await this.d.durable?.(); } catch { /* 사본은 다음에 */ }
      try { this.dropFlag(); } catch { return this.flatAbort(sid, 'disk'); }
      const dl = dust.slice(0, 20);
      this.save({ oldSids: this.sidsWith(sid), mode: 'off', sid, phase: 'idle', step: '', err: '', parked: true, held: 0, intents: 0, dust: dl, sold, day: dayClean(v?.day), offFail: null, forced: false, unknown: false, restored: null, run0: null, runFix: null });
      delete this.m.sid2; delete this.m.dev2; delete this.m.prog; delete this.m.offMk; this.save();
      this.needVerify = false; this.cache.clear();
      await this.app.mode(false).catch(() => null);
      await this.app.park().catch(() => null);
      this.emit();
      this.log(`☁️ 서버 모드 꺼짐 (${sid}) · 전부 팔았음 ${sold}개 · 먼지 ${dl.length}개${resume ? ' · 다시 켜진 뒤 이어서' : ''}`);
      this.alertOnce(`☁️ 서버 모드 꺼짐 · 전부 팔았어요 (${sold}개${dl.length ? ` · 먼지 ${dl.length}개는 빗썸에 남음` : ''}) · 이제 폰이 매매해요`, 'off-' + sid, 0);
      return { ok: true, mode: 'off', sid };
    } finally { this.inCommit = ''; this.flatStop = ''; this.flatRes = false; }
  }
  // 멈춤: 서버가 계속 주인 (이미 판 것은 판 대로 · 일지에 있음) · 새 매수는 끄기 전대로 · 다시 하려면 대표님이 끄기를 다시
  //  🔧 v228 1회차: 다시 켜진 뒤 이어서 한 끄기는 새 매수 멈춤·오토 끔으로 켰으니 끄기 전 근무(run0)로 되돌림 (undrain 은 멈춤 그대로 둠)
  //   페이지가 죽어 못 되돌리면 runFix 로 남김 → 다시 연 페이지가 그걸로 근무 (runner afterOpen) · 끄기 전 근무를 모르면 '새 매수 멈춤' 이라고 알림
  async flatAbort(sid, why, markets = [], extra = '') {
    const ms = (Array.isArray(markets) ? markets : []).map(String).slice(0, 20);
    const resumed = this.flatRes, run0 = plain(this.m.run0) ? this.m.run0 : null;
    let msg = extra || offWhyText(why, ms);
    if (resumed && !run0) msg += ' · 새 매수는 멈춤 (폰에서 재개)';
    const offFail = { why, markets: ms, msg, at: this.now(), sid };
    this.save({ phase: 'idle', step: '', err: why, offFail });
    delete this.m.sid2; delete this.m.dev2; delete this.m.prog; delete this.m.offMk; delete this.m.run0; this.save();
    let back = null;
    if (resumed && run0) back = await this.app.start(run0).catch(() => null);
    else back = await this.app.cmd('undrain').catch(() => null);
    if ((!back || back.ok === false) && run0) this.save({ runFix: run0 });
    this.emit({ offFail });
    this.log(`☁️ 끄기 멈춤 (${sid}): ${offFail.msg}`);
    this.alertOnce(`☁️ 끄기 멈춤: ${offFail.msg}`, 'offfail-' + sid, 0);
    return no('aborted', { offFail, msg: offFail.msg });
  }
  // 🔧 v228 z2회차: 다시 깔기 전 확인 (srv-install.sh 가 서버 안에서만 부름 · /cmd flatchk)
  //  pt-fence off --force · 다시 확인에서 코인 남음 · 🆘(꺼진 동안은 서버 장부에 안 적힘)·빗썸 앱으로 정리 뒤 장부가 낡음 → 빗썸으로 확인
  //  빗썸에 서버 코인·미체결이 없으면 '쉼 · 보유 0' 으로 적고 ok (장부는 다시 깔기가 지움) · 켜져 있거나 전환 중이면 안 함
  verifyFlat() {
    return this.serial(async () => {
      if (this.flagOn() || this.m.mode !== 'off' || this.m.phase !== 'idle' || this.m.unknown) return { ok: false, held: [], msg: '서버 모드가 꺼져 쉬는 중이 아니에요' };
      const r = await this.srvFlat({ check: true });
      if (!r) return { ok: true, held: [] };
      return { ok: false, held: Array.isArray(r.markets) ? r.markets : [], msg: String(r.msg || '').slice(0, 120) };
    });
  }
  // 비트는 지웠는데 mode.json 을 못 쓴 채 꺼졌을 때: 빗썸으로 다시 확인 (페이지가 열린 뒤 runner 가 부름)
  async reverify() {
    if (!this.needVerify) return null;
    if (this.now() - (this.vAt || 0) < 30e3) return null; // 앱이 답 없으면 30초마다
    this.vAt = this.now();
    const v = await this.app.offVerify({ markets: this.m.offMk || [], dustKrw: this.cfg.dustKrw }).catch(() => null);
    if (!v) return null; // 앱이 답 없음 → 다음에
    this.needVerify = false;
    if (v.ok) { this.save({ parked: true, held: 0, intents: 0, ...(dayClean(v.day) ? { day: dayClean(v.day) } : {}) }); this.log('끄기 다시 확인: 서버가 가진 것 없음 → 쉼'); }
    else {
      const n = Math.max(1, (v.held || []).length);
      this.save({ parked: false, held: n, intents: +v.intents || 0 });
      this.alertOnce('펜스는 꺼졌는데 서버 보유가 남았어요 · sudo pt-srv-status (폰 🆘 매도 또는 pt-fence)', 'held', 0);
    }
    delete this.m.offMk; this.save();
    this.emit();
    return v;
  }

  // ── 끄기 뒤 폰이 받는 기록 (거래 일지·교훈·결과 · 덧붙이기용 · 키는 가림) · GET /mode/records?sid&k&since&i
  async records(q) {
    const sid = String(q?.sid || ''), k = String(q?.k || ''), i = +(q?.i ?? 0), since = Math.max(0, +q?.since || 0);
    if (!SID_RE.test(sid)) return no('badsid');
    // 🧾 v228.x 읽기만이라 꺼짐 · 쉼(idle)이면 줌 (빗썸으로 다시 확인 중 held -1 이어도 · 지난 끄기 번호도)
    const sidOk = this.m.sid === sid || (Array.isArray(this.m.oldSids) && this.m.oldSids.includes(sid));
    if (this.flagOn() || this.m.mode !== 'off' || !sidOk || (this.m.phase && this.m.phase !== 'idle')) return no('mode', { mode: this.flagOn() ? 'on' : 'off' });
    if (!OFF_APPEND.includes(k) || !Number.isInteger(i) || i < 0) return no('need', { need: [k] });
    const ck = `${sid}|${k}|${since}`;
    let c = this.cache.get(ck);
    if (!c) {
      let raw = await this.app.read(k).catch(() => null);
      if (typeof raw !== 'string') raw = this.d.mirror?.get?.(k) ?? null;
      let a = []; try { a = JSON.parse(raw || '[]'); } catch { a = []; }
      if (!Array.isArray(a)) a = [];
      const rows = a.filter(x => plain(x) && (!since || rowAt(x) === 0 || rowAt(x) > since || x.rec)).slice(-2000); // 🧾 복구 줄은 시각과 상관없이
      const clean = this.d.mirror?.clean ? this.d.mirror.clean(k, JSON.stringify(rows)) : JSON.stringify(rows);
      const sv = (this.d.secrets?.() || []).filter(v => typeof v === 'string' && v.length >= 8);
      if (sv.some(v => clean.includes(v))) return no('mismatch', { msg: '키가 섞여 있어 멈췄어요' });
      const gz = gzipSync(Buffer.from(clean, 'utf8'));
      const parts = [];
      for (let j = 0; j < gz.length || j === 0; j += this.cfg.partBytes) parts.push(gz.subarray(j, j + this.cfg.partBytes).toString('base64url'));
      c = { h: fnv2(clean), n: parts.length, parts, rows: rows.length };
      if (this.cache.size > 30) this.cache.clear();
      this.cache.set(ck, c);
    }
    if (i >= c.n) return no('need', { need: [k] });
    return { ok: true, sid, k, i, n: c.n, h: c.h, enc: 'gz', rows: c.rows, b: c.parts[i] };
  }

  // 취소 { sid } (켜기 준비만 · 끄기는 서버가 끝까지 하거나 스스로 멈춤) · 같은 걸 두 번 불러도 됨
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
      // 비트가 켜져 있으면 '취소됐다' 가 아님 (켜기 확정이 먼저 끝났을 수 있음 · 폰은 이걸 보고 보기만으로)
      if (this.flagOn()) { if (this.m.sid !== sid) this.aborted.add(sid); return no('mode', { mode: 'on', sid: this.m.sid || '' }); }
      this.aborted.add(sid);
      return { ok: true, mode: 'off' };
    });
  }

  // 1초마다: 옮기기 조각 30분 · 비트가 바깥에서 바뀜 (끄기 flatten 중에는 안 봄: inCommit)
  async tick() {
    const now = this.now();
    if (this.m.phase === 'arming' && this.qBusy === 0 && now - Math.max(this.stagingAt(this.m.sid), this.m.at || 0) > this.cfg.stagingTtlMs) {
      this.dropStaging(null); this.save({ phase: 'idle', step: '', err: 'ttl' }); this.emit({ abort: true });
    }
    if (this.inCommit || this.qBusy) return;
    const flag = this.flagOn();
    if (!flag && this.m.mode === 'on') {
      // pt-fence off --force (또는 누가 지움) → 서버는 바로 매매 멈춤
      this.save({ mode: 'off', phase: 'idle', step: '', forced: true, parked: false, held: -1, intents: -1, restored: null }); // 🔧 z1회차: 서버 보유를 모름 (0 이라고 하지 않음)
      delete this.m.sid2; delete this.m.dev2; delete this.m.prog; delete this.m.run0; delete this.m.runFix; this.resumeFlatten = '';
      await this.app.mode(false).catch(() => null);
      await this.app.park().catch(() => null);
      this.alertOnce('펜스 파일이 없어져 서버 모드를 껐어요 · 서버는 매매하지 않아요 (폰에서 이어서)', 'forced', 0);
      this.emit({ forced: true });
      this.d.onForcedOff?.();
    } else if (flag && this.m.mode === 'off') {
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
        // 🔧 v228 2회차: 판 주문은 먼저 '맞출 일' 로 남김 (서버 앱이 꺼져 있어도 · 다시 켜져도 · 맞춘 뒤에만 지움)
        if (j.mth === 'POST' && j.ord?.m) this.sosAdd({ fb: j.fb, m: String(j.ord.m), at: j.at, ...(j.ord?.u ? { uuid: String(j.ord.u).slice(0, 80) } : {}), ...(Number.isFinite(j.ord?.v) ? { v: j.ord.v } : {}) }); // 🔧 z4회차: 양(v) → 서버 앱이 빗썸 체결 목록에서 그 매도를 찾음
        try { this.d.onPhone?.(ent); } catch { /* 알림만 */ }
        try { journalAppend(this.d.journalFile, ent, this.cfg.journalMax); } catch { this.alertOnce('서버 디스크에 폰 매도 기록을 못 써요', 'journal'); }
        this.fbKeys.add(j.fb);
        got.push(ent);
      }
      this.fbSeen.set(p, sig);
    }
    if (got.length) this.log(`🆘 폰 매도·취소 ${got.length}건 기록`);
    return got;
  }
  // ── 🔧 v228 2회차: 🆘 매도 → 서버 장부 맞추기 (extsell) 를 꼭 끝냄
  //  sos-pending.json = [{ fb, m, at, uuid?, sid, n }] · 서버 모드 sid 가 바뀌면(새로 켬) 버림 (그때 장부는 폰 것으로 바뀜)
  sosList() { try { const a = JSON.parse(readFileSync(this.sosFile, 'utf8')); return Array.isArray(a) ? a.filter(x => plain(x) && typeof x.fb === 'string' && typeof x.m === 'string') : []; } catch { return []; } }
  sosSave(a) { try { if (a.length) atomicWrite(this.sosFile, JSON.stringify(a.slice(-200))); else unlinkSync(this.sosFile); } catch (e) { if (e.code !== 'ENOENT') { this.log('🆘 맞출 일 저장 실패: ' + (e.code || e.message)); this.alertOnce('서버 디스크에 🆘 맞출 일을 못 써요', 'sosdisk'); } } }
  sosAdd(x) {
    const a = this.sosList();
    if (a.some(y => y.fb === x.fb)) return;
    a.push({ ...x, sid: this.m.sid || '', n: 0, since: this.now() });
    this.sosSave(a);
  }
  sosLeft() { return this.sosList().filter(x => x.sid === (this.m.sid || '')); }
  // 서버 앱에 extsell → ok(이미 정리됨 · 빗썸에 아직 있음 포함)면 지움 · 아니면 남겨 다음에 다시 · 겹쳐 부르면 같은 것을 기다림
  applySos() {
    if (this.sosRun) return this.sosRun;
    this.sosRun = (async () => {
      let a = this.sosList();
      if (!a.length) return 0;
      const sid = this.m.sid || '';
      const old = a.filter(x => x.sid !== sid);
      if (old.length) { this.log(`🆘 예전 서버 모드(${old.map(x => x.sid || '-').join(',')})의 맞출 일 ${old.length}건 버림`); a = a.filter(x => x.sid === sid); this.sosSave(a); }
      if (!a.length || !(this.shouldTrade() || this.bookFix())) return a.length;
      for (const x of [...a]) {
        const r = await this.app.cmd('extsell', { m: x.m, at: x.at, ...(x.uuid ? { uuid: x.uuid } : {}), ...(Number.isFinite(x.v) ? { v: x.v } : {}) }).catch(e => ({ ok: false, msg: String(e?.message || e).slice(0, 80) }));
        const cur = this.sosList();
        if (r?.ok) { this.sosSave(cur.filter(y => y.fb !== x.fb)); this.log(`🆘 ${x.m.replace(/^KRW-/, '')} 서버 장부 맞춤: ${String(r.msg || '').slice(0, 60)}`); continue; }
        const y = cur.find(z => z.fb === x.fb); if (y) { y.n = (+y.n || 0) + 1; y.msg = String(r?.msg || '').slice(0, 80); this.sosSave(cur); }
        if (this.now() - (+x.since || this.now()) > 5 * 60e3) this.alertOnce(`🆘 폰이 판 ${x.m.replace(/^KRW-/, '')} 를 서버 장부에 5분째 못 맞췄어요 (${String(r?.msg || '').slice(0, 40)}) · sudo pt-srv-status`, 'sos-' + x.fb, 30 * 60e3);
      }
      return this.sosLeft().length;
    })().finally(() => { this.sosRun = null; });
    return this.sosRun;
  }
}
