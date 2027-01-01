// ✈️ v216 텔레그램 매수·매도 알림: 글 모양 · 엔진 한 곳(save·close)에서 길마다 정확히 한 번 · 안 사진/안 팔린 주문은 없음 ·
//  1.1초 간격·몰리면 묶음·같은 알림 한 번 · 실패는 삼킴(횟수·마지막 오류) · 토큰은 백업·기록에 없음 · 서비스 워커는 텔레그램을 안 건드림
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };

const N = await import('../../app/js/notify.js');
const B = await import('../../app/js/backup.js');
const TOKEN = '123456789:AAHfakeFakeFakeFakeFakeFake_x-yz';
const CFG = { mode: 'live', tgOn: true, tgToken: TOKEN, tgChat: '987654321', dailyLossPct: 3 };
const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

// 가짜 시계·네트워크
function rig({ fail = null, cfg = CFG } = {}) {
  N.tgReset(); mem.delete('pt.tgSent'); mem.delete('pt.tgStat');
  const sent = [], timers = [];
  let t = Date.now();
  N.tgDeps({
    now: () => t, cfg: () => cfg, later: (fn, ms) => timers.push({ fn, at: t + ms }),
    fetch: async (url, o) => {
      sent.push({ url, body: JSON.parse(o.body), o });
      if (fail) return fail(url, o);
      return { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) };
    },
  });
  const tick = async ms => { t += ms; for (const x of timers.splice(0)) { if (x.at <= t) x.fn(); else timers.push(x); } await flush(); };
  return { sent, timers, tick, now: () => t, texts: () => sent.filter(s => /sendMessage$/.test(s.url)).map(s => s.body.text) };
}

test('✈️ 글 모양: 매수 · 매도 · 절반 · 추가 매수 · 직접/모의', () => {
  const pos = { name: '리플', market: 'KRW-XRP', cost: 50000, entry: 1000, initStop: 993, target: 1015, via: 'desk', mode: 'live' };
  assert.equal(N.buyText(pos, CFG), '🟢 매수 리플 50,000원 · 🎯 전담 데스크 · 손절 −0.7% · 목표 +1.5% · 실전');
  assert.equal(N.buyText({ ...pos, via: 'codeLane', mode: 'dry' }, CFG), '🟢 매수 리플 50,000원 · 📐 코드 · 손절 −0.7% · 목표 +1.5% · 모의');
  assert.equal(N.buyText({ ...pos, via: undefined, mode: 'hand' }, CFG), '🟢 매수 리플 50,000원 · 회의 · 손절 −0.7% · 목표 +1.5% · ✋ 직접');
  assert.match(N.buyText({ ...pos, scoutBuy: true, via: 'meet' }), /🚩 선발대\(회의\)/);
  assert.match(N.buyText({ ...pos, cost: 80000 }, CFG, 30000), /^🟢 추가 매수 리플 30,000원 \(합계 80,000원\)/);
  assert.equal(N.sellText({ name: '리플', pct: 1.234, pnl: 617, why: '익절', holdMin: 12.4, mode: 'live' }), '🔴 매도 리플 +1.23% (+617원) · 익절 · 보유 12분 · 실전');
  assert.equal(N.sellText({ name: '리플', pct: -0.7, pnl: -350, why: '손절', holdMin: 3, mode: 'dry' }), '🔴 매도 리플 −0.70% (−350원) · 손절 · 보유 3분 · 모의');
  assert.match(N.sellText({ name: '리플', half: true, pct: 1, pnl: 100, why: '절반 익절', holdMin: 5 }, CFG), /^🔴 매도 절반 리플/);
});

test('✈️ 켜짐 조건: 토큰·채팅 ID 가 있어야 · 꺼져 있으면 아무 데도 안 보냄', async () => {
  assert.equal(N.tgReady({}), false);
  assert.equal(N.tgReady({ tgToken: TOKEN }), false, '채팅 ID 없음');
  assert.equal(N.tgReady({ tgToken: TOKEN, tgChat: '12345' }), true, '기본: 켬');
  assert.equal(N.tgReady({ ...CFG, tgOn: false }), false);
  assert.equal(N.tgReady({ ...CFG, tgToken: 'abc' }), false);
  const r = rig({ cfg: { mode: 'live' } });
  assert.equal(N.tgSend('x', 'k1'), false);
  await r.tick(5000);
  assert.equal(r.sent.length, 0);
  const S = await import('../../app/js/store.js');
  for (const k of ['tgOn', 'tgBuy', 'tgSell', 'tgRisk']) assert.equal(S.DEFAULT_SETTINGS[k], true, k);
  assert.equal(S.DEFAULT_SETTINGS.tgDaily, false); assert.equal(S.DEFAULT_SETTINGS.tgToken, '');
});

test('✈️ 줄: api.telegram.org 로만 · 1.1초 간격 · 몰리면 한 메시지로 묶음 · 같은 key 는 한 번', async () => {
  const r = rig();
  N.tgSend('a1', 'A'); N.tgSend('a1', 'A'); // 같은 key
  await flush();
  assert.equal(r.sent.length, 1);
  assert.equal(r.sent[0].url, `https://api.telegram.org/bot${TOKEN}/sendMessage`);
  assert.equal(r.sent[0].o.method, 'POST');
  assert.deepEqual([r.sent[0].body.chat_id, r.sent[0].body.text], ['987654321', 'a1']);
  for (let i = 0; i < 5; i++) N.tgSend('b' + i, 'B' + i);
  await flush();
  assert.equal(r.sent.length, 1, '1.1초 전엔 안 보냄');
  await r.tick(500); assert.equal(r.sent.length, 1);
  await r.tick(700);
  assert.equal(r.sent.length, 2, '간격 뒤 한 번');
  assert.equal(r.sent[1].body.text, 'b0\n\nb1\n\nb2\n\nb3\n\nb4', '몰린 5개를 한 메시지로');
  assert.equal(N.tgSend('b2', 'B2'), false, '이미 보낸 key');
  assert.ok(JSON.parse(mem.get('pt.tgSent')).B3 > 0, '보낸 표시는 폰 저장소 (다른 창도 봄)');
  assert.equal(N.tgStat().ok, 2);
});

test('✈️ 실패는 삼킴: 오류·시간 초과·throw 해도 매매 쪽엔 아무 일 없음 · 횟수와 마지막 오류(토큰 없이)', async () => {
  const r = rig({ fail: async () => ({ ok: false, status: 401, json: async () => ({ ok: false, error_code: 401 }) }) });
  assert.equal(N.tgSend('x', 'f1'), true);
  await flush();
  let s = N.tgStat();
  assert.equal(s.fail, 1); assert.match(s.err, /토큰이 틀려요/); assert.ok(!s.err.includes(TOKEN));
  // fetch 가 바로 throw
  const r2 = rig({ fail: () => { throw new Error(`net bot${TOKEN} down`); } });
  assert.doesNotThrow(() => N.tgSend('y', 'f2'));
  await flush();
  s = N.tgStat(); assert.equal(s.fail, 1); assert.ok(!s.err.includes(TOKEN), s.err); assert.ok(!s.err.includes('AAHfake'));
  assert.equal(r2.sent.length, 1);
  // 429: 한 번만 다시 (retry_after 뒤)
  let n = 0;
  const r3 = rig({ fail: async () => (++n === 1 ? { ok: false, status: 429, json: async () => ({ ok: false, error_code: 429, parameters: { retry_after: 3 } }) } : { ok: true, status: 200, json: async () => ({ ok: true }) }) });
  N.tgSend('z', 'f3'); await flush();
  assert.equal(r3.sent.length, 1);
  await r3.tick(1500); assert.equal(r3.sent.length, 1, 'retry_after 전');
  await r3.tick(2000); assert.equal(r3.sent.length, 2); assert.equal(r3.sent[1].body.text, 'z');
  assert.match(N.tgStatusLine(CFG), /보냄 1 · 실패 1/);
  // 8초 안에 답 없음
  const T = { ...globalThis };
  const r4 = rig({ fail: () => new Promise(() => {}) });
  const realST = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => realST(fn, ms === 8000 ? 1 : ms);
  try { N.tgSend('slow', 'f4'); await new Promise(res => realST(res, 20)); await flush(); } finally { globalThis.setTimeout = realST; }
  assert.match(N.tgStat().err, /8초/); assert.equal(r4.sent.length, 1); void T;
});

// ── 엔진: 매수는 save 한 곳 · 매도는 close 한 곳
async function engine(cfg = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, ...CFG, ...cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ qty: krw / px, avg: px, cost: krw, fee: 0 }), sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return e;
}
let pid = 0;
const posOf = o => ({ id: 'p' + (++pid), market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, cost: 10000, stop: 993, initStop: 993, target: 1015, openedAt: Date.now() - 60e3, mode: 'live', scalp: true, ...o });

test('✈️ 엔진 매수: 길(회의·📐 코드·🎯 데스크·⚡·📐 차트 신호·✋ 직접)마다 한 번 · 저장을 여러 번 해도 · 예전 보유는 안 보냄 · 더 산 양은 추가 매수', async () => {
  const r = rig();
  const e = await engine();
  N.tgDeps({ cfg: () => e.cfg });
  e.st.positions = [posOf({ via: 'meet', openedAt: Date.now() - 3 * 3600e3 })]; // 켜기 전부터 들고 있던 것
  e.save(); await r.tick(2000);
  assert.equal(r.texts().length, 0, '예전 보유는 매수 알림 없음');
  const lanes = ['meet', 'codeLane', 'desk', 'fast', 'chartSig'];
  for (const via of lanes) { e.st.positions.push(posOf({ via })); e.save(); e.save(); }
  e.st.positions.push(posOf({ via: 'meet', mode: 'hand' })); e.save();
  await r.tick(2000); await r.tick(2000);
  const all = r.texts().join('\n\n').split('\n\n');
  assert.equal(all.length, 6, all.join(' | '));
  for (const w of ['👤 승우 (회의)', '(코드 매수)', '👤 유진 (데스크)', '(빠른 돌파)', '(차트 신호)', '✋ 직접']) assert.ok(all.some(t => t.includes(w)), w);
  assert.ok(all.every(t => /^🟢 매수 리플 (T-\d+ )?10,000원/.test(t))); // 🧾 v226.11 번호
  // ➕ 더 삼 (✂ 나머지·🚩 채우기·🐘 나눠 사기: origCost 가 늘어남) → 추가 매수 한 번
  const p = e.st.positions[1];
  Object.assign(p, { cost: 15000, origCost: 15000 }); e.save(); e.save();
  await r.tick(2000);
  assert.equal(r.texts().filter(t => t.includes('추가 매수')).length, 1);
  assert.match(r.texts().at(-1), /🟢 추가 매수 리플 (T-\d+ )?5,000원 \(합계 15,000원\)/);
  // 설정 저장으로 상태를 다시 읽어도(같은 id, 새 객체) 다시 안 보냄
  e.st.positions = e.st.positions.map(x => ({ ...x })); e.save();
  await r.tick(2000);
  assert.equal(r.texts().join('\n\n').split('\n\n').length, 7);
  // 매수 알림 끔
  e.cfg.tgBuy = false; e.st.positions.push(posOf({ via: 'grid' })); e.save(); await r.tick(2000);
  assert.ok(!r.texts().join().includes('그리드'));
});

test('✈️ 엔진 매도: close 한 곳에서 한 번 (절반은 절반 표시) · 안 팔림·계좌에 없음(수동 정리)은 알림 없음', async () => {
  const r = rig();
  const e = await engine();
  N.tgDeps({ cfg: () => e.cfg });
  const a = posOf({ via: 'codeLane', openedAt: Date.now() - 12 * 60e3 }); e.st.positions = [a]; e.save(); await r.tick(2000);
  const nBuy = r.sent.length;
  await e.close(a, 'target', 1012);
  await r.tick(2000);
  const sells = () => r.texts().join('\n\n').split('\n\n').filter(t => t.startsWith('🔴'));
  assert.equal(sells().length, 1);
  assert.match(sells()[0], /^🔴 매도 리플 (T-\d+ )?\+1\.\d\d% \(\+1\d\d원\) · 익절 · 보유 12분 · 실전$/);
  await e.close(a, 'target', 1012); await r.tick(2000);
  assert.equal(sells().length, 1, '이미 정리된 보유를 또 닫아도 한 번');
  // 절반 → 나머지
  const h = posOf({ qty: 100, cost: 100000 }); e.st.positions = [h]; e.save(); await r.tick(2000);
  await e.close(h, 'partial', 1015, 0.5); await r.tick(2000);
  assert.match(sells().at(-1), /^🔴 매도 절반 리플 (T-\d+ )?\+1\.\d\d% .* · 절반 익절 · /);
  await e.close(h, 'trailstop', 1010); await r.tick(2000);
  assert.equal(sells().length, 3); assert.match(sells().at(-1), /^🔴 매도 리플 .* · 추적 익절 ·/);
  // 안 팔림 (0개 체결)
  e.broker.sell = async () => ({ qty: 0, proceeds: 0, avg: 0 });
  const n = posOf({}); e.st.positions = [n]; e.save(); await r.tick(2000);
  await e.close(n, 'stop', 990); await r.tick(2000);
  assert.equal(sells().length, 3, '안 팔린 매도는 알림 없음');
  // 계좌에 이미 없음 → 수동 정리 기록만
  e.broker.sell = async () => ({ gone: true, avg: 1000, qty: 0 });
  await e.close(n, 'stop', 990); await r.tick(2000);
  assert.equal(sells().length, 3);
  assert.equal(nBuy, 0, '12분 전에 산 보유는 처음 볼 때 매수 알림 없음 (10분 넘음)');
});

test('✈️ 안 사진 주문은 매수 알림 없음 (보유에 안 들어가면 보낼 게 없음) · 토큰 없으면 엔진은 아무 일 없음', async () => {
  const r = rig();
  const e = await engine();
  N.tgDeps({ cfg: () => e.cfg });
  e.broker.buy = async () => { throw Object.assign(new Error('안 사짐'), { nofill: true }); };
  await e.broker.buy(e.st, 'KRW-XRP', 10000, 1000).catch(() => {});
  e.save(); await r.tick(2000);
  assert.equal(r.sent.length, 0);
  const r2 = rig({ cfg: { mode: 'live' } });
  const e2 = await engine({ tgToken: '', tgChat: '' });
  N.tgDeps({ cfg: () => e2.cfg });
  e2.st.positions = [posOf({})]; e2.save(); await e2.close(e2.st.positions[0], 'stop', 990); await r2.tick(2000);
  assert.equal(r2.sent.length, 0);
});

test('✈️ 위험: 새 매수 멈춤 · 하루 손실 한도 · 브레이크 (바뀌는 순간 한 번) · 손절 안 됨(큰 오류)', async () => {
  const r = rig();
  const e = await engine();
  N.tgDeps({ cfg: () => e.cfg });
  e.st.kill = true; e.save(); await r.tick(2000);
  assert.equal(r.texts().length, 0, '켤 때 이미 멈춤이면 안 보냄 (바뀌는 순간만)');
  e.st.kill = false; e.save(); e.st.kill = true; e.save(); e.save(); await r.tick(2000);
  assert.deepEqual(r.texts(), ['⚠ 새 매수 멈춤 · 보유 손절·정리는 계속']);
  e.st.day.startEquity = 1e6; e.st.day.realized = -31000; e.save(); e.save(); await r.tick(2000);
  assert.match(r.texts().at(-1), /^⚠ 하루 손실 한도 −3% 도달/);
  Object.defineProperty(e, 'brakeLevel', { get: () => 'constrained', configurable: true }); e.save(); await r.tick(2000);
  assert.match(r.texts().at(-1), /브레이크 매수 중단/);
  assert.equal(r.texts().length, 3);
  // 손절 매도가 안 됨 → 🚨 (10분에 한 번)
  const p = posOf({ openedAt: Date.now() - 3600e3, exitFail: { why: 'stop', since: Date.now() - 60e3, n: 2, err: 'x' } }); e.st.positions = [p]; e.closing = new Set([p.id]);
  e.exitWatch(Date.now()); p.exitFail.alarmAt = 0; e.exitWatch(Date.now()); await r.tick(2000);
  assert.equal(r.texts().filter(t => t.startsWith('🚨')).length, 1);
  e.cfg.tgRisk = false; e.st.kill = false; e.save(); e.st.kill = true; e.save(); await r.tick(2000);
  assert.equal(r.texts().length, 4, '위험 알림 끄면 안 보냄');
});

test('✈️ 하루 요약: 자정 지나 처음 볼 때 어제 것 한 번 (23:55~24:00 매도 포함) · 꺼져 있었으면 다음에 켤 때 · 지금 모드만 · 기본 끔', async () => {
  const r = rig();
  const cfg = { ...CFG, tgDaily: true };
  const tr = [{ at: '2026-12-24T05:00:00Z', pnl: 500, mode: 'live' }, { at: '2026-12-24T06:00:00Z', pnl: -200, mode: 'live' }, { at: '2026-12-24T14:58:00Z', pnl: 50, mode: 'live' },
    { at: '2026-12-24T07:00:00Z', pnl: 9999, mode: 'dry' }, { at: '2026-12-23T06:00:00Z', pnl: 9, mode: 'live' }];
  assert.equal(N.tgDaily({ ...CFG }, tr, Date.parse('2026-12-24T14:56:00Z')), null, '기본 끔');
  assert.equal(N.tgDaily(cfg, tr, Date.parse('2026-12-24T03:00:00Z')), null, '처음 켬: 지난날은 안 보냄');
  assert.equal(N.tgDaily(cfg, tr, Date.parse('2026-12-24T14:59:00Z')), null, '23:59 아직');
  assert.equal(N.tgDaily(cfg, tr, Date.parse('2026-12-24T15:00:00Z')), '📊 하루 요약 12-24 · 매도 3번 (이익 2 · 손실 1) · +350원 · 실전', '모의 거래는 빠짐 · 23:58 매도 포함');
  assert.equal(N.tgDaily(cfg, tr, Date.parse('2026-12-24T15:03:00Z')), null, '한 번만');
  // 25·26일 꺼짐 → 27일 아침 처음 켬: 어제(26일) 것
  assert.match(N.tgDaily(cfg, tr, Date.parse('2026-12-27T00:30:00Z')), /^📊 하루 요약 12-26 · 거래 없음/);
  await r.tick(3000);
  assert.equal(r.texts().join('\n\n').split('\n\n').length, 2);
  // 모의 모드면 모의 거래만
  rig(); N.tgDaily({ ...cfg, mode: 'dry' }, tr, Date.parse('2026-12-24T03:00:00Z'));
  assert.match(N.tgDaily({ ...cfg, mode: 'dry' }, tr, Date.parse('2026-12-24T15:01:00Z')), /매도 1번 \(이익 1 · 손실 0\) · \+9,999원 · 모의$/);
  await flush();
});

test('✈️ v216 검사 고침: 네트워크 끊김·5xx 는 5초 뒤 한 번 다시 · 8초 초과는 다시 안 보냄 · 줄 넘침도 실패로 셈 · 늦은 시간 초과는 처리 안 된 오류 없음', async () => {
  let n = 0;
  const r = rig({ fail: () => { if (++n === 1) throw new TypeError('Failed to fetch'); return { ok: true, status: 200, json: async () => ({ ok: true }) }; } });
  N.tgSend('net', 'n1'); await flush();
  assert.equal(r.sent.length, 1); assert.match(N.tgStat().err, /연결 안 됨/);
  await r.tick(3000); assert.equal(r.sent.length, 1, '5초 전');
  await r.tick(2500); assert.equal(r.sent.length, 2); assert.equal(r.sent[1].body.text, 'net');
  assert.deepEqual([N.tgStat().ok, N.tgStat().fail], [1, 1]);
  // 5xx 도 한 번만 다시 (두 번째도 실패면 그만)
  const r2 = rig({ fail: async () => ({ ok: false, status: 502, json: async () => ({ ok: false }) }) });
  N.tgSend('five', 'n2'); await flush(); await r2.tick(6000); await r2.tick(6000); await r2.tick(6000);
  assert.equal(r2.sent.length, 2); assert.equal(N.tgStat().fail, 2);
  // 400 같은 설정 오류는 다시 안 보냄
  const r3 = rig({ fail: async () => ({ ok: false, status: 400, json: async () => ({ ok: false }) }) });
  N.tgSend('bad', 'n3'); await flush(); await r3.tick(6000); await r3.tick(6000);
  assert.equal(r3.sent.length, 1);
  // 줄 넘침: 버린 수를 실패·오류에
  const r4 = rig({ fail: () => new Promise(() => {}) });
  for (let i = 0; i < 45; i++) N.tgSend('q' + i, 'Q' + i);
  await flush();
  assert.equal(r4.sent.length, 1);
  const s = N.tgStat(); assert.equal(s.fail, 4); assert.match(s.err, /줄이 넘쳐 1개 버림/);
  assert.equal(N.tgQueue().length, 40);
  // 응답은 왔는데 본문 읽기가 8초 넘음 → 실패 한 번 · 처리 안 된 promise 오류 없음 · 다시 안 보냄
  const unh = []; const on = e => unh.push(e); process.on('unhandledRejection', on);
  const realST = globalThis.setTimeout;
  try {
    const r5 = rig({ fail: async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) }) });
    globalThis.setTimeout = (fn, ms) => realST(fn, ms === 8000 ? 1 : ms);
    N.tgSend('body', 'n5'); await new Promise(res => realST(res, 20)); await flush();
    globalThis.setTimeout = realST;
    // 본문을 다 읽은 뒤에도 타이머가 남아 reject 하지 않음
    const r6 = rig(); globalThis.setTimeout = (fn, ms) => realST(fn, ms === 8000 ? 5 : ms);
    N.tgSend('ok', 'n6'); await new Promise(res => realST(res, 30)); await flush();
    globalThis.setTimeout = realST;
    assert.equal(r5.sent.length, 1); assert.equal(r6.sent.length, 1); assert.equal(N.tgStat().fail, 0);
  } finally { globalThis.setTimeout = realST; await new Promise(res => realST(res, 10)); process.off('unhandledRejection', on); }
  assert.deepEqual(unh, []);
});

test('✈️ v216 검사 고침: 하루 손실 알림은 엔진처럼 평가 손익 포함 · 시작 자산 없으면 지금 자산 · day.blocked', async () => {
  const r = rig();
  const e = await engine();
  N.tgDeps({ cfg: () => e.cfg });
  e.st.day.startEquity = 1e6; e.st.day.realized = -10000; e.save(); await r.tick(2000);
  assert.equal(r.texts().length, 0);
  e.dayUnreal = () => -25000; e.save(); await r.tick(2000); // 실현 −1만 + 평가 −2.5만 = −3.5만 ≤ −3만
  assert.match(r.texts().at(-1), /^⚠ 하루 손실 한도 −3% 도달 · 오늘 새 매수 멈춤 \(−35,000원 · 평가 포함\)$/);
  const { entryBlock } = await import('../../app/js/risk.js');
  assert.match(entryBlock({ ph: { phase: 'trade' }, st: { ...e.st, positions: [] }, cfg: { ...e.cfg, maxTradesPerDay: 99, maxOpen: 9 }, equity: 1e6, unrealized: e.dayUnreal() }), /손실 한도/, '엔진도 이때 멈춤');
  // 시작 자산 0 → 지금 자산 · day.blocked
  const r2 = rig(); const e2 = await engine(); N.tgDeps({ cfg: () => e2.cfg });
  e2.st.day.startEquity = 0; e2.equity = () => 1e6; e2.dayUnreal = () => 0; e2.st.day.realized = 0; e2.save(); await r2.tick(2000);
  e2.st.day.realized = -30000; e2.save(); await r2.tick(2000);
  assert.equal(r2.texts().length, 1);
  const r3 = rig(); const e3 = await engine(); N.tgDeps({ cfg: () => e3.cfg });
  e3.st.day.startEquity = 1e6; e3.save(); e3.st.day.blocked = '오늘 그만'; e3.save(); await r3.tick(2000);
  assert.deepEqual(r3.texts(), ['⚠ 오늘 새 매수 멈춤 · 오늘 그만']);
});

test('✈️ v216 검사 고침: ⚙ 저장(engine.reload) 때 새 봇 토큰도 화면 기록 지우기에 등록', async () => {
  const S = await import('../../app/js/store.js');
  const { redact } = await import('../../app/js/redact.js');
  const e = await engine();
  const NEW = '555666777:BBBnewNewNewNewNewNewNewNew_z';
  S.saveSettings({ ...S.settings(), tgToken: NEW });
  e.reload();
  assert.ok(!redact(`x ${NEW} y`).includes(NEW));
  S.saveSettings({ ...S.settings(), tgToken: '' });
});

test('✈️ 토큰·채팅 ID 는 백업·기록에 없음 · 불러와도 지금 폰 값 그대로 · 화면 기록에서도 지움', async () => {
  mem.clear();
  mem.set('pt.settings', JSON.stringify({ claudeKey: 'sk-a', tgToken: TOKEN, tgChat: '987654321', tgBuy: true, maxOpen: 3 }));
  mem.set('pt.tgSent', '{"b:x":1}'); mem.set('pt.tgStat', '{"ok":1}'); mem.set('pt.journal', '[]');
  const b = B.makeBackup(globalThis.localStorage);
  const txt = JSON.stringify(b);
  assert.ok(!txt.includes(TOKEN) && !txt.includes('987654321'), '백업 파일에 없음');
  assert.equal(JSON.parse(b.data.settings).tgBuy, true, '켬/끔 같은 설정은 그대로');
  assert.ok(!('tgSent' in b.data) && !('tgStat' in b.data));
  for (const k of ['tgToken', 'tgChat']) assert.ok(B.SECRET_KEYS.includes(k));
  // 다른 폰 백업(토큰이 들어 있어도) → 지금 폰 값 유지
  const other = { app: B.BACKUP_APP, v: 1, data: { settings: JSON.stringify({ tgToken: '999:BBBBBBBBBBBBBBBBBBBBBBBBB', tgChat: '1', maxOpen: 5 }) } };
  B.restoreBackup(other, globalThis.localStorage);
  const s = JSON.parse(mem.get('pt.settings'));
  assert.deepEqual([s.tgToken, s.tgChat, s.maxOpen], [TOKEN, '987654321', 5]);
  const { registerSecrets, redact } = await import('../../app/js/redact.js');
  const src = fs.readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /registerSecrets\(\[[^\]]*this\.cfg\.tgToken\]\)/);
  registerSecrets([TOKEN]); assert.ok(!redact(`x ${TOKEN} y`).includes(TOKEN));
  const { scrubKeys } = await import('../../app/js/redact.js');
  assert.ok(!scrubKeys(`https://api.telegram.org/bot${TOKEN}/sendMessage`).includes('AAHfake'), '오류 기록(scrubKeys)도 지움');
  // 설정 화면: 새 묶음 · 비밀 칸은 '바뀜' 표시 없음
  const U = await import('../../app/js/settingsui.js');
  assert.ok(U.GROUPS.some(g => g.id === 'tg')); assert.equal(U.GROUPS.at(-1).id, 'backup');
  for (const k of ['tgOn', 'tgToken', 'tgChat', 'tgBuy', 'tgSell', 'tgRisk', 'tgDaily']) assert.equal(U.FIELDS[k][0], 'tg', k);
  assert.equal(U.formDefault('tgToken'), null); assert.equal(U.formDefault('tgOn'), 'true'); assert.equal(U.formDefault('tgDaily'), 'false');
  const html = fs.readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /name="tgToken" type="password"/);
  for (const id of ['tg-find', 'tg-test', 'tg-out']) assert.ok(html.includes(`id="${id}"`), id);
  const rd = fs.readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8');
  assert.match(rd, /## ✈️ v216 텔레그램/); assert.match(rd, /BotFather/); assert.match(rd, /채팅 찾기/); assert.match(rd, /시험 보내기/);
});

test('✈️ 채팅 찾기: getUpdates → 가장 최근 개인 채팅 · 시험 보내기', async () => {
  const r = rig({ fail: async url => /getUpdates$/.test(url)
    ? { ok: true, status: 200, json: async () => ({ ok: true, result: [{ message: { date: 1, chat: { id: 111, type: 'private', first_name: '옛' } } }, { message: { date: 3, chat: { id: -100, type: 'group' } } }, { message: { date: 2, chat: { id: 222, type: 'private', first_name: '대표' } } }] }) }
    : { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) } });
  assert.deepEqual(await N.tgFindChat(CFG), { ok: true, id: '222', who: '대표' });
  assert.match(r.sent[0].url, /^https:\/\/api\.telegram\.org\/bot\d+:[\w-]+\/getUpdates$/);
  assert.deepEqual(await N.tgTest(CFG), { ok: true });
  assert.equal(r.sent[1].body.chat_id, '987654321');
  assert.deepEqual(await N.tgTest({ ...CFG, tgChat: '' }), { ok: false, why: "채팅 ID 가 없어요 ('채팅 찾기')" });
  rig({ fail: async () => ({ ok: true, status: 200, json: async () => ({ ok: true, result: [] }) }) });
  assert.match((await N.tgFindChat(CFG)).why, /봇에게 아무 말이나/);
});

test('✈️ 서비스 워커: notify.js 는 받아 두고 · api.telegram.org 요청은 가로채지도 저장하지도 않음', () => {
  const src = fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  assert.ok(src.includes("'js/notify.js'"));
  const L = {};
  const ctx = { self: { addEventListener: (t, f) => { L[t] = f; } }, caches: {}, fetch: () => { throw new Error('안 불려야 함'); }, location: { origin: 'https://x.io' }, URL, Request: class {}, setTimeout, clearTimeout };
  vm.runInNewContext(src, ctx);
  for (const method of ['POST', 'GET']) {
    let used = false;
    L.fetch({ request: { url: `https://api.telegram.org/bot${TOKEN}/sendMessage`, method }, respondWith() { used = true; } });
    assert.equal(used, false, method);
  }
});
