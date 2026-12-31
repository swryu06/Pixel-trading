// 🔐🩺🔗🧑‍⚖ v228.69 검사 고침 회귀 시험 (채점 재시도 · 오류 1시간 · 비우기 중 키 점검 · 겹친 신호 묶음 · 타임머신 손절선)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
await import('../../app/js/store.js');
const BLm = await import('../../app/js/btclead.js');
const EW = await import('../../app/js/exitwho.js');
const H = await import('../../app/js/srvhealth.js');
const K = await import('../../app/js/keychk.js');
const T0 = Date.parse('2026-12-20T00:00:00Z');

test('🔗 채점 실패: 매 틱 다시 안 부름 · 3번이면 포기 · 뒤 줄이 막히지 않음', async () => {
  mem.clear();
  const now0 = T0 + 3 * 3600e3;
  const rows = Array.from({ length: 5 }, (_, i) => ({ at: T0 + i * 60e3, ev: T0 + i * 60e3, m: 'KRW-T' + i, px: 100, stopPct: 1, targetPct: 2, net: null }));
  let calls = 0;
  const eng = { cfg: { mode: 'live', btcLead: 'shadow' }, st: { positions: [], watch: { coins: [] } }, __blG: { stats: {}, rows }, __blUpd: now0 + 1e12, polls: [], log: () => {}, ui: { say: () => {} },
    api: { candles: async () => { calls++; return []; } } };
  let now = now0;
  for (let i = 0; i < 10; i++) { await BLm.blRun(eng, now); now += 5000; }
  assert.equal(calls, 5, '10틱에 줄마다 1번만 (실패한 앞 3줄은 10분 뒤 · 뒤 2줄이 막히지 않음)');
  assert.ok(rows.every(r => r.tn === 1 && !r.x && r.nt > now));
  // 10분씩 지나며: 앞 3줄은 3번째에 포기 (x=1) → 4·5번째 줄 차례
  for (let k = 0; k < 6; k++) { now += 10 * 60e3 + 1; await BLm.blRun(eng, now); await BLm.blRun(eng, now + 5000); }
  assert.ok(rows.every(r => r.x === 1 && r.tn === 3), '3번 실패 → 포기 (x 는 남음)');
  const c = calls; await BLm.blRun(eng, now + 3600e3); assert.equal(calls, c, '포기한 줄은 다시 안 부름');
  // 순수: 16시간 지나면 한 번에 포기 · x 는 지우지 않음
  const r = BLm.blMiss({ at: 0 }, 17 * 3600e3); assert.equal(r.x, 1);
  assert.deepEqual(BLm.blDue([{ at: 0, net: null, nt: 2 * 3600e3 }], 3600e3 * 1.5), [], '다시 볼 때 전엔 안 봄');
});

test('🩺 오류 1시간: 48시간 누적 n 이 아니라 늘어난 만큼만 · 알림 안 반복', () => {
  const now = T0, m = H.shMeter({ now: () => now, t0: now - 50 * 3600e3 });
  const old = { k: 'e', s: 'app', m: '같은 오류', n: 200, a: now - 47 * 3600e3, b: now - 60e3 };
  assert.equal(H.shSample({ errs: [old] }, now).errH, 0, '미터 없음: 처음 생긴 게 1시간 전이면 안 셈');
  assert.equal(H.shSample({ meter: m, errs: [old] }, now).errH, 0, '처음 본 오래된 칸은 기준만');
  const s2 = H.shSample({ meter: m, errs: [{ ...old, n: 201, b: now + 60e3 }] }, now + 60e3);
  assert.equal(s2.errH, 1); assert.equal(H.shAlerts(s2).some(x => x.k === 'err'), false);
  assert.equal(H.shSample({ meter: m, errs: [{ ...old, n: 201 }] }, now + 3700e3).errH, 0, '1시간 지나면 빠짐');
  // 1시간에 정말 많이 나면 알림
  const fresh = { k: 'e', s: 'app', m: '새 오류', n: 40, a: now + 3600e3, b: now + 3650e3 };
  assert.equal(H.shSample({ meter: m, errs: [{ ...old, n: 201 }, fresh] }, now + 3700e3).errH, 40);
});

test('🔐 비우기(drain) 중 키 위험 → 멈춤 이유를 keychk 로 (undrain 이 안 풂)', () => {
  let saved = 0;
  const e = { st: { kill: true, killWhy: { by: 'drain', why: '업데이트', at: 1, auto: true, ac: { on: 1 } } }, cfg: { mode: 'live' }, save() { saved++; }, toggleKill() { throw new Error('뒤집으면 안 됨'); } };
  assert.equal(K.kcApply(e, { danger: true, why: '출금 권한 켜짐' }), true);
  assert.equal(e.st.kill, true); assert.equal(e.st.killWhy.by, 'keychk'); assert.match(e.st.killWhy.why, /출금 권한/); assert.equal(saved, 1);
  // srvhost undrain 조건 (by === 'drain' 일 때만 풂) 에 안 걸림
  assert.equal(!e.st.killWhy || e.st.killWhy.by === 'drain', false);
  const o = { st: { kill: true, killWhy: { by: 'owner' } }, cfg: { mode: 'live' }, toggleKill() { throw new Error('x'); } };
  assert.equal(K.kcApply(o, { danger: true, why: 'x' }), false); assert.equal(o.st.killWhy.by, 'owner', '대표님 멈춤은 그대로');
});

test('🔗 증명: 채점 길(60분)이 겹치는 신호는 한 묶음', () => {
  // 15분마다 신호 32번 (8시간) → 60분 묶음 8개
  const rows = Array.from({ length: 32 }, (_, i) => ({ at: T0 + i * 15 * 60e3, ev: T0 + i * 15 * 60e3, net: 0.3 + (i % 3) * 0.05 }));
  const p = BLm.blProof(rows); assert.equal(p.ev, 8); assert.equal(p.n, 32);
  // 같은 랠리 4신호가 모두 좋아도 1묶음 → t 못 넘음
  const rally = Array.from({ length: 30 }, (_, i) => ({ at: T0 + (i % 4) * 15 * 60e3, ev: T0 + (i % 4) * 15 * 60e3, net: 1 }));
  const q = BLm.blProof(rally); assert.equal(q.ev, 1); assert.equal(q.ok, false);
});

test('🧑‍⚖ 타임머신 팔기 제안의 손절선 올림 → ⏳ 지훈 타임머신 · 회의 잠금은 🗣', async () => {
  mem.clear();
  const pos = { id: 'q1', market: 'KRW-Q', entry: 100, initStop: 98, stop: 98, target: 104, qty: 1, peak: 100, jhSkip: { target: { at: 5, n: 1 } } };
  const eng = { st: { positions: [pos] }, cfg: { mode: 'live' }, async tick() {}, async fastCheck() { return ''; }, exitAct() {}, async close() {}, addCum() {},
    async sellMeeting(p, sig, px) { if (sig === 'jh') { delete p.jhSkip.target; p.peak = px; p.stop = 101; } else { p.stop = 102; p.locked = true; } return null; } };
  assert.equal(EW.ewInstall(eng), true);
  await eng.sellMeeting(pos, 'jh', 103);
  assert.equal(pos.xws.by, 'jhtm');
  await eng.sellMeeting(pos, 'meet', 103.5);
  assert.equal(pos.xws.by, 'lock');
});
