// 📌 v228.125 연구소 메모 게시판 (고르기 · 균형 · 맞추기 · 그림자 → 실전 · 크기 · 한 줄 · 떼어짐 · 폰 · 크기 · 고리)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/labmemo.js');
const L3 = await import('../../app/js/labmemo3d.js');
const SS = await import('../../app/js/seatsplit.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-27T06:00:00Z'); // 한국 15시
const H = 3600e3, D = 864e5;
const B = o => new TextEncoder().encode(JSON.stringify(o)).length;
const F = (src, n, mean, t, o = {}) => ({ src, ko: src, n, mean, t, cond: L.lmMap(src), ...o });

test('lmMap: 게시판 꼬리표 → 정해진 말 · 못 바꾸면 null (보기만)', () => {
  assert.deepEqual(L.lmMap('ext:sg:base'), { d: 'o', b: 'n' });
  assert.deepEqual(L.lmMap('ext:sg:inj'), { d: 'o', b: 'j' });
  assert.deepEqual(L.lmMap('ext:sg:ubs'), { d: 'o', b: 'u' });
  assert.deepEqual(L.lmMap('chase'), { d: 'mo', b: 'y' });
  assert.deepEqual(L.lmMap('ed:chase:y'), { d: 'mo', b: 'y' });
  assert.deepEqual(L.lmMap('ed:hour:14'), { d: 'h', b: '12' });
  assert.deepEqual(L.lmMap('ed:sp:c'), { d: 'hs', b: 'c' });
  assert.deepEqual(L.lmMap('ss:q:c'), { d: 'q', b: 'c' });
  assert.deepEqual(L.lmMap(L.LM_RK.mom), { d: 'mo', b: 'y' });
  assert.equal(L.LM_RK.mom, 'rule:ch15.gt.1&vr.gt.2|1|1.5|30');
  assert.deepEqual(L.lmMap(L.LM_RK.tight), { d: 'hs', b: 'a' });
  for (const s of ['hb:res', 'up:binance:x', 'be', 'bp', 'ed:sc:a', 'ed:lane:x', 'ext:tgt:live', 'ed:hour:x', 'ss:zz:a', 'ss:o:-', 'ss:sp:z', '']) assert.equal(L.lmMap(s), null, s);
});

test('lmPick: |t| 3↑ · n 30↑ · 날 3↑ · 코인 8↑ · 3개까지 · 정해진 말 먼저 · 보기만도 판에', () => {
  const f = [
    F('ext:sg:base', 120, -0.32, -5.7), F('chase', 40, -0.5, -3.4), F('ed:hour:3', 50, -0.4, -2.9), // t 2.9 → 빠짐
    F('ss:q:c', 25, -0.9, -4), // n 25 → 빠짐
    F('ss:x:c', 60, -0.4, -4, { days: 2 }), // 날 2 → 빠짐
    F('ss:hs:c', 60, -0.4, -4, { coins: 5 }), // 코인 5 → 빠짐
    F('be', 300, -0.2, -6), // 보기만 (null)
  ];
  const { add } = L.lmPick(f, [], NOW);
  assert.equal(add.length, 3);
  assert.deepEqual(add.map(m => m.src), ['ext:sg:base', 'chase', 'be']);
  assert.equal(add[2].cond, null);
  for (const m of add) { assert.equal(m.ph, 'shadow'); assert.equal(m.at, NOW); assert.equal(m.dir, -1); assert.ok(m.ko.length <= 40); }
});

test('lmPick 균형: ⚠ 만이면 가장 좋은 ✅ (t 3↑ · 없으면 2.5↑) · 판이 차면 약한 ⚠ 를 바꿈 · 같은 조건 안 겹침', () => {
  const neg = [F('ext:sg:base', 120, -0.32, -5.7), F('chase', 40, -0.5, -3.4), F('ss:hs:c', 60, -0.4, -4, { days: 4, coins: 10 })];
  const a = L.lmPick([...neg, F('ss:q:b', 80, 0.21, 2.7, { days: 4, coins: 12 })], [], NOW).add;
  assert.equal(a.length, 3); assert.ok(a.some(m => m.dir > 0 && m.src === 'ss:q:b')); assert.ok(a.some(m => m.dir < 0));
  const b = L.lmPick([...neg, F('ss:q:b', 80, 0.21, 2.7), F('ss:o:j', 90, 0.3, 3.5)], [], NOW).add;
  assert.ok(b.some(m => m.src === 'ss:o:j')); assert.ok(!b.some(m => m.src === 'ss:q:b'));
  assert.equal(L.lmPick([...neg, F('ss:q:b', 80, 0.21, 2.2)], [], NOW).add.filter(m => m.dir > 0).length, 0); // 2.5 아래 → 없음
  // 이미 붙은 ⚠ 3개 (그림자) → 가장 약한 것 떼고 ✅
  const keep = neg.map(x => L.lmMemo(x, NOW - H));
  const r = L.lmPick([F('ss:o:j', 90, 0.3, 3.5)], keep, NOW);
  assert.equal(r.add.length, 1); assert.equal(r.add[0].dir, 1); assert.equal(r.drop.length, 1);
  // 같은 조건(mo:y)은 두 번 안 붙음
  const keep2 = [L.lmMemo(F('chase', 40, -0.5, -3.4), NOW - H)];
  assert.equal(L.lmPick([F(L.LM_RK.mom, 50, -0.3, -3.2)], keep2, NOW).add.filter(m => m.cond?.d === 'mo').length, 0);
});

test('lmFromSeats: 쪼개 보기 칸 (같은 코인 60분 안 앞 줄만) · 날·코인 · 거의 전부인 칸은 안 함', () => {
  const sg = [], ss = [];
  for (let i = 0; i < 40; i++) {
    const at = NOW - (i + 2) * 3 * H, m = `KRW-C${i % 10}`, mo = i % 2 === 0;
    sg.push({ m, at, k: 'c', g: [0, mo ? -0.6 + (i % 3) * 0.05 : 0.2 + (i % 3) * 0.05, 1], o: 'n' });
    sg.push({ m, at: at + 10 * 60e3, k: 'c', g: [0, 5, 1] }); // 60분 안 둘째 줄 → 빠짐
    ss.push({ m, at, k: 'meet', q: mo ? 1.5 : 0.3, x: mo ? 3 : 1 });
  }
  const f = L.lmFromSeats({ sg, ss, now: NOW });
  const moy = f.find(x => x.src === 'ss:mo:y');
  assert.ok(moy); assert.equal(moy.n, 20); assert.ok(moy.mean < 0); assert.ok(moy.t < -3); assert.ok(moy.days >= 3); assert.equal(moy.coins, 5);
  assert.ok(!f.some(x => x.src === 'ss:o:n')); // 전부 보통 출신 → 안 함
});

test('맞추기: 몰린 오름 (15분 +1%↑ & 5분/1시간 2배↑) 경계가 쪼개 보기 ssKeys 와 같음 · 유진은 시세 칸만', () => {
  for (const [q, x] of [[1, 3], [1.01, 2], [1.01, 2.01], [0.5, 5], [2, 1.9]]) {
    const K = L.lmFeatTech({ stopPct: 1.5, spread: 0.1 }, { x: { r15: q, vx: x }, now: NOW });
    assert.equal(K.mo, SS.ssKeys({ at: NOW }, { q, x }).mo, `${q},${x}`);
  }
  const mo = L.lmMemo(F('chase', 40, -0.5, -3.4), NOW), og = L.lmMemo(F('ext:sg:base', 120, -0.3, -5), NOW), hs = L.lmMemo(F('ss:hs:c', 60, 0.4, 4), NOW);
  const K = L.lmFeatTech({ stopPct: 1.5, spread: 0.4 }, { x: { r15: 1.5, vx: 3 }, now: NOW });
  assert.deepEqual(K, { mo: 'y', h: '15', sp: 'b', hs: 'c', q: 'c', x: 'c' });
  assert.deepEqual(L.lmMatch(K, [mo, og, hs], 'tech').map(m => m.id), [mo.id, hs.id]); // 출신(o)은 유진 매수엔 없음
  const pick = { market: 'KRW-A', ticker: { price: 100, value24hKRW: 3e10, chg24h: 2 }, book: { spreadPct: 0.4 }, sim: { stopPct: 1.5 } };
  const KM = L.lmFeatMeet(pick, { o: 'n', x: { r15: 1.5, vx: 3 }, via: 'meet', now: NOW });
  assert.equal(KM.o, 'n'); assert.equal(KM.mo, 'y'); assert.equal(KM.k, 'meet'); assert.equal(KM.w, 'ps');
  assert.equal(L.lmMatch(KM, [mo, og, hs], 'meet').length, 3);
  assert.equal(L.lmFeatMeet(pick, { now: NOW }).o, undefined); // 출신 모르면 안 맞춤
  assert.equal(L.lmMatch(KM, [{ ...og, ph: 'off' }], 'meet').length, 0); // 떼어짐은 안 맞춤
});

test('크기: ⚠ ×0.85 · ✅ ×1.15 · 원래 크기의 ×0.5 ~ ×1.5 안 · 유진 공부가 이미 줄인 것보다 더 안 줄임', () => {
  assert.equal(L.lmKOf([{ dir: -1 }, { dir: -1 }]), 0.85);
  assert.equal(L.lmKOf([{ dir: 1 }]), 1.15);
  assert.equal(+L.lmKOf([{ dir: 1 }, { dir: -1 }]).toFixed(4), +(0.85 * 1.15).toFixed(4));
  assert.equal(L.lmSize(0.5, 0.5, 0.85), 0.425);
  assert.equal(L.lmSize(0.5, 0.5, 1.15), 0.575);
  assert.equal(L.lmSize(0.25, 0.5, 0.85), 0.25); // 유진 ×0.5 → 바닥이라 그대로
  assert.equal(L.lmSize(0.2, 0.5, 0.85), 0.2); // 이미 바닥 아래 → 더 안 줄임
  assert.equal(L.lmSize(0.27, 0.5, 0.85), 0.25); // 바닥까지만
  assert.equal(L.lmSize(0.7, 0.5, 1.15), 0.75); // 천장 ×1.5
  assert.equal(L.lmSize(0.8, 0.5, 1.15), 0.8); // 이미 천장 위 → 더 안 키움
  assert.equal(L.lmSize(0.5, 0.5, 1), 0.5);
});

// 줄 만들기: 맞은 n 개 (값 base + d) · 안 맞은 n 개 (값 base)
const rowsFor = (memo, n, d, { from = NOW, step = 40 * 60e3, coins = 10, dec = null, ln = false } = {}) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const at = from + i * step, m = `KRW-X${i % coins}`, j = ((i * 7) % 5 - 2) * 0.05;
    out.push({ m, at, px: 100, ids: [memo.id], v: 0.1 + d + j, ...(dec ? { d: dec(i) } : {}), ...(ln ? { ln: [memo.id] } : {}) });
    out.push({ m: `KRW-Y${i % coins}`, at: at + 1000, px: 100, ids: [], v: 0.1 - j, ...(dec ? { d: 0 } : {}) });
  }
  return out;
};

test('그림자 → 실전: 맞은 20↑ · t 1.5↑ (메모 쪽) · 🧮 심판 refOk(lm:id) 통과해야 · 20 아래면 안 감 · ⚙ 기록만이면 안 감', () => {
  const memo = L.lmMemo(F('chase', 40, -0.5, -3.4), NOW);
  const calls = [];
  const judge = (id, x, o) => { calls.push({ id, x, o }); return true; };
  let s = { log: rowsFor(memo, 15, -0.4), tk: [] };
  assert.equal(L.lmStep(memo, s, NOW + 2 * D, { judge }), ''); assert.equal(memo.ph, 'shadow'); assert.equal(calls.length, 0);
  s = { log: rowsFor(memo, 30, -0.4), tk: [] };
  assert.equal(L.lmStep(memo, s, NOW + 2 * D, { md: 'shadow', judge }), ''); assert.equal(calls.length, 0);
  assert.equal(L.lmStep(memo, s, NOW + 2 * D, { judge: () => false }), ''); assert.equal(memo.ph, 'shadow');
  assert.equal(L.lmStep(memo, s, NOW + 2 * D, { judge }), 'live');
  assert.equal(memo.ph, 'live'); assert.equal(calls[0].id, `lm:${memo.id}`); assert.ok(calls[0].x.rows.length >= 20); assert.ok(calls[0].x.rows.every(r => r.v > 0)); assert.ok(calls[0].x.t > 1.5);
  // 방향: ✅ 메모에 맞은 줄이 나쁘면 안 감
  const pos = L.lmMemo(F('ss:o:j', 90, 0.3, 3.5), NOW);
  assert.equal(L.lmStep(pos, { log: rowsFor(pos, 30, -0.4), tk: [] }, NOW + 2 * D, { judge }), '');
});

test('그림자 → 실전: 진짜 심판 (labrf · 앞뒤 절반 · 코인 · 날)', async () => {
  const RF = await import('../../app/js/labrf.js');
  RF.rfReset(); RF.rfArm(() => ({ refGate: 'on' }));
  const memo = L.lmMemo(F('chase', 40, -0.5, -3.4), NOW);
  const s = { log: rowsFor(memo, 60, -0.5, { step: H }), tk: [] };
  const r = L.lmStep(memo, s, NOW + 2.6 * D);
  assert.equal(r, 'live', JSON.stringify(RF.rfLoad().v[`lm:${memo.id}`]));
  RF.rfArm(null);
});

test('실전 뒤: 맞은 15↑ t −1 아래 → 떼어짐 · 계속 좋으면 ✅ 검증됨 · 승우 매수율 30%↓ 이득 없음 → 떼어짐 · 3일 · 7일', () => {
  const judge = () => true;
  const mk = () => { const m = L.lmMemo(F('chase', 40, -0.5, -3.4), NOW); m.ph = 'live'; m.liveAt = NOW; m.b0 = [20, 10]; m.m0 = 0.4; return m; };
  let m = mk();
  assert.equal(L.lmStep(m, { log: rowsFor(m, 16, 0.4), tk: [] }, NOW + D, { judge }), 'off'); assert.equal(m.why, '실전 성적 나쁨');
  m = mk();
  assert.equal(L.lmStep(m, { log: rowsFor(m, 22, -0.4), tk: [] }, NOW + D, { judge }), 'ok'); assert.equal(m.ph, 'ok');
  m = mk();
  assert.equal(L.lmStep(m, { log: rowsFor(m, 12, -0.3, { dec: i => (i < 2 ? 1 : 0), ln: true }), tk: [] }, NOW + D, { judge }), 'off'); assert.match(m.why, /매수 30%/);
  m = mk(); m.m0 = 0.1;
  assert.notEqual(L.lmStep(m, { log: rowsFor(m, 12, -0.3, { dec: i => (i < 2 ? 1 : 0), ln: true }), tk: [] }, NOW + D, { judge }), 'off'); // 이득이 있으면 그대로
  m = mk(); assert.equal(L.lmStep(m, { log: [], tk: [] }, NOW + 3 * D + 1, { judge }), 'off'); assert.equal(m.why, '3일 지남');
  m = mk(); m.ph = 'ok'; assert.equal(L.lmStep(m, { log: [], tk: [] }, NOW + 5 * D, { judge }), '');
  assert.equal(L.lmStep(m, { log: [], tk: [] }, NOW + 7 * D + 1, { judge }), 'off'); assert.equal(m.why, '7일 지남');
  const v = L.lmMemo(F('be', 300, -0.2, -6), NOW); assert.equal(L.lmStep(v, { log: [], tk: [] }, NOW + D, { judge }), ''); assert.equal(v.ph, 'shadow'); // 보기만은 증명 안 함
});

test('엔진 고리: 유진 크기 (그림자 = 기록만 · 실전 ×0.85 · 바깥 고리 원래 크기) · 한 줄은 실전 메모에 맞을 때만 · 회의 줄 · 결과 채우기 · 1분 틱 회의 뒤 붙임', async () => {
  mem.clear(); L.lmReset();
  const memo = L.lmMemo(F('chase', 40, -0.5, -3.4), NOW - H), posm = L.lmMemo(F('ss:o:j', 90, 0.3, 3.5), NOW - H);
  S.save(L.LM.key, { mem: [memo, posm], log: [], tk: [] });
  const seen = [];
  const eng = { cfg: { labMemo: 'auto' }, prices: {}, skFresh: () => ({ by: { 'KRW-A': { r15: 1.5, vx: 3 } } }), async codeBuy(o) { seen.push(o); return { pos: { id: 'p' + seen.length } }; } };
  assert.equal(L.lmInstall(eng, { trades: () => [] }), true);
  // 유진 공부 고리 흉내 (반만)
  const inner = eng.codeBuy; eng.codeBuy = function (o0, ...a) { return inner.call(this, { ...o0, sizeK: (o0.sizeK ?? 0.5) * 0.5 }, ...a); };
  assert.equal(L.lmInstallOuter(eng), true);
  const o0 = { m: 'KRW-A', via: 'tk:ema', sizeK: 0.5, stopPct: 1.5, spread: 0.1 };
  await eng.codeBuy(o0, NOW);
  assert.equal(seen[0].sizeK, 0.25); assert.equal(seen[0].lmB, undefined); // 그림자: 크기 그대로 · lmB 는 지움
  let s = L.lmLoad(); assert.equal(s.tk.length, 1); assert.deepEqual(s.tk[0].ids, [memo.id]); assert.equal(s.tk[0].kw, 0.85); assert.equal(s.tk[0].ka, undefined); assert.equal(s.tk[0].pid, 'p1');
  // 실전
  s.mem[0].ph = 'live'; S.save(L.LM.key, s);
  await eng.codeBuy({ ...o0, sizeK: 0.6 }, NOW);
  assert.equal(seen[1].sizeK, 0.3); // 0.6 → 유진 0.3 · 바닥 0.5×0.6=0.3 → 더 안 줄임
  eng.codeBuy = inner; seen.length = 0; // 유진 고리 없이
  await L.lmInstallOuter({}); await eng.codeBuy({ ...o0, sizeK: 0.6 }, NOW);
  assert.equal(seen[0].sizeK, 0.51);
  await eng.codeBuy({ m: 'KRW-A', via: 'meet', sizeK: 0.6 }, NOW); assert.equal(seen[1].sizeK, 0.6); // 회의 길은 안 건드림
  // 한 줄
  const pick = { market: 'KRW-A', ticker: { price: 100 }, book: { spreadPct: 0.1 }, sim: { stopPct: 1.5 } };
  const ctx = { cfg: eng.cfg, snap: { sgM: { o: { 'KRW-A': 'j' } } } };
  const line = L.lmLine(pick, ctx, 'ACE', NOW);
  assert.match(line, /^📌 연구소 메모: ⚠ 거래대금 몰린 오름 60분 −0\.50% \(n40 t−3\.4\)$/);
  assert.ok(line.split('\n').length <= 2 && line.split('\n').every(x => x.length <= 80));
  assert.equal(L.lmLine({ ...pick, market: 'KRW-B' }, ctx, 'ACE', NOW), ''); // 안 맞음
  assert.equal(L.lmLine(pick, { ...ctx, cfg: { labMemo: 'shadow' } }, 'ACE', NOW), ''); // 기록만
  s = L.lmLoad(); s.mem[1].ph = 'live'; S.save(L.LM.key, s);
  const two = L.lmLine(pick, ctx, 'INSP', NOW).split('\n'); assert.equal(two.length, 2); assert.ok(two.some(x => x.includes('✅')));
  // 회의 줄 (v175Res 고리)
  const Eng = function () {}; Eng.prototype.v175Res = function () { return 'ok'; };
  L.lmInstallProto(Eng); L.lmInstallProto(Eng);
  const res = { market: 'KRW-A', decision: 'BUY', others: [{ market: 'KRW-B', decision: 'HOLD' }] };
  const snap = { picks: [pick, { market: 'KRW-B', ticker: { price: 50 } }], sgM: { o: { 'KRW-A': 'j' } } };
  assert.equal(Eng.prototype.v175Res.call({}, res, snap), 'ok'); assert.equal(L.lmLoad().log.length, 0); // 다른 엔진은 안 적음
  Object.setPrototypeOf(eng, Eng.prototype); eng.via = 'meet';
  assert.ok(L.lmLine(pick, ctx, 'ACE')); // 지금 시각으로 한 줄 (회의 끝 고리가 15분 안 한 줄을 봄)
  assert.equal(eng.v175Res(res, snap), 'ok');
  s = L.lmLoad(); assert.equal(s.log.length, 2);
  const ra = s.log.find(r => r.m === 'KRW-A'); assert.equal(ra.d, 1); assert.ok(ra.ids.includes(memo.id)); assert.ok(ra.ln.includes(memo.id));
  // 결과 채우기
  const n = L.lmFill(s, { prices: { 'KRW-A': 101, 'KRW-B': 49 }, trades: [{ pid: 'p1', pct: -0.7 }], now: Date.now() + 61 * 60e3 });
  assert.ok(n >= 3); assert.equal(s.log.find(r => r.m === 'KRW-A').v, 1); assert.equal(s.tk.find(r => r.pid === 'p1').v, -0.7);
  // 1분 틱: 연구 회의 끝 → 고르기 · 붙임
  mem.clear(); L.lmReset();
  const bm = { last: { id: 'm261227-1' }, posts: [{ what: 'ext:sg:base', ko: '🧑‍💼 보통 AI 자리 코인 60분 뒤', effect: { n: 120, mean: -0.317, t: -5.73 } }, { what: 'chase', ko: '🪝 추격', effect: { n: 40, mean: -0.5, t: -3.4 } }, { what: 'rf', effect: { n: 9, mean: null, t: 3 } }] };
  let st = L.lmTick({ cfg: {} }, { now: NOW, src: { bm, sg: [], ss: [] }, trades: [] });
  assert.equal(st.mem.length, 2); assert.equal(st.pin, NOW); assert.equal(st.mid, 'm261227-1');
  st = L.lmTick({ cfg: {} }, { now: NOW + 60e3, src: { bm, sg: [], ss: [] }, trades: [] }); assert.equal(st.pin, NOW); // 같은 회의 → 다시 안 붙임
  assert.equal(L.lmTick({ cfg: { labMemo: 'off' } }, { now: NOW }), null);
});

test('폰: 보기만 (서버 보기면 고리가 아무것도 안 함) · lmIn 다듬기 · ≤1.5KB · 카드 · 코르크 판 쪽지', async () => {
  mem.clear(); L.lmReset();
  const memo = L.lmMemo(F('chase', 40, -0.5, -3.4), NOW);
  S.save(L.LM.key, { mem: [memo], log: [], tk: [] });
  const seen = [];
  const eng = { cfg: {}, async codeBuy(o) { seen.push(o); return {}; } };
  L.lmInstall(eng, { on: () => false });
  await eng.codeBuy({ m: 'KRW-A', via: 'desk', sizeK: 0.5, stopPct: 1.5 }, NOW);
  assert.equal(seen[0].sizeK, 0.5); assert.equal(L.lmLoad().tk.length, 0);
  assert.equal(L.lmLine({ market: 'KRW-A', ticker: { price: 1 } }, { cfg: {} }), '');
  // 다듬기
  const x = L.lmIn({ on: 1, pin: NOW, pn: 2, cost: 3, mem: [['lmabc<', 1, '<b>x</b>'.repeat(20), 'mo:y', 'live', 40, -50, -34, 22, 12, 'b', ''], ['z', -1, 'y', 'zz:q', 'hack', -5, 'x', null, 1, null, 'q', 'w'.repeat(99)], 'bad'] });
  assert.equal(x.mem.length, 2); assert.ok(!x.mem[0][2].includes('<')); assert.ok(x.mem[0][2].length <= 40); assert.equal(x.mem[1][3], ''); assert.equal(x.mem[1][4], 'shadow'); assert.equal(x.mem[1][5], 0); assert.equal(x.mem[1][10], ''); assert.ok(x.mem[1][11].length <= 24);
  assert.deepEqual(L.lmIn({ on: 0 }), { on: 0 }); assert.equal(L.lmIn(null), null);
  // 크기
  const big = { mem: Array.from({ length: 12 }, (_, i) => ({ ...L.lmMemo(F(`ss:q:${'abc'[i % 3]}`, 99999, -0.123456, -12.34), NOW), id: 'lm' + i, ko: '가'.repeat(40), ph: i > 2 ? 'off' : 'live', why: '나'.repeat(24), e: [999, -0.5, -9] })), log: [], tk: [] };
  const v = L.lmSlim(L.lmView({}, NOW, big)); assert.ok(B(v) <= 1500, B(v)); assert.ok(v.mem.length >= 3);
  assert.deepEqual(L.lmIn(v), L.lmIn(JSON.parse(JSON.stringify(v))));
  // 카드 · 시트
  const h = L.lmCardHtml(L.lmIn(v), s => String(s).replace(/</g, '&lt;'), NOW);
  assert.match(h, /⚠ 주의/); assert.match(h, /실전/); assert.match(h, /예상 \+\d+원\/일/); assert.match(L.lmRvHtml(L.lmIn(v), s => s), /📌 연구소 메모 게시판/);
  assert.match(L.lmCardHtml({ on: 0 }), /꺼져/); assert.match(L.lmCardHtml({ on: 1, mem: [], cost: 0, pin: 0 }), /아직 붙은 메모가 없어요/);
  assert.deepEqual(L.lmNotes(L.lmIn(v)).length, 3);
  // 3D: 처음 본 값은 10분 안 붙인 것만 걸음 · 바뀌면 걸음 · 값이 오기 전엔 기억 안 함
  const st = {};
  assert.equal(L3.lmVisitStart(st, undefined, NOW), false); assert.equal(st.pin, undefined);
  assert.equal(L3.lmVisitStart(st, { on: 1, pin: NOW - 3600e3 }, NOW), false);
  assert.equal(L3.lmVisitStart(st, { on: 1, pin: NOW - 3600e3 }, NOW), false);
  assert.equal(L3.lmVisitStart(st, { on: 1, pin: NOW }, NOW + 1000), true);
  assert.equal(L3.lmVisitStart({}, { on: 1, pin: NOW }, NOW + 1000), true);
  const ops = []; const g = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => ops.push(k)), set: (t, k, v) => { t[k] = v; return true; } });
  L3.lmDrawBoard(g, [[-1, '추격', 'live'], [1, '💪 더하기', 'ok']]); assert.ok(ops.filter(k => k === 'fillText').length >= 4);
});

test('고리·화면 자리 (소스): agents 두 줄 · 서버 lm · 폰 lmView · sw · ⚙ · 카드 · 3D · 고정 파일 그대로', () => {
  const ag = read('app/js/agents.js');
  assert.match(ag, /import \{ lmLine \} from '\.\/labmemo\.js';/);
  assert.match(ag, /const lmA = skip \? '' : \(\(\) => \{ try \{ return lmLine\(pick, ctx, 'ACE'\); \} catch \{ return ''; \} \}\)\(\);/);
  assert.match(ag, /\$\{lmA \? `\\n\\n\$\{lmA\}` : ''\}(?:\$\{mxA \? `\\n\\n\$\{mxA\}` : ''\})?(?:\$\{mwUser\(ctx\)\})?`, \/\/ 🔍/); // 🧪 v228.x 지난 실수 줄(mxA)이 연구소 메모 뒤에 붙음
  assert.match(ag, /lmLine\(pick, ctx, 'INSP'\)/);
  assert.equal((ag.match(/lmLine\(/g) || []).length, 2);
  assert.doesNotMatch(read('app/js/dainmix.js'), /lmLine/);
  assert.match(read('app/js/srvhost.js'), /lmo: \(\(\) => \{ try \{ return lmViewC\(cfg, now\); \} catch \{ return null; \} \}\)\(\)/);
  assert.match(read('app/js/viewer.js'), /st\.lmoView = M\.lmo \? lmoIn\(M\.lmo\) : undefined;/);
  const sw = read('app/sw.js'); for (const f of ['js/labmemo.js', 'js/labmemo3d.js']) assert.ok(sw.includes(`'${f}'`), f);
  const mn = read('app/js/main.js');
  assert.ok(mn.indexOf('lmInstall(engine') < mn.indexOf('yjlInstall(engine') && mn.indexOf('yjlInstall(engine') < mn.indexOf('lmInstallOuter(engine)'), '안쪽 고리 → 유진 공부 → 바깥 고리');
  assert.ok(mn.indexOf('tkInstall(engine') < mn.indexOf('lmInstall(engine'));
  assert.match(mn, /ylRvHtml\(v, esc\) \+ lmRvHtml\(lmNow\(\), esc\)/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/labmemo\.js'\)\.then\(m => m\.lmInstallProto\(Engine\)\)/);
  assert.match(read('app/js/store.js'), /labMemo: 'auto',/);
  const ix = read('app/index.html'); assert.match(ix, /<select name="labMemo">/); assert.match(ix, /<div id="lmcard"><\/div>/);
  const o3 = read('app/js/office3d.js'); assert.match(o3, /lmBoard3\(kit3\(T\), stat\)/); assert.match(o3, /lmv\.step\(o, t, dt\)/); assert.match(o3, /room\.lmb\?\.hit\(proj, x, y\)/);
  assert.match(read('app/README.md'), /## v228\.\d+ 📌 연구소 메모 게시판/);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js']) assert.doesNotMatch(read(`app/js/${f}`), /labmemo|lmLine/, f);
  assert.doesNotMatch(read('app/js/labhr.js'), /labmemo/);
});

test('🔧 검사: 성적으로 떼어진 메모는 다음 회의에 3일 다시 안 붙음 (기한으로 떼어진 건 다시 붙을 수 있음)', () => {
  const judge = () => true, f = F('chase', 40, -0.5, -3.4), m = L.lmMemo(f, NOW); m.ph = 'live'; m.liveAt = NOW;
  const rows = [...Array(16)].map((_, i) => ({ m: `KRW-A${i}`, at: NOW + i * 60e3, v: i % 2 ? 0.5 : 0.3, ids: [m.id] })).concat([...Array(10)].map((_, i) => ({ m: `KRW-B${i}`, at: NOW + i * 60e3, v: i % 2 ? -0.3 : -0.2, ids: [] })));
  const s = { mem: [m], log: rows, tk: [] };
  assert.equal(L.lmStep(m, s, NOW + D, { judge }), 'off'); assert.ok(s.ban[m.id] > NOW + 3 * D);
  const pos = F('ss:h:9', 60, 0.3, 3.5, { days: 5, coins: 12 });
  const bm = { last: { id: 'X1' }, posts: [{ what: 'chase', ko: '추격', effect: { n: 40, mean: -0.5, t: -3.4 } }, { what: 'ss:h:9', ko: '9시', effect: { n: 60, mean: 0.3, t: 3.5 } }] };
  assert.equal(L.lmBoardUpdate(s, NOW + D + 1, { bm, sg: [], ss: [] }), 1);
  assert.ok(!s.mem.some(x => x.ph !== 'off' && x.id === m.id)); assert.ok(s.mem.some(x => x.ph === 'shadow' && x.id === L.lmMemo(pos).id));
  const s2 = { mem: [], log: [], tk: [], ban: { [m.id]: NOW + D - 1 } }; // 기한 지난 금지
  assert.ok(L.lmBoardUpdate(s2, NOW + D, { bm, sg: [], ss: [] }) >= 1); assert.ok(s2.mem.some(x => x.id === m.id));
  const e = L.lmMemo(f, NOW); const s3 = { mem: [e], log: [], tk: [] }; L.lmStep(e, s3, NOW + 3 * D + 1, { judge }); assert.equal(e.why, '3일 지남'); assert.ok(!s3.ban);
});
