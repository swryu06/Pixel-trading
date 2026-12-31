// 📑 v228.196 회의 리포트 저장 · 코드 자습
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const R = await import('../../app/js/meetrep.js');
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const T0 = Date.parse('2026-12-01T00:00:00Z'), H = 3600e3;
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
// f(회의 번호, 후보) → { parts, xr, ace }
const mk = (n, f, from = 0) => Array.from({ length: n }, (_, i) => i + from).flatMap(i => [0, 1, 2].flatMap(j => { const at = new Date(T0 + i * 3 * H).toISOString(), x = f(i, j), b = { at, market: `KRW-C${j}` }; return [{ ...b, src: 'TEAM', xr: x.xr, parts: x.parts, rk: x.rk || null, total: 1 }, ...(x.ace ? [{ ...b, src: 'ACE', verdict: x.ace, ...(x.o || {}) }] : [])]; }));
const good = (i, j) => ({ parts: j === 0 ? { TARO: 1, DIANA: -1 } : { TARO: 1, DIANA: 1 }, xr: (j === 0 ? 0.9 : 0) + rnd() * 0.4 - 0.2 });
const E = { at: 0, act: [], off: {}, seen: 0 };

test('자습: 갈렸을 때 맞은 쪽만 교훈 · 반대 방향은 반대로 · 이미 쌓인 기록으로 바로', () => {
  const s = R.study(mk(60, good), E, T0 + 200 * H);
  assert.deepEqual(s.v.act.map(l => l.id), ['p:TARO:DIANA']); assert.match(s.v.act[0].txt, /민재 쪽이 더 자주 맞았음/);
  const t = R.study(mk(60, (i, j) => { const x = good(i, j); return { ...x, xr: -x.xr }; }), E, T0 + 200 * H);
  assert.deepEqual(t.v.act.map(l => l.id), ['p:TARO:DIANA-']); assert.match(t.v.act[0].txt, /재윤 쪽이/);
  assert.equal(R.study(mk(15, good), E, T0).v.act.length, 0, '20번 미만은 안 씀');
});
test('자습: 우연은 거의 안 뽑음', () => {
  let hit = 0; for (let k = 0; k < 40; k++) hit += R.study(mk(80, () => ({ parts: Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, rnd() > 0.5 ? 1 : -1])), xr: rnd() * 4 - 2, ace: rnd() > 0.7 ? 'BUY' : 'HOLD' })), E, T0).v.act.length ? 1 : 0;
  assert.ok(hit <= 5, `가짜 교훈 ${hit}/40`);
});
test('자습: 승우 산다/안 산다 · 강제 판정은 뺌 · 같은 코인 60분 겹침은 한 번', () => {
  const f = o => mk(40, (i, j) => ({ parts: {}, xr: 0.6 + rnd() * 0.3, ace: 'HOLD', o }));
  assert.match(R.study(f(), E, T0).v.act[0].txt, /안 산다.*올랐음/);
  assert.equal(R.study(f({ forced: 'x' }), E, T0).v.act.length, 0);
  const b = R.study(mk(40, () => ({ parts: {}, xr: -0.5 - rnd() * 0.3, ace: 'BUY' })), E, T0).v.act[0]; assert.match(b.txt, /산다.*손해/);
  const at = m => new Date(T0 + m * 60e3).toISOString(), p = m => ({ at: at(m), src: 'TEAM', market: 'KRW-A', xr: 1, parts: {} }), a = m => ({ at: at(m), src: 'ACE', market: 'KRW-A', verdict: 'BUY' });
  assert.equal(R.studyCells([p(0), a(0), p(15), a(15), p(70), a(70)])['b:all'].length, 2);
});
test('은퇴: 투입 뒤 새 회의 15번이 틀리면 14일 쉼', () => {
  const a = mk(60, good), now = T0 + 60 * 3 * H, v = R.study(a, E, now - 1).v; assert.equal(v.act.length, 1);
  const s = R.study([...a, ...mk(16, (i, j) => ({ parts: j === 0 ? { TARO: 1, DIANA: -1 } : {}, xr: j === 0 ? -0.3 : 0 }), 61)], v, now + 60 * H);
  assert.equal(s.v.act.length, 0); assert.equal(s.drop.length, 1); assert.ok(s.v.off['p:TARO:DIANA'] > now);
});
test('고리: 회의 저장 · 교훈은 판단 직원에게만 · 끔/저장만 · 결과 붙이기 · 키 지움', () => {
  const cfg = { mode: 'live' }, said = []; let shown = 0;
  const eng = { cfg, ui: { result() { shown++; }, say: (w, t) => said.push(t) }, meetingLines: [{ who: 'TARO', text: '차트 좋음 sk-ant-SECRET99' }, { who: 'ACE', text: '승인' }], meetCtx: () => ({ agentLessons: a => [{ text: `옛 ${a}`, date: 'd', market: 'm', outcome: 'o' }] }) };
  const L = mk(60, good); assert.equal(R.mrpInstall(eng, { list: () => L, secrets: () => ['sk-ant-SECRET99'] }), true); assert.equal(R.mrpInstall(eng), false);
  const c = eng.meetCtx(); assert.equal(c.agentLessons('ACE').length, 2); assert.equal(c.agentLessons('TARO').length, 1); assert.equal(said.length, 1);
  assert.match(A.preamble('ACE', { cfg: S.DEFAULT_SETTINGS, ...c }), /민재 쪽이 더 자주/);
  const res = { decision: 'BUY', name: '비트', market: 'KRW-C0', mno: 3, need: 2, regime: 'risk_on', board: [{ market: 'KRW-C0', name: '비트', total: 3, price: 1, parts: { TARO: 1 } }] };
  eng.ui.result(res); assert.equal(shown, 1);
  let rows = R.mrpRows(); assert.equal(rows.length, 1); assert.ok(!JSON.stringify(rows).includes('SECRET99')); assert.equal(rows[0].ls.length, 1);
  const p = [{ src: 'TEAM', market: 'KRW-C0', at: new Date(rows[0].at + 5).toISOString(), xr: 0.51 }];
  assert.equal(R.fillReps(rows, p, [], rows[0].at + 60 * 60e3), 0); assert.equal(R.fillReps(rows, p, [], rows[0].at + 71 * 60e3), 1);
  const md = R.repMd(rows[0], [{ mno: 3, pct: 0.4, pnl: 120 }]);
  for (const x of ['📊 분석', '👔 최종 승인', '산 판단이 맞음', '실제 거래: +0.40%', '자습 교훈']) assert.ok(md.includes(x), x);
  cfg.meetRep = 'save'; assert.equal(eng.meetCtx().agentLessons('ACE').length, 1); eng.ui.result(res); assert.equal(R.mrpRows().length, 2);
  cfg.meetRep = 'off'; eng.ui.result(res); assert.equal(R.mrpRows().length, 2);
  eng.roOn = true; cfg.meetRep = 'on'; eng.ui.result(res); assert.equal(R.mrpRows().length, 2, '보기만이면 안 적음');
  eng.ui.result(null); assert.equal(shown, 5);
});
test('ZIP 이 진짜로 풀림 (한글 이름)', () => {
  const fs0 = R.repFiles([{ at: T0, m: 'KRW-BTC', dec: 'HOLD', bd: [], ln: [] }, { at: T0, m: 'KRW-BTC', dec: 'HOLD', bd: [], ln: [] }]), f = `/tmp/mrp-${process.pid}.zip`;
  assert.equal(new Set(fs0.map(x => x[0])).size, 3); fs.writeFileSync(f, R.zipOf(fs0));
  const o = execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps([[n,z.read(n).decode()] for n in z.namelist()]))', f], { encoding: 'utf8' }); fs.unlinkSync(f);
  assert.deepEqual(JSON.parse(o), fs0);
});
test('진짜 엔진에도 달림 (meetCtx · tick · ui.result 이름이 바뀌면 여기서 걸림)', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  assert.equal(typeof Engine.prototype.meetCtx, 'function'); assert.equal(typeof Engine.prototype.tick, 'function');
  const src = fs.readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /this\.ui\.result\(res\);\s*\n\s*S\.append\('meetings'/); assert.match(src, /this\.meetingLines = lines/);
});
