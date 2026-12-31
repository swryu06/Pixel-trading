// ☁️ v228 z1회차: 켜기는 서버도 0 개일 때만 (pt-fence off --force · 다시 확인에서 코인 남음 뒤 켜기가 서버 코인 기록을 지우지 않게)
import test from 'node:test';
import assert from 'node:assert/strict';
import { unlinkSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { makeWorld, ST, POS, SID, SID2 } from './harness.mjs';

const items = (pos = []) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live' }) });
const SID3 = 'cccccccccccccccc';
// 켜고 → 서버가 XRP 100개(1만원) 삼 → sudo pt-fence off --force
async function forcedWithCoin() {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  w.app.bit.bal['KRW-XRP'] = 100;
  unlinkSync(w.flag); await w.ctl.tick();
  return w;
}

test('☁️ z1: 강제로 꺼진 서버에 코인이 남음 → 다시 켜기 거절 (srvheld) · 서버 장부·빗썸 그대로 · /srv/mode 는 보유 모름(-1)', async () => {
  const w = await forcedWithCoin();
  const s = w.ctl.summary();
  assert.equal(s.on, false); assert.equal(s.forced, true);
  assert.equal(s.held, -1, '강제로 꺼짐 = 서버 보유를 모름 (0 이라고 하지 않음)');
  assert.equal(s.intents, -1);
  const r = await w.phoneOn(SID2, items());
  assert.equal(r.ok, false); assert.equal(r.why, 'srvheld');
  assert.match(r.msg, /서버에 예전에 산 코인/);
  assert.deepEqual(r.markets, ['KRW-XRP']);
  assert.deepEqual(w.app.state().positions.map(p => p.market), ['KRW-XRP'], '서버 장부 그대로');
  assert.ok(!existsSync(w.flag), '펜스 안 켬');
  assert.equal(w.ctl.m.phase, 'idle'); assert.equal(w.ctl.m.forced, true, '거절해도 강제 꺼짐 표시 그대로');
  assert.equal(w.app.calls.filter(c => c[0] === 'adopt').length, 1, '두 번째 adopt(장부 바꾸기) 없음');
  // mode.json 에도 held -1 (설치 판단·다시 켜짐용)
  const mj = JSON.parse(readFileSync(path.join(w.lib, 'mode.json'), 'utf8'));
  assert.equal(mj.held, -1); assert.equal(mj.forced, true);
});

test('☁️ z1: 대표님이 🆘·빗썸 앱으로 판 뒤 (빗썸 잔고 0) → 다시 켜기 됨 · 장부의 남은 기록은 0 개로 · 강제 꺼짐 표시 지움', async () => {
  const w = await forcedWithCoin();
  assert.equal((await w.phoneOn(SID2, items())).why, 'srvheld');
  w.app.bit.bal['KRW-XRP'] = 0; // 빗썸 앱에서 팜
  const r = await w.phoneOn(SID3, items());
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.mode, 'on');
  assert.deepEqual(w.app.state().positions, []);
  assert.equal(w.ctl.m.forced, false); assert.ok(existsSync(w.flag));
  assert.ok(w.app.calls.some(c => c[0] === 'offVerify' && c[2] === 'bithumb'), '빗썸으로 확인함');
});

test('☁️ z1: 먼지(5천원 아래)만 남음 → 켜기 됨 · 빗썸 미체결 주문이 남음 → 거절', async () => {
  let w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 5, 100)] });
  unlinkSync(w.flag); await w.ctl.tick();
  assert.equal((await w.phoneOn(SID2, items())).ok, true, '먼지는 못 팖 → 막지 않음');
  w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-SOL', 1, 100)] });
  w.app.bit.waits.push({ uuid: 'u1', market: 'KRW-SOL', side: 'bid' });
  unlinkSync(w.flag); await w.ctl.tick();
  const r = await w.phoneOn(SID2, items());
  assert.equal(r.why, 'srvheld'); assert.deepEqual(r.markets, ['KRW-SOL']);
});

test('☁️ z1: 서버 장부를 못 읽음 · 빗썸 확인 실패 → 거절 (모름 = 안 켬)', async () => {
  const w = await forcedWithCoin();
  w.app.fail.verify = true;
  let r = await w.phoneOn(SID2, items());
  assert.equal(r.why, 'srvheld'); assert.match(r.msg, /빗썸으로 확인하지 못했어요/);
  w.app.fail.verify = false;
  const op = w.app.offPos; w.app.offPos = () => { throw new Error('page crashed'); };
  r = await w.phoneOn(SID3, items());
  assert.equal(r.why, 'srvheld'); assert.match(r.msg, /서버 보유를 못 읽었어요/);
  w.app.offPos = op;
  assert.deepEqual(w.app.state().positions.map(p => p.market), ['KRW-XRP']);
});

test('☁️ z1: 끄기 다시 확인에서 코인이 남음 (held>0) → 켜기 거절 · 깨끗한 끄기 뒤에는 빗썸 확인 없이 바로', async () => {
  // 깨끗한 끄기 → 다시 켜기: 빠른 길 (빗썸 확인 안 부름)
  let w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  const off = await w.phoneOff(SID2);
  assert.equal(off.end.parked, true, JSON.stringify(off));
  const n0 = w.app.calls.filter(c => c[0] === 'offVerify').length;
  assert.equal((await w.phoneOn(SID3, items())).ok, true);
  assert.equal(w.app.calls.filter(c => c[0] === 'offVerify').length, n0, '깨끗한 끄기 뒤엔 빗썸 확인 없음');
  // 다시 확인에서 남음: mode.json held 2 · 장부는 비었지만 빗썸에 있음
  w = makeWorld();
  w.ctl.save({ mode: 'off', sid: SID, phase: 'idle', parked: false, held: 2, intents: 0, offMk: ['KRW-ADA'] });
  w.app.bit.bal['KRW-ADA'] = 1000;
  const r = await w.phoneOn(SID2, items());
  assert.equal(r.why, 'srvheld'); assert.deepEqual(r.markets, ['KRW-ADA']);
  // 다시 확인 중(needVerify) 도 같음
  w.ctl.needVerify = true; w.ctl.save({ held: -1 });
  assert.equal((await w.phoneOn(SID3, items())).why, 'srvheld');
});

test('☁️ z1: 다시 켜진 뒤(boot) 강제 꺼짐도 held -1 · commitOn 이 넣기 바로 앞에서 한 번 더 봄', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  unlinkSync(w.flag);
  w.boot(); // runner 다시 켜짐 → 비트 없음 + mode on → 강제 꺼짐
  assert.equal(w.ctl.summary().held, -1); assert.equal(w.ctl.m.forced, true);
  // prep 은 통과했는데 그사이 서버 장부에 생김 (시험용) → commitOn 이 거절
  const w2 = makeWorld();
  const p = await w2.phoneOn(SID, items(), { skipCommit: true });
  assert.equal(p.ok, true);
  w2.app.setState({ ...w2.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  const r = await w2.ctl.commitOn({ sid: SID, manifest: p.man, stateH: p.man.state });
  assert.equal(r.why, 'srvheld'); assert.ok(!existsSync(w2.flag));
  assert.deepEqual(w2.app.state().positions.map(x => x.market), ['KRW-XRP']);
});
