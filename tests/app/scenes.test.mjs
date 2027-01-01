// 🔁 비슷한 장면 오답노트: 비슷한 장면 찾기 · 높게 준/낮게 준 나눔 · 도현·승우 판정 붙이기 · 기억 · 지시문에 붙는지
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const { sceneIndex, neighbors, analystLine, judgeLine, sceneLines, sceneBlock, sceneMark, SCENE, SCENE_HEAD, _resetScenes } = await import('../../app/js/scenes.js');
const { save, DEFAULT_SETTINGS } = await import('../../app/js/store.js');
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const { splitSystem } = await import('../../app/js/llm.js');
const { runResearch, sceneNotes } = await import('../../app/js/agents.js');

const NOW = { r15: 1.2, pos: 85, valX: 2.1 };
let seq = 0;
const at = () => new Date(Date.UTC(2026, 11, 1) + (seq++) * 60e3).toISOString();
// 지금과 비슷한 장면(조금씩 흔들림) / 아주 다른 장면
const near = (i, o = {}) => ({ src: 'TEAM', at: at(), market: `KRW-N${i}`, total: 1, need: 1, parts: { TARO: 0, NOVA: 0, VIBE: 0, ...o.parts }, rk: { r15: 1.2 + (i % 3) * 0.05, pos: 85 - (i % 4), valX: 2.1 + (i % 2) * 0.1 }, xr: o.xr ?? 0, ...(o.at ? { at: o.at } : {}) });
const far = i => ({ src: 'TEAM', at: at(), market: `KRW-F${i}`, total: 0, need: 1, parts: { TARO: 2, NOVA: 2, VIBE: 2 }, rk: { r15: -3 + i * 0.1, pos: 5 + i, valX: 0.3 }, xr: 0.5 });
// TARO 가 2점 준 6번은 -0.3%, 0점 준 6번은 +0.1% (높게 준 쪽이 손해 = 실수 패턴)
const mistake = () => [...Array.from({ length: 6 }, (_, i) => near(i, { parts: { TARO: 2, NOVA: 1, VIBE: 0 }, xr: -0.3 })), ...Array.from({ length: 6 }, (_, i) => near(i + 6, { parts: { TARO: 0, NOVA: 1, VIBE: 0 }, xr: 0.1 })), ...Array.from({ length: 10 }, (_, i) => far(i))];

test('🔁 비슷한 장면: 가까운 장면만(최대 K개) · 너무 적으면 null · 이번 회의 시각은 뺌 · 쓸 수 없는 기록은 안 씀', () => {
  _resetScenes();
  const list = mistake();
  list.push({ ...near(99), rk: { r15: 1.2, pos: 85 } }, { ...near(98), xr: null }, { ...near(97), parts: undefined }, { src: 'TARO', at: at(), market: 'KRW-X', score: 2 });
  const idx = sceneIndex(list);
  assert.equal(idx.n, 22);                                               // 거래대금 없는 rk · 채점 전(xr null) · parts 없는 기록 · 다른 직원 기록은 뺌
  const nb = neighbors(NOW, idx);
  assert.equal(nb.length, 12); assert.ok(nb.every(r => r.market.startsWith('KRW-N')));  // 아주 다른 장면 10개는 거리 밖
  assert.equal(neighbors({ r15: -3, pos: 5, valX: 0.3 }, idx).length, 10);
  assert.equal(neighbors({ r15: 1.2, pos: 85 }, idx), null);              // 지금 장면 숫자가 모자라면 말 안 함
  assert.equal(neighbors(NOW, idx, { at: list[0].at }).length, 11);       // 이번 회의 기록은 뺌
  assert.equal(neighbors(NOW, idx, { only: r => r.parts.TARO >= 1 }), null); // 6개 < 최소 8개
  // K개까지만, 가까운 순서
  const many = Array.from({ length: 30 }, (_, i) => near(i));
  assert.equal(neighbors(NOW, sceneIndex(many)).length, SCENE.K);
  assert.equal(neighbors(NOW, sceneIndex([])), null);
});

test('🔁 애널리스트 한 줄: +1점 이상 vs 0점 이하로 나눔 · ❌ 실수 패턴 · ✅ 잘한 패턴 · 높게 준 장면이 적으면 안 보여 줌', () => {
  _resetScenes();
  const idx = sceneIndex(mistake());
  const l = analystLine('TARO', '에이', NOW, idx);
  assert.equal(l, '🔁 에이: 지금(15분 +1.2% · 1시간 범위 85% · 거래대금 2.1배)과 비슷한 장면 12번 — 당신이 +1점 이상 준 6번 평균 -0.30% (이득 0/6), 0점 이하 준 6번 +0.10% ❌');
  assert.ok(l.length < 120, `${l.length}자`);                 // 한 줄 110자 안팎
  assert.equal(analystLine('VIBE', '에이', NOW, idx), '');                 // 영민은 +1 이상 준 적이 없음 → 안 보여 줌
  assert.match(analystLine('NOVA', '에이', NOW, idx), /\+1점 이상 준 12번 평균 -0\.10% \(이득 6\/12\), 0점 이하 준 적 없음 ❌$/);
  // 높게 준 쪽이 이득이고 더 나음 → ✅
  _resetScenes();
  const good = mistake().map(p => p.src === 'TEAM' && p.market.startsWith('KRW-N') ? { ...p, xr: -p.xr } : p);
  assert.match(analystLine('TARO', '에이', NOW, sceneIndex(good)), /평균 \+0\.30% \(이득 6\/6\), 0점 이하 준 6번 -0\.10% ✅$/);
  assert.equal(sceneMark({ n: 5, avg: 0.1 }, { n: 5, avg: 0.2 }), '');     // 이득이지만 낮게 준 쪽이 더 나음 → 표시 없음
  assert.equal(sceneMark({ n: 5, avg: -0.1 }, { n: 5, avg: -0.2 }), '');
  assert.equal(sceneMark({ n: 5, avg: -0.1 }, { n: 0, avg: null }), ' ❌');
  // 후보 순서대로 최대 5개, 줄 없는 후보는 빠짐
  const items = [{ name: '먼', rk: { r15: 4, pos: 50, valX: 7 } }, ...Array.from({ length: 7 }, (_, i) => ({ name: `코인${i}`, rk: NOW }))];
  const ls = sceneLines('TARO', items, idx);
  assert.equal(ls.length, 4); assert.match(ls[0], /^🔁 코인0:/);          // 비슷한 장면이 없는 후보는 빠지고, 앞 5개 중 남은 4개
});

test('🔁 도현·승우 한 줄: 같은 회의(시각·코인) 판정을 붙임 · 규칙이 바꾼 판정(forced)·코드가 채운 확신(noCal)·대기 작전 결재(시각 다름)는 안 붙음', () => {
  _resetScenes();
  const team = Array.from({ length: 12 }, (_, i) => near(i, { xr: i < 5 ? -0.4 : 0.05 }));
  const v = (src, p, verdict, o = {}) => ({ src, at: p.at, market: p.market, verdict, conf: 70, ...o });
  const list = [...team, ...Array.from({ length: 6 }, (_, i) => far(i)),
    ...team.map((p, i) => v('ZEN', p, i < 5 ? 'BUY' : 'HOLD')),
    ...team.slice(0, 5).map(p => v('ACE', p, 'BUY')), ...team.slice(5).map(p => v('ACE', p, 'HOLD'))];
  list.push(v('ZEN', team[6], 'BUY', { forced: 'HOLD' }));                 // 규칙이 바꾼 판정은 본인 판단이 아님 → 원래 HOLD 그대로
  list.push(v('ACE', team[7], 'BUY', { noCal: true }));                    // 코드가 채운 확신
  list.push({ ...v('ACE', team[8], 'BUY'), at: at() });                   // 대기 작전 결재 (시각이 다름)
  const idx = sceneIndex(list);
  assert.deepEqual(idx.pool.find(r => r.market === team[6].market).v, { ZEN: 'HOLD', ACE: 'HOLD' });
  assert.equal(idx.pool.filter(r => r.v.ZEN === 'BUY').length, 5);
  assert.equal(judgeLine('ZEN', '에이', NOW, idx), '🔁 에이: 지금(15분 +1.2% · 1시간 범위 85% · 거래대금 2.1배)과 비슷한 장면에서 당신이 BUY 한 5번 평균 -0.40% (이득 0/5), 안 산 7번 +0.05% ❌');
  assert.match(judgeLine('ACE', '에이', NOW, idx), /BUY 한 5번 평균 -0\.40% \(이득 0\/5\), 안 산 7번/);
  assert.deepEqual(sceneLines('ZEN', [{ name: '에이', rk: NOW }, { name: '비', rk: NOW }], idx).length, 1); // 판정 직원은 심사하는 후보 하나만
  // 판정한 장면이 8개 미만이면 (TEAM 기록이 많아도) 말 안 함
  _resetScenes();
  const few = [...team, ...team.slice(0, 7).map(p => v('ZEN', p, 'BUY'))];
  assert.equal(judgeLine('ZEN', '에이', NOW, sceneIndex(few)), '');
  // BUY 한 장면이 4개 미만이면 말 안 함
  _resetScenes();
  const lowBuy = [...team, ...team.map((p, i) => v('ZEN', p, i < 3 ? 'BUY' : 'AVOID'))];
  assert.equal(judgeLine('ZEN', '에이', NOW, sceneIndex(lowBuy)), '');
});

test('🔁 줄이 없으면 빈 문자열(비용 0) · 머리말은 한 번', () => {
  assert.equal(sceneBlock([]), '');
  assert.equal(sceneBlock(null), '');
  assert.deepEqual(sceneLines('TARO', [], sceneIndex([])), []);
  assert.deepEqual(sceneLines('TARO', [{ name: 'a', rk: NOW }], sceneIndex([])), []);
  const b = sceneBlock(['줄1', '줄2']);
  assert.equal(b, `${SCENE_HEAD}\n줄1\n줄2`);
  assert.equal(b.split('오답노트').length, 2);
});

test('🔁 기억: 같은 기록이면 다시 계산 안 함 · 기록이 늘거나 채점(xr)만 바뀌어도 다시 계산', () => {
  _resetScenes();
  const list = mistake();
  const a = sceneIndex(list);
  assert.equal(sceneIndex(list), a);
  assert.equal(sceneIndex(structuredClone(list)), a);                   // 같은 내용이면 저장소에서 새로 읽어도 그대로
  const grown = [...list, near(50, { xr: 1 })];
  const b = sceneIndex(grown);
  assert.notEqual(b, a); assert.equal(b.n, a.n + 1);
  const pend = [...list, { ...near(51), xr: null }], c = sceneIndex(pend);
  assert.equal(c.n, a.n);
  pend.at(-1).xr = 0.2;                                                   // 길이 그대로, 채점만 됨
  const d = sceneIndex(pend);
  assert.notEqual(d, c); assert.equal(d.n, a.n + 1);
});

// ── 회의 지시문에 붙는지 (가짜 AI로) ──
const spick = (m, name, sf) => ({ market: m, name, ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf: { m5: { atrPct: 0.4 }, ...sf }, q: 0, sim: null, book: null });
function fakeLLM(picks) {
  const calls = [];
  const script = {
    ZEN: [{ verdict: 'BUY', conviction: 75, bull_best: '', bear_best: '', risk_codes: [], risk_evidence: '', thesis: '', key_evidence: [], invalidation: '', summary: '판정', ng: 0 }], // 📏 v206 ng: 숫자 근거 판정 끝 (이 시험과 상관없게)
    BLITZ: [{ stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' }],
    ACE: [{ decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '산다' }],
  };
  return {
    calls,
    async ask(a) {
      calls.push(a);
      const items = picks.map(p => ({ market: p.market, score: 2, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (a.who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(a.who)) j = { summary: a.who, mood: '', news: [], items: a.who === 'NOVA' ? [] : items };
      else if (a.who === 'BULL' || a.who === 'BEAR') return { text: `${a.who} 의견`, json: null };
      // 📏 v206: 숫자 근거 없는 토론이면 도현 확신을 50 쪽으로 → 이 시험은 그와 상관없게 도현 근거에 숫자
      else j = script[a.who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const mctx = (picks, o = {}) => ({
  cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'scalp', relayUrl: '', relayIP: '', riskTeam: false, maxReview: 1, debateRounds: 1, ...o }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], btc15: 0.1,
  newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65,
});
const io = () => { const notes = []; return { notes, say() {}, busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };

test('🔁 회의: AI 직원(민재·기찬·영민·도현·승우) 지시문의 바뀌는 부분에 오답노트 · 줄 없는 후보는 빠짐 · 스윙·끄면 없음', async () => {
  _resetScenes();
  const team = Array.from({ length: 12 }, (_, i) => near(i, { parts: { TARO: i < 6 ? 2 : 0, NOVA: 0, VIBE: i < 5 ? 1 : 0, DIANA: i < 4 ? 1 : 0, LEVI: i < 4 ? 1.5 : -1 }, xr: i < 6 ? -0.3 : 0.1 }));
  const v = (src, p, verdict) => ({ src, at: p.at, market: p.market, verdict, conf: 70 });
  save('preds', [...team, ...Array.from({ length: 10 }, (_, i) => far(i)), ...team.map((p, i) => v('ZEN', p, i < 6 ? 'BUY' : 'HOLD')), ...team.map((p, i) => v('ACE', p, i < 4 ? 'BUY' : 'HOLD'))]);
  const picks = [spick('KRW-AAA', '에이', { ret15m: 1.2, posIn60mRangePct: 85, value5mVsAvg: 2.1 }), spick('KRW-BBB', '비비', { ret15m: 0.2, posIn60mRangePct: 40, value5mVsAvg: 1 })];
  const llm = fakeLLM(picks), o = io();
  const r = await runResearch(llm, mctx(picks), o);
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'BUY');
  const sys = who => llm.calls.find(c => c.who === who)?.system || '';
  for (const who of ['TARO', 'VIBE', 'ZEN', 'ACE', 'DIANA', 'LEVI']) { // 재윤·헌재는 코드 직원을 끈 때만 AI
    const { stat, moved } = splitSystem(sys(who));
    assert.ok(!stat.includes('비슷한 장면 오답노트'), `${who}: 고정 지시문(캐시)엔 안 들어감`);
    const blk = moved.find(t => t.startsWith(SCENE_HEAD));
    assert.ok(blk, `${who}: 바뀌는 부분에 오답노트`);
    assert.ok(!blk.includes('비비'), `${who}: 비슷한 장면이 없는 후보는 빠짐`);
  }
  assert.match(sys('TARO'), /🔁 에이: .*\+1점 이상 준 6번 평균 -0\.30% \(이득 0\/6\), 0점 이하 준 6번 \+0\.10% ❌/);
  assert.match(sys('VIBE'), /🔁 에이: .*\+1점 이상 준 5번/);
  assert.ok(!sys('NOVA').includes('비슷한 장면 오답노트') && !sys('NOVA').includes('🔁'), '기찬이 +1 이상 준 장면이 없으면 안 붙음 (비용 0)');
  assert.match(sys('ZEN'), /비슷한 장면에서 당신이 BUY 한 6번 평균 -0\.30% \(이득 0\/6\), 안 산 6번 \+0\.10% ❌/);
  assert.match(sys('ACE'), /비슷한 장면에서 당신이 BUY 한 4번 평균 -0\.30%/);
  for (const who of ['BULL', 'BEAR', 'BLITZ']) assert.ok(!sys(who).includes('비슷한 장면 오답노트'), `${who}: 대상 아님`);
  // 직원 메모(누르면 보임)에 보여 준 줄
  const taroNote = o.notes.filter(([a]) => a === 'TARO').at(-1)[1];
  assert.ok(taroNote.sections.some(s => /보여 준 비슷한 장면 오답노트 \(1줄\)/.test(s.h)));
  assert.ok(o.notes.some(([a, n]) => a === 'ACE' && n.sections.some(s => /오답노트/.test(s.h))));
  // 스윙 · 설정으로 끄면 안 붙음
  assert.deepEqual(sceneNotes('TARO', mctx(picks, { style: 'swing' }), picks), []);
  assert.deepEqual(sceneNotes('TARO', mctx(picks, { sceneNotes: false }), picks), []);
  assert.equal(sceneNotes('TARO', mctx(picks), picks).length, 1);
  const llm2 = fakeLLM(picks);
  await runResearch(llm2, mctx(picks, { sceneNotes: false }), io());
  assert.ok(!llm2.calls.some(c => String(c.system).includes('비슷한 장면 오답노트')));
  save('preds', []);
});

test('🔁 승우 대신 코드가 정한 판정(code)은 승우 본인 판단이 아님 → 오답노트에서 뺌 · 엔진이 code 표시를 남김', async () => {
  _resetScenes();
  const team = Array.from({ length: 12 }, (_, i) => near(i, { xr: i < 5 ? -0.4 : 0.05 }));
  const v = (src, p, verdict, o = {}) => ({ src, at: p.at, market: p.market, verdict, conf: 70, ...o });
  // 승우 BUY 5번 중 4번은 코드 판정 → 승우 본인 BUY 는 1번뿐이라 말 안 함
  const list = [...team, ...team.map((p, i) => v('ACE', p, i < 5 ? 'BUY' : 'HOLD', i < 4 ? { code: true } : {}))];
  const idx = sceneIndex(list);
  assert.equal(idx.pool.filter(r => r.v.ACE === 'BUY').length, 1);
  assert.equal(idx.pool.filter(r => r.v.ACE).length, 8);
  assert.equal(judgeLine('ACE', '에이', NOW, idx), '');
  // 코드가 대신 판정하면 결과에 code 표시 · 승우 AI 는 안 부름 · 오답노트도 안 보여 줌
  const { load: ld } = await import('../../app/js/store.js');
  const good = { code: 'BUY', ace: 'BUY', conf: 80, need: 60, probe: false, size: 0.6, codeSize: 0.6 };
  save('aceShadow', Array(60).fill(good));
  save('preds', [...team, ...team.map((p, i) => v('ACE', p, i < 6 ? 'BUY' : 'HOLD'))]);
  _resetScenes();
  try {
    const pk = { ...spick('KRW-AAA', '에이', { ret15m: 1.2, posIn60mRangePct: 85, value5mVsAvg: 2.1, ret5m: 0.1, ret60m: 0.5 }), book: { imbalance: 0.1, spreadPct: 0.02 }, tape: { buyPct: 60 } };
    pk.sf.m5 = { atrPct: 0.4, aboveEma20: true, rsi14: 55 };
    const llm = fakeLLM([pk]), o = io();
    const r = await runResearch(llm, mctx([pk], { codeCrew: true, riskTeam: true, aceCode: true }), o);
    assert.ok(!llm.calls.some(c => c.who === 'ACE'), '승우 AI 안 부름');
    assert.equal(r.ace.code, true);
    assert.ok(!o.notes.some(([a, n]) => a === 'ACE' && n.sections.some(s => /오답노트/.test(s.h))));
    assert.ok(ld('aceShadow', []).length > 60);
  } finally { save('aceShadow', []); save('preds', []); }
  const src = (await import('node:fs')).readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /\.\.\.\(r\.ace\.code \? \{ code: true \} : \{\}\), .*src: 'ACE', horizonH/, '엔진이 코드 판정 표시를 기록');
});
