// ☁️ 24시간 매매 서버: runner 가 쓰는 순수 함수 (테스트 가능, 네트워크·브라우저 없음)
// 키·비밀번호는 절대 밖으로 내보내지 않음: 상태 응답·설정 명령·로그 모두 여기서 걸러짐

// app/js/backup.js SECRET_KEYS 와 같아야 함 (테스트가 확인)
export const SECRET_KEYS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat'];
// 폰에서 보낸 설정으로 서버 쪽 값이 바뀌면 안 되는 것 (키 + 서버 주소)
export const STRIP_KEYS = new Set([...SECRET_KEYS, 'relayIP']);
// 상태 응답에서 이름만 봐도 비밀인 칸은 통째로 뺌
const SECRET_NAME = /secret|token|apikey|api_key|password|passwd|relaykey|privatekey/i;

export const CMDS = new Set(['start', 'stop', 'auto', 'pause', 'resume', 'reload', 'settings']);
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

// 상태 응답: 키 이름 빼고, 남은 글자에서 키 값도 지움
export function sanitizeStatus(st, values = []) {
  const clean = stripSecrets(plain(st) ? st : {});
  const json = redactValues(JSON.stringify(clean), values.map(v => JSON.stringify(v).slice(1, -1)));
  return JSON.parse(json);
}

// 폰에서 온 명령 검사 → {cmd, settings?} 또는 {err}
export function parseCmd(raw) {
  let b;
  try { b = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw; } catch { return { err: 'JSON 아님' }; }
  if (!plain(b)) return { err: 'JSON 아님' };
  const cmd = String(b.cmd || '');
  if (!CMDS.has(cmd)) return { err: '모르는 명령' };
  // 오토는 켜기/끄기를 정해서 보냄 (두 번 눌러도 뒤집히지 않게) · on 이 없으면 앱이 바꿈
  if (cmd === 'auto' && typeof b.on === 'boolean') return { cmd, arg: { on: b.on } };
  if (cmd !== 'settings') return { cmd };
  if (!plain(b.settings)) return { err: '설정 없음' };
  return { cmd, settings: stripSecrets(b.settings) };
}

// sw.js 의 const V = '...' 읽기
export function parseSwVersion(text) {
  const m = String(text || '').match(/const\s+V\s*=\s*['"]([^'"]{1,40})['"]/);
  return m ? m[1] : '';
}

export const WATCH = { staleMs: 180e3, forceMs: 600e3, noAppMs: 180e3, updateGapMs: 5 * 60e3 };

// 감시: 지금 페이지를 다시 열어야 하나
// s = { now, loadedAt, beatAt, running, ready, idle, crashed }
export function decideWatch(s) {
  if (s.crashed) return { reload: true, why: 'crash' };
  const now = s.now, since = now - (s.loadedAt || 0);
  if (!s.ready) return since > WATCH.noAppMs ? { reload: true, why: 'noapp' } : { reload: false, why: 'loading' };
  if (!s.running) return { reload: false, why: 'off' };
  const stale = now - Math.max(Number(s.beatAt) || 0, s.loadedAt || 0);
  if (stale <= WATCH.staleMs) return { reload: false, why: 'ok' };
  if (s.idle) return { reload: true, why: 'stale' };
  if (stale > WATCH.forceMs) return { reload: true, why: 'stale-force' };
  return { reload: false, why: 'stale-busy' };
}

// 자동 업데이트: 새 버전이고, 일하는 중이 아니고, 5분 안에 다시 연 적 없을 때만
// s = { now, curV, newV, idle, lastReloadAt }
export function decideUpdate(s) {
  if (!s.newV || !s.curV || s.newV === s.curV) return { reload: false, why: 'same' };
  if (s.now - (s.lastReloadAt || 0) < WATCH.updateGapMs) return { reload: false, why: 'recent' };
  if (!s.idle) return { reload: false, why: 'busy' };
  return { reload: true, why: 'update' };
}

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
    // 값은 돌려받지 않음 (로그·응답에 남지 않게)
    async secrets(obj) { await ev(o => Promise.resolve(globalThis.ptSrv.secrets(o)).then(() => true), obj); return true; },
  };
}

// 제어 API: {method, path, body} → {code, json}
// ctx = { bridge, up(): 초, reload(force): Promise<msg>, values: 키 값 목록 }
export async function handle(req, ctx) {
  const path = String(req.path || '').split('?')[0];
  const vals = ctx.values || [];
  const safe = s => redactValues(String(s?.message || s || ''), vals).slice(0, 200);
  if (req.method === 'GET' && path === '/status') {
    try {
      const st = await ctx.bridge.status();
      if (!st) return { code: 200, json: { ok: false, up: ctx.up(), err: '앱 준비 중' } };
      const out = sanitizeStatus(st, vals);
      return { code: 200, json: { ...out, ok: out.ok !== false, up: ctx.up() } };
    } catch (e) { return { code: 200, json: { ok: false, up: ctx.up(), err: safe(e) } }; }
  }
  if (req.method === 'POST' && path === '/cmd') {
    const c = parseCmd(req.body);
    if (c.err) return { code: 400, json: { ok: false, msg: c.err } };
    try {
      if (c.cmd === 'reload') return { code: 200, json: { ok: true, msg: await ctx.reload(false) } };
      const r = await ctx.bridge.cmd(c.cmd, c.cmd === 'settings' ? c.settings : c.arg);
      return { code: 200, json: { ok: r?.ok !== false, msg: safe(r?.msg || '') } };
    } catch (e) { return { code: 200, json: { ok: false, msg: safe(e) } }; }
  }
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
