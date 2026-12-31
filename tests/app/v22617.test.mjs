// 🧠 v226.17 승우 Opus 5.6 · Sonnet 직원 5.6 · 승우 AI 로만 결재
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LLM, PRICES, cacheReadX, costUSD, thinkOff, DOWN56, WARN56, modelUnavailable, paramRejected, FABLE_STEP } from '../../app/js/llm.js';
import * as S from '../../app/js/store.js';
import { aceSkip, aceRow, aceStats, aceCode } from '../../app/js/acecode.js';
import { REFLECT_MODEL, SELL_MODEL } from '../../app/js/agents.js';
import { REVIEW_MODEL } from '../../app/js/review.js';
import { CHIEF_MODEL } from '../../app/js/chief.js';

const ok = (text, extra = {}) => ({ content: [{ type: 'text', text }], usage: { input_tokens: 1000, output_tokens: 100 }, stop_reason: 'end_turn', ...extra });
const mk = (create, agentModels = { ACE: 'claude-opus-5-6', ZEN: 'claude-sonnet-5-6' }) => {
  const cost = [], warn = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', agentModels, onCost: (usd, tok, who) => cost.push({ usd, who }), onWarn: (say, why) => warn.push({ say, why }) });
  l.netWaits = [];
  l.client = { beta: { messages: { create } } };
  return { l, cost, warn };
};
const err = (status, message) => Object.assign(new Error(`${status} ${message}`), { status });

test('값: Opus 5.6 $4/$20 · Sonnet 5.6 $2/$10 · 캐시 읽기 5%', () => {
  assert.deepEqual(PRICES['claude-opus-5-6'], [4, 20]);
  assert.deepEqual(PRICES['claude-sonnet-5-6'], [2, 10]);
  assert.equal(cacheReadX('claude-opus-5-6'), 0.05);
  assert.equal(cacheReadX('claude-sonnet-5-6'), 0.05);
  assert.equal(cacheReadX('claude-haiku-5-5'), 0.1);
  const usd = costUSD('claude-opus-5-6', { input_tokens: 1e6, output_tokens: 1e6, cache_read_input_tokens: 1e6 });
  assert.ok(Math.abs(usd - (4 + 20 + 0.2)) < 1e-9, String(usd));
  assert.deepEqual(thinkOff('claude-sonnet-5-6'), { thinking: { type: 'between_tools' } }, 'Sonnet 5.6 도 생각 끄기 시도 (거절되면 빼고 다시)');
  assert.deepEqual(thinkOff('claude-opus-5-6'), {});
  assert.deepEqual(DOWN56, { 'claude-opus-5-6': 'claude-opus-5-5', 'claude-sonnet-5-6': 'claude-sonnet-5-5' });
});

test('기본 모델: 승우 Fable 5.2 (🧠 v226.34 · v226.17 은 Opus 5.6) · Sonnet 직원 5.6 · Haiku 그대로 · 코드 판정 끔', () => {
  const D = S.DEFAULT_SETTINGS;
  assert.equal(D.model, 'claude-opus-5-6');
  assert.equal(D.agentModels.ACE, 'claude-fable-5-2');
  for (const k of ['ZEN', 'TARO', 'BLITZ']) assert.equal(D.agentModels[k], 'claude-sonnet-5-6', k);
  for (const k of ['NOVA', 'DIANA', 'VIBE', 'LEVI', 'AGGR', 'NEUT', 'BULL', 'BEAR', 'CONS']) assert.equal(D.agentModels[k], 'claude-haiku-5-5', k); // 🧠 v228.76 토론·리스크 Haiku (1층 모델)
  assert.ok(!Object.values(D.agentModels).includes('claude-sonnet-5-5'));
  assert.equal(REFLECT_MODEL, 'claude-sonnet-5-6'); assert.equal(SELL_MODEL, 'claude-sonnet-5-6');
  assert.equal(REVIEW_MODEL, 'claude-sonnet-5-6'); assert.equal(CHIEF_MODEL, 'claude-sonnet-5-6');
  assert.equal(D.aceCode, false);
  const src = fs.readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(new URL(`../../app/js/${f}`, import.meta.url), 'utf8')).join('\n');
  assert.ok(!/export const \w+ = 'claude-(sonnet|opus)-5-5'/.test(src), '5.5 로 박아 둔 모델 상수 없음');
});

const memLS = init => { const m = new Map(Object.entries(init)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };

test('한 번만 옮김: 예전 기본값만 새 모델 · 직접 고른 값은 그대로 · 코드 판정 끔 · 알림 한 번 · 승우 모델 바뀐 시각', () => {
  const v = { model: 'claude-opus-5-5', aceCode: true, agentModels: { ACE: 'claude-fable-5-2', ZEN: 'claude-sonnet-5-5', TARO: 'claude-opus-5-5', BULL: 'claude-sonnet-5-5', NOVA: 'claude-sonnet-5-5', AGGR: 'claude-haiku-5-5', CONS: 'claude-haiku-5-5' } };
  const ls = memLS({ 'pt.settings': JSON.stringify(v) });
  S.model56(ls, 1000);
  const w = JSON.parse(ls.getItem('pt.settings'));
  assert.equal(w.model, 'claude-opus-5-6');
  assert.equal(w.agentModels.ACE, 'claude-opus-5-6');
  assert.equal(w.agentModels.ZEN, 'claude-sonnet-5-6');
  assert.equal(w.agentModels.BULL, 'claude-sonnet-5-6');
  assert.equal(w.agentModels.TARO, 'claude-opus-5-5', '직접 고른 Opus 는 그대로');
  assert.equal(w.agentModels.NOVA, 'claude-sonnet-5-5', '기본값이 아닌 Sonnet(직접 고름)은 그대로');
  assert.equal(w.agentModels.CONS, 'claude-haiku-5-5', '직접 고른 Haiku 그대로');
  assert.equal(w.aceCode, false, '코드 판정 한 번 끔');
  assert.equal(w.model56Say, 1); assert.equal(w.model56V, 1);
  assert.deepEqual(JSON.parse(ls.getItem('pt.aceEra')), { at: 1000, from: 'claude-fable-5-2', to: 'claude-opus-5-6' });
  // 두 번째는 안 함 (대표님이 다시 켠 코드 판정·고른 모델 그대로)
  w.aceCode = true; w.agentModels.ACE = 'claude-fable-5-2'; ls.setItem('pt.settings', JSON.stringify(w));
  S.model56(ls, 2000);
  const x = JSON.parse(ls.getItem('pt.settings'));
  assert.equal(x.aceCode, true); assert.equal(x.agentModels.ACE, 'claude-fable-5-2');
  assert.equal(JSON.parse(ls.getItem('pt.aceEra')).at, 1000);
  assert.equal(S.MODEL56.say, '🧠 직원 모델 바꿈: 승우 Opus 5.6 · Sonnet 직원 5.6');
});

test('옮김: 승우를 직접 Opus 5.5 로 골랐으면 그대로 (승우 모델 안 바뀜 → aceEra 없음)', () => {
  const ls = memLS({ 'pt.settings': JSON.stringify({ model: 'claude-sonnet-5-5', agentModels: { ACE: 'claude-opus-5-5' } }) });
  S.model56(ls, 5);
  const w = JSON.parse(ls.getItem('pt.settings'));
  assert.equal(w.agentModels.ACE, 'claude-opus-5-5');
  assert.equal(w.model, 'claude-sonnet-5-5', 'AI 모델도 직접 고른 값 그대로');
  assert.equal(ls.getItem('pt.aceEra'), null);
});

test('승우 AI 로만: 코드 판정은 직접 켰을 때만 대신 · 꺼짐/없음/예전 true 아님 → 늘 승우', () => {
  const views = { AGGR: { approve: false }, NEUT: { approve: false }, CONS: { approve: true } };
  const code = aceCode({ verdict: 'BUY', conviction: 70 }, views, 60);
  assert.equal(code.decision, 'HOLD');
  const log = Array.from({ length: 80 }, (_, i) => ({ at: 10 + i, market: 'X', code: 'HOLD', ace: 'HOLD', conf: 20, need: 60, probe: false, via: 'meet' }));
  assert.equal(aceSkip({}, code, log, 'meet', 0), false, '설정 없음 = 끔');
  assert.equal(aceSkip({ aceCode: false }, code, log, 'meet', 0), false);
  assert.equal(aceSkip({ aceCode: 'true' }, code, log, 'meet', 0), false, 'true 만');
  assert.equal(aceSkip({ aceCode: true }, code, log, 'wait', 0), false, '대기 작전 결재는 켜도 늘 승우');
  const on = [0, 1, 2, 3, 4].map(k => aceSkip({ aceCode: true }, code, log.slice(0, 75 + k), 'meet', 0));
  assert.ok(on.some(Boolean), '직접 켜면 예전처럼 (증명된 뒤)');
  assert.equal(aceSkip({ aceCode: true }, code, log, 'meet', 1e9), false, '승우 모델 바뀐 뒤 줄이 모자라면 안 씀');
  assert.equal(aceStats(log, 'meet', 50).hold.n, 39, '모델 바뀐 뒤 줄만 셈');
  // 코드 판정은 그림자로 계속 계산·기록 (승우 답 + 모델)
  const r = aceRow({ market: 'X', code, a: { decision: 'BUY', confidence: 70, size_multiplier: 0.5 }, need: 60, model: 'claude-opus-5-6' });
  assert.equal(r.code, 'HOLD'); assert.equal(r.ace, 'BUY'); assert.equal(r.model, 'claude-opus-5-6');
  assert.equal(aceRow({ market: 'X', code, a: code, skip: true, model: 'x' }).model, undefined, '코드가 대신한 줄엔 모델 없음');
  const ag = fs.readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');
  assert.equal((ag.match(/aceSkip\(/g) || []).length, 2, '코드 대신 길은 aceSkip 두 곳뿐');
  assert.equal((ag.match(/model: aceM/g) || []).length, 2, '두 결재 모두 모델 기록');
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /f\.elements\.aceCode\.value = String\(c\.aceCode === true\)/);
});

test('승우 요청: Opus 5.6 · 깊이 그대로(high) · 대체 모델 설정 · 결과에 모델', async () => {
  const seen = [];
  const { l } = mk(async r => { seen.push(r); return ok('{"a":1}'); });
  const r = await l.ask({ system: 's', user: 'u', effort: 'high', who: 'ACE', schema: { type: 'object' } });
  assert.equal(seen[0].model, 'claude-opus-5-6');
  assert.equal(seen[0].output_config.effort, 'high', 'Fable 낮춤 없음');
  assert.equal(seen[0].fallbacks, 'default');
  assert.equal(r.model, 'claude-opus-5-6');
  assert.equal(FABLE_STEP.high, 'medium', 'Fable 낮춤은 Fable 에만');
});

test('5.6 모델을 못 쓰면(404) 그 요청을 5.5 로 · 알림 한 번 · 이번 실행 동안 5.5', async () => {
  const seen = [];
  const { l, warn } = mk(async r => { seen.push(r.model); if (r.model.endsWith('5-6')) throw err(404, '{"type":"error","error":{"type":"not_found_error","message":"model: claude-opus-5-6"}}'); return ok('{}'); });
  const r = await l.ask({ system: 's', user: 'u', who: 'ACE', schema: { type: 'object' } });
  assert.deepEqual(seen, ['claude-opus-5-6', 'claude-opus-5-5']);
  assert.equal(r.model, 'claude-opus-5-5');
  await l.ask({ system: 's', user: 'u', who: 'ACE' });
  assert.equal(seen[2], 'claude-opus-5-5', '다음부터 바로 5.5');
  await l.ask({ system: 's', user: 'u', who: 'ZEN' });
  assert.deepEqual(seen.slice(3), ['claude-sonnet-5-6', 'claude-sonnet-5-5']);
  assert.equal(warn.length, 2, '모델마다 한 번');
  assert.equal(warn[0].say, WARN56);
  assert.equal(WARN56, '⚠ 5.6 모델을 못 써서 5.5로 했어요');
  assert.equal(modelUnavailable({ status: 400, message: 'Your credit balance is too low to access the model' }), false);
  assert.equal(modelUnavailable({ status: 400, message: 'thinking.type: between_tools is not supported for this model' }), false, '생각 칸 문제는 칸 빼기로');
  assert.equal(modelUnavailable({ status: 500, message: 'x' }), false);
});

test('선택 칸을 400 으로 거절하면 그 칸만 빼고 한 번 더 · 그 모델엔 다음부터 안 보냄', async () => {
  const seen = [];
  const { l } = mk(async r => { seen.push({ m: r.model, fb: r.fallbacks, th: r.thinking }); if (r.fallbacks) throw err(400, 'invalid_request_error: fallbacks: unsupported for this model (beta server-side-fallback-2026-07-01)'); return ok('{}'); });
  await l.ask({ system: 's', user: 'u', who: 'ZEN' });
  assert.deepEqual(seen, [{ m: 'claude-sonnet-5-6', fb: 'default', th: undefined }, { m: 'claude-sonnet-5-6', fb: undefined, th: undefined }]);
  await l.ask({ system: 's', user: 'u', who: 'ZEN' });
  assert.equal(seen.length, 3); assert.equal(seen[2].fb, undefined, '이번 실행 동안 안 보냄');
  await l.ask({ system: 's', user: 'u', who: 'ACE' });
  assert.equal(seen[3].fb, 'default', '다른 모델은 그대로 보냄 (모델별 기억)');
  assert.equal(paramRejected({ status: 400, message: 'thinking.type.disabled: not supported' }), 'thinking');
  assert.equal(paramRejected({ status: 400, message: 'credit balance is too low' }), null);
  assert.equal(paramRejected({ status: 404, message: 'thinking' }), null);
  // 생각 끄기 칸 (Sonnet 5.5 between_tools) 도 같은 규칙
  const s2 = [];
  const { l: l2 } = mk(async r => { s2.push(r.thinking?.type || null); if (r.thinking) throw err(400, 'thinking: between_tools not supported'); return ok('{}'); }, { ZEN: 'claude-sonnet-5-5' });
  await l2.ask({ system: 's', user: 'u', who: 'ZEN', noThink: true, effort: 'low' });
  assert.deepEqual(s2, ['between_tools', null]);
  // 고칠 수 없는 400 은 그대로 실패 (한 번만)
  let n = 0;
  const { l: l3 } = mk(async () => { n++; throw err(400, 'messages: bad'); });
  await assert.rejects(l3.ask({ system: 's', user: 'u', who: 'ACE' }), /bad/);
  assert.equal(n, 1);
});

test('5.6 거절(refusal)·혼잡(529)은 그 요청만 5.5 로 한 번 더 (기억 안 함)', async () => {
  const seen = [];
  const { l, cost } = mk(async r => { seen.push(r.model); return r.model === 'claude-opus-5-6' ? ok('', { stop_reason: 'refusal' }) : ok('{"d":1}'); });
  const r = await l.ask({ system: 's', user: 'u', who: 'ACE', schema: { type: 'object' } });
  assert.deepEqual(seen, ['claude-opus-5-6', 'claude-opus-5-5']);
  assert.deepEqual(r.json, { d: 1 });
  assert.equal(cost.length, 1); assert.ok(cost[0].usd > (1000 * 4 + 100 * 20) / 1e6 * 1.9, '두 요청 값 모두 셈');
  await l.ask({ system: 's', user: 'u', who: 'ACE', schema: { type: 'object' } });
  assert.equal(seen[2], 'claude-opus-5-6', '다음엔 다시 5.6');
  const s2 = [];
  const { l: l2, warn } = mk(async r => { s2.push(r.model); if (r.model === 'claude-opus-5-6') throw err(529, 'overloaded_error'); return ok('{}'); });
  await l2.ask({ system: 's', user: 'u', who: 'ACE' });
  assert.deepEqual(s2, ['claude-opus-5-6', 'claude-opus-5-5']);
  assert.equal(warn.length, 0, '혼잡은 알림 없음');
  // 5.5 도 거절하면 그대로 거절 오류
  const { l: l3 } = mk(async () => ok('', { stop_reason: 'refusal' }));
  await assert.rejects(l3.ask({ system: 's', user: 'u', who: 'ACE' }), /거절/);
});

test('Fable 을 못 쓰면 Opus 5.6 으로 (원래 깊이) · Fable 은 ⚙에 남음', async () => {
  const seen = [];
  const { l } = mk(async r => { seen.push({ m: r.model, e: r.output_config.effort }); if (r.model === 'claude-fable-5-2') throw err(400, 'claude-fable-5-2 requires 30-day data retention'); return ok('{}'); }, { ACE: 'claude-fable-5-2' });
  await l.ask({ system: 's', user: 'u', effort: 'high', who: 'ACE' });
  assert.deepEqual(seen, [{ m: 'claude-fable-5-2', e: 'medium' }, { m: 'claude-opus-5-6', e: 'high' }]);
  const html = fs.readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  const m = html.match(/<select name="am-ACE">([\s\S]*?)<\/select>/);
  assert.deepEqual([...m[1].matchAll(/value="([^"]+)"/g)].map(x => x[1]), ['hk', 'claude-fable-5-2', 'claude-opus-5-6', 'claude-opus-5-5', 'claude-sonnet-5-6', 'claude-sonnet-5-5']); // 👔 v228.68 Haiku 칸 맨 앞 // 🧠 v226.34 Fable 기본
  assert.match(html.match(/<select name="am-ZEN">([\s\S]*?)<\/select>/)[1], /claude-sonnet-5-6/);
  assert.match(html.match(/<select name="model">([\s\S]*?)<\/select>/)[1], /claude-opus-5-6/);
  assert.match(html.match(/<select name="aceCode">([\s\S]*?)<\/select>/)[1], /^<option value="false">/);
});

test('확신도 눈금: 승우 모델이 바뀌면 처음부터 (그림자 · 바뀐 뒤 줄만)', async () => {
  const { calMaybe, calSt } = await import('../../app/js/confcal.js');
  S.save('confCal', { dry: { on: true, d: -3, x0: 57, thr: 60, f: 1, since: 0, n: 50 } });
  S.save('aceEra', { at: 5000, from: 'claude-fable-5-2', to: 'claude-opus-5-6' });
  try {
    const r = calMaybe([], [], 'dry', 60, false, 9000);
    assert.equal(r.on, false); assert.equal(r.changed, true);
    const s = calSt('dry');
    assert.equal(s.on, false); assert.equal(s.since, 5000);
    assert.equal(S.aceEraAt(), 5000);
    const r2 = calMaybe([], [], 'dry', 60, false, 9500);
    assert.equal(calSt('dry').since, 5000, '두 번째부턴 그 뒤 줄로 이어감');
    assert.equal(r2.on, false);
  } finally { S.remove('aceEra'); S.remove('confCal'); }
});

test('README · 💸 카드 · 칩 글', () => {
  const rd = fs.readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8');
  assert.match(rd, /v226\.17 승우 Opus 5\.6 · Sonnet 5\.6 · 승우 AI로만 결재/);
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /AI\(.*로만 결재해요/);
  assert.match(main, /model56Say/);
});
