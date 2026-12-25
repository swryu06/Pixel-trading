// ☁️ v228 2회차 고침 (서버 쪽): 진짜 /status 로 pt-srv-stop · srv_busy · 🆘 매도가 서버 앱이 꺼진 동안 와도 장부에 꼭 맞춤 (진짜 Caddy·runner·크롬)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { srvStatus } from '../../app/js/srvhost.js';
import { World, SKIP, sleep, pos } from './v228rig.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const TOK = 'x'.repeat(32);

test('2회차: 진짜 /status (srvHost.srvStatus → lib.handle) 의 주문 기록 → pt-srv-stop 은 안 끔 · 설치(srv_check)는 held (결과 모르는 매수가 손절 없이 체결되지 않게)', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r2st-')); mkdirSync(path.join(D, 'fence'));
  writeFileSync(path.join(D, 'fence', 'mode-on'), '{}'); writeFileSync(path.join(D, 'tok'), TOK);
  const engine = { st: { positions: [], orderIntents: [{ id: 'i1', market: 'KRW-XRP', side: 'bid' }], day: {} }, cfg: { mode: 'live' }, timer: 1, equity: () => 1e6, prices: {} };
  const srv = http.createServer(async (req, res) => {
    const st = { ...srvStatus(engine, { ver: 'v228' }), proto: 2, modeOn: true };
    let body = ''; for await (const c of req) body += c;
    const r = await L.handle({ method: req.method, path: req.url, body, headers: req.headers }, { bridge: { status: async () => st }, token: TOK, values: [], hold: async () => ({ ok: true, idle: true }), /* 🔧 3회차: pt-srv-stop 이 끄기 전에 새 매수 멈춤 */ mode: { summary: () => ({ on: true, sid: 'a1b2c3d4e5f60718', phase: 'idle', step: '' }) } });
    res.writeHead(r.code, { 'content-type': 'application/json' }); res.end(JSON.stringify(r.json));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}`;
  try {
    const j = await (await fetch(url + '/status', { headers: { 'x-pt-srv': TOK } })).json();
    assert.equal(j.intents, 1, '/status 에 intents');
    const env = { PATH: process.env.PATH, PT_NOROOT: '1', PT_FLAG_DIR: path.join(D, 'fence'), PT_SRV_URL: url, PT_TOKEN_FILE: path.join(D, 'tok'), PT_SYSTEMCTL: 'echo SYSTEMCTL' };
    const run = async () => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, 'relay/pt-srv-stop')], { env }); return { code: 0, out: r.stdout }; } catch (e) { return { code: e.code, out: String(e.stdout) }; } };
    let r = await run();
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /주문 1개/);
    // srv_check 의 node 부분 (설치 스크립트 그대로) 에 같은 답: 펜스 꺼짐이어도 결과 모르는 주문 → held (다시 깔지 않음)
    const s = readFileSync(path.join(ROOT, 'relay/srv-install.sh'), 'utf8'), a = '$NH node -e \'', i = s.indexOf(a);
    const js = s.slice(i + a.length, s.indexOf("' 2>/dev/null) || WHY=unknown", i));
    const busy = spawnSync(process.execPath, ['-e', js], { input: JSON.stringify(j), env: { PT_ON: '0', PT_LG: '0', PT_RC: '0', PT_LEASE: path.join(D, 'none'), PT_MJ: path.join(D, 'none') } });
    assert.equal(String(busy.stdout), 'held');
    engine.st.orderIntents = [];
    r = await run();
    assert.equal(r.code, 0, r.out); assert.match(r.out, /보유 0 · 주문 0/); assert.match(r.out, /SYSTEMCTL stop pt-srv/);
  } finally { srv.close(); }
});

// 진짜 Caddy·runner·크롬 (v228rig): 크롬이 몇 번 죽어 다시 켜기가 늦은 동안 🆘 로 판 코인 → 페이지가 돌아오면 장부에서 빠짐 · 손절이 와도 두 번 안 팖
test('2회차: 서버 앱이 꺼진 동안(다시 켜기 늦음) 🆘 매도 → 페이지가 돌아오면 장부에서 빠짐 · 그 코인 손절이 와도 대표님 코인을 안 팖', { skip: SKIP, timeout: 200e3 }, async () => {
  const w = await new World().start({});
  try {
    const ph = w.phone();
    w.bit.bal.XRP = 1; w.bit.bal.BTC = 1;
    const r = await ph.turnOn({ positions: [pos('KRW-XRP'), pos('KRW-BTC')] });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
    w.price({ 'KRW-XRP': 100, 'KRW-BTC': 100 });
    await sleep(1500);
    writeFileSync(path.join(w.lib, 'runner.json'), JSON.stringify({ launchFails: 3 })); // 다시 켜기 24초쯤 뒤
    await w.killChrome();
    const s = await ph.order('ask', 'KRW-XRP');
    assert.equal(s.status, 201);
    w.bit.bal.XRP = 0.5; // 대표님이 따로 가진 XRP
    await w.waitFor(async () => (await w.pageInfo()).mem?.running, 90e3, 1000);
    await w.waitFor(async () => !((await w.pageInfo()).state?.positions || []).some(x => x.market === 'KRW-XRP'), 30e3, 500);
    const info = await w.pageInfo();
    assert.deepEqual((info.state?.positions || []).map(x => x.market).sort(), ['KRW-BTC'], '장부에서 XRP 빠짐');
    assert.equal((info.mem?.cmds || []).filter(c => c[0] === 'extsell').length, 1);
    let sp = []; try { sp = JSON.parse(readFileSync(path.join(w.lib, 'sos-pending.json'), 'utf8')); } catch { sp = []; }
    assert.deepEqual(sp, [], '맞출 일 비움');
    const n0 = w.asks.filter(x => x.market === 'KRW-XRP').length;
    w.price({ 'KRW-XRP': 80 });
    await sleep(4000);
    assert.equal(w.asks.filter(x => x.market === 'KRW-XRP').length, n0, '두 번째 XRP 매도 없음');
  } finally { await w.stop(); }
});
