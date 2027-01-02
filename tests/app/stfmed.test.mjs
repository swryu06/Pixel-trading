// ⚡ v228.87 1층 Haiku 보통 (대표님 "깊게는 다 보통으로 하고 코드랑 섞는건 유지")
//  토론(강혁·동헌) · 리스크(태오·민호·서진) · 기찬·영민: effort medium · 8000 · 시간 제한 그대로 (⚙ 끔 DP 길도)
//  그대로: 🤝 민재·재윤·헌재 코드+Haiku 해석 · 📝 다인 Haiku · 👔 승우 · 🧪 B1 연구소 (aa42524 와 같은 요청)
//  ↩ 나빠지면 그 묶음만 3일 깊게 (v228.86 값) · 보통 바꾼 때(med) 뒤 거래만 셈 · 📏 기찬·영민 환산표는 보통 답과 안 섞임
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/dainplan.js');
const F = await import('../../app/js/stf.js');
const X = await import('../../app/js/mixa.js');
const H = await import('../../app/js/dainhk.js');
const root = new URL('../../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const at0 = (rev, f) => { try { return execFileSync('git', ['show', `${rev}:${f}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const BASE = 'aa42524'; // v228.86
const DAY = 86400e3;
const ON = { ...S.DEFAULT_SETTINGS, stfPlan: 'on' }, OFF = { ...S.DEFAULT_SETTINGS, stfPlan: 'off' };

test('⚡ 범위 안: 토론·리스크·기찬·영민 요청 = Haiku 보통 (medium · adaptive) · 8000 · v228.86 시간 그대로 · ⚙ 끔 DP 길도 보통', () => {
  mem.clear();
  for (const g of ['dbt', 'risk', 'ana']) assert.deepEqual([F.STF[g].effort, F.STF[g].think, F.STF[g].maxTokens], ['medium', 'adaptive', 8000], g);
  assert.equal(F.STF.deep, 'high', '돌아갈 깊이 = v228.86 깊게');
  assert.deepEqual(F.stfOpt(ON, 'dbt', '', 0, {}), { model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, retryMs: 25e3 });
  for (const [w, t] of [['AGGR', 30e3], ['CONS', 30e3], ['NEUT', 40e3]]) assert.deepEqual(F.stfOpt(ON, 'risk', w, 0, {}), { model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: t, retryMs: 20e3 }, w);
  assert.deepEqual(F.stfAna(ON, 0, 0, {}), { model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 8000, timeoutMs: 30e3 });
  assert.equal(F.stfAna(ON, 0, 0, {}, true).timeoutMs, 40e3); assert.equal(F.stfAna(ON, 0, 0, {}, 'full').timeoutMs, 60e3);
  // DP (⚙ 끔 · 1층 모델 칸이 없을 때 토론·리스크 길)
  assert.deepEqual([D.DP.effort, D.DP.think, D.DP.maxTokens, D.DP.timeoutMs, D.DP.sideTimeoutMs, D.DP.retryMs, D.DP.dbtTimeoutMs, D.DP.dbtRetryMs], ['medium', 'adaptive', 8000, 40e3, 30e3, 20e3, 40e3, 25e3]);
  for (const cfg of [ON, OFF]) for (const side of ['BULL', 'BEAR']) {
    const q = A.numDebateReq(side, { cfg, snap: { picks: [] } }, 'x');
    assert.deepEqual([q.model, q.effort, q.think, q.maxTokens, q.timeoutMs, q.retryMs], ['claude-haiku-5-5', 'medium', 'adaptive', 8000, 40e3, 25e3], `${cfg.stfPlan} ${side}`);
  }
  // 리스크 위원회 요청 줄: DP 칸 위에 1층 모델 칸(o) · 노트 이름표는 실제 깊이
  const ag = read('app/js/agents.js');
  assert.match(ag, /model: DP\.haiku, effort: DP\.effort, think: DP\.think, maxTokens: DP\.maxTokens, \.\.\.\(o \|\| \{\}\), timeoutMs: t, who,/);
  assert.match(ag, /· Haiku \$\{EFF_KO\[\(so \|\| \{\}\)\.effort \|\| DP\.effort\] \|\| '보통'\}`/);
  assert.equal(F.EFF_KO.medium, '보통'); assert.equal(F.EFF_KO.high, '깊게');
});

test('🤝 범위 밖은 aa42524 와 같은 요청: 민재·재윤·헌재 코드+Haiku 해석 · 📝 다인 · 👔 승우 · 🧪 B1 · 고정 파일', async () => {
  // 민재·재윤·헌재 (mixa.js): 파일 그대로 + 실제 요청 칸 = Haiku 깊게 · 8000 · 30초
  const base = at0(BASE, 'app/js/mixa.js');
  const noRef = t => t.split('\n').filter(l => !l.includes('🧮 v228.92') && !l.includes('🤝 v228.100')).join('\n'); // 🤝 v228.100 합의·재정리 줄 (더한 줄만 · 하루 한도 합 · 카드 두 번째 줄 · 요청 값은 그대로) // 🧮 v228.92 증명 심판 줄 (실전으로 가기 전 관문 · 요청 값은 그대로)만 빼고 비교
  if (base != null) assert.equal(noRef(read('app/js/mixa.js')).replace('앞으로 20~40분 안에', '앞으로 1시간 안에') /* ⏱ v228.194 대표님 */, base, 'mixa.js 그대로 (심판 줄 빼고)');
  assert.deepEqual([X.MXA.model, X.MXA.effort, X.MXA.think, X.MXA.maxTokens, X.MXA.timeoutMs], ['claude-haiku-5-5', 'high', 'adaptive', 8000, 30e3]);
  const reqs = []; const llm = { ask: async q => { reqs.push(q); return { json: { items: [{ market: 'KRW-A', score: 1, view: 'x' }] } }; } };
  for (const who of X.MX_WHO) await X.mxAsk(llm, who, { items: [{ market: 'KRW-A', score: 1 }] }, { snap: { picks: [{ market: 'KRW-A', name: '에이' }] } }, { live: true });
  assert.equal(reqs.length, 3);
  for (const q of reqs) assert.deepEqual([q.model, q.effort, q.think, q.maxTokens, q.timeoutMs], ['claude-haiku-5-5', 'high', 'adaptive', 8000, 30e3], q.who);
  // 📝 다인 Haiku: 깊이 칸을 따로 (DP.dhEffort = 예전 DP.effort 'high') · 토큰·시간 그대로
  assert.equal(D.DP.dhEffort, 'high'); assert.equal(D.DP.dhMaxTokens, 10000); assert.equal(D.DP.planTimeoutMs, 120e3); assert.equal(H.DH.timeoutMs, 90e3);
  const ag0 = at0(BASE, 'app/js/agents.js'), dp0 = at0(BASE, 'app/js/dainplan.js');
  if (ag0 != null && dp0 != null) {
    assert.match(dp0, /haiku: 'claude-haiku-5-5', effort: 'high',/, '예전 DP.effort = high (= 지금 dhEffort)');
    const mo = s => s.split('\n').find(l => /const mOpt = hk \?/.test(l)).replace(/\s*\/\/.*$/, '');
    assert.equal(mo(read('app/js/agents.js')), mo(ag0).replace('effort: DP.effort', 'effort: DP.dhEffort'), '다인 요청 줄은 깊이 칸 이름만 다름 (값 같음)');
    const sh = s => s.split('\n').find(l => /: \{ effort: ZEN_EFFORT, maxTokens: DP\.planMaxTokens/.test(l));
    assert.equal(sh(read('app/js/agents.js')), sh(ag0), '다인 AI 계획(도현 모델) 줄 그대로');
  }
  // 👔 승우 · 🧪 B1 · 고정 파일 · 다인 Haiku 파일: 한 글자도 안 바뀜
  for (const f of ['app/js/acehk.js', 'app/js/fabtier.js', 'app/js/labeh.js', 'app/js/labhr.js', 'app/js/dainhk.js', 'app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/llm.js']) {
    const b = at0(f === 'app/js/acehk.js' ? '04890b5' : BASE, f); if (b != null) assert.equal(f === 'app/js/dainhk.js' ? noRef(read(f)) : read(f), b, f); // 👔 acehk.js 는 v228.87 승우 매우 깊게 합친 판과 같음
  }
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
});

const T = (i, pct, at, o = {}) => ({ mode: 'live', mno: i + 1, market: 'KRW-A' + i, pct, opened: new Date(at).toISOString(), at: new Date(at + 600e3).toISOString(), ...o });
test('↩ 깊게로 복귀: 묶음마다 · 보통 바꾼 때(med = 첫 점검) 뒤 거래만 · 그 전(깊게 때) 나쁜 거래는 안 셈 · 쉬는 중 = v228.86 값 · 끝나면 다시 보통', () => {
  mem.clear();
  const at = Date.parse('2026-11-01T00:00:00Z'), med = Date.parse('2026-12-27T00:00:00Z');
  // v228.86 폰: 분석 쉼(예전 모델 뜻) + cut + 토론 옛 쉼이 남아 있음
  localStorage.setItem('pt.stfSt', JSON.stringify({ at, cut: med - DAY, ana: { ph: 'rest', until: med + DAY }, dbt: { ph: 'rest', until: med + DAY } }));
  const good = Array.from({ length: 40 }, (_, i) => T(i, 0.8 + (i % 3) * 0.2, med - 20 * DAY + i * 3600e3));
  const deepBad = Array.from({ length: 30 }, (_, i) => T(100 + i, i % 2 ? -0.9 : -0.1, med - 5 * DAY + i * 3600e3)); // 깊게 때 · 바꾸기 전
  assert.equal(F.stfTick(ON, [...good, ...deepBad], med), null, '처음 점검: 기준만 적음');
  assert.deepEqual(JSON.parse(localStorage.getItem('pt.stfSt')), { at, med }, '예전 쉼·cut 지움');
  for (const g of ['dbt', 'risk', 'ana']) assert.equal(F.stfOpt(ON, g, 'AGGR', med + 1).effort, 'medium', g + ' 예전 쉼이 깊게로 읽히지 않음');
  assert.equal(F.stfTick(ON, [...good, ...deepBad], med + DAY), null, '바꾸기 전 거래로는 안 쉼');
  // 보통 뒤 나쁜 거래 20건 → 토론만 3일 깊게
  const medBad = Array.from({ length: 20 }, (_, i) => T(200 + i, i % 2 ? -0.9 : -0.1, med + (i + 1) * 3600e3));
  const now = med + 2 * DAY, t = F.stfTick(ON, [...good, ...deepBad, ...medBad], now);
  assert.match(t.say[0], /토론 묶음.*20건.*3일 깊게/);
  const st = JSON.parse(localStorage.getItem('pt.stfSt'));
  assert.equal(st.dbt.ph, 'rest'); assert.equal(st.last, 'dbt'); assert.equal(st.cut, now); assert.equal(st.risk, undefined); assert.equal(st.ana, undefined);
  // 기준(전 40건)은 med 앞 최근 40건 (깊게 때 나쁜 거래 포함) → base 는 그 평균
  const c = F.stfCompare([...good, ...deepBad, ...medBad], med, med);
  assert.equal(c.n, 20); assert.equal(c.bn, 40);
  // 쉬는 중: 토론 = v228.86 값 그대로 · 나머지 보통
  assert.deepEqual(F.stfOpt(ON, 'dbt', '', now + 1), { model: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, retryMs: 25e3 });
  const q = A.numDebateReq('BULL', { cfg: ON, snap: { picks: [] } }, 'x'); assert.equal(q.effort, F.stfOpt(ON, 'dbt').effort, '실제 토론 요청이 같은 칸을 씀');
  // 3일 뒤 다시 보통
  const back = now + 3 * DAY + 5;
  assert.match(F.stfTick(ON, [...good, ...deepBad, ...medBad], back).say[0], /토론 묶음 3일 깊게 끝 → 다시 보통/);
  assert.equal(F.stfOpt(ON, 'dbt', '', back).effort, 'medium');
  const st2 = JSON.parse(localStorage.getItem('pt.stfSt'));
  assert.equal(st2.dbt.ph, 'on'); assert.equal(st2.dbt.from, now + 3 * DAY); assert.equal(st2.cut, now + 3 * DAY, '모두 그 뒤 거래만');
  // ⚙ 끔이면 점검·쉼 없음 (DP 보통)
  assert.equal(F.stfTick(OFF, [...good, ...medBad], back), null); assert.equal(F.stfOpt(OFF, 'dbt'), null);
});

test('📏 기찬·영민 환산표: 보통 답은 새 모델 줄 → 얕게(1층 모델 전) 표에 안 섞임 · 1층 모델 중(보통 · 깊게로 쉼)엔 원래 점수', async () => {
  const L = await import('../../app/js/scorelearn.js');
  const at = Date.parse('2026-11-01T00:00:00Z'), med = at + 40 * 3600e3;
  // 회의 60개: 앞 20개 얕게(바꾸기 전 · 같은 방향) · 다음 20개 깊게 · 마지막 20개 보통 (거꾸로)
  const groups = Array.from({ length: 60 }, (_, k) => {
    const pre = k < 20, gat = new Date(at + (k - 20) * 3600e3 + (k >= 20 ? 60e3 : 0)).toISOString();
    const rows = Array.from({ length: 6 }, (_, i) => { const sc = [-2, -1, 0, 1, 2, 1][i], y = (pre ? 1 : k < 40 ? 0.3 : -1) * sc * 0.5 + (i % 2 ? 0.05 : -0.05);
      const r = L.ALL.map(a => (a === 'NOVA' || a === 'VIBE' || a === 'TARO' ? sc : 0)); return { x: r.slice(), y, r }; });
    return { at: gat, rows };
  });
  const pre = L.calibFit(groups.slice(0, 20)), withMed = L.calibFitStf(groups, at), noMed = L.calibFitStf(groups.slice(0, 40), at);
  assert.deepEqual(withMed.NOVA, pre.NOVA); assert.deepEqual(withMed.VIBE, pre.VIBE);
  assert.deepEqual(withMed.NOVA, noMed.NOVA, '보통 회의가 쌓여도 기찬·영민 표가 안 흔들림');
  assert.ok(med > at);
  // 1층 모델 중엔 (보통이든 깊게로 쉬든) 표를 안 씀: stfLive 는 쉬는 중에도 참 → agents cal 은 원래 점수
  mem.clear(); localStorage.setItem('pt.stfSt', JSON.stringify({ at, med, ana: { ph: 'rest', until: Date.now() + DAY } }));
  assert.equal(F.stfRest('ana'), true); assert.equal(F.stfLive(ON, 'ana'), true); assert.equal(F.stfAna(ON).effort, 'high');
  assert.equal(F.stfLive(OFF, 'ana'), false, '끔 = 예전 얕게 → 얕게 표');
  assert.match(read('app/js/agents.js'), /: stfA && \(a === 'NOVA' \|\| a === 'VIBE' \|\| /);
  assert.match(read('app/js/agents.js'), /const stfA = \(\(\) => \{ try \{ return stfLive\(ctx\.cfg, 'ana'\); \}/);
});

test('📘 글: README 맨 위 v228.87 · 1층 모델 줄·알림·⚙ 칸·설명·현황판 "보통" · 코드+Haiku 해석·다인·승우 글은 깊게 그대로', () => {
  const rd = read('app/README.md'), first = rd.slice(rd.indexOf('\n## v228.88 ⚡ 1층 Haiku 보통 (토론·리스크·기찬·영민)'));
  assert.ok(first.startsWith('\n## v228.88 ⚡ 1층 Haiku 보통 (토론·리스크·기찬·영민)'), first.slice(0, 80));
  const sec = first.slice(0, first.indexOf('\n## ', 5));
  for (const s of ['medium', '8000', '40초', '30초', '3일 깊게', 't < −1', '20건', '코드+Haiku 해석', '다인']) assert.ok(sec.includes(s), s);
  assert.match(F.STF_LINE, /Haiku 보통 \(8000 토큰 · 30~40초\)/); assert.match(F.STF_SAY, /Haiku 보통/); assert.match(F.STF_SAY, /3일 깊게/);
  for (const k of ['BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS', 'NOVA', 'VIBE']) assert.equal(F.STF_AM[k], 'medium', k);
  const html = read('app/index.html');
  assert.match(html, /<select name="stfPlan"><option value="on">켬: [^<]*Haiku 보통[^<]*3일 깊게<\/option><option value="off">끔: 예전 모델 \(토론·리스크 Haiku 보통/);
  assert.match(html, /Haiku 깊게가 그 숫자를 해석해요/, '🤝 코드+Haiku 해석 카드 그대로');
  assert.match(html, /Haiku 깊게 계획은 기록만/, '다인 글 그대로');
  assert.match(html, /Haiku 매우 깊게/, '승우 글 (v228.87 매우 깊게)');
  assert.match(read('app/js/kit.js'), /'토론·리스크·기찬·영민 보통 · 4명 코드'/);
  assert.match(F.stfLine(OFF, []), /토론·리스크 Haiku 보통/);
  assert.match(read('app/sw.js'), /pt-v228\.268/); assert.match(read('app/js/update.js'), /APP_V = 'v228\.268'/);
});

test('v228.87 주석: 1층 Haiku 직원은 깊게라고 안 함', () => {
  const st = read('app/js/store.js').split('\n').find(l => l.includes('stfPlan:'));
  assert.ok(st.includes('기찬·영민 Haiku 보통') && !st.includes('Haiku 깊게') && !st.includes('3일 예전 모델'));
  assert.ok(st.includes('그 묶음만 3일 깊게'));
  const ag = read('app/js/agents.js'), hk = read('app/js/hklat.js');
  for (const s of [ag, hk]) assert.ok(!/Haiku 깊게 직원|Haiku 깊게 한 번|Haiku \(깊게 생각\)/.test(s));
  assert.ok(hk.split('\n')[0].includes('1층 Haiku 직원'));
});
