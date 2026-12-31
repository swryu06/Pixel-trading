// 🚪 v228.97 회의 막힘 풀기 (약한 장에서 혼자 강한 코인은 회의까지)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const UB = await import('../../app/js/unblock.js');
const SG = await import('../../app/js/strong.js');
const B = await import('../../app/js/backup.js');
const L = await import('../../app/js/levers.js');
const U = await import('../../app/js/settingsui.js');
const A = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

const STRONG = { s: 2, e15: 0.5, e60: 1, tg: ['ex', 'vw', 'hl'], ok: 1 };
const pick = (m, q, sgr) => ({ market: m, name: m.slice(4), ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'down', price: 1000 }, sf: { m5: { atrPct: 0.4 } }, q, sim: null, book: null, ...(sgr ? { sgr } : {}) });
const io = () => ({ said: [], busy() {}, say(a, t) { this.said.push([a, t]); }, note() {}, recall: () => [] });
const noAI = () => ({ calls: [], async ask({ who }) { this.calls.push(who); throw new Error('AI 없음 ' + who); } });
// 약한 장: 모두 코드 점수가 깎임 (AI 최고 가정 6점 · 혼자 강한 A 0.5점 · 가운데값 −1점)
const picks = (sgA = STRONG) => [pick('KRW-A', -11, sgA), pick('KRW-B', -14), pick('KRW-C', -14), pick('KRW-D', -16)];
const ctx = (meetUnblock, ps = picks()) => ({ cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', style: 'scalp', meetUnblock, barLow: 'off' /* 📉 v228.99 합침: 예전 표로 시험 (함께 켬은 아래 시험) */ }, snap: { picks: ps, market: {} }, weights: {}, tapeRead: async () => ({ summary: '', items: [], data: {} }), codeVeto: () => null });

test('🚪 설정: 기본 auto · 4곳 · 옮기기 · 상수 (강함 기준 = 💪 지금 강한 코인 1.5)', () => {
  assert.equal(S.DEFAULT_SETTINGS.meetUnblock, 'auto'); assert.equal(S.DEFAULT_SETTINGS.ubV1, 1);
  assert.equal(UB.ubMode({}), 'off', '칸 없는 옛 설정 조각 = 예전 길'); assert.equal(UB.ubMode({ meetUnblock: 'on' }), 'on'); assert.equal(UB.ubMode({ meetUnblock: 'x' }), 'off');
  assert.equal(UB.UB.rsMin, SG.SG.strongS); assert.equal(UB.UB.cap, 0.6); assert.equal(UB.UB.needStrong, A.scoreNeed('neutral'));
  const ui = read('app/js/settingsui.js').match(/meetUnblock: \['proof', '([^']+)', '([^']+)'\]/); assert.ok(ui); assert.ok([...ui[1]].length <= 24 && [...ui[2]].length <= 40, ui.slice(1).join(' | '));
  assert.match(read('app/index.html'), /<select name="meetUnblock"><option value="auto">/);
  const m = read('app/js/main.js'); assert.match(m, /f\.elements\.meetUnblock\.value = \['auto', 'on'\]/); assert.match(m, /c\.meetUnblock = \['on', 'off'\]\.includes\(v\) \? v : 'auto'/); assert.match(m, /wkBoard\(\) \+ ubBoard\(\)/);
  assert.match(read('app/sw.js'), /'js\/unblock\.js'/); assert.match(read('app/js/viewer.js'), /st\.ub = ubIn\(M\.ub\) \|\| undefined;/); assert.match(read('app/js/srvhost.js'), /ub: \(\(\) => \{ try \{ return ubSlim\(cfg, trades, now\);/);
  assert.ok(B.LEVER_KEYS.includes('ubSt')); assert.ok(L.LEVERS.some(l => l.key === 'meetUnblock'));
  const ls = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } };
  ls.setItem('pt.settings', JSON.stringify({ style: 'scalp' })); assert.equal(S.ubMigrate(ls), true); assert.equal(JSON.parse(ls.getItem('pt.settings')).meetUnblock, 'auto');
  assert.equal(S.ubMigrate(ls), false, '한 번만');
  ls.setItem('pt.settings', JSON.stringify({ meetUnblock: 'off' })); S.ubMigrate(ls); assert.equal(JSON.parse(ls.getItem('pt.settings')).meetUnblock, 'off', '직접 고른 값은 그대로');
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  assert.ok(!/claude-|opus|sonnet|haiku/i.test(read('app/js/unblock.js')));
});

test('🚪 ubStrong: 💪 강함(ok)만 · 급등·과열·너무 위 빼고 · 점수 1.5↑', () => {
  assert.equal(UB.ubStrong({ sgr: STRONG }), true);
  assert.equal(UB.ubStrong({ sgr: { ...STRONG, ok: undefined } }), false);
  assert.equal(UB.ubStrong({ sgr: { ...STRONG, s: 1.2 } }), false);
  assert.equal(UB.ubStrong({ sgr: { ...STRONG, tg: ['ex', 'hot'] } }), false);
  assert.equal(UB.ubStrong({ sgr: { ...STRONG, far: 1 } }), false, '태그가 잘려도 far 칸');
  assert.equal(UB.ubStrong({}), false);
  assert.deepEqual(SG.rsSlim({ s: 2, e5: 0, e15: 1, e60: 1, tg: ['ex', 'vol', 'vw', 'hl', 'far'], ok: 1 }).far, 1);
});

test('🚪 ubRelief: 강한 줄만 · 가운데값 하락분 (최대 +0.6) · 오르는 장이면 0 · 꺼짐이면 안 바꿈', () => {
  const rows = ps => ps.map((p, i) => ({ p, best0: [0.5, -1, -1, -2][i], code0: 0 }));
  const R = rows(picks()), r = UB.ubRelief(R, 1, true);
  assert.equal(r.adj, 0.6); assert.equal(r.med, -1); assert.equal(r.n, 1); assert.equal(r.old, false); assert.equal(r.pass, true); assert.equal(r.mattered, true);
  assert.equal(R[0].best0, 1.1); assert.equal(R[0].b0o, 0.5); assert.equal(R[1].best0, -1, '강하지 않은 줄은 그대로');
  const R2 = rows(picks()).map(x => ({ ...x, best0: x.best0 + 0.6 })); const r2 = UB.ubRelief(R2, 1, true); assert.equal(r2.adj, 0.4); assert.equal(R2[0].best0, 1.5);
  const up = [0.5, 0.2, 0.3].map((b, i) => ({ p: i ? { market: 'x' + i } : { market: 'a', sgr: STRONG }, best0: b })); assert.equal(UB.ubRelief(up, 1, true).adj, 0, '가운데값 + → 뺄 것 없음');
  const R3 = rows(picks()), r3 = UB.ubRelief(R3, 1, false); assert.equal(r3.pass, false); assert.equal(R3[0].best0, 0.5); assert.equal(r3.mattered, false);
  const inj = [{ p: { market: 'i', sgInj: 1, sgr: STRONG }, best0: 1.2 }, { p: { market: 'b' }, best0: -1 }];
  assert.equal(UB.ubRelief(inj.map(x => ({ ...x })), 1, false).pass, false, '예전: 더한 후보만 닿으면 안 엶');
  assert.equal(UB.ubRelief(inj.map(x => ({ ...x })), 1, true).pass, true, '실전: 더한 강한 후보도 엶');
});

test('🚪 ubSeats: 강한 코인 최소 2자리 · 자리 수 그대로 · 🎯 부른 코인은 안 뺌 · 못 닿는 강한 코인은 안 넣음', () => {
  const P = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(m => ({ market: m }));
  P[5].sgr = { ...STRONG, s: 2.5 }; P[6].sgr = STRONG; P[0].focus = 1;
  const rows = P.map((p, i) => ({ p, best0: [3, 3, 3, 3, 3, 1.2, 1.1][i], best: [3, 2.9, 2.8, 2.7, 2.6, 1, 0.9][i] }));
  const sub = P.slice(0, 5), out = UB.ubSeats(P, sub, rows, 1, 5);
  assert.equal(out.length, 5); assert.ok(out.includes(P[5]) && out.includes(P[6])); assert.ok(out.includes(P[0]), '🎯 그대로'); assert.ok(!out.includes(P[4]) && !out.includes(P[3]), '맨 뒤 자리 둘과 바꿈');
  rows[6].best0 = 0.9; const o2 = UB.ubSeats(P, sub, rows, 1, 5); assert.ok(!o2.includes(P[6])); assert.ok(o2.includes(P[5]));
  assert.equal(UB.ubSeats(P, sub, null, 1, 5), sub);
});

test('🚪 B 약한 장 기준: 위험 회피에서 강한 코인만 2 → 1.5 · 🛑 더하기 그대로 · 다른 분위기는 그대로', () => {
  assert.equal(UB.ubNeed(2, 'risk_off', true), 1.5);
  assert.equal(UB.ubNeed(2, 'risk_off', false), 2);
  assert.equal(UB.ubNeed(1.5, 'neutral', true), 1.5);
  assert.equal(UB.ubNeed(1, 'risk_on', true), 1);
  assert.equal(UB.ubNeed(2.5, 'risk_off', true, 0.5), 2, '🛑 +0.5 는 그대로 더함');
  assert.equal(UB.ubNeed(1.2, 'risk_off', true), 1.2, '🏜 가뭄으로 더 낮으면 그대로');
});

test('🚪 회의: 끔 = 예전 그대로 (회의 안 엶 · 같은 말 · 기록 없음) · 켬 = 강한 코인만 하락분 빼고 회의 엶 · AI 자리', async () => {
  S.remove('ubSt'); UB._resetUb();
  const o0 = io(), l0 = noAI(), c0 = ctx('off'), r0 = await A.runResearch(l0, c0, o0);
  assert.equal(r0.reason, 'precheck'); assert.equal(l0.calls.length, 0);
  const m0 = o0.said.find(([, t]) => /💸 코드 점수가 낮아/.test(t))[1];
  assert.equal(m0, '💸 코드 점수가 낮아 AI 회의를 열지 않아요: 가장 나은 A도 코드 점수 -5.5점 + AI 직원이 평소 주는 높은 점수 6점 = 0.5점으로 가장 낮은 기준(1점)에 못 닿습니다 (AI 0원).');
  assert.ok(!c0.snap.ubM); assert.deepEqual(UB.ubState(), {});
  // 칸 없는 옛 설정 조각도 예전과 똑같음
  const c9 = ctx('off'); delete c9.cfg.meetUnblock; const o9 = io(); await A.runResearch(noAI(), c9, o9); assert.deepEqual(o9.said, o0.said);
  // 강한 코인이 없으면 켜도 예전과 같은 결과 (말만 한 줄 더)
  const o1 = io(), r1 = await A.runResearch(noAI(), ctx('auto', picks(null)), o1);
  assert.equal(r1.reason, 'precheck'); assert.match(o1.said.find(([, t]) => /💸/.test(t))[1], /지금 혼자 강한 코인이 후보에 없어요/);
  assert.deepEqual(r1.board, r0.board, '점수판 그대로');
  // 켬: A 0.5 + 0.6 = 1.1 ≥ 1 → 회의 엶 · 점수판 합계는 그대로 (매수 기준 그대로)
  const o2 = io(), l2 = noAI(), c2 = ctx('auto'), r2 = await A.runResearch(l2, c2, o2);
  assert.notEqual(r2.reason, 'precheck'); assert.ok(l2.calls.length > 0, 'AI 회의 열림');
  assert.ok(o2.said.some(([, t]) => /💪 혼자 강한 코인 1개는 시장 하락분을 빼고 봐요 \(\+0\.6점/.test(t)));
  assert.deepEqual(c2.snap.ubM, { all: 1 });
  assert.equal(r2.board.find(b => b.market === 'KRW-A').total, -5.5, '점수판 합계는 그대로');
  assert.ok(!r2.board.find(b => b.market === 'KRW-A').ai0, 'A 는 AI 자리'); assert.ok(r2.board.find(b => b.market === 'KRW-D').ai0);
  // 쉬는 중이면 예전 그대로
  S.save('ubSt', { at: 1, ph: 'rest', until: Date.now() + DAY });
  const o3 = io(), r3 = await A.runResearch(noAI(), ctx('auto'), o3); assert.equal(r3.reason, 'precheck'); assert.deepEqual(o3.said, o0.said);
  // 'on' 은 쉼을 안 봄
  const r4 = await A.runResearch(noAI(), ctx('on'), io()); assert.notEqual(r4.reason, 'precheck');
  // 그래도 못 닿으면: 가장 나은 강한 코인 + 뺀 뒤 점수
  S.remove('ubSt'); const o5 = io(), r5 = await A.runResearch(noAI(), ctx('auto', [pick('KRW-A', -12.5, STRONG), pick('KRW-B', -14), pick('KRW-C', -14)]), o5);
  assert.equal(r5.reason, 'precheck'); assert.match(o5.said.find(([, t]) => /💸/.test(t))[1], /가장 나은 혼자 강한 코인 A도 시장 하락분\(\+0\.6점\)을 빼고 0\.35점이라 기준\(1점\)에 못 닿아요/);
});

test('🚪 기록 · 되돌림: 회의 번호 → ub 거래 · 20건↑ 다른 회의보다 나쁘고 t<−1 → 3일 → 다시 (새로 셈) · on 은 안 되돌림 · off 는 아무것도 안 함', () => {
  S.remove('ubSt'); UB._resetUb();
  const t0 = Date.parse('2026-12-20T00:00:00Z');
  assert.equal(UB.ubTick({ meetUnblock: 'off' }, [], t0), null); assert.deepEqual(UB.ubState(), {});
  const s1 = UB.ubTick({ meetUnblock: 'auto' }, [], t0); assert.match(s1.say[0], /회의 막힘 풀기를 켰어요/);
  // 기록: 열린 회의 전부(all) · 자리만 받은 강한 코인(ms)
  assert.equal(UB.ubRecord({ mno: 7 }, { ubM: { all: 1 }, picks: [{ market: 'KRW-A' }] }), true);
  assert.equal(UB.ubRecord({ mno: 7 }, { ubM: { all: 1 } }), false, '같은 회의 한 번만');
  assert.equal(UB.ubRecord({ mno: 8 }, { ubM: { ms: ['KRW-Z'] } }), true);
  assert.equal(UB.ubRecord({ mno: 9 }, { picks: [] }), false);
  assert.deepEqual(UB.ubTeam('KRW-A'), { ub: 1 });
  assert.equal(UB.ubTag({ mno: 7, market: 'KRW-Q' }), true); assert.equal(UB.ubTag({ mno: 8, market: 'KRW-Z' }), true); assert.equal(UB.ubTag({ mno: 8, market: 'KRW-Q' }), false); assert.equal(UB.ubTag({ mno: 9 }), false);
  // 거래: 실전 닫힌 회의 거래 · ub 는 회의 번호 1000~ 로 적어 둠
  const st = UB.ubState(); const m = [...st.m]; for (let i = 0; i < 40; i++) m.push([1000 + i, 0]); S.save('ubSt', { ...st, m });
  const tr = (i, pct, ub) => ({ mode: 'live', pct, mno: ub ? 1000 + i : 2000 + i, market: 'KRW-X', via: 'meet', at: new Date(t0 + 3600e3 * (i + 1)).toISOString() });
  const other = Array.from({ length: 20 }, (_, i) => tr(i, 0.4 + (i % 3) * 0.1, false));
  const bad = Array.from({ length: 19 }, (_, i) => tr(i, -0.5 + (i % 2) * 0.2, true));
  const desk = Array.from({ length: 30 }, (_, i) => ({ ...tr(i, -3, true), via: 'desk' }));
  assert.equal(UB.ubTick({ meetUnblock: 'auto' }, [...other, ...bad, ...desk], t0 + 40 * 3600e3), null, '19건은 아직 · 유진 거래는 안 셈');
  const all = [...other, ...bad, tr(19, -0.4, true)];
  const r = UB.ubCompare(all, t0); assert.equal(r.n, 20); assert.equal(r.bn, 20); assert.ok(r.t < -1);
  assert.equal(UB.ubTick({ meetUnblock: 'on' }, all, t0 + 50 * 3600e3), null, "'on' 은 되돌리지 않음");
  const now = t0 + 50 * 3600e3, s2 = UB.ubTick({ meetUnblock: 'auto' }, all, now);
  assert.match(s2.say[0], /↩ 🚪 회의 막힘 풀기: 풀어서 산 회의 거래 20건/);
  assert.equal(UB.ubLive({ meetUnblock: 'auto' }, now + DAY), false); assert.equal(UB.ubLive({ meetUnblock: 'on' }, now + DAY), true);
  const s3 = UB.ubTick({ meetUnblock: 'auto' }, all, now + 3 * DAY + 1); assert.match(s3.say[0], /3일 쉼 끝 → 다시 켬/);
  assert.equal(UB.ubLive({ meetUnblock: 'auto' }, now + 3 * DAY + 2), true);
  assert.equal(UB.ubTick({ meetUnblock: 'auto' }, all, now + 3 * DAY + 2), null, '새로 셈 = 0건');
  assert.equal(UB.ubState().m.length, 42, '회의 번호 기록은 그대로');
  // 다른 회의보다 낮아도 둘 다 좋고 차이가 작으면 그대로 · 0 아래면 혼자도 되돌림
  assert.equal(UB.ubWorse({ n: 25, mean: 0.3, base: 0.32, bn: 30, t: -0.2, t0: 3 }), false);
  assert.equal(UB.ubWorse({ n: 25, mean: -0.3, base: null, bn: 0, t: -2, t0: -2 }), true);
  assert.equal(UB.ubWorse({ n: 19, mean: -1, base: 0, bn: 5, t: -5, t0: -5 }), false);
  // 📋 줄 · 서버 → 폰
  const sl = UB.ubSlim({ meetUnblock: 'auto' }, all, now + 3 * DAY + 2); assert.equal(sl.n, 0); assert.equal(sl.k, 42);
  assert.equal(UB.ubSlim({ meetUnblock: 'off' }, all), undefined);
  assert.deepEqual(UB.ubIn({ ph: 1, u: 5, n: '3', mean: -0.123, bn: 2, t: -1.5, k: 4, junk: 1 }), { ph: 1, u: 5, n: 3, mean: -0.12, bn: 2, t: -1.5, k: 4 });
  assert.match(UB.ubLine({ meetUnblock: 'auto' }, UB.ubIn(sl)), /^🚪 회의 막힘 풀기: ✓ 켬 \(나빠지면 3일 되돌림\)/);
  assert.match(UB.ubLine({ meetUnblock: 'auto' }, { ph: 1, u: Date.now() + DAY, n: 20 }), /↩ 쉬는 중/);
  assert.match(UB.ubLine({ meetUnblock: 'off' }, {}), /끔/);
  assert.match(UB.ubHtml({ meetUnblock: 'auto' }, {}), /^<p class="note ub">/);
});

test('🚪 B 회의: 위험 회피 장에서 강한 코인만 1.5점으로 토론까지 · 다른 코인 2점 그대로 · 끔 = 예전 관망', async () => {
  S.remove('ubSt'); UB._resetUb();
  const sp = (m, name, sgr) => ({ market: m, name, ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q: 0, sim: null, book: null, ...(sgr ? { sgr } : {}) });
  const llm = (P, regime) => ({ async ask({ who }) { const items = P.map(p => ({ market: p.market, score: 0.6, view: '좋음', evidence: ['근거 1'] })); let j;
    if (who === 'VIBE') j = { regime, summary: '', evidence: [] }; else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items }; else return { text: '모름', json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' }; } });
  const run = async (mode, regime, bl = 'off') => { const P = [sp('KRW-AAA', '에이', STRONG), sp('KRW-BBB', '비비')], o = io();
    const c = { cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, meetUnblock: mode, barLow: bl }, snap: { picks: P, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65 };
    return { r: await A.runResearch(llm(P, regime), c, o), c, o }; };
  const off = await run('off', 'risk_off'); assert.equal(off.r.reason, 'weak'); assert.equal(off.r.need, 2); assert.ok(!off.r.board.some(b => b.ubS));
  const on = await run('auto', 'risk_off'); assert.notEqual(on.r.reason, 'weak', '강한 에이 1.8점 ≥ 1.5 → 토론');
  assert.equal(on.r.need, 2, '회의 기준(res.need)은 그대로'); assert.deepEqual(on.r.board.map(b => [b.market, b.total, b.ubN ?? null]), [['KRW-AAA', 1.8, 1.5], ['KRW-BBB', 1.8, null]]);
  assert.deepEqual(on.c.snap.ubM, { ms: ['KRW-AAA'] }, '이 완화로만 넘은 코인 기록');
  assert.ok(on.o.said.some(([, t]) => /혼자 강한 에이\(1\.8점\)은\(는\) 보통 기준 1\.5점/.test(t)));
  const ro = await run('auto', 'risk_on'); assert.ok(!ro.r.board.some(b => b.ubS), '위험 선호 장은 그대로');
  // 📉 v228.99 합침: 기준 반만 내리기도 켬 → 위험 회피 기준 1.75 · 강한 코인은 보통 장 표 값 1.25 (1.5 보다 낮은 쪽)
  S.remove('ubSt'); UB._resetUb();
  const both = await run('auto', 'risk_off', 'auto'); assert.equal(both.r.needBase, 1.75); assert.equal(both.r.need, 1.75);
  assert.deepEqual(both.r.board.map(b => [b.market, b.ubN ?? null]), [['KRW-AAA', 1.25], ['KRW-BBB', null]]);
  assert.ok(both.o.said.some(([, t]) => /보통 기준 1\.25점/.test(t)));
});

test('🚪 검사 고침: 다음 회의 줄 ub 표시 지움 · 기록 한도 · 강한 코인 1.5 통과는 🎯 길 아님 · 💪 AI 자리 실전이어도 자리 보장 · 위험 회피 기준 블록 try', () => {
  S.remove('ubSt'); UB._resetUb();
  assert.equal(UB.ubRecord({ mno: 31 }, { ubM: { all: 1 }, picks: [{ market: 'KRW-A' }] }), true);
  assert.deepEqual(UB.ubTeam('KRW-A'), { ub: 1 });
  assert.equal(UB.ubRecord({ mno: 32 }, { picks: [{ market: 'KRW-A' }] }), false);
  assert.deepEqual(UB.ubTeam('KRW-A'), {}, '완화 없는 다음 회의 줄엔 ub 안 붙음');
  assert.ok(UB.UB.mCap >= 2000, '20건 모으는 동안 회의 번호가 밀려나지 않게');
  const src = read('app/js/agents.js');
  assert.match(src, /const evIn0 = b => [^\n]*b\.total < needB\(b\)/);
  assert.match(src, /if \(on\) \{ sub = alt; if \(kPreRows && ctx\.ubPre\?\.on\) \{ try \{ sub = ubSeats\(all, alt,/);
  assert.match(src, /if \(ubB\) \{ try \{/);
  S.remove('ubSt'); UB._resetUb();
});
