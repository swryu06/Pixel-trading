// 🌊 v228.x 상승장 회의 기준 완화: 1분 전체 시세(eng.polls)로 판정 · 쫓지 않기 · 기준 −0.5 · 이걸로만 넘은 후보 tdP → ai.td · ×0.5 (작은 쪽 하나) ·
//  자동 복귀 (최근 15건 · 8건↑ · 합 < −1.5% → 3일) · 콘솔 말 · 폰 보기 · 설정 네 곳 · 💾 · 📋 · 고정 파일
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as T from '../../app/js/tidebar.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(T.TD.st, {}); S.save('journal', []); T._tdReset(); };

// 전체 시세 기록: 지금·15분 전·60분 전 (코인 40개 · up 개가 r15% 오름 · 나머지 −0.1%)
function polls(now, { b15 = 0.4, b60 = 1, up = 28, r15 = 0.5, n = 40 } = {}) {
  const px0 = {}, px15 = {}, px60 = {};
  for (let i = 0; i < n; i++) { const m = `KRW-C${i}`; px0[m] = 1000; px15[m] = 1000 / (1 + (i < up ? r15 : -0.1) / 100); px60[m] = 1000; }
  px0['KRW-BTC'] = 1e8; px15['KRW-BTC'] = 1e8 / (1 + b15 / 100); px60['KRW-BTC'] = 1e8 / (1 + b60 / 100);
  return [{ at: now - 60 * MIN, px: px60 }, { at: now - 15 * MIN, px: px15 }, { at: now - 5 * MIN, px: px15 }, { at: now, px: px0 }];
}

test('알아보기: BTC 15분 · 오른 코인 비율 · 가운데값 · BTC 60분 (새 요청 없이 polls 만) · 모자라면 null', () => {
  const now = Date.now(), x = T.tdCalc(polls(now), now);
  assert.equal(x.b15, 0.4); assert.equal(x.b60, 1); assert.equal(x.n, 41); assert.equal(x.br, Math.round(29 / 41 * 100)); assert.equal(x.med, 0.5);
  assert.equal(T.tdCalc(polls(now).slice(-1), now), null, '15분 전 시세 없음');
  assert.equal(T.tdCalc(polls(now), now + 10 * MIN), null, '오래된 시세');
  assert.equal(T.tdCalc(polls(now, { n: 10 }), now), null, '코인 30개 아래');
  assert.equal(T.tdCalc(polls(now).filter((_, i) => i !== 0), now).b60, null, '60분 전 없음 → b60 null');
});

test('판정: 켜는 조건 · 쫓지 않기(60분 +2.5% · 15분 +1.5%) · BTC 급락·브레이커·큰 일정이면 안 켬', () => {
  const now = Date.now(), x = o => T.tdCalc(polls(now, o), now);
  assert.equal(T.tdJudge(x()).on, true);
  assert.equal(T.tdJudge(x({ b15: 0.3 })).on, false, 'BTC 0.3% 는 넘어야');
  assert.equal(T.tdJudge(x({ up: 20 })).on, false, '오른 코인 60% 아래');
  assert.equal(T.tdJudge(x({ r15: 0.15 })).on, false, '가운데값 0.2% 아래');
  assert.equal(T.tdJudge(x({ b60: 2.6 })).hard, 1, 'BTC 60분 급등');
  assert.equal(T.tdJudge(x({ b15: 1.6 })).hard, 1, 'BTC 15분 급등');
  assert.equal(T.tdJudge({ ...x(), b60: null }).on, false, '60분 모르면 안 켬');
  for (const f of [{ crash: 1 }, { brk: '서킷 브레이커' }, { bad: '큰 경제 일정' }]) assert.equal(T.tdJudge(x(), f).on, false, JSON.stringify(f));
  assert.deepEqual(T.tdFlags({ btcCrash: true, brakeLevel: 'steering', st: { kill: false }, cfg: { macroList: '2020-01-01 00:00 X' } }), { crash: 1, brk: '서킷 브레이커' });
  // 📅 큰 일정: 엔진 macroBlock 은 안 부름 (⚙ softGate 가 풀어 줘도 '' 가 아니라 일정 그대로 봄 · macroHit 안 바꿈)
  const kst = new Date(now + 9 * 3600e3).toISOString(), ev = `${kst.slice(0, 10)} ${kst.slice(11, 16)} FOMC`;
  let called = 0; const e2 = { brakeLevel: 'healthy', st: {}, cfg: { macroList: ev }, macroBlock: () => { called++; return ''; } };
  assert.deepEqual(T.tdFlags(e2), { bad: '큰 경제 일정' }); assert.equal(called, 0);
  assert.deepEqual(T.tdFlags({ ...e2, cfg: { macroList: ev, macroOn: false } }), {});
  // 깜빡임 막기: 켜져 있으면 끄는 문턱이 낮음 (BTC 15분 +0.2% · 오른 코인 55% · 가운데값 +0.15% → 켜진 채로 · 새로 켜지진 않음)
  const mid = { ...x(), b15: 0.2, br: 55, med: 0.15 };
  assert.equal(T.tdJudge(mid).on, false); assert.equal(T.tdJudge(mid, {}, true).on, true);
  assert.equal(T.tdJudge({ ...mid, b15: 0.1 }, {}, true).on, false); assert.equal(T.tdJudge({ ...x(), b15: 1.6 }, {}, true).hard, 1, '급등은 켜져 있어도 바로');
  assert.equal(T.tdOnSay({ b15: 0.4, br: 68 }), '🌊 시장 같이 오름 (BTC +0.4% · 오른 코인 68%) → 회의 기준 한 단계 완화');
});

test('엔진 1분 시세마다: 켜짐·꺼짐 말 (한 번 빠진 건 봐줌 · 급등은 바로 끔) · 켜진 분 · 회의는 3분 안 판정만 · 끔·쉼이면 말 없음·안 낮춤', () => {
  reset();
  const now = Date.now(), eng = { cfg: cfg0(), polls: polls(now), brakeLevel: 'healthy', st: {} };
  assert.deepEqual(T.tdEval(eng, now), ['🌊 시장 같이 오름 (BTC +0.4% · 오른 코인 71%) → 회의 기준 한 단계 완화']);
  assert.equal(T.tdBarOn(eng.cfg, now), true); assert.equal(T.tdBarOn(eng.cfg, now + 4 * MIN), false, '판정이 3분 넘게 묵으면 안 낮춤');
  eng.polls = polls(now + MIN); assert.deepEqual(T.tdEval(eng, now + MIN), []);
  assert.equal(T.tdState().d[T.kd(now)].m, 1, '켜진 분');
  eng.polls = polls(now + 2 * MIN, { up: 10 }); assert.deepEqual(T.tdEval(eng, now + 2 * MIN), [], '한 번 빠진 건 봐줌');
  assert.equal(T.tdNow().on, true);
  eng.polls = polls(now + 3 * MIN, { up: 10 }); const off = T.tdEval(eng, now + 3 * MIN); assert.equal(off.length, 1); assert.match(off[0], /^🌊 상승장 완화 끝 \(오른 코인 \d+%\) → 회의 기준 원래대로$/);
  eng.polls = polls(now + 4 * MIN); T.tdEval(eng, now + 4 * MIN); assert.equal(T.tdNow().on, true);
  eng.polls = polls(now + 5 * MIN, { b15: 1.7 }); assert.match(T.tdEval(eng, now + 5 * MIN)[0], /급등 \(쫓지 않음\)/, '급등은 바로 끔');
  // 끔 · 쉼: 판정은 해도 말·완화 없음
  eng.cfg = cfg0({ tideBar: 'off' }); eng.polls = polls(now + 6 * MIN); assert.deepEqual(T.tdEval(eng, now + 6 * MIN), []); assert.equal(T.tdBarOn(eng.cfg, now + 6 * MIN), false);
  eng.cfg = cfg0(); S.save(T.TD.st, { rest: { until: now + DAY, at: now } }); T._tdReset();
  eng.polls = polls(now + 7 * MIN); assert.deepEqual(T.tdEval(eng, now + 7 * MIN), []); assert.equal(T.tdBarOn(eng.cfg, now + 7 * MIN), false);
});

test('기준 −0.5 (바닥 0.5 · 높아지지 않음) · 이 완화로만 넘은 후보만 tdP (AI 안 본 줄·💪 강한 코인 줄 빼고)', () => {
  reset();
  assert.equal(T.tdNeed(1.5), 1); assert.equal(T.tdNeed(2.25), 1.75); assert.equal(T.tdNeed(0.75), 0.5); assert.equal(T.tdNeed(0.4), 0.4);
  const bd = [{ market: 'A', total: 1.6 }, { market: 'B', total: 1.2 }, { market: 'C', total: 0.9 }, { market: 'D', total: 1.1, ai0: 1 }, { market: 'E', total: 1.3, ubS: 1 }, { market: 'F', total: 1.0 }];
  assert.deepEqual(T.tdMark(bd, 1, 1.5), ['B', 'F']);
  { const b2 = [{ market: 'B', total: 1.2, hv: '상장폐지' }]; assert.deepEqual(T.tdMark(b2, 1, 1.5), [], '큰 악재 줄은 표시 안 함'); }
  { const b3 = [{ market: 'B', total: 1.2, tdP: 1 }]; assert.deepEqual(T.tdMark(b3, 1.5, 1.5), []); assert.equal(b3[0].tdP, undefined); assert.equal(T.tdLastMeet(), null, '완화 아닌 회의는 지난 표시를 지움 (다른 회의 작전에 안 붙음)'); }
  T.tdMark(bd, 1, 1.5);
  assert.equal(bd[0].tdP, undefined); assert.equal(bd[2].tdP, undefined); assert.equal(bd[3].tdP, undefined); assert.equal(bd[4].tdP, undefined);
  const d = T.tdState().d[T.kd(Date.now())]; assert.equal(d.n, 3); assert.equal(d.p, 4);
  assert.equal(T.tdOf({ decision: 'BUY', market: 'B', board: bd }), true); assert.equal(T.tdOf({ decision: 'BUY', market: 'A', board: bd }), false);
  assert.equal(T.tdOf({ decision: 'HOLD', market: 'B', board: bd }), false);
  assert.equal(T.tdOf({ decision: 'BUY', market: 'B' }, { market: 'B', td: 1 }), true, '대기 작전 w.td');
});

test('크기 ×0.5: 다른 줄이기와 작은 쪽 하나 (⭐ 미만 ×0.5 · 승우 크기 · 안쪽 배수와 겹쳐 더 작게 안 함)', () => {
  assert.equal(T.tdMult(0.5), 0.5);
  assert.equal(T.tdMult(0.5, { sc: 0.5 }), 1, '⭐ 미만 ×0.5 가 이미 걸리면 더 안 줄임');
  assert.equal(T.tdMult(0.5, { g: 0.6 }), 0.8333, '승우 크기 0.6 → 합쳐 ×0.5');
  assert.equal(T.tdMult(0.5, { xi: 0.3 }), 0.3, '안쪽이 더 작으면 그대로');
  assert.equal(T.tdMult(0.5, { g: 0.4, sc: 0.5 }), 1);
});

test('자동 복귀: 최근 td 15건(8건↑) 비용 뺀 합 < −1.5% → 3일 끔 · 끝나면 다시 (그 뒤 거래만) · 다른 방식·꼬리표 없음은 안 셈', () => {
  reset();
  const now = Date.now(), tr = (i, pct, o = {}) => ({ mode: 'dry', pct, ai: { td: 1 }, opened: new Date(now - (20 - i) * MIN).toISOString(), ...o });
  const st = {};
  assert.deepEqual(T.tdGuard(st, Array.from({ length: 7 }, (_, i) => tr(i, -1)), { now, mode: 'dry' }), [], '7건은 아직');
  const xs = [...Array.from({ length: 8 }, (_, i) => tr(i, -0.1)), tr(9, -5, { mode: 'live' }), tr(10, -5, { ai: {} })];
  assert.deepEqual(T.tdGuard(st, xs, { now, mode: 'dry' }), [], '다른 방식·꼬리표 없음은 안 셈 (8건 합 −0.8%)');
  const ys = Array.from({ length: 8 }, (_, i) => tr(i, -0.25));
  const say = T.tdGuard(st, ys, { now, mode: 'dry' }); assert.equal(say.length, 1); assert.match(say[0], /^↩ 🌊 상승장 완화: 최근 8건 합 -2\.00% < -1\.5% → 3일 끔/);
  assert.equal(T.tdPhase(cfg0(), now, st), 'rest');
  const back = T.tdGuard(st, ys, { now: now + 3 * DAY + 1, mode: 'dry' }); assert.deepEqual(back, ['🌊 상승장 완화: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)']);
  assert.equal(T.tdPhase(cfg0(), now + 3 * DAY + 1, st), 'live'); assert.ok(st.from > now);
});
test('자동 복귀 경계: 8건 합 −1.6% 는 끔 · 8건 합 −1.2% 는 그대로', () => {
  const now = Date.now(), tr = (i, pct) => ({ mode: 'dry', pct, ai: { td: 1 }, opened: new Date(now - (20 - i) * MIN).toISOString() });
  { const st = {}; assert.equal(T.tdGuard(st, Array.from({ length: 8 }, (_, i) => tr(i, -0.2)), { now, mode: 'dry' }).length, 1); }
  { const st = {}; assert.equal(T.tdGuard(st, Array.from({ length: 8 }, (_, i) => tr(i, -0.15)), { now, mode: 'dry' }).length, 0); }
});

test('엔진 설치: 1분 시세 뒤 판정 말 · 꼬리표 ai.td · ×0.5 · 작전에 w.td · 그 사이 꺼짐/쉼이면 안 삼 · 산 것 셈 · 쉼 점검', async () => {
  reset();
  const said = [];
  class E {
    constructor() { this.cfg = cfg0({ style: 'scalp' }); this.st = { waits: [] }; this.ui = { say: (a, t) => said.push([a, t]) }; this.brakeLevel = 'healthy'; }
    async pollAll(now = Date.now()) { this.polls = polls(now); return 41; }
    addWaits(ws) { this.st.waits.push(...ws); }
    async waitHit(w) { return this.propose({ decision: 'BUY', market: w.market, name: w.market, via: 'wait', need: 1.5, meetTotal: 1.2, guard: { size_multiplier: 1 } }); }
    async propose(res) { this.last = { res, x: this.s2SizeX(res) }; return 'buy'; }
    s2SizeX() { return null; }
    v175Tick() { return 1; }
  }
  T.tdInstall(E); T.tdInstall(E);
  const e = new E();
  await e.pollAll(); assert.deepEqual(said.map(x => x[0]), ['VIBE']); assert.match(said[0][1], /^🌊 시장 같이 오름 \(BTC \+0\.4% · 오른 코인 71%\)/);
  const bd = [{ market: 'KRW-B', total: 1.2 }, { market: 'KRW-A', total: 1.7 }];
  T.tdMark(bd, 1, 1.5);
  const r = { decision: 'BUY', market: 'KRW-B', name: '비', board: bd, need: 1.5, guard: { size_multiplier: 1 } };
  assert.equal(await e.propose(r), 'buy'); assert.equal(r.ai.td, 1);
  assert.equal(e.last.x, null, '⭐ 미만 ×0.5 가 뒤에서 걸림 → 더 안 줄임 (작은 쪽 하나)');
  e.cfg.scoreSize = false; await e.propose({ ...r, ai: undefined }); assert.equal(e.last.x.m, 0.5); assert.match(e.last.x.why, /🌊 상승장 완화로만 넘은 후보 ×0\.5/); e.cfg.scoreSize = true;
  const ra = { decision: 'BUY', market: 'KRW-A', board: bd, need: 1.5 }; await e.propose(ra); assert.equal(ra.ai, undefined, '원래 기준도 넘은 후보는 꼬리표 없음');
  assert.equal(T.tdState().d[T.kd(Date.now())].b, 2, '산 것 셈');
  // 작전: 완화로 넘은 코인만 w.td → 사면 꼬리표
  e.addWaits([{ market: 'KRW-B' }, { market: 'KRW-A' }]); assert.equal(e.st.waits[0].td, 1); assert.equal(e.st.waits[1].td, undefined);
  await e.waitHit(e.st.waits[0]); assert.equal(e.last.res.ai.td, 1);
  await e.waitHit(e.st.waits[1]); assert.equal(e.last.res.ai, undefined);
  // 그 사이 끔 → 안 삼
  e.cfg.tideBar = 'off'; said.length = 0; assert.equal(await e.propose({ ...r, ai: undefined }), 'conf'); assert.match(said[0][1], /완화가 꺼져 안 삽니다/); e.cfg.tideBar = 'live';
  // 쉼 점검 (10분마다)
  S.save('journal', Array.from({ length: 8 }, (_, i) => ({ mode: 'dry', pct: -0.3, ai: { td: 1 }, opened: new Date(Date.now() - (10 - i) * MIN).toISOString() })));
  said.length = 0; e.v175Tick(); assert.match(said.map(x => x[1]).join('\n'), /↩ 🌊 상승장 완화: 최근 8건 합 -2\.40%/);
  assert.equal(await e.propose({ ...r, ai: undefined }), 'conf', '쉬는 중엔 완화로만 넘은 후보 안 삼');
  // 진짜 엔진에도 붙음 (오류 없이 · 두 번 안 붙음)
  const { Engine } = await import('../../app/js/engine.js');
  T.tdInstall(Engine); assert.equal(Engine.prototype.tdInst, 1);
  reset();
});

test('회의 (agents.js): 완화면 기준 −0.5 · 🏜 가뭄·🤝·🔧 가점과 안 겹침 · 회의 전 점검도 · 이 완화로만 넘은 후보 표시', () => {
  const a = read('app/js/agents.js');
  assert.match(a, /^import \{ tdBarOn, tdNeed, tdMark \} from '\.\/tidebar\.js';/m);
  assert.match(a, /need = tdOn \? tdNeed\(needN\) : dry \? dryNeed\(needN, dry\.steps\) : needN, dryOn = !tdOn && need < needN, tdM = tdOn && need < needN;/);
  assert.match(a, /ctx\.dry\?\.steps > 0 && !tdOn \? ctx\.dry : null/);
  assert.match(a, /return dryOn \|\| tdM \? \[\] \/\* 🌊/); assert.match(a, /return dryOn \|\| tdM \? \[\] : adXc\(/);
  assert.match(a, /\{ try \{ const ms = tdMark\(board, need, needN\); if \(tdM\) for \(const b of board\) if \(b\.tdP\) \{ if \(!!evg\?\.open && Number\.isFinite\(b\.ev\) && b\.ev < 0\) b\.evA = 'hold'; else if \(!!pg && pg\.map\?\.get\?\.\(b\.market\)\?\.pick === 0\) b\.pkA = 'hold'; \}/, '낮춘 기준으로 넘은 후보도 🎯 기대 < 0 · 🏆 안 고름이면 보류');
  assert.match(a, /tdBarOn\(ctx\.cfg\) \? tdNeed\(scoreNeed\('risk_on'\)\) : Infinity/);
  // 🎯 기대 수익·합의 관문은 원래 기준(needN)으로 그대로
  assert.match(a, /ctx\.evGate\(.*v\.regime, needN, needBase\)/);
});

test('폰 보기 · 🔎 관문 현황 줄 · 작게', () => {
  reset();
  const now = Date.parse('2026-12-28T03:00:00Z');
  T._tdSet(true, { b15: 0.4, br: 68, med: 0.3 }, now);
  const st = { d: { [T.kd(now)]: { m: 37, p: 3, b: 2 } } };
  const x = T.tdSum(cfg0(), now, { st, trades: [{ mode: 'dry', pct: -0.4, ai: { td: 1 }, opened: '2026-12-28T01:00:00Z' }, { mode: 'dry', pct: 0.9, ai: { td: 1 }, opened: '2026-12-28T02:00:00Z' }] });
  assert.deepEqual(x, { p: 2, on: 1, m: 37, c: 3, b: 2, n: 2, s: 0.5, x: [0.4, 68, 0.3] });
  assert.ok(JSON.stringify(x).length < 120, '작게');
  const y = T.tdIn({ ...x, junk: 'zz' }); assert.equal(y.junk, undefined);
  assert.equal(T.tdLine(y, now), '🌊 상승장 완화: 지금 켜짐 (BTC +0.4% · 오른 코인 68%) · 오늘 37분 · 산 것 2 · 최근 15건 합 +0.50% (2건)');
  assert.equal(T.tdLine(T.tdIn({ p: 2, on: 0, m: 0, b: 0, n: 0 }), now), '🌊 상승장 완화: 지금 꺼짐 · 오늘 0분 · 산 것 0 · 최근 15건 합 —');
  assert.match(T.tdLine(T.tdIn({ p: 1, u: now + DAY, m: 0, b: 0, n: 9, s: -2 }), now), /^🌊 상승장 완화: 3일 쉼 ~12\/29 · /);
  assert.equal(T.tdLine(T.tdIn({ p: 0 }), now), '🌊 상승장 완화: ⚙ 끔 (예전 기준 그대로)');
  assert.match(T.tdCard(y), /^<p class="note td">🌊 상승장 완화: 지금 켜짐/);
  assert.match(read('app/js/srvhost.js'), /td: \(\(\) => \{ try \{ return tdSum\(cfg, now, \{ trades \}\);/);
  assert.match(read('app/js/viewer.js'), /st\.td = tdIn\(M\.td\) \|\| undefined;/);
  assert.match(read('app/js/main.js'), /abCard\(abNow\(\)\) \+ wfCard\(wfNow\(\)\) \+ (?:agCard\(agNow\(\)\) \+ )?tdCard\(tdNowV\(\)\)/);
  T._tdReset();
});

test('⚙ tideBar 네 곳 · 한 번 옮기기 · 💾 · 📋 · SW · README · 고정 파일 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.tideBar, 'live'); assert.equal(S.DEFAULT_SETTINGS.tdV1, 1);
  const f = U.FIELDS.tideBar; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="tideBar"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.tideBar\.value = c\.tideBar === 'off' \? 'off' : 'live'/); assert.match(m, /c\.tideBar = f\.elements\.tideBar\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.tdMigrate(store), true); assert.equal(JSON.parse(ls.get('pt.settings')).tideBar, 'live'); assert.equal(S.tdMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ tideBar: 'off' })); S.tdMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).tideBar, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.tdFixS({ tideBar: 'x' }), { tideBar: 'live', tdV1: 1 }); assert.match(read('app/js/backup.js'), /if \(!\(o\.tdV1 >= 1\)\) tdFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('tideBarSt'));
  const ln = PB.pbLanes().find(l => l.id === 'tideBar'); assert.equal(ln.set, 'tideBar'); assert.equal(ln.state({ cfg: cfg0(), now: Date.now() }), 'live'); assert.equal(ln.state({ cfg: cfg0({ tideBar: 'off' }), now: Date.now() }), 'off');
  assert.match(read('app/sw.js'), /'js\/tidebar\.js'/);
  const Rd = read('app/README.md'); assert.match(Rd, /\n## v228\.\d+ 🌊 상승장 회의 기준 완화/);
  assert.doesNotMatch(read('app/js/tidebar.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/tidebar|tideBar/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/tidebar\.js'\)\.then\(m => m\.tdInstall\(Engine\)\)/);
});

// ── 진짜 회의 (barlow 시험과 같은 틀) ─────
const { runResearch } = await import('../../app/js/agents.js');
const BLm = await import('../../app/js/barlow.js');
const mpick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [mpick('KRW-AAA', '에이', 1000), mpick('KRW-BBB', '비비', 2000)];
const fakeLLM = picks => ({ async ask(q) {
  const { who } = q;
  const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
  let j;
  if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
  else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
  else return { text: '모름', json: null };
  return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
} });
const Wt = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 0.45 } };
const mctx = cfg => ({
  cfg: { ...S.DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off', wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, barLow: 'off', ...cfg }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: Wt, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65,
});
const mio = () => ({ said: [], busy() {}, say(a, t) { this.said.push([a, t]); }, note() {}, recall: () => [] });
test('회의: 시장 같이 오름이면 기준 1 → 0.5 (0.9점 후보가 넘음 · tdP · 말) · 끔·판정 꺼짐이면 예전 기준 1 · 결과 need 는 원래 기준', async () => {
  reset(); BLm._setBl(false);
  T._tdSet(false);
  const i0 = mio(), r0 = await runResearch(fakeLLM(PICKS), mctx({}), i0);
  assert.equal(r0.need, 1); assert.equal(r0.board.find(b => b.market === 'KRW-AAA').total, 0.9);
  assert.match(i0.said.map(x => x[1]).join('\n'), /기준\(1점\)에 못 미칩니다/); assert.ok(!i0.said.some(([, t]) => /🌊/.test(t)));
  T._tdSet(true, { b15: 0.4, br: 68, med: 0.3 });
  const i1 = mio(), r1 = await runResearch(fakeLLM(PICKS), mctx({}), i1);
  const all = i1.said.map(x => x[1]).join('\n');
  assert.equal(r1.need, 1, '결과 need = 원래 기준 (⭐ 크기·재회의 등)');
  assert.ok(i1.said.some(([a, t]) => a === 'VIBE' && /^🌊 시장 같이 오름 → 회의 기준 1 → 0\.5점/.test(t)), all);
  assert.ok(!/기준\(0\.5점\)에 못 미칩니다/.test(all), '0.9점이 0.5 기준을 넘음');
  assert.equal(r1.board.find(b => b.market === 'KRW-AAA').tdP, 1);
  assert.ok(i1.said.some(([, t]) => /🌊 상승장 완화로만 기준을 넘은 후보: 에이\(0\.9점\)/.test(t)), all);
  const i2 = mio(), r2 = await runResearch(fakeLLM(PICKS), mctx({ tideBar: 'off' }), i2);
  assert.equal(r2.board.find(b => b.market === 'KRW-AAA').tdP, undefined); assert.ok(!i2.said.some(([, t]) => /🌊/.test(t)));
  T._tdReset(); reset();
});
