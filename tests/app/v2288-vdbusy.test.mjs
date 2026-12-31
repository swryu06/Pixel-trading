// 🔧 v228.8: 서버 앱이 잠깐 못 답함 (다시 읽기·메모리 정리·400) ≠ 예전 서버 앱 → 10분 쉬지 않고 다음 받기 때 다시
import test from 'node:test';
import assert from 'node:assert/strict';
const pm = new Map();
globalThis.localStorage = { getItem: k => (pm.has(k) ? pm.get(k) : null), setItem: (k, v) => pm.set(k, String(v)), removeItem: k => pm.delete(k), clear: () => pm.clear(), key: i => [...pm.keys()][i] ?? null, get length() { return pm.size; } };
const { memLS, makeFakeSrv, CFG, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const { makeVdHost, makeViewData, VD, VD_MSG } = await import('../../app/js/viewdata.js');
const { makeLink } = await import('../../app/js/srvlink.js');
const { makeDataUse } = await import('../../app/js/datause.js');

function srvStore(init) {
  const ls = memLS(Object.fromEntries(Object.entries(init).map(([k, v]) => ['pt.' + k, JSON.stringify(v)])));
  const ver = {};
  return { S: { IDB_KEYS: S.IDB_KEYS, LS_CAP: S.LS_CAP, capBySource: S.capBySource, rawOf: k => ls.getItem('pt.' + k), keyVer: k => ver[k] || 0 }, ls, put(k, v) { ls.setItem('pt.' + k, JSON.stringify(v)); ver[k] = (ver[k] || 0) + 1; } };
}
function rig({ now = () => Date.now() } = {}) {
  localStorage.clear(); S.clearViewData(); S.setLeaseHold('srv');
  const F = makeFakeSrv();
  const st = srvStore({ levels: { TARO: { lv: 3 } }, aicost: { day: '2026-12-25', TARO: 10 } });
  F.vdHost = makeVdHost({ S: st.S, ls: st.ls, engine: { cfg: {}, st: { orderIntents: [] }, busy: false } }); F.dataRoute = false;
  const du = makeDataUse({ ls: memLS(), setI: () => 0, now });
  const link = makeLink({ cfg: () => CFG, fetchImpl: F.fetch, du, setI: () => 0, ls: memLS(), hidden: () => false });
  const got = [];
  const vd = makeViewData({ link, S: { ...S, setViewData: (k, r) => { got.push(k); S.setViewData(k, r); } }, du, now, setI: () => 0, hidden: () => false, wait: () => tick(5) });
  vd.start(); vd.want('levels'); vd.want('aicost');
  return { F, st, vd, got };
}
const end = vd => { vd.stop(); S.clearViewData(); S.setLeaseHold(''); };

test('runner 진짜 /cmd: 앱이 다시 읽는 중이면 {ok:false, why:busy} · 400 은 ok:false → 둘 다 예전 버전 아님 · 쉬지 않음', async () => {
  for (const mode of [true, 'bad']) {
    let t = 1.8e12; const c = rig({ now: () => t });
    c.F.pageDown = mode;
    const r = await c.vd.pull('enter');
    assert.ok(r.err, JSON.stringify(r));
    assert.equal(c.F.pageDownLast.json.ok, false, '진짜 runner 답 모양');
    if (mode === true) { assert.equal(c.F.pageDownLast.code, 200); assert.equal(c.F.pageDownLast.json.why, 'busy'); }
    else assert.equal(c.F.pageDownLast.code, 400);
    assert.notEqual(c.vd.D.route, 'off', '10분 쉬지 않음');
    assert.equal(c.vd.D.offUntil, 0);
    assert.doesNotMatch(c.vd.line(), /예전 버전/);
    assert.notEqual(c.vd.status().err, VD_MSG.old);
    assert.deepEqual(c.got, []);
    // 앱이 돌아옴 → 바로 다음 받기에서 받음 (10분 안 기다림)
    c.F.pageDown = false; t += 60e3;
    const r2 = await c.vd.pull('poll');
    assert.equal(r2.ok, true, JSON.stringify(r2));
    assert.deepEqual(new Set(c.got), new Set(['levels', 'aicost']));
    assert.equal(c.vd.D.route, 'tunnel');
    end(c.vd);
  }
});

test('받은 뒤 앱이 다시 읽힘: 받아 둔 화면 값 그대로 · 예전 버전 글 없음 · 돌아오면 바뀐 것만', async () => {
  let t = 1.8e12; const c = rig({ now: () => t });
  assert.equal((await c.vd.pull('enter')).ok, true);
  assert.equal(S.load('levels', {}).TARO.lv, 3);
  c.F.pageDown = true; c.st.put('levels', { TARO: { lv: 5 } }); t += 60e3;
  assert.ok((await c.vd.pull('poll')).err);
  assert.equal(S.load('levels', {}).TARO.lv, 3, '받아 둔 값 그대로');
  assert.notEqual(c.vd.D.route, 'off'); assert.doesNotMatch(c.vd.line(), /예전 버전/);
  c.F.pageDown = false; t += 60e3; c.got.length = 0;
  assert.equal((await c.vd.pull('poll')).ok, true);
  assert.deepEqual(c.got, ['levels']); assert.equal(S.load('levels', {}).TARO.lv, 5);
  end(c.vd);
});

test('예전 서버 앱 (ok:true 확인했어요 · run 없음) 만 10분 쉼 · 그 뒤 다시 확인', async () => {
  let t = 1.8e12; const c = rig({ now: () => t });
  c.F.oldPage = true;
  assert.ok((await c.vd.pull('enter')).err);
  assert.equal(c.vd.D.route, 'off'); assert.match(c.vd.line(), /예전 버전/);
  t += 60e3; assert.equal((await c.vd.pull('poll')).err, 'off');
  c.F.oldPage = false; t += VD.offMs; c.vd.want('levels'); c.vd.want('aicost'); // 탭이 다시 원함 (wantMs)
  assert.equal((await c.vd.pull('poll')).ok, true);
  assert.deepEqual(new Set(c.got), new Set(['levels', 'aicost']));
  end(c.vd);
});

test('판 번호 v228.8 · v228.7(승우 깊이 fabtier) 위에 쌓임 · 모든 app/js 가 서비스 워커 목록에', async () => {
  const fs = await import('node:fs');
  const rd = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  const sw = rd('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228\.222';$/m);
  assert.match(rd('app/js/update.js'), /APP_V = 'v228\.222'/);
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js'))) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(rd('app/js/viewdata.js'), /j\.ok === true && !\('run' in j\)/);
  const rm = rd('app/README.md');
  assert.ok(rm.indexOf('## 🔧 v228.8') < rm.indexOf('## 🧠 v228.7'), 'README 새 판이 맨 위');
});
