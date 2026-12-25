// 🔧 v228 r4회차: 예전(v227·v226) 서버에서 올릴 때 감시 타이머(pt-srv-watch · /ping)가 예전 주인을 3분마다 다시 켜지 않게
//  · 타이머는 새 프로그램이 답한 뒤에만 켬 · 설치가 중간에 멈추면(보유 0 기다림·되돌림) 예전 프로그램이면 끔
//  · --probe: 4xx (/ping 없는 예전 프로그램 404) = 살아 있음 → 다시 켜지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i, j); };
// 예전(v227) 서버 프로그램 흉내: /status 는 답함 (보유 KRW-XRP · v 없음) · /ping 은 없음 (404)
async function old227() {
  const st = { hits: [] };
  const srv = http.createServer((req, res) => {
    st.hits.push(req.url);
    if (req.url === '/status') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, ver: 'v227', positions: [{ m: 'KRW-XRP', q: 10 }], intents: 0, running: true })); }
    res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"ok":false,"err":"not found"}');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  st.url = `http://127.0.0.1:${srv.address().port}`; st.close = () => srv.close();
  return st;
}
const runA = async (f, args, env) => { try { const r = await promisify(execFile)('sh', [path.join(ROOT, f), ...args], { env: { PATH: process.env.PATH, PT_NOROOT: '1', ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };
function fakeSystemctl(D, active = true) {
  const log = path.join(D, 'sc.log'), bin = path.join(D, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(path.join(bin, 'systemctl'), `#!/bin/sh\necho "$@" >> ${log}\nif [ "$1" = is-active ]; then exit ${active ? 0 : 3}; fi\nexit 0\n`, { mode: 0o755 });
  return { log, bin, calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []) };
}

test('🔧 r4 감시 --probe: /ping 없는 예전 프로그램 (404) 은 몇 번이든 다시 켜지 않음', async () => {
  const R = await old227();
  try {
    const D = mkdtempSync(path.join(tmpdir(), 'r4w-'));
    const sc = fakeSystemctl(D, true);
    const env = { PT_SRV_URL: R.url, PT_TOKEN_FILE: path.join(D, 'none'), PT_SYSTEMCTL: path.join(sc.bin, 'systemctl'), PT_PROBE_FILE: path.join(D, 'cnt') };
    for (let i = 0; i < 6; i++) { const r = await runA('relay/pt-srv-status', ['--probe'], env); assert.equal(r.code, 0); assert.doesNotMatch(r.out, /다시 켭니다/); }
    assert.ok(!sc.calls().some(c => /restart/.test(c)), '예전 주인을 다시 켜지 않음: ' + sc.calls().join(' | '));
    assert.ok(!existsSync(path.join(D, 'cnt')));
    assert.ok(R.hits.filter(u => u === '/ping').length >= 6);
  } finally { R.close(); }
});

test('🔧 r4 설치 순서: 감시 타이머는 새 프로그램이 답한 뒤에만 켬 (다시 확인 · 바꾸기 · 되돌림 뒤)', () => {
  const s = read('relay/srv-install.sh');
  const en = [...s.matchAll(/enable --now pt-srv-watch\.timer/g)].map(m => m.index);
  assert.equal(en.length, 1, '켜는 곳은 pt_watch_on 한 곳');
  assert.ok(s.lastIndexOf('pt_watch_on() {', en[0]) >= 0 && en[0] - s.lastIndexOf('pt_watch_on() {', en[0]) < 80);
  const call = s.indexOf('\npt_watch_on  #');
  assert.ok(call > 0, 'pt_watch_on 부름');
  assert.equal(s.indexOf('\npt_watch_on', call + 5), -1, '한 번만 부름');
  const lastGuard = s.lastIndexOf('srv_hold_guard 180'), swap = s.indexOf('\nsrv_swap\n'), back = s.indexOf('예전 서버 프로그램으로 되돌려 다시 켰어요'), prevRm = s.indexOf('\nrm -rf "$DIR/.prev"\n', back);
  assert.ok(call > lastGuard && call > swap && call > back && call > prevRm, '다시 확인·바꾸기·되돌림 뒤');
  assert.ok(s.indexOf('pt_watch_fix', s.indexOf('if [ -z "$OK" ]')) < back, '되돌림에서 감시 끔');
  assert.match(between(s, 'pt_exit() {', '\n}'), /pt_watch_fix/);
});

test('🔧 r4 설치가 srv_hold_guard 에서 멈춤 (v227 주인 · 보유 있음 · 비트 켜짐) → 감시 타이머는 꺼진 채 · 새 프로그램이면 그대로', async () => {
  const R = await old227();
  try {
    const s = read('relay/srv-install.sh');
    const watch = between(s, "WATCH_ON=''", 'pt_exit() {');
    const exitFn = between(s, 'pt_exit() {', '\ntrap ');
    const guards = between(s, 'srv_busy() {', 'srv_guard "${PT_WAIT:-0}"').replaceAll('http://127.0.0.1:8790', R.url);
    const go = async pkgVer => {
      const D = mkdtempSync(path.join(tmpdir(), 'r4i-'));
      const sc = fakeSystemctl(D, true);
      const FD = path.join(D, 'fd'), DIR = path.join(D, 'opt');
      mkdirSync(FD); mkdirSync(DIR); writeFileSync(path.join(FD, 'mode-on'), '{"sid":"legacy"}');
      writeFileSync(path.join(DIR, 'package.json'), JSON.stringify({ name: 'pt-srv', ptSrvVer: pkgVer }, null, 2));
      const sh = `set -eu\nDIR='${DIR}'; FDIR='${FD}'; SRC=x\n${watch}\n${exitFn}\ntrap 'pt_exit' EXIT\n${guards}\nsrv_hold_guard 0\necho passed\n`;
      const r = spawnSync('sh', ['-c', sh], { env: { PATH: `${sc.bin}:${process.env.PATH}` } });
      return { code: r.status, out: String(r.stdout) + String(r.stderr), calls: sc.calls() };
    };
    const a = await go('srv-4');
    assert.equal(a.code, 1, a.out);
    assert.match(a.out, /보유가 0 이 될 때까지 기다렸다가 다시 돌리세요/);
    assert.ok(a.calls.includes('disable --now pt-srv-watch.timer'), '예전 프로그램 → 감시 끔: ' + a.calls.join(' | '));
    assert.ok(!a.calls.some(c => /^enable/.test(c)));
    const b = await go('srv-5.1');
    assert.equal(b.code, 1);
    assert.deepEqual(b.calls, [], '새 프로그램(/ping 있음)이 깔려 있으면 감시는 그대로');
  } finally { R.close(); }
});
