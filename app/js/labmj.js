// 👀 v228.79 B1 무진 · 관제실장 (코드 · AI 0원 · ☁️ 서버 페이지만)
//  ① 1분 사고 점검: 실전·모의 보유마다
//     · 손절선 없음 → 그 보유의 처음 손절선(initStop)이 지금 값보다 아래면 다시 걸고 risk.js ratchet(올리기만 규칙)을 거침 (안전 고침) · 아니면 알림
//     · 손절선이 지금 값 위인데 2분째 안 팔림 · 시세가 3분 넘게 안 옴
//     · 장부 ↔ 빗썸 잔고 차이: 서버 프로그램이 이미 부르는 잔고 대조(ptSrv.audit) 결과만 다시 씀 (새 호출 없음)
//     · 10분 넘게 확인 안 된 주문 기록(orderIntents) · 같은 코인에 매도 잠금 둘 (closing · sellBusy)
//     · 주인 없는 매도 잠금(보유가 이미 없음)이 5분 넘음 → 그 잠금만 풂 (안전 고침)
//     · 그 밖은 알림만: 텔레그램(같은 일 30분에 한 번) + 📋 판
//  ② 🩻 자가 진단: 새 버전이 서버에서 켜진 직후 + 매일 03:10 (한국) · 주문 없이 계산 함수만 정해진 값으로 시험
//     · 돈이 걸린 계산(수수료·손절·크기)이 틀리면 새 매수만 멈춤 (toggleKill · 이미 멈춤이면 그대로) + 텔레그램 · 매도·손절은 계속
//  ③ 🐞 버그 사냥: 매일 03:20 오류함·오류 기록 많은 것 + 이상한 거래(5초 안에 팜 · 손절선보다 1%↑ 아래서 손절 · 같은 보유 두 번 팜 · −3R 보다 나쁨) → 텔레그램 '버그 의심 목록' (10줄까지)
import { load, save, roWatch } from './store.js';
import { tgSend } from './notify.js';
import { roundTripPct, sizePlan, stopHit, ratchet, beLine } from './risk.js';
import { costUSD, PRICES } from './llm.js';
import { setLabStatus, labAt, labKst, LAB_OFF } from './lab.js';

export const MJ = Object.freeze({
  key: 'labMjSt', loopMs: 60e3, tgGapMs: 30 * 60e3, ordMin: 10, staleMs: 3 * 60e3, lockMs: 5 * 60e3, auditMs: 30 * 60e3, aboveN: 2,
  diagHm: 3 * 60 + 10, bugHm: 3 * 60 + 20, bugMax: 10, bugDays: 1, keepIss: 12,
});
const fin = Number.isFinite;
export const mjMode = cfg => (cfg?.labMj === 'off' ? 'off' : 'on');
export const MJ_KO = { nostop: '손절선 없음', stopabove: '손절선이 값 위인데 안 팔림', diff: '장부 ↔ 빗썸 잔고 다름', oldord: '확인 안 된 주문 기록', twolock: '같은 코인 매도 잠금 둘', stale: '시세 끊김', lockfix: '주인 없는 잠금 풂', stopfix: '손절선 다시 걺' };

export function mjLoad() { try { const v = load(MJ.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const mjSave = v => { try { save(MJ.key, v); } catch { /* 기록만 */ } return v; };

// ── ① 점검 (보유·잠금·주문 · 고칠 수 있는 것은 고침) → { iss:[{k, m, t}], fix:[{k, m, t}] }
//  mem: 엔진에 붙은 기억 (잠금 처음 본 시각 · 손절선 위 횟수) · audit: 마지막 잔고 대조 결과 { at, diffs }
export function mjCheck(eng, now = Date.now(), { audit = null } = {}) {
  const st = eng?.st || {}, iss = [], fix = [], mem = (eng.__mjMem ||= { lk: new Map(), ab: new Map() });
  const ps = Array.isArray(st.positions) ? st.positions : [];
  const px = m => { const p = +eng?.prices?.[m]; return p > 0 ? p : 0; };
  const nm = p => String(p?.name || p?.market || '').slice(0, 20);
  for (const p of ps) {
    if (!p || p.mode === 'hand' || !(+p.qty > 0)) continue;
    const cur = px(p.market);
    if (!(+p.stop > 0)) {
      const s0 = +p.initStop;
      if (s0 > 0 && (cur > 0 ? s0 < cur : s0 < +p.entry)) {
        p.stop = s0; try { ratchet(p); } catch { /* 그대로 */ } // 올리기만 규칙 (stopHi 가 더 높으면 그 선)
        fix.push({ k: 'stopfix', m: p.market, t: `${nm(p)} 손절선 없음 → 처음 손절선 ${Math.round(p.stop).toLocaleString()}원 다시 걺` });
      } else iss.push({ k: 'nostop', m: p.market, t: `${nm(p)} 손절선 없음 (처음 손절선도 없거나 이미 값 위 → 손으로 확인)` });
    } else if (cur > 0 && +p.stop > cur && !eng.closing?.has?.(p.id)) {
      const n = (mem.ab.get(p.id) || 0) + 1; mem.ab.set(p.id, n);
      if (n >= MJ.aboveN) iss.push({ k: 'stopabove', m: p.market, t: `${nm(p)} 손절선 ${Math.round(p.stop).toLocaleString()}원이 지금 값 ${Math.round(cur).toLocaleString()}원 위인데 ${n}분째 안 팔림` });
    } else mem.ab.delete(p.id);
    const pa = eng?.pxAt?.[p.market];
    if (eng?.timer && (!pa || now - +pa.at > MJ.staleMs)) iss.push({ k: 'stale', m: p.market, t: `${nm(p)} 시세가 ${pa ? Math.round((now - +pa.at) / 60e3) : '?'}분째 안 옴` });
  }
  // 장부 ↔ 빗썸 (서버 프로그램이 부른 대조 결과만)
  if (audit && now - +audit.at <= MJ.auditMs && Array.isArray(audit.diffs) && audit.diffs.length) iss.push({ k: 'diff', m: '', t: `장부 ↔ 빗썸 잔고 다름: ${audit.diffs.slice(0, 3).map(d => `${String(d.m || '').slice(4)} 장부 ${d.srv} · 빗썸 ${d.bx}`).join(' · ')}` });
  // 확인 안 된 주문 기록
  for (const it of Array.isArray(st.orderIntents) ? st.orderIntents : []) if (it && fin(+it.at) && now - +it.at > MJ.ordMin * 60e3) iss.push({ k: 'oldord', m: String(it.market || ''), t: `${String(it.market || '').slice(4)} ${it.side === 'ask' ? '매도' : '매수'} 주문 기록 ${Math.round((now - +it.at) / 60e3)}분째 확인 안 됨` });
  // 매도 잠금 (closing · sellBusy): 같은 코인 둘 · 주인 없는 오래된 잠금
  const byId = new Map(ps.map(p => [p?.id, p])), held = new Map();
  for (const [name, set] of [['closing', eng?.closing], ['sellBusy', eng?.sellBusy]]) {
    if (!set || typeof set.forEach !== 'function') continue;
    for (const id of [...set]) {
      const key = `${name}:${id}`, t0 = mem.lk.get(key) ?? now; mem.lk.set(key, t0);
      const p = byId.get(id);
      if (!p) { if (now - t0 >= MJ.lockMs) { set.delete(id); mem.lk.delete(key); fix.push({ k: 'lockfix', m: '', t: `주인 없는 매도 잠금(${name}) ${Math.round((now - t0) / 60e3)}분 → 풂` }); } continue; }
      const a = held.get(p.market) || new Set(); a.add(id); held.set(p.market, a);
    }
  }
  for (const k of [...mem.lk.keys()]) { const [name, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; const set = name === 'closing' ? eng?.closing : eng?.sellBusy; if (!set?.has?.(id) && !set?.has?.(+id)) mem.lk.delete(k); }
  for (const [m, ids] of held) if (ids.size >= 2) iss.push({ k: 'twolock', m, t: `${m.slice(4)} 보유 ${ids.size}몫이 동시에 매도 잠금` });
  return { iss, fix };
}

// ── ② 🩻 자가 진단 (주문 없음 · 정해진 값)
const CFG0 = Object.freeze({ feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 1, maxPositionPct: 30, minSizePct: 50, maxOpen: 3, fakeDropStop: 'off', wickConfirm: 'off' });
const near = (a, b, e = 1e-6) => fin(+a) && Math.abs(+a - b) <= e;
export const MJ_DIAG = Object.freeze([
  { id: 'fee', ko: '왕복 비용 (수수료+미끄러짐)', crit: 1, run: () => roundTripPct(CFG0), ok: v => near(v, 0.18) },
  { id: 'be', ko: '본전선', crit: 1, run: () => beLine({ entry: 1000 }, CFG0).be, ok: v => near(v, 1001.8, 1e-6) },
  { id: 'stop', ko: '손절 닿음', crit: 1, run: () => [stopHit({ entry: 1000, stop: 980 }, 979, CFG0, 0), stopHit({ entry: 1000, stop: 980 }, 990, CFG0, 0)].join('|'), ok: v => v === 'stop|' },
  { id: 'ratchet', ko: '손절선 올리기만', crit: 1, run: () => ratchet({ stop: 970, stopHi: 980 }), ok: v => near(v, 980) },
  { id: 'size', ko: '매수 크기', crit: 1, run: () => { const r = sizePlan({ price: 1000, plan: { stop_price: 980, target_price: 1040, size_pct: 100 }, atrPct: 1, cfg: CFG0, equity: 1e6, cash: 1e6 }); return [r.krw, r.stopPct, r.targetPct, Math.round(r.stop), Math.round(r.target), r.maxLossKRW, r.reject ? 1 : 0].join('|'); }, ok: v => v === '300000|2|4|980|1040|6540|0' },
  { id: 'aicost', ko: 'AI 비용 셈 (Haiku)', crit: 0, run: () => costUSD('claude-haiku-5-5', { input_tokens: 50000, output_tokens: 1000 }), ok: v => fin(+v) && near(v, (PRICES['claude-haiku-5-5']?.[0] ?? NaN) * 0.05 + (PRICES['claude-haiku-5-5']?.[1] ?? NaN) * 0.001, 1e-9) },
]);
export function mjDiag(list = MJ_DIAG) {
  const out = [];
  for (const d of list) {
    let v, ok = false;
    try { v = d.run(); ok = !!d.ok(v); } catch (e) { v = `오류: ${String(e?.message || e).slice(0, 40)}`; ok = false; }
    out.push({ id: d.id, ko: d.ko, crit: d.crit ? 1 : 0, ok: ok ? 1 : 0, ...(ok ? {} : { got: String(v).slice(0, 40) }) });
  }
  const bad = out.filter(x => !x.ok);
  return { ok: bad.length ? 0 : 1, crit: bad.some(x => x.crit) ? 1 : 0, n: out.length, bad: bad.map(x => ({ id: x.id, ko: x.ko, crit: x.crit, got: x.got })) };
}
// 돈이 걸린 계산이 틀리면 새 매수만 멈춤 (이미 멈춤이면 그대로 · 비우기 멈춤이면 무진 멈춤으로 바꿔 둠)
export function mjKill(eng, why) {
  if (!eng?.st) return false;
  if (eng.st.kill) {
    if (eng.st.killWhy?.by !== 'drain') return false;
    try { eng.st.killWhy = { ...eng.st.killWhy, by: 'labmj', auto: true, why: String(why).slice(0, 80), at: Date.now() }; eng.save?.(); return true; } catch { return false; }
  }
  try { eng.toggleKill({ by: 'labmj', why: String(why).slice(0, 80), auto: true }); return true; } catch { return false; }
}

// ── ③ 🐞 버그 사냥 (순수)
const STOPW = new Set(['stop', 'trailstop', 'bestop']);
export function mjWeird(trades, now = Date.now(), days = MJ.bugDays) {
  const from = now - days * 864e5, out = [], seen = new Map();
  for (const t of Array.isArray(trades) ? trades : []) {
    if (!t || t.gone) continue;
    const at = Date.parse(t.at); if (!(at >= from && at <= now)) continue;
    const nm = String(t.name || t.market || '').slice(0, 16), o = Date.parse(t.opened);
    if (fin(o) && at - o >= 0 && at - o < 5e3) out.push(`⚡ ${nm} 산 뒤 ${((at - o) / 1e3).toFixed(1)}초 만에 팜 (${t.why || '?'})`);
    const sp = +t.stopPct0, e = +t.entry, x = +t.exit;
    if (STOPW.has(String(t.why)) && sp > 0 && e > 0 && x > 0) { const s0 = e * (1 - sp / 100); if (x < s0 * 0.99) out.push(`📉 ${nm} 손절선 ${Math.round(s0).toLocaleString()}원보다 ${((1 - x / s0) * 100).toFixed(1)}% 아래서 팔림`); }
    if (sp > 0 && fin(+t.pct) && +t.pct < -3 * sp) out.push(`🧨 ${nm} ${(+t.pct).toFixed(2)}% (−3R 보다 나쁨 · 손절 폭 ${sp}%)`);
    if (t.pid != null && !t.restWhy) { const k = `${t.pid}`; if (seen.has(k) && t.why !== 'partial') out.push(`👯 ${nm} 같은 보유를 두 번 판 기록 (${seen.get(k)} · ${t.why})`); else seen.set(k, t.why); }
  }
  return out;
}
export function mjErrTop(errs = [], box = [], now = Date.now()) {
  const c = new Map();
  for (const e of Array.isArray(errs) ? errs : []) { if (!e || e.k === 'net' || e.k === 'warn') continue; const at = +e.at || Date.parse(e.t) || 0; if (at && now - at > 864e5) continue; const k = String(e.m || e.msg || '').slice(0, 60); if (k) c.set(k, (c.get(k) || 0) + (+e.n || 1)); }
  for (const e of Array.isArray(box) ? box : []) { if (!e || e.k !== 'e' || now - (+e.b || 0) > 864e5) continue; const k = String(e.m || '').slice(0, 60); if (k) c.set(k, (c.get(k) || 0) + (+e.n || 1)); }
  return [...c].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m, n]) => `❌ ${m}${n > 1 ? ` ×${n}` : ''}`);
}
export function mjBugText(lines) { const L = (lines || []).slice(0, MJ.bugMax); return L.length ? `🐞 무진 버그 의심 목록 (어제~오늘)\n${L.join('\n')}` : ''; }

// ── 알림 (같은 일 30분에 한 번 · 키 값 없음)
export function mjTell(v, it, cfg, now = Date.now(), send = tgSend) {
  const k = `${it.k}:${it.m || ''}`, tg = (v.tg ||= {});
  if (now - (+tg[k] || 0) < MJ.tgGapMs) return false;
  tg[k] = now;
  for (const x of Object.keys(tg)) if (now - tg[x] > 864e5) delete tg[x];
  (v.al ||= []).push({ at: now, t: String(it.t || '').slice(0, 80) }); if (v.al.length > 8) v.al.splice(0, v.al.length - 8); // 🧪 v228.83 최근 알림 (자세히 보기)
  try { send(`👀 무진 관제: ${it.t}`, `mj:${k}:${now}`, cfg); } catch { /* 알림만 */ }
  return true;
}

// ── 1분마다 (서버 페이지만)
// 🪟 보기만 창(다른 창이 매매 중): 보유·잠금을 고치거나 저장·멈춤·알림 하지 않음 (매매하는 창의 장부를 옛것으로 덮지 않게)
export const mjRo = eng => { try { return !!eng?.roOn || !!roWatch(); } catch { return !!eng?.roOn; } };
export async function mjTick(eng, { now = Date.now(), ver = '', trades = [], errs = () => [], box = () => [], audit = null, send = tgSend } = {}) {
  const cfg = eng?.cfg || {};
  if (mjRo(eng)) { setLabStatus('guard', 'wait', '⏸ 보기만 창 · 매매하는 창에서 근무'); return null; }
  if (mjMode(cfg) === 'off') { setLabStatus('guard', 'off', LAB_OFF); return null; }
  const v = mjLoad();
  // 🩻 자가 진단: 새 버전 직후 · 매일 03:10
  const dd = labAt(now, MJ.diagHm, v.diagDay || '');
  if ((ver && v.diag?.v !== ver) || dd) {
    const r = mjDiag();
    v.diag = { v: ver || v.diag?.v || '', at: now, ...r }; if (dd) v.diagDay = dd;
    if (!r.ok) {
      const why = `🩻 무진 자가 진단 실패: ${r.bad.map(b => b.ko).join(' · ')}`.slice(0, 80);
      if (r.crit) { if (mjKill(eng, why)) v.diag.kill = 1; }
      mjTell(v, { k: 'diag', m: ver, t: `${why}${r.crit ? ' → 새 매수 멈춤 (매도·손절은 계속)' : ' (돈 계산은 정상 · 멈추지 않음)'}` }, cfg, now, send);
    }
    eng.__mjKillRan = 1;
  } else if (!eng.__mjKillRan && v.diag?.crit && !eng.st?.kill) { eng.__mjKillRan = 1; mjKill(eng, `🩻 무진 자가 진단 실패 (${v.diag.v || ''})`); } // 켠 뒤 한 번 다시 (키 점검처럼)
  // ① 점검
  let r = { iss: [], fix: [] };
  try { r = mjCheck(eng, now, { audit }); } catch { /* 다음 분 */ }
  if (r.fix.length) { try { eng.save?.(); } catch { /* 다음 저장 */ } v.fixN = (+v.fixN || 0) + r.fix.length; v.fixLast = { at: now, t: r.fix[0].t.slice(0, 80) }; v.fixes = [...(Array.isArray(v.fixes) ? v.fixes : []), ...r.fix.map(f => ({ at: now, t: f.t.slice(0, 80) }))].slice(-8); for (const f of r.fix) mjTell(v, f, cfg, now, send); }
  for (const it of r.iss) mjTell(v, it, cfg, now, send);
  v.last = { at: now, iss: r.iss.slice(0, MJ.keepIss).map(x => ({ k: x.k, t: x.t.slice(0, 80) })) };
  // 🐞 버그 사냥 03:20
  const bd = labAt(now, MJ.bugHm, v.bugDay || '');
  if (bd) {
    v.bugDay = bd;
    const L = [...mjErrTop(errs(), box(), now), ...mjWeird(trades, now)].slice(0, MJ.bugMax);
    v.bug = { at: now, n: L.length, L: L.map(x => String(x).slice(0, 90)) }; // 🧪 v228.83 목록도 남김 (자세히 보기)
    const t = mjBugText(L); if (t) { try { send(t, `mj:bug:${bd}`, cfg); } catch { /* 알림만 */ } }
  }
  mjSave(v);
  const bad = v.diag && !v.diag.ok;
  setLabStatus('guard', bad && v.diag.crit ? 'warn' : 'work', bad ? `⚠ 자가 진단 실패 · ${v.diag.bad?.[0]?.ko || ''}` : `🟢 근무 중 · ${r.iss.length ? `⚠ ${r.iss.length}건` : '이상 없음'}${v.fixN ? ` · 고침 ${v.fixN}` : ''}`);
  return { ...r, diag: v.diag };
}
// 서버 프로그램의 잔고 대조 결과를 기억 (ptSrv.audit 감싸기 · 새 호출 없음)
export function mjAuditWrap(api) {
  if (!api || typeof api.audit !== 'function' || api.__mjAud) return null;
  const box = { last: null }, a0 = api.audit;
  api.audit = async function (...a) { const r = await a0.apply(this, a); try { if (r && Array.isArray(r.diffs) && r.ok !== false) box.last = { at: Date.now(), diffs: r.diffs.slice(0, 10) }; } catch { /* 기억만 */ } return r; };
  api.__mjAud = box;
  return box;
}
export function mjInstall(eng, { ver = '', trades = () => [], errs = () => [], box = () => [], srv = () => globalThis.ptSrv, every = MJ.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__mjOn) return false;
  eng.__mjOn = true;
  let aud = null;
  const go = () => { try { if (mjRo(eng)) return; aud ||= mjAuditWrap(srv()) || srv()?.__mjAud || null; mjTick(eng, { ver, trades: trades(), errs, box, audit: aud?.last || null }).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 15e3);
  return true;
}

// ── 📋 요약 (서버 → 폰)
const hhmm = t => new Date(+t + 9 * 3600e3).toISOString().slice(11, 16);
export function mjSum(cfg = {}, v = mjLoad()) {
  if (mjMode(cfg) === 'off') return { on: 0 };
  const d = v.diag || null;
  return { on: 1, at: +v.last?.at || 0, iss: (v.last?.iss || []).slice(0, 5).map(x => String(x.t || '').slice(0, 80)), fixN: Math.round(+v.fixN || 0), ...(d ? { dg: { at: +d.at || 0, ok: d.ok ? 1 : 0, crit: d.crit ? 1 : 0, n: +d.n || 0, bad: (d.bad || []).slice(0, 4).map(b => String(b.ko || '').slice(0, 24)), v: String(d.v || '').slice(0, 16) } } : {}), ...(v.bug ? { bug: { at: +v.bug.at || 0, n: +v.bug.n || 0 } } : {}) };
}
export function mjIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const dg = x.dg && typeof x.dg === 'object' ? { at: +x.dg.at || 0, ok: x.dg.ok ? 1 : 0, crit: x.dg.crit ? 1 : 0, n: Math.round(+x.dg.n || 0), bad: (Array.isArray(x.dg.bad) ? x.dg.bad : []).slice(0, 4).map(s => String(s).slice(0, 24)), v: String(x.dg.v || '').slice(0, 16) } : null;
  return { on: 1, at: +x.at || 0, iss: (Array.isArray(x.iss) ? x.iss : []).slice(0, 5).map(s => String(s).slice(0, 80)), fixN: Math.round(+x.fixN || 0), dg, bug: x.bug && typeof x.bug === 'object' ? { at: +x.bug.at || 0, n: Math.round(+x.bug.n || 0) } : null };
}
export function mjLines(x) {
  const v = mjIn(x); if (!v) return [];
  if (!v.on) return ['👀 무진 관제: 꺼짐'];
  if (!v.at) return ['👀 무진 관제: ☁️ 서버 페이지에서 1분마다 점검 (아직 안 함)'];
  const L = [`👀 무진 1분 점검 (${hhmm(v.at)}): ${v.iss.length ? `⚠ ${v.iss.length}건 · ${v.iss[0]}` : '이상 없음'}${v.fixN ? ` · 안전 고침 ${v.fixN}번` : ''}`];
  if (v.dg) L.push(`🩻 자가 진단 ${v.dg.v ? `(${v.dg.v}) ` : ''}${v.dg.ok ? `통과 ${v.dg.n}/${v.dg.n}` : `실패: ${v.dg.bad.join(' · ')}${v.dg.crit ? ' → 새 매수 멈춤' : ''}`} · ${hhmm(v.dg.at)}`);
  if (v.bug) L.push(`🐞 버그 사냥 ${hhmm(v.bug.at)}: 의심 ${v.bug.n}줄 (텔레그램)`);
  return L;
}
export function mjHtml(x, esc = s => String(s)) { try { const L = mjLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
export const mjIdle = () => setLabStatus('guard', 'off', '⏸ 서버 페이지에서만 근무');
export const MJ_KST = labKst;
