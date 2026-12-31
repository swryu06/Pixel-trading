// 🐞 v226.15 (B) 전체 오류 분석 고침: 학습 증명 · 시완·급등 · 화면
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const SL = await import('../../app/js/scorelearn.js');
const { hedgeW, hedgeScore, tnTick, tnState } = await import('../../app/js/tourney.js');
const ST = await import('../../app/js/store.js');
const { CS_STAFF } = await import('../../app/js/consensus.js');
const { knnTie } = await import('../../app/js/market.js');
const { analogOf, exitWalk } = await import('../../app/js/analog.js');
const CSG = await import('../../app/js/chartsig.js');
const E = await import('../../app/js/errlog.js');
const H = await import('../../app/js/hunt.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const xs = seed => { let s = seed; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; return { r, g: () => { let u = 0; for (let i = 0; i < 12; i++) u += r(); return u - 6; } }; };
// 잡음 세계: 직원 점수·이미 오른 정도 모두 결과와 상관없음
function nullMeet(list, m, R, n = 5) {
  const at = new Date(Date.parse('2026-12-01T00:00:00Z') + m * 15 * 60e3).toISOString(), mk = R.g();
  for (let j = 0; j < n; j++) {
    const parts = {}; for (const a of SL.AG) parts[a] = Math.round((R.r() * 4 - 2) * 2) / 2; parts.Q = Math.round(R.r() * 4 - 2);
    list.push({ src: 'TEAM', at, market: 'KRW-' + j, total: Object.values(parts).reduce((a, b) => a + b, 0), need: 1, parts, xr: mk + R.g(), rk: { r15: R.g(), pos: R.r() * 100, valX: Math.exp(R.g()) } });
  }
}

test('📐 잡음 세계: 학습 공식이 우연으로 켜져 있는 시간 ≤ 5% (예전 약 30%) · 회의 묶음 t 를 카드에', () => {
  for (const seed of [4242, 77]) {
    const R = xs(seed), list = []; let was = false, on = 0, looks = 0;
    for (let m = 0; m < 160; m++) nullMeet(list, m, R);
    for (let m = 160; m < 160 + 96 * 7; m++) {
      nullMeet(list, m, R);
      if (m % 2) continue;
      const v = SL.learnWeights(list.slice(-1000), Date.now(), {}, was, null); looks++;
      if (v.apply) on++; was = v.apply;
    }
    assert.ok(on / looks <= 0.05, `seed ${seed}: ${on}/${looks}`);
  }
  const R = xs(9), list = []; for (let m = 0; m < 160; m++) nullMeet(list, m, R);
  const v = SL.learnWeights(list, Date.now(), {}, false, null);
  assert.ok(Number.isFinite(v.t)); assert.match(v.why, /회의 묶음 t/);
});

test('🎓 잡음 세계: 직원 6명 중 누구라도 정지(⛔)되는 확률 ≤ 8% (예전 약 67%) · 회의로 묶은 t 기록', () => {
  let any = 0; const N = 150;
  for (let k = 0; k < N; k++) {
    const R = xs(1000 + k * 7), list = [];
    for (let m = 0; m < 160; m++) { const at = new Date(Date.parse('2026-12-01T00:00:00Z') + m * 15 * 60e3).toISOString(); for (let j = 0; j < 5; j++) { const parts = {}; for (const a of SL.AG) parts[a] = Math.round((R.r() * 4 - 2) * 2) / 2; list.push({ src: 'TEAM', at, market: 'KRW-' + j, total: 1, need: 1, parts, xr: R.g() }); } }
    const S = SL.rankSkill(list);
    if (SL.AG.some(a => S[a].status === 'mute')) any++;
    assert.ok(SL.AG.every(a => S[a].t == null || Number.isFinite(S[a].t)));
  }
  assert.ok(any / N <= 0.08, `${any}/${N}`);
});

test('📐 학습 자료 맨 앞 회의가 반쯤 잘리면 그 회의는 뺌 (learnRows · tutorRows 같은 규칙)', () => {
  const ok = [];
  for (let m = 0; m < 3; m++) for (let j = 0; j < 5; j++) ok.push({ at: 'm' + m, j });
  assert.equal(SL.lastMeets(ok, 15).length, 15);
  const cut = SL.lastMeets(ok, 13); // 13줄이면 첫 회의 5개 중 3개만 → 그 회의는 뺌
  assert.equal(cut.length, 10); assert.ok(cut.every(p => p.at !== 'm0'));
  assert.equal(SL.lastMeets(ok, 10).length, 10, '딱 맞게 잘리면 그대로');
  assert.match(read('app/js/tutor.js'), /lastMeets\(list\.filter/);
});

test('🏆 Hedge 선수: 하준(TAPE, 7번째) 표도 봄 (예전엔 6명만)', () => {
  assert.equal(CS_STAFF.length, 7);
  const w = hedgeW(Array.from({ length: 200 }, () => ({ y: 1, v: [0, 0, 0, 0, 0, 0, 1] })));
  assert.equal(w.length, 7); assert.ok(w[6] > w[0], JSON.stringify(w));
  assert.ok(hedgeScore(w, [0, 0, 0, 0, 0, 0, 2]) > 0);
  assert.match(read('app/js/tourney.js'), /st\.hw\.length !== CS_STAFF\.length/);
});

test('🔎 순서 가르기(knnTie)는 보정 전 ev − 기준선 (보정은 모든 코인에 같은 값이라 거의 다 −0.5 에 붙었음)', () => {
  const k = (ev, base, evCal) => ({ n: 40, ev, baseEv: base, evCal });
  assert.equal(knnTie(k(0.1, -0.05, 0.1 - 0.33)), knnTie(k(0.1, -0.05)));
  assert.ok(knnTie(k(0.1, -0.05, -0.23)) > 0);
  assert.ok(knnTie(k(0.25, 0.1, -0.08)) > knnTie(k(-0.05, 0.1, -0.38)), '차이가 순서대로 남음');
});

test('🔎 예전 장면 찾기: +1R 뒤 본전선에 비용 포함 (엔진·새 장면과 같은 매도 규칙) · 기준선은 한 번만 걸음', () => {
  const bar = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
  // 산 값 100 · 손절 1% · 다음 봉 +1.1% 찍고 → 그다음 봉 99.95 까지 → 비용 0.2% 본전선(100.2)에서 팖
  const path = [bar(100, 100, 100, 100), bar(100.2, 101.1, 100.5, 101), bar(100.9, 100.9, 99.95, 100), ...Array.from({ length: 12 }, () => bar(100, 100.1, 99.9, 100))];
  const rows = Array.from({ length: 25 }, (_, i) => ({ market: 'KRW-A' + i, i: 0, b: path, f: [i / 100, 0], atr: 1 }));
  const an = analogOf({ rows, now: { 'KRW-X': { f: [0, 0], atr: 1 } } }, 'KRW-X', { stopPct: 1, targetPct: 3, rtPct: 0.2 });
  assert.ok(Math.abs(exitWalk(100, path.slice(1), 1, 3, { rt: 0.2 }) - 0.2) < 1e-9);
  assert.equal(an.n, 25); assert.ok(Math.abs(an.ev) < 0.01, `본전 매도 = 비용 빼고 0 (예전 −0.2): ${an.ev}`);
  assert.ok(Math.abs(an.baseEv) < 0.02, String(an.baseEv));
  assert.match(read('app/js/simup.js'), /st\.orv !== 2/, '매도 규칙이 바뀌어 예전 것 증명은 처음부터');
  assert.match(read('app/js/market.js'), /anCalibrate\(analogOf\(scenes, s\.market, s\.sim\)\); await new Promise\(r => setTimeout\(r, 0\)\)/, '코인 사이에 쉼');
});

test('📈 차트 신호 90일 시험: 쉬어 가며 도는 것과 한 번에 도는 것이 같은 결과 · 5분봉 시험은 쉬어 가며', async () => {
  const bars = []; let p = 100; const R = xs(5), t0 = Date.parse('2026-10-01T00:00:00Z');
  for (let i = 0; i < 6000; i++) { const o = p; p = Math.max(1, p * (1 + (R.r() - 0.5) * 0.01)); bars.push({ t: new Date(t0 + i * 300e3 + 9 * 3600e3).toISOString().slice(0, 19), open: o, high: Math.max(o, p) * 1.002, low: Math.min(o, p) * 0.998, close: p, value: 1e7 * (0.5 + R.r() * (i % 97 === 0 ? 20 : 1)) }); }
  const a = CSG.sigBacktest(bars, 5, 0.2), b = await CSG.sigBacktestAsync(bars, 5, 0.2);
  assert.deepEqual(b, a);
  assert.match(read('app/js/chartsig.js'), /await sigBacktestAsync\(colsToBars\(S\), 5/);
});

test('🔥 급등 그림자: 목록·그림자에서 빠진 코인의 저가·고가 메모(huPx)는 지움', () => {
  const o = { ...H.methods, huSet: new Set(['KRW-A']), huPx: { 'KRW-A': { lo: 1, hi: 2 }, 'KRW-OLD': { lo: 1, hi: 2 }, 'KRW-SH': { lo: 1, hi: 2 } }, prices: {}, polls: [] };
  o.huntTg = () => ({ open: [{ m: 'KRW-SH', at: Date.now(), st: 'open' }], rows: [] });
  o.huntStep(Date.now());
  assert.deepEqual(Object.keys(o.huPx).sort(), ['KRW-A', 'KRW-SH']);
  assert.match(read('app/js/hunt.js'), /delete this\.huPx\[d\.m\]/);
});

test('🧯 숨은 오류: 실시간 시세 다시 연결(net)·경고(warn)는 남기되 개수(수빈 보고·카드)에 안 셈', () => {
  E.errClear();
  const now = Date.parse('2026-12-21T03:00:00Z');
  E.errAdd('net', '⚡ 실시간 시세: 20초 동안 메시지 없음', 'realtime.js', now);
  E.errAdd('warn', '⚡ 튄 체결', 'engine.js', now + 1);
  assert.deepEqual(E.errCounts('2026-12-21'), {});
  assert.match(E.errCardHtml('2026-12-21'), /최근 숨은 오류 없음.*다시 연결·경고 2번/s);
  E.errAdd('error', 'boom', '', now + 2);
  assert.deepEqual(E.errCounts('2026-12-21'), { '2026-12-21': 1 });
  assert.equal(E.errLog().at(-2).k, 'warn');
  const eng = read('app/js/engine.js');
  assert.match(eng, /onError: msg => \{ try \{ errAdd\('net', msg, 'realtime\.js'\)/);
  E.errClear();
});

test('📱 화면: 절전 화면은 알림에 깨고 결재·직접 매도 지시를 보여 줌 · 보유 칸은 % 글자만 고침 · 매도 실패는 말함 · 대화는 새 줄만 · 2D 사무실은 다른 탭에서 안 그림 · 다시 보기와 복기 안 겹침', () => {
  const m = read('app/js/main.js');
  assert.match(m, /alert: \(tab = 'office'\) => \{\n    try \{ exitSleep\(\); \}/, '알림 → 절전 화면 닫음');
  assert.match(m, /document\.activeElement\?\.matches\?\.\('#positions input'\) \|\| selling\.size > 0;\n    if \(!busy\) showTab\(tab\);/, '입력 중·매도 중이면 탭 안 바꿈');
  assert.match(m, /p\.sellAsk\)\.map\(p => `<div class="xf">🚨 지금 빗썸 앱에서/); assert.match(m, /st\.pending \? `<div class="xf">📝 결재 대기/);
  assert.match(m, /if \(posEl\.__k === pk && rows\.length\)/, '줄 모양이 같으면 버튼은 그대로');
  assert.match(m, /engine\.sellNow\(id\)\)\.catch\(err => ui\.say\('GUARD', `지금 매도 실패:/);
  assert.match(m, /logTimer \|\|= setTimeout\(flushLog, 2000\);\n  renderLog\(item\);/, '저장은 2초 묶음');
  assert.match(m, /box\.insertAdjacentHTML\('beforeend', logRow\(add\)\)/, '새 줄만 붙임');
  assert.match(m, /if \(open\.has\(el\.dataset\.k\)\) el\.querySelector\('details'\)\?\.setAttribute\('open', ''\)/, '펼친 줄 다시 펼침');
  assert.match(m, /if \(grPlayer\.playing \|\| replayT\) return;/); assert.match(m, /try \{ grPlayer\?\.stop\(\); \}/);
  assert.match(read('app/js/office.js'), /if \(!r3\) \{ if \(seen\) this\.draw\(\); \}/);
  assert.match(read('app/js/engine-sell.js'), /this\.ui\.alert\('trade'\)/);
});

test('💸 지금 매도: 시세 요청이 실패해도 마지막 시세로 팖 · 시세가 아예 없으면 이유와 함께 실패', async () => {
  const { methods } = await import('../../app/js/engine-sell.js'), sellNow = methods.sellNow;
  const pos = { id: 'P', market: 'KRW-A' }, got = [];
  const o = { st: { positions: [pos] }, prices: { 'KRW-A': 123 }, api: { ticker: async () => { throw new Error('ticker 502'); } }, close: async (p, why, px) => { got.push([why, px]); } };
  await sellNow.call(o, 'P');
  assert.deepEqual(got, [['manual', 123]]);
  o.prices = {};
  await assert.rejects(sellNow.call(o, 'P'), /시세를 못 받음 \(ticker 502\)/);
});

test('🔎 예전 장면 찾기: 본전 매도(±1e-16 반올림 잡음)는 이긴 것도 진 것도 아님 → 승률이 운으로 안 오름', () => {
  const bar = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
  // 변동(ATR)이 조금씩 다른 60개 장면: 모두 +1R 찍고 본전선에서 팖 → 비용 빼고 정확히 0
  const rows = Array.from({ length: 60 }, (_, i) => { const a = 0.6 + i * 0.013; return { market: 'KRW-A' + i, i: 0, f: [i / 1000, 0], atr: a, b: [bar(100, 100, 100, 100), bar(100, 100 + 1.1 * a, 100 - 0.1 * a, 100 + a), bar(100 + a, 100 + a, 100 + 0.1 * a, 100 + 0.15 * a), ...Array.from({ length: 12 }, () => bar(100, 100, 100, 100))] }; });
  const raw = rows.map(r => exitWalk(100, r.b.slice(1), r.atr, 3 * r.atr, { rt: 0.2 * r.atr }) / r.atr - 0.2);
  assert.ok(raw.some(v => v > 0) && raw.every(v => Math.abs(v) < 1e-9), '잡음 재현: 반올림 안 하면 일부가 +');
  const an = analogOf({ rows, now: { 'KRW-X': { f: [0, 0], atr: 1 } } }, 'KRW-X', { stopPct: 1, targetPct: 3, rtPct: 0.2 });
  assert.equal(an.n, 60); assert.equal(an.pWin, 0, `본전은 승 아님 (예전 약 50%): ${an.pWin}`);
});

test('🏆 Hedge 6명 무게로 열린 관문: 6시간 넘게 꺼졌다 켜져(다시 배움이 먼저 7명으로 바꿔도) 관문은 처음부터', () => {
  const now = Date.parse('2026-12-20T03:00:00Z');
  ST.save('tnState', { hw: [1, 1, 1, 1, 1, 1].map(x => x / 6), g: { open: true, w: 'hedge', k: 3, cut: '2026-12-01' }, last: '2026-12-19' });
  ST.save('cnModel', { at: now - 7 * 3600e3, none: true, n: 0 });
  tnTick({}, now, { list: [] });
  const st = tnState();
  assert.equal(st.hw.length, CS_STAFF.length);
  assert.ok(!(st.g?.open && st.g?.w === 'hedge'), `6명 기록으로 열린 관문은 닫고 처음부터: ${JSON.stringify(st.g)}`);
});

test('🧯 숨은 오류: 다시 연결이 몰려도 진짜 오류를 50칸 밖으로 밀어내지 않음 (다시 연결·경고는 따로 10개까지)', () => {
  E.errClear();
  const now = Date.parse('2026-12-21T03:00:00Z');
  for (let i = 0; i < 5; i++) E.errAdd('error', 'real ' + i, '', now + i);
  for (let i = 0; i < 200; i++) E.errAdd('net', '⚡ 다시 연결 ' + i, 'realtime.js', now + 10 + i * 61e3);
  const L = E.errLog();
  assert.equal(L.filter(E.errHard).length, 5, '진짜 오류 5개 그대로');
  assert.equal(L.filter(x => !E.errHard(x)).length, E.ERRLOG.softMax);
  assert.equal(L.at(-1).m, '⚡ 다시 연결 199');
  for (let i = 0; i < 80; i++) E.errAdd('error', 'e' + i, '', now + 2e7 + i * 61e3);
  assert.equal(E.errLog().length, E.ERRLOG.max);
  E.errClear();
});
