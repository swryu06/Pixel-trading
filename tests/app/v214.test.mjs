// 📉 v214 점수 진단 카드 · 🎯 승우 매수 확신 뜻 고정 · 🏢 넓은 사무실
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SD = await import('../../app/js/scorediag.js');
const O3 = await import('../../app/js/office3d.js');
const { aceCode } = await import('../../app/js/acecode.js');
const T = await import('../../app/js/talk.js');

const NOW = Date.parse('2026-12-24T03:00:00Z'), DAY = 864e5;
function rows({ rT = 0.8, pT = 1.6, rRaw = 0.3, pRaw = 0.8, rConf = 55, pConf = 68, rPos = 90, pPos = 50, codes = true } = {}) {
  const P = [];
  for (let i = 0; i < 10; i++) {
    const recent = i < 3;
    for (let j = 0; j < 4; j++) {
      const at = new Date(NOW - i * DAY - j * 3600e3).toISOString(), m = 'KRW-A' + j;
      P.push({ src: 'TEAM', at, market: m, total: recent ? rT : pT, need: 1.5, parts: { TARO: recent ? rRaw : pRaw, DIANA: 0.5 }, rk: { pos: recent ? rPos : pPos, btc: 0.1 } });
      P.push({ src: 'TARO', at, market: m, score: recent ? rRaw : pRaw });
      P.push({ src: 'ACE', at, market: m, verdict: j % 2 ? 'BUY' : 'HOLD', conf: recent ? (j % 2 ? rConf : 20) : (j % 2 ? pConf : 80), ...(codes && recent && j === 1 ? { codes: ['chasing_top'] } : {}) });
    }
  }
  return P;
}

test('📉 점수 진단: 최근 3일 vs 그 전 7일 · 직원 원래 점수·팀 합계·기준·승우 매수 확신(매수만)·관망 비율', () => {
  const D = SD.scoreDiag(rows(), { now: NOW, ng: {}, sd: {} });
  assert.equal(D.r.nTeam, 12); assert.equal(D.p.nTeam, 28);
  assert.ok(Math.abs(D.r.staff.TARO.m - 0.3) < 1e-9 && Math.abs(D.p.staff.TARO.m - 0.8) < 1e-9);
  assert.ok(Math.abs(D.r.total - 0.8) < 1e-9 && Math.abs(D.r.raw - 0.8) < 1e-9 && Math.abs(D.p.resid - 0.3) < 1e-9);
  assert.equal(Math.round(D.r.buyConf), 55, 'HOLD 확신(20·80)은 안 섞음'); assert.equal(Math.round(D.p.buyConf), 68);
  assert.equal(D.r.hold, 0.5); assert.equal(D.r.hiShare, 1); assert.equal(D.p.hiShare, 0);
  assert.equal(D.riskChg[0].k, 'chasing_top'); assert.equal(D.riskChg[0].to, 0.25);
  const C = SD.diagCause(D);
  assert.equal(C.team.k, 'raw'); assert.match(C.team.txt, /직원들이 주는 원래 점수가 낮아짐/); assert.match(C.team.txt, /시장 탓으로 보여요 \(고점 근처 후보 0% → 100%\)/);
  assert.ok(C.ace.d < -2);
  const h = SD.scoreDiagCard(rows(), { now: NOW, ng: {}, sd: {}, nameOf: k => ({ TARO: '민재' })[k] || k });
  assert.match(h, /가장 큰 원인: 직원들이 주는 원래 점수가 낮아짐/); assert.match(h, /승우 매수 확신 \(매수만\) 68% → 55%/); assert.match(h, /민재 \+0\.80→\+0\.30 ⬇/);
  assert.match(h, /고점 추격 0%→25%/); assert.match(h, /그림자 \(안 깎고 기록만\)/);
});

test('📉 점수 진단: 무게·기준·📏 깎기(실전)·무게 기록 · 기록이 적으면 쉬운 말', () => {
  // 무게·환산 쪽이 깎음 (원래 점수는 그대로)
  const C1 = SD.diagCause(SD.scoreDiag(rows({ rRaw: 0.8, rT: 0.6, rPos: 50 }), { now: NOW, ng: {}, sd: {} }));
  assert.equal(C1.team.k, 'resid'); assert.match(C1.team.txt, /무게·환산·가점이 점수를 더 깎음/);
  const same = SD.diagCause(SD.scoreDiag(rows({ rRaw: 0.8, rT: 1.6, rConf: 68, rPos: 50, codes: false }), { now: NOW, ng: {}, sd: {} }));
  assert.equal(same.team.k, 'none'); assert.match(same.ace.txt, /크게 안 변했어요/);
  // 📏 실전 깎기: 승우 확신 원인으로
  const P = rows({ rPos: 50, codes: false }).map(p => (p.src === 'ACE' && p.verdict === 'BUY' && Date.parse(p.at) > NOW - 2 * DAY ? { ...p, c0: 80 } : p));
  const C2 = SD.diagCause(SD.scoreDiag(P, { now: NOW, ng: {}, sd: {}, ngLive: true }));
  assert.match(C2.ace.txt, /📏 숫자 근거 없는 확신을 실제로 깎는 중/);
  // 무게 하루 기록 (v214 부터) → 무게 변화 줄
  SD.diagNoteW({ TARO: { n: 10, w: 1.2 }, DIANA: { n: 3, w: 5 } }, 2, NOW - 6 * DAY);
  SD.diagNoteW({ TARO: { n: 10, w: 0.7 }, DIANA: { n: 3, w: 5 } }, -3, NOW);
  SD.diagNoteW({ TARO: { n: 10, w: 0.7 } }, null, NOW); // 같은 날 덮어씀 · BTC 없음은 안 셈
  const D = SD.scoreDiag(rows(), { now: NOW, ng: {} }); // 저장된 하루 기록을 읽음
  assert.deepEqual(D.wChg.map(x => [x.k, +x.from.toFixed(2), +x.to.toFixed(2)]), [['TARO', 1.2, 0.7]]);
  assert.equal(D.btc.r, -3); assert.equal(D.btc.p, 2);
  // 기록이 적음
  const h = SD.scoreDiagCard([], { now: NOW, ng: {}, sd: {} });
  assert.match(h, /아직 비교할 기록이 적어요/); assert.ok(!/가장 큰 원인/.test(h));
  assert.doesNotThrow(() => SD.scoreDiagCard([{ src: 'TEAM' }, null, { at: 'x' }], { now: NOW, ng: null, sd: null }));
});

test('📉 화면·기록: 📋 기록 탭 카드 · 승우 기록에 위험 이유·깎기 값 · 하루 무게 기록 · SW 목록', () => {
  const idx = read('app/index.html'), m = read('app/js/main.js'), e = read('app/js/engine.js');
  assert.match(idx, /<h2>📉 점수 진단<\/h2>[^\n]*<div id="diagcard"><\/div>/);
  assert.ok(idx.indexOf('id="diagcard"') > idx.indexOf('id="leverscard"'));
  assert.match(m, /scoreDiagCard\(J\.preds\(\), \{ esc, nameOf, ngLive/);
  assert.match(e, /codes: r\.ace\.risk_codes\.slice\(0, 6\)/); assert.match(e, /c0: r\.ace\.conf0/); assert.match(e, /ngS: r\.ace\.ngS/);
  assert.match(e, /diagNoteW\(o\.weights, snap\?\.market\?\.btcChg24h \?\? null\)/);
  assert.ok(read('app/sw.js').includes("'js/scorediag.js'"));
});

test('🎯 승우 확신 뜻: 모든 승우 지시문에 "HOLD 확신 = 그래도 산다면 맞을 확신" · BUY 뜻은 그대로', () => {
  const a = read('app/js/agents.js');
  assert.match(a, /export const ACE_CONF = ' 🎯 HOLD 일 때 confidence 는 관망을 얼마나 확신하는지가 아니라 "그래도 지금 산다면 맞을 확신\(0~100\)" 입니다\. 관망이면 보통 낮은 숫자를 씁니다\.';/);
  const def = a.match(/export const ACE_CONF = '([^']*)'/)[1];
  assert.ok(!/BUY|비용|이익일 확률/.test(def), '🔧 v214 검사: BUY 확신 뜻(→ 기준·문턱 학습·눈금이 맞춰진 분포)은 건드리지 않음');
  assert.equal((a.match(/ACE_CONF/g) || []).length, 4, '정의 1 + 최종 판정·눌림 재확인·대기 작전 결재 3');
  for (const s of ['과신도 과소평가도 하지 마세요.\' + ACE_CONF', '과신하지 마세요.\' + ACE_CONF', '답은 짧게.\' + ACE_CONF']) assert.ok(a.includes(s), s);
});

test('🎯 화면 글: "매수 확신 n%" (숫자 그대로) · 관망도 매수 확신', () => {
  const a = read('app/js/agents.js'), e = read('app/js/engine.js');
  assert.match(a, /`승우 관망 · 매수 확신 \$\{a\.confidence\}%/); assert.match(a, /`✅ 승우 매수 \(매수 확신 \$\{a\.confidence\}%\)`/);
  assert.match(a, /최종: (?:\$\{av \? .*?: ''\})?\$\{VERDICT_KO\[a\.decision\] \|\| a\.decision\} · 매수 확신 \$\{Math\.round\(pct100\(a\.confidence\)\)\}%/);
  assert.match(e, /재확인: .* 매수 확신 \$\{Math\.round\(pct100\(a\.confidence\)\)\}%/);
  assert.match(read('app/js/main.js'), /승우 매수 확신 \$\{p\.conf\}%/);
  assert.equal(T.codeLine({ k: 'ACE', v: 'HOLD', conf: 30 }, true, {}), '제 결정: 관망(매수 확신 30%). 이번엔 맞았어요.');
  assert.equal(T.codeLine({ k: 'ZEN', v: 'HOLD', conf: 60 }, true, {}), '제 판정: 관망(확신 60). 이번엔 맞았어요.');
  // 비교 길은 그대로: 확신 ≥ 기준 (passes · 맛보기 폭)
  assert.match(a, /return r\.ace\.confidence >= need - \(ctx\.cfg\.probeBand \|\| 0\);/);
});

test('🎯 코드 승우 관망 확신도 매수 확률 (도현이 관망·회피면 뒤집고 50 넘지 않음) · 매수는 그대로', () => {
  const yes = (s = 0.5) => ({ approve: true, size_multiplier: s, risk_codes: [] }), no = c => ({ approve: false, size_multiplier: 0.25, risk_codes: [c], risk_evidence: c });
  const V = (a, b, c) => ({ AGGR: a, NEUT: b, CONS: c });
  assert.equal(aceCode({ verdict: 'HOLD', conviction: 80 }, V(yes(), no('chasing_top'), no('thin_book')), 60).confidence, 20);
  assert.equal(aceCode({ verdict: 'AVOID', conviction: 30 }, V(yes(), no('chasing_top'), no('thin_book')), 60).confidence, 50);
  assert.equal(aceCode({ verdict: 'BUY', conviction: 80 }, V(yes(), no('chasing_top'), no('thin_book')), 60).confidence, 50);
  assert.equal(aceCode({ verdict: 'BUY', conviction: 72 }, V(yes(), yes(), yes()), 60).confidence, 72);
});

test('🏢 넓은 사무실: 바닥 28×20 · 모든 자리 안 · 책상끼리 1.4 이상 떨어짐 · 유진은 가운데 앞', () => {
  assert.equal(O3.FX3, 14); assert.equal(O3.FZ3, 10);
  const ks = Object.keys(O3.SEAT3); assert.equal(ks.length, 18, '도현·성안 빼고 17명 + 🛡 v228.279 도윤');
  for (const k of ks) { const s = O3.seatSpot(k); assert.ok(Math.abs(s.x) < O3.FX3 - 0.5 && Math.abs(s.z) < O3.FZ3 - 0.5, k); }
  let min = Infinity;
  const dk = ks.filter(k => /^[+-][xz]$/.test(O3.SEAT3[k][2])); // 책상 자리 (회의실 탁자 자리 빼고)
  for (let i = 0; i < dk.length; i++) for (let j = i + 1; j < dk.length; j++) { const a = O3.SEAT3[dk[i]], b = O3.SEAT3[dk[j]]; min = Math.min(min, Math.hypot(a[0] - b[0], a[1] - b[1])); }
  assert.ok(min >= 2.0, `가장 가까운 책상 ${min} (대표실 승우·수빈 마주 보는 두 책상)`);
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const a = O3.seatSpot(ks[i]), b = O3.seatSpot(ks[j]); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 1.1, `${ks[i]}·${ks[j]} 의자 겹침`); }
  const [dx, dz] = O3.SEAT3.DESK; assert.ok(dx > 7 && dz > 5, '유진: 오른쪽 앞 트레이딩룸');
  assert.equal(O3.WC3[1], -O3.FZ3); assert.equal(O3.SPOT3.window[3][0], -O3.FX3);
});

test('🔧 v214 검사: 진단 카드는 기록 수에 비례 (10일 · 하루 300회의 · 27,000줄도 빠름) · 같은 회의 이유는 한 번만', () => {
  const P = [];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 300; j++) {
    const at = new Date(NOW - i * DAY - j * 60e3).toISOString(), m = 'KRW-B' + (j % 7);
    P.push({ src: 'TEAM', at, market: m, total: 1, need: 1.5, parts: { TARO: 0.5 } });
    for (let k = 0; k < 5; k++) P.push({ src: 'TARO', at, market: m, score: 0.5 });
    P.push({ src: 'ACE', at, market: m, verdict: 'HOLD', conf: 20, codes: ['downtrend'] });
    P.push({ src: 'ZEN', at, market: m, verdict: 'HOLD', codes: ['downtrend', 'resistance'] });
    P.push({ src: 'ZEN', at, market: m, verdict: 'HOLD', code: true, codes: ['notice'] });
  }
  assert.ok(P.length >= 27000);
  const t0 = performance.now(); const D = SD.scoreDiag(P, { now: NOW, ng: {}, sd: {} }); SD.scoreDiagCard(P, { now: NOW, ng: {}, sd: {} });
  const ms = performance.now() - t0;
  assert.ok(ms < 400, `${Math.round(ms)}ms`);
  assert.equal(D.r.nMeet, 900); assert.equal(D.r.codes.downtrend, 900, '승우·도현 두 줄이어도 회의 하나에 한 번'); assert.equal(D.r.codes.resistance, 900);
  assert.equal(D.r.codes.notice, undefined, '코드 줄은 안 셈');
});
