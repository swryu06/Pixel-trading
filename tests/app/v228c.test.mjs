// ☁️ v228b 폰 쪽 검사 고침 (회귀 시험): 끄기 지문 · 🆘 장부만 · 오토 조건 · 보기만 탈출 · stale · 🆘 오작동 · 빨간 줄 · 번호 빠짐 · 되돌림 · 밀린 것 순서 · 저장 확인 · 고아 보유 · 데이터
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map(); let throwKey = null;
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (k === throwKey) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, String(v)); }, removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const MG = await import('../../app/js/migrate.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const L = await import('../../app/js/srvlink.js');
const SOS = await import('../../app/js/sos.js');
const SC = await import('../../app/js/synccore.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', claudeKey: 'sk-ant-cccccccccccc', relayKey: CFG.relayKey };

function rig(F, { ls = memLS(), fetchImpl = F.fetch, stage = null, confirm = () => true, engine: e0 = null } = {}) {
  const toasts = [], left = [], busy = [];
  const ui = { say: () => {}, busy: (w, on) => busy.push([w, on]), stage: () => {}, fx: () => {}, alert: () => {} };
  const engine = e0 || { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, reloads: 0,
    stop() { this.timer = null; }, start() { this.timer = 1; }, api: null,
    reload() { this.reloads++; let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui, doc: null, ls, dev: 'd1-x', fetchImpl, setI: () => 0, LP: null, toast: t => toasts.push(t), tgMute: () => {}, pushLog: () => {}, confirm, onLeave: o => left.push(o), openStageImpl: stage ? async () => stage : null });
  return { v, engine, ls, toasts, left, busy };
}
const done = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); };

test('#1 끄기 확정엔 manifestH 를 안 보냄 (서버는 학습 기록이 계속 바뀜 → 늘 changed) · 식은 서버 manifestHash 와 같음', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  F.setItem('state', JSON.stringify({ positions: [] })); F.setItem('run', '{"run":true,"auto":false,"kill":false}'); F.setItem('settings', JSON.stringify({ mode: 'live' })); F.setItem('preds', '[1]');
  const ls = memLS(); SM.saveOn({ on: true, sid: 's1' }, ls);
  const stage = MG.memStage();
  const r = await SM.switchOff({ link: L.makeLink({ cfg: () => CFG, fetchImpl: F.fetch, ls }), S: { importRaw: () => true, rawOf: () => null, settings: () => ({}) }, ls, dev: 'd', stage, fence: async () => 'off', leaveView: async () => ({ ok: true, run: null }), wait: () => tick(0) });
  assert.equal(r.ok, true, r.msg);
  const off = F.calls.find(c => c.p === '/srv/mode/off');
  assert.ok(off); assert.equal('manifestH' in off.body, false, 'manifestH 안 보냄'); assert.ok(off.body.stateH);
  // 식: 서버 server/mode.mjs manifestHash (k:h 줄 · 이름 순 · run 뺌)
  const m = { state: { h: 'a' }, run: { h: 'b' }, preds: 'c' };
  assert.equal(SM.manifestH(m), SC.fnv2('preds:c\nstate:a'));
});

test('#2 서버 앱 extsell: 다시 팔지 않음 (broker.sell 안 부름) · 주문 uuid 로 실제 체결 · via sos · 같은 uuid 한 번만 · 일부만 팔린 것', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.cfg = { ...e.cfg, mode: 'live', feePct: 0.04 };
  let sells = 0; const orig = e.broker.sell;
  e.broker.sell = async () => { sells++; throw new Error('진짜 매도'); };
  const pos = { id: 'p1', market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100000, openedAt: Date.now() - 60e3, stop: 980, initStop: 980, target: 1050, mode: 'live' };
  e.st.positions = [pos]; e.prices['KRW-XRP'] = 990;
  e.api = { order: async uuid => (uuid === 'u1' ? { uuid, state: 'done', executed_volume: '100', paid_fee: '40', trades: [{ price: '1010', volume: '100', funds: '101000' }] } : null), accounts: async () => [] };
  const r = await H.extsellBook(e, pos, { uuid: 'u1' });
  assert.equal(r.ok, true, r.msg); assert.equal(sells, 0, '진짜 매도 없음'); assert.equal(e.st.positions.length, 0, '장부에서 닫힘');
  assert.equal(e.broker.sell === orig || typeof e.broker.sell === 'function', true);
  const r2 = await H.extsellBook(e, { ...pos }, { uuid: 'u1' }); assert.equal(r2.dup, true, '같은 uuid 는 한 번만');
  // uuid 없이: 빗썸에 50 남음 (100 중 50 판 것) → 50 만 장부에서 빼고 나머지는 서버가 계속 (바로 다시 팔지 않음)
  const pos2 = { ...pos, id: 'p2', qty: 100, cost: 100000 };
  e.st.positions = [pos2]; e.api.accounts = async () => [{ currency: 'XRP', balance: '50', locked: '0' }];
  e.broker.sell = async () => { sells++; throw new Error('진짜 매도'); };
  const r3 = await H.extsellBook(e, pos2, {});
  assert.equal(r3.ok, true); assert.equal(sells, 0); assert.equal(e.st.positions.length, 1); assert.ok(Math.abs(e.st.positions[0].qty - 50) < 1e-9); assert.equal(e.st.positions[0].sellAgain, undefined);
  // 아직 다 있으면 아무것도 안 함
  const r4 = await H.extsellBook(e, e.st.positions[0], {}); assert.match(r4.msg, /아직 있어요/); assert.equal(e.st.positions.length, 1);
  // 주문 조회 체결 계산
  assert.deepEqual(H.fillOf({ executed_volume: '2', paid_fee: '1', trades: [{ price: '10', volume: '2', funds: '20' }] }), { qty: 2, avg: 10, fee: 1, proceeds: 19 });
  // cmd 길도 같은 함수
  assert.match(read('app/js/srvhost.js'), /case 'extsell': \{[\s\S]{0,400}extsellBook\(engine, p,/);
  assert.doesNotMatch(read('app/js/srvhost.js'), /await engine\.close\(p, 'manual'/);
});

test('#3 오토: 잠깐 멈춤(drain·exitOnly) 뒤 되살릴 때 코인·횟수·산 횟수·끝 시각·끝에 팔기 그대로 · 끝났으면 안 켬 · 폰 끄기 뒤도', async () => {
  mem.set('pt.srvHost', '1');
  try {
    const calls = [];
    const mk = auto => ({ cfg: { mode: 'live', minConfidence: 70 }, st: { positions: [], kill: false, auto }, timer: 1, prices: {},
      tick: async () => {}, start() { this.timer = 1; }, stop() { this.timer = null; }, reload() {}, save() {},
      toggleKill() { this.st.kill = !this.st.kill; }, stopAuto() { this.st.auto.on = false; },
      startAuto(o) { calls.push(o); this.st.auto = { on: true, ...o, bought: 0, startedAt: 5 }; } });
    const until1 = Date.now() + 3600e3;
    const engine = mk({ on: true, coins: ['XRP'], maxBuys: 2, bought: 1, untilMs: until1, minConf: 72, sellAtEnd: true, startedAt: 1 });
    const h = H.makeSrvHost({ engine, S, ls: globalThis.localStorage, emit: () => {}, ui: {}, setI: () => 0 });
    h.api.mode(true);
    await h.api.cmd('exitOnly'); assert.equal(engine.st.auto.on, false);
    await h.api.cmd('undrain');
    assert.deepEqual(calls.at(-1), { coins: ['XRP'], maxBuys: 2, untilMs: until1, minConf: 72, sellAtEnd: true });
    assert.equal(engine.st.auto.bought, 1, '산 횟수 그대로'); assert.equal(engine.st.auto.startedAt, 1);
    // 다시 연 페이지: st.auto 가 on:false(멈춤 때 저장) + 지난 근무 auto → 조건 그대로
    const e2 = mk({ on: false, coins: ['ETH'], maxBuys: 3, bought: 0, untilMs: null, minConf: 70, sellAtEnd: false });
    const h2 = H.makeSrvHost({ engine: e2, S, ls: globalThis.localStorage, emit: () => {}, ui: {}, setI: () => 0 });
    h2.api.mode(true); h2.api.start({ run: true, auto: true, kill: false });
    assert.deepEqual(calls.at(-1).coins, ['ETH']); assert.equal(calls.at(-1).maxBuys, 3);
    // 끝 시각이 지났거나 횟수를 다 채움 → 안 켬
    const n = calls.length;
    assert.equal(H.autoResume(mk({ on: false, coins: [], maxBuys: null, bought: 0, untilMs: Date.now() - 1 })), false);
    assert.equal(H.autoResume(mk({ on: false, coins: [], maxBuys: 2, bought: 2, untilMs: null })), false);
    assert.equal(calls.length, n);
    // 폰 끄기 뒤(onLeave)도 같은 함수
    assert.match(read('app/js/main.js'), /if \(applied && run\?\.auto && !engine\.st\.kill && !engine\.st\.auto\?\.on\) \{ try \{ autoResume\(engine\); \}/);
    assert.doesNotMatch(read('app/js/main.js'), /startAuto\(\{ coins: \[\], maxBuys: null, untilMs: null/);
  } finally { mem.delete('pt.srvHost'); }
});

test('#4 보기만인데 서버 모드가 이미 꺼짐 (hi·snap mode.on=false · 펜스 off) → 보기만 그만 · stale (자동으로 매매 안 함)', async () => {
  const F = makeFakeSrv(); F.fence = 'off'; F.mode = { mode: 'off', sid: 'h2', phase: 'idle', forced: true };
  const { v, ls, engine } = rig(F);
  try {
    SM.saveOn({ on: true, sid: 's1', handed: true }, ls);
    v.enter('s1');
    assert.ok(await until(() => !v.on), '보기만 그만');
    assert.ok(v.V.stale); assert.equal(SM.loadOn(ls).stale, true); assert.equal(SM.loadOn(ls).handed, true); assert.equal(engine.timer, null);
  } finally { done(v); }
  // 펜스 켜짐이면 서버 mode 말만으로는 안 나감
  const F2 = makeFakeSrv(); F2.fence = 'on'; F2.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  const r2 = rig(F2);
  try {
    r2.v.enter('s1'); await until(() => r2.engine.st.positions !== undefined && r2.v.V.M.run?.on === true);
    F2.push('mode', { on: false, sid: 's1', phase: 'idle' }); await tick(60);
    assert.equal(r2.v.on, true);
  } finally { done(r2.v); }
});

test('#4 끄기 답을 잃고 앱이 꺼짐 → 켤 때 펜스 모름 → 보기만 → 펜스 off 확인되면 받은 기록 넣고 이 폰이 매매', async () => {
  const F = makeFakeSrv(); F.fence = 'off'; F.mode = { mode: 'off', sid: 'h2', phase: 'idle' };
  const st = JSON.stringify({ positions: [{ id: 'x', market: 'KRW-XRP', qty: 3, entry: 100 }], kill: false });
  const h = SC.fnv2(st);
  const stage = MG.memStage();
  await stage.putMany({ meta: { sid: 'h2', at: Date.now(), have: { state: h } }, 'k:state': st, commit: { sid: 'h2', manifest: { state: { h, size: st.length } } } });
  const { v, ls, left } = rig(F, { stage });
  try {
    SM.saveOn({ on: true, sid: 's1', handing: 'h2' }, ls);
    v.enter('s1');
    assert.ok(await until(() => left.length === 1), '받은 기록 넣음');
    assert.equal(left[0].applied, true); assert.equal(v.on, false); assert.deepEqual(SM.loadOn(ls), { on: false });
    assert.equal(S.rawOf('state'), st);
  } finally { done(v); mem.delete('pt.state'); }
});

test('#5 stale: 화면용 서버 보유(srv:…)를 버리고 이 폰 기록을 다시 읽음 · 근무·분석·오토는 대표님 확인 뒤에만', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  F.pos = [{ m: 'KRW-XRP', n: '리플', q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 }];
  let ok = false;
  const { v, engine } = rig(F, { confirm: () => ok });
  try {
    v.enter('s1');
    assert.ok(await until(() => engine.st.positions.length === 1));
    F.fence = 'off'; F.mode = { mode: 'off', sid: 'other', phase: 'idle' };
    F.push('mode', { on: false, sid: 'other', phase: 'idle' });
    assert.ok(await until(() => !v.on));
    assert.equal(S.roWatch(), false);
    assert.ok(engine.reloads >= 1); assert.equal(engine.st.positions.some(p => String(p.id).startsWith('srv:')), false, '서버 보유 사본 버림');
    assert.equal(v.localOk(), false, '확인 안 하면 안 켬'); assert.ok(v.V.stale);
    ok = true; assert.equal(v.localOk(), true); assert.equal(v.V.stale, null);
  } finally { done(v); }
  const main = read('app/js/main.js');
  assert.match(main, /if \(!engine\.timer && viewer && !viewer\.localOk\(\)\) return; \/\/ 🔧 v228b 검사: 서버 모드가 다른 곳에서 꺼짐/);
  assert.equal((main.match(/viewer && !viewer\.localOk\(\)/g) || []).length, 3, '근무 · 지금 분석 · 오토');
});

test('#6 🆘: 잠깐 백그라운드였다 오면 안 켜짐 (보이는 동안 핑이 실패해야) · 숨어 있으면 새로 안 켬', () => {
  const t = 1e9;
  const back = { on: true, conn: false, hidden: false, visAt: t - 2e3, lastByteAt: t - 90e3, connectAt: t - 1e3, silentMs: 2e3, pingOkAt: t - 95e3, pingFailAt: 0, streamOkSince: 0 };
  assert.equal(SOS.sosState(back, { phone: true, relay: true }, t, 'off'), 'off');
  // 옛 방식 숫자(조용 90초 · 핑 오래됨)여도 보이고 나서 핑 실패가 없으면 안 켬
  assert.equal(SOS.sosState({ ...back, silentMs: 90e3 }, { phone: true, relay: true }, t, 'off'), 'off');
  // 보이는 동안 60초 넘게 조용 + 그 뒤 핑 실패 → 켬
  const dead = { ...back, visAt: t - 70e3, silentMs: 70e3, pingFailAt: t - 5e3 };
  assert.equal(SOS.sosState(dead, { phone: true, relay: true }, t, 'off'), 'arm');
  assert.equal(SOS.sosState({ ...dead, hidden: true }, { phone: true, relay: true }, t, 'off'), 'off', '숨어 있으면 새로 안 켬');
  assert.equal(SOS.sosState({ ...dead, pingOkAt: t - 1e3 }, { phone: true, relay: true }, t, 'off'), 'off', '핑이 다시 됨');
  assert.equal(SOS.sosState(dead, { phone: true, relay: false }, t, 'off'), 'relay');
  // 화면은 await 뒤 상태를 다시 읽음
  assert.match(read('app/js/viewer.js'), /st = link\.status\(\); t = now\(\); \/\/ 🔧 v228b 검사/);
});

test('#7 서버 멈춤(SIGSTOP): 빨간 줄이 다시 연결 시도마다 꺼졌다 켜지지 않음 · 60초 뒤 🆘', async () => {
  let T = 1000; const timers = []; let wd = null, n = 0;
  const fetchImpl = (url, init) => {
    if (String(url).includes('/srv/stream')) {
      n++;
      if (n === 1) { const enc = new TextEncoder(); return Promise.resolve(new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode('{"t":"hi","d":{"boot":"b","head":0}}\n')); } }))); }
      return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('abort'))));
    }
    return Promise.reject(new TypeError('ping fail'));
  };
  const link = L.makeLink({ cfg: () => CFG, fetchImpl, now: () => T, ls: memLS(), hidden: () => false, rand: () => 0.5,
    setT: (f, ms) => { const t = { at: T + ms, f }; timers.push(t); return t; }, clrT: t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
    setI: (f, ms) => { if (ms === 1000) wd = f; return 0; } });
  link.start();
  await tick(20);
  const seen = []; let sos = 'off', armAt = 0;
  for (let s = 0; s < 120; s++) {
    T += 1000;
    for (const t of timers.filter(x => x.at <= T)) { timers.splice(timers.indexOf(t), 1); t.f(); }
    await tick(1);
    wd(); await tick(1);
    const st = link.status();
    seen.push(st.silentMs > 15e3 ? 1 : 0);
    sos = SOS.sosState(st, { phone: true, relay: true }, T, sos);
    if (sos === 'arm' && !armAt) armAt = s;
  }
  const str = seen.join('');
  assert.doesNotMatch(str, /10+1/, `깜빡임: ${str}`);
  assert.match(str, /^0+1+$/);
  assert.ok(armAt >= 59 && armAt <= 75, `🆘 at ${armAt}s`);
  link.stop();
});

test('#9 번호가 빠지면(seq · hb) 끊고 since 없이 다시 → snap · 64KB 넘는 줄도', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  const frames = [];
  const link = L.makeLink({ cfg: () => CFG, fetchImpl: F.fetch, ls: memLS(), hidden: () => false, setI: () => 0, onFrame: f => frames.push(f) });
  link.start();
  try {
    assert.ok(await until(() => frames.some(f => f.t === 'snap')));
    F.push('st', { eq: 1 });
    assert.ok(await until(() => link.status().q === F.seq));
    // 서버 고리에만 넣고 폰엔 안 보냄 (빠짐) → 다음 프레임 번호가 건너뜀
    F.seq++; F.ring.push({ q: F.seq, t: 'st', at: Date.now(), d: { eq: 2 } });
    const snaps0 = frames.filter(f => f.t === 'snap').length;
    F.push('st', { eq: 3 });
    assert.ok(await until(() => frames.filter(f => f.t === 'snap').length > snaps0), '다시 연결해 snap');
    const sc = F.calls.filter(c => c.p === '/srv/stream'); assert.ok(sc.length >= 2);
    assert.equal(link.status().gaps, 1);
    // hb 가 더 큰 번호를 알림 → 빠진 것
    F.seq++; F.ring.push({ q: F.seq, t: 'st', at: Date.now(), d: { eq: 4 } });
    const snaps1 = frames.filter(f => f.t === 'snap').length;
    F.hb();
    assert.ok(await until(() => frames.filter(f => f.t === 'snap').length > snaps1), 'hb 로 알아챔');
  } finally { link.stop(); }
  let over = 0; const sp = L.lineSplitter(() => {}, { maxBuf: 100, onOverflow: () => over++ });
  sp.push(new TextEncoder().encode('x'.repeat(200))); assert.equal(over, 1);
});

test('#10 낙관적 버튼이 실패하면 누른 화면만 버림 (그사이 온 서버 상태를 옛 값으로 덮지 않음)', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.run = { on: true, auto: false, kill: false };
  const slow = async (u, i) => { if (String(u).includes('/srv/cmd')) { await tick(80); return new Response(JSON.stringify({ ok: false, msg: 'no' }), { status: 200 }); } return F.fetch(u, i); };
  const { v } = rig(F, { fetchImpl: slow });
  try {
    v.enter('s1'); assert.ok(await until(() => v.V.M.run?.on === true));
    const p = v.press('pause');
    await tick(20); F.push('st', { run: { on: true, auto: true, kill: false } });
    assert.ok(await until(() => v.V.M.run?.auto === true));
    await p;
    assert.equal(v.V.M.run.auto, true); assert.equal(v.V.M.run.kill, false); assert.equal(v.V.pend, null);
  } finally { done(v); }
});

test('#11 짧은 밀린 것을 보여 주는 동안 새 프레임은 뒤에 (옛 st 가 새 st 를 덮지 않음) · snap 은 한가한 직원을 자리로', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  const { v, busy } = rig(F);
  try {
    v.enter('s1'); assert.ok(await until(() => v.V.M.run?.on === true));
    const t0 = Date.now();
    const plan = { mode: 'short', play: [{ q: 1, t: 'ui', at: t0 - 10e3, d: { f: 'say', a: ['ACE', 'a'] } }, { q: 2, t: 'st', at: t0 - 9e3, d: { pos: [{ m: 'KRW-OLD', q: 1, e: 1 }] } }, { q: 3, t: 'ui', at: t0 - 8e3, d: { f: 'say', a: ['ACE', 'b'] } }], live: [] };
    const pb = v.backlog(plan);
    v.frame({ q: 4, t: 'st', at: t0, d: { pos: [] } }); // 보여 주는 중에 온 새 것
    await pb;
    assert.deepEqual(v.V.M.pos, [], '새 st 가 마지막');
    // snap: busy 에 없는 직원은 한가하게
    v.frame({ q: 5, t: 'ui', at: t0, d: { f: 'busy', a: ['BULL', true] } });
    v.frame({ q: 6, t: 'snap', at: t0, d: { office: { meet: null, stage: { n: '', s: -1 }, busy: [] }, mode: { on: true, sid: 's1' } } });
    assert.deepEqual(busy.at(-1), ['BULL', false]);
  } finally { done(v); }
});

test('#12 받은 기록 넣기: 폰 저장소에 못 쓰면(용량) 보유는 실패 (엔진 안 켬) · 학습 기록은 soft · 큰 기록은 큰 저장소가 안 열려도 폰 저장소에', async () => {
  const stage = MG.memStage();
  const st = JSON.stringify({ positions: [{ id: 'x', market: 'KRW-XRP', qty: 1 }] }), pr = JSON.stringify([{ src: 'TEAM', at: 1 }]);
  await stage.putMany({ meta: { sid: 'h', at: Date.now(), have: { state: SC.fnv2(st), preds: SC.fnv2(pr) } }, 'k:state': st, 'k:preds': pr });
  const man = { state: { h: SC.fnv2(st) }, preds: { h: SC.fnv2(pr) } };
  throwKey = 'pt.state';
  try {
    const r = await MG.applyStage({ stage, S, manifest: man, phoneCfg: {} });
    assert.equal(r.ok, false); assert.deepEqual(r.bad, ['state'], '메모리에만 써진 보유는 실패');
  } finally { throwKey = null; }
  throwKey = 'pt.preds';
  try {
    const r = await MG.applyStage({ stage, S, manifest: man, phoneCfg: {} });
    assert.equal(r.ok, true); assert.deepEqual(r.soft, ['preds']); assert.equal(mem.get('pt.state'), st);
  } finally { throwKey = null; mem.delete('pt.state'); }
  // 큰 저장소 'wait'·'ls' 일 때 큰 기록도 폰 저장소에
  assert.notEqual(S.bigMode(), 'idb');
  assert.equal(S.importRaw('scene2', pr), true); assert.equal(mem.get('pt.scene2'), pr);
  mem.delete('pt.scene2'); S.remove('scene2');
  // 실행 중 넣기 실패 → [다시 시도] (켜기 버튼 아님) · 근무는 다시 시도로만
  const v = rig(makeFakeSrv()).v;
  v.V.applyFail = { sid: 'h' };
  assert.equal(v.localOk(), false);
  v.paint();
  assert.match(read('app/js/viewer.js'), /data-vw="retry">다시 시도/);
  v.V.applyFail = null;
});

test('#13 켜기 멈춤 중 손절이 뜨면 기다리지 않고 바로 그만 (주문 중 대기·올리기 중에도)', async () => {
  const F = makeFakeSrv();
  const ls = memLS(); ls.setItem('pt.settings', JSON.stringify({ ...SEC, relayIP: CFG.relayIP, mode: 'live' })); ls.setItem('pt.state', '{"positions":[]}');
  const Sx = { IDB_KEYS: [], rawOf: k => ls.getItem('pt.' + k), importRaw: () => true, settings: () => ({}), storeIssue: {} };
  let idle = true, tried = false, waits = 0;
  const link = L.makeLink({ cfg: () => CFG, fetchImpl: F.fetch, ls });
  const d = { link, S: Sx, ls, dev: 'd', cfg: () => ({ ...SEC, ...CFG }), engine: { st: { orderIntents: [] } }, idle: () => idle, hold: on => { if (on) idle = false; }, sellTried: () => tried, runOf: () => ({ run: true }), fence: async () => 'off', enterView: () => {},
    wait: async () => { waits++; if (waits === 2) tried = true; await tick(0); } };
  const t0 = Date.now();
  const r = await SM.switchOn(d);
  assert.equal(r.ok, false); assert.equal(r.msg, SM.SM_MSG.exitFired);
  assert.ok(Date.now() - t0 < 3000, '20초 기다리지 않음'); assert.ok(waits <= 3);
  assert.equal(F.calls.some(c => c.p === '/srv/mode/on'), false);
  // 올리기 중: 조각 사이에서 멈춤
  let stopN = 0;
  await assert.rejects(MG.upload({ link: { get: async () => ({ j: { ok: true, have: {} } }), post: async () => ({ j: { ok: true } }) }, sid: 's', snap: { items: new Map([['a', { raw: 'x'.repeat(300), h: 'h', size: 300 }]]) }, partBytes: 50, gz: false, stop: () => ++stopN > 2 }), e => e.code === 'stop');
});

test('#14 이 폰 보유를 서버로 넘긴 적 있으면(handed) 옛 기록으로 "서버가 모르는 보유" 를 만들지 않음', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 'NEW', phase: 'idle' };
  mem.set('pt.state', JSON.stringify({ positions: [{ market: 'KRW-DOGE', qty: 100, entry: 200, name: '도지' }] }));
  const { v, ls } = rig(F);
  try {
    SM.saveOn({ on: false, stale: true, handed: true }, ls);
    v.enter('?');
    assert.ok(await until(() => Array.isArray(v.V.orphan)));
    assert.deepEqual(v.V.orphan, []);
    assert.equal(SM.loadOn(ls).handed, true);
  } finally { done(v); mem.delete('pt.state'); }
  assert.match(read('app/js/viewer.js'), /enterView: sid => \{ saveOn\(\{ on: true, sid, handed: true \}, ls\);/);
});

test('#15·#16 데이터·속도·작은 것: fetch 는 엔진보다 먼저 감쌈 · 시세 WS 는 받은 크기 · 긴 요청은 속도에 안 넣음 · hb 가 공백 시각 · bye stop 뒤 바로 안 두드림 · 칩 → 서버 카드 · 설정 못 읽으면 통째로 안 보냄', async () => {
  const main = read('app/js/main.js');
  const wrapAt = main.indexOf('const meter = { du: null'), engAt = main.indexOf('const engine = new Engine(ui)');
  assert.ok(wrapAt > 0 && wrapAt < engAt, 'fetch 감싸기가 엔진보다 먼저');
  assert.match(main, /r\.clone\(\)\.arrayBuffer\(\)/);
  assert.match(read('app/js/viewer.js'), /onBytes: n => du\?\.add\('p', n\)/);
  const { LivePrices } = await import('../../app/js/live.js');
  const got = []; let ws = null;
  class WS { constructor() { ws = this; } send() {} close() {} }
  const lp = new LivePrices({ WS, onPrice: () => {}, onBytes: n => got.push(n) });
  const msg = '{"type":"ticker","code":"KRW-BTC","trade_price":1}';
  lp.set(['KRW-BTC']); ws.onmessage({ data: msg }); ws.onmessage({ data: new TextEncoder().encode(msg).buffer });
  assert.deepEqual(got, [msg.length, msg.length]); lp.set([]);
  // 속도: migr/put 같은 긴 요청은 안 셈
  let T = 0;
  const fx = async u => { if (String(u).includes('/srv/migr/put')) T += 20e3; return new Response('{"ok":true}'); };
  const link = L.makeLink({ cfg: () => CFG, fetchImpl: fx, now: () => T, ls: memLS() });
  await link.post('migr/put', {}); assert.ok(!Number.isFinite(link.status().rtt));
  // hb 가 공백 시각을 당김 · bye stop 뒤엔 4초 넘게 쉼
  const F = makeFakeSrv(); F.fence = 'on';
  const timers = [];
  const l2 = L.makeLink({ cfg: () => CFG, fetchImpl: F.fetch, ls: memLS(), hidden: () => false, setI: () => 0, setT: (f, ms) => { timers.push(ms); return 0; }, clrT: () => {} });
  l2.start();
  try {
    assert.ok(await until(() => l2.status().conn && l2.status().q >= 0 && F.clients.size === 1));
    await tick(10);
    const hbAt = Date.now() + 5e3;
    for (const c of F.clients) c.ctrl.enqueue(new TextEncoder().encode(JSON.stringify({ t: 'hb', at: hbAt, d: { q: F.seq } }) + '\n'));
    assert.ok(await until(() => l2.status().at === hbAt));
    for (const c of F.clients) { c.ctrl.enqueue(new TextEncoder().encode('{"t":"bye","d":"stop"}\n')); }
    assert.ok(await until(() => timers.length > 0));
    assert.ok(timers.at(-1) >= 4000, `bye stop 뒤 ${timers.at(-1)}ms`);
  } finally { l2.stop(); }
  assert.match(main, /ch\.onclick = \(\) => \{ showTab\('settings'\);/);
  assert.match(main, /if \(!srvCfg\) \{ \$\('#t-out'\)\.textContent = '서버 설정을 아직 못 읽었어요/);
});

test('#8 전달 서버를 쓰는 폰은 펜스 확인 전에 엔진(회의·AI)을 켜지 않음 · 뷰어가 없으면 바로 v226.8', () => {
  const main = read('app/js/main.js');
  assert.match(main, /const srvWait = !SRV_HOST && !!engine\.cfg\.relayIP;/);
  assert.match(main, /if \(!srvWait\) bootLocal\(\);/);
  assert.match(main, /if \(!viewer\) \{ if \(srvWait\) bootLocal\(\); return; \}/);
  assert.match(main, /if \(r === 'normal' && srvWait\) bootLocal\(\);/);
});

test('#18 🆘 로 판 것: 스트림이 건강해지면(켤 때·지난번 못 보낸 것도) extsell · 30초마다 다시', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  const ls = memLS(); ls.setItem(SOS.SOS_KEY, JSON.stringify([{ m: 'KRW-XRP', uuid: 'u9', vol: 1, at: 1, sent: false }]));
  let T = Date.now();
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, now: () => T });
  try {
    v.enter('s1');
    assert.ok(await until(() => v.link.status().streamOkSince > 0));
    T += 11e3; await v.watch();
    assert.ok(await until(() => F.sellsSeen.length === 1));
    assert.deepEqual(F.sellsSeen[0], { m: 'KRW-XRP', uuid: 'u9' });
    assert.ok(await until(() => SOS.sosLog(ls).unsent().length === 0));
  } finally { done(v); }
});
