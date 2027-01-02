// ⚖ v228.242 청문회 → 8인 코드 기준 숫자 고치기 (숫자는 전부 예시)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const M = await import('../../app/js/meetcode.js'), H = await import('../../app/js/courttune.js'), A = await import('../../app/js/labap.js'), S = await import('../../app/js/store.js'), N = await import('../../app/js/notify.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8'), t0 = Date.parse('2027-01-02T00:00:00Z'), iso = t => new Date(t).toISOString();
const put = v => S.save(H.HR.key, v), get = () => H.hrLoad();
// 손익비 rr 인 대기 작전 결재 한 줄 (목표만 다름)
const row = (i, rr, pct, o = {}) => ({ at: t0 + i * 36e5, m: 'KRW-A', px: 1000, need: 1, ov: {}, no: 0, sc: {}, fix: 1, base: { stop_price: 990, target_price: 1000 * (1 + (rr * 1.18 + 0.18) / 100) }, mx: {}, ob: null, r: { orderKRW: 30000 }, bin: { score: 3 }, t: { at: iso(t0 + i * 36e5 + 6e5), o: iso(t0 + i * 36e5 + 5e3), pct, krw: 30000 }, ...o });
const good = () => Array.from({ length: 24 }, (_, i) => (i % 2 ? row(i, 1.25, -1) : row(i, 1.9, 0.8)));
const tr = (i, pct, o = {}) => ({ market: 'KRW-A', mode: 'live', via: 'meet', opened: iso(t0 + i * 6e5), at: iso(t0 + i * 6e5 + 3e5), pct, pnl: 100 * pct, mr: { c: 10000 }, ...o });

test('🔒 바꿀 수 있는 숫자: 8인 것만 · 안전선은 목록에 없음 · 범위 밖·깨진 값은 기본값', () => {
  mem.clear(); const K = Object.keys(M.MC_KNOBS); assert.deepEqual([...new Set(K.map(k => M.MC_KNOBS[k].who))].sort(), ['AGGR', 'BEAR', 'DIANA', 'INSP', 'LEVI', 'NEUT', 'TARO']);
  for (const k of K) { const x = M.MC_KNOBS[k]; assert.ok(M.mcDef(k) >= x.min - 1e-9 && M.mcDef(k) <= x.max + 1e-9, k); assert.doesNotMatch(k, /Stop|KRW|news|lossRun|dayLeft|cool|cost|boost\.k$|lowK/); assert.ok(H.hrCands(k, M.mcDef(k)).length >= 1, k); }
  const d = M.MEET_CONFIG; for (const bad of [{ 'plan.maxStopPct': 9 }, { 'plan.minRR': 99 }, { 'plan.minRR': '2' }, { x: 1 }, { __proto__: 1 }, null, 5]) assert.equal(M.mcWith(bad), d);
  put({ vals: { 'bear.wallX': 2, 'risk.newsScore': -9 } }); assert.equal(M.mcCfg().bear.wallX, 2); assert.equal(M.mcCfg().risk.newsScore, -1.5); assert.equal(M.mcCfg().bull, d.bull);
  const ob = { a: [[1001, 1e6], [1002, 1e6], [1003, 3.3e6], [1004, 1e6], [1005, 1e6]], b: [] }; assert.deepEqual(M.calc_bear_risk({ px: 1000, ob }).flags, ['wall'], '바뀐 값이 진짜 계산에'); mem.clear(); assert.deepEqual(M.calc_bear_risk({ px: 1000, ob }).flags, []);
});
test('검사 → 변호사 → 판사: 공통 약한 기준 · 이익 거래도 다시 넣음 · 통과', () => {
  const T = H.hrTrial(good(), {}, { now: t0, ov: {} }); assert.equal(T.acc[0].k, 'plan.minRR'); assert.equal(T.acc[0].hit, 12); assert.ok(T.acc.length <= 2); assert.deepEqual(T.acc[0].c, [1.32, 1.38, 1.44]);
  assert.equal(T.win.k, 'plan.minRR'); const s = T.win.s; assert.equal(s.saved, 12); assert.equal(s.missed, 0); assert.equal(s.cut, 0); assert.ok(s.per1 > s.per0); assert.match(H.hrText(T), /검사 이준:.*\n[\s\S]*변호사 다온:[\s\S]*판사 해솔: 개선안 채택 → 승인 대기 \[다인 \/ 비용 뺀 최소 손익비: 1\.2배 → /);
});
test('판사 기각: 이익을 더 버림 · 매매수 30% 넘게 줄음 · 무덤칸 같은 방향 · 한 건 운 · 기록 모자람', () => {
  const W = Array.from({ length: 24 }, (_, i) => row(i, 1.25, i % 2 ? -1 : 2)); let T = H.hrTrial(W, {}, { now: t0, ov: {} }); assert.equal(T.win, null); assert.match(T.tries[0].j.why, /순손익/);
  const wall = (i, x, pct) => row(i, 1.9, pct, { ob: { a: [[1002, x * 1e6], ...Array.from({ length: 9 }, (_, j) => [1003 + j, 1e6])], b: [] } }); const X = Array.from({ length: 24 }, (_, i) => (i % 2 ? wall(i, 3.7, -1) : wall(i, 1, 0.5))); const s = H.hrDefend(X, 'risk.wallX', 2.4); assert.equal(s.cut, 12); assert.equal(s.drop, 50); assert.equal(s.warn, 1); assert.match(H.hrJudge({}, 'risk.wallX', 3, 2.4, s).why, /매매수가 50%/);
  const ok = H.hrTrial(good(), {}, { now: t0, ov: {} }).win; assert.match(H.hrJudge({ grave: [{ k: 'plan.minRR', d: 1 }] }, ok.k, ok.from, ok.to, ok.s).why, /무덤칸/); assert.equal(H.hrJudge({ grave: [{ k: 'plan.minRR', d: -1 }] }, ok.k, ok.from, ok.to, ok.s).ok, true); assert.ok(!H.hrAccuse(good(), { grave: [{ k: 'plan.minRR', d: 1 }] }, {}).some(a => a.k === 'plan.minRR'));
  assert.match(H.hrJudge({}, ok.k, ok.from, ok.to, { ...ok.s, noBest: 0 }).why, /운/); assert.equal(H.hrJudge({}, 'plan.minRR', 1.2, 1.1, ok.s).ok, false, '느슨하게는 안 됨'); assert.equal(H.hrJudge({}, 'plan.maxStopPct', 1.2, 2, ok.s).ok, false);
  T = H.hrTrial(good().slice(0, 8), {}, { now: t0, ov: {} }); assert.equal(T.few, 1);
});
test('점수 기준: 재윤 기준을 올려 합의 점수가 통과선 아래면 안 산 것으로', () => { const r = row(1, 1.9, -1, { need: 3, sc: { DIANA: { buy1: 56 } } }); assert.equal(H.hrRatio(r, 'flow.buy1', 60.5), 0); assert.equal(H.hrRatio({ ...r, need: 1 }, 'flow.buy1', 60.5), 1); });
test('열기 → 승인 대기 (저절로 안 바뀜) → 승인 → 적용·기준선 → 15건 나쁘면 자동 복구 + 무덤칸', () => {
  mem.clear(); S.save(H.HR.log, good()); const B = Array.from({ length: 10 }, (_, i) => tr(i, i % 2 ? -0.5 : 0.7)), now = t0 + 10 * 864e5;
  let r = H.hrOpen({ now, cfg: { mode: 'live' } }); assert.equal(r.ok, true); const c = get().cur; assert.equal(c.k, 'plan.minRR'); assert.equal(M.mcCfg().plan.minRR, 1.2, '승인 전엔 그대로'); assert.equal(H.hrOpen({ now }).ok, false);
  assert.equal(H.hrAccept('000000000000', { trades: B, now }).ok, false); assert.equal(H.hrAccept(c.id, { trades: B.slice(0, 2), cfg: { mode: 'live' }, now }).ok, false, '견줄 거래 모자람'); assert.equal(M.mcCfg().plan.minRR, 1.2);
  r = H.hrAccept(c.id, { trades: B, cfg: { mode: 'live' }, now }); assert.equal(r.ok, true, r.line); assert.equal(M.mcCfg().plan.minRR, c.to); const x = get().live; assert.equal(x.b.n, 10); assert.equal(x.b.per, 10); assert.equal(H.hrOpen({ now }).ok, false, '지켜보는 동안 새 안 없음');
  const A1 = p => Array.from({ length: 15 }, (_, i) => tr(0, p, { opened: iso(now + (i + 1) * 6e5), at: iso(now + (i + 1) * 6e5 + 1e5) }));
  assert.equal(H.hrGuard([...B, ...A1(-0.2).slice(0, 14)], now), null); assert.equal(get().live.n, 14); assert.equal(H.hrGuard([...B, ...A1(-0.2).map(t => ({ ...t, via: 'tk:st' }))], now), null, '유진 거래는 안 셈');
  const keep = JSON.stringify(get()); let g = H.hrGuard([...B, ...A1(-0.2)], now); assert.equal(g.back, true); assert.equal(M.mcCfg().plan.minRR, 1.2); assert.equal(get().live, null); assert.equal(get().grave.at(-1).by, '자동 복구'); assert.equal(get().vals['plan.minRR'], undefined); assert.match(H.hrGraveHtml(), /자동 복구/);
  put(JSON.parse(keep)); g = H.hrGuard([...B, ...A1(0.5)], now); assert.equal(g.back, false); assert.equal(get().live.ok, 1); assert.equal(M.mcCfg().plan.minRR, c.to); assert.equal(H.hrGuard([...B, ...A1(0.5)], now), null);
});
test('거절·24시간 지남 → 안 바뀜 · 두 번 눌러도 한 번 · 기각은 무덤칸', () => {
  mem.clear(); S.save(H.HR.log, good()); H.hrOpen({ now: t0 }); let id = get().cur.id; assert.equal(H.hrReject(id, t0).ok, true); assert.equal(H.hrReject(id, t0).ok, false); assert.equal(get().grave.at(-1).by, '거절'); assert.equal(M.mcCfg(), M.MEET_CONFIG);
  put({}); H.hrOpen({ now: t0 }); id = get().cur.id; assert.equal(H.hrAccept(id, { trades: [], now: t0 + 25 * 36e5 }).ok, false); assert.equal(get().cur, null); assert.equal(get().grave, undefined);
  mem.clear(); S.save(H.HR.log, Array.from({ length: 24 }, (_, i) => row(i, 1.25, i % 2 ? -1 : 2))); H.hrOpen({ now: t0 }); assert.equal(get().cur ?? null, null); assert.equal(get().grave[0].by, '판사 기각'); assert.ok(get().grave[0].why);
});
test('저절로 열림: 손절 10건부터 · 폰 버튼은 한 번만 · 오래된 버튼 무시', async () => {
  mem.clear(); const R = good(), now = t0 + 864e5 * 3; S.save(H.HR.log, R.slice(0, 19)); const eng = { cfg: { mode: 'live' } }; await H.hrTick(eng, { now, srv: false }); assert.equal(get().cur, undefined); assert.equal(get().prog.loss, 9);
  S.save(H.HR.log, R); await H.hrTick(eng, { now, srv: false }); assert.ok(get().cur?.id); assert.equal(get().hist.at(-1).auto, 1);
  const B = Array.from({ length: 10 }, (_, i) => tr(i, 0.1)); eng.cfg.courtReq = { a: 'y', id: get().cur.id, at: now - 3600e3 }; await H.hrTick(eng, { trades: () => B, now, srv: false }); assert.ok(get().cur, '한 시간 전 버튼은 무시');
  eng.cfg.courtReq = { a: 'y', id: get().cur.id, at: now }; await H.hrTick(eng, { trades: () => B, now, srv: false }); assert.ok(get().live); const l = get().live.at; await H.hrTick(eng, { trades: () => B, now: now + 1e3, srv: false }); assert.equal(get().live.at, l);
});
test('근거 남기기: 회의 결재 숫자로 똑같이 다시 계산 · 산 거래와 짝 · 키 이름 없음', async () => {
  mem.clear(); const cs = Array.from({ length: 60 }, (_, i) => ({ open: 1000, high: 1003, low: 998, close: 1000 + (i % 3), volume: 10 })), pick = { market: 'KRW-A', name: 'A', ticker: { price: 1000 }, sf: { m5: { rsi14: 50 } }, tape: { buyPct1: 60 }, book: { spreadPct: 0.02 }, obk: null };
  const J = await M.mcJudge({ ctx: { cfg: { capitalKRW: 700000, mode: 'live' }, day: {}, snap: {} }, pick, base: { stop_price: 992, target_price: 1020 }, top: { total: 3, cnK: 4, need: 2 }, norm: x => x, api: { candles: async () => cs, orderbook: async () => [{ market: 'KRW-A', orderbook_units: Array.from({ length: 10 }, (_, i) => ({ ask_price: 1001 + i, ask_size: 1000, bid_price: 999 - i, bid_size: 1000 })) }], ticks: async () => [] } });
  const V = M.mcVerdict(J, null); const eng = { cfg: { mode: 'live' } }; assert.equal(H.hrInstall(eng, { setI: () => 0 }), true); M.mcSave(J, V, null, t0); M.mcHook(null); const r = H.hrRows()[0]; assert.equal(r.need, 2); const p = H.hrReplay(r, {}); assert.equal(p.V.verdict, V.verdict); assert.equal(p.plan.rr, J.plan.rr); assert.ok(JSON.stringify(r).length < 2500, String(JSON.stringify(r).length));
  const L = [r, { ...r, at: t0 - 3e5 }]; assert.equal(H.hrLink(L, [tr(0, -0.4, { opened: iso(t0 + 9e3), at: iso(t0 + 9e5) }), tr(0, 1, { mode: 'dry' })], 'live'), true); assert.equal(L[0].t.pct, -0.4); assert.equal(L[1].t, undefined); assert.equal(H.hrLink(L, [tr(0, -0.4, { opened: iso(t0 + 9e3), at: iso(t0 + 9e5) })], 'live'), false);
});
test('✈️ 텔레그램: 대표님 채팅 버튼만 · 은호 버튼과 안 섞임 · 승인 전 백업', async () => {
  mem.clear(); S.save(H.HR.log, good()); H.hrOpen({ now: Date.now() }); const c = get().cur, cfg = { tgToken: '123456:' + 'A'.repeat(35), tgChat: '77', mode: 'live' }, sent = []; A.apDeps({ fetch: async (u, i) => { sent.push([String(u).split('/').at(-1), JSON.parse(i.body)]); return { json: async () => ({ ok: true, result: { message_id: 5 } }) }; } });
  if (N.tgReady(cfg)) { await H.hrTick({ cfg }, {}); const m = sent.find(x => x[0] === 'sendMessage'); assert.match(m[1].text, /\[다인 \/ .*1\.2배 → .* \/ 피한 손절 12건 \/ 놓친 익절 0건 \/ 예상 1만원당/); assert.equal(m[1].reply_markup.inline_keyboard[0][0].callback_data, `hr:y:${c.id}`); await H.hrTick({ cfg }, {}); assert.equal(sent.filter(x => x[0] === 'sendMessage').length, 1); }
  const q = (d, chat = 77, from = 77) => ({ id: 'q', data: d, from: { id: from }, message: { message_id: 5, chat: { id: chat } } }), env = { trades: Array.from({ length: 6 }, (_, i) => tr(i, 0.1)), now: Date.now() }; for (const x of env.trades) x.at = iso(Date.now() - 6e5);
  for (const b of [q(`hr:y:${c.id}`, 78), q(`hr:y:${c.id}`, 77, 9), q(`ap:y:${c.id}`), q('hr:y:x')]) assert.equal(H.hrClick(b, cfg, env), null); assert.ok(get().cur);
  assert.equal(A.apClick(q(`hr:y:${c.id}`), cfg), null); assert.equal(H.hrClick(q(`hr:y:${c.id}`), cfg, env).ok, true); assert.equal(get().bak.v, 1.2); assert.equal(H.hrClick(q(`hr:y:${c.id}`), cfg, env).ok, false);
});
test('화면·설치', () => {
  mem.clear(); assert.match(H.hrHtml(), /청문회 열기/); S.save(H.HR.log, good()); H.hrOpen({ now: t0 }); const h = H.hrHtml(); assert.match(h, /data-a="y"[^>]*>✅ 승인/); assert.match(h, /data-a="n"/); assert.match(h, /검사[\s\S]*변호사[\s\S]*판사/); H.hrAccept(get().cur.id, { trades: Array.from({ length: 6 }, (_, i) => tr(-9 - i, 0.1)), cfg: { mode: 'live' }, now: t0 }); assert.match(H.hrHtml(), /0\/15건/);
  assert.match(read('app/sw.js'), /js\/courttune\.js/); const m = read('app/js/main.js'); assert.match(m, /ctInstall\(engine, \{ on: \(\) => !S\.srvView\(\)/); assert.match(m, /courtReq: \{ a, id/); assert.doesNotMatch(read('app/js/courttune.js'), /\bLLM\b|\.buy\(|\.sell\(|saveSettings/);
});
