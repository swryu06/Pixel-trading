// ⏳ v228.52 대기 매수 표시 (보기만 · 매매는 안 바꿈)
//  대표님 '이거도 표시해줘': 🔬 부검 눌림 · 🪝 추격 눌림 · 🔍 다인 눌림 · ⏳ 확인 매수 처럼 '결정은 BUY 인데 바로 안 사고 기다리는' 매수를
//  ① 결정 카드 (진입 = 기다리는 값 · 남은 시간 · 손절·목표) ② 차트 (대기 값 점선 + 손절·목표 얇은 선 · 칩 '대기 매수') 에 그림
//  엔진 st.pending.dip / .confirm 을 밖에서 읽기만 함 · 서버 모드는 srvhost stSlice 'wb' → 폰 viewer st.wbView
const MKT = /^KRW-[A-Z0-9]{1,20}$/;
export const WS = Object.freeze({ missMs: 20e3, confirmMin: 3, col: '#c08cff', stopCol: '#4ea3ff', tpCol: '#5ee07a' });
const fin = v => (Number.isFinite(+v) && v !== null && v !== '' ? +v : NaN);
const r6 = v => +(+v).toPrecision(10); // 값 그대로 (화면에서 줄임)
export const KIND_KO = Object.freeze({ aut: '🔬 부검 눌림', chase: '🪝 추격 눌림', insp: '🔍 다인 눌림', confirm: '⏳ 확인 매수', drift: '⏱ 회의 가격', wait: '⏳ 대기 작전', acond: '⏳ 승우 조건부' }); // ⏳ v228.67 승우 조건부 승인 (실전일 때만 st.acW)

// ⏳ v228.67 승우 조건부 승인 (엔진 st.acW: 실전으로 지켜보는 조건 · 끝났으면 null)
export function acwOf(a, now = Date.now()) {
  if (!a || typeof a.m !== 'string' || !MKT.test(a.m) || !(fin(a.px) > 0) || !(fin(a.u) > now)) return null;
  return { m: a.m, n: String(a.n || a.m.slice(4)).slice(0, 30), k: 'acond', px: r6(+a.px), ...(fin(a.s) > 0 ? { s: Math.round(+a.s) } : {}), u: Math.round(+a.u), ...(fin(a.sp) > 0 ? { sp: +a.sp } : {}), ...(fin(a.tp) > 0 ? { tp: +a.tp } : {}), ...(fin(a.px0) > 0 ? { px0: r6(+a.px0) } : {}) };
}
// 엔진 st (폰 직접 매매) → 대기 매수 하나 { m, n, k, px, s, u, sp, tp, px0 } · 없으면 null
export function waitBuyOf(st, { confirmMin = WS.confirmMin } = {}) {
  const p = st?.pending;
  if (!p || typeof p.market !== 'string' || !MKT.test(p.market)) return acwOf(st?.acW);
  let k, px, s, u;
  if (p.dip && fin(p.dip.px) > 0) { k = p.dip.ip ? 'insp' : p.dip.chase ? 'chase' : 'aut'; px = +p.dip.px; s = fin(p.dip.since); u = fin(p.dip.until); }
  else if (p.confirm && typeof p.confirm === 'object') { k = 'confirm'; px = fin(p.confirm.px0) > 0 ? +p.confirm.px0 : fin(p.price); s = fin(p.confirm.since); u = s + confirmMin * 60e3; }
  else return acwOf(st?.acW);
  if (!(px > 0)) return null;
  const sp = fin(p.stopPct), tp = fin(p.targetPct);
  return { m: p.market, n: String(p.name || p.market.slice(4)).slice(0, 30), k, px: r6(px), ...(s > 0 ? { s: Math.round(s) } : {}), ...(u > 0 ? { u: Math.round(u) } : {}), ...(sp > 0 ? { sp } : {}), ...(tp > 0 ? { tp } : {}), ...(fin(p.price) > 0 ? { px0: r6(p.price) } : {}) };
}
// 서버 → 폰: 같은 모양 (숫자·짧은 글만 · 키 없음) · 받은 쪽 검사 wbIn
export const wbOut = st => { try { return waitBuyOf(st); } catch { return null; } };
export function wbIn(x) {
  if (!x || typeof x !== 'object' || typeof x.m !== 'string' || !MKT.test(x.m) || !(fin(x.px) > 0)) return null;
  const k = Object.hasOwn(KIND_KO, x.k) ? x.k : 'aut', o = { m: x.m, n: String(x.n || x.m.slice(4)).slice(0, 30), k, px: +x.px };
  for (const f of ['s', 'u', 'sp', 'tp', 'px0']) if (fin(x[f]) > 0) o[f] = +x[f];
  return o;
}
// 손절·목표: 산 값 기준 % (브로커가 체결가에 같은 % 를 씀) → 기다리는 값 기준으로
export const wbStop = w => (w?.px > 0 && w.sp > 0 ? w.px * (1 - w.sp / 100) : null);
export const wbTarget = w => (w?.px > 0 && w.tp > 0 ? w.px * (1 + w.tp / 100) : null);
export const mss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const wbLeft = (w, now = Date.now()) => (w?.u > 0 ? mss(w.u - now) : '');
export const wbMin = w => (w?.u > 0 && w?.s > 0 ? Math.max(1, Math.round((w.u - w.s) / 60e3)) : 5);

// 끝난 대기 알아채기 (순수): prev 마지막으로 본 대기 · cur 지금 대기 · held 보유 코인 · busyM 지금 결재·매수 중인 코인
//  → { last, miss } · miss = { m, n, at, why: 'miss'|'cancel', min } (산 것·사는 중이면 없음)
export function wbTrack(prev, cur, { now = Date.now(), held = [], busyM = null, miss = null } = {}) {
  let out = miss && now - miss.at < WS.missMs ? miss : null;
  const same = prev && cur && prev.m === cur.m && (prev.s || 0) === (cur.s || 0);
  if (prev && !same) {
    const bought = (held || []).includes(prev.m) || busyM === prev.m;
    if (!bought) out = { m: prev.m, n: prev.n, at: now, why: prev.u > 0 && now >= prev.u - 3e3 ? 'miss' : 'cancel', min: wbMin(prev) };
  }
  if (cur) out = null;
  return { last: cur || null, miss: out };
}

// 결정 카드 (순수): → { side, cls, entry, stop, target, label, wait } (null: 예전 그대로)
//  pos 보유가 있으면 null (LONG 그대로) · wb 대기 매수 · miss 방금 끝난 대기 · w 이 결정 코인의 대기 작전 (⏱ 회의 가격 대기 등) · lr 마지막 결정 (pl: 서버가 보낸 계획 값)
//  pd 서버 결재 대기 (pdView: 크기 맞춘 price·stop·target · 같은 코인이면 pl 보다 먼저)
export function waitCard({ wb = null, miss = null, waits = [], lr = null, pd = null, now = Date.now(), fmt = v => String(v) } = {}) {
  if (wb) {
    const s = wbStop(wb), t = wbTarget(wb);
    return { side: 'BUY', cls: 'long', entry: `⏳ ${fmt(wb.px)}`, stop: s ? fmt(s) : '—', target: t ? fmt(t) : '—', label: wb.u > 0 ? `대기 ${wbLeft(wb, now)}` : '대기', wait: 1, m: wb.m };
  }
  if (miss && now - miss.at < WS.missMs) return { side: 'BUY', cls: 'hold', entry: miss.why === 'miss' ? `✗ 안 옴 (${miss.min}분)` : '✗ 취소', stop: '—', target: '—', label: '진입', m: miss.m };
  if (lr?.decision !== 'BUY' || !lr.market) return null;
  const w = (Array.isArray(waits) ? waits : []).find(x => x?.market === lr.market && +x.entry > 0);
  if (w) {
    const left = +w.expiresAt > 0 ? mss(+w.expiresAt - now) : '';
    return { side: 'BUY', cls: 'long', entry: `⏳ ${fmt(+w.entry)}`, stop: +w.plan?.stop_price > 0 ? fmt(+w.plan.stop_price) : '—', target: +w.plan?.target_price > 0 ? fmt(+w.plan.target_price) : '—', label: left ? `대기 ${left}` : '대기', wait: 1, m: w.market };
  }
  if (pd && pd.market === lr.market && fin(pd.price) > 0) return { side: 'BUY', cls: 'hold', entry: fmt(+pd.price), stop: fin(pd.stop) > 0 ? fmt(+pd.stop) : '—', target: fin(pd.target) > 0 ? fmt(+pd.target) : '—', label: '진입', m: lr.market };
  const pl = lr.pl;
  if (pl && +pl.e > 0) return { side: 'BUY', cls: 'hold', entry: fmt(+pl.e), stop: +pl.s > 0 ? fmt(+pl.s) : '—', target: +pl.t > 0 ? fmt(+pl.t) : '—', label: '진입', m: lr.market };
  return null;
}
// 회의 결과 → 카드용 계획 값 { e, s, t } (BUY 만 · 숫자만) · 서버 resultLite · 폰 lastResult 가 같이 씀
export function planOf(r) {
  if (!r || r.decision !== 'BUY') return null;
  const e = fin(r.pick?.ticker?.price) > 0 ? +r.pick.ticker.price : fin(r.pl?.e) > 0 ? +r.pl.e : fin((Array.isArray(r.board) ? r.board : []).find(b => b?.market === r.market)?.price);
  if (!(e > 0)) return null;
  const s = fin(r.plan?.stop_price) > 0 ? +r.plan.stop_price : fin(r.pl?.s), t = fin(r.plan?.target_price) > 0 ? +r.plan.target_price : fin(r.pl?.t);
  return { e: r6(e), ...(s > 0 && s < e ? { s: r6(s) } : {}), ...(t > e ? { t: r6(t) } : {}) };
}

// 차트 칩: 결재 대기 칩이 대기 매수면 '대기 매수'
export function wbChip(coins, wb) {
  if (!wb || !Array.isArray(coins)) return coins;
  for (const c of coins) if (c?.market === wb.m && c.tag === '결재 대기') c.tag = '대기 매수';
  return coins;
}
// 차트 선 (순수): → [[가격, 색, 제목, 굵기]] (대기 값 굵은 점선 · 손절·목표 얇은 선)
export const wbTitle = (w, now = Date.now(), fmt = v => String(v)) => `⏳ 대기 매수 ${fmt(w.px)}${w.u > 0 ? ` · ${wbLeft(w, now)}` : ''}`;
export function wbLines(w, now = Date.now(), fmt = v => String(v), col = {}) {
  if (!w || !(w.px > 0) || (w.u > 0 && now > w.u)) return [];
  const C = { ...WS, ...col }, L = [[w.px, C.col, wbTitle(w, now, fmt), 2]];
  const s = wbStop(w), t = wbTarget(w);
  if (s) L.push([s, C.stopCol, '손절(대기 매수)', 1]);
  if (t) L.push([t, C.tpCol, '익절(대기 매수)', 1]);
  return L;
}
// 차트에 그림 (chart.js Chart 객체 · 그 선 목록에 넣어 dropLines 가 같이 지움) → 남은 시간 고칠 선
export function drawWb(ch, w, { now = Date.now(), fmt = v => String(v), col = {} } = {}) {
  if (!ch?.candles?.createPriceLine || !ch.L) return null;
  const L = wbLines(w, now, fmt, col);
  if (!L.length) return null;
  let main = null;
  for (const [price, color, title, lineWidth] of L) {
    const ln = ch.candles.createPriceLine({ price, color, title, lineWidth, lineStyle: lineWidth > 1 ? ch.L.LineStyle.Dashed : ch.L.LineStyle.Dotted, axisLabelVisible: true });
    ch.lines.push(ln); if (Array.isArray(ch.marks)) ch.marks.push(price);
    if (!main) main = ln;
  }
  return { line: main, w };
}
// 그린 선이 지금 대기와 다르면 true (샀거나·취소됨 · 이 코인에 새 대기) → 차트 다시 그림
//  selM: 지금 차트 코인 (보유 코인이면 null: 선 안 그리니 다시 그릴 일 없음) · 끝난 대기는 안 그림 (5초마다 다시 그리지 않게)
export function wbStale(h, cw, selM, now = Date.now()) {
  if (h) return !cw || cw.m !== h.w?.m || (cw.s || 0) !== (h.w?.s || 0);
  return !!cw && !!selM && cw.m === selM && !(cw.u > 0 && now > cw.u);
}
// 5초마다 남은 시간만 고침 · 끝났으면 false
export function tickWb(h, now = Date.now(), fmt = v => String(v)) {
  if (!h?.line || !h.w) return false;
  if (h.w.u > 0 && now > h.w.u) return false;
  try { h.line.applyOptions({ title: wbTitle(h.w, now, fmt) }); } catch { return false; }
  return true;
}
