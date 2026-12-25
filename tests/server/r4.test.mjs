// 🔧 v228 4회차 고침 (서버 쪽): 다시 여는 중 eb 안 보냄 · 끄기 F3 모르는 주문은 취소 안 하고 멈춤 · 다시 깔기 전 새 매수 멈춤(hold)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { OFF_WHY } from '../../server/mode.mjs';
import { makeWorld, ST, POS, SID, SID2 } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const items = (pos = [POS('KRW-XRP')]) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live', minConfidence: 71 }), journal: '[]' });

test('4회차: eb 는 서버가 페이지를 다시 여는 중(busy · opening)이거나 페이지를 못 보면 안 보냄 · 새 페이지는 감시가 읽을 때까지 안 보냄', () => {
  const now = 1e9;
  const beat = { at: now - 130e3, running: true, pos: 1, seen: now - 30e3 };
  const base = { trade: true, phaseIdle: true, qBusy: false, busy: false, opening: false, alive: true, beat, now };
  assert.equal(Math.round(L.ebExtra(base).eb), 130, '진짜로 멈춘 엔진 (페이지는 살아 있는데 박동이 안 옴) → 보냄');
  assert.deepEqual(L.ebExtra({ ...base, busy: true }), {}, '다시 열기 전 비우는 중 (90초 · 감시가 못 읽음)');
  assert.deepEqual(L.ebExtra({ ...base, opening: true }), {}, '여는 중');
  assert.deepEqual(L.ebExtra({ ...base, alive: false }), {});
  assert.deepEqual(L.ebExtra({ ...base, phaseIdle: false }), {});
  assert.deepEqual(L.ebExtra({ ...base, qBusy: true }), {});
  assert.deepEqual(L.ebExtra({ ...base, beat: L.beatOf(null, now) }), {}, '새 페이지: 아직 안 읽음');
  assert.deepEqual(L.ebExtra({ ...base, beat: { ...beat, pos: 0 } }), {});
  const b = L.beatOf({ beatAt: now - 3e3, running: true, positions: [{}] }, now);
  assert.deepEqual(b, { at: now - 3e3, running: true, pos: 1, seen: now });
  assert.equal(Math.round(L.ebExtra({ ...base, beat: b }).eb), 3);
  // runner 가 이 함수로 (busy · opening 을 넘김) · 페이지를 열 때 옛 박동을 버림 · 메모리 정리 확인도 박동을 새로
  const r = read('server/runner.mjs');
  // 🔧 r5회차: resume · hold · pend 가 더해짐 (근무를 못 켠 채 보유가 있을 때 eb · v228r5.test.mjs)
  assert.match(r, /hbExtra: \(\) => \(ctl \? ebExtra\(\{ trade: ctl\.shouldTrade\(\), phaseIdle: ctl\.m\.phase === 'idle', resume: !!ctl\.resumeFlatten, qBusy: ctl\.qBusy, busy, opening, alive: pageAlive\(\), beat: beatSeen, hold: holdN\(\), pend, now: Date\.now\(\) \}\) : \{\}\)/);
  assert.match(r, /opening = true;\n  beatSeen = beatOf\(null\);/);
  assert.equal((r.match(/beatSeen = beatOf\(st\)/g) || []).length, 3);
  assert.match(r, /beatSeen = \{ \.\.\.beatSeen, tried: Date\.now\(\) \};.*\n    const ready = crashed/);
  // 다시 열기가 실패해 busy 가 막 풀림: 감시가 90초 넘게 못 읽음 → 옛 박동으로 안 보냄 · 감시가 읽으려 했는데 실패(페이지 멈춤) → 보냄
  assert.deepEqual(L.ebExtra({ ...base, beat: { ...beat, seen: now - 100e3, tried: 0 } }), {});
  assert.equal(Math.round(L.ebExtra({ ...base, beat: { ...beat, seen: now - 300e3, tried: now - 40e3 } }).eb), 130, '읽기 실패가 이어짐 = 진짜 멈춤');
  assert.deepEqual(L.ebExtra({ ...base, beat: { ...beat, seen: now - 300e3, tried: now - 80e3 } }), {});
});

test('4회차: 끄기 F3 에 누구 것인지 모르는 미체결 주문 → 취소·매도 없이 멈춤 (서버가 계속 주인 · 비트 그대로 · 이유를 폰에)', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  let cancels = 0;
  w.ctl.d.app.offCancel = async () => { cancels++; return { ok: false, unk: ['KRW-AAA'], n: 0, left: 0, markets: ['KRW-AAA'] }; };
  await w.ctl.off({ sid: SID2 }); await w.ctl.flatP;
  assert.equal(cancels, 1, '다시 해 보지 않음');
  assert.equal(w.ctl.m.offFail.why, 'unkord');
  assert.deepEqual(w.ctl.m.offFail.markets, ['KRW-AAA']);
  assert.match(w.ctl.m.offFail.msg, /누구 것인지 모르는 빗썸 미체결 주문.*빗썸 앱에서 직접 취소.*\(AAA\) · 서버가 계속 관리해요/);
  assert.ok(OFF_WHY.unkord);
  assert.ok(existsSync(w.flag), '비트 그대로');
  assert.deepEqual(w.app.bit.sells, [], '아무것도 안 팖');
  assert.equal(w.app.state().positions.length, 1);
});

// ── 다시 깔기: srv-install.sh 의 함수 부분을 그대로 떼서 가짜 서버 프로그램(/status · /cmd)에 돌림
async function fakeRunner() {
  const st = { pos: [], holdRes: { ok: true, idle: true }, holds: [], log: [], buyOnHold: false };
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', d => { b += d; }).on('end', () => {
      if (req.url === '/cmd') { const j = JSON.parse(b || '{}'); st.holds.push(j.arg?.on); st.log.push('hold ' + j.arg?.on); if (j.arg?.on && st.buyOnHold) st.pos = [{ m: 'KRW-NEW' }]; res.writeHead(200); return res.end(JSON.stringify(st.holdRes)); }
      st.log.push('status'); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, positions: st.pos, intents: 0 }));
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  st.url = `http://127.0.0.1:${srv.address().port}`; st.close = () => srv.close();
  return st;
}
function guardScript(D, url, { on = true } = {}) {
  const s = read('relay/srv-install.sh');
  const i = s.indexOf('srv_busy() {'), j = s.indexOf('srv_guard "${PT_WAIT:-0}"');
  assert.ok(i > 0 && j > i);
  const ex = s.indexOf('pt_exit() {'), ex2 = s.indexOf("trap 'pt_exit' EXIT");
  assert.ok(ex > 0 && ex2 > ex);
  const tok = path.join(D, 'tok'); writeFileSync(tok, 'T'.repeat(48));
  const fd = path.join(D, 'fence'); mkdirSync(fd, { recursive: true });
  if (on) writeFileSync(path.join(fd, 'mode-on'), '{}');
  const body = (s.slice(ex, ex2) + s.slice(i, j)).replaceAll('http://127.0.0.1:8790', url).replaceAll('/etc/pt-srv/srv-token', tok);
  const f = path.join(D, 'g.sh');
  writeFileSync(f, `set -eu\nFDIR=${fd}\nSRC=x\n${body}\ntrap 'pt_exit' EXIT\nsrv_hold_guard 0\necho RESTART\nHELD=''\n`);
  return f;
}
// 비동기로 돌림 (가짜 서버가 같은 프로세스에서 답해야 함)
const sh = f => new Promise(res => { import('node:child_process').then(({ execFile }) => execFile('sh', [f], { env: { PATH: process.env.PATH } }, (e, so, se) => res({ code: e ? e.code : 0, out: so + se }))); });

test('4회차: 다시 깔기 전 새 매수 멈춤 (hold) → 다시 확인 → 다시 켜기 · 못 멈추거나 그사이 산 코인 → 다시 켜지 않고 되돌림', async () => {
  const R = await fakeRunner();
  try {
    let D = mkdtempSync(path.join(tmpdir(), 'r4i-'));
    let r = await sh(guardScript(D, R.url));
    assert.equal(r.code, 0, r.out); assert.match(r.out, /RESTART/);
    assert.deepEqual(R.holds, [true], '다시 켜기 전에 hold (되돌리지 않음: 다시 켜진 프로그램은 멈춤 없이)');
    assert.deepEqual(R.log, ['status', 'hold true', 'status'], '확인 → 멈춤 → 다시 확인');
    // 멈추는 사이 주문이 안 끝남 → 멈춤 · hold false
    R.holds = []; R.log = []; R.holdRes = { ok: true, idle: false };
    r = await sh(guardScript(mkdtempSync(path.join(tmpdir(), 'r4i-')), R.url));
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /RESTART/); assert.match(r.out, /새 매수를 멈추지 못했거나/);
    assert.deepEqual(R.holds, [true, false]);
    // 확인 직후 산 코인 (멈추기 직전) → 다시 확인에서 걸림 → 다시 켜지 않음 · 끝날 때 hold false
    R.holds = []; R.log = []; R.holdRes = { ok: true, idle: true }; R.buyOnHold = true;
    r = await sh(guardScript(mkdtempSync(path.join(tmpdir(), 'r4i-')), R.url));
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /RESTART/);
    assert.deepEqual(R.holds, [true, false], '되돌림 (pt_exit)');
    // 서버 모드 꺼짐 → hold 안 함
    R.holds = []; R.log = []; R.pos = []; R.buyOnHold = false;
    r = await sh(guardScript(mkdtempSync(path.join(tmpdir(), 'r4i-')), R.url, { on: false }));
    assert.equal(r.code, 0, r.out); assert.deepEqual(R.holds, []);
    // 서버 프로그램이 안 돎 (연결 안 됨) → 아무도 안 삼 → 그대로
    D = mkdtempSync(path.join(tmpdir(), 'r4i-'));
    r = await sh(guardScript(D, 'http://127.0.0.1:1'));
    assert.equal(r.code, 0, r.out); assert.match(r.out, /RESTART/);
  } finally { R.close(); }
  // 순서: 두 다시 켜기(pt-relay · pt-srv) 앞에 모두 srv_hold_guard
  const s = read('relay/srv-install.sh');
  const iRelay = s.indexOf('  systemctl restart pt-relay\n', s.indexOf('mv /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile')), iSrv = s.indexOf('\nsystemctl restart pt-srv\n');
  const h1 = s.lastIndexOf('srv_hold_guard 180', iRelay), h2 = s.lastIndexOf('srv_hold_guard 180', iSrv);
  assert.ok(h1 > 0 && h1 < iRelay && h2 > iRelay && h2 < iSrv, 'hold → 다시 확인 → 다시 켜기');
  assert.ok(s.indexOf('\nsrv_swap\n', h2) < iSrv);
  assert.match(s.slice(iSrv, iSrv + 120), /HELD=''/);
});
