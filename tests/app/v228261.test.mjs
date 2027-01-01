// v228.261 🏎 흔들림 경계·유진이 가진 코인·결재 뒤 조심 점검 → 6,000원 · 🔍 승우 거절 진짜 이유
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const K = await import('../../app/js/acesign.js'), W = await import('../../app/js/twotier.js'), FT = await import('../../app/js/fasttrack.js'), L = await import('../../app/js/lots.js'), N = await import('../../app/js/whynot.js'), B = await import('../../app/js/smallbuy.js'), SX = await import('../../app/js/setups.js'), E5 = await import('../../app/js/entry.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 400));
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'on', meetEase: 'on', meetSmall: 'on', twoTier: 'on', yjAlways: 'on', fastTrack: 'on', mode: 'live', style: 'scalp' }, P3 = { DIANA: 1, LEVI: 1, NOVA: 1 };
const sign = (o = {}, io = {}) => K.ksSign({ cfg: ON, hk: { verdict: 'approve', mc: { verdict: 'PASS', k: 1, why: [] } }, pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {}, sim: { pass: true } }, row: { cnK: 3, parts: P3 }, score: 5.46, need: 1.25, conf: 60, J: { F: { spread: 0.05 } }, ...o }, { bad: () => [], held: async () => ({ n: 0, names: [] }), full: () => false, ...io });
const eng = (ps, cfg = {}) => ({ cfg: { ...ON, ...cfg }, st: { positions: ps }, lotCodeOnly: L.methods.lotCodeOnly }), pos = (market, via, mode = 'live') => ({ market, via, mode });
test('🤝 유진·하준만 가진 코인은 6,000원 · 회의가 가졌거나 직접 산 코인은 거절 · 끄면 예전', async () => {
  const H = (ps, cfg) => K.sameHeld('KRW-A', { eng: eng(ps, cfg), barsOf: () => [] });
  for (const v of ['desk', 'tk:st', 'hunt']) { const h = await H([pos('KRW-A', v)]); assert.equal(h.dup, false, v); assert.equal(h.lot, 1); }
  assert.equal((await H([pos('KRW-A', 'meet')])).dup, true); assert.equal((await H([pos('KRW-A', 'desk'), pos('KRW-A', 'meet')])).dup, true); assert.equal((await H([pos('KRW-A', 'desk')], { fastTrack: 'off' })).dup, true); assert.equal((await H([pos('KRW-B', 'desk')])).lot, undefined);
  const three = await H([pos('KRW-A', 'desk'), pos('KRW-B', 'desk'), pos('KRW-C', 'desk')]); assert.equal(three.lot, 1); assert.equal(three.n, 0); // 자기 자신은 '비슷한 흐름'으로 안 셈
  const r = await sign({}, { held: async () => ({ dup: false, lot: 1, n: 0, names: [] }) }); assert.equal(r.a.decision, 'BUY'); assert.equal(r.tt, 'lot'); assert.ok(r.a.size_multiplier <= 0.5);
  assert.equal((await sign({}, { held: async () => ({ dup: true, n: 0, names: [] }) })).a.decision, 'HOLD');
});
test('🚧 흔들림 35~40%만 심사해서 6,000원 · 40%↑·끔은 예전처럼 거름 · 치명 위험은 그대로 거절', async () => {
  assert.equal(K.shSoft(ON, { p: 35 }), true); assert.equal(K.shSoft(ON, { p: 39.4 }), true); assert.equal(K.shSoft(ON, { p: 40 }), false); assert.equal(K.shSoft({ ...ON, fastTrack: 'off' }, { p: 36 }), false); assert.equal(K.shSoft({ ...ON, aceSign: 'haiku' }, { p: 36 }), false); assert.equal(K.shSoft(ON, null), false);
  const row = { cnK: 3, parts: P3, shk: 36 }, r = await sign({ row }); assert.equal(r.tt, 'shake'); assert.match(r.a.summary, /흔들림 경계.*6,000원/);
  assert.equal((await sign({ row, hk: { verdict: 'approve', mc: { verdict: 'REJECT', why: ['0.4%에 5배 매도벽'] } } })).a.decision, 'HOLD');
  assert.match(readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8'), /if \(shSoft\(ctx\.cfg, g\)\) \{[^\n]+c\.shk = g\.p; return false; \}/);
});
test('🔍 승우 거절 카드에 진짜 이유', async () => {
  const a = (await sign({}, { held: async () => ({ dup: true, n: 0, names: [] }) })).a; assert.equal(a.confidence, 50);
  assert.equal(N.whyRes({ reason: 'ace', decision: 'HOLD', ace: a }).w, '승우 거절 · 이미 가진 코인');
});
class X {
  constructor() { this.cfg = { ...ON }; this.st = { positions: [] }; this.autoOn = true; this.ok = 0; this.L = []; this.ui = { say: (w, t) => this.L.push(t) }; }
  save() {} heldOf() { return this.held || null; } async approve() { this.ok++; } tick() {} cycle() {}
  v196Pre(r) { if (this.v) { this.ui.say('G', '안 삽니다'); return this.v; } r.cfd = { v: 1 }; return ''; }
  driftWait() { return this.dr ? 'driftwait' : null; } async lateCheck(r, now, o = {}) { return this.late || (o.noWait ? null : this.driftWait(r, 100.5, now)); } chaseStart() { return false; } sprCheck() { return this.sp ? { skip: 1 } : null; }
  async propose(r) { const v = this.v196Pre(r); if (v) return v; const l = await this.lateCheck(r); if (l) return l; if (this.sprCheck(r.pick)?.skip) return 'spr'; this.st.pending = { market: r.market, krw: 50000, plan: r.plan, ai: { ...r.ai }, ...(this.dip ? { dip: { d: 0.3 } } : {}), ...(this.cf ? { confirm: {} } : {}) }; if (!this.dip && !this.cf) await this.approve(); return 'buy'; }
}
FT.ftInstall(X);
const go = async (o = {}, r = {}, cnt = 0) => { const x = new X(); const { cfg, ...rest } = o; Object.assign(x, rest); Object.assign(x.cfg, cfg); x.st.positions = Array.from({ length: cnt }, (_, i) => ({ id: 'q' + i, mode: 'live', ai: { ks: 1 }, openedAt: Date.now() - 1e5 })); W.ttEng(x); const res = { market: 'KRW-A', name: 'A', decision: 'BUY', ace: { ks: 1 }, plan: { stop_price: 99 }, pick: {}, ai: { ks: 1 }, ...r }; return { x, res, out: await x.propose(res) }; };
test('🏎 평소 크기 결재가 진짜 하락·쉼·눌림 대기·확인·호가÷손절에 걸리면 6,000원으로 바로 · 안 걸리면 평소 크기', async () => {
  for (const [o, tt] of [[{ v: 'rdrop' }, 'rd'], [{ v: 's2rest' }, 'rest'], [{ dip: 1 }, 'wait'], [{ cf: 1 }, 'wait'], [{ sp: 1 }, 'spr']]) {
    const g = await go(o); assert.equal(g.out, 'buy', tt); assert.equal(g.x.ok, 1, tt); const p = g.x.st.pending; assert.equal(p.ai.tt, tt); assert.equal(p.ai.tag, 'fasttrack_6k'); assert.equal(p.dip || p.confirm, undefined); assert.ok(!g.x.L.includes('안 삽니다'));
    assert.equal(B.sbFix(p, g.x.cfg), true); assert.equal(p.krw, 6000);
  }
  const n = await go(); assert.equal(n.out, 'buy'); assert.equal(n.res.ai.tt, undefined); assert.equal(n.x.st.pending.plan.sm6, undefined);
});
test('그대로 막음: 손절 너무 멂·늦은 신호 · 1시간 5번 참·끔·직접 결재·코드 결재 아님은 예전 그대로', async () => {
  assert.equal((await go({ v: 'sufar' })).out, 'sufar'); assert.equal((await go({ late: 'late' })).out, 'late'); assert.equal((await go({ v: 'rdrop' }, { plan: { su: 'z', suRaw: 9 } })).out, 'rdrop');
  for (const a of [[{ v: 'rdrop' }, {}, 5], [{ v: 'rdrop', cfg: { fastTrack: 'off' } }], [{ v: 'rdrop', autoOn: false }], [{ v: 'rdrop' }, { ace: {} }], [{ v: 'rdrop', held: {} }]]) assert.equal((await go(...a)).out, 'rdrop');
  const d = await go({ dip: 1 }, {}, 5); assert.equal(d.x.ok, 0); assert.ok(d.x.st.pending.dip); void Engine; void SX; void E5;
});
test('진짜 엔진: 진짜 하락 코인도 결재가 났으면 6,000원 표시로 통과 · 끄면 막음 · ⏱ 오른 코인 대기 대신 바로', () => {
  const mk = cfg => { const e = new Engine(new Proxy({}, { get: () => () => {} })); Object.assign(e.cfg, { claudeKey: '', ...ON, chartScalp: 'on', ...cfg }); e.st.auto = { ...(e.st.auto || {}), on: true }; e.st.positions = []; W.ttEng(e); return e; };
  const res = () => ({ market: 'KRW-A', name: 'A', decision: 'BUY', ace: { ks: 1, decision: 'BUY', confidence: 60 }, guard: { size_multiplier: 1 }, plan: { stop_price: 99, target_price: 102 }, pick: { market: 'KRW-A', ticker: { price: 100 }, book: { spreadPct: 0.05 }, su: { rd: { until: Date.now() + 9e5 } } }, ai: { ks: 1 } });
  const a = res(); assert.equal(mk().v196Pre(a, 100), ''); assert.equal(a.ai.tt, 'rd'); assert.equal(a.plan.sm6, 1);
  const b = res(); assert.equal(mk({ fastTrack: 'off' }).v196Pre(b, 100), 'rdrop'); assert.equal(b.ai.tt, undefined);
  const c = res(); assert.equal(mk().driftWait(c, 100.05, Date.now()), null);
});
test('👤 텔레그램 매수 알림에 산 직원 이름', async () => {
  const M = await import('../../app/js/notify.js'), t = (via, o = {}) => M.buyText({ name: '솔라나', market: 'KRW-SOL', cost: 6000, entry: 100, initStop: 99, target: 102, mode: 'live', via, ...o });
  assert.match(t('meet'), /👤 승우 \(회의\)/); assert.match(t(undefined), /👤 승우/); assert.match(t('tk:st'), /👤 유진 \(기술: [^)]+\)/); assert.match(t('desk'), /👤 유진/); assert.match(t('sqzh'), /👤 유진/); assert.match(t('hunt'), /👤 하준 \(급등 사냥\)/); assert.match(t('wait'), /👤 승우/); assert.doesNotMatch(t('recon'), /👤/);
  console.log(['meet', 'tk:st', 'hunt', 'remeet', 'reentry', 'upbit'].map(v => t(v)).join('\n'));
});
