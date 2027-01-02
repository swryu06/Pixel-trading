// 📸 한 장 요약 숫자 (화면 · 🧑‍💼 실장 보고가 같이 씀). AI 0원, 읽기만 함
//  kitRows: 🆕 새 장치 한 줄씩 [장치, 상태, 숫자, id] · 하나가 망가져도 나머지는 그대로 (줄마다 try)
//  onePageData: 📸 한 장 요약 표들의 숫자 (main.js openOnePage 가 그대로 그림)
//  ctx: { wideNow (엔진의 넓힌 감시 상태), fableBad (승우 Fable 대신 Opus 중), down56 (5.6 못 써서 5.5 로 쓰는 모델 목록 · v226.17), today (한국 날짜) }
import * as S from './store.js';
import * as J from './journal.js';
import { roundTripPct } from './risk.js';
import { upGateStats, wideOff } from './upgate.js';
import { confirmStats, chaseStats, chaseGate, beTuneFor, bePlusGate, sprGate, driftGate, driftStats, DRIFT } from './entry.js';
import { waitStats, waitTune } from './waitscore.js';
import { newsStats, cnStats, leadStats } from './newswatch.js';
import { cnMode } from './news.js'; // ⚡ v226.35
import { gateState, GATE } from './meetgate.js';
import { fastLog, fastStats, fastGate } from './fastlane.js';
import { surgeStats, CAT } from './surgediag.js';
import { autLog, autRules } from './autopsy.js';
import { rules as allRules } from './review.js';
import { rlSumNow } from './holdbook.js'; import { rlKit } from './risklearn.js'; // 🛡 v228.99
import { mbKit, mbSum, mbIn } from './morebuy.js'; // 🛒 v228.106
import { taroPromoNow } from './taropromo.js'; // 📈 민재 코드 승격
import { taroLearnInfo } from './tarolearn.js'; // 🔧 민재 코드 학습
import { numSummary } from './numbers.js'; // 🧮 숫자 재검사
import { inspKit } from './inspect.js'; // 🔍 감사관 다인
import { talkKit } from './talk.js'; // 🗣 v171 복기 대화
import { rescueKit } from './rescue.js'; // 🔍 구조 매수
import { shortKit } from './shortshadow.js'; // 🩳 그림자 숏 (기록만)
import { debateSummary } from './debatestats.js'; // 🗣 숫자 토론
import { newNumsKit } from './newnums.js'; // 📊 새 숫자 (매물대·MFI·OBV · 선물 5분 · 시총)
import { themeKit } from './themelane.js'; // 🧩 테마 동반 상승
import { bigKit } from './biglane.js'; // 🐘 v186 큰 코인 4시간 길
import { ubKit } from './upticks.js'; // 🧾 업비트 체결 쏠림
import { barKit, brakeKit, grayKit, burstKit } from './scorebar.js'; // 📏 기준 점수 검사 · 🛑 통과 구간 브레이크
import { simUpKit } from './simup.js'; // 🎲 v172 시완 개선
import { ftLine } from './fabtier.js'; // 🧠 v226.34 승우 점수별 생각 깊이 · 점수대 성적
import { stfOn, stfLine } from './stf.js'; // 🧠 v228.76 1층 직원 모델
import { ahUse, hkOnly, ahLine } from './acefab.js'; // 👔 v228.46 승우 Haiku 결재
import { v175Kit } from './v175.js'; // 🌏📅💸🔭✖ v175
import { leverKit } from './levers.js'; import { pbKit } from './proofboard.js'; // 🧪 v228.92 // 📋 v176 장치 현황판
import { sceneProofs } from './scene2.js'; // 🧭 v172 합침: 장면 문 증명 (새·예전)
import { makerKit } from './maker.js'; // 💱 v173 매수호가 대기
import { hourKit } from './hourgate.js'; // 🕒 v173 시간대 쉼
import { evKit } from './evgate.js'; // 🎯 v179 기대 수익 관문
import { tnKit } from './tourney.js'; // 🏆 v180 알고리즘 토너먼트 (🔧 v183 접힌 카드 칩)
import { edKit, edSumC } from './entrydip.js'; // 🩺 v228.89 매수 직후 진단
import { saveKit } from './v183.js'; // 🚦📰 v183 아낀 AI 호출

const cv = v => (v == null ? '—' : (v > 0 ? '+' : '') + v + '%');
const kstDate = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const modeOf = c => c.mode === 'live' ? 'live' : c.mode === 'hand' ? 'hand' : 'dry';
// 🧑‍💼 실장 보고 마지막 것 (chief.js 가 저장 · 여기선 읽기만: 순환 import 피함)
export const lastChief = () => { const l = S.load('chiefLog', []); return Array.isArray(l) && l[0] && typeof l[0] === 'object' ? l[0] : null; };

// ⚡ v178: 줄마다 예측·거래 일지(약 2MB)를 따로 풀던 것 → 한 번 푼 목록을 같이 읽음 (S.shared · 읽기만)
export function kitRows(c, ctx = {}) { return S.shared(() => kitRows0(c, ctx)); }
function kitRows0(c, ctx) {
  const md = modeOf(c), out = [];
  const add = (id, name, f) => { try { const r = f(); if (r) out.push([name, ...r, id]); } catch { out.push([name, '—', '못 읽음', id]); } };
  add('fast', '⚡ 빠른 돌파', () => {
    if (c.fastLane === false) return ['⚙ 끔', ''];
    const g = fastGate(c), s = fastStats(fastLog(), J.trades(), md), T = s.T, off = S.load('entryOff', {}).fast;
    const st = g.on && off?.until > Date.now() ? '⛔ 쉼' : { on: '✓ 켜짐', cand: '🔎 확인 중', off: '꺼짐' }[g.s] || '👻 그림자';
    return [st, s.sc ? `그림자 ${cv(T.mean)} (${T.n}묶음 · t ${T.t ?? '—'})${s.live.n ? ` · 실제 ${s.live.n}건 ${cv(s.live.avg)}` : ''}` : `신호 ${s.n}건 (채점 전)`];
  });
  add('wait', '⏳ 대기 작전', () => {
    const s = waitStats(), g = waitTune(c);
    const dip = s.dip.n ? `눌림 ${s.dip.n}건 바로 ${cv(s.dip.now)} · 절반 ${cv(s.dip.half)} · 끝까지 ${cv(s.dip.full)}` : '';
    const bo = s.bo.n ? `돌파 ${s.bo.n}건 바로 ${cv(s.bo.now)} · 넘으면 ${cv(s.bo.full)}` : '';
    return [g.on ? '절반 깊이' : g.cand ? '🔎 확인 중' : '끝까지', [dip, bo].filter(Boolean).join(' / ') || `작전 ${s.n}건 (채점 전)`];
  });
  add('chase', '🪝 추격 대기', () => {
    const g = chaseGate(c), s = chaseStats(), b = s.rows.find(r => r.f === g.f);
    return [g.on ? `✓ 손절×${g.f}` : g.off?.until ? '⛔ 쉼' : g.none ? '근거 없음' : '꺼짐', s.n ? `${s.n}건 바로 ${cv(s.now)} · 기다림 ${cv(b?.w)}` : `${s.wait}건 채점 대기`];
  });
  add('surge', '🎯 놓친 급등', () => {
    const s = surgeStats(), a = s.all;
    return ['측정만', s.n ? `${s.n}건 · ${s.top ? `최다 '${CAT[s.top.c]}' ${s.top.share}%` : '모두 샀음'}${a.n ? ` · 그때 샀다면 ${cv(a.net)}${a.t != null ? ` (t ${a.t})` : ''}` : ''}` : '아직 없음'];
  });
  add('entrydip', '🩺 매수 직후 진단', () => edKit(S.srvView?.() ? ctx.edView : edSumC(c))); // 🩺 v228.89 산 뒤 3분 빠짐 · 가장 새는 칸 (기록만 · ☁️ 서버 보기면 서버 값)
  add('aisave', '🚦📰 AI 아낌', () => saveKit()); // 🚦 토론 전 걸러 아낀 회의 · 📰 기찬 다시 안 부른 횟수 (7일 · 약 ₩)
  add('news', '📰 뉴스 신호', () => {
    if (c.newsWatch === false) return ['⚙ 끔', ''];
    const log = S.load('newsLog', []), g = { on: !!S.load('newsGate', {})?.on }, st = newsStats(log); // 🔧 v176 검사: 저장된 관문 그대로
    return [g.on ? '✓ 켜짐' : '기록만', `기사 ${log.length}건 · 호재 ${st.n}묶음 30분 뒤 ${cv(st.mean)}${st.n ? ` (t ${st.t})` : ''}`];
  });
  add('newsCn', '⚡ 코인니스 속보', () => { // ⚡ v226.35 그림자 → 코인니스만의 증명
    const md = cnMode(c); if (md === 'off') return ['⚙ 끔', ''];
    const log = S.load('newsLogCn', []) || [], on = S.load('newsGateCn', {})?.on === true, st = S.load('newsCnStat', null), cs = cnStats(log), ls = leadStats(S.load('newsCnLead', null));
    return [st && !st.ok ? `코인니스: ${st.err}` : on ? (md === 'auto' ? '✓ 켜짐' : '증명됨 · 기록만') : '기록만', `속보 ${log.length}건 · 호재 15분 뒤 ${cv(cs.n15)}${ls.n ? ` · 평균 ${ls.avg}초 먼저` : ''}`];
  });
  add('big', '🐘 큰 코인 4시간', () => bigKit(c)); // 시완: 큰 코인 4시간 보유 (그림자 → 증명되면 회의만)
  add('theme', '🧩 테마 동반 상승', () => themeKit(c)); // 영민: 같은 테마가 같이 오를 때 덜 오른 코인 (그림자 → 증명되면 회의만)
  add('upticks', '🧾 업비트 체결 쏠림', () => ubKit(c)); // 하준: 업비트 선행 체결 사는 쪽 % · 속도 (기록·그림자만)
  add('beplus', '🛟 BE+ 본전선', () => {
    if (c.bePlus === false) return ['✋ 꺼짐', '증명 실패 · ⚙ 에서 다시 켤 수 있음']; // ✋ v228.x
    const tl = J.trades(), g = bePlusGate(c, tl), bl = J.beLevel(c, tl, J.stopOver(c, tl));
    return [g.on ? '✓ 켬' : '👻 그림자', `+${(+bl).toFixed(2)}%${g.n ? ` · 그림자 ${g.n}건 승률 ${g.all.winC}→${g.all.winP}%` : ''}`];
  });
  add('spr', '📏 호가÷손절', () => { const g = sprGate(c); return [g.on ? `✓ ${g.cut} 넘으면 안 삼` : '꺼짐', g.gN ? `막은 ${g.gN}건` : '']; });
  add('drift', '⏱ 오른 코인 기다리기', () => { const d = driftGate(c), s = driftStats(); return [d.on ? '✓ 켬' : '꺼짐', s.n ? `짝 ${s.n}건 기다림 ${cv(s.mine)} vs 바로 ${cv(s.now)}` : `짝 0/${DRIFT.minN}건`]; });
  add('meetgate', '🚪 회의 문턱', () => {
    if (c.meetGate === false) return ['⚙ 끔', '']; if (c.meetLine !== 'off' && c.meetOne !== 'off') return ['새 회의는 안 씀', '오른 코인은 회의가 막음'];
    const g = gateState(J.simcal(), undefined, { net: c.gateNet !== false, rt: roundTripPct(c) });
    return [g.on ? (g.cut === false ? '켬 · 안 뺌' : '✓ 켬') : '꺼짐', g.avg == null ? (g.n ? `채점 ${g.n}/${GATE.minN}건` : '') : `최근 ${g.n}건 ${cv(g.avg)}`];
  });
  add('wide', '📡 넓힌 감시', () => {
    if (c.wideWatch === false) return ['⚙ 끔', ''];
    const rt = roundTripPct(c), ns = ['upbit', 'binance'].map(k => ctx.wideNow?.[k]).filter(Boolean), w = ['upbit', 'binance'].map(k => upGateStats(undefined, rt, k, { w: 1 }));
    const pn = w.reduce((a, x) => a + x.pass.n, 0), pa = pn ? +(w.reduce((a, x) => a + (x.pass.avg || 0) * x.pass.n, 0) / pn).toFixed(2) : null, num = pn ? `넓힌 신호 통과 ${pn}건 30분 뒤 ${cv(pa)}` : '';
    if (c.upGate === false) return ['🚧 문턱 꺼져 안 넓힘', num];
    const off = wideOff(Date.now(), rt);
    if (off) return [`⛔ ${new Date(off.until).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}까지 쉼`, num];
    return [ns.some(x => x.on) ? `+${ns.reduce((a, x) => a + (x.on ? x.k : 0), 0)}개` : '준비 중', num];
  });
  add('autopsy', '🔬 부검 규칙', () => { const st = autRules(), rows = Object.values(autLog()), k = (st.active || []).length; return [c.autopsy === false ? `⚙ 끔 (통과 ${k}개)` : `적용 ${k}개`, `부검 ${rows.length}건 · 손실 ${rows.filter(r => r.main).length}건`]; });
  add('protect', '🛡 보호 장치', () => {
    if (c.protect === false) return ['⚙ 끔', ''];
    const rows = J.protStats(c.mode), bl = rows.reduce((a, x) => a + x.blocked, 0), off = c.protectAuto === false ? 0 : rows.filter(x => x.off).length;
    return [off ? `🔓 ${off}개 풀림` : '✓ 켬', `막음 ${bl}건`];
  });
  add('taroPromote', '📈 민재 코드 승격', () => {
    if (c.taroPromote === false) return ['⚙ 끔', ''];
    const p = taroPromoNow(c), sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + v);
    return [p.on ? (p.use ? '✓ 코드 점수 씀' : '켜짐 (⚡스캘핑에서만)') : 'AI 점수 씀', `짝 회의 ${p.n ?? 0}번 · 평균 ${sg(p.mean)} · t ${p.t ?? '—'}`];
  });
  add('taroLearn', '🔧 민재 코드 학습', () => {
    const L = taroLearnInfo().L, sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + v);
    return [L?.on ? `학습 공식 ${Math.round((L.mix || 0) * 100)}%` : L?.step === 'cand' ? '🔎 확인 중' : '기본 규칙', `후보 ${L?.n ?? 0}건 · 시험 ${sg(L?.rTest)} vs ${sg(L?.rRule)}`];
  });
  add('numcheck', '🧮 숫자 재검사', () => { const n = numSummary(); return [n.cal ? `규칙 ${n.cal.rules.length}개` : '모으는 중', `가르는 숫자 ${n.sep}개 · 문턱 위 ${n.nAbove}${n.cal ? '' : `/${n.need}`}건`]; }); // 읽기만 (매매 안 바뀜)
  add('insp', '🔍 감사관 다인', () => inspKit(c)); // 다인 · 코드 검사원 4명 (그림자 → 증명되면 승우 결재 전에 거부권)
  add('newnums', '📊 새 숫자 (매물대·MFI·OBV·선물 5분·시총)', () => newNumsKit(c)); // 기록만 (매매 안 바뀜) · 최근 점수판에 채워진 칸 · 마지막으로 받은 때
  add('rescue', '🔍 구조 매수', () => rescueKit(c)); // 도현: 문턱 아래 후보 '살 만함' (그림자 → 증명되면 삼)
  add('short', '🩳 그림자 숏', () => shortKit(J.preds())); // 동헌: 안 사기·낮은 점수 후보를 빌려 팔았다면 (기록만)
  add('barcheck', '📏 기준 점수 검사', () => barKit(c)); // 영민: 분위기별 기준 점수가 돈이 됐나 (읽기만 · 하루 요약 + 기록)
  add('passbrake', '🛑 통과 구간 브레이크', () => brakeKit(c)); // 영민: 통과 후보가 여러 날 손해면 그 분위기 기준 +0.5 (올리기만)
  add('grayzone', '🌫 회색 구간', () => grayKit(c)); // 영민 · v171: 기준 바로 아래 0.3점 후보 '샀다면' (증명되면 회의 · 크기 ×0.5)
  add('makerbuy', '💱 매수호가 대기', () => makerKit(c)); // 성안 · v173: 매수호가에 걸었다면 (그림자 → 증명되면 보통 회의 매수만)
  add('hourgate', '🕒 시간대 쉼', () => hourKit(c)); // 민호 · v173: 증명된 나쁜 3시간 칸엔 새 매수만 쉼
  add('burst', '🔁 같은 몰림 한 번만', () => burstKit(c)); // 재윤·민재·하준·헌재 · v171: 같은 5분 몰림 + 는 한 명만 합계에
  add('scenegate', '🧭 장면 순위 증명', () => { const r = J.sceneRank(), pf = sceneProofs(c), any = pf.old || pf.new; return [any ? `✓ 증명됨 (${[pf.new ? '새 예측: 🎲 새 장면 증명' : '', pf.old ? '예전 예측: 🎲 날짜 칸' : ''].filter(Boolean).join(' · ')} · 증명된 쪽 예측만 근거로 씀)` : '증명 전 (장면 가점 0 · 감점은 씀 · 서진 + 근거 안 씀)', `참고: ${r.why}`]; }); // 서진·시완 · v171 · v172 합침: 지금 쓰는 예측(예전·새)의 증명만
  add('talk', '🗣 복기 대화', () => talkKit(c)); // 수빈 · v171: 손실·놓친 급등 뒤 짧은 대화 → 숫자 교훈 (증명된 것만 도현·승우)
  add('simlow', '🎲 손절 위험 낮은 후보 우대', () => simUpKit(c, 'lo')); // 시완: 기준 바로 아래 · 흔들림 낮음 (그림자 → 증명되면 회의에)
  add('scene2', '🎲 새 장면 찾기', () => simUpKit(c, 'sc')); // 시완: 14일 · 시장 분위기 (순위 증명되면 점수판 장면 점수)
  add('simpick', '🎲 시완 추천 후보', () => simUpKit(c, 'pk')); // 시완: 회의 후보 밖 상위 3개 (증명되면 최대 2개 더함)
  add('kimp', '🌏 김프 신호', () => v175Kit(c, 'kimp')); // 재윤 · v175: 김프 급등 벌점 · 바이낸스 먼저 가점 (그림자 → 증명되면)
  add('macro', '📅 큰 경제 일정 쉬기', () => v175Kit(c, 'macro')); // 민호(리스크) · v175: FOMC·CPI 30분 전~60분 뒤 새 매수 쉼 (규칙 · '샀다면' 유령)
  add('feelearn', '💸 비용 문턱 학습', () => v175Kit(c, 'feelearn')); // 성안 · v175: 거래 규모별 문턱 (올리기만 · 증명되면)
  add('widescan', '🔭 전체 코인 1단계 훑기', () => v175Kit(c, 'wide')); // 시완 · v175: 전체 시세 → 상위 30개만 깊게 · 요청 수
  add('evgate', '🎯 기대 수익 관문', () => evKit(c));
  add('tourney', '🏆 알고리즘 토너먼트', () => tnKit(c)); // 도현 · v180: 회의 후보 고르는 방식 겨루기 (증명된 우승 방식만 실전) // 도현 · v179: 점수 → 비용 뺀 기대 수익 (거래 ×1.5 + 승률 유지가 증명되면 열림)
  add('combo', '✖ 잘 맞는 조합 ×1.5', () => v175Kit(c, 'combo')); // 승우 · v175: 엄격한 증명 뒤 크기 ×1.5 (하루 3번 · 한도 안)
  add('morebuy', '🛒 매수 횟수 늘리기', () => mbKit(S.srvView?.() ? ctx.mbView || null : mbIn(mbSum(c, Date.now(), { trades: J.trades() })))); // 🛒 v228.106 (☁️ 서버 보기면 서버 값)
  add('risklearn', '🛡 리스크팀 규칙 공부', () => rlKit(S.srvView?.() ? ctx.rlView || null : rlSumNow(c, Date.now(), J.trades()))); // 🛡 v228.99 (☁️ 서버 보기면 서버 값) 태오·서진·민호 규칙별 막은 코인 성적 (판단 규칙만 증명되면 아슬로)
  add('proofs', '🧪 연습 중인 길', () => pbKit(c)); // 수빈 · v228.92: 연습 · 실전 · 쉼 수 · 증명에 가장 가까운 길
  add('levers', '📋 장치 현황판', () => leverKit(c)); // 수빈 · v176: 켜짐 · 대기 · 꺼짐 수 · 더 사게 하는 장치 묶음 K
  add('numdebate', '🗣 숫자 토론', () => { const d = debateSummary(); return [c.debateNumeric === false ? '⚙ 끔' : '✓ 켬', d.all ? `판정 ${d.all}번 · 숫자 주장 ${d.claims}개${d.okPct != null ? ` · ✅ ${d.okPct}%` : ''}` : '아직 기록 없음']; }); // 강혁·동헌 숫자 근거 · 코드 검산
  add('acemodel', '🤖 승우 모델', () => { if (ahUse(c)) return hkOnly(c) ? [`Haiku 5.5${c.aceCode === true ? '' : ' · AI로만'}`, '👔 v228.208 ⚙ 승우 하이쿠로만'] : [`Haiku 5.5+Sonnet 5.6${c.aceCode === true ? '' : ' · AI로만'}`, '👔 v228.79 ⚙ 승우 섞어 쓰기 켬: 1.5 아래 Haiku · 이상 Sonnet 5.6 (끄면 설정 모델)']; const m = { ...S.DEFAULT_SETTINGS.agentModels, ...c.agentModels }.ACE || '', v = (m.match(/-(\d)-(\d)$/) || []).slice(1).join('.'), ai = c.aceCode === true ? '' : ' · AI로만', d56 = v === '5.6' && (Array.isArray(ctx.down56) ? ctx.down56.includes(m) : !!ctx.down56); // 🧠 v226.17 버전 · AI 로만 결재 표시 · ⚠ 는 승우 모델을 못 쓸 때만 (다른 직원 5.6 은 상관없음)
    return [(/fable/.test(m) ? (ctx.fableBad ? '⚠ Opus로 대신' : `Fable ${v}`) : /opus/.test(m) ? (d56 ? '⚠ Opus 5.5로 대신' : `Opus ${v}`) : /sonnet/.test(m) ? (d56 ? '⚠ Sonnet 5.5로 대신' : `Sonnet ${v}`) : '—') + ai, '']; });
  add('acetier', '🧠 승우 생각 깊이 (점수별)', () => ahUse(c) ? [hkOnly(c) ? '👔 늘 Haiku 중간' : '👔 1.5 아래 Haiku 매우 깊게 · 1.5↑ Sonnet 5.6 보통', ahLine(c, J.trades())] : [`화면 코드 점수: 1~1.5 얕게 · 1.5~2.5 보통 · 2.5↑ 깊게${/fable/.test({ ...S.DEFAULT_SETTINGS.agentModels, ...c.agentModels }.ACE || '') ? (ctx.fableBad ? ' (⚠ Opus로 대신 · 같은 깊이)' : '') : ' (Fable 아님 · 깊이 규칙 같음)'}`, ftLine(J.trades())]); // 🧠 v226.34
  add('stf', '🧠 1층 모델', () => stfOn(c) ? ['토론·리스크·기찬·영민 보통 · 4명 코드', stfLine(c, J.trades())] : ['⚙ 끔', '예전 모델']); // 🧠 v228.76
  add('chief', '🧑‍💼 실장 보고', () => {
    if (c.chiefReport === false) return ['⚙ 끔', ''];
    const r = lastChief(), today = ctx.today || kstDate();
    return [r?.date === today ? '오늘 받음' : '아직', r ? `${r.date === today ? '' : `${r.date} · `}${String(r.lines?.[0] || '').slice(0, 60)}` : ''];
  });
  return out;
}

// 📸 한 장 요약 숫자 (화면 그리기 없이). 실장 보고 자료와 같음
export function onePageData(c, ctx = {}) {
  const mode = c.mode, today = ctx.today || kstDate(), rt = roundTripPct(c), s = J.stats(mode);
  const ts = J.trades().filter(t => t.mode === mode), wins = ts.filter(t => t.pnl > 0), loss = ts.filter(t => t.pnl <= 0);
  const av = xs => xs.length ? +(xs.reduce((a, t) => a + (t.pct || 0), 0) / xs.length).toFixed(2) : null;
  return {
    mode, today, rt, s, avgWin: av(wins), avgLoss: av(loss),
    nets: J.netPnl(mode, today), es: J.entryStats(mode), ex: J.exitStats(mode), ag: J.agentStats(),
    ugs: ['upbit', 'binance', 'breakout'].map(k => [k, upGateStats(undefined, rt, k)]),
    cs: confirmStats(), bt: beTuneFor(c), bd: J.scoreBands(c),
    rl: allRules().filter(r => r.status === 'active'),
    cw: J.costByAgent(new Date(Date.parse(today + 'T00:00:00Z') - 6 * 86400e3).toISOString().slice(0, 10)).slice(0, 4),
    kit: kitRows(c, { ...ctx, today }),
  };
}
