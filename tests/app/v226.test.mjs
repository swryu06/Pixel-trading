// ☁️ v226 서버 보기 모드 · 서버 쪽 고리: 상태에 키 없음 · secrets() 는 키 칸만 · 서버면 근무 상태 되살림 ·
//  보기 모드면 이 폰 근무 막음 · 서버가 실전 매매 중이면 막음 · 설정 보내기는 키·서버 주소 뺌 · 안 보이면 묻기 멈춤
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mem = new Map();
const mkLS = () => { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };

const H = await import('../../app/js/srvhost.js');
const V = await import('../../app/js/srvview.js');
const B = await import('../../app/js/backup.js');
const N = await import('../../app/js/notify.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const SEC = { bithumbKey: 'BK_live_access_9f8e7d6c5b', bithumbSecret: 'BS_secret_value_1234567890', claudeKey: 'sk-ant-api03-zzzzzzzzzzzzzzzz', relayKey: 'abcdef0123456789abcdef01', tgToken: '123456789:AAHfakeFakeFakeFakeFakeFake_x-yz', tgChat: '987654321' };
function fakeS(init = {}) { let c = { mode: 'live', relayIP: '3.38.120.15', capitalKRW: 1e6, minConfidence: 65, ...SEC, ...init }; return { settings: () => JSON.parse(JSON.stringify(c)), saveSettings: x => { c = JSON.parse(JSON.stringify(x)); }, get c() { return c; } }; }
function fakeEngine(S) {
  const e = {
    cfg: S.settings(), timer: null, prices: { 'KRW-XRP': 1100 }, reloaded: 0, ticks: 0,
    st: { positions: [{ id: 1, market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, stop: 980, target: 1050, via: 'desk', openedAt: new Date(Date.now() - 600e3).toISOString(), cost: 10000 }], day: { realized: 2000, startEquity: 1e6 }, auto: null, kill: false },
    start() { this.timer = 1; }, stop() { this.timer = null; }, reload() { this.reloaded++; this.cfg = S.settings(); },
    toggleKill() { this.st.kill = !this.st.kill; }, startAuto(o) { if (this.st.kill) throw new Error('멈춤'); this.st.auto = { on: true, ...o }; }, stopAuto() { if (this.st.auto) this.st.auto.on = false; },
    async tick() { this.ticks++; }, equity() { return 1e6 + 3000; }, dayUnreal() { return 1000; }, busy: false,
  };
  return e;
}

test('☁️ 상태(status)에 키·비밀번호·토큰이 절대 없음 (기록 글에 섞여 있어도) · 모양은 약속대로', () => {
  const S = fakeS(), e = fakeEngine(S);
  const logs = [{ who: 'SYS', text: `키 ${SEC.bithumbKey} 와 ${SEC.relayKey} 토큰 ${SEC.tgToken}`, t: 1 }, ...Array.from({ length: 40 }, (_, i) => ({ who: 'ACE', text: 'hi ' + i, t: i }))];
  const now = Date.now();
  const trades = [{ mode: 'live', pnl: 500, at: new Date(now).toISOString() }, { mode: 'live', pnl: -200, at: new Date(now).toISOString() }, { mode: 'dry', pnl: 9, at: new Date(now).toISOString() }];
  const { api } = H.makeSrvHost({ engine: e, S, ls: mkLS(), logs: () => logs, trades: () => trades, desk: () => ({ light: '🟢', text: '일하는 중' }), ver: () => 'v226' });
  const j = api.status(), s = JSON.stringify(j);
  for (const [k, v] of Object.entries(SEC)) { assert.equal(s.includes(v), false, '값 없음 ' + k); assert.equal(k in j, false, '칸 없음 ' + k); }
  assert.equal(/relayIP|3\.38\.120\.15/.test(s), false, '서버 주소도 없음');
  for (const k of ['ok', 'ver', 'beatAt', 'running', 'auto', 'paused', 'mode', 'equity', 'dayPnl', 'dayPct', 'positions', 'today', 'desk', 'logs']) assert.ok(k in j, k);
  assert.equal(j.ok, true); assert.equal(j.mode, 'live'); assert.equal(j.logs.length, 30);
  assert.deepEqual(Object.keys(j.positions[0]).sort(), ['entry', 'holdMin', 'm', 'name', 'pct', 'px', 'qty', 'stop', 'target', 'via'].sort());
  assert.equal(j.positions[0].pct, 10); assert.equal(j.positions[0].holdMin, 10);
  assert.deepEqual(j.today, { n: 2, wins: 1, sum: 300 }, '지금 모드 · 오늘만');
  assert.equal(j.dayPnl, 3000); assert.equal(j.dayPct, 0.3);
  assert.equal(H.srvStatus({ ...e, cfg: { ...e.cfg, mode: 'dry' } }).mode, 'paper');
});

test('☁️ secrets() 는 키 칸(SECRET_KEYS)만 받음 · 값은 돌려주지 않음 · 엔진 설정 다시 읽음', () => {
  const S = fakeS({ bithumbKey: '', bithumbSecret: '' }), e = fakeEngine(S);
  e.start();
  const { api } = H.makeSrvHost({ engine: e, S, ls: mkLS() });
  const r = api.secrets({ bithumbKey: ' NEWKEY123456 ', bithumbSecret: 'NEWSEC123456', mode: 'dry', relayIP: '1.1.1.1', capitalKRW: 5, srvMode: 'view', evil: 1 });
  assert.equal(r.ok, true); assert.equal(r.n, 2); assert.equal(JSON.stringify(r).includes('NEWKEY'), false);
  assert.equal(S.c.bithumbKey, 'NEWKEY123456'); assert.equal(S.c.bithumbSecret, 'NEWSEC123456');
  assert.equal(S.c.mode, 'live'); assert.equal(S.c.relayIP, '3.38.120.15'); assert.equal(S.c.capitalKRW, 1e6); assert.equal('srvMode' in S.c, false); assert.equal('evil' in S.c, false);
  assert.equal(e.reloaded, 1); assert.ok(e.timer, '근무 중이었으면 다시 켬');
  assert.equal(api.secrets({ mode: 'dry' }).ok, false); assert.equal(api.secrets(null).ok, false);
  assert.deepEqual([...B.SECRET_KEYS].sort(), ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgChat', 'tgToken', 'fenceTok'].sort()); // ☁️ v228 fenceTok
});

test('☁️ 서버(pt.srvHost=1)면 지난 근무·오토·새 매수 멈춤을 되살리고 바뀌면 저장 · ptBeat 는 엔진이 돌 때마다', async () => {
  const ls = mkLS();
  assert.equal(H.isSrvHost(ls), false);
  ls.setItem('pt.srvHost', '1'); assert.equal(H.isSrvHost(ls), true);
  ls.setItem('pt.srvRun', JSON.stringify({ run: true, auto: true, kill: false }));
  const S = fakeS(), e = fakeEngine(S);
  const h = H.makeSrvHost({ engine: e, S, ls });
  assert.equal(h.host, true);
  H.restoreRun(e, ls);
  assert.ok(e.timer, '근무 켜짐'); assert.equal(e.st.auto.on, true, '오토 켜짐'); assert.deepEqual(e.st.auto.coins, [], '전체 후보');
  globalThis.ptBeat = 0; await e.tick(); assert.ok(globalThis.ptBeat > 0, 'ptBeat'); assert.equal(e.ticks, 1);
  { const r = await h.api.cmd('pause'); assert.deepEqual({ ok: r.ok, msg: r.msg }, { ok: true, msg: '됐어요' }); } // ☁️ v228 답에 run 도 있음
  assert.equal(e.st.kill, true); assert.deepEqual(H.loadRun(ls), { run: true, auto: true, kill: true }, '바뀌면 저장');
  await h.api.cmd('auto'); assert.equal(e.st.auto.on, false, '오토 토글');
  await h.api.cmd('resume'); await h.api.cmd('stop');
  assert.deepEqual(H.loadRun(ls), { run: false, auto: false, kill: false });
  // 멈춤 상태 되살림
  const e2 = fakeEngine(fakeS()); ls.setItem('pt.srvRun', JSON.stringify({ run: true, auto: false, kill: true }));
  H.restoreRun(e2, ls); assert.equal(e2.st.kill, true); assert.ok(e2.timer); assert.equal(e2.st.auto, null);
  // 폰(서버 표시 없음)은 저장 안 함
  const ls3 = mkLS(), e3 = fakeEngine(fakeS()); const h3 = H.makeSrvHost({ engine: e3, S: fakeS(), ls: ls3 });
  await h3.api.cmd('start'); assert.equal(ls3.getItem('pt.srvRun'), null);
  assert.equal((await h.api.cmd('nope')).ok, false);
  // idle: 회의·매도·주문 중이면 false
  assert.equal(h.api.idle(), true); e.busy = true; assert.equal(h.api.idle(), false); e.busy = false; e.closing = new Set([1]); assert.equal(h.api.idle(), false);
  // 서버 표시·근무 상태는 백업에 안 들어감 (폰에 옮겨지면 안 됨)
  assert.ok(B.SKIP.has('srvHost') && B.SKIP.has('srvRun'));
  const main = read('app/js/main.js');
  assert.match(main, /if \(!want \|\| SRV_HOST\)/, '서버면 3D 끔');
  assert.match(main, /mode === 'off' \|\| SRV_HOST\) return/, '서버면 소리 끔');
  assert.match(main, /!engine\.cfg\.claudeKey && !SRV_HOST/, '서버면 키 안내 없음');
  assert.match(main, /globalThis\.ptSrv = srvHost\.api/);
});

test('☁️ 보기 모드면 이 폰 근무(가상·실전 모두) 막음 · 근무 켜는 모든 곳에 관문', async () => {
  let called = 0; const f = async () => { called++; return { ok: true, json: async () => ({ ok: true }) }; };
  for (const mode of ['live', 'dry', 'hand']) assert.deepEqual(await V.localStartGate({ cfg: { srvMode: 'view', mode, relayIP: '3.38.120.15' }, fetchImpl: f }), { ok: false, msg: V.VIEW_MSG });
  assert.equal(called, 0, '묻지도 않고 막음');
  assert.equal(V.VIEW_MSG, '☁️ 서버 보기 중이에요 · 서버에서 매매합니다');
  assert.deepEqual(await V.localStartGate({ cfg: { srvMode: 'view', mode: 'live' }, srvHost: true }), { ok: true }, '서버 자신은 안 막음');
  const main = read('app/js/main.js');
  assert.match(main, /\$\('#b-start'\)\.onclick = async[\s\S]{0,500}startGate\(\)/, '근무 시작');
  assert.match(main, /\$\('#b-now'\)\.onclick = async \(\) => \{ (if \(viewer\?\.on\) \{ viewer\.B\.now\(\); return; \} )?(if \(!engine\.timer && viewer && !viewer\.localOk\(\)\) return; )?if \(!engine\.timer\) \{ if \(!\(await startGate\(\)\)\) return;/, '지금 분석'); // ☁️ v228 서버 모드면 서버로
  assert.match(main, /\$\('#ex-go'\)\.onclick = async \(\) => \{\n(\s+if \(viewer\?\.on\)[^\n]*\n)?\s+if \(!engine\.timer && !\(await startGate/, '임시 근무');
  assert.match(main, /if \(!engine\.timer && !\(await startGate\(err\)\)\) return;/, '오토');
  assert.match(main, /if \(!needGate\(\)\) go\(false\); else localStartGate\(\{ cfg: engine\.cfg, srvHost: SRV_HOST \}\)\.then\(g => go\(!g\.ok\), \(\) => go\(true\)\)/, '켤 때 보유 감시는 늘 · 막히면 새 매수만 멈춤');
  assert.match(main, /if \(running && !viewNow\) engine\.start\(\)/, '보기로 바꾸면 이 폰 근무 끔');
  // 텔레그램: 보기 모드면 이 폰은 안 보냄
  N.tgReset(); N.tgDeps({ cfg: () => ({ tgOn: true, tgToken: SEC.tgToken, tgChat: '987654321' }), fetch: async () => ({ ok: true, json: async () => ({ ok: true }) }), later: () => {} });
  N.tgMute(true); assert.equal(N.tgSend('x', 'k1'), false); assert.equal(N.tgQueue().length, 0);
  N.tgMute(false); N.tgReset();
  assert.match(main, /tgMute\(!SRV_HOST && viewOn\(engine\.cfg\)\)/);
});

test('☁️ 두 군데 매매 막기: 서버가 실전 매매 중이면 이 폰 실전 근무 거절 · 404(서버 프로그램 없음)면 켬 · 끊김·403·502·준비 중이면 애매(묻기)', async () => {
  const cfg = { srvMode: 'off', mode: 'live', relayIP: '3.38.120.15', relayKey: SEC.relayKey };
  const seen = [];
  const mk = (resp, delay = 0) => async (url, o) => { seen.push({ url, o }); if (delay) await new Promise(r => setTimeout(r, delay)); if (resp instanceof Error) throw resp; return resp; };
  const live = { ok: true, status: 200, json: async () => ({ ok: true, running: true, mode: 'live' }) };
  assert.deepEqual(await V.localStartGate({ cfg, fetchImpl: mk(live) }), { ok: false, msg: V.GUARD_MSG });
  assert.equal(seen[0].url, 'https://3-38-120-15.sslip.io/srv/status', '앱의 전달 서버 주소 그대로');
  assert.equal(seen[0].o.headers['x-relay-key'], SEC.relayKey); assert.ok(seen[0].o.signal, '2초 제한');
  assert.equal(V.GUARD_MSG, '☁️ 서버가 매매 중이에요 · ⚙ 서버 보기로 바꾸세요');
  assert.deepEqual(await V.localStartGate({ cfg, fetchImpl: mk({ ok: false, status: 404, json: async () => ({}) }) }), { ok: true }, '서버 프로그램 없음');
  for (const bad of [new Error('timeout'), { ok: false, status: 403, json: async () => ({}) }, { ok: false, status: 502, json: async () => ({}) }, { ok: true, status: 200, json: async () => ({ ok: false, err: '앱 준비 중' }) }]) {
    const g = await V.localStartGate({ cfg, fetchImpl: mk(bad) });
    assert.equal(g.ok, false); assert.equal(g.unsure, true); assert.ok(g.msg.startsWith(V.UNSURE_MSG));
  }
  assert.deepEqual(await V.localStartGate({ cfg, fetchImpl: mk({ ok: true, status: 200, json: async () => ({ ok: true, running: true, mode: 'live', paused: true }) }) }), { ok: true }, '서버가 새 매수 멈춤이면 켬');
  assert.deepEqual(await V.localStartGate({ cfg, fetchImpl: mk({ ok: true, status: 200, json: async () => ({ ok: true, running: false, mode: 'live' }) }) }), { ok: true }, '서버 근무 꺼짐');
  assert.deepEqual(await V.localStartGate({ cfg, fetchImpl: mk({ ok: true, status: 200, json: async () => ({ ok: true, running: true, mode: 'paper' }) }) }), { ok: true }, '서버는 가상');
  const n = seen.length;
  assert.deepEqual(await V.localStartGate({ cfg: { ...cfg, mode: 'dry' }, fetchImpl: mk(live) }), { ok: true }, '이 폰이 가상이면 안 물음');
  assert.deepEqual(await V.localStartGate({ cfg: { ...cfg, relayIP: '' }, fetchImpl: mk(live) }), { ok: true }, '서버 주소 없으면 안 물음');
  assert.equal(seen.length, n);
  const keep = setTimeout(() => {}, 3000); // AbortSignal.timeout 타이머는 node 를 붙잡지 않음
  const t0 = Date.now(); const r = await V.localStartGate({ cfg, fetchImpl: (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('abort')))), timeoutMs: 50 });
  assert.equal(r.unsure, true); assert.ok(Date.now() - t0 < 1000, '답 없으면 오래 기다리지 않음'); clearTimeout(keep);
  const main = read('app/js/main.js');
  assert.match(main, /if \(g\.unsure && confirm\(FORCE_ASK\)\)/, '애매하면 대표님께 묻고 켬');
});

test('☁️ 📤 설정 보내기: 키·서버 주소·서버 보기 모드는 빼고 보냄 · 서버도 받을 때 다시 뺌', async () => {
  const cfg = { srvMode: 'view', mode: 'live', relayIP: '3.38.120.15', capitalKRW: 777, maxOpen: 3, schedule: { always: true }, ...SEC };
  const p = V.pushSettings(cfg);
  for (const k of [...B.SECRET_KEYS, 'relayIP', 'srvMode']) assert.equal(k in p, false, k);
  assert.equal(p.capitalKRW, 777); assert.deepEqual(p.schedule, { always: true });
  assert.equal(cfg.bithumbKey, SEC.bithumbKey, '원본은 그대로');
  let body = null, url = '';
  const f = async (u, o) => { url = u; body = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ ok: true, msg: '됐어요' }) }; };
  const r = await V.srvCmd(cfg, 'settings', { settings: cfg }, { fetchImpl: f });
  assert.deepEqual(r, { ok: true, msg: '됐어요' }); assert.equal(url, 'https://3-38-120-15.sslip.io/srv/cmd');
  assert.equal(body.cmd, 'settings'); const s = JSON.stringify(body);
  for (const v of Object.values(SEC)) assert.equal(s.includes(v), false);
  assert.equal(/relayIP|srvMode/.test(s), false);
  // 서버 쪽: 보내 온 키·주소·보기 모드는 무시
  const S = fakeS({ capitalKRW: 1 }), e = fakeEngine(S); e.st.positions = [];
  const { api } = H.makeSrvHost({ engine: e, S, ls: mkLS() });
  const r2 = await api.cmd('settings', { capitalKRW: 555, bithumbKey: 'HACK', relayIP: '9.9.9.9', srvMode: 'view', tgToken: 'x' });
  assert.equal(r2.ok, true); assert.equal(S.c.capitalKRW, 555); assert.equal(S.c.bithumbKey, SEC.bithumbKey); assert.equal(S.c.relayIP, '3.38.120.15'); assert.equal('srvMode' in S.c, false); assert.equal(S.c.tgToken, SEC.tgToken);
  e.st.positions = [{ market: 'KRW-BTC' }];
  assert.equal((await api.cmd('settings', { mode: 'dry' })).ok, false, '보유 중엔 가상↔실전 안 바뀜');
  assert.equal((await api.cmd('settings', { bithumbKey: 'x' })).ok, false, '키만 오면 받을 게 없음');
});

test('☁️ 묻기: 10초마다 · 실패면 5초부터 늘림 · 안 보이면 멈춤 · 다시 보이면 바로', async () => {
  let hidden = false, calls = 0, fail = false;
  const timers = new Map(); let id = 0;
  const setT = (fn, ms) => { timers.set(++id, { fn, ms }); return id; }, clrT = i => timers.delete(i);
  const p = V.srvPoller({ get: async () => { calls++; if (fail) throw new Error('x'); return { ok: true }; }, hidden: () => hidden, setT, clrT });
  const runNext = async () => { const [k, t] = [...timers.entries()][0]; timers.delete(k); await t.fn(); };
  p.start(); await new Promise(r => setImmediate(r));
  assert.equal(calls, 1); assert.equal([...timers.values()][0].ms, 10e3);
  fail = true; await runNext(); assert.equal([...timers.values()][0].ms, 5e3, '실패 5초');
  await runNext(); assert.equal([...timers.values()][0].ms, 10e3, '두 번째 실패 10초');
  fail = false;
  hidden = true; p.vis(); assert.equal(timers.size, 0, '안 보이면 멈춤');
  const c0 = calls; await new Promise(r => setTimeout(r, 5)); assert.equal(calls, c0);
  hidden = false; p.vis(); await new Promise(r => setImmediate(r)); assert.equal(calls, c0 + 1, '보이면 바로'); assert.equal(timers.size, 1);
  p.stop(); assert.equal(timers.size, 0); assert.equal(p.on, false);
  // 숨어 있는 동안 타이머가 울려도 안 물음
  const p2 = V.srvPoller({ get: async () => { calls++; return {}; }, hidden: () => true, setT, clrT });
  const c1 = calls; p2.start(); assert.equal(calls, c1);
});

test('☁️ 서버 카드: 불빛 🟢/🟡/🔴 · 자산·오늘 손익·보유·유진·최근 기록 10개(접힘) · 버튼', () => {
  const now = 1_800_000_000_000;
  const j = { ok: true, ver: 'v226', beatAt: now - 5e3, running: true, auto: true, paused: false, mode: 'live', equity: 1003000, dayPnl: 3000, dayPct: 0.3, positions: [{ m: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, px: 1100, pct: 10, via: 'desk', stop: 980, target: 1050, holdMin: 10 }], today: { n: 2, wins: 1, sum: 300 }, desk: { light: '🟢', text: '일하는 중' }, logs: Array.from({ length: 30 }, (_, i) => ({ who: 'ACE', text: 'L' + i, t: now })) };
  assert.equal(V.srvLight(j, { lastOk: now - 1e3, now }).t, '🟢 서버 매매 중');
  assert.equal(V.srvLight({ ...j, running: false }, { lastOk: now - 1e3, now }).t, '🟡 서버 근무 꺼짐');
  assert.equal(V.srvLight(j, { lastOk: now - 60e3, now }).t, '🔴 연결 끊김', '마지막 연결이 오래됨');
  assert.equal(V.srvLight({ ...j, beatAt: now - 300e3 }, { lastOk: now - 1e3, now }).k, 'red', '엔진 멈춤');
  assert.equal(V.srvLight(null, { now }).k, 'red');
  const h = V.srvCardHtml(j, { lastOk: now - 1e3, now });
  for (const t of ['☁️ 서버', '🟢 서버 매매 중', '1,003,000', '3,000', '리플', '+10.00%', '유진 일하는 중', '<details class="srv-logs">', 'data-srv="stop"', 'data-srv="auto"', 'data-srv="pause"', 'data-srv="push"', 'data-srv="reload"', '📤 설정 보내기', '🔄 서버 새로고침', '텔레그램은 서버가']) assert.ok(h.includes(t), t);
  assert.equal((h.match(/<li><small/g) || []).length, 10, '최근 기록 10개');
  assert.ok(V.srvCardHtml({ ...j, running: false, paused: true }, { lastOk: now, now }).includes('data-srv="start"'));
  assert.ok(V.srvCardHtml({ ...j, paused: true }, { lastOk: now, now }).includes('▶ 새 매수 풀기'));
  for (const k of ['start', 'stop']) assert.ok(V.ASK_SRV[k], '켜기·끄기 확인');
  // ⚙ srvMode: 기본 off · 연결 묶음 · 화면 칸
  const store = read('app/js/store.js'), html = read('app/index.html'), sui = read('app/js/settingsui.js');
  assert.match(store, /srvMode: 'off'/); assert.match(html, /<select name="srvMode"><option value="off">/); assert.match(sui, /srvMode: \['conn'/);
  assert.equal(V.srvModeOf({ srvMode: 'view' }), 'view'); assert.equal(V.srvModeOf({ srvMode: 'x' }), 'off'); assert.equal(V.srvModeOf({}), 'off');
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/srvhost.js'") && sw.includes("'js/srvview.js'"));
  for (const f of ['app/js/srvhost.js', 'app/js/srvview.js']) assert.equal(/claude-|gpt-|opus|sonnet|haiku/i.test(read(f)), false, '모델 이름 없음 ' + f);
});

test('☁️ 합치기: 서버(pt.srvHost=1)면 secrets() 가 서버 고정 IP(relayIP)도 받음 · 바뀐 게 없으면 엔진을 멈췄다 켜지 않음', () => {
  const ls = mkLS(); ls.setItem('pt.srvHost', '1');
  const S = fakeS({ relayIP: '' }), e = fakeEngine(S); e.start();
  const { api } = H.makeSrvHost({ engine: e, S, ls });
  const r = api.secrets({ ...SEC, relayIP: ' 3.38.1.2 ' });
  assert.equal(r.ok, true); assert.equal(S.c.relayIP, '3.38.1.2'); assert.equal(e.reloaded, 1);
  const r2 = api.secrets({ ...SEC, relayIP: '3.38.1.2' });
  assert.equal(r2.ok, true); assert.equal(e.reloaded, 1, '같은 값이면 다시 읽지 않음'); assert.ok(e.timer);
  api.secrets({ relayIP: 'evil.com' }); assert.equal(S.c.relayIP, '3.38.1.2', 'IP 모양만');
});

test('☁️ 합치기: 폰 오토 버튼 {cmd:auto,on} → 서버 프로그램이 on 을 그대로 넘김 · 앱이 정해진 쪽으로만 (두 번 눌러도 뒤집히지 않음)', async () => {
  const L = await import('../../server/lib.mjs');
  assert.deepEqual(L.parseCmd('{"cmd":"auto","on":true}'), { cmd: 'auto', arg: { on: true } });
  const S = fakeS(), e = fakeEngine(S);
  const { api } = H.makeSrvHost({ engine: e, S, ls: mkLS() });
  const page = { evaluate: (fn, a) => fn(a) }; globalThis.ptSrv = api;
  const b = L.makeBridge(() => page);
  const J = { 'content-type': 'application/json' };
  for (let i = 0; i < 2; i++) { const r = await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"auto","on":true}', headers: J }, { bridge: b, up: () => 1, reload: async () => '' }); assert.equal(r.json.ok, true); }
  assert.equal(e.st.auto.on, true, '두 번 켜도 켜짐');
  await L.handle({ method: 'POST', path: '/cmd', body: '{"cmd":"auto","on":false}', headers: J }, { bridge: b, up: () => 1, reload: async () => '' });
  assert.equal(e.st.auto.on, false);
  delete globalThis.ptSrv;
  // 같은 경로·같은 명령 이름
  for (const c of ['auto', 'pause', 'reload', 'resume', 'settings', 'start', 'stop', 'update']) assert.ok(L.CMDS.has ? L.CMDS.has(c) : L.CMDS.includes(c), c); // ☁️ v228 서버 쪽 명령이 늘어도 됨 (lease 는 v228 에서 빠짐)
  assert.match(read('relay/Caddyfile'), /handle \/srv\/\* \{[\s\S]*?uri strip_prefix \/srv[\s\S]*?reverse_proxy (\{\$PT_RUNNER:)?127\.0\.0\.1:8790/);
  assert.match(read('app/js/srvview.js'), /\/srv\/\$\{path\}/);
  assert.equal((await import('../../app/js/social.js')).RELAY_VERSION, 'srv-5.1'); // ☁️ v228
});

test('☁️ 검사 고침: 다시 열기 전 새 매수 막기(drain)는 저장 안 함 · 되돌리면 원래대로 (오토도) · idle 은 매수·대기·빠른 손절도 봄', async () => {
  const ls = mkLS(); ls.setItem('pt.srvHost', '1');
  const S = fakeS(), e = fakeEngine(S); e.start(); e.toggleKill = function () { this.st.kill = !this.st.kill; if (this.st.kill) this.stopAuto(); };
  const h = H.makeSrvHost({ engine: e, S, ls });
  await h.api.cmd('auto', { on: true }); h.save();
  assert.deepEqual(H.loadRun(ls), { run: true, auto: true, kill: false });
  assert.equal((await h.api.cmd('drain')).ok, true);
  assert.equal(e.st.kill, true); h.save();
  assert.deepEqual(H.loadRun(ls), { run: true, auto: true, kill: false }, 'drain 상태는 저장 안 함 (다시 열면 원래대로)');
  await h.api.cmd('undrain');
  assert.equal(e.st.kill, false); assert.equal(e.st.auto.on, true, '오토도 되살림');
  // drain 중 대표님 멈춤은 그대로 남음
  await h.api.cmd('drain'); await h.api.cmd('pause'); await h.api.cmd('undrain');
  assert.equal(e.st.kill, true);
  for (const k of ['buyN', 'waitIn', 'fastBusy']) { const x = fakeEngine(fakeS()); x[k] = k === 'buyN' ? 1 : true; assert.equal(H.srvIdle(x), false, k); }
  assert.equal(H.srvIdle(fakeEngine(fakeS())), true);
});

test('☁️ 검사 고침: 서버가 켤 때 폰이 최근(10분) 실전 매매 중이었으면 새 매수 멈춤으로 · 오토 안 켬 · 보유 감시는 함', () => {
  const ls = mkLS(); ls.setItem('pt.srvHost', '1');
  ls.setItem('pt.srvRun', JSON.stringify({ run: true, auto: true, kill: false }));
  ls.setItem('pt.srvLease', String(Date.now() - 60e3));
  const e = fakeEngine(fakeS()); let said = '';
  H.restoreRun(e, ls, { log: t => { said = t; } });
  assert.ok(e.timer, '보유 감시'); assert.equal(e.st.kill, true); assert.equal(e.st.auto, null); assert.match(said, /폰이 실전 매매 중/);
  ls.setItem('pt.srvLease', String(Date.now() - 11 * 60e3));
  const e2 = fakeEngine(fakeS()); H.restoreRun(e2, ls);
  assert.equal(e2.st.kill, false); assert.equal(e2.st.auto.on, true, '오래됐으면 그대로');
  const e3 = fakeEngine(fakeS({ mode: 'dry' })); ls.setItem('pt.srvLease', String(Date.now())); H.restoreRun(e3, ls);
  assert.equal(e3.st.kill, false, '서버가 가상이면 그대로');
});

test('☁️ 검사 고침: 폰 실전 근무 중 15초마다 · 서버가 실전으로 사면 이 폰 새 매수 멈춤 · 아니면 lease · 끄면 lease 풀기', async () => {
  const cfg = { srvMode: 'off', mode: 'live', relayIP: '3.38.120.15', relayKey: SEC.relayKey };
  const calls = []; let st = { ok: true, running: true, mode: 'live', paused: false }, status = 200;
  const f = async (u, o) => { calls.push([u.split('/srv/')[1], o.body ? JSON.parse(o.body) : null]); if (u.endsWith('/status')) return { ok: status === 200, status, json: async () => st }; return { ok: true, status: 200, json: async () => ({ ok: true, msg: 'ok' }) }; };
  const mem = {}; let paused = 0, said = '';
  assert.equal(await V.phoneGuardStep({ cfg, running: true, killed: false, pause: () => paused++, say: t => { said = t; }, fetchImpl: f, mem }), 'pause');
  assert.equal(paused, 1); assert.equal(said, V.PHONE_PAUSE_MSG); assert.equal(mem.leased, undefined);
  st = { ...st, paused: true };
  assert.equal(await V.phoneGuardStep({ cfg, running: true, killed: false, fetchImpl: f, mem }), 'lease');
  assert.deepEqual(calls.at(-1), ['cmd', { cmd: 'lease', on: true }]); assert.equal(mem.leased, true);
  status = 502; assert.equal(await V.phoneGuardStep({ cfg, running: true, killed: false, fetchImpl: f, mem }), 'lease', '애매해도 알림은 보냄');
  status = 404; assert.equal(await V.phoneGuardStep({ cfg, running: true, killed: false, fetchImpl: f, mem }), 'skip', '서버 프로그램 없음');
  assert.equal(await V.phoneGuardStep({ cfg, running: false, killed: false, fetchImpl: f, mem }), 'release');
  assert.deepEqual(calls.at(-1), ['cmd', { cmd: 'lease', on: false }]); assert.equal(mem.leased, false);
  const n = calls.length;
  assert.equal(await V.phoneGuardStep({ cfg, running: false, fetchImpl: f, mem }), 'none');
  assert.equal(await V.phoneGuardStep({ cfg: { ...cfg, mode: 'dry' }, running: true, fetchImpl: f, mem: {} }), 'none', '가상');
  assert.equal(await V.phoneGuardStep({ cfg: { ...cfg, srvMode: 'view' }, running: true, fetchImpl: f, mem: {} }), 'none', '보기 모드');
  assert.equal(calls.length, n);
  const main = read('app/js/main.js');
  assert.match(main, /phoneGuardStep\(\{ cfg: engine\.cfg, running: !!engine\.timer, killed: !!engine\.st\.kill/);
});

test('☁️ 검사 고침: 보유·주문 중이면 서버 보기로 못 바꿈 · 설정 보내기는 가상↔실전을 따로 물음 · 새 앱 받기 버튼', () => {
  const main = read('app/js/main.js');
  assert.match(main, /viewOn\(c\) && !viewOn\(engine\.cfg\) && \(engine\.st\.positions\.length \|\| engine\.st\.orderIntents\?\.length\)\) \{ \$\('#t-out'\)\.textContent = '보유 중인 코인을 모두 판 뒤에 ☁️ 서버 보기로/);
  const cfg = { mode: 'dry', capitalKRW: 5, ...SEC };
  let asked = '';
  assert.equal('mode' in V.pushBody(cfg, 'live', q => { asked = q; return false; }), false, '아니오면 모드 안 보냄');
  assert.match(asked, /서버 💰 실전 → 🧪 가상/);
  assert.equal(V.pushBody(cfg, 'live', () => true).mode, 'dry', '예면 보냄');
  assert.equal('mode' in V.pushBody(cfg, 'paper', () => { throw new Error('묻지 않음'); }), false, '같으면 안 물음 · 안 보냄');
  assert.equal('mode' in V.pushBody(cfg, undefined, () => true), false, '서버 모드 모르면 안 보냄');
  const now = 1_800_000_000_000, j = { ok: true, running: true, mode: 'live', beatAt: now, newVer: 'pt-v230<x>', phone: true, positions: [{ m: 'KRW-A', holdMin: '<b>' }] };
  const h = V.srvCardHtml(j, { lastOk: now, now, esc: x => String(x).replace(/</g, '&lt;') });
  assert.ok(h.includes('data-srv="update"') && h.includes('pt-v230x'), '새 앱 받기 (글자 걸러서)');
  assert.ok(h.includes('📱 폰 실전 중'));
  assert.ok(!h.includes('<b>분'), 'holdMin 도 esc');
  assert.ok(!V.srvCardHtml({ ...j, newVer: '' }, { lastOk: now, now }).includes('data-srv="update"'));
  assert.ok(V.ASK_SRV.update);
});
