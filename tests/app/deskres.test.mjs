// 🎯 v228.50 유진 결과 한 줄 (✅ 체결 · ✗ 못 삼 이유) · 90초 지켜보기 · 재시도 줄 · 못 삼 텔레그램 (10분 1번 · 하루 60) · ☁️ 서버 모드 · 설정 네 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const BK = await import('../../app/js/book.js');
const R = await import('../../app/js/deskres.js');
const N = await import('../../app/js/notify.js');
const H = await import('../../app/js/srvhost.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { noFill } = await import('../../app/js/broker.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 진짜 엔진 (유진 deskTry → codeBuy → broker.buy) · broker.buy 만 바꿔 끼움
function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, tgOn: false, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: o.buy || (async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; }) };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  assert.equal(R.drInstall(e), true);
  return { e, said, buys };
}
const now0 = Date.now();
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
const fresh = (ask = 1001) => { mem.clear(); R.drTgReset(); N.tgReset(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: ask, bid_size: 300, ask_size: 100 }], Date.now()); S.save(D.DK.key, { rows: goodA, open: [] }); };
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, stopPct: 1.2 };
const outs = said => said.filter(l => /^DESK: (✅|✗) /.test(l));
const throwing = err => async () => { throw err; };

test('이유 → 짧은 한국어 (모든 실패 길)', () => {
  const r = R.drReason;
  assert.equal(r('🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.21% 올라 시장가 안 함)'), '지정가 안 사짐 (값이 신호보다 0.21% 올라 시장가 안 함)');
  assert.equal(r('🎯 단계별 매수에 안 사져서 사지 않았어요 (주문 직전 안 삼: 새 매수 멈춤)'), '주문 직전 확인: 새 매수 멈춤');
  assert.equal(r('매수호가 20초 대기에 안 사져서 사지 않았어요'), '지정가 20초 안 사짐');
  assert.equal(r('A 주문 직전 다시 보니 안 삼: 🕒 시간대 쉼'), '주문 직전 확인: 🕒 시간대 쉼');
  assert.equal(r('⏳ 타임머신: 에이 기대 -0.31% (손절 먼저 60%) → 안 삼', { tmSkip: true, bookSkip: true }), '⏳ 타임머신 거름 (기대 -0.31%)');
  assert.equal(r('기다리는 사이 값이 +0.42% 움직여 사지 않았어요 (한도 0.3%)'), '값이 움직임 (+0.42%)');
  assert.equal(r('값이 움직임 (0.9%)'), '값이 움직임 (0.9%)');
  assert.equal(r('주문 금액 3,000원이 빗썸 최소 주문(5,000원)보다 작음'), '최소 주문 금액(5,000원) 미만');
  assert.equal(r('최소 주문'), '최소 주문 금액(5,000원) 미만');
  assert.equal(r('호가 깊이'), '호가 깊이 모자람');
  assert.equal(r('손실 한도'), '손절 폭이 손실 한도보다 큼');
  assert.equal(r('주문 결과를 아직 몰라요 (timeout). 1분 뒤 잔고를 다시 확인해 맞추겠습니다'), '주문 결과 확인 중 (잔고로 다시 맞춤)');
  assert.match(r('insufficient balance', { nofill: true }), /^잔고 부족/);
  assert.equal(r('server error 500', { nofill: true }), '거래소 거절: server error 500');
  assert.equal(r('다른 데스크 매수 중'), '다른 데스크 매수 중');
  assert.equal(r('🔍 다인 감사: 안 사기'), '🔍 다인 감사: 안 사기');
  assert.equal(r('주문 길: 지정가 거절'), '지정가 거절');
  assert.equal(r(''), '이유 모름 (주문 안 됨)');
  assert.equal(R.drKey('값이 움직임 (+0.42%)'), R.drKey('값이 움직임 (0.9%)'), '숫자만 다르면 같은 이유');
});

test('✅ 체결: 시도 하나에 결과 한 줄 (평균 값) · 셈 결정 1 · 체결 1', async () => {
  fresh(); const { e, said } = engine();
  const r = await e.deskTry('KRW-A', { ...X0, at: Date.now() });
  assert.ok(r.pos, JSON.stringify(r));
  const o = outs(said); assert.equal(o.length, 1, said.join('\n'));
  assert.match(o[0], /^DESK: ✅ 에이 체결 [\d,]+원 \(평균 1,000\)$/);
  const i = said.findIndex(l => /매수/.test(l) && /손절 −/.test(l)), j = said.indexOf(o[0]); assert.ok(i >= 0 && i < j, '결정 말 뒤에 결과 줄');
  assert.deepEqual([R.drSum().n, R.drSum().a, R.drSum().b], [1, 1, 0]);
});

test('✗ 못 삼: 실패 길마다 정확히 한 줄 (주문 길 · 관문 · 오류)', async () => {
  const cases = [
    ['지정가 안 사짐', throwing(noFill(Object.assign(new Error('🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.21% 올라 시장가 안 함)'), { makerMiss: true }))), /못 삼: 지정가 안 사짐 \(값이 신호보다 0\.21% 올라 시장가 안 함\) · ↩ 재진입 감시$/] /* 값이 올라 놓침 → ↩ 기억 */,
    ['타임머신', throwing(noFill(Object.assign(new Error('⏳ 타임머신: 에이 기대 -0.31% (손절 먼저 60%) → 안 삼'), { bookSkip: true, tmSkip: true }))), /못 삼: ⏳ 타임머신 거름 \(기대 -0\.31%\) · 다시 안 함$/],
    ['주문 직전', throwing(noFill(Object.assign(new Error('A 주문 직전 다시 보니 안 삼: 새 매수 멈춤'), { bookSkip: true, lastNo: true }))), /못 삼: 주문 직전 확인: 새 매수 멈춤 · 다시 안 함$/],
    ['잔고', throwing(noFill(new Error('insufficient balance'))), /못 삼: 잔고 부족 \(insufficient balance\) · 다시 안 함$/],
    ['API', throwing(noFill(new Error('server error 500'))), /못 삼: 거래소 거절: server error 500 · 다시 안 함$/],
    ['결과 모름', throwing(new Error('주문 결과를 아직 몰라요 (timeout). 1분 뒤 잔고를 다시 확인해 맞추겠습니다')), /못 삼: 주문 결과 확인 중 \(잔고로 다시 맞춤\) · 다시 안 함$/],
  ];
  for (const [nm, buy, re] of cases) {
    fresh(); const { e, said } = engine({ buy });
    const r = await e.deskTry('KRW-A', { ...X0, at: Date.now() });
    assert.ok(!r.pos, nm);
    const o = outs(said); assert.equal(o.length, 1, `${nm}: ${said.join('\n')}`); assert.match(o[0], re, nm);
    assert.ok(o[0].startsWith('DESK: ✗ 에이 못 삼: '), nm);
    assert.deepEqual([R.drSum().n, R.drSum().a, R.drSum().b], [1, 0, 1], nm);
  }
  // 관문 (주문 길 전): 새 매수 멈춤 · 호가 깊이 · 최소 주문 · deskTry 오류
  const pre = [
    ['멈춤', e => { e.st.kill = true; }, /못 삼: 새 매수 멈춤 · 다시 안 함$/],
    ['깊이', e => { e.dkBk = { 'KRW-A': { at: Date.now(), units: [{ ask_price: 1001, ask_size: 1, bid_price: 1000, bid_size: 1 }] } }; }, /못 삼: 호가 깊이 모자람 · 다시 안 함$/],
    ['최소', e => { e.cfg.capitalKRW = 20000; e.equity = () => 20000; }, /못 삼: 최소 주문 금액\(5,000원\) 미만 · 다시 안 함$/],
    ['감사', e => { e.deskS().dn = { live: true }; e.deskAudit = async () => ({ v: 'N' }); }, /못 삼: 🔍 다인 감사: 안 사기 · 다시 안 함$/],
    ['완화 꺼짐', e => { e.deskLooseLive = () => ({ live: false, why: '완화 꺼짐 (자동 되돌림)' }); e.__x = { loose: ['B'] }; }, /못 삼: 완화 꺼짐 \(자동 되돌림\) · 다시 안 함 \(완화\)$/],
    ['오류', e => { e.codeBuy = async () => { throw new Error('boom'); }; }, /못 삼: 오류: boom · 다시 안 함$/],
  ];
  for (const [nm, f, re] of pre) {
    fresh(); const { e, said, buys } = engine(); f(e);
    await e.deskTry('KRW-A', { ...X0, ...(e.__x || {}), at: Date.now() }).catch(() => null);
    assert.equal(buys.length, 0, nm);
    const o = outs(said); assert.equal(o.length, 1, `${nm}: ${said.join('\n')}`); assert.match(o[0], re, nm);
  }
});

test('↩ 값이 올라 놓침 → 재진입 감시 · 다른 데스크 매수 중 → 60초 뒤 다시 · 재시도 결과도 한 줄', async () => {
  fresh(1010); let { e, said } = engine();
  await e.deskTry('KRW-A', { ...X0, at: Date.now() });
  let o = outs(said); assert.equal(o.length, 1, said.join('\n')); assert.match(o[0], /못 삼: 값이 움직임 \(0\.9%\) · ↩ 재진입 감시$/);
  assert.ok(e.dkRe?.['KRW-A'], '재진입 기억');
  fresh(); ({ e, said } = engine());
  const at = Date.now(); e.dkC = { 'KRW-A': { sigAt: at } }; e.dkBuying = true; e.dkWaitMs = 0; /* ⏳ v228.60 기다림은 busyrt 시험 */
  await e.deskTry('KRW-A', { ...X0, at });
  o = outs(said); assert.equal(o.length, 1); assert.match(o[0], /^DESK: ✗ 에이 못 삼: 다른 데스크 매수 중 · 60초 뒤 다시$/);
  e.dkBuying = false;
  await e.deskTry('KRW-A', { ...X0, at: Date.now(), rty: 1 }); // 60초 뒤 같은 신호 (🔁)
  o = outs(said); assert.equal(o.length, 2); assert.match(o[1], /^DESK: ✅ 에이 체결 .* \(🔁 재시도\)$/);
  e.dkBuying = true; await e.deskTry('KRW-B', { ...X0, name: '비', at: Date.now(), re: 1 }); e.dkBuying = false; // ↩ 재진입 시도 (못 삼도 한 줄)
  o = outs(said); assert.equal(o.length, 3); assert.match(o[2], /^DESK: ✗ 비 못 삼: .* · 다시 안 함 \(↩ 재진입\)$/);
  assert.deepEqual([R.drSum().n, R.drSum().a, R.drSum().b], [3, 1, 2]);
});

test('90초 지켜보기: 결과가 안 오면 "결과 확인 안 됨" 한 줄 · 늦게 체결이면 ✅ 늦게 확인', async () => {
  fresh(); let go = null;
  const { e, said } = engine({ buy: () => new Promise(r => { go = r; }) });
  e.drDogMs = 40;
  const p = e.deskTry('KRW-A', { ...X0, at: Date.now() });
  await sleep(120);
  let o = outs(said); assert.equal(o.length, 1, said.join('\n')); assert.match(o[0], /^DESK: ✗ 에이 못 삼: 결과 확인 안 됨 \(90초\) · 다시 안 함$/);
  go({ qty: 10, avg: 1000, cost: 10000, fee: 0 }); await p;
  o = outs(said); assert.equal(o.length, 2); assert.match(o[1], /✅ 에이 체결 10,000원 \(평균 1,000\) · 늦게 확인$/);
  assert.deepEqual([R.drSum().a, R.drSum().b], [1, 0], '늦게 체결이면 못 삼 셈을 체결로 옮김');
  // 늦게 실패면 줄 더 없음 (이미 말함)
  fresh(); let no = null; const g = engine({ buy: () => new Promise((_, n) => { no = n; }) }); g.e.drDogMs = 30;
  const q = g.e.deskTry('KRW-A', { ...X0, at: Date.now() }); await sleep(90); no(noFill(new Error('server error'))); await q;
  assert.equal(outs(g.said).length, 1);
});

test('✈️ 못 삼 텔레그램: 같은 코인+이유 10분 1번 · 하루 60번 뒤 그만 보냄 한 번 · 끔 · 보기만 폰은 안 보냄', async () => {
  mem.clear(); R.drTgReset(); N.tgReset();
  const sent = []; let clock = Date.parse('2026-12-26T03:00:00Z');
  const cfg = { tgOn: true, tgToken: '123456789:' + 'A'.repeat(35), tgChat: '12345', mode: 'live' };
  N.tgDeps({ fetch: async (u, o) => { sent.push(...JSON.parse(o.body).text.split('\n\n')); return { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }; }, now: () => (clock += 2000), cfg: () => cfg, later: (fn) => setTimeout(fn, 0) });
  const t = Date.parse('2026-12-26T03:00:00Z');
  assert.equal(R.drTg(cfg, '에이', 12214, '지정가 안 사짐 (호가 모름)', t), true);
  assert.equal(R.drTg(cfg, '에이', 12214, '지정가 안 사짐 (호가 모름)', t + 60e3), false, '10분 안 같은 것');
  assert.equal(R.drTg(cfg, '에이', 12214, '값이 움직임 (0.5%)', t + 61e3), true, '다른 이유');
  assert.equal(R.drTg(cfg, '에이', 12214, '값이 움직임 (0.7%)', t + 62e3), false, '숫자만 다른 같은 이유');
  assert.equal(R.drTg(cfg, '비', 0, '값이 움직임 (0.7%)', t + 63e3), true, '다른 코인');
  assert.equal(R.drTg(cfg, '에이', 12214, '지정가 안 사짐 (호가 모름)', t + 10 * 60e3 + 1), true, '10분 뒤 다시');
  assert.equal(R.drTg({ ...cfg, tgMiss: 'off' }, '씨', 1, '다른 이유', t + 64e3), false, '⚙ 끔');
  N.tgMute(true); assert.equal(R.drTg(cfg, '디', 1, '다른 이유', t + 65e3), false, '☁️ 보기만 폰'); N.tgMute(false);
  await sleep(30);
  assert.ok(sent.includes('✗ 유진 못 삼 에이 12,214원 · 지정가 안 사짐 (호가 모름)'), sent.join('|'));
  assert.ok(sent.includes('✗ 유진 못 삼 비 · 값이 움직임 (0.7%)'), '금액 모르면 금액 빼고');
  // 하루 60번
  mem.clear(); R.drTgReset(); sent.length = 0;
  let ok = 0; for (let i = 0; i < 70; i++) { if (R.drTg(cfg, `코${String.fromCharCode(0xAC00 + i)}`, 6000, '지정가 안 사짐', t + i)) ok++; await sleep(1); } // 실제론 띄엄띄엄 (줄 40개 한도 안)
  assert.equal(ok, R.DR.tgDay); assert.equal(R.drLoad(t).tg.stop, 1);
  await sleep(80);
  assert.equal(sent.filter(x => x.startsWith('✗ 유진 못 삼')).length, 60);
  assert.equal(sent.filter(x => x === '오늘 못 삼 알림이 많아 그만 보냄 (현황판에서 확인)').length, 1);
  // 다음 날은 다시
  assert.equal(R.drTg(cfg, '코새날', 6000, '지정가 안 사짐', t + 86400e3), true);
  N.tgReset();
});

test('✈️ v228.50 검사: 10분 기억은 저장에 둠 → 새로고침(칸 경계)에도 다시 안 보냄 · 버린 것은 하루 수에 안 셈 · 자정 넘어도 10분', async () => {
  mem.clear(); R.drTgReset(); N.tgReset();
  const sent = [];
  const cfg = { tgOn: true, tgToken: '123456789:' + 'C'.repeat(35), tgChat: '999', mode: 'live' };
  N.tgDeps({ fetch: async (u, o) => { sent.push(...JSON.parse(o.body).text.split('\n\n')); return { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }; }, cfg: () => cfg, later: (fn) => setTimeout(fn, 0) });
  const slotEnd = Math.ceil(Date.parse('2026-12-26T03:05:00Z') / R.DR.tgGapMs) * R.DR.tgGapMs;
  const t = slotEnd - 1000;
  assert.equal(R.drTg(cfg, '에이', 9000, '지정가 안 사짐', t), true);
  R.drTgReset(); N.tgReset(); // 페이지 새로고침 (메모리 비움 · 저장은 남음)
  N.tgDeps({ fetch: async (u, o) => { sent.push(...JSON.parse(o.body).text.split('\n\n')); return { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }; }, cfg: () => cfg, later: (fn) => setTimeout(fn, 0) });
  assert.equal(R.drTg(cfg, '에이', 9000, '지정가 안 사짐', t + 2 * 60e3), false, '새로고침 뒤 2분: 안 보냄');
  assert.equal(R.drTg(cfg, '에이', 9000, '지정가 안 사짐', t + 10 * 60e3), true, '마지막 보낸 때부터 10분 뒤');
  assert.equal(R.drLoad(t + 10 * 60e3).tg.n, 2);
  // tgSend 가 겹침으로 버리면(false) 하루 수 안 늘어남: 같은 때 같은 열쇠 · 오늘 기록만 지움 (보낸 표시는 남음)
  const t2 = t + 11 * 60e3;
  assert.equal(R.drTg(cfg, '비', 1, '값이 움직임', t2), true);
  S.save(R.DR.key, null);
  assert.equal(R.drTg(cfg, '비', 1, '값이 움직임', t2), false, 'tgSend 가 겹침으로 버림');
  assert.equal(R.drLoad(t2).tg.n, 0, '버린 것은 안 셈');
  // 자정(KST) 앞뒤: 날이 바뀌어도 10분 기억은 이어감
  mem.clear();
  const mid = Date.parse('2026-12-26T15:00:00Z'); // KST 자정
  assert.equal(R.drTg(cfg, '씨', 1, '호가 깊이 모자람', mid - 60e3), true);
  assert.equal(R.drTg(cfg, '씨', 1, '호가 깊이 모자람', mid + 60e3), false, '자정 넘어 2분');
  assert.equal(R.drLoad(mid + 60e3).tg.n, 0, '새 날 수는 0부터');
  N.tgReset();
});

test('✈️ 유진 시도가 못 사면 텔레그램 줄에 들어감 (실제 매수 알림과 따로) · 매매는 그대로 · 말이 깨져도 결과는 그대로', async () => {
  fresh(); const sent = [];
  const tg = { tgOn: true, tgToken: '123456789:' + 'B'.repeat(35), tgChat: '777' };
  N.tgDeps({ fetch: async (u, o) => { sent.push(JSON.parse(o.body).text); return { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }; }, cfg: () => tg, later: (fn) => setTimeout(fn, 0) });
  const { e } = engine({ cfg: tg, buy: throwing(noFill(Object.assign(new Error('🎯 단계별 매수에 안 사져서 사지 않았어요 (호가 모름)'), { makerMiss: true }))) });
  const r = await e.deskTry('KRW-A', { ...X0, at: Date.now() });
  assert.equal(r.miss, true, '결과는 예전 그대로');
  await sleep(20);
  assert.ok(sent.some(x => /^✗ 유진 못 삼 에이 [\d,]+원 · 지정가 안 사짐 \(호가 모름\)$/.test(x)), sent.join('|'));
  // ui.say 가 깨져도 매수 결과는 그대로
  fresh(); const g = engine(); const u0 = g.e.ui; g.e.ui = new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => { if (/^(✅|✗) /.test(t)) throw new Error('ui'); return u0.say(w, t); } : u0[k]) });
  const r2 = await g.e.deskTry('KRW-A', { ...X0, at: Date.now() }); assert.ok(r2.pos);
  assert.equal(R.drInstall(g.e), false, '두 번 안 씌움');
  N.tgReset();
});

test('☁️ 서버 모드: stSlice.dr → 폰 drIn · 📋 한 줄 · reload 뒤에도 고리', async () => {
  fresh(); const { e } = engine({ buy: throwing(noFill(new Error('server error 1'))) });
  await e.deskTry('KRW-A', { ...X0, at: Date.now() });
  await e.deskTry('KRW-A', { ...X0, at: Date.now() });
  const sl = H.stSlice(e, { trades: [], now: Date.now() });
  assert.deepEqual(sl.dr, { n: 2, a: 0, b: 2, top: [['거래소 거절: server error #', 2]] });
  const v = R.drIn(JSON.parse(JSON.stringify(sl.dr)));
  assert.equal(R.drHtml(v), '<p class="note">🎯 유진 오늘: 결정 2 · 체결 0 · 못 삼 2 (거래소 거절: server error # 2)</p>');
  assert.equal(R.drIn(null), null); assert.equal(R.drHtml(null), '');
  const v1 = read('app/js/viewer.js'); assert.match(v1, /st\.drView = M\.dr \? drIn\(M\.dr\) : undefined/);
  e.reload(); assert.equal(e.broker.buy.__dr, true, 'reload 로 새 broker 여도 다시 씌움');
});

test('⚙ 설정 네 곳 · 💾 LEVER_KEYS (텔레그램 키는 빼고) · sw · README · engine.js·broker.js 안 건드림', () => {
  assert.equal(S.DEFAULT_SETTINGS.tgMiss, 'on'); assert.equal(R.tgMissOf({}), 'on'); assert.equal(R.tgMissOf({ tgMiss: 'off' }), 'off'); assert.equal(R.tgMissOf({ tgMiss: 'x' }), 'on');
  const [g, label, hint] = U.FIELDS.tgMiss; assert.equal(g, 'tg'); assert.ok(label.length <= 24 && hint.length <= 40);
  assert.match(read('app/index.html'), /<select name="tgMiss"><option value="on">/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.tgMiss\.value = c\.tgMiss === 'off' \? 'off' : 'on'/);
  assert.match(main, /c\.tgMiss = f\.elements\.tgMiss\.value === 'off' \? 'off' : 'on'/);
  assert.match(main, /tmInstall\(engine\);[^\n]*\ntry \{ drInstall\(engine\); \}/, 'tm 고리 다음 (바깥 한 겹)');
  assert.match(main, /sgBoard\(\) \+ drBoard\(\)/);
  assert.ok(B.LEVER_KEYS.includes('deskRes'));
  for (const k of N.TG_SECRET) assert.ok(!B.LEVER_KEYS.includes(k));
  assert.ok(read('app/sw.js').includes("'js/deskres.js'"));
  assert.ok(read('app/README.md').split('\n## ').some(x => x.startsWith('v228.58 🎯 유진 결과 한 줄 (✅ 체결 · ✗ 못 삼 이유 · 못 산 것도 텔레그램)')));
  assert.ok(!read('app/js/engine.js').includes('deskres'), 'engine.js 그대로');
  assert.ok(!read('app/js/broker.js').includes('deskres') && !read('app/js/desk.js').includes('deskres'));
});
