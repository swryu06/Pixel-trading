// 🔧 v228 r5회차 (서버): 서버가 주인인데 근무(엔진)를 못 켰을 때 아무도 손절을 안 보던 것
//  ① 켜기 확정 뒤 start 실패 → onStartFail → 감시가 다시 (startRetry) · 성공하면 onStarted
//  ② 끄기 중간에 꺼졌다 켜짐 → afterOpen 이 근무를 못 켜도 늘 resumeOff (끝까지 팔거나 멈춤 → phase idle) · 이어서 기다리는 동안 rs 표시 · 다시 열기 허용
//  ③ 새 페이지가 안 켜지거나 근무를 못 켬 + 서버 보유 → 2분 뒤 eb (폰 🆘) · 앱 없음 다시 열기는 보유가 있으면 3분을 넘지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ModeCtl } from '../../server/mode.mjs';
import { ebExtra, beatOf, decideWatch, startRetry, START, EB, WATCH } from '../../server/lib.mjs';
import { Hub } from '../../server/stream.mjs';
import { fnv2 } from '../../server/synccore.mjs';
import { sosState } from '../../app/js/sos.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const RSRC = readFileSync(path.join(ROOT, 'server/runner.mjs'), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i, j); };

async function commitWith(start) {
  const d = mkdtempSync(path.join(tmpdir(), 'r5sf-'));
  const calls = { fail: 0, ok: 0 };
  const app = { proto: async () => 2, park: async () => ({ ok: true }), idle: async () => true, offPos: async () => ({ ok: true, positions: [], intents: 0, markets: [] }), // 🔧 z1: 켜기 전 서버도 0 개 확인
    adopt: async ({ items }) => ({ ok: true, h: Object.fromEntries(items.map(x => [x.k, fnv2(x.raw)])) }),
    mode: async () => ({ ok: true, on: true }), start };
  const mirror = { dir: path.join(d, 'mir'), store() {}, getJSON() { return null; } };
  const ctl = new ModeCtl({ dir: path.join(d, 'lib'), flagFile: path.join(d, 'fence', 'mode-on'), mirror, app, instanceId: () => 'i-1',
    onStartFail: () => calls.fail++, onStarted: () => calls.ok++ }).boot();
  const sid = '0123456789abcdef', raw = JSON.stringify({ positions: [] }); // 🔧 ON=0개: 켜는 폰은 보유 0
  assert.equal((await ctl.prep({ dir: 'on', sid, dev: 'p1' })).ok, true);
  assert.equal((await ctl.put({ sid, k: 'state', i: 0, n: 1, h: fnv2(raw), enc: 'gz', b: gzipSync(raw).toString('base64url') })).ok, true);
  const r = await ctl.commitOn({ sid, manifest: { state: fnv2(raw) }, stateH: fnv2(raw) });
  return { r, calls, ctl };
}

test('🔧 r5 ① 켜기 확정 뒤 start 가 실패하면 onStartFail (runner 가 다시 켬) · 성공이면 onStarted', async () => {
  const bad = await commitWith(async () => { throw new Error('앱 응답 없음'); });
  assert.equal(bad.r.ok, true); assert.ok(bad.r.warn);
  assert.equal(bad.ctl.shouldTrade(), true);
  assert.deepEqual(bad.calls, { fail: 1, ok: 0 });
  const bad2 = await commitWith(async () => ({ ok: false, msg: OFFMSG }));
  assert.deepEqual(bad2.calls, { fail: 1, ok: 0 });
  const good = await commitWith(async () => ({ ok: true }));
  assert.equal(good.r.warn, undefined);
  assert.deepEqual(good.calls, { fail: 0, ok: 1 });
});
const OFFMSG = '☁️ 서버 모드가 꺼져 있어요';

test('🔧 r5 ① runner: onStartFail·onStarted 연결 · 감시가 근무를 다시 켬 (startRetry · 4번 넘으면 페이지 다시)', () => {
  const ctlInit = between(RSRC, 'const ctl = new ModeCtl({', '\n});');
  assert.match(ctlInit, /onStartFail: \(\) => \{ markPend\(true\)/);
  assert.match(ctlInit, /onStarted: \(\) => clearPend\(\)/);
  const w = between(RSRC, 'async function watch()', 'function loopWatch()');
  assert.match(w, /else if \(st && pend\) await retryStart\(st\)/);
  const rs = between(RSRC, 'async function retryStart(st)', 'function loopWatch()');
  assert.match(rs, /startRetry\(/);
  assert.match(rs, /exclusive\(\(\) => afterOpen\(\)\)/);
  assert.match(rs, /drainAndOpen\('근무 못 켬', true\)/);
  assert.match(rs, /st\.running && st\.modeOn !== false && !ctl\.resumeFlatten\) \{ clearPend\(\)/); // 엔진이 돌면 (대표님 원격 시작 등) 그만
  // 페이지를 열 때 pend · 근무를 켜면 지움 · 꺼짐이면 지움
  assert.match(between(RSRC, 'async function openPage(why)', 'try {'), /markPend\(true\)/);
  const ao = between(RSRC, 'async function afterOpen()', '\n}\n');
  assert.match(ao, /else \{ clearPend\(\); if \(fix\)/);
  assert.match(ao, /\} else \{\n\s+clearPend\(\);/);
  // proto 는 한 번 늦어도 3번까지
  assert.match(ao, /for \(let t = 0; t < 3 && proto !== 2; t\+\+\)/);
});

test('🔧 r5 ① startRetry: 30초 → 1분 → 2분 → 최대 5분 · 4번 실패 뒤엔 페이지를 다시 엶', () => {
  const now = 1e12;
  assert.deepEqual(startRetry({ pend: 0, tries: 0, now }), { go: false });
  assert.equal(startRetry({ pend: now - 1, tries: 0, lastTry: 0, now }).go, true);
  assert.equal(startRetry({ pend: now - 1, tries: 1, lastTry: now - 20e3, now }).go, false);
  assert.equal(startRetry({ pend: now - 1, tries: 1, lastTry: now - START.firstMs, now }).go, true);
  assert.equal(startRetry({ pend: now - 1, tries: 2, lastTry: now - 50e3, now }).go, false);
  assert.equal(startRetry({ pend: now - 1, tries: 2, lastTry: now - 60e3, now }).go, true);
  assert.equal(startRetry({ pend: now - 1, tries: 9, lastTry: now - 299e3, now }).go, false);
  const r = startRetry({ pend: now - 1, tries: 9, lastTry: now - 300e3, now });
  assert.equal(r.go, true); assert.equal(r.reopen, true);
  assert.equal(startRetry({ pend: now - 1, tries: 3, lastTry: now - 300e3, now }).reopen, false);
});

function bootFlatten() {
  const d = mkdtempSync(path.join(tmpdir(), 'r5rs-'));
  mkdirSync(path.join(d, 'lib')); mkdirSync(path.join(d, 'fence'));
  writeFileSync(path.join(d, 'fence', 'mode-on'), '{}');
  writeFileSync(path.join(d, 'lib', 'mode.json'), JSON.stringify({ mode: 'on', sid: 'aaaaaaaaaaaaaaaa', inst: 'i-1', phase: 'flatten', sid2: 'bbbbbbbbbbbbbbbb', step: 'sell', at: 1 }));
  const frames = [];
  const down = () => Promise.reject(new Error('서버 앱이 열리는 중'));
  const app = { proto: async () => 0, idle: async () => false, cmd: down, offPos: down, offCancel: down, offSell: down, offVerify: down, start: down, park: async () => ({ ok: true }) };
  const ctl = new ModeCtl({ dir: path.join(d, 'lib'), flagFile: path.join(d, 'fence', 'mode-on'), mirror: { getJSON: () => null }, app, instanceId: () => 'i-1', emit: (t, x) => frames.push([t, x]), pageOk: () => true }).boot();
  return { ctl, frames };
}

test('🔧 r5 ② 끄기 중간에 재시작 → 이어서 기다리는 동안 rs · 근무를 못 켜도 resumeOff 가 끝냄 (멈추면 phase idle · 서버가 주인)', async () => {
  const { ctl, frames } = bootFlatten();
  assert.equal(ctl.resumeFlatten, 'bbbbbbbbbbbbbbbb');
  assert.equal(ctl.frame().rs, 1, '폰이 phase flatten 이어도 엔진 멈춤 🆘 를 막지 않게');
  // 이어서 기다리는 동안: 페이지가 근무를 못 켬 + 보유 → eb (phase 가 flatten 이어도)
  const now = 1e12;
  const eb = ebExtra({ trade: true, phaseIdle: false, resume: !!ctl.resumeFlatten, qBusy: 0, busy: false, opening: false, alive: true, beat: beatOf({ running: false }, now), hold: 1, pend: now - 200e3, now });
  assert.ok(eb.eb >= 120);
  // 진짜로 파는 중 (resume 아님) 이면 안 보냄
  assert.deepEqual(ebExtra({ trade: true, phaseIdle: false, resume: false, qBusy: 0, busy: false, opening: false, alive: true, beat: beatOf(null, now), hold: 1, pend: now - 200e3, now }), {});
  // afterOpen 이 근무를 못 켜도 resumeOff → 페이지가 답 없으면 끄기는 멈춤 → phase idle (다시 열기·감시가 막히지 않음)
  await ctl.resumeOff();
  assert.equal(ctl.resumeFlatten, '');
  assert.equal(ctl.m.phase, 'idle');
  assert.equal(ctl.shouldTrade(), true);
  assert.equal(ctl.frame().rs, undefined);
  assert.ok(frames.some(([t, x]) => t === 'mode' && x.rs === undefined));
  assert.ok(ctl.m.offFail, '폰이 끄기 멈춤을 봄 (다시 끄기 가능)');
});

test('🔧 r5 ② runner: 끄기 이어서는 finally 로 늘 resumeOff · proto 가 안 되면 resumeOff · 이어서 기다리는 동안 다시 열기 허용', () => {
  const ao = between(RSRC, 'async function afterOpen()', '\n}\n');
  const res = between(ao, 'if (ctl.shouldTrade() && ctl.resumeFlatten) {', 'return;\n  }');
  assert.match(res, /try \{[\s\S]*await bridge\.mode\(true\)[\s\S]*\} catch \(e\)[\s\S]*finally \{ ctl\.resumeOff\(\); \}/);
  assert.match(between(ao, 'if (proto !== 2) {', 'return;'), /else if \(ctl\.resumeFlatten\) ctl\.resumeOff\(\)/);
  assert.match(between(RSRC, 'async function reload(force)', 'const ok ='), /ctl\.m\.phase !== 'idle' && !ctl\.resumeFlatten/);
  // retryStart 는 이어서 기다리는 중에도 돔 (진짜로 파는 중에는 아님)
  assert.match(between(RSRC, 'async function retryStart(st)', 'function loopWatch()'), /if \(ctl\.m\.phase !== 'idle' && !ctl\.resumeFlatten\) return;/);
});

test('🔧 r5 ③ 앱이 안 켜짐 + 서버 보유 2개 → 2분 뒤부터 hb 에 eb · 폰 🆘 켜짐 · 다시 열기는 3분마다', () => {
  let now = 1e12;
  let pend = now, beatSeen = beatOf(null, now);
  const lines = [];
  const hub = new Hub({ now: () => now, noTimer: true, hbExtra: () => ebExtra({ trade: true, phaseIdle: true, resume: false, qBusy: 0, busy: false, opening: false, alive: true, beat: beatSeen, hold: 2, pend, now }) });
  const c = { dev: 'd1', res: { write: l => lines.push(l), writableLength: 0 }, ready: true, pend: [], sent: 0, since: now, lastWrite: now, bytes: 0, dead: false };
  hub.clients.add(c);
  let fails = 0, noapps = 0, loadedAt = now;
  const reloads = [];
  for (let t = 0; t < 90 * 60; t += 30) {
    now = 1e12 + t * 1e3;
    beatSeen = { ...beatSeen, tried: now }; fails++;
    const d = decideWatch({ now, loadedAt, ready: false, running: false, crashed: false, fails, noapps, hold: 2 });
    if (d.reload) { noapps++; reloads.push(Math.round((now - loadedAt) / 60e3)); loadedAt = now; beatSeen = beatOf(null, now); fails = 0; } // openPage: pend 는 그대로 (처음 못 켠 때부터)
    hub.beat();
  }
  const hbs = lines.map(l => JSON.parse(l)).filter(f => f.t === 'hb');
  const withEb = hbs.filter(f => f.d.eb != null);
  assert.ok(withEb.length >= hbs.length - 10, `${withEb.length}/${hbs.length}`);
  assert.ok(Math.max(...reloads) <= 4, `다시 열기 간격 ${reloads.join(',')}`);
  const st = { on: true, conn: true, streamOkSince: now - 600e3, hidden: false, flat: false, stalledS: withEb.at(-1).d.eb, silentMs: 2000, pingOkAt: now, pingFailAt: 0, visAt: now - 600e3 };
  assert.equal(sosState(st, { phone: true, relay: true }, now, 'off'), 'arm');
  // 보유가 없으면 예전대로 30분까지 늘어남
  assert.equal(decideWatch({ now: 1e12 + 10 * 60e3, loadedAt: 1e12, ready: false, fails: 5, noapps: 4, hold: 0 }).reload, false);
  assert.equal(decideWatch({ now: 1e12 + 3 * 60e3 + 1, loadedAt: 1e12, ready: false, fails: 5, noapps: 4, hold: 1 }).reload, true);
  assert.equal(WATCH.noAppHoldMaxMs, 180e3);
});

test('🔧 r5 ③ eb 의 pend 갈래: 2분 전 · 보유 0 · 다시 여는 중 · 대표님 멈춤(pend 0) 은 안 보냄', () => {
  const now = 1e12, base = { trade: true, phaseIdle: true, resume: false, qBusy: 0, busy: false, opening: false, alive: true, beat: beatOf({ running: false, positions: [{}] }, now), hold: 1, now };
  assert.deepEqual(ebExtra({ ...base, pend: now - EB.unwatchedMs + 1e3 }), {});
  assert.ok(ebExtra({ ...base, pend: now - EB.unwatchedMs - 1e3 }).eb > 120);
  assert.deepEqual(ebExtra({ ...base, pend: now - 300e3, hold: 0 }), {});
  assert.deepEqual(ebExtra({ ...base, pend: now - 300e3, busy: true }), {});
  assert.deepEqual(ebExtra({ ...base, pend: now - 300e3, opening: true }), {});
  assert.deepEqual(ebExtra({ ...base, pend: now - 300e3, trade: false }), {});
  assert.deepEqual(ebExtra({ ...base, pend: 0 }), {}, '대표님이 근무를 멈춘 것 (엔진 꺼짐) 은 🆘 아님');
  // runner 가 hold · pend · resume 를 넘김
  assert.match(RSRC, /hbExtra: \(\) => \(ctl \? ebExtra\(\{[^}]*resume: !!ctl\.resumeFlatten[^}]*hold: holdN\(\), pend,/);
  assert.match(between(RSRC, 'async function watch()', 'function loopWatch()'), /decideWatch\(\{[^}]*hold \}\)/);
});
