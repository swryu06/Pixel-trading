// 🔁 이어 매매 임대(lease) · 펜스 · 넘겨주기 (폰 ⇄ 서버)
// pt-srv-ver: srv-4
//  매매(주문·취소)는 늘 한 곳만: 임대를 가진 쪽(holder) + 지금 번호(epoch). 번호는 오르기만 하고 디스크에 남음.
//  Caddy 가 빗썸 주문·취소 전에 /fence 로 물어봄 (X-PT-Owner · X-PT-Epoch · X-PT-Dev · X-PT-Ord) → 틀리면 409 (주문 안 감)
//  runner 가 꺼져 있으면 Caddy 가 표시 파일(/var/lib/pt-fence/<owner>-<epoch>-<dev>)만 봄 → 지금 가진 쪽만 통과
//    넘겨주는 중(draining)은 <owner>-<epoch>-<dev>.drain → 취소·매도만 통과 (X-PT-Ord 가 {"s":"ask" 로 시작)
//    예비로 통과한 주문은 Caddy 가 예비 기록(/var/lib/pt-relay/fence-log/fallback.log)에 남김 → runner 가 펜스 기록에 합침
//  순서: 예전 표시 지움(fsync) → lease.json 저장 → 새 표시 (runner 가 중간에 멈춰도 예전 주인은 못 지나감)
//
// ── 앱(ptSrv) 약속 (서버 페이지 안 · proto 1)
//  ptSrv.proto = 1
//  ptSrv.lease({ on, holder, epoch, me, phase })   on=false 면 펜스 꺼짐 (v226 처럼) · me=false 면 매매 멈추고 보기만
//  ptSrv.syncTake({ max, all }) → { items, more }   앱이 바꾼 키 (Item · e = 지금 epoch)
//  ptSrv.syncAck(acked {k: rev}, need [k])          need 는 다음에 full 로
//  ptSrv.syncImport({ items, upto }) → { rev, need } (또는 숫자 rev)  · items 의 (e,s) 가 앱 것보다 크면 적용 · rows 는 base 확인
//        upto 는 마지막 묶음에만 · 빈 items 로 부르면 지금 importedRev 만 돌려줌
//  ptSrv.takeover({ epoch, scope, run, fenceIntents }) → 매매 시작 (reload → 펜스 기록 → 손절 감시 → scope·run 대로)
//  ptSrv.freeze() → idle(bool)   새 주문 막고 (보기만) 지금 한가한지
//  ptSrv.cmd('drain' | 'undrain')  새 매수만 막기 (저장 안 함)
//
// ── 폰 약속 (/srv/lease · /srv/sync)
//  GET /sync/pull 의 rows 는 자기 그 키 rev === item.base 일 때만 적용 (아니면 ?full=k 로 다시) · 조각(part/parts)은 다 모은 뒤
//  push 답의 smax: 같은 번호에서 순번이 뒤로 갔으면 그보다 큰 순번으로 다시
//  폰이 받은 임대(request 답 · GET /lease)에는 fenceIntents 가 올 수 있음 → 넘겨받기와 똑같이 주문 의도로 맞춤
import { openSync, writeSync, fsyncSync, fdatasyncSync, closeSync, readFileSync, renameSync, copyFileSync, mkdirSync, readdirSync, unlinkSync, statSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { AUTH_KEYS } from './synccore.mjs';
// 얼려서 넘길 때 보내는 기록 (보유·설정·근무·일지·데스크 …) · 큰 배울 기록은 그 전에 (startDrain)
export const FREEZE_KEYS = AUTH_KEYS.filter(k => k !== 'run');

export const LEASE = { beatMs: 10e3, deadMs: 60e3, sleepMs: 15e3, bootGraceMs: 60e3, drainMaxMs: 180e3, drainPollMs: 1e3, grantPollMs: 1e3, srvPullMs: 5e3, appImportMs: 30e3, retryDeniedMs: 60e3, takeRetryMs: 10e3, alertMs: 30 * 60e3, journalMax: 4 << 20, denyLogMs: 1e3, reqFreshMs: 30e3, readyMs: 90e3, takeAlertMs: 5 * 60e3, fbSettleMs: 300, stopWaitMs: 12e3, orphanMs: 15e3, phoneSeenMs: 150e3, reconMs: 15e3, takeFailHoldMs: 600e3, yieldMaxMs: 60e3, stallMs: 5e3, drainDeadMs: 20e3 };
export const HOLDERS = ['none', 'phone', 'server'];
export const PHASES = ['held', 'draining', 'frozen', 'taking'];
export const POLICIES = ['off', 'view', 'handoff'];
export const SCOPES = ['full', 'exit'];
export const PHONE_DEV = /^[a-f0-9]{16}$/;
export const SRV_DEV = 'srv';
export const FENCE_NAMES = ['pt_fenced', 'pt_old', 'pt_draining', 'pt_frozen', 'pt_bad', 'pt_fence_err', 'pt_nobuy']; // pt_nobuy: Caddy 예비만 (runner 꺼짐 · 가진 쪽 매수)
const MSG = { pt_fenced: 'not lease holder', pt_old: 'app too old (no lease headers)', pt_draining: 'handing over: no new buys', pt_frozen: 'handing over: wait', pt_bad: 'bad lease headers', pt_fence_err: 'fence error', pt_nobuy: 'runner down: no new buys' };

const isInt = v => Number.isInteger(v) && v >= 0;
const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);

// 🔁 v227 반복 검사 9: 임대 이름 (lid) · 서버를 새로 깔거나 /var/lib/pt-srv 를 지우면 새 이름 → 폰이 옛 큰 번호를 버림 (번호가 0부터 다시 시작해도 폰이 영원히 막히지 않게)
const LID_RE = /^[0-9a-f]{8,32}$/;
export const newLid = () => randomBytes(8).toString('hex');
export function emptyLease(epoch = 0) {
  return { v: 1, epoch, holder: 'none', dev: '', phase: 'held', drainFor: null, since: 0, policy: 'off', scope: 'full', polAt: 0, grants: [], lid: newLid() };
}
// 읽은 값 검사 (틀리면 null)
export function normLease(o) {
  if (!plain(o) || o.v !== 1 || !isInt(o.epoch) || !HOLDERS.includes(o.holder) || !PHASES.includes(o.phase)) return null;
  const dev = o.holder === 'phone' ? (PHONE_DEV.test(o.dev) ? o.dev : null) : o.holder === 'server' ? SRV_DEV : '';
  if (dev == null) return null;
  let drainFor = null;
  if (plain(o.drainFor) && ['phone', 'server'].includes(o.drainFor.who)) drainFor = { who: o.drainFor.who, dev: o.drainFor.who === 'server' ? SRV_DEV : String(o.drainFor.dev || '') };
  if (drainFor?.who === 'phone' && !PHONE_DEV.test(drainFor.dev)) drainFor = null;
  return {
    v: 1, epoch: o.epoch, holder: o.holder, dev, phase: o.phase, drainFor, since: +o.since || 0,
    policy: POLICIES.includes(o.policy) ? o.policy : 'off', scope: SCOPES.includes(o.scope) ? o.scope : 'full', polAt: Number.isFinite(+o.polAt) && +o.polAt > 0 ? +o.polAt : 0,
    grants: Array.isArray(o.grants) ? o.grants.filter(plain).slice(-20) : [],
    lid: typeof o.lid === 'string' && LID_RE.test(o.lid) ? o.lid : newLid(), // 예전 파일(이름 없음) → 새 이름 (boot 가 바로 저장)
  };
}
// 켤 때: 넘겨주던 중이었으면 가진 쪽이 그대로 가짐 (taking 은 페이지가 열릴 때 T7 로 다시)
export function bootLease(l) {
  if (l.phase === 'draining' || l.phase === 'frozen' || l.phase === 'taking') return { ...l, phase: 'held', drainFor: null };
  return l;
}
// 가진 쪽 바꾸기 (번호 +1)
export function grantTo(l, holder, dev, now, why) {
  const d = holder === 'server' ? SRV_DEV : holder === 'phone' ? dev : '';
  const epoch = l.epoch + 1;
  return { ...l, epoch, holder, dev: d, phase: 'held', drainFor: null, since: now, grants: [...(l.grants || []), { epoch, holder, dev: holder === 'phone' ? d.slice(0, 4) + '…' : d, at: now, why: String(why || '').slice(0, 40) }].slice(-20) };
}
// 표시 파일 이름 (held · draining · taking 이고 가진 쪽이 있을 때만) · draining 은 .drain (Caddy 예비가 매수를 막음)
export function markerName(l) {
  if (!l || l.holder === 'none' || !['held', 'draining', 'taking'].includes(l.phase)) return null;
  return `${l.holder}-${l.epoch}-${l.dev}${l.phase === 'draining' ? '.drain' : ''}`;
}
const MARK_RE = /^(phone|server)-(\d{1,12})-([a-z0-9]{3,40})(\.drain)?$/;

// X-PT-Ord: base64url(JSON) · 600 바이트까지
export function decodeOrd(s) {
  if (typeof s !== 'string' || !s || s.length > 800 || !/^[A-Za-z0-9_-]+={0,2}$/.test(s)) return null;
  let o;
  try {
    const b = Buffer.from(s, 'base64url');
    if (b.length > 600) return null;
    o = JSON.parse(b.toString('utf8'));
  } catch { return null; }
  if (!plain(o)) return null;
  const out = {};
  if (o.m != null) { if (typeof o.m !== 'string' || !/^[A-Z]{2,5}-[A-Z0-9]{1,20}$/.test(o.m)) return null; out.m = o.m; }
  if (o.s != null) { if (o.s !== 'bid' && o.s !== 'ask') return null; out.s = o.s; }
  if (o.t != null) { if (!['price', 'limit', 'market'].includes(o.t)) return null; out.t = o.t; }
  for (const k of ['p', 'v']) if (o[k] != null) { const n = +o[k]; if (!Number.isFinite(n) || n < 0) return null; out[k] = n; }
  if (o.u != null) { if (typeof o.u !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(o.u)) return null; out.u = o.u; }
  if (o.ct != null) { if (!Number.isFinite(+o.ct)) return null; out.ct = +o.ct; }
  if (o.x === 1) out.x = 1;
  if (o.i != null) { if (typeof o.i !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(o.i)) return null; out.i = o.i; } // 🔁 v227 검사: 주문 기록 id
  return out;
}
const hv = (h, k) => { const v = h?.[k]; return Array.isArray(v) ? v[0] : v; };

// 펜스 판단 (순수 함수) · h = 소문자 헤더
// → { ok: true, o, e, d, mth, uri, ord } | { ok: false, name }
export function fenceCheck(l, h) {
  const o = hv(h, 'x-pt-owner'), e = hv(h, 'x-pt-epoch'), d = hv(h, 'x-pt-dev');
  if (o == null || e == null || d == null || o === '' || e === '' || d === '') return { ok: false, name: 'pt_old' };
  if (!['phone', 'server'].includes(o) || !/^[0-9]{1,12}$/.test(e) || !(o === 'phone' ? PHONE_DEV.test(d) : d === SRV_DEV)) return { ok: false, name: 'pt_bad' };
  const mth = String(hv(h, 'x-forwarded-method') || '').toUpperCase();
  const uri = String(hv(h, 'x-forwarded-uri') || '').slice(0, 200);
  const rawOrd = hv(h, 'x-pt-ord');
  const ord = rawOrd == null ? null : decodeOrd(rawOrd);
  if (rawOrd != null && !ord) return { ok: false, name: 'pt_bad' };
  if (mth === 'POST' && !ord?.s) return { ok: false, name: 'pt_bad' };
  if (mth === 'DELETE' && !ord?.u) return { ok: false, name: 'pt_bad' };
  // 🔁 v227 검사: X-PT-Side (예비 확인이 매도·취소만 통과시키는 데 씀) 는 실제 주문과 같아야 함
  const sd = hv(h, 'x-pt-side');
  if (sd != null && sd !== (mth === 'DELETE' ? 'del' : mth === 'POST' ? ord?.s : sd)) return { ok: false, name: 'pt_bad' };
  if (!l || o !== l.holder || +e !== l.epoch || d !== l.dev) return { ok: false, name: 'pt_fenced' };
  if (l.phase === 'frozen') return { ok: false, name: 'pt_frozen' };
  if (l.phase === 'draining' && (ord?.s === 'bid' || (mth === 'POST' && ord?.s !== 'ask'))) return { ok: false, name: 'pt_draining' };
  return { ok: true, o, e: +e, d, mth, uri, ord };
}
export const denyBody = (name, l) => ({ error: { name, message: MSG[name] || 'fenced', epoch: l?.epoch ?? 0, holder: l?.holder ?? 'none' } });

// ── 디스크
function fsyncDir(d) { try { const fd = openSync(d, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); } } catch { /* 그대로 */ } }
function readLeaseFile(f) { try { return normLease(JSON.parse(readFileSync(f, 'utf8'))); } catch { return null; } }

// 원자적 저장: tmp → fsync → 지금 것을 .bak 로 복사 → rename → 디렉터리 fsync
export function saveLeaseFile(dir, l) {
  const f = path.join(dir, 'lease.json'), tmp = f + '.tmp';
  const fd = openSync(tmp, 'w', 0o600);
  try { writeSync(fd, JSON.stringify(l)); fsyncSync(fd); } finally { closeSync(fd); }
  if (existsSync(f) && readLeaseFile(f)) { try { copyFileSync(f, f + '.bak'); const b = openSync(f + '.bak', 'r'); try { fsyncSync(b); } finally { closeSync(b); } } catch { /* .bak 은 덤 */ } }
  renameSync(tmp, f);
  fsyncDir(dir);
}

// 펜스 기록에서 본 가장 큰 번호
export function journalMaxEpoch(file) {
  let m = 0;
  for (const e of readJournal(file)) if (isInt(e.e) && e.e > m) m = e.e;
  return m;
}
export function markerMaxEpoch(dir) {
  let m = 0;
  try { for (const f of readdirSync(dir)) { const x = f.match(MARK_RE); if (x && +x[2] > m) m = +x[2]; } } catch { /* 없음 */ }
  return m;
}
// 읽기: lease.json → 못 읽으면 .bak·펜스 기록·표시 파일 중 가장 큰 번호 + 1 · 가진 쪽 없음 (닫힌 쪽으로)
export function loadLeaseFile(dir, { journalFile, markerDir } = {}) {
  const f = path.join(dir, 'lease.json');
  const cur = readLeaseFile(f);
  if (cur) return { lease: cur, recovered: '' };
  const bak = readLeaseFile(f + '.bak');
  const had = existsSync(f) || !!bak;
  const max = Math.max(bak?.epoch || 0, journalFile ? journalMaxEpoch(journalFile) : 0, markerDir ? markerMaxEpoch(markerDir) : 0);
  if (!had && !max) return { lease: emptyLease(0), recovered: '' }; // 처음
  const l = { ...emptyLease(max + 1), policy: bak?.policy || 'off', scope: bak?.scope || 'full', polAt: bak?.polAt || 0, grants: bak?.grants || [], ...(bak?.lid ? { lid: bak.lid } : {}) };
  return { lease: l, recovered: bak ? 'bak' : 'rebuilt' };
}

// 🔁 v227 검사: 새 임대를 저장하기 전에 옛 표시 파일부터 지움 (못 지우면 throw → 임대를 바꾸지 않음 · runner 가 꺼진 동안 옛 주인이 통과하지 않게)
export function dropStaleMarkers(dir, keep) {
  let list = [];
  try { list = readdirSync(dir); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  for (const x of list) if (x !== keep) unlinkSync(path.join(dir, x));
  fsyncDir(dir);
}
function touchMarker(dir, name) {
  const f = path.join(dir, name);
  if (existsSync(f)) return false;
  const fd = openSync(f, 'w', 0o640); try { fsyncSync(fd); } finally { closeSync(fd); }
  return true;
}
// 표시 파일 거두기: keep 말고 모두 지우고 fsync · 하나라도 남으면 throw (닫힌 쪽으로: 임대를 바꾸지 않음)
export function revokeMarkers(dir, keep = null) {
  mkdirSync(dir, { recursive: true });
  let gone = 0;
  for (const x of readdirSync(dir)) if (x !== keep) { try { unlinkSync(path.join(dir, x)); gone++; } catch (e) { if (e.code !== 'ENOENT') throw e; } }
  if (gone) fsyncDir(dir);
  const left = readdirSync(dir).filter(x => x !== keep);
  if (left.length) throw new Error('표시 파일을 못 지움: ' + left.length);
  return gone;
}
// 표시 파일: 새 것을 쓰고 나머지를 지움 · 없어야 할 때(frozen · none)는 다 지움
export function writeMarkers(dir, l) {
  const name = markerName(l);
  mkdirSync(dir, { recursive: true });
  const made = name ? touchMarker(dir, name) : false;
  let gone = 0;
  for (const x of readdirSync(dir)) if (x !== name) { try { unlinkSync(path.join(dir, x)); gone++; } catch { /* 그대로 */ } }
  if (made || gone) fsyncDir(dir);
  return name;
}
// 임대 바꾸기 (순서가 중요 · runner 가 어디서 멈춰도 Caddy 예비가 예전 주인을 통과시키지 않게)
//  1) 같은 주인·번호의 더 좁은 표시(.drain)는 먼저 만들어도 됨 (넘겨주는 중에도 손절·취소가 끊기지 않게)
//  2) 새 임대에 없는 표시는 모두 지우고 fsync (못 지우면 throw → 임대 그대로)
//  3) lease.json 저장 (fsync)
//  4) 새 표시 만들기
//  hooks.revoked · hooks.saved: 시험에서 runner 가 그 자리에서 멈추는 것을 흉내 냄
export function commitLease(dir, markerDir, prev, next, log = () => {}, hooks = null) {
  const name = markerName(next);
  mkdirSync(markerDir, { recursive: true });
  const same = prev && prev.holder === next.holder && prev.epoch === next.epoch && prev.dev === next.dev && prev.holder !== 'none';
  if (name && name.endsWith('.drain') && same && markerName(prev)) touchMarker(markerDir, name);
  revokeMarkers(markerDir, name);
  hooks?.revoked?.(prev, next);
  saveLeaseFile(dir, next);
  hooks?.saved?.(prev, next);
  try { writeMarkers(markerDir, next); } catch (e) { log('표시 파일 못 씀: ' + (e.code || e.message)); }
  return next;
}

// ── Caddy 예비 기록 (runner 가 꺼졌거나 멈췄을 때 표시 파일로 통과한 주문·취소) → 펜스 기록 줄로
//  Caddy 접근 기록 한 줄(JSON) · 통과(200)만 · 키·토큰은 Caddy 가 지운 뒤 씀
const h0 = (H, k) => { const v = H?.[k]; return Array.isArray(v) ? String(v[0] ?? '') : v == null ? '' : String(v); };
export function fallbackEntry(line) {
  let o; try { o = JSON.parse(line); } catch { return null; }
  if (!plain(o) || o.status !== 200 || !plain(o.request) || !plain(o.request.headers)) return null;
  const H = {}; for (const [k, v] of Object.entries(o.request.headers)) H[k.toLowerCase()] = v; // 머리말 이름은 대소문자 상관없이
  const own = h0(H, 'x-pt-owner'), ep = h0(H, 'x-pt-epoch'), dv = h0(H, 'x-pt-dev'), raw = h0(H, 'x-pt-ord');
  if (!['phone', 'server'].includes(own) || !/^[0-9]{1,12}$/.test(ep) || !/^[a-z0-9]{3,40}$/.test(dv)) return null;
  const at = Math.round(+o.ts * 1e3);
  if (!(at > 0)) return null;
  const mth = h0(H, 'x-forwarded-method').toUpperCase().slice(0, 10);
  const uri = h0(H, 'x-forwarded-uri').slice(0, 200).replace(/([?&](uuid|identifier)=)[^&]*/g, '$1…').slice(0, 120);
  const ord = raw ? decodeOrd(raw) : null;
  const key = `${o.ts}:${h0(o.request, 'remote_port')}:${raw.slice(0, 60)}`;
  return { at, e: +ep, o: own, d: own === 'phone' ? dv.slice(0, 4) : dv, mth, uri, ord, fb: key };
}

// 펜스 기록: 한 줄 덧붙이고 fdatasync · 4MB 넘으면 .1 로 (하나만 남김) · 키·Authorization 은 안 씀
export function journalAppend(file, entry, maxBytes = LEASE.journalMax) {
  try { if (statSync(file).size > maxBytes) renameSync(file, file + '.1'); } catch { /* 처음 */ }
  const fd = openSync(file, 'a', 0o600);
  try { writeSync(fd, JSON.stringify(entry) + '\n'); fdatasyncSync(fd); } finally { closeSync(fd); }
}
// 🔁 v227 검사: runner 가 꺼졌을 때 Caddy 예비 확인(8791)이 통과시킨 주문 (Caddy 로그 · JSON 한 줄씩) → 펜스 기록과 같은 모양
export function readFallbackLog(file) {
  const out = [];
  let s = '';
  try { s = readFileSync(file, 'utf8'); } catch { return out; }
  if (s.length > 8 << 20) s = s.slice(-(8 << 20));
  for (const line of s.split('\n')) {
    if (!line) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (!plain(o) || o.status !== 200 || !plain(o.request) || !plain(o.request.headers)) continue;
    const hh = {}; for (const [k, v] of Object.entries(o.request.headers)) hh[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
    const ow = hh['x-pt-owner'], e = +hh['x-pt-epoch'], mth = String(hh['x-forwarded-method'] || '').toUpperCase();
    if (!['phone', 'server'].includes(ow) || !isInt(e)) continue;
    const ord = hh['x-pt-ord'] != null ? decodeOrd(String(hh['x-pt-ord'])) : null;
    out.push({ at: Math.round(+o.ts * 1000) || 0, e, o: ow, d: ow === 'phone' ? String(hh['x-pt-dev'] || '').slice(0, 4) : 'srv', mth, uri: String(hh['x-forwarded-uri'] || '').replace(/([?&](uuid|identifier)=)[^&]*/g, '$1…').slice(0, 120), ord, fb: 1 });
  }
  return out;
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

const OFF_DENY = '📱 펜스가 꺼진 동안 폰이 매매한 기록이 서버에 없어요 · 그 폰에서 앱을 열어 주세요';
const OFF_MSG = '📱 펜스가 꺼진 동안 폰이 매매한 기록을 서버가 아직 못 받아 넘겨받지 않아요 · 폰에서 앱을 열어 두세요 (📱 폰 배지가 보일 때까지)';
// ── 넘겨받기 판단 (순수 함수)
// s = { lease, now, beatAt, sleepAt, sleepBusy, sleepPending, visibleAt, phoneOrderAt, lastHbAt, bootAt, fenceOn }
// → '' | 'dead' | 'sleep' | 'nobody'
//  🔁 v227 검사: '보기만'(view) 정책도 서버가 매매 쪽 → 아무도 안 가지면 바로 · 폰이 죽거나 받아 넣지 못하면 넘겨받음
//   폰이 '살아 있음'은 보내지만 받아 넣지 못한 채(notReadyAt) readyMs 가 지나면 죽은 것과 같음 (아무도 손절을 안 봄)
export function takeoverDue(s, cfg = LEASE) {
  const l = s.lease;
  if (!s.fenceOn || !l || l.phase !== 'held') return '';
  if (s.now - (s.bootAt || 0) < cfg.bootGraceMs) return '';
  // 🔁 v227 반복 검사 2: 받은 뒤 한 번도 받아 넣지 못한(ready 를 못 들은) 폰 → 정책과 상관없이 (끔도) 죽음·못 받아 넣음·잠듦이면 다시 받음
  //  ('끔' 에서 넘겨받을까요 → 받는 중에 잠금·iOS 가 멈춤 → 아무도 손절을 안 보는 일이 없게 · '끔' 이면 손절·매도만 (finishTake))
  if (l.policy !== 'handoff' && l.holder === 'phone' && s.readySeen === false) {
    if (s.now - (s.beatAt || 0) > cfg.deadMs) return 'dead';
    if (s.notReadyAt && s.now - s.notReadyAt > cfg.readyMs) return 'notready';
    if (s.sleepPending && s.sleepAt && !s.sleepBusy && !((s.visibleAt || 0) > s.sleepAt)) return 'sleep';
  }
  // 🔁 v227 검사: '끔' 정책이어도 아무도 안 가지고 60초 넘게 폰 소식이 없으면 서버가 손절·매도만 (보유를 아무도 안 보지 않게 · 새 매수 안 함)
  if (l.policy === 'off') return l.holder === 'none' && s.now - (s.lastHbAt || 0) > cfg.deadMs ? 'nobody' : '';
  if (l.holder === 'phone') {
    if (s.now - (s.beatAt || 0) > cfg.deadMs) return 'dead';
    if (s.notReadyAt && s.now - s.notReadyAt > cfg.readyMs) return 'notready';
    // 🔁 v227 반복 검사: 받아 넣기 전에 잠든 폰(sleepPending)은 주문을 한 번도 못 했으니 15초를 안 기다림
    if (l.policy === 'handoff' && s.sleepAt && !s.sleepBusy && s.now - s.sleepAt >= (s.sleepPending ? 0 : cfg.sleepMs) && !((s.visibleAt || 0) > s.sleepAt) && !((s.phoneOrderAt || 0) >= s.sleepAt)) return 'sleep';
    return '';
  }
  if (l.holder === 'none' && l.policy === 'view') return 'view';
  if (l.holder === 'none' && s.now - (s.lastHbAt || 0) > cfg.deadMs) return 'nobody';
  return '';
}

// 넘겨받을 때 앱에 줄 펜스 기록: 새 번호보다 작은 번호의 기록 중 state 를 마지막으로 받은 때 - 60초 뒤
//  since 가 없으면 (state 를 받은 적 없음) 빈 목록 · 많아도 최근 100건
//  같은 주문이 두 줄이면 하나만 (runner 가 멈췄다 깨어나 Caddy 가 이미 예비로 넘긴 요청을 늦게 기록할 때)
export function fenceIntentsFrom(journal, { epoch, since }) {
  if (!(since > 0)) return [];
  const seen = new Set();
  const one = j => { const k = JSON.stringify([j.o, j.e, j.d, j.mth, j.uri, j.ord]); if (seen.has(k)) return false; seen.add(k); return true; };
  return journal.filter(j => isInt(j.e) && j.e < epoch && +j.at >= since && j.ord && plain(j.ord) && one(j)).slice(-100).map(j => ({ at: +j.at, e: j.e, o: j.o, mth: j.mth, uri: j.uri, ord: j.ord, ...(j.fb ? { fb: 1 } : {}) }));
}
// 넘겨받을 일이 되는 주문 (매수·매도 · 시험 주문 빼고)
export const orderWork = fi => fi.filter(j => String(j.mth || 'POST').toUpperCase() === 'POST' && (j.ord?.s === 'bid' || j.ord?.s === 'ask') && !j.ord.x);

// ── 다스리는 쪽 (runner 안에서 하나)
// deps = { dir, markerDir, journalFile, flagFile, fbLog, mirror, app, now, log, alert, hasKeys(), cfg }
//  fbLog = Caddy 예비 기록 파일 (없으면 안 봄)
//  app = { ready() → bool, proto() → n, idle(), cmd(n,a), lease(a), freeze(), syncTake(a), syncAck(acked, need), syncImport(a), takeover(a), status() }
export class LeaseCtl {
  constructor(d) {
    this.d = d;
    this.cfg = { ...LEASE, ...(d.cfg || {}) };
    this.now = d.now || Date.now;
    this.log = d.log || (() => {});
    this.alertFn = d.alert || (() => {});
    this.mirror = d.mirror;
    this.app = d.app;
    this.lease = emptyLease(0);
    this.beatAt = 0; this.beat = null; this.sleepAt = 0; this.sleepBusy = false; this.sleepPending = false; this.sleepDrain = null; this.visibleAt = 0; this.phoneOrderAt = 0; this.lastHbAt = 0;
    this.bootAt = 0; this.drainAt = 0; this.denied = new Map(); this.lastAck = new Map(); this.pendingReq = null;
    this.appRev = null; this.lastPull = 0; this.lastImport = 0; this.takeFail = null; this.alertAt = new Map(); this.denyLogAt = 0;
    this.memJournal = []; this.notReadyAt = null; this.appGen = ''; this.readyEp = -1; this.recAt = 0;
    this.q = Promise.resolve(); this.qBusy = 0;
    this.grantFI = null; this.fbSeen = new Map(); this.fbKeys = null; this.stopping = false;
    // 🧰 v227 설치: 마지막으로 본 폰 (펜스 꺼짐에도 v227 폰은 1분마다 인사) · 서버 앱이 v226 처럼 매매하던 중인가 · 주인 없음 점검 시각
    this.lastPhone = null; this.legacyMe = false; this.orphanAt = 0; this.takeOpts = null;
    this.takeFailAt = 0; this.yieldAt = 0; // 🔁 v227 반복 검사 4: 마지막 넘겨받기 실패 시각 · 주인 없음에서 폰에게 양보하기 시작한 시각
  }

  fenceOn() { try { return existsSync(this.d.flagFile); } catch { return false; } }

  boot() {
    mkdirSync(this.d.dir, { recursive: true, mode: 0o700 });
    const { lease, recovered } = loadLeaseFile(this.d.dir, { journalFile: this.d.journalFile, markerDir: this.d.markerDir });
    if (recovered) this.log(`임대 파일을 못 읽어 ${recovered === 'bak' ? '.bak' : '기록'}으로 되살림 → 번호 ${lease.epoch} · 가진 쪽 없음`);
    const l = bootLease(lease);
    this.mergeFallback(); // 꺼져 있는 동안 Caddy 예비로 지난 주문 → 펜스 기록
    try { this.persist(l); } // 표시 파일도 다시 (지금 것 말고 다 지움)
    catch (e) { this.alertOnce('펜스 표시 파일을 못 정리해요: ' + (e?.code || e?.message), 'marker'); saveLeaseFile(this.d.dir, l); this.lease = l; try { writeMarkers(this.d.markerDir, l); } catch { /* 위에서 알림 */ } }
    const now = this.now();
    this.bootAt = now; this.beatAt = now; this.lastHbAt = now; // 켜진 뒤 60초는 넘겨받지 않음 (폰에게 시간)
    // 다시 켜짐: 가진 폰이 받아 넣은 적이 있으면(ready 파일의 번호가 같음) 그대로 봄 ('끔' 에서 잠든 주인 폰을 빼앗지 않게)
    //  🔁 v227 반복 검사 4: 받아 넣은 적이 없는 폰은 아님 → 죽거나 못 받아 넣으면 '끔' 에서도 다시 넘겨받음 (다시 켜기가 손절 공백을 영원히 만들지 않게)
    if (this.lease.holder === 'phone') { const r = this.readReady(); this.readyEp = r === this.lease.epoch ? r : -1; }
    this.offDirty = this.readOff();
    this.srvOff = this.readSrvOff();
    return this;
  }
  // 🔁 v227 반복 검사 11: 펜스가 꺼진 동안 주인 폰이 매매했는데 마지막 보유 기록을 서버가 받았는지 { epoch, dirty } (다시 켜도 남게 파일로)
  //  dirty 이면 그 번호의 폰에게서 넘겨받지 않음 (옛 거울로 넘겨받으면 폰이 산 코인을 아무도 모르고 · 폰이 돌아와 받을 때 그 보유를 지움)
  readOff() { try { const o = JSON.parse(readFileSync(path.join(this.d.dir, 'offsync.json'), 'utf8')); return Number.isInteger(o?.epoch) ? { epoch: o.epoch, dirty: o.dirty !== false } : null; } catch { return null; } }
  setOff(v) {
    const same = (this.offDirty?.epoch ?? null) === (v?.epoch ?? null) && !!this.offDirty?.dirty === !!v?.dirty;
    this.offDirty = v;
    if (same) return;
    const f = path.join(this.d.dir, 'offsync.json');
    try { if (v) { writeFileSync(f + '.tmp', JSON.stringify(v), { mode: 0o600 }); renameSync(f + '.tmp', f); } else rmSync(f, { force: true }); } catch (e) { this.log('offsync 파일을 못 씀: ' + (e?.code || e?.message || e)); }
  }
  // 🔁 v227 반복 검사 15: 펜스 꺼짐 · 폰이 임대 주인으로 남았는데 대표님이 서버 카드에서 서버 근무를 켬 (서버 앱이 혼자 매매) → 파일로 남김
  //  서버 앱 페이지가 다시 열리거나 서버 프로그램이 다시 켜져도 보기만(offHold)으로 돌아가지 않게 · pt-srv-stop·설치·pt-keys 가 '폰 주인'으로 보고 끄지 않게
  readSrvOff() { try { const o = JSON.parse(readFileSync(path.join(this.d.dir, 'srvoff.json'), 'utf8')); return Number.isInteger(o?.epoch) ? { epoch: o.epoch } : null; } catch { return null; } }
  setSrvOff(on) {
    const v = on ? { epoch: this.lease.epoch } : null;
    if ((this.srvOff?.epoch ?? null) === (v?.epoch ?? null)) return;
    this.srvOff = v;
    const f = path.join(this.d.dir, 'srvoff.json');
    try { if (v) { writeFileSync(f + '.tmp', JSON.stringify(v), { mode: 0o600 }); renameSync(f + '.tmp', f); } else rmSync(f, { force: true }); } catch (e) { this.log('srvoff 파일을 못 씀: ' + (e?.code || e?.message || e)); }
  }
  srvOffMine() { return !this.fenceOn() && !!this.srvOff && this.srvOff.epoch === this.lease.epoch; }
  offBlocks() { const o = this.offDirty, l = this.lease; return !!(o && o.dirty && l.holder === 'phone' && o.epoch === l.epoch); }
  // 주인 폰의 보유 기록이 거울과 같다고 폰이 알림 (sd false · 같은 번호·지문)
  stateSynced(b) { const st = this.mirror.info('state'); return b?.sd === false && !!st && !st.del && +b.sr === st.rev && typeof b.sh === 'string' && b.sh === st.h; }
  // 🔁 v227 반복 검사 11: 거울 세대가 같은데 폰이 이 거울에 없는 기록을 받았다고 함 = 서버를 예전 스냅샷으로 되살림 (번호가 같아도)
  forkOf(b) {
    if (typeof b?.mg !== 'string' || !b.mg || b.mg !== this.mirror.gen) return '';
    const head = this.mirror.head;
    if (Number.isSafeInteger(+b.rev) && +b.rev > head) return 'rev';
    const R = Math.floor(+b.sr);
    if (!(R > 0) || typeof b.sh !== 'string' || !b.sh) return '';
    if (R > head) return 'state';
    const st = this.mirror.info('state');
    if (!st) return '';
    if (R > st.rev) return 'state';
    const h = this.mirror.hashAt('state', R);
    return h !== undefined && h !== b.sh ? 'state' : '';
  }
  forkCheck(b) {
    const why = this.forkOf(b);
    if (!why) return false;
    try { this.mirror.regen(); } catch (e) { this.log('거울 세대를 못 바꿈: ' + (e?.code || e?.message || e)); return false; }
    this.log(`⚠️ 폰이 받은 기록(${why})이 서버 거울보다 앞서요 → 서버를 예전 스냅샷으로 되살린 듯 · 거울 세대를 바꿔 모두 다시 맞춤`);
    this.alertOnce('⚠️ 서버 기록이 폰보다 옛것이에요 (스냅샷 되살림?) · 기록을 다시 맞추고 매매 주인을 다시 정해요', 'restore');
    const l = this.lease;
    // 서버가 옛 기록으로 매매 중 → 내려놓고 다시 정함 (폰이 두 쪽 보유를 합쳐 받음)
    if (l.holder === 'server' && this.fenceOn()) { const e = Math.floor(+b.epoch); this.reclaim(Math.max(l.epoch, Number.isSafeInteger(e) ? e : 0) + 1, '거울 갈라짐'); }
    return true;
  }
  readReady() { try { const o = JSON.parse(readFileSync(path.join(this.d.dir, 'ready.json'), 'utf8')); return Number.isInteger(o?.epoch) ? o.epoch : -1; } catch { return -1; } }
  markReady(ep) {
    if (this.readyEp === ep) return;
    this.readyEp = ep;
    try { const f = path.join(this.d.dir, 'ready.json'); writeFileSync(f + '.tmp', JSON.stringify({ epoch: ep }), { mode: 0o600 }); renameSync(f + '.tmp', f); } catch (e) { this.log('ready 파일을 못 씀: ' + (e?.code || e?.message || e)); }
  }

  // 예전 표시 지움(fsync · 못 지우면 throw: 임대는 그대로) → 디스크에 → 새 표시 → 그다음에야 남에게 알림 (commitLease)
  persist(next) {
    try { commitLease(this.d.dir, this.d.markerDir, this.lease, next, this.log, this.d.hooks); } catch (e) {
      this.alertOnce('임대를 못 바꿈 (펜스 표시 파일·디스크): ' + (e?.code || e?.message), 'marker');
      throw e;
    }
    this.lease = next;
    return next;
  }

  // Caddy 예비 기록 → 펜스 기록 (바뀐 파일만 다시 읽음 · 같은 줄은 한 번만)
  fbFile() { return this.d.fbLog || this.d.fallbackLog || null; } // fallbackLog: 예전 이름
  mergeFallback() {
    const f = this.fbFile();
    if (!f) return 0;
    const dir = path.dirname(f), base = path.basename(f).replace(/\.log$/, '');
    let names;
    try { names = readdirSync(dir).filter(x => x.startsWith(base) && x.endsWith('.log')).sort(); } catch { return 0; }
    if (!this.fbKeys) { this.fbKeys = new Set(); for (const j of readJournal(this.d.journalFile)) if (typeof j.fb === 'string') this.fbKeys.add(j.fb); }
    let n = 0;
    for (const x of names) {
      const p = path.join(dir, x);
      let st; try { st = statSync(p); } catch { continue; }
      const sig = `${st.ino}:${st.size}:${st.mtimeMs}`;
      if (this.fbSeen.get(p) === sig) continue;
      let txt = '';
      try { txt = readFileSync(p, 'utf8'); } catch (e) { this.alertOnce('Caddy 예비 기록을 못 읽음: ' + (e.code || e.message)); continue; }
      for (const line of txt.split('\n')) {
        if (!line) continue;
        const j = fallbackEntry(line);
        if (!j || this.fbKeys.has(j.fb)) continue;
        // 디스크가 꽉 차도 잃지 않게 메모리에 (넘겨받을 때 함께 맞춤)
        try { journalAppend(this.d.journalFile, j, this.cfg.journalMax); } catch (e) { this.memJournal = [...this.memJournal, j].slice(-500); this.alertOnce('서버 디스크에 펜스 기록을 못 써요 (꽉 참?) · sudo pt-srv-status', 'journal'); }
        this.fbKeys.add(j.fb); n++;
        if (j.o === 'phone' && j.e === this.lease.epoch) this.phoneOrderAt = Math.max(this.phoneOrderAt, j.at);
      }
      this.fbSeen.set(p, sig);
    }
    if (n) this.log(`Caddy 예비로 지난 주문·취소 ${n}건을 펜스 기록에 합침`);
    return n;
  }

  // 앱 쪽 일은 한 번에 하나
  serial(fn) {
    const p = this.q.then(async () => { this.qBusy++; try { return await fn(); } finally { this.qBusy--; } });
    this.q = p.catch(() => {});
    return p;
  }

  me(dev) { return this.lease.holder === 'phone' && typeof dev === 'string' && dev === this.lease.dev; }
  summary() { const l = this.lease; return { holder: l.holder, epoch: l.epoch, phase: l.phase }; }
  // 🔁 v227 반복 검사 8: 설치·pt-keys 용 폰 소식 (잠들었다고 알린 폰 · 켜진 지 얼마 안 된 서버는 '모름'(null) → 지금 다시 켜면 손절이 빌 수 있다고 봄)
  phoneBeat() {
    const l = this.lease, now = this.now();
    if (l.holder !== 'phone') return { beatAgoS: null, sleepAgoS: null };
    const sleepAgoS = this.sleepAt ? Math.round((now - this.sleepAt) / 1e3) : null;
    const fresh = now - (this.bootAt || 0) < this.cfg.beatMs * 2;
    return { beatAgoS: sleepAgoS != null || fresh ? null : Math.round((now - this.beatAt) / 1e3), sleepAgoS };
  }
  base(dev) { const l = this.lease; return { ok: true, epoch: l.epoch, holder: l.holder, phase: l.phase, me: this.me(dev), policy: l.policy, scope: l.scope, polAt: +l.polAt || 0, lid: l.lid, ...(this.srvDown() ? { srvDown: true } : {}) }; } // 🔁 v227 반복 검사 5: 정책·바꾼 시각도 (폰이 더 나중에 바뀐 서버 정책을 따름)
  // 🔁 v227 반복 검사 4: 서버가 가졌지만 매매를 못 함 (넘겨받기 실패 · 서버 앱이 60초 넘게 답 없음) → 폰이 정책과 상관없이 바로 받게 (T3-fail · T3-dead)
  srvDown() {
    const l = this.lease;
    if (l.holder !== 'server') return false;
    return !!this.takeFail || (this.appDownSince != null && this.now() - this.appDownSince >= this.cfg.deadMs && !this.qBusy);
  }

  // ── /fence (동기 · 크롬을 기다리지 않음)
  fence(h) {
    try {
      const l = this.lease;
      const r = fenceCheck(l, h);
      const now = this.now();
      if (!r.ok) {
        if (now - this.denyLogAt >= this.cfg.denyLogMs) { this.denyLogAt = now; this.log(`펜스 막음: ${r.name} (${hv(h, 'x-pt-owner') || '?'} ${hv(h, 'x-pt-epoch') || '?'} · 지금 ${l.holder} ${l.epoch})`); }
        return { code: 409, json: denyBody(r.name, l) };
      }
      const ent = { at: now, e: r.e, o: r.o, d: r.o === 'phone' ? r.d.slice(0, 4) : r.d, mth: r.mth, uri: r.uri.replace(/([?&](uuid|identifier)=)[^&]*/g, '$1…').slice(0, 120), ord: r.ord };
      try { journalAppend(this.d.journalFile, ent, this.cfg.journalMax); }
      catch (e) {
        // 🔁 v227 검사: 디스크가 꽉 차도 손절(매도)·취소는 보냄 (메모리에 기록 · 알림) · 새 매수만 막음
        this.log('펜스 기록을 못 씀: ' + (e?.code || e?.message || e));
        this.alertOnce('서버 디스크에 펜스 기록을 못 써요 (꽉 참?) · 새 매수 막음 · sudo pt-srv-status', 'journal');
        if (r.mth === 'POST' && r.ord?.s !== 'ask') return { code: 409, json: denyBody('pt_fence_err', l) };
        this.memJournal = [...this.memJournal, ent].slice(-500);
      }
      if (r.o === 'phone') this.phoneOrderAt = now;
      return { code: 200, json: { ok: true } };
    } catch (e) {
      this.log('펜스 오류: ' + (e?.code || e?.message || e));
      return { code: 409, json: denyBody('pt_fence_err', this.lease) };
    }
  }

  // ── GET /lease
  getLease(dev) {
    const l = this.lease, now = this.now();
    // 🔁 v227 반복 검사 8: 서버가 바빠(일 줄 · 넘겨받는 중) 부탁만 받아 둔 폰에게도 '기다리는 중' (폰이 '서버가 계속'으로 그만두고 잠들었는데 서버가 그 폰에게 넘기는 일이 없게)
    const pend = !!dev && l.holder !== 'phone' && l.phase !== 'draining' && this.pendingReq?.dev === dev && now - this.pendingReq.at < this.cfg.reqFreshMs;
    const df = l.phase === 'draining' && l.drainFor ? (l.drainFor.who === 'phone' && l.drainFor.dev === dev ? 'me' : 'other') : pend ? 'me' : null;
    const den = this.denied.get(dev);
    return {
      ...this.base(dev), on: this.fenceOn(), drainFor: df, policy: l.policy, scope: l.scope, rev: this.mirror.head,
      srvReady: !!this.srvReady, beatAgoS: l.holder === 'phone' ? Math.round((now - this.beatAt) / 1e3) : null,
      denied: den && den > now ? Math.ceil((den - now) / 1e3) : 0, msg: this.msgFor(dev), ...this.tgOf(), ...this.keysOf(),
      // 받은 폰에게: 마지막 기록 뒤 펜스를 지난 주문 (앱이 주문 의도로 맞춤)
      ...this.fiFor(dev),
    };
  }
  // 🔁 v227 반복 검사 3: 서버에 텔레그램이 있나 (참/거짓만 · 값은 절대 안 넣음) → 폰이 정책과 상관없이 알림
  tgOf() { try { return typeof this.d.tg === 'function' ? { tg: !!this.d.tg() } : {}; } catch { return {}; } }
  // 🔁 v227 반복 검사 8: 서버에 빗썸 키가 있나 (참/거짓만 · 값은 절대 안 넣음) → '이어 매매' 폰이 화면을 끄기 전에 서버가 못 맡는다는 걸 알림
  keysOf() { try { return typeof this.d.hasKeys === 'function' ? { keys: !!this.d.hasKeys() } : {}; } catch { return {}; } }
  fiFor(dev) {
    if (!this.me(dev)) return {};
    let g = this.grantFI;
    // 🔁 v227 반복 검사 10: 부여한 뒤 받아 넣기 전에 runner 가 다시 켜짐 (메모리의 펜스 기록이 사라짐) → 다시 셈
    //  (받아 넣지 않은 주인은 기록을 못 보내므로 거울 state 시각이 그대로 · 같은 결과 · 옛 주인의 마지막 주문을 맞추지 못해 손절 없는 코인이 남지 않게)
    if (!(g && g.epoch === this.lease.epoch && g.dev === dev) && this.lease.holder === 'phone' && this.readyEp !== this.lease.epoch) {
      g = this.grantFI = { epoch: this.lease.epoch, dev, fenceIntents: this.journalIntents(this.lease.epoch) };
    }
    return g && g.epoch === this.lease.epoch && g.dev === dev ? { fenceIntents: g.fenceIntents } : {};
  }
  msgFor(dev) {
    const l = this.lease;
    if (!this.fenceOn()) return '';
    if (l.holder === 'server') return l.phase === 'draining' ? '☁️ 서버 주문이 끝나길 기다려요' : '☁️ 서버가 매매 중이에요';
    if (l.holder === 'phone') return this.me(dev) ? '📱 이 폰이 매매 중' : '📱 다른 폰이 매매 중이에요';
    return '아무도 매매 안 함';
  }

  // 🔁 v227 반복 검사 10: 같은 임대 이름(lid)인데 폰의 번호가 더 큼 = 서버를 예전 스냅샷으로 되살림 (Lightsail 크기 바꾸기 등)
  //  → 번호를 폰보다 크게 올리고 가진 쪽 없음 (폰이 옛 큰 번호에 갇혀 손절 매도까지 펜스에 막히는 일이 없게 · 그다음은 보통대로 받음)
  restoreBump(b) {
    const l = this.lease, e = Math.floor(+b?.epoch);
    if (typeof b?.lid !== 'string' || b.lid !== l.lid || !Number.isSafeInteger(e) || e <= l.epoch || e > l.epoch + 1e6 || !this.fenceOn()) return;
    if (!this.reclaim(e, `폰의 임대 번호(${e})가 서버(${l.epoch})보다 큼`)) return;
    this.alertOnce('서버 임대 번호가 폰보다 작아 (스냅샷 되살림?) 번호를 올렸어요 · 곧 다시 매매를 이어받아요', 'restore');
  }
  reclaim(e, why) {
    const l = this.lease;
    const next = { ...grantTo({ ...l, epoch: e }, 'none', '', this.now(), 'restore'), lid: l.lid };
    try { this.persist(next); } catch { return false; }
    this.readyEp = -1; this.grantFI = null; this.notReadyAt = null; this.sleepAt = 0; this.sleepPending = false; this.pendingReq = null; this.takeFail = null;
    this.log(`⚠️ ${why} → 서버를 예전 스냅샷으로 되살린 듯 · 번호 ${next.epoch} 로 올리고 다시 받게 함`);
    const L = this.lease;
    this.serial(() => this.app.lease({ on: this.fenceOn(), holder: L.holder, epoch: L.epoch, me: false, phase: L.phase })).catch(() => {});
    return true;
  }

  // ── POST /lease/hb
  hb(b) {
    if (!plain(b) || !PHONE_DEV.test(b.dev)) return { code: 400, json: { ok: false, msg: 'dev 틀림' } };
    this.forkCheck(b);
    this.restoreBump(b);
    const now = this.now(), l = this.lease;
    this.lastHbAt = now;
    // 🔁 v227 반복 검사 11: 펜스가 켜진 뒤 주인 폰이 '보유 기록이 거울과 같음'을 알림 → 펜스 꺼진 동안의 기록 걱정 끝
    if (this.me(b.dev) && this.fenceOn() && this.offBlocks() && this.stateSynced(b)) { this.setOff(null); this.log('📱 펜스 꺼진 동안의 보유 기록을 폰이 다 보냄 → 다시 넘겨받을 수 있음'); }
    // 펜스를 켜도 되는지 (설치) · 주인 없을 때 폰이 곧 받을지 (claim = 근무 켜짐 또는 보유·남은 주문)
    this.lastPhone = { at: now, proto: +b.proto || 0, policy: POLICIES.includes(b.policy) ? b.policy : '', claim: !!(b.run || b.work), work: !!b.work, visible: b.visible !== false };
    if (b.visible && this.sleepDrain?.dev === b.dev) this.sleepDrain = null;
    if (this.me(b.dev)) {
      this.beatAt = now;
      this.beat = { visible: !!b.visible, work: !!b.work, run: !!b.run, auto: !!b.auto, kill: !!b.kill, idle: !!b.idle, busy: !!b.busy, ready: b.ready !== false, mode: String(b.mode || '').slice(0, 8), proto: +b.proto || 0, at: now };
      if (b.visible || b.busy) { this.visibleAt = now; this.sleepAt = 0; this.sleepPending = false; }
      // 🔁 v227 반복 검사 15: 옛 번호로 '받아 넣음'이라고 하는 주인 (서버 프로그램이 꺼진 동안 옛 번호로 주인 그대로) → 아직 못 받아 넣음과 같음 (이 번호의 펜스 기록도 줌)
      const stale = Number.isFinite(+b.epoch) && +b.epoch > 0 && +b.epoch !== l.epoch;
      if (b.ready === false || stale) this.notReadyAt ??= now; else { this.notReadyAt = null; this.sleepPending = false; this.markReady(l.epoch); } // 🔁 v227 검사: 주인인데 아직 못 받아 넣음
      // 🔁 v227 반복 검사: 받자마자 화면이 꺼진 채 아직 못 받아 넣은 주인 → 잠든 것과 같음 (바로 다시 넘겨받음)
      if (!b.visible && !b.busy && b.ready === false && !this.sleepAt) { this.sleepAt = now; this.sleepBusy = false; this.sleepPending = true; }
    }
    // 정책·범위는 대표님 폰이 정함 (보기 모드 폰도) · 🔁 v227 검사: ⚙ 에서 더 나중에 바꾼 기기만 (polAt) → 기본값인 다른 기기가 10초마다 뒤집지 않게
    //  🔁 v227 반복 검사 6: 기기 시계를 믿지 않음 · 받은 정책의 시각은 서버 시각을 넘지 않게 적음 (시계가 빠른 기기가 정책을 붙잡지 않게 · 폰은 이 시각으로 맞춤)
    const pa = Number.isFinite(+b.polAt) ? +b.polAt : 0, now0 = this.now();
    const take = pa > Math.min(l.polAt || 0, now0);
    const pol = take && POLICIES.includes(b.policy) ? b.policy : l.policy, sc = take && SCOPES.includes(b.scope) ? b.scope : l.scope;
    const pAt = Math.min(pa, now0);
    if (take && (pol !== l.policy || sc !== l.scope || pAt !== (l.polAt || 0))) {
      this.persist({ ...this.lease, policy: pol, scope: sc, polAt: pAt }); if (pol !== l.policy || sc !== l.scope) this.log(`정책 ${pol} · 범위 ${sc}`);
      // 서버가 매매 중이면 범위를 바로 앱에 (손절·매도만 ⇄ 전부) · 저장 안 하는 엔진 표시
      if (sc !== l.scope && this.lease.holder === 'server' && this.lease.phase === 'held') this.serial(() => this.app.cmd('scope', sc)).catch(() => {});
    }
    const L = this.lease;
    const drain = this.me(b.dev) && L.phase === 'draining' && L.drainFor?.who === 'phone';
    // 🔁 v227 합치기: 받았지만 아직 받아 넣지 못한 주인 폰(ready false)에게는 펜스 기록도 (hb 가 GET /lease 보다 먼저 와도 잃지 않게 · 앱은 번호마다 한 번만 맞춤)
    const fi = this.me(b.dev) && (b.ready === false || (Number.isFinite(+b.epoch) && +b.epoch > 0 && +b.epoch !== L.epoch)) ? this.fiFor(b.dev) : {};
    return { code: 200, json: { ...this.base(b.dev), on: this.fenceOn(), drain, rev: this.mirror.head, policy: L.policy, scope: L.scope, ...this.tgOf(), ...this.keysOf(), ...fi } };
  }

  // ── POST /lease/sleep ('나 잠든다' · 가능하면 일찍 넘겨받기)
  //  🔁 v227 반복 검사: 넘겨받기를 부탁한 뒤 받아 넣기 전에 잠든 폰(pending)도 알림
  //   · 서버가 이 폰을 위해 새 매수를 멈추고 기다리는 중 → 멈춤을 풀고 서버가 계속 (얼리는 중이면 넘겨준 뒤 바로 다시 받음)
  //   · 이미 받았지만 아직 받아 넣지 못한 주인 → 주문을 한 번도 못 했으니 15초 안 기다리고 다시 받음
  sleep(b) {
    if (!plain(b) || !PHONE_DEV.test(b.dev)) return { code: 200, json: { ...this.base(b?.dev), counted: false } };
    const now = this.now(), l = this.lease;
    // 🔁 v227 반복 검사 11: 펜스 꺼짐 · 주인 폰이 마지막 기록을 보내고 잠듦 → 거울이 그 폰 보유와 같으면 펜스를 다시 켤 때 이 기록으로 넘겨받아도 됨
    if (!this.fenceOn()) {
      if (this.me(b.dev) && b.off && this.stateSynced(b)) this.setOff({ epoch: l.epoch, dirty: false });
      return { code: 200, json: { ...this.base(b.dev), counted: false } };
    }
    // 🔁 v227 반복 검사 8: 서버가 바빠 받아 두기만 한 부탁을 한 폰이 잠듦 → 부탁을 버림 (잠든 폰에게 넘겨 손절이 비지 않게)
    if (b.pending && this.pendingReq?.dev === b.dev) { this.pendingReq = null; if (!(l.drainFor?.who === 'phone' && l.drainFor.dev === b.dev) && !this.me(b.dev)) return { code: 200, json: { ...this.base(b.dev), counted: true } }; }
    if (b.pending && l.holder === 'server' && l.drainFor?.who === 'phone' && l.drainFor.dev === b.dev) {
      this.sleepDrain = { dev: b.dev, at: now }; // 이미 얼리는 중이면 넘겨준 뒤 바로 다시 받게
      if (l.phase === 'draining') this.undrainSlept(b.dev).catch(() => {});
      return { code: 200, json: { ...this.base(b.dev), counted: true } };
    }
    // 🔁 v227 반복 검사 3: 다른 폰(A)에게 넘겨받기를 부탁한 폰(B)이 받기 전에 잠듦 → 넘겨주기 부탁을 거둠 (A 가 계속 매매 · 잠든 B 에게 넘겨 손절이 비지 않게)
    if (b.pending && l.holder === 'phone' && l.phase === 'draining' && l.drainFor?.who === 'phone' && l.drainFor.dev === b.dev) {
      this.persist({ ...l, phase: 'held', drainFor: null });
      this.log('📱 넘겨받으려던 폰이 잠듦 → 지금 폰이 계속 매매');
      return { code: 200, json: { ...this.base(b.dev), counted: true } };
    }
    if (!this.me(b.dev)) return { code: 200, json: { ...this.base(b.dev), counted: false } };
    const notYet = b.pending || this.notReadyAt != null;
    if (b.epoch !== l.epoch && !notYet) return { code: 200, json: { ...this.base(b.dev), counted: false } };
    if (notYet && !b.busy) { this.sleepAt = now; this.sleepBusy = false; this.sleepPending = true; return { code: 200, json: { ...this.base(b.dev), counted: true } }; }
    if (b.busy || !b.idle) { this.sleepAt = 0; this.sleepBusy = true; return { code: 200, json: { ...this.base(b.dev), counted: false } }; }
    this.sleepAt = now; this.sleepBusy = false; this.sleepPending = false;
    return { code: 200, json: { ...this.base(b.dev), counted: true } };
  }
  // 넘겨받기를 부탁한 폰이 잠듦 → 서버가 계속 (다시 부탁은 막지 않음: 깨면 바로 다시)
  async undrainSlept(D) {
    await this.serial(async () => {
      const l = this.lease;
      if (!(l.holder === 'server' && l.phase === 'draining' && l.drainFor?.dev === D)) return;
      this.persist({ ...l, phase: 'held', drainFor: null });
      this.log('📱 넘겨받으려던 폰이 잠듦 → 서버가 계속 매매');
      try { await this.app.lease({ on: true, holder: 'server', epoch: this.lease.epoch, me: true, phase: 'held' }); } catch { /* 그대로 */ }
      try { await this.app.cmd('undrain'); } catch { /* 그대로 */ }
    });
  }

  // ── POST /lease/request
  async request(b) {
    if (!plain(b) || !PHONE_DEV.test(b.dev)) return { code: 400, json: { ok: false, msg: 'dev 틀림' } };
    if (!this.fenceOn()) return { code: 200, json: { ...this.base(b.dev), on: false, state: 'off', msg: '펜스 꺼짐' } };
    this.forkCheck(b);
    this.restoreBump(b);
    const D = b.dev, now = this.now(), l = this.lease;
    this.lastHbAt = now;
    if (this.sleepDrain?.dev === D) this.sleepDrain = null; // 다시 부탁함 = 깨어 있음
    if (this.stopping) return { code: 200, json: { ...this.base(D), state: 'denied', retryS: 30, msg: '☁️ 서버를 끄거나 다시 켜는 중이에요 · 잠시 뒤 다시' } };
    // 🔁 v227 반복 검사 3: 보기만이어도 아무도 안 가졌는데 서버가 못 맡으면(키 없음 · 앱 안 켜짐) 폰에게 (손절을 아무도 안 보지 않게)
    //  🔁 v227 반복 검사 4: 서버가 가졌지만 매매를 못 하면(srvDown) 보기만이어도 아래 T3-fail · T3-dead 로 폰에게
    if (l.policy === 'view' && !this.srvDown() && !(l.holder === 'none' && (await this.cantTake()))) return { code: 200, json: { ...this.base(D), state: 'view', msg: '☁️ 서버 보기 모드예요' } };
    if (this.me(D)) return { code: 200, json: { ...this.base(D), state: 'granted', ...this.fiFor(D) } };
    // 🔁 v227 검사: 받는 임대(T1 · T4-dead · T3-fail · T3-dead · T3)는 모두 펜스 기록을 함께 줌 (그 뒤에 지난 주문을 빗썸 목록으로 맞춤)
    if (l.holder === 'none') {
      this.grantPhone(D, 'T1');
      return { code: 200, json: { ...this.base(D), state: 'granted', ...this.fiFor(D) } };
    }
    if (l.holder === 'phone') { // T4: 다른 폰
      if (l.phase === 'frozen') return { code: 200, json: { ...this.base(D), state: 'draining', msg: '📱 다른 폰이 넘겨주는 중' } };
      // 🔁 v227 반복 검사 11: 펜스 꺼진 동안 매매한 주인 폰의 보유 기록을 아직 못 받음 → 옛 거울로 넘기지 않음 (그 폰 보유가 사라지지 않게)
      if (now - this.beatAt > this.cfg.deadMs && this.offBlocks()) { this.alertOnce(OFF_MSG, 'offsync'); return { code: 200, json: { ...this.base(D), state: 'denied', retryS: 60, msg: '📱 펜스가 꺼진 동안 다른 폰이 매매한 기록이 서버에 없어요 · 그 폰에서 앱을 열어 주세요' } }; }
      if (now - this.beatAt > this.cfg.deadMs) { this.grantPhone(D, 'T4-dead'); return { code: 200, json: { ...this.base(D), state: 'granted', ...this.fiFor(D) } }; }
      if (!(l.phase === 'draining' && l.drainFor?.dev === D)) { this.persist({ ...l, phase: 'draining', drainFor: { who: 'phone', dev: D } }); this.drainAt = now; this.log('📱 다른 폰이 달라고 함 → 지금 폰에 넘겨주기 부탁'); }
      return { code: 200, json: { ...this.base(D), state: 'draining', msg: '📱 다른 폰이 매매 중이에요 · 넘겨받는 중' } };
    }
    // holder server (T3)
    // 서버 앱이 60초 넘게 죽어 있거나(옛 앱 포함) 넘겨받기가 계속 실패 → 서버는 주문을 못 하므로 폰에게 바로 (펜스 기록을 함께 줌)
    //  🔁 v227 검사: 넘겨받기가 실패한 채(takeFail)면 서버는 매매를 안 하므로 기다리지 않고 바로 폰에게
    const downFor = this.appDownSince != null ? now - this.appDownSince : 0;
    if (this.takeFail || (downFor >= this.cfg.deadMs && !this.qBusy)) {
      const why = this.takeFail ? 'T3-fail' : 'T3-dead';
      this.takeFail = null; this.pendingReq = null;
      this.grantPhone(D, why);
      this.alertOnce(why === 'T3-fail' ? '서버가 넘겨받지 못해 폰에게 바로 넘겼어요' : '서버 앱이 답이 없어 폰에게 넘겼어요', 'grant');
      return { code: 200, json: { ...this.base(D), state: 'granted', ...this.fiFor(D) } };
    }
    const den = this.denied.get(D);
    if (den && den > now) return { code: 200, json: { ...this.base(D), state: 'denied', retryS: Math.ceil((den - now) / 1e3), msg: '☁️ 서버가 계속 매매해요 · 잠시 뒤 다시' } };
    if (l.phase === 'draining' || l.phase === 'frozen') {
      if (l.drainFor?.dev !== D) this.persist({ ...this.lease, drainFor: { who: 'phone', dev: D } }); // 마지막으로 달라는 폰에게
      return { code: 200, json: { ...this.base(D), state: 'draining', waitS: Math.round((now - this.drainAt) / 1e3), msg: '☁️ 서버 주문이 끝나길 기다려요' } };
    }
    if (l.phase === 'taking' || this.qBusy) { this.pendingReq = { dev: D, at: now }; return { code: 200, json: { ...this.base(D), state: 'draining', waitS: 0, msg: '☁️ 서버에서 넘겨받는 중' } }; }
    const ok = await this.startDrain(D);
    //  🔁 v227 반복 검사 7: 서버 앱이 준비 안 됨(다시 켜는 중) → 죽은 시각을 세고 10초 뒤 다시 (60초 막지 않음 · 60초 넘게 못 켜지면 T3-dead)
    if (!ok && !(await this.appReady())) { this.appDownSince ??= now; return { code: 200, json: { ...this.base(D), state: 'denied', retryS: 10, msg: '☁️ 서버 앱을 다시 켜는 중이에요 · 잠시 뒤 다시' } }; }
    if (!ok) { this.denied.set(D, now + this.cfg.retryDeniedMs); return { code: 200, json: { ...this.base(D), state: 'denied', retryS: Math.round(this.cfg.retryDeniedMs / 1e3), msg: '☁️ 서버가 계속 매매해요 · 잠시 뒤 다시' } }; }
    return { code: 200, json: { ...this.base(D), state: 'draining', waitS: 0, msg: '☁️ 서버 주문이 끝나길 기다려요' } };
  }

  // 폰에게 (번호 +1) · 마지막 기록 뒤 펜스를 지난 주문을 같이 줌 (T1 · T3 · T3-dead · T3-fail · T4 · T4-dead 모두)
  grantPhone(D, why) {
    this.persist(grantTo(this.lease, 'phone', D, this.now(), why));
    this.grantFI = { epoch: this.lease.epoch, dev: D, fenceIntents: this.journalIntents(this.lease.epoch) };
    this.beatAt = this.now(); this.sleepAt = 0; this.sleepPending = false; this.sleepDrain = null; this.visibleAt = this.now(); this.pendingReq = null; this.denied.delete(D); this.takeFail = null; this.notReadyAt = null;
    this.log(`📱 폰이 매매 (번호 ${this.lease.epoch} · ${why})`);
    const L = this.lease;
    this.serial(() => this.app.lease({ on: true, holder: L.holder, epoch: L.epoch, me: false, phase: L.phase })).catch(() => {});
  }

  // T3 시작: 서버 앱은 새 매수만 막음 (손절·매도는 계속) · 펜스는 매수를 막음
  async startDrain(D) {
    if (!(await this.appReady())) return false;
    this.persist({ ...this.lease, phase: 'draining', drainFor: { who: 'phone', dev: D } });
    this.drainAt = this.now(); this.pendingReq = null;
    this.log('📱 폰이 돌아옴 → 서버 새 매수 멈추고 주문이 끝나길 기다림');
    try { await this.serial(() => this.app.cmd('drain')); } catch { /* 다음 점검에서 */ }
    // 🔁 v227 검사: 큰 기록은 얼리기 전에 (손절은 계속 보는 동안) 보냄 → 얼린 동안엔 보유·일지 같은 작은 기록만
    this.serial(() => this.takeFromApp(true)).catch(e => this.log('넘기기 전 기록 보내기 실패 (얼릴 때 다시): ' + (e?.message || e)));
    return true;
  }

  // ── POST /lease/release
  async release(b) {
    const bad = () => !plain(b) || !this.me(b.dev) || b.epoch !== this.lease.epoch;
    if (bad()) return { code: 409, json: { error: 'stale', ...this.base(b?.dev) } };
    if (this.lease.phase === 'frozen') return { code: 409, json: { error: 'stale', ...this.base(b.dev) } };
    // 🔁 v227 반복 검사 3: 다른 폰에게 넘겨주려고 놓는데(coop 'phone') 그사이 부탁이 거둬짐 (받을 폰이 잠듦) → 놓지 않음 (계속 매매)
    if (b.coop === 'phone' && !(this.lease.phase === 'draining' && this.lease.drainFor?.who === 'phone' && this.lease.drainFor.dev !== b.dev)) return { code: 200, json: { ...this.base(b.dev), released: false, msg: '📱 넘겨받을 폰이 없어 이 폰이 계속 매매해요' } };
    // 🔁 v227 반복 검사 3: 보기만으로 놓는데 서버가 지금 못 맡으면(키 없음 · 앱 안 켜짐) 놓지 않음 (아무도 손절을 안 보지 않게)
    if (this.lease.policy === 'view' && !(this.lease.phase === 'draining' && this.lease.drainFor?.who === 'phone')) {
      const why = await this.cantTake();
      if (bad()) return { code: 409, json: { error: 'stale', ...this.base(b?.dev) } };
      if (why) return { code: 200, json: { ...this.base(b.dev), released: false, keep: true, msg: why } };
    }
    const acked = this.lastAck.get(b.dev) || 0;
    if (!(+b.rev >= acked)) return { code: 200, json: { ...this.base(b.dev), released: false, msg: '마지막 동기화를 먼저 받아 주세요', rev: acked } };
    const l = this.lease;
    if (l.phase === 'draining' && l.drainFor?.who === 'phone' && l.drainFor.dev !== b.dev) this.grantPhone(l.drainFor.dev, 'T4');
    else { this.persist(grantTo(l, 'none', '', this.now(), 'T5')); this.log(`📱 폰이 매매를 놓음 (번호 ${this.lease.epoch})`); }
    return { code: 200, json: { ...this.base(b.dev), released: true } };
  }

  // ── POST /sync/push (가진 쪽만 · 지금 번호만)
  push(h, body) {
    const b = plain(body) ? body : {};
    const o = hv(h, 'x-pt-owner') ?? b.owner, e = hv(h, 'x-pt-epoch') ?? b.epoch, d = hv(h, 'x-pt-dev') ?? b.dev;
    const l = this.lease;
    const okWriter = o === 'phone' && +e === l.epoch && String(e) !== '' && l.holder === 'phone' && d === l.dev && (l.phase === 'held' || l.phase === 'draining');
    if (!okWriter) return { code: 409, json: { error: 'stale', epoch: l.epoch, holder: l.holder } };
    if (Array.isArray(b.items) && b.items.some(it => !plain(it) || it.e !== l.epoch)) return { code: 409, json: { error: 'stale', epoch: l.epoch, holder: l.holder, msg: 'e 가 지금 번호가 아님' } };
    const r = this.mirror.push(b, { owner: 'phone', epoch: l.epoch, dev: d });
    if (!r.ok) return { code: r.code || 400, json: { ok: false, msg: r.msg } };
    if (r.done) {
      this.lastAck.set(d, r.rev);
      // 🔁 v227 반복 검사 11: 펜스 꺼짐 중에 보낸 기록 → 뒤에 또 매매할 수 있음 (잠들 때 '다 보냄'을 알려야 믿음) · 펜스 켜짐 중 기록은 보통대로
      if (!this.fenceOn() && Object.keys(r.acked || {}).length) this.setOff({ epoch: l.epoch, dirty: true });
      else if (this.fenceOn() && this.offBlocks() && r.acked && 'state' in r.acked) { this.setOff(null); this.log('📱 펜스 꺼진 동안의 보유 기록을 폰이 보냄 → 다시 넘겨받을 수 있음'); }
    }
    return { code: 200, json: { ok: true, done: r.done, acked: r.acked, rev: r.rev, need: r.need, smax: r.smax || 0, epoch: l.epoch, holder: l.holder, gen: this.mirror.gen || '', ...(Number.isFinite(r.from) ? { from: r.from } : {}), ...(r.hs ? { hs: r.hs } : {}) } };
  }

  // ── GET /sync/pull
  pull(q) {
    const since = Math.max(0, Math.floor(+q.since || 0));
    const max = Math.min(4 << 20, Math.max(16 << 10, Math.floor(+q.max || 0) || (512 << 10)));
    const full = String(q.full || '').split(',').filter(Boolean).slice(0, 100);
    const keys = String(q.keys || '').split(',').filter(Boolean).slice(0, 50);
    const r = this.mirror.pull({ since, max, full, ...(keys.length ? { keys } : {}) });
    return { code: 200, json: { ok: true, ...r, epoch: this.lease.epoch, holder: this.lease.holder, gen: this.mirror.gen || '' } };
  }

  // ── 앱 쪽
  async appReady() {
    try { if (!(await this.app.ready())) return false; return (await this.app.proto()) >= 1; } catch { return false; }
  }
  // 🔁 v227 반복 검사 3: 서버가 지금 넘겨받을 수 없는 까닭 ('' = 맡을 수 있음) · 보기만에서 폰이 놓기 전에 봄
  async cantTake() {
    if (!this.srvReady || !(await this.appReady())) return '☁️ 서버 앱이 준비 안 돼 폰이 계속 매매해요';
    // 🔁 v227 반복 검사 4: 방금(10분 안) 넘겨받기에 실패했으면 다시 넘겨도 또 실패 → 폰이 계속 (놓고 받기를 되풀이하지 않게)
    if (this.takeFailAt && this.now() - this.takeFailAt < this.cfg.takeFailHoldMs) return '☁️ 서버가 넘겨받지 못해 폰이 계속 매매해요';
    if (this.d.hasKeys?.()) return '';
    let mode = this.mirror.getJSON('settings')?.mode || ''; // orphanCheck 처럼: 거울 → 서버 앱 순
    if (!mode && typeof this.app.status === 'function') { try { mode = (await this.app.status())?.mode || ''; } catch { mode = ''; } }
    return mode === 'live' ? '☁️ 서버에 빗썸 키가 없어 폰이 계속 매매해요 (sudo pt-keys)' : '';
  }
  async srvGuard() {
    // 넘겨받아도 할 일이 있나: 근무 뜻(run) · 보유 · 주문 의도
    const run = this.mirror.getJSON('run'), st = this.mirror.getJSON('state'), set = this.mirror.getJSON('settings');
    const live = (set?.mode || '') === 'live';
    if (live && !this.d.hasKeys?.()) return { ok: false, why: '서버에 빗썸 키가 없어요' };
    // 마지막 기록 뒤 펜스를 지난 주문 (기록에 아직 없는 보유일 수 있음 → 손절을 지켜야 함)
    const fj = orderWork(this.journalIntents(this.lease.epoch + 1));
    let todo = !!run?.run || (Array.isArray(st?.positions) && st.positions.length > 0) || (Array.isArray(st?.orderIntents) && st.orderIntents.length > 0) || fj.length > 0;
    // 🔁 v227 검사: 거울이 비어 있어도(설치 직후 · v226 서버 보기) 서버 앱 자신이 보유·근무 중이면 할 일
    if (!todo && typeof this.app.status === 'function') { try { const a = await this.app.status(); todo = !!(a && (a.running || (Array.isArray(a.positions) && a.positions.length))); } catch { /* 모름 */ } }
    return todo ? { ok: true } : { ok: false, why: 'idle' };
  }
  //  🔁 v227 검사: 종류마다 따로 셈 (다른 알림에 묻히지 않게) · 넘겨받기 실패(보유 감시 멈춤)는 5분마다
  alertOnce(text, kind = 'misc') {
    const now = this.now(), gap = kind === 'take' ? this.cfg.takeAlertMs : this.cfg.alertMs;
    if (now - (this.alertAt.get(kind) || -Infinity) < gap) return;
    this.alertAt.set(kind, now);
    this.log('알림: ' + text);
    try { this.alertFn(text); } catch { /* 그대로 */ }
  }

  // 거울 → 앱 (보기만 하는 동안 · 넘겨받기 전)
  async importToApp(all = false) {
    const gen = this.mirror.gen || '';
    if (this.appRev == null || gen !== this.appGen) { // 🔁 v227 검사: 거울이 새로 시작했으면 앱도 처음부터
      const r = await this.app.syncImport({ items: [], ...(gen ? { gen } : {}) });
      this.appGen = gen;
      this.appRev = typeof r === 'number' ? r : +r?.rev || 0;
    }
    let need = [];
    for (let n = 0; n < (all ? 50 : 20); n++) {
      if (this.appRev >= this.mirror.head && !need.length) return true;
      const p = this.mirror.pull({ since: this.appRev, max: 1 << 20, full: need, partBytes: 1 << 20 });
      need = [];
      // 1MB 씩 나눠 넣음 · upto 는 마지막에만
      const groups = []; let g = [], bytes = 0;
      for (const it of p.items) { const b = (it.raw?.length || 0) + 200 + (it.ops ? JSON.stringify(it.ops).length : 0); if (g.length && bytes + b > (1 << 20)) { groups.push(g); g = []; bytes = 0; } g.push(it); bytes += b; }
      groups.push(g);
      let rev = this.appRev;
      for (let j = 0; j < groups.length; j++) {
        const last = j === groups.length - 1;
        const r = await this.app.syncImport(last ? { items: groups[j], upto: p.upto } : { items: groups[j] });
        if (typeof r === 'number') rev = r; else if (r) { if (Number.isFinite(+r.rev)) rev = +r.rev; if (Array.isArray(r.need)) need.push(...r.need); }
      }
      if (rev <= this.appRev && !need.length && !p.more) { this.appRev = Math.max(this.appRev, rev); return this.appRev >= this.mirror.head; }
      this.appRev = Math.max(this.appRev, rev);
      if (!p.more && !need.length && this.appRev >= this.mirror.head) return true;
    }
    return this.appRev >= this.mirror.head;
  }

  // 앱 → 거울 (서버가 가진 동안)
  async takeFromApp(all = false, only = null) {
    const E = this.lease.epoch;
    let needN = 0;
    for (let n = 0; n < (all ? 200 : 10); n++) {
      const t = await this.app.syncTake({ max: 1 << 20, all, ...(only ? { only } : {}) });
      const items = Array.isArray(t?.items) ? t.items : [];
      if (!items.length) return true;
      if (this.lease.holder !== 'server' || this.lease.epoch !== E) return false;
      const r = this.mirror.push({ items }, { owner: 'server', epoch: E });
      if (!r.ok) throw new Error(r.msg || '거울에 못 씀');
      await this.app.syncAck(r.acked, r.need);
      if (r.need?.length && !all) return true; // 다음 번에 full
      if (r.need?.length && ++needN >= 3) { // 같은 키가 계속 안 맞음: 대표님 쪽 기록(보유·일지·데스크 …)이면 실패 · 나머지는 넘어감
        this.log('거울에 안 맞는 키: ' + r.need.join(','));
        return !r.need.some(k => AUTH_KEYS.includes(k));
      }
      if (!t.more && !r.need?.length) return true;
    }
    return !all;
  }

  // ── 서버가 넘겨받기 (T2 · T2b · T6 · T7)
  //  번호 +1 · 표시 파일 → 앱에 거울 넣기 → lease(me) → takeover → held
  //  expect = { holder, epoch }: 그사이 임대가 바뀌었으면 (폰이 먼저 받음) 하지 않음 · run·scope 는 거울 대신 (T8)
  async takeover(why, { bump = true, expect = null, run, scope } = {}) {
    return this.serial(async () => {
      if (bump) {
        if (!(await this.appReady())) { this.alertOnce('서버가 넘겨받지 못했어요 (앱이 준비 안 됨)', 'take'); return false; }
        if (expect && (this.lease.holder !== expect.holder || this.lease.epoch !== expect.epoch || this.lease.phase !== 'held')) { this.log(`☁️ 넘겨받기 그만 (${why}) · 그사이 ${this.lease.holder} 가 받음`); return false; }
        // 🔁 v227 반복 검사 12: 펜스가 꺼진 동안 폰이 매매한 기록을 아직 못 받음 → 어느 길(T2 · T6 · T7 …)로도 옛 거울로 넘겨받지 않음 (폰이 산 코인을 잃지 않게)
        if (this.offBlocks()) { this.alertOnce(OFF_MSG, 'offsync'); this.log(`☁️ 넘겨받기 그만 (${why}) · 펜스 꺼진 동안의 폰 기록을 아직 못 받음`); return false; }
        this.takeOpts = run !== undefined || scope ? { run, scope } : null;
        const prevPhone = this.lease.holder === 'phone';
        this.persist({ ...grantTo(this.lease, 'server', SRV_DEV, this.now(), why), phase: 'taking' });
        this.log(`☁️ 서버가 넘겨받음 (번호 ${this.lease.epoch} · ${why}${prevPhone ? ' · 폰은 이제 막힘' : ''})`);
      }
      return this.finishTake(why);
    });
  }
  async finishTake(why) {
    const L = this.lease;
    try {
      if (!(await this.appReady())) throw new Error('앱이 준비 안 됨');
      if (!this.takeOpts?.noImport && !(await this.importToApp(true))) throw new Error('거울을 다 못 넣음');
      await this.app.lease({ on: true, holder: 'server', epoch: L.epoch, me: true, phase: 'taking' });
      // Caddy 예비 기록이 있으면 잠깐 기다렸다 합침 (표시를 거두기 직전에 예비로 지난 주문까지)
      if (this.fbFile() && existsSync(path.dirname(this.fbFile()))) await new Promise(r => setTimeout(r, this.cfg.fbSettleMs));
      const fenceIntents = this.journalIntents(L.epoch);
      const o = this.takeOpts || {};
      // 🔁 v227 검사: '끔' 정책에서 넘겨받으면 손절·매도만 · T8 은 정한 범위·근무 뜻으로
      const scope = o.scope || (L.policy === 'off' ? 'exit' : L.scope), run = this.mirror.getJSON('run') ?? o.run ?? null;
      const r = await this.app.takeover({ epoch: L.epoch, scope, run, fenceIntents, why });
      if (r && r.ok === false) throw new Error(r.msg || '앱이 거절');
      if (this.lease.epoch !== L.epoch || this.lease.holder !== 'server') return false;
      this.persist({ ...this.lease, phase: 'held' });
      this.takeFail = null; this.takeFailAt = 0; this.lastPull = this.now();
      this.log(`☁️ 서버 매매 시작 (번호 ${L.epoch} · 범위 ${scope}${fenceIntents.length ? ` · 펜스 기록 ${fenceIntents.length}건 맞춰 봄` : ''})`);
      return true;
    } catch (e) {
      if (this.lease.epoch !== L.epoch || this.lease.holder !== 'server') return false; // 그사이 폰에게 넘어감
      // 🔁 v227 검사: 단계는 held 로 (폰이 부탁하면 바로 받게 · 표시 파일은 그대로) · 10초마다 다시
      this.takeFail = { at: this.now(), since: this.takeFail?.since ?? this.now(), why }; this.takeFailAt = this.now();
      if (this.lease.phase !== 'held') { try { this.persist({ ...this.lease, phase: 'held' }); } catch { /* 그대로 */ } }
      this.alertOnce('서버가 넘겨받지 못했어요 (보유 감시가 멈췄을 수 있어요): ' + String(e?.message || e).slice(0, 80), 'take');
      return false;
    }
  }

  // 펜스 기록 → 앱에 줄 주문 (새 번호보다 작은 번호 · 거울의 state 를 받은 때 - 60초 뒤)
  //  🔁 v227 검사: 디스크에 못 쓴 기록(메모리) · runner 가 꺼졌을 때 Caddy 예비 확인이 통과시킨 주문(로그)도 함께 (시각 순)
  journalIntents(epoch) {
    try { this.mergeFallback(); } catch (e) { this.log('예비 기록 합치기 실패: ' + (e?.code || e?.message || e)); }
    const sAt = this.mirror.info('state')?.at || 0;
    const all = [...readJournal(this.d.journalFile), ...this.memJournal].sort((a, b) => (+a.at || 0) - (+b.at || 0));
    return fenceIntentsFrom(all, { epoch, since: sAt ? sAt - 60e3 : 0 });
  }

  // T7: 서버 페이지를 (다시) 열 때 · 서버가 가진 쪽이면 번호를 올려 예전 페이지를 막고 다시 넘겨받음
  async pageOpened() {
    this.appRev = null;
    const p = await this.app.proto().catch(() => 0);
    if (!(p >= 1)) { this.srvReady = false; return 'old'; }
    this.srvReady = true;
    if (!this.fenceOn()) { // v226 처럼 (폰이 가진 쪽이었으면 서버는 보기만)
      this.legacyMe = this.lease.holder !== 'phone' || this.srvOffMine(); // 🔁 v227 반복 검사 15: 펜스 꺼짐에서 서버 근무를 켰으면 다시 열어도 그대로 매매
      await this.serial(() => this.app.lease({ on: false, holder: this.lease.holder, epoch: this.lease.epoch, me: this.legacyMe, phase: 'held' }));
      return 'off';
    }
    const legacy = this.legacyMe; this.legacyMe = false;
    if (this.lease.holder === 'server') { // T8 로 받은 임대 + 폰만 매매(off) 정책이면 다시 켜져도 손절·매도만
      const g = this.lease.grants?.at(-1);
      // 🔁 v227 반복 검사 11: 그사이(앱 확인을 기다리는 동안) 폰이 받았으면 빼앗지 않음
      await this.takeover('T7', { expect: { holder: 'server', epoch: this.lease.epoch }, ...(this.lease.policy === 'off' && /^T8/.test(g?.why || '') ? { scope: 'exit' } : {}) }); return 'take';
    }
    // 🔁 v227 반복 검사 16: 펜스 꺼짐에서 서버 앱이 매매(서버 근무 켬)하다 펜스를 다시 켬 → 서버 앱 보유를 거울에 넣고 서버가 넘겨받음
    //  (그냥 폰에게 두면 서버 앱은 보기만 · 폰은 그 코인을 모름 → 아무도 손절을 안 봄) · 폰은 평소처럼 부탁해 받아 감 (그 코인까지)
    let resumeWait = false;
    if (this.srvResume && this.srvResume === this.lease.epoch && this.lease.holder === 'phone') {
      const r = await this.srvOffTake();
      if (r === true) { this.srvResume = 0; return 'take'; }
      resumeWait = r === 'wait'; if (!resumeWait) this.srvResume = 0;
    } else this.srvResume = 0;
    // 🧰 T8: 아무도 안 가졌는데 서버 앱에 보유·주문(또는 v226 처럼 하던 근무)이 있으면 서버가 받음 → 손절 주인이 비지 않게
    if (this.lease.holder === 'none' && (await this.orphanCheck(legacy ? 'T8-upgrade' : 'T8-open', { legacy }))) return 'take';
    await this.serial(async () => {
      const L = this.lease;
      await this.app.lease({ on: true, holder: L.holder, epoch: L.epoch, me: false, phase: L.phase });
      if (resumeWait) return; // 🔁 v227 반복 검사 16: 서버 앱 기록(혼자 산 코인)을 거울로 덮지 않음 (넘겨받을 때까지)
      try { await this.importToApp(true); } catch (e) { this.log('앱에 거울 넣기 실패: ' + (e?.message || e)); }
    });
    return 'hold';
  }

  // 🔁 v227 반복 검사 16: 펜스 꺼짐에서 서버 앱이 혼자 매매하다 펜스를 켬 → 서버 앱의 보유·주문이 있으면 서버가 받음
  //  번호 +1 · 서버 앱을 새 번호의 주인(taking · 주문 못 함)으로 → 서버 앱 기록을 거울에 (새 번호라 폰이 보낸 옛 기록보다 앞섬) → 넘겨받기
  //  거울(폰)에만 있는 보유가 있으면(두 곳 다 삼) 덮어쓰지 않고 알림 · 펜스 꺼진 동안의 폰 기록을 아직 못 받았어도 알림
  async srvOffTake() {
    const E = this.lease.epoch;
    let st = null;
    try { if (await this.appReady() && typeof this.app.status === 'function') st = await this.app.status(); } catch { st = null; }
    const n = a => (Array.isArray(a) ? a.length : +a || 0);
    if (!st || !(n(st.positions) > 0 || n(st.intents) > 0)) return false;
    const BOTH = '⚠️ 펜스를 켰는데 서버 앱이 혼자 산 코인이 있어요 · 서버가 넘겨받지 못해 그 코인은 지금 아무도 손절을 안 봐요 → 서버 카드·빗썸에서 직접 확인·매도해 주세요';
    const ms = this.mirror.info('state') ? this.mirror.getJSON('state') : null;
    const appM = new Set((Array.isArray(st.positions) ? st.positions : []).map(p => p?.m));
    const phoneOnly = (Array.isArray(ms?.positions) ? ms.positions : []).filter(p => p && !appM.has(p.market));
    if (phoneOnly.length) { this.alertOnce(BOTH + ` (폰 기록에만 있는 보유 ${phoneOnly.length}개가 있어 덮어쓰지 않음)`, 'srvoff'); return false; }
    // 펜스 꺼진 동안의 폰 기록을 아직 못 받음 → 폰이 보낼 때까지 기다림 (그동안 거울을 서버 앱에 넣지 않음 · 1분 넘으면 알림)
    if (this.offBlocks()) { this.srvResumeAt ||= this.now(); if (this.now() - this.srvResumeAt >= 60e3) this.alertOnce(BOTH + ' (펜스 꺼진 동안의 폰 기록을 아직 못 받음 · 폰에서 앱을 열어 두세요)', 'srvoff'); return 'wait'; }
    const mode = this.mirror.getJSON('settings')?.mode || st.mode || '';
    if (mode === 'live' && this.d.hasKeys && !this.d.hasKeys()) { this.alertOnce(BOTH + ' (서버에 빗썸 키가 없음 · sudo pt-keys)', 'srvoff'); return false; }
    return this.serial(async () => {
      if (this.lease.holder !== 'phone' || this.lease.epoch !== E || this.lease.phase !== 'held' || !this.fenceOn()) return false;
      this.takeOpts = { noImport: true }; // 거울을 서버 앱 위에 덮지 않음 (서버 앱 기록이 맞음 · 서버 앱이 거울에 넣음 · 실패해 다시 할 때도)
      this.persist({ ...grantTo(this.lease, 'server', SRV_DEV, this.now(), 'T7-srvoff'), phase: 'taking' });
      this.log(`☁️ 펜스 켜짐 · 서버 앱이 혼자 매매하던 보유 ${n(st.positions)}개 → 서버가 넘겨받음 (번호 ${this.lease.epoch} · 폰은 이제 막힘 · 폰이 부탁하면 이 기록으로 넘겨줌)`);
      try {
        await this.app.lease({ on: true, holder: 'server', epoch: this.lease.epoch, me: true, phase: 'taking' });
        if (!(await this.takeFromApp(true))) throw new Error('서버 앱 기록을 거울에 다 못 넣음');
      } catch (e) { this.alertOnce('⚠️ 펜스를 켠 뒤 서버 앱 기록을 거울에 못 넣었어요 (서버 앱은 자기 기록으로 손절·매도) · 폰이 넘겨받으면 그 코인을 모를 수 있어요: ' + String(e?.message || e).slice(0, 80), 'srvoff'); }
      return this.finishTake('T7-srvoff');
    });
  }

  // 🧰 T8: 펜스 켜짐 · 주인 없음 · 할 일 있음 → 서버가 받음 (손절을 아무도 안 보는 때가 없게)
  //  · 살아 있는 폰(10초 소식)이 근무 켜짐·보유로 곧 받을 거면 (off·handoff) 기다림 · view 는 서버가 매매
  //  · 할 일: 거울의 보유·주문(+ off 가 아니면 근무) · 서버 앱의 보유·주문 (+ v226 처럼 매매하던 중이면 근무)
  //  · 실전인데 서버에 키가 없으면 받지 않고 알림
  async orphanCheck(why = 'T8', { legacy = false } = {}) {
    const l = this.lease, now = this.now();
    this.orphanAt = now;
    if (!this.fenceOn() || l.holder !== 'none' || l.phase !== 'held') return false;
    const pol = l.policy, P = this.lastPhone;
    // 폰이 곧 받음 (T1): 근무 중이거나 보유가 있는 v227 폰을 최근에 봄 · 보기(view)가 아니면 폰에게 양보
    //  🔁 v227 합치기: 업그레이드(legacy)에도 · 펜스가 꺼져 있던 동안 폰은 1분마다만 인사하므로 phoneSeenMs (2분 반) 안에 봤으면
    //  폰이 안 받으면 15초마다 다시 봄 → 폰 소식이 끊기면 서버가 받음 (손절이 오래 비지 않게)
    const ppol = P?.policy || pol;
    //  🔁 v227 반복 검사 4: 보이는 폰에게만 (숨은 폰은 넘겨받기를 부탁하지 않음) · 양보는 yieldMaxMs(60초)까지만 → 그래도 아무도 안 받으면 서버가 받음 (끔: 손절·매도만)
    const wants = pol !== 'view' && ppol !== 'view' && P && P.claim && P.proto >= 1 && (legacy || P.visible !== false) && now - P.at <= (legacy ? this.cfg.phoneSeenMs : this.cfg.deadMs);
    if (!wants || this.yieldEp !== l.epoch) { this.yieldEp = l.epoch; this.yieldAt = 0; } // 계속 양보한 시간만 셈 (이 번호 · 주인 없음)
    if (wants && !this.yieldAt) this.yieldAt = now;
    if (wants && now - this.yieldAt < (legacy ? this.cfg.phoneSeenMs : this.cfg.yieldMaxMs)) {
      if (legacy) this.log(`☁️ 업그레이드: 매매 중인 v227 폰을 봤어요 (${Math.round((now - P.at) / 1e3)}초 전) → 폰이 받게 기다림`);
      return false;
    }
    let st = null;
    try { if (await this.appReady() && typeof this.app.status === 'function') st = await this.app.status(); } catch { st = null; }
    const n = a => (Array.isArray(a) ? a.length : +a || 0);
    const ms = this.mirror.info('state') ? this.mirror.getJSON('state') : null, mrun = this.mirror.getJSON('run');
    const appWork = !!st && (n(st.positions) > 0 || n(st.intents) > 0 || (legacy && !!st.running));
    const mirWork = !!ms && (n(ms.positions) > 0 || n(ms.orderIntents) > 0 || (pol !== 'off' && !!mrun?.run));
    // 거울에 기록이 있으면 거울이 맞음 (서버 앱 것은 늦게 들어온 사본) · v226 처럼 매매하던 서버 앱이면 그 보유도
    if (!(ms ? mirWork || (legacy && appWork) : appWork)) {
      // 🔁 v227 반복 검사 5: 폰은 보유·남은 주문이 있다고 했는데 거울·서버 앱에 기록이 없음 → 조용히 넘기지 않고 알림
      if (!ms && P?.work) this.alertOnce('📱 폰에 보유가 있는데 서버에 기록이 없어 아무도 손절을 못 봐요 → 폰에서 앱을 열어 두세요', 'nodata');
      return false;
    }
    const mode = this.mirror.getJSON('settings')?.mode || st?.mode || '';
    if (mode === 'live' && !this.d.hasKeys?.()) { this.alertOnce('아무도 매매 안 하는데 보유가 있어요 · 서버에 빗썸 키가 없어 못 맡아요 (sudo pt-keys)'); return false; }
    const run = mrun ?? (st ? { run: !!st.running, auto: !!st.auto, kill: !!st.paused } : null);
    const scope = pol === 'off' ? 'exit' : l.scope; // 폰만 매매(off)면 서버는 손절·매도만
    this.log(`☁️ 아무도 매매 안 하는데 할 일이 있어요 → 서버가 받음 (${why} · 범위 ${scope})`);
    return this.takeover(why, { expect: { holder: 'none', epoch: l.epoch }, run, scope });
  }

  // T6: 폰에서 서버 근무 켜기 · 오토 켜기 · 새 매수 풀기
  //  → { ok } 또는 { ok:false, msg }
  async startCmd(cmd) {
    if (!this.fenceOn()) return { ok: true, legacy: true };
    const l = this.lease, now = this.now();
    // 🧰 실전인데 서버에 빗썸 키가 없으면 임대를 옮기지 않음 (옮기면 아무도 주문 못 함)
    if (!this.d.hasKeys?.() && this.d.hasKeys) {
      let mode = this.mirror.getJSON('settings')?.mode || '';
      if (!mode && typeof this.app.status === 'function') { try { mode = (await this.app.status())?.mode || ''; } catch { mode = ''; } }
      if (mode === 'live') return { ok: false, msg: '서버에 빗썸 키가 없어요 (sudo pt-keys)' };
    }
    if (l.holder === 'server') {
      if (l.phase === 'draining' || l.phase === 'frozen') return { ok: false, msg: '📱 폰으로 넘겨주는 중이에요' };
      if (this.takeFail) { const ok = await this.serial(() => this.finishTake('T6-retry')); return ok ? { ok: true } : { ok: false, msg: '☁️ 서버가 아직 못 넘겨받았어요' }; }
      return { ok: true };
    }
    if (l.holder === 'phone' && now - this.beatAt <= this.cfg.deadMs) return { ok: false, msg: '📱 폰이 실전 매매 중이에요 · 폰 근무를 먼저 끄세요' };
    // 🔁 v227 반복 검사 12: 다른 기기에서 ☁️ 시작을 눌러도 펜스 꺼진 동안의 폰 기록이 없으면 넘겨받지 않음
    if (this.offBlocks()) { this.alertOnce(OFF_MSG, 'offsync'); return { ok: false, msg: OFF_DENY }; }
    // 🔁 v227 최종: 실전인데 서버에 빗썸 키가 없으면 넘겨받지 않음 (서버는 주문을 못 하고 폰만 막힘)
    if ((this.mirror.getJSON('settings')?.mode || '') === 'live' && !this.d.hasKeys?.()) return { ok: false, msg: '서버에 빗썸 키가 없어요 (sudo pt-keys)' };
    const ok = await this.takeover('T6-' + cmd);
    return ok ? { ok: true } : { ok: false, msg: '☁️ 서버가 넘겨받지 못했어요' };
  }

  // ── 1초마다 (runner 가 끝난 뒤 다음을 예약)
  async tick() {
    // 🔁 v227 반복 검사 5: runner 자신이 멈췄다 깨어남 (SIGSTOP · 스왑 · 느린 디스크) → 그동안 못 받은 폰 소식을 폰 탓으로 보지 않음 (멈춘 시간만큼 미룸 · boot 처럼)
    const t0 = this.now(), gap = this.lastTickAt ? t0 - this.lastTickAt : 0;
    if (gap > this.cfg.stallMs) {
      this.log(`⚠ runner 가 ${Math.round(gap / 1e3)}초 멈췄다 깨어남 → 폰 소식 시간을 그만큼 미룸`);
      if (this.beatAt) this.beatAt = Math.min(t0, this.beatAt + gap);
      if (this.lastHbAt) this.lastHbAt = Math.min(t0, this.lastHbAt + gap);
    }
    try { return await this.tickInner(); } finally { this.lastTickAt = this.now(); }
  }
  // 🔁 v227 반복 검사 6: runner 가 크롬을 다시 여느라(busy) 점검을 건너뜀 · 프로그램은 살아 hb 를 받고 있음 → 멈춤으로 보지 않음 (폰 소식 시간을 미루지 않게)
  //  🔁 v227 반복 검사 7: 크롬을 다시 여는 중(down)이면 서버 앱은 죽은 것 → 죽은 시각을 셈 (오래 걸려도 60초 뒤 보이는 폰이 T3-dead 로 받게 · 손절이 오래 비지 않게)
  skipTick({ down = false } = {}) {
    this.lastTickAt = this.now();
    if (down && this.lease.holder === 'server' && this.fenceOn()) this.appDownSince ??= this.now();
  }
  async tickInner() {
    const on = this.fenceOn();
    // 🔁 v227 반복 검사 11: 펜스가 꺼짐 · 폰이 임대 주인 → 그 폰이 v226 처럼 매매할 수 있음 → 잠들 때 '다 보냄'을 알릴 때까지 거울을 믿지 않음
    if (this.offLast === true && !on) this.setOff(null);
    // 🔁 v227 반복 검사 15: 펜스를 다시 켬 → 임대대로
    //  🔁 v227 반복 검사 16: 펜스 꺼짐에서 서버 근무를 켜 서버 앱이 매매하던 중이었으면 기억 → pageOpened 가 서버 앱 기록으로 넘겨받음 (그 보유의 손절이 비지 않게)
    if (on && this.srvOff) { if (this.srvOff.epoch === this.lease.epoch && this.lease.holder === 'phone') this.srvResume = this.lease.epoch; this.setSrvOff(false); }
    this.offLast = on;
    if (!on && this.lease.holder === 'phone' && this.offDirty?.epoch !== this.lease.epoch) this.setOff({ epoch: this.lease.epoch, dirty: true });
    // 펜스를 켜거나 끔 → 앱에 다시 알림 (처음 점검인데 v226 처럼 매매하던 서버 앱이 펜스 켜짐을 만나도)
    if ((this.lastOn !== undefined ? on !== this.lastOn : on && this.legacyMe) && this.srvReady && !this.stopping) {
      this.lastOn = on;
      this.log(`펜스 ${on ? '켜짐' : '꺼짐'} → 앱에 다시 알림`);
      await this.pageOpened();
      return;
    }
    this.lastOn = on;
    if (!on || this.stopping) return;
    try { this.mergeFallback(); } catch (e) { this.log('예비 기록 합치기 실패: ' + (e?.code || e?.message || e)); }
    const now = this.now(), l = this.lease;
    if (this.qBusy) return;
    // 넘겨받기 실패 → 10초마다 다시
    if (l.holder !== 'server') this.appDownSince = null;
    if (this.takeFail && l.holder === 'server') {
      if (now - this.takeFail.at >= this.cfg.takeRetryMs) await this.serial(() => this.finishTake(this.takeFail.why + '-retry'));
      return;
    }
    if (l.phase === 'draining') return this.tickDrain(now);
    if (l.phase !== 'held') return;
    // 🔁 v227 반복 검사 16: 펜스를 켰는데 서버 앱이 혼자 산 코인이 있음 · 폰 기록을 기다리는 중 → 5초마다 다시 (그동안 거울 → 서버 앱 넣기 안 함)
    let resumeWait = false;
    if (this.srvResume) {
      if (this.srvResume !== l.epoch || l.holder !== 'phone') { this.srvResume = 0; this.srvResumeAt = 0; }
      else {
        resumeWait = true;
        if (this.srvReady && now - (this.srvResumeTry || 0) >= 5e3) {
          this.srvResumeTry = now;
          const r = await this.srvOffTake();
          if (r === true) { this.srvResume = 0; this.srvResumeAt = 0; return; }
          if (r !== 'wait') { this.srvResume = 0; this.srvResumeAt = 0; resumeWait = false; }
        }
      }
    }
    if (l.holder === 'none' && this.srvReady && now - this.orphanAt >= this.cfg.orphanMs && now - (this.bootAt || 0) >= 5e3) { if (await this.orphanCheck('T8')) return; }
    const due = takeoverDue({ lease: l, now, beatAt: this.beatAt, sleepAt: this.sleepAt, sleepBusy: this.sleepBusy, sleepPending: this.sleepPending, visibleAt: this.visibleAt, phoneOrderAt: this.phoneOrderAt, lastHbAt: this.lastHbAt, bootAt: this.bootAt, notReadyAt: this.notReadyAt, readySeen: this.readyEp === l.epoch, fenceOn: true }, this.cfg);
    if (due && this.offBlocks()) { if (now - (this.guardAt || 0) >= 5e3) { this.guardAt = now; this.alertOnce(OFF_MSG, 'offsync'); } }
    else if (due && now - (this.guardAt || 0) >= 5e3) {
      this.guardAt = now;
      const g = (await this.appReady()) ? await this.srvGuard() : { ok: false, why: '앱이 준비 안 됨' };
      if (g.ok) { await this.takeover('T2-' + due); return; }
      if (g.why !== 'idle') this.alertOnce('서버가 넘겨받지 못했어요 (' + g.why + ')', 'take');
      // 🔁 v227 반복 검사 5: 주인 폰은 보유·근무가 있다고 했는데 서버 거울에 보유 기록이 아직 없음 (첫 기록을 다 못 보내고 잠듦) → 빈 손으로 넘겨받지 않고 알림
      //  (빈 기록으로 넘겨받으면 보유를 아무도 모르고 폰만 막힘 · '보기만'·'끔'이면 폰이 다시 받지도 않음)
      else if (l.holder === 'phone' && (this.beat?.work || this.beat?.run) && !this.mirror.info('state')) this.alertOnce('📱 폰이 보유 기록을 서버에 다 보내기 전에 멈췄어요 · 서버가 손절을 못 봐요 → 폰에서 앱을 열어 두세요', 'nodata');
    }
    if (l.holder === 'server') {
      if (this.pendingReq && now - this.pendingReq.at < this.cfg.reqFreshMs) {
        const D = this.pendingReq.dev;
        if (!(await this.startDrain(D))) { this.pendingReq = null; this.denied.set(D, now + this.cfg.retryDeniedMs); }
        return;
      }
      // 🔁 v227 반복 검사 2: 서버가 가진 쪽인데 서버 앱이 주인이 아니라고 앎 (예: 예전 앱이 예비 409 로 스스로 놓음) → 다시 알림 · 알림
      if (now - this.recAt >= this.cfg.reconMs && !this.takeFail && typeof this.app.status === 'function' && (await this.appReady())) {
        this.recAt = now;
        let a = null; try { a = (await this.app.status())?.lease; } catch { a = null; }
        if (a && typeof a === 'object' && (a.me === false || a.canOrder === false)) {
          const E = l.epoch;
          await this.serial(async () => {
            if (this.lease.holder !== 'server' || this.lease.epoch !== E || this.lease.phase !== 'held' || this.takeFail) return;
            this.log(`⚠ 서버 앱이 매매를 놓고 있어 다시 알림 (번호 ${E})`);
            try { await this.app.lease({ on: true, holder: 'server', epoch: E, me: true, phase: 'held' }); } catch { /* 다음에 */ }
            this.alertOnce('서버 앱이 매매를 잠깐 놓아 다시 켰어요 (보유 감시 다시 시작)', 'recon');
          });
          return;
        }
      }
      if (now - this.lastPull >= this.cfg.srvPullMs) {
        this.lastPull = now;
        const up = await this.appReady();
        if (up) this.appDownSince = null; else this.appDownSince ??= now;
        if (up) await this.serial(() => this.takeFromApp(false)).catch(e => this.log('앱 → 거울 실패: ' + (e?.message || e)));
      }
    } else if (!resumeWait && now - this.lastImport >= this.cfg.appImportMs) {
      this.lastImport = now;
      if (await this.appReady()) await this.serial(() => this.importToApp(false)).catch(e => this.log('거울 → 앱 실패: ' + (e?.message || e)));
    }
  }

  async tickDrain(now) {
    const l = this.lease;
    if (l.holder === 'phone') { // T4: 지금 폰이 답이 없으면 바로 새 폰에게 · 너무 오래 안 넘겨주면 그대로
      // 🔁 v227 반복 검사 12: 지금 폰이 펜스 꺼진 동안 매매한 기록을 다 안 보내고 멈춤 → 새 폰에게 옛 거울을 주지 않음 (그대로 · 알림)
      if (now - this.beatAt > this.cfg.deadMs && l.drainFor?.who === 'phone' && this.offBlocks()) {
        const B = l.drainFor?.dev;
        this.persist({ ...l, phase: 'held', drainFor: null });
        if (B) this.denied.set(B, now + this.cfg.retryDeniedMs);
        this.alertOnce(OFF_MSG, 'offsync');
      } else if (now - this.beatAt > this.cfg.deadMs && l.drainFor?.who === 'phone') this.grantPhone(l.drainFor.dev, 'T4-dead', { intents: true });
      else if (now - this.drainAt > this.cfg.drainMaxMs) {
        const B = l.drainFor?.dev;
        this.persist({ ...l, phase: 'held', drainFor: null });
        if (B) this.denied.set(B, now + this.cfg.retryDeniedMs);
        this.log('📱 지금 폰이 넘겨주지 않아 그대로');
      }
      return;
    }
    if (l.holder !== 'server') return;
    if (now - (this.drainPollAt || 0) < this.cfg.drainPollMs) return;
    this.drainPollAt = now;
    // 🔁 v227 반복 검사 6: 넘겨주는 중에 서버 앱(크롬)이 죽거나 멈춤 → 아무도 손절을 안 봄 · 20초 넘게 답이 없으면 기다리는 폰에게 바로 (펜스 기록을 함께 줌 · 빗썸 주문 목록으로 맞춤)
    const up = await this.appReady();
    if (up) this.appDownSince = null; else this.appDownSince ??= now;
    if (!up && this.lease.phase === 'draining' && this.lease.drainFor?.who === 'phone' && now - this.appDownSince >= this.cfg.drainDeadMs) {
      const D = this.lease.drainFor.dev;
      await this.serial(async () => {
        if (this.lease.holder !== 'server' || this.lease.phase !== 'draining' || this.lease.drainFor?.dev !== D) return;
        this.grantPhone(D, 'T3-dead');
        this.alertOnce('서버 앱이 넘겨주는 중에 답이 없어 폰에게 바로 넘겼어요', 'grant');
      });
      return;
    }
    if (now - this.drainAt > this.cfg.drainMaxMs) return this.undrain('drain-timeout');
    await this.serial(async () => {
      if (this.lease.phase !== 'draining') return;
      let idle = false;
      try { idle = await this.app.idle(); } catch { idle = false; }
      if (!idle) return;
      await this.freezeAndGrant();
    });
  }

  async undrain(why) {
    const D = this.lease.drainFor?.dev;
    await this.serial(async () => {
      this.persist({ ...this.lease, phase: 'held', drainFor: null });
      if (D) this.denied.set(D, this.now() + this.cfg.retryDeniedMs);
      this.log(`☁️ 주문이 안 끝나 서버가 계속 매매 (${why})`);
      try { await this.app.lease({ on: true, holder: 'server', epoch: this.lease.epoch, me: true, phase: 'held' }); } catch { /* 그대로 */ }
      try { await this.app.cmd('undrain'); } catch { /* 그대로 */ }
    });
  }

  // serial 안에서만: 얼리기 → 표시 파일 지움 → 마지막 기록 → 폰에게 (번호 +1)
  async freezeAndGrant() {
    const D = this.lease.drainFor?.dev;
    if (!D) return;
    let idle = false;
    try { idle = await this.app.freeze(); } catch { idle = false; }
    if (!idle) { // 그사이 주문이 생김 → 다시 매매 (매도만)
      try { await this.app.lease({ on: true, holder: 'server', epoch: this.lease.epoch, me: true, phase: 'draining' }); } catch { /* 그대로 */ }
      return;
    }
    this.persist({ ...this.lease, phase: 'frozen' }); // 표시 파일도 지움 → 아무도 주문 못 함
    let ok = false;
    try { ok = await this.takeFromApp(true, FREEZE_KEYS); } catch (e) { this.log('마지막 기록 실패: ' + (e?.message || e)); ok = false; } // 🔁 v227 검사: 얼린 동안엔 작은 기록만 (손절을 아무도 안 보는 시간을 짧게)
    if (!ok) { // 실패: 서버가 그대로 가짐
      this.persist({ ...this.lease, phase: 'held', drainFor: null });
      this.denied.set(D, this.now() + this.cfg.retryDeniedMs);
      this.alertOnce('폰으로 넘겨주지 못했어요 (마지막 기록 실패) · 서버가 계속 매매');
      try { await this.app.lease({ on: true, holder: 'server', epoch: this.lease.epoch, me: true, phase: 'held' }); await this.app.cmd('undrain'); } catch { /* 그대로 */ }
      return;
    }
    this.persist(grantTo(this.lease, 'phone', D, this.now(), 'T3'));
    this.grantFI = { epoch: this.lease.epoch, dev: D, fenceIntents: this.journalIntents(this.lease.epoch) };
    this.beatAt = this.now(); this.sleepAt = 0; this.sleepPending = false; this.visibleAt = this.now(); this.denied.delete(D); this.notReadyAt = null;
    // 🔁 v227 반복 검사: 얼리는 동안 폰이 잠들었다고 알림 → 받아 넣지 못할 테니 바로 다시 받게
    if (this.sleepDrain?.dev === D && this.now() - this.sleepDrain.at < this.cfg.deadMs) { this.sleepAt = this.now(); this.sleepPending = true; this.visibleAt = this.sleepAt - 1; }
    this.sleepDrain = null;
    this.log(`📱 폰으로 넘겨줌 (번호 ${this.lease.epoch})`);
    const L = this.lease;
    try { await this.app.lease({ on: true, holder: L.holder, epoch: L.epoch, me: false, phase: L.phase }); } catch { /* 앱은 이미 얼어 있음 */ }
    this.appRev = this.mirror.head; // 방금 앱 것을 다 받았음
  }

  // 끌 때 (SIGTERM · systemctl stop/restart): 넘겨주기·넘겨받기 멈춤
  //  서버가 가진 쪽이면: 새 매수 막고 주문이 끝나길 기다림 → 마지막 기록을 거울에 (폰이 나중에 받을 것)
  //  임대는 서버가 그대로 가짐 → 다시 켜지면 바로 T7 로 손절 감시 · ⚠ 꺼져 있는 동안은 아무도 손절 못 함
  async shutdown({ waitMs = this.cfg.stopWaitMs } = {}) {
    this.stopping = true;
    const L = this.lease;
    if (!this.fenceOn() || L.holder !== 'server') return { holds: false };
    this.log(`⚠ 서버가 매매를 가진 채 꺼짐 (번호 ${L.epoch}) · 다시 켜질 때까지 손절이 안 나가요`);
    return this.serial(async () => {
      let idle = false, pushed = false;
      try { await this.app.cmd('drain'); } catch { /* 앱이 없음 */ }
      const t0 = Date.now();
      for (;;) {
        try { idle = !!(await this.app.idle()); } catch { break; }
        if (idle || Date.now() - t0 >= waitMs) break;
        await new Promise(r => setTimeout(r, 250));
      }
      if (this.lease.holder === 'server' && this.lease.epoch === L.epoch) {
        try { pushed = await this.takeFromApp(true); } catch (e) { this.log('끌 때 마지막 기록 실패: ' + (e?.message || e)); }
      }
      this.log(`끌 준비: 주문 ${idle ? '끝남' : '안 끝남'} · 마지막 기록 ${pushed ? '거울에 씀' : '못 씀'}`);
      return { holds: true, idle, pushed };
    });
  }
}
