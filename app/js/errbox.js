// 🧯 v228.19 서버 오류함 — 대표님: "멈춘 적이 없는데 멈췄대" → 서버 페이지에서 생긴 오류·경고를 폰에서 보고 복사해 보내기
//  · 모으는 것: 창 오류·놓친 promise (errlog 고리) · console.error/warn · AI 부르기 실패(🧠) · 주문·빗썸 실패 · 리스크팀(GUARD) 경고 · 앱 시작·새로고침
//  · 최근 200줄 · 48시간 · 같은 글은 한 줄에 횟수(n)와 처음(a)·마지막(b) 시각만 더함
//  · 글은 redact(등록된 키) + scrubKeys(키처럼 생긴 값) + 설정 키 값 + 메일·긴 hex/base64·IP(서버 고정 IP 말고) 지움 → 키·비밀번호·토큰·메일은 절대 안 남음
//  · 서버 → 폰: st 'eb' (요약 · 바뀔 때만 · 최근 3줄) · 전체는 ackAudit 터널 'KRW-ZZEBL' + 쪽 번호 (서버 프로그램은 그대로 · 쪽마다 25줄 · 7KB 안)
//  · 매매 결정에는 절대 안 씀 (보기·복사만)
import { redact, scrubKeys } from './redact.js';

// 저장: 'pt.' 로 시작하지 않는 이 기계 칸 ('pt-errbox' · 'pt-ebSeen') → 백업·서버 모드 옮기기·화면용 기록·동기화 어디에도 안 들어감 (그 기계 것)
const lsOf = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const lsGet = k => { try { const r = lsOf()?.getItem(k); return r == null ? null : JSON.parse(r); } catch { return null; } };
const lsPut = (k, v) => { try { lsOf()?.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const EB = Object.freeze({ key: 'pt-errbox', seenKey: 'pt-ebSeen', max: 200, keepMs: 48 * 3600e3, dayMs: 24 * 3600e3, len: 200, saveGapMs: 5e3, top: 3, topLen: 80, pageN: 25, pageMax: 7000, pagesMax: 8, copyN: 50 });
export const EB_SEV = Object.freeze({ e: '❌', w: '⚠', i: 'ℹ' });
export const EB_SRC = Object.freeze({ js: '앱', promise: '앱', console: '콘솔', ai: 'AI', order: '주문', guard: '리스크팀', net: '시세 연결', app: '앱', start: '시작' });
let buf = null, rev = 0, lastSave = 0, saveT = null, knownIp = '', secretsFn = () => [], busy = false;
export const ebSetKnownIp = ip => { knownIp = typeof ip === 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip.trim()) ? ip.trim() : ''; };
export const ebSetSecrets = fn => { secretsFn = typeof fn === 'function' ? fn : () => []; };

// ── 글 지우기 (순수에 가깝게: 등록된 키·설정 키 값·서버 IP 만 바깥 값)
export function ebClean(t, n = EB.len) {
  let s = String(t ?? '');
  try { for (const v of secretsFn() || []) if (typeof v === 'string' && v.trim().length >= 6) s = s.split(v.trim()).join('[키 지움]'); } catch { /* 그대로 */ }
  s = scrubKeys(redact(s))
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[메일 지움]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, ip => (knownIp && ip === knownIp ? ip : '[IP 지움]'))
    .replace(/(?<![\w:])(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(?![\w:])/gi, m => (m.includes('::') || m.split(':').length >= 5 || /[a-f]/i.test(m) ? '[IP 지움]' : m)) // 🧯 v228.20 IPv6 (12:34:56 같은 시각은 그대로)
    .replace(/(chat_?id["']?\s*[:=]\s*["']?)-?\d+/gi, '$1[키 지움]') // 🧯 v228.20 텔레그램 채팅 번호 (숫자만이라 다른 무늬에 안 걸림)
    .replace(/\b(?:0x)?[0-9a-fA-F]{16,}\b/g, '[긴 값 지움]')
    .replace(/[A-Za-z0-9+/_=-]{20,}/g, m => (/\d/.test(m) && /[A-Za-z]/.test(m) ? '[긴 값 지움]' : m))
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s/)]+/gi, u => (knownIp && u.endsWith(knownIp) ? u : u.replace(/:\/\/.*/, '://…'))) // 주소의 서버 이름
    .replace(/\s+/g, ' ').trim();
  return s.slice(0, n);
}

// ── 고리
const okEnt = x => x && typeof x === 'object' && typeof x.m === 'string' && ['e', 'w', 'i'].includes(x.k) && Number.isFinite(+x.b);
export function ebList() {
  if (!buf) { const o = lsGet(EB.key); buf = Array.isArray(o?.list) ? o.list.filter(okEnt) : []; rev = Number.isFinite(+o?.rev) ? +o.rev : 0; }
  return buf;
}
export const ebRev = () => (ebList(), rev);
// 🧯 v228.20 rev 는 벽시계 쪽으로만 감 (max(rev+1, 지금)) → 저장 전에 다시 켜져도(새로고침·멈춤) 폰이 가진 rev 보다 작아지지 않음
const bump = now => { rev = Math.max(rev + 1, Math.floor(+now || 0), Date.now()); };
export function ebFlush() { if (buf) saveNow(); } // 새로고침 직전 (srvhost reload·update · pagehide)
function saveNow(at) { if (saveT) { clearTimeout(saveT); saveT = null; } lastSave = Number.isFinite(at) ? at : Date.now(); lsPut(EB.key, { rev, list: buf }); } // 저장 실패(꽉 참)는 무시 · 메모리엔 그대로
function saveSoon(now) {
  if (now - lastSave >= EB.saveGapMs) { saveNow(now); return; }
  if (!saveT) { try { saveT = setTimeout(saveNow, EB.saveGapMs); saveT?.unref?.(); } catch { saveNow(); } }
}
export function ebPrune(now = Date.now()) {
  const l = ebList(), cut = now - EB.keepMs;
  for (let i = l.length - 1; i >= 0; i--) if (+l[i].b < cut) l.splice(i, 1);
  // 🧯 v228.20 꽉 차면 ℹ → ⚠ → ❌ 차례로 오래된 것부터 (리스크팀 경고가 진짜 ❌ 를 밀어내지 않게)
  for (const k of ['i', 'w', 'e']) for (let i = 0; i < l.length && l.length > EB.max;) { if (l[i].k === k) l.splice(i, 1); else i++; }
  return l;
}
// k: 'e' ❌ · 'w' ⚠ · 'i' ℹ · s: EB_SRC 키 · 같은 (k·s·글) 이면 횟수만 더하고 맨 뒤로
export function ebAdd(k, s, msg, now = Date.now()) {
  if (busy) return null;
  busy = true;
  try {
    const kk = ['e', 'w', 'i'].includes(k) ? k : 'e', ss = Object.hasOwn(EB_SRC, s) ? s : 'app';
    const m = ebClean(msg) || '(내용 없음)', l = ebList();
    const i = l.findIndex(x => x.k === kk && x.s === ss && x.m === m);
    let x;
    if (i >= 0) { x = l[i]; x.n = (+x.n || 1) + 1; x.b = now; if (i !== l.length - 1) { l.splice(i, 1); l.push(x); } }
    else { x = { k: kk, s: ss, m, n: 1, a: now, b: now }; l.push(x); }
    bump(now); ebPrune(now); saveSoon(now);
    return x;
  } catch { return null; } finally { busy = false; }
}
export function ebClear() { buf = []; bump(0); saveNow(); }
export function ebReset() { buf = null; rev = 0; lastSave = 0; if (saveT) { clearTimeout(saveT); saveT = null; } } // 시험용: 저장소에서 다시 읽음

// ── 요약 (st 'eb' · 바뀔 때만 감) · v: 그 기계 앱 버전
export function ebSum(now = Date.now(), { v = '', list = ebList() } = {}) {
  const cut = now - EB.dayMs, d = list.filter(x => +x.b >= cut && x.k !== 'i');
  const lastE = list.reduce((t, x) => (x.k === 'e' && +x.b > t ? +x.b : t), 0);
  return { rev: ebRevOf(list), n: d.length, e: d.filter(x => x.k === 'e').length, w: d.filter(x => x.k === 'w').length, lastE, ...(v ? { v: String(v).slice(0, 20) } : {}),
    top: list.slice(-EB.top).reverse().map(x => ({ k: x.k, s: x.s, m: String(x.m).slice(0, EB.topLen), n: +x.n || 1, b: +x.b })) };
}
const ebRevOf = list => (list === buf ? rev : list.length ? Math.max(...list.map(x => +x.b || 0)) : 0);
// 받은 요약·쪽 다듬기 (폰 · 서버 글이 그대로 innerHTML 에 들어가지 않게 칸마다 다시)
const ent = x => ({ k: ['e', 'w', 'i'].includes(x?.k) ? x.k : 'e', s: Object.hasOwn(EB_SRC, x?.s) ? x.s : 'app', m: String(x?.m ?? '').slice(0, EB.len), n: Math.max(1, Math.round(+x?.n || 1)), a: +x?.a || +x?.b || 0, b: +x?.b || 0 });
export function ebSumIn(o) {
  if (!o || typeof o !== 'object') return null;
  const n = v => (Number.isFinite(+v) && +v >= 0 ? Math.round(+v) : 0);
  return { rev: n(o.rev), n: n(o.n), e: n(o.e), w: n(o.w), lastE: n(o.lastE), v: typeof o.v === 'string' ? o.v.slice(0, 20) : '', top: (Array.isArray(o.top) ? o.top : []).slice(0, EB.top).filter(okEnt).map(ent) };
}

// ── 전체 목록 쪽 (새 것부터 · 쪽마다 25줄 · 7KB 안)
export const EB_PRE = 'KRW-ZZEB';
export const ebM = i => `${EB_PRE}L${Math.max(0, Math.min(35 * 36 + 35, Math.floor(+i || 0))).toString(36).toUpperCase().padStart(2, '0')}`;
export const isEbM = m => typeof m === 'string' && m.startsWith(EB_PRE) && /^KRW-ZZEBL[0-9A-Z]{2}$/.test(m);
export function ebPage(i, { list = ebList(), now = Date.now() } = {}) {
  const all = list.filter(x => +x.b >= now - EB.keepMs).slice().reverse(), of = Math.max(1, Math.min(EB.pagesMax, Math.ceil(all.length / EB.pageN)));
  const p = Math.max(0, Math.min(of - 1, Math.floor(+i || 0)));
  let rows = all.slice(p * EB.pageN, (p + 1) * EB.pageN).map(ent);
  const out = () => ({ eb: 1, i: p, of, rev: ebRevOf(list), list: rows });
  while (rows.length && JSON.stringify(out()).length > EB.pageMax) rows = rows.slice(0, -1);
  return out();
}
export function ebTunnel(m, now = Date.now()) {
  try { return { ok: true, msg: '', run: ebPage(parseInt(String(m).slice(-2), 36), { now }) }; } catch { return { ok: true, msg: '', run: { eb: 1, err: 'fail' } }; }
}
export function ebPageIn(r) {
  if (!r || typeof r !== 'object' || !r.eb || !Array.isArray(r.list)) return null;
  return { i: Math.max(0, Math.round(+r.i || 0)), of: Math.max(1, Math.min(EB.pagesMax, Math.round(+r.of || 1))), rev: +r.rev || 0, list: r.list.filter(okEnt).slice(0, EB.pageN).map(ent) };
}

// ── 다른 곳에서 오는 것 → 고리
// errlog (v170) errAdd 고리: 'net'·'warn' → ⚠ · 'error'·'promise' → ❌ · 🧠 로 시작하면 AI
export function ebFromErrlog(kind, m, w = '') {
  const t = String(m ?? ''), sev = kind === 'net' || kind === 'warn' ? 'w' : 'e';
  const s = kind === 'net' ? 'net' : /^🧠/.test(t) ? 'ai' : kind === 'promise' ? 'promise' : kind === 'warn' ? 'app' : 'js';
  return { k: sev, s, m: w ? `${t} @ ${w}` : t };
}
// 대화·기록 줄 → (k, s) 또는 null (순수) · 직원 대화(분석 글)는 안 봄 · SYS(엔진 기록)·GUARD(리스크팀)만
const ERR_RE = /오류|실패|못 했|못했|에러|\berror\b|failed|🆘/i, WARN_RE = /⚠|⛔|🚨|🆘|멈춤|끊김|한도/; // 🧯 v228.20 '못 '·'막았'·'막음'·🛑 뺌 (보통 매수 거절이라 오류함을 채움)
export function ebFromLog(who, text) {
  const t = String(text ?? ''); if (!t) return null;
  const w = String(who ?? '');
  const src = /주문|매수|매도|빗썸|체결|잔고|손절/.test(t) ? 'order' : /\bAI\b|Claude|🧠|크레딧/.test(t) ? 'ai' : w === 'GUARD' ? 'guard' : 'app';
  if (w === 'SYS') return ERR_RE.test(t) ? { k: 'e', s: src } : /^\s*⚠/.test(t) ? { k: 'w', s: src } : null;
  if (w === 'GUARD') return ERR_RE.test(t) ? { k: 'e', s: src === 'app' ? 'guard' : src } : WARN_RE.test(t) ? { k: 'w', s: src === 'app' ? 'guard' : src } : null;
  return null;
}
// console 인자 → 한 줄
export function ebArgs(args) {
  return (Array.isArray(args) ? args : []).map(a => {
    if (a instanceof Error || (a && typeof a === 'object' && typeof a.message === 'string' && 'stack' in a)) return `${a.message}${String(a.stack || '').split('\n').slice(1, 2).map(l => ` ${l.trim()}`).join('')}`;
    if (a && typeof a === 'object') { try { return ebClean(JSON.stringify(a), 300); } catch { return '[객체]'; } } // 🧯 v228.20 자르기 전에 지움 (잘린 키 조각이 남지 않게)
    return String(a);
  }).join(' ');
}
// console.error/warn 감싸기 (원래 일은 그대로) · 오류함이 또 오류를 내도 앱은 그대로
export function installErrBox({ con = globalThis.console } = {}) {
  if (!con || con.__ptEb) return false;
  con.__ptEb = true;
  try { globalThis.addEventListener?.('pagehide', ebFlush); } catch { /* 저장만 */ }
  for (const [f, k] of [['error', 'e'], ['warn', 'w']]) {
    const o = con[f]; if (typeof o !== 'function') continue;
    con[f] = function (...a) { try { ebAdd(k, 'console', ebArgs(a)); } catch { /* 기록만 */ } return o.apply(this, a); };
  }
  return true;
}

// ── 화면 (순수) ───────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ebTime = ms => (+ms > 0 ? new Date(+ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '—'); // KST MM-DD HH:MM
export const ebLine = x => `${ebTime(x.b)} ${EB_SEV[x.k] || '❌'} [${EB_SRC[x.s] || '앱'}] ${x.m}${x.n > 1 ? ` ×${x.n}` : ''}${x.n > 1 && x.a && x.a !== x.b ? ` (처음 ${ebTime(x.a)})` : ''}`;
// 새 ❌ (마지막으로 본 뒤) 개수
export const ebNew = (list, seen) => (Array.isArray(list) ? list : []).filter(x => x.k === 'e' && +x.b > (+seen || 0)).length;
// srv: 서버 요약(ebSumIn) 있으면 서버 모드 · list: 보여 줄 줄 (서버 전체 쪽 또는 이 폰 고리) · own: 이 폰 요약 (서버 모드에서 한 줄)
export function ebCardHtml({ srv = null, list = [], own = null, open = false, full = false, msg = '', now = Date.now() } = {}) {
  const sm = srv || own || { n: 0, e: 0, w: 0 };
  const who = srv ? '서버' : '이 폰';
  const rows = (Array.isArray(list) ? list : []).slice(0, EB.copyN);
  const head = `<summary><b>🧯 ${who} 오류 ${sm.n}건 (최근 24시간)</b>${sm.n ? ` <span class="lbl">❌ ${sm.e} · ⚠ ${sm.w}</span>` : ''}</summary>`;
  const tbl = rows.length
    ? `<table class="sb eb-t"><tr><th>시각</th><th></th><th>내용</th></tr>${rows.map(x => `<tr class="eb-${esc(x.k)}"><td>${esc(ebTime(x.b))}</td><td>${EB_SEV[x.k] || '❌'}</td><td>${esc(x.m)}${x.n > 1 ? ` <b>×${x.n}</b>` : ''}<br><small class="muted">${esc(EB_SRC[x.s] || '앱')}${x.n > 1 && x.a !== x.b ? ` · 처음 ${esc(ebTime(x.a))}` : ''}</small></td></tr>`).join('')}</table>`
    : '<p class="empty">✓ 최근 48시간 오류·경고 없음</p>';
  const more = srv && !full && rows.length ? '<p class="note">최근 몇 줄만 보여요 · 🔄 전체 받기</p>' : '';
  const ownL = srv && own ? `<p class="note">📱 이 폰 오류 ${own.n}건 (❌ ${own.e} · ⚠ ${own.w}) · 복사에 같이 들어가요</p>` : '';
  const btn = `<div class="btnrow"><button type="button" data-eb="copy">📋 복사</button>${srv ? '<button type="button" data-eb="full">🔄 전체 받기</button>' : ''}</div>`;
  return `<details id="eb-det"${open ? ' open' : ''}>${head}${tbl}${more}${ownL}${btn}${msg ? `<p class="note eb-msg">${esc(msg)}</p>` : ''}<p class="note">키·비밀번호·토큰·메일·IP 는 지우고 남김 · 복사해서 붙여 넣어 주시면 원인을 찾을게요 · 매매는 이 기록과 상관없이 그대로</p></details>`;
}
// 복사 글 (평문 · 한 번 더 지움)
export function ebReport({ appV = '', srvV = '', mode = 'own', srvList = null, srvSum = null, ownList = [], now = Date.now() } = {}) {
  const L = [`🧯 픽셀 트레이딩 오류 보고 · ${ebTime(now)} KST`, `폰 앱 ${appV || '?'}${mode === 'srv' ? ` · 서버 앱 ${srvV || '?'} · ☁️ 서버 모드` : ' · 이 폰 매매'}`];
  const sec = (title, list, sum) => {
    const l = (Array.isArray(list) ? list : []).slice(0, EB.copyN);
    L.push('', `[${title}]${sum ? ` 최근 24시간 ${sum.n}건 (❌ ${sum.e} · ⚠ ${sum.w})` : ''} · ${l.length}줄`);
    for (const x of l) L.push(ebLine(x));
    if (!l.length) L.push('(없음)');
  };
  if (mode === 'srv') sec('서버', srvList || srvSum?.top || [], srvSum);
  sec('이 폰', ownList, mode === 'srv' ? null : ebSum(now, { list: ownList }));
  return L.map(x => ebClean(x, 400)).join('\n');
}

// ── 화면 연결 (폰 ⚙ 설정의 ☁️ 서버 상자 밑 · 머리의 🧯 칩) ─────────────────
//  서버 모드(viewer.on): 서버 요약(V.M.eb) · 펼치면 전체 쪽을 받음 · 아니면 이 폰 고리
//  pt-ebSeen: 마지막으로 본 ❌ 시각 { srv, own } (이 기계 것 · 백업 안 함) → 그 뒤 새 ❌ 가 있으면 빨간 칩
function copyDefault(txt, doc = globalThis.document) {
  const nav = globalThis.navigator;
  const fb = () => { const ta = doc.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; doc.body.appendChild(ta); ta.select(); let ok = false; try { ok = doc.execCommand('copy'); } catch { ok = false; } ta.remove(); if (!ok) throw new Error('copy'); };
  if (nav?.clipboard?.writeText) return nav.clipboard.writeText(txt).catch(fb);
  return Promise.resolve().then(fb);
}
export function setupEbBox({ $, getViewer = () => null, appV = '', now = () => Date.now(), copy = copyDefault, onChip = () => {} } = {}) {
  const st = { open: false, full: null, fullAt: 0, msg: '', last: '', lastChip: '', busy: false };
  const seen = () => { const o = lsGet(EB.seenKey); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const vw = () => { try { const v = getViewer(); return v?.on ? v : null; } catch { return null; } };
  const srvSum = () => { const v = vw(); return v ? (ebSumIn(v.V?.M?.eb) || { rev: 0, n: 0, e: 0, w: 0, lastE: 0, v: '', top: [] }) : null; };
  function view() {
    const t = now(), own = ebSum(t), sv = srvSum();
    if (!sv) { st.full = null; return { srv: null, own, list: ebList().slice().reverse(), full: true }; }
    const full = !!(st.full && st.full.rev >= sv.rev);
    return { srv: sv, own, list: full ? st.full.list : st.full ? [...sv.top, ...st.full.list.filter(x => !sv.top.some(y => y.m === x.m && y.k === x.k && y.s === x.s))] : sv.top, full };
  }
  function newCount() {
    const s = seen(), sv = srvSum();
    if (!sv) return ebNew(ebList(), s.own);
    if (!(sv.lastE > (+s.srv || 0))) return 0;
    const l = st.full ? st.full.list : sv.top;
    return Math.max(1, ebNew(l, s.srv));
  }
  function markSeen() {
    const s = seen(), sv = srvSum();
    const o = sv ? { ...s, srv: Math.max(+s.srv || 0, sv.lastE || 0) } : { ...s, own: Math.max(+s.own || 0, ebSum(now()).lastE || 0) };
    if (o.srv !== s.srv || o.own !== s.own) { lsPut(EB.seenKey, o); }
    chip();
  }
  function render() {
    const el = $('#eb-box'); if (!el) return;
    const v = view();
    const h = ebCardHtml({ srv: v.srv, own: v.own, list: v.list, open: st.open, full: v.full, msg: st.msg, now: now() });
    if (h !== st.last) { el.innerHTML = h; st.last = h; }
    if (st.open) markSeen();
  }
  function chip() {
    const el = $('#eb-chip'); if (!el) return;
    const n = newCount(), t = n ? `🧯 ${n}` : '';
    if (t === st.lastChip) return; st.lastChip = t;
    el.textContent = t; el.classList.toggle('hide', !n); el.title = n ? `새 오류 ${n}건 · 눌러서 보기` : '';
  }
  // 서버 전체 받기 (쪽마다 ackAudit 터널 · 최대 8쪽)
  async function full() {
    const v = vw(); if (!v || st.busy) return false;
    if (typeof v.link?.vdPost !== 'function') { st.msg = '이 폰 앱으로는 전체를 못 받아요'; render(); return false; }
    st.busy = true; st.msg = '서버 오류 목록 받는 중…'; render();
    try {
      const out = []; let of = 1, rev = 0;
      for (let i = 0; i < of && i < EB.pagesMax; i++) {
        const r = await v.link.vdPost(ebM(i)), p = ebPageIn(r?.j?.run);
        if (!p) { st.msg = r?.j?.ok === true ? '서버 앱이 예전 버전이라 최근 몇 줄만 보여요 (서버 앱 새 버전 뒤에 전체)' : '서버가 지금 답을 못 해요 · 잠시 뒤 🔄'; return false; }
        of = p.of; rev = Math.max(rev, p.rev); out.push(...p.list);
      }
      st.full = { rev, list: out, at: now() }; st.fullAt = now(); st.msg = `✓ 서버 오류 ${out.length}줄 받음`;
      return true;
    } catch { st.msg = '서버가 지금 답을 못 해요 · 잠시 뒤 🔄'; return false; }
    finally { st.fullAt = now(); st.busy = false; render(); chip(); } // 🧯 v228.20 실패해도 시각을 남김 → 30초 안엔 저절로 다시 안 받음
  }
  // 펼칠 때 저절로 받기: 서버 요약이 받은 것보다 새롭고 마지막 시도가 30초 넘었을 때만
  function want() { const sv = srvSum(); if (sv && (!st.full || st.full.rev < sv.rev) && now() - st.fullAt > 30e3) full(); }
  function report() {
    const v = view();
    return ebReport({ appV, srvV: v.srv?.v || '', mode: v.srv ? 'srv' : 'own', srvList: v.srv ? v.list : null, srvSum: v.srv, ownList: ebList().slice().reverse(), now: now() });
  }
  async function doCopy() {
    try { await copy(report()); st.msg = '✓ 복사했어요 · 그대로 붙여 넣어 보내 주세요 (키·비밀번호는 지움)'; markSeen(); }
    catch { st.msg = '복사를 못 했어요 · 화면을 길게 눌러 복사해 주세요'; }
    render();
  }
  const box = $('#eb-box');
  box?.addEventListener('click', ev => {
    const b = ev.target?.closest?.('[data-eb]'); if (!b) return;
    if (b.dataset.eb === 'copy') doCopy(); else if (b.dataset.eb === 'full') full();
  });
  box?.addEventListener('toggle', ev => {
    const d = ev.target; if (d?.id !== 'eb-det') return;
    const was = st.open; st.open = !!d.open; // 🧯 v228.20 다시 그릴 때(innerHTML) 브라우저가 또 'toggle' 을 냄 → 닫힘→열림 일 때만 (끝없이 받던 것)
    if (st.open && !was) { markSeen(); want(); }
  }, true);
  $('#eb-chip')?.addEventListener('click', () => { st.open = true; try { onChip(); } catch { /* 화면만 */ } render(); markSeen(); want(); });
  return { render, chip, full, report, markSeen, newCount, get st() { return st; } };
}
