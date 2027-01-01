// 🩺 v217 하루 정합성 점검 (보고만 · 거래소 읽기만) · 🗂 안 쓰는 기능 정리 목록 (자동으로 안 끔)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/health.js');
const P = await import('../../app/js/prune.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-24T03:00:00Z'); // 한국 12/24 12:00
const pos = (o = {}) => ({ id: 'a1', market: 'KRW-XRP', name: 'XRP', qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1020, openedAt: T0 - 10 * 60e3, mode: 'live', scalp: true, ...o });

// ── 점검 하나씩 ─────────────────────────────────────────────────────────────
test('🩺 손절선: 정상 ✓ · 없음·NaN ⛔ · 매수가 이상(본전 이동 없음) ⚠ · 본전 이동은 ✓ · 직접 주문 보유는 안 봄', () => {
  assert.equal(H.checkStops([pos()]).lv, 'ok');
  assert.equal(H.checkStops([pos({ stop: undefined })]).lv, 'bad');
  assert.equal(H.checkStops([pos({ stop: NaN })]).lv, 'bad');
  assert.equal(H.checkStops([pos({ stop: 0 })]).lv, 'bad');
  assert.equal(H.checkStops([pos({ stop: 1001 })]).lv, 'warn');
  assert.equal(H.checkStops([pos({ stop: 1001, beDone: true })]).lv, 'ok');
  assert.equal(H.checkStops([pos({ stop: undefined, mode: 'hand' })]).lv, 'ok');
  assert.match(H.checkStops([pos({ stop: null })]).fix, /빗썸/);
});
test('🩺 보유 숫자 NaN·음수 ⛔ · 같은 코인+번호 두 번 ⛔', () => {
  const [a, b] = H.checkShape([pos(), pos({ id: 'b', market: 'KRW-ETH' })]); assert.equal(a.lv, 'ok'); assert.equal(b.lv, 'ok');
  assert.equal(H.checkShape([pos({ qty: NaN })])[0].lv, 'bad');
  assert.equal(H.checkShape([pos({ qty: -1 })])[0].lv, 'bad');
  assert.equal(H.checkShape([pos({ cost: 0 })])[0].lv, 'bad');
  const d = H.checkShape([pos(), pos()]); assert.equal(d[1].key, 'dup'); assert.equal(d[1].lv, 'bad');
  assert.equal(H.checkShape([pos(), pos({ id: 'a2' })])[1].lv, 'ok', '같은 코인 다른 번호는 괜찮음');
});
test('🩺 오래 보유: 최대 보유 + 30분 넘으면 ⚠ (목표가 없음 표시)', () => {
  assert.equal(H.checkOld([pos()], T0).lv, 'ok');
  assert.equal(H.checkOld([pos({ openedAt: T0 - 80 * 60e3 })], T0).lv, 'ok', '60 + 30 안');
  const w = H.checkOld([pos({ openedAt: T0 - 100 * 60e3, target: null })], T0); assert.equal(w.lv, 'warn'); assert.match(w.why, /목표가 없음/);
  assert.equal(H.checkOld([pos({ openedAt: T0 - 200 * 60e3, maxMin: 240 })], T0).lv, 'ok', '4시간 계획');
  assert.equal(H.checkOld([pos({ openedAt: T0 - 3000 * 60e3, mode: 'hand' })], T0).lv, 'ok');
});
test('🩺 하루 숫자: 매수 수 < 실제 산 것 ⚠ · 길별 · 실현 손익 차이 · 오토 매수 수', () => {
  const d = H.kday(T0), cfg = { mode: 'live' };
  const tr = [{ pid: 'x', market: 'KRW-A', mode: 'live', at: new Date(T0 - 5 * 60e3).toISOString(), opened: new Date(T0 - 30 * 60e3).toISOString(), pnl: 100, pct: 1, via: 'fast' }];
  const st = n => ({ day: { date: d, trades: n, realized: 100, fast: 1 }, positions: [pos()] });
  assert.equal(H.checkDay(st(2), tr, cfg, T0).lv, 'ok');
  assert.equal(H.checkDay(st(1), tr, cfg, T0).lv, 'warn');
  assert.match(H.checkDay({ ...st(2), day: { ...st(2).day, fast: 0 } }, tr, cfg, T0).why, /fast/);
  assert.match(H.checkDay({ ...st(2), day: { ...st(2).day, realized: -50000 } }, tr, cfg, T0).why, /실현 손익/);
  assert.equal(H.checkDay({ ...st(2), auto: { bought: 5, maxBuys: 3 } }, tr, cfg, T0).lv, 'warn');
  assert.equal(H.checkDay(st(0), tr, { mode: 'dry' }, T0).lv, 'ok', '다른 모드 거래는 안 셈');
});
test('🩺 거래 일지 pct 빠짐 · 저장 공간 · 결재 카드 30분 · 기록 상한', () => {
  assert.equal(H.checkJournal([{ pct: 1 }, { pct: -0.5 }]).lv, 'ok');
  assert.equal(H.checkJournal([{ pct: 1 }, {}]).lv, 'warn');
  assert.equal(H.checkStorage({ pct: 40 }).lv, 'ok');
  assert.equal(H.checkStorage({ pct: 88 }).lv, 'warn');
  assert.equal(H.checkStorage({ pct: 97 }).lv, 'bad');
  assert.equal(H.checkStorage({ pct: 10, big: { est: { usage: 95, quota: 100 } } }).lv, 'warn');
  assert.equal(H.checkPending({ pending: { name: 'X', createdAt: T0 - 5 * 60e3 } }, T0).lv, 'ok');
  assert.equal(H.checkPending({ pending: { name: 'X', createdAt: T0 - 40 * 60e3 } }, T0).lv, 'warn');
  assert.equal(H.checkPending({}, T0).lv, 'ok');
  const L = over => (k, f) => (k === 'meetings' ? Array(over ? 200 : 20).fill({}) : f);
  assert.equal(H.checkCaps(L(false)).lv, 'ok');
  assert.equal(H.checkCaps(L(true)).lv, 'warn');
});

// ── 거래소 (읽기만) ─────────────────────────────────────────────────────────
function fakeApi({ acc = [], orders = [], fail = false } = {}) {
  const calls = [];
  const no = name => () => { calls.push(name); throw new Error('주문 금지'); };
  return { calls, accounts: async () => { calls.push('accounts'); if (fail) throw new Error('down'); return acc; }, orders: async q => { calls.push('orders:' + q.state); return orders; },
    buyMarketKRW: no('buy'), buyLimit: no('buyLimit'), sellLimit: no('sellLimit'), sellMarket: no('sell'), cancel: no('cancel') };
}
test('🩺 잔고: 가상 모드는 건너뜀 (요청 0) · 키 없음도 건너뜀', async () => {
  H._resetHealth();
  const api = fakeApi();
  const r = await H.checkExchange({ cfg: { mode: 'dry', bithumbKey: 'k' }, st: { positions: [pos({ mode: 'dry' })] }, api, now: T0 });
  assert.ok(r.every(x => x.lv === 'ok' && /건너뜀/.test(x.why))); assert.equal(api.calls.length, 0);
  const r2 = await H.checkExchange({ cfg: { mode: 'live' }, st: { positions: [pos()] }, api, now: T0 });
  assert.ok(r2.every(x => x.lv === 'ok')); assert.equal(api.calls.length, 0);
});
test('🩺 잔고: 모자라면 ⛔ · 먼지 5,000원 아래·파는 중·결과 모르는 주문은 봐줌 · 많은 건 안 셈', () => {
  const acc = q => [{ currency: 'XRP', balance: String(q), locked: '0' }];
  assert.equal(H.balanceItem([pos()], acc(10)).lv, 'ok');
  assert.equal(H.balanceItem([pos()], acc(6)).lv, 'ok', '4개 × 1000원 = 4000원 (먼지)');
  assert.equal(H.balanceItem([pos()], acc(4)).lv, 'bad', '6000원 모자람');
  assert.equal(H.balanceItem([pos()], acc(4), { prices: { 'KRW-XRP': 500 } }).lv, 'ok', '지금 값으로 3000원');
  assert.equal(H.balanceItem([pos()], acc(0), { skip: new Set(['KRW-XRP']) }).lv, 'ok');
  assert.equal(H.balanceItem([pos()], acc(1000)).lv, 'ok', '대표님 코인');
  assert.equal(H.balanceItem([pos({ mode: 'dry' })], acc(0)).lv, 'ok', '가상 보유는 안 봄');
  assert.equal(H.balanceItem([pos()], [{ currency: 'XRP', balance: '3', locked: '7' }]).lv, 'ok', '주문에 묶인 양 포함');
});
test('🩺 실전: 잔고·미체결 읽기만 (주문·취소 0) · 오래된 미체결 ⚠ · 5분 안엔 다시 안 읽음 · 주문 중이면 다음에', async () => {
  H._resetHealth();
  const api = fakeApi({ acc: [{ currency: 'XRP', balance: '2' }], orders: [{ market: 'KRW-ETH', side: 'bid', state: 'wait', created_at: new Date(T0 - 45 * 60e3).toISOString() }, { market: 'KRW-BTC', side: 'ask', state: 'wait', created_at: new Date(T0 - 5 * 60e3).toISOString() }] });
  const cfg = { mode: 'live', bithumbKey: 'k' };
  const r = await H.checkExchange({ cfg, st: { positions: [pos()] }, api, now: T0 });
  assert.equal(r.find(x => x.key === 'bal').lv, 'bad');
  const o = r.find(x => x.key === 'ord'); assert.equal(o.lv, 'warn'); assert.match(o.why, /1건/); assert.match(o.fix, /취소하지 않아요/);
  assert.deepEqual(api.calls, ['accounts', 'orders:wait']);
  await H.checkExchange({ cfg, st: { positions: [pos()] }, api, now: T0 + 60e3 });
  assert.equal(api.calls.length, 2, '5분 안엔 기억한 결과');
  await H.checkExchange({ cfg, st: { positions: [pos()] }, api, now: T0 + 90e3, force: true });
  assert.equal(api.calls.length, 4, '버튼은 1분 뒤 다시');
  H._resetHealth();
  const r3 = await H.checkExchange({ cfg, st: { positions: [pos()] }, api, now: T0, busy: () => true });
  assert.equal(api.calls.length, 4, '주문 중엔 안 읽음'); assert.ok(r3.every(x => x.lv === 'ok'));
  H._resetHealth();
  const bad = fakeApi({ fail: true }), r4 = await H.checkExchange({ cfg, st: { positions: [pos()] }, api: bad, now: T0 });
  assert.equal(r4.find(x => x.key === 'bal').lv, 'ok', '못 읽으면 건너뜀 (이상으로 안 셈)');
  assert.ok(!api.calls.some(c => /buy|sell|cancel/.test(c)) && !bad.calls.some(c => /buy|sell|cancel/.test(c)));
});
test('🩺 코드에 주문·취소 부르는 곳 없음 · 새 주소 없음 · AI 없음', () => {
  const src = read('app/js/health.js') + read('app/js/prune.js');
  assert.doesNotMatch(src, /buyMarketKRW|buyLimit|sellLimit|sellMarket|\.cancel\(|\.buy\(|\.sell\(|\.close\(/);
  assert.doesNotMatch(src, /https?:\/\//);
  assert.doesNotMatch(src, /\.\/(ai|llm|agents)\.js|anthropic|claude-[a-z]/i);
  assert.doesNotMatch(src, /fetch\(/);
});

// ── 한 번 돌리기 · 알리기 ──────────────────────────────────────────────────
test('🩺 runHealth: 가상 모드 · 이상 수 · ⛔ 는 지훈이 그날 한 번 · 하루 요약 한 번 · 알림 훅', async () => {
  mem.clear(); H._resetHealth();
  const api = fakeApi();
  const e = { st: { day: { date: H.kday(T0), trades: 1, realized: 0 }, positions: [pos({ mode: 'dry', stop: NaN })], pending: null }, cfg: { mode: 'dry' }, api, prices: {} };
  const res = await H.runHealth(e, { now: T0, trades: [], usage: { pct: 10 }, loadFn: (k, f) => f });
  assert.equal(api.calls.length, 0);
  assert.equal(res.bad, 1); assert.equal(res.n, 1); assert.equal(H.healthLine(res), '🩺 점검: 이상 1 (⛔ 1)');
  assert.match(H.healthHtml(res), /🩺 점검: 이상 1/); assert.match(H.healthHtml(res), /data-hc-run/);
  const said = [], sent = [];
  let o = await H.announce(res, { say: (a, t) => said.push(`${a}:${t}`), notify: t => sent.push(t), now: T0 });
  assert.equal(o.said, 1); assert.equal(o.sent, 1); assert.ok(o.sum);
  assert.ok(said.every(s => s.startsWith('WATCH:'))); assert.equal(said.length, 2);
  o = await H.announce(res, { say: (a, t) => said.push(t), notify: t => sent.push(t), now: T0 + 6 * 3600e3 });
  assert.equal(o.said, 0); assert.equal(o.sum, false); assert.equal(sent.length, 1, '같은 날 같은 내용은 한 번');
  o = await H.announce(res, { say: (a, t) => said.push(t), notify: null, now: T0 + 86400e3 });
  assert.equal(o.said, 1); assert.ok(o.sum, '다음 날 다시');
  // 알림 훅이 없거나 터져도 괜찮음
  mem.clear(); o = await H.announce(res, { say: () => {}, notify: () => { throw new Error('x'); }, now: T0 }); assert.equal(o.sent, 0);
  mem.clear(); o = await H.announce(res, { say: () => {}, now: T0 }); assert.equal(o.said, 1, 'notify.js 없어도 됨');
  assert.equal(H.healthLine(null), '🩺 점검: 아직 안 함');
});
test('🩺 setupHealth: 켠 뒤 + 6시간마다 타이머 · 돈은 안 고침 (보유 그대로)', async () => {
  const ts = [], iv = [];
  const e = { st: { day: { date: H.kday(Date.now()), trades: 0, realized: 0 }, positions: [pos({ mode: 'dry', stop: NaN })] }, cfg: { mode: 'dry' }, api: fakeApi(), prices: {}, ui: { say() {} } };
  const before = JSON.stringify(e.st);
  const h = H.setupHealth({ engine: e, doc: null, timers: { setTimeout: (f, m) => ts.push(m), setInterval: (f, m) => iv.push(m) } });
  assert.deepEqual(ts, [H.HC.firstMs]); assert.deepEqual(iv, [6 * 3600e3]);
  const r = await h.run(); assert.ok(r); assert.equal(JSON.stringify(e.st), before, '점검은 상태를 안 바꿈');
});

// ── 🗂 정리 목록 ───────────────────────────────────────────────────────────
const row = (o = {}) => ({ key: 'gray', ko: '🌫 회색 구간', kind: 'buy-more', state: 'wait', mode: 'auto', ev: { n: 0, minN: 20 }, at: null, ...o });
test('🗂 정리 후보: 14일↑ · (10% 미만 또는 7일 새 묶음 없음) · 실전·⚙ 끔·방식 줄은 아님', () => {
  const D = 86400e3;
  let reg = P.pruneTrack([row()], {}, T0);
  assert.equal(P.pruneItem(row(), reg.gray, T0 + 13 * D).cand, false, '14일 전');
  assert.equal(P.pruneItem(row(), reg.gray, T0 + 15 * D).cand, true, '묶음 0/20');
  // 묶음이 넉넉하고 최근에 늘었으면 아님
  reg = P.pruneTrack([row({ ev: { n: 15, minN: 20 } })], reg, T0 + 14 * D);
  assert.equal(P.pruneItem(row({ ev: { n: 15, minN: 20 } }), reg.gray, T0 + 15 * D).cand, false);
  // 7일 동안 안 늘면 후보
  const it = P.pruneItem(row({ ev: { n: 15, minN: 20 } }), reg.gray, T0 + 22 * D); assert.equal(it.cand, true); assert.match(it.why, /새 묶음 없음/);
  assert.equal(P.pruneItem(row({ state: 'open' }), reg.gray, T0 + 30 * D).cand, false, '실전');
  assert.equal(P.pruneItem(row({ mode: 'off', state: 'off' }), reg.gray, T0 + 30 * D).cand, false, '이미 끔');
  assert.equal(P.pruneItem(row({ kind: 'info', state: 'base' }), reg.gray, T0 + 30 * D).cand, false, '방식 줄');
  assert.equal(P.pruneItem(row({ ev: { n: 0, minN: 0 } }), reg.gray, T0 + 30 * D).cand, false, '증명 수 없는 줄');
  // 켠 때(at)가 더 이르면 그때부터
  const r2 = P.pruneTrack([row({ key: 'x', at: T0 - 20 * D })], {}, T0); assert.equal(r2.x.t0, T0 - 20 * D);
});
test('🗂 끄기 버튼: 진짜 ⚙ 칸이 있는 것만 · 안전 장치·같이 쓰는 칸은 없음 · 자동으로 안 끔', () => {
  for (const [k, [name, v]] of Object.entries(P.OFF)) {
    assert.ok(Object.prototype.hasOwnProperty.call(S.DEFAULT_SETTINGS, name), `${k} → ${name} 설정 있음`);
    assert.ok(v === 'off' || v === false);
    assert.notEqual(S.DEFAULT_SETTINGS[name], v, `${name} 기본은 켜짐`);
  }
  const D = 86400e3, reg = { t0: T0, n: 0, nAt: T0 };
  const a = P.pruneItem(row(), reg, T0 + 20 * D); assert.deepEqual(a.sw, { k: 'grayZone', v: 'off' });
  assert.equal(P.pruneItem(row({ key: 'brake', kind: 'buy-less' }), reg, T0 + 20 * D).sw, null, '안전 장치');
  assert.equal(P.pruneItem(row({ key: 'kimpBon' }), reg, T0 + 20 * D).sw, null, '김프 칸은 벌점과 같이 씀');
  assert.equal(P.pruneItem(row({ key: 'protRel' }), reg, T0 + 20 * D).sw, null);
  const cfg = { grayZone: 'auto', x: 1 };
  assert.deepEqual(P.pruneOff('gray', cfg, [a]), { grayZone: 'off', x: 1 });
  assert.equal(cfg.grayZone, 'auto', '원본 설정은 안 바꿈');
  assert.equal(P.pruneOff('gray', cfg, [{ ...a, cand: false }]), null, '후보가 아니면 안 끔');
  const html = P.pruneHtml({}, T0 + 20 * D, [a, P.pruneItem(row({ key: 'kimpBon', ko: '🌏' }), reg, T0 + 20 * D)]);
  assert.match(html, /🗂 정리 후보 2개/); assert.match(html, /data-prune-off="gray"/); assert.match(html, /끄는 칸 없음/);
});
test('🗂 setupPrune: 확인 뒤에만 그 칸 하나 끔 · 취소하면 그대로', () => {
  mem.clear();
  const D = 86400e3; S.save(P.PR.key, { gray: { t0: Date.now() - 20 * D, n: 0, nAt: Date.now() - 20 * D } });
  let h = null; const doc = { addEventListener: (_, f) => { h = f; } };
  const saved = [], e = { cfg: { ...S.DEFAULT_SETTINGS }, ui: { say() {} } };
  let yes = false;
  P.setupPrune({ engine: e, settings: () => ({ ...S.DEFAULT_SETTINGS }), saveSettings: c => saved.push(c), doc, ask: () => yes });
  const ev = { target: { closest: () => ({ getAttribute: () => 'gray' }) }, preventDefault() {} };
  h(ev); assert.equal(saved.length, 0, '취소');
  yes = true; h(ev);
  const it = P.pruneRows(e.cfg, Date.now(), { persist: false }).find(x => x.key === 'gray');
  assert.equal(it?.cand, false, '끈 직후엔 정리 후보에서 빠짐 (10분 캐시여도)'); assert.equal(it?.mode, 'off');
  assert.ok(S.load(P.PR.key, {}).gray.off > 0, '정리로 끈 표시');
  assert.equal(saved.length, 1); assert.equal(saved[0].grayZone, 'off'); assert.equal(e.cfg.grayZone, 'off');
  assert.equal(Object.keys(saved[0]).filter(k => saved[0][k] !== S.DEFAULT_SETTINGS[k]).join(), 'grayZone', '그 칸 하나만');
});
test('🗂 실제 장치 목록으로 그림 (오류 없이)', () => {
  mem.clear();
  const xs = P.pruneRows({ ...S.DEFAULT_SETTINGS }, T0);
  assert.ok(xs.length >= 20); assert.ok(xs.every(x => typeof x.cand === 'boolean'));
  assert.ok(S.load(P.PR.key, null), '처음 본 날 기록');
  assert.match(P.pruneHtml({ ...S.DEFAULT_SETTINGS }, T0), /🗂 정리 후보 0개/, '처음엔 후보 없음');
});
test('🩺🗂 sw 목록 · 화면 연결', () => {
  const sw = read('app/sw.js'), main = read('app/js/main.js');
  assert.match(sw, /'js\/health\.js'/); assert.match(sw, /'js\/prune\.js'/); assert.match(sw, /const V = 'pt-v228.246'/);
  assert.match(main, /setupHealth\(/); assert.match(main, /setupPrune\(/); assert.match(main, /v217Html\(\) \+ leverCard/);
});

// ── v217 검사 고침 ─────────────────────────────────────────────────────────
test('🗂 고침: 📰 뉴스 감시는 OFF 목록에 없음 (악재 거부권·보유 코인 악재 알림 유지)', () => {
  assert.ok(!Object.values(P.OFF).some(([k]) => k === 'newsWatch')); assert.equal(P.OFF.news, undefined);
});
test('🗂 고침: 정리로 끈 장치는 K(Holm) 에 그대로 셈', async () => {
  mem.clear();
  const L = await import('../../app/js/levers.js');
  const rows = [{ key: 'gray', fam: true, mode: 'off', state: 'off', m: 1 }, { key: 'scene', fam: true, mode: 'auto', state: 'wait', m: 1 }];
  assert.equal(L.famCount(rows).K, 1, '그냥 ⚙ 끔은 예전처럼 뺌');
  P.pruneMark('gray');
  assert.equal(L.famCount(rows).K, 2, '정리로 끈 건 남김');
});
test('🩺 고침: 잔고 읽는 사이 체결되면 가짜 ⛔ 대신 다음에', async () => {
  H._resetHealth();
  const st = { positions: [] }, cfg = { mode: 'live', bithumbKey: 'k' };
  const api = fakeApi({ acc: [] }); const acc0 = api.accounts;
  api.accounts = async () => { const a = await acc0(); st.positions.push(pos()); return a; }; // GET 도중 체결 (FLIGHT 이미 비어 있음)
  const r = await H.checkExchange({ cfg, st, api, now: T0 });
  const b = r.find(x => x.key === 'bal'); assert.equal(b.lv, 'ok'); assert.match(b.why, /다음에/);
  H._resetHealth(); let n = 0;
  const api2 = fakeApi({ acc: [] }); const a2 = api2.accounts; api2.accounts = async () => { const a = await a2(); n++; return a; };
  const r2 = await H.checkExchange({ cfg, st: { positions: [] }, api: api2, seq: () => n, now: T0 });
  assert.match(r2.find(x => x.key === 'bal').why, /다음에/, '주문 번호가 바뀌어도 다음에');
  H._resetHealth();
  const r3 = await H.checkExchange({ cfg, st: { positions: [pos()] }, api: fakeApi({ acc: [] }), seq: () => 7, now: T0 });
  assert.equal(r3.find(x => x.key === 'bal').lv, 'bad', '그대로면 ⛔');
});
test('🩺 고침: 120분 보유(xh) · 절반 판 뒤·목표가 잠금 · 깨진 날짜 · 전날 절반 익절', () => {
  assert.equal(H.checkOld([pos({ openedAt: T0 - 110 * 60e3, xh: { at: T0 - 50 * 60e3 } })], T0).lv, 'ok', 'xh 120분');
  assert.equal(H.checkOld([pos({ openedAt: T0 - 160 * 60e3, xh: { at: T0 } })], T0).lv, 'warn', '120 + 30 넘음');
  assert.equal(H.checkStops([pos({ stop: 1001, halfDone: true })]).lv, 'ok');
  assert.equal(H.checkStops([pos({ stop: 1001, locked: true })]).lv, 'ok');
  const d = H.kday(T0), cfg = { mode: 'live' };
  const bad = [{ mode: 'live', opened: 'garbage', at: 'nope', pnl: 1, pct: 1 }];
  const r = H.checkDay({ day: { date: d, trades: 0, realized: 0 }, positions: [] }, bad, cfg, T0); assert.doesNotMatch(r.why, /실패/);
  const tr = [{ pid: 'y', mode: 'live', opened: new Date(T0 - 86400e3).toISOString(), at: new Date(T0 - 60e3).toISOString(), pnl: 60000, pct: 3 }];
  assert.doesNotMatch(H.checkDay({ day: { date: d, trades: 0, realized: 20000 }, positions: [] }, tr, cfg, T0).why, /실현 손익/, '날짜 넘긴 보유는 비교 안 함');
  const tr2 = [{ ...tr[0], opened: new Date(T0 - 60 * 60e3).toISOString() }];
  assert.match(H.checkDay({ day: { date: d, trades: 1, realized: 20000 }, positions: [] }, tr2, cfg, T0).why, /실현 손익/, '같은 날이면 비교');
});
test('🩺 고침: 잔고 ⛔ 는 금액이 바뀌어도 그날 한 번 · 알림은 ptNotify 만', async () => {
  const a = H.balanceItem([pos()], [], { prices: { 'KRW-XRP': 1000 } }), b = H.balanceItem([pos()], [], { prices: { 'KRW-XRP': 1300 } });
  assert.notEqual(a.why, b.why); assert.equal(H.dupKey(a), H.dupKey(b));
  mem.clear(); const sent = [];
  const res = s => ({ items: [s], n: 1, bad: 1 });
  await H.announce(res(a), { notify: t => sent.push(t), now: T0 });
  await H.announce(res(b), { notify: t => sent.push(t), now: T0 + 6 * 3600e3 });
  assert.equal(sent.length, 1);
  mem.clear(); const got = []; globalThis.ptNotify = t => got.push(t);
  try { await H.announce(res(a), { now: T0 }); } finally { delete globalThis.ptNotify; }
  assert.equal(got.length, 1);
  assert.doesNotMatch(read('app/js/health.js'), /import\('\.\/notify\.js'\)/);
});
test('🩺 고침: 점검 도는 중에 누른 🩺 버튼도 다시 그림', async () => {
  let rr = 0, h = null;
  const e = { st: { day: { date: H.kday(Date.now()), trades: 0, realized: 0 }, positions: [] }, cfg: { mode: 'dry' }, ui: { say() {} } };
  const doc = { addEventListener: (_, f) => { h = f; } };
  const x = H.setupHealth({ engine: e, doc, timers: {}, rerender: () => { rr++; } });
  const p1 = x.run(); // 도는 중
  const btn = { disabled: false, textContent: '' };
  h({ target: { closest: () => btn }, preventDefault() {} });
  await new Promise(r => setTimeout(r, 0));
  await p1; assert.ok(rr >= 2, `rerender ${rr}`);
});
