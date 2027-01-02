// 💪 v196 매수 강도 · 🌵 가뭄 자동 완화 · 📐 자동 맞춤 (기대 문턱 · 확신도 문턱 이웃)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/buystr.js');
const U = await import('../../app/js/setups.js');
const CG = await import('../../app/js/confgate.js');
const V6 = await import('../../app/js/v196.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-22T01:00:00+09:00'), MIN = 60e3;
const fresh = (o = {}) => ({ day: B.kstDay(T0), relax: 0, dry: 0, lastT: null, loss: 0, ...o });

test('💪 매수 강도: 신중 = v195/v196 그대로 · 보통(기본) · 공격 · ⚙ maxLossPct 직접 적으면 그 값', () => {
  mem.clear(); B.bsReset();
  const k = lv => B.bsKnobs({ buyStrength: lv }, { now: T0 });
  assert.deepEqual([k('safe').ev, k('safe').loss, k('safe').conf, k('safe').cons], [0.15, 1.5, 60, 5], '신중 = 지금 값');
  assert.deepEqual([k('normal').ev, k('normal').loss, k('normal').conf, k('normal').cons], [0.08, 2, 50, 5]);
  assert.deepEqual([k('aggr').ev, k('aggr').loss, k('aggr').conf, k('aggr').cons], [0.03, 2.5, 45, 4]);
  assert.equal(B.bsLevel({}), 'normal'); assert.equal(B.bsLevel({ buyStrength: 'zzz' }), 'normal'); assert.equal(S.DEFAULT_SETTINGS.buyStrength, 'normal');
  assert.equal(U.SU.margin, 0.15, '신중 값은 SU 에 그대로'); assert.equal(B.BS.P.safe.ev, U.SU.margin); assert.equal(B.BS.P.safe.loss, U.SU.maxLoss); assert.equal(B.BS.P.safe.conf, CG.CG.thr0); assert.equal(B.BS.P.safe.cons, U.SU.consK);
  // ⚙ maxLossPct: 직접 적은 값이 이김 · 비우면(null · '' · 0) 따라감
  assert.equal(B.bsKnobs({ buyStrength: 'aggr', maxLossPct: 1.2 }, { now: T0 }).loss, 1.2); assert.equal(B.bsKnobs({ buyStrength: 'aggr', maxLossPct: 1.2 }, { now: T0 }).own, true);
  for (const v of [null, '', 0, undefined]) assert.equal(U.capOf({ buyStrength: 'safe', maxLossPct: v }), 1.5, String(v));
  // 📐 바닥 · 토론 바닥은 지금 매수 강도 따라
  assert.equal(U.suWorth({ id: 'pb', ev: 0.08 }, 0.08), true); assert.equal(U.suWorth({ id: 'pb', ev: 0.079 }, 0.08), false);
  B.bsSet({ buyStrength: 'aggr' }); assert.equal(U.evFloor(), 0.03); assert.equal(U.suFloor({ su: { id: null }, cnK: 4 }), true, '공격: 합의 4/6');
  B.bsSet({ buyStrength: 'normal' }); assert.equal(U.evFloor(), 0.08); assert.equal(U.suFloor({ su: { id: null }, cnK: 4 }), false); assert.equal(U.suWorth({ id: 'pb', ev: 0.1 }), true);
  B.bsSet({ buyStrength: 'safe' }); assert.equal(U.suWorth({ id: 'pb', ev: 0.1 }), false); assert.match(U.suFloorNote({ su: { id: 'pb', ev: 0.1 } }), /비용 문턱 \+0\.15%/);
  B.bsSet(null);
  assert.equal(B.bsKnobs({ buyStrength: 'normal' }, { now: T0, relax: false }).ev, 0.08);
  assert.match(B.bsLine(k('normal')), /매수 강도 ⚖ 보통 · 📐 기대 문턱 \+0\.08% · 🛑 손실 한도 2% · 🎚 확신도 문턱 50 · 🤝 자리 없으면 합의 5\/6↑/);
});

test('🌵 가뭄: 오토·시장 열림·안 막힘·후보 있는 회의가 3시간 → 한 단계 · 회의 사이 30분까지만 · 막힌 동안 안 셈 · 공격 밑 없음', () => {
  let st = fresh(), act = null;
  for (let i = 0; i <= 17; i++) ({ st, act } = B.bsDryStep(st, { now: T0 + i * 10 * MIN, ok: true, cand: true, pre: 'safe' }));
  assert.equal(act, null); assert.equal(st.dry, 170);
  ({ st, act } = B.bsDryStep(st, { now: T0 + 180 * MIN, ok: true, cand: true, pre: 'safe' })); assert.equal(act, 'relax'); assert.equal(st.relax, 1); assert.equal(st.dry, 0);
  // 🔧 검사: 회의 사이가 30분 넘게 비면(앱 꺼짐) 그 사이는 안 셈 · 30분까지는 셈
  let s2 = fresh(); ({ st: s2 } = B.bsDryStep(s2, { now: T0, ok: true, cand: true })); ({ st: s2 } = B.bsDryStep(s2, { now: T0 + 300 * MIN, ok: true, cand: true })); assert.equal(s2.dry, 0); assert.equal(s2.lastT, T0 + 300 * MIN);
  ({ st: s2 } = B.bsDryStep(s2, { now: T0 + 330 * MIN, ok: true, cand: true })); assert.equal(s2.dry, 30);
  for (let i = 0; i < 12; i++) ({ st: s2 } = B.bsDryStep(s2, { now: T0 + (331 + i * 60) * MIN, ok: true, cand: true })); assert.equal(s2.dry, 31, '꺼졌다 켜지기를 되풀이해도 안 쌓임');
  // 후보 없음 · 막힘(ok false) 은 안 셈 · 그 뒤 첫 회의도 0부터
  let s3 = fresh(); ({ st: s3 } = B.bsDryStep(s3, { now: T0, ok: true, cand: true }));
  ({ st: s3 } = B.bsDryStep(s3, { now: T0 + 10 * MIN, ok: true, cand: false })); assert.equal(s3.dry, 0); assert.equal(s3.lastT, null);
  ({ st: s3 } = B.bsDryStep(s3, { now: T0 + 20 * MIN, ok: false, cand: true })); ({ st: s3 } = B.bsDryStep(s3, { now: T0 + 30 * MIN, ok: true, cand: true })); assert.equal(s3.dry, 0);
  ({ st: s3 } = B.bsDryStep(s3, { now: T0 + 40 * MIN, ok: true, cand: true })); assert.equal(s3.dry, 10);
  // 단계: 신중 → 보통 → 공격 · 보통 → 공격 · 공격은 그대로
  assert.equal(B.bsDryStep(fresh({ relax: 1, dry: 179, lastT: T0 }), { now: T0 + 1 * MIN, ok: true, cand: true, pre: 'safe' }).st.relax, 2);
  const top = B.bsDryStep(fresh({ relax: 2, dry: 179, lastT: T0 }), { now: T0 + 10 * MIN, ok: true, cand: true, pre: 'safe' }); assert.equal(top.act, null); assert.equal(top.st.relax, 2);
  const ag = B.bsDryStep(fresh({ dry: 179, lastT: T0 }), { now: T0 + 10 * MIN, ok: true, cand: true, pre: 'aggr' }); assert.equal(ag.act, null); assert.equal(ag.st.relax, 0);
  const k = B.bsKnobs({ buyStrength: 'safe' }, { now: T0, st: fresh({ relax: 1 }) }); assert.deepEqual([k.eff, k.ev, k.loss, k.conf, k.cons], ['normal', 0.08, 2, 50, 5]);
  assert.equal(B.bsKnobs({ buyStrength: 'normal' }, { now: T0, st: fresh({ relax: 2 }) }).eff, 'aggr', '보통은 한 단계까지만');
});

test('🌵 되돌림: 산 뒤 한 단계 · 연속 손실 2번 한 단계 · 이기면 다시 셈 · KST 날짜가 바뀌면 한 단계', () => {
  let r = B.bsBuyStep(fresh({ relax: 2, dry: 50 }), T0, 'safe'); assert.equal(r.act, 'restore'); assert.equal(r.st.relax, 1); assert.equal(r.st.dry, 0);
  r = B.bsBuyStep(fresh({ relax: 0, dry: 50 }), T0); assert.equal(r.act, null); assert.equal(r.st.dry, 0, '안 낮췄어도 가뭄 시계는 처음부터');
  let c = B.bsCloseStep(fresh({ relax: 1 }), -0.3, T0); assert.equal(c.act, null); assert.equal(c.st.loss, 1);
  c = B.bsCloseStep(c.st, 0.2, T0); assert.equal(c.st.loss, 0, '이기면 다시 셈');
  c = B.bsCloseStep(B.bsCloseStep(c.st, -0.1, T0).st, -0.5, T0); assert.equal(c.act, 'lose'); assert.equal(c.st.relax, 0);
  assert.equal(B.bsCloseStep(fresh({ loss: 1 }), -1, T0).act, null, '안 낮춘 때는 되돌릴 것 없음');
  // 🔧 검사: 날짜가 바뀌면 한 단계 (지시대로) · 이틀이면 두 단계 · 가뭄 시간·손실 수는 새로
  const next = T0 + 24 * 3600e3, d = B.bsDryStep(fresh({ relax: 2, dry: 100, loss: 1 }), { now: next, ok: false, pre: 'safe' });
  assert.equal(d.act, 'day'); assert.equal(d.st.relax, 1); assert.equal(d.st.day, B.kstDay(next)); assert.equal(d.st.dry, 0); assert.equal(d.st.loss, 0);
  assert.equal(B.bsRoll(fresh({ relax: 2 }), T0 + 48 * 3600e3).relax, 0);
  mem.clear(); S.save('buyStr', fresh({ relax: 2 })); B.bsReset();
  assert.equal(B.bsKnobs({ buyStrength: 'safe' }, { now: T0 }).eff, 'aggr'); assert.equal(B.bsKnobs({ buyStrength: 'safe' }, { now: next }).eff, 'normal');
  assert.equal(B.bsKnobs({ buyStrength: 'safe' }, { now: T0 + 48 * 3600e3 }).eff, 'safe');
  // 🔧 검사: 완화 전 손실은 안 셈 (완화할 때 0) · 완화 안 된 동안 손실도 안 쌓임
  const rl = B.bsDryStep(fresh({ dry: 179, lastT: T0, loss: 1 }), { now: T0 + 5 * MIN, ok: true, cand: true, pre: 'safe' }); assert.equal(rl.act, 'relax'); assert.equal(rl.st.loss, 0);
  assert.equal(B.bsCloseStep(rl.st, -0.4, T0 + 6 * MIN, 'safe').act, null, '완화 뒤 손실 1번으로는 안 되돌림');
  assert.equal(B.bsCloseStep(fresh(), -0.4, T0).st.loss, 0);
  // 🔧 검사: 하루 중 강도를 바꿔 저장된 완화가 지금 강도의 최대보다 크면 그만큼으로 (산 뒤 알림과 실제가 같게)
  const bb = B.bsBuyStep(fresh({ relax: 2 }), T0, 'normal'); assert.equal(bb.act, 'restore'); assert.equal(bb.st.relax, 0);
  assert.equal(B.bsBuyStep(fresh({ relax: 2 }), T0, 'aggr').act, null, '공격은 낮출 칸이 없어 되돌릴 것도 없음');
  assert.equal(B.bsDryStep(fresh({ relax: 2 }), { now: T0, pre: 'normal' }).st.relax, 1);
});

test('🌵 절대 안 낮춤: 큰 악재 · 손실 한도 2.5 위 · 하루 손실 브레이크 · 진짜 하락 · 손절 · 직접 정한 손실 한도', () => {
  for (const pre of B.BS_LEVELS) for (let rx = 0; rx <= 2; rx++) {
    const k = B.bsKnobs({ buyStrength: pre }, { now: T0, st: fresh({ relax: rx }), ts: { dry: { ev: 0.03, n: 50 } }, cs: { thr: 45, n: 50, mode: 'dry' } });
    assert.ok(k.loss <= 2.5 && k.ev >= 0.03 && k.conf >= 45 && k.cons >= 4, JSON.stringify(k));
    assert.deepEqual(Object.keys(k).sort(), ['conf', 'cons', 'cfT', 'dry', 'eff', 'ev', 'evT', 'loss', 'own', 'pre', 'relax'].sort(), '바꾸는 숫자는 4개뿐');
  }
  assert.equal(B.bsKnobs({ buyStrength: 'safe', maxLossPct: 1 }, { now: T0, st: fresh({ relax: 2 }) }).loss, 1, '직접 정한 한도는 가뭄이 안 건드림');
  assert.equal(B.bsKnobs({ buyStrength: 'safe', maxLossPct: 4 }, { now: T0, st: fresh({ relax: 2 }) }).loss, 4, '대표님이 직접 적은 값만 2.5 위');
  // 큰 악재 거부권 · 🧨 진짜 하락 · 하루 손실 브레이크 · 손절은 매수 강도와 상관없음
  const nova = { items: [{ market: 'KRW-ABC', score: -2, view: '해킹으로 입출금 중단' }] };
  const v0 = U.hardVeto('KRW-ABC', nova); mem.clear(); S.save('buyStr', fresh({ relax: 2 })); B.bsSet({ buyStrength: 'aggr' });
  assert.ok(v0); assert.equal(U.hardVeto('KRW-ABC', nova), v0);
  U.RD.set('KRW-X', Date.now() + 60e3); assert.ok(U.rdBlocked('KRW-X')); U.RD.clear(); B.bsSet(null);
  const src = read('app/js/buystr.js').replace(/^\s*\/\/.*$/gm, '');
  for (const w of ['hardVeto', 'rdBlocked', 'brakeLevel', 'dailyLossPct', 'stopMax', 'stopHit', 'fdHard', 'SCALP']) assert.ok(!src.includes(w), w);
  const eng = read('app/js/engine.js');
  assert.match(eng, /if \(\['constrained', 'stopped'\]\.includes\(this\.brakeLevel\)\) return `서킷 브레이커/);
  assert.match(eng, /try \{ this\.bsTick\?\.\(null, ph\); \} catch/, '막힌 회의는 가뭄으로 안 셈');
  // 🔧 검사: 보호 장치·업비트 공지 뒤 남은 후보 · 💸 현금 모자라면 안 셈 · 회의 끝(finally)에 한 번
  assert.match(eng, /snap\.picks = snap\.picks\.filter\(p => !\(ub\[p\.market\] > Date\.now\(\)\)\);[^\n]*\n {6}bsSnap = snap; bsC = snap\.picks\.length > 0;/);
  assert.match(eng, /snap\.picks = snap\.picks\.filter\(p => !cs\.cut\.includes\(p\)\);\n {8}bsC = false;/);
  assert.match(eng, /\} finally \{\n {6}if \(bsSnap\) \{ try \{ this\.bsTick\?\.\(bsSnap, ph, Date\.now\(\), bsC\); \} catch/);
  assert.ok(!/this\.bsTick\?\.\(snap, ph\)/.test(eng));
  // 🔧 검사: 모든 매수 길이 가뭄을 끝냄 (보통 · 🚩 선발대 · 선발대 채우기·➕ 추가 · ✂ 나머지 · ⚡ 빠른 돌파)
  assert.equal((eng.match(/try \{ this\.bsBuy\?\.\(\); \} catch/g) || []).length, 4);
  assert.match(eng, /this\.scoutId = id; this\.prices\[pick\.market\] = px; this\.save\(\);\n {6}try \{ this\.bsBuy/);
  assert.match(eng, /this\.prices\[p\.market\] = now; this\.save\(\);\n {8}try \{ this\.bsBuy/);
  assert.match(read('app/js/engine-fast.js'), /this\.prices\[c\.m\] = f\.avg; this\.save\(\);\n {6}try \{ this\.bsBuy\?\.\(\); \} catch/);
  assert.match(eng, /if \(!f\.gone && this\.cfg\.mode !== 'hand'\) \{ try \{ this\.bsClose\?\.\(trade\.pct\); \} catch/);
  assert.match(eng, /else \{ const g = this\.goneTrade\(trade, f\); this\.addCum\(g\); J\.logTrade\(g\); \}[^\n]*\n {6}if \(!f\.gone && this\.cfg\.mode !== 'hand'\) \{ try \{ this\.bsClose/, 'else 짝을 안 깸');
});

test('🛑 손절 규칙은 매수 강도·🌵 가뭄 완화와 상관없이 고정 (🔧 v196 검사): 비상 손절선 · 구조 손절 고르기 · 시험', async () => {
  mem.clear(); B.bsReset();
  const RK = await import('../../app/js/risk.js');
  for (const pre of B.BS_LEVELS) for (let rx = 0; rx <= 2; rx++) {
    S.save('buyStr', fresh({ relax: rx, day: B.kstDay(Date.now()) })); B.bsReset();
    assert.equal(U.stopCapOf({ buyStrength: pre }), 1.5, `${pre} ${rx}`);
    assert.ok(Math.abs(RK.fdHard(100, 98.8, U.stopCapOf({ buyStrength: pre })) - 98.5) < 1e-9, '손절 1.2% → 비상선 −1.5% (−1.8% 아님)');
    assert.ok(Math.abs(RK.splitHard({ entry: 100, fd: { hard: 97 } }, U.stopCapOf({ buyStrength: pre })) - 98.5) < 1e-9);
  }
  assert.equal(U.capOf({ buyStrength: 'aggr' }), 2.5, '사도 되나는 매수 강도');
  assert.equal(U.stopCapOf({ buyStrength: 'aggr', maxLossPct: 1.2 }), 1.2, '직접 적은 한도는 예전처럼 손절에도');
  assert.equal(U.stopCapOf({ buyStrength: 'safe', maxLossPct: 3 }), 3);
  mem.clear(); B.bsReset();
  // 구조 손절: 무효선 −1.8% · 슈퍼트렌드 −1.0% → 공격(사도 되나 2.5)이어도 예전처럼 슈퍼트렌드 선
  const hit = { stop: 98.2, stopAlt: 99 };
  assert.deepEqual(U.structStop(100, hit, 1.5, 2.5).src, 'st'); assert.deepEqual(U.structStop(100, hit, 1.5, 1.5).src, 'st');
  const p0 = U.planOf(100, hit, null, 0.4, 0.18, 1.5, 1.5), p1 = U.planOf(100, hit, null, 0.4, 0.18, 1.5, 2.5);
  assert.equal(p1.stopPct, p0.stopPct); assert.equal(p1.stopUse, p0.stopUse); assert.equal(p1.rawPct, p0.rawPct);
  // 둘 다 1.5 밖: 신중이면 안 삼 · 공격이면 무효선으로 삼 (손절 폭은 1.2% 상한 그대로)
  const far = { stop: 98.2, stopAlt: 98 };
  assert.equal(U.structStop(100, far, 1.5, 1.5).far, true); const q = U.planOf(100, far, null, 0.4, 0.18, 1.5, 2.5, false); assert.ok(!q.far); assert.equal(q.stopPct, 1.2); assert.equal(U.planOf(100, far, null, 0.4, 0.18, 1.5, 1.6, false).far, true);
  assert.equal(U.planOf(100, far, null, 0.4, 0.18, 1.5, 2.5).far, true, '🔧 v199 1.2% 상한보다 먼 무효선은 잘라서 사지 않고 안 삼');
  // 연결: 비상선·나눠 사기·자리 판단·1년 시험·화면 시험은 고정 한도 · 1년 시험 기록에 그때 손실 한도
  const su = read('app/js/setups.js');
  assert.match(su, /hard: fdHard\(entry, stop, stopCapOf\(this\.cfg\)\) \}/);
  assert.match(su, /cap = stopCapOf\(this\.cfg\), buyCap = capOf\(this\.cfg, false\)[^\n]*rec = \{ at: now, rt: r3\(rt\), v: SU\.ver, cap: buyCap \}/);
  assert.match(su, /\{ pause, cap, buyCap, cc: ccOn/);
  assert.match(read('app/js/sucardx.js'), /\{ cap: stopCapOf\(cfg\), buyCap: capOf\(cfg, false\)/);
  assert.match(read('app/js/engine.js'), /splitHard\(pos, stopCapOf\(this\.cfg\)\)/);
  assert.ok(!/fdHard\([^)]*capOf\(this\.cfg\)\)/.test(su) && !/splitHard\(pos, capOf/.test(read('app/js/engine.js')));
});

test('🌵 엔진: 3시간 매수 없으면 콘솔·사무실 한 줄 · 직접 주문·시간대 쉼·장 닫힘은 안 셈 · 산 뒤 되돌림', () => {
  mem.clear(); B.bsReset();
  const said = [], mk = (o = {}) => ({ cfg: { style: 'scalp', mode: 'dry', buyStrength: 'safe', ...o }, autoOn: false, scalpAuto: true, ui: { say: (a, t) => said.push([a, t]) }, ...B.methods });
  const ph = { phase: 'trade' }, snap = { picks: [{ market: 'KRW-A' }] };
  const hand = mk({ mode: 'hand' }); for (let i = 0; i <= 30; i++) hand.bsTick(snap, ph, T0 + i * 10 * MIN); assert.equal(said.length, 0, '직접 주문');
  mem.clear(); const hp = { ...mk(), hourPaused: () => '나쁜 시간대' }; for (let i = 0; i <= 30; i++) hp.bsTick(snap, ph, T0 + i * 10 * MIN); assert.equal(said.length, 0, '시간대 쉼');
  mem.clear(); const cl = mk(); for (let i = 0; i <= 30; i++) cl.bsTick(snap, { phase: 'closed' }, T0 + i * 10 * MIN); assert.equal(said.length, 0, '장 닫힘');
  mem.clear(); const e = mk(); let act = null;
  for (let i = 0; i <= 18; i++) act = e.bsTick(snap, ph, T0 + i * 10 * MIN);
  assert.equal(act, 'relax'); assert.equal(said.at(-1)[0], 'ACE'); assert.match(said.at(-1)[1], /^🌵 3시간 매수 없음 → 기준 한 단계 낮춤 \(🛡 신중 → ⚖ 보통: 📐 기대 \+0\.08% · 🎚 확신도 50 · 🛑 손실 한도 2%/);
  assert.equal(B.bsKnobs(e.cfg, { now: T0 + 181 * MIN }).eff, 'normal');
  assert.equal(e.bsBuy(T0 + 190 * MIN), 'restore'); assert.match(said.at(-1)[1], /🌵 샀으니 기준 한 단계 되돌림 \(🛡 신중/);
  assert.equal(B.bsKnobs(e.cfg, { now: T0 + 191 * MIN }).eff, 'safe');
  // v196Pre 확신도 문턱도 따라감
  mem.clear(); S.save('buyStr', fresh({ relax: 1, day: B.kstDay(Date.now()) })); B.bsReset();
  const p = { cfg: { style: 'scalp', chartScalp: 'off', mode: 'dry', buyStrength: 'safe' }, scalpAuto: true, autoOn: false, ui: { say() {} }, ghostOf: () => null, ...V6.methods };
  const r = { market: 'KRW-A', name: '에이', pick: { market: 'KRW-A' }, plan: {}, board: [{ market: 'KRW-A', cnK: 3, mtf: 0 }], ip: { P: 1, C: 1 }, ace: { confidence: 72 } };
  p.v196Pre(r, 100, null); assert.equal(r.cfd.thr, 50, '🛡 신중 60 → 🌵 한 단계 50');
  p.cfg.buyStrength = 'aggr'; mem.clear(); B.bsReset(); p.v196Pre(r, 100, null); assert.equal(r.cfd.thr, 45);
});

test('📐 자동 맞춤 (기대 문턱): 40줄↑ · 20줄마다 · 날짜 5일↑ · 날짜 평균 · 표준오차 1배 넘게 나을 때만 · 모드 따로 · 매수 강도 한 칸 이웃만', () => {
  mem.clear(); B.bsReset();
  assert.deepEqual(B.evNb('safe'), [0.12, 0.15, 0.2]); assert.deepEqual(B.evNb('normal'), [0.05, 0.08, 0.12]); assert.deepEqual(B.evNb('aggr'), [0.03, 0.05]);
  assert.deepEqual(B.confNb('safe'), [55, 65]); assert.deepEqual(B.confNb('normal'), [45, 55]); assert.deepEqual(B.confNb('aggr'), [45, 50]);
  const day = d => Date.parse(`2026-12-${String(d).padStart(2, '0')}T03:00:00Z`);
  const evs = [0.02, 0.04, 0.06, 0.09, 0.13, 0.18, 0.25];
  // 낮은 기대 자리도 돈이 됨 → 낮은 문턱이 나음
  const rows = []; for (let d = 1; d <= 8; d++) for (const ev of evs) rows.push({ at: day(d) + ev * 1e3, ev, pct: 0.3 + (d % 2 ? 0.01 : -0.01) - ev });
  const t = B.evTune(rows, 0.08, B.evNb('normal')); assert.equal(t.ev, 0.05, JSON.stringify(t.table)); assert.ok(!(0.03 in t.table), '이웃 밖은 안 봄');
  assert.equal(B.evTune(rows, 0.15, B.evNb('safe')).ev, 0.12, '신중은 0.12 밑으로 안 감');
  // 흔들림이 크면 그대로 · 날짜 4일이면 그대로
  const noisy = rows.map(r => ({ ...r, pct: -r.ev / 100 + (Math.floor((r.at - day(1)) / 864e5) % 2 ? 1 : -1) }));
  assert.equal(B.evTune(noisy, 0.08, B.evNb('normal')).ev, 0.08);
  assert.equal(B.evTune(rows.filter(r => r.at < day(5)), 0.08, B.evNb('normal')).ev, 0.08, '5일 미만');
  // 줄 만들기: 점수판 TEAM (suEv · xr) + 👻 (sue) · 같은 코인 15분 안 👻 는 겹쳐 뺌 · 모드 따로
  const preds = [{ src: 'TEAM', at: day(1), market: 'KRW-A', suEv: 0.1, xr: 0.2, md: 'dry', pg: 1 }, { src: 'TEAM', at: day(1), market: 'KRW-B', suEv: 0.1, xr: null, md: 'dry', pg: 1 }, { src: 'TEAM', at: day(1), market: 'KRW-C', suEv: 0.2, xr: 0.1, md: 'live', pg: 1 }, { src: 'SIM', at: day(1), market: 'KRW-D', suEv: 0.1, xr: 1, md: 'dry', pg: 1 }, { src: 'TEAM', at: day(1), market: 'KRW-H', suEv: 0.3, xr: 2, pg: 1 } /* v195 줄: 모드 모름 */, { src: 'TEAM', at: day(1), market: 'KRW-I', suEv: 0.3, xr: 2, md: 'dry' } /* 🔧 v199 예전 채점(pg 없음) → 안 씀 */];
  const gs = [{ market: 'KRW-A', at: day(1) + 5 * MIN, sue: 0.1, pct: 0.5, md: 'dry', pg: 1 }, { market: 'KRW-E', at: day(1), sue: 0.05, sim: -0.2, md: 'dry', pg: 1 }, { market: 'KRW-F', at: day(1), sue: 0.05, md: 'dry', pg: 1 }, { market: 'KRW-G', at: day(1), sue: 0.05, pct: 1, md: 'live', pg: 1 }, { market: 'KRW-J', at: day(1), sue: 0.05, pct: 1, md: 'dry' } /* 🔧 v199 예전 유령 → 안 씀 */];
  assert.deepEqual(B.evRows(preds, gs, 'dry'), [{ at: day(1), ev: 0.1, pct: 0.2 }, { at: day(1), ev: 0.05, pct: -0.2 }], '🔧 모드 표시 없는 v195 줄은 안 씀');
  assert.equal(B.evRows(preds, gs, null).length, 5, '모드 안 가리면 다');
  assert.equal(B.evRows(preds, gs, 'live').length, 2);
  // evMaybe: 39줄 → 아직 · 40줄 → 셈 · 20줄 더 늘어야 다시 · 직접 주문 안 셈 · 저장 'evTune' 모드별
  const P = rows.map((r, i) => ({ src: 'TEAM', at: r.at, market: 'KRW-' + i, suEv: r.ev, xr: r.pct, md: 'dry', pg: 1 }));
  assert.equal(B.evMaybe(P.slice(0, 39), [], { mode: 'dry', pre: 'normal' }), null);
  const m = B.evMaybe(P.slice(0, 56), [], { mode: 'dry', pre: 'normal', now: day(9) }); assert.deepEqual([m.from, m.to, m.n, m.changed], [0.08, 0.05, 56, true]);
  assert.equal(B.evMaybe(P.slice(0, 56), [], { mode: 'dry', pre: 'normal' }), null, '20줄 더 늘어야');
  assert.equal(B.evMaybe(P, [], { mode: 'hand', pre: 'normal' }), null);
  assert.equal(B.evMaybe(P, [], { mode: 'live', pre: 'normal' }), null, 'live 줄 없음');
  assert.equal(B.evTuned('normal', 'dry'), 0.05); assert.equal(B.evTuned('normal', 'live'), null); assert.equal(B.evTuned('safe', 'dry'), null, '🔧 다른 강도에서 맞춘 값은 안 씀');
  assert.equal(B.evTuned('normal', 'dry', { dry: { ev: 0.2, n: 50, pre: 'normal' } }), 0.12, '이웃 밖 값은 이웃 끝으로');
  const k = B.bsKnobs({ buyStrength: 'normal' }, { now: T0 }); assert.equal(k.ev, 0.05); assert.equal(B.tuneLine(k), '자동 맞춤: 기대 문턱 0.08 → 0.05');
  assert.equal(B.bsKnobs({ buyStrength: 'normal', mode: 'live' }, { now: T0 }).ev, 0.08, '모드 따로');
  // 🌵 가뭄 완화는 맞춘 값에서 매수 강도 차이만큼 (0.03 밑 안 감) · 낮춘 강도 기본값보다 엄하지 않게
  assert.equal(B.bsKnobs({ buyStrength: 'normal' }, { now: T0, st: fresh({ relax: 1 }) }).ev, 0.03);
  assert.equal(B.bsKnobs({ buyStrength: 'normal' }, { now: T0, st: fresh({ relax: 1 }), ts: { dry: { ev: 0.12, n: 60, pre: 'normal' } } }).ev, 0.03, '🔧 보통 0.12 → 공격이면 0.03 (0.07 아님)');
  assert.equal(B.bsKnobs({ buyStrength: 'safe' }, { now: T0, st: fresh({ relax: 1 }), ts: { dry: { ev: 0.12, n: 60, pre: 'safe' } } }).ev, 0.05, '맞춘 값이 더 느슨하면 그 차이만큼');
  // 🔧 검사: 매수 강도를 바꾸면 예전 강도에서 맞춘 값이 안 남음 (⚙·📐 카드 줄도 없음) · 바꾼 강도에서 처음부터 다시 셈
  for (const pre of ['safe', 'aggr']) { const k2 = B.bsKnobs({ buyStrength: pre }, { now: T0 }); assert.equal(k2.ev, B.BS.P[pre].ev, pre); assert.equal(k2.evT, null); assert.equal(B.tuneLine(k2), '', pre); }
  const ms = B.evMaybe(P.slice(0, 56), [], { mode: 'dry', pre: 'safe', now: day(9) }); assert.equal(ms.from, 0.15, '신중 기본값에서 출발'); assert.equal(B.evTuneState().dry.pre, 'safe');
  assert.equal(B.evTuned('normal', 'dry'), null, '이제 보통 값은 없음');
});

test('🎚 확신도 문턱 자동 맞춤도 매수 강도 ±5 안 (45 밑 안 감) · 가뭄 완화는 그 차이만큼', () => {
  mem.clear(); B.bsReset();
  assert.equal(CG.cgThr(), 60); assert.equal(CG.cgThr(undefined, 50, 45, 55), 50, '배운 값 없으면 매수 강도 기본값');
  assert.equal(CG.cgThr({ thr: 70, n: 40 }, 50, 45, 55), 55); assert.equal(CG.cgThr({ thr: 70, n: 0 }, 50, 45, 55), 50, 'n 0 = 안 배움');
  const day = d => Date.parse(`2026-12-${String(d).padStart(2, '0')}T03:00:00Z`);
  const rows = []; for (let d = 1; d <= 10; d++) for (let k = 0; k < 10; k++) { const cf = 40 + k * 5; rows.push({ at: day(d) + k, cf, pct: (cf - 62) / 20 + (d % 2 ? 0.01 : -0.01) }); }
  assert.equal(CG.cgTune(rows, 50, 45, 55).thr, 55, '이웃 끝까지만'); assert.equal(CG.cgTune(rows, 60).thr, 75, '예전 범위는 그대로');
  const tr = rows.map(r => ({ cfv: r.cf, pct: r.pct, opened: new Date(r.at).toISOString(), mode: 'dry' }));
  const m = CG.cgMaybe(tr, [], day(11), 'dry', 50, 45, 55); assert.deepEqual([m.from, m.to], [50, 55]);
  assert.equal(B.confTuned('normal', 'dry'), 55); assert.equal(B.confTuned('normal', 'live'), null, '모드 따로'); assert.equal(B.confTuned('aggr', 'dry'), null, '🔧 보통에서 맞춘 값은 공격에서 안 씀');
  assert.equal(B.confTuned('safe', 'dry'), null); assert.equal(B.bsKnobs({ buyStrength: 'safe' }, { now: T0 }).conf, 60, '🔧 신중을 골랐는데 신중보다 느슨하지 않게');
  assert.equal(B.confTuned('safe', 'dry', { thr: 65, n: 50 }), 65, '예전(v196) 기록 base 없음 = 60 = 신중');
  const k = B.bsKnobs({ buyStrength: 'normal' }, { now: T0 }); assert.equal(k.conf, 55); assert.equal(B.tuneLine(k), '자동 맞춤: 확신도 문턱 50 → 55');
  assert.equal(B.bsKnobs({ buyStrength: 'normal' }, { now: T0, st: fresh({ relax: 1 }) }).conf, 45, '🔧 55 − 5 = 50 이지만 공격 기본 45 보다 엄하지 않게');
  assert.equal(B.bsKnobs({ buyStrength: 'aggr' }, { now: T0 }).conf, 45);
  // 🔧 검사: cgMaybe 는 기준값(base)이 바뀌면 줄 수를 처음부터 (20줄 더 기다리지 않음)
  assert.equal(CG.cgMaybe(tr, [], day(11), 'dry', 50, 45, 55), null, '같은 강도면 20줄 더');
  const m2 = CG.cgMaybe(tr, [], day(11), 'dry', 60, 55, 65); assert.ok(m2); assert.equal(m2.from, 60); assert.equal(CG.cgState().base, 60);
});

test('📦 ⚙ 매수 강도 칸 · 손실 한도 비움 = 따라감 · 📐 카드 한 줄 · SW · README', () => {
  const html = read('app/index.html');
  assert.match(html, /<select name="buyStrength"><option value="safe">🛡 신중[^<]*<\/option><option value="normal">⚖ 보통 \(기본\)[^<]*<\/option><option value="aggr">🔥 공격/);
  assert.match(html, /<input name="maxLossPct" type="number" step="0\.1" min="0" max="5" placeholder="\(매수 강도 따라감\)">/);
  assert.match(read('app/js/settingsui.js'), /buyStrength: \['safe', '💪 매수 강도'/);
  const main = read('app/js/main.js');
  assert.match(main, /c\.buyStrength = BS_LEVELS\.includes\(f\.elements\.buyStrength\.value\)/); assert.match(main, /c\.maxLossPct = String\(f\.elements\.maxLossPct\.value\)\.trim\(\) !== '' && \+f\.elements\.maxLossPct\.value > 0 \? \+f\.elements\.maxLossPct\.value : null/);
  const SUI = read('app/js/settingsui.js'); assert.match(SUI, /case 'maxLossPct': return D\.maxLossPct == null \? '' : String\(D\.maxLossPct\)/);
  assert.match(read('app/sw.js'), /'js\/buystr\.js'/); assert.match(read('app/sw.js'), /const V = 'pt-v228.268'/);
  mem.clear(); B.bsReset();
  const card = U.suCard({ buyStrength: 'safe' }, [], [], { coins: {} });
  assert.match(card, /💪 매수 강도 🛡 신중 · 📐 기대 문턱 \+0\.15%/); assert.match(card, /후보·토론은 비용 뺀 기대 \+0\.15%↑ 자리만/);
  assert.ok(read('app/js/backup.js').includes("'buyStr'"), '오늘 가뭄 상태는 백업 안 함');
  const rd = read('app/README.md'); assert.match(rd, /💪 매수 강도/); assert.match(rd, /🌵 가뭄 자동 완화/); assert.match(rd, /📐 자동 맞춤/);
});
