// 📦 v211 묶음 (매수 쪽): 🟢 매매법 17개 → 📐 코드 매수 길 · 🎓 고정 크기 길 졸업 · ⚡ 선행 신호 코드 길(그림자 먼저) · 📏 수치 규칙 깎기 증명
//  엔진에는 메서드만 붙임 (Object.assign) · tick 한 줄(v211Tick · v204Tick 이 부름) · 📋 현황판 줄(v211Lines · v204Lines 가 부름) · 어떤 오류도 매매로 안 던짐
import { methods as s2cM, s2cBoard } from './s2code.js';
import { methods as leadM, leadBoard } from './leadlane.js';
import { gradK, gradBoard } from './grad.js';
import { ngpLoad, ngpSave, ngpInit, ngLink, ngEval, ngProofLine, NGP } from './ngproof.js';
import { ngSetLive } from './numground.js';
import { scoreFast } from './fastlane.js';
import { roundTripPct } from './risk.js';
import { normCandles } from './ta.js';
import { kstTo } from './entry.js';
import * as J from './journal.js';

try { ngpInit(); } catch { /* 그림자 그대로 */ } // 📏 저장된 실전/그림자 상태 (앱을 다시 켜도 유지)

export const methods = {
  ...s2cM, ...leadM,
  // 🎓 고정 크기 길 크기 배수 (그 길 실제 거래로 졸업·되돌림 · 실패하면 예전 고정 크기)
  laneK(lane, base) {
    try { const k = gradK(lane, J.trades(), this.cfg?.mode, Date.now(), base); return Number.isFinite(k) && k > 0 ? k : base; } catch { return base; }
  },
  // 📏 증명 (5분마다): 그림자 줄 ↔ 실제 거래 · 실전 줄은 1분봉으로 다시 셈 · 켜기/끄기
  async ngProofTick(now = Date.now()) {
    const s = ngpLoad(), p0 = s.pend.length, key = e => `${e.at}|${e.m}|${e.k}`, seen = new Set(s.pend.map(key));
    let n = ngLink(s, J.trades(), now);
    const due = s.pend.filter(e => e.k === 'cut' && now - e.at >= NGP.scoreMin * 60e3).slice(0, NGP.perScore);
    for (const e of due) {
      let r = null;
      try { r = scoreFast(e, normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3)))), roundTripPct(this.cfg), (m, sp) => J.roundTrip(this.cfg, m, sp), 0); } catch { r = null; }
      s.pend = s.pend.filter(x => x !== e);
      if (r && Number.isFinite(r.net)) { s.rows.push({ at: e.at, m: e.m, net: r.net, src: 's' }); n++; }
    }
    { const cur = ngpLoad(), add = cur.pend.filter(e => !seen.has(key(e))); if (add.length) { s.pend.push(...add); n++; } } // 🔧 v211 검사: 1분봉을 받는 사이 회의가 적은 줄(ngFlipNote)을 덮지 않게 다시 읽어 합침
    const ch = ngEval(s, now);
    if (ch) { ngSetLive(s.live); try { this.ui?.say?.('SIM', ch === 'on' ? `📏 수치 규칙 깎기를 실전으로 켭니다: 깎았다면 HOLD 였을 회의에서 실제로 산 거래가 ${s.why} 로 확실히 나빴어요.` : `📏 수치 규칙 깎기를 다시 그림자로: ${s.why}.`); } catch { /* 말만 */ } }
    if (n || ch || s.pend.length !== p0) ngpSave(s);
    return ch || n;
  },
  // tick 에서 (기다리지 않음 · v204Tick 이 부름)
  v211Tick(now = Date.now()) {
    if (this.roOn) return; // 다른 탭이 매매 중이면 기록도 안 씀
    if (now - (this.ngpAt || 0) >= 5 * 60e3 && !this.ngpRun) { this.ngpAt = now; this.ngpRun = true; this.ngProofTick(now).catch(() => {}).finally(() => { this.ngpRun = false; }); }
    try { this.leadTick?.(now)?.catch?.(() => {}); } catch { /* 그림자만 */ }
  },
  // 📋 현황판 줄 (글)
  v211Lines(now = Date.now()) {
    const out = [], t = f => { try { const x = f(); if (x) out.push(x); } catch { /* 그 줄만 */ } };
    let ts = []; try { ts = J.trades(); } catch { ts = []; }
    t(() => s2cBoard(this.cfg, ts, now));
    t(() => gradBoard(ts, this.cfg?.mode, now));
    t(() => leadBoard(this.cfg, undefined, now));
    t(() => ngProofLine());
    return out;
  },
};
