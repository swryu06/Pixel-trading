// 🏅 v228.175 고득점 다인 통과: 점수 3.0↑ 후보는 다인 관망이어도 심각한 이유가 아니면 리스크 위원회·승우로 (사면 ×0.5)
//  심각한 이유(유의·형편없음·확신 70↑ 단단한 위험·감사 막음·큰 악재)는 멈춤 · 3일 쉼 · ⚙ 끔 = 예전 · 카드 단계 줄 · 설정·백업·서버·📋
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = globalThis.localStorage || { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/dainpass.js');
const SBm = await import('../../app/js/scorebonus.js');
const W = await import('../../app/js/whynot.js');
const CC = await import('../../app/js/cncard.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { DPS } = D;
const H = 3600e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(DPS.st, {}); S.save('journal', []); D._dpReset(); };
const row = (total, o = {}) => ({ market: 'KRW-BTC', name: '비트코인', total, ...o });
const z0 = (o = {}) => ({ verdict: 'HOLD', conviction: 36, risk_codes: ['resistance'], summary: '바로 위 매도벽', thesis: '', ...o });
const dp0 = (o = {}) => ({ ok: true, d: { decision: 'HOLD', hold: true, conf: 36, warn: ['🛑 매도벽 1,010원이 목표 바닥 아래 → 다인 관망'] }, plan: { stop_price: 990, target_price: 1020 }, ...o });
const said = [];
const io = { say: (w, t) => said.push([w, t]) };
const base = (o = {}) => ({ z: z0(), dp: dp0(), top: row(4.44), pick: { market: 'KRW-BTC', name: '비트코인', book: { spreadPct: 0.05 }, ticker: { price: 1000, value24hKRW: 1e11 } }, cfg: cfg0(), io, ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('자격: 카드 점수(합계 − 영점 몫) 3.0↑ · 🏅 점수 가산 3점↑ 칸과 같음 · 2.9 는 아님', () => {
  assert.equal(DPS.lo, SBm.SB.lo, '점수 가산 lo 와 같은 문턱 (예전 기록용)');
  assert.equal(D.dpScore(row(3.2, { zcT: 0.3 })), 2.9, '영점 몫은 뺌');
  // v228.180 점수 문턱 없음: 다인까지 온 후보 전부
  assert.equal(D.dpElig(row(3)), true); assert.equal(D.dpElig(row(0.5)), true); assert.equal(D.dpElig(row(4, { ai0: 1 })), true); assert.equal(D.dpElig(null), false);
});

test('관망 + 보통 이유(바로 위 저항·매도벽 · 거래대금 없이 오름 · 확신 낮음) → 넘김 ×0.5 · 다인 말 한 줄 · 오늘 수', () => {
  reset(); said.length = 0;
  const r = D.dpTry(base());
  assert.ok(r, '넘김'); assert.equal(r.q.t, 4.44); assert.equal(r.q.c, 36); assert.match(r.warn, /사면 ×0\.75\)/);
  assert.match(said.at(-1)[1], /^🔍 다인: 비트코인 관망 · 반대 강도 36 → ×0\.75로 줄여서 통과 \(이유: 바로 위 저항·매도벽\)/); assert.equal(r.q.k, 0.75); assert.equal(said.at(-1)[0], 'INSP');
  assert.ok(D.dpTry(base({ z: z0({ risk_codes: ['no_volume'] }) })), '거래대금 없이 오름');
  assert.ok(D.dpTry(base({ z: z0({ risk_codes: ['downtrend'], conviction: 69 }) })), '확신 70 아래 단단한 위험도 넘김');
  assert.ok(D.dpTry(base({ z: z0({ verdict: 'AVOID', risk_codes: [] }) })), '근거 약한 회피');
  assert.ok(D.dpTry(base({ z: z0({ summary: '뉴스 경고 (막지 않음): 시장 소식' }) })), '뉴스 경고는 안 막음');
  assert.equal(D.dpSum(cfg0(), Date.now(), { trades: [] }).d, 5);
  assert.ok(D.dpTry(base({ top: row(0.8) })), 'v228.180 낮은 점수도 다인까지 왔으면 통과');
  assert.equal(D.dpTry(base({ z: z0({ verdict: 'BUY' }) })), null);
  assert.equal(D.dpTry(base({ z: z0({ wait: { p: 1 } }) })), null, '🪝 대기는 관망 아님');
});

test('v228.218 확인된 결함만 멈춤: 유의 · 큰 악재 · 얇은 호가(코드) · 감사 막음 · AI 말만으로는 ×0.5', () => {
  reset(); said.length = 0;
  assert.equal(D.dpTry(base({ upWarn: '업비트 유의·거래지원 종료' })), null); assert.match(said.at(-1)[1], /확인된 결함\(업비트 유의·거래지원 종료\)/);
  assert.equal(D.dpTry(base({ hv: 1 })), null, '큰 악재');
  assert.equal(D.dpTry(base({ held: 1 })), null, '다인 감사 막음');
  assert.equal(D.dpTry(base({ codes: ['thin_book'] })), null, '코드가 확인한 얇은 호가');
  assert.ok(D.dpTry(base({ z: z0({ risk_codes: ['notice'] }) })), 'AI 가 적은 공지 칸만으로는 안 멈춤');
  assert.ok(D.dpTry(base({ z: z0({ risk_evidence: '거래지원 종료 예정 공지' }) })), 'AI 공지 글만으로는 안 멈춤');
  assert.ok(D.dpTry(base({ z: z0({ risk_evidence: '공지 없음' }) })), '부정 말 뒤는 공지 아님');
  for (const c of ['notice', 'btc_drop', 'thin_book', 'downtrend', 'chasing_top', 'sell_pressure', 'data_conflict']) assert.equal(D.dpTry(base({ z: z0({ risk_codes: [c], conviction: 72 }) })).q.k, 0.5, c);
  assert.equal(D.dpTry(base({ z: z0({ risk_codes: ['resistance'], conviction: 75 }) })).q.k, 0.5, '확신 75 저항은 보통 이유 → ×0.5');
  // ⛔ 입뺀 형편없음 (inspterr: 심한 위험 2개↑): 호가 차이 1%↑ + 거래대금 바닥
  said.length = 0;
  assert.equal(D.dpTry(base({ table: { spread: 1.2, valX: 0.1, r15: 1, rsi: 50, rr: 2 } })).q.k, 0.5, '형편없음은 크기만');
  assert.ok(D.dpTry(base({ table: { spread: 1.2, valX: 1, r15: 1, rsi: 50, rr: 2 } })), '심한 위험 1개는 넘김');
  assert.equal(D.dpSerious({ z: z0(), warn: '빗썸 유의 종목' }), '빗썸 유의 종목');
  assert.equal(D.dpSerious({ z: z0({ conviction: 0.75, risk_codes: ['btc_drop'] }) }), '');
});

test('스스로 지키기: 넘겨서 산 최근 15건(8건↑) 합 < 0 → 3일 쉼 (다인 한 줄) → 쉼 끝나면 그 뒤 거래만', () => {
  reset(); said.length = 0;
  const now = Date.parse('2026-12-27T03:00:00Z'), tr = (i, pct, o = {}) => ({ id: i, mode: 'dry', pct, opened: new Date(now - (20 - i) * H).toISOString(), ai: { dp: 1 }, ...o });
  const T7 = Array.from({ length: 7 }, (_, i) => tr(i, -0.3));
  let st = {}; assert.deepEqual(D.dpGuard(st, T7, { now, mode: 'dry' }), [], '7건은 아직');
  const T8 = [...T7, tr(7, 0.1), tr(8, 5, { ai: {} }), tr(9, 3, { mode: 'live' })];
  const s1 = D.dpGuard(st, T8, { now, mode: 'dry' }); assert.match(s1[0], /↩ 🏅 고득점 다인 통과: 넘겨서 산 최근 8건 합 −2\.00% < 0 → 3일 쉼/); assert.equal(st.off.until, now + 3 * DAY);
  assert.equal(D.dpPhase(cfg0(), now + DAY, st), 'rest'); assert.equal(D.dpPhase(cfg0({ dainPass: 'off' }), now, st), 'off');
  const s2 = D.dpGuard(st, T8, { now: now + 3 * DAY + 1, mode: 'dry' }); assert.match(s2[0], /3일 쉼 끝 → 다시 실전/); assert.equal(st.from, now + 3 * DAY);
  // 회의 자리: 쉼으로 바뀌면 다인 한 줄 + 관망 그대로
  S.save('journal', T8); D._dpReset(); S.save(DPS.st, {}); D._dpReset();
  const r = D.dpTry(base({ now })); assert.equal(r, null); assert.ok(said.some(([w, t]) => w === 'INSP' && /3일 쉼/.test(t)));
  assert.equal(D.dpSum(cfg0(), now).ph, 'rest'); assert.match(D.dpLine(D.dpIn(D.dpSum(cfg0(), now))), /쉼 ~12\/30 12:00 \(최근 8건 합 −2\.00%\)/);
  const pl = PB.pbLanes().find(l => l.id === 'dainPass'); assert.equal(pl.state({ cfg: cfg0(), now }), 'rest', '📋 장치 현황판 쉼');
});

test('꼬리표 · 크기: 승우가 사야만 · 주문 직전 지금 크기 ×0.5 (다른 배수와 곱함) · 6,000원 바닥 · 맛보기·직접 주문 그대로', () => {
  const z = { dp: { t: 4.44 } };
  assert.deepEqual(D.dpTag(z, { decision: 'HOLD' }, null), {}); assert.deepEqual(D.dpTag(z, { decision: 'BUY' }, 'bh'), {});
  assert.deepEqual(D.dpTag(z, { decision: 'BUY' }, null, { ai: { am: '3' } }), { dpz: 1, ai: { am: '3', dp: 1 } });
  assert.deepEqual(D.dpTag({}, { decision: 'BUY' }, null), {});
  const pd = { ai: { dp: 1 }, krw: 40000, stopPct: 1, maxLossKRW: 1000 }; const r = D.dpShrink(pd, cfg0());
  assert.equal(pd.krw, 20000); assert.equal(r.k, 0.5); assert.ok(pd.maxLossKRW <= 1000); assert.equal(D.dpShrink(pd, cfg0()), null, '한 번만');
  const pd2 = { ai: { dp: 1, am: '3' }, krw: 9000 }; D.dpShrink(pd2, cfg0()); assert.equal(pd2.krw, 6000, '최소 6,000원');
  const pd3 = { ai: { dp: 1 }, krw: 5500 }; D.dpShrink(pd3, cfg0()); assert.equal(pd3.krw, 5500, '원래보다 크게 안 함');
  const pd4 = { ai: { dp: 1 }, krw: 30000, split: { rest: 10000 } }; D.dpShrink(pd4, cfg0()); assert.equal(pd4.krw + pd4.split.rest, 20000);
  const pd5 = { ai: { dp: 1 }, krw: 30000, probe: 1 }; D.dpShrink(pd5, cfg0()); assert.equal(pd5.krw, 30000);
  // 엔진 설치 (approveNow 감쌈)
  class E { async approveNow() { return this.st.pending.krw; } }
  D.dpInstall(E); const e = new E(); e.cfg = cfg0(); e.st = { pending: { ai: { dp: 1 }, krw: 50000 } }; e.log = () => {};
  return e.approveNow().then(v => assert.equal(v, 25000));
});

test('⚙ 끔 = 예전 그대로 · 직접 주문 모드는 안 넘김', () => {
  reset();
  assert.equal(D.dpTry(base({ cfg: cfg0({ dainPass: 'off' }) })), null);
  assert.equal(D.dpTry(base({ cfg: cfg0({ mode: 'hand' }) })), null);
  assert.equal(D.dpInsp(cfg0({ dainPass: 'off' }), row(4)), false); assert.equal(D.dpInsp(cfg0(), row(4)), true); assert.equal(D.dpInsp(cfg0(), row(2.5)), false, 'v228.180 감사 누그러뜨림은 3.0↑만 (감사 막음은 멈춤)');
});

test('카드: 단계 줄 다인 ✓ 대신 🏅 다인 반대 약함 → 줄여서 통과 · 저장 값에도 dp · 화면 한 줄', () => {
  const r = { market: 'KRW-BTC', reason: 'ace', zen: { verdict: 'BUY', dp: { t: 4.44 } }, ace: { decision: 'HOLD', confidence: 50, risk_codes: [] } };
  const y = W.whyRes(r, { ok: false, need: 65 }); assert.equal(y.dp, 1); assert.equal(y.st, 4);
  const p = W.whyPipe({ ...y, o: 'H' }); assert.match(p, /토론 ✓ → 🏅 다인 반대 약함 → 줄여서 통과 → 리스크 ✓ → 승우 ✗/); assert.doesNotMatch(p, /다인 ✗/);
  assert.equal(W.DP_PIPE, '🏅 다인 반대 약함 → 줄여서 통과');
  const z = W.whyRes({ market: 'KRW-BTC', reason: 'zen', zen: { verdict: 'HOLD', dain: 1, conviction: 36 } }, {}); assert.equal(z.dp, undefined); assert.match(W.whyPipe(z), /다인 ✗/);
  const cn = new Map([['KRW-BTC', { ev: 0.1, k: 4, n: 6, g: [], dirs: [] }]]);
  const rows = CC.cnRows([{ market: 'KRW-BTC', name: '비트코인', total: 4.44 }], cn, { res: [{ m: 'KRW-BTC', o: 'H', ...y }], notes: {} }).rows; assert.equal(rows[0].dp, 1);
  const cl = CC.cnClean({ at: 1, rows }); assert.equal(cl.rows[0].dp, 1, '저장 값 정리에도 남음');
  assert.equal(D.dpLine(D.dpIn({ ph: 'live', d: 2, n: 3, s: 1.234 })), '🏅 고득점 다인 통과: 오늘 통과 2 · 성적 3건 합 +1.23%');
  assert.match(D.dpLine(D.dpIn({ ph: 'off' })), /⚙ 끔/); assert.equal(D.dpIn(null), null); assert.equal(D.dpIn({ ph: '<x>', d: -3 }).ph, 'live');
});

// ── 회의 한 번 (가짜 AI · scorebonus.test 와 같은 틀) ──────────────────────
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
    else j = script[who].shift() ?? script[who + '0'];
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, zenCheck: false }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const mio = () => { const s = []; return { said: s, busy() {}, say: (a, t) => s.push([a, t]), note() {}, recall: () => [], consensus() {} }; };

test('회의: 점수 3↑ 다인 관망(거래대금 없이 오름 · 확신 35) → 승우까지 · 사면 꼬리표 ai.dp · 끄면 다인에서 멈춤', async () => {
  const ZH = { verdict: 'HOLD', conviction: 35, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['no_volume'], risk_evidence: '거래대금 없이 오름' };
  const run = async cfgX => {
    reset(); S.save('preds', []);
    const llm = fakeLLM({ ZEN: [{ ...ZH }], ZEN0: { ...ZH }, BLITZ: [PLAN], BLITZ0: PLAN, ACE: [{ decision: 'BUY', confidence: 80, summary: '산다', size_multiplier: 1 }] }, PICKS), o = mio();
    const c = ctx(); Object.assign(c.cfg, cfgX);
    const r = await runResearch(llm, c, o);
    return { r, o, llm };
  };
  const off = await run({ dainPass: 'off' });
  const top = off.r.board.find(b => b.market === 'KRW-AAA'); assert.ok(D.dpScore(top) >= 3, `점수 ${top.total}`);
  const offR = [off.r, ...(off.r.others || [])].find(x => x.market === 'KRW-AAA');
  assert.equal(offR.reason, 'zen', '끄면 예전처럼 다인에서 멈춤'); assert.equal(offR.ai?.dp, undefined);
  assert.ok(!off.llm.reqs.some(q => q.who === 'ACE'), '승우 안 부름');
  const on = await run({});
  const onR = [on.r, ...(on.r.others || [])].find(x => x.market === 'KRW-AAA');
  assert.ok(on.o.said.some(([w, t]) => w === 'INSP' && /^🔍 다인: 에이 관망 · 반대 강도 35 → ×0\.75로 줄여서 통과 \(이유: 거래대금 없이 오름\)/.test(t)), JSON.stringify(on.o.said.filter(([w]) => w === 'INSP')));
  assert.ok(on.llm.reqs.some(q => q.who === 'ACE'), '승우까지 감');
  assert.equal(onR.zen?.dp?.t, D.dpScore(top)); assert.equal(onR.decision, 'BUY'); assert.equal(onR.ai?.dp, 1, '꼬리표'); assert.equal(onR.ai?.dpk, 0.75, '반대 강도 35 → ×0.75'); assert.equal(onR.dpz, 1);
});

test('⚙ dainPass 네 곳 · 💾 · 📋 · ☁️ · SW · README · 고정 파일 안 건드림 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.dainPass, 'live');
  const f = U.FIELDS.dainPass; assert.equal(f[0], 'crew'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="dainPass"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.dainPass\.value = c\.dainPass === 'off' \? 'off' : 'live'/); assert.match(m, /c\.dainPass = f\.elements\.dainPass\.value === 'off' \? 'off' : 'live'/);
  assert.match(m, /\$\('#dprow'\)/); assert.match(read('app/index.html'), /id="dprow"/);
  assert.ok(B.LEVER_KEYS.includes('dainPassSt'));
  const ln = PB.pbLanes().find(l => l.id === 'dainPass'); assert.equal(ln.set, 'dainPass'); assert.equal(ln.state({ cfg: cfg0({ dainPass: 'off' }), now: Date.now() }), 'off');
  assert.match(read('app/js/srvhost.js'), /dp: \(\(\) => \{ try \{ return dpSum\(cfg, now, \{ trades \}\)/); assert.match(read('app/js/viewer.js'), /st\.dp = dpIn\(M\.dp\)/);
  assert.match(read('app/sw.js'), /'js\/dainpass\.js'/);
  assert.match(read('app/README.md'), /^## v228\.175 🏅 고득점 다인 통과/m); assert.ok(read('app/README.md').indexOf('## v228.175') < read('app/README.md').indexOf('## v228.174'), '새 절이 맨 앞');
  assert.match(read('app/js/simpass.js'), /import\('\.\/dainpass\.js'\)\.then\(m => m\.dpInstall\(Engine\)\)/);
  assert.match(read('app/js/agents.js'), /dpTry\(\{ z, dp, top, pick, cfg: ctx\.cfg/); assert.match(read('app/js/inspect.js'), /terrOn\(this\.cfg\) \|\| dpInsp\(this\.cfg, b, now\)/);
  for (const g of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js', 'sellmeet.js']) assert.doesNotMatch(read('app/js/' + g), /dainpass|dainPass/, g);
});

// 🔧 검토: 진짜 엔진 (propose → approveNow → 주문) 에서 ×0.5 가 한 번만 · 💪·🛎·⚖ 구제 결과는 꼬리표 dp 를 뗌
test('엔진: 꼬리표 ai.dp 매수는 주문 금액이 평소의 ×0.5 (한 번만) · 💪·🛎·⚖ 는 dp 를 뗌', async () => {
  reset();
  const { Engine } = await import('../../app/js/engine.js');
  D.dpInstall(Engine); D.dpInstall(Engine); // installSp 의 동적 설치와 같은 것 (두 번 붙지 않음)
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 0, splitBuy: false, autopsy: false, meetFloor: 'off', dupWait: 'off' });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.planReMeet = () => {};
  const fresh = () => { e.st.kill = false; e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.lastCycle = 0; e.st.lastEarly = 0; };
  const pk = { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } };
  const res = (o = {}) => ({ market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', reason: 'ace', pick: { ...pk }, plan: { stop_price: 993, target_price: 1015 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 95 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o });
  fresh(); assert.equal(await e.propose(res()), 'buy'); const c1 = e.st.positions[0]?.cost; assert.ok(c1 > 20000, `평소 ${c1}`);
  S.save('journal', []);
  fresh(); assert.equal(await e.propose(res({ ai: { dp: 1 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [], dp: { t: 4.44 } } })), 'buy');
  const p = e.st.positions[0]; assert.ok(p, '샀음'); assert.equal(p.ai.dp, 1, '보유 꼬리표');
  assert.ok(Math.abs(p.cost / c1 - 0.5) < 0.03, `×0.5 한 번 (${c1} → ${p.cost})`);
  // 💪 ×1 · 🛎 ×0.3 · ⚖ 구제 결과는 dp 를 뗌 (겹쳐 곱하지 않음 · dp 성적에 안 섞임)
  const S4 = await import('../../app/js/strong4.js'), MF = await import('../../app/js/meetfloor.js'), AB = await import('../../app/js/abmeet.js');
  const r0 = res({ ai: { dp: 1, dpk: 0.75, am: '1' }, dpz: 1 });
  const a = S4.s4Res(r0, { buy: 4, no: 0, sc: 4.4 }); assert.equal(a.ai.dp, undefined); assert.equal(a.ai.dpk, undefined); assert.equal(a.dpz, undefined); assert.equal(a.ai.s4, 1);
  const c = MF.mfCand(r0, 'conf', cfg0()); if (c?.res) { const b = MF.mfRes(c); assert.equal(b.ai.dp, undefined); assert.equal(b.ai.dpk, undefined); assert.equal(b.ai.mf, 1); }
  const w = AB.wmRes(r0, 0.5); assert.equal(w.ai.dp, undefined); assert.equal(w.ai.dpk, undefined); assert.equal(w.ai.wm, 1);
  for (const t of [{ mf: 1 }, { wm: 1 }, { s4: 1 }]) { const pd = { krw: 100000, stopPct: 1, ai: { dp: 1, ...t } }; assert.equal(D.dpShrink(pd, cfg0()), null); assert.equal(pd.krw, 100000, JSON.stringify(t)); }
});

// 🏅 v228.180 다인 통과 넓힘: 기본 매수 · 반대 강도(확신)로 크기 · 80↑ 안 삼 · 심각한 이유 멈춤 · 한 번만 · 쉼 · 끔
test('v228.218 반대 강도 띠: <60 ×0.75 · 60↑ ×0.5 (안 사는 구간 없음)', () => {
  reset(); said.length = 0;
  assert.equal(D.dpK(39), 0.75); assert.equal(D.dpK(40), 0.75); assert.equal(D.dpK(59), 0.75); assert.equal(D.dpK(60), 0.5); assert.equal(D.dpK(79), 0.5); assert.equal(D.dpK(80), 0.5); assert.equal(D.dpK(null), 0.5, '모르면 ×0.5');
  for (const [c, k] of [[20, 0.75], [45, 0.75], [65, 0.5]]) {
    const r = D.dpTry(base({ top: row(0.5), z: z0({ conviction: c }) })); assert.equal(r.q.k, k, `확신 ${c}`);
    assert.equal(said.at(-1)[1], `🔍 다인: 비트코인 관망 · 반대 강도 ${c} → ×${k}로 줄여서 통과 (이유: 바로 위 저항·매도벽)`);
    assert.equal(D.dpState().log.at(-1).k, k); assert.equal(D.dpState().log.at(-1).wh, 'N', '예전이면 안 삼 기록');
  }
  assert.equal(D.dpTry(base({ z: z0({ conviction: 85 }) })).q.k, 0.5);
  assert.equal(D.dpTry(base({ z: z0({ conviction: 0.9 }) })).q.k, 0.5, '0~1 확신도');
  // 심각한 이유는 띠와 상관없이 멈춤
  assert.equal(D.dpTry(base({ z: z0({ conviction: 10 }), hv: 1 })), null, '큰 악재');
  assert.equal(D.dpTry(base({ z: z0({ conviction: 10 }), held: 1 })), null, '감사 막음');
  assert.equal(D.dpTry(base({ z: z0({ conviction: 10 }), upWarn: '유의' })), null, '유의');
  assert.equal(D.dpTry(base({ z: z0({ conviction: 10, risk_codes: ['notice'] }) })).q.k, 0.75, 'AI 공지 칸은 크기만');
  assert.equal(D.dpTry(base({ z: z0({ conviction: 10 }), table: { spread: 1.2, valX: 0.1, r15: 1, rsi: 50, rr: 2 } })).q.k, 0.5, '형편없음');
  assert.equal(D.dpTry(base({ z: z0({ conviction: 72, risk_codes: ['downtrend'] }) })).q.k, 0.5, '단단한 위험 칸');
  // 🙅 v228.181 회피(AVOID)면 확신이 낮아도 최소 ×0.5
  for (const [c, k] of [[20, 0.5], [45, 0.5], [65, 0.5]]) { const r = D.dpTry(base({ top: row(0.5), z: z0({ conviction: c, verdict: 'AVOID' }) })); assert.equal(r.q.k, k, `회피 확신 ${c}`); }
  assert.equal(D.dpTry(base({ z: z0({ conviction: 85, verdict: 'AVOID' }) })).q.k, 0.5, '회피 + 80↑ ×0.5');
  // 끔 = 예전
  assert.equal(D.dpTry(base({ z: z0({ conviction: 10 }), cfg: cfg0({ dainPass: 'off' }) })), null);
});

test('v228.180 배수는 한 번만: 꼬리표 dpk → 주문 직전 ×k · ×1 은 그대로 · 예전 꼬리표(dpk 없음) ×0.5', async () => {
  assert.deepEqual(D.dpTag({ dp: { k: 0.75 } }, { decision: 'BUY' }, null), { dpz: 1, ai: { dp: 1, dpk: 0.75 } });
  const a = { ai: { dp: 1, dpk: 0.75 }, krw: 40000 }; assert.equal(D.dpShrink(a, cfg0()).k, 0.75); assert.equal(a.krw, 30000); assert.equal(D.dpShrink(a, cfg0()), null, '두 번 안 줄임'); assert.equal(a.krw, 30000);
  const b = { ai: { dp: 1, dpk: 1 }, krw: 40000 }; assert.equal(D.dpShrink(b, cfg0()).k, 1); assert.equal(b.krw, 40000);
  const c = { ai: { dp: 1 }, krw: 40000 }; D.dpShrink(c, cfg0()); assert.equal(c.krw, 20000, '예전 꼬리표');
  class E { async approveNow() { return this.st.pending.krw; } }
  D.dpInstall(E); const e = new E(); e.cfg = cfg0(); e.st = { pending: { ai: { dp: 1, dpk: 0.5 }, krw: 50000 } }; e.log = () => {};
  assert.equal(await e.approveNow(), 25000); assert.equal(await e.approveNow(), 25000, '한 번만');
});

test('v228.180 쉼: dp 꼬리표 거래 전부(띠 섞어) 최근 15건(8건↑) 합 < 0 → 3일 예전처럼 · 다인 한 줄', () => {
  reset(); said.length = 0;
  const now = Date.parse('2026-12-28T03:00:00Z'), ks = [1, 0.75, 0.5];
  const T = Array.from({ length: 9 }, (_, i) => ({ id: i, mode: 'dry', pct: -0.2, opened: new Date(now - (10 - i) * H).toISOString(), ai: { dp: 1, dpk: ks[i % 3] } }));
  S.save('journal', T); D._dpReset();
  assert.equal(D.dpTry(base({ now, z: z0({ conviction: 10 }) })), null, '쉼 → 예전처럼 관망');
  assert.ok(said.some(([w, t]) => w === 'INSP' && /최근 9건 합 −1\.80% < 0 → 3일 쉼/.test(t)));
  assert.equal(D.dpSum(cfg0(), now).ph, 'rest');
});
