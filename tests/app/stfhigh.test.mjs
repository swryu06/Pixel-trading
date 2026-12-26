// ⚡ v228.84 토론·리스크 Haiku 깊게: effort high · 16000 토큰 (예전 아주 깊게 32000 · 한 칸만 내리는 계획은 취소) · 이미 깊게라 다시 묻기 없음 · 자동 복귀는 기찬·영민만 · 승우(acehk.js)는 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const F = await import('../../app/js/stf.js');
const B = await import('../../app/js/backup.js');
const { LLM, PRICES } = await import('../../app/js/llm.js');
const root = new URL('../../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const DAY = 86400e3;
const HI = ['BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS'];

test('⏱ v228.85 토론·리스크 = high · adaptive · 8000 (기찬·영민과 같은 깊이) · 시간 토론 40초 (+25초) · 태오·민호 30초 · 서진 40초 (+20초)', () => {
  for (const g of ['dbt', 'risk']) { assert.equal(F.STF[g].effort, 'high', g); assert.equal(F.STF[g].maxTokens, 8000, g); assert.equal(F.STF[g].think, 'adaptive', g); }
  assert.equal(F.STF.dbt.maxTokens, F.STF.ana.maxTokens); assert.equal(F.STF.dbt.effort, F.STF.ana.effort);
  assert.equal(F.STF.dbt.timeoutMs, 40e3); assert.equal(F.STF.dbt.retryMs, 25e3); assert.equal(F.STF.risk.retryMs, 20e3);
  assert.deepEqual({ ...F.STF.risk.tmo }, { AGGR: 30e3, CONS: 30e3, NEUT: 40e3 });
  assert.equal(F.STF.down, undefined, '내려갈 깊이 없음 (이미 깊게)');
  for (const k of HI) assert.equal(F.STF_AM[k], 'high', k);
  for (const k of ['NOVA', 'VIBE']) assert.equal(F.STF_AM[k], 'high', k);
  for (const k of ['TARO', 'DIANA', 'LEVI']) assert.equal(F.STF_AM[k], 'code', k);
  const cfg = { stfPlan: 'on' };
  assert.deepEqual(F.stfOpt(cfg, 'dbt', '', 0, {}), { model: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 8000, timeoutMs: 40e3, retryMs: 25e3 });
  for (const [w, t] of [['AGGR', 30e3], ['CONS', 30e3], ['NEUT', 40e3], ['', 40e3]]) { const o = F.stfOpt(cfg, 'risk', w, 0, {}); assert.equal(o.timeoutMs, t, w || '모름'); assert.equal(o.effort, 'high'); assert.equal(o.maxTokens, 8000); assert.equal(o.retryMs, 20e3); }
  assert.match(F.STF_LINE, /토론·리스크·기찬·영민 Haiku 깊게/); assert.match(F.STF_SAY, /Haiku 깊게/);
});

test('⚡ stf.js · 화면 글에 매우 깊게(xhigh)·아주 깊게(max) 값이 안 남음 (토론·리스크)', () => {
  const src = read('app/js/stf.js');
  assert.ok(!/xhigh/.test(src), 'stf.js 에 xhigh 없음');
  assert.ok(!/'max'|"max"|effort: 'max'/.test(src), 'stf.js 에 max 깊이 없음');
  const ag = read('app/js/agents.js');
  assert.ok(!/xhigh|매우 깊게/.test(ag)); assert.ok(!/req\.effort === 'max'|effort === 'max'/.test(ag));
  for (const f of ['app/index.html', 'app/js/kit.js', 'app/js/settingsui.js', 'app/js/store.js', 'app/js/main.js']) assert.ok(!/xhigh|매우 깊게/.test(read(f)), f);
  const html = read('app/index.html');
  for (const k of HI) assert.match(html, new RegExp(`<select name="am-${k}"><option value="stf">Haiku 5\\.5 깊게 \\(기본`), k);
  assert.match(html, /<select name="stfPlan"><option value="on">켬: 토론\(강혁·동헌\)·리스크\(태오·민호·서진\)·기찬·영민 Haiku 깊게/);
  assert.match(read('app/js/settingsui.js'), /stfPlan: \['crew', '[^']*', '토론·리스크·기찬·영민 깊게/);
  assert.match(read('app/js/kit.js'), /'토론·리스크·기찬·영민 깊게 · 4명 코드'/);
});

test('👔 승우(acehk.js)는 v228.83 과 똑같은 파일 (Haiku 쪽 아주 깊게 그대로) · 승우 화면 글도 그대로', () => {
  let base = null;
  try { base = execFileSync('git', ['show', 'e4df44b:app/js/acehk.js'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* 얕은 클론 */ }
  const now = read('app/js/acehk.js');
  if (base != null) assert.equal(now, base, 'acehk.js 바뀜');
  assert.match(now, /'max'/); assert.match(now, /32000/);
  assert.match(read('app/index.html'), /<select name="am-ACE"><option value="hk">[^<]*Haiku 아주 깊게/);
});

// 가짜 client 위 진짜 llm.js
const fake = (mode) => {
  const sent = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', agentModels: {}, onCost: () => {} }); l.netWaits = [];
  l.client = { beta: { messages: { create: async b => {
    sent.push(JSON.parse(JSON.stringify(b)));
    if (mode === 'timeout') throw Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' });
    const cut = mode === 'cut';
    return { model: b.model, stop_reason: cut ? 'max_tokens' : 'end_turn', content: [{ type: 'text', text: cut ? '{"verd' : '{}' }], usage: { input_tokens: 1000, output_tokens: cut ? 16000 : 100 } };
  } } } };
  return { l, sent };
};
const dOpt = () => F.stfOpt({ stfPlan: 'on' }, 'dbt', '', 0, {});
const rOpt = w => F.stfOpt({ stfPlan: 'on' }, 'risk', w, 0, {});

test('⏱ 시간 초과 → 같은 깊이로 또 안 부름 (stfAsk 는 딱 한 번) · 오류는 부른 쪽 예전 실패 길로', async () => {
  const a = fake('timeout');
  const e = await F.stfAsk(a.l, { system: 's', user: 'u', who: 'BULL' }, dOpt()).catch(x => x);
  assert.ok(e instanceof Error); assert.ok(F.stfTimeout(e)); assert.equal(a.sent.length, 1, '한 번만');
  assert.deepEqual([a.sent[0].output_config.effort, a.sent[0].max_tokens], ['high', 8000]);
  const b = fake('ok');
  const r = await F.stfAsk(b.l, { system: 's', user: 'u', who: 'BULL' }, dOpt());
  assert.equal(b.sent.length, 1); assert.equal(r.stf, 'high'); assert.equal(r.down, undefined);
});

test('✂ 형식 답 잘림(stop_reason max_tokens) → "응답이 잘림" 오류 · 한 번만 · 리스크는 그 사람 코드 판정 (agents.js 길)', async () => {
  const a = fake('cut');
  const e = await F.stfAsk(a.l, { system: 's', user: 'u', who: 'AGGR', schema: { type: 'object', properties: {} } }, rOpt('AGGR')).catch(x => x);
  assert.match(e.message, /응답이 잘림/); assert.ok(F.stfTimeout(e)); assert.equal(a.sent.length, 1);
  // agents.js: ⏱ v228.85 태오·민호는 바로 그 사람 코드 판정 · 서진만 20초 딱 한 번 더 (깊이 내려 다시 묻는 길 없음)
  const src = read('app/js/agents.js');
  assert.match(src, /try \{ r = await \(so \? call\(so\.timeoutMs, so\) : call\(tmo\)\); \} catch \(e0\) \{/);
  assert.match(src, /if \(who !== 'NEUT' \|\| budgetOut\(ctx\.day, ctx\.cfg\) \|\| isCreditErr\(e0\) \|\| \/응답이 잘림\/\.test\(String\(e0\?\.message \|\| ''\)\)\) throw e0;/);
  assert.match(src, /r = await call\(rt2, so\); \/\/ 한 번만/);
  assert.ok(!/깊게로 한 번 더 봅니다/.test(src));
  assert.match(src, /return fbv\(e\?\.timeout \? 'timeout' : 'error'/, '그 사람만 코드 판정');
});

test('↩ 자동 복귀: 토론·리스크는 안 봄 (저장된 쉼 기록은 무시하고 지움) · 기찬·영민(분석)은 그대로', () => {
  mem.clear();
  const at = Date.parse('2026-12-20T00:00:00Z'), now = at + 2 * DAY, cfg = { stfPlan: 'on' };
  assert.deepEqual([...F.STF_REV], ['ana']);
  const st = { at, cut: at + DAY, dbt: { ph: 'rest', until: now + DAY, offAt: at + DAY }, risk: { ph: 'rest', until: now + DAY }, ana: { ph: 'on', from: at } };
  localStorage.setItem('pt.stfSt', JSON.stringify(st));
  assert.equal(F.stfRest('dbt', now), false); assert.equal(F.stfRest('risk', now), false);
  assert.ok(F.stfLive(cfg, 'dbt', now) && F.stfLive(cfg, 'risk', now)); assert.ok(F.stfOpt(cfg, 'risk', 'NEUT', now));
  assert.deepEqual(F.stfSlim([], now).rest, undefined, '현황판에 토론·리스크 쉼 안 보임');
  assert.doesNotMatch(F.stfLine(cfg, [], now), /토론 예전 모델|리스크 예전 모델/);
  assert.equal(F.stfTick(cfg, [], now), null);
  const saved = JSON.parse(localStorage.getItem('pt.stfSt'));
  assert.deepEqual(saved, { at, cut: at + DAY, ana: { ph: 'on', from: at } }, '옛 쉼 기록 지움 · 분석이 cut 앞부터 세면 cut 은 남김 · 분석은 그대로');
  // 분석이 cut 뒤부터 세면(쉬고 돌아옴) cut 도 지움
  localStorage.setItem('pt.stfSt', JSON.stringify({ ...st, ana: { ph: 'on', from: at + 1.5 * DAY } }));
  assert.equal(F.stfTick(cfg, [], now), null);
  assert.deepEqual(JSON.parse(localStorage.getItem('pt.stfSt')), { at, ana: { ph: 'on', from: at + 1.5 * DAY } });
  // 분석이 쉰 적 없으면(from 없음) cut 남김 → 분석 비교 구간이 cut 뒤로 그대로 (예전에 뺀 거래로 다시 판정 안 함)
  localStorage.setItem('pt.stfSt', JSON.stringify({ at, cut: at + DAY, dbt: { ph: 'rest', until: now + DAY } }));
  const tr = Array.from({ length: 24 }, (_, i) => ({ mode: 'live', mno: 900 + i, pct: i % 2 ? -0.9 : -0.1, opened: new Date(at + 0.5 * DAY + i * 60e3).toISOString() })); // 전부 cut 앞 · 나쁜 거래 24건 (cut 을 지우면 분석이 쉼)
  F.stfTick(cfg, tr, now);
  const s3 = JSON.parse(localStorage.getItem('pt.stfSt'));
  assert.equal(s3.cut, at + DAY, 'cut 남김'); assert.equal(s3.dbt, undefined); assert.notEqual(s3.ana?.ph, 'rest', 'cut 앞 거래로 분석을 쉬게 하지 않음');
  // 분석 쉼은 그대로 보임
  localStorage.setItem('pt.stfSt', JSON.stringify({ at, ana: { ph: 'rest', until: now + DAY } }));
  assert.equal(F.stfLive(cfg, 'ana', now), false); assert.deepEqual(F.stfAna(cfg, 8000, now), {});
  assert.ok(F.stfSlim([], now).rest.ana); assert.match(F.stfLine(cfg, [], now), /분석 예전 모델로 쉬는 중/);
  // 환산표 섞임 막기(기찬·영민만 · stfSt.at 기준)는 그대로
  assert.match(read('app/js/scorelearn.js'), /const STF_CAL = \['NOVA', 'VIBE'\];/);
});

test('💸 값 어림·예산: 한 번 최대 출력 8000 토큰 × Haiku 출력값 (⏱ v228.85 · 예전 16000 의 절반) · README 숫자와 같음', () => {
  const out = PRICES['claude-haiku-5-5'][1];
  const usd = F.STF.dbt.maxTokens / 1e6 * out;
  assert.equal(F.STF.risk.maxTokens, F.STF.dbt.maxTokens);
  assert.ok(Math.abs(usd - 0.004) < 1e-9, String(usd));
  const rd = read('app/README.md'), s85 = rd.slice(rd.indexOf('\n## v228.86 ⏱'), rd.indexOf('\n## v228.85')); assert.match(s85, /8000/);
  const sec = rd.slice(rd.indexOf('\n## v228.84'), rd.indexOf('\n## v228.83'));
  assert.match(sec, /16000/); assert.match(sec, /\$0\.008/); assert.ok(!/xhigh|매우 깊게|12000/.test(sec.replace(/매우 깊게\)로 가려던 계획은 취소/, '')), sec);
});

test('📦 옮기기 (stfV2): 토론·리스크 칸에 깊이 글자가 남아 있으면 한 번만 정리 · 백업도 · 새 폰은 필요 없음', () => {
  mem.clear();
  assert.equal(S.DEFAULT_SETTINGS.stfV2, 1);
  const old = { stfPlan: 'on', stfV1: 1, agentModels: { BULL: 'max', BEAR: 'xhigh', AGGR: 'stf', NEUT: 'claude-sonnet-5-6', CONS: 'xhigh', ACE: 'hk', NOVA: 'claude-haiku-5-5' }, agentEffort: { BULL: 'max', NEUT: 'xhigh', ACE: 'max' } };
  localStorage.setItem('pt.settings', JSON.stringify(old));
  assert.equal(S.stfHiMigrate(localStorage), true);
  const v = JSON.parse(localStorage.getItem('pt.settings'));
  assert.equal(v.agentModels.BULL, S.DEFAULT_SETTINGS.agentModels.BULL); assert.equal(v.agentModels.BEAR, 'claude-haiku-5-5'); assert.equal(v.agentModels.CONS, 'claude-haiku-5-5');
  assert.equal(v.agentModels.AGGR, 'stf'); assert.equal(v.agentModels.NEUT, 'claude-sonnet-5-6', '직접 고른 모델은 그대로');
  assert.equal(v.agentModels.ACE, 'hk', '승우 칸 그대로');
  assert.deepEqual(v.agentEffort, { BULL: 'high', NEUT: 'high', ACE: 'max' }, '승우 깊이는 그대로');
  assert.equal(v.stfV2, 1); assert.equal(v.stfPlan, 'on');
  assert.equal(S.stfHiMigrate(localStorage), false, '두 번째는 안 함');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.stfV2 >= 1\)\) stfHiFix\(o\)/);
  // 1층 모델 켜진 저장 설정은 손대지 않아도 새 상수를 씀
  assert.equal(F.stfOpt({ stfPlan: 'on' }, 'dbt', '', 0, {}).effort, 'high');
  void B;
});
