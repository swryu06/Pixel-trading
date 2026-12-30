// 🔄 v228.35 앱 복귀 즉시 재연결 (끊김 대신 '서버는 매매 중') · 서버 새 버전은 회의·결재·주문 끝난 뒤
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
const L = await import('../../app/js/srvlink.js');
const SOS = await import('../../app/js/sos.js');
const U = await import('../../app/js/srvupd.js');
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const { APP_V } = await import('../../app/js/update.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// 얼어 있는 요청 흉내: freeze 에 든 경로는 답이 안 오고 abort 로만 끝남
function rig({ t0 = 1e9 } = {}) {
  let t = t0, hidden = false;
  const F = makeFakeSrv({ now: () => t }), ls = memLS(), frames = [], ints = [], timers = [];
  const freeze = new Set(), aborted = [];
  const fetchImpl = (url, init = {}) => {
    const p = new URL(String(url)).pathname;
    if (freeze.has(p)) {
      return new Promise((_, no) => { init.signal?.addEventListener?.('abort', () => { aborted.push(p); no(new DOMException('aborted', 'AbortError')); }); });
    }
    return F.fetch(url, init);
  };
  const link = L.makeLink({ cfg: () => CFG, dev: 'rc-phone', fetchImpl, ls, now: () => t, hidden: () => hidden, rand: () => 0.5,
    setI: (f, ms) => { ints.push([f, ms]); return ints.length; }, setT: (f, ms) => { timers.push([f, ms]); return timers.length; }, clrT: () => {},
    onFrame: f => frames.push(f) });
  return { F, link, frames, ints, timers, freeze, aborted, ls, get t() { return t; }, set t(v) { t = v; }, set hidden(v) { hidden = v; }, watch: () => ints.find(([, ms]) => ms === 1000)[0]() };
}
const streamCalls = F => F.calls.filter(c => c.p === '/srv/stream').length;

test('linkView: 복귀 뒤 20초까지 중립 칩 · 짧은 끊김 30초까지 중립 · 넘으면 빨강 끊김 · 건강하면 예전 그대로', () => {
  const now = 1e9;
  const back = { on: true, lastByteAt: now - 5 * 60e3, visAt: now - 3e3, resumeAt: now - 3e3, conn: true, rtt: 200, now };
  assert.deepEqual(L.linkView(back), { k: 'blue', t: L.MSG.reconn, down: false, reconn: true });
  assert.equal(L.MSG.reconn, '🔄 다시 잇는 중 · 서버는 매매 중');
  assert.equal(L.linkView({ ...back, visAt: now - 21e3, resumeAt: now - 21e3 }).k, 'red', '복귀 뒤 20초 넘게 못 받음 → 진짜 끊김');
  assert.equal(L.linkView({ ...back, visAt: now - 21e3, resumeAt: now - 21e3 }).down, true);
  // 보이는 동안 짧은 끊김 (복귀 아님)
  const blip = { on: true, lastByteAt: now - 20e3, visAt: now - 600e3, resumeAt: now - 600e3, conn: false, rtt: 200, now };
  assert.equal(L.linkView(blip).k, 'blue', '20초 끊김은 중립');
  assert.equal(L.linkView({ ...blip, lastByteAt: now - 31e3 }).k, 'red', '30초 넘으면 빨강');
  assert.match(L.linkView({ ...blip, lastByteAt: now - 31e3 }).t, /^☁️ 끊김 · 31초 전$/);
  // 건강
  assert.deepEqual(L.linkView({ on: true, lastByteAt: now - 800, visAt: now - 600e3, resumeAt: now - 600e3, conn: true, rtt: 200, now }), { k: 'green', t: '☁️ 정상 · 0.2초 · 1초 전', down: false, reconn: false });
  // 예전 chipState 는 그대로 (다른 곳·시험이 씀)
  assert.equal(L.chipState({ lastByteAt: now - 23e3, now }).k, 'red');
});

test('앱 복귀: 쉬는 시간 없이 바로 다시 연결 · 실패 수 0 · 칩은 빨강 대신 "다시 잇는 중" · 받으면 초록', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  R.hidden = true; R.link.vis(); // 앱 나감 → 끊음
  assert.equal(R.link.status().conn, false);
  R.t += 5 * 60e3; // 5분 뒤
  R.link.L.fails = 4; // 나가기 전 실패가 쌓였다고 (예전엔 15초 쉬고 다시)
  const n0 = streamCalls(R.F), tm0 = R.timers.length;
  R.hidden = false; R.link.vis(); // 돌아옴
  assert.equal(R.link.status().fails, 0, '쉬는 시간 처음부터');
  assert.equal(R.link.status().conn, true, '바로 연결 시작 (타이머 안 기다림)');
  assert.equal(R.timers.slice(tm0).filter(([, ms]) => ms >= 800).length, 0, '쉬는 시간 타이머 없음');
  const v = R.link.view();
  assert.equal(v.k, 'blue'); assert.equal(v.t, '🔄 다시 잇는 중 · 서버는 매매 중'); assert.equal(v.down, false, '빨간 끊김 아님');
  assert.ok(await until(() => streamCalls(R.F) > n0));
  assert.ok(await until(() => R.link.status().lastByteAt >= R.link.L.resumeAt));
  assert.equal(R.link.view().k, 'green', '받으면 정상');
  assert.ok(R.F.calls.some(c => c.p === '/srv/ping'), '빠른 상태 확인 (핑)');
  R.link.stop();
});

test('앱 복귀: 얼어 있던 스트림(visibilitychange 없이)은 끊고 바로 새로 · 일부러 끊은 건 실패로 안 셈 · 여러 사건이 와도 한 번', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  R.t += 3 * 60e3; // 아이폰이 얼림 (hidden 사건 없이) → 연결은 남아 있지만 3분 동안 한 바이트도 없음
  const n0 = streamCalls(R.F);
  assert.equal(R.link.resume('pageshow'), true);
  assert.equal(R.link.status().err, 'resume:pageshow', '얼은 스트림 끊음');
  assert.ok(await until(() => streamCalls(R.F) > n0), '바로 새 스트림');
  assert.equal(R.link.resume('focus'), false, '1.5초 안 두 번째 사건은 넘김');
  await tick(20);
  assert.equal(R.link.status().fails, 0, '일부러 끊은 건 실패 수에 안 넣음');
  // 건강한 연결이면 끊지 않음
  assert.ok(await until(() => R.link.status().lastByteAt > 0 && R.link.status().conn));
  R.t += 2e3; const c0 = R.link.L.conn;
  R.link.resume('focus');
  assert.equal(R.link.L.conn, c0, '건강한 연결은 그대로');
  R.link.stop();
});

test('앱 복귀: 얼어 있던 핑은 끊음 (실패로 안 셈 → 🆘 판단을 흐리지 않음) · 첫 연결이 5초 말이 없으면 기다리지 않고 바로 다시', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  R.freeze.add('/srv/ping');
  const p = R.link.ping(); // iOS 가 얼려 둔 요청
  R.hidden = true; R.link.vis(); R.t += 60e3; R.hidden = false;
  R.freeze.add('/srv/stream'); // 복귀 뒤 첫 연결도 얼은 소켓
  R.link.vis();
  assert.ok(await until(() => R.aborted.includes('/srv/ping')), '얼은 핑 끊음');
  assert.equal(await p, null);
  assert.equal(R.link.status().pingFailAt, 0, '끊은 핑은 실패 기록 안 함');
  const n0 = streamCalls(R.F), a0 = R.aborted.filter(x => x === '/srv/stream').length;
  R.freeze.delete('/srv/stream');
  R.watch(); for (let i = 0; i < 6; i++) { R.t += 1e3; R.watch(); } // 1초마다 감시 · 5초 넘음
  assert.ok(await until(() => R.aborted.filter(x => x === '/srv/stream').length > a0), '얼은 첫 연결 끊음');
  assert.equal(R.link.status().conn, true, '바로 다시 (쉬는 시간 없음)');
  assert.ok(await until(() => streamCalls(R.F) > n0));
  assert.equal(R.link.status().fails, 0);
  assert.ok(await until(() => R.link.view().k === 'green'), '다시 받으면 정상');
  R.link.stop();
});

test('시계가 멈췄다 옴 (얼었다 깸) → 복귀로 봄 · 숨어 있는 동안은 아님', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  R.watch(); const r0 = R.link.L.resumes;
  R.t += 1e3; R.watch(); assert.equal(R.link.L.resumes, r0, '1초 간격은 그대로');
  R.t += 40e3; R.watch(); assert.equal(R.link.L.resumes, r0 + 1, '40초 멈춤 → 바로 다시 잇기');
  R.hidden = true; R.t += 40e3; R.watch(); assert.equal(R.link.L.resumes, r0 + 1, '숨어 있으면 아님');
  R.link.stop();
});

test('진짜 끊김은 그대로: 복귀 뒤 20초 넘게 못 이으면 빨강 · 1분 + 핑 실패면 🆘 (보유 알림)', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  R.hidden = true; R.link.vis(); R.t += 10 * 60e3;
  R.F.fail.stream = true; R.F.fail.srv = true; // 서버에 정말 못 닿음
  R.hidden = false; R.link.vis();
  assert.equal(R.link.view().k, 'blue');
  await tick(20);
  R.t += 21e3;
  assert.equal(R.link.view().k, 'red', '20초 넘음 → 빨강');
  assert.equal(R.link.view().down, true);
  R.t += 45e3; await R.link.ping();
  const st = R.link.status();
  assert.ok(st.pingFailAt > st.visAt, '핑 실패 기록');
  assert.equal(SOS.sosState(st, { phone: true, relay: true }, R.t, 'off'), 'arm', '🆘 켜짐 (끄지 않음)');
  R.link.stop();
});

test('보기 폰 화면: 복귀 중엔 빨간 띠 없음 · 진짜 끊기면 빨간 띠 · 서버 새 버전 중엔 "🔄 서버 새 버전으로 바꾸는 중"', async () => {
  mem.clear();
  let t = 2e9;
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'rc-v', appV: APP_V, now: () => t, fetchImpl: async () => new Promise(() => {}), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true });
  v.V.on = true;
  const L0 = v.link.L; L0.on = true; L0.lastByteAt = t - 5 * 60e3; L0.visAt = t; L0.resumeAt = t; L0.conn = { at: t };
  assert.equal(v.bannerText(), null, '복귀 직후: 빨간 띠 없음');
  assert.equal(v.linkNow().t, '🔄 다시 잇는 중 · 서버는 매매 중');
  t += 25e3;
  assert.equal(v.bannerText()?.k, 'red', '25초 못 이음 → 빨간 띠');
  // 서버가 새 버전으로 다시 켜지는 중
  v.link.cmd = () => new Promise(() => {});
  v.V.newVer = APP_V; v.V.M.bz = ''; v.V.M.v = 'v0.1';
  v.srvUpd.step({ newVer: APP_V, bz: '', v: 'v0.1' });
  assert.equal(v.srvUpd.going(), true);
  assert.equal(v.linkNow().t, U.SU_MSG.chip);
  assert.equal(v.bannerText(), null, '바꾸는 중엔 빨강 아님 (90초까지)');
  t += 70e3;
  assert.equal(v.bannerText()?.k, 'red', '90초 넘게 말이 없으면 진짜 끊김');
  L0.conn = null; v.link.stop();
});

test('서버 새 버전: 회의·결재·주문·대기 중엔 기다림 ("⏳ 준비됨" 한 번) · 한가하면 보냄 · 20분 넘으면 회의라도 · 주문 중엔 절대 안 보냄', async () => {
  const ls = memLS(); let t = 1e9; const logs = [], sent = [];
  let reply = { ok: true, msg: '새 앱으로 (v228.35)' };
  const u = U.makeSrvUpd({ appV: 'v228.35', ls, now: () => t, log: x => logs.push(x), send: async () => { sent.push(t); return reply; } });
  const S = bz => u.step({ newVer: 'v228.35', bz, v: 'v228.30' });
  assert.equal(S('회의').state, 'wait');
  assert.deepEqual(logs, ['⏳ 새 버전 v228.35 준비됨 · 회의 끝나면 바꿈']);
  t += 10e3; S('회의'); assert.equal(logs.length, 1, '한 번만 · 30초마다만 봄');
  t += 30e3; assert.equal(S('결재').state, 'wait'); assert.equal(sent.length, 0);
  t += 30e3; assert.equal(S('주문').state, 'wait');
  t += 30e3; assert.equal(S('대기').state, 'wait'); assert.equal(sent.length, 0);
  t += 30e3; assert.equal(S('').state, 'going'); await tick();
  assert.equal(sent.length, 1, '한가 → 보냄');
  assert.match(logs.at(-2), /^🆕 서버 앱을 새 버전\(v228\.35\)으로 바꿔요/);
  assert.equal(u.going(), true, '서버 버전이 바뀔 때까지 바꾸는 중');
  t += 5e3; assert.equal(u.step({ newVer: 'v228.35', bz: '', v: 'v228.35' }).state, 'done');
  assert.equal(logs.at(-1), '✓ 서버 새 버전 v228.35 적용됨');
  assert.equal(u.going(), false);
  t += 60e3; assert.equal(u.step({ newVer: 'v228.35', bz: '', v: 'v228.35' }).state, 'idle', '다시 안 보냄');
  assert.equal(sent.length, 1);

  // 20분 넘게 회의 → 그래도 (주문 없을 때)
  const ls2 = memLS(); const s2 = []; t = 5e9;
  const u2 = U.makeSrvUpd({ appV: 'v9.2', ls: ls2, now: () => t, log: () => {}, send: async () => { s2.push(t); return { ok: true, msg: '새 앱으로 (v9.2)' }; } });
  for (let i = 0; i < 42; i++) { u2.step({ newVer: 'v9.2', bz: '회의', v: 'v9.1' }); t += 30e3; } // 20분
  await tick();
  assert.equal(s2.length, 1, '20분 넘음 → 회의 중이라도 보냄');
  // 주문은 20분이 지나도 안 보냄
  const ls3 = memLS(); const s3 = []; t = 7e9; const l3 = [];
  const u3 = U.makeSrvUpd({ appV: 'v9.2', ls: ls3, now: () => t, log: x => l3.push(x), send: async () => { s3.push(t); return { ok: true, msg: 'x' }; } });
  for (let i = 0; i < 120; i++) { u3.step({ newVer: 'v9.2', bz: i % 2 ? '주문' : '대기', v: 'v9.1' }); t += 30e3; } // 60분
  await tick();
  assert.equal(s3.length, 0, '주문·대기 처리 중엔 절대 안 보냄');
  assert.deepEqual(l3, ['⏳ 새 버전 v9.2 준비됨 · 주문 끝나면 바꿈']);
  u3.step({ newVer: 'v9.2', bz: '', v: 'v9.1' }); await tick();
  assert.equal(s3.length, 1, '주문 끝나면 바로');
});

test('서버 새 버전: 서버가 "나중에" → 다시 기다림 (90초 간격) · 예전 서버(bz 없음)는 바로 · 폰보다 새 버전·이 폰이 바쁘면 안 보냄', async () => {
  const ls = memLS(); let t = 1e9; const sent = [], logs = [];
  let reply = { ok: true, msg: '주문·회의 중이라 나중에' };
  let local = false;
  const u = U.makeSrvUpd({ appV: 'v1.2', ls, now: () => t, log: x => logs.push(x), local: () => local, send: async () => { sent.push(t); return reply; } });
  u.step({ newVer: 'v1.2', v: 'v1.1' }); await tick();
  assert.equal(sent.length, 1, '예전 서버 (bz 없음) → 바로');
  assert.equal(u.going(), false, '나중에 → 바꾸는 중 아님');
  assert.match(logs.at(-1), /^⏳ 서버가 아직 바빠요/);
  t += 30e3; u.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); assert.equal(sent.length, 1, '90초 간격');
  t += 70e3; reply = { ok: true, msg: '새 앱으로 (v1.2)' }; u.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); await tick(); assert.equal(sent.length, 2);
  // 3분 넘게 서버 버전이 안 바뀌면 다시 봄 → 한가하면 한 번 더 (예전 서버는 '이미 새 앱이에요' 로 끝)
  t += 3 * 60e3 + 1e3; reply = { ok: true, msg: '이미 새 앱이에요' }; u.step({ newVer: 'v1.2', bz: '', v: '' }); await tick();
  assert.equal(sent.length, 3); assert.equal(u.going(), false); assert.equal(logs.at(-1), '✓ 서버 새 버전 v1.2 적용됨');
  t += 5 * 60e3; u.step({ newVer: 'v1.2', bz: '', v: '' }); assert.equal(sent.length, 3, '끝난 버전은 다시 안 보냄');
  const ls2 = memLS(); const s2 = [];
  const u2 = U.makeSrvUpd({ appV: 'v1.2', ls: ls2, now: () => t, local: () => local, send: async () => { s2.push(1); return { ok: true, msg: '' }; } });
  u2.step({ newVer: 'v1.3', bz: '', v: 'v1.1' }); assert.equal(s2.length, 0, '폰보다 새 버전');
  local = true; u2.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); assert.equal(s2.length, 0, '이 폰이 서버 모드를 바꾸는 중');
  assert.deepEqual(U.srvUpdWant({ bz: '회의', since: 1, now: 1 + 20 * 60e3 }), { go: true, force: true, why: '회의' });
  assert.deepEqual(U.srvUpdWant({ bz: '주문', since: 1, now: 1 + 99 * 60e3 }), { go: false, force: false, why: '주문' });
});

test('보기 폰: 서버가 회의 중이면 update 안 보냄 · 콘솔에 "⏳ 준비됨" · 한가해지면 30초 안에 보냄', async () => {
  mem.clear();
  let t = 3e9; const logs = [], sent = [];
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'rc-u', appV: APP_V, now: () => t, fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: (w, x) => logs.push(x), confirm: () => true });
  v.link.cmd = async c => { sent.push(c); return { ok: true, msg: `새 앱으로 (${APP_V})` }; };
  v.V.on = true; v.V.newVer = APP_V;
  v.link.L.conn = { at: t }; v.link.L.syncAt = t; // 이 연결의 snap 을 받음 (아래 시험: 받기 전엔 안 보냄)
  v.frame({ t: 'st', q: 1, d: { bz: '회의', v: 'v228.30' } });
  await v.watch(); await tick();
  assert.equal(sent.length, 0, '회의 중 → 안 보냄');
  assert.ok(logs.includes(`⏳ 새 버전 ${APP_V} 준비됨 · 회의 끝나면 바꿈`));
  v.frame({ t: 'st', q: 2, d: { bz: '' } });
  t += 31e3; await v.watch(); await tick();
  assert.deepEqual(sent, ['update']);
  v.frame({ t: 'st', q: 3, d: { v: APP_V } }); t += 1e3; await v.watch();
  assert.ok(logs.includes(`✓ 서버 새 버전 ${APP_V} 적용됨`));
  mem.clear();
});

// ── 검사 뒤 고침 (5fe5898 검사) ─────────────────────────────────────────
test('고침: 나갔다 1.5초 안에 다시 와도 꼭 다시 연결 (같은 복귀로 넘겨 영영 끊겨 있던 것) · 감시가 안전망', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  R.hidden = true; R.link.vis(); R.t += 60e3;
  R.hidden = false; R.link.vis(); // 복귀 (resume 1)
  assert.ok(await until(() => R.link.status().lastByteAt >= R.link.L.resumeAt), '받음');
  R.t += 600; R.hidden = true; R.link.vis(); // 0.6초 뒤 다시 나감 (홈 쓸기·잠금)
  await tick(20);
  assert.equal(R.link.status().conn, false);
  R.t += 600; R.hidden = false;
  assert.equal(R.link.resume('vis'), false, '같은 복귀 (1.5초 안) → 쉬는 시간·핑은 그대로');
  assert.equal(R.link.status().conn, true, '그래도 연결은 다시');
  assert.ok(await until(() => R.link.status().lastByteAt > R.t - 1 || R.link.view().k === 'green'));
  for (let i = 0; i < 40; i++) { R.t += 1e3; if (i % 5 === 0) R.F.hb(); R.watch(); await tick(1); } // 서버 hb 5초마다
  assert.equal(R.link.status().conn, true);
  assert.notEqual(R.link.view().down, true, '빨간 끊김으로 남지 않음');
  // 안전망: 보이는데 연결도 예약도 없음 → 감시가 다시 잇기 예약
  R.link.L.conn = null; R.link.L.timer = null; const tm0 = R.timers.length;
  R.t += 1e3; R.watch();
  assert.ok(R.timers.length > tm0 && R.link.L.timer, '다시 잇기 예약');
  R.hidden = true; R.link.L.timer = null; const tm1 = R.timers.length; R.t += 1e3; R.watch();
  assert.equal(R.timers.length, tm1, '숨어 있으면 안 함');
  R.link.stop();
});

test('고침: 연결의 동기 시각(syncAt) · hi 만으론 0 · snap 이 오면 · 이어 받을 게 없으면 hi 에서 · 끊기면 0', async () => {
  const R = rig();
  R.link.start();
  assert.ok(await until(() => R.frames.some(f => f.t === 'snap')));
  assert.ok(R.link.status().syncAt > 0, 'snap 받음 → 동기');
  R.hidden = true; R.link.vis();
  assert.equal(R.link.status().syncAt, 0, '끊김 → 0');
  R.t += 5e3; R.hidden = false; R.link.vis();
  assert.ok(await until(() => R.link.status().syncAt > 0), '이어 받기 (놓친 것 없음) → 동기');
  R.link.stop();
});

test('고침: 보기 폰은 이 연결의 snap(바쁨 bz)을 받기 전엔 update 안 보냄 · 예전 bz 로 회의 중에 보내지 않음', async () => {
  mem.clear();
  let t = 4e9; const logs = [], sent = [];
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'rc-w', appV: APP_V, now: () => t, fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: (w, x) => logs.push(x), confirm: () => true });
  v.link.cmd = async c => { sent.push(c); return { ok: true, msg: `새 앱으로 (${APP_V})` }; };
  v.V.on = true;
  // 앱을 막 엶: hi 만 옴 (newVer = 이 폰 버전) · bz 모름 (V.M 에 칸 없음)
  v.link.L.conn = { at: t }; v.link.L.syncAt = 0;
  v.V.newVer = APP_V;
  await v.watch(); await tick();
  assert.equal(sent.length, 0, 'snap 전 → 안 보냄 (예전엔 bz 없음 = 예전 서버로 보고 바로)');
  assert.ok(!logs.some(x => /바꿔요/.test(x)), '"바꿔요" 거짓 줄 없음');
  // 앱 나가기 전 값 (한가) 이 남아 있어도 새 연결 snap 전엔 안 씀
  v.V.M.bz = ''; t += 40e3; await v.watch(); await tick();
  assert.equal(sent.length, 0, '예전 bz 로 안 보냄');
  // snap 이 옴: 회의 중
  v.frame({ t: 'snap', q: 5, d: { bz: '회의', v: 'v228.30', pos: [], run: {}, day: {}, mode: {} } }); v.link.L.syncAt = t;
  t += 1e3; await v.watch(); await tick();
  assert.equal(sent.length, 0, '회의 중 → 안 보냄');
  assert.ok(logs.includes(`⏳ 새 버전 ${APP_V} 준비됨 · 회의 끝나면 바꿈`));
  v.frame({ t: 'st', q: 6, d: { bz: '' } });
  t += 31e3; await v.watch(); await tick();
  assert.deepEqual(sent, ['update'], '한가 → 보냄');
  v.link.L.conn = null; v.link.stop();
  mem.clear();
});

test('고침: 서버 새 버전 기록은 newVer 를 아직 모를 때(앱을 막 엶) 지우지 않음 → 20분 시계·"준비됨" 줄이 열 때마다 처음부터가 아님', async () => {
  const ls = memLS(); let t = 1e9; const logs = [], sent = [];
  const mk = () => U.makeSrvUpd({ appV: 'v9.2', ls, now: () => t, log: x => logs.push(x), send: async () => { sent.push(t); return { ok: true, msg: '새 앱으로 (v9.2)' }; } });
  let u = mk();
  u.step({ newVer: 'v9.2', bz: '회의', v: 'v9.1' });
  const since = u.get().since;
  assert.equal(logs.length, 1);
  for (let k = 0; k < 5; k++) { // 앱을 5번 다시 엶 (각 5분)
    u = mk(); t += 1e3;
    assert.equal(u.step({ newVer: undefined, v: '' }).state, 'idle');
    assert.equal(u.get()?.since, since, 'hi 전: 기록 그대로');
    for (let i = 0; i < 10; i++) { u.step({ newVer: 'v9.2', bz: '회의', v: 'v9.1' }); t += 30e3; }
  }
  await tick();
  assert.equal(logs.filter(x => /준비됨/.test(x)).length, 1, '"준비됨" 은 한 번만');
  assert.equal(sent.length, 1, '처음 본 때부터 20분 넘음 → 회의라도 보냄');
  // 서버가 '새 앱 없음' 이라고 알리면 지움
  const ls2 = memLS(); const u2 = U.makeSrvUpd({ appV: 'v9.2', ls: ls2, now: () => t, log: () => {}, send: async () => ({ ok: true, msg: '' }) });
  u2.step({ newVer: 'v9.2', bz: '회의', v: 'v9.1' }); assert.ok(u2.get());
  u2.step({ newVer: '', v: 'v9.1' }); assert.equal(u2.get(), null);
});

test('고침: update 답이 시간 초과(lost) → 보낸 것으로 보고 "바꾸는 중" 그대로 (서버 버전이 바뀔 때까지 · 3분) · "아직 바빠요" 아님', async () => {
  const ls = memLS(); let t = 1e9; const logs = [], sent = [];
  let reply = { ok: false, msg: '☁️ 서버가 못 받았어요 · 다시 눌러 주세요', lost: true };
  const u = U.makeSrvUpd({ appV: 'v1.2', ls, now: () => t, log: x => logs.push(x), send: async () => { sent.push(t); return reply; } });
  u.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); await tick();
  assert.equal(sent.length, 1);
  assert.equal(u.going(), true, '시간 초과 → 그래도 바꾸는 중');
  assert.equal(logs.at(-1), U.SU_MSG.sent);
  assert.ok(!logs.some(x => /아직 바빠요/.test(x)));
  t += 60e3; u.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); assert.equal(u.going(), true, '1분 뒤에도'); assert.equal(sent.length, 1, '다시 안 보냄');
  t += 60e3; assert.equal(u.step({ newVer: 'v1.2', bz: '', v: 'v1.2' }).state, 'done');
  assert.equal(logs.at(-1), '✓ 서버 새 버전 v1.2 적용됨'); assert.equal(u.going(), false);
  // 진짜 '나중에' · 다른 실패는 바꾸는 중을 내림
  const u2 = U.makeSrvUpd({ appV: 'v1.2', ls: memLS(), now: () => t, log: () => {}, send: async () => ({ ok: false, msg: 'http 500' }) });
  u2.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); await tick();
  assert.equal(u2.going(), false);
  // 시간 초과여도 3분 넘게 버전이 안 바뀌면 내리고 다시 봄
  const u3 = U.makeSrvUpd({ appV: 'v1.2', ls: memLS(), now: () => t, log: () => {}, send: async () => reply });
  u3.step({ newVer: 'v1.2', bz: '', v: 'v1.1' }); await tick();
  t += 3 * 60e3 + 1e3; assert.equal(u3.going(), false);
});

test('서버 페이지: 바쁜 이유(bz)·버전(v)을 폰에 · 예전 서버의 새로고침도 주문 도중엔 절대 안 함', () => {
  assert.equal(H.srvBusy({ st: {} }), '');
  assert.equal(H.srvBusy({ st: {}, busy: true }), '회의');
  assert.equal(H.srvBusy({ st: { pending: { market: 'KRW-XRP' } } }), '결재');
  assert.equal(H.srvBusy({ st: {}, waitIn: true, busy: true }), '대기');
  assert.equal(H.srvBusy({ st: { orderIntents: [{}] }, busy: true }), '주문');
  assert.equal(H.srvBusy({ st: {}, buyN: 1 }), '주문');
  assert.equal(H.srvBusy({ st: {}, broker: { busy: () => true } }), '주문');
  assert.equal(H.srvBusy({ get st() { throw new Error('x'); } }), '주문', '모르면 바쁨');
  assert.equal(H.legacyReloadGo(true, '', 0), 'go');
  assert.equal(H.legacyReloadGo(false, '회의', 60), 'wait');
  assert.equal(H.legacyReloadGo(false, '회의', 121), 'go', '2분 넘은 회의는 기다리지 않음');
  assert.equal(H.legacyReloadGo(false, '주문', 121), 'wait', '주문 도중엔 2분 넘어도 기다림 (예전엔 새로고침)');
  assert.equal(H.legacyReloadGo(false, '', 500), 'wait', '결과 모르는 주문');
  assert.equal(H.legacyReloadGo(false, '대기', 1801), 'give');
  const src = read('app/js/srvhost.js');
  assert.match(src, /sl\.v = String\(ver\(\) \|\| ''\)\.slice\(0, 24\); sl\.bz = srvBusy\(engine\);/);
  assert.match(src, /v: String\(ver\(\) \|\| ''\)\.slice\(0, 24\), bz: srvBusy\(engine\), \/\/ 🔄 v228\.35/);
  assert.doesNotMatch(src, /api\.idle\(\) \|\| n > 120/, '예전 2분 강제 새로고침 없음');
});

test('연결 사건·파일·판 번호', () => {
  const vw = read('app/js/viewer.js');
  for (const ev of ['online', 'pageshow', 'focus']) assert.match(vw, new RegExp(`addEventListener\\?\\.\\('${ev}', \\(\\) => back\\('${ev}'\\)\\)`));
  assert.match(vw, /if \(gap > 5e3\) \{ woke\(t0\); link\.resume\('gap'\); \}/);
  assert.match(read('app/js/srvlink.js'), /vis\(\) \{ if \(hidden\(\)\) api\.sleep\(\); else api\.resume\('vis'\); \}/);
  assert.ok(read('app/sw.js').includes("'js/srvupd.js'"));
  assert.match(read('app/style.css'), /\.chip\.srvchip\.srv-blue/);
  const rm = read('app/README.md');
  assert.ok(rm.indexOf('## v228.35 🔄 앱 복귀 즉시 재연결 · 서버 업데이트는 회의 끝나고') > 0);
  assert.ok(rm.indexOf('## v228.35') < rm.indexOf('## v228.30'));
  assert.equal(APP_V, 'v228.205');
  assert.ok(!/sk-ant|relayKey/.test(read('app/js/srvupd.js')), '키 없음');
});
