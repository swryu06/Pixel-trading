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
const self = (cfg = {}) => ({ cfg: { inspectPanel: 'auto', style: 'scalp', zenOff: true, ...cfg }, reMemo: () => null });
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
  const v = c.rules.find(r => r.id === 'valX_lo');
  assert.ok(v && !v.prior && v.side === 'con', '거래대금 규칙은 기록 값');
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
  assert.match(x.line, /🧮 임시 규칙\(기록 0\/150\)/);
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

test('🔍 정식 규칙(150건)이 생기면 저절로 임시 규칙 대신', () => {
  reset();
  S.save('preds', rows(170));
  const x = I.methods.inspPre.call(self(), B, snapOf(), { zo: 1, stage: 'pre' }, T0 + 200 * H);
  assert.ok(N.loadCal(), '정식 규칙 만들어 저장');
  assert.ok(x && !x.none);
  assert.equal(x.ip.tmp, undefined); assert.ok(x.ip.pv >= 1);
  assert.doesNotMatch(x.line, /임시 규칙/);
  assert.equal(x.rec.cv, N.loadCal().pv);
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
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거'] }));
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
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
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
    assert.ok(ln.length >= 1, String(re));
    for (const t of ln) { assert.match(t, re); assert.ok(t.length <= 70, `${t.length}: ${t}`); assert.doesNotMatch(t, /규칙 준비 전·검사 실패/); }
    for (const nm of ['이더리움', '비비']) assert.ok(ln.filter(t => t.includes(nm)).length <= 1, `${nm} 한 번만`);
  }
});

test('📦 v192.1: 서비스 워커 · README', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v192\.1';$/m);
  const md = read('app/README.md');
  assert.match(md, /v192\.1/); assert.match(md, /임시 규칙/);
});
