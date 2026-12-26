// 🔗🧑‍⚖ v228.69 비트코인 따라잡기 · 누가 팔았나 (대표님: "1,2,4,5,7")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const BLm = await import('../../app/js/btclead.js');
const EWm = await import('../../app/js/exitwho.js');
const B = await import('../../app/js/backup.js');
const { BL, blLearn, blBeta, blBtcMove, blPick, blGrade, blProof, blRevert, blStage, blSizeK, blRun, blIn, blLine } = BLm;
const { ewSee, ewDecide, ewText, ewInstall, ewMiss, ewSum, ewIn, ewCardHtml, ewLoad, DEV } = EWm;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T00:00:00Z');

// 합성 1분봉: BTC 무작위 · 알트는 BTC 를 2분 늦게 0.8배 따라옴
function synth(n, seed = 7) {
  let x = seed; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647) - 0.5;
  const btc = [], alt = []; let b = 1e8, a = 1000; const rs = [];
  for (let i = 0; i < n; i++) {
    const r = rnd() * 0.4; rs.push(r); b *= 1 + r / 100;
    const ra = (i >= 2 ? 0.8 * rs[i - 2] : 0) + rnd() * 0.05; a *= 1 + ra / 100;
    const ms = T0 + i * 60e3;
    btc.push({ ms, close: b, high: b, low: b, open: b }); alt.push({ ms, close: a, high: a * 1.001, low: a * 0.999, open: a });
  }
  return { btc, alt };
}

test('🔗 배우기: 늦은 베타 > 0 · 5분 뒤 값이 없는 분은 안 셈 (미래 보기 없음)', () => {
  const { btc, alt } = synth(400);
  const s = blLearn(null, btc.slice(0, 300), alt.slice(0, 300)), b = blBeta(s);
  assert.ok(b.beta > 0.3 && b.corr > 0.3, JSON.stringify(b));
  assert.ok(s.hi + BL.lagN * 60e3 <= btc[299].ms, '마지막 5분은 안 셈');
  // BTC 끝 뒤 알트 봉이 더 있어도 (미래) 같은 값
  const s2 = blLearn(null, btc.slice(0, 300), alt.slice(0, 400));
  assert.equal(s2.sxy, s.sxy); assert.equal(s2.n, s.n);
  // 이어서 (앞으로) 배우면 이미 센 분은 다시 안 셈 · 거꾸로 채우기도
  const s3 = blLearn(blLearn(null, btc.slice(100, 300), alt.slice(100, 300)), btc.slice(0, 106), alt.slice(0, 106));
  assert.ok(s3.lo < btc[100].ms && s3.n <= s.n + 1, `${s3.n} vs ${s.n}`);
  const s4 = blLearn(s, btc.slice(0, 300), alt.slice(0, 300)); assert.equal(s4.n, s.n, '같은 봉 두 번 안 셈');
});

const st = (beta, corr = 0.3, n = 3000) => ({ sw: 1000, sx: 0, sy: 0, sxx: 1000 * 0.04, sxy: 1000 * 0.04 * beta, syy: 1000 * (0.04 * beta * beta) / (corr * corr), n, atr1: 0.15 });
test('🔗 신호: BTC 1분 +0.4%↑ → 베타 > 0 · 아직 안 따라온 코인만 · 비용 넘는 기대만', () => {
  const now = T0 + 3600e3;
  const polls = [
    { at: now - 190e3, px: { 'KRW-BTC': 100, 'KRW-A': 10, 'KRW-B': 10, 'KRW-C': 10, 'KRW-D': 10 } },
    { at: now - 65e3, px: { 'KRW-BTC': 100, 'KRW-A': 10, 'KRW-B': 10, 'KRW-C': 10, 'KRW-D': 10 } },
    { at: now - 5e3, px: { 'KRW-BTC': 101, 'KRW-A': 10.01, 'KRW-B': 10.12, 'KRW-C': 10, 'KRW-D': 10 } },
  ];
  const mv = blBtcMove(polls, now);
  assert.ok(mv.hit && mv.r1 === 1 && mv.r3 === 1);
  const pk = blPick({ 'KRW-A': st(0.8), 'KRW-B': st(0.8), 'KRW-C': st(-0.5), 'KRW-D': st(0.8, 0.3, 50) }, mv);
  assert.deepEqual(pk.map(x => x.m), ['KRW-A'], '이미 따라온 B · 음의 베타 C · 표본 적은 D 는 뺌');
  assert.ok(pk[0].exp >= 2 * BL.feePct * 2, '기대 ≥ 왕복 비용 × 2');
  assert.equal(blBtcMove([{ at: now - 65e3, px: { 'KRW-BTC': 100 } }, { at: now - 5e3, px: { 'KRW-BTC': 100.2 } }], now).hit, false, '+0.2% 는 아님');
  assert.equal(blBtcMove(polls, now + 5 * 60e3), null, '오래된 시세는 안 봄');
});

test('🔗 채점: 산 뒤 봉만 · 손절 먼저 · 비용 0.18% 뺌', () => {
  const at = T0 + 30e3, row = { at, px: 100, stopPct: 1, targetPct: 2 }, bar = (i, o) => ({ ms: T0 + i * 60e3, open: 100, high: 100.2, low: 99.8, close: 100, ...o });
  const xs = [bar(0, { high: 103 }), ...Array.from({ length: 20 }, (_, i) => bar(i + 1)), bar(21, { low: 98.5, high: 102.5 })];
  assert.equal(blGrade(xs, row), -1.18, '산 전 봉(+3%)은 안 셈 · 같은 봉 손절 먼저');
  const ys = [...Array.from({ length: 12 }, (_, i) => bar(i + 1)), bar(13, { high: 102.1 })];
  assert.equal(blGrade(ys, row), 1.82);
  const zs = Array.from({ length: 70 }, (_, i) => bar(i + 1, { close: 100.5, open: 100.5 }));
  assert.equal(blGrade(zs, row), 0.32, '60분이면 그 봉 시가');
  assert.equal(blGrade(xs.slice(0, 5), row), null, '봉 모자람');
});

test('🔗 증명: 30줄↑ · 평균 > 0 · 신호 묶음별 t > 2 (같은 신호 여러 줄은 한 묶음)', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ at: i, ev: i * 3700e3, net: 0.3 + (i % 3) * 0.05 }));
  assert.equal(blProof(many).ok, true);
  const two = Array.from({ length: 30 }, (_, i) => ({ at: i, ev: i < 15 ? 1 : 1 + 3700e3, net: i < 15 ? 1 : -0.2 }));
  const p2 = blProof(two); assert.equal(p2.ok, false); assert.equal(p2.ev, 2); assert.match(p2.why, /^t /);
  assert.equal(blProof(many.slice(0, 29)).ok, false);
  assert.equal(blProof(many.map(r => ({ ...r, net: -r.net }))).ok, false);
});

test('🔗 되돌리기: 실전 최근 20번(5번↑) 합 < 0 → 3일 그림자 · 첫 20번 ×0.5', () => {
  const now = T0 + 86400e3, tr = (pct, i) => ({ via: 'btclead', mode: 'live', pct, at: new Date(T0 + i * 60e3).toISOString() });
  assert.equal(blRevert({}, [tr(-1, 1), tr(-1, 2), tr(0.5, 3), tr(0.2, 4)], now), null, '4번은 아직');
  const rv = blRevert({}, [tr(-1, 1), tr(-1, 2), tr(0.5, 3), tr(0.2, 4), tr(0.1, 5), { via: 'btclead', mode: 'dry', pct: 9, at: new Date(T0).toISOString() }], now);
  assert.ok(rv && rv.off === now + 3 * 86400e3 && rv.sum === -1.2);
  const g = { rows: Array.from({ length: 30 }, (_, i) => ({ at: i, ev: i * 3700e3, net: 0.3 + (i % 3) * 0.05 })), off: rv.off };
  assert.equal(blStage({ btcLead: 'auto' }, g, now), 'rest');
  assert.equal(blStage({ btcLead: 'auto' }, { ...g, off: 0 }, now), 'live');
  assert.equal(blStage({}, { ...g, off: 0 }, now), 'live', '기본 auto');
  assert.equal(blStage({ btcLead: 'shadow' }, { ...g, off: 0 }, now), 'shadow');
  assert.equal(blStage({ btcLead: 'auto' }, { rows: [] }, now), 'shadow', '증명 전 = 그림자');
  assert.equal(blStage({ btcLead: 'off' }, g, now), 'off');
  assert.equal(blRevert({ ra: now - 1 }, [tr(-1, 1), tr(-1, 2), tr(-1, 3), tr(-1, 4), tr(-1, 5)], now), null, '지난 되돌림 뒤 새 증거만');
  assert.equal(blSizeK([tr(1, 1)]), 0.5); assert.equal(blSizeK(Array.from({ length: 20 }, (_, i) => tr(1, i))), 1);
});

function fakeEng(cfg, g) {
  const now = T0 + 7200e3, calls = [];
  const eng = {
    cfg: { mode: 'live', capitalKRW: 1e6, ...cfg }, autoOn: true, st: { positions: [], day: {}, watch: { coins: [] } }, names: {}, __blG: g, __blUpd: now, log: () => {}, ui: { say: () => {} },
    polls: [{ at: now - 65e3, px: { 'KRW-BTC': 100, 'KRW-A': 10 } }, { at: now - 5e3, px: { 'KRW-BTC': 100.6, 'KRW-A': 10 } }],
    equity: () => 1e6, openAll() { return this.st.positions; },
    api: { candles: async () => [], orderbook: async () => [{ orderbook_units: [{ ask_price: 10, bid_price: 9.99, ask_size: 1e6, bid_size: 1e6 }] }] },
    codeBuy: async (o, t, onBuy) => { calls.push(o); onBuy?.(); return { pos: { id: 'p1' } }; },
  };
  return { eng, now, calls };
}
test('🔗 실전: 증명 + auto → 코드 매수 길 (via btclead · ×0.5) · 그림자면 안 삼', async () => {
  const proven = () => ({ stats: { 'KRW-A': st(0.8) }, rows: Array.from({ length: 30 }, (_, i) => ({ at: T0 + i, ev: T0 - (30 - i) * 3700e3, net: 0.3 + (i % 3) * 0.05 })) });
  const a = fakeEng({ btcLead: 'auto' }, proven()); await blRun(a.eng, a.now);
  assert.equal(a.calls.length, 1); assert.equal(a.calls[0].via, 'btclead'); assert.equal(a.calls[0].sizeK, 0.5); assert.equal(a.calls[0].m, 'KRW-A');
  assert.equal(a.eng.__blG.rows.at(-1).live, 1); assert.equal(a.eng.st.day.btcl, 1);
  const b = fakeEng({ btcLead: 'shadow' }, proven()); await blRun(b.eng, b.now);
  assert.equal(b.calls.length, 0); assert.equal(b.eng.__blG.rows.length, 31, '그림자 줄은 적음');
  const c = fakeEng({ btcLead: 'auto' }, { stats: { 'KRW-A': st(0.8) }, rows: [] }); await blRun(c.eng, c.now);
  assert.equal(c.calls.length, 0, '증명 전');
  const d = fakeEng({ btcLead: 'auto' }, proven()); d.eng.st.kill = true; d.eng.codeBuy = async () => { throw new Error('부르면 안 됨'); };
  // 새 매수 멈춤은 codeBuy 안 codeNo 가 막음 (여기선 codeBuy 를 부르되 그 안에서 막힘) → 코드 매수 길 하나로만 삼
  assert.ok(read('app/js/btclead.js').includes('eng.codeBuy({') && !/broker\.|\.buy\(|placeOrder/.test(read('app/js/btclead.js')), '주문은 codeBuy 로만');
  const ln = blLine(blIn(BLm.blSum({ btcLead: 'auto' }, a.eng.__blG, [], a.now)));
  assert.match(ln, /^🔗 비트코인 따라잡기/); assert.match(ln, /실전 ×0.5/);
});

test('🧑‍⚖ 손절선 올린 장치: 표시 바뀐 것으로 · 감싼 함수 이름 먼저', () => {
  const pos = { id: 'p', market: 'KRW-X', entry: 100, initStop: 98, stop: 98, target: 104 };
  assert.equal(ewSee(pos), null);
  pos.pl = { k: 'c', n: 1, s: 100.2 }; pos.stop = 100.2; assert.equal(ewSee(pos), 'plc');
  pos.dlk = { ap: 101 }; pos.stop = 101; assert.equal(ewSee(pos), 'dlk');
  pos.stop = 101.5; assert.equal(ewSee(pos, 'jh'), 'jh');
  pos.checked = true; pos.peak = 103; pos.stop = 102; assert.equal(ewSee(pos), 'trail');
  pos.stop = 102; assert.equal(ewSee(pos), null, '안 올랐으면 그대로');
  const p2 = { entry: 100, initStop: 98, stop: 98 }; ewSee(p2); p2.locked = true; p2.stop = 103; assert.equal(ewSee(p2), 'lock');
  const p3 = { entry: 100, initStop: 98, stop: 98 }; ewSee(p3); p3.beDone = true; p3.stop = 100.2; assert.equal(ewSee(p3), 'be');
  const p4 = { entry: 100, initStop: 98, stop: 98 }; ewSee(p4); p4.wl = { pulled: 5 }; p4.stop = 99; assert.equal(ewSee(p4), 'wall');
});

test('🧑‍⚖ 매도를 정한 장치 (이유 → 장치) · 한 줄 글', () => {
  const raised = { entry: 100, initStop: 98, stop: 100.2, xws: { by: 'plc' } };
  assert.deepEqual(ewDecide({ why: 'trailstop' }, raised), { d: 'plc', r: 'plc' });
  assert.equal(ewText(ewDecide({ why: 'stop' }, { ...raised, xws: { by: 'jh' } })), '🧑‍⚖ 매도: 📡 지훈 감시 (손절선 올린 장치: 📡 지훈 감시)');
  assert.deepEqual(ewDecide({ why: 'target' }, { ...raised, xws: { by: 'jh' } }), { d: 'target', r: 'jh' });
  assert.deepEqual(ewDecide({ why: 'stop' }, { initStop: 98, stop: 98 }), { d: 'stop0' });
  assert.deepEqual(ewDecide({ why: 'stop', via: 'desk' }, { initStop: 98, stop: 98, via: 'desk' }), { d: 'dstop' });
  assert.equal(ewDecide({ why: 'meethalf', restWhy: 'stop' }, null).d, 'meet');
  assert.equal(ewDecide({ why: 'manual' }).d, 'hand'); assert.equal(ewDecide({ why: 'gone' }).d, 'gone'); assert.equal(ewDecide({ why: 'scalpmax' }).d, 'scalp'); assert.equal(ewDecide({ why: 'warning' }).d, 'warn'); assert.equal(ewDecide({ why: 'time' }).d, 'time');
  assert.equal(ewDecide({ why: 'stop', mode: 'hand' }, null).d, 'hand');
  assert.equal(ewText({ d: 'plc', r: 'jh' }), '🧑‍⚖ 매도: 🔒 막판 본전 (손절선 올린 장치: 📡 지훈 감시)');
  for (const k of ['pla', 'plb', 'plc', 'dlk', 'jh', 'jhtm', 'wall', 'be', 'trail', 'target', 'time', 'meet', 'hand', 'kill', 'warn']) assert.ok(DEV[k], k);
});

test('🧑‍⚖ 엔진 고리: 판 거래에 xw · 올린 손절선에 팔면 놓친 이익 채점 줄 · 매매는 그대로', async () => {
  mem.clear();
  const pos = { id: 'p9', market: 'KRW-X', name: 'X', entry: 100, initStop: 98, stop: 98, target: 104, qty: 10, mode: 'live' };
  const eng = { st: { positions: [pos] }, cfg: { mode: 'live' }, got: [], sold: [],
    async tick() {}, async fastCheck() { return ''; }, exitAct() {}, jhRaise(p, ns) { p.stop = ns; return true; },
    async close(p, why) { this.sold.push(why); this.st.positions = this.st.positions.filter(x => x !== p); this.addCum({ pid: p.id, market: p.market, name: p.name, entry: p.entry, exit: 101, pnl: 10, pct: 1, why, mode: 'live', at: new Date(T0).toISOString() }); },
    addCum(t) { this.got.push(t); } };
  assert.equal(ewInstall(eng), true); assert.equal(ewInstall(eng), false, '한 번만');
  await eng.tick();
  eng.jhRaise(pos, 101);
  await eng.close(pos, 'stop');
  assert.deepEqual(eng.sold, ['stop'], '파는 건 그대로');
  assert.deepEqual(eng.got[0].xw, { d: 'jh', r: 'jh' });
  const q = ewLoad().q; assert.equal(q.length, 1); assert.equal(q[0].tg, 104); assert.equal(q[0].x, 101); assert.equal(q[0].q, 10);
  const src = read('app/js/exitwho.js');
  for (const w of ['codeBuy', 'broker', 'toggleKill', 'placeOrder', '.sell(', '.buy(']) assert.equal(src.includes(w), false, w);
});

test('🧑‍⚖ 놓친 이익 · 장치별 셈 (지킨 돈은 잠금 채점 · 없으면 실현 손익) · 폰 꼴', () => {
  const it = { c: T0, x: 101, tg: 104, q: 10 }, b = (i, h) => ({ t: T0 + i * 60e3, h });
  assert.equal(ewMiss(it, [b(-1, 200), ...Array.from({ length: 55 }, (_, i) => b(i, 102))]), 0, '판 전 봉은 안 셈');
  assert.equal(ewMiss(it, Array.from({ length: 55 }, (_, i) => b(i, i === 30 ? 104.5 : 102))), 30);
  assert.equal(ewMiss(it, Array.from({ length: 20 }, (_, i) => b(i, 102))), null);
  const now = T0 + 3600e3, at = i => new Date(T0 + i * 1000).toISOString();
  const trades = [
    { pid: 'a', at: at(1), name: 'A', market: 'KRW-A', entry: 100, pnl: 50, pct: 0.5, why: 'stop', mode: 'live', xw: { d: 'plc', r: 'plc' } },
    { pid: 'b', at: at(2), name: 'B', market: 'KRW-B', entry: 100, pnl: -30, pct: -0.3, why: 'stop', mode: 'live', xw: { d: 'jh', r: 'jh' } },
    { pid: 'c', at: at(3), name: 'C', market: 'KRW-C', entry: 100, pnl: 80, pct: 0.8, why: 'target', mode: 'live' },
    { pid: 'd', at: at(4), name: 'D', market: 'KRW-D', entry: 100, pnl: 5, pct: 0.5, why: 'stop', mode: 'dry' },
    { pid: 'e', at: new Date(T0 - 8 * 86400e3).toISOString(), name: 'E', market: 'KRW-E', pnl: 1, why: 'stop', mode: 'live' },
  ];
  const s = ewSum({ trades, cfg: { mode: 'live' }, now, v: { q: [], g: [{ pid: 'b', miss: 40 }] }, plRows: [{ pid: 'a', live: 1, krw: 120 }] });
  const by = Object.fromEntries(s.dev.map(o => [o.k, o]));
  assert.equal(s.n, 3, '실전 · 7일만');
  assert.deepEqual(by.plc, { k: 'plc', n: 1, sv: 120, ms: 0, cf: 1 });
  assert.deepEqual(by.jh, { k: 'jh', n: 1, sv: -30, ms: 40, cf: 0 });
  assert.equal(by.target.sv, 80, '예전 거래도 이유로');
  const ph = ewIn({ ...s, dev: [...s.dev, { k: '<script>', n: 'x', sv: 1 }], rows: [{ at: 1, nm: 'x'.repeat(50), d: 'zzz', r: 'nope', pnl: 1 }] });
  assert.equal(ph.dev.at(-1).k, 'other'); assert.equal(ph.rows[0].d, 'other'); assert.equal(ph.rows[0].r, undefined); assert.equal(ph.rows[0].nm.length, 16);
  const html = ewCardHtml(s, x => String(x).replace(/</g, '&lt;'));
  assert.match(html, /횟수/); assert.match(html, /지킨 돈/); assert.match(html, /놓친 돈/); assert.match(html, /🧑‍⚖ 매도: 📡 지훈 감시/);
});

test('🔗🧑‍⚖ 연결: 설정 네 곳 · 저장 키 · 서비스 워커 · 서버→폰 · 기록 탭 카드', () => {
  assert.equal(S.DEFAULT_SETTINGS.btcLead, 'auto');
  const ui = read('app/js/settingsui.js'), html = read('app/index.html'), mn = read('app/js/main.js'), sh = read('app/js/srvhost.js'), vw = read('app/js/viewer.js'), sw = read('app/sw.js');
  assert.match(ui, /btcLead: \['proof', '🔗 비트코인 따라잡기', /);
  assert.ok(html.includes('<select name="btcLead"><option value="auto">') && html.includes('<option value="shadow">') && html.includes('id="xwcard"'));
  assert.ok(mn.includes("f.elements.btcLead.value = ['auto', 'shadow', 'off'].includes(c.btcLead)") && mn.includes("c.btcLead = ['auto', 'shadow', 'off'].includes(f.elements.btcLead.value)"));
  assert.ok(mn.includes('ewInstall(engine') && mn.includes('blInstall(engine') && mn.includes('blBoard()') && mn.includes("$('#xwcard')"));
  assert.ok(sh.includes('bl: (() => { try { return blIn(blSumC(engine, now))') && sh.includes('xw: (() => { try { return ewIn(ewSumC(cfg, now))'));
  assert.ok(vw.includes('st.blView = M.bl ? blIn(M.bl)') && vw.includes('st.xwView = M.xw ? ewIn(M.xw)'));
  for (const f of ['btclead', 'exitwho']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  for (const k of ['btcLeadSt', 'exitWho']) { assert.ok(B.LEVER_KEYS.includes(k), k); assert.equal(B.SECRET_KEYS.includes(k), false); }
  assert.equal(BL.key, 'btcLeadSt');
  // 빗썸 자료만 (새 주소 없음)
  for (const f of ['app/js/btclead.js', 'app/js/exitwho.js']) assert.equal(/https?:\/\/|fetch\(|binance|upbit/i.test(read(f)), false, f);
});
