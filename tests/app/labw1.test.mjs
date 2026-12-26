// 🧪 v228.79 B1 연구소 1차 출근 (🧾 채원 성적 분석 · 👀 무진 관제실장 · 🔬 은호 연구소장)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/lab.js');
const CW = await import('../../app/js/labcw.js');
const MJ = await import('../../app/js/labmj.js');
const EH = await import('../../app/js/labeh.js');
const H = await import('../../app/js/srvhost.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const NM = await import('../../app/js/names.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const TOK = '123456789:AAH' + 'abcdefghijklmnopqrstuvwxyz0123', CHAT = '987654321';
const T0 = Date.parse('2026-12-21T00:05:00Z'); // 월요일 09:05 KST
const iso = ms => new Date(ms).toISOString();

// ── 🧾 채원
const tr = (i, o = {}) => ({ at: iso(T0 - 3600e3 - i * 60e3), opened: iso(T0 - 3600e3 - i * 60e3 - 20 * 60e3), market: 'KRW-AAA', name: 'AAA', entry: 100, exit: 99, pnl: -1000, pct: -1, why: 'stop', mode: 'dry', via: 'desk', stopPct0: 2, targetPct0: 3, ...o });

test('🧾 장치 열쇠: 길 · 유진 표시 · 꼬리표 · 누가 팔았나 · 올린 장치 · 이름', () => {
  const k = CW.cwDevices({ via: 'desk', dk: { loose: 1, lw: 'x', ent: 'limit' }, ai: { brd: 1 }, hot: 1, xw: { d: 'pla', r: 'pla' }, ride: 1, hu: { tg: 'B' } });
  assert.deepEqual(k.sort(), ['ai:brd', 'dk:ent', 'dk:loose', 'hot', 'hu:B', 'ride', 'via:desk', 'x:pla'].sort());
  assert.deepEqual(CW.cwDevices({ xw: { d: 'target', r: 'jh' } }).sort(), ['r:jh', 'via:meet', 'x:target']);
  assert.equal(CW.cwName('via:desk'), '🎯 전담 데스크'); assert.match(CW.cwName('x:target'), /매도 · 🎯 목표가/); assert.match(CW.cwName('r:jh'), /손절선 · 📡 지훈/);
  assert.deepEqual(CW.cwDevices(null), []);
});

test('🧾 표 7일·30일 · 💸 돈 먹는 장치 (15건↑ · 평균<0 · t<−1) · 보고만 (설정 안 바꿈)', () => {
  const T = [...Array.from({ length: 16 }, (_, i) => tr(i, { pct: -1 - (i % 3) * 0.2, pnl: -1000 - i })), ...Array.from({ length: 5 }, (_, i) => tr(20 + i, { via: 'meet', pct: 2, pnl: 2000 })), tr(30, { mode: 'live', via: 'grid' }), tr(31, { gone: 1, via: 'grid' })];
  const rows = CW.cwTable(T, { now: T0, days: 7, mode: 'dry' });
  const d = rows.find(r => r.k === 'via:desk'); assert.equal(d.n, 16); assert.ok(d.mean < 0 && d.t < -1); assert.equal(d.bad, true);
  const m = rows.find(r => r.k === 'via:meet'); assert.equal(m.n, 5); assert.equal(m.bad, false); assert.equal(m.net, 10000);
  assert.ok(!rows.some(r => r.k === 'via:grid'), '실전·수동 정리 거래는 모의 표에 안 섞임');
  assert.equal(rows[0].k, 'via:desk', '손해 큰 것부터');
  const few = CW.cwTable(T.slice(0, 10), { now: T0, mode: 'dry' }); assert.ok(!CW.cwBad(few).length, '15건 미만은 안 붙음');
  const cfg = { mode: 'dry', desk: 'on' }, c0 = JSON.stringify(cfg);
  const s = CW.cwSum(cfg, T, T0, {}, true); assert.equal(s.bad[0], '🎯 전담 데스크'); assert.equal(JSON.stringify(cfg), c0);
  const L2 = CW.cwLines(s); assert.match(L2[1], /^💸 돈 먹는 장치 \(30일 · 보고만, 안 끔\): 🎯 전담 데스크/);
  assert.equal(CW.cwIn({ on: 0 }).on, 0); assert.equal(CW.cwIn('x'), null);
  assert.ok(!CW.cwHtml({ on: 1, d7: [{ name: '<b>x', n: 1, net: 1, mean: 1, t: 1 }] }, s2 => s2.replace(/</g, '&lt;')).includes('<b>x'));
});

// 1분봉 (산 1시간 전부터 · 결정적)
function bars(t0, n, f) { return Array.from({ length: n }, (_, i) => { const c = f(i); return { t: t0 + i * 60e3, o: c, h: c * 1.001, l: c * 0.999, c }; }); }
test('🐒 원숭이 대결: 씨앗 고정 = 같은 답 · 같은 규칙·비용 · 손절 먼저 · 상위 %', () => {
  const o = T0 - 3 * 3600e3, c = o + 30 * 60e3;
  const T = [{ m: 'KRW-A', o, c, e: 100, x: 101, sp: 1, tg: 2, pct: 0.5 }, { m: 'KRW-B', o: o + 600e3, c: c + 600e3, e: 50, x: 49, sp: 2, tg: 3, pct: -0.4 }];
  const B0 = new Map(T.map((t, k) => [t, bars(t.o - 61 * 60e3, 200, i => 100 + Math.sin(i / 7 + k) * 1.5 + i * 0.01)]));
  const a = CW.cwMonkey(T, t => B0.get(t), { seed: 'd1' }), b = CW.cwMonkey(T, t => B0.get(t), { seed: 'd1' });
  assert.deepEqual(a, b); assert.equal(a.runs, 200); assert.equal(a.n, 2); assert.equal(a.us, 0.05);
  assert.ok(a.top >= 1 && a.top <= 100);
  assert.match(CW.cwMkLine({ at: 1, ...a }), /^🐒 우리 \+0\.05% vs 원숭이 [+−]\d+\.\d\d% \(상위 \d+%\) · 2건$/);
  // 한 봉 안에서 손절·목표 둘 다 → 손절 (불리하게) · 비용 0.18% 뺌
  const W = [{ t: 0, o: 100, h: 100, l: 100, c: 100 }, { t: 60e3, o: 100, h: 105, l: 95, c: 100 }];
  assert.equal(+CW.cwWalk(W, 0, { sp: 1, tg: 2, hold: 30 }).toFixed(4), -1.18);
  assert.equal(CW.CW_RT, 0.18);
  assert.equal(CW.cwMonkey([], () => null), null);
});

test('🧾 1분마다: 월 09:05 주간 텔레그램 한 번 · 00:40 원숭이 하루 한 번 · 상태 줄', async () => {
  S.save('labCwSt', {});
  const sent = [], send = (t, k) => sent.push([t, k]); let runs = 0;
  const eng = { cfg: { mode: 'dry' } }, T = Array.from({ length: 16 }, (_, i) => tr(i, { pct: -1 - (i % 3) * 0.2 }));
  const run = async () => { runs++; return { at: T0, n: 3, us: 0.21, mk: -0.08, top: 12, runs: 200 }; };
  await CW.cwTick(eng, { trades: T, now: T0, send, run });
  await CW.cwTick(eng, { trades: T, now: T0 + 60e3, send, run });
  assert.equal(sent.length, 1); assert.match(sent[0][0], /^🧾 채원 주간 성적표/); assert.match(sent[0][0], /💸 돈 먹는 장치 \(30일 · 보고만, 안 끔\): 🎯 전담 데스크/); assert.equal(sent[0][1], 'cw:wk:2026-12-21');
  assert.equal(runs, 1);
  assert.equal(CW.cwMkLine(CW.cwLoad().mk), '🐒 우리 +0.21% vs 원숭이 −0.08% (상위 12%) · 3건');
  const s = L.labStaff('acct'); assert.equal(s.status, 'work'); assert.match(s.line, /^🟢 근무 중 · 장치 \d+개 · 💸 1 · 🐒 상위 12%$/);
  await CW.cwTick({ cfg: { labCw: 'off' } }, { trades: T, now: T0, send, run }); assert.equal(L.labStaff('acct').status, 'off');
});

test('🐒 1분봉 받기: 저장 먼저 · 없으면 빗썸 봉 (한도 · 간격) · 받은 것만', async () => {
  const o = T0 - 3 * 3600e3, t = { m: 'KRW-A', o, c: o + 10 * 60e3, e: 1, x: 1, sp: 1, tg: 2, pct: 0 };
  const calls = []; const raw = to => Array.from({ length: 200 }, (_, i) => { const ms = Date.parse(to.replace(' ', 'T') + '+09:00') - (i + 1) * 60e3; return { candle_date_time_kst: new Date(ms + 9 * 3600e3).toISOString().slice(0, 19), opening_price: 1, high_price: 1, low_price: 1, trade_price: 1 }; });
  const api = { candles: async (m, u, n, to) => { calls.push([m, u, n]); return raw(to); } };
  const sl = []; const r = await CW.cwBars({ api }, [t], T0, { maxReq: 1, gapMs: 3000, sleep: ms => { sl.push(ms); return Promise.resolve(); } });
  assert.equal(r.req, 1); assert.deepEqual(calls[0], ['KRW-A', 1, 200]); assert.deepEqual(sl, []);
  assert.ok(r.B.get(t).length >= 60);
  const r2 = await CW.cwBars({ api }, [t, { ...t, m: 'KRW-B' }], T0, { maxReq: 2, sleep: ms => { sl.push(ms); return Promise.resolve(); } });
  assert.equal(r2.req, 2); assert.deepEqual(sl, [3000]);
});

// ── 👀 무진
const engM = (o = {}) => ({ st: { kill: false, positions: [], orderIntents: [], ...(o.st || {}) }, cfg: { mode: 'live', ...(o.cfg || {}) }, prices: o.prices || {}, pxAt: o.pxAt || {}, timer: 1, closing: new Set(), sellBusy: new Set(), saves: 0, save() { this.saves++; }, toggleKill(w) { this.st.kill = !this.st.kill; this.st.killWhy = this.st.kill ? w : null; this.kills = (this.kills || 0) + 1; }, ...o.x });

test('👀 1분 점검: 손절선 다시 걺(처음 손절선 · 값 아래만) · 값 위면 알림만 · 시세 끊김 · 오래된 주문 · 잔고 대조 결과', () => {
  const now = T0;
  const p1 = { id: 'a', market: 'KRW-A', name: 'A', qty: 1, entry: 100, stop: 0, initStop: 97, mode: 'live' };
  const p2 = { id: 'b', market: 'KRW-B', name: 'B', qty: 1, entry: 100, stop: null, initStop: 105, mode: 'live' };
  const p3 = { id: 'c', market: 'KRW-C', name: 'C', qty: 1, entry: 100, stop: 95, mode: 'hand' };
  const e = engM({ st: { positions: [p1, p2, p3], orderIntents: [{ market: 'KRW-Z', side: 'bid', at: now - 11 * 60e3 }, { market: 'KRW-Y', at: now - 60e3 }] }, prices: { 'KRW-A': 99, 'KRW-B': 100 }, pxAt: { 'KRW-A': { at: now - 1000 }, 'KRW-B': { at: now - 4 * 60e3 } } });
  const r = MJ.mjCheck(e, now, { audit: { at: now - 60e3, diffs: [{ m: 'KRW-Q', srv: 1, bx: 0 }] } });
  assert.equal(p1.stop, 97); assert.equal(r.fix[0].k, 'stopfix');
  assert.ok(!(p2.stop > 0), '처음 손절선이 값 위면 안 걺 (바로 팔게 되니)');
  const ks = r.iss.map(x => x.k).sort(); assert.deepEqual(ks, ['diff', 'nostop', 'oldord', 'stale']);
  assert.ok(!r.iss.some(x => x.m === 'KRW-C'), '직접 주문 보유는 안 봄');
  // 오래된 잔고 대조 결과는 안 씀
  assert.ok(!MJ.mjCheck(engM(), now, { audit: { at: now - 31 * 60e3, diffs: [{ m: 'KRW-Q' }] } }).iss.length);
});

test('👀 손절선이 값 위인데 2분째 · 같은 코인 잠금 둘 · 주인 없는 잠금 5분 뒤에만 풂', () => {
  const p = { id: 'a', market: 'KRW-A', qty: 1, entry: 100, stop: 101, mode: 'dry' }, q = { id: 'b', market: 'KRW-A', qty: 1, entry: 100, stop: 90, mode: 'dry' };
  const e = engM({ st: { positions: [p, q] }, prices: { 'KRW-A': 100 }, pxAt: { 'KRW-A': { at: T0 } } });
  assert.ok(!MJ.mjCheck(e, T0).iss.some(x => x.k === 'stopabove'));
  assert.ok(MJ.mjCheck(e, T0 + 60e3).iss.some(x => x.k === 'stopabove'));
  e.closing.add('a'); e.sellBusy.add('b'); e.closing.add('ghost');
  assert.ok(MJ.mjCheck(e, T0 + 120e3).iss.some(x => x.k === 'twolock'));
  assert.ok(e.closing.has('ghost'));
  const r = MJ.mjCheck(e, T0 + 120e3 + 5 * 60e3); assert.ok(!e.closing.has('ghost')); assert.equal(r.fix[0].k, 'lockfix');
  assert.ok(e.closing.has('a') && e.sellBusy.has('b'), '보유가 있는 잠금은 절대 안 풂');
});

test('🩻 자가 진단: 정해진 값 · 돈 계산이 틀릴 때만 새 매수 멈춤 · 이미 멈춤이면 그대로', () => {
  const r = MJ.mjDiag(); assert.equal(r.ok, 1); assert.equal(r.n, 6);
  const bad = (id, crit) => MJ.MJ_DIAG.map(d => (d.id === id ? { ...d, run: () => -1, crit } : d));
  const r2 = MJ.mjDiag(bad('aicost', 0)); assert.equal(r2.ok, 0); assert.equal(r2.crit, 0);
  const r3 = MJ.mjDiag(bad('size', 1)); assert.equal(r3.crit, 1); assert.equal(r3.bad[0].id, 'size');
  const e = engM(); assert.equal(MJ.mjKill(e, 'x'), true); assert.equal(e.st.kill, true); assert.equal(e.st.killWhy.by, 'labmj');
  const e2 = engM({ st: { kill: true, killWhy: { by: 'owner' } } }); assert.equal(MJ.mjKill(e2, 'x'), false); assert.equal(e2.kills, undefined); assert.equal(e2.st.kill, true);
  const e3 = engM({ st: { kill: true, killWhy: { by: 'drain' } } }); assert.equal(MJ.mjKill(e3, 'x'), true); assert.equal(e3.st.killWhy.by, 'labmj'); assert.equal(e3.kills, undefined);
  assert.ok(MJ.MJ_DIAG.filter(d => d.crit).map(d => d.id).join() === 'fee,be,stop,ratchet,size');
});

test('👀 1분마다: 새 버전 진단 한 번 · 알림 같은 일 30분에 한 번 · 03:20 버그 목록 · 진단 통과면 안 멈춤', async () => {
  S.save('labMjSt', {});
  const sent = [], send = (t, k) => sent.push([t, k]);
  const p = { id: 'a', market: 'KRW-A', name: 'A', qty: 1, entry: 100, stop: 0, initStop: 120, mode: 'live' };
  const now = Date.parse('2026-12-21T18:20:30Z'); // 03:20 KST
  const e = engM({ st: { positions: [p] }, prices: { 'KRW-A': 100 }, pxAt: { 'KRW-A': { at: now + 40 * 60e3 } } });
  const trades = [{ at: iso(now - 3600e3), opened: iso(now - 3600e3 - 2000), market: 'KRW-A', name: 'A', why: 'stop', pid: 'x', entry: 100, exit: 95, stopPct0: 2, pct: -7, mode: 'live' }];
  await MJ.mjTick(e, { now, ver: 'v228.81', trades, errs: () => [{ at: now - 60e3, k: 'error', m: 'boom', n: 3 }], box: () => [], send });
  const v = MJ.mjLoad(); assert.equal(v.diag.v, 'v228.81'); assert.equal(v.diag.ok, 1); assert.equal(e.st.kill, false, '통과면 안 멈춤');
  assert.equal(sent.filter(s => /손절선 없음/.test(s[0])).length, 1);
  const bug = sent.find(s => s[1].startsWith('mj:bug:')); assert.ok(bug); assert.match(bug[0], /^🐞 무진 버그 의심 목록/); assert.match(bug[0], /boom ×3/); assert.match(bug[0], /2\.0초 만에 팜/); assert.match(bug[0], /아래서 팔림/); assert.match(bug[0], /−3R/);
  await MJ.mjTick(e, { now: now + 10 * 60e3, ver: 'v228.81', trades, send });
  assert.equal(sent.filter(s => /손절선 없음/.test(s[0])).length, 1, '30분 안엔 다시 안 보냄');
  assert.equal(sent.filter(s => s[1].startsWith('mj:bug:')).length, 1);
  await MJ.mjTick(e, { now: now + 31 * 60e3, ver: 'v228.81', trades, send });
  assert.equal(sent.filter(s => /손절선 없음/.test(s[0])).length, 2);
  assert.ok(!sent.some(s => /bot\d|AAH/.test(s[0] + s[1])), '키·토큰 없음');
  const g = L.labStaff('guard'); assert.equal(g.status, 'work'); assert.match(g.line, /^🟢 근무 중 · ⚠ 1건/);
  const sm = MJ.mjSum({}); assert.equal(sm.dg.ok, 1); assert.match(MJ.mjLines(sm)[1], /^🩻 자가 진단 \(v228\.81\) 통과 6\/6/);
});

test('👀 잔고 대조는 서버 프로그램 결과만 기억 (새 호출 없음)', async () => {
  let n = 0; const api = { audit: async () => { n++; return { ok: true, diffs: [{ m: 'KRW-A', srv: 1, bx: 0 }] }; } };
  const box = MJ.mjAuditWrap(api); assert.equal(box.last, null); assert.equal(n, 0);
  await api.audit(); assert.equal(n, 1); assert.equal(box.last.diffs[0].m, 'KRW-A');
  assert.equal(MJ.mjAuditWrap(api), null, '두 번 안 감쌈');
});

// ── 🔬 은호
test('🔬 DSL 검사: 쓰레기는 거절 · 맞는 것만 정리', () => {
  const ok = { name: 'x', when: [{ f: 'ch60', op: '>=', v: 3 }, { f: 'vr', op: '>', v: 2 }], stop: 1.5, target: 3, hold: 62, why: 'w' };
  const r = EH.ehValid(ok); assert.equal(r.ok, true); assert.equal(r.rule.hold, 60); assert.equal(r.rule.when.length, 2);
  const no = [null, 'rule', [], { ...ok, extra: 1 }, { ...ok, when: [] }, { ...ok, when: Array(5).fill(ok.when[0]) }, { ...ok, when: [{ f: 'price', op: '>', v: 1 }] }, { ...ok, when: [{ f: 'rsi', op: '==', v: 1 }] },
    { ...ok, when: [{ f: 'rsi', op: '>', v: '70' }] }, { ...ok, when: [{ f: 'rsi', op: '>', v: 170 }] }, { ...ok, when: [{ f: 'rsi', op: '>', v: NaN }] }, { ...ok, when: [{ f: 'rsi', op: '>', v: 1, x: 1 }] },
    { ...ok, stop: 0 }, { ...ok, target: 99 }, { ...ok, hold: 1000 }, { ...ok, stop: '1' }, { ...ok, when: [{ f: '__proto__', op: '>', v: 1 }] }];
  for (const x of no) assert.equal(EH.ehValid(x).ok, false, JSON.stringify(x));
  assert.equal(EH.ehRuleText(r.rule), 'ch60>=3 & vr>2 → 손절 1.5% · 목표 3% · 60분');
});

// 5분봉 (결정적): 거래량이 튀면 다음 봉에서 오름 (심어 둔 무늬)
function ser(m, n, { plant = true, seed = 1 } = {}) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const X = { m, t: [], o: [], h: [], l: [], c: [], v: [] }; let p = 100, bump = 0;
  for (let i = 0; i < n; i++) {
    const spike = plant && i % 37 === 20; const op = p; p = p * (1 + (bump ? 0.012 : (rnd() - 0.5) * 0.004)); bump = spike ? 1 : 0;
    X.t.push(29440000 + i * 5); X.o.push(op); X.c.push(p); X.h.push(Math.max(op, p) * 1.0005); X.l.push(Math.min(op, p) * 0.9995); X.v.push(spike ? 9000 : 1000);
  }
  X.n = n; return X;
}
test('🔬 다시 걸기: 결정적 · 비용 · 1시간 묶음 · 앞 60%/뒤 40% · 합격 기준', () => {
  const rule = EH.ehValid({ name: 'vol', when: [{ f: 'vr', op: '>', v: 5 }], stop: 1, target: 1, hold: 5 }).rule;
  const list = Array.from({ length: 3 }, (_, k) => ser('KRW-' + k, 4000, { seed: k + 1 }));
  const a = EH.ehReplay(rule, list), b = EH.ehReplay(rule, list);
  assert.deepEqual(a, b); assert.ok(a.oos.n >= 30, JSON.stringify(a)); assert.ok(a.oos.mean > 0 && a.oos.t > 1.5); assert.equal(a.pass, true);
  const no = EH.ehReplay(rule, Array.from({ length: 3 }, (_, k) => ser('KRW-' + k, 4000, { plant: false, seed: k + 1 })));
  assert.equal(no.pass, false);
  assert.equal(EH.ehReplay(rule, []).n, 0);
  // 비용: 0 움직임이면 −0.18%
  const flat = { t: Array.from({ length: 40 }, (_, i) => i * 5), o: Array(40).fill(10), h: Array(40).fill(10), l: Array(40).fill(10), c: Array(40).fill(10), v: Array.from({ length: 40 }, (_, i) => (i === 20 ? 99 : 1)), n: 40 };
  const w = EH.ehWalk(rule, flat); assert.equal(w.length, 1); assert.equal(+w[0].v.toFixed(4), -0.18);
});

test('🧭 놓친 급등: 60분 안 4%↑ · 들고 있던 코인 뺌 · 놓친 이유는 진단 기록에서', () => {
  const now = T0, h = Array.from({ length: 61 }, (_, i) => ({ at: now - (60 - i) * 60e3, px: { 'KRW-A': 100 * (1 + (i > 30 ? 0.05 : 0)), 'KRW-B': 100 * (1 + i * 0.0002), 'KRW-C': i > 40 ? 106 : 100 } }));
  const ev = EH.ehScan(h, now, m => m === 'KRW-C');
  assert.deepEqual(ev.map(e => e.m), ['KRW-A']); assert.equal(ev[0].up, 5);
  assert.equal(EH.ehScan(h.slice(-10), now).length, 0, '30분 넘게 덮어야');
  assert.equal(EH.ehWhy(ev[0], [{ m: 'KRW-A', t1: ev[0].t1, c: 'g' }]), '문턱에서 막음');
  assert.equal(EH.ehWhy(ev[0], []), '못 봄 (기록 없음)');
  const t = EH.ehTally([{ at: now, why: 'a' }, { at: now, why: 'a' }, { at: now, why: 'b' }, { at: now - 8 * 864e5, why: 'c' }], now);
  assert.deepEqual(t, { n: 3, why: [['a', 2], ['b', 1]] });
});

const engE = (o = {}) => ({ cfg: { mode: 'dry', aiDailyBudgetKRW: 10000, tgToken: TOK, tgChat: CHAT, ...(o.cfg || {}) }, st: { day: {}, positions: [] }, llm: { ready: true, calls: [], async ask(x) { this.calls.push(x); return { json: o.json ? o.json(x) : null }; } }, ...o.x });
test('🔬 밤 실험: 기존 Claude 길 · Haiku 깊게 · 장부 LAB_EH · 하루 300원 넘으면 안 부름 · 합격만 저장 (자동 매매 없음)', async () => {
  S.save('labEhSt', {}); S.save('aicost', {});
  const good = { name: 'vol', when: [{ f: 'vr', op: '>', v: 5 }], stop: 1, target: 1, hold: 5, why: 'w' };
  const e = engE({ json: () => ({ ideas: [good, { ...good, name: 'junk', when: [{ f: 'moon', op: '>', v: 1 }] }, { ...good, name: 'never', when: [{ f: 'rsi', op: '>', v: 100 }] }, good] }) });
  const series = async () => ({ list: Array.from({ length: 3 }, (_, k) => ser('KRW-' + k, 4000, { seed: k + 1 })), btc: null });
  const x = await EH.ehExperiment(e, T0, { series, bad: ['🎯 전담 데스크'] });
  const c = e.llm.calls[0];
  assert.equal(c.model, 'claude-haiku-5-5'); assert.equal(c.effort, 'high'); assert.equal(c.think, 'adaptive'); assert.equal(c.maxTokens, 1500); assert.equal(c.bill, 'LAB_EH'); assert.equal(c.who, 'LAB_EH'); assert.equal(c.side, true);
  assert.ok(!('budget_tokens' in c) && !('temperature' in c) && !JSON.stringify(c).includes('budget_tokens'));
  assert.match(c.user, /💸 돈 먹는 장치: 🎯 전담 데스크/);
  assert.equal(x.ideas.length, 3); assert.equal(x.ideas[1].bad, '모르는 값 moon'); assert.equal(x.ideas[0].pass, 1); assert.equal(x.ideas[2].pass, 0);
  assert.equal(EH.ehLoad().pass.length, 1); assert.equal(EH.ehLoad().pass[0].name, 'vol');
  // 하루 300원
  S.save('aicost', { [L.labKst(T0).day]: { LAB_EH: 290 } });
  const e2 = engE({ json: () => ({ ideas: [good] }) }); const y = await EH.ehExperiment(e2, T0, { series });
  assert.equal(e2.llm.calls.length, 0); assert.match(y.skip, /300원 다 씀/);
  S.save('aicost', {});
  const e3 = engE({ x: { st: { day: { aiKRW: 10000 }, positions: [] } } }); assert.match(EH.ehSkip(e3, T0), /예산/);
  assert.equal(EH.ehSkip(engE({ x: { llm: { ready: false } } }), T0), 'AI 키 없음');
  assert.equal(NM.nameOf('LAB_EH'), '🔬 은호 연구 (B1)'); assert.ok(read('app/js/main.js').includes("w === 'LAB_EH' ? '🔬 은호 연구 (B1)'"));
});

test('💡 아이디어 수첩: api.telegram.org getUpdates 만 · 설정 채팅만 · 순번 기억 · 답 · 하루 20개', async () => {
  S.save('labEhSt', {});
  const urls = [], bodies = [];
  const upd = [{ update_id: 10, message: { chat: { id: 111 }, date: T0 / 1e3, text: '아이디어 남의 채팅' } }, { update_id: 11, message: { chat: { id: +CHAT }, date: T0 / 1e3, text: '💡 거래량 5배 튀면 사기' } }, { update_id: 12, message: { chat: { id: +CHAT }, date: T0 / 1e3, text: '그냥 인사' } }, { update_id: 13, message: { chat: { id: +CHAT }, date: T0 / 1e3 - 3600, text: '아이디어 옛날 것' } }];
  EH.ehDeps({ fetch: async (u, init) => { urls.push(u); bodies.push(JSON.parse(init.body)); return { ok: true, json: async () => ({ ok: true, result: upd }) }; } });
  const cfg = engE().cfg, v = {};
  const got = await EH.ehPoll(cfg, v, T0);
  assert.deepEqual(got, [{ id: 11, text: '거래량 5배 튀면 사기' }]); assert.equal(v.off, 14);
  assert.ok(urls.every(u => u.startsWith('https://api.telegram.org/bot') && u.endsWith('/getUpdates'))); assert.ok(!('offset' in bodies[0]));
  await EH.ehPoll(cfg, v, T0); assert.equal(bodies[1].offset, 14);
  assert.deepEqual(await EH.ehPoll({ ...cfg, tgToken: '' }, {}, T0), []);
  const sent = [], send = (t, k) => sent.push([t, k]);
  const good = { name: 'vol', when: [{ f: 'vr', op: '>', v: 5 }], stop: 1, target: 1, hold: 5, why: 'w' };
  const e = engE({ json: () => ({ ok: true, rule: good, note: '' }) });
  const series = async () => ({ list: Array.from({ length: 3 }, (_, k) => ser('KRW-' + k, 4000, { seed: k + 1 })), btc: null });
  const r = await EH.ehIdea(e, got[0], T0, { series, send });
  assert.equal(r.pass, 1); assert.match(sent[0][0], /^💡 은호: "거래량 5배 튀면 사기"\n규칙: vr>5/); assert.match(sent[0][0], /✅ 합격/); assert.equal(sent[0][1], 'eh:i:11');
  assert.match(e.llm.calls[0].user, /대표님 아이디어: 거래량 5배 튀면 사기/);
  const ej = engE({ json: () => ({ ok: false, rule: good, note: '숫자가 없음' }) });
  await EH.ehIdea(ej, { id: 12, text: '감으로' }, T0, { series, send }); assert.match(sent[1][0], /못 옮겼어요 \(숫자가 없음\)/);
  const w = EH.ehLoad(); w.ideaN = 20; S.save('labEhSt', w);
  const e4 = engE(); await EH.ehIdea(e4, { id: 99, text: 'x' }, T0, { series, send });
  assert.equal(e4.llm.calls.length, 0); assert.match(sent.at(-1)[0], /20개를 다 받았어요/);
  assert.ok(!sent.some(s => s[0].includes(TOK)), '토큰 없음');
  assert.equal(EH.ehIdeaText('아이디어: abc'), 'abc'); assert.equal(EH.ehIdeaText('💡abc'), 'abc'); assert.equal(EH.ehIdeaText('abc'), null);
});

test('🔬 1분마다: 30분마다 훑기 · 02:30 실험 · 수첩은 서버 페이지만 · 상태 줄', async () => {
  S.save('labEhSt', {});
  let polled = 0; EH.ehDeps({ fetch: async () => { polled++; return { ok: true, json: async () => ({ ok: true, result: [] }) }; } });
  const now = Date.parse('2026-12-21T17:30:10Z'); // 02:30 KST
  const polls = Array.from({ length: 61 }, (_, i) => ({ at: now - (60 - i) * 60e3, px: { 'KRW-A': i > 30 ? 105 : 100 } }));
  let asked = 0; const ask = async () => { asked++; return { ideas: [] }; };
  const e = engE({ x: { polls } });
  await EH.ehTick(e, { now, srv: false, ask, series: async () => ({ list: [], btc: null }) });
  assert.equal(asked, 1); assert.equal(polled, 0, '폰(서버 아님)은 텔레그램 안 받음');
  assert.equal(EH.ehLoad().miss.length, 1);
  await EH.ehTick(e, { now: now + 60e3, srv: true, ask, series: async () => ({ list: [], btc: null }) });
  assert.equal(asked, 1, '하루 한 번'); assert.equal(polled, 1); assert.equal(EH.ehLoad().miss.length, 1, '30분 안엔 다시 안 훑음');
  const s = L.labStaff('lead'); assert.equal(s.status, 'work'); assert.match(s.line, /^🟢 근무 중 · 놓친 급등 1 · 실험 0$/);
  assert.match(EH.ehLines(EH.ehSum({}, EH.ehLoad(), now))[0], /^🧭 놓친 급등 \(7일 1건 · \d\d:\d\d 훑음\): 확인 중 1/, '🔧 진단이 나누기 전 (65분) 이라 아직 모름');
});

// ── ☁️ 서버 → 폰 · 등록
test('☁️ 서버 stSlice lb → 폰: 직원 상태·📋 줄 · 폰은 아무것도 안 부름', () => {
  L.setLabStatus('acct', 'work', '🟢 근무 중 · 장치 3개');
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 };
  const sl = H.stSlice(e, { now: T0, trades: [] });
  assert.deepEqual(sl.lb.s.acct, ['work', '🟢 근무 중 · 장치 3개']); assert.equal(sl.lb.cw.on, 1); assert.equal(sl.lb.mj.on, 1); assert.equal(sl.lb.eh.on, 1);
  assert.ok(!JSON.stringify(sl.lb).includes(TOK));
  L.setLabStatus('acct', 'wait');
  assert.equal(L.labIn({ acct: ['work', '🟢 근무 중 · <b>x'], nobody: ['work', 'x'], lead: ['zzz', 'x'] }), true);
  assert.equal(L.labStaff('acct').line, '🟢 근무 중 · bx'); assert.equal(L.labStaff('lead').status !== 'zzz', true);
  assert.equal(L.labIn(null), false);
  const vw = read('app/js/viewer.js');
  assert.match(vw, /st\.lbView = M\.lb && typeof M\.lb === 'object' \? \{ cw: cwIn\(M\.lb\.cw\), mj: mjIn\(M\.lb\.mj\), eh: ehIn\(M\.lb\.eh\) \}/); assert.match(vw, /labIn\(M\.lb\.s\)/);
  assert.ok(!/cwInstall|mjInstall|ehInstall|ehPoll|ehAsk/.test(vw), '폰 보기는 일 안 함');
  const main = read('app/js/main.js');
  assert.match(main, /cwInstall\(engine, \{ on: \(\) => !S\.srvView\(\)/); assert.match(main, /ehInstall\(engine, \{ on: \(\) => !S\.srvView\(\), srv: SRV_HOST/); assert.match(main, /if \(SRV_HOST\) mjInstall\(engine/);
  assert.match(main, /\+ labBoard\(\) \/\* 🧪 v228\.79 \*\//);
  assert.match(read('app/js/srvhost.js'), /kw\?\.by === 'labmj'/);
});

test('⚙ 네 곳 · SW · 백업 키 없음 · README · 고정 파일 그대로', () => {
  const main = read('app/js/main.js'), html = read('app/index.html'), sw = read('app/sw.js');
  for (const [k, g] of [['labCw', 'crew'], ['labMj', 'safe'], ['labEh', 'crew']]) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'on', k);
    const [gg, label, hint] = U.FIELDS[k]; assert.equal(gg, g, k); assert.ok(label.length <= 24 && hint.length <= 40, k);
    assert.match(html, new RegExp(`<select name="${k}"><option value="on">[^<]*</option><option value="off">끔</option></select>`));
    assert.ok(main.includes(`for (const k of ['labCw', 'labMj', 'labEh']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on';`) && main.includes(`for (const k of ['labCw', 'labMj', 'labEh']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on';`));
  }
  for (const f of ['js/labcw.js', 'js/labmj.js', 'js/labeh.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.ok(!B.LEVER_KEYS.some(k => /^lab/.test(k)), '연구 기록은 증명 상태가 아님 (백업 묶음에 안 넣음)');
  assert.ok(read('app/README.md').split('\n## ').some(x => /^v228\.81 🧪 연구소 1차 출근 \(🧾 채원 · 👀 무진 · 🔬 은호\)/.test(x)));
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  for (const f of ['labcw', 'labmj', 'labeh']) { const s = read(`app/js/${f}.js`); assert.ok(!/budget_tokens|temperature/.test(s), f); assert.ok(!/https?:\/\/(?!api\.telegram\.org)/.test(s.replace(/\$\{TG\.api\}/g, '')), f); }
});
