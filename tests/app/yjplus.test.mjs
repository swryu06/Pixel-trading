// 🧪 v228.181 맛보기 따로 성적표(그림자) · 🔬 은호 놓친 이유 '확인 중' 고침
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const PGm = await import('../../app/js/probeguard.js');
const EH = await import('../../app/js/labeh.js');
const EW = await import('../../app/js/ehwhy.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-21T05:00:00Z');
const tr = (i, pct, pnl, o = {}) => ({ at: new Date(T0 - (100 - i) * 60e3).toISOString(), market: 'KRW-A', mode: 'live', probe: true, pct, pnl, ...o });

test('🧪 맛보기 성적표: 최근 30번 합<0 · t<−0.5 → 그림자 (맛보기만 막음 · 유령 기록) → 연습 합>0 이면 다시 실전', () => {
  S.save('probeGuardSt', {}); S.save('autGhost', []); S.save('entryOff', {});
  const cfg = { mode: 'live', probeGuard: 'auto' };
  // 14번이면 아직 판정 안 함
  const bad = Array.from({ length: 29 }, (_, i) => tr(i, i % 3 ? -0.4 : 0.2, i % 3 ? -150 : 80));
  S.save('journal', bad.slice(0, 14));
  assert.equal(PGm.pgHook(cfg, T0), null, '15번 전엔 실전');
  S.save('journal', [...bad, { ...tr(50, 3, 900), probe: false }]); // 맛보기 아닌 거래는 안 셈
  const r = PGm.pgRec(J.trades(), 'live');
  assert.equal(r.n, 29); assert.ok(r.net < 0 && r.t < -0.5);
  const said = []; PGm.pgSay(t => said.push(t));
  // 엔진 propose 와 같은 길: entryOff('probe', ghost) → 막고 👻
  const g = { market: 'KRW-B', price: 100, stopPct: 1, targetPct: 2, mode: 'live' };
  const off = J.entryOff(cfg, 'probe', T0, () => g);
  assert.ok(off?.why && off.pg, '그림자면 막음');
  assert.equal(said.length, 1); assert.match(said[0], /🎯 유진: 🧪 맛보기 최근 29번 −.*원 \(t -?\d/);
  const gs = S.load('autGhost', []); assert.equal(gs.length, 1); assert.equal(gs[0].type, 'probe'); assert.equal(gs[0].kind, 'entry');
  // 다시 불러도 말은 한 번
  assert.ok(J.entryOff(cfg, 'probe', T0 + 60e3)); assert.equal(said.length, 1);
  // 다른 유형(회의·코드 길)은 이 고리와 상관없음
  assert.equal(J.entryOff(cfg, 'meet', T0), null);
  // ⚙ 끔 · ✋ 직접 주문 모드는 안 막음
  assert.equal(PGm.pgHook({ ...cfg, probeGuard: 'off' }, T0), null);
  assert.equal(PGm.pgHook({ ...cfg, mode: 'hand' }, T0), null);
  assert.match(PGm.pgLine(cfg, T0 + 60e3), /그림자/);
  // 연습 유령: 9번 합>0 이면 아직 (10번↑) · 10번 합>0 → 다시 실전 (한 번 말함)
  const st = PGm.pgLoad(); assert.ok(st.sh > 0);
  const ghost = (i, pct) => ({ at: st.sh + i * 60e3, market: 'KRW-G' + i, kind: 'entry', type: 'probe', mode: 'live', price: 1, stopPct: 1, targetPct: 2, pct });
  S.save('autGhost', Array.from({ length: 9 }, (_, i) => ghost(i + 1, 0.3)));
  assert.ok(PGm.pgHook(cfg, T0 + 2 * 3600e3)); assert.equal(said.length, 1);
  S.save('autGhost', [...Array.from({ length: 9 }, (_, i) => ghost(i + 1, 0.3)), ghost(20, -0.5)]);
  assert.equal(PGm.pgHook(cfg, T0 + 3 * 3600e3), null, '연습 합 > 0 → 실전');
  assert.equal(said.length, 2); assert.match(said[1], /다시 실전/);
  // 다시 실전 뒤엔 그 뒤 거래로만 셈 (예전 손해로 바로 다시 그림자 안 됨)
  assert.equal(PGm.pgHook(cfg, T0 + 4 * 3600e3), null); assert.equal(said.length, 2);
  assert.match(PGm.pgLine(cfg, T0 + 4 * 3600e3), /✅ 실전 · 최근 0번/);
  // 모의 기록은 실전 판정에 안 섞임
  S.save('probeGuardSt', {}); S.save('journal', bad.map(t => ({ ...t, mode: 'dry' })));
  assert.equal(PGm.pgHook(cfg, T0), null);
  PGm.pgSay(null);
});

test('🧪 맛보기 그림자: 회의 buyBar 도 같은 판정 (맛보기 폭을 관망으로) · 고리가 연결됨', async () => {
  const A = await import('../../app/js/agents.js');
  S.save('probeGuardSt', {}); S.save('entryOff', {});
  const cfg = { mode: 'live', probeGuard: 'auto', probeBand: 5, minConfidence: 70 };
  S.save('journal', []);
  assert.equal(A.buyBar({ cfg }).min, 65, '실전이면 맛보기 폭 열림');
  S.save('journal', Array.from({ length: 30 }, (_, i) => tr(i, i % 3 ? -0.5 : 0.1, i % 3 ? -200 : 40)));
  const b = A.buyBar({ cfg }); assert.equal(b.po, true); assert.equal(b.min, 70, '그림자면 맛보기 폭 닫음 (실전 주문 안 함)');
  // 설정·백업·현황판·서버 줄
  assert.equal(S.DEFAULTS?.probeGuard ?? 'auto', 'auto');
  assert.match(read('app/js/backup.js'), /'probeGuardSt'/);
  assert.match(read('app/index.html'), /name="probeGuard"/);
  assert.match(read('app/js/main.js'), /pgBoard\(\) \/\* 🧪 v228\.181 \*\//);
  assert.match(read('app/js/srvhost.js'), /pg: \(\(\) => \{ try \{ return pgLine/);
  assert.match(read('app/sw.js'), /'js\/probeguard\.js'/);
});

test('🔬 은호 놓친 이유: 진단 기록이 없거나 안 나눠져도 70분 뒤 같은 나누기로 바로 이유 (17시간 확인 중 안 남음)', async () => {
  S.save('labEhSt', {}); S.save('surgeLog', []); S.save('upGate', []); S.save('sdBusy', []); S.save('journal', []);
  const now = Date.parse('2026-12-21T05:00:10Z');
  const polls = Array.from({ length: 61 }, (_, i) => ({ at: now - (60 - i) * 60e3, px: { 'KRW-A': i > 30 ? 105 : 100, 'KRW-B': i > 20 ? 106 : 100, 'KRW-C': i > 25 ? 105 : 100 } }));
  const e = { cfg: { mode: 'dry' }, st: { day: {}, positions: [] }, llm: { ready: false }, polls };
  await EH.ehTick(e, { now, series: async () => ({ list: [], btc: null }) });
  let v = EH.ehLoad(); assert.equal(v.miss.length, 3);
  assert.deepEqual(EH.ehTally(v.miss, now).why, [['확인 중', 3]], '70분 전엔 확인 중');
  const A = v.miss.find(x => x.m === 'KRW-A'), C = v.miss.find(x => x.m === 'KRW-C');
  // A: 🚧 문턱 기록 (진단 surgeLog 엔 안 나눈 줄만 있음 = 그림자 채점이 멈춘 상태) · C: 바빠서(회의 중) · B: 아무도 안 건드림
  S.save('upGate', [{ m: 'KRW-A', at: A.t1 - 60e3, ok: false, tags: ['spr'] }]);
  S.save('sdBusy', [{ m: 'KRW-C', at: C.t1 - 30e3, k: 'b' }]);
  S.save('surgeLog', [{ m: 'KRW-A', t0: A.t0, t1: A.t1 }]);
  e.polls = [];
  const t2 = Math.max(A.t1, C.t1) + 71 * 60e3;
  await EH.ehTick(e, { now: t2 }); // 은호 혼자 (labeh.js 그대로): 짝 진단 기록이 안 나눠져 있어 A 는 계속 확인 중 (예전 버그)
  assert.equal(EH.ehLoad().miss.find(x => x.m === 'KRW-A').why, null, '예전 길은 17시간까지 확인 중');
  assert.equal(EW.ewFill(e, t2 - 2 * 60e3 - 71 * 60e3 + 60e3), 0, '70분 전엔 안 건드림');
  assert.ok(EW.ewFill(e, t2) >= 2);
  v = EH.ehLoad();
  assert.equal(v.miss.find(x => x.m === 'KRW-A').why, '문턱에서 막음', '진단이 안 나눠도 바로');
  assert.equal(v.miss.find(x => x.m === 'KRW-C').why, '바빠서 못 엶');
  assert.equal(v.miss.find(x => x.m === 'KRW-B').why, null, '아무도 안 건드렸으면 2시간까지 기다림');
  const bT1 = v.miss.find(x => x.m === 'KRW-B').t1;
  EW.ewFill(e, bT1 + 2 * 3600e3 + 60e3);
  v = EH.ehLoad();
  assert.equal(v.miss.find(x => x.m === 'KRW-B').why, '못 봄 (기록 없음)');
  assert.ok(!EH.ehTally(v.miss, bT1 + 2 * 3600e3 + 60e3).why.some(([w]) => w === '확인 중'), '확인 중 0');
  // 진단이 먼저 나눴으면 그 값 그대로 (예전 길)
  assert.equal(EW.ewWhy({ m: 'KRW-Z', t0: 1e9 - 600e3, t1: 1e9 }, [{ m: 'KRW-Z', t1: 1e9, c: 'm' }], 1e9 + 80 * 60e3, () => ({ c: 'g' })), '회의가 거름');
  // 나누기가 던져도 안 멈춤 (2시간 뒤 못 봄) · 은호 ⚙ 끔이면 안 건드림
  assert.equal(EW.ewWhy({ m: 'KRW-Z', t0: 1, t1: 1e9 }, [], 1e9 + 30 * 60e3 + 70 * 60e3, () => { throw new Error('x'); }), null);
  assert.equal(EW.ewWhy({ m: 'KRW-Z', t0: 1, t1: 1e9 }, [], 1e9 + 3 * 3600e3, () => { throw new Error('x'); }), '못 봄 (기록 없음)');
  assert.equal(EW.ewFill({ cfg: { labEh: 'off' } }, t2), 0);
  assert.match(read('app/js/main.js'), /ehwInstall\(engine, \{ on: \(\) => !S\.srvView\(\) \}\)/);
  // 🎯 진단 나누기는 그림자 채점 앞쪽 (1분봉 채점 실패에 같이 안 멈춤)
  const sh = read('app/js/engine-shadow.js'), a = sh.indexOf('await this.surgeScore(now)'), b = sh.indexOf('for (const e of confirmDue(now)');
  assert.ok(a > 0 && b > 0 && a < b);
});
