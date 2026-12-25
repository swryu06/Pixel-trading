// ⛔ v228.16 다인 입뺀은 형편없는 코인만: 심한 위험 2개↑·유의 종목만 막음 · 나머지는 ⚠ 경고 (회의 계속 · ×0.5) · 입뺀 비율 지킴
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const T = await import('../../app/js/inspterr.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-12-01T03:00:00Z');
const reset = () => { mem.clear(); N.numStatsReset(); I.provReset(); };
const said = [];
const self = (cfg = {}, ext = {}) => ({ cfg: { inspectPanel: 'auto', style: 'scalp', zenOff: true, ...cfg }, reMemo: () => null, ui: { say: (a, t) => said.push([a, t]) }, st: {}, ...ext });
const snapOf = (at, sf = {}, book = { spreadPct: 0.05 }, extra = {}) => ({ at, market: {}, picks: [{ market: 'KRW-ETH', name: '이더리움', ticker: { price: 1000, value24hKRW: 5e9 }, sf: { ret15m: 0.5, value5mVsAvg: 1.5, m5: { rsi14: 55 }, ...sf }, book, ...extra }] });
const B = { market: 'KRW-ETH', name: '이더리움', parts: {} };
const pre = (s, snap) => I.methods.inspPre.call(s, B, snap, { zo: 1, stage: 'pre', px: 1000 }, T0);

test('순수: 위험 하나는 형편없음 아님 · 심한 위험 2개 → 형편없음 · 극단(유의) 하나로 충분 · 숫자 없어도 안 터짐', () => {
  const one = T.flagsOf({ spread: 1.2, valX: 1, r15: 0.5, rsi: 50, rr: 2 }, {});
  assert.deepEqual(one.map(f => f.id), ['spread']); assert.equal(T.terrible(one), false);
  const two = T.flagsOf({ spread: 1.2, valX: 0.1, r15: 0.5, rsi: 50, rr: 2 }, {});
  assert.deepEqual(two.map(f => f.id), ['spread', 'thin']); assert.equal(T.terrible(two), true);
  assert.equal(T.terrible(two, true), false, '비율 지킴(엄하게): 3개↑ 필요');
  const x = T.flagsOf({ spread: 0.1, valX: 1, r15: 0, rsi: 50, rr: 2 }, {}, { warn: '빗썸 유의 종목' });
  assert.equal(x[0].sev, 'x'); assert.equal(T.terrible(x), true); assert.equal(T.terrible(x, true), true);
  // PRIOR 문턱(호가 0.5 · 거래대금 0.4 · RSI 82 · 15분 6)은 위험으로 안 셈 (더 엄한 문턱)
  assert.deepEqual(T.flagsOf({ spread: 0.6, valX: 0.35, r15: 7, rsi: 85, rr: 1.5, buy: 30 }, {}), []);
  // 급등 추격은 매도벽·매수 힘 없음이 같이 있어야
  assert.deepEqual(T.flagsOf({ spread: 0.1, valX: 1, r15: 9, rsi: 60, rr: 2 }, {}).map(f => f.id), []);
  assert.deepEqual(T.flagsOf({ spread: 0.1, valX: 1, r15: 9, rsi: 60, rr: 2, wall: 0.3 }, {}).map(f => f.id), ['chase']);
  assert.deepEqual(T.flagsOf({ spread: 0.1, valX: 1, r15: 1, rsi: 60, rr: 0.4, reMin: 5 }, {}).map(f => f.id), ['ev', 're']);
  assert.deepEqual(T.flagsOf({ spread: 0.1, valX: 1, r15: 1, rsi: 60, rr: 2 }, { ticker: { value24hKRW: 5e7 } }).map(f => f.id), ['thin']);
  for (const t of [null, undefined, {}, 'x']) { const f = T.flagsOf(t, null, null); assert.deepEqual(f.map(y => y.id), ['miss']); assert.equal(T.terrible(f), false); }
  assert.equal(T.terrible(null), false); assert.equal(T.terrible(undefined, true), false);
  assert.equal(T.capOf({}), 0.25); assert.equal(T.capOf({ inspTerrCap: 40 }), 0.4); assert.equal(T.capOf({ inspTerrCap: 'x' }), 0.25); assert.equal(T.capOf({ inspTerrCap: 1 }), 0.25);
});

test('입뺀 비율 지킴: 최근 50개 중 25% 넘으면 엄하게 · 20% 밑이면 다시 느슨 · 같은 후보 한 번만 · 저장', () => {
  reset();
  for (let i = 0; i < 19; i++) T.winPush(`k${i}`, i < 10, {});
  assert.equal(T.winRead().tight, false, '20개 전엔 안 지킴');
  const r = T.winPush('k19', false, {});
  assert.equal(r.tight, true); assert.equal(r.flip, 'on'); assert.match(T.flipKo(r, {}), /🛡 다인 입뺀 비율 50% > 25% .* 3개↑/);
  assert.equal(T.winPush('k19', true, {}).flip, '', '같은 후보는 한 번만'); assert.equal(T.winRead().a.length, 20);
  const fl = []; for (let i = 20; i < 70; i++) { const w = T.winPush(`k${i}`, i % 10 === 0, {}); if (w.flip) fl.push(w.flip); }
  assert.deepEqual(fl, ['off'], '한 번만 느슨해짐 (들쭉날쭉 안 함)');
  const s = T.winRead(); assert.equal(s.a.length, 50); assert.ok(T.winShare(s.a) <= 0.2); assert.equal(s.tight, false, '비율이 내려오면 다시 느슨');
  assert.ok(S.load('inspVetoWin', null).a.length === 50, '저장');
});

test('inspPre (도현 빼기 · 🧮 임시 규칙): 뻔한 위험 하나뿐인 안 사기 → ⚠ 경고 (회의 계속 · ×0.5) · 기록 dw', () => {
  reset(); said.length = 0;
  const s = self(), snap = snapOf(T0, {}, { spreadPct: 0.9 });
  const x = pre(s, snap);
  assert.equal(x.ip.v, 'N', '다인 의견은 안 사기 그대로'); assert.equal(x.act, 'B'); assert.equal(x.half, 'w'); assert.equal(x.audit, false);
  assert.match(x.line, /^⚠ 다인 경고 \(막지 않음\): 이더리움 /); assert.match(x.warn, /⚠ 감사관 다인 경고/); assert.equal(x.aceLine, x.warn);
  assert.equal(x.rec.dw, 1); assert.equal(x.rec.tv, undefined); assert.match(x.rec.fate, /토론 → (다인 계획 → )?리스크 팀 → 승우로/);
  // 같은 회의 · 승우 전 다시 부름 (zo 없이) → 같은 답 · 비율 창엔 한 번
  const y = I.methods.inspPre.call(s, B, snap, { px: 1000 }, T0);
  assert.equal(y.half, 'w'); assert.equal(y.act, 'B'); assert.equal(T.winRead().a.length, 1); assert.equal(T.winRead().a[0].v, 0);
  // 기록: ip.dw 1 · gh 없음 · 증명엔 다인 거부로 셈 (isVeto)
  const res = { market: 'KRW-ETH', decision: 'BUY', ace: { decision: 'BUY', confidence: 80 }, insp: { act: y.act, live: y.live, half: y.half } };
  const rec = I.methods.inspPrep.call(s, res, snap, T0);
  const r = rec(B);
  assert.equal(r.ip.dw, 1); assert.equal(r.ip.gh, undefined); assert.equal(r.ip.a, 1); assert.ok(I.isVeto(r));
  // ⚙ 끄면 예전처럼 막음
  reset();
  const z = pre(self({ inspTerr: false }), snapOf(T0 + 1, {}, { spreadPct: 0.9 }));
  assert.equal(z.act, 'N'); assert.equal(z.half, undefined); assert.match(z.line, /^🔍 이더리움 감사 → 안 사기/);
});

test('inspPre: 심한 위험 2개 → ⛔ 입뺀 (예전처럼 막음 · 🎲 표본 그대로) · 유의 종목 하나로도 입뺀', () => {
  reset();
  const x = pre(self(), snapOf(T0 + 2, { value5mVsAvg: 0.1 }, { spreadPct: 1.3 }));
  assert.equal(x.act, 'N'); assert.equal(x.half, undefined); assert.deepEqual(x.fl, ['spread', 'thin']);
  assert.match(x.line, /^⛔ 다인 입뺀 \(형편없음: 호가 차이 1\.3%·거래대금 평소 0\.1배\) 🔍 이더리움 감사 → 안 사기/);
  assert.equal(x.rec.tv, 1); assert.deepEqual(x.rec.fl, ['spread', 'thin']); assert.equal(T.winRead().a[0].v, 1);
  const s = self({}, { st: { upBlock: { 'KRW-ETH': T0 + 3600e3 } } });
  const u = pre(s, snapOf(T0 + 3, {}, { spreadPct: 0.9 }));
  assert.equal(u.act, 'N'); assert.deepEqual(u.fl, ['warn']); assert.match(u.line, /^⛔ 다인 입뺀 \(형편없음: 업비트 유의·거래지원 종료\)/);
  const c = pre(self({}, { csWarn: new Set(['KRW-ETH']) }), snapOf(T0 + 4, {}, { spreadPct: 0.9 }));
  assert.equal(c.act, 'N'); assert.match(c.line, /빗썸 유의 종목/);
  // 다인이 '사기'면 위험이 있어도 그대로 통과 (다인만 막을 수 있음 · 코드가 새로 막지 않음)
  const ok = pre(self(), snapOf(T0 + 5, { value5mVsAvg: 2 }, { spreadPct: 0.05 }));
  assert.equal(ok.act, 'B'); assert.equal(ok.half, undefined); assert.equal(ok.warn, undefined);
});

test('inspPre: 입뺀 비율이 한도를 넘으면 위험 2개 입뺀은 ⚠ 경고로 · 3개↑·유의는 계속 막음', () => {
  reset(); said.length = 0;
  S.save('inspVetoWin', { a: Array.from({ length: 30 }, (_, i) => ({ k: `o${i}`, v: 1 })), tight: true });
  const two = pre(self(), snapOf(T0 + 6, { value5mVsAvg: 0.1 }, { spreadPct: 1.3 }));
  assert.equal(two.act, 'B'); assert.equal(two.half, 'w'); assert.match(two.line, /^⚠ 다인 경고 \(막지 않음\).* 위험 호가 차이 1\.3%·거래대금 평소 0\.1배/);
  const three = pre(self(), { ...snapOf(T0 + 7, { value5mVsAvg: 0.1, ret15m: 9 }, { spreadPct: 1.3 }), picks: [{ ...snapOf(0, { value5mVsAvg: 0.1, ret15m: 9 }, { spreadPct: 1.3 }).picks[0], tape: { buyPct: 30 } }] });
  assert.equal(three.act, 'N'); assert.deepEqual(three.fl, ['spread', 'thin', 'chase']);
  const ub = pre(self({}, { st: { upBlock: { 'KRW-ETH': T0 + 3600e3 } } }), snapOf(T0 + 8, {}, { spreadPct: 0.9 }));
  assert.equal(ub.act, 'N');
  // ⚙ 한도 100% → 엄하게 안 함 (다음 후보부터 · 말 한 줄)
  S.save('inspVetoWin', { a: Array.from({ length: 30 }, (_, i) => ({ k: `o${i}`, v: i < 5 ? 1 : 0 })), tight: true });
  const lo = pre(self(), snapOf(T0 + 9, { value5mVsAvg: 2 }, { spreadPct: 0.05 }));
  assert.equal(lo.act, 'B'); assert.equal(T.winRead().tight, false);
  assert.ok(said.some(([a, t]) => a === 'INSP' && /🛡 다인 입뺀 비율 .* 다시 형편없음 2개↑/.test(t)));
});

test('배선: 승우·리스크 팀에게 경고 · 매수 ×0.5 · 선발대 안 보냄 · ⚙ 설정 · 기록', () => {
  const ag = read('app/js/agents.js'), en = read('app/js/engine.js'), ins = read('app/js/inspect.js'), st = read('app/js/store.js'), ui = read('app/js/settingsui.js'), html = read('app/index.html'), mj = read('app/js/main.js');
  assert.match(ag, /\$\{a0\?\.warn \? `\\n\\n\$\{a0\.warn\}` : ''\}`;/, '리스크 팀 riskMore');
  assert.match(ag, /zoAz\.act === 'W' \|\| zoAz\.warn \? ''/, '도현 빼기: 통과 대신 경고 (aceLine)');
  assert.match(ag, /a0\.half === 'w' \? '⚠ 경고'/);
  assert.match(en, /const ihX = res\.insp\?\.half && !res\.gray \? 0\.5 : 1/, '경고(half w)도 같은 ×0.5 길');
  assert.match(ins, /r\.insp\?\.half && r\.insp\.half !== 'w'\)\) ip\.gh = 1/); assert.match(ins, /half === 'w'\)\) ip\.dw = 1/);
  assert.equal(S.DEFAULT_SETTINGS.inspTerr, true); assert.equal(S.DEFAULT_SETTINGS.inspTerrCap, 25);
  assert.match(ui, /inspTerr: \['crew'/); assert.match(ui, /inspTerrCap: \['crew'/);
  assert.match(html, /<select name="inspTerr">/); assert.match(html, /name="inspTerrCap" type="number"/);
  assert.match(mj, /c\.inspTerr = f\.elements\.inspTerr\.value !== 'false'/); assert.match(mj, /c\.inspTerrCap = Math\.round\(capOf/);
  assert.match(st, /inspTerr: true,/);
});

test('검토: 같은 후보가 통과로 들어갔다가 입뺀이 되면 창의 그 칸을 입뺀으로 (두 번 세지 않음) · 빗썸 투자유의(시장 목록)도 극단', async () => {
  reset();
  T.winPush('a|KRW-X', false, {}); let r = T.winPush('a|KRW-X', true, {});
  assert.equal(r.v, 1); assert.equal(T.winRead().a.length, 1); assert.equal(T.winRead().a[0].v, 1);
  r = T.winPush('a|KRW-X', false, {}); assert.equal(r.v, 1, '입뺀은 통과로 되돌리지 않음'); assert.equal(T.winRead().a.length, 1);
  const M = await import('../../app/js/market.js');
  M.warnReset();
  await M.warnRead({ warnings: async () => [] }, { markets: [{ market: 'KRW-ETH', market_warning: 'CAUTION' }], now: T0 });
  assert.equal(M.warnBlock('KRW-ETH', T0), '빗썸 투자유의 종목');
  const v = pre(self(), snapOf(T0 + 6, {}, { spreadPct: 0.9 }));
  assert.equal(v.act, 'N'); assert.deepEqual(v.fl, ['warn']); assert.match(v.line, /^⛔ 다인 입뺀 \(형편없음: 빗썸 투자유의 종목\)/);
  M.warnReset();
  // 목록을 못 읽은 것(코인 탓 아님)은 극단 위험으로 안 셈 (매수는 engine.block 이 따로 막음)
  await M.warnRead({ warnings: async () => { throw new Error('x'); } }, { now: T0 });
  assert.match(M.warnBlock('KRW-ETH', T0 + 31 * 60e3), /못 읽음/);
  const w = pre(self(), snapOf(T0 + 7, {}, { spreadPct: 0.9 }));
  assert.ok(!(w.fl || []).includes('warn'));
  M.warnReset();
});
