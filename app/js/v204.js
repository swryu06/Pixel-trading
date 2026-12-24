// 📦 v204 묶음: 📢 상장 공지 매매 · 📦 박스 매매 · 🚀 BTC→알트 그림자 · 🌊 체결 강도(instant.js) · ⏱ 회의 배분 · 🧪 싼 모델 그림자 · 📈 분할 익절 3단계 · ⏳ 대기 작전 여러 개
//  엔진에는 메서드만 붙임 (Object.assign) · tick 한 줄(v204Tick) · 📋 현황판 줄(v204Lines) · 어떤 오류도 매매로 안 던짐
import { methods as tp3M } from './tp3.js';
import { methods as cbM } from './codebuy.js';
import { methods as ulM, ulBoardText, ulLoad } from './uplist.js';
import { methods as gridM, gridBoardText } from './grid.js';
import { methods as baM, baBoardText } from './btcalt.js';
import { methods as paceM, paceBoardText } from './pace.js';
import { csTick, csSetPx, csNote } from './cheapsh.js';
import { rbBoardText } from './robust.js'; // 🧪 v207 운 거르기 현황판 줄
import { xxBoardText } from './exitx.js'; // ⏱🪤💸 v211B 매도 쪽
import { wallBoardText } from './wall.js'; // 🧱 v210 호가 벽

export const methods = {
  ...tp3M, ...cbM, ...ulM, ...gridM, ...baM, ...paceM,
  // tick 에서 (기다리지 않음): ⏱ 회의 배분 · 📦 박스 매매 · 🚀 그림자 · 🧪 채점
  v204Tick(now = Date.now()) {
    try { this.paceTick?.(now); } catch { /* 기본 간격 */ }
    try { csSetPx(m => this.prices?.[m] ?? this.polls?.at?.(-1)?.px?.[m] ?? null); if (now - (this.cheapAt || 0) >= 5 * 60e3) { this.cheapAt = now; csTick(now, t => this.ui?.say?.('SIM', t)); } } catch { /* 그림자만 · 🔧 v209 검사: 시계는 cheapAt (⚡ 차트 신호 csAt 과 따로) */ }
    try { this.v211Tick?.(now); } catch { /* 🟢🎓⚡📏 v211 (기다리지 않음) */ }
    if (this.roOn) return;
    try { this.gridTick?.(now); } catch { /* 다음에 */ }
    try { this.baTick?.(now); } catch { /* 다음에 */ }
  },
  // 📋 현황판 줄 (글)
  v204Lines(now = Date.now()) {
    const out = [];
    const t = f => { try { const x = f(); if (x) out.push(x); } catch { /* 그 줄만 */ } };
    t(() => ulBoardText(ulLoad(), this.cfg));
    t(() => gridBoardText(this.gridG(), this.cfg, this.gridInfo(now)));
    t(() => baBoardText(this.baG(), this.cfg));
    t(() => paceBoardText(this.paceInfo(now), this.cfg));
    t(() => rbBoardText(undefined, now));
    t(() => wallBoardText(undefined, now));
    t(() => this.deskBoard?.(now)); // 🎯 v212 전담 데스크
    t(() => this.huntBoard?.(now)); // 🔥 v219 하준 급등 사냥
    try { out.push(...(this.v211Lines?.(now) || [])); } catch { /* 🟢🎓⚡📏 v211 */ }
    t(() => xxBoardText(this.cfg || {}, undefined, now));
    t(() => csNote(undefined, Object.fromEntries(['NOVA', 'VIBE'].map(w => [w, this.llm?.models?.(w)]))));
    return out;
  },
};
