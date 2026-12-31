// ☁️ v228 z2회차: 강제로 꺼진 뒤 다시 깔기 (서버가 빗썸으로 직접 확인 · flatchk) · 켜기를 확정한 적 없는 서버 다시 깔기 · PT_SRV_EMPTY
import test from 'node:test';
import assert from 'node:assert/strict';
import { unlinkSync, existsSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { makeWorld, ST, POS, SID } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const SH = readFileSync(path.join(ROOT, 'relay/srv-install.sh'), 'utf8');
const items = (pos = []) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live' }) });
async function forcedWithCoin() {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  w.app.bit.bal['KRW-XRP'] = 100;
  unlinkSync(w.flag); await w.ctl.tick();
  return w;
}

test('☁️ z2: 강제 꺼짐 + 서버 코인을 🆘·빗썸 앱으로 팖 (장부는 낡음) → flatchk 가 빗썸으로 확인 → ok · 쉼 · 보유 0 으로 적음', async () => {
  const w = await forcedWithCoin();
  let r = await w.call('POST', '/cmd', { cmd: 'flatchk' });
  assert.equal(r.ok, false, '빗썸에 아직 있음'); assert.deepEqual(r.held, ['KRW-XRP']);
  assert.equal(w.ctl.m.forced, true);
  w.app.bit.bal['KRW-XRP'] = 0;
  r = await w.call('POST', '/cmd', { cmd: 'flatchk' });
  assert.equal(r.ok, true, JSON.stringify(r));
  const mj = JSON.parse(readFileSync(path.join(w.lib, 'mode.json'), 'utf8'));
  assert.equal(mj.forced, false); assert.equal(mj.held, 0); assert.equal(mj.parked, true);
  assert.ok(!existsSync(w.flag), '펜스는 그대로 꺼짐');
  assert.deepEqual(w.app.state().positions.map(p => p.market), ['KRW-XRP'], '장부는 안 건드림 (다시 깔기가 지움)');
});

test('☁️ z2: flatchk 는 서버 안에서만 · 켜져 있거나 확인 실패면 ok 아님', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  let r = await w.call('POST', '/cmd', { cmd: 'flatchk' });
  assert.equal(r.ok, false, '켜짐 → 안 함');
  const x = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"flatchk"}', headers: { 'x-pt-srv': 'tok-0123456789abcdef', 'content-type': 'application/json', 'x-forwarded-for': '1.2.3.4' } }, { bridge: w.app.bridge(), mode: w.ctl, token: 'tok-0123456789abcdef', values: [] });
  assert.equal(x.code, 403, 'Caddy 를 거친 요청은 거절');
  const w2 = await forcedWithCoin();
  w2.app.bit.bal['KRW-XRP'] = 0; w2.app.fail.verify = true;
  r = await w2.call('POST', '/cmd', { cmd: 'flatchk' });
  assert.equal(r.ok, false, '빗썸 확인 실패 = 모름'); assert.equal(w2.ctl.m.forced, true);
});

// srv-install.sh 의 node 판단 (install.test.mjs 와 같은 방식)
const js = (() => { const a = '$NH node -e \'', i = SH.indexOf(a); const j = SH.indexOf("' 2>/dev/null) || WHY=unknown", i); return SH.slice(i + a.length, j); })();
const T = (j, { rc = 0, m, empty = '' } = {}) => {
  const D = mkdtempSync(path.join(tmpdir(), 'chk2-')), mj = path.join(D, 'mode.json');
  if (m !== undefined) writeFileSync(mj, JSON.stringify(m));
  const r = spawnSync(process.execPath, ['-e', js], { input: j == null ? '' : JSON.stringify(j), env: { PT_ON: '0', PT_LG: '0', PT_RC: String(rc), PT_LEASE: path.join(D, 'no'), PT_MJ: mj, PT_EMPTY: empty } });
  assert.equal(r.status, 0, String(r.stderr)); return String(r.stdout);
};
test('🧰 z2: 켜기를 확정한 적 없는 서버 (prep 이 fresh:1 · arming/idle) → 앱 고장·꺼짐이어도 다시 깔기 진행 · 확정 뒤엔 fresh 없음', async () => {
  for (const phase of ['arming', 'idle']) {
    const m = { mode: 'off', sid: 'S1abc', dev: 'd1', phase, fresh: 1 };
    assert.equal(T({ ok: false, err: '앱 준비 중' }, { m }), '', phase + ' 앱 준비 안 됨');
    assert.equal(T(null, { rc: 28, m }), '', phase + ' 답 늦음');
    assert.equal(T(null, { rc: 7, m }), '', phase + ' 꺼짐');
    assert.equal(T(null, { rc: 7, m: { ...m, forced: true } }), 'held', phase + ' 강제 꺼짐은 그대로');
    assert.equal(T({ ok: true, positions: [{ m: 'KRW-XRP' }], intents: 0 }, { m }), 'held', '앱이 답하면 장부가 먼저');
  }
  assert.equal(T(null, { rc: 7, m: { mode: 'off', sid: 'S1abc', phase: 'arming' } }), 'held', 'fresh 표시 없는 준비 중 → 멈춤');
  assert.equal(T(null, { rc: 7, m: { mode: 'on', sid: 'S1abc', phase: 'idle', fresh: 1 } }), 'held');
  // 진짜 ModeCtl: 준비(prep) 뒤 넣기(adopt) 실패 → fresh 1 · 다시 켜짐(boot) 뒤에도 · 확정(commitOn) 뒤엔 지워짐
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items(), { skipCommit: true })).ok, true);
  const mj = () => JSON.parse(readFileSync(path.join(w.lib, 'mode.json'), 'utf8'));
  assert.equal(mj().fresh, 1); assert.equal(mj().phase, 'arming');
  assert.equal(T({ ok: false }, { m: mj() }), '');
  w.boot();
  assert.equal(mj().phase, 'idle'); assert.equal(mj().fresh, 1);
  assert.equal(T(null, { rc: 7, m: mj() }), '');
  const w2 = makeWorld();
  assert.equal((await w2.phoneOn(SID, items())).ok, true);
  assert.equal(JSON.parse(readFileSync(path.join(w2.lib, 'mode.json'), 'utf8')).fresh, null, '켜기 확정 → fresh 지움');
  unlinkSync(w2.flag); await w2.ctl.tick();
  assert.equal(T(null, { rc: 7, m: JSON.parse(readFileSync(path.join(w2.lib, 'mode.json'), 'utf8')) }), 'held', '켜진 뒤 강제 꺼짐 → 멈춤');
});
test('🧰 z2: PT_SRV_EMPTY=1 (대표님이 빗썸 앱에서 직접 확인) → 꺼짐 · 쉼(idle) 의 held 만 진행 · 끄는 중·켜짐·모름은 그대로 멈춤', () => {
  const F = { mode: 'off', sid: 'S1abc', phase: 'idle', forced: true, held: -1 };
  assert.equal(T({ ok: false }, { m: F }), 'held');
  assert.equal(T({ ok: false }, { m: F, empty: '1' }), '');
  assert.equal(T({ ok: true, positions: [{ m: 'KRW-XRP' }], intents: 0 }, { m: F, empty: '1' }), '');
  assert.equal(T(null, { rc: 7, m: { mode: 'off', phase: 'flatten', sid: 'S1abc' }, empty: '1' }), 'held', '끄는 중');
  assert.equal(T(null, { rc: 7, m: { mode: 'on', phase: 'idle', sid: 'S1abc' }, empty: '1' }), 'held');
  assert.equal(T(null, { rc: 7, m: { ...F, unknown: true }, empty: '1' }), 'held');
  assert.equal(T(null, { rc: 7, m: { mode: 'off', phase: 'idle', sid: 'S1abc', parked: true, held: 2, intents: 0 }, empty: '1' }), 'down', 'down 은 바꾸지 않음');
  assert.match(SH, /PT_EMPTY="\$\{PT_SRV_EMPTY:-\}"/);
  assert.match(SH, /sudo env PT_SRV_EMPTY=1 bash/);
});

// srv_flatchk 셸 함수 그대로 (주소만 가짜 runner 로)
async function fakeCmd(body) {
  const hits = [];
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d).on('end', () => { hits.push([req.url, req.headers['x-pt-srv'], b]); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, hits, close: () => srv.close() };
}
const fn = (() => { const i = SH.indexOf('srv_flatchk() {'); const j = SH.indexOf('\n}\n', i); return SH.slice(i, j + 3); })();
async function runChk(body, why = 'held') {
  const F = await fakeCmd(body);
  const D = mkdtempSync(path.join(tmpdir(), 'fc-')); mkdirSync(path.join(D, 'fence'));
  const sc = `NH=''; FDIR='${D}/fence'; WHY=${why}; FLAT_HELD=''; FLAT_MSG=''\n${fn.replace('http://127.0.0.1:8790', F.url).replace('/etc/pt-srv/srv-token', D + '/tok')}\nsrv_flatchk\necho "WHY=[$WHY] H=[$FLAT_HELD] M=[$FLAT_MSG]"`;
  writeFileSync(path.join(D, 'tok'), 'tok-1');
  try { const r = await promisify(execFile)('sh', ['-c', sc]); return { out: r.stdout, hits: F.hits }; } finally { F.close(); }
}
test('🧰 z2: srv_flatchk (셸) → ok 면 WHY 비움 · 코인 남음이면 코인 이름 · held 가 아니면 부르지 않음', async () => {
  let r = await runChk({ ok: true, held: [], msg: '' });
  assert.match(r.out, /WHY=\[\]/); assert.equal(r.hits.length, 1);
  assert.equal(r.hits[0][0], '/cmd'); assert.equal(r.hits[0][1], 'tok-1'); assert.deepEqual(JSON.parse(r.hits[0][2]), { cmd: 'flatchk' });
  r = await runChk({ ok: false, held: ['KRW-XRP', 'KRW-SOL'], msg: '서버에 예전에 산 코인' });
  assert.match(r.out, /WHY=\[held\] H=\[XRP,SOL\]/);
  r = await runChk({ ok: true }, 'down');
  assert.match(r.out, /WHY=\[down\]/); assert.equal(r.hits.length, 0);
  assert.match(SH, /srv_check\n  srv_flatchk\n/);
});
