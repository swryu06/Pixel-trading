// v228.257 🙋 회의 매수 늘리기: 찬성 2명 6,000원 · 통과할 후보 먼저 · 스스로 쉼·멈춤
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), E = await import('../../app/js/ksease.js'), B = await import('../../app/js/smallbuy.js'), A = await import('../../app/js/agents.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'on', meetEase: 'on', meetSmall: 'on', mode: 'live' }, P2 = { DIANA: 1, LEVI: 1 };
const sign = (parts = P2, o = {}, io = {}) => K.ksSign({ cfg: ON, hk: { verdict: 'approve', mc: { verdict: 'PASS', why: [] } }, pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {} }, row: { cnK: Object.values(parts).filter(x => x > 0).length, parts }, score: 3, need: 1.25, conf: 50, J: { F: { spread: 0.05 } }, ...o }, { bad: () => [], held: async () => ({ n: 0, names: [] }), ...io });
test('찬성 2명 · 호가 좁음 → 6,000원 승인 · 꺼짐·쉼·6,000원 장치 끔이면 예전 거절', async () => {
  mem.clear(); const r = await sign(); assert.equal(r.a.decision, 'BUY'); assert.equal(r.e2, 1); assert.equal(r.a.size_multiplier, 0.5); assert.equal(r.log.e, 1); assert.equal(r.log.k, undefined); assert.match(r.a.summary, /6,000원/);
  for (const c of [{ meetEase: 'off' }, { meetSmall: 'off' }]) { const x = await sign(P2, { cfg: { ...ON, ...c } }); assert.equal(x.a.decision, 'HOLD'); assert.equal(x.e2, undefined); }
  S.save('ksEaseSt', { since: 1, until: Date.now() + 1e6 }); assert.equal((await sign()).a.decision, 'HOLD'); S.save('ksEaseSt', { since: 1, stop: 1 }); assert.equal((await sign()).a.decision, 'HOLD'); mem.clear();
  const three = await sign({ ...P2, NOVA: 1 }); assert.equal(three.e2, undefined); assert.equal(three.a.size_multiplier, 1);
});
test('다른 이유는 그대로 거절: 호가 0.11%·모름 · 점수 미달 · 찬성 1명 · 헌재 0·재윤+하준 1표 · 리스크 기각 · 추격 · 겹침 · 가진 코인', async () => {
  const no = async (...a) => { const r = await sign(...a); assert.equal(r.a.decision, 'HOLD', r.a.summary); assert.equal(r.e2, undefined); };
  await no(P2, { J: { F: { spread: 0.11 } } }); await no(P2, { J: null }); await no(P2, { score: 1 }); await no({ LEVI: 1 }); await no({ DIANA: 1, NOVA: 1, LEVI: 0 }); await no({ DIANA: 1, NOVA: 1, LEVI: 0 }, { cfg: { ...ON, ksVote: 'off' } });
  await no({ DIANA: 1, TAPE: 1, LEVI: 1 }); await no(P2, { hk: { verdict: 'approve', mc: { verdict: 'REJECT', why: ['매도벽'] } } }); await no(P2, { hk: { verdict: 'reject' } });
  await no(P2, { pick: { market: 'KRW-A', ticker: { price: 1 }, sf: { ret30m: 2 } } }); await no(P2, {}, { held: async () => ({ n: 2, names: ['B', 'C'] }) }); await no(P2, {}, { held: async () => ({ dup: true }) }); await no(P2, { row: { cnK: 2 } });
});
test('순서: 지날 수 있는 후보 먼저 · 같은 쪽은 예전 순서 · 오류면 뒤로 · 개수 그대로', () => {
  const o = { cfg: ON, need: 1.25, spread: 0.05 }, c = (m, total, parts) => ({ market: m, total, parts, cnK: Object.values(parts).filter(x => x > 0).length }), L = [c('a', 5, { LEVI: 1 }), c('b', 4, { ...P2, NOVA: 1 }), c('c', 3, { DIANA: 1, NOVA: 1, TC: 1, LEVI: 0 }), c('d', 2, P2), { market: 'e' }];
  assert.equal(E.keOrder(L, x => K.ksLike(x, o, [])).map(x => x.market).join(''), 'bdace'); assert.equal(K.ksLike(L[3], { ...o, spread: null }, []), false); assert.equal(E.keOrder(L, () => { throw 1; }).length, 5);
  assert.equal(K.ksFirst(ON), true); assert.equal(K.ksFirst({ ...ON, meetEase: 'off' }), false); assert.equal(K.ksFirst({ ...ON, aceSign: 'haiku' }), false);
});
const T = (pcts, mode = 'live', t0 = 2e12) => pcts.map((p, i) => ({ at: new Date(t0 + i * 1e3).toISOString(), mode, pct: p, ai: { ks: 1, ks2: 1 } }));
test('하루 쉼 · 다시 켜짐 · 30건 마이너스면 멈춤 · 껐다 켜면 초기화 · 모의는 안 섞임', () => {
  const sent = [], e = { cfg: { ...ON }, ui: { say() {} } }, tick = now => E.keTick(e, now, { tg: t => sent.push(t) }); mem.clear(); tick(1.9e12);
  S.save('journal', T([-1, -1, -1, -1, -1])); tick(2.1e12); assert.equal(sent.length, 0); S.save('journal', T([-1, -1, -1, -1, -1, -1], 'dry')); tick(2.1e12); assert.equal(sent.length, 0);
  S.save('journal', T([-1, -1, -1, -1, -1, -1])); tick(2.1e12); tick(2.1e12 + 1e3); assert.equal(sent.length, 1); assert.match(sent[0], /하루 쉬어요/); assert.equal(E.keOn(ON, 2.1e12 + 1e3), false); assert.equal(E.keOn(ON, 2.1e12 + 864e5), true);
  tick(2.1e12 + 864e5); assert.equal(sent.length, 1); // 쉬기 전 거래로 또 쉬지 않음
  S.save('journal', T(Array(30).fill(-0.05))); tick(2.1e12 + 9e7); assert.equal(sent.length, 2); assert.match(sent[1], /멈췄어요/); assert.equal(E.keOn(ON, 9e12), false); assert.match(E.keLine(ON, T([1]), 9e12), /멈춤/);
  e.cfg.meetEase = 'off'; tick(3e12); e.cfg.meetEase = 'on'; tick(3e12 + 1); assert.equal(E.keOn(ON, 3e12 + 2), true); tick(3e12 + 3); assert.equal(sent.length, 2);
  assert.equal(E.keStat(T(Array(30).fill(0.1)), 'live').stop, false);
});
test('6,000원 꼬리표: 바로 살 때 · 기다렸다 살 때 모두 · 승우 결재 성적·연패엔 안 섞음', () => {
  assert.equal(B.sbWeak({ ai: { mc6: 1, ks2: 1 } }), true); class X { scalpGo(w, p) { return p; } propose(r) { return r; } } K.ksInstall(X); const x = new X();
  const p = x.scalpGo({ approved: true, ks: 1, ks2: 1, m6: 1 }, {}); assert.equal(p.nc6, 2); const r = x.propose({ via: 'wait', pick: p }); assert.equal(r.ai.ks2, 1); assert.equal(B.sbWeak(r), true);
  const q = x.scalpGo({ approved: true, ks: 1 }, {}); assert.equal(q.nc6, undefined); assert.equal(x.propose({ via: 'wait', pick: q }).ai.ks2, undefined); assert.equal(x.scalpGo({ ks: 1, ks2: 1 }, {}).ks2, 0);
  const out = ai => A.waitBase({ market: 'KRW-A', name: 'A', pick: { ticker: { price: 100 } }, ace: { ks: 1, decision: 'BUY' }, ai }, 99, 100, 'GUARD', 1, true); assert.equal(out({ mc6: 1, ks2: 1 }).ks2, 1); assert.equal(out({ mc6: 1 }).m6, 1); assert.equal(out(undefined).m6, undefined);
  assert.equal(K.ksSum(T([-1, -1, -1, -1, -1]), { since: 0 }).n, 0); assert.equal(K.ksHalf({ ai: { ks: 1, ks2: 1 }, krw: 50000 }, { half: true }), false);
});
test('연결: 설정 · 순서 · 꼬리표', () => {
  assert.equal(S.DEFAULT_SETTINGS.meetEase, 'on'); const ag = read('app/js/agents.js'); assert.match(ag, /if \(od && ksFirst\(ctx\.cfg\)\) cands\.splice/); assert.match(ag, /if \(ksK\?\.e2\) out\.ai = \{ \.\.\.\(out\.ai \|\| \{\}\), mc6: 1, ks2: 1 \}/);
  for (const [f, r] of [['app/index.html', /<select name="meetEase"><option value="on">/], ['app/js/main.js', /c\.meetEase = f\.elements\.meetEase/], ['app/js/settingsui.js', /meetEase: \['crew'/], ['app/js/proofboard.js', /'meetEase'/], ['app/sw.js', /js\/ksease\.js/]]) assert.match(read(f), r, f);
});
