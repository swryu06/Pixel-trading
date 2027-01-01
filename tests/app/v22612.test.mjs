// v226.12: 🗳 다수결 크기 조절 + ⚖ 갈리면 AI로 (그림자 먼저 · votesize.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const V = await import('../../app/js/votesize.js');
const C = await import('../../app/js/consensus.js');
const R = await import('../../app/js/risk.js');
const L = await import('../../app/js/levers.js');
const read = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('배수 표: 6명 · 표 낸 직원이 적으면 비례 · 표 모자람·숫자 없음 → 안 바꿈', () => {
  const x = (k, nv) => V.vsMult({ k, nv })?.x ?? null;
  assert.equal(x(6, 6), 1.2, '6/6 전원 찬성');
  assert.equal(x(7, 7), 1.2, '7명(하준 포함) 전원');
  assert.equal(x(5, 6), 1.15); assert.equal(x(6, 7), 1.15, '6/7 = 5.14/6');
  assert.equal(x(4, 6), 1); assert.equal(x(3, 6), 1);
  assert.equal(x(2, 6), 0.7); assert.equal(x(0, 6), 0.7);
  assert.equal(x(5, 5), 1.15, '5명만 표 · 전원 찬성 → 6명 아니라 ×1.15');
  assert.equal(x(4, 5), 1, '4/5 = 4.8/6'); assert.equal(x(2, 5), 1, '2/5 = 2.4/6'); assert.equal(x(1, 3), 0.7, '1/3 = 2/6');
  assert.equal(x(3, 3), 1.15); assert.equal(x(2, 2), null, '표 낸 직원 3명 미만');
  for (const bad of [null, undefined, {}, { k: NaN, nv: 6 }, { k: 3, nv: NaN }, { k: 7, nv: 6 }, { k: -1, nv: 6 }]) assert.equal(V.vsMult(bad), null, JSON.stringify(bad));
});

test('표 = 합의실 정의 (숫자 > 0 찬성 · 0 은 표 안 냄) · 점수판 줄 cnK·cnV', () => {
  const c = C.csVote(null, [0.5, 1, 0, -1, 2, 0, 1]);
  assert.deepEqual(V.voteOf(c), { k: 4, nv: 5 });
  assert.equal(c.k, 4, 'k 는 consensus.js 그대로');
  assert.deepEqual(V.voteOf({ cnK: 5, cnV: 6 }), { k: 5, nv: 6 });
  assert.equal(V.voteOf({ cnK: 5 }), null, 'cnV 없음 (예전 줄) → 안 바꿈');
  assert.equal(V.voteOf(null), null); assert.equal(V.voteOf({ dirs: [1, NaN] }), null);
  assert.match(read('app/js/agents.js'), /b\.cnV = c\.dirs\.filter\(x => x !== 0\)\.length/);
});

test('크기 한도: sizePlan 그대로 · 키워도 배수 ≤ max(지금, 1) · 한 종목 한도 · 최소 주문이면 그대로', () => {
  const cfg = { riskPerTradePct: 1, maxPositionPct: 10, feePct: 0.04, slippagePct: 0.05, minSizePct: 50 };
  const szIn = { price: 1000, plan: { stop_price: 990, target_price: 1020 }, atrPct: 0.5, cfg, equity: 1e6, cash: 1e6, guardMult: 0.6, scalp: true };
  const at = k => { const gm = Math.min(szIn.guardMult * k, Math.max(szIn.guardMult, 1)), a = R.sizePlan({ ...szIn, guardMult: gm, ...(k < 1 ? { floorMult: k } : {}) }); return a.reject ? null : a; };
  const base = R.sizePlan(szIn).krw, up = V.vsFit(1.15, base, at);
  assert.ok(up.krwN > base && up.krwN <= Math.floor(base * 1.15), `${base} → ${up.krwN}`);
  assert.ok(up.krwN <= 1e6 * cfg.maxPositionPct / 100, '한 종목 한도');
  const full = { ...szIn, guardMult: 1 }, b1 = R.sizePlan(full).krw;
  const at1 = k => { const gm = Math.min(full.guardMult * k, Math.max(full.guardMult, 1)); const a = R.sizePlan({ ...full, guardMult: gm }); return a.reject ? null : a; };
  assert.deepEqual(V.vsFit(1.2, b1, at1), { krwN: b1, r: 1, sz: null }, '이미 ×1 이면 안 키움 (한도 위로 안 감)');
  const dn = V.vsFit(0.7, base, at); assert.ok(dn.krwN <= base && dn.r <= 1);
  assert.deepEqual(V.vsFit(0.7, 6000, () => null), { krwN: 6000, r: 1, sz: null }, '최소 주문 거절 → 그대로');
  assert.deepEqual(V.vsFit(NaN, 6000, at), { krwN: 6000, r: 1, sz: null });
  assert.deepEqual(V.vsFit(1.15, 0, at), { krwN: 0, r: 1, sz: null });
});

test('그림자: 실제 크기·주문 그대로 (sz 없음 · live 없음) · 증명돼도 ⚙ 그림자면 그대로 · 끔이면 기록도 없음', () => {
  mem.clear();
  const at = k => ({ krw: Math.floor(100000 * k), stopPct: 1 });
  const eng = cfg => ({ cfg, log() {} });
  const sh = V.methods.vsFor.call(eng({}), { cnK: 6, cnV: 6 }, 100000, at);
  assert.equal(sh.live, false); assert.equal(sh.sz, null); assert.deepEqual(sh.rec, { x: 1.2, k: 6, nv: 6, r: 1.2 });
  S.save(V.VS.stKey, { a: { on: true }, b: { on: true } });
  const sh2 = V.methods.vsFor.call(eng({ voteSize: 'shadow' }), { cnK: 6, cnV: 6 }, 100000, at);
  assert.equal(sh2.live, false); assert.equal(sh2.sz, null, '증명돼도 그림자면 크기 그대로');
  const live = V.methods.vsFor.call(eng({ voteSize: 'auto' }), { cnK: 1, cnV: 6 }, 100000, at);
  assert.equal(live.live, true); assert.equal(live.sz.krw, 70000); assert.equal(live.rec.live, 1);
  assert.equal(V.methods.vsFor.call(eng({ voteSize: 'off' }), { cnK: 6, cnV: 6 }, 100000, at), null);
  assert.equal(V.methods.vsFor.call(eng({}), { cnK: 6 }, 100000, at), null, '합의 없음 → 아무것도 안 함');
  assert.equal(V.methods.vsFor.call(eng({}), null, 100000, at), null);
  assert.equal(V.escLive({}), false, '⚖ 기본 그림자 → 증명돼도 AI 안 부름');
  assert.equal(V.escLive({ voteEsc: 'auto' }), true);
  assert.equal(V.vsMode({}), 'shadow'); assert.equal(V.escMode({}), 'shadow'); assert.equal(S.DEFAULT_SETTINGS.voteSize, 'live'); assert.equal(S.DEFAULT_SETTINGS.voteEsc, 'shadow');
  const e = read('app/js/engine.js');
  assert.match(e, /if \(vsR\?\.live && vsR\.sz\) \{ Object\.assign\(sz, vsR\.sz\); mult \*= vsR\.rec\.r; multWhy\.push\(vsR\.why\); \}/, '실제 금액은 실전일 때만 바뀜');
  assert.match(e, /!probe && !scoutPos && !res\.bigIn && !res\.extra && !res\.sizeX && res\.ace\?\.decision === 'BUY'/, '승우가 산 보통 매수만');
  assert.match(e, /\.\.\.\(vsR\?\.rec \? \{ vs: vsR\.rec \} : \{\}\)/); assert.match(e, /\.\.\.\(pos\.vs \? \{ vs: pos\.vs \} : \{\}\)/);
  const a = read('app/js/agents.js');
  assert.match(a, /const skipC = skip0 && !vsUp, skip = skipC \|\| !!ksA;/, '⚖ 그림자: 코드 판정 그대로 (AI 안 부름)');
  assert.match(a, /vsUp = !!vsE && \(\(\) => \{ try \{ return escUp\(vsE, ctx\.cfg\); \}/);
  mem.clear();
});

test('⚖ 갈림 정의: 코드 매수 + 찬성 ≤ 2/6 · 코드 보류 + 도현 BUY + 찬성 ≥ 5/6 · 그 밖·표 모자람 → 없음', () => {
  const B = { decision: 'BUY' }, H = { decision: 'HOLD' }, zb = { verdict: 'BUY' }, zh = { verdict: 'HOLD' };
  assert.equal(V.escOf(B, zb, { k: 2, nv: 6 }), 'buyLo');
  assert.equal(V.escOf(B, zb, { k: 1, nv: 3 }), 'buyLo');
  assert.equal(V.escOf(B, zb, { k: 3, nv: 6 }), null);
  assert.equal(V.escOf(H, zb, { k: 5, nv: 6 }), 'holdHi');
  assert.equal(V.escOf(H, zh, { k: 6, nv: 6 }), null, '도현도 보류면 갈림 아님');
  assert.equal(V.escOf(H, zb, { k: 4, nv: 6 }), null);
  assert.equal(V.escOf(B, zb, { k: 0, nv: 2 }), null, '표 낸 직원 3명 미만');
  assert.equal(V.escOf(null, zb, { k: 0, nv: 6 }), null); assert.equal(V.escOf(B, zb, null), null); assert.equal(V.escOf(B, zb, { k: NaN, nv: 6 }), null);
  const now = Date.parse('2026-12-20T03:00:00Z');
  const R7 = V.escRate([{ at: now - 3600e3, e: 'buyLo' }, { at: now - 7200e3, e: 0 }, { at: now - 86400e3 - 5, e: 'holdHi' }, { at: now - 30 * 86400e3, e: 'buyLo' }], 50, now);
  assert.equal(R7.n, 3); assert.equal(R7.e, 2); assert.equal(R7.days, 2); assert.equal(R7.perDay, 0.5, 'AI 부를 것 = buyLo 만'); assert.equal(R7.krwDay, 25);
});

const tr = (day, market, pct, r, o = {}) => ({ at: `${day}T03:00:00.000Z`, market, pct, pnl: Math.round(pct * 1000), vs: { x: r > 1 ? 1.15 : 0.7, k: 5, nv: 6, r }, ...o });
const days = n => Array.from({ length: n }, (_, i) => new Date(Date.parse('2026-11-01T00:00:00Z') + i * 86400e3).toISOString().slice(0, 10));
test('🗳 증명: 날짜·거래 수 · t ≥ 묶음 기준 · 앞뒤 절반 · 한 코인·하루 몰림 거름 · 비용 뺀 손익', () => {
  const D = days(12), coins = ['A', 'B', 'C', 'D'];
  const good = D.flatMap((d, i) => [0, 1, 2].map(j => tr(d, coins[(i + j) % 4], 1 + 0.1 * ((i + j) % 3), 1.15)));
  const P = V.vsProof(good);
  assert.equal(P.n, 36); assert.equal(P.B, 12); assert.ok(P.m > 0 && P.t >= P.crit, JSON.stringify(P)); assert.ok(P.robust); assert.equal(P.ok, true);
  assert.equal(P.nudge - P.base, P.krw, '조절했다면 − 실제 = 차이');
  assert.equal(V.vsProof(good.slice(0, 20)).ok, false, '거래 모자람');
  // 한 코인 몰림: 한 코인만 크게 벌고 나머지는 조금 잃음
  const one = D.flatMap((d, i) => [tr(d, 'A', 20 + (i % 3), 1.15), tr(d, 'B', -2.5 - 0.1 * (i % 2), 1.15), tr(d, 'C', -2.5, 1.15)]);
  const P1 = V.vsProof(one); assert.equal(P1.robust, false); assert.equal(P1.ok, false);
  // 손해: 키우면 더 잃음
  assert.equal(V.vsProof(good.map(t => ({ ...t, pct: -t.pct, pnl: -t.pnl }))).ok, false);
  // r = 1 (한도로 같은 금액) · 정리 거래 · 숫자 없음은 안 셈
  assert.equal(V.vsProof([tr(D[0], 'A', 1, 1), tr(D[0], 'A', 1, 1.15, { gone: 1 }), { at: 'x', vs: { r: 1.15 } }, tr(D[0], 'A', NaN, 1.15)]).n, 0);
  // 실전 기록(live): 손익은 조절된 금액 기준 → 기준 금액 = 손익 ÷ r
  const lv = V.vsDelta(tr(D[0], 'A', 1, 1.15, { pnl: 1150, vs: { r: 1.15, live: 1 } }));
  assert.equal(lv.base, 1000); assert.equal(lv.nudge, 1150);
});

test('⚖ 증명: 갈린 코드 매수가 안 갈린 것보다 나쁨 (t ≤ −2 · 몰림 거름) · 하루 한 번 2번 연속 · 풀리면 끔', () => {
  const D = days(10), coins = ['A', 'B', 'C', 'D', 'E'];
  const T = [];
  D.forEach((d, i) => { for (let j = 0; j < 2; j++) T.push({ at: `${d}T0${j}:00:00.000Z`, market: coins[(i + j) % 5], pct: -1 - 0.2 * ((i + j) % 3), pnl: -100, vsE: 1 }); for (let j = 0; j < 2; j++) T.push({ at: `${d}T1${j}:00:00.000Z`, market: coins[(i + j + 1) % 5], pct: 0.5 + 0.2 * ((i + j) % 3), pnl: 50, vsE: 0 }); });
  const P = V.escProof(T); assert.equal(P.nS, 20); assert.equal(P.nN, 20); assert.ok(P.t <= -2 && P.robust && P.ok, JSON.stringify(P));
  assert.equal(V.escProof(T.map(t => (t.vsE === 1 ? { ...t, pct: 1 } : t))).ok, false, '갈린 쪽이 더 나으면 아님');
  assert.equal(V.escProof(T.slice(0, 12)).ok, false, '표본 모자람');
  // 하루 한 번 · 2번 연속
  const at = d => Date.parse(`${d}T05:00:00Z`);
  let s = {}; let r = V.vsStep(s, T, at('2026-11-12')); s = r.s; assert.equal(s.b.on, false); assert.equal(s.b.up, 1);
  r = V.vsStep(s, T, at('2026-11-12') + 3600e3); assert.equal(r.s.b.up, 1, '같은 날 다시 안 셈'); s = r.s;
  r = V.vsStep(s, T, at('2026-11-13')); s = r.s; assert.equal(s.b.on, true); assert.ok(r.changes.some(c => c.dev === 'esc' && c.kind === 'on'));
  assert.match(V.vsChangeText(r.changes.find(c => c.dev === 'esc')), /⚖ 갈리면 AI로 증명됨/);
  r = V.vsStep(s, [], at('2026-11-14')); assert.equal(r.s.b.on, false); assert.equal(r.s.b.cut, '2026-11-13', '풀리면 끄고 그 뒤 날짜로만');
  assert.equal(s.a.on, false, '🗳 은 따로 (근거 없음)');
});

test('NaN·합의 없음 → 아무것도 안 함 · 카드 · 장치 줄 · ⚙ · SW · README', () => {
  mem.clear();
  assert.equal(V.vsText(null), ''); assert.equal(V.vsText(V.vsMult({ k: 5, nv: 6 })), '🗳 5/6 찬성 → 크기 ×1.15 (그림자)');
  assert.equal(V.vsText(V.vsMult({ k: 1, nv: 6 }), true), '🗳 1/6 찬성 → 크기 ×0.7 (적용)');
  const html = V.vsCardHtml({}, Date.now(), { trades: [], escs: [] });
  assert.match(html, /🗳 다수결 크기<\/b> · 그림자/); assert.match(html, /⚖ 갈리면 AI로<\/b> · 안 씀 \(승우 AI로만이라/); assert.match(V.vsCardHtml({ aceCode: true }, Date.now(), { trades: [], escs: [] }), /⚖ 갈리면 AI로<\/b> · 그림자/); assert.match(html, /약 0원\/일/); // 🧠 v226.17 묶음: 승우 AI로만(기본)이면 안 씀
  assert.equal(V.methods.vsTick.call({ cfg: { voteSize: 'off', voteEsc: 'off' } }), null);
  const rows = L.leverRows({}); const vs = rows.find(r => r.key === 'voteSize'), ve = rows.find(r => r.key === 'voteEsc');
  assert.equal(vs.state, 'shadow'); assert.equal(vs.kind, 'size'); assert.equal(vs.fam, true, '📋 묶음'); assert.equal(ve.state, 'off', '🧠 v226.17 묶음: 승우 AI로만(기본)이면 ⚖ 안 씀'); assert.equal(L.leverRows({ aceCode: true }).find(r => r.key === 'voteEsc').state, 'shadow'); assert.ok(!vs.err && !ve.err);
  assert.equal(L.leverRows({ voteSize: 'auto' }).find(r => r.key === 'voteSize').state, 'wait');
  assert.match(read('app/index.html'), /<select name="voteSize"><option value="live">/); assert.match(read('app/index.html'), /<select name="voteEsc"><option value="shadow">/);
  assert.match(read('app/js/main.js'), /c\.voteSize = VZ_MODES\.includes\(v\) \? v : 'shadow'/); assert.match(read('app/js/main.js'), /vsCardHtml\(engine\.cfg, Date\.now\(\)\)/);
  assert.match(read('app/js/agents.js'), /\{ t: '🗳 다수결', body: vsL \}/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228\.262';$/m); assert.match(sw, /'js\/votesize\.js'/);
  assert.match(read('app/README.md'), /v226\.12: 다수결 크기 조절/);
});

// ── 🔧 v226.12 검사 고침 ─────────────────────────────────────────────────
test('검사 1·2: 키우기는 따로 증명된 줄이기·✖ 조합 뒤엔 안 함 · 계획 크기 몫까지만 (한도 위로 안 감) · note 아닌 실제 배수 말함', () => {
  const e = read('app/js/engine.js');
  assert.match(e, /const vsNoUp = riskShrink \|\| cx\?\.x > 1 \|\| !!\(res\.gray \|\| res\.lr \|\| res\.evIn \|\| res\.cbIn \|\| res\.pkIn\)/);
  assert.match(e, /if \(k > 1 && vsNoUp\) return null;/);
  assert.match(e, /Math\.max\(szIn\.guardMult, 1 \/ planK\)/);
  // 같은 계산을 sizePlan 으로: 🎯 시험 ×0.5 (riskShrink) → 6/6 이어도 그대로 · 계획 size_pct 50 · 승우 ×1 → ×1.2 까지 (손실 한도 안)
  const cfg = { riskPerTradePct: 1, maxPositionPct: 30, feePct: 0.04, slippagePct: 0.05, minSizePct: 10 };
  const mk = (gm, sp, noUp) => { const szIn = { price: 1000, plan: { stop_price: 990, target_price: 1020, size_pct: sp }, atrPct: 0.5, cfg, equity: 1e6, cash: 1e6, guardMult: gm, scalp: true }, planK = Math.min(1, Math.max(0.25, (sp || 100) / 100));
    const at = k => { if (k > 1 && noUp) return null; const g = Math.min(szIn.guardMult * k, Math.max(szIn.guardMult, 1 / planK)), a = R.sizePlan({ ...szIn, guardMult: g }); return a.reject ? null : a; };
    return { base: R.sizePlan(szIn), at }; };
  const cut = mk(0.5, 100, true); assert.equal(V.vsFit(1.2, cut.base.krw, cut.at).r, 1, '증명된 ×0.5 를 되돌리지 않음');
  const half = mk(1, 50, false), f = V.vsFit(1.2, half.base.krw, half.at), full = mk(1, 100, false).base;
  assert.ok(f.r > 1 && f.krwN <= full.krw, `${half.base.krw} → ${f.krwN} ≤ ${full.krw}`);
  assert.ok(f.sz.maxLossKRW <= full.maxLossKRW, '손실 한도 안');
  const fl = mk(1, 100, false); assert.equal(V.vsFit(1.2, fl.base.krw, fl.at).r, 1, '이미 손실·한 종목 한도 꽉 참 → ×1');
  const d = mk(0.5, 100, true), dn = V.vsFit(0.7, d.base.krw, d.at); assert.ok(dn.r < 1, '줄이기(×0.7)는 그대로 됨');
  // maxLossKRW 를 맞춘 금액으로
  const capd = V.vsFit(1.15, 100000, () => ({ krw: 200000, maxLossKRW: 4000 })); assert.equal(capd.krwN, 115000); assert.equal(capd.sz.maxLossKRW, 2300);
  // 실제 배수 말하기
  const at = k => ({ krw: Math.floor(100000 * Math.min(k, 1)), stopPct: 1 });
  const r = V.methods.vsFor.call({ cfg: {} }, { cnK: 6, cnV: 6 }, 100000, at);
  assert.equal(r.rec.r, 1); assert.match(r.say, /×1 \(×1\.2 못 씀: 한도·위험 줄이기\) \(그림자\)/);
  assert.match(e, /if \(vsR\?\.say\) this\.log\?\.\(/);
});

test('검사 3: ⚖ 실전으로 AI 에게 넘기는 건 증명한 buyLo 만 · holdHi 는 늘 기록만 · AI 가 다시 본 매수는 vsE 2 (증명엔 안 섞음)', () => {
  mem.clear();
  S.save(V.VS.stKey, { b: { on: true } });
  assert.equal(V.escUp('buyLo', { voteEsc: 'auto' }), true);
  assert.equal(V.escUp('holdHi', { voteEsc: 'auto' }), false, 'holdHi 는 증명 안 됨 → AI 안 부름');
  assert.equal(V.escUp('buyLo', {}), false, '그림자');
  assert.equal(V.escUp(null, { voteEsc: 'auto' }), false);
  const a = read('app/js/agents.js');
  assert.match(a, /else if \(vsUp && vsE === 'buyLo'\) out\.vsE = 2;/);
  assert.equal((read('app/js/engine.js').match(/\[0, 1, 2\]\.includes\((res|p|pos)\.vsE\)/g) || []).length, 3, '계획 → 보유 → 거래로 vsE 2 도 옮김');
  const T = [{ at: '2026-11-01T03:00:00.000Z', market: 'A', pct: 1, pnl: 10, vsE: 2 }];
  assert.equal(V.escProof(T).nS, 0); assert.equal(V.escProof(T).nN, 0);
  assert.match(V.vsCardHtml({}, Date.now(), { trades: T, escs: [] }), /AI가 다시 보고 산 것 1번 1%/);
  mem.clear();
});

test('검사 4: 증명·성적표는 지금 방식(cfg.mode) 거래만', () => {
  const D = days(12), coins = ['A', 'B', 'C', 'D'];
  const good = D.flatMap((d, i) => [0, 1, 2].map(j => tr(d, coins[(i + j) % 4], 1 + 0.1 * ((i + j) % 3), 1.15, { mode: 'dry' })));
  assert.equal(V.vsProof(good, null, 'dry').ok, true); assert.equal(V.vsProof(good, null, 'live').n, 0, '모의 거래는 실전 증명에 안 섞임');
  const E = [{ at: '2026-11-01T03:00:00.000Z', market: 'A', pct: -1, pnl: -10, vsE: 1, mode: 'dry' }];
  assert.equal(V.escProof(E, null, 'live').nS, 0); assert.equal(V.escProof(E, null, 'dry').nS, 1);
  const r = V.vsStep({}, good, Date.parse('2026-11-14T05:00:00Z'), 'live'); assert.equal(r.s.a.look.n, 0);
  assert.match(V.vsCardHtml({ mode: 'live' }, Date.now(), { trades: good, escs: [] }), /거래 0\/30/);
  assert.match(read('app/js/votesize.js'), /vsStep\(s0, load\('journal', \[\]\) \|\| \[\], now, this\.cfg\?\.mode \|\| null\)/);
});

test('검사 6: 승우 한 번 값 = aicost ÷ aicache n (같은 날) · 없으면 60원', () => {
  mem.clear();
  assert.equal(V.aceKrw(), 60);
  S.save('aicache', { '2026-12-01': { ACE: { n: 10, krw: 30 } }, '2026-12-02': { ACE: { n: 5 } } });
  S.save('aicost', { '2026-12-01': { ACE: 500 }, '2026-12-02': { ACE: 400 } });
  assert.equal(V.aceKrw(), 60, '(500 + 400) ÷ 15');
  S.save('aicost', { '2026-12-01': { ACE: 1000 } }); assert.equal(V.aceKrw(), 100, 'aicost 없는 날은 안 셈');
  mem.clear();
});
