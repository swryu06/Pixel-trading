// 📏 v228.45 지훈 학습 목표가: 배우기 · 그림자 채점 · 증명/되돌림 · 엔진 고리 (틱·빠른 감시·누적 기록) · 설정 네 곳 · 서버 보기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const M = await import('../../app/js/mfetgt.js');
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { posOf } = await import('../../app/js/srvhost.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const rowsOf = (n, f, o = {}) => Array.from({ length: n }, (_, i) => ({ at: i, m: 'KRW-XRP', ln: 'meet', c: 0.2, ...f(i), ...o }));

test('배우기: 보통 +1% 까지 오르는 길 → 학습 목표 ≈ 1% · 범위 [비용+0.15, 목표×2] · 비용 밑 안 감 · 길 10번 미만이면 없음', () => {
  // 80% 는 +1.05% 까지 오르고 실제 −0.5% (목표 2% 를 못 찍음) · 20% 는 +0.2% 만 오르고 −1%
  const rows = rowsOf(20, i => (i % 5 ? { mfe: 1.05, pct: -0.5 } : { mfe: 0.2, pct: -1 }));
  const lt = M.learnTarget(rows, { ln: 'meet', m: 'KRW-XRP', cur: 2, cost: 0.2 });
  assert.equal(lt.L, 1); assert.equal(lt.p, 0.8); assert.equal(lt.n, 20);
  assert.ok(lt.ev > 0, '기대 순수익 +');
  assert.equal(M.learnTarget(rows.slice(0, 9), { ln: 'meet', m: 'KRW-XRP', cur: 2, cost: 0.2 }), null, '10번 미만');
  assert.equal(M.learnTarget(rows, { ln: 'desk', m: 'KRW-XRP', cur: 2, cost: 0.2 }), null, '다른 길');
  // 많이 오르는 길: 지금 목표 × 2 에서 멈춤
  const big = rowsOf(20, () => ({ mfe: 8, pct: 0.5 }));
  assert.equal(M.learnTarget(big, { ln: 'meet', m: 'KRW-XRP', cur: 1, cost: 0.2 }).L, 2, '목표 × 2');
  // 거의 안 오르는 길: 비용 + 0.15 밑으로 안 감
  const flat = rowsOf(20, () => ({ mfe: 0.1, pct: -0.4 }));
  const lf = M.learnTarget(flat, { ln: 'meet', m: 'KRW-XRP', cur: 1, cost: 0.25 });
  assert.ok(lf.L >= 0.4 - 1e-9 && lf.L >= 0.25, '비용 바닥 ' + lf.L);
});

test('배우기: 코인 줄이 적으면 길 쪽으로 당김 (k=10) · 코인 줄이 많으면 코인 쪽', () => {
  const lane = rowsOf(30, () => ({ m: 'KRW-ETH', mfe: 1.0, pct: -0.3 }));
  const coin3 = rowsOf(3, () => ({ m: 'KRW-DOGE', mfe: 3.0, pct: -0.3 }));
  const a = M.learnTarget([...lane, ...coin3], { ln: 'meet', m: 'KRW-DOGE', cur: 2, cost: 0.2 });
  assert.equal(a.L, 1, '3번뿐: 길(1%) 쪽'); assert.equal(a.nc, 3);
  const coin60 = rowsOf(60, () => ({ m: 'KRW-DOGE', mfe: 3.0, pct: -0.3 }));
  const b = M.learnTarget([...lane, ...coin60], { ln: 'meet', m: 'KRW-DOGE', cur: 2, cost: 0.2 });
  assert.ok(b.L > 2.5, '60번: 코인(3%) 쪽 ' + b.L);
});

test('일지 거래 → 배울 줄 (maxPct · wsPk · 수동 정리·손 매매 뺌) · 처음 채우기는 pid 한 번', () => {
  const t = { at: '2026-12-01T00:00:00Z', pid: 'a', market: 'KRW-XRP', via: 'desk', pct: -0.4, maxPct: 0.7, wsPk: 0.9, targetPct0: 1.2, mode: 'live' };
  const r = M.rowOfTrade(t);
  assert.deepEqual({ ln: r.ln, mfe: r.mfe, hit: r.hit, mae: r.mae, pct: r.pct }, { ln: 'desk', mfe: 0.9, hit: 0, mae: null, pct: -0.4 });
  assert.equal(M.rowOfTrade({ ...t, gone: true }), null); assert.equal(M.rowOfTrade({ ...t, mode: 'hand' }), null);
  assert.equal(M.rowOfTrade({ ...t, maxPct: null, wsPk: undefined }), null, 'MFE 없음');
  assert.equal(M.rowOfTrade({ ...t, big: 1 }).ln, 'big');
  assert.equal(M.rowOfTrade({ ...t, maxPct: -0.3, wsPk: null }).mfe, 0, '안 올랐으면 0');
  const v = { rows: [], sh: [], pend: [], st: {} };
  assert.equal(M.backfill(v, [t, t, { ...t, pid: 'b' }]), 2); assert.equal(v.bf, 1);
});

test('그림자 채점: 더 좁은 학습 목표는 보유 중 찍었으면 목표 − 비용 · 같은 목표는 같은 결과 · 더 넓으면 판 뒤 길을 봄', () => {
  assert.deepEqual(M.simAlt({ cu: 2, alt: 1, net: -0.8, c: 0.2, hA: true, hC: false }), { an: 0.8 });
  assert.deepEqual(M.simAlt({ cu: 2, alt: 1, net: -0.8, c: 0.2, hA: false, hC: false }), { an: -0.8 });
  assert.deepEqual(M.simAlt({ cu: 1, alt: 1, net: 0.5, c: 0.2, hA: true, hC: true }), { an: 0.5 }, '같은 목표');
  assert.deepEqual(M.simAlt({ cu: 1, alt: 2, net: -0.5, c: 0.2, hA: false, hC: false }), { an: -0.5 }, '쓴 목표도 못 찍음');
  assert.deepEqual(M.simAlt({ cu: 1, alt: 2, net: 0.8, c: 0.2, hA: true, hC: true }), { an: 1.8 });
  const s = M.simAlt({ cu: 1, alt: 2, net: 0.8, c: 0.2, hA: false, hC: true, e: 1000, x: 1010, sl: 995 });
  assert.equal(s.pend.ap, 1020); assert.equal(s.pend.sl, 1002, '본전+ 선 (산 값 × (1 + 비용))');
  const p = { ...s.pend, until: 5000 };
  assert.equal(M.pendStep(p, 1010, 1000), null, '아직');
  assert.deepEqual(M.pendStep(p, 1021, 1000), { an: 1.8 });
  assert.deepEqual(M.pendStep(p, 1001, 1000), { an: 0 });
  assert.deepEqual(M.pendStep(p, 1012, 6000), { an: 1 }, '끝 시각 → 지금 값');
  assert.deepEqual(M.pendStep(p, 0, 6000), { drop: 1 });
  assert.deepEqual(M.shRow({ at: 1, ln: 'meet', m: 'X', act: 0, cu: 2, alt: 1, net: -0.8, an: 0.8 }).dl, 1.6);
  assert.deepEqual(M.shRow({ at: 1, ln: 'meet', m: 'X', act: 1, cu: 1, alt: 2, net: 0.8, an: 1.8 }).dl, -1, '실전: 학습 − 예전');
});

test('증명: 그림자 30번 · 평균 > 0 · t > 1 → 실전 · 실전 20번 합계 < 0 → 3일 되돌림 · 3일 뒤 다시 증명', () => {
  const v = { rows: [], sh: [], pend: [], st: { lns: {} } };
  v.sh = Array.from({ length: 29 }, (_, i) => ({ at: i, ln: 'meet', act: 0, dl: i % 3 ? 0.4 : -0.1 }));
  assert.deepEqual(M.proofStep(v, 100), [], '29번');
  v.sh.push({ at: 29, ln: 'meet', act: 0, dl: 0.4 });
  assert.deepEqual(M.proofStep(v, 100), [['meet', 'live']]); const s = v.st.lns.meet; assert.equal(s.live, 1); assert.equal(s.liveAt, 100);
  assert.ok(M.laneLive(v, 'meet')); assert.ok(!M.laneLive(v, 'scalp'), '증명 안 된 길은 그대로');
  for (let i = 0; i < 19; i++) v.sh.push({ at: 200 + i, ln: 'meet', act: 1, dl: -0.1 });
  assert.deepEqual(M.proofStep(v, 300), [], '실전 19번');
  v.sh.push({ at: 300, ln: 'meet', act: 1, dl: -0.1 });
  assert.deepEqual(M.proofStep(v, 400), [['meet', 'revert']]); assert.equal(s.live, 0); assert.equal(s.offUntil, 400 + 3 * 864e5);
  assert.deepEqual(M.proofStep(v, 500), [], '3일 동안 쉼');
  assert.deepEqual(M.proofStep(v, 400 + 3 * 864e5), [['meet', 'live']], '3일 뒤 다시');
  // 평균은 + 인데 흔들려 t ≤ 1 이면 안 됨
  const w = { sh: Array.from({ length: 40 }, (_, i) => ({ at: i, ln: 'meet', act: 0, dl: i % 2 ? 3 : -2.9 })), st: { lns: {} } };
  assert.deepEqual(M.proofStep(w, 1), []); assert.ok(w.st.lns.meet.last.t <= 1);
});

test('보유 카드 줄: 그림자 · 실전', () => {
  assert.equal(M.mfeLine({ entry: 1000, target: 1020, mft: { L: 1.2, act: 0, t0: 2 } }), '📏 학습 목표 +1.2% (지금 +2%)');
  assert.equal(M.mfeLine({ entry: 1000, target: 1012, mft: { L: 1.2, act: 1, t0: 2 } }), '📏 학습 목표 +1.2% 적용 (예전 +2%)');
  assert.equal(M.mfeLine({ entry: 1000, target: 1020, mft: { t0: 2 } }), '');
  // ☁️ 서버 모드: posOf 에 mt · 폰(viewer)은 mft 로
  const o = posOf({ market: 'KRW-XRP', qty: 1, entry: 1000, stop: 990, target: 1020, openedAt: 1, mft: { L: 1.2, act: 0, t0: 2, h: 1 } });
  assert.deepEqual(o.mt, { L: 1.2, a: 0, t0: 2 });
  assert.equal(posOf({ market: 'KRW-XRP', qty: 1, entry: 1000, stop: 990, target: 1020, openedAt: 1 }).mt, undefined);
  assert.match(read('app/js/viewer.js'), /mft: \{ L: \+p\.mt\.L, act: p\.mt\.a \? 1 : 0/);
  assert.match(read('app/js/main.js'), /mfeLine\(p\)/);
});

async function engine(mode = 'auto') {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'dry'; e.cfg.mfeTgt = mode; e.st.positions = []; e.st.cash = 1e6;
  return { e, said };
}
const seed = (n = 20) => M.mtSave({ v: 1, rows: rowsOf(n, i => (i % 5 ? { mfe: 1.05, pct: -0.5 } : { mfe: 0.2, pct: -1 })), sh: [], pend: [], st: { live: 0, liveAt: 0, offUntil: 0 }, bf: 1 });
const posX = (o = {}) => ({ id: 'q1', market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 980, initStop: 980, target: 1020, openedAt: Date.now() - 10e3, mode: 'dry', via: 'meet', ...o });

test('엔진 그림자: 새 보유에 학습 목표(목표는 그대로) · 길 추적 · 끝나면 일지에 mfe·mae · 그림자 줄 (학습 목표 1% 를 찍고 −0.5% 로 판 거래 → +1%p 넘게 나음)', async () => {
  mem.clear(); seed();
  const { e } = await engine('auto');
  assert.equal(typeof e.mfeSync, 'function'); assert.ok(e.constructor.prototype.__mfe);
  const p = posX(); e.st.positions = [p];
  e.mfeSync(p, 1000);
  assert.equal(p.mft.L, 1); assert.equal(p.mft.act, 0); assert.equal(p.target, 1020, '그림자: 목표 그대로'); assert.equal(p.mft.t0, 2);
  e.mfeSync(p, 1011); e.mfeSync(p, 992);
  assert.ok(p.mft.hA > 0 && !p.mft.hC); assert.equal(p.mft.h, 1011); assert.equal(p.mft.l, 992);
  const t = { pid: 'q1', market: 'KRW-XRP', mode: 'dry', pnl: -500, pct: -0.5, exit: 995, targetPct0: 2, via: 'meet', at: new Date().toISOString() };
  e.addCum(t);
  assert.equal(t.mfe, 1.1); assert.equal(t.mae, -0.8); assert.equal(t.mfeHit, 0); assert.deepEqual(t.mt, { L: 1, t0: 2, act: 0 });
  const v = M.mtLoad();
  assert.equal(v.rows.length, 21); assert.equal(v.sh.length, 1);
  const c = p.mft.c; assert.equal(v.sh[0].an, +(1 - c).toFixed(2)); assert.ok(v.sh[0].dl > 1);
  assert.equal(e.cumOf('dry').n, 1, '누적은 그대로');
});

test('엔진 실전: 증명된 뒤 새 매수(3분 안)는 목표만 학습 목표로 · 오래된 보유·끔·그림자는 안 바꿈 · 손절선 그대로', async () => {
  mem.clear(); seed();
  const v0 = M.mtLoad(); v0.st = { lns: { meet: { live: 1, liveAt: Date.now() - 1000, offUntil: 0 } } }; M.mtSave(v0);
  const { e } = await engine('auto');
  const p = posX(); e.mfeSync(p, 1000);
  assert.equal(p.mft.act, 1); assert.equal(Math.round(p.target), 1010); assert.equal(p.stop, 980); assert.equal(p.mft.cu, 1); assert.equal(p.mft.alt, 2);
  const old = posX({ id: 'q2', openedAt: Date.now() - 3600e3 }); e.mfeSync(old, 1000);
  assert.equal(old.mft.act, 0); assert.equal(old.target, 1020, '오래된 보유는 그대로');
  const { e: e2 } = await engine('shadow'); const p2 = posX({ id: 'q3' }); e2._mfeV = null; e2.mfeSync(p2, 1000);
  assert.equal(p2.mft.act, 0); assert.equal(p2.target, 1020, '그림자 설정');
  const { e: e3 } = await engine('off'); const p3 = posX({ id: 'q4' }); e3.mfeSync(p3, 1000);
  assert.equal(p3.mft.L, undefined); assert.equal(p3.target, 1020, '끔');
  const p4 = posX({ id: 'q5', mode: 'hand' }); e.mfeSync(p4, 1000); assert.equal(p4.mft, undefined, '손 매매 안 봄');
  const p5 = posX({ id: 'q6', srv: true }); e.mfeSync(p5, 1000); assert.equal(p5.mft, undefined, '서버 보기 보유 안 봄');
  // 실전 거래: 학습 목표(1%)에서 팔림 → 예전 목표(2%)는 판 뒤 길을 봄 (pend) → 2% 찍으면 채점
  const t = { pid: p.id, market: 'KRW-XRP', mode: 'dry', pnl: 800, pct: 0.8, exit: 1010, targetPct0: 1, at: new Date().toISOString() };
  e.mfeSync(p, 1010); e.addCum(t);
  let v = M.mtLoad(); assert.equal(v.pend.length, 1); assert.equal(v.sh.length, 0);
  e.api = { ticker: async ms => ms.map(m => ({ market: m, trade_price: '1025' })) };
  await e.mfeTick(Date.now() + 60e3);
  v = M.mtLoad(); assert.equal(v.pend.length, 0); assert.equal(v.sh.length, 1);
  assert.equal(v.sh[0].act, 1); assert.equal(v.sh[0].dl, +(0.8 - (2 - p.mft.c)).toFixed(2), '학습(실제) − 예전(그림자)');
});

test('엔진 틱 고리: tick 앞에서 보유를 봄 (기다리지 않음) · 오류는 매매로 안 던짐', async () => {
  mem.clear(); seed();
  const { e } = await engine('auto');
  const p = posX({ id: 'q7' }); e.st.positions = [p]; e.prices = { 'KRW-XRP': 1003 };
  e.roTick = () => true; // 보기만 창처럼 원래 틱은 바로 끝
  await e.tick();
  assert.equal(p.mft.L, 1); assert.equal(p.mft.h, 1003);
  e.mfeV = () => { throw new Error('x'); };
  assert.doesNotThrow(() => e.mfeSync(posX({ id: 'q8' }), 1000));
  e.addCum({ pid: 'q7', market: 'KRW-XRP', mode: 'dry', pnl: 1, pct: 0.1, exit: 1001 });
  assert.equal(e.cumOf('dry').n, 1);
});

test('설정 네 곳 · 💾 LEVER_KEYS · SW · README · engine.js 는 끝에만 붙임', () => {
  assert.equal(S.DEFAULT_SETTINGS.mfeTgt, 'auto');
  const [g, label, hint] = U.FIELDS.mfeTgt; assert.equal(g, 'proof'); assert.ok(label.length <= 24 && hint.length <= 40);
  assert.match(read('app/index.html'), /<select name="mfeTgt"><option value="auto">/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.mfeTgt\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.mfeTgt\)/);
  assert.match(main, /c\.mfeTgt = \['auto', 'shadow', 'off'\]\.includes\(f\.elements\.mfeTgt\.value\)/);
  assert.equal(M.mtMode({}), 'auto'); assert.equal(M.mtMode({ mfeTgt: 'x' }), 'auto'); assert.equal(M.mtMode({ mfeTgt: 'off' }), 'off');
  assert.ok(B.LEVER_KEYS.includes('mfeTgtLog'));
  assert.ok(read('app/sw.js').includes("'js/mfetgt.js'"));
  assert.ok(read('app/README.md').split('\n## ').some(x => x.startsWith('v228.48 📏 지훈 학습 목표가 (코인별 보통 오르는 폭 · 그림자 → 증명 후 실전)')));
  const eng = read('app/js/engine.js');
  assert.ok(eng.includes("import { installMfe } from './mfetgt.js';\ninstallMfe(Engine.prototype);\nimport { installSoft } from './softgate.js';") && /installSoft\(Engine\);\n(import \{ installSp \} from '\.\/simpass\.js';[^\n]*\ninstallSp\(Engine\);\n)?$/.test(eng) /* 합친 뒤: 🟠🏜 softgate 가 맨 끝 · 🎯 v228.51 simpass 한 줄만 뒤에 */);
});

// 🔧 v228.45 검사 1: 목표가에서 안 파는 보유(📈 tp3 · 🗜 막대 · 🏃 ride · 📦 grid · 매도 회의 더 들고 가기)는 학습 목표·그림자·실전 모두 없음
test('검사 1: 목표가에서 안 파는 보유는 학습 목표를 안 적고 실전도 안 함 · 증명은 길마다 따로 (다른 길 증명으로 바꾸지 않음)', async () => {
  mem.clear(); seed();
  const v0 = M.mtLoad(); v0.st = { lns: { meet: { live: 1, liveAt: Date.now() - 1000, offUntil: 0 } } }; M.mtSave(v0);
  const { e } = await engine('auto');
  const cases = [{ tp3: { t1: 1010, t2: 1020 } }, { via: 'sqzh', sqh: { maxMin: 120 } }, { exitStyle: 'ride', scalp: true }, { grid: { a: 1 } }];
  cases.forEach((o, i) => {
    const p = posX({ id: 'n' + i, ...o }); e.mfeSync(p, 1000);
    assert.equal(p.mft.L, undefined, JSON.stringify(o)); assert.ok(!p.mft.act); assert.equal(p.target, 1020, '목표 그대로');
    assert.equal(M.mfeLine(p), '', '보유 카드 줄 없음');
  });
  // 길마다 증명: meet 만 증명됨 → scalp 길은 그림자만
  const sc = posX({ id: 'n9', via: 'scalp', scalp: true }); e.mfeSync(sc, 1000);
  assert.ok(!sc.mft.act); assert.equal(sc.target, 1020);
  // 다른 길(sqzh·tp3) 그림자 줄만으로는 meet 가 증명되지 않음: 줄 자체가 안 생김
  const tp = posX({ id: 'n10', tp3: { t1: 1010 } }); e.mfeSync(tp, 1000); e.mfeSync(tp, 1015);
  e.addCum({ pid: 'n10', market: 'KRW-XRP', mode: 'dry', pnl: 500, pct: 0.5, exit: 1007, targetPct0: 2, at: new Date().toISOString() });
  assert.equal(M.mtLoad().sh.length, 0, 'tp3 보유는 그림자 채점 안 함');
  // 보유 중 매도 회의가 '더 들고 가기' → 그림자 채점 안 함
  const { e: e2 } = await engine('shadow'); const mt = posX({ id: 'n11' }); e2.mfeSync(mt, 1000); assert.equal(mt.mft.L, 1);
  e2.mfeSync(mt, 1012); mt.met = { target: true };
  e2.addCum({ pid: 'n11', market: 'KRW-XRP', mode: 'dry', pnl: -300, pct: -0.3, exit: 999, targetPct0: 2, at: new Date().toISOString() });
  assert.equal(M.mtLoad().sh.length, 0, '회의로 더 들고 감');
  // 다른 길 그림자 30줄이 좋아도 meet 길은 증명 안 됨
  const v = { sh: Array.from({ length: 30 }, (_, i) => ({ at: i, ln: 'sqzh', act: 0, dl: 0.5 + (i % 2) * 0.1 })), st: { lns: {} } };
  assert.deepEqual(M.proofStep(v, 1), [['sqzh', 'live']]); assert.ok(!M.laneLive(v, 'meet'));
});

// 🔧 v228.45 검사 2: 나눠 사기(✂ 실전 · 🐘 dca · split)는 다음 체결이 평균·목표를 예전 목표로 다시 씀 → 실전 안 함 · 평균이 바뀐 거래는 그림자에서 뺌
test('검사 2: 나눠 사기 보유는 학습 목표를 실전으로 안 씀 · 평균값이 바뀐 거래는 그림자·되돌림 줄에 안 들어감', async () => {
  mem.clear(); seed();
  const v0 = M.mtLoad(); v0.st = { lns: { meet: { live: 1, liveAt: Date.now() - 1000, offUntil: 0 } } }; M.mtSave(v0);
  const { e } = await engine('auto');
  for (const [i, o] of [{ ssp: { live: true, st: 'wait', tp: 2 } }, { dca: { legs: [] } }, { split: { rest: 1 } }].entries()) {
    const p = posX({ id: 'd' + i, ...o }); e.mfeSync(p, 1000);
    assert.ok(!p.mft.act, JSON.stringify(o)); assert.equal(p.target, 1020, '목표 그대로'); assert.equal(p.mft.L, undefined);
  }
  const sh = posX({ id: 'd9', ssp: { live: false, tp: 2 } }); e.mfeSync(sh, 1000); assert.equal(sh.mft.act, 1, '✂ 그림자 짝(실전 아님)은 평균 안 바뀜 → 그대로 실전');
  // 실전 적용 뒤 다른 더 사기로 평균·목표가 바뀜 → 그 거래는 그림자에 안 넣음 (되돌림 판단 오염 막기)
  const p = posX({ id: 'd10' }); e.mfeSync(p, 1000); assert.equal(p.mft.act, 1);
  Object.assign(p, { entry: 1005, target: 1005 * 1.02 });
  e.addCum({ pid: 'd10', market: 'KRW-XRP', mode: 'dry', pnl: 500, pct: 0.5, exit: 1015, targetPct0: 2, at: new Date().toISOString() });
  const v = M.mtLoad(); assert.equal(v.sh.length, 0); assert.equal(v.pend.length, 0);
  assert.equal(v.rows.length, 21, 'MFE 배울 줄은 그대로 적음');
});
