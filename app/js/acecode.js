// 승우(ACE) 코드 판정 그림자 시험 → 맞으면 대체
//  · 분명한 매수: 도현 판정 BUY + 확신 ≥ 기준 + 리스크 팀 셋 다 찬성 → BUY (확신 = 도현 확신, 크기 = 세 의견 중간값)
//  · 분명한 보류: 리스크 팀 둘 이상 반대 → HOLD
//  · 나머지는 애매 → 늘 진짜 승우가 판정
//  먼저 그림자로 비교만 하다가, 분명한 경우 50번 이상 · 일치 90% 이상이면 분명한 경우는 코드가 판정 (5번 중 1번은 진짜 승우로 검산)
import { load, save } from './store.js';

export const ACE_CODE = { minN: 50, agree: 90, audit: 5, keep: 300 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, Number(x) || 0));
const median = xs => { const a = xs.slice().sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };

// z: 도현(ZEN) 판정, views: {AGGR, NEUT, CONS}, needConf: 확신 기준, upMax: 크기 위 한도
export function aceCode(z, views, needConf, upMax = 1) {
  const vs = views ? ['AGGR', 'NEUT', 'CONS'].map(k => views[k]).filter(Boolean) : [];
  if (vs.length < 3) return null;
  const no = vs.filter(v => v.approve === false);
  const conv = Math.round(Number(z?.conviction) || 0);
  if (no.length >= 2) {
    const codes = [...new Set(no.flatMap(v => v.risk_codes || []))];
    return { decision: 'HOLD', confidence: Math.min(conv, 50), size_multiplier: 0.25, premortem: views.CONS?.premortem || '', risk_codes: codes, risk_evidence: no.map(v => v.risk_evidence).filter(Boolean).join(' / '), summary: `리스크 팀 ${no.length}명이 반대해 보류합니다 (코드 판정).`, code: true };
  }
  if (z?.verdict === 'BUY' && conv >= (needConf ?? 101) && !no.length) {
    const size = +clamp(median(vs.map(v => v.size_multiplier || 0.5)), 0.25, upMax).toFixed(2);
    return { decision: 'BUY', confidence: conv, size_multiplier: size, premortem: views.CONS?.premortem || '', risk_codes: [], risk_evidence: '', summary: `도현 매수 판정(확신 ${conv}%)에 리스크 팀 셋 다 찬성해 매수합니다 · 크기 ×${size} (코드 판정).`, code: true };
  }
  return null;
}

export function aceStats(log = load('aceShadow', [])) {
  const xs = log.filter(r => r.code && r.ace);
  const ok = xs.filter(r => r.code === r.ace).length;
  return { n: xs.length, agree: xs.length ? Math.round(ok / xs.length * 100) : null, buy: xs.filter(r => r.code === 'BUY').length, hold: xs.filter(r => r.code === 'HOLD').length, skipped: log.filter(r => r.skip).length };
}

// 코드 판정을 그대로 써도 되나: 켜짐 + 50번 이상 + 일치 90% 이상 + 5번 중 1번은 검산
export function aceSkip(cfg, code, log = load('aceShadow', [])) {
  if (!code || cfg?.aceCode === false) return false;
  const s = aceStats(log);
  if (s.n < ACE_CODE.minN || s.agree < ACE_CODE.agree) return false;
  const runs = log.filter(r => r.code).length;
  return (runs + 1) % ACE_CODE.audit !== 0;
}

export function logAce(rec) {
  const log = load('aceShadow', []);
  log.push({ at: Date.now(), ...rec });
  save('aceShadow', log.slice(-ACE_CODE.keep));
}
