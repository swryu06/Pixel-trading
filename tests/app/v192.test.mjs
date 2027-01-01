// 🔧 v192 도현 빼기 버그 고침: 다인이 못 봐도 도현(ZEN) 안 부름 · 화면 이름 다인 · 다인 판정 이유 노트
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const Z = await import('../../app/js/zenoff.js');
const A = await import('../../app/js/agents.js');
const N = await import('../../app/js/names.js');
const J = await import('../../app/js/journal.js');
const OW = await import('../../app/js/owner.js');
const I = await import('../../app/js/inspect.js');
const { runResearch } = A;
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q; calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75, 1.5][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (who === 'ZEN') j = { verdict: 'AVOID', conviction: 62, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '거래대금이 너무 약해서 지금은 사지 않겠습니다.', risk_codes: ['sell_pressure'] };
      else j = (script[who] || []).shift() || { decision: 'HOLD', confidence: 40, size_multiplier: 1, summary: '관망' };
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, summary: '산다' };
const inspFake = spec => (b) => { const s = spec[b.market]; if (!s) return null; const ip = { v: s.act, P: s.P ?? 0.2, C: s.C ?? 0.1, pv: 1 }; return { ip, r: { by: [] }, live: !!s.live, act: s.act, audit: !!s.audit, line: `🔍 ${b.name} → ${s.act}`, aceLine: '', note: { summary: 'x', sections: [] } }; };
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const ctx = (insp, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, inspectPanel: 'auto', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...(insp ? { insp } : {}), ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };

test('🔧 도현 빼기 + 다인 못 봄 (규칙 전 · ⚙ 다인 끔 · ⚙ 다인 그림자 · 검사 실패): 도현(ZEN) 절대 안 부름 · 토론 → 승우', async () => {
  const cases = [
    ['규칙 전 (a0 null)', null, {}],
    ['⚙ 다인 끔', () => null, { inspectPanel: 'off' }],
    ['⚙ 다인 그림자 (안 사기)', inspFake({ 'KRW-AAA': { act: 'N', C: 1.2 }, 'KRW-BBB': { act: 'N', C: 1 } }), { inspectPanel: 'shadow' }],
    ['검사 실패', () => { throw new Error('검사 실패'); }, {}],
  ];
  for (const [nm, insp, cfg] of cases) {
    mem.clear();
    const llm = fakeLLM({ BLITZ: [PLAN, PLAN], ACE: [{ decision: 'HOLD', confidence: 40, size_multiplier: 1, summary: '관망' }, { ...BUY }] }, PICKS), o = io();
    const r = await runResearch(llm, ctx(insp, {}, cfg), o);
    assert.ok(!llm.calls.includes('ZEN'), `${nm}: ${llm.calls.join(',')}`);
    assert.ok(llm.calls.includes('BULL') && llm.calls.includes('ACE'), `${nm}: 토론·승우는 함`);
    assert.ok(!o.said.some(([a, t]) => a === 'ZEN' && /판정 (회피|관망|매수)/.test(t)), `${nm}: 도현 판정 말 없음`);
    for (const x of [r, ...(r.others || [])]) { assert.ok(x.zo, nm); assert.equal(x.zo.ia, null, nm); assert.notEqual(x.reason, 'zen', nm); assert.equal(x.zen?.zo, 1, nm); }
    assert.equal(Z.capRead().n, 2, `${nm}: 승우 결재 두 번 셈 ('확실' 아님)`);
    if (cfg.inspectPanel === 'off') assert.ok(!o.said.some(([a, t]) => a === 'INSP' && /다인|감사/.test(t) && /못 봐요|못 봄|감사 →/.test(t)), `${nm}: 🔍 v228.103 끔이면 '못 봐요' 줄 없음`);
    else assert.ok(o.said.some(([a, t]) => a === 'INSP' && /다인이 이번엔 못 봐요/.test(t)), nm);
  }
});

test('🔧 다인 못 봄 + 승우 한도 다 씀 → zocap 으로 멈춤 (토론·승우·도현 안 부름)', async () => {
  mem.clear();
  S.save('zoCap', { d: Z.kstDay(Date.now()), n: 200 }); // 🔧 v226.33 기본 한도 80 · 🔓 v228.x 160
  const llm = fakeLLM({}, PICKS);
  const r = await runResearch(llm, ctx(null), io());
  assert.ok(!llm.calls.some(w => ['ZEN', 'BULL', 'BEAR', 'ACE', 'BLITZ'].includes(w)), llm.calls.join(','));
  assert.equal(r.reason, 'zocap'); assert.equal(r.zo.cap, 1); assert.equal(r.zo.ia, null);
});

test('📝 v229 엔진 표시(ctx.zenOff) 없는 옛 길만 예전 도현 판정 · ⚙ 끔은 무시 · 화면 이름은 늘 다인', async () => {
  mem.clear();
  const llm = fakeLLM({}, PICKS);
  const r = await runResearch(llm, ctx(null, { zenOff: undefined }, { dainPass: 'off' /* 🏅 v228.180 예전 길 */ }), io());
  assert.ok(llm.calls.includes('ZEN')); assert.equal(r.zo, undefined); assert.equal(r.reason, 'zen');
  assert.equal(N.dispWho('ZEN', { zenOff: false }), 'INSP'); assert.equal(N.dispName('ZEN', { zenOff: false }), '다인');
  assert.equal(N.dispWho('BLITZ', S.DEFAULT_SETTINGS), 'INSP', '성안도 다인으로 보임 (기록 키는 BLITZ)');
});

test('🔧 judge 의 도현 AI 호출은 도현 빼기(zx)가 아닐 때만 · ⭐ 빠른 길·⭐ 추가·재회의도 같은 judge', () => {
  const src = read('app/js/agents.js');
  assert.equal((src.match(/who: 'ZEN'/g) || []).length, 1, '판정 1곳 (📝 v229 교훈 메모는 다인 몫 INSP)');
  const i = src.indexOf("effort: ZEN_EFFORT, who: 'ZEN'"), g = src.lastIndexOf('if (zx) {', i);
  assert.ok(g > 0 && i - g < 4000 && !src.slice(g, i).includes('if (zoc) {'), '판정 호출 바로 앞이 zx 가드');
  assert.match(src, /const zx = zo; \/\/ 도현 AI 안 부름/);
  assert.match(src, /io\.gather\?\.\([^;]*zo \? \['BULL', 'BEAR'\] : \['BULL', 'BEAR', 'ZEN'\]/);
  assert.ok(!/다인 못 보면 도현/.test(read('app/js/settingsui.js')));
});

test('🏷 화면 이름: dispWho (도현 빼기면 ZEN → INSP · 기록 키 그대로) · 콘솔·진행 줄·노트·실장 · 상태 줄 한국 이름', () => {
  assert.equal(N.dispWho('ZEN', S.DEFAULT_SETTINGS), 'INSP'); assert.equal(N.dispName('ZEN', S.DEFAULT_SETTINGS), '다인');
  assert.equal(N.dispWho('ZEN', {}), 'INSP', '예전 설정(zenOff 없음)도 켬과 같음 (엔진 !== false)');
  assert.equal(N.dispWho('ZEN'), 'INSP', '📝 v229 cfg 없어도 다인'); assert.equal(N.dispWho('ACE', S.DEFAULT_SETTINGS), 'ACE');
  // 상태 줄: 'ZEN 관망' 같은 영어 키 없음
  assert.equal(J.OUTCOME_LABEL.zen[0], '다인 관망'); assert.equal(J.OUTCOME_LABEL.ace[0], '승우 관망'); assert.equal(J.OUTCOME_LABEL.guard[0], '리스크 팀 반대');
  const now = Date.now();
  assert.equal(OW.verdictWhy({ reason: 'zen', at: now }, now, S.DEFAULT_SETTINGS), '다인 관망 (방금)');
  assert.equal(OW.verdictWhy({ reason: 'zen', at: now }, now, { zenOff: false }), '다인 관망 (방금)', '📝 v229 늘 다인');
  assert.ok(!/ZEN|ACE|GUARD/.test(Object.keys(J.OUTCOME_LABEL).map(k => OW.verdictWhy({ reason: k, at: now }, now, S.DEFAULT_SETTINGS)).join(' ')));
  const ow = read('app/js/owner.js'); assert.match(ow, /verdictWhy\(J\.lastOutcome\(\), now, engine\.cfg\)/);
  const m = read('app/js/main.js');
  assert.match(m, /const w = dw\(l\.who\), a = AGENTS\[w\]/); assert.match(m, /nameOf\(w\)\)\}<\/span><span class="role">\$\{esc\(rosterUi\(w\)/); assert.match(m, /const rosterUi = k => \(k === 'INSP' && engine\?\.cfg\?\.inspectPanel === 'off' \? `계획만 \(감사 꺼짐 [^\n]+ : k === 'INSP' && engine\?\.cfg\?\.dainAi !== true \? [^:]+ : ROSTER\[k\]\);/); // 📝 v228.20 다인 계획이 코드면 화면 직책도
  assert.match(m, /const nm = dw\(name\)/); assert.match(m, /office\.say\(dw\(l\.who\)/); assert.match(m, /nameOf\(dw\(x\.who\)\)/);
  assert.match(m, /function openSheet\(k\) \{\n  k = dw\(k\);/);
  assert.match(A.ROSTER.INSP, /^감사관 · 매매 계획/);
});

test('🔍 다인 판정 이유 노트: inspPre rec (검사원 4명 표·규칙·지금 값) → 최근 10개 · 새것 먼저 · 같은 회의·코인은 한 줄 · 한도·승우 표시', () => {
  mem.clear();
  const rule = { id: 'r15_hi', metric: 'r15', op: '>=', thr: 1, side: 'pro', contrast: 0.5, t: 3 };
  const by = I.INSPECTORS.map(x => ({ id: x.id, side: x.side, w: 1, S: x.id === 'go' ? 1.2 : 0, fired: x.id === 'go' ? [{ id: rule.id, s: 1, rule, v: 1.1 }] : [], own: {} }));
  const snap = { at: 'T1' }, self = { cfg: { ...S.DEFAULT_SETTINGS, inspectPanel: 'auto' }, inspM: { snap, of: () => ({ ip: { v: 'B', P: 1.2, C: 0, pv: 1 }, r: { by } }) } };
  const x = I.methods.inspPre.call(self, { market: 'KRW-AAA', name: '에이' }, snap, { px: 1000, stage: 'pre', zo: 1 });
  assert.ok(x?.rec); assert.equal(x.rec.k, 'T1|KRW-AAA'); assert.equal(x.rec.by.length, 4);
  assert.deepEqual(x.rec.by.map(b => b.ko), I.INSPECTORS.map(i => i.ko));
  assert.match(x.rec.by[0].f[0].t, /이상/); assert.equal(x.rec.by[0].f[0].v, 1.1);
  assert.match(x.rec.fate, /토론 → 다인 계획 → 리스크 팀 → 승우로/); // 📝 v229
  // 쌓기
  for (let i = 0; i < 12; i++) Z.auditPush({ ...x.rec, k: `T${i}|KRW-${i}`, m: `KRW-${i}`, name: `코인${i}` }, 1e12 + i * 60e3);
  let L = Z.auditLog(); assert.equal(L.length, 10); assert.equal(L[0].name, '코인11', '새것 먼저');
  Z.auditPush({ ...x.rec, k: 'T11|KRW-11', m: 'KRW-11', name: '코인11', v: 'N', act: 'N', P: 0, C: 1, fate: '토론 전에 거름 (토론·승우 안 부름)' });
  L = Z.auditLog(); assert.equal(L.length, 10); assert.equal(L.filter(y => y.k === 'T11|KRW-11').length, 1, '같은 회의·코인은 한 줄');
  assert.ok(Z.auditMark('T10|KRW-10', { ace: 'BUY' })); assert.ok(Z.auditMark('T9|KRW-9', { cap: 1 }));
  const n = Z.auditNote();
  assert.match(n.summary, /최근 감사 10개 \(새것 먼저\)/); assert.equal(n.sections.length, 10);
  const s0 = n.sections[0], all = JSON.stringify(n);
  assert.match(s0.h, /코인11 · 안 사기/); assert.match(JSON.stringify(s0), /사기 쪽 P 0 vs 안 사기 쪽 C 1/); assert.match(JSON.stringify(s0), /결과: 토론 전에 거름/);
  assert.match(JSON.stringify(n.sections[1]), /👑 승우 매수/); assert.match(JSON.stringify(n.sections[2]), /승우 한도로 멈춤/);
  assert.match(JSON.stringify(n.sections[1]), /✅ 확실/, 'P 1.2 · C 0 → 확실');
  for (const i of I.INSPECTORS) assert.ok(all.includes(i.ko), i.ko);
  assert.match(all, /지금 1\.1/); assert.ok(!/undefined|NaN/.test(all));
  assert.equal(Z.auditNote([]).sections.length, 0);
});

test('🔍 회의에서 다인이 말하면 노트에 쌓임 (note INSP = 최근 감사 · 결과 표시)', async () => {
  mem.clear();
  const mk = (b, act, P, C) => { const rec = { k: `M|${b.market}`, m: b.market, name: b.name, v: act, act, P, C, live: 0, zo: 1, audit: 0, stage: 'pre', fate: act === 'B' ? '토론 → 리스크 팀 → 승우로' : '토론 전에 거름 (토론·승우 안 부름)', by: [], pro: '', con: '' };
    return { ip: { v: act, P, C, pv: 1 }, r: { by: [] }, live: false, act, audit: false, line: `🔍 ${b.name} 감사 → ${act}`, aceLine: '', note: { summary: 'x', sections: [] }, rec }; };
  const insp = b => (b.market === 'KRW-AAA' ? mk(b, 'B', 1.2, 0) : mk(b, 'N', 0, 1));
  const llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ decision: 'HOLD', confidence: 40, size_multiplier: 1, summary: '관망' }] }, PICKS), o = io();
  await runResearch(llm, ctx(insp), o);
  assert.ok(!llm.calls.includes('ZEN'));
  const L = Z.auditLog(); assert.equal(L.length, 2); assert.equal(L[0].m, 'KRW-BBB'); assert.equal(L[1].m, 'KRW-AAA'); assert.equal(L[1].ace, 'HOLD'); assert.ok(!L[0].ace);
  const last = o.notes.filter(([a]) => a === 'INSP').at(-1)[1];
  assert.equal(last.sections.length, 2); assert.match(JSON.stringify(last), /👑 승우 관망/); assert.match(JSON.stringify(last), /토론 전에 거름/);
  // 화면: 다인을 누르면 (사무실·콘솔 이름) 이 노트
  const m = read('app/js/main.js');
  assert.match(m, /const al = k === 'INSP' \? auditLog\(\) : \[\];\n  const n = al\.length \? \{ \.\.\.auditNote\(al\)/); assert.match(m, /box\.onclick \|\|= e =>/); assert.match(m, /\.who\[data-who\]/);
});

test('💸 다인 못 봄(도현도 없음) → ⭐ 지름길 없음 (🚩 선발대·⭐ 빠른 길·⭐ 완화 · 꼭 토론) · 다인 사기면 예전 그대로', async () => {
  const scouts = [];
  const scout = async p => { scouts.push(p.market); };
  for (const [nm, insp, cfg, want] of [
    ['규칙 전', null, {}, false], ['⚙ 다인 그림자', inspFake({ 'KRW-AAA': { act: 'B', P: 2, C: 0 }, 'KRW-BBB': { act: 'B', P: 2, C: 0 } }), { inspectPanel: 'shadow' }, false],
    ['다인 사기', inspFake({ 'KRW-AAA': { act: 'B', P: 2, C: 0 }, 'KRW-BBB': { act: 'B', P: 2, C: 0 } }), {}, true],
  ]) {
    mem.clear(); scouts.length = 0;
    const llm = fakeLLM({ BLITZ: [PLAN, PLAN], ACE: [{ ...BUY }, { ...BUY }] }, PICKS), o = io();
    const r = await runResearch(llm, ctx(insp, { strongOn: true, scout, scoreNeed: 0.1 }, { ...cfg, strongFast: true, style: 'scalp', scalpMode: true }), o);
    assert.ok(!llm.calls.includes('ZEN'), nm);
    const xs = [r, ...(r.others || [])].filter(x => x?.zo);
    assert.ok(xs.length, nm);
    if (want) { assert.ok(xs.some(x => x.strong), `${nm}: ⭐ 그대로 (시험이 ⭐ 를 실제로 켬)`); assert.ok(scouts.length, `${nm}: 선발대도 실제로 감`); continue; }
    for (const x of xs) assert.ok(!x.strong, `${nm}: ⭐ 없음 ${x.market} ${x.reason} ${JSON.stringify(x.zo)}`);
    assert.deepEqual(scouts, [], `${nm}: 선발대 없음`);
    assert.ok(llm.calls.includes('BULL'), `${nm}: 꼭 토론`);
  }
});

test('📦 v192: 서비스 워커 pt-v198 · README v192', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.267';$/m);
  const md = read('app/README.md'); assert.match(md, /## 🔧 v192 도현 빼기 버그 고침/); assert.match(md, /서비스 워커 `pt-v192`/); assert.match(md, /\*\*v192\*\*/);
});
