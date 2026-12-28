// 🟢 v228.68 유진 신호 종류 증명 · 📦 유진 자리 5 → 10 (대표님: "유진 매수률 폭등" · 코드 · AI 0원)
//  🟢 종류 증명 (⚙ deskFam 'on' 기본 | 'off'):
//   · 종류 = 진입 가족 (A 📐 자리 · E 눌림 반등 · AE 둘 다 · deskstop sigKind 와 같은 이름) · 👀 uplead · ⚡ flow · 📐 tl (v228.73 추세선 돌파)
//   · 데스크 전체 코인을 합쳐 최근 14일 (그림자 체결 줄 + 실전 거래 · 같은 코인 30분 안은 한 묶음 → 겹침 안 셈)
//     → 60묶음↑ · 코인 8개↑ · 비용 뺀 평균 > 0 · t > 2 면 그 종류는 '증명됨'
//   · 🟢 실전이 아닌 코인(🟡 시험도 아님)에서 증명된 종류 신호만 크기 ×0.5 실전 (원래 크기 규칙 위에 곱함 · 절대 안 키움 · pos.dk.fam = 1 · dk.fk = 종류)
//   · 그 코인 자기 기록이 확실히 손해(30분 묶음 15↑ · 평균 < 0 · t < −1) 이거나 ⛔ 뺀 코인이면 그대로 막음
//   · 다른 관문 (기대 관문·다인 감사·한도·멈춤·브레이커·유의·호가 깊이·타임머신·상황 거르기 등)은 하나도 안 풂 (같은 deskTry → codeBuy 길)
//   · 자동 되돌리기: 그 종류로 산 실전 최근 20번(10번↑) 비용 뺀 합 < 0 → 그 종류만 3일 끔 (유진 한 줄)
//  📦 유진 자리: 데스크 동시 보유 기본 5 → 10 (⚙ deskMaxOpen 1~20 · 전체 보유 수·하루 횟수·한도는 그대로)
//   · 6번째 이상 자리(산 때 데스크 보유가 이미 5개↑)로 산 거래 = dk.xs · 최근 20번(10번↑) 합 < 0 → 3일 5개로 (유진 한 줄)
//  🎯 v228.x 빨리 실전 (대표님 결정 2 · ⚙ famFast 'live' 기본): 15묶음↑ · 코인 4개↑ · 평균 > 0 · t > 1 이어도 그 종류 실전 (예전 기준으로 이미 실전인 종류는 그대로)
//   · 빨리 연 종류만 더 엄한 되돌리기: 그 종류 실전 최근 15번(8번↑) 합 < 0 또는 평균 < 0 → 3일 그림자 · 열릴 때 유진 한 줄 (ds.fam.on)
//   · 코인 자기 기록 손해 · ⛔ 막기는 그대로
//  저장: deskSt 안 (ds.fam · ds.slot · ds.days[오늘].fbuy) → 새 저장 칸 없음 (백업·서버 옮기기 그대로)
import { statA, aggSum } from './robust.js';
import { sigKind } from './deskstop.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

export const FM = Object.freeze({ winMs: 14 * 86400e3, minN: 60, minCoins: 8, tMin: 2, half: 0.5, gapMs: 30 * 60e3, ownN: 15, ownT: -1, revN: 20, revMin: 10, restMs: 3 * 86400e3, memoMs: 30e3,
  fN: 15, fCoins: 4, fT: 1, fRevN: 15, fRevMin: 8 }); // 🎯 v228.x 빨리 실전 (15묶음 · 코인 4 · t>1 · 최근 15번(8↑) 손해면 3일 그림자)
export const SL = Object.freeze({ base: 5, def: 10, max: 20, revN: 20, revMin: 10, restMs: 3 * 86400e3, memoMs: 30e3 });
export const FAM_MODES = Object.freeze(['on', 'off']);
export const deskFamOf = cfg => (cfg?.deskFam === 'off' ? 'off' : 'on');
export const famFastOf = cfg => (cfg?.famFast === 'off' ? 'off' : 'live'); // 🎯 v228.x
export const FK_KO = Object.freeze({ A: '📐 자리', E: '눌림 반등', AE: '📐 자리+눌림', uplead: '👀 업비트 먼저', flow: '⚡ 체결 몰림', tl: '📐 추세선 돌파' }); // 📐 v228.73 추세선 돌파도 종류
export const famKo = k => FK_KO[k] || String(k || '');

// 신호 → 종류 키 (x.sk 가 있으면 그것 · 아니면 진입 가족) · 'X' 는 종류 아님
export function famKeyOf(f, sk = null) {
  if (sk === 'uplead' || sk === 'flow' || sk === 'tl') return sk;
  if (f === 'tl' || (f && typeof f === 'object' && f.tl && !f.A && !f.E)) return 'tl'; // 📐 v228.73 추세선 돌파 그림자 줄 (f 'tl')
  const k = sigKind(f); return k === 'X' ? '' : k;
}
// 일지 거래의 종류 증명 꼬리표 (엔진은 pos.ai 를 일지 trade.ai 로 그대로 옮김 · pos.dk.fam 은 보유 카드용)
export const famOfT = t => String(t?.ai?.fm || (t?.dk?.fam ? t.dk.fk || '' : '') || '');
export const xsOfT = t => !!(t?.ai?.xs || t?.dk?.xs);
// 증명 줄 모으기 { m, t, net, k } · rows: 데스크 그림자 (v.rows) · yj: v.yjRows · trades: 일지
export function famRows({ rows = [], yj = [], trades = [], mode = null, now = Date.now(), winMs = FM.winMs } = {}) {
  const from = now - winMs, out = [];
  for (const r of rows || []) { if (!r || !fin(r.net) || !fin(r.t) || r.t < from || r.t > now || r.ev === 0 || r.wd || r.hot || !r.fill) continue; const k = famKeyOf(r.f, r.sk); if (k) out.push({ m: r.m, t: r.t, net: r.net, k }); }
  for (const r of yj || []) { if (!r || !fin(r.net) || !fin(r.t) || r.t < from || r.t > now || r.ev === 0 || !r.fill || !(r.k === 'uplead' || r.k === 'flow')) continue; out.push({ m: r.m, t: r.t, net: r.net, k: r.k }); }
  for (const t of trades || []) {
    if (t?.via !== 'desk' || t.hot || t.gone || t.recon || t.dk?.loose || t.dk?.wide || !fin(t.pct) || (mode && t.mode !== mode)) continue;
    const at = Date.parse(t.openedAt || t.at); if (!fin(at) || at < from || at > now) continue;
    const k = famOfT(t) || (t.ai?.yk === 'uplead' || t.ai?.yk === 'flow' || t.ai?.yk === 'tl' ? t.ai.yk : ''); if (k) out.push({ m: t.market, t: at, net: t.pct, k }); // 일지엔 종류 증명(ai.fm)·👀⚡(ai.yk)만 종류가 남음 · 나머지 실전 신호는 그림자 줄이 같이 있음
  }
  return out;
}
// 같은 코인 30분 묶음 (묶음 첫 줄부터 30분 · 평균) — desk.js deskClusters 와 같은 규칙
export function famClusters(R = [], gap = FM.gapMs) {
  const out = []; let c = null;
  for (const r of [...R].sort((a, b) => a.t - b.t)) { if (!c || r.t - c.t >= gap) { c = { t: r.t, sum: 0, k: 0, m: r.m }; out.push(c); } c.sum += r.net; c.k++; }
  return out.map(x => ({ t: x.t, m: x.m, net: x.sum / x.k }));
}
// 종류마다 증명 → { [k]: { n, coins, m, t, ok, why, fast?(1 = 빨리 기준으로만 열림) } } · o.fast: 🎯 빨리 실전 기준도 봄
export function famProof(R = [], o = {}) {
  const by = new Map();
  for (const r of R) { const key = `${r.k}|${r.m}`; (by.get(key) || by.set(key, []).get(key)).push(r); }
  const C = new Map();
  for (const [key, L] of by) { const k = key.split('|')[0]; (C.get(k) || C.set(k, []).get(k)).push(...famClusters(L)); }
  const out = {};
  for (const [k, L] of C) {
    const st = statA(aggSum(L.map(c => [1, c.net, c.net * c.net]))), coins = new Set(L.map(c => c.m)).size;
    const ok0 = st.n >= FM.minN && coins >= FM.minCoins && fin(st.m) && st.m > 0 && fin(st.t) && st.t > FM.tMin;
    const okF = !!o.fast && !ok0 && st.n >= FM.fN && coins >= FM.fCoins && fin(st.m) && st.m > 0 && fin(st.t) && st.t > FM.fT;
    out[k] = { n: st.n, coins, m: st.m, t: st.t, ok: ok0 || okF, ...(okF ? { fast: 1 } : {}), why: `${famKo(k)} ${st.n}묶음 · 코인 ${coins}개 · 평균 ${st.m ?? '—'}% · t ${st.t ?? '—'}${okF ? ' (빨리 실전)' : ''}` };
  }
  return out;
}
// 코인 자기 기록 (since 뒤 · 모든 종류 · 30분 묶음): 확실히 손해면 이유
export function famOwnNo(rows = [], m, since = 0) {
  const R = (rows || []).filter(r => r?.m === m && fin(r.net) && fin(r.t) && r.ev !== 0 && !r.wd && !(r.t <= (since || 0))), C = famClusters(R);
  const st = statA(aggSum(C.map(c => [1, c.net, c.net * c.net])));
  return st.n >= FM.ownN && fin(st.m) && st.m < 0 && fin(st.t) && st.t < FM.ownT ? `이 코인 기록 ${st.n}묶음 평균 ${st.m}% (손해 쪽)` : '';
}
// 종류로 산 실전 최근 20번 (from 뒤 · 닫힘) 비용 뺀 % 합
export function famRecent(trades = [], k, { mode = null, from = 0, n = FM.revN } = {}) {
  const T = (trades || []).filter(t => t?.via === 'desk' && famOfT(t) === k && !t.hot && !t.gone && fin(t.pct) && (!mode || t.mode === mode) && Date.parse(t.at) >= (from || 0))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  return { n: T.length, sum: r2(T.reduce((a, t) => a + t.pct, 0)) };
}
export const famFastOffSay = (k, r) => `🎯 유진 ${famKo(k)} 빨리 실전 최근 ${r.n}번 합 ${r.sum}% → 3일 그림자 (빨리 연 종류는 더 엄하게)`;
export const famFastOnSay = (k, p) => `🎯 유진 ${famKo(k)} 실전 (${p.n}묶음 · 평균 ${p.m > 0 ? '+' : ''}${p.m}% · t ${p.t})`;
export const famOffSay = (k, sum) => `🎯 유진 🟢 ${famKo(k)} 종류 증명 매수 최근 ${FM.revN}번 합 ${sum}% → 이 종류는 3일 쉽니다 (🟢 실전 코인은 그대로)`;
// 저장 상태 ds.fam = { off: { k: { at, until, sum, n } }, from: { k: ms } } 갱신 · 꺼짐 판정 → { ch, say: [] }
//  🎯 v228.x proof 를 주면: 빨리 연 종류(fast)는 최근 15번(8번↑) 합 < 0 또는 평균 < 0 → 3일 그림자 · 새로 빨리 열리면 한 줄 (F.on)
export function famTick(ds = {}, cfg = {}, trades = [], keys = [], now = Date.now(), proof = null) {
  const F = (ds.fam ||= {}), off = (F.off ||= {}), from = (F.from ||= {}); let ch = false; const say = [];
  for (const k of Object.keys(off)) if (now >= (+off[k]?.until || 0)) { delete off[k]; from[k] = now; ch = true; }
  if (deskFamOf(cfg) === 'on') for (const k of keys) {
    if (off[k]) continue;
    const r = famRecent(trades, k, { mode: cfg?.mode || null, from: from[k] || 0 });
    if (r.n >= FM.revMin && r.sum < 0) { off[k] = { at: now, until: now + FM.restMs, sum: r.sum, n: r.n }; ch = true; say.push(famOffSay(k, r.sum)); if (F.on?.[k]) delete F.on[k]; continue; }
    const P = proof?.[k];
    if (P?.ok && P.fast) {
      const f = famRecent(trades, k, { mode: cfg?.mode || null, from: Math.max(from[k] || 0, +F.on?.[k] || 0), n: FM.fRevN });
      if (f.n >= FM.fRevMin && (f.sum < 0 || f.sum / f.n < 0)) { off[k] = { at: now, until: now + FM.restMs, sum: f.sum, n: f.n, fast: 1 }; if (F.on?.[k]) delete F.on[k]; ch = true; say.push(famFastOffSay(k, f)); continue; }
      if (!F.on?.[k]) { (F.on ||= {})[k] = now; ch = true; say.push(famFastOnSay(k, P)); }
    } // 🔧 검토: 증명이 잠깐 빠져도 F.on 은 남김 (다시 열릴 때 되돌리기 셈이 처음부터 시작해 손해를 잊지 않게 · 지움은 3일 그림자 때만)
  }
  return { ch, say };
}
// 이 코인·종류 판정 (순수) → { ok, why }
export function famElig({ cfg = {}, proof = {}, k = '', off = {}, ownNo = '', banned = '' } = {}) {
  if (deskFamOf(cfg) !== 'on') return { ok: false, why: '⚙ 종류 증명 끔' };
  if (!k) return { ok: false, why: '종류 모름' };
  if (banned) return { ok: false, why: `⛔ ${String(banned).replace(/^⛔\s*/, '')}` };
  if (ownNo) return { ok: false, why: ownNo };
  const o = off?.[k]; if (o) return { ok: false, why: `${famKo(k)} 최근 합 ${o.sum}% → ${kstDay(+o.until).slice(5)} 까지 쉼` };
  const p = proof?.[k]; if (!p) return { ok: false, why: `${famKo(k)} 기록 없음` };
  if (!p.ok) return { ok: false, why: famFastOf(cfg) === 'live' ? `${famKo(k)} 증명 전 (${p.n}/${FM.fN}묶음 · 코인 ${p.coins}/${FM.fCoins} · t ${p.t ?? '—'}/${FM.fT})` : `${famKo(k)} 증명 전 (${p.n}/${FM.minN}묶음 · 코인 ${p.coins}/${FM.minCoins} · t ${p.t ?? '—'})` };
  return { ok: true, why: `${p.fast ? '🎯 빨리 실전' : '🟢 종류 증명'} · ${p.why}`, ...(p.fast ? { fast: 1 } : {}) };
}
export const famSizeK = k0 => r3(Math.min(1, k0 > 0 ? k0 : 1) * FM.half);
export const famDayN = (ds = {}, now = Date.now()) => +(ds?.days?.[kstDay(now)]?.fbuy || 0);

// ── 📦 자리 ────────────────────────────────────────────────────────────
// 6번째 이상 자리로 산 실전 최근 20번 (from 뒤)
export function slotRecent(trades = [], { mode = null, from = 0, n = SL.revN } = {}) {
  const T = (trades || []).filter(t => t?.via === 'desk' && xsOfT(t) && !t.hot && !t.gone && fin(t.pct) && (!mode || t.mode === mode) && Date.parse(t.at) >= (from || 0))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  return { n: T.length, sum: r2(T.reduce((a, t) => a + t.pct, 0)) };
}
export const slotOffSay = sum => `🎯 유진 📦 6번째 이상 자리 최근 ${SL.revN}번 합 ${sum}% → 3일 동안 동시 보유 ${SL.base}개로 줄입니다`;
// ds.slot = { off: { at, until, sum, n }, from } 갱신
export function slotTick(ds = {}, cfg = {}, trades = [], now = Date.now()) {
  const S = (ds.slot ||= {}); let ch = false, say = '';
  if (S.off && now >= (+S.off.until || 0)) { delete S.off; S.from = now; ch = true; }
  if (!S.off) { const r = slotRecent(trades, { mode: cfg?.mode || null, from: S.from || 0 }); if (r.n >= SL.revMin && r.sum < 0) { S.off = { at: now, until: now + SL.restMs, sum: r.sum, n: r.n }; ch = true; say = slotOffSay(r.sum); } }
  return { ch, say, off: S.off || null };
}
// 지금 데스크 동시 보유 상한 (mx: deskMaxOf · 자리 쉼이면 5 이하)
export const slotCap = (mx, off) => (off ? Math.min(mx, SL.base) : mx);

// ── 📋 장치 현황판 두 줄 (폰·서버 같은 글) ──────────────────────────────────
export function yjmLines({ cfg = {}, proof = {}, ds = {}, trades = [], held = 0, cap = SL.def, now = Date.now() } = {}) {
  const ks = Object.keys(proof).filter(k => proof[k]?.ok && !ds?.fam?.off?.[k]), F = (trades || []).filter(t => t?.via === 'desk' && famOfT(t) && !t.hot && !t.gone && fin(t.pct) && (!cfg?.mode || t.mode === cfg.mode)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-FM.revN);
  const fs = r2(F.reduce((a, t) => a + t.pct, 0)), s = slotRecent(trades, { mode: cfg?.mode || null }), so = ds?.slot?.off && now < +ds.slot.off.until ? ds.slot.off : null;
  const l1 = `🟢 유진 신호 종류 증명: ${deskFamOf(cfg) === 'off' ? '⚙ 끔 · ' : ''}열린 종류 ${ks.length}개${ks.length ? ` (${ks.map(famKo).join('·')})` : ''} · 오늘 종류 매수 ${famDayN(ds, now)} · 최근 20번 합 ${F.length ? `${fs >= 0 ? '+' : ''}${fs}%` : '—'}${F.length && F.length < FM.revN ? ` (${F.length}번)` : ''}`;
  const l2 = `📦 유진 자리: 지금 ${held}/${cap} · 6번째 이상 자리 최근 20번 합 ${s.n ? `${s.sum >= 0 ? '+' : ''}${s.sum}%` : '—'}${s.n && s.n < SL.revN ? ` (${s.n}번)` : ''}${so ? ` · ${SL.base}개로 줄임 (${kstDay(+so.until).slice(5)} 까지)` : ''}`;
  return `${l1}\n${l2}`;
}
export const yjmOk = s => (typeof s === 'string' && s.startsWith('🟢 유진 신호 종류 증명') && s.length <= 400 ? s : '');
const esc0 = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const yjmHtml = (text, esc = esc0) => (yjmOk(text) ? `<p class="note deskfam">${text.split('\n').map(esc).join('<br>')}</p>` : '');
