// ⏳ v228.48 지훈 팔기 전 타임머신 (매도 회의 직전 15분 1,000번 · 그림자 제안 · 채점 · 증명 · 실전 · 되돌림 · 설정 · 백업)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const T = await import('../../app/js/timemachine.js');
const H = await import('../../app/js/jhtm.js');
const B = await import('../../app/js/backup.js');
const SU = await import('../../app/js/settingsui.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const reset = () => { for (const k of ['jhTmLog', 'jhTmSt']) S.save(k, null); mem.clear(); };

// 가짜 5분봉 (씨앗 고정 · drift 로 오름/내림)
function mk(n, drift = 0, seed = 5, u = 5) {
  const r = T.rng(seed), t0 = Math.floor(Date.now() / 60e3) - n * u, t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n);
  let p = 100;
  for (let i = 0; i < n; i++) { const op = p; p *= 1 + (r() - 0.5) * 0.002 + drift; t[i] = t0 + i * u; o[i] = op; c[i] = p; h[i] = Math.max(op, p) * (1 + r() * 0.0005); l[i] = Math.min(op, p) * (1 - r() * 0.0005); }
  return { n, t, o, h, l, c, u };
}
const UP = mk(900, 0.003), DN = mk(900, -0.003, 7);
class Eng {
  constructor(cfg = {}) {
    this.cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, jhTm: 'auto', ...cfg }; this.calls = []; this.notes = []; this.said = []; this.saved = 0;
    this.st = { positions: [] }; this.prices = {}; this.dkBars = { 'KRW-UP': { 5: { S: UP } }, 'KRW-DN': { 5: { S: DN } } };
    this.ui = { say: (w, t) => this.said.push(t), note: (w, o) => this.notes.push(o) };
    this.on = true;
  }
  sellMeetOn() { return this.on; }
  lossLock() { return false; }
  rideOn() { return false; }
  save() { this.saved++; }
  async sellMeeting(pos, sig, px) { this.calls.push({ id: pos.id, sig, px, stop: pos.stop }); return { act: 'sell' }; }
  watchNote(pos, px, head, why = [], extra = []) { this.ui.note('WATCH', { head, extra }); }
}
const posOf = (m, px, o = {}) => ({ id: 'P-' + m + (o.k || ''), market: m, name: m.slice(4), entry: px * 0.995, stop: px * 0.99, initStop: px * 0.985, target: px * 1.01, scalp: true, openedAt: Date.now() - 10 * 60e3, ...o });
const lastPx = S5 => S5.c[S5.n - 1];
const proveLive = () => S.save('jhTmSt', { live: { on: true, at: 1 } });

test('⏳ 순수: 거리 · 제안 · 한 줄', () => {
  assert.deepEqual(H.jhDist({ stop: 99, target: 101, entry: 100 }, 100), { tp: 1, sp: 1 });
  assert.equal(H.jhDist({ stop: 100.5, target: 101 }, 100), null, '손절선이 지금가 위면 굴리지 않음');
  assert.equal(H.jhDist({ stop: 99, target: 100, entry: 99.9 }, 100.2).tp, H.JH.tpMin, '목표 지나면 처음 목표 폭 (최소 0.3)');
  assert.equal(H.jhDist({ stop: 99, target: 101, entry: 100, ran: true }, 100).tp, 1);
  assert.equal(H.jhSug(0.1), 'hold'); assert.equal(H.jhSug(0.05), ''); assert.equal(H.jhSug(-0.15), 'sell'); assert.equal(H.jhSug(NaN), '');
  assert.equal(H.jhLine({ pt: 41.4, ps: 22.6 }), '⏳ 15분: 목표 먼저 41% · 손절 먼저 23%');
  assert.equal(H.jhModeOf({}), 'auto'); assert.equal(H.jhModeOf({ jhTm: 'x' }), 'auto'); assert.equal(H.jhModeOf({ jhTm: 'off' }), 'off');
});

// 1분봉 열 (at 다음 분부터)
function m1(at, pxs) { const a = Math.ceil(at / 60e3), n = pxs.length, t = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n); pxs.forEach(([hi, lo, cl], i) => { t[i] = a + i; h[i] = hi; l[i] = lo; c[i] = cl; }); return { n, t, h, l, c, o: c, u: 1 }; }
test('⏳ 채점: 길 · 들고 감 · 손절선 올림 · 실전 건너뜀 (pS) · 봉 모자람', () => {
  const at = Date.UTC(2026, 11, 20, 3, 0, 30), flat = Array.from({ length: 16 }, () => [100.2, 99.9, 100.1]);
  const S1 = m1(at, flat), r = { at, px: 100, tp: 1, sp: 1 };
  assert.equal(+H.jhPath(S1, r, 1).toFixed(4), 0.1, '시간 끝 → 마지막 종가');
  assert.equal(H.jhPath(m1(at, flat.slice(0, 5)), r, 1), null, '15분 안 됨');
  const both = m1(at, [[101.5, 98.5, 100], ...flat]); assert.equal(H.jhPath(both, r, 1, 0.05), -1.05, '둘 다 → 손절 + 미끄럼');
  const fall = m1(at, [[100.1, 99.6, 99.7], [99.7, 98.8, 98.9], ...flat.slice(2)]);
  // hold 제안 · 회의가 팜 → 이득 = 들고 갔을 때 결과
  assert.equal(H.jhGrade(S1, { ...r, sug: 'hold', a: 'sell' }), 0.1);
  assert.equal(H.jhGrade(fall, { ...r, sug: 'hold', a: 'sell' }, 0.05), -1.05, '팔았어야 했으면 −');
  assert.equal(H.jhGrade(fall, { ...r, sug: 'hold', a: 'hold', sp2: 1 }), 0, '회의도 들고 감 → 0');
  assert.equal(H.jhGrade(fall, { ...r, sug: 'hold', a: 'half', sp2: 1 }, 0), -0.5);
  assert.equal(H.jhGrade(S1, { ...r, sug: 'hold', a: 'skip', sp2: 1, act: 1 }, 0, 0.5), 0.05, '실전 건너뜀: 회의가 팔았을 몫 × 결과');
  // sell 제안: 남은 몫 × (−0.3% 손절 − 원래 손절)
  assert.equal(H.jhGrade(fall, { ...r, sug: 'sell', a: 'hold', sp2: 1 }, 0), 0.7, '−0.3% 에서 나감 vs −1%');
  assert.equal(H.jhGrade(fall, { ...r, sug: 'sell', a: 'sell', sp2: 1 }), 0, '회의가 팔았으면 0');
  assert.equal(H.jhGrade(S1, { ...r, sug: 'sell', a: 'hold', sp2: 0.3, act: 1 }, 0), 0, '안 빠지면 0');
  assert.equal(H.jhPSell([], 'live', 'target'), 1); assert.equal(H.jhPSell([], 'live', 'soft'), 0);
  const hs = Array.from({ length: 6 }, (_, i) => ({ sug: 'hold', md: 'live', k: 'target', a: i < 3 ? 'sell' : i < 4 ? 'half' : 'run' }));
  assert.equal(H.jhPSell(hs, 'live', 'target'), 0.583);
});

test('⏳ 증명: 40개 평균 + t>1 → 실전 · 모드 따로 · 20번 합계 − → 되돌림 3일', () => {
  const now = Date.UTC(2026, 11, 26);
  const rows = Array.from({ length: 40 }, (_, i) => ({ md: 'live', at: now - 1e6 + i, o: i % 4 ? 0.3 : -0.2, sug: 'hold' }));
  let p = H.jhProof(rows.slice(0, 39), 'live', {}, now); assert.equal(p.changed, '', '39개는 아직');
  p = H.jhProof(rows, 'live', {}, now); assert.equal(p.changed, 'on'); assert.ok(p.s.on);
  assert.equal(H.jhProof(rows, 'dry', {}, now).changed, '', '모의는 따로');
  assert.equal(H.jhActOn({ mode: 'live', jhTm: 'auto' }, { live: p.s, dry: {} }), true);
  assert.equal(H.jhActOn({ mode: 'dry', jhTm: 'auto' }, { live: p.s, dry: {} }), false);
  assert.equal(H.jhActOn({ mode: 'live', jhTm: 'shadow' }, { live: p.s, dry: {} }), false, '⚙ 그림자는 기록만');
  const acts = Array.from({ length: 20 }, (_, i) => ({ md: 'live', act: 1, at: now + 10 + i, o: i % 2 ? 0.1 : -0.2 }));
  const q = H.jhProof([...rows, ...acts.slice(0, 19)], 'live', p.s, now + 100); assert.equal(q.changed, '');
  const z = H.jhProof([...rows, ...acts], 'live', p.s, now + 100); assert.equal(z.changed, 'off'); assert.equal(z.s.offUntil, now + 100 + 3 * 86400e3);
  const more = Array.from({ length: 50 }, (_, i) => ({ md: 'live', at: now + 200 + i, o: 0.5 + (i % 3) * 0.1 }));
  assert.equal(H.jhProof([...rows, ...acts, ...more], 'live', z.s, now + 1000).changed, '', '3일 안엔 다시 안 켬');
  assert.equal(H.jhProof([...rows, ...acts, ...more], 'live', z.s, now + 3 * 86400e3 + 200).changed, 'on', '3일 뒤 새 줄로 다시');
});

test('⏳ 그림자: 회의는 그대로 열림 · 제안 기록 · 회의 결과 · 말풍선 한 줄', async () => {
  reset();
  const e = new Eng(); assert.equal(H.jhInstall(e), true); assert.equal(H.jhInstall(e), false, '두 번 안 씌움');
  const px = lastPx(UP), pos = posOf('KRW-UP', px); e.st.positions.push(pos); e.prices['KRW-UP'] = px;
  const t0 = performance.now(); const a = await e.sellMeeting(pos, '호가가 매도 쪽으로 크게 쏠림 (쏠림 -0.6)', px, { type: 'book' }); const ms = performance.now() - t0;
  assert.equal(a.act, 'sell'); assert.equal(e.calls.length, 1, '회의 열림');
  assert.ok(pos.jhTm && Number.isFinite(pos.jhTm.pt) && pos.jhTm.line.startsWith('⏳ 15분: 목표 먼저'), JSON.stringify(pos.jhTm));
  assert.ok(ms < 300, `굴림 ${ms}ms`); assert.ok(pos.jhTm.ms < 80, `계산 ${pos.jhTm.ms}ms`);
  assert.equal(pos.jhTm.sug, 'hold', `오르는 코인 기대 ${pos.jhTm.ev}`);
  const rows = H.jhRows(); assert.equal(rows.length, 1); assert.equal(rows[0].sug, 'hold'); assert.equal(rows[0].a, 'sell'); assert.equal(rows[0].k, 'soft'); assert.ok(!rows[0].act);
  e.watchNote(pos, px, '그대로', ['x']);
  const sec = e.notes.at(-1).extra.at(-1); assert.match(sec.h, /15분 타임머신/); assert.match(sec.items[0].t, /^⏳ 15분: 목표 먼저 \d+% · 손절 먼저 \d+%$/); assert.match(sec.items[1].t, /그림자/);
  // 회의를 안 여는 길은 손대지 않음
  e.on = false; await e.sellMeeting(pos, 'target', px); assert.equal(H.jhRows().length, 1, 'AI 회의 꺼짐 → 기록 없음'); assert.equal(e.calls.length, 2);
  e.on = true;
  e.cfg.jhTm = 'off'; await e.sellMeeting(pos, 'target', px); assert.equal(H.jhRows().length, 1, '끔');
});

test('⏳ 실전 hold: 회의 안 엶 · 60초 안 다시 안 굴림 · 센 신호 3번까지 · 목표가 번 돈 잠금 · 손절선 안 내림', async () => {
  reset(); proveLive();
  const e = new Eng(); H.jhInstall(e);
  const px = lastPx(UP), pos = posOf('KRW-UP', px); e.st.positions.push(pos); e.prices['KRW-UP'] = px;
  const s0 = pos.stop;
  const a = await e.sellMeeting(pos, 'target', px);
  assert.deepEqual(a, { act: 'hold', code: true, jh: 1 }); assert.equal(e.calls.length, 0, 'AI 회의 안 엶');
  assert.ok(pos.stop >= s0, '손절선 안 내림'); assert.ok(Math.abs(pos.stop - Math.min(px, pos.target) * 0.997) < 1e-3, '목표가 번 돈 잠금');
  assert.equal(pos.locked, true, '목표가 잠금 → locked (회의와 같게 · 꼬리 기다림·더 들고 가기 안 탐)');
  const r = H.jhRows(); assert.equal(r.length, 1); assert.equal(r[0].act, 1); assert.equal(r[0].a, 'skip');
  assert.match(e.said.join('\n'), /매도 회의 안 열고 들고 가요/);
  await e.sellMeeting(pos, 'target', px); assert.equal(H.jhRows().length, 1, '60초 안: 다시 안 굴림'); assert.equal(e.calls.length, 0);
  // 60초 지난 것처럼
  for (let i = 0; i < 2; i++) { pos.jhSkip.target.at -= 61e3; pos.jhTm.at -= 61e3; await e.sellMeeting(pos, 'target', px); }
  assert.equal(e.calls.length, 0); assert.equal(pos.jhSkip.target.n, 3);
  pos.jhSkip.target.at -= 61e3; pos.jhTm.at -= 61e3; await e.sellMeeting(pos, 'target', px);
  assert.equal(e.calls.length, 1, '센 신호는 3번 건너뛴 뒤 회의'); assert.ok(!pos.jhSkip.target, '회의 뒤 지움');
  // 직접 주문 · 킬 · 브레이커 → 기록만
  for (const set of [x => { x.cfg.mode = 'hand'; }, x => { x.st.kill = true; }, x => { Object.defineProperty(x, 'brakeLevel', { get: () => 'stopped' }); }]) {
    const e2 = new Eng(); H.jhInstall(e2); set(e2); if (e2.cfg.mode === 'hand') S.save('jhTmSt', { dry: { on: true, at: 1 }, live: { on: true, at: 1 } });
    const p2 = posOf('KRW-UP', px, { k: 'x' }); e2.st.positions.push(p2);
    await e2.sellMeeting(p2, 'target', px); assert.equal(e2.calls.length, 1, '회의 그대로');
    proveLive();
  }
});

test('⏳ 실전 sell: 손절선 = max(손절선, 지금가 −0.3%) · 회의는 그대로 · 시장가 매도 없음 · 내리지 않음', async () => {
  reset(); proveLive();
  const e = new Eng(); H.jhInstall(e);
  const px = lastPx(DN), pos = posOf('KRW-DN', px, { stop: px * 0.98, target: px * 1.004 }); e.st.positions.push(pos); e.prices['KRW-DN'] = px;
  await e.sellMeeting(pos, '최고 +0.8%에서 +0.2%로 수익 절반 넘게 반납', px, { type: 'giveback' });
  assert.equal(pos.jhTm.sug, 'sell', `내리는 코인 기대 ${pos.jhTm.ev}`);
  assert.equal(e.calls.length, 1, '회의는 열림 (파는 건 회의가)'); assert.ok(Math.abs(e.calls[0].stop - px * 0.997) < 1e-3, '회의 전에 손절선 올림');
  const r = H.jhRows().at(-1); assert.equal(r.act, 1); assert.equal(r.sug, 'sell');
  const hi = posOf('KRW-DN', px, { k: 'h', stop: px * 0.999, target: px * 1.004 }); e.st.positions.push(hi);
  hi.jhTm = null; await e.sellMeeting(hi, 'scalptime', px);
  assert.ok(hi.stop >= px * 0.999 - 1e-9, '이미 더 높으면 그대로');
});

test('⏳ 보유 감시 틱: 60초마다 굴림 · 채점 (1분봉) · 증명', async () => {
  reset();
  const e = new Eng({ mode: 'dry' }); H.jhInstall(e);
  const px = lastPx(UP), pos = posOf('KRW-UP', px); e.st.positions.push(pos); e.prices['KRW-UP'] = px;
  await H.jhTick(e); assert.ok(pos.jhTm?.line, '보유 감시 굴림'); const at0 = pos.jhTm.at;
  await H.jhTick(e); assert.equal(pos.jhTm.at, at0, '60초 안 다시 안 굴림');
  // 채점: 지난 줄 + 가짜 1분봉 (빗썸 모양)
  const at = Date.now() - 30 * 60e3, kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const raw = Array.from({ length: 40 }, (_, i) => { const t = (Math.ceil(at / 60e3) + i) * 60e3; return { candle_date_time_kst: kst(t), opening_price: 100, high_price: 100.2, low_price: 99.9, trade_price: 100.1, candle_acc_trade_volume: 1, candle_acc_trade_price: 100 }; });
  e.api = { candles: async () => raw.slice() }; // 빗썸 api.candles 는 옛것 먼저
  S.save('jhTmLog', Array.from({ length: 40 }, (_, i) => ({ id: 'r' + i, pid: 'Z' + i, m: 'KRW-Z', at: at + i, md: 'dry', k: 'target', px: 100, tp: 1, sp: 1, sug: 'hold', a: 'sell', ev: 0.2 })));
  e.__jhPf = Date.now();
  await H.jhTick(e); assert.equal(H.jhRows().filter(r => 'o' in r).length, 2, '1분에 2줄');
  assert.equal(H.jhRows()[0].o, 0.1);
  const L = H.jhRows().map((r, i) => ({ ...r, o: 0.1 + (i % 3) * 0.05 })); S.save('jhTmLog', L);
  e.__jhPf = 0; await H.jhTick(e);
  assert.equal(H.jhSt().dry.on, true, '증명 → 실전'); assert.equal(H.jhSt().live.on, undefined, '실전 모드는 그대로');
  assert.match(e.said.join('\n'), /지훈 타임머신 증명/);
  assert.match(H.jhHtml(e.cfg), /지훈 팔기 전 타임머신 실전/); assert.match(H.jhHtml({ mode: 'live' }), /그림자/);
  e.cfg.jhTm = 'off'; pos.jhTm = null; await H.jhTick(e); assert.equal(pos.jhTm, null, '끔');
});

test('⏳ 검사 고침: 겹치는 줄 (15분 안 같은 보유·종류) 은 한 번만 · 증명·되돌림도 한 판 한 줄', async () => {
  reset(); proveLive();
  const e = new Eng(); H.jhInstall(e);
  const px = lastPx(UP), pos = posOf('KRW-UP', px); e.st.positions.push(pos); e.prices['KRW-UP'] = px;
  const sig = '호가가 매도 쪽으로 크게 쏠림 (쏠림 -0.6)';
  for (let i = 0; i < 6; i++) { if (pos.jhSkip?.soft) pos.jhSkip.soft.at -= 61e3; if (pos.jhTm) pos.jhTm.at -= 61e3; const a = await e.sellMeeting(pos, sig, px, { type: 'book' }); assert.equal(a.act, 'hold'); }
  assert.equal(e.calls.length, 0, '약한 신호 계속 건너뜀');
  assert.equal(H.jhRows().filter(r => r.act).length, 1, '건너뛴 판 첫 줄만');
  // 그림자: 3분마다 회의 → 15분 안 한 줄
  reset(); const e2 = new Eng(); H.jhInstall(e2); const p2 = posOf('KRW-UP', px, { k: 's' }); e2.st.positions.push(p2);
  for (let i = 0; i < 4; i++) { if (p2.jhTm) p2.jhTm.at -= 61e3; await e2.sellMeeting(p2, sig, px, { type: 'book' }); }
  assert.equal(e2.calls.length, 4, '회의는 그대로'); assert.equal(H.jhRows().length, 1, '줄은 하나');
  // 증명: 같은 보유 40줄 (3분 간격) → 15분마다 첫 줄만
  const now = Date.UTC(2026, 11, 26);
  const same = Array.from({ length: 60 }, (_, i) => ({ pid: 'A', k: 'soft', md: 'live', at: now - 1e7 + i * 180e3, o: 0.3 + (i % 2) * 0.1, sug: 'hold' }));
  assert.equal(H.jhDedup(same).length, 12); assert.equal(H.jhProof(same, 'live', {}, now).changed, '', '한 보유 겹친 창으로는 증명 안 됨');
  const diff = same.map((r, i) => ({ ...r, pid: 'A' + i }));
  assert.equal(H.jhProof(diff, 'live', {}, now).changed, 'on');
  // 되돌림: 한 보유 20분 동안 20줄 (−) → 한 줄로 셈 → 안 되돌림
  const s1 = { on: true, at: now };
  const acts = Array.from({ length: 20 }, (_, i) => ({ pid: 'B', k: 'soft', md: 'live', act: 1, at: now + 10 + i * 60e3, o: -0.2 }));
  assert.equal(H.jhProof(acts, 'live', s1, now + 2e6).changed, '', '한 판이 되돌림을 정하지 않음');
  assert.equal(H.jhProof(acts.map((r, i) => ({ ...r, pid: 'B' + i })), 'live', s1, now + 2e6).changed, 'off');
});

test('⏳ 검사 고침: 직접 주문 (설정 hand · 보유 hand) → 굴림·기록 안 함 (모의 증명에 안 섞임)', async () => {
  reset(); S.save('jhTmSt', { dry: { on: true, at: 1 }, live: { on: true, at: 1 } });
  const px = lastPx(UP);
  const e = new Eng({ mode: 'hand' }); H.jhInstall(e); const p = posOf('KRW-UP', px); e.st.positions.push(p);
  await e.sellMeeting(p, '호가가 매도 쪽으로 크게 쏠림 (쏠림 -0.6)', px, { type: 'book' });
  assert.equal(e.calls.length, 1); assert.equal(H.jhRows().length, 0, '설정 hand → 기록 없음');
  const e2 = new Eng({ mode: 'dry' }); H.jhInstall(e2); const p2 = posOf('KRW-UP', px, { k: 'h', mode: 'hand' }); e2.st.positions.push(p2);
  await e2.sellMeeting(p2, 'target', px);
  assert.equal(e2.calls.length, 1, '회의 그대로'); assert.equal(H.jhRows().length, 0, '보유 hand → 기록 없음'); assert.equal(p2.stop, px * 0.99, '손절선 그대로');
});

test('⏳ 설정 4곳 · 백업 · 서비스 워커 · 고리는 main.js (engine.js · broker.js 그대로) · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.jhTm, 'auto');
  const f = SU.FIELDS.jhTm; assert.ok(f && f[0] === 'proof' && f[1].length <= 24 && f[2].length <= 40, JSON.stringify(f));
  const html = read('app/index.html'); assert.match(html, /<select name="jhTm"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.jhTm\.value = \['shadow', 'off'\]/); assert.match(main, /c\.jhTm = \['shadow', 'off'\]/); assert.match(main, /jhTmInstall\(engine\)/) /* 합친 뒤: 📡 jhwatch 도 jhInstall 이라 이름만 바꿈 */; assert.match(main, /jhHtml\(engine\.cfg/);
  for (const k of ['jhTmLog', 'jhTmSt']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.ok(read('app/sw.js').includes("'js/jhtm.js'"));
  assert.doesNotMatch(read('app/js/engine.js'), /jhtm|jhTm/); assert.doesNotMatch(read('app/js/broker.js'), /jhtm|jhTm/); assert.doesNotMatch(read('app/js/exitx.js'), /jhtm|jhTm/);
  assert.match(read('app/js/engine-sell.js'), /timeMachine: pos\.jhTm\.line/, '회의 자료에 한 줄');
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.61 ⏳ 지훈 팔기 전 타임머신 (15분 1,000번 · 그림자 → 증명 후 실전)') > 0 && rd.split('\n## ').slice(1, 3).some(x => x.startsWith('v228.61 ⏳ 지훈 팔기 전 타임머신')), 'README 위쪽'); // 🎯 v228.62 시완 통과 순서가 맨 위
  const src = read('app/js/jhtm.js'); assert.doesNotMatch(src, /\bllm\b|\.ask\(|\.close\(|sellOrAsk|broker\.(buy|sell)/, 'AI 0원 · 시장가 매도 없음');
});
