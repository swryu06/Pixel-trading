// 📒 v228.187 유진 주식 두뇌 6단계: 모의 매매 (PAPER 만 · 진짜 주문 길 없음 · 토스 주문을 부르는 코드 자체가 없음)
//  차례: 스캔 통과 종목 → 전략(yjsstrat) 제안 → 주문 CREATED → 새 호가로 리스크 엔진(yjsrisk) 승인 → SUBMITTED → 그 다음 새 호가의 매도호가에 체결 (FILLED) · 30초 안에 안 되면 CANCELED (안 쫓아감)
//  청산이 먼저: 손절·본전·목표·VWAP 이탈·추세 꺾임·시간·시장 약세·마감 전 · 체결은 그 다음 새 호가의 매수호가 (미끄러짐 뺌)
//  저장이 안 되면 새 매수 없음 (Fail closed) · 상태와 일지를 한 번에 저장 · 다시 켜도 이어짐 · 지난 장 보유는 다음 장 첫 호가에 정리
import { YJT, YJT_KO, YJT_EXIT_KO, yjtPropose, yjtExit, yjtRound } from './yjsstrat.js';
import { YJR, YJR_KO, yjrDay, yjrBook, yjrEquity, yjrGate, yjrCheck, yjrClose, yjrRoll, yjrReview, yjrRest, yjrRestEnd } from './yjsrisk.js';

const MIN = 60e3;
const fin = x => typeof x === 'number' && Number.isFinite(x);
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
const short = (x, n = 80) => String(x?.message ?? x ?? '').replace(/[\r\n]+/g, ' ').slice(0, n);
export const YJP = Object.freeze({ ordMs: 30e3, coolMs: 30 * MIN, keepTrades: 300, keepDays: 60, dayMax: 400, saveMs: 60e3, warnPxMs: 3 * MIN, thinSlip: 0.001 });
const kHm = t => new Date(t + 9 * 3600e3).toISOString().slice(11, 16); // 한국 시각
export const yjpMode = c => (c?.yjPaper === 'stop' ? 'stop' : 'on'); // 'stop' = 새 매수 정지 (보유는 규칙대로 청산) · 다시 'on' = 3연패 쉼을 바로 풂
const st0 = t => ({ v: 1, bk: yjrBook(t), pos: null, ord: null, trades: [], seq: 0, cool: {}, kill: false, at: t });
// 저장된 상태가 말이 되는지 (이상하면 새 매수 막음 · 지우지 않음)
export function yjpStateOk(s) {
  if (!obj(s) || s.v !== 1 || !obj(s.bk) || !fin(s.bk.krw) || s.bk.krw < -1 || !(s.bk.usd == null || (fin(s.bk.usd) && s.bk.usd >= -0.01)) || !Array.isArray(s.trades)) return false;
  if (s.pos && !(obj(s.pos) && (s.pos.mc === 'KR' || s.pos.mc === 'US') && s.pos.qty > 0 && s.pos.entry > 0 && s.pos.stop > 0 && s.pos.target > 0 && fin(s.pos.sessE))) return false;
  return !s.ord || (obj(s.ord) && obj(s.ord.p) && fin(s.ord.at));
}

// 성적 (셈만) · 표본이 적으면 그대로 적다고 보여 줌
export function yjpStats(trades) {
  const T = (trades || []).filter(x => fin(x?.net)), n = T.length, W = T.filter(x => x.net > 0), L = T.filter(x => x.net <= 0), sum = a => a.reduce((s, x) => s + x.net, 0);
  let eq = 0, pk = 0, mdd = 0; for (const x of T) { eq += x.net; pk = Math.max(pk, eq); mdd = Math.max(mdd, pk - eq); }
  const by = k => { const o = {}; for (const x of T) { const g = (o[x[k]] ||= { n: 0, w: 0, net: 0 }); g.n++; if (x.net > 0) g.w++; g.net += x.net; } return o; };
  const gl = -sum(L);
  return { n, win: n ? W.length / n * 100 : null, avgW: W.length ? sum(W) / W.length : null, avgL: L.length ? sum(L) / L.length : null, pf: gl > 0 ? sum(W) / gl : null, exp: n ? sum(T) / n : null, net: sum(T), mdd, cost: T.reduce((s, x) => s + (x.cost || 0), 0), hold: n ? T.reduce((s, x) => s + (x.t1 - x.t0), 0) / n / MIN : null, bySetup: by('setup'), byMc: by('mc'), byWhy: by('why') };
}

export function makeYjsPaper({ cfg = () => ({}), fx = () => null, note = null, dayOn = () => true } = {}) { // 📒 v228.190 dayOn() = false → 당일 신호로 새로 안 삼 (남은 보유는 규칙대로 정리 · 장부·성적은 그대로 둠)
  let st = null, storeOk = false, err = '', errAt = 0, eqNow = null, gate = '', lastSave = 0, loadTry = 0, seen = { KR: 0, US: 0 }, sigs = [], j = null, jDay = '', kept = null, bad = false;
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  const say = (s, k) => { try { note?.(s, k); } catch { /* 알림만 */ } };
  const FX = t => { try { const f = fx(); return f && fin(f.rate) && f.rate > 500 && f.rate < 5000 && t - f.at <= 24 * 3600e3 && f.at - t < 60e3 ? f.rate : null; } catch { return null; } };
  async function load(X, t) {
    if (st || bad) return !!st;
    if (t - loadTry < 15e3 && loadTry) return false;
    loadTry = t;
    try {
      const o = await X.pGet('paper:state'); // 저장소가 없으면 던짐
      const s = o == null ? st0(t) : typeof o === 'string' ? JSON.parse(o) : o;
      if (!yjpStateOk(s)) { bad = true; err = '저장된 모의 장부가 이상함 (새 매수 없음 · 지우지 않음)'; errAt = t; return false; }
      kept = (await X.pGet('paper:idx')) || []; if (!Array.isArray(kept)) kept = [];
      st = s; storeOk = true; err = ''; return true;
    } catch (e) { err = `모의 장부를 못 읽음: ${short(e, 40)}`; errAt = t; return false; }
  }
  // 상태 + 일지 한 번에 저장 → 되면 새 상태로 (안 되면 예전 상태 그대로 · 새 매수 막힘)
  async function commit(X, t, next, evs = []) {
    const d = yjrDay(t);
    try {
      const put = {}, del = [];
      if (evs.length) {
        if (jDay !== d) { const o = await X.pGet(`paper:j:${d}`); j = Array.isArray(o) ? o : []; jDay = d; }
        const nj = j.concat(evs.map(e => ({ t, ...e }))); if (nj.length > YJP.dayMax) nj.splice(0, nj.length - YJP.dayMax);
        put[`paper:j:${d}`] = nj;
        if (!kept.includes(d)) { const k2 = [...kept, d].sort(); while (k2.length > YJP.keepDays) del.push(`paper:j:${k2.shift()}`); put['paper:idx'] = k2; }
      }
      const s = { ...next, at: t }; put['paper:state'] = s;
      if ((await X.pPut(put, del)) !== true) throw new Error('저장 실패');
      if (evs.length) { j = put[`paper:j:${d}`]; if (put['paper:idx']) kept = put['paper:idx']; }
      st = s; storeOk = true; lastSave = t; return true;
    } catch (e) { storeOk = false; err = `모의 장부 저장 실패: ${short(e, 40)} (새 매수 없음)`; errAt = t; return false; }
  }
  const book = (m, sym, t, after = 0) => { const q = m?.ob?.[sym]; return q && q.bid > 0 && q.ask >= q.bid && fin(q.rx) && q.rx > after && t - q.rx <= YJR.quoteMaxMs ? q : null; };
  const px$ = (mc, x) => (mc === 'KR' ? `${Math.round(x).toLocaleString('en-US')}원` : `$${x.toFixed(2)}`);
  const won = x => `${x > 0 ? '+' : ''}${Math.round(x).toLocaleString('en-US')}원`;
  const costs = mc => ({ fee: YJT[mc].fee, tax: YJT[mc].tax, slip: YJT.slip });

  async function closePos(X, t, m, q, fxr) {
    const p = st.pos, M = YJT[p.mc], k = p.mc === 'US' ? fxr : 1;
    if (!(k > 0)) { err = '환율 모름 → 미국 청산 셈을 기다림'; errAt = t; return; }
    const thin = q.bidQty > 0 && p.qty <= q.bidQty ? 0 : YJP.thinSlip; // 물량이 얇으면 더 밀림
    const fill = Math.max(yjtRound(p.mc, q.bid * (1 - YJT.slip - thin), -1), yjtRound(p.mc, 0.01, 1)), gross = p.qty * fill, fee = gross * (M.fee + M.tax), net = gross - fee - p.paid;
    const bk = { ...st.bk }; if (p.mc === 'US') bk.usd += gross - fee; else bk.krw += gross - fee;
    const eq = yjrEquity(bk, null, null, fxr), why = p.exit.why, r = (fill - p.entry) / (p.entry - p.stop0);
    const tr = { id: p.id, mc: p.mc, sym: p.sym, nm: p.nm, setup: p.setup, t0: p.at, t1: t, entry: p.entry, exit: fill, qty: p.qty, stop: p.stop0, target: p.target, net: net * k, pct: net / p.paid * 100, r, cost: (fee + p.fee) * k, why, score: p.score, mfe: p.mfe, mae: p.mae, dir: p.dir, sigPx: p.sigPx, ver: `${p.ver}/${YJR.ver}` };
    const b2 = yjrClose(bk, tr.net, eq), was = st.bk.halt; if (b2.halt && !was) b2.haltAt = t;
    const cool = Object.fromEntries(Object.entries({ ...st.cool, [`${p.mc}:${p.sym}`]: t }).filter(([, x]) => t - x < YJP.coolMs));
    if (!(await commit(X, t, { ...st, bk: b2, pos: null, cool, trades: [...st.trades, tr].slice(-YJP.keepTrades) }, [{ k: 'exit', ...tr }]))) return;
    X.pin(p.mc, null); eqNow = eq;
    say(`📒 유진 주식 모의 매도 ${p.nm || p.sym} ${px$(p.mc, fill)} · ${YJT_EXIT_KO[why] || why} · ${won(tr.net)} (${tr.pct >= 0 ? '+' : ''}${tr.pct.toFixed(2)}%)`, `yjp:x:${p.id}`);
    if (b2.halt && !was) say(b2.halt === 'streak' ? `🛡 유진 주식 모의: ${YJR.lossStreak}번 연속 손실 → 새 매수 30분 쉼 · ${kHm(yjrRestEnd(b2))} 에 저절로 다시` : '🛡 유진 주식 모의: 하루 손실 1% → 오늘 새 매수 멈춤 (다음 날 07:00 KST 에 풀림)', `yjp:h:${p.id}`);
  }
  async function manage(X, t, fxr) {
    const p = st.pos, m = X.mk(p.mc); X.pin(p.mc, p.sym);
    if (!m || m.phase !== 'regular' || !m.cal?.reg) return;
    if (p.exit) { const q = book(m, p.sym, t, p.exit.at); if (q) await closePos(X, t, m, q, fxr); return; }
    const q = book(m, p.sym, t), px = q ? q.bid : null, sess = m.cal.reg, same = sess.e === p.sessE;
    const next = { ...p };
    if (px) { const r = (px / p.entry - 1) * 100; next.mfe = Math.max(p.mfe, r); next.mae = Math.min(p.mae, r); next.px = px; next.pxAt = t; }
    const x = yjtExit({ pos: next, px, t, bars: same ? m.series?.[p.sym]?.bars : null, sess, ct: X.ct(t), dir: dirOf(X, p.mc, t) });
    next.stop = Math.max(p.stop, x.stop);
    if (x.exit) { next.exit = { why: x.why, at: t }; await commit(X, t, { ...st, pos: next }, [{ k: 'exit_sig', sym: p.sym, why: x.why, px }]); return; }
    if (next.stop > p.stop || t - lastSave >= YJP.saveMs) await commit(X, t, { ...st, pos: next }, next.stop > p.stop ? [{ k: 'stop_up', sym: p.sym, stop: next.stop }] : []);
    else st = { ...st, pos: next };
  }
  let dirC = { KR: null, US: null };
  const dirOf = (X, mc) => dirC[mc];
  async function order(X, t, fxr, day) {
    const o = st.ord, p = o.p, m = X.mk(p.mc); X.pin(p.mc, p.sym);
    const cancel = async why => { if (await commit(X, t, { ...st, ord: null, cool: { ...st.cool, [`${p.mc}:${p.sym}`]: t - YJP.coolMs + 3 * MIN } }, [{ k: 'cancel', id: o.id, sym: p.sym, setup: p.setup, why }])) { X.pin(p.mc, null); sig(t, p, why); } };
    if (t - o.at > YJP.ordMs) return cancel(o.st === 'CREATED' ? 'stale' : 'slip');
    if (yjpMode(C()) === 'stop') return cancel('kill');
    const q = book(m, p.sym, t, o.st === 'CREATED' ? o.at : o.sub); if (!q) return;
    const chk = () => yjrCheck({ p, bk: st.bk, pos: st.pos, ord: null, eq: eqNow, day, t, q, phase: m.phase, elig: m.elig?.[p.sym]?.ok, lag: fin(q.ts) ? Math.max(0, q.rx - q.ts) : NaN, fx: fxr, excl: X.excl, kill: false, storeOk, costs: costs(p.mc) });
    const c = chk(); if (!c.ok) return cancel(c.why); // 체결 직전에도 다시 검사
    if (o.st === 'CREATED') { await commit(X, t, { ...st, ord: { ...o, st: 'SUBMITTED', sub: t, qty: c.qty, lim: c.lim, token: c.token, risk: c.risk } }, [{ k: 'submit', id: o.id, sym: p.sym, qty: c.qty, risk: Math.round(c.risk), token: c.token }]); return; }
    const qty = Math.min(o.qty, c.qty), fill = yjtRound(p.mc, q.ask * (1 + YJT.slip), 1); // 승인받은 수량보다 절대 안 늘림
    if (!(qty > 0) || fill > o.lim * (1 + 2 * YJT.slip)) return cancel('slip');
    const fee = qty * fill * YJT[p.mc].fee, paid = qty * fill + fee, bk = { ...st.bk };
    if (p.mc === 'US') bk.usd -= paid; else bk.krw -= paid;
    if ((p.mc === 'US' ? bk.usd : bk.krw) < 0) return cancel('cash');
    const pos = { id: o.id, mc: p.mc, sym: p.sym, nm: String(m.info?.[p.sym]?.name || '').slice(0, 20), setup: p.setup, score: p.score, why: p.why, at: t, qty, entry: fill, sigPx: p.entry, stop0: p.stop, stop: p.stop, target: p.target, vwap0: p.vwap, paid, fee, mfe: 0, mae: 0, px: q.bid, pxAt: t, sessE: m.cal.reg.e, exit: null, dir: p.dir, ver: p.ver, risk: c.risk };
    if (!(await commit(X, t, { ...st, bk, pos, ord: null }, [{ k: 'entry', id: o.id, mc: p.mc, sym: p.sym, qty, px: fill, sig: p, sprBp: q.spr }]))) return;
    sig(t, p, '');
    say(`📒 유진 주식 모의 매수 ${pos.nm || pos.sym} ${px$(p.mc, fill)} × ${qty} · ${YJT_KO[p.setup]} ${p.score}점 · 손절 ${px$(p.mc, p.stop)} · 목표 ${px$(p.mc, p.target)}`, `yjp:b:${o.id}`);
  }
  const sig = (t, p, why) => { sigs.unshift({ t, mc: p.mc, sym: p.sym, nm: p.nm || '', setup: p.setup, score: p.score, why }); if (sigs.length > 5) sigs.length = 5; };
  async function hunt(X, t, mc, res, fxr, day) {
    const m = X.mk(mc); if (!m || m.phase !== 'regular' || !m.cal?.reg) return;
    const P = [], d = res.dir || [], main = d.find(x => x.vw != null) || d[0] || null; dirC[mc] = main;
    for (const r of res.rows) {
      if (!r.ok || X.excl.includes(r.sym) || t - (st.cool[`${mc}:${r.sym}`] || 0) < YJP.coolMs) continue;
      try {
        const x = yjtPropose({ mc, sym: r.sym, bars: m.series?.[r.sym]?.bars || [], sess: m.cal.reg, ct: res.ct, t, dir: main, sprBp: r.spr, maxSprBp: YJR.maxSprBp[mc] });
        if (x.ok) P.push({ ...x.p, nm: r.nm });
      } catch (e) { err = `전략 ${r.sym}: ${short(e, 40)}`; errAt = t; }
    }
    if (!P.length) return;
    P.sort((a, b) => b.score - a.score || (a.sym < b.sym ? -1 : 1));
    const g = yjrGate({ bk: st.bk, pos: st.pos, ord: st.ord, eq: eqNow, day, kill: yjpMode(C()) === 'stop', storeOk }) || (mc === 'US' && !(fxr > 0) ? 'fx' : '');
    if (g) { for (const p of P) sig(t, p, g); await commit(X, t, st, P.map(p => ({ k: 'signal', mc, sym: p.sym, setup: p.setup, score: p.score, entry: p.entry, stop: p.stop, target: p.target, no: g }))); return; }
    const p = P[0], id = `yp${st.seq + 1}`;
    if (await commit(X, t, { ...st, seq: st.seq + 1, ord: { id, st: 'CREATED', at: t, p } }, [...P.slice(1).map(z => ({ k: 'signal', mc, sym: z.sym, setup: z.setup, score: z.score, no: 'rank' })), { k: 'order', id, p }])) X.pin(mc, p.sym);
  }
  async function tick0(X, t, last) {
    if (!(await load(X, t))) return;
    const kill = yjpMode(C()) === 'stop', day = yjrDay(t), fxr = FX(t);
    if (kill !== st.kill) await commit(X, t, { ...st, kill, bk: kill ? st.bk : yjrReview(st.bk) }, [{ k: kill ? 'kill_on' : 'kill_off', by: 'operator' }]);
    if (st.bk.usd == null && fxr) await commit(X, t, { ...st, bk: { ...st.bk, usd: YJR.capKRW * (1 - YJR.splitKR) / fxr, fx0: fxr } }, [{ k: 'fx_start', fx: fxr }]);
    const ps = st.pos; eqNow = yjrEquity(st.bk, ps, ps ? ps.px : null, fxr);
    if (st.bk.day !== day && fin(eqNow)) await commit(X, t, { ...st, bk: yjrRoll(st.bk, day, eqNow) }, [{ k: 'day', eq: Math.round(eqNow) }]);
    if (st.bk.day === day && !st.bk.halt && fin(eqNow) && eqNow <= st.bk.sod * (1 - YJR.dayPct)) await commit(X, t, { ...st, bk: { ...st.bk, halt: 'day_loss', haltAt: t } }, [{ k: 'halt', why: 'day_loss', eq: Math.round(eqNow) }]); // 평가 손실 포함
    { const b = yjrRest(st.bk, t); if (b !== st.bk && await commit(X, t, { ...st, bk: b }, [{ k: 'streak_end' }])) say('▶ 유진 주식 모의: 30분 쉼 끝 → 새 매수 다시', `yjp:r:${t}`); }
    for (const mc of ['KR', 'US']) { const r = last(mc); if (r && r.dir) dirC[mc] = r.dir.find(x => x.vw != null) || null; }
    if (st.pos) await manage(X, t, fxr); // 청산이 먼저
    if (st.ord) await order(X, t, fxr, day);
    for (const mc of ['KR', 'US']) { const r = last(mc); if (!r || r.at === seen[mc]) continue; const first = !seen[mc]; seen[mc] = r.at; if (dayOn() && (!first || t - r.at < YJR.sigMaxMs)) await hunt(X, t, mc, r, fxr, day); }
    eqNow = yjrEquity(st.bk, st.pos, st.pos ? st.pos.px : null, fxr);
    gate = yjrGate({ bk: st.bk, pos: st.pos, ord: st.ord, eq: eqNow, day, kill, storeOk });
    if (storeOk && err.startsWith('모의 장부 저장')) err = '';
  }
  return {
    async tick(X, t, last) { try { await tick0(X, t, last); } catch (e) { err = short(e); errAt = t; } },
    idle: () => (st ? !st.pos && !st.ord : bad), // 📒 v228.190 당일 모의가 비었는가 (10일 보유 모의가 전체 1종목 한도를 지키려고 물어봄)
    // 화면·폰으로 (숫자·짧은 글만)
    view(t = Date.now()) {
      if (!st) return { v: 1, mode: 'paper', on: yjpMode(C()), ready: false, err };
      const s = yjpStats(st.trades), p = st.pos, b = st.bk, dT = st.trades.filter(x => yjrDay(x.t1) === yjrDay(t));
      return { v: 1, mode: 'paper', on: yjpMode(C()), ready: true, ...(dayOn() ? {} : { dayOff: true }), err, eq: eqNow, sod: b.sod, krw: b.krw, usd: b.usd, streak: b.streak, gate, rest: yjrRestEnd(b), day: { n: dT.length, net: dT.reduce((a, x) => a + x.net, 0) },
        pos: p ? { mc: p.mc, sym: p.sym, nm: p.nm, setup: p.setup, score: p.score, qty: p.qty, entry: p.entry, px: p.px, stop: p.stop, target: p.target, at: p.at, old: t - p.pxAt > YJP.warnPxMs } : null,
        ord: st.ord ? { mc: st.ord.p.mc, sym: st.ord.p.sym, st: st.ord.st } : null, sig: sigs.slice(0, 5),
        last: st.trades.slice(-3).reverse().map(x => ({ mc: x.mc, sym: x.sym, nm: x.nm, setup: x.setup, why: x.why, net: x.net, pct: x.pct, t1: x.t1 })),
        st: { n: s.n, win: s.win, pf: s.pf, exp: s.exp, net: s.net, mdd: s.mdd, cost: s.cost, hold: s.hold, set: s.bySetup } };
    },
    _st: () => st,
  };
}

// ── 폰으로 보낼 것 거르기
const SYM_RE = /^(?:(?=.*\d)[0-9A-Z]{6}|[A-Z]{1,5}(?:[.-][A-Z]{1,2})?)$/;
const S_ = (x, n) => String(x ?? '').replace(/[<>\r\n]/g, ' ').slice(0, n);
const N_ = x => (x !== null && x !== '' && typeof x !== 'boolean' && fin(+x) ? +x : null);
const T_ = x => { const n = N_(x); return n != null && n > 0 && n < 8.64e15 ? Math.round(n) : 0; };
const mc_ = x => (x === 'US' ? 'US' : 'KR'), set_ = x => (Object.hasOwn(YJT_KO, x) ? x : 'A');
const why_ = x => (Object.hasOwn(YJR_KO, x) ? x : '');
export function yjpViewIn(o) {
  if (!obj(o)) return null;
  const sym = r => obj(r) && SYM_RE.test(String(r.sym || '')), id = r => ({ mc: mc_(r.mc), sym: String(r.sym), nm: S_(r.nm, 20) }), s = obj(o.st) || {}, d = obj(o.day) || {};
  return {
    ...(o.dayOff === true ? { dayOff: true } : {}), v: 1, mode: 'paper', on: o.on === 'stop' ? 'stop' : 'on', ready: o.ready === true, err: S_(o.err, 80), eq: N_(o.eq), sod: N_(o.sod), krw: N_(o.krw), usd: N_(o.usd), streak: Math.max(0, Math.min(99, Math.round(N_(o.streak) || 0))), gate: why_(o.gate), rest: T_(o.rest),
    day: { n: Math.max(0, Math.round(N_(d.n) || 0)), net: N_(d.net) || 0 },
    pos: sym(o.pos) ? { ...id(o.pos), setup: set_(o.pos.setup), score: N_(o.pos.score) || 0, qty: N_(o.pos.qty) || 0, entry: N_(o.pos.entry), px: N_(o.pos.px), stop: N_(o.pos.stop), target: N_(o.pos.target), at: T_(o.pos.at), old: o.pos.old === true } : null,
    ord: sym(o.ord) ? { mc: mc_(o.ord.mc), sym: String(o.ord.sym), st: o.ord.st === 'SUBMITTED' ? 'SUBMITTED' : 'CREATED' } : null,
    sig: (Array.isArray(o.sig) ? o.sig : []).filter(sym).slice(0, 5).map(r => ({ ...id(r), t: T_(r.t), setup: set_(r.setup), score: N_(r.score) || 0, why: why_(r.why) })),
    last: (Array.isArray(o.last) ? o.last : []).filter(sym).slice(0, 3).map(r => ({ ...id(r), setup: set_(r.setup), why: Object.hasOwn(YJT_EXIT_KO, r.why) ? r.why : 'stop', net: N_(r.net) || 0, pct: N_(r.pct) || 0, t1: T_(r.t1) })),
    st: { n: Math.max(0, Math.round(N_(s.n) || 0)), win: N_(s.win), pf: N_(s.pf), exp: N_(s.exp), net: N_(s.net) || 0, mdd: N_(s.mdd) || 0, cost: N_(s.cost) || 0, hold: N_(s.hold), set: Object.fromEntries(Object.entries(obj(s.set) || {}).filter(([k, g]) => Object.hasOwn(YJT_KO, k) && obj(g)).map(([k, g]) => [k, { n: Math.max(0, Math.round(N_(g.n) || 0)), w: Math.max(0, Math.round(N_(g.w) || 0)), net: N_(g.net) || 0 }])) },
  };
}
// ── 유진 카드 모의 칸 (그리기만)
export function yjpCardHtml(x, { esc = s => String(s), hm = () => '' } = {}) {
  if (!x) return '';
  const L = [], w = n => (fin(n) ? `${n > 0 ? '+' : ''}${Math.round(n).toLocaleString('en-US')}원` : '—'), pr = (mc, n) => (!fin(n) ? '—' : mc === 'KR' ? `${Math.round(n).toLocaleString('en-US')}원` : `$${n.toFixed(2)}`), nm = r => esc(r.nm || r.sym), p1 = n => (fin(n) ? `${n > 0 ? '+' : ''}${n.toFixed(2)}%` : '—');
  if (!x.ready) return `<h4>📒 모의 매매 (진짜 돈 아님)</h4><p class="note">${x.err ? esc(x.err) : '장부 여는 중'}</p>`;
  if (x.dayOff && !x.pos) return `<h4>📒 예전 당일 모의 (끝남)</h4><p class="note">10일 보유 규칙으로 바꿈${x.st.n && fin(x.st.win) ? ` · 지난 성적 ${x.st.n}건 · 승률 ${x.st.win.toFixed(0)}% · 합계 ${w(x.st.net)}` : ''}</p>`;
  L.push(`평가 ${fin(x.eq) ? `${Math.round(x.eq).toLocaleString('en-US')}원` : '환율 기다리는 중'} (시작 ${YJR.capKRW.toLocaleString('en-US')}원) · 오늘 ${x.day.n}건 ${w(x.day.net)}`);
  if (x.pos) L.push(`${x.pos.mc === 'KR' ? '🇰🇷' : '🇺🇸'} 보유 ${nm(x.pos)} ${x.pos.qty}주 @ ${pr(x.pos.mc, x.pos.entry)} → ${pr(x.pos.mc, x.pos.px)} (${p1((x.pos.px / x.pos.entry - 1) * 100)}) · ${YJT_KO[x.pos.setup]} ${x.pos.score}점 · 손절 ${pr(x.pos.mc, x.pos.stop)} · 목표 ${pr(x.pos.mc, x.pos.target)}${x.pos.old ? ' · ⚠ 값 오래됨' : ''}`);
  else if (x.ord) L.push(`⏳ ${esc(x.ord.sym)} 모의 주문 ${x.ord.st === 'SUBMITTED' ? '체결 기다림' : '검사 중'}`);
  else L.push('보유 없음');
  if (x.on === 'stop') L.push("🛑 새 매수 정지 (⚙ 에서 켬)"); else if (x.gate && x.gate !== 'pos' && x.gate !== 'order') L.push(`🛡 새 매수 막힘: ${YJR_KO[x.gate]}${x.gate === 'streak' && x.rest ? ` · ${esc(kHm(x.rest))} 에 저절로 다시` : ''}`);
  for (const r of x.last) L.push(`${r.net > 0 ? '🟢' : '🔴'} ${nm(r)} ${YJT_KO[r.setup]} → ${YJT_EXIT_KO[r.why]} ${w(r.net)} (${p1(r.pct)}) ${esc(hm(r.t1))}`);
  for (const r of x.sig.filter(r => r.why).slice(0, 2)) L.push(`신호만 ${esc(hm(r.t))} ${nm(r)} ${YJT_KO[r.setup]} ${r.score}점 · 안 삼: ${YJR_KO[r.why]}`);
  const s = x.st;
  L.push(s.n ? `성적 ${s.n}건 · 승률 ${s.win.toFixed(0)}% · 손익비(PF) ${fin(s.pf) ? s.pf.toFixed(2) : '—'} · 한 건 평균 ${w(s.exp)} · 합계 ${w(s.net)} · 최대 낙폭 ${Math.round(s.mdd).toLocaleString('en-US')}원${s.n < 50 ? ' · 아직 표본이 적어 판단 못 함' : ''}` : '성적: 아직 거래 없음');
  const by = Object.entries(s.set).map(([k, g]) => `${YJT_KO[k]} ${g.w}/${g.n} ${w(g.net)}`).join(' · '); if (by) L.push(by);
  L.push('🛡 한도: 한 번에 1종목 · 거래당 위험 0.25% · 하루 손실 1% · 3연패면 30분 쉼 (유진이는 못 바꿈)');
  if (x.err) L.push(`⚠ ${esc(x.err)}`);
  return `<h4>📒 모의 매매 (진짜 돈 아님)</h4>${L.map(l => `<p class="note">${l}</p>`).join('')}`;
}
