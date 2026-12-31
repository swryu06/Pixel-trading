// 😴 v202 제자리 정리: 들고 있는 코인이 오래 안 움직이면 빨리 팔아 자리·현금을 비움 (코드 · AI 0원 · ⚙ staleExit)
//  조건: ⚡스캘핑 자동 매수 보유 · 가격이 기준가 ±폭(max(0.3%, 왕복 비용)) 안에 N분(기본 45 · ⚙ 30~60 · 자동이면 성적으로 맞춤)
//   · 목표가 근처(목표까지 70%↑ 감) 아님 · 추적 손절이 이익을 잠그는 중(손절선 ≥ 산 값 · 절반 익절 · 더 들고 가기) 아님
//   · 🐘 큰 코인 4시간·나눠 사기 · 직접 주문(hand) · 직접 결재(승인 버튼) 보유는 절대 안 함
//  팖: 시장가 (예전 매도 길 close 그대로 · 손절·손실 한도·악재 매도는 그대로 먼저)
//  채점: 판 뒤 30분 1분봉으로 '계속 들고 있었다면' (손절·목표·마지막 값 · 비용 뺌) − 실제 → 들고 있는 게 나았으면 +
//   자동 맞춤: 최근 20건 평균이 +0.05%p 넘으면 5분 늘림 (60까지) · −0.05%p 밑이면 5분 줄임 (30까지) · 20건 새로 쌓일 때마다
import * as S from './store.js';
import { roundTripPct, isDeskPos } from './risk.js';
import { normCandles } from './ta.js';
import { kstTo } from './entry.js';

export const STL = Object.freeze({ min0: 45, minLo: 30, minHi: 60, step: 5, band: 0.3, nearT: 0.7, look: 30, nTune: 20, tuneK: 0.05, keep: 200, scoreEveryMs: 5 * 60e3, perScore: 3, gapMs: 60e3, retryMs: 30e3, key: 'staleLog', tuneKey: 'staleTune' });
export const STALE_MODES = ['on', 'off'];
export const staleOn = cfg => !!cfg && cfg.staleExit !== 'off';
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
export const staleBand = cfg => { let rt = 0; try { rt = roundTripPct(cfg); } catch { rt = 0; } return r2(Math.max(STL.band, fin(rt) ? rt : 0)); };
export const tuneLoad = () => { try { const t = S.load(STL.tuneKey, null); return t && fin(t.min) ? t : { min: STL.min0, n: 0 }; } catch { return { min: STL.min0, n: 0 }; } };
// 지금 쓰는 분: ⚙ 숫자(30~60)면 그대로 · 'auto'(기본)면 맞춘 값
export function staleMinOf(cfg = {}, t = tuneLoad()) {
  const v = +cfg.staleMin;
  if (fin(v) && v > 0) return Math.max(STL.minLo, Math.min(STL.minHi, Math.round(v)));
  return Math.max(STL.minLo, Math.min(STL.minHi, fin(t?.min) ? t.min : STL.min0));
}
// 이 보유는 제자리 정리 대상이 아님 → 이유 ('' 이면 대상)
export function staleSkip(pos, px, cfg = {}) {
  if (!pos) return '없음';
  if (pos.mode === 'hand' || cfg.mode === 'hand') return '직접 주문';
  if (!pos.auto) return '직접 결재 보유';
  if (!pos.scalp) return '스캘핑 아님';
  if (isDeskPos(pos)) return '🎯 데스크 보유 (증명한 계획대로)'; // 🔧 v222
  if (pos.big4 || pos.dca || pos.hodl) return '🐘 보유';
  if (pos.adding || pos.split || pos.sellAgain) return '사는·파는 중';
  if (pos.partialDone || pos.ran || pos.locked || pos.halfDone) return '추적 중';
  if (pos.stop > 0 && pos.entry > 0 && pos.stop >= pos.entry) return '추적 손절이 이익을 잠금';
  if (pos.target > pos.entry && px >= pos.entry + STL.nearT * (pos.target - pos.entry)) return '목표가 근처';
  return '';
}
// 기준가(st.a)에서 ±폭 밖으로 나가면 기준을 새로 잡음 · 안에서 N분 지나면 true
//  🔧 v202 검사: 마지막으로 본 시각(l)에서 60초 넘게 비면 (화면 꺼짐·앱 다시 켬·점검) 그 사이를 못 봤으니 기준을 새로 잡음
export function staleStep(pos, px, now = Date.now(), band = STL.band, min = STL.min0) {
  if (!(px > 0)) return false;
  const s = pos.stl;
  if (!s || !(s.a > 0) || !fin(s.t) || s.t > now || !fin(s.l) || now - s.l > STL.gapMs || s.l > now || Math.abs(px / s.a - 1) * 100 > band) { pos.stl = { a: px, t: now, l: now }; return false; }
  s.l = now;
  return now - s.t >= min * 60e3;
}
// '계속 들고 있었다면' (비용 뺀 %) · bars: 판 뒤 1분봉
export const barAt = b => Date.parse(String(b?.t || '').slice(0, 19) + '+09:00');
export function wouldPct(e, bars, rt) {
  const xs = (bars || []).map(b => [barAt(b), b]).filter(([t]) => fin(t) && t >= e.at - 60e3 && t <= e.at + STL.look * 60e3).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (xs.length < 5) return null;
  let out = null;
  for (const b of xs) {
    if (e.stop > 0 && +b.low <= e.stop) { out = e.stop; break; } // 같은 봉이면 손절 먼저 (조심)
    if (e.target > 0 && +b.high >= e.target) { out = e.target; break; }
  }
  if (out == null) out = +xs.at(-1).close;
  return r2((out / e.entry - 1) * 100 - rt);
}
// 맞춤: 마지막으로 바꾼 뒤 채점 20건↑ · 그 평균(들고 있었다면 − 실제)
export function staleTune(log = [], t = tuneLoad(), now = Date.now()) {
  const xs = log.filter(e => fin(e.wd) && e.min === t.min && (e.at || 0) > (t.at || 0));
  if (xs.length < STL.nTune) return null;
  const avg = r2(xs.reduce((s, e) => s + e.wd, 0) / xs.length);
  let min = t.min;
  if (avg > STL.tuneK && t.min < STL.minHi) min = t.min + STL.step;
  else if (avg < -STL.tuneK && t.min > STL.minLo) min = t.min - STL.step;
  const nt = { min, at: now, n: xs.length, avg, from: t.min };
  return nt;
}
export const staleLog = () => { try { const l = S.load(STL.key, []); return Array.isArray(l) ? l : []; } catch { return []; } };
// 오늘 · 누적 한 줄
export function staleText(cfg = {}, log = staleLog(), now = Date.now(), t = tuneLoad()) {
  if (!staleOn(cfg)) return '😴 제자리 정리: 꺼짐 (설정)';
  const day = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), today = log.filter(e => day(e.at) === day(now)), sc = log.filter(e => fin(e.wd)).slice(-STL.nTune);
  const avg = sc.length ? r2(sc.reduce((s, e) => s + e.wd, 0) / sc.length) : null;
  return `😴 제자리 정리: ${staleMinOf(cfg, t)}분 ±${staleBand(cfg)}%${fin(+cfg.staleMin) && +cfg.staleMin > 0 ? '' : ' (자동)'} · 오늘 ${today.length}번 · 누적 ${log.length}번${avg != null ? ` · 최근 ${sc.length}건 '들고 있었다면' ${avg > 0 ? '+' : ''}${avg}%p (${avg > 0 ? '들고 있는 게 나았음' : '판 게 나았음'})` : ''}`;
}

export const methods = {
  // 5초 점검에서 (팔 이유가 없을 때만): 제자리면 시장가로 팖 → true
  //  🔧 v202 검사: 빗썸 응답 이상·점검(this.down) 이거나 틱 사이가 60초 넘게 비면 안 팖 (기준을 새로 잡음 · 꼭 팔아야 하는 매도가 아님)
  async staleExit(pos, px, now = Date.now(), gapMs = 0) {
    try {
      if (!staleOn(this.cfg) || this.closing?.has(pos.id) || this.sellBusy?.has(pos.id)) return false;
      if (this.down || gapMs > STL.gapMs || staleSkip(pos, px, this.cfg)) { if (pos.stl) delete pos.stl; delete pos.stlNext; return false; }
      const band = staleBand(this.cfg), min = staleMinOf(this.cfg);
      if (!staleStep(pos, px, now, band, min)) { if (pos.stl?.t === now) delete pos.stlNext; return false; }
      if (pos.stlNext > now) return false; // 방금 정리가 안 팔림 → 30초 뒤 (그때도 범위 안이면) 다시
      const name = pos.name || pos.market;
      if (!pos.stlNext) this.ui.say('WATCH', `😴 ${name}: ${min}분 동안 ±${band}% 안에서 안 움직여 제자리 정리합니다 (시장가 · 자리·현금 비움).`);
      const e = { at: now, m: pos.market, name, entry: pos.entry, px, stop: pos.stop, target: pos.target, min, band, pct: r2((px / pos.entry - 1) * 100 - (() => { try { return roundTripPct(this.cfg); } catch { return 0; } })()), via: pos.via || 'meet' };
      const again = !!pos.stlNext; pos.stlNext = now + STL.retryMs; // 예외가 나도 30초 뒤에만 다시
      if (again) this.log?.(`😴 ${name}: 아직 제자리라 정리를 다시 시도해요.`, 'WATCH');
      await this.close(pos, 'stale', px);
      if (this.st.positions.includes(pos)) { // 안 팔렸으면: 🔁 10초 뒤 무조건 다시 팔기 대신, 다음 점검에서 여전히 제자리일 때만 다시 (30초 간격)
        if (pos.sellAgain?.why === 'stale') { delete pos.sellAgain; this.save?.(); }
        return false;
      }
      const log = staleLog(); log.push(e); S.save(STL.key, log.slice(-STL.keep));
      return true;
    } catch { return false; }
  },
  // 5분마다: 30분 지난 정리 최대 3건 채점 → 자동 맞춤
  async staleScore(now = Date.now()) {
    if (this.stlScoring || now - (this.stlScored || 0) < STL.scoreEveryMs) return null;
    this.stlScored = now; this.stlScoring = true;
    try {
      const log = staleLog(), due = log.filter(e => e.wd == null && !e.x && now - e.at >= (STL.look + 2) * 60e3).slice(0, STL.perScore);
      if (!due.length) return null;
      let rt = 0.18; try { rt = roundTripPct(this.cfg); } catch { /* 기본 */ }
      for (const e of due) {
        try {
          const w = wouldPct(e, normCandles(await this.api.candles(e.m, 1, 60, kstTo(e.at + (STL.look + 1) * 60e3))), rt);
          if (w == null) { e.tries = (e.tries || 0) + 1; if (e.tries >= 2) e.x = 1; continue; }
          e.would = w; e.wd = r2(w - e.pct);
        } catch { e.tries = (e.tries || 0) + 1; if (e.tries >= 2) e.x = 1; }
      }
      S.save(STL.key, log.slice(-STL.keep));
      if (!(fin(+this.cfg.staleMin) && +this.cfg.staleMin > 0)) {
        const nt = staleTune(log, tuneLoad(), now);
        if (nt) { S.save(STL.tuneKey, nt); if (nt.min !== nt.from) this.log?.(`😴 제자리 정리 ${nt.from}분 → ${nt.min}분 (최근 ${nt.n}건 '들고 있었다면' ${nt.avg > 0 ? '+' : ''}${nt.avg}%p)`, 'WATCH'); }
      }
      return due.length;
    } finally { this.stlScoring = false; }
  },
};
