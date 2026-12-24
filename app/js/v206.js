// 🎯⏳🔍 v206 묶음: 🎯 확신도 눈금 (confcal.js) · ⏳ 아깝게 떨어진 코인 한 봉 더 보기 (nearmiss.js) · 🔍 확신도가 깎인 이유 (confwhy.js)
//  엔진에는 메서드만 붙임 · tick 한 줄(v206Tick · 기다리지 않음) · 📋 현황판 줄(v206Lines) · 어떤 오류도 매매로 안 던짐
import { normCandles, bookImbalance } from './ta.js';
import { roundTripPct } from './risk.js';
import { isScalp } from './sim.js';
import * as J from './journal.js';
import * as S from './store.js';
import { addGhost, autCheck } from './autopsy.js';
import { rdBlocked, rdNow, suOn, capOf, suCapOf } from './setups.js';
import { costOf } from './slippage.js';
import { scalpMult, SCORE_SIZE, DANGER } from './engine-rules.js';
import { spreadMaxOf } from './upgate.js';
import { sprGate, SPR } from './entry.js';
import { depthOf } from './thincoin.js';
import { clBad } from './codelane.js';
import { NM, nmNear, nmArm, nmBar, nmCheck, nmOn, nmAll, nmSizeK, nmNote, nmLine, nmDue } from './nearmiss.js';
import { calLine } from './confcal.js';
import { whyBoard } from './confwhy.js';
import { ngBoard } from './numground.js'; // 📏 수치 근거 비율
import { nameOf } from './names.js';

const fin = Number.isFinite;
try { Object.assign(J.ENTRY_LABEL, { [NM.via]: '⏳ 아깝게 떨어진 코인' }); } catch { /* 이름표 */ }
const nmUse = cfg => !!cfg && cfg.nearMiss !== 'off' && cfg.mode !== 'hand' && isScalp(cfg);
const FEE_MIN = 0.1; // 💸 engine.js FEE_GATE.minNet 과 같음 (목표 − 왕복 비용 최소)

export const methods = {
  // 🎚 관문에 막힌 회의 매수 (v196Pre 에서 · 문턱 5점 안) → 지켜보기 목록 (메모리만 · 15분)
  nmArmFrom(res, price, gv, thr, g, xo = null, scoutPos = null, now = Date.now()) {
    try {
      if (!nmUse(this.cfg) || !g || scoutPos || res?.extra || res?.via === 'rescue' || res?.via === NM.via || !(price > 0) || !nmNear(gv, thr)) return false;
      if (res.forceProbe || (fin(res.ace?.confidence) && res.ace.confidence < (this.needConf?.() ?? 0))) return false; // 🧪 맛보기 크기였던 것은 안 봄
      if (this.cfg.autopsy !== false) { const ac = autCheck({ ent: this.entOf?.(res.pick), sit: J.sitTags(res.pick) }); if (ac?.block) return false; } // 🔬 뒤에서 막혔을 것
      // 🔧 v206 검토: 관문 뒤쪽 회의 점검 (propose 순서대로) → 그 점검에 막혔을 후보는 '관문에만 막힌' 게 아님
      let why = this.nmPostWhy(res, g);
      if (why) { this.log?.(`⏳ ${res.name}: 한 봉 더 보기 안 함 (${why})`); return false; }
      const sp = +res.plan?.stop_price, sup = sp > 0 && sp < price ? sp : price * (1 - g.stopPct / 100);
      const md = this.cfg.mode || 'dry', k = this.nmCapOf(res);
      const w = { m: res.market, name: res.name, at: now, px: price, sup, v: gv, thr, stopPct: g.stopPct, targetPct: g.targetPct, k, ...(res.plan?.su ? { su: res.plan.su } : {}), ...(xo ? { xo } : {}), md };
      this.nmW = nmArm(this.nmW, w, now);
      nmNote({ at: now, k: 'arm', m: w.m, md, v: gv, thr });
      try { this.fnLaneHit?.('near', 'sig'); } catch { /* 기록만 */ }
      this.log?.(`⏳ ${res.name}: 확신도 ${gv} (문턱 ${thr} · ${thr - gv}점 모자람) → 회의 뒤 새 5분봉이 닫히면 코드로 한 번 더 봅니다 (크기 상한 ×${k}).`);
      return true;
    } catch { return false; }
  },
  // 관문 뒤쪽 회의 점검: 🔍 다인 실전 거부권 · 💸 수수료 관문 → 막힌 이유 ('' 이면 통과)
  nmPostWhy(res, g) {
    try { const iv = this.inspVeto?.(res, false); if (iv) return '🔍 다인 실전 거부권'; } catch { return '🔍 다인 확인 실패'; }
    if (this.cfg.feeGate !== false) {
      const rt = costOf(res.market, this.cfg, { spreadPct: res.pick?.book?.spreadPct }), mn = Math.max(FEE_MIN, +(this.feeMinFor?.(res.pick)) || 0);
      if (!fin(rt) || !(g.targetPct - rt >= mn)) return `💸 목표 +${g.targetPct}% − 왕복 비용 ${fin(rt) ? rt : '?'}% < ${mn}%`;
    }
    return '';
  },
  // 크기 상한: 회의 매수가 받았을 줄이기 (1을 안 넘음 · 모르면 ×0.5)
  nmCapOf(res) {
    try {
      let k = Math.min(1, fin(+res.guard?.size_multiplier) && res.guard.size_multiplier > 0 ? +res.guard.size_multiplier : 1);
      k *= scalpMult(res.pick).mult;
      const x = this.v203Mult?.(res.pick); if (x?.m > 0) k *= x.m;
      k *= SCORE_SIZE.below; // 확신도 관문 아래 후보 = ⭐ 크기 아님
      if (res.gray) k *= 0.5;
      if (this.cfg.dangerSize !== false) { const qs = J.quickStops(this.cfg.mode, DANGER); if (J.sitTags(res.pick).some(t => qs.danger.includes(t))) k *= DANGER.mult; }
      return Math.max(0, Math.min(1, +k.toFixed(3)));
    } catch { return SCORE_SIZE.below; }
  },
  // tick 에서 (⚡ 스캘핑 · 기다리지 않음): 지켜보는 코인 하나씩 (15초마다)
  async nmTick(now = Date.now()) {
    if (this.nmRun || !this.nmW?.length || now - (this.nmAt || 0) < 15e3) return null;
    this.nmAt = now;
    const L = this.nmW.filter(w => now - w.at < NM.ttlMs && (w.md || 'dry') === (this.cfg.mode || 'dry'));
    this.nmW = L;
    const w = L.find(x => now >= nmDue(x.at) + 5e3);
    if (!w || !nmUse(this.cfg)) return null;
    this.nmRun = true;
    const drop = () => { this.nmW = (this.nmW || []).filter(x => x !== w); };
    const miss = why => { drop(); nmNote({ at: now, k: 'no', m: w.m, md: w.md, why }); try { this.fnLaneHit?.('near', null, why); } catch { /* 기록만 */ } return null; };
    try {
      const bars = normCandles(await this.api.candles(w.m, 5, 200));
      const bar = nmBar(bars, w.at, now);
      if (!bar) { if (now - nmDue(w.at) > NM.waitMs) return miss('닫힌 5분봉 못 받음'); return null; }
      const rd = (this.cfg.chartScalp !== 'off' && rdBlocked(w.m, now) > now) || (suOn(this.cfg) && rdNow(bars, w.m, now) > now);
      let bad = clBad(w.m, w.name, S.load('newsCache', null), S.load('newsLog', null) || [], now);
      if (!bad && this.api?.warnings) { let ws = null; try { ws = await this.api.warnings(); } catch { ws = null; } if (!Array.isArray(ws)) bad = '빗썸 유의 목록을 못 읽음'; else if (ws.some(x => x?.market === w.m)) bad = '빗썸 유의 종목'; } // 🔧 v222 못 읽으면 안 삼
      const ob = await this.api.orderbook([w.m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0];
      const sp = bookImbalance(ob?.[0])?.spreadPct, ask = +u?.ask_price, rt = roundTripPct(this.cfg);
      let spr = false; try { const gt = sprGate(this.cfg, now), rr = sp / w.stopPct; spr = !!(gt.on && rr > SPR.min && rr > gt.cut); } catch { spr = false; }
      let blockWhy = ''; try { blockWhy = this.st.positions.some(p => p.market === w.m) ? '이미 보유' : this.block(this.ph(), w.m) || ''; } catch (e) { blockWhy = `확인 실패: ${e.message}`; }
      const c = nmCheck(w, bar, { ask, sp, spMax: spreadMaxOf(undefined, rt, 'breakout').max, bad, rd, blockWhy, spr });
      if (!c.ok) return miss(c.why);
      try { this.fnLaneHit?.('near', 'pass'); } catch { /* 기록만 */ }
      const md = this.cfg.mode || 'dry', auto = (this.autoOn || this.scalpAuto) && md !== 'hand', late = now - nmDue(w.at) > NM.waitMs;
      if (!nmOn(md) || !auto) { // 그림자: '샀다면'만 (실제 계획 손절·목표 · 📐 자리 매도 규칙)
        // 🔧 v206 검토: 실제 매수(codeBuy)가 거절했을 후보는 그림자 줄에도 안 적음 (증명이 실제와 같은 무리로 쌓이게)
        const cap = Math.min(capOf(this.cfg), suCapOf(this.cfg));
        if (w.stopPct > cap + 1e-9) return miss(`🛑 손절 −${w.stopPct}% > 한도 ${cap}%`);
        const no = this.codeNo?.(w.m, now, NM.via, { anyAuto: true }) || '';
        if (no) return late ? miss(no) : null; // 잠깐 막힌 것(회의 중 등)은 봉이 닫힌 뒤 2분까지 다시 봄
        const off = J.entryOff(this.cfg, NM.via, now, null);
        if (off) return miss(`🧭 성적 쉼 (${off.why})`);
        drop();
        addGhost({ market: w.m, price: ask, stopPct: w.stopPct, targetPct: w.targetPct, mode: md, kind: 'skip', type: 'nearmiss', md, ...(w.xo ? { xo: w.xo } : {}), pg: 1, nm: [w.v, c.bonus, w.thr], sp: +sp.toFixed(3) }, now, NM.ghost);
        nmNote({ at: now, k: 'ok', m: w.m, md, v: w.v, b: c.bonus, thr: w.thr });
        this.ui?.say?.('SIM', `⏳ ${w.name}: 한 봉 버팀 (확신도 ${w.v} + 가점 ${c.bonus} ≥ ${w.thr}) → 그림자로 '샀다면'만 적어요${nmOn(md) ? ' (자동 매수 아님)' : ' (증명 전)'}.`);
        return null;
      }
      if ((this.openAll?.() || this.st.positions || []).filter(p => p.via === NM.via).length >= NM.maxOpen) return miss(`이 길 보유 ${NM.maxOpen}개까지`);
      const sk = Math.min(nmSizeK(J.trades(), md, nmAll()[md]?.at || 0), fin(w.k) ? w.k : SCORE_SIZE.below); // 🔧 v206 검토: 회의 때 정한 크기 상한 이하
      const r = await this.codeBuy({ m: w.m, name: w.name, px: ask, last: +bar.close, depth: depthOf(ob?.[0]), stopPct: w.stopPct, targetPct: w.targetPct, sizeK: sk, via: NM.via, tag: '⏳', spread: sp, ...(w.su ? { su: w.su } : {}), who: 'ACE',
        text: `⏳ ${w.name}: 확신도 ${w.v}로 문턱 ${w.thr}에 ${w.thr - w.v}점 모자랐지만 한 봉 버팀 (가점 +${c.bonus}) → AI 없이 코드로 작게 삽니다${sk < 1 ? ` (×${sk} · 이 길 첫 ${NM.warmN}건 ×0.5 · 회의 크기 상한 ×${fin(w.k) ? w.k : SCORE_SIZE.below} 중 작은 것)` : ''}`,
        thesis: `⏳ 아깝게 떨어진 코인: 확신도 ${w.v} (문턱 ${w.thr}) · 다음 5분봉 종가가 무효선·회의 가격 위 · 가점 +${c.bonus}`,
        extra: (f, stop) => ({ nmv: [w.v, c.bonus, w.thr], ...(w.su ? this.suExitFields?.({ scalp: true }, f.avg, stop) || {} : {}) }) }, now);
      if (r?.pos) { drop(); nmNote({ at: now, k: 'buy', m: w.m, md, v: w.v, b: c.bonus, thr: w.thr }); try { this.fnLaneHit?.('near', 'buy'); } catch { /* 기록만 */ } return r; }
      if (late) return miss(r?.no || '못 삼'); // 잠깐 막힌 것(회의 중 등)은 봉이 닫힌 뒤 2분까지 다시 봄
      return null;
    } catch (e) { this.log?.(`⏳ 한 봉 더 보기 확인 실패: ${e.message}`); return null; } finally { this.nmRun = false; }
  },
  v206Tick(now = Date.now()) {
    if (this.roOn) return null;
    try { return this.nmTick(now).catch(() => null); } catch { return null; }
  },
  // 📋 현황판 줄 (글)
  v206Lines(now = Date.now()) {
    const out = [], md = this.cfg?.mode || 'dry';
    const t = f => { try { const x = f(); if (x) out.push(x); } catch { /* 그 줄만 */ } };
    if (md === 'hand') { t(() => ngBoard(nameOf, now)); return out; }
    t(() => calLine(md));
    t(() => (nmUse(this.cfg) ? nmLine(md, now, undefined, this.nmW || []) : ''));
    t(() => whyBoard(now));
    t(() => ngBoard(nameOf, now));
    return out;
  },
};
