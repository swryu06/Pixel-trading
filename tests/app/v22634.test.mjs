// 🧠 v226.34 승우 Fable · 코드 점수별 생각 깊이 (1~1.5 얕게 · 1.5~2.5 보통 · 2.5↑ 약간 깊게) + 짧은 답 + 캐시 + 점수대 성적
//  실제 API 호출 없음 (가짜 client · 가짜 localStorage)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
// 🔧 v226.34 고침 1: 이 파일 전체에서 바깥 인터넷(업비트·뉴스) 안 부름 · 가짜 fetch (Claude 는 가짜 client) · 회의가 끝난 뒤 뒤늦게 가는 요청도 막힘
const NET = [];
globalThis.fetch = async u => { NET.push(String(u?.url || u)); return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({}), text: async () => '' }; };
const F = await import('../../app/js/fabtier.js');
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/llm.js');
const A = await import('../../app/js/agents.js');
const B = await import('../../app/js/backup.js');
const read = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

// ── 1. 경계 표: 화면에 보이는 값(소수 둘째 자리 · 점수판 cs 와 같은 반올림)으로만 비교 ──
//  [입력, 깊이, 보내는 effort, 화면 글자]
const TABLE = [
  [-1, 'code', 'low', '-1'], [0, 'code', 'low', '0'], [0.94, 'code', 'low', '0.94'], [0.95, 'code', 'low', '0.95'], [0.99, 'code', 'low', '0.99'],
  [1, 'code', 'low', '1'], [1.0000001, 'code', 'low', '1'], [1.04, 'low', 'low', '1.04'], [1.05, 'low', 'low', '1.05'], [1.1, 'low', 'low', '1.1'],
  [1.44, 'low', 'low', '1.44'], [1.45, 'low', 'low', '1.45'], [1.4999999, 'medium', 'medium', '1.5'], [1.5, 'medium', 'medium', '1.5'], [1.5000001, 'medium', 'medium', '1.5'],
  [1.55, 'medium', 'medium', '1.55'], [2.44, 'medium', 'medium', '2.44'], [2.45, 'medium', 'medium', '2.45'], [2.4999999, 'high', 'high', '2.5'], [2.5, 'high', 'high', '2.5'],
  [2.5000001, 'high', 'high', '2.5'], [3, 'high', 'high', '3'], [10, 'high', 'high', '10'],
  [NaN, 'none', 'medium', '—'], [null, 'none', 'medium', '—'], [undefined, 'none', 'medium', '—'], ['1.5', 'none', 'medium', '—'], [Infinity, 'none', 'medium', '—'], [-Infinity, 'none', 'medium', '—'],
  [0.7 + 0.8, 'medium', 'medium', '1.5'], [1.2 + 1.3, 'high', 'high', '2.5'],
  // 더: 0.1+0.2 식 흔들림 · 1.0 근처 · 음수 0 · 큰 수 · 문자열 숫자들 · 객체
  [0.1 + 0.2 + 1.2, 'medium', 'medium', '1.5'], [0.6 + 0.4, 'code', 'low', '1'], [1.005, 'code', 'low', '1'], [1.006, 'low', 'low', '1.01'], [-0.001, 'code', 'low', '0'], [-0, 'code', 'low', '0'],
  [1.495, 'medium', 'medium', '1.5'], [1.494, 'low', 'low', '1.49'], [2.495, 'high', 'high', '2.5'] /* toFixed: 화면 2.5 → 깊게 */, [2.4951, 'high', 'high', '2.5'], [1e9, 'high', 'high', '1000000000'],
  ['2.5', 'none', 'medium', '—'], ['abc', 'none', 'medium', '—'], [{}, 'none', 'medium', '—'], [[1.5], 'none', 'medium', '—'], [true, 'none', 'medium', '—'],
];

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('경계 표: 모든 입력이 화면 글자 규칙과 같은 깊이 (보이는 값 ≤1 코드 · <1.5 얕게 · <2.5 보통 · 그 위 깊게 · 숫자 아님 보통)', () => {
  for (const [x, tier, eff, txt] of TABLE) {
    const lab = `cs=${String(x)} (${typeof x})`;
    assert.equal(F.ftTier(x), tier, lab);
    assert.equal(F.FT_EFF[F.ftTier(x)], eff, lab);
    assert.equal(F.ftText(x), txt, lab);
    // 규칙 하나: 화면 글자를 다시 숫자로 읽어 비교해도 같은 깊이 (화면 '1.5점'은 늘 보통 · '1점'은 늘 코드)
    if (txt !== '—') { const d = Number(txt); assert.equal(F.ftTier(d), tier, `${lab} 화면 ${txt}`); assert.equal(F.ftShown(d), d, `${lab} 다시 반올림해도 같음`); }
    const p = F.ftPick({ cs: x });
    assert.equal(p.tier, tier, lab); assert.equal(p.effort, eff, lab); assert.equal(p.maxTokens, F.FT_MAX[eff], lab);
    assert.ok(!Number.isNaN(p.maxTokens) && p.maxTokens >= 6000, lab);
    assert.ok(p.say.startsWith('🧠 승우 생각: '), lab);
    if (txt !== '—') assert.ok(p.say.includes(`코드 ${txt}점`), `${lab} 말에 화면 점수 ${p.say}`);
    else assert.match(p.say, /점수 없음/, lab);
  }
});

test('경계: 화면 글자가 같으면 깊이도 같음 (0.005 간격으로 0~4 훑기 · 흔들림 없음)', () => {
  const byText = new Map();
  for (let i = -200; i <= 800; i++) {
    for (const x of [i * 0.005, i * 0.005 + 1e-12, i * 0.005 - 1e-12, i / 200]) {
      const t = F.ftText(x), k = F.ftTier(x);
      if (byText.has(t)) assert.equal(byText.get(t), k, `화면 ${t} 은 늘 같은 깊이 (x=${x})`); else byText.set(t, k);
      // 단조: 보이는 값이 클수록 깊이가 얕아지지 않음
    }
  }
  const order = { code: 0, low: 1, medium: 2, high: 3 };
  const shown = [...byText.keys()].map(Number).sort((a, b) => a - b);
  for (let i = 1; i < shown.length; i++) assert.ok(order[F.ftTier(shown[i])] >= order[F.ftTier(shown[i - 1])], `${shown[i - 1]} → ${shown[i]}`);
  assert.equal(byText.get('1'), 'code'); assert.equal(byText.get('1.01'), 'low'); assert.equal(byText.get('1.49'), 'low'); assert.equal(byText.get('1.5'), 'medium');
  assert.equal(byText.get('2.49'), 'medium'); assert.equal(byText.get('2.5'), 'high');
});

test('경계: 점수판 cs 만드는 식(+(합계 − AI 몫).toFixed(2))과 같은 반올림 · lowcut(v226.32)과 1점 판정이 같음', () => {
  // 점수판: cs = +(total - aiT).toFixed(2) → 이미 둘째 자리 · 화면 = String(cs)
  for (const [tot, ai] of [[3.1, 1.6], [2.7, 1.2], [2.6, 1.6], [1.9, 0.4], [3.3, 0.8], [0.3, -1.2], [1.15, 0.15]]) {
    const cs = +(tot - ai).toFixed(2), scr = `코드 ${cs}점`;
    assert.equal(F.ftText(cs), String(cs)); assert.ok(scr.includes(F.ftText(cs)));
    assert.equal(F.ftShown(cs), cs, '이미 반올림된 값은 그대로');
  }
  // lowcut 의 isLowCut(b, 1) = 유한한 cs ≤ 1 + 1e-9 → 점수판 cs(둘째 자리)에선 ftTier === 'code' 와 정확히 같음
  const lowcut = cs => Number.isFinite(cs) && cs <= 1 + 1e-9;
  for (let i = -300; i <= 600; i++) { const cs = +(i / 100).toFixed(2); assert.equal(F.ftTier(cs) === 'code', lowcut(cs), `cs ${cs}`); }
  for (const x of [NaN, null, undefined, '0.5', Infinity, -Infinity]) { assert.equal(lowcut(x), false); assert.notEqual(F.ftTier(x), 'code', String(x)); }
});

test('경계 더 (고침 1): 각 문턱(1 · 1.5 · 2.5) 바로 옆 값 · 반올림 반쪽(0.005) 위아래 · 이웃 double · 화면 글자(센트 정수)로만 판정', () => {
  // 기준: 화면 글자 → 센트 정수 (소수 비교 없이) → ≤100 코드 · <150 얕게 · <250 보통 · 그 위 깊게
  const ref = txt => { const c = Math.round(Number(txt) * 100); return c <= 100 ? 'code' : c < 150 ? 'low' : c < 250 ? 'medium' : 'high'; };
  const next = (x, dir) => { const b = new Float64Array([x]), u = new BigInt64Array(b.buffer); u[0] += BigInt(x >= 0 ? dir : -dir); return b[0]; }; // 이웃 double
  let n = 0;
  for (const b of [1, 1.5, 2.5]) {
    const offs = [-0.006, -0.0050001, -0.005, -0.0049999, -0.001, -1e-7, -1e-9, -1e-15, 0, 1e-15, 1e-9, 1e-7, 0.001, 0.0049999, 0.005, 0.0050001, 0.006];
    const xs = [...offs.map(o => b + o), next(b, 1), next(b, -1), next(b - 0.005, 1), next(b - 0.005, -1), next(b + 0.005, 1), next(b + 0.005, -1)];
    for (const x of xs) {
      const t = F.ftText(x); n++;
      assert.match(t, /^-?\d+(\.\d{1,2})?$/, `x=${x} 화면 ${t}`);
      assert.equal(F.ftTier(x), ref(t), `x=${x} 화면 ${t}`);
      assert.equal(F.ftTier(x), F.ftTier(Number(t)), `x=${x}: 화면 값을 다시 넣어도 같음`);
      assert.ok(F.ftPick({ cs: x }).say.includes(`코드 ${t}점`), `x=${x}`);
    }
  }
  assert.ok(n >= 60);
  // 정확한 짝 (toFixed 가 실제 double 로 반올림: 1.005 는 1.00499… → 1 · 1.495 는 1.49500…01 → 1.5)
  for (const [x, t, k] of [[0.995, '0.99', 'code'], [0.9950001, '1', 'code'], [1.0049999, '1', 'code'], [1.005, '1', 'code'], [1.0050001, '1.01', 'low'], [1.0099999, '1.01', 'low'],
    [1.494, '1.49', 'low'], [1.4949999, '1.49', 'low'], [1.495, '1.5', 'medium'], [1.4950001, '1.5', 'medium'], [1.49, '1.49', 'low'], [1.5, '1.5', 'medium'], [1.504999, '1.5', 'medium'],
    [2.494, '2.49', 'medium'], [2.4949999, '2.49', 'medium'], [2.495, '2.5', 'high'], [2.4950001, '2.5', 'high'], [2.49, '2.49', 'medium'], [2.5, '2.5', 'high'],
    [0.1 + 0.2 + 0.7, '1', 'code'], [0.3 + 1.2, '1.5', 'medium'], [3 * 0.5, '1.5', 'medium'], [0.15 * 10, '1.5', 'medium'], [2.6 - 0.1, '2.5', 'high'], [1.6 - 0.1, '1.5', 'medium'], [1.1 - 0.1, '1', 'code'],
    [-0.004, '0', 'code'], [-0.006, '-0.01', 'code'], [-5, '-5', 'code'], [Number.MIN_VALUE, '0', 'code'], [Number.MAX_VALUE, String(+Number.MAX_VALUE.toFixed(2)), 'high']]) {
    assert.equal(F.ftText(x), t, `x=${x}`); assert.equal(F.ftTier(x), k, `x=${x}`);
  }
  // 숫자가 아닌 값은 모두 '점수 없음' → 보통 (코드 관망 아님 · 안 멈춤)
  for (const x of [1n, new Number(1.5), '1', ' 2.5 ', '', [], [2], { valueOf: () => 2 }, () => 2, Symbol('x'), NaN, 0 / 0]) {
    let t; assert.doesNotThrow(() => { t = F.ftTier(x); }, String(typeof x)); assert.equal(t, 'none', typeof x);
    const p = F.ftPick({ cs: x }); assert.equal(p.effort, 'medium'); assert.equal(p.maxTokens, 10000);
  }
  for (const b of [null, undefined, 0, 'x', [], { cs: undefined }, {}]) assert.equal(F.ftPick(b).tier, 'none', String(b));
});

test('경계: 대기 작전(waitBase)은 만든 회의 점수판 줄의 cs 를 그대로 가짐 → 도착 결재 깊이도 같은 규칙', () => {
  for (const [cs, tier] of [[1.4999999, 'medium'], [1.5, 'medium'], [1.44, 'low'], [2.4999999, 'high'], [1, 'code'], [undefined, 'none']]) {
    const out = { market: 'KRW-AAA', name: '에이', pick: { ticker: { price: 1000 }, sf: { m5: { atrPct: 0.5 } } }, board: [{ market: 'KRW-AAA', total: 3, ...(cs === undefined ? {} : { cs }) }] };
    const w = A.waitBase(out, 995, 1000, 'BLITZ', 1, true);
    assert.equal(w.cs, cs === undefined ? undefined : cs);
    assert.equal(F.ftPick({ cs: w.cs }).tier, tier, `cs ${cs}`);
  }
  const w2 = A.waitBase({ market: 'KRW-AAA', pick: { ticker: { price: 1000 } }, board: [{ market: 'KRW-AAA', cs: 2 }] }, 995, 1000, 'BLITZ', 1, false);
  assert.equal(w2.cs, undefined, '스캘핑 아닌 작전은 도착 결재가 없어 안 남김');
});

test('⚡ 대기 작전 결재(waitReview): 작전의 cs 로 깊이 · 끝 칸 effort · max_tokens · 생각 끄기 없음 · 기록 · 결과에 aT', async () => {
  const PKw = { market: 'KRW-AAA', name: '에이', ticker: { price: 995, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, price: 995 }, sf: { price: 995, m5: { rsi14: 55, atrPct: 0.5 } }, book: { spreadPct: 0.05 } };
  for (const [cs, eff, max, key] of [[1.2, 'low', 6000, 'l'], [1.4999999, 'medium', 10000, 'm'], [2.4999999, 'high', 16000, 'h'], [undefined, 'medium', 10000, 'x']]) {
    mem.clear();
    const bodies = [];
    const l = mkLLM(async b => { bodies.push(JSON.parse(JSON.stringify(b))); return ok(ACE_JSON); });
    const ctx = { cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, riskTeam: false, usdKrw: 1000, aceHk: 'off' /* 👔 v228.46 Haiku 끔 = Fable 깊이 길 */ }, needConf: 65, day: { trades: 0, realized: 0 }, openCount: 0, agentLessons: () => [], agentRules: () => [] };
    const w = { market: 'KRW-AAA', name: '에이', entry: 995, ref: 1000, kind: 'dip', setAt: Date.now() - 60e3, conf: 72, zen: { thesis: 't', invalidation: 'i', conviction: 72 }, ...(cs === undefined ? {} : { cs }) };
    const io = { say() {}, busy() {}, note() {} };
    const r = await A.waitReview(l, ctx, w, PKw, { stop_price: 985, target_price: 1010 }, io);
    const ace = bodies.filter(b => b.model === 'claude-fable-5-2');
    assert.equal(ace.length, 1, `cs ${cs}`);
    assert.deepEqual(ace[0].messages.at(-1), { role: 'system', content: [], output_config: { effort: eff } }, `cs ${cs}`);
    assert.equal(ace[0].output_config.effort, 'high'); assert.equal(ace[0].max_tokens, max); assert.equal(ace[0].thinking, undefined);
    assert.equal(r.aT, key, `cs ${cs}`);
    const day = Object.values(F.ftState().days)[0] || {}; assert.equal(day[key]?.[0], 1, `기록 cs ${cs}`);
  }
});

test('점수대 성적: 🎲 표본 감사(veto) 결재는 매수율에 안 셈 (부른 수·비용만)', () => {
  const src = read('app/js/agents.js');
  assert.match(src, /ftRecord\(ft\.key, !veto && a\.decision === 'BUY', aceUsd/);
  assert.match(src, /ftRecord\(ft\.key, a\.decision === 'BUY', aceUsd \* \(ctx\.cfg\?\.usdKrw \|\| 1450\)\)/, '대기 작전 결재도 기록');
  assert.match(read('app/js/engine.js'), /ace = \{ decision: 'BUY', confidence: r\.confidence, \.\.\.\(\/\^\[clmhx\]\$\/\.test\(r\.aT \|\| ''\) \? \{ aT: r\.aT \} : \{\}\) \}/);
  mem.clear(); const t = Date.parse('2026-12-20T03:00:00Z');
  F.ftRecord('m', true, 100, t); F.ftRecord('m', false, 100, t); // veto BUY → false 로 들어옴
  assert.deepEqual([F.ftStats([], undefined, t).m.n, F.ftStats([], undefined, t).m.buyPct, F.ftStats([], undefined, t).m.krw], [2, 50, 100]);
});

// ── 2. 요청 본문: 깊이별 effort · 생각 끄기 없음 · 같은 캐시 앞부분 ──
const ok = (text, model = 'claude-fable-5-2') => ({ model, stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }], usage: { input_tokens: 100, output_tokens: 300, cache_read_input_tokens: 2000 } });
const err = (status, message) => Object.assign(new Error(message), { status });
const ACE_JSON = JSON.stringify({ decision: 'BUY', confidence: 72, size_multiplier: 1, premortem: 'p', risk_codes: [], risk_evidence: '', summary: '산다 · 72 · 추세' });
const mkLLM = (create, ACE = 'claude-fable-5-2') => { const store = {}, st = k => ({ load: () => store[k] || {}, save: m => { store[k] = m; } }); const l = new L.LLM({ apiKey: '', model: 'claude-opus-5-6', agentModels: { ACE }, seenStore: st('seen'), gapStore: st('gaps') }); l.client = { beta: { messages: { create } } }; l.netWaits = []; return l; };
const SYS = `고정 지시문 ${'가'.repeat(600)}` + L.dyn('남은 시간 30분') + L.dynS('개인 수칙 하나', 1);
const askAce = (l, effort, maxTokens) => l.ask({ system: SYS, user: '회의 자료 · 후보 A', schema: { type: 'object' }, effort: 'high', who: 'ACE', aceCache: true, tierEffort: effort, maxTokens });

test('Fable 요청: 깊이는 끝의 effort 칸으로만 · 맨 위 effort 고정 · 생각 끄기/budget_tokens 절대 없음 · max_tokens 깊이별', async () => {
  const bodies = [];
  // 🔧 v226.34 고침 1: 캐시 시간(5분/1시간)은 실제 부른 간격으로 고름 → 진짜 시계면 가끔 깊이 사이에서 ttl 이 바뀌어 시험이 흔들림 · 고정 시계(10분 간격)로
  const realNow = Date.now; let clock = Date.parse('2026-12-25T12:00:00Z'); Date.now = () => clock;
  try {
  const l = mkLLM(async b => { bodies.push(JSON.parse(JSON.stringify(b))); clock += 10 * 60e3; return ok(ACE_JSON); });
  await askAce(l, 'medium', F.FT_MAX.medium); await askAce(l, 'high', F.FT_MAX.high); await askAce(l, 'low', F.FT_MAX.low); bodies.length = 0; // 데우기 (첫 요청은 캐시 표시 없음 · 간격 기록 3개 쌓임)
  for (const e of ['low', 'medium', 'high']) await askAce(l, e, F.FT_MAX[e]);
  } finally { Date.now = realNow; }
  assert.equal(bodies.length, 3);
  assert.ok(bodies.every(b => b.system[0].cache_control), '세 깊이 모두 같은 캐시 표시');
  bodies.forEach((b, i) => {
    const e = ['low', 'medium', 'high'][i];
    assert.equal(b.model, 'claude-fable-5-2');
    assert.equal(b.thinking, undefined, '생각 칸 자체를 안 보냄 (Fable 은 늘 켜짐 · disabled 는 400)');
    assert.ok(!JSON.stringify(b).includes('budget_tokens'), 'budget_tokens 없음');
    assert.ok(!JSON.stringify(b).includes('"disabled"'), 'disabled 없음');
    assert.equal(b.output_config.effort, L.EFFORT_PIN, '맨 위 effort 는 늘 같음 (캐시)');
    assert.deepEqual(b.messages.at(-1), { role: 'system', content: [], output_config: { effort: e } }, '깊이는 맨 끝 한 칸');
    assert.equal(b.max_tokens, F.FT_MAX[e]);
    assert.ok(b.betas.includes(L.EFFORT_BETA) && b.betas.includes('server-side-fallback-2026-07-01'));
    assert.equal(b.fallbacks, 'default');
    assert.ok(['low', 'medium', 'high'].includes(b.messages.at(-1).output_config.effort));
  });
  // 💾 캐시 앞부분(tools + system + 첫 user 메시지)·맨 위 output_config 가 깊이와 상관없이 글자 하나까지 같음 · 깊이 글자가 앞부분에 없음
  const pre = b => JSON.stringify([b.model, b.tools || null, b.system, b.messages[0], b.output_config, b.thinking || null]);
  assert.equal(pre(bodies[0]), pre(bodies[1])); assert.equal(pre(bodies[1]), pre(bodies[2]));
  for (const b of bodies) { assert.ok(!/얕게|보통|깊게|low|high/.test(JSON.stringify([b.system, b.messages[0]])), '점수·깊이 글자가 캐시 쪽에 없음'); }
  assert.deepEqual(bodies.map(b => b.system), [bodies[0].system, bodies[0].system, bodies[0].system]);
  // 시계와 상관없이: ttl 을 빼고 보면 글자·캐시 표시 자리가 같음
  const noTtl = b => JSON.stringify([b.system, b.messages[0]], (k, v) => (k === 'ttl' ? undefined : v));
  assert.equal(noTtl(bodies[0]), noTtl(bodies[1])); assert.equal(noTtl(bodies[1]), noTtl(bodies[2]));
  assert.equal(L.EFFORT_PIN, 'high', '맨 위는 가장 깊은 깊이 → 끝 칸은 같거나 낮추기만');
});

test('고정 시계 없이 20번 돌려도 캐시 앞부분(ttl 뺀 글자·표시 자리)은 깊이와 상관없이 같음', async () => {
  for (let r = 0; r < 20; r++) {
    const bodies = [];
    const l = mkLLM(async b => { bodies.push(JSON.parse(JSON.stringify(b))); return ok(ACE_JSON); });
    for (const e of ['low', 'medium', 'high', 'low', 'high', 'medium']) await askAce(l, e, F.FT_MAX[e]);
    const noTtl = b => JSON.stringify([b.model, b.tools || null, b.system.map(x => [x.text, !!x.cache_control]), b.messages[0], b.output_config], (k, v) => (k === 'ttl' ? undefined : v));
    for (const b of bodies.slice(2)) assert.equal(noTtl(b), noTtl(bodies[1]), `round ${r}`);
  }
});

test('Fable 을 못 쓰면 Opus 5.6 로 같은 깊이 (fableBad) · 다음 요청도 Opus · 같은 깊이', async () => {
  const seen = [];
  const l = mkLLM(async b => { seen.push({ m: b.model, top: b.output_config.effort, e: b.messages.at(-1).output_config?.effort, th: b.thinking }); if (b.model === 'claude-fable-5-2') throw err(400, 'claude-fable-5-2 requires 30-day data retention'); return ok(ACE_JSON, b.model); });
  const r = await askAce(l, 'low', 6000);
  assert.equal(r.model, 'claude-opus-5-6');
  assert.deepEqual(seen, [{ m: 'claude-fable-5-2', top: 'high', e: 'low', th: undefined }, { m: 'claude-opus-5-6', top: 'high', e: 'low', th: undefined }]);
  assert.ok(l.fableBad);
  await askAce(l, 'high', 16000);
  assert.deepEqual(seen.at(-1), { m: 'claude-opus-5-6', top: 'high', e: 'high', th: undefined }, '대신 쓰는 Opus 에도 깊이 그대로 (한 단계 낮추기 없음)');
});

test('깊이 칸(beta)을 거절하면 이번 실행 동안 빼고 맨 위 effort 로 같은 깊이 (회의 안 멈춤)', async () => {
  const seen = [];
  const l = mkLLM(async b => { seen.push({ top: b.output_config.effort, n: b.messages.length, betas: b.betas || [] }); if (b.messages.length > 1) throw err(400, 'messages.1.output_config: Extra inputs are not permitted'); return ok(ACE_JSON); });
  await askAce(l, 'high', 16000);
  assert.deepEqual(seen[0], { top: 'high', n: 2, betas: ['server-side-fallback-2026-07-01', L.EFFORT_BETA] });
  assert.deepEqual(seen[1], { top: 'high', n: 1, betas: ['server-side-fallback-2026-07-01'] }, '대체 모델 칸은 그대로 · 깊이는 맨 위로');
  await askAce(l, 'low', 6000);
  assert.deepEqual(seen[2], { top: 'low', n: 1, betas: ['server-side-fallback-2026-07-01'] }, '다음 요청은 바로 맨 위 effort');
  assert.deepEqual(L.paramsRejected(err(400, "Unexpected value(s) `mid-conversation-output-config-2026-07-01` for the `anthropic-beta` header")).slice(0, 1), ['effortMsg']);
  assert.deepEqual(L.paramsRejected(err(400, 'fallbacks not supported')), ['fallbacks'], '예전 판단 그대로');
  // 이유를 모르는 400 도 깊이 칸부터 빼고 한 번 더 (회의가 멈추지 않게) · 깊이 칸 없이도 같은 400 이면 위로
  const s2 = [];
  const l2 = mkLLM(async b => { s2.push({ top: b.output_config.effort, n: b.messages.length }); if (b.messages.length > 1) throw err(400, 'invalid_request_error: something new'); return ok(ACE_JSON); });
  await askAce(l2, 'low', 6000);
  assert.deepEqual(s2, [{ top: 'high', n: 2 }, { top: 'low', n: 1 }]);
  await askAce(l2, 'medium', 10000); assert.deepEqual(s2.at(-1), { top: 'medium', n: 1 }, '깊이 칸 없이 됐으니(원인 맞음) 이번 실행 동안 뺌');
  const s3 = [];
  const l3 = mkLLM(async b => { s3.push(b.messages.length); throw err(400, 'invalid_request_error: something else'); });
  await assert.rejects(askAce(l3, 'high', 16000), /something else/); assert.deepEqual(s3, [2, 1], '한 번만 빼 보고 그래도 안 되면 예전처럼 오류');
  assert.ok(!l3.dropped('claude-fable-5-2').has('effortMsg'), '🔧 고침 1: 빼도 같은 400 이면 깊이 칸 탓이 아님 → 이번 실행 동안 빼지 않음');
  // 그 뒤 정상 요청은 다시 깊이 칸으로 (캐시 앞부분 그대로)
  const s5 = []; let bad = true;
  const l5 = mkLLM(async b => { s5.push([b.output_config.effort, b.messages.length]); if (bad) { bad = false; throw err(400, 'invalid_request_error: prompt is too long'); } return ok(ACE_JSON); });
  await askAce(l5, 'low', 6000); // 첫 400 → 이 요청만 빼고 다시 → 성공 → 그때만 빼 둠 (빼니까 됐으니 원인으로 봄)
  assert.deepEqual(s5, [['high', 2], ['low', 1]]); assert.ok(l5.dropped('claude-fable-5-2').has('effortMsg'));
  const s6 = []; let n6 = 0;
  const l6 = mkLLM(async b => { s6.push([b.output_config.effort, b.messages.length]); n6++; if (n6 <= 2) throw err(400, 'invalid_request_error: transient schema'); return ok(ACE_JSON); });
  await assert.rejects(askAce(l6, 'low', 6000), /transient/);
  await askAce(l6, 'high', 16000); await askAce(l6, 'low', 6000);
  assert.deepEqual(s6, [['high', 2], ['low', 1], ['high', 2], ['high', 2]], '상관없는 400 하나로 깊이 칸을 잃지 않음 (다음 요청부터 다시 맨 위 high + 끝 칸)');
  assert.deepEqual([s6[2], s6[3]].map(x => x[0]), ['high', 'high'], '맨 위 effort 고정 = 캐시 그대로');
  const s4 = [];
  const l4 = mkLLM(async b => { s4.push([b.model, b.messages.length]); if (b.model === 'claude-fable-5-2') throw err(400, 'claude-fable-5-2 requires 30-day data retention'); return ok(ACE_JSON, b.model); });
  await askAce(l4, 'medium', 10000); assert.deepEqual(s4, [['claude-fable-5-2', 2], ['claude-opus-5-6', 2]], 'Fable 못 씀은 깊이 칸을 안 빼고 바로 Opus');
});

test('깊이를 안 주는 다른 승우 요청(대기 작전 결재 · 눌림 재확인 · 복기)은 예전 그대로 (Fable high→medium · 끝 칸 없음)', async () => {
  const seen = [];
  const l = mkLLM(async b => { seen.push(b); return ok('{}'); });
  await l.ask({ system: 's', user: 'u', schema: { type: 'object' }, effort: 'high', who: 'ACE', aceCache: true });
  await l.ask({ system: 's', user: 'u', schema: { type: 'object' }, effort: 'medium', who: 'ACE', aceCache: true });
  assert.deepEqual(seen.map(b => [b.output_config.effort, b.messages.length, b.max_tokens, (b.betas || []).includes(L.EFFORT_BETA)]), [['medium', 1, 16000, false], ['medium', 1, 16000, false]]);
  for (const b of seen) assert.equal(b.thinking, undefined);
  const src = read('app/js/agents.js');
  assert.equal((src.match(/ftAsk\(llm, q, f\)\)\(\{/g) || []).length + +/askA = [^\n]*ftAsk\(llm, q, ft\)/.test(src), 2, /* ⚡ v228.240 회의 결재는 askA 로 */ /* 👔 v228.111 회의 결재 요청을 aReq 로 (숫자표 다시 묻기가 같은 지시문) */ '🔧 고침 1: 점수별 깊이는 매수 결재 두 곳 (회의 결재 · 대기 작전 도착 결재) · 👔 v228.46 Haiku 끔일 때');
  assert.match(src, /effort: 'high', who: 'ACE', aceCache: true,\n  \}\), r = r0\.json;/, '눌림 재확인 그대로 (👔 v228.46 Haiku 끔이면 llm.ask)');
  assert.match(src, /effort: 'medium', who: 'ACE', aceCache: true,\n    \}, ft\)\);/, '대기 작전 결재: 작전을 만든 회의 점수로 깊이');
  assert.match(src, /const ft = ftPick\(\{ cs: w\?\.cs \}\)/);
});

test('잘리면(응답이 잘림) 16000 으로 한 번 더 · 같은 깊이 · 비용 합침 · 16000 이면 다시 안 함', async () => {
  const calls = [];
  const llm = { ask: async o => { calls.push([o.tierEffort, o.maxTokens]); if (calls.length === 1) throw Object.assign(new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'), { usd: 0.01 }); return { json: { decision: 'HOLD' }, usd: 0.02, model: 'claude-fable-5-2' }; } };
  const r = await F.ftAsk(llm, { who: 'ACE', effort: 'high' }, F.ftPick({ cs: 1.2 }));
  assert.deepEqual(calls, [['low', 6000], ['low', 16000]]);
  assert.ok(Math.abs(r.usd - 0.03) < 1e-12); assert.equal(r.cut, 1);
  const c2 = []; const llm2 = { ask: async o => { c2.push(o.maxTokens); throw Object.assign(new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'), { usd: 0.01 }); } };
  await assert.rejects(F.ftAsk(llm2, {}, F.ftPick({ cs: 3 })), /잘림/); assert.deepEqual(c2, [16000]);
  const c3 = []; const llm3 = { ask: async o => { c3.push(o.maxTokens); throw err(529, 'overloaded'); } };
  await assert.rejects(F.ftAsk(llm3, {}, F.ftPick({ cs: 1.2 })), /overloaded/); assert.deepEqual(c3, [6000], '다른 오류는 다시 안 보냄');
});

test('max_tokens 여유: 짧은 답(JSON ≈ 500 토큰)에 생각 몫 · 깊을수록 큼 · 예전 16000 보다 크지 않음', () => {
  assert.deepEqual(F.FT_MAX, { low: 6000, medium: 10000, high: 16000 });
  assert.ok(F.FT_MAX.low < F.FT_MAX.medium && F.FT_MAX.medium < F.FT_MAX.high && F.FT_MAX.high <= 16000);
  assert.ok(F.FT_MAX.low - 500 >= 5000, '얕게도 생각 몫 5000 토큰↑');
  assert.ok(L.llmTimeout(F.FT_MAX.low) >= L.LLM_TIMEOUT_MS);
});

// ── 3. 실제 회의(runResearch)에서 승우 요청이 그 회의 줄의 점수로 · 기록·거래 표시 ──
async function meeting(scoreFor, n = 1) {
  mem.clear();
  const store = {}, mk = k => ({ load: () => store[k] || {}, save: m => { store[k] = m; } });
  const llm = new L.LLM({ apiKey: '', model: S.DEFAULT_SETTINGS.model, agentModels: { ...S.DEFAULT_SETTINGS.agentModels }, seenStore: mk('seen'), gapStore: mk('gaps') });
  const bodies = []; let cur = null, meet = 0;
  const none = { metric: 'none', op: '>=', thr: 0 };
  const reply = who => {
    const it = [{ market: 'KRW-AAA', score: scoreFor(meet), view: 'v', evidence: ['e 1'] }];
    if (who === 'VIBE') return { regime: 'risk_on', summary: 's', evidence: ['x'], items: it };
    if (['TARO', 'DIANA', 'LEVI'].includes(who)) return { summary: who, items: it };
    if (who === 'NOVA') return { summary: 'NOVA', mood: '', news: [], items: [] };
    if (who === 'BULL' || who === 'BEAR') return { conclusion: '결론', text: '근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
    if (who === 'ZEN') return { verdict: 'BUY', conviction: 70, bull_best: 'b', bear_best: 'r', risk_codes: [], risk_evidence: '', thesis: 't', key_evidence: [], invalidation: 'i', summary: '판정' };
    if (who === 'BLITZ') return { stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' };
    if (['AGGR', 'NEUT', 'CONS'].includes(who)) return { view: 'v', key_risk: 'k', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1, premortem: 'p' };
    if (who === 'ACE') return { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: 'p', risk_codes: [], risk_evidence: '', summary: '산다 · 80 · 추세' };
    return {};
  };
  llm.client = { beta: { messages: { create: async body => { bodies.push({ meet, who: cur, body: JSON.parse(JSON.stringify(body)) }); return { model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reply(cur)) }], usage: { input_tokens: 1000, output_tokens: 400, cache_read_input_tokens: 3000 } }; } } } };
  const ai = { caches: true, models: w => llm.modelFor(w), ask: o => { cur = o.who; return llm.ask(o); } };
  const PK = p => ({ market: 'KRW-AAA', name: '에이', ticker: { price: p, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: p }, q: 0.5, sim: null, book: { spreadPct: 0.05 },
    sf: { price: p, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, kimchi: 1.1 });
  const ctx = k => ({ cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, relayUrl: '', relayIP: '', strongFast: false, usdKrw: 1000, aceHk: 'off' /* 👔 v228.46 Haiku 끔 = Fable 깊이 길 (켬은 acehk.test) */ }, snap: { picks: [PK(1000 + k * 7)], market: { btcKimchi: 0.9 } }, day: { trades: 2, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-25', btc15: 0.1, needConf: 65, reMin: () => null, weights: {}, agentLessons: () => [], agentRules: () => [], talkLines: [],
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) });
  const io = { say() {}, busy() {}, note() {}, recall: () => [] }, res = [];
  // 🔧 v226.34 고침 1: 바깥 인터넷(업비트·뉴스) 안 부름 · 가짜 fetch (Claude 는 위 가짜 client)
  const n0 = NET.length;
  for (let k = 0; k < n; k++) { meet = k; res.push(await A.runResearch(ai, ctx(k), io)); }
  const urls = NET.slice(n0);
  assert.ok(!urls.some(u => /anthropic/.test(u)), 'Claude API 를 직접 부르지 않음');
  return { bodies, res, urls };
}

test('실제 회의: 승우 결재 요청의 깊이 = 그 회의 점수판 줄(cs)의 화면 점수 · 재회의(다음 회의)는 새 줄 점수 · 기록·결과에 깊이', async () => {
  const { bodies, res } = await meeting(k => (k === 0 ? 2 : -0.5), 2);
  const aces = bodies.filter(x => x.who === 'ACE');
  assert.ok(aces.length >= 1, '승우를 부름');
  for (const x of aces) {
    const r = res[x.meet], row = r.board.find(b => b.market === 'KRW-AAA');
    const want = F.ftPick(row);
    assert.equal(x.body.model, 'claude-fable-5-2', '승우 기본 Fable');
    assert.deepEqual(x.body.messages.at(-1), { role: 'system', content: [], output_config: { effort: want.effort } }, `회의 ${x.meet} cs ${row.cs}`);
    assert.equal(x.body.max_tokens, want.maxTokens);
    assert.equal(x.body.thinking, undefined);
    assert.equal(r.ace?.aT, want.key, '결과 승우 답에 깊이 글자 (거래로 이어짐)');
  }
  const st = F.ftState(), day = Object.values(st.days)[0] || {}, tot = Object.values(day).reduce((a, v) => a + v[0], 0);
  assert.equal(tot, aces.length, '결재마다 한 번 기록');
  for (const v of Object.values(day)) assert.ok(v[2] > 0, '비용(원) 기록');
  // 다른 직원(강혁·동헌·도현 등)은 깊이 칸 없음
  for (const x of bodies.filter(y => y.who !== 'ACE')) assert.ok(!x.body.messages.some(m => m.role === 'system'), x.who);
});

test('실제 회의: 회의가 달라 깊이가 달라도 승우 캐시 앞부분(system)은 같은 규칙으로 만들어짐 (깊이 글자 없음)', async () => {
  const a = (await meeting(() => 2)).bodies.find(x => x.who === 'ACE')?.body;
  const b = (await meeting(() => 0.3)).bodies.find(x => x.who === 'ACE')?.body;
  assert.ok(a && b);
  assert.deepEqual(a.system.map(x => x.text), b.system.map(x => x.text), '고정 지시문 같음');
  assert.deepEqual(a.output_config, b.output_config, '맨 위 effort·답 형식 같음');
  assert.ok(!/얕게|약간 깊게|생각 깊이/.test(JSON.stringify(a.system) + JSON.stringify(a.messages[0])));
  assert.match(JSON.stringify(a.system), /결론과 이유를 한 줄\(60자 안\)로 · 확신 숫자는 confidence 에만/, '✂ 짧은 답 규칙 (고정 지시문)');
});

// ── 4. 점수대 성적 · 저장 ──
test('점수대 성적: 부른 수 · 매수율 · 1번 비용 · 거래 승률·평균 손익 · 30일만 · 예전 기록·이상한 값 안전', () => {
  mem.clear();
  const t0 = Date.parse('2026-12-01T03:00:00Z');
  for (let d = 0; d < 35; d++) F.ftRecord('l', d % 2 === 0, 30, t0 + d * 86400e3);
  F.ftRecord('m', true, 40, t0 + 34 * 86400e3); F.ftRecord('h', false, 55.55, t0 + 34 * 86400e3); F.ftRecord('zz', true, 1, t0); F.ftRecord('m', false, NaN, t0 + 34 * 86400e3);
  const st = F.ftState();
  assert.equal(Object.keys(st.days).length, 30, '30일만');
  const now = t0 + 34 * 86400e3, at = d => new Date(t0 + d * 86400e3).toISOString();
  const trades = [{ aT: 'l', pct: 1.2, pnl: 1200, at: at(30) }, { aT: 'l', pct: -0.6, pnl: -600, at: at(5) }, { aT: 'm', pct: 0.4, pnl: 400, at: at(34) }, { pct: 5, pnl: 9, at: at(34) }, { aT: 'q', pct: 1, at: at(34) }, { aT: 'h', pct: 'x', at: at(34) },
    { aT: 'l', pct: 9, pnl: 9000, at: at(4) } /* 30일 창 밖 (거래도 같은 창) */, { aT: 'l', pct: 9, pnl: 9000 } /* 날짜 없음 */, { aT: 'm', pct: 9, at: 'bad' }];
  const s = F.ftStats(trades, st, now);
  assert.equal(s.l.n, 30); assert.equal(s.l.buyPct, 50); assert.equal(s.l.krw, 30);
  assert.deepEqual([s.l.tn, s.l.winPct, s.l.avgPct, s.l.avgPnl], [2, 50, 0.3, 300]);
  assert.deepEqual([s.m.n, s.m.buyPct, s.m.krw, s.m.tn, s.m.winPct], [2, 50, 20, 1, 100]);
  assert.deepEqual([s.h.n, s.h.krw, s.h.tn, s.h.winPct], [1, 55.6, 0, null]);
  const line = F.ftLine(trades, st, now);
  assert.equal(F.ftFrom(now), '2026-12-06', '창 시작 = 오늘 포함 30일');
  assert.equal(F.ftStats(trades, st, now + 86400e3).l.n, 29, '하루 지나면 맨 앞날은 창 밖 (기록을 안 지워도)');
  assert.match(line, /얕게 30번 · 매수 50% · 거래 2건 승률 50% · 평균 \+0\.3% · 1번 30원/);
  assert.match(line, /약간 깊게 1번/);
  // 예전 폰: 기록 없음 · 이상한 값
  mem.clear(); assert.deepEqual(F.ftState(), { v: 1, days: {} });
  localStorage.setItem('pt.aceTierSt', '"oops"'); assert.deepEqual(F.ftState(), { v: 1, days: {} });
  localStorage.setItem('pt.aceTierSt', '{bad json'); assert.deepEqual(F.ftState(), { v: 1, days: {} });
  F.ftRecord('h', true, 50, t0); assert.equal(F.ftStats([], undefined, t0).h.n, 1, '망가진 기록 위에도 새로 씀');
  assert.match(F.ftLine([], { v: 1, days: {} }), /아직 기록 없음 \(어림: .*90원.*140원.*230원.*실제 값\)/);
  assert.equal(F.ftStats(null, null).l.n, 0);
});

test('거래 기록에 깊이(aT)가 매수 대기 → 보유 → 끝난 거래로 이어짐', () => {
  const src = read('app/js/engine.js');
  assert.match(src, /\/\^\[clmhx\]\$\/\.test\(res\.ace\?\.aT \|\| ''\) \? \{ aT: res\.ace\.aT \}/);
  assert.match(src, /\.\.\.\(p\.aT \? \{ aT: p\.aT \} : \{\}\)/);
  assert.match(src, /\.\.\.\(pos\.aT \? \{ aT: pos\.aT \} : \{\}\)/);
});

// ── 5. 승우 모델 Fable · 옮기기 · 백업 ──
const memLS = init => { const m = new Map(Object.entries(init)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
test('승우 기본 Fable 5.2 · 한 번만 옮김: Opus 5.6(예전 기본)·빈 칸 → Fable + aceEra · 직접 고른 다른 모델 그대로', () => {
  assert.equal(S.DEFAULT_SETTINGS.agentModels.ACE, 'claude-fable-5-2'); assert.equal(S.DEFAULT_SETTINGS.fabTierV, 1);
  const ls = memLS({ 'pt.settings': JSON.stringify({ agentModels: { ACE: 'claude-opus-5-6', ZEN: 'claude-sonnet-5-6' } }) });
  assert.equal(S.fabTier(ls, 777), 'claude-fable-5-2');
  const w = JSON.parse(ls.getItem('pt.settings'));
  assert.equal(w.agentModels.ACE, 'claude-fable-5-2'); assert.equal(w.agentModels.ZEN, 'claude-sonnet-5-6'); assert.equal(w.fabTierV, 1); assert.equal(w.fabTierSay, 1);
  assert.deepEqual(JSON.parse(ls.getItem('pt.aceEra')), { at: 777, from: 'claude-opus-5-6', to: 'claude-fable-5-2' });
  w.agentModels.ACE = 'claude-opus-5-6'; ls.setItem('pt.settings', JSON.stringify(w));
  assert.equal(S.fabTier(ls, 999), '', '두 번째는 안 함 (대표님이 다시 고른 Opus 그대로)');
  assert.equal(JSON.parse(ls.getItem('pt.settings')).agentModels.ACE, 'claude-opus-5-6');
  const l2 = memLS({ 'pt.settings': JSON.stringify({ model: 'claude-opus-5-6' }) }); S.fabTier(l2, 5);
  assert.equal(JSON.parse(l2.getItem('pt.settings')).agentModels.ACE, 'claude-fable-5-2', '칸 없음(그때 기본 Opus 5.6) → Fable');
  for (const m of ['claude-opus-5-5', 'claude-sonnet-5-6', 'claude-fable-5-2']) {
    const l3 = memLS({ 'pt.settings': JSON.stringify({ agentModels: { ACE: m } }) }); S.fabTier(l3, 5);
    const v = JSON.parse(l3.getItem('pt.settings')); assert.equal(v.agentModels.ACE, m, m); assert.equal(v.fabTierSay, undefined); assert.equal(l3.getItem('pt.aceEra'), null, m);
  }
  assert.equal(S.fabTier(memLS({}), 1), '', '새 폰 (설정 없음) 은 그대로');
  assert.equal(S.fabTier(memLS({ 'pt.settings': '{bad' }), 1), '', '망가진 설정도 안 멈춤');
});

test('v226.34 전 백업 불러오기: 같은 규칙 (Opus 5.6 → Fable + aceEra 새로) · 뒤 백업은 고른 값 그대로', () => {
  const ls = memLS({ 'pt.settings': JSON.stringify({ claudeKey: 'k' }) });
  const r = B.restoreBackup({ app: B.BACKUP_APP, data: { settings: JSON.stringify({ agentModels: { ACE: 'claude-opus-5-6' }, swap226V: 1 }), aceEra: JSON.stringify({ at: 1, from: 'a', to: 'b' }) } }, ls);
  assert.ok(r.ok, JSON.stringify(r));
  const v = JSON.parse(ls.getItem('pt.settings'));
  assert.equal(v.agentModels.ACE, 'claude-fable-5-2'); assert.equal(v.fabTierV, 1);
  const era = JSON.parse(ls.getItem('pt.aceEra')); assert.equal(era.to, 'claude-fable-5-2'); assert.equal(era.from, 'claude-opus-5-6'); assert.ok(era.at > 1, '백업의 옛 aceEra 대신 새 시각');
  const ls2 = memLS({ 'pt.settings': '{}' });
  B.restoreBackup({ app: B.BACKUP_APP, data: { settings: JSON.stringify({ agentModels: { ACE: 'claude-opus-5-6' }, fabTierV: 1, swap226V: 1 }) } }, ls2);
  assert.equal(JSON.parse(ls2.getItem('pt.settings')).agentModels.ACE, 'claude-opus-5-6', 'v226.34 뒤 백업은 고른 값 그대로');
});

// ── 6. 화면 · 비용 글 · 버전 ──
test('화면: ⚙ 승우 Fable 기본 · 깊이별 비용(어림 90/140/230원 · 한 달 어림) · 📋 일 보드 장치 · 💸 카드 · 버전 v226.34', () => {
  const html = read('app/index.html');
  const m = html.match(/<select name="am-ACE">([\s\S]*?)<\/select>/);
  assert.equal([...m[1].matchAll(/value="([^"]+)"/g)][1][1], 'claude-fable-5-2');
  assert.match(m[1], /1~1\.5점 얕게 약 90원 · 1\.5~2\.5점 보통 약 140원 · 2\.5점↑ 약간 깊게 약 230원/);
  assert.doesNotMatch(html, /약 30원 · 1\.5~2\.5점 보통 약 40원/, '예전 너무 낮은 값 없음');
  assert.match(m[1], /절반 비용/);
  assert.deepEqual(F.FT_KRW, { low: 90, medium: 140, high: 230 });
  assert.match(F.ftRule({ v: 1, days: {} }), /≤1 코드 관망 · 1~1\.5 미만 얕게\(어림 90원\) · 1\.5~2\.5 미만 보통\(어림 140원\) · 2\.5↑ 약간 깊게\(어림 230원\) · 한 달 어림: 하루 80번 다 부르면 약 34만원 \(크레딧 \$100 ≈ 15만원 넘음\)/);
  assert.equal(F.ftMonthKrw(), 336000);
  assert.match(F.ftRule({ v: 1, days: {} }, Date.now(), 40), /하루 40번 다 부르면 약 17만원 \(크레딧 \$100 ≈ 15만원 넘음\)/); // v228.5 ⚙ 한도 따라감
  assert.match(F.ftBudgetNote('x'), /하루 80번/);
  // 값 근거 (Fable 5.2 $8/$40 · 1450원): 보통 = 자료 2천 토큰 + 출력(답 300 + 생각 1700) ≈ 23 + 116 원 → 어림 140원 이 그 근처
  const krw = (inTok, outTok) => (inTok * 8 + outTok * 40) / 1e6 * 1450;
  for (const [k, out] of [['low', 1100], ['medium', 2000], ['high', 3600]]) { const v = krw(2000, out); assert.ok(Math.abs(F.FT_KRW[k] - v) / v < 0.15, `${k} ${v}`); }
  assert.ok(krw(1500, 300) > 30, '예전 30원은 답(300 토큰)과 자료만으로도 넘음');
  // 기록이 5번↑이면 실제 값
  const t = Date.parse('2026-12-20T03:00:00Z'), days = { '2026-12-20': { l: [5, 1, 600], m: [4, 1, 400] } };
  assert.match(F.ftRule({ v: 1, days }, t), /얕게\(실제 120원\) · 1\.5~2\.5 미만 보통\(어림 140원\)/);
  assert.match(read('app/js/jobs.js'), /devices: \['review', 'acemodel', 'acetier', 'combo'\]/);
  assert.match(read('app/js/kit.js'), /add\('acetier'/);
  assert.match(read('app/js/main.js'), /ftRule\(undefined, Date\.now\(\), aceCapOf\(engine\.cfg\)\)/);
  assert.match(read('app/js/main.js'), /S\.FAB226\.say/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.276';$/m);
  assert.match(read('app/sw.js'), /'js\/fabtier\.js'/);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.276'/);
  assert.match(read('app/README.md'), /v226\.34/);
});

test('📋 kit: 승우 생각 깊이 장치 한 줄 (기록 없음 · Fable 대신 Opus 표시)', async () => {
  mem.clear();
  const K = await import('../../app/js/kit.js');
  const rows = K.kitRows({ ...S.DEFAULT_SETTINGS, aceHk: 'off' }, { today: '2026-12-25' }); // 👔 v228.46 Haiku 끔 = Fable 줄
  const r = rows.find(x => x[3] === 'acetier');
  assert.ok(r, JSON.stringify(rows.map(x => x[3])));
  assert.match(r[1], /1~1\.5 얕게 · 1\.5~2\.5 보통 · 2\.5↑ 깊게/);
  assert.match(r[2], /점수대 성적/);
  const r2 = K.kitRows({ ...S.DEFAULT_SETTINGS, aceHk: 'off' }, { today: '2026-12-25', fableBad: 'x' }).find(x => x[3] === 'acetier');
  assert.match(r2[1], /Opus로 대신 · 같은 깊이/);
});

test('바깥 인터넷: 가짜 fetch 만 씀 (Claude API 주소 없음)', () => {
  assert.ok(!NET.some(u => /anthropic\.com/.test(u)), NET.join(' '));
});
