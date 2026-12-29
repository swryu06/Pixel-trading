// ☁️ v226 폰 '서버 보기' 모드 (⚙ srvMode: 'off' 기본 · 'view')
//  서버(라이트세일)가 24시간 매매 · 폰은 보기·조종만: GET /srv/status (10초마다 · 보일 때만) · POST /srv/cmd
//  · 보기 모드면 이 폰은 근무를 못 켬 (두 군데서 사지 않게) · 이 폰 텔레그램은 쉼 (서버가 보냄)
//  · 보기 모드가 아니어도: 실전 근무를 켜기 전에 서버가 실전 매매 중이면 막음 · 서버 답이 애매하면 묻고 켬 (404 = 서버 프로그램 없음만 그냥 켬)
//  · 이 폰이 실전으로 사는 동안 30초마다 서버에 '폰 실전 중' 알림(lease) → 서버는 새로 사지 않음 · 서버가 실전으로 사고 있으면 이 폰이 새 매수 멈춤
import { ctlStrip } from './stocklivectl.js'; // 🔴 v228.176
import { relayBase } from './bithumb.js';
import { stripPush } from './srvhost.js';
import { nameOf, dispWho, noRetired } from './names.js'; // 📝 v229 폰 화면도 한국 이름 (도현·성안 몫은 다인)

export const SRV = Object.freeze({ okMs: 10e3, errMs: 5e3, errMaxMs: 60e3, guardMs: 2000, cmdMs: 15e3, staleMs: 90e3, lostMs: 35e3 });
export const SRV_MODES = ['off', 'view'];
export const VIEW_MSG = '☁️ 서버 보기 중이에요 · 서버에서 매매합니다';
export const GUARD_MSG = '☁️ 서버가 매매 중이에요 · ⚙ 서버 보기로 바꾸세요';
export const UNSURE_MSG = '☁️ 서버가 매매 중인지 확인이 안 돼요';
export const FORCE_ASK = '☁️ 서버가 매매 중인지 확인이 안 돼요.\n서버도 매매 중이면 두 곳에서 사게 됩니다.\n그래도 이 폰에서 켤까요?';
export const PHONE_PAUSE_MSG = '☁️ 서버가 실전 매매 중이라 이 폰은 새 매수를 멈춰요 (보유 감시는 계속)';
// 서버가 지금 실전으로 사고 있나 (근무 켜짐 · 실전 · 새 매수 멈춤 아님)
export const srvTradingLive = j => !!(j && j.running && j.mode === 'live' && !j.paused);
export const srvModeOf = cfg => (cfg?.srvMode === 'view' ? 'view' : 'off');
export const viewOn = cfg => srvModeOf(cfg) === 'view';
export const srvUrl = (cfg, path) => { const b = relayBase(cfg?.relayIP); return b ? `${b}/srv/${path}` : ''; };
const hdr = cfg => ({ 'x-relay-key': String(cfg?.relayKey || '') });

export async function srvGet(cfg, { fetchImpl = globalThis.fetch, timeoutMs = SRV.cmdMs } = {}) {
  const u = srvUrl(cfg, 'status'); if (!u) throw new Error('⚙ 서버 고정 IP 가 없어요');
  const r = await fetchImpl(u, { headers: hdr(cfg), cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) { const e = new Error(r.status === 404 ? '서버에 매매 프로그램이 없어요' : r.status === 403 ? '서버 비밀번호가 달라요' : `서버 응답 ${r.status}`); e.status = r.status; throw e; }
  const j = await r.json();
  if (!j || j.ok !== true) throw new Error(String(j?.err || '서버 상태를 못 읽음'));
  return j;
}
// 🔑 v228 주식팀 카드용: 서버 상태의 토스 키 참·거짓만 (true · false · 모르면 null) · 앱이 준비 중(ok:false)이어도 칸은 있음 · 값은 서버 밖으로 안 나옴
export async function srvToss(cfg, { fetchImpl = globalThis.fetch, timeoutMs = 8e3 } = {}) {
  const u = srvUrl(cfg, 'status'); if (!u) return null;
  try { const r = await fetchImpl(u, { headers: hdr(cfg), cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) }); if (!r.ok) return null; const j = await r.json(); return typeof j?.toss === 'boolean' ? j.toss : null; } catch { return null; }
}
// 🔑 v228.174 카드 '토스 확인': 서버가 토스에 조회만 해 본 결과 (토큰 됨 · 계좌(가린 번호) · 달러·원화 · 보유) · 키·토큰 값은 서버 밖으로 안 나옴
export async function srvTossCheck(cfg, { fetchImpl = globalThis.fetch, timeoutMs = 30e3 } = {}) {
  const u = srvUrl(cfg, 'toss'); if (!u) return { ok: false, why: '⚙ 서버 고정 IP 가 없어요' };
  try { const r = await fetchImpl(u, { headers: hdr(cfg), cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) }); if (r.status === 404) return { ok: false, why: '서버 업데이트 필요 (토스 확인 길 없음)' }; const j = await r.json(); return j?.toss && typeof j.toss === 'object' ? j.toss : { ok: false, why: `서버 응답 ${r.status}` }; } catch (e) { return { ok: false, why: `연결 안 됨 (${String(e?.message || e).slice(0, 60)})` }; }
}
export async function srvCmd(cfg, cmd, extra = {}, { fetchImpl = globalThis.fetch, timeoutMs = SRV.cmdMs } = {}) {
  const u = srvUrl(cfg, 'cmd'); if (!u) return { ok: false, msg: '⚙ 서버 고정 IP 가 없어요' };
  const body = { cmd, ...extra };
  if (cmd === 'settings') body.settings = stripPush(extra.settings);
  try {
    const r = await fetchImpl(u, { method: 'POST', headers: { ...hdr(cfg), 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    const j = await r.json().catch(() => null);
    return j && typeof j === 'object' ? { ok: !!j.ok, msg: String(j.msg || (r.ok ? '됐어요' : `서버 응답 ${r.status}`)) } : { ok: false, msg: `서버 응답 ${r.status}` };
  } catch (e) { return { ok: false, msg: `연결 안 됨 (${String(e?.message || e).slice(0, 80)})` }; }
}
// 📤 설정 보내기: 키·서버 주소·서버 보기 모드는 빼고
export const pushSettings = cfg => ctlStrip(stripPush(cfg)); // 🔴 v228.176 주식 실전 칸(실전 켜기·장부 맞추기·다시 시작·실전 입금)은 서버 것 → 통째 보내기에 안 넣음

// 이 폰에서 근무(가상·실전 모두)를 켜도 되나 → {ok} · {ok:false, msg} · {ok:false, unsure:true, msg} (묻고 켤 수 있음)
export async function localStartGate({ cfg, srvHost = false, fetchImpl = globalThis.fetch, timeoutMs = SRV.guardMs } = {}) {
  if (srvHost) return { ok: true };
  if (viewOn(cfg)) return { ok: false, msg: VIEW_MSG };
  if (cfg?.mode !== 'live' || !srvUrl(cfg, 'status')) return { ok: true };
  try {
    const j = await srvGet(cfg, { fetchImpl, timeoutMs });
    if (srvTradingLive(j)) return { ok: false, msg: GUARD_MSG };
    return { ok: true };
  } catch (e) {
    if (e?.status === 404) return { ok: true }; // 서버에 매매 프로그램이 없음
    return { ok: false, unsure: true, msg: `${UNSURE_MSG} (${String(e?.message || e).slice(0, 60)})` };
  }
}

// 이 폰이 실전 근무 중일 때 30초마다 한 번: 서버가 실전으로 사면 이 폰 새 매수 멈춤 · 아니면 '폰 실전 중' 알림
// s = { cfg, running, killed, pause(), say(t), fetchImpl, mem: {leased} } → 한 일 ('pause'|'lease'|'release'|'none'|'skip')
export async function phoneGuardStep({ cfg, running, killed, pause = () => {}, say = () => {}, fetchImpl = globalThis.fetch, mem = {} } = {}) {
  const on = running && cfg?.mode === 'live' && !viewOn(cfg) && !!srvUrl(cfg, 'cmd');
  if (!on || killed) {
    if (!mem.leased || !srvUrl(cfg, 'cmd')) return 'none';
    mem.leased = false; await srvCmd(cfg, 'lease', { on: false }, { fetchImpl, timeoutMs: 5e3 }); return 'release';
  }
  try {
    const j = await srvGet(cfg, { fetchImpl, timeoutMs: 5e3 });
    if (srvTradingLive(j)) { pause(); say(PHONE_PAUSE_MSG); return 'pause'; }
  } catch (e) { if (e?.status === 404) return 'skip'; /* 애매하면 알림은 보냄 */ }
  const r = await srvCmd(cfg, 'lease', { on: true }, { fetchImpl, timeoutMs: 5e3 });
  if (r.ok) mem.leased = true;
  return 'lease';
}

// 10초마다 · 보일 때만 · 실패하면 5초부터 두 배씩 (최대 60초) · 안 보이면 멈춤
export function srvPoller({ get, onData = () => {}, onErr = () => {}, hidden = () => false, setT = setTimeout, clrT = clearTimeout, okMs = SRV.okMs, errMs = SRV.errMs, errMaxMs = SRV.errMaxMs } = {}) {
  let t = null, on = false, busy = false, fails = 0;
  const sched = ms => { if (on && !hidden() && !t) t = setT(loop, ms); };
  async function loop() {
    t = null;
    if (!on || hidden() || busy) return;
    busy = true;
    try { const j = await get(); fails = 0; onData(j); busy = false; sched(okMs); }
    catch (e) { fails++; onErr(e); busy = false; sched(Math.min(errMaxMs, errMs * 2 ** (fails - 1))); }
  }
  return {
    start() { if (on) return; on = true; loop(); },
    stop() { on = false; if (t) clrT(t); t = null; },
    vis() { if (hidden()) { if (t) clrT(t); t = null; } else if (on && !t && !busy) loop(); },
    now() { if (t) clrT(t); t = null; if (on) loop(); },
    get on() { return on; }, get waiting() { return !!t; },
  };
}

// 불빛: 🟢 서버 매매 중 · 🟡 서버 근무 꺼짐 · 🔴 연결 끊김 (마지막 성공이 오래됨 · 엔진이 멈춤)
export function srvLight(j, { lastOk = 0, err = '', now = Date.now() } = {}) {
  if (!j || !lastOk || now - lastOk > SRV.lostMs) return { k: 'red', t: '🔴 연결 끊김', why: err || '서버 답 없음' };
  if (j.running && j.beatAt && now - j.beatAt > SRV.staleMs) return { k: 'red', t: '🔴 연결 끊김', why: `엔진이 ${Math.round((now - j.beatAt) / 1000)}초째 멈춤` };
  if (j.running) return { k: 'green', t: '🟢 서버 매매 중', why: '' };
  return { k: 'yellow', t: '🟡 서버 근무 꺼짐', why: '' };
}
const won = n => (Number.isFinite(+n) ? Math.round(+n).toLocaleString('ko-KR') : '—');
const sg = n => (Number.isFinite(+n) ? `${+n > 0 ? '+' : ''}${(+n).toFixed(2)}%` : '—');
const hm = ms => (ms ? new Date(+ms + 9 * 3600e3).toISOString().slice(11, 19) : '—');
const age = (ms, now) => { if (!ms) return '—'; const s = Math.max(0, Math.round((now - ms) / 1000)); return s < 90 ? `${s}초 전` : `${Math.round(s / 60)}분 전`; };
const id0 = s => String(s ?? '');

export function srvCardHtml(j, { lastOk = 0, err = '', now = Date.now(), esc = id0, msg = '' } = {}) {
  const L = srvLight(j, { lastOk, err, now });
  const head = `<div class="srv-h"><b>☁️ 서버</b> <span class="srv-l srv-${L.k}">${esc(L.t)}</span></div>`
    + `<p class="note">엔진 ${esc(age(j?.beatAt, now))} · 마지막 연결 ${lastOk ? esc(hm(lastOk)) : '—'}${L.why ? ` · ${esc(L.why)}` : ''}${j?.ver ? ` · ${esc(j.ver)}` : ''}</p>`;
  if (!j) return head + `<p class="note">${esc(err || '서버에 연결하는 중…')}</p>` + GUIDE_BTN + btns(null) + (msg ? `<p class="note srv-msg">${esc(msg)}</p>` : '');
  const ps = (j.positions || []).map(p => `<li>${esc(p.name || p.m)}${Number.isInteger(+p.no) && +p.no > 0 ? ` <small class="sid">☁T-${+p.no}</small>` : ''} <b class="${p.pct > 0 ? 'up' : p.pct < 0 ? 'dn' : ''}">${esc(sg(p.pct))}</b> <small class="muted">${esc(won(p.px))}원 · ${esc(p.holdMin ?? '—')}분</small></li>`).join('');
  const lg = (j.logs || []).slice(-10).reverse().map(l => `<li><small class="muted">${esc(hm(l.t).slice(0, 5))} ${esc(nameOf(dispWho(l.who)))}</small> ${esc(noRetired(String(l.text || '')).slice(0, 160))}</li>`).join('');
  const md = { live: '💰 실전', hand: '✋ 직접' }[j.mode] || '🧪 가상';
  return head
    + `<div class="grid3"><div><span>자산</span><b>${esc(won(j.equity))}원</b></div><div><span>오늘 손익</span><b class="${j.dayPnl > 0 ? 'up' : j.dayPnl < 0 ? 'dn' : ''}">${esc(won(j.dayPnl))}원</b><span>${esc(sg(j.dayPct))}</span></div><div><span>오늘 거래</span><b>${+j.today?.n || 0}번</b><span>승 ${+j.today?.wins || 0}</span></div></div>`
    + `<p class="note">${esc(md)} · ${j.auto ? '⚡ 오토 켬' : '오토 꺼짐'}${j.paused ? ' · ⏸ 새 매수 멈춤' : ''}${j.phone ? ' · 📱 폰 실전 중' : ''}${j.err ? ` · 🚧 ${esc(j.err)}` : ''}</p>`
    + `<p class="note">${esc(j.desk?.light || '')} 유진 ${esc(j.desk?.text || '')}</p>`
    + `<ul class="srv-pos">${ps || '<li class="muted">보유 없음</li>'}</ul>`
    + `<details class="srv-logs"><summary>최근 기록 ${Math.min(10, (j.logs || []).length)}개</summary><ul>${lg || '<li class="muted">없음</li>'}</ul></details>`
    + btns(j) + (j.tg === false ? `<p class="note warn">⚠ 서버에 텔레그램이 없어 서버가 매매하는 동안 알림이 안 가요 · 서버에서 sudo pt-keys 에 텔레그램을 넣으세요</p>${GUIDE_BTN}` : `<p class="note">✈️ 텔레그램은 서버가 보내요 (이 폰은 쉼)</p>`) + (msg ? `<p class="note srv-msg">${esc(msg)}</p>` : '');
}
// 📱 서버 설치 안내 열기 (main.js 가 data-srv-guide 를 받아 앱 안 겹친 창으로)
export const GUIDE_BTN = '<p class="note"><button type="button" data-srv-guide>📱 서버 설치 안내</button></p>';
function btns(j) {
  const run = !!j?.running;
  return `<div class="btnrow srv-btns"><button type="button" data-srv="${run ? 'stop' : 'start'}">${run ? '근무 끄기' : '근무 켜기'}</button>`
    + `<button type="button" data-srv="auto" class="${j?.auto ? 'on' : ''}">⚡ 오토${j?.auto ? ' 끄기' : ''}</button>`
    + `<button type="button" data-srv="${j?.paused ? 'resume' : 'pause'}">${j?.paused ? '▶ 새 매수 풀기' : '⏸ 새 매수 멈춤'}</button>`
    + `<button type="button" data-srv="push">📤 설정 보내기</button><button type="button" data-srv="reload">🔄 서버 새로고침</button>`
    + (j?.newVer ? `<button type="button" data-srv="update">🆕 새 앱 받기 (${String(j.newVer).replace(/[^\w.-]/g, '')})</button>` : '') + '</div>';
}
export const ASK_SRV = { start: '서버 근무를 켤까요? 서버가 실제로 매매합니다.', stop: '서버 근무를 끌까요? 보유 코인 감시도 멈춰요.', auto: '서버 오토를 바꿀까요?', push: '이 폰 설정을 서버로 보낼까요? (키·서버 주소는 안 보냄)', reload: '서버 앱을 새로고침할까요? (주문 중이면 끝난 뒤)', update: '서버 앱을 새 버전으로 바꿀까요? (주문 중이면 끝난 뒤)' };
export const modeName = m => ({ live: '💰 실전', hand: '✋ 직접' }[m] || '🧪 가상');
// 📤 설정 보내기: 가상↔실전(mode)은 대표님이 따로 확인할 때만 같이 보냄
export function pushBody(cfg, srvMode, confirm) {
  const s = pushSettings(cfg);
  const a = srvMode === 'live' ? 'live' : srvMode === 'hand' ? 'hand' : 'paper', b = s.mode === 'live' ? 'live' : s.mode === 'hand' ? 'hand' : 'paper';
  if (!srvMode || a === b || !confirm(`서버 모드도 바꿀까요?\n서버 ${modeName(a)} → ${modeName(b)}`)) delete s.mode;
  return s;
}

// 🆕 v228.10 서버 앱 저절로 새로 받기: 서버가 '새 앱 있음(newVer)' 인데 이 폰이 벌써 그 버전이면 폰이 대신 '🆕 새 앱 받기' 를 눌러 줌
//  · 묻지 않음 · 3분마다 다시 (서버가 주문·회의 중이면 '나중에') · 버전마다 20번까지 (폰 저장소에 기억) · 이 폰이 끄는 중이면 안 함
export const AUTOUPD = Object.freeze({ gapMs: 3 * 60e3, max: 20, key: 'pt.srvAutoUpd' });
export const autoUpdMsg = v => `🆕 서버 앱을 새 버전(${v})으로 바꿔요 (회의·주문 없을 때)`;
const vnorm = v => String(v ?? '').trim().replace(/^pt-/, '').replace(/[^\w.-]/g, '').slice(0, 24);
const recLoad = ls => { try { const r = JSON.parse(ls?.getItem?.(AUTOUPD.key) || 'null'); return r && typeof r === 'object' ? r : null; } catch { return null; } };
const recSave = (ls, r) => { try { ls?.setItem?.(AUTOUPD.key, JSON.stringify(r)); } catch { /* 기억만 */ } };
// 보낼까? → { go, v, n, why }
export function autoUpdWant({ j, appV, busy = false, rec = null, now = Date.now(), gapMs = AUTOUPD.gapMs, max = AUTOUPD.max } = {}) {
  const v = vnorm(j?.newVer), mine = vnorm(appV);
  if (!v || !mine || v !== mine) return { go: false, v, why: 'ver' };
  if (busy) return { go: false, v, why: 'busy' };
  const r = rec && rec.v === v ? rec : { v, n: 0, at: 0 };
  if ((+r.n || 0) >= max) return { go: false, v, n: +r.n, why: 'max' };
  if (r.at && now - +r.at < gapMs && now >= +r.at) return { go: false, v, n: +r.n || 0, why: 'gap' };
  return { go: true, v, n: +r.n || 0 };
}
export function makeAutoUpd({ appV, busy = () => false, send, log = () => {}, ls = globalThis.localStorage, now = () => Date.now(), gapMs = AUTOUPD.gapMs, max = AUTOUPD.max } = {}) {
  let inFlight = false;
  return async function step(j) {
    if (inFlight || typeof send !== 'function') return null;
    let b = false; try { b = !!busy(); } catch { b = true; }
    const rec = recLoad(ls), t = now();
    const w = autoUpdWant({ j, appV, busy: b, rec, now: t, gapMs, max });
    if (!w.go) return w;
    const r0 = rec && rec.v === w.v ? rec : { v: w.v, n: 0, at: 0 };
    recSave(ls, { ...r0, v: w.v, n: w.n + 1, at: t });
    if (!w.n) log(autoUpdMsg(w.v));
    inFlight = true;
    let r;
    try { r = await send(); } catch (e) { r = { ok: false, msg: String(e?.message || e) }; } finally { inFlight = false; }
    const m = `${r?.ok ? '✓' : '✗'} ${String(r?.msg || '').slice(0, 80)}`;
    const cur = recLoad(ls) || {};
    if (cur.v === w.v && cur.last !== m) { log(`🆕 서버 앱 바꾸기 (${w.n + 1}번째): ${m}`); recSave(ls, { ...cur, last: m }); }
    return { ...w, sent: true, r };
  };
}

// 화면: 사무실·트레이딩 탭 맨 위 ☁️ 서버 카드 (보기 모드일 때만)
export function mountSrvView({ doc = globalThis.document, cfg, esc = id0, confirm = q => globalThis.confirm(q), fetchImpl = globalThis.fetch, appV = '', busy = () => false, log = () => {}, ls = globalThis.localStorage } = {}) {
  const cards = [['#tab-office', 'srv-card-office'], ['#tab-trade', 'srv-card-trade']].map(([sel, id]) => {
    const tab = doc.querySelector(sel); if (!tab) return null;
    let el = doc.getElementById(id);
    if (!el) { el = doc.createElement('div'); el.id = id; el.className = 'px card srvcard hide'; tab.prepend(el); }
    return el;
  }).filter(Boolean);
  let last = null, lastOk = 0, err = '', msg = '';
  const draw = () => { const on = viewOn(cfg()); for (const el of cards) { el.classList.toggle('hide', !on); if (on) el.innerHTML = srvCardHtml(last, { lastOk, err, esc, msg }); } };
  const auto = makeAutoUpd({ appV, busy, log, ls, send: () => srvCmd(cfg(), 'update', {}, { fetchImpl }) }); // 🆕 v228.10 버튼과 같은 길 (같은 비밀번호)
  const autoGo = j => { if (!viewOn(cfg())) return; auto(j).then(x => { if (x?.sent) { msg = `${x.r?.ok ? '✓' : '✗'} ${x.r?.msg || ''}`; draw(); poll.now(); } }, () => {}); };
  const poll = srvPoller({ get: () => srvGet(cfg(), { fetchImpl }), onData: j => { last = j; lastOk = Date.now(); err = ''; draw(); autoGo(j); }, onErr: e => { err = String(e?.message || e); draw(); }, hidden: () => doc.hidden });
  const sync = () => { if (viewOn(cfg())) poll.start(); else { poll.stop(); last = null; lastOk = 0; } draw(); };
  doc.addEventListener('visibilitychange', () => { poll.vis(); draw(); });
  for (const el of cards) el.addEventListener('click', async e => {
    const b = e.target?.closest?.('[data-srv]'); if (!b) return;
    const k = b.dataset.srv;
    if (ASK_SRV[k] && !confirm(ASK_SRV[k])) return;
    b.disabled = true; msg = '보내는 중…'; draw();
    const r = k === 'push' ? await srvCmd(cfg(), 'settings', { settings: pushBody(cfg(), last?.mode, confirm) }, { fetchImpl })
      : k === 'auto' ? await srvCmd(cfg(), 'auto', { on: !last?.auto }, { fetchImpl })
        : await srvCmd(cfg(), k, {}, { fetchImpl });
    msg = `${r.ok ? '✓' : '✗'} ${r.msg}`; draw(); poll.now();
  });
  sync();
  setInterval(draw, 5000); // '몇 초 전' 글자 · 불빛 다시
  return { sync, draw, poll, get last() { return last; } };
}
