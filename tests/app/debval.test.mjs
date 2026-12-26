// 🔄 v228.46 토론 기여도 채점 (app/js/debcon.js): 토론 전 판단 vs 토론 뒤 결정 · 바뀐 결정만 채점 · 손해면 토론 영향 ×0.5 → ×0.25 · 되돌림
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const D = await import('../../app/js/debcon.js');
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-12-01T03:00:00Z');
const iso = ms => new Date(ms).toISOString();
const claim = (w, ok = 1) => ({ w, k: 'rsi', ok });
// 회의 하나: 이 코인(m) + 다른 후보(KRW-ZZZ) 점수판 · DEB 줄 (도현 빼기)
function meet(t, m, { cn, other = -1, xr, dc = [], bought = false, dv = true }) {
  const at = iso(t);
  return [
    { src: 'TEAM', at, market: m, cn, xr, verdict: 'BUY' },
    { src: 'TEAM', at, market: 'KRW-ZZZ', cn: other, xr: 0, verdict: 'HOLD' },
    { src: 'DEB', at, market: m, dc, ...(bought ? { b: 1 } : {}), ...(dv ? { dv: { o: cn, w: cn, m: cn, b: other } } : {}) },
  ];
}

test('분류: 사게 바꿈(강혁 이김) · 안 사게 바꿈(동헌 이김) · 그대로 · 다른 단계가 바꿈 · 채점 부호', () => {
  const L = [
    ...meet(T0, 'KRW-A', { cn: -0.2, xr: 1.5, dc: [claim('B'), claim('B')], bought: true }), // 안 살 것 → 삼 · 강혁 이김
    ...meet(T0 + 3 * 3600e3, 'KRW-B', { cn: 0.3, xr: 2, dc: [claim('R')], bought: false }), // 살 것 → 안 삼 · 동헌 이김 → −2
    ...meet(T0 + 6 * 3600e3, 'KRW-C', { cn: 0.3, xr: 1, dc: [claim('B')], bought: true }), // 그대로
    ...meet(T0 + 9 * 3600e3, 'KRW-E', { cn: 0.3, xr: -1, dc: [claim('B')], bought: false }), // 안 삼 · 강혁 이김 → 다른 단계
    ...meet(T0 + 12 * 3600e3, 'KRW-F', { cn: 0.5, other: 0.9, xr: -1, dc: [claim('B')], bought: true, dv: false }), // 1등 아님(다른 후보 0.9) → 안 살 것 → 삼 · 점수판 cn 으로
  ];
  const R = D.dcRows(L), by = Object.fromEntries(R.map(r => [r.m, r]));
  assert.equal(R.length, 5);
  assert.deepEqual([by['KRW-A'].cls, by['KRW-A'].win, by['KRW-A'].deb, by['KRW-A'].d, by['KRW-A'].adj], ['buy', 'B', true, 1.5, 0.2]);
  assert.deepEqual([by['KRW-B'].cls, by['KRW-B'].win, by['KRW-B'].deb, by['KRW-B'].d], ['skip', 'R', true, -2]);
  assert.deepEqual([by['KRW-C'].cls, by['KRW-C'].deb, by['KRW-C'].d], ['same', false, null]);
  assert.deepEqual([by['KRW-E'].cls, by['KRW-E'].deb, by['KRW-E'].d], ['skip', false, null]);
  assert.deepEqual([by['KRW-F'].lean, by['KRW-F'].cls, by['KRW-F'].deb, by['KRW-F'].d, by['KRW-F'].lk], [false, 'buy', true, -1, 'cn']);
  const s = D.dcSum(R);
  assert.deepEqual([s.flips, s.deb, s.other, s.g, s.plus, s.minus, s.sum], [4, 3, 1, 3, 1.5, -3, -1.5]);
  assert.deepEqual([s.B.n, s.B.sum, s.R.n, s.R.sum], [2, 0.5, 1, -2]);
  assert.match(D.dcHead({ n: s.deb, p: s.plus, mi: s.minus, s: s.sum }), /^🔄 토론 기여: 바꾼 결정 3건 · 토론 덕분 \+1\.50% \/ 토론 탓 −3\.00% · 합계 −1\.50%$/);
});

test('도현 판정(ZEN 줄)이 이긴 쪽 · 승우 BUY 가 최종 · 합의 없으면 점수 ≥ 기준 · 토론 안 간 DEB 줄 · 60분 안 재회의는 첫 번만', () => {
  const at = iso(T0);
  const L = [
    { src: 'TEAM', at, market: 'KRW-A', verdict: 'HOLD', xr: 1 }, // 합의 없음 · 점수 미달 → 안 살 것
    { src: 'ZEN', at, market: 'KRW-A', verdict: 'BUY' },
    { src: 'ACE', at, market: 'KRW-A', verdict: 'BUY' },
    { src: 'TEAM', at, market: 'KRW-B', verdict: 'BUY', cn: 0.4, xr: 1 },
    { src: 'DEB', at, market: 'KRW-B', ia: 'N' }, // 다인이 토론 전에 막음 (dc 없음) → 뺌
    ...meet(T0 + 30 * 60e3, 'KRW-A', { cn: 0.5, xr: 1, dc: [claim('R')] }), // 같은 코인 30분 뒤 → 뺌
  ];
  const R = D.dcRows(L);
  assert.equal(R.length, 1);
  assert.deepEqual([R[0].lk, R[0].lean, R[0].win, R[0].bought, R[0].cls, R[0].d], ['tot', false, 'B', true, 'buy', 1]);
});

// 채점된 바뀐 결정 n 건 (하루 4건 · d 값 고르게 흩어짐)
function flips(n, t0, sign) {
  const L = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + Math.floor(i / 4) * 864e5 + (i % 4) * 2 * 3600e3, x = sign * (0.5 + (i % 3) * 0.3);
    L.push(...meet(t, `KRW-X${i}`, { cn: -0.1, xr: x, dc: [claim('B')], bought: true })); // 사게 바꿈 → d = xr
  }
  return L;
}

test('자동: 20건 · 5일 · 손해 → ×0.5 → 다음 20건도 손해 → ×0.25 (바닥) → 이득이면 한 칸씩 되돌림 · 5일 전엔 판정 안 함', () => {
  let L = flips(12, T0, -1); // 3일뿐
  let r = D.dcStep({}, D.dcRows(L), 'auto', T0);
  assert.equal(r.s.k, 1); assert.equal(r.s.since, undefined, '쌓기만');
  L = flips(20, T0, -1);
  r = D.dcStep({}, D.dcRows(L), 'auto', T0);
  assert.equal(r.s.k, 0.5); assert.equal(r.changes[0].kind, 'down'); assert.ok(r.s.last.t < -1);
  let s = r.s;
  r = D.dcStep(s, D.dcRows(L), 'auto', T0); assert.equal(r.s.k, 0.5, '같은 20건으로 두 번 안 줄임');
  L = [...L, ...flips(20, T0 + 6 * 864e5, -1)];
  s = D.dcStep(s, D.dcRows(L), 'auto', T0).s; assert.equal(s.k, 0.25);
  L = [...L, ...flips(20, T0 + 12 * 864e5, -1)];
  s = D.dcStep(s, D.dcRows(L), 'auto', T0).s; assert.equal(s.k, 0.25, '바닥 0.25 · 0 없음');
  L = [...L, ...flips(20, T0 + 18 * 864e5, 1)];
  s = D.dcStep(s, D.dcRows(L), 'auto', T0).s; assert.equal(s.k, 0.5, '이득 → 한 칸');
  L = [...L, ...flips(20, T0 + 24 * 864e5, 1)];
  r = D.dcStep(s, D.dcRows(L), 'auto', T0); assert.equal(r.s.k, 1); assert.equal(r.changes[0].kind, 'up');
  assert.match(D.dcText(r.changes[0]), /되돌림/);
  // 끔: 판정 안 함 · 표시만: 판정은 하지만 크기엔 안 씀
  assert.equal(D.dcStep({}, D.dcRows(flips(20, T0, -1)), 'off', T0).s.k, 1);
  const sh = D.dcStep({}, D.dcRows(flips(20, T0, -1)), 'show', T0).s;
  assert.equal(sh.k, 0.5);
  assert.equal(D.dcK({ debW: 'show' }, sh), 1); assert.equal(D.dcK({ debW: 'off' }, sh), 1); assert.equal(D.dcK({}, sh), 0.5, '기본 자동');
});

test('🔧 검사 1: 자동 판정은 강혁 사게 바꾼 결정만 · 동헌 안 사게 바꾼 손해로 강혁 이득 매수를 줄이지 않음', () => {
  const L = [];
  for (let i = 0; i < 24; i++) {
    const t = T0 + Math.floor(i / 4) * 864e5 + (i % 4) * 2 * 3600e3;
    if (i % 2 === 0) L.push(...meet(t, `KRW-B${i}`, { cn: -0.1, xr: 0.6, dc: [claim('B')], bought: true })); // 강혁 사게 바꿈 · +0.6
    else L.push(...meet(t, `KRW-R${i}`, { cn: 0.4, xr: 2.2 + (i % 3) * 0.1, dc: [claim('R')], bought: false })); // 동헌 안 사게 바꿈 · 놓침
  }
  const R = D.dcRows(L), s = D.dcSum(R);
  assert.equal(s.g, 24); assert.ok(s.mean < 0, '합친 평균은 손해'); assert.ok(s.B.sum > 0 && s.R.sum < 0);
  assert.equal(D.gradedBuy(R).length, 12);
  let r = D.dcStep({}, R, 'auto', T0); assert.equal(r.s.k, 1, '강혁 12건뿐 → 판정 안 함');
  const L2 = [...L];
  for (let i = 0; i < 12; i++) L2.push(...meet(T0 + 7 * 864e5 + Math.floor(i / 4) * 864e5 + (i % 4) * 2 * 3600e3, `KRW-C${i}`, { cn: -0.1, xr: 0.5 + (i % 3) * 0.2, dc: [claim('B')], bought: true }));
  r = D.dcStep({}, D.dcRows(L2), 'auto', T0);
  assert.equal(r.s.k, 1, '강혁 쪽 이득이면 동헌 손해가 커도 안 줄임'); assert.equal(r.s.last.n, 24); assert.ok(r.s.last.m > 0);
});

test('🔧 검사 2: 토론 뒤 다인 거부(ia N) · 승우 한도(cap) · 🎲 표본 감사(cf) 로 안 산 줄은 토론 몫 아님 (다른 단계)', () => {
  const at = iso(T0);
  const deb = x => [{ src: 'TEAM', at, market: x.m, cn: 0.4, xr: 2, verdict: 'BUY' }, { src: 'DEB', at, market: x.m, dc: [claim('R')], dv: { o: 0.4, b: -1 }, ...x.f }];
  const L = [...deb({ m: 'KRW-N', f: { ia: 'N' } }), ...deb({ m: 'KRW-C', f: { ia: 'B', cap: 1 } }), ...deb({ m: 'KRW-F', f: { ia: 'N', cf: 1 } }), ...deb({ m: 'KRW-W', f: { ia: 'W', cf: 1 } }), ...deb({ m: 'KRW-K', f: { ia: 'B' } }),
    { src: 'TEAM', at, market: 'KRW-Z', cn: 0.4, xr: 2, verdict: 'BUY' }, { src: 'ZEN', at, market: 'KRW-Z', verdict: 'HOLD', cf: 1, dc: [claim('R')], dv: { o: 0.4, b: -1 } }];
  const R = D.dcRows(L), by = Object.fromEntries(R.map(r => [r.m, r]));
  for (const m of ['KRW-N', 'KRW-C', 'KRW-F', 'KRW-W', 'KRW-Z']) assert.deepEqual([by[m].cls, by[m].deb, by[m].d], ['skip', false, null], m);
  assert.deepEqual([by['KRW-K'].cls, by['KRW-K'].deb, by['KRW-K'].d], ['skip', true, -2], '다인 사기 · 한도 아님 → 토론 몫');
  const s = D.dcSum(R); assert.deepEqual([s.deb, s.other, s.g, s.sum], [1, 5, 1, -2]);
  assert.match(read('app/js/engine.js'), /\.\.\.\(r\.zo\.b \? \{ b: 1 \} : \{\}\), \.\.\.\(r\.cf \? \{ cf: 1 \} : \{\}\)/, 'DEB 줄에 cf');
});

test('회의 때 크기: 토론 전 안 삼 + 강혁 이김 + k < 1 일 때만 × k (바닥 0.25) · 토론 없이도 샀을 후보·동헌 이김·도현 관망은 그대로', () => {
  const st = { k: 0.5 }, board = [{ market: 'KRW-A', cn: -0.2 }, { market: 'KRW-Z', cn: 0.1 }];
  const B2 = [claim('B'), claim('B')];
  assert.equal(D.dcSize({}, board, 'KRW-A', B2, null, st).k, 0.5);
  assert.equal(D.dcSize({ debW: 'show' }, board, 'KRW-A', B2, null, st), null);
  assert.equal(D.dcSize({}, board, 'KRW-A', B2, null, { k: 1 }), null);
  assert.equal(D.dcSize({}, board, 'KRW-A', [claim('R')], null, st), null);
  assert.equal(D.dcSize({}, board, 'KRW-A', B2, 'HOLD', st), null, '도현 판정이 우선');
  assert.equal(D.dcSize({}, [{ market: 'KRW-A', cn: 0.3 }, { market: 'KRW-Z', cn: 0.1 }], 'KRW-A', B2, null, st), null, '토론 없이도 삼');
  assert.equal(D.dcSize({}, [{ market: 'KRW-A', cn: 0.2 }, { market: 'KRW-Z', cn: 0.3 }], 'KRW-A', B2, null, st).k, 0.5, '1등 아님 → 안 살 것');
  assert.equal(D.dcSize({}, [{ market: 'KRW-A' }], 'KRW-A', B2, null, st), null, '합의 모르면 그대로');
  assert.equal(D.dcApply(1, 0.5), 0.5); assert.equal(D.dcApply(0.4, 0.25), 0.25); assert.equal(D.dcApply(0.25, 0.5), 0.25);
});

test('틱 · 저장 · 요약(서버 → 폰) · 카드 · 장치 현황판 한 줄', () => {
  mem.clear();
  const L = flips(20, T0, -1), now = T0 + 6 * 864e5;
  const r = D.dcTick({ debW: 'auto' }, now, { list: L });
  assert.equal(r.s.k, 0.5);
  const st = D.dcState(); assert.equal(st.k, 0.5); assert.equal(st.sum.k, 0.5); assert.equal(st.sum.d30.n, 20); assert.ok(st.sum.d30.mi < 0);
  const line = D.dcLine({}, L, now); assert.match(line, /^🔄 토론 기여: 바꾼 결정 20건 · 토론 덕분 0\.00% \/ 토론 탓 −\d+\.\d\d% · 합계 −\d+\.\d\d% \(30일\) · 토론 영향 ×0\.5$/);
  assert.match(D.dcHtml({}, L, now), /class="note debcon"/);
  const card = D.dcCard(L, {}, now); assert.match(card, /🔄 토론 기여도/); assert.match(card, /강혁/); assert.match(card, /동헌/); assert.match(card, /토론 영향 ×0\.5/);
  assert.match(D.dcCard(L, { debW: 'off' }, now), /꺼짐/);
  // 서버 요약으로 그리기 (폰)
  const sv = { at: now, mode: 'auto', k: 0.5, day: st.sum.day, d30: st.sum.d30 };
  assert.match(D.dcLine({}, [], now, sv), /바꾼 결정 20건 .*\(30일 · 서버\) · 토론 영향 ×0\.5/);
  assert.match(D.dcCard([], {}, now, sv), /서버/);
});

test('☁️ 서버 stSlice dcb · 폰 viewer dcbIn (숫자만)', async () => {
  const H = await import('../../app/js/srvhost.js');
  const V = await import('../../app/js/viewer.js');
  mem.clear();
  D.dcTick({}, T0 + 6 * 864e5, { list: flips(20, T0, -1) });
  let sl = null; try { sl = H.stSlice({ st: {}, cfg: {}, equity: () => 0 }, { now: T0 }); } catch { sl = null; }
  assert.ok(sl && sl.dcb && sl.dcb.d30.n === 20 && sl.dcb.k === 0.5, 'stSlice 에 dcb');
  const x = V.dcbIn({ ...sl.dcb, mode: '<b>', k: 9, d30: { ...sl.dcb.d30, n: 'x', evil: '<script>' } });
  assert.equal(x.mode, 'auto'); assert.equal(x.k, 1); assert.equal(x.d30.n, 0); assert.equal(x.d30.evil, undefined);
  assert.equal(V.dcbIn(null), undefined);
});

test('⚙ 설정 네 곳 · 💾 백업 · SW · 엔진·회의 고리 · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.debW, 'auto');
  assert.deepEqual(D.DCW_MODES, ['auto', 'show', 'off']);
  const [g, label, hint] = U.FIELDS.debW; assert.equal(g, 'proof'); assert.ok(label.length <= 24 && hint.length <= 40);
  const html = read('app/index.html'); assert.match(html, /<select name="debW"><option value="auto">/); assert.match(html, /id="debconcard"/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.debW\.value = DCW_MODES/); assert.match(main, /c\.debW = DCW_MODES\.includes\(v\)/); assert.match(main, /dcHtml\(engine\.cfg/); assert.match(main, /renderDebcon\(\)/);
  assert.ok(B.LEVER_KEYS.includes(D.DC.key));
  assert.match(read('app/sw.js'), /'js\/debcon\.js'/);
  const eng = read('app/js/engine.js'); assert.match(eng, /^import \{ methods as dcMethods \} from '\.\/debcon\.js';$/m); assert.match(eng, /this\.dcTick\?\.\(\)/);
  const ag = read('app/js/agents.js'); assert.match(ag, /dcSize\(ctx\.cfg, board, top\.market, dc,/); assert.match(ag, /a\.size_multiplier = dcApply\(a\.size_multiplier, dk\.k\)/);
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.56 🔄 토론 기여도 채점 (토론이 바꾼 결정만 채점 · 손해면 토론 영향 자동 줄임)') > 0 && rd.split('\n## ').slice(1, 3).some(x => x.startsWith('v228.56 🔄 토론 기여도 채점'))); // 🎯 v228.57 시완 통과 순서가 맨 위
});

test('엔진: dvTick 감싸기 → dcTick 10분마다 · 바뀌면 한 줄', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const P = Engine.prototype; assert.equal(typeof P.dcTick, 'function');
  const logs = [], me = Object.assign(Object.create(P), { cfg: { debW: 'auto' }, log: t => logs.push(t), dvPolled: 0 });
  mem.clear();
  P.dvTick.call(me, Date.now());
  assert.ok(me.dcPolled > 0, 'dcTick 불림');
  const at = me.dcPolled; me.dvPolled = 0; P.dvTick.call(me, Date.now() + 60e3); assert.equal(me.dcPolled, at, '10분 안엔 다시 안 셈');
});
