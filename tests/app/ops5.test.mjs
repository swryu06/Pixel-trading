// 🔐🩺📅 v228.69 키 점검 · 서버 건강 · 월간 손익표 (대표님: "1,2,4,5,7")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const { Bithumb } = await import('../../app/js/bithumb.js');
const K = await import('../../app/js/keychk.js');
const H = await import('../../app/js/srvhealth.js');
const MR = await import('../../app/js/monthrep.js');
const N = await import('../../app/js/notify.js');
const B = await import('../../app/js/backup.js');
const SH = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const KEY = 'ak_' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6', SEC = 'sk_' + 'Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4';
const TOK = '123456789:AAH' + 'abcdefghijklmnopqrstuvwxyz0123', CHAT = '987654321';
const T0 = Date.parse('2026-12-26T03:00:00Z');
// 가짜 빗썸: 부른 것만 적음 · 길·방법별 답
function fakeBx(routes) {
  const calls = [];
  const f = async (url, init = {}) => {
    const u = new URL(url), method = init.method || 'GET';
    calls.push({ method, path: u.pathname, auth: String(init.headers?.authorization || '') });
    const r = routes[`${method} ${u.pathname}`];
    const [status, body] = typeof r === 'function' ? r() : r || [404, { error: { name: 'not_found', message: 'no' } }];
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
  };
  return { calls, api: new Bithumb({ key: KEY, secret: SEC, base: 'https://bx.test' }, f) };
}
const exp = days => new Date(T0 + days * 86400e3 + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
const okRoutes = d => ({ 'GET /v1/api_keys': [200, [{ access_key: 'other', expire_at: exp(400) }, { access_key: KEY, expire_at: exp(d) }]], 'GET /v1/accounts': [200, [{ currency: 'KRW', balance: '1000' }]] });

test('🔐 키 점검은 읽기만: GET /v1/api_keys · /v1/accounts 만 · 출금·입금·주문·취소는 한 번도 안 부름', async () => {
  for (const routes of [okRoutes(100), okRoutes(2), { 'GET /v1/api_keys': [403, { error: { name: 'out_of_scope', message: '권한 없음' } }], 'GET /v1/accounts': [200, []] },
    { 'GET /v1/api_keys': [401, { error: { name: 'invalid_access_key', message: 'bad' } }], 'GET /v1/accounts': [401, { error: { name: 'invalid_access_key', message: 'bad' } }] },
    { 'GET /v1/api_keys': [401, { error: { name: 'no_authorization_ip', message: 'This is not a verified IP' } }], 'GET /v1/accounts': [401, { error: { name: 'no_authorization_ip', message: 'This is not a verified IP' } }] }]) {
    const { calls, api } = fakeBx(routes);
    await K.kcCheck(api, { bithumbKey: KEY, bithumbSecret: SEC, mode: 'live' }, T0);
    assert.ok(calls.length >= 1 && calls.length <= 2);
    for (const c of calls) {
      assert.equal(c.method, 'GET', JSON.stringify(c));
      assert.ok(K.KC_PATHS.includes(c.path), c.path);
      assert.doesNotMatch(c.path, /withdraw|deposit|orders?$|coin_address|transfer/i);
    }
  }
  const src = read('app/js/keychk.js');
  for (const w of ['withdraw(', 'deposit', 'buyMarket', 'sellMarket', 'buyLimit', 'sellLimit', 'cancel(', "'POST'", "'DELETE'"]) assert.equal(src.includes(w), false, w);
  assert.match(read('app/js/bithumb.js'), /apiKeys\(\) \{ return this\._do\('GET', '\/v1\/api_keys', \{ auth: true \}\); \}/);
});

test('🔐 결과: 만료 D-n · 위험(만료 3일 · 인증 · IP) · 출금 권한 모름 · 키 값은 어디에도 없음', async () => {
  const cfg = { bithumbKey: KEY, bithumbSecret: SEC, mode: 'live' };
  let r = await K.kcCheck(fakeBx(okRoutes(100)).api, cfg, T0);
  assert.equal(r.dl, 100); assert.equal(r.danger, false); assert.equal(r.wd, '?'); assert.equal(r.err, '');
  r = await K.kcCheck(fakeBx(okRoutes(2)).api, cfg, T0);
  assert.equal(r.dl, 2); assert.equal(r.danger, true); assert.match(r.why, /D-2/);
  r = await K.kcCheck(fakeBx({ 'GET /v1/api_keys': [403, { error: { name: 'out_of_scope', message: 'x' } }], 'GET /v1/accounts': [200, []] }).api, cfg, T0);
  assert.equal(r.danger, false, '키 목록 권한이 없어도 잔고 조회가 되면 안전 (만료 모름)'); assert.equal(r.dl, null);
  r = await K.kcCheck(fakeBx({ 'GET /v1/api_keys': [401, { error: { name: 'no_authorization_ip', message: 'This is not a verified IP' } }], 'GET /v1/accounts': [401, { error: { name: 'no_authorization_ip', message: 'This is not a verified IP' } }] }).api, cfg, T0);
  assert.equal(r.err, 'ip'); assert.equal(r.danger, true);
  r = await K.kcCheck(fakeBx({ 'GET /v1/api_keys': [401, { error: { name: 'invalid_access_key', message: 'bad' } }], 'GET /v1/accounts': [401, { error: { name: 'invalid_access_key', message: 'bad' } }] }).api, cfg, T0);
  assert.equal(r.err, 'auth'); assert.equal(r.danger, true);
  r = await K.kcCheck(fakeBx({ 'GET /v1/api_keys': [200, [{ access_key: KEY, expire_at: exp(50), permissions: ['자산조회', '출금하기'] }]], 'GET /v1/accounts': [200, []] }).api, cfg, T0);
  assert.equal(r.wd, 'yes'); assert.equal(r.danger, true);
  assert.equal(K.kcWd({ access_key: 'x' }), '?'); assert.equal(K.kcWd({ permissions: ['자산조회', '주문하기'] }), 'no');
  // 연결 실패는 위험 아님 (30분 뒤 다시)
  r = await K.kcCheck({ apiKeys: async () => { throw Object.assign(new Error('x'), { kind: 'network', status: 0 }); }, accounts: async () => { throw new Error('안 불러야 함'); } }, cfg, T0);
  assert.equal(r.err, 'net'); assert.equal(r.danger, false); assert.equal(K.kcNext(r), T0 + K.KC.netMs);
  // 키 값 없음
  for (const x of [r, K.kcSum({}, { last: r })]) { const j = JSON.stringify(x); assert.equal(j.includes(KEY) || j.includes(SEC), false); }
  assert.match(K.kcLine(K.kcSum({}, { last: (await K.kcCheck(fakeBx(okRoutes(100)).api, cfg, T0)) })), /^🔐 키 점검: 안전 · 만료 D-100 · 마지막 12:00 · 출금 권한: 확인 못 함 \(빗썸 키 설정에서 출금 꺼짐 확인\)$/);
});

test('🔐 위험이면 새 매수만 멈춤 (이미 멈춤이면 안 뒤집음 · 모의는 안 멈춤) · 텔레그램 한 줄 · 서버 켤 때도 멈춤 그대로', async () => {
  mem.clear();
  const said = [];
  const mk = (kill = false, mode = 'live') => { const e = { st: { kill, killWhy: null }, cfg: { mode, bithumbKey: KEY, bithumbSecret: SEC, keyChk: 'on' }, ui: { say: (a, t) => said.push(t) }, n: 0 }; e.toggleKill = function (w) { this.n++; this.st.kill = !this.st.kill; this.st.killWhy = this.st.kill ? { by: w?.by || 'owner', why: w?.why || '', at: 1 } : null; }; return e; };
  const e = mk(); e.api = fakeBx(okRoutes(1)).api;
  assert.equal(await K.kcTick(e, T0), null, '켠 직후 90초는 기다림');
  const r = await K.kcTick(e, T0 + K.KC.firstMs);
  assert.equal(r.danger, true); assert.equal(e.st.kill, true); assert.equal(e.st.killWhy.by, 'keychk'); assert.equal(e.n, 1);
  assert.ok(said.some(t => /새 매수를 멈춰요/.test(t)));
  assert.equal(await K.kcTick(e, T0 + K.KC.firstMs + 60e3), null, '다음 때(6시간)까지 안 봄');
  e.toggleKill(); // 대표님이 ▶ 다시 (그때까지는 그대로)
  const r2 = await K.kcTick(e, T0 + K.KC.firstMs + K.KC.badMs + 1);
  assert.equal(r2.danger, true); assert.equal(e.st.kill, true, '위험이 계속이면 다시 멈춤');
  const k2 = mk(true); k2.api = fakeBx(okRoutes(1)).api; k2.__kcT0 = 1;
  await K.kcTick(k2, T0); assert.equal(k2.n, 0, '이미 멈춤이면 뒤집지 않음'); assert.equal(k2.st.kill, true);
  const d = mk(false, 'dry'); d.api = fakeBx(okRoutes(1)).api; d.__kcT0 = 1;
  await K.kcTick(d, T0); assert.equal(d.st.kill, false, '모의는 안 멈춤');
  const off = mk(); off.cfg.keyChk = 'off'; off.api = fakeBx(okRoutes(1)).api; off.__kcT0 = 1;
  assert.equal(await K.kcTick(off, T0), null); assert.equal(off.st.kill, false);
  // 텔레그램: 큐에 들어간 글에 키 값 없음
  N.tgReset(); N.tgDeps({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }), later: () => {} });
  const cfg = { mode: 'live', tgOn: true, tgToken: TOK, tgChat: CHAT, tgRisk: true, bithumbKey: KEY };
  assert.match(K.kcTell({ danger: true, why: '키 만료 D-1', dl: 1 }, cfg, T0), /새 매수 멈춤/);
  assert.match(K.kcTell({ danger: false, dl: 10, exp: '2027-01-05' }, cfg, T0), /10일 뒤 끝나요/);
  assert.equal(K.kcTell({ danger: false, dl: 30 }, cfg, T0), '', '14일 넘으면 조용');
  // 서버가 켤 때(start) 키 점검 멈춤은 그대로 (브레이커와 같이)
  assert.match(read('app/js/srvhost.js'), /kw\?\.by === 'breaker' \|\| kw\?\.by === 'keychk'/);
  N.tgReset();
});

test('🩺 서버 건강: 틱 지연 · 기준 · 종류마다 30분 1번 · 📋 한 줄 · 폰은 서버 기계 메모리', () => {
  mem.clear();
  let t = T0; const m = H.shMeter({ now: () => t, t0: T0 - 5 * 3600e3 });
  for (let i = 0; i < 10; i++) { m.tick(t); t += 5000; }
  m.tick(t + 35000); t += 35000; // 35초 늦음
  assert.equal(m.lagS(), 35);
  const s = H.shSample({ meter: m, mem: { usedJSHeapSize: 1600 * 1048576 }, usage: { pct: 40, big: { est: { usage: 90, quota: 100 } } }, errs: [{ k: 'e', m: 'x', b: t - 60e3, n: 31 }, { k: 'w', b: t, n: 99 }, { k: 'e', m: 'y', b: t - 7200e3, n: 50 }], bxOk: t - 400e3, running: true }, t);
  assert.equal(s.heap, 1600); assert.equal(s.store, 90); assert.equal(s.errH, 31); assert.equal(s.bx, 400); assert.equal(s.upH, 5);
  assert.deepEqual(H.shAlerts(s).map(x => x.k).sort(), ['bx', 'err', 'heap', 'lag', 'store']);
  const sent = [];
  const tell = (txt, key) => sent.push([txt, key]);
  H.shStep({ meter: m, mem: { usedJSHeapSize: 1600 * 1048576 }, running: true }, { srvHealth: 'on' }, t, { tell });
  const n1 = sent.length; assert.ok(n1 >= 2);
  H.shStep({ meter: m, mem: { usedJSHeapSize: 1600 * 1048576 }, running: true }, { srvHealth: 'on' }, t + 10 * 60e3, { tell });
  assert.equal(sent.length, n1, '30분 안엔 안 보냄');
  H.shStep({ meter: m, mem: { usedJSHeapSize: 1600 * 1048576 }, running: true }, { srvHealth: 'on' }, t + 31 * 60e3, { tell });
  assert.ok(sent.length > n1, '30분 뒤 다시');
  const k = sent.length; H.shStep({ meter: m, mem: { usedJSHeapSize: 1600 * 1048576 }, running: true }, { srvHealth: 'off' }, t + 70 * 60e3, { tell }); assert.equal(sent.length, k, '끄면 알림 없음');
  // 근무 꺼짐이면 틱 지연·빗썸 알림 없음
  assert.deepEqual(H.shAlerts({ ...s, run: 0, heap: 10, store: 1, errH: 0 }).map(x => x.k), []);
  const line = H.shLine(H.shIn({ at: t, heap: 512, lag: 0.3, store: 12, upH: 26.5, errH: 0, bx: 3, run: 1 }), {}, { rss: 900, total: 2000, limit: 1800 });
  assert.equal(line, '🩺 서버: 메모리 512 MB · 틱 지연 0.3초 · 저장 12% · 켜진 지 26.5시간 · 빗썸 정상 · 서버 기계 900/1800 MB');
  assert.match(H.shLine({ at: t, heap: null, lag: 0, store: null, upH: 1, run: 0 }), /메모리 모름/);
});

test('🩺 설치: 틱 고리만 (엔진 본문 그대로) · 근무 꺼짐이면 지연 안 셈', () => {
  mem.clear();
  let fn = null; const e = { cfg: { srvHealth: 'on' }, timer: 1, n: 0, tick() { this.n++; return 7; } };
  const m = H.shInstall(e, { setI: f => { fn = f; }, perf: { timeOrigin: Date.now() - 3600e3, memory: { usedJSHeapSize: 300 * 1048576 } }, PO: null, send: () => false });
  assert.equal(e.tick(), 7); assert.equal(e.n, 1); assert.ok(m.lastTick > 0);
  fn(); assert.equal(H.shSum().heap, 300);
  e.timer = null; fn(); assert.equal(m.lastTick, 0);
  assert.equal(H.shInstall(e), null, '두 번 안 닮');
});

// ── 📅 월간 손익표
const tr = (at, o = {}) => ({ at, pid: 'p' + at, market: 'KRW-NEAR', name: '니어프로토콜', entry: 3000, exit: 3030, pnl: 1000, pct: 1, why: 'target', mode: 'live', via: 'meet', ...o });
const TRS = [
  tr('2026-11-30T14:59:00Z', { pnl: 111 }), // KST 11-30 23:59 → 11월
  tr('2026-11-30T15:00:00Z', { pnl: 222, mr: { q: 10, c: 30012 } }), // KST 12-01 00:00 → 12월
  tr('2026-12-15T03:00:00Z', { pnl: -500, pct: -1.25, why: 'stop', via: 'desk' }),
  tr('2026-12-31T14:59:59Z', { pnl: 300, mode: 'hand', via: 'meet' }), // KST 12-31 23:59 → 12월
  tr('2026-12-31T15:00:00Z', { pnl: 999 }), // KST 1월
  tr('2026-12-10T00:00:00Z', { pnl: 5000, mode: 'dry' }), // 모의는 빼고
];
test('📅 한국 시간 달 경계 · 실전+직접 · 합계 · 수수료 · 길별', () => {
  assert.equal(MR.kstYm(Date.parse('2026-11-30T15:00:00Z')), '2026-12');
  assert.equal(MR.prevYm('2027-01'), '2026-12'); assert.equal(MR.prevYm('2026-12'), '2026-11');
  const r = MR.mrBuild(TRS, '2026-12', { mode: 'live', fee: 0.04 });
  assert.deepEqual(r.rows.map(x => x.pnl), [222, -500, 300]);
  assert.equal(r.sum, 22); assert.equal(r.n, 3); assert.equal(r.win, 2);
  assert.equal(r.rows[0].d, '2026-12-01'); assert.equal(r.rows[0].tm, '00:00'); assert.equal(r.rows[0].q, 10); assert.equal(r.rows[0].c, 30012); assert.equal(r.rows[0].est, false);
  assert.equal(r.rows[1].est, true); assert.equal(r.rows[1].c, 40000, '손익÷수익률로 어림'); assert.equal(r.rows[1].lane, '🎯 전담 데스크'); assert.equal(r.rows[1].why, '손절');
  assert.equal(r.fees, r.rows.reduce((a, x) => a + x.fee, 0));
  assert.ok(r.rows[1].fee > 25 && r.rows[1].fee < 40, `수수료 어림 ${r.rows[1].fee}`);
  assert.deepEqual(new Set(Object.keys(r.lanes)), new Set(['🎯 전담 데스크', '정기 회의'])); assert.equal(r.lanes['정기 회의'].pnl, 522);
  assert.equal(MR.mrBuild(TRS, '2026-12', { mode: 'dry' }).sum, 5000);
  assert.equal(MR.mrBuild(TRS, '2026-11', { mode: 'live' }).sum, 111);
});

test('📅 CSV: UTF-8 BOM · 합계 줄 · 수식 막기 · 비밀 값 없음', () => {
  const cfg = { bithumbKey: KEY, bithumbSecret: SEC, relayKey: 'relay-pass-123456', tgToken: TOK, tgChat: CHAT, claudeKey: 'sk-ant-xxxxxxxxxxxx' };
  const evil = tr('2026-12-20T00:00:00Z', { name: `=HYPERLINK("x") ${KEY} ${TOK}`, pnl: 10 });
  const r = MR.mrBuild([...TRS, evil], '2026-12', { mode: 'live', cfg });
  const csv = MR.mrCsv(r, { cfg });
  assert.equal(csv.charCodeAt(0), 0xFEFF);
  for (const k of B.SECRET_KEYS) if (cfg[k]) assert.equal(csv.includes(cfg[k]), false, k);
  assert.ok(csv.includes(`"'=HYPERLINK(""x"") *** ***"`), '수식 앞에 \' · 따옴표 · 키 지움');
  const lines = csv.slice(1).trim().split('\r\n');
  assert.match(lines[0], /^날짜\(한국\),시각,번호,코인/);
  const tot = lines.find(l => l.startsWith('합계,')).split(',');
  assert.equal(+tot[12], 32, '실현 손익 합계'); assert.equal(+tot[11], r.fees);
  assert.ok(lines.some(l => l.startsWith('수수료 합계,'))); assert.equal(lines.filter(l => l.startsWith('길별 합계,')).length, 2);
  assert.equal(MR.mrCsv(r, { bom: false }).charCodeAt(0), '날'.charCodeAt(0));
  const txt = MR.mrText(r, cfg);
  assert.match(txt, /^📅 2026년 12월 손익표 \(실전·직접\)\n매도 4건 \(이익 3 · 손실 1\) · 실현 손익 \+32원/);
  assert.equal(txt.includes(KEY) || txt.includes(TOK), false);
});

test('📅 1일 09:05 한 번만 (텔레그램 파일 · 토큰은 주소에만 · 실패면 10분 뒤 다시 · 6번까지)', async () => {
  mem.clear(); N.tgReset();
  N.tgDeps({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }), later: () => {} });
  const cfg = { mode: 'live', tgOn: true, tgToken: TOK, tgChat: CHAT, monthRep: 'on', feePct: 0.04, bithumbKey: KEY };
  const at = (d, hm) => Date.parse(`2027-01-${d}T${hm}:00+09:00`);
  assert.equal(MR.mrDue(at('01', '09:04')), null); assert.equal(MR.mrDue(at('02', '10:00')), null); assert.equal(MR.mrDue(at('01', '09:05')), '2026-12');
  const reqs = [];
  MR.mrDeps({ fetch: async (url, init) => { reqs.push({ url, init }); return { ok: true, status: 200, json: async () => ({ ok: true }) }; } });
  const r = await MR.mrTick({ cfg, trades: TRS, now: at('01', '09:06') });
  assert.equal(r.ok, true); assert.equal(r.ym, '2026-12');
  assert.equal(reqs.length, 1); assert.equal(reqs[0].url, `https://api.telegram.org/bot${TOK}/sendDocument`);
  const fd = reqs[0].init.body; assert.equal(fd.get('chat_id'), CHAT);
  const doc = fd.get('document'); assert.equal(doc.name, 'pt-2026-12.csv');
  const body = new Uint8Array(await doc.arrayBuffer()); assert.deepEqual([...body.slice(0, 3)], [0xEF, 0xBB, 0xBF], 'BOM');
  const text = new TextDecoder().decode(body); assert.equal(text.includes(TOK) || text.includes(KEY), false);
  assert.ok(N.tgQueue().some(x => /2026년 12월 손익표/.test(x)) || N.tgStat().ok >= 0);
  assert.equal(await MR.mrTick({ cfg, trades: TRS, now: at('01', '09:30') }), null, '한 번만');
  // 실패: 오류 글에 토큰 없음 · 10분 뒤 다시
  mem.clear();
  MR.mrDeps({ fetch: async () => { throw new Error(`fail https://api.telegram.org/bot${TOK}/sendDocument`); } });
  const f = await MR.mrTick({ cfg, trades: TRS, now: at('01', '09:06') });
  assert.equal(f.ok, false); assert.equal(f.err.includes(TOK), false);
  assert.equal(await MR.mrTick({ cfg, trades: TRS, now: at('01', '09:10') }), null, '10분 안엔 안 다시');
  assert.equal((await MR.mrTick({ cfg, trades: TRS, now: at('01', '09:17') })).ok, false, '10분 뒤 다시');
  assert.equal(await MR.mrTick({ cfg: { ...cfg, monthRep: 'off' }, trades: TRS, now: at('01', '10:00') }), null);
  N.tgMute(true); assert.equal(await MR.mrTick({ cfg, trades: TRS, now: at('01', '11:00') }), null, '보기만 폰(텔레그램 쉼)은 안 보냄'); N.tgMute(false);
  N.tgReset();
});

test('📅 판 때 수량·금액 (close 고리 → addCum 직전 줄) · 매매는 그대로', async () => {
  const logged = [];
  const e = { st: { positions: [] }, addCum(t) { logged.push({ ...t }); }, async close(pos, why) { pos.origCost ||= pos.cost; pos.origQty ||= pos.qty; this.addCum({ pid: pos.id, pnl: 5, why }); return 'done'; } };
  assert.equal(MR.mrInstall(e), true); assert.equal(MR.mrInstall(e), false);
  assert.equal(await e.close({ id: 'x1', qty: 3, cost: 9003.6 }, 'stop'), 'done');
  assert.deepEqual(logged[0].mr, { q: 3, c: 9004 });
  e.addCum({ pid: 'zz', pnl: 1 }); assert.equal(logged[1].mr, undefined, '모르는 보유는 안 붙임');
});

test('⚙ 설정 네 곳 · 💾 LEVER_KEYS · 📋 서버 → 폰 · SW · README · engine·broker·notify·server 안 바꿈', () => {
  const st = S.settings();
  for (const k of ['keyChk', 'srvHealth', 'monthRep']) assert.equal(st[k], 'on', k);
  const ui = read('app/js/settingsui.js'), html = read('app/index.html'), mn = read('app/js/main.js');
  for (const k of ['keyChk', 'srvHealth', 'monthRep']) {
    const m = ui.match(new RegExp(`  ${k}: \\['(\\w+)', '([^']+)', '([^']+)'\\]`)); assert.ok(m, k);
    assert.ok(m[2].length <= 24 && m[3].length <= 40, k);
    assert.match(html, new RegExp(`<select name="${k}"><option value="on">[^<]+</option><option value="off">`));
  }
  assert.ok(mn.includes("for (const k of ['keyChk', 'srvHealth', 'monthRep']) if (f.elements[k]) f.elements[k].value = c[k] === 'off' ? 'off' : 'on';"));
  assert.ok(mn.includes("for (const k of ['keyChk', 'srvHealth', 'monthRep']) if (f.elements[k]) c[k] = f.elements[k].value === 'off' ? 'off' : 'on';"));
  assert.ok(mn.includes('kcInstall(engine') && mn.includes('shInstall(engine') && mn.includes('mrInstall(engine') && mn.includes('kcBoard() + shBoard()'));
  assert.match(html, /<div id="mrcard"><\/div>/);
  for (const k of ['keyChkSt', 'srvHl', 'monthRepSt']) assert.ok(B.LEVER_KEYS.includes(k), k);
  const sw = read('app/sw.js'); for (const f of ['keychk', 'srvhealth', 'monthrep']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(read('app/README.md'), /## v228\.\d+ 🔐 키 점검 · 🩺 서버 건강 · 🔗 비트코인 따라잡기 · 🧑‍⚖ 누가 팔았나 · 📅 월간 손익표/);
  // 서버 → 폰 📋 (키 값 없음)
  mem.clear();
  S.save('keyChkSt', { last: { at: T0, dl: 20, wd: '?', err: '', danger: false, why: '' } });
  S.save('srvHl', { said: {}, last: { at: T0, heap: 400, lag: 1, store: 10, upH: 3, errH: 0, bx: 2, run: 1 } });
  const eng = { cfg: { mode: 'live', bithumbKey: KEY, keyChk: 'on' }, st: { positions: [], day: {} }, equity: () => 0 };
  const sl = SH.stSlice(eng, { trades: [], now: T0 });
  assert.equal(sl.kc.dl, 20); assert.equal(sl.sh.heap, 400); assert.equal(JSON.stringify(sl).includes(KEY), false);
  assert.match(read('app/js/viewer.js'), /st\.kcView = M\.kc \? kcIn\(M\.kc\) : undefined; st\.shView = M\.sh \? shIn\(M\.sh\) : undefined;/);
  assert.ok(VW);
  const d = execFileSync('git', ['diff', '--name-only', 'HEAD', '--', 'app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'server'], { cwd: new URL('../../', import.meta.url) }).toString().trim();
  assert.equal(d, '', '엔진·broker·notify·server 안 바꿈');
});
