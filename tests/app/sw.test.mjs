// 🛟 GitHub Pages 오류·배포 중에도 앱이 켜지게: 서비스 워커(sw.js)는 정상 응답만 저장·사용, 오류·4초 무응답이면 받아 둔 것.
// index.html 시작 감시는 10초 안에 main.js 가 안 켜지면 보유 코인 수와 '다시 받기'를 보여 줌.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, body, clone() { return { ...this }; } });

// sw.js 를 가짜 서비스 워커 환경에서 돌림
function sw(net) {
  const L = {}, store = new Map(), timers = [];
  let added = null;
  const cache = { put: async (q, r) => { store.set(q.url, r); }, addAll: async qs => { added = qs; } };
  const ctx = {
    self: { addEventListener: (t, f) => { L[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches: { open: async () => cache, match: async q => store.get(q.url), keys: async () => [], delete: async () => true },
    fetch: (q, o) => net(q, o), location: { origin: 'https://x.io' }, URL,
    Request: class { constructor(url, o) { this.url = url; this.cache = o?.cache; } },
    setTimeout: (f, ms) => timers.push({ f, ms }), clearTimeout: id => { if (timers[id - 1]) timers[id - 1].f = null; },
  };
  vm.runInNewContext(read('sw.js'), ctx);
  const get = path => { const e = { request: { url: 'https://x.io' + path, method: 'GET' }, p: null, respondWith(p) { this.p = p; } }; L.fetch(e); return e; };
  return { L, store, timers, get, added: () => added, flush: () => new Promise(r => setImmediate(r)) };
}

test('🛟 sw: 503·404 면 받아 둔 앱을 쓰고, 오류 페이지로 저장본을 덮지 않음', async () => {
  let status = 200;
  const s = sw(async () => res(status, status === 200 ? 'good' : '<h1>503</h1>'));
  assert.equal((await s.get('/js/engine.js').p).body, 'good');
  await s.flush();
  assert.equal(s.store.get('https://x.io/js/engine.js').body, 'good', '정상 응답은 저장');
  for (status of [503, 404]) {
    const r = await s.get('/js/engine.js').p;
    assert.equal(r.body, 'good', `${status} → 저장본`);
    await s.flush();
    assert.equal(s.store.get('https://x.io/js/engine.js').body, 'good', `${status} 는 저장 안 함`);
  }
});

test('🛟 sw: 4초 안에 답이 없으면 저장본 · 저장본이 없으면 서버 답 그대로 · 인터넷 끊김도 저장본', async () => {
  let late; const s2 = sw(() => new Promise(r => { late = r; }));
  s2.store.set('https://x.io/js/main.js', res(200, 'v1'));
  const e = s2.get('/js/main.js');
  const t = s2.timers.find(x => x.ms === 4000);
  assert.ok(t, '4초 타이머');
  t.f();
  assert.equal((await e.p).body, 'v1', '느리면 저장본');
  late(res(200, 'v2')); await s2.flush(); await s2.flush();
  assert.equal(s2.store.get('https://x.io/js/main.js').body, 'v2', '늦게 온 새 버전은 다음을 위해 저장');
  // 저장본 없음 + 503 → 서버 답(503)을 그대로 (빈 응답 대신)
  const s3 = sw(async () => res(503, 'down'));
  assert.equal((await s3.get('/js/new.js').p).status, 503);
  // 인터넷 끊김 → 저장본
  const s4 = sw(async () => { throw new TypeError('offline'); });
  s4.store.set('https://x.io/index.html', res(200, 'home'));
  assert.equal((await s4.get('/index.html').p).body, 'home');
});

test('🛟 sw: 빗썸·영상·다른 주소·POST 는 그대로 통과, 설치는 폰 HTTP 캐시를 건너뛰고 새로 받음', async () => {
  const s = sw(async () => res(200, 'x'));
  for (const path of ['/bithumb/v1/accounts', '/keepawake.mp4']) assert.equal(s.get(path).p, null, path);
  const other = { request: { url: 'https://api.bithumb.com/v1/ticker', method: 'GET' }, p: null, respondWith(p) { this.p = p; } };
  s.L.fetch(other); assert.equal(other.p, null);
  const post = { request: { url: 'https://x.io/js/main.js', method: 'POST' }, p: null, respondWith(p) { this.p = p; } };
  s.L.fetch(post); assert.equal(post.p, null);
  let wait; s.L.install({ waitUntil: p => { wait = p; } }); await wait;
  assert.ok(s.added().length > 50 && s.added().every(q => q.cache === 'reload'), "모든 파일을 cache: 'reload' 로");
  assert.ok(s.added().some(q => q.url === 'js/main.js'));
  assert.match(read('sw.js'), /^const V = 'pt-v\d+(?:\.\d+)?';$/m, '버전 줄은 그대로');
});

// index.html 의 시작 감시 스크립트를 가짜 화면에서 돌림
function watchdog(state, up = false) {
  const src = read('index.html').match(/<script>\n([\s\S]*?)<\/script>/)[1];
  const fns = [], shown = [], log = [];
  const btn = { disabled: false, textContent: '' };
  const el = { style: {}, setAttribute() {}, querySelector: () => btn, innerHTML: '' };
  const ctx = {
    window: { __ptUp: up }, JSON,
    localStorage: { getItem: k => (k === 'pt.state' && state ? JSON.stringify(state) : null) },
    document: { createElement: () => el, body: { appendChild: x => shown.push(x) } },
    setTimeout: (f, ms) => fns.push({ f, ms }),
    caches: { keys: async () => ['pt-v157'], delete: async k => log.push('del ' + k) },
    navigator: { serviceWorker: { getRegistrations: async () => [{ unregister: async () => log.push('unreg') }] } },
    location: { reload: () => log.push('reload') },
  };
  vm.runInNewContext(src, ctx);
  return { fns, shown, el, btn, log, ctx };
}
const P = (mode) => ({ market: 'KRW-BTC', mode });

test('🛟 시작 감시: 10초 안에 안 켜지면 빨간 안내에 보유 코인 수 · 빗썸 앱 확인 · 다시 받기', async () => {
  const w = watchdog({ positions: [P('live'), P('live')], orderIntents: [{ id: 1 }] });
  assert.equal(w.fns.length, 1); assert.equal(w.fns[0].ms, 10000);
  w.fns[0].f();
  assert.equal(w.shown.length, 1);
  assert.match(w.el.innerHTML, /보유 코인 2개를 감시하지 못하고 있어요/);
  assert.match(w.el.innerHTML, /빗썸 앱에서 확인하세요/);
  assert.match(w.el.innerHTML, /결과를 모르는 주문 1건/);
  assert.match(w.el.innerHTML, /다시 받기/);
  await w.btn.onclick({ target: w.btn });
  assert.deepEqual(w.log, ['del pt-v157', 'unreg', 'reload'], '캐시 지우고 서비스 워커 해제 뒤 새로고침');
  assert.equal(w.btn.disabled, true);
});

test('🛟 시작 감시: 켜졌으면 아무것도 안 띄움 · 가상 보유는 (가상) · 기록이 깨져도 안내는 뜸', () => {
  const ok = watchdog({ positions: [P('live')] }, true); ok.fns[0].f();
  assert.equal(ok.shown.length, 0);
  const dry = watchdog({ positions: [P('dry')] }); dry.fns[0].f();
  assert.match(dry.el.innerHTML, /보유 코인 1개를 감시하지 못하고 있어요 \(가상\)/);
  assert.doesNotMatch(dry.el.innerHTML, /빗썸 앱/);
  const none = watchdog(null); none.fns[0].f();
  assert.match(none.el.innerHTML, /보유 코인은 없어요/);
  const broken = watchdog(null); broken.ctx.localStorage.getItem = () => '{깨짐'; broken.fns[0].f();
  assert.equal(broken.shown.length, 1);
});

test('🛟 main.js: 보유 감시를 시작한 뒤 __ptUp 표시 · 감시 스크립트는 main.js 보다 먼저', () => {
  const m = read('js/main.js');
  const i = m.indexOf('window.__ptUp = true'), j = m.indexOf('보유 코인이 있어 감시를 바로 시작합니다');
  assert.ok(i > 0 && j > 0 && i > j);
  assert.match(m.slice(i, i + 120), /getElementById\('pt-boot'\)\?\.remove\(\)/);
  const h = read('index.html');
  assert.ok(h.indexOf('window.__ptUp') < h.indexOf('<script type="module" src="js/main.js">'));
});
