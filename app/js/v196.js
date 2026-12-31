// 🧨🛑🎚 v196 매수 직전 점검 (엔진 메서드 · 코드 · AI 0원 · 덜 사게만 함)
//  ① 🧨 진짜 하락: 그 코인이 지지 아래로 진짜 무너진 뒤 30분은 안 삼 (⚙ chartScalp 켬)
//  ② 🛑 손절이 너무 멂: 📐 자리 계획의 구조 손절(무효선) 거리 > 손실 한도(⚙ maxLossPct · 비우면 💪 매수 강도 1.5/2.0/2.5%) → 안 삼 · 주문 손절 폭이 한도를 넘어도 안 삼 (넓히지 않음)
//  ③ 🎚 확신도 관문: 자동 매수에서 확신도 < 문턱(💪 매수 강도 60/50/45 · 그 ±5 안에서 학습 · 🌵 가뭄 완화) → 안 삼 · 막은 것은 👻 '샀다면'으로 채점해 문턱 학습에 씀
//     ⏳ 대기 작전은 작전을 세운 회의의 칸(cf0)에 도착 때 칸을 바꿔 끼워 봄 · 🔧 점검이 오류로 깨지면 자동 매수는 안 삼('block')
import * as J from './journal.js';
import { addGhost, ghosts } from './autopsy.js';
import { rdBlocked, capOf, suCapOf, suOn, SU_KO } from './setups.js';
import { confOf, confLine, cgOn, cgMaybe, cgReady, confInput, confMerge, CG, confOf2, confMerge2, cg2On, cg2Maybe } from './confgate.js';
import { bsKnobs, bsLevel, confNb, BS } from './buystr.js'; // 💪 v196 매수 강도
import { calOf, calMaybe } from './confcal.js'; // 🎯 v206 확신도 눈금 (그림자 → 증명되면 관문 값)
import { whyLine, whyNote } from './confwhy.js'; // 🔍 v206 깎인 이유 (보여 주기만)
import { nmMaybe, NM } from './nearmiss.js'; // ⏳ v206 아깝게 떨어진 코인
import { G5, cgBand, cgState } from './gate5.js'; // 🔓 v228.44 ④ 확신도 구제
import { s2Gate, isS2 } from './s2live.js'; // 🟢 v208 매매법 17개 바로 실전 (자리별 3일 쉼 · 첫 20번 ×0.5)

const fin = Number.isFinite;
export { confInput };
export const methods = {
  // 돌려줌: '' (통과) · 'rdrop' · 'sufar' · 'lowconf' · res.cfd 에 확신도를 붙임
  v196Pre(res, price, scoutPos = null) {
    const auto = (this.autoOn || this.scalpAuto) && this.cfg.mode !== 'hand';
    try {
      const now = Date.now();
      if (suOn(this.cfg)) {
        const u = Math.max(rdBlocked(res.market, now) || 0, res.pick?.su?.rd?.until > now ? res.pick.su.rd.until : 0);
        if (u > now) { this.ui.say('GUARD', `🧨 ${res.name}: 지지 아래로 진짜 무너진 봉(거래대금 1.5배↑ · 아래쪽 마감)이 나와 ${Math.ceil((u - now) / 60e3)}분 동안 안 삽니다.`); return 'rdrop'; }
        const cap = suCapOf(this.cfg), raw = res.plan?.su ? res.plan.suRaw : null; // 🔧 v199 손절 폭 상한(1.2%)도 (잘라서 지지 위에 걸지 않음)
        if (fin(raw) && raw > cap + 1e-9) { this.ui.say('GUARD', `🛑 ${res.name}: 손절이 너무 멀어 안 삼 (📐 ${SU_KO[res.plan.su] || res.plan.su} 무효선까지 −${raw.toFixed(2)}% > ${cap < capOf(this.cfg) ? '손절 폭 상한' : '손실 한도'} ${cap}%).`); return 'sufar'; }
        if (isS2(res.plan?.su)) { const g = s2Gate(res.plan.su, J.trades(), this.cfg.mode, now); if (g?.rest) { this.ui.say('GUARD', `😴 ${res.name}: 📐 ${SU_KO[res.plan.su] || res.plan.su} 은 성적이 나빠 쉬는 중 (${g.rest.why} · ${new Date(g.rest.until).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}까지) → 안 삽니다.`); return 's2rest'; } } // 🟢 v208 자리별 쉼 (최근 15번 합계 − → 3일)
      }
      // ⏳ 대기 작전: 지금 칸이 모자라면(작전 도착 때는 점수판·다인·📐 가 없음) 작전을 세운 회의의 칸(cf0)에 새 칸(승우 재확인)을 바꿔 끼움
      const inp = confInput(res);
      let c1 = confOf(inp), c2 = confOf2(inp);
      if (!cgReady(c1) && res.cf0?.parts?.length) c1 = confMerge(res.cf0, c1);
      if (!cgReady(c2) && res.cf0?.parts?.length) c2 = confMerge2(res.cf0, c2);
      // 🔧 v199 새 식(겹친 📐 칸 뺌)은 그림자: 둘 다 남기고, 증명(cg2Maybe)되기 전엔 예전 식으로 판단 (모드 따로)
      //  🔧 v199 검토: 새 식 칸이 3개 미만(다인·차트 방향 없음)이면 관문을 끄지 않고 예전 식으로 판단 · 그림자 기록(vv[1])도 실제로 쓸 값으로 (증명이 부풀지 않게)
      const cN = cgReady(c2) ? c2 : c1, nf = cg2On(this.cfg.mode || 'dry'), c = nf ? cN : c1, thr = bsKnobs(this.cfg, { now }).conf;
      // 🎯 v206 눈금: 맞춘 값(cv)을 원래 값 옆에 적음 · 증명(calMaybe)되기 전엔 원래 값으로 판단 · 지금 쓰는 식의 값에 씀 (모드 따로)
      const cal = fin(c.v) ? calOf(c.v, this.cfg.mode || 'dry', nf ? 2 : 1, thr) : null, gv = cal?.on ? cal.cv : c.v; // 🔧 v206 검토: 켠 때의 문턱과 같을 때만 (🌵 완화 중엔 안 씀)
      let why = ''; try { why = whyLine({ v: gv, parts: c.parts, cal: gv - c.v }, thr); } catch { why = ''; } // 🔍 v206 깎인 이유 (보여 주기만)
      res.cfd = { v: c.v, thr, line: confLine(c), ...(fin(c1.v) && fin(cN.v) ? { vv: [c1.v, cN.v, thr], nf: nf ? 1 : 0 } : {}), ...(cal ? { cal: { v: cal.cv, d: cal.d, on: cal.on ? 1 : 0, ...(cal.held ? { held: 1 } : {}), ...(fin(cal.ev) ? { ev: cal.ev, w: cal.w } : {}) }, cc: [c.v, cal.cv, thr, cal.on && cgReady(c) && auto && cgOn(this.cfg) && res.via !== 'rescue' ? 1 : 0] } : {}), ...(why ? { why } : {}), ...(gv !== c.v ? { g: gv } : {}) }; // 💪 매수 강도 문턱
      let neg = null; if (cgReady(c)) neg = whyNote({ v: gv, parts: c.parts }, thr, now); // 📋 오늘 가장 많이 깎은 칸 (🎚 v228.x 막힌 유령에 cfk 로 남김 · 성적표용)
      if (!cgReady(c) || !cgOn(this.cfg) || !auto || res.via === 'rescue') return ''; // 직접 결재는 보여만 줌 · 🔍 구조 매수는 승우 확신이 만든 값이라 안 봄 (따로 증명된 길)
      if (gv < res.cfd.thr && cgBand(gv, res.cfd.thr) && !res.extra) { // 🔓 v228.44 ④ 문턱 바로 아래(−6 안) → ×0.5 구제 (다른 관문은 다 지난 뒤 · 아래 관문도 그대로) · 유형 쉼·자동 되돌리기
        let ok = false, why0 = ''; try { const cs = cgState(this.cfg, J.trades(), now); if (cs.say) this.ui.say('ACE', cs.say); ok = cs.on; why0 = cs.why; } catch { ok = false; }
        const off = ok ? J.entryOff(this.cfg, G5.cg.type, now, () => this.ghostOf?.(res.pick, res.plan)) : null;
        if (ok && !off) {
          res.cfd.cgr = 1; res.cfd.cc = [...(Array.isArray(res.cfd.cc) ? res.cfd.cc.slice(0, 4) : [c.v, gv, res.cfd.thr, 0]), 1]; // 일지 cfc[4] = 1
          this.ui.say('GUARD', `🎚 ${res.name}: 확신도 ${gv} < 문턱 ${res.cfd.thr} 이지만 바로 아래라 🎚 확신도 구제 ×${G5.cg.half} 로 삽니다 (${why0} · 다른 관문은 그대로).`);
          return '';
        }
        if (off) this.log?.(`🎚 ${res.name}: 확신도 구제 쉬는 중 (${off.why})`);
      }
      if (gv < res.cfd.thr) {
        const g = this.ghostOf?.(res.pick, res.plan), xo = g && res.plan?.su ? this.suXoOf?.(g.stopPct, J.roundTrip(this.cfg, res.market, res.pick?.book?.spreadPct)) : null; // 🔧 v199 📐 자리 계획이면 실제 매도 규칙으로 채점 (pg)
        if (g) addGhost({ ...g, kind: 'skip', type: 'lowconf', cfv: c.v, ...(res.cfd.vv ? { cfw: res.cfd.vv } : {}), ...(res.cfd.cc ? { cfc: res.cfd.cc } : {}), ...(fin(res.pick?.su?.ev) ? { sue: res.pick.su.ev } : {}) /* 📐 자동 맞춤 재료 */, ...(this.cfg.mode ? { md: this.cfg.mode } : {}), ...(neg?.k ? { cfk: neg.k } : {}), ...(xo ? { xo } : {}), pg: 1 }, now, CG.ghost);
        this.ui.say('GUARD', `🎚 ${res.name}: 확신도 ${gv}${gv !== c.v ? ` (원래 ${c.v} · 🎯 눈금 ${cal.d > 0 ? '+' : ''}${cal.d})` : ''} < 문턱 ${res.cfd.thr} → 승우가 사자고 해도 안 삽니다 (${why || res.cfd.line}).`);
        try { this.nmArmFrom?.(res, price, gv, res.cfd.thr, g, xo, scoutPos, now); } catch { /* ⏳ v206 지켜보기만 */ }
        return 'lowconf';
      }
      return '';
    } catch (e) { // 🔧 v196 검사: 점검이 깨지면 자동 매수는 안 삼 (직접 결재는 그대로)
      if (!auto) return '';
      try { this.ui.say('GUARD', `🛡 ${res?.name || ''}: 매수 직전 점검(v196)에 문제가 생겨 이번엔 안 삽니다 (${String(e?.message || e).slice(0, 60)}).`); } catch { /* 말만 */ }
      return 'block';
    }
  },
  // 🟢 v208 새 매매법(공부 자리 17개) 첫 20번 실제 거래 ×0.5 → { m, why } | null (덜 사게만)
  s2SizeX(res) {
    let x = null;
    try { const id = res?.plan?.su; if (isS2(id)) { const g = s2Gate(id, J.trades(), this.cfg.mode); x = g?.half ? { m: g.m, why: g.why } : null; } } catch { x = { m: 0.5, why: '🟢 새 매매법 (기록을 못 읽어 ×0.5)' }; }
    if (res?.cfd?.cgr) x = { m: +(((x?.m > 0 ? x.m : 1) * G5.cg.half).toFixed(3)), why: [x?.why, `🎚 확신도 구제 (문턱 바로 아래) ×${G5.cg.half}`].filter(Boolean).join(' · ') }; // 🔓 v228.44 ④ (찔끔 바닥도 같은 비율)
    return x;
  },
  // 🎚 문턱 학습 (10분마다 · 채점된 줄 40개↑ · 20개 늘 때마다 · 지금 모드 줄만)
  cgTick(now = Date.now()) {
    if (now - (this.cgAt || 0) < 10 * 60e3) return null;
    this.cgAt = now;
    try { this.bsTune?.(J.preds(), ghosts(CG.ghost), now); } catch { /* 📐 자동 맞춤: 기대 문턱 */ }
    try { const r2 = cg2Maybe(J.trades(), ghosts(CG.ghost), this.cfg.mode || 'dry', now); if (r2?.changed && !r2.on) this.ui.say('ACE', `🎚 확신도 새 식을 예전 식으로 되돌립니다 (${r2.why}). 문턱 학습도 예전 식 값으로 다시 셉니다.`); else if (r2?.changed) this.ui.say('ACE', `🎚 확신도 새 식으로 바꿉니다: 앞 관문에서 본 📐 기대·승률·세기를 다시 세지 않고 승우 확신 40을 0으로 (${r2.why}). 문턱 학습은 새 식 값으로 다시 셉니다.`); } catch { /* 🔧 v199 그림자 비교 */ }
    try { const md = this.cfg.mode || 'dry', r6 = calMaybe(J.trades(), ghosts(CG.ghost), md, bsKnobs(this.cfg, { now, relax: false }).conf, cg2On(md), now); /* 🔧 v206 검토: 🌵 완화·🛡 안전망 뺀 기본 문턱 */ if (r6?.changed) this.ui.say('ACE', r6.on ? `🎯 확신도 눈금을 씁니다: 지난 줄로 맞춘 값으로 관문을 봅니다 (${r6.why}).` : `🎯 확신도 눈금을 끄고 원래 값으로 돌아갑니다 (${r6.why}).`); } catch { /* 🎯 v206 그림자 */ }
    try { const md = this.cfg.mode || 'dry', r7 = nmMaybe(ghosts(NM.ghost), J.trades(), md, now); if (r7?.changed) this.ui.say('ACE', r7.on ? `⏳ 아깝게 떨어진 코인 한 봉 더 보기를 실제 매수로 켭니다 (${r7.why} · 첫 ${NM.warmN}건 ×0.5).` : `⏳ 아깝게 떨어진 코인 실제 매수를 멈추고 그림자로 돌아갑니다 (${r7.why}).`); } catch { /* ⏳ v206 그림자 */ }
    try { const pre = bsLevel(this.cfg), nb = confNb(pre), r = cgMaybe(J.trades(), ghosts(CG.ghost), now, this.cfg.mode, BS.P[pre].conf, nb[0], nb[1], cg2On(this.cfg.mode || 'dry')); if (r?.changed) this.ui.say('ACE', `🎚 확신도 문턱 ${r.from} → ${r.to} (자동 맞춤 · 채점된 ${r.n}줄 · 날짜마다 평균이 가장 좋은 문턱 · 후보 30%↑ 남김 · 💪 매수 강도 ±5 안 · 지금보다 확실히 나을 때만)${this.cfg.conf50 === 'on' && r.to > BS.confCap ? ` · ⚙ 문턱 ${BS.confCap}까지만이라 실제로는 ${BS.confCap} 그대로` : ''}`); return r; } catch { return null; }
  },
};
