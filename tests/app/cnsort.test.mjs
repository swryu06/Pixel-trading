import test from 'node:test';
import assert from 'node:assert/strict';
import { cnRows, cnClean, cnCmp } from '../../app/js/cncard.js';

const cns = new Map([
  ['KRW-NEAR', { k: 3, n: 7, ev: -0.30 }],
  ['KRW-ETH', { k: 3, n: 7, ev: -0.36 }],
  ['KRW-ETC', { k: 2, n: 7, ev: -0.35 }],
  ['KRW-BTC', { k: 1, n: 7, ev: -0.20 }],
]);
const board = [
  { market: 'KRW-NEAR', name: '니어', total: 0.41 },
  { market: 'KRW-ETH', name: '이더리움', total: 2 },
  { market: 'KRW-ETC', name: '이더가스', total: -0.5 },
  { market: 'KRW-BTC', name: '비트코인', total: 0.5 },
];

test('🤝 v228.17 합의 순서: 찬성 수 → 점수 → 기대 수익 (같은 3/7이면 점수 높은 이더리움이 1등)', () => {
  const d = cnRows(board, cns, { at: 1 });
  assert.deepEqual(d.rows.map(r => r.nm), ['이더리움', '니어', '이더가스', '비트코인']);
  assert.deepEqual(cnClean(JSON.parse(JSON.stringify(d))).rows.map(r => r.nm), ['이더리움', '니어', '이더가스', '비트코인']);
});

test('🤝 v228.17 점수 같거나 없으면 기대 수익 순 · 점수 없는 옛 기록은 뒤', () => {
  assert.ok(cnCmp({ k: 3, t: 1, ev: -0.1 }, { k: 3, t: 1, ev: -0.3 }) < 0);
  assert.ok(cnCmp({ k: 3, ev: 0.5 }, { k: 3, t: -2, ev: -0.3 }) > 0);
  assert.ok(cnCmp({ k: 2, t: 9, ev: 1 }, { k: 3, t: -9, ev: -1 }) > 0);
});

import { setupCnCard } from '../../app/js/cncard.js';
import { planBacklog } from '../../app/js/srvlink.js';
import { readFileSync } from 'node:fs';
const row = m => ({ m, nm: m, k: 3, n: 7, ev: -0.3 });

test('🤝 v228.17 카드: 예전 회의 합의가 늦게 와도 지금 것을 안 덮음 · 같은 회의 끝난 것(wv)은 처음 것으로 안 되돌림', () => {
  const st = new Map(), S = { load: (k, d) => (st.has(k) ? st.get(k) : d), save: (k, v) => st.set(k, v) };
  const c = setupCnCard({ $: () => null, S });
  c.set({ at: 2000, rows: [row('KRW-NEW')], none: [] });
  c.set({ at: 1000, rows: [row('KRW-OLD')], none: [] });
  assert.equal(c.get().rows[0].m, 'KRW-NEW');
  c.set({ at: 2000, rows: [row('KRW-NEW'), row('KRW-B')], none: [], wv: 1 });
  assert.equal(c.get().rows.length, 2); assert.equal(c.get().wv, 1);
  c.set({ at: 2000, rows: [row('KRW-NEW')], none: [] });
  assert.equal(c.get().rows.length, 2, '끝난 것 그대로');
  c.set({ at: 3000, rows: [row('KRW-NEXT')], none: [] });
  assert.equal(c.get().rows[0].m, 'KRW-NEXT', '다음 회의는 바로');
});

test('🤝 v228.17 오래 끊겼다 다시 이어도 마지막 합의 카드는 보여 줌 (long 계획)', () => {
  const now = 1e9, fr = [];
  for (let i = 0; i < 30; i++) fr.push({ t: 'ui', at: now - 600e3 + i * 1000, d: { f: 'say', a: ['SIM', 'x'] } });
  fr.push({ t: 'ui', at: now - 500e3, d: { f: 'consensusAll', a: [{ at: 1, rows: [], none: [] }] } });
  fr.push({ t: 'ui', at: now - 400e3, d: { f: 'consensusAll', a: [{ at: 2, rows: [], none: [] }] } });
  const p = planBacklog(fr, { now, connectAt: now });
  assert.equal(p.mode, 'long');
  const cs = p.office.filter(f => f.d.f === 'consensusAll');
  assert.equal(cs.length, 1); assert.equal(cs[0].d.a[0].at, 2);
});

test('🤝 v228.17 서버는 합의 카드를 st 로도 따로 보냄 · 폰은 st 의 cn 을 카드로', () => {
  const h = readFileSync(new URL('../../app/js/srvhost.js', import.meta.url), 'utf8'), v = readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
  assert.match(h, /if \(tap\.office\.cn\) sl\.cn = tap\.office\.cn;/);
  assert.match(h, /const cn = d\.cn; delete d\.cn;/);
  assert.match(h, /if \(cn\) emit\(\{ t: 'st', d: \{ cn \} \}\);/);
  assert.match(v, /if \(d\.cn\) callUi\('consensusAll', \[d\.cn\]\);/);
});
