// 🎯 v228.x 유진 단골 10 (현행 유지 + 단골 추가)
//  고르기 (30일 · n 15↑ · 평균 + · 평균×√n · 거래대금 · 유의 빼고 · 앞을 안 봄) · 코인 맞춤 손절·눌림 (자르기 · 크기 그대로) · 회의 앞으로
//  · 자동 끔 3일 · 카드·서버 조각 · 설정 네 곳 · 옮기기 · 백업 · LEVER_KEYS · 증명판 · 고정 파일 안 바꿈
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
import * as D from '../../app/js/dangol.js';
import * as M3 from '../../app/js/meet3.js';
import { SCALP } from '../../app/js/sim.js';
import { DK } from '../../app/js/desk.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 864e5;
const NOW = Date.parse('2026-12-28T03:00:00Z');
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(D.DG.st, {}); S.save('journal', []); D.dgReset(); };
// 데스크 그림자 줄: 코인 m · k 묶음 (40분 간격 → 묶음마다 1개) · net
const rowsOf = (m, k, net, at0 = NOW - 5 * DAY) => Array.from({ length: k }, (_, i) => ({ m, t: at0 + i * 40 * MIN, net: typeof net === 'function' ? net(i) : net }));
const ysOf = (m, maes, a = 0.4) => maes.map((mae, i) => ({ m, t: NOW - 3 * DAY + i * MIN, a, mae }));
const trade = (o = {}) => ({ via: 'desk', mode: 'dry', pct: 0.1, opened: new Date(NOW - DAY).toISOString(), at: new Date(NOW - DAY + 10 * MIN).toISOString(), market: 'KRW-A', ...o });

test('🎯 고르기 순서: 평균×√n 큰 순 → 같으면 거래대금', () => {
  const rows = [...rowsOf('KRW-A', 20, 0.3), ...rowsOf('KRW-B', 40, 0.2), ...rowsOf('KRW-C', 20, 0.3), ...rowsOf('KRW-Z', 14, 1)];
  const L = D.dgPick(rows, [], { now: NOW, vol: m => (m === 'KRW-C' ? 9 : 1) });
  assert.deepEqual(L.map(x => x.m), ['KRW-C', 'KRW-A', 'KRW-B'], 'A·C 0.3×√20=1.342 (거래대금 C 먼저) > B 0.2×√40=1.265 · Z n 14 빠짐');
  assert.equal(L[0].n, 20); assert.equal(L[0].m0, 0.3);
  // 묶음 · 30일 · 미래 · 평균 − · 유의
  const dup = rowsOf('KRW-A', 20, 0.3).map(r => ({ ...r, t: r.t + 5 * MIN }));
  const L2 = D.dgPick([...rows, ...dup, ...rowsOf('KRW-E', 30, -0.1), ...rowsOf('KRW-OLD', 30, 0.5, NOW - 40 * DAY), ...rowsOf('KRW-FUT', 30, 0.5, NOW + MIN), ...rowsOf('KRW-X', 30, 0.5).map(r => ({ ...r, ev: 0 })), ...rowsOf('KRW-W', 30, 0.5)], [], { now: NOW, skip: m => m === 'KRW-W' });
  assert.equal(L2.find(x => x.m === 'KRW-A').n, 20, '30분 안 줄은 한 묶음');
  for (const m of ['KRW-E', 'KRW-OLD', 'KRW-FUT', 'KRW-X', 'KRW-W']) assert.ok(!L2.some(x => x.m === m), m);
  // 📐 기술 길 거래도 표본 (데스크 거래는 신호 줄에 이미 있어 안 셈)
  const tr = Array.from({ length: 16 }, (_, i) => trade({ via: 'tk:dip', market: 'KRW-T', pct: 0.25, at: new Date(NOW - 2 * DAY + i * MIN).toISOString() }));
  const tr2 = Array.from({ length: 30 }, () => trade({ via: 'desk', market: 'KRW-Q', pct: 1 }));
  const L3 = D.dgPick([], [...tr, ...tr2], { now: NOW, mode: 'dry' });
  assert.deepEqual(L3.map(x => x.m), ['KRW-T']);
  // 10개까지
  const many = []; for (let i = 0; i < 14; i++) many.push(...rowsOf(`KRW-K${i}`, 15, 0.1 + i / 100));
  assert.equal(D.dgPick(many, [], { now: NOW }).length, 10);
});

test('🎯 코인 맞춤 손절·눌림: 이긴 신호 MAE 75%·25% 선 · 8개↑ · 자르기 (왕복×2 · 0.5 · 상한) · 크기 그대로', () => {
  assert.equal(D.DG.stopMin, SCALP.stopMin); assert.equal(D.DG.minDist, DK.minDist); assert.equal(D.DG.pxDrift, DK.pxDrift);
  const maes = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
  const e = D.dgLearn([...ysOf('KRW-A', maes), ...ysOf('KRW-A', [3, 3, 3], -0.5), ...ysOf('KRW-B', maes)], 'KRW-A', NOW);
  assert.equal(e.w, 9); assert.equal(e.s, 0.75, 'q75 0.7 + 0.05'); assert.equal(e.d, 0.2, 'q25 0.3 → 위 0.2');
  assert.deepEqual(D.dgLearn(ysOf('KRW-A', maes.slice(0, 7)), 'KRW-A', NOW), { w: 7 }, '8개 미만이면 없음');
  // 자르기
  const x = { stopPct: 1.0, rt: 0.2, sp: 0.05, cap: 1.2 };
  assert.deepEqual(D.dgPlan({ m: 'KRW-A', s: 0.75, d: 0.2 }, x), { m: 'KRW-A', s: 0.75, s0: 1, d: 0.2 });
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 0.2 }, x).s, 0.5, '아래 = max(왕복×2 0.4, 0.5)');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 0.2 }, { ...x, rt: 0.3 }).s, 0.6, '왕복 × 2 (v228.139)');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 3 }, x).s, 1.2, '위 = 손절 상한');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 1.02 }, x).s, null, '0.05 안이면 그대로');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 0.75 }, { ...x, wide: 1.8 }).s, null, '📏 넓은 손절 그대로');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 0.75 }, { ...x, ys: { a: 1 } }).s, null, '🛑 학습 손절(증명) 그대로');
  assert.equal(D.dgPlan({ m: 'KRW-A', d: 0.2 }, { ...x, mkt: 1 }).d, 0, '시장가 신호는 눌림 안 함');
  assert.equal(D.dgPlan({ m: 'KRW-A', d: 0.2, s: 0.3 }, { ...x, rt: 0.1, sp: 0 }).d, 0.2);
  assert.equal(D.dgPlan({ m: 'KRW-A', d: 0.04 }, x).d, 0, '0.05 아래 눌림 없음');
});

test('🎯 회의 앞으로: yjSeats 후보 단골 먼저 (같은 신호 종류 안 · 한도 그대로) · AI 자리 안 순서만', () => {
  reset();
  const s = D.dgState(NOW); s.day = D.kd(NOW); s.list = [{ m: 'KRW-R', n: 20, m0: 0.3 }]; D.dgSave(s);
  const P = (m, o = {}) => ({ market: `KRW-${m}`, name: m, book: { spreadPct: 0.05 }, ...o });
  const a = P('A'), b = P('B'), r = P('R'), y = P('Y'), z = P('Z');
  const all = [a, b, y, r, z], sub = [a, b];
  const rows = all.map(p => ({ p, code: { A: 1, B: 2, Y: 9, R: 3, Z: 8 }[p.name], best0: 2 }));
  const hot = m => (['KRW-Y', 'KRW-R', 'KRW-Z'].includes(m) ? 'sig' : '');
  const cfg = cfg0({ seatSwap: 'off' });
  const ins = M3.yjSeats({ cfg, all, sub, rows, min: 1, hot, now: NOW }).ins.map(x => x.p.name);
  assert.equal(ins[0], 'R', '단골 R 먼저 (코드 점수 낮아도)'); assert.equal(ins.length, 2, '한도 그대로');
  const off = M3.yjSeats({ cfg: { ...cfg, dangol: 'off' }, all, sub, rows, min: 1, hot, now: NOW }).ins.map(x => x.p.name);
  assert.deepEqual(off, ['Y', 'Z'], '끔이면 예전 순서');
  // AI 자리 안 순서
  const o = D.dgOrder(cfg, [a, b, r], hot, NOW);
  assert.deepEqual(o.sub.map(p => p.name), ['R', 'A', 'B']); assert.deepEqual(o.moved, ['KRW-R']);
  assert.equal(D.dgOrder(cfg, [a, b, r], () => '', NOW).moved.length, 0, '신호 없으면 그대로');
  assert.equal(D.dgOrder({ ...cfg, dangol: 'off' }, [a, b, r], hot, NOW).moved.length, 0);
  assert.equal(D.dgSum(cfg, NOW, { trades: [] }).q, 1, '오늘 회의 앞으로 1');
  // 어제 고른 목록이면 아무것도 안 함
  assert.equal(D.dgOn(cfg, 'KRW-R', NOW + DAY), null);
  assert.match(read('app/js/agents.js'), /const dq = dgOrder\(ctx\.cfg, sub, ctx\.yjHot\)/);
});

test('🎯 엔진: 하루 고르기 (켤 때 날짜 지났으면) · 데스크 손절 바꿈 (크기 계산은 원래 손절) · 눌림 · 꼬리표 ai.dg · 다른 코인 그대로', async () => {
  reset(); const t5 = Date.now() - 5 * DAY, off = Date.now() - NOW; // 엔진 길은 진짜 시계를 씀 → 자료도 지금 기준
  class E {
    constructor() { this.cfg = cfg0(); this.timer = 1; this.prices = {}; this.book = { bid: 100, ask: 100.1 }; this.logs = []; this.bought = []; }
    log(t) { this.logs.push(t); }
    meetCtx() { return { snap: { picks: [{ market: 'KRW-A', ticker: { value24hKRW: 5e9 } }] } }; }
    deskL() { return { rows: [...rowsOf('KRW-A', 20, 0.3, t5), ...rowsOf('KRW-B', 10, 0.3, t5)] }; }
    ysV() { return { rows: ysOf('KRW-A', [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]).map(r => ({ ...r, t: r.t + off })) }; }
    deskBook() { return this.book; }
    async deskTry(m, x) { return this.codeBuy({ m, via: 'desk', px: x.entry, stopPct: x.stopPct, text: 'buy', sizeK: 1, extra: () => ({ dk: { f: 'A' } }) }); }
    codeBuy(o) { this.bought.push(o); const f = { avg: o.px }; const ex = o.extra(f, o.px * (1 - o.stopPct / 100)); return { pos: { market: o.m, entry: o.px, stop: ex.stop ?? o.px * (1 - o.stopPct / 100), ai: o.ai, ...ex } }; }
  }
  D.dgInstall(E);
  const e = new E(); e.dgDipMs = 30; e.dgStep = 5;
  e.meetCtx();
  const st = D.dgState(); assert.equal(st.day, D.kd(Date.now())); assert.deepEqual(st.list.map(x => x.m), ['KRW-A']);
  assert.ok(e.logs.some(l => /^🎯 오늘 단골 1: A\(20·\+0\.30%\)$/.test(l)), e.logs.join('|'));
  // 단골 A: 손절 0.75 (원래 1.0) · 크기 계산(o.stopPct)은 원래 1.0 · 눌림: 호가가 안 내려오면 원래 신호 값
  const x = { entry: 100, ask: 100.1, stopPct: 1, rt: 0.2, sp: 0.1, cap: 1.2 };
  const r = await e.deskTry('KRW-A', x);
  const o = e.bought.at(-1);
  assert.equal(o.stopPct, 1, '크기는 원래 손절로'); assert.equal(o.px, 100, '눌림 안 옴 → 원래 값');
  assert.equal(r.pos.stop, 99.25); assert.equal(r.pos.initStop, 99.25); assert.deepEqual(r.pos.dk, { f: 'A' }, '원래 extra 그대로');
  assert.equal(r.pos.ai.dg, 1); assert.equal(r.pos.ai.dgs, 0.75); assert.equal(r.pos.ai.dgs0, 1); assert.equal(r.pos.ai.dgd, undefined);
  assert.match(o.text, /🎯 단골 손절 −0\.75% \(원래 −1%\)/);
  // 눌림 닿음 → 그 값으로
  e.book = { bid: 99.8, ask: 99.9 };
  const r2 = await e.deskTry('KRW-A', x);
  assert.equal(e.bought.at(-1).px, 99.8); assert.equal(r2.pos.ai.dgd, 0.2); assert.match(e.bought.at(-1).text, /🎯 단골 눌림 −0\.2% 에서 삼/);
  assert.equal(D.dgSum(e.cfg, Date.now(), { trades: [] }).b, 2, '오늘 단골 매수 2');
  // 다른 코인 · 보유 추가 매수 · 끔 → 예전 그대로
  const rB = await e.deskTry('KRW-B', x); assert.equal(rB.pos.ai, undefined); assert.equal(rB.pos.stop, 99);
  const rAdd = await e.codeBuy.call(e, { m: 'KRW-A', via: 'desk', px: 100, stopPct: 1, add: {}, extra: () => ({}) }); assert.equal(rAdd.pos.ai, undefined);
  e.cfg = cfg0({ dangol: 'off' }); const rOff = await e.deskTry('KRW-A', x); assert.equal(rOff.pos.ai, undefined); assert.equal(rOff.pos.stop, 99);
  // 넓힌 손절이면 손실 한도는 넓은 손절로 다시 봄 (slAct)
  e.cfg = cfg0(); const sv = D.dgState(); sv.list[0].s = 1.15; delete sv.list[0].d; D.dgSave(sv);
  await e.deskTry('KRW-A', x); assert.equal(e.bought.at(-1).slAct, 1.15); assert.equal(e.bought.at(-1).stopPct, 1);
});

test('🎯 자동 끔: 단골 최근 15건(8건↑) 합 < 0 · 또는 그 외 유진보다 0.1%p↓ → 3일 쉼 (콘솔) → 다시 실전 (그 뒤 거래만)', () => {
  reset();
  const cfg = cfg0();
  const dg = (pct, i) => trade({ pct, ai: { dg: 1 }, opened: new Date(NOW - DAY + i * MIN).toISOString() });
  const ot = (pct, i) => trade({ pct, opened: new Date(NOW - DAY + i * MIN).toISOString() });
  const s = D.dgState(NOW);
  assert.equal(D.dgCheck(cfg, Array.from({ length: 7 }, (_, i) => dg(-1, i)), NOW, s).ph, 'live', '7건은 아직');
  const c1 = D.dgCheck(cfg, Array.from({ length: 8 }, (_, i) => dg(-0.1, i)), NOW, s);
  assert.equal(c1.ph, 'rest'); assert.match(c1.say, /^↩ 🎯 유진 단골: 최근 8건 합 −0\.80% → 3일 쉼/); assert.equal(D.dgPhase(cfg, NOW, s), 'rest');
  assert.equal(D.dgOn(cfg, 'KRW-A', NOW, { ...s, day: D.kd(NOW), list: [{ m: 'KRW-A' }] }), null, '쉬는 동안 혜택 없음');
  const back = D.dgCheck(cfg, [], NOW + 3 * DAY + 1, s); assert.equal(back.ph, 'live'); assert.equal(s.from, NOW + 3 * DAY);
  // 평균이 그 외 유진보다 0.1%p 넘게 낮음
  const s2 = {};
  const T = [...Array.from({ length: 10 }, (_, i) => dg(0.05, i)), ...Array.from({ length: 6 }, (_, i) => ot(0.3, i + 1))];
  const c2 = D.dgCheck(cfg, T, NOW, s2); assert.equal(c2.ph, 'rest'); assert.match(c2.say, /평균 \+0\.05% < 단골 아닌 유진 \+0\.30% − 0\.1%p/);
  assert.equal(D.dgCheck(cfg, [...Array.from({ length: 10 }, (_, i) => dg(0.25, i)), ...Array.from({ length: 6 }, (_, i) => ot(0.3, i + 1))], NOW, {}).ph, 'live', '0.1%p 안이면 그대로');
  assert.equal(D.dgCheck(cfg0({ dangol: 'off' }), T, NOW, {}).ph, 'off');
  // 모드 다른 거래는 안 셈
  assert.equal(D.dgCheck(cfg0({ mode: 'live' }), Array.from({ length: 8 }, (_, i) => dg(-1, i)), NOW, {}).ph, 'live');
});

test('🎯 카드 · 서버 → 폰 조각 (작게 · 숫자만)', () => {
  reset();
  const s = D.dgState(NOW); s.day = D.kd(NOW); s.list = Array.from({ length: 10 }, (_, i) => ({ m: `KRW-COIN${i}`, n: 20 + i, m0: 0.123, s: 0.8, d: 0.1 })); D.dgSave(s);
  const T = [trade({ pct: 0.4, ai: { dg: 1 } }), trade({ pct: -0.2, ai: { dg: 1 } }), trade({ pct: 0.1 }), trade({ via: 'tk:dip', pct: -0.3 }), trade({ via: 'code', pct: 5 })];
  const x = D.dgSum(cfg0(), NOW, { trades: T });
  assert.ok(JSON.stringify(x).length < 1500, JSON.stringify(x).length);
  assert.deepEqual(x.r, [2, 0.1, 50]); assert.deepEqual(x.o, [2, -0.1, 50], '그 외 유진만 (다른 길 거래 빼고)');
  const v = D.dgIn(JSON.parse(JSON.stringify(x)));
  const L = D.dgLines(v);
  assert.match(L[0], /^🎯 오늘 단골 10: COIN0\(20·\+0\.12%\) COIN1\(21·\+0\.12%\)/);
  assert.match(L[1], /^상태 실전 · 오늘 단골 매수 0 · 회의 앞으로 0$/);
  assert.equal(L[2], '30일 단골 거래 2건 · 평균 +0.10% · 승률 50% vs 그 외 유진 2건 · 평균 −0.10% · 승률 50%');
  assert.match(D.dgCard(v), /코인 맞춤: COIN0 손절 −0\.8% 눌림 −0\.1%/);
  assert.equal(D.dgIn(null), null); assert.match(D.dgCard(null), /단골 기록 없음/);
  const rest = D.dgIn({ p: 1, u: NOW + DAY, l: [] }); assert.match(D.dgLines(rest)[1], /^상태 3일 쉼 \(12\/29 까지\)/);
  // 서버 · 폰 · 화면 연결
  assert.match(read('app/js/srvhost.js'), /dg: \(\(\) => \{ try \{ return dgSum\(cfg, now, \{ trades \}\);/);
  assert.match(read('app/js/viewer.js'), /st\.dg = dgIn\(M\.dg\)/);
  assert.match(read('app/js/main.js'), /el\.innerHTML = dgCard\(dgNow\(\)\)/);
  assert.match(read('app/index.html'), /<div id="dgcard"><\/div>/);
});

test('🎯 설정 네 곳 · 옮기기 · 백업 · LEVER_KEYS · 증명판 · SW · README · 고정 파일 · 메모리', () => {
  assert.equal(S.DEFAULT_SETTINGS.dangol, 'live'); assert.equal(S.DEFAULT_SETTINGS.dgV1, 1);
  const f = U.FIELDS.dangol; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24); assert.ok(f[2].length <= 40);
  assert.match(read('app/index.html'), /<select name="dangol"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /if \(f\.elements\.dangol\) f\.elements\.dangol\.value = c\.dangol === 'off' \? 'off' : 'live'/);
  assert.match(m, /if \(f\.elements\.dangol\) c\.dangol = f\.elements\.dangol\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.dgMigrate(store), true); assert.equal(JSON.parse(ls.get('pt.settings')).dangol, 'live'); assert.equal(S.dgMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ dangol: 'off' })); S.dgMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).dangol, 'off', '직접 고른 값 그대로');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.dgV1 >= 1\)\) dgFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('dangolSt'));
  const ln = PB.pbLanes().find(l => l.id === 'dangol'); assert.equal(ln.set, 'dangol');
  assert.equal(ln.state({ cfg: cfg0(), now: NOW }), 'live'); assert.equal(ln.state({ cfg: cfg0({ dangol: 'off' }), now: NOW }), 'off');
  assert.match(read('app/sw.js'), /'js\/dangol\.js'/);
  assert.match(read('app/README.md'), /\n## v228\.\d+ 🎯 유진 단골 10\n/);
  assert.doesNotMatch(read('app/js/dangol.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/simpass.js'), /import\('\.\/dangol\.js'\)\.then\(m => m\.dgInstall\(Engine\)\)/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/dangol|dgV1|dgFixS/.test(read(f2)), f2);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  assert.doesNotMatch(read('app/js/dangol.js'), /setInterval/, '새 폴러 없음 (눌림 기다림은 신호 한 번 · 60초까지만)');
});

test('🎯 검토 고침: 배운 쪽으로만 · 목표 % 넘게 안 넓힘 · 같은 코인 눌림 기다림 두 번 안 삼 · 유의 목록 읽기 전엔 안 고름', async () => {
  const x = { stopPct: 0.35, rt: 0.1, sp: 0.05, cap: 1.2, tg: 0.6 };
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 0.3 }, x).s, null, '배운 값이 좁은데 아래 한도(0.5) 때문에 넓어지면 안 바꿈');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 1.1 }, { ...x, stopPct: 0.4 }).s, 0.6, '넓힐 땐 목표 % 까지만');
  assert.equal(D.dgPlan({ m: 'KRW-A', s: 1.1 }, { ...x, stopPct: 0.7 }).s, null, '원래 손절이 이미 목표보다 넓으면 더 안 넓힘');
  reset();
  class E {
    constructor() { this.cfg = cfg0(); this.timer = 1; this.prices = {}; this.book = { bid: 100, ask: 100.1 }; this.logs = []; this.bought = []; this.dgDipMs = 40; this.dgStep = 5; }
    log(t) { this.logs.push(t); }
    deskBook() { return this.book; }
    async deskTry(m, x) { return this.codeBuy({ m, via: 'desk', px: x.entry, stopPct: x.stopPct, text: 'buy', extra: () => ({}) }); }
    codeBuy(o) { this.bought.push(o); return { pos: { market: o.m, ai: o.ai } }; }
  }
  D.dgInstall(E);
  const s = D.dgState(); s.day = D.kd(Date.now()); s.list = [{ m: 'KRW-A', n: 20, m0: 0.3, d: 0.2 }]; D.dgSave(s);
  const e = new E(); e.dgChkAt = Date.now();
  const xx = { entry: 100, ask: 100.1, stopPct: 1, rt: 0.2, sp: 0.1, cap: 1.2, tg: 1.5 };
  const [a, b] = await Promise.all([e.deskTry('KRW-A', xx), e.deskTry('KRW-A', xx)]);
  assert.ok(a.pos); assert.match(b.no, /단골 눌림 기다리는 중/); assert.equal(e.bought.length, 1);
  // 유의 목록 못 읽었으면 이번엔 안 고름 (읽기를 걺)
  reset();
  let asked = 0;
  const eng = { cfg: cfg0(), dgChkAt: Date.now(), deskWarnLoad: async () => { asked++; return null; }, deskL: () => ({ rows: rowsOf('KRW-A', 20, 0.3) }), ysV: () => ({ rows: [] }) };
  const t0 = Date.now();
  assert.notEqual(D.dgEnsure(eng, t0).day, D.kd(t0)); assert.equal(asked, 1);
  eng.dkWarn = { at: t0, set: new Set(['KRW-A']) };
  const s2 = D.dgEnsure(eng, t0 + 1000); assert.equal(s2.day, D.kd(t0)); assert.equal(s2.list.length, 0, '유의 코인 빠짐');
});
