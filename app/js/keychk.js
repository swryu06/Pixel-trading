// 🔐 v228.69 API 키 권한 자동 점검 (읽기만 · 하루 한 번 + 켤 때)
//  · 부르는 것: GET /v1/api_keys (키 목록·만료일) · GET /v1/accounts (인증·IP 허용 확인) 두 가지뿐
//  · 출금·입금 주소·이체를 만들거나 요청하는 곳은 절대 안 부름 (KC_PATHS 밖은 부르지 않음)
//  · 출금 권한은 읽기 전용 답에 권한 칸이 있을 때만 판단 · 없으면 '확인 못 함'
//  · 위험(출금 허용 · 만료 3일 안 · 인증 실패) → 실전이면 새 매수만 멈춤 (매도·손절은 그대로) · 텔레그램 한 줄
//  · 키 값(access_key)은 비교만 하고 버림 · 저장·기록·텔레그램·상태에 절대 안 넣음
import { load, save } from './store.js';
import { redact } from './redact.js';
import { tgRisk } from './notify.js';

export const KC = Object.freeze({ key: 'keyChkSt', everyMs: 24 * 3600e3, badMs: 6 * 3600e3, netMs: 30 * 60e3, firstMs: 90e3, warnD: 14, dangerD: 3, loopMs: 60e3 });
export const KC_PATHS = Object.freeze(['/v1/api_keys', '/v1/accounts']); // 이 둘 말고는 안 부름 (시험이 확인)
export const KC_WD_UNKNOWN = '출금 권한: 확인 못 함 (빗썸 키 설정에서 출금 꺼짐 확인)';
const fin = Number.isFinite;
export const kcMode = cfg => (cfg?.keyChk === 'off' ? 'off' : 'on');

// 오류 → 'ip' IP 허용 목록 · 'auth' 인증(키 틀림·만료·서명) · 'net' 연결 · 'na' 이 기능 없음 · 'other'
export function kcErrKind(e) {
  const st = +e?.status || 0, m = String(e?.message || '');
  if (e?.kind === 'network' || e?.kind === 'relay' || e?.kind === 'fenced' || st >= 500 || st === 429) return 'net';
  if (e?.kind === 'nokey') return 'nokey';
  if ((st === 401 || st === 403) && /\bip\b|allow|whitelist|허용|아이피/i.test(m)) return 'ip';
  if (st === 404 || st === 405 || /out_of_scope|not_found/i.test(m)) return 'na';
  if (st === 401 || /jwt|invalid_access_key|invalid_query_payload|expired_access_key|unauthorized|no_authorization/i.test(m)) return 'auth';
  return 'other';
}
// 만료 시각 (빗썸 expire_at · 시간대 없으면 한국 시간)
export function kcExp(v) {
  const s = String(v ?? '').trim(); if (!s) return NaN;
  const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + '+09:00');
  return fin(t) ? t : NaN;
}
// 읽기 전용 답의 권한 칸 → 'yes' 출금 허용 · 'no' 출금 없음 · '?' 모름 (칸이 없으면 모름)
export function kcWd(row) {
  if (!row || typeof row !== 'object') return '?';
  const p = row.permissions ?? row.permission ?? row.scopes ?? row.scope ?? row.authorities;
  if (p == null) return '?';
  const s = (Array.isArray(p) ? p : typeof p === 'object' ? Object.entries(p).filter(([, v]) => v === true || v === 1 || v === 'Y').map(([k]) => k) : [p]).map(x => String(x)).join(' ');
  return /withdraw|출금/i.test(s) ? 'yes' : 'no';
}
// 키 목록에서 내 키 고르기 (값은 비교만) · 못 찾으면 가장 빨리 끝나는 것 (보수적으로)
export function kcPick(list, key) {
  const a = (Array.isArray(list) ? list : []).filter(r => r && typeof r === 'object');
  if (!a.length) return null;
  const k = String(key || '').trim();
  const mine = k ? a.find(r => String(r.access_key || '').trim() === k) : null;
  const row = mine || a.slice().sort((x, y) => (kcExp(x.expire_at) || Infinity) - (kcExp(y.expire_at) || Infinity))[0];
  return { exp: kcExp(row.expire_at), wd: kcWd(row), mine: !!mine };
}

// 점검 한 번 (읽기만) → 키 값 없는 결과
export async function kcCheck(api, cfg = {}, now = Date.now()) {
  const r = { at: now, dl: null, exp: '', wd: '?', err: '', msg: '', danger: false, why: '' };
  if (!cfg.bithumbKey || !cfg.bithumbSecret || !api) { r.err = 'nokey'; return r; }
  let kErr = null, aErr = null;
  try {
    const p = kcPick(await api.apiKeys(), cfg.bithumbKey);
    if (p) { r.wd = p.wd; if (fin(p.exp)) { r.dl = Math.floor((p.exp - now) / 86400e3); r.exp = new Date(p.exp + 9 * 3600e3).toISOString().slice(0, 10); } if (!p.mine) r.pick = 'min'; }
  } catch (e) { kErr = e; r.kx = kcErrKind(e); } // 키 목록을 못 읽음 → 만료일 모름 (권한 없는 키일 수 있어 이것만으로 위험이라 안 함)
  if (r.kx !== 'net') { try { await api.accounts(); } catch (e) { aErr = e; } } // 인증·IP 는 잔고 조회(엔진도 쓰는 것)로 판단
  const fail = aErr || (r.kx === 'net' ? kErr : null);
  if (fail) { r.err = kcErrKind(fail); r.msg = redact(String(fail?.message || '')).replace(/[A-Za-z0-9_-]{24,}/g, '…').slice(0, 80); }
  const why = [];
  if (r.wd === 'yes') why.push('출금 권한이 켜져 있음');
  if (r.dl != null && r.dl <= KC.dangerD) why.push(r.dl < 0 ? '키 만료됨' : `키 만료 D-${r.dl}`);
  if (r.err === 'ip') why.push('IP 허용 목록에서 막힘');
  if (r.err === 'auth') why.push('키 인증 실패');
  r.danger = why.length > 0; r.why = why.join(' · ');
  return r;
}

export function kcLoad() { try { const v = load(KC.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const kcSave = v => { try { save(KC.key, v); } catch { /* 기록만 */ } return v; };
// 다음 점검까지 (안전 24시간 · 위험 6시간 · 연결 실패·키 없음 30분)
export const kcNext = r => (!r ? 0 : +r.at + (r.err === 'net' || r.err === 'other' || r.err === 'nokey' ? KC.netMs : r.danger ? KC.badMs : KC.everyMs));

// 위험이면 새 매수만 멈춤 (이미 멈춤이면 그대로 · toggleKill 은 뒤집기라 먼저 확인) · 실전만
export function kcApply(eng, r) {
  if (!r?.danger || !eng?.st || eng.cfg?.mode !== 'live') return false;
  if (eng.st.kill) {
    // 비우기(drain) 멈춤이면 키 점검 멈춤으로 바꿔 둠 → undrain 이 풀지 않음
    if (eng.st.killWhy?.by !== 'drain') return false;
    try { eng.st.killWhy = { ...eng.st.killWhy, by: 'keychk', auto: true, why: `🔐 키 점검: ${r.why}`.slice(0, 80), at: Date.now() }; eng.save?.(); return true; } catch { return false; }
  }
  try { eng.toggleKill({ by: 'keychk', why: `🔐 키 점검: ${r.why}`.slice(0, 80), auto: true }); return true; } catch { return false; }
}
// 텔레그램 한 줄 (같은 날 같은 이유는 한 번 · 키 값 없음)
export function kcTell(r, cfg, now = Date.now()) {
  if (!r) return '';
  const d = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  let t = '';
  if (r.danger) t = `🔐 빗썸 키 점검 위험: ${r.why}${cfg?.mode === 'live' ? ' → 새 매수 멈춤 (보유 매도·손절은 계속)' : ''}`;
  else if (r.dl != null && r.dl <= KC.warnD) t = `🔐 빗썸 API 키가 ${r.dl}일 뒤 끝나요 (${r.exp}) · 빗썸에서 새 키를 받아 서버에 넣어 주세요`;
  if (t) tgRisk(t, `kc:${d}:${r.danger ? r.why : 'exp'}`, cfg);
  return t;
}

// 📋 한 줄용 요약 (작은 숫자·글만)
export function kcSum(cfg = {}, v = kcLoad()) {
  const r = v.last; if (!r || !fin(+r.at)) return { on: kcMode(cfg) === 'on' ? 1 : 0, at: 0 };
  return { on: kcMode(cfg) === 'on' ? 1 : 0, at: +r.at, dl: r.dl == null ? null : Math.round(+r.dl), wd: ['yes', 'no'].includes(r.wd) ? r.wd : '?', err: String(r.err || ''), danger: r.danger ? 1 : 0, why: String(r.why || '').slice(0, 60) };
}
export const kcIn = x => (x && typeof x === 'object' && fin(+x.at) ? { on: x.on ? 1 : 0, at: +x.at, dl: x.dl == null || !fin(+x.dl) ? null : Math.round(+x.dl), wd: ['yes', 'no'].includes(x.wd) ? x.wd : '?', err: /^[a-z]{0,6}$/.test(String(x.err || '')) ? String(x.err || '') : '', danger: x.danger ? 1 : 0, why: String(x.why || '').slice(0, 60) } : null);
const hhmm = t => new Date(t + 9 * 3600e3).toISOString().slice(11, 16);
const ERR_KO = { ip: 'IP 막힘', auth: '인증 실패', net: '연결 안 됨 (다시 봄)', nokey: '키 없음', other: '확인 실패', na: '' };
export function kcLine(x) {
  const v = kcIn(x); if (!v) return '';
  if (!v.on) return '🔐 키 점검: 꺼짐';
  if (!v.at) return '🔐 키 점검: 아직 안 함';
  const st = v.danger ? `⚠ 위험 (${v.why})` : v.err && ERR_KO[v.err] ? ERR_KO[v.err] : '안전';
  const wd = v.wd === 'yes' ? '출금 권한: 켜짐 ⚠' : v.wd === 'no' ? '출금 권한: 없음' : KC_WD_UNKNOWN;
  return `🔐 키 점검: ${st}${v.dl != null ? ` · 만료 D-${v.dl}` : ''} · 마지막 ${hhmm(v.at)} · ${wd}`;
}
export function kcHtml(x, esc = s => String(s)) { try { const t = kcLine(x); return t ? `<p class="note">${esc(t)}</p>` : ''; } catch { return ''; } }

// 1분마다: 때가 되면 점검 → 저장 → 위험이면 멈춤 · 알림 (어떤 오류도 매매로 안 던짐)
export async function kcTick(eng, now = Date.now(), { started = true } = {}) {
  if (!eng || eng.__kcBusy || kcMode(eng.cfg) === 'off' || !started) return null;
  const v = kcLoad(), last = v.last;
  if (now - (eng.__kcT0 ||= now) < KC.firstMs) return null; // 켠 직후는 조금 기다림 (근무 되살림 뒤)
  const due = !eng.__kcRan || now >= kcNext(last); // 켤 때 한 번 + 다음 때
  if (!due) return null;
  eng.__kcBusy = true;
  try {
    const r = await kcCheck(eng.api, eng.cfg || {}, now); // eng.api 는 다시 읽을 때 바뀜 → 부를 때 읽음
    eng.__kcRan = 1;
    kcSave({ ...v, last: r });
    if (r.err !== 'nokey') {
      const paused = kcApply(eng, r);
      if (paused) { try { eng.ui?.say?.('GUARD', `🔐 빗썸 키 점검: ${r.why} → 새 매수를 멈춰요 (보유 매도·손절은 계속 · ▶ 새 매수 다시로 풀 수 있어요)`); } catch { /* 말만 */ } }
      if (!(paused && globalThis.ptSrv)) { try { kcTell(r, eng.cfg, now); } catch { /* 알림만 */ } } // 서버 페이지는 멈춤 알림(⏸ 이유)을 srvhost 가 이미 보냄
    }
    return r;
  } catch { return null; } finally { eng.__kcBusy = false; }
}
// 설치: 서버 페이지(또는 서버 없이 폰 혼자)만 · 보기만 폰은 키가 없어 안 함
export function kcInstall(eng, { on = () => true, started = () => !!eng?.timer, every = KC.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__kcOn) return false;
  eng.__kcOn = true;
  setI(() => { try { if (on() && !eng.roOn) kcTick(eng, Date.now(), { started: started() }).catch(() => {}); } catch { /* 다음 분 */ } }, every);
  return true;
}
