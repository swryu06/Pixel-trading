// ⏳ v228.127 👔 승우 조건 주문도 대기 목록에 · 막힌 이유 보이기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const W = await import('../../app/js/amwait.js');
const SH = await import('../../app/js/srvhost.js');
const CH = await import('../../app/js/chart.js');
const WN = await import('../../app/js/whynot.js');
const CN = await import('../../app/js/cncard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-27T03:00:00Z'), MIN = 60e3;
const amX = (o = {}) => ({ id: 'x', m: 'KRW-ETH', n: '이더리움', at: T0, live: true, w: { brk: 2158000, sup: 2120000, stop: 2100000, until: T0 + 12 * MIN, g: '4' }, ...o });
const eng = () => ({ amOn: [amX(), amX({ m: 'KRW-XRP', n: '리플', live: false, w: { brk: 3011, sup: 2990, until: T0 + 5 * MIN, g: '7' } }), amX({ m: 'KRW-OLD', w: { brk: 10, sup: 9, until: T0 - MIN } }), amX({ m: 'KRW-DONE', done: 1 })],
  acOn: [{ id: 'c', m: 'KRW-SOL', n: '솔라나', c: { k: 'priceAbove', op: '>=', v: 300000, ttl: 5 }, until: T0 + 3 * MIN, live: false }, { id: 'd', m: 'KRW-ADA', n: '에이다', c: { k: 'flowSpeed', op: '>=', v: 1.5, ttl: 4 }, until: T0 + 4 * MIN, live: true }] });

test('awOf: 👔 승우 조건 주문(4·7)·조건부만 · 끝난 것·done 뺌 · 끝 시각 순', () => {
  const r = W.awOf(eng(), T0);
  assert.deepEqual(r.map(x => x.m), ['KRW-SOL', 'KRW-ADA', 'KRW-XRP', 'KRW-ETH']);
  const e = r.find(x => x.m === 'KRW-ETH');
  assert.deepEqual(e, { m: 'KRW-ETH', n: '이더리움', g: '4', a: 2158000, b: 2120000, u: T0 + 12 * MIN, l: 1 });
  assert.equal(r.find(x => x.m === 'KRW-XRP').g, '7');
  assert.equal(r.find(x => x.m === 'KRW-SOL').a, 300000);
  assert.match(r.find(x => x.m === 'KRW-ADA').t, /체결 속도 1.5배 넘으면/);
  assert.deepEqual(W.awOf(null, T0), []); assert.deepEqual(W.awOf({}, T0), []);
});

test('awText: 대표님 글 모양 · 남은 분 · 연습', () => {
  const [e] = W.awOf({ amOn: [amX()] }, T0);
  assert.equal(W.awText(e, T0), '👔 승우 조건 · 넘으면 사 2,158,000 · 거래량 ×1.2 · 눌리면 2,120,000 · 남은 12분');
  const x = W.awOf({ amOn: [amX({ live: false, w: { ...amX().w, g: '7' } })] }, T0)[0];
  assert.match(W.awText(x, T0), /^👔 🧱 다인 매도벽 조건 · 넘으면 사 .* · 👻 연습$/);
  const h = W.awHtml([e], T0); assert.match(h, /class="row aw"/); assert.match(h, /이더리움/); assert.match(h, /2,158,000원/);
  assert.equal(W.awHtml([e], T0 + 13 * MIN), ''); // 끝나면 목록에서 빠짐
  assert.match(W.awHtml([{ ...e, n: '<i>' }], T0), /&lt;i&gt;/); assert.doesNotMatch(W.awHtml([{ ...e, n: '<i>' }], T0), /<i>/);
});

test('서버→폰 같은 줄 · 크기 제한 · 이상한 값 버림', () => {
  const r = W.awOf(eng(), T0), back = W.awIn(JSON.parse(JSON.stringify(r)));
  assert.deepEqual(back, r);
  assert.ok(JSON.stringify(r).length <= W.AW.maxB);
  const many = { amOn: Array.from({ length: 20 }, (_, i) => amX({ m: `KRW-A${i}`, n: '긴이름'.repeat(10), w: { brk: 123456789.123, sup: 123456000, until: T0 + (i + 1) * MIN } })) };
  const m = W.awOf(many, T0); assert.ok(m.length <= W.AW.max); assert.ok(JSON.stringify(m).length <= W.AW.maxB);
  assert.equal(W.awIn(null), null);
  assert.deepEqual(W.awIn([{ m: 'BAD', a: 1, u: 5 }, { m: 'KRW-OK', u: T0 }, { m: 'KRW-OK', a: 'x', b: -1, u: T0 }]), []);
  // stSlice 에 aw · 보기만 (wt 대기 작전은 그대로)
  const out = SH.stSlice({ st: { positions: [], day: {}, waits: [] }, cfg: { mode: 'dry' }, equity: () => 0, ...eng() }, { trades: [], now: T0 });
  assert.deepEqual(out.amw, r); assert.deepEqual(out.wt, []); assert.equal(out.aw, undefined); // aw 는 🧾 비용 요약 칸
  const v = read('app/js/viewer.js'); assert.match(v, /st\.awView = awIn\(M\.amw\)/);
});

test('차트: 칩 "승우 조건" · 선 넘으면 사/눌리면 · 보유 코인이면 칩 없음', () => {
  const r = W.awOf(eng(), T0);
  const c = W.awChip(CH.chartCoins({ positions: [{ market: 'KRW-XRP' }], watch: { coins: [{ m: 'KRW-S1' }, { m: 'KRW-S2' }] } }, { board: [{ market: 'KRW-SOL', name: '솔라나' }] }, null, Infinity, [], T0), r, Infinity, null, T0);
  assert.equal(c.find(x => x.market === 'KRW-ETH')?.tag, '승우 조건');
  assert.equal(c.find(x => x.market === 'KRW-XRP')?.tag, '보유'); assert.equal(c.find(x => x.market === 'KRW-XRP')?.w, undefined);
  assert.equal(c.find(x => x.market === 'KRW-SOL')?.w, '승우 조건'); // 후보 칩에 덧붙임
  assert.ok(c.findIndex(x => x.market === 'KRW-ETH') < c.findIndex(x => x.market === 'KRW-SOL')); // 후보 앞
  const c7 = W.awChip(CH.chartCoins({ positions: [], watch: { coins: [{ m: 'KRW-S1' }, { m: 'KRW-S2' }, { m: 'KRW-S3' }] } }, { board: [] }, null, 7, [], T0), r, 7, null, T0);
  assert.ok(c7.length <= 7); assert.ok(c7.some(x => x.market === 'KRW-ETH')); // SIM 이 먼저 빠짐
  const L = W.awLines(r, 'KRW-ETH', T0);
  assert.deepEqual(L.map(x => x[0]), [2158000, 2120000]); assert.match(L[0][2], /👔 넘으면 사/);
  assert.deepEqual(W.awLines(r, 'KRW-ETH', T0 + 20 * MIN), []);
  const ch = read('app/js/chart.js'); assert.match(ch, /if \(!pos && !lots && Array\.isArray\(extra\.aw\)\) L3\.push/);
  const mn = read('app/js/main.js'); assert.match(mn, /awHtml\(awNow\(\)/); assert.match(mn, /awChip\(wbChip\(chartCoins\(engine\.st/); assert.match(mn, /aw: pos \? \[\] : awLines\(awNow\(\), m\)/);
});

test('막힌 이유: buyStep 안 propose 가 막히면 GUARD 말 → meetOut.ko → 카드 관문 글', async () => {
  const said = [];
  class E {
    constructor() { this.ui = { say: (w, t) => said.push([w, t]) }; this.st = {}; }
    async propose(res) {
      this.ui.say('GUARD', '다른 코인 KRW-ZZZ 이야기'); // 남의 말
      if (res.market === 'KRW-BTC') { this.ui.say('GUARD', '➕ 비트코인: 🎯 유진 기술 · 슈퍼트렌드 전환 보유라 회의가 더 사지 않습니다 (그 길의 매도 규칙·성적 따로).'); return 'block'; }
      return 'buy';
    }
    async buyStep(res) { const out = await this.propose(res); this.meetOut = { at: T0, m: res.market, r: out }; return out; }
  }
  W.wnInstall(E); W.wnInstall(E); // 두 번 붙여도 한 번
  const e = new E();
  assert.equal(await e.buyStep({ market: 'KRW-BTC', name: '비트코인' }), 'block'); // 매매 결과 그대로
  assert.equal(e.meetOut.ko, '🎯 유진 기술 · 슈퍼트렌드 전환 보유라 회의가 더 사지 않습니다');
  assert.equal(said.length, 2); // 말은 그대로 나감
  assert.equal(await e.buyStep({ market: 'KRW-ETH', name: '이더리움' }), 'buy');
  assert.equal(e.meetOut.ko, undefined); // 산 것엔 안 붙임
  // buyStep 밖 propose 는 엿듣지 않음
  assert.equal(await e.propose({ market: 'KRW-BTC', name: '비트코인' }), 'block');
  // 카드: '이유 기록 없음 (block)' 대신
  const row = { m: 'KRW-BTC', o: 'B', st: 5, w: 'x' };
  assert.match(WN.whyText(row, { at: T0, m: 'KRW-BTC', r: 'block', ko: '🎯 유진 기술 · 슈퍼트렌드 전환 보유라 회의가 더 사지 않습니다' }, T0 - 1), /관문: 🎯 유진 기술/);
  const c = CN.cnClean({ rows: [], out: { at: T0, r: 'block', ko: 'ㄱ'.repeat(70) } }); assert.equal(c.out.ko.length, 70); // 카드 기록이 이유를 안 자름
  const mn = read('app/js/main.js'); assert.match(mn, /ko: o\.ko \|\| ko\(o\.r \?\? o\.reason\)/);
  assert.match(read('app/js/simpass.js'), /amwait\.js'\)\.then\(m => m\.wnInstall\(Engine\)\)/);
});

test('wnPick·wnShort·wnAttach', () => {
  assert.equal(W.wnPick(['매수 제안을 막았습니다: 오늘 매수 한도(5회)'], { market: 'KRW-A', name: '에이' }), '오늘 매수 한도');
  assert.equal(W.wnPick([], {}), '');
  const mo = { m: 'KRW-A', r: 'block', m0: 'KRW-B', r0: 'conf', x: [{ m: 'KRW-C', r: 'buy' }] };
  W.wnAttach(mo, { 'KRW-A': 'a', 'KRW-B': 'b', 'KRW-C': 'c' });
  assert.equal(mo.ko, 'a'); assert.equal(mo.ko0, 'b'); assert.equal(mo.x[0].ko, undefined);
  assert.equal(W.wnShort('x'.repeat(200)).length, W.AW.koN);
});

test('pinned 파일 안 바꿈 · README', () => {
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js']) assert.doesNotMatch(read('app/js/' + f), /amwait|v228\.127/);
  assert.match(read('app/README.md'), /## v228\.127 ⏳ 승우 조건 주문도 대기 목록에 · 막힌 이유 보이기/);
});
