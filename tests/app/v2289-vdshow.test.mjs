// 🔧 v228.9 '모든 내용을 폰에도' 빈칸: 백업엔 안 넣는(그 기계에서 다시 셈) 기록 중 화면이 읽는 것
//  🌵 가뭄 완화(buyStr) · 📐 자리 성적(setupStats · setupStatsTF) · 🧪 운 거르기(robust) → 서버 모드 폰도 서버 값을 보여 줌
//  백업·옮기기(SKIP)는 그대로 · 보유·설정·키·장치마다 다른 것은 여전히 안 보냄 · 나오면 이 폰 값 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
const pm = new Map();
globalThis.localStorage = { getItem: k => (pm.has(k) ? pm.get(k) : null), setItem: (k, v) => pm.set(k, String(v)), removeItem: k => pm.delete(k), clear: () => pm.clear(), key: i => [...pm.keys()][i] ?? null, get length() { return pm.size; } };
const { memLS, makeFakeSrv, CFG, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const { makeVdHost, makeViewData, viewOk, VD_SHOW, VD_DENY } = await import('../../app/js/viewdata.js');
const { SKIP } = await import('../../app/js/backup.js');
const { makeLink } = await import('../../app/js/srvlink.js');
const { makeDataUse } = await import('../../app/js/datause.js');
const L = await import('../../server/lib.mjs');

const SECRET = 'sk-ant-REALKEY-abcdefgh12345678';
const SRV = {
  buyStr: { day: '2026-12-25', lvl: 'loose', why: '3시간 못 삼' },
  setupStats: { at: 1.8e12, coins: { 'KRW-BTC': { n: 120, ev: 0.31 } } },
  setupStatsTF: { at: 1.8e12, ver: 203, coins: { 'KRW-ETH': { n1: 30000, ev: 0.12 } } },
  robust: { at: 1.8e12, day: '2026-12-25', items: { cnBonus: { st: 'ok', ko: '합의 가점' } } },
  levels: { TARO: { lv: 3 } },
  lastResult: { at: 1, decision: 'HOLD' }, chartSel: { market: 'KRW-BTC' }, settings: { claudeKey: SECRET }, state: { positions: [{ market: 'KRW-BTC' }] },
};
function srvStore(init) {
  const ls = memLS(Object.fromEntries(Object.entries(init).map(([k, v]) => ['pt.' + k, JSON.stringify(v)])));
  const ver = {};
  return { S: { IDB_KEYS: S.IDB_KEYS, LS_CAP: S.LS_CAP, capBySource: S.capBySource, rawOf: k => ls.getItem('pt.' + k), keyVer: k => ver[k] || 0 }, ls, put(k, v) { ls.setItem('pt.' + k, JSON.stringify(v)); ver[k] = (ver[k] || 0) + 1; } };
}
const WANT = ['buyStr', 'setupStats', 'setupStatsTF', 'robust', 'levels', 'lastResult', 'chartSel', 'settings', 'state'];
function rig({ route = false, now = () => Date.now() } = {}) {
  localStorage.clear(); S.clearViewData(); S.setLeaseHold('');
  S.save('buyStr', { day: '2026-12-20', lvl: 'normal' }); S.save('robust', { at: 1, items: {} }); // 이 폰의 낡은 값
  S.setLeaseHold('srv');
  const F = makeFakeSrv(); const st = srvStore(SRV);
  F.vdHost = makeVdHost({ S: st.S, ls: st.ls, engine: { cfg: { claudeKey: SECRET }, st: { orderIntents: [] }, busy: false } }); F.dataRoute = route;
  const du = makeDataUse({ ls: memLS(), setI: () => 0, now });
  const link = makeLink({ cfg: () => CFG, fetchImpl: F.fetch, du, setI: () => 0, ls: memLS(), hidden: () => false });
  const got = [];
  const vd = makeViewData({ link, S: { ...S, setViewData: (k, r) => { got.push(k); S.setViewData(k, r); } }, du, now, setI: () => 0, hidden: () => false, wait: () => tick(5) });
  vd.start(); for (const k of WANT) vd.want(k);
  return { F, st, vd, got, du };
}
const end = vd => { vd.stop(); S.clearViewData(); S.setLeaseHold(''); };

test('허용: 화면이 읽는 다시 셈 기록 4개는 보냄 · 백업(SKIP)엔 그대로 안 들어감 · 나머지 SKIP·보유·설정·키는 그대로 막음', () => {
  assert.deepEqual([...L.VD_SHOW].sort(), [...VD_SHOW].sort(), 'runner 와 앱 목록이 같음');
  for (const k of VD_SHOW) { assert.ok(SKIP.has(k), `${k} 백업엔 여전히 안 넣음`); assert.equal(viewOk(k), true, k); assert.equal(L.viewKeyOk(k), true, k); }
  for (const k of [...SKIP].filter(k => !VD_SHOW.includes(k))) { assert.equal(viewOk(k), false, k); assert.equal(L.viewKeyOk(k), false, k); }
  for (const k of [...VD_DENY, 'srvLease', 'leaseMe', 'aicache', 'settings.bad']) { assert.equal(viewOk(k), false, k); assert.equal(L.viewKeyOk(k), false, k); }
  assert.deepEqual([...L.VIEW_SKIP].sort(), [...SKIP].sort(), 'runner SKIP 사본은 앱 SKIP 그대로');
});

for (const route of [false, true]) {
  test(`폰 (${route ? '다시 깐 runner /srv/data' : '지금 서버 ackAudit 터널'}): 🌵·📐·🧪 서버 값 · 마지막 결과·차트 고른 코인·설정·보유는 안 옴 · 나오면 이 폰 값`, async () => {
    let t = 1.8e12; const c = rig({ route, now: () => t });
    const r = await c.vd.pull('enter');
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(c.vd.D.route, route ? 'data' : 'tunnel');
    assert.deepEqual(new Set(c.got), new Set(['buyStr', 'setupStats', 'setupStatsTF', 'robust', 'levels']));
    for (const k of ['buyStr', 'setupStats', 'setupStatsTF', 'robust']) assert.deepEqual(S.load(k, null), SRV[k], k);
    for (const k of ['lastResult', 'chartSel', 'settings', 'state']) assert.equal(S.hasViewData(k), false, k);
    assert.ok(c.du.get().today.d > 0, '📶 기록(d)');
    // 서버에서 바뀌면 그것만
    c.st.put('robust', { ...SRV.robust, items: { cnBonus: { st: 'fail', ko: '합의 가점' } } }); t += 60e3; c.got.length = 0;
    for (const k of WANT) c.vd.want(k);
    assert.equal((await c.vd.pull('poll')).ok, true);
    assert.deepEqual(c.got, ['robust']); assert.equal(S.load('robust', null).items.cnBonus.st, 'fail');
    // 보기만 중 화면이 써도 폰 저장소는 그대로 · 나오면 이 폰 값
    S.save('buyStr', { day: 'x', lvl: 'tight' });
    assert.equal(localStorage.getItem('pt.buyStr'), JSON.stringify({ day: '2026-12-20', lvl: 'normal' }));
    end(c.vd);
    assert.deepEqual(S.load('buyStr', null), { day: '2026-12-20', lvl: 'normal' });
    assert.deepEqual(S.load('robust', null), { at: 1, items: {} });
    assert.equal(S.load('setupStats', null), null);
    assert.ok(c.F.calls.every(x => x.p !== '/srv/cmd' || x.body?.arg?.m?.startsWith?.('KRW-ZZVD')), '매매 명령 없음');
  });
}

test('키가 섞인 다시 셈 기록은 안 보냄 (양쪽)', async () => {
  const c = rig({ route: true });
  c.st.put('robust', { at: 2, note: `키 ${SECRET}` });
  c.F.masks = [SECRET];
  assert.equal((await c.vd.pull('enter')).ok, true);
  assert.equal(S.hasViewData('robust'), false);
  assert.deepEqual(S.load('robust', null), { at: 1, items: {} }, '이 폰 값 그대로 (키 없음)');
  end(c.vd);
});

test('판 번호 v228.9 · README 맨 위', async () => {
  const fs = await import('node:fs');
  const rd = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  assert.match(rd('app/sw.js'), /^const V = 'pt-v228\.167';$/m);
  assert.match(rd('app/js/update.js'), /APP_V = 'v228\.167'/);
  const rm = rd('app/README.md');
  assert.ok(rm.indexOf('## 🔧 v228.9') > 0 && rm.indexOf('## 🔧 v228.9') < rm.indexOf('## 🔧 v228.8'), 'README 새 판이 맨 위');
});
