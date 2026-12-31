// 🔧 Wave 1 검사 고침: 👀 무진 보기만 창 · 🧭 놓친 이유 나중에 채움 · 💡 수첩 순번·오래된 것 · ⚙ 채팅 찾기 동안 쉼
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/lab.js');
const MJ = await import('../../app/js/labmj.js');
const EH = await import('../../app/js/labeh.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const TOK = '123456789:AAH' + 'abcdefghijklmnopqrstuvwxyz0123', CHAT = '987654321';
const T0 = Date.parse('2026-12-21T00:05:00Z');
const engM = (o = {}) => ({ st: { kill: false, positions: [], orderIntents: [], ...(o.st || {}) }, cfg: { mode: 'live', ...(o.cfg || {}) }, prices: o.prices || {}, pxAt: o.pxAt || {}, timer: 1, closing: new Set(), sellBusy: new Set(), saves: 0, save() { this.saves++; }, toggleKill(w) { this.st.kill = !this.st.kill; this.st.killWhy = this.st.kill ? w : null; this.kills = (this.kills || 0) + 1; }, ...o.x });

test('👀 보기만 창(roOn · roWatch): 무진은 손절선·잠금을 안 고치고 저장·멈춤·알림 안 함', async () => {
  S.save('labMjSt', {});
  const mk = () => { const p = { id: 'a', market: 'KRW-A', name: 'A', qty: 1, entry: 100, stop: 0, initStop: 98, mode: 'live' }; const e = engM({ st: { positions: [p] }, prices: { 'KRW-A': 100 }, pxAt: { 'KRW-A': { at: T0 } }, x: { roOn: true } }); e.closing.add('ghost'); return { p, e }; };
  // mjInstall 의 go(): 보기만이면 아무것도 안 함
  const { p, e } = mk(); const fns = [];
  const realST = globalThis.setTimeout; globalThis.setTimeout = (f) => { fns.push(f); return 0; };
  try { MJ.mjInstall(e, { setI: f => fns.push(f), srv: () => null }); } finally { globalThis.setTimeout = realST; }
  for (const f of fns) f();
  await new Promise(r => realST(r, 20));
  assert.equal(p.stop, 0, '손절선 그대로'); assert.equal(e.saves, 0, '저장 안 함'); assert.ok(e.closing.has('ghost'));
  // mjTick 직접도 보기만이면 쉼 (6분 뒤에도 잠금 안 풂 · 알림·멈춤 없음)
  const sent = [], send = (t, k) => sent.push([t, k]);
  assert.equal(await MJ.mjTick(e, { now: T0, ver: 'vX', send }), null);
  assert.equal(await MJ.mjTick(e, { now: T0 + 6 * 60e3, ver: 'vX', send }), null);
  assert.ok(e.closing.has('ghost')); assert.equal(p.stop, 0); assert.equal(e.saves, 0); assert.equal(e.kills, undefined); assert.equal(sent.length, 0);
  assert.equal(L.labStaff('guard').status, 'wait'); assert.match(L.labStaff('guard').line, /보기만 창/);
  assert.deepEqual(MJ.mjLoad(), {}, '무진 기록도 안 씀');
  // 저장소 보기만 (roWatch) 도 같음
  const b = mk(); b.e.roOn = false; S.storeIssue.bigHold = 'ro';
  try { assert.equal(await MJ.mjTick(b.e, { now: T0, ver: 'vX', send }), null); assert.equal(b.p.stop, 0); assert.equal(b.e.saves, 0); } finally { S.storeIssue.bigHold = ''; }
  // 매매하는 창은 그대로 고침
  const c = mk(); c.e.roOn = false;
  await MJ.mjTick(c.e, { now: T0, ver: 'vX', send });
  assert.equal(c.p.stop, 98); assert.equal(c.e.saves, 1);
  assert.match(read('app/js/labmj.js'), /const go = \(\) => \{ try \{ if \(mjRo\(eng\)\) return;/);
});

test('🧭 놓친 이유: 훑을 때 진단이 아직 안 나눴으면 확인 중 → 나중에 나누면 그 이유로 채움 · 2시간 지나도 기록 없으면 못 봄', async () => {
  S.save('labEhSt', {}); S.save('surgeLog', []);
  const now = Date.parse('2026-12-21T05:00:10Z'); // 14:00 KST (실험 시각 아님)
  const polls = Array.from({ length: 61 }, (_, i) => ({ at: now - (60 - i) * 60e3, px: { 'KRW-A': i > 30 ? 105 : 100, 'KRW-B': i > 20 ? 106 : 100 } }));
  const e = { cfg: { mode: 'dry' }, st: { day: {}, positions: [] }, llm: { ready: false }, polls };
  // 급등 30분 전 끝 · 진단 기록은 아직 안 나눔 (c 없음)
  const tA = now - 29 * 60e3;
  S.save('surgeLog', [{ m: 'KRW-A', t0: now - 30 * 60e3, t1: tA }]);
  await EH.ehTick(e, { now, series: async () => ({ list: [], btc: null }) });
  let v = EH.ehLoad(); assert.equal(v.miss.length, 2);
  const a = v.miss.find(x => x.m === 'KRW-A'); assert.equal(a.why, null); assert.ok(a.t0 > 0 && a.t1 > 0);
  assert.deepEqual(EH.ehTally(v.miss, now).why, [['확인 중', 2]]);
  // 65분 뒤 진단이 나눔 (A: 문턱) · B 는 기록 없음
  const lg = S.load('surgeLog', []); lg[0].c = 'g'; S.save('surgeLog', lg);
  const t2 = a.t1 + 71 * 60e3;
  e.polls = []; await EH.ehTick(e, { now: t2 });
  v = EH.ehLoad();
  assert.equal(v.miss.find(x => x.m === 'KRW-A').why, '문턱에서 막음', '나중에 채움');
  assert.equal(v.miss.find(x => x.m === 'KRW-B').why, null, '2시간 전엔 기록 없어도 기다림');
  const bT1 = v.miss.find(x => x.m === 'KRW-B').t1;
  await EH.ehTick(e, { now: bT1 + 2 * 3600e3 + 60e3 });
  v = EH.ehLoad(); assert.equal(v.miss.find(x => x.m === 'KRW-B').why, '못 봄 (기록 없음)');
  const t = EH.ehTally(v.miss, bT1 + 2 * 3600e3 + 60e3); assert.deepEqual(t.why.map(x => x[0]).sort(), ['못 봄 (기록 없음)', '문턱에서 막음']);
  // 순수: 아직 안 나눈 기록이 남아 있으면 2시간 넘어도 기다림 · 17시간이면 포기
  const ev = { m: 'KRW-Z', t0: 0, t1: 1e9 };
  assert.equal(EH.ehWhy(ev, [{ m: 'KRW-Z', t1: 1e9 }], 1e9 + 3 * 3600e3), null);
  assert.equal(EH.ehWhy(ev, [{ m: 'KRW-Z', t1: 1e9 }], 1e9 + 18 * 3600e3), '못 봄 (기록 없음)');
  assert.equal(EH.ehWhy(ev, [], 1e9 + 30 * 60e3), null);
  // 옛 기록 (t0·t1 없음) 은 못 봄으로
  const old = [{ m: 'X', at: now, why: null }]; assert.equal(EH.ehFill(old, [], now), 1); assert.equal(old[0].why, '못 봄 (기록 없음)');
});

test('💡 수첩: 한 번에 3개까지 · 나머지는 순번 안 넘겨 다음 분에 · 10분 넘은 것은 매번 건너뜀', async () => {
  const mk = (id, text, age = 0) => ({ update_id: id, message: { chat: { id: +CHAT }, date: (T0 - age) / 1e3, text } });
  let q = [mk(1, '💡 a'), mk(2, '인사'), mk(3, '💡 b'), mk(4, '💡 c'), mk(5, '💡 d'), mk(6, '💡 e')];
  const bodies = [];
  EH.ehDeps({ fetch: async (u, init) => { const b = JSON.parse(init.body); bodies.push(b); const off = +b.offset || 0; return { ok: true, json: async () => ({ ok: true, result: q.filter(x => x.update_id >= off) }) }; } });
  const cfg = { tgToken: TOK, tgChat: CHAT }, v = {};
  const g1 = await EH.ehPoll(cfg, v, T0); assert.deepEqual(g1.map(x => x.text), ['a', 'b', 'c']); assert.equal(v.off, 5, '4번까지만 넘김');
  const g2 = await EH.ehPoll(cfg, v, T0 + 60e3); assert.deepEqual(g2.map(x => x.text), ['d', 'e'], '버리지 않고 다음 분에'); assert.equal(v.off, 7);
  // 처음이 아니어도 10분 넘은 것은 건너뜀 (순번은 넘김)
  q = [mk(7, '💡 옛날', 11 * 60e3), mk(8, '💡 새것')];
  const g3 = await EH.ehPoll(cfg, v, T0); assert.deepEqual(g3.map(x => x.text), ['새것']); assert.equal(v.off, 9);
});

test('⚙ 채팅 찾기 누른 뒤 5분은 서버가 봇 메시지를 안 받아 감', async () => {
  S.save('labEhSt', {});
  let polled = 0; EH.ehDeps({ fetch: async () => { polled++; return { ok: true, json: async () => ({ ok: true, result: [] }) }; } });
  const now = Date.parse('2026-12-21T05:00:10Z');
  const e = { cfg: { mode: 'dry', tgToken: TOK, tgChat: CHAT }, st: { day: {}, positions: [] }, llm: { ready: false }, polls: [] };
  EH.ehFindMark(now - 60e3);
  await EH.ehTick(e, { now, srv: true }); assert.equal(polled, 0);
  await EH.ehTick(e, { now: now + 5 * 60e3, srv: true }); assert.equal(polled, 1, '5분 지나면 다시');
  EH.ehFindMark(0);
  assert.match(read('app/js/main.js'), /\$\('#tg-find'\)\?\.addEventListener\('click', \(\) => ehFindMark\(\), true\)/);
});
