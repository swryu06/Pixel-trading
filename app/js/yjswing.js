// 📒 v228.190 유진 주식 확정 규칙 (대표님 결정): 국장 20일 강세 · 10거래일 보유 · 모의만 (진짜 주문 길 없음 · 토스를 부르는 코드 자체가 없음)
//  ① 전날 종가가 KODEX 200 의 20일 평균 위일 때만 → ② 69종목 가운데 20일 평균 거래대금 상위 30 → 20일 동안 가장 많이 오른 1종목 → 다음 날 시가 무렵 (09:00~09:10) 매수
//  팔기: 10거래일째 장 마감 무렵 (15:15부터) · 또는 −12% 손절 (백테스트와 같음) · 한 번에 1종목
//  한도는 독립 리스크 엔진 (yjsrisk) 그대로: 거래당 위험 0.25% → 한 번에 약 2만 원어치라 모의에서만 소수 주로 셈 (성적은 % 로 봄)
//  장부는 예전 당일 모의와 따로 ('paper:sw:' 칸) · 저장이 안 되면 새 매수 없음 · 다시 켜도 이어짐
import { YJT, yjtRound } from './yjsstrat.js';
import { YJR, YJR_KO, yjrDay, yjrBook, yjrEquity, yjrGate, yjrCheckHold, yjrClose, yjrRoll, yjrReview, yjrRest } from './yjsrisk.js';
import { yjpMode, yjpStats } from './yjspaper.js';

const MIN = 60e3;
const fin = x => typeof x === 'number' && Number.isFinite(x);
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
const short = (x, n = 80) => String(x?.message ?? x ?? '').replace(/[\r\n]+/g, ' ').slice(0, n);
export const YJW = Object.freeze({
  ver: 'yjw-1', idx: '069500', maN: 20, retN: 20, topN: 30, minBars: 61, hold: 10, stopPct: 0.12,
  buyMs: 10 * MIN, sellMs: 15 * MIN, preMs: 60 * MIN, waitMs: 5 * MIN, minPool: 60, candN: 5, bars: 100, retryMs: 60e3, saveMs: 60e3, keepTrades: 300, keepDays: 120, dayMax: 200, warnPxMs: 3 * MIN,
});
// 백테스트에 쓴 69개 그대로 (ETF 069500·229200 은 거래대금 순위에만 들어감 · 주식팀 종목이라 사지 않음)
export const YJW_POOL = Object.freeze('000150 000270 000660 003230 003670 005380 005930 006400 006800 009150 009540 010120 010140 010950 011070 011200 012450 015760 028300 034020 035420 035720 035900 036930 039030 039490 041510 042660 047810 051910 052690 055550 058470 064350 066570 068270 069500 071050 079550 086520 086790 090430 096770 097950 105560 141080 145020 196170 207940 214450 229200 240810 247540 257720 259960 267260 272210 277810 298040 307950 323410 329180 352820 357780 373220 377300 402340 403870 454910'.split(' '));
export const YJW_EXIT_KO = Object.freeze({ stop: '손절 12%', time: '10거래일 끝', late: '10거래일 지남' });
export const YJW_WHY_KO = Object.freeze({ market: 'KODEX 200 이 20일선 아래 → 쉼', none: '살 종목 없음', late: '09:10 지남 → 오늘 안 삼', ...YJR_KO });

// ── 셈 (일봉 = [날짜, 시, 고, 저, 종, 거래량] · 날짜 차례 · prev = 앞 거래일 · 그 뒤 봉은 절대 안 봄)
const upTo = (bars, prev) => { let n = bars.length; while (n && bars[n - 1][0] > prev) n--; return n === bars.length ? bars : bars.slice(0, n); };
export function yjwMarket(bars, prev) {
  if (!Array.isArray(bars) || !prev) return null;
  const b = upTo(bars, prev), n = b.length;
  if (n < YJW.maN || b[n - 1][0] !== prev) return null; // 앞 거래일 봉이 아직 없음 → 모름
  let s = 0; for (let i = n - YJW.maN; i < n; i++) s += b[i][4];
  const ma = s / YJW.maN, c = b[n - 1][4];
  return fin(ma) && ma > 0 ? { d: prev, c, ma, up: c > ma } : null;
}
export function yjwRank(daily, prev, excl = []) {
  const A = [];
  for (const s of YJW_POOL) {
    const raw = daily?.[s]?.bars; if (!Array.isArray(raw)) continue;
    const b = upTo(raw, prev), n = b.length; if (n < 20 || b[n - 1][0] !== prev) continue;
    let tv = 0; for (let i = n - 20; i < n; i++) tv += b[i][4] * b[i][5];
    A.push({ sym: s, n, tv: tv / 20, c: b[n - 1][4], r: n > YJW.retN ? b[n - 1][4] / b[n - 1 - YJW.retN][4] - 1 : NaN });
  }
  A.sort((x, y) => y.tv - x.tv || (x.sym < y.sym ? -1 : 1));
  return A.slice(0, YJW.topN).filter(x => x.n >= YJW.minBars && fin(x.r) && !excl.includes(x.sym)).sort((x, y) => y.r - x.r || (x.sym < y.sym ? -1 : 1));
}

const st0 = t => ({ v: 1, bk: yjrBook(t), pos: null, ord: null, trades: [], seq: 0, kill: false, look: null, at: t });
export function yjwStateOk(s) {
  if (!obj(s) || s.v !== 1 || !obj(s.bk) || !fin(s.bk.krw) || s.bk.krw < -1 || !Array.isArray(s.trades) || !fin(s.seq)) return false;
  const p = s.pos; if (p && !(obj(p) && YJW_POOL.includes(p.sym) && p.qty > 0 && p.entry > 0 && p.stop > 0 && p.paid > 0 && Array.isArray(p.seen) && /^\d{4}-\d{2}-\d{2}$/.test(String(p.d0)))) return false;
  if (s.look && !(obj(s.look) && typeof s.look.d === 'string')) return false;
  return !s.ord || (obj(s.ord) && YJW_POOL.includes(s.ord.sym) && fin(s.ord.at));
}

export function makeYjsSwing({ cfg = () => ({}), note = null } = {}) {
  let st = null, bad = false, storeOk = false, err = '', loadTry = 0, lastSave = 0, eqNow = null, gate = '', kept = null, j = null, jDay = '', got = 0;
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  const say = (s, k) => { try { note?.(s, k); } catch { /* 알림만 */ } };
  const costs = { fee: YJT.KR.fee, tax: YJT.KR.tax, slip: YJT.slip };
  const won = x => `${Math.round(x).toLocaleString('en-US')}원`, pc = x => `${x >= 0 ? '+' : ''}${x.toFixed(2)}%`;
  async function load(X, t) {
    if (st || bad) return !!st;
    if (loadTry && t - loadTry < 15e3) return false;
    loadTry = t;
    try {
      const o = await X.pGet('paper:sw:state'), s = o == null ? st0(t) : typeof o === 'string' ? JSON.parse(o) : o;
      if (!yjwStateOk(s)) { bad = true; err = '저장된 10일 모의 장부가 이상함 (새 매수 없음 · 지우지 않음)'; return false; }
      const k = await X.pGet('paper:sw:idx'); kept = Array.isArray(k) ? k : [];
      st = s; storeOk = true; err = ''; return true;
    } catch (e) { err = `10일 모의 장부를 못 읽음: ${short(e, 40)}`; return false; }
  }
  // 상태 + 일지를 한 번에 저장 → 되면 새 상태로 (안 되면 예전 그대로)
  async function commit(X, t, next, evs = []) {
    const d = yjrDay(t);
    try {
      const put = {}, del = []; let nj = null, k2 = null;
      if (evs.length) {
        if (jDay !== d) { const o = await X.pGet(`paper:sw:j:${d}`); j = Array.isArray(o) ? o : []; jDay = d; }
        nj = j.concat(evs.map(e => ({ t, ...e }))).slice(-YJW.dayMax); put[`paper:sw:j:${d}`] = nj;
        if (!kept.includes(d)) { k2 = [...kept, d].sort(); while (k2.length > YJW.keepDays) del.push(`paper:sw:j:${k2.shift()}`); put['paper:sw:idx'] = k2; }
      }
      const s = { ...next, at: t }; put['paper:sw:state'] = s;
      if ((await X.pPut(put, del)) !== true) throw new Error('저장 실패');
      if (nj) j = nj; if (k2) kept = k2;
      st = s; storeOk = true; lastSave = t; if (err.startsWith('10일 모의 장부 저장')) err = ''; return true;
    } catch (e) { storeOk = false; err = `10일 모의 장부 저장 실패: ${short(e, 40)} (새 매수 없음)`; return false; }
  }
  const book = (m, sym, t, after = 0) => { const q = m?.ob?.[sym]; return q && q.bid > 0 && q.ask >= q.bid && fin(q.rx) && q.rx > after && t - q.rx <= YJR.quoteMaxMs ? q : null; };
  const barsOf = (m, s) => m?.daily?.[s]?.bars || null;
  // 오늘이 보유 며칠째 (산 날 = 1) · KODEX 200 일봉이 거래일 달력 · 못 받았으면 직접 본 날 수
  const dayN = (m, p) => { const b = barsOf(m, YJW.idx), n = b ? b.filter(x => x[0] >= p.d0 && x[0] < m.date).length + 1 : 0; return Math.max(n, p.seen.length); };

  async function closePos(X, t, m, q) {
    const p = st.pos, fill = Math.max(1, yjtRound('KR', q.bid * (1 - YJT.slip), -1)), gross = p.qty * fill, fee = gross * (costs.fee + costs.tax), net = gross - fee - p.paid;
    const bk = { ...st.bk, krw: st.bk.krw + gross - fee }, eq = yjrEquity(bk, null, null, null), why = p.exit.why, r1 = (fill / p.entry - 1) * 100;
    const mk = yjwMarket(barsOf(m, YJW.idx), m.cal?.prevDate);
    const tr = { id: p.id, mc: 'KR', sym: p.sym, nm: p.nm, setup: 'S', t0: p.at, t1: t, d0: p.d0, d1: m.date, days: dayN(m, p), entry: p.entry, exit: fill, qty: p.qty, stop: p.stop, net, pct: net / p.paid * 100, cost: fee + p.fee, why, mfe: Math.max(p.mfe, r1), mae: Math.min(p.mae, r1), r20: p.r20, mkt: p.mkt, mktX: mk, ver: `${YJW.ver}/${YJR.ver}` };
    const b2 = yjrClose(bk, net, eq); if (b2.halt && !st.bk.halt) b2.haltAt = t;
    if (!(await commit(X, t, { ...st, bk: b2, pos: null, trades: [...st.trades, tr].slice(-YJW.keepTrades) }, [{ k: 'exit', ...tr }]))) return;
    X.pin('KR', null);
    say(`📒 유진 주식 모의 매도 ${p.nm || p.sym} ${won(fill)} · ${YJW_EXIT_KO[why]} · ${tr.days}거래일 · ${pc(tr.pct)} (제일 좋을 때 ${pc(tr.mfe)} · 나쁠 때 ${pc(tr.mae)})`, `yjw:x:${p.id}`);
  }
  async function manage(X, t, m) {
    let p = st.pos; X.pin('KR', p.sym);
    if (!m || m.phase !== 'regular' || !m.cal?.reg || !m.date) return;
    if (p.exit) { const q = book(m, p.sym, t, p.exit.at); if (q) await closePos(X, t, m, q); return; }
    const own = barsOf(m, p.sym), first = !p.seen.includes(m.date), evs = [];
    if (m.date !== p.d0 && !own && t < m.cal.reg.s + YJW.waitMs) return; // 액면분할 확인용 일봉을 장 시작 5분까지만 기다림
    p = { ...p };
    if (own && p.ref) { // 액면분할·배당락으로 지난 값이 고쳐졌으면 산 값·손절도 같은 비율로
      const o = own.find(x => x[0] === p.ref.d), k = o ? o[4] / p.ref.c : 1;
      if (k > 0 && Math.abs(k - 1) > 0.005) { p = { ...p, entry: p.entry * k, stop: p.stop * k, px: p.px * k, qty: p.qty / k, ref: { d: p.ref.d, c: o[4] } }; evs.push({ k: 'adjust', sym: p.sym, ratio: k }); }
    }
    if (first) p.seen = [...p.seen, m.date];
    if (own && p.logD !== m.date && m.date !== p.d0) { // 날마다 한 줄: 지난 날들의 고가·저가까지 넣은 MFE/MAE + 20일선
      for (const b of own) if (b[0] > p.d0 && b[0] < m.date) { p.mfe = Math.max(p.mfe, (b[2] / p.entry - 1) * 100); p.mae = Math.min(p.mae, (b[3] / p.entry - 1) * 100); }
      p.logD = m.date; evs.push({ k: 'hold', sym: p.sym, day: dayN(m, p), mfe: p.mfe, mae: p.mae, mkt: yjwMarket(barsOf(m, YJW.idx), m.cal.prevDate) });
    }
    const q = book(m, p.sym, t), n = dayN(m, p); let why = '';
    if (q) {
      const r = (q.bid / p.entry - 1) * 100; p.px = q.bid; p.pxAt = t; p.mfe = Math.max(p.mfe, r); p.mae = Math.min(p.mae, r);
      if (q.bid <= p.stop) why = 'stop';
    }
    if (!why && n > YJW.hold) why = 'late'; else if (!why && n === YJW.hold && t >= m.cal.reg.e - YJW.sellMs) why = 'time';
    if (why) { p.exit = { why, at: t }; evs.push({ k: 'exit_sig', sym: p.sym, why, px: p.px, day: n }); }
    if (evs.length || first || t - lastSave >= YJW.saveMs) await commit(X, t, { ...st, pos: p }, evs); else st = { ...st, pos: p };
  }
  const done = (X, t, why, evs = []) => commit(X, t, { ...st, ord: null, look: { ...st.look, done: true, why } }, evs);
  async function order(X, t, m, day) {
    const o = st.ord; X.pin('KR', o.sym);
    const cancel = async why => { if (await done(X, t, why, [{ k: 'cancel', id: o.id, sym: o.sym, why }])) X.pin('KR', null); };
    if (!m || o.d !== m.date || m.phase !== 'regular' || !m.cal?.reg || t > m.cal.reg.s + YJW.buyMs) return cancel('late');
    if (yjpMode(C()) === 'stop') return cancel('kill');
    const q = book(m, o.sym, t, o.st === 'CREATED' ? o.at : o.sub); if (!q) return;
    const c = yjrCheckHold({ sym: o.sym, stopPct: YJW.stopPct, bk: st.bk, pos: st.pos, ord: null, eq: eqNow, day, t, q, phase: m.phase, elig: m.elig?.[o.sym]?.ok, lag: fin(q.ts) ? Math.max(0, q.rx - q.ts) : NaN, excl: X.excl, storeOk, costs });
    if (!c.ok) { if (['stale', 'lag', 'crossed', 'spread', 'book'].includes(c.why)) { gate = c.why; return; } return cancel(c.why); } // 호가가 나쁘면 09:10 까지 기다림
    if (o.st === 'CREATED') { await commit(X, t, { ...st, ord: { ...o, st: 'SUBMITTED', sub: t, qty: c.qty, token: c.token } }, [{ k: 'submit', id: o.id, sym: o.sym, qty: c.qty, risk: Math.round(c.risk), token: c.token }]); return; }
    const qty = Math.min(o.qty, c.qty), fill = yjtRound('KR', q.ask * (1 + YJT.slip), 1), fee = qty * fill * costs.fee, paid = qty * fill + fee; // 승인받은 수량보다 안 늘림
    if (!(paid > 0) || paid > st.bk.krw) return cancel('cash');
    const b = barsOf(m, o.sym), ref = b?.filter(x => x[0] < m.date).at(-1), nm = String(m.info?.[o.sym]?.name || '').slice(0, 20), r0 = (q.bid / fill - 1) * 100;
    const pos = { id: o.id, mc: 'KR', sym: o.sym, nm, at: t, d0: m.date, seen: [m.date], qty, entry: fill, stop: fill * (1 - YJW.stopPct), paid, fee, px: q.bid, pxAt: t, mfe: Math.max(0, r0), mae: Math.min(0, r0), r20: o.r20, mkt: o.mkt, ref: ref ? { d: ref[0], c: ref[4] } : null, exit: null, logD: m.date };
    if (!(await commit(X, t, { ...st, bk: { ...st.bk, krw: st.bk.krw - paid }, pos, ord: null, look: { ...st.look, done: true, why: '' } }, [{ k: 'entry', id: o.id, sym: o.sym, qty, px: fill, stop: pos.stop, r20: o.r20, mkt: o.mkt }]))) return;
    say(`📒 유진 주식 모의 매수 ${nm || o.sym} ${won(fill)} · 20일 ${pc(o.r20 * 100)} · KODEX 200 20일선 위 ✅ · 10거래일 보유 · 손절 ${won(pos.stop)}`, `yjw:b:${o.id}`);
  }
  // 오늘 볼 것: 시장 필터 → 종목 하나 (앞 거래일 봉만)
  async function look(X, t, m, day, idle) {
    if (!m?.cal?.reg || !m.cal.prevDate || !m.date || m.cal.date !== m.date || (m.phase !== 'pre' && m.phase !== 'regular')) return;
    let L = st.look?.d === m.date ? st.look : null;
    if (!L) {
      const mk = yjwMarket(barsOf(m, YJW.idx), m.cal.prevDate); if (!mk) return;
      L = { d: m.date, mkt: mk, done: !mk.up || !!st.pos, why: st.pos ? 'pos' : mk.up ? '' : 'market', cands: null, pick: null };
      if (!(await commit(X, t, { ...st, look: L }, [{ k: 'market', ...mk }]))) return;
    }
    if (L.done || st.pos || st.ord) return;
    if (t > m.cal.reg.s + YJW.buyMs) { await done(X, t, 'late', [{ k: 'skip', why: 'late' }]); return; }
    if (!L.cands) {
      const D = m.daily || {}; got = YJW_POOL.filter(s => D[s]?.bars).length;
      if (YJW_POOL.some(s => !D[s] || (!D[s].bars && D[s].n < 3)) || got < YJW.minPool) return; // 69개를 다 받은 뒤에 (3번 실패한 종목은 뺌 · 60개 미만이면 안 삼)
      const a = yjwRank(D, m.cal.prevDate, X.excl).slice(0, YJW.candN).map(x => ({ sym: x.sym, r: x.r, c: x.c }));
      if (!a.length) { await done(X, t, 'none', [{ k: 'skip', why: 'none' }]); return; }
      L = { ...L, cands: a }; if (!(await commit(X, t, { ...st, look: L }, [{ k: 'rank', got, top: a }]))) return;
    }
    if (!L.pick) {
      for (const x of L.cands) { const e = m.elig?.[x.sym]; if (!e) return; if (e.ok) { L = { ...L, pick: x }; break; } } // 1등부터 · 거래정지·유의종목이면 다음 순위
      if (!L.pick) { await done(X, t, 'none', [{ k: 'skip', why: 'none' }]); return; }
      const skip = L.cands.slice(0, L.cands.indexOf(L.pick)).map(x => ({ sym: x.sym, why: String(m.elig[x.sym].why || '') }));
      if (!(await commit(X, t, { ...st, look: L }, [{ k: 'pick', sym: L.pick.sym, r20: L.pick.r, skip }]))) return;
    }
    if (m.phase !== 'regular' || !idle) return;
    const g = yjrGate({ bk: st.bk, pos: st.pos, ord: st.ord, eq: eqNow, day, kill: yjpMode(C()) === 'stop', storeOk }); if (g) { gate = g; return; }
    const id = `yw${st.seq + 1}`;
    if (await commit(X, t, { ...st, seq: st.seq + 1, ord: { id, st: 'CREATED', at: t, d: m.date, sym: L.pick.sym, r20: L.pick.r, mkt: L.mkt } }, [{ k: 'order', id, sym: L.pick.sym }])) X.pin('KR', L.pick.sym);
  }
  async function tick0(X, t, idle) {
    if (!(await load(X, t))) return;
    const kill = yjpMode(C()) === 'stop', day = yjrDay(t), m = X.mk('KR'); gate = '';
    if (kill !== st.kill) await commit(X, t, { ...st, kill, bk: kill ? st.bk : yjrReview(st.bk) }, [{ k: kill ? 'kill_on' : 'kill_off', by: 'operator' }]);
    eqNow = yjrEquity(st.bk, st.pos, st.pos?.px ?? null, null);
    if (st.bk.day !== day && fin(eqNow)) await commit(X, t, { ...st, bk: yjrRoll(st.bk, day, eqNow) }, [{ k: 'day', eq: Math.round(eqNow) }]);
    if (st.bk.day === day && !st.bk.halt && fin(eqNow) && eqNow <= st.bk.sod * (1 - YJR.dayPct)) await commit(X, t, { ...st, bk: { ...st.bk, halt: 'day_loss', haltAt: t } }, [{ k: 'halt', why: 'day_loss' }]);
    { const b = yjrRest(st.bk, t); if (b !== st.bk) await commit(X, t, { ...st, bk: b }, [{ k: 'streak_end' }]); }
    if (st.pos) await manage(X, t, m); // 청산이 먼저
    if (st.ord) await order(X, t, m, day);
    await look(X, t, m, day, idle);
    eqNow = yjrEquity(st.bk, st.pos, st.pos?.px ?? null, null);
    if (!gate) gate = yjrGate({ bk: st.bk, pos: st.pos, ord: st.ord, eq: eqNow, day, kill, storeOk });
  }
  return {
    // idle = 예전 당일 모의가 비었는가 (보유가 남아 있으면 그것부터 정리 · 전체 1종목 한도 지킴)
    async tick(X, t, idle = true) { try { await tick0(X, t, idle); } catch (e) { err = short(e); } },
    // 데이터 엔진에게: 지금 필요한 일봉·종목 정보·유의사항 (읽기만 · 장 시작 1시간 전부터)
    need(m, t) {
      const no = { bars: [], info: [], warn: [] }, r = m?.cal?.reg, prev = m?.cal?.prevDate;
      if (!st || !r || !prev || (m.phase !== 'pre' && m.phase !== 'regular') || t < r.s - YJW.preMs) return no;
      const L = st.look?.d === m.date ? st.look : null, open = !st.pos && !L?.done && t <= r.s + YJW.buyMs, D = m.daily || {};
      const want = [...new Set([YJW.idx, ...(st.pos ? [st.pos.sym] : []), ...(open && !L?.cands ? YJW_POOL : [])])];
      const bars = want.filter(s => { const x = D[s]; if (!x) return true; const last = x.bars?.at(-1)?.[0] || '', key = s === YJW.idx || s === st.pos?.sym; return (!x.bars || last < prev) && x.n < (key ? 30 : 3) && t - x.at >= YJW.retryMs; });
      const C5 = open ? (L?.pick ? [L.pick] : L?.cands || []).map(x => x.sym) : [];
      return { bars, info: [...new Set([...C5, ...(st.pos ? [st.pos.sym] : [])])].filter(s => !m.info?.[s]), warn: C5.filter(s => !m.elig?.[s]) };
    },
    view(t = Date.now()) {
      if (!st) return { v: 1, ready: false, err };
      const s = yjpStats(st.trades), p = st.pos, L = st.look;
      return { v: 1, ready: true, on: yjpMode(C()), err, gate, eq: eqNow, got, streak: st.bk.streak,
        look: L ? { d: L.d, done: L.done, why: L.why, mkt: L.mkt, pick: L.pick ? { sym: L.pick.sym, r: L.pick.r } : null } : null,
        pos: p ? { sym: p.sym, nm: p.nm, qty: p.qty, entry: p.entry, px: p.px, stop: p.stop, at: p.at, day: p.seen.length, mfe: p.mfe, mae: p.mae, up: p.mkt?.up === true, old: t - p.pxAt > YJW.warnPxMs } : null,
        ord: st.ord ? st.ord.sym : '', last: st.trades.slice(-3).reverse().map(x => ({ sym: x.sym, nm: x.nm, why: x.why, pct: x.pct, mfe: x.mfe, mae: x.mae, days: x.days, up: x.mkt?.up === true, t1: x.t1 })),
        st: { n: s.n, win: s.win, pf: s.pf, avg: s.n ? st.trades.reduce((a, x) => a + x.pct, 0) / s.n : null, net: s.net } };
    },
    _st: () => st,
  };
}

// ── 폰으로 보낼 것 거르기 (숫자·짧은 글만)
const S_ = (x, n) => String(x ?? '').replace(/[<>\r\n]/g, ' ').slice(0, n);
const N_ = x => (x !== null && x !== '' && typeof x !== 'boolean' && fin(+x) ? +x : null);
const T_ = x => { const n = N_(x); return n != null && n > 0 && n < 8.64e15 ? Math.round(n) : 0; };
const D_ = x => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? String(x) : '');
const I_ = (x, hi = 999) => Math.max(0, Math.min(hi, Math.round(N_(x) || 0)));
export function yjwViewIn(o) {
  if (!obj(o)) return null;
  const ok = r => obj(r) && YJW_POOL.includes(String(r.sym)), s = obj(o.st) || {}, L = obj(o.look), k = obj(L?.mkt), p = o.pos;
  return {
    v: 1, ready: o.ready === true, on: o.on === 'stop' ? 'stop' : 'on', err: S_(o.err, 80), gate: Object.hasOwn(YJR_KO, o.gate) ? o.gate : '', eq: N_(o.eq), got: I_(o.got, 69), streak: I_(o.streak, 99),
    look: L ? { d: D_(L.d), done: L.done === true, why: Object.hasOwn(YJW_WHY_KO, L.why) ? L.why : '', mkt: k ? { d: D_(k.d), c: N_(k.c), ma: N_(k.ma), up: k.up === true } : null, pick: ok(L.pick) ? { sym: String(L.pick.sym), r: N_(L.pick.r) } : null } : null,
    pos: ok(p) ? { sym: String(p.sym), nm: S_(p.nm, 20), qty: N_(p.qty) || 0, entry: N_(p.entry), px: N_(p.px), stop: N_(p.stop), at: T_(p.at), day: I_(p.day), mfe: N_(p.mfe), mae: N_(p.mae), up: p.up === true, old: p.old === true } : null,
    ord: YJW_POOL.includes(String(o.ord)) ? String(o.ord) : '',
    last: (Array.isArray(o.last) ? o.last : []).filter(ok).slice(0, 3).map(r => ({ sym: String(r.sym), nm: S_(r.nm, 20), why: Object.hasOwn(YJW_EXIT_KO, r.why) ? r.why : 'stop', pct: N_(r.pct), mfe: N_(r.mfe), mae: N_(r.mae), days: I_(r.days), up: r.up === true, t1: T_(r.t1) })),
    st: { n: I_(s.n, 9999), win: N_(s.win), pf: N_(s.pf), avg: N_(s.avg), net: N_(s.net) || 0 },
  };
}
// ── 유진 카드 칸 (그리기만)
export function yjwCardHtml(x, { esc = s => String(s) } = {}) {
  if (!x) return '';
  const w = n => (fin(n) ? `${Math.round(n).toLocaleString('en-US')}원` : '—'), pc = n => (fin(n) ? `${n >= 0 ? '+' : ''}${n.toFixed(2)}%` : '—'), nm = r => esc(r.nm || r.sym), H = '<h4>📒 10일 보유 모의 (진짜 돈 아님)</h4>', L = [];
  if (!x.ready) return `${H}<p class="note">${x.err ? esc(x.err) : '장부 여는 중'}</p>`;
  const k = x.look?.mkt;
  L.push(k ? `KODEX 200 ${esc(k.d)} 종가 ${w(k.c)} · 20일선 ${w(k.ma)} → ${k.up ? '✅ 위 (매수 가능)' : '⛔ 아래 (새 매수 쉼)'}` : 'KODEX 200 20일선: 아직 (장 시작 1시간 전부터 확인)');
  if (x.pos) L.push(`🇰🇷 보유 ${nm(x.pos)} ${x.pos.day}/${YJW.hold}거래일 · ${w(x.pos.entry)} → ${w(x.pos.px)} (${pc((x.pos.px / x.pos.entry - 1) * 100)}) · 손절 ${w(x.pos.stop)}${x.pos.old ? ' · ⚠ 값 오래됨' : ''}`, `MFE ${pc(x.pos.mfe)} · MAE ${pc(x.pos.mae)} · 살 때 20일선 ${x.pos.up ? '위 ✅' : '모름'}`);
  else if (x.ord) L.push(`⏳ ${esc(x.ord)} 모의 주문 (호가 기다림)`);
  else if (x.look?.pick && !x.look.done) L.push(`오늘 고른 종목 ${esc(x.look.pick.sym)} (20일 ${pc(x.look.pick.r * 100)}) · 09:00~09:10 모의 매수`);
  else L.push(`보유 없음${x.look?.why ? ` · ${esc(YJW_WHY_KO[x.look.why])}` : ''}`);
  if (x.on === 'stop') L.push('🛑 새 매수 정지 (⚙ 에서 켬)'); else if (x.gate && x.gate !== 'pos' && x.gate !== 'order') L.push(`🛡 새 매수 막힘: ${YJR_KO[x.gate]}`);
  for (const r of x.last) L.push(`${r.pct > 0 ? '🟢' : '🔴'} ${nm(r)} ${pc(r.pct)} · ${YJW_EXIT_KO[r.why]} (${r.days}거래일) · MFE ${pc(r.mfe)} · MAE ${pc(r.mae)} · 20일선 ${r.up ? '위' : '모름'}`);
  const s = x.st; L.push(s.n && fin(s.win) ? `성적 ${s.n}건 · 승률 ${s.win.toFixed(0)}% · 한 번 평균 ${pc(s.avg)} · PF ${fin(s.pf) ? s.pf.toFixed(2) : '—'}${s.n < 50 ? ' · 아직 적어서 판단 못 함' : ''}` : '성적: 아직 거래 없음');
  L.push('69종목 중 20일 가장 강한 1개 · 10거래일 보유 · 손절 12% · 거래당 위험 0.25% (소수 주로 셈)');
  if (x.err) L.push(`⚠ ${esc(x.err)}`);
  return H + L.map(l => `<p class="note">${l}</p>`).join('');
}
