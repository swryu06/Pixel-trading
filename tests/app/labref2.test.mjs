// 🧮🩺 v228.96 합친 뒤 연결: 💪 강한 코인 (strongPick·deskStrong) · 🎯 목표가 맞추기 (tgtFit) 도 실전 가기 전 심판 · 🧪 연습 길마다 심판 판정 · 🩺 보미가 💪·🎯 숫자 읽음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const RF = await import('../../app/js/labrf.js');
const QA = await import('../../app/js/labqa.js');
const SG = await import('../../app/js/strong.js');
const SL = await import('../../app/js/strongslot.js');
const TF = await import('../../app/js/tgtfit.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-26T03:00:00Z');
const fresh = () => { mem.clear(); RF.rfReset(); RF.rfLatReset(); QA.qaReset(); RF.setRefK(10); };
// 그림자 줄 40개 · 4일↑ · 좋은 성적 · 코인 수만 바꿈
const sgRows = (coins, k = 'a') => Array.from({ length: 40 }, (_, i) => ({ k, m: `KRW-C${i % coins}`, at: NOW - 2.4 * 3600e3 * (i + 1), s: 1, g: [0.2, 0.8 + (i % 4) / 10] }));

test('🧮 💪 강한 코인 AI 자리: 증명돼도 심판 보류면 그림자 그대로 · 끄면 예전처럼 실전 · 코인 넉넉하면 통과', () => {
  for (const [gate, coins, want] of [['on', 2, null], ['off', 2, 'live'], ['on', 12, 'live']]) {
    fresh(); RF.rfArm(() => ({ refGate: gate }));
    SL.sgPut('pick', { ph: 'shadow', since: NOW - 10 * 864e5 });
    const r = SG.sgStep('pick', { strongPick: 'auto' }, sgRows(coins), [], NOW);
    assert.equal(r?.ph ?? null, want, `${gate} ${coins}`);
    assert.equal(SL.sgState('pick').ph, want || 'shadow');
    if (!want) assert.match(RF.refWhy('sg:pick'), /코인 2개뿐/);
  }
  RF.rfArm(null);
});

test('🧮 💪 유진 강한 코인 완화 (deskStrong): 심판 보류면 그림자 · 되돌림(실전→쉼)은 안 막음', () => {
  fresh(); RF.rfArm(() => ({}));
  SL.sgPut('desk', { ph: 'shadow', since: NOW - 10 * 864e5 });
  assert.equal(SG.sgStep('desk', { deskStrong: 'auto' }, sgRows(2, 'y'), [], NOW), null);
  assert.equal(SL.sgState('desk').ph, 'shadow');
  SL.sgPut('desk', { ph: 'live', since: NOW - 10 * 864e5, liveAt: NOW - 5 * 864e5 });
  const tr = Array.from({ length: 25 }, (_, i) => ({ at: new Date(NOW - 3600e3 * (i + 1)).toISOString(), pct: -1 - (i % 3) / 10, ai: { sgF: 1 } }));
  assert.equal(SG.sgStep('desk', { deskStrong: 'auto' }, [], tr, NOW)?.ph, 'rest');
  RF.rfArm(null);
});

test('🧮 🎯 목표가 맞추기 (tgtFit): 연습 증명 → 심판 → 실전 · 보류면 연습 그대로', () => {
  const rows = coins => Array.from({ length: 40 }, (_, i) => ({ k: `p${i}`, at: NOW - 2.4 * 3600e3 * (i + 1), m: `KRW-C${i % coins}`, fw: 1, d: 0.3 + (i % 4) / 10, cg: 0 }));
  for (const [coins, want] of [[2, null], [12, 'live']]) {
    fresh(); RF.rfArm(() => ({}));
    const v = { rows: rows(coins), st: { ph: 'shadow', since: NOW - 10 * 864e5, md: 'auto' } };
    assert.equal(TF.tfProof(v.rows, v.st.since).pass, true, 'TF 증명 자체는 통과');
    const r = TF.tfStep({ tgtFit: 'auto' }, v, NOW);
    assert.equal(r?.ph ?? null, want, String(coins));
    assert.equal(v.st.ph, want || 'shadow');
  }
  RF.rfArm(null);
});

test('🧮 연결 (글자): 합친 뒤 생긴 자동 실전 길도 심판을 부름', () => {
  assert.match(read('app/js/strong.js'), /refOk\(`sg:\$\{w\}`/);
  assert.match(read('app/js/tgtfit.js'), /refOk\('tgtFit'/);
  for (const f of ['engine', 'broker', 'notify']) assert.ok(!read(`app/js/${f}.js`).includes('labrf'), f);
});

test('🧪 연습 길마다 심판 판정: 통과 · 보류(이유) · 서버 묶음 왕복 · 넘치면 판정부터 줄임', () => {
  const V = { 'sg:pick': { ok: 0, why: ['코인 2개뿐 (8개↑)'] }, tgtFit: { ok: 1, why: [] }, 'combo:a': { ok: 1 }, 'combo:b': { ok: 0, why: ['하루치'] } };
  assert.deepEqual(PB.pbRef('strongPick', V), { ok: 0, why: '코인 2개뿐 (8개↑)' });
  assert.deepEqual(PB.pbRef('tgtFit', V), { ok: 1, why: '' });
  assert.equal(PB.pbRef('combo', V).ok, 0, '묶음 중 하나라도 보류면 보류');
  assert.equal(PB.pbRef('deskStrong', V), null);
  const cx = { ...PB.pbCtx({}, NOW, { rf: V, leverRows: [] }) };
  const L = PB.pbLanes().find(l => l.id === 'strongPick');
  const row = PB.pbRow({ ...L, state: () => 'shadow', progress: () => ({ n: 3, need: 30 }) }, cx);
  assert.equal(row.rf.ok, 0);
  const view = PB.pbView([row, { id: 'tgtFit', st: 'live', rf: { ok: 1 }, p: null }], NOW);
  assert.deepEqual(view.f, { strongPick: 'h코인 2개뿐 (8개↑)', tgtFit: 'p' });
  const back = PB.pbIn(JSON.parse(JSON.stringify(view)));
  assert.equal(back.f.strongPick, 'h코인 2개뿐 (8개↑)');
  const h = PB.pbHtml(back, NOW);
  assert.match(h, /🧮 심판: 보류 \(코인 2개뿐/);
  assert.equal(PB.pbRefText('p'), '🧮 심판: 통과'); assert.equal(PB.pbRefText(undefined), '');
  assert.equal(PB.pbIn({ p: [], s: {}, f: { 'x y': 'p', ok1: '<b>', ok2: 'h<b>' } }).f.ok2, 'hb', '모양 검사');
  // 심판 끔 → 판정 안 붙임
  const cx2 = PB.pbCtx({ refGate: 'off' }, NOW, { leverRows: [] });
  assert.equal(cx2.rf(), null);
  // 크기: 판정이 넘치면 이유 → 판정 순으로 줄임 (길은 사라지지 않음)
  const big = { at: NOW, p: ['a1,s,1,30'], s: {}, f: Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`lane${i}`, 'h아주 긴 보류 이유 글자 스무 자'])) };
  const fit = PB.pbFit(big);
  assert.ok(fit && fit.p.length === 1); assert.ok(!fit.f || Object.values(fit.f).every(v => v.length === 1));
});

test('🩺 보미: 💪 강한 코인 · 🎯 목표가 맞추기 숫자를 읽음 (실전일 때 손해 · 지금 AI 자리 코인 성적)', () => {
  const S0 = { sgPhase: SL.sgPhase, sgRevertB: SG.sgRevertB, sgRevertD: SG.sgRevertD };
  const rows = [
    ...Array.from({ length: 12 }, (_, i) => ({ k: 'c', at: NOW - 3600e3 * (i + 1), m: 'KRW-A', g: [0, -0.5 - (i % 3) / 10] })),
    ...Array.from({ length: 10 }, (_, i) => ({ k: 'c', lv: 1, b: 1, x: -0.4, at: NOW - 3600e3 * (i + 1), m: 'KRW-B' })),
  ];
  const out = QA.qaSgRows(S0, { rows, pick: { ph: 'live', liveAt: NOW - 864e5 }, desk: { ph: 'shadow' }, trades: [], now: NOW });
  assert.deepEqual(out.map(x => x.id), ['pick', 'base']);
  assert.equal(out[0].n, 10); assert.ok(out[0].mean < 0); assert.equal(out[1].n, 12);
  const tg = QA.qaTgtRows(TF, { st: { ph: 'live', liveAt: NOW - 864e5 }, rows: Array.from({ length: 9 }, (_, i) => ({ fw: 1, act: 1, dl: -0.2, at: NOW - 3600e3 * (i + 1) })) }, NOW);
  assert.equal(tg[0].n, 9);
  assert.deepEqual(QA.qaTgtRows(TF, { st: { ph: 'shadow' }, rows: [] }, NOW), []);
  // 새는 곳 → 고칠 거리
  const L = QA.qaLeaks({ ext: [...out.map(x => ({ ...x, id: `sg:${x.id}` })), ...tg.map(x => ({ ...x, id: `tgt:${x.id}` }))] });
  const top = QA.qaTop(L);
  assert.ok(top.some(x => x.id === 'ext:sg:base' && x.set === '')) /* 🛠 v228.106 보통 AI 자리 그림자 성적은 보고만 (strongPick 탓 아님) */;
  assert.ok(top.some(x => x.id === 'ext:tgt:live' && x.set === 'tgtFit'));
});

test('🩺 보미 qaGather: 💪·🎯 원본을 기본으로 붙임 (기록이 없으면 안 셈)', async () => {
  fresh();
  const g = await QA.qaGather({}, NOW);
  assert.ok(Array.isArray(g.src.ext));
  assert.ok(QA.qaSrc('zz', null) >= 2, 'sg · tgt 기본 등록');
});

// 📐 학습 공식 다른 직원에게도 (learnMore): 새 회의 확인 통과 → 실전 바로 전 심판 · 보류면 후보(그림자) 그대로 · ⚙ on 은 대표님 결정이라 안 봄
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const LT0 = Date.parse('2026-11-20T00:00:00Z');
function dianaData(nMeet, seed, { from = 0, nz = 0.15 } = {}) {
  const r = rng(seed), list = [];
  for (let g = 0; g < nMeet; g++) {
    const at = new Date(LT0 + (from + g) * 15 * 60e3).toISOString();
    for (let k = 0; k < 3; k++) {
      const imb = +(r() * 2 - 1).toFixed(2), up = r() < 0.5, inp = { imb, spread: 0.1, valX: r() < 0.5 ? 1 : 2.5, ret5m: up ? 0.3 : -0.3, volZ: null, chg: 0, kimchi: null, btcK: null };
      list.push({ src: 'DIANA', at, market: `KRW-${k}`, inp, verdict: 'FLAT', score: 0 });
      list.push({ src: 'TEAM', at, market: `KRW-${k}`, xr: +(imb + nz * gauss(r)).toFixed(3) });
    }
  }
  return list;
}
test('🧮 📐 학습 공식 (learnMore): 확인 통과해도 심판 보류면 후보 그대로 · 심판 끄면 실전 · 글자 연결', async () => {
  const LM = await import('../../app/js/learnmore.js'), CC = await import('../../app/js/codecrew.js');
  const K = CC.knobs('DIANA', null), base = dianaData(200, 5), post = dianaData(60, 13, { from: 200, nz: 1.6 }); // 시끄러운 새 회의: 자기 기준(t ≥ 2)은 넘지만 장치 40개 기준(t 4.03)엔 못 미침
  fresh(); LM._resetLm();
  const v1 = LM.lmFit('DIANA', base, K, null, LT0 + 60 * 3600e3);
  assert.equal(v1.step, 'cand', v1.why);
  for (const [gate, want] of [['off', 'on'], ['on', 'cand']]) {
    fresh(); RF.setRefK(40); RF.rfArm(() => ({ refGate: gate }));
    const ok = LM.lmFit('DIANA', [...base, ...post], K, { on: false, cand: v1.cand }, LT0);
    assert.ok(ok.conf.t >= 2 && ok.conf.t < RF.refCrit(ok.conf.blocks - 1, 40), `t ${ok.conf.t}`);
    assert.equal(ok.step, want, `${gate}: ${ok.why}`);
    if (want === 'cand') { assert.deepEqual(ok.cand, v1.cand, '고정 무게 그대로'); assert.match(ok.why, /🧮 심판: 조금 더 지켜보기/); }
  }
  // ⚙ on 은 심판 안 봄
  fresh(); RF.setRefK(40); RF.rfArm(() => ({}));
  assert.equal(LM.lmFit('DIANA', base, K, null, LT0, 'on').step, 'on');
  RF.rfArm(null);
  assert.match(read('app/js/learnmore.js'), /refOk\(`lm:\$\{who\}`/);
  assert.deepEqual(PB.PB_RF.learnMoreD, ['lm:DIANA']);
  assert.match(read('app/js/labrf.js'), /wgtkeep 무게 합계 유지/, '⚖️ 무게 합계 유지는 기본 켬 + 되돌리기만 → 심판 안 봄 (이유 적음)');
});
