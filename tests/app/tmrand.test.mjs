// 🎲⏳ v228.45 무작위 비교 증명 · 타임머신 (씨앗 고정 · 둘 다 건드리면 손절 · 속도 · 증명 · 되돌림 · 설정 · 백업)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const T = await import('../../app/js/timemachine.js');
const R = await import('../../app/js/randbase.js');
const G = await import('../../app/js/tmgate.js');
const CLm = await import('../../app/js/codelane.js');
const GR = await import('../../app/js/grad.js');
const B = await import('../../app/js/backup.js');
const SU = await import('../../app/js/settingsui.js');
const FX = await import('../../app/js/fx3d.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const reset = () => { for (const k of ['rbLog', 'rbSt', 'tmLog', 'tmSt', 'journal', 'laneGrad']) S.save(k, null); mem.clear(); };

// 가짜 봉 열 (씨앗 고정 · 오르내림 작게)
function mk(n, u = 5, seed = 3, t0 = Math.floor(Date.UTC(2026, 11, 20) / 60e3), drift = 0) {
  const r = T.rng(seed), t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n);
  let p = 100;
  for (let i = 0; i < n; i++) { const op = p; p *= 1 + (r() - 0.5) * 0.004 + drift; t[i] = t0 + i * u; o[i] = op; c[i] = p; h[i] = Math.max(op, p) * (1 + r() * 0.002); l[i] = Math.min(op, p) * (1 - r() * 0.002); }
  return { n, t, o, h, l, c, u };
}

test('⏳ 같은 신호 번호 → 같은 결과 · 확률 합 100 · 비용 뺌', () => {
  const S5 = mk(900), P = T.tmBuild(S5), nowMin = S5.t[S5.n - 1];
  const a = T.tmRun(P, { tp: 0.8, sp: 0.6, seed: T.seedOf('KRW-A|1'), nowMin }), b = T.tmRun(T.tmBuild(S5), { tp: 0.8, sp: 0.6, seed: T.seedOf('KRW-A|1'), nowMin });
  assert.deepEqual(a, b, '씨앗 같으면 똑같이');
  assert.ok(Math.abs(a.pt + a.ps + a.pn - 100) < 0.2);
  assert.equal(a.hb, 6, '30분 = 5분봉 6개');
  const z = T.tmRun(P, { tp: 0.8, sp: 0.6, seed: T.seedOf('KRW-A|1'), nowMin, rt: 0 });
  assert.ok(Math.abs(z.ev - a.ev - 0.18) < 1e-6, '왕복 비용만큼 낮음');
  assert.equal(T.tmBuild(mk(50)), null, '봉 모자라면 null');
  assert.equal(T.pickSeries({ n: 200 }, S5), S5, '1분봉 200개는 5분봉으로');
  assert.equal(T.tmLine({ pt: 41.2, ps: 33.6 }), '⏳ 목표 먼저 41% · 손절 먼저 34%');
});

test('⏳ 봉 하나가 목표·손절 둘 다 건드리면 손절', () => {
  const n = 200, S5 = mk(n);
  for (let i = 1; i < n; i++) { S5.h[i] = S5.c[i - 1] * 1.05; S5.l[i] = S5.c[i - 1] * 0.95; S5.c[i] = S5.c[i - 1]; }
  const P = T.tmBuild(S5), x = T.tmRun(P, { tp: 1, sp: 1, seed: 7, nowMin: S5.t[n - 1] });
  assert.equal(x.ps, 100); assert.equal(x.pt, 0);
  // 🎲 무작위 매수도 같은 규칙
  const r = R.rbRand(S5, { id: 'x', at: (S5.t[150] + 0) * 60e3, sp: 1, tp: 1, hold: 30 }, { rt: 0.18 });
  assert.ok(r && Math.abs(r.r - (-1.18)) < 1e-9, '둘 다 → −손절 − 비용');
});

test('⏳ 빠름: 미리 셈 + 1000번 굴리기 < 15ms (1분봉 3일 · 240분도)', () => {
  for (const [n, u, h] of [[900, 5, 30], [4400, 1, 30], [4400, 1, 240]]) {
    const S1 = mk(n, u); T.tmBuild(S1);
    const t0 = performance.now(); let x;
    for (let k = 0; k < 10; k++) x = T.tmRun(T.tmBuild(S1), { tp: 0.8, sp: 0.6, hMin: h, seed: k, nowMin: S1.t[n - 1] });
    const ms = (performance.now() - t0) / 10;
    assert.ok(ms < 15, `${n}봉 ${u}분 ${h}분: ${ms.toFixed(2)}ms`); assert.equal(x.n, 1000);
  }
  const P = T.tmBuild(mk(900)); assert.ok(P.hr instanceof Float32Array && P.bk.length === 24);
});

test('⏳ 증명: 실제 거래 40개 · 기대 − 손해(합 < 0 · t < −1) · 기대 + 가 나음 → 실전 · 39개면 그대로', () => {
  const t0 = Date.UTC(2026, 11, 1), rows = [], trades = [];
  for (let i = 0; i < 40; i++) {
    const at = t0 + i * 3600e3, neg = i % 2 === 0;
    rows.push({ id: `KRW-A|${at}`, m: 'KRW-A', at, md: 'live', k: 'buy', ev: neg ? -0.1 : 0.2 });
    trades.push({ market: 'KRW-A', opened: new Date(at + 30e3).toISOString(), pct: neg ? -0.5 + (i % 4) * 0.05 : 0.3, mode: 'live' });
  }
  const p = G.tmProof(rows, trades, 'live', {}, t0 + 99 * 3600e3);
  assert.equal(p.changed, 'on'); assert.equal(p.s.on, true); assert.equal(p.n, 40);
  assert.equal(G.tmProof(rows.slice(1), trades, 'live', {}).changed, '', '39개면 아직');
  assert.equal(G.tmProof(rows, trades, 'dry', {}).changed, '', '다른 모드 거래는 안 셈');
  const good = trades.map((t, i) => ({ ...t, pct: i % 2 === 0 ? 0.4 : 0.1 }));
  assert.equal(G.tmProof(rows, good, 'live', {}).changed, '', '기대 − 거래가 벌었으면 안 켬');
  assert.equal(G.tmActOn({ mode: 'live', tmMode: 'shadow' }, { live: p.s }), true); assert.equal(G.tmActOn({ mode: 'live', tmMode: 'off' }, { live: p.s }), false); assert.equal(G.tmActOn({ tmMode: 'act' }, {}), true);
  assert.equal(G.tmDecide(-0.2, true), 'skip'); assert.equal(G.tmDecide(-0.1, true), 'half'); assert.equal(G.tmDecide(0.05, true), 'take'); assert.equal(G.tmDecide(-0.9, false), 'take');
});

test('⏳ 되돌림: 실전 동안 안 산 후보 20개 실제 평균이 산 거래보다 높으면 그림자로', () => {
  const at0 = Date.UTC(2026, 11, 5), st = { on: true, at: at0 };
  const sk = Array.from({ length: 20 }, (_, i) => ({ id: 's' + i, m: 'KRW-B', at: at0 + i * 60e3, md: 'live', k: 'skip', act: 1, ev: -0.3, o: 0.2 }));
  const tk = [{ id: 'b', m: 'KRW-B', at: at0 + 5e3, md: 'live', k: 'buy', ev: 0.1 }], trades = [{ market: 'KRW-B', opened: new Date(at0 + 6e3).toISOString(), pct: -0.4, mode: 'live' }];
  const p = G.tmProof([...sk, ...tk], trades, 'live', st, at0 + 1e8);
  assert.equal(p.changed, 'off'); assert.equal(p.s.on, false); assert.equal(p.s.revAt, at0 + 1e8);
  assert.equal(G.tmProof([...sk.slice(1), ...tk], trades, 'live', st).changed, '', '19개면 그대로');
  assert.equal(G.tmProof([...sk.map(r => ({ ...r, o: -0.9 })), ...tk], trades, 'live', st).changed, '', '안 산 게 더 나쁘면 그대로');
  // 되돌린 뒤 예전 거래는 다시 안 셈
  const rows = Array.from({ length: 40 }, (_, i) => ({ id: 'r' + i, m: 'KRW-C', at: at0 + i * 60e3, md: 'live', k: 'buy', ev: i % 2 ? 0.1 : -0.1 }));
  const tr = rows.map((r, i) => ({ market: 'KRW-C', opened: new Date(r.at).toISOString(), pct: i % 2 ? 0.3 : -0.5 - (i % 4) * 0.05, mode: 'live' }));
  assert.equal(G.tmProof(rows, tr, 'live', { revAt: at0 + 1e9 }).changed, '');
  // 안 산 후보 실제 결과 (1분봉 · 둘 다 건드리면 손절)
  const S1 = mk(120, 1, 9, Math.floor(at0 / 60e3) - 10);
  const o = G.tmRealized(S1, { at: at0, px: S1.c[10], sp: 5, tp: 5, h: 30 }, 0.18);
  assert.ok(Number.isFinite(o) && o > -5.2 && o < 5);
  assert.equal(G.tmRealized(S1, { at: at0 + 100 * 60e3, px: S1.c[110], sp: 50, tp: 50, h: 30 }), null, '시간이 덜 지남');
});

function fakeEng(cfg = {}) {
  const S5 = mk(900, 5, 11, Math.floor(Date.now() / 60e3) - 900 * 5);
  const said = [], calls = [];
  const eng = { cfg: { mode: 'live', feePct: 0.04, slippagePct: 0.05, tmMode: 'shadow', ...cfg }, st: { positions: [{ id: 'P1', market: 'KRW-H' }] }, dkBars: { 'KRW-X': { 5: { S: S5 } }, 'KRW-H': { 5: { S: S5 } } }, ui: { say: (w, t) => said.push(t) },
    broker: { buy: async (st, m, krw, px, plan) => { calls.push({ m, krw, plan }); return { qty: 1, avg: px, cost: krw }; } }, reload() { this.broker = { buy: async (st, m, krw) => { calls.push({ m, krw, re: 1 }); return { cost: krw }; } }; } };
  return { eng, said, calls };
}
test('⏳ 매수 길 고리: 그림자는 기록만 · 실전은 안 삼/×0.5 · 더 사기 안 봄 · 끔 · reload 뒤에도', async () => {
  reset();
  const { eng, calls } = fakeEng();
  assert.equal(G.tmInstall(eng), true); assert.equal(G.tmInstall(eng), false, '두 번 안 씌움');
  await eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8, via: 'desk', name: '엑스' });
  assert.equal(calls[0].krw, 100000, '그림자: 금액 그대로');
  const rows = G.tmRows(); assert.equal(rows.length, 1); assert.equal(rows[0].k, 'buy'); assert.equal(rows[0].via, 'desk'); assert.ok(Number.isFinite(rows[0].ev) && Number.isFinite(rows[0].pt));
  assert.equal(G.tmPop(eng, { kind: 'buy', name: '엑스' }).tm.pt, rows[0].pt, '매수 카드에 붙음');
  await eng.broker.buy(eng.st, 'KRW-H', 50000, 100, { posId: 'P1', stopPct: 0.6, targetPct: 0.8 });
  assert.equal(G.tmRows().length, 1, '가진 코인 더 사기는 안 봄');
  // 실전: 기대가 늘 − 가 되도록 비용을 크게
  eng.cfg = { ...eng.cfg, tmMode: 'act', feePct: 1 };
  await assert.rejects(eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8, via: 'desk' }), e => e.nofill && e.bookSkip && e.tmSkip && /타임머신/.test(e.message));
  assert.equal(G.tmRows().at(-1).k, 'skip'); assert.equal(G.tmRows().at(-1).act, 1);
  eng.cfg = { ...eng.cfg, feePct: 0.04, slippagePct: 0.075 }; // 기대 −0.15~0 쪽을 찾기 어려우니 직접 판정만 확인
  eng.cfg.mode = 'hand'; await eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8, via: 'meet' });
  assert.equal(G.tmRows().at(-1).act, undefined, '직접 주문 모드는 기록만');
  eng.cfg = { ...eng.cfg, mode: 'live', tmMode: 'off' }; const n0 = G.tmRows().length;
  await eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8 });
  assert.equal(G.tmRows().length, n0, '끔: 기록 안 함');
  eng.reload(); assert.equal(eng.broker.buy.__tm, true, 'reload 뒤 다시 씌움');
  // 막힌 후보도 기록 (원래 매수가 안 삼)
  eng.cfg.tmMode = 'shadow'; eng.broker = { buy: async () => { throw Object.assign(new Error('새 매수 멈춤'), { nofill: true }); } }; G.tmWrap(eng);
  await assert.rejects(eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8 }));
  assert.equal(G.tmRows().at(-1).k, 'blk');
  // 봉이 없으면 그대로 삼 (기록 없음)
  const { eng: e2, calls: c2 } = fakeEng(); G.tmInstall(e2); await e2.broker.buy(e2.st, 'KRW-NONE', 9000, 1, { stopPct: 1, targetPct: 1 }); assert.equal(c2[0].krw, 9000);
});
test('⏳ 실전 ×0.5 (기대 −0.15~0)', async () => {
  reset();
  const { eng, calls } = fakeEng({ tmMode: 'shadow' });
  G.tmInstall(eng);
  // 기대가 −0.15~0 이 되게 비용을 맞춤: 먼저 비용 0 으로 기대를 재고 그만큼 + 0.05
  await eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8 });
  const ev0 = G.tmRows().at(-1).ev, rt0 = 0.18, need = ev0 + rt0 + 0.05; // 다음 번 기대 ≈ −0.05
  eng.cfg = { ...eng.cfg, tmMode: 'act', feePct: 0, slippagePct: need / 2 };
  await new Promise(r => setTimeout(r, 2));
  await eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { stopPct: 0.6, targetPct: 0.8 });
  const last = G.tmRows().at(-1);
  assert.ok(last.ev < 0 && last.ev >= -0.15, `기대 ${last.ev}`);
  assert.equal(last.half, 1); assert.equal(last.k, 'buy'); assert.equal(calls.at(-1).krw, 50000);
});

test('🎲 무작위 비교: 짝 20개 전엔 예전 그대로 · 새 승격은 평균 > 0 · t > 1 · 이미 켜진 길은 안 내림', () => {
  reset();
  assert.equal(R.rbPromo('codeLane', false, 'live'), false);
  assert.equal(R.rbSt().gf['live:codeLane'], 0, '처음 볼 때 안 켜진 길');
  assert.equal(R.rbPromo('codeLane', true, 'live'), true, '짝 0개: 예전 그대로');
  assert.equal(R.rbText('codeLane', 'live'), '🎲 무작위 비교 0/20');
  const log = { rows: Array.from({ length: 20 }, (_, i) => ({ id: 'q' + i, l: 'codeLane', md: 'live', d: -0.2 + (i % 3) * 0.05 })), tries: {} };
  S.save('rbLog', log);
  assert.equal(R.rbPromo('codeLane', true, 'live'), false, '무작위보다 못함 → 새 승격 안 됨');
  assert.match(R.rbText('codeLane', 'live'), /^🎲 무작위보다 −/);
  S.save('rbLog', { rows: log.rows.map((r, i) => ({ ...r, d: 0.2 + (i % 3) * 0.05 })), tries: {} });
  assert.equal(R.rbPromo('codeLane', true, 'live'), true);
  // 이미 켜진 길 (처음 볼 때 통과)
  S.save('rbLog', log); S.save('rbSt', {});
  assert.equal(R.rbPromo('s2code', true, 'live'), true); S.save('rbLog', { rows: log.rows.map(r => ({ ...r, l: 's2code' })), tries: {} });
  assert.equal(R.rbPromo('s2code', true, 'live'), true, '첫날 새 기준으로 안 내림');
  // 📐 코드 길 크기 (clSizeK)
  reset(); S.save('rbSt', { gf: { 'live:codeLane': 0 } }); S.save('rbLog', log);
  const tr = Array.from({ length: 20 }, () => ({ via: 'codeLane', mode: 'live', pct: 0.1 }));
  assert.equal(CLm.clSizeK(tr, 'live'), CLm.CL.size0, '합계 ≥ 0 이어도 무작위보다 못하면 ×0.5');
  S.save('rbLog', { rows: [], tries: {} }); assert.equal(CLm.clSizeK(tr, 'live'), 1, '짝 없으면 예전대로 ×1');
  assert.ok(R.rbNewOk('grid', 'live'));
  assert.match(read('app/js/grad.js'), /rbNewOk\(lane, mode\)/, '🎓 졸업도');
});

test('🎲 켜진 길 ×0.5: 짝 30개 t < −1.5 · t ≥ −1 이면 풀림 · 매수 길에서 줄임', async () => {
  reset();
  const bad = Array.from({ length: 30 }, (_, i) => ({ id: 'b' + i, l: 'desk', md: 'live', d: -0.3 + (i % 5) * 0.02 }));
  S.save('rbLog', { rows: bad, tries: {} });
  const z = R.rbSizeK('desk', 'live', 1); assert.equal(z.k, 0.5); assert.equal(z.changed, 'on');
  assert.equal(R.rbSizeK('desk', 'live', 2).changed, '', '한 번만 바뀜');
  const { eng, calls } = fakeEng({ tmMode: 'off' }); G.tmInstall(eng);
  await eng.broker.buy(eng.st, 'KRW-X', 100000, 100, { via: 'desk', stopPct: 0.6, targetPct: 0.8 });
  assert.equal(calls[0].krw, 50000);
  await eng.broker.buy(eng.st, 'KRW-X', 6000, 100, { via: 'desk' }); assert.equal(calls[1].krw, 5000, '빗썸 최소 5천 원');
  S.save('rbLog', { rows: bad.map(r => ({ ...r, d: -r.d })), tries: {} });
  const y = R.rbSizeK('desk', 'live', 3); assert.equal(y.k, 1); assert.equal(y.changed, 'off');
  assert.equal(R.rbSizeK('desk', 'dry', 3).k, 1, '모드 따로');
});

test('🎲 무작위 짝 짓기: 같은 시(時) 다른 날 · 씨앗 고정 · 1분 4개 · 봉 없으면 3번까지', async () => {
  reset();
  const S5 = mk(12 * 24 * 10, 5, 5); // 10일
  const at = (S5.t[12 * 24 * 8] + 3) * 60e3;
  const g = { id: 'P9', at, sp: 0.6, tp: 0.8, hold: 30 };
  const a = R.rbRand(S5, g), b = R.rbRand(S5, g);
  assert.deepEqual(a, b); assert.equal(a.how, 'day'); assert.equal(a.k, 8);
  const trades = Array.from({ length: 6 }, (_, i) => ({ pid: 'P' + i, market: 'KRW-Z', via: i % 2 ? 'desk' : 'meet', mode: 'live', pct: 0.3, stopPct0: 0.6, targetPct0: 0.8, holdMin: 12, opened: new Date(at + i * 600e3).toISOString() }));
  let got = 0; const k = await R.rbTick({ trades, getS: async () => { got++; return S5; }, now: at + 864e5 });
  assert.equal(k, 4); assert.equal(got, 4, '1분에 4개');
  await R.rbTick({ trades, getS: async () => S5, now: at + 864e5 });
  assert.equal(R.rbLoad().rows.length, 6); assert.deepEqual([...new Set(R.rbLoad().rows.map(r => r.l))].sort(), ['desk', 'meet']);
  const r0 = R.rbLoad().rows[0]; assert.ok(Math.abs(r0.d - (r0.s - r0.r)) < 1e-9);
  // 봉 없음 → 시도 3번 뒤 그만
  const t2 = [{ pid: 'N1', market: 'KRW-N', mode: 'live', pct: 0.1, stopPct0: 1, targetPct0: 1, opened: new Date(at).toISOString() }];
  for (let i = 0; i < 4; i++) await R.rbTick({ trades: t2, getS: async () => null, now: at + 864e5 });
  assert.equal(R.rbLoad().tries.N1, 3); assert.equal(R.rbTodo(t2).length, 0);
  assert.match(R.rbHtml({ mode: 'live' }), /🎲 무작위 비교 증명: (meet|desk) 🎲 무작위 비교 \d\/20/);
});

test('⚙ 설정 네 곳 · 💾 백업 · 카드 · 엔진·브로커 그대로', () => {
  assert.equal(S.DEFAULT_SETTINGS.tmMode, 'shadow');
  const f = SU.FIELDS.tmMode; assert.ok(f && f[0] === 'proof' && f[1].length <= 24 && f[2].length <= 40, JSON.stringify(f));
  const html = read('app/index.html'); assert.match(html, /<select name="tmMode"><option value="shadow">[^<]+<\/option><option value="act">[^<]+<\/option><option value="off">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.tmMode\.value = \['act', 'off'\]/); assert.match(main, /c\.tmMode = \['act', 'off'\]/); assert.match(main, /tmInstall\(engine\)/);
  for (const k of ['rbLog', 'rbSt', 'tmLog', 'tmSt']) assert.ok(B.LEVER_KEYS.includes(k), k);
  const fx = FX.fxOf({ kind: 'buy', name: '엑스', krw: 10000, stopPct: 0.6, targetPct: 0.8, tm: { pt: 40.4, ps: 30.2 } });
  assert.match(fx.sr, /⏳ 목표 먼저 40% · 손절 먼저 30%/); assert.equal(fx.pill.sub, '⏳ 목표 먼저 40% · 손절 먼저 30%');
  assert.equal(FX.fxOf({ kind: 'buy', name: '엑스', krw: 10000, stopPct: 0.6 }).pill.sub, '', '없으면 예전 그대로');
  assert.doesNotMatch(read('app/js/engine.js'), /tmgate|randbase|timemachine/, 'engine.js 그대로 (고리는 main.js)');
  assert.doesNotMatch(read('app/js/broker.js'), /tmgate|randbase|timemachine/);
  assert.match(G.tmHtml({ mode: 'live' }), /⏳ 타임머신 그림자/);
  const sw = read('app/sw.js'); for (const f of ['timemachine', 'randbase', 'tmgate']) assert.ok(sw.includes(`'js/${f}.js'`), f);
});

// v228.45 검사 고침
test('⏳ 모의 증명은 실전을 켜지 않음 (모드마다 따로 저장)', async () => {
  reset();
  const t0 = Date.UTC(2026, 11, 1), rows = [], trades = [];
  for (let i = 0; i < 40; i++) {
    const at = t0 + i * 3600e3, neg = i % 2 === 0;
    rows.push({ id: `KRW-A|${at}`, m: 'KRW-A', at, md: 'dry', k: 'buy', ev: neg ? -0.1 : 0.2 });
    trades.push({ market: 'KRW-A', opened: new Date(at + 30e3).toISOString(), pct: neg ? -0.5 + (i % 4) * 0.05 : 0.3, mode: 'dry' });
  }
  S.save('tmLog', rows); S.save('journal', trades);
  await G.tmTick({ cfg: { mode: 'dry', tmMode: 'shadow' } }, t0 + 99 * 3600e3);
  const st = G.tmSt();
  assert.equal(st.dry.on, true, '모의는 증명됨');
  assert.equal(G.tmActOn({ mode: 'dry', tmMode: 'shadow' }), true);
  assert.equal(G.tmActOn({ mode: 'live', tmMode: 'shadow' }), false, '실전은 아직 그림자');
  assert.notEqual(st.live.on, true);
  // 예전 한 덩어리 저장 (on: true) 은 실전을 켜지 않음
  S.save('tmSt', { on: true, at: 1 });
  assert.equal(G.tmActOn({ mode: 'live', tmMode: 'shadow' }), false);
  assert.match(G.tmHtml({ mode: 'live', tmMode: 'shadow' }), /타임머신 그림자/);
});

test('🎲 이미 켜진 길도 한 번 떨어지면 다음 승격은 무작위 비교 거침', () => {
  reset();
  const st = {};
  assert.equal(R.rbPromo('codeLane', true, 'live', { st }), true);
  assert.equal(st.gf['live:codeLane'], 1);
  assert.equal(R.rbPromo('codeLane', false, 'live', { st }), false);
  assert.equal(st.gf['live:codeLane'], 0, '면제 끝');
  const log = { rows: Array.from({ length: 20 }, (_, i) => ({ id: 'z' + i, l: 'codeLane', md: 'live', d: -0.2 + (i % 3) * 0.05 })), tries: {} };
  assert.equal(R.rbPromo('codeLane', true, 'live', { st, log }), false, '다시 승격은 새 기준');
  // 저장 판도 같게
  reset(); S.save('rbLog', log);
  R.rbPromo('codeLane', true, 'live'); assert.equal(R.rbSt().gf['live:codeLane'], 1);
  R.rbPromo('codeLane', false, 'live'); assert.equal(R.rbSt().gf['live:codeLane'], 0);
  assert.equal(R.rbPromo('codeLane', true, 'live'), false);
});

test('⏳ 안 산 후보 채점은 정한 뒤 첫 온전한 봉부터 (그 분 봉 안 씀)', () => {
  const m0 = Math.floor(Date.UTC(2026, 11, 7) / 60e3), n = 40;
  const S1 = { n, u: 1, t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n) };
  for (let i = 0; i < n; i++) { S1.t[i] = m0 + i; S1.o[i] = S1.c[i] = 100; S1.h[i] = 100.05; S1.l[i] = 99.95; }
  S1.h[0] = 110; // 정한 순간 앞 가격 (그 분 봉 안) 에만 목표 닿음
  const at = (m0 + 0.5) * 60e3;
  const o = G.tmRealized(S1, { at, px: 100, sp: 5, tp: 5, h: 30 }, 0.18);
  assert.ok(Math.abs(o - -0.18) < 1e-9, `그 분 봉 목표는 안 셈: ${o}`);
  S1.l[0] = 90; assert.ok(Math.abs(G.tmRealized(S1, { at, px: 100, sp: 5, tp: 5, h: 30 }, 0.18) - -0.18) < 1e-9, '손절도 안 셈');
  S1.h[1] = 110; assert.ok(Math.abs(G.tmRealized(S1, { at, px: 100, sp: 5, tp: 5, h: 30 }, 0.18) - 4.82) < 1e-9, '다음 봉은 셈');
});
