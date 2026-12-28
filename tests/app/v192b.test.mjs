// 🔧 v192.1 다인이 정식 🧮 규칙 전에도 일함 (임시 규칙) · 못 볼 때 정확한 이유 · 콘솔 한 줄 한 번
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const Z = await import('../../app/js/zenoff.js');
const A = await import('../../app/js/agents.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-12-01T03:00:00Z'), H = 3600e3;
const reset = () => { mem.clear(); N.numStatsReset(); I.provReset(); };
// 점수판 TEAM 줄 n개 (61분 간격 · 문턱 위) · 거래대금 낮으면 손해 (뚜렷한 관계)
const rows = n => Array.from({ length: n }, (_, i) => {
  const valX = 0.2 + (i % 10) * 0.3, xr = valX < 0.9 ? -1.2 + (i % 3) * 0.1 : 0.8 + (i % 3) * 0.1;
  return { src: 'TEAM', at: new Date(T0 + i * 61 * 60e3).toISOString(), market: `KRW-C${i % 7}`, total: 3, needBase: 1, xr, rk: { valX } };
});
const tbl = o => ({ ...Object.fromEntries(N.CATALOG.map(d => [d.key, null])), ...o });
const self = (cfg = {}) => ({ cfg: { inspectPanel: 'auto', style: 'scalp', zenOff: true, inspTerr: false, ...cfg }, reMemo: () => null });
const snapOf = (sf = {}, book = { spreadPct: 0.05 }) => ({ at: T0, market: {}, picks: [{ market: 'KRW-ETH', name: '이더리움', sf: { ret15m: 0.5, value5mVsAvg: 1.5, m5: { rsi14: 55 }, ...sf }, book }] });
const B = { market: 'KRW-ETH', name: '이더리움', parts: {} };

test('🧮 기록이 거의 없으면 미리 정한 임시 규칙 (안 사기 쪽 · pv 0 · tmp)', () => {
  reset();
  const c = I.provCal([], T0);
  assert.equal(c.pv, 0); assert.equal(c.tmp, 1); assert.equal(c.nData, 0);
  assert.ok(c.rules.length >= 5 && c.rules.every(r => r.prior && r.side === 'con' && I.ownerOf(r)), '주인 있는 안 사기 규칙');
  for (const k of ['spread', 'valX', 'rsi', 'btc15']) assert.ok(c.rules.some(r => r.metric === k), k);
});

test('🧮 기록이 조금(30건↑) 있으면 낮은 기준으로 맞춘 규칙 + 모자란 건 미리 정한 규칙', () => {
  reset();
  const list = rows(80), c = I.provCal(list, T0 + 100 * H);
  assert.ok(c.nAbove >= 30 && c.nAbove < N.CAL.needN, `n ${c.nAbove}`);
  assert.ok(c.nData > 0, '기록에서 맞춘 규칙');
  const d = c.rules.filter(r => !r.prior);
  assert.ok(d.some(r => r.metric === 'valX'), '거래대금 규칙은 기록에서');
  assert.ok(d.every(r => r.k > 0 && r.k <= I.PROV.kData), '기록 규칙은 기록 수만큼만 믿음 (최대 0.45)');
  assert.equal(c.rules.filter(r => r.id === 'valX_lo').length, 1, '같은 규칙 하나만');
  assert.equal(N.loadCal(), null, '임시 규칙은 저장 안 함 (정식 규칙 자리 그대로)');
});

test('🧮 임시 규칙 판정: 확실한 안 사기만 (차이 0.5↑) · 🪝 대기 없음 · 절대 확실 아님', () => {
  reset();
  const c = I.provCal([], T0);
  assert.equal(I.inspect(tbl({ spread: 0.9 }), c).v, 'N', '호가 차이 넓음 → 안 사기');
  assert.equal(I.inspect(tbl({ rsi: 90 }), c).v, 'N', '🏔 과열도 대기 아닌 안 사기');
  assert.equal(I.inspect(tbl({ spread: 0.05, rsi: 50, valX: 1.5 }), c).v, 'B', '뻔한 위험 없으면 통과');
  const weak = { ...c, rules: [{ id: 'valX_lo', metric: 'valX', op: '<=', thr: 0.4, side: 'con', contrast: -0.3, t: -2 }] };
  const r = I.inspect(tbl({ valX: 0.3 }), weak);
  assert.ok(r.C > 0.25 && r.C < 0.5); assert.equal(r.v, 'B', '정식이면 막을 차이(0.25↑)라도 임시면 통과');
  assert.equal(I.inspect(tbl({ valX: 0.3 }), { ...weak, tmp: undefined, pv: 1 }).v, 'N');
  assert.equal(Z.zoSure({ v: 'B', P: 3, C: 0, tmp: 1 }), false, '임시 규칙은 확실 없음');
  assert.equal(Z.zoSure({ v: 'B', P: 3, C: 0 }), true);
});

test('🔍 도현 빼기 회의: 정식 규칙 없어도 다인이 판정 (🧮 임시 규칙 표시 · 증명 자료엔 안 섞임)', () => {
  reset();
  const s = self(), x = I.methods.inspPre.call(s, B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0);
  assert.ok(x && !x.none, '판정함');
  assert.equal(x.act, 'N'); assert.equal(x.ip.tmp, 1); assert.equal(x.ip.pv, 0); assert.equal(x.live, false);
  assert.match(x.line, /🧮 임시 규칙\(기록 0\/90\)/);
  assert.equal(x.rec.tmp, 1);
  assert.ok(x.note.sections[0].items.some(i => /🧮 임시 규칙/.test(i.t)));
  const n = Z.auditNote([{ ...x.rec, at: T0 }]);
  assert.ok(n.sections[0].items.some(i => /🧮 임시 규칙/.test(i.t)) && /🧮 임시/.test(n.sections[0].h), '판정 노트에 임시');
  // 기록 줄 (같은 판정 객체) · ipRows 는 pv ≥ 1 만 → 증명·무게에 안 섞임
  const ip = I.methods.inspPrep.call(s, { market: 'KRW-ETH' }, snapOf(), T0);
  assert.equal(typeof ip, 'function');
  const tm = { src: 'TEAM', at: new Date(T0).toISOString(), market: 'KRW-ETH', total: 3, needBase: 1, xr: -1, ip: x.ip };
  assert.equal(I.ipRows([tm]).length, 0);
  // 도현 빼기 회의가 아니면 예전 그대로 (규칙 전 → null)
  reset();
  assert.equal(I.methods.inspPre.call(self(), B, snapOf(), { stage: 'pre' }, T0), null);
  // 통과 후보
  reset();
  const y = I.methods.inspPre.call(self(), B, snapOf(), { zo: 1, stage: 'pre' }, T0);
  assert.equal(y.act, 'B'); assert.match(y.line, /통과 · 🧮 임시 규칙/);
});

test('🔍 정식 규칙(90건 · v226.23)이 생기면 저절로 임시 규칙 대신', () => {
  reset();
  S.save('preds', rows(170));
  const x = I.methods.inspPre.call(self(), B, snapOf(), { zo: 1, stage: 'pre' }, T0 + 200 * H);
  assert.ok(N.loadCal(), '정식 규칙 만들어 저장');
  assert.ok(x && !x.none);
  assert.equal(x.ip.tmp, undefined); assert.ok(x.ip.pv >= 1);
  assert.doesNotMatch(x.line, /임시 규칙/);
  assert.equal(x.rec.cv, N.loadCal().pv);
});

test('🔍 v226.23 기록 84건 → 90건: 다시 켜지 않아도 다음 도현 빼기 회의에서 정식 규칙을 만듦 · 150건에 만든 저장 규칙은 그대로 (고정)', () => {
  reset();
  assert.equal(N.CAL.needN, 90);
  S.save('preds', rows(84));
  const a = I.methods.inspPre.call(self(), B, snapOf(), { zo: 1, stage: 'pre' }, T0 + 100 * H);
  assert.ok(a && !a.none); assert.equal(a.ip.tmp, 1, '84건: 임시 규칙'); assert.match(a.line, /🧮 임시 규칙\(기록 84\/90\)/);
  assert.ok(Z.auditNote([{ ...a.rec, at: T0 }]).sections[0].items.some(i => /정식 규칙 전 · 문턱 위 기록 84\/90건/.test(i.t)), '판정 노트 n/90건');
  assert.equal(N.loadCal(), null);
  S.save('preds', rows(90)); // 같은 모듈 (다시 켜지 않음) · 회의 자료(snap)만 새로
  const b = I.methods.inspPre.call(self(), B, snapOf(), { zo: 1, stage: 'pre' }, T0 + 101 * H);
  const cal = N.loadCal();
  assert.ok(cal, '90건: 정식 규칙 만들어 저장'); assert.equal(cal.pv, 1); assert.equal(cal.nAbove, 90);
  assert.ok(b && !b.none); assert.equal(b.ip.tmp, undefined); assert.equal(b.ip.pv, 1); assert.doesNotMatch(b.line, /임시 규칙/);
  // 이미 150건에 만든 저장 규칙이 있는 폰: 기록이 늘어도 다시 안 맞춤
  reset();
  const old = { pv: 3, at: T0 - 9 * 24 * H, nAbove: 150, rules: [{ id: 'valX_lo', metric: 'valX', op: '<=', thr: 0.5, side: 'con', contrast: -1, t: -4, n: 40, mean: -1 }] };
  S.save(N.CAL_KEY, old); S.save('preds', rows(200));
  const c = N.numCalNow(rows(200), T0 + 300 * H);
  assert.equal(c.made, false); assert.deepEqual(JSON.parse(JSON.stringify(c.cal)), old, '150건에 만든 규칙 그대로');
});

test('🔧 v226.23 고침 1: 정식 규칙이 0개(아무 관계 없는 기록 90건)여도 도현 빼기 회의는 🧮 임시 규칙으로 뻔한 위험을 거름 · 판정 노트는 0개 · 90건', () => {
  reset();
  let sd = 7; const r = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
  const noise = n => Array.from({ length: n }, (_, i) => ({ src: 'TEAM', at: new Date(T0 + i * 61 * 60e3).toISOString(), market: `KRW-C${i % 7}`, total: 3, needBase: 1, xr: +(r() * 2 - 1).toFixed(3), rk: { valX: +(0.5 + r() * 2).toFixed(2) } }));
  S.save('preds', noise(90));
  const x = I.methods.inspPre.call(self(), B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0 + 200 * H);
  const cal = N.loadCal();
  assert.ok(cal && cal.pv === 1 && cal.rules.length === 0, '90건: 0개 규칙 저장 (고정 · 안 건드림)');
  assert.ok(x && !x.none); assert.equal(x.act, 'N', '호가 차이 0.9% → 안 사기'); assert.equal(x.ip.tmp, 1); assert.equal(x.live, false);
  assert.match(x.line, /🧮 임시 규칙\(정식 규칙 0개 · 기록 90건\)/);
  const n = Z.auditNote([{ ...x.rec, at: T0 }]);
  assert.ok(n.sections[0].items.some(i => /정식 규칙 0개 · 문턱 위 기록 90건/.test(i.t) && !/150건/.test(i.t)), '판정 노트: 0개 · 90건');
  // 일반 회의(도현 빼기 아님)는 예전 그대로 (정식 규칙 0개 · 그림자)
  const y = I.methods.inspPre.call(self(), B, snapOf({}, { spreadPct: 0.9 }), { stage: 'pre' }, T0 + 201 * H);
  assert.ok(!y?.ip?.tmp);
});

test('🔧 v226.23 고침 3 → 🔧 v226.36: 0개 규칙은 기록 고비(누적 150건)에서 한 번 자동 다시 맞추기 · 그 뒤 고정 · 규칙 있는 저장도 고비보다 적은 기록이면 한 번', () => {
  reset();
  const zero = { pv: 1, at: T0, nAbove: 90, rules: [] };
  S.save('numCal', zero);
  const list = rows(160);
  const a = N.numCalNow(list, T0 + 300 * H);
  assert.equal(a.made, true); assert.equal(a.cal.pv, 2, '90건에 맞춘 0개 → 150건 고비에서 다시'); assert.equal(a.cal.how, 'auto'); assert.equal(a.cal.am, 150);
  assert.ok(a.cal.rules.some(x => x.metric === 'valX'), JSON.stringify(a.cal.rules));
  assert.equal(N.numCalNow(list, T0 + 301 * H).made, false, '같은 고비 두 번 안 함'); assert.equal(N.loadCal().pv, 2);
  assert.equal(N.CAL.refitN, undefined); assert.equal(N.CAL.oldN, 150);
  reset(); const has = { pv: 1, at: T0, nAbove: 90, rules: [{ id: 'valX_lo', metric: 'valX', op: '<=', thr: 0.5, side: 'con', contrast: -1, t: -4, n: 30, mean: -1 }] };
  S.save('numCal', has);
  const e = N.numCalNow(list, T0 + 300 * H);
  assert.equal(e.made, true); assert.equal(e.cal.pv, 2);
  // 고비 전(누적 100건)이면 그대로
  reset(); S.save('numCal', zero);
  assert.equal(N.numCalNow(rows(100), T0 + 300 * H).made, false); assert.equal(N.loadCal().pv, 1);
  // 사람이 '다시 맞추기'를 누르면 바뀜 (버전 +1 · 반으로 나눠 확인)
  reset(); S.save('numCal', zero);
  const r = N.recalibrate(list, T0 + 300 * H);
  assert.equal(r.pv, 2); assert.ok(r.rules.some(x => x.metric === 'valX')); assert.equal(r.how, 'hand'); assert.ok(r.ho.pass >= 1);
  // provZero: 🔧 v226.36 0개면 몇 건에 맞췄든 (임시 규칙 계속)
  assert.equal(N.provZero(zero), true); assert.equal(N.provZero({ ...zero, nAbove: 150 }), true); assert.equal(N.provZero(has), false); assert.equal(N.provZero(null), false);
});

test('🔧 v226.36: 0개 규칙이면 고비 전엔 회의가 다시 맞추지 않음 · 카드·장치 표 안내 · 150건에 맞춘 0개도 임시 규칙으로 일함', () => {
  reset();
  S.save('numCal', { pv: 1, at: T0, nAbove: 90, rules: [] });
  const k0 = I.inspKit({ inspectPanel: 'auto' }, [], T0 + 100 * H);
  const h0 = I.inspCard([], { inspectPanel: 'auto' }, T0 + 100 * H);
  assert.match(h0, /정식 규칙 0개/); assert.match(h0, /판정 단계 빼기 회의는 🧮 임시 규칙/); assert.match(h0, /다음 기록 고비에 저절로 한 번 더/); assert.match(h0, /다음 자동 다시 맞추기: 기록 \d+\/150/);
  assert.match(k0[1], /규칙 0개 \(판정 단계 빼기 회의는 🧮 임시 규칙\)/);
  assert.match(N.numCard(rows(100), T0 + 300 * H), /정식 규칙 0개라 임시 규칙으로 일함/);
  reset(); S.save('numCal', { pv: 1, at: T0, nAbove: 90, rules: [] });
  S.save('preds', rows(120));
  I.methods.inspPre.call(self({ zenOff: false }), B, snapOf(), { stage: 'pre' }, T0 + 300 * H);
  assert.equal(N.loadCal().pv, 1, '일반 회의: 고비 전이라 그대로');
  const z = I.methods.inspPre.call(self(), B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0 + 301 * H);
  assert.equal(N.loadCal().pv, 1, '도현 빼기 회의: 그대로');
  assert.ok(z && !z.none); assert.equal(z.ip.tmp, 1);
  assert.match(z.line, /🧮 임시 규칙\(정식 규칙 0개 · 기록 \d+건\)/); assert.doesNotMatch(z.line, /\/90\)/);
  const n = Z.auditNote([{ ...z.rec, at: T0 }]);
  assert.ok(n.sections[0].items.some(i => /정식 규칙 0개 · 문턱 위 기록 \d+건/.test(i.t)), '판정 노트: 0개');
  // 예전 150건에 맞춘 0개 규칙: 🔧 v226.36 부터 임시 규칙으로 일함 (예전엔 '임시 규칙 없음'으로 다인이 멈춤) · 150건 고비는 이미 넘어 맞춘 것이라 다시 안 맞춤
  reset(); I.autoTickReset(); S.save('numCal', { pv: 2, at: T0, nAbove: 150, rules: [] }); S.save('preds', rows(160));
  const k1 = I.inspKit({ inspectPanel: 'auto' }, [], T0 + 100 * H);
  assert.match(k1[1], /규칙 0개 \(판정 단계 빼기 회의는 🧮 임시 규칙\)/);
  assert.match(I.inspCard([], { inspectPanel: 'auto' }, T0 + 100 * H), /판정 단계 빼기 회의는 🧮 임시 규칙/);
  const y = I.methods.inspPre.call(self(), B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0 + 302 * H);
  assert.equal(y?.ip?.tmp, 1, '150건 0개: 임시 규칙으로 일함'); assert.equal(y.act, 'N'); assert.equal(N.loadCal().pv, 2);
});

test('🔍 못 볼 때 정확한 이유 ({ none, why } · 도현 빼기 회의만)', () => {
  reset();
  assert.deepEqual(I.methods.inspPre.call(self({ inspectPanel: 'off' }), B, snapOf(), { zo: 1 }, T0), { none: 1, why: '⚙ 다인 끔' });
  assert.equal(I.methods.inspPre.call(self({ inspectPanel: 'off' }), B, snapOf(), {}, T0), null);
  const z = I.methods.inspPre.call(self(), { market: 'KRW-ZZZ', name: '없음' }, snapOf(), { zo: 1 }, T0);
  assert.equal(z.none, 1); assert.ok(z.why);
});

// agents: 콘솔 한 줄
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(picks) {
  const calls = [];
  return {
    calls,
    async ask(q) {
      const { who } = q; calls.push(who);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (who === 'BLITZ') j = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
      else j = { decision: 'HOLD', confidence: 40, size_multiplier: 1, summary: '관망' };
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const PICKS = [pick('KRW-AAA', '이더리움', 1000), pick('KRW-BBB', '비비', 2000)];
const ctx = (insp, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, inspectPanel: 'auto', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...(insp ? { insp } : {}),
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };

test('🔧 다인 못 봄 한 줄: 정확한 이유 · 70자 안 (콘솔 ＋ 펼침으로 두 번 안 보임) · 회의·코인마다 한 번', async () => {
  const cases = [
    [(b, o) => (o?.zo ? { none: 1, why: '🧮 규칙 12/150 쌓는 중' } : null), {}, /🧮 규칙 12\/150 쌓는 중/],
    [() => { throw new Error('boom'); }, {}, /검사 오류: boom/],
    [() => null, { inspectPanel: 'off' }, /⚙ 다인 끔/],
    [() => null, { inspectPanel: 'shadow' }, /⚙ 다인 그림자/],
  ];
  for (const [insp, cfg, re] of cases) {
    mem.clear();
    const llm = fakeLLM(PICKS), o = io();
    await A.runResearch(llm, ctx(insp, cfg), o);
    assert.ok(!llm.calls.includes('ZEN'));
    const ln = o.said.filter(([a, t]) => a === 'INSP' && /못 봐요|못 봄/.test(t)).map(x => x[1]);
    if (cfg.inspectPanel === 'off') { assert.deepEqual(ln, [], '🔍 v228.103 ⚙ 다인 감사 끔이면 못 봐요 줄 없음 (계획만)'); continue; }
    assert.ok(ln.length >= 1, String(re));
    for (const t of ln) { assert.match(t, re); assert.ok(t.length <= 70, `${t.length}: ${t}`); assert.doesNotMatch(t, /규칙 준비 전·검사 실패/); }
    for (const nm of ['이더리움', '비비']) assert.ok(ln.filter(t => t.includes(nm)).length <= 1, `${nm} 한 번만`);
  }
});

// ── 검사 반영 (v192.1 검사) ──
test('🧮 임시 규칙 세기: 기록 규칙 하나·ATR 하나만으로는 못 막음 · 뻔한 위험 칸을 반대로 맞춘 기록 규칙은 버림', () => {
  reset();
  const c = I.provCal([], T0);
  assert.equal(I.inspect(tbl({ atrMove: 3.8 }), c).v, 'B', 'ATR 3.5배↑ 혼자는 통과 (급등 후보에 흔함)');
  assert.equal(I.inspect(tbl({ atrMove: 3.8, rsi: 85 }), c).v, 'N', 'ATR + RSI 과열이면 안 사기');
  for (const [k, v] of [['spread', 0.6], ['valX', 0.3], ['rsi', 84], ['r15', 7], ['btc15', -1.5], ['kpm', 6]]) assert.equal(I.inspect(tbl({ [k]: v }), c).v, 'N', k);
  // 정식 규칙엔 k 가 없어 세기 그대로
  assert.equal(I.ruleStr({ contrast: -0.5, t: -3 }), 1); assert.equal(I.ruleStr({ contrast: -0.5, t: -3, k: 0.45 }), 0.45);
  // 기록 규칙 하나 (센 것 · k 0.45) 만 맞으면 통과
  const one = { ...c, rules: [{ id: 'oi_hi', metric: 'oi', op: '>=', thr: 5, side: 'con', contrast: -2, t: -6, n: 40, k: I.PROV.kData }] };
  assert.equal(I.inspect(tbl({ oi: 9 }), one).v, 'B');
  // 기록이 '호가 차이 넓음 = 사기 쪽'이라고 우연히 맞춰도 뻔한 위험 규칙은 그대로
  const list = Array.from({ length: 120 }, (_, i) => { const sp = 0.1 + (i % 8) * 0.12; return { src: 'TEAM', at: new Date(T0 + i * 61 * 60e3).toISOString(), market: `KRW-C${i % 9}`, total: 3, needBase: 1, xr: sp >= 0.5 ? 1.2 + (i % 3) * 0.1 : -0.8 + (i % 3) * 0.1, book: {}, rk: { spread: sp } }; });
  reset();
  const c2 = I.provCal(list, T0 + 200 * H), sp = c2.rules.filter(r => r.metric === 'spread');
  assert.ok(sp.every(r => r.side === 'con'), JSON.stringify(sp));
  assert.ok(sp.some(r => r.id === 'spread_hi' && r.prior));
});

test('🧮 임시 규칙 통과율 (흔한 급등 후보 흉내 · 기록 0건): 대부분 통과 · 뻔한 위험만 막음', () => {
  reset();
  let sd = 7; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
  const nrm = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd()), lgn = (m, s) => Math.exp(Math.log(m) + s * nrm());
  const c = I.provCal([], T0); let n = 0; const K = 3000;
  for (let i = 0; i < K; i++) {
    const atr = lgn(0.6, 0.4), r15 = 1.2 + 2 * nrm() * (rnd() < 0.2 ? 2 : 1);
    const t = tbl({ r15, atrMove: Math.max(-4, Math.min(4, r15 / atr)), rsi: Math.max(5, Math.min(98, 62 + 3 * r15 + 9 * nrm())), valX: lgn(2, 0.7), spread: lgn(0.15, 0.7), btc15: 0.35 * nrm(), kpm: 1.2 * nrm() });
    if (I.inspect(t, c).v !== 'B') n++;
  }
  const veto = n / K;
  assert.ok(veto > 0.05 && veto < 0.25, `막음 ${(veto * 100).toFixed(1)}%`);
});

test('🔒 임시 규칙은 실전 거부권·다른 기록 줄·도현 비교에 안 씀', () => {
  reset();
  // 상태가 어쩌다 pv 0 · 실전이어도 임시 판정은 실전 아님 · 매수 직전 거부권도 안 씀
  S.save(I.INSP_KEY, { pv: 0, calPv: 0, mode: 'live', w: {}, day: '2099-01-01' });
  const s = self(), x = I.methods.inspPre.call(s, B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0);
  assert.equal(x.ip.tmp, 1); assert.equal(x.live, false);
  assert.equal(I.methods.inspVeto.call(s, { ip: x.ip }, true), null);
  // 기록 단계: 회의 중 다인이 본 후보만 판정이 붙음 (다른 줄은 예전처럼 없음 → 🔍 구조 매수·🩳 그림자 숏 그대로)
  const snap2 = { at: T0 + 1, market: {}, picks: [...snapOf().picks, { market: 'KRW-XRP', name: '리플', sf: { ret15m: 0.2, value5mVsAvg: 0.2, m5: { rsi14: 50 } }, book: { spreadPct: 0.9 } }] };
  const y = I.methods.inspPre.call(s, B, snap2, { zo: 1, stage: 'pre' }, T0);
  assert.equal(y.ip.tmp, 1);
  const f = I.methods.inspPrep.call(s, { market: 'KRW-ETH' }, snap2, T0);
  assert.equal(f({ market: 'KRW-ETH', parts: {} }).ip?.tmp, 1);
  assert.deepEqual(f({ market: 'KRW-XRP', parts: {} }), {}, '안 본 후보엔 임시 판정 없음');
  // 도현 비교 (예전 짝) 에 임시 판정 안 섞임
  const at = new Date(T0).toISOString();
  const L = [{ src: 'TEAM', at, market: 'KRW-ETH', total: 3, needBase: 1, xr: -1, ip: { v: 'N', P: 0, C: 0.6, pv: 0, tmp: 1 } }, { src: 'ZEN', at, market: 'KRW-ETH', verdict: 'BUY' }];
  assert.equal(Z.zoStats(L).past.n ?? 0, 0);
});

test('📦 v192.1: 서비스 워커 · README', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.172';$/m);
  const md = read('app/README.md');
  assert.match(md, /v192\.1/); assert.match(md, /임시 규칙/);
});
