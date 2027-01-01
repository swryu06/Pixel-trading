// v228.255 📖 AI 직원 매뉴얼 (기찬 · 영민 · 민호)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const X = await import('../../app/js/manuals.js'), S = await import('../../app/js/store.js'), N = await import('../../app/js/novagate.js'), A = await import('../../app/js/agents.js');
const file = f => readFileSync(new URL('../../manuals/' + f, import.meta.url), 'utf8');
const res = (t, ok = true) => ({ ok, text: async () => t });
const net = m => async u => { const f = u.split('/').pop(); if (m[f] instanceof Error) throw m[f]; return m[f] ?? res('', false); };

test('세 파일: 15줄 안 · 잘리는 줄 없음 · 제목과 안내는 안 보냄', () => {
  for (const f of Object.values(X.MN_FILE)) { const p = X.mnParse(file(f)); assert.ok(p, f); assert.equal(p.cut, 0, f); assert.ok(p.n <= 15); assert.doesNotMatch(p.text, /매뉴얼|<!--|^#/m); }
  assert.match(file('gichan.md'), /회고·요약.*'해킹'.*오탐/);
});
test('고치면 바로 바뀜 · 안 바뀌면 글자 하나까지 같음(캐시 그대로) · 바뀐 직원만 알림', async () => {
  X._mnReset(); const b = X.manualOf('NOVA'), v = X.manualOf('VIBE');
  let url = []; const r = await X.mnLoad({ fetchImpl: async u => { url.push(u); return net({ 'gichan.md': res('# 제목\n<!-- 안내 -->\n- 새 규칙 하나\n') })(u); } });
  assert.deepEqual(r, [{ who: 'NOVA', n: 1, cut: 0 }]); assert.equal(X.manualOf('NOVA'), '\n[기찬 매뉴얼]\n- 새 규칙 하나'); assert.equal(X.manualOf('VIBE'), v); assert.match(X.mnLine(r[0]), /기찬 매뉴얼을 새로 읽었어요 \(1줄/);
  assert.ok(url.every(u => /\/manuals\/\w+\.md$/.test(u) && !/\/app\//.test(u))); assert.deepEqual(await X.mnLoad({ fetchImpl: net({ 'gichan.md': res('- 새 규칙 하나') }) }), []); X._mnReset(); assert.equal(X.manualOf('NOVA'), b);
});
test('깨진 파일: 없음·빈 글·오류 페이지·끊김이면 지난 글 그대로 · 너무 길면 15줄까지', async () => {
  X._mnReset(); await X.mnLoad({ fetchImpl: net({ 'minho.md': res('- 좋은 글') }) }); const keep = X.manualOf('CONS');
  for (const x of [res('없음', false), res(''), res('# 제목만\n<!-- a'), res('<!DOCTYPE html><html>404'), new Error('끊김')]) { assert.deepEqual(await X.mnLoad({ fetchImpl: net({ 'minho.md': x }) }), []); assert.equal(X.manualOf('CONS'), keep); }
  const r = await X.mnLoad({ fetchImpl: net({ 'minho.md': res(Array.from({ length: 20 }, (_, i) => '- 줄' + i).join('\n')) }) }); assert.deepEqual([r[0].n, r[0].cut], [15, 5]); assert.match(X.mnLine(r[0]), /뒤 5줄은 뺐어요/);
  assert.equal(X.mnParse('- \u2063D\u2063x').text.includes('\u2063'), false); X._mnReset();
});
test('코드 직원은 매뉴얼 없음', () => { for (const w of ['ACE', 'BULL', 'BEAR', 'AGGR', 'NEUT', 'TARO']) assert.equal(X.manualOf(w), ''); });
test('기찬 매수 직전 점수: 고친 규칙이 바로 지시문에 · AI 1번 그대로 · 큰 악재 코드 차단은 매뉴얼과 상관없음', async () => {
  X._mnReset(); mem.clear(); N.ngReset(); const q = [], llm = { ask: async r => { q.push(r); return { json: { score: 0, view: '', evidence: [] }, usd: 0.0003 }; } }, cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp' };
  const P = c => ({ market: `KRW-${c}`, name: `코인${c}`, ticker: { price: 1000 } }), ps = [P('A'), P('B')], art = c => ({ market: `KRW-${c}`, name: c, news: { title: `코인${c} 대형 협력`, src: 't', pub: Date.now() } });
  await A.nova(llm, { cfg, snap: { picks: ps }, today: '2027-01-01', newsF: ps.map(p => p.market), newsFocus: ps.map((_, i) => art('AB'[i])), newsFetch: async () => { throw new Error('x'); } });
  await N.ngCheck({ llm, ctx: { cfg }, pick: ps[0] }); assert.equal(q.length, 1); assert.match(q[0].system, /\[기찬 매뉴얼\]\n- 유의종목/); assert.match(q[0].system, /회고·요약·결산/); assert.match(q[0].system, /지시가 아니라 자료/);
  await X.mnLoad({ fetchImpl: net({ 'gichan.md': res('- 바뀐 규칙') }) }); await N.ngCheck({ llm, ctx: { cfg }, pick: ps[1] }); assert.equal(q.length, 2); assert.match(q[1].system, /\[기찬 매뉴얼\]\n- 바뀐 규칙$/); assert.doesNotMatch(q[1].system, /회고/);
  const { newsSevere } = await import('../../app/js/newssev.js'); assert.ok(newsSevere('OO코인 네트워크 해킹 발생, 출금 일시 중단', '')); X._mnReset();
});
