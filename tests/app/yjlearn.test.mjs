// 🎯 v228.111 유진 손절 공부 + 🧭 유진·지훈 복기 (대표님: "유진의 매수법도 손절 날 때마다 자가 학습 및 발전하게 해줘" · 2번 · "대표실 바로 옆 회의실")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const Y = await import('../../app/js/yjlearn.js');
const B = await import('../../app/js/backup.js');
const GR = await import('../../app/js/groupreview.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T00:00:00Z');
const { YL } = Y;

function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
// 1분봉 칸 (오르다 꼭대기에서 끝)
const cols = (n = 40, up = true) => { const c = [], h = [], l = [], v = []; let p = 100; for (let i = 0; i < n; i++) { p *= up ? 1.002 : 0.999; c.push(p); h.push(p * 1.001); l.push(p * 0.999); v.push(i === n - 1 ? 9000 : 1000); } return { c, h, l, v, n }; };

test('⚙ 설정 4곳 · 기본 auto · 한 번만 옮기기 · 예전 백업 · 증명 장치 키', () => {
  assert.equal(S.DEFAULT_SETTINGS.yjLearn, 'auto');
  assert.equal(Y.ylMode({}), 'auto'); assert.equal(Y.ylMode({ yjLearn: 'off' }), 'off'); assert.equal(Y.ylMode({ yjLearn: 'x' }), 'auto');
  const v = S.ylFixS({ yjLearn: 'weird' }); assert.equal(v.yjLearn, 'auto'); assert.equal(v.ylV1, 1);
  assert.equal(S.ylFixS({ yjLearn: 'shadow' }).yjLearn, 'shadow');
  const ls = { m: new Map([['pt.settings', JSON.stringify({ mode: 'dry' })]]), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, x) { this.m.set(k, x); } };
  assert.equal(S.ylMigrate(ls), true); assert.equal(JSON.parse(ls.getItem('pt.settings')).yjLearn, 'auto'); assert.equal(S.ylMigrate(ls), false);
  const html = read('app/index.html'), main = read('app/js/main.js'), ui = read('app/js/settingsui.js');
  assert.match(html, /name="yjLearn"/); assert.match(html, /id="yjlcard"/);
  assert.match(main, /f\.elements\.yjLearn\.value = /); assert.match(main, /c\.yjLearn = /);
  assert.match(ui, /yjLearn: \['proof', '🎯 유진 손절 공부'/);
  assert.ok(B.LEVER_KEYS.includes('yjlSt') && B.LEVER_KEYS.includes('yjlLog'));
  assert.match(read('app/sw.js'), /'js\/yjlearn\.js'/);
  assert.match(read('app/js/backup.js'), /ylFixS\(o\)/);
});

test('📏 산 순간 숫자: 15분 고점 거리 · 20봉 위치 · RSI · 거래량 배수 · 틱 · 시간', () => {
  const S1 = cols(40, true), px = S1.c.at(-1);
  const f = Y.ylFeat(S1, px, { btc: -0.31, br: 28, sp: 0.1, sl: 0.5, tg: 0.8, now: T0 + 5 * 3600e3 });
  assert.ok(f.hi15 <= 0.2, '오르다 끝 → 고점 근처'); assert.ok(f.p20 >= 0.85); assert.ok(f.rsi >= 90); assert.ok(f.vr >= 8);
  assert.equal(f.btc, -0.31); assert.equal(f.br, 28); assert.equal(f.h, 14); assert.ok(f.tkp > 0 && f.stT > 0);
  const g = Y.ylFeat(null, 0, { sl: 0.5 }); assert.equal(g.rsi, undefined, '봉 없으면 그 숫자만 빔');
  const hit = Y.YL_RULES.filter(r => r.f(f)).map(r => r.id);
  for (const id of ['hi02', 'p85', 'rsi70', 'vol4', 'btcN', 'brL', 'h12']) assert.ok(hit.includes(id), id);
  assert.ok(!Y.YL_RULE_BY.btcN.f({}) && !Y.YL_RULE_BY.hi02.f({ hi15: null }), '빈 숫자는 규칙에 안 걸림');
});

test('📝 손절 노트 원인 + 🧭 산 탓 / 판 탓', () => {
  const top = Y.ylClass({ w: 'stop', d: -0.6, x: 0.05, sl: 0.5, tg: 0.8, f: { hi15: 0.1, p20: 0.95 } });
  assert.deepEqual(top, { cs: ['top'], att: 'B' });
  const tight = Y.ylClass({ w: 'stop', d: -0.6, x: 0.3, sl: 0.5, tg: 0.8, f: {}, ph: 0.9 });
  assert.ok(tight.cs.includes('tight')); assert.equal(tight.att, 'M');
  const gave = Y.ylClass({ w: 'stop', d: -0.6, x: 0.7, sl: 0.5, tg: 0.8, f: {} }); assert.ok(gave.cs.includes('gave')); assert.equal(gave.att, 'S');
  const slip = Y.ylClass({ w: 'stop', d: -0.9, x: 0.2, sl: 0.5, tg: 0.8, f: {}, oS: 0.4 }); assert.equal(slip.att, 'S');
  const mkt = Y.ylClass({ w: 'stop', d: -0.6, x: 0.2, sl: 0.5, tg: 0.8, f: {}, bH: -0.5 }); assert.deepEqual(mkt, { cs: ['mkt'], att: 'K' });
  const early = Y.ylClass({ w: 'time', d: 0.1, x: 0.3, sl: 0.5, tg: 0.8, f: {}, ex: 0.2, ph: 1.0 }); assert.ok(early.cs.includes('early')); assert.equal(early.att, 'S');
  const tick = Y.ylClass({ w: 'stop', d: -0.6, x: 0.2, sl: 0.5, tg: 0.8, f: { stT: 2 } }); assert.ok(tick.cs.includes('tick'));
});

test('🧪 같은 값 길로 다른 방식 채점 (미래 안 봄 · 짝 차이)', () => {
  const P = [[0, 0], [60, 0.3], [120, 0.7], [180, 0.3], [240, -0.2], [300, -0.5], [600, 0.2], [900, 1.0]];
  assert.deepEqual(Y.ylSim(P, { sl: 0.5, tg: 0.8, mm: 20 }), { p: -0.5, why: 'stop', done: 1 });
  const g = Y.ylGrade(P, { sl: 0.5, tg: 0.8, mm: 20, rt: 0.18 });
  assert.ok(g.tg8 > 0, '목표 −20% (0.64) 이면 2분에 닿음'); assert.ok(g.pt5 > 0, '반 먼저 0.4');
  assert.ok(g.wid > 0, '손절 한 칸 넓히면 −0.5 를 버티고 (크기 줄여) 목표까지');
  assert.equal(g.pb, 0.68, '3분 안 −0.2 안 닿음 → 안 삼 (0) vs −0.5−비용');
  assert.equal(Y.ylGrade([[0, 0]], { sl: 0.5, tg: 0.8, mm: 20 }), null);
});

// 노트 만들기
const mk = (i, { d, f = {}, att = '', cs = [], w = 'stop', G = 'tk:brk', L = 'tk', m = null, g = null } = {}) => ({ id: i, m: m || `C${i % 9}`, a: T0 + i * 3 * 3600e3, c: T0 + i * 3 * 3600e3 + 600e3, L, G, i: 'box', d, w, sl: 0.5, tg: 0.8, mm: 20, x: 0.05, f, cs, att, ok: 1, ...(g ? { g } : {}) });
test('🎯 원인 규칙: 있을 때 vs 없을 때 (코인×날 묶음 · 두 절반) → 그림자 → 🧮 심판 → 실전 (안 사기) · 실전 상한', () => {
  const notes = []; const r = rng(7);
  for (let i = 0; i < 80; i++) { const hi = i % 3 === 0; notes.push(mk(i, { d: hi ? -0.55 - r() * 0.1 : 0.25 + (r() - 0.5) * 0.4, f: { hi15: hi ? 0.1 : 1.2, h: 3 } })); }
  const st = { rules: {}, alt: {}, meet: {}, ev: [] };
  const ev0 = Y.ylLearn(st, notes, T0 + 300 * 3600e3, { mode: 'shadow', ref: () => true });
  assert.equal(ev0.length, 0, '기록만 모드는 실전 안 감');
  assert.equal(st.rules['tk:brk:hi02'].ok, 1); assert.equal(st.rules['tk:brk:hi02'].ph, 'shadow');
  const refs = []; const ev = Y.ylLearn(st, notes, T0 + 301 * 3600e3, { mode: 'auto', ref: id => (refs.push(id), true) });
  assert.ok(refs.includes('yl:tk:brk:hi02') || refs.includes('yl:tk:hi02'));
  assert.ok(ev.some(e => e.kind === 'live'));
  const live = Object.values(st.rules).filter(x => x.ph === 'live');
  assert.ok(live.length >= 1 && live.length <= YL.laneMax, '길마다 3개까지');
  assert.ok(live.every(x => x.rid === 'hi02' || x.t <= YL.tRule));
  const a = Y.ylAct(st, 'tk', 'tk:brk', { hi15: 0.1 }); assert.equal(a.act, 'skip'); assert.equal(Y.ylAct(st, 'tk', 'tk:brk', { hi15: 2 }).act, null);
  assert.equal(Y.ylAct(st, 'desk', 'desk:A', { hi15: 0.1 }).act, null, '다른 길엔 안 걸림');
  // 🧮 심판 보류면 그림자 그대로
  const st2 = { rules: {}, alt: {}, meet: {}, ev: [] }; Y.ylLearn(st2, notes, T0 + 300 * 3600e3, { mode: 'auto', ref: () => false });
  assert.ok(Object.values(st2.rules).every(x => x.ph !== 'live'));
});

test('↩ 되돌리기: 막은 신호가 이기면 3일 쉼 → 쉼 끝나면 새 줄로 다시 증명', () => {
  const st = { rules: { 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', ph: 'live', act: 'skip', lv: T0, at: T0, blk: Array.from({ length: 15 }, (_, i) => ({ m: 'A', at: T0 + i, d: 0.3 + (i % 3) * 0.1 })) } }, alt: {}, meet: {}, ev: [] };
  const now = T0 + 5 * 864e5, ev = Y.ylLearn(st, [], now, { ref: () => true });
  const r = st.rules['tk:brk:hi02']; assert.equal(r.ph, 'rest'); assert.equal(r.until, now + YL.restMs); assert.ok(ev.some(e => e.kind === 'rest'));
  assert.equal(Y.ylAct(st, 'tk', 'tk:brk', { hi15: 0.1 }).act, null, '쉬는 동안 안 막음');
  const notes = [mk(999, { d: -1, f: { hi15: 0.1 } })]; notes[0].a = now + YL.restMs + 1;
  Y.ylLearn(st, notes, now + YL.restMs + 10, { ref: () => true });
  assert.equal(st.rules['tk:brk:hi02'].ph, 'shadow'); assert.equal(st.rules['tk:brk:hi02'].from, now + YL.restMs, '쉼 끝 뒤 줄만');
});

test('👀 지훈 판 쪽 방식 · 🎯 손절 넓히기는 원인이 몰렸을 때만 · 길마다 쓸 수 있는 방식만 실전', () => {
  const G0 = { tg8: 0.2, pt5: 0, trW: 0, trN: 0, tmS: -0.1, tmL: 0, wid: 0.3, pb: -0.1 };
  const notesOf = (L, G, gf) => Array.from({ length: 30 }, (_, i) => mk(i, { d: -0.6, att: 'M', cs: ['tight'], L, G, g: gf(i) }));
  // 🎯 데스크: 목표 −20% 실전 · 손절 넓히기는 목표 −20% 와 같이 안 씀 (목표 ≥ 손절 2배)
  const notes = notesOf('desk', 'desk:A', i => ({ ...G0, tg8: 0.2 + (i % 4) * 0.05, wid: 0.3 + (i % 3) * 0.05 }));
  const st = { rules: {}, alt: {}, meet: {}, ev: [] }, ids = [];
  Y.ylLearn(st, notes, T0 + 200 * 3600e3, { ref: id => (ids.push(id), true) });
  const lv = Object.values(st.alt).filter(a => a.ph === 'live');
  assert.ok(lv.some(a => a.alt === 'tg8') && ids.some(x => /^jh:desk(:A)?:tg8$/.test(x)));
  assert.ok(!lv.some(a => a.alt === 'wid'), '목표 −20% 와 손절 넓히기는 함께 안 켬');
  assert.ok(lv.filter(a => a.key === 'desk:A').length <= YL.altKey && lv.length <= YL.altMax);
  assert.ok(Y.ylAltLive(st, 'desk', 'desk:A').has('tg8'));
  // 손절 넓히기만 좋으면 (최근 손절 대부분 손절 너무 좁음) → 넓히기
  const st2 = { rules: {}, alt: {}, meet: {}, ev: [] }, ids2 = [];
  Y.ylLearn(st2, notesOf('desk', 'desk:A', i => ({ ...G0, tg8: -0.1, wid: 0.3 + (i % 3) * 0.05 })), T0 + 200 * 3600e3, { ref: id => (ids2.push(id), true) });
  assert.ok(Object.values(st2.alt).some(a => a.alt === 'wid' && a.ph === 'live')); assert.ok(ids2.some(x => /^yl:desk(:A)?:wid$/.test(x)));
  // 📐 기술 길: 목표·손절은 기술 자동 맞춤 몫 → 목표 −20%·넓히기는 채점만 (실전 안 감) · 반 먼저는 어디서도 연습만
  const st3 = { rules: {}, alt: {}, meet: {}, ev: [] };
  Y.ylLearn(st3, notesOf('tk', 'tk:brk', i => ({ ...G0, tg8: 0.2 + (i % 4) * 0.05, pt5: 0.2 + (i % 4) * 0.05, wid: 0.3 + (i % 3) * 0.05 })), T0 + 200 * 3600e3, { ref: () => true });
  assert.ok(!Object.values(st3.alt).some(a => a.ph === 'live'), '기술 길엔 목표·손절·반 먼저 안 켬');
  assert.equal(st3.alt['tk:brk:tg8'].po, 1); assert.equal(Y.ylAltLive(st3, 'tk', 'tk:brk').size, 0);
  assert.notEqual(st.alt['desk:A:pb']?.ph, 'live');
  // 실전 뒤 15건 나쁨 → 3일 쉼
  const k = lv.find(a => a.alt === 'tg8').key;
  const bad = Array.from({ length: 15 }, (_, i) => ({ ...mk(100 + i, { d: -0.5, att: 'S', L: 'desk', G: 'desk:A', g: { tg8: -0.3 - (i % 3) * 0.05 } }), a: T0 + 300 * 3600e3 + i, ap: ['tg8'] }));
  Y.ylLearn(st, [...notes, ...bad], T0 + 400 * 3600e3, { ref: () => true });
  assert.equal(st.alt[`${k}:tg8`].ph, 'rest');
});

test('🔧 검사: 🧭 꼬리표(판 뒤 미래)로 공부 줄을 거르지 않음 · 여러 후보 동시 시험 기준 (본페로니)', () => {
  // 판 탓 손실만 '없을 때' 쪽에 있으면 거르면 있을 때가 나빠 보임 → 거르지 않으면 차이 없음
  const notes = []; const r = rng(3);
  for (let i = 0; i < 90; i++) { const hi = i % 3 === 0; const d = -0.05 + (r() - 0.5) * 0.8; notes.push(mk(i, { d, f: { hi15: hi ? 0.1 : 1.2, h: 3 }, att: !hi && d < 0 ? 'S' : '' })); }
  const st = { rules: {}, alt: {}, meet: {}, ev: [] };
  Y.ylLearn(st, notes, T0 + 300 * 3600e3, { ref: () => true });
  assert.ok(!Object.values(st.rules).some(x => x.ph === 'live'), '판 탓 줄을 빼서 만든 가짜 차이로 실전 안 감');
  assert.ok(st.rules['tk:brk:hi02'].t > YL.tRule, `차이 없음 (예전엔 판 탓 줄을 빼서 t −5.45): ${st.rules['tk:brk:hi02'].t}`); assert.equal(st.rules['tk:brk:hi02'].no, 60, '없을 때 줄 전부');
  assert.ok(Y.ylCrit(20, 30) > Y.ylCrit(20, 1), '후보가 많으면 기준이 올라감');
});

test('🧭 복기 대본: 유진(산 쪽)·지훈(판 쪽)만 · 말 한 줄 · 하람 줄', () => {
  const n = { id: 7, m: 'XRP', nm: '리플', L: 'tk', G: 'tk:brk', d: -0.62, w: 'stop', x: 0.05, f: { hi15: 0.1, p20: 0.92, rsi: 74 }, cs: ['top'], att: 'B', oS: 0.12, lag: 9, h: 18 };
  const st = { rules: { 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', ph: 'shadow', n: 6, act: 'half' } }, alt: {}, meet: {}, ev: [] };
  const s = Y.ylScript(n, st, [n], T0);
  assert.ok(s.lines.every(x => x.k === 'DESK' || x.k === 'WATCH')); assert.ok(s.lines.some(x => x.k === 'WATCH') && s.lines.some(x => x.k === 'DESK'));
  assert.ok(s.lines.length >= 5 && s.lines.length <= 8);
  const say = Y.ylSayLine(n, st, [n]);
  assert.match(say, /🎯 유진 손절 복기: 리플 −0\.62% · 꼭대기 매수 · 🧭 산 탓 → 연습 규칙 '15분 고점 0\.2% 안이면 반만' 시험 중 \(6\/12\)/);
  mem.clear(); Y.ylReset(); Y.ylLogSave([n]); Y.ylSave(st);
  assert.match(Y.ylHrLine({ pid: 7 }), /^📚 배운 것: 리플/); assert.equal(Y.ylHrLine({ pid: 8 }), '');
  assert.deepEqual(GR.laneOf({ via: 'tk:box' }), { id: 'tk:box', ko: '유진 기술', k: 'DESK' }, '단체 복기도 📐 기술 길은 유진');
});

test('🎬 복기 장면: 진짜 회의가 방을 쓰면 시작 안 함 (그림만) · 1층 대표실 옆 복기·매도실', async () => {
  const said = []; let busy = true, on = false;
  const office = { people: { DESK: {}, WATCH: {} }, reviewStart: () => { on = true; return true; }, reviewEnd: () => { on = false; }, reviewOn: () => on, reviewArrived: () => true, reviewBusy: () => busy, say: (k, t) => said.push([k, t]) };
  const P = GR.makePlayer(office, { wait: async () => {}, hold: () => office.reviewBusy() });
  const s = Y.ylScript({ m: 'A', d: -0.5, w: 'stop', f: {}, cs: [], att: '' }, { rules: {}, alt: {} }, [], T0);
  assert.equal(await P.play(s), false); assert.equal(said.length, 0);
  busy = false; assert.equal(await P.play(s), true); assert.deepEqual([...new Set(said.map(x => x[0]))].sort(), ['DESK', 'WATCH']);
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /export const RVR = \[-12\.7, 1\.5, -6\.1, 4\.35/); assert.match(o3, /CEOR = \[-FX3, 5\.4, -6\.4/, '대표실 바로 위(북쪽) 옆 방');
  assert.match(o3, /office\.onRoom\('RVR'\)/);
  const main = read('app/js/main.js'); assert.match(main, /office\.onRoom = k => \{ if \(k === 'RVR'\) ylOpen\('rv'\); \}/); assert.match(main, /makePlayer\(office, \{ hold: \(\) => office\.reviewBusy\(\) \}\)/);
});

// 가짜 엔진 (🎯 v228.115 빗썸 실제 호가 표: 100원대는 1원 칸(1%)이라 값 3000원으로)
function fakeEng(cfg = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', feePct: 0.04, slippagePct: 0.05, ...cfg }, st: { positions: [], day: {} }, prices: { 'KRW-AAA': 3000, 'KRW-BTC': 1e8 }, ui: { say: (k, t) => calls.push(['say', k, t]) }, log: t => calls.push(['log', t]),
    dkBars: { 'KRW-AAA': { 1: { S: (() => { const S1 = cols(40, true), k = 3000 / S1.c.at(-1); for (const key of ['c', 'h', 'l']) S1[key] = S1[key].map(x => x * k); return S1; })() } } },
    async codeBuy(o) { calls.push(['buy', o]); const pos = { id: 'p1', market: o.m, via: o.via, entry: o.px, target: o.px * (1 + o.targetPct / 100), openedAt: Date.now(), tk: o.via.startsWith('tk:') ? { mm: 20, tr: 0.35 } : undefined, ...(o.extra ? o.extra({ avg: o.px }) : {}) }; this.st.positions.push(pos); return { pos }; },
    async close(pos) { this.st.positions = this.st.positions.filter(p => p !== pos); this.addCum({ pid: pos.id, via: pos.via, market: pos.market, name: 'AAA', pct: -0.6, pnl: -300, why: 'stop', entry: pos.entry, exit: pos.entry * 0.994, maxPct: 0.05, holdMin: 3, stopPct0: 0.5, targetPct0: 0.8, opened: new Date(pos.openedAt).toISOString() }); },
    addCum(t) { calls.push(['cum', t]); },
    async tick() {},
    deskTry() { return null; },
  };
  return { eng, calls };
}
test('🔗 고리: off 면 그냥 지나감 · 실전 규칙이면 안 삼 (막은 신호는 채점) · 반만 · 판 뒤 노트', async () => {
  mem.clear(); Y.ylReset();
  { const { eng, calls } = fakeEng({ yjLearn: 'off' }); assert.equal(Y.yjlInstall(eng), true); assert.equal(Y.yjlInstall(eng), false, '두 번 안 붙음');
    const o = { m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 };
    const r = await eng.codeBuy(o); assert.ok(r.pos); assert.equal(calls.find(c => c[0] === 'buy')[1], o, 'off: 같은 주문 그대로');
    await eng.close(r.pos); assert.equal(Y.ylLog().length, 0); }
  mem.clear(); Y.ylReset();
  Y.ylSave({ rules: { 'tk:brk:p85': { id: 'tk:brk:p85', key: 'tk:brk', rid: 'p85', ph: 'live', act: 'skip', lv: 1 }, 'desk:hi02': { id: 'desk:hi02', key: 'desk', rid: 'hi02', ph: 'live', act: 'half', lv: 1 } }, alt: {}, meet: {}, ev: [] });
  { const { eng, calls } = fakeEng(); Y.yjlInstall(eng);
    const r = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 });
    assert.match(r.no, /유진 손절 공부: 20봉 꼭대기 85%↑면 안 사기/); assert.equal(calls.filter(c => c[0] === 'buy').length, 0);
    assert.equal(eng.__yl.blk.length, 1, '막은 신호는 같은 계획대로 따라가며 채점');
    const r2 = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'desk', sizeK: 0.5 });
    assert.ok(r2.pos); assert.equal(calls.find(c => c[0] === 'buy')[1].sizeK, 0.25, '데스크는 반만');
    assert.equal(r2.pos.yl.L, 'desk'); assert.ok(r2.pos.yl.f.hi15 <= 0.2);
    await eng.close(r2.pos);
    const L = Y.ylLog(); assert.equal(L.length, 1); assert.equal(L[0].w, 'stop'); assert.ok(L[0].cs.includes('top')); assert.equal(L[0].att, 'B'); assert.equal(L[0].ok, 0, '판 뒤 30분은 더 봄');
    assert.ok(calls.some(c => c[0] === 'say' && c[1] === 'DESK' && /유진 손절 복기/.test(c[2])));
    const n = Y.ylFinal(L[0]); assert.equal(n.ok, 1); assert.equal(n.P, undefined, '값 길은 채점 뒤 지움'); }
  // 기록만 모드: 실전 규칙이 있어도 안 막음
  { const { eng, calls } = fakeEng({ yjLearn: 'shadow' }); Y.yjlInstall(eng);
    const r = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 }); assert.ok(r.pos); assert.equal(calls.find(c => c[0] === 'buy')[1].sizeK, 0.5); }

  // 📏 손절 한 칸 넓히기 (데스크만): 손절 폭 상한 안 · 크기 × 원래/새 (잃는 돈 그대로) · 목표 ≥ 2배 · 📏 넓은 손절·🛑 학습 손절 신호는 안 건드림 · 기술 길은 안 씀
  mem.clear(); Y.ylReset();
  Y.ylSave({ rules: {}, alt: { 'desk:wid': { id: 'desk:wid', key: 'desk', alt: 'wid', ph: 'live', lv: 1 }, 'tk:wid': { id: 'tk:wid', key: 'tk', alt: 'wid', ph: 'live', lv: 1 } }, meet: {}, ev: [] });
  { const { eng, calls } = fakeEng(); Y.yjlInstall(eng);
    eng.deskTry('KRW-AAA', { f: { A: 1 } });
    const r = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 1, targetPct: 1.5, via: 'desk', sizeK: 0.5 });
    const o = calls.filter(c => c[0] === 'buy').at(-1)[1];
    assert.ok(o.stopPct > 1 && o.stopPct <= 1.2 + 1e-9, `데스크 손절 상한 1.2% 안: ${o.stopPct}`);
    assert.ok(o.stopPct * o.sizeK <= 1 * 0.5 + 1e-9, '손절까지 잃는 돈 그대로 (줄기만)'); assert.ok(o.targetPct >= 2 * o.stopPct - 1e-9);
    assert.deepEqual(r.pos.yl.ap, ['wid']); assert.deepEqual(r.pos.yl.bp, { sl: 1, tg: 1.5, mm: r.pos.yl.bp.mm });
    eng.deskTry('KRW-BBB', { f: { A: 1 }, wide: 1.6 });
    await eng.codeBuy({ m: 'KRW-BBB', px: 3000, stopPct: 1, targetPct: 1.5, via: 'desk', sizeK: 0.5 });
    assert.equal(calls.filter(c => c[0] === 'buy').at(-1)[1].stopPct, 1, '📏 넓은 손절(ATR) 신호는 그대로');
    eng.deskTry('KRW-CCC', { f: { A: 1 }, ys: { s: 0.9, s0: 0.8 } });
    await eng.codeBuy({ m: 'KRW-CCC', px: 3000, stopPct: 1, targetPct: 1.5, via: 'desk', sizeK: 0.5 });
    assert.equal(calls.filter(c => c[0] === 'buy').at(-1)[1].stopPct, 1, '🛑 학습 손절 신호는 그대로');
    await eng.codeBuy({ m: 'KRW-DDD', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5 });
    assert.equal(calls.filter(c => c[0] === 'buy').at(-1)[1].stopPct, 0.5, '📐 기술 길 손절은 자동 맞춤 몫'); }
});

test('📊 유진 매수법 성적표: 데스크·기술 21개 줄 · 7일 합계 순 · 서버 → 폰 작게 (≤3KB)', () => {
  mem.clear(); Y.ylReset();
  const now = T0 + 3600e3, at = i => new Date(now - i * 60e3).toISOString();
  const trades = [
    { via: 'desk', mode: 'dry', pct: 0.5, pnl: 500, at: at(1), pid: 1, why: 'target' },
    { via: 'desk', mode: 'dry', pct: -0.6, pnl: -600, at: at(2), pid: 2, why: 'stop', dk: { trial: 1 } },
    { via: 'tk:box', mode: 'dry', pct: 0.8, pnl: 900, at: at(3), pid: 3, why: 'target' },
    { via: 'meet', mode: 'dry', pct: 2, pnl: 2000, at: at(4), pid: 4 },
  ];
  Y.ylLogSave([{ id: 2, m: 'A', c: now - 120e3, a: now - 300e3, G: 'desk:A', L: 'desk', i: 'trial', d: -0.6, w: 'stop', cs: ['top'], att: 'B', ok: 1 }]);
  const v = Y.ylView({ mode: 'dry' }, now, { trades });
  assert.deepEqual(v.top, [3, 800, 3, 800], '오늘·7일 유진 전체 (회의 거래는 뺌)');
  assert.equal(v.r[0][0], 'k:box', '7일 합계 순'); assert.ok(v.r.some(r => r[0] === 'd:trial' && r[9] === 1 && r[10] === 1));
  assert.equal(v.r.filter(r => r[0].startsWith('k:')).length, 21);
  const sl = Y.ylSlim(v); assert.ok(new TextEncoder().encode(JSON.stringify(sl)).length <= YL.emitMax);
  const back = Y.ylIn(JSON.parse(JSON.stringify(sl))); assert.equal(back.r[0][0], 'k:box'); assert.equal(back.top[3], 800);
  const html = Y.ylSheetHtml(back, s => String(s)); assert.match(html, /박스 상단 돌파/); assert.match(html, /합계/); assert.match(html, /손절 \(산\/판\)/);
  assert.match(Y.ylCardHtml(back), /data-yl="sheet"/); assert.equal(Y.ylIn(null), null); assert.equal(Y.ylIn({ r: 'x' }), null);
  assert.match(read('app/js/srvhost.js'), /yl: \(\(\) => \{ try \{ return ylSumC\(/); assert.match(read('app/js/viewer.js'), /st\.ylView = M\.yl \? ylIn\(M\.yl\)/);
});

test('🧭 하이쿠 회의: 13시·21시 · 손절 3번↑ · 25원 · 생각 끄고 한 번 더 · 아이디어는 연습 실험으로만', async () => {
  mem.clear(); Y.ylReset();
  const h13 = Date.parse('2026-12-20T04:10:00Z'); // 13:10 KST
  Y.ylLogSave([1, 2, 3].map(i => ({ id: i, m: 'A', c: h13 - i * 60e3, a: h13 - i * 120e3, G: 'tk:brk', L: 'tk', d: -0.6, w: 'stop', cs: ['top'], att: 'B', ok: 1, f: {} })));
  assert.ok(Y.ylMeetDue(Y.ylLoad(), Y.ylLog(), h13)); assert.equal(Y.ylMeetDue(Y.ylLoad(), Y.ylLog(), h13 + 3600e3), null, '14시는 아님');
  const said = [], q = [], sent = [], asks = [];
  const eng = { llm: { ready: true }, cfg: {}, ui: { say: (k, t) => said.push([k, t]) } };
  const ask = async (e, p, noThink) => { asks.push(noThink); if (!noThink) throw new Error('잘림'); return { summary: '꼭대기 매수가 많았어요', ideas: [{ who: 'YUJIN', what: '고점 0.3% 안 반만', test: '그림자 30건' }] }; };
  const m = await Y.ylMeetTick(eng, h13, { ask, send: (t) => sent.push(t), cost: () => 0, q: x => (q.push(x), { ok: true }) });
  assert.deepEqual(asks, [false, true]); assert.equal(m.sum, '꼭대기 매수가 많았어요'); assert.equal(q.length, 1); assert.equal(sent.length, 1);
  assert.deepEqual(said.map(x => x[0]), ['DESK', 'WATCH']);
  assert.equal(await Y.ylMeetTick(eng, h13 + 60e3, { ask, cost: () => 0 }), null, '같은 시간대 한 번');
  const p = Y.ylMeetPrompt(Y.ylLog(), Y.ylLoad()); assert.match(p.system, /그림자 실험으로만/);
  assert.equal(Y.YL.maxTokens >= 3000, true); assert.equal(Y.YL.capKRW, 25); assert.equal(Y.YL.who, 'YJM');
  assert.match(read('app/js/names.js'), /YJM: \['🧭 유진·지훈 회의'/);
  // 예산 다 씀이면 안 부름
  mem.clear(); Y.ylReset(); Y.ylLogSave([1, 2, 3].map(i => ({ id: i, m: 'A', c: h13 - i * 60e3, a: h13 - i * 120e3, G: 'tk:brk', L: 'tk', d: -0.6, w: 'stop', ok: 1 })));
  let n = 0; const r = await Y.ylMeetTick(eng, h13, { ask: async () => { n++; return {}; }, cost: () => 24 }); assert.equal(n, 0); assert.match(r.skip, /25원/);
});
