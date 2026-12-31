// 📋 v176 장치 현황판 (코드 · AI 0원): "그림자 → 증명 → 켬" 장치를 한 줄씩 모아 봄 + 더 사게 하는 장치 수(K)를 정함 (famcrit.js)
//  장치마다 { key, ko(한글 이름), who(담당 직원), kind, fam, mode, state, ev(근거), at(켠 때), look(마지막 확인 날), eff(한 줄 효과) }
//   kind: 'buy-more' 더 삼 · 'size' 크기 키움 · 'buy-less' 덜 삼 · 'info' 점수·판정 방식 (매수 수는 그대로 지킴)
//   fam: 전체 기준(famcrit.riskCrit)을 쓰는 장치 (더 사게 하는 장치 + 💱 매수호가 대기: 보통 매수 전부의 주문 방식이 바뀜)
//   state: 'off' ⚙ 끔 · 'shadow' ⚙ 그림자 · 'wait' 증명 대기 · 'open' 켜짐 · 'closed' 켰다가 꺼짐 (다시 증명 중) · 'base' 방식 줄의 기본 (기다리는 증명 없음)
//   pOk (🔧 v176 검사): 켠 뒤 시험 기간 20일을 다 채우고 평균 + (그래야 K 에서 빠짐 · 칸이 하나인 장치만)
//  각 장치의 저장값은 그대로 읽기만 (모양을 안 바꿈) · 어떤 오류도 밖으로 안 던짐 (그 줄만 '못 읽음')
import { setRefK, refKOf } from './labrf.js'; // 🧮 v228.92 증명 심판: 시험 중 장치 수 K
import { load, save } from './store.js';
import { nameOf, dispName } from './names.js';
import { FAM, famK, setFamK, riskCrit, probWin, probPassed } from './famcrit.js';
import { barState, grayMode, barMode, REGS, REG_KO, BAR } from './scorebar.js';
import { upState, lowMode, pickMode, scene2Mode, UP } from './simup.js';
import { cbState, cbMode, COMBOS, comboKo, CB } from './combo.js';
import { kpState, kpMode, KP } from './kimp.js';
import { makerState, makerMode, ARMS, ARM_SHORT, MAKER } from './maker.js';
import { rescueState, RESCUE } from './rescue.js';
import { themeState, laneOf, THEME } from './themelane.js';
import { newsDays, newsCrit, NEWSW } from './newswatch.js';
import { cnMode } from './news.js'; // ⚡ v226.35 코인니스
import { talkState, capOf, TALK } from './talk.js';
import { fastGate, FAST } from './fastlane.js';
import { hourState, hourMode, HOUR } from './hourgate.js';
import { flState, flMode, FL, TIERS, TIER_KO } from './feelearn.js';
import { inspState, PROOF } from './inspect.js';
import { macroOn } from './macro.js';
import { PROMO_KEY, PROMO } from './taropromo.js';
import { TL_KEY } from './tarolearn.js';
import { aceStats, aceGate, ACE_CODE } from './acecode.js';
import { LEARN_KEY, CALIB_KEY } from './scorelearn.js';
import { PROT_LABEL } from './journal.js';
import { PROTG } from './protgate.js';
import { evState, evMode, EV } from './evgate.js'; // 🎯 v179
import { tnState, tnMode, TN, P_KO } from './tourney.js'; // 🏆 v180
import { cnbState, cnbMode, CNB } from './cnbonus.js'; // 🤝 v182
import { bigState, bigMode, BIG, BIG_COINS } from './biglane.js'; // 🐘 v186
import { dcaState, dcaMode, BIGDCA } from './bigdca.js'; // 🐘 v187
import { sspState, sspMode, SSP } from './scalpsplit.js'; // ✂ v226.26
import { splitMode, SPLIT } from './consensus.js'; // 🤝 v180
import { vsState, vsRest, vsMode, escMode, VS } from './votesize.js'; // 🗳⚖ v226.12
import { cfState, cfMode, CF, CF_KEYS, CF_KO } from './chartfeat.js'; // 📊 v190
import { swLoad, swapModeOf, SW } from './deskswap.js'; // 🎯 v226.19
import { ruleState, grayState, ydMode, RULE, GRAY } from './inspplus.js'; // 🔍 v226.19
import { TRL, deskTrialOf, trialRecent, trialDayN } from './desktrial.js'; // 🟡 유진 시험 매수
import { DW, deskWideOf, wideRecent, wideDayN } from './deskwide.js'; // 📏 유진 손절 폭 ATR 맞춤
import { TU, tuneLine, yjModeOf } from './desktune.js'; // 🔧 v228.45 유진 기준 자동 조정
import { LD } from './deskladder.js'; // 🪜 v228.45 유진 나눠 사기
import { sqhLoad, sqhModeOf, sqhLive, sqhProof, SQH } from './sqzhist.js'; // 🗜 v226.29
import { blMode, blOn, blState, BL } from './barlow.js'; // 📉 v228.98
import { MB, MB_G, MB_KO, mbMode, mbState, mbRest } from './morebuy.js'; // 🛒 v228.106
import { AM, AM_G, amMode, amState, amRest, amToday, amStat } from './acemore.js'; // 👔 v228.111
import { ubMode, ubLive, ubState, UB } from './unblock.js'; // 🚪 v228.97
import { DX, dxMode, dxLive, dxState, dxPhase, dxStats, dxBase } from './dainmix.js'; // 🤝 v228.102
import { wkMode, wkLive, wkState, WK } from './wgtkeep.js'; import { lmMode, lmState, LM_WHO, LM_KO } from './learnmore.js'; // ⚖️📐 v228.92
import { jhLever } from './jhwatch.js'; // 📡 v228.45 지훈 업그레이드

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
// 확인 날짜: 'YYYY-MM-DD' → 'MM/DD' · 이미 'MM/DD' 면 그대로
const lookDay = v => { const x = String(v || ''); return /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(5, 10).replace('-', '/') : x; };
const kday = ms => (fin(ms) && ms > 0 ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/') : '');
const mode3 = v => (['auto', 'shadow', 'off'].includes(v) ? v : 'auto');
export const KIND_KO = { 'buy-more': '더 삼', size: '크기↑', 'buy-less': '덜 삼', info: '방식', order: '주문 방식', exit: '보유 감시' }; // 📡 v228.45 exit: 손절선 올리기만
export const STATE_KO = { off: '꺼짐', shadow: '그림자', wait: '대기', open: '켜짐', closed: '다시 증명', base: '기본', blk: '막힘' }; // 🔧 v183 blk: 켜졌지만 지금은 아무것도 못 들임 (🏆 🎯 관문에 막힘 등)
export const LV = { probDays: FAM.probMax, look: 10 * 60e3 };

// 근거 하나: B 날짜(또는 칸) · n 묶음 · t · crit · dir (+1: t ≥ 기준 · −1: t ≤ −기준)
const ev = (o = {}, minDays = BAR.minDays, minN = BAR.minN, dir = 1, unit = '날짜') => ({ B: fin(+o.B) ? +o.B : 0, n: fin(+o.n) ? +o.n : 0, mean: fin(+o.m) ? +o.m : fin(+o.mean) ? +o.mean : null, t: fin(+o.t) ? +o.t : null, crit: fin(+o.crit) ? +o.crit : null, minDays, minN, dir, unit });
// 상태: mode · on(켜짐) · was(켰다가 꺼진 적)
const stOf = (mode, on, was = false, info = false) => (mode === 'off' ? 'off' : mode === 'shadow' ? 'shadow' : on ? 'open' : info ? 'base' : was ? 'closed' : 'wait');
// 여러 칸 중 증명에 가장 가까운 것 (t ÷ 기준)
const best = xs => xs.filter(Boolean).sort((a, b) => near(b) - near(a))[0] || null;
// 증명까지 가까운 정도 0~1 (날짜 ¼ · 묶음 ¼ · t ½)
export function near(e) {
  if (!e) return 0;
  const c = e.crit > 0 ? e.crit : 2, tv = fin(e.t) ? e.t * (e.dir || 1) : 0;
  return rnd(0.25 * Math.min(1, e.B / Math.max(1, e.minDays)) + 0.25 * Math.min(1, e.n / Math.max(1, e.minN)) + 0.5 * Math.max(0, Math.min(1, tv / c)), 3);
}

// ── 장치 목록 (읽기 함수) ─────────────────────────────────────────────────
// read(cfg, now) → { mode, on, was, ev, at, look, sub(어느 칸) }
export const LEVERS = [
  { key: 'gray', ko: '🌫 회색 구간', who: 'VIBE', kind: 'buy-more', fam: true, m: REGS.length, eff: '기준 바로 아래 후보도 회의에 (크기 ×0.5)',
    read: cfg => { const st = barState().gray || {}, on = REGS.find(g => st[g]?.open === true), g = on || REGS.slice().sort((a, b) => near(ev(st[b]?.chk)) - near(ev(st[a]?.chk)))[0], s = st[g] || {};
      return { mode: grayMode(cfg), on: !!on, was: REGS.some(x => st[x]?.at && !st[x]?.open), ev: ev(s.chk), at: on ? s.at : null, look: s.chk?.day, sub: REG_KO[g] }; } },
  { key: 'simLow', ko: '🎲 손절 위험 낮은 후보', who: 'SIM', kind: 'buy-more', fam: true, eff: '흔들림 낮은 기준 아래 후보도 회의에 (크기 ×0.5)',
    read: cfg => { const s = upState().lo || {}; return { mode: lowMode(cfg), on: s.on === true, was: !!s.at, pOk: probPassed(s.chk?.post?.B, s.chk?.post?.m), ev: ev(s.chk, UP.minDays, UP.minN), at: s.on ? s.at : null, look: s.chk?.day }; } },
  { key: 'scene', ko: '🧭 장면 순위 증명', who: 'NEUT', kind: 'buy-more', fam: true, m: 2, eff: '장면 점수를 점수판 가점·서진 근거로 씀',
    read: cfg => { const sc = upState().sc || {}, v = sc.new?.on ? 'new' : sc.old?.on ? 'old' : near(ev(sc.new?.chk)) >= near(ev(sc.old?.chk)) ? 'new' : 'old', s = sc[v] || {}, bn = (s.chk?.bands || []).map(b => +b?.n || 0);
      const sm = scene2Mode(cfg); return { mode: sm === 'off' ? 'off' : sc.old?.on === true ? 'auto' : sm, on: !!((sm === 'auto' && sc.new?.on) || (sm !== 'off' && sc.old?.on)), was: !!(sc.new?.at || sc.old?.at), ev: ev({ ...s.chk, n: bn.length ? Math.min(...bn) : 0 }, UP.minDays, UP.bandN), at: s.on ? s.at : null, look: s.chk?.day, sub: v === 'new' ? '새 예측' : '예전 예측' }; } },
  { key: 'simPick', ko: '🎲 시완 추천 후보', who: 'SIM', kind: 'buy-more', fam: true, eff: '시완 추천 코인 최대 2개를 회의 후보에',
    read: cfg => { const s = upState().pk || {}, c = s.chk || {}; return { mode: pickMode(cfg), on: s.on === true, was: !!s.at, pOk: probPassed(s.chk?.post?.B, s.chk?.post?.m), ev: ev({ B: c.vNB, n: c.R?.n, m: c.vN, t: c.vNt, crit: c.crit }, UP.minDays, UP.minN), at: s.on ? s.at : null, look: c.day }; } },
  { key: 'combo', ko: '✖ 잘 맞는 조합 ×1.5', who: 'ACE', kind: 'size', fam: true, m: COMBOS.length, eff: '그 조합 후보 크기 ×1.5 (하루 3번 · 한도 안)',
    read: cfg => { const c = cbState().c || {}, on = COMBOS.find(k => c[k]?.on === true), k = on || COMBOS.slice().sort((a, b) => near(ev(c[b]?.chk, CB.minDays, CB.minN)) - near(ev(c[a]?.chk, CB.minDays, CB.minN)))[0], s = c[k] || {};
      return { mode: cbMode(cfg), on: !!on, was: COMBOS.some(x => c[x]?.at && !c[x]?.on), ev: ev(s.chk, CB.minDays, CB.minN), at: on ? s.at : null, look: s.chk?.day, sub: comboKo(k) }; } },
  { key: 'kimpBon', ko: '🌏 바이낸스 먼저 가점', who: 'DIANA', kind: 'buy-more', fam: true, eff: '바이낸스가 먼저 오른 코인을 회의 후보 앞으로',
    read: cfg => { const s = kpState().bon || {}, c = s.chk || {}; return { mode: mode3(kpMode(cfg)), on: s.on === true, was: !!s.at, pOk: probPassed(s.chk?.post?.B, s.chk?.post?.m), ev: ev({ B: c.L?.B, n: c.L?.n, m: c.vs, t: c.vsT, crit: c.crit }, KP.minDays, KP.minN), at: s.on ? s.at : null, look: c.day }; } },
  { key: 'maker', ko: '💱 매수호가 대기', who: 'BLITZ', kind: 'order', fam: true, m: ARMS.length, eff: '보통 회의 매수를 매수호가에 걸고 기다림 (주문 방식이 바뀌어 같이 묶음)',
    read: cfg => { const s = makerState(), A = s.look?.arms || {}, a = s.on || ARMS.slice().sort((x, y) => near(ev(A[y], MAKER.minDays, MAKER.minN)) - near(ev(A[x], MAKER.minDays, MAKER.minN)))[0];
      return { mode: mode3(makerMode(cfg)), on: !!s.on, was: !!s.at, ev: ev(A[a], MAKER.minDays, MAKER.minN), at: s.on ? s.at : null, look: s.look?.day, sub: ARM_SHORT[a] }; } },
  { key: 'rescue', ko: '🔍 구조 매수', who: 'ZEN', kind: 'buy-more', fam: true, eff: '문턱 아래 "살 만함" 후보 하나를 삼 (1시간 2번)',
    read: cfg => { const s = rescueState() || {}, l = s.last || {}; return { mode: mode3(cfg?.rescueBuy), on: s.mode === 'live', pOk: s.mode === 'live' && probPassed(l.pB, l.pd), was: (s.hist || []).some(h => h?.k === 'revert'), ev: ev({ ...l, m: l.day }, RESCUE.minDays, RESCUE.minN), at: s.mode === 'live' ? s.since : null, look: kday(l.at) }; } },
  { key: 'theme', ko: '🧩 테마 동반 상승', who: 'VIBE', kind: 'buy-more', fam: true, eff: '덜 오른 같은 테마 코인에 바로 회의',
    read: cfg => { const s = themeState() || {}, l = s.last || {}; return { mode: laneOf(cfg), on: s.mode === 'live', pOk: s.mode === 'live' && probPassed(l.pB, l.pd), was: (s.hist || []).some(h => h?.k === 'revert'), ev: ev({ ...l, m: l.day }, THEME.minDays, THEME.minN), at: s.mode === 'live' ? s.since : null, look: kday(l.at) }; } },
  { key: 'news', ko: '📰 뉴스 신호', who: 'NOVA', kind: 'buy-more', fam: true, eff: '새 호재 기사에 바로 회의',
    read: cfg => { const g = load('newsGate', {}) || {}, log = load('newsLog', []) || [], D = newsDays(g.from && !g.on ? log.filter(x => x.at > g.from) : log), P = g.on && g.at ? newsDays(probWin(log.filter(x => x.at > g.at), x => new Date(x.at + 9 * 3600e3).toISOString().slice(0, 10))) : null;
      return { mode: cfg?.newsWatch === false ? 'off' : 'auto', on: g.on === true, was: !g.on && !!g.at, pOk: !!P && probPassed(P.B, P.mean), ev: ev({ B: D.B, n: D.n, m: D.mean, t: D.t, crit: rnd(newsCrit(D.B), 2) }, NEWSW.minDays, NEWSW.minN), at: g.on ? g.at : null, look: g.seen || '', sub: !g.on && g.up ? `${g.up}/${NEWSW.looks}번 연속` : '' }; } },
  // ⚡ v226.35 코인니스 속보 (📰 뉴스 신호와 같은 관문 · 따로 증명 · 📋 묶음 K 에 하나 더)
  { key: 'newsCn', ko: '⚡ 코인니스 속보', who: 'NOVA', kind: 'buy-more', fam: true, eff: '코인니스 새 호재 속보에 바로 회의 · 기찬 회의 기사에 넣음',
    read: cfg => { const g = load('newsGateCn', {}) || {}, log = load('newsLogCn', []) || [], md = cnMode(cfg), D = newsDays(g.from && !g.on ? log.filter(x => x.at > g.from) : log), P = g.on && g.at ? newsDays(probWin(log.filter(x => x.at > g.at), x => new Date(x.at + 9 * 3600e3).toISOString().slice(0, 10))) : null;
      return { mode: md === 'on' ? 'shadow' : md, on: g.on === true, was: !g.on && !!g.at, pOk: !!P && probPassed(P.B, P.mean), ev: ev({ B: D.B, n: D.n, m: D.mean, t: D.t, crit: rnd(newsCrit(D.B), 2) }, NEWSW.minDays, NEWSW.minN), at: g.on ? g.at : null, look: g.seen || '', sub: !g.on && g.up ? `${g.up}/${NEWSW.looks}번 연속` : '' }; } },
  { key: 'talkUp', ko: '🗣 복기 교훈 (더 벌었음)', who: 'CHIEF', kind: 'buy-more', fam: true, eff: '증명된 교훈 한 줄을 다인·승우 지시문에',
    read: cfg => { const ls = (talkState()?.lessons || []).filter(l => l?.rule?.effect !== 'worse'), on = ls.filter(l => l.st === 'proven' && !l.thin), b = best(ls.filter(l => l.st === 'shadow').map(l => ev({ B: l.pf?.days, n: l.pf?.n, m: l.pf?.diff, t: l.pf?.t, crit: l.pf?.crit }, TALK.minDays, TALK.minN)));
      return { mode: capOf(cfg) > 0 ? 'auto' : 'off', on: on.length > 0, was: ls.some(l => l.st === 'expired'), ev: on.length ? ev({ B: on[0].pf?.days, n: on[0].pf?.n, m: on[0].pf?.diff, t: on[0].pf?.t, crit: on[0].pf?.crit }, TALK.minDays, TALK.minN) : b || ev({}, TALK.minDays, TALK.minN), at: on.length ? on[0].pAt : null, look: '', sub: on.length ? `${on.length}개` : '' }; } },
  { key: 'fast', ko: '⚡ 빠른 돌파', who: 'SIM', kind: 'buy-more', fam: true, eff: '박스 돌파를 회의 없이 작게 바로 삼',
    read: (cfg, now) => { const g = fastGate(cfg, now), T = g.T || {}; return { mode: cfg?.fastLane === false || cfg?.mode === 'hand' ? 'off' : 'auto', on: g.on === true, was: false, ev: ev({ B: T.m, n: T.n, m: T.mean, t: T.t, crit: T.onT }, FAST.minM, FAST.minC, 1, '12시간 칸'), at: g.on ? g.st?.at : null, look: '', sub: g.s === 'cand' ? '새 신호로 확인 중' : '' }; } },
  { key: 'protRel', ko: '🛡 보호 장치 자동 풀기', who: 'GUARD', kind: 'buy-more', fam: true, m: PROTG.m, eff: '막았을 때 샀다면이 확실히 + 인 보호 규칙을 풂 (막던 매수가 다시 생김)',
    read: (cfg, now) => { const md = cfg?.mode === 'live' || cfg?.mode === 'hand' ? cfg.mode : 'dry', st = (load('protOff', {}) || {})[md] || {}, ks = Object.keys(PROT_LABEL), on = ks.filter(k => st[k]?.off === true), k = on[0] || ks.slice().sort((a, b) => near(ev(st[b]?.chk, PROTG.minDays, PROTG.minN)) - near(ev(st[a]?.chk, PROTG.minDays, PROTG.minN)))[0], s = st[k] || {};
      return { mode: cfg?.protectAuto === false || cfg?.protect === false ? 'off' : 'auto', on: on.length > 0, was: ks.some(x => !st[x]?.off && st[x]?.from), ev: ev(s.chk, PROTG.minDays, PROTG.minN), at: on.length ? s.at : null, look: s.chk?.day, sub: `${PROT_LABEL[k]}${on.length > 1 ? ` 외 ${on.length - 1}개` : ''}` }; } },
  { key: 'evGate', ko: '🎯 기대 수익 관문', who: 'ZEN', kind: 'buy-more', fam: true, m: EV.thrs.length, eff: '기대 수익 ≥ 문턱이면 기준 아래 후보도 회의에 (기대 − 는 보류 · 처음 5일 ×0.5)',
    read: cfg => { const g = evState().g || {}, l = g.look || {}, on = g.open === true;
      return { mode: evMode(cfg), on, was: !on && !!g.cut, pOk: on && g.full === true && probPassed(l.pB, l.pM), ev: ev({ B: l.D, n: l.n, m: l.m, t: l.t, crit: l.crit }, EV.minDays, EV.minN), at: on ? g.at : null, look: l.day, sub: `${fin(l.th) ? `문턱 ${l.th}%` : '문턱 없음'}${on && !g.full ? ' · 시험 기간' : ''}${!on && g.up ? ` · ${g.up}/${EV.looks}번 연속` : ''}` }; } },
  { key: 'tourney', ko: '🏆 알고리즘 토너먼트', who: 'ZEN', kind: 'buy-more', fam: true, m: 4, eff: '증명된 우승 방식으로 회의 후보를 고름 (🎯 이기면 관문에 맡김 · 처음 5일 ×0.5)',
    read: cfg => { const g = tnState().g || {}, l = g.look || {}, on = g.open === true, eg = evState().g || {}, evOn = evMode(cfg) === 'auto' && eg.open === true && eg.mode === 'auto';
      const blk = on && (g.blk ? '🎯 관문이 열려 쉼' : g.w === 'ev' && !evOn ? '🎯 관문에 맡김 (관문 닫힘)' : ''); // 🔧 v183 켜졌지만 아무것도 못 들임
      return { mode: tnMode(cfg), on, blk, was: !on && !!g.cut, pOk: on && g.full === true && probPassed(l.pB, l.pM), ev: ev({ B: l.D, n: l.n, m: l.m, t: l.t, crit: l.crit }, TN.minDays, TN.minN), at: on ? g.at : null, look: l.day, sub: `${on ? `우승 ${P_KO[g.w] || g.w}${g.full ? '' : ' · 시험 기간'}${blk ? ` · ${blk}` : ''}` : l.w ? `앞선 선수 ${P_KO[l.w] || l.w}` : '우승자 없음'}${!on && g.up ? ` · ${g.up}/${TN.looks}번 연속` : ''}` }; } },
  { key: 'cnBonus', ko: '🤝 합의 가점', who: 'ZEN', kind: 'buy-more', fam: true, eff: `분석 직원 ${CNB.k}/6↑ 산다 · 합의 기대 + 면 기준 바로 아래 후보 합계 +${CNB.bonus} (처음 ${CNB.stageDays}일 ×${CNB.stageX})`,
    read: cfg => { const g = cnbState().g || {}, l = g.look || {}, on = g.open === true;
      return { mode: cnbMode(cfg), on, was: !on && !!g.cut, pOk: on && g.full === true && probPassed(l.pB, l.pM), ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, CNB.minDays, CNB.minN), at: on ? g.at : null, look: l.day, sub: `${on && !g.full ? '시험 기간' : ''}${!on && g.up ? `${g.up}/${CNB.looks}번 연속` : ''}` }; } },
  { key: 'bigLane', ko: '🐘 큰 코인 4시간', who: 'SIM', kind: 'buy-more', fam: true, eff: `큰 코인 ${BIG_COINS.length}개 (BTC·ETH·XRP·SOL·DOGE…) 4시간 보유 신호에 바로 회의 (산 것만 4시간 계획 · 처음 ${BIG.stageDays}일 ×${BIG.stageX})`,
    read: cfg => { const g = bigState().g || {}, l = g.look || {}, on = g.open === true;
      return { mode: bigMode(cfg), on, was: !on && !!g.cut, pOk: on && g.full === true && probPassed(l.pB, l.pM), ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, BIG.minDays, BIG.minN), at: on ? g.at : null, look: l.day, sub: `${on && !g.full ? '시험 기간' : ''}${!on && g.up ? `${g.up}/${BIG.looks}번 연속` : ''}` }; } },
  { key: 'bigDca', ko: '🐘 큰 코인 나눠 사기', who: 'SIM', kind: 'buy-more', fam: true, eff: `🐘 로 살 때 반 먼저 · 내리면 나눠 더 (합계 ≤ 한 번에 금액 · 손절선 그대로 · 짝 비교로 증명)`,
    read: cfg => { const g = dcaState().g || {}, l = g.look || {}, on = g.open === true;
      return { mode: dcaMode(cfg), on, was: !on && !!g.cut, pOk: on && probPassed(l.pB, l.pM), ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, BIGDCA.minDays, BIGDCA.minN), at: on ? g.at : null, look: l.day, sub: `${on && !(l.pB >= FAM.probMax) ? '시험 기간' : ''}${!on && g.up ? `${g.up}/${BIGDCA.looks}번 연속` : ''}` }; } },
  // ✂ v226.26 스캘핑 나눠 사기: 매수 수·합계 금액은 그대로(이하)지만 스캘핑 자동 매수 전부의 주문 방식이 바뀜 → 💱 처럼 📋 묶음(K)에 넣음 · ⚙ on = 증명 없이 켬
  { key: 'scalpSplit', ko: '✂ 스캘핑 나눠 사기', who: 'BLITZ', kind: 'order', fam: true, eff: `스캘핑 자동 매수를 반 먼저 · ${SSP.waitMin}분 안 눌렸다 버티면 나머지 반 (합계 ≤ 한 번에 · 손절선 그대로 · 짝 비교 · 운 거르기)`,
    read: cfg => { const g = sspState().g || {}, l = g.look || {}, md = sspMode(cfg), on = md === 'on' || g.open === true;
      return { mode: md === 'off' ? 'off' : 'auto', on, was: !on && !!g.cut, pOk: g.open === true && probPassed(l.pB, l.pM), ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, SSP.minDays, SSP.minN), at: g.open ? g.at : null, look: l.day, sub: `${md === 'on' ? '⚙ 켬 (증명 없이)' : g.open && !(l.pB >= FAM.probMax) ? '시험 기간' : ''}${!on && g.up ? `${g.up}/${SSP.looks}번 연속` : ''}` }; } },
  { key: 'chartFeat', ko: '📊 차트 특징', who: 'SIM', kind: 'buy-more', fam: true, m: 2, eff: `여러 봉 오름 맞음 +${CF.adj.up} · 바로 위 저항 ${CF.adj.nR} · 바로 아래 지지 +${CF.adj.nS} (증명된 칸만 점수 조정)`,
    read: cfg => { const st = cfState(), on = CF_KEYS.find(k => st[k]?.on === true), k = on || CF_KEYS.slice().sort((a, b) => near(ev(st[b]?.look, CF.minDays, CF.minN, b === 'nR' ? -1 : 1)) - near(ev(st[a]?.look, CF.minDays, CF.minN, a === 'nR' ? -1 : 1)))[0], g = st[k] || {}, l = g.look || {};
      return { mode: cfMode(cfg), on: !!on, was: CF_KEYS.some(x => st[x]?.cut && !st[x]?.on), pOk: !!on && probPassed(l.pB, l.pM), ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, CF.minDays, CF.minN, k === 'nR' ? -1 : 1), at: on ? g.at : null, look: l.day, sub: `${CF_KO[k]}${!on && g.up ? ` ${g.up}/${CF.looks}번 연속` : ''}` }; } },
  // 🗜 v226.29 유진 히스토그램 매매 (⚙ sqzHist · 기본 자동 = 그림자 → 증명되면 실전 · 데스크 증명과 따로 · 🗜 풀림 길과 짝 비교 > 0 도 필요)
  { key: 'sqzHist', ko: '🗜 유진 히스토그램 매매', who: 'DESK', kind: 'buy-more', fam: false, sep: true, /* 🔧 고침 2: 📋 묶음 K 밖 (유진 기존 매매와 따로) · 자기 기준 K+1 */ eff: '유진 코인 15개에서 스퀴즈 막대 2봉 오름 + 막 풀림 + 1시간 위 → 다음 봉에 삼 · 막대 2봉 줄면 팖 (첫 20번 ×0.5 · 보유 2)',
    read: cfg => { const v = sqhLoad(), c = v.chk || sqhProof(v.rows), md = sqhModeOf(cfg), on = sqhLive(cfg, v), p = v.post || {};
      return { mode: md === 'off' ? 'off' : 'auto', on, was: !!v.was, pOk: on && md === 'auto' && probPassed(p.B, p.m), ev: ev({ B: c.B, n: c.n, m: c.mean, t: c.t, crit: c.crit }, SQH.minDays, SQH.minN), at: on ? v.at || null : null, look: v.day, sub: `${cfg?.deskMode === 'off' || cfg?.mode === 'hand' ? '유진 데스크 꺼짐 → 쉼 · ' : ''}${md === 'on' ? '⚙ 바로 실전 · ' : ''}🗜 풀림 길 대비 ${c.pm == null ? '—' : `${c.pm > 0 ? '+' : ''}${c.pm}%p`}` }; } },
  // 🟡 유진 시험 매수 (⚙ deskTrial · 기본 켬 · 🟢 아닌 코인 중 손해 아님 + 줄인 점수 > 0 → ×0.5 · 하루 6번 · 최근 시험 15번 합 < 0 → 3일 쉼) · 📋 묶음 K 밖 (유진 매매와 따로)
  { key: 'deskTrial', ko: '🟡 유진 시험 매수', who: 'DESK', kind: 'buy-more', fam: false, sep: true, eff: `증명 전·손해 아닌 코인도 줄인 점수 > 0 이면 ×${TRL.half} 실전 (하루 ${TRL.day}번 · 최근 ${TRL.n}번 합계 < 0 이면 3일 쉼)`,
    read: cfg => { const ds = load('deskSt', null) || {}, T = ds.trial || {}, md = deskTrialOf(cfg), on = md === 'auto' && !(T.off && Date.now() < (+T.off.until || 0)); let r = { n: 0, sum: 0 }; try { r = trialRecent(load('journal', []), { mode: cfg?.mode || null, from: T.from || 0 }); } catch { /* 못 읽음 */ }
      return { mode: md === 'off' ? 'off' : 'auto', on, was: !!(T.off || T.was), ev: ev({ n: r.n }), at: null, look: '', sub: `${T.off && !on ? `${kday(+T.off.until)} 까지 쉼 (합계 ${Math.round(T.off.sum || 0).toLocaleString()}원) · ` : ''}최근 ${r.n}/${TRL.n}번 ${Math.round(r.sum).toLocaleString()}원 · 오늘 ${trialDayN(ds)}/${TRL.day}번` }; } },
  // 📏 유진 손절 폭 ATR 맞춤 (⚙ deskWide · 기본 켬 · 1.2% 넘으면 상한 clamp(1.2, 2.5×ATR, 2.5) · 크기 ×1.2÷손절% · 최근 넓은 손절 15번 합 < 0 → 3일 1.2% 고정) · 📋 묶음 K 밖
  { key: 'deskWide', ko: '📏 유진 손절 폭 ATR 맞춤', who: 'DESK', kind: 'buy-more', fam: false, sep: true, eff: `손절 자리가 ${DW.base}%보다 멀어도 ${DW.atrK}×ATR(최대 ${DW.max}% · 손실 한도 안)까지 삼 · 크기 ×${DW.half}×(${DW.base}÷손절%) · 하루 ${DW.day}번 (최근 ${DW.n}번 합계 < 0 이면 3일 ${DW.base}% 고정)`,
    read: cfg => { const ds = load('deskSt', null) || {}, W = ds.wide || {}, md = deskWideOf(cfg), on = md === 'auto' && !(W.off && Date.now() < (+W.off.until || 0)); let r = { n: 0, sum: 0 }; try { r = wideRecent(load('journal', []), { mode: cfg?.mode || null, from: W.from || 0 }); } catch { /* 못 읽음 */ }
      return { mode: md === 'off' ? 'off' : 'auto', on, was: !!(W.off || W.was), ev: ev({ n: r.n }), at: null, look: '', sub: `${W.off && !on ? `${kday(+W.off.until)} 까지 ${DW.base}% 고정 (합계 ${Math.round(W.off.sum || 0).toLocaleString()}원) · ` : ''}최근 ${r.n}/${DW.n}번 ${Math.round(r.sum).toLocaleString()}원 · 오늘 ${wideDayN(ds)}/${DW.day}번 (×${DW.half})` }; } },
  // ── 덜 사게 하는 장치 (기준 그대로) ──
  // 👀⚡🔧🪜 v228.45 유진 업그레이드 (⚙ yjUp · yjFlow · yjTune · yjLadder · 기본 자동 = 그림자 먼저 → 증명되면 실전 · 자동 되돌리기) · 📋 묶음 K 밖 (자기 증명)
  ...[['yjUp', 'uplead', '👀 유진 업비트 먼저 오름', '업비트가 30초 안에 먼저 오르고 빗썸이 절반도 못 따라오면 바로 삼 (목표 = 남은 차이 + 0.1% · 데스크 손절)'], ['yjFlow', 'flow', '⚡ 유진 체결 몰림', '30초 매수 비율 70%↑ · 거래대금 평소 ×3↑ · 막 오르기 시작하면 매수호가에 삼 (데스크 목표·손절)']].map(([key, k, ko, eff]) => ({ key, ko, who: 'DESK', kind: 'buy-more', fam: false, sep: true, eff: `${eff} · 그림자 30묶음·t ≥ 2 증명 뒤 실전 · 첫 20번 ×0.5 · 최근 15번 손해면 3일 그림자`,
    read: cfg => { const Y = (load('deskSt', null) || {}).yj || {}, S = Y[k] || {}, md = yjModeOf(cfg, key), off = S.off && Date.now() < +S.off.until, pf = S.pf || {}; return { mode: md, on: md === 'auto' && !!pf.ok && !off, was: !!(S.off || S.was), ev: ev({ n: pf.n, m: pf.m, t: pf.t, crit: 2 }), at: null, look: '', sub: `${off ? `${new Date(+S.off.until + 9 * 3600e3).toISOString().slice(5, 10)}까지 그림자 (합계 ${S.off.sum}%) · ` : ''}증명 ${pf.n ?? 0}묶음 평균 ${pf.m ?? '—'}% · t ${pf.t ?? '—'}` }; } })),
  { key: 'yjTune', ko: '🔧 유진 신호 기준 자동 조정', who: 'DESK', kind: 'info', fam: false, sep: true, eff: `신호 종류마다 핵심 기준(체결 분위·호가 분위·RSI·업비트 %·몰림)을 그림자+실전 줄 ${TU.N}개마다 한 칸씩 비용 뺀 기대가 나은 쪽으로 (${TU.minN}줄↑ · 기본의 70~150% · 바뀐 기준 실전 20번 손해면 기본값)`,
    read: cfg => { const T = ((load('deskSt', null) || {}).yj || {}).tn || {}, md = yjModeOf(cfg, 'yjTune'), ch = Object.values(T.k || {}).some(x => Object.keys(x?.v || {}).length); return { mode: md, on: md === 'auto' && ch, was: Object.values(T.k || {}).some(x => x?.off), ev: ev({}), at: null, look: '', sub: tuneLine(T, cfg) }; } },
  { key: 'yjLadder', ko: '🪜 유진 나눠 사기', who: 'DESK', kind: 'order', fam: false, sep: true, eff: `데스크 지정가 매수를 반은 지금 · 반은 −${LD.k}×ATR(1분) 지정가 60초로 (손절선 그대로 · 반이 최소 주문보다 작으면 한 번에) · 그림자 ${LD.minN}번↑ 평균 > 0 · t > ${LD.tMin} 뒤 실전`,
    read: cfg => { const S = (((load('deskSt', null) || {}).yj || {}).lad) || {}, md = yjModeOf(cfg, 'yjLadder'), off = S.off && Date.now() < +S.off.until, pf = S.pf || {}; return { mode: md, on: md === 'auto' && !!pf.ok && !off, was: !!(S.off || S.was), ev: ev({ n: pf.n, m: pf.m, t: pf.t, crit: LD.tMin }), at: null, look: '', sub: `${off ? '3일 그림자 · ' : ''}${pf.why || '기록 쌓는 중'}` }; } },
  // 🎯🔍 v226.19 유진 1시간 교체 · 다인 규칙 끄기 · 다인 회색 ×0.5 (⚙ 기본 그림자 · 📋 묶음 · 🎯 v226.24 1시간 교체만 기본 자동)
  { key: 'deskSwap', ko: '🎯 유진 1시간 교체', who: 'DESK', kind: 'buy-more', fam: true, eff: '근무 중 1시간마다 확실히 나은 후보 코인으로 바꿈 (보유·⛔ 코인 제외 · 1시간 2번)',
    read: cfg => { const s = swLoad(); const md = swapModeOf(cfg); return { mode: md, on: md === 'auto' && s.on === true, was: !!s.was, ev: ev(s.chk, SW.minDays, SW.minProof), at: s.on ? s.at : null, look: s.day }; } },
  { key: 'inspRule', ko: '📏 다인 규칙 끄기', who: 'INSP', kind: 'buy-more', fam: true, m: 7, eff: '이긴 후보를 확실히 막는 임시 규칙만 끔 (되돌림 있음)',
    read: cfg => { const st = ruleState(), md = ydMode(cfg, 'inspRule'), sc = st.sc || {}, ids = Object.keys(sc), off = Object.keys(st.off || {}); const b = ids.sort((x, y) => near(ev(sc[y], RULE.minDays, RULE.minN)) - near(ev(sc[x], RULE.minDays, RULE.minN)))[0];
      return { mode: md, on: md === 'auto' && off.length > 0, was: false, ev: ev(b ? sc[b] : {}, RULE.minDays, RULE.minN), at: off.length ? Math.min(...off.map(k => +st.off[k]?.at || Infinity)) : null, look: st.day, sub: off.length ? `${off.length}개 꺼짐` : b || '' }; } },
  { key: 'inspGray', ko: '🌫 다인 회색 구간 ×0.5', who: 'INSP', kind: 'buy-more', fam: true, eff: '다인 문턱 근처 후보를 막지도 다 사지도 않고 ×0.5',
    read: cfg => { const st = grayState(), md = ydMode(cfg, 'inspGray'); return { mode: md, on: md === 'auto' && st.on === true, was: false, ev: ev(st.chk, GRAY.minDays, GRAY.minN), at: st.on ? st.at : null, look: st.day }; } },
  { key: 'brake', ko: '🛑 통과 구간 브레이크', who: 'VIBE', kind: 'buy-less', fam: false, eff: '손해난 분위기의 기준 점수를 올림',
    read: cfg => { const br = barState().br || {}, on = REGS.find(g => br[g]?.b > 0), g = on || REGS.slice().sort((a, b) => near(ev(br[b]?.chk, BAR.minDays, BAR.minN, -1)) - near(ev(br[a]?.chk, BAR.minDays, BAR.minN, -1)))[0], s = br[g] || {};
      return { mode: mode3(barMode(cfg)), on: !!on, was: false, ev: ev(s.chk, BAR.minDays, BAR.minN, -1), at: on ? s.at : null, look: s.chk?.day, sub: on ? `${REG_KO[g]} +${s.b}` : REG_KO[g] }; } },
  { key: 'hour', ko: '🕒 나쁜 시간대 쉼', who: 'CONS', kind: 'buy-less', fam: false, eff: '증명된 3시간 칸엔 새 매수만 쉼',
    read: cfg => { const bl = hourState().bl || {}, ks = Object.keys(bl), on = ks.filter(b => bl[b]?.off === true), b = on[0] ?? ks.sort((x, y) => near(ev({ ...bl[y]?.look, t: bl[y]?.look?.pt }, HOUR.minDays, HOUR.minN, -1)) - near(ev({ ...bl[x]?.look, t: bl[x]?.look?.pt }, HOUR.minDays, HOUR.minN, -1)))[0], s = bl[b] || {};
      return { mode: mode3(hourMode(cfg)), on: on.length > 0, was: ks.some(x => bl[x]?.at && !bl[x]?.off), ev: ev({ ...s.look, t: s.look?.pt }, HOUR.minDays, HOUR.minN, -1), at: on.length ? s.at : null, look: s.look?.day, sub: b != null ? `${+b * HOUR.w}~${(+b + 1) * HOUR.w}시${on.length > 1 ? ` 외 ${on.length - 1}칸` : ''}` : '' }; } },
  { key: 'fee', ko: '💸 비용 문턱 학습', who: 'BLITZ', kind: 'buy-less', fam: false, eff: '남는 몫이 작은 거래를 덜 삼 (문턱 올리기만)',
    read: cfg => { const t = flState().t || {}, up = TIERS.filter(T => +t[T]?.th > FL.base + 1e-9), cand = TIERS.map(T => +t[T]?.up || 0);
      return { mode: mode3(flMode(cfg)), on: up.length > 0, was: false, ev: { ...ev({}, 0, 0), prog: Math.max(...cand, 0) / FL.looks, txt: TIERS.map(T => `${TIER_KO[T].split(' ')[0]} ${+t[T]?.th || FL.base}%`).join(' · ') }, at: null, look: t[TIERS[0]]?.chk?.day }; } },
  { key: 'kimpPen', ko: '🔺 김프 급등 벌점', who: 'DIANA', kind: 'buy-less', fam: false, eff: '김프가 갑자기 뛴 코인을 회의 후보에서 뺌',
    read: cfg => { const s = kpState().pen || {}, c = s.chk || {}; return { mode: mode3(kpMode(cfg)), on: s.on === true, was: !!s.at && !s.on, ev: ev({ B: c.S?.B, n: c.S?.n, m: c.vs, t: c.vsT, crit: c.crit }, KP.minDays, KP.minN, -1), at: s.on ? s.at : null, look: c.day, sub: !s.on && s.why === 'age' ? `켠 지 ${KP.maxOnDays}일 넘도록 끄기 증거 모자라 꺼짐 · 처음부터 다시 증명` : '' }; } }, // 🔧 v178 김프 끄기 (age)
  { key: 'insp', ko: '🔍 감사관 다인 거부권', who: 'INSP', kind: 'buy-less', fam: false, eff: '증명되면 승우 결재 전에 안 살 후보를 거름',
    read: cfg => { const s = inspState() || {}, l = s.last || {}; return { mode: ['auto', 'shadow', 'off'].includes(cfg?.inspectPanel) ? cfg.inspectPanel : 'off', on: s.mode === 'live' && cfg?.inspectPanel !== 'off', was: !!s.rev, ev: ev({ ...l, m: l.day }, PROOF.minDays, PROOF.minN), at: s.mode === 'live' ? s.since : null, look: kday(l.at) }; } },
  { key: 'talkDown', ko: '🗣 복기 교훈 (덜 벌었음)', who: 'CHIEF', kind: 'buy-less', fam: false, eff: '증명된 조심할 조건 한 줄을 다인·승우 지시문에',
    read: cfg => { const ls = (talkState()?.lessons || []).filter(l => l?.rule?.effect === 'worse'), on = ls.filter(l => l.st === 'proven' && !l.thin), pick = on[0] || null, b = best(ls.filter(l => l.st === 'shadow').map(l => ev({ B: l.pf?.days, n: l.pf?.n, m: l.pf?.diff, t: l.pf?.t, crit: l.pf?.crit }, TALK.minDays, TALK.minN, -1)));
      return { mode: capOf(cfg) > 0 ? 'auto' : 'off', on: on.length > 0, was: ls.some(l => l.st === 'expired'), ev: pick ? ev({ B: pick.pf?.days, n: pick.pf?.n, m: pick.pf?.diff, t: pick.pf?.t, crit: pick.pf?.crit }, TALK.minDays, TALK.minN, -1) : b || ev({}, TALK.minDays, TALK.minN, -1), at: pick ? pick.pAt : null, look: '', sub: on.length ? `${on.length}개` : '' }; } },
  { key: 'macro', ko: '📅 큰 경제 일정 쉬기', who: 'CONS', kind: 'buy-less', fam: false, rule: true, eff: 'FOMC·CPI 30분 전~60분 뒤 새 매수 쉼 (규칙 · 증명 없음)',
    read: cfg => ({ mode: macroOn(cfg) ? 'auto' : 'off', on: macroOn(cfg), was: false, ev: { ...ev({}, 0, 0), txt: '정해진 일정 규칙' }, at: null, look: '' }) },
  { key: 'cnSplit', ko: '🤝 의견 갈림 조심', who: 'CONS', kind: 'buy-less', fam: false, eff: '분석 직원 6명 의견이 크게 갈린 후보는 크기 ×0.5',
    read: cfg => { const s = tnState().sp || {}, l = s.look || {}; return { mode: splitMode(cfg), on: s.on === true, was: !s.on && !!s.cut, ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, SPLIT.minDays, SPLIT.minN, -1), at: s.on ? s.at : null, look: l.day, sub: !s.on && s.up ? `${s.up}/${SPLIT.looks}번 연속` : '' }; } },
  // 🗳 v226.12 크기만 바꿈 (매수 수 그대로) · ✖ 조합처럼 크기를 키울 수 있어 📋 묶음(K)에 넣음 (🔧 v226.12 검사) · 증명 기준 = 묶음 기준(riskCrit)
  { key: 'voteSize', ko: '🗳 다수결 크기', who: 'ACE', kind: 'size', fam: true, eff: `분석 직원 찬성 ≥5/6 ×${VS.hi} (6/6 ×${VS.all}) · ≤2/6 ×${VS.lo} · 승우가 산 매수만 · 한도 안`,
    read: cfg => { const s = vsState().a || {}, l = s.look || {}; const lv = vsMode(cfg) === 'live', rs = lv && !!vsRest(); return { mode: vsMode(cfg), on: lv ? !rs : s.on === true, was: rs || (!s.on && !!s.cut), ev: ev({ B: l.B, n: l.n, m: l.m, t: l.t, crit: l.crit }, VS.minDays, VS.minN), at: s.on ? s.at : null, look: l.day, sub: !s.on && s.up ? `${s.up}/${VS.looks}번 연속` : '' }; } },
  // ── 방식 (매수 수는 그대로 지킴 · 자기 기준) ──
  // 📡 v228.45 지훈 업그레이드 (보유 감시 · 손절선 올리기만 · 매수 수 그대로 → 자기 기준)
  { key: 'jhUp', ko: '👀 지훈 업비트 먼저 보기', who: 'WATCH', kind: 'exit', fam: false, eff: '보유 코인이 업비트에서 먼저 빠지면 손절선을 현재가 바로 아래로 (증명 뒤 · 시장가 매도 없음)', read: cfg => jhLever('jhUp', cfg) },
  { key: 'jhCal', ko: '📊 지훈 결정 성적 보정', who: 'WATCH', kind: 'exit', fam: false, eff: '채점상 나쁜 매도 회의 결정 칸 → 손절선 올림 (그림자 15건 이기면)', read: cfg => jhLever('jhCal', cfg) },
  { key: 'jhFlow', ko: '⚡ 지훈 체결 흐름', who: 'WATCH', kind: 'exit', fam: false, eff: '30초 매도 쏠림 + 거래 급증 → 손절선을 30초 저가 아래로 (증명 뒤)', read: cfg => jhLever('jhFlow', cfg) },
  { key: 'taroPromo', ko: '📈 민재 코드 승격', who: 'TARO', kind: 'info', fam: false, eff: '민재 AI 점수 대신 코드 점수 (기준 넘는 비율 5%p 안으로 지킴)',
    read: cfg => { const s = load(PROMO_KEY, null) || {}; return { mode: cfg?.taroPromote === false ? 'off' : 'auto', on: s.on === true, was: !s.on && s.since != null, ev: ev({ B: s.blocks, n: s.n, m: s.mean, t: s.t, crit: PROMO.t }, PROMO.minM, PROMO.minN, 1, '2시간 칸'), at: s.on ? s.since : null, look: '' }; } },
  { key: 'taroLearn', ko: '🔧 민재 코드 학습 공식', who: 'TARO', kind: 'info', fam: false, eff: '배운 무게로 코드 점수 (새 회의로 한 번 더 확인한 뒤)',
    read: () => { const s = load(TL_KEY, null) || {}; return { mode: 'auto', on: s.on === true, was: false, ev: { ...ev({}, 0, 0), txt: s.cand ? '고정한 공식을 새 회의로 확인 중' : s.on ? '쓰는 중' : '시험 전' }, at: s.on ? s.at : null, look: '' }; } },
  { key: 'aceCode', ko: '🤖 승우 코드 판정', who: 'ACE', kind: 'info', fam: false, eff: '기본 끔: 승우는 AI 로만 결재 (⚙에서 켜면 분명한 경우만 코드가 대신 · 일치 90%↑ · 5번 중 1번 검산)',
    read: cfg => { const s = aceStats(), ok = k => { try { return aceGate(load('aceShadow', []), k).on; } catch { return false; } }, on = cfg?.aceCode === true && (ok('BUY') || ok('HOLD')); // 🧠 v226.17 직접 켠 경우만 · 🔧 v226.16 검사: 실제 켜짐과 같게
      return { mode: cfg?.aceCode === true ? 'auto' : 'off', on, was: false, ev: { ...ev({ B: s.n, n: s.n }, ACE_CODE.minN, ACE_CODE.minN, 1, '판정'), txt: `매수 ${s.buy.n}번 일치 ${s.buy.agree ?? '—'}% · 보류 ${s.hold.n}번 일치 ${s.hold.agree ?? '—'}% (기준 ${ACE_CODE.minN}번 · ${ACE_CODE.agree}%)` }, at: null, look: '' }; } },
  { key: 'voteEsc', ko: '⚖ 갈리면 AI로', who: 'ACE', kind: 'info', fam: false, eff: '승우 AI로만이라 안 씀 (🤖 승우 코드 판정을 ⚙에서 켰을 때만 · 코드 판정인데 표가 크게 갈리면 진짜 승우에게)',
    read: cfg => { const s = vsState().b || {}, l = s.look || {}; const used = cfg?.aceCode === true; // 🧠 v226.17 묶음: 승우 AI로만(기본)이면 갈릴 코드 판정이 없음 → 끔으로 보임
      return { mode: used ? escMode(cfg) : 'off', on: used && s.on === true, was: !s.on && !!s.cut, ev: { ...ev({ B: l.days, n: l.nS }, VS.escMinDays, VS.escMinN, -1, '날짜'), txt: `갈린 코드 매수 ${l.nS ?? 0}/${VS.escMinN}번 평균 ${l.mS ?? '—'}% · 안 갈림 ${l.nN ?? 0}번 ${l.mN ?? '—'}% · t ${l.t ?? '—'} / −${VS.escT}` }, at: s.on ? s.at : null, look: l.day }; } },
  { key: 'exitPick', ko: '📐 매도 방식 자동 선택', who: 'BLITZ', kind: 'info', fam: false, eff: '같은 후보 짝 시험을 통과한 매도 방식만',
    read: cfg => { const s = load('exitPick', null) || {}, on = !!s.pick && s.pick !== 'base'; return { mode: cfg?.exitPick === false ? 'off' : 'auto', on, was: false, ev: { ...ev({}, 0, 0), txt: on ? `방식 '${s.pick}'` : '기본 방식' }, at: on ? s.at : null, look: '' }; } },
  { key: 'scoreLearn', ko: '📐 점수 공식 학습 · 환산', who: 'ACE', kind: 'info', fam: false, eff: '시험 통과한 학습 공식·직원별 환산표로 합계',
    read: () => { const a = load(LEARN_KEY, null)?.on === true, b = load(CALIB_KEY, null)?.on === true; return { mode: 'auto', on: a || b, was: false, ev: { ...ev({}, 0, 0), txt: `학습 공식 ${a ? '씀' : '안 씀'} · 환산표 ${b ? '씀' : '안 씀'}` }, at: null, look: '' }; } },
  // ⚖️📐 v228.92 대표님 결정 (바로 실전 · 되돌림 규칙만)
  { key: 'wgtKeep', ko: '⚖️ 직원 무게 합계 유지', who: 'ACE', kind: 'info', fam: false, eff: '깎인 직원 몫을 다른 직원에게 (합계 그대로 · 최소 ×0.8 · 스캘핑 채점 30분)',
    read: cfg => { const s = wkState(), m = wkMode(cfg); return { mode: m === 'off' ? 'off' : 'auto', on: m !== 'off' && wkLive(cfg), was: s.ph === 'rest', ev: { ...ev({ B: s.n, n: s.n, m: s.mean, t: s.t, crit: WK.t }, 0, WK.n, -1, '거래'), txt: s.ph === 'rest' ? `↩ 쉬는 중 (바꾼 뒤 ${s.n}건 평균 ${s.mean}% · t ${s.t})` : '켬 · 나빠지면 3일 되돌림' }, at: s.at ?? null, look: '' }; } },
  // 📉 v228.98 대표님 결정 (바로 실전 · 되돌림 규칙만)
  { key: 'barLow', ko: '📉 기준 점수 반만 내리기', who: 'VIBE', kind: 'info', fam: false, eff: '매수 기준 1·1.5·2 → 0.75·1.25·1.75 (🛑 브레이크·🎯 관문 그대로)',
    read: cfg => { const s = blState(), m = blMode(cfg); return { mode: m === 'off' ? 'off' : 'auto', on: m !== 'off' && blOn(cfg), was: s.ph === 'rest', ev: { ...ev({ B: s.n, n: s.n, m: s.mean, t: s.t, crit: BL.t }, 0, BL.n, -1, '거래'), txt: s.ph === 'rest' ? `↩ 쉬는 중 (낮춘 기준 ${s.n}건 평균 ${s.mean}% · t ${s.t})` : '기준 0.75·1.25·1.75 · 나빠지면 3일 되돌림' }, at: s.at ?? null, look: '' }; } },
  // 🛒 v228.106 대표님 결정 'A: 사는 횟수 늘리기' (막는 곳마다 증명된 만큼 최대 3단계 · 단계마다 되돌림)
  { key: 'moreBuys', ko: '🛒 매수 횟수 늘리기', who: 'ZEN', kind: 'info', fam: false, eff: '💸 회의 전 점검 · 📝 근거 없는 다인 관망 · 🎯 유진 BTC 5분 · 🎯 유진 기대 수익을 증명된 단계만큼 풂 (크기·안전 규칙 그대로)',
    read: cfg => { const st = mbState(), m = mbMode(cfg), now = Date.now(), L = MB_G.map(g => [g, +st.g?.[g]?.lv || 0]), on = m === 'auto' && L.some(([, k]) => k >= 1), rest = MB_G.some(g => mbRest(g, now, st));
      const best = MB_G.map(g => st.g?.[g]?.p?.[(+st.g?.[g]?.lv || 0) + 1] || {}).sort((a, b) => (+b.n || 0) - (+a.n || 0))[0] || {};
      return { mode: m === 'off' ? 'off' : 'auto', on, was: rest, ev: { ...ev({ B: best.d, n: best.n, m: best.m, t: best.t, crit: MB.t }, MB.minDays, MB.minN, 1, '날짜'), txt: `단계 ${L.map(([g, k]) => `${MB_KO[g].split(' ')[0]}${k}`).join(' · ')}${m === 'shadow' ? ' (⚙ 기록만)' : ''}` }, at: null, look: '' }; } },
  // 👔 v228.111 대표님 승인 6가지 (바로 실전 · 하루 15건 · 항목마다·전체 손해면 3일 연습)
  { key: 'aceMore', ko: '👔 승우 매수 늘리기', who: 'ACE', kind: 'info', fam: false, eff: '저항만 이유인 관망·작게 사기·확신 조금 모자람·숫자 없는 관망 다시 묻기·2등도 → 작게 (안전 규칙 그대로)',
    read: cfg => { const m = amMode(cfg), now = Date.now(), rest = AM_G.filter(g => amRest(g, now)), st = amState(); const T = (() => { try { return (load('journal', []) || []).filter(t => t?.ai?.am && Number.isFinite(+t.pct)).slice(-AM.gN).map(t => ({ v: +t.pct })); } catch { return []; } })(), S = amStat(T);
      return { mode: m === 'off' ? 'off' : m === 'shadow' ? 'shadow' : 'auto', on: m === 'live' && rest.length < AM_G.length, was: rest.length > 0, ev: { ...ev({ B: S.n, n: S.n, m: S.m, t: S.t, crit: AM.gT }, 0, AM.gN, -1, '거래'), txt: `오늘 ${amToday(now, st)}/${AM.dayCap}건${rest.length ? ` · 쉼 ${rest.join('·')}` : ''}${m === 'shadow' ? ' (⚙ 연습)' : ''}` }, at: null, look: '' }; } },
  // 🚪 v228.97 대표님 결정 (바로 실전 · 되돌림 규칙만)
  { key: 'meetUnblock', ko: '🚪 회의 막힘 풀기', who: 'ZEN', kind: 'info', fam: false, eff: '약한 장에서 💪 혼자 강한 코인은 시장 하락분 빼고 회의 전 점검 (최대 +0.6 · 위험 회피 장 기준 1.5)',
    read: cfg => { const s = ubState(), m = ubMode(cfg); return { mode: m === 'off' ? 'off' : 'auto', on: m !== 'off' && ubLive(cfg), was: s.ph === 'rest', ev: { ...ev({ B: s.n, n: s.n, m: s.mean, t: s.t, crit: UB.t }, 0, UB.n, -1, '거래'), txt: s.ph === 'rest' ? `↩ 쉬는 중 (풀어서 산 ${s.n}건 평균 ${s.mean}% · t ${s.t})` : `켬 · 풀어서 연 회의 ${Array.isArray(s.m) ? s.m.length : 0}번 · 나빠지면 3일 되돌림` }, at: s.at ?? null, look: '' }; } },
  // 🤝 v228.102 다인 코드+하이쿠 같이 쓰기 (그림자 → 증명 → 🧮 심판 → 실전)
  { key: 'dainMix', ko: '🤝 다인 코드+하이쿠 같이', who: 'INSP', kind: 'info', fam: false, eff: '코드·Haiku 계획이 비슷하면 중간값 · 다르면 Haiku 가 한 번 더 정리 (예전 안전장치 그대로)',
    read: cfg => { const s = dxState(), m = dxMode(cfg), ph = dxPhase(s), g = dxStats(undefined, { from: ph === 'live' ? 0 : s.from || 0, base: ph === 'live' ? 'lb' : dxBase(cfg) }); return { mode: m === 'off' ? 'off' : 'auto', on: dxLive(cfg), was: ph === 'rest', ev: { ...ev({ B: g.n, n: g.n, m: fin(g.x) && fin(g.b) ? +(g.x - g.b).toFixed(3) : null, t: g.t, crit: DX.t }, 0, DX.minPairs, 1, '쌍'), txt: ph === 'rest' ? '↩ 쉬는 중 (예전 계획)' : `${g.n}/${DX.minPairs}쌍 · 비슷 ${g.sim} · 다시 정리 ${g.re}${g.winPct != null ? ` · 이긴 ${g.winPct}%` : ''}` }, at: s.at ?? null, look: '' }; } },
  { key: 'learnMore', ko: '📐 학습 공식 다른 직원에게도', who: 'DIANA', kind: 'info', fam: false, eff: '재윤·헌재·하준 코드 점수도 배운 무게로 (새 회의로 한 번 더 확인한 뒤)',
    read: cfg => { const s = lmState(), on = LM_WHO.filter(w => s[w]?.on), cd = LM_WHO.filter(w => s[w]?.step === 'cand'); return { mode: lmMode(cfg) === 'off' ? 'off' : 'auto', on: lmMode(cfg) !== 'off' && on.length > 0, was: false, ev: { ...ev({}, 0, 0), txt: on.length ? `쓰는 중: ${on.map(w => LM_KO[w]).join('·')}` : cd.length ? `확인 중: ${cd.map(w => LM_KO[w]).join('·')}` : '시험 전' }, at: null, look: '' }; } },
];
export const FAM_KEYS = LEVERS.filter(l => l.fam).map(l => l.key);

// 한 줄씩 읽기 (순수에 가까움: 저장값만 읽음)
export function leverRows(cfg = {}, now = Date.now()) {
  return LEVERS.map(L => {
    let r;
    try { r = L.read(cfg, now) || {}; } catch (e) { r = { mode: 'auto', on: false, ev: ev({}), err: String(e?.message || e).slice(0, 40) }; }
    const st0 = stOf(r.mode, r.on, r.was, L.kind === 'info'), state = st0 === 'open' && r.blk ? 'blk' : st0, e = r.ev || ev({});
    return { key: L.key, ko: L.ko, who: L.who, whoKo: dispName(L.who, cfg), kind: L.kind, fam: !!L.fam, sep: !!L.sep, m: L.m || 1, rule: !!L.rule, eff: L.eff, mode: r.mode, state, on: !!r.on, pOk: !!r.pOk, ev: e, at: fin(+r.at) ? +r.at : null, look: r.look || '', sub: r.sub || '', err: r.err || '', near: state === 'open' ? 1 : e.prog != null ? rnd(Math.min(1, e.prog), 3) : near(e) };
  });
}
// 정렬: 켜짐 → 증명에 가까운 순 (대기 · 그림자) → 꺼짐
const RANK = { open: 0, blk: 1, wait: 1, shadow: 1, closed: 1, base: 2, off: 3 };
export const leverSort = rows => [...rows].sort((a, b) => RANK[a.state] - RANK[b.state] || b.near - a.near || (a.ko < b.ko ? -1 : 1));
// K (Holm 방식): 전체 기준 장치 중 ⚙ 끔이 아닌 것 − 켜진 뒤 시험 기간 20일을 실제로 통과한 것 (이미 증명돼 빠짐) · 최소 1
//  🔧 v176 검사: 날짜가 지났다고 빼지 않음 (시험을 한 번도 안 봤을 수 있음) · 칸이 여럿인 장치(회색·조합·💱·🛡)는 다른 칸이 아직 증명 중이라 안 뺌
//  🗂 v217 정리 목록에서 끈 장치(pruneReg.off)는 K 에 그대로 셈 (끌수록 남은 장치 증명이 쉬워지지 않게)
const prunedOff = () => { try { const g = load('pruneReg', {}) || {}; return new Set(Object.keys(g).filter(k => g[k]?.off)); } catch { return new Set(); } };
export function famCount(rows, now = Date.now()) {
  const po = prunedOff(), act = rows.filter(r => r.fam && (r.mode !== 'off' || po.has(r.key))), done = act.filter(r => r.state === 'open' && r.m === 1 && r.pOk === true);
  return { K: Math.max(1, act.length - done.length), act: act.length, done: done.length };
}
// 엔진·화면: K 를 정함 (10분마다 · 실패하면 가장 엄격한 값 그대로)
let syncAt = 0, lastRows = null;
export function leverSync(cfg = {}, now = Date.now(), force = false) {
  if (!force && lastRows && now - syncAt < LV.look) return { K: famK(), rows: lastRows };
  try { const rows = leverRows(cfg, now), c = famCount(rows, now); setFamK(c.K, now); try { setRefK(refKOf(rows)); } catch { /* 🧮 심판 K 그대로 */ } syncAt = now; lastRows = rows; etaKeep(rows, now); return { ...c, rows }; } catch { return { K: famK(), rows: [] }; }
}
export const methods = { leverTick(now = Date.now()) { try { leverSync(this.cfg, now); } catch { /* 가장 엄격한 K 그대로 */ } } };

// ── 📋 v183 증명까지 남은 날 (어림 · 화면만 · 매매와 무관) ──────────────────
//  묶음 쌓이는 속도 = 최근 7일 하루 기록(lvEta)의 늘어난 묶음 ÷ 날짜 · 기록이 없으면 지금까지 평균(묶음 ÷ 날짜)
//  필요한 날 = 큰 쪽(모자란 날짜 · 모자란 묶음 ÷ 속도 · t 가 기준에 닿을 묶음 ÷ 속도) + 2번 연속 확인 1일
//   t 는 평균·흩어짐이 그대로면 √묶음 에 비례한다고 봄 (단순한 어림) · t 가 반대쪽이거나 60일 넘게 걸리면 '지금 추세론 못 넘음'
export const ETA = { key: 'lvEta', keep: 8, win: 7, maxDays: 60, looks: 2 };
const UNIT_DAYS = { 날짜: 1, '12시간 칸': 0.5, '2시간 칸': 1 / 12 };
const ymd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const dAdd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
const dGap = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400e3);
// 하루 한 줄 [날짜, B, n] (오늘 칸은 덮어씀 · 장치마다 최근 keep 일)
export function etaNote(rows, now = Date.now(), hist = {}) {
  const d = ymd(now), out = {};
  for (const r of rows || []) {
    if (!r?.key) continue;
    const e = r.ev || {}, h = (hist?.[r.key] || []).filter(x => Array.isArray(x) && x[0] < d && dGap(x[0], d) <= ETA.keep);
    out[r.key] = [...h, [d, +e.B || 0, +e.n || 0]].slice(-ETA.keep);
  }
  return out;
}
function etaKeep(rows, now) { try { const h0 = load(ETA.key, {}) || {}, h1 = etaNote(rows, now, h0); if (JSON.stringify(h1) !== JSON.stringify(h0)) save(ETA.key, h1); } catch { /* 화면용 기록 */ } }
// 한 줄 어림 → null (어림 안 하는 줄) | { no, why } | { d, date, rate, src }
//  🧪 v228.92 rate0: 길이 스스로 센 최근 24시간 표본 수 (있으면 그 속도로 · 없으면 예전 그대로)
export function leverEta(r, hist = {}, now = Date.now(), rate0 = null) {
  if (!r || !['wait', 'closed'].includes(r.state) || r.kind === 'info' || r.rule) return null;
  const e = r.ev || {};
  if (e.txt || e.prog != null) return null;
  const ud = UNIT_DAYS[e.unit || '날짜'] ?? 1, today = ymd(now), B = +e.B || 0, n = +e.n || 0, dir = e.dir || 1, crit = e.crit > 0 ? e.crit : 2;
  if (!n) return { no: true, why: 'few' };
  const h = (hist?.[r.key] || []).filter(x => Array.isArray(x) && x[0] < today && dGap(x[0], today) <= ETA.win).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0];
  let rate = h && n > h[2] ? (n - h[2]) / Math.max(1, dGap(h[0], today)) : 0, src = '7일';
  if (fin(+rate0) && +rate0 > 0) { rate = +rate0; src = '24시간'; }
  if (!(rate > 0)) { rate = B > 0 ? n / (B * ud) : 0; src = '평균'; }
  if (!(rate > 0)) return { no: true, why: 'few' };
  const tv = fin(e.t) ? e.t * dir : null;
  if (tv == null) return { no: true, why: 'few' };
  if (tv <= 0) return { no: true, why: 'trend', rate: rnd(rate, 2) };
  const nT = n * (crit / tv) ** 2, need = Math.max(Math.ceil(Math.max(0, (e.minDays || 0) - B) * ud), Math.ceil(Math.max(0, (e.minN || 0) - n, nT - n) / rate));
  if (need > ETA.maxDays) return { no: true, why: 'trend', rate: rnd(rate, 2) };
  const d = Math.max(1, need + ETA.looks - 1);
  return { d, date: dAdd(today, d).slice(5).replace('-', '/'), rate: rnd(rate, 2), src };
}
export const etaText = x => (!x ? '' : x.no ? (x.why === 'trend' ? '📅 지금 추세론 못 넘음 (어림)' : '📅 어림: 기록이 더 필요') : `📅 빠르면 ${x.date} (어림 · D-${x.d})`);
// 📋 트레이딩 탭 위 칩: 켜짐 수 · 증명에 가장 가까운 장치 (1분 기억)
let dnMemo = { k: '', v: null };
export function dnChip(cfg = {}, now = Date.now()) {
  const k = `${Math.floor(now / 60e3)}|${syncAt}`;
  if (dnMemo.k === k && dnMemo.v) return dnMemo.v;
  let v;
  try {
    const { rows } = leverSync(cfg, now), S = leverSummary(rows, now), hist = load(ETA.key, {}) || {};
    const xs = rows.filter(r => r.kind !== 'info' && ['wait', 'closed'].includes(r.state)).map(r => ({ r, x: leverEta(r, hist, now) })).filter(o => o.x);
    const ok = xs.filter(o => !o.x.no).sort((a, b) => a.x.d - b.x.d || b.r.near - a.r.near)[0];
    const tail = ok ? `가장 가까운 장치: ${ok.r.ko} 약 D-${ok.x.d}` : xs.length ? `증명 중 ${xs.length}개 · 지금 추세론 아직 멀어요` : '증명 중인 장치 없음';
    const blk = rows.filter(r => r.state === 'blk').length; // 🔧 v183 켜졌지만 지금 아무것도 못 들이는 장치 (🏆 🎯 관문에 막힘 등) · 켜짐 수엔 안 셈
    v = { text: `📋 켜짐 ${S.open}${blk ? ` · 막힘 ${blk}` : ''} · ${tail}`, open: S.open, blk, key: ok?.r.key || '', d: ok?.x.d ?? null };
  } catch { v = { text: '📋 장치 현황판', open: 0, blk: 0, key: '', d: null }; }
  dnMemo = { k, v };
  return v;
}

// ── 화면 ─────────────────────────────────────────────────────────────────
const CHIP = { open: 'on', wait: 'wait', shadow: 'sh', closed: 'wait', base: 'sh', off: 'off', blk: 'wait' };
const evText = r => {
  const e = r.ev || {};
  if (e.txt) return e.txt;
  const d = e.dir < 0 ? '−' : '';
  return `${e.unit === '묶음' ? '' : `${e.unit || '날짜'} ${e.B}/${e.minDays} · `}묶음 ${e.n}/${e.minN} · t ${e.t == null ? '—' : sgn(e.t)} / 기준 ${e.crit == null ? '—' : `${d}${rnd(e.crit, 2)}`}`;
};
export function leverSummary(rows, now = Date.now()) {
  const c = famCount(rows, now), xs = rows.filter(r => r.kind !== 'info'), k = s => xs.filter(r => r.state === s).length; // 방식 줄은 증명을 기다리지 않아 머리줄에서 뺌
  return { open: k('open'), wait: k('wait') + k('shadow') + k('closed') + k('blk'), off: k('off'), K: c.K, act: c.act, done: c.done, p: rnd(FAM.a / c.K, 5) };
}
export function leverCard(cfg = {}, now = Date.now()) {
  const { rows } = leverSync(cfg, now, true), S = leverSummary(rows, now), sorted = leverSort(rows), hist = (() => { try { return load(ETA.key, {}) || {}; } catch { return {}; } })();
  const eta = r => { try { const t = etaText(leverEta(r, hist, now)); return t ? `<div class="lveta">${esc(t)}</div>` : ''; } catch { return ''; } }; // 📋 v183
  const line = r => `<div class="lv lv-${CHIP[r.state]}"><div class="lvh"><b>${esc(r.ko)}</b><span class="lvw">${esc(r.whoKo)}</span><span class="lvk">${esc(KIND_KO[r.kind])}${r.fam ? ' · 📋' : r.sep ? ' · 📋 따로' : ''}</span><span class="lvc">${STATE_KO[r.state]}${r.mode === 'off' ? ' (⚙)' : ''}</span></div>`
    + `<div class="lvb">${esc(evText(r))}${r.sub ? ` · ${esc(r.sub)}` : ''}${r.at ? ` · ${kday(r.at)} 켬` : ''}${r.look ? ` · ${esc(lookDay(r.look))} 확인` : ''}${r.err ? ` · 못 읽음` : ''}</div>${eta(r)}<div class="lve">${esc(r.eff)}</div></div>`;
  return `<p class="lvs"><b>켜짐 ${S.open}개 · 증명 대기 ${S.wait}개 · 꺼짐 ${S.off}개 · 운으로 켜질 확률 전체 ≤ 10%</b></p>`
    + `<p class="note">📋 = 같이 기준을 나누는 장치 (더 사게 하는 장치 + 💱 주문 방식): 지금 ${S.K}개가 나눠 가져요 (⚙ 끔 아닌 ${S.act}개${S.done ? ` − 시험 통과 ${S.done}개` : ''}). 켜진 뒤 처음 ${FAM.probMax}일 평균이 + 가 아니면 바로 꺼져요 (🌫·✖·💱·⚡ 는 자기 끄기 규칙). 켜진 장치는 켤 때 기준으로 다시 봐요. 덜 사게 하는 장치는 예전 기준 그대로. 📅 날짜는 어림이에요: 최근 7일 묶음 쌓이는 속도와 2번 연속 확인으로 계산 (t 는 지금 평균이 그대로라고 봄).</p>`
    + `<div class="lvlist">${sorted.map(line).join('')}</div>`;
}
// 📸 한 장 요약 · 📋 직무표 줄 [상태, 숫자]
export function leverKit(cfg = {}, now = Date.now()) {
  try { const { rows } = leverSync(cfg, now), S = leverSummary(rows, now); return [`켜짐 ${S.open} · 대기 ${S.wait} · 꺼짐 ${S.off}`, `📋 묶음 ${S.K}개 · 운으로 켜질 확률 ≤ 10%`]; } catch { return ['—', '']; }
}
export { REG_KO };
