// ☁️ v228.3 끊긴 동안 회의 기록: 밀린 말 프레임 · 서버가 가진 20분은 peek · 더 오래면 /srv/console · 제 시각 자리에 · 두 번 안 넣음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const SLk = await import('../../app/js/srvlink.js');
const VW = await import('../../app/js/viewer.js');
const LIB = await import('../../server/lib.mjs');
const fs = await import('node:fs');
const src = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const enc = new TextEncoder();
const streamResp = lines => ({ ok: true, status: 200, body: new ReadableStream({ start(c) { for (const l of lines) c.enqueue(enc.encode(JSON.stringify(l) + '\n')); } }) });
const say = (q, at, w, t) => ({ q, t: 'ui', at, d: { f: 'say', a: [w, t] } });

test('밀린 프레임이 길면: 직원 말은 기록용 say 로 따로 (말풍선 없음)', () => {
  const now = Date.now();
  const fr = [];
  for (let i = 0; i < 30; i++) fr.push(say(i + 1, now - 600e3 + i * 1e3, 'DESK', '회의 ' + i));
  fr.push({ q: 31, t: 'ui', at: now - 500e3, d: { f: 'meetEnd', a: [] } });
  const p = SLk.planBacklog(fr, { now, connectAt: now, gapMs: 700e3 });
  assert.equal(p.mode, 'long');
  assert.equal(p.say.length, 30);
  assert.equal(p.say[0].d.a[1], '회의 0');
  assert.match(p.summary, /회의 1번/);
});

test('peek: 서버가 아직 갖고 있으면 head 까지 받음 · 다른 dev 이름 · 없으면(replay 거짓) 빈 것', async () => {
  const now = Date.now(), urls = [];
  let mode = 'ok';
  const fetchImpl = async u => {
    urls.push(String(u));
    if (mode === 'ok') return streamResp([{ t: 'hi', d: { replay: true, head: 12 } }, say(11, now - 5e3, 'BULL', '사자'), say(12, now - 4e3, 'BEAR', '말자'), say(13, now - 1e3, 'X', '넘음')]);
    return streamResp([{ t: 'hi', d: { replay: false, head: 12 } }, { q: 12, t: 'snap', d: {} }]);
  };
  const L = SLk.makeLink({ cfg: () => ({ relayIP: '1.2.3.4', relayKey: 'k'.repeat(20) }), dev: 'ph-1', fetchImpl, ls: null, setI: () => 0, hidden: () => false });
  const r = await L.peek('b1', 10, 12);
  assert.equal(r.ok, true);
  assert.deepEqual(r.frames.map(f => f.q), [11, 12]);
  assert.match(urls[0], /\/srv\/stream\?/); assert.match(urls[0], /dev=ph-1-pk/); assert.match(urls[0], /since=10/); assert.match(urls[0], /boot=b1/);
  mode = 'gone';
  assert.deepEqual(await L.peek('b1', 10, 12), { ok: false, frames: [] });
  assert.deepEqual(await L.peek('', 10, 12), { ok: false, frames: [] }, 'boot 없으면 안 부름');
});

test('뷰어: 밀린 말·peek·/console 줄을 제 시각으로 · 같은 줄은 한 번 · 예전 서버(404)면 조용히', async () => {
  const now = Date.now(), logged = [];
  let con = { status: 200, j: { ok: true, list: [{ who: 'DESK', t: now - 200e3, text: '본 것보다 오래됨' }, { who: 'DESK', t: now - 60e3, text: '회의' }, { who: 'SYS', t: now - 30e3, text: '매수' }] } };
  const fetchImpl = async u => {
    if (String(u).includes('/srv/console')) return { ok: true, status: con.status, text: async () => JSON.stringify(con.j) };
    return { ok: false, status: 404, text: async () => '{}' };
  };
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: { say() {} }, doc: null, ls: globalThis.localStorage, dev: 'ph-2', fetchImpl, setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {},
    pushLog: (w, t) => logged.push([w, t, null]), logAt: (w, t, at) => { if (logged.some(x => x[0] === w && x[1] === t && x[2] === at)) return false; logged.push([w, t, at]); return true; }, confirm: () => true });
  v.V.on = true;
  assert.equal(v.logSays([say(5, now - 100e3, 'BULL', '올라요'), { t: 'ui', at: now, d: { f: 'busy', a: ['X', true] } }]), 1);
  assert.deepEqual(logged.at(-1), ['BULL', '올라요', now - 100e3]);
  assert.equal(await v.pullConsole(), 2);
  assert.deepEqual(logged.slice(-2).map(x => x[2]), [now - 60e3, now - 30e3]);
  assert.equal(await v.pullConsole(), 0, '본 뒤 것만 · 다시 받아도 안 늘어남');
  con = { status: 404, j: { ok: false } };
  assert.equal(await v.pullConsole(), 0);
});

test('서버 /console: since 뒤 줄 · 키는 가림 · 직원·시각·글만', async () => {
  const now = Date.now();
  const raw = JSON.stringify([{ who: 'DESK', t: now - 9e3, text: 'old' }, { who: 'SYS', t: now - 2e3, text: '키 SECRETVALUE123 들어감', extra: 1 }, { who: 'BULL', t: now - 1e3, text: '사자' }, 'x']);
  const ctx = { token: 't'.repeat(20), values: ['SECRETVALUE123'], bridge: { read: async k => (k === 'console' ? raw : null) } };
  const r = await LIB.handle({ method: 'GET', path: `/console?since=${now - 5e3}`, headers: { 'x-pt-srv': 't'.repeat(20) } }, ctx);
  assert.equal(r.code, 200); assert.equal(r.json.ok, true);
  assert.deepEqual(r.json.list.map(x => x.who), ['SYS', 'BULL']);
  assert.ok(!JSON.stringify(r.json).includes('SECRETVALUE123'));
  assert.deepEqual(Object.keys(r.json.list[0]).sort(), ['t', 'text', 'who']);
});

test('폰 기록: 시각 붙은 줄은 시간순 자리 · 3분 안 같은 말은 한 번 · 앱을 다시 열면 마지막 본 뒤부터', () => {
  const m = src('app/js/main.js');
  assert.match(m, /function pushLog\(who, text, at = null\)/);
  assert.match(m, /Math\.abs\(\(\+l\.t \|\| 0\) - t\) < 180e3/);
  assert.match(m, /logAt: \(w, t, at\) => pushLog\(String\(w \|\| 'SYS'\), koNames\(String\(t \?\? ''\)\), at\)/);
  const v = src('app/js/viewer.js');
  assert.match(v, /pullConsoleSoon\(3000\); \/\/ ☁️ v228\.3 앱을 다시 연 뒤/);
  assert.match(v, /if \(f\.d\?\.f === 'say' && !meta\.replay\) conSee/);
  assert.match(src('app/sw.js'), /^const V = 'pt-v228\.148';$/m);
});
