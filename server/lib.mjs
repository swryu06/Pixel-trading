// ☁️ 24시간 매매 서버: runner 가 쓰는 순수 함수 (테스트 가능, 네트워크·브라우저 없음)
// pt-srv-ver: srv-4  (runner.mjs · lib.mjs · package.json 이 같아야 설치됨)
// 키·비밀번호는 절대 밖으로 내보내지 않음: 상태 응답·설정 명령·로그 모두 여기서 걸러짐

// app/js/backup.js SECRET_KEYS 와 같아야 함 (테스트가 확인)
export const SECRET_KEYS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat'];
// 폰에서 보낸 설정으로 서버 쪽 값이 바뀌면 안 되는 것 (키 + 서버 주소)
export const STRIP_KEYS = new Set([...SECRET_KEYS, 'relayIP']);
// 상태 응답에서 이름만 봐도 비밀인 칸은 통째로 뺌
const SECRET_NAME = /secret|token|apikey|api_key|password|passwd|relaykey|privatekey/i;

export const SRV_VER = 'srv-4';
// 폰에서 오는 명령. lease = (펜스 꺼짐일 때만) 폰이 실전 매매 중이라는 알림 · 펜스 켜짐이면 아무것도 안 함 · update = 대표님이 누를 때만 새 앱으로
export const CMDS = new Set(['start', 'stop', 'auto', 'pause', 'resume', 'reload', 'settings', 'lease', 'update']);
// 같은 서버 안(pt-keys)에서만: 키 파일 다시 읽기 (Caddy 를 거친 요청은 거절)
export const LOCAL_CMDS = new Set(['keys']);
// 서버가 새로 사기 시작하는 명령: 펜스 켜짐이면 임대(T6)로 · 꺼짐이면 v226 처럼 폰 실전 알림으로 거절
export const BUY_CMDS = new Set(['start', 'auto', 'resume']);
export const LEASE = { freshMs: 90e3, bootHoldMs: 10 * 60e3 };
export const BODY_MAX = 64 * 1024;
export const PORT = 8790;

const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);

// 설정 객체에서 키·서버 주소를 깊게 뺀 사본
export function stripSecrets(o, depth = 0) {
  if (depth > 8) return undefined;
  if (Array.isArray(o)) return o.map(x => stripSecrets(x, depth + 1));
  if (!plain(o)) return o;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (STRIP_KEYS.has(k) || SECRET_NAME.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = stripSecrets(v, depth + 1);
  }
  return out;
}

// 글자 속에 진짜 키 값이 섞여 있으면 *** 로 (로그·오류 문구용)
export function redactValues(text, values = []) {
  let s = String(text ?? '');
  for (const v of values) if (typeof v === 'string' && v.length >= 6) s = s.split(v).join('***');
  return s;
}

// 키 값 목록 (secrets.json 에서 6자 이상인 값만)
export const secretValues = obj => plain(obj) ? Object.values(obj).filter(v => typeof v === 'string' && v.trim().length >= 6).map(v => v.trim()) : [];

// 🔁 v227 반복 검사: 거울·상태에서 가릴 값은 진짜 키만 (채팅 번호·서버 주소처럼 숫자로만 된 값은 숫자 속을 깨뜨림)
export const CRED_FIELDS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken'];
export const maskValues = obj => plain(obj) ? CRED_FIELDS.map(f => obj[f]).filter(v => typeof v === 'string' && v.trim().length >= 8 && !/^[\d.]+$/.test(v.trim())).map(v => v.trim()) : [];

// JSON 값 안의 글자(와 칸 이름)만 고침 · 숫자·구조는 그대로라 늘 올바른 JSON
export function maskLeaves(v, fn) {
  if (typeof v === 'string') return fn(v);
  if (Array.isArray(v)) return v.map(x => maskLeaves(x, fn));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[fn(k)] = maskLeaves(x, fn); return o; }
  return v;
}

// 상태 응답: 키 이름 빼고, 남은 글자에서 키 값도 지움 (글자 칸만 · 숫자는 안 건드림)
export function sanitizeStatus(st, values = []) {
  const clean = stripSecrets(plain(st) ? st : {});
  return maskLeaves(JSON.parse(JSON.stringify(clean)), s => redactValues(s, values));
}

// 폰에서 온 명령 검사 → {cmd, settings?} 또는 {err}
export function parseCmd(raw) {
  let b;
  try { b = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw; } catch { return { err: 'JSON 아님' }; }
  if (!plain(b)) return { err: 'JSON 아님' };
  const cmd = String(b.cmd || '');
  if (!CMDS.has(cmd) && !LOCAL_CMDS.has(cmd)) return { err: '모르는 명령' };
  // 오토는 켜기/끄기를 정해서 보냄 (두 번 눌러도 뒤집히지 않게) · on 이 없으면 앱이 바꿈
  if ((cmd === 'auto' || cmd === 'lease') && typeof b.on === 'boolean') return { cmd, arg: { on: b.on } };
  if (cmd !== 'settings') return { cmd };
  if (!plain(b.settings)) return { err: '설정 없음' };
  return { cmd, settings: stripSecrets(b.settings) };
}

// sw.js 의 const V = '...' 읽기
export function parseSwVersion(text) {
  const m = String(text || '').match(/const\s+V\s*=\s*['"]([^'"]{1,40})['"]/);
  return m ? m[1] : '';
}

export const WATCH = { staleMs: 180e3, forceMs: 600e3, noAppMs: 180e3, noAppFails: 3, noAppMaxMs: 30 * 60e3, everyMs: 30e3 };

// 감시: 지금 페이지를 다시 열어야 하나
// s = { now, loadedAt, beatAt, running, ready, idle, crashed, fails (연속으로 앱이 답 안 한 횟수), noapps (앱 없음으로 다시 연 횟수) }
export function decideWatch(s) {
  if (s.crashed) return { reload: true, why: 'crash' };
  const now = s.now, since = now - (s.loadedAt || 0);
  if (!s.ready) {
    // 한두 번 답이 늦은 건 넘김 (바쁠 때) · 계속 안 되면 다시 엶 · 앱 없음이 되풀이되면 점점 늦게 (3분 → 최대 30분)
    const wait = Math.min(WATCH.noAppMaxMs, WATCH.noAppMs * 2 ** Math.max(0, Math.min(10, s.noapps || 0)));
    if (since > wait && (s.fails || 0) >= WATCH.noAppFails) return { reload: true, why: 'noapp' };
    return { reload: false, why: 'loading' };
  }
  if (!s.running) return { reload: false, why: 'off' };
  const stale = now - Math.max(Number(s.beatAt) || 0, s.loadedAt || 0);
  if (stale <= WATCH.staleMs) return { reload: false, why: 'ok' };
  if (s.idle) return { reload: true, why: 'stale' };
  if (stale > WATCH.forceMs) return { reload: true, why: 'stale-force' };
  return { reload: false, why: 'stale-busy' };
}

// 새 앱 버전: 알아서 바꾸지 않음 (실전 돈) · 폰에서 대표님이 '새 앱 받기' 를 눌렀을 때만
// s = { curV, newV }
export function decideUpdate(s) {
  if (!s.newV || !s.curV || s.newV === s.curV) return { reload: false, why: 'same' };
  return { reload: true, why: 'update' };
}

// 폰 실전 매매 알림(lease)이 아직 살아 있나
export const leaseFresh = (at, now = Date.now()) => Number(at) > 0 && now - Number(at) < LEASE.freshMs;
// 서버가 켜질 때: 최근 10분 안에 폰이 실전 매매 중이었으면 새 매수 멈춤으로 시작
export const leaseHold = (at, now = Date.now()) => Number(at) > 0 && now - Number(at) < LEASE.bootHoldMs;
// 서버가 지금 실전으로 사고 있나 (근무 켜짐 · 실전 · 새 매수 멈춤 아님)
export const tradingLive = st => !!(st && st.running && st.mode === 'live' && !st.paused);

// 페이지 속 ptSrv 를 부르는 다리 (page.evaluate 만 씀)
export function makeBridge(page, { timeoutMs = 20e3 } = {}) {
  const ev = async (fn, arg) => {
    let t;
    const late = new Promise((_, no) => { t = setTimeout(() => no(new Error('앱 응답 없음')), timeoutMs); });
    try { return await Promise.race([page().evaluate(fn, arg), late]); } finally { clearTimeout(t); }
  };
  return {
    async ready() { try { return !!(await ev(() => !!(globalThis.ptSrv && typeof globalThis.ptSrv.status === 'function'))); } catch { return false; } },
    async status() {
      const j = await ev(() => globalThis.ptSrv ? JSON.stringify(globalThis.ptSrv.status()) : null);
      return j ? JSON.parse(j) : null;
    },
    async idle() { try { return !!(await ev(() => !!(globalThis.ptSrv && globalThis.ptSrv.idle()))); } catch { return false; } },
    async cmd(name, arg) {
      const r = await ev(([n, a]) => Promise.resolve(globalThis.ptSrv.cmd(n, a)).then(x => JSON.stringify(x ?? {})), [name, arg ?? null]);
      try { return JSON.parse(r); } catch { return {}; }
    },
    // 새 매수·회의 막고 (drain) 주문이 끝나길 기다림 · ms 안에 한가해지면 true
    async drain(ms = 90e3, step = 2e3, sleep = t => new Promise(r => setTimeout(r, t))) {
      try { await this.cmd('drain'); } catch { /* 앱이 답 없음 */ }
      for (let t = 0; t <= ms; t += step) { if (await this.idle()) return true; await sleep(step); }
      return false;
    },
    async undrain() { try { await this.cmd('undrain'); } catch { /* 그대로 */ } },
    // 🔁 이어 매매 (proto 1) · 앱에 없으면 0
    async proto() { try { return +(await ev(() => (globalThis.ptSrv && +globalThis.ptSrv.proto) || 0)) || 0; } catch { return 0; } },
    async call(name, arg) {
      const r = await ev(([n, a]) => { const f = globalThis.ptSrv?.[n]; if (typeof f !== 'function') throw new Error('앱에 ' + n + ' 없음'); return Promise.resolve(f.call(globalThis.ptSrv, a)).then(x => JSON.stringify(x ?? null)); }, [name, arg ?? null]);
      try { return JSON.parse(r); } catch { return null; }
    },
    lease(a) { return this.call('lease', a); },
    syncTake(a) { return this.call('syncTake', a); },
    async syncAck(acked, need) { return ev(([a, n]) => Promise.resolve(globalThis.ptSrv.syncAck(a, n)).then(() => true), [acked || {}, need || []]); },
    syncImport(a) { return this.call('syncImport', a); },
    takeover(a) { return this.call('takeover', a); },
    async freeze() { return !!(await this.call('freeze')); },
    // 값은 돌려받지 않음 (로그·응답에 남지 않게)
    async secrets(obj) { await ev(o => Promise.resolve(globalThis.ptSrv.secrets(o)).then(() => true), obj); return true; },
  };
}

// 제어 API: {method, path, body, headers} → {code, json}
// ctx = { bridge, up(): 초, reload(force): Promise<msg>, update(): Promise<msg>, keys(): Promise<msg>,
//         lease(on): {ok,msg,live?}, leaseAt(): ms, newVer(): 글자, values: 키 값 목록, token: Caddy 가 붙이는 X-PT-Srv 값,
//         ctl: LeaseCtl (lease.mjs · 임대·펜스·동기화) }
export async function handle(req, ctx) {
  const full = String(req.path || '');
  const path = full.split('?')[0];
  const h = req.headers || {};
  const vals = ctx.values || [];
  const safe = s => redactValues(String(s?.message || s || ''), vals).slice(0, 200);
  // 같은 서버의 다른 프로그램·크롬 속 웹 페이지가 함부로 못 부르게: 비밀 토큰(Caddy·pt-keys 만 앎)
  // 🔁 v227 검사: 토큰이 없거나 짧으면(파일 없음) 다 거절 (검사를 건너뛰지 않음) · runner 는 늘 글자로 줌
  if (typeof ctx.token === 'string' ? (ctx.token.length < 16 || h['x-pt-srv'] !== ctx.token) : (ctx.token && h['x-pt-srv'] !== ctx.token)) return { code: 403, json: { ok: false, msg: 'forbidden' } };
  const ctl = ctx.ctl || null;
  // 🔁 펜스: Caddy forward_auth 만 (X-PT-Gate: fa · /srv 로는 못 옴) · 동기 · 오류도 409 (5xx 는 '모름' 이 되므로 절대 안 냄)
  if (path === '/fence') {
    if (h['x-pt-gate'] !== 'fa') return { code: 403, json: { ok: false, msg: 'forbidden' } };
    if (!ctl) return { code: 409, json: { error: { name: 'pt_fence_err', message: 'no lease', epoch: 0, holder: 'none' } } };
    return ctl.fence(h);
  }
  if (ctl && (path.startsWith('/lease') || path.startsWith('/sync/'))) return leaseRoutes(req.method, path, full, req.body, h, ctl);
  if (req.method === 'GET' && path === '/status') {
    const extra = { up: ctx.up(), phone: leaseFresh(ctx.leaseAt?.()), newVer: ctx.newVer?.() || '' };
    if (typeof ctx.tg === 'function') extra.tg = !!ctx.tg(); // 🔁 v227 반복 검사 2: 서버에 텔레그램이 있나 (값은 절대 안 넣음 · 참/거짓만)
    if (ctl) {
      const P = ctl.lastPhone; // 🧰 마지막으로 본 v227 폰 (펜스 켜기 전 확인용)
      extra.lease = { ...ctl.summary(), on: ctl.fenceOn(), policy: ctl.lease.policy, scope: ctl.lease.scope, ready: ctl.readyEp === ctl.lease.epoch /* 🔁 v227 반복 검사 14: 주인 폰이 받아 넣기를 끝냈나 (pt-srv-stop 이 받는 중에 끄지 않게) */, ...(typeof ctl.phoneBeat === 'function' ? ctl.phoneBeat() : { beatAgoS: ctl.lease.holder === 'phone' ? Math.round(((ctl.now ? ctl.now() : Date.now()) - ctl.beatAt) / 1e3) : null }),
        srvOff: typeof ctl.srvOffMine === 'function' ? !!ctl.srvOffMine() : false, // 🔁 v227 반복 검사 15
        seenAgoS: P ? Math.round(((ctl.now ? ctl.now() : Date.now()) - P.at) / 1e3) : null, seenProto: P ? P.proto : 0, seenPolicy: P ? P.policy : '' };
    }
    try {
      // 🔁 v227 반복 검사 4: 앱이 느려도(최대 20초) 몇 초 안에 답함 · 임대(lease)는 앱 없이 알므로 늘 넣음 → pt-keys·설치가 '답 없음'으로 보고 다시 켜지 않게
      let tm = null;
      const slow = new Promise(ok => { tm = setTimeout(() => ok('slow'), ctx.statusMs ?? 5e3); tm.unref?.(); });
      const st = await Promise.race([ctx.bridge.status(), slow]).finally(() => clearTimeout(tm));
      if (st === 'slow') return { code: 200, json: { ok: false, ...extra, err: '앱 느림 (답이 늦어요)' } };
      if (!st) return { code: 200, json: { ok: false, ...extra, err: '앱 준비 중' } };
      const out = sanitizeStatus(st, vals);
      // 🔁 v227 반복 검사 15: 서버 앱이 지금 주문할 수 있나 (임대 요약이 앱 것을 덮으므로 따로) · 펜스 꺼짐에서 서버 근무를 켰나
      if (extra.lease) extra.lease.appCan = !!(st && st.lease && st.lease.canOrder === true);
      return { code: 200, json: { ...out, ok: out.ok !== false, ...extra } };
    } catch (e) { return { code: 200, json: { ok: false, ...extra, err: safe(e) } }; }
  }
  if (req.method === 'POST' && path === '/cmd') {
    if (!/^application\/json\b/i.test(String(h['content-type'] || ''))) return { code: 415, json: { ok: false, msg: 'JSON 만' } };
    const c = parseCmd(req.body);
    if (c.err) return { code: 400, json: { ok: false, msg: c.err } };
    try {
      if (LOCAL_CMDS.has(c.cmd)) {
        if (h['x-forwarded-for'] || h.via) return { code: 403, json: { ok: false, msg: '서버 안에서만' } };
        return { code: 200, json: { ok: true, msg: safe(await ctx.keys()) } };
      }
      if (c.cmd === 'lease') return { code: 200, json: ctl?.fenceOn() ? { ok: true, msg: '알겠어요' } : await ctx.lease(c.arg?.on !== false) };
      if (c.cmd === 'reload') return { code: 200, json: { ok: true, msg: safe(await ctx.reload(false)) } };
      if (c.cmd === 'update') return { code: 200, json: { ok: true, msg: safe(await ctx.update()) } };
      // 폰이 실전 매매 중이면 서버가 새로 사기 시작하지 않음 (두 곳에서 같은 계좌로 사지 않게)
      const buys = BUY_CMDS.has(c.cmd) && !(c.cmd === 'auto' && c.arg?.on === false);
      if (buys && ctl?.fenceOn()) {
        const g = await ctl.startCmd(c.cmd);
        if (!g.ok) return { code: 200, json: { ok: false, msg: safe(g.msg) } };
      } else if (buys && leaseFresh(ctx.leaseAt?.())) {
        const st = await ctx.bridge.status().catch(() => null);
        if (!st || st.mode === 'live') return { code: 200, json: { ok: false, msg: '📱 폰이 실전 매매 중이에요 · 폰 근무를 먼저 끄세요' } };
      }
      const r = await ctx.bridge.cmd(c.cmd, c.cmd === 'settings' ? c.settings : c.arg);
      // 🔁 v227 반복 검사 15: 펜스 꺼짐에서 서버 근무를 켬/끔 → 기억 (다시 열어도 보기만으로 안 돌아가게 · 끄기 확인이 서버 앱 보유를 보게)
      if (ctl && !ctl.fenceOn() && r?.ok !== false && typeof ctl.setSrvOff === 'function') { if (buys) ctl.setSrvOff(true); else if (c.cmd === 'stop') ctl.setSrvOff(false); }
      return { code: 200, json: { ok: r?.ok !== false, msg: safe(r?.msg || '') } };
    } catch (e) { return { code: 200, json: { ok: false, msg: safe(e) } }; }
  }
  return { code: 404, json: { ok: false, msg: 'not found' } };
}

// 🔁 임대·동기화 길 (§4) · 본문은 JSON 만
async function leaseRoutes(method, path, full, body, h, ctl) {
  const q = Object.fromEntries(new URLSearchParams(full.includes('?') ? full.slice(full.indexOf('?') + 1) : ''));
  let b = null;
  if (method === 'POST') {
    if (!/^application\/json\b/i.test(String(h['content-type'] || ''))) return { code: 415, json: { ok: false, msg: 'JSON 만' } };
    try { b = JSON.parse(body || '{}'); } catch { return { code: 400, json: { ok: false, msg: 'JSON 아님' } }; }
    if (!plain(b)) return { code: 400, json: { ok: false, msg: 'JSON 아님' } };
  }
  try {
    if (method === 'GET' && path === '/lease') return { code: 200, json: ctl.getLease(String(q.dev || '')) };
    if (method === 'POST' && path === '/lease/hb') return ctl.hb(b);
    if (method === 'POST' && path === '/lease/sleep') return ctl.sleep(b);
    if (method === 'POST' && path === '/lease/request') return await ctl.request(b);
    if (method === 'POST' && path === '/lease/release') return await ctl.release(b);
    if (method === 'GET' && path === '/sync/pull') return ctl.pull(q);
    if (method === 'POST' && path === '/sync/push') return ctl.push(h, b);
  } catch (e) { return { code: 500, json: { ok: false, msg: String(e?.code || e?.message || 'error').slice(0, 80) } }; }
  return { code: 404, json: { ok: false, msg: 'not found' } };
}

// 요청 본문 읽기 (64KB 넘으면 거절)
export function readBody(req, limit = BODY_MAX) {
  return new Promise((ok, no) => {
    let n = 0; const parts = [];
    req.on('data', c => { n += c.length; if (n <= limit) parts.push(c); }); // 넘치면 버리며 끝까지 읽고 413
    req.on('end', () => n > limit ? no(Object.assign(new Error('too large'), { code: 413 })) : ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', no);
  });
}
