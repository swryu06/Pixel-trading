// ✈️ v216 텔레그램 알림: 매수·매도·위험·하루 요약을 대표님 폰 텔레그램으로
//  · 폰에서 바로 api.telegram.org 로만 보냄 (전달 서버 안 거침) · 봇 토큰·채팅 ID 는 이 폰 설정에만 (백업·내보내기·기록에 안 넣음)
//  · 매매를 절대 막거나 늦추지 않음: 줄에 넣고 바로 돌아옴 · 8초 시간 제한 · 오류는 삼키고 횟수·마지막 오류만 ⚙ 에 보여 줌
//  · 같은 알림은 한 번만 (창이 여럿이어도: 폰 저장소에 보낸 표시) · 채팅마다 1.1초에 1번 · 몰리면 한 메시지로 묶음
//  · 매수는 엔진 저장(save) 때 새 보유(또는 더 산 양)를 보고 한 곳에서 · 매도는 engine.close 한 곳에서 → 모든 길(회의·📐·🎯·⚡·🐘·✋)이 정확히 한 번
import * as S from './store.js';

export const TG = Object.freeze({ api: 'https://api.telegram.org', timeoutMs: 8000, gapMs: 1100, batchMax: 8, maxQueue: 40, maxLen: 3800, newMin: 10, addMinKRW: 1000, sentTtlMs: 36 * 3600e3, sentMax: 400, retryMs: 5000 });
const SENT_KEY = 'pt.tgSent', STAT_KEY = 'pt.tgStat'; // (백업에서 뺌 · backup.js SKIP)
export const TG_SECRET = ['tgToken', 'tgChat'];

// 레인(산 길) 이름
export const VIA_TG = { meet: '회의', remeet: '회의', instant: '🎯 즉시 회의', wait: '⏳ 눌림 대기', wbreak: '돌파 대기', early: '앞당긴 회의', box: '박스 돌파 회의', upbit: '업비트 선행', fast: '⚡ 빠른 돌파', chartSig: '📐 차트 신호', codeLane: '📐 코드', desk: '🎯 전담 데스크', grid: '▦ 그리드', lead: '⚡ 선행 신호', nearMiss: '🟡 아깝게 탈락', newlist: '🆕 신규 상장', upListing: '🆕 업비트 상장', recon: '💾 잔고 확인', reentry: '🔁 재진입', rescue: '🔍 구조 매수', timing: '타이밍 맛보기', big: '🐘 큰 코인' };
export const modeKo = m => (m === 'live' ? '실전' : m === 'hand' ? '✋ 직접' : '모의');
export const laneKo = p => { const v = VIA_TG[p?.via || 'meet'] || String(p?.via || '회의'); return p?.scoutBuy || p?.scout ? `🚩 선발대(${v})` : v; };
const won = x => Math.round(+x || 0).toLocaleString('ko-KR');
const sgn = x => (x >= 0 ? '+' : '−');
const pctS = (x, d = 2) => `${sgn(x)}${Math.abs(+x || 0).toFixed(d)}`;
const nm = p => String(p?.name || p?.market?.slice(4) || '?').slice(0, 24);
export const kstDate = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── 글 모양 (짧은 한국어 · 그냥 글)
export function buyText(pos, cfg = {}, add = 0) {
  const e = +pos.entry || 0, sp = e > 0 && pos.initStop > 0 ? (1 - pos.initStop / e) * 100 : null, tp = e > 0 && pos.target > 0 ? (pos.target / e - 1) * 100 : null;
  const head = add > 0 ? `🟢 추가 매수 ${nm(pos)} ${won(add)}원 (합계 ${won(pos.cost)}원)` : `🟢 매수 ${nm(pos)} ${won(pos.cost)}원`;
  return [head, laneKo(pos), sp != null ? `손절 −${Math.abs(sp).toFixed(1)}%` : '', tp != null ? `목표 +${tp.toFixed(1)}%` : '', modeKo(pos.mode || cfg.mode)].filter(Boolean).join(' · ');
}
// x: { name, pct, pnl, why(한국어), holdMin, half, mode }
export function sellText(x, cfg = {}) {
  return [`🔴 매도${x.half ? ' 절반' : ''} ${nm(x)} ${pctS(x.pct)}% (${sgn(x.pnl)}${won(Math.abs(x.pnl))}원)`, x.why || '', `보유 ${Math.max(0, Math.round(+x.holdMin || 0))}분`, modeKo(x.mode || cfg.mode)].filter(Boolean).join(' · ');
}

// ── 설정
export const tgTok = t => (String(t ?? '').match(/\d{5,}:[A-Za-z0-9_-]{30,}/) || [''])[0]; // ✈️ v219 붙여 넣을 때 딸려 온 글(BotFather 안내문 등)은 빼고 토큰만
const tokOk = t => !!tgTok(t);
const chatOk = c => /^-?\d{3,}$/.test(String(c ?? '').trim());
export const tgReady = (cfg = {}) => cfg.tgOn !== false && tokOk(cfg.tgToken) && chatOk(cfg.tgChat);
const wants = (cfg, k) => tgReady(cfg) && cfg[k] !== false;

// ── 바꿀 수 있는 부분 (시험용)
const D0 = { fetch: (...a) => globalThis.fetch(...a), now: () => Date.now(), cfg: () => S.settings(), later: (fn, ms) => setTimeout(fn, ms) };
let D = { ...D0 };
export function tgDeps(o) { D = { ...D, ...o }; }
export function tgReset() { D = { ...D0 }; muted = false; Q.length = 0; sending = false; lastSend = 0; wake = 0; mem = new Map(); memSent = null; statMem = null; risk = null; }

// ── 보낸 표시 (창이 여러 개여도 한 번만)
let memSent = null, statMem = null;
const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };
function sentMap() {
  const l = ls();
  if (l) { try { const o = JSON.parse(l.getItem(SENT_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } }
  return (memSent ||= {});
}
function markSent(key) {
  const m = sentMap(), t = D.now();
  m[key] = t;
  const ks = Object.keys(m).filter(k => t - m[k] < TG.sentTtlMs).sort((a, b) => m[a] - m[b]).slice(-TG.sentMax);
  const o = Object.fromEntries(ks.map(k => [k, m[k]]));
  const l = ls(); if (l) { try { l.setItem(SENT_KEY, JSON.stringify(o)); } catch { /* 꽉 참: 그래도 보냄 */ } } else memSent = o;
}
const wasSent = key => key in sentMap();
export function tgStat() {
  const l = ls();
  if (l) { try { const o = JSON.parse(l.getItem(STAT_KEY) || 'null'); if (o && typeof o === 'object') return { ok: +o.ok || 0, fail: +o.fail || 0, err: String(o.err || ''), errAt: +o.errAt || 0, okAt: +o.okAt || 0, sum: String(o.sum || '') }; } catch { /* 새로 */ } }
  return (statMem ||= { ok: 0, fail: 0, err: '', errAt: 0, okAt: 0, sum: '' });
}
function statSet(p) { const s = { ...tgStat(), ...p }; const l = ls(); if (l) { try { l.setItem(STAT_KEY, JSON.stringify(s)); } catch { /* 그대로 */ } } else statMem = s; return s; }

// ── 줄 · 보내기
const Q = [];
let sending = false, lastSend = 0, wake = 0;
// 줄에 넣기만 하고 바로 돌아옴 (절대 throw 안 함). key 가 이미 보낸 것이면 안 넣음
// ☁️ v226 서버 보기 모드면 이 폰은 안 보냄 (서버가 보냄 · 두 번 안 가게)
let muted = false;
export const tgMute = v => { muted = !!v; };
export const tgMuted = () => muted;
export function tgSend(text, key = '', cfg = null) {
  try {
    if (muted) return false;
    const c = cfg || D.cfg();
    if (!tgReady(c)) return false;
    if (key && (wasSent(key) || Q.some(x => x.key === key))) return false;
    if (key) markSent(key); // 넣는 순간 표시 (다른 창·겹친 저장이 또 넣지 않게)
    Q.push({ text: String(text).slice(0, TG.maxLen), key });
    const drop = Q.length - TG.maxQueue;
    if (drop > 0) { Q.splice(0, drop); statSet({ fail: tgStat().fail + drop, err: `줄이 넘쳐 ${drop}개 버림`, errAt: D.now() }); } // 버린 것도 ⚙ 에 흔적
    pump();
    return true;
  } catch { return false; }
}
export const tgQueue = () => Q.map(x => x.text);
function pump() {
  if (sending || !Q.length) return;
  try { if (!tgReady(D.cfg())) { Q.length = 0; return; } } catch { Q.length = 0; return; } // 그사이 끔·토큰 지움 → 버림
  const wait = lastSend + TG.gapMs - D.now();
  if (wait > 0) { if (!wake) { wake = 1; D.later(() => { wake = 0; pump(); }, wait); } return; }
  // 몰리면 묶음: 앞에서부터 길이 한도 안에서 최대 batchMax 개
  const take = [];
  let len = 0;
  while (Q.length && take.length < TG.batchMax && len + Q[0].text.length + 2 <= TG.maxLen) { const x = Q.shift(); take.push(x); len += x.text.length + 2; }
  if (!take.length) take.push(Q.shift());
  sending = true; lastSend = D.now();
  post('sendMessage', { text: take.map(x => x.text).join('\n\n'), disable_web_page_preview: true })
    .then(r => { statSet({ ok: tgStat().ok + 1, okAt: D.now() }); return r; })
    .catch(e => {
      statSet({ fail: tgStat().fail + 1, err: errWord(e), errAt: D.now() });
      // 한 번만 다시: 429(retry_after 뒤) · 네트워크 끊김·5xx(5초 뒤). 8초 초과는 이미 갔을 수 있어 안 다시 보냄(중복 막기)
      const wait = e?.retry > 0 ? Math.min(60, e.retry) * 1e3 : e?.net ? TG.retryMs : 0;
      if (wait > 0 && !take[0].again) { for (const x of take.reverse()) Q.unshift({ ...x, again: 1 }); lastSend = D.now() + wait - TG.gapMs; }
    })
    .finally(() => { sending = false; if (Q.length) pump(); });
}
// 오류 글: 토큰·주소 없이 짧게
function errWord(e) {
  const m = String(e?.word || e?.name === 'AbortError' && '8초 안에 답 없음' || e?.message || e || '오류');
  return m.replace(/bot\d+:[\w-]+/g, 'bot…').replace(/\d{5,}:[\w-]{20,}/g, '…').slice(0, 80);
}
// api.telegram.org 로만 (토큰은 주소에만, 기록·오류 글엔 안 남김)
async function post(method, body, cfg = D.cfg()) {
  const tok = tgTok(cfg.tgToken);
  if (!tokOk(tok)) throw Object.assign(new Error('토큰 모양이 아니에요'), { word: '토큰 모양이 아니에요' });
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let t = null;
  try {
    const run = Promise.resolve().then(() => D.fetch(`${TG.api}/bot${tok}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(method === 'sendMessage' ? { chat_id: String(cfg.tgChat).trim(), ...body } : body), ...(ctl ? { signal: ctl.signal } : {}), cache: 'no-store', referrerPolicy: 'no-referrer' }))
      .catch(e => { throw ctl?.signal?.aborted ? e : Object.assign(new Error(`연결 안 됨 · ${String(e?.message || e).slice(0, 60)}`), { net: 1 }); }); // 네트워크 끊김 → 한 번 다시
    run.catch(() => {}); // 8초가 먼저면 늦은 오류는 버림
    const late = new Promise((_, no) => { t = setTimeout(() => { try { ctl?.abort(); } catch { /* 그대로 */ } no(Object.assign(new Error('timeout'), { word: '8초 안에 답 없음' })); }, TG.timeoutMs); });
    late.catch(() => {}); // 끝난 뒤 늦게 와도 처리 안 된 오류로 안 남김
    const r = await Promise.race([run, late]);
    const j = await Promise.race([Promise.resolve().then(() => r.json()).catch(() => null), late]); // 본문 읽기도 같은 8초 안에
    if (!r.ok || !j?.ok) {
      const code = r.status || j?.error_code || 0;
      const word = code === 401 ? '토큰이 틀려요 (401)' : code === 400 ? '채팅 ID 가 틀리거나 봇에게 먼저 말을 안 걸었어요 (400)' : code === 403 ? '봇이 막혀 있어요 (403)' : code === 429 ? '너무 자주 보냄 (429)' : `텔레그램 오류 ${code}`;
      throw Object.assign(new Error(word), { word, retry: code === 429 ? +(j?.parameters?.retry_after || 5) : 0, net: code >= 500 ? 1 : 0 });
    }
    return j.result;
  } finally { if (t) clearTimeout(t); }
}

// ── ⚙ 버튼: 채팅 찾기 (getUpdates → 가장 최근 개인 채팅) · 시험 보내기
export async function tgFindChat(cfg) {
  try {
    const res = await post('getUpdates', { limit: 50, timeout: 0, allowed_updates: ['message'] }, cfg);
    const ms = (Array.isArray(res) ? res : []).map(u => u?.message || u?.edited_message).filter(m => m?.chat?.type === 'private');
    if (!ms.length) return { ok: false, why: '봇에게 아무 말이나 먼저 보내고 다시 눌러 주세요' };
    const m = ms.sort((a, b) => (b.date || 0) - (a.date || 0))[0];
    return { ok: true, id: String(m.chat.id), who: String(m.chat.first_name || m.chat.username || '').slice(0, 20) };
  } catch (e) { return { ok: false, why: errWord(e) }; }
}
export async function tgTest(cfg) {
  try {
    if (!tokOk(cfg?.tgToken)) return { ok: false, why: '봇 토큰을 넣어 주세요' };
    if (!chatOk(cfg?.tgChat)) return { ok: false, why: "채팅 ID 가 없어요 ('채팅 찾기')" };
    await post('sendMessage', { text: `✈️ 픽셀 트레이딩 알림 시험 · ${modeKo(cfg.mode)}` }, cfg);
    statSet({ ok: tgStat().ok + 1, okAt: D.now() });
    return { ok: true };
  } catch (e) { statSet({ fail: tgStat().fail + 1, err: errWord(e), errAt: D.now() }); return { ok: false, why: errWord(e) }; }
}

// ── 매수: 엔진 저장(save) 때 한 곳에서 (새 보유 · 더 산 양). 체결된 보유만 positions 에 들어가므로 안 사진 주문은 알림 없음
let mem = new Map(); // id → 산 금액 합계 (origCost)
// 🔁 v227 넘겨받은 뒤: 지금 보유를 '이미 알린 것'으로 (보내지 않음) → 받은 보유를 새 매수로 다시 알리지 않음
export function tgPrime(eng) {
  try { for (const p of eng?.st?.positions || []) if (p?.id) mem.set(p.id, Math.max(+(p.origCost || p.cost) || 0, mem.get(p.id) || 0)); } catch { /* 알림만 */ }
}
export function tgWatch(eng) {
  try {
    const cfg = eng?.cfg || {};
    if (!tgReady(cfg)) return;
    const now = D.now(), ps = eng.st?.positions || [], seen = new Set();
    for (const p of ps) {
      if (!p?.id) continue;
      seen.add(p.id);
      const bought = +(p.origCost || p.cost) || 0, was = mem.get(p.id);
      mem.set(p.id, Math.max(bought, was || 0));
      if (cfg.tgBuy === false) continue;
      if (was == null) { if (now - (+p.openedAt || 0) < TG.newMin * 60e3) tgSend(buyText(p, cfg), `b:${p.id}`, cfg); }
      else if (bought - was >= TG.addMinKRW) tgSend(buyText(p, cfg, bought - was), `a:${p.id}:${Math.round(bought)}`, cfg);
    }
    for (const id of [...mem.keys()]) if (!seen.has(id)) mem.delete(id);
    riskWatch(eng, cfg, now);
  } catch { /* 알림은 매매에 영향 없음 */ }
}
// ── 매도: engine.close 한 곳 (절반·일부 포함 · '수동 정리'(계좌에 이미 없음)·안 팔림은 안 보냄)
export function tgSell(pos, x, cfg) {
  try {
    if (!wants(cfg, 'tgSell')) return;
    const n = (pos?.outs || []).length;
    tgSend(sellText({ name: pos?.name, market: pos?.market, mode: pos?.mode, ...x }, cfg), `s:${pos?.id}:${x.half ? 'h' + n : 'f'}`, cfg);
  } catch { /* 그대로 */ }
}

// ── 위험: 하루 손실 한도 · 브레이커 · 새 매수 멈춤 · 큰 오류(손절 매도가 안 됨)
let risk = null;
function riskWatch(eng, cfg, now) {
  const st = eng.st || {}, day = st.day || {}, d = day.date || kstDate(now);
  // 엔진과 같은 기준 (engine.js lossLeft · risk.js entryBlock): 실현 + 오늘 평가 손익 · 시작 자산 없으면 지금 자산 · day.blocked 도 멈춤
  let base = +day.startEquity || 0, un = 0;
  if (!(base > 0)) { try { base = +eng.equity() || 0; } catch { base = 0; } }
  try { un = +eng.dayUnreal?.() || 0; } catch { un = 0; }
  const loss = (+day.realized || 0) + (Number.isFinite(un) ? un : 0);
  const lim = !!day.blocked || (base > 0 && +cfg.dailyLossPct > 0 && loss <= -base * cfg.dailyLossPct / 100);
  let lv = 'healthy'; try { lv = eng.brakeLevel || 'healthy'; } catch { /* 그대로 */ }
  const cur = { kill: !!st.kill, lim, lv };
  const was = risk; risk = cur;
  if (!was || !wants(cfg, 'tgRisk')) return;
  const h = Math.floor(now / 3600e3);
  if (cur.kill && !was.kill) tgSend('⚠ 새 매수 멈춤 · 보유 손절·정리는 계속', `k:${h}`, cfg);
  if (cur.lim && !was.lim) tgSend(day.blocked ? `⚠ 오늘 새 매수 멈춤 · ${String(day.blocked).slice(0, 60)}` : `⚠ 하루 손실 한도 −${cfg.dailyLossPct}% 도달 · 오늘 새 매수 멈춤 (${sgn(loss)}${won(Math.abs(loss))}원 · 평가 포함)`, `L:${d}`, cfg);
  if ((cur.lv === 'constrained' || cur.lv === 'stopped') && cur.lv !== was.lv) tgSend(`⚠ 브레이크 ${cur.lv === 'stopped' ? '정지' : '매수 중단'} · 오류·거절이 이어짐`, `B:${cur.lv}:${h}`, cfg);
}
export function tgRisk(text, key, cfg) { try { if (wants(cfg, 'tgRisk')) tgSend(`🚨 ${text}`, key, cfg); } catch { /* 그대로 */ } }

// ── 하루 요약: 한국 시간 자정이 지나 처음 볼 때 어제 것 (23:55~24:00 매도도 들어감) · 지금 모드 거래만 (모드를 바꾼 날 섞이지 않게)
export function tgDaily(cfg, trades = [], now = D.now()) {
  try {
    if (!wants(cfg, 'tgDaily') || cfg.tgDaily !== true) return null;
    const y = kstDate(now - 86400e3), last = tgStat().sum;
    if (!last) { statSet({ sum: y }); return null; } // 처음 켬: 지난날은 안 보냄
    if (last >= y) return null;
    const d = y, md = cfg.mode || 'dry';
    const ts = trades.filter(t => t?.at && kstDate(Date.parse(t.at)) === d && !t.gone && (!t.mode || t.mode === md));
    const pnl = ts.reduce((s, t) => s + (+t.pnl || 0), 0), w = ts.filter(t => t.pnl > 0).length;
    const txt = ts.length ? `📊 하루 요약 ${d.slice(5)} · 매도 ${ts.length}번 (이익 ${w} · 손실 ${ts.length - w}) · ${sgn(pnl)}${won(Math.abs(pnl))}원 · ${modeKo(cfg.mode)}` : `📊 하루 요약 ${d.slice(5)} · 거래 없음 · ${modeKo(cfg.mode)}`;
    statSet({ sum: d });
    tgSend(txt, `D:${d}`, cfg);
    return txt;
  } catch { return null; }
}

// ⚙ 상태 한 줄
export function tgStatusLine(cfg = {}) {
  const s = tgStat(), t = ms => ms ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '';
  const on = tgReady(cfg) ? '켜짐' : cfg.tgOn === false ? '꺼짐' : !tokOk(cfg.tgToken) ? '꺼짐 (토큰 없음)' : '꺼짐 (채팅 ID 없음)';
  return `✈️ ${on} · 보냄 ${s.ok} · 실패 ${s.fail}${s.err ? ` · 마지막 오류 ${t(s.errAt)} ${s.err}` : ''}`;
}

// ── ⚙ 칸 채우기 · 저장 (main.js)
export function tgFormFill(f, c) {
  const E = f?.elements; if (!E?.tgOn) return;
  E.tgOn.value = String(c.tgOn !== false);
  E.tgToken.value = c.tgToken || ''; E.tgChat.value = c.tgChat || '';
  for (const k of ['tgBuy', 'tgSell', 'tgRisk']) if (E[k]) E[k].value = String(c[k] !== false);
  if (E.tgDaily) E.tgDaily.value = String(c.tgDaily === true);
}
export function tgFormSave(f, c) {
  const E = f?.elements; if (!E?.tgOn) return;
  c.tgOn = E.tgOn.value !== 'false';
  c.tgToken = tgTok(E.tgToken.value) || E.tgToken.value.trim(); c.tgChat = E.tgChat.value.trim();
  for (const k of ['tgBuy', 'tgSell', 'tgRisk']) if (E[k]) c[k] = E[k].value !== 'false';
  if (E.tgDaily) c.tgDaily = E.tgDaily.value === 'true';
}
// ⚙ 버튼 · 1분마다 하루 요약 (main.js 가 한 번 부름)
export function tgSetup({ form, out, cfg, trades }) {
  const f = form, o = out, now = () => ({ ...cfg(), ...(f ? { tgToken: f.elements.tgToken.value.trim(), tgChat: f.elements.tgChat.value.trim(), tgOn: true } : {}) });
  const show = t => { if (o) o.textContent = t; };
  const line = () => show(tgStatusLine(cfg()));
  f?.querySelector('#tg-find')?.addEventListener('click', async () => {
    show('… 찾는 중');
    const r = await tgFindChat(now());
    if (r.ok) { f.elements.tgChat.value = r.id; f.elements.tgChat.dispatchEvent(new Event('input', { bubbles: true })); show(`✓ 채팅 ID ${r.id}${r.who ? ` (${r.who})` : ''} · 저장을 눌러 주세요`); } else show(`✗ ${r.why}`);
  });
  f?.querySelector('#tg-test')?.addEventListener('click', async () => {
    show('… 보내는 중');
    const r = await tgTest(now());
    show(r.ok ? '✓ 보냈어요. 텔레그램을 확인하세요' : `✗ ${r.why}`);
  });
  line();
  const tick = () => { try { tgDaily(cfg(), trades()); } catch { /* 그대로 */ } };
  tick(); setInterval(tick, 60e3);
  return { line };
}
