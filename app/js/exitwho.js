// 🧑‍⚖ v228.69 누가 팔았나 (보기·기록만 · 매매는 안 바꿈)
//  · 판 거래마다: 매도를 정한 장치 (목표가 · 시간 손절 · 매도 회의 · 손 · 유의 …) + 손절선을 마지막으로 올린 장치 (🔒 잠금 a/b/c · 유진 잠금 · 지훈 · 벽 · 본전+ · 추적 …)
//  · 손절선 올림은 엔진 본문을 안 바꾸고 고리로: 틱 앞뒤 · 빠른 감시 뒤 · exitAct 앞 · 판매 직전에 '손절선이 올랐나' 보고, 그새 바뀐 표시로 장치를 정함
//    (jhRaise · btcWatch · csAtTarget 은 그 함수를 감싸 이름을 바로 붙임)
//  · 일지 trade.xw = { d: 정한 장치, r?: 올린 장치 } (누적 기록 바로 앞이라 일지·폰에 그대로 감)
//  · 지킨 돈: 🔒 잠금 a/b/c · 유진 잠금은 이미 있는 '안 잠갔다면' 채점 · 다른 장치는 실현 손익
//  · 놓친 돈 (막은 이익): 올린 손절선에 팔렸는데 60분 안에 목표가까지 갔으면 (목표 − 판 값) × 수량 (1분봉 · 1분에 한 줄)
import { load, save } from './store.js';
import { kstTo } from './entry.js';
import * as J from './journal.js';

export const EW = Object.freeze({ key: 'exitWho', keepQ: 120, keepG: 400, waitMin: 62, perMin: 1, days: 7, rows: 15, eps: 1e-9 });
const fin = Number.isFinite;
// 장치 이름 (손절선 올린 장치 + 매도를 정한 장치)
export const DEV = Object.freeze({
  pla: '🔒 본전 보호', plb: '🔒 목표 잠금', plc: '🔒 막판 본전', dlk: '🔒 유진 이익 잠금', jh: '📡 지훈 감시', jhtm: '⏳ 지훈 타임머신', lock: '🗣 회의 목표 잠금',
  wall: '🧱 받침 벽', tp3: '📈 분할 익절 손절선', btc: '₿ BTC 조이기', cs: '⚡ 차트 신호 추적', be: '🛡 본전+', trail: '📉 추적 손절', etc: '❔ 기타 장치',
  stop0: '🛑 처음 손절선', dstop: '🛑 유진 손절선', target: '🎯 목표가', partial: '📈 절반 익절', time: '⏱ 시간 손절', scalp: '⏱ 스캘핑 시간 정리', warn: '⚠ 유의 종목 정리',
  meet: '🗣 매도 회의', hand: '✋ 손으로', cutoff: '⏰ 반납 전 정리', end: '⏹ 끝 정리', gone: '🧹 수동 정리', stale: '😴 제자리 정리', sqzh: '🗜 히스토그램 정리', scout: '🚩 선발대 회수', lot: '🤝 같이 정리', kill: '⛔ 비상 정리', other: '❔ 기타',
});
const RAISE = new Set(['pla', 'plb', 'plc', 'dlk', 'jh', 'jhtm', 'lock', 'wall', 'tp3', 'btc', 'cs', 'be', 'trail', 'etc']);
const STOPW = new Set(['stop', 'trailstop', 'bestop']);
const WHY = { target: 'target', partial: 'partial', time: 'time', tktake: 'time', tkbe: 'target', /* 🎯 v228.121 */ scalptime: 'scalp', scalpmax: 'scalp', warning: 'warn', upwarning: 'warn', meetsell: 'meet', meethalf: 'meet', manual: 'hand', cutoff: 'cutoff', autoend: 'end', srvoff: 'end', gone: 'gone', stale: 'stale', sqzh: 'sqzh', sqzhmax: 'sqzh', scoutavoid: 'scout', lotmerge: 'lot', kill: 'kill' };

// 보유의 장치 표시 모습 (순수 · 바뀐 것으로 누가 올렸나 봄)
export function ewMarks(p) {
  return { pl: p?.pl ? `${p.pl.k || ''}${+p.pl.n || 0}:${+p.pl.s || 0}` : '', plk: p?.pl?.k || '', dl: +p?.dlk?.ap || 0, lk: p?.locked ? 1 : 0, js: p?.jhSkip?.target ? +p.jhSkip.target.at || 1 : 0,
    wl: +p?.wl?.pulled || 0, tp3: p?.tp3 ? String(p.tp3.s ?? '') : '', bt: p?.btcTight ? 1 : 0, be: p?.beDone ? 1 : 0, ck: p?.checked ? 1 : 0, pk: +p?.peak || 0 };
}
// 바뀐 표시 → 장치 (구체적인 것 먼저)
export function ewSrc(a = {}, b = {}) {
  if (b.dl && b.dl !== a.dl) return 'dlk';
  if (b.pl && b.pl !== a.pl && ['a', 'b', 'c'].includes(b.plk)) return 'pl' + b.plk;
  if (b.wl && b.wl !== a.wl) return 'wall';
  if (b.js && b.js !== a.js) return 'jhtm';
  if (b.lk && !a.lk) return 'lock';
  if (b.tp3 && b.tp3 !== a.tp3) return 'tp3';
  if (b.bt && !a.bt) return 'btc';
  if (b.be && !a.be) return 'be';
  if ((b.ck && !a.ck) || (b.pk && b.pk !== a.pk)) return 'trail';
  return 'etc';
}
// 손절선이 올랐나 보고 올린 장치를 적음 (pos.xws = { s: 본 손절선, by, at, mk }) · hint: 감싼 함수가 아는 이름
export function ewSee(pos, hint = '', now = Date.now()) {
  if (!pos || !(+pos.stop > 0)) return null;
  const mk = ewMarks(pos);
  if (!pos.xws) { pos.xws = { s: +(pos.initStop || pos.stop), mk: {} }; } // 처음 봄: 처음 손절선 기준 (이미 올라 있으면 표시로 장치를 정함)
  const w = pos.xws; let out = null;
  if (+pos.stop > +w.s * (1 + EW.eps) + EW.eps) { out = hint && RAISE.has(hint) ? hint : ewSrc(w.mk || {}, mk); w.by = out; w.at = now; w.s = +pos.stop; }
  w.mk = mk;
  return out;
}
// 매도를 정한 장치 (순수): trade + 보유 → { d, r? }
export function ewDecide(t, pos = null) {
  const why = String(t?.restWhy && t.why === 'meethalf' ? t.restWhy : t?.why || ''), by = pos?.xws?.by && RAISE.has(pos.xws.by) ? pos.xws.by : '';
  const raised = !!by && +pos?.stop > +(pos?.initStop || 0) * (1 + EW.eps);
  if (t?.mode === 'hand' && why !== 'gone') return { d: 'hand', ...(raised ? { r: by } : {}) };
  if (t?.why === 'meethalf') return { d: 'meet', ...(raised ? { r: by } : {}) }; // 회의가 절반 판 거래는 회의 몫
  if (STOPW.has(why)) {
    if (raised) return { d: by, r: by };
    return { d: pos?.via === 'desk' || t?.via === 'desk' ? 'dstop' : 'stop0' };
  }
  return { d: WHY[why] || (/^kill|비상/.test(why) ? 'kill' : 'other'), ...(raised ? { r: by } : {}) };
}
export const ewOf = t => (t?.xw && DEV[t.xw.d] ? t.xw : t ? ewDecide(t, null) : null); // 예전 거래: 이유만으로
export function ewText(xw) {
  if (!xw || !DEV[xw.d]) return '';
  return `🧑‍⚖ 매도: ${DEV[xw.d]}${xw.r && DEV[xw.r] ? ` (손절선 올린 장치: ${DEV[xw.r]})` : ''}`;
}

// ── 놓친 돈 채점 줄
export function ewLoad() {
  try { const v = load(EW.key, null); if (v && typeof v === 'object') return { q: Array.isArray(v.q) ? v.q : [], g: Array.isArray(v.g) ? v.g : [] }; } catch { /* 새로 */ }
  return { q: [], g: [] };
}
export function ewSave(v) {
  try { if (v.q.length > EW.keepQ) v.q.splice(0, v.q.length - EW.keepQ); if (v.g.length > EW.keepG) v.g.splice(0, v.g.length - EW.keepG); save(EW.key, v); } catch { /* 기록만 */ }
  return v;
}
// 올린 손절선에 팔렸고 목표가가 있으면 줄에 넣음 (순수)
export function ewQueueItem(t, pos, now = Date.now()) {
  const xw = t?.xw; if (!xw?.r || xw.d !== xw.r || !STOPW.has(String(t.restWhy || t.why))) return null;
  const tg = +pos?.target, x = +t.exit, q = +pos?.origQty || +pos?.qty || 0;
  if (!(tg > x) || !(x > 0) || !(q > 0)) return null;
  return { pid: String(t.pid), m: t.market, x, tg, q: +q.toFixed(8), c: now, d: xw.r };
}
// 판 뒤 60분 1분봉 (산 뒤 봉만) → 놓친 원 (목표 닿으면 (목표 − 판 값) × 수량 · 아니면 0) | null (봉 모자람)
export function ewMiss(it, bars) {
  const xs = (bars || []).filter(b => b.t >= it.c && b.t < it.c + 60 * 60e3);
  if (!xs.length || xs.at(-1).t < it.c + 50 * 60e3) return null;
  return xs.some(b => b.h >= it.tg) ? Math.round((it.tg - it.x) * it.q) : 0;
}
const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), h: +k?.high_price })).filter(b => fin(b.t) && b.h > 0).sort((a, b) => a.t - b.t);

// ── 장치별 셈 (지난 7일)
export function ewSum({ trades = [], cfg = {}, now = Date.now(), v = ewLoad(), plRows = [], dlRows = [] } = {}) {
  const dry = cfg.mode === 'dry' || !cfg.mode, from = now - EW.days * 86400e3;
  const T = (trades || []).filter(t => (Date.parse(t?.at) || 0) >= from && ((t.mode || 'dry') === 'dry') === dry);
  const miss = new Map((v.g || []).map(r => [String(r.pid), +r.miss || 0]));
  const pl = new Map((plRows || []).filter(r => r?.live && r.pid).map(r => [String(r.pid), +r.krw || 0]));
  const dev = {}, rows = [];
  for (const t of T) {
    const xw = ewOf(t); if (!xw) continue;
    const pid = String(t.pid ?? ''), at = Date.parse(t.at) || 0;
    let sv = null, cf = 0;
    if (/^pl[abc]$/.test(xw.r || '') && pl.has(pid)) { sv = pl.get(pid); cf = 1; }
    else if (xw.r === 'dlk') { // 유진 잠금 줄은 pid 가 없어 코인 · 판 시각(±90초)으로 찾음
      const q = +t.mr?.q || (+t.pct && +t.entry ? Math.abs(+t.pnl / (+t.pct / 100)) / +t.entry : 0);
      const r = (dlRows || []).find(x => x?.act && x.m === t.market && fin(+x.dl) && Math.abs(+x.t - at) <= 90e3);
      if (r && q > 0) { sv = Math.round(+r.dl / 100 * +t.entry * q); cf = 1; }
    }
    if (sv == null) sv = Math.round(+t.pnl || 0); // 따로 채점이 없으면 실현 손익
    const k = xw.d, o = (dev[k] ||= { k, n: 0, sv: 0, ms: 0, cf: 0 });
    o.n++; o.sv += sv; o.ms += miss.get(pid) || 0; o.cf += cf;
    rows.push({ at, nm: String(t.name || String(t.market || '').slice(4)).slice(0, 16), d: xw.d, ...(xw.r ? { r: xw.r } : {}), pnl: Math.round(+t.pnl || 0), ...(miss.get(pid) ? { ms: miss.get(pid) } : {}) });
  }
  return { dev: Object.values(dev).sort((a, b) => b.n - a.n), rows: rows.sort((a, b) => b.at - a.at).slice(0, EW.rows), n: T.length, dry: dry ? 1 : 0 };
}
// 폰으로 (숫자·정해진 이름만)
export function ewIn(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.dev)) return null;
  const i = n => (fin(+n) ? Math.round(+n) : 0), key = k => (DEV[k] ? k : 'other');
  return { dev: x.dev.slice(0, 40).map(o => ({ k: key(o?.k), n: Math.max(0, i(o?.n)), sv: i(o?.sv), ms: Math.max(0, i(o?.ms)), cf: Math.max(0, i(o?.cf)) })),
    rows: (Array.isArray(x.rows) ? x.rows : []).slice(0, EW.rows).map(r => ({ at: i(r?.at), nm: String(r?.nm || '').slice(0, 16), d: key(r?.d), ...(r?.r && DEV[r.r] ? { r: r.r } : {}), pnl: i(r?.pnl), ...(i(r?.ms) ? { ms: Math.max(0, i(r.ms)) } : {}) })), n: Math.max(0, i(x.n)), dry: x.dry ? 1 : 0 };
}
let cache = null;
export function ewSumC(cfg = {}, now = Date.now()) { // 서버 페이지에서 30초 묶음 (stSlice 가 자주 부름)
  if (cache && now - cache.at < 30e3 && cache.mode === cfg.mode) return cache.v;
  let plRows = [], dlRows = [];
  try { plRows = load('posLock', null)?.rows || []; } catch { plRows = []; }
  try { dlRows = load('deskLockLog', null)?.rows || []; } catch { dlRows = []; }
  const v = ewSum({ trades: J.trades(), cfg, now, plRows, dlRows });
  cache = { at: now, mode: cfg.mode, v };
  return v;
}
export function ewCardHtml(x, esc = s => String(s)) {
  const s = ewIn(x); if (!s) return '<p class="empty">아직 기록이 없어요.</p>';
  const f = n => (n > 0 ? '+' : '') + Math.round(n).toLocaleString('ko-KR');
  if (!s.dev.length) return `<p class="empty">지난 ${EW.days}일 판 거래가 없어요${s.dry ? ' (연습 모드)' : ''}.</p>`;
  const tr = s.dev.map(o => `<tr><td>${esc(DEV[o.k])}</td><td>${o.n}</td><td>${esc(f(o.sv))}원${o.cf ? ` <small>(채점 ${o.cf})</small>` : ''}</td><td>${o.ms ? esc(f(-o.ms)) + '원' : '—'}</td></tr>`).join('');
  const ls = s.rows.map(r => `<li>${esc(new Date(r.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))} ${esc(r.nm)} ${esc(f(r.pnl))}원 · ${esc(ewText(r))}${r.ms ? ` · 놓친 이익 ${esc(f(r.ms))}원` : ''}</li>`).join('');
  return `<p class="note">지난 ${EW.days}일 ${s.n}건${s.dry ? ' (연습 모드)' : ''} · 지킨 돈 = 잠금 장치는 '안 잠갔다면'과 비교 (채점된 것) · 나머지는 실현 손익 · 놓친 돈 = 올린 손절선에 판 뒤 60분 안에 목표가까지 감</p>`
    + `<table class="mini"><tr><th>장치</th><th>횟수</th><th>지킨 돈</th><th>놓친 돈</th></tr>${tr}</table>`
    + (ls ? `<details><summary>최근 매도 ${s.rows.length}건 (누가 팔았나)</summary><ul class="mini">${ls}</ul></details>` : '');
}

// ── 엔진 고리 (main.js · 인스턴스 · 어떤 오류도 매매로 안 던짐)
export function ewInstall(eng, o = {}) {
  if (!eng || eng.__ewOn || typeof eng.close !== 'function' || typeof eng.addCum !== 'function') return false;
  eng.__ewOn = true;
  const grade = o.grade || (() => true);
  const seeAll = (self, hint = '') => { try { for (const p of self.st?.positions || []) ewSee(p, hint); } catch { /* 기록만 */ } };
  const live = new Map();
  const wrap = (name, fn) => { const f0 = eng[name]; if (typeof f0 === 'function') eng[name] = fn(f0); };
  wrap('tick', t0 => async function (...a) { seeAll(this); try { return await t0.apply(this, a); } finally { seeAll(this); try { if (grade() && !this.roOn) ewTick(this).catch(() => {}); } catch { /* 채점만 */ } } });
  wrap('fastCheck', f0 => async function (pos, ...a) { try { return await f0.call(this, pos, ...a); } finally { try { ewSee(pos); } catch { /* 기록만 */ } } });
  wrap('exitAct', x0 => function (pos, ...a) { try { ewSee(pos); } catch { /* 기록만 */ } return x0.call(this, pos, ...a); });
  for (const [name, hint] of [['jhRaise', 'jh'], ['csAtTarget', 'cs']]) wrap(name, f0 => function (pos, ...a) { try { ewSee(pos); } catch { /* 앞 */ } const r = f0.call(this, pos, ...a); try { ewSee(pos, hint); } catch { /* 기록만 */ } return r; });
  // ⏳ 타임머신 '팔기' 제안은 sellMeeting 안에서 표시 없이 손절선을 올림 → 앞뒤로 봄 (회의가 새로 잠갔으면 회의 잠금 · 타임머신 표시가 바뀌었으면 ewSrc 가 고름)
  wrap('sellMeeting', f0 => async function (pos, ...a) {
    let lk = false, js = 0; try { ewSee(pos); lk = !!pos?.locked; js = ewMarks(pos).js; } catch { /* 앞 */ }
    try { return await f0.call(this, pos, ...a); } finally { try { const j2 = ewMarks(pos).js; ewSee(pos, j2 && j2 !== js ? '' : pos?.locked && !lk ? 'lock' : 'jhtm'); } catch { /* 기록만 */ } }
  });
  wrap('btcWatch', f0 => function (...a) { seeAll(this); const r = f0.apply(this, a); seeAll(this, 'btc'); return r; });
  wrap('close', c0 => async function (pos, ...a) {
    try { ewSee(pos); } catch { /* 기록만 */ }
    const id = pos?.id; if (id != null) live.set(id, pos);
    try { return await c0.call(this, pos, ...a); } finally { if (id != null && live.get(id) === pos) live.delete(id); }
  });
  const a0 = eng.addCum;
  eng.addCum = function (t, ...a) {
    try {
      const p = t && live.get(t.pid);
      if (t && !t.xw) { t.xw = ewDecide(t, p || null); if (p && !t.gone) { const it = ewQueueItem(t, p); if (it) { const v = ewLoad(); v.q.push(it); ewSave(v); } } cache = null; }
    } catch { /* 기록만 */ }
    return a0.call(this, t, ...a);
  };
  return true;
}
// 1분에 한 줄: 판 뒤 62분 지난 줄 → 1분봉 1번
export async function ewTick(eng, now = Date.now()) {
  if (eng.__ewBusy || now - (eng.__ewAt || 0) < 60e3 || !eng.api?.candles) return null;
  eng.__ewAt = now; eng.__ewBusy = true;
  try {
    const v = ewLoad(), due = v.q.filter(it => now >= it.c + EW.waitMin * 60e3).slice(0, EW.perMin);
    if (!due.length) return null;
    for (const it of due) {
      let ms = null; try { ms = ewMiss(it, barsOf(await eng.api.candles(it.m, 1, 200, kstTo(it.c + 65 * 60e3)))); } catch { ms = null; }
      const tries = (+it.n || 0) + 1;
      if (ms != null || tries >= 3 || now - it.c > 6 * 3600e3) { v.q = v.q.filter(x => x !== it); if (ms != null) v.g.push({ pid: it.pid, at: now, d: it.d, miss: ms }); }
      else it.n = tries;
    }
    ewSave(v); cache = null;
    return true;
  } finally { eng.__ewBusy = false; }
}
