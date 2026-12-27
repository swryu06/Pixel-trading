// 🩺 v228.133 고장 나면 바로 알리기 (시세 연결 · AI 키 → 점검 · 🔔 · 빨간 띠 · 서버 → 폰) · 🧹 도현·성안 → 다인 · 🧯 시세 답이 목록이 아니어도 안 터짐
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const L = await import('../../app/js/links.js');
const W = await import('../../app/js/hwatch.js');
const H = await import('../../app/js/health.js');
const O = await import('../../app/js/owner.js');
const N = await import('../../app/js/names.js');
const B = await import('../../app/js/bithumb.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-24T03:00:00Z');
const MIN = 60e3;
const eng = (o = {}) => ({ timer: 1, ph: () => ({ phase: 'scalp', kst: { date: '2026-12-24' } }), down: null, st: { day: {}, positions: [] }, cfg: { mode: 'dry', claudeKey: 'sk-test-key-A' }, ...o });

// ── ① 시세 연결 ────────────────────────────────────────────────────────────
test('🩺 시세 연결: 쉬는 시간·근무 전엔 안 봄 · 🚧 빗썸 이상 ⛔ · 연속 3번 실패 ⛔ (2번은 괜찮음) · 3분 넘게 안 들어옴 ⛔ (켠 직후 3분은 안 봄)', () => {
  const bad = { ok: T0 - 10 * MIN, fail: T0, since: T0 - 4 * MIN, n: 5, status: 503, err: 'HTTP 503' };
  assert.equal(W.feedItem({ bx: bad, working: false, now: T0 }).lv, 'ok', '쉬는 시간');
  const d = W.feedItem({ bx: bad, down: { since: T0 - 7 * MIN, why: '시세 응답 실패 3번: Failed to fetch' }, working: true, since: T0 - 60 * MIN, now: T0 });
  assert.equal(d.lv, 'bad'); assert.match(d.why, /^빗썸 연결 끊김 · 자동 재시도 중 7분/); assert.match(d.why, /인터넷·서버 연결 끊김/); assert.doesNotMatch(d.why, /Failed to fetch/);
  const f = W.feedItem({ bx: bad, working: true, since: T0 - 60 * MIN, now: T0 }); assert.equal(f.lv, 'bad'); assert.match(f.why, /자동 재시도 중 4분 .*503/);
  assert.equal(W.feedItem({ bx: { ...bad, ok: T0 - MIN, n: 2 }, working: true, since: T0 - 60 * MIN, now: T0 }).lv, 'ok', '2번은 잠깐');
  const st = { ok: T0 - 4 * MIN, fail: 0, n: 0 };
  assert.equal(W.feedItem({ bx: st, working: true, since: T0 - 60 * MIN, now: T0 }).lv, 'bad');
  assert.match(W.feedItem({ bx: st, working: true, since: T0 - 60 * MIN, now: T0 }).why, /4분째 안 들어옴/);
  assert.equal(W.feedItem({ bx: st, working: true, since: T0 - 2 * MIN, now: T0 }).lv, 'ok', '켠 직후');
  assert.equal(W.feedItem({ bx: { ok: T0 - 2 * MIN, n: 0 }, working: true, since: T0 - 60 * MIN, now: T0 }).lv, 'ok', '2분은 괜찮음');
  assert.equal(W.feedItem({ bx: { ok: T0 - 20e3 }, working: true, since: T0 - 60 * MIN, now: T0 }).lv, 'ok');
  assert.equal(W.feedItem({ bx: null, working: true, since: T0 - 60 * MIN, now: T0 }).lv, 'ok', '아직 안 받음');
});
test('🩺 영어 오류 → 한국말', () => {
  assert.equal(W.koErr('HTTP 503'), '빗썸 점검·과부하 (503)');
  assert.equal(W.koErr('HTTP 502'), '서버 오류 (502)');
  assert.equal(W.koErr('TypeError: Failed to fetch'), '인터넷·서버 연결 끊김');
  assert.equal(W.koErr('The operation timed out'), '응답 없음');
  assert.equal(W.koErr('', 429), '요청 한도 (잠깐 쉼)');
  assert.equal(W.koErr('', 401), '키 거절 (401)');
  assert.equal(W.koErr('weird english thing'), '연결 오류');
  assert.equal(W.koErr('비트코인 체결이 7분째 없음, 점검 중일 수 있음'), '빗썸 점검 중일 수 있음');
  assert.equal(W.koErr('빗썸이 8초 넘게 응답하지 않아 끊었습니다'), '응답 없음');
  assert.equal(W.koErr(''), '');
});

// ── ② AI 키 ────────────────────────────────────────────────────────────────
test('🩺 AI 키: 키 없음 ✓ · 충전금 ⛔ · 401/403 한 번은 ✓ · 연속 2번 ⛔ (⚙ Claude 키 확인) · 키를 바꾸면 잊음 · 성공하면 풀림 · 다른 오류 5번은 근무 중 ⚠', () => {
  W._resetHw();
  assert.equal(W.aiItem({ key: '' }).lv, 'ok');
  const c = W.aiItem({ key: 'k1', credit: { at: 1 } }); assert.equal(c.lv, 'bad'); assert.match(c.why, /충전금/);
  const one = { ok: 0, fail: T0, n: 1, status: 401 };
  assert.equal(W.aiItem({ key: 'k1', ai: one }).lv, 'ok');
  const two = { ...one, n: 2 };
  const b = W.aiItem({ key: 'sk-AAAA1', ai: two }); assert.equal(b.lv, 'bad'); assert.match(b.fix, /⚙ Claude 키 확인/); assert.match(b.why, /401/);
  assert.equal(W.aiItem({ key: 'sk-AAAA1', ai: { ...two, status: 403 } }).lv, 'bad', '403 도');
  assert.equal(W.aiItem({ key: 'sk-BBBB22', ai: two }).lv, 'ok', '키를 바꿈 → 다음 AI 때 확인');
  assert.equal(W.aiItem({ key: 'sk-AAAA1', ai: { ok: T0 + 1, fail: T0, n: 0 } }).lv, 'ok', '성공하면 풀림');
  const net = { ok: T0 - 60 * MIN, fail: T0, n: 5, status: 529, err: 'HTTP 529' };
  assert.equal(W.aiItem({ key: 'k', ai: net, working: true }).lv, 'warn');
  assert.equal(W.aiItem({ key: 'k', ai: net, working: false }).lv, 'ok', '쉬는 시간엔 ⚠ 안 함');
  assert.equal(W.aiItem({ key: 'k', ai: { ...net, n: 4 }, working: true }).lv, 'ok');
});

// ── 엔진에 붙여 보기 (🔌 연결 기록에서) ─────────────────────────────────────
test('🩺 hwItems: 실제 연결 기록(linkSeen)으로 · 근무 중만 · 쉬는 시간(off) · 근무 전(timer 없음)은 시세 안 봄', () => {
  L._resetLinks(); W._resetHw();
  const now = Date.now();
  for (let i = 0; i < 3; i++) L.linkSeen('bithumb', false, { now: now - 5 * MIN + i, status: 503, err: 'HTTP 503' });
  L.linkSeen('claude', false, { status: 401, err: 'HTTP 401' }); L.linkSeen('claude', false, { status: 401, err: 'HTTP 401' });
  const xs = W.hwItems(eng(), now);
  assert.deepEqual(xs.map(x => [x.key, x.lv]), [['feed', 'bad'], ['aikey', 'bad']]);
  assert.equal(W.hwItems(eng({ ph: () => ({ phase: 'off' }) }), now)[0].lv, 'ok', '쉬는 시간');
  assert.equal(W.hwItems(eng({ timer: null }), now)[0].lv, 'ok', '근무 전');
  assert.equal(W.hwItems(eng({ timer: null }), now)[1].lv, 'bad', '키 거절은 쉬는 시간에도 그대로 (진짜 고장)');
  // 📱 폰이 잠들었다 깬 순간: 마지막 정상이 오래전이어도 3분은 '안 들어옴' 을 안 띄움 (실패 3번·🚧 는 그대로)
  L._resetLinks(); W._resetHw(); L.linkOk('bithumb', now);
  assert.equal(W.hwItems(eng(), now)[0].lv, 'ok');
  assert.equal(W.hwItems(eng(), now + 10 * MIN)[0].lv, 'ok', '깬 직후');
  for (let t = now + 10 * MIN; t <= now + 14 * MIN; t += 30e3) W.hwItems(eng(), t);
  assert.equal(W.hwItems(eng(), now + 14 * MIN)[0].lv, 'bad', '깬 뒤에도 4분 넘게 안 들어오면 ⛔');
  L.linkOk('bithumb', now); L.linkOk('claude', now);
  assert.deepEqual(W.hwItems(eng(), now).map(x => x.lv), ['ok', 'ok'], '고쳐지면 저절로 풀림');
  L._resetLinks();
});

// ── 🔔 할 일 · 점검 · 빨간 띠 ────────────────────────────────────────────────
test('🔔 할 일: ⛔ 시세 연결·Claude 키만 (충전금은 원래 💳 줄) · ownerNeeds 맨 앞 · 없으면 0개', () => {
  const feed = { key: 'feed', ko: '시세 연결', lv: 'bad', why: '빗썸 연결 끊김 · 자동 재시도 중 7분 (응답 없음)', fix: 'x' };
  const key = { key: 'aikey', ko: 'AI 키', lv: 'bad', why: 'Claude 키가 거절됨 (키 거절 (401)) · AI 회의 멈춤', fix: '⚙ Claude 키 확인' };
  const credit = { key: 'aikey', ko: 'AI 키', lv: 'bad', why: '💳 Claude 충전금 부족 · AI 회의 쉼', fix: '' };
  const n = W.hwNeeds([feed, key]);
  assert.deepEqual(n.map(x => x.t), ['🚧 빗썸 연결 끊김 · 자동 재시도 중 7분', '⚙ Claude 키 확인']);
  assert.ok(n.every(x => x.go === 'health'));
  assert.equal(W.hwNeeds([credit]).length, 0);
  assert.equal(W.hwNeeds([{ ...feed, lv: 'warn' }]).length, 0, '⚠ 은 할 일 아님');
  const on = O.ownerNeeds({ st: {}, hw: n }); assert.equal(on.length, 2); assert.equal(on[0].k, 'hw:feed');
  assert.equal(O.ownerNeeds({ st: {} }).length, 0);
  assert.equal(O.ownerNeeds({ st: { credit: { at: 1 } }, hw: W.hwNeeds([credit]) }).length, 1, '충전금 줄은 하나만');
  const src = read('app/js/main.js');
  assert.doesNotMatch(src, /<span>대표님 할 일 없음 · 최근/, "'할 일 없음' 을 박아 두지 않음");
  assert.match(src, /AI 오류\|빗썸 \(\?:오류\|응답\|연결\)/, '🔔 알림 목록에 AI 오류·빗썸 연결도');
});
test('🩺 점검: runHealth 에 시세 연결·AI 키 줄 · 6시간 사이에도 healthHtml 이 지금 상태로 (이상 n개) · 고쳐지면 다시 모두 괜찮음', async () => {
  mem.clear(); H._resetHealth(); L._resetLinks(); W._resetHw();
  const e = eng({ down: { since: Date.now() - 6 * MIN, why: '시세 응답 실패 3번: HTTP 503' } });
  const res = await H.runHealth(e, { exchange: false, trades: [], usage: { pct: 10 }, loadFn: (k, f) => f });
  const f = res.items.find(x => x.key === 'feed'); assert.equal(f.lv, 'bad'); assert.equal(res.bad, 1);
  assert.ok(res.items.find(x => x.key === 'aikey'));
  const said = []; await H.announce(res, { say: (a, t) => said.push(t), notify: null });
  assert.ok(said.some(t => /⛔ 시세 연결: 빗썸 연결 끊김/.test(t))); assert.ok(said.some(t => /이상 \d+개 \(⛔ 1\) · .*시세 연결/.test(t)));
  assert.ok(!said.some(t => /모두 괜찮아요/.test(t)));
  // 예전 점검(0개) + 지금 고장 → 이상 1
  const old = { at: Date.now(), items: [{ key: 'stop', ko: '손절선', lv: 'ok' }], n: 0, bad: 0 };
  H.setHealthLive(() => W.hwItems(e));
  assert.match(H.healthHtml(old), /이상 1 \(⛔ 1\)/); assert.match(H.healthHtml(old), /빗썸 연결 끊김 · 자동 재시도 중 6분/);
  H.setHealthLive(() => W.hwItems(eng()));
  assert.match(H.healthHtml(old), /이상 0/);
  H.setHealthLive(null);
});
test('🟥 빨간 띠: ⛔ 면 보임 · ✕ 30분 숨김 · 30분 뒤 다시 · 고쳐지면 사라지고 다음 고장은 바로 · 다른 고장이 새로 생기면 바로', () => {
  W._resetHw();
  const feed = [{ key: 'feed', ko: '시세 연결', lv: 'bad', why: '빗썸 연결 끊김 · 자동 재시도 중 3분', fix: '자동 재시도 중' }];
  assert.equal(W.bannerShow([], T0), false); assert.equal(W.bannerHtml([]), '');
  assert.equal(W.bannerShow(feed, T0), true); assert.match(W.bannerHtml(feed), /⛔ 빗썸 연결 끊김/); assert.match(W.bannerHtml(feed), /data-hw-x/);
  W.bannerHide(feed, T0);
  assert.equal(W.bannerShow(feed, T0 + 29 * MIN), false);
  assert.equal(W.bannerShow(feed, T0 + 31 * MIN), true, '30분 뒤 다시');
  W.bannerHide(feed, T0);
  const both = [...feed, { key: 'aikey', ko: 'AI 키', lv: 'bad', why: 'Claude 키가 거절됨', fix: '⚙ Claude 키 확인' }];
  assert.equal(W.bannerShow(both, T0 + MIN), true, '새 고장은 바로');
  W.bannerHide(feed, T0);
  assert.equal(W.bannerShow([{ ...feed[0], lv: 'ok' }], T0 + MIN), false, '고쳐짐');
  assert.equal(W.bannerShow(feed, T0 + 2 * MIN), true, '다시 고장 나면 숨김 없이 바로');
  assert.equal(W.bannerShow([{ ...feed[0], lv: 'warn' }], T0), false, '⚠ 는 띠 없음');
  assert.doesNotMatch(W.bannerHtml([{ ...feed[0], why: '<b>x' }]), /<b>x/, '글은 이스케이프');
});
test('🟥 setupHw: 머리 아래 띠 하나 · 5초마다 · ✕ 누르면 숨김 · 고쳐지면 hide · 서버 보기면 서버 값 · Claude 키 거절은 지훈이 한 번만 말함', () => {
  W._resetHw(); L._resetLinks();
  let ins = null, clickFn = null; const iv = [];
  const mkEl = () => { const cls = new Set(); return { innerHTML: '', id: '', className: '', setAttribute() {}, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) }, addEventListener: (ev, f) => { clickFn = f; } }; };
  const doc = { createElement: () => (ins = mkEl()), querySelector: s => (s === 'header' ? { after: el => { ins = el; } } : null) };
  const e = eng({ st: { hwView: [{ k: 'feed', lv: 'bad', w: '빗썸 연결 끊김 · 자동 재시도 중 9분', f: '자동 재시도 중' }] } });
  let view = true; const said = [];
  const api = W.setupHw({ engine: e, doc, timers: { setInterval: (f, ms) => iv.push(ms) }, view: () => view, say: (a, t) => said.push([a, t]) });
  assert.deepEqual(iv, [5000]);
  assert.match(ins.innerHTML, /9분/); assert.equal(ins.classList.contains('hide'), false);
  clickFn({ target: { closest: s => (s === '[data-hw-x]' ? {} : null) } });
  assert.equal(ins.classList.contains('hide'), true, '✕ 숨김');
  e.st.hwView = []; api.tick(); assert.equal(ins.classList.contains('hide'), true);
  assert.equal(said.length, 0, '서버 보기 폰은 말 안 함');
  view = false;
  L.linkSeen('claude', false, { status: 401 }); L.linkSeen('claude', false, { status: 401 });
  api.tick(); api.tick();
  assert.equal(said.filter(([, t]) => /AI 키 이상/.test(t)).length, 1); assert.equal(said[0][0], 'WATCH');
  assert.match(ins.innerHTML, /Claude 키가 거절됨/);
  L.linkOk('claude'); api.tick(); assert.equal(ins.classList.contains('hide'), true, '고쳐지면 사라짐');
  L._resetLinks();
});

// ── ☁️ 서버 → 폰 ────────────────────────────────────────────────────────────
test('☁️ 서버 → 폰: hwOut(이상한 것만 · 정상이면 []) → hwIn → 폰 hwItems 가 서버와 같음 · 이상한 값은 버림 · 연결 배선', () => {
  L._resetLinks(); W._resetHw();
  const now = Date.now();
  const srv = eng({ down: { since: now - 4 * MIN, why: 'HTTP 503' } });
  const out = W.hwOut(srv, now);
  assert.equal(out.length, 1); assert.equal(out[0].k, 'feed'); assert.ok(JSON.stringify(out).length < 400);
  const phone = { st: { hwView: W.hwIn(JSON.parse(JSON.stringify(out))) } };
  const a = W.hwItems(srv, now), b = W.hwItems(phone, now, { view: true });
  assert.deepEqual(b.map(x => [x.key, x.lv, x.why, x.fix]), a.map(x => [x.key, x.lv, x.lv === 'ok' ? '서버 기준 정상' : x.why, x.lv === 'ok' ? '' : x.fix]));
  assert.deepEqual(W.hwOut(eng(), now), [], '정상이면 빈 목록 (폰의 옛 경보가 풀림)');
  assert.deepEqual(W.hwIn(null), []); assert.deepEqual(W.hwIn([{ k: 'evil', lv: 'bad' }, { k: 'feed', lv: 'ok' }, 5]), []);
  assert.equal(W.hwIn([{ k: 'feed', lv: 'bad', w: 'x'.repeat(500) }])[0].w.length, W.HW.wMax);
  assert.deepEqual(W.hwItems({ st: {} }, now, { view: true }).map(x => x.lv), ['ok', 'ok'], '예전 서버면 정상');
  assert.match(read('app/js/srvhost.js'), /hw: \(\(\) => \{ try \{ return hwOut\(engine, now\)/);
  assert.match(read('app/js/viewer.js'), /st\.hwView = hwIn\(M\.hw\)/);
  assert.match(read('app/js/main.js'), /setupHw\(\{ engine, view: \(\) => S\.srvView\(\)/);
  assert.match(read('app/sw.js'), /'js\/hwatch\.js'/);
  const hw = read('app/js/hwatch.js');
  assert.doesNotMatch(hw, /fetch\(|https?:\/\//, '요청 0');
});

// ── 🧹 도현·성안 → 다인 ─────────────────────────────────────────────────────
test('🧹 이름: ZEN·BLITZ 는 화면에 다인 (키 그대로) · AI 글·옛 기록의 도현·성안도 다인 · 다른 낱말(완성안)은 그대로 · AI 지시문 명단은 예전 그대로', () => {
  assert.equal(N.nameOf('ZEN'), '다인'); assert.equal(N.nameOf('BLITZ'), '다인'); assert.equal(N.dispName('ZEN'), '다인');
  assert.equal(N.koNames('ZEN·BLITZ 의견'), '다인·다인 의견');
  assert.equal(N.koNames('도현 판정이 관망 · 성안 계획 · 완성안 · 구성안'), '다인 판정이 관망 · 다인 계획 · 완성안 · 구성안');
  assert.match(N.foldHtml('도현 '.repeat(40), s => s), /^<details/); assert.doesNotMatch(N.foldHtml('도현 '.repeat(40), s => s), /도현/);
  assert.match(N.rosterKo(), /도현\(ZEN, 판정\), 성안\(BLITZ, 매매\)/, 'AI 지시문은 글자 하나까지 예전 그대로');
  assert.equal(N.aiNameOf('ZEN'), '도현'); assert.equal(N.aiNameOf('BULL'), '강혁');
});
test('🧹 화면 글에 도현·성안이 안 남음 (주석·옛 기록 읽는 정규식·AI 지시문 제외 · 고정 파일 engine.js 는 koNames 가 바꿈)', () => {
  const PIN = new Set(['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js']);
  const AI_ONLY = new Set(['agents.js', 'review.js', 'dainplan.js', 'names.js', 'codecrew.js', 'acecode.js']); // AI 지시문 · 계획 줄 (화면은 koNames 거침)
  const left = [];
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) {
    if (!f.endsWith('.js') || PIN.has(f) || AI_ONLY.has(f)) continue;
    read('app/js/' + f).split('\n').forEach((line, i) => {
      const t = line.trim(); if (t.startsWith('//') || t.startsWith('*')) return;
      const m = line.match(/(?:^|\s)\/\/ /); const code = m ? line.slice(0, m.index) : line;
      if (!/도현|성안/.test(code)) return;
      if (/\/[^/\n]*(도현|성안)[^/\n]*\/[gimsuy]*\.(test|exec)|replace\(\/\^?도현/.test(code)) return; // 옛 기록 읽기
      left.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(left, []);
  assert.doesNotMatch(read('app/index.html'), /도현|성안/);
  const office = read('app/js/office3d.js'); assert.match(office, /GONE3 = new Set\(\['ZEN', 'BLITZ'\]\)/, '3D 사무실엔 안 그림');
});

// ── 🧯 시세 답이 목록이 아니어도 ───────────────────────────────────────────
test('🧯 row0 · rows · listOr: 목록 아니면 null/[]/오류 · Bithumb.ticker·orderbook 이 객체 답이면 오류로 (터지지 않고 실패로 셈)', async () => {
  assert.equal(B.row0([{ a: 1 }]).a, 1); assert.equal(B.row0([]), null); assert.equal(B.row0(null), null); assert.equal(B.row0({ trade_price: 1 }), null); assert.equal(B.row0('x'), null);
  assert.deepEqual(B.rows({}), []); assert.deepEqual(B.rows([1]), [1]);
  assert.throws(() => B.listOr({ status: '5600' }, '시세'), e => e instanceof B.BithumbError && /목록 아님/.test(e.message));
  const mk = body => new B.Bithumb({}, async () => new Response(body, { status: 200 }));
  await assert.rejects(mk('{"status":"5600","message":"maintenance"}').ticker('KRW-BTC'), e => e.kind === 'shape');
  await assert.rejects(mk('null').ticker('KRW-BTC'), e => e.kind === 'shape');
  await assert.rejects(mk('{"x":1}').orderbook(['KRW-BTC']), e => e.kind === 'shape');
  assert.deepEqual(await mk('[{"market":"KRW-BTC","trade_price":1}]').ticker('KRW-BTC'), [{ market: 'KRW-BTC', trade_price: 1 }]);
  // 'const [t] = await …ticker' 를 고정 파일 밖에서는 안 씀
  const bad = [];
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) {
    if (!f.endsWith('.js') || ['engine.js', 'broker.js'].includes(f)) continue;
    const s = read('app/js/' + f);
    if (/const \[\w+\] = await [\w.?]*\.(ticker|orderbook)\(/.test(s)) bad.push(f);
  }
  assert.deepEqual(bad, []);
  assert.match(read('app/js/floor.js'), /const t = row0\(await engine\.api\.ticker\(want\)\.catch\(\(\) => null\)\)/);
});
test('🧯 floor 시세: 답이 객체여도 (intermediate value) is not iterable 안 남', async () => {
  const api = { ticker: async () => ({ error: 'x' }) };
  const t = B.row0(await api.ticker('KRW-BTC').catch(() => null)); assert.equal(t, null);
  const api2 = { ticker: async () => { throw new Error('down'); } };
  assert.equal(B.row0(await api2.ticker('KRW-BTC').catch(() => null)), null);
});
