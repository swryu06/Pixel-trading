// 🎯 v228.124 유진 완전체 학습 (대표님: "복기를 하며 손절을 할 때마다 학습 후 완전체가 되었으면 해" · 4번 = 셋 다)
//  ① 📚 과거 공부 (14일 1분봉 · 이어 받기 · 속도 · 같은 숫자) ② 🧠 조금씩 반영 (증거만큼 · 바닥 · 실전 확인 · 닫힐 때마다) ③ 🤖 손절마다 하이쿠 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const Y = await import('../../app/js/yjlearn.js');
const G = await import('../../app/js/yjgrow.js');
const BK = await import('../../app/js/yjback.js');
const { deskCols } = await import('../../app/js/desktech.js');
const { FAM } = await import('../../app/js/techlanes.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T00:00:00Z');
const { YG } = G, { YB } = BK;
const reset = () => { mem.clear(); Y.ylReset(); BK.ybReset(); };

function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// 빗썸 1분봉 원본 모양 (최신 먼저) · 값 3000 근처 무작위 걸음 (가끔 급등·급락)
function rawBars(n, seed = 3, end = T0, p0 = 3000) {
  const r = rng(seed), out = []; let p = p0;
  for (let i = 0; i < n; i++) {
    const t = end - (n - i) * 60e3, sh = r() < 0.03 ? (r() - 0.4) * 0.02 : 0, o = p; p = Math.max(100, p * (1 + (r() - 0.5) * 0.004 + sh));
    const h = Math.max(o, p) * (1 + r() * 0.002), l = Math.min(o, p) * (1 - r() * 0.002), v = 1e6 * (0.5 + r() * (r() < 0.05 ? 8 : 1));
    out.push({ candle_date_time_kst: kst(t), opening_price: o, high_price: h, low_price: l, trade_price: p, candle_acc_trade_volume: v / p, candle_acc_trade_price: v });
  }
  return out.reverse();
}
const norm = raw => raw.map(k => ({ t: k.candle_date_time_kst, open: k.opening_price, high: k.high_price, low: k.low_price, close: k.trade_price, volume: k.candle_acc_trade_volume, value: k.candle_acc_trade_price }));
const planOf = () => ({ tg: FAM.dip.tg, sl: 0.5, mm: 20 });

test('📚 과거 공부: 다시 돌린 산 순간 숫자 = 실전 yjlSnap 과 같음 (봉으로 아는 것만 · 시장 폭·호가 차는 비움)', () => {
  reset();
  const bars = norm(rawBars(900, 11)), now = T0 + 60e3;
  const xs = BK.ybReplay(bars, { m: 'KRW-AAA', planOf, vOf: () => 'B', cost: { fee: 0.04, slip: 0.05 }, xs: 0, btcAt: () => -0.12, now });
  assert.ok(xs.length >= 5, `신호가 나와야 함: ${xs.length}`);
  const Sx = deskCols(bars, 1, now);
  for (const n of xs.slice(0, 12)) {
    const j = [...Sx.t].indexOf(n.a / 60e3 - 1); assert.ok(j > 0);
    const pre = { ...Sx, n: j + 1, t: Sx.t.subarray(0, j + 1), o: Sx.o.subarray(0, j + 1), h: Sx.h.subarray(0, j + 1), l: Sx.l.subarray(0, j + 1), c: Sx.c.subarray(0, j + 1), v: Sx.v.subarray(0, j + 1) };
    const eng = { prices: {}, dkBars: { 'KRW-AAA': { 1: { S: pre } } }, deskBtc5: () => -0.12 };
    const live = Y.yjlSnap(eng, 'KRW-AAA', `tk:${n.i}`, { px: Sx.c[j], stopPct: n.f.sl, targetPct: n.f.tg }, null, n.a);
    assert.deepEqual(n.f, live, `${n.i} @${j}`);
    assert.equal(n.f.br, undefined); assert.equal(n.f.sp, undefined);
    assert.ok(Number.isFinite(n.d) && ['stop', 'target', 'time', 'split', 'B'].includes(n.w));
  }
  // 작게 저장 → 되돌림 (길 tk · 묶음 tk:<fam> · 무게 표시 bf)
  const p = BK.ybPack({ ...xs[0], w: 'stop' }), u = BK.ybUnpack(p);
  assert.equal(u.bf, 1); assert.equal(u.L, 'tk'); assert.match(u.G, /^tk:/); assert.deepEqual(u.f, xs[0].f); assert.equal(u.w, 'stop');
  assert.ok(JSON.stringify(p).length < 160, '노트 하나 작게');
  // 상한: 오래된 것부터 버림 · 같은 노트 두 번 안 넣음
  assert.equal(BK.ybAdd(xs, 5), Math.min(xs.length, xs.length)); assert.equal(BK.ybNotes().length, 5);
  assert.equal(BK.ybNotes()[0].a, [...xs].sort((a, b) => a.a - b.a).at(-5).a);
  assert.equal(BK.ybAdd(xs.slice(-2), 5), 0, '이미 있는 노트');
  const th = BK.ybThin(xs, 3); assert.equal(th.length, 3); assert.ok(th[0].a < th[2].a, '날짜 고르게 솎음'); assert.equal(BK.ybQuota('full', 41, 8000), 196); assert.equal(BK.ybQuota('inc', 41, 8000), 14);
  assert.ok(BK.YB_SKIP.some(s => /데스크/.test(s)) && BK.YB_SKIP.length === 4, '데스크·호가·체결·업비트는 뺌');
});

function fakeApi(series, log, clock) {
  return { async candles(m, unit, count, to) {
    log.push({ m, unit, count, to, at: clock.t });
    const a = series[m] || []; const xs = to ? a.filter(k => k.candle_date_time_kst < to) : a;
    return xs.slice(0, count);
  } };
}
test('📚 이어 받기 · 속도 (≤2번/초) · 엔진 바쁘면 쉼 · 다시 켜면 이어서 · 하루 요청 상한', async () => {
  reset();
  const series = { 'KRW-BTC': rawBars(450, 1), 'KRW-AAA': rawBars(450, 2), 'KRW-BBB': rawBars(450, 3) };
  const log = [], clock = { t: T0 }, sleeps = [];
  const sleep = async ms => { sleeps.push(ms); clock.t += ms; };
  const mkEng = () => ({ cfg: {}, polls: [{ acc: { 'KRW-AAA': 9e9, 'KRW-BBB': 5e9, 'KRW-USDT': 1e12 }, px: { 'KRW-AAA': 3000, 'KRW-BBB': 3000, 'KRW-USDT': 1400 } }], api: fakeApi(series, log, clock), log: () => {} });
  assert.deepEqual(BK.ybUniverse(mkEng()), ['KRW-BTC', 'KRW-AAA', 'KRW-BBB'], 'BTC 먼저 · 스테이블 뺌');
  assert.equal(BK.ybPages('full'), 102); assert.equal(BK.ybPages('inc'), 8);
  // 엔진이 바쁘면 요청 안 함 · 4번째 요청 뒤 멈춤 (화면 닫힘 등)
  const e1 = mkEng(); e1.busy = true; let k = 0;
  const p1 = BK.ybRun(e1, { sleep: async ms => { await sleep(ms); if (ms === YB.busyMs) e1.busy = false; }, now: () => clock.t, act: () => log.length < 4 || (k++, false) });
  const r1 = await p1;
  assert.equal(sleeps[0], YB.busyMs, '바쁘면 먼저 쉼'); assert.equal(r1.done, false); assert.equal(log.length, 4);
  assert.equal(log[0].to, '', '첫 장은 최신'); assert.equal(log[1].to, series['KRW-BTC'][199].candle_date_time_kst, '다음 장은 받은 것 중 가장 오래된 봉 앞');
  for (let i = 1; i < log.length; i++) assert.ok(log[i].at - log[i - 1].at >= YB.gapMs, '0.6초 간격 (≤ 2번/초)');
  const st1 = BK.ybLoad(); assert.equal(st1.ph, 'run'); assert.equal(st1.list[st1.i], 'KRW-AAA'); assert.ok(st1.pg >= 1, '커서 저장');
  // 다시 켬 (새 엔진): 받던 코인은 처음부터 · 끝까지
  log.length = 0;
  const r2 = await BK.ybRun(mkEng(), { sleep, now: () => clock.t });
  assert.equal(r2.done, true); assert.equal(log[0].m, 'KRW-AAA'); assert.equal(log[0].to, '', '받던 코인은 처음부터');
  assert.equal(log.filter(x => x.m === 'KRW-BTC').length, 0, '끝난 코인은 다시 안 받음');
  const st2 = BK.ybLoad(); assert.ok(st2.fullAt > 0); assert.equal(st2.ph, 'done');
  const sm = BK.ybSum(clock.t); assert.equal(sm[3], 100); assert.equal(sm[1], new Set(BK.ybNotes().map(n => n.m)).size); assert.equal(sm[2], BK.ybNotes().length);
  assert.equal(BK.ybDue(st2, clock.t), '', '오늘은 끝'); assert.equal(BK.ybDue(st2, clock.t + 864e5), 'inc', '내일은 지난 하루치');
  // 하루 요청 상한
  reset(); BK.ybSave({ ...BK.ybLoad(), req: { d: Y.kstDay(clock.t), n: YB.dayReq } }); log.length = 0;
  const r3 = await BK.ybRun(mkEng(), { sleep, now: () => clock.t }); assert.equal(r3.req, 0); assert.match(BK.ybLoad().err, /5000번 다 씀/);
  // 틱: ⚙ off · 서버 보기(폰)면 아무것도 안 함
  reset(); const e4 = mkEng(); e4.cfg = { yjLearn: 'off' }; assert.equal(BK.ybTick(e4, clock.t), null);
  S.storeIssue.leaseHold = 'srv'; try { assert.equal(BK.ybTick(mkEng(), clock.t), null); } finally { S.storeIssue.leaseHold = ''; }
});

// ── 노트 만들기
const note = (i, { d, f, bf = 0, G = 'tk:brk', m = null, a = null }) => ({ id: bf ? `b${i}` : i, m: m || `C${i % 7}`, a: a ?? T0 + i * 3 * 3600e3, c: T0, L: 'tk', G, i: 'box', d, w: d < 0 ? 'stop' : 'target', f, ok: 1, ...(bf ? { bf: 1 } : {}) });
function setOf({ nW, nO, dW = -0.6, dO = 0.3, bf = 0, seed = 5, off = 0, fW = { hi15: 0.1 }, fO = { hi15: 1.2 } }) {
  const r = rng(seed), out = [];
  for (let i = 0; i < nW; i++) out.push(note(off + i, { d: dW + (r() - 0.5) * 0.3, f: fW, bf }));
  for (let i = 0; i < nO; i++) out.push(note(off + nW + i, { d: dO + (r() - 0.5) * 0.4, f: fO, bf }));
  return out;
}
test('🧠 조금씩 반영: 약함 ×1 → ×0.85 → ×0.7 · 과거 공부만으론 ×0.85 까지 (실전 4건 같은 쪽) · 바닥 ×0.5 · 증명된 규칙은 예전 길', () => {
  reset();
  const lvl = (e, p) => G.ygLevel(e, p);
  assert.equal(lvl({ nW: 4, t: -3, eff: -0.3, share: 0.2, ag: 9, h: [-1, -1] }), 1, '4건은 약함');
  assert.equal(lvl({ nW: 6, t: -1.1, eff: -0.3, share: 0.2, ag: 0, h: [-1, 1] }), 0.85);
  assert.equal(lvl({ nW: 14, t: -1.8, eff: -0.3, share: 0.2, ag: 3, h: [-1, -1] }), 0.85, '실전 같은 쪽 3건 → ×0.85 에서 멈춤');
  assert.equal(lvl({ nW: 14, t: -1.8, eff: -0.3, share: 0.2, ag: 4, h: [-1, -1] }), 0.7);
  assert.equal(lvl({ nW: 14, t: -1.8, eff: -0.3, share: 0.2, ag: 4, h: [-1, 0.1] }), 0.85, '두 절반 갈리면 ×0.85');
  assert.equal(lvl({ nW: 30, t: -0.5, eff: -0.1, share: 0.2, ag: 9, h: [-1, -1] }), 1, 't 약함');
  assert.equal(lvl({ nW: 30, t: -2, eff: -0.3, share: 0.7, ag: 9, h: [-1, -1] }), 1, '절반 넘게 걸리는 규칙은 안 씀');
  assert.equal(lvl({}, true), 0.5, '🧮 심판 증명 = ×0.5');
  // 과거 공부(무게 0.5)만: ×0.85 까지
  const bf = setOf({ nW: 30, nO: 60, bf: 1 }), gs = G.ygLoad(), st = { rules: {} };
  G.ygGrade(gs, st, [], bf, T0 + 999 * 3600e3);
  assert.equal(gs.g['tk:brk:hi02'].k, 0.85); assert.equal(gs.g['tk:brk:hi02'].nl, 0);
  const e = G.ygEval(bf.filter(n => n.G === 'tk:brk'), Y.YL_RULE_BY.hi02.f); assert.ok(e.eff < 0 && Math.abs(e.eff) < Math.abs(e.mW - e.mO), '사전 강도 20 으로 줄인 차이');
  // 실전 같은 쪽 5건 더 → ×0.7
  const live = setOf({ nW: 5, nO: 12, seed: 9, off: 500 }); const ev = G.ygGrade(gs, st, live, bf, T0 + 1000 * 3600e3);
  assert.equal(gs.g['tk:brk:hi02'].k, 0.7); assert.ok(ev.some(x => x.id === 'tk:brk:hi02' && x.from === 0.85 && x.to === 0.7));
  // 이긴 거래가 쌓이면 풀림
  const wins = Array.from({ length: 40 }, (_, i) => note(900 + i, { d: 0.6, f: { hi15: 0.1 } }));
  G.ygGrade(gs, st, [...live, ...wins], bf, T0 + 1001 * 3600e3); assert.equal(gs.g['tk:brk:hi02'].k, 1, '이긴 거래도 공부 → 규칙 풀림');
  // 살 때 배수: 같은 규칙이 길·묶음 둘 다면 하나만 · 곱 바닥 ×0.5 · 증명된 것은 ylAct 몫 · 쉼은 안 씀
  const g2 = { g: { 'tk:hi02': { id: 'tk:hi02', key: 'tk', rid: 'hi02', k: 0.85 }, 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', k: 0.7 }, 'tk:brk:rsi70': { id: 'tk:brk:rsi70', key: 'tk:brk', rid: 'rsi70', k: 0.7 }, 'tk:brk:vol4': { id: 'tk:brk:vol4', key: 'tk:brk', rid: 'vol4', k: 0.7, ph: 'rest' } }, c: [] };
  assert.deepEqual(G.ygK(g2, 'tk', 'tk:brk', { hi15: 0.1 }), { k: 0.7, ids: ['tk:brk:hi02'] });
  assert.equal(G.ygK(g2, 'tk', 'tk:brk', { hi15: 0.1, rsi: 80, vr: 9 }).k, 0.5, '0.7 × 0.7 = 0.49 → 바닥 0.5');
  assert.equal(G.ygK(g2, 'tk', 'tk:brk', { hi15: 0.1 }, { rules: { 'tk:brk:hi02': { ph: 'live' } } }).k, 0.85, '증명된 규칙은 예전 길(반만)이 셈');
  assert.equal(G.ygK(g2, 'desk', 'desk:A', { hi15: 0.1 }).k, 1, '다른 길');
  // 상한 12
  const many = { g: {}, c: [] }, lots = [];
  const RID = Y.YL_RULES.map(r => r.id).slice(0, 11);
  for (const key of ['tk:dip', 'tk:trend']) for (let i = 0; i < 30; i++) { const f = { hi15: 0.1, p20: 0.9, rsi: 75, r5: 2, vw: 2, vr: 5, btc: -0.5, br: 20, stT: 2, spT: 3, h: 3 }; lots.push({ ...note(i + (key === 'tk:dip' ? 0 : 100), { d: -0.7 - (i % 5) * 0.05, f, bf: 0 }), G: key }); }
  for (const key of ['tk:dip', 'tk:trend']) for (let i = 0; i < 60; i++) lots.push({ ...note(300 + i + (key === 'tk:dip' ? 0 : 100), { d: 0.3 + (i % 7) * 0.05, f: { hi15: 2, p20: 0.3, rsi: 50, r5: 0, vw: 0, vr: 1, btc: 0.1, br: 60, stT: 9, spT: 1, h: 13 } }), G: key });
  G.ygGrade(many, { rules: {} }, lots, [], T0 + 2000 * 3600e3);
  const act = Object.values(many.g).filter(g => g.k < 1); assert.ok(act.length <= YG.maxAct, `실전 배수 ${act.length} ≤ 12`); assert.ok(Object.values(many.g).some(g => g.cap), '넘친 것은 상한 표시'); assert.ok(RID.length);
});

function fakeEng(cfg = {}) {
  const calls = [];
  const cols = () => { const c = [], h = [], l = [], v = []; let p = 3000 / Math.pow(1.002, 40); for (let i = 0; i < 40; i++) { p *= 1.002; c.push(p); h.push(p * 1.001); l.push(p * 0.999); v.push(i === 39 ? 9000 : 1000); } return { c, h, l, v, n: 40 }; };
  let k = 0;
  const eng = {
    cfg: { mode: 'dry', feePct: 0.04, slippagePct: 0.05, ...cfg }, st: { positions: [], day: {} }, prices: { 'KRW-AAA': 3000, 'KRW-BTC': 1e8 }, ui: { say: (a, t) => calls.push(['say', a, t]) }, log: t => calls.push(['log', t]),
    dkBars: { 'KRW-AAA': { 1: { S: cols() } } },
    async codeBuy(o) { calls.push(['buy', o]); const pos = { id: `p${++k}`, market: o.m, via: o.via, entry: o.px, target: o.px * (1 + o.targetPct / 100), openedAt: Date.now(), tk: o.via.startsWith('tk:') ? { mm: 20, tr: 0.35 } : undefined }; this.st.positions.push(pos); return { pos }; },
    async close(pos, pct = -0.6) { this.st.positions = this.st.positions.filter(p => p !== pos); this.addCum({ pid: pos.id, via: pos.via, market: pos.market, name: 'AAA', pct, pnl: pct * 500, why: pct < 0 ? 'stop' : 'target', entry: pos.entry, exit: pos.entry * (1 + pct / 100), maxPct: 0.05, holdMin: 3, stopPct0: 0.5, targetPct0: 0.8, opened: new Date(pos.openedAt).toISOString() }); },
    addCum(t) { calls.push(['cum', t]); },
    async tick() {}, deskTry() { return null; },
  };
  return { eng, calls };
}
test('🧠 닫힐 때마다 바로 다시 셈 → 다음 매수 크기 · 🧭 복기 대본 "📚 배운 것" · 콘솔 한 줄 · 카드·서버→폰', async () => {
  reset();
  BK.ybAdd(setOf({ nW: 30, nO: 60, bf: 1 }).map(n => ({ ...n, i: 'box', m: n.m })));
  assert.ok(BK.ybNotes().length >= 80);
  const { eng, calls } = fakeEng(); Y.yjlInstall(eng);
  const r = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 });
  assert.equal(calls.find(c => c[0] === 'buy')[1].sizeK, 0.5, '아직 셈 전 (닫힌 거래 없음)');
  await eng.close(r.pos, -0.6);
  const gs = G.ygLoad(); assert.equal(gs.g['tk:brk:hi02']?.k, 0.85, '닫히자마자 다시 셈 (10분 안 기다림)'); assert.equal(gs.last.id, r.pos.id);
  assert.ok(calls.some(c => c[0] === 'log' && /🧠 유진 배움/.test(c[1])), '손절 뒤 콘솔 한 줄');
  const rv = Y.ylLoad().rv; assert.ok(rv.lines.some(l => /→ 다음엔 15분 고점 0\.2% 안이면 ×0\.85로 살게요 \(방금 ×1→×0\.85 · 근거 \d+건/.test(l.t)), JSON.stringify(rv.lines)); // 🧭 v228.128 📚 배운 것 줄 → 다음엔 이렇게
  const r2 = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 });
  const o2 = calls.filter(c => c[0] === 'buy').at(-1)[1]; assert.equal(o2.sizeK, 0.425, '×0.85'); assert.deepEqual(r2.pos.yl.gk, ['tk:brk:hi02']); assert.deepEqual(r2.pos.yl.ap, ['gk']);
  await eng.close(r2.pos, 0.8); assert.deepEqual(Y.ylLog().at(-1).gk, ['tk:brk:hi02'], '노트에 배수 규칙 (되돌리기 채점용)');
  // 기록만 모드: 셈은 하지만 크기는 그대로
  { const { eng: e2, calls: c2 } = fakeEng({ yjLearn: 'shadow' }); Y.yjlInstall(e2); await e2.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 }); assert.equal(c2.find(c => c[0] === 'buy')[1].sizeK, 0.5); }
  // 증명된 반만 + 조금씩 → 바닥 ×0.5
  Y.ylSave({ ...Y.ylLoad(), rules: { 'tk:brk:p85': { id: 'tk:brk:p85', key: 'tk:brk', rid: 'p85', ph: 'live', act: 'half', lv: 1 } } });
  await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 });
  assert.equal(calls.filter(c => c[0] === 'buy').at(-1)[1].sizeK, 0.25, '0.5 × 0.85 → 바닥 0.5');
  // 카드 · 서버 → 폰 (≤ 3KB)
  const v = Y.ylView({ mode: 'dry' }, Date.now(), { trades: [] }); assert.ok(v.gr.r.length >= 1); assert.equal(v.gr.bf[2], BK.ybNotes().length);
  const sl = Y.ylSlim(v); assert.ok(new TextEncoder().encode(JSON.stringify(sl)).length <= Y.YL.emitMax);
  const back = Y.ylIn(JSON.parse(JSON.stringify(sl))); assert.ok(back.gr.r.length >= 1);
  const html = Y.ylCardHtml(back); assert.match(html, /🧠 배우는 중/); assert.match(html, /📚 과거 공부: \d+일 · 코인 \d+ · 노트 [\d,]+ · 진행 \d+%/); assert.match(html, /×0\.85/);
  assert.equal(Y.ylIn({ r: [], gr: 'x' }).gr, null);
});

test('🤖 손절마다 하이쿠 규칙: 엄격 JSON 너그럽게 읽기 · 생각 끄고 한 번 더 · 과거+실전 검증 · 같은 규칙 거름 · 하루 20번·30원 · 손절 하나에 한 번', async () => {
  reset();
  assert.deepEqual(G.ygHkValid({ rule: { key: 'rsi', op: '>', thr: '72.5' }, why: '과열' }), { rule: { key: 'rsi', op: '>=', thr: 72.5 }, why: '과열' });
  assert.deepEqual(G.ygHkValid({ rule: null, why: '' }), { rule: null, why: '' }); assert.equal(G.ygHkValid({ rule: { key: 'none', op: '>=', thr: 0 } }).rule, null);
  assert.equal(G.ygHkValid({ rule: { key: 'price', op: '>=', thr: 1 } }), null, '정해진 숫자 이름만'); assert.equal(G.ygHkValid({ rule: { key: 'rsi', op: '==', thr: 1 } }), null); assert.equal(G.ygHkValid('x'), null);
  assert.ok(G.YJR_SCHEMA.properties.rule.properties.key.enum.includes('hi15')); assert.equal(YG.maxTokens >= 3000, true); assert.equal(YG.who, 'YJR'); assert.equal(YG.capKRW, 30);
  // 과거: vr 7↑ 이면 나쁨 (고정 규칙 vol4 와 겹치지 않게 다른 숫자: atr 큼)
  const bad = { hi15: 1.2, atr: 0.9 }, good = { hi15: 1.2, atr: 0.2 };
  BK.ybAdd(setOf({ nW: 40, nO: 80, bf: 1, fW: bad, fO: good }).map(n => ({ ...n, i: 'box' })));
  Y.ylLogSave([note(1, { d: -0.6, f: bad })].map(n => ({ ...n, nm: 'AAA', w: 'stop' })));
  const n = Y.ylLog()[0], eng = { llm: { ready: true }, cfg: {}, log: () => {}, ui: { say: () => {} } };
  const asks = [];
  const ask = async (e, p, noThink) => { asks.push(noThink); assert.match(p.system, /hi15/); if (!noThink) throw new Error('잘림'); return { rule: { key: 'atr', op: '>=', thr: 0.6 }, why: '폭이 큰 때 손절' }; };
  const r = await G.ygHaiku(eng, n, T0, { ask, cost: () => 0 });
  assert.deepEqual(asks, [false, true], '생각 끄고 한 번 더'); assert.equal(r.ok, true); assert.match(r.txt, /하이쿠 제안 '1분 폭 ≥ 0\.6' → 후보 통과 \(근거 4\d건 · t −/);
  const gs = G.ygLoad(); assert.equal(gs.c.length, 1); assert.equal(gs.c[0].key, 'tk:brk'); assert.ok(gs.g[`tk:brk:${gs.c[0].id}`], '조금씩 반영 줄에 들어감');
  assert.equal((await G.ygHaiku(eng, n, T0, { ask, cost: () => 0 })).skip, '이 손절은 이미 물어봄');
  // 같은 규칙 (고정 hi02 와 같은 거래만 걸림) → 거름 · 약한 규칙 → 탈락 (숫자와 함께)
  const n2 = { ...n, id: 2 }, n3 = { ...n, id: 3 };
  const dup = await G.ygHaiku(eng, n2, T0, { ask: async () => ({ rule: { key: 'atr', op: '>=', thr: 0.61 }, why: '' }), cost: () => 0 }); assert.equal(dup.ok, false); assert.match(dup.txt, /같음/);
  const weak = await G.ygHaiku(eng, n3, T0, { ask: async () => ({ rule: { key: 'h', op: '<=', thr: 23 }, why: '' }), cost: () => 0 }); assert.equal(weak.ok, false); assert.match(weak.txt, /과거 검증 탈락 \(/);
  assert.equal(G.ygLoad().hk.log.length, 3);
  // 예산 · 하루 20번
  assert.match((await G.ygHaiku(eng, { ...n, id: 4 }, T0, { ask, cost: () => 29 })).skip, /30원/);
  const g5 = G.ygLoad(); g5.hk.n = 20; G.ygSave(g5); assert.match((await G.ygHaiku(eng, { ...n, id: 5 }, T0, { ask, cost: () => 0 })).skip, /20번/);
  assert.match((await G.ygHaiku(eng, { ...n, id: 6 }, T0 + 864e5, { ask, cost: () => 0 })).txt, /하이쿠/, '다음 날은 다시');
  // 이긴 거래·키 없음은 안 부름
  assert.equal(await G.ygHaiku(eng, { ...n, id: 7, d: 0.3 }, T0, { ask }), null); assert.equal(await G.ygHaiku({ llm: { ready: false } }, { ...n, id: 8 }, T0, { ask }), null);
  assert.match(read('app/js/names.js'), /YJR: \['🧠 유진 손절 규칙'/);
});

test('☁️ 서버 보기(폰)면 아무것도 안 함 (공부는 엔진 주인만) · 연결 · README', async () => {
  reset();
  S.storeIssue.leaseHold = 'srv';
  try {
    assert.equal(G.ygOnClose({}, note(1, { d: -1, f: { hi15: 0.1 } }), T0), null);
    assert.equal(await G.ygHaiku({ llm: { ready: true } }, note(1, { d: -1, f: {} }), T0, { ask: async () => { throw new Error('부르면 안 됨'); } }), null);
    const r = await BK.ybRun({ cfg: {}, polls: [{ acc: { 'KRW-AAA': 1 }, px: { 'KRW-AAA': 1 } }], api: { candles: async () => { throw new Error('부르면 안 됨'); } } }, { sleep: async () => {}, now: () => T0 });
    assert.equal(r.req, 0); assert.deepEqual(G.ygRecalc(T0), []);
  } finally { S.storeIssue.leaseHold = ''; }
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/yjgrow.js'") && sw.includes("'js/yjback.js'"));
  assert.ok(S.IDB_KEYS.includes('yjbLog') && S.GUARD_LABEL.yjbLog, '과거 노트는 큰 저장소');
  const yl = read('app/js/yjlearn.js'); assert.match(yl, /ybTick\(this, Date\.now\(\), \{ act \}\)/); assert.match(yl, /ygOnClose\(eng, n, now\)/);
  assert.match(read('app/README.md'), /## v228\.\d+ 🎯 유진 완전체 학습 \(과거 공부 · 조금씩 반영 · 손절마다 하이쿠 규칙\)/);
  for (const f of ['app/js/yjgrow.js', 'app/js/yjback.js']) assert.doesNotMatch(read(f), /claude-|haiku-\d|sonnet-\d|opus-\d/i, '모델 이름 없음');
});

test('🔧 검사: 우연 방지 (작은 차이·묶음 적음) · 실전 평균도 같은 쪽 · 센 규칙 2개만 곱함 · 빗썸 통째 장애면 쉼', async () => {
  reset();
  const base = { nW: 14, t: -1.8, eff: -0.3, share: 0.2, ag: 4, h: [-1, -1], kW: 6, lm: -0.4 };
  assert.equal(G.ygLevel(base), 0.7);
  assert.equal(G.ygLevel({ ...base, eff: -0.02 }), 1, '줄인 차이가 너무 작음');
  assert.equal(G.ygLevel({ ...base, kW: 2 }), 1, '코인×날 묶음 2개');
  assert.equal(G.ygLevel({ ...base, lm: 0.1 }), 0.85, '실전 있을 때 평균이 없을 때보다 좋음 → ×0.85 에서 멈춤');
  const g3 = { g: Object.fromEntries(['hi02', 'rsi70', 'vol4'].map(r => [`tk:brk:${r}`, { id: `tk:brk:${r}`, key: 'tk:brk', rid: r, k: 0.85 }])) };
  const r = G.ygK(g3, 'tk', 'tk:brk', { hi15: 0.1, rsi: 80, vr: 9 });
  assert.equal(r.ids.length, 2); assert.equal(r.k, 0.722, '0.85 × 0.85 (셋째는 안 곱함)');
  // 빗썸 통째 장애: 3코인 연속 실패 → 쉼 (코인을 줄줄이 건너뛰고 '끝'으로 적지 않음)
  const clock = { t: T0 }; let n = 0;
  const eng = { cfg: {}, polls: [{ acc: { 'KRW-AAA': 9, 'KRW-BBB': 8, 'KRW-CCC': 7, 'KRW-DDD': 6 }, px: { 'KRW-AAA': 1, 'KRW-BBB': 1, 'KRW-CCC': 1, 'KRW-DDD': 1 } }], api: { candles: async () => { n++; throw new Error('429'); } }, log: () => {} };
  const res = await BK.ybRun(eng, { sleep: async ms => { clock.t += ms; }, now: () => clock.t });
  assert.equal(res.done, false); assert.equal(n, 9, '3코인 × 3번'); const st = BK.ybLoad(); assert.equal(st.fullAt, 0); assert.equal(st.ph, 'run'); assert.match(st.err, /15분 뒤 다시/);
  assert.equal(BK.ybTick(eng, clock.t + 2 * 60e3), null, '15분 안엔 다시 안 함');
});
