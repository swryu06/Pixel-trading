// 🔁 v227 임대·펜스 순수 함수 · 디스크 (T15 깨진 임대 파일 · T17 /fence 지키기 · 펜스 판단 표)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as Le from '../../server/lease.mjs';
import * as L from '../../server/lib.mjs';
import { makeWorld, PH_A, PH_B, TOKEN } from './harness.mjs';

const ord = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const held = (holder, epoch, dev, phase = 'held') => ({ ...Le.emptyLease(epoch), holder, dev, phase });
const H = (o, e, d, mth = 'POST', o2 = { m: 'KRW-BTC', s: 'bid', t: 'price', p: 5000, v: null, ct: 1 }) => ({ 'x-pt-owner': o, 'x-pt-epoch': String(e), 'x-pt-dev': d, 'x-forwarded-method': mth, 'x-forwarded-uri': '/v1/orders', 'x-pt-ord': ord(o2) });

test('펜스 판단 표: 헤더 없음 pt_old · 모양 틀림 pt_bad · 다른 쪽·번호·장치 pt_fenced · 얼림 pt_frozen · 넘겨주는 중 매수 pt_draining', () => {
  const l = held('phone', 7, PH_A);
  assert.deepEqual(Le.fenceCheck(l, {}), { ok: false, name: 'pt_old' }, 'v226 앱');
  assert.equal(Le.fenceCheck(l, { 'x-pt-owner': 'phone', 'x-pt-epoch': '7' }).name, 'pt_old');
  assert.equal(Le.fenceCheck(l, H('pc', 7, PH_A)).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, H('phone', '7x', PH_A)).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, H('phone', 7, 'XYZ')).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, H('server', 7, 'nope')).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, { ...H('phone', 7, PH_A), 'x-pt-ord': '!!!' }).name, 'pt_bad');
  assert.equal(Le.fenceCheck(l, { ...H('phone', 7, PH_A), 'x-pt-ord': undefined }).name, 'pt_bad', 'POST 는 ord 꼭');
  assert.equal(Le.fenceCheck(l, H('phone', 7, PH_A, 'DELETE', { ct: 1 })).name, 'pt_bad', '취소는 uuid 꼭');
  assert.equal(Le.fenceCheck(l, H('phone', 6, PH_A)).name, 'pt_fenced', '옛 번호');
  assert.equal(Le.fenceCheck(l, H('phone', 8, PH_A)).name, 'pt_fenced', '앞선 번호');
  assert.equal(Le.fenceCheck(l, H('phone', 7, PH_B)).name, 'pt_fenced', '다른 폰');
  assert.equal(Le.fenceCheck(l, H('server', 7, 'srv')).name, 'pt_fenced', '서버');
  const ok = Le.fenceCheck(l, H('phone', 7, PH_A));
  assert.equal(ok.ok, true); assert.equal(ok.ord.m, 'KRW-BTC'); assert.equal(ok.ord.s, 'bid');
  assert.equal(Le.fenceCheck(held('phone', 7, PH_A, 'frozen'), H('phone', 7, PH_A)).name, 'pt_frozen');
  const dr = held('server', 9, 'srv', 'draining');
  assert.equal(Le.fenceCheck(dr, H('server', 9, 'srv')).name, 'pt_draining', '넘겨주는 중 매수');
  assert.equal(Le.fenceCheck(dr, H('server', 9, 'srv', 'POST', { m: 'KRW-BTC', s: 'ask', t: 'market', v: 1, ct: 1 })).ok, true, '매도는 됨');
  assert.equal(Le.fenceCheck(dr, H('server', 9, 'srv', 'DELETE', { u: 'abc-123', ct: 1 })).ok, true, '취소는 됨');
  assert.equal(Le.fenceCheck(held('none', 3, ''), H('phone', 3, PH_A)).name, 'pt_fenced', '아무도 안 가짐');
  assert.equal(Le.fenceCheck(held('server', 3, 'srv', 'taking'), H('server', 3, 'srv')).ok, true, '넘겨받는 중엔 서버만');
  // ord 모양
  assert.equal(Le.decodeOrd(ord({ m: 'KRW-BTC', s: 'bid', t: 'price', p: 1, v: null, ct: 1, x: 1 })).x, 1);
  assert.equal(Le.decodeOrd(ord({ m: 'krw-btc', s: 'bid' })), null);
  assert.equal(Le.decodeOrd(ord({ s: 'buy' })), null);
  assert.equal(Le.decodeOrd(ord({ u: '../x' })), null);
  assert.equal(Le.decodeOrd(ord({ m: 'KRW-BTC', z: 'x'.repeat(700) })), null, '600 바이트 넘음');
  assert.deepEqual(Le.denyBody('pt_fenced', held('server', 4, 'srv')), { error: { name: 'pt_fenced', message: 'not lease holder', epoch: 4, holder: 'server' } });
  for (const n of Le.FENCE_NAMES) assert.match(Le.denyBody(n, null).error.message, /^[\x20-\x7e]+$/, 'ascii');
});

test('번호는 가진 쪽이 바뀔 때마다 +1 · 표시 파일 이름 · 켤 때 넘겨주던 중이면 가진 쪽 그대로', () => {
  let l = Le.emptyLease(0);
  l = Le.grantTo(l, 'phone', PH_A, 1, 'T1'); assert.equal(l.epoch, 1); assert.equal(Le.markerName(l), `phone-1-${PH_A}`);
  l = Le.grantTo(l, 'server', 'x', 2, 'T2'); assert.equal(l.epoch, 2); assert.equal(l.dev, 'srv'); assert.equal(Le.markerName(l), 'server-2-srv');
  assert.equal(Le.markerName({ ...l, phase: 'frozen' }), null); assert.equal(Le.markerName({ ...l, phase: 'draining' }), 'server-2-srv');
  assert.equal(Le.markerName(Le.grantTo(l, 'none', '', 3, 'T5')), null);
  assert.equal(l.grants.length, 2); assert.ok(!JSON.stringify(l.grants).includes(PH_A), '장치 번호 전체는 안 남김');
  for (const ph of ['draining', 'frozen', 'taking']) { const b = Le.bootLease({ ...l, phase: ph, drainFor: { who: 'phone', dev: PH_A } }); assert.equal(b.phase, 'held'); assert.equal(b.holder, 'server'); assert.equal(b.epoch, 2); assert.equal(b.drainFor, null); }
  assert.equal(Le.normLease({ ...l, holder: 'phone', dev: 'bad' }), null);
  assert.equal(Le.normLease({ ...l, epoch: -1 }), null);
});

test('T15 임대 파일이 깨지면: .bak·펜스 기록·표시 파일 중 가장 큰 번호 + 1 · 가진 쪽 없음 · 표시 파일 다시 · 켠 뒤 60초는 안 넘겨받음', async () => {
  const w = makeWorld();
  try {
    // 폰이 몇 번 받고 주문
    const ph = w.phone();
    await ph.hb(); assert.equal((await ph.request()).state, 'granted');
    assert.equal(w.ctl.lease.epoch, 1);
    w.ctl.persist({ ...w.ctl.lease, policy: 'handoff' });
    assert.ok(existsSync(path.join(w.lib, 'lease.json.bak')), '.bak 있음');
    assert.equal(statSync(path.join(w.lib, 'lease.json')).mode & 0o777, 0o600);
    w.ctl.persist(Le.grantTo(w.ctl.lease, 'phone', PH_A, w.clk.now(), 'x')); // 2
    w.ctl.persist(Le.grantTo(w.ctl.lease, 'phone', PH_A, w.clk.now(), 'x')); // 3
    Le.journalAppend(w.journal, { at: 1, e: 5, o: 'phone', ord: {} }); // 기록엔 5 까지
    writeFileSync(path.join(w.lib, 'lease.json'), '{broken');
    w.boot();
    assert.equal(w.ctl.lease.epoch, 6, 'max(bak 2, 기록 5, 표시 3) + 1');
    assert.equal(w.ctl.lease.holder, 'none');
    assert.equal(w.ctl.lease.policy, 'handoff', '정책은 .bak 에서');
    assert.deepEqual(w.markerList(), [], '가진 쪽 없음 → 표시 파일 없음');
    assert.ok(w.logs.some(s => /되살림/.test(s)));
    // 둘 다 깨지면 표시 파일에서
    writeFileSync(path.join(w.lib, 'lease.json'), 'x'); writeFileSync(path.join(w.lib, 'lease.json.bak'), 'y');
    writeFileSync(path.join(w.markers, `phone-9-${PH_A}`), '');
    writeFileSync(path.join(w.markers, 'junk'), '');
    w.boot();
    assert.equal(w.ctl.lease.epoch, 10); assert.equal(w.ctl.lease.holder, 'none');
    assert.deepEqual(w.markerList(), [], '켤 때 남은 표시 파일 지움');
    // 정상 파일이면 그대로 · 넘겨주던 중이었으면 held · 남은 표시 파일 정리
    w.ctl.persist({ ...Le.grantTo(w.ctl.lease, 'server', 'srv', 1, 'x'), phase: 'draining', drainFor: { who: 'phone', dev: PH_B } });
    writeFileSync(path.join(w.markers, `phone-3-${PH_A}`), '');
    w.boot();
    assert.equal(w.ctl.lease.epoch, 11); assert.equal(w.ctl.lease.phase, 'held'); assert.equal(w.ctl.lease.holder, 'server');
    assert.deepEqual(w.markerList(), ['server-11-srv']);
    // 켠 뒤 60초는 안 넘겨받음
    const due = s => Le.takeoverDue({ lease: { ...Le.emptyLease(3), holder: 'phone', dev: PH_A, policy: 'handoff' }, fenceOn: true, ...s });
    assert.equal(due({ now: 100e3, bootAt: 50e3, beatAt: 0 }), '', '켠 지 50초');
    assert.equal(due({ now: 120e3, bootAt: 50e3, beatAt: 50e3 }), 'dead', '켠 지 70초 · 폰 소식 70초 없음');
  } finally { w.done(); }
});

test('표시 파일: 새 것을 먼저 · 하나만 · 얼림이면 없음 · 펜스 기록은 4MB 넘으면 .1 로', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'ptm-'));
  Le.writeMarkers(d, held('phone', 4, PH_A)); assert.deepEqual(readdirSync(d), [`phone-4-${PH_A}`]);
  Le.writeMarkers(d, held('server', 5, 'srv')); assert.deepEqual(readdirSync(d), ['server-5-srv']);
  Le.writeMarkers(d, held('server', 5, 'srv', 'frozen')); assert.deepEqual(readdirSync(d), []);
  const j = path.join(d, 'j.jsonl');
  for (let i = 0; i < 30; i++) Le.journalAppend(j, { at: i, e: i, o: 'phone', ord: { m: 'KRW-BTC', s: 'bid' }, pad: 'x'.repeat(100) }, 1000);
  assert.ok(existsSync(j + '.1'));
  const all = Le.readJournal(j);
  assert.ok(all.length >= 8 && all.length < 30, '하나만 남김');
  assert.equal(Le.journalMaxEpoch(j), 29);
  writeFileSync(j, readFileSync(j, 'utf8') + '{"half'); assert.equal(Le.journalMaxEpoch(j), 29, '반쪽 줄 무시');
  mkdirSync(path.join(d, 'x'));
});

test('T17 /fence 지키기: 토큰 + X-PT-Gate 만 · 없으면 403 · 오류도 409 (5xx 없음) · Caddyfile 이 /srv/fence 막음', async () => {
  const w = makeWorld();
  try {
    const ctx = { ctl: w.ctl, token: TOKEN };
    const base = { 'x-pt-srv': TOKEN, 'x-forwarded-method': 'POST' };
    assert.equal((await L.handle({ method: 'GET', path: '/fence', headers: base }, ctx)).code, 403, '게이트 없음 (/srv 로 온 것)');
    assert.equal((await L.handle({ method: 'GET', path: '/fence', headers: { 'x-pt-gate': 'fa' } }, ctx)).code, 403, '토큰 없음');
    const r = await L.handle({ method: 'GET', path: '/fence', headers: { ...base, 'x-pt-gate': 'fa' } }, ctx);
    assert.equal(r.code, 409); assert.equal(r.json.error.name, 'pt_old');
    // 기록을 못 쓰면 (디스크) → 409 pt_fence_err · 주문은 안 감
    const ph = w.phone(); await ph.hb(); await ph.request();
    const good = { ...base, 'x-pt-gate': 'fa', ...ph.headers({ m: 'KRW-BTC', s: 'bid', t: 'price', p: 5000, v: null, ct: 1 }) };
    assert.equal((await L.handle({ method: 'GET', path: '/fence', headers: good }, ctx)).code, 200);
    w.ctl.d.journalFile = w.lib; // 폴더라 못 씀
    const e = await L.handle({ method: 'GET', path: '/fence', headers: good }, ctx);
    assert.equal(e.code, 409); assert.equal(e.json.error.name, 'pt_fence_err');
    assert.equal((await L.handle({ method: 'GET', path: '/fence', headers: good }, { token: TOKEN })).json.error.name, 'pt_fence_err', 'runner 에 임대가 없어도 409');
    const c = readFileSync(new URL('../../relay/Caddyfile', import.meta.url), 'utf8');
    const srv = c.slice(c.indexOf('handle /srv/* {'));
    assert.match(srv, /^handle \/srv\/\* \{\n\t\t# [^\n]*\n\t\t@sf path \/srv\/fence \/srv\/fence\/\*\n\t\thandle @sf \{\n\t\t\trespond 404\n\t\t\}\n\t\thandle \{\n/);
    assert.match(srv.slice(0, srv.indexOf('\n\t}\n')), /header_up -X-PT-Gate/);
  } finally { w.done(); }
});

test('넘겨받기 판단: 정책 handoff 만 · 60초 · 잠든다 15초 (바쁘면·화면 켜짐·주문 있으면 취소) · 아무도 없으면', () => {
  const l = { ...Le.emptyLease(3), holder: 'phone', dev: PH_A, policy: 'handoff' };
  const s = { lease: l, fenceOn: true, bootAt: 0, now: 1e6, beatAt: 1e6 - 30e3 };
  assert.equal(Le.takeoverDue(s), '');
  assert.equal(Le.takeoverDue({ ...s, beatAt: 1e6 - 61e3 }), 'dead');
  assert.equal(Le.takeoverDue({ ...s, beatAt: 1e6 - 61e3, lease: { ...l, policy: 'off' } }), '', 'off 는 폰을 안 끊음');
  assert.equal(Le.takeoverDue({ ...s, beatAt: 1e6 - 61e3, fenceOn: false }), '');
  assert.equal(Le.takeoverDue({ ...s, beatAt: 1e6 - 61e3, lease: { ...l, phase: 'draining' } }), '');
  const sl = { ...s, sleepAt: 1e6 - 15e3, visibleAt: 1e6 - 16e3 };
  assert.equal(Le.takeoverDue(sl), 'sleep');
  assert.equal(Le.takeoverDue({ ...sl, sleepAt: 1e6 - 14e3 }), '', '15초 전엔 안 됨');
  assert.equal(Le.takeoverDue({ ...sl, sleepBusy: true }), '', '바쁨');
  assert.equal(Le.takeoverDue({ ...sl, visibleAt: 1e6 - 5e3 }), '', '화면 켜짐 소식');
  assert.equal(Le.takeoverDue({ ...sl, phoneOrderAt: 1e6 - 15e3 }), '', '그 뒤 주문');
  assert.equal(Le.takeoverDue({ ...s, lease: { ...l, holder: 'none', dev: '' }, lastHbAt: 1e6 - 61e3 }), 'nobody');
  assert.equal(Le.takeoverDue({ ...s, lease: { ...l, holder: 'none', dev: '' }, lastHbAt: 1e6 - 30e3 }), '');
  assert.equal(Le.takeoverDue({ ...s, lease: { ...l, holder: 'server', dev: 'srv' } }), '');
  // 펜스 기록 → 앱에 줄 것: 새 번호보다 작은 번호 · state 받은 때 - 60초 뒤 · state 가 없으면 없음
  const J = [{ at: 10, e: 1, ord: { m: 'KRW-A', s: 'bid' } }, { at: 100, e: 2, ord: { m: 'KRW-B', s: 'bid' } }, { at: 200, e: 3, ord: { m: 'KRW-C', s: 'ask' } }, { at: 150, e: 2 }];
  assert.deepEqual(Le.fenceIntentsFrom(J, { epoch: 3, since: 50 }).map(x => x.ord.m), ['KRW-B']);
  assert.deepEqual(Le.fenceIntentsFrom(J, { epoch: 3, since: 0 }), []);
});
