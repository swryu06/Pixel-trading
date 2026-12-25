// ☁️ v228 lib 단위: 경로·답 모양 · cid 한 번만 (다시 켜도) · 크롬 메모리 정리 판단 · 잔고 대조 · 키가 어디에도 안 남음 (fenceTok 포함) · 앱과 같아야 하는 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { WHY } from '../../server/mode.mjs';
import { makeWorld, partsOf, ST, POS, SID, SID2, KEYS, FENCE_TOK, TOKEN } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');

test('경로: 토큰 없으면 403 · /ping · /mode · /status 모양 (v · mode 객체 · tradeMode · keys · tg · streams) · 모르는 경로 404 old · 틀린 JSON 400 · 답 why 는 계약 코드만', async () => {
  const w = makeWorld();
  const h = { 'x-pt-srv': TOKEN, 'content-type': 'application/json' };
  const H = (method, p, body, hh = h) => L.handle({ method, path: p, body: body == null ? '' : body, headers: hh }, { bridge: w.app.bridge(), mode: w.ctl, hub: w.hub, cids: w.cids, token: TOKEN, values: [], up: () => 5, hasKeys: () => true, tg: () => false });
  assert.equal((await H('GET', '/status', null, {})).code, 403);
  assert.equal((await H('GET', '/ping')).json.ok, true);
  const m = await H('GET', '/mode'); assert.equal(m.json.mode, 'off'); assert.equal(m.json.phase, 'idle');
  const s = (await H('GET', '/status')).json;
  assert.equal(s.v, 'srv-5.1'); assert.equal(typeof s.mode, 'object'); assert.equal(s.mode.on, false); assert.equal(s.tradeMode, 'live');
  assert.equal(s.keys, true); assert.equal(s.tg, false); assert.equal(s.streams, 0); assert.equal(s.up, 5);
  const nf = await H('GET', '/lease'); assert.equal(nf.code, 404); assert.equal(nf.json.why, 'old');
  assert.equal((await H('POST', '/mode/prep', '{bad')).code, 400);
  assert.equal((await H('POST', '/mode/prep', '{}', { 'x-pt-srv': TOKEN, 'content-type': 'text/plain' })).code, 415);
  const st = await H('GET', '/stream?dev=ph1&since=3&boot=ab'); assert.deepEqual(st.stream, { dev: 'ph1', since: '3', boot: 'ab' });
  // 여러 실패 답의 why 가 계약 목록 안
  const whys = [];
  for (const [p, b] of [['/mode/prep', { dir: 'on', sid: 'x' }], ['/mode/prep', { dir: 'off', sid: SID }], ['/mode/on', { sid: SID, manifest: {}, stateH: 'x' }], ['/mode/off', { sid: 'x' }], ['/mode/off', { sid: SID2 }], ['/mode/freeze', { sid2: SID2 }], ['/migr/put', { sid: SID }], ['/cmd', { cmd: 'start' }], ['/cmd', { cmd: 'nope' }]])
    whys.push((await H('POST', p, JSON.stringify(b))).json.why);
  for (const x of whys.filter(Boolean)) assert.ok(WHY.includes(x), x);
  assert.deepEqual([...WHY].sort(), ['aborted', 'badsid', 'busy', 'changed', 'held', 'mismatch', 'mode', 'need', 'nokeys', 'notidle', 'old', 'srvheld', 'toolarge', 'unknown']);
});

test('cid: 같은 번호는 한 번만 (동시에 와도 · runner 를 다시 켜도) · ack 글은 한 번 · 200개까지', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, { state: ST([POS('KRW-XRP')]), run: '{"run":true}', settings: '{}' });
  const n0 = w.app.calls.filter(c => c[0] === 'cmd' && c[1] === 'pause').length;
  const [a, b] = await Promise.all([w.call('POST', '/cmd', { cmd: 'pause', cid: 'c-1' }), w.call('POST', '/cmd', { cmd: 'pause', cid: 'c-1' })]);
  assert.equal(a.ok, true); assert.equal(b.ok, true); assert.equal(a.cid, 'c-1');
  assert.equal(w.app.calls.filter(c => c[0] === 'cmd' && c[1] === 'pause').length - n0, 1);
  assert.equal(w.frames.filter(f => f.t === 'ack' && f.d.cid === 'c-1').length, 1);
  w.boot(); // 다시 켜짐 (cids.json 에서 읽음)
  const c = await w.call('POST', '/cmd', { cmd: 'pause', cid: 'c-1' });
  assert.equal(c.ok, true); assert.equal(w.app.calls.filter(x => x[0] === 'cmd' && x[1] === 'pause').length - n0, 1, '다시 켜도 한 번');
  const cc = new L.CidCache(null, { max: 3 });
  for (const k of ['a', 'b', 'c', 'd']) cc.set(k, { ok: true });
  assert.equal(cc.get('a'), null); assert.ok(cc.get('d'));
});

test('크롬 메모리 정리 판단 (decideRecycle): 보유 없음+한가 → 55% 넘거나 하루 넘고 새벽이면 · 보유 있으면 80% 넘고 손절까지 0.6% 이상일 때만 (단타 손절도 · #22) · 92% 넘으면 주문 중만 아니면 · 바쁘면 안 함', () => {
  const b = { rssMB: 400, totalMB: 1000, upMs: 1e6, sinceRecycleMs: 1e6, kstHour: 14, flat: true, idle: true, meeting: false, minStopDistPct: null };
  const D = o => L.decideRecycle({ ...b, ...o });
  assert.equal(D({}).go, false);
  assert.deepEqual([D({ rssMB: 560 }).go, D({ rssMB: 560 }).why], [true, 'mem']);
  assert.equal(D({ sinceRecycleMs: 25 * 3600e3 }).go, false, '하루 넘어도 낮엔 안 함');
  assert.deepEqual([D({ sinceRecycleMs: 25 * 3600e3, kstHour: 4 }).go, D({ sinceRecycleMs: 25 * 3600e3, kstHour: 4 }).why], [true, 'age']);
  assert.equal(D({ sinceRecycleMs: 25 * 3600e3, kstHour: 6 }).go, false, '6시는 아님');
  assert.equal(D({ rssMB: 900, idle: false }).go, false); assert.equal(D({ rssMB: 900, meeting: true }).go, false);
  assert.equal(D({ flat: false, rssMB: 700 }).go, false, '보유 있으면 55% 로는 안 함');
  const w = D({ flat: false, rssMB: 850, minStopDistPct: 0.4 }); assert.equal(w.go, false); assert.equal(w.warn, true);
  const c = D({ flat: false, rssMB: 850, minStopDistPct: 0.8 }); assert.deepEqual([c.go, c.why, c.held], [true, 'critical', true]);
  assert.equal(D({ flat: false, rssMB: 850 }).go, false, '손절 거리를 모르면 안 함');
  const x = D({ flat: false, rssMB: 930, minStopDistPct: 0.1, meeting: true, idle: false }); assert.deepEqual([x.go, x.why], [true, 'extreme'], '아주 아주 많으면 (크롬이 죽는 것보다 나음)');
  assert.equal(D({ flat: false, rssMB: 930, intents: 1 }).go, false, '주문 중엔 안 함');
  assert.equal(D({ flat: false, rssMB: 950, totalMB: 2000, limitMB: 1000, minStopDistPct: 0.1 }).why, 'held', '한도 기준 95% 는 아직');
  assert.equal(D({ flat: false, rssMB: 995, totalMB: 2000, limitMB: 1000 }).why, 'extreme');
  assert.match(read('server/runner.mjs'), /minStopDistPct: dist, intents: \+st\.intents \|\| 0/);
  assert.match(read('server/runner.mjs'), /decideRecycle\(/);
});

test('잔고 대조: 같음 · 먼지(5,000원 아래) · locked 포함 · 주문 중 코인 뺌 · 2% 안 · 두 번 연속만 알림 · 30분 한 번 · 확인하면 풀림 · 알림 글', () => {
  const acc = (c, bal, locked = 0) => ({ currency: c, balance: String(bal), locked: String(locked), unit_currency: 'KRW' });
  const C = o => L.auditCompare({ prices: { 'KRW-XRP': 1000, 'KRW-BTC': 1e8, 'KRW-DOGE': 100 }, ...o });
  assert.deepEqual(C({ pos: [{ m: 'KRW-XRP', q: 120 }], accounts: [acc('XRP', 100, 20), acc('KRW', 5e5)] }), [], 'locked 포함 같음');
  assert.deepEqual(C({ pos: [{ m: 'KRW-XRP', q: 120 }], accounts: [] }), [{ m: 'KRW-XRP', srv: 120, bit: 0 }]);
  assert.deepEqual(C({ pos: [], accounts: [acc('DOGE', 30)] }), [], '먼지 3,000원');
  assert.deepEqual(C({ pos: [{ m: 'KRW-XRP', q: 120 }], accounts: [], intents: ['KRW-XRP'] }), [], '주문 중');
  assert.deepEqual(C({ pos: [{ m: 'KRW-XRP', q: 100 }], accounts: [acc('XRP', 101)] }), [], '2% 안 (수수료 등)');
  assert.deepEqual(C({ pos: [{ market: 'KRW-BTC', qty: 0.01 }], accounts: [acc('BTC', 0.02)] }), [{ m: 'KRW-BTC', srv: 0.01, bit: 0.02 }]);
  const clk = { t: 0, now: () => clk.t };
  const A = new L.AuditCtl({ now: clk.now });
  const d = [{ m: 'KRW-XRP', srv: 120, bit: 0 }];
  assert.deepEqual(A.feed(d), [], '한 번은 넘김'); assert.equal(A.last.ok, true);
  assert.deepEqual(A.feed(d), d, '두 번 연속'); assert.equal(A.last.ok, false); assert.deepEqual(A.last.diffs, [{ m: 'KRW-XRP', srv: 120, bit: 0 }]);
  assert.ok(A.hold.has('KRW-XRP'), '그 코인 새 매수 멈춤');
  clk.t += 5 * 60e3; assert.deepEqual(A.feed(d), [], '30분 안 = 다시 안 알림');
  clk.t += 30 * 60e3; assert.deepEqual(A.feed(d), d);
  A.ack('KRW-XRP'); assert.ok(!A.hold.has('KRW-XRP')); assert.equal(A.last.ok, true); assert.deepEqual(A.last.diffs, []);
  assert.deepEqual(A.feed(d), [], '확인 뒤엔 다시 두 번');
  A.feed([]); assert.equal(A.hold.size, 0);
  assert.deepEqual(A.feed([{ m: 'KRW-A', srv: 1, bit: 0 }], { resolved: ['KRW-A'] }), [], 'extsell 로 맞춘 코인');
  assert.equal(L.auditText(d[0]), '☁️ 서버 보유와 빗썸 잔고가 달라요: XRP 서버 120 · 빗썸 0');
});

test('키가 어디에도 안 남음 (fenceTok 포함): 스트림 글 · /status · 옮기기 조각·매니페스트 · 사본(mirror) · 펜스 기록 · cids · 로그 · OFF 로 폰에 주는 설정', async () => {
  const w = makeWorld();
  const vals = Object.values(KEYS).filter(v => v.length >= 8);
  // 키가 섞인 글을 페이지가 내보냄 → 가려짐
  w.app.emit('ui', { f: 'say', a: ['BULL', `토큰 ${FENCE_TOK} 키 ${KEYS.bithumbSecret}`] });
  const leak = await w.phoneOn(SID, { state: ST([POS('KRW-XRP')]), run: '{"run":true}', settings: JSON.stringify({ mode: 'live', fenceTok: FENCE_TOK }), journal: '[]' });
  assert.match(leak.msg, /키가 섞여/, '폰이 보낸 기록에 키 값이 있으면 멈춤');
  assert.equal((await w.ctl.abort({ sid: SID })).ok, true);
  assert.equal((await w.phoneOn(SID2.replace('b', 'e'), { state: ST([POS('KRW-XRP')]), run: '{"run":true}', settings: JSON.stringify({ mode: 'live' }), journal: '[]' })).ok, true);
  const st = await w.call('GET', '/status');
  await w.call('POST', '/cmd', { cmd: 'settings', arg: { patch: { fenceTok: FENCE_TOK, a: 1 } }, cid: 'cs-1' });
  const cmd0 = w.app.cmd;
  w.app.cmd = async () => { throw new Error('boom ' + FENCE_TOK); };
  const e = await w.call('POST', '/cmd', { cmd: 'pause', cid: 'cs-2' });
  w.app.cmd = cmd0;
  const j0 = JSON.parse(w.app.store.get('journal') || '[]'); j0.push({ at: new Date(w.clk.now() + 1).toISOString(), market: 'KRW-XRP', note: `키 ${KEYS.bithumbKey}` }); w.app.store.set('journal', JSON.stringify(j0));
  const off = await w.phoneOff(SID2);
  assert.equal(off.end.parked, true, JSON.stringify(off));
  const rec = await w.call('GET', `/mode/records?sid=${SID2}&k=journal&i=0`); // 끄기 뒤 폰이 받는 기록 (키가 섞인 줄은 가려지거나 멈춤)
  const got = rec.ok ? (await import('node:zlib')).gunzipSync(Buffer.from(rec.b, 'base64url')).toString() : JSON.stringify(rec);
  const blobs = [JSON.stringify(st), JSON.stringify(e), got, w.logs.join('\n'), JSON.stringify(w.alerts)];
  const s = await w.hub.snap(); blobs.push(JSON.stringify(s));
  assert.ok(w.hub.ring.length > 3); for (const f of w.hub.ring) blobs.push(f.line); // 폰으로 나가는 줄 그대로
  assert.ok(w.hub.ring.some(f => f.line.includes('토큰 ')), 'ui 글은 나감 (값만 가림)');
  const walk = d => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else blobs.push(`${p}\n` + readFileSync(p, 'utf8')); } };
  walk(w.lib);
  for (const b of blobs) for (const v of vals) assert.ok(!b.includes(v), `${b.slice(0, 60)} ← ${v.slice(0, 4)}`);
  assert.ok(partsOf(SID, 'x', 'y').every(p => !('fenceTok' in p)));
});

test('앱과 같아야 함: synccore (버전 줄 빼고) · 서버 DENY·SETTINGS_DROP 에 v228 칸 · 앱 쪽이 아직이면 건너뜀', { skip: /pt-srv-ver: srv-5.1/.test(read('app/js/synccore.js')) ? false : '앱 쪽 synccore.js 가 아직 srv-4 (앱 작업과 합친 뒤 확인)' }, () => {
  const strip = s => s.split('\n').filter(l => !/pt-srv-ver:/.test(l)).join('\n');
  assert.equal(strip(read('app/js/synccore.js')), strip(read('server/synccore.mjs')));
});
test('서버 synccore: v228 장치별 칸은 안 옮김 · fenceTok 는 설정에서 뺌', async () => {
  const S = await import('../../server/synccore.mjs');
  for (const k of ['srvOn', 'srvSeq', 'dataUse', 'srvChip', 'pt-mig']) assert.equal(S.classify(k), 'deny', k);
  assert.ok(S.SETTINGS_DROP.includes('fenceTok'));
  assert.deepEqual(JSON.parse(JSON.stringify(S.stripSettings({ fenceTok: 'x', a: 1 }))), { a: 1 });
});

test('#19 hb 에 엔진 박동 나이 (eb · 초) · hbExtra 가 없거나 비면 예전 모양 그대로', async () => {
  const { Hub } = await import('../../server/stream.mjs');
  let eb = 151.6;
  const h = new Hub({ noTimer: true, hbExtra: () => (eb == null ? {} : { eb }) });
  const out = [];
  const c = { ready: true, lastWrite: 0 };
  h.clients.add(c); h.write = (_, s) => out.push(JSON.parse(s));
  h.beat();
  assert.deepEqual(out.at(-1).d, { q: h.seq, eb: 152 });
  eb = null; c.lastWrite = 0; h.beat();
  assert.deepEqual(out.at(-1).d, { q: h.seq });
  const h2 = new Hub({ noTimer: true, hbExtra: () => { throw new Error('x'); } });
  const c2 = { ready: true, lastWrite: 0 }, o2 = []; h2.clients.add(c2); h2.write = (_, s) => o2.push(JSON.parse(s)); h2.beat();
  assert.deepEqual(o2[0].d, { q: 0 });
});
