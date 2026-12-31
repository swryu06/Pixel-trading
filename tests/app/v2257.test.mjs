// 🗣📏 v225.7 토론 가치 재기 + 근거별 성적 반영 (그림자 → 증명 · 매매 안 바꿈)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const DV = await import('../../app/js/debval.js');
const CS = await import('../../app/js/consensus.js');
const U = await import('../../app/js/settingsui.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-11-01T15:30:00Z'); // 한국 00:30
const iso = ms => new Date(ms).toISOString();
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// days 일 · 하루 per 번 회의 · f(i, day, half) → { dc, y, cn, b }
function make(days, per, f) {
  const out = []; let i = 0;
  for (let d = 0; d < days; d++) for (let j = 0; j < per; j++, i++) {
    const t = T0 + d * 86400e3 + j * 3600e3, at = iso(t), m = `KRW-C${j}`, o = f(i, d, days * per);
    out.push({ src: 'TEAM', at, market: m, xr: o.y, cn: o.cn ?? 0.02 });
    if (Number.isFinite(o.b)) out.push({ src: 'TEAM', at, market: 'KRW-OTHER', xr: 0, cn: o.b });
    out.push({ src: 'DEB', at, market: m, dc: o.dc });
  }
  return out;
}
const bull = k => ({ w: 'B', k, ok: 1 }), bear = k => ({ w: 'R', k, ok: 1 });

test('📏 토론 몫 · 토론 없이 / 넣음 계산 (순수)', () => {
  assert.equal(DV.debShare([bull('r15')]), 0.1);
  assert.equal(DV.debShare([bear('r15'), bear('rsi')]), -0.2);
  assert.equal(DV.debShare([bull('a'), bull('b'), bull('c'), bull('d')]), 0.3, '±0.3% 한도');
  assert.equal(DV.debShare([{ w: 'B', k: 'r15', ok: 0 }, { w: 'R', k: 'r15', ok: -1 }]), 0, '❌·⚪ 는 몫 없음');
  assert.equal(DV.debShare([bull('r15')], { 'B|r15': 0 }), 0);
  assert.equal(DV.debShare([{ w: 'B', k: 'r15', a: 'rsi', ok: 1 }], { 'B|r15': 0 }), 0.05, '두 숫자 주장 = 무게 평균');
  assert.deepEqual(DV.dvCalc(-0.05, 0.02, [bull('r15')], { 'B|r15': 1.25 }), { o: -0.05, w: 0.05, m: 0.075, b: 0.02 });
  const board = [{ market: 'A', cn: -0.05 }, { market: 'B', cn: 0.2, pre: 1 }, { market: 'C', cn: 0.01 }, { market: 'D', cn: 0.3, ai0: 1 }];
  assert.deepEqual(DV.dvRec(board, 'A', [bull('r15')]), { o: -0.05, w: 0.05, m: 0.05, b: 0.01, bm: 'C' }, '다른 후보 1등 (미리 본·AI 안 본 줄 뺌)');
  assert.equal(DV.dvRec(board, 'Z', []), null);
  assert.equal(DV.decide(0.05, 0.1), false, '1등 아님'); assert.equal(DV.decide(0.05, null), true); assert.equal(DV.decide(-0.01, null), false);
  // 토론이 '사기'로 바꿈 → 결과 +1 (좋음) · '안 사기'로 바꿈 → 안 샀다면 −1 피함
  const list = make(6, 2, (i, d) => (i % 2 ? { cn: -0.05, dc: [bull('r15')], y: 1 + d * 0.1 } : { cn: 0.05, dc: [bear('r15')], y: -1 - d * 0.05 }));
  const R = DV.dvRows(list); assert.equal(R.length, 12);
  const v = DV.dvValue(R);
  assert.equal(v.n, 12); assert.equal(v.ch, 12); assert.equal(v.toBuy, 6);
  assert.ok(v.mW > v.mO, '바꾼 결정이 나음'); assert.equal(v.days, 6);
  assert.ok(v.t > 0 && v.sure, JSON.stringify(v)); assert.equal(v.verdict, 'help');
  // 토론 없는 회의(✅ 없음)는 안 바뀜
  assert.equal(DV.dvValue(DV.dvRows(make(6, 2, () => ({ cn: 0.05, dc: [], y: 1 })))).ch, 0);
  // 해로움: 토론이 바꾼 결정이 늘 나쁨
  const bad = DV.dvValue(DV.dvRows(make(6, 2, (i, d) => ({ cn: -0.05, dc: [bull('r15')], y: -1 - d * 0.1 }))));
  assert.equal(bad.verdict, 'harm');
  assert.match(DV.dvCard(make(6, 2, (i, d) => ({ cn: -0.05, dc: [bull('r15')], y: -1 - d * 0.1 })), {}, {}), /해로움 확실<\/b> → ⚙ 토론 줄이기 고려/);
  // 4일이면 확실 아님 (증명 전 · 날짜 모자람)
  assert.equal(DV.dvValue(DV.dvRows(make(4, 2, (i, d) => ({ cn: -0.05, dc: [bull('r15')], y: -1 - d * 0.1 })))).verdict, 'wait');
  assert.match(DV.dvCard(make(4, 2, (i, d) => ({ cn: -0.05, dc: [bull('r15')], y: -1 - d * 0.1 })), {}, {}), /증명 전<\/b> \(날짜 4\/5일\)/);
  assert.match(DV.dvCard(make(4, 2, () => ({ cn: 0, dc: [], y: 0 })), {}, {}), /가상 토론 몫/);
  // 저장된 dv 가 있으면 그 값 (o · b)
  const one = [{ src: 'TEAM', at: iso(T0), market: 'A', xr: 1, cn: 0.5 }, { src: 'DEB', at: iso(T0), market: 'A', dc: [], dv: { o: -0.05, w: -0.05, m: -0.05, b: 0.3 } }];
  assert.equal(DV.dvRows(one)[0].cn, -0.05); assert.equal(DV.dvRows(one)[0].b, 0.3);
});

// 반대로 맞는 강혁 근거: 'depth' 를 ✅ 로 든 회의가 나머지보다 나쁨
const antiBull = (i, d) => ({ cn: 0.02, dc: i % 2 ? [bull('depth')] : [], y: (i % 2 ? -0.6 : 0.4) + rnd() * 0.4 });
test('⚖ 근거 무게는 증명 뒤만 (30번 · 반쪽 · 하루 묶음 t) · 동헌은 거꾸로', () => {
  seed = 7;
  const R = DV.dvRows(make(8, 8, antiBull));
  const P = DV.reasonProof(R, 'B', 'depth');
  assert.equal(P.n, 32); assert.equal(P.right, false); assert.ok(P.halves); assert.ok(P.ok); assert.equal(P.x, 0);
  // 30번 못 됨
  seed = 7; assert.equal(DV.reasonProof(DV.dvRows(make(7, 8, antiBull)), 'B', 'depth').ok, false, '28번');
  // 날짜 4일 (32번이어도)
  seed = 7; const P4 = DV.reasonProof(DV.dvRows(make(4, 16, antiBull)), 'B', 'depth'); assert.equal(P4.n, 32); assert.equal(P4.ok, false, '4일은 확실 아님');
  // 앞 반쪽 반대 · 뒤 반쪽 맞음 → 반쪽 다름
  seed = 7; const mix = DV.reasonProof(DV.dvRows(make(10, 8, (i, d) => ({ cn: 0.02, dc: i % 2 ? [bull('depth')] : [], y: (i % 2 ? (d < 5 ? -0.6 : 0.2) : (d < 5 ? 0.4 : 0)) + rnd() * 0.4 }))), 'B', 'depth');
  assert.equal(mix.halves, false); assert.equal(mix.ok, false);
  // 잘 맞는 강혁 근거 → ×1.25
  seed = 7; const pro = DV.reasonProof(DV.dvRows(make(8, 8, (i) => ({ cn: 0.02, dc: i % 2 ? [bull('depth')] : [], y: (i % 2 ? 0.6 : -0.4) + rnd() * 0.4 }))), 'B', 'depth');
  assert.equal(pro.ok, true); assert.equal(pro.x, 1.25);
  // 동헌: ✅ 낸 회의가 나머지보다 나쁨 = 맞음 → ×1.25 · 나음 = 반대로 맞음 → ×0
  seed = 7; const rPro = DV.reasonProof(DV.dvRows(make(8, 8, (i) => ({ cn: 0.02, dc: i % 2 ? [bear('trend')] : [], y: (i % 2 ? -0.6 : 0.4) + rnd() * 0.4 }))), 'R', 'trend');
  assert.equal(rPro.right, true); assert.equal(rPro.x, 1.25);
  seed = 7; const rAnti = DV.reasonProof(DV.dvRows(make(8, 8, (i) => ({ cn: 0.02, dc: i % 2 ? [bear('trend')] : [], y: (i % 2 ? 0.6 : -0.4) + rnd() * 0.4 }))), 'R', 'trend');
  assert.equal(rAnti.right, false); assert.equal(rAnti.x, 0);
  // ×0 이면 그 근거 몫이 빠짐 · 동헌 ×1.25 면 더 −
  assert.equal(DV.debShare([bear('trend')], { 'R|trend': 1.25 }), -0.125);
});

test('⚖ +10 채점 회의마다만 다시 판정 · 상태 저장', () => {
  seed = 7;
  const R = DV.dvRows(make(8, 8, antiBull));
  const a = DV.dvStep({}, R, 'auto', 1000);
  assert.equal(a.s.n, 64); assert.equal(a.s.mult['B|depth'].x, 0); assert.equal(a.changes[0].kind, 'zero');
  assert.match(DV.dvText(a.changes[0]), /반대로 맞음.*×0/);
  // +9 → 다시 판정 안 함 (증명이 풀려도 그대로)
  const R9 = [...R, ...DV.dvRows(make(1, 9, () => ({ cn: 0.02, dc: [bull('depth')], y: 2 }))).map(r => ({ ...r, t: r.t + 30 * 86400e3, day: 'x' }))];
  const b = DV.dvStep(a.s, R9.slice(0, 64 + 9), 'auto', 2000);
  assert.equal(b.s.n, 64); assert.equal(b.changes.length, 0); assert.equal(b.s.mult['B|depth'].x, 0);
  // 같은 증거로 +10 → 다시 판정 · 그대로 (from 안 바뀜)
  seed = 7; const R10 = DV.dvRows(make(10, 8, antiBull)).slice(0, 74);
  const c = DV.dvStep(a.s, R10, 'auto', 3000);
  assert.equal(c.s.n, 74); assert.equal(c.s.mult['B|depth'].from, a.s.mult['B|depth'].from); assert.equal(a.s.mult['B|depth'].from, R.at(-1).t, '켠 시각 = 증명에 쓴 마지막 회의'); assert.equal(c.changes.filter(x => x.key === 'B|depth').length, 0);
  // 저장 · 불러오기 (dvTick)
  mem.clear(); seed = 7;
  const r = DV.dvTick({ debateReasonW: 'auto' }, 5000, { list: make(8, 8, antiBull) });
  assert.equal(r.s.mult['B|depth'].x, 0); assert.equal(DV.dvState().mult['B|depth'].x, 0);
  assert.deepEqual(DV.multsOf(DV.dvState(), 'auto'), { 'B|depth': 0 });
  assert.match(DV.badgeOf('B|depth', DV.dvState(), 'auto'), /⚠️ 반대로 맞음 \(×0 · 켜짐\)/);
  assert.match(DV.badgeOf('B|depth', DV.dvState(), 'shadow'), /×0 · 그림자/);
  assert.equal(DV.badgeOf('B|rsi', DV.dvState(), 'auto'), '— 증명 전');
  assert.match(DV.badgeOf('B|depth', { mult: { 'B|depth': { x: 1.25 } } }, 'auto'), /✅ 잘 맞음 \(×1.25/);
  seed = 7; assert.match(DV.dvCard(make(8, 8, antiBull), { debateReasonW: 'auto' }), /⚠️ 반대로 맞음 \(×0 · 켜짐\)/);
});

test('⚖ 켠 뒤 그 근거가 든 회의 20번에서 ×1 이 나았으면 되돌림', () => {
  const s0 = { v: 1, n: 64, lastT: T0 + 365 * 86400e3, mult: { 'B|depth': { x: 0, from: T0 - 1 } } };
  // 합의 −0.05 · 강혁 depth ✅ → ×1 이면 +0.05 (삼) · ×0 이면 안 삼 · 결과 +1 → ×0 이 손해
  const hurt = DV.dvRows(make(3, 8, () => ({ cn: -0.05, dc: [bull('depth')], y: 1 })));
  assert.equal(DV.dvStep(s0, hurt.slice(0, 19), 'auto', 9).s.mult['B|depth'].x, 0, '19번은 아직');
  const r = DV.dvStep(s0, hurt.slice(0, 20), 'auto', 9);
  assert.equal(r.s.mult['B|depth'], undefined); assert.equal(r.changes[0].kind, 'revert');
  assert.ok(r.s.rv['B|depth'].cut >= hurt[19].t); assert.match(DV.dvText(r.changes[0]), /되돌림/);
  assert.match(DV.badgeOf('B|depth', r.s, 'auto'), /되돌림/);
  // ×0 이 도움 (결과 −1) → 그대로 두고 다시 확인 안 함
  const help = DV.dvRows(make(3, 8, () => ({ cn: -0.05, dc: [bull('depth')], y: -1 })));
  const k = DV.dvStep(s0, help.slice(0, 20), 'auto', 9);
  assert.equal(k.s.mult['B|depth'].x, 0); assert.equal(k.s.mult['B|depth'].ok, 1);
  // 켜기 전 회의는 안 셈
  assert.equal(DV.dvStep({ ...s0, mult: { 'B|depth': { x: 0, from: T0 + 100 * 86400e3 } } }, hurt, 'auto', 9).s.mult['B|depth'].x, 0);
});

test('⚙ 끔 = 합의 그대로 (무게 ×1 · 판정 안 함) · 실제 합의는 설정과 무관', () => {
  seed = 7;
  const R = DV.dvRows(make(8, 8, antiBull)), st = { mult: { 'B|depth': { x: 0, from: 0 } } };
  const off = DV.dvStep(st, R, 'off', 1);
  assert.equal(off.changes.length, 0); assert.deepEqual(off.s.mult, st.mult);
  assert.deepEqual(DV.multsOf(st, 'off'), {});
  assert.deepEqual(DV.dvValue(R, DV.multAtOf(st, 'off')), DV.dvValue(R, null));
  assert.equal(DV.dvShadow(R, DV.multAtOf(st, 'off')).ch, 0);
  assert.equal(DV.dvTick({ debateReasonW: 'off' }, 1, { list: make(8, 8, antiBull) }), null);
  assert.match(DV.dvCard(make(8, 8, antiBull), { debateReasonW: 'off' }, st), /— 꺼짐/);
  // 🤝 실제 합의(csBoard)는 이 설정을 안 봄
  const board = [{ market: 'A', parts: { NOVA: 1, TARO: 2, DIANA: 1, VIBE: 0, LEVI: -1, TAPE: 1 }, knn: 0.1 }];
  const a = CS.csBoard(board, { cfg: { debateReasonW: 'auto' }, use: 7 }), b = CS.csBoard(board, { cfg: { debateReasonW: 'off' }, use: 7 });
  assert.deepEqual([...a.entries()], [...b.entries()]);
  // 그림자: 실제로 쓰는 쪽은 ×1 · 근거 무게를 썼다면 줄은 따로
  const sh = DV.dvCard(make(3, 8, () => ({ cn: -0.05, dc: [bull('depth')], y: 1 })), { debateReasonW: 'shadow' }, { mult: { 'B|depth': { x: 0, from: T0 - 1 } } });
  assert.match(sh, /근거 무게를 썼다면 <small class="muted">켠 뒤 회의만<\/small><\/span><small>바뀐 회의 24번 · 결과 차이 -1\.00%/);
});

test('⚙ 설정 · 화면 · 서비스 워커 · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.debateReasonW, 'auto');
  assert.equal(U.FIELDS.debateReasonW?.[0], 'proof');
  assert.match(read('index.html'), /<select name="debateReasonW"><option value="auto">/);
  const main = read('js/main.js');
  assert.match(main, /f\.elements\.debateReasonW\.value = DVW_MODES\.includes/); assert.match(main, /c\.debateReasonW = DVW_MODES\.includes\(v\)/);
  assert.match(main, /dvCard\(ps, engine\.cfg\)/);
  assert.match(read('sw.js'), /'js\/debval\.js'/);
  const eng = read('js/engine.js');
  assert.match(eng, /this\.dvTick\?\.\(\)/); assert.match(eng, /src: 'DEB', \.\.\.dvOf\(r\)/); assert.match(eng, /src: 'ZEN', \.\.\.dvOf\(r\)/);
  assert.equal(DV.dvwMode({}), 'auto'); assert.equal(DV.dvwMode({ debateReasonW: 'x' }), 'auto');
  assert.match(read('README.md'), /v225\.7/);
});

// ── v225.7 검사 고침 ─────────────────────────────────────────────────────
const CATK = Object.keys((await import('../../app/js/numbers.js')).CAT);
test('🔧 차이 없는 세계: 근거 30개를 매일 다시 봐도 하나라도 증명될 확률 ≤ 5% (여러 근거 기준 · 반쪽 최소)', () => {
  const keys = CATK.slice(0, 15); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sims = 40, days = 45; let any = 0;
  for (let k = 0; k < sims; k++) {
    const rows = []; let st = {}, ev = 0;
    for (let d = 0; d < days; d++) {
      for (let j = 0; j < 12; j++) {
        const t = T0 + d * 86400e3 + j * 5400e3, dc = [];
        for (const w of ['B', 'R']) for (let q = 0; q < 2; q++) dc.push({ w, k: keys[Math.floor(r() * keys.length)], ok: 1 });
        const y = Math.max(-2, Math.min(2.5, (r() + r() + r() - 1.5) * 1.5));
        rows.push({ t, m: 'KRW-' + j, y, w: y, day: new Date(t + 9 * 3600e3).toISOString().slice(0, 10), dc, cn: 0.02, b: null });
      }
      const o = DV.dvStep(st, rows, 'auto', T0 + (d + 1) * 86400e3); st = o.s; ev += o.changes.filter(c => c.kind === 'zero' || c.kind === 'up').length;
    }
    if (ev) any++;
  }
  assert.ok(any / sims <= 0.05, `${any}/${sims}`);
  // 기준: 근거 수가 많을수록 엄격 · 🗣 '확실' 보다 느슨해지지 않음
  assert.ok(DV.proofCrit(10, 30) > DV.proofCrit(10, 1)); assert.ok(DV.proofCrit(10, 1) >= DV.critOf(10)); assert.equal(DV.proofCrit(1, 1), null);
  assert.deepEqual(DV.sideM([]), { B: 1, R: 1 });
});

test('🔧 반쪽마다 ✅ 10번↑ (한쪽 반에 몰리면 증명 아님)', () => {
  seed = 7;
  // ✅ 주장 32번이 거의 다 앞 반쪽에 (뒤 반쪽 4번)
  const R = DV.dvRows(make(8, 8, (i) => { const cite = i < 32 ? i % 1 === 0 && i % 8 < 7 : i % 8 === 0; return { cn: 0.02, dc: cite ? [bull('depth')] : [], y: (cite ? -0.6 : 0.4) + rnd() * 0.4 }; }));
  const P = DV.reasonProof(R, 'B', 'depth');
  assert.ok(P.n >= 30, String(P.n)); assert.equal(P.halves, false); assert.equal(P.ok, false);
});

test('🔧 다시 판정: 새로 채점된 회의 10번 (잘려도 멈추지 않음) · 증명 풀리면 끔 · 틱마다 왔다 갔다 없음', () => {
  seed = 7;
  const R = DV.dvRows(make(8, 8, antiBull)), a = DV.dvStep({}, R, 'auto', 1000);
  assert.equal(a.s.mult['B|depth'].x, 0); assert.equal(a.s.lastT, R.at(-1).t);
  // 같은 기록으로 다시 → 변화 없음 (왔다 갔다 없음)
  const again = DV.dvStep(a.s, R, 'auto', 2000); assert.equal(again.changes.length, 0); assert.deepEqual(again.s, { ...a.s });
  // 오래된 줄이 잘려 줄 수가 줄어도 새로 채점된 10번이면 다시 판정 (예전: 줄 수 ≥ n + 10 이라 멈춤)
  const later = DV.dvRows(make(1, 10, () => ({ cn: 0.02, dc: [bull('depth')], y: 2 }))).map((r, i) => ({ ...r, t: R.at(-1).t + (i + 1) * 3600e3, day: 'z' }));
  const trimmed = [...R.slice(40), ...later];
  assert.ok(trimmed.length < a.s.n + 10);
  const b = DV.dvStep(a.s, trimmed, 'auto', 3000);
  assert.equal(b.s.n, trimmed.length); assert.equal(b.s.mult['B|depth'], undefined, '증명 풀림 → ×1');
  assert.equal(b.changes[0].kind, 'drop'); assert.match(DV.dvText(b.changes[0]), /증명 풀림/);
  // 백업을 불러와 lastT 보다 예전 기록만 있으면 기다림 (새 회의가 와야)
  assert.equal(DV.dvStep(a.s, R.slice(0, 30), 'auto', 4000).changes.length, 0);
});

test('🔧 카드는 회의 때 기록한 dv 를 씀 · 예전 줄엔 켜기 전 무게를 안 씀 (자기 채점 없음)', () => {
  // 회의 때 기록: 토론 없이 −0.05 · ×1 +0.05 · 무게 −0.05 (그때 ×0) → 자동이면 안 바뀜 · 그림자 줄은 바뀜
  const list = [];
  for (let d = 0; d < 6; d++) for (let j = 0; j < 2; j++) {
    const at = iso(T0 + d * 86400e3 + j * 3600e3), m = `KRW-C${j}`;
    list.push({ src: 'TEAM', at, market: m, xr: 1, cn: -0.05 }, { src: 'DEB', at, market: m, dc: [bull('depth')], dv: { o: -0.05, w: 0.05, m: -0.05, b: null } });
  }
  const R = DV.dvRows(list); assert.equal(R[0].dw, 0.05); assert.equal(R[0].dm, -0.05);
  const st = { mult: {} }; // 지금은 무게 없음 · 그래도 그때 기록(dm)이 쓰임
  assert.equal(DV.dvValue(R, DV.multAtOf(st, 'auto')).ch, 0, '자동: 그때 ×0 이라 안 바뀜');
  assert.equal(DV.dvValue(R, null).ch, 12, '그림자·끔: ×1 → 사기로 바뀜');
  assert.equal(DV.dvShadow(R, DV.multAtOf(st, 'auto')).ch, 12);
  // 예전 줄(dv 없음) · 지금 켠 무게는 켠 뒤(from) 회의에만
  const old = DV.dvRows(make(6, 2, () => ({ cn: -0.05, dc: [bull('depth')], y: 1 })));
  const late = { mult: { 'B|depth': { x: 0, from: old.at(-1).t } } }, early = { mult: { 'B|depth': { x: 0, from: T0 - 1 } } };
  assert.equal(DV.dvShadow(old, DV.multAtOf(late, 'auto')).ch, 0, '증명에 쓴(켜기 전) 회의엔 안 씀');
  assert.equal(DV.dvShadow(old, DV.multAtOf(early, 'auto')).ch, 12);
  assert.equal(DV.dvValue(old, DV.multAtOf(late, 'auto')).ch, 12); assert.equal(DV.dvValue(old, DV.multAtOf(early, 'auto')).ch, 0);
  assert.equal(DV.dvShadow(old, DV.multAtOf({ mult: { 'B|depth': { x: 0 } } }, 'auto')).ch, 0, 'from 없으면 안 씀');
});

test('🔧 토론이 1등을 바꾸면 다른 후보 결과로 셈 · 모르면 뺌', () => {
  // 이 코인 +0.05 · 다른 후보 +0.1 (결과 yb) · 강혁 ✅ → +0.15 = 이 코인이 1등
  const mk = (yb, withOther = true) => {
    const out = [];
    for (let d = 0; d < 6; d++) for (let j = 0; j < 2; j++) {
      const at = iso(T0 + d * 86400e3 + j * 3600e3), m = `KRW-C${j}`;
      out.push({ src: 'TEAM', at, market: m, xr: 0.5, cn: 0.05 });
      if (withOther) out.push({ src: 'TEAM', at, market: 'KRW-OTHER', xr: yb, cn: 0.1 });
      out.push({ src: 'DEB', at, market: m, dc: [bull('depth')], dv: { o: 0.05, w: 0.15, m: 0.15, b: 0.1, bm: 'KRW-OTHER' } });
    }
    return out;
  };
  assert.equal(DV.choiceOf(0.05, 0.1), 'b'); assert.equal(DV.choiceOf(0.15, 0.1), 'me'); assert.equal(DV.choiceOf(-0.1, -0.05), null);
  const v = DV.dvValue(DV.dvRows(mk(1.5)));
  assert.equal(v.ch, 12); assert.equal(v.top, 12); assert.equal(v.mW, 0.5); assert.equal(v.mO, 1.5, '안 바꿨다면 다른 후보를 샀음 (0 아님)');
  assert.equal(v.toBuy, 12);
  const u = DV.dvValue(DV.dvRows(mk(0, false)));
  assert.equal(u.ch, 0); assert.equal(u.unk, 12, '다른 후보 결과 모름 → 판정에서 뺌');
  assert.match(DV.dvCard(mk(1.5), {}, {}), /1등 바뀜 12번/);
  // 회의 기록: 다른 후보 코인(bm)도 남김 · 예전 줄은 같은 회의 TEAM 줄에서 찾음
  assert.equal(DV.dvRec([{ market: 'A', cn: 0.05 }, { market: 'B', cn: 0.1 }], 'A', []).bm, 'B');
  const legacy = mk(1.5).map(p => (p.dv ? { ...p, dv: undefined } : p));
  assert.equal(DV.dvRows(legacy)[0].yb, 1.5); assert.equal(DV.dvValue(DV.dvRows(legacy)).mO, 1.5);
});

test('🔧 되돌리기: 결정 바뀐 회의 5번↑ 까지 계속 봄 · ok 저장 · 되돌린 뒤엔 그 뒤 회의로만 다시 증명', () => {
  const s0 = { v: 1, n: 64, lastT: T0 + 365 * 86400e3, mult: { 'B|depth': { x: 0, from: T0 - 1 } } };
  // 합의 +1.0 → ×0·×1 둘 다 삼 (결정 안 바뀜) → 20번이어도 통과 아님 (계속 봄)
  const same = DV.dvRows(make(3, 8, () => ({ cn: 1, dc: [bull('depth')], y: -1 })));
  const k = DV.dvStep(s0, same, 'auto', 9);
  assert.equal(k.s.mult['B|depth'].ok, undefined); assert.equal(k.changes.length, 0);
  // 바뀐 회의 5번 섞이면 판정 (×0 이 도움 → ok)
  const mix = DV.dvRows(make(3, 8, (i) => ({ cn: i % 4 === 0 ? -0.05 : 1, dc: [bull('depth')], y: -1 })));
  const ok = DV.dvStep(s0, mix, 'auto', 9);
  assert.equal(ok.s.mult['B|depth'].ok, 1); assert.ok(ok.s.mult['B|depth'].flips >= 5);
  // ok 는 저장됨 (dvTick: 바뀐 게 있으면 저장)
  mem.clear(); S.save(DV.DV_KEY, s0);
  const mixList = make(3, 8, (i) => ({ cn: i % 4 === 0 ? -0.05 : 1, dc: [bull('depth')], y: -1 }));
  DV.dvTick({ debateReasonW: 'auto' }, 9, { list: mixList });
  assert.equal(DV.dvState().mult['B|depth'].ok, 1);
  // 되돌린 근거는 cut 뒤 회의로만 다시 증명: 증명되는 기록이 다 cut 전이면 다시 안 켬
  seed = 7; const R = DV.dvRows(make(8, 8, antiBull));
  const rv = { v: 1, n: 0, mult: {}, rv: { 'B|depth': { at: 1, cut: R.at(-1).t, m: -0.1, x: 0 } } };
  assert.equal(DV.dvStep(rv, R, 'auto', 10).s.mult['B|depth'], undefined);
  assert.equal(DV.dvStep({ ...rv, rv: {} }, R, 'auto', 10).s.mult['B|depth'].x, 0, '같은 기록 · cut 없으면 켜짐');
  // 판정 전 상태는 틱마다 다시 쓰지 않음
  mem.clear(); DV.dvTick({ debateReasonW: 'auto' }, 1, { list: [] }); const w1 = mem.get('pt.' + DV.DV_KEY) ?? [...mem.entries()].find(([x]) => x.endsWith(DV.DV_KEY))?.[1];
  let wrote = 0; const orig = localStorage.setItem; localStorage.setItem = (a, b) => { wrote++; orig(a, b); };
  DV.dvTick({ debateReasonW: 'auto' }, 2, { list: [] }); localStorage.setItem = orig;
  assert.ok(w1 != null); assert.equal(wrote, 0, '바뀐 것 없으면 안 씀');
});

test('🔧 회의 기록 dv = dvRec (⚙ 끔이면 무게 없이) · 💾 백업에 dvState', async () => {
  mem.clear(); S.save(DV.DV_KEY, { mult: { 'B|depth': { x: 0, from: 0 } } });
  const board = [{ market: 'A', cn: -0.05 }, { market: 'C', cn: 0.01 }], dc = [bull('depth')];
  assert.deepEqual(DV.methods.dvFor.call({ cfg: { debateReasonW: 'auto' } }, board, 'A', dc), DV.dvRec(board, 'A', dc, { 'B|depth': 0 }));
  assert.equal(DV.methods.dvFor.call({ cfg: { debateReasonW: 'auto' } }, board, 'A', dc).m, -0.05);
  assert.equal(DV.methods.dvFor.call({ cfg: { debateReasonW: 'off' } }, board, 'A', dc).m, 0.05);
  const B = await import('../../app/js/backup.js');
  assert.ok(B.LEVER_KEYS.includes('dvState'));
});
