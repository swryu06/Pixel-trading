// ☁️ v228 z4회차 (서버): 🆘 기록의 양(v) → extsell · 끄기 끝 하루 장부(/srv/mode day) · 크롬이 기록을 잃었나 = 열릴 때 savedAt (진짜 앱 · 크롬)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as L from '../../server/lib.mjs';
import * as MD from '../../server/mode.mjs';
import { makeWorld, ST, POS, SID, SID2 } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const items = (pos = []) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live' }) });

test('☁️ z4: Caddy 🆘 기록의 주문 양(v)·시각(at)을 맞출 일에 남겨 서버 앱 extsell 로 넘김 (uuid 없이 빗썸 체결 목록에서 찾게) · /cmd extsell 도 v 를 받음', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  const seen = []; const c0 = w.app.cmd.bind(w.app);
  w.app.cmd = async (n, a) => { if (n === 'extsell') seen.push(a); return c0(n, a); };
  w.ctl.sosAdd({ fb: 'fb-z4', m: 'KRW-XRP', at: 1234, v: 100 });
  assert.equal(w.ctl.sosList()[0].v, 100);
  assert.equal(await w.ctl.applySos(), 0);
  assert.deepEqual(seen, [{ m: 'KRW-XRP', at: 1234, v: 100 }]);
  assert.deepEqual(L.parseCmd({ cmd: 'extsell', arg: { m: 'KRW-A', at: 5, v: 2.5 } }).arg, { m: 'KRW-A', at: 5, v: 2.5 });
  assert.deepEqual(L.parseCmd({ cmd: 'extsell', arg: { m: 'KRW-A', v: 'x' } }).arg, { m: 'KRW-A' });
  // phone.log 줄 → sosAdd 에 v
  assert.match(readFileSync(path.join(ROOT, 'server/mode.mjs'), 'utf8'), /this\.sosAdd\(\{ fb: j\.fb, m: String\(j\.ord\.m\), at: j\.at, [^\n]*v: j\.ord\.v/);
});

test('☁️ z4: 끄기 끝 = 서버의 오늘 장부(전부 팔기 손익 포함)를 mode.json 에 · /srv/mode·스트림 mode 에 day (폰이 닫혀 있다 다시 열어도) · 다시 켜면 지움', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  w.app.setState({ ...w.app.state(), positions: [POS('KRW-XRP', 100, 100)] });
  w.app.bit.bal['KRW-XRP'] = 100;
  const v0 = w.app.offVerify.bind(w.app);
  w.app.offVerify = a => ({ ...v0(a), day: { d: '2026-12-25', t: 4, ai: 100, real: -300000, start: 1e7, code: 2, n: 9, evil: 'x<script>' } });
  const { end } = await w.phoneOff(SID2);
  assert.equal(end.parked, true, JSON.stringify(end));
  assert.deepEqual(end.day, { d: '2026-12-25', t: 4, ai: 100, real: -300000, start: 1e7, code: 2 });
  assert.deepEqual(w.ctl.frame().day, end.day, '스트림 mode 에도');
  const g = await w.call('GET', '/mode');
  assert.deepEqual(g.day ?? g.mode?.day, end.day);
  // 다시 켜면 지움
  assert.equal((await w.phoneOn('d0d0d0d0d0d0d0d0', items())).ok, true);
  assert.equal(w.ctl.m.day, null);
  assert.equal(MD.dayClean({ d: 'bad', t: 1 }), null);
  assert.equal(MD.dayClean(null), null);
});

test('☁️ z4: mirrorNewer 는 열릴 때 savedAt(bootAt)으로 비교 · 앱이 열리자마자 다시 저장해 savedAt 이 지금이 돼도 되살림', () => {
  const p = m => ({ market: m, qty: 1, entry: 100, stop: 90 });
  const now = Date.now();
  // 크롬이 잃은 기록 [XRP] (savedAt 1000) → 앱이 열리자마자 저장해 now · 사본 [] (5000)
  assert.equal(L.mirrorNewer({ positions: [p('KRW-XRP')], savedAt: now }, { positions: [], savedAt: 5000 }), false, '예전 비교 (버그)');
  assert.equal(L.mirrorNewer({ positions: [p('KRW-XRP')], savedAt: now }, { positions: [], savedAt: 5000 }, 1000), true);
  // 크롬이 더 새것이면 그대로
  assert.equal(L.mirrorNewer({ positions: [], savedAt: now }, { positions: [p('KRW-XRP')], savedAt: 5000 }, 6000), false);
  // bootAt 모름(0 · 예전 앱) → 예전처럼
  assert.equal(L.mirrorNewer({ positions: [], savedAt: 3000 }, { positions: [p('KRW-XRP')], savedAt: 2000 }, 0), false);
  const r = readFileSync(path.join(ROOT, 'server/runner.mjs'), 'utf8');
  assert.match(r, /const bootAt = await bridge\.bootAt\(\)[^\n]*\n\s*const older = mirrorNewer\(a, m, bootAt\);/);
});

// 진짜 앱(app/)을 진짜 크롬으로: 서버 페이지(pt.srvHost · __ptEmit)에 '잃은 기록'(코인 1개 · savedAt 1000)
//  → runner 가 mode(true) 하기 전엔 엔진이 안 켜지고 · 다시 저장하지 않으며 · bootAt = 1000 → 사본(5000)으로 되살림
const NM = [path.join(ROOT, 'server/node_modules'), '/opt/node-tools/node_modules'].find(d => existsSync(path.join(d, 'playwright')));
test('☁️ z4: 진짜 앱 · 서버 페이지는 열 때 엔진을 안 켜고 낡은 기록을 다시 저장하지 않음 · bootAt = 열릴 때 savedAt', { skip: NM ? false : 'playwright 없음', timeout: 90e3 }, async () => {
  const { chromium } = createRequire(path.join(NM, 'x.js'))('playwright');
  const APP = path.join(ROOT, 'app');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
  const srv = http.createServer((q, r) => { let p = path.join(APP, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(APP)) { r.writeHead(403); r.end(); return; } if (p.endsWith('/')) p += 'index.html'; try { const d = readFileSync(p); r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext();
    await ctx.exposeFunction('__ptEmit', () => {});
    const pos = { market: 'KRW-XRP', name: 'XRP', qty: 10, entry: 3000, stop: 2950, target: 3100, openedAt: new Date(Date.now() - 60e3).toISOString(), cost: 30000, mode: 'paper' };
    await ctx.addInitScript(s => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('pt.srvHost', '1'); localStorage.setItem('pt.o3d', 'off'); localStorage.setItem('pt.state', s); localStorage.setItem('pt.aiDayZero', JSON.stringify({ at: 1 })); } }, JSON.stringify({ positions: [pos], savedAt: 1000 }));
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const p = await ctx.newPage();
    await p.goto(base + '/', { waitUntil: 'load' });
    await p.waitForFunction(() => !!globalThis.ptSrv, null, { timeout: 30e3 });
    await new Promise(r => setTimeout(r, 3000));
    const s = await p.evaluate(() => ({ st: JSON.parse(localStorage.getItem('pt.state') || 'null'), run: globalThis.ptSrv.status().running, modeOn: globalThis.ptSrv.status().modeOn, bootAt: globalThis.ptSrv.bootAt(), proto: globalThis.ptSrv.proto }));
    assert.equal(s.proto, 2);
    assert.equal(s.run, false, 'mode(true) 전엔 엔진이 안 켜짐 (전엔 열리자마자 켜짐)');
    assert.equal(s.st.savedAt, 1000, '열릴 때 다시 저장하지 않음');
    assert.equal(s.bootAt, 1000);
    assert.equal(L.mirrorNewer(s.st, { positions: [], savedAt: 5000 }, s.bootAt), true, 'runner 가 사본으로 되살림');
    // 다시 저장돼도 bootAt 은 그대로 (페이지 안 저장 길)
    const s2 = await p.evaluate(async () => { const S = await import('./js/store.js'); S.saveState(S.state()); return { at: JSON.parse(localStorage.getItem('pt.state')).savedAt, bootAt: globalThis.ptSrv.bootAt() }; });
    assert.ok(s2.at > 5000); assert.equal(s2.bootAt, 1000);
    assert.equal(L.mirrorNewer({ ...s.st, savedAt: s2.at }, { positions: [], savedAt: 5000 }, s2.bootAt), true);
  } finally { await b.close(); srv.close(); }
});
