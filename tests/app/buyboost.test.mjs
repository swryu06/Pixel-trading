// 🚩🎯 v228.x 매수 늘리기 · 유진 승률 (대표님 결정 1·2·3)
//  1 🚩 B안 정찰 바로 실전 ×0.3 (하루 12 · 15분 1번 · 보통 자리 하루 4 · 실전 거래로 증명되면 풀림 · 15건 합 < −1.5% 면 3일 그림자)
//  2 🎯 유진 신호 종류 빨리 실전 (15묶음 · 코인 4 · t>1 · 빨리 연 종류는 최근 15번(8↑) 손해면 3일 그림자)
//  3 🎯 유진 기술 길 목표 ≥ 손절 (손절 좁힘 · 안 되면 '🎯 목표<손절 건너뜀' · 건너뛴 신호 '샀다면')
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const AB = await import('../../app/js/abmeet.js');
const FMm = await import('../../app/js/deskfam.js');
const TG = await import('../../app/js/tktgsl.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const now0 = Date.parse('2026-12-28T03:00:00Z');
const bk = (o = {}) => ({ market: 'KRW-AAA', cnK: 5, cnV: 7, cnS: 0.3, cn: 0.1, so: 'n', total: 3, ...o });
const pk = (o = {}) => ({ market: 'KRW-AAA', name: 'AAA', ticker: { price: 1000 }, book: { spreadPct: 0.1, imbalance: 0.3 }, sf: { value5mVsAvg: 2, ret5m: 0.3, m5: { aboveEma20: true } }, tape: { buyPct: 60 }, ...o });
const resOf = (o = {}) => ({ market: 'KRW-AAA', name: 'AAA', reason: 'ace', decision: 'HOLD', pick: pk(), plan: { stop_price: 994, target_price: 1012 }, zen: { verdict: 'BUY' }, debate: [], analysts: {},
  guard: { team: { hk: { verdict: 'approve' }, AGGR: { approve: true }, NEUT: { approve: true }, CONS: { approve: true } } }, ace: { verdict: 'reject', decision: 'HOLD', confidence: 55, risk_codes: [] }, ...o });
const coin = (m, o = {}) => ({ ...resOf({ market: m, name: m.slice(4), pick: pk({ market: m, name: m.slice(4) }), ...o }), board: [bk({ market: m, ...(o.b || {}) })] });
const clr = () => { for (const k of ['pt.abMeetSt', 'pt.abMeetLog', 'pt.abGateDay']) mem.delete(k); };
const tr = (i, pct, o = {}) => ({ market: 'KRW-X', pct, mode: 'dry', opened: new Date(now0 + 3600e3 + i * 60e3).toISOString(), ai: { wm: 1, wmk: 0.3 }, ...o });

// ── 1 🚩 정찰 실전 ─────────────────────────────────────────────────────
test('🚩 정찰: 기본 scout = 실전 (증명 전 ×0.3) · 상태 · 예전 auto 는 그대로', () => {
  clr();
  assert.equal(AB.abMode({}, 'w'), 'scout'); assert.equal(AB.abMode({ wMeet: 'auto' }, 'w'), 'auto');
  assert.equal(AB.abLive({}, 'w'), true, '정찰은 바로 실전'); assert.equal(AB.abScout({}, 'w'), true); assert.equal(AB.abPhase({}, 'w'), 'scout');
  assert.equal(AB.abLive({ wMeet: 'auto' }, 'w'), false, '예전 자동은 증명 전 그림자');
  assert.equal(AB.abLive({ oppCost: 'scout' }, 'o'), true); assert.equal(AB.abLive({ scalpCrit: 'scout' }, 's'), true, '⏱·⚡ 정찰 = 실전');
  assert.equal(AB.abLive({ wMeet: 'shadow' }, 'w'), false); assert.equal(AB.abPhase({ wMeet: 'off' }, 'w'), 'off');
  S.save('abMeetSt', { p: { w: { sr: now0 + 3600e3 } } });
  assert.equal(AB.abLive({}, 'w', AB.abState(), now0), false, '3일 그림자 중'); assert.equal(AB.abPhase({}, 'w', AB.abState(), now0), 'shadow');
  S.save('abMeetSt', { p: { w: { on: true } } });
  assert.equal(AB.abScout({}, 'w'), false, '증명되면 ×0.3 풀림'); assert.equal(AB.abPhase({}, 'w'), 'live');
  clr();
});
test('🚩 정찰 증명 · ↩ 3일 그림자 · 쉼 끝 다시 정찰', () => {
  clr();
  const cfg = { mode: 'dry' };
  S.save('abMeetSt', { p: { w: { from: now0, sa: now0 } } });
  const good = Array.from({ length: 15 }, (_, i) => tr(i, 0.3 + (i % 3) * 0.1));
  let says = AB.abStep(cfg, { now: now0 + 5 * 3600e3, rows: [], trades: good });
  assert.match(says.join(), /✅ ⚖ 가중 회의 점수: 정찰 실전 15건 평균 \+0\.40% · t .* → 증명 · ×0\.5·×1 풀림/);
  assert.equal(AB.abScout(cfg, 'w'), false); assert.equal(AB.abLive(cfg, 'w'), true);
  clr();
  S.save('abMeetSt', { p: { w: { from: now0, sa: now0 } } });
  const bad = Array.from({ length: 15 }, (_, i) => tr(i, -0.2));
  says = AB.abStep(cfg, { now: now0 + 5 * 3600e3, rows: [], trades: bad });
  assert.match(says.join(), /↩ 🚩 ⚖ 가중 회의 점수 정찰: 최근 15건 합 -3\.00% < -1\.5% → 3일 그림자/);
  const P = AB.abState().p.w; assert.equal(P.sr, now0 + 5 * 3600e3 + 3 * 86400e3);
  assert.equal(AB.abLive(cfg, 'w', AB.abState(), now0 + 6 * 3600e3), false, '쉬는 동안 그림자');
  assert.deepEqual(AB.abStep(cfg, { now: now0 + 2 * 86400e3, rows: [], trades: bad }), [], '쉬는 중엔 말 없음');
  says = AB.abStep(cfg, { now: P.sr + 60e3, rows: [], trades: bad });
  assert.match(says.join(), /3일 그림자 끝 → 다시 정찰 실전/); assert.equal(AB.abState().p.w.sa, P.sr + 60e3, '그 뒤 거래만 셈');
  assert.equal(AB.abLive(cfg, 'w', AB.abState(), P.sr + 2 * 60e3), true);
  // 14건이면 아직 안 되돌림
  clr(); S.save('abMeetSt', { p: { w: { sa: now0 } } });
  assert.deepEqual(AB.abStep(cfg, { now: now0 + 5 * 3600e3, rows: [], trades: bad.slice(1) }), []);
  clr();
});
test('🚩 정찰 구제 매수 (가짜 엔진): ×0.3 · 말 · 15분 1번 · 보통 자리 하루 4번 · HARD 그대로', async () => {
  clr();
  const calls = [], said = [];
  const eng = { cfg: { mode: 'dry', feePct: 0.04, slippagePct: 0.05 }, autoOn: true, st: { positions: [] }, ph: () => ({ phase: 'trade' }), ui: { say: (w, t) => said.push(t) }, propose: async r => { calls.push(r); return 'buy'; } };
  // 보통 자리 후보 (정찰 자격 없음: 사요 2 · 합의 기대 −)
  const ne = { cnK: 2, cn: -0.1, so: 'n' };
  let t = now0;
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-AAA', { b: ne }), '', t), 'buy', '정찰 실전: 그림자 없이 바로 삼');
  assert.equal(calls[0].ai.wmk, 0.3, '증명 전 ×0.3'); assert.equal(calls[0].wm, 1);
  assert.match(said.join('\n'), /🚩 정찰 ×0\.3 AAA: 가중 점수 0\.\d+ \(승우 관망이어도 · 보통 자리라 늘 작게\)/);
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-BBB', { b: ne }), '', t + 10 * 60e3), null, '15분에 1번');
  for (const m of ['KRW-BBB', 'KRW-CCC', 'KRW-DDD']) { t += 16 * 60e3; assert.equal(await AB.abAfterMeet(eng, coin(m, { b: ne }), '', t), 'buy', m); }
  t += 16 * 60e3;
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-EEE', { b: ne }), '', t), null, '보통 자리는 하루 4번');
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-EEE'), '', t), 'buy', '정찰 자격 있는 후보는 그대로 (사요 5)');
  assert.deepEqual(AB.abState().buys.map(b => [b.ne || 0, b.sc || 0, b.q]), [[1, 1, 0.3], [1, 1, 0.3], [1, 1, 0.3], [1, 1, 0.3], [0, 1, 0.3]]);
  t += 16 * 60e3;
  const bad = coin('KRW-NNN', { ace: { verdict: 'reject', decision: 'HOLD', confidence: 55, risk_codes: ['notice'] } });
  assert.equal(await AB.abAfterMeet(eng, bad, '', t), null, '공지 → 늘 막음');
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-FFF', { pick: pk({ market: 'KRW-FFF', book: { spreadPct: 0.6 } }) }), '', t), null, '호가 넓음 → 늘 막음');
  // 하루 12번
  S.save('abMeetSt', { ...AB.abState(), buys: Array.from({ length: 12 }, (_, i) => ({ at: t - (i + 1) * 16 * 60e3 + 1, m: `KRW-Z${i}`, md: 'dry', q: 0.3 })) });
  assert.equal(AB.wmWhyNot(eng, t + 20 * 60e3), '오늘 12번 다 씀');
  // 예전 auto (증명된 실전) 은 20분 · 하루 10번 그대로
  S.save('abMeetSt', { p: { w: { on: true } }, buys: [{ at: t, m: 'KRW-Q', md: 'dry', q: 1 }] });
  assert.equal(AB.wmWhyNot({ ...eng, cfg: { ...eng.cfg, wMeet: 'auto' } }, t + 16 * 60e3), '20분에 1번');
  // 증명되면 ×0.5·×1 (정찰 상한 없음)
  calls.length = 0; S.save('abMeetSt', { p: { w: { on: true, sa: now0 } } });
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-GGG'), '', t + 3600e3), 'buy'); assert.ok(calls[0].ai.wmk >= 0.5, `풀린 뒤 ×${calls[0].ai.wmk}`);
  // 🔧 검토: 보통 자리 후보는 증명 뒤에도 ×0.3 (정찰)
  calls.length = 0; S.save('abMeetSt', { p: { w: { on: true, sa: now0 } } });
  assert.equal(await AB.abAfterMeet(eng, coin('KRW-HHH', { b: ne }), '', t + 2 * 3600e3), 'buy'); assert.equal(calls[0].ai.wmk, 0.3, '보통 자리는 늘 ×0.3');
  clr();
});
test('🚩 🔎 관문 현황: 정찰 실전 (×0.3 · 증명 n/15) · 폰 조각', () => {
  clr();
  S.save('abMeetSt', { p: { w: { sa: now0 } } });
  const T = Array.from({ length: 3 }, (_, i) => tr(i, 0.2));
  const x = AB.abSum({ mode: 'dry' }, now0 + 5 * 3600e3, { days: {}, rows: [], trades: T, st: AB.abState(), fresh: true });
  assert.deepEqual(x.parts.w.slice(0, 1).concat(x.parts.w.slice(4)), [3, 3, 0.6]);
  const y = AB.abIn(JSON.parse(JSON.stringify(x)));
  assert.equal(y.parts.w[0], 3, '폰도 정찰 상태');
  assert.ok(JSON.stringify(y).length <= AB.AB.slimMax);
  assert.match(AB.abCard(y), /⚖ 가중 회의 점수 정찰 실전 \(×0\.3 · 증명 3\/15 · 합 \+0\.60%\)/);
  assert.match(AB.abCard(y), /⚡ 스캘핑 기준 정찰 실전 \(증명 0\/15\)/);
  clr();
});

// ── ⚙ 네 곳 · 옮기기 · 백업 · 📋 ───────────────────────────────────────
test('⚙ 네 곳 · bbV1 옮기기 · 백업 · 💾 LEVER_KEYS · 📋 · SW · README · 고정 파일', async () => {
  for (const [k, d] of [['wMeet', 'scout'], ['oppCost', 'scout'], ['scalpCrit', 'scout'], ['famFast', 'live'], ['tkTgSl', 'live']]) {
    assert.equal(S.DEFAULT_SETTINGS[k], d, k);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="${d}">`), k);
    assert.match(read('app/js/settingsui.js'), new RegExp(`^\\s*${k}: \\['proof', `, 'm'), k);
  }
  assert.equal(S.DEFAULT_SETTINGS.bbV1, 1);
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['famFast', 'tkTgSl'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = /);
  assert.match(m, /for \(const k of \['famFast', 'tkTgSl'\]\) if \(f\.elements\[k\]\) c\[k\] = /);
  assert.match(m, /f\.elements\[k\]\.value\) \? f\.elements\[k\]\.value : 'scout'/);
  const v = S.bbFixS({ wMeet: 'auto', oppCost: 'off', scalpCrit: 'shadow', tkTgSl: 'off' });
  assert.deepEqual([v.wMeet, v.oppCost, v.scalpCrit, v.famFast, v.tkTgSl, v.bbV1], ['scout', 'off', 'shadow', 'live', 'off', 1], "'auto' 만 정찰로 · 직접 고른 값 그대로");
  assert.deepEqual(S.abFixS({ wMeet: 'scout' }).wMeet, 'scout', '예전 옮기기가 정찰을 되돌리지 않음');
  mem.set('pt.settings', JSON.stringify({ wMeet: 'auto', oppCost: 'auto', scalpCrit: 'auto' }));
  assert.equal(S.bbMigrate(), true); assert.equal(S.bbMigrate(), false, '한 번만');
  assert.deepEqual(JSON.parse(mem.get('pt.settings')).wMeet, 'scout'); mem.delete('pt.settings');
  const bj = read('app/js/backup.js');
  assert.match(bj, /if \(!\(o\.abV1 >= 1\)\) abFixS\(o\);.*if \(!\(o\.bbV1 >= 1\)\) bbFixS\(o\);/s, '백업: abFixS 뒤 bbFixS');
  const B = await import('../../app/js/backup.js');
  assert.ok(B.LEVER_KEYS.includes('tkTgSlSt'));
  assert.match(read('app/sw.js'), /'js\/tktgsl\.js'/);
  const PB = await import('../../app/js/proofboard.js');
  for (const id of ['wMeet', 'famFast', 'tkTgSl']) assert.ok(PB.pbLanes().some(l => l.id === id), id);
  assert.equal(PB.pbLanes().find(l => l.id === 'wMeet').state({ cfg: {}, now: Date.now(), trades: () => [] }), 'live', '정찰 = 실전');
  assert.match(read('app/README.md'), /## v228\.\d+ 🚩 정찰 실전 · 🎯 유진 신호 빨리 실전 · 목표≥손절/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/tktgsl|famFast|tkTgSl|bbFixS/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
});

// ── 2 🎯 유진 신호 종류 빨리 실전 ─────────────────────────────────────────
const fRows = (k, n, coins, f = i => 0.2 + (i % 3) * 0.1) => Array.from({ length: n }, (_, i) => ({ m: `KRW-C${i % coins}`, t: now0 + i * 31 * 60e3, net: f(i), k }));
test('🎯 종류 빨리 실전: 15묶음 · 코인 4 · t>1 · 예전 기준 그대로 · 끄면 예전', () => {
  const R = [...fRows('flow', 16, 4), ...fRows('A', 70, 9), ...fRows('E', 16, 3)];
  const p0 = FMm.famProof(R), p1 = FMm.famProof(R, { fast: true });
  assert.equal(p0.flow.ok, false, '⚙ 끔: 예전 60묶음'); assert.equal(p1.flow.ok, true); assert.equal(p1.flow.fast, 1);
  assert.equal(p1.A.ok, true); assert.equal(p1.A.fast, undefined, '예전 기준으로 이미 실전 → 빨리 꼬리표 없음 (예전 그대로)');
  assert.equal(p1.E.ok, false, '코인 3개');
  const neg = FMm.famProof(fRows('tl', 20, 5, i => (i % 2 ? 0.3 : -0.35)), { fast: true }); assert.equal(neg.tl.ok, false, '평균 −');
  const e = FMm.famElig({ cfg: {}, proof: p1, k: 'flow' }); assert.equal(e.ok, true); assert.match(e.why, /🎯 빨리 실전/);
  assert.match(FMm.famElig({ cfg: {}, proof: p1, k: 'E' }).why, /16\/15묶음 · 코인 3\/4/);
  assert.equal(FMm.famElig({ cfg: {}, proof: p1, k: 'flow', ownNo: '이 코인 기록 손해' }).ok, false, '코인 자기 손해 막음 그대로');
  assert.equal(FMm.famElig({ cfg: {}, proof: p1, k: 'flow', banned: '⛔ x' }).ok, false, '⛔ 그대로');
  assert.equal(FMm.famFastOf({}), 'live'); assert.equal(FMm.famFastOf({ famFast: 'off' }), 'off');
});
test('🎯 종류 빨리 실전: 열릴 때 한 줄 · 최근 15번(8↑) 손해면 3일 그림자 · 예전 종류는 예전 되돌리기만', () => {
  const R = [...fRows('flow', 16, 4), ...fRows('A', 70, 9)], proof = FMm.famProof(R, { fast: true }), ds = {};
  let r = FMm.famTick(ds, { mode: 'dry' }, [], Object.keys(proof), now0, proof);
  assert.deepEqual(r.say.length, 1); assert.match(r.say[0], /^🎯 유진 ⚡ 체결 몰림 실전 \(16묶음 · 평균 \+0\.\d+% · t [\d.]+\)$/);
  assert.equal(FMm.famTick(ds, { mode: 'dry' }, [], Object.keys(proof), now0 + 60e3, proof).say.length, 0, '한 번만');
  const T = k => Array.from({ length: 8 }, (_, i) => ({ via: 'desk', market: 'KRW-C1', pct: -0.1, mode: 'dry', at: new Date(now0 + (i + 2) * 60e3).toISOString(), ai: { fm: k } }));
  r = FMm.famTick(ds, { mode: 'dry' }, [...T('flow'), ...T('A')], Object.keys(proof), now0 + 3600e3, proof);
  assert.equal(r.say.length, 1); assert.match(r.say[0], /⚡ 체결 몰림 빨리 실전 최근 8번 합 -0\.8% → 3일 그림자/);
  assert.equal(ds.fam.off.flow.until, now0 + 3600e3 + 3 * 86400e3); assert.equal(ds.fam.off.A, undefined, '예전 종류는 8번으로 안 꺼짐 (예전 20번 · 10번↑ 규칙)');
  assert.match(FMm.famElig({ cfg: {}, proof, k: 'flow', off: ds.fam.off }).why, /쉼/);
  const d2 = {}; FMm.famTick(d2, { mode: 'dry' }, [], Object.keys(proof), now0, proof);
  const T7 = T('flow').slice(1); assert.equal(FMm.famTick(d2, { mode: 'dry' }, T7, Object.keys(proof), now0 + 3600e3, proof).say.length, 0, '7번이면 아직');
  { // 🔧 검토: 증명이 잠깐 빠졌다 다시 열려도 되돌리기 셈이 처음부터 시작하지 않음 (한 줄도 다시 안 냄)
    const d3 = {}; FMm.famTick(d3, { mode: 'dry' }, [], Object.keys(proof), now0, proof);
    const lost = { ...proof, flow: { ...proof.flow, ok: false, fast: undefined } };
    FMm.famTick(d3, { mode: 'dry' }, [], Object.keys(lost), now0 + 1800e3, lost);
    assert.equal(FMm.famTick(d3, { mode: 'dry' }, [], Object.keys(proof), now0 + 3600e3, proof).say.length, 0, '다시 열림 줄 없음');
    FMm.famTick(d3, { mode: 'dry' }, T('flow'), Object.keys(proof), now0 + 7200e3, proof);
    assert.equal(d3.fam.off.flow?.fast, 1, '첫 실전 뒤 손해를 잊지 않음');
  }
  const dk = read('app/js/desk.js');
  assert.match(dk, /famProof\(famRows\(\{[^)]*\}\), \{ fast: famFastOf\(this\.cfg\) === 'live' \}\)/);
  assert.match(dk, /famTick\(ds, this\.cfg \|\| \{\}, tr, Object\.keys\(proof\), now, proof\)/);
  assert.match(dk, /if \(r\.ok && !P\?\.fast && !refLive\(/);
});

// ── 3 🎯 목표 ≥ 손절 ──────────────────────────────────────────────────
test('🎯 목표 ≥ 손절: 하람 사고(+0.49/−0.72) 건너뜀 · 좁힘 · 흔들림 넓힌 손절 · 그대로', () => {
  const a = TG.tgFit({ tg: 0.49, sl: 0.72, mm: 30 }, { rt: 0.18, min: 0.3 });
  assert.equal(a.act, 'skip'); assert.match(a.why, /^🎯 목표<손절 건너뜀 \(목표 \+0\.49% < 손절 −0\.72% · 최소 폭 −0\.5%\)/);
  const b = TG.tgFit({ tg: 0.6, sl: 0.8, mm: 30 }, { rt: 0.18 });
  assert.equal(b.act, 'tight'); assert.equal(b.plan.sl, 0.6); assert.equal(b.plan.sl0, 0.8, '크기는 원래 손절로 셈 (안 키움)'); assert.equal(b.plan.tg, 0.6);
  assert.equal(TG.tgFit({ tg: 0.6, sl: 0.8, sl0: 0.7 }, { rt: 0.18 }).plan.sl0, 0.7, '이미 넓힌 원래 손절은 그대로');
  assert.equal(TG.tgFit({ tg: 0.6, sl: 0.8 }, { rt: 0.35 }).act, 'skip', '왕복 × 2 = 0.7 > 목표');
  assert.equal(TG.tgFit({ tg: 0.6, sl: 0.9, vw: 1 }, { rt: 0.18 }).act, 'skip', '흔들림으로 넓힌 손절은 안 좁힘');
  assert.equal(TG.tgFit({ tg: 0.8, sl: 0.6 }, { rt: 0.18 }).act, '', '목표 ≥ 손절이면 그대로');
  assert.equal(TG.tgFit({ tg: 0.6, sl: 0.6 }, {}).act, '');
  { const c = TG.tgFit({ tg: 0.6127, sl: 0.8 }, { rt: 0.18 }); assert.equal(c.act, 'tight', '목표 소수 길어도 좁힘'); assert.ok(c.plan.sl <= 0.6127 && c.plan.sl >= 0.5, `${c.plan.sl}`); }
  { const c = TG.tgFit({ tg: 0.5004, sl: 0.8 }, { rt: 0.18 }); assert.equal(c.act, 'tight'); assert.equal(c.plan.sl, 0.5, '최소 폭 아래로 안 좁힘'); }
  assert.equal(TG.tgMode({}), 'live'); assert.equal(TG.tgMode({ tkTgSl: 'off' }), 'off');
  const tr2 = read('app/js/techrun.js');
  assert.match(tr2, /if \(tgMode\(eng\.cfg\) === 'live'\) \{/); assert.match(tr2, /return \{ no: 'tgsl', why: tf\.why \};/);
  assert.ok(tr2.indexOf("tgMode(eng.cfg) === 'live'") > tr2.indexOf('if (rr.w)') && tr2.indexOf("tgMode(eng.cfg) === 'live'") < tr2.indexOf('tkTickNo(R.ob[s.m].bid, plan'), '목표 1.5배 뒤 · 호가 칸 검사 앞');
});
test('🎯 목표 ≥ 손절: 셈 · 건너뛴 신호 샀다면 채점 · 카드 한 줄 · 폰 조각', () => {
  mem.delete('pt.tkTgSlSt'); TG.tgReset();
  TG.tgCount(0, now0); TG.tgCount(1, now0); TG.tgCount(1, now0);
  const t0 = Math.floor(now0 / 60e3) + 1, n = 40, Sb = { n, t: [], o: [], h: [], l: [], c: [] };
  for (let i = 0; i < n; i++) { Sb.t.push(t0 + i); const p = 1000 + i * 0.5; Sb.o.push(p); Sb.h.push(p + 1); Sb.l.push(i === 0 ? 999 : p - 1); Sb.c.push(p + 0.5); }
  const R = { B: { 'KRW-AAA': { S: Sb } } };
  assert.equal(TG.tgQueue(R, { m: 'KRW-AAA', a: now0, e: 1000, j0t: t0, plan: { tg: 0.49, sl: 0.72, mm: 30 } }, now0), true);
  assert.equal(TG.tgResolve(R, now0 + 45 * 60e3), 1); assert.equal(R.tgq.length, 0);
  const v = TG.tgView({}, now0 + 3600e3);
  assert.deepEqual([v.t, v.s, v.n, v.f, v.w], [1, 2, 1, 1, 1]); assert.ok(v.m > 0);
  const y = TG.tgIn(JSON.parse(JSON.stringify(v)));
  assert.match(TG.tgLine(y), /^🎯 목표 ≥ 손절: 오늘 손절 좁힘 1 · 건너뜀 2 · 7일 건너뛴 1건 샀다면 평균 \+0\.\d+% \(이김 1\/1\)$/);
  assert.ok(JSON.stringify(y).length < 120);
  assert.equal(TG.tgLine(TG.tgIn({ md: 'off' })), '🎯 목표 ≥ 손절: 끔 (예전대로)');
  TG.tgSave(TG.tgLoad(), true, now0 + 3600e3); TG.tgReset();
  assert.equal(TG.tgLoad().w.length, 1, '저장 · 다시 읽기');
  const tl = read('app/js/techlanes.js');
  assert.match(tl, /\.\.\.\(tgIn\(x\.tg\) \? \{ tg: tgIn\(x\.tg\) \} : \{\}\)/); assert.match(tl, /esc\(tgLine\(v\.tg\)\)/);
  mem.delete('pt.tkTgSlSt'); TG.tgReset();
});
