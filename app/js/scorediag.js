// 📉 v214 점수 진단 카드 (코드 · AI 0원): "요즘 직원 점수·승우 확신이 낮아졌다" → 최근 3일 vs 그 전 7일 (한국 날짜)
//  재료 (이미 쌓이는 기록): 예측 기록(preds)
//   · 직원 줄(src TARO·DIANA·NOVA·LEVI·VIBE·TAPE·TARO_CODE · score = 직원이 준 원래 점수)
//   · 점수판 줄(src TEAM · total = 무게·환산·가점까지 합친 팀 합계 · need = 기준 · parts = 직원 원래 점수 · rk.pos = 1시간 범위 위치 · rk.btc = BTC 15분)
//   · 승우 줄(src ACE · verdict BUY/HOLD · conf · codes = 위험 이유 · c0 = 📏 깎기 전 확신 · ngS = 그림자 깎기 값) · 도현 줄(src ZEN · codes)
//  + 📏 숫자 근거 깎기 횟수(numground 하루 기록) · 📏 깎기 증명 실전 여부(ngproof) · 하루 무게·BTC 24시간 기록(diagNoteW · v214 부터 쌓임)
//  승우 확신은 BUY 만 비교 (🎯 v214 부터 HOLD 확신도 '매수 확률'이라 예전 HOLD 확신과 뜻이 다름)
//  화면에 보여 주기만 · 매매·관문·기준은 안 바꿈
import { load, save } from './store.js';

const fin = Number.isFinite;
export const SD = Object.freeze({ key: 'scoreDiag', recent: 3, prior: 7, keep: 14, minTeam: 5, minAce: 3, minStaff: 3 });
const STAFF = ['TARO', 'TARO_CODE', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
const AG = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE', 'TARO_CODE'];
export const RISK_KO = { sell_pressure: '체결 매도 쏠림', chasing_top: '고점 추격', no_volume: '거래대금 없음', notice: '유의 공지', thin_book: '호가 얇음', btc_drop: 'BTC 급락', data_conflict: '데이터 충돌', resistance: '바로 위 저항', downtrend: '하락 추세', market_weak: '시장 약세' };
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const dayAdd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const avg = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const r2 = x => (fin(x) ? Math.round(x * 100) / 100 : null);
const sg = (x, d = 2) => (fin(x) ? `${x > 0 ? '+' : ''}${x.toFixed(d)}` : '—');
const pc = x => (fin(x) ? `${Math.round(x * 100)}%` : '—');

// 하루 무게·시장 기록 (회의 ctx 를 만들 때 · 같은 날은 덮어씀 · 14일만)
export function diagNoteW(weights, btc24 = null, now = Date.now()) {
  try {
    if (!weights || typeof weights !== 'object') return;
    const s = load(SD.key, null), d = kday(now), all = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    const days = all.d && typeof all.d === 'object' ? all.d : {};
    const w = {};
    for (const k of AG) { const x = weights[k]; if (x && fin(+x.w)) w[k] = r2(x.n >= 8 ? +x.w : 1); }
    const prev = days[d] || {}, b = Array.isArray(prev.b) ? prev.b : [0, 0];
    const nb = fin(+btc24) && btc24 !== null ? [r2(b[0] + +btc24), b[1] + 1] : b;
    days[d] = { w, b: nb };
    const keep = Object.keys(days).sort().slice(-SD.keep);
    save(SD.key, { d: Object.fromEntries(keep.map(k => [k, days[k]])) });
  } catch { /* 기록만 */ }
}

// 창 나누기: 오늘 포함 최근 3일 · 그 전 7일
export function windows(now = Date.now()) {
  const t = kday(now), r0 = dayAdd(t, -(SD.recent - 1)), p0 = dayAdd(r0, -SD.prior);
  return { t, r0, p0, which: d => (d >= r0 && d <= t ? 'r' : d >= p0 && d < r0 ? 'p' : null) };
}
const tOf = p => { const x = typeof p?.at === 'number' ? p.at : Date.parse(p?.at); return fin(x) ? x : null; };

// 계산 (화면 글과 따로 · 시험하기 쉽게)
export function scoreDiag(preds = [], o = {}) {
  const now = o.now ?? Date.now(), W = windows(now);
  const by = { r: [], p: [] };
  for (const p of Array.isArray(preds) ? preds : []) { const t = tOf(p); if (t == null) continue; const w = W.which(kday(t)); if (w) by[w].push(p); }
  const one = rows => {
    const team = rows.filter(p => p.src === 'TEAM' && !p.ai0 && fin(+p.total));
    const staff = {};
    for (const k of STAFF) { const xs = rows.filter(p => p.src === k && fin(+p.score)).map(p => +p.score); if (xs.length) staff[k] = { n: xs.length, m: avg(xs) }; }
    const raw = team.filter(p => p.parts && typeof p.parts === 'object').map(p => AG.reduce((s, k) => s + (fin(+p.parts[k]) ? +p.parts[k] : 0), 0));
    const rawT = team.filter(p => p.parts && typeof p.parts === 'object');
    const resid = rawT.map((p, i) => +p.total - raw[i]);
    const need = team.filter(p => fin(+p.need)).map(p => +p.need);
    const pass = team.filter(p => fin(+p.need)).filter(p => +p.total >= +p.need).length;
    const ace = rows.filter(p => p.src === 'ACE' && !p.code && !p.noCal && (p.verdict === 'BUY' || p.verdict === 'HOLD'));
    const buy = ace.filter(p => p.verdict === 'BUY' && fin(+p.conf));
    const cut = ace.filter(p => fin(+p.c0)).length, shadow = ace.filter(p => fin(+p.ngS)).length;
    const meet = rows.filter(p => (p.src === 'ACE' || p.src === 'ZEN') && !p.code);
    const byKey = new Map(); // 🔧 v214 검사: 한 번 훑어 회의별 이유 모음 (예전 key 마다 filter → 기록 수 제곱으로 느림)
    for (const p of meet) { const k = `${p.at}|${p.market}`; let cs = byKey.get(k); if (!cs) byKey.set(k, cs = new Set()); if (Array.isArray(p.codes)) for (const c of p.codes) cs.add(c); }
    const keys = byKey, codes = {};
    for (const cs of byKey.values()) for (const c of cs) codes[c] = (codes[c] || 0) + 1;
    const posRows = team.filter(p => fin(+p.rk?.pos)), hi = posRows.filter(p => +p.rk.pos >= 85).length;
    const btc15 = team.filter(p => fin(+p.rk?.btc)).map(p => +p.rk.btc);
    return {
      nTeam: team.length, staff, total: avg(team.map(p => +p.total)), raw: avg(raw), resid: avg(resid), need: avg(need), pass: need.length ? pass / need.length : null,
      nAce: ace.length, buyConf: avg(buy.map(p => +p.conf)), nBuy: buy.length, hold: ace.length ? ace.filter(p => p.verdict === 'HOLD').length / ace.length : null,
      cut, shadow, nMeet: keys.size, codes, hiShare: posRows.length ? hi / posRows.length : null, nPos: posRows.length, btc15: avg(btc15),
    };
  };
  const r = one(by.r), p = one(by.p);
  // 📏 하루 깎기 횟수 (numground 하루 기록: 'WHO#cut' = [깎음, 거부권 유지])
  const ngDays = o.ng || (() => { try { return load('numGround', null) || {}; } catch { return {}; } })();
  const ngCnt = { r: { ace: 0, staff: 0 }, p: { ace: 0, staff: 0 } };
  for (const [d, day] of Object.entries(ngDays || {})) { const w = W.which(d); if (!w || !day || typeof day !== 'object') continue; for (const [k, v] of Object.entries(day)) if (k.endsWith('#cut') && Array.isArray(v)) { if (k === 'ACE#cut') ngCnt[w].ace += +v[0] || 0; else if (k !== 'ZEN#cut') ngCnt[w].staff += +v[0] || 0; } }
  // 무게·BTC 24시간 (v214 부터 쌓인 하루 기록)
  const sd = o.sd || (() => { try { return load(SD.key, null)?.d || {}; } catch { return {}; } })();
  const wAvg = w => { const out = {}; for (const k of AG) { const xs = Object.entries(sd).filter(([d, v]) => W.which(d) === w && fin(+v?.w?.[k])).map(([, v]) => +v.w[k]); if (xs.length) out[k] = avg(xs); } return out; };
  const bAvg = w => { let s = 0, n = 0; for (const [d, v] of Object.entries(sd)) if (W.which(d) === w && Array.isArray(v?.b) && v.b[1] > 0) { s += +v.b[0]; n += +v.b[1]; } return n ? s / n : null; };
  const wr = wAvg('r'), wp = wAvg('p');
  const wChg = Object.keys(wr).filter(k => fin(wp[k])).map(k => ({ k, from: wp[k], to: wr[k], d: wr[k] - wp[k] })).filter(x => Math.abs(x.d) >= 0.05).sort((a, b) => a.d - b.d);
  // 위험 이유 비율 변화 (회의 수 대비)
  const share = (x, k) => (x.nMeet ? (x.codes[k] || 0) / x.nMeet : null);
  const riskChg = [...new Set([...Object.keys(r.codes), ...Object.keys(p.codes)])].map(k => ({ k, from: share(p, k), to: share(r, k) })).filter(x => fin(x.from) && fin(x.to)).map(x => ({ ...x, d: x.to - x.from })).sort((a, b) => b.d - a.d);
  return { W, r, p, ngLive: !!o.ngLive, ngCnt, wChg, wr, btc: { r: bAvg('r'), p: bAvg('p') }, riskChg };
}

// 가장 큰 원인 (팀 합계 기준 점수로 비교 · 승우 확신은 따로 한 줄)
export function diagCause(D) {
  const { r, p } = D, enough = r.nTeam >= SD.minTeam && p.nTeam >= SD.minTeam;
  const out = { team: null, ace: null };
  if (enough && fin(r.total) && fin(p.total)) {
    const cs = [];
    if (fin(r.raw) && fin(p.raw)) cs.push({ k: 'raw', mag: p.raw - r.raw, txt: `직원들이 주는 원래 점수가 낮아짐 (합 ${sg(p.raw)} → ${sg(r.raw)})` });
    if (fin(r.resid) && fin(p.resid)) cs.push({ k: 'resid', mag: p.resid - r.resid, txt: `무게·환산·가점이 점수를 더 깎음 (${sg(p.resid)} → ${sg(r.resid)})` });
    if (fin(r.need) && fin(p.need)) cs.push({ k: 'need', mag: r.need - p.need, txt: `기준이 올라감 (${p.need.toFixed(2)} → ${r.need.toFixed(2)})` });
    cs.sort((a, b) => b.mag - a.mag);
    const top = cs[0];
    if (top && top.mag >= 0.05) {
      let txt = top.txt;
      if (top.k === 'raw') {
        const mk = [];
        if (fin(D.r.hiShare) && fin(D.p.hiShare) && D.r.hiShare - D.p.hiShare >= 0.1) mk.push(`고점 근처 후보 ${pc(D.p.hiShare)} → ${pc(D.r.hiShare)}`);
        if (fin(D.btc.r) && fin(D.btc.p) && D.btc.r - D.btc.p <= -1) mk.push(`BTC 24시간 평균 ${sg(D.btc.p, 1)}% → ${sg(D.btc.r, 1)}%`);
        if (mk.length) txt += ` · 시장 탓으로 보여요 (${mk.join(' · ')})`;
      }
      if (top.k === 'resid' && D.wChg.length && D.wChg[0].d < 0) txt += ` · 무게가 가장 준 직원: ${D.wChg[0].k}`;
      out.team = { k: top.k, txt };
    } else out.team = { k: 'none', txt: '팀 점수는 크게 안 변했어요' };
  }
  if (r.nBuy >= SD.minAce && p.nBuy >= SD.minAce && fin(r.buyConf) && fin(p.buyConf)) {
    const d = r.buyConf - p.buyConf, cs = [];
    if (D.ngLive && (r.cut > p.cut || D.ngCnt.r.ace > D.ngCnt.p.ace)) cs.push({ mag: 3, txt: `📏 숫자 근거 없는 확신을 실제로 깎는 중 (최근 ${Math.max(r.cut, D.ngCnt.r.ace)}번)` });
    const rk = D.riskChg[0]; if (rk && rk.d >= 0.1) cs.push({ mag: rk.d * 10, txt: `'${RISK_KO[rk.k] || rk.k}' 이유가 늘어남 (회의의 ${pc(rk.from)} → ${pc(rk.to)})` });
    if (fin(r.hiShare) && fin(p.hiShare) && r.hiShare - p.hiShare >= 0.1) cs.push({ mag: (r.hiShare - p.hiShare) * 8, txt: `고점 근처 후보가 늘어남 (${pc(p.hiShare)} → ${pc(r.hiShare)})` });
    cs.sort((a, b) => b.mag - a.mag);
    out.ace = { d, txt: d <= -2 ? (cs[0]?.txt || '뚜렷한 이유 없음 (위 숫자를 보세요)') : '승우 매수 확신은 크게 안 변했어요' };
  }
  return out;
}

const fmtStaff = (D, nameOf) => {
  const ks = STAFF.filter(k => D.r.staff[k] || D.p.staff[k]);
  return ks.map(k => { const a = D.p.staff[k], b = D.r.staff[k]; const d = a && b && a.n >= SD.minStaff && b.n >= SD.minStaff ? b.m - a.m : null; return `${nameOf(k)} ${a ? sg(a.m) : '—'}→${b ? sg(b.m) : '—'}${fin(d) && d <= -0.2 ? ' ⬇' : ''}`; }).join(' · ');
};

// 카드 HTML (esc: 글 감싸기)
export function scoreDiagCard(preds, o = {}) {
  const esc = o.esc || (s => String(s ?? '')), nameOf = o.nameOf || (k => k);
  const D = scoreDiag(preds, o), C = diagCause(D), { r, p } = D;
  const L = [];
  const head = `최근 3일(${D.W.r0}~) vs 그 전 7일 · 회의 줄 ${r.nTeam} vs ${p.nTeam}`;
  if (r.nTeam < SD.minTeam || p.nTeam < SD.minTeam) {
    L.push(`<p class="note"><b>아직 비교할 기록이 적어요</b> (최근 ${r.nTeam}줄 · 그 전 ${p.nTeam}줄 · 각각 ${SD.minTeam}줄부터). 회의가 더 쌓이면 원인을 찾아 드려요.</p>`);
    if (!r.nTeam && !p.nTeam && !r.nAce && !p.nAce) return L.join('');
  } else L.push(`<p class="note"><b>가장 큰 원인: ${esc(C.team?.txt || '—')}</b></p>`);
  if (C.ace) L.push(`<p class="note"><b>승우 매수 확신: ${esc(C.ace.txt)}</b></p>`);
  L.push(`<p class="note muted">${esc(head)}</p>`);
  L.push(`<p class="note">👥 직원 원래 점수 평균 (그 전→최근): ${esc(fmtStaff(D, nameOf) || '기록 없음')}</p>`);
  L.push(`<p class="note">🧮 팀 합계 평균 ${sg(p.total)} → ${sg(r.total)} · 기준 ${fin(p.need) ? p.need.toFixed(2) : '—'} → ${fin(r.need) ? r.need.toFixed(2) : '—'} · 기준 넘은 비율 ${pc(p.pass)} → ${pc(r.pass)}</p>`);
  L.push(`<p class="note">🔎 나눠 보기: 직원 원래 점수 합 ${sg(p.raw)} → ${sg(r.raw)} · 무게·환산·가점 몫 ${sg(p.resid)} → ${sg(r.resid)}</p>`);
  L.push(`<p class="note">🧑‍💼 승우 매수 확신 (매수만) ${fin(p.buyConf) ? Math.round(p.buyConf) + '%' : '—'} → ${fin(r.buyConf) ? Math.round(r.buyConf) + '%' : '—'} (${p.nBuy}→${r.nBuy}번) · 관망 비율 ${pc(p.hold)} → ${pc(r.hold)}</p>`);
  L.push(`<p class="note">📏 숫자 근거 깎기: ${D.ngLive ? '<b>실제로 깎는 중</b>' : '그림자 (안 깎고 기록만)'} · 승우 깎음 ${p.cut + D.ngCnt.p.ace}→${r.cut + D.ngCnt.r.ace}번 · 그림자 ${p.shadow}→${r.shadow}번 · 직원 + 점수 절반 ${D.ngCnt.p.staff}→${D.ngCnt.r.staff}번</p>`);
  const rk = D.riskChg.filter(x => Math.abs(x.d) >= 0.05).slice(0, 3);
  L.push(`<p class="note">⚖ 위험 이유 (회의 대비): ${rk.length ? esc(rk.map(x => `${RISK_KO[x.k] || x.k} ${pc(x.from)}→${pc(x.to)}`).join(' · ')) : '큰 변화 없음'}</p>`);
  L.push(`<p class="note">⚖ 직원 무게 변화: ${D.wChg.length ? esc(D.wChg.slice(0, 4).map(x => `${nameOf(x.k)} ×${x.from.toFixed(2)}→×${x.to.toFixed(2)}`).join(' · ')) : '변화 없음 또는 기록 쌓는 중 (v214 부터)'}</p>`);
  if (typeof o.zcLine === 'function') { try { const t = o.zcLine(); if (t) L.push(`<p class="note">${esc(t)}</p>`); } catch { /* ⚖ v228.x 영점 한 줄만 */ } } // ⚖ 영점: 영민 −0.92→0 …
  if (typeof o.wfLine === 'function') { try { const t = o.wfLine(D.wr || {}); if (t) L.push(`<p class="note">${esc(t)}</p>`); } catch { /* ⚖ v228.x 한 줄만 */ } } // ⚖ v228.x 무게 바닥 ×0.7 (원래 ×0.41)
  L.push(`<p class="note">🌡 시장: 고점 근처 후보 ${pc(p.hiShare)} → ${pc(r.hiShare)} · BTC 24시간 ${fin(D.btc.p) ? sg(D.btc.p, 1) + '%' : '—'} → ${fin(D.btc.r) ? sg(D.btc.r, 1) + '%' : '—'} · BTC 15분 ${fin(p.btc15) ? sg(p.btc15) + '%' : '—'} → ${fin(r.btc15) ? sg(r.btc15) + '%' : '—'}</p>`);
  return L.join('');
}
