// 🧪 v228.82 B1 연구소 2차 출근 (📏 이안 체결·속도 · 🧯 하람 사고 보고 · 📍 태윤 손절 위치 · 🗂 소율 살림)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/lab.js');
const IA = await import('../../app/js/labia.js');
const HR = await import('../../app/js/labhr.js');
const TY = await import('../../app/js/labty.js');
const SY = await import('../../app/js/labsy.js');
const J = await import('../../app/js/journal.js');
const H = await import('../../app/js/srvhost.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const NM = await import('../../app/js/names.js');
const AB = await import('../../app/js/autobak.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const TOK = '123456789:AAH' + 'abcdefghijklmnopqrstuvwxyz0123';
const T0 = Date.parse('2026-12-21T00:15:00Z'); // 월요일 09:15 KST
const iso = ms => new Date(ms).toISOString();

// ── 📏 이안
test('📏 체결 기록 · 코인 10건↑ 만 비용 어림에 (올리기만 · 0.6% 위로 안 감 · ⚙ 끄면 안 씀)', () => {
  S.save('labIaLog', null); IA.iaReset();
  const cfg = { feePct: 0.04, slippagePct: 0.05, mode: 'dry' };
  const base = J.roundTrip(cfg, 'KRW-AAA');
  for (let i = 0; i < 9; i++) IA.iaFill({ side: 'buy', market: 'KRW-AAA', ref: 1000, avg: 1003, at: Date.now() - i * 60e3 });
  IA.iaReset();
  assert.equal(IA.iaSlip('KRW-AAA'), null, '9건은 아직');
  assert.equal(J.roundTrip(cfg, 'KRW-AAA'), base);
  IA.iaFill({ side: 'sell', market: 'KRW-AAA', ref: 1000, avg: 997, at: Date.now() }); IA.iaReset();
  assert.equal(IA.iaSlip('KRW-AAA'), 0.3);
  assert.ok(J.roundTrip(cfg, 'KRW-AAA') > base, '비용 올림'); assert.equal(J.roundTrip(cfg, 'KRW-AAA'), +(0.08 + 0.6).toFixed(3));
  assert.equal(J.roundTrip({ ...cfg, labIa: 'off' }, 'KRW-AAA'), base, '⚙ 끄면 예전 그대로');
  assert.equal(J.roundTrip(cfg, 'KRW-BBB'), base, '다른 코인은 안 바뀜');
  // 유리한 체결(음수)이면 설정값보다 낮게는 안 감
  S.save('labIaLog', null); IA.iaReset();
  for (let i = 0; i < 12; i++) IA.iaFill({ side: 'buy', market: 'KRW-CCC', ref: 1000, avg: 998, at: Date.now() - i * 1000 });
  IA.iaReset(); assert.ok(IA.iaSlip('KRW-CCC') < 0); assert.equal(J.roundTrip(cfg, 'KRW-CCC'), base, '낮추지 않음');
  // 손절류 매도는 평균에 안 넣음 · 큰 값은 0.6% 로 자름
  S.save('labIaLog', null); IA.iaReset();
  for (let i = 0; i < 12; i++) IA.iaFill({ side: 'sell', market: 'KRW-DDD', ref: 1000, avg: 980, why: 'stop', at: Date.now() - i * 1000 });
  IA.iaReset(); assert.equal(IA.iaSlip('KRW-DDD'), null);
  for (let i = 0; i < 12; i++) IA.iaFill({ side: 'buy', market: 'KRW-DDD', ref: 1000, avg: 1015, at: Date.now() - i * 1000 });
  IA.iaReset(); assert.equal(IA.iaSlip('KRW-DDD'), 0.6);
  assert.equal(IA.iaFill({ side: 'buy', market: 'KRW-DDD', ref: 1000, avg: 1500 }), null, '엉뚱한 값은 안 적음');
});

test('📏 브로커 감싸기: 실전만 · 지정가 몫 빼기 · 시각 · 실패 원인 (키 지움 · 다시 던짐) · 회의 지연', async () => {
  S.save('labIaLog', null); IA.iaReset();
  const P = {
    live: true,
    async buy(st, m, krw, price) { if (m === 'KRW-ERR') { const e = new Error(`빗썸: 주문가능한 금액(KRW)이 부족합니다 access_key=${TOK}`); throw e; } if (m === 'KRW-MK') return { uuid: 'u', qty: 1, avg: price, mk: { qty: 1 } }; return { uuid: 'u', qty: 1, avg: price * 1.002, cost: krw }; },
    async sell(st, pos, price) { if (pos.market === 'KRW-MISS') { const e = new Error('지정가 안 사짐'); e.makerMiss = true; throw e; } return { uuid: 'u2', qty: 1, avg: price * 0.999 }; },
  };
  assert.equal(IA.iaWrapBroker(P), true); assert.equal(IA.iaWrapBroker(P), false, '두 번 안 감쌈');
  const eng = { cfg: { mode: 'live' }, lateCheck: async () => null };
  IA.iaInstall(eng, { setI: () => 0 });
  await eng.lateCheck({ market: 'KRW-AAA', pick: { ticker: { price: 1000 }, seenAt: Date.now() - 30e3 } });
  const r = await P.buy({}, 'KRW-AAA', 10000, 1004);
  assert.equal(r.avg, 1004 * 1.002, '결과는 그대로');
  await P.buy({}, 'KRW-MK', 10000, 1000);
  await P.sell({}, { market: 'KRW-AAA', mode: 'live' }, 1000, 'target');
  await assert.rejects(() => P.buy({}, 'KRW-ERR', 10000, 1000), /부족/);
  await assert.rejects(() => P.sell({}, { market: 'KRW-MISS', mode: 'live' }, 1000), /안 사짐/);
  const v = IA.iaLoad(true);
  assert.equal(v.f.length, 2, '지정가 몫은 안 적음');
  const b = v.f.find(x => x.s === 'b'); assert.ok(Math.abs(b.p - 0.2) < 1e-6); assert.ok(b.lat >= 0); assert.ok(b.sig >= 29e3, '신호 → 주문');
  assert.ok(Math.abs(v.f.find(x => x.s === 's').p - 0.1) < 1e-6);
  assert.equal(v.d.length, 1); assert.equal(v.d[0].mv, 0.4, '회의가 본 1000 → 결정 1004 = +0.4% 손해');
  assert.equal(v.e.length, 1, '지정가 안 사짐은 실패 아님'); assert.equal(v.e[0].c, 'cash'); assert.ok(!JSON.stringify(v).includes(TOK), '키 안 남음');
  // 모의는 체결 안 적음
  const D = { live: false, async buy(st, m, k, p) { return { uuid: 'x', qty: 1, avg: p * 1.01 }; }, async sell() { return { uuid: 'y', qty: 1, avg: 1 }; } };
  IA.iaWrapBroker(D); await D.buy({}, 'KRW-AAA', 1, 100); assert.equal(IA.iaLoad(true).f.length, 2);
});

test('📏 원인 묶기 · 표 · 주간 텔레그램 (월 09:15 한 번) · 📋 → 폰 · B1 상태', () => {
  for (const [m, c] of [['429 Too Many Requests', 'rate'], ['최소 주문금액은 5,000원입니다', 'min'], ['호가 단위가 맞지 않습니다', 'tick'], ['401 Unauthorized jwt', 'auth'], ['fetch failed: timeout', 'net'], ['거래 정지된 코인', 'halt'], ['?', 'other']]) assert.equal(IA.iaCause(new Error(m)), c, m);
  const e0 = new Error('0개'); e0.nofill = true; assert.equal(IA.iaCause(e0), 'nofill');
  S.save('labIaLog', null); IA.iaReset();
  for (let i = 0; i < 4; i++) IA.iaFill({ side: 'buy', market: 'KRW-AAA', ref: 100, avg: 100.3, sent: 1, done: 301, at: T0 - i * 3600e3 });
  IA.iaErr({ side: 'buy', market: 'KRW-AAA', e: new Error('429 too many'), at: T0 - 1000 });
  const sent = []; const send = (t, k) => sent.push([t, k]);
  const e = { cfg: { mode: 'live' } };
  IA.iaTick(e, { now: T0, send }); IA.iaTick(e, { now: T0 + 60e3, send });
  assert.equal(sent.length, 1); assert.match(sent[0][0], /📏 이안 체결·속도 주간/); assert.match(sent[0][0], /요청 너무 많음 1 → 주문·조회 간격/); assert.match(sent[0][0], /주문→체결 0\.3초/);
  IA.iaTick(e, { now: T0 + 7 * 864e5 - 3600e3, send }); assert.equal(sent.length, 1, '일요일엔 안 보냄');
  assert.equal(L.labStaff('fill').status, 'work'); assert.match(L.labStaff('fill').line, /^🟢 근무 중 · 체결 4/);
  const x = IA.iaSum({}, T0); const y = IA.iaIn(JSON.parse(JSON.stringify(x)));
  assert.equal(y.n, 4); assert.equal(y.err[0][0], 'rate'); assert.match(IA.iaLines(y).join('\n'), /이안 미끄러짐 \+0\.30%/);
  assert.deepEqual(IA.iaSum({ labIa: 'off' }), { on: 0 }); assert.deepEqual(IA.iaLines({ on: 0 }), ['📏 이안 체결·속도: 꺼짐']);
  IA.iaTick({ cfg: { labIa: 'off' } }, { now: T0, send }); assert.equal(L.labStaff('fill').status, 'off');
});

// ── 🧯 하람
const lossT = (o = {}) => ({ pid: 'p1', at: iso(T0 - 60e3), opened: iso(T0 - 20 * 60e3), market: 'KRW-AAA', name: 'AAA', entry: 1000, exit: 960, pnl: -4000, pct: -4, why: 'stop', stopPct0: 2, targetPct0: 3, mode: 'dry', via: 'meet', thesis: '돌파', xw: { d: 'stop0' }, overStop: 2, ...o });
test('🧯 −1.5R 큰 손실 → 2분 안 시간표 + Haiku (기존 길 · high · 800 · LAB_HR) → 텔레그램 · 30개 보관', async () => {
  S.save('labHrSt', null); S.save('aicost', {});
  assert.equal(HR.hrBigLoss(lossT()), true); assert.equal(HR.hrBigLoss(lossT({ pct: -2.5 })), false, '−1.25R 은 아님'); assert.equal(HR.hrBigLoss(lossT({ gone: 1 })), false);
  const calls = [], sent = [];
  const eng = { cfg: { mode: 'dry', labHr: 'on', aiDailyBudgetKRW: 10000 }, st: { positions: [{ id: 'p1', stop: 980 }], day: { realized: -4000 } }, equity: () => 1e6, llm: { ready: true, ask: async a => { calls.push(a); return { json: { cause: `손절선 밖 급락 ${TOK}`, fixes: ['손절 체결 지연 점검', 'x'] } }; } } };
  HR.hrSnapStops(eng, T0 - 10 * 60e3); eng.st.positions[0].stop = 990; HR.hrSnapStops(eng, T0 - 5 * 60e3);
  const errs = () => [{ at: T0 - 2 * 60e3, k: 'error', m: `매도 실패 Bearer abcdefghijklmnop` }];
  await HR.hrTick(eng, { now: T0, trades: [lossT()], errs, send: (t, k) => sent.push([t, k]) });
  assert.equal(calls.length, 1);
  const c = calls[0]; assert.equal(c.model, 'claude-haiku-5-5'); assert.equal(c.effort, 'high'); assert.equal(c.think, 'adaptive'); assert.equal(c.maxTokens, 800); assert.equal(c.bill, 'LAB_HR'); assert.equal(c.who, 'LAB_HR');
  assert.ok(!('budget_tokens' in c) && !('temperature' in c));
  assert.match(c.user, /손절선 → 990원/); assert.match(c.user, /정한 장치 🛑 처음 손절선/); assert.match(c.user, /오류: 매도 실패/); assert.ok(!c.user.includes('abcdefghijklmnop'), '키 모양 지움');
  assert.equal(sent.length, 1); assert.match(sent[0][0], /🧯 하람 사고 보고 · AAA −4\.00%/); assert.match(sent[0][0], /고칠 점/); assert.ok(!sent[0][0].includes(TOK));
  await HR.hrTick(eng, { now: T0 + 30e3, trades: [lossT()], errs, send: (t, k) => sent.push([t, k]) });
  assert.equal(sent.length, 1, '같은 거래는 한 번');
  const v = HR.hrLoad(); assert.equal(v.rep.length, 1); assert.equal(v.rep[0].ai, 1);
  assert.equal(L.labStaff('report').status, 'work'); assert.match(L.labStaff('report').line, /^🟢 근무 중 · 보고 1/);
  const card = HR.hrCardHtml(HR.hrIn(JSON.parse(JSON.stringify(HR.hrSum({}, v, T0)))));
  assert.match(card, /<details class="pr">/); assert.match(card, /Haiku/); assert.ok(!card.includes('<script'));
});
test('🧯 하루 50원 넘으면 Haiku 없이 코드 원인 · 하루 −1% 는 하루 한 번 · 예전 거래로 보고 안 함', async () => {
  S.save('labHrSt', null);
  S.save('aicost', { [L.labKst(T0).day]: { LAB_HR: 48 } });
  let asked = 0; const sent = [];
  const eng = { cfg: { mode: 'dry', aiDailyBudgetKRW: 10000 }, st: { positions: [], day: { realized: -12000 } }, equity: () => 1e6 - 12000, llm: { ready: true, ask: async () => { asked++; return { json: { cause: 'x', fixes: [] } }; } } };
  const old = lossT({ pid: 'old', at: iso(T0 - 3600e3) });
  await HR.hrTick(eng, { now: T0, trades: [old, lossT({ pid: 'p2' })], send: (t, k) => sent.push([t, k]) });
  assert.equal(asked, 0, '50원 한도'); assert.equal(sent.length, 2, '큰 손실 1 + 하루 −1% 1 (켜기 전 거래는 안 셈)');
  assert.match(sent[0][0], /\(코드\)/); assert.match(sent[0][0], /손절선보다 2% 아래서 팔림/);
  assert.match(sent[1][0], /하루 손익 −1\.20%/);
  await HR.hrTick(eng, { now: T0 + 60e3, trades: [], send: (t, k) => sent.push([t, k]) });
  assert.equal(sent.length, 2, '하루 −1% 는 하루 한 번');
  assert.equal(HR.hrLoad().rep.length, 2);
  assert.equal(NM.nameOf('LAB_HR'), '🧯 하람 사고 보고 (B1)'); assert.ok(read('app/js/main.js').includes("w === 'LAB_HR' ? '🧯 하람 사고 보고 (B1)'"));
});

// ── 📍 태윤
const M0 = Date.parse('2026-12-20T00:00:00Z');
function scene({ dip = 979.8, recover = 1031 } = {}) {
  const B = [], o = M0 + 60 * 60e3, c = o + 10 * 60e3;
  for (let i = 0; i < 60; i++) { const t = M0 + i * 60e3, l = i === 20 ? 979 : i === 40 ? 979.5 : 990; B.push({ t, o: l + 1, h: l + 2, l, c: l + 1 }); }
  for (let i = 0; i < 10; i++) { const t = o + i * 60e3, p = 1000 - i * 1.5; B.push({ t, o: p, h: p + 1, l: p - 1, c: p }); }
  B.push({ t: c, o: 981, h: 982, l: dip, c: 981 });
  for (let i = 1; i <= 30; i++) { const t = c + i * 60e3, p = i < 20 ? 985 + i : recover; B.push({ t, o: p - 1, h: p, l: p - 2, c: p - 1 }); }
  return { B, o, c, T: { m: 'KRW-AAA', o, c, e: 1000, x: 980, sp: 2, tg: 3, pct: -2.18, raw: { pid: 'q1', why: 'stop', market: 'KRW-AAA' } } };
}
test('📍 후보 손절선: 저점 무리 아래 k×ATR · +25% 까지만 · 금액 q 배 (같은 원 손실) · 좁히지 않음', () => {
  const { B, o } = scene(), pre = B.filter(b => b.t < o);
  assert.equal(TY.tyAtr(pre), 2); assert.equal(TY.tyStep(1234), 50);
  const c = TY.tyCand(1000, 2, pre, 0.25);
  assert.equal(c.L, 979); assert.equal(c.s1, 978.5); assert.ok(Math.abs(c.sp1 - 2.15) < 1e-9); assert.ok(Math.abs(c.q - 2 / 2.15) < 1e-4);
  assert.equal(TY.tyCand(1000, 2, pre, 5), null, '+25% 넘으면 후보 없음');
  assert.equal(TY.tyCand(1000, 3, pre, 0.25), null, '이미 저점 아래면 안 바꿈 (좁히지 않음)');
  const p = { id: 'x', market: 'KRW-AAA', price: 1000, stopPct: 2, krw: 100000, via: 'meet' };
  const r = TY.tyApply(p, pre, 0.25, { mode: 'dry' });
  assert.ok(r && p.stopPct === 2.15 && p.krw === 93023); assert.ok(Math.abs(p.krw * p.stopPct - 100000 * 2) < 100, '원 손실 그대로');
  assert.equal(TY.tyApply({ ...p, ty: undefined, via: 'desk', dk: {}, stopPct: 2, krw: 100000 }, pre, 0.25, {}), null, '유진 데스크 안 건드림');
  for (const x of [{ sp0: 2.5 }, { rp: { live: 1 } }, { big4: {} }, { topUp: 'a' }, { dca: {} }]) assert.equal(TY.tyApply({ id: 'y', market: 'KRW-AAA', price: 1000, stopPct: 2, krw: 100000, ...x }, pre, 0.25, {}), null, JSON.stringify(x));
  assert.equal(TY.tyApply({ id: 'z', market: 'KRW-AAA', price: 1000, stopPct: 2, krw: 100000 }, pre, 0.25, { mode: 'hand' }), null);
  assert.equal(TY.tyApply({ id: 'z', market: 'KRW-AAA', price: 1000, stopPct: 2, krw: 5300 }, pre, 0.25, {}), null, '5,000원 아래로 줄면 안 바꿈');
});
test('📍 꼬리 털림 채점 · 그림자 → 증명 → 실전 (auto 만) · 3일 되돌림', () => {
  const { B, T } = scene();
  const r = TY.tyGrade(T, B);
  assert.equal(r.st, 1); assert.equal(r.hunt, 1);
  const q = 2 / 2.15; assert.ok(Math.abs(r.d[0.25] - (q * (3 - 0.18) - -2.18)) < 1e-3, '새 손절선이면 목표까지');
  const deep = scene({ dip: 970 }); const r2 = TY.tyGrade(deep.T, deep.B); assert.equal(r2.hunt, 1); assert.ok(Math.abs(r2.d[0.25]) < 0.05, '새 손절선도 뚫리면 원 손실은 거의 같음 (크기를 줄였으니)');
  const nr = TY.tyGrade({ ...T, x: 1020, pct: 1.8, raw: { ...T.raw, why: 'target' } }, B); assert.ok(!nr.st); assert.ok(Math.abs(nr.d[0.25] - (q - 1) * 1.8) < 1e-3, '다른 매도는 작은 크기로');
  // 증명
  const rows = Array.from({ length: 30 }, (_, i) => ({ pid: i, c: M0 + i, d: { 0.1: -0.01, 0.25: 0.2 + (i % 5) * 0.05, 0.5: 0.1 } }));
  const v = { rows: rows.slice(0, 29), done: [], pend: {}, off: 0, revAt: 0 };
  assert.equal(TY.tyStage({}, v, M0).stage, 'shadow');
  v.rows = rows; let z = TY.tyStage({ labTy: 'auto' }, v, M0); assert.equal(z.stage, 'live'); assert.equal(z.pr.best.k, 0.25);
  assert.equal(TY.tyStage({ labTy: 'shadow' }, v, M0).stage, 'proven'); assert.equal(TY.tyStage({ labTy: 'off' }, v, M0).stage, 'off');
  v.rows = rows.map(x => ({ ...x, d: { 0.25: -0.1 + (x.pid % 3) * 0.01 } })); assert.equal(TY.tyStage({}, v, M0).stage, 'proof', '30줄 찼는데 통과 못 함');
  // 실전 줄 → 되돌림
  const lv = scene(); const lr = TY.tyGrade({ ...lv.T, sp: 2.15, x: 978.5, pct: -2.33 }, lv.B, { live: { sp0: 2, q: 2 / 2.15, k: 0.25 } });
  assert.equal(lr.lv, 1); assert.ok(Number.isFinite(lr.dl));
  const w = { rows: [...rows, ...Array.from({ length: 20 }, (_, i) => ({ lv: 1, c: M0 + 100 + i, dl: -0.05 }))], done: [], pend: {}, off: 0, revAt: 0 };
  assert.equal(TY.tyRevert(w, M0 + 1e6), true); assert.equal(w.off, M0 + 1e6 + 3 * 864e5);
  assert.equal(TY.tyStage({ labTy: 'auto' }, { ...w, rows }, M0 + 1e6 + 1000).stage, 'rev');
  assert.equal(TY.tyRevert(w, M0 + 2e6), false, '되돌린 뒤 줄로만 다시 셈');
  assert.equal(TY.tyStage({ labTy: 'auto' }, { ...w, rows }, w.off + 1).stage, 'live', '3일 뒤 다시');
});
test('📍 실전 고리: 결재 매수 주문 직전(cashFit)만 · 실전 단계일 때만 · 원래 cashFit 도 부름 · 판 뒤 채점 → 실전 줄', async () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ pid: i, c: M0 + i, d: { 0.25: 0.2 + (i % 5) * 0.05 } }));
  S.save('tyStopSt', { rows, done: [], pend: {}, off: 0, revAt: 0 });
  const now = Date.now(), pre = Array.from({ length: 60 }, (_, i) => { const t = Math.floor(now / 60e3) * 60e3 - (60 - i) * 60e3, l = i === 20 ? 979 : i === 40 ? 979.5 : 990; return { t, o: l + 1, h: l + 2, l, c: l + 1 }; });
  let n0 = 0; const said = [];
  const eng = { cfg: { mode: 'dry', labTy: 'auto' }, ui: { say: (w, t) => said.push(t) }, async cashFit(p) { n0++; return p.krw > 0 ? '' : 'x'; } };
  TY.tyInstall(eng, { setI: () => 0, bars: async () => pre });
  const p = { id: 'lp1', market: 'KRW-AAA', name: 'AAA', price: 1000, stopPct: 2, krw: 100000, via: 'meet' };
  assert.equal(await eng.cashFit(p), ''); assert.equal(n0, 1);
  assert.equal(p.stopPct, 2.15); assert.equal(p.krw, 93023); assert.match(said[0], /📍 AAA: 꼬리 털림 자리/);
  assert.deepEqual(Object.keys(TY.tyLoad().pend), ['lp1']);
  const d = { id: 'lp2', market: 'KRW-AAA', price: 1000, stopPct: 2, krw: 100000, via: 'desk', dk: {} };
  await eng.cashFit(d); assert.equal(d.stopPct, 2); assert.equal(n0, 2);
  eng.cfg.labTy = 'shadow'; const s = { id: 'lp3', market: 'KRW-AAA', price: 1000, stopPct: 2, krw: 100000 };
  await eng.cashFit(s); assert.equal(s.krw, 100000, '그림자면 안 바꿈');
  // 판 뒤 채점: pend → 실전 줄
  const sc = scene(), t = { pid: 'lp1', at: iso(sc.c), opened: iso(sc.o), market: 'KRW-AAA', entry: 1000, exit: 978.5, pct: -2.33, why: 'stop', stopPct0: 2.15, targetPct0: 3, mode: 'dry', via: 'meet' };
  const v = await TY.tyTick({ cfg: { labTy: 'auto' } }, { now: sc.c + 40 * 60e3, trades: [t], bars: async () => sc.B });
  const lr = v.rows.at(-1); assert.equal(lr.lv, 1); assert.equal(lr.pid, 'lp1'); assert.ok(!v.pend.lp1);
  assert.equal(L.labStaff('stop').status, 'work'); assert.match(L.labStaff('stop').line, /^🟢 근무 중 · 실전 30\/30/);
  const y = TY.tyIn(JSON.parse(JSON.stringify(TY.tySum({ labTy: 'auto' }, v, sc.c)))); assert.equal(y.sg, 'live'); assert.match(TY.tyLines(y)[0], /📍 태윤 손절 위치: 실전/);
  assert.ok(B.LEVER_KEYS.includes('tyStopSt'), '증명 상태는 백업 묶음');
});

// ── 🗂 소율
test('🗂 설정 점검: 부딪히는 조합 · 값 모양 · 30일 쉬는 증명 장치 (🧹 후보와 안 겹침) · 설정 안 바꿈', () => {
  const NK = Object.keys(U.FIELDS).find(k => typeof S.DEFAULT_SETTINGS[k] === 'number' && !['riskPerTradePct', 'maxOpen', 'dailyLossPct', 'maxPositionPct', 'feePct', 'maxTradesPerDay'].includes(k));
  const cfg = { riskPerTradePct: 1.5, maxOpen: 3, dailyLossPct: 2, maxPositionPct: 40, tgOn: true, tgToken: TOK, tgChat: '', feePct: 0.04, [NK]: 'x' };
  const c0 = JSON.stringify(cfg), c = SY.syConflicts(cfg), ids = c.map(x => x.id);
  for (const k of ['riskDay', 'posAll', 'tgEmpty', `num:${NK}`]) assert.ok(ids.includes(k), k);
  assert.ok(!ids.includes('feeZero')); assert.ok(!JSON.stringify(c).includes(TOK), '값(토큰)은 안 적음'); assert.equal(JSON.stringify(cfg), c0, '설정 안 바꿈');
  assert.equal(SY.syConflicts({}).filter(x => x.id === 'riskDay').length, 0, '기본값은 안 부딪힘');
  const now = Date.parse('2026-12-20T00:00:00Z');
  const rows = [{ key: 'devA', ko: '장치 A', kind: 'set', mode: 'auto', state: 'wait', ev: { n: 0, minN: 30 }, set: 1 }, { key: 'devB', ko: '장치 B', kind: 'set', mode: 'auto', state: 'wait', ev: { n: 0, minN: 30 }, set: 1 }, { key: 'devC', ko: '장치 C', kind: 'set', mode: 'auto', state: 'wait', ev: { n: 12, minN: 30 }, set: 1 }];
  const sp = { v: 1, f: { devA: { t0: now - 40 * 864e5, s: 1 }, devB: { t0: now - 40 * 864e5, s: 1 }, devC: { t0: now - 40 * 864e5, s: 1, h: [['2026-11-10', 3]] } }, keep: {}, prev: { devB: { at: now } } };
  const d = SY.syDead({}, now, { rows, sp });
  assert.deepEqual(d.dead.map(x => x.key), ['devA']); assert.deepEqual(d.dup, ['devB']);
  assert.equal(sp.f.devA.h, undefined, '🧹 기록은 사본으로만');
});
test('🗂 저장 70%↑ → 💾 백업 먼저 · 지킬 날·최근 300줄 남김 · 달별 요약 · LEVER_KEYS 안 건드림 · 텔레그램은 줄였을 때만', async () => {
  const now = Date.parse('2026-12-20T00:00:00Z');
  const rows = [...Array.from({ length: 100 }, (_, i) => ({ at: now - 70 * 864e5 + i * 1000, ret: 1 })), ...Array.from({ length: 300 }, (_, i) => ({ at: now - 60 * 864e5 + i, ret: 2 })), ...Array.from({ length: 20 }, (_, i) => ({ at: iso(now - 864e5 + i), x: 1 }))];
  const k = SY.syCompact(rows, 30, now);
  assert.equal(k.cut, 120); assert.equal(k.keep.length, 300, '최근 300줄은 늘 남김');
  const tot = Object.values(k.arc).reduce((a, g) => ({ n: a.n + g.n, s: a.s + g.s, ss: a.ss + g.ss }), { n: 0, s: 0, ss: 0 });
  assert.deepEqual(tot, { n: 120, s: 100 + 20 * 2, ss: 100 + 20 * 4 });
  const fresh = SY.syCompact(rows.map(r => ({ ...r, at: now - 1000 })), 30, now); assert.equal(fresh.cut, 0, '지킬 날 안은 안 지움');
  S.save('meetings', rows); S.save('deskLockLog', rows); S.save('labSyArc', null); S.save('labSySt', null);
  let baks = 0; const sent = [];
  const use = () => ({ ls: 75, idb: 10, hi: 75 }), eng = { cfg: { labSy: 'on' } };
  const r0 = await SY.syStore(eng, { now, use, bak: async () => null, logs: [{ k: 'meetings', days: 30 }] });
  assert.equal(r0.acted, 0); assert.match(r0.why, /백업/); assert.equal(S.load('meetings', []).length, 420, '백업 못 하면 안 줄임');
  const r1 = await SY.syStore(eng, { now, use, bak: async () => { baks++; return { id: 'b1' }; }, logs: [{ k: 'meetings', days: 30 }, { k: 'deskLockLog', days: 1 }] });
  assert.equal(baks, 1); assert.equal(r1.acted, 1); assert.equal(S.load('meetings', []).length, 300); assert.equal(S.load('deskLockLog', []).length, 420, '증명 상태는 절대 안 건드림');
  assert.equal(Object.values(S.load('labSyArc', {}).meetings).reduce((a, g) => a + g.n, 0), 120);
  assert.ok(!SY.SY_LOGS.some(x => B.LEVER_KEYS.includes(x.k)));
  // tick: 낮으면 알림 없음 · 줄였을 때만 텔레그램
  S.save('meetings', rows);
  await SY.syTick(eng, { now, use: () => ({ ls: 40, idb: 5, hi: 40 }), send: (t, k2) => sent.push(t), bak: async () => ({ id: 'b' }), rows: [], sp: { f: {}, keep: {}, prev: {} } });
  assert.equal(sent.length, 0);
  await SY.syTick(eng, { now: now + 31 * 60e3, use, send: (t, k2) => sent.push(t), bak: async () => ({ id: 'b' }), rows: [], sp: { f: {}, keep: {}, prev: {} } });
  assert.equal(sent.length, 1); assert.match(sent[0], /🗂 소율 살림: 저장 75%/);
  assert.equal(L.labStaff('cfg').status, 'work'); assert.match(L.labStaff('cfg').line, /^🟢 근무 중 · 부딪힘/);
  const y = SY.syIn(JSON.parse(JSON.stringify(SY.sySum({}, SY.syLoad())))); assert.ok(y.act && y.act[1] === 120); assert.match(SY.syLines(y).join('\n'), /마지막 줄임/);
  assert.equal(AB.KIND_KO.sy, '🗂 정리 전');
});

// ── 이음
test('☁️ 서버 stSlice lb2 → 폰 · 직원 상태는 lb.s · 폰 보기는 일 안 함', () => {
  L.setLabStatus('fill', 'work', '🟢 근무 중 · 체결 3');
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 };
  const sl = H.stSlice(e, { now: T0, trades: [] });
  assert.deepEqual(sl.lb.s.fill, ['work', '🟢 근무 중 · 체결 3']);
  for (const k of ['ia', 'hr', 'ty', 'sy']) assert.equal(sl.lb2[k].on, 1, k);
  assert.ok(!JSON.stringify(sl.lb2).includes(TOK));
  const vw = read('app/js/viewer.js');
  assert.match(vw, /st\.lb2View = M\.lb2 && typeof M\.lb2 === 'object' \? \{ ia: iaIn\(M\.lb2\.ia\), hr: hrIn\(M\.lb2\.hr\), ty: tyIn\(M\.lb2\.ty\), sy: syIn\(M\.lb2\.sy\) \}/);
  assert.ok(!/iaInstall|hrInstall|tyInstall|syInstall|hrAsk/.test(vw));
  const main = read('app/js/main.js');
  assert.match(main, /iaWrapBroker\(Broker\.prototype/); assert.match(main, /iaInstall\(engine, \{ on: \(\) => !S\.srvView\(\) \}\)/); assert.match(main, /hrInstall\(engine, \{ on: \(\) => !S\.srvView\(\)/); assert.match(main, /tyInstall\(engine, \{ on: \(\) => !S\.srvView\(\)/); assert.match(main, /syInstall\(engine, \{ on: \(\) => !S\.srvView\(\), bak: /);
  assert.match(main, /\+ lab2Board\(\) \/\* 🧪 v228\.82 \*\//); assert.match(main, /\$\('#hrcard'\)/); assert.match(read('app/index.html'), /<div id="hrcard"><\/div>/);
});
test('⚙ 네 곳 · SW · README · 고정 파일 · AI 규칙 · 새 주소 없음', () => {
  const main = read('app/js/main.js'), html = read('app/index.html'), sw = read('app/sw.js');
  for (const [k, g, d] of [['labIa', 'crew', 'on'], ['labHr', 'crew', 'on'], ['labTy', 'proof', 'auto'], ['labSy', 'crew', 'on']]) {
    assert.equal(S.DEFAULT_SETTINGS[k], d, k);
    const [gg, label, hint] = U.FIELDS[k]; assert.equal(gg, g, k); assert.ok(label.length <= 24 && hint.length <= 40, k);
    assert.ok(new RegExp(`<select name="${k}"><option value="${d}">`).test(html), k);
  }
  assert.match(html, /<select name="labTy"><option value="auto">자동[^<]*<\/option><option value="shadow">[^<]*<\/option><option value="off">끔<\/option><\/select>/);
  assert.ok(main.includes(`for (const k of ['labIa', 'labHr', 'labSy']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on'; if (f.elements.labTy) f.elements.labTy.value = ['auto', 'shadow', 'off'].includes(c.labTy) ? c.labTy : 'auto';`));
  assert.ok(main.includes(`for (const k of ['labIa', 'labHr', 'labSy']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on'; if (f.elements.labTy) c.labTy = ['auto', 'shadow', 'off'].includes(f.elements.labTy.value) ? f.elements.labTy.value : 'auto';`));
  for (const f of ['js/labia.js', 'js/labhr.js', 'js/labty.js', 'js/labsy.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.match(sw, /^const V = 'pt-v228\.211';$/m);
  assert.ok(read('app/README.md').split('\n## ').some(x => /^v228\.82 🧪 연구소 2차 출근 \(📏 이안 · 🧯 하람 · 📍 태윤 · 🗂 소율\)/.test(x)));
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  for (const f of ['labia', 'labhr', 'labty', 'labsy']) { const s = read(`app/js/${f}.js`); assert.ok(!/budget_tokens|temperature/.test(s), f); assert.ok(!/https?:\/\//.test(s), f); }
  for (const f of ['broker', 'notify', 'engine']) assert.ok(!/labia|labhr|labty|labsy/.test(read(`app/js/${f}.js`)), `${f} 그대로`);
  assert.ok(!B.LEVER_KEYS.some(k => /^lab/.test(k)), '연구 기록(lab*)은 증명 상태 아님 · 태윤 증명은 tyStopSt');
});

// ── 🔧 Wave 2 검사 고침
test('🔧 🧯 하람 보고 30개 최대 크기여도 폰 st 의 lb2 는 8000자 아래 (makeEmit 16000 에 통째로 안 버려짐)', () => {
  const big = n => '가'.repeat(n);
  const rep = Array.from({ length: 30 }, (_, i) => ({ at: T0 - (30 - i) * 60e3, kind: big(40), nm: big(20), pct: -1.23, pnl: -12345, r: -1.8, cause: big(300), fixes: [big(100), big(100), big(100), big(100)], lines: Array.from({ length: 12 }, () => big(150)), ai: 1 }));
  S.save('labHrSt', { rep });
  const full = HR.hrSum({}, undefined, T0);
  assert.equal(full.rep.length, 30, '폰 없는 화면용은 그대로');
  const lb2 = H.stSlice({ st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 }, { trades: [], now: T0 }).lb2;
  assert.ok(lb2 && lb2.hr?.on === 1, 'lb2.hr 있음');
  assert.ok(JSON.stringify({ t: 'st', d: { lb2 } }).length < 8000, `lb2 ${JSON.stringify(lb2).length}자`);
  assert.ok(JSON.stringify(lb2.hr).length <= HR.HR_EMIT_MAX);
  assert.ok(lb2.hr.rep.length >= 1, '최근 보고는 남음');
  assert.equal(lb2.hr.rep.at(-1).at, rep.at(-1).at, '오래된 것부터 뺌 (마지막 보고는 남음)');
  assert.ok(HR.hrIn(lb2.hr).rep.length === lb2.hr.rep.length, '폰 hrIn 통과');
  const sent = []; const emit = H.makeEmit({ send: s => sent.push(s) });
  assert.equal(emit({ t: 'st', d: { lb2 } }), true, '실제로 보냄');
  S.save('labHrSt', null);
});

test('🔧 🗂 소율 저장 줄이기가 🧩 테마 증명 줄(themeLog)을 안 지움', async () => {
  const TL = await import('../../app/js/themelane.js');
  assert.ok(!SY.SY_LOGS.some(x => x.k === 'themeLog'), 'SY_LOGS 에 themeLog 없음');
  const pv = 7, rows = Array.from({ length: 900 }, (_, i) => ({ at: T0 - (100 - i / 9) * 864e5, th: 'T' + (i % 40), m: 'KRW-A', px: 1, net: (i % 7) / 10 - 0.2, pv }));
  S.save('themeLog', rows);
  const before = TL.themeRows(TL.themeLog(), pv).length;
  const r = await SY.syStore({}, { now: T0, use: () => ({ ls: 90, idb: 0, hi: 90 }), bak: async () => ({ ok: 1 }) });
  assert.equal(TL.themeLog().length, 900, '줄 수 그대로');
  assert.equal(TL.themeRows(TL.themeLog(), pv).length, before, '증명 묶음 그대로');
  assert.ok(!(r.by || []).some(([k]) => k === 'themeLog'));
  S.save('themeLog', null);
});
