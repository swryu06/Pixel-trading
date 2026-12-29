// 🧭 v228.131 복기 업그레이드 (대표님: "복기의 의의" → 1·2·3)
//  ① 산 순간 뭐가 달랐나 (이긴 매매와 가장 다른 숫자 · 비슷한 매수 성적 · 미래 안 봄) ② 다음엔 이렇게 ③ 이긴 복기 (장면 없음 · 한 줄 · 🧭 목록) + ⬆ 키우기 ×1.15
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const Y = await import('../../app/js/yjlearn.js');
const G = await import('../../app/js/yjgrow.js');
const RV = await import('../../app/js/yjrv.js');
const BK = await import('../../app/js/yjback.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T00:00:00Z'), H = 3600e3;
const { YG } = G, { YR } = RV;
const reset = () => { mem.clear(); Y.ylReset(); BK.ybReset(); };
function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
// 노트: a 산 시각 · c 판 시각 (a + 10분)
const nt = (i, d, f, o = {}) => ({ id: o.bf ? `b${i}` : i, m: `C${i % 7}`, a: o.a ?? T0 + i * H, c: (o.a ?? T0 + i * H) + 600e3, L: 'tk', G: o.G || 'tk:brk', i: 'box', d, w: d > 0 ? 'target' : 'stop', f, ok: 1, ...(o.bf ? { bf: 1 } : {}) });
// 이긴 매매: 고점에서 멀리 (0.4~0.9%) · 진 매매: 고점 가까이 (0.05~0.2%)
function lane(nW = 30, nL = 30, seed = 3, o = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < nW; i++) out.push(nt(i, 0.3 + r() * 0.4, { hi15: Math.round((0.4 + r() * 0.5) * 100) / 100, rsi: 45 + Math.round(r() * 15), p20: 0.5 }, o));
  for (let i = 0; i < nL; i++) out.push(nt(nW + i, -0.3 - r() * 0.3, { hi15: Math.round((0.05 + r() * 0.15) * 100) / 100, rsi: 60 + Math.round(r() * 15), p20: 0.9 }, o));
  return out;
}

test('① 뭐가 달랐나: 이긴 매매와 가장 다른 산 순간 숫자 (백분위) · 보통 값과 함께 · 흔한 숫자면 말 안 함', () => {
  const rows = lane();
  const n = { id: 'x', a: T0 + 1000 * H, L: 'tk', G: 'tk:brk', d: -0.4, f: { hi15: 0.1, rsi: 52, p20: 0.5 } };
  const odd = RV.yrOdd(n, rows);
  assert.equal(odd[0].k, 'hi15'); assert.ok(odd[0].p <= 0.1, '이긴 매매 중 거의 없는 값');
  assert.ok(!odd.some(o => o.k === 'rsi' || o.k === 'p20'), 'RSI 52·20봉 50% 는 이긴 매매에 흔함');
  const t = RV.yrOddKo(odd); assert.match(t, /^15분 고점 0\.1% 안에서 삼 \(이긴 매매는 보통 0\.\d+% 아래\)$/);
  // 이긴 복기: 진 매매와 비교
  const w = { ...n, d: 0.5, f: { hi15: 0.8, rsi: 50 } }, ow = RV.yrOdd(w, rows, { win: true });
  assert.equal(ow[0].k, 'hi15'); assert.match(RV.yrOddKo(ow, true), /\(진 매매는 보통 0\.\d+% 아래\)/);
  // 비교 줄이 적으면 (5건 안) 말 안 함
  assert.deepEqual(RV.yrOdd(n, rows.slice(0, 4)), []);
  // 2개까지 · 짧을 때만 둘째
  const o2 = RV.yrOdd({ ...n, f: { hi15: 0.1, rsi: 80 } }, rows); assert.equal(o2.length, 2);
  const t2 = RV.yrOddKo(o2); assert.match(t2, /RSI 80에서 삼/); assert.match(t2, /15분 고점 0\.1% 안에서 삼/); assert.match(t2, /^[^·]+\(이긴 매매는 보통 [^)]+\) · [^(]+\(보통 [^)]+\)$/);
});

test('① 비슷한 매수: 가까운 이웃 · 승패·평균 (과거 노트 무게 0.5 · 과거 포함) · 적으면 아직 적음 · 🔧 미래 안 봄', () => {
  const a0 = T0 + 1000 * H, n = { id: 'x', a: a0, L: 'tk', G: 'tk:brk', d: -0.4, f: { hi15: 0.1, rsi: 68, p20: 0.9 } };
  const live = lane(30, 30, 5);
  // 이 매매를 산 뒤에 닫힌 노트 (미래) → 빼야 함: 같은 숫자로 크게 이긴 20건
  const fut = Array.from({ length: 20 }, (_, i) => ({ ...nt(500 + i, 2, { hi15: 0.1, rsi: 68, p20: 0.9 }), a: a0 - 60e3, c: a0 + 60e3 }));
  // 과거 노트: 산 시각 + 3시간 < 이 매매 산 시각 만 (그 뒤는 끝을 모름 → 뺌)
  const bfOld = Array.from({ length: 6 }, (_, i) => nt(700 + i, -0.5, { hi15: 0.1, rsi: 68, p20: 0.9 }, { bf: 1, a: a0 - 10 * H - i * H }));
  const bfNew = Array.from({ length: 6 }, (_, i) => nt(800 + i, 3, { hi15: 0.1, rsi: 68, p20: 0.9 }, { bf: 1, a: a0 - H }));
  const self = { ...n, c: a0 + 60e3 };
  const { rows } = RV.yrPool(n, [...live, ...fut, self], [...bfOld, ...bfNew]);
  assert.equal(rows.length, 60 + 6, '미래·자기 자신·끝 모르는 과거 노트 뺌');
  assert.ok(!rows.some(r => r.d >= 2), '미래 결과 안 섞임');
  const x = RV.yrFacts(n, [...live, ...fut, self], [...bfOld, ...bfNew]);
  assert.ok(x.so.n >= 5); assert.ok(x.so.bf >= 1); assert.equal(x.so.w + x.so.l, x.so.n);
  assert.match(x.sim, /^비슷한 매수 \d+건 · \d+승 \d+패 · 평균 −0\.\d\d% \(과거 포함\)$/);
  // 무게: 실전 −0.4 1건 + 과거 −1.0 2건 → (−0.4 − 0.5 − 0.5) / 2 = −0.7
  const s = RV.yrSimilar({ f: { hi15: 0.1 } }, [{ d: -0.4, f: { hi15: 0.1 } }, { d: -1, bf: 1, f: { hi15: 0.1 } }, { d: -1, bf: 1, f: { hi15: 0.1 } }, { d: 1, f: { hi15: 5 } }], ['hi15']);
  assert.equal(s.n, 3); assert.equal(s.m, -0.7); assert.equal(RV.yrSimKo(s), '비슷한 매수 3건 (아직 적음)');
  assert.match(RV.yrSimKo({ n: 10, w: 6, l: 4, m: 0.1, bf: 0 }, true), /^비슷한 매수 10건 승률 60%$/);
  // 묶음(G) 줄이 적으면 길(L) 줄로
  const p2 = RV.yrPool({ ...n, G: 'tk:none' }, live, []); assert.equal(p2.key, 'tk'); assert.equal(p2.rows.length, 60);
  assert.deepEqual(RV.yrPool({ f: {} }, live, []).rows, [], '산 시각 없으면 비교 안 함');
});

test('② 다음엔 이렇게: 증명된 규칙 · 조금씩 배수 · 문턱 가까운 후보 · 하이쿠 판정 · 패턴 없음 (+ 늦은 하이쿠는 마지막 복기만 고침)', () => {
  reset();
  const n = { id: 9, a: T0, L: 'tk', G: 'tk:brk', d: -0.4, f: { hi15: 0.1, rsi: 75 } }, gs0 = () => ({ g: {}, c: [], hk: { log: [] } });
  // a) 증명된 예전 길 규칙
  const stL = { rules: { 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', ph: 'live', act: 'half', n: 14, t: -2.6 } }, alt: {} };
  assert.equal(RV.yrNext(n, stL, gs0()).t, '→ 다음엔 15분 고점 0.2% 안이면 반만 살게요 (증명된 규칙 · 근거 14건 · t −2.6)');
  // b) 조금씩 배수 (실제로 다음에 살 배수 · 바뀐 단계)
  const gs = { ...gs0(), g: { 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', ko: '15분 고점 0.2% 안이면', k: 0.85, n: 14, t: -1.8 } }, last: { id: 9, at: 5 }, ev: [{ id: 'tk:brk:hi02', from: 1, to: 0.85, at: 5 }] };
  const b = RV.yrNext(n, { rules: {}, alt: {} }, gs); assert.equal(b.src, 'gk');
  assert.equal(b.t, '→ 다음엔 15분 고점 0.2% 안이면 ×0.85로 살게요 (방금 ×1→×0.85 · 근거 14건 · t −1.8)');
  // c) 문턱 가까운 후보: 조금씩 칸 (6건 · t −0.8 → t ≈ √n 이라 4건 더)
  const gc = { ...gs0(), g: { 'tk:brk:rsi70': { id: 'tk:brk:rsi70', key: 'tk:brk', rid: 'rsi70', ko: 'RSI 70↑면', k: 1, n: 6, t: -0.8, eff: -0.04 } } };
  const c = RV.yrNext(n, { rules: {}, alt: {} }, gc); assert.equal(c.src, 'near'); assert.equal(c.t, "→ 'RSI 70↑면' 같은 조건 4건 더 모이면 판단 (지금 6건 · t −0.8)");
  // 예전 길 그림자 규칙 (12건 필요 · 지금 5건)
  const c2 = RV.yrNext(n, { rules: { 'tk:brk:hi02': { key: 'tk:brk', rid: 'hi02', ph: 'shadow', n: 5, t: null } }, alt: {} }, gs0());
  assert.equal(c2.t, "→ '15분 고점 0.2% 안이면' 같은 조건 7건 더 모이면 판단 (지금 5건 · t —)");
  // 좋은 쪽(t > 0) · 너무 먼 후보는 아님
  assert.equal(RV.yrNext(n, { rules: {}, alt: {} }, { ...gs0(), g: { a: { ...gc.g['tk:brk:rsi70'], t: 0.5 } } }).src, 'none');
  assert.equal(RV.yrNext(n, { rules: {}, alt: {} }, { ...gs0(), g: { a: { ...gc.g['tk:brk:rsi70'], n: 30, t: -0.2 } } }).src, 'none', '400건 더 = 멂');
  // d) 하이쿠 판정 (이 손절 것만)
  const gh = { ...gs0(), hk: { log: [{ id: 8, t: '다른 손절' }, { id: 9, t: "하이쿠 제안 'RSI ≥ 72' → 과거 검증 탈락 (있을 때 3건 < 20)" }] } };
  assert.equal(RV.yrNext(n, { rules: {}, alt: {} }, gh).t, "→ 🤖 하이쿠 제안 'RSI ≥ 72' → 과거 검증 탈락 (있을 때 3건 < 20)");
  // e) 없음
  assert.equal(RV.yrNext(n, { rules: {}, alt: {} }, gs0()).t, '→ 이번 건은 패턴 없음 (운 쪽) · 그대로 살게요');
  // 늦은 하이쿠: 마지막 복기가 이 손절이고 '패턴 없음' 일 때만 바꿈
  Y.ylSave({ ...Y.ylLoad(), rv: { at: 1, id: 9, lines: [{ k: 'DESK', t: '→ 이번 건은 패턴 없음 (운 쪽) · 그대로 살게요' }] } });
  assert.equal(RV.yrHkPatch(8, 'x'), false, '다른 손절');
  assert.equal(RV.yrHkPatch(9, "하이쿠 제안 '1분 폭 ≥ 0.6' → 후보 통과"), true);
  assert.equal(Y.ylLoad().rv.lines[0].t, "→ 🤖 하이쿠 제안 '1분 폭 ≥ 0.6' → 후보 통과");
  assert.equal(RV.yrHkPatch(9, 'y'), false, '한 번만 (더 센 줄은 안 덮음)');
  assert.match(read('app/js/yjgrow.js'), /yrHkPatch\(n\.id, txt\)/); assert.match(read('app/js/yjgrow.js'), /\{ at: now, id: n\.id, nm:/);
});

test('② 손절 복기 대본: 줄 수 그대로 (8 이하) · 결과만 말하지 않음 · 같은 일이 더 쌓이면 문구 없음', () => {
  reset();
  const live = lane(30, 30, 7), a0 = T0 + 1000 * H;
  const n = { id: 'z', m: 'ETH', nm: '이더리움', a: a0, c: a0 + 25 * 60e3, L: 'tk', G: 'tk:brk', d: -0.4, w: 'stop', x: 0.09, h: 25, oS: 0.02, lag: 1, f: { hi15: 0.1, rsi: 68, p20: 0.9 }, cs: ['flat'], att: 'B' };
  const s = Y.ylScript(n, { rules: {}, alt: {} }, [...live, n], a0, { bf: [], gs: { g: {}, c: [], hk: { log: [] } } });
  const t = s.lines.map(l => l.t);
  assert.ok(s.lines.length <= 8, `${s.lines.length}`);
  assert.match(t[1], /^산 쪽: 산 뒤 최고 \+0\.09% · 15분 고점 0\.1% 안에서 삼 \(이긴 매매는 보통 0\.\d+% 아래\)/);
  assert.ok(t.some(x => /^🔍 비슷한 매수 \d+건 · \d+승 \d+패 · 평균 −/.test(x)), JSON.stringify(t));
  assert.ok(t.includes('→ 이번 건은 패턴 없음 (운 쪽) · 그대로 살게요'));
  assert.ok(!t.some(x => /같은 일이 더 쌓이면/.test(x)));
  assert.doesNotMatch(read('app/js/yjlearn.js'), /같은 일이 더 쌓이면 규칙 후보로/);
  for (const x of t) assert.ok(x.length <= 110);
});

const ylEng = () => { const said = [], rv = []; return { said, rv, eng: { prices: {}, cfg: {}, ui: { say: (k, t) => said.push([k, t]) }, __yl: { tr: new Map(), post: [], blk: [], x: {}, at: 0, revAt: 0, learnAt: 0, meetBusy: false, saveAt: 0, onReview: s => rv.push(s) } } }; };
const tr = (o = {}) => ({ pid: 'p' + Math.random(), via: 'tk:box', market: 'KRW-SATURN', name: '새턴', pct: 0.42, pnl: 30, why: 'target', entry: 100, exit: 100.42, maxPct: 0.6, holdMin: 6, stopPct0: 0.5, targetPct0: 1, opened: new Date(T0 + 1000 * H).toISOString(), ...o });
test('③ 이긴 복기: 복기실 장면 없음 · 유진 한 줄 · 🧭 목록 "✅ 이긴 복기" · 서버→폰 (3KB 안) · 손절은 그대로 장면', () => {
  reset();
  Y.ylLogSave(lane(30, 30, 9)); // 같은 길 지난 노트
  const pos = { yl: { L: 'tk', G: 'tk:brk', i: 'box', f: { hi15: 0.8, rsi: 50, p20: 0.5 } } };
  const a = ylEng(), n = Y.ylOnClose(a.eng, tr(), pos, T0 + 1000 * H + 600e3);
  assert.equal(n.d, 0.42); assert.equal(a.rv.length, 0, '장면 없음');
  const said = a.said.filter(x => /✅ 이긴 복기/.test(x[1])); assert.equal(said.length, 1); assert.equal(said[0][0], 'DESK', '유진 한 줄');
  assert.match(said[0][1], /^✅ 이긴 복기: 새턴 \+0\.42% · 산 이유: 기술 신호 박스 상단 돌파 · 이긴 이유: [^(]+\(진 매매는 보통 [^)]+\).* · 비슷한 매수 \d+건 승률 \d+%/); assert.match(said[0][1], /15분 고점 0\.8% 아래에서 삼/);
  const st = Y.ylLoad(); assert.equal(st.rw.length, 1); assert.equal(st.rw[0].id, n.id); assert.equal(st.rv, null, '손절 복기 칸은 안 건드림');
  // 손절은 장면 그대로 (마지막 복기에 이 손절 id)
  const b = ylEng(); const m = Y.ylOnClose(b.eng, tr({ pct: -0.5, why: 'stop', exit: 99.5 }), { yl: { ...pos.yl, f: { hi15: 0.1, rsi: 70, p20: 0.9 } } }, T0 + 1001 * H);
  assert.equal(b.rv.length, 1); assert.equal(Y.ylLoad().rv.id, m.id); assert.ok(!b.said.some(x => /✅ 이긴 복기/.test(x[1])));
  // 5개까지만
  for (let i = 0; i < 7; i++) Y.ylOnClose(ylEng().eng, tr({ pct: 0.1 + i / 100 }), pos, T0 + 1002 * H + i);
  assert.equal(Y.ylLoad().rw.length, YR.keepRw);
  // 카드 · 🧭 목록 · 서버 → 폰
  const v = Y.ylView({ mode: 'dry' }, T0 + 1003 * H, { trades: [] }); assert.equal(v.rw.length, 3);
  const sl = Y.ylSlim(v); assert.ok(new TextEncoder().encode(JSON.stringify(sl)).length <= Y.YL.emitMax);
  const back = Y.ylIn(JSON.parse(JSON.stringify(sl))); assert.ok(back.rw.length >= 1);
  assert.match(Y.ylRvHtml(back), /✅ 이긴 복기/); assert.match(Y.ylCardHtml(back), /✅ 이긴 복기 \d\d:\d\d: /);
  assert.deepEqual(Y.ylIn({ r: [] }).rw, [], '예전 서버 값'); assert.deepEqual(Y.ylIn({ r: [], rw: [[1, '<b>x</b>'], 'bad'] }).rw, [[1, 'bx/b']]);
  // 크기 압박: 다른 칸이 꽉 차면 이긴 복기는 1개 → 0개
  const big = { ...v, no: Array.from({ length: 10 }, () => [T0, '가'.repeat(14), 'tk:brk', -0.5, 'top,flat,fake', 'B', 1]), rv: { at: 1, l: Array.from({ length: 8 }, () => ['DESK', '가'.repeat(90)]) } };
  const sb = Y.ylSlim(big, 1200); assert.ok(new TextEncoder().encode(JSON.stringify(sb)).length <= 1200 || sb.rw.length === 0);
});

test('③ ⬆ 키우기: 증거 문턱 (+0.1%p · 12건 · t 1.5 · 두 절반 · 실전 4건) + 🧮 심판 yl:up · 하나만 · 줄이기와 곱 · 상한 4 · 실전이 나쁘면 3일 쉼', () => {
  reset();
  const base = { nW: 20, nO: 40, eff: 0.2, t: 2.1, kW: 6, share: 0.3, h: [0.2, 0.3], ug: 5, lm: 0.3 };
  assert.equal(G.ygUpOk(base), true);
  for (const [k, v, why] of [['eff', 0.08, '차이 작음'], ['nW', 11, '11건'], ['t', 1.4, 't 약함'], ['ug', 3, '실전 3건'], ['lm', -0.01, '실전 평균 나쁨'], ['h', [0.2, -0.1], '두 절반 갈림'], ['kW', 2, '묶음 2개'], ['share', 0.6, '절반 넘게']]) assert.equal(G.ygUpOk({ ...base, [k]: v }), false, why);
  // 데이터: 12~15시 매수가 뚜렷이 좋음 (실전 + 과거)
  const r = rng(11), rows = [];
  for (let i = 0; i < 24; i++) rows.push({ ...nt(i, 0.5 + (r() - 0.5) * 0.3, { h: 13 }), m: `C${i % 6}`, a: T0 + i * 26 * H });
  for (let i = 0; i < 50; i++) rows.push({ ...nt(100 + i, -0.05 + (r() - 0.5) * 0.4, { h: 20 }), m: `C${i % 6}`, a: T0 + i * 13 * H });
  const asked = [];
  const gs = G.ygLoad(), ev = G.ygGrade(gs, { rules: {} }, rows, [], T0 + 2000 * H, { ref: (id, x) => { asked.push([id, typeof x === 'function' ? x() : x]); return true; } });
  const g = gs.g['tk:brk:h12']; assert.equal(g?.k, YG.upK, JSON.stringify(g)); assert.ok(ev.some(e => e.id === 'tk:brk:h12' && e.to === 1.15));
  const q = asked.find(a => a[0] === 'yl:up:tk:brk:h12'); assert.ok(q, '🧮 심판 열쇠 yl:up:<길>:<규칙>'); assert.ok(q[1].t >= 1.5 && q[1].rows.length === 24 && q[1].rows.every(x => Number.isFinite(x.v)));
  // 심판이 안 된다면 ×1
  const gs2 = { g: {}, c: [], ev: [] }; G.ygGrade(gs2, { rules: {} }, rows, [], T0 + 2000 * H, { ref: () => false }); assert.equal(gs2.g['tk:brk:h12']?.k ?? 1, 1);
  // 화면: ⬆ ×1.15
  G.ygSave(gs); const vw = G.ygView(); assert.ok(vw.r.some(x => x[0] === 'tk:brk:h12' && x[1] === 1.15));
  assert.match(Y.ylGrowHtml({ gr: Y.ylIn({ r: [], gr: vw }).gr }), /⬆ ×1\.15/);
  // 살 때: 키우기는 하나만 · 줄이기(바닥 ×0.5) 와 곱
  const gk = { g: { 'tk:brk:h12': { id: 'tk:brk:h12', key: 'tk:brk', rid: 'h12', k: 1.15, t: 2 }, 'tk:h12': { id: 'tk:h12', key: 'tk', rid: 'h12', k: 1.15, t: 1.8 }, 'tk:brk:vol4': { id: 'tk:brk:vol4', key: 'tk:brk', rid: 'vol4', k: 1.15, t: 1.6 }, 'tk:brk:rsi70': { id: 'tk:brk:rsi70', key: 'tk:brk', rid: 'rsi70', k: 0.85 } }, c: [] };
  assert.deepEqual(G.ygK(gk, 'tk', 'tk:brk', { h: 13, vr: 9 }), { k: 1.15, ids: ['tk:brk:h12'], up: 1.15, dn: 1 });
  assert.deepEqual(G.ygK(gk, 'tk', 'tk:brk', { h: 13, rsi: 80 }), { k: 0.978, ids: ['tk:brk:rsi70', 'tk:brk:h12'], up: 1.15, dn: 0.85 });
  assert.deepEqual(G.ygK(gk, 'tk', 'tk:brk', { h: 3 }), { k: 1, ids: [] }, '안 걸리면 그대로 (예전 모양)');
  assert.deepEqual(G.ygK({ g: { a: { id: 'tk:hi02', key: 'tk', rid: 'hi02', k: 1.15, t: 2 }, b: { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', k: 0.85 } }, c: [] }, 'tk', 'tk:brk', { hi15: 0.1 }), { k: 0.85, ids: ['tk:brk:hi02'] }, '같은 규칙이 한쪽에서 줄이기면 안 키움');
  // 상한 4 (센 것부터)
  const many = { g: {}, c: [] }, lots = [];
  for (const G2 of ['tk:a', 'tk:b', 'tk:c', 'tk:d', 'tk:e']) { for (let i = 0; i < 24; i++) lots.push({ ...nt(i, 0.5 + (r() - 0.5) * 0.3, { h: 13 }, { G: G2 }), m: `C${i % 6}`, a: T0 + i * 26 * H }); for (let i = 0; i < 50; i++) lots.push({ ...nt(100 + i, -0.05 + (r() - 0.5) * 0.4, { h: 20 }, { G: G2 }), m: `C${i % 6}`, a: T0 + i * 13 * H }); }
  G.ygGrade(many, { rules: {} }, lots, [], T0 + 3000 * H, { ref: () => true });
  assert.ok(Object.values(many.g).filter(x => x.k > 1).length <= YG.upMax, '키우기 4개까지');
  // 키운 뒤 실전이 앞보다 나쁘면 3일 쉼
  const ka = T0 + 4000 * H, aft = Array.from({ length: 15 }, (_, i) => ({ ...nt(900 + i, -0.6 + (r() - 0.5) * 0.2, { h: 13 }), m: `C${i % 6}`, a: ka + i * H, gk: ['tk:brk:h12'] }));
  const gs3 = { g: { 'tk:brk:h12': { ...gs.g['tk:brk:h12'], ka } }, c: [], ev: [] };
  const ev3 = G.ygGrade(gs3, { rules: {} }, [...rows, ...aft], [], ka + 20 * H, { ref: () => true });
  assert.equal(gs3.g['tk:brk:h12'].ph, 'rest'); assert.equal(gs3.g['tk:brk:h12'].k, 1); assert.ok(ev3.some(e => e.why));
});

function fakeEng(cfg = {}) {
  const calls = [];
  const cols = () => { const c = [], h = [], l = [], v = []; let p = 3000 / Math.pow(1.002, 40); for (let i = 0; i < 40; i++) { p *= 1.002; c.push(p); h.push(p * 1.001); l.push(p * 0.999); v.push(i === 39 ? 9000 : 1000); } return { c, h, l, v, n: 40 }; };
  let k = 0;
  const eng = {
    cfg: { mode: 'dry', feePct: 0.04, slippagePct: 0.05, ...cfg }, st: { positions: [], day: {} }, prices: { 'KRW-AAA': 3000, 'KRW-BTC': 1e8 }, ui: { say: () => {} }, log: () => {},
    dkBars: { 'KRW-AAA': { 1: { S: cols() } } },
    async codeBuy(o) { calls.push(o); const pos = { id: `p${++k}`, market: o.m, via: o.via, entry: o.px, openedAt: Date.now(), tk: { mm: 20, tr: 0.35 } }; this.st.positions.push(pos); return { pos }; },
    async close() {}, addCum() {}, async tick() {}, deskTry() { return null; },
  };
  return { eng, calls };
}
test('③ ⬆ 실제 매수 크기: ×1.15 · 🤝 겹침 ×1.5 와 합쳐 ×1.5 까지 · 줄이기와 같이 · 기록만 모드는 그대로', async () => {
  reset();
  // 엔진 봉: 15분 고점 가까움(hi02) · RSI 높음(rsi70)
  G.ygSave({ g: { 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', ko: '15분 고점 0.2% 안이면', k: 1.15, t: 2 } }, c: [] });
  const buy = async (o = {}, cfg = {}) => { const { eng, calls } = fakeEng(cfg); Y.yjlInstall(eng); const r = await eng.codeBuy({ m: 'KRW-AAA', px: 3000, stopPct: 0.5, targetPct: 0.8, via: 'tk:box', sizeK: 0.5, ...o }); return { o: calls[0], pos: r.pos }; };
  let x = await buy(); assert.equal(x.o.sizeK, 0.575, '×1.15'); assert.deepEqual(x.pos.yl.gk, ['tk:brk:hi02']); assert.deepEqual(x.pos.yl.ap, ['gu']);
  x = await buy({ upK: 1.5, sizeK: 0.75 }); assert.equal(x.o.sizeK, 0.75, '겹침 ×1.5 이미 → 더 안 키움'); assert.equal(x.pos.yl.gk, undefined, '못 쓴 키우기는 되돌리기 채점에서 뺌');
  x = await buy({ upK: 1.4, sizeK: 0.7 }); assert.equal(x.o.sizeK, Math.round(0.7 * Math.round(1.5 / 1.4 * 1000) / 1000 * 1000) / 1000, '합쳐 ×1.5 까지'); assert.ok(1.4 * x.o.sizeK / 0.7 <= 1.5 + 1e-9);
  x = await buy({}, { yjLearn: 'shadow' }); assert.equal(x.o.sizeK, 0.5, '기록만');
  // 줄이기와 같이 (0.85 × 1.15)
  G.ygSave({ g: { 'tk:brk:hi02': { id: 'tk:brk:hi02', key: 'tk:brk', rid: 'hi02', k: 1.15, t: 2 }, 'tk:brk:rsi70': { id: 'tk:brk:rsi70', key: 'tk:brk', rid: 'rsi70', k: 0.85 } }, c: [] });
  x = await buy(); assert.equal(x.o.sizeK, 0.489); assert.deepEqual(x.pos.yl.ap, ['gk']);
  // 증명된 반만 + 키우기: 바닥 0.5 뒤에 곱
  Y.ylSave({ ...Y.ylLoad(), rules: { 'tk:brk:p85': { id: 'tk:brk:p85', key: 'tk:brk', rid: 'p85', ph: 'live', act: 'half', lv: 1 } } });
  x = await buy(); assert.ok(x.o.sizeK >= 0.5 * 0.5 && x.o.sizeK <= 0.5 * 0.5 * 1.15 + 0.001, `${x.o.sizeK}`);
  assert.match(read('app/js/techrun.js'), /\.\.\.\(cbx\.k > 1 \? \{ upK: cbx\.k \} : \{\}\)/, '겹침 배수를 넘김');
});

test('연결 · README · 모델 이름 없음 · 서버 보기 안전', () => {
  assert.match(read('app/README.md'), /## v228\.\d+ 🧭 복기 업그레이드 \(뭐가 달랐나 · 다음엔 이렇게 · 이긴 복기\)/);
  const rd = read('app/README.md'); assert.ok(rd.indexOf('🧭 복기 업그레이드') > 0 && rd.indexOf('🧭 복기 업그레이드') < rd.indexOf('\n## v228.126'), '위쪽 절 (합치기 뒤엔 다른 절이 위에 올 수 있음)');
  assert.ok(read('app/sw.js').includes("'js/yjrv.js'"));
  assert.doesNotMatch(read('app/js/yjrv.js'), /claude-|haiku-\d|sonnet-\d|opus-\d/i);
  const yl = read('app/js/yjlearn.js'); assert.match(yl, /else if \(ylWin\(n\)\) \{ \/\/ 🧭 v228\.128 ✅ 이긴 복기/);
});
