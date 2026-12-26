// 🧾 v228.25 서버 모드 폰 🧠 AI 비용 카드 전체(오늘·7일·비중·줄 목록)를 서버 요약으로 · 메뉴 'AI 오늘' 칩과 합계 같게 · 예전 서버면 이 폰 기록 + 안내
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const AC = await import('../../app/js/acsum.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const D = '2026-12-26', WK = '2026-12-20';

test('요약: 오늘·7일 원 · 7일 큰 순 · 이상한 키·기타는 ETC · 작고 줄 수 한도 · 넘친 줄은 기타로 합쳐 합계 그대로', () => {
  const p = AC.awPack([['INSP', 120.4], ['ACE', 300.6], ['기타', 2], ['bad key', 1]], [['ACE', 2000], ['INSP', 900], ['ZEN', 50], ['기타', 5]], D, 424);
  assert.deepEqual(p, { d: D, t: 424, k: [['ACE', 301, 2000], ['INSP', 120, 900], ['ZEN', 0, 50], ['ETC', 3, 5]] });
  const u = AC.awUnpack(p);
  assert.equal(u.ok, true); assert.equal(u.d, D); assert.equal(u.t, 424);
  assert.deepEqual(u.today, { ACE: 301, INSP: 120, ZEN: 0, '기타': 3 });
  assert.deepEqual(u.rows.map(r => r[0]), ['ACE', 'INSP', 'ZEN', '기타']);
  // 오늘만 있는 직원(7일 목록에 아직 없음)도 줄에 나옴
  assert.deepEqual(AC.awPack([['RISK', 7]], [], D, 7).k, [['RISK', 7, 7]]);
  // 큰 입력: 100명 · 긴 키 → 한도 안 · 합계 그대로
  const big = Array.from({ length: 100 }, (_, i) => ['K' + 'X'.repeat(20) + i, 100000 - i]);
  const q = AC.awPack(big, big, D, 1);
  assert.ok(JSON.stringify(q).length <= AC.AW.max, JSON.stringify(q).length);
  assert.ok(q.k.length <= AC.AW.rows);
  assert.equal(q.k.reduce((s, r) => s + r[2], 0), big.reduce((s, r) => s + r[1], 0));
  assert.equal(q.k.reduce((s, r) => s + r[1], 0), big.reduce((s, r) => s + r[1], 0));
  assert.equal(q.k[0][0], big[0][0]); assert.equal(q.k.at(-1)[0], 'ETC');
  // 이상한 입력
  assert.equal(AC.awUnpack(null).ok, false); assert.equal(AC.awUnpack({ k: 'x' }).ok, false);
  assert.deepEqual(AC.awUnpack({ k: [['bad key', 1, 2], 'x', ['ACE', -5, 'y']] }).rows, [['ACE', 0]]);
  assert.deepEqual(AC.awPack(null, undefined, D, NaN), { d: D, t: 0, k: [] });
});

test('서버: 비용 요약은 따로 st 로 · 바뀔 때만 · 5초마다 · 오늘 AI 비용이 바뀌면 바로 · snap 에도', () => {
  const sent = []; let T = 1e6, calls = 0;
  const engine = { st: { positions: [], day: { date: D, aiKRW: 100 } }, cfg: {}, tick: async () => {}, equity: () => 0 };
  let ct = [['INSP', 60], ['ACE', 40]];
  const ls = { getItem: k => (k === H.SRV_HOST_KEY ? '1' : null), setItem() {}, removeItem() {} };
  const h = H.makeSrvHost({ engine, S: { load: () => null }, ls, emit: f => sent.push(f), ui: {}, setI: () => 0, now: () => T, awSum: () => { calls++; return AC.awPack(ct, ct, D, engine.st.day.aiKRW); } });
  const aws = () => sent.filter(f => f.t === 'st' && f.d.aw);
  h.emitLoop();
  assert.equal(aws().length, 1); assert.deepEqual(Object.keys(aws()[0].d), ['aw']);
  assert.ok(JSON.stringify(aws()[0]).length < H.EMIT.awMax + 50);
  T += 250; h.emitLoop(); assert.equal(calls, 1); assert.equal(aws().length, 1); // 5초 안 · 비용 그대로: 계산도 안 함
  T += H.EMIT.acMs; h.emitLoop(); assert.equal(calls, 2); assert.equal(aws().length, 1); // 같음 → 안 보냄
  // AI 를 한 번 부름 → 5초 안이어도 바로 다시 셈 (칩과 카드가 같이)
  engine.st.day.aiKRW = 130; ct = [['INSP', 90], ['ACE', 40]];
  T += 250; h.emitLoop(); assert.equal(calls, 3); assert.equal(aws().length, 2);
  assert.equal(aws()[1].d.aw.t, 130); assert.deepEqual(aws()[1].d.aw.k[0], ['INSP', 90, 90]);
  // day 칸(칩 값)도 같은 값
  assert.equal(sent.filter(f => f.t === 'st' && f.d.day).at(-1).d.day.ai, 130);
  assert.equal(h.api.snap().aw.t, 130);
  // 너무 큰 값 · 계산 실패: 지난 것 그대로 · 안 보냄
  const bad = H.makeSrvHost({ engine, S: { load: () => null }, ls, emit: () => {}, ui: {}, setI: () => 0, now: () => T, awSum: () => { throw new Error('x'); } });
  assert.equal(bad.api.snap().aw, undefined);
  // awSum 없는 예전 호출: aw 없음
  const s2 = []; const h2 = H.makeSrvHost({ engine, S: { load: () => null }, ls, emit: f => s2.push(f), ui: {}, setI: () => 0 });
  h2.emitLoop(); assert.ok(!s2.some(f => f.d?.aw)); assert.equal(h2.api.snap().aw, undefined);
});

const mkViewer = () => {
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-9', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  return { v, engine };
};
// main.js srvCostView 와 같은 판정 (viewer.V → 요약)
const scOf = V => { const u = AC.awUnpack(V.M?.aw); return u.ok ? u : { ...u, old: !!(+V.M?.snapAt > 0) }; };

test('폰: 서버 줄(다인 있음 · 오늘 0원 아님)을 그리고 이 폰의 낡은 aicost(도현만)는 안 봄 · 합계 = 칩 값', () => {
  mem.clear();
  S.save('aicost', { [WK]: { ZEN: 500 } }); // 폰에 남은 낡은 기록: 지난 도현만 · 오늘 0원
  const { v, engine } = mkViewer();
  const aw = AC.awPack([['INSP', 210], ['ACE', 520], ['BULL', 33], ['INSP_REFL', 12]], [['ACE', 3000], ['INSP', 1500], ['BULL', 400], ['INSP_REFL', 80]], D, 775);
  v.frame({ t: 'st', q: 1, d: { aw, day: { d: D, ai: 775 } } });
  assert.deepEqual(v.V.M.aw, aw);
  assert.equal(engine.st.day.aiKRW, 775); // 메뉴 칩 값
  const local = { ct: () => J.costByAgent(D), cw: () => J.costByAgent(WK) };
  assert.deepEqual(local.cw(), [['ZEN', 500]]); // 낡은 폰 기록
  const cv = AC.costView(scOf(v.V), local);
  assert.equal(cv.src, 'srv');
  assert.deepEqual(cv.cw.map(r => r[0]), ['ACE', 'INSP', 'BULL', 'INSP_REFL']);
  assert.ok(!cv.cw.some(r => r[0] === 'ZEN'));
  const today = Object.fromEntries(cv.ct);
  assert.equal(today.INSP, 210); assert.ok(today.ACE > 0);
  assert.equal(cv.ct.reduce((s, x) => s + x[1], 0), engine.st.day.aiKRW); // 카드 오늘 합 = 칩
  // main.js 가 이 판정·합계 줄·(서버) 표시를 씀
  const m = read('app/js/main.js');
  assert.match(m, /function srvCostView\(\) \{[^\n]*viewer\?\.on[^\n]*awUnpack\(V\.M\?\.aw\)[^\n]*old: !!\(\+V\.M\?\.snapAt > 0\)/);
  assert.match(m, /\{ ct, cw, src: cSrc \} = costView\(srvW, \{ ct: \(\) => J\.costByAgent\(today\), cw: \(\) => J\.costByAgent\(wk\) \}\), swOk = cSrc === 'srv'/);
  assert.match(m, /<th>오늘\$\{swL\}<\/th><th>최근 7일\$\{swL\}<\/th>/);
  assert.match(m, /<td><b>합계<\/b><\/td><td><b>\$\{won\(engine\.st\.day\.aiKRW\)\}원<\/b><\/td>/);
  assert.match(m, /\$\('#aicost'\)\.textContent = `AI 오늘 \$\{won\(st\.day\.aiKRW\)\}원/); // 칩도 같은 값
  assert.match(m, /awSum: \(\) => \{[^\n]*awPack\(J\.costByAgent\(td\), J\.costByAgent\(wk\), td, engine\.st\?\.day\?\.aiKRW\)/);
  assert.match(m, /crewCost = sc\?\.ok \? \{ \.\.\.sc\.today \}/); // 사무실 카드도
  // 다인 이름 (nameOf) 그대로
  assert.match(m, /const costName = w => [^\n]*nameOf\(w\)/);
});

test('예전 서버 (snap 은 왔는데 aw 없음) → 이 폰 기록 + 안내 · 아직 못 받음 → 잠깐 이 폰 기록 · 서버 모드 아님 → 그대로', () => {
  mem.clear(); S.save('aicost', { [D]: { ZEN: 9 } });
  const local = { ct: () => J.costByAgent(D), cw: () => J.costByAgent(WK) };
  const { v } = mkViewer();
  assert.equal(AC.costView(scOf(v.V), local).src, 'wait');
  v.frame({ t: 'snap', q: 1, d: { pos: [], run: {}, day: { d: D, ai: 9 } } });
  const sc = scOf(v.V);
  assert.ok(+v.V.M.snapAt > 0);
  const cv = AC.costView(scOf(v.V), local);
  assert.equal(cv.src, 'old'); assert.deepEqual(cv.cw, [['ZEN', 9]]);
  assert.equal(sc.ok, false);
  assert.equal(AC.costView(null, local).src, 'local');
  assert.deepEqual(AC.costView(null, local).cw, [['ZEN', 9]]);
  const m = read('app/js/main.js');
  assert.match(m, /srvW\.old \? '☁️ 서버 앱이 예전 버전이라 원 금액·직원 줄은 이 폰 기록이에요/);
  // 새 접속(enter)은 지난 요약을 버림 (V.M 새로)
  assert.match(read('app/js/viewer.js'), /V\.M = \{ pos: \[\], run: \{\}, day: \{\}, mode: \{\} \};/);
});
