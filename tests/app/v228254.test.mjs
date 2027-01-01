// v228.254 🗣 윗꼬리 완화 · 목표 최소폭 비용 3배 / 🛡 민호·태오 성적 / 🎯 해킹 낱말 오탐
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), M = await import('../../app/js/meetcode.js'), T = await import('../../app/js/talkfix.js'), H = await import('../../app/js/courttune.js'), R = await import('../../app/js/riskexp.js'), N = await import('../../app/js/newssev.js'), U = await import('../../app/js/setups.js'), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MX = { s1: 0, s5: 1, s15: 1, h15: [1010, 1016], h60: [], atr: 10, vt: 1030, sup: 980, w1: 0, w5: 0 };
const ob = { a: [...Array(10)].map((_, i) => [1001 + i, 1e6]), b: [...Array(10)].map((_, i) => [1000 - i, 1e8]), sp: 0.1 };
const judge = (mx, cfg = {}, rt = 0.2) => M.mcJudge({ ctx: { cfg: { ...S.DEFAULT_SETTINGS, meetCode: 'on', capitalKRW: 700000, ...cfg }, day: {}, snap: {} }, pick: { market: 'KRW-A', name: '에이', ticker: { price: 1000 }, mx, obk: ob, book: { spreadPct: 0.1 }, sf: { value5mVsAvg: 2 }, tape: { buyPct1: 60 } }, base: { stop_price: 995, target_price: 1012 }, api: null, costOf: () => rt });
test('① 윗꼬리: 1분봉 70% · 5분봉 55% 그대로 · 하나뿐이면 75% · 다른 위험과 겹치면 예전처럼', () => {
  const f = (o, soft = true) => M.calc_bear_risk({ px: 1000, mx: { ...MX, ...o }, ob, noWall: true, soft }), v = (o, s) => { const b = f(o, s), x = M.decide_risk_verdict({ bear: b, plan: {} }); return [x.verdict, x.k, x.minOnly]; };
  assert.deepEqual(v({ w1: 69 }), ['PASS', 1, false]); assert.deepEqual(v({ w1: 70 }), ['REDUCE', 0.75, false]); assert.deepEqual(v({ w5: 55 }), ['REDUCE', 0.75, false]); assert.deepEqual(v({ w5: 54 }), ['PASS', 1, false]);
  assert.deepEqual(v({ w1: 69 }, false), ['REDUCE', 0.5, false], '끄면 예전'); assert.deepEqual(v({ sup: 997 }), ['REDUCE', 0.5, false], '지지선은 그대로 50%'); assert.deepEqual(v({ sup: 997, w5: 60 }), ['REDUCE', 0.5, true]); assert.match(f({ w1: 65, w5: 58 }).why[0], /58%/, '인정한 봉의 값만');
  assert.equal(M.decide_risk_verdict({ bear: f({ w5: 60 }), plan: {}, cons: { no: 1 } }).minOnly, true, '민호 반대면 6,000원');
});
test('② 목표 최소폭: 0.8% 와 비용 3배 중 큰 쪽 · 후보가 없으면 기본 계획', () => {
  const f = (cost, mx = MX) => M.calc_bull_target({ px: 1000, mx, cost }); assert.equal(f(0.2).target, 1010); assert.equal(f(0.2).min, 0.8); assert.equal(f(0.4).target, 1016); assert.equal(f(0.4).min, 1.2); assert.equal(f(2).target, null); for (const c of [null, 0, NaN, undefined]) assert.equal(f(c).min, 0.8);
});
test('회의까지: 새 규칙이 들어가고 · 손절은 그대로 · 끄면 모두 예전 · 청문회 다시 계산도 같음', async () => {
  let J = await judge({ ...MX, w1: 60 }, {}, 0.4), V = M.mcVerdict(J); assert.equal(J.bull.target, 1016); assert.equal(J.plan.stop, J.old.plan.stop); assert.equal(J.old.bear.level, 'low'); assert.equal(J.bear.level, 'none'); assert.ok(V.v0);
  const s = JSON.parse(JSON.stringify(H.hrSnap(J, V, null, 1, {}))); assert.equal(s.tk, 2); assert.equal(H.hrReplay(s, {}).plan.target, J.plan.target); assert.equal(H.hrReplay(s, {}).V.verdict, V.verdict); assert.equal(H.hrReplay({ ...s, tk: 1 }, {}).V.verdict, 'REDUCE', '예전 줄은 예전 규칙으로');
  J = await judge({ ...MX, w1: 60 }, { talkFix: 'off' }, 0.4); assert.equal(J.bull.target, 1010); assert.equal(M.mcVerdict(J).k, 0.5);
});
test('비교 기록은 새 규칙부터 다시', () => { mem.clear(); S.save('talkFixSt', { at: 5, step: 1, rows: [] }); T.tfTick({ cfg: S.DEFAULT_SETTINGS, polls: [], ui: { say() {} } }, 1e12, { tg() {} }); const b = T.tfBook(); assert.deepEqual([b.at, b.step, b.ver], [1e12, 0, 2]); T.tfTick({ cfg: S.DEFAULT_SETTINGS, polls: [], ui: { say() {} } }, 2e12, { tg() {} }); assert.equal(T.tfBook().at, 1e12); });
const J0 = (o = {}) => ({ m: 'KRW-A', px: 100, bin: { score: 5, buy: 5, btcUp: true, btc1h: 0, dayLeft: 1, lossRun: 0, rs1h: 1.6, rs4h: 0, vol: 2, buy1: 62, rr: 1, s60: 0, ...o } }), hk = no => ({ approve: !no, haiku: { verdict: no ? 'reject' : 'approve' } });
test('🛡 한 줄: AI·코드 의견 · 비트코인보다 강함은 1시간 따로 · 모르면 안 셈', () => {
  let r = R.reRow(J0(), hk(1), { approve: true }, { verdict: 'REDUCE' }, 5); assert.deepEqual([r.ai, r.cd, r.on, r.r1, r.rs, r.fl, r.rr, r.h, r.v], [0, 1, 1, 1.6, 1, 1, 0, 0, 'R']);
  r = R.reRow(J0({ rs1h: 0, rs4h: 2 }), { approve: false, fb: 'timeout' }, { approve: false }, null, 5); assert.deepEqual([r.ai, r.f, r.cd, r.rs], [null, 'timeout', 0, 1]); const t = R.reAdd({}, { ...r, y: -1 }); assert.ok(t.r10 && t.rs1); assert.equal(t.ai0, undefined); assert.equal(t.cd0, undefined, 'AI 가 답한 후보끼리만'); const u = R.reRow(J0({ rs1h: null, rs4h: null }), hk(0), { approve: true }, null, 5); assert.equal(u.rs, null); assert.equal(R.reAdd({}, { ...u, y: 1 }).r10, undefined);
});
test('🛡 1시간 뒤 결과 · 진짜 거래와 짝 · 접어도 합계 그대로 · 설정·주문은 안 건드림', () => {
  mem.clear(); R._reReset(); const t0 = Date.parse('2027-01-02T00:00:00Z'); R.reNote(J0(), hk(1), { approve: true }, null, t0);
  S.save('journal', [{ market: 'KRW-A', at: new Date(t0 + 30 * 6e4).toISOString(), opened: new Date(t0 + 6e4).toISOString(), pct: -0.5, pnl: -30, via: 'meet', mode: 'live', why: 'stop' }]);
  const e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, polls: [{ at: t0 + 61 * 6e4, px: { 'KRW-A': 101 } }] }, c0 = JSON.stringify(e.cfg); R.reTick(e, t0 + 61 * 6e4); const r = R.reBook().rows[0]; assert.equal(r.y, 0.82); assert.equal(r.t.pct, -0.5); assert.equal(JSON.stringify(e.cfg), c0);
  const s = R.reSum(); assert.deepEqual(s.c.ai0, { n: 1, win: 100, per: 82 }); assert.deepEqual(s.c.tai0, { n: 1, win: 0, per: -50 }); const h = R.reHtml(s); assert.match(h, /민호 AI 반대/); assert.doesNotMatch(h, /undefined|NaN|null/); assert.doesNotMatch(R.reHtml(R.reSum({ since: 0, rows: [], tot: {} })), /undefined|NaN|null/);
  const rows = [...Array(R.RE.keep + 50)].map((_, i) => ({ at: i, m: 'A', px: 1, ai: i % 2, cd: 1, on: 0, r1: i % 3, rs: 0, fl: null, rr: 0, h: 1, y: i % 5 ? -0.1 : 0.3 })), a = R.reSum({ since: 1, rows, tot: {} }).c; R._reReset(); const b = R.reTrim({ since: 1, rows, tot: {} }); assert.equal(b.rows.length, R.RE.keep); assert.deepEqual(R.reSum(b).c, a);
  assert.equal(R.reGrade([{ at: 0, m: 'A', px: 1 }], null, 91 * 6e4)[0].x, 1);
});
test('🛡 판정: 적으면 미룸 · 분명하면 ✅ · 뒤집히면 ❌', () => {
  const mk = (n, a, b) => [...Array(n)].map((_, i) => ({ at: i * 6e5, ai: i % 2, cd: i % 2, y: i % 2 ? a : b })); assert.equal(R.reJudge(mk(90, 1, -1), 'ai'), null); assert.equal(R.reJudge(mk(200, 1, -1), 'ai'), 1); assert.equal(R.reJudge(mk(200, -1, 1), 'ai'), -1); assert.equal(R.reJudge(mk(200, 0.1, 0.1), 'ai'), 0);
});
test('🎯 해킹 낱말 오탐: 대표님 예문 2개 + 더', () => {
  const A = '비트코인, 12월 3~5일 약 31% 하락...해킹·규제 겹친 2026년', B = 'OO코인 네트워크 해킹 발생, 출금 일시 중단', n = (title, summary = '') => ({ news: [{ market: 'KRW-A', title, summary, sentiment: '악재' }] });
  assert.equal(U.hardVeto('KRW-A', n(A)), ''); assert.match(U.newsWarn('KRW-A', n(A)), /뉴스 경고/); assert.match(U.hardVeto('KRW-A', n(B)), /큰 악재 뉴스 \(막음\)/);
  for (const t of ['해킹당한 ABC', 'ABC 해킹 피해 1200만달러…추가 하락 전망', 'ABC 300억원 탈취', 'ABC 자금 탈취', 'ABC 출금 중단', 'ABC 거래 중지', 'ABC 상장 폐지', 'ABC 유의 지정', 'ABC, 2026년 첫 해킹 발생…입출금 중단', '빗썸, ABC 2027년 1월 5일 거래지원 종료', 'ABC hacked', 'TAO 해커, 3개 체인서 토큰 무단 발행']) assert.equal(N.newsSevere(t), true, t);
  for (const t of ['ABC 해킹 우려', '해킹 예방 교육', '해킹 피해 예방 나선 ABC', 'ABC, 해킹 이후에도 거래 재개', '2025년 해킹 피해 코인 총정리', '2026년 해킹 피해 규모 역대 최대', '2026년 해킹 발생 건수 증가', '크립토 결산: 상장폐지와 소송의 해', 'BNB체인, 여러 해커톤서 1866명 참가']) assert.equal(N.newsSevere(t), false, t);
  assert.equal(U.hardVeto('KRW-A', n('ABC 올해 돌아보니', '3월 해킹 피해가 있었다')), ''); assert.match(U.hardVeto('KRW-A', n('ABC 해킹 피해', '추가 하락이 전망된다. 2026년 들어 처음')), /큰 악재/, '사고 기사는 본문의 전망·연도로 안 풀림');
});
test('🎯 예전 기준으로 막음이 붙어 남은 줄도 다시 봄 · 새 줄은 그대로', () => {
  const e = (t, o = {}) => N.nlSevere({ t, sev: 'block', ...o }); assert.equal(e('비트코인, 해킹·규제 겹친 2026년'), false); assert.equal(e('ABC 해킹 피해'), true); assert.equal(e('ABC 상폐'), true); assert.equal(e('제목이 잘려 해킹', { sv: 2 }), true); assert.equal(N.nlSevere({ t: 'ABC 해킹 피해', sev: 'warn' }), false);
});
test('연결', () => { for (const [f, r] of [['app/sw.js', /js\/riskexp\.js/], ['app/js/simpass.js', /reInstall\(Engine\)/], ['app/js/zlab.js', /reHtml\(reSum\(\)/], ['app/js/agents.js', /reNote\(mc, vc, code\.CONS, V\)/], ['app/js/backup.js', /'riskExpLog'/]]) assert.match(read(f), r, f); assert.doesNotMatch(read('app/js/riskexp.js'), /llm|broker|cfg\.\w+\s*=[^=]/); });
