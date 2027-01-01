// 🤝 v228.225 코인 3갈래 (회의·유진·하준) 이름표 + 장부 합계 ≤ 빗썸 잔고 확인
//  · 이름표(pos.team): 새 보유·예전 보유 모두 산 길(via)로 자동 (감시 틱마다 빈 칸만 채움)
//  · 1분마다(엔진 잔고 비교 때): 같은 코인 몫들의 합이 빗썸 잔고(묶인 양 포함)보다 많으면 — 연속 2번 — 그 코인 새 매수만 멈추고 알림 1번
//    손절·익절·매도는 그대로 · 잔고가 다시 맞으면 저절로 풀림 · 주문이 오가는 중이거나 결과를 모르는 주문이 있으면 건너뜀 (주문은 안 냄 · 읽기만)
import { laneTeam, teamOf } from './codebuy.js';
import { Broker, noFill } from './broker.js';
import { tgSend } from './notify.js';
import * as S from './store.js';

export const LB = Object.freeze({ n: 2, minKRW: 500, minPct: 0.5 }); // 연속 횟수 · 모자란 양이 500원·0.5% 보다 클 때만 (소수점 끝자리 오차 빼기)
const won = n => Math.round(+n || 0).toLocaleString('ko-KR');

export function tagTeams(ps) {
  let n = 0;
  for (const p of ps || []) if (p && !p.team && p.mode !== 'hand' && !p.srv) { p.team = laneTeam(p.via); n++; }
  return n;
}
// 순수: 실전 몫 합계가 잔고보다 많은 코인 → [{ m, short, krw, tot, have }]
export function lotShort(ps, acc, prices = {}, skip = () => false) {
  const want = new Map(), out = [];
  for (const p of ps || []) if (p?.mode === 'live' && !p.srv && +p.qty > 0) want.set(p.market, (want.get(p.market) || 0) + Math.max(0, +p.qty - (+p.tl?.fv || +p.tl?.pv || 0))); // 🎯 v228.265 걸린 목표가 매도로 이미 팔린 것을 아는 양은 뺌
  for (const [m, tot] of want) {
    if (skip(m)) continue;
    const a = acc.find(x => x?.currency === m.slice(4)), have = (+a?.balance || 0) + (+a?.locked || 0), short = tot - have;
    const px = +prices[m] || +(ps.find(p => p.market === m)?.entry) || 0, krw = short * px;
    if (krw > LB.minKRW && short > tot * LB.minPct / 100) out.push({ m, short, krw, tot, have });
  }
  return out;
}
export const lbNo = (st, m, mode = 'live') => (mode === 'live' && m && st?.lotBad?.[m]?.on ? '장부 합계가 빗썸 잔고보다 많음 (잔고 확인 전까지 이 코인 새로 안 삼)' : '');

export async function lbCheck(eng, now = Date.now()) {
  if (eng.cfg?.mode !== 'live' || S.roWatch() || eng.roOn || typeof eng.api?.accounts !== 'function') return null;
  const bad = eng.st.lotBad || {}, ps = eng.st.positions || [], live = ps.some(p => p?.mode === 'live' && !p.srv);
  if (!live) { if (Object.keys(bad).length) { delete eng.st.lotBad; eng.save?.(); } return []; }
  const quiet = () => !eng.closing?.size && !eng.broker?.busy?.() && !(eng.st.positions || []).some(p => p.adding), seq = eng.broker?.seq?.();
  if (!quiet()) return null;
  const acc = await eng.api.accounts();
  if (!Array.isArray(acc) || !acc.length || !quiet() || eng.broker?.seq?.() !== seq) return null; // 그사이 주문이 오갔거나 못 읽음 → 다음에 (지금 상태 그대로)
  const busy = m => (eng.st.orderIntents || []).some(x => x?.market === m), cur = eng.st.positions || [], L = lotShort(cur, acc, eng.prices || {}, busy), next = {};
  for (const x of L) {
    const o = bad[x.m], n = Math.min(99, (o?.n || 0) + 1), on = o?.on || n >= LB.n ? 1 : 0;
    next[x.m] = { n, on, at: o?.at || now };
    if (on && !o?.on) {
      const lots = cur.filter(p => p.market === x.m && p.mode === 'live'), KO = { meeting: '회의', yujin: '유진', hajun: '하준', code: '코드' };
      const t = `🚨 ${lots[0]?.name || x.m.slice(4)}: 앱 장부 합계가 빗썸 잔고보다 약 ${won(x.krw)}원어치 많아요 (${lots.map(p => `${KO[teamOf(p)]} ${+(+p.qty).toPrecision(6)}`).join(' + ')} · 빗썸 ${+x.have.toPrecision(6)}). 이 코인은 새로 안 사고, 손절·매도는 그대로 해요. 빗썸 앱에서 직접 파셨다면 괜찮아요.`;
      try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ }
      try { tgSend(t, `lotbad|${x.m}|${next[x.m].at}`, eng.cfg); } catch { /* 알림만 */ }
    }
  }
  for (const m of Object.keys(bad)) {
    if (next[m]) continue;
    if (busy(m) && cur.some(p => p.market === m)) { next[m] = bad[m]; continue; } // 확인 못 한 코인은 그대로
    if (bad[m].on) { try { eng.ui?.say?.('GUARD', `✅ ${m.slice(4)}: 장부와 빗썸 잔고가 다시 맞아 새 매수를 풀었어요.`); } catch { /* 말만 */ } }
  }
  if (JSON.stringify(next) !== JSON.stringify(bad)) { if (Object.keys(next).length) eng.st.lotBad = next; else delete eng.st.lotBad; eng.save?.(); }
  return L;
}

// 주문 바로 앞 마지막 확인: 다른 갈래 몫이 있는 코인은 (남이 가진 돈 + 남이 살 나머지 + 내 몫 + 이번 주문) ≤ 한 코인 한도 → { krw } | { no }
export function lotClamp(eng, m, krw, plan = {}) {
  const ps = (eng?.st?.positions || []).filter(p => p?.market === m && p.mode === eng.cfg.mode && p.mode !== 'hand'), me = ps.find(p => p.id === plan?.posId), rest = ps.filter(p => p !== me);
  if (!rest.length) return { krw };
  const room = Math.floor(eng.lotCap() - rest.reduce((a, p) => a + eng.lotUsed(p), 0) - (+me?.cost || 0));
  return !(room >= 5000) ? { no: `한 코인 한도까지 남은 게 ${won(Math.max(0, room))}원 (회의·유진·하준 합계)` } : { krw: Math.min(krw, room) };
}
// 주문 기록 섞임 막기 (broker.js 는 그대로): 같은 코인을 다른 갈래가 사고파는 중에 낸 매도는 '잔고 차이'로 결과를 짐작하지 않고 빗썸 주문 목록으로만 확인
//  목록도 못 읽으면 기록을 남기고 다음에 다시 (판 줄 모르고 남의 몫까지 또 파는 일이 없게)
export function mixInstall(B) {
  if (!B || B.__lotMix) return; B.__lotMix = 1;
  const i0 = B._intent, f0 = B._soldFrom, o0 = B._ownSold, s0 = B.sell, b0 = B.buy;
  const back = (b, st, it) => { const s = b._st(st); it.sess = 'mix'; if (!(s.orderIntents ||= []).includes(it) && !s.orderIntents.some(x => x.id === it.id)) { s.orderIntents.push(it); b._save(); } };
  B._intent = function (st, it) {
    const others = (this._st(st)?.orderIntents || []).filter(x => x?.market === it.market && !(x.side === 'ask' && it.side === 'ask' && String(x.posId) === String(it.posId))) /* 같은 몫의 지난 매도는 예전 규칙 그대로 (기준은 _shift 가 옮김) */, r = i0.call(this, st, it);
    if (r?.side === 'ask' && others.length) { r.mix = 1; for (const x of others) if (x.side === 'ask') { x.mix = 1; x.sess = 'mix'; } }
    if (r?.side === 'ask') (this._lastAsk ||= new Map()).set(String(r.posId), r);
    return r;
  };
  B._soldFrom = function (it, ...a) { if (it?.mix) { it.sess = 'mix'; return null; } return f0.call(this, it, ...a); };
  B._ownSold = async function (it, maxQty, price) {
    if (!it?.mix) return o0.call(this, it, maxQty, price);
    let o; try { o = await this._ownFill(it, price); } catch (e) { throw Object.assign(new Error('지난 매도 결과를 빗썸 주문 목록에서 확인하는 중 (곧 다시)'), { mixOpen: it }); }
    const qty = Math.min(o.vol, maxQty), k = o.vol > 0 ? qty / o.vol : 0;
    return qty > 0 && o.funds > 0 ? { proceeds: (o.funds - o.fee) * k, avg: o.funds / o.vol, fee: o.fee * k, qty, recon: true, ...(it.reason ? { why: it.reason } : {}) } : null;
  };
  B.sell = async function (st, pos, ...a) {
    try { return await s0.call(this, st, pos, ...a); } catch (e) {
      const it = e?.mixOpen || (e?.unknown ? this._lastAsk?.get(String(pos?.id)) : null); if (it?.mix) back(this, st, it);
      throw e;
    }
  };
  B.buy = async function (st, m, krw, px, plan = {}) {
    const eng = this.lotEng; let k = krw;
    if (eng?.lotCap) { let c = null; try { c = lotClamp(eng, m, krw, plan); } catch { c = null; } if (c?.no) throw noFill(new Error(`${m.slice(4)} ${c.no} → 안 삼`)); if (c) k = c.krw; }
    return b0.call(this, st, m, k, px, plan);
  };
}

export function lbInstall(Engine) {
  mixInstall(Broker.prototype);
  const P = Engine?.prototype; if (!P || P.__lotbal) return; P.__lotbal = 1;
  const t0 = P.tick, b0 = P.block, c0 = P.balanceCheck;
  if (t0) P.tick = function (...a) { try { if (this.broker) this.broker.lotEng = this; if (tagTeams(this.st?.positions)) this.save?.(); } catch { /* 이름표만 */ } return t0.apply(this, a); };
  if (b0) P.block = function (ph, m, ...a) { const r = b0.call(this, ph, m, ...a); if (this.broker) this.broker.lotEng = this; return r || lbNo(this.st, m, this.cfg?.mode); };
  if (c0) P.balanceCheck = async function (...a) { try { return await c0.apply(this, a); } finally { try { await lbCheck(this); } catch { /* 다음 1분에 */ } } };
}
