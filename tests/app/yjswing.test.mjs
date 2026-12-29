// 📒 v228.190 유진 주식 확정 규칙 (국장 · KODEX 200 20일선 위 · 10거래일 보유 · 69종목 · 모의만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = await import('../../app/js/yjswing.js'), R = await import('../../app/js/yjsrisk.js'), P = await import('../../app/js/yjspaper.js'), Y = await import('../../app/js/yjsdata.js'), C = await import('../../app/js/yjsscan.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 864e5, kst = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// 평일만 장이 서는 달력
const days = []; for (let t = Date.UTC(2026, 6, 1); days.length < 140; t += DAY) { const w = new Date(t).getUTCDay(); if (w && w < 6) days.push(new Date(t).toISOString().slice(0, 10)); }
const D0 = 90; // 신호 뒤 사는 날
const bar = (d, c, v = 1000) => [d, c, c * 1.01, c * 0.99, c, v];

test('📒 시장 필터: 앞 거래일 종가 > 20일 평균 · 같거나 아래면 쉼 · 앞 거래일 봉이 없으면 모름 · 오늘 봉은 안 봄', () => {
  const b = days.slice(0, 40).map((d, i) => bar(d, 100 + i)), prev = days[38];
  const m = W.yjwMarket(b, prev); assert.equal(m.up, true); assert.equal(m.c, 138); assert.equal(m.ma, 128.5); assert.equal(m.d, prev);
  assert.deepEqual(W.yjwMarket([...b.slice(0, 39), bar(days[39], 1)], prev), m, '오늘 값이 어떻든 같음');
  assert.equal(W.yjwMarket(days.slice(0, 40).map(d => bar(d, 100)), prev).up, false, '같으면 안 삼'); assert.equal(W.yjwMarket(b.slice(0, 38), prev), null); assert.equal(W.yjwMarket(b, ''), null); assert.equal(W.yjwMarket(null, prev), null);
});
test('📒 종목: 거래대금 상위 30 → 20일 가장 강한 것 · 61일 미만·주식팀 종목 뺌 (순위 자리는 차지) · 오늘 봉은 안 봄', () => {
  assert.equal(W.YJW_POOL.length, 69); assert.equal(new Set(W.YJW_POOL).size, 69); const prev = days[89], D = {};
  W.YJW_POOL.forEach((s, i) => { D[s] = { bars: days.slice(0, 90).map((d, k) => bar(d, 100 + (k > 69 ? i : 0), 1e6 - i * 1e3)) }; });
  const top30 = W.YJW_POOL.slice().map((s, i) => [s, (1e6 - i * 1e3) * (100 + i)]).sort((a, b) => b[1] - a[1]).slice(0, 30).map(x => x[0]);
  const a = W.yjwRank(D, prev); assert.equal(a.length, 30); assert.deepEqual(a.map(x => x.sym).sort(), top30.slice().sort()); assert.ok(a[0].r >= a[1].r);
  const best = a[0].sym; assert.equal(W.yjwRank(D, prev, [best]).length, 29, '빠진 자리를 31등이 못 채움'); D[best].bars = D[best].bars.slice(40); assert.notEqual(W.yjwRank(D, prev)[0].sym, best);
  const x = W.yjwRank(D, prev); for (const s of W.YJW_POOL) D[s].bars.push(bar(days[90], 9e6, 9e9)); assert.deepEqual(W.yjwRank(D, prev), x);
});
const costs = { fee: 0.00015, tax: 0.002, slip: 0.0005 };
test('🛡 보유용 리스크 검사: 위험 0.25% 안 · 막을 것 전부 막음 · 한도 숫자 그대로', () => {
  const T = kst(days[D0], '09:01'), day = R.yjrDay(T), base = () => ({ sym: '005930', stopPct: 0.12, bk: { ...R.yjrBook(0), day, sod: 1e6 }, eq: 1e6, day, t: T, q: { bid: 49950, ask: 50000, askQty: 100, rx: T }, phase: 'regular', elig: true, lag: 1, excl: Y.YJS_EXCL, costs });
  const c = R.yjrCheckHold(base()); assert.equal(c.ok, true, c.why); assert.ok(c.risk <= 2500 && c.risk > 2490); assert.ok(c.qty * 50000 < 21000);
  const no = (f, why) => { const b = base(); f(b); assert.deepEqual([R.yjrCheckHold(b).ok, R.yjrCheckHold(b).why], [false, why]); };
  no(b => { b.kill = true; }, 'kill'); no(b => { b.storeOk = false; }, 'store'); no(b => { b.pos = {}; }, 'pos'); no(b => { b.sym = '069500'; }, 'excluded'); no(b => { b.elig = undefined; }, 'elig'); no(b => { b.phase = 'pre'; }, 'session');
  no(b => { b.t += 16e3; }, 'stale'); no(b => { b.lag = NaN; }, 'lag'); no(b => { b.q.bid = 49000; }, 'spread'); no(b => { b.stopPct = 0.5; }, 'stop'); no(b => { b.eq = 989999; }, 'day_loss'); no(b => { b.q.askQty = 1; }, 'book'); no(b => { b.bk.krw = 100; }, 'cash');
  assert.deepEqual([R.YJR.riskPct, R.YJR.dayPct, R.YJR.maxPos, R.YJR.capKRW], [0.0025, 0.01, 1, 1e6]);
});

// ── 진짜 데이터 엔진 + 스캐너 + 예전 당일 모의 + 10일 모의 를 같이 돌림 (가짜 토스)
function rig(o = {}) {
  const A = '005930', kv = o.kv || new Map(), S = { t: 0, calls: [], fail: () => null, px: 50000, warn: {}, up: true, notes: [], cfg: {}, kv, off: false, split: 1 }, idx = d => days.indexOf(d);
  const daily = (s, d) => { const i = idx(d); return days.slice(Math.max(0, i - 99), i + 1).map((x, k, a) => { const n = idx(x); let c = s === '069500' ? 100 + (S.up ? n : -n) * 0.2 : 40000 + (s === A ? n * 100 : s === '000660' ? n * 50 : 0); if (s === A && n < idx(d)) c *= S.split; return k === a.length - 1 ? bar(x, 7) : bar(x, c, 1e6 - W.YJW_POOL.indexOf(s)); }); };
  const run = async (op, a) => {
    S.calls.push([op, a, S.t]); const rx = S.t, f = S.fail(op, a); if (f) return f; const d = Y.yjsDate(a?.mc || 'KR', rx), i = idx(d);
    switch (op) {
      case 'yjCalendar': return { ok: true, today: { date: a.date, reg: a.mc === 'KR' && idx(a.date) >= 0 ? { s: kst(a.date, '09:00'), e: kst(a.date, '15:30') } : null }, prev: { date: days[idx(a.date) - 1] || '' }, rx };
      case 'yjMaster': return { ok: true, list: a.market === 'KOSPI' ? [A, '000660'].map(s => ({ s })) : [], rx };
      case 'yjRankings': return { ok: true, rankedAt: rx, list: a.mc === 'KR' ? [{ sym: '000660' }] : [], rx };
      case 'yjStocks': return { ok: true, list: a.syms.map(sym => ({ sym, name: sym === A ? '삼성전자' : 'N' + sym, mkt: 'KOSPI', type: 'STOCK', common: true, status: 'ACTIVE', cur: 'KRW', lev: null, kr: { liq: false, krxSusp: false, nxtSusp: false } })), rx };
      case 'yjWarnings': return { ok: true, list: S.warn[a.sym] ? [{ type: S.warn[a.sym] }] : [], rx };
      case 'yjPrices': return { ok: true, list: a.syms.map(sym => ({ sym, ts: rx, px: S.px, cur: 'KRW' })), rx };
      case 'yjOrderbook': return { ok: true, ts: rx, cur: 'KRW', asks: [[S.px + 50, 500]], bids: [[S.px, 500]], rx };
      case 'yjTrades': return { ok: true, list: [], rx };
      case 'yjCandles1d': return i < 0 ? { ok: false, why: 'x' } : { ok: true, cur: 'KRW', bars: daily(a.sym, d), rx };
      default: return { ok: true, cur: 'KRW', bars: [], next: null, rx };
    }
  };
  const store = async () => { if (S.off) throw new Error('없음'); return { get: async k => (kv.has(k) ? structuredClone(kv.get(k)) : null), getMany: async ks => ks.map(k => kv.get(k) ?? null), putMany: async (p, del = []) => { if (S.off) throw new Error('disk'); for (const [k, v] of Object.entries(p)) kv.set(k, structuredClone(v)); for (const k of del) kv.delete(k); return true; } }; };
  S.boot = () => { S.sw = W.makeYjsSwing({ cfg: () => S.cfg, note: s => S.notes.push(s) }); S.E = Y.makeYjsData({ tossRun: run, cfg: () => S.cfg, now: () => S.t, setI: () => 0, kvOpen: store, scan: C.makeYjsScan(), paper: P.makeYjsPaper({ dayOn: () => false, cfg: () => S.cfg }), swing: S.sw }); };
  S.go = async (i, a, b, dt = 5000) => { for (S.t = kst(days[i], a); S.t <= kst(days[i], b); S.t += dt) await S.E.step(); };
  S.buy = async () => { await S.go(D0, '08:00', '08:04'); await S.go(D0, '09:00', '09:01'); };
  S.log = () => [...kv.entries()].filter(([k]) => k.startsWith('paper:sw:j:')).flatMap(([, v]) => v);
  S.boot(); return S;
}
test('📒 한 바퀴: 장 전 일봉 → 09:00 뒤 첫 호가에 매수 → 10거래일째 15:15 매도 · MFE/MAE·20일선 기록 · 돈이 딱 맞음', async () => {
  const S = rig(); await S.go(D0, '07:50', '07:58'); assert.equal(S.calls.filter(c => c[0] === 'yjCandles1d').length, 0, '장 시작 1시간 전까지 안 부름');
  await S.go(D0, '08:00', '08:04'); let s = S.sw._st(); assert.equal(s.look.pick.sym, '005930'); assert.equal(s.look.mkt.up, true); assert.equal(s.look.mkt.d, days[D0 - 1]); assert.equal(s.pos, null, '장 전엔 안 삼'); assert.equal(s.ord, null);
  assert.equal(S.calls.filter(c => c[0] === 'yjCandles1d').length, 69, '한 종목에 한 번'); assert.match(W.yjwCardHtml(W.yjwViewIn(S.sw.view(S.t))), /✅ 위.*오늘 고른 종목 005930/);
  await S.go(D0, '09:00', '09:01'); const p = S.sw._st().pos; assert.ok(p, JSON.stringify(S.sw.view(S.t))); assert.ok(p.at <= kst(days[D0], '09:00') + 30e3); assert.ok(Math.abs(p.stop / p.entry - 0.88) < 1e-9); assert.ok(Math.abs(S.sw._st().bk.krw + p.paid - 5e5) < 1e-6); assert.equal(p.mkt.up, true);
  S.px = 55000; await S.go(D0, '10:00', '10:01'); S.px = 47000; await S.go(D0 + 1, '09:00', '09:02'); S.px = 52000;
  for (let i = 2; i < 9; i++) await S.go(D0 + i, '09:06', '09:08');
  await S.go(D0 + 8, '15:14', '15:29'); assert.ok(S.sw._st().pos, '9일째는 안 팖'); assert.equal(S.sw.view(S.t).pos.day, 9);
  await S.go(D0 + 9, '09:06', '09:08'); await S.go(D0 + 9, '15:13', '15:14'); assert.ok(S.sw._st().pos); await S.go(D0 + 9, '15:15', '15:16'); s = S.sw._st(); assert.equal(s.pos, null); const t = s.trades[0];
  assert.equal(t.why, 'time'); assert.equal(t.days, 10); assert.equal(t.d0, days[D0]); assert.equal(t.d1, days[D0 + 9]); assert.ok(Math.abs(s.bk.krw - 5e5 - t.net) < 1e-6); assert.ok(t.mfe >= 9 && t.mfe < 10.5, String(t.mfe)); assert.ok(t.mae < -5, String(t.mae)); assert.equal(t.mkt.up, true); assert.equal(t.mktX.up, true);
  const J = S.log(); assert.equal(J.filter(x => x.k === 'entry')[0].mkt.up, true); assert.equal(J.filter(x => x.k === 'market').length, 10, '날마다 20일선 기록'); const H = J.filter(x => x.k === 'hold'); assert.equal(H.length, 9); assert.ok(H.every(x => fin(x.mfe) && fin(x.mae) && x.mkt.up === true)); const X = J.find(x => x.k === 'exit'); assert.equal(X.mfe, t.mfe); assert.equal(X.mae, t.mae);
  assert.match(W.yjwCardHtml(W.yjwViewIn(S.sw.view(S.t))), /MFE .*MAE .*20일선 위/); assert.equal(S.notes.length, 2);
  await S.go(D0 + 9, '15:17', '15:25'); assert.equal(S.sw._st().pos, null, '판 날엔 다시 안 삼'); await S.go(D0 + 10, '08:00', '08:04'); await S.go(D0 + 10, '09:00', '09:01'); assert.ok(S.sw._st().pos, '다음 날 새로 고름');
});
const fin = Number.isFinite;
test('📒 하락장: 20일선 아래면 69종목을 조회도 안 하고 안 삼 · 기록은 남김', async () => {
  const S = rig(); S.up = false; await S.buy(); const s = S.sw._st(); assert.equal(s.pos, null); assert.equal(s.look.why, 'market'); assert.equal(S.log().find(x => x.k === 'market').up, false); assert.equal(S.log().some(x => x.k === 'order'), false); assert.match(W.yjwCardHtml(W.yjwViewIn(S.sw.view(S.t))), /⛔ 아래/);
});
test('📒 손절 12% · 빈틈 하락이면 그 값에 · 판 날엔 다시 안 삼 · 다시 켜도 보유·날 수 이어짐', async () => {
  const S = rig(); await S.buy(); const p = S.sw._st().pos; await S.go(D0 + 1, '09:06', '09:07'); S.boot(); S.px = 40000; await S.go(D0 + 2, '09:06', '09:07'); const s = S.sw._st(); assert.equal(s.pos, null); assert.equal(s.trades.length, 1); assert.equal(s.trades[0].why, 'stop'); assert.equal(s.trades[0].days, 3); assert.ok(s.trades[0].exit < 40000 && 40000 < p.stop); assert.ok(s.trades[0].net < 0);
});
test('📒 서버가 며칠 꺼졌다 켜져도 거래일 수를 일봉으로 셈 · 10일을 넘겼으면 바로 정리', async () => {
  const S = rig(); await S.buy(); await S.go(D0 + 6, '09:06', '09:07'); assert.equal(S.log().filter(x => x.k === 'hold').at(-1).day, 7); await S.go(D0 + 12, '09:06', '09:08'); assert.equal(S.sw._st().trades[0]?.why, 'late'); assert.equal(S.sw._st().trades[0].days, 13);
});
test('📒 액면분할: 산 값·손절·수량을 같은 비율로 (가짜 손절 없음)', async () => {
  const S = rig(); await S.buy(); const p = S.sw._st().pos; S.split = 0.2; S.px = 10000; await S.go(D0 + 1, '08:00', '08:02'); await S.go(D0 + 1, '09:00', '09:03'); const q = S.sw._st().pos; assert.ok(q, '안 팔림'); assert.ok(Math.abs(q.entry - p.entry * 0.2) < 1e-6); assert.ok(Math.abs(q.qty - p.qty * 5) < 1e-6); assert.ok(S.log().some(x => x.k === 'adjust'));
});
test('📒 안 삼: 09:10 지남 · ⚙ 정지 · 일봉 모자람 · 저장 안 됨 · KODEX 200 앞날 봉 없음 · 서버가 옛 판', async () => {
  let S = rig(); await S.go(D0, '09:11', '09:16'); assert.equal(S.sw._st().pos, null); assert.equal(S.sw._st().look.why, 'late');
  S = rig(); S.cfg.yjPaper = 'stop'; await S.buy(); assert.equal(S.sw._st().pos, null); assert.equal(S.sw.view(S.t).gate, 'kill');
  S = rig(); S.fail = (op, a) => (op === 'yjCandles1d' && W.YJW_POOL.indexOf(a.sym) >= 55 ? { ok: false, why: 'x' } : null); await S.go(D0, '08:00', '08:10'); await S.go(D0, '09:00', '09:12'); assert.equal(S.sw._st().pos, null); assert.ok(S.calls.filter(c => c[0] === 'yjCandles1d').length < 69 * 3, '실패를 끝없이 안 물음');
  S = rig(); S.off = true; await S.buy(); assert.equal(S.sw._st(), null); assert.equal(S.kv.size, 0);
  S = rig(); await S.go(D0, '08:00', '08:04'); S.off = true; await S.go(D0, '09:00', '09:05'); assert.equal(S.sw._st().pos, null);
  S = rig(); S.fail = op => (op === 'yjCandles1d' ? { ok: false, why: '없는 일' } : null); await S.buy(); assert.equal(S.sw._st().look, null); assert.match(S.E.view().mk.KR.err, /yjCandles1d: 없는 일/);
});
test('📒 유의종목이면 다음 순위 · 까닭 기록 · 주식팀 ETF 는 절대 안 삼', async () => {
  const S = rig(); S.warn['005930'] = 'OVERHEATED'; await S.buy(); assert.equal(S.sw._st().pos.sym, '000660'); assert.deepEqual(S.log().find(x => x.k === 'pick').skip, [{ sym: '005930', why: 'warn_overheated' }]);
  for (const s of ['069500', '229200']) assert.ok(Y.YJS_EXCL.includes(s) && W.YJW_POOL.includes(s));
});
test('📒 예전 당일 모의: 새로 안 삼 · 남은 보유가 있으면 10일 모의가 기다림 (전체 1종목) · 장부는 그대로', async () => {
  const old = { v: 1, bk: { ...R.yjrBook(0), day: 'x', sod: 1e6 }, pos: null, ord: { id: 'a', st: 'CREATED', at: kst(days[D0], '09:00'), p: { mc: 'US', sym: 'AAPL', setup: 'A' } }, trades: [{ net: 5, t0: 0, t1: 1, setup: 'A', mc: 'KR' }], seq: 1, cool: {}, kill: false };
  const S = rig({ kv: new Map([['paper:state', old]]) }); await S.buy(); const v = Y.yjsViewIn(S.E.view(S.t)); assert.equal(v.paper.dayOff, true); assert.ok(S.sw._st().pos, '옛 주문이 취소된 뒤 삼'); assert.ok(S.sw._st().pos.at > old.ord.at + 30e3); assert.equal(S.kv.get('paper:state').trades.length, 1); const h = Y.yjsCardHtml(v); assert.match(h, /10일 보유 모의.*예전 당일 모의 \(끝남\)/); assert.ok(!/undefined|NaN/.test(h));
});
test('📒 이상한 장부는 안 지우고 멈춤 · 폰 거르개·카드가 이상한 값에도 안 깨짐', async () => {
  const kv = new Map([['paper:sw:state', { v: 1, bk: { krw: 'x' } }]]), S = rig({ kv }); await S.buy(); assert.equal(S.sw._st(), null); assert.deepEqual(kv.get('paper:sw:state'), { v: 1, bk: { krw: 'x' } }); assert.match(S.sw.view().err, /이상/);
  for (const x of [null, 3, {}, { ready: true }, { ready: true, look: { why: 'zz', mkt: {} }, pos: { sym: '005930' }, last: [{ sym: '<b>' }, { sym: '005930', why: 'q' }], st: { n: 3 } }]) { const y = W.yjwViewIn(x), h = y ? W.yjwCardHtml(y) : ''; assert.ok(!/NaN|undefined|<b>/.test(h), h); }
});
test('📒 실전 잠금: 주문·취소·토스 부르기 코드 없음 · 진짜 엔진도 조회만 · main 은 당일 매수를 끔', async () => {
  const s = read('app/js/yjswing.js'); for (const re of [/\bfetch\b/, /tossRun|__ptToss/, /krOrder|cancelOwn|tossPlan/, /mode:\s*'live'/i, /setTimeout|setInterval/, /Math\.random/]) assert.equal(re.test(s), false, String(re));
  const S = rig(); await S.buy(); S.px = 40000; await S.go(D0 + 1, '09:06', '09:08'); assert.equal(S.sw._st().trades.length, 1); assert.deepEqual([...new Set(S.calls.map(c => c[0]))].filter(o => !Object.hasOwn(Y.YJS_GROUP, o)), []); assert.ok(!S.calls.some(c => /order(?!book)|cancel|plan/i.test(c[0])));
  assert.match(read('app/js/main.js'), /makeYjsPaper\(\{ dayOn: \(\) => false,/); assert.ok(read('app/sw.js').includes("'js/yjswing.js'"));
});
