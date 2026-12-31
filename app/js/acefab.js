// 💸 v228.203 승우가 비싼 Fable 로 안 돌아감 (대표님 "비용 줄이기 1번" · acehk.js 는 그대로 두고 바깥에서 감쌈)
//  ⚙ aceFab 'off'(기본): Haiku+Sonnet 결재가 손해여도 3일 Fable 로 안 감 · 이미 쉬는 중이어도 다음 결재부터 바로 싼 모델 · 'on': 예전처럼
//  ⚙ aceHk 'off' (모델을 직접 고름)는 그대로 존중
import { save } from './store.js';
import * as A from './acehk.js';

export const noFab = cfg => cfg?.aceFab === 'off';
export const ahUse = (cfg, now = Date.now(), st) => (noFab(cfg) ? A.ahUse(cfg, now, {}) : A.ahUse(cfg, now, st));
// 👔 v228.208 (대표님 "승우 모델 하이쿠로만 유지") ⚙ aceOnly 'hk'(기본) = 점수와 상관없이 Haiku · 'mix' = 예전 (1.5점 이상 Sonnet) · 답이 끊기면 Haiku 로 한 번 더 (예전과 같음)
export const hkOnly = cfg => cfg?.aceOnly === 'hk';
// 👔 v228.237 (대표님 "승우는 하이쿠 중간"): Haiku 중간 깊이 (기록 칸 글자는 예전과 같은 'x')
export const ahPick = (b, o = {}, cfg = null) => (hkOnly(cfg) ? { ...A.ahPick(b, { ...o, cheap: true }), effort: 'medium', maxTokens: A.AH.maxTok.medium, timeoutMs: A.AH.tmo.medium } : A.ahPick(b, o));
const nm = cfg => (cfg?.aceFast === 'on' ? 'Haiku 빠르게' : 'Haiku 중간'); // ⚡ v228.240
const mid = (cfg, t) => (hkOnly(cfg) ? String(t).replace(/Haiku 매우 깊게/g, nm(cfg)) : t);
export const ahSay = (cfg, ...a) => mid(cfg, A.ahSay(...a));
export function ahTick(cfg, trades, now = Date.now()) {
  if (!noFab(cfg) || A.ahMode(cfg) === 'off') return A.ahTick(cfg, trades, now);
  const st = A.ahState(); if (st.ph !== 'rest') return null;
  const was = A.ahRest(now, st); save(A.AH.st, { ...st, ph: 'on', from: was ? now : st.until }); // 나중에 다시 켜면 그 뒤 거래만 셈
  return was ? { say: '💸 👔 승우가 비싼 Fable 을 그만 쓰고 Haiku+Sonnet 결재로 돌아왔어요 (비용 줄이기)' } : null;
}
// 화면 글: 쉬는 중 표시 없이
const on = (trades, now, sv) => ({ ...(sv || A.ahSlim(trades, now)), ph: 'on' });
const hkTx = (cfg, t) => (hkOnly(cfg) ? String(t).replace(/1\.5 아래 Haiku 매우 깊게\(≈12원\) · 이상 Sonnet 5\.6 보통\(≈30원\)/, `늘 ${nm(cfg)}`).replace(/Haiku 매우 깊게/g, nm(cfg)) : t);
export const ahLine = (cfg, trades = [], now = Date.now(), sv = null) => hkTx(cfg, !noFab(cfg) ? A.ahLine(cfg, trades, now, sv) : A.ahLine(cfg, trades, now, on(trades, now, sv)).replace(/ · 최근 \d+건 합 < 0 .*$/, ' · 💸 손해여도 Fable 안 씀'));
export const ahCard = (cfg, trades = [], now = Date.now(), sv = null) => mid(cfg, A.ahCard(cfg, trades, now, noFab(cfg) ? on(trades, now, sv) : sv));
export const ahHtml = (cfg, trades, now = Date.now(), sv = null) => { try { return A.ahHtml(cfg, trades, now, sv).replace(/>[^<]*</, () => `>${ahLine(cfg, trades, now, sv).replace(/&/g, '&amp;').replace(/</g, '&lt;')}<`); } catch { return ''; } };
