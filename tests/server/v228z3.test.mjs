// ☁️ v228 z3회차 (서버): 강제 꺼짐 뒤 🆘 매도로 낡은 장부 맞추기(extsell · 주문 없음) · 크롬이 기록을 잃었나 비교(savedAt) · 다시 깔기 안내
import test from 'node:test';
import assert from 'node:assert/strict';
import { unlinkSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { makeWorld, ST, POS, SID } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const items = (pos = []) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live' }) });

test('☁️ z3: 강제 꺼짐(pt-fence off --force) 뒤 폰 🆘 매도 보고(extsell) → 서버 장부만 맞춤 (전엔 mode 로 거절 → 장부가 영영 낡음) · flatchk ok', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  w.app.bit.bal['KRW-XRP'] = 100;
  unlinkSync(w.flag); await w.ctl.tick();
  assert.equal(w.ctl.m.forced, true); assert.equal(w.ctl.bookFix(), true);
  w.app.bit.bal['KRW-XRP'] = 0; // 폰 🆘 가 팖
  const sells0 = w.app.bit.sells.length;
  const r = await w.call('POST', '/cmd', { cmd: 'extsell', arg: { m: 'KRW-XRP', uuid: 'u-1' } });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(w.app.state().positions, [], '장부에서 닫힘');
  assert.equal(w.app.bit.sells.length, sells0, '주문은 안 냄');
  const f = await w.call('POST', '/cmd', { cmd: 'flatchk' });
  assert.equal(f.ok, true, JSON.stringify(f));
  // 매수 명령은 여전히 꺼짐이면 거절
  const b = await w.call('POST', '/cmd', { cmd: 'auto', arg: { on: true } });
  assert.equal(b.ok, false); assert.equal(b.why, 'mode');
  const s = await w.call('POST', '/cmd', { cmd: 'sell', arg: { m: 'KRW-XRP' } });
  assert.equal(s.ok, false, '꺼짐에서 서버 매도(주문)는 안 함'); assert.equal(s.why, 'mode');
});

test('☁️ z3: 깨끗한 꺼짐(쉼 · 보유 0 확인)·처음 서버에는 extsell 도 거절 (폰이 주인 · 서버 장부를 건드릴 일 없음)', async () => {
  const w = makeWorld();
  assert.equal(w.ctl.bookFix(), false);
  const r = await w.call('POST', '/cmd', { cmd: 'extsell', arg: { m: 'KRW-XRP' } });
  assert.equal(r.ok, false); assert.equal(r.why, 'mode');
});

test('☁️ z3: 강제 꺼짐 뒤 Caddy 🆘 기록(sos-pending) 도 꺼진 채 맞춤 (applySos)', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-ADA', 100, 100)] });
  unlinkSync(w.flag); await w.ctl.tick();
  w.ctl.sosAdd({ fb: 'fb-1', m: 'KRW-ADA', at: Date.now(), uuid: 'u-9' });
  assert.equal(await w.ctl.applySos(), 0);
  assert.deepEqual(w.app.state().positions, []);
});

test('☁️ z3: mirrorNewer — 앱 state 에 savedAt 이 있으면 보유가 있어도 사본이 더 새것이면 되살림 (사고 잃음 · 팔고 잃음)', () => {
  const p = m => ({ market: m, qty: 1, entry: 100, stop: 90 });
  // 산 것을 잃음: 사본 [BTC, XRP] (새것) · 크롬 디스크 [BTC] (옛것)
  assert.equal(L.mirrorNewer({ positions: [p('KRW-BTC')], savedAt: 1000 }, { positions: [p('KRW-BTC'), p('KRW-XRP')], savedAt: 2000 }), true);
  // 판 것을 잃음: 사본 [BTC] · 크롬 [BTC, ETH] (유령)
  assert.equal(L.mirrorNewer({ positions: [p('KRW-BTC'), p('KRW-ETH')], savedAt: 1000 }, { positions: [p('KRW-BTC')], savedAt: 1500 }), true);
  // 크롬이 더 새것 (사본 쓰기 전에 저장) → 그대로
  assert.equal(L.mirrorNewer({ positions: [], savedAt: 3000 }, { positions: [p('KRW-XRP')], savedAt: 2000 }), false);
  assert.equal(L.mirrorNewer({ positions: [], savedAt: 2000 }, { positions: [p('KRW-XRP')], savedAt: 2000 }), false);
  // 앱 state 없음 → 사본
  assert.equal(L.mirrorNewer(null, { positions: [] }), true);
  assert.equal(L.mirrorNewer({ positions: [] }, null), false);
  // 둘 다 시각 없음 (예전 앱): 예전처럼 앱 0 개 · 사본 보유 있음일 때만
  assert.equal(L.mirrorNewer({ positions: [] }, { positions: [p('KRW-XRP')] }), true);
  assert.equal(L.mirrorNewer({ positions: [p('KRW-BTC')] }, { positions: [p('KRW-BTC'), p('KRW-XRP')] }), false);
  // ISO 시각도
  assert.equal(L.mirrorNewer({ savedAt: '2026-12-25T00:00:00Z' }, { savedAt: '2026-12-25T00:00:01Z' }), true);
  // runner 가 이 판단을 씀
  const R = readFileSync(path.join(ROOT, 'server/runner.mjs'), 'utf8');
  assert.match(R, /const older = mirrorNewer\(a, m(, bootAt)?\)/);
});

test('☁️ z3: 다시 깔기 — 빗썸 확인에서 코인이 남았다고 나와도 (대표님 것과 구별 못 함) PT_SRV_EMPTY=1 길을 알려 줌 · 켜기 거절 글도 같은 길', async () => {
  const SH = readFileSync(path.join(ROOT, 'relay/srv-install.sh'), 'utf8');
  const i = SH.indexOf('if [ -n "$FLAT_HELD" ]'), j = SH.indexOf('else', i);
  assert.ok(i > 0 && j > i);
  assert.match(SH.slice(i, j), /PT_SRV_EMPTY=1/);
  const { MSG } = await import('../../server/mode.mjs').then(m => ({ MSG: m.no('srvheld').msg }));
  assert.match(MSG, /PT_SRV_EMPTY=1/);
});
