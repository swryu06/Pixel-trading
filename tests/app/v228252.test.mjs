// v228.252 🗳 찬성 새 규칙: 헌재 0점 거절 · 재윤·하준 1표 · 30건 점검
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'on' }, G = { DIANA: 1, TAPE: 1, TC: 1, LEVI: 1 };
const sign = (parts = G, o = {}, io = {}) => K.ksSign({ cfg: ON, hk: { verdict: 'approve', mc: { verdict: 'PASS', why: [] } }, pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {} }, row: { cnK: Object.values(parts).filter(x => x > 0).length, parts }, score: 3, need: 1.25, conf: 50, J: { F: { spread: 0.1 } }, ...o }, { bad: () => [], held: async () => ({ n: 0, names: [] }), ...io });
test('헌재 0점은 거절 · +나 −면 통과 · 끄면 예전대로 · 점수를 못 받은 작전은 안 막음', async () => {
  const P = { DIANA: 1, NOVA: 1, TC: 1, VIBE: 1 }; let r = await sign({ ...P, LEVI: 0 }); assert.equal(r.log.ok, 0); assert.equal(r.log.k, 1); assert.match(r.log.w, /헌재 0점/); assert.match(r.a.summary, /2합의 ❌/); assert.equal((await sign(P)).log.ok, 0);
  assert.equal((await sign({ ...P, LEVI: 0.5 })).log.ok, 1); assert.equal((await sign({ ...P, LEVI: -1 })).log.ok, 1);
  r = await sign({ ...P, LEVI: 0 }, { cfg: { ...ON, ksVote: 'off' } }); assert.equal(r.log.ok, 1); assert.equal(r.log.k, undefined); assert.equal((await sign(G, { row: { cnK: 4 } })).log.ok, 1);
  assert.equal(S.DEFAULT_SETTINGS.ksVote, 'on'); assert.equal(K.kvOn({ ...ON, aceSign: 'haiku' }), false);
});
test('재윤·하준 둘 다 + 면 1표 · 평균만큼만 점수 · 한 명만 + 면 그대로', async () => {
  let r = await sign({ ...G, DIANA: 2 }); assert.equal(r.log.b, 3); assert.equal(r.log.a, 1.5); assert.equal(r.log.ok, 1);
  r = await sign({ DIANA: 1, TAPE: 1, LEVI: 1 }); assert.equal(r.log.ok, 0); assert.match(r.log.w, /찬성 2명뿐 · 재윤·하준은 1표/); assert.equal(r.log.k, 1);
  r = await sign({ ...G, DIANA: 2, TAPE: 2 }); assert.equal(r.log.ok, 0); assert.match(r.log.w, /점수 1 < 기준 1\.25/);
  r = await sign({ ...G, DIANA: -1, VIBE: 1 }); assert.equal(r.log.a, 3); assert.equal(r.log.b, 4);
  assert.equal(K.oneVote({ parts: { DIANA: 1, TAPE: 2 } }, ['TAPE']), 1.2); assert.equal(K.oneVote({ parts: { DIANA: 1, TAPE: 2 } }, [], () => 0.5), 0.75);
});
test('예전 규칙으로도 안 살 것은 비교(k)에 안 넣음 · 다른 안전 규칙이 막아도 뺌', async () => {
  const L0 = { DIANA: 1, NOVA: 1, TC: 1, LEVI: 0 }; assert.equal((await sign(L0, { score: 1 })).log.k, undefined); assert.equal((await sign(L0, {}, { held: async () => ({ n: 2, names: ['B', 'C'] }) })).log.k, undefined); assert.equal((await sign(L0, { pick: { market: 'KRW-A', ticker: { price: 1 }, sf: { ret30m: 2 } } })).log.k, undefined);
  mem.clear(); K.ksNote(await sign(), '큰 악재', 1); assert.equal(K.ksBook().rows[0].k, 0);
});
const row = (ok, y, t = 2e12) => ({ t, ok, k: 1, y, m: 'KRW-A', w: '', g: '111' });
test('30건 점검: 나쁘면 한 번 알림 + 표시 · 좋으면 조용 · 설정은 안 바꿈 · 끄면 초기화', () => {
  const mk = (n, a, b) => [...Array(n)].map(() => row(1, a)).concat([...Array(9)].map(() => row(0, b))), go = (rows, cfg = ON) => { mem.clear(); S.save('aceSignLog', { on: 1, since: 1, kv: 1e12, kvs: 0, al: {}, rows }); S.save('journal', []); const sent = [], e = { cfg: { ...cfg }, polls: [], ui: { say: () => {} } }; K.ksTick(e, 3e12, { tg: t => sent.push(t) }); K.ksTick(e, 3e12 + 1e5, { tg: t => sent.push(t) }); return [sent, e]; };
  assert.equal(go(mk(29, -1, 1))[0].length, 0); assert.equal(go(mk(30, 0.1, -1))[0].length, 0); const [s, e] = go(mk(30, -1, 1)); assert.equal(s.length, 1); assert.match(s[0], /되돌리기 검토/); assert.equal(e.cfg.ksVote, 'on');
  assert.match(K.ksHtml({ n: 0 }, K.ksBook(), { on: true }), /⚠ 찬성 새 규칙 되돌리기 검토/); go(mk(30, -1, 1), { ...ON, ksVote: 'off' }); assert.equal(K.ksBook().kv, 0);
  assert.doesNotMatch(K.ksHtml({ n: 0 }, { rows: [], kv: 1, since: 1 }, { on: true }), /undefined|NaN|null/);
});
test('비교 줄은 500줄이 넘어도 남음', async () => { mem.clear(); S.save('aceSignLog', { on: 1, rows: [row(1, 1), ...[...Array(600)].map((_, i) => ({ t: i, ok: 0 }))] }); K.ksNote(await sign()); const R = K.ksBook().rows; assert.equal(R.length, 501); assert.equal(R[0].k, 1); });
test('설정 연결', () => { for (const [f, r] of [['app/index.html', /<select name="ksVote"><option value="on">/], ['app/js/main.js', /c\.ksVote = f\.elements\.ksVote/], ['app/js/settingsui.js', /ksVote: \['crew'/], ['app/js/proofboard.js', /'ksVote'/]]) assert.match(read(f), r, f); });
