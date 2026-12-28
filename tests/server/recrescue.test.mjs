// 🧾 v228.x 서버 기록 안 잃게: 켜기 전 사본(preimport) · 끄기 기록은 쉼이면 줌(held -1 · 지난 번호 · 복구 줄) · 설치 보관(srv_rescue) · 보관본 → 앱(recPrep)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { gzipSync, gunzipSync } from 'node:zlib';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makeWorld, SID, SID2, SID3, KEYS } from './harness.mjs';
import * as L from '../../server/lib.mjs';
import { PRE_RE } from '../../server/mode.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const T = d => Date.parse(d + '+09:00');
const row = (id, d, x = {}) => ({ id, market: 'KRW-XRP', pnl: 1, at: new Date(T(d)).toISOString(), ...x });

test('켜기 전 사본: 서버 거래 기록을 preimport-<ts>.json (600) 에 · 키 값이 섞이면 안 씀 · 마지막 3개', async () => {
  const w = makeWorld();
  w.app.store.set('journal', JSON.stringify([row('w1', '2026-12-26T10:00'), row('w2', '2026-12-28T09:00')]));
  w.app.store.set('lessons', JSON.stringify([{ t: 1, text: '교훈' }]));
  for (let i = 0; i < 4; i++) { assert.equal(await w.ctl.preimport(), true); w.clk.add(1000); }
  const fs = readdirSync(w.lib).filter(f => PRE_RE.test(f));
  assert.equal(fs.length, 3, '마지막 3개');
  const f = path.join(w.lib, fs.sort().at(-1));
  assert.equal(statSync(f).mode & 0o777, 0o600);
  const o = JSON.parse(readFileSync(f, 'utf8'));
  assert.equal(o.kind, 'pre'); assert.equal(JSON.parse(o.data.journal).length, 2); assert.ok(o.data.lessons);
  w.app.store.set('outcomes', JSON.stringify([{ note: KEYS.bithumbKey }]));
  assert.equal(await w.ctl.preimport(), true);
  for (const x of readdirSync(w.lib).filter(f => PRE_RE.test(f))) assert.ok(!readFileSync(path.join(w.lib, x), 'utf8').includes(KEYS.bithumbKey), '키 값은 가려서 씀');
});

test('끄기 기록 (GET /mode/records): 꺼짐·쉼이면 빗썸 다시 확인 중(held -1)이어도 · 지난 끄기 번호도 · 복구 줄은 since 와 상관없이 · 켜짐·끄는 중엔 안 줌', async () => {
  const w = makeWorld();
  w.app.store.set('journal', JSON.stringify([row('old', '2026-12-20T10:00'), row('rec1', '2026-12-21T10:00', { rec: '복구' }), row('new', '2026-12-28T09:00')]));
  Object.assign(w.ctl.m, { mode: 'off', sid: SID2, phase: 'idle', parked: false, held: -1, oldSids: [SID] });
  const since = T('2026-12-27T00:00');
  for (const sid of [SID2, SID]) {
    const g = await w.call('GET', `/mode/records?sid=${sid}&k=journal&since=${since}&i=0`);
    assert.equal(g.ok, true, JSON.stringify(g));
    assert.deepEqual(JSON.parse(gunzipSync(Buffer.from(g.b, 'base64url')).toString()).map(x => x.id), ['rec1', 'new'], sid);
  }
  assert.equal((await w.call('GET', `/mode/records?sid=${SID3}&k=journal&i=0`)).why, 'mode', '모르는 번호');
  w.ctl.m.phase = 'flatten';
  assert.equal((await w.call('GET', `/mode/records?sid=${SID2}&k=journal&i=0`)).why, 'mode', '끄는 중');
});

test('켜기 확정: 지난 번호를 oldSids 에 (5개) · 켜기 전 사본을 만든 뒤 넣기', async () => {
  const w = makeWorld();
  w.app.store.set('journal', JSON.stringify([row('w1', '2026-12-26T10:00')]));
  Object.assign(w.ctl.m, { mode: 'off', sid: SID2, phase: 'idle', parked: true, held: 0, intents: 0 });
  const r = await w.phoneOn(SID, { state: JSON.stringify({ positions: [], orderIntents: [] }), run: JSON.stringify({ run: true }), settings: JSON.stringify({ mode: 'live' }), journal: '[]' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(w.ctl.m.oldSids, [SID2]);
  const pre = readdirSync(w.lib).filter(f => PRE_RE.test(f));
  assert.equal(pre.length, 1);
  assert.equal(JSON.parse(JSON.parse(readFileSync(path.join(w.lib, pre[0]), 'utf8')).data.journal)[0].id, 'w1', '폰 일지로 바뀌기 전 서버 일지');
});

test('보관본 읽기 (readOldRecs): pt-srv-old 마지막 2개 · 켜기 전 사본 · 키 값이 섞인 파일은 뺌 · ackAudit KRW-ZZRC 앞에 recPrep', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'old-')), old = path.join(D, 'old'), lib = path.join(D, 'lib');
  for (const ts of ['1766000000', '1766500000', '1767000000']) { mkdirSync(path.join(old, ts), { recursive: true }); writeFileSync(path.join(old, ts, 'bak-AAAAAA.json'), JSON.stringify({ v: 1, kind: 'old', at: +ts * 1000, data: { journal: JSON.stringify([row('x' + ts, '2026-12-26T10:00')]) } })); }
  writeFileSync(path.join(old, '1767000000', 'leak.json'), JSON.stringify({ data: { journal: `[{"k":"${KEYS.bithumbKey}"}]` } }));
  writeFileSync(path.join(old, '1767000000', 'preimport-1766999999000.json'), JSON.stringify({ kind: 'pre', at: 1766999999000, data: { lessons: '[]' } }));
  mkdirSync(lib); writeFileSync(path.join(lib, 'preimport-1767100000000.json'), JSON.stringify({ kind: 'pre', at: 1767100000000, data: { journal: '[]', aicost: { '2026-12-26': { A: 1 } } } }));
  const list = L.readOldRecs({ oldDir: old, lib, vals: [KEYS.bithumbKey] });
  assert.deepEqual(list.map(o => [o.kind, o.name]).sort(), [['old', '1766500000/bak-AAAAAA.json'], ['old', '1767000000/bak-AAAAAA.json'], ['pre', '1767000000/preimport-1766999999000.json'], ['pre', 'preimport-1767100000000.json']].sort());
  assert.equal(typeof list.find(o => o.name.startsWith('preimport')).data.aicost, 'string');
  const sig0 = L.oldRecSig({ oldDir: old, lib });
  assert.equal(L.oldRecSig({ oldDir: old, lib }), sig0, '같으면 같은 지문 (내용은 안 읽음)');
  writeFileSync(path.join(lib, 'preimport-1767200000000.json'), '{}');
  assert.notEqual(L.oldRecSig({ oldDir: old, lib }), sig0, '새 사본이면 다시 보냄');
  // runner 다리: KRW-ZZRC 일 때만 recPrep 을 먼저
  const seen = [];
  const ctx = { bridge: { cmd: async (n, a) => { seen.push(['cmd', a.m]); return { ok: true, run: { rc: 1 } }; } }, recPrep: async () => { seen.push(['prep']); }, ackAudit: () => {}, token: 'x'.repeat(20), values: [] };
  const H = { 'x-pt-srv': 'x'.repeat(20), 'content-type': 'application/json' };
  await L.handle({ method: 'POST', path: '/cmd', body: JSON.stringify({ cmd: 'ackAudit', arg: { m: 'KRW-ZZRCF' } }), headers: H }, ctx);
  await L.handle({ method: 'POST', path: '/cmd', body: JSON.stringify({ cmd: 'ackAudit', arg: { m: 'KRW-ZZBKL000000' } }), headers: H }, ctx);
  assert.deepEqual(seen, [['prep'], ['cmd', 'KRW-ZZRCF'], ['cmd', 'KRW-ZZBKL000000']]);
  assert.match(read('server/runner.mjs'), /recPrep, \/\/ 🧾/);
});

test('설치 srv_rescue: bash -n · 지우기(srv_clean) 전 · 자동 백업·지금 기록·거울·켜기 전 사본을 pt-srv-old/<시각> 에 (600) · 키 값 섞인 것 · 크롬 기록은 안 가져감', async () => {
  const sh = read('relay/srv-install.sh');
  assert.equal(spawnSync('bash', ['-n', path.join(ROOT, 'relay/srv-install.sh')]).status, 0);
  assert.equal(spawnSync('sh', ['-n', path.join(ROOT, 'relay/srv-install.sh')]).status, 0);
  assert.ok(sh.indexOf('\nsrv_rescue || true  #') > 0 && sh.indexOf('\nsrv_rescue || true  #') < sh.indexOf('\nsrv_clean  #'));
  assert.match(sh, /OLDREC=\/var\/lib\/pt-srv-old/);
  assert.match(sh, /sort -rn \| tail -n \+3/, '마지막 2개');
  assert.doesNotMatch(sh.slice(sh.indexOf('srv_rescue() ('), sh.indexOf('\n)\n', sh.indexOf('srv_rescue() ('))), /profile|Local Storage|secrets\.json"? "\$ROUT/, '크롬 기록·키 파일은 안 가져감');
  const js = sh.slice(sh.indexOf("<<'PTRESCUE'\n") + 13, sh.indexOf('\nPTRESCUE\n'));
  // 가짜 runner
  const D = mkdtempSync(path.join(tmpdir(), 'rsc-')), lib = path.join(D, 'lib'), out = path.join(D, 'out');
  mkdirSync(path.join(lib, 'mirror', 'v'), { recursive: true }); mkdirSync(out);
  writeFileSync(path.join(D, 'tok'), 't'.repeat(24)); writeFileSync(path.join(D, 'ftok'), 'f'.repeat(40));
  writeFileSync(path.join(D, 'sec.json'), JSON.stringify({ bithumbKey: 'SECRETKEY-12345678' }));
  writeFileSync(path.join(lib, 'mode.json'), JSON.stringify({ mode: 'off', sid: SID, phase: 'idle' }));
  writeFileSync(path.join(lib, 'mirror', 'meta.json'), JSON.stringify({ keys: { journal: { file: 'journal.3.json' } } }));
  writeFileSync(path.join(lib, 'mirror', 'v', 'journal.3.json'), JSON.stringify([row('m1', '2026-12-28T09:00')]));
  writeFileSync(path.join(lib, 'preimport-1767000000000.json'), JSON.stringify({ kind: 'pre', at: 1, data: { journal: '[]' } }));
  writeFileSync(path.join(lib, 'preimport-1767000000001.json'), JSON.stringify({ kind: 'pre', at: 1, data: { journal: '["SECRETKEY-12345678"]' } }));
  mkdirSync(path.join(lib, 'profile')); writeFileSync(path.join(lib, 'profile', 'x'), 'SECRETKEY-12345678');
  const bak = gzipSync(Buffer.from(JSON.stringify({ app: 'pixel-trading', data: { journal: JSON.stringify([row('b1', '2026-12-26T10:00')]), settings: '{"mode":"live"}', lessons: '[]' } })));
  const bad = gzipSync(Buffer.from(JSON.stringify({ app: 'pixel-trading', data: { journal: '[{"n":"SECRETKEY-12345678"}]' } })));
  const half = Math.ceil(bak.length / 2), parts = { ABC123: [bak.subarray(0, half), bak.subarray(half)], LEAK00: [bad] };
  const hits = [];
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', d => { b += d; }).on('end', () => {
      hits.push([req.url, req.headers['x-pt-srv']]);
      const J = o => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.url === '/cmd') {
        const m = JSON.parse(b).arg.m;
        if (m === 'KRW-ZZBKL000000') return J({ ok: true, run: { bk: 1, op: 'L', list: [{ id: 'ABC123', kind: 'day', at: 1766700000000, enc: 'gz' }, { id: 'LEAK00', kind: 'day', at: 1766600000000, enc: 'gz' }] } });
        const id = m.slice(9, 15), i = parseInt(m.slice(15), 36), p = parts[id];
        return J({ ok: true, run: { bk: 1, op: 'P', id, i, n: p.length, b: p[i].toString('base64url') } });
      }
      if (req.url.startsWith('/mode/records')) { const k = new URL('http://x' + req.url).searchParams.get('k'); return J({ ok: true, i: 0, n: 1, enc: 'gz', b: gzipSync(Buffer.from(JSON.stringify(k === 'journal' ? [row('l1', '2026-12-28T08:00')] : []))).toString('base64url') }); }
      J({ ok: false });
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const f = path.join(D, 'rescue.js'); writeFileSync(f, js);
  const r = await new Promise(ok => { const c = spawn(process.execPath, [f], { env: { PATH: process.env.PATH, PT_URL: `http://127.0.0.1:${srv.address().port}`, PT_OUT: out, PT_LIB: lib, PT_TOKF: path.join(D, 'tok'), PT_FTOKF: path.join(D, 'ftok'), PT_SEC: path.join(D, 'sec.json') } }); let so = ''; c.stdout.on('data', d => { so += d; }); c.on('close', code => ok({ code, so })); });
  srv.close();
  assert.equal(r.code, 0, r.so);
  const got = readdirSync(out).sort();
  assert.deepEqual(got, ['bak-ABC123.json', 'live.json', 'mirror.json', 'preimport-1767000000000.json'], r.so);
  for (const x of got) { assert.equal(statSync(path.join(out, x)).mode & 0o777, 0o600, x); assert.ok(!readFileSync(path.join(out, x), 'utf8').includes('SECRETKEY'), x); }
  const b1 = JSON.parse(readFileSync(path.join(out, 'bak-ABC123.json'), 'utf8'));
  assert.equal(JSON.parse(b1.data.journal)[0].id, 'b1'); assert.equal(b1.data.settings, undefined, '설정은 안 가져감');
  assert.equal(JSON.parse(JSON.parse(readFileSync(path.join(out, 'live.json'), 'utf8')).data.journal)[0].id, 'l1');
  assert.ok(hits.every(([, t]) => t === 't'.repeat(24)), '토큰으로만');
  // 보관본은 앱 찾기가 읽는 모양
  const ts = path.join(D, 'old', '1767000000'); mkdirSync(ts, { recursive: true });
  for (const x of got) writeFileSync(path.join(ts, x), readFileSync(path.join(out, x)));
  const list = L.readOldRecs({ oldDir: path.join(D, 'old'), vals: ['SECRETKEY-12345678'] });
  assert.equal(list.length, 4);
  assert.ok(existsSync(path.join(lib, 'profile', 'x')), '지우기는 srv_clean 몫 (보관은 안 지움)');
});

test('검토: 끄기가 끝나면 서버 번호가 끄기 번호(sid2)로 바뀜 → 켠 번호도 oldSids 에 (멈춤으로 나간 폰은 켠 번호만 알 수 있음)', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, { state: JSON.stringify({ positions: [], orderIntents: [] }), run: JSON.stringify({ run: true }), settings: JSON.stringify({ mode: 'live' }), journal: '[]' });
  w.app.store.set('journal', JSON.stringify([row('s1', '2026-12-27T10:00')]));
  const r = await w.ctl.off({ sid: SID2, dev: 'ph1' });
  assert.equal(r.ok, true, JSON.stringify(r));
  await w.ctl.flatP;
  assert.equal(w.ctl.m.sid, SID2);
  assert.ok(w.ctl.m.oldSids.includes(SID), JSON.stringify(w.ctl.m.oldSids));
  for (const sid of [SID, SID2]) assert.equal((await w.call('GET', `/mode/records?sid=${sid}&k=journal&i=0`)).ok, true, sid);
});

test('검토: 보관본 읽기는 지금 기록(live)·거울·켜기 전을 먼저 (자동 백업 사본이 많아도 안 밀려남)', () => {
  const D = mkdtempSync(path.join(tmpdir(), 'rso-')), d = path.join(D, '1767000000'); mkdirSync(d, { recursive: true });
  const body = id => JSON.stringify({ v: 1, kind: 'old', at: 1767000000000, data: { journal: JSON.stringify([row(id, '2026-12-27T10:00')]) } });
  for (let i = 0; i < 40; i++) writeFileSync(path.join(d, `bak-A${String(i).padStart(5, '0')}.json`), body('b' + i));
  writeFileSync(path.join(d, 'live.json'), body('live')); writeFileSync(path.join(d, 'mirror.json'), body('mir'));
  const list = L.readOldRecs({ oldDir: D });
  assert.equal(list.length, 30);
  assert.deepEqual(list.slice(0, 2).map(x => x.name), ['1767000000/live.json', '1767000000/mirror.json']);
});

test('검토: srv_rescue 는 하위 셸 · 실패해도 설치 계속 · /tmp 고정 이름 안 씀 · root 것 (pt-srv 읽기만) · 링크 안 따라감', () => {
  const sh = read('relay/srv-install.sh');
  const fn = sh.slice(sh.indexOf('srv_rescue() ('), sh.indexOf('\n)\n', sh.indexOf('srv_rescue() (')));
  assert.ok(fn.length > 100);
  assert.match(sh, /\nsrv_rescue \|\| true  #/);
  assert.doesNotMatch(fn, /\/tmp\/pt-rescue/);
  assert.doesNotMatch(fn, /chown -R pt-srv/);
  assert.match(fn, /chown -hR root:pt-srv/);
  assert.match(fn, /-type l -exec rm -f/);
  assert.match(fn, /addV = v => \{ if \(typeof v === 'string' && v\.trim\(\)\.length >= 8 && !\/\^\[\\d\.\]\+\$\/\.test/);
});
