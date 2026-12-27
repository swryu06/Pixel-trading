// 🔧 v178 B: 기록 한 번에 쓰기 · 저장 공간 · 교훈 보호 · 백업 복원 · 속도
//  ① 회의 예측 줄을 모아 한 번에 씀 ② 저장 예산 (예측 4550 · AI 밖 줄 400 · 꽉 차면 AI 밖 줄 → 직원 줄 → 점수판 · 폰에서 안 지움 + 알림)
//  ③ 기록이 모자라서 못 센 증명 교훈은 만료하지 않음 ④ 📋 칩: 한 번 푼 예측을 같이 씀 · 그대로면 다시 안 셈
//  ⑤ 1초 화면: 시간대 쉼 · 경제 일정 칩 캐시 ⑥ 백업 불러오기: 중요한 것부터 · 미리 줄임 · 일부면 알림 ⑦ 5분봉 메모리 ⑧ 서비스 워커 아이콘
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map(), io = { get: {}, set: {} };
globalThis.localStorage = {
  getItem: k => { io.get[k] = (io.get[k] || 0) + 1; return mem.has(k) ? mem.get(k) : null; },
  setItem: (k, v) => { io.set[k] = (io.set[k] || 0) + 1; mem.set(k, String(v)); },
  removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i],
};
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const T = await import('../../app/js/talk.js');
const B = await import('../../app/js/backup.js');
const H = await import('../../app/js/hourgate.js');
const V = await import('../../app/js/v175.js');
const MK = await import('../../app/js/market.js');
const { kitRows } = await import('../../app/js/kit.js');
const O = await import('../../app/js/owner.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const resetIO = () => { io.get = {}; io.set = {}; };
const DAY = 86400e3, T0 = Date.parse('2026-12-01T01:00:00Z'), iso = ms => new Date(ms).toISOString();
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };

// 회의 한 번 (후보 10): 점수판 10 (AI 밖 5) · 코드 직원 4×10 · AI 직원 3×5 · 도현·승우
const meeting = (k, at = iso(T0 + k * 36 * 60e3)) => {
  const out = [];
  for (let c = 0; c < 10; c++) out.push({ src: 'TEAM', at, market: `KRW-C${c}`, name: '코인', price: 100 + c, total: c / 4, need: 2, ...(c >= 5 ? { ai0: 1 } : {}), parts: { TAPE: 1 }, rk: { r15: 1 } });
  for (const src of ['DIANA', 'TAPE', 'TARO_CODE', 'LEVI']) for (let c = 0; c < 10; c++) out.push({ src, at, market: `KRW-C${c}`, name: '코인', price: 100, verdict: 'UP', score: 1 });
  for (const src of ['TARO', 'NOVA', 'VIBE']) for (let c = 0; c < 5; c++) out.push({ src, at, market: `KRW-C${c}`, name: '코인', price: 100, verdict: 'UP', score: 1 });
  out.push({ src: 'ZEN', at, market: 'KRW-C0', name: '코인', price: 100, verdict: 'HOLD' }, { src: 'ACE', at, market: 'KRW-C0', name: '코인', price: 100, verdict: 'HOLD' });
  return out;
};

test('① 회의 예측 줄을 모아 한 번에: 예측 기록 읽기 1번 · 쓰기 1번 (예전엔 줄마다 2MB 다시 읽고 씀) · 결과는 줄마다 쓴 것과 같음 · 한글 이름 안 남김', () => {
  mem.clear();
  let pre = []; for (let k = 0; k < 60; k++) pre.push(...meeting(k).map(({ name, ...r }) => ({ ...r, ret: null, hit: null })));
  S.save('preds', S.capBySource(pre, S.RETENTION.preds.bySrc, S.RETENTION.preds.max));
  const rows = meeting(61);
  // 줄마다 (예전 방식) → 기대값
  const base = mem.get('pt.preds');
  resetIO(); for (const p of rows) J.recordPrediction(p);
  const each = mem.get('pt.preds'), eachIO = [io.get['pt.preds'], io.set['pt.preds']];
  assert.equal(eachIO[1], rows.length, `예전: 줄마다 쓰기 ${eachIO[1]}번`);
  // 모아서 (v178)
  mem.set('pt.preds', base);
  resetIO(); J.predBatch(() => { for (const p of rows) J.recordPrediction(p); });
  assert.equal(io.set['pt.preds'], 1, '쓰기 1번'); assert.equal(io.get['pt.preds'], 1, '읽기 1번');
  assert.equal(mem.get('pt.preds'), each, '줄마다 쓴 것과 결과가 같음 (출처별 몫 자르기 포함)');
  assert.doesNotMatch(mem.get('pt.preds'), /"name"/, '한글 이름 안 남김');
  // 안에서 오류가 나도 모은 줄은 씀 · 묶음 안의 묶음은 바깥에 합침
  mem.set('pt.preds', '[]'); resetIO();
  assert.throws(() => J.predBatch(() => { J.recordPrediction(rows[0]); J.predBatch(() => J.recordPrediction(rows[1])); throw new Error('x'); }));
  assert.equal(J.preds().length, 2); assert.equal(io.set['pt.preds'], 1);
  // 무작위 순서 · 몫 넘침에서도 appendMany == append 여러 번
  const r = prng(7), srcs = ['TEAM', 'TEAM', 'DIANA', 'ZEN', 'SIM', 'X'];
  const rnd = n => Array.from({ length: n }, (_, i) => ({ i, src: srcs[Math.floor(r() * srcs.length)], ...(r() < 0.3 ? { ai0: 1 } : {}) }));
  const start = rnd(4540), add = rnd(80);
  mem.set('pt.preds', JSON.stringify(start)); for (const x of add) S.append('preds', x); const a1 = mem.get('pt.preds');
  mem.set('pt.preds', JSON.stringify(start)); S.appendMany('preds', add); assert.equal(mem.get('pt.preds'), a1);
  // 엔진: 회의 기록 블록과 시완 기록이 묶음 안
  const eng = read('js/engine.js');
  assert.match(eng, /J\.predBatch\(\(\) => \{ \/\/ ⚡ v178 이 회의의 예측 줄/); assert.match(eng, /else J\.predBatch\(\(\) => \{ \/\/ ⚡ v178 한 번에 씀/);
  mem.clear();
});

test('② 저장 예산: 예측 4550건 · AI 밖 줄 400 (약 2일) · AI 본 점수판 9일↑ · 다른 기록 예산과 합쳐 5MiB 안', () => {
  const q = S.RETENTION.preds;
  assert.equal(q.max, 4550); assert.equal(q.bySrc.TEAM0, 400);
  const staff = Object.entries(q.bySrc).filter(([s]) => s !== 'TEAM0').reduce((a, [, x]) => a + x, 0);
  assert.ok((q.max - staff - q.bySrc.TEAM0) / 200 >= 9, 'AI 본 점수판 자리 ≥ 9일 (회의 하루 40번 × 5줄)');
  const others = Object.values(S.STORE_BUDGET).reduce((a, x) => a + x, 0), pb = S.predBytes();
  assert.ok(others + pb <= S.QUOTA_BYTES, `다른 기록 ${others} + 예측 ${pb} ≤ ${S.QUOTA_BYTES}`);
  assert.ok(others + S.predBytes({ max: 5000, bySrc: { ...q.bySrc, TEAM0: 800 } }) > S.QUOTA_BYTES, '예전 5000건은 넘침');
  assert.ok(pb < 1.7e6, `${pb}`);
});

test('② 꽉 차면 예측은 AI 밖 줄 → 직원 줄 → 점수판 순으로 줄임 (점수판 근거를 가장 오래) · 오래된 것부터 · 순서 그대로', () => {
  const arr = [];
  for (let i = 0; i < 3000; i++) arr.push({ i, src: i % 3 === 0 ? 'TEAM' : i % 3 === 1 ? 'DIANA' : 'TEAM', ...(i % 3 === 2 ? { ai0: 1 } : {}) });
  // 1단계: AI 밖 줄만 (1000 → 100 까지)
  let k = S.predShrink(arr, 2500);
  assert.equal(k.length, 2500); assert.equal(k.filter(x => x.ai0).length, 500); assert.equal(k.filter(x => x.src === 'DIANA').length, 1000); assert.equal(k.filter(x => x.src === 'TEAM' && !x.ai0).length, 1000);
  assert.equal(k.filter(x => x.ai0)[0].i, 2 + 3 * 500, 'AI 밖 줄은 오래된 것부터');
  // 2단계: AI 밖 100 → 직원 몫의 절반(120)까지 → 그다음 점수판
  k = S.predShrink(arr, 1500);
  assert.equal(k.filter(x => x.ai0).length, 100); assert.equal(k.filter(x => x.src === 'DIANA').length, 400, '직원 줄 먼저'); assert.equal(k.filter(x => x.src === 'TEAM' && !x.ai0).length, 1000, '점수판 그대로');
  k = S.predShrink(arr, 1000);
  assert.equal(k.length, 1000); assert.equal(k.filter(x => x.src === 'TEAM' && !x.ai0).length, 800, '점수판은 800 까지 (그 밑으로는 안 줄임)');
  assert.ok(k.filter(x => x.src === 'DIANA').length >= 30 && k.filter(x => x.src === 'DIANA').length <= 120, '마지막엔 직원 줄 30 · AI 밖 줄 0 까지');
  assert.equal(S.predShrink(arr, 0).filter(x => x.src === 'TEAM' && !x.ai0).length, 800, '점수판 800 은 끝까지');
  assert.ok(k.every((x, j) => j === 0 || x.i > k[j - 1].i), '순서 그대로');
  assert.equal(S.predShrink(arr, 5000), arr, '안 줄여도 되면 그대로');
});

test('② 아무리 줄여도 안 들어가면: 예측은 폰에서 지우지 않음 (옛 값 그대로) + 🚨 메모리에만 표시 → 🔔 할 일 · 엔진 알림', async () => {
  const data = new Map(); let cap = Infinity;
  const used = () => [...data.values()].reduce((s, v) => s + v.length, 0);
  globalThis.localStorage = { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => (data.has(k) ? data.get(k) : null), removeItem: k => data.delete(k),
    setItem: (k, v) => { const b = data.get(k); data.set(k, String(v)); if (used() > cap) { if (b == null) data.delete(k); else data.set(k, b); throw Object.assign(new Error('q'), { name: 'QuotaExceededError' }); } } };
  const S2 = await import('../../app/js/store.js?v178memonly');
  S2.save('preds', [{ src: 'TEAM', at: 'a' }]);
  cap = used() + 50;
  const r = S2.save('preds', Array.from({ length: 900 }, (_, i) => ({ src: 'TEAM', at: String(i).padStart(4, '0'), pad: 'x'.repeat(30) })));
  assert.equal(r, null, '폰엔 못 씀');
  assert.equal(data.get('pt.preds'), JSON.stringify([{ src: 'TEAM', at: 'a' }]), '옛 값은 폰에 그대로 (예전엔 지웠음)');
  assert.equal(S2.load('preds', []).length, 800, '앱을 켜 둔 동안은 최신 값 (바닥 800 까지 줄인 것)');
  assert.deepEqual(S2.memOnlyKeys(), ['preds']); assert.deepEqual(S2.storeUsage().memOnly, ['preds']);
  cap = Infinity; S2.save('preds', [{ src: 'TEAM', at: 'b' }]);
  assert.deepEqual(S2.memOnlyKeys(), [], '다시 쓰이면 표시 지움');
  globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
  assert.deepEqual(O.ownerNeeds({ memOnly: ['preds'] }).map(x => x.k), ['store'], '🔔 저장 공간 확인');
  assert.equal(O.ownerNeeds({}).length, 0);
  const eng = read('js/engine.js');
  assert.match(eng, /S\.memOnlyKeys\(\)\.filter\(k => k !== 'state'\)/); assert.match(eng, /기록을 폰에 쓰지 못했어요/);
});

// 점수판 줄: rsi ≥ 70 이면 결과가 eff 만큼 다름 (v171b 와 같은 모양)
function rows(n, { days = 10, eff = -0.6, seed = 1, perDay = null } = {}) {
  const r = prng(seed), out = [], pd = perDay || Math.ceil(n / days);
  for (let i = 0; i < n; i++) {
    const at = T0 + Math.floor(i / pd) * DAY + (i % pd) * Math.floor(1380 / pd) * 60e3, hot = r() < 0.4, rsi = hot ? 72 + r() * 8 : 45 + r() * 20;
    out.push({ src: 'TEAM', at: iso(at), market: 'KRW-C' + (i % 7), xr: +(0.1 + (hot ? eff : 0) + gauss(r) * 0.5).toFixed(3), total: 1, needBase: 1, parts: { TAPE: 1 }, rk: { rsi: +rsi.toFixed(1) } });
  }
  return out;
}
test('③ 증명된 교훈: 기록이 모자라서(저장 공간에 줄어 날짜·묶음 부족) 못 세면 만료 안 함 → 증명 그대로 · 근거 부족 표시 · 그동안 지시문에서 쉼 · 다시 차면 돌아옴 · 방향이 깨지면 만료', () => {
  const RSI = T.parseRule('rsi >= 70 => worse').rule;
  let { ls } = T.addLesson([], RSI, { kind: 'loss', name: '에이', pct: -0.8 }, { wrong: [{ k: 'TAPE' }], right: null }, T0);
  T.recheckLessons(ls, T.talkPoints(rows(200)), T0 + 20 * DAY);
  T.recheckLessons(ls, T.talkPoints(rows(220, { days: 11 })), T0 + 20 * DAY + 60e3);
  assert.equal(ls[0].st, 'proven'); const pf0 = { ...ls[0].pf };
  const cfg = { reviewTalkCap: 300 };
  assert.equal(T.talkLines(cfg, { lessons: ls }).length, 1);
  // 저장 공간이 꽉 차 예측이 줄어 3일 치만 남음
  const thin = T.proveRule(RSI, T.talkPoints(rows(200, { days: 3, perDay: 70 })));
  assert.equal(thin.ok, false); assert.equal(thin.thin, true, thin.why);
  let ch = T.recheckLessons(ls, T.talkPoints(rows(200, { days: 3, perDay: 70 })), T0 + 21 * DAY);
  assert.equal(ls[0].st, 'proven', '만료 안 함 (예전엔 바로 만료 → 다시 안 살아남)'); assert.ok(ls[0].thin); assert.match(ls[0].thin.why, /날짜|묶음/);
  assert.deepEqual(ch.map(c => c[0]), ['thin']); assert.deepEqual(ls[0].pf, pf0, '증명 때 숫자 그대로');
  assert.equal(T.talkLines(cfg, { lessons: ls }).length, 0, '근거 부족인 동안은 도현·승우 지시문에서 쉼');
  assert.match(T.talkKit(cfg, { lessons: ls })[1], /증명 1 \(근거 부족 1\)/);
  assert.equal(T.recheckLessons(ls, T.talkPoints(rows(200, { days: 3, perDay: 70 })), T0 + 21 * DAY + 1).length, 0, '같은 근거 부족은 한 번만 알림');
  // 기록이 다시 참 → 돌아옴
  T.recheckLessons(ls, T.talkPoints(rows(220, { days: 11 })), T0 + 22 * DAY);
  assert.equal(ls[0].st, 'proven'); assert.equal(ls[0].thin, undefined); assert.equal(T.talkLines(cfg, { lessons: ls }).length, 1);
  // 방향이 깨짐 (자료 충분) → 예전처럼 만료
  ch = T.recheckLessons(ls, T.talkPoints(rows(200, { eff: 0.4, seed: 5 })), T0 + 23 * DAY);
  assert.equal(ls[0].st, 'expired'); assert.equal(ch[0][0], 'exp');
  assert.equal(T.proveRule(RSI, T.talkPoints(rows(200, { eff: 0.4, seed: 5 }))).thin, false, '방향 반대는 근거 부족이 아님');
  assert.match(read('js/talk.js'), /k === 'thin' \? `🗣 공유 기억 근거 부족/);
});

test('④ 📋 칩: 예측·거래 일지를 한 번만 풀어 같이 읽음 (결과는 같음) · 저장·분·설정이 그대로면 다시 안 셈', () => {
  mem.clear();
  const list = []; for (let k = 0; k < 200; k++) list.push(...meeting(k).map(({ name, ...r }) => ({ ...r, ret: 0.1, hit: true, xr: r.src === 'TEAM' ? 0.2 : undefined })));
  S.save('preds', list); S.save('journal', Array.from({ length: 50 }, (_, i) => ({ at: iso(T0 + i * 3600e3), market: 'KRW-C1', pct: (i % 3) - 1, pnl: 100, mode: 'dry' })));
  const c = { ...S.DEFAULT_SETTINGS, mode: 'dry' }, ctx = { today: '2026-12-21' };
  const orig = JSON.parse; let big = 0;
  JSON.parse = function (s, ...a) { if (typeof s === 'string' && s.length > 100000) big++; return orig.call(this, s, ...a); };
  let fast, plain, bigFast, bigPlain;
  try {
    big = 0; fast = kitRows(c, ctx); bigFast = big;
    const keep = [...S.SHARED_KEYS]; S.SHARED_KEYS.clear();
    try { big = 0; plain = kitRows(c, ctx); bigPlain = big; } finally { keep.forEach(k => S.SHARED_KEYS.add(k)); }
  } finally { JSON.parse = orig; }
  assert.deepEqual(fast, plain, '같은 결과');
  assert.ok(bigPlain >= 8, `예전: 큰 예측 기록을 ${bigPlain}번 풂`);
  assert.equal(bigFast, 1, `v178: ${bigFast}번`);
  assert.ok(!fast.some(r => r[2] === '못 읽음'), JSON.stringify(fast.filter(r => r[2] === '못 읽음')));
  // 같이 읽는 범위 밖에서는 예전처럼 새 목록 (고쳐도 서로 안 섞임)
  const a = J.preds(), b = J.preds(); assert.notEqual(a, b);
  S.shared(() => { const x = J.preds(); assert.equal(J.preds(), x, '범위 안에선 같은 목록'); S.save('preds', [...x, { src: 'TEAM', at: 'z' }]); assert.notEqual(J.preds(), x, '저장하면 다시 읽음'); assert.equal(J.preds().at(-1).at, 'z'); });
  // 다시 셀지: 저장 · 분 · 설정 · 엔진 상태
  const now = T0 + 5e3, s1 = O.chipSig(c, ctx, now);
  assert.equal(O.chipSig(c, ctx, now + 4e3), s1, '그대로면 같음');
  assert.notEqual(O.chipSig(c, ctx, now + 61e3), s1, '분이 바뀜');
  assert.notEqual(O.chipSig({ ...c }, ctx, now), O.chipSig(c, ctx, now), '설정이 바뀜');
  const s2 = O.chipSig(c, ctx, now); S.save('meetings', []); assert.notEqual(O.chipSig(c, ctx, now), s2, '기록을 저장함');
  assert.notEqual(O.chipSig(c, { ...ctx, wideNow: { upbit: { on: true } } }, now), O.chipSig(c, ctx, now));
  const ow = read('js/owner.js');
  assert.match(ow, /else if \(now - kitAt > 5e3\) refreshChips\(false\);/); assert.match(ow, /if \(force \|\| sig !== kitSig\)/);
  mem.clear();
});

test('⑤ 1초 화면: 시간대 쉼 · 경제 일정 칩은 같은 분이면 다시 안 읽음 · 시간대 기록을 저장하면 바로 다시', () => {
  mem.clear();
  const cfg = { hourGate: 'auto' }, now = Date.parse('2026-12-21T03:10:00Z'), b = H.blockOf(now);
  S.save(H.STATE_KEY, { bl: { [b]: { off: true } } });
  resetIO();
  for (let i = 0; i < 10; i++) H.hourPauseNow(cfg, now + i * 1000);
  assert.equal(io.get['pt.' + H.STATE_KEY], 1, `시간대 기록 읽기 ${io.get['pt.' + H.STATE_KEY]}번 (예전 10번)`);
  assert.ok(H.hourPauseNow(cfg, now)?.chip);
  S.save(H.STATE_KEY, { bl: {} });
  assert.equal(H.hourPauseNow(cfg, now + 2000), null, '저장하면 바로 다시 셈');
  assert.equal(H.hourPauseNow({ hourGate: 'off' }, now + 2000), null);
  assert.deepEqual(H.hourPauseNow(cfg, now), H.hourPause(cfg, now));
  // 경제 일정: 결과는 예전과 같음 · 같은 분이면 일정 글을 다시 안 읽음
  const c2 = { macroOn: true, macroList: '2026-12-21 12:30 테스트' }, at = Date.parse('2026-12-21T03:30:00Z');
  assert.equal(V.macroChipNow(c2, at), V.macroChipText(c2, at)); assert.match(V.macroChipNow(c2, at), /테스트/);
  assert.equal(V.macroChipNow(c2, at + 2 * 3600e3), '');
  assert.equal(V.macroChipNow({ ...c2, macroOn: false }, at), '', '끄면 바로');
  const m = read('js/main.js');
  assert.match(m, /hourPauseNow\(cfg\)/); assert.match(m, /macroChipNow\(cfg\)/); assert.doesNotMatch(m, /macroChipText\(cfg\)/);
  mem.clear();
});

// 글자 수로 용량을 재는 가짜 폰 저장소
function capLS(init, cap) {
  const data = new Map(Object.entries(init)), order = [];
  const used = () => [...data].reduce((s, [k, v]) => s + k.length + v.length, 0);
  return { data, order, used, get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => (data.has(k) ? data.get(k) : null), removeItem: k => data.delete(k),
    setItem(k, v) { const b = data.get(k); data.set(k, String(v)); if (used() > cap) { if (b == null) data.delete(k); else data.set(k, b); throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); } order.push(k); } };
}
test('⑥ 백업 불러오기: 설정·거래 일지부터 · 큰 학습 기록은 맨 뒤에 미리 줄여 · 꽉 차도 멈추지 않고 · 일부면 한국어로 분명히 · 키는 그대로', () => {
  const preds = JSON.stringify(Array.from({ length: 3000 }, (_, i) => ({ src: 'TEAM', at: String(i).padStart(5, '0'), x: 'p'.repeat(20) })));
  const scene2 = JSON.stringify(Array.from({ length: 1000 }, (_, i) => ({ i, y: 's'.repeat(20) })));
  const backup = { app: B.BACKUP_APP, v: 1, at: '2026-12-20T00:00:00Z', data: { preds, scene2, rules: '[1]', journal: '[{"pnl":1}]', settings: JSON.stringify({ maxOpen: 3, claudeKey: 'evil' }) } };
  const phone = capLS({ 'pt.settings': JSON.stringify({ claudeKey: 'mine', maxOpen: 1 }), 'pt.state': '{"positions":[]}', 'pt.console': 'c'.repeat(20000), 'pt.preds': '[]' }, 90000);
  const r = B.restoreBackup(backup, phone, { quota: 90000 });
  assert.equal(r.ok, true); assert.equal(r.n, 5); assert.deepEqual(r.failed, []);
  assert.deepEqual(phone.order.slice(0, 2), ['pt.settings', 'pt.journal'], '설정 · 거래 일지 먼저');
  assert.deepEqual(phone.order.slice(-2), ['pt.preds', 'pt.scene2'], '큰 학습 기록은 맨 뒤');
  assert.equal(phone.getItem('pt.console'), null, '다시 쌓이는 대화 캐시는 비움');
  assert.equal(r.partial, true); assert.ok(r.cut.preds, '예측은 최근 것만');
  const p = JSON.parse(phone.getItem('pt.preds')); assert.equal(p.at(-1).at, '02999', '최근 것은 남김'); assert.ok(p.length < 3000);
  assert.equal(JSON.parse(phone.getItem('pt.settings')).claudeKey, 'mine'); assert.equal(phone.getItem('pt.state'), '{"positions":[]}');
  const msg = B.restoreMsg(r); assert.match(msg, /✓ 기록 5종/); assert.match(msg, /최근 것만 불러온 기록: 예측 채점 3000→\d+건/);
  // 줄일 수 없는 기록이 안 들어감 → 멈추지 않고 못 쓴 것을 알림
  const ph2 = capLS({}, 3000);
  const r2 = B.restoreBackup({ app: B.BACKUP_APP, data: { settings: '{}', rules: JSON.stringify(['r'.repeat(5000)]), journal: '[]' } }, ph2, { quota: 3000 });
  assert.equal(r2.ok, true); assert.deepEqual(r2.failed, ['rules']); assert.equal(r2.partial, true);
  assert.match(B.restoreMsg(r2), /못 불러온 기록: rules/);
  assert.equal(ph2.getItem('pt.journal'), '[]');
  // 다 들어가면 그대로
  const ph3 = capLS({}, 1e9), r3 = B.restoreBackup({ app: B.BACKUP_APP, data: { journal: '[1]', preds: '[2]' } }, ph3);
  assert.equal(r3.partial, false); assert.ok(B.restoreMsg(r3).startsWith('✓ 기록 2종을 불러왔습니다.'));
  assert.match(B.restoreMsg({ ok: false, why: '픽셀 트레이딩 백업 파일이 아닙니다' }), /^✗/);
  // 화면: 오류를 잡고 · 일부면 알림 창 → 다시 시작
  const m = read('js/main.js');
  assert.match(m, /loadBackup\(f\)\.catch\(err =>/); assert.match(m, /if \(r\.partial \|\| r\.threw\) \{ try \{ alert\(/); assert.match(m, /restoreMsg\(r\)/);
});

test('⑦ 5분봉 메모리: 저장하는 봉은 maxBars 까지 · 2시간 넘게 안 쓴 코인은 지움', async () => {
  MK._resetHist();
  const bars = n => Array.from({ length: n }, (_, i) => ({ t: iso(T0 + i * 300e3).slice(0, 19), open: 1, high: 1, low: 1, close: 1, volume: 1, value: 1 }));
  const api = { candles: async () => { throw new Error('없음'); } };
  const t = 1e9;
  const out = await MK.history5(api, 'KRW-A', bars(1500), t);
  assert.equal(out.length, MK.HIST.maxBars); assert.equal(MK.hist5Bars('KRW-A'), MK.HIST.maxBars, '저장도 잘라서');
  await MK.history5(api, 'KRW-B', bars(10), t);
  await MK.history5(api, 'KRW-B', bars(10), t + 50 * 60e3); // B 는 계속 씀
  assert.equal(MK.hist5Size(), 2);
  await MK.history5(api, 'KRW-B', bars(10), t + 125 * 60e3);
  assert.equal(MK.hist5Size(), 1, '2시간 넘게 안 쓴 A 는 지움'); assert.equal(MK.hist5Bars('KRW-A'), 0);
  MK._resetHist();
});

test('⑧ 서비스 워커 pt-v198 · 아이콘 180·512 미리 받음 · 모든 js 포함 · README', () => {
  const sw = read('sw.js');
  assert.match(sw, /^const V = 'pt-v228.100';$/m);
  for (const f of ['icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']) assert.ok(sw.includes(`'${f}'`), f);
  const js = readFileSync(new URL('../../app/js/', import.meta.url).pathname + '../index.html', 'utf8');
  assert.match(js, /icon-180\.png/);
  const rd = read('README.md');
  assert.match(rd, /## 🔧 v178 버그 고침/);
  assert.match(rd, /기록 한 번에 쓰기/); assert.match(rd, /근거 부족/); assert.match(rd, /백업 불러오기/);
});
