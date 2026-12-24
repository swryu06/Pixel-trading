// ☁️ v226 서버 쪽 고리 (라이트세일 서버에서 앱을 24시간 돌릴 때)
//  서버 프로그램이 이 페이지 안의 globalThis.ptSrv 로 상태를 읽고 명령을 보냄 · ptBeat = 엔진이 마지막으로 돈 시각
//  서버 표시: localStorage 'pt.srvHost' === '1' (서버 프로그램이 앱보다 먼저 넣음)
//  · 서버면: 지난 근무·오토·새 매수 멈춤 상태를 켤 때 되살림 (pt.srvRun) · 3D 사무실 끔 · 소리 끔 · 키 안내 안 띄움
//  · 상태(status)에는 키·비밀번호·토큰을 절대 넣지 않음 · secrets() 는 키 칸만 받음
import { SECRET_KEYS } from './backup.js';
import { redact } from './redact.js';

export const SRV_HOST_KEY = 'pt.srvHost', SRV_RUN_KEY = 'pt.srvRun', SRV_LEASE_KEY = 'pt.srvLease';
// 서버 프로그램이 넣는 '폰이 최근 10분 안에 실전 매매 중이었음' 시각 → 켤 때 새로 사지 않음
export const LEASE_HOLD_MS = 10 * 60e3;
// 다른 곳에서 보내 온 설정에서 늘 빼는 칸 (키 · 서버 주소 · 서버 보기 모드)
export const PUSH_DROP = [...SECRET_KEYS, 'relayIP', 'srvMode', 'srvScope', 'srvPolAt']; // 🔁 v227 넘겨받기 범위도 폰 것
const lsOf = ls => { try { return ls || globalThis.localStorage || null; } catch { return null; } };
export const isSrvHost = ls => { try { return lsOf(ls)?.getItem(SRV_HOST_KEY) === '1'; } catch { return false; } };
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const num = (v, d = 2) => (Number.isFinite(+v) ? +(+v).toFixed(d) : null);

// 설정에서 키·서버 주소·서버 보기 모드를 뺀 사본
export function stripPush(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const c = JSON.parse(JSON.stringify(o));
  for (const k of PUSH_DROP) delete c[k];
  return c;
}
// 글 안에 키 값이 그대로 있으면 가림 (마지막 안전망)
//  🔁 v227 반복 검사 4: 글자 칸 안에서만 (숫자·구조는 그대로 → 늘 올바른 JSON) · 진짜 키만 (8자 넘고 숫자만이 아닌 값 · 채팅 번호는 숫자 속을 깨뜨림)
export const STATUS_CRED = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken'];
const leaves = (v, fn) => typeof v === 'string' ? fn(v) : Array.isArray(v) ? v.map(x => leaves(x, fn)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [fn(k), leaves(x, fn)])) : v;
export function scrub(obj, secrets) {
  const vals = secrets.filter(v => typeof v === 'string' && v.trim().length >= 8 && !/^[\d.]+$/.test(v.trim())).map(v => v.trim());
  try { return leaves(obj, s => { for (const v of vals) s = s.split(v).join('***'); return s; }); } catch { return { ok: false, err: '상태를 못 만듦' }; }
}

// ── 상태 (키 없음)
export function srvStatus(engine, { ver = '', logs = [], trades = [], desk = null, now = Date.now(), beat = globalThis.ptBeat } = {}) {
  const st = engine?.st || {}, cfg = engine?.cfg || {}, day = st.day || {};
  let equity = null; try { equity = engine.appEquity ? engine.appEquity() : engine.equity(); } catch { equity = null; }
  let un = 0; try { un = +engine.dayUnreal?.() || 0; } catch { un = 0; }
  const dayPnl = (+day.realized || 0) + (Number.isFinite(un) ? un : 0);
  const base = +day.startEquity || +equity || 0;
  const positions = (st.positions || []).map(p => {
    const px = +engine.prices?.[p.market] || +p.entry || 0;
    return { m: p.market, name: p.name || String(p.market || '').replace(/^KRW-/, ''), qty: num(p.qty, 8), entry: num(p.entry, 8), px: num(px, 8), pct: p.entry > 0 ? num((px / p.entry - 1) * 100) : null, via: p.via || 'meet', stop: num(p.stop, 8), target: num(p.target, 8), holdMin: p.openedAt ? Math.max(0, Math.round((now - (Date.parse(p.openedAt) || +p.openedAt || now)) / 60e3)) : null };
  });
  const d = kstDay(now), td = trades.filter(t => t && t.mode === cfg.mode && Number.isFinite(t.pnl) && kstDay(Date.parse(t.at) || 0) === d);
  const out = {
    ok: true, ver: String(ver || ''), beatAt: Number.isFinite(+beat) ? +beat : 0,
    running: !!engine?.timer, auto: !!st.auto?.on, paused: !!st.kill, mode: ['live', 'hand'].includes(cfg.mode) ? cfg.mode : 'paper',
    equity: num(equity, 0), dayPnl: num(dayPnl, 0), dayPct: base > 0 ? num(dayPnl / base * 100) : 0,
    positions, intents: (st.orderIntents || []).length, // 🧰 v227 남은 주문 수 (주인 없을 때 서버가 맡을지)
    today: { n: td.length, wins: td.filter(t => t.pnl > 0).length, sum: Math.round(td.reduce((a, t) => a + t.pnl, 0)) },
    desk: desk && typeof desk === 'object' ? { light: String(desk.light || ''), text: String(desk.text || '') } : { light: '', text: '' },
    logs: (logs || []).slice(-30).map(l => ({ who: String(l?.who || ''), text: redact(String(l?.text || '')).slice(0, 400), t: +l?.t || 0 })),
  };
  if (engine?.down) out.err = String(engine.down?.why || engine.down?.msg || '빗썸 연결 문제').slice(0, 200);
  return scrub(out, STATUS_CRED.map(k => cfg[k]));
}

// ── 주문·회의가 도는 중이 아니면 true (서버 새로고침 전에 확인)
export function srvIdle(engine) {
  try { return !engine.busy && !engine.settling && !engine.closing?.size && !engine.sellBusy?.size && !engine.broker?.busy?.() && !engine.gapBusy && !(engine.buyN > 0) && !engine.waitIn && !engine.fastBusy; } catch { return false; }
}

// ── 지난 근무 상태 저장·되살리기
export function runOf(engine) { return { run: !!engine.timer, auto: !!engine.st?.auto?.on, kill: !!engine.st?.kill, at: Date.now() }; }
export function saveRun(engine, ls) { try { const l = lsOf(ls); if (!l) return; const r = runOf(engine), o = loadRun(l); if (o && o.run === r.run && o.auto === r.auto && o.kill === r.kill) return; l.setItem(SRV_RUN_KEY, JSON.stringify(r)); } catch { /* 그대로 */ } }
export function loadRun(ls) { try { const o = JSON.parse(lsOf(ls)?.getItem(SRV_RUN_KEY) || 'null'); return o && typeof o === 'object' ? { run: !!o.run, auto: !!o.auto, kill: !!o.kill } : null; } catch { return null; } }
export function leaseHeld(ls, now = Date.now()) { try { const t = +lsOf(ls)?.getItem(SRV_LEASE_KEY); return t > 0 && now - t < LEASE_HOLD_MS; } catch { return false; } }
// 켤 때: 새 매수 멈춤 → 오토 → 근무 순서로 맞춤
//  폰이 최근에 실전 매매 중이었으면(pt.srvLease) 새 매수 멈춤으로 켜고 오토는 안 켬 (두 곳에서 사지 않게 · 보유 감시는 함)
export function restoreRun(engine, ls, { start = () => engine.start(), log = () => {}, now = Date.now() } = {}) {
  let r = loadRun(ls); if (!r) return null;
  if (leaseHeld(ls, now) && engine.cfg?.mode === 'live') {
    r = { ...r, kill: true, auto: false };
    log('☁️ 폰이 실전 매매 중이라 서버는 새 매수 멈춤으로 켭니다');
  }
  try { if (!!engine.st.kill !== r.kill) engine.toggleKill(); } catch { /* 그대로 */ }
  if (r.auto && !engine.st.auto?.on && !r.kill) { try { autoOn(engine); } catch (e) { log(`☁️ 오토를 못 되살림: ${e.message}`); } }
  if (r.run && !engine.timer) start();
  return r;
}
function autoOn(engine) { engine.startAuto({ coins: [], maxBuys: null, untilMs: null, minConf: engine.cfg.minConfidence, sellAtEnd: false }); }

// ── 서버 페이지 안 고리 (main.js 가 엔진과 함께 만듦)
export function makeSrvHost({ engine, S, ls, lease = null, sync = null, ver = () => '', logs = () => [], trades = () => [], desk = () => null, start = () => engine.start(), stop = () => engine.stop(), render = () => {}, reload = () => globalThis.location?.reload?.(), log = () => {} } = {}) {
  const host = isSrvHost(ls);
  // 🔁 v227 넘기기 전 새 매수 멈춤은 엔진 표시(drainHold)로만 (저장 안 함 → st.kill 이 폰으로 가지 않음)
  const save = () => { if (host && !engine.drainHold) saveRun(engine, ls); };
  let tookOver = false, legacyT = null;
  // 엔진이 한 번 돌 때마다 ptBeat
  if (engine && !engine.__beat) {
    const t0 = engine.tick.bind(engine);
    engine.tick = async (...a) => { try { return await t0(...a); } finally { globalThis.ptBeat = Date.now(); } };
    engine.__beat = true;
  }
  const restart = () => { const on = !!engine.timer; stop(); engine.reload(); if (on) start(); };
  const api = {
    proto: 1, // 🔁 v227 서버 프로그램이 이어 매매 고리가 있는지 봄
    status: () => { const j = srvStatus(engine, { ver: ver(), logs: logs(), trades: trades(), desk: (() => { try { return desk(); } catch { return null; } })() }); if (lease) { const v = lease.view(); j.lease = { holder: v.holder, epoch: v.epoch, phase: v.phase, me: !!v.me, canOrder: !!v.canOrder }; } return j; },
    idle: () => srvIdle(engine),
    // 🔁 v227 서버 프로그램 → 앱: 지금 매매 주인 (주인이 아니면 보기만 · 주문 안 함)
    lease(arg = {}) {
      if (!lease) return { ok: false, msg: '이어 매매 고리 없음' };
      const r = lease.serverLease(arg);
      // 예전 서버 프로그램 대비: 주인이 됐는데 takeover 가 안 오면 지난 근무 상태로 (5초 뒤)
      if (r.me && !tookOver && !legacyT) legacyT = setTimeout(() => { legacyT = null; if (!tookOver && lease.holding) { try { restoreRun(engine, ls, { start, log }); } catch { /* 그대로 */ } } }, 5000);
      if (!r.me) { engine.drainHold = false; tookOver = false; }
      render();
      return r;
    },
    // 보낼 기록 (주인일 때만) · syncAck 로 확정
    async syncTake({ max, all = false, only = null } = {}) {
      if (!sync || !lease?.holding) return { ok: false, items: [], more: false, msg: '주인 아님' };
      const r = await sync.take({ epoch: lease.L.epoch, all, force: all, ...(max > 0 ? { max } : {}), ...(Array.isArray(only) && only.length ? { only: only.filter(k => typeof k === 'string').slice(0, 50) } : {}) });
      return { ok: true, items: r.items, more: r.more, epoch: lease.L.epoch };
    },
    syncAck(acked = {}, need = []) { if (!sync) return { ok: false }; sync.ack(acked || {}, Array.isArray(need) ? need : []); return { ok: true }; },
    syncUnsent() { sync?.unsent?.(); return { ok: true }; },
    // 받은 기록 넣기 (주인이 아닐 때 · 넘겨받기 직전) → 넣은 rev
    //  서버 프로그램은 { items, upto } 로 부름 (배열만 줘도 됨) · 못 맞춘 기록은 need → 서버 프로그램이 통째로 다시 줌
    syncImport(arg = {}, opt = {}) {
      if (!sync) return { ok: false, rev: 0, need: [] };
      const items = Array.isArray(arg) ? arg : Array.isArray(arg?.items) ? arg.items : [];
      const o = Array.isArray(arg) ? (opt || {}) : { upto: arg?.upto ?? null };
      if (!Array.isArray(arg) && typeof arg?.gen === 'string') sync.mirrorGen?.(arg.gen); // 🔁 v227 검사: 거울이 새로 시작했으면 처음부터 받음
      if (lease?.holding) return { ok: false, rev: sync.pulledRev, need: [], msg: '주인은 받지 않음' };
      if (!items.length) return { ok: true, rev: sync.pulledRev, need: [] };
      const r = sync.importItems(items, o);
      return { ok: true, rev: r.rev, need: r.needKey ? [r.needKey] : [], needFull: !!r.needFull, applied: r.applied };
    },
    get importedRev() { return sync?.pulledRev || 0; },
    takeover(arg = {}) {
      if (!lease?.holding) return { ok: false, msg: '주인이 아님' };
      tookOver = true; if (legacyT) { clearTimeout(legacyT); legacyT = null; }
      // 🔁 v227 반복 검사 3: 'taking' 동안엔 주문 못 함 → 펜스 기록을 넣는 engine.takeover 와 같은 실행 안에서 held (그사이 끼는 주문 흐름 없음 · 저장도 막히지 않게 먼저)
      const ph = lease.L.phase;
      try { lease.tookOver?.(); const r = engine.takeover(arg || {}); render(); return r; } catch (e) { if (ph === 'taking') { lease.L.phase = 'taking'; lease.apply(); } return { ok: false, msg: redact(String(e?.message || e)).slice(0, 200) }; }
    },
    // 넘기기 직전: 주문 멈춤 (보기만) → 지금 주문·회의가 없으면 true
    freeze() { if (!lease) return srvIdle(engine); const idle = lease.freeze(); render(); return idle; },
    async cmd(name, arg) {
      try {
        const st = engine.st;
        if (name === 'start' || name === 'resume' || (name === 'auto' && !(arg && typeof arg === 'object' && arg.on === false))) lease?.clearOffHold?.(); // 🔁 v227 검사: 펜스를 끈 뒤 대표님이 서버 근무를 다시 켬
        switch (name) {
          case 'start': if (engine.timer) return { ok: true, msg: '이미 근무 중' }; start(); log('☁️ 서버 근무 시작'); break;
          case 'stop': if (!engine.timer) return { ok: true, msg: '이미 근무 꺼짐' }; stop(); log('☁️ 서버 근무 멈춤 (보유 감시도 멈춤)'); break;
          case 'auto': {
            const want = arg && typeof arg === 'object' && 'on' in arg ? !!arg.on : typeof arg === 'boolean' ? arg : !st.auto?.on;
            if (want && !st.auto?.on) { autoOn(engine); if (!engine.timer) start(); }
            else if (!want && st.auto?.on) engine.stopAuto('대표님이 멈춤 (☁️ 서버)');
            break;
          }
          case 'pause': if (!st.kill) engine.toggleKill(); break;
          case 'resume': if (st.kill) engine.toggleKill(); break;
          // 서버 프로그램만 씀: 넘기기·다시 열기 전에 새 매수 막기 (🔁 v227 엔진 표시만 · 저장 안 함 → st.kill 그대로)
          case 'drain': engine.drainHold = true; return { ok: true, msg: '새 매수 막음' };
          case 'undrain': if (!engine.drainHold) return { ok: true, msg: '그대로' }; engine.drainHold = false; return { ok: true, msg: '원래대로' };
          case 'scope': engine.srvNoBuy = !(arg === 'full' || arg?.scope === 'full') || !!engine.srvNoRun; return { ok: true, msg: engine.srvNoBuy ? '손절·매도만' : '전부' };
          case 'reload': setTimeout(function wait(n = 0) { if (api.idle() || n > 60) reload(); else setTimeout(() => wait(n + 1), 1000); }, 300); save(); return { ok: true, msg: '새로고침할게요' };
          case 'settings': {
            const inc = stripPush(arg);
            if (!Object.keys(inc).length) return { ok: false, msg: '보낼 설정이 없어요' };
            const c = { ...S.settings(), ...inc };
            if (c.mode !== engine.cfg.mode && st.positions?.length) return { ok: false, msg: '보유 코인이 있어 가상↔실전은 못 바꿔요' };
            if (c.mode !== engine.cfg.mode && st.auto?.on) return { ok: false, msg: '오토를 멈춘 뒤 가상↔실전을 바꿔요' };
            if (c.mode === 'live' && !c.bithumbKey) return { ok: false, msg: '서버에 빗썸 키가 없어요' };
            S.saveSettings(c); restart();
            log(`☁️ 폰에서 설정 ${Object.keys(inc).length}칸 받음`);
            break;
          }
          default: return { ok: false, msg: '모르는 명령' };
        }
        save(); render();
        return { ok: true, msg: '됐어요' };
      } catch (e) { return { ok: false, msg: redact(String(e?.message || e)).slice(0, 200) }; }
    },
    // 키 칸만 받아 저장 → 엔진 설정 다시 읽기 (값은 돌려주지 않음)
    secrets(obj) {
      if (!obj || typeof obj !== 'object') return { ok: false, msg: '받은 키가 없어요', n: 0 };
      const c = S.settings(); let n = 0, ch = 0;
      const put = (k, v) => { n++; if (c[k] !== v) { c[k] = v; ch++; } };
      for (const k of SECRET_KEYS) if (typeof obj[k] === 'string' && obj[k].length <= 500) put(k, obj[k].trim());
      // 서버 프로그램이 같은 서버의 고정 IP 도 넘김 (서버 안의 앱도 이 서버를 거쳐 빗썸에 주문)
      if (host && typeof obj.relayIP === 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(obj.relayIP.trim())) put('relayIP', obj.relayIP.trim());
      if (!n) return { ok: false, msg: '받은 키가 없어요', n: 0 };
      // 바뀐 게 없으면 엔진을 건드리지 않음 (주문 중에 멈췄다 켜지 않게)
      if (ch) { S.saveSettings(c); restart(); render(); }
      return { ok: true, msg: ch ? `키 ${n}개 저장` : '키 그대로', n };
    },
  };
  return { api, host, save };
}
