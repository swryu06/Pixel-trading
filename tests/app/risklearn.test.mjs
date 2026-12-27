// 🛡 v228.99 리스크팀 규칙 공부 (막은 코인 성적 → 증명되면 약하게): 끔 = 예전 그대로 · 이유 하나뿐인 줄만 · 안전 규칙 절대 안 풂 · 증명·심판·되돌림
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/holdbook.js');
const R = await import('../../app/js/rsoft.js');
const RL = await import('../../app/js/risklearn.js');
const CC = await import('../../app/js/codecrew.js');
const RF = await import('../../app/js/labrf.js');
const PB = await import('../../app/js/proofboard.js');
const SH = await import('../../app/js/srvhost.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = (c = cfg()) => { mem.clear(); S.save('settings', c); R.rsMemoReset(); RL.rlMemoReset(); H.hbSlimReset(); H.rlSlimReset(); RF.rfArm(null); };
const initSince = (at = T0 - 7 * DAY) => { S.save(RL.RL.st, Object.fromEntries(RL.RL_RULES.map(c => [c, { since: at }]))); RL.rlMemoReset(); };
const goLive = (code, at = T0 - DAY) => { const st = RL.rlState(); st[code] = { ph: 'live', since: at - 5 * DAY, liveAt: at }; S.save(RL.RL.st, st); RL.rlMemoReset(); };

const pick = (m, o = {}) => ({ market: m, name: m.slice(4), ticker: { price: 1000 }, book: { spreadPct: 0.1, imbalance: 0.1 }, tape: { buyPct: 30 }, sim: { stopPct: 0.8, targetPct: 1.2 }, ...o });
const brow = (m, o = {}) => ({ market: m, name: m.slice(4), price: 1000, total: 1.5, plan: { sp: 0.8, tp: 1.2, rt: 0.2 }, ...o });
const SELL = { sc: false, buy: 30 }; // 체결 매도 쏠림만 걸림
const meet = (dec = 'HOLD', codes = [], rk = SELL, o = {}) => ({
  res: { market: 'KRW-AAA', decision: dec, reason: dec === 'BUY' ? 'ace' : 'risk', need: 1, ace: { decision: dec, risk_codes: codes, ...o }, board: [brow('KRW-AAA', { rk })] },
  snap: { picks: [pick('KRW-AAA')] },
});
// 증명 줄: 코인 10개 · 4일 · 값 v(i)
const qrows = (code, n, v, at0 = T0 - 6 * DAY) => Array.from({ length: n }, (_, i) => ({ m: `KRW-C${i % 10}`, at: at0 + i * (4 * DAY / n), k: 'risk', c: [code], q: code, g: [0, v(i), 1] }));

test('⚙ 끔 = 예전 그대로: 줄에 새 칸 없음 · 상태 안 바뀜 · 실전 상태가 있어도 코드 팀·AI 코드 그대로', () => {
  reset(cfg({ riskLearn: 'off' }));
  goLive('sell_pressure');
  const { res, snap } = meet('HOLD', []);
  const rows = H.hbMeetRows(res, snap, cfg({ riskLearn: 'off' }), [], T0);
  for (const k of ['rh', 'rn', 'q', 'rl']) assert.equal(rows[0][k], undefined, k);
  assert.deepEqual(RL.rlStep(cfg({ riskLearn: 'off' }), qrows('sell_pressure', 40, () => 0.5), null, T0), []);
  const x = CC.riskChecks(pick('KRW-AAA'), false, {}).find(r => r.code === 'sell_pressure');
  assert.equal(x.on, true, '끔: 걸림 그대로');
  assert.deepEqual(CC.riskChecks(pick('KRW-AAA'), false, {}), CC.riskRows(CC.riskInp(pick('KRW-AAA'), false, {}), CC.riskK()), '고리 결과 = 예전 riskRows');
  const j = { risk_codes: ['sell_pressure'] };
  assert.equal(R.rsDrop(j, pick('KRW-AAA'), cfg({ riskLearn: 'off', resistSoft: 'off' })), null);
  assert.deepEqual(j.risk_codes, ['sell_pressure']);
  assert.equal(R.rsNote(pick('KRW-AAA'), cfg({ riskLearn: 'off', resistSoft: 'off' })), '');
  assert.equal(RL.rlSum(cfg({ riskLearn: 'off' }), T0, []).r.every(x2 => x2[6] === 'o'), true);
});

test('🎯 이유 하나뿐인 줄만 그 규칙 몫 (AI 코드 + 코드 걸림 합쳐 하나) · 둘 이상이면 어느 규칙에도 안 셈 · 저항은 rsoft 몫', () => {
  assert.equal(RL.rlQ(['nocode'], ['sell_pressure']), 'sell_pressure', '코드 바닥이 막은 이유 없는 줄');
  assert.equal(RL.rlQ(['sell_pressure'], ['sell_pressure']), 'sell_pressure');
  assert.equal(RL.rlQ(['downtrend'], []), 'downtrend', 'AI 코드 하나');
  assert.equal(RL.rlQ(['sell_pressure'], ['downtrend']), null, '둘');
  assert.equal(RL.rlQ(['sell_pressure', 'below_bar'], []), null, '기준 아래도 이유');
  assert.equal(RL.rlQ(['resistance'], []), null, '저항은 rsoft');
  assert.equal(RL.rlQ(['chasing_top'], []), 'chasing_top', '안전 규칙도 성적은 셈');
  reset();
  let M = meet('HOLD', []); let r = H.hbMeetRows(M.res, M.snap, cfg(), [], T0)[0];
  assert.deepEqual(r.rh, ['sell_pressure']); assert.equal(r.q, 'sell_pressure');
  M = meet('HOLD', ['resistance']); r = H.hbMeetRows(M.res, M.snap, cfg(), [], T0)[0];
  assert.equal(r.q, undefined, '저항 + 매도 쏠림 = 둘');
  M = meet('HOLD', [], { sc: false, buy: 46 }); r = H.hbMeetRows(M.res, M.snap, cfg(), [], T0)[0];
  assert.deepEqual(r.rn, ['sell_pressure'], '아슬'); assert.equal(r.rh, undefined);
  M = meet('HOLD', ['downtrend'], null); r = H.hbMeetRows(M.res, M.snap, cfg(), [], T0)[0];
  assert.equal(r.q, undefined, '코드 리스크 팀 점수판(rk)이 없으면 코드가 무엇으로 막았는지 몰라 어느 규칙에도 안 셈');
  // 성적은 q 줄만 · 산 줄·매수 줄 빼고
  const rows = [...qrows('sell_pressure', 5, () => 1), { m: 'KRW-X', at: T0, k: 'risk', c: ['sell_pressure', 'downtrend'], g: [0, 9, 1] }, { m: 'KRW-Y', at: T0, k: 'risk', q: 'sell_pressure', b: 1, x: 2, g: [0, 9, 1] }];
  assert.equal(RL.rlProof(rows, 'sell_pressure', 0).n, 5);
  assert.equal(RL.rlProof(rows, 'downtrend', 0).n, 0);
  // 보관: q 줄은 그림자처럼 따로 (일반 하루 한도에 안 밀림 · 30일)
  const many = Array.from({ length: 200 }, (_, i) => ({ m: `KRW-G${i}`, at: T0 + i * 1000, k: 'more', c: ['more'] }));
  const kept = H.hbPrune([...many, { m: 'KRW-Q', at: T0 - 20 * DAY, k: 'risk', c: ['downtrend'], q: 'downtrend' }], T0 + DAY);
  assert.ok(kept.some(x => x.m === 'KRW-Q'));
});

test('🚫 안전 규칙은 절대 안 풂 (상태를 꾸며도 · 묶음에 넣어도 · 증명이 좋아도)', () => {
  reset();
  for (const c of ['chasing_top', 'thin_book', 'no_volume', 'btc_drop', 'notice', 'data_conflict']) { assert.equal(RL.rlSoft(c), false, c); assert.ok(RL.RL_HARD.includes(c), c); }
  assert.deepEqual([...RL.RL_SOFT].sort(), ['downtrend', 'sell_pressure']);
  goLive('thin_book'); goLive('chasing_top');
  assert.equal(RL.rlLiveSet(cfg(), T0).size, 0);
  assert.equal(RL.rlPhase('thin_book', T0), 'fixed');
  const x = CC.riskInp(pick('KRW-A', { book: { spreadPct: 0.5, imbalance: 0 } }), false, {}); x.wk = new Set(['thin_book', 'chasing_top', 'sell_pressure']);
  const rr = CC.riskRows(x, CC.riskK());
  assert.equal(rr.find(r => r.code === 'thin_book').on, true, '코드 팀도 두 번 막음');
  assert.equal(rr.find(r => r.code === 'sell_pressure').on, true, '걸림이 둘 이상이면 약한 규칙도 안 풂 (증명은 그 규칙 하나뿐인 줄)');
  const r1 = CC.riskRows({ ...SELL, wk: new Set(['sell_pressure']) }, CC.riskK());
  assert.equal(r1.find(r => r.code === 'sell_pressure').near, true, '유일한 걸림이면 아슬'); assert.equal(r1.filter(r => r.on).length, 0);
  const r2 = CC.riskRows({ ...SELL, imb: -0.9, rsW: 1, wk: new Set(['sell_pressure']) }, CC.riskK());
  assert.equal(r2.find(r => r.code === 'sell_pressure').on, true, '🧱 저항 완화와 한꺼번에 안 풂');
  const j2 = { risk_codes: ['sell_pressure', 'downtrend'] }; goLive('sell_pressure'); goLive('downtrend');
  assert.equal(RL.rlDrop(j2, pick('KRW-A'), cfg(), T0), null, '약한 규칙 둘을 한꺼번에 빼서 매수로 바꾸지 않음'); assert.deepEqual(j2.risk_codes, ['sell_pressure', 'downtrend']);
  const j3 = { risk_codes: ['sell_pressure', 'resistance'] };
  assert.equal(RL.rlDrop(j3, pick('KRW-A'), cfg(), T0), null, '저항과 한꺼번에 안 뺌');
  reset();
  assert.deepEqual(RL.rlStep(cfg(), qrows('chasing_top', 40, i => 0.5 + (i % 2) * 0.1), null, T0).filter(s => /실전/.test(s)), []);
  assert.equal(RL.rlPhase('chasing_top', T0), 'fixed');
  const j = { risk_codes: ['thin_book', 'notice'] }; goLive('sell_pressure');
  assert.equal(RL.rlDrop(j, pick('KRW-A'), cfg(), T0), null); assert.deepEqual(j.risk_codes, ['thin_book', 'notice']);
  // 손절·예산·동시 보유 코드는 이 파일이 아예 안 봄
  assert.ok(!/entryBlock|protectBlock|maxOpen\s*=|checkExit|budgetOut/.test(read('app/js/risklearn.js')));
});

test('🧪 증명 → 🧮 심판 → 실전 (걸림 → 아슬 · AI 코드 뺌 · 매수 줄 rl) → ↩ 되돌림 3일 → 다시 연습', () => {
  reset(); initSince();
  const c0 = cfg();
  // 증명 모자람: 코인 3개면 안 됨
  const few = qrows('sell_pressure', 40, () => 0.4).map((r, i) => ({ ...r, m: `KRW-C${i % 3}` }));
  assert.equal(RL.rlProof(few, 'sell_pressure', 0).pass, false, '코인 8개↑');
  assert.equal(RL.rlProof(qrows('sell_pressure', 40, () => 0.4), 'sell_pressure', 0, 1).pass, false, '실제 매수 평균보다 낮음');
  assert.equal(RL.rlProof(qrows('sell_pressure', 40, i => (i < 20 ? -0.2 : 1)), 'sell_pressure', 0).pass, false, '앞 절반 −');
  // 🧮 심판 켬: 자기 증명(t > 1.5)은 넘지만 심판 기준(K 10 · t ≥ 2.46)은 못 넘음 → 연습 그대로
  RF.rfArm(() => ({ refGate: 'on' }));
  const weak = qrows('sell_pressure', 30, i => 0.1 + (i % 2 ? 0.27 : -0.27));
  const P = RL.rlProof(weak, 'sell_pressure', 0); assert.ok(P.pass && P.t < 2.46, JSON.stringify(P));
  RL.rlStep(c0, weak, null, T0);
  assert.equal(RL.rlPhase('sell_pressure', T0), 'shadow', '심판 보류');
  // 'shadow' 설정이면 증명돼도 실전 안 함
  const good = qrows('sell_pressure', 40, i => 0.4 + (i % 2) * 0.1);
  RL.rlStep(cfg({ riskLearn: 'shadow' }), good, null, T0 + 20 * MIN);
  assert.equal(RL.rlPhase('sell_pressure', T0 + 20 * MIN), 'shadow');
  const says = RL.rlStep(c0, good, null, T0 + 40 * MIN);
  assert.ok(says.some(s => /'체결 매도 쏠림' 완화 증명/.test(s)), says.join('|'));
  assert.equal(RL.rlPhase('sell_pressure', T0 + 41 * MIN), 'live');
  assert.equal(RL.rlPhase('downtrend', T0 + 41 * MIN), 'shadow', '규칙마다 따로');
  // 실전: 코드 팀 걸림 → 아슬 (민호 큰 위험 반대 없음 · 서진 걸림 수 0)
  RL.rlMemoReset();
  const now = Date.now(); // 고리는 지금 시각으로 설정·상태를 읽음
  const st = RL.rlState(); st.sell_pressure.liveAt = now - DAY; S.save(RL.RL.st, st); RL.rlMemoReset();
  const sp = CC.riskChecks(pick('KRW-A'), false, {}).find(r => r.code === 'sell_pressure');
  assert.equal(sp.on, false); assert.equal(sp.near, true); assert.equal(sp.wk, 1); assert.match(sp.text, /🛡 약함/);
  const team = CC.riskTeamCode(pick('KRW-A'), false, false, {});
  assert.equal(team.CONS.approve, true); assert.deepEqual(team.CONS.onCodes, []);
  // AI 코드: 매도 쏠림만 빼고 다른 위험은 그대로 · 사무실 말
  const j = { risk_codes: ['sell_pressure', 'thin_book'] }, J = R.rsDrop(j, pick('KRW-A'), cfg({ resistSoft: 'off' }), now);
  assert.deepEqual(j.risk_codes, ['thin_book']); assert.deepEqual(j.rlc, ['sell_pressure']);
  assert.match(R.rsSay(J), /🛡 '체결 매도 쏠림' 약함/); assert.equal(R.rsKo(J), "'체결 매도 쏠림' 이유는");
  assert.match(R.rsNote(pick('KRW-A'), cfg({ resistSoft: 'off' }), now), /🛡 '체결 매도 쏠림': 리스크팀 규칙 공부로 약해진 규칙/);
  assert.equal(R.rsKo({ weak: true }), "'바로 위 저항'은", '저항만이면 예전 글 그대로');
  // 매수 줄 rl (코드 걸림 · AI 가 뺀 코드)
  const M = meet('BUY', [], SELL);
  assert.deepEqual(H.hbMeetRows(M.res, M.snap, c0, [], now)[0].rl, ['sell_pressure']);
  const M2 = meet('BUY', [], { sc: false, buy: 60 }, { rlc: ['sell_pressure'] });
  assert.deepEqual(H.hbMeetRows(M2.res, M2.snap, c0, [], now)[0].rl, ['sell_pressure']);
  // 되돌림: 약해진 채 산 거래 20건 평균 − · t < −1 → 3일 쉼 (심판은 안 막음)
  const liveAt = RL.rlState().sell_pressure.liveAt;
  const bad = Array.from({ length: 22 }, (_, i) => ({ m: `KRW-B${i}`, at: liveAt + (i + 1) * MIN, k: 'buy', c: [], b: 1, x: -0.4 + (i % 2) * 0.1, rl: ['sell_pressure'] }));
  const rv = RL.rlStep(c0, bad, null, now);
  assert.ok(rv.some(s => /완화로 산 거래 22건/.test(s)), rv.join('|'));
  assert.equal(RL.rlPhase('sell_pressure', now + MIN), 'rest');
  assert.equal(RL.rlLiveSet(c0, now + MIN).size, 0);
  const back = RL.rlStep(c0, bad, null, now + 3 * DAY + MIN);
  assert.ok(back.some(s => /쉼 끝 → 다시 연습/.test(s)));
  assert.equal(RL.rlState().sell_pressure.since, now + 3 * DAY, '그 뒤 새 줄만 셈');
  assert.equal(RL.rlProof(good, 'sell_pressure', RL.rlState().sell_pressure.since).n, 0);
});

test('🛡 잘 막음: 막은 코인 나쁨 + 아슬로만 경고하고 산 거래도 나쁨 → 기록만 (실전 안 바뀜)', () => {
  reset(); initSince();
  const rows = [...qrows('downtrend', 35, i => -0.5 - (i % 2) * 0.1), ...Array.from({ length: 12 }, (_, i) => ({ m: `KRW-W${i}`, at: T0 - DAY + i * MIN, k: 'buy', c: [], b: 1, x: -0.3, rn: ['downtrend'] }))];
  assert.equal(RL.rlGood(rows, 'downtrend', 0).good, true);
  const says = RL.rlStep(cfg(), rows, null, T0);
  assert.ok(says.some(s => /'하락 추세' 잘 막는 규칙/.test(s)));
  assert.equal(RL.rlPhase('downtrend', T0), 'shadow', '조이지 않음');
  const S1 = RL.rlSum(cfg(), T0, rows);
  assert.equal(S1.r.find(x => x[0] === 'downtrend')[6], 'g');
  assert.match(RL.rlCard(S1), /잘 막음/);
});

test('☁️ 서버 요약 stSlice rl → 폰 rlIn · 1.5KB 안 · 카드·📋·kit · 🧪 연습 중인 길 규칙마다', () => {
  reset(); initSince(Date.now() - 6 * DAY);
  S.save(H.HB.key, { v: 1, rows: [...qrows('sell_pressure', 40, () => 0.3, Date.now() - 5 * DAY), ...qrows('downtrend', 12, () => -0.2, Date.now() - 5 * DAY)] });
  const sl = SH.stSlice({ st: { positions: [], day: {} }, cfg: cfg(), equity: () => 0 }, { trades: [], now: Date.now() });
  assert.ok(sl.rl && JSON.stringify(sl.rl).length < 1500, JSON.stringify(sl.rl).length);
  const v = RL.rlIn(JSON.parse(JSON.stringify(sl.rl)));
  assert.equal(v.r.length, RL.RL_RULES.length);
  assert.equal(v.r.find(x => x[0] === 'sell_pressure')[1], 40);
  assert.equal(v.r.find(x => x[0] === 'chasing_top')[6], 'f', '안전 규칙 = 고정');
  assert.equal(RL.rlIn({ r: [['evil<b>', 1]] }).r.length, 0);
  const card = RL.rlCard(v); assert.match(card, /<th>막은 수<\/th><th>막은 뒤 평균<\/th><th>상태<\/th><th>증명까지<\/th>/); assert.match(card, /체결 매도 쏠림/);
  assert.match(RL.rlLine(v), /🛡 리스크팀 규칙 공부: 실전 0 · 연습 2/);
  assert.equal(RL.rlCard(null, true), '<p class="empty">서버 값 기다리는 중</p>');
  assert.equal(RL.rlKit(v).length, 2);
  for (const id of ['rlSell', 'rlDown']) { const L = PB.pbLanes().find(l => l.id === id); assert.ok(L, id); assert.equal(L.set, 'riskLearn'); }
  const r = PB.pbRow(PB.pbLanes().find(l => l.id === 'rlSell'), PB.pbCtx(cfg(), Date.now(), { trades: [] }));
  assert.ok(r);
  assert.deepEqual(PB.PB_RF.rlSell, ['rl:sell_pressure']);
  assert.match(read('app/js/viewer.js'), /st\.rl = rlIn\(M\.rl\)/);
  assert.match(read('app/js/kit.js'), /add\('risklearn', '🛡 리스크팀 규칙 공부'/);
  const m = read('app/js/main.js'); assert.match(m, /rlHtml\(rlNow\(\)\)/); assert.match(m, /\$\('#rlcard'\)/);
  assert.match(read('app/index.html'), /<div id="rlcard"><\/div>/);
});

test('⚙ riskLearn 네 곳 · 한 번 옮기기 · 💾 rlSt · SW · README · 고정 파일 · agents 글 세 줄', () => {
  assert.equal(S.DEFAULT_SETTINGS.riskLearn, 'auto');
  const f = U.FIELDS.riskLearn; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="riskLearn"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.riskLearn\.value = \['shadow', 'off'\]\.includes\(c\.riskLearn\)/); assert.match(m, /c\.riskLearn = \['shadow', 'off'\]\.includes\(f\.elements\.riskLearn\.value\)/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.rlMigrate(store), true);
  assert.equal(JSON.parse(ls.get('pt.settings')).riskLearn, 'auto'); assert.equal(S.rlMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ riskLearn: 'off' })); S.rlMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).riskLearn, 'off', '직접 고른 값 그대로');
  assert.ok(B.LEVER_KEYS.includes('rlSt'));
  const sw = read('app/sw.js'); assert.match(sw, /'js\/risklearn\.js'/); assert.match(sw, /pt-v228\.102/);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.102'/);
  const Rd = read('app/README.md'); assert.ok(Rd.indexOf('\n## v228.101 🛡 리스크팀 규칙 공부') > 0 && Rd.indexOf('\n## v228.101') > 0); // 🤝 v228.102 합치기: 맨 위 자리 대신 찾기
  assert.ok(!/claude-|budget_tokens/.test(read('app/js/risklearn.js')));
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/risklearn/.test(read(f2)), f2);
  const A = read('app/js/agents.js'); assert.equal((A.match(/\$\{rsKo\(rj\)\} 뺍니다/g) || []).length, 3);
});
