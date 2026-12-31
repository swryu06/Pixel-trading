// 📈 v228.182 코인 작은 차트 창에 미국 주식 (200일선 · 배지 · ▲▼ · 시세 길 · 비밀 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const C = await import('../../app/js/stkchart.js');
const L = await import('../../app/js/stocklivectl.js');
const rd = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

const day = i => { const d = new Date(Date.UTC(2025, 0, 1) + i * 864e5); return d.toISOString().slice(0, 10); };
const mk = (n, f = i => 100 + i, adj = 1) => Array.from({ length: n }, (_, i) => { const c = f(i); return { d: day(i), t: 0, o: c - 0.5, h: c + 1, l: c - 1, c, ac: c * adj, v: 1 }; });

test('200일선: 수정 종가 평균 · 앞 199개는 없음 · 종가 눈금으로 옮김', () => {
  const b = mk(205), ln = C.smaLine(b);
  assert.equal(ln.length, 205); assert.equal(ln[198], null); assert.ok(ln[199]);
  assert.equal(ln[199].adj, (100 + 299) / 2); // 100..299 평균
  assert.equal(ln[204].adj, (105 + 304) / 2);
  const half = C.smaLine(mk(205, i => 100 + i, 0.5));
  assert.equal(half[204].adj, (105 + 304) / 4); assert.equal(half[204].px, (105 + 304) / 2, '수정 종가 선을 종가 눈금으로');
  assert.deepEqual(C.smaLine([]), []); assert.deepEqual(C.smaLine(null), []);
});

test('배지: 위/아래 % · 같으면 위 · NVDL·TSLL 은 SPXL 기준 · 모자라면 없음', () => {
  const up = C.stkBadge('VOO', mk(210));
  assert.equal(up.up, true); assert.equal(up.ref, 'VOO'); assert.match(up.text, /^200일선 위 \+/);
  const dn = C.stkBadge('TQQQ', mk(210, i => 400 - i));
  assert.equal(dn.up, false); assert.match(dn.text, /^200일선 아래 −/);
  const flat = C.stkBadge('SPXL', mk(200, () => 50)); assert.equal(flat.up, true, '같으면 위 (엔진 gte)'); assert.equal(flat.pct, 0);
  const nv = C.stkBadge('NVDL', mk(50, i => 999 - i), mk(210));
  assert.equal(nv.ref, 'SPXL'); assert.equal(nv.up, true); assert.match(nv.text, /^SPXL 200일선 위/);
  assert.equal(C.stkBadge('NVDL', mk(210), null), null, 'SPXL 일봉 없으면 배지 없음');
  assert.equal(C.stkBadge('VOO', mk(150)), null);
  assert.match(C.stkTitle('NVDL'), /SPXL/); assert.doesNotMatch(C.stkTitle('VOO'), /SPXL/);
});

test('표시: 장부 거래 → 봉 자리 (그 날 · 없으면 다음 장 날 · 범위 밖·다른 종목 버림 · 같은 자리 하나)', () => {
  const b = mk(10).filter((_, i) => i !== 3); // day(3) 휴장
  const m = C.stkMarks([[day(1), 'VOO', 'b'], [day(3), 'VOO', 's'], [day(1), 'VOO', 'b'], [day(2), 'SPXL', 'b'], ['2020-01-01', 'VOO', 'b'], [day(30), 'VOO', 's'], ['x', 'VOO', 'b']], 'VOO', b);
  assert.deepEqual(m, [{ i: 1, side: 'b' }, { i: 3, side: 's' }]);
  assert.deepEqual(C.stkMarks(null, 'VOO', b), []);
  // 장부 거래 모양 (모의 · 실전 · 예전 v1 은 종목 없음 → SPXL)
  const tr = [{ d: day(1), sym: 'VOO', side: 'buy', qty: 3, px: 500, id: 'k' }, { d: day(2), side: 'sell' }, { d: 'bad', sym: 'VOO', side: 'buy' }, { d: day(2), sym: 'voo<', side: 'buy' }];
  assert.deepEqual(C.marksOf(tr), [[day(1), 'VOO', 'b'], [day(2), 'SPXL', 's']]);
  assert.deepEqual(L.mkOut({ trades: tr }), [[day(1), 'VOO', 'b'], [day(2), 'SPXL', 's']]);
});

test('서버 상태 sl.mk: 날짜·종목·사고팖만 (값·수량·주문 번호·비밀 없음 · 최근 40)', () => {
  const many = Array.from({ length: 60 }, (_, i) => [day(i), 'SPXL', i % 2 ? 's' : 'b']);
  const v = L.slIn({ on: false, mk: [...many, [day(1), 'VOO', 'b', 'SECRET'], ['2025-01-01', 'TOKEN-ABCDEFG', 'b'], { d: 1 }, [day(2), 'VOO', 'x']] });
  assert.ok(v.mk.length <= L.MK_MAX); assert.ok(v.mk.every(x => x.length === 3 && /^\d{4}-\d{2}-\d{2}$/.test(x[0]) && /^[A-Z]{1,6}$/.test(x[1]) && /^[bs]$/.test(x[2])));
  assert.ok(!JSON.stringify(v).includes('SECRET')); assert.ok(!JSON.stringify(v).includes('TOKEN'));
  assert.deepEqual(L.slIn({ on: true }).mk, [], '예전 서버면 빈 줄');
  assert.ok(JSON.stringify(L.mkOut({ trades: Array.from({ length: 200 }, (_, i) => ({ d: day(i), sym: 'VOO', side: 'buy', px: 1, qty: 1 })) })).length < 1200, '작게');
});

test('종목 고르기: 기본 4 · TSLL 은 장부가 쓸 때만', () => {
  assert.deepEqual(C.stkSyms(), ['VOO', 'SPXL', 'TQQQ', 'NVDL']);
  assert.deepEqual(C.stkSyms({ need: ['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL'] }).at(-1), 'TSLL');
  assert.deepEqual(C.stkSyms({ marks: [[day(1), 'TSLL', 'b']] }).at(-1), 'TSLL');
});

test('시세 길: 엔진 일봉 먼저 → 전달 서버 /yahoo/chart (GET · 키 머리글 · 30분 기억) → 실패면 옛 것', async () => {
  let t = 1e9, calls = [];
  const yj = { chart: { result: [{ timestamp: [Date.UTC(2025, 0, 6, 15) / 1e3, Date.UTC(2025, 0, 7, 15) / 1e3], indicators: { quote: [{ open: [1, 2], high: [2, 3], low: [0.5, 1], close: [1.5, 2.5], volume: [1, 1] }], adjclose: [{ adjclose: [1.5, 2.5] }] } }] } };
  let fail = false;
  const fetchImpl = async (url, o) => { calls.push({ url, o }); if (fail) return { ok: false, status: 500 }; return { ok: true, status: 200, json: async () => yj }; };
  let local = null;
  const S = C.makeStkSource({ local: () => local, base: () => 'http://1.2.3.4:8080', key: () => 'rk', fetchImpl, now: () => t });
  local = mk(5); let r = await S.get('VOO'); assert.equal(r.src, 'engine'); assert.equal(calls.length, 0, '엔진 일봉이면 요청 없음');
  local = null; r = await S.get('VOO'); assert.equal(r.src, 'relay'); assert.equal(r.bars.length, 2);
  assert.equal(calls[0].url, 'http://1.2.3.4:8080/yahoo/chart/VOO'); assert.equal(calls[0].o.method, 'GET'); assert.equal(calls[0].o.headers['x-relay-key'], 'rk'); assert.equal(calls[0].o.credentials, 'omit');
  t += 10 * 60e3; await S.get('VOO'); assert.equal(calls.length, 1, '30분 기억');
  t += 31 * 60e3; fail = true; r = await S.get('VOO'); assert.equal(calls.length, 2); assert.equal(r.stale, true); assert.equal(r.bars.length, 2, '실패면 옛 것');
  r = await S.get('SPXL'); assert.equal(r.bars, null); assert.match(r.err, /500/);
  r = await S.get('AAPL'); assert.equal(r.bars, null); assert.equal(calls.length, 3, '목록 밖 종목은 요청 안 함');
  const N = C.makeStkSource({ base: () => '', fetchImpl }); r = await N.get('VOO'); assert.equal(r.bars, null); assert.match(r.err, /고정 IP/);
});

test('비밀 없음 · 새 주소 없음 · 화면 연결 · 코인 그대로', () => {
  const src = rd('../../app/js/stkchart.js');
  assert.doesNotMatch(src, /tossKey|tossRun|appSecret|Authorization|Bearer|localStorage|https?:\/\//i);
  assert.match(src, /YH_PATH\.chart/);
  const html = rd('../../app/index.html');
  assert.match(html, /<select id="cc-sym"/); assert.match(html, /data-u="15">15분<\/button><button type="button" data-u="60" class="on">1시간<\/button><button type="button" data-u="day">1일/);
  const fl = rd('../../app/js/floor.js');
  assert.match(fl, /if \(!ss\) \$\('#cc-title'\)\.textContent = `빗썸 \$\{sym\}\/KRW`/); assert.match(fl, /if \(!ss\) drawMini/);
  const main = rd('../../app/js/main.js');
  assert.match(main, /stk: stkChartIn\(\)/); assert.match(main, /barsOf/);
  assert.match(rd('../../app/sw.js'), /'js\/stkchart\.js'/);
  assert.match(rd('../../app/README.md'), /## v228\.182 📈 코인 작은 차트 창에 미국 주식/);
});

test('그리기: 가짜 캔버스에서 안 터짐 (봉 · 선 · 빈 것 · 오류)', () => {
  const ops = [];
  const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 20 }) : (...a) => ops.push(k)), set: (o, k, v) => { o[k] = v; return true; } });
  const cv = { clientWidth: 200, clientHeight: 92, getContext: () => g };
  const b = mk(260);
  C.drawStk(cv, { bars: b, n: 63, badge: C.stkBadge('VOO', b), marks: C.stkMarks([[b[250].d, 'VOO', 'b'], [b[255].d, 'VOO', 's']], 'VOO', b) }, 2);
  assert.ok(ops.includes('fillRect') && ops.includes('fill'));
  ops.length = 0; C.drawStk(cv, { bars: b, n: 0 }, 1); assert.ok(!ops.includes('fillRect'), '전체는 종가 선');
  C.drawStk(cv, { bars: [], err: '시세 응답 500' }, 1); assert.match(g.fillStyle, /#/);
});
