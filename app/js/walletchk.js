// 🔄 v228.243 빗썸 지갑 ↔ 앱 장부 5분 맞추기 (안전장치 · AI 0원 · 실전만)
//  ① 장부에는 있는데 지갑에 없거나 1% 넘게 모자람 → 장부를 지갑에 맞춤 (줄이기만) + 텔레그램
//  ② 장부에 없는데 지갑에 5,000원어치↑ → '직접 산 코인' 알림만. 절대 안 팖 · 장부에 안 넣음
//     지갑이 장부보다 많은 것도 ② 로 봄: 장부에 더하면 봇이 대표님 코인까지 팔게 됨
//  ③ 보유 중인데 손절선·목표가가 비었거나 가격 감시가 멈춤 → 지훈에게 다시 등록 (손절선은 넓히지 않음)
//  조회가 안 되면 3번까지 다시 · 그래도 안 되면 장부를 안 건드림 · 고치기 바로 앞에 지갑을 한 번 더 읽어 같은 결과일 때만
//  주문은 하나도 안 냄 (읽기만) · engine.js·broker.js 는 그대로
import { load, save } from './store.js';
import { isDeskPos } from './risk.js';
import { msLeft, msAdd } from './minsell.js';
import { tgSend } from './notify.js';

export const SYNC_CONFIG = Object.freeze({
  on: true,
  everyMs: 5 * 60e3,      // 점검 주기
  tolPct: 1,              // 수량 오차 허용 %
  minKRW: 5000,           // 미등록 코인 알림 · 팔 수 있는 최소 금액
  tries: 3,               // 조회 실패 때 시도 횟수
  retryMs: 2000,          // 시도 사이 쉬기
  confirmMs: 3000,        // 고치기 앞 다시 읽기까지
  massN: 3,               // 한 번에 이만큼 사라지면 다음 점검에서도 같을 때만 고침
  staleMs: 90e3,          // 가격이 이보다 오래되면 감시 멈춤으로 봄
  againMs: 24 * 3600e3,   // 같은 미등록 코인 다시 알림
  warnMs: 3600e3,         // 조회 실패·감시 꺼짐 다시 알림
  stopPct: 1.2,           // 손절선이 아예 없을 때 산 값 아래 %
  targetX: 1.5,           // 목표가가 없을 때 손절 폭의 배수
  keep: 50,               // 남기는 점검 기록
});
export const WS_KEY = 'walletSync';
const C0 = SYNC_CONFIG, num = v => (Number.isFinite(+v) ? +v : 0), won = n => Math.round(n).toLocaleString('ko-KR'), q6 = n => +(+n).toPrecision(6), coin = m => String(m).slice(4);
const zzz = ms => new Promise(r => setTimeout(r, ms));
const errTx = e => String(e?.message || e || '?').replace(/\d+\.\d+\.\d+\.\d+/g, '(주소)').slice(0, 50);
export const wsLoad = () => { let v; try { v = load(WS_KEY, null); } catch { v = null; } return { last: null, log: [], un: {}, warn: {}, hold: null, n: 0, ...(v && typeof v === 'object' ? v : {}) }; };
const put = v => { try { save(WS_KEY, v); } catch { /* 다음 점검에 */ } };

// 지갑 목록 모양 확인: 원화 줄이 없거나 숫자가 아니면 못 읽은 것으로 봄
export function wsWallet(acc) {
  if (!Array.isArray(acc) || !acc.some(a => a?.currency === 'KRW')) throw new Error('잔고 답이 이상함');
  const w = {};
  for (const a of acc) {
    const b = Number(a?.balance), l = Number(a?.locked ?? 0);
    if (!a?.currency || !Number.isFinite(b) || !Number.isFinite(l)) throw new Error('잔고 숫자가 이상함');
    if (a.currency !== 'KRW' && a.currency !== 'P' && b + l > 0) w[`KRW-${a.currency}`] = { q: b + l, lock: l, avg: num(a.avg_buy_price) };
  }
  return w;
}
const liveOf = ps => (ps || []).filter(p => p?.mode === 'live' && !p.srv && num(p.qty) > 0);
// 순수 비교 → { low: [모자람], un: [앱이 모르는 코인] }
export function wsDiff(ps, wallet, { px = {}, left = {}, skip = () => false } = {}, C = C0) {
  const book = {}, low = [], un = [];
  for (const p of ps || []) if (p?.mode === 'live' || p?.mode === 'hand') { const b = (book[p.market] ||= { q: 0, live: 0 }); b.q += num(p.qty); if (p.mode === 'live' && !p.srv) b.live += num(p.qty); }
  for (const [m, b] of Object.entries(book)) {
    if (skip(m) || !(b.live > 0)) continue;
    const have = num(wallet[m]?.q);
    if (b.q - have > b.q * C.tolPct / 100) low.push({ m, book: b.q, have });
  }
  for (const [m, w] of Object.entries(wallet)) {
    if (skip(m)) continue;
    const b = num(book[m]?.q), more = w.q - b - num(left[m]?.qty), p = num(px[m]) || w.avg, krw = more * p;
    if (more > b * C.tolPct / 100 && krw >= C.minKRW) un.push({ m, q: more, krw, held: b > 0 });
  }
  return { low, un };
}
// 손절선·목표가가 빠진 보유 → 채울 값 (null = 정상)
export function wsGuard(p, C = C0) {
  if (!(num(p?.entry) > 0) || p.hodl) return null;
  const f = {}, cap = p.entry * (1 - C.stopPct / 100);
  if (!(num(p.stop) > 0)) f.stop = num(p.initStop) > 0 ? p.initStop : cap;
  if (!(num(p.initStop) > 0)) f.initStop = Math.min(num(p.stop) || cap, cap);
  const own = isDeskPos(p) || p.tk || p.big4 || p.grid || p.tp3 || p.partialDone || String(p.via || '').startsWith('tk:') || p.sqh;
  if (!own && !(num(p.target) > 0)) f.target = p.entry * (1 + Math.max(C.stopPct, (1 - (f.initStop || p.initStop) / p.entry) * 100) * C.targetX / 100);
  return Object.keys(f).length ? f : null;
}

export function wsInstall(e, { on = () => true, tg = tgSend, sleep = zzz, C = C0, timer = true } = {}) {
  if (!e || e.__wsOn) return false; e.__wsOn = true;
  const ok = () => { try { return C.on && on() && !e.roOn && !e.reloading && e.cfg?.mode === 'live' && typeof e.api?.accounts === 'function'; } catch { return false; } };
  const say = (t, key) => { try { e.ui?.say?.('GUARD', t); } catch { /* 말만 */ } if (key) { try { tg(t, key, e.cfg); } catch { /* 알림만 */ } } };
  const ps = () => e.st?.positions || [];
  const skip = m => (e.st?.orderIntents || []).some(x => x?.market === m) || ps().some(p => p.market === m && (p.adding || p.tl || p.sellAgain || e.closing?.has?.(p.id))) || e.st?.pending?.market === m;
  const quiet = () => !e.closing?.size && !e.broker?.busy?.() && !(e.buyN > 0);
  // 3번까지 읽기 (지갑 + 미체결 주문)
  async function read(orders = true) {
    let err;
    for (let i = 0; i < C.tries; i++) {
      if (i) await sleep(C.retryMs);
      try {
        const w = wsWallet(await e.api.accounts()), wait = [];
        if (orders && typeof e.api.orders === 'function') for (const m of [...new Set([...liveOf(ps()).map(p => p.market), ...Object.keys(w).filter(x => w[x].lock > 0)])].slice(0, 30)) {
          const o = await e.api.orders({ market: m, state: 'wait', limit: 100 }); if (!Array.isArray(o)) throw new Error('미체결 주문 답이 이상함');
          for (const x of o) wait.push({ ...x, market: x.market || m });
        }
        return { w, wait, tries: i + 1 };
      } catch (x) { err = x; }
    }
    throw err;
  }
  async function prices(w) {
    const px = {}, need = [];
    for (const m of Object.keys(w)) { const p = e.pxFresh?.(m, 60e3); if (p > 0) px[m] = p; else need.push(m); }
    const add = r => { for (const t of Array.isArray(r) ? r : []) if (num(t?.trade_price) > 0) px[t.market] = +t.trade_price; };
    if (need.length) try { add(await e.api.ticker(need)); } catch { for (const m of need.slice(0, 20)) try { add(await e.api.ticker([m])); } catch { /* 산 값으로 봄 */ } }
    return px;
  }
  // 지갑에 없는 몫: 주문 없이 장부만 닫음 (이 몫의 매도만 바꿔치기 · 다른 매도는 그대로)
  async function drop(p, px, dust) {
    const b = e.broker, own = Object.prototype.hasOwnProperty.call(b, 'sell'), s0 = b.sell, id = p.id;
    b.sell = function (st, pos, ...a) { return pos?.id === id ? Promise.resolve({ proceeds: 0, avg: px, fee: 0, qty: 0, gone: true, ...(dust ? { dust: true } : {}) }) : s0.call(this, st, pos, ...a); };
    try { await (e.__close0 || e.close).call(e, p, 'gone', px, 1); } finally { if (own) b.sell = s0; else delete b.sell; }
    return !ps().some(x => x.id === id);
  }
  async function fix(x, px) {
    const lots = liveOf(ps()).filter(p => p.market === x.m), name = lots[0]?.name || coin(x.m), live = lots.reduce((a, p) => a + p.qty, 0), p = px || lots[0]?.entry || 0;
    const have = Math.max(0, x.have - (x.book - live)), dust = have > 0 && have * p < C.minKRW; // 직접 주문 몫(hand)은 빼고
    if (!lots.length || !(p > 0)) return null;
    if (!(have > 0) || dust) {
      let n = 0; for (const l of lots) if (await drop(l, p, dust)) n++;
      if (dust && n === lots.length) msAdd(x.m, have);
      return n ? { m: x.m, name, act: 'drop', book: q6(x.book), have: q6(x.have), tx: `${name}: 장부 ${q6(x.book)}개 · 지갑 ${q6(x.have)}개 → 장부에서 뺐어요${dust ? ` (남은 ${won(have * p)}원어치는 너무 작아 못 팔아요)` : ''}` } : null;
    }
    const k = have / live;
    for (const l of lots) { for (const f of ['qty', 'cost', 'origQty', 'origCost']) if (num(l[f]) > 0) l[f] *= k; if (l.dayPre?.v) l.dayPre.v *= k; l.synced = Date.now(); }
    e.save?.();
    return { m: x.m, name, act: 'cut', book: q6(x.book), have: q6(x.have), tx: `${name}: 장부 ${q6(x.book)}개 · 지갑 ${q6(x.have)}개 → 장부를 지갑에 맞췄어요` };
  }
  // 앱이 모르는 매도 주문이 걸린 보유 코인 (코인이 묶여 손절이 안 나갈 수 있음 · 취소는 안 함)
  const strange = wait => {
    const known = new Set([...(e.st.srvOrd || []).map(r => r?.u), ...(e.st.tlReg || []).map(r => r?.u), ...ps().map(p => p.tl?.id)].filter(Boolean)), held = new Set(liveOf(ps()).map(p => p.market));
    return wait.filter(o => o.side === 'ask' && held.has(o.market) && !skip(o.market) && !known.has(o.uuid) && Date.now() - (Date.parse(o.created_at) || 0) > 120e3);
  };
  let busy = false;
  e.walletSync = async function (now = Date.now()) {
    if (!ok() || busy) return null; busy = true;
    const S = wsLoad(), row = { at: now, r: 'ok', fix: [], un: [], re: [] }, lines = [];
    const due = (k, ms) => { if (now - num(S.warn[k]) < ms) return false; S.warn[k] = now; return true; };
    try {
      // ③ 감시 다시 등록 (지갑 조회와 상관없이)
      for (const p of liveOf(ps())) {
        const f = wsGuard(p, C); if (!f) continue; Object.assign(p, f); e.save?.(); row.re.push(p.market);
        lines.push(`🛎 ${p.name || coin(p.market)}: ${f.stop ? '손절' : f.target ? '목표' : '처음 손절'} 감시가 비어 있어 지훈에게 다시 맡겼어요 (손절 ${q6(p.stop)}원${num(p.target) > 0 ? ` · 목표 ${q6(p.target)}원` : ''})`);
      }
      if (liveOf(ps()).length) {
        if (!e.timer) { if (due('off', C.warnMs)) lines.push('🛎 보유 코인이 있는데 근무가 멈춰 있어 손절·익절 감시도 꺼져 있어요. 앱에서 근무를 켜 주세요.'); row.re.push('멈춤'); } else {
          const old = liveOf(ps()).filter(p => now - num(e.pxAt?.[p.market]?.at) > C.staleMs);
          if (old.length) { e.rtForce = true; try { Promise.resolve(e.tick?.()).catch(() => {}); } catch { /* 다음 틱 */ } row.re.push(...old.map(p => p.market)); if (due('stale', C.warnMs)) lines.push(`🛎 ${[...new Set(old.map(p => p.name || coin(p.market)))].join('·')}: 가격 감시가 멈춰 있어 지훈에게 다시 맡겼어요.`); }
        }
      }
      if (!quiet()) { row.r = 'busy'; return row; }
      // ①② 지갑과 비교
      const seq = e.broker?.seq?.(), still = () => quiet() && e.broker?.seq?.() === seq;
      let R; try { R = await read(); } catch (x) { row.r = 'fail'; row.err = errTx(x); if (due('fail', C.warnMs)) lines.push(`⚠ 빗썸 잔고를 ${C.tries}번 못 읽었어요 (${row.err}). 장부는 안 건드렸고 5분 뒤 다시 봐요.`); return row; }
      row.tries = R.tries; row.wait = R.wait.length;
      if (!still()) { row.r = 'busy'; return row; }
      const px = await prices(R.w), cmp = w => wsDiff(ps(), w, { px, left: msLeft(), skip }, C);
      let D = cmp(R.w); row.held = new Set(liveOf(ps()).map(p => p.market)).size; row.coins = Object.keys(R.w).length;
      if (D.low.length) {
        await sleep(C.confirmMs);
        let R2; try { R2 = await read(false); } catch (x) { row.r = 'fail'; row.err = errTx(x); return row; }
        if (!still()) { row.r = 'busy'; return row; }
        const D2 = cmp(R2.w), same = D2.low.filter(x => D.low.some(y => y.m === x.m && Math.abs(y.have - x.have) <= Math.max(x.have, 1e-12) * 0.001)), key = same.map(x => x.m).sort().join();
        D = D2;
        if (same.length >= C.massN && S.hold !== key) { S.hold = key; row.r = 'hold'; lines.push(`⚠ 코인 ${same.length}개가 지갑에서 한꺼번에 안 보여요. 빗썸 오류일 수 있어 5분 뒤에도 같으면 그때 장부를 맞춰요.`); } else {
          S.hold = null;
          for (const x of same) { if (skip(x.m)) continue; const r = await fix(x, px[x.m] || e.prices?.[x.m]); if (r) { row.fix.push({ m: r.m, act: r.act, book: r.book, have: r.have }); lines.push(`🔄 ${r.tx}`); } }
        }
      } else S.hold = null;
      const un = D.un.filter(x => !skip(x.m)); row.un = un.map(x => ({ m: x.m, krw: Math.round(x.krw) }));
      for (const m of Object.keys(S.un)) if (!un.some(x => x.m === m)) delete S.un[m];
      const fresh = un.filter(x => { const o = S.un[x.m]; return !o || now - o.at > C.againMs || (now - o.at > C.warnMs && Math.abs(x.q / o.q - 1) > C.tolPct / 100); });
      for (const x of fresh) S.un[x.m] = { at: now, q: x.q };
      if (fresh.length) lines.push(`👀 앱이 안 산 코인이 지갑에 있어요: ${fresh.map(x => `${coin(x.m)} 약 ${won(x.krw)}원${x.held ? '(앱 보유분 말고 더)' : ''}`).join(' · ')}. 봇은 팔지도 관리하지도 않아요.`);
      const od = strange(R.wait); row.odd = od.length;
      if (od.length && due(`odd:${od.map(o => o.uuid).sort().join()}`.slice(0, 120), C.againMs)) lines.push(`👀 앱이 안 건 매도 주문이 걸려 있어요: ${[...new Set(od.map(o => coin(o.market)))].join('·')}. 코인이 묶여 손절이 안 나갈 수 있으니 빗썸 앱에서 확인해 주세요.`);
      return row;
    } finally {
      busy = false;
      if (lines.length) say(lines.join('\n'), `wsync|${now}`);
      for (const k of Object.keys(S.warn)) if (now - S.warn[k] > 2 * C.againMs) delete S.warn[k];
      S.n++; S.last = row; S.log = [...S.log, row].slice(-C.keep); put(S);
      e.log?.(wsTx(row), 'GUARD');
    }
  };
  let at = 0;
  e.wsTick = (now = Date.now()) => { if (!ok() || now - at < C.everyMs) return null; at = now; return e.walletSync(now).then(r => { if (r?.r === 'busy') at = now - C.everyMs + 30e3; return r; }).catch(x => { e.log?.(`🔄 지갑 맞추기 오류: ${errTx(x)}`); return null; }); };
  if (timer) { at = Date.now() - C.everyMs + 60e3; const t = setInterval(() => e.wsTick(), 15e3); t?.unref?.(); } // 켜고 1분 뒤 첫 점검
  return true;
}
const RK = { ok: '정상', busy: '주문 중이라 건너뜀', fail: '못 읽음 · 장부 그대로', hold: '한꺼번에 사라짐 · 다음에 다시' };
export function wsTx(r) {
  if (!r) return '🔄 지갑 맞추기: 아직 점검 전';
  const t = new Date(r.at).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const x = [r.held != null ? `보유 ${r.held}개 확인` : '', r.fix?.length ? `장부 고침 ${r.fix.map(f => `${coin(f.m)} ${f.book}→${f.have}`).join(', ')}` : '', r.un?.length ? `미등록 ${r.un.map(u => coin(u.m)).join(', ')}` : '', r.re?.length ? `감시 재등록 ${r.re.length}` : '', r.tries > 1 ? `조회 ${r.tries}번째 성공` : '', r.err || ''].filter(Boolean);
  return `🔄 지갑 맞추기 ${t} · ${r.fix?.length || r.un?.length || r.re?.length ? (r.r === 'ok' ? '이상 있음' : RK[r.r]) : RK[r.r]}${x.length ? ` · ${x.join(' · ')}` : ''}`;
}
