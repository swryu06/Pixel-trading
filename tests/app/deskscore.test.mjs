// 🧠 v228.70 유진 점수 하나로 (바로 실전 · 처음 30번 ×0.5 · 앞학습·뒤시험 기준 · 못 찾으면 예전 방식 · 자동 되돌리기)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const C = await import('../../app/js/deskscore.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const H = await import('../../app/js/srvhost.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T0 = 1.8e12;
// B 가족이 있으면 이득 · 없으면 손해 (잡음 큼)
const synth = (n = 2000, good = 0.35, bad = -0.25, gap = 7 * 60e3) => Array.from({ length: n }, (_, i) => { const b = rnd() < 0.4; return { t: T0 + i * gap, m: 'KRW-' + 'ABCDEFGH'[i % 8], f: b ? 'AB' : 'AD', fill: 1, net: +((b ? good : bad) + (rnd() - 0.5) * 2).toFixed(3) }; });
const flat = (b = 0.5, thr = 0.1, o = {}) => ({ v: C.SC.ver, nf: C.NF, n: 500, at: Date.now(), w: new Array(C.NF).fill(0), mu: new Array(C.NF).fill(0), sd: new Array(C.NF).fill(1), b, thr, wf: { n: 40, m: 0.3, sd: 0.8, t: 2.5 }, cm: {}, ...o });
const sct = (n, pct, at0 = Date.now() - 86400e3) => Array.from({ length: n }, (_, i) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(at0 + i * 60e3).toISOString(), pct: typeof pct === 'function' ? pct(i) : pct, dk: { sc: 1, sev: 0.3 } }));

test('① 특징: 결정 때 값만 · 종류 · 가족 · 분위 · 장세 · 시간대 · 새 줄 sf · 다인 감사(나중 값)는 안 씀', () => {
  assert.equal(C.FEAT.length, C.NF);
  assert.equal(C.kindOf({ k: 'flow', ev: 1 }), 'flow'); assert.equal(C.kindOf({ lw: '' }), 'loose'); assert.equal(C.kindOf({ ev: 0 }), 'ev0'); assert.equal(C.kindOf({}), 'main');
  const r = { t: T0, m: 'KRW-A', f: 'ABC', mk: 1, tk: 'x,y', tv: { Bq: 0.9, Ersi: 22 }, rg: 't', sf: C.scSf({ sp: 0.05, atr: 0.4, s: 0.6, tg: 0.8, rt: 0.19, gap: -0.02, btc: 0.1 }) };
  const x = C.scFeat(r), at = k => x[C.FEAT.findIndex(f => f[0] === k)];
  assert.equal(at('k_main'), 1); assert.equal(at('fA') + at('fB') + at('fC'), 3); assert.equal(at('fD'), 0); assert.equal(at('mk'), 1);
  assert.equal(at('Bq'), 0.9); assert.equal(at('Bq_'), 1); assert.equal(at('Cq_'), 0); assert.equal(at('Er'), 0.22); assert.equal(at('rg_t'), 1); assert.equal(at('sf_'), 1); assert.equal(at('sp'), 0.05); assert.equal(at('gap'), -0.02);
  assert.deepEqual(C.scFeat({ ...r, dn: 'N', dpv: 3 }), x, '다인 감사 결과는 특징 아님');
  assert.equal(x.slice(29, 33).reduce((a, b) => a + b, 0), 1, '시간대 하나');
  assert.equal(C.scFeat({ ...r, sf: undefined })[C.FEAT.findIndex(f => f[0] === 'sf_')], 0, '예전 줄 = sf 없음 표시');
  // 배울 줄: 30일 · 사진 줄 · 🔥 뺌 · 세 기록 합침 · 시간 순
  const now = T0 + 40 * 86400e3, v = { rows: [{ t: now - 1e3, m: 'a', net: 1, fill: 1 }, { t: now - 31 * 86400e3, m: 'b', net: 1, fill: 1 }, { t: now - 2e3, m: 'c', net: 1, fill: 1, hot: 1 }, { t: now - 3e3, m: 'd', net: null, fill: 0 }], lrows: [{ t: now - 5e3, m: 'e', net: 1, fill: 1, lw: '' }], yjRows: [{ t: now - 4e3, m: 'f', k: 'flow', net: 1, fill: 1 }] };
  assert.deepEqual(C.scRows(v, now).map(r => r.m), ['e', 'f', 'a']);
});

test('② 미래 안 봄: 시험 칸 시작 전 30분 안 줄은 학습에서 뺌 · 코인 지난 성적도 결과 난 줄만', () => {
  const R = synth(1500), M = C.scRunSync(C.scTrainGen(R, T0 + 1e10));
  assert.ok(M.folds.length === 5 && M.folds.every(f => f.skip || f.lastTrainT + C.SC.purgeMs <= f.start), '학습 마지막 줄 + 30분 ≤ 시험 시작');
  assert.ok(M.folds.some(f => !f.skip && f.start - f.lastTrainT < 40 * 60e3), '바로 앞 줄들은 빠짐 (7분 간격 → 30분+ 빈칸)');
  // 코인 지난 성적: 같은 코인 미래 큰 결과를 바꿔도 앞 줄 값은 그대로
  const L = [0, 10, 20, 50, 60].map(mn => ({ t: T0 + mn * 60e3, m: 'KRW-A', net: 0.5 })), cp1 = C.scCpSeq(L);
  assert.deepEqual(cp1[0], [0, 0]); assert.deepEqual(cp1[2], [0, 0], '20분 뒤엔 아직 결과 안 남'); assert.ok(cp1[3][0] > 0, '50분 뒤엔 0분 줄 결과 앎');
  const L2 = L.map((r, i) => (i === 4 ? { ...r, net: 99 } : r)); assert.deepEqual(C.scCpSeq(L2).slice(0, 4), cp1.slice(0, 4));
  // 모델 학습 줄을 미래에서 바꿔도 앞 칸 시험 예측은 그대로 (칸마다 따로 배움)
  const R2 = R.map((r, i) => (i >= R.length - 100 ? { ...r, net: 50 } : r)), M2 = C.scRunSync(C.scTrainGen(R2, T0 + 1e10));
  assert.equal(M2.folds[0].nTrain, M.folds[0].nTrain);
});

test('③ 앞학습·뒤시험 기준: 신호(B)가 있으면 기준 찾음 → B 줄 점수 > 기준 · 아니면 < · 기여 설명', () => {
  const M = C.scRunSync(C.scTrainGen(synth(2500), T0 + 1e10));
  assert.ok(M.thr != null && M.thr >= 0, String(M.why)); assert.ok(M.wf.m > 0 && M.wf.t > 1 && M.wf.n >= 20);
  const pb = C.scPredict(M, { t: T0, m: 'KRW-A', f: 'AB' }), pd = C.scPredict(M, { t: T0, m: 'KRW-A', f: 'AD' });
  assert.ok(pb.ev > M.thr && pd.ev < M.thr, `${pb.ev} / ${pd.ev}`);
  assert.ok(pb.top3.length >= 1 && pb.top3.length <= 3 && pb.top3.some(z => z.ko === '체결 쏠림'));
  assert.ok(JSON.stringify(M).length < 6000, '저장 작음');
  // 기준 고르기 (순수): 묶음 20↑ · 평균 > 0 · t > 1
  const oos = Array.from({ length: 200 }, (_, i) => ({ t: T0 + i * 40 * 60e3, m: 'KRW-A', p: i % 2 ? 0.5 : -0.5, net: i % 2 ? 0.4 + (i % 3) * 0.1 : -0.4 }));
  const th = C.scThr(oos); assert.ok(th.thr >= 0 && th.thr < 0.5 && th.m > 0.3 && th.n === 100);
  assert.equal(C.scThr(oos.slice(0, 30)).thr, null, '묶음 15개 < 20');
});

test('④ 기준 못 찾음 → thr null · "기록 부족 → 예전 방식" (점수 매수 꺼짐 · 예전 길만)', () => {
  const noise = synth(1500, -0.1, -0.1), M = C.scRunSync(C.scTrainGen(noise, T0 + 1e10));
  assert.equal(M.thr, null); assert.ok(M.why);
  const few = C.scRunSync(C.scTrainGen(synth(100), T0 + 1e10)); assert.equal(few.thr, null); assert.match(few.why, /학습 100건/);
  const L = C.scLive({}, { m: M }, [], Date.now()); assert.equal(L.on, false); assert.equal(L.fb, 1); assert.match(L.why, /기록 부족 → 예전 방식/);
  assert.match(C.scLine({}, { m: M }, [], 0), /^🧠 유진 점수: 학습 1500건 · 기록 부족 → 예전 방식$/);
  assert.equal(C.scLive({ deskScore: 'off' }, { m: flat() }, []).on, false);
  assert.equal(C.scLive({}, { m: flat() }, []).on, true);
});

test('⑤ 코인 자기 손해 (15묶음↑ · 평균 < 0 · t < −1) → 점수 매수 안 함 · 들어온 뒤 줄만', () => {
  const bad = Array.from({ length: 16 }, (_, i) => ({ m: 'KRW-A', t: T0 + i * 40 * 60e3, net: i % 2 ? -0.1 : -0.5, fill: 1 }));
  assert.match(C.scBan(bad, 'KRW-A'), /16묶음 평균 -0.3%/);
  assert.equal(C.scBan(bad.slice(0, 14), 'KRW-A'), '', '14묶음');
  assert.equal(C.scBan(bad, 'KRW-A', T0 + 10 * 40 * 60e3), '', '들어온 뒤 줄만');
  assert.equal(C.scBan(bad.map(r => ({ ...r, net: r.net + 0.31 })), 'KRW-A'), '', '평균 > 0');
  assert.equal(C.scBan(bad, 'KRW-B'), '');
});

test('⑥ 크기: 점수 매수 처음 30번 ×0.5 → 그 뒤 평소 · deskTry0 이 씀', () => {
  assert.equal(C.scHalfK([]), 0.5); assert.equal(C.scHalfK(sct(29, 0.1)), 0.5); assert.equal(C.scHalfK(sct(30, 0.1)), null);
  assert.equal(C.scHalfK([...sct(29, 0.1), { via: 'desk', pct: 1, dk: {} }]), 0.5, '점수 아닌 거래는 안 셈');
  const src = read('app/js/desk.js');
  assert.match(src, /sizeK0 = \(x\.sc \? this\.scHalf\?\.\(tr\) \?\? dsk : dsk\)/);
  assert.match(src, /\.\.\.\(x\.sc \? \{ sc: 1, sev: x\.sc\.ev \} : \{\}\)/, '일지 dk.sc · sev');
  assert.match(src, /if \(x\.sc\) dayBump\(ds, 'scbuy', now\)/);
});

test('⑦ 자동 되돌리기: 최근 20번 합 < 0 → 3일 끔 (말 + 텔레그램) · 30번↑ 평균 < 시험 − 2σ → 끔 · 3일 뒤 다시 (그 뒤 거래만 셈)', () => {
  const now = Date.now(), S0 = { m: flat() };
  let r = C.scLive({ mode: 'live' }, S0, sct(20, i => (i < 19 ? 0.1 : -2.5)), now);
  assert.equal(r.on, false); assert.equal(r.tg, 1); assert.match(r.say, /최근 점수 매수 20번 합 -0.6% → 3일 점수 매수 끔/); assert.ok(S0.off.until === now + 3 * 86400e3);
  assert.equal(C.scLive({ mode: 'live' }, S0, [], now + 86400e3).on, false, '쉼 중');
  assert.match(C.scLine({}, S0, [], 0, now + 86400e3), /↩ 쉼 ~/);
  const back = C.scLive({ mode: 'live' }, S0, sct(20, -1), now + 3 * 86400e3 + 1); assert.equal(back.on, true, '쉼 끝 · 예전 거래는 안 셈'); assert.match(back.say, /3일 쉼 끝/); assert.ok(!S0.off);
  assert.equal(C.scLive({}, { m: flat() }, sct(9, -1), now).on, true, '10번 전엔 안 봄');
  // 2σ: 시험 평균 0.3 · sd 0.8 → 30번 평균 < 0.3 − 2×0.8/√30 = 0.008 이면 끔 (20번 합은 + )
  const T30 = sct(30, i => (i < 10 ? -0.6 : 0.25));
  r = C.scLive({}, { m: flat() }, T30, now); assert.equal(r.on, false); assert.match(r.why, /실전 30번 평균 -0\.\d+% < 시험 0\.3% − 2σ/);
  assert.equal(C.scLive({}, { m: flat() }, sct(30, 0.1), now).on, true);
});

test('⑧ 설명: "🧠 유진 점수 +0.42% (체결 몰림 +0.2 · 업비트 선행 +0.15 · 시간대 −0.05)" · 결과 줄 "(🧠 점수 +0.4%)"', () => {
  assert.equal(C.scExplain({ ev: 0.42, top3: [{ ko: '체결 몰림', c: 0.2 }, { ko: '업비트 선행', c: 0.15 }, { ko: '시간대', c: -0.05 }] }), '🧠 유진 점수 +0.42% (체결 몰림 +0.2 · 업비트 선행 +0.15 · 시간대 −0.05)');
  assert.equal(C.scTag({ ev: 0.42 }), ' (🧠 점수 +0.4%)'); assert.equal(C.scTag({ ev: 0.04 }), ' (🧠 점수 +0.04%)'); assert.equal(C.scTag(null), '');
  assert.match(read('app/js/deskres.js'), /\+ scTag\(x\?\.sc\)/);
  const M = flat(0.3, 0.1, { w: C.FEAT.map(f => (f[0] === 'k_flow' ? 0.2 : f[0] === 'h0' ? -0.05 : 0)) });
  const p = C.scPredict(M, { t: T0, m: 'KRW-A', k: 'flow', tv: {} });
  assert.equal(p.top3[0].ko, '체결 몰림'); assert.ok(p.ev > 0.3);
  assert.equal(C.scPredict({ ...M, nf: 3 }, {}), null, '특징 수 바뀐 옛 모델은 안 씀');
});

test('⑨ 조각 배움: 한 조각 < 50ms (6000줄) · scRun 은 틱에 돌려줌 · 결과 같음', async () => {
  const R = synth(6000, 0.35, -0.25, 6 * 60e3), g = C.scTrainGen(R, T0 + 1e11); let mx = 0, r;
  do { const t = performance.now(); r = g.next(); mx = Math.max(mx, performance.now() - t); } while (!r.done);
  assert.ok(mx < 50, `조각 ${mx.toFixed(1)}ms`);
  let steps = 0; const M = await C.scRun(C.scTrainGen(R, T0 + 1e11), 1, () => steps++);
  assert.ok(steps >= 2, '여러 조각'); assert.deepEqual(M.w, r.value.w);
});

// 엔진 (desktrial 시험과 같은 틀)
function engine(o = {}) {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, deskTrial: 'off', ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said };
}
const now0 = Date.now();
const badB = Array.from({ length: 40 }, (_, i) => ({ m: 'KRW-B', t: now0 - 3 * 86400e3 + i * 40 * 60e3, net: i % 2 ? -0.1 : -0.5, fill: 1 }));
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5, fill: 1 }));
function evalOnce({ cfg = {}, rows = [...badB, ...goodA], model = flat(), hook = null } = {}) {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows, open: [] }); if (model) S.save(C.SC.key, { m: model });
  const { e, said } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, pm: 0, since: {} };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true, e5: false }, DAt: now - 60e3, swing: 996 } };
  if (hook) hook(e, now);
  const r = e.deskEval('KRW-A', now); e.scFlush(now);
  return { e, r, tries, said, v: e.deskL(), now };
}

test('⑩ 엔진: 데스크 전체 ⛔ 로 그림자가 된 신호 → 점수 > 기준이면 실전 (x.sc · 설명 말) · 끔·기준 없음·점수 낮음·코인 손해면 안 삼', () => {
  assert.equal(D.coinProof([...badB, ...goodA], 'KRW-A').live, false);
  let o = evalOnce();
  assert.equal(o.r.live, false, '예전 관문은 안 삼'); assert.equal(o.tries.length, 1); assert.equal(o.tries[0].sc.ev, 0.5); assert.equal(o.tries[0].sc.thr, 0.1);
  assert.equal(o.v.open[0].sc, 1, '그림자 줄에 표시'); assert.equal(o.v.open[0].sev, 0.5); assert.ok(Array.isArray(o.v.open[0].sf), '그때 값 sf');
  assert.ok(o.said.some(s => /DESK: 🧠 유진 점수 \+0\.5% → .* 매수 시도/.test(s)));
  assert.equal(evalOnce({ cfg: { deskScore: 'off' } }).tries.length, 0);
  assert.equal(evalOnce({ model: flat(0.5, null) }).tries.length, 0, '기준 못 찾음 → 예전 방식');
  assert.equal(evalOnce({ model: flat(0.05, 0.1) }).tries.length, 0, '점수 ≤ 기준');
  assert.equal(evalOnce({ cfg: { deskMode: 'shadow' } }).tries.length, 0);
  const badA = Array.from({ length: 20 }, (_, i) => ({ m: 'KRW-A', t: now0 - 86400e3 + i * 40 * 60e3, net: i % 2 ? 0.1 : -0.6, fill: 1 }));
  assert.equal(evalOnce({ rows: [...badB, ...badA] }).tries.length, 0, '코인 자기 손해');
  // 🟢 실전 코인은 예전 길 그대로 (점수 표시 없음)
  o = evalOnce({ rows: goodA }); assert.equal(o.r.live, true); assert.equal(o.tries.length, 1); assert.equal(o.tries[0].sc, undefined);
});

test('⑩b 기대 관문에 막힌 원래 신호 → 점수가 그 문턱(need)과 기준을 둘 다 넘어야 · 다시 걸기 문턱은 신호 때 기대', () => {
  const hk = (e) => { e.deskNetK = () => 3; e.deskEvNet = () => ({ on: false }); };
  let o = evalOnce({ rows: goodA, hook: hk });
  assert.equal(o.r, null, '기대 관문 막힘'); assert.equal(o.tries.length, 0, '점수 0.5 < 문턱 (비용 × 3)');
  assert.equal(o.v.open[0].ev, 0, '기대 관문 전 그림자'); assert.ok(Array.isArray(o.v.open[0].sf));
  o = evalOnce({ rows: goodA, hook: hk, model: flat(0.99, 0.1) });
  assert.equal(o.tries.length, 1); const x = o.tries[0];
  assert.equal(x.sc.ev, 0.99); assert.ok(x.need <= x.en && x.need0 <= x.en, '다시 걸기는 신호 때 기대보다 나빠질 때만 안 삼'); assert.equal(x.evx, undefined);
  assert.equal(o.v.open[0].sc, 1);
});

test('⑪ deskNo: 점수 매수는 데스크 전체 ⛔ 만 넘음 · 코인 자기 ⛔·점수 손해 코인은 막음 · 보유 수 등 그대로', () => {
  const setup = rows => { mem.clear(); S.save(D.DK.key, { rows, open: [] }); const { e } = engine(); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], since: {} }; e.deskWarnNo = () => ''; return e; };
  let e = setup([...badB, ...goodA]); const now = Date.now();
  assert.match(e.deskNo('KRW-A', now, {}), /이 코인 뺌/); assert.equal(e.deskNo('KRW-A', now, { sc: 1 }), '');
  e.st.positions = Array.from({ length: 3 }, (_, i) => ({ via: 'desk', market: 'KRW-X' + i })); assert.match(e.deskNo('KRW-A', now, { sc: 1 }), /보유는 3개까지/);
  const ownBad = Array.from({ length: 32 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: i % 2 ? -0.1 : -0.5, fill: 1 }));
  e = setup([...badB, ...ownBad]); assert.match(e.deskNo('KRW-A', now, { sc: 1 }), /이 코인 뺌/);
  // codeNo · codeBuy 가 sc 를 데스크 몫에 넘김
  const cb = read('app/js/codebuy.js'); assert.match(cb, /\.\.\.\(o\.sc \? \{ sc: 1 \} : \{\}\)/); assert.match(cb, /\.\.\.\(o\.sc && o\.via === 'desk' \? \{ sc: 1 \} : \{\}\)/);
});

test('⑫ 자리 모자라면 점수 높은 것부터 · 코인마다 하나', () => {
  const { e } = engine(); const calls = [];
  e.deskTry = async (m, x) => { calls.push([m, x.sc.ev]); return {}; }; e.deskSlots = () => 2;
  e.scQ = [{ m: 'KRW-A', ev: 0.2, x: { sc: { ev: 0.2, top3: [] } } }, { m: 'KRW-B', ev: 0.6, x: { sc: { ev: 0.6, top3: [] } } }, { m: 'KRW-B', ev: 0.5, x: { sc: { ev: 0.5, top3: [] } } }, { m: 'KRW-C', ev: 0.4, x: { sc: { ev: 0.4, top3: [] } } }];
  assert.equal(e.scFlush(Date.now()), 2); assert.deepEqual(calls, [['KRW-B', 0.6], ['KRW-C', 0.4]]); assert.equal(e.scQ.length, 0);
  e.deskSlots = () => 0; e.scQ = [{ m: 'KRW-A', ev: 1, x: { sc: { ev: 1 } } }]; assert.equal(e.scFlush(Date.now()), 0);
});

test('⑬ 📋 한 줄 · ☁️ 서버 stSlice dsc → 폰 dscView · ⚙ 네 곳 · 💾 백업 · sw · README · engine.js·broker.js·서버 그대로', () => {
  C._resetScLine();
  const s = C.scLine({}, { m: flat(0.5, 0.12) }, sct(3, 0.2), 2); assert.equal(s, '🧠 유진 점수: 학습 500건 · 기준 +0.12% · 오늘 점수 매수 2 · 최근 3번 합 +0.6%');
  assert.equal(C.scOk(s), s); assert.equal(C.scOk('x'), ''); assert.match(C.scHtml(s), /<p class="note deskscore">/);
  mem.clear(); S.save(C.SC.key, { m: flat() }); const { e } = engine(); C._resetScLine();
  const sl = H.stSlice(e, { now: Date.now() }); assert.match(sl.dsc, /^🧠 유진 점수: 학습 500건/);
  assert.match(read('app/js/viewer.js'), /st\.dscView = scOk\(M\.dsc\);/);
  assert.match(read('app/js/main.js'), /dscBoard\(\) \/\* 🧠 v228\.70 \*\//);
  assert.equal(S.DEFAULT_SETTINGS.deskScore, 'on');
  const [g, label, hint] = U.FIELDS.deskScore; assert.equal(g, 'crew'); assert.ok(label.length <= 24 && hint.length <= 40);
  assert.match(read('app/index.html'), /<select name="deskScore"><option value="on">/);
  assert.ok(read('app/js/main.js').includes('f.elements.deskScore.value =') && read('app/js/main.js').includes('c.deskScore = '));
  assert.ok(B.LEVER_KEYS.includes('deskScoreSt'));
  assert.ok(read('app/sw.js').includes("'js/deskscore.js'"));
  assert.ok(read('app/README.md').includes('\n## v228.73 🧠 유진 점수 하나로 (바로 실전 · 처음 30번 절반 크기)'));
  // 🔑 v228.x 토스 키 칸·토스 경로 안내(server/README.md)는 대표님 결정 ('토스칸 추가에 서버업뎃') → 안내 글만 뺌
  // 🚑 v228.147 서버 메모리 고침(lib.mjs·runner.mjs)은 대표님 지시로 바꿈 → 이 둘만 뺌 · 🧾 v228.x 서버 기록 안 잃게(mode.mjs)도 대표님 승인 · 📒 v228.191 다시 깔 때 주식팀 장부 유지(mirror.mjs)도 대표님 지시
  const diff = execSync("git diff --name-only b6bd24a -- app/js/engine.js app/js/broker.js server ':!server/lib.mjs' ':!server/runner.mjs' ':!server/mode.mjs' ':!server/README.md' ':!server/toss.mjs' ':!server/mirror.mjs'", { cwd: new URL('../../', import.meta.url) }).toString().trim();
  assert.equal(diff, '', 'engine.js·broker.js·server 안 건드림');
});

// ── v228.70 검사 고침 ──
const RGm = await import('../../app/js/deskrg.js');
test('검사 고침 1: 한 줄만 있는 드문 특징(가족 G · 가족 수)은 외우지 않음 · 시험 안 거친 sf 무게는 0 · 예측은 ±1% · 예전 모델(v1)은 안 씀', () => {
  let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, now = T0 + 40 * 86400e3, R = [];
  for (let i = 0; i < 3000; i++) { const b = rn(); R.push({ t: now - 29 * 86400e3 + i * 800e3, m: 'KRW-C' + (i % 15), net: -0.3 + 0.8 * b + (rn() - 0.5) * 1.2, fill: 1, f: 'AB', tv: { Bq: b } }); }
  R.push({ t: now - 3600e3, m: 'KRW-C1', net: 3, fill: 1, f: 'ABG', tv: { Bq: 0.1 } });
  // 새 줄(sf)은 맨 끝 25줄만 → 마지막 칸 학습엔 없음 → 마지막 모델도 sf 무게 0
  for (let i = R.length - 26; i < R.length - 1; i++) R[i] = { ...R[i], sf: [0.1, 0.5, 0.6, 0.8, 0.2, i % 2 ? 3 : -3, 0.1], net: i % 2 ? 3 : -3 };
  const M = C.scRunSync(C.scTrainGen(R, now));
  assert.ok(M.thr != null && M.v === C.SC.ver, String(M.why));
  const no = C.scPredict(M, { t: now, m: 'KRW-C2', f: 'AB', tv: { Bq: 0.1 } }), g = C.scPredict(M, { t: now, m: 'KRW-C2', f: 'ABG', tv: { Bq: 0.1 } });
  assert.ok(Math.abs(g.ev - no.ev) < 0.05 && g.ev < M.thr, `G 한 줄 외움: ${g.ev} vs ${no.ev}`);
  const at = k => C.FEAT.findIndex(f => f[0] === k);
  for (const k of ['fG', 'nf', 'sf_', 'sp', 'gap']) assert.equal(M.w[at(k)], 0, k);
  assert.ok(M.pr[0] >= -1 && M.pr[1] <= 1 && M.pr[0] < M.pr[1]);
  const big = C.scPredict({ ...M, b: 9 }, { t: now, m: 'KRW-C2', f: 'AB', tv: { Bq: 0.9 } }); assert.ok(big.ev <= Math.min(1, M.pr[1]) + 0.005, '시험 예측 범위 · ±1% 안');
  assert.equal(C.scPredict({ ...M, v: 1 }, { t: now, m: 'KRW-C2', f: 'AB' }), null, '예전 모델 안 씀');
  assert.equal(C.scLive({}, { m: { ...M, v: 1 } }, [], Date.now()).fb, 1);
});

test('검사 고침 2: 잡음뿐이면 기준을 거의 못 찾음 (칸마다 앞 칸으로만 기준 고르고 그 칸에서 채점) · 첫 칸만 좋은 운은 안 켬', () => {
  let found = 0; const now = T0 + 40 * 86400e3, fams = ['AB', 'AC', 'ABD', 'BE', 'ACE', 'AE'];
  for (let s = 1; s <= 40; s++) {
    let sd = s * 7919 + 13; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, R = [];
    for (let i = 0; i < 2000; i++) R.push({ t: now - 29 * 86400e3 + i * 1250e3, m: 'KRW-C' + Math.floor(rn() * 15), net: (rn() - 0.5) * 2.4, fill: 1, f: fams[Math.floor(rn() * 6)], tv: { Bq: rn(), Cq: rn(), Ersi: rn() * 100 }, rg: ['t', 'r', 'v'][Math.floor(rn() * 3)], mk: rn() < 0.3 ? 1 : 0 });
    if (C.scRunSync(C.scTrainGen(R, now)).thr != null) found++;
  }
  assert.ok(found <= 4, `잡음에서 기준 ${found}/40 (예전 17/40)`);
  // 칸 0 만 이득 · 뒤 칸은 손해 → 칸 0 으로 고른 기준이 뒤 칸에서 손해 → 못 켬
  const oos = []; for (let k = 0; k < 5; k++) for (let i = 0; i < 120; i++) oos.push({ k, t: T0 + (k * 120 + i) * 40 * 60e3, m: 'KRW-A', p: i % 2 ? 0.5 : -0.5, net: i % 2 ? (k === 0 ? 0.6 : -0.3) : -0.1 });
  const ns = C.scNest(oos); assert.equal(ns.ok, false, ns.why);
  const good = oos.map(r => ({ ...r, net: r.p > 0 ? 0.4 + (r.t / 6e4 % 3) * 0.1 : -0.3 })); assert.equal(C.scNest(good).ok, true);
});

test('검사 고침 3: 기대 관문에 막힌 신호의 점수 매수도 📉 장세 판정·🔬 증명된 깊은 거르기 그대로', () => {
  const hk = (e) => { e.deskNetK = () => 3; e.deskEvNet = () => ({ on: false }); };
  // 깊은 거르기 no → 안 삼 · half → ×0.5 (깊은 표시는 복사본 · 그림자 줄엔 dp 안 붙음)
  let o = evalOnce({ rows: goodA, model: flat(0.99, 0.1), hook: e => { hk(e); e.deepTag = (m, sh) => { sh.dp = { nH: 0 }; return { no: '📓 나쁜 시간 (증명됨)' }; }; } });
  assert.equal(o.tries.length, 0, '증명된 깊은 거르기 = 안 삼'); assert.equal(o.v.open[0].dp, undefined);
  o = evalOnce({ rows: goodA, model: flat(0.99, 0.1), hook: e => { hk(e); e.deepTag = () => ({ half: true }); } });
  assert.equal(o.tries.length, 1); assert.equal(o.tries[0].dsz, 0.5);
  // 장세: 이 신호 종류가 지금 장세에서 지는 기록 → 줄에 rgD 's' → drLive 쉼
  o = evalOnce({ rows: goodA, model: flat(0.99, 0.1), hook: hk }); const F = o.v.open[0].f; assert.ok(F);
  const lose = Array.from({ length: 20 }, (_, i) => ({ m: 'KRW-C', t: now0 - 86400e3 + i * 40 * 60e3, net: i % 2 ? -0.5 : -0.55, fill: 1, f: F, rg: 'r' }));
  RGm._resetDr();
  o = evalOnce({ rows: [...goodA, ...lose], model: flat(0.99, 0.1), hook: (e, now) => { hk(e); S.save('regimeSt', { ph: 'shadow', from: 0, cur: 'r', rAt: now }); S.save(RGm.DR.st, { ph: 'act', at: now - 1e3, from: 0 }); } });
  assert.equal(o.tries.length, 1); const x = o.tries[0];
  assert.equal(x.sh.rgD, 's', '장세 판정 붙음'); assert.ok(x.sh === o.v.open[0] || !o.v.open.length || x.sh.ev === 0);
  assert.match(RGm.drLive(o.e, x, o.now).no || '', /지는 신호/);
});
