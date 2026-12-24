// 🔁 v227 폰 ⇄ 서버 이어 매매: 매매 주인(lease) + 주문 막기(fence) + 기록 맞추기
//  · 서버가 설치되면(전달 서버 /pt/fence = 'on') 주문·취소는 매매 주인만 (전달 서버가 주인 번호(epoch)를 보고 막음)
//  · 폰이 보이는 동안: 폰이 매매 (10초마다 '살아 있음' + 바뀐 기록 보냄) · 폰이 60초 조용하면 서버가 넘겨받음
//  · 폰이 돌아오면: 서버가 새 매수를 멈추고 주문이 끝나길 기다림 → 기록 보냄 → 폰이 받아 넣은 뒤 매매
//  · 서버가 없으면(off · 주소 없음 · 예전 전달 서버) 아무것도 안 함 (v226 그대로)
//  · 주인이 아닌 쪽은 보기만 (store leaseHold → 엔진 roTick) · 텔레그램도 주인만
//  · 키·비밀번호는 보내지 않음 (기록 맞추기에서 빠짐 · 주문 머리말에는 주문 모양만)
import { BithumbError, relayBase, FENCE_MSG } from './bithumb.js';
import { pushNet, pullNet, bytesOf } from './sync.js';

export const LEASE = Object.freeze({ beatMs: 10e3, deadMs: 60e3, sleepMs: 15e3, bootGraceMs: 60e3, drainMaxMs: 180e3, drainPollMs: 1e3, grantPollMs: 1e3, srvPullMs: 5e3, appImportMs: 30e3, retryDeniedMs: 60e3, fenceMs: 60e3, fenceRetryMs: 5e3, fenceTimeoutMs: 3e3, wakeTimeoutMs: 2e3, callMs: 8e3, reqMaxMs: 240e3, legacyMs: 20e3, pushSoonMs: 1500, pullMs: 30e3, reqRepostMs: 10e3, pullBackoffMs: 30e3, grantIdleMs: 45e3, srvCutMs: 180e3, beaconBytes: 48 * 1024, reqFreshMs: 30e3 });
export const LMSG = Object.freeze({
  WAIT: '☁️ 서버에서 넘겨받는 중',
  SLOW: '☁️ 서버 주문이 끝나길 기다려요',
  FAIL: '☁️ 서버가 계속 매매해요 · 잠시 뒤 다시',
  NET_CUT: '☁️ 서버 연결이 안 돼요 · 이 폰은 주문 못 해요',
  FENCED: FENCE_MSG.fenced,
  OTHER_PHONE: '📱 다른 폰이 매매 중이에요',
  OTHER_PHONE_ORD: '📱 다른 폰이 매매 중이라 이 폰 주문은 막혔어요',
  OLD_APP: FENCE_MSG.old,
  HOLD: '☁️ 서버가 매매 중 · 이 폰은 보기만 해요',
  CHECK: '☁️ 확인 중',
  ASK_TAKE: '☁️ 서버가 매매 중이에요 · 넘겨받을까요?',
  ASK_OTHER: '📱 다른 폰이 매매 중이에요 · 넘겨받을까요?',
  GIVE: '📱 다른 폰이 넘겨받아요 · 주문이 끝나면 넘겨요',
  VIEW: '☁️ 서버 보기 중이에요 · 서버에서 매매합니다',
  NOBODY: '☁️ 매매 주인을 정하는 중 · 잠시 뒤 다시', // 🧰 아무도 안 가짐 (펜스가 막 켜짐 등)
  OFF_HOLD: '☁️ 서버 확인이 꺼졌어요 · 근무를 다시 켜 주세요',
  SRV_CUT: '☁️ 서버와 3분째 연결이 안 돼요 · 손절 감시가 멈췄을 수 있어요',
  SRV_DOWN: '☁️ 서버 프로그램 꺼짐 · 매도·손절만 (새 매수 막힘)',
  POL_SYNC: p => `☁️ 다른 기기에서 서버 정책을 '${{ off: '끔', view: '보기만', handoff: '이어 매매' }[p] || p}'(으)로 바꿔 이 폰도 맞췄어요${p === 'handoff' ? '' : ' · 화면을 꺼도 서버가 이어서 매매하지 않아요'}`, // 🔁 v227 반복 검사 5
  NO_KEYS: '⚠ 서버에 빗썸 키가 없어 화면을 끄면 아무도 손절을 못 봐요 · 앱을 열어 두거나 서버에서 sudo pt-keys', // 🔁 v227 반복 검사 8
  OFF_POL: '⚠ ☁️ 서버 모드가 off 라 화면을 끄면 서버가 손절을 안 봐요 · 서버를 다시 켰으면 ⚙ ☁️ 서버 모드를 🔁 이어 매매로 바꾸세요', // 🔁 v227 반복 검사 15
  NO_TG: '⚠ 서버에 텔레그램이 없어요 → 서버가 매매하는 동안(폰이 꺼진 동안) 매매·손절 알림이 안 가요 (서버에서 sudo pt-keys)',
});
export const DEV_KEY = 'pt.devId', ME_KEY = 'pt.leaseMe', OFF_KEY = 'pt.leaseOff'; // 🔁 v227 반복 검사 12: OFF_KEY 펜스 꺼짐 때 정한 것 (보기만 · 기록 보내는 주인 번호) · 앱을 다시 켜도 그대로
export const POLICIES = ['off', 'view', 'handoff'];
export const policyOf = cfg => (POLICIES.includes(cfg?.srvMode) ? cfg.srvMode : 'off');
export const scopeOf = cfg => (cfg?.srvScope === 'exit' ? 'exit' : 'full');
// 🔁 v227 검사: 정책·범위를 바꾼 시각 (⚙ 에서 직접 바꾼 기기만 서버 값을 바꿈 · 기본값 기기가 덮어쓰지 않게) · 예전에 바꾼 적 있으면 1
export const polAtOf = cfg => (+cfg?.srvPolAt > 0 ? +cfg.srvPolAt : (policyOf(cfg) !== 'off' || scopeOf(cfg) !== 'full') ? 1 : 0);
// 🔁 v227 반복 검사 6: ⚙ 저장 때 서버 정책 · 범위는 폼을 채운 뒤 대표님이 직접 바꾼 칸만 (그사이 다른 기기에서 바뀌어 이 폰 설정이 맞춰졌으면 옛 폼 값으로 되돌리지 않음)
//  바꾼 시각은 지금 시각과 알던 시각+1 중 큰 값 (시계가 늦은 기기도 바꿀 수 있게)
export function polFromForm(c, fm, f0, t) {
  const base = f0 && POLICIES.includes(f0.mode) ? { mode: f0.mode, scope: f0.scope === 'exit' ? 'exit' : 'full' } : { mode: policyOf(c), scope: scopeOf(c) };
  const out = {};
  if (fm?.mode != null && POLICIES.includes(fm.mode) && fm.mode !== base.mode && fm.mode !== policyOf(c)) out.srvMode = fm.mode;
  if (fm?.scope != null) { const sc = fm.scope === 'exit' ? 'exit' : 'full'; if (sc !== base.scope && sc !== scopeOf(c)) out.srvScope = sc; }
  if (Object.keys(out).length) out.srvPolAt = Math.max(+t || 0, polAtOf(c) + 1);
  return out;
}
const lsOf = ls => { try { return ls || globalThis.localStorage || null; } catch { return null; } };
export function devId(ls) {
  const l = lsOf(ls);
  try { const v = l?.getItem(DEV_KEY); if (v && /^[0-9a-f]{16}$/.test(v)) return v; } catch { /* 새로 */ }
  const b = new Uint8Array(8); try { crypto.getRandomValues(b); } catch { for (let i = 0; i < 8; i++) b[i] = Math.floor(Math.random() * 256); }
  const v = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  try { l?.setItem(DEV_KEY, v); } catch { /* 메모리만 */ }
  return v;
}
const b64url = s => { const u = new TextEncoder().encode(s); let bin = ''; for (const c of u) bin += String.fromCharCode(c); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const fenced = (msg = LMSG.FENCED) => Object.assign(new BithumbError(409, msg, 'fenced'), { fence: 'local' });
// 주문 모양 (머리말 X-PT-Ord · 600바이트 아래) · 키·서명은 없음
//  s 를 맨 앞에: runner 가 꺼진 동안 Caddy 예비가 넘겨주는 중에 매도({"s":"ask")만 통과시킴
export function ordOf(body, method, params, { test = false, now = Date.now(), it = null } = {}) {
  const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
  const o = method === 'POST' ? { s: body?.side === 'ask' ? 'ask' : 'bid', m: String(body?.market || '').slice(0, 20), t: String(body?.ord_type || '').slice(0, 8), p: num(body?.price), v: num(body?.volume), ct: now }
    : { u: String(params?.uuid || '').slice(0, 64), ct: now };
  if (test) o.x = 1;
  if (typeof it === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(it)) o.i = it; // 🔁 v227 검사: 주문 기록 id (넘겨받을 때 id 로 맞춤)
  return b64url(JSON.stringify(o));
}

// side: 'phone' | 'server' (서버 안의 앱: HTTP 없음 · 서버 프로그램이 lease() 로 알려 줌)
export function makeLease({ side = 'phone', S, ls, cfg = () => ({}), sync = null, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setT = setTimeout, clrT = clearTimeout,
  idle = () => true, busy = () => false, run = () => null, hasWork = () => false, hidden = () => false,
  onChange = () => {}, onImported = () => {}, onLost = () => {}, setPolicy = null, say = () => {}, confirm = () => false, drain = () => {}, legacy = () => {} } = {}) {
  const l = lsOf(ls);
  const dev = side === 'server' ? 'srv' : devId(l);
  const L = { side, on: null, holder: 'none', epoch: 0, me: false, phase: 'held', dev, imported: false, wanting: false, net: 'ok', msg: '', drainFor: null, policy: 'off', lastOk: 0, ackRev: 0, coop: false, retryAt: 0, askedAt: 0, waitS: 0, gen: 0, offHold: false, frozen: false, cutSaid: 0, fi: null, fiEp: 0, fiDone: 0, offEp: 0, impEp: 0 };
  // 🔁 v227 검사: 주인 세대 (주인을 잃거나 다시 얻을 때 +1) · 그 전에 시작한 주문 흐름은 새 번호로 주문 못 함 (두 번 사지 않게)
  const bump = () => { L.gen++; };
  // 🔁 v227 반복 검사 9: 다른 임대(lid · 서버를 새로 깜)에서 받은 번호는 이 서버의 번호가 아님
  const persistedMe = () => { try { const o = JSON.parse(l?.getItem(ME_KEY) || 'null'); return o && o.dev === dev && !(o.lid && L.lid && o.lid !== L.lid) ? +o.epoch || 0 : 0; } catch { return 0; } };
  // 🔁 v227 반복 검사 16: 저장이 안 되면(용량 가득 등) 한 번만 알림 · 받아 넣은 번호는 메모리(L.impEp)로 판단 (저장 실패로 hb 마다 다시 받아 넣지 않게)
  const saveMe = () => { try { if (L.me && L.imported) l?.setItem(ME_KEY, JSON.stringify({ epoch: L.epoch, dev, ackRev: L.ackRev, ...(L.lid ? { lid: L.lid } : {}) })); } catch { if (!L.meSaveSaid) { L.meSaveSaid = true; try { say?.('⚠️ 폰 저장 공간에 주인 번호를 못 적었어요 · 매매는 그대로 이어가요 (앱을 다시 켜면 한 번 더 받아 넣어요)'); } catch { /* 화면만 */ } } } };
  const savedAck = () => { try { const o = JSON.parse(l?.getItem(ME_KEY) || 'null'); return o && o.dev === dev ? +o.ackRev || 0 : 0; } catch { return 0; } };
  const fenceMem = () => { try { return l?.getItem('pt.leaseOn') === '1'; } catch { return false; } };
  // 처음 값: 지난번에 서버가 켜져 있었으면 확인 전까지 주문 안 함 · 서버 앱은 서버 프로그램이 알려 줄 때까지
  L.on = side === 'server' ? null : (relayBase(cfg()?.relayIP) ? (fenceMem() ? null : false) : false);
  L.ackRev = savedAck();
  // 🔁 v227 반복 검사 12: 펜스 꺼짐 때 정한 것(보기만 offHold · 기록을 계속 보내는 주인 번호 offEp)을 앱을 다시 켜도 되살림
  //  (아니면 보기만이던 폰이 다시 켜져 주인 폰 옆에서 같이 사고 · 주인 폰은 기록 보내기를 멈춰 서버가 펜스를 켜도 못 넘겨받음)
  const readOff = () => { try { const o = JSON.parse(l?.getItem(OFF_KEY) || 'null'); return o && typeof o === 'object' && o.dev === dev ? o : null; } catch { return null; } };
  let offSig = '';
  const saveOff = () => {
    if (side !== 'phone' || L.on === null) return;
    const keep = L.on === false && (L.offHold || L.offEp > 0), sig = keep ? [L.offHold ? 1 : 0, L.offMaybe ? 1 : 0, L.offEp, L.lid || ''].join('|') : '';
    if (sig === offSig) return; offSig = sig;
    try { if (keep) l?.setItem(OFF_KEY, JSON.stringify({ dev, hold: !!L.offHold, maybe: !!(L.offHold && L.offMaybe), ep: L.offHold ? 0 : L.offEp, ...(L.lid ? { lid: L.lid } : {}) })); else l?.removeItem(OFF_KEY); } catch { /* 그대로 */ }
  };
  if (side === 'phone' && L.on === false && relayBase(cfg()?.relayIP)) {
    const o = readOff();
    if (o && typeof o.lid === 'string' && o.lid) L.lid = o.lid;
    if (o?.hold) { L.offHold = true; L.offMaybe = !!o.maybe; L.msg = LMSG.OFF_HOLD; bump(); offSig = [1, L.offMaybe ? 1 : 0, 0, L.lid || ''].join('|'); }
    else if (o && +o.ep > 0 && +o.ep === persistedMe()) { L.offEp = +o.ep; L.epoch = +o.ep; offSig = [0, 0, L.offEp, L.lid || ''].join('|'); }
    else L.coldAsk = true; // 저장된 것이 없음 (예전 버전 · 처음) → 서버 첫 답으로 정함 (hello)
  }
  let bgP = null, timers = [], loopBusy = false, syncBusy = false, reqBusy = false, legacyT = null, fenceT = null, stopped = false, soonT = null;

  // 🔁 v227 반복 검사 3: 'taking'(서버가 넘겨받는 중 · 펜스 기록을 아직 못 받음)도 주문 안 함 → takeover() 가 펜스 기록을 넣은 뒤에 held (같은 보유를 두 번 팔지 않게)
  const live = () => L.phase !== 'frozen' && L.phase !== 'taking' && !L.frozen;
  const canOrder = () => (L.on === false && (!L.offHold || !!L.offSell)) || (L.on === true && L.me && L.imported && live());
  // 보기만 이유 (store.leaseHold) · '' 이면 매매
  const holdWhy = () => {
    if (L.on === false) return L.offHold && !L.offSell ? 'lease' : '';
    if (L.on === null) return side === 'server' ? 'srv' : 'check';
    if (L.me && L.imported && live()) return '';
    if (side === 'phone' && !L.known) return 'check'; // 아직 서버 답을 못 들음 (켤 때 몇 초)
    return L.wake || L.unconf ? 'wake' : 'lease';
  };
  let lastSig = '';
  function apply() {
    saveOff();
    try { S.setLeaseHold(holdWhy()); if (S.storeIssue) S.storeIssue.leaseWho = L.on === false && L.offHold ? 'off' : L.holder === 'phone' ? 'phone' : 'server'; } catch { /* 그대로 */ } // 🔁 v227 반복 검사 7: 누가 매매 중인지 (다른 폰이면 '서버가 매매 중' 이라 하지 않게)
    const sig = [L.on, L.holder, L.epoch, L.me, L.imported, L.phase, L.msg, L.net, L.wanting, L.waitS, L.keys].join('|');
    if (sig !== lastSig) { lastSig = sig; try { onChange(view()); } catch { /* 화면만 */ } }
  }
  const view = () => ({ tg: L.tg ?? null, on: L.on, holder: L.holder, epoch: L.epoch, me: L.me, phase: L.phase, imported: L.imported, wanting: L.wanting, net: L.net, msg: L.msg, waitS: L.waitS, canOrder: canOrder(), badge: badge() });
  const noKeysRisk = () => { try { return L.keys === false && policyOf(cfg()) === 'handoff' && cfg()?.mode === 'live'; } catch { return false; } };
  // 🔁 v227 반복 검사 15: 이 폰이 주인 · 서버 모드 off · 실전 보유(남은 주문) 있음 → 화면을 끄면 아무도 손절을 안 봄 (서버 끄기·다시 시작 뒤 이어 매매로 되돌리기를 잊은 경우)
  const offPolRisk = () => { try { return side === 'phone' && L.on === true && L.me && L.imported && L.holder === 'phone' && policyOf(cfg()) === 'off' && cfg()?.mode === 'live' && !!hasWork(); } catch { return false; } };
  function badge() {
    if (L.on !== true) return '';
    if (offPolRisk() && L.msg !== LMSG.SRV_DOWN) return '📱 폰 · ☁️off';
    if (side === 'phone' && L.me && L.holder === 'phone' && noKeysRisk()) return '📱 폰 · ⚠☁️키 없음'; // 🔁 v227 반복 검사 8: 화면을 끄면 아무도 손절을 못 봄
    if (L.me && L.holder === (side === 'server' ? 'server' : 'phone')) return side === 'server' ? '☁️ 서버' : L.msg === LMSG.SRV_DOWN ? '📱 폰 · ☁️꺼짐' : '📱 폰'; // 🔁 반복 6: 서버 프로그램 꺼짐 (새 매수 막힘)
    if (L.holder === 'server') return '☁️ 서버';
    if (L.holder === 'phone') return side === 'server' ? '📱 폰' : '📱 다른 폰';
    return '—';
  }

  // ── 주문 문지기 (bithumb.setOrderGate)
  const gate = {
    get gen() { return L.gen; },
    // gen: 주문 흐름이 시작할 때의 세대 (다르면 그사이 주인이 바뀜 → 보내지 않음) · it: 주문 기록 id
    headers(body, method, path, { params = null, test = false, gen = null, it = null } = {}) {
      if (gen != null && gen !== L.gen) throw fenced(LMSG.FENCED);
      if (L.on === false) {
        // 🔁 v227 반복 검사 12: 서버 프로그램이 꺼져 주인을 확인할 수 없음 (켤 때 보기만) → 매도·손절·취소만 (새 매수는 막음 · 손절이 비지 않게)
        if (L.offHold && L.offSell && (method !== 'POST' || body?.side === 'ask')) return {};
        if (L.offHold) throw fenced(L.offSell ? LMSG.SRV_DOWN : LMSG.OFF_HOLD);
        return {};
      }
      if (L.on === null) throw fenced(LMSG.CHECK);
      if (!canOrder()) {
        // 🧰 아무도 안 가짐: '서버가 매매 중' 이 아님 · 바로 받으러 감 (off 정책도 근무·보유가 있으면)
        if (side === 'phone' && L.holder === 'none' && !L.me) { setT(() => { try { maybeRequest(); } catch { /* 그대로 */ } }, 0); throw fenced(!L.known ? LMSG.CHECK : policyOf(cfg()) === 'view' ? LMSG.VIEW : LMSG.NOBODY); }
        throw fenced(L.holder === 'none' ? LMSG.NOBODY : L.holder === 'phone' && !L.me ? LMSG.OTHER_PHONE_ORD : LMSG.FENCED); // 🔁 v227 반복 검사 7: 다른 폰이 주인이면 그대로 말함
      }
      const sideH = method === 'POST' ? (body?.side === 'ask' ? 'ask' : 'bid') : 'del'; // 🔁 v227 검사: 예비 확인(runner 꺼짐)은 매도·취소만 통과
      return { 'x-pt-owner': side === 'server' ? 'server' : 'phone', 'x-pt-epoch': String(L.epoch), 'x-pt-dev': dev, 'x-pt-side': sideH, 'x-pt-ord': ordOf(body, method, params, { test, now: now(), it }) };
    },
    onFenced(name, info = null) {
      // 🔁 v227 반복 검사 2: runner 가 멈춘 동안 Caddy 예비가 가진 쪽의 매수를 막음 (pt_nobuy) → 그 주문만 안 됨 · 주인은 그대로 (매도·손절은 예비로 계속)
      if (name === 'pt_nobuy') { apply(); return; }
      if (name === 'pt_old') { L.msg = LMSG.OLD_APP; L.on = true; }
      if (name === 'pt_fenced' || name === 'pt_frozen' || name === 'pt_old' || name === 'pt_fence_err') {
        // 🔁 v227 반복 검사 2: 번호가 없는 pt_fenced 는 Caddy 예비의 답 (runner 가 아님 · 그 주문만 안 됨) → 주인을 놓지 않음
        //  주인은 runner 가 번호와 함께 아니라고 할 때만 놓음 (runner 409 · hb · lease()) → runner 는 가진 줄 아는데 아무도 손절을 안 보는 일이 없게
        const fb = name === 'pt_fenced' && !Number.isFinite(+(info?.epoch ?? NaN));
        if (name !== 'pt_fence_err' && !fb) { bump(); if (L.me || L.imported) lost(LMSG.FENCED); else { L.msg ||= LMSG.FENCED; apply(); } } // 🔁 v227 검사: 주인 표시·onLost 도 정리
        else apply();
        if (side === 'phone') { checkFence().catch(() => {}); beat().catch(() => {}); }
      }
    },
  };

  // ── HTTP (폰만)
  const base = () => relayBase(cfg()?.relayIP);
  async function call(path, { method = 'GET', body, timeoutMs = LEASE.callMs, keepalive = false, headers = {} } = {}) {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 가 없어요');
    const h = { 'x-relay-key': String(cfg()?.relayKey || ''), ...headers };
    if (body !== undefined) h['content-type'] = 'application/json';
    const init = { method, headers: h, cache: 'no-store', ...(body !== undefined ? { body: JSON.stringify(body) } : {}), ...(keepalive ? { keepalive: true } : {}) };
    if (!keepalive && typeof AbortSignal?.timeout === 'function') init.signal = AbortSignal.timeout(timeoutMs);
    const r = await fetchImpl(`${b}/srv/${path}`, init);
    let j = null; try { j = await r.json(); } catch { j = null; }
    return { status: r.status, j };
  }
  const netOk = () => { L.net = 'ok'; L.lastOk = now(); if (L.msg === LMSG.NET_CUT || L.msg === LMSG.SRV_CUT || L.msg === LMSG.SRV_DOWN) L.msg = ''; };
  const netBad = () => {
    L.net = 'cut'; if (!canOrder()) L.msg = LMSG.NET_CUT;
    // 🔁 v227 검사: 서버가 매매 주인인데 서버와 오래 연결이 안 됨 → 대표님께 (한 번 · 10분마다)
    if (side === 'phone' && L.on === true && L.holder === 'server' && L.lastOk && now() - L.lastOk > LEASE.srvCutMs) { L.msg = LMSG.SRV_CUT; if (now() - L.cutSaid > 600e3) { L.cutSaid = now(); try { say?.(LMSG.SRV_CUT); } catch { /* 화면만 */ } } }
    apply();
  };

  // 전달 서버가 주인 확인을 하나 ('on' · 'off' · 404 예전 전달 서버 = 끔) · 연결이 안 되면 지난 값 그대로
  async function checkFence() {
    if (side === 'server' && L.leased) return true;
    const b = base();
    if (!b) { if (side === 'phone') setOn(false); return L.on; }
    try {
      const opt = { headers: { 'x-relay-key': String(cfg()?.relayKey || '') }, cache: 'no-store' };
      if (typeof AbortSignal?.timeout === 'function') opt.signal = AbortSignal.timeout(LEASE.fenceTimeoutMs);
      const r = await fetchImpl(`${b}/pt/fence`, opt);
      const t = String(await r.text().catch(() => '')).trim();
      if (r.status === 200 && t === 'on') setOn(true);
      else if ((r.status === 200 && t === 'off') || r.status === 404 || r.status === 403) { setOn(false); if (r.status === 200) hello(); }
    } catch { /* 지난 값 그대로 */ }
    return L.on;
  }
  function setOn(v, { mine = null } = {}) {
    if (L.on === v) {
      if (v === false && mine === true && L.offMaybe && L.offHold) { L.offHold = false; L.offMaybe = false; L.offSell = false; L.msg = ''; L.offEp = L.epoch > 0 ? L.epoch : persistedMe(); if (L.offEp > 0) L.epoch = Math.max(L.epoch, L.offEp); apply(); }
      else if (v === false && mine === false) { const s0 = L.offSell; L.offMaybe = false; L.offEp = 0; L.offSell = false; if (s0 && L.offHold) { bump(); L.msg = LMSG.OFF_HOLD; } apply(); } // 🔁 v227 반복 검사 11: 서버가 이 폰이 주인이 아니라고 함 → 기록 보내기도 그만
      return;
    }
    const was = L.on, held = mine ?? (L.me && L.imported), memOn = fenceMem(), memMe = persistedMe() > 0;
    // 🔁 v227 반복 검사 3: 깨어나는 중(wake · unconf)에 서버 답 없이 펜스 꺼짐을 봄 → 일단 보기만 · 서버 임대를 물어 이 폰이면 풀음 (hello)
    //  🔁 v227 반복 검사 11: 켤 때(was null) 저장된 주인 번호(ME_KEY)도 믿지 않음 (아이폰이 앱을 꺼서 lost() 를 못 해 남은 옛 번호일 수 있음 · 그사이 다른 폰이 받았으면 두 폰이 같이 삼)
    //   → 일단 보기만 · 서버 답(hello)이 '이 폰 · 같은 번호'일 때만 풂 · 답이 없으면 근무를 다시 켤 때까지 보기만
    const cold = mine == null && side === 'phone' && was === null && memOn && memMe;
    const maybe = (mine == null && side === 'phone' && !held && (L.wake || L.unconf) && L.me && L.epoch > 0 && persistedMe() === L.epoch) || cold;
    L.on = v;
    try { l?.setItem('pt.leaseOn', v ? '1' : '0'); } catch { /* 그대로 */ }
    // 🔁 v227 검사: 펜스가 켜져 있다가 꺼짐 (급할 때 끔): 매매 주인이 아니던 쪽은 보기만 (근무를 다시 켤 때까지) → 두 곳이 같이 사지 않게
    if (v === false) {
      const ep = L.epoch > 0 ? L.epoch : persistedMe();
      L.offHold = side === 'phone' && ((was === true && !held) || (was === null && memOn && (mine == null ? true : !held))); L.offMaybe = L.offHold && maybe; if (L.offHold) bump(); L.me = false; L.imported = false; L.msg = L.offHold ? LMSG.OFF_HOLD : '';
      // 🔁 v227 반복 검사 11: 펜스가 꺼져도 매매 주인이던 폰은 그 번호로 기록을 계속 보냄 (펜스를 다시 켤 때 서버가 옛 거울로 넘겨받지 않게)
      L.offEp = side === 'phone' && !L.offHold && held && ep > 0 ? ep : 0;
    } else { L.offHold = false; L.offMaybe = false; L.offEp = 0; }
    L.offSell = false; L.coldAsk = false;
    apply();
    if (v === true && side === 'phone') beat().catch(() => {});
    if (v === false && side === 'server') armLegacy();
    if (v === false && L.offMaybe) hello(true);
  }
  // 🧰 펜스 꺼짐인 v227 서버: 1분에 한 번 '나 v227 폰이에요' (서버 설치가 이걸 본 뒤에만 펜스를 켬) · 답은 안 봄
  let helloAt = 0;
  function hello(force = false) {
    if (side !== 'phone' || stopped || (!force && now() - helloAt < (L.offSell ? LEASE.fenceRetryMs : LEASE.fenceMs) - (L.offSell ? 0 : 5e3))) return; // 🔁 v227 반복 검사 13: 매도·손절만(offSell) 하는 동안은 5초마다 (서버 프로그램이 다시 켜져 서버 앱이 매매를 시작하면 바로 내려놓게)
    helloAt = now();
    // 🔁 v227 반복 검사 3: 깨어나는 중 펜스 꺼짐을 봐서 일단 보기만이면 답(임대)으로 이 폰이 주인이었는지 확인
    try {
      call('lease/hb', { method: 'POST', body: hbBody(), timeoutMs: LEASE.fenceTimeoutMs }).then(r => {
        if (L.on !== false) return;
        if (L.coldAsk && r?.status === 200 && r.j?.on === false) { L.coldAsk = false; coldOff(r.j); return; }
        if ((L.offMaybe || L.offEp > 0) && r?.status === 200 && r.j?.on === false) { takeInfo(r.j); return; }
        // 🔁 v227 반복 검사 12: 켤 때 보기만(저장된 주인 번호가 있음)인데 서버 프로그램이 꺼짐 (README 끄기 순서: runner 끔 → pt-fence off) → 매도·손절만 (새 매수 막음)
        if (L.offHold && L.offMaybe && !L.offSell && srvDown(r) && persistedMe() > 0) { L.offSell = true; L.msg = LMSG.SRV_DOWN; bump(); apply(); try { say?.('☁️ 서버 프로그램이 꺼져 주인을 확인 못 해요 · 이 폰은 매도·손절만 해요 (새 매수는 근무를 다시 켜면)'); } catch { /* 화면만 */ } }
      }).catch(() => {});
    } catch { /* 그대로 */ }
  }
  // 🔁 v227 반복 검사 12: 펜스 꺼짐 · 저장된 것 없이 켬 → 서버 첫 답으로 정함
  //  이 폰이 주인(같은 번호) → 기록을 계속 보냄 · 다른 폰이나 서버가 주인 → 보기만 (근무를 다시 켤 때까지 · 두 곳이 같이 사지 않게)
  function coldOff(j) {
    if (side !== 'phone' || L.on !== false || L.offHold || L.offEp > 0 || !j || typeof j !== 'object') return;
    if (typeof j.lid === 'string' && j.lid && L.lid && j.lid !== L.lid) return;
    const ep = +j.epoch;
    if (j.holder === 'phone' && j.me === true && ep > 0 && ep === persistedMe()) { L.offEp = ep; L.epoch = Math.max(L.epoch, ep); if (typeof j.lid === 'string' && j.lid) L.lid = j.lid; apply(); return; }
    if ((j.holder === 'phone' && j.me !== true) || j.holder === 'server') { L.offHold = true; L.offMaybe = false; L.msg = LMSG.OFF_HOLD; bump(); apply(); }
  }
  // 서버 앱: 서버가 꺼져 있고(fence off) 서버 프로그램이 lease 를 안 부르면 v226 그대로
  function armLegacy() {
    if (legacyT || L.leased) return;
    legacyT = setT(() => { legacyT = null; if (!L.leased && L.on === false) { try { legacy(); } catch { /* 그대로 */ } } }, LEASE.legacyMs);
  }

  // 🔁 v227 반복 검사 4: Caddy 는 닿는데 서버 프로그램(runner)만 꺼짐 (/srv/* → 502 'srv down', JSON 아님)
  //  이 폰이 주인이었으면(같은 번호를 받아 넣음) 주인 그대로 → 매도·손절·취소는 Caddy 예비가 표시 파일로 판단 (새 매수는 예비가 막음 pt_nobuy)
  //  그사이 서버가 넘겨받았으면 이 폰 표시 파일이 없어 예비가 막음 (pt_fenced · 번호 없음) → 두 번 팔지 않음
  const srvDown = r => !!r && r.status >= 502 && r.status <= 504 && (!r.j || typeof r.j !== 'object');
  function keepOnSrvDown() {
    // 🔁 v227 반복 검사 14: 앱을 새로 켰는데(iOS 가 끈 뒤 · 아직 서버 답을 못 들음) 서버 프로그램이 꺼져 있음 → 저장된 주인 번호(받아 넣었던 것)로 주인 그대로
    //  두 번 주문 걱정 없음: Caddy 예비가 표시 파일(phone-번호-기기)로 판단 · 그사이 다른 쪽이 가졌으면 표시가 없어 막힘 · 새 매수는 예비가 막음 (pt_nobuy)
    //  서버 프로그램이 돌아오면 첫 hb·lease 답으로 확인 (아니면 lost)
    if (side === 'phone' && L.on === true && !L.me && !L.imported && !L.known && !L.wanting && !reqBusy) {
      const ep = persistedMe();
      if (ep > 0 && !(L.epoch > ep)) { L.me = true; L.epoch = ep; L.holder = 'phone'; bump(); }
    }
    if (side !== 'phone' || L.on !== true || L.imported || !L.me || !(L.epoch > 0) || persistedMe() !== L.epoch) return;
    L.imported = true; L.impEp = L.epoch; L.unconf = false; L.msg = LMSG.SRV_DOWN; apply();
  }
  // ── 살아 있음 (폰 · 10초마다)
  const syncInfo = () => { try { return sync?.hbInfo?.() || {}; } catch { return {}; } };
  const hbBody = () => {
    const r = run() || {}, c = cfg() || {};
    return { dev, epoch: L.epoch, visible: !hidden(), run: !!r.run, auto: !!r.auto, kill: !!r.kill, idle: !!idle(), busy: !!busy(), ready: !!(L.me && L.imported) || (L.on === false && L.offEp > 0), mode: c.mode || 'dry', policy: policyOf(c), scope: scopeOf(c), polAt: polAtOf(c), rev: sync?.pulledRev || 0, ver: 1, proto: 1, work: (() => { try { return !!hasWork(); } catch { return false; } })(), ct: now(), ...(L.lid ? { lid: L.lid } : {}), ...syncInfo() }; // 🔁 v227 반복 검사 11: 거울 세대·받은 보유 기록 번호 (스냅샷 되살림을 서버가 알게) // 🔁 v227 반복 검사 10: lid (스냅샷 되살림 → 서버가 번호를 폰보다 크게)
  };
  function takeInfo(j) {
    if (!j || typeof j !== 'object') return;
    L.known = true;
    const heldPre = L.me && L.imported;
    // 🔁 v227 반복 검사 9: 서버 임대가 새로 시작됨 (서버를 새로 깔거나 기록을 지움 · 번호가 0부터) → 옛 큰 번호·펜스 기록 표시를 버리고 주인을 내려놓음
    //  (아니면 폰이 옛 번호로 남아 모든 주문·기록이 막히고 · 서버는 폰이 살아 있어 넘겨받지도 않음 → 손절 공백)
    if (side === 'phone' && typeof j.lid === 'string' && j.lid) {
      if (L.lid && j.lid !== L.lid) {
        L.lid = j.lid; L.epoch = 0; L.fi = null; L.fiEp = 0; L.fiDone = 0; L.lidReset = true;
        try { l?.removeItem(ME_KEY); } catch { /* 그대로 */ }
        if (L.me || L.imported || L.unconf) lost();
      }
      L.lid = j.lid;
    }
    // 🔁 v227 검사: 서버가 펜스 꺼짐이라고 알려 줌 · 🔁 반복 3: 서버 임대가 이 폰(같은 번호)이면 이 폰이 매매 주인이었음 (깨어나는 중 imported 를 잠깐 내려도 · 서버 앱은 이때 보기만)
    //  🔁 v227 반복 검사 11: 새로 깐 서버(임대 이름이 바뀜 · 아직 아무도 안 가짐)에서 펜스 꺼짐 = 다른 기기가 가지던 펜스를 끈 게 아님 → 주인이던 이 폰은 v226 처럼 계속 (손절 매도가 막히지 않게)
    if (side === 'phone' && j.on === false && L.lidReset && heldPre && j.holder !== 'phone') { setOn(false, { mine: true }); return; }
    //  🔁 v227 반복 검사 11: 켤 때(번호를 아직 모름)는 저장된 주인 번호로 확인
    if (side === 'phone' && j.on === false) { const ep = L.epoch > 0 ? L.epoch : persistedMe(); setOn(false, { mine: j.me === true && j.holder === 'phone' && ep > 0 && +j.epoch === ep && (L.me || !!L.offMaybe || L.offEp > 0) }); return; }
    // 🔁 v227 반복 검사 3: 서버에 텔레그램이 없음 → 이어 매매·끔 정책에서도 한 번 알림 (서버가 매매하는 동안 매매·손절 알림이 안 감)
    // 🔁 v227 반복 검사 8: 서버에 빗썸 키가 없음 → '이어 매매' 실전이어도 화면을 끄면 서버가 못 맡음 → 한 번 알리고 표시에도 남김
    if (side === 'phone' && typeof j.keys === 'boolean') { L.keys = j.keys; if (j.keys) L.keysSaid = false; else if (!L.keysSaid && j.on !== false && noKeysRisk()) { L.keysSaid = true; try { say?.(LMSG.NO_KEYS); } catch { /* 화면만 */ } } }
    if (side === 'phone' && typeof j.tg === 'boolean') { L.tg = j.tg; if (!j.tg && !L.tgSaid && j.on !== false) { L.tgSaid = true; try { say?.(LMSG.NO_TG); } catch { /* 화면만 */ } } }
    // 🔁 v227 반복 검사 5: 다른 기기가 ⚙ 에서 더 나중에 바꾼 서버 정책 → 이 폰 ⚙ 도 맞춤 (이 폰은 '이어 매매'인 줄 알고 잠드는데 서버는 '끔'이라 아무도 손절을 안 보는 일이 없게)
    if (side === 'phone' && typeof setPolicy === 'function' && POLICIES.includes(j.policy) && +j.polAt > polAtOf(cfg()) && +j.polAt !== L.polSeen) {
      L.polSeen = +j.polAt;
      const was = policyOf(cfg()), p = { srvMode: j.policy, srvScope: j.scope === 'exit' ? 'exit' : 'full', srvPolAt: +j.polAt };
      try { setPolicy(p); } catch { /* 다음 답에서 */ }
      if (was !== p.srvMode) { try { say?.(LMSG.POL_SYNC(p.srvMode)); } catch { /* 화면만 */ } }
    } else if (side === 'phone' && typeof setPolicy === 'function' && POLICIES.includes(j.policy) && +j.polAt > 0 && +j.polAt !== polAtOf(cfg()) && j.policy === policyOf(cfg()) && (j.scope === 'exit' ? 'exit' : 'full') === scopeOf(cfg())) {
      // 🔁 v227 반복 검사 6: 같은 정책인데 바꾼 시각만 다름 (서버가 기기 시계 대신 서버 시각으로 적음) → 서버 시각으로 맞춤 · 시계가 빠른 기기가 정책을 붙잡지 않게
      try { setPolicy({ srvPolAt: +j.polAt }); } catch { /* 다음 답에서 */ }
    }
    if (Number.isFinite(+j.epoch)) L.epoch = Math.max(L.epoch, +j.epoch);
    if (typeof j.holder === 'string') { L.holder = j.holder; L.srvDown = j.srvDown === true; } // 🔁 v227 반복 검사 4: 서버가 가졌지만 매매를 못 함 (앱 꺼짐 · 넘겨받기 실패)
    if (typeof j.phase === 'string') L.phase = j.phase;
    L.drainFor = j.drainFor ?? null;
    // 받은 임대의 펜스 기록 (그 번호에 한 번만 · 🔁 v227 합치기: 이미 받아 넣은 번호면 버림 → GET /lease 로 다시 와도 두 번 맞추지 않음)
    const fe = +j.epoch;
    if (j.me && Array.isArray(j.fenceIntents) && Number.isFinite(fe) && fe > L.fiDone && !(L.me && L.imported && fe === L.epoch)) { L.fi = j.fenceIntents.slice(0, 200); L.fiEp = fe; }
  }
  // 주인을 잃음 (서버가 넘겨받음 · 다른 폰)
  function lost(why = LMSG.HOLD) {
    const was = L.me && L.imported;
    if (L.me || L.imported) bump();
    L.me = false; L.imported = false; L.impEp = 0; L.frozen = false; L.unconf = false; L.msg = L.holder === 'phone' ? LMSG.OTHER_PHONE : why;
    try { l?.removeItem(ME_KEY); } catch { /* 그대로 */ }
    apply();
    if (was) { try { onLost(); } catch { /* 그대로 */ } }
  }
  async function beat() {
    if (side !== 'phone' || stopped) return;
    if (L.on === null) await checkFence();
    if (L.on !== true) return;
    let r;
    try { r = await call('lease/hb', { method: 'POST', body: hbBody() }); } catch { netBad(); return; }
    if (r.status !== 200 || !r.j || typeof r.j !== 'object') { if (srvDown(r)) { keepOnSrvDown(); if (side === 'phone' && L.me && L.imported) L.msg = LMSG.SRV_DOWN; } netBad(); return; } // 서버 프로그램이 잠깐 꺼짐 (502 등): 주인 그대로
    netOk();
    const j = r.j || {};
    let mine = L.epoch, was = L.me && L.imported;
    // 🔁 v227 반복 검사 15: 받아 넣은 번호보다 새 번호로 이 폰이 주인 (부여 뒤 받아 넣기 전에 앱이 꺼짐 → 서버 프로그램 꺼짐 중 옛 번호로 주인 그대로 → 돌아옴)
    //  → 조용히 새 번호로 바꾸지 않고 다시 받아 넣음 (서버가 그사이 산 코인·펜스 기록을 받아야 손절을 봄 · 옛 보유를 두 번 팔지 않게)
    //  🔁 v227 반복 검사 16: 저장된 번호(persistedMe)가 아니라 메모리에 받아 넣은 번호(L.impEp)와 비교 · 같은데 저장만 안 됐으면 다시 저장만
    const impEp = L.impEp > 0 ? L.impEp : persistedMe();
    if (j.me === true && was && +j.epoch > 0 && +j.epoch === impEp && persistedMe() !== impEp) saveMe();
    if (j.me === true && was && Number.isFinite(+j.epoch) && +j.epoch > 0 && +j.epoch !== impEp && !(typeof j.lid === 'string' && j.lid && L.lid && j.lid !== L.lid)) { L.imported = false; L.unconf = false; bump(); was = false; apply(); }
    L.lidReset = false; takeInfo(j);
    if (L.lidReset) { L.lidReset = false; mine = 0; was = false; } // 🔁 v227 반복 검사 9: 새 임대 → 이 답으로 처음부터 (주인이면 다시 받아 넣음)
    if (L.on !== true) return;
    if (j.me && was && +j.epoch === mine) {
      L.msg = ''; apply();
      if (offPolRisk() && !L.offPolSaid) { L.offPolSaid = true; try { say?.(LMSG.OFF_POL); } catch { /* 화면만 */ } } // 🔁 v227 반복 검사 15: 한 번만
      if (j.drain) coopRelease().catch(() => {});
      else if (policyOf(cfg()) === 'view' && now() >= (L.viewAt || 0)) coopRelease({ why: 'view' }).catch(() => {}); // 🔁 v227 검사: 보기만으로 바꿈 → 마지막 기록을 보내고 놓음 (서버가 바로 넘겨받음) · 🔁 반복 3: 서버가 못 맡는다고 하면 1분 뒤 다시
      return;
    }
    if (j.me && !was) { if (!reqBusy) adopt().catch(() => {}); return; } // 주인인데 아직 안 받음 (부여 직후 끊김)
    // 🔁 v227 반복 검사 5: 깨어날 때 확인을 못 해 '주인일지도'(unconf)로 남은 폰 → 서버가 아니라고 하면 내려놓음 (계속 '확인 중'에 갇혀 다시 받지 못하는 일이 없게)
    if (!j.me && (was || (L.unconf && !reqBusy))) lost();
    else apply();
    if (!j.me) maybeRequest();
  }
  // 이미 주인 (켤 때 · 부여 직후 끊김): 같은 번호면 그대로 · 다르면 받아 넣고 시작
  async function adopt() {
    if (reqBusy) return; reqBusy = true;
    try {
      const keep = persistedMe();
      L.me = true; L.unconf = false;
      if (keep && keep === L.epoch) { L.imported = true; L.impEp = L.epoch; L.msg = ''; L.fi = null; L.fiDone = Math.max(L.fiDone, L.epoch); apply(); return; } // 이 번호는 이미 받아 넣음 (펜스 기록도)
      await finishGrant();
    } finally { reqBusy = false; }
  }
  // keys: 이 기록만 먼저 (보유·설정 …) · pulledRev 는 안 올림 · 큰 기록은 나중에 (넘겨받은 뒤 바로 손절 감시)
  async function pullAll({ keys = null } = {}) {
    if (!sync) return { head: 0 };
    const ks = keys?.length ? '&keys=' + keys.map(encodeURIComponent).join(',') : '';
    return pullNet(sync, async (since, full) => { const r = await call(`sync/pull?since=${since}&dev=${dev}&max=${keys?.length ? 4194304 : 524288}${ks}${full?.length ? '&full=' + full.map(encodeURIComponent).join(',') : ''}`, { timeoutMs: LEASE.pullMs }); if (r.status !== 200 || !r.j?.ok) throw new Error(r.j?.msg || `받기 ${r.status}`); return r.j; }, keys?.length ? { only: true } : {});
  }
  const SMALL = ['state', 'settings', 'run', 'journal', 'deskSt', 'huntSt', 'lastTick', 'tgSent'];
  const wait = ms => new Promise(ok => setT(ok, ms));
  async function finishGrant() {
    // 🔁 v227 검사: 주인을 잃기 전에 시작한 주문 흐름이 끝날 때까지 (그동안 주문은 막힘 → 곧 끝남) · 그 흐름이 받아 넣은 기록 위에 쓰지 않게
    bump();
    const t0 = now();
    while (!idle() && now() - t0 < LEASE.grantIdleMs && !stopped) await wait(LEASE.drainPollMs);
    bump();
    try { await pullAll({ keys: SMALL }); } catch (e) { L.me = false; L.retryAt = now() + LEASE.pullBackoffMs; netBad(); throw e; }
    try { await S.flush?.(); } catch { /* 큰 저장소는 뒤에서 */ }
    const fi = L.fi && L.fiEp === L.epoch && L.epoch > L.fiDone ? L.fi : []; L.fi = null; L.fiDone = Math.max(L.fiDone, L.epoch); // 이 번호 것만 · 한 번만
    L.imported = true; L.impEp = L.epoch; L.wanting = false; L.msg = ''; L.waitS = 0; L.frozen = false;
    saveMe(); apply();
    try { onImported({ fenceIntents: fi }); } catch { /* 그대로 */ }
    say?.('☁️ 이 폰이 매매를 이어받았어요');
    if (hidden()) setT(() => { try { sleep(); } catch { /* 그대로 */ } }, 0); // 🔁 v227 반복 검사: 화면이 꺼진 채 받아 넣음 → 잠든다고 바로 알림 (15초 뒤 서버가)
    // 나머지(배울 기록)는 뒤에서 받음 (주인이어도 받기만 · 이 폰 줄은 합침)
    bgP = (async () => { try { await pullAll(); } catch { /* 다음 주인 받기에서 */ } })().finally(() => { bgP = null; pushSoon(0); });
  }
  // 넘겨받기 (폰): 먼저 받아 둠 → 요청 → 서버가 주문을 끝낼 때까지 기다림 → 마지막 기록 받음 → 매매
  async function request() {
    if (side !== 'phone' || reqBusy || L.on !== true || (L.me && L.imported)) return false;
    if (policyOf(cfg()) === 'view' && !orphan()) { L.msg = LMSG.VIEW; apply(); return false; }
    reqBusy = true; L.wanting = true; L.msg = LMSG.WAIT; L.waitS = 0; apply();
    const t0 = now();
    try {
      try { await pullAll({ keys: SMALL }); } catch { L.wanting = false; L.retryAt = now() + LEASE.pullBackoffMs; netBad(); return false; } // 🔁 v227 검사: 못 받으면 30초 쉼 (매번 MB 를 다시 받지 않게)
      const ask = () => call('lease/request', { method: 'POST', body: { dev, rev: sync?.pulledRev || 0, epoch: L.epoch, ...(L.lid ? { lid: L.lid } : {}), ...syncInfo() } });
      let r;
      try { r = await ask(); } catch { L.wanting = false; netBad(); return false; }
      netOk(); takeInfo(r.j);
      let st = r.j?.state;
      if (st === 'off') { setOn(false); L.wanting = false; apply(); return false; } // 🔁 v227 검사: 펜스 꺼짐
      if (st === 'view') { L.wanting = false; L.msg = LMSG.VIEW; if (policyOf(cfg()) === 'view') L.retryAt = now() + LEASE.retryDeniedMs / 4; apply(); return false; }
      if (st !== 'granted' && st !== 'draining') { L.wanting = false; L.msg = LMSG.FAIL; L.retryAt = now() + LEASE.retryDeniedMs; apply(); return false; }
      let askAt = now();
      for (;;) {
        if (st !== 'granted' && now() - askAt >= LEASE.reqRepostMs) { // 🔁 v227 검사: 10초마다 다시 부탁 (서버가 못 넘겨받았으면 바로 줄 수 있게)
          askAt = now();
          try { const r2 = await ask(); if (r2?.j) { takeInfo(r2.j); if (r2.j.state === 'granted') st = 'granted'; if (r2.j.state === 'off') { setOn(false); return false; } } } catch { /* 다음에 */ }
        }
        let g;
        try { g = await call(`lease?dev=${dev}`, { timeoutMs: 4e3 }); } catch { g = null; }
        if (g?.j) { netOk(); takeInfo(g.j); }
        if (L.on !== true) return false;
        if (g?.j?.me) break;
        if (hidden()) { L.wanting = false; L.msg = ''; sleep(); return false; } // 🔁 v227 반복 검사: 받기 전에 화면이 꺼짐 → 그만 (서버가 계속 봄 · 깨면 다시)
        const s = Math.round((now() - t0) / 1000);
        if (g?.j && !g.j.me && g.j.drainFor !== 'me' && st !== 'granted' && g.j.phase === 'held') { L.wanting = false; L.msg = LMSG.FAIL; L.retryAt = now() + LEASE.retryDeniedMs; apply(); return false; } // 서버가 못 끝냄 → 계속 서버
        if (now() - t0 > LEASE.reqMaxMs) { L.wanting = false; L.msg = LMSG.FAIL; L.retryAt = now() + LEASE.retryDeniedMs; apply(); return false; }
        L.waitS = s; L.msg = s >= 10 ? LMSG.SLOW : LMSG.WAIT; if (!g) L.net = 'cut'; apply();
        await new Promise(ok => setT(ok, LEASE.grantPollMs));
        if (stopped) return false;
      }
      L.me = true;
      await finishGrant();
      return true;
    } catch { L.wanting = false; apply(); return false; } finally { reqBusy = false; L.wanting = false; L.reqEnd = now(); apply(); } // 🔁 v227 반복 검사 8: 방금 부탁을 그만둔 때 (30초 안에 잠들면 서버에 알려 받아 둔 부탁을 버리게)
  }
  // 🔁 v227 검사: 아무도 매매 주인이 아닌데 보유·남은 주문·근무가 있음 → 정책과 상관없이 (보기만도: 서버가 못 맡으면 서버가 폰에게 줌)
  //  🔁 v227 반복 검사 4: 서버가 가졌지만 못 함(srvDown)도 주인 없음과 같음 → 보기만 정책이어도 폰이 받음 (서버가 다시 되면 보기만이 돌려줌)
  const orphan = () => { try { return (L.holder === 'none' || (L.holder === 'server' && !!L.srvDown)) && (!!hasWork() || !!run()?.run); } catch { return false; } };
  // 정책대로 넘겨받기를 시작 (보일 때만)
  function maybeRequest({ ask = false } = {}) {
    if (side !== 'phone' || L.on !== true || L.me || reqBusy || hidden()) return;
    const pol = policyOf(cfg());
    if (now() < L.retryAt) return;
    // 🔁 v227 반복 검사 3: 보기만 정책보다 먼저 (서버가 못 맡아 아무도 손절을 안 보는 일이 없게 · 서버가 맡을 수 있으면 'view' 로 답함)
    if (orphan()) { request().catch(() => {}); return; }
    if (pol === 'view') return;
    if (pol === 'handoff') {
      if (L.holder === 'phone' && L.drainFor !== 'me') { // 다른 폰 → 묻고
        if (!ask || now() - L.askedAt < 60e3) { L.msg = LMSG.OTHER_PHONE; apply(); return; }
        L.askedAt = now(); if (!confirm(LMSG.ASK_OTHER)) return;
      }
      request().catch(() => {});
      return;
    }
    // 🧰 off: 주인이 없고 할 일도 없으면 근무를 켤 때 받음 (할 일이 있으면 위에서 바로 받음)
    if (pol === 'off' && L.holder === 'none') return;
    // off: 주인 없으면 근무를 켤 때 · 서버가 매매 중이면 물어보고
    if (pol === 'off' && ask && L.holder !== 'none') {
      if (now() - L.askedAt < 60e3) return;
      L.askedAt = now();
      if (confirm(L.holder === 'phone' ? LMSG.ASK_OTHER : LMSG.ASK_TAKE)) request().catch(() => {});
    }
  }
  // 근무를 켤 때 (폰): 주인이면 바로 · 아니면 넘겨받기 → true 면 켜도 됨
  async function acquire({ ask = true } = {}) {
    if (side !== 'phone') return canOrder();
    if (L.on === null) await checkFence();
    if (L.on !== true) return true;
    if (L.me && L.imported) return true;
    const pol = policyOf(cfg());
    if (pol === 'view') { L.msg = LMSG.VIEW; apply(); return false; }
    try { const g = await call(`lease?dev=${dev}`, { timeoutMs: 4e3 }); netOk(); takeInfo(g.j); if (g.j?.me) { L.me = true; await adopt(); return L.imported; } } catch { netBad(); return false; }
    if (L.holder !== 'none' && ask && !confirm(L.holder === 'phone' ? LMSG.ASK_OTHER : LMSG.ASK_TAKE)) return false;
    return request();
  }
  // 놓기 (off 정책에서 근무를 끄고 보유·남은 주문이 없을 때) · 마지막 기록을 보낸 뒤
  async function release() {
    if (side !== 'phone' || L.on !== true || !(L.me && L.imported)) return false;
    const p = await pushAll(true);
    if (!p.ok) return false;
    try {
      const r = await call('lease/release', { method: 'POST', body: { dev, epoch: L.epoch, rev: L.ackRev } });
      if (r.status === 200 && r.j?.ok && r.j.released) { takeInfo(r.j); lost(LMSG.HOLD); L.msg = ''; apply(); return true; }
    } catch { netBad(); }
    return false;
  }
  // 다른 폰이 넘겨받기 요청 (hb 답 drain) → 새 매수 멈춤 · 주문이 끝나길 기다림 · 마지막 기록 · 놓기
  //  🔁 v227 검사: 놓기 직전엔 이 폰도 얼림 (매도·취소도 안 냄) → 마지막 기록 뒤에 생긴 매도가 빠지지 않게 · 못 놓으면 풀림
  async function coopRelease({ why = 'phone' } = {}) {
    if (L.coop) return; L.coop = true;
    if (why !== 'view' || !L.viewMsg) say?.(why === 'view' ? LMSG.VIEW : LMSG.GIVE);
    try {
      drain(true);
      const t0 = now();
      for (;;) {
        while (!idle()) { if (now() - t0 > LEASE.drainMaxMs || stopped) return; await wait(LEASE.drainPollMs); }
        L.frozen = true; apply();
        if (idle()) break;
        L.frozen = false; apply(); // 그사이 주문이 생김 → 끝나길 다시
      }
      const p = await pushAll(true);
      if (!p.ok || (sync && (sync.pending?.() > 0 || (sync.changed?.({ scan: true }) || []).some(k => SMALL.includes(k))))) return;
      // 🔁 v227 반복 검사 3: 왜 놓는지(coop) 알림 → 받을 폰이 잠들어 부탁이 거둬졌거나 · 보기만인데 서버가 못 맡으면 서버가 '놓지 마' (계속 매매)
      const r = await call('lease/release', { method: 'POST', body: { dev, epoch: L.epoch, rev: L.ackRev, coop: why } });
      if (r.status === 200 && r.j?.ok && r.j.released) { takeInfo(r.j); lost(why === 'view' ? LMSG.VIEW : LMSG.OTHER_PHONE); }
      else if (r.status === 200 && r.j?.ok && r.j.released === false && why === 'view') { L.viewAt = now() + LEASE.retryDeniedMs; if (r.j.msg && r.j.msg !== L.viewMsg) { L.viewMsg = String(r.j.msg).slice(0, 120); try { say?.(L.viewMsg); } catch { /* 화면만 */ } } }
    } catch { /* 주인 그대로 (서버가 60초 뒤 정함) */ } finally { L.frozen = false; drain(false); L.coop = false; apply(); }
  }

  // ── 기록 보내기 (주인) · 받기 (아닐 때)
  const sendAt = ep => async body => {
    const r = await call('sync/push', { method: 'POST', body: { ...body, owner: 'phone', epoch: ep, dev }, headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': String(ep), 'x-pt-dev': dev }, timeoutMs: 20e3 });
    if (r.status === 409) return { stale: true, epoch: r.j?.epoch, holder: r.j?.holder };
    if (r.status !== 200) return { ok: false, msg: `보내기 ${r.status}` };
    if (r.j?.done && Number.isFinite(+r.j?.rev)) { L.ackRev = Math.max(L.ackRev, +r.j.rev); saveMe(); }
    return r.j;
  };
  const sendPush = body => sendAt(L.epoch)(body);
  // 🔁 v227 반복 검사 11: 펜스 꺼짐인데 이 폰이 서버 임대의 주인 → 그 번호로 기록을 계속 보냄 (펜스를 다시 켜면 서버가 이 기록으로 이어받음)
  async function pushOff() {
    const ep = L.offEp; let r = { ok: true }, n = 0;
    do {
      r = await pushNet(sync, sendAt(ep), { epoch: ep });
      if (r.stale) { L.offEp = 0; return r; }
      if (!r.ok) return r;
    } while (r.more && ++n < 3);
    return r;
  }
  async function pushAll(force = false) {
    if (!sync || !(L.me && L.imported)) return { ok: false };
    let r = { ok: true }, n = 0;
    do {
      r = await pushNet(sync, sendPush, { epoch: L.epoch, all: force, force });
      if (r.stale) { takeInfo({ epoch: r.epoch, holder: r.holder }); lost(); return r; }
      if (!r.ok) { netBad(); return r; }
      netOk();
    } while (r.more && ++n < 50 && (force || n < 3));
    return r;
  }
  async function syncStep() {
    if (side === 'phone' && sync && !syncBusy && !reqBusy && L.on === false && L.offEp > 0 && !L.offHold) { syncBusy = true; try { await pushOff(); } catch { /* 다음에 */ } finally { syncBusy = false; } return; }
    if (side !== 'phone' || !sync || syncBusy || L.on !== true || reqBusy) return;
    syncBusy = true;
    if (bgP) { try { await bgP; } catch { /* 그대로 */ } } // 🔁 v227 반복 검사 4: 기다려도 hb 는 막지 않음 (10초 고리가 hb 와 기록 맞추기를 따로 돌림)
    try {
      if (L.me && L.imported && !L.coop) await pushAll(false);
      else { try { await pullAll(); netOk(); } catch { netBad(); } }
    } finally { syncBusy = false; }
  }
  function pushSoon(ms = LEASE.pushSoonMs) { if (side !== 'phone' || soonT || !(L.me && L.imported)) return; soonT = setT(() => { soonT = null; syncStep().catch(() => {}); }, ms); }

  // ── 화면이 다시 보임: 확인 전까지 주문 안 함 (2초 안 답) → 그대로 주인이면 이어서 · 아니면 정책대로
  async function wake() {
    if (side !== 'phone' || stopped) return;
    if (L.on === false) { checkFence().catch(() => {}); return; }
    if (L.on === null && (await checkFence()) !== true) return;
    const was = L.me && L.imported, mine = L.epoch;
    if (was) { L.wake = true; L.imported = false; apply(); }
    let r = null;
    try { r = await call(`lease?dev=${dev}`, { timeoutMs: LEASE.wakeTimeoutMs }); } catch { r = null; }
    L.wake = false;
    // 🔁 v227 검사: 답이 없으면 주인이라고 믿지 않음 (보기만 · 텔레그램도 쉼) → 3초 뒤 hb 가 확인하면 그대로 이어서 (같은 번호면 받아 넣지 않음)
    if (!r || r.status !== 200 || !r.j) { if (was) { L.me = true; L.unconf = true; } if (srvDown(r)) { keepOnSrvDown(); if (side === 'phone' && L.me && L.imported) L.msg = LMSG.SRV_DOWN; } netBad(); setT(() => beat().catch(() => {}), 3e3); return; }
    netOk(); takeInfo(r.j);
    if (r.j.me && +r.j.epoch === mine && was) { L.imported = true; L.me = true; L.unconf = false; L.msg = ''; apply(); return; }
    if (r.j.me) { L.me = true; await adopt(); return; }
    if (was || (L.unconf && !reqBusy)) lost(); else apply(); // 🔁 v227 반복 검사 5: 확인 못 한 주인(unconf)도 내려놓음
    maybeRequest({ ask: true });
  }
  // ── 화면이 꺼짐: '나 잠든다' (주인일 때 · 이어 매매 정책만) + 작은 기록 한 번 (믿지는 않음)
  function sleep() {
    // 🔁 v227 반복 검사 11: 펜스 꺼짐 · 이 폰이 임대 주인 → 마지막 기록을 보낸 뒤 '잠든다'(보유 기록이 다 갔음)를 알림 → 펜스를 다시 켜도 서버가 이 기록을 믿고 이어받음
    if (side === 'phone' && L.on === false && L.offEp > 0 && !L.offHold) { if (sync && !syncBusy) beacon(L.offEp, true); return; }
    if (side !== 'phone' || L.on !== true) return;
    // 🔁 v227 반복 검사: 넘겨받는 중(부탁했거나 받았지만 아직 못 받아 넣음)에 화면이 꺼짐 → 서버가 기다리지 않고 계속 보게 알림
    //  🔁 반복 검사 2: '끔' 정책에서도 (넘겨받을까요 → 받는 중에 잠금 · 아무도 손절을 안 보지 않게)
    if (!(L.me && L.imported)) {
      if (reqBusy || L.wanting || L.me || now() - (L.reqEnd || 0) < LEASE.reqFreshMs) { try { call('lease/sleep', { method: 'POST', body: { dev, epoch: L.epoch, idle: true, busy: false, pending: true }, keepalive: true }).catch(() => {}); } catch { /* 그대로 */ } }
      return;
    }
    if (policyOf(cfg()) !== 'handoff') return;
    try { call('lease/sleep', { method: 'POST', body: { dev, epoch: L.epoch, idle: !!idle(), busy: !!busy() }, keepalive: true }).catch(() => {}); } catch { /* 그대로 */ }
    if (sync && !syncBusy) beacon(L.epoch, false);
  }
  function beacon(ep, off) {
    (async () => {
      syncBusy = true;
      try {
        let { items } = await sync.take({ epoch: ep, only: ['state', 'journal', 'run', 'tgSent'] });
        if (!items.length) return;
        let body = { batch: `z${now().toString(36)}`, i: 0, n: 1, items, owner: 'phone', epoch: ep, dev };
        if (bytesOf(JSON.stringify(body)) > LEASE.beaconBytes) { // 🔁 v227 검사: 글자 수가 아니라 바이트 (한글)
          // 🔁 v227 반복 검사 5: 일지가 커서 못 보내면 보유(state)·근무(run)만이라도 (서버가 손절을 볼 수 있게 · 일지는 다음에 · 받을 때 이 폰 줄은 붙음)
          sync.unsent();
          ({ items } = await sync.take({ epoch: ep, only: ['state', 'run'] }));
          if (!items.length) return;
          body = { ...body, items };
          if (bytesOf(JSON.stringify(body)) > LEASE.beaconBytes) { sync.unsent(); return; }
        }
        const r = await call('sync/push', { method: 'POST', body, keepalive: true, headers: { 'x-pt-owner': 'phone', 'x-pt-epoch': String(ep), 'x-pt-dev': dev } });
        if (r.status === 200 && r.j?.done) sync.ack(r.j.acked || {}, r.j.need || [], r.j.hs); else { sync.unsent(); if (r.status === 409 && off) L.offEp = 0; }
      } catch { try { sync.unsent(); } catch { /* 그대로 */ } } finally {
        syncBusy = false;
        if (off && L.offEp === ep) { try { call('lease/sleep', { method: 'POST', body: { dev, epoch: ep, idle: !!idle(), busy: !!busy(), off: true, ...syncInfo() }, keepalive: true }).catch(() => {}); } catch { /* 그대로 */ } }
      }
    })();
  }

  // ── 서버 앱 (서버 프로그램이 부름)
  function serverLease(arg = {}) {
    L.leased = true; if (legacyT) { clrT(legacyT); legacyT = null; }
    if (arg.on === false) { // 펜스 꺼짐 (서버 설치 전 · 급할 때 끔): v226 그대로 · 지난 근무 상태는 한 번만 되살림
      const first = L.on !== false, held = L.me && L.imported;
      // 🔁 v227 검사: 폰이 매매 주인이었으면(또는 펜스가 켜져 있다가 꺼졌는데 서버가 주인이 아니었으면) 서버는 보기만 → 폰에서 서버 근무를 켤 때까지 (두 곳이 같이 사지 않게)
      //  🔁 v227 반복 검사 15: 펜스 꺼짐에서 대표님이 서버 근무를 켠 뒤(서버 프로그램이 me 로 알려 줌) 다시 열림 → 보기만으로 돌아가지 않음 (그 보유의 손절)
      const hold = (arg.holder === 'phone' && arg.me !== true) || (L.on === true && !held);
      if (first) { L.offHold = hold; if (hold) bump(); }
      L.on = false; L.me = false; L.imported = false; L.msg = L.offHold ? LMSG.OFF_HOLD : ''; L.phase = 'held';
      if (typeof arg.holder === 'string') L.holder = arg.holder;
      apply();
      if (first && !L.offHold) { try { legacy(); } catch { /* 그대로 */ } }
      return { ok: true, me: false, on: false, epoch: L.epoch, offHold: L.offHold };
    }
    L.on = true;
    if (Number.isFinite(+arg.epoch)) L.epoch = +arg.epoch;
    if (typeof arg.holder === 'string') L.holder = arg.holder;
    L.phase = typeof arg.phase === 'string' ? arg.phase : 'held';
    const wasMe = L.me, me = !!arg.me && L.holder === 'server';
    if (wasMe !== me) bump(); // 🔁 v227 검사: 주인이 바뀌면 세대 +1 (앞 흐름은 주문 못 함)
    L.offHold = false; L.frozen = false;
    L.me = me;
    L.imported = L.me;
    L.msg = L.me ? '' : LMSG.HOLD;
    apply();
    return { ok: true, me: L.me, epoch: L.epoch };
  }
  function freeze() { L.phase = 'frozen'; L.msg = LMSG.HOLD; apply(); return !!idle(); }
  // 🔁 v227 반복 검사 3: 서버 앱이 펜스 기록·범위를 받아 넣음 (takeover) → 그때부터 주문 (같은 실행 안에서 · 사이에 다른 주문 흐름이 끼지 않음)
  function tookOver() { if (side === 'server' && L.me && L.imported && L.phase === 'taking') { L.phase = 'held'; apply(); } }

  function start() {
    stopped = false;
    apply();
    if (side === 'phone') {
      checkFence().then(() => { if (L.on === true) beat().catch(() => {}); }).catch(() => {});
      // 🔁 v227 반복 검사 4: 살아 있음(hb)과 기록 맞추기를 떼어 놓음 → 느린 받기·보내기(최대 수십 초)가 hb 를 막아 서버가 살아 있는 폰을 '죽음'으로 보지 않게
      timers.push(setInterval(async () => {
        if (!loopBusy) { loopBusy = true; try { await beat(); } catch { /* 다음에 */ } finally { loopBusy = false; } }
        syncStep().catch(() => {});
      }, LEASE.beatMs));
      timers.push(setInterval(() => { checkFence().catch(() => {}); }, LEASE.fenceMs)); // 🔁 v227 검사: 켜져 있어도 1분마다 (급할 때 끈 것을 알게)
      fenceT = setInterval(() => { if (L.on === null) checkFence().catch(() => {}); else if (L.on === false && L.offSell) hello(); }, LEASE.fenceRetryMs); // 🔁 v227 반복 검사 13: offSell 은 5초마다 서버에 물음
      timers.push(fenceT);
    } else {
      // 서버 앱: 서버 주소(relayIP)를 받은 뒤 서버가 꺼져 있는지 봄 (꺼져 있고 서버 프로그램이 안 부르면 v226 그대로)
      timers.push(setInterval(() => { if (!L.leased && L.on !== false && base()) checkFence().catch(() => {}); }, LEASE.fenceRetryMs));
    }
  }
  function stop() { stopped = true; for (const t of timers) clearInterval(t); timers = []; if (legacyT) clrT(legacyT); legacyT = null; if (soonT) clrT(soonT); soonT = null; }
  // 서버 앱 확인용: 서버 꺼짐(fence off)이면 바로 v226
  if (side === 'server') { /* L.on 은 서버 프로그램 lease() 또는 fence 확인으로 정함 */ }

  return {
    clearOffHold() { L.coldAsk = false; if (L.offHold) { L.offHold = false; L.offMaybe = false; L.offSell = false; L.msg = ''; apply(); } }, // 대표님이 근무를 다시 켬 (펜스 꺼짐)
    L, gate, canOrder, view, start, stop, beat, wake, sleep, request, acquire, release, coopRelease, checkFence, pushAll, syncStep, pushSoon, serverLease, freeze, tookOver, apply, maybeRequest, pullAll,
    get dev() { return dev; }, get on() { return L.on; }, get holding() { return L.me && L.imported; },
  };
}
