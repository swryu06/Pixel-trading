// 📈 차트 정리: 봉 순서·중복, 매매 표시, 보던 코인 유지
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanBars, tradeMarks, barSec, kstSec, chartCoins, sma } from '../../app/js/chart.js';

const bar = (t, c = 100) => ({ t, open: c, high: c + 1, low: c - 1, close: c, value: 1 });

test('cleanBars: 시간 순서대로, 같은 시각은 마지막 것, 숫자 아닌 봉은 버림', () => {
  const cs = cleanBars([bar('2026-12-19T10:05:00', 2), bar('2026-12-19T10:00:00', 1), bar('2026-12-19T10:05:00', 3), { ...bar('2026-12-19T10:10:00'), close: NaN }]);
  assert.deepEqual(cs.map(c => c.close), [1, 3]);
});

test('barSec: 실제 시각 → 한국 시각 봉 시작', () => {
  const ms = Date.parse('2026-12-19T01:07:30Z'); // 한국 10:07:30
  assert.equal(barSec(ms, 5), kstSec('2026-12-19T10:05:00'));
  assert.equal(barSec(ms, 60), kstSec('2026-12-19T10:00:00'));
});

test('tradeMarks: 이 코인의 매수▲·매도▼ (봉 범위 안만, 수익 초록·손실 빨강)', () => {
  const at = '2026-12-19T01:30:00Z'; // 한국 10:30 매도, 20분 보유 → 10:10 매수
  const tr = [{ market: 'KRW-A', at, holdMin: 20, pnl: 500, pct: 0.8 }, { market: 'KRW-B', at, holdMin: 5, pnl: -1, pct: -1 }];
  const ms = tradeMarks(tr, 'KRW-A', 5, kstSec('2026-12-19T09:00:00'), kstSec('2026-12-19T11:00:00'), 'G', 'R');
  assert.equal(ms.length, 2);
  assert.equal(ms[0].time, kstSec('2026-12-19T10:10:00')); assert.equal(ms[0].text, '매수');
  assert.equal(ms[1].time, kstSec('2026-12-19T10:30:00')); assert.equal(ms[1].color, 'G'); assert.equal(ms[1].text, '+0.8%');
  assert.equal(tradeMarks(tr, 'KRW-A', 5, kstSec('2026-12-19T11:00:00'), kstSec('2026-12-19T12:00:00')).length, 0);
});

test('chartCoins: 보던 코인은 후보에서 빠져도 목록에 남김 · 대기 작전 코인도 보임', () => {
  const st = { positions: [], waits: [{ market: 'KRW-W', name: '대기코인', entry: 1 }] };
  const c = chartCoins(st, { board: [] }, { market: 'KRW-OLD', name: '예전후보' });
  assert.ok(c.some(x => x.market === 'KRW-OLD'));
  assert.equal(c.find(x => x.market === 'KRW-W').tag, '눌림 대기'); // 📈 v228.9 눌림 / 반등 으로 나눔
});

test('tradeMarks: 지금 보유 중인 코인은 산 시점에 "매수 (보유 중)" 화살표', () => {
  const t0 = kstSec('2026-12-19T09:00:00'), t1 = kstSec('2026-12-19T11:00:00');
  const at = Date.parse('2026-12-19T10:07:00+09:00');
  const ms = tradeMarks([], 'KRW-A', 5, t0, t1, 'G', 'R', [{ market: 'KRW-A', openedAt: at }, { market: 'KRW-B', openedAt: at }]);
  assert.equal(ms.length, 1); assert.equal(ms[0].text, '매수 (보유 중)'); assert.equal(ms[0].time, barSec(at, 5)); assert.equal(ms[0].shape, 'arrowUp');
  assert.equal(tradeMarks([], 'KRW-A', 5, t0, t1, 'G', 'R', [{ market: 'KRW-A', openedAt: Date.parse('2026-12-19T12:00:00+09:00') }]).length, 0, '봉 범위 밖은 안 그림');
});

test('sma: MA50 같은 단순 이동평균 (앞쪽은 값 없음)', () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
});

// 📊 보조 지표: 스퀴즈 막대 · 압축 배경 · 박스 선 · 신호 점
import { indicatorData, IND, IND_DEF } from '../../app/js/chart.js';
test('indicatorData: 봉마다 막대·배경 (값 없으면 빈칸), 박스는 12봉부터, 신호는 마감 봉만', () => {
  const cs = [];
  for (let i = 0; i < 40; i++) { const c = 60 + i; cs.push({ t: `2026-12-19T09:${String(i).padStart(2, '0')}:00`, open: c, high: c * 1.002, low: c * 0.998, close: c, value: 1e6 }); }
  for (let i = 0; i < 30; i++) { const c = 100 + (i % 2 ? 0.02 : -0.02); cs.push({ t: `2026-12-19T10:${String(i).padStart(2, '0')}:00`, open: c, high: c * 1.006, low: c * 0.994, close: c, value: 1e6 }); }
  for (let i = 0; i < 6; i++) { const c = 100 * 1.01 ** (i + 1); cs.push({ t: `2026-12-19T10:${String(30 + i).padStart(2, '0')}:00`, open: c, high: c * 1.003, low: c * 0.997, close: c, value: 3e6 }); }
  const d = indicatorData(cs, '#ff0000', '#0000ff');
  assert.equal(d.sq.length, cs.length); assert.equal(d.zone.length, cs.length);
  assert.equal(d.sq[0].value, undefined); // 앞쪽은 빈칸
  assert.ok(d.zone.some(z => z.value === 1)); // 횡보 구간은 노란 배경
  assert.ok(d.sq.at(-1).value > 0 && d.sq.at(-1).color === '#ff0000'); // 위로 힘 붙는 중 → 진한 빨강
  assert.equal(d.hi.length, cs.length - 12);
  assert.ok(d.sig.some(m => m.text === '🗜') && d.sig.some(m => m.text === '⚡'));
  assert.ok(d.sig.every(m => m.time < kstSec(cs.at(-1).t))); // 진행 중인 마지막 봉엔 신호 없음
  for (let i = 1; i < d.sq.length; i++) assert.ok(kstSec(cs[i].t) > kstSec(cs[i - 1].t));
  assert.deepEqual(IND.map(x => x[0]), Object.keys(IND_DEF));
});
