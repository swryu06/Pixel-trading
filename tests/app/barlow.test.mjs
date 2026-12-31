// 📉 v228.98 기준 점수 반만 내리기 (0.75·1.25·1.75 · 자동 복귀)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const BLm = await import('../../app/js/barlow.js');
const SB = await import('../../app/js/scorebar.js');
const EV = await import('../../app/js/evgate.js');
const J = await import('../../app/js/journal.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const L = await import('../../app/js/levers.js');
const { runResearch, scoreNeed, needOf } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

test('📉 끔 = 예전 1·1.5·2 그대로 · 켬 = 0.75·1.25·1.75 · 쉬는 중 = 예전', () => {
  mem.clear(); BLm._setBl(false);
  assert.equal(BLm.blTick({ barLow: 'off' }, []), null);
  assert.deepEqual(['risk_on', 'neutral', 'risk_off', undefined].map(scoreNeed), [1, 1.5, 2, 1]);
  assert.equal(needOf({ regime: 'neutral' }), 1.5);
  assert.deepEqual(BLm.blTeam(), {});
  assert.equal(BLm.blTick({}, []), null, '칸 없는 옛 설정 조각 = 끔');
  assert.equal(scoreNeed('risk_on'), 1);
  BLm.blTick({ barLow: 'auto' }, []);
  assert.deepEqual(['risk_on', 'neutral', 'risk_off', undefined].map(scoreNeed), [0.75, 1.25, 1.75, 0.75]);
  assert.deepEqual(BLm.blTeam(), { brl: 1 });
  assert.ok(Number.isFinite(BLm.blState().at));
  BLm.blTick({ barLow: 'off' }, []); assert.equal(scoreNeed('risk_off'), 2, '끄면 바로 예전');
  S.save('barLowSt', { at: 1, ph: 'rest', until: Date.now() + DAY });
  BLm.blTick({ barLow: 'auto' }, []); assert.equal(scoreNeed('risk_on'), 1, '쉬는 중 = 예전');
  BLm.blTick({ barLow: 'on' }, []); assert.equal(scoreNeed('risk_on'), 0.75, "'on' 은 쉬지 않음");
  assert.equal(BLm.blSync({ barLow: 'off' }), false); assert.equal(scoreNeed('neutral'), 1.5);
});

test('📉 분위기 묶기: 낮춘 기본 기준도 같은 분위기 (하루 요약 · 🎯 관문 입력)', () => {
  assert.deepEqual([1, 1.5, 2, 0.75, 1.25, 1.75, 1.3].map(SB.regOfNeed), ['risk_on', 'neutral', 'risk_off', 'risk_on', 'neutral', 'risk_off', null]);
  const f = (nb, total) => EV.featOf({ src: 'TEAM', total, need: nb, needBase: nb, parts: {} });
  const i = EV.FEATS.indexOf('ROFF'), j = EV.FEATS.indexOf('RON');
  assert.equal(f(1.75, 2)[i], 1); assert.equal(f(2, 2)[i], 1); assert.equal(f(0.75, 2)[j], 1); assert.equal(f(1.25, 2)[i], 0);
  const at = '2026-12-20T03:00:00.000Z';
  const rows = [{ src: 'TEAM', at, market: 'KRW-A', total: 1, need: 0.75, needBase: 0.75, brl: 1, xr: 0.5 }, { src: 'TEAM', at: '2026-12-20T04:00:00.000Z', market: 'KRW-B', total: 1.9, need: 1.75, needBase: 1.75, brl: 1, xr: -0.2 }];
  const r = SB.summarizeDay(rows);
  assert.ok(r.risk_on?.c?.p0, '0.75 기준 + 0.25 = 통과 칸'); assert.ok(r.risk_off?.c?.p0);
  assert.equal(r.risk_on.m[1], 1, '실제 기준 통과');
});

test('📉 거래 brl:1 (fillMeas) · 낮춘 기준일 때만', () => {
  BLm._setBl(true);
  assert.equal(J.fillMeas({ planPx: 100, avg: 101 }).brl, 1);
  assert.equal(J.fillMeas({}), null, '측정 없으면 그대로 null');
  BLm._setBl(false);
  assert.ok(!('brl' in J.fillMeas({ planPx: 100, avg: 101 })));
});

const tr = (at, pct, bl) => ({ mode: 'live', pct, mno: 1, opened: new Date(at).toISOString(), at: new Date(at + 600e3).toISOString(), ...(bl ? { brl: 1 } : {}) });
test('📉 자동 복귀: 낮춘 기준 거래 20건↑ 전 40건보다 나쁘고 t<−1 → 3일 예전 → 다시 (그 뒤 거래만)', () => {
  mem.clear();
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  BLm.blTick({ barLow: 'auto' }, [], t0); assert.equal(BLm.blState().at, t0);
  const before = Array.from({ length: 40 }, (_, i) => tr(t0 - (i + 1) * 3600e3, i % 2 ? 0.6 : 0.2));
  const bad = Array.from({ length: 19 }, (_, i) => tr(t0 + (i + 1) * 3600e3, i % 2 ? -0.5 : -0.1, true));
  const untagged = Array.from({ length: 10 }, (_, i) => tr(t0 + (i + 1) * 3500e3, -3, false)); // brl 없는 거래는 안 셈
  assert.equal(BLm.blTick({ barLow: 'auto' }, [...before, ...bad, ...untagged], t0 + 30 * 3600e3), null, '19건은 아직');
  assert.equal(BLm.barLive(), true);
  const all = [...before, ...bad, tr(t0 + 25 * 3600e3, -0.3, true), ...untagged], now = t0 + 40 * 3600e3;
  assert.equal(BLm.blTick({ barLow: 'on' }, all, now), null, "'on' 은 되돌리지 않음");
  const s = BLm.blTick({ barLow: 'auto' }, all, now);
  assert.match(s.say[0], /↩ 📉 기준 점수 반만 내리기: 낮춘 기준으로 산 회의 거래 20건 .* 3일 예전 기준 1·1\.5·2/);
  assert.equal(BLm.barLive(), false); assert.equal(scoreNeed('risk_on'), 1);
  assert.equal(BLm.blState().ph, 'rest');
  assert.equal(BLm.blTick({ barLow: 'auto' }, all, now + DAY), null); assert.equal(scoreNeed('neutral'), 1.5, '쉬는 동안 예전');
  const s3 = BLm.blTick({ barLow: 'auto' }, all, now + 3 * DAY + 1);
  assert.match(s3.say[0], /3일 쉼 끝 → 다시 0\.75/); assert.equal(scoreNeed('risk_off'), 1.75);
  assert.equal(BLm.blTick({ barLow: 'auto' }, all, now + 3 * DAY + 2), null, '새로 셈 = 0건');
  assert.equal(BLm.blSlim({ barLow: 'auto' }, all, now + 3 * DAY + 2).n, 0);
  // 좋거나 섞인 결과는 안 되돌림
  mem.clear(); BLm.blTick({ barLow: 'auto' }, [], t0);
  const ok = Array.from({ length: 30 }, (_, i) => tr(t0 + (i + 1) * 3600e3, i % 2 ? 0.7 : 0.1, true));
  assert.equal(BLm.blTick({ barLow: 'auto' }, [...before, ...ok], t0 + 40 * 3600e3), null);
  BLm._setBl(false);
});

// ── 회의 ──────────────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const fakeLLM = picks => ({ async ask(q) {
  const { who } = q;
  const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
  let j;
  if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
  else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
  else return { text: '모름', json: null };
  return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
} });
const W = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 0.45 } };
const ctx = cfg => ({
  cfg: { ...S.DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: W, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65,
});
const io = () => ({ said: [], busy() {}, say(a, t) { this.said.push([a, t]); }, note() {}, recall: () => [] });
test('📉 회의: 끔 = 기준 1 (0.9점 못 넘음) · 켬 = 기준 0.75 (넘음) · 회의 말 · 결과 brl·needBase', async () => {
  mem.clear();
  const i0 = io(), r0 = await runResearch(fakeLLM(PICKS), ctx({ barLow: 'off' }), i0);
  assert.equal(r0.needBase, 1); assert.equal(r0.need, 1); assert.ok(!('brl' in r0));
  assert.ok(!i0.said.some(([, t]) => /반만 내림/.test(t)));
  assert.equal(r0.board.find(b => b.market === 'KRW-AAA').total, 0.9);
  assert.match(i0.said.map(x => x[1]).join('\n'), /기준\(1점\)에 못 미칩니다/);
  const i1 = io(), r1 = await runResearch(fakeLLM(PICKS), ctx({ barLow: 'auto' }), i1);
  assert.equal(r1.needBase, 0.75); assert.equal(r1.need, 0.75); assert.equal(r1.brl, 1);
  assert.ok(i1.said.some(([a, t]) => a === 'VIBE' && /📉 위험 선호 기준 0\.75 \(반만 내림 · 예전 1\)/.test(t)));
  assert.ok(!/기준\(0\.75점\)에 못 미칩니다/.test(i1.said.map(x => x[1]).join('\n')), '0.9점이 0.75 기준을 넘음');
  assert.equal(scoreNeed(r1.regime), r1.needBase, '엔진 기록(scoreNeed)과 회의 결과가 같은 기준');
  BLm._setBl(false);
});

test('📉 설정 4곳 · 옮기기 · 백업 · 📋 줄 · 서버 → 폰', () => {
  assert.equal(S.DEFAULT_SETTINGS.barLow, 'auto'); assert.equal(S.DEFAULT_SETTINGS.blV1, 1);
  const [grp, label, hint] = U.FIELDS.barLow;
  assert.equal(grp, 'proof'); assert.ok(label.length <= 24, label); assert.ok(hint.length <= 40, hint);
  assert.match(read('app/index.html'), /<select name="barLow"><option value="auto">/);
  const m = read('app/js/main.js'); assert.match(m, /f\.elements\.barLow\.value = \['auto', 'on', 'off'\]/); assert.match(m, /c\.barLow = \['on', 'off'\]\.includes\(v\) \? v : 'auto'/);
  const ls = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); } };
  ls.setItem('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.blMigrate(ls), true); assert.equal(JSON.parse(ls.getItem('pt.settings')).barLow, 'auto');
  ls.setItem('pt.settings', JSON.stringify({ barLow: 'off' })); S.blMigrate(ls); assert.equal(JSON.parse(ls.getItem('pt.settings')).barLow, 'off', '직접 고른 값은 그대로');
  assert.ok(B.LEVER_KEYS.includes('barLowSt'));
  assert.ok(L.LEVERS.some(l => l.key === 'barLow'));
  assert.match(read('app/sw.js'), /'js\/barlow\.js'/);
  assert.match(read('app/js/srvhost.js'), /brl: \(\(\) => \{ try \{ return brlSlim\(cfg, trades, now\)/);
  assert.match(read('app/js/viewer.js'), /st\.brl = brlIn\(M\.brl\) \|\| undefined;/);
  const now = Date.now(); mem.clear(); S.save('barLowSt', { at: now - DAY, ph: 'rest', until: now + DAY, n: 21, mean: -0.4 });
  const s = BLm.blIn(JSON.parse(JSON.stringify(BLm.blSlim({ barLow: 'auto' }, [], now))));
  assert.equal(s.ph, 1); assert.match(BLm.blLine({ barLow: 'auto' }, s), /쉬는 중/);
  assert.match(BLm.blLine({ barLow: 'auto' }, { n: 3, mean: 0.2 }), /기준 0\.75·1\.25·1\.75 \(반만 내림\)/);
  assert.match(BLm.blLine({ barLow: 'off' }, {}), /끔/); assert.equal(BLm.blSlim({ barLow: 'off' }, [], now), undefined);
  assert.deepEqual(BLm.blIn({ n: -3, mean: 'x' }), { n: 0 });
});

test('📉 리뷰 고침: ⚙ 켬(되돌림 없음)은 예전 쉼 기록이 남아도 쉬는 중이라 안 보임 · formToCfg(미리 보기)는 기준표를 안 바꿈 · 저장 뒤 blSync', () => {
  const now = Date.now();
  assert.doesNotMatch(BLm.blLine({ barLow: 'on' }, { ph: 1, u: now + DAY, n: 0 }, now), /쉬는 중/);
  assert.match(BLm.blLine({ barLow: 'on' }, { ph: 1, u: now + DAY, n: 0 }, now), /되돌림 없음/);
  const m = read('app/js/main.js'), f = m.slice(m.indexOf('function formToCfg('), m.indexOf('\n}\n', m.indexOf('function formToCfg(')));
  assert.ok(!/blSync\(/.test(f), 'formToCfg 는 미리 보기(crewIdle·srvPending)에도 쓰임');
  assert.match(m, /S\.saveSettings\(c\);\n  const running = !!engine\.timer; engine\.stop\(\); engine\.reload\(\);\n  try \{ blSync\(engine\.cfg\); \}/);
  // 'on' 에서 예전 쉼이 끝나도 '쉼 끝' 말 없음 (원래 켜져 있었음)
  mem.clear(); BLm._setBl(false);
  S.save('barLowSt', { at: now - 10 * DAY, ph: 'rest', until: now - 1000, cut: now - 4 * DAY });
  assert.equal(BLm.blTick({ barLow: 'on' }, [], now), null); assert.equal(BLm.barLive(), true);
});
