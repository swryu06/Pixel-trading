// 👔 v228.111 승우 매수 늘리기 6가지: 항목마다 켜짐/안 켜짐 · 순서 · 하루 15건 · 다시 묻기 6번 · 꼬리표 · 항목·전체 자동 복귀 ·
//  끔 = 예전 그대로 · 예전 승우 답 그대로 읽힘 · 조건 주문 (닫힌 봉만 · 돌파 / 눌림 양봉 / 손절·시간 취소) · 크기 ×k (찔끔 바닥 포함) · 화면·설정 네 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { aceSign: 'haiku', aceFast: 'off' }); // ⚡ v228.240 빠른 결재 전 요청을 보는 시험
const AMm = await import('../../app/js/acemore.js');
const A = await import('../../app/js/agents.js');
const R = await import('../../app/js/rsoft.js');
const DP = await import('../../app/js/dainplan.js');
const PB = await import('../../app/js/proofboard.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const L = await import('../../app/js/levers.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { AM } = AMm;
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); AMm._amReset(); R.rsMemoReset(); };
const bar = { need: 65, min: 55, band: 10, po: false };
const barPo = { need: 65, min: 65, band: 10, po: true };
const WEAKCF = { rk: 1, mtf: 3, d: [1, 1, 1], r: 2, s: 1, rp: 3, rn: 1, ru: [[990, 2], [1030, 1]] }; // 위 저항 +3% · 한 번 → 약함
const HARDCF = { ...WEAKCF, ru: [[990, 2], [1003, 3]] }; // +0.3% · 3번 → 막는 저항
const pk = (cf, o = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, book: { spreadPct: 0.1 }, sim: { stopPct: 1, targetPct: 1.5 }, cf, tape: { askCov: 2 }, ...o });
const plan = { stop_price: 980, target_price: 1030 };
const hold = (o = {}) => ({ decision: 'HOLD', confidence: 40, risk_codes: ['resistance'], risk_evidence: '위 저항 1030원 · 3% (근거 D2)', summary: '저항 1030원', ng: 0, ...o });

test('분류 순서: 저항 강함→4 · 약함/모름→1 · SMALL_BUY→5 · 기준 아래 매수→2 · 숫자 없는 관망→3 · 해당 없음은 null', () => {
  reset();
  const c = cfg();
  assert.equal(AMm.amPick({ a: hold(), bar, pick: pk(WEAKCF), plan, cfg: c }).g, '1', '약함');
  assert.equal(AMm.amPick({ a: hold(), bar, pick: pk(null), plan, cfg: c }).g, '1', '모름 (차트 못 잼)');
  const p4 = AMm.amPick({ a: hold(), bar, pick: pk(HARDCF), plan, cfg: c, now: T0 });
  assert.equal(p4.g, '4'); assert.equal(p4.w.lvl, 1003); assert.equal(p4.w.brk, 1004, '+1틱'); assert.equal(p4.w.sup, 990, '손절 위 가장 가까운 지지'); assert.equal(p4.w.lo, 987.03); assert.equal(p4.w.stop, 980); assert.equal(p4.w.until, T0 + 15 * MIN);
  assert.equal(AMm.amPick({ a: hold({ risk_codes: [], rsc: 1 }), bar, pick: pk(WEAKCF), plan, cfg: c }).g, '1', '🧱 저항 완화가 뺀 저항(rsc)');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 50, rsGo: 1, risk_codes: [] }, bar, pick: pk(WEAKCF), plan, cfg: c }).g, '1', '위원회 없는 길 rsGo · 확신 모자람');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 50, amS: 1 }, bar, pick: pk(WEAKCF), plan, cfg: c }).g, '5');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 61 }, bar: barPo, pick: pk(WEAKCF), plan, cfg: c }).g, '2', '맛보기 쉬는 중 · 4점 모자람');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 59 }, bar: barPo, pick: pk(WEAKCF), plan, cfg: c }), null, '6점 모자람');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 61 }, bar, pick: pk(WEAKCF), plan, cfg: c }), null, '맛보기 폭 안 → 맛보기가 삼 (안 더함)');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 61 }, bar: barPo, ngCut: true, pick: pk(WEAKCF), plan, cfg: c }), null, '숫자 없어 깎인 확신');
  assert.equal(AMm.amPick({ a: hold({ risk_codes: ['sell_pressure'], risk_evidence: '느낌', ng: 'none' }), bar, pick: pk(WEAKCF), plan, cfg: c }).g, '3');
  assert.equal(AMm.amPick({ a: hold({ risk_codes: ['sell_pressure'], risk_evidence: '시장가 매수 38% (근거 T2)', ng: 0 }), bar, pick: pk(WEAKCF), plan, cfg: c, keys: Object.keys(A.RISKS) }), null, '구체적 위험');
  assert.equal(AMm.amPick({ a: hold({ risk_codes: ['notice'], risk_evidence: '', ng: 'none' }), bar, pick: pk(WEAKCF), plan, cfg: c }), null, '공지는 다시 안 물음');
  assert.equal(AMm.amPick({ a: hold({ risk_codes: ['resistance', 'sell_pressure'] }), bar, pick: pk(WEAKCF), plan, cfg: c, keys: Object.keys(A.RISKS) }), null, '저항 + 다른 위험(근거 있음)');
  assert.equal(AMm.amPick({ a: hold(), bar, pick: pk(WEAKCF), plan, cfg: c, acd: true }), null, '승우 ⏳ 조건부 실전');
  assert.equal(AMm.amPick({ a: hold(), bar, pick: pk(WEAKCF), plan, cfg: c, unread: true }), null, '못 읽은 답');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 65, av: 1 }, bar, pick: pk(WEAKCF), plan, cfg: c }), null, '👔 거절권만이 이미 삼');
  assert.equal(AMm.amPick({ a: { decision: 'BUY', confidence: 70 }, bar, pick: pk(WEAKCF), plan, cfg: c }), null, '보통 매수');
});

test('🤏 작게 사기: 예전 답 그대로 · 새 답 small_buy/SMALL_BUY → 승인/BUY + amS · 끔이면 안 바꿈', () => {
  const old = { verdict: 'approve', confidence: 70 }; assert.deepEqual(AMm.amParse({ ...old }), old);
  assert.deepEqual(AMm.amParse({ decision: 'HOLD' }), { decision: 'HOLD' });
  assert.deepEqual(AMm.amParse({ verdict: 'small_buy', confidence: 50 }), { verdict: 'approve', confidence: 50, amS: 1 });
  assert.deepEqual(AMm.amParse({ decision: 'SMALL_BUY' }), { decision: 'BUY', amS: 1 });
  assert.deepEqual(AMm.amParse({ verdict: 'small_buy' }, false), { verdict: 'small_buy' });
  const av = DP.aceVerdictOf(AMm.amParse({ verdict: 'small_buy', confidence: 50, size: 0 }), { stop_price: 980, target_price: 1030 }, 1000, true);
  assert.equal(av.verdict, 'approve', '승인으로 읽힘 (못 읽음 → 기각이 아님)');
  assert.ok(/🤏 작게 사기/.test(AMm.AM_SMALL_RULE) && /×0\.3/.test(AMm.AM_SMALL_RULE));
});

test('승우 결재 고리 amAce: 실전 1·2·5 바꿈(확신=기준 · noCal · 꼬리표) · 4 조건 칸 · 연습이면 줄만 (5는 관망) · 끔이면 null', async () => {
  reset();
  const said = [], io = { say: (w, t) => said.push(t) };
  const a1 = hold(); const x1 = await AMm.amAce({ a: a1, bar, pick: pk(WEAKCF), plan, ctx: { cfg: cfg() }, io, now: T0 });
  assert.deepEqual([x1.g, x1.k, a1.decision, a1.confidence, a1.noCal, a1.am, a1.forced], ['1', 0.5, 'BUY', 65, true, '1', 'am1']); assert.deepEqual(a1.risk_codes, []);
  assert.ok(said.some(t => /👔 승우: 에이 저항 약함.*작게 사요 \(×0\.5\)/.test(t)), said.join('\n'));
  const a5 = { decision: 'BUY', verdict: 'approve', confidence: 72, amS: 1, size_multiplier: 1 }; const x5 = await AMm.amAce({ a: a5, bar, pick: pk(WEAKCF), plan, ctx: { cfg: cfg() }, io, now: T0 });
  assert.deepEqual([x5.g, x5.k, a5.confidence, a5.noCal], ['5', 0.3, 72, undefined], '확신이 이미 기준 위면 그대로 (눈금 학습 씀)');
  const a2 = { decision: 'BUY', confidence: 62 }; const x2 = await AMm.amAce({ a: a2, bar: barPo, pick: pk(WEAKCF), plan, ctx: { cfg: cfg() }, io, now: T0 });
  assert.deepEqual([x2.g, x2.k, a2.confidence, a2.noCal], ['2', 0.25, 65, true]);
  const a4 = hold(); const x4 = await AMm.amAce({ a: a4, bar, pick: pk(HARDCF), plan, ctx: { cfg: cfg() }, io, now: T0 });
  assert.equal(x4.g, '4'); assert.equal(a4.decision, 'HOLD', '4는 지금 안 삼'); assert.equal(x4.w.live, true);
  assert.ok(said.some(t => /👔 승우: 에이 저항 강함.*1,004원 넘어 마감.*15분/.test(t)));
  // 연습 (⚙ shadow): 안 바꿈 · 줄
  const s1 = hold(); assert.equal(await AMm.amAce({ a: s1, bar, pick: pk(WEAKCF), plan, ctx: { cfg: cfg({ aceMore: 'shadow' }) }, io, now: T0 }), null); assert.equal(s1.decision, 'HOLD');
  const s5 = { decision: 'BUY', verdict: 'approve', confidence: 72, amS: 1 }; await AMm.amAce({ a: s5, bar, pick: { ...pk(WEAKCF), market: 'KRW-BBB' }, plan, ctx: { cfg: cfg({ aceMore: 'shadow' }) }, io, now: T0 });
  assert.equal(s5.decision, 'HOLD', '연습이면 작게 사기가 평소 크기 매수로 새지 않음'); assert.equal(s5.verdict, 'reject');
  const rows = AMm.amRows(); assert.deepEqual(rows.map(r => r.g).sort(), ['1', '5']); assert.equal(rows[0].px, 1000.5, '값 × (1 + 반 스프레드)'); assert.equal(rows[0].sp, 2); assert.equal(rows[0].tp, 3);
  const s4 = await AMm.amAce({ a: hold(), bar, pick: pk(HARDCF), plan, ctx: { cfg: cfg({ aceMore: 'shadow' }) }, io, now: T0 }); assert.equal(s4.w.live, false, '연습도 지켜봄 (닿으면 기록만)');
  // 끔
  const o1 = hold(); assert.equal(await AMm.amAce({ a: o1, bar, pick: pk(WEAKCF), plan, ctx: { cfg: cfg({ aceMore: 'off' }) }, io, now: T0 }), null); assert.deepEqual(o1, hold());
  assert.equal(await AMm.amAce({ a: hold(), bar, pick: pk(WEAKCF), plan, ctx: { cfg: cfg() }, io, veto: true, now: T0 }), null, '🎲 표본 감사는 안 바꿈');
});

test('🔁 3 숫자 없는 관망 다시 묻기: 같은 지시문 + 숫자표 · 매수면 평소 크기(확신 그대로) · 관망이면 그대로 · 하루 6번 · 예산 다 씀', async () => {
  reset();
  const asks = [], io = { say() {} };
  const mk = j => ({ a: hold({ risk_codes: [], risk_evidence: '', ng: 'none', model: 'm1' }), bar, pick: pk(WEAKCF), plan, ctx: { cfg: cfg() }, io, now: T0, aReq: { system: 'SYS', user: 'USER', schema: {} }, ask: async q => { asks.push(q); return { json: j }; }, nt: () => 'r15 = 1.1%', pct: x => x, reapply: jj => { A.enforceRisk(jj, 'decision', io, 'ACE'); return null; }, ground: () => null });
  const o = mk({ decision: 'BUY', confidence: 70, size_multiplier: 3, summary: 'r15 1.1% · 매수' });
  const x = await AMm.amAce(o);
  assert.equal(x.g, '3'); assert.equal(x.k, 1); assert.equal(o.a.decision, 'BUY'); assert.equal(o.a.confidence, 70); assert.equal(o.a.am, '3'); assert.equal(o.a.amR, 1); assert.equal(o.a.model, 'm1'); assert.equal(o.a.size_multiplier, 1, '크기 범위 안');
  assert.equal(asks[0].system, 'SYS', '같은 지시문 (캐시)'); assert.match(asks[0].user, /^USER\n\n🔁 다시 묻기: .*\n숫자표 \(코드 계산\):\nr15 = 1\.1%$/s);
  const h = mk({ decision: 'HOLD', confidence: 30, risk_codes: [] }); assert.equal(await AMm.amAce(h), null, '다시 물어도 관망 (근거 없는 관망 → 코드가 바꾼 매수는 안 셈)'); assert.equal(h.a.decision, 'HOLD');
  for (let i = 0; i < 4; i++) await AMm.amAce(mk({ decision: 'HOLD', confidence: 30, risk_codes: ['sell_pressure'] }));
  assert.equal(AMm.amRqToday(T0), 6); const n = asks.length;
  assert.equal(await AMm.amAce(mk({ decision: 'BUY', confidence: 70 })), null); assert.equal(asks.length, n, '하루 6번 넘으면 안 부름');
  reset(); assert.equal(await AMm.amAce({ ...mk({ decision: 'BUY', confidence: 70 }), budget: () => true }), null); assert.equal(AMm.amRqToday(T0), 0, '예산 다 씀 → 안 부름');
});

test('하루 15건 · 사기 직전 다시 봄 · 산 것만 셈 · 크기 ×k (찔끔 바닥 포함) · 꼬리표 · 조건 주문 받기', async () => {
  reset();
  class E {
    s2SizeX(res) { return res?.half ? { m: 0.5, why: '🟢 새 매매법' } : null; }
    async propose(res) { this.got = (this.got || []).concat(res); return this.out || 'buy'; }
    async buyStep() { return 'zen'; }
    tick() { return Promise.resolve(); } stop() { return 1; } v175Tick() { return null; }
  }
  AMm.amInstall(E); const e = new E(); e.cfg = cfg(); e.ui = { say() {} }; e.st = { positions: [], waits: [] };
  assert.equal(e.s2SizeX({ am: '1', amK: 0.5 }).m, 0.5); assert.equal(e.s2SizeX({ am: '5', amK: 0.3, half: 1 }).m, 0.15, '다른 ×0.5 와 곱함');
  assert.equal(e.s2SizeX({ amK: 0.5 }), null, '꼬리표 없으면 안 씀'); assert.equal(e.s2SizeX({ am: '3', amK: 1 }), null);
  const res = g => ({ market: `KRW-X${g}`, name: 'x', am: g, amK: AMm.AM_K[g], ai: { am: g }, pick: { market: `KRW-X${g}`, ticker: { price: 1000 } }, plan });
  for (let i = 0; i < 15; i++) assert.equal(await e.propose(res('1')), 'buy');
  assert.equal(AMm.amToday(), 15); assert.equal(AMm.amGate(e.cfg, '1'), 'shadow', '하루 한도');
  assert.equal(await e.propose(res('2')), 'conf', '16번째는 안 삼'); assert.equal(e.got.length, 15); assert.equal(AMm.amRows().filter(r => r.g === '2').length, 1, '기록만');
  assert.equal(AMm.amLog().length, 15); assert.equal(AMm.amLog()[0].g, '1');
  reset(); e.out = 'block'; await e.propose(res('6')); assert.equal(AMm.amToday(), 0, '못 산 건 안 셈');
  e.cfg = cfg({ aceMore: 'off' }); assert.equal(await e.propose(res('1')), 'conf', '⚙ 끔: 예전엔 안 샀을 후보');
  e.cfg = cfg(); e.out = 'buy'; assert.equal(await e.propose({ market: 'KRW-N', ace: {} }), 'buy', '보통 매수는 그대로');
  // 조건 주문 받기 (buyStep 뒤 · 코인당 하나 · 최대 3)
  const w = { lvl: 1003, brk: 1004, sup: 990, lo: 987, stop: 980, px0: 1000, sp: 2, until: Date.now() + 15 * MIN, live: true };
  await e.buyStep({ market: 'KRW-W1', name: 'w1', decision: 'HOLD', amW: w, others: [{ market: 'KRW-W2', decision: 'HOLD', amW: w }, { market: 'KRW-W3', decision: 'HOLD', amW: w, acd: { k: 'flowSpeed' } }] });
  assert.deepEqual(e.amOn.map(x => x.m), ['KRW-W1', 'KRW-W2'], '승우 ⏳ 조건부가 있으면 안 겹침');
  for (const m of ['KRW-W3', 'KRW-W4', 'KRW-W1']) e.amAdd({ market: m, decision: 'HOLD', amW: w });
  assert.deepEqual(e.amOn.map(x => x.m), ['KRW-W3', 'KRW-W4', 'KRW-W1']); assert.equal(AMm.amWatches().length, 3, '저장 (결과 객체 빼고)');
  assert.equal(JSON.parse(mem.get('pt.aceMoreW'))[0].res, undefined);
  e.stop(); assert.equal(e.amOn.length, 0, '멈추면 실전 조건 끝');
});

test('⏳ 4 조건 주문 한 걸음: 닫힌 봉만 (만드는 봉·지난 봉 안 봄) · 돌파는 +1틱 마감 + 거래량 ×1.2 · 눌림 띠 뒤 양봉 · 손절·15분 취소', () => {
  const t0 = Date.parse('2026-12-20T03:00:00Z'), kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const w = { lvl: 1003, brk: 1004, sup: 990, lo: 987.03, stop: 980, until: t0 + 15 * MIN };
  const base = Array.from({ length: 20 }, (_, i) => ({ t: kst(t0 - (20 - i) * MIN), open: 1000, high: 1001, low: 999, close: 1000, volume: 10 }));
  const b = (k, o) => ({ t: kst(t0 + k * MIN), open: 1000, high: 1001, low: 999, close: 1000, volume: 10, ...o });
  // 돌파: 거래량 모자라면 안 삼 · 넉넉하면 삼
  let x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { close: 1004, high: 1005, volume: 11 })], t0 + 61e3).act, null, '거래량 ×1.1');
  x = { at: t0, w }; const r = AMm.amBarStep(x, [...base, b(0, { close: 1004, high: 1005, volume: 13 })], t0 + 61e3); assert.deepEqual([r.act, r.px, r.ref], ['brk', 1004, 1004]);
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { close: 1003.5, high: 1006, volume: 30 })], t0 + 61e3).act, null, '+1틱 아래 마감 (꼬리만 넘음)');
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { close: 1004, volume: 30 })], t0 + 30e3).act, null, '만드는 중인 봉은 안 봄 (미래 안 봄)');
  x = { at: t0 + 5 * MIN, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { close: 1004, volume: 30 })], t0 + 6 * MIN).act, null, '조건 걸기 전 봉은 안 봄');
  // 눌림 → 다음 봉 양봉
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 989, close: 991, open: 995 })], t0 + 61e3).act, null); assert.equal(x.pb, t0);
  const pr = AMm.amBarStep(x, [...base, b(0, { low: 989, close: 991, open: 995 }), b(1, { open: 991, close: 994, low: 990 })], t0 + 121e3); assert.deepEqual([pr.act, pr.px, pr.ref], ['pull', 994, 990]);
  x = { at: t0, w }; AMm.amBarStep(x, [...base, b(0, { low: 989, close: 991, open: 995 })], t0 + 61e3); assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 989 }), b(1, { open: 994, close: 992, low: 991 })], t0 + 121e3).act, null, '다음 봉 음봉 → 안 삼'); assert.equal(x.pb, null);
  x = { at: t0, w }; AMm.amBarStep(x, [...base, b(0, { low: 985, close: 990, open: 995 })], t0 + 61e3); assert.equal(x.pb, undefined, '띠 아래로 뚫음 → 눌림 아님');
  // 손절 · 시간
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 979.5, close: 985 })], t0 + 61e3).act, 'stop');
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(15, {})], t0 + 16 * MIN + 1e3).act, 'exp');
  // 같은 봉 두 번 안 봄
  x = { at: t0, w }; AMm.amBarStep(x, [...base, b(0, { close: 1004, volume: 11 })], t0 + 61e3); assert.equal(AMm.amBarStep(x, [...base, b(0, { close: 1004, volume: 50 })], t0 + 70e3).act, null);
});

test('↩ 자동 복귀: 항목 최근 15건 평균 − · t < −1 → 그 항목 3일 연습 · 전체 30건 t < −1.5 → 6개 모두 · 3일 뒤 새 거래만', () => {
  reset();
  const c = cfg(), tr = (g, v, i) => ({ market: 'KRW-A', at: new Date(T0 - DAY + i * MIN).toISOString(), opened: new Date(T0 - DAY + i * MIN - 5 * MIN).toISOString(), pct: v, mode: 'dry', ai: { am: g } });
  const bad1 = Array.from({ length: 15 }, (_, i) => tr('1', -0.3 + (i % 3) * 0.05, i));
  let says = AMm.amStep(c, bad1, T0);
  assert.equal(says.length, 1); assert.match(says[0], /1번.*15건.*3일 연습/); assert.equal(AMm.amGate(c, '1', T0), 'shadow'); assert.equal(AMm.amGate(c, '2', T0), 'live');
  assert.equal(AMm.amStep(c, Array.from({ length: 14 }, (_, i) => tr('2', -0.3, i)), T0).length, 0, '14건이면 그대로');
  says = AMm.amStep(c, bad1, T0 + 3 * DAY + MIN); assert.match(says[0], /연습 끝 → 다시 실전/); assert.equal(AMm.amGate(c, '1', T0 + 3 * DAY + MIN), 'live');
  assert.equal(AMm.amStep(c, bad1, T0 + 3 * DAY + 2 * MIN).length, 0, '예전 거래는 다시 안 셈');
  reset();
  const mix = Array.from({ length: 30 }, (_, i) => tr(String(1 + (i % 6)), -0.2 + (i % 4) * 0.05, i));
  says = AMm.amStep(c, mix, T0); assert.ok(says.some(t => /7가지 모두 3일 연습/.test(t)), says.join('\n'));
  for (const g of AMm.AM_G) assert.equal(AMm.amGate(c, g, T0), 'shadow');
  assert.equal(AMm.amStep(cfg({ aceMore: 'off' }), mix, T0).length, 0);
  // 다른 모드·직접 매매·꼬리표 없는 거래는 안 셈
  reset(); assert.equal(AMm.amStep(c, bad1.map(t => ({ ...t, mode: 'live' })), T0).length, 0); assert.equal(AMm.amStep(c, bad1.map(t => ({ ...t, ai: {} })), T0).length, 0);
});

test('연습 줄 채점 (60분 · 비용 뺌 · 같은 항목·코인 60분 한 줄) · 요약·카드·서버 → 폰', async () => {
  reset();
  assert.equal(AMm.amAddRow({ g: '1', m: 'KRW-A', at: T0, px: 1000, rt: 0.18 }, T0), true); assert.equal(AMm.amAddRow({ g: '1', m: 'KRW-A', at: T0 + 30 * MIN, px: 1000 }, T0), false);
  assert.equal(AMm.amSixRow({ pick: pk(WEAKCF, { market: 'KRW-B' }), plan }, cfg(), T0), true);
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const api = { candles: async () => Array.from({ length: 14 }, (_, i) => ({ candle_date_time_kst: kst(T0 + i * 5 * MIN), opening_price: 1000 + i, high_price: 1002 + i, low_price: 999 + i, trade_price: 1001 + i })) };
  assert.equal(await AMm.amGrade(api, T0 + 70 * MIN), 2); assert.equal(AMm.amRows()[0].gr.length, 3);
  AMm.amTake('1', 'KRW-A', 3, T0); AMm.amTake('6', 'KRW-B', 4, T0);
  const trades = [{ market: 'KRW-A', at: new Date(T0 + HOUR()).toISOString(), pct: 0.4, mode: 'dry', ai: { am: '1' } }];
  const Sm = AMm.amSum(cfg(), T0 + 2 * 3600e3, { trades, watches: [{ m: 'KRW-W', n: '더블유', w: { brk: 1004, sup: 990, until: T0 + 2 * 3600e3 + 5 * MIN }, live: true }] });
  assert.deepEqual(Sm.d, [2, 15, 0, 6]); assert.equal(Sm.r[0][1], 1); assert.equal(Sm.r[0][3], 1); assert.equal(Sm.r[0][4], 0.4); assert.equal(Sm.r[0][6], 'l');
  const I = AMm.amIn(JSON.parse(JSON.stringify(Sm))); assert.deepEqual(I, Sm); assert.equal(AMm.amIn(null), null); assert.equal(AMm.amIn({ r: [['9', 1]] }).r.length, 0);
  const html = AMm.amCard(I, false, T0 + 2 * 3600e3); assert.match(html, /오늘 더 산 수 2\/15/); assert.match(html, /더블유 1,004원 넘으면 · 990원 눌리면 \(5분 남음\)/); assert.match(html, /🧱 저항 약함/);
  assert.equal(AMm.amCard(null, true), '<p class="empty">서버 값 기다리는 중</p>');
  assert.match(AMm.amLine(I, T0 + 2 * 3600e3), /👔 승우 매수 늘리기: 오늘 2\/15건 · 실전 1·2·3·4·5·6/);
  assert.match(AMm.amLine(AMm.amIn(AMm.amSum(cfg({ aceMore: 'off' }), T0, { trades: [] }))), /⚙ 끔/);
  assert.ok(JSON.stringify(AMm.amSlim(cfg(), T0, { force: 1, trades: [] })).length <= AM.slimMax);
  assert.deepEqual(PB.pbLanes().filter(l => /^am\d$/.test(l.id)).map(l => l.id), ['am1', 'am2', 'am3', 'am4', 'am5', 'am6', 'am7']);
  assert.equal(PB.pbLanes().find(l => l.id === 'am1').state({ cfg: cfg(), now: T0 }), 'live'); assert.equal(PB.pbLanes().find(l => l.id === 'am1').state({ cfg: cfg({ aceMore: 'off' }), now: T0 }), 'off');
  const lv = L.leverRows({}).find(r => r.key === 'aceMore'); assert.ok(lv && !lv.err, lv?.err);
});
function HOUR() { return 3600e3; }

// ── 회의 (가짜 AI · holdfix 와 같은 판) ──
const mpick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2, askCov: 2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const DAIN = { decision: 'BUY', confidence: 74, entry: 1000, stop: 980, target: 1045, size: 0.8, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: '다인 계획' };
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q; calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const mctx = (picks, c = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, dainAi: true, ...c },
  snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const mio = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const REJ = codes => ({ verdict: 'reject', confidence: 40, size: 0, stop: 0, target: 0, reason: '저항 1030원 (근거 D2) 3% 위', premortem: '980 깨지면', risk_codes: codes, risk_evidence: '위 저항 1030원 · 3% (근거 D2)', summary: '근거 있는 기각' });
const meet = async (ace, c = {}, o = { cf: WEAKCF }) => {
  mem.clear(); AMm._amReset(); R.rsMemoReset();
  const P = [mpick('KRW-AAA', '에이', 1000, o)];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [...ace] }, P), w = mio();
  const r = await A.runResearch(llm, mctx(P, c), w);
  return { r, w, llm, aceReq: llm.reqs.filter(q => q.who === 'ACE') };
};

test('회의: 끔 = 예전 그대로 (지시문·양식·결정·기록) · 실전이면 저항 약함 관망 → ×0.5 매수 꼬리표 · 강함 → 조건 칸 · 🤏 small_buy → ×0.3', async () => {
  const off = await meet([REJ(['resistance'])], { aceMore: 'off', aceVeto: 'off', aceAggr: 'off' /* 🔥 v228.x 공격 원칙 끔 = 예전 지시문 */ });
  assert.equal(off.r.decision, 'HOLD'); assert.equal(off.r.am, undefined); assert.equal(off.r.amW, undefined);
  assert.ok(!off.aceReq[0].system.includes('작게 사기')); assert.deepEqual(off.aceReq[0].schema.properties.verdict.enum, ['approve', 'modify', 'reject']);
  assert.equal(mem.get('pt.aceMoreBook'), undefined); assert.equal(mem.get('pt.aceMoreSt'), undefined);
  const on = await meet([REJ(['resistance'])], { aceVeto: 'off' });
  assert.ok(on.aceReq[0].system.includes(AMm.AM_SMALL_RULE)); assert.deepEqual(on.aceReq[0].schema.properties.verdict.enum, ['approve', 'modify', 'small_buy', 'reject']);
  assert.equal(on.r.decision, 'BUY', JSON.stringify(on.r.ace)); assert.equal(on.r.am, '1'); assert.equal(on.r.amK, 0.5); assert.deepEqual(on.r.ai, { am: '1' }); assert.equal(on.r.ace.noCal, true); assert.equal(on.r.ace.confidence, 65);
  assert.ok(A.passes(on.r, { cfg: mctx([]).cfg, needConf: 65 }));
  assert.ok(on.w.said.some(([w, t]) => w === 'ACE' && /👔 승우: 에이 저항 약함.*작게 사요 \(×0\.5\)/.test(t)));
  const hard = await meet([REJ(['resistance'])], { aceVeto: 'off' }, { cf: { ...WEAKCF, ru: [[990, 2], [1003, 3]] } });
  assert.equal(hard.r.decision, 'HOLD'); assert.equal(hard.r.amW?.brk, 1004); assert.equal(hard.r.wait, null, '대기 작전과 안 겹침'); assert.equal(hard.r.am, undefined);
  const sb = await meet([{ ...REJ([]), verdict: 'small_buy', confidence: 50, size: 0, risk_evidence: '' }]);
  assert.equal(sb.r.decision, 'BUY', JSON.stringify(sb.r.ace)); assert.equal(sb.r.am, '5'); assert.equal(sb.r.amK, 0.3); assert.equal(sb.r.ace.av, undefined, '거절권만 ×0.5 와 안 겹침');
  const old = await meet([{ ...REJ(['resistance']), verdict: 'approve', confidence: 80 }]);
  assert.equal(old.r.decision, 'BUY'); assert.equal(old.r.am, undefined, '보통 승인은 꼬리표 없음 · 크기 그대로');
});

test('⚙ aceMore 네 곳 · 한 번 옮기기 · 💾 · SW · README · 고정 파일 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.aceMore, 'live');
  const f = U.FIELDS.aceMore; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="aceMore"><option value="live">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  assert.match(read('app/index.html'), /<div id="amcard"><\/div>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.aceMore\.value = \['shadow', 'off'\]\.includes\(c\.aceMore\)/); assert.match(m, /c\.aceMore = \['shadow', 'off'\]\.includes\(f\.elements\.aceMore\.value\)/);
  assert.match(m, /amHtml\(amNow\(\)\)/); assert.match(m, /\$\('#amcard'\)/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry', maxOpen: 30 })); assert.equal(S.amMigrate(store), true);
  assert.equal(JSON.parse(ls.get('pt.settings')).aceMore, 'live'); assert.equal(S.amMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ aceMore: 'off' })); S.amMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).aceMore, 'off', '직접 고른 값 그대로');
  assert.ok(B.LEVER_KEYS.includes('aceMoreSt') && B.LEVER_KEYS.includes('aceMoreBook'));
  assert.match(read('app/sw.js'), /'js\/acemore\.js'/);
  const Rd = read('app/README.md'); assert.ok(Rd.indexOf('\n## v228.112 👔 승우 매수 늘리기 6가지') > 0 && Rd.indexOf('\n## v228.112 👔 승우 매수 늘리기 6가지') <= Rd.indexOf('\n## v228.111'), '승우 절이 위쪽 (v228.113 🎯 유진 절 바로 아래)');
  assert.ok(!/claude-|budget_tokens/.test(read('app/js/acemore.js')));
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/acemore|aceMore|amK\b/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/acemore\.js'\)\.then\(m => m\.amInstall\(Engine\)\)/);
  assert.match(read('app/js/srvhost.js'), /am: \(\(\) => \{ try \{ return amSlim\(/);
  assert.match(read('app/js/viewer.js'), /st\.am = amIn\(M\.am\)/);
  const Ag = read('app/js/agents.js'); assert.match(Ag, /ACE_HK_SCHEMA\(acOn, amP\)/); assert.match(Ag, /schema: hk \? ACE_HK_SCHEMA\(\) :/, '대기 작전 결재 양식은 그대로');
  assert.match(read('app/js/morebuy.js'), /!t\.ai\?\.am/, '🛒 실전 셈에서 뺌'); assert.match(read('app/js/holdbook.js'), /!r\.lv && !B\.am/, '🧱 되돌림 셈에서 뺌');
});

test('➕ 6 2등도 작게: 1등 통과 뒤 2등 한 번 더 심사 → 통과면 ×0.5 추가 (꼬리표 6) · 연습이면 기록만 · 끔이면 심사도 안 함', async () => {
  const run = async (c = {}) => {
    mem.clear(); AMm._amReset(); R.rsMemoReset();
    const P = [mpick('KRW-AAA', '에이', 1000, { cf: WEAKCF }), mpick('KRW-BBB', '비', 1000, { cf: WEAKCF })];
    const APP = { ...REJ([]), verdict: 'approve', confidence: 80, size: 1, reason: '돌파 1.1% (근거 T1)' };
    const llm = fakeLLM({ INSP: [{ ...DAIN }, { ...DAIN }], AGGR: [HV('approve'), HV('approve')], CONS: [HV('approve'), HV('approve')], NEUT: [HV('approve'), HV('approve')], ACE: [{ ...APP }, { ...APP }] }, P), w = mio();
    const r = await A.runResearch(llm, { ...mctx(P, c), extraOk: () => true, extraWhy: () => '', strongOn: false }, w);
    return { r, w, n: llm.calls.filter(x => x === 'ACE').length };
  };
  const on = await run();
  assert.equal(on.r.decision, 'BUY'); assert.equal(on.n, 2, '2등 승우 결재 한 번 더');
  assert.equal(on.r.extras.length, 1, JSON.stringify(on.r.extras.map(x => x.market))); assert.deepEqual([on.r.extras[0].market, on.r.extras[0].am, on.r.extras[0].amK, on.r.extras[0].ai.am, on.r.extras[0].extra], ['KRW-BBB', '6', 0.5, '6', true]);
  assert.ok(on.w.said.some(([, t]) => /2등 비도 통과 → 같이 작게 사요/.test(t)));
  const sh = await run({ aceMore: 'shadow' }); assert.equal(sh.r.extras.length, 0); assert.equal(sh.n, 1, '🔧 검토: 연습이면 새 심사(AI 비용·회의 결과) 안 함'); assert.equal(AMm.amRows().filter(x => x.g === '6').length, 0, '이미 심사한 2등이 없으면 기록할 것도 없음');
  const off = await run({ aceMore: 'off' }); assert.equal(off.n, 1, '끔: 예전처럼 2등 심사 안 함'); assert.equal(off.r.extras.length, 0);
});

test('⏳ 4 엔진 지켜보기: 닿으면 같은 검사로 ×0.5 (손절·목표 같은 % · 꼬리표 4) · 추격 한도·보유면 안 삼 · 다시 켜면 기록만', async () => {
  reset();
  const t0 = Date.parse('2026-12-20T03:00:00Z'), kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const raw = (closeK) => [...Array.from({ length: 20 }, (_, i) => ({ candle_date_time_kst: kst(t0 - (20 - i) * MIN), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000, candle_acc_trade_volume: 10 })),
    { candle_date_time_kst: kst(t0), opening_price: 1000, high_price: 1006, low_price: 999, trade_price: closeK, candle_acc_trade_volume: 20 }];
  class E { async propose(res) { (this.got ||= []).push(res); return 'buy'; } async buyStep() { return 'zen'; } tick() { return Promise.resolve(); } stop() {} v175Tick() {} s2SizeX() { return null; } }
  AMm.amInstall(E);
  const mk = () => { const e = new E(); e.cfg = cfg(); e.ui = { say() {}, busy() {} }; e.st = { positions: [], waits: [] }; e.timer = 1; e.needConf = () => 65; e.block = () => ''; e.ph = () => ({}); return e; };
  const w = { lvl: 1003, brk: 1004, sup: 990, lo: 987.03, stop: 980, px0: 1000, sp: 2, tp: 3, until: t0 + 15 * MIN, live: true };
  const r0 = { market: 'KRW-W', name: '더블유', decision: 'HOLD', amW: w, pick: { market: 'KRW-W', ticker: { price: 1000 } }, plan: { stop_price: 980, target_price: 1030 }, ace: { decision: 'HOLD', confidence: 40, risk_codes: ['resistance'] }, guard: { approve: false, size_multiplier: 1 } };
  let e = mk(); e.api = { candles: async () => raw(1004) }; e.amAdd(r0, t0);
  await e.amTickE(t0 + 61e3);
  assert.equal(e.got?.length, 1); const g = e.got[0];
  assert.deepEqual([g.decision, g.am, g.amK, g.ai.am, g.ace.decision, g.ace.confidence, g.ace.noCal, g.guard.approve], ['BUY', '4', 0.5, '4', 'BUY', 65, true, true]);
  assert.equal(g.pick.ticker.price, 1004); assert.equal(+g.plan.stop_price.toFixed(2), 983.92, '손절 같은 %'); assert.deepEqual(g.ace.risk_codes, []);
  assert.equal(e.amOn.length, 0, '끝');
  // 추격 한도: 저항+1틱 1004 의 +0.5% 넘게 마감 → 안 삼
  e = mk(); e.api = { candles: async () => raw(1010) }; e.amAdd(r0, t0); await e.amTickE(t0 + 61e3); assert.equal(e.got, undefined);
  // 보유 중 → 안 삼
  e = mk(); e.st.positions = [{ market: 'KRW-W' }]; e.api = { candles: async () => raw(1004) }; e.amAdd(r0, t0); await e.amTickE(t0 + 61e3); assert.equal(e.got, undefined);
  // 다시 켬: 🟢 v228.x 조건 닿으면 그냥 삼(⚙ waitGo 기본 켬) → 실전이던 조건은 줄인 회의 결과(r)로 실전 이어 봄 (예전: 늘 기록만)
  reset(); e = mk(); e.api = { candles: async () => raw(1004) }; e.amAdd(r0, t0);
  let e2 = mk(); e2.api = e.api; await e2.amTickE(t0 + 61e3); assert.equal(e2.got?.length, 1, '다시 켜도 실전이면 삼'); assert.equal(e2.got[0].am, '4');
  // ⚙ waitGo 끔 = 예전 그대로: 다시 켜면 기록만 (주문 없음) · 연습 줄
  reset(); e = mk(); e.cfg = cfg({ waitGo: false }); e.api = { candles: async () => raw(1004) }; e.amAdd(r0, t0);
  e2 = mk(); e2.cfg = cfg({ waitGo: false }); e2.api = e.api; await e2.amTickE(t0 + 61e3); assert.equal(e2.got, undefined, '다시 켜면 주문 안 함'); assert.equal(AMm.amRows().filter(r => r.g === '4').length, 1);
  // 서버 보기(폰)는 안 지켜봄
  assert.equal(read('app/js/acemore.js').includes('if (this.amBusy || srvView()) return;'), true);
});

test('🔧 검토 고침: SMALL_BUY 대소문자 · 꼬리표 매수는 대기 작전으로 안 바뀜(noWait) · 닿은 뒤 1분 넘게 바쁘면 취소 · 연습 조건은 대기 작전을 안 막음', async () => {
  reset();
  assert.deepEqual(AMm.amParse({ verdict: 'SMALL_BUY' }), { verdict: 'approve', amS: 1 });
  assert.deepEqual(AMm.amParse({ decision: 'small buy' }), { decision: 'BUY', amS: 1 });
  assert.deepEqual(AMm.amParse({ verdict: 'smallish' }), { verdict: 'smallish' });
  class E { async propose() { return 'busy'; } async lateCheck(res, now, o) { return o || {}; } async buyStep() { return 'zen'; } tick() { return Promise.resolve(); } stop() {} v175Tick() {} s2SizeX() { return null; } }
  AMm.amInstall(E);
  const e = new E();
  assert.equal((await e.lateCheck({ am: '2' }, 1)).noWait, true, '꼬리표 매수: 대기 작전 안 씀');
  assert.equal((await e.lateCheck({ am: '2' }, 1, { x: 1 })).x, 1);
  assert.equal((await e.lateCheck({}, 1)).noWait, undefined, '보통 매수: 그대로');
  // 닿았지만 바쁨 → 1분 안 다시 · 넘으면 취소 (낡은 값으로 안 삼)
  const t0 = Date.parse('2026-12-20T03:00:00Z'), kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const raw = [...Array.from({ length: 20 }, (_, i) => ({ candle_date_time_kst: kst(t0 - (20 - i) * MIN), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000, candle_acc_trade_volume: 10 })), { candle_date_time_kst: kst(t0), opening_price: 1000, high_price: 1006, low_price: 999, trade_price: 1004, candle_acc_trade_volume: 20 }];
  const m = new E(); m.cfg = cfg(); m.ui = { say() {}, busy() {} }; m.st = { positions: [], waits: [] }; m.timer = 1; m.needConf = () => 65; m.block = () => ''; m.ph = () => ({}); m.api = { candles: async () => raw }; m.busy = true;
  const w = { lvl: 1003, brk: 1004, sup: 990, lo: 987.03, stop: 980, px0: 1000, sp: 2, tp: 3, until: t0 + 15 * MIN, live: true };
  m.amAdd({ market: 'KRW-W', name: '더블유', decision: 'HOLD', amW: w, pick: { market: 'KRW-W', ticker: { price: 1000 } }, plan: { stop_price: 980, target_price: 1030 }, ace: { decision: 'HOLD' }, guard: {} }, t0);
  await m.amTickE(t0 + 61e3); assert.equal(m.amOn.length, 1); assert.ok(m.amOn[0].trig);
  await m.amTickE(t0 + 61e3 + 30e3); assert.equal(m.amOn.length, 1, '1분 안: 그대로');
  // 🟢 v228.x 조건 닿으면 그냥 삼(⚙ waitGo 기본 켬): 다른 회의·다른 코인 주문으로 바쁜 것은 조건 시간 안에서 계속 다시 (지금 값으로) · 같은 코인 주문이 도는 중이면 예전처럼 1분
  await m.amTickE(t0 + 61e3 + 75e3); assert.equal(m.amOn.length, 1, '다른 일로 바쁨: 1분 넘어도 조건 시간 안이면 다시');
  m.busy = false; m.st.pending = { market: 'KRW-W' }; await m.amTickE(t0 + 61e3 + 90e3); assert.equal(m.amOn.length, 1); assert.equal(m.amOn[0].trigM, 1);
  await m.amTickE(t0 + 61e3 + 160e3); assert.equal(m.amOn.length, 0, '같은 코인 주문이 1분 넘게 돎: 취소');
  // ⚙ 끔 = 예전 그대로: 무엇이든 바쁘면 1분 넘으면 취소
  const m2 = new E(); m2.cfg = cfg({ waitGo: false }); m2.ui = { say() {}, busy() {} }; m2.st = { positions: [], waits: [] }; m2.timer = 1; m2.needConf = () => 65; m2.block = () => ''; m2.ph = () => ({}); m2.api = { candles: async () => raw }; m2.busy = true;
  m2.amAdd({ market: 'KRW-W', name: '더블유', decision: 'HOLD', amW: w, pick: { market: 'KRW-W', ticker: { price: 1000 } }, plan: { stop_price: 980, target_price: 1030 }, ace: { decision: 'HOLD' }, guard: {} }, t0);
  await m2.amTickE(t0 + 61e3); assert.ok(m2.amOn[0].trig); await m2.amTickE(t0 + 61e3 + 75e3); assert.equal(m2.amOn.length, 0, '예전: 1분 넘음 취소');
  // 소스: 연습 조건(w.live 아님)은 대기 작전·조건부를 막지 않음 · 🤏 못 붙인 작게 사기는 관망 · 2등은 1등과 다른 코인만
  const ag = read('app/js/agents.js');
  assert.ok(ag.includes('const amW = amX?.w?.live ? amX.w : null;') && ag.includes("!bh && !amW && a.decision === 'HOLD'"));
  assert.ok(ag.includes("if (a.amS && !a.am && a.decision === 'BUY') { a.decision = 'HOLD';"));
  assert.ok(ag.includes('r.market !== win.market'));
});
