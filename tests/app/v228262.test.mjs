// v228.262 ⭐ 합산 4점↑은 차트 자리 없음·흔들림 경계로 안 잘리고 6,000원 결재 · 🔄 폰과 서버 같이 바꿈
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), U = await import('../../app/js/srvupd.js'), { runResearch } = await import('../../app/js/agents.js');
const ON = { aceSign: 'code', meetCode: 'on', meetEase: 'on', meetSmall: 'on', twoTier: 'on', fastTrack: 'on', ksVote: 'on' };
const SU0 = { id: null, ev: null, part: 0, anti: [] };
const pick = (m, name, su, q = 1, mc) => ({ market: m, name, ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q, sim: mc ? { pass: true, mc } : null, book: null, su });
const llm = (sc, P) => { const calls = []; return { calls, async ask(q) { calls.push(q.who); const items = P.map((p, i) => ({ market: p.market, score: (sc[q.who] || [])[i] ?? 0, view: '보통', evidence: ['근거 1'] })); return { json: q.who === 'VIBE' ? { regime: 'risk_on', summary: '', evidence: [], items } : { summary: '', mood: '', news: [], items }, text: '' }; } }; };
const W1 = Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 1 }]));
const run = async (cfg = {}, sc = { TARO: [2, 1, 2], DIANA: [2, 0, 2], LEVI: [1, 0, 1] }, hv) => {
  const P = [pick('KRW-AAA', '에이', SU0, 12), pick('KRW-BBB', '비비', SU0), pick('KRW-CCC', '씨씨', SU0, 10)], said = [], L = llm(sc, P);
  const r = await runResearch(L, { cfg: { ...S.DEFAULT_SETTINGS, ...ON, scoreCenter: 'off', codeCrew: false, style: 'scalp', relayUrl: '', preCheck: false, chartScalp: 'on', openDebate: true, zenOff: true, mode: 'live', ...cfg }, snap: { picks: P, market: {}, su: true }, openDebate: true, zenOff: true, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: { ...W1, Q: { n: 8, w: 0.5 }, KNN: { n: 8, w: 0 }, SETUP: { n: 8, w: 1 } }, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 59 },
    { busy() {}, say: (a, t) => said.push(`${a} ${t}`), note() {}, recall: () => [], consensus() {} });
  return { r, said, L };
};
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('⭐ 진짜 회의: 4점↑은 차트 자리가 없어도 심사 · 4점 아래는 예전처럼 자름 · 끄면 예전', async () => {
  const a = await run(), b = a.r.board, t = m => b.find(x => x.market === m);
  assert.ok(t('KRW-AAA').total >= 4, `에이 ${t('KRW-AAA').total}`); assert.ok(t('KRW-BBB').total < 4);
  assert.equal(t('KRW-AAA').su4, 1); assert.equal(t('KRW-CCC').su4, 1); assert.equal(t('KRW-BBB').su4, undefined);
  assert.doesNotMatch(String(a.r.notes?.['KRW-AAA']), /차트 자리 없음/); assert.match(a.r.notes['KRW-BBB'], /차트 자리 없음/);
  assert.ok(a.said.some(x => /⭐ 에이 .*차트 자리가 없어도 심사해요/.test(x))); assert.notEqual(a.r.reason, 'weak');
  const off = await run({ fastTrack: 'off' }); assert.match(off.r.notes['KRW-AAA'], /차트 자리 없음/); assert.ok(!off.r.board.some(x => x.su4));
});
test('⭐ 경계: 4.0점부터 · 큰 악재·AI 직원이 안 본 줄은 아님', () => {
  const c = { ...ON, mode: 'live' };
  assert.equal(K.hiPass(c, { total: 4 }), true); assert.equal(K.hiPass(c, { total: 3.99 }), false); assert.equal(K.hiPass(c, { total: 9, hv: '큰 악재' }), false); assert.equal(K.hiPass(c, { total: 9, ai0: 1 }), false); assert.equal(K.hiPass({ ...c, aceSign: 'haiku' }, { total: 9 }), false); assert.equal(K.hiPass(c, null), false);
});
test('👔 결재: 자리 없는 4점↑은 6,000원 꼬리표 · 치명 위험·가진 코인은 거절', async () => {
  const f = (mc, held = {}) => K.ksSign({ cfg: { ...ON, mode: 'live' }, hk: { verdict: 'approve', mc }, pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {} }, row: { cnK: 4, parts: { DIANA: 1, LEVI: 1, NOVA: 1, TARO: 1 }, su4: 1 }, score: 6.86, need: 1.25, conf: 70 }, { bad: () => [], held: async () => ({ dup: false, n: 0, names: [], ...held }), full: () => false });
  const r = await f({ verdict: 'PASS', k: 1, why: [] }); assert.equal(r.a.decision, 'BUY'); assert.equal(r.tt, 'setup'); assert.match(r.a.summary, /차트 자리 없음\(4점↑\).*6,000원/); assert.equal(r.a.size_multiplier, 0.5);
  assert.equal((await f({ verdict: 'REJECT', why: ['0.3%에 4배 매도벽'] })).a.decision, 'HOLD'); assert.equal((await f({ verdict: 'PASS', k: 1, why: [] }, { dup: true })).a.decision, 'HOLD');
});
test('🔄 폰이 새 버전이면 서버가 아직 몰라도 바로 보냄 · 바쁘면 기다림 · 서버에 새 파일이 안 보이면 다시', async () => {
  assert.deepEqual(U.suVer('', 'v228.261', 'v228.282'), { newVer: 'v228.282', own: 1 }); assert.deepEqual(U.suVer('v228.282', 'v228.261', 'v228.282'), { newVer: 'v228.282' }); assert.deepEqual(U.suVer('v228.282', 'v228.282', 'v228.282'), { newVer: 'v228.282' }); assert.deepEqual(U.suVer('', '', 'v228.282'), { newVer: '' });
  const ls = new Map(), LS = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: k => ls.delete(k) }; let t = 1e9, n = 0, msg = '이미 새 앱이에요';
  ls.set(U.SU.lastKey, JSON.stringify({ v: 'v228.261', at: t - 60e3 }));
  const u = U.makeSrvUpd({ appV: 'v228.282', ls: LS, now: () => t, urgent: true, checkMs: 5e3, send: async () => { n++; return { ok: true, msg }; } }), step = bz => u.step({ ...U.suVer('', 'v228.261', 'v228.282'), bz, v: 'v228.261' }), tick = () => new Promise(r => setTimeout(r, 5));
  for (const b of ['주문', '회의', '결재']) { assert.equal(step(b).state, 'wait', b); t += 5e3; } assert.equal(n, 0);
  assert.equal(step('').state, 'going'); await tick(); assert.equal(n, 1); assert.equal(u.going(), false);
  t += 91e3; msg = '새 앱으로 (v228.262)'; assert.equal(step('').state, 'going'); await tick(); assert.equal(n, 2); assert.equal(u.step({ newVer: '', bz: '', v: 'v228.282' }).state, 'done');
});
const SL = await import('../../app/js/srvlink.js'), VW = await import('../../app/js/viewer.js'), { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
test('📶 화면이 무거워 시계만 멈췄으면 밀린 글을 2초 기다려 연결을 안 끊음 · 진짜 얼었으면 끊고 새로', async () => {
  let t = 1e9; const F = makeFakeSrv({ now: () => t }), ints = [], got = [];
  const link = SL.makeLink({ cfg: () => CFG, dev: 'g', fetchImpl: F.fetch, ls: memLS(), now: () => t, hidden: () => false, setI: (f, ms) => { ints.push([f, ms]); return ints.length; }, setT: () => 1, clrT() {}, onFrame: f => got.push(f) }), watch = () => ints.find(x => x[1] === 1000)[0]();
  link.start(); assert.ok(await until(() => got.some(f => f.t === 'snap'))); watch(); const c = link.L.conn;
  t += 9e3; watch(); assert.equal(link.L.conn, c, '바로 안 끊음'); link.L.lastByteAt = t + 100; t += 1e3; watch(); t += 1500; watch(); assert.equal(link.L.conn, c, '글이 오면 그대로');
  t += 60e3; watch(); assert.equal(link.L.conn, c); t += 1e3; watch(); t += 1e3; watch(); assert.notEqual(link.L.conn, c, '2초 동안 글이 없으면 새로'); link.stop();
});
const view = (o = {}) => {
  const H = {}, doc = { hidden: false, getElementById: () => null, activeElement: o.active || null, addEventListener: (k, f) => { (H[k] ||= []).push(f); } }; let t = 5e9, n = 0; const ls = memLS(), logs = [];
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: { result() {} }, doc, ls, dev: 'z', appV: '', now: () => t, fetchImpl: async u => { if (/bithumb\.com/.test(u) && !o.off) return { ok: true, status: 200, text: async () => '[]' }; throw new Error('Load failed'); }, setI: () => 0, setT: () => 0, LP: null, pushLog: (w, x) => logs.push(x), confirm: () => true, reload: () => { n++; } });
  v.V.on = true; v.link.L.on = true; v.link.L.visAt = t; v.V.visAt = t;
  return { v, H, doc, logs, fire: k => (H[k] || []).forEach(f => f()), get n() { return n; }, async run(s) { for (let i = 0; i < s; i++) { t += 1e3; await v.watch(); } }, add(ms) { t += ms; } };
};
test('🔁 25초 동안 안 이어지면 앱을 저절로 한 번만 새로 엶 · 폰 인터넷이 없거나 글 쓰는 중이면 안 함', async () => {
  const a = view(); await a.run(20); assert.equal(a.n, 0); await a.run(8); assert.equal(a.n, 1); await a.run(60); assert.equal(a.n, 1, '10분에 한 번');
  const b = view({ off: true }); await b.run(40); assert.equal(b.n, 0); const c = view({ active: { tagName: 'INPUT' } }); await c.run(40); assert.equal(c.n, 0);
});
test('👀 아이폰이 숨김이라고 잘못 알려도 만지면 다시 이음 · 진짜 숨김이면 안 이음', async () => {
  const a = view(); a.doc.hidden = true; a.fire('visibilitychange'); const r0 = a.v.link.L.resumes;
  a.add(10e3); await a.v.watch(); assert.equal(a.v.link.L.resumes, r0); assert.equal(a.v.link.status().hidden, true);
  a.fire('touchstart'); assert.equal(a.v.link.status().hidden, false); assert.equal(a.v.link.L.resumes, r0 + 1);
  a.add(5e3); a.fire('visibilitychange'); assert.equal(a.v.link.status().hidden, true, '다시 숨으면 숨김'); await tick();
});
