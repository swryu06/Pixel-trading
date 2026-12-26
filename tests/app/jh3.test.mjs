// 📡 v228.45 지훈 업그레이드: 👀 업비트 먼저 보기 · 📊 결정 성적 보정 · ⚡ 체결 흐름 (그림자 → 증명 → 실전 · 되돌림)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/jhwatch.js');
const B = await import('../../app/js/backup.js');
const LV = await import('../../app/js/levers.js');
const U = await import('../../app/js/settingsui.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const CFG = { feePct: 0.04, slippagePct: 0.05 }; // 왕복 0.18%
const reset = () => { for (const k of Object.values(H.JH_KEYS)) S.save(k, null); S.save('sellmeets', []); S.save('journal', []); };
function eng(over = {}) {
  const said = [];
  const e = Object.assign(Object.create(H.jhMethods), {
    cfg: { ...CFG }, st: { positions: [] }, prices: {}, pxAt: {}, closing: new Set(), said,
    ui: { say: (a, t) => said.push([a, t]) }, save() {}, sellMeetOn: () => false,
  }, over);
  return e;
}
const pos = (o = {}) => ({ id: 'p1', market: 'KRW-XRP', name: '리플', entry: 1000, stop: 985, initStop: 985, target: 1015, scalp: true, openedAt: Date.now() - 5 * 60e3, maxMin: 60, ...o });

test('👀 업비트 먼저 빠짐: 업비트 30초 안 0.4%↑ · 빗썸 절반 안 따라옴 → 신호 · 빗썸이 따라왔으면 없음 · 낡은 기록 없음', () => {
  const now = 1e12, m = 'KRW-XRP';
  const h = [{ at: now - 30e3, up: { [m]: 1000 }, bt: { [m]: 1001 } }, { at: now - 15e3, up: { [m]: 998 }, bt: { [m]: 1001 } }, { at: now - 1e3, up: { [m]: 993 }, bt: { [m]: 1000 } }];
  const s = H.upDropSig(h, m, 1000, now);
  assert.equal(s.ud, 0.7); assert.equal(s.bd, 0.1); assert.equal(s.sec, 29);
  assert.equal(H.upDropSig(h, m, 996, now), null, '빗썸도 0.5% 빠짐 → 이미 따라옴');
  assert.equal(H.upDropSig(h, m, 1000, now + 30e3), null, '마지막 기록이 20초 넘게 낡음');
  assert.equal(H.upDropSig([h[0], { ...h[2], up: { [m]: 998 } }], m, 1000, now), null, '0.2% 는 바닥 0.4% 아래');
});

test('👀 증명: X 마다 25건 · 3분 뒤 평균 하락 > 왕복/2 · t > 1.5 → 통과한 가장 작은 X · 1분 뒤로 할 일', () => {
  const rows = [];
  for (let i = 0; i < 30; i++) rows.push({ at: i + 1, px: 1000, ud: 0.5, p60: 997, p180: 996 - (i % 3) }); // 0.4~0.6% 하락
  for (let i = 0; i < 30; i++) rows.push({ at: 100 + i, px: 1000, ud: 0.45, p60: 1000, p180: 1004 + (i % 2 ? 1 : -1) }); // 0.45 는 오히려 오름
  const p = H.upProof(rows, 0.18);
  assert.equal(p.by[0.4].ok, false, '0.45 섞이면 평균 낮음'); assert.equal(p.x, 0.5); assert.equal(p.how, 'stop', '1분 뒤 이미 0.3% > 0.09');
  assert.equal(H.upProof(rows.map(r => ({ ...r, p60: r.px })), 0.18).how, 'meet');
  assert.equal(H.upProof(rows.slice(0, 20), 0.18).x, null, '25건 안 됨');
  assert.equal(H.upProof(rows, 0.18, 1000).n, 0, '되돌린 뒤(cut) 기록만');
  assert.ok(Math.abs(H.dropAt({ px: 1000, p180: 990 }) - 1) < 1e-9); assert.equal(H.dropAt({ px: 1000 }), null);
});

test('⚡ 체결 흐름: 앞 3분↑ 평소 · 30초 매도 75%↑ + 3배↑ → dump · 받기 시작 전 기록은 안 씀', () => {
  const now = 1e12, ring = [];
  for (let t = now - 5 * 60e3; t < now - 30e3; t += 10e3) H.flowPush(ring, { price: 100, vol: 1000, ab: t % 20e3 ? 'BID' : 'ASK', at: t }, t); // 30초 평소 30만원
  for (let i = 0; i < 8; i++) H.flowPush(ring, { price: 99 - i * 0.1, vol: 2000, ab: i < 7 ? 'ASK' : 'BID', at: now - 25e3 + i * 3e3 }, now);
  const f = H.flowNow(ring, now);
  assert.equal(f.dump, true); assert.equal(f.sr, 0.88); assert.ok(f.vx >= 3); assert.equal(f.lo, 98.3);
  assert.equal(H.flowNow(ring, now, now - 60e3), null, '평소를 알 시간이 모자람');
  assert.equal(H.flowPush([], { price: 1, vol: 1 }, now).length, 0, '쪽 모르면 안 넣음');
});

test('📊 칸 성적: 손실 중 팔기가 12건 다른 길보다 나쁨 → 손절선 올림 후보 · 코드 결정·채점 전은 뺌 · 그림자 증명 · 되돌림', () => {
  const list = [];
  for (let i = 0; i < 14; i++) list.push({ act: 'sell', pnlPct: -0.4, rp: 0.3 + (i % 3) * 0.1, good: false, jx: { tr: 'd', ag: 's' } }); // 판 뒤 들고 갔으면 +0.3~0.5%
  list.push({ act: 'sell', pnlPct: -0.4, rp: 5, good: false, code: 1 }, { act: 'sell', pnlPct: -0.4, rp: 5, good: null });
  const st = H.calStats(list);
  assert.equal(st['sell|loss'].n, 14); assert.equal(st['sell|loss'].mean, -0.39);
  assert.ok(H.calBad(st['sell|loss'])); assert.ok(H.calBad(st['sell|loss|td']));
  assert.ok(['sell|loss', 'sell|loss|td', 'sell|loss|as'].includes(H.calPick(st, 'sell', -0.2, { tr: 'd', ag: 's' })));
  assert.equal(H.calPick(st, 'sell', 0.5, {}), null, '조금 이익 칸은 근거 없음');
  assert.equal(H.calPick(st, 'stop', -0.2, {}), null, '손절선 올림은 바꾸지 않음');
  assert.equal(H.calBad({ n: 11, mean: -1, t: -5 }), false);
  const rows = Array.from({ length: 15 }, (_, i) => ({ k: 'sell|loss', at: i + 1, d: i % 4 ? 0.2 : -0.1 }));
  assert.equal(H.calProof(rows, 'sell|loss').ok, true); assert.equal(H.calProof(rows.slice(1), 'sell|loss').ok, false, '15건 모자람');
  const live = Array.from({ length: 15 }, (_, i) => ({ k: 'sell|loss', at: 100 + i, live: 1, d: -0.05 }));
  assert.equal(H.calRev(live, 'sell|loss', 50), true); assert.equal(H.calRev(live, 'sell|loss', 105), false);
  assert.deepEqual(H.calCtx({ last10x1m: [{ chgPct: -0.3 }, { chgPct: 0.1 }], heldMin: 12 }), { tr: 'd', ag: 'l' });
});

test('📊 매도 회의 갈고리: 그림자는 결정 그대로 + 기록 · 실전은 손절선 올림 (want 원래 뜻 · 낮추지 않음) · AI 결정 없거나 이미 바뀐 결정은 그대로', () => {
  reset();
  const list = Array.from({ length: 14 }, (_, i) => ({ act: 'sell', pnlPct: -0.4, rp: 0.3 + (i % 3) * 0.1, good: false }));
  S.save('sellmeets', list);
  const e = eng(), cur = pos(), now = Date.now();
  const a = e.jhCalHook({ act: 'sell' }, { dec: { decision: 'SELL_ALL' }, sig: '호가가 매도 쪽', cur, px: 996, data: { heldMin: 5 } }, now);
  assert.equal(a.act, 'sell'); assert.deepEqual(a.jc, { k: 'sell|loss', sh: 1 }); assert.deepEqual(a.jx, { ag: 's' });
  const row = S.load('jhCalLog', [])[0];
  assert.equal(row.k, 'sell|loss'); assert.equal(row.live, 0); assert.equal(row.sold, 1); assert.ok(row.alt.from.stop >= 996 * 0.997 - 1e-6, '바꾼 길 = 손절선 올림');
  // 실전
  S.save('jhSt', { cal: { 'sell|loss': { on: true, at: now - 1 } } }); e.jhCalC = null;
  const b = e.jhCalHook({ act: 'sell' }, { dec: { decision: 'SELL_ALL' }, sig: '호가가 매도 쪽', cur, px: 996, data: {} }, now);
  assert.equal(b.act, 'stop'); assert.equal(b.want, 'sell'); assert.ok(Math.abs(b.stop - 996 * 0.997) < 1e-6); assert.match(b.note, /📊 보정: 팔기→손절선 올림 \(근거 14건\)/);
  const hi = e.jhCalHook({ act: 'sell' }, { dec: {}, sig: 'x', cur: pos({ stop: 995.5 }), px: 996, data: {} }, now);
  assert.equal(hi.act, 'hold', '손절선이 이미 위 → 그대로 (낮추지 않음)');
  assert.equal(e.jhCalHook({ act: 'sell' }, { dec: null, sig: 'target', cur, px: 996 }, now).act, 'sell', '회의가 안 된 규칙 매도는 안 건드림');
  assert.equal(e.jhCalHook({ act: 'hold', want: 'sell' }, { dec: {}, sig: 'x', cur, px: 996 }, now).act, 'hold', '이미 바뀐 결정');
  e.cfg.jhCal = 'shadow'; assert.equal(e.jhCalHook({ act: 'sell' }, { dec: {}, sig: 'x', cur, px: 996, data: {} }, now).act, 'sell', '⚙ 그림자만');
  e.cfg.jhCal = 'off'; const n0 = S.load('jhCalLog', []).length; e.jhCalHook({ act: 'sell' }, { dec: {}, sig: 'x', cur, px: 996, data: {} }, now); assert.equal(S.load('jhCalLog', []).length, n0, '끔 → 기록 없음');
});

test('📊 채점: 그림자 판 결정 = 바꾼 길 1분봉 · 실전 판 결정 = 실제 들고 간 값 (바꾼 길 − 원래 길)', async () => {
  reset();
  const T = Date.parse('2026-12-20T01:00:00Z'), kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
  const cs = Array.from({ length: 120 }, (_, i) => { const t = T - 5 * 60e3 + i * 60e3, c = 1000 + Math.min(i, 30); return { candle_date_time_kst: kst(t), opening_price: c, high_price: c + 1, low_price: c - 1, trade_price: c }; });
  S.save('jhCalLog', [
    { at: T, m: 'KRW-XRP', pid: 'p1', px: 1000, k: 'sell|loss', from: 'sell', live: 0, sold: 1, alt: { e: 1000, sp: 1.5, tp: 1.5, rt: 0.18, beR: 1, mx: 60, from: { stop: 997, checked: false, peak: 0, trail: 0, age: 5, noTarget: false, ext: 0, keep: 0.3 } } },
    { at: T, m: 'KRW-XRP', pid: 'p2', px: 1000, k: 'sell|loss', from: 'sell', live: 1, sold: 1 },
  ]);
  S.save('journal', [{ pid: 'p2', at: new Date(T + 30 * 60e3).toISOString(), exit: 1010, outs: [[T + 30 * 60e3, 1010, 1]] }]);
  const e = eng({ api: { candles: async () => cs.slice().reverse() } });
  const n = await e.jhCalScore(T + 100 * 60e3);
  assert.equal(n, 2);
  const [a, b] = S.load('jhCalLog', []);
  assert.ok(a.d > 0, `팔지 않았으면 목표가까지 올라감 ${a.d}`); assert.equal(b.d, 1);
});

test('👀⚡ 엔진: 그림자는 기록만 (손절선 그대로) · 증명되면 손절선 올림 · 1분·3분 채점 · 15번 합 손해면 되돌림', async () => {
  reset();
  const now = Date.now(), m = 'KRW-XRP', p = pos({ stop: 980 });
  const h = [{ at: now - 30e3, up: { [m]: 1000 }, bt: { [m]: 1001 } }, { at: now - 1e3, up: { [m]: 993 }, bt: { [m]: 1000 } }];
  const e = eng({ st: { positions: [p] }, up: { h }, prices: { [m]: 1000 }, pxAt: { [m]: { at: now } } });
  assert.equal(e.jhUpSee(now), 1); assert.equal(p.stop, 980, '그림자: 손절선 그대로');
  assert.equal(e.jhUpSee(now + 1e3), 0, '같은 코인 60초 안 한 번');
  // 증명된 상태 → 손절선 올림
  S.save('jhSt', { up: { on: true, at: now - 1, x: 0.6, how: 'stop' } });
  e.jhUpAt = {}; assert.equal(e.jhUpSee(now + 2e3), 1);
  assert.equal(p.stop, 997); assert.equal(S.load('jhUpLog').at(-1).act, 'stop'); assert.match(e.said.at(-1)[1], /👀 업비트가 29초 새 먼저 0.7% 빠짐/);
  // ✋ 직접 주문 · 데스크 보유는 안 건드림
  const hand = pos({ id: 'h', mode: 'hand', stop: 980 }); e.st.positions = [hand]; e.jhUpAt = {}; assert.equal(e.jhUpSee(now + 3e3), 0); assert.equal(hand.stop, 980);
  // 채점: 1분 뒤 신선한 가격
  e.st.positions = [p]; e.prices[m] = 995; e.pxAt[m] = { at: now + 61e3 };
  await e.jhGrade(now + 61e3); assert.equal(S.load('jhUpLog')[0].p60, 995); assert.equal(S.load('jhUpLog')[0].p180, undefined);
  // 낡은 가격 → 한 번에 조회
  let asked = 0; e.api = { ticker: async ms => { asked++; return ms.map(x => ({ market: x, trade_price: 990 })); } };
  await e.jhGrade(now + 190e3); assert.equal(asked, 1); assert.equal(S.load('jhUpLog')[0].p180, 990);
  // 되돌림: 실전 15건 3분 뒤 합 손해
  S.save('jhUpLog', Array.from({ length: 15 }, (_, i) => ({ at: now + i, m, px: 1000, ud: 0.7, act: 'stop', p60: 1001, p180: 1002 })));
  S.save('jhSt', { up: { on: true, at: now - 10, x: 0.6 } });
  assert.equal(e.jhProve(now + 1e6), true); const st = S.load('jhSt'); assert.equal(st.up.on, false); assert.equal(st.up.was, 1); assert.equal(st.up.cut, now + 1e6);
  assert.match(e.said.at(-1)[1], /그림자로 되돌려요/);
});

test('⚡ 엔진: 보유 코인 체결만 · 같은 체결 한 번 · 증명 뒤 손절선을 30초 저가 아래로 (낮추지 않음)', () => {
  reset();
  const now = Date.now(), m = 'KRW-XRP', p = pos({ stop: 90, entry: 100 });
  const e = eng({ st: { positions: [p] }, prices: { [m]: 98.5 } });
  S.save('jhSt', { flow: { on: true, at: now - 1 } });
  for (let t = now - 5 * 60e3; t < now - 30e3; t += 10e3) e.jhRtSee({ market: m, price: 100, vol: 1000, ab: 'BID', ts: t, at: t }, t);
  for (let i = 0; i < 8; i++) (e.prices[m] = 99 - i * 0.1), e.jhRtSee({ market: m, price: 99 - i * 0.1, vol: 2000, ab: 'ASK', ts: now - 25e3 + i * 3e3, at: now - 25e3 + i * 3e3 }, now - 25e3 + i * 3e3 + 2500);
  const r = S.load('jhFlowLog', []).at(-1);
  assert.ok(r, '쏠림 기록'); assert.equal(r.act, 'stop'); assert.ok(p.stop > 90 && p.stop < r.lo, `손절선 ${p.stop} < 저가 ${r.lo}`);
  e.jhRtSee({ market: 'KRW-BTC', price: 1, vol: 1, ab: 'ASK', ts: 1, at: now }, now); assert.equal(e.jhFl['KRW-BTC'], undefined, '보유 아님');
  const n = e.jhFl[m].length; e.jhRtSee({ market: m, price: 98, vol: 1, ab: 'ASK', ts: 7, at: now }, now); e.jhRtSee({ market: m, price: 98, vol: 1, ab: 'ASK', ts: 7, at: now }, now); assert.equal(e.jhFl[m].length, n + 1);
  e.cfg.jhFlow = 'off'; e.jhRtSee({ market: m, price: 98, vol: 1, ab: 'ASK', ts: 8, at: now }, now); assert.equal(e.jhFl[m].length, n + 1, '끔');
});

test('📡 증명 상태 전환: 그림자 → 실전 (말함) · ⚙ shadow 면 안 바뀜', () => {
  reset();
  const now = Date.now(), e = eng();
  S.save('jhFlowLog', Array.from({ length: 26 }, (_, i) => ({ at: i + 1, m: 'KRW-A', px: 100, p60: 99.8, p180: 99.5 - (i % 3) * 0.1 })));
  e.cfg.jhFlow = 'shadow'; assert.equal(e.jhProve(now), false);
  e.cfg.jhFlow = 'auto'; assert.equal(e.jhProve(now), true); assert.equal(S.load('jhSt').flow.on, true); assert.match(e.said.at(-1)[1], /⚡ 체결 흐름 증명/);
  assert.match(H.jhFlowText({ ...CFG }), /^⚡ 체결 흐름: 실전/);
  assert.match(H.jhFlowText({ ...CFG, jhFlow: 'shadow' }), /그림자만/);
  assert.match(H.jhUpText({ ...CFG, jhUp: 'off' }), /꺼짐/);
});

test('📡 엔진에 붙이기: onRtTick · upbitPoll · tick 뒤 기록만 (결과 그대로 · 한 번만 · 오류 안 던짐)', async () => {
  const calls = [];
  class E { onRtTick(t) { calls.push(['rt', t.market]); return t.ok; } async upbitPoll() { calls.push(['up']); return 3; } async tick() { calls.push(['tick']); return 'x'; } }
  H.jhInstall(E.prototype); H.jhInstall(E.prototype);
  const e = new E(); e.jhRtSee = t => calls.push(['see', t.market]); e.jhUpSee = () => { calls.push(['upsee']); throw new Error('x'); }; e.jhGrade = async () => calls.push(['grade']); e.jhCalScore = async () => 0;
  assert.equal(e.onRtTick({ market: 'A', ok: false }), false); assert.equal(e.onRtTick({ market: 'B', ok: true }), true);
  assert.equal(await e.upbitPoll(), 3); assert.equal(await e.tick(), 'x');
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(calls, [['rt', 'A'], ['rt', 'B'], ['see', 'B'], ['up'], ['upsee'], ['tick'], ['grade']]);
});

test('📡 화면·설정·백업·서버: ⚙ 네 곳 · 📋 장치 줄 · 💾 LEVER_KEYS · 지훈 말풍선 · 엔진 본문 그대로 · SW · README', () => {
  reset();
  const html = read('app/index.html'), main = read('app/js/main.js'), sell = read('app/js/engine-sell.js'), store = read('app/js/store.js');
  for (const k of ['jhUp', 'jhCal', 'jhFlow']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'auto', k); assert.equal(U.FIELDS[k][0], 'proof', k); assert.equal(U.formDefault(k), 'auto');
    assert.match(html, new RegExp(`<select name="${k}"><option value="auto">`)); assert.ok(U.FIELDS[k][1].length <= 24 && U.FIELDS[k][2].length <= 40, k);
    assert.equal(H.jhMode({ [k]: 'bad' }, k), 'auto'); assert.equal(H.jhMode({ [k]: 'off' }, k), 'off');
  }
  assert.match(main, /for \(const k of \['jhUp', 'jhCal', 'jhFlow'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = jhMode\(c, k\);/);
  assert.match(main, /for \(const k of \['jhUp', 'jhCal', 'jhFlow'\]\) if \(f\.elements\[k\]\) c\[k\] = jhMode\(\{ \[k\]: f\.elements\[k\]\.value \}, k\);/);
  assert.match(main, /jhInstall\(Engine\.prototype\);/); assert.match(main, /deskLightHtml\(watchLt\(\), esc\) \+ jhSheetHtml\(engine\.cfg, esc\)/);
  assert.match(sell, /a = this\.jhCalHook\?\.\(a, \{ dec, sig, kind, cur, px: nowPx, data \}\) \|\| a;/); assert.match(sell, /\.\.\.\(a\.jx \? \{ jx: a\.jx \} : \{\}\)/);
  assert.doesNotMatch(read('app/js/engine.js'), /jhwatch/); assert.match(store, /jhUp: 'auto'/);
  for (const k of Object.values(H.JH_KEYS)) assert.ok(B.LEVER_KEYS.includes(k), k);
  const rows = LV.leverRows({ ...S.DEFAULT_SETTINGS }).filter(r => r.key.startsWith('jh'));
  assert.deepEqual(rows.map(r => r.key), ['jhUp', 'jhCal', 'jhFlow']); for (const r of rows) { assert.equal(r.who, 'WATCH'); assert.equal(r.fam, false); assert.equal(r.err, ''); assert.equal(r.state, 'wait'); }
  assert.equal(LV.KIND_KO.exit, '보유 감시');
  const sh = H.jhSheetHtml({ ...S.DEFAULT_SETTINGS }, s => s); assert.match(sh, /📡 지훈 업그레이드/); assert.match(sh, /👀 업비트 먼저 보기/); assert.match(sh, /📊 결정 성적 보정/); assert.match(sh, /⚡ 체결 흐름/);
  // 보정 칸이 있으면 말풍선에 "📊 보정: 팔기→손절선 올림 (근거 n건)"
  S.save('sellmeets', Array.from({ length: 13 }, (_, i) => ({ act: 'sell', pnlPct: -0.4, rp: 0.3 + (i % 3) * 0.1, good: false })));
  assert.match(H.jhSheetHtml({ ...S.DEFAULT_SETTINGS }, s => s), /📊 보정: 팔기→손절선 올림 \(근거 13건\) · 팔기 · 손실 중 · 그림자 0\/15건/);
  assert.ok(read('app/sw.js').includes("'js/jhwatch.js'"));
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.54 📡 지훈 업그레이드 (👀 업비트 먼저 보기 · 📊 결정 성적 보정 · ⚡ 체결 흐름 · 그림자 → 증명 후 실전)') >= 0 && rd.indexOf('## v228.54 📡 지훈 업그레이드 (👀 업비트 먼저 보기 · 📊 결정 성적 보정 · ⚡ 체결 흐름 · 그림자 → 증명 후 실전)') < rd.indexOf('\n## v228.53')) /* 합친 뒤: ⏳ v228.55 가 맨 위 */;
});

// 📡 v228.45 검사 고침
test('📊 검사 고침: 센 신호(시간·목표)는 보정 안 함 (손절선 올림이 다음 점검에 규칙 매도라 그림자와 다름) · 기록도 없음', () => {
  reset();
  S.save('sellmeets', Array.from({ length: 14 }, (_, i) => ({ act: 'more', pnlPct: -0.4, rp: -(0.3 + (i % 3) * 0.1), good: false })));
  const now = Date.now();
  S.save('jhSt', { cal: { 'run|loss': { on: true, at: now - 1 } } });
  const e = eng(), cur = pos({ openedAt: now - 21 * 60e3 });
  const a = e.jhCalHook({ act: 'more', stop: 990 }, { dec: { decision: 'HOLD_MORE' }, sig: 'scalptime', cur, px: 996, data: {} }, now);
  assert.equal(a.act, 'more', '시간 다 됨 → 원래 더 들고 감'); assert.equal(a.want, undefined);
  const b = e.jhCalHook({ act: 'run' }, { dec: { decision: 'LET_RUN' }, sig: 'target', cur, px: 1016, data: {} }, now);
  assert.equal(b.act, 'run', '목표 도달 → 원래 더 달림');
  assert.equal((S.load('jhCalLog', []) || []).length, 0, '센 신호는 그림자 기록도 안 함');
  const c = e.jhCalHook({ act: 'more' }, { dec: { decision: 'HOLD_MORE' }, sig: 'x', cur, px: 996, data: {} }, now);
  assert.equal(c.act, 'stop', '같은 칸 약한 신호는 그대로 보정 (대조)');
});

test('👀 검사 고침: 코드 매수·🐘 4시간·나눠 사기 보유는 매도 회의·손절선 올림 안 함 · 회의 간격은 SELL.cooldownMin', () => {
  reset();
  const now = Date.now(), m = 'KRW-XRP';
  const h = [{ at: now - 30e3, up: { [m]: 1000 }, bt: { [m]: 1001 } }, { at: now - 1e3, up: { [m]: 993 }, bt: { [m]: 1000 } }];
  const meets = [];
  const mk = ps => eng({ st: { positions: ps }, up: { h }, prices: { [m]: 1000 }, pxAt: { [m]: { at: now } }, sellMeetOn: () => true, sellBusy: new Set(), sellMeeting: async p => meets.push(p.id) });
  for (const o of [{ own: true }, { big4: true }, { dca: { filled: 1 } }]) {
    const p = pos({ stop: 980, ...o }), e = mk([p]);
    S.save('jhSt', { up: { on: true, at: now - 1, x: 0.6, how: 'meet' } });
    assert.equal(e.jhUpSee(now), 1, '기록은 함'); assert.equal(meets.length, 0, `회의 없음 ${JSON.stringify(o)}`); assert.equal(S.load('jhUpLog').at(-1).act, 'none');
    S.save('jhSt', { up: { on: true, at: now - 1, x: 0.6, how: 'stop' } }); e.jhUpAt = {};
    e.jhUpSee(now + 1); assert.equal(p.stop, 980, `손절선 그대로 ${JSON.stringify(o)}`);
  }
  // 보통 보유: 지난 회의가 간격 안이면 회의 없음 → 손절선 올림, 간격 지나면 회의
  S.save('jhSt', { up: { on: true, at: now - 1, x: 0.6, how: 'meet' } });
  const q = pos({ stop: 980, lastMeet: now - 60e3 }), e = mk([q]);
  e.jhUpSee(now); assert.equal(meets.length, 0); assert.equal(q.stop, 997);
  q.lastMeet = now - 3 * 60e3 - 1; e.jhUpAt = {}; e.jhUpSee(now + 1); assert.deepEqual(meets, ['p1']);
  // ⚡ 체결 흐름도 계획 보유는 손절선 안 올림
  const src = read('app/js/jhwatch.js');
  assert.match(src, /for \(const p of ps\) if \(!planned\(p\) && this\.jhRaise\(p, f\.lo/);
  assert.match(src, /SELL\.cooldownMin \* 60e3/);
});

test('👀⚡ 검사 고침: 1분·3분 채점은 그 시점 15초 안 값만 (폰 잠듦 뒤 늦은 값은 null) · 조회 값도 같음', async () => {
  reset();
  const now = Date.now(), m = 'KRW-XRP';
  S.save('jhUpLog', [{ at: now, m, px: 1000, ud: 0.7 }]);
  const e = eng({ st: { positions: [] }, prices: { [m]: 990 }, pxAt: { [m]: { at: now + 11 * 60e3 } } });
  await e.jhGrade(now + 11 * 60e3);
  const r = S.load('jhUpLog')[0]; assert.equal(r.p60, null); assert.equal(r.p180, null, '11분 뒤 값은 1분·3분이 아님');
  // 조회 값: 3분 + 20초 → 버림 · 3분 + 10초 → 씀
  S.save('jhUpLog', [{ at: now, m, px: 1000, ud: 0.7, p60: 999 }, { at: now + 10e3, m, px: 1000, ud: 0.7, p60: 999 }]);
  const f = eng({ st: { positions: [] }, api: { ticker: async ms => ms.map(x => ({ market: x, trade_price: 990 })) } });
  await f.jhGrade(now + 200e3);
  const [x, y] = S.load('jhUpLog'); assert.equal(x.p180, null); assert.equal(y.p180, 990);
});
