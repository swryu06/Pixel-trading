// 🤝 v228.32 같은 코인 두 몫: 코드 몫(🎯 유진 데스크·🔥 하준·🗜·🟢·⏳ = CODE_LANES) + 회의 몫
//  대표님: "회의 중 같은 코인이어서 매수 하게는 못해?" → 코드 길은 회의가 같은 코인을 보고 있어도 먼저 삼 (codebuy.js codeNo)
//  · 회의가 나중에 그 코인을 승인하면 따로 '회의 몫'을 삼 · 크기 = 한 코인 한도(자본의 maxPositionPct %) − 코드 몫 (✂ 코드 몫 나머지 반도 미리 뺌)
//    남은 자리가 빗썸 최소 주문 5,000원 아래면 회의 몫은 안 삼 (오늘 매수 횟수 안 셈 · 이유를 말함)
//  · 몫마다 제 매도 규칙 (코드 몫 = 그 길 규칙 · 회의 몫 = 회의 계획) · 한 몫 손절이 다른 몫을 팔지 않음 · 그 몫 양만 팖 (빗썸 잔고보다 많이 안 팖: broker.sell 이 잔고로 자름)
//  · 한 몫을 팔면 다른 몫이 6,000원 아래로 남거나 (빗썸 5,000원 최소에 여유) 이 몫이 그 아래면 → 두 몫을 한 주문으로 같이 팔고 말함 (찌꺼기 안 남김)
//  · 급한 정리(유의·업비트 공지·반납 전·수동 매도·오토 종료·서버 끄기)는 두 몫 다 팖 (그 매도 하나가 두 몫을 같이)
//  · 일지는 몫마다 따로 (via 그대로 → 유진 코인별 증명·길별 성적에 회의 거래가 안 섞임) · 같이 판 다른 몫은 why 'lotmerge'
//  · 같은 코인 주문은 한 번에 하나 (매수 잠금 그대로 · 다른 몫이 파는 중이면 어느 이유든 끝나길 기다림 · 결과 모르는 매도가 남은 몫은 같이 안 팖)
//  · 두 몫을 같이 판 주문의 결과를 모르면 (기록에 두 몫 id = lots) 다시 볼 때도 두 몫을 같이 맞춤 · 그 사이 한 몫만 혼자 팔지 않음
//  · 회의 몫은 6,000원 이상일 때만 삼 (그 아래면 혼자 못 팔아 늘 코드 몫과 같이 팔리므로)
import { codeLane, teamOf, laneTeam } from './codebuy.js';
import { STOP_EXITS } from './engine-sell.js';
import { roundTripPct } from './risk.js';
import { jhHalf } from './jhsplit.js'; // ✂ v228.239
import * as S from './store.js';

export const LOT = Object.freeze({ alone: 5050 /* 🤝 v228.225 혼자 팔 수 있는 최소 (빗썸 5,000원 + 1%) */, minSell: 6000, minBuy: 6000, waitMs: 30e3 }); // minBuy: 회의 몫 최소 (빗썸 최소 5,000원 + 여유 = 혼자 팔 수 있는 6,000원 · 그 아래면 안 삼)
// 두 몫을 다 파는 이유 (sellAll·유의 점검·반납 정리 등은 몫마다 부르지만 한 주문으로 같이 · 'lotmerge' = 같이 판 몫이 다시 팔 때)
export const LOT_ALL = new Set(['warning', 'upwarning', 'cutoff', 'manual', 'autoend', 'srvoff', 'lotmerge']);
// 🤝 v228.126 📐 유진 기술별 매수 길(via 'tk:…')도 코드 몫 (예전엔 회의 보유로 셈 → 회의가 그 코인을 못 삼)
export const isCodeLot = p => !!p && p.mode !== 'hand' && (codeLane(p.via) || (typeof p.via === 'string' && p.via.startsWith('tk:')));
// 코드 몫 주인 이름 (말에만): 🎯 유진 (데스크·기술 길·🗜) · 🔥 하준 · 그 밖 코드
export const lotWho = p => (p?.via === 'hunt' ? '하준' : p?.via === 'desk' || p?.via === 'sqzh' || String(p?.via || '').startsWith('tk:') ? '유진' : '코드');
export const TEAM_KO = Object.freeze({ meeting: '회의 몫', yujin: '유진 몫', hajun: '하준 몫', code: '코드 몫' });
export const lotLabel = p => TEAM_KO[teamOf(p)]; // 🤝 v228.225 3갈래 이름
const sleep = ms => new Promise(r => setTimeout(r, ms));
const won = n => Math.round(+n || 0).toLocaleString();

export const methods = {
  // 같은 코인·같은 모드(직접 주문 아님) 보유 몫들
  lotsOf(m, mode = this.cfg.mode) { return (this.st.positions || []).filter(p => p.market === m && p.mode === mode && p.mode !== 'hand'); },
  //  🤝 v228.225 lotTop: 회의가 제 몫을 더 사는 동안(🚩 선발대 채우기·➕)은 다른 갈래 몫을 '코드 몫'으로 안 봄 → 다른 갈래 때문에 회의 매수가 안 막힘 (합친 한도는 lotbal.js 가 주문 직전에)
  codeLotOf(m) { if (m && this.lotTop === m) return null; return this.lotsOf(m).find(isCodeLot) || null; },
  meetLotOf(m) { return this.lotsOf(m).find(p => !isCodeLot(p)) || null; },
  // block(skipPos): 같은 코인 다른 몫 (그 몫이 제 계획대로 더 살 때 '이미 보유'로 안 막히게 · 동시 보유는 코인 수라 그대로)
  lotSib(p, s) { return !!p && !!s && p !== s && p.market === s.market && p.mode === s.mode && p.mode !== 'hand' && !p.intent; },
  // 한 코인 한도 (sizePlan byCap · ➕ 더 사기 room 과 같은 셈)
  lotCap() { return Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100); },
  // 코드 몫이 쓰는 돈: 산 금액 + ✂ 아직 안 산 나머지 반 (살 수 있는 상태일 때)
  //  🤝 v228.225 🪜 나머지 반 · ✂ 10분 뒤 나머지 · 🐘 남은 2·3차도 미리 뺌 (나중에 사도 셋이 합쳐 한 코인 한도 안)
  lotUsed(lot) {
    const s = lot?.ssp, l = lot?.lad, d = lot?.dca, c = +lot?.cost || 0;
    return c + (s?.live && ['wait', 'buy', 'unk'].includes(s.st) ? +s.rest || 0 : 0) + (['wait', 'buy'].includes(l?.st) ? +l.rest || 0 : 0) + (+lot?.split?.rest || 0) + (d && !d.stop ? Math.max(0, (+d.S || 0) - c) : 0);
  },
  // 🤝 v228.126 같은 코인 코드 몫이 둘 이상이어도 다 뺌 (예전엔 하나만 빼 한 코인 한도를 넘길 수 있었음)
  lotRoom(lot) {
    const cs = lot?.market ? (this.st?.positions || []).filter(p => p?.market === lot.market && p.mode === lot.mode && p.mode !== 'hand') : []; // 🤝 v228.225 회의 몫도 (셋을 합쳐 한 코인 한도)
    if (lot && !cs.includes(lot)) cs.push(lot);
    return Math.floor(this.lotCap() - cs.reduce((a, p) => a + this.lotUsed(p), 0));
  },
  // 🤝 v228.126 이 코인을 코드 몫만 들고 있나 (회의 몫·직접 주문·다른 모드 보유 없음) → 그 코드 몫 · 아니면 null
  //  회의 쪽 매수 길(⏳ 대기 작전·👔 조건 주문·⏳ 승우 조건·🔍 구조 매수)이 '이미 보유'로 막지 않고 따로 회의 몫으로 (engine.propose 가 크기·한도)
  lotCodeOnly(m) {
    if (!m || !this.cfg || this.cfg.mode === 'hand') return null;
    const ps = (this.st?.positions || []).filter(p => p?.market === m);
    if (!ps.length || !ps.every(p => p.mode === this.cfg.mode && isCodeLot(p))) return null;
    return ps[0];
  },
  lotSepSay(lot, name) { try { this.ui?.say?.('GUARD', `🤝 ${name || lot?.name || lot?.market}: ${lotWho(lot)} 몫은 따로 · 회의 몫으로 삽니다`); } catch { /* 말만 */ } },
  lotFullSay(lot, name) {
    const cap = this.lotCap(), room = Math.max(0, this.lotRoom(lot));
    this.ui.say('GUARD', `🤝 ${name}: 코드 몫 ${won(this.lotUsed(lot))}원이 이미 있어 한 코인 한도 ${won(cap)}원까지 남은 게 ${won(room)}원 (혼자 팔 수 있는 6,000원 아래 · 빗썸 최소 5,000원 + 여유) → 회의 몫은 안 삽니다 (오늘 매수 횟수 안 셈).`);
    this.log?.(`🤝 ${name} 회의 몫 안 삼: 한 코인 한도 ${won(cap)}원 − 코드 몫 ${won(this.lotUsed(lot))}원 = ${won(room)}원 < ${won(LOT.minBuy)}원`, 'GUARD');
  },
  // propose: 회의 몫 크기를 한도 안으로 (안 되면 'block')
  lotCapSz(sz, lot, name, quiet = false) {
    const room = this.lotRoom(lot);
    if (room < LOT.minBuy) { if (!quiet) this.lotFullSay(lot, name); return 'block'; }
    if (sz.krw > room) {
      if (!quiet) this.ui.say('GUARD', `🤝 ${name}: 코드 몫 ${won(this.lotUsed(lot))}원이 있어 회의 몫은 ${won(room)}원만 (합쳐 한 코인 한도 ${won(this.lotCap())}원 안).`);
      sz.krw = room; sz.maxLossKRW = Math.round(room * (sz.stopPct + roundTripPct(this.cfg)) / 100);
    }
    return '';
  },
  // approveNow: 승인 때 다시 (기다리는 사이 코드 몫이 생겼거나 커졌을 수 있음) · false = 안 삼
  lotGate(p, lot) {
    const room = this.lotRoom(lot);
    if (room < LOT.minBuy) { this.lotFullSay(lot, p.name); return false; }
    const tot = p.dca ? +p.dca.S || p.krw : p.krw + (+p.split?.rest || 0);
    if (tot > room) {
      if (p.dca) delete p.dca; // 🐘 나눠 사기 대신 한 번에 (합계 ≤ 남은 자리)
      if (p.split) delete p.split; // ✂ 70·30 나눠 사기 대신 한 번에
      p.krw = Math.min(tot, room); p.maxLossKRW = Math.round(p.krw * ((+p.stopPct || 0) + roundTripPct(this.cfg)) / 100);
      this.ui.say('GUARD', `🤝 ${p.name}: 코드 몫 ${won(this.lotUsed(lot))}원이 있어 회의 몫은 ${won(p.krw)}원만 삽니다 (합쳐 한 코인 한도 ${won(this.lotCap())}원 안 · 몫마다 매도 규칙 따로).`);
    } else this.ui.say('GUARD', `🤝 ${p.name}: 코드 몫과 따로 회의 몫 ${won(tot)}원을 삽니다 (합쳐 한 코인 한도 ${won(this.lotCap())}원 안 · 몫마다 매도 규칙 따로).`);
    return true;
  },
  // 다른 몫이 지금 사거나 파는 중인가 (같이 팔면 안 됨)
  lotBusy(p, skip = null) {
    if (!p) return '';
    if (this.closing?.has(p.id)) return 'closing';
    if (p.adding || this.dcaBusy?.has?.(p.id) || this.sspBusy?.has?.(p.id)) return 'buying';
    if (this.sellBusy?.has?.(p.id)) return 'meeting';
    try { if ((this.broker?.leftover?.(this.st) || []).some(x => x !== skip && x?.side === 'ask' && (x.posId === p.id || (isComb(x) && x.lots.some(i => String(i) === String(p.id)))))) return 'ask'; } catch { /* 모르면 안 섞음 */ return 'ask'; }
    return '';
  },
  // 결과를 모르는 '두 몫 같이' 매도 기록 (lots = 그 몫들 id) 중 이 몫들이 걸린 것 · 맨 앞 몫(posId)이 장부에 없으면 남은 몫으로 옮김
  lotComb(ps) {
    let xs; try { xs = this.broker?.leftover?.(this.st) || []; } catch { return null; }
    const ids = new Set(ps.map(p => String(p.id)));
    const r = xs.find(x => isComb(x) && (ids.has(String(x.posId)) || x.lots.some(i => ids.has(String(i))))) || null;
    if (r) lotHead(this, r);
    return r;
  },
};

const isComb = x => x?.side === 'ask' && Array.isArray(x.lots) && x.lots.length > 1;
// 두 몫 같이 매도 기록의 맨 앞 몫(posId)이 장부에 없으면 남은 몫으로 옮김 (broker.sell 은 posId 로 기록을 찾음 · 💾 settleIntents 는 posId 가 없으면 기록을 지움)
function lotHead(eng, r) {
  const ps = eng.st.positions || [];
  if (ps.some(p => String(p.id) === String(r.posId))) return;
  const h = ps.find(p => p.market === r.market && r.lots.some(i => String(i) === String(p.id)));
  if (h) { r.posId = h.id; eng.save?.(); }
}
// 두 몫을 한 주문으로: 주문 1번 → 양 비율로 나눠 몫마다 close (일지·말·성적은 몫마다 · 돈은 한 번)
//  매도 기록에 두 몫 id(lots)를 남김 → 결과를 모르면 다시 볼 때도 sellBoth 로 (그 결과를 한 몫에만 적지 않게)
const sibWhy = why => (LOT_ALL.has(why) ? why : 'lotmerge');
async function sellBoth(eng, c0, pos, sibs, why, px, fraction) {
  const all = [pos, ...sibs], tot = all.reduce((a, p) => a + (+p.qty || 0), 0);
  eng.closing ||= new Set();
  for (const p of all) eng.closing.add(p.id);
  let f;
  try {
    eng.exitTrack?.(pos, why);
    f = await eng.broker.sell(eng.st, { ...pos, qty: tot, lots: all.map(p => p.id) }, px, why, { whole: true, pxNow: m => eng.pxFresh(m) });
  } catch (e) {
    for (const p of all) eng.closing.delete(p.id);
    const t = Date.now(), fa = (eng.sellFailAt ||= {});
    for (const p of all) { p.sellAgain = { why: p === pos ? why : sibWhy(why), at: t }; fa[p.id] = t; } // 두 몫 다 다시 (결과 모르는 기록은 두 몫 것)
    eng.save?.();
    eng.ui.say('WATCH', `${pos.name} 매도 실패 (🤝 ${all.map(lotLabel).join('·')} 같이): ${eng.fail ? eng.fail(e).message : e?.message || e}. 다시 시도합니다.`);
    eng.exitFailed?.(pos, e);
    return;
  }
  for (const p of all) eng.closing.delete(p.id);
  eng.ui.say('WATCH', `🤝 ${pos.name}: 남는 몫이 5,000원 아래라 팔 수 없거나(찌꺼기) 다 파는 이유라 ${all.map(lotLabel).join('·')}을 한 주문으로 같이 팔았어요 (일지는 몫마다 따로).`);
  const b = eng.broker, own = Object.prototype.hasOwnProperty.call(b, 'sell'), s0 = b.sell, jobs = [];
  const k = tot > 0 && f?.qty > 0 ? f.qty / tot : 0;
  for (const p of all) {
    const r = tot > 0 ? (+p.qty || 0) / tot : 0;
    const share = f.gone ? { ...f } : { ...f, qty: (+p.qty || 0) * k, proceeds: (+f.proceeds || 0) * r, fee: (+f.fee || 0) * r, ...(f.dustQty ? { dustQty: f.dustQty * r } : {}) };
    if (p !== pos) { delete p.sellAgain; delete share.why; } // 같이 팔았으니 그 몫의 다시 팔기는 끝 · 💾 맞춘 매도의 원래 이유는 맨 앞 몫 것 (다른 몫은 lotmerge)
    const w = p === pos ? why : sibWhy(why);
    b.sell = async () => share; // close 는 broker.sell 까지 기다리는 곳이 없음 (srvhost extsellBook 과 같은 방법)
    try { jobs.push(c0.call(eng, p, w, px, p === pos ? fraction : 1)); } finally { if (own) b.sell = s0; else delete b.sell; }
  }
  await Promise.all(jobs.map(j => Promise.resolve(j).catch(e => eng.log?.(`🤝 몫 기록 오류: ${e?.message || e}`))));
}

// 🤝 v228.225 찌꺼기 옮기기: 혼자 못 파는 몫(5,000원 아래)을 같은 코인의 더 큰 몫에 합침 (주문 없음 · 빗썸 잔고 그대로)
//  이 몫 일지는 지금 값으로 닫고(수수료 0 · 실제로 안 팔았으므로) 큰 몫의 양·산 돈에 같은 금액을 더함 → 합친 손익은 그대로 · 큰 몫의 손절선·목표는 안 바꿈
async function dustInto(eng, c0, pos, big, why, px) {
  const q = +pos.qty, krw = q * px, b = eng.broker, own = Object.prototype.hasOwnProperty.call(b, 'sell'), s0 = b.sell;
  eng.ui.say('WATCH', `🤝 ${pos.name}: ${lotLabel(pos)}이 ${won(krw)}원뿐이라 혼자 못 팔아요 (빗썸 최소 5,000원) → ${lotLabel(big)}에 합쳐 같이 관리합니다.`);
  (eng.closing ||= new Set()).add(big.id);
  try {
    let job; b.sell = async () => ({ qty: q, avg: px, fee: 0, proceeds: krw, moved: 1 });
    try { job = c0.call(eng, pos, why, px, 1); } finally { if (own) b.sell = s0; else delete b.sell; }
    await job;
    const cur = eng.st.positions.find(p => p.id === big.id);
    if (!cur || eng.st.positions.some(p => p.id === pos.id)) return;
    const qty = +cur.qty + q;
    Object.assign(cur, { entry: (+cur.entry * +cur.qty + krw) / qty, qty, cost: +cur.cost + krw, origCost: (+cur.origCost || +cur.cost) + krw, origQty: (+cur.origQty || +cur.qty) + q });
    eng.save?.();
  } finally { eng.closing.delete(big.id); }
}

export function installLots(P) {
  if (P.__lots) return;
  P.__lots = true;
  installLotWait(P);
  const c0 = jhHalf(P.close), si0 = P.settleIntents; // ✂ v228.239 지훈 50% 분할 익절이면 이 몫의 반만
  try { Object.defineProperty(P, '__close0', { value: c0, configurable: true }); } catch { /* 🎯 v228.69 목표가 지정가 체결 기록용 (몫 나누기 없이 이 몫만) */ }
  // 💾 앱이 다시 켜졌을 때: 두 몫 같이 매도 기록은 맨 앞 몫에 '다시 팔기' → 그 close 가 ② 로 두 몫 같이 맞춤
  if (typeof si0 === 'function') P.settleIntents = async function (...a) {
    try { for (const it of this.broker?.leftover?.(this.st) || []) if (isComb(it)) lotHead(this, it); } catch { /* 원래 맞추기는 그대로 */ }
    return si0.apply(this, a);
  };
  // 🤝 v228.225 결과를 모르는 매수: 다른 갈래가 그 코인을 가졌어도 셈 (예전엔 누가 가졌으면 안 보였음)
  if (typeof P.pendBids === 'function') P.pendBids = function () {
    try {
      const ps = this.st.positions || [];
      return (this.broker?.leftover?.(this.st) || []).filter(x => x?.side === 'bid' && x.market && !ps.some(p => p.id === x.posId || (p.market === x.market && (p.mode === 'hand' || teamOf(p) === laneTeam(x.via)))))
        .map(x => ({ id: `it:${x.id}`, market: x.market, via: x.via || 'recon', ...(x.x?.dk ? { dk: x.x.dk } : {}), intent: 1, mode: this.cfg.mode }));
    } catch { return []; }
  };
  // 🤝 v228.225 회의가 제 몫을 더 살 때 (🚩·➕): 다른 갈래 몫이 있어도 합친 한도에 6,000원 넘게 남았으면 막지 않음
  const top = (eng, m) => { try { const h = m && eng.heldOf?.(m); return h && !eng.lotTop && eng.codeLotOf(m) && eng.lotRoom(h) + eng.lotUsed(h) - (+h.cost || 0) >= LOT.minBuy; } catch { return false; } };
  const pp0 = P.propose, an0 = P.approveNow;
  if (typeof pp0 === 'function') P.propose = Object.assign(async function (res, ...a) { if (!top(this, res?.market)) return pp0.call(this, res, ...a); this.lotTop = res.market; try { return await pp0.call(this, res, ...a); } finally { this.lotTop = null; } }, pp0);
  if (typeof an0 === 'function') P.approveNow = async function (...a) { const p = this.st.pending, m = p?.topUp ? p.market : null; if (!top(this, m)) return an0.apply(this, a); this.lotTop = m; try { return await an0.apply(this, a); } finally { this.lotTop = null; } };
  P.close = async function (pos, why, px, fraction = 1) {
    if (!pos || pos.mode === 'hand' || why === 'sos' || S.roWatch() || this.roOn || !(px > 0)) return c0.call(this, pos, why, px, fraction);
    if (!(this.st.positions || []).includes(pos) || this.closing?.has(pos.id) || pos.adding) return c0.call(this, pos, why, px, fraction);
    const sibs = (this.lotsOf?.(pos.market, pos.mode) || []).filter(p => p !== pos && p.id !== pos.id);
    if (!sibs.length) return c0.call(this, pos, why, px, fraction);
    // ① 다른 몫이 파는 중이면 (어느 이유든) 끝나길 기다림 → 같은 코인 매도 주문을 한꺼번에 두 개 안 냄
    //  🤝 v228.225 급한 손절은 다른 몫의 '걸어 둔 지정가 매도'를 안 기다림 (묶인 코인은 따로라 이 몫 양만 바로 팖)
    const wait = sibs.filter(s => this.closing?.has(s.id));
    if (wait.length && fraction >= 1 && STOP_EXITS.has(why) && pos.qty * px >= LOT.alone && this.lotBusy(pos) === '' && wait.every(s => (this.st.orderIntents || []).some(x => x?.side === 'ask' && x.ls && x.posId === s.id))) return c0.call(this, pos, why, px, fraction);
    if (wait.length) {
      this.lotWait ||= new Set();
      if (this.lotWait.has(pos.id)) return;
      this.lotWait.add(pos.id);
      this.exitTrack?.(pos, why); // 🚨 손절류: 기다리는 시간도 매도 시작부터 셈
      try { for (const t0 = Date.now(); sibs.some(s => this.closing?.has(s.id)) && Date.now() - t0 < LOT.waitMs;) await sleep(100); } finally { this.lotWait.delete(pos.id); }
      if (sibs.some(s => this.closing?.has(s.id))) { pos.sellAgain = { why, at: Date.now(), ...(fraction < 1 ? { frac: fraction } : {}) }; this.save?.(); this.log?.(`🤝 ${pos.name}: 같은 코인 다른 몫을 파는 중이라 10초 뒤 다시`, 'WATCH'); return; }
      return P.close.call(this, pos, why, this.pxFresh?.(pos.market) || px, fraction); // 다시 봄 (다른 몫이 팔렸으면 이 몫만)
    }
    // ② 결과를 모르는 '두 몫 같이' 매도가 남았으면: 그 기록을 두 몫 같이 맞춤 (한 몫만 맞추면 다른 몫이 유령으로 남음)
    //  🤝 v228.225 이 몫이 든 기록일 때만 (다른 두 몫의 기록 때문에 이 몫 손절이 밀리지 않게 · 이 몫 양만 팔고 그 기록 기준은 broker._shift 가 옮김)
    const cr = this.lotComb?.([pos]);
    if (cr) {
      const all = [pos, ...sibs], ids = cr.lots.map(String), inv = all.filter(p => ids.includes(String(p.id))), head = inv.find(p => String(p.id) === String(cr.posId));
      const busy = inv.filter(p => p !== pos).map(p => { return this.lotBusy(p, cr); }).find(Boolean); // 맨 앞 몫의 'ask' 는 이 기록 자체
      if (head && inv.includes(pos) && !busy) {
        this.log?.(`🤝 ${pos.name}: 결과를 모르던 두 몫 같이 매도부터 두 몫 같이 맞춥니다`, 'WATCH');
        return sellBoth(this, c0, head, inv.filter(p => p !== head), head === pos ? why : cr.reason || why, px, 1);
      }
      if (!pos.sellAgain) this.ui.say('WATCH', `🤝 ${pos.name}: 두 몫을 같이 판 지난 매도의 결과를 확인하는 중이라 이 몫만 따로 팔지 않아요 (곧 다시).`);
      pos.sellAgain = { why, at: Date.now() }; this.save?.();
      return;
    }
    const js = why === 'partial' && !!pos.jhs?.on && !pos.jhs.done; // ✂ v228.239 이 몫 안에서만 반 (다른 몫과 안 섞음)
    const full = !js && (fraction >= 1 || pos.qty * (1 - fraction) * px < LOT.minSell || pos.qty * fraction * px < LOT.minSell); // close 의 6,000원 규칙과 같음
    // 🤝 v228.225 3갈래: 이 몫 양만 팖 · 6,000원 아래로 남는 몫만 같이 · 이 몫이 작다고 큰 몫까지 팔지 않음 (예전엔 다 같이 팔았음)
    const all = LOT_ALL.has(why), grp = all ? sibs : sibs.filter(s => s.qty * px < (s.jhs?.done ? LOT.alone : LOT.minSell)); // ✂ 반 판 뒤 남은 몫은 혼자 팔 수 있으면 따로
    if (!all && !full) return c0.call(this, pos, why, px, fraction);
    if (this.lotBusy(pos) === 'ask') return c0.call(this, pos, why, px, fraction); // 이 몫의 결과 모르는 매도를 먼저 맞춤 (그 결과를 다른 몫에 나눠 적지 않게)
    const big = !all && [pos, ...grp].reduce((a, p) => a + p.qty * px, 0) < LOT.alone ? sibs.filter(s => !grp.includes(s)).sort((a, b) => b.qty - a.qty)[0] : null; // 합쳐도 못 파는 찌꺼기 → 큰 몫에
    if (!big && !grp.length) return c0.call(this, pos, why, px, fraction); // 몫마다 따로 (이 몫 양만)
    const busy = (big ? [big] : grp).map(s => this.lotBusy(s)).find(Boolean);
    if (busy) {
      if (!big && (all || pos.qty * px >= LOT.alone)) { this.log?.(`🤝 ${pos.name}: 다른 몫이 ${busy === 'ask' ? '결과 모르는 매도를 확인하는 중' : busy === 'meeting' ? '매도 회의 중' : '더 사는 중'}이라 이 몫만 팝니다`, 'WATCH'); return c0.call(this, pos, why, px, fraction); }
      if (!pos.sellAgain) this.ui.say('WATCH', `🤝 ${pos.name}: 이 몫은 5,000원 근처라 혼자 못 팔아요 · 다른 몫이 ${busy === 'buying' ? '더 사는 중' : busy === 'meeting' ? '매도 회의 중' : '매도를 확인하는 중'}이라 끝나면 같이 팝니다.`);
      pos.sellAgain = { why, at: Date.now() }; this.save?.();
      return;
    }
    if (big) return dustInto(this, c0, pos, big, why, px);
    return sellBoth(this, c0, pos, grp, why, px, full ? fraction : 1); // 전부 파는 이유면 이 몫도 전부
  };
}

// 🤝 v228.126 대표님 '유진이 산 거 때문에 회의팀 매수를 막지 마': ⏳ 대기 작전(waitPre·recheck)의 막힘 확인에 코드 몫을 뺌 (engine.propose 와 같게)
//  engine.js 는 그대로 · waitPre/recheck 의 첫 await 전 (동기 부분) 동안만 이 작전 코인 표시 → 그 안의 blockOrd(ph, 코인) 만 코드 몫을 skipPos 로
//  회의 몫이 이미 있으면(더 사기) · 직접 주문·다른 모드 보유가 섞였으면 예전 그대로 · 다른 막힘(손실·브레이커·멈춤·공지·횟수·자리)은 그대로
//  오늘 매수 횟수는 +1 (sameTrade false) · 크기·한 코인 한도는 propose(lotCapSz)·approveNow(lotGate) 가 그대로
export function installLotWait(P) {
  if (P.__lotWait) return;
  P.__lotWait = true;
  const b0 = P.blockOrd, wp0 = P.waitPre, rc0 = P.recheck;
  if (typeof b0 === 'function') P.blockOrd = function (...a) {
    const w = this.lotWW;
    if (w && a.length === 2 && a[1] === w.market) {
      let lot = null; try { lot = this.lotCodeOnly?.(w.market) || null; } catch { lot = null; }
      if (lot) {
        let room = 0; try { room = this.lotRoom(lot); } catch { room = 0; }
        if (!(room >= LOT.minBuy)) return `🤝 ${lotWho(lot)} 몫이 한 코인 한도를 거의 다 써 회의 몫 자리가 없음 (${won(Math.max(0, room))}원 < ${won(LOT.minBuy)}원)`; // AI 재확인 전에 (어차피 propose 가 안 삼)
        const r = b0.call(this, a[0], a[1], lot, false);
        if (!r) { const s = (this.lotSaid ||= new WeakSet()); if (!s.has(w)) { s.add(w); this.lotSepSay(lot, w.name); } }
        return r;
      }
    }
    return b0.apply(this, a);
  };
  const mark = f => function (w, ...a) {
    const o = this.lotWW; this.lotWW = w && typeof w.market === 'string' ? w : null;
    try { return f.call(this, w, ...a); } finally { this.lotWW = o; } // async 면 첫 await 전까지만 (그 뒤 다른 길의 blockOrd 는 예전 그대로)
  };
  if (typeof wp0 === 'function') P.waitPre = mark(wp0);
  if (typeof rc0 === 'function') P.recheck = Object.assign(mark(rc0), rc0);
}
