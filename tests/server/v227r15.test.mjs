// 🔁 v227 반복 검사 15회차:
//  (1) pt-srv-stop 이 끈 뒤(또는 다시 시작) '서버 모드를 이어 매매로 되돌리세요'를 꼭 알림
//  (2) 펜스 꺼짐 · 임대는 폰인데 서버 카드에서 서버 근무를 켬 → 서버 프로그램이 기억(srvoff.json) → 다시 열어도 서버 앱이 보기만으로 안 돌아감 · 끄기·설치·pt-keys 가 '폰 주인'으로 보지 않음
//  (3) 펜스 켜짐 · 서버 프로그램이 이미 꺼짐 + 서버가 주인 → 끄기는 '다시 켜세요' · --reboot 은 그대로 다시 시작
//  (4) 옛 번호로 '받아 넣음'이라는 주인 폰의 hb → 받아 넣음으로 치지 않음 (펜스 기록도 줌)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, chmodSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { LeaseCtl, grantTo } from '../../server/lease.mjs';
import { Mirror } from '../../server/mirror.mjs';
import { makeLease } from '../../app/js/lease.js';
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const PH = 'a1b2c3d4e5f60718';

function rig() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptstop15-')), bin = path.join(d, 'bin'), cwd = path.join(d, 'cwd'); mkdirSync(bin); mkdirSync(cwd);
  const sh = (n, body) => { writeFileSync(path.join(bin, n), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, n), 0o755); };
  sh('id', 'echo 0');
  sh('curl', `cat > /dev/null; [ -s "${d}/status" ] || exit 7\ncat "${d}/status"`);
  sh('systemctl', `echo "SYSTEMCTL $*"`);
  sh('sleep', 'exit 0');
  const run = (args, { status = null, lease = null, ready = null, fence = true } = {}) => {
    for (const f of ['status', 'lease.json', 'ready.json', 'fence-on']) rmSync(path.join(d, f), { force: true });
    if (status) writeFileSync(path.join(d, 'status'), JSON.stringify(status));
    if (lease) writeFileSync(path.join(d, 'lease.json'), JSON.stringify(lease));
    if (ready != null) writeFileSync(path.join(d, 'ready.json'), JSON.stringify({ epoch: ready }));
    if (fence) writeFileSync(path.join(d, 'fence-on'), '');
    const env = { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, PT_FENCE_FLAG: path.join(d, 'fence-on'), PT_LEASE_FILE: path.join(d, 'lease.json') };
    const r = spawnSync('sh', [path.join(ROOT, 'relay/pt-srv-stop'), ...args], { cwd, env, encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const busy = (status, fence) => { // srv-install.sh 의 srv_busy 그대로
    for (const f of ['status', 'fence-on']) rmSync(path.join(d, f), { force: true });
    writeFileSync(path.join(d, 'status'), JSON.stringify(status)); if (fence) writeFileSync(path.join(d, 'fence-on'), '');
    const src = read('relay/srv-install.sh');
    const fn = src.slice(src.indexOf('srv_busy() {'), src.indexOf('srv_guard() {')).replaceAll('/etc/pt-relay/fence-on', path.join(d, 'fence-on'));
    writeFileSync(path.join(d, 'busy.sh'), `${fn}\nif srv_busy; then echo "BUSY=$BUSY"; else echo NOT-BUSY; fi\n`);
    const r = spawnSync('sh', [path.join(d, 'busy.sh')], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin` }, encoding: 'utf8' });
    return r.stdout.trim();
  };
  return { run, busy, done: () => rmSync(d, { recursive: true, force: true }) };
}
const st = (holder, policy, { n = 1, on = true, extra = {} } = {}) => ({ ok: true, running: true, mode: 'live', positions: Array(n).fill({}), intents: 0, lease: { holder, policy, epoch: 3, phase: 'held', on, ready: true, ...extra } });

test('🔁 15: 끈 뒤·다시 시작 뒤 서버 모드를 🔁 이어 매매로 되돌리라고 알림 (README·설치 끝 글에도)', () => {
  const R = rig();
  try {
    let r = R.run([], { status: st('phone', 'off') });
    assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL stop pt-srv/); assert.match(r.out, /이어 매매로 되돌리세요/);
    r = R.run(['--reboot'], { status: st('phone', 'off') });
    assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL reboot/); assert.match(r.out, /이어 매매로 되돌리세요/);
  } finally { R.done(); }
  assert.match(read('server/README.md'), /이어 매매로 \*\*꼭\*\* 되돌리세요/);
  assert.match(read('relay/srv-install.sh'), /다시 켠 뒤 폰 서버 모드를 🔁 이어 매매로 되돌리기/);
});

test('🔁 15: 펜스 꺼짐 · 임대는 폰인데 서버 앱이 스스로 매매(appCan·srvOff) + 실전 보유 → 끄기·설치·pt-keys 가 멈춤', () => {
  const R = rig();
  try {
    for (const extra of [{ appCan: true }, { srvOff: true }]) {
      const s = st('phone', 'handoff', { on: false, extra });
      let r = R.run([], { fence: false, status: s });
      assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
      r = R.run(['--reboot'], { fence: false, status: s });
      assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
      assert.equal(R.busy(s, false), 'BUSY=v226');
      // 앱 답이 없어도 srvOff 면 '모름'
      if (extra.srvOff) assert.equal(R.busy({ ok: false, lease: s.lease }, false), 'BUSY=unknown');
    }
    // 예전처럼: 폰이 주인이고 서버 앱은 못 함 → 끔 · 설치도 진행
    const s0 = st('phone', 'handoff', { on: false, extra: { appCan: false, srvOff: false } });
    const r = R.run([], { fence: false, status: s0 }); assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL stop/);
    assert.equal(R.busy(s0, false), 'NOT-BUSY');
  } finally { R.done(); }
  // pt-keys 의 분류도 같은 조건
  const k = read('relay/pt-keys');
  assert.equal((k.match(/l\.holder === "phone" && l\.appCan !== true && l\.srvOff !== true/g) || []).length, 2);
});

test('🔁 15: 펜스 켜짐 · 서버 프로그램이 이미 꺼짐 + 서버가 주인 → 끄기는 다시 켜라고 · --reboot 은 다시 시작', () => {
  const R = rig();
  try {
    const lease = { holder: 'server', policy: 'handoff', epoch: 5 };
    let r = R.run([], { lease });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/); assert.match(r.out, /sudo systemctl start pt-srv/); assert.match(r.out, /이미 꺼져/);
    r = R.run(['--reboot'], { lease });
    assert.equal(r.code, 0, r.out); assert.match(r.out, /SYSTEMCTL reboot/);
    // 서버 프로그램이 답하면 예전처럼 서버가 주인이라 안 끔
    r = R.run(['--reboot'], { status: st('server', 'handoff') });
    assert.equal(r.code, 1, r.out); assert.doesNotMatch(r.out, /SYSTEMCTL/);
  } finally { R.done(); }
});

function mkCtl() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'ptr15-')); const lib = path.join(root, 'lib'), mk = path.join(root, 'fence'), flag = path.join(root, 'on');
  mkdirSync(lib, { recursive: true });
  let t = 1_800_000_000_000; const now = () => t;
  const mirror = new Mirror(path.join(lib, 'mirror'), { now, log() {}, strip: o => o, redact: s => s }).load();
  const calls = [];
  const app = { ready: async () => true, proto: async () => 1, idle: async () => true, cmd: async () => ({}), lease: async a => { calls.push(a); return { ok: true }; }, freeze: async () => true,
    syncTake: async () => ({ items: [] }), syncAck: async () => true, syncImport: async () => ({ rev: mirror.head }), takeover: async () => ({ ok: true }), status: async () => ({ positions: [{ m: 'KRW-X' }], running: true, mode: 'live' }) };
  const mkc = () => new LeaseCtl({ dir: lib, markerDir: mk, journalFile: path.join(lib, 'f.jsonl'), flagFile: flag, mirror, app, now, log: () => {}, alert: () => {}, hasKeys: () => true }).boot();
  return { root, lib, flag, mkc, calls, app, tick: ms => { t += ms; }, done: () => rmSync(root, { recursive: true, force: true }) };
}

test('🔁 15: 펜스 꺼짐 · 서버 카드에서 서버 근무 켬 → srvoff 기억 · 서버 프로그램을 다시 켜도 서버 앱에 me:true → 보기만이 아님 · 펜스를 켜면 지움', async () => {
  const W = mkCtl();
  try {
    let ctl = W.mkc();
    ctl.persist(grantTo(ctl.lease, 'phone', PH, 1, 'T1')); ctl.srvReady = true;
    const tok = 'T'.repeat(40);
    const cmd = name => L.handle({ method: 'POST', path: '/cmd', headers: { 'x-pt-srv': tok, 'content-type': 'application/json' }, body: JSON.stringify({ cmd: name }) }, { ctl, token: tok, values: [], bridge: { status: async () => ({ ok: true, running: true, mode: 'live', positions: [{}], lease: { canOrder: true } }), cmd: async () => ({ ok: true }) }, up: () => 1, leaseAt: () => 0 });
    let r = await cmd('start'); assert.equal(r.json.ok, true, JSON.stringify(r.json));
    assert.ok(existsSync(path.join(W.lib, 'srvoff.json')));
    assert.equal(ctl.srvOffMine(), true);
    const s = await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': tok } }, { ctl, token: tok, values: [], bridge: { status: async () => ({ ok: true, running: true, mode: 'live', positions: [{}], lease: { canOrder: true } }) }, up: () => 1, leaseAt: () => 0 });
    assert.equal(s.json.lease.srvOff, true); assert.equal(s.json.lease.appCan, true); assert.equal(s.json.lease.holder, 'phone');
    // 서버 프로그램 다시 켜짐 → 페이지 열림
    ctl = W.mkc(); ctl.srvReady = true;
    assert.equal(await ctl.pageOpened(), 'off');
    const a = W.calls.at(-1); assert.equal(a.on, false); assert.equal(a.holder, 'phone'); assert.equal(a.me, true);
    // 서버 앱 (새 페이지): me:true → 보기만 아님
    const mem = new Map(), ls = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
    const app = makeLease({ side: 'server', S: { setLeaseHold() {} }, ls });
    app.serverLease(a); assert.equal(app.view().canOrder, true);
    const app2 = makeLease({ side: 'server', S: { setLeaseHold() {} }, ls });
    app2.serverLease({ ...a, me: false }); assert.equal(app2.view().canOrder, false, '기억이 없으면 예전처럼 보기만');
    // 서버 근무 끄기 → 지움
    r = await cmd('stop'); assert.equal(ctl.srvOffMine(), false); assert.ok(!existsSync(path.join(W.lib, 'srvoff.json')));
    await cmd('start'); assert.equal(ctl.srvOffMine(), true);
    // 펜스 켜짐 → 지움 · 다른 번호의 기억은 안 씀
    writeFileSync(W.flag, ''); await ctl.tick();
    assert.equal(ctl.srvOff, null); assert.ok(!existsSync(path.join(W.lib, 'srvoff.json')));
  } finally { W.done(); }
});

test('🔁 15: 옛 번호로 ready:true 인 주인 폰 hb → 받아 넣음으로 치지 않고 펜스 기록을 줌 · 같은 번호면 받아 넣음', async () => {
  const W = mkCtl();
  try {
    writeFileSync(W.flag, '');
    const ctl = W.mkc(); ctl.srvReady = true;
    ctl.persist(grantTo(ctl.lease, 'phone', PH, 1, 'T1'));
    ctl.persist(grantTo(ctl.lease, 'server', '', 2, 'T6'));
    ctl.persist(grantTo(ctl.lease, 'phone', PH, 3, 'T3'));
    const ep = ctl.lease.epoch;
    let r = ctl.hb({ dev: PH, epoch: ep - 2, visible: true, ready: true, proto: 1 });
    assert.notEqual(ctl.readyEp, ep); assert.ok(Array.isArray(r.json.fenceIntents), JSON.stringify(r.json));
    r = ctl.hb({ dev: PH, epoch: ep, visible: true, ready: true, proto: 1 });
    assert.equal(ctl.readyEp, ep); assert.equal(r.json.fenceIntents, undefined);
  } finally { W.done(); }
});
