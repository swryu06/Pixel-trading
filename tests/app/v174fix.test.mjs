// 🔧 v174 검사 결과 반영: 자정 AI 비용 두 번 셈 · 시세 없을 때 저장 안 함 · 한 번 훑는 AI 누적 · 같은 화면이면 안 바꿈
//  · 미니 선 빈 구간 · 차트 ● 묶음(🔮와 같음)·색 · 손가락 폭 누르기 · 가상 자산 맞춤 · 글자
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/dash.js');
const T = (d, h, m = 0) => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3; // 한국 시각 → ms
const iso = (d, h, m = 0) => new Date(T(d, h, m)).toISOString();

// 가짜 화면 (id 로 찾으면 그 자리에 하나 만들어 둠 · innerHTML 바뀐 횟수를 셈)
function fakeDoc() {
  const els = new Map();
  const mkEl = () => {
    const el = { attrs: {}, sets: 0, _h: '', kids: [], listeners: {}, dataset: {},
      setAttribute(k, v) { this.attrs[k] = v; }, after(x) { this.kids.push(x); }, addEventListener(t, f) { this.listeners[t] = f; },
      closest() { return mkEl(); }, classList: { toggle() {}, contains: () => true } };
    Object.defineProperty(el, 'innerHTML', { get() { return this._h; }, set(v) { this._h = v; this.sets++; } });
    return el;
  };
  return { els, createElement: () => mkEl(), querySelector: () => mkEl(), getElementById: id => { if (!els.has(id)) els.set(id, mkEl()); return els.get(id); } };
}
function fakeEngine(o = {}) {
  return { cfg: { mode: 'dry', capitalKRW: 1_000_000, feePct: 0.04, ...(o.cfg || {}) }, st: { positions: o.positions || [], day: o.day || { date: '', aiKRW: 0 } }, prices: {},
    cumOf: () => ({ pnl: o.cum || 0 }), openPnl() { return (this.st.positions).reduce((s, p) => s + p.qty * (this.prices[p.market] || p.entry) * (1 - 0.0004) - p.cost, 0); },
    appEquity: () => o.eq ?? 1_000_000, polls: [] };
}

test('🌙 엔진이 멈춘 채 자정을 넘겨도 어제 AI 비용을 오늘로 또 세지 않음', () => {
  const d1 = '2026-12-19', d2 = '2026-12-20';
  const aicost = { [d1]: { ACE: 5000 } };
  // 고친 뒤 저장: 날짜 d 가 그날이 아니면 a 를 안 믿음
  const snaps = [{ t: T(d1, 23, 30), m: 'dry', c: 0, o: 0, a: 5000, d: d1 }, { t: T(d2, 0, 30), m: 'dry', c: 0, o: 0, a: 5000, d: d1 }];
  const pts = D.equitySeries({ snaps, mode: 'dry', aicost, now: T(d2, 1), base: 0 });
  assert.equal(pts.at(-1).ai, 5000);
  assert.equal(D.dayAiMap(snaps, aicost)[d2], undefined);
  assert.equal(D.snapAi(snaps[1]), 0); assert.equal(D.snapAi(snaps[0]), 5000);
  // 화면 쪽 저장: st.day.date 가 어제면 a = 0 · d = 오늘
  mem.clear();
  const now = T(d2, 0, 30), doc = fakeDoc(), eng = fakeEngine({ day: { date: d1, aiKRW: 5000 } });
  const dash = D.setupDash({ engine: eng, doc, now0: () => now });
  dash.tick();
  const saved = S.load('eqsnap', []);
  assert.equal(saved.length, 1); assert.equal(saved[0].a, 0); assert.equal(saved[0].d, d2);
  // 같은 날이면 그대로
  mem.clear();
  const eng2 = fakeEngine({ day: { date: d2, aiKRW: 700 } });
  D.setupDash({ engine: eng2, doc: fakeDoc(), now0: () => now }).tick();
  assert.equal(S.load('eqsnap', [])[0].a, 700);
});

test('📡 앱을 막 켜 보유 코인 시세가 아직 없으면 저장 안 함 · 시세가 들어오면 저장 · 2분 넘게 멈추면 다시 안 함', () => {
  mem.clear();
  let now = T('2026-12-20', 10);
  const pos = { market: 'KRW-BTC', qty: 1, entry: 100, cost: 100, stop: 97, mode: 'dry' };
  const eng = fakeEngine({ positions: [pos] });
  const dash = D.setupDash({ engine: eng, doc: fakeDoc(), now0: () => now });
  dash.tick();
  assert.equal(S.load('eqsnap', []).length, 0); // 산 가격으로 셈 → 저장 안 함
  now += 1000; eng.prices['KRW-BTC'] = 97; // 엔진이 시세를 받음 (값은 그대로 들어감)
  assert.equal(eng.prices['KRW-BTC'], 97);
  dash.tick();
  const s1 = S.load('eqsnap', []);
  assert.equal(s1.length, 1); assert.equal(s1[0].o, Math.round(97 * 0.9996 - 100));
  // 엔진 멈춤: 3시간 뒤에도 시세가 안 바뀜 → 저장 안 함
  now += 3 * 3600e3; dash.tick();
  assert.equal(S.load('eqsnap', []).length, 1);
  // 다른 모드 보유는 안 봄
  assert.equal(D.pricesFresh([{ market: 'KRW-X', mode: 'live' }], 'dry', {}, {}, now), true);
  assert.equal(D.pricesFresh([{ market: 'KRW-X' }], 'dry', { 'KRW-X': now - 1000 }, { 'KRW-X': 5 }, now), true);
  assert.equal(D.pricesFresh([{ market: 'KRW-X' }], 'dry', { 'KRW-X': now - 200e3 }, { 'KRW-X': 5 }, now), false);
  // 지금 점: 시세가 낡았으면 앞 저장 값을 이어 씀
  const pts = D.equitySeries({ snaps: [{ t: now - 60e3, m: 'dry', c: 0, o: -40 }], mode: 'dry', oNow: null, now, base: 0 });
  assert.equal(pts.at(-1).pnl, -40);
});

test('⚡ AI 비용 누적: 한 번 훑는 셈이 예전(점마다 다 훑기)과 같고 빠름', () => {
  const now = T('2026-12-20', 12);
  const snaps = [], aicost = {};
  for (let i = 0; i < 1500; i++) { const t = now - (1500 - i) * 3600e3 / 3; const d = D.kstDay(t); snaps.push({ t, m: 'live', c: i, o: i % 7, a: (i % 50) * 10, d }); }
  for (let k = 0; k < 30; k++) aicost[D.kstDay(now - k * 86400e3)] = { ACE: 100 + k };
  const trades = Array.from({ length: 300 }, (_, i) => ({ at: new Date(now - 900 * 86400e3 + i * 3600e3).toISOString(), mode: 'live', pnl: 10 }));
  const t0 = performance.now();
  const pts = D.equitySeries({ trades, snaps, mode: 'live', cNow: 5000, oNow: 3, aicost, now, base: 0 });
  const dt = performance.now() - t0;
  // 예전 방식으로 다시 셈
  const day = D.dayAiMap(snaps, aicost), d0 = D.kstDay(pts[0].t), days = Object.keys(day).filter(d => d >= d0).sort();
  const naive = t => { const d = D.kstDay(t); let sum = 0; for (const x of days) if (x < d) sum += day[x]; let a = 0; for (const s of snaps) if (D.kstDay(s.t) === d && s.t <= t) a = Math.max(a, D.snapAi(s)); if (t >= now - 1 && d === D.kstDay(now)) a = Math.max(a, day[d] || 0); return Math.round(sum + a); };
  for (const p of pts) assert.equal(p.ai, naive(p.t), new Date(p.t).toISOString());
  assert.ok(dt < 40, `${dt}ms`);
});

test('🖼 같은 화면이면 다시 안 그림 (누르는 중인 버튼이 안 날아감)', () => {
  mem.clear();
  const now = T('2026-12-20', 10), doc = fakeDoc(), eng = fakeEngine();
  const dash = D.setupDash({ engine: eng, doc, now0: () => now });
  for (const f of [dash.drawEq, dash.drawCal, dash.drawIf]) { f(); f(); }
  for (const id of ['eqcard', 'calcard', 'ifcard']) assert.equal(doc.els.get(id).sets, 1, id);
});

test('💰 가상 모드 머리 숫자 = 오늘·누적 카드의 가상 자산 · 원 단위 · 평균 글자', () => {
  mem.clear();
  const now = T('2026-12-20', 10), doc = fakeDoc(), eng = fakeEngine({ eq: 2_904_000, cum: 1413 });
  const dash = D.setupDash({ engine: eng, doc, now0: () => now });
  dash.drawEq();
  const h = doc.els.get('eqcard').innerHTML;
  assert.match(h, /가상 앱 몫 자산 <b>2,904,000원<\/b>/);
  assert.match(h, /기간 손익<\/span><b[^>]*>[^<]*원<\/b>/); assert.match(h, /AI 뺀 순수익<\/span><b[^>]*>[^<]*원<\/b>/);
  // 실전은 기준 금액 + 앱 손익
  const eng2 = fakeEngine({ cfg: { mode: 'live' }, cum: 1413 }), doc2 = fakeDoc();
  D.setupDash({ engine: eng2, doc: doc2, now0: () => now }).drawEq();
  assert.match(doc2.els.get('eqcard').innerHTML, /앱 몫 자산 <b>1,001,413원<\/b>/);
  // 🔮 평균 글자 · 12개 넘으면 알림
  const preds = Array.from({ length: 14 }, (_, i) => ({ at: iso('2026-12-20', 9, i * 2), src: 'TEAM', market: 'KRW-C' + i, price: 10, total: 1, need: 2, verdict: 'HOLD' }));
  mem.set('pt.preds', JSON.stringify(preds));
  const doc3 = fakeDoc(), d3 = D.setupDash({ engine: fakeEngine(), doc: doc3, now0: () => now });
  d3.drawIf();
  const hi = doc3.els.get('ifcard').innerHTML;
  assert.match(hi, /안 산 것 14/); assert.match(hi, /평균 · 그때 샀다면 지금/); assert.match(hi, /최근 12개만 보여요/);
  assert.doesNotMatch(hi, /평균: 지금 샀다면/);
});

test('〰 미니 선: 회의 뒤 20분 넘게 시세가 비면 안 그림 · 흔적 정리 단순화', () => {
  const at = T('2026-12-20', 10), now = at + 5 * 3600e3;
  assert.deepEqual(D.sparkPts([[at + 4 * 3600e3, 101]], at, 100, now, 102), []);
  assert.equal(D.sparkPts([[at + 5 * 60e3, 101]], at, 100, now, 102).length, 3);
  assert.equal(D.sparkPts([], at, 100, at + 3 * 60e3, 102).length, 2); // 막 열린 회의
  const tr = D.trailAdd({ 'KRW-A': [[now - 13 * 3600e3, 1]], 'KRW-B': [[now - 3600e3, 1]] }, [], () => 0, now);
  assert.deepEqual(Object.keys(tr), ['KRW-B']);
});

test('📍 차트 ●: 🔮와 같은 묶음(이어 붙임) · 묶음 안 매수 판정이면 초록 + 그 회의 이유 · 🗜 노랑과 다름', () => {
  const unit = 5, day = '2026-12-20';
  const preds = [];
  for (let i = 0; i < 12; i++) preds.push({ at: iso(day, 9, i * 15), src: 'TEAM', market: 'KRW-BTC', total: i === 5 ? 2.4 : 1, need: 2, verdict: i === 5 ? 'BUY' : 'HOLD' });
  const bar = t => { const s = Math.floor((t + 9 * 3600e3) / 1000); return s - s % (unit * 60); };
  const evs = D.chartEvents({ preds, market: 'KRW-BTC', unit, from: bar(T(day, 8)), to: bar(T(day, 14)) });
  const meets = evs.filter(e => e.kind === 'meet');
  assert.equal(meets.length, 1); // 15분마다 3시간 = 한 묶음
  assert.equal(meets[0].m.color, '#5ee07a'); assert.notEqual(meets[0].m.color.toLowerCase(), '#ffd23f');
  assert.match(meets[0].why, /10:15 회의 · 점수 \+2\.4 .*→ 매수/); assert.match(meets[0].why, /회의 12번/);
  const rows = D.ifBoughtRows({ preds: preds.map(p => ({ ...p, price: 1 })), now: T(day, 13) });
  assert.equal(rows.length, meets.length);
});

test('👆 차트 누르기: 화면 좌표가 있으면 손가락 폭(±16px) 안 가장 가까운 표시', () => {
  const evs = [{ m: { time: 1000 }, kind: 'meet' }, { m: { time: 1300 }, kind: 'sell' }, { m: { time: 1300 }, kind: 'buy' }];
  const xOf = t => (t - 1000) / 300 * 2.6 * 4 + 100; // 1000 → 100px, 1300 → 110.4px
  assert.deepEqual(D.eventsAt(evs, 1600, 5, { x: 112, xOf }).map(e => e.kind), ['sell', 'buy']);
  assert.deepEqual(D.eventsAt(evs, 1900, 5, { x: 97, xOf }).map(e => e.kind), ['meet']);
  assert.equal(D.eventsAt(evs, 1900, 5, { x: 140, xOf }).length, 0);
  // 좌표가 없으면 ±1봉
  assert.deepEqual(D.eventsAt(evs, 1000, 5).map(e => e.kind), ['meet']);
});
