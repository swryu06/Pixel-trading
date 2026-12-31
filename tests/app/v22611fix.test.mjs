// v226.11 검사 고침: 새로고침 직전 근무 멈춤 · 최대 대기 시계 · 요청은 새로고침 직전에만 · 코드에 박은 버전 · 회의 번호 직접 넘김 · 서버 번호 ☁ · 손절 알림 번호 · 보기만 창 이어 켜기 · 묻는 창 없음 · 작은 띠
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const U = await import('../../app/js/update.js');
const I = await import('../../app/js/shortid.js');
const N = await import('../../app/js/notify.js');
const ES = await import('../../app/js/engine-sell.js');
const read = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

// 시계 · 타이머를 직접 돌리는 틀
function rig({ flush, busy0 = false } = {}) {
  let T = 1e12; const q = [], log = [], states = [], ls = new Map();
  const setT = (f, ms) => { const o = { f, at: T + ms }; q.push(o); return o; };
  const clearT = o => { const i = q.indexOf(o); if (i >= 0) q.splice(i, 1); };
  const run = async ms => { const end = T + ms; for (;;) { await new Promise(r => setImmediate(r)); q.sort((a, b) => a.at - b.at); const o = q[0]; if (!o || o.at > end) break; q.shift(); T = o.at; o.f(); } T = end; await new Promise(r => setImmediate(r)); };
  const eng = { busy: busy0, buyN: 0, st: {} };
  const LS = { setItem: (k, v) => { log.push('req'); ls.set(k, v); }, getItem: k => ls.get(k) ?? null, removeItem: k => ls.delete(k) };
  const u = U.makeUpdater({
    engine: eng, ls: LS, cur: () => 'v1', now: () => T, setT, clearT,
    reload: () => log.push('reload'), halt: () => log.push('halt'),
    flush: async () => { log.push('flush'); await flush?.(eng); }, info: () => ({ run: true }), onChange: s => states.push(s.state),
  });
  return { u, eng, ls, log, states, run };
}

test('🔧 1 · 5: 한가하면 저장 → 근무 멈춤 → 요청 → 새로고침 (멈춘 뒤에만 요청을 남김)', async () => {
  const r = rig();
  r.u.found('v2'); assert.equal(r.u.apply(), 'now');
  await r.run(4000);
  assert.deepEqual(r.log, ['flush', 'halt', 'req', 'flush', 'reload']);
  assert.equal(JSON.parse(r.ls.get(U.UPD.key)).run, true);
});

test('🔧 1 · 5: 저장하는 사이 주문이 시작되면 멈추지도 · 요청을 남기지도 · 새로고침하지도 않음', async () => {
  const r = rig({ flush: e => { e.buyN = 1; } });
  r.u.found('v2'); r.u.apply();
  await r.run(2700);
  assert.equal(r.u.get().state, 'wait');
  assert.ok(!r.log.includes('halt') && !r.log.includes('reload'));
  assert.equal(r.ls.get(U.UPD.key), undefined, '기다리는 동안 요청 없음 (앱이 꺼져도 근무가 저절로 켜지지 않게)');
});

test('🔧 2: 저장하는 사이 바빠져도 최대 대기는 지금부터 10분 (1초 만에 포기하지 않음)', async () => {
  const r = rig({ flush: e => { e.buyN = 1; } });
  r.u.found('v2'); r.u.apply();
  await r.run(2700);
  assert.deepEqual(r.states, ['ready', 'going', 'wait']);
  await r.run(U.UPD.waitMaxMs - 60e3);
  assert.equal(r.u.get().state, 'wait', '9분 뒤에도 기다림');
  await r.run(70e3);
  assert.equal(r.u.get().state, 'busy', '10분 넘으면 다시 누르게');
  assert.equal(r.log.filter(x => x === 'reload').length, 0);
});

test('🔧 2: 기다리다 한가해져 저장하는 사이 또 바빠져도 최대 대기 시계는 처음부터 (늘어나지 않음)', async () => {
  const r = rig({ busy0: true, flush: e => { if (e.arm) e.busy = true; } });
  r.u.found('v2'); r.u.apply();
  const t0 = r.u.get().since;
  await r.run(5000);
  r.eng.arm = true; r.eng.busy = false; // 한가해짐 → 저장하는 사이 다시 바빠짐
  await r.run(3000);
  assert.ok(r.states.includes('going'));
  assert.equal(r.u.get().state, 'wait');
  assert.equal(r.u.get().since, t0);
  assert.ok(!r.log.includes('halt'));
});

test('🔧 1: 엔진 haltForReload · main.js halt 연결', () => {
  const e = read('app/js/engine.js'), m = read('app/js/main.js');
  assert.match(e, /haltForReload\(\) \{ this\.stop\(\);[^\n]*rtLater[^\n]*clearTimeout/);
  assert.match(m, /halt: \(\) => \{ try \{ engine\.haltForReload\?\.\(\) \|\| engine\.stop\(\); \}/);
});

test('🔧 3: 지금 버전은 코드에 박은 APP_V (sw.js V 와 같음) · 같은 버전이면 띠 없음', () => {
  const V = (read('app/sw.js').match(/const V = '(pt-v[\d.]+)'/) || [])[1];
  assert.equal(U.APP_V, V.replace(/^pt-/, ''), 'APP_V 를 sw.js V 와 같이 올려 주세요');
  const m = read('app/js/main.js');
  assert.match(m, /const curVer = APP_V;/);
  assert.doesNotMatch(m, /upd\.found\([^)]*, true\)/, '강제로 띄우지 않음');
  assert.doesNotMatch(m, /caches\.keys\(\)\)\.filter\(k => \/\^pt-v/, '캐시 이름으로 버전 안 읽음');
  const r = rig(); r.u.found('v1'); assert.equal(r.u.get().state, 'idle');
});

test('🔧 4: 매수 회의 번호는 res.mno 로만 (15분 창으로 짐작 안 함)', () => {
  const e = read('app/js/engine.js');
  assert.doesNotMatch(e, /mNow\(|mCur/);
  assert.match(e, /id: uid\(\), \.\.\.\(Number\.isInteger\(res\.mno\) && res\.mno > 0 \? \{ mno: res\.mno \} : \{\}\)/);
  assert.match(e, /if \(mno\) \{ res\.mno = mno; for \(const x of \[\.\.\.\(res\.others \|\| \[\]\), \.\.\.\(res\.extras \|\| \[\]\)\]\) if \(x\) x\.mno = mno; \}/);
  assert.match(e, /\.\.\.\(wmno0 \? \{ mno: wmno0 \} : \{\}\)/);
  assert.match(e, /const wmno = this\.mNew\(\); wmno0 = wmno;/);
});

test('🔧 6: 서버 앱 번호는 ☁T-12 · 찾기도 됨 · 텔레그램도', () => {
  try {
    assert.equal(I.tTag(12), 'T-12');
    I.sidPfx(true);
    assert.equal(I.tTag(12), '☁T-12'); assert.equal(I.mTag(3), '☁M-3'); assert.equal(I.tSuf({ no: 5 }), ' ☁T-5');
    assert.match(N.sellText({ name: '비트코인', no: 12, pct: -1, pnl: -1, why: '손절', holdMin: 1, mode: 'live' }), /비트코인 ☁T-12/);
    assert.deepEqual(I.parseSid('☁T-12'), { kind: 't', no: 12 });
  } finally { I.sidPfx(false); }
  assert.equal(I.tTag(12), 'T-12');
  assert.match(read('app/js/main.js'), /if \(SRV_HOST\) sidPfx\(true\);/);
  assert.match(read('app/js/srvview.js'), /☁T-\$\{\+p\.no\}/);
  assert.doesNotMatch(read('app/js/dash.js'), /"sid">T-\$\{/);
});

test('🔧 7: 손절 매도 안 됨 알림 · 손절선·목표가 줄에 매매 번호', () => {
  const pos = { name: '리플', no: 77, market: 'KRW-XRP', qty: 1, exitFail: { since: 0, n: 3, err: 'x', why: 'stop' } };
  assert.match(ES.methods.exitFailLine(pos, 60e3), /^🚨 리플 T-77 손절 매도가/);
  const e = read('app/js/engine.js');
  assert.match(e, /`🚨 \$\{pos\.name\}\$\{tSuf\(pos\)\} \$\{why === 'stop'/);
  assert.match(e, /`🎯 \$\{pos\.name\}\$\{tSuf\(pos\)\} \$\{sh === 'hard'/);
});

test('🔧 8: 다시 켜진 뒤 보기만 창도 이어 켬 · 묻는 창 없이 (애매하면 안 켜고 알림) · 기다리는 띠는 작게 접힘', () => {
  const m = read('app/js/main.js');
  assert.match(m, /if \(resumeWant\(req, !!engine\.timer\)\) \{/);
  assert.match(m, /if \(await startGate\(null, false\)\)/);
  assert.match(m, /if \(g\.unsure && !ask\) \{[^\n]*return false; \}\n\s+if \(g\.unsure && confirm\(FORCE_ASK\)\)/);
  const r = rig({ busy0: true }); r.u.found('v2'); r.u.apply();
  assert.match(U.bannerHtml(r.u.get()), /data-upd="min"/);
  r.u.mini(true);
  assert.equal(U.bannerHtml(r.u.get()), '<button type="button" data-upd="open" aria-label="새 버전 기다리는 중">⏳</button>');
  assert.equal(r.u.get().state, 'wait', '작게 해도 기다림은 그대로');
  r.u.mini(false); assert.match(U.bannerHtml(r.u.get()), /끝나면 적용할게요/);
  assert.match(m, /k === 'min'\) upd\.mini\(true\)/);
  assert.match(read('app/style.css'), /\.upd\.mini\{/);
});
