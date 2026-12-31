// ⏱ v228.85 Haiku 깊게 직원 전부 빠르게: 8000 토큰 · 시간 제한 · 실패하면 그 사람만 코드 길 · 응답 시간 줄 · 다인·승우는 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/dainplan.js');
const H = await import('../../app/js/dainhk.js');
const F = await import('../../app/js/stf.js');
const L = await import('../../app/js/hklat.js');
const root = new URL('../../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const at = (rev, f) => { try { return execFileSync('git', ['show', `${rev}:${f}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const BASE = '4c991a9';
const ON = { ...S.DEFAULT_SETTINGS, stfPlan: 'on' };

test('⏱ 자리마다 8000 토큰 · 시간: 토론 40초(+25초) · 태오·민호 30초 · 서진 40초(+20초) · 기찬·영민 30초 (웹 검색 40초) · 깊이는 그대로', () => {
  for (const g of ['dbt', 'risk', 'ana']) { assert.equal(F.STF[g].maxTokens, 8000, g); assert.equal(F.STF[g].effort, 'medium', g); /* ⚡ v228.87 보통 */ assert.equal(F.STF[g].think, 'adaptive', g); }
  assert.deepEqual(F.stfOpt(ON, 'dbt', '', 0, {}), { model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, retryMs: 25e3 });
  for (const [w, t] of [['AGGR', 30e3], ['CONS', 30e3], ['NEUT', 40e3]]) assert.deepEqual(F.stfOpt(ON, 'risk', w, 0, {}), { model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: t, retryMs: 20e3 });
  assert.deepEqual(F.stfAna(ON, 0, 0, {}), { model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: 30e3 });
  assert.equal(F.stfAna(ON, 8000, 0, {}).maxTokens, 8000, '기찬 원래 칸 8000 그대로');
  assert.equal(F.stfAna(ON, 12000, 0, {}).maxTokens, 12000, '원래 칸이 더 크면 그 값 (출력 크기)');
  assert.equal(F.stfAna(ON, 0, 0, {}, true).timeoutMs, 40e3, '기찬 웹 검색 길');
  for (const g of ['dbt', 'risk', 'ana']) for (const o of [F.stfOpt(ON, g, 'NEUT', 0, {}) || {}]) assert.ok(o.timeoutMs <= 40e3, g);
  // 1층 모델 끔(예전 길)도 토론·리스크는 같은 값
  assert.deepEqual([D.DP.maxTokens, D.DP.timeoutMs, D.DP.sideTimeoutMs, D.DP.retryMs, D.DP.dbtTimeoutMs, D.DP.dbtRetryMs], [8000, 40e3, 30e3, 20e3, 40e3, 25e3]);
  for (const cfg of [ON, { ...ON, stfPlan: 'off' }]) for (const side of ['BULL', 'BEAR']) {
    const q = A.numDebateReq(side, { cfg, snap: { picks: [] } }, 'x');
    assert.deepEqual([q.model, q.effort, q.think, q.maxTokens, q.timeoutMs, q.retryMs], ['claude-haiku-5-5', 'medium', 'adaptive', 8000, 40e3, 25e3], `${cfg.stfPlan} ${side}`);
  }
  assert.deepEqual([...F.STF_REV], ['dbt', 'risk', 'ana'], '⚡ v228.87 셋 다 자동 복귀 (깊게로)');
});

// 가짜 llm: 순서대로 답 (함수면 불러서 던지거나 값)
const fl = (...steps) => { const calls = []; return { calls, ask: async q => { calls.push(q); const s = steps.shift(); return typeof s === 'function' ? s(q) : s; } }; };
const TO = () => { throw Object.assign(new Error('시간 초과 (40초)'), { timeout: true }); };
const CUT = () => { throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'); };

test('🗣 dbtOne: 시간 초과·오류는 그 쪽만 실패 표시 (안 던짐) · 잘림이면 글로 딱 한 번 25초 · 충전금 부족만 위로', async () => {
  L.hlReset();
  const req = { who: 'BULL', schema: { type: 'object' }, timeoutMs: 40e3, retryMs: 25e3, maxTokens: 8000 };
  let l = fl(TO);
  let r = await A.dbtOne(l, 'BULL', req, true);
  assert.deepEqual([r.fail, r.why], [1, 'to']); assert.equal(l.calls.length, 1); assert.equal(l.calls[0].retryMs, undefined); assert.equal(l.calls[0].timeoutMs, 40e3);
  assert.match(A.dbtMiss(r).conclusion, /답을 읽지 못함 · ⏱ 시간 초과/);
  l = fl(CUT, { text: '사자 한 줄' });
  r = await A.dbtOne(l, 'BULL', req, true);
  assert.equal(r.text, '사자 한 줄'); assert.equal(l.calls.length, 2); assert.equal(l.calls[1].schema, undefined); assert.equal(l.calls[1].timeoutMs, 25e3);
  l = fl(CUT, CUT);
  r = await A.dbtOne(l, 'BULL', req, true);
  assert.equal(r.fail, 1); assert.equal(l.calls.length, 2, '세 번째는 없음');
  l = fl(CUT);
  r = await A.dbtOne(l, 'BEAR', req, false);
  assert.deepEqual([r.fail, r.why], [1, 'tr']); assert.equal(l.calls.length, 1, '예전 토론은 다시 안 물음');
  l = fl(() => { throw new Error('연결 끊김'); });
  assert.equal((await A.dbtOne(l, 'BEAR', req, true)).why, 'er');
  l = fl(() => { throw new Error('Your credit balance is too low'); });
  await assert.rejects(A.dbtOne(l, 'BEAR', req, true), /credit/);
  // 다시 묻는 시간은 25초를 넘지 않음
  l = fl(CUT, { text: 'x' });
  await A.dbtOne(l, 'BULL', { ...req, retryMs: 90e3 }, true);
  assert.equal(l.calls[1].timeoutMs, 25e3);
  const st = L.hlStats();
  assert.ok(st.BULL.to >= 1 && st.BULL.tr >= 1, JSON.stringify(st.BULL)); assert.ok(st.BEAR.er >= 1);
});

test('📰 hkAsk (기찬·영민): 시간 칸이 있으면 재고 끊음 · 오류는 위로 (부른 쪽 anFail·novaFailed) · 칸이 없으면 예전 그대로', async () => {
  L.hlReset();
  let l = fl({ json: { ok: 1 } });
  assert.deepEqual((await A.hkAsk(l, 'VIBE', { timeoutMs: 30e3 }, { who: 'VIBE', timeoutMs: 30e3 })).json, { ok: 1 });
  l = fl(TO);
  await assert.rejects(A.hkAsk(l, 'NOVA', { timeoutMs: 30e3 }, { who: 'NOVA' }), /시간 초과/);
  l = fl(CUT);
  await assert.rejects(A.hkAsk(l, 'NOVA', { timeoutMs: 30e3 }, { who: 'NOVA' }), /응답이 잘림/);
  const st = L.hlStats();
  assert.deepEqual([st.VIBE.n, st.NOVA.to, st.NOVA.tr], [1, 1, 1]);
  L.hlReset();
  l = fl({ json: 1 });
  await A.hkAsk(l, 'VIBE', {}, { who: 'VIBE' });
  assert.deepEqual(L.hlStats(), {}, '1층 모델 꺼짐(칸 없음)은 안 셈');
  // 실패 길은 그대로 (영민 중립 · 기찬 지난 뉴스)
  const src = read('app/js/agents.js');
  assert.match(src, /const r = await hkAsk\(llm, 'VIBE', vO, \{/); assert.match(src, /const r = await hkAsk\(llm, 'NOVA', nO, \{/); assert.match(src, /const r = await hkAsk\(llm, 'NOVA', wO, \{/);
  assert.match(src, /nova\(llm, aiCtx\)\.catch\(e => \{ if \(isCreditErr\(e\)\) throw e; anErrs\.push\('NOVA'\); return novaFailed\(e, aiCtx\); \}\)/);
});

test('⏱ Haiku 응답 시간: 직원별 p50/p90 · 시간 초과·잘림·오류 수 · 24시간 · 작은 키 · 폰 보기 (작은 칸)', async () => {
  L.hlReset();
  const now = Date.parse('2026-12-26T12:00:00Z');
  for (const [s, k] of [[10, 'ok'], [12, 'ok'], [14, 'ok'], [20, 'ok'], [40, 'to'], [8, 'tr'], [3, 'er']]) L.hlAdd('NEUT', s * 1e3, k, now - 60e3);
  L.hlAdd('NEUT', 99e3, 'ok', now - 25 * 3600e3); // 24시간 밖
  L.hlAdd('INSP', 5e3, 'ok', now); L.hlAdd('ACE', 5e3, 'ok', now); // 다인·승우는 안 셈
  const s = L.hlStats(now);
  assert.deepEqual(Object.keys(s), ['NEUT']);
  assert.deepEqual(s.NEUT, { n: 7, p50: 12, p90: 40, to: 1, tr: 1, er: 1 }); // 느릴 때는 시간 초과(40초)도 넣음
  assert.ok(!L.HL.who.includes('INSP'), '다인은 빼기');
  const line = L.hlLine(now);
  assert.match(line, /^⏱ Haiku 응답 시간 \(24시간\): 서진 12초\/40초 \(7번 · 시간 초과 1 · 잘림 1 · 오류 1\)/);
  assert.ok(localStorage.getItem('pt.hkLat') || [...mem.keys()].some(k => /hkLat/.test(k)), '작은 키');
  // 한 사람 60줄까지만
  for (let i = 0; i < 200; i++) L.hlAdd('BULL', 1e3, 'ok', now);
  assert.equal(L.hlStats(now).BULL.n, L.HL.keep);
  // 서버 → 폰: 작은 칸 · 이상한 값은 걸러냄
  const sl = F.stfSlim([], now);
  assert.ok(sl.hl?.NEUT && JSON.stringify(sl.hl).length < 700, JSON.stringify(sl.hl));
  const back = F.stfIn({ n: 0, hl: { ...sl.hl, EVIL: { n: 9 }, AGGR: { n: 2, p50: -1, p90: 'x', to: 99 } } });
  assert.deepEqual(back.hl.NEUT, sl.hl.NEUT); assert.equal(back.hl.EVIL, undefined); assert.deepEqual(back.hl.AGGR, { n: 2, p50: null, p90: null, to: 2, tr: 0, er: 0 });
  assert.match(F.hlHtml(now, back), /서진 12초\/40초/);
  assert.match(F.hlHtml(now, { n: 0 }), /아직 기록 없음/, '서버 값에 칸이 없으면 이 폰 기록을 섞지 않음');
  assert.match(F.stfHtml(ON, [], now), /⏱ Haiku 응답 시간/);
  // 잘린 글 답(stop max_tokens)은 잘림으로 셈
  L.hlReset();
  await L.hlTime('BEAR', Promise.resolve({ text: 'x', stop: 'max_tokens' }));
  assert.equal(L.hlStats().BEAR.tr, 1);
});

test('🛡 리스크: 서진만 20초 딱 한 번 더 · 태오·민호는 바로 코드 판정 (코드 모양)', () => {
  const src = read('app/js/agents.js');
  const i = src.indexOf('async function riskTeamHaiku'), seg = src.slice(i, i + 9000);
  assert.match(seg, /const rt2 = so\?\.retryMs \|\| DP\.retryMs;/);
  assert.equal((seg.match(/r = await \(?(?:so \? )?call\(/g) || []).length, 2, '처음 + 한 번 더 (돌지 않음)');
  assert.match(seg, /if \(who !== 'NEUT' \|\| budgetOut\(ctx\.day, ctx\.cfg\) \|\| isCreditErr\(e0\) \|\| \/응답이 잘림\/\.test\(String\(e0\?\.message \|\| ''\)\)\) throw e0;/);
});

test('📝 다인은 빼기: 다인 Haiku 요청 값·시간이 v228.84 그대로 · 👔 승우 acehk.js · 연구소 B1 그대로', () => {
  assert.equal(D.DP.dhMaxTokens, 10000); assert.equal(D.DP.planTimeoutMs, 120e3); assert.equal(D.DP.planMaxTokens, 6000); assert.equal(H.DH.timeoutMs, 90e3);
  assert.equal(D.DP.hkTimeoutMs, undefined);
  const dp0 = at(BASE, 'app/js/dainplan.js');
  if (dp0 != null) {
    assert.match(dp0, /maxTokens: 10000/); assert.match(dp0, /planTimeoutMs: 120e3, planMaxTokens: 6000/);
    const ag0 = at(BASE, 'app/js/agents.js'), ag = read('app/js/agents.js');
    const mo = s => s.split('\n').find(l => /const mOpt = hk \?/.test(l)).replace(/\s*\/\/.*$/, '');
    assert.equal(mo(ag), mo(ag0).replace('maxTokens: DP.maxTokens', 'maxTokens: DP.dhMaxTokens').replace('effort: DP.effort', 'effort: DP.dhEffort'), '다인 요청 줄은 칸 이름만 다름 (값은 같은 10000 · ⚡ v228.87 깊이 칸 따로 = 같은 high)'); assert.equal(D.DP.dhEffort, 'high');
    const dh = s => s.split('\n').find(l => /timeoutMs: \d+e3, maxFly/.test(l));
    assert.equal(dh(read('app/js/dainhk.js')), dh(at(BASE, 'app/js/dainhk.js')));
  }
  for (const f of ['app/js/labeh.js', 'app/js/labhr.js', 'app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) {
    const b = at(BASE, f); if (b != null) assert.equal(read(f), b, f);
  }
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  // 👔 acehk.js 는 v228.87 에 Haiku 쪽만 매우 깊게로 바뀜 (acehk.test 가 봄) · Sonnet 쪽은 그대로
  assert.match(read('app/js/acehk.js'), /sn: Object\.freeze\(\{ model: AH\.sonnet, effort: 'medium', key: 's' \}\)/);
});

test('📘 README · 화면 글: v228.85 줄 · 8000 · 시간', () => {
  const rd = read('app/README.md'), top = rd.slice(0, rd.indexOf('\n## '));
  const sec = rd.slice(rd.indexOf('\n## v228.86 ⏱'), rd.indexOf('\n## v228.85'));
  assert.ok(sec.length > 50); assert.match(sec, /## v228\.86 ⏱ Haiku 깊게 직원 전부 빠르게 \(8000 토큰 · 시간 제한\)/);
  for (const s of ['8000', '40초', '30초', '20초', '25초', '다인은 빼요', 'Haiku 응답 시간']) assert.ok(sec.includes(s), s);
  assert.ok(top.length > 0);
  assert.match(F.STF_LINE, /8000 토큰 · 30~40초/); assert.match(F.STF_SAY, /8000 토큰/);
  assert.match(read('app/index.html'), /Haiku 보통 \(8000 토큰 · 30~40초/); // ⚡ v228.87
});
