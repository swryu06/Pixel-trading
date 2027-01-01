// 🔁 v228.207 은호 → 규리 → 텔레그램 승인 루프 (대표님 승인 · 코드 · AI 0원 · 제안·버튼은 서버 페이지만)
//  ① 🔬 은호: 하루 한 번(한국 15:35~23:15) 숫자 1개만 골라 proposal.json 에만 적음 (설정·다른 기록은 안 씀)
//     고를 때는 기록의 앞 절반만 봄 → 뒤 절반은 규리만 보는 '처음 보는 시험지'
//  ② 🧮 규리: proposal.json 을 읽어 시간 순 앞·뒤 절반을 다시 셈 · 양쪽 다 비용(수수료+미끄러짐) 뺀 평균과 합계가 지금보다 나아야 통과
//  ③ ✈️ 통과한 것만 텔레그램 [승인]·[거절] · 24시간 답이 없으면 버림 · 설정한 대표님 채팅에서 누른 것만 받음
//  ④ 승인 → 예전 값 백업을 먼저 저장·확인 → 새 값 · 그 뒤 최근 회의 매매 15번 합계가 손해면 예전 값으로 되돌리고 알림
//  바꿀 수 있는 것은 아래 AP_KNOBS 뿐 (회의 점수 계산 숫자). 실전 잠금·하루 손실 한도·비상 정지·장부·주문 크기는 목록에 없고, 목록 밖은 읽지도 쓰지도 않음
//  proposal.json = 앱 전용 파일 칸(OPFS · 서버 크롬 안) → 서버 프로그램은 안 바뀜 (다시 깔 필요 없음) · 그 칸이 없는 브라우저면 'apLoopProp' 기록에 같은 글
import { load, save } from './store.js';
import { TG, tgTok, tgReady, tgSend, tgMuted } from './notify.js';
import { ehDeps, ehMode, ehFinding } from './labeh.js';
import { labKst } from './lab.js';

const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
export const AP = Object.freeze({
  key: 'apLoopSt', file: 'proposal.json', prop: 'apLoopProp', from: 15 * 60 + 35, to: 23 * 60 + 15, ttlMs: 24 * 3600e3, trades: 15,
  minHalf: 10, minDays: 2, minDiff: 3, keepN: 0.5, edge: 0.02, sameMs: 3600e3, restMs: 7 * 864e5, retryMs: 5 * 60e3, hist: 30, everyMs: 60e3,
});
const staff = (ko, tk = null) => Object.freeze({ ko: `${ko} 점수 세기`, def: 1, min: 0.5, max: 1.5, step: 0.25, x: 1, tk });
export const AP_KNOBS = Object.freeze({
  need: Object.freeze({ ko: '회의 통과 기준 더하기', def: 0, min: -0.5, max: 1, step: 0.25 }),
  CH: staff("'이미 오른 정도' 보정"), TARO: staff('민재(차트)', ['TARO', 'TARO_CODE']), DIANA: staff('재윤'), NOVA: staff('기찬(뉴스)'), LEVI: staff('헌재'), VIBE: staff('영민'), TAPE: staff('하준'),
});
const knob = k => (typeof k === 'string' && Object.hasOwn(AP_KNOBS, k) ? AP_KNOBS[k] : null);
export const apOk = (k, v) => { const K = knob(k); return !!K && fin(v) && v >= K.min - 1e-9 && v <= K.max + 1e-9; };
const show = (k, v) => (AP_KNOBS[k]?.x ? `×${r2(v)}` : `${v >= 0 ? '+' : '−'}${Math.abs(r2(v))}점`);

// ── 상태 { day, skip, cur, live: [{id,k,from,to,at}], vals: {k: v}, log: [[때, k, 값]], bak: {k: {v, at, id}}, hist }
export function apLoad() { let v = null; try { v = load(AP.key, null); } catch { v = null; } return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
const put = v => { save(AP.key, v); return v; };
// 지금 값 (목록 밖·범위 밖·깨진 값 = 기본값)
export function apVal(k, v = apLoad()) { const K = knob(k), x = v?.vals && Object.hasOwn(v.vals, k) ? v.vals[k] : NaN; return !K ? 0 : apOk(k, x) ? x : K.def; }
export const apVals = () => { const v = apLoad(), o = {}; for (const k of Object.keys(AP_KNOBS)) o[k] = apVal(k, v); return o; };
// 그때 쓰던 값 (옛 줄을 다시 셀 때)
export function apValAt(k, t, log = []) { let x = AP_KNOBS[k].def; for (const l of log || []) if (l?.[1] === k && l[0] <= t && apOk(k, l[2])) x = l[2]; return x; }

// ── 점수판 줄에 직원 몫을 적음 (agents.js 가 회의마다 부름 → 그 회의의 줄에만 붙음)
let teamAt = 0, team = new Map();
export function apMark(rows, now = Date.now()) { teamAt = now; team = new Map(rows); }
export function apTeam(m, now = Date.now()) { const c = now - teamAt < 20 * 60e3 ? team.get(m) : null; return c ? { apc: c } : {}; }

// ── 다시 셈: 점수판 줄 → { t, m, d(점수 − 기준), net(비용 뺀 %) , c(이 숫자의 몫 · 1배일 때) }
const costOf = cfg => (Math.max(0, +cfg?.feePct || 0) + Math.max(0, +cfg?.slippagePct || 0)) * 2;
export function apRows(preds, k, cfg = {}, log = []) {
  const out = [], K = AP_KNOBS[k], cost = costOf(cfg);
  for (const p of preds || []) {
    if (p?.src !== 'TEAM' || p.ai0 || p.hv || !fin(p.xr) || !fin(p.total) || !fin(p.need)) continue;
    const t = Date.parse(p.at); if (!fin(t)) continue;
    const used = apValAt(k, t, log);
    let c = 0;
    if (K.x) { const raw = k === 'CH' ? (p.parts ? +p.parts.CH || 0 : NaN) : p.apc && typeof p.apc === 'object' ? +p.apc[k] || 0 : NaN; if (!fin(raw)) continue; c = raw / used; }
    const rt = Math.max(0, +p.rt || 0); // xr 은 이미 rt 를 뺀 값 → 설정 비용(수수료+미끄러짐 왕복)이 더 크면 그만큼 더 뺌
    out.push({ t, m: p.market, net: p.xr - Math.max(0, cost - rt), d: (p.cbA && fin(p.tB) ? p.tB : fin(p.tSu) ? p.tSu : p.total) - p.need /* 실제로 기준과 견준 합계 (📐 자리·🤝 가점 포함) */, used, c });
  }
  return out.sort((a, b) => a.t - b.t);
}
const passes = (r, k, v) => (AP_KNOBS[k].x ? r.d + r.c * (v - r.used) : r.d - (v - r.used)) >= -1e-9;
// 같은 코인 60분 안은 한 번
function pick(rows, k, v) { const last = new Map(), out = []; for (const r of rows) { if (!passes(r, k, v)) continue; const a = last.get(r.m); if (a != null && r.t - a < AP.sameMs) continue; last.set(r.m, r.t); out.push(r); } return out; }
const stat = a => { const s = a.reduce((x, r) => x + r.net, 0); return { n: a.length, sum: r3(s), mean: a.length ? r3(s / a.length) : 0, days: new Set(a.map(r => labKst(r.t).day)).size }; };
// 시간 순 반으로 (같은 회의의 줄은 안 가름)
export function apHalves(rows) { if (rows.length < 2) return [rows, []]; const cut = rows[Math.floor(rows.length / 2)].t; return [rows.filter(r => r.t < cut), rows.filter(r => r.t >= cut)]; }
export function apHalf(rows, k, from, to) {
  const A = pick(rows, k, from), B = pick(rows, k, to), a = stat(A), b = stat(B), key = r => `${r.m}|${r.t}`, ka = new Set(A.map(key)), kb = new Set(B.map(key));
  const diff = A.filter(r => !kb.has(key(r))).length + B.filter(r => !ka.has(key(r))).length;
  const enough = a.n >= AP.minHalf && b.n >= AP.minHalf && a.days >= AP.minDays && b.days >= AP.minDays && diff >= AP.minDiff && b.n >= a.n * AP.keepN;
  return { a, b, diff, enough, ok: enough && b.mean >= a.mean + AP.edge && b.sum > a.sum };
}

// ── proposal.json (앱 전용 파일 칸)
const dirOf = () => globalThis.navigator?.storage?.getDirectory?.();
export const apFile = {
  async write(o) {
    const s = JSON.stringify(o, null, 1);
    try { const d = await dirOf(); if (d) { const f = await d.getFileHandle(AP.file, { create: true }), w = await f.createWritable(); await w.write(s); await w.close(); try { save(AP.prop, null); } catch { /* 파일이 우선 */ } return 'file'; } } catch { /* 아래 */ }
    save(AP.prop, s); return 'store';
  },
  async read() {
    let s = null; try { s = load(AP.prop, null); } catch { s = null; }
    if (typeof s !== 'string') { try { const d = await dirOf(); if (d) s = await (await (await d.getFileHandle(AP.file)).getFile()).text(); } catch { s = null; } }
    try { return JSON.parse(s); } catch { return null; }
  },
};

const newId = () => { const a = new Uint8Array(6); globalThis.crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
const histPut = (v, c, st, now, why = '') => { v.hist = [...(Array.isArray(v.hist) ? v.hist : []), { at: now, id: c.id, k: c.k, from: c.from, to: c.to, st, ...(why ? { why: String(why).slice(0, 80) } : {}) }].slice(-AP.hist); };

// ① 은호: 앞 절반만 보고 가장 나아지는 숫자 1개 (한 칸만)
export function apPick(preds, cfg, v, now) {
  const on = new Set((v.live || []).filter(x => !x.ok).map(x => x.k)); let best = null;
  for (const [k, K] of Object.entries(AP_KNOBS)) {
    if (on.has(k)) continue; // 시험 중(15번 전)인 숫자는 안 건드림
    const from = apVal(k, v), front = apHalves(apRows(preds, k, cfg, v.log))[0];
    for (const s of [-K.step, K.step]) {
      const to = r2(from + s); if (!apOk(k, to)) continue;
      if ((v.hist || []).some(h => h?.k === k && h.to === to && now - h.at < AP.restMs)) continue; // 7일 안에 낸 것은 또 안 냄
      const h = apHalf(front, k, from, to); if (!h.ok) continue;
      const g = h.b.mean - h.a.mean; if (!best || g > best.g) best = { k, from, to, g };
    }
  }
  return best && { k: best.k, from: best.from, to: best.to };
}
// ② 규리: 적힌 제안을 처음부터 다시 셈
export function apJudge(p, preds, cfg, v) {
  if (!p || !knob(p.k) || !apOk(p.k, p.to) || p.from !== apVal(p.k, v) || Math.abs(p.to - p.from) > AP_KNOBS[p.k].step + 1e-9 || p.to === p.from) return { ok: false, why: '제안이 규칙 밖' };
  const [f, b] = apHalves(apRows(preds, p.k, cfg, v.log)).map(h => apHalf(h, p.k, p.from, p.to));
  const why = !f.enough || !b.enough ? '기록 모자람' : !f.ok ? '앞 절반에서 안 나음' : !b.ok ? '뒤 절반에서 안 나음' : '';
  return { ok: f.ok && b.ok, why, h1: f, h2: b };
}

// ③ 텔레그램
let F = (...a) => globalThis.fetch(...a);
export const apDeps = o => { if (o?.fetch) F = o.fetch; };
export const apCall = (...a) => call(...a); let ALSO = null; export const apAlso = f => { ALSO = f; }; // ⚖ v228.242 청문회 버튼도 같은 받는 곳에서
async function call(cfg, method, body) {
  const tok = tgTok(cfg?.tgToken); if (!tok || tgMuted()) return null;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TG.timeoutMs);
  try { const r = await F(`${TG.api}/bot${tok}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal, cache: 'no-store', referrerPolicy: 'no-referrer' }), j = await r.json(); return j?.ok ? j.result : null; } catch { return null; } finally { clearTimeout(t); }
}
const pc = x => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}%`;
const hLine = (ko, h) => `${ko}: ${h.a.n}번 평균 ${pc(h.a.mean)} → ${h.b.n}번 평균 ${pc(h.b.mean)}`;
export const apText = c => [`🔁 은호 제안 · 규리 통과`, `${AP_KNOBS[c.k].ko}: ${show(c.k, c.from)} → ${show(c.k, c.to)}`, hLine('앞 절반', c.h1), hLine('뒤 절반', c.h2), `(수수료+미끄러짐 뺀 값 · 과거 기록 계산이라 앞으로를 보장하지 않아요)`, `승인 뒤 회의 매매 ${AP.trades}번 합계가 손해면 저절로 되돌려요. 24시간 답이 없으면 버려요.`].join('\n');
async function sendAsk(cfg, now) {
  let v = apLoad(); const c = v.cur; if (c?.st !== 'ready' || now - (+c.tryAt || 0) < AP.retryMs) return;
  c.tryAt = now; put(v);
  const r = await call(cfg, 'sendMessage', { chat_id: String(cfg.tgChat).trim(), text: apText(c), reply_markup: { inline_keyboard: [[{ text: '✅ 승인', callback_data: `ap:y:${c.id}` }, { text: '❌ 거절', callback_data: `ap:n:${c.id}` }]] } });
  v = apLoad(); if (!r || v.cur?.id !== c.id || v.cur.st !== 'ready') return;
  v.cur = { ...v.cur, st: 'sent', sentAt: now, mid: +r.message_id || 0 }; put(v);
}
const ending = (cfg, c, line) => { if (c?.mid) call(cfg, 'editMessageText', { chat_id: String(cfg.tgChat).trim(), message_id: c.mid, text: `${apText(c)}\n\n${line}` }); };

// ④ 승인 → 백업 먼저 → 새 값
// 보냈는데 답을 못 받은 경우(ready + tryAt)도 버튼은 온 것 → 받음
const asked = (c, id) => !!c && c.id === id && (c.st === 'sent' || (c.st === 'ready' && c.tryAt > 0));
export function apAccept(id, now = Date.now()) {
  let v = apLoad(); const c = v.cur;
  if (!asked(c, id)) return { ok: false, line: '이미 끝난 제안이에요' };
  const drop = (st, why, line) => { histPut(v, c, st, now, why); v.cur = null; put(v); return { ok: false, line, c }; };
  if (now - (c.sentAt || c.at) >= AP.ttlMs) return drop('exp', '24시간 지남', '⌛ 24시간이 지나 버렸어요 (안 바꿈)');
  if (!apOk(c.k, c.to) || apVal(c.k, v) !== c.from) return drop('no', '그사이 값이 바뀜', '⚠ 그사이 값이 달라져 안 바꿨어요');
  v.bak = { ...(v.bak || {}), [c.k]: { v: c.from, at: now, id } }; put(v);
  v = apLoad(); if (v.bak?.[c.k]?.id !== id || v.bak[c.k].v !== c.from) return { ok: false, line: '⚠ 백업을 저장하지 못해 안 바꿨어요. 다시 눌러 주세요' };
  v.vals = { ...(v.vals || {}), [c.k]: c.to }; v.log = [...(v.log || []), [now, c.k, c.to]].slice(-60);
  v.live = [...(v.live || []).filter(x => x.k !== c.k), { id, k: c.k, from: c.from, to: c.to, at: now }];
  histPut(v, c, 'on', now); v.cur = null; put(v);
  if (apVal(c.k) !== c.to) return { ok: false, line: '⚠ 저장하지 못했어요 (예전 값 그대로)', c };
  return { ok: true, line: `✅ 승인 → ${AP_KNOBS[c.k].ko} ${show(c.k, c.to)} 적용 (예전 값 ${show(c.k, c.from)} 백업함)`, c };
}
export function apReject(id, now = Date.now()) {
  const v = apLoad(), c = v.cur; if (!asked(c, id)) return { ok: false, line: '이미 끝난 제안이에요' };
  histPut(v, c, 'no', now, '대표님 거절'); v.cur = null; put(v); return { ok: true, line: '❌ 거절 → 안 바꿨어요', c };
}
// 대표님 채팅에서 누른 것만 (개인 채팅이면 누른 사람도 확인)
export function apClick(q, cfg, now = Date.now()) {
  const chat = String(cfg?.tgChat ?? '').trim(), m = /^ap:([yn]):([0-9a-f]{12})$/.exec(String(q?.data || ''));
  if (!m || !chat || String(q?.message?.chat?.id) !== chat || (!chat.startsWith('-') && String(q?.from?.id) !== chat)) return null;
  const r = m[1] === 'y' ? apAccept(m[2], now) : apReject(m[2], now);
  call(cfg, 'answerCallbackQuery', { callback_query_id: String(q.id), text: r.line.slice(0, 190) }); if (r.c) ending(cfg, { ...r.c, mid: +q.message.message_id || r.c.mid }, r.line);
  return r;
}
// 🔬 은호 수첩이 1분마다 받는 getUpdates 에 버튼 답(callback_query)도 같이 받음 (따로 받으면 서로 순번을 빼앗음)
export const apFetch = (cfgOf, f = (...a) => globalThis.fetch(...a)) => async (u, init) => {
  if (!String(u).endsWith('/getUpdates')) return f(u, init);
  let b = init; try { const o = JSON.parse(init.body); b = { ...init, body: JSON.stringify({ ...o, allowed_updates: [...new Set([...(o.allowed_updates || []), 'callback_query'])] }) }; } catch { b = init; }
  const r = await f(u, b), j = await r.json();
  if (j?.ok && Array.isArray(j.result)) for (const x of j.result) if (x?.callback_query) { try { apClick(x.callback_query, cfgOf()) || ALSO?.(x.callback_query); } catch { /* 다음 답 */ } }
  return { ok: r.ok, status: r.status, json: async () => j };
};

// ↩ 되돌리기: 이 숫자가 바뀐 뒤 산 회의 매매(지금 모드 · 유진 길 아님)의 최근 15번 합계(원)
const openAt = t => Date.parse(t?.opened) || 0, closeAt = t => Date.parse(t?.at) || 0;
export const apTrades = (trades, x, md = 'live') => (trades || []).filter(t => t && !t.gone && fin(+t.pnl) && Number.isInteger(t.mno) && (t.mode || 'dry') === md && !/^(desk|hunt|sqzh|tk:)/.test(String(t.via || '')) && openAt(t) >= x.at).sort((a, b) => closeAt(a) - closeAt(b));
export function apGuard(trades, now = Date.now(), md = 'live') {
  const v = apLoad(), back = []; let ch = false;
  for (const x of v.live || []) {
    const T = apTrades(trades, x, md); if (T.length < AP.trades) { if (x.n !== T.length) { x.n = T.length; ch = true; } continue; }
    const sum = Math.round(T.slice(-AP.trades).reduce((s, t) => s + +t.pnl, 0));
    if (sum < 0) back.push({ ...x, sum }); else if (!x.ok || x.sum !== sum) { x.ok = 1; x.n = AP.trades; x.sum = sum; ch = true; }
  }
  for (const x of back) {
    const old = v.bak?.[x.k], to = old?.id === x.id && apOk(x.k, old.v) ? old.v : x.from;
    v.vals = { ...v.vals, [x.k]: to }; v.log = [...(v.log || []), [now, x.k, to]].slice(-60); v.live = v.live.filter(y => y.id !== x.id);
    if (v.cur?.k === x.k) { histPut(v, v.cur, 'no', now, '값이 되돌아감'); v.cur = null; } // 되돌린 값 기준이 아닌 제안은 버림
    histPut(v, x, 'back', now, `${AP.trades}번 합계 ${x.sum}원`); x.now = to; ch = true;
  }
  if (ch) put(v);
  return back;
}

// ── 1분 고리
export async function apTick(eng, { preds = () => [], trades = () => [], now = Date.now(), file = apFile, srv = true } = {}) {
  const cfg = eng?.cfg || {};
  for (const x of apGuard(trades(), now, cfg.mode || 'dry')) tgSend(`↩ 자동 되돌림: ${AP_KNOBS[x.k].ko} ${show(x.k, x.to)} → ${show(x.k, x.now)}\n바꾼 뒤 최근 회의 매매 ${AP.trades}번 합계가 ${x.sum.toLocaleString('ko-KR')}원 손해라 예전 값으로 돌렸어요.`, `ap:b:${x.id}`, cfg);
  if (!srv) return; // 제안·버튼은 서버 페이지만 · 되돌리기는 매매하는 화면 어디서나
  let v = apLoad();
  if (v.cur && now - (+v.cur.sentAt || +v.cur.at || 0) >= AP.ttlMs) { const c = v.cur; histPut(v, c, 'exp', now, '24시간 답 없음'); v.cur = null; put(v); ending(cfg, c, '⌛ 24시간 답이 없어 버렸어요 (안 바꿈)'); }
  if (v.cur?.st === 'ready') { if (tgReady(cfg) && !ehFinding(now)) await sendAsk(cfg, now); return; }
  if (v.cur || ehMode(cfg) === 'off' || !tgReady(cfg)) return;
  const K = labKst(now); if (K.min < AP.from || K.min >= AP.to || v.day === K.day) return;
  v.day = K.day; v.skip = ''; put(v); // 먼저 오늘 했다고 적음 (하루 한 번)
  const P = preds(), p = apPick(P, cfg, v, now), note = s => { const w = apLoad(); w.skip = s; put(w); };
  if (!p) return note('앞 절반에서 나아지는 숫자가 없거나 기록이 모자람');
  const id = newId(); await file.write({ v: 1, id, at: now, by: '은호', ...p });
  const q = await file.read(); if (q?.id !== id) return note('proposal.json 을 못 읽음'); // 규리는 적힌 것만 봄
  v = apLoad(); const j = apJudge(q, P, cfg, v), c = { id, k: q.k, from: q.from, to: q.to, at: now };
  if (!j.ok) { if (knob(q.k)) histPut(v, c, 'fail', now, j.why); v.skip = `규리 불합격 · ${j.why}`; put(v); return; }
  v.cur = { ...c, st: 'ready', h1: j.h1, h2: j.h2 }; put(v);
  if (!ehFinding(now)) await sendAsk(cfg, now);
}
export function apInstall(eng, { on = () => true, srv = false, preds, trades, setI = setInterval } = {}) {
  if (!eng || eng.__apOn) return false; eng.__apOn = true;
  if (srv) ehDeps({ fetch: apFetch(() => eng.cfg || {}) });
  let busy = false;
  setI(async () => { if (busy) return; busy = true; try { if (on() && !eng.roOn) await apTick(eng, { preds, trades, srv }); } catch { /* 다음 분 */ } finally { busy = false; } }, AP.everyMs);
  return true;
}

// ── 화면 (기록 → B1 직원 줄)
const ST = { on: '✅ 승인', no: '❌ 거절', exp: '⌛ 24시간 지남', fail: '🧮 불합격', back: '↩ 되돌림' };
export function apHtml(esc = s => String(s), v = apLoad()) {
  try {
    const name = x => `${AP_KNOBS[x.k].ko} ${show(x.k, x.from)} → ${show(x.k, x.to)}`, L = [];
    L.push(v.cur ? `🔁 승인 기다림: ${name(v.cur)}${v.cur.st === 'sent' ? ' (텔레그램에서 눌러 주세요)' : ' (보내는 중)'}` : `🔁 승인 루프: 매일 15:35~23:15 숫자 1개 제안${v.day ? ` · 마지막 ${v.day.slice(5)}${v.skip ? ` ${v.skip}` : ''}` : ''}`);
    for (const x of v.live || []) L.push(`· 적용 중: ${name(x)} · 회의 매매 ${x.ok ? `최근 ${AP.trades}번 합계 ${(+x.sum || 0).toLocaleString('ko-KR')}원` : `${+x.n || 0}/${AP.trades}번`}`);
    for (const h of (v.hist || []).slice(-3).reverse()) if (knob(h.k)) L.push(`· ${labKst(h.at).day.slice(5)} ${ST[h.st] || ''} ${name(h)}${h.why ? ` (${h.why})` : ''}`);
    return `<p class="note" id="aploop">${L.map(esc).join('<br>')}</p>`;
  } catch { return ''; }
}
