// 🏅 v228.x 압도적 점수 가산점: 점수 3.5↑ +0.30 · 3↑ +0.20 (고정) · 점수대 실측 (15줄↑ · 엿보기 없음 · clamp 0~0.40) ·
//  합의 기대에 더해 결정이 바뀌는 곳 (🤝 가점 · 🏆 합의 투표 · 🔄 토론 전 판단 · 승우 한 줄 숫자) · 기록은 원래 값 · 꼬리표 ai.sb · 3일 쉼 · 막는 관문 그대로 · 화면 · 설정
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = globalThis.localStorage || { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const SBm = await import('../../app/js/scorebonus.js');
const C = await import('../../app/js/consensus.js');
const CB = await import('../../app/js/cnbonus.js');
const T = await import('../../app/js/tourney.js');
const DV = await import('../../app/js/debval.js');
const CC = await import('../../app/js/cncard.js');
const W = await import('../../app/js/whynot.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { SB } = SBm;
const H = 3600e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(SB.st, {}); S.save('journal', []); S.save('preds', []); SBm._sbReset(); };

test('① 고정: 3.5↑ +0.30 · 3↑ +0.20 · 3 미만 0 · 화면의 +4.38점 → +0.30', () => {
  assert.equal(SBm.sbFixed(2.99), 0); assert.equal(SBm.sbFixed(3), 0.2); assert.equal(SBm.sbFixed(3.49), 0.2); assert.equal(SBm.sbFixed(3.5), 0.3); assert.equal(SBm.sbFixed(4.38), 0.3);
  assert.equal(SBm.sbFixed(NaN), 0);
  assert.deepEqual(SBm.sbBonus(4.38, null), { b: 0.3, s: '고정', k: 'hi' });
  assert.deepEqual(SBm.sbBonus(3.1, null), { b: 0.2, s: '고정', k: 'lo' });
  assert.equal(SBm.sbBonus(2.5, null).b, 0);
});

// 점수판 TEAM 줄 (결과 xr · 비용 뺀 값)
const row = (at, total, xr, o = {}) => ({ src: 'TEAM', at: new Date(at).toISOString(), market: 'KRW-X', total, need: 2, xr, horizonH: 4, ...o });
test('② 점수대 실측: 30일 · 결과 나온 줄만 (엿보기 없음) · 15줄 미만이면 고정 · clamp 0~0.40 · 나쁘면 0', () => {
  const now = Date.parse('2026-12-27T12:00:00Z'), L = [];
  for (let i = 0; i < 40; i++) L.push(row(now - (i + 5) * H, 1, -0.3)); // 보통 줄 40 (−0.3)
  for (let i = 0; i < 16; i++) L.push(row(now - (i + 5) * H, 3.8, 0.1)); // 3.5↑ 16줄 (+0.1)
  for (let i = 0; i < 10; i++) L.push(row(now - (i + 5) * H, 3.2, 0.5)); // 3~3.5 10줄 (15 미만)
  // 엿보기 줄 (빠져야 함): 미래 · 결과 아직(시간 안 지남) · 결과 없음 · 30일 밖 · ai0
  L.push(row(now + H, 4, 9), row(now - 2 * H, 4, 9), row(now - 10 * H, 4, null), row(now - 31 * DAY, 4, 9), row(now - 10 * H, 4, 9, { ai0: 1 }));
  const b = SBm.sbBands(L, now);
  assert.equal(b.hi.n, 16); assert.equal(b.lo.n, 10); assert.equal(b.N, 66, '엿보기 줄은 빠짐');
  const base = (40 * -0.3 + 16 * 0.1 + 10 * 0.5) / 66;
  assert.ok(Math.abs(b.base - base) < 1e-3);
  const x = SBm.sbBonus(4.38, b); assert.equal(x.s, '실측 n=16'); assert.ok(Math.abs(x.b - Math.round((0.1 - base) * 100) / 100) < 1e-9, `${x.b}`);
  assert.deepEqual(SBm.sbBonus(3.2, b), { b: 0.2, s: '고정', k: 'lo' }, 'n < 15 → 고정');
  // clamp 위 (0.40) · 아래 (0)
  const up = SBm.sbBonus(4, { base: -0.5, hi: { n: 20, m: 0.5 } }); assert.deepEqual(up, { b: 0.4, s: '실측 n=20', k: 'hi' });
  const dn = SBm.sbBonus(4, { base: 0.1, hi: { n: 20, m: -0.2 } }); assert.equal(dn.b, 0, '점수대가 더 나쁘면 0 (고정으로 안 돌아감)'); assert.equal(dn.s, '실측 n=20');
  // 결과가 나중에 나온 줄: 같은 줄이라도 그 시각엔 안 보임
  const late = [row(now - 3 * H, 4, 5, { horizonH: 4 })]; assert.equal(SBm.sbBands(late, now).N, 0); assert.equal(SBm.sbBands(late, now + 2 * H).N, 1);
});

// 합의 모델 (m0 = −0.5 · + 표마다 +0.05) → 7명 중 6명 + 면 기대 ≈ −0.2
const M = { v: 1, n: 100, m0: -0.5, e: Array.from({ length: 7 }, () => [-0.6, -0.5, -0.45]), w: new Array(7).fill(1) };
const brow = (m, total, o = {}) => ({ market: m, name: m.slice(4), total, parts: { NOVA: 1, TB: 1, DIANA: 1, VIBE: 1, LEVI: 1, TAPE: -1 }, knn: 0.5, ...o });

test('결정이 바뀜: 합의 기대 −0.12 → +0.18 (3.5↑ +0.30) → 🤝 합의 가점 · 🏆 합의 투표 · 🔄 토론 전 판단이 뒤집힘 · 합계·기준·크기 그대로', () => {
  reset();
  const board = [brow('KRW-AAA', 3.6)], cns = new Map([['KRW-AAA', { ev: -0.12, k: 6, n: 7, d: 0.2, g: [], dirs: [1, 1, 1, 1, 1, 1, -1] }]]);
  board[0].cn = -0.12; board[0].cnK = 6;
  // 전: 세 곳 다 '안 삼'
  assert.equal(CB.cnbStrong({ ev: board[0].cn, k: 6 }), false); assert.equal(T.picks({ cn: board[0].cn, cnK: 6, pass: false }).cons, false); assert.equal(DV.decide(board[0].cn, null), false);
  const r = SBm.sbApply(board, cns, cfg0(), { now: Date.now(), trades: [], bands: null });
  assert.equal(r.got.length, 1); assert.equal(board[0].cn, 0.18); assert.equal(board[0].cn0, -0.12); assert.equal(board[0].sbB, 0.3); assert.equal(board[0].sbS, '고정'); assert.equal(board[0].sbF, 1);
  assert.equal(cns.get('KRW-AAA').ev, 0.18, '합의 한 줄·카드도 같은 숫자'); assert.equal(cns.get('KRW-AAA').sb, 0.3);
  assert.match(r.says[0], /AAA 3\.6점: 합의 기대 −0\.12 \+ 점수 가산 \+0\.30 \(고정\) = \+0\.18% → 0을 넘음/);
  // 후: 세 곳 다 '삼'
  assert.equal(CB.cnbStrong({ ev: board[0].cn, k: 6 }), true); assert.equal(T.picks({ cn: board[0].cn, cnK: 6, pass: false }).cons, true); assert.equal(DV.decide(board[0].cn, null), true);
  const got = CB.cnbApply(board, 3.8, { mode: 'auto', live: true }); assert.equal(got.length, 1, '🤝 가점으로 기준을 넘음'); assert.equal(board[0].total, 3.9);
  assert.match(C.csLine(cns.get('KRW-AAA')), /기대 \+0\.18% \(비용 뺌\)/, '승우 한 줄 숫자');
  // 두 번 불러도 한 번만 (원래 값에서 다시 셈)
  board[0].total = 3.6; SBm.sbApply(board, cns, cfg0(), { trades: [] }); assert.equal(board[0].cn, 0.18); assert.equal(cns.get('KRW-AAA').ev, 0.18);
  // 끝: 기록은 원래 값 · 산 코인이면 ai.sb
  const res = { market: 'KRW-AAA', decision: 'BUY', board, ai: { rp: 1 } }; SBm.sbFinish(res);
  assert.equal(board[0].cn, -0.12, '점수판 기록은 원래 합의 기대'); assert.equal(board[0].cnS, 0.18); assert.deepEqual(res.ai, { rp: 1, sb: 0.3 });
  const hold = { market: 'KRW-AAA', decision: 'HOLD', board: [{ ...brow('KRW-AAA', 3.6), cn: 0.18, cn0: -0.12, sbB: 0.3, sbF: 1 }] }; SBm.sbFinish(hold); assert.equal(hold.ai, undefined);
  // 이미 + 였던 후보는 꼬리표 없음 (가산 덕이 아님) · 3 미만은 가산 없음 · ⚙ 끔은 그대로
  const b2 = [brow('KRW-BBB', 3.2, { cn: 0.05 }), brow('KRW-CCC', 2.9, { cn: -0.1 })], c2 = new Map();
  SBm.sbApply(b2, c2, cfg0(), { trades: [] }); assert.equal(b2[0].cn, 0.25); assert.equal(b2[0].sbF, undefined); assert.equal(b2[1].cn, -0.1); assert.equal(b2[1].sbB, undefined);
  const r2 = { market: 'KRW-BBB', decision: 'BUY', board: b2 }; SBm.sbFinish(r2); assert.equal(r2.ai, undefined);
  const b3 = [brow('KRW-AAA', 4, { cn: -0.1 })]; SBm.sbApply(b3, new Map(), cfg0({ scoreBonus: 'off' }), { trades: [] }); assert.equal(b3[0].cn, -0.1);
});

test('화면 사례: 빅타임 +4.38점 −0.42% → −0.12% (고정 +0.30 · 0 못 넘음 · 꼬리표 없음) · 실측 최대 +0.40 이어도 −0.02', () => {
  reset();
  const b = [brow('KRW-BIGTIME', 4.38, { cn: -0.42 })];
  SBm.sbApply(b, new Map(), cfg0(), { trades: [] }); assert.equal(b[0].cn, -0.12); assert.equal(b[0].sbF, undefined);
  const b2 = [brow('KRW-BIGTIME', 4.38, { cn: -0.42 })];
  SBm.sbApply(b2, new Map(), cfg0(), { trades: [], bands: { base: -0.6, hi: { n: 30, m: 0.2 } } }); assert.equal(b2[0].cn, -0.02); assert.equal(b2[0].sbS, '실측 n=30');
});

test('스스로 지키기: 가산 덕 매수 15건(8건↑) 합 < −1.5% → 3일 쉼 (콘솔 한 줄) → 쉼 끝나면 그 뒤 거래만', () => {
  reset();
  const now = Date.parse('2026-12-27T03:00:00Z'), tr = (i, pct, o = {}) => ({ id: i, mode: 'dry', pct, opened: new Date(now - (20 - i) * H).toISOString(), ai: { sb: 0.3 }, ...o });
  const T7 = Array.from({ length: 7 }, (_, i) => tr(i, -0.5));
  let st = {}; assert.deepEqual(SBm.sbGuard(st, T7, { now, mode: 'dry' }), [], '7건은 아직');
  const T8 = [...T7, tr(7, -0.2), tr(8, 5, { ai: {} }), tr(9, 3, { mode: 'live' })]; // 꼬리표 없는·다른 방식 거래는 안 셈
  const says = SBm.sbGuard(st, T8, { now, mode: 'dry' });
  assert.match(says[0], /↩ 🏅 점수 가산: 가산 덕에 산 최근 8건 합 −3\.70% < −1\.50% → 3일 쉼/); assert.equal(st.off.until, now + 3 * DAY);
  assert.equal(SBm.sbPhase(cfg0(), now + DAY, st), 'rest'); assert.equal(SBm.sbPhase(cfg0({ scoreBonus: 'off' }), now, st), 'off');
  // 쉼 동안 회의: 가산 없음 · 쉼 말은 한 번만
  S.save(SB.st, st); SBm._sbReset();
  const b = [brow('KRW-AAA', 4, { cn: -0.1 })], r = SBm.sbApply(b, new Map(), cfg0(), { now: now + DAY, trades: T8 });
  assert.equal(r.ph, 'rest'); assert.equal(b[0].cn, -0.1); assert.deepEqual(r.says, []);
  const s2 = SBm.sbGuard(st, T8, { now: now + 3 * DAY + 1, mode: 'dry' }); assert.match(s2[0], /3일 쉼 끝 → 다시 실전/); assert.equal(st.from, now + 3 * DAY); assert.equal(SBm.sbPhase(cfg0(), now + 3 * DAY + 1, st), 'live');
  // 실제 매수 회의: 쉼으로 바뀌면 콘솔 말
  reset();
  const r2 = SBm.sbApply([brow('KRW-AAA', 4, { cn: -0.1 })], new Map(), cfg0(), { now, trades: T8 }); assert.ok(r2.says.some(x => /3일 쉼/.test(x))); assert.equal(r2.ph, 'rest');
});

test('막는 관문 안 건드림: 합계·기준·크기·다른 칸 그대로 · 엔진·브로커 고정 파일 · 가산 합 ≤ 0.40', () => {
  reset();
  const b = [brow('KRW-AAA', 3.7, { cn: -0.2, need: 2, size: 1, hv: 0 })], before = JSON.stringify({ ...b[0], cn: 0 });
  SBm.sbApply(b, new Map(), cfg0(), { trades: [], bands: { base: -3, hi: { n: 99, m: 3 } } });
  assert.equal(b[0].sbB, 0.4, '실측이 커도 0.40'); assert.equal(b[0].total, 3.7); assert.equal(b[0].need, 2);
  const after = { ...b[0], cn: 0 }; for (const k of ['cn0', 'sbB', 'sbS', 'sbF']) delete after[k]; assert.equal(JSON.stringify(after), before);
  const src = read('app/js/scorebonus.js');
  assert.doesNotMatch(src, /prototype|install|approveNow|propose|breaker|kill|dayLoss|maxPos/, '엔진·관문 안 감쌈');
  assert.doesNotMatch(src, /claude|opus|sonnet|haiku|fable/i);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/scorebonus|scoreBonus|sbApply/.test(read(f)), f);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
});

test('화면: 🧮 줄에 가산 · 카드 줄 sb · 저장 값 정리 · 한 줄 · 폰 조각', () => {
  const r = { m: 'KRW-AAA', nm: '빅타임', k: 3, n: 7, ev: -0.12, g: [-0.05, 0, 0, 0, 0, 0, 0], sb: 0.3, sbS: '고정' };
  assert.equal(W.cnMath(r), '몫 합 −0.05 + 바탕 −0.37 + 🏅 점수 가산 +0.30 (고정) = −0.12');
  assert.equal(W.cnMath({ ...r, sbS: '실측 n=23' }), '몫 합 −0.05 + 바탕 −0.37 + 🏅 점수 가산 +0.30 (실측 n=23) = −0.12');
  assert.equal(W.cnMath({ ...r, ev: -0.42, sb: undefined }), '몫 합 −0.05 + 바탕 −0.37 = −0.42', '가산 없으면 예전 그대로');
  const cns = new Map([['KRW-AAA', { ev: -0.12, ev0: -0.42, sb: 0.3, sbS: '실측 n=23', k: 3, n: 7, g: [-0.05, 0, 0, 0, 0, 0, 0], dirs: [] }]]);
  const d = CC.cnRows([{ market: 'KRW-AAA', name: '빅타임', total: 4.38 }], cns);
  assert.equal(d.rows[0].sb, 0.3); assert.equal(d.rows[0].sbS, '실측 n=23');
  const cl = CC.cnClean({ ...d, rows: [{ ...d.rows[0], sbS: '<b>x' }, { ...d.rows[0], m: 'KRW-B', sb: 9 }] });
  assert.equal(cl.rows[0].sbS, '고정'); assert.equal(cl.rows.find(x => x.m === 'KRW-B').sb, 0.4);
  const h = CC.cnCardHtml(d, { open: new Set(['KRW-AAA']) }); assert.match(h, /🧮 합의 몫 합 −0\.05 \+ 바탕 −0\.37 \+ 🏅 점수 가산 \+0\.30 \(실측 n=23\) = −0\.12 \(바탕 = 최근 30일 평균 결과 · 비용 뺀 값\)/);
  const x = SBm.sbIn({ ph: 'live', hb: 0.3, hs: '고정', lb: 0.27, ls: '실측 n=23', d: 4, df: 2, n: 3, s: -0.4, junk: '<x>' });
  assert.equal(SBm.sbLine(x), '🏅 점수 가산: 3.5점↑ +0.30 · 3점↑ +0.27 (실측 n=23) · 오늘 넘긴 2 (가산 4) · 성적 3건 합 −0.40%');
  assert.equal(SBm.sbIn({ hs: '<script>', hb: 7 }).hs, '고정'); assert.equal(SBm.sbIn({ hb: 7 }).hb, 0.4); assert.equal(SBm.sbIn(null), null);
  assert.match(SBm.sbLine(SBm.sbIn({ ph: 'rest', u: Date.parse('2026-12-30T00:00:00Z'), rn: 8, rs: -3.7 })), /3일 쉼 ~12\/30 09:00 \(최근 8건 합 −3\.70%\)/);
  reset(); const sm = SBm.sbSum(cfg0(), Date.now(), { trades: [], bands: null }); assert.equal(sm.ph, 'live'); assert.equal(sm.hb, 0.3); assert.equal(sm.lb, 0.2); assert.ok(JSON.stringify(sm).length < 200, '작은 조각');
  assert.match(read('app/js/srvhost.js'), /sb: \(\(\) => \{ try \{ return sbSum\(cfg, now, \{ trades \}\)/); assert.match(read('app/js/viewer.js'), /st\.sb = sbIn\(M\.sb\)/);
  assert.match(read('app/index.html'), /id="sbrow"/); assert.match(read('app/js/main.js'), /\$\('#sbrow'\)/);
});

// ── 회의 한 번 (가짜 AI) ──────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks, sc = [3, 1]) {
  const reqs = [];
  return { reqs, async ask(q) {
    const { who } = q; reqs.push(q);
    const items = picks.map((p, i) => ({ market: p.market, score: sc[i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = [], cons = []; return { said, cons, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus: c => cons.push(c) }; };

test('회의: 점수 3↑ 후보 합의 기대에 가산 → 승우 한 줄 숫자 · 카드 · 기록은 원래 값 · 끄면 예전 그대로', async () => {
  const M2 = { v: 1, n: 100, m0: -0.5, e: Array.from({ length: 7 }, () => [-0.6, -0.5, -0.47]), w: new Array(7).fill(1) };
  const run = async (cfgX, MM = M2) => {
    reset();
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'BUY', confidence: 80, summary: '산다' }] }, PICKS), o = io(), all = [];
    const c = ctx({ consensus: board => C.csBoard(board, { m: MM, cfg: { baseBySize: 'off' } /* 🔀 합치기: 이 검사는 바탕 하나로 (🤝 바탕 크기별은 strong4.test) */ }), cnPrompt: () => true }); Object.assign(c.cfg, { hideBase: 'off' } /* 🔓 v228.x 이 검사는 바탕 포함 '기대' 줄을 봄 (숨긴 몫 줄은 abplan.test) */, cfgX);
    o.consensusAll = d => all.push(d);
    const r = await runResearch(llm, c, o);
    return { r, o, all, ace: llm.reqs.filter(q => q.who === 'ACE').map(q => q.user.split('\n').find(l => l.startsWith('🤝 합의실'))) };
  };
  const off = await run({ scoreBonus: 'off' }), on = await run({});
  const top = off.r.board.find(b => b.market === 'KRW-AAA'), topOn = on.r.board.find(b => b.market === 'KRW-AAA');
  assert.ok(top.total >= 3, `점수 ${top.total}`);
  const add = SBm.sbFixed(topOn.total);
  assert.equal(topOn.cn, top.cn, '점수판 기록(cn)은 원래 합의 기대'); assert.equal(topOn.cnS, Math.round((top.cn + add) * 1000) / 1000); assert.equal(topOn.sbB, add); assert.equal(topOn.sbS, '고정');
  const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
  if (off.ace[0]) { assert.match(off.ace[0], new RegExp(`기대 ${pc(top.cn).replace('+', '\\+')}`)); assert.match(on.ace[0], new RegExp(`기대 ${pc(topOn.cnS).replace('+', '\\+')}`), '승우가 읽는 숫자'); }
  const rowOn = on.all.at(-1).rows.find(x => x.m === 'KRW-AAA'); assert.equal(rowOn.sb, add); assert.match(W.cnMath(rowOn), /🏅 점수 가산/);
  assert.equal(off.all.at(-1).rows.find(x => x.m === 'KRW-AAA').sb, undefined, '끄면 예전 그대로');
  if (top.cn <= 0 && top.cn + add > 0 && on.r.decision === 'BUY' && on.r.market === 'KRW-AAA') assert.equal(on.r.ai?.sb, add, '가산 덕에 0을 넘은 매수 꼬리표');
  assert.ok(on.o.said.some(([w, t]) => w === 'ZEN' && /🏅/.test(t)) === (top.cn <= 0 && top.cn + add > 0));
  // 화면과 같은 꼴 (−0.41 → −0.11): 0 못 넘음 → 꼬리표 없음
  assert.ok(top.cn < -0.3 && topOn.cnS < 0, `${top.cn} → ${topOn.cnS}`); assert.equal(on.r.ai?.sb, undefined);
  // 0 근처 (−0.2 쯤 → +0.1): 가산 덕에 0을 넘음 → 🏅 말 · 산 코인 꼬리표 ai.sb · 기록은 원래 값
  const M3 = { ...M2, e: Array.from({ length: 7 }, () => [-0.6, -0.5, -0.4]) };
  const f0 = await run({ scoreBonus: 'off' }, M3), f1 = await run({}, M3), t0 = f0.r.board.find(b => b.market === 'KRW-AAA'), t1 = f1.r.board.find(b => b.market === 'KRW-AAA');
  assert.ok(t0.cn <= 0 && t0.cn + add > 0, `${t0.cn}`); assert.equal(t1.cn, t0.cn); assert.equal(t1.sbF, 1);
  assert.ok(f1.o.said.some(([w, t]) => w === 'ZEN' && /🏅 .*→ 0을 넘음/.test(t)));
  assert.match(f1.ace[0], /기대 \+0\.\d+% \(비용 뺌\)/); assert.match(f0.ace[0], /기대 −0\.\d+% \(비용 뺌\)/);
  assert.equal(f1.r.decision, 'BUY'); assert.equal(f1.r.market, 'KRW-AAA'); assert.equal(f1.r.ai?.sb, add); assert.equal(f0.r.ai?.sb, undefined);
});

test('⚙ scoreBonus 네 곳 · 한 번 옮기기 · 💾 · 📋 · SW · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.scoreBonus, 'live'); assert.equal(S.DEFAULT_SETTINGS.sbV1, 1);
  const f = U.FIELDS.scoreBonus; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="scoreBonus"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.scoreBonus\.value = c\.scoreBonus === 'off' \? 'off' : 'live'/); assert.match(m, /c\.scoreBonus = f\.elements\.scoreBonus\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.sbMigrate(store), true); assert.equal(JSON.parse(ls.get('pt.settings')).scoreBonus, 'live'); assert.equal(S.sbMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ scoreBonus: 'off' })); S.sbMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).scoreBonus, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.sbFixS({ scoreBonus: 'x' }), { scoreBonus: 'live', sbV1: 1 }); assert.match(read('app/js/backup.js'), /if \(!\(o\.sbV1 >= 1\)\) sbFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('scoreBonusSt'));
  const ln = PB.pbLanes().find(l => l.id === 'scoreBonus'); assert.equal(ln.set, 'scoreBonus'); assert.equal(ln.state({ cfg: cfg0(), now: Date.now() }), 'live'); assert.equal(ln.state({ cfg: cfg0({ scoreBonus: 'off' }), now: Date.now() }), 'off');
  assert.match(read('app/sw.js'), /'js\/scorebonus\.js'/);
  assert.match(read('app/README.md'), /\n## v228\.\d+ 🏅 압도적 점수 가산점 \(3\.5점↑ \+0\.3 · 3점↑ \+0\.2 · 점수대 실측\)/);
  assert.match(read('app/js/agents.js'), /sbApply\(board, cns, ctx\.cfg\)/);
});

test('🔧 검사: 점수대는 카드 점수와 같은 자 (cfT·tSu 되살림) · 결과 자르기는 바탕과 같음 · 오늘 수는 코인 한 번씩 · 성적은 쉼 뒤 거래만', () => {
  const now = Date.parse('2026-12-27T12:00:00Z');
  // 기록 total 3.4 (차트 특징 뺀 값) · 카드 점수 cfT 3.6 → 3.5↑ 줄 · tSu 3.1 → 3~3.5 줄
  const b = SBm.sbBands([row(now - 10 * H, 3.4, 0.1, { cfT: 3.6, cfA: 0.2 }), row(now - 10 * H, 2.9, 0.1, { tSu: 3.1, sx: 1 }), row(now - 10 * H, 3.6, 9)], now);
  assert.equal(b.hi.n, 2); assert.equal(b.lo.n, 1);
  assert.equal(SB.yHi, C.CS.hi); assert.equal(SB.yLo, C.CS.lo); assert.equal(b.hi.m, Math.round((0.1 + C.CS.hi) / 2 * 1000) / 1000, '9 → 바탕과 같이 자름');
  reset();
  const t0 = Date.parse('2026-12-27T03:00:00Z');
  for (let i = 0; i < 5; i++) SBm.sbApply([brow('KRW-AAA', 4, { cn: -0.1 }), brow('KRW-BBB', 3.2, { cn: 0.2 })], new Map(), cfg0(), { now: t0 + i * 60e3, trades: [] });
  const sm = SBm.sbSum(cfg0(), t0 + 10 * 60e3, { trades: [], bands: null }); assert.equal(sm.d, 2, '코인 2개'); assert.equal(sm.df, 1, '0을 넘은 코인 1개');
  assert.equal(SBm.sbSum(cfg0(), t0 + DAY, { trades: [], bands: null }).d, 0, '다음 날 0');
  const st = SBm.sbState(); st.from = t0; const tr = [{ mode: 'dry', pct: -1, opened: new Date(t0 - H).toISOString(), ai: { sb: 0.3 } }, { mode: 'dry', pct: 0.5, opened: new Date(t0 + H).toISOString(), ai: { sb: 0.3 } }];
  const s2 = SBm.sbSum(cfg0(), t0 + 2 * H, { trades: tr, bands: null }); assert.equal(s2.n, 1); assert.equal(s2.s, 0.5);
});
