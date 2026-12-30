// 🔀 v174 · v175 합치기 (v173 위에): 📅 경제 일정 쉼 + 🕒 시간대 쉼 · ✖ 조합 ×1.5 ↔ 🌫 · 🎲 lr · 🔍 구조 · 💼 · 🔮 ai0 · 저장 바닥 · 카드 접기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/dash.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

test('📅 + 🕒: block 은 두 쉼을 모두 거침 · macroHit 은 block 마다 새로 정함', () => {
  const eng = read('js/engine.js');
  const m = eng.match(/block\(ph, market, skipPos = null, sameTrade = true, noHour = false\) \{[\s\S]*?\n  \}/)[0];
  assert.match(m, /this\.macroHit = null;/); assert.match(m, /this\.macroBlock\?\.\(\)/); assert.match(m, /this\.hourPaused\?\.\(\)/);
  assert.ok(m.indexOf('this.macroHit = null') < m.indexOf('서킷 브레이커'), '앞 검사에서 막혀도 지난 값이 안 남음');
  for (const k of ['macroBlock', 'macroSkip', 'comboFor', 'feeMinFor', 'makerPre', 'makerTick', 'hourPaused', 'hourTick', 'simUpTick']) assert.equal(typeof Engine.prototype[k], 'function', k);
});

test('✖ 조합 ×1.5 는 🌫 회색 · 🎲 lr · 🔍 구조 매수에 안 씀 (README 규칙)', () => {
  const eng = read('js/engine.js');
  assert.match(eng, /const riskShrink = [^\n]*\|\| !!\(res\.gray \|\| res\.lr \|\| res\.via === 'rescue'/);
  assert.match(read('README.md'), /🌫 회색 · 🎲 손절 위험 낮은 후보 · 🔍 구조 매수에는 \*\*절대 안 써요\*\*/);
});

test('🔮 · 📍: AI 직원이 안 본 점수판 줄(ai0)은 빼고 · 10줄 회의도 코인마다 묶음', () => {
  const now = Date.parse('2026-12-21T03:00:00Z'), at = new Date(now - 30 * 60e3).toISOString();
  const preds = Array.from({ length: 10 }, (_, i) => ({ src: 'TEAM', at, market: 'KRW-C' + i, name: 'C' + i, price: 100, total: 2 - i * 0.3, need: 1.5, verdict: i ? 'HOLD' : 'BUY', ...(i >= 5 ? { ai0: 1 } : {}) }));
  const rows = D.ifBoughtRows({ preds, now, priceOf: () => 101 });
  const ms = new Set(JSON.stringify(rows).match(/KRW-C\d/g));
  assert.ok(ms.has('KRW-C0') && ms.has('KRW-C4'));
  for (let i = 5; i < 10; i++) assert.ok(!ms.has('KRW-C' + i), 'ai0 ' + i);
  assert.equal(D.chartEvents({ preds, market: 'KRW-C7', unit: 5 }).length, 0);
  assert.ok(D.chartEvents({ preds, market: 'KRW-C0', unit: 5 }).length >= 1);
});

test('💾 저장 바닥 · 📂 카드 접기 · 📋 장치 · ⚙ 칸 · 서비스 워커 pt-v228.207', async () => {
  assert.equal(S.SHRINK_FLOOR.eqsnap, D.EQ.floor); assert.equal(S.SHRINK_FLOOR.makerLog, 200); assert.equal(S.SHRINK_FLOOR.scene2, 1500);
  const { FOLD_KIT } = await import('../../app/js/owner.js'), { JOBS } = await import('../../app/js/jobs.js');
  assert.equal(FOLD_KIT.makercard, 'makerbuy'); assert.equal(FOLD_KIT.hourcard, 'hourgate'); assert.equal(FOLD_KIT.v175card, 'combo');
  for (const d of ['makerbuy', 'feelearn']) assert.ok(JOBS.BLITZ.devices.includes(d), d);
  for (const d of ['hourgate', 'macro']) assert.ok(JOBS.CONS.devices.includes(d), d);
  const html = read('index.html');
  for (const n of ['makerBuy', 'hourGate', 'kimpLever', 'macroOn', 'macroList', 'feeLearn', 'combo15', 'wideScan', 'wideMinEok', 'simLow', 'scene2', 'simPick']) assert.match(html, new RegExp(`name="${n}"`), n);
  for (const id of ['makercard', 'hourcard', 'v175card', 'hourchip', 'macrochip']) assert.match(html, new RegExp(`id="${id}"`), id);
  const sw = read('sw.js'); assert.match(sw, /^const V = 'pt-v228.207';$/m);
  for (const f of ['maker', 'hourgate', 'dash', 'kimp', 'macro', 'feelearn', 'combo', 'widescan', 'v175', 'proof175']) assert.match(sw, new RegExp(`'js/${f}\\.js'`), f);
  const R = read('README.md'); for (const v of ['v171', 'v172', 'v173', 'v174', 'v175']) assert.match(R.slice(0, 3000), new RegExp(`\\*\\*${v}\\*\\*`), v);
});

test('🕒 시간대 줄: AI 직원이 안 본 점수판 줄(ai0)은 기준을 넘어도 뺌 (회의가 살 후보만)', async () => {
  const HG = await import('../../app/js/hourgate.js');
  const at = '2026-12-20T13:00:00Z';
  const list = Array.from({ length: 10 }, (_, i) => ({ src: 'TEAM', market: 'KRW-C' + i, at, total: 2, need: 1.5, xr: -1, ...(i >= 5 ? { ai0: 1 } : {}) }));
  const rows = HG.hourRows(list, []);
  assert.equal(rows.length, 5, 'ai0 5줄은 뺌');
  assert.deepEqual(rows.map(r => r.m).sort(), ['KRW-C0', 'KRW-C1', 'KRW-C2', 'KRW-C3', 'KRW-C4']);
});

test('🌏 계산 보기: 실제 회의 결과(res.kp)가 lastResult 까지 감 → 김프 한 줄', async () => {
  const V = await import('../../app/js/v175.js');
  const src = read('js/main.js').match(/\n  result: (res => \{[^\n]*\}),\n/)[1];
  const saved = {};
  const run = new Function('calcOpen', 'S', 'renderVerdict', `let lastResult; const f = ${src}; return r => { f(r); return lastResult; };`)(new Set(), { save: (k, v) => { saved[k] = v; } }, () => {});
  const kp = { 'KRW-BTC': { p: 1.2, pm: 0.3 } };
  const lr = run({ decision: 'HOLD', market: 'KRW-BTC', name: 'BTC', board: [], regime: 'range', kp });
  assert.deepEqual(lr.kp, kp); assert.deepEqual(saved.lastResult.kp, kp);
  assert.equal(V.kpCalc(lr, 'KRW-BTC').length, 1, '김프 한 줄');
  assert.equal('kp' in run({ decision: 'HOLD', board: [] }), false, 'kp 없으면 안 붙임');
});
