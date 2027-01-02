// v228.280 🧪 SHADOW_HALF_STOP: 손실 중 2:2 절반 당기기 (기록만) · 사후 비교 · 실제 손절선은 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), O = await import('../../app/js/meetone.js'), H = await import('../../app/js/halfstop.js'), { Engine } = await import('../../app/js/engine.js');
await new Promise(r => setTimeout(r, 600));
const pos = (o = {}) => ({ id: 'p1', market: 'KRW-AAA', name: '에이', mode: 'live', qty: 13, entry: 1000, cost: 13000, stop: 988, initStop: 988, target: 1018, openedAt: Date.now() - 12 * 60e3, scalp: true, via: 'meet', maxPx: 1000, ai: { ml: 1, mo: 1, px: 1000, sg: 'SW_PB_MA' }, ...o });
const F = (p, px, now, o = {}) => ({ ...O.feat1(p, px, { cost: 0.18, now }), r5: -0.5, ma: false, imb: -0.5, vx: 1, c1m: 0.1, btc5: 0, rng: 0.1, sp: 0.05, ...o }), sg = (c, t) => ({ signal_code: c, reason_tags: ['x'], snapshot_ts: t });
const make = () => { mem.clear(); O.moReset(); const said = [], sells = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => said.push([w, t]) : () => {}) })); Object.assign(e.cfg, S.DEFAULT_SETTINGS, { swingC: 'off', mode: 'live', style: 'scalp' }); e.broker = { sell: async () => { sells.push(1); return {}; } }; const p = pos(); e.st.positions = [p]; return { e, p, said, sells }; };
const go = (x, px, c, t, o) => O.moSell(x.e, x.p, px, { f: F(x.p, px, t, o), S: [sg(c, t)], now: t });

test('조건: 손실 + 2:2 + (센 신호 또는 연속 두 번) · 가상 손절선은 절반 · 위로만 · 지금 값에 안 붙임', () => {
  const w = o => H.halfStopWhy({ tie: true, net: -0.5, ...o }); assert.deepEqual([w({ strong: 1 }), w({ prevTie: true }), w({}), w({ strong: 1, net: 0.1 }), w({ strong: 1, tie: false }), w({ strong: 1, net: null })], ['TIE_STRONG', 'TIE_TWICE', null, null, null, null]);
  assert.equal(H.halfStopPx({ px: 996, stop: 988 }), 992); assert.ok(H.halfStopPx({ px: 990, stop: 987 }) <= 990 * 0.9975 + 1e-9); assert.deepEqual([H.halfStopPx({ px: 989, stop: 988 }), H.halfStopPx({ px: 980, stop: 988 }), H.halfStopPx({ px: 0, stop: 1 })], [null, null, null]);
});
test('진짜 회의: 센 신호면 바로 기록 · 실제 손절선·매도·보유는 그대로 · 민호가 말함', async () => {
  const x = make(), keep = p => JSON.stringify({ ...p, lastMeet: 0, noteDone: 0, no: 0 }), before = keep(x.p), t = Date.now(); await go(x, 996, 'JH_TREND_BREAK', t); const b = O.moBook(), h = b.hs[0];
  assert.equal(x.p.stop, 988); assert.deepEqual(x.sells, []); assert.equal(keep(x.p), before, '보유는 회의 시각·노트 번호 말고 그대로'); assert.deepEqual([h.v, h.s0, h.why, h.n], [992, 988, 'TIE_STRONG', 1]);
  const r = b.rows.at(-1).shadow.find(s => s.action === 'SHADOW_HALF_STOP'); assert.deepEqual([r.blocked_by_gate, r.v, r.stop], ['LOG_ONLY', 992, 988]); assert.ok(x.said.some(([w, s]) => w === 'CONS' && /가상 손절 992원 \(실제 988원 그대로\)/.test(s)));
});
test('진짜 회의: 약한 신호는 연속 두 번째에 기록 · 가운데 2:2 가 아니면 처음부터 · 이익이면 안 함', async () => {
  const x = make(); let t = Date.now(); await go(x, 996, 'JH_MOM_FADE', t); assert.equal(O.moBook().hs.length, 0); await go(x, 996, 'JH_MOM_FADE', t += 2e5, { imb: 0 }); await go(x, 996, 'JH_MOM_FADE', t += 2e5); assert.equal(O.moBook().hs.length, 0, '끊기면 다시'); await go(x, 995, 'JH_MOM_FADE', t += 2e5); assert.equal(O.moBook().hs[0].why, 'TIE_TWICE'); assert.equal(x.p.stop, 988);
  await go(x, 997, 'JH_MOM_FADE', t += 2e5); let h = O.moBook().hs; assert.equal(h.length, 1); assert.equal(h[0].v, 992.5); await go(x, 992.6, 'JH_MOM_FADE', t += 2e5); h = O.moBook().hs; assert.equal(h[0].v, 992.5, '가상 손절선도 안 내려감'); assert.equal(h[0].n, 3);
  const y = make(); await go(y, 1010, 'JH_TREND_BREAK', Date.now()); assert.equal(O.moBook().hs.length, 0);
});
test('사후 비교: 닿음·안 닿음·사이에 지나감·판 뒤 값은 안 봄·30분 뒤', () => {
  const t = 1e12, mk = () => { const r = []; H.hsPut(r, { id: 'a', m: 'K', ent: 1000, px: 996, stop: 988, v: 992, why: 'TIE_STRONG' }, t); return r; }, T = (r, n, px, open, tr) => H.hsTick(r, { now: n, px: () => px, open: () => open, trade: () => tr });
  let r = mk(); T(r, t + 6e4, 993, true); assert.equal(r[0].ht, undefined); T(r, t + 9e4, 991, true); assert.equal(r[0].hp, 991); assert.equal(T(r, t + 2e5, 985, false, { exit: 988, at: t + 2e5, why: 'stop' }).fin.length, 1); assert.equal(r[0].d, 0.3); T(r, t + 9e4 + 31 * 6e4, 1001, false, null); assert.equal(r[0].y, 1.01); assert.equal(r[0].done, 1);
  r = mk(); T(r, t + 9e4, 991, true); T(r, t + 9e5, 1018, false, { exit: 1018, at: t + 9e5, why: 'target' }); assert.equal(r[0].d, -2.7);
  r = mk(); T(r, t + 9e5, 900, false, { exit: 1018, at: t + 9e5 }); assert.equal(r[0].ht, undefined); assert.equal(r[0].d, 0); assert.equal(r[0].done, 1);
  r = mk(); T(r, t + 9e4, 980, false, null); assert.equal(r[0].ht, undefined, '거래 기록이 아직 없으면 기다림'); T(r, t + 9e4, 980, false, { exit: 987, at: t + 8e4 }); assert.deepEqual([r[0].hp, r[0].g, r[0].d], [992, 1, 0.5]);
  r = mk(); T(r, t + 9e4, 0, false, { gone: 1 }); assert.equal(H.hsStat(r).n, 0); r = mk(); T(r, t + H.HS.maxMs + 1, 995, true); assert.equal(r[0].z, 1);
});
test('감사 로그: 민호는 건수 · 태오는 비교 · 옛 기록(칸 없음)도 안 깨짐 · 카드', () => {
  const x = make(), t = Date.parse('2027-01-02T12:01:00Z'); S.save('meetOneLog', { rows: [{ t: t - 36e5, side: 'S', m: 'KRW-AAA', final_action: 'KEEP' }] }); assert.deepEqual(O.moBook().hs, []); assert.equal(O.auditInput().half.n, 0);
  S.save('meetOneLog', { rows: [{ t: t - 36e5, side: 'S', m: 'KRW-AAA', final_action: 'KEEP' }], hs: [{ id: 'z', m: 'KRW-AAA', t: t - 36e5, ent: 1000, px: 996, s0: 988, v: 992, n: 1 }] }); S.save('journal', [{ pid: 'z', market: 'KRW-AAA', at: new Date(t - 60e3).toISOString(), exit: 988, pct: -1.3, why: 'stop', mode: 'live' }]); x.e.st.positions = []; x.e.polls = [{ at: t, px: { 'KRW-AAA': 987 } }]; O.moTick(x.e, t);
  assert.ok(x.said.some(([w, s]) => w === 'AGGR' && /당긴 쪽이 덜 잃음 \(\+0\.4/.test(s)), JSON.stringify(x.said)); assert.ok(x.said.some(([w, s]) => w === 'CONS' && /가상 손절 1건 \(닿음 1\)/.test(s))); assert.ok(x.said.some(([w, s]) => w === 'AGGR' && /비교 1건: 평균 \+0\.4.*나음 1/.test(s))); assert.match(O.moCard({ ...S.DEFAULT_SETTINGS, style: 'scalp' }), /가상 손절 \(2:2 절반 당기기\) · 1건/);
});
test('격리: 기록 파일은 주문·설정을 모름 · sw 목록', () => { const s = readFileSync(new URL('../../app/js/halfstop.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /^import|sellOrAsk|broker|\.stop\s*=/m); assert.match(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /js\/halfstop\.js/); });
