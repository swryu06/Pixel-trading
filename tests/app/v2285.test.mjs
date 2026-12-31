// ☁️ v228.5 서버 모드: 서버 대기 작전 · 합의 카드·마지막 회의 줄을 폰 차트 탭 대기 목록·차트 선에 (보기만)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const fs = await import('node:fs');

test('서버: 대기 작전을 짧게 (화면에 쓰는 것만 · 최대 10 · 이상한 것 뺌)', () => {
  const now = Date.now();
  const ws = [{ market: 'KRW-ETH', name: '이더리움', entry: 2155150, kind: 'breakout', upPct: 0.29, by: 'TRADER', expiresAt: now + 30 * 60e3, secret: 'x', risk: { a: 1 } },
    { market: 'bad', entry: 1 }, { market: 'KRW-XRP', entry: 0 }, { market: 'KRW-SOL', name: '솔라나', entry: 200000, scalp: true, dropPct: 0.5, by: 'DESK', expiresAt: now + 5e3 }];
  const o = H.waitsOf(ws);
  assert.deepEqual(o.map(w => w.market), ['KRW-ETH', 'KRW-SOL']);
  assert.deepEqual(Object.keys(o[0]).sort(), ['by', 'dropPct', 'end', 'entry', 'expiresAt', 'kind', 'market', 'name', 'scalp', 'upPct']); // 📈 v228.14 end: 끝나는 시각
  assert.equal(o[0].end, ws[0].expiresAt);
  assert.equal(o[1].kind, 'dip');
  assert.equal(H.waitsOf(Array.from({ length: 20 }, (_, i) => ({ market: 'KRW-A' + i, entry: 1 }))).length, 10);
  assert.deepEqual(H.waitsOf(null), []);
  const sl = H.stSlice({ st: { positions: [], waits: ws, day: {} }, cfg: { mode: 'live' } });
  assert.equal(sl.wt.length, 2);
});

test('폰: 서버 대기 작전을 엔진 대기 목록으로 (끝난 것 뺌 · 결재 대기는 안 보냄)', () => {
  const now = Date.now();
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, waits: [{ market: 'KRW-OLD', entry: 1 }] }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-3', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true });
  v.V.on = true;
  v.frame({ t: 'snap', q: 1, d: { pos: [], run: { on: true }, day: {}, wt: [{ market: 'KRW-ETH', name: '이더리움', entry: 2155150, kind: 'breakout', upPct: 0.29, expiresAt: now + 60e3 }, { market: 'KRW-OLD', entry: 5, expiresAt: now - 1 }] } });
  assert.deepEqual(engine.st.waits.map(w => w.market), ['KRW-ETH']);
  assert.equal(engine.st.waits[0].srv, true);
  assert.equal(engine.st.pending, null);
  v.frame({ t: 'st', d: { wt: [] } });
  assert.deepEqual(engine.st.waits, []);
  assert.match(fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /^const V = 'pt-v228\.228';$/m);
});

test('☁️ v228.5 합의 카드: 크면 아래 후보부터 줄여 보냄 · snap 에 마지막 합의·회의 결과 · 폰 판정 줄은 더 새 것만', async () => {
  const now = Date.now();
  const rows = Array.from({ length: 20 }, (_, i) => ({ m: 'KRW-C' + i, nm: '코인' + i + 'ㅋ'.repeat(300), ev: 0.1 * i, k: i % 6, n: 6 }));
  const c = H.cnLite({ at: now, rows, none: ['A'], wv: 1 });
  assert.ok(c && c.rows.length > 0 && JSON.stringify(c).length <= H.EMIT.cnAllMax);
  assert.equal(H.cnLite(null), null);
  const sent = [], office = { meet: null, stage: { n: '', s: -1 }, busy: new Set(), sell: false };
  const ui = { consensusAll() {}, meetEnd() {} };
  H.wrapUi(ui, e => sent.push(e), { now: () => now, office, cnt: [] });
  ui.consensusAll({ at: now - 1000, rows: rows.slice(0, 3).map(r => ({ ...r, nm: 'x' })), none: [], wv: 1 });
  assert.equal(sent.at(-1).d.f, 'consensusAll'); assert.equal(sent.at(-1).d.a[0].rows.length, 3);
  ui.meetEnd({ at: now, r: 'insp' });
  assert.deepEqual(office.lo, { at: now, r: 'insp' });
  assert.equal(office.cn.out.r, 'insp');
  const J = await import('../../app/js/journal.js');
  assert.equal(J.seeOutcome(now + 5, 'buy'), true);
  assert.equal(J.lastOutcome().reason, 'buy');
  assert.equal(J.seeOutcome(now - 999999, 'insp'), false, '옛 것은 안 덮음');
  const m = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /if \(o && S\.srvView\?\.\(\)\) J\.seeOutcome/);
  assert.match(fs.readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8'), /if \(o\.cn\) callUi\('consensusAll', \[o\.cn\]\)/);
});
