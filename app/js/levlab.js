// 🎚 v228.269 레버리지 실험 (실험실만 · 기록만 · 진짜 주문·키·AI 없음) ⚙ levLab 'on'(기본) | 'off'
//  회의가 사기로 한 순간을 적어 두고 → 끝난 뒤 바이낸스 선물 1분봉(공개 시세)으로 1·3·5·10배와 리스크팀이 고른 배율이면 얼마였을지 셈
//  진짜로 산 거래면 산 때·판 때를 그대로 씀 (= 같은 알고리즘) · 안 사진 것은 회의 손절·목표·시간으로 셈 (kd 'rule')
//  계산: 수수료(거래소 고르기) + 미끄러짐 + 펀딩비 + 강제청산 · 이 파일은 주문·보유·설정을 안 바꿈
import { load, save, roWatch } from './store.js';
import { futSym, futMult, loadFutTab } from './bithumb.js';
import { hrLink } from './courttune.js';
import { isMeetVia } from './meetfloor.js';
export const LV = Object.freeze({ key: 'levLabLog', keep: 400, goal: 30, krw: 10000, levs: [1, 3, 5, 10], slip: 0.02, mmr: 1, maxMin: 30, dupMs: 15 * 60e3, everyMs: 60e3, per: 3, tries: 5, waitMs: 24 * 3600e3, base: 3, up: 5, one: 2, two: 1, lossPct: 5, fundHot: 0.05 });
// 바로 사고팔 때 한 번 수수료(%) · 기본 등급 선물 · 2027-01 에 찾아본 값 (공식 값과 다를 수 있음)
export const LV_FEE = Object.freeze([['bn', '바이낸스', 0.05], ['okx', 'OKX', 0.05], ['hl', '하이퍼리퀴드', 0.045], ['by', '바이비트', 0.055], ['bg', '비트겟', 0.06], ['tb', '투빗', 0.06], ['ox', '오렌지엑스', 0.06]]);
const fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 1e4) / 1e4;
export const lvOn = cfg => cfg?.levLab !== 'off' && cfg?.swingC === 'off'; // v228.288 스윙 실전 구조에서는 그림자 기록을 끔
export const lvBook = () => { let v; try { v = load(LV.key, null); } catch { v = null; } return { since: +v?.since || 0, rows: arr(v?.rows) }; };

// 🛡 리스크팀이 배율을 고름 (순수): 민호 위험 개수 → 태오 동의 → 서진 상한 (손절 한 번에 증거금의 5% 안)
export function lvPick({ sp, mh = null, warn = false, fund = null, nw = false } = {}) {
  const n = fin(mh?.n) ? mh.n : warn ? 2 : 0, why = [];
  let L = n >= 2 ? LV.two : n === 1 ? LV.one : mh?.u ? LV.up : LV.base;
  why.push(n ? `민호 위험 ${n}개 ${L}배` : mh?.u ? `태오 동의 ${L}배` : `민호 위험 0개 ${L}배`);
  const cap = Math.max(1, Math.floor(LV.lossPct / (sp + 2 * (LV_FEE[0][2] + LV.slip)))); if (cap < L) { L = cap; why.push(`서진 손절 −${r2(sp)}% 라 ${cap}배까지`); }
  if (L > LV.one && (nw || (fin(fund) && fund > LV.fundHot))) { L = LV.one; why.push(nw ? '서진 뉴스 경고로 2배' : '서진 선물 과열로 2배'); }
  return { L, why: why.join(' · ') };
}
// 회의 매수 한 줄 (순수) · pos: 방금 산 보유 (있으면 진짜 손절·목표)
export function lvRow(res, pos, mode, now = Date.now()) {
  const px = +pos?.entry || +res?.pick?.ticker?.price, st = +pos?.stop || +res?.plan?.stop_price, tg = +pos?.target || +res?.plan?.target_price; if (!(px > 0 && st > 0 && st < px && tg > px)) return null;
  const sp = (px - st) / px * 100; if (!(sp >= 0.1 && sp <= 15)) return null; const mh = res.ai?.mh || res.pick?.mh || null, p = lvPick({ sp, mh, warn: !!res.ai?.mc6, fund: res.pick?.deriv?.fundingPct ?? null, nw: !!mh?.nw });
  return { at: now, m: res.market, n: String(res.name || res.market).slice(0, 12), md: mode || 'dry', px, sp: r2(sp), tg: r2((tg / px - 1) * 100), mx: +pos?.maxMin || LV.maxMin, L: p.L, w: p.why.slice(0, 90) };
}
const bi = (B, t) => B.findIndex(b => b[0] <= t && t < b[0] + 60e3);
// 진짜로 산 거래: 산 분 끝값 → 판 분 끝값 (순수) · lo = 들고 있는 동안 가장 낮은 %
export function lvReal(B, a, b) {
  const i = bi(B, a), j = bi(B, b); if (i < 0 || j < i) return null; const e = i === j ? B[i][1] : B[i][4], x = B[j][4], lo = Math.min(...B.slice(i === j ? i : i + 1, j + 1).map(v => v[3]));
  return { g: r4((x / e - 1) * 100), lo: r4(Math.min(0, lo / e - 1) * 100), a, b, e };
}
// 안 사진 것: 회의 손절·목표·시간 (같은 분에 둘 다 닿으면 손절로 봄)
export function lvRule(B, a, { sp, tg, mx }) {
  const i = bi(B, a); if (i < 0) return null; const e = B[i][4], s = e * (1 - sp / 100), t = e * (1 + tg / 100); let lo = e;
  for (let k = i + 1; k < B.length; k++) { const [T, o, h, l, c] = B[k], out = x => ({ g: r4((x / e - 1) * 100), lo: r4(Math.min(0, lo / e - 1) * 100), a, b: T + 60e3, e }); if (l <= s) { lo = Math.min(lo, o, s); return out(Math.min(o, s)); } lo = Math.min(lo, l); if (h >= t) return out(t); if (T + 60e3 >= a + mx * 60e3) return out(c); }
  return null;
}
// 증거금 대비 % (순수) · 강제청산이면 −100
export const lvPct = (r, L, fee = LV_FEE[0][2]) => (r.lo <= -(100 / L - LV.mmr) ? -100 : Math.max(-100, r2(L * (r.g - 2 * (fee + LV.slip) - (r.fd || 0)))));
export function lvStat(rows, L, fee) {
  const R = arr(rows).filter(r => fin(r.g)), v = R.map(r => lvPct(r, L === 'team' ? r.L : L, fee)), n = v.length;
  return { n, win: n ? Math.round(v.filter(x => x > 0).length / n * 100) : 0, sum: Math.round(v.reduce((a, x) => a + x, 0) * LV.krw / 100), worst: n ? Math.min(...v) : 0, liq: v.filter(x => x <= -100).length, avgL: L === 'team' && n ? Math.round(R.reduce((a, r) => a + r.L, 0) / n * 10) / 10 : L };
}

// ── 시세 (바이낸스 선물 공개 · 키 없음) ──
const F = 'https://fapi.binance.com/fapi/v1';
const get = async u => { const r = await globalThis.fetch(u, { signal: AbortSignal.timeout?.(8000) }); if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status }); return r.json(); };
async function bars(sym, a, b) { const j = await get(`${F}/klines?symbol=${sym}&interval=1m&startTime=${Math.floor(a / 60e3) * 60e3}&endTime=${b}&limit=1500`); return arr(j).map(k => [+k[0], +k[1], +k[2], +k[3], +k[4]]).filter(k => k.every(fin) && k[3] > 0); }
// 들고 있는 동안 낸 펀딩비 합 (%) · 정각을 안 지났으면 안 물어봄
async function fund(sym, a, b) { if (Math.floor(a / 3600e3) === Math.floor(b / 3600e3)) return 0; const j = await get(`${F}/fundingRate?symbol=${sym}&startTime=${a}&endTime=${b}&limit=100`); return r4(arr(j).reduce((s, x) => s + (+x.fundingRate || 0) * 100, 0)); }

const heldMeet = (eng, r) => arr(eng?.st?.positions).some(p => p.market === r.m && isMeetVia(p.via) && p.openedAt >= r.at - LV.dupMs && p.openedAt <= r.at + LV.dupMs);
// 한 줄 끝내기 → 고칠 칸 (null = 아직)
export async function lvDone(r, eng, now = Date.now()) {
  let a, b, kd = 'rule'; const age = now - r.at;
  if (r.t) { kd = 'real'; b = Date.parse(r.t.at); a = Date.parse(r.t.o || '') || r.at; if (now < b + 90e3) return null; if (!(b > a) || b - a > LV.waitMs) return { x: '너무 오래 보유' }; }
  else { if (age < LV.dupMs || age < (r.mx + 3) * 60e3) return null; if (heldMeet(eng, r)) return age > LV.waitMs ? { x: '너무 오래 보유' } : null; a = r.at; b = a + (r.mx + 2) * 60e3; }
  try {
    await loadFutTab(); const sym = futSym(r.m.replace(/^KRW-/, '')), B = await bars(sym, a, b + 60e3), z = kd === 'real' ? lvReal(B, a, b) : lvRule(B, a, r); if (!z) throw new Error('시세 빈칸');
    const fx = r.px * futMult(sym) / z.e; if (!(fx > 900 && fx < 2500)) return { x: '이름만 같은 다른 코인' }; // 원/달러로 봤을 때 말이 안 되는 값
    return { g: z.g, lo: z.lo, fd: await fund(sym, z.a, z.b), kd, h: Math.round((z.b - z.a) / 60e3), ...(kd === 'real' ? { bt: r2(r.t.pct) } : {}) };
  } catch (e) { if (e.status === 400) return { x: '바이낸스 선물에 없는 코인' }; const f = (r.f || 0) + 1; return f >= LV.tries ? { f, x: '시세를 못 받음' } : { f }; }
}
let BUSY = false;
export async function lvTick(eng, now = Date.now()) {
  if (BUSY || roWatch() || eng?.roOn || !lvOn(eng?.cfg)) return; const wait = r => !fin(r.g) && !r.x; if (!lvBook().rows.some(wait)) return; BUSY = true;
  try {
    const L = lvBook().rows.map(r => ({ ...r })); let T = []; try { T = load('journal', []); } catch { T = []; } const P = {}; // 진짜 거래와 짝 (같은 코인 · 15분 안)
    for (const md of new Set(L.filter(wait).map(r => r.md))) hrLink(L.filter(r => r.md === md), T, md);
    let n = 0; for (const r of L.filter(wait).sort((a, b) => (a.f || 0) - (b.f || 0))) { if (n >= LV.per) break; const d = await lvDone(r, eng, now); if (d) { P[`${r.m}|${r.at}`] = d; n++; } }
    const b = lvBook(), rows = b.rows.map(r => { const q = L.find(x => x.m === r.m && x.at === r.at), d = P[`${r.m}|${r.at}`]; return d || (q?.t && !r.t) ? { ...r, ...(q?.t ? { t: q.t } : {}), ...(d || {}) } : r; }); // 받는 동안 생긴 새 줄을 지키려고 다시 읽음
    if (Object.keys(P).length || rows.some((r, i) => r !== b.rows[i])) save(LV.key, { ...b, rows });
  } finally { BUSY = false; }
}
export function lvNote(eng, res, out, now = Date.now()) {
  if (roWatch() || eng?.roOn || !lvOn(eng?.cfg) || !/^(buy|probe)$/.test(out || 'buy') || !isMeetVia(res?.via)) return false;
  const b = lvBook(); if (b.rows.some(r => r.m === res.market && now - r.at < LV.dupMs)) return false; const pos = arr(eng.st?.positions).find(p => p.market === res.market && isMeetVia(p.via));
  if (pos && pos.openedAt < now - 5e3) return false; // 가진 코인에 더 산 것은 안 셈
  const r = lvRow(res, pos, eng.cfg?.mode, now); if (!r) return false; save(LV.key, { since: b.since || now, rows: [...b.rows, r].slice(-LV.keep) }); return true;
}
export function lvInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__lvIn || typeof P.propose !== 'function') return; P.__lvIn = 1; const o = P.propose, tk = P.tick; let at = 0;
  P.propose = Object.assign(async function (...a) { const t0 = Date.now() /* 사기 전 때 (진짜 거래와 짝) */, out = await o.apply(this, a); try { lvNote(this, a[0], out, t0); } catch { /* 기록만 */ } return out; }, o);
  if (typeof tk === 'function') P.tick = Object.assign(function (...a) { try { const n = Date.now(); if (n - at >= LV.everyMs || n < at) { at = n; lvTick(this, n).catch(() => {}); } } catch { /* 기록만 */ } return tk.apply(this, a); }, tk);
}

// ── 화면 ──
let FEE = LV_FEE[0][0]; export const lvFee = id => { if (LV_FEE.some(x => x[0] === id)) FEE = id; return FEE; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString()}`, cl = v => (v > 0 ? 'zup' : v < 0 ? 'zdn' : '');
export function lvHtml(b, { art = '', badge = '', on = true, mode = 'dry' } = {}) {
  const R = b.rows.filter(r => r.md === mode), D = R.filter(r => fin(r.g)), real = D.filter(r => r.kd === 'real'), W = R.filter(r => !fin(r.g) && !r.x), X = R.filter(r => r.x), fee = LV_FEE.find(x => x[0] === FEE), hd = `<div class="zc"><div class="zh">${art}<h3>🎚 회의 매수 레버리지</h3>${badge}</div>`;
  const last = R.slice(-5).reverse().map(r => `<div class="zw"><div><b>${esc(r.n)} · 리스크팀 ${r.L}배</b><span class="${fin(r.g) ? cl(lvPct(r, r.L, fee[2])) : ''}">${fin(r.g) ? `${sg(lvPct(r, r.L, fee[2]))}%` : r.x ? esc(r.x) : '재는 중'}</span></div><small>${esc(r.w)}</small></div>`).join('');
  if (!on) return `${hd}<p class="empty">⚙ 설정에서 꺼 두었어요.</p></div>`;
  if (!D.length) return `${hd}<p class="empty">${W.length ? `${W.length}건 재는 중이에요. 거래가 끝나면 나와요.` : '다음 회의 매수부터 모아요.'}</p>${last}</div>`;
  const row = (ko, L) => { const s = lvStat(D, L, fee[2]); return `<tr><td>${ko}${L === 'team' ? ` <small>평균 ${s.avgL}배</small>` : ''}</td><td>${s.win}%</td><td class="${cl(s.sum)}">${sg(s.sum)}원</td><td class="zdn">${sg(s.worst)}%</td><td>${s.liq}</td></tr>`; };
  const ex = LV_FEE.map(([id, ko, f]) => { const s = lvStat(D, 'team', f); return `<tr><td>${ko}</td><td>${r2(f * 2 * 1000) / 1000}%</td><td class="${cl(s.sum)}">${sg(s.sum)}원</td></tr>`; }).join('');
  const bt = real.filter(r => fin(r.bt)), bs = Math.round(bt.reduce((a, r) => a + r.bt, 0) * LV.krw / 100), b1 = lvStat(bt, 1, fee[2]);
  return `${hd}<p class="note">${Math.min(D.length, LV.goal)}/${LV.goal}건 · 한 번에 내 돈 1만원씩 넣었다면 · ${esc(fee[1])} 수수료</p><table class="zt"><tr><th></th><th>승률</th><th>합계</th><th>최악</th><th>청산</th></tr>${row('🛡 리스크팀', 'team')}${LV.levs.map(L => row(`${L}배`, L)).join('')}</table>`
    + (bt.length ? `<p class="note">진짜로 산 ${bt.length}건만: 빗썸 <b class="${cl(bs)}">${sg(bs)}원</b> · 선물 1배 <b class="${cl(b1.sum)}">${sg(b1.sum)}원</b></p>` : '')
    + `<div class="zk">${LV_FEE.map(([id, ko]) => `<button type="button" class="btn" data-zl="levfee" data-id="${id}"${id === FEE ? ' aria-pressed="true"' : ''}>${id === FEE ? '✓ ' : ''}${ko}</button>`).join('')}</div>`
    + `<details data-k="lvx"><summary>거래소별 수수료 비교 (리스크팀 배율)</summary><table class="zt"><tr><th></th><th>사고팔면</th><th>합계</th></tr>${ex}</table></details><details data-k="lvl"><summary>최근 회의 매수 5건</summary>${last}</details>`
    + `<p class="note">가격은 모두 바이낸스 선물로 재고, 거래소를 바꾸면 수수료만 달라져요 (찾아본 값이라 조금 다를 수 있음).${D.length - real.length ? ` 안 사진 ${D.length - real.length}건은 회의 손절·목표로 셌어요.` : ''}${X.length ? ` 못 잰 것 ${X.length}건.` : ''}</p></div>`;
}
