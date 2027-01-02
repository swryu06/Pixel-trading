// ⏳⏳ v228.138 같은 코인 작전 겹치면 ×1.5: 꼬리표는 두 번째 다른 회의(3분↑)에만 · 세 번째도 ×1.5 (안 쌓음) · 한도(한 번 손실·한 코인·현금·다른 키우기) ·
//  자동 쉼 (최근 10건 · 5건↑ · 합 < 0 → 3일) · 그림자 비교 · 엔진(진짜 addWaits·approveNow) · 폰 보기 · 설정 네 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as D from '../../app/js/dupwait.js';
import { waitOf } from '../../app/js/agents.js';
import { waitsOf } from '../../app/js/srvhost.js';
import { waitIn } from '../../app/js/viewer.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(D.DWX.st, {}); S.save(D.DWX.log, []); S.save('journal', []); D._dwReset(); };
const W = (o = {}) => ({ market: 'KRW-AAA', name: '에이', entry: 990, setAt: 0, expiresAt: 20 * MIN, kind: 'dip', ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('겹침 꼬리표: 다른 회의 3분↑ 뒤 두 번째 작전만 · 같은 회의·끝난 작전·그림자·다른 방식·끔은 안 붙음 · 세 번째도 ×1.5', () => {
  // v228.145: ⚙ dipGo(기본 켬)로만 실전이 된 눌림 작전은 ×1.5 꼬리표 안 붙음 (평소보다 안 키움) → 예전 기대는 dipGo 끔에서 확인
  { const g = W({ setAt: 5 * MIN }); assert.equal(D.dwMark([W({ setAt: 0 })], [g], { cfg: cfg0(), now: 5 * MIN }).length, 0, 'dipGo 눌림 = 겹침 안 셈'); assert.equal(g.dwx, undefined); }
  const c = cfg0({ dipGo: false }), now = 5 * MIN;
  const prev = W({ setAt: 0 });
  const a = W({ setAt: now }); assert.equal(D.dwMark([prev], [a], { cfg: c, now }).length, 1); assert.equal(a.dwx, 1); assert.equal(a.dwp, 0); assert.equal(a.md, 'dry');
  const b = W({ setAt: 2 * MIN }); assert.equal(D.dwMark([prev], [b], { cfg: c, now: 2 * MIN }).length, 0, '같은 회의(3분 안)'); assert.equal(b.dwx, undefined);
  const exp = W({ setAt: 0, expiresAt: 4 * MIN }); assert.equal(D.dwMark([exp], [W({ setAt: now })], { cfg: c, now }).length, 0, '끝난 작전');
  assert.equal(D.dwMark([{ ...exp, touch: { at: 3 * MIN, low: 980 } }], [W({ setAt: now })], { cfg: c, now }).length, 1, '닿은 뒤 반등 보는 중은 살아 있음');
  assert.equal(D.dwMark([W({ sh: 1 })], [W({ setAt: now })], { cfg: c, now }).length, 0, '👻 그림자');
  assert.equal(D.dwMark([W({ md: 'live' })], [W({ setAt: now })], { cfg: c, now }).length, 0, '다른 방식 (가상 ↔ 실전)');
  assert.equal(D.dwMark([W({ market: 'KRW-BBB' })], [W({ setAt: now })], { cfg: c, now }).length, 0, '다른 코인');
  const off = W({ setAt: now }); assert.equal(D.dwMark([prev], [off], { cfg: cfg0({ dupWait: 'off' }), now }).length, 0); assert.equal(off.dwx, undefined, '⚙ 끔 = 예전 그대로');
  // 세 번째: 앞 작전이 이미 겹침이어도 꼬리표는 1 (×1.5 그대로 · ×2.25 안 됨)
  const third = W({ setAt: 10 * MIN }); D.dwMark([a], [third], { cfg: c, now: 10 * MIN }); assert.equal(third.dwx, 1);
  assert.equal(D.dwSize({ tot: 10000, u0: 1, stopPct: 1, rt: 0.18, eq: 1e7, riskPct: 1, lossLeft: 1e9, room: 1e9, cash: 1e9 }).k, 1.5, '세 번째도 ×1.5');
  // 따라온 꼬리표는 안 믿음 (새로 셈)
  const fake = W({ setAt: now, dwx: 1, dwp: 1 }); D.dwMark([], [fake], { cfg: c, now }); assert.equal(fake.dwx, undefined);
  assert.equal(D.dwTag(a), ' ⏳⏳ 겹침 ×1.5'); assert.equal(D.dwTag(a, 'rest'), ' ⏳⏳ 겹침 (쉼 ×1)'); assert.equal(D.dwTag(W()), '');
});

test('크기: ×1.5 · 한 번 손실·한 코인(코드 몫 포함 room)·현금 ×0.995·하루 손실·다른 키우기 곱 ≤ 1.5 · 줄이지 않음', () => {
  const o = { tot: 100000, u0: 1, stopPct: 1, rt: 0.18, eq: 1e7, riskPct: 2, lossLeft: 1e9, room: 1e9, cash: 1e9 };
  assert.deepEqual(D.dwSize(o), { krw: 150000, k: 1.5, kw: 1.5, why: '' });
  const r1 = D.dwSize({ ...o, eq: 1e5, riskPct: 1.5 }); assert.equal(r1.why, '한 번 손실 한도'); assert.equal(r1.krw, 127118); assert.ok(r1.krw * (1 + 0.18) / 100 <= 1e5 * 1.5 / 100, '손절 때 손실 ≤ 한 번 한도'); assert.ok(r1.k < 1.5 && r1.k > 1);
  assert.equal(D.dwSize({ ...o, lossLeft: 1300 }).krw, 110169, '하루 손실 남은 돈'); assert.equal(D.dwSize({ ...o, lossLeft: 1300 }).why, '한 번 손실 한도');
  const r2 = D.dwSize({ ...o, room: 120000 }); assert.equal(r2.krw, 120000); assert.equal(r2.why, '한 코인 한도');
  const r3 = D.dwSize({ ...o, cash: 110000 }); assert.equal(r3.krw, 109450); assert.equal(r3.why, '현금');
  assert.equal(D.dwSize({ ...o, u0: 1.2 }).k, 1.25, '태오 ×1.2 와 합쳐 ×1.5'); assert.equal(D.dwSize({ ...o, u0: 1.5 }).k, 1, '✖ 조합 ×1.5 이미 → ×1');
  const r4 = D.dwSize({ ...o, room: 50000 }); assert.equal(r4.krw, 100000, '한도가 지금보다 작아도 줄이지 않음 (그건 원래 관문이)'); assert.equal(r4.k, 1);
  assert.equal(D.dwSize({ ...o, lossLeft: -5 }).k, 1, '하루 손실 다 씀 → 안 키움');
});

test('자동 쉼: 최근 10건(5건↑) 합 < 0 → 3일 ×1 · 끝나면 다시 실전 (그 뒤 거래만) · 그림자 비교 한 번씩 · 끔이면 안 함', () => {
  reset();
  const c = cfg0(), T0 = Date.parse('2026-12-20T03:00:00Z');
  const tr = (i, pct, k = 1.5, o = {}) => ({ pid: `p${i}`, at: new Date(T0 + i * MIN).toISOString(), market: 'KRW-AAA', mode: 'dry', pct, pnl: pct * 1000, ai: { dwx: 1, dwk: k, dww: 1.5 }, ...o });
  const four = [1, 2, 3, 4].map(i => tr(i, -1));
  assert.deepEqual(D.dwStep(c, four, T0 + DAY), []); assert.equal(D.dwPhase(c, T0 + DAY), 'live', '4건은 안 봄');
  assert.equal(D.dwLog().length, 4); const d0 = D.dwLog()[0]; assert.equal(d0.p1, -667); assert.equal(d0.pX, -1000); assert.equal(d0.d, -333, '×1.5 − ×1');
  const mix = [...four, tr(5, 0.5), tr(6, 0.1, 1.5, { mode: 'live' }), tr(7, 3, 1.5, { ai: {} })];
  const says = D.dwStep(c, mix, T0 + DAY); assert.equal(says.length, 1); assert.match(says[0], /최근 5건 수익률 합 -3\.50% → 3일 쉼/);
  assert.equal(D.dwPhase(c, T0 + DAY + MIN), 'rest'); assert.equal(D.dwLog().length, 6, '새로 끝난 꼬리표 거래만 (실전 거래도 적지만 쉼 셈은 같은 방식만)');
  D.dwStep(c, mix, T0 + DAY + 2 * MIN); assert.equal(D.dwLog().length, 6, '두 번 안 적음');
  // 쉼 중 ×1 거래: 그림자 ×1.5 였다면
  D.dwStep(c, [...mix, tr(8, 2, 1)], T0 + DAY + 3 * MIN); const z = D.dwLog().at(-1); assert.equal(z.p1, 2000); assert.equal(z.pX, 3000); assert.equal(z.d, 1000);
  const back = D.dwStep(c, mix, T0 + 4 * DAY + 10 * MIN); assert.match(back[0], /3일 쉼 끝 → 다시 실전/); assert.equal(D.dwPhase(c, T0 + 4 * DAY + 11 * MIN), 'live');
  assert.equal(D.dwState().from, T0 + DAY + 3 * DAY); assert.deepEqual(D.dwStep(c, mix, T0 + 5 * DAY), [], '쉼 뒤엔 그 뒤 거래만 셈 (옛 손해로 바로 다시 쉬지 않음)');
  const sm = D.dwIn(D.dwSum(c, T0 + 5 * DAY, { trades: mix })); assert.equal(sm.ph, 'live'); assert.equal(sm.n, 0); assert.match(D.dwLine(sm), /^⏳⏳ 작전 겹침 ×1\.5: 실전 · 최근 0건/);
  reset(); assert.deepEqual(D.dwStep(cfg0({ dupWait: 'off' }), mix, T0 + DAY), []); assert.equal(D.dwLog().length, 0);
  assert.match(D.dwLine(D.dwIn({ ph: 'off' })), /⚙ 끔/); assert.equal(D.dwIn(null), null);
});

// ── 엔진 (waitscore 시험과 같은 틀 · 진짜 addWaits · propose · approveNow)
const pick = (o = {}) => ({ market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 }, ...o });
const out = (o = {}) => ({ market: 'KRW-AAA', name: '에이', pick: pick(), regime: 'risk_on', analysts: {}, debate: [], zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, ...o });
const res = (o = {}) => ({ market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', pick: pick(), plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 0.6, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o });
async function engine(px = 1000, o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  D.dwInstall(Engine); // installSp 의 동적 설치와 같은 것 (두 번 붙지 않음)
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 0, splitBuy: false, dipWait: true, waitEntry: true, waitTune: true, dupWait: 'live', ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.setPx = v => { px = v; };
  e.recheck = async () => e.propose(res({ via: 'wait' }));
  return { e, said };
}
const mk = (at, m = 'KRW-AAA', px = 994) => waitOf(px, out({ market: m, pick: pick({ market: m }) }), 'BLITZ', at, true);
async function buyOne(e, waits) {
  e.st.waits = []; e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; e.st.day.trades = 0;
  for (const w of waits) e.addWaits([w]);
  e.setPx(993.5); await e.checkWaits(Date.now() + MIN);
  e.setPx(995.2); const r = await e.checkWaits(Date.now() + 2 * MIN);
  return { r, pos: e.st.positions[0] };
}

test('엔진: 두 번째 다른 회의 작전 → 사면 ×1.5 · 꼬리표 pos.ai.dwx · 말 한 줄 · 같은 회의·혼자 작전은 ×1 · 다음 작전에 안 붙음', async () => {
  reset();
  const { e, said } = await engine(1000), T = Date.now();
  const one = await buyOne(e, [mk(T)]); assert.equal(one.r, 'buy'); const c1 = one.pos.cost; assert.equal(one.pos.ai?.dwx, undefined, '혼자 작전');
  e.addWaits([mk(T - 5 * MIN)]); e.addWaits([mk(T)]); assert.equal(e.st.waits.length, 1, '예전처럼 새 작전 하나만 남김'); assert.equal(e.st.waits[0].dwx, 1);
  said.length = 0;
  const two = await buyOne(e, [mk(T - 5 * MIN), mk(T)]); assert.equal(two.r, 'buy');
  assert.ok(Math.abs(two.pos.cost / c1 - 1.5) < 0.01, `×1.5 (${c1} → ${two.pos.cost})`);
  assert.equal(two.pos.ai.dwx, 1); assert.equal(two.pos.ai.dwk, 1.5); assert.ok(said.some(t => /^⏳⏳ 에이: 작전 두 번 겹침 → ×1\.5/.test(t)), said.join('\n'));
  assert.equal(e.st.waits.length, 0, '산 작전은 사라짐 (꼬리표도 같이)');
  const after = await buyOne(e, [mk(T + 10 * MIN)]); assert.ok(Math.abs(after.pos.cost / c1 - 1) < 0.01, '다음 혼자 작전은 ×1'); assert.equal(after.pos.ai?.dwx, undefined);
  const same = await buyOne(e, [mk(T - MIN), mk(T)]); assert.ok(Math.abs(same.pos.cost / c1 - 1) < 0.01, '같은 회의(3분 안)는 ×1');
  // ⚙ 끔: 예전 그대로
  e.cfg.dupWait = 'off'; const off = await buyOne(e, [mk(T - 5 * MIN), mk(T)]); assert.ok(Math.abs(off.pos.cost / c1 - 1) < 0.01); assert.equal(off.pos.ai?.dwx, undefined); e.cfg.dupWait = 'live';
  // 3일 쉼: ×1 · 꼬리표만 (그림자 비교용)
  S.save(D.DWX.st, { rest: { until: Date.now() + DAY, at: Date.now() } }); D._dwReset();
  const rs = await buyOne(e, [mk(T - 5 * MIN), mk(T)]); assert.ok(Math.abs(rs.pos.cost / c1 - 1) < 0.01, '쉼 = ×1'); assert.equal(rs.pos.ai.dwx, 1); assert.equal(rs.pos.ai.dwk, 1); assert.equal(rs.pos.ai.dww, 1.5);
  reset();
  // 한 코인 한도: 크기가 이미 한도면 ×1 (줄이지도 않음)
  e.recheck = async () => e.propose(res({ via: 'wait', guard: { size_multiplier: 1, premortem: '' } }));
  const full1 = await buyOne(e, [mk(T)]), full2 = await buyOne(e, [mk(T - 5 * MIN), mk(T)]);
  assert.ok(Math.abs(full2.pos.cost - full1.pos.cost) / full1.pos.cost < 0.01, '한도 꽉 참 → ×1'); assert.equal(full2.pos.ai.dwk, 1);
  assert.ok(full2.pos.cost <= e.cfg.capitalKRW * e.cfg.maxPositionPct / 100 * 1.001, `한 코인 한도 안 (${full2.pos.cost})`);
});

test('엔진: 결재 기다리는 카드도 바로 ×1.5 (카드 글에 표시 · 승인 때 두 번 안 키움) · 작전 전부터 있던 다른 카드엔 안 붙음 · 저장 뒤에도 꼬리표', async () => {
  reset();
  const { e } = await engine(1000, { style: 'swing', mode: 'dry' });
  const T = Date.now();
  // 카드만 만들고 사지 않는 재확인 (결재 대기 흉내)
  const card = (krw = 100000) => ({ id: 'c' + Math.random(), market: 'KRW-AAA', name: '에이', price: 995, krw, stopPct: 1, targetPct: 2, sizeK: 0.6, status: 'blocked', humanQA: [{ q: '에이 100,000원 매수', askedAt: new Date().toISOString() }] });
  e.recheck = async () => { e.st.pending = card(); return 'buy'; };
  e.st.waits = []; e.addWaits([mk(T - 5 * MIN)]); e.addWaits([mk(T)]);
  const w = e.st.waits[0]; assert.equal(w.dwx, 1);
  assert.equal(JSON.parse(JSON.stringify(e.st.waits))[0].dwx, 1, '저장해도 꼬리표 그대로 (다시 켜도)');
  await e.waitHit(w, 995, Date.now());
  const pd = e.st.pending; assert.equal(pd.krw, 150000); assert.equal(pd.dwDone, 1); assert.equal(pd.ai.dwx, 1); assert.match(pd.humanQA[0].q, /⏳⏳ 겹침 ×1\.5 \(150,000원\)$/);
  e.dwCur = w; await e.approveNow('승인').catch(() => {}); e.dwCur = null; // 승인 때 다시 안 키움 (dwDone)
  assert.equal(pd.krw, 150000);
  // 작전 전부터 있던 같은 코인 카드: waitHit 은 'busy' 로 돌아가고 카드는 그대로
  const old = card(); e.st.pending = old; e.st.waits = [w];
  assert.equal(await e.waitHit(w, 995, Date.now()), 'busy'); assert.equal(old.krw, 100000); assert.equal(old.dwDone, undefined);
  assert.equal(D.dwFor(w, old, old), false); assert.equal(D.dwFor({ market: 'KRW-AAA' }, card()), false, '꼬리표 없는 작전');
});

test('폰 보기: 서버 대기 목록 dwx → 폰 · 한 줄 요약 · 화면 줄', () => {
  const now = Date.now(), ws = waitsOf([W({ setAt: now, expiresAt: now + 10 * MIN, dwx: 1, dropPct: 1 }), W({ market: 'KRW-BBB', setAt: now, expiresAt: now + 10 * MIN })], { now });
  assert.equal(ws[0].dwx, 1); assert.equal(ws[1].dwx, undefined);
  assert.equal(waitIn(ws[0]).dwx, 1); assert.equal(D.dwTag(waitIn(ws[0])), ' ⏳⏳ 겹침 ×1.5');
  const x = D.dwIn({ ph: 'rest', n: 6, s: -2.5, u: Date.parse('2026-12-24T00:00:00Z'), ln: 7, d: -1234, junk: 'x' }); assert.equal(x.junk, undefined);
  assert.equal(D.dwLine(x), '⏳⏳ 작전 겹침 ×1.5: 쉼 (×1) ~12/24 · 최근 6건 합 -2.50% · ×1.5−×1 차이 7건 -1,234원');
  const m = read('app/js/main.js'); assert.match(m, /dwTag\(w, dwPh\)/); assert.match(m, /dwLine\(dx\)/);
  assert.match(read('app/js/srvhost.js'), /dwx: \(\(\) => \{ try \{ return dwSum\(/); assert.match(read('app/js/viewer.js'), /st\.dwx = dwIn\(M\.dwx\)/);
});

test('⚙ dupWait 네 곳 · 한 번 옮기기 · 💾 · 📋 · SW · README · 고정 파일 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.dupWait, 'live'); assert.equal(S.DEFAULT_SETTINGS.dwV1, 1);
  const f = U.FIELDS.dupWait; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="dupWait"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.dupWait\.value = c\.dupWait === 'off' \? 'off' : 'live'/); assert.match(m, /c\.dupWait = f\.elements\.dupWait\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.dwMigrate(store), true); assert.equal(JSON.parse(ls.get('pt.settings')).dupWait, 'live'); assert.equal(S.dwMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ dupWait: 'off' })); S.dwMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).dupWait, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.dwFixS({ dupWait: 'x' }), { dupWait: 'live', dwV1: 1 }); assert.match(read('app/js/backup.js'), /if \(!\(o\.dwV1 >= 1\)\) dwFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('dupWaitSt') && B.LEVER_KEYS.includes('dupWaitLog'));
  const ln = PB.pbLanes().find(l => l.id === 'dupWait'); assert.equal(ln.set, 'dupWait'); assert.equal(ln.state({ cfg: cfg0(), now: Date.now() }), 'live'); assert.equal(ln.state({ cfg: cfg0({ dupWait: 'off' }), now: Date.now() }), 'off');
  assert.match(read('app/sw.js'), /'js\/dupwait\.js'/);
  const Rd = read('app/README.md'); assert.match(Rd, /\n## v228\.\d+ ⏳⏳ 같은 코인 작전 겹치면 ×1\.5/);
  assert.doesNotMatch(read('app/js/dupwait.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js']) assert.ok(!/dupwait|dupWait|dwx\b/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/dupwait\.js'\)\.then\(m => m\.dwInstall\(Engine\)\)/);
});
