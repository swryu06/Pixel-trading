// 🧪 v228.92 연습 중인 길 한눈에 (코드 · AI 0원 · 보여 주기만 · 매매·증명 기준은 하나도 안 바꿈)
//  그림자(연습) → 증명 → 실전 으로 가는 길을 한 줄씩: 이름 · 상태 (연습 · 실전 · 쉬는 중 · 꺼짐 · 켬) · 증명까지 · 지금 속도 → 예상 증명일 · 쉬운 설명
//  명부(registry): 길마다 { id, name, set(⚙ 칸), ez(쉬운 설명), state(cx), progress(cx) } 작은 어댑터
//   · 숫자는 그 길의 증명 함수·저장 상태를 그대로 부름 (계산을 다시 만들지 않음) · 📋 장치 현황판 줄(LEVERS)은 그 read 를 씀
//   · 진행을 못 읽는 ⚙ 🧪 칸은 상태만 (PB_STATUS 목록 · 새 칸이 생기면 테스트가 여기 넣으라고 알려 줌)
//   · 다른 작업에서 생기는 길은 plRegister({ id, name, ... }) 로 스스로 들어옴 (💪 강한 코인 찾기 · 🎯 목표가 등)
//  예상 증명일: 📋 장치 현황판의 leverEta 그대로 (최근 7일 늘어난 표본 · 길이 센 최근 24시간 표본이 있으면 그 속도 · t 는 √n 에 비례 · 60일 넘으면 어려움)
//  서버가 10분마다 계산해 저장 → 폰(서버 보기)은 st.pb 작은 묶음만 받아 보여 줌 (≤ PB.slimMax 바이트)
import { tuSum, TU } from './tgtup.js'; // 🎯 v228.218
import { mkMode, mkLiveOn, mkProof, MK } from './tkmaker.js'; // 💱 v228.133
import { rrMode, rrLive, rrProof, RR } from './tkrr.js'; // 🔧 점검 ⑤
import { exMode, exLive, exProof, EX } from './tkexh.js'; // 🌋
import { lmLoad as lmoLoad, lmMode as lmoMode, LM as LMO } from './labmemo.js'; // 📌 v228.125
import { load, save, DEFAULT_SETTINGS, srvView, roWatch } from './store.js';
import { LEVERS, leverRows, leverEta, ETA, etaNote, near } from './levers.js';
import { FIELDS } from './settingsui.js';
import { OFF } from './prune.js';
import { preds as jPreds, trades as jTrades } from './journal.js';
import { RS, rsMode, rsPhase, rsState, rsProof } from './rsoft.js';
import { hbRows, boughtAvg } from './holdbook.js';
import { MB, MB_G, MB_KO, mbMode, mbState, mbRest } from './morebuy.js'; // 🛒 v228.106 매수 횟수 늘리기
import { AM, AM_G, AM_KO, amMode, amRest, amStat } from './acemore.js';
import { sqPhase } from './seatq.js'; // 🪑 v228.x
import { M3, dsPhase, wrPhase, yjPhase, m3State } from './meet3.js'; // 👔 v228.x 회의 매수 늘리기 3가지
import { S4, s4Phase, s4State } from './strong4.js'; // 💪 v228.x
import { cbMode, cbSrcMode } from './cnbase.js'; // 🤝 v228.x
import { MF, mfPhase, mfState } from './meetfloor.js'; // 🛎 v228.x 회의 매수 바닥
import { TD, tdPhase, tdState } from './tidebar.js'; // 🌊 v228.x 상승장 회의 기준 완화
import { CF, cfPhase, cfState, cfDiffs, cfFrom, stat as cfStat, sgMode as csgMode } from './candscene.js'; import { SH, shPhase, shCal, shState, EV, evPhase, evTop } from './siwanup.js'; // 🚧📈 v228.x // 🔎🛡 v228.x 후보 고치기 · 장면 예측 막기
import { AB, abPhase, abState, abRows, shadowVals, stat as abStat, sxMode, scLive } from './abmeet.js';
import { DG, dgPhase, dgState } from './dangol.js'; // 🎯 v228.x 유진 단골 10
import { MT, mtPhase, mtState, mtLast } from './meettwo.js'; // 👯 v228.x
import { WF, DV, wfPhase, dvPhase, wfState, dvState } from './wfloor.js'; import { AG, agMode, agRestLeft, agRecent, agState } from './aceaggr.js'; import { AL, alMissMode, alTuneMode, alTuneOn, alMissBlock, alState } from './acelearn.js'; import { ZC, zcPhase, zcState } from './scorezc.js'; import { SC, scPhase, scState, scCmp } from './sigcand.js'; // ⚖🎯 v228.x // ⚖🗣 v228.x // 🔓 v228.x B안 (그림자 → 빠른 증명)
import { DPS, dpPhase, dpState, dpTrades } from './dainpass.js'; // 🏅 v228.175 고득점 다인 통과
import { cboPhase, cboProg } from './yjcombo.js'; // 🧪 v228.193
import { dzOn, dzLoad, dzSaved } from './dynsize.js'; import { xePhase, xeProg } from './exitev.js'; // 📉⚖ v228.195
import { reMode, reResting } from './riskease.js'; // 🛡 v228.199
import { mrpMode, mrpProg } from './meetrep.js'; // 📑 v228.196
import { sfxPhase, sfxProg } from './rescore.js'; // 🧭 v228.202
import { YC, ycProg } from './yjcontra.js'; // 🎯 v228.178 유진 반박 점수
import { SB, sbPhase, sbState, sbTrades } from './scorebonus.js'; // 🏅 v228.x 압도적 점수 가산점
import { DWX, dwPhase, dwState } from './dupwait.js'; // ⏳⏳ v228.137 작전 겹치면 ×1.5 // 👔 v228.111 승우 매수 늘리기
import { RL, RL_SOFT, RL_ID, rlKo, rlMode, rlPhase, rlState, rlProof, rlBase } from './risklearn.js'; // 🛡 v228.99
import { NREL, noiseRelOf, upGateLog } from './upgate.js';
import { CHASE, BEP, chaseLog, chaseTune, chaseGate, bePlusPairs, beSims, CONFIRM, confirmStats, DRIFT, driftStats, SPR } from './entry.js';
import { measureStats, MEAS } from './journal.js';
import { WS, tuneRows, waitClusters, clStat } from './waitscore.js';
import { NGP, ngpLoad, ngStat } from './ngproof.js';
import { UBT, ubProof, ubLog, ubArmState } from './upticks.js';
import { CS, csLoad } from './cheapsh.js';
import { PLK, plLoad, plPick } from './poslock.js';
import { PL, plMode, roundTripPct } from './risk.js';
import { nameOf } from './names.js';
import { mtOn } from './mixcode.js'; // 💸 v228.213
import { MXA, MX_WHO, MX_KO, mxMode, mxState, mxPhase, mxEvidence } from './mixa.js';
import { MRE, mrMode, mrState, mrPh, mrFree, mrEvidence } from './mixre.js'; // 🤝 v228.100 합의·재정리 (직원마다) · ✅ v228.106 바로 실전 (증명 없이 · 자동 복귀 n/12)
import { dipState, dipProgress } from './huntdip.js'; // 🔥↘ v228.128
import { ylState, ylProgress } from './yjlearn.js'; // 🎯 v228.111
import { TY, tyLoad, tyStage } from './labty.js';
import { NC, ncMode, ncState, ncProof } from './newscat.js';
import { RG, rgMode, rgState, rgProof } from './regime.js';
import { AC, acMode, acState, acLog, acProof } from './acecond.js';
import { DL, dlModeOf, dlLoad } from './desklock.js';
import { TL as TPL, tlModeOf as tpModeOf, tlLoad as tpLoad } from './tplimit.js';
import { YS, yjStopOf, ysLoad, ysProof } from './deskstop.js';
import { drMode, drState } from './deskrg.js';
import { DH, dhMode, dhState, dhLog, dhPhase, dhStats } from './dainhk.js';
import { TMG, tmModeOf, tmSt } from './tmgate.js';
import { tkFamState, tkFamProgress } from './techrun.js'; import { FAM as TK_FAM, FAM_IDS as TK_FAM_IDS } from './techlanes.js'; // 📐 v228.108 유진 기술별 매수 길 (묶음마다 한 줄)
import { JH, jhModeOf, jhSt } from './jhtm.js';
import { BL, blMode, blLoad, blStage, blProof } from './btclead.js';
import { stfOn, stfState } from './stf.js';
import { replayAdj, rpMinN, rpT } from './rpadj.js';
import { mfeRow, tlnRows } from './shprune.js';
import { sgRows, sgProofB, sgProofD, deskAvg } from './strong.js'; // 💪 v228.91 (합치며 명부에 넣음)
import { SGP, sgMode, sgState, sgPhase } from './strongslot.js';
import { TF, tfMode, tfLoad, tfProof, tfPhase } from './tgtfit.js'; // 🎯 v228.91
import { LM_WHO, LM_KO, LM_AB, lmMode, lmState } from './learnmore.js'; // 📐 v228.96 학습 공식 (직원마다)
import { TL } from './tarolearn.js';
import { blMode as barLowMode, blState as barLowState, blRest as barLowRest } from './barlow.js'; // 📉 v228.98 기준 점수 반만 내리기
import { ubMode, ubState, ubRest } from './unblock.js'; // 🚪 v228.97 회의 막힘 풀기
import { GG, ggMode, ggState, ggPhase, ggProof } from './gridguard.js'; // 🛠 v228.106 그리드 지키기
import { DX, dxMode, dxState, dxPhase, dxStats, dxBase } from './dainmix.js'; // 🤝 v228.102 다인 코드+하이쿠 같이
import { wkMode, wkState, wkRest } from './wgtkeep.js'; // ⚖️ v228.96 직원 무게 합계 유지
import { rfLoad, rfMode } from './labrf.js'; // 🧮 v228.96 길마다 심판 판정 (보여 주기만)

export const PB = Object.freeze({ key: 'pbBoard', hist: 'pbHist', everyMs: 10 * 60e3, memoMs: 60e3, slimMax: 4000, maxRows: 80 });
export const PB_KO = Object.freeze({ shadow: '연습', live: '실전', rest: '쉬는 중', off: '꺼짐', on: '켬' });
const ST_CODE = Object.freeze({ shadow: 's', live: 'l', rest: 'r', off: 'o', on: 'n' });
const CODE_ST = Object.freeze(Object.fromEntries(Object.entries(ST_CODE).map(([k, v]) => [v, k])));
export const PB_UNITS = Object.freeze(['날짜', '12시간 칸', '2시간 칸', '묶음']);
const DAY = 864e5, fin = Number.isFinite;
const r2 = x => (fin(+x) ? +(+x).toFixed(2) : null);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(r2(v))}`);
const mdOf = cfg => (cfg?.mode === 'live' ? 'live' : 'dry');
const setv = (cfg, k) => cfg?.[k] ?? DEFAULT_SETTINGS[k];
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
const okId = k => typeof k === 'string' && /^[A-Za-z0-9]{1,24}$/.test(k);
// 🧮 v228.96 길 id → 심판 장치 이름 (같은 이름 · 'id:무엇' 묶음 · 이름이 다른 것만 여기)
export const PB_RF = Object.freeze({ gridGuard: ['gg'], strongPick: ['sg:pick'], deskStrong: ['sg:desk'], chartFeat: ['cf'], combo: ['combo'], voteSize: ['voteSize', 'vs'], learnMore: ['lm'], learnMoreD: ['lm:DIANA'], learnMoreL: ['lm:LEVI'], learnMoreK: ['lm:TAPE'], rlSell: ['rl:sell_pressure'], mbPre: ['mb:pre'], mbZen: ['mb:zen'], mbBtc5: ['mb:btc5'], mbEv: ['mb:ev'], rlDown: ['rl:downtrend'] }); // 🛡 v228.99
// 길 하나의 마지막 심판 판정: null (심판이 안 봄) · { ok, why } (하나라도 보류면 보류)
export function pbRef(id, V = {}) {
  const names = PB_RF[id] || [id], hit = [];
  for (const [k, v] of Object.entries(V || {})) if (v && names.some(n => k === n || k.startsWith(`${n}:`))) hit.push(v);
  if (!hit.length) return null;
  const bad = hit.find(v => !v.ok);
  return bad ? { ok: 0, why: String(bad.why?.[0] || '근거 부족').replace(/[<>\n\r|]/g, '').slice(0, 24) } : { ok: 1, why: '' };
}

// ── 명부 ─────────────────────────────────────────────────────────────
const LANES = [];
export function plRegister(l) {
  if (!l || !okId(l.id) || typeof l.state !== 'function') return false;
  const x = { id: l.id, name: String(l.name || l.id).slice(0, 30), set: typeof l.set === 'string' ? l.set : '', ez: String(l.ez || '').slice(0, 80), state: l.state, progress: typeof l.progress === 'function' ? l.progress : null, own: l.own || '', ...(l.offKo ? { offKo: String(l.offKo).slice(0, 24) } : {}) }; // ✋ v228.x offKo: 꺼짐 대신 보일 말
  const i = LANES.findIndex(y => y.id === x.id);
  if (i >= 0) LANES[i] = x; else LANES.push(x);
  return true;
}
export const pbLanes = () => LANES.slice();

// 📋 장치 줄 → ⚙ 칸 (🗂 OFF 표 + 이름이 다른 칸)
export const LV_SET = Object.freeze({
  ...Object.fromEntries(Object.entries(OFF).map(([k, v]) => [k, v[0]])),
  hour: 'hourGate', fee: 'feeLearn', brake: 'passBrake', kimpBon: 'kimpLever', kimpPen: 'kimpLever', taroPromo: 'taroPromote', news: 'newsWatch', cnSplit: 'consensusSplit',
});
const LV_ST = { open: 'live', blk: 'live', base: 'live', wait: 'shadow', shadow: 'shadow', closed: 'shadow', off: 'off' };
const UNIT_I = u => Math.max(0, PB_UNITS.indexOf(u || '날짜'));
// 한 번 계산할 때 같이 쓰는 것 (기록은 한 번만 읽음)
export function pbCtx(cfg = {}, now = Date.now(), o = {}) {
  const memo = {};
  const once = (k, f) => { if (!(k in memo)) { try { memo[k] = f(); } catch { memo[k] = null; } } return memo[k]; };
  return {
    cfg, now,
    lever: k => (once('lv', () => o.leverRows || leverRows(cfg, now)) || []).find(r => r.key === k) || null,
    preds: () => once('pr', () => o.preds || jPreds()) || [],
    trades: () => once('tr', () => o.trades || jTrades()) || [],
    ug: () => once('ug', () => o.upGate || upGateLog()) || [],
    rf: () => once('rf', () => (o.rf !== undefined ? o.rf : rfMode(cfg) === 'off' ? null : rfLoad().v)) || null, // 🧮 v228.96
  };
}

// 📋 장치 줄 어댑터 (그 줄의 read 를 그대로)
for (const L of LEVERS) {
  plRegister({
    id: L.key, name: L.ko, set: LV_SET[L.key] || '', ez: L.eff, lever: 1,
    state: cx => { const r = cx.lever(L.key); return r ? LV_ST[r.state] || 'shadow' : 'shadow'; },
    progress: cx => {
      const r = cx.lever(L.key), e = r?.ev; if (!e || !(e.minN > 0 || e.minDays > 0)) return null;
      return { n: +e.n || 0, need: +e.minN || 0, d: +e.B || 0, dNeed: +e.minDays || 0, u: e.unit || '날짜', t: e.t, tNeed: e.crit, dir: e.dir || 1, m: e.mean, lv: r, ...(r.rule || e.txt || e.prog != null ? { noEta: 1 } : {}) }; // 📋 leverEta 가 어림 안 하는 줄(글·진행률·규칙)은 여기서도 안 함
    },
  });
}
const n24Of = (xs, now, at = r => r.at) => xs.filter(r => { const t = +at(r); return fin(t) && t <= now && now - t <= DAY; }).length;

// 🧱 저항 완화 (rsProof · 🔭 관망 성적표 줄)
plRegister({ id: 'resistSoft', name: '🧱 저항 완화', set: 'resistSoft', ez: '약한 저항이면 안 막아 봄 (관망 후보 채점)',
  state: cx => { const m = rsMode(cx.cfg); if (m === 'off') return 'off'; if (m === 'on') return 'live'; const p = rsPhase(cx.now); return p === 'live' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
  progress: cx => {
    const rows = hbRows(), since = rsState().since || 0, P = rsProof(rows, since, boughtAvg(cx.trades(), cx.cfg.mode, cx.now).m);
    return { n: P.n, need: RS.minN, d: P.days, dNeed: RS.minDays, t: P.t, tNeed: RS.t, m: P.m, n24: rsProof(rows.filter(r => cx.now - r.at <= DAY), since).n };
  } });
// 🛒 v228.106 매수 횟수 늘리기 (관문마다 한 줄 · 다음 단계 증명까지 · 단계 1~3 실전 · 쉼)
for (const g of MB_G) plRegister({ id: `mb${g[0].toUpperCase()}${g.slice(1)}`, name: `🛒 ${MB_KO[g]}`.slice(0, 30), set: 'moreBuys', ez: '막은 후보가 비용 빼고 남은 만큼만 한 단계씩 풂 (최대 3단계)', own: 'morebuy',
  state: cx => { const m = mbMode(cx.cfg); if (m === 'off') return 'off'; if (mbRest(g, cx.now)) return 'rest'; return m === 'auto' && (+mbState().g?.[g]?.lv || 0) >= 1 ? 'live' : 'shadow'; },
  progress: cx => { const x = mbState().g?.[g] || {}, lv = +x.lv || 0; if (lv >= 3) return null; const P = x.p?.[lv + 1] || {}; void cx; return { n: +P.n || 0, need: MB.minN, d: +P.d || 0, dNeed: MB.minDays, t: fin(+P.t) && P.t !== null ? +P.t : null, tNeed: MB.t, m: fin(+P.m) && P.m !== null ? +P.m : null, mNeed: 0, noEta: 1 }; } });
// 👔 v228.111 승우 매수 늘리기 6가지 (항목마다 한 줄 · 바로 실전 · 최근 15건 손해면 3일 연습)
for (const g of AM_G) plRegister({ id: `am${g}`, name: `👔 ${g} ${AM_KO[g]}`.slice(0, 30), set: 'aceMore', ez: '승우 관망·애매한 매수를 작게 · 손해면 그 항목 3일 연습', own: 'acemore',
  state: cx => { const m = amMode(cx.cfg); if (m === 'off') return 'off'; if (amRest(g, cx.now)) return 'rest'; return m === 'live' ? 'live' : 'shadow'; },
  progress: cx => { let T = []; try { T = (cx.trades() || []).filter(t => String(t?.ai?.am || '') === g && fin(+t.pct)).slice(-AM.itN).map(t => ({ v: +t.pct })); } catch { T = []; } const S = amStat(T); return { n: S.n, need: AM.itN, t: S.t, tNeed: AM.itT, m: S.m, mNeed: 0, noEta: 1 }; } });
// 🛎 v228.x 회의 매수 바닥 (바로 실전 · 최근 8건(5건↑) 합 < −1.5% 면 하루 쉼)
// 🏅 v228.x 압도적 점수 가산점 (바로 실전 · 가산 덕 매수 15건(8건↑) 합 < −1.5% 면 3일 쉼)
plRegister({ id: 'scoreBonus', name: '🏅 압도적 점수 가산점', set: 'scoreBonus', ez: '점수 3.5↑ 합의 기대 +0.3 · 3↑ +0.2 (실측 15줄↑면 그 값) · 손해면 3일 쉼', own: 'scorebonus',
  state: cx => { const p = sbPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { T = sbTrades(cx.trades() || [], cx.cfg?.mode || null, +sbState().from || 0).slice(-SB.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: SB.minN2, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: SB.sumMin, noEta: 1 }; } });
// 🏅 v228.175 고득점 다인 통과 (바로 실전 · 넘겨서 산 최근 15건(8건↑) 합 < 0 이면 3일 쉼)
plRegister({ id: 'dainPass', name: '🏅 고득점 다인 통과', set: 'dainPass', ez: '다인 반대는 크기만 ×0.75·×0.5 · 확인된 결함(악재·얇은 호가·매도벽)만 멈춤 · 손해면 3일 쉼', own: 'dainpass',
  state: cx => { const p = dpPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { T = dpTrades(cx.trades() || [], cx.cfg?.mode || null, +dpState().from || 0).slice(-DPS.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: DPS.minN, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: DPS.sumMin, noEta: 1 }; } });
// 🎯 v228.178 유진 반박 점수 (연습 → 30건·5일·개선 +·t>1.5·고르는 힘 + → 실전 · 실전 최근 20건 나쁘면 3일 연습)
plRegister({ id: 'yjCombo', name: '🧪 유진 1,500가지 시험', set: 'yjCombo', ez: '기술마다 손절·목표·시간·조건 1,500가지 → 앞기간 5개 → 뒷기간 한 번 → 모의 30번 → 실전 절반', own: 'yjcombo', state: cx => cboPhase(cx.cfg), progress: cx => { try { return cboProg(cx.cfg); } catch { return null; } } });
plRegister({ id: 'dynSize', name: '📉 승우 매수 금액 조절', set: 'dynSize', ez: '연속 손실 · 오늘 손실 · 비트코인 흔들림 → ×0.25~×1 (줄이기만 · 6,000원 바닥)', own: 'dynsize', state: cx => (dzOn(cx.cfg) ? 'live' : 'off'), progress: cx => { try { if (!dzOn(cx.cfg)) return null; const R = dzLoad().rows; return { n: R.length, need: 1, m: R.length ? dzSaved(R) : null, noEta: 1 }; } catch { return null; } } });
plRegister({ id: 'jhSplit', name: '✂ 지훈 50% 분할 익절', set: 'jhSplit', ez: '10,500원↑ 산 회의·하준 보유: 첫 목표가에서 반 팔고 나머지는 본절 +0.15% · 추적', own: 'jhsplit', state: cx => (cx.cfg?.jhSplit === 'off' ? 'off' : 'live') });
plRegister({ id: 'exitEv', name: '⚖ 지훈 파는 방법 고르기', set: 'exitEv', ez: '목표가에서 전부 · 절반+본전 손절 · 5분 더 비교 → 20번↑ 확실히 나으면 실전 · 나쁘면 3일 쉼', own: 'exitev', state: cx => { try { return xePhase(cx.cfg, cx.now); } catch { return 'shadow'; } }, progress: cx => { try { return xeProg(cx.cfg, cx.now); } catch { return null; } } });
plRegister({ id: 'reScore', name: '🧭 회의 점수 다시 맞추기', set: 'reScore', ez: '결과와 맞은 직원 점수만 남긴 새 점수 → 같은 횟수로 골라 8일·30번↑ 확실히 나으면 실전 · 나빠지면 되돌림', own: 'rescore', state: cx => sfxPhase(cx.cfg), progress: cx => { try { return sfxProg(cx.cfg); } catch { return null; } } }); // 🧭 v228.202
plRegister({ id: 'riskEase', name: '🛡 리스크팀 기각 줄이기', set: 'riskEase', ez: '태오 찬성 + 타이밍 위험뿐인 기각은 절반 크기까지로 승우에게 · 하루 8번 · 15번 합 손해면 3일 쉼', own: 'riskease', state: cx => (reMode(cx.cfg) === 'off' ? 'off' : reResting() ? 'rest' : 'live') }); // 🛡 v228.199
plRegister({ id: 'meetRep', name: '📑 회의 리포트 · 코드 자습', set: 'meetRep', ez: '누구 말이 맞았나 실제 결과로 채점 → 회의 20번·5일↑ 확실히 맞은 교훈만 바로 실전 회의에 · 틀리기 시작하면 14일 쉼', own: 'meetrep', state: cx => ({ on: 'live', save: 'shadow', off: 'off' })[mrpMode(cx.cfg)], progress: cx => { try { return mrpProg(cx.cfg); } catch { return null; } } });
plRegister({ id: 'yjContra', name: '🎯 유진 반박 점수', set: 'yjContra', ez: '반박 1개 ×0.75 · 2개 ×0.5 · 3개 안 삼 · 2시간 안 익절 뒤 또·손절 0.8%↑', own: 'yjcontra',
  state: cx => { try { return ycProg(cx.cfg, [], cx.now).ph; } catch { return 'shadow'; } },
  progress: cx => { try { const P = ycProg(cx.cfg, cx.trades() || [], cx.now); if (P.ph === 'off') return null; return P.ph === 'live' ? { n: P.n, need: YC.revN, m: P.n ? P.imp : null, mNeed: 0, noEta: 1 } : { n: P.n, need: YC.minN, d: P.days, dNeed: YC.minDays, t: P.t, tNeed: YC.t, m: P.n ? P.imp : null, mNeed: 0, noEta: 1 }; } catch { return null; } } });
plRegister({ id: 'meetFloor', name: '🛎 회의 매수 바닥', set: 'meetFloor', ez: '회의가 90분 못 사면 조심 관문만 넘겨 ×0.3 · 손해면 하루 쉼', own: 'meetfloor',
  state: cx => { const p = mfPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { const from = +mfState().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.mf && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.opened || t.at) || 0) >= from).slice(-MF.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: MF.minN, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: MF.sumMin, noEta: 1 }; } });
// 🌊 v228.x 상승장 회의 기준 완화 (바로 실전 · 최근 15건(8건↑) 합 < −1.5% 면 3일 끔)
plRegister({ id: 'tideBar', name: '🌊 상승장 회의 기준 완화', set: 'tideBar', ez: '시장 같이 오르면 회의 기준 −0.5 · 이걸로만 넘어 산 것 ×0.5 · 손해면 3일 끔', own: 'tidebar',
  state: cx => { const p = tdPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { const from = +tdState().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.td && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.opened || t.at) || 0) >= from).slice(-TD.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: TD.minN, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: TD.sumMin, noEta: 1 }; } });
// 💪 v228.x 압도적 합의 매수 (바로 실전 · 최근 10건(5건↑) 합 < 0 이면 3일 쉼) · 🤝 합의 바탕 크기별 (켬/끔)
plRegister({ id: 'strongBuy', name: '💪 압도적 합의 매수', set: 'strongBuy', ez: '사요 4↑·안 사요 1↓·4점↑ 이면 다인 관망이어도 ×1 · 손해면 3일 쉼', own: 'strong4',
  state: cx => { const p = s4Phase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { const from = +s4State().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.s4 && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.opened || t.at) || 0) >= from).slice(-S4.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: S4.minN, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: 0, noEta: 1 }; } });
plRegister({ id: 'baseBySize', name: '🤝 합의 바탕 크기별', set: 'baseBySize', ez: '합의 바탕을 대형·그 외 따로 (20줄 모자라면 절반)', own: 'cnbase',
  state: cx => (cbMode(cx.cfg) === 'off' ? 'off' : 'live'), progress: null });
// 🔓 v228.x 바탕 출처별 · 승우엔 바탕 숨김 (켬/끔 · 바로 실전)
plRegister({ id: 'baseBySrc', name: '🤝 합의 바탕 출처별', set: 'baseBySrc', ez: '바탕을 자리 출처별 30일 결과로 (20줄 모자라면 크기별)', own: 'cnbase',
  state: cx => (cbSrcMode(cx.cfg) === 'off' ? 'off' : 'live'), progress: null });
plRegister({ id: 'hideBase', name: '🙈 승우에겐 바탕 숨김', set: 'hideBase', ez: 'AI 에게는 직원 몫 합만 · 관문은 전체 기대 그대로', own: 'consensus',
  state: cx => (cx.cfg?.hideBase === 'off' ? 'off' : 'live'), progress: null });
// 🔓 v228.x B안 ⚖ · ⏱ · ⚡ (그림자 → 15건↑ 평균+ t>1 · 또는 48시간 10건↑ 평균+ → 실전 · 15건 합 < −1.5% 면 그림자로) · 🚩 정찰 청산 (켬/끔)
for (const [k, id, name, ez] of [['w', 'wMeet', '⚖ 가중 회의 점수', '직원 무게 합 W → ×1·×0.5·×0.3 구제 매수'], ['o', 'oppCost', '⏱ 기회비용', '60분 못 사면 정찰 문턱 −0.025 (바닥 0.38)'], ['s', 'scalpCrit', '⚡ 스캘핑 기준', '확신도 📊 칸을 1·5분 짧은 칸으로']]) {
  plRegister({ id, name, set: id, ez, own: 'abmeet',
    state: cx => { const p = abPhase(cx.cfg, k); return p === 'off' ? 'off' : p === 'live' || p === 'scout' ? 'live' : 'shadow'; }, // 🚩 정찰 실전 = 실전 (×0.3)
    progress: cx => { try { const P = abState().p?.[k] || {}; const S = abPhase(cx.cfg, k) === 'scout' ? abStat(scLive(cx.trades?.() || [], k, cx.cfg?.mode || 'dry', +P.sa || 0)) : abStat(shadowVals(abRows(), k, +P.from || 0)); return { n: S.n, need: AB.proofN, m: S.m, mNeed: 0, t: S.t, tNeed: AB.proofT, noEta: 1 }; } catch { return null; } } });
}
// 🔎 v228.x 후보 고르기 고침 (그림자 → 같은 스캔 고친 쪽 − 예전 쪽 30분 40스캔↑ + · t>1 또는 48시간 25스캔↑ + → 실전 · 최근 40스캔 − 면 그림자로) · 🛡 장면 예측 거꾸로 구간 막기 (켬/끔)
plRegister({ id: 'candFix', name: '🔎 후보 고르기 고침', set: 'candFix', ez: '돌파 가점은 성적 + 일 때만 · 이미 오른 코인 감점', own: 'candscene',
  state: cx => cfPhase(cx.cfg),
  progress: cx => { try { const st = cfState(), S = cfStat(cfDiffs().filter(x => x.at >= cfFrom(cx.cfg, st)).map(x => x.d)); return { n: S.n, need: CF.proofN, m: S.m, mNeed: 0, t: S.t, tNeed: CF.proofT, noEta: 1 }; } catch { return null; } } });
plRegister({ id: 'sceneGuard', name: '🛡 장면 예측 거꾸로 구간 막기', set: 'sceneGuard', ez: '안 맞는 예측 구간은 점수·순위·크기를 안 올림', own: 'candscene',
  state: cx => (csgMode(cx.cfg) === 'off' ? 'off' : 'live'), progress: null });
// 🚧 v228.x 흔들림 거르기 (바로 실전 · 35%↑ 칸 실제 < 30% 면 3일 쉼) · 📈 장면 기대 수익 예측 (그림자 → 맨 위 칸 40건↑ + · t>1 → 실전 · 최근 40건 − 면 그림자로)
plRegister({ id: 'shakeGate', name: '🚧 흔들림 거르기', set: 'shakeGate', ez: '20분 안 손절 확률 35%↑ 후보는 회의 안 올림 · 안 맞으면 3일 쉼', own: 'siwanup',
  state: cx => { const p = shPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: () => { try { const c = shCal(undefined, +shState().ck || 0); return { n: c.n, need: SH.minN, m: c.real, mNeed: SH.floor, noEta: 1 }; } catch { return null; } } });
plRegister({ id: 'sceneEv', name: '📈 장면 기대 수익 예측', set: 'sceneEv', ez: '최근일수록 무겁게 · 칸 순서 맞고 맨 위 칸 + 면 승률 대신 장면 신호', own: 'siwanup',
  state: cx => evPhase(cx.cfg),
  progress: () => { try { const b = evTop(); return { n: b?.n || 0, need: EV.proofN, m: b?.real ?? null, mNeed: 0, t: b?.t ?? null, tNeed: EV.proofT, noEta: 1 }; } catch { return null; } } });
// ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 (바로 실전 · 최근 10건(5건↑) 합 < 0 이면 3일 쉼)
for (const [id, name, ez, ph, st, tag, N] of [['wFloor', '⚖ 직원 무게 바닥', '점수판 무게 ×0.7 아래면 ×0.7 (학습 값 그대로)', wfPhase, wfState, 'wf', WF], ['devil', '🗣 사는 쪽 의견', '승우 관망 · 기준 − 1 위 → Haiku 근거 → 다시 · 사면 ×0.5', dvPhase, dvState, 'dv', DV]]) {
  plRegister({ id, name, set: id, ez, own: 'wfloor',
    state: cx => { const p = ph(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
    progress: cx => { let T = []; try { const from = +st().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.[tag] && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.opened || t.at) || 0) >= from).slice(-N.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: N.minN, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: 0, noEta: 1 }; } });
}
// 👯 v228.x 한 회의에서 2개 사기 (바로 실전 · 2번째 매수 최근 15건(8건↑) 합 < −1.5% → 3일 쉼)
plRegister({ id: 'meetTwo', name: '👯 한 회의에서 2개 사기', set: 'meetTwo', ez: '1번째 뒤 다른 테마 승우 통과 코인 하나 더 ×0.5 · 하루 12번', own: 'meettwo',
  state: cx => { const p = mtPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { try { const L = mtLast(mtState(), cx.trades() || [], cx.cfg?.mode || 'dry'); return { n: L.n, need: MT.minN, m: L.s, mNeed: MT.cut, noEta: 1 }; } catch { return null; } } });
// 🔥🪙 v228.x 승우 공격 성향 · 애매하면 작게 사기 (바로 실전 · ↩ 최근 15건(8↑) 합 < −1.5% → 3일 쉼)
plRegister({ id: 'aceAggr', name: '🔥 승우 공격 성향', set: 'aceAggr', ez: '관망도 비용 · 확신 기준 50 · 이유 없는 관망은 작게 사기 ×0.3', own: 'aceaggr',
  state: cx => (agMode(cx.cfg) === 'off' ? 'off' : agRestLeft(cx.now) ? 'rest' : 'live'), // ↩ 쉬는 중 → 'rest'
  progress: cx => { let T = []; try { T = agRecent(cx.cfg || {}, cx.trades() || [], cx.now || Date.now(), agState().from); } catch { T = []; } const s = T.reduce((a, b) => a + b, 0); return { n: T.length, need: AG.n, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: 0, noEta: 1 }; } });
// 🧪📈 v228.x 승우 지난 실수 · 확신도 자동 (바로 실전 · 기록만 보여 줌)
plRegister({ id: 'aceMiss', name: '🧪 승우 지난 실수', set: 'aceMiss', ez: '최근 3일 관망 30분 ±1%↑ 최대 3줄을 승우 자료 끝에', own: 'acelearn',
  state: cx => (alMissMode(cx.cfg) === 'off' ? 'off' : 'live'),
  progress: cx => { let n = 0; try { const t = alMissBlock(cx.cfg, cx.now); n = t ? t.split('\n').length : 0; } catch { n = 0; } return { n, need: 3, m: null, noEta: 1 }; } });
plRegister({ id: 'aceTune', name: '📈 승우 확신도 자동', set: 'aceTune', ez: `하루 한 번 · 관망이 더 나으면 −${AL.step} (${AL.lo}) · 산 것 손해면 +${AL.step} (${AL.hi})`, own: 'acelearn',
  state: cx => (alTuneMode(cx.cfg) === 'off' ? 'off' : alTuneOn(cx.cfg) ? 'live' : 'rest'),
  progress: cx => { let c = null; try { c = alState().chk; } catch { c = null; } const ok = Array.isArray(c); return { n: ok ? +c[1] || 0 : 0, need: AL.hN, m: ok && Number.isFinite(+c[2]) && c[2] != null ? +c[2] : null, mNeed: AL.hMin, noEta: 1 }; } });
// ⚖ v228.x 직원 점수 영점 (바로 실전 · 영점 덕분에만 산 거래 최근 10건(5건↑) 합 < 0 → 3일 쉼)
plRegister({ id: 'scoreCenter', name: '⚖ 직원 점수 영점', set: 'scoreCenter', ez: '직원마다 3일 점수 평균을 0 으로 (±2) · 기록·EV 는 원래 점수', own: 'scorezc',
  state: cx => { const p = zcPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { const from = +zcState().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.zc && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.opened || t.at) || 0) >= from).slice(-ZC.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: ZC.minN2, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: 0, noEta: 1 }; } });
// 🎯 v228.x 신호 후보 (바로 실전 · 신호 후보 30분 최근 60줄(30↑) 평균 < 다른 후보 − 0.1%p → 3일 쉼)
plRegister({ id: 'sigCand', name: '🎯 신호 후보', set: 'sigCand', ez: '10분 안 유진·🔥·스퀴즈·눌림 코인에 회의 후보 최대 4자리', own: 'sigcand',
  state: cx => { const p = scPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: () => { try { const C = scCmp(undefined, +scState().from || 0); return { n: C.n, need: SC.minN, m: C.m != null && C.o != null ? Math.round((C.m - C.o) * 1000) / 1000 : null, mNeed: -SC.gap, noEta: 1 }; } catch { return null; } } });
// 🎯 v228.x 유진 단골 10 (바로 실전 · 단골 거래 최근 15건(8건↑) 합 < 0 · 평균이 그 외 유진보다 0.1%p↓ 면 3일 쉼)
plRegister({ id: 'dangol', name: '🎯 유진 단골 10', set: 'dangol', ez: '30일 n 15↑·평균+ 코인 10개 → 회의 앞으로 · 코인 맞춤 손절·눌림', own: 'dangol',
  state: cx => { const p = dgPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { const from = +dgState().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.dg && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.opened || t.at) || 0) >= from).slice(-DG.last); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: DG.lastMin, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: 0, noEta: 1 }; } });
// 🎯 v228.x 유진 신호 빨리 실전 (15묶음·코인 4·t>1 · 빨리 연 종류는 최근 15번 손해면 3일 그림자) · 목표 ≥ 손절 (바로 실전 · 켬/끔)
plRegister({ id: 'famFast', name: '🎯 유진 신호 빨리 실전', set: 'famFast', ez: '종류 15묶음·코인 4개·t>1 이면 실전 · 손해면 3일 그림자', own: 'deskfam',
  state: cx => (cx.cfg?.famFast === 'off' || cx.cfg?.deskFam === 'off' ? 'off' : 'live'), progress: null });
plRegister({ id: 'tkTgSl', name: '🎯 유진 기술 목표 ≥ 손절', set: 'tkTgSl', ez: '목표 < 손절이면 손절 좁힘 (0.5%·왕복×2 아래 안 됨) · 안 되면 안 삼', own: 'tktgsl',
  state: cx => (cx.cfg?.tkTgSl === 'off' ? 'off' : 'live'), progress: null });
plRegister({ id: 'scoutExit', name: '🚩 정찰 청산', set: 'scoutExit', ez: '정찰 매수 25분 · 손절 0.5~0.8% · +0.4% 본전', own: 'abmeet',
  state: cx => (sxMode(cx.cfg) === 'off' ? 'off' : 'live'), progress: null });
// ⏳⏳ v228.137 같은 코인 작전 겹치면 ×1.5 (바로 실전 · 최근 10건(5건↑) 합 < 0 이면 3일 쉼)
plRegister({ id: 'dupWait', name: '⏳⏳ 작전 겹치면 ×1.5', set: 'dupWait', ez: '같은 코인 작전이 두 회의에서 겹치면 ×1.5 · 손해면 3일 쉼', own: 'dupwait',
  state: cx => { const p = dwPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
  progress: cx => { let T = []; try { const from = +dwState().from || 0, tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.dwx && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.at) || 0) >= from).slice(-DWX.n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, need: DWX.minN, m: T.length ? Math.round(s * 100) / 100 : null, mNeed: 0, noEta: 1 }; } });
// 👔 v228.x 회의 매수 늘리기 3가지 (바로 실전 · ①② 최근 거래 합 < 0 이면 3일 쉼 · ③ 켬/끔)
{
  const m3T = (cx, key, n, from) => { let T = []; try { const tm = cx.cfg?.mode; T = (cx.trades() || []).filter(t => t?.ai?.[key] && fin(+t.pct) && (!tm || (t.mode || 'dry') === tm) && (Date.parse(t.at) || 0) >= from).slice(-n); } catch { T = []; } const s = T.reduce((a, t) => a + +t.pct, 0); return { n: T.length, m: T.length ? Math.round(s * 100) / 100 : null }; };
  plRegister({ id: 'dainSoft', name: '📝 다인 약한 관망 ×0.5', set: 'dainSoft', ez: '다인 관망 이유가 짧은 흐름뿐이면 승우에게 · 사면 ×0.5 · 손해면 3일 쉼', own: 'meet3',
    state: cx => { const p = dsPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
    progress: cx => { const r = m3T(cx, 'dw5', M3.n1, +m3State().a?.from || 0); return { n: r.n, need: M3.min1, m: r.m, mNeed: 0, noEta: 1 }; } });
  plRegister({ id: 'waitReal', name: '🎯 작전 현실화', set: 'waitReal', ez: '먼 돌파 작전을 30분 움직임 안으로 당김 · 손해면 3일 원래 규칙', own: 'meet3',
    state: cx => { const p = wrPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; },
    progress: cx => { const r = m3T(cx, 'wr', M3.n2, +m3State().b?.from || 0); return { n: r.n, need: M3.min2, m: r.m, mNeed: 0, noEta: 1 }; } });
  plRegister({ id: 'yjSeat', name: '🎯→👔 유진 신호 회의 자리', set: 'yjSeat', ez: '10분 안 유진 신호·🔥 집중 코인에게 AI 자리 1~2개 (자리 수 그대로)', own: 'meet3',
    state: cx => (yjPhase(cx.cfg) === 'off' ? 'off' : 'live'), progress: null });
}
// 🪑 v228.x 보통 AI 자리 → 증명된 출처로 (실전 · 바꾼 자리가 보통보다 나쁘면 3일 끔)
plRegister({ id: 'seatSwap', name: '🪑 보통 자리 바꾸기', set: 'seatSwap', ez: '보통 AI 자리를 60분 성적이 나은 출처 후보로 · 나쁘면 3일 끔', own: 'seatq',
  state: cx => { const p = sqPhase(cx.cfg, cx.now); return p === 'off' ? 'off' : p === 'rest' ? 'rest' : 'live'; }, progress: null });
// 🛡 v228.99 리스크팀 규칙 공부 (풀 수 있는 판단 규칙마다 한 줄 · rlProof 그대로 · 같은 기준)
for (const c of RL_SOFT) plRegister({ id: RL_ID[c], name: `🛡 '${rlKo(c)}' 완화`, set: 'riskLearn', ez: '이 규칙 하나로만 막은 코인이 잘 됐으면 아슬로만', own: 'risklearn',
  state: cx => { const m = rlMode(cx.cfg); if (m === 'off') return 'off'; const p = rlPhase(c, cx.now); return p === 'live' && m === 'auto' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
  progress: cx => {
    const rows = hbRows(), since = +rlState()[c]?.since || 0, P = rlProof(rows, c, since, rlBase(rows, since, boughtAvg(cx.trades(), cx.cfg.mode, cx.now).m));
    return { n: P.n, need: RL.minN, d: P.days, dNeed: RL.minDays, t: P.t, tNeed: RL.t, m: P.m, mNeed: Math.max(0, fin(+P.base) ? +P.base : 0), n24: rlProof(rows.filter(r => cx.now - r.at <= DAY), c, since).n };
  } });
// 🔓 노이즈 손절 위험 풀기 (noiseRelOf · 🌏 바이낸스 선행)
plRegister({ id: 'noiseRel', name: '🔓 노이즈 기준 풀기', set: '', ez: '노이즈로만 막힌 신호가 비용 빼고 남으면 풂',
  state: cx => (cx.cfg.upGate === false ? 'off' : noiseRelOf(cx.ug(), rtOf(cx.cfg), 'binance')?.on ? 'live' : 'shadow'),
  progress: cx => {
    const L = cx.ug(), rt = rtOf(cx.cfg), x = noiseRelOf(L, rt, 'binance'); if (!x) return null;
    return { n: x.n, need: NREL.minN, m: x.avg, mNeed: NREL.avgMin, n24: noiseRelOf(L.filter(e => cx.now - e.at <= DAY), rt, 'binance')?.n || 0 };
  } });
function rtOf(cfg) { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; }
// 🪝 추격 매수 대기 (chaseTune 짝 · 쉼 기록)
plRegister({ id: 'chaseWait', name: '🪝 추격 매수 대기', set: 'chaseWait', ez: '많이 오른 뒤엔 조금 아래서 5분 기다림',
  state: cx => { if (cx.cfg.chaseWait === false || cx.cfg.mode === 'hand') return 'off'; if (+load('chaseOff', {})?.until > cx.now) return 'rest'; return chaseGate(cx.cfg, cx.now, { preds: cx.preds(), ts: cx.trades() }).on ? 'live' : 'shadow'; },
  progress: cx => { const L = chaseLog(), t = chaseTune(L); return { n: t.n, need: CHASE.minN, m: t.best ? r2(t.best.avg) : null, n24: chaseTune(L.filter(e => cx.now - e.at <= DAY)).n }; } });
// 🛟 정직한 본전선 BE+ (bePlusPairs · 저장 상태)
plRegister({ id: 'bePlus', name: '🛟 본전 보호 BE+', set: 'bePlus', ez: '본전선을 비용만큼 올려 둠', offKo: '✋ 꺼짐 (증명 실패)', // ✋ v228.x 연구실 회의: 이미 스스로 증명 실패 → 기본 끔 (⚙ 에서 다시 켤 수 있음)
  state: cx => { if (cx.cfg.bePlus === false) return 'off'; if (+load('bePlusOff', {})?.until > cx.now) return 'rest'; return load('bePlusSt', {})?.on ? 'live' : 'shadow'; },
  progress: () => ({ n: bePlusPairs(beSims()).length, need: BEP.minN }) });
// 🤝 민재·재윤·헌재 해석 (mxEvidence · 직원마다 한 줄)
for (const who of MX_WHO) {
  plRegister({ id: `mixA${who.slice(0, 1)}`, name: `🤝 ${MX_KO[who]} 해석`, set: 'mixA', ez: 'Haiku 해석이 코드 점수보다 나은가 (같은 회의 짝)',
    state: cx => { const m = mxMode(cx.cfg); if (m === 'off' || mtOn(cx.cfg)) return 'off'; const p = mxPhase(who, cx.now); return p === 'live' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
    progress: cx => { const s = mxState()[who] || {}, ev = mxEvidence(who, cx.preds(), { from: fin(+s.from) ? +s.from : 0 }); return { n: ev.n, need: MXA.minN, d: ev.blocks, dNeed: MXA.minB, u: '2시간 칸', t: ev.t, tNeed: MXA.t, m: ev.mean }; } });
}
// 🤝 v228.100 합의·재정리 (mrEvidence · 직원마다 한 줄 · 🤝 해석이 꺼지면 같이 꺼짐)
for (const who of MX_WHO) {
  plRegister({ id: `mixRe${who.slice(0, 1)}`, name: `🤝 ${MX_KO[who]} 합의·재정리`, set: 'mixRe', ez: '같으면 더 믿고 엇갈리면 다시 정리 · 바로 실전이면 실전(증명 없이 · 자동 복귀 n/12)',
    state: cx => { if (mrMode(cx.cfg) === 'off' || mxMode(cx.cfg) === 'off' || mtOn(cx.cfg)) return 'off'; const p = mrPh(cx.cfg, who, cx.now); return p === 'live' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
    progress: cx => { const st = mrState(), s = st[who] || {};
      if (mrFree(cx.cfg, who, st)) { const ev = fin(+s.la) ? mrEvidence(who, cx.preds(), { from: +s.la, last: MRE.revLast }) : { n: 0, blocks: 0, t: null, mean: null }; return { n: Math.min(ev.n, MRE.fastN), need: MRE.fastN, t: ev.t, m: ev.mean, noEta: true }; } // ✅ v228.106 실전(증명 없이 · 자동 복귀 n/12)
      const ev = mrEvidence(who, cx.preds(), { from: fin(+s.from) ? +s.from : 0 }); return { n: ev.n, need: MRE.minN, d: ev.blocks, dNeed: MRE.minB, u: '2시간 칸', t: ev.t, tNeed: MRE.t, m: ev.mean }; } });
}
// 📌 v228.125 연구소 메모 (메모마다 그림자 → 🧮 심판 → 실전 · 가장 앞선 그림자 메모의 맞은 n · t)
plRegister({ id: 'labMemo', name: '📌 연구소 메모', set: 'labMemo', ez: '연구 회의 메모로 유진 크기·승우 한 줄',
  state: cx => { if (lmoMode(cx.cfg) === 'off') return 'off'; const m = lmoLoad().mem.filter(x => x.ph !== 'off'); return m.some(x => x.ph === 'live' || x.ph === 'ok') ? 'live' : 'shadow'; },
  progress: cx => { const b = lmoLoad().mem.filter(x => x.ph === 'shadow' && x.cond).sort((p, q) => (+q.e?.[0] || 0) - (+p.e?.[0] || 0))[0]; return { n: +b?.e?.[0] || 0, need: LMO.nProof, t: b?.e?.[2] ?? null, tNeed: LMO.tProof, m: b?.e?.[1] ?? null }; } });
// 📍 태윤 손절 위치 (tyProof 가장 나은 칸)
plRegister({ id: 'labTy', name: '📍 태윤 손절 위치', set: 'labTy', ez: '손절선을 지지선 아래로 조금 옮겨 봄',
  state: cx => { const s = tyStage(cx.cfg, tyLoad(), cx.now).stage; return s === 'off' ? 'off' : s === 'rev' ? 'rest' : s === 'live' ? 'live' : 'shadow'; },
  progress: cx => { const b = tyStage(cx.cfg, tyLoad(), cx.now).pr.best || {}; return { n: +b.n || 0, need: TY.minN, t: b.t, tNeed: TY.tMin, m: b.mean }; } });
// 📰 뉴스 종류 맞춤 · 🧭 상황별 가중치 (회의 1등 짝 pairT)
const pairLane = (id, name, set, ez, mode, state, proof, N) => plRegister({ id, name, set, ez,
  state: cx => { if (mode(cx.cfg) === 'off') return 'off'; const s = state(); return s.ph === 'act' ? 'live' : s.ph === 'rest' && +s.until > cx.now ? 'rest' : 'shadow'; },
  progress: cx => { const P = proof(cx.preds(), state().from || 0); return { n: P.n, need: N.proofN, t: P.t, tNeed: N.proofT ?? NC.proofT, m: P.d }; } });
pairLane('newsCal', '📰 뉴스 종류 맞춤', 'newsCal', '뉴스 종류마다 점수 무게를 맞춤', ncMode, ncState, ncProof, NC);
pairLane('regimeW', '🧭 상황별 가중치', 'regimeW', '시장 상황마다 직원 점수 무게를 바꿈', rgMode, rgState, rgProof, RG);
// ⏳ 승우 조건부 승인 (acProof)
plRegister({ id: 'aceCond', name: '⏳ 승우 조건부 승인', set: 'aceCond', ez: '기각 때 조건 하나를 5분 지켜봄',
  state: cx => { if (acMode(cx.cfg) === 'off') return 'off'; const s = acState(); return s.ph === 'live' ? 'live' : s.ph === 'rest' ? 'rest' : 'shadow'; },
  progress: cx => { const L = acLog(), P = acProof(L, cx.preds()); return { n: P.n, need: AC.minMet, t: P.t, tNeed: AC.t, m: P.mean, n24: n24Of(L.filter(e => !e.live && fin(e.x1)), cx.now) }; } });
// 🔒 유진 이익 잠금 · 🎯 목표가 미리 걸기 (그 길이 저장한 마지막 확인 st.last · ⏩ 조정된 기준)
const lastLane = (id, name, set, ez, modeOf, ld, P, rk) => plRegister({ id, name, set, ez,
  state: cx => { if (modeOf(cx.cfg) === 'off') return 'off'; const S = ld().st || {}; return S.live ? 'live' : +S.offUntil > cx.now ? 'rest' : 'shadow'; },
  progress: cx => { const L = ld().st?.last || {}, a = rk ? replayAdj(rk, cx.now) : undefined; return { n: +L.n || 0, need: rk ? rpMinN(P.proofN, a) : P.proofN, t: L.t, tNeed: rk ? rpT(P.tMin, a) : P.tMin, m: L.mean }; } });
lastLane('deskLock', '🔒 유진 이익 잠금', 'deskLock', '목표 가까이 가면 이익 일부를 잠금', dlModeOf, dlLoad, DL, 'deskLock');
lastLane('tpLimit', '🎯 목표가 미리 걸기', 'tpLimit', '목표가에 매도 주문을 미리 걸어 둠', tpModeOf, tpLoad, TPL, '');
// 🛑 유진 신호별 손절 (ysProof)
plRegister({ id: 'yjStop', name: '🛑 유진 신호별 손절', set: 'yjStop', ez: '신호 종류마다 손절 폭을 배움',
  state: cx => { if (yjStopOf(cx.cfg) === 'off') return 'off'; const S = ysLoad().st || {}; return S.off && +S.off.until > cx.now ? 'rest' : S.on ? 'live' : 'shadow'; },
  progress: () => { const p = ysProof(ysLoad().rows); return { n: p.n, need: YS.proofN, t: p.t, tNeed: YS.tMin, m: p.m }; } });
// 📉 유진 상황별 신호 (상태만: 줄은 데스크 안에만 있음)
plRegister({ id: 'deskRg', name: '📉 유진 상황별 신호', set: 'deskRg', ez: '시장 상황이 나쁠 때 신호를 쉬거나 반만',
  state: cx => { if (drMode(cx.cfg) === 'off') return 'off'; const s = drState(); return s.ph === 'act' ? (+s.until > cx.now ? 'rest' : 'live') : s.ph === 'rest' && +s.until > cx.now ? 'rest' : 'shadow'; } });
// 🧠 다인 Haiku 계획 (dhStats · AI 표본)
plRegister({ id: 'dainHk', name: '🧠 다인 Haiku 계획', set: 'dainHk', ez: 'Haiku 계획이 코드 계획보다 나은가',
  state: cx => { const m = dhMode(cx.cfg); if (m === 'off' || m === 'ai') return 'off'; if (m === 'on') return 'live'; const p = dhPhase(dhState(), cx.now); return p === 'promoted' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
  progress: () => { const g = dhStats(dhLog(), { from: dhState().from || 0 }); return { n: g.n, need: DH.minPairs, m: fin(g.h) && fin(g.c) ? r2(g.h - g.c) : null, noEta: 1 }; } }); // 다른 쌍 55% 이김 조건은 개수로 어림 못 함 → 예상일 안 냄
// 🤝 v228.102 다인 코드+하이쿠 같이 (섞은 계획 vs 지금 실전 계획 · 같은 채점)
plRegister({ id: 'dainMix', name: '🤝 다인 코드+하이쿠 같이', set: 'dainMix', ez: '비슷하면 중간값 · 다르면 다시 정리가 더 나은가',
  state: cx => { const m = dxMode(cx.cfg); if (m === 'off') return 'off'; const p = dxPhase(dxState(), cx.now); return p === 'live' && m === 'auto' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
  progress: cx => { const g = dxStats(dhLog(), { from: dxState().from || 0, base: dxBase(cx.cfg, cx.now) }); return { n: g.n, need: DX.minPairs, t: g.t, tNeed: DX.t, m: fin(g.x) && fin(g.b) ? r2(g.x - g.b) : null, noEta: 1 }; } });
// ⏳ 타임머신 · ⏳ 지훈 팔기 전 타임머신 (그 길이 저장한 마지막 확인 chk)
plRegister({ id: 'tmMode', name: '⏳ 타임머신', set: 'tmMode', ez: '사기 전 30분 뒤를 1000번 굴려 봄',
  state: cx => { const m = tmModeOf(cx.cfg); if (m === 'off') return 'off'; if (m === 'act') return 'live'; return tmSt()[mdOf(cx.cfg)]?.on ? 'live' : 'shadow'; },
  progress: cx => { const c = tmSt()[mdOf(cx.cfg)]?.chk || {}; return { n: +c.n || 0, need: TMG.minN, t: c.neg?.t ?? null, tNeed: -TMG.tNeg, dir: -1 }; } }); // 기대 − 거래 t < −1 도 봄
plRegister({ id: 'jhTm', name: '⏳ 지훈 팔기 전 타임머신', set: 'jhTm', ez: '매도 회의 전 15분 뒤를 굴려 봄',
  state: cx => { const m = jhModeOf(cx.cfg); if (m === 'off') return 'off'; const s = jhSt()[mdOf(cx.cfg)] || {}; return s.on ? 'live' : +s.offUntil > cx.now ? 'rest' : 'shadow'; },
  progress: cx => { const c = jhSt()[mdOf(cx.cfg)]?.chk || {}; return { n: +c.n || 0, need: JH.minN, t: c.t ?? null, tNeed: JH.tMin, m: c.m ?? null }; } });
// 🔗 비트코인 따라잡기 (blProof · 묶음 t)
plRegister({ id: 'btcLead', name: '🔗 비트코인 따라잡기', set: 'btcLead', ez: 'BTC 급등 뒤 늦게 따라오는 코인',
  state: cx => { const s = blStage(cx.cfg, blLoad(), cx.now); return s === 'off' ? 'off' : s === 'rest' ? 'rest' : s === 'live' ? 'live' : 'shadow'; },
  progress: cx => { const rows = blLoad().rows || [], p = blProof(rows); return { n: p.n, need: BL.proofN, t: p.t, tNeed: BL.tMin, m: p.mean, n24: n24Of(rows.filter(r => fin(r?.net)), cx.now, r => r.ev ?? r.at) }; } });
// 📏 지훈 학습 목표가 (🎯 목표가 작업의 길 · 읽기만) · 📐✅📈 추세선 묶음 (shprune 줄 그대로)
const rowLane = (id, name, set, ez, get, own = '') => plRegister({ id, name, set, ez, own,
  state: cx => { const r = get(cx); return !r ? 'shadow' : r.state === 'off' ? 'off' : r.state === 'open' ? 'live' : 'shadow'; },
  progress: cx => { const r = get(cx), e = r?.ev; return e && e.minN > 0 ? { n: +e.n || 0, need: +e.minN, m: e.mean } : null; } });
rowLane('mfeTgt', '📏 지훈 학습 목표가', 'mfeTgt', '길마다 목표가를 배움', cx => mfeRow(cx.cfg), 'tgt');
// 💪 혼자 강한 코인 AI 자리 · 유진 강한 코인 완화 (strong.js 증명 함수 그대로 · 같은 줄 · 같은 기준)
const sgOf = (w, cx) => { const m = sgMode(cx.cfg, w); if (m === 'off') return 'off'; if (m === 'on') return 'live'; const p = sgPhase(cx.now, sgState(w)); return p === 'live' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; };
const sgPr = (w, cx) => {
  const rows = sgRows(), since = +sgState(w).since || 0, base = w === 'pick' ? undefined : deskAvg(cx.trades(), cx.cfg.mode, cx.now).m;
  const P = w === 'pick' ? sgProofB(rows, since) : sgProofD(rows, since, base), day = rows.filter(r => cx.now - r.at <= DAY);
  const n24 = (w === 'pick' ? sgProofB(day, since, P.base) : sgProofD(day, since, base)).n;
  return { n: P.n, need: SGP.minN, d: P.days, dNeed: SGP.minDays, t: P.t, tNeed: SGP.t, m: P.m, mNeed: Math.max(0, fin(+P.base) ? +P.base : 0), n24 };
};
plRegister({ id: 'strongPick', name: '💪 강한 코인 AI 자리', set: 'strongPick', ez: '혼자 강한 순서로 AI 자리 고르기', own: 'strong', state: cx => sgOf('pick', cx), progress: cx => sgPr('pick', cx) });
plRegister({ id: 'deskStrong', name: '💪 유진 강한 코인 완화', set: 'deskStrong', ez: 'BTC 5분만 막힌 강한 코인 사 봄', own: 'strong', state: cx => sgOf('desk', cx), progress: cx => sgPr('desk', cx) });
// 🎯 목표가 맞추기 (tgtfit.js 증명 함수 그대로)
plRegister({ id: 'tgtFit', name: '🎯 목표가 맞추기', set: 'tgtFit', ez: '실제 오름 폭에 맞춘 목표가', own: 'tgt',
  state: cx => { const m = tfMode(cx.cfg); if (m === 'off') return 'off'; if (m === 'on') return 'live'; const p = tfPhase(tfLoad().st, cx.now); return p === 'live' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
  progress: cx => {
    const v = tfLoad(), since = +v.st?.since || 0, P = tfProof(v.rows, since);
    return { n: P.n, need: TF.minN, d: P.days, dNeed: TF.minDays, t: P.t, tNeed: TF.t, m: P.m, mNeed: 0, n24: tfProof(v.rows.filter(r => cx.now - r.at <= DAY), since).n };
  } });
// 📐 학습 공식 다른 직원에게도 (learnmore.js 저장 상태 그대로 · 직원마다 한 줄 · 다시 계산 안 함)
for (const w of LM_WHO) {
  plRegister({ id: `learnMore${LM_AB[w]}`, name: `📐 ${LM_KO[w]} 학습 공식`, set: 'learnMore', ez: '코드 점수를 배운 무게로 (시험 → 새 회의 확인 → 실전)',
    state: cx => { const m = lmMode(cx.cfg); if (m === 'off') return 'off'; const st = lmState()[w]?.step; return st === 'on' || st === 'kept' ? 'live' : 'shadow'; },
    progress: cx => {
      if (lmMode(cx.cfg) === 'off') return null;
      const s = lmState()[w] || {}; if (s.step === 'on' || s.step === 'kept') return null;
      if (s.step === 'cand') return { n: +s.cn || 0, need: TL.confM, d: +s.cb || 0, dNeed: TL.minB, u: '2시간 칸', noEta: 1 };
      return { n: +s.n || 0, need: TL.minN, t: fin(+s.t) && s.t !== null ? +s.t : null, tNeed: TL.z, noEta: 1 };
    } });
}
// 📋 장치 줄 learnMore 는 직원 줄 3개로 나눴으니 묶음 상태만 (실전 직원이 하나라도 있으면 실전)
plRegister({ id: 'learnMore', name: '📐 학습 공식 다른 직원에게도', set: 'learnMore', ez: '재윤·헌재·하준 코드 점수도 배운 무게로',
  state: cx => (lmMode(cx.cfg) === 'off' ? 'off' : LM_WHO.some(w => ['on', 'kept'].includes(lmState()[w]?.step)) ? 'live' : 'shadow') });
// ⚖️ 직원 무게 합계 유지 (되돌림 점검만 · 증명 길이 아니라 상태만: 켬 · 쉬는 중 · 꺼짐)
plRegister({ id: 'wgtKeep', name: '⚖️ 직원 무게 합계 유지', set: 'wgtKeep', ez: '깎인 직원 몫을 다른 직원에게 (합계 그대로 · 나쁘면 3일 되돌림)',
  state: cx => { const m = wkMode(cx.cfg); if (m === 'off') return 'off'; if (m === 'on') return 'on'; return wkRest(cx.now, wkState()) ? 'rest' : 'live'; } });
// 📉 v228.98 기준 점수 반만 내리기 (되돌림 점검만 · 상태만)
plRegister({ id: 'barLow', name: '📉 기준 점수 반만 내리기', set: 'barLow', ez: '매수 기준 0.75·1.25·1.75 (나쁘면 3일 예전 기준)',
  state: cx => { const m = barLowMode(cx.cfg); if (m === 'off') return 'off'; if (m === 'on') return 'on'; return barLowRest(cx.now, barLowState()) ? 'rest' : 'live'; } });
// 🚪 v228.97 회의 막힘 풀기 (되돌림 점검만 · 켬 · 쉬는 중 · 꺼짐)
plRegister({ id: 'meetUnblock', name: '🚪 회의 막힘 풀기', set: 'meetUnblock', ez: '약한 장에서 혼자 강한 코인은 회의까지 (나쁘면 3일 되돌림)',
  state: cx => { const m = ubMode(cx.cfg); if (m === 'off') return 'off'; if (m === 'on') return 'on'; return ubRest(cx.now, ubState()) ? 'rest' : 'live'; } });
// 🛠 v228.106 그리드 지키기 (그리드 거래의 '미뤘을 것' 표시 → ggProof 그대로)
plRegister({ id: 'gridGuard', name: '🛠 그리드 지키기', set: 'gridGuard', ez: '내리는 중·호가 넓으면 그리드 매수를 미룸 (미뤘을 거래가 손해면 실전)',
  state: cx => { const m = ggMode(cx.cfg); if (m === 'off') return 'off'; const p = ggPhase(cx.now, ggState()); return p === 'live' && m === 'auto' ? 'live' : p === 'rest' ? 'rest' : 'shadow'; },
  progress: cx => { const st = ggState(), T = cx.trades().filter(t => (t.mode || 'dry') === mdOf(cx.cfg)), P = ggProof(T, +st.since || 0); return { n: P.n, need: GG.minN, d: P.days, dNeed: GG.minDays, t: P.t, tNeed: GG.t, m: fin(P.km) && fin(P.sm) ? r2(P.km - P.sm) : null, n24: ggProof(T.filter(t => cx.now - (Date.parse(t.opened || t.at) || 0) <= DAY), +st.since || 0).n }; } });
for (const [id, name, ez] of [['deskTl', '📐 유진 추세선 돌파', '추세선 돌파 신호'], ['brkClose', '✅ 돌파 마감 확인', '돌파 봉이 닫힐 때까지 확인'], ['runTl', '📈 남은 몫 추세선 매도', '남은 몫은 추세선이 깨질 때 팖']]) rowLane(id, name, id, ez, cx => tlnRows(cx.cfg, cx.now).find(r => r.key === id));
// ⏳ 확인 매수 (기본 끔 · 켜면 실전 · confirmStats 짝 · 최근 30건 평균 < 0 이면 3일 쉼)
const spm = cfg => (cfg?.mode === 'live' ? 'live' : 'dry');
plRegister({ id: 'confirmEntry', name: '⏳ 확인 매수', set: 'confirmEntry', ez: '사기 전 최대 3분 지켜보고 삼',
  state: cx => (cx.cfg.confirmEntry === false || cx.cfg.mode === 'hand' ? 'off' : +load('confirmOff', {})?.until > cx.now ? 'rest' : 'live'),
  progress: () => { const s = confirmStats(); return { n: s.n, need: CONFIRM.minN, m: s.diff, mNeed: 0 }; } });
// ⏱ 회의 중 오른 코인 기다리기 (켜기 전: 📏 '많이 올라서 삼' vs '비슷' · 켠 뒤: driftStats 짝)
plRegister({ id: 'driftWait', name: '⏱ 오른 코인 기다리기', set: 'driftWait', ez: '회의 뒤 많이 오르면 쫓지 않고 회의 가격을 기다림',
  state: cx => { const c = cx.cfg; if (c.driftWait === false || c.waitEntry === false || c.mode === 'hand') return 'off'; if (+load('driftOff', {})?.until > cx.now) return 'rest'; return load('driftGate', {})?.[spm(c)] ? 'live' : 'shadow'; },
  progress: cx => {
    if (load('driftGate', {})?.[spm(cx.cfg)]) { const s = driftStats(); return { n: s.n, need: DRIFT.minN, m: s.diff, mNeed: 0 }; }
    const [, mid, up] = measureStats(spm(cx.cfg), cx.trades()).drift;
    return { n: Math.min(up.n, mid.n), need: MEAS.minN, m: fin(up.avg) && fin(mid.avg) ? r2(mid.avg - up.avg) : null, mNeed: 0 };
  } });
// 📏 호가÷손절 막기 (켜기 전: 📏 '0.25 넘음' vs '0.1 미만' · 켠 뒤는 기준 조정이라 상태만)
plRegister({ id: 'sprSkip', name: '📏 호가÷손절 막기', set: 'sprSkip', ez: '호가 차이가 손절 폭에 비해 크면 안 삼',
  state: cx => { const c = cx.cfg; if (c.sprSkip === false || c.mode === 'hand' || c.autopsy === false) return 'off'; const g = load('sprGate', {})?.[spm(c)]; return !g ? 'shadow' : +g.cut < SPR.max ? 'live' : 'rest'; },
  progress: cx => {
    const m = spm(cx.cfg); if (load('sprGate', {})?.[m]) return null;
    const [lo, , hi] = measureStats(m, cx.trades().filter(t => t.mode === m && !t.gone && fin(t.pct))).sp;
    return { n: Math.min(lo.n, hi.n), need: SPR.minN, m: fin(lo.avg) && fin(hi.avg) ? r2(lo.avg - hi.avg) : null, mNeed: 0 };
  } });
// ⏳ 눌림 대기 절반 깊이 (waitTune 과 같은 묶음 통계 · 읽기만)
plRegister({ id: 'waitTune', name: '⏳ 눌림 대기 절반 깊이', set: 'waitTune', ez: '회의 눌림 작전을 절반 깊이에서 기다림',
  state: cx => (cx.cfg.waitTune === false || cx.cfg.mode === 'hand' ? 'off' : load('waitTune', {})?.on ? 'live' : 'shadow'),
  progress: () => { const s = clStat(waitClusters(tuneRows(), e => e.half - e.full)); return { n: s.m, need: WS.minC, u: '묶음', t: s.t, tNeed: WS.t, m: s.mean, mNeed: WS.gain }; } });
// 🔒 보유 이익 잠금 (목표 잠금 칸 고르기 plPick · ⏩ 조정된 기준)
plRegister({ id: 'posLock', name: '🔒 보유 이익 잠금', set: 'posLock', ez: '목표 가까이 가면 손절선을 올려 이익을 지킴',
  state: cx => { const m = plMode(cx.cfg); if (m === 'off') return 'off'; if (m === 'shadow') return 'shadow'; const o = plLoad().off || {}; return +o.b > cx.now || +o.c > cx.now ? 'rest' : 'live'; },
  progress: () => {
    const v = plLoad(), a = replayAdj('posLock'), P = plPick(v.grid, { x: v.best ? +v.best.x : PL.x, y: v.best ? +v.best.y : PL.y }, a), need = rpMinN(PLK.minN, a);
    return { n: P.n, need, t: P.best?.t ?? null, tNeed: rpT(PLK.tMin, a), ...(P.n >= need && !P.best ? { m: 0, mNeed: 0 } : {}) };
  } });
// 📏 수치 규칙 깎기 (ngStat · 그 거래들이 확실히 나빴을 때 = t ≤ −2 · 평균 < 0)
plRegister({ id: 'ngProof', name: '📏 수치 규칙 깎기', set: '', ez: '숫자 없는 이유 글이면 승우 확신도를 깎음',
  state: () => (ngpLoad().live ? 'live' : 'shadow'),
  progress: cx => { const s = ngpLoad(), g = ngStat(s.rows); return { n: g.n, need: NGP.minN, t: g.t, tNeed: -NGP.tMax, dir: -1, m: g.m, mNeed: 0, n24: n24Of(s.rows.filter(r => fin(r?.net)), cx.now) }; } });
// 🧾 업비트 체결 쏠림 U (ubProof · 카드에만 · 실전 문턱엔 안 씀 → 증명되면 '켬')
plRegister({ id: 'ubU', name: '🧾 업비트 체결 쏠림', set: '', ez: '업비트 매수 쏠림이 약한 신호를 거르면 나은가',
  state: cx => (cx.cfg.upbit === false ? 'off' : fin(ubArmState().u) ? 'on' : 'shadow'),
  progress: cx => {
    const st = ubArmState(), u = fin(+st.cand) ? +st.cand : 60, g = ubProof(cx.ug(), roundTripPct({ ...DEFAULT_SETTINGS, ...cx.cfg }), u, UBT, ubLog());
    const ts = [g.t, g.vsT].filter(fin), cs = [g.crit, g.vsCrit].filter(fin); // 두 시험(거른 것 · 남긴 것 − 거른 것)을 다 넘어야 → 낮은 t · 높은 기준
    return { n: g.n, need: UBT.minN, d: g.B, dNeed: UBT.minDays, t: ts.length === 2 ? Math.min(...ts) : null, tNeed: cs.length ? Math.max(...cs) : null, m: g.day };
  } });
// 🧪 싼 모델 그림자 (직원마다 · 최근 40번 일치 90%↑ · 결과도 안 나빠야 → 예상일은 개수만으론 어림 못 함)
for (const w of CS.who) {
  plRegister({ id: `cheapSh${w.slice(0, 1)}`, name: `🧪 ${nameOf(w)} 싼 모델`, set: '', ez: '같은 요청을 가장 싼 모델로 견줘 봄',
    state: () => (csLoad()[w]?.sw?.on ? 'live' : 'shadow'),
    progress: () => { const st = csLoad()[w] || {}, since = st.sw?.at || 0, n = (st.rows || []).filter(r => !r.sw && r.at > since && r.n !== 0).length; return { n: Math.min(n, CS.minN), need: CS.minN, noEta: 1 }; } });
}
// 🧠 1층 모델 (쉼만 읽음)
plRegister({ id: 'stf', name: '🧠 1층 모델', set: 'stfPlan', ez: '토론·리스크를 보통 모델로 · 나빠지면 쉼',
  state: cx => { if (!stfOn(cx.cfg)) return 'off'; const s = stfState(); return Object.values(s).some(g => g?.ph === 'rest' && +g.until > cx.now) ? 'rest' : 'live'; } });

// ⚙ 🧪 칸 중 진행을 못 읽는 것 (상태만) · 진짜 증명 길이 아닌 칸도 여기 (정리·검사·모드 등)
// 📐 v228.108 유진 기술별 매수 길: 묶음 6줄 (바로 실전 ×0.25 · 진행 = ×0.5 증명에 가장 가까운 기술)
// 🎯 v228.111 유진 손절 공부 (원인 규칙 그림자 → 증명 → 🧮 심판 → 실전 · 진행 = 가장 가까운 연습 규칙)
plRegister({ id: 'huntDip', name: '🔥↘ 급등 첫 눌림', set: 'huntDip', ez: '급등 뒤 첫 눌림 반등 그림자 → 증명되면 ×0.5 · 15번 손해면 3일 쉼', state: cx => dipState(cx.cfg, load('huntSt', {}) || {}, cx.now), progress: () => dipProgress(load('huntSt', {}) || {}) }); // 🔥↘ v228.128
plRegister({ id: 'tkMaker', name: '💱 유진 지정가 먼저', set: 'tkMaker', ez: '되돌림·지지·호가 기술: 지정가 vs 시장가 그림자 → 증명되면 지정가만', state: cx => (mkMode(cx.cfg) === 'off' ? 'off' : mkLiveOn(cx.cfg) ? 'live' : 'shadow'), progress: () => { const p = mkProof(); return { n: Math.min(p.n, MK.proofN), need: MK.proofN, t: p.t, tNeed: MK.proofT, m: p.mean }; } }); // 💱 v228.133
plRegister({ id: 'tkRR', name: '📐 유진 목표 1.5배', set: 'tkRR', ez: '기술 길: 지금 목표 vs 비용 뺀 목표 ≥ 손절×1.5 그림자 → 증명되면 실전', state: cx => (rrMode(cx.cfg) === 'off' ? 'off' : rrLive(cx.cfg) ? 'live' : 'shadow'), progress: () => { const p = rrProof(); return { n: Math.min(p.n, RR.proofN), need: RR.proofN, t: p.t, tNeed: RR.proofT, m: p.mean }; } }); // 🔧 점검 ⑤
plRegister({ id: 'tkExh', name: '🌋 극단 몰림 거르기', set: 'tkExh', ez: '체결 매수 95%↑·금액 ×10↑ 신호: 첫 되돌림 vs 두 번째 눌림 그림자 → 증명되면 실전', state: cx => (exMode(cx.cfg) === 'off' ? 'off' : exLive(cx.cfg) ? 'live' : 'shadow'), progress: () => { const p = exProof(); return { n: Math.min(p.n, EX.proofN), need: EX.proofN, t: p.t, tNeed: EX.proofT, m: p.mean }; } }); // 🌋
plRegister({ id: 'yjLearn', name: '🎯 유진 손절 공부', set: 'yjLearn', ez: '손절 원인 규칙 → 증명된 것만 안 사기·반만 · 3일 쉼', state: cx => ylState(cx.cfg), progress: () => ylProgress() });
for (const f of TK_FAM_IDS) plRegister({ id: `tk${f}`, name: `📐 유진 ${TK_FAM[f].ko}`, set: 'techLanes', ez: '기술마다 매수 길 · ×0.25 바로 실전 → 증명되면 ×0.5', state: cx => tkFamState(f, cx.cfg), progress: cx => tkFamProgress(f, cx.cfg) });
plRegister({ id: 'tgtUp', name: '🎯 태오 목표 올리기', set: 'tgtUp', ez: '기존 목표 vs 올린 목표(최대 1.3배) 나란히 → 30회·7일 기준 넘으면 실전 · 역전 손실 늘면 되돌림', state: cx => { const x = tuSum(cx.cfg); return x.st === 'only' ? 'shadow' : x.st; }, progress: cx => { const x = tuSum(cx.cfg); return { n: x.n, need: TU.need, d: Math.floor(x.d), dNeed: TU.days }; } });
export const PB_STATUS = Object.freeze([
  'tkMakerSec', 'burstOnce', 'rankGate', 'aceNote', 'wideWatch', 'strongExit', 'ghostCost', 'entryAuto', 'confCalib', 'slipLearn', 'slipAuto', 'autopsy', 'autT', 'yearTest', 're60',
  'zenWhy', 'zenXr', 'meetGate', 'gateNet', 'sellFix', 'agreeSize', 'fut5', 'mcap', 'softGate', 'drought', 'deskMode', 'huntMode', 'debateReasonW', 'debW', 'riskPlan', 'huntBase', 'huntTaro',
  'deskFam', 'deskRe', 'deskEvNet', 'cgRescue', 'replayChk', 'prune', 'deskAdd', 'deskRty', 'deskBt', 'ind4', 'deskLoose', 'lowCut', 'dainPred', 'simPass', 'flagTune', 'aceVeto',
  'aceHk', 'aceFlow', 'refGate', // 🧮 v228.96 심판 켬·끔 (상태만)
  'yhMore', // 🚀 v228.220
  'buyMore', 'aggr15', // 🚀 v228.219
  'meetCode', 'aceFast', 'aceSign', 'ksVote', 'meetEase', 'twoTier', 'yjAlways', 'fastTrack', 'minhoCode', 'slRest', 'siwanGate', 'meetLine', 'meetOne', 'meetKrw', 'gichanAi', 'confScore', 'cardVote', 'swingC', 'swingLab', 'levLab', 'talkFix', // 🧮 v228.237 · ⚡ v228.240
  'neutCap', // 🛡 v228.216
  'conf50', // 🎚 v228.214
  'mixTpl', // 💸 v228.213
  'huntTight', // 🔥🔒 v228.211
  'tkFlow55', 'yjWide', 'yjHalf', 'yjHold', 'yjBlack', 'yjFocus', // 🏁 v228.209
  'yjNight', // 🌙 v228.231
  'huntBtcSmall', // 🔥 v228.234
  'meetSmall', // 🪙 v228.232
  'tkOffSig', 'tkRot', 'tkBtcTight', 'tkSurge', // 🛟 v228.204 대표님 승인 켬·끔 (상태만)
  'probeGuard', // 🧪 v228.181 맛보기 성적표 (상태만 · 그림자 여부는 📋 장치 현황판 줄)
]);
const stOfSet = (cfg, k) => { const v = setv(cfg, k); return v === false || v === 'off' ? 'off' : v === 'shadow' ? 'shadow' : 'on'; };
for (const k of PB_STATUS) plRegister({ id: k, name: FIELDS[k]?.[1] || k, set: k, ez: String(FIELDS[k]?.[2] || '').slice(0, 60), state: cx => stOfSet(cx.cfg, k) });

// ── 계산 ─────────────────────────────────────────────────────────────
// 한 길 → 줄 { id, st, p(진행|null), eta(null | {no, why} | {d, date}), r(하루 속도), near }
export function pbRow(L, cx, hist = {}) {
  let st = 'shadow', p = null, err = '';
  try { st = L.state(cx) || 'shadow'; } catch (e) { err = String(e?.message || e).slice(0, 40); }
  if (!PB_KO[st]) st = 'shadow';
  try { p = L.progress ? L.progress(cx) : null; } catch (e) { p = null; err ||= String(e?.message || e).slice(0, 40); }
  if (p && !(p.need > 0 || p.dNeed > 0)) p = null;
  if (p) { p = { ...p }; for (const k of ['t', 'tNeed', 'm', 'mNeed', 'n24']) if (p[k] == null || p[k] === '') delete p[k]; } // 없음(null)을 0 으로 읽지 않게 (t 0 → '어려움' 으로 잘못 보이던 것)
  let eta = null, rate = null;
  if (p && st === 'shadow') {
    // 📋 leverEta 그대로: t 가 없는 길(평균·개수만 보는 길)은 t 기준을 이미 넘은 것으로 두고 개수·날짜만 · 평균이 기준 아래면 '어려움'
    // 평균 기준(mNeed)이 있는 길만 · dir −1 이면 낮을수록 좋음
    const noT = !fin(+p.t) || !(+p.tNeed > 0), mBad = p.mNeed != null && fin(+p.mNeed) && p.m != null && fin(+p.m) && (+p.m - +p.mNeed) * (p.dir || 1) <= 0 && p.n >= p.need;
    const ev = { B: +p.d || 0, n: +p.n || 0, mean: p.m, t: noT ? 1 : +p.t * 1, crit: noT ? 1 : +p.tNeed, minDays: +p.dNeed || 0, minN: +p.need || 0, dir: p.dir || 1, unit: p.u || '날짜' };
    const row = { key: L.id, state: 'wait', kind: 'x', ev };
    const h = hist[L.id]?.length ? hist : {};
    eta = p.noEta ? null : mBad ? { no: true, why: 'trend' } : leverEta(row, h, cx.now, fin(+p.n24) && p.n24 > 0 ? p.n24 : null);
    rate = fin(+p.n24) ? +p.n24 : eta?.rate ?? null;
  }
  const e = p ? { B: +p.d || 0, n: +p.n || 0, t: fin(+p.t) ? +p.t : null, crit: +p.tNeed || 0, minDays: +p.dNeed || 0, minN: +p.need || 0, dir: p.dir || 1 } : null;
  let rf = null; try { const V = cx.rf?.(); rf = V ? pbRef(L.id, V) : null; } catch { rf = null; } // 🧮 v228.96 심판 판정 (보여 주기만)
  return { id: L.id, st, ...(rf ? { rf } : {}), p: p ? { n: +p.n || 0, need: +p.need || 0, d: +p.d || 0, dNeed: +p.dNeed || 0, u: UNIT_I(p.u), t: fin(+p.t) ? r2(p.t) : null, tNeed: fin(+p.tNeed) ? r2(p.tNeed) : null, m: fin(+p.m) ? +(+p.m).toFixed(3) : null } : null, eta, r: rate == null ? null : r2(rate), near: e ? near(e) : 0, err };
}
// 정렬: 연습 중 예상일 있는 것 (가까운 순) → 연습 (증명에 가까운 순) → 쉬는 중 → 실전 → 켬 → 꺼짐
const RANK = { shadow: 0, rest: 1, live: 2, on: 3, off: 4 };
export const pbSort = rows => [...rows].sort((a, b) => {
  const ra = RANK[a.st] ?? 5, rb = RANK[b.st] ?? 5; if (ra !== rb) return ra - rb;
  const da = a.eta && !a.eta.no ? a.eta.d : Infinity, db = b.eta && !b.eta.no ? b.eta.d : Infinity; if (da !== db) return da - db;
  const pa = a.p ? 1 : 0, pb = b.p ? 1 : 0; if (pa !== pb) return pb - pa;
  return b.near - a.near || (a.id < b.id ? -1 : 1);
});
// 모든 길 계산 + 하루 기록 (pbHist: 길마다 [날짜, 날짜 수, 표본 수] 8일 · 진행을 읽는 길만)
export function pbCompute(cfg = {}, now = Date.now(), o = {}) {
  const cx = pbCtx(cfg, now, o);
  let h0 = {}; try { h0 = o.hist || load(PB.hist, {}) || {}; } catch { h0 = {}; }
  let lv = {}; try { lv = load(ETA.key, {}) || {}; } catch { lv = {}; }
  const hist = { ...lv, ...h0 }; // 📋 장치 줄은 장치 현황판 기록을 이어받음
  const rows = pbSort(LANES.map(L => pbRow(L, cx, hist)));
  const h1 = etaNote(rows.filter(r => r.p).map(r => ({ key: r.id, ev: { B: r.p.d, n: r.p.n } })), now, h0);
  return { rows, hist: h1 };
}
// 화면·서버 묶음 (작게): 진행 줄은 쉼표로 이은 글자 하나 · 상태만인 길은 상태별 id 를 띄어 쓴 글자 하나
//  p 한 줄: 'id,st,n,need,d,dNeed,u,t,tNeed,m,r,etaD' (빈 칸 = 없음 · etaD 일 · −1 표본 부족 · −2 어려움)
const cell = v => (v == null || !fin(+v) ? '' : String(+(+v).toFixed(3)));
export function pbView(rows = [], now = Date.now()) {
  const p = [], s = {}, f = {};
  for (const r of rows) {
    if (r.rf) f[r.id] = r.rf.ok ? 'p' : `h${r.rf.why || ''}`; // 🧮 v228.96 p 통과 · h이유 보류
    if (r.p && p.length < PB.maxRows) { const P = r.p, e = r.eta; p.push([r.id, ST_CODE[r.st], P.n, P.need, P.d || '', P.dNeed || '', P.u || '', P.t, P.tNeed, P.m, r.r, !e ? null : e.no ? (e.why === 'trend' ? -2 : -1) : e.d].map((v, i) => (i < 2 ? v : v === '' ? '' : cell(v))).join(',').replace(/,+$/, '')); }
    else (s[ST_CODE[r.st]] ||= []).push(r.id); // 진행 줄이 PB.maxRows 를 넘으면 상태만 목록으로 (길이 사라지지 않게)
  }
  return { at: now, p, s: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.join(' ')])), ...(Object.keys(f).length ? { f } : {}) };
}
// 받은 묶음 → 화면용 [id, st, n, need, d, dNeed, u, t, tNeed, m, r, etaD] 배열 (모양 검사 · 실패하면 null)
export function pbIn(x) {
  try {
    if (!x || typeof x !== 'object' || !Array.isArray(x.p)) return null;
    const num = v => (v == null || v === '' || !fin(+v) ? null : +v), int = v => (fin(+v) ? Math.max(0, Math.min(99999, Math.round(+v))) : 0);
    const p = x.p.map(a => (typeof a === 'string' ? a.slice(0, 120).split(',') : a)).filter(a => Array.isArray(a) && okId(a[0]) && CODE_ST[a[1]]).slice(0, PB.maxRows)
      .map(a => [a[0], a[1], int(a[2]), int(a[3]), int(a[4]), int(a[5]), Math.min(PB_UNITS.length - 1, int(a[6])), num(a[7]), num(a[8]), num(a[9]), num(a[10]), num(a[11]) == null ? null : Math.max(-2, Math.min(999, Math.round(+a[11])))]);
    const s = {};
    for (const [k, v] of Object.entries(x.s && typeof x.s === 'object' ? x.s : {})) { const ids = Array.isArray(v) ? v : typeof v === 'string' ? v.slice(0, 3000).split(' ') : []; if (CODE_ST[k]) s[k] = ids.filter(okId).slice(0, 150); }
    const f = {}; // 🧮 v228.96 심판 판정 (모양 검사)
    for (const [k, v] of Object.entries(x.f && typeof x.f === 'object' && !Array.isArray(x.f) ? x.f : {}).slice(0, 150)) if (okId(k) && typeof v === 'string' && /^[ph]/.test(v)) f[k] = v.replace(/[<>\n\r]/g, '').slice(0, 25);
    return { at: num(x.at) || 0, p, s, ...(Object.keys(f).length ? { f } : {}) };
  } catch { return null; }
}
// 서버로 보낼 모양 (pbIn 결과 → 글자 묶음 · 같은 모양으로 다시 읽힘)
const pbPack = v => (v ? { at: v.at, p: v.p.map(a => a.map((x, i) => (i < 2 ? x : x == null || (i >= 4 && i <= 6 && !x) ? '' : cell(x))).join(',').replace(/,+$/, '')), s: Object.fromEntries(Object.entries(v.s).map(([k, ids]) => [k, ids.join(' ')])), ...(v.f ? { f: v.f } : {}) } : null);
export const pbLoad = () => { try { const v = load(PB.key, null); return v && typeof v === 'object' ? v : null; } catch { return null; } };
// 서버 · 혼자 도는 폰: 10분마다 계산해 저장 (서버 보기 폰은 안 함)
export function pbTick(eng, now = Date.now(), { force = false, ...o } = {}) {
  try {
    if (!eng || quiet()) return null;
    if (!force && now - (eng.__pbAt || 0) < PB.everyMs) return null;
    eng.__pbAt = now;
    const { rows, hist } = pbCompute(eng.cfg || {}, now, o), view = pbView(rows, now);
    save(PB.key, view);
    try { if (JSON.stringify(hist) !== JSON.stringify(load(PB.hist, {}))) save(PB.hist, hist); } catch { /* 어림 기록 */ }
    slim = null;
    return view;
  } catch { return null; }
}
export function pbInstall(eng) {
  if (!eng || eng.__pbOn || typeof eng.tick !== 'function') return false;
  eng.__pbOn = true;
  const t0 = eng.tick;
  eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { pbTick(this); } catch { /* 보여 주기만 */ } } };
  return true;
}
// 서버 → 폰 (stSlice.pb) · 저장된 것만 읽음 (stSlice 는 자주 부름)
let slim = null;
export function pbOut(now = Date.now()) { if (slim && now - slim.chk < 5e3 && now >= slim.chk) return slim.v; const v = pbLoad(), x = v ? pbFit(pbPack(pbIn(v))) : null; slim = { chk: now, v: x }; return x; } // 250ms 마다 불려서 5초 기억 (계산하면 지움)
// ≤ PB.slimMax 바이트: 넘으면 아래 진행 줄부터 상태만 목록으로 옮김 · 그래도 넘으면 안 보냄 (id·숫자는 ASCII → 글자 수 = 바이트)
const pbBytes = x => (typeof TextEncoder === 'function' ? new TextEncoder().encode(JSON.stringify(x)).length : JSON.stringify(x).length);
export function pbFit(x, max = PB.slimMax) {
  if (!x) return null;
  const p = [...x.p], s = { ...x.s };
  let f = x.f && Object.keys(x.f).length ? { ...x.f } : null; // 🧮 v228.96 넘치면 판정 이유부터 줄이고 그다음 판정 통째로 뺌
  const mk = () => ({ at: x.at, p, s, ...(f ? { f } : {}) });
  let y = mk();
  if (f && pbBytes(y) > max) { f = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v[0]])); y = mk(); }
  while (pbBytes(y) > max && p.length) { const [id, c] = p.pop().split(','); s[c] = s[c] ? `${s[c]} ${id}` : id; y = mk(); }
  if (pbBytes(y) > max && f) { f = null; y = mk(); }
  return pbBytes(y) <= max ? y : null;
}
// 서버 보기 폰이 받은 값 (📋 직무표 줄도 이걸 씀)
let srvLast = null;
export const pbTake = x => { const v = pbIn(x); if (v) srvLast = v; return v; };
// 지금 보여 줄 값: 서버 보기면 서버 값 · 아니면 저장값 (오래됐으면 바로 계산)
let memo = { at: 0, v: null };
export function pbNow(cfg = {}, now = Date.now(), srv = undefined) {
  const S = srv !== undefined ? srv : (() => { try { return srvView() ? srvLast : undefined; } catch { return undefined; } })();
  if (S !== undefined) return S;
  const v = pbIn(pbLoad());
  if (v && now - v.at < PB.everyMs + PB.memoMs) return v;
  if (memo.v && now - memo.at < PB.memoMs) return memo.v;
  try { const x = pbIn(pbView(pbCompute(cfg, now).rows, now)); memo = { at: now, v: x }; return x; } catch { return v; }
}

// ── 보여 주기 ─────────────────────────────────────────────────────────
const LNAME = id => LANES.find(l => l.id === id) || null;
const md = (at, d) => new Date(at + d * DAY + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
export function pbProg(a) {
  const [, , n, need, d, dNeed, u, t, tNeed, m] = a, xs = [];
  if (need > 0) xs.push(`n ${n}/${need}`);
  if (dNeed > 0) xs.push(`${u ? `${PB_UNITS[u]} ` : ''}${d}/${dNeed}${u ? '' : '일'}`);
  if (tNeed != null && tNeed > 0) xs.push(`t ${t == null ? '—' : r2(t)}/${tNeed}`);
  if (m != null) xs.push(`평균 ${sg(m)}`);
  return xs.join(' · ');
}
export function pbEtaText(a, at) {
  const st = CODE_ST[a[1]], e = a[11];
  if (st === 'live') return '실전 중';
  if (st === 'rest') return '쉬는 중 (끝나면 다시 연습)';
  if (st !== 'shadow') return '';
  if (e == null) return '—';
  if (e === -1) return '표본 부족';
  if (e === -2) return '성적이 안 좋아 증명 어려움';
  return `${md(at, e)} 쯤 (D-${e})`;
}
const speed = r => (r == null ? '속도 —' : `속도 ${r2(r)}/일`);
export function pbSummary(v) {
  if (!v) return { sh: 0, live: 0, rest: 0, off: 0, top: null };
  const all = [...v.p.map(a => a[1]), ...Object.entries(v.s).flatMap(([k, ids]) => ids.map(() => k))], c = k => all.filter(x => x === k).length;
  const top = v.p.find(a => a[1] === 's' && a[11] != null && a[11] >= 0) || null;
  return { sh: c('s'), live: c('l'), rest: c('r'), off: c('o'), on: c('n'), top };
}
export function pbLine(v) {
  if (!v) return '🧪 연습 중인 길: 아직 안 셈';
  const S = pbSummary(v), nm = S.top ? LNAME(S.top[0])?.name || S.top[0] : '';
  return `🧪 연습 ${S.sh} · 실전 ${S.live} · 쉼 ${S.rest} · 꺼짐 ${S.off}${S.top ? ` · 가장 가까운 길: ${nm} D-${S.top[11]}` : ''}`;
}
export function pbKit(cfg = {}, now = Date.now()) {
  try { const v = pbNow(cfg, now), S = pbSummary(v); return [`연습 ${S.sh} · 실전 ${S.live} · 쉼 ${S.rest}`, S.top ? `가장 가까운 길 ${LNAME(S.top[0])?.name || S.top[0]} D-${S.top[11]}` : '예상일 아직 없음']; } catch { return ['—', '']; }
}
// 🧮 v228.96 심판 판정 한 줄 ('p' 통과 · 'h이유' 보류 · 없으면 '')
export const pbRefText = c => (typeof c !== 'string' || !c ? '' : c[0] === 'p' ? '🧮 심판: 통과' : `🧮 심판: 보류${c.length > 1 ? ` (${c.slice(1)})` : ''}`);
const CLS = { s: 'wait', l: 'on', r: 'wait', o: 'off', n: 'sh' };
export function pbHtml(v, now = Date.now()) {
  if (!v) return '<p class="empty">🧪 아직 안 셈 (서버가 10분마다 계산해요)</p>';
  const line = a => { const L = LNAME(a[0]), eta = pbEtaText(a, v.at || now), rf = pbRefText(v.f?.[a[0]]);
    return `<div class="lv lv-${CLS[a[1]]}"><div class="lvh"><b>${esc(L?.name || a[0])}</b><span class="lvc">${a[1] === 'o' && L?.offKo ? esc(L.offKo) : PB_KO[CODE_ST[a[1]]]}</span></div><div class="lvb">증명까지 ${esc(pbProg(a))}${a[1] === 's' ? ` · ${speed(a[10])} → ${esc(eta)}` : eta ? ` · ${esc(eta)}` : ''}</div>${rf ? `<div class="lvb">${esc(rf)}</div>` : ''}${L?.ez ? `<div class="lve">${esc(L.ez)}</div>` : ''}</div>`; };
  const grp = k => (v.s[k] || []).map(id => { const L = LNAME(id); return esc(L?.name || id) + (k === 'o' && L?.offKo ? ` ${esc(L.offKo)}` : ''); }).join(' · '); // ✋ v228.x
  const rest = ['s', 'r', 'l', 'n', 'o'].filter(k => v.s[k]?.length).map(k => `<div class="lvb"><b>${PB_KO[CODE_ST[k]]} ${v.s[k].length}</b> ${grp(k)}</div>`).join('');
  return `<p class="lvs"><b>${esc(pbLine(v))}</b></p><p class="note">증명 기준은 그대로예요. 예상일은 어림이에요: 최근 표본 속도가 그대로이고 평균도 그대로라고 볼 때 (${md(v.at || now, 0)} 계산).</p>`
    + `<div class="lvlist">${v.p.map(line).join('')}</div>${rest ? `<details class="pr"><summary><small class="muted">진행을 못 읽는 길 (상태만)</small></summary>${rest}</details>` : ''}`;
}
