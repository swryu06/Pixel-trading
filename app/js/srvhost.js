// ☁️ v226 서버 쪽 고리 (라이트세일 서버에서 앱을 24시간 돌릴 때)
//  서버 프로그램이 이 페이지 안의 globalThis.ptSrv 로 상태를 읽고 명령을 보냄 · ptBeat = 엔진이 마지막으로 돈 시각
//  서버 표시: localStorage 'pt.srvHost' === '1' (서버 프로그램이 앱보다 먼저 넣음)
//  · 서버면: 지난 근무·오토·새 매수 멈춤 상태를 켤 때 되살림 (pt.srvRun) · 3D 사무실 끔 · 소리 끔 · 키 안내 안 띄움
//  · 상태(status)에는 키·비밀번호·토큰을 절대 넣지 않음 · secrets() 는 키 칸만 받음
import { SECRET_KEYS } from './backup.js';
import { redact } from './redact.js';
import { cnClean } from './cncard.js';
import { fnv2, stripSettings } from './synccore.js';
import { migKeys, rawOfKey } from './migrate.js';
import { aiTrueOf } from './aitrue.js'; // 💸 v228.41 초기화 전 진짜 사용액
import { setOrderGate, setPreSend, fenced, FENCE_TOK_RE, Bithumb, row0 } from './bithumb.js';
import { makeVdHost, isVdM } from './viewdata.js';
import { isBkM } from './autobak.js'; // 💾 v228.17 자동 백업 터널 (ackAudit 'KRW-ZZBK…')
import { isRcM, makeRecHost, adoptMerge, REC_KEYS } from './recrecover.js'; // 🧾 v228.x 잃은 기록 찾기 터널 (ackAudit 'KRW-ZZRC…') · 켜기 때 서버 기록 안 지움
import { bigWaitsOf } from './biglane.js'; // 📈 v228.9 큰 코인 눌림·반등 대기 → 폰 차트 탭
import { ebSum, isEbM, ebTunnel, ebAdd, ebFlush } from './errbox.js'; // 🧯 v228.19 서버 오류함 (요약은 st 'eb' · 전체는 ackAudit 터널 'KRW-ZZEBL..')
import { killHow } from './memfix.js';
import { tgRisk } from './notify.js'; // ⏸ v228.34 자동 멈춤 이유 → 텔레그램 (위험 알림)
import { mxStorm } from './memfix.js'; // 🚑 v228.147 오류 폭풍 브레이커 정지
import { wbOut, planOf } from './waitshow.js'; // ⏳ v228.52 대기 매수 (결정 카드·차트 · 보기만)
import { liveWaits, waitEndAt } from './waitlive.js'; // 📈 v228.14 끝난 대기·보유 코인 대기는 안 보냄
import { spSum, spIn } from './simpass.js'; // 🎯 v228.51
import { sgIn } from './softgate.js'; // 🟠🏜 v228.43
import { plSum, plIn } from './poslock.js'; // 🔒 v228.66 보유 이익 잠금 (📋 한 줄 → 폰)
import { tlSumOf, tlIn } from './tline.js'; // 📐✅📈 v228.70 추세선 묶음 (📋 세 줄 · 차트 선 → 폰)
import { nrOut, gwOut } from './upgate.js'; // 🔓 v228.89
import { kcSum, kcIn } from './keychk.js'; import { shSum } from './srvhealth.js'; import { blSumC, blIn } from './btclead.js'; import { tkSumC, tkView } from './techrun.js'; /* 📐 v228.108 */ import { ylSumC } from './yjlearn.js'; import { tkIn } from './techlanes.js'; /* 🎯 v228.111 */ import { ewSumC, ewIn } from './exitwho.js'; import { rcSumC } from './routecard.js'; import { ssSumC } from './seatsplit.js'; /* 🔬 v228.120 */ import { lmViewC } from './labmemo.js'; /* 📌 v228.125 */ /* 👥 v228.119 */ // 🔐🩺 v228.69 키 점검 · 서버 건강 (📋 한 줄 → 폰 · 키 값 없음)
import { edSumC, edIn } from './entrydip.js'; // 🩺 v228.89 매수 직후 진단 (서버가 셈 → 폰 기록 탭 · 📋)
import { daSum, daIn } from './deskadd.js'; // ➕ v228.62 유진 추가 매수 (📋 한 줄 → 폰)
import { drSum, drIn } from './deskres.js'; // 🎯 v228.50 유진 오늘 결정·체결·못 삼 → 폰 📋
import { isCodeLot } from './lots.js'; // 🤝 v228.32 같은 코인 코드 몫 · 회의 몫
import { auBoard } from './aceup.js'; // ⏳📊📝 v228.67
import { mxSlim } from './mixa.js'; // 🤝 v228.84 코드+해석 직원 → 폰 📋·카드
import { mrSlim } from './mixre.js'; // 🤝 v228.100 합의·재정리 → 폰 🤝 카드
import { sgSlim as skSlim } from './strong.js'; // 💪🎯 v228.91 혼자 강한 코인 · 유진 막힘 이유 → 폰 카드·📋
import { mbSlim } from './morebuy.js'; // 🛒 v228.106 매수 횟수 늘리기 → 폰 카드·📋
import { adSlim } from './acedain.js'; // 📝 v228.126 다인·승우 더 사기 → 폰 카드
import { awOf } from './amwait.js'; // ⏳ v228.127 👔 승우 조건 주문도 대기 목록에 (보기만)
import { m3Sum } from './meet3.js'; // 👔 v228.x 회의 매수 늘리기 3가지 → 폰 카드 (stSlice m3 · 숫자만)
import { s4Sum } from './strong4.js'; // 💪 v228.x 압도적 합의 매수 → 폰 카드 한 줄 (숫자만)
import { liveViewOut, ctlGuard, ctlKeep, LIVE_SRV_KEYS, OFF_KEYS } from './stocklivectl.js'; // 🔴 v228.176 주식 실전 칸은 서버 것 · 폰에 실전 상태 (stSlice sl)
import { dpSum } from './dainpass.js'; // 🏅 v228.175 고득점 다인 통과 → 폰 한 줄 (stSlice dp · 숫자만)
import { sbSum } from './scorebonus.js'; // 🏅 v228.x 점수 가산 → 폰 한 줄 (stSlice sb · 숫자만)
import { upsSum } from './upshadow.js'; // 🏯 v228.x 업비트 그림자 → 폰 카드 (숫자만 · 작게)
import { dgSum } from './dangol.js'; // 🎯 v228.x 유진 단골 10 → 폰 카드 (숫자만 · 작게)
import { mtSum } from './meettwo.js'; // 👯 v228.x 한 회의에서 2개 사기 → 폰 카드 (숫자 4개)
import { wfSum } from './wfloor.js'; import { agSum } from './aceaggr.js'; import { alSlim } from './acelearn.js'; import { zcSum } from './scorezc.js'; // ⚖ v228.x 점수 영점 → 폰 📉 점수 진단 // ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 → 폰 카드 (숫자만 · 작게)
import { abSum } from './abmeet.js'; // 🔎 v228.x 회의 관문 현황 → 폰 카드 (숫자만 · 1.5KB 안 · 30초 기억)
import { csSum, csIn } from './candscene.js'; import { swSum, swIn } from './siwanup.js'; // 🚧📈 v228.x → 폰 🎲 카드 (숫자만 · 1.5KB 안) // 🔎🛡 v228.x 후보 고치기 · 장면 막기 → 폰 🎲 카드 (숫자만 · 1.5KB 안 · 30초 기억)
import { ybSum } from './yjbuy.js'; // 📒 v228.220
import { tuSum } from './tgtup.js'; // 🎯 v228.218 태오 목표 올리기 연습 → 폰 카드 (숫자만)
import { mfSum } from './meetfloor.js'; // 🛎 v228.x 회의 매수 바닥 · 깔때기 → 폰 카드·사무실 한 줄 (숫자만)
import { tdSum } from './tidebar.js'; // 🌊 v228.x 상승장 회의 기준 완화 → 폰 🔎 관문 현황 줄 (숫자만 · 작게)
import { dwSum } from './dupwait.js'; // ⏳⏳ v228.137 작전 겹치면 ×1.5 → 폰 대기 목록 한 줄
import { amSlim } from './acemore.js'; // 👔 v228.111 승우 매수 늘리기 → 폰 카드·📋
import { lcSlim } from './lowconf.js'; // 🎚 v228.x 확신도로 막힌 매수 성적표 → 폰 카드·판정 상자 (stSlice lcb · 1.5KB 안)
import { hbSlim, rlSlim } from './holdbook.js'; // 🔭🧱 v228.89 관망 성적표 · 저항 완화 연습 → 폰 카드·📋
import { tfSlim } from './tgtfit.js'; // 🎯 v228.91 목표가 맞추기 (서버가 셈 → 폰 기록 카드 · 📋)
import { stfSlim } from './stf.js';
import { blSlim as brlSlim } from './barlow.js'; // 📉 v228.98 → 폰 📋
import { ubSlim } from './unblock.js'; // 🚪 v228.97 → 폰 📋
import { ggSlim } from './gridguard.js'; // 🛠 v228.106 그리드 지키기 → 폰 📋
import { wkSlim, holdMed } from './wgtkeep.js'; import { lmSlim } from './learnmore.js'; import { learnY, learnYN } from './scorelearn.js'; // ⚖️📐 v228.92 → 폰 📋 // 🧠 v228.76 1층 모델 쉬는 묶음 → 폰 📋
import { dxSlim } from './dainmix.js'; // 🤝 v228.102
import { ahSlim } from './acehk.js'; import { dhSlim, tpSlim } from './crewnow.js'; // 📝 v228.89 // 👔 v228.46 승우 결재 깊이 한 줄 → 폰 장치 현황판
import { dcState } from './debcon.js'; // 🔄 v228.46 토론 기여도 요약 → 폰 카드 (st 'dcb')
import { dlBoard } from './desklock.js'; import { mfeBoard } from './mfetgt.js'; import { tlBoard } from './tplimit.js'; // 🔒📏 v228.64
import { pbOut } from './proofboard.js'; // 🧪 v228.92 연습 중인 길 → 폰
import { rpOut, rpLoad } from './replay.js'; import { spOut as shpOut, spTunnel, isSpM } from './shprune.js'; // ⏩🧹 v228.69 과거 기록 검사 · 그림자 정리 (폰 📋 · 유지/되돌리기 터널)
import { rgChip } from './regime.js'; import { drLineNow } from './deskrg.js'; import { scLineNow } from './deskscore.js'; // 🧠 v228.70 유진 점수 줄 (stSlice dsc) // 📉 v228.53 유진 상황별 신호 줄 (stSlice drg) // 🧭 v228.46 시장 상황 칩 (stSlice rg)
import { i4LineNow } from './ind4.js'; // 📊 v228.70 새 지표 4개 줄 (stSlice i4)
import { labOut } from './lab.js'; import { cwSum } from './labcw.js'; import { mjSum } from './labmj.js'; import { ehSum } from './labeh.js'; // 🧪 v228.79 B1 1차 출근 (직원 상태 · 📋 줄 → 폰 · stSlice lb)
import { bmSum } from './labmeet.js'; // 🏛 v228.103 B1 연구실 회의실 (📌 게시판 8개 · 마지막 회의 → 폰 · stSlice lbm)
import { rfSum } from './labrf.js'; import { qaSum } from './labqa.js'; // 🧮🩺 v228.92 B1 규리·보미 (📋 줄 → 폰 · stSlice lb3)
import { iaSum } from './labia.js'; import { hrSum, HR_EMIT_MAX } from './labhr.js'; import { tySum } from './labty.js'; import { sySum } from './labsy.js'; // 🧪 v228.82 B1 2차 출근 (📋 줄 · 🧯 보고 → 폰 · stSlice lb2)
import { wnOut } from './binance.js'; // 🌍 v228.89 감시 상태 · 바이낸스 시세 받은 기록 → 폰 (stSlice wn)
import { hwOut } from './hwatch.js'; // 🩺 v228.133 고장 알림 (시세 연결 · AI 키 → 폰 · stSlice hw · 이상한 것만 · 정상이면 [])
import { pgLine } from './probeguard.js'; // 🧪 v228.181 맛보기 성적표
import { sfSum, ldSum as ladSum } from './sellfix.js'; // 🔒🪜 v228.179 (📋 두 줄)
import { ldOut, ldSplit, LD_MAX } from './labdet.js'; // 🧪 v228.83 B1 직원 자세히 (지금 하는 일 · 발견한 것 → 폰 · stSlice ld · 따로 보냄 · 시각은 ldt)
// ☁️ v228 proto 2: 서버 모드(고정 주인) · 서버 프로그램(runner srv-5.1)은 ptSrv.proto === 2 를 확인
//  · 사건은 globalThis.__ptEmit(문자열) 로 (runner 가 페이지 열기 전에 넣음 · 번호는 runner 가 붙임)
//  · mode(on): 펜스 파일이 있을 때만 start·auto·resume·analyze (꺼져 있으면 서버 앱은 매매 안 함)
export const PROTO = 2;
export const OFF_MSG = '☁️ 서버 모드가 꺼져 있어요';
// 폰으로 보내는 사무실 그림 (나머지 render·recap·log 는 안 보냄)
export const UI_FWD = Object.freeze(['say', 'busy', 'stage', 'fx', 'alert', 'toss', 'gather', 'levels', 'sellMeet', 'meetEnd', 'consensus', 'consensusAll', 'note', 'popup', 'wake', 'autoStopped', 'autoDone', 'deskSig', 'result']);
export const EMIT = Object.freeze({ acMs: 5000, acMax: 3200, awMax: 2000, argMax: 8192, cnAllMax: 4000, resMax: 3000, resRows: 8, stMs: 250, cntMs: 24 * 3600e3, cntMax: 300, eqMs: 30e3, eqPct: 0.001, ldJoin: 12000 }); // ldJoin: 🧪 v228.83 st + 자세히 합 바이트가 이보다 작을 때만 한 프레임 (스트림 한 줄 16KB)
// 🔧 v228 5회차: eq(자산 추정)는 시세마다 바뀜 → 250ms 마다 보내지 않음 (폰은 시세로 직접 계산 · LTE·링·백업 아낌)
// 다른 것이 바뀌었거나 · 30초 지났거나 · 0.1% 넘게 움직였을 때만
export function eqDue(eq, lastEq, lastAt, t, others) {
  if (others || lastEq == null || eq == null) return true;
  if (t - lastAt >= EMIT.eqMs) return true;
  return Math.abs(eq - lastEq) >= Math.abs(lastEq) * EMIT.eqPct;
}

export const SR_M = 'KRW-ZZSRST'; // 🧹 v228.33 비용·적중률 기록 초기화 터널
export const SRV_HOST_KEY = 'pt.srvHost', SRV_RUN_KEY = 'pt.srvRun', SRV_LEASE_KEY = 'pt.srvLease', SRV_CNT_KEY = 'pt.srvCnt';
// 서버 프로그램이 넣는 '폰이 최근 10분 안에 실전 매매 중이었음' 시각 → 켤 때 새로 사지 않음
export const LEASE_HOLD_MS = 10 * 60e3;
// 다른 곳에서 보내 온 설정에서 늘 빼는 칸 (키 · 서버 주소 · 서버 보기 모드)
export const PUSH_DROP = [...SECRET_KEYS, 'relayIP', 'srvMode', 'srvScope', 'srvPolAt'];
const krLiveBook = raw => { try { const o = JSON.parse(raw || 'null'); return !!(o && o.v === 'kr1' && o.bk && o.bk.live); } catch { return false; } }; // 📒 v228.191 국내 3칸 실전 장부가 든 글인가
const lsOf = ls => { try { return ls || globalThis.localStorage || null; } catch { return null; } };
export const isSrvHost = ls => { try { return lsOf(ls)?.getItem(SRV_HOST_KEY) === '1'; } catch { return false; } };
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const num = (v, d = 2) => (Number.isFinite(+v) ? +(+v).toFixed(d) : null);

// 설정에서 키·서버 주소·서버 보기 모드를 뺀 사본
export function stripPush(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const c = JSON.parse(JSON.stringify(o));
  for (const k of PUSH_DROP) delete c[k];
  return c;
}
// 글 안에 키 값이 그대로 있으면 가림 (마지막 안전망)
function scrub(obj, secrets) {
  let s = JSON.stringify(obj);
  for (const v of secrets) if (typeof v === 'string' && v.length >= 6) s = s.split(v).join('***');
  return JSON.parse(s);
}

// ── 상태 (키 없음)
export function srvStatus(engine, { ver = '', logs = [], trades = [], desk = null, now = Date.now(), beat = globalThis.ptBeat } = {}) {
  const st = engine?.st || {}, cfg = engine?.cfg || {}, day = st.day || {};
  let equity = null; try { equity = engine.appEquity ? engine.appEquity() : engine.equity(); } catch { equity = null; }
  let un = 0; try { un = +engine.dayUnreal?.() || 0; } catch { un = 0; }
  const dayPnl = (+day.realized || 0) + (Number.isFinite(un) ? un : 0);
  const base = +day.startEquity || +equity || 0;
  const positions = (st.positions || []).map(p => {
    const px = +engine.prices?.[p.market] || +p.entry || 0;
    return { m: p.market, name: p.name || String(p.market || '').replace(/^KRW-/, ''), ...(p.no ? { no: p.no } : {}), qty: num(p.qty, 8), entry: num(p.entry, 8), px: num(px, 8), pct: p.entry > 0 ? num((px / p.entry - 1) * 100) : null, via: p.via || 'meet', stop: num(p.stop, 8), target: num(p.target, 8), holdMin: p.openedAt ? Math.max(0, Math.round((now - (Date.parse(p.openedAt) || +p.openedAt || now)) / 60e3)) : null };
  });
  const d = kstDay(now), td = trades.filter(t => t && t.mode === cfg.mode && Number.isFinite(t.pnl) && kstDay(Date.parse(t.at) || 0) === d);
  const out = {
    ok: true, ver: String(ver || ''), beatAt: Number.isFinite(+beat) ? +beat : 0,
    running: !!engine?.timer, auto: !!st.auto?.on, paused: !!st.kill, mode: ['live', 'hand'].includes(cfg.mode) ? cfg.mode : 'paper',
    equity: num(equity, 0), dayPnl: num(dayPnl, 0), dayPct: base > 0 ? num(dayPnl / base * 100) : 0,
    positions,
    // 🔧 v228 2회차: 결과를 아직 모르는·걸려 있는 주문 수 (pt-srv-stop · 다시 깔기 확인 · 메모리 재시작이 봄)
    intents: Array.isArray(st.orderIntents) ? st.orderIntents.length : 0,
    today: { n: td.length, wins: td.filter(t => t.pnl > 0).length, sum: Math.round(td.reduce((a, t) => a + t.pnl, 0)) },
    desk: desk && typeof desk === 'object' ? { light: String(desk.light || ''), text: String(desk.text || '') } : { light: '', text: '' },
    logs: (logs || []).slice(-30).map(l => ({ who: String(l?.who || ''), text: redact(String(l?.text || '')).slice(0, 400), t: +l?.t || 0 })),
  };
  if (engine?.down) out.err = String(engine.down?.why || engine.down?.msg || '빗썸 연결 문제').slice(0, 200);
  return scrub(out, SECRET_KEYS.map(k => cfg[k]));
}

// ── 주문·회의가 도는 중이 아니면 true (서버 새로고침 전에 확인)
export function srvIdle(engine) {
  try { return !engine.busy && !engine.closing?.size && !engine.sellBusy?.size && !engine.broker?.busy?.() && !(engine.broker?.exWaitN > 0) && !engine.gapBusy && !(engine.buyN > 0) && !engine.waitIn && !engine.fastBusy; } catch { return false; }
}

// 🔄 v228.35 서버가 지금 바쁜 이유 → 폰 (st.bz) · 폰이 서버 새 버전을 한가할 때만 보냄 (srvupd.js)
//  '주문' 주문·매도·결과 모르는 주문 · '대기' 대기 작전 맞음 처리 · '회의' · '결재' 결재 기다림 · '' 한가 (모르면 '주문')
export function srvBusy(engine) {
  try {
    if (!engine) return '';
    const st = engine.st || {};
    if (engine.closing?.size || engine.sellBusy?.size || engine.broker?.busy?.() || engine.broker?.exWaitN > 0 || engine.gapBusy || engine.buyN > 0 || engine.fastBusy || engine.settling || (st.orderIntents || []).length) return '주문';
    if (engine.waitIn) return '대기';
    if (engine.busy) return '회의';
    if (st.pending?.market) return '결재';
    return '';
  } catch { return '주문'; }
}

// ── 지난 근무 상태 저장·되살리기
export function runOf(engine) { return { run: !!engine.timer, auto: !!engine.st?.auto?.on, kill: !!engine.st?.kill, at: Date.now() }; }
export function saveRun(engine, ls) { try { const l = lsOf(ls); if (!l) return; const r = runOf(engine), o = loadRun(l); if (o && o.run === r.run && o.auto === r.auto && o.kill === r.kill) return; l.setItem(SRV_RUN_KEY, JSON.stringify(r)); } catch { /* 그대로 */ } }
export function loadRun(ls) { try { const o = JSON.parse(lsOf(ls)?.getItem(SRV_RUN_KEY) || 'null'); return o && typeof o === 'object' ? { run: !!o.run, auto: !!o.auto, kill: !!o.kill } : null; } catch { return null; } }
export function leaseHeld(ls, now = Date.now()) { try { const t = +lsOf(ls)?.getItem(SRV_LEASE_KEY); return t > 0 && now - t < LEASE_HOLD_MS; } catch { return false; } }
// 켤 때: 새 매수 멈춤 → 오토 → 근무 순서로 맞춤
//  폰이 최근에 실전 매매 중이었으면(pt.srvLease) 새 매수 멈춤으로 켜고 오토는 안 켬 (두 곳에서 사지 않게 · 보유 감시는 함)
export function restoreRun(engine, ls, { start = () => engine.start(), log = () => {}, now = Date.now() } = {}) {
  let r = loadRun(ls); if (!r) return null;
  if (leaseHeld(ls, now) && engine.cfg?.mode === 'live') {
    r = { ...r, kill: true, auto: false };
    log('☁️ 폰이 실전 매매 중이라 서버는 새 매수 멈춤으로 켭니다');
  }
  try { if (!!engine.st.kill !== r.kill) engine.toggleKill(r.kill && leaseHeld(ls, now) ? { by: 'lease', why: '폰이 실전 매매 중' } : null); } catch { /* 그대로 */ }
  if (r.auto && !engine.st.auto?.on && !r.kill) { try { autoResume(engine); } catch (e) { log(`☁️ 오토를 못 되살림: ${e.message}`); } }
  if (r.run && !engine.timer) start();
  return r;
}
function autoOn(engine) { engine.startAuto({ coins: [], maxBuys: null, untilMs: null, minConf: engine.cfg.minConfidence, sellAtEnd: false }); }
// 🔧 v228b 검사: 잠깐 멈췄던 오토를 다시 켤 때 대표님이 정한 대로 (코인 · 매수 횟수와 산 횟수 · 끝 시각 · 끝에 팔기)
//  a: 멈추기 전 st.auto 사본 · 끝 시각이 지났거나 횟수를 다 채웠으면 안 켬 · 정한 것을 모르면(옛 기록) 예전처럼
export function autoResume(engine, a = engine?.st?.auto, { now = Date.now() } = {}) {
  if (engine.st.auto?.on) return false;
  const p = a && typeof a === 'object' ? a : null;
  if (!p || !Array.isArray(p.coins)) { autoOn(engine); return true; }
  if (p.untilMs && +p.untilMs <= now) return false;
  if (p.maxBuys && (+p.bought || 0) >= +p.maxBuys) return false;
  engine.startAuto({ coins: p.coins.filter(c => typeof c === 'string'), maxBuys: p.maxBuys ?? null, untilMs: p.untilMs || null, minConf: Number.isFinite(+p.minConf) ? +p.minConf : engine.cfg.minConfidence, sellAtEnd: !!p.sellAtEnd });
  const au = engine.st.auto;
  if (au?.on) { au.bought = +p.bought || 0; if (p.startedAt) au.startedAt = p.startedAt; try { engine.save?.(); } catch { /* 다음 저장에 */ } }
  return true;
}
const autoCopy = a => (a && typeof a === 'object' ? JSON.parse(JSON.stringify(a)) : null);

// ── 사건 보내기 (서버 → 폰 스트림) · 절대 엔진에 오류를 던지지 않음
export function cleanArg(v, max = EMIT.argMax) {
  let j; try { j = JSON.stringify(v ?? null, (k, x) => (typeof x === 'string' ? redact(x).slice(0, 2000) : typeof x === 'number' && !Number.isFinite(x) ? null : x)); } catch { return null; }
  if (j === undefined) return null;
  if (j.length > max) return typeof v === 'string' ? redact(v).slice(0, max >> 1) : { big: 1 };
  return JSON.parse(j);
}
export function makeEmit({ send = s => globalThis.__ptEmit?.(s), secrets = () => [] } = {}) {
  return ev => {
    try {
      let s = JSON.stringify(ev);
      for (const v of secrets()) if (typeof v === 'string' && v.length >= 6) s = s.split(v).join('***');
      if (s.length > 16000) return false;
      send(s); return true;
    } catch { return false; }
  };
}
// result: 계산은 빼고 (크기) · ☁️ v228.7 점수판 위 8줄만 {market,name,total,ai0} (폰 차트 탭 '후보' 칩 · 최근 분석 후보)
//  sat: 서버 시각 (폰이 더 새 것만 씀) · EMIT.resMax 안으로 아래 줄부터 뺌 (runner 는 ui 'result' 의 점수판을 버림 → 폰엔 st 'res' · snap office.res 로 감)
export const resBytes = o => new TextEncoder().encode(JSON.stringify(o)).length; // 한글 이름은 글자당 3바이트
const finN = v => (Number.isFinite(+v) && v !== null && v !== '' ? +v : null);
export function resultLite(r, at = Date.now()) {
  if (!r || typeof r !== 'object') return null;
  const s = v => (typeof v === 'string' ? redact(v).slice(0, 30) : null);
  const rows = (Array.isArray(r.board) ? r.board : []).filter(b => b && MKT_RE.test(String(b.market || ''))).slice(0, EMIT.resRows).map(b => ({
    market: b.market, name: (s(b.name) || b.market.slice(4)), total: Math.round((finN(b.total) ?? 0) * 100) / 100, ...(b.ai0 ? { ai0: 1 } : {}),
  }));
  const o = { decision: s(r.decision), market: MKT_RE.test(String(r.market || '')) ? r.market : null, name: s(r.name), need: finN(r.need), regime: s(r.regime), sat: +at || 0, board: rows };
  if (finN(r.needBase) != null) o.needBase = finN(r.needBase);
  if (r.pre || r.reason === 'precheck') o.pre = {};
  { let pl = null; try { pl = planOf(r); } catch { pl = null; } if (pl) o.pl = pl; } // ⏳ v228.52 BUY 계획 값 (진입·손절·목표 숫자만) → 폰 결정 카드
  while (resBytes(o) > EMIT.resMax && o.board.length) o.board = o.board.slice(0, -1);
  return o;
}
// ui 를 감싸서 원래 일을 한 뒤 폰으로도 보냄 · office: 지금 사무실 상태 (snap 용) · cnt: 24시간 회의·매수·매도·알림 [[at,k]]
// ☁️ v228.5 합의 카드 데이터 → 폰 (cnClean 모양 · 서버 runner 가 4096 넘는 합의를 버리므로 EMIT.cnAllMax 4000 안으로 아래 후보부터 뺌 · 글은 가림)
export function cnLite(d) {
  let c = null; try { c = cnClean(JSON.parse(JSON.stringify(d ?? null, (k, x) => (typeof x === 'string' ? redact(x).slice(0, 400) : typeof x === 'number' && !Number.isFinite(x) ? null : x)))); } catch { c = null; }
  if (!c) return null;
  while (JSON.stringify(c).length > EMIT.cnAllMax && (c.rows.length || c.none.length)) { if (c.none.length) c.none = c.none.slice(0, -1); else c.rows = c.rows.slice(0, -1); }
  return JSON.stringify(c).length > EMIT.cnAllMax ? null : c;
}
export function wrapUi(ui, emit, { now = () => Date.now(), office = { meet: null, stage: { n: '', s: -1 }, busy: new Set(), sell: false }, cnt = [] } = {}) {
  for (const f of UI_FWD) {
    const orig = ui[f];
    if (typeof orig !== 'function' || orig.__fwd) continue;
    const w = function (...a) {
      const r = orig.apply(this, a);
      try {
        if (f === 'stage') { office.stage = { n: String(a[0] || ''), s: +a[1] }; office.meet = +a[1] >= 0 ? { on: true, m: office.meet?.m || '', id: office.meet?.id || now() } : null; }
        else if (f === 'busy') { if (a[1]) office.busy.add(String(a[0])); else office.busy.delete(String(a[0])); }
        else if (f === 'sellMeet') office.sell = !!a[0];
        else if (f === 'meetEnd') { cnt.push([now(), 'M']); }
        else if (f === 'alert') { cnt.push([now(), 'A']); }
        if (cnt.length > EMIT.cntMax) cnt.splice(0, cnt.length - EMIT.cntMax);
        let args = f === 'result' ? [resultLite(a[0], now())] : f === 'consensusAll' ? [cnLite(a[0])] : a.map(x => cleanArg(x));
        // ☁️ v228.5 합의 카드: 크면 버리지 않고 아래 후보부터 줄임 · 새 페이지·다시 이음(snap)용으로 마지막 것을 기억 · 회의 결과(meetEnd)를 붙여 둠
        if (f === 'consensusAll') { if (!args[0]) return r; office.cn = args[0]; }
        if (f === 'result' && args[0]) office.res = args[0]; // ☁️ v228.7 폰 차트 탭 후보 · 새 페이지·다시 이음(snap)용
        if (f === 'meetEnd' && a[0] && typeof a[0] === 'object') { const o = a[0], at = +o.at || now(), rr = String(o.r ?? o.reason ?? '').slice(0, 20); if (rr) office.lo = { at, r: rr }; if (office.cn?.wv && office.cn.at <= at) office.cn = cnClean({ ...office.cn, out: { ...cleanArg(o), at, r: rr } }) || office.cn; }
        emit({ t: 'ui', d: { f, a: args } });
      } catch { /* 그림만 */ }
      return r;
    };
    w.__fwd = true; ui[f] = w;
  }
  return { office, cnt };
}
// 폰이 보는 보유 P (가격 없음 · 폰이 실시간 시세로 계산)
const nn = (v, d = 8) => (Number.isFinite(+v) ? +(+v).toFixed(d) : null);
// ⏳ v228.52 결재 대기의 크기 맞춘 진입·손절·목표 (sizePlan 뒤 값 · 숫자 있을 때만)
const pdNums = p => { const o = {}; for (const [k, f] of [['px', 'price'], ['s', 'stop'], ['t', 'target']]) { const v = +p?.[f]; if (Number.isFinite(v) && v > 0) o[k] = nn(v); } return o; };
// 🔧 v228 z5회차: ask = 이 보유가 생긴 뒤 서버 페이지가 낸 그 코인 매도 주문 기록 (srvOrd · uuid 또는 모양) → 폰 🆘 가 서버 것만 취소 (대표님 지정가 매도는 그대로)
const askOf = (p, placed) => { const o = +p.openedAt || Date.parse(p.openedAt) || 0; const xs = (Array.isArray(placed) ? placed : []).filter(r => r && r.m === p.market && r.s === 'ask' && +r.at >= o - 60e3).slice(-5).map(r => (r.u ? { u: String(r.u).slice(0, 64) } : { at: +r.at || 0, p: r.p ?? null, v: r.v ?? null })); const t = tlAsk(p); if (t && !xs.some(x => x.u && x.u === t.u)) xs.push(t); return xs; };
// 🎯 v228.69 걸어 둔 목표가 매도 (서버 주문 기록 48시간이 지나도 서버 것) → 폰 🆘 · 끄기가 취소함
const tlAsk = p => { const t = p?.tl; if (!t || t.fin || !(+t.px > 0)) return null; return t.id && t.id !== '?' ? { u: String(t.id).slice(0, 64) } : { at: +t.at || 0, p: +t.px, v: +t.qty }; };
const tlPlaced = st => [...(Array.isArray(st?.tlReg) ? st.tlReg : []).map(r => r && typeof r.m === 'string' ? (r.u && r.u !== '?' ? { m: r.m, s: 'ask', u: String(r.u) } : { m: r.m, s: 'ask', t: 'limit', p: +r.px, v: +r.q, at: +r.at || 0 }) : null), ...(st?.positions || []).map(p => { const a = p?.tl && tlAsk(p); return a ? { m: p.market, s: 'ask', ...(a.u ? { u: a.u } : { t: 'limit', p: a.p, v: a.v, at: a.at }) } : null; })].filter(Boolean);
// 📈 v228.9 차트 선: t1 = 1차 익절 값 (tp3 1단계 전) · dc = 남은 추가 매수(눌림) 값 최대 2개 (🐘 bigdca)
const t1Of = p => { const t = p?.tp3; return t && Number.isFinite(+t.t1) && !(+t.s >= 1) && +p.entry > 0 ? nn(p.entry * (1 + t.t1 / 100)) : null; };
const dcOf = p => { const d = p?.dca; if (!d || d.stop || !(+d.e0 > 0) || !Array.isArray(d.legs)) return []; return d.legs.filter((l, j) => j > 0 && l && !l.f && !l.off && Number.isFinite(+l.d)).slice(0, 2).map(l => nn(d.e0 * (1 - l.d / 100))).filter(v => v > 0); };
// 🤝 v228.32 all: 같은 코인에 몫이 둘이면 i (몫 id 앞 12자 · 폰 화면 줄 구분) · l ('c' 코드 몫 · 'm' 회의 몫)
// 🔒 v228.66 보유 카드가 서버와 같은 규칙 글을 쓰게: sc ⚡스캘핑 · is 처음 손절선 · mx 보유 한도(분) · ck 20분 점검 통과 · tr 추적 % · rn 더 들고 감 · pl [잠금 종류, 선, 목표 비율 x]
const plOf = p => ({ ...(p.scalp ? { sc: 1 } : {}), ...(+p.initStop > 0 && +p.initStop !== +p.stop ? { is: nn(p.initStop) } : {}), ...(+p.maxMin > 0 ? { mx: +p.maxMin } : {}), ...(p.checked ? { ck: 1 } : {}), ...(+p.trailPct > 0 ? { tr: +(+p.trailPct).toFixed(3) } : {}), ...(p.ran ? { rn: 1 } : {}), ...(['a', 'b', 'c'].includes(p.pl?.k) && +p.pl.s > 0 ? { pl: [p.pl.k, nn(p.pl.s), +p.pl.x > 0 ? +p.pl.x : 0] } : {}) });
export const posOf = (p, placed = null, all = null) => ({ ...(Array.isArray(all) && all.filter(x => x?.market === p.market).length > 1 ? { i: String(p.id ?? '').slice(0, 12), l: isCodeLot(p) ? 'c' : 'm' } : {}), m: p.market, n: p.name || String(p.market || '').replace(/^KRW-/, ''), q: nn(p.qty), e: nn(p.entry), s: nn(p.stop), tg: nn(p.target ?? p.grid?.sell), via: p.via || 'meet', o: +p.openedAt || Date.parse(p.openedAt) || 0, ...(p.adding ? { add: 1 } : {}), ...(placed ? { ask: askOf(p, placed) } : {}), ...(t1Of(p) ? { t1: t1Of(p) } : {}), ...(dcOf(p).length ? { dc: dcOf(p) } : {}), ...(ysOf(p) ? { ys: ysOf(p) } : {}), ...(+p.mft?.L > 0 ? { mt: { L: nn(p.mft.L), a: p.mft.act ? 1 : 0, t0: nn(p.mft.t0) } } : {}), ...(+p.dlk?.lsv > 0 ? { lk: [nn(p.dlk.lsv), +p.dlk.X || 0.7, p.dlk.act ? 1 : 0] } : {}), ...(+p.tl?.px > 0 && !p.tl.fin ? { tl: [nn(p.tl.px), nn(p.tl.qty)] } : {}), ...(+p.dka?.n > 0 && +p.dka.a0 > 0 && +p.dka.a1 > 0 ? { da: [Math.round(+p.dka.n), nn(p.dka.a0), nn(p.dka.a1)] } : {}), ...plOf(p) }); // ➕ v228.62 추가 매수 (보유 카드) // 📏 v228.45 학습 목표 (보유 카드)
// 🛑 v228.47 유진 학습 손절 (보유 카드 한 줄 · [학습 %, 기본 %, 적용 1|0])
export const ysOf = p => { const y = p?.dk?.ys; return y && +y.s > 0 && +y.s0 > 0 ? [+(+y.s).toFixed(2), +(+y.s0).toFixed(2), y.a ? 1 : 0] : null; };
// 🔧 v228 z3회차: 길마다 하루 매수 수 (s2·code·cl·nm·hunt·desk) 도 → 끄기 뒤 폰이 이어받음 (같은 날 길별 한도가 다시 열리지 않게)
export const LANE_DAY = Object.freeze(['s2', 'code', 'cl', 'nm', 'hunt', 'desk']);
const laneDay = day => { const o = {}; for (const k of LANE_DAY) { const v = Math.round(+day?.[k] || 0); if (v > 0) o[k] = Math.min(v, 1e4); } return o; };
// 🔧 v228 z5회차: 엔진이 st.day 에 쓰는 다른 숫자도 전부 (fast·lead·cs·aiSide · 앞으로 생길 길) → ln · 어젯밤 넘어온 보유 몫(carry · 하루 손실용) · 코인별 다시 사기 수(reDay) → re
export const DAY_BASE = Object.freeze(['date', 'trades', 'realized', 'aiKRW', 'startEquity', 'blocked', 'carry']);
const DAY_K_RE = /^[A-Za-z][A-Za-z0-9]{0,15}$/;
const lnDay = day => { const o = {}; for (const [k, v] of Object.entries(day || {})) { if (DAY_BASE.includes(k) || !DAY_K_RE.test(k) || typeof v !== 'number' || !Number.isFinite(v) || !(v > 0)) continue; o[k] = Math.min(Math.round(v), 1e9); if (Object.keys(o).length >= 40) break; } return o; };
const reDayOf = (st, d) => { const r = st?.reDay; if (!r || r.d !== d || !r.n || typeof r.n !== 'object') return null; const o = {}; for (const [m, n] of Object.entries(r.n)) if (/^KRW-[A-Z0-9]{1,20}$/.test(m) && +n > 0) o[m] = Math.min(Math.round(+n), 1e4); return Object.keys(o).length ? o : null; };
// ☁️ v228.4 폰에 보낼 대기 작전 (보기만 · 최대 10개 · 화면에 쓰는 것만)
const MKT_RE = /^KRW-[A-Z0-9]{1,20}$/;
//  📈 v228.14: 살아 있는 것만 (끝난 시각 지남 · 이미 산 코인 = held 는 뺌) · end: 정말 끝나는 시각 (눌림에 닿은 작전은 닿은 뒤 10분까지) → 서버 st 가 묵어도 폰이 시각으로 버림
export function waitsOf(ws, { now = Date.now(), held = [] } = {}) {
  const f = v => (Number.isFinite(+v) ? +v : 0);
  return liveWaits(ws, { now, held }).slice(0, 10).map(w => ({
    market: w.market, name: String(w.name || w.market.slice(4)).slice(0, 30), entry: f(w.entry), kind: w.kind === 'breakout' ? 'breakout' : 'dip', scalp: !!w.scalp,
    by: String(w.by || '').slice(0, 12), expiresAt: f(w.expiresAt), upPct: f(w.upPct), dropPct: f(w.dropPct), ...(Number.isFinite(waitEndAt(w)) ? { end: waitEndAt(w) } : {}),
    // 📈 v228.9 차트 선: sp·tp 계획 손절·익절 · at ATR % (반등 셈) · tch 눌림에 닿은 뒤 최저가 (반등 대기 값)
    ...(+w.plan?.stop_price > 0 ? { sp: f(w.plan.stop_price) } : {}), ...(+w.plan?.target_price > 0 ? { tp: f(w.plan.target_price) } : {}),
    ...(+w.atrPct > 0 ? { at: f(w.atrPct) } : {}), ...(+w.touch?.low > 0 ? { tch: { low: f(w.touch.low) } } : {}),
    ...(w.wr && +w.wr.e0 > 0 ? { wr: { e0: f(w.wr.e0), mv: f(w.wr.mv) } } : {}), // 👔 v228.x 🎯 작전 현실화 (원래 가격 · 30분 움직임 → 폰 '🎯 조정')
    ...(w.dwx ? { dwx: 1 } : {}), // ⏳⏳ v228.137 작전 겹침 (폰 대기 목록 '⏳⏳ 겹침 ×1.5')
  }));
}
export function watchOf(w) {
  return (Array.isArray(w?.coins) ? w.coins : []).filter(c => c && MKT_RE.test(String(c.m || ''))).slice(0, 6).map(c => ({ m: c.m, name: String(c.name || c.m.slice(4)).slice(0, 30) }));
}
//  📈 v228.14: held 보유 코인 · cfg ⚙ 큰 코인 길 끔이면 없음 · at 봉 받은 시각 (폰이 40분 지나면 버림)
export function bwOf(now = Date.now(), get, { held = [], cfg = null } = {}) {
  try { return bigWaitsOf(now, { ...(get ? { get } : {}), held, cfg }).filter(b => b && MKT_RE.test(String(b.m || ''))).slice(0, 11).map(b => ({ m: b.m, name: String(b.name || b.m.slice(4)).slice(0, 30), k: b.k === 'reb' ? 'reb' : 'dip', lv: nn(b.lv), ...(+b.lv2 > 0 ? { lv2: nn(b.lv2) } : {}), px: nn(b.px), ...(Number.isFinite(b.rsi) ? { rsi: b.rsi } : {}), ...(+b.at > 0 ? { at: Math.round(+b.at) } : {}) })); } catch { return []; }
}
// ⏸ v228.34 자동 멈춤 이유 (대표님이 멈춘 것은 없음) → 폰 '▶ 새 매수 다시' 아래 작은 글
export function killWhyOf(st) { const w = st?.kill ? st.killWhy : null; return w && typeof w === 'object' && w.by && w.by !== 'owner' ? { why: { by: String(w.by).slice(0, 12), w: String(w.why || '').slice(0, 80) } } : {}; }
// 💰 v228.34 계좌 요약 (금액·시각만 · 키 없음)
export function acctOut(a) { const f = v => Math.round(+v); if (!a || typeof a !== 'object' || !(+a.at > 0) || !Number.isFinite(+a.total) || !Number.isFinite(+a.krw)) return null; return { at: f(a.at), krw: f(a.krw), coin: Number.isFinite(+a.coin) ? f(a.coin) : 0, total: f(a.total), n: Number.isFinite(+a.n) ? f(a.n) : 0, ...(a.est ? { est: 1 } : {}) }; }
// 🔄 v228.46 토론 기여도 요약: 서버 dcState.sum (작은 숫자만)
const dcbOf = () => { try { const x = dcState().sum; return x && typeof x === 'object' && x.d30 ? { dcb: { at: +x.at || 0, mode: String(x.mode || ''), k: +x.k || 1, day: x.day || null, d30: x.d30 } } : {}; } catch { return {}; } };
// 🟠🏜 v228.43 요약 (작게 · 실패하면 null)
export function sgOut(engine, trades = [], now = Date.now()) { try { return sgIn(engine?.softSum?.(now, trades)); } catch { return null; } }
// 🎯 v228.51 시완 통과 순서 요약 (작게 · 실패하면 null)
export function spOut(engine, now = Date.now()) { try { return spIn(spSum(engine?.cfg || {}, now)); } catch { return null; } }
export function stSlice(engine, { trades = [], now = Date.now(), exitOnly = false } = {}) {
  const st = engine?.st || {}, cfg = engine?.cfg || {}, day = st.day || {};
  const d = kstDay(now), td = (trades || []).filter(t => t && t.mode === cfg.mode && Number.isFinite(t.pnl) && kstDay(Date.parse(t.at) || 0) === d);
  let eq = null; try { eq = engine.appEquity ? engine.appEquity() : engine.equity(); } catch { eq = null; }
  return {
    pos: (st.positions || []).map((p, _, a) => posOf(p, Array.isArray(st.srvOrd) ? st.srvOrd : [], a)), // 🤝 v228.32 같은 코인 두 몫
    run: { on: !!engine?.timer, auto: !!st.auto?.on, kill: !!st.kill, noBuy: !!st.kill, exitOnly: !!exitOnly, mode: ['live', 'hand'].includes(cfg.mode) ? cfg.mode : 'paper', ...killWhyOf(st) },
    // 🔧 z1회차: d·t·ai = 서버 하루 장부 (날짜 · 매수 수 · AI 비용) → 끄기 뒤 폰이 이어받음 (하루 손실 한도·하루 매매 수가 같은 날 0 부터 다시 열리지 않게)
    day: { d: typeof day.date === 'string' ? day.date : '', t: Math.round(+day.trades || 0), ai: Math.round(+day.aiKRW || 0), ...(+day.aiTrue > 0 ? { at: Math.round(Math.max(+day.aiTrue, +day.aiKRW || 0)) } : {}) /* 💸 v228.41 오늘 진짜 AI 사용 (초기화로 안 줄어듦) */, real: Math.round(+day.realized || 0), start: Math.round(+day.startEquity || 0), ...laneDay(day), ln: lnDay(day), carry: Math.round(+day.carry || 0), ...(reDayOf(st, typeof day.date === 'string' ? day.date : '') ? { re: reDayOf(st, day.date) } : {}), n: td.length, w: td.filter(t => t.pnl > 0).length, sum: Math.round(td.reduce((a, t) => a + t.pnl, 0)) },
    sp: spOut(engine, now), // 🎯 v228.51 시완 통과 순서 → 폰 📋 장치 현황판
    da: (() => { try { return daIn(daSum(now, undefined, cfg.mode, trades, (+cfg.feePct + +cfg.slippagePct) * 2 || 0.18)); } catch { return null; } })(), // ➕ v228.62 유진 추가 매수 → 폰 📋
    pk: (() => { try { return plIn(plSum(now, undefined, day)); } catch { return null; } })(), // 🔒 v228.66 보유 이익 잠금 → 폰 📋
    sfx: (() => { try { return [sfSum(cfg, now), ladSum(now)].map(x => String(x).slice(0, 600)); } catch { return null; } })(), // 🔒🪜 v228.179 번 돈 지키기 · 길 크기 사다리 → 폰 📋
    tl: (() => { try { return tlIn(tlSumOf(engine, now)); } catch { return null; } })(), // 📐✅📈 v228.70 추세선 묶음 → 폰 📋 · 차트 선
    kc: (() => { try { return kcIn(kcSum(cfg)); } catch { return null; } })(), sh: (() => { try { return shSum(); } catch { return null; } })(), bl: (() => { try { return blIn(blSumC(engine, now)); } catch { return null; } })(), tk: (() => { try { return tkSumC(engine, now); } catch { return null; } })(), /* 📐 v228.108 */ yl: (() => { try { return ylSumC(engine, now, { trades, tkV: tkIn(tkView(engine, now)) }); } catch { return null; } })(), /* 🎯 v228.111 유진 손절 공부·성적표 (≤3KB) */ rc: (() => { try { return rcSumC(engine, now, { trades }); } catch { return null; } })(), /* 👥 v228.119 루트별 매수 성적표 (≤1.5KB) */ ss: (() => { try { return ssSumC(engine, now); } catch { return null; } })(), /* 🔬 v228.120 AI 자리 쪼개 보기 (≤1.5KB) */ lmo: (() => { try { return lmViewC(cfg, now); } catch { return null; } })(), /* 📌 v228.125 연구소 메모 (≤1.5KB) */ xw: (() => { try { return ewIn(ewSumC(cfg, now)); } catch { return null; } })(), /* 🔗🧑‍⚖ v228.69 */ // 🔐🩺 v228.69 키 점검 · 서버 건강 → 폰 📋
    ed: (() => { try { return edIn(edSumC(cfg, now)); } catch { return null; } })(), // 🩺 v228.89 매수 직후 진단 → 폰 (숫자·정해진 이름만 · 작게)
    dr: (() => { try { return drIn(drSum(now)); } catch { return null; } })(), // 🎯 v228.50 유진 결과 셈 → 폰 📋 장치 현황판
    ...dcbOf(), // 🔄 v228.46 토론 기여도 요약 (서버가 채점 · 10분마다)
    sg: sgOut(engine, trades, now), // 🟠🏜 v228.43 쉼 절반 매수 · 가뭄 모드 → 폰 📋 장치 현황판
    acct: acctOut(st.acct), // 💰 v228.34 빗썸 실제 계좌 (원화·코인·합계) → 폰 '원화 확인 중'이 안 풀리던 것
    wc: watchOf(st.watch), // ☁️ v228.7 시완(SIM)이 훑은 코인 → 폰 차트 탭 SIM 칩 (예전엔 폰에 남은 옛 코인)
    amw: (() => { try { return awOf(engine, now); } catch { return []; } })(), // ⏳ v228.132 (aw 는 🧾 비용 요약 칸이라 amw) 👔 승우 조건 주문 (차트 탭 대기 목록·차트 선 · 보기만 · ≤900B)
    wt: waitsOf(st.waits, { now, held: (st.positions || []).filter(p => !isCodeLot(p)) }), // 🤝 v228.126 코드 몫만 있는 코인의 대기도 보임 // ☁️ v228.4 대기 작전 (차트 탭 대기 목록·차트 선용 · 보기만)
    bw: bwOf(now, undefined, { held: st.positions || [], cfg }), // 📈 v228.9 🐘 큰 코인 눌림·반등 대기 (폰 차트 칩·선 · 따로 st 로 보냄)
    wb: wbOut(st), // ⏳ v228.52 대기 매수 (🔬 부검·🪝 추격·🔍 다인 눌림 · ⏳ 확인 매수) → 폰 결정 카드·차트 선 (숫자만)
    pd: st.pending?.market && MKT_RE.test(String(st.pending.market)) ? { m: st.pending.market, n: String(st.pending.name || st.pending.market.slice(4)).slice(0, 30), ...pdNums(st.pending) } : null, // 📈 v228.9 결재 대기 칩 · ⏳ v228.52 크기 맞춘 진입·손절·목표 (숫자만)
    au: (() => { try { return auBoard(cfg, null, trades, now); } catch { return ''; } })(), // ⏳📊📝 v228.67 승우 승인률 세 줄 → 폰 📋
    wk: (() => { try { const y = learnY(cfg); return wkSlim(cfg, trades, now, undefined, { y, nx: learnYN(), hm: holdMed(trades) }); } catch { return undefined; } })(), // ⚖️ v228.92 무게 합계 유지 (원래→맞춘 · 되돌림 · 채점 시간 · 숫자만)
    brl: (() => { try { return brlSlim(cfg, trades, now); } catch { return undefined; } })(), // 📉 v228.98 기준 점수 반만 내리기 (쉼 · 낮춘 기준 거래 수·평균 · 숫자만)
    gg: (() => { try { const md0 = cfg?.mode || 'dry'; return ggSlim(cfg, trades.filter(t => (t.mode || 'dry') === md0), now); } catch { return undefined; } })(), // 🛠 v228.106 그리드 지키기 (연습·실전·쉼 · 미뤘을 것 숫자만)
    ub: (() => { try { return ubSlim(cfg, trades, now); } catch { return undefined; } })(), // 🚪 v228.97 회의 막힘 풀기 (쉼 · 풀어서 산 거래 수·평균 · 숫자만)
    lm: (() => { try { return lmSlim(cfg); } catch { return undefined; } })(), // 📐 v228.92 재윤·헌재·하준 학습 공식 상태 (숫자만)
    sf: (() => { try { return stfSlim(trades, now); } catch { return undefined; } })(), // 🧠 v228.76 1층 모델 (쉬는 묶음 · 바꾼 뒤 회의 거래 수·평균)
    sk: (() => { try { return skSlim(engine, cfg, now, { trades }) || undefined; } catch { return undefined; } })(), // 💪🎯 v228.91 강한 코인 (지금) · AI 자리·유진 완화 연습 · 유진 막힘 이유 (서버가 계산 · 1.6KB 안)
    lcb: (() => { try { return lcSlim(cfg, now, { trades }) || null; } catch { return null; } })(), // 🎚 v228.x 확신도로 막힌 매수 성적표 (서버가 계산 · 30초 기억 · 1.5KB 안 · 없으면 null)
    hb: (() => { try { return hbSlim(cfg, now, { trades }) || null; } catch { return null; } })(), // 🔭🧱 v228.89 관망 성적표 요약 (서버가 계산 · 1.5KB 안) · 🔧 v228.92 없으면 null (폰이 옛 값을 계속 들고 있지 않게) · 이번에 읽은 일지 씀
    mb: (() => { try { return mbSlim(cfg, now, { trades, positions: st.positions || [] }) || null; } catch { return null; } })(), // 🛒 v228.106 매수 횟수 늘리기 (관문별 단계·막은 수·증명·깔때기 · 서버가 계산 · 1.5KB 안)
    m3: (() => { try { return m3Sum(cfg, now, { trades }); } catch { return undefined; } })(), // 👔 v228.x 회의 매수 늘리기 3가지 (상태·오늘 수·결과 · 숫자만)
    s4: (() => { try { return s4Sum(cfg, now, { trades }); } catch { return undefined; } })(), // 💪 v228.x 압도적 합의 매수 (상태·오늘 수·성적 · 숫자만)
    sb: (() => { try { return sbSum(cfg, now, { trades }); } catch { return undefined; } })(), // 🏅 v228.x 압도적 점수 가산점 (점수대 가산·오늘 넘긴 수·성적 · 숫자만)
    sl: (() => { try { return liveViewOut(now); } catch { return null; } })(), // 🔴 v228.176 주식 실전 상태 (켜짐·켜는 단계·토스 확인·막힘·최근 주문 5 · 키·토큰 없음 · 2초 기억)
    dp: (() => { try { return dpSum(cfg, now, { trades }); } catch { return undefined; } })(), // 🏅 v228.175 고득점 다인 통과 (상태·오늘 통과 수·성적 · 숫자만)
    ups: (() => { try { return upsSum(cfg, now); } catch { return undefined; } })(), // 🏯 v228.x 업비트 그림자 (빗썸 vs 업비트 · 숫자 14개)
    dg: (() => { try { return dgSum(cfg, now, { trades }); } catch { return undefined; } })(), // 🎯 v228.x 유진 단골 10 (코인 10 · 단골 vs 그 외 · 숫자만)
    mt: (() => { try { return mtSum(cfg, now, { trades }); } catch { return undefined; } })(), // 👯 v228.x (숫자 4개)
    wf: (() => { try { return wfSum(cfg, now, { trades }); } catch { return undefined; } })(), // ⚖🗣 v228.x (숫자 12개)
    ag: (() => { try { return agSum(cfg, now, { trades }); } catch { return undefined; } })(), // 🔥 v228.x 승우 공격 (숫자 5개)
    al: (() => { try { return alSlim(cfg, now) || undefined; } catch { return undefined; } })(), // 📈 v228.x 승우 결재 성적표 (7일 · 날마다 숫자 6개 · 30초 기억 · 1.5KB 안)
    zc: (() => { try { return zcSum(cfg, now, { trades }) || undefined; } catch { return undefined; } })(), // ⚖ v228.x 점수 영점 (직원 7명 평균 · 숫자만 · 작게)
    ab: (() => { try { return abSum(cfg, now, { trades }); } catch { return undefined; } })(), // 🔎 v228.x 회의 관문 현황 (승우 앞/뒤 · 한도 · 찬반 · Top 3 · B안 · 숫자만)
    cs: (() => { try { return csIn(csSum(cfg, now)) || undefined; } catch { return undefined; } })(),
    sw: (() => { try { return swIn(swSum(cfg, now)) || undefined; } catch { return undefined; } })(), // 🚧📈 v228.x 흔들림 거르기 · 장면 기대 수익 (숫자만 · 1.5KB 안) // 🔎🛡 v228.x 후보 고치기 · 장면 막기 (숫자만 · 1.5KB 안)
    yb: (() => { try { return ybSum(cfg, trades); } catch { return undefined; } })(), // 📒 v228.220 매수 확대 비교 (숫자만)
    tu: (() => { try { return tuSum(cfg); } catch { return undefined; } })(), // 🎯 v228.218
    mf: (() => { try { return mfSum(cfg, now, { trades, positions: st.positions || [] }); } catch { return undefined; } })(), // 🛎 v228.x 회의 매수 바닥 · 오늘 깔때기 (숫자만)
    td: (() => { try { return tdSum(cfg, now, { trades }); } catch { return undefined; } })(), // 🌊 v228.x 상승장 완화 (켜짐·오늘 분·산 것·최근 15건 합 · 숫자만)
    dwx: (() => { try { return dwSum(cfg, now, { trades }); } catch { return undefined; } })(), // ⏳⏳ v228.137 작전 겹침 ×1.5 (상태·최근 거래 합·×1.5−×1 차이 · 숫자만)
    am: (() => { try { return amSlim(cfg, now, { trades, watches: (engine?.amOn || []).filter(x => !x.done) }) || null; } catch { return null; } })(), // 👔 v228.111 승우 매수 늘리기 (항목별 산 수·평균·상태·조건 주문 · 서버가 계산 · 1.5KB 안)
    ad: (() => { try { return adSlim(cfg, now, { trades }) || null; } catch { return null; } })(), // 📝 v228.126 다인·승우 더 사기 (항목별 산 수·평균·상태 · 관망 종류 채점 · 대기 작전 · 서버가 계산)
    rl: (() => { try { return rlSlim(cfg, now, { trades }) || null; } catch { return null; } })(), // 🛡 v228.99 리스크팀 규칙 성적 (서버가 계산 · 1.5KB 안 · 없으면 null)
    tf: (() => { try { return tfSlim(cfg, engine?.tgfV?.(), now) || undefined; } catch { return undefined; } })(), // 🎯 v228.91 목표가 맞추기 요약 (서버가 계산 · 1KB 안)
    mx: (() => { try { return mxSlim(cfg, now); } catch { return undefined; } })(), // 🤝 v228.84 민재·재윤·헌재 해석 (직원별 상태·짝 수·평균·t · 마지막 한 줄 3개씩 · 작게)
    dx: (() => { try { return dxSlim(cfg, now); } catch { return undefined; } })(), // 🤝 v228.102 다인 코드+하이쿠 같이 (상태·쌍 수·평균·비슷/다시 정리 수·오늘 원 · 숫자만)
    mr: (() => { try { return mrSlim(cfg, now); } catch { return undefined; } })(), // 🤝 v228.100 합의·재정리 (직원별 상태·짝 수·평균·t·엇갈림·오늘 ₩ · 숫자만)
    dh: (() => { try { return dhSlim(now); } catch { return null; } })(), // 📝 v228.89 다인 계획 실전·쉼 (그림자면 없음 · ⚙ 👥 지금 실제 방식 표)
    tp: (() => { try { return tpSlim(); } catch { return 0; } })(), // 📈 v228.89 민재 코드 승격 (⚙ 👥 표)
    pg: (() => { try { return pgLine(cfg, now, { trades }); } catch { return undefined; } })(), // 🧪 v228.181 맛보기 성적표 한 줄
    ah: (() => { try { return ahSlim(trades, now); } catch { return undefined; } })(), // 👔 v228.46 승우 결재 깊이 (깊이 · 결재 수 · 합계 % · 쉬는 중)
    rg: (() => { try { return cfg.regimeW === 'off' ? '' : rgChip(now); } catch { return ''; } })(), // 🧭 v228.46 시장 상황 칩 (폰 사무실)
    yjm: (() => { try { return engine?.deskYjmLine?.(now) || ''; } catch { return ''; } })(), // 🟢📦 v228.68 유진 신호 종류 증명 · 자리 (폰 📋 장치 현황판)
    dlk: (() => { try { return [dlBoard(cfg, engine?.dlV?.(), now), mfeBoard(cfg, engine?.mfeV?.(), now), tlBoard(cfg, engine?.tlV?.(), now)].join('\n'); } catch { return ''; } })(), // 🔒📏 v228.64 유진 이익 잠금 · 길별 학습 목표 (폰 📋 장치 현황판)
    dsc: (() => { try { return scLineNow(cfg, () => trades, engine, now); } catch { return ''; } })(), // 🧠 v228.70 유진 점수 (폰 📋 장치 현황판)
    rck: (() => { try { return rpOut(rpLoad(), !!engine?._rpJ); } catch { return null; } })(), // ⏩ v228.69 과거 기록 검사 → 폰 📋
    nr: (() => { try { return nrOut((+cfg.feePct + +cfg.slippagePct) * 2 || 0.18, now); } catch { return null; } })(), // 🔧 v228.92 30초 묶음 // 🔓 v228.89 노이즈 손절 위험 풀기 진행 (🌏 바이낸스 선행) → 폰 🚧 카드
    pb: (() => { try { return pbOut(now); } catch { return null; } })(), // 🧪 v228.92 연습 중인 길 (서버가 10분마다 계산 · 저장값만 · ≤ 4KB · 바뀔 때만 감)
    shp: (() => { try { return shpOut(); } catch { return null; } })(), // 🧹 v228.69 그림자 정리 후보 → 폰 📋
    drg: (() => { try { return drLineNow(cfg, () => engine?.deskL?.()?.rows || [], now); } catch { return ''; } })(), // 📉 v228.53 유진 상황별 신호 (폰 📋 장치 현황판)
    i4: (() => { try { return i4LineNow(cfg, () => engine?.deskS?.() || {}, () => engine?.deskL?.()?.i4rows || [], now); } catch { return ''; } })(), // 📊 v228.70 새 지표 4개 (폰 📋)
    lb: (() => { try { return { s: labOut(), cw: cwSum(cfg, null, now), mj: mjSum(cfg), eh: ehSum(cfg, undefined, now) }; } catch { return null; } })(), // 🧪 v228.79 B1 채원·무진·은호 (상태 · 📋 줄 → 폰)
    lb2: (() => { try { return { ia: iaSum(cfg, now), hr: hrSum(cfg, undefined, now, { max: HR_EMIT_MAX }), ty: tySum(cfg, undefined, now), sy: sySum(cfg) }; } catch { return null; } })(), // 🧪 v228.82 B1 이안·하람·태윤·소율 (📋 줄 · 🧯 최근 보고 → 폰 · 직원 상태는 lb.s)
    lbm: (() => { try { return bmSum(cfg, now); } catch { return null; } })(), // 🏛 v228.103 B1 연구실 회의실 (게시판 8개 · 마지막 회의 · ≤ 3KB)
    lb3: (() => { try { return { rf: rfSum(cfg, now), qa: qaSum(cfg) }; } catch { return null; } })(), // 🧮🩺 v228.92 B1 규리 증명 심판 · 보미 매매 품질 (📋 줄 → 폰)
    ...(() => { try { const x = ldSplit(ldOut(cfg, { trades, now, max: LD_MAX, srv: true, cacheMs: 15e3 })); return { ld: x.b, ldt: x.t }; } catch { return { ld: null, ldt: null }; } })(), // 🧪 v228.83 B1 직원 자세히 (≤ 11000바이트 · 15초 기억 · 따로 보냄) · 1분마다 바뀌는 시각은 작은 ldt 로 (본문은 발견이 바뀔 때만 감)
    gw: (() => { try { return gwOut(null, (+cfg.feePct + +cfg.slippagePct) * 2 || 0.18, now); } catch { return null; } })(), // 🔓 v228.89 서버 문턱의 💱 호가 기준 · 🔓 풀린 기준 문장 → 폰 🚧 카드 (폰 기록 말고 서버 값)
    wn: (() => { try { return wnOut(engine); } catch { return null; } })(), // 🌍 v228.89 📡 감시 개수 · 마지막 시세 시각 · 받은 코인 수 · 실패 이유 (≤ 400바이트)
    hw: (() => { try { return hwOut(engine, now); } catch { return []; } })(), // 🩺 v228.133 (≤ 400바이트)
    eq: nn(eq, 0), cash: nn(st.cash, 0), intents: (st.orderIntents || []).length, down: engine?.down ? String(engine.down.why || engine.down.msg || '빗썸 연결 문제').slice(0, 120) : '',
  };
}
const coinBal = (acc, c) => { const a = (Array.isArray(acc) ? acc : []).find(x => x?.currency === c); return a ? (+a.balance || 0) + (+a.locked || 0) : 0; };
// 서버 보유 ↔ 빗썸 잔고 (5천원 아래 · 주문 중인 코인은 뺌) → {ok, diffs:[{m, srv, bx}]}
export function auditCompare(positions, acc, { prices = {}, intents = [], dust = 5000 } = {}) {
  const busy = new Set((intents || []).map(x => x?.market).filter(Boolean));
  const want = new Map();
  for (const p of positions || []) want.set(p.market, (want.get(p.market) || 0) + Math.max(0, (+p.qty || 0) - (+p.tl?.fv || +p.tl?.pv || 0))); // 🎯 v228.265 걸린 목표가 매도로 이미 팔린 것을 아는 양은 뺌
  const ms = new Set([...want.keys(), ...(Array.isArray(acc) ? acc : []).filter(a => a?.currency && a.currency !== 'KRW' && a.currency !== 'P').map(a => 'KRW-' + a.currency)]);
  const diffs = [];
  for (const m of ms) {
    if (busy.has(m)) continue;
    const srv = want.get(m) || 0, bx = coinBal(acc, m.slice(4)), px = +prices[m] || +(positions || []).find(p => p.market === m)?.entry || 0;
    if (!want.has(m) && !(px > 0)) continue; // 앱이 모르는 코인 (값 모름 · 대표님이 따로 산 것): 비교 안 함
    if (Math.abs(srv - bx) * px < dust) continue;
    diffs.push({ m, srv: nn(srv), bx: nn(bx) });
  }
  return { ok: !diffs.length, diffs };
}

// 🆘 폰이 판 주문 → 장부만 닫기 (주문 안 함)
//  uuid 가 있으면 빗썸 주문 조회(서명 GET /v1/order)로 실제 체결 양·값 · 없거나 못 읽으면 잔고(서명 GET /v1/accounts)로 빠진 양만
//  engine.close 를 쓰되 그 한 번만 broker.sell 대신 '이미 체결된 것'을 돌려줌 (close 는 broker.sell 을 부를 때까지 기다리는 곳이 없음 → 다른 매도와 안 섞임)
export function fillOf(o, feePct = 0.04) {
  const tr = Array.isArray(o?.trades) ? o.trades : [];
  let qty = +o?.executed_volume || 0, funds = tr.reduce((a, t) => a + (+t?.funds || (+t?.price || 0) * (+t?.volume || 0)), 0);
  if (!(qty > 0)) qty = tr.reduce((a, t) => a + (+t?.volume || 0), 0);
  if (!(qty > 0)) return null;
  const fee = Number.isFinite(+o?.paid_fee) && o?.paid_fee != null ? +o.paid_fee : funds * feePct / 100;
  const avg = funds > 0 ? funds / qty : 0;
  return { qty, avg, fee, proceeds: funds > 0 ? funds - fee : 0 };
}
// 🔧 v228 z4회차: Caddy 기록 길은 uuid 를 모름 → 빗썸 체결 목록(완료·일부 체결 뒤 취소)에서 그 매도를 찾음
//  같은 코인 · 매도 · Caddy 시각(at) 앞 2분 ~ 뒤 1분 · 양(v)이 같으면 (양을 모르면 그 시간대 매도가 딱 하나일 때만)
//  → { uuid } (새로 찾음) | { dup: true } (이미 맞춘 uuid 만 맞음) | { none: true } (목록을 다 읽었고 그 매도 체결이 없음)
//    | { err: true } (목록을 못 읽음 · 🔧 z5회차: '없음' 과 다름 → 잔고로 넘어가지 않음) | { ambig: true } (양을 모르는데 여럿) | null (찾을 수 없음: 시각·조회 없음)
export const SOS_FIND = Object.freeze({ earlyMs: 120e3, lateMs: 60e3 });
export async function findSosOrder(engine, m, { at = 0, v = null, seen = [] } = {}) {
  if (!(+at > 0) || typeof engine.api?.orders !== 'function') return null;
  const hits = [];
  for (const state of ['done', 'cancel']) {
    let list; try { list = await engine.api.orders({ market: m, state, limit: 100 }); } catch { return { err: true }; }
    if (!Array.isArray(list)) return { err: true };
    for (const o of Array.isArray(list) ? list : []) {
      if (!o?.uuid || o.side !== 'ask' || (o.market && o.market !== m) || !(+o.executed_volume > 0)) continue;
      const t = Date.parse(o.created_at);
      if (!Number.isFinite(t) || t < +at - SOS_FIND.earlyMs || t > +at + SOS_FIND.lateMs) continue;
      if (v != null && Number.isFinite(+v) && !numEq(+v, +o.volume)) continue;
      hits.push(o);
    }
  }
  const fresh = hits.filter(o => !seen.includes(o.uuid));
  if (fresh.length === 1 || (fresh.length > 1 && v != null)) return { uuid: String(fresh[0].uuid).slice(0, 80) };
  if (!fresh.length && hits.length) return { dup: true };
  return fresh.length ? { ambig: true } : { none: true };
}
export async function extsellBook(engine, p, { uuid = '', at = 0, v = null, log = () => {} } = {}) {
  const seen = Array.isArray(engine.st.sosDone) ? engine.st.sosDone : (engine.st.sosDone = []); // 같은 uuid 는 한 번만 (명령 번호가 달라도)
  if (uuid && seen.includes(uuid)) return { ok: true, msg: '이미 맞췄어요', dup: true };
  const lots = (engine.st.positions || []).filter(x => x.market === p.market && x.mode !== 'hand'); if (!lots.includes(p)) lots.unshift(p); // 🤝 v228.32 폰 🆘 는 코인 단위로 팖 → 같은 코인 몫 전부
  if (lots.some(x => engine.closing?.has?.(x.id) || x.adding)) return { ok: false, msg: '서버가 이 코인을 처리 중 · 잠시 뒤 다시' }; // 서버 매도와 겹치면 다음에
  const px = +engine.prices?.[p.market] || +p.entry || 0, fee = +engine.cfg?.feePct || 0.04, live = engine.cfg?.mode === 'live';
  if (live && !uuid) {
    const h = await findSosOrder(engine, p.market, { at, v, seen });
    if (h?.dup) return { ok: true, msg: '이미 맞췄어요', dup: true };
    // 🔧 v228 z5회차: 체결 목록을 못 읽음(429 등) → 다음에 다시 (잔고만으론 대표님 코인과 못 가림 · 지우면 유령 보유가 대표님 코인을 팖)
    if (h?.err) return { ok: false, msg: '빗썸 체결 기록을 못 읽었어요 · 다음에 다시' };
    // 목록을 다 읽었는데 그 시각 그 매도 체결이 없음 → 안 팔림 (장부 그대로 · 맞출 일은 끝)
    if (h?.none) return { ok: true, msg: '빗썸에 그 매도 체결이 없어요 · 서버가 계속 관리', none: true };
    if (h?.uuid) uuid = h.uuid;
  }
  let f = null;
  if (live && uuid && typeof engine.api?.order === 'function') { try { f = fillOf(await engine.api.order(uuid), fee); } catch (e) { log(`🆘 주문 조회 실패: ${redact(String(e?.message || e)).slice(0, 80)}`); } }
  if (!f && live && typeof engine.api?.accounts === 'function') {
    let acc = null; try { acc = await engine.api.accounts(); } catch { acc = null; }
    if (!acc) return { ok: false, msg: '빗썸 잔고를 못 읽었어요 · 다음에 다시' };
    // 🔧 v228 z4회차: 대표님이 같은 코인을 가지고 있으면 잔고만으론 서버 몫이 팔렸는지 모름 → 원래 가진 양(coinBase.base)을 빼고 봄
    //  원래 가진 양이 있는데 '아직 있음' 으로 보이거나 · 원래 가진 양을 모르면 ok:false (맞출 일을 남김 · 체결 목록으로 다시)
    const have = coinBal(acc, p.market.slice(4)), q = lots.reduce((a, x) => a + (+x.qty || 0), 0), cb = engine.st?.coinBase?.[p.market];
    const base = cb && Number.isFinite(+cb.base) ? Math.max(0, +cb.base) : null;
    let sold;
    if (have * px < 5000) sold = q;
    else if (base == null) return { ok: false, msg: '원래 가진 양을 몰라 잔고로 못 맞춰요 · 다음에 다시' };
    else {
      const srvHave = Math.max(0, have - base);
      // 🔧 v228 z5회차: 잔고만으론 '아직 있음' 을 확정하지 않음 (Caddy 기록엔 매도 POST 가 있음 · 원래 가진 양은 낮아지기만 해서 뒤에 산 대표님 코인을 못 가림) → 체결 목록으로 다시
      if (srvHave >= q * 0.999) return { ok: false, msg: base > 0 ? '대표님 코인과 섞여 잔고로 못 맞춰요 · 체결 기록으로 다시' : '잔고로는 팔렸는지 몰라요 · 체결 기록으로 다시' };
      sold = srvHave * px < 5000 ? q : q - srvHave;
    }
    f = { qty: sold, avg: px, fee: sold * px * fee / 100, proceeds: sold * px * (1 - fee / 100), est: 1 };
  }
  const Q = lots.reduce((a, x) => a + (+x.qty || 0), 0);
  if (!f) { const q = Q; f = { qty: q, avg: px, fee: q * px * fee / 100, proceeds: q * px * (1 - fee / 100), est: 1 }; } // 가상: 지금 값으로
  if (!(f.proceeds > 0)) f = { ...f, proceeds: f.qty * (f.avg || px) * (1 - fee / 100), avg: f.avg || px, est: 1 };
  if (f.qty > Q) f = { ...f, proceeds: f.proceeds * (Q / f.qty), fee: (+f.fee || 0) * (Q / f.qty), qty: Q }; // 서버 장부보다 많이 판 것(대표님 코인)은 장부 밖
  const b = engine.broker, own = b && Object.prototype.hasOwnProperty.call(b, 'sell'), s0 = b?.sell;
  const done = [];
  // 🤝 v228.32 같은 코인 몫이 둘이면 판 양을 몫 양 비율로 나눠 몫마다 장부를 닫음 (일지·성적은 몫마다)
  for (const x of lots) {
    const r = Q > 0 ? (+x.qty || 0) / Q : 1, share = lots.length > 1 ? { ...f, qty: f.qty * r, proceeds: f.proceeds * r, fee: (+f.fee || 0) * r } : { ...f };
    if (b) b.sell = async () => ({ ...share });
    try { done.push(engine.close(x, 'sos', f.avg || px)); } finally { if (b) { if (own) b.sell = s0; else delete b.sell; } }
  }
  try { await Promise.all(done); } catch (e) { log(`🆘 ${p.name || p.market} 기록 맞추기 미룸: ${redact(String(e?.message || e)).slice(0, 80)}`); return { ok: false, msg: '서버가 걸어 둔 목표가 매도를 아직 확인 중 · 잠시 뒤 다시' }; } // 🎯 v228.69 장부를 못 닫았으면 폰이 다시 보냄
  if (uuid) { seen.push(uuid); if (seen.length > 50) seen.splice(0, seen.length - 50); }
  const still = posBy0(engine, p.market);
  try { for (const x of engine.st.positions || []) if (x.market === p.market) delete x.sellAgain; engine.save?.(); } catch { /* 다음 저장에 */ } // 일부만 팔림: 남은 양은 서버가 규칙대로 (바로 다시 팔지 않음)
  return { ok: true, msg: still ? `일부 ${+f.qty.toFixed(8)} 맞췄어요 · 남은 양은 서버가 관리` : '맞췄어요' };
}
const posBy0 = (engine, m) => (engine.st?.positions || []).find(x => x.market === m);

// ── ☁️ v228 끄기 = 전부 팔기 (페이지 안 · 엔진이 빗썸 서명) ───────────────────────
//  서버가 맡은 코인 = 보유 · 주문 기록 · 24시간 안에 거래한 코인 (잔고 확인용) · 취소는 주문 기록과 맞는 주문만 (대표님이 따로 가진 코인·주문은 안 건드림)
const DAY = 24 * 3600e3;
const isLive = engine => engine.cfg?.mode === 'live';
export function offPos(engine, { now = Date.now() } = {}) {
  const st = engine?.st || {};
  const positions = (st.positions || []).map(p => ({ id: String(p.id ?? p.market), m: p.market, q: +p.qty || 0, px: +engine.prices?.[p.market] || +p.entry || 0, ...(p.mode === 'hand' ? { hand: 1 } : {}) }));
  const its = (st.orderIntents || []).filter(Boolean);
  const traded = Object.entries(st.coinBase || {}).filter(([, b]) => now - (+b?.at || 0) < DAY).map(([m]) => m);
  const markets = [...new Set([...positions.map(p => p.m), ...its.map(x => x.market), ...traded].filter(m => typeof m === 'string'))];
  return { ok: true, positions, intents: its.length, intentMk: [...new Set(its.map(x => x.market).filter(Boolean))], markets, live: isLive(engine) };
}
// 🔧 v228 'ON = 0개일 때만' (폰): 이 폰이 낸 (또는 누구 것인지 모르는) 빗썸 미체결 주문 수 · 대표님이 빗썸 앱에서 건 주문('own')은 안 셈
//  실전(live·hand)만 · 못 읽으면 throw (부른 쪽이 '모름 = 안 넘어감')
//  🔧 v228 z1회차: 폰은 낸 주문을 적어 두지 않음(srvOrd 는 서버 페이지만) · coinBase.at 은 매도에도 바뀜 → '언제 생겼나' 로 대표님 것을 가리면
//   취소가 확인 안 된 이 폰의 지정가 매수(빗썸에 남음)를 놓침 → 이 폰이 맡은 코인(보유·주문 기록·24시간 거래)의 빗썸 미체결은
//   그 코인의 마지막 거래 24시간 전 뒤에 생긴 것을 다 셈 (그보다 오래된 것만 대표님 것으로 봄 · 대표님 주문이면 빗썸 앱에서 취소하라고 알림)
export async function openMine(engine, { now = Date.now() } = {}) {
  if (!['live', 'hand'].includes(engine?.cfg?.mode) || !engine.api?.orders) return { ok: true, n: 0, list: [] };
  const o = offPos(engine, { now }), cb = engine.st?.coinBase || {};
  const list = (await waitOrders(engine, o.markets)).filter(x => { const t = Date.parse(x.created_at), at = +cb[x.market]?.at || now; return !Number.isFinite(t) || t > at - DAY; });
  return { ok: true, n: list.length, list: list.map(x => ({ m: x.market, side: x.side, uuid: x.uuid })) };
}
async function waitOrders(engine, markets) {
  const out = [];
  for (const m of markets) { const w = await engine.api.orders({ market: m, state: 'wait', limit: 100 }); for (const o of Array.isArray(w) ? w : []) if (o?.uuid && (!o.market || o.market === m)) out.push({ ...o, market: o.market || m }); }
  return out;
}
// 🔧 v228 2회차: 서버(앱)가 낸 주문만 · 기록과 같은 코인·같은 방향·기록 뒤(1분 여유)에 생긴 주문 (대표님이 빗썸 앱에서 건 주문은 안 건드림)
//  🔧 v228 4회차: 3회차의 'coinBase.at 뒤에 생긴 주문은 다 서버 것' 은 대표님 주문까지 취소했음
//   → 서버 페이지가 낸 주문을 st.srvOrd 에 적어 둠 (uuid · 시간 초과로 uuid 를 모르면 모양: 방향·종류·값·양)
//   → 기록·적어 둔 것과 맞으면 서버 것 · 서버가 최근 거래한 코인인데 맞는 게 없으면 '누구 것인지 모름' (취소 안 하고 끄기를 멈춤)
export const ORD_LOG = Object.freeze({ max: 200, ageMs: 48 * 3600e3, earlyMs: 60e3, lateMs: 180e3 });
const numEq = (a, b) => Math.abs(+a - +b) <= 1e-9 * Math.max(1, Math.abs(+a), Math.abs(+b));
const placedHit = (o, r) => {
  if (!r || r.m !== o?.market || (o.side && r.s !== o.side)) return false;
  if (r.u) return r.u === o.uuid;
  const t = Date.parse(o.created_at);
  if (!Number.isFinite(t) || t < +r.at - ORD_LOG.earlyMs || t > +r.at + ORD_LOG.lateMs) return false;
  if (r.t && o.ord_type && r.t !== o.ord_type) return false;
  if (r.p != null && o.price != null && !numEq(r.p, o.price)) return false;
  if (r.v != null && o.volume != null && !numEq(r.v, o.volume)) return false;
  return r.p != null || r.v != null;
};
// 'srv' (서버 것 · 취소함) | 'unk' (모름 · 취소 안 하고 끄기 멈춤) | 'own' (대표님 것 · 안 건드림)
export function ordKind(o, intents = [], coinBase = null, placed = []) {
  const t = Date.parse(o?.created_at);
  if ((intents || []).some(it => it && it.market === o?.market && (!it.side || !o?.side || it.side === o.side) && (!Number.isFinite(t) || !(+it.at > 0) || t >= +it.at - 60e3))) return 'srv';
  if ((Array.isArray(placed) ? placed : []).some(r => placedHit(o, r))) return 'srv';
  const at = +coinBase?.[o?.market]?.at;
  return (o?.side === 'bid' || o?.side === 'ask') && Number.isFinite(t) && at > 0 && t >= at - 60e3 ? 'unk' : 'own';
}
export const srvOrder = (o, intents = [], coinBase = null, placed = []) => ordKind(o, intents, coinBase, placed) === 'srv';
// 서버 페이지가 주문을 낼 때 적음 (키·서명 없음 · 코인·방향·종류·값·양·uuid 만)
export function notePlaced(st, body, uuid = '', { now = Date.now() } = {}) {
  if (!st || !body || typeof body.market !== 'string') return null;
  const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
  const r = { m: body.market.slice(0, 20), s: body.side === 'ask' ? 'ask' : 'bid', t: String(body.ord_type || '').slice(0, 8), p: num(body.price), v: num(body.volume), at: now, ...(uuid ? { u: String(uuid).slice(0, 64) } : {}) };
  const cut = now - ORD_LOG.ageMs;
  st.srvOrd = [...(Array.isArray(st.srvOrd) ? st.srvOrd : []).filter(x => x && +x.at > cut), r].slice(-ORD_LOG.max);
  return r;
}
// 빗썸 주문 길(Bithumb._do)에 한 번만 끼움 (서버 페이지에서만 · 폰은 그대로) · 보내기 전에 모양 · 답이 오면 uuid
const TAPPED = Symbol.for('pt.srvOrdTap');
let ORD_ST = null;
export function tapOrders(stOf) {
  ORD_ST = typeof stOf === 'function' ? stOf : null;
  const P = Bithumb.prototype;
  if (P[TAPPED]) return false;
  const d0 = P._do;
  P._do = async function (method, path, opts = {}) {
    const st = method === 'POST' && path === '/v1/orders' && opts?.body ? ORD_ST?.() : null;
    const r = st ? notePlaced(st, opts.body) : null;
    const out = await d0.call(this, method, path, opts);
    if (r && out?.uuid) { r.u = String(out.uuid).slice(0, 64); delete r.p; delete r.v; }
    return out;
  };
  P[TAPPED] = true;
  return true;
}
const srvMarkets = engine => [...new Set((engine?.st?.orderIntents || []).map(x => x?.market).filter(m => typeof m === 'string'))];
const traded24 = (engine, now = Date.now()) => Object.entries(engine?.st?.coinBase || {}).filter(([, b]) => now - (+b?.at || 0) < DAY).map(([m]) => m);
// 볼 코인: 넘겨받은 코인(보유·24시간 거래·offMk) + 주문 기록 코인 + 24시간 안 거래한 코인
const offMarkets = (engine, markets) => [...new Set([...(Array.isArray(markets) ? markets : []), ...srvMarkets(engine), ...traded24(engine)].filter(m => typeof m === 'string' && /^KRW-[A-Z0-9]{1,20}$/.test(m)))].slice(0, 200);
// 서버 것 · 모르는 것 (대표님 것은 뺌)
// 🎯 v228.69 걸어 둔 목표가 매도(tlReg · p.tl)도 서버 것 (주문 기록 48시간이 지나도)
const kindWaits = async (engine, ms) => { const its = (engine.st?.orderIntents || []).filter(Boolean), cb = engine.st?.coinBase || {}, pl = [...(engine.st?.srvOrd || []), ...tlPlaced(engine.st)]; return (await waitOrders(engine, ms)).map(o => ({ o, k: ordKind(o, its, cb, pl) })).filter(x => x.k !== 'own'); };
const srvWaits = async (engine, ms) => (await kindWaits(engine, ms)).filter(x => x.k === 'srv').map(x => x.o);
// 미체결 주문 취소 → 다시 읽기 · {ok, n (취소한 수), left (남은 수), markets}
export async function offCancel(engine, { markets = [] } = {}) {
  if (!isLive(engine)) return { ok: true, n: 0, left: 0, markets: [] };
  const im = offMarkets(engine, markets);
  let w; try { w = await kindWaits(engine, im); } catch (e) { return { ok: false, msg: redact(String(e?.message || e)).slice(0, 80), markets: im }; }
  // 🔧 v228 4회차: 누구 것인지 모르는 주문이 있으면 아무것도 취소하지 않고 멈춤 (대표님이 빗썸 앱에서 직접 취소)
  const unk = [...new Set(w.filter(x => x.k === 'unk').map(x => x.o.market))];
  if (unk.length) return { ok: false, unk, n: 0, left: 0, markets: unk, msg: '누구 것인지 모르는 빗썸 미체결 주문' };
  w = w.map(x => x.o);
  for (const o of w) { try { await engine.api.cancel(o.uuid); } catch { /* 이미 끝났을 수 있음 · 다시 읽어 봄 */ } }
  let w2; try { w2 = await srvWaits(engine, im); } catch (e) { return { ok: false, msg: redact(String(e?.message || e)).slice(0, 80), markets: im }; }
  return { ok: true, n: w.length, left: w2.length, markets: [...new Set(w2.map(o => o.market))] };
}
// 보유 하나 팔기 (평소 매도 길 engine.close · 주문 결과 확인 · 일지·학습 그대로) · 먼지(최소 주문 아래)는 주문 없이 장부만
//  → {ok, sold|dust|gone, krw} · 팔렸는지는 '장부에서 빠졌나' 로 (close 는 실패를 삼키고 sellAgain 으로 남김)
// 🔧 v228 z4회차: 잔고를 '쓸 수 있는 양(balance)' 과 '주문에 묶인 양(locked)' 으로 나눠 읽음
//  (끄기 F3 취소 직후 빗썸이 코인을 아직 locked 로 보이면 broker.sell 은 balance 0 → '이미 계좌에 없음' 으로 장부에서 지웠음 · 주문 없이)
const coinBal2 = (acc, c) => { const a = (Array.isArray(acc) ? acc : []).find(x => x?.currency === c); return { free: +a?.balance || 0, lock: +a?.locked || 0 }; };
export const OFF_LOCK = Object.freeze({ tries: 3, ms: 1000 });
export async function offSell(engine, { id = '', dustKrw = 5000 } = {}, { log = () => {}, sleep = ms => new Promise(r => setTimeout(r, ms)), tries = OFF_LOCK.tries, ms = OFF_LOCK.ms } = {}) {
  const st = engine.st, find = () => (st.positions || []).find(x => String(x.id ?? x.market) === String(id));
  const p = find();
  if (!p) return { ok: true, gone: true };
  if (p.mode === 'hand') return { ok: false, msg: '직접 주문 보유는 빗썸 앱에서 팔아 주세요' };
  if (engine.closing?.has?.(p.id)) return { ok: false, msg: '파는 중 · 잠시 뒤' };
  const sib = (st.positions || []).filter(x => x !== p && x.market === p.market && x.mode === p.mode); // 🤝 v228.32 같은 코인 다른 몫: 'srvoff' 는 두 몫을 한 주문으로 (먼지도 두 몫 합으로 봄)
  if (sib.some(x => engine.closing?.has?.(x.id))) return { ok: false, msg: '같은 코인 다른 몫을 파는 중 · 잠시 뒤' }; // 기다리는 사이 아래 broker.sell 바꿔치기(먼지·묶인 양 확인)가 풀리므로 지금은 안 팖
  const px = +engine.prices?.[p.market] || +p.entry || 0, q = (+p.qty || 0) + sib.reduce((a, x) => a + (+x.qty || 0), 0), coin = p.market.slice(4), name = p.name || coin;
  let have = q;
  const live = isLive(engine) && typeof engine.api?.accounts === 'function';
  if (live) {
    // 묶인 양 때문에 쓸 수 있는 양이 모자라면 조금 기다려 다시 읽음 · 그래도 묶여 있으면 팔지 않고 멈춤 (장부·손절 감시는 그대로)
    for (let i = 0; ; i++) {
      let b; try { b = coinBal2(await engine.api.accounts(), coin); } catch (e) { return { ok: false, msg: '빗썸 잔고를 못 읽었어요' }; }
      have = Math.min(q, b.free + b.lock);
      if (!(b.lock > 0) || b.free >= have * 0.999) break;
      if (i >= tries) return { ok: false, locked: true, msg: `${name} 이(가) 빗썸 주문에 묶여 있어요 · 잠시 뒤 다시`, left: q };
      await sleep(ms);
    }
  }
  const krw = have * px, dust = px > 0 && krw < dustKrw;
  const b = engine.broker, own = b && Object.prototype.hasOwnProperty.call(b, 'sell'), s0 = b?.sell;
  let done;
  if (dust && b) b.sell = async () => ({ proceeds: 0, avg: px, fee: 0, qty: 0, gone: true, dust: true }); // 빗썸 최소 주문 아래: 주문 없이 장부만 (빗썸에 남음 · 알림)
  else if (live && b && typeof s0 === 'function') {
    // 🔧 z4회차: '이미 계좌에 없음(gone)' 인데 빗썸 잔고+묶인 양이 아직 장부 양을 덮으면 믿지 않음 (장부에서 안 지움 · 다음에 다시)
    b.sell = async function (...a) {
      const r = await s0.apply(this, a);
      if (r?.gone && !r.dust) {
        let c = null; try { c = coinBal2(await engine.api.accounts(), coin); } catch { c = null; }
        if (!c || (c.free + c.lock) * px >= dustKrw) throw new Error(`${name} 이(가) 빗썸에 아직 있어요 (주문에 묶임?) · 팔았다고 보지 않음`);
      }
      return r;
    };
  }
  try { done = engine.close(p, 'srvoff', px); } finally { if (b && b.sell !== s0) { if (own) b.sell = s0; else delete b.sell; } }
  try { await done; } catch (e) { log(`☁️ ${p.name || p.market} 끄기 매도 오류: ${redact(String(e?.message || e)).slice(0, 80)}`); }
  const still = find();
  if (still) { try { delete still.sellAgain; engine.save?.(); } catch { /* 다음 저장에 */ } return { ok: false, msg: `${p.name || p.market} 매도를 확인 못 했어요`, left: +still.qty || 0 }; }
  return { ok: true, ...(dust ? { dust: true } : { sold: true }), krw: Math.round(krw) };
}
// 아무것도 없나: 장부 보유·주문 기록 0 · (실전) 맡은 코인 잔고(가진 양 - 원래 가진 양) 가 먼지 아래 → {ok, held:[m], intents}
//  🔧 v228 z1회차: bithumb = 장부는 안 보고 빗썸만 (켜기 전 확인: 꺼진 서버 장부에 남은 보유가 빗썸에 정말 있나 · 🆘·빗썸 앱으로 이미 정리됐을 수 있음)
//   장부 보유·주문 기록의 코인도 빗썸 잔고·미체결로 봄 · 실전이 아니면 (가상) 빗썸에 없음
// 장부 보유(그 코인)를 산 뒤 빗썸에서 체결된 매도 양 (완료 + 일부 체결 뒤 취소) · 못 읽으면 0 (안전 = 안 팔린 것으로)
async function soldSince(engine, m) {
  const ps = (engine.st?.positions || []).filter(p => p?.market === m);
  const t0 = Math.min(...ps.map(p => +p.openedAt || 0));
  if (!(t0 > 0) || typeof engine.api?.orders !== 'function') return 0;
  let q = 0;
  for (const state of ['done', 'cancel']) {
    let list; try { list = await engine.api.orders({ market: m, state, limit: 100 }); } catch { return 0; }
    for (const o of Array.isArray(list) ? list : []) {
      if (o?.side !== 'ask' || (o.market && o.market !== m)) continue;
      const at = Date.parse(o.created_at) || 0;
      if (at >= t0) q += Math.max(0, +o.executed_volume || 0);
    }
  }
  return q;
}
export async function offVerify(engine, { markets = [], dustKrw = 5000, bithumb = false } = {}) {
  const st = engine.st || {}, held = new Set();
  const ledger = [...(st.positions || []).map(p => p?.market), ...(st.orderIntents || []).map(x => x?.market)].filter(m => typeof m === 'string');
  if (bithumb) markets = [...ledger, ...(Array.isArray(markets) ? markets : [])];
  else for (const m of ledger) held.add(m);
  const intents = bithumb ? 0 : (st.orderIntents || []).length;
  const lqOf = m => (bithumb ? (st.positions || []).filter(p => p?.market === m).reduce((a, p) => a + Math.max(0, +p.qty || 0), 0) : 0);
  if (isLive(engine) && !held.size) {
    const ms = [...new Set((Array.isArray(markets) ? markets : []).filter(m => typeof m === 'string'))].slice(0, 200);
    // 🔧 v228 3회차: 기록 없이 남은 서버 주문(취소 확인 못 한 지정가 등)도 남은 것으로
    // 🔧 4회차: 누구 것인지 모르는 주문도 남은 것으로 (안전)
    try { for (const x of await kindWaits(engine, offMarkets(engine, ms))) held.add(x.o.market); } catch (e) { return { ok: false, held: ms, intents, msg: '빗썸 미체결 주문을 못 읽었어요' }; }
    if (held.size) return { ok: false, held: [...held], intents, msg: '서버 미체결 주문이 남았어요' };
    let acc;
    try { acc = await engine.api.accounts(); } catch (e) { return { ok: false, held: ms, intents, msg: '빗썸을 못 읽었어요' }; }
    for (const m of ms) {
      // 🔧 v228 z2회차: 장부에 보유가 남은 코인은 '원래 가진 양'(coinBase.base · 대표님이 빗썸 앱에서 판 뒤엔 낡음)으로 덮지 않음
      //  잔고가 장부 양을 아직 덮을 수 있으면 남은 것으로 (안전 · 대표님 것이 같은 코인이면 🆘 로 서버 몫을 팔라고 함)
      //  🔧 v228 z3회차: 장부 보유를 산 뒤 빗썸에 체결된 매도(🆘·빗썸 앱 · 완료·취소 주문의 체결량)가 장부 양을 덮으면 서버 몫은 팔린 것
      //   → 원래 가진 양(coinBase.base)과만 비교 (전엔 늘 min(잔고, 장부 양)이 남아 대표님 코인을 다 팔기 전엔 '남음')
      //   매도 기록을 못 읽거나 모자라면 예전처럼 (안전)
      const bal = coinBal(acc, m.slice(4)), base0 = Math.max(0, +st.coinBase?.[m]?.base || 0);
      let lq = lqOf(m);
      if (lq > 0) lq = Math.max(0, lq - await soldSince(engine, m));
      const base = lq > 0 ? Math.min(base0, Math.max(0, bal - lq)) : base0, extra = Math.max(0, bal - base);
      if (!(extra > 0)) continue;
      let px = +engine.prices?.[m] || 0;
      if (!(px > 0)) { try { px = +row0(await engine.api.ticker(m))?.trade_price || 0; } catch { px = 0; } }
      if (!(px > 0) || extra * px >= dustKrw) held.add(m); // 값을 모르면 남은 것으로 (안전)
    }
  }
  return { ok: !held.size && !intents, held: [...held], intents };
}

// 🔧 v228 3회차: 서버 페이지에서만 주문 길을 더 조심스럽게 (broker.js 는 v226.8 그대로 · 폰은 안 바뀜)
//  ① 매수 주문(_waitFill)의 취소가 확인 안 됨(아직 'wait' · 429·네트워크) → 취소·조회를 몇 번 더 · 그래도 모르면 결과 모름(unknown)
//     → _limitFirst 가 남은 돈을 시장가로 또 사지 않고 주문 기록을 남김 (잔고·주문 목록으로 맞춤)
//  ② reconcileBuy: 걸린 앱 매수 주문 취소가 확인될 때만 결과를 정함 (아니면 기록을 남겨 나중에 다시 · 그사이 같은 코인 안 삼)
export const GUARD = Object.freeze({ tries: 3, ms: 1000 });
const GUARDED = Symbol.for('pt.srvGuard');
const limHit2 = (o, l) => Math.abs(+o.price - +l.price) < 1e-9 && Math.abs(+o.volume - +l.vol) < 1e-8;
const lims2 = it => (Array.isArray(it?.lims) && it.lims.length ? it.lims : it?.limit ? [it.limit] : []);
export function guardBroker(broker, { sleep = ms => new Promise(r => setTimeout(r, ms)), tries = GUARD.tries, ms = GUARD.ms } = {}) {
  const P = broker && Object.getPrototypeOf(broker);
  if (!P || P[GUARDED] || typeof P._waitFill !== 'function' || typeof P.reconcileBuy !== 'function') return false;
  const wf0 = P._waitFill, rb0 = P.reconcileBuy;
  const fin = o => o?.state === 'done' || o?.state === 'cancel';
  P._waitFill = async function (uuid, n, ref) {
    const r = await wf0.call(this, uuid, n, ref);
    if (fin(r)) return r;
    let o = null; try { o = await this.api.order(uuid); } catch { o = null; }
    if (o && o.side === 'ask') return r; // 매도는 v226.8 그대로
    for (let i = 0; i < tries && !fin(o); i++) {
      try { await this.api.cancel(uuid); } catch { /* 이미 끝났을 수 있음 */ }
      await sleep(ms);
      try { o = await this.api.order(uuid); } catch { /* 다시 */ }
    }
    if (!fin(o)) throw Object.assign(new Error(`매수 주문 취소를 확인 못 했어요 (상태 ${o?.state || '?'})`), { unknown: true });
    return wf0.call(this, uuid, 1, ref); // 끝난 주문: 체결량·금액은 원래 길로 셈
  };
  P.reconcileBuy = async function (it, price) {
    if (this.api?.orders && it?.market) {
      const mine = o => o?.side === 'bid' && Date.parse(o.created_at) >= it.at - 60e3 && (lims2(it).length ? lims2(it).some(l => limHit2(o, l)) : o.ord_type === 'price');
      const list = async () => ((await this.api.orders({ market: it.market, state: 'wait', limit: 20 })) || []).filter(mine);
      let w = null; try { w = await list(); } catch { w = null; } // 목록을 못 읽으면 원래 길 (잔고만으로)
      if (w?.length) {
        for (const o of w) { try { await this.api.cancel(o.uuid); } catch { /* 다시 읽어 봄 */ } }
        await sleep(ms);
        let left; try { left = (await list()).length; } catch { left = w.length; }
        if (left) throw new Error(`걸린 매수 주문 ${left}건 취소를 아직 확인 못 했어요`);
      }
    }
    return rb0.call(this, it, price);
  };
  P[GUARDED] = true;
  return true;
}

export const DUR = Object.freeze({ waitMs: 3000 });
// 🔄 v228.35 예전 서버의 'reload'·'update' (1초마다 n) → 'go' · 'wait' · 'give'
//  한가하면 바로 · 2분 넘으면 회의·결재는 기다리지 않음 · 주문·대기 처리 중엔 절대 안 함 (예전엔 2분 넘으면 주문 도중에도 새로고침) · 30분 넘게 주문이면 그만둠
export function legacyReloadGo(idle, bz, n) {
  if (idle && !bz) return 'go';
  const order = !bz ? true : bz === '주문' || bz === '대기'; // idle 이 아닌데 이유가 없으면 결과 모르는 주문 (orderIntents)
  if (!order && n > 120) return 'go';
  if (n > 1800) return 'give';
  return 'wait';
}
// ── 서버 페이지 안 고리 (main.js 가 엔진과 함께 만듦)
//  emit: 사건 보내기 (없으면 v226 처럼) · legacy: 예전 서버 프로그램(__ptEmit 없음) → 켤 때 근무 되살림 · 모드 검사 없음
export function makeSrvHost({ engine, S, ls, ver = () => '', logs = () => [], trades = () => [], desk = () => null, start = () => engine.start(), stop = () => engine.stop(), render = () => {}, reload = () => globalThis.location?.reload?.(), log = () => {},
  emit = null, ui = null, now = () => Date.now(), setI = setInterval, onMode = () => {}, durableFn = null, bak = () => null, acSum = null, awSum = null } = {}) {
  const host = isSrvHost(ls);
  const legacy = !emit;
  let modeOn = legacy; // proto 2: runner 가 mode(true) 를 부를 때까지 매매 안 함
  let drained = null; // 다시 열기 전 · 서버 모드 끄기 전 잠깐 새 매수 멈춤 (그 상태는 저장하지 않음)
  let frozen = false, pendRun = null; // frozen: 쉼(park) · 서버 모드 꺼짐 (주문 문지기가 모든 주문을 막음 · 근무 상태 저장 안 함)
  const mism = {}; // 감사: 서버 보유와 빗썸 잔고가 다른 코인 (확인 전엔 새로 안 삼)
  const sosHold = new Set(), sosHoldSaid = {}; // 🔧 v228 z5회차: 장부에 못 맞춘 🆘 코인 (팔지도 새로 사지도 않음)
  // ⏸ v228.34 started: runner 가 start 를 부르기 전 (페이지를 막 다시 엶) 의 엔진 값은 잠깐 멈춤(drain)이 저장한 값 (새 매수 멈춤 · 오토 끔)
  //  → 그때는 근무 상태를 내보내지도(read 'run' · st) 저장하지도 않음 (예전엔 새 페이지가 서버 사본 'run' 을 kill:true 로 덮어 새 매수가 저절로 멈춤)
  let started = legacy;
  const openAt = now();
  let kwSaid = engine?.st?.killWhy?.at ?? null; // 이미 알린 자동 멈춤 (다시 열어도 또 안 보냄)
  const save = () => { if (host && started && !drained && !frozen) saveRun(engine, ls); };
  // 💾 v228.20 직원별 캐시 통계 요약 (acsum.js · ≤3KB) → 폰 🧠 AI 비용 카드 (폰 aicache 는 동기화 안 됨) · 5초마다만 계산 · 바뀔 때만 st 로
  let acVal = null, acAt = -Infinity;
  const acNow = () => { const t = now(); if (typeof acSum === 'function' && t - acAt >= EMIT.acMs) { acAt = t; try { const v = acSum(); if (v && typeof v === 'object' && JSON.stringify(v).length <= EMIT.acMax) acVal = v; } catch { /* 지난 것 그대로 */ } } return acVal; };
  // 🧾 v228.26 직원별 AI 비용(원) 요약 (acsum.js awPack · ≤2KB) → 폰 🧠 AI 비용 카드 오늘·7일·줄 목록 (폰 aicost 는 늦을 수 있음)
  //  5초마다 · 또는 서버 오늘 AI 비용(st.day.aiKRW)이 바뀌면 바로 다시 셈 (메뉴 'AI 오늘' 칩과 카드 줄이 같이 움직이게) · 바뀔 때만 st 로
  let awVal = null, awAt = -Infinity, awAi = null;
  const awNow = () => {
    if (typeof awSum !== 'function') return null;
    const t = now(), ai = Math.round(+engine?.st?.day?.aiKRW || 0);
    if (t - awAt >= EMIT.acMs || ai !== awAi) { awAt = t; awAi = ai; try { const v = awSum(); if (v && typeof v === 'object' && Array.isArray(v.k) && JSON.stringify(v).length <= EMIT.awMax) awVal = v; } catch { /* 지난 것 그대로 */ } }
    return awVal;
  };
  // 끊긴 동안 요약용 셈 (회의·매수·매도·알림) · 크롬을 다시 열어도 남게 이 페이지 저장소에 (24시간)
  const cnt0 = (() => { try { const a = JSON.parse(lsOf(ls)?.getItem(SRV_CNT_KEY) || '[]'); const cut = now() - EMIT.cntMs; return Array.isArray(a) ? a.filter(x => Array.isArray(x) && +x[0] > cut && typeof x[1] === 'string').slice(-EMIT.cntMax) : []; } catch { return []; } })();
  const tap = emit ? wrapUi(ui || engine?.ui || {}, emit, { now, cnt: cnt0 }) : { office: { meet: null, stage: { n: '', s: -1 }, busy: new Set(), sell: false }, cnt: [] };
  // 📈 v228.9 서버 페이지를 다시 열어도 마지막 회의 후보(res)를 폰에 (예전엔 다음 회의 전까지 폰 차트 탭에 '후보' 칩이 없었음)
  if (emit && host && !tap.office.res) { try { const lr = S?.load?.('lastResult', null); if (lr && Array.isArray(lr.board) && lr.board.length) tap.office.res = resultLite(lr, +lr.sat || +lr.at || now()); } catch { /* 다음 회의 */ } }
  let cntSaved = JSON.stringify(cnt0), cntAt = 0;
  const saveCnt = () => { const t = now(); if (!host || t - cntAt < 5e3) return; const j = JSON.stringify(tap.cnt.slice(-EMIT.cntMax)); if (j === cntSaved) return; cntAt = t; cntSaved = j; try { lsOf(ls)?.setItem(SRV_CNT_KEY, j); } catch { /* 그대로 */ } };
  if (host && engine?.broker) guardBroker(engine.broker); // 🔧 v228 3회차 (서버 페이지만)
  if (host && engine) tapOrders(() => engine.st); // 🔧 v228 4회차: 서버 페이지가 낸 주문을 적음 (끄기 때 대표님 주문과 가림)
  // 🔧 v228 z5회차: 보유·주문 기록이 바뀐 저장은 바로 서버 디스크 사본에 (runner __ptDurable · fsync) · 주문은 그 기록이 쓰인 뒤에 보냄
  //  크롬은 localStorage 를 늦게(수십 초) 씀 → 체결 직후 크롬이 죽으면 산 코인이 장부에서 빠지거나(손절 없음) 판 코인이 되살아남(대표님 코인을 다시 팖)
  const durFn = host && emit ? (durableFn || (typeof globalThis.__ptDurable === 'function' ? globalThis.__ptDurable : null)) : null;
  let durSig = '', durP = Promise.resolve(true);
  const durNow = st => {
    if (!durFn || !modeOn || frozen) return durP;
    let sig; try { sig = JSON.stringify([(st?.positions || []).map(p => [p.id, +p.qty || 0]), (st?.orderIntents || []).map(i => [i.id, i.ls ? 1 : 0, (i.lims || []).length])]); } catch { sig = String(Math.random()); }
    if (sig === durSig) return durP;
    durSig = sig;
    let raw = null; try { raw = S.rawOf?.('state') ?? null; } catch { raw = null; }
    if (typeof raw !== 'string') return durP;
    durP = durP.then(() => durFn(raw)).then(r => r === true, () => false);
    return durP;
  };
  if (durFn) {
    try { S.setStateHook?.(st => { durNow(st); }); } catch { /* 사본은 1초 뒤에도 */ }
    setPreSend(async body => {
      const ok = await Promise.race([durP, new Promise(r => setTimeout(() => r(null), DUR.waitMs))]);
      if (ok === true) return;
      if (body?.side === 'ask') { log('⚠ 주문 기록을 서버 디스크에 못 썼지만 매도는 보냄 (손절을 막지 않음)'); return; }
      throw Object.assign(new Error('서버 디스크에 주문 기록을 못 써서 매수를 안 보냈어요 · sudo pt-srv-status'), { disk: true });
    });
  }
  // 엔진이 한 번 돌 때마다 ptBeat
  if (engine && !engine.__beat) {
    const t0 = engine.tick.bind(engine);
    engine.tick = async (...a) => { try { return await t0(...a); } finally { globalThis.ptBeat = Date.now(); } };
    engine.__beat = true;
  }
  // 감사로 막힌 코인은 새로 안 삼 (엔진은 그대로 · 이 페이지에서만 감쌈)
  if (engine && typeof engine.block === 'function' && !engine.__mism) {
    const b0 = engine.block.bind(engine);
    engine.block = (ph, market, ...a) => (market && sosHold.has(market) ? '🆘 폰이 판 기록을 장부에 맞출 때까지 새 매수 쉼' : market && mism[market] ? '☁️ 서버 보유와 빗썸 잔고가 달라 새 매수 쉼 (폰에서 확인)' : b0(ph, market, ...a));
    engine.__mism = true;
  }
  // 🔧 v228 z5회차: 서버 장부에 아직 못 맞춘 폰 🆘 매도가 있는 코인 → 매도 안 냄 (장부가 틀렸을 수 있음 · 그 보유는 폰이 이미 팔았을 수 있어 대표님 코인을 팖)
  //  runner 가 근무 켜기 전과 맞출 일이 바뀔 때마다 'sosHold' 로 목록 전체를 보냄 · 맞추면 빠짐 · 장부 맞추기('sos')만 통과
  if (engine && typeof engine.close === 'function' && !engine.__sosHold) {
    const c0 = engine.close.bind(engine);
    engine.close = (pos, why, ...a) => {
      const m = pos?.market;
      if (m && why !== 'sos' && sosHold.has(m)) {
        const t = now();
        if (!(t - (sosHoldSaid[m] || 0) < 60e3)) { sosHoldSaid[m] = t; log(`🆘 ${pos.name || m} 는 폰이 판 기록을 아직 서버 장부에 못 맞춰 매도 안 냄 (맞추면 다시)`); try { engine.ui?.say?.('WATCH', `${pos.name || m}: 폰 🆘 매도를 장부에 맞출 때까지 팔지 않아요`); engine.ui?.alert?.(); } catch { /* 알림만 */ } }
        return Promise.resolve();
      }
      return c0(pos, why, ...a);
    };
    engine.__sosHold = true;
  }
  const restart = () => { const on = !!engine.timer; stop(); engine.reload(); if (on) start(); };
  const secretVals = () => SECRET_KEYS.map(k => engine?.cfg?.[k]).filter(Boolean);
  // 지금 근무 뜻 (잠깐 멈춤·얼림 동안엔 그 전 값 · 사본에 저장돼 다시 열 때 씀)
  const runNow = () => { const on = !!engine.timer; return drained ? { run: on, auto: drained.auto, kill: drained.kill } : { run: on, auto: !!engine.st?.auto?.on, kill: !!engine.st?.kill }; };
  const undrain = () => {
    if (!drained) return false;
    const d = drained; drained = null;
    try { S.storeIssue && (S.storeIssue.switchHold = 0); } catch { /* 그대로 */ }
    if (!d.kill && engine.st.kill && (!engine.st.killWhy || engine.st.killWhy.by === 'drain')) engine.toggleKill(); // 서킷 브레이커 등 안전 멈춤은 그대로
    if (d.auto && !d.kill && !engine.st.kill && !engine.st.auto?.on) { try { autoResume(engine, d.autoCfg); } catch (e) { log(`☁️ 오토를 못 되살림: ${e.message}`); } }
    return true;
  };
  const drain = (why = '서버 업데이트·다시 열기 (끝나면 원래대로)') => {
    if (drained) return;
    drained = { kill: !!engine.st.kill, auto: !!engine.st.auto?.on, autoCfg: autoCopy(engine.st.auto) };
    try { if (S.storeIssue) S.storeIssue.switchHold = 1; } catch { /* 그대로 */ } // 새 회의 안 엶 (AI 안 부름)
    if (engine.st.auto?.on) { try { engine.stopAuto('☁️ 잠깐 새 매수 멈춤'); } catch { /* 그대로 */ } }
    if (!engine.st.kill) engine.toggleKill({ by: 'drain', why, ...(drained.auto ? { auto: true, ac: drained.autoCfg } : {}) });
  };
  const needMode = name => (!modeOn && ['start', 'auto', 'resume', 'analyze'].includes(name));
  const posBy = m => (engine.st?.positions || []).find(p => p.market === m);
  // ☁️ v228.6 폰 화면용 서버 기록 (읽기만 · 저장·주문·그림 없음) · ackAudit 'KRW-ZZVD…' 터널 · runner GET /srv/data (vdMan · vdRaw)
  let vdh = null;
  const vd = () => (vdh ||= makeVdHost({ S, ls: lsOf(ls), engine, now, log }));
  // 🧾 v228.x 잃은 기록 찾기·합치기 (서버 자동 백업 · 켜기 전 사본 · 서버 디스크 보관본) · 보유·주문·설정·키는 안 건드림
  let rch = null, rcSig = '';
  const rc = () => (rch ||= makeRecHost({ S, bak, idle: () => srvIdle(engine) && !(engine.st?.orderIntents?.length), vals: secretVals, now, log }));
  const api = {
    proto: PROTO,
    status: () => ({ ...srvStatus(engine, { ver: ver(), logs: logs(), trades: trades(), desk: (() => { try { return desk(); } catch { return null; } })() }), proto: PROTO, modeOn, exitOnly: !!drained, frozen, mism: Object.keys(mism) }),
    idle: () => srvIdle(engine) && !(engine.st?.orderIntents?.length),
    // ── 펜스 파일이 있는가 (runner 가 바뀔 때마다 · 페이지를 열 때마다 알려 줌)
    mode(on) {
      modeOn = !!on;
      try { onMode(modeOn); } catch { /* 알림만 */ }
      if (!modeOn) api.park();
      return { ok: true, on: modeOn };
    },
    // ── 기록 (서버 모드 켜기·끄기)
    stateH: () => fnv2(S.rawOf?.('state') ?? ''),
    bootAt: () => +S.bootSavedAt || 0, // 🔧 v228 z4회차: 열릴 때 크롬 디스크의 savedAt (runner restoreIfOlder)
    dump() {
      const out = {};
      for (const k of migKeys({ ls: lsOf(ls), S })) {
        const raw = k === 'run' ? JSON.stringify(runNow()) : rawOfKey(k, { S, run: runNow() });
        if (raw == null) continue;
        out[k] = { h: fnv2(raw), size: raw.length };
      }
      return out;
    },
    read(k) { if (k === 'run' && !started) return null; return k === 'run' ? JSON.stringify(runNow()) : rawOfKey(String(k), { S, run: runNow() }); }, // ⏸ v228.34 null → runner 가 사본 'run' 을 안 덮음
    // 폰에서 온 기록을 넣음 (엔진은 켜지 않음) · 서버 키·주소·fenceTok 는 그대로 · 돌려줌 {ok, h:{k:h}} (다시 읽은 지문)
    // 🧾 v228.x 켜기: 서버가 가진 거래 일지·교훈·결과·AI 비용은 지우지 않고 받은 것과 합침 (끄기 때 못 받은 서버 거래가 사라지던 사고) · 먼저 '켜기 전' 사본
    async adopt({ items } = {}) {
      if (!Array.isArray(items)) return { ok: false, why: 'badsid', msg: '받은 기록이 없어요' };
      try { const b = bak(); if (b?.take) await Promise.race([b.take('imp', { force: true }), new Promise(r => setTimeout(r, 30e3))]); } catch { /* 사본 없이도 합치기는 함 */ }
      try { stop(); } catch { /* 그대로 */ }
      drained = null; frozen = false; started = false; try { if (S.storeIssue) S.storeIssue.switchHold = 0; } catch { /* 그대로 */ } // ⏸ v228.34 start 전까지 받은 run 을 안 덮음
      const h = {};
      for (const it of items) {
        const k = String(it?.k || ''); let raw = it?.raw;
        if (!k || typeof raw !== 'string') continue;
        if (k === 'run') { try { pendRun = JSON.parse(raw); } catch { pendRun = null; } h.run = fnv2(raw); continue; }
        if (k === 'settings') {
          let inc; try { inc = stripSettings(JSON.parse(raw)); } catch { continue; }
          const mine = S.settings(), keep = Object.fromEntries([...SECRET_KEYS, 'relayIP'].filter(x => mine[x] != null && mine[x] !== '').map(x => [x, mine[x]]));
          const want = ctlKeep(inc, S.rawOf('settings')), kept = LIVE_SRV_KEYS.some(x => JSON.stringify(want[x]) !== JSON.stringify(inc[x])); // 🔴 v228.176 주식 실전 칸은 서버 값 그대로 (폰 설정이 실전을 끄지 않게)
          S.importRaw('settings', JSON.stringify({ ...want, ...keep }));
          try { const back = JSON.stringify(stripSettings(JSON.parse(S.rawOf('settings')))); h.settings = kept && back === JSON.stringify(stripSettings({ ...want, ...keep })) ? fnv2(raw) : fnv2(back); } catch { h.settings = ''; } // 실전 칸만 서버 값으로 남긴 글이 그대로 써졌으면 받은 글 지문 (runner 확인 그대로)
          if (kept) log('🔴 켜기: 주식 실전 칸은 서버 값 그대로 (폰 설정으로 안 바꿈)');
          continue;
        }
        if (REC_KEYS.includes(k) || k === 'aicost') {
          let mg = { raw, keep: 0 }; try { mg = adoptMerge(k, S.rawOf(k), raw, { vals: secretVals() }); } catch { mg = { raw, keep: 0 }; }
          S.importRaw(k, mg.raw);
          if (mg.keep) log(`🧾 켜기: 서버에만 있던 ${k === 'journal' ? '거래' : k} ${mg.keep}${k === 'aicost' ? '일' : '건'}은 지우지 않고 합쳤어요`);
          { const back = S.rawOf(k) ?? ''; h[k] = mg.raw !== raw && back === mg.raw ? fnv2(raw) : fnv2(back); } // 합친 글이 그대로 써졌을 때만 받은 글 지문 (받은 줄은 다 들어감 · runner 확인 그대로) · 못 썼으면 다시 읽은 지문 → runner 가 멈춤
          continue;
        }
        if (k === 'stockLive') { let cur = null; try { cur = JSON.parse(S.rawOf(k) || 'null'); } catch { cur = null; } if (cur && cur.v === 2 && cur.live) { h[k] = fnv2(raw); log('🔴 켜기: 주식 실전 장부는 서버 것 그대로'); continue; } } // 🔴 v228.176 실전 장부는 서버 것 (폰의 옛 사본으로 안 덮음)
        if (k === 'stockKr' && krLiveBook(S.rawOf(k)) && !krLiveBook(raw)) { h[k] = fnv2(raw); log('🔴 켜기: 국내 3칸 실전 장부는 서버 것 그대로'); continue; } // 📒 v228.191 실전 장부가 없는 폰 사본으로 안 덮음
        S.importRaw(k, raw);
        h[k] = fnv2(S.rawOf(k) ?? '');
      }
      try { engine.reload(); } catch (e) { return { ok: false, why: 'mismatch', msg: String(e?.message || e).slice(0, 120), h }; }
      return { ok: true, h };
    },
    // 근무 켜기 (펜스가 켜진 뒤 runner 가 부름) · run 이 없으면 받은 run(adopt) 또는 지난 근무
    start(r = null) {
      if (!modeOn) return { ok: false, why: 'mode', msg: OFF_MSG };
      setOrderGate(null); frozen = false; undrain();
      try { if (S.storeIssue) S.storeIssue.switchHold = 0; } catch { /* 그대로 */ }
      let x = r && typeof r === 'object' && 'run' in r ? r : r?.run && typeof r.run === 'object' ? r.run : pendRun || loadRun(ls) || { run: false, auto: false, kill: false };
      pendRun = null; started = true;
      // ⏸ v228.34 받은 run(사본 = 잠깐 멈춤 전 값 · 끄기 이어서 = 새 매수 멈춤)이 그대로 근무 · drain 이 남긴 멈춤은 run 이 kill:false 면 풀림
      //  run 이 kill:true 면 멈춤 그대로 (끄기 이어서 · 폰에서 멈춤 · 사본의 대표님 멈춤) → 이유는 '잠깐 멈춤' 이 아님 (undrain 이 풀지 않게)
      const kw = engine.st?.killWhy;
      if (x.kill && engine.st.kill && kw?.by === 'drain') { engine.st.killWhy = { by: 'owner', why: '', at: now() }; try { engine.save?.(); } catch { /* 다음 저장에 */ } }
      if (!x.kill && engine.st.kill && kw?.by === 'owner' && +kw.at >= openAt) x = { ...x, kill: true, auto: false }; // 페이지를 연 뒤 대표님이 누른 멈춤은 그대로
      if (!x.kill && engine.st.kill && (kw?.by === 'breaker' || kw?.by === 'keychk' || kw?.by === 'labmj')) { const storm = mxStorm(kw); x = storm ? { ...x, kill: true } : { ...x, kill: true, auto: false }; log(`☁️ ${kw.by === 'keychk' ? '🔐 키 점검' : kw.by === 'labmj' ? '🩻 무진 자가 진단' : '서킷 브레이커'} 멈춤은 그대로 (${kw.why || ''}) · ${storm ? '오류가 20분 멎으면 저절로 풀려요 (오토도 대표님 설정대로)' : '▶ 새 매수 다시로 풀어요'}`); } // 안전 멈춤 (사본이 브레이크 전 값이어도) · 🚑 v228.147 오류 폭풍 정지는 오토를 끄지 않음 (memfix 가 풀 때 되살림)
      try { if (!!engine.st.kill !== !!x.kill) engine.toggleKill(); } catch { /* 그대로 */ }
      if (x.auto && !x.kill && !engine.st.auto?.on) { try { autoResume(engine, kw?.by === 'drain' && kw.ac ? kw.ac : engine.st.auto); } catch (e) { log(`☁️ 오토를 못 켬: ${e.message}`); } }
      if ((x.run || engine.st.positions?.length || engine.st.orderIntents?.length) && !engine.timer) start(); // 보유가 있으면 감시는 늘
      save(); render();
      return { ok: true, run: runNow() };
    },
    // 쉬기 (서버 모드 꺼짐): 엔진·실시간 감시 멈춤 · 새 회의·AI 안 엶 · 주문 문지기가 모든 주문을 막음 (Caddy 도 pt_srvoff 로 막음) · 근무 상태 저장 안 함 (critic #35)
    park() {
      try { stop(); } catch { /* 그대로 */ }
      try { engine.stopRt?.(); } catch { /* 그대로 */ }
      drained = null; frozen = true;
      try { if (S.storeIssue) S.storeIssue.switchHold = 1; } catch { /* 그대로 */ }
      setOrderGate({ headers() { throw fenced(OFF_MSG); } });
      render(); return { ok: true };
    },
    // ── ☁️ v228 끄기 = 전부 팔기 (runner ModeCtl 이 차례로 부름 · 폰 명령 아님)
    offPos() { return offPos(engine); },
    offCancel(a) { return offCancel(engine, a || {}); },
    offSell(a) { return offSell(engine, a || {}, { log }); },
    // 🔧 v228 z4회차: 끝 확인과 함께 서버의 오늘 장부 (끄기 전부 팔기 손익 포함) → mode.json · /srv/mode 로 폰이 이어받음 (폰이 닫혀 있었어도)
    async offVerify(a) { const r = await offVerify(engine, a || {}); let day = null; try { day = stSlice(engine, { trades: [] }).day; } catch { day = null; } return { ...r, ...(day ? { day } : {}) }; },
    // 감사 (서명 GET /v1/accounts 만 · 절대 주문 안 함)
    async audit() {
      if (engine.cfg?.mode !== 'live') return { ok: true, diffs: [], skip: 'paper' };
      try { const acc = await engine.api.accounts(); return auditCompare(engine.st.positions, acc, { prices: engine.prices || {}, intents: engine.st.orderIntents || [] }); }
      catch (e) { return { ok: false, err: String(e?.message || e).slice(0, 120), diffs: [] }; }
    },
    recOld(a) { try { if (Array.isArray(a)) return rc().setOld(a); if (a && Array.isArray(a.list)) { rc().setOld(a.list); rcSig = String(a.sig || ''); } return { ok: true, have: !!a?.sig && a.sig === rcSig && rc().oldFresh() }; } catch (e) { return { ok: false, msg: String(e?.message || e).slice(0, 60) }; } }, // 🧾 v228.x runner 가 서버 디스크 보관본(설치 전 · 켜기 전)을 넣음
    vdMan(a) { try { return vd().man(a || {}); } catch (e) { return { vd: 1, err: 'fail', m: String(e?.message || e).slice(0, 60) }; } },
    vdRaw(a) { try { return vd().raw(a || {}); } catch (e) { return { err: 'fail' }; } },
    async cmd(name, arg) {
      if (name === 'ackAudit' && arg?.m === SR_M) { try { const J = await import('./journal.js'); J.resetCostLog(); try { if (engine.st?.day) { engine.st.day.aiTrue = aiTrueOf(engine.st.day); engine.st.day.aiKRW = 0; engine.save?.(); } } catch { /* 기록만 */ } /* 💸 v228.41 지우기 전에 진짜 사용액 박아 둠 */ log('🧹 폰에서 직원 AI 비용 기록 · 오늘 AI 비용 0원으로 초기화'); return { ok: true, msg: '초기화', run: { sr: 1, ai0: Math.round(+engine.st?.day?.aiKRW || 0) } }; /* 🧹 v228.38 ai0 = 오늘 AI 비용도 지운 새 서버 (옛 서버는 없음) */ } catch (e) { return { ok: true, msg: '', run: { sr: 1, err: String(e?.message || e).slice(0, 60) } }; } } // 🧹 v228.33 폰의 '비용·적중률 기록 초기화'를 서버에도 (빗썸에 없는 코인 이름 터널 · 서버 프로그램 안 바꿈)
      if (name === 'ackAudit' && isEbM(arg?.m)) return ebTunnel(arg.m); // 🧯 v228.19 오류함 한 쪽 (잔고 대조 상태는 안 건드림 · 빗썸에 없는 코인 이름)
      if (name === 'ackAudit' && isBkM(arg?.m)) { try { const b = bak(); return b ? await b.tunnel(arg.m) : { ok: true, msg: '', run: { bk: 1, err: 'off' } }; } catch { return { ok: true, msg: '', run: { bk: 1, err: 'fail' } }; } } // 💾 v228.17 폰이 서버 자동 백업을 조각으로 받음 (읽기만 · 잔고 대조 상태는 안 건드림)
      if (name === 'ackAudit' && isRcM(arg?.m)) return rc().tunnel(arg.m); // 🧾 v228.x 잃은 기록 찾기·합치기 (잔고 대조 상태는 안 건드림)
      if (name === 'ackAudit' && isSpM(arg?.m)) return spTunnel(engine, arg.m); // 🧹 v228.69 폰의 유지·되돌리기 (빗썸에 없는 코인 이름 · 잔고 대조 상태는 안 건드림)
      if (name === 'ackAudit' && isVdM(arg?.m)) return vd().tunnel(arg.m); // ☁️ v228.6 빗썸에 없는 코인 이름 = 화면용 기록 요청 (잔고 대조 상태는 안 건드림)
      try {
        const st = engine.st;
        if (needMode(name)) return { ok: false, msg: OFF_MSG };
        switch (name) {
          case 'start': if (engine.timer) return { ok: true, msg: '이미 근무 중', run: runNow() }; start(); log('☁️ 서버 근무 시작'); break;
          case 'stop': if (!engine.timer) return { ok: true, msg: '이미 근무 꺼짐', run: runNow() }; stop(); log('☁️ 서버 근무 멈춤 (보유 감시도 멈춤)'); break;
          case 'auto': {
            const want = arg && typeof arg === 'object' && 'on' in arg ? !!arg.on : typeof arg === 'boolean' ? arg : !st.auto?.on;
            if (want && !st.auto?.on) {
              const o = arg && typeof arg === 'object' ? arg : {};
              if (Array.isArray(o.coins) && (o.coins.length || 'maxBuys' in o)) engine.startAuto({ coins: o.coins.filter(c => typeof c === 'string').slice(0, 30), maxBuys: Number.isFinite(+o.maxBuys) && o.maxBuys != null ? +o.maxBuys : null, untilMs: Number.isFinite(+o.untilMs) && o.untilMs ? +o.untilMs : null, minConf: Number.isFinite(+o.minConf) ? +o.minConf : engine.cfg.minConfidence, sellAtEnd: !!o.sellAtEnd });
              else autoOn(engine);
              if (!engine.timer) start();
            } else if (!want && st.auto?.on) engine.stopAuto('대표님이 멈춤 (☁️ 서버)');
            break;
          }
          case 'pause': if (drained) { drained.kill = true; drained.auto = false; st.killWhy = { by: 'owner', why: '', at: now() }; try { engine.save?.(); } catch { /* 다음 저장에 */ } } else if (!st.kill) engine.toggleKill(); else if (st.killWhy?.by !== 'owner') { st.killWhy = { by: 'owner', why: '', at: now() }; try { engine.save?.(); } catch { /* 다음 저장에 */ } } break;
          case 'resume': if (drained) { drained.kill = false; break; } if (st.kill) engine.toggleKill(); break;
          case 'analyze': if (drained || frozen) return { ok: false, msg: '지금은 새 분석을 안 해요 · 잠깐 새 매수 멈춤 (손절·매도는 그대로)' }; if (!engine.timer) start(); Promise.resolve().then(() => engine.cycle(true)).catch(() => {}); return { ok: true, msg: '지금 분석해요', run: runNow() };
          case 'sell': {
            const p = posBy(String(arg?.m || '')); if (!p) return { ok: false, msg: '그 코인은 보유가 없어요' };
            if (typeof engine.sellNow !== 'function') return { ok: false, msg: '모르는 명령' };
            Promise.resolve().then(() => engine.sellNow(p.id)).catch(e => log(`☁️ ${p.name} 매도 실패: ${redact(String(e?.message || e)).slice(0, 80)}`));
            return { ok: true, msg: `${p.name} 파는 중`, run: runNow() };
          }
          // 🆘 폰이 직접 판 것 (서버가 꺼져 있던 사이) → 잔고로 맞춤 (빗썸에 코인이 없으면 '수동 정리'로 기록 · 다시 팔지 않음)
          //  🔧 v228b 검사: 절대 다시 팔지 않음 (engine.close → broker.sell 은 쓸 수 있는 잔고를 또 팖 = 대표님 코인) · 장부만 닫음 (via 'sos')
          case 'extsell': {
            const p = posBy(String(arg?.m || '')); if (!p) return { ok: true, msg: '이미 정리됨' };
            log(`🆘 폰이 직접 판 ${p.name} 기록을 맞춰요`);
            const r = await extsellBook(engine, p, { uuid: typeof arg?.uuid === 'string' ? arg.uuid.slice(0, 80) : '', at: Number.isFinite(+arg?.at) ? +arg.at : 0, v: Number.isFinite(+arg?.v) && arg?.v != null ? +arg.v : null, log });
            return { ...r, run: runNow() };
          }
          case 'mismatch': if (arg?.m) mism[String(arg.m)] = now(); return { ok: true, msg: '새 매수 쉼' };
          // runner 만 씀 (폰 명령 아님 · CMDS 에 없음): 못 맞춘 🆘 코인 목록 전체 → 그 코인은 매도 안 냄
          case 'sosHold': { const ms = (Array.isArray(arg?.ms) ? arg.ms : []).map(String).filter(x => /^KRW-[A-Z0-9]{1,20}$/.test(x)); sosHold.clear(); for (const m of ms) sosHold.add(m); return { ok: true, msg: ms.length ? `${ms.length}개 매도 멈춤 (🆘 맞출 때까지)` : '매도 멈춤 없음', ms: [...sosHold] }; }
          // runner 잔고 대조: 다른 코인 목록 전체 (그 코인만 새 매수 쉼 · 목록에서 빠지면 다시)
          case 'auditHold': { const ms = new Set((Array.isArray(arg?.ms) ? arg.ms : []).map(String)); for (const k of Object.keys(mism)) if (!ms.has(k)) delete mism[k]; for (const m of ms) mism[m] ??= now(); return { ok: true, msg: ms.size ? `${ms.size}개 새 매수 쉼` : '대조 맞음' }; }
          case 'ackAudit': if (arg?.m) delete mism[String(arg.m)]; else for (const k of Object.keys(mism)) delete mism[k]; return { ok: true, msg: '확인했어요' };
          // 서버 프로그램만 씀: 새 매수·회의 막기 · 손절·매도는 그대로 (저장 안 함)
          case 'drain': drain(); return { ok: true, msg: '새 매수 막음', run: runNow() };
          case 'exitOnly': drain('서버 업데이트 또는 끄는 중 · 새 매수만 멈춤'); /* 업데이트도 끄기도 이 명령을 씀 · '팔고 끄는 중'은 틀린 말이었음 */ return { ok: true, msg: '새 매수 막음', run: runNow() };
          case 'undrain': return { ok: true, msg: undrain() ? '원래대로' : '그대로', run: runNow() };
          case 'reload': case 'update': try { ebAdd('i', 'start', `☁️ 서버 앱 ${name === 'update' ? '새 버전 받기' : '새로고침'} 요청`); ebFlush(); } catch { /* 기록만 · 🧯 v228.20 새로고침 전에 오류함 저장 */ } setTimeout(function wait(n = 0) { const go = legacyReloadGo(api.idle(), srvBusy(engine), n); if (go === 'go') { let b = null; try { b = api.idle() ? bak()?.before?.('upd') : null; } catch { b = null; } Promise.race([Promise.resolve(b), new Promise(r => setTimeout(r, 8000))]).catch(() => {}).then(() => reload()); } else if (go === 'wait') setTimeout(() => wait(n + 1), 1000); else log('⏳ 서버 새로고침을 30분 기다렸지만 주문이 계속이라 그만둠 (다시 보내 주세요)'); }, 300); save(); return { ok: true, msg: '새로고침할게요' }; // 🐞 v228.16 예전 서버가 보낸 것만 · 🔄 v228.35 주문 도중엔 절대 안 함 (legacyReloadGo)
          case 'settings': {
            const g = ctlGuard(stripPush(arg && typeof arg === 'object' && arg.patch && typeof arg.patch === 'object' ? arg.patch : arg)), inc = g.inc; // 🔴 v228.176 주식 실전 칸은 카드 단추 패치(그 칸만)로만 · 통째 보내기·저장 diff 에 섞이면 뺌
            if (g.dropped.length) log(`🔴 폰 설정의 주식 실전 칸 ${g.dropped.length}개는 안 바꿈 (카드 단추로만)`);
            if (g.ctl && g.ctl.stockLive === false) { try { S.save(OFF_KEYS.own, now()); } catch { /* 기억만 */ } } // 대표님 '실전 끄기' (꺼짐 알림 안 보냄)
            if (!Object.keys(inc).length) return { ok: false, msg: '보낼 설정이 없어요' };
            const c = { ...S.settings(), ...inc };
            if (c.mode !== engine.cfg.mode && st.positions?.length) return { ok: false, msg: '보유 코인이 있어 가상↔실전은 못 바꿔요' };
            if (c.mode !== engine.cfg.mode && st.auto?.on) return { ok: false, msg: '오토를 멈춘 뒤 가상↔실전을 바꿔요' };
            if (c.mode === 'live' && !c.bithumbKey) return { ok: false, msg: '서버에 빗썸 키가 없어요' };
            S.saveSettings(c); restart();
            log(`☁️ 폰에서 설정 ${Object.keys(inc).length}칸 받음`);
            break;
          }
          default: return { ok: false, msg: '모르는 명령' };
        }
        save(); render();
        return { ok: true, msg: '됐어요', run: runNow() };
      } catch (e) { return { ok: false, msg: redact(String(e?.message || e)).slice(0, 200) }; }
    },
    // 키 칸만 받아 저장 → 엔진 설정 다시 읽기 (값은 돌려주지 않음)
    secrets(obj) {
      if (!obj || typeof obj !== 'object') return { ok: false, msg: '받은 키가 없어요', n: 0 };
      const c = S.settings(); let n = 0, ch = 0;
      const put = (k, v) => { n++; if (c[k] !== v) { c[k] = v; ch++; } };
      for (const k of SECRET_KEYS) {
        if (typeof obj[k] !== 'string' || obj[k].length > 500) continue;
        if (k === 'fenceTok' && !FENCE_TOK_RE.test(obj[k].trim())) continue; // ☁️ v228 주문 표 모양만
        put(k, obj[k].trim());
      }
      // 서버 프로그램이 같은 서버의 고정 IP 도 넘김 (서버 안의 앱도 이 서버를 거쳐 빗썸에 주문)
      if (host && typeof obj.relayIP === 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(obj.relayIP.trim())) put('relayIP', obj.relayIP.trim());
      if (!n) return { ok: false, msg: '받은 키가 없어요', n: 0 };
      // 바뀐 게 없으면 엔진을 건드리지 않음 (주문 중에 멈췄다 켜지 않게)
      if (ch) { S.saveSettings(c); restart(); render(); }
      return { ok: true, msg: ch ? `키 ${n}개 저장` : '키 그대로', n };
    },
    // ── 폰 스트림용 지금 상태 전체 (snap) · runner 가 1초까지 캐시
    snap() {
      const t = now(), sl = stSlice(engine, { trades: trades(), now: t, exitOnly: !!drained });
      const cut = t - EMIT.cntMs;
      return {
        ...sl,
        office: { meet: tap.office.meet, stage: tap.office.stage, busy: [...tap.office.busy], sell: !!tap.office.sell, ...(tap.office.cn ? { cn: tap.office.cn } : {}), ...(tap.office.lo ? { lo: tap.office.lo } : {}), ...(tap.office.res ? { res: tap.office.res } : {}) }, // ☁️ v228.7 마지막 회의 후보(res) // ☁️ v228.5 합의 카드·마지막 회의 결과 // 폰이 안 쓰는 대화·데스크 글은 뺌 (LTE)
        cnt: tap.cnt.filter(x => x[0] > cut).slice(-EMIT.cntMax),
        mism: Object.keys(mism),
        ...(acNow() ? { ac: acVal } : {}), // 💾 v228.20 새로 붙은 폰도 캐시 요약을 바로
        ...(awNow() ? { aw: awVal } : {}), // 🧾 v228.26 비용(원) 요약도 (이게 있으면 폰은 새 서버로 앎)
        eb: ebOf(t), // 🧯 v228.19
        v: String(ver() || '').slice(0, 24), bz: srvBusy(engine), // 🔄 v228.35
      };
    },
  };
  const ebOf = t => { try { return ebSum(t, { v: String(ver() || '') }); } catch { return null; } };
  // ── 바뀐 것만 폰으로 (250ms) · 보유가 생기고 없어지면 trade
  let last = {}, lastPos = null, lastEqV = null, lastEqAt = 0;
  const loop = () => {
    try {
      const sl = stSlice(engine, { trades: trades(), now: now(), exitOnly: !!drained }), d = {};
      if (!started) delete sl.run; // ⏸ v228.34 start 전 (잠깐 멈춤 값) 은 안 보냄
      { const kw = started && engine.st?.kill ? engine.st.killWhy : null; // ⏸ v228.34 자동 멈춤(브레이커·폰 지킴이 등)은 콘솔 + 텔레그램에 이유 (대표님 멈춤 · 업데이트 잠깐 멈춤은 빼고)
        if (kw && kw.by && kw.by !== 'owner' && kw.by !== 'drain' && kw.at !== kwSaid) { kwSaid = kw.at; const t = `⏸ 새 매수 자동 멈춤: ${String(kw.why || kw.by).slice(0, 80)}`, how = killHow(kw); /* ⏸ v228.266 푸는 방법까지 · 안 풀리면 30분마다 다시 (memfix.js) */ log(`${t} · 보유 손절·정리는 계속 (▶ 새 매수 다시로 풀어요)`); tgRisk(`${t} · 보유 손절·정리는 계속${how ? `\n👉 ${how}` : ''}`, `kw:${kw.at}`, engine.cfg); } }
      if (tap.office.cn) sl.cn = tap.office.cn; // 🤝 v228.17 합의 카드도 st 로 (바뀔 때만 · 따로 보냄) → 회의 중 폰이 늦게 붙거나 ui 프레임을 놓쳐도 이번 회의 합의가 옴
      if (acNow()) sl.ac = acVal; // 💾 v228.20 캐시 요약 (바뀔 때만 · 따로 보냄)
      if (awNow()) sl.aw = awVal; // 🧾 v228.26 비용(원) 요약 (바뀔 때만 · 따로 보냄)
      sl.eb = ebOf(now()); // 🧯 v228.19 서버 오류함 요약 (바뀔 때만 감 · ≤ 1KB)
      sl.v = String(ver() || '').slice(0, 24); sl.bz = srvBusy(engine); // 🔄 v228.35 서버 앱 버전 · 바쁜 이유 → 폰이 새 버전을 한가할 때만 (srvupd.js)
      if (tap.office.res) sl.res = tap.office.res; // ☁️ v228.7 회의 후보 → 폰 (runner 가 ui 'result' 의 점수판을 버려서 st 로 · 바뀔 때만)
      for (const k of Object.keys(sl)) { if (k === 'eq') continue; const j = JSON.stringify(sl[k]); if (last[k] !== j) { d[k] = sl[k]; last[k] = j; } }
      { const t = now(), j = JSON.stringify(sl.eq); if (last.eq !== j && eqDue(sl.eq, lastEqV, lastEqAt, t, Object.keys(d).length > 0)) { d.eq = sl.eq; last.eq = j; lastEqV = sl.eq; lastEqAt = t; } }
      const pm = new Map((engine.st?.positions || []).map(p => [p.id ?? p.market, p]));
      if (lastPos) {
        for (const [id, p] of pm) { const o = lastPos.get(id); if (!o) { tap.cnt.push([now(), 'B']); emit({ t: 'trade', d: { s: 'B', m: p.market, n: p.name, q: nn(p.qty), px: nn(p.entry) } }); } }
        for (const [id, o] of lastPos) {
          const p = pm.get(id);
          if (!p || p.qty < o.qty * 0.999) {
            const tr = (trades() || []).slice(-5).reverse().find(t => t?.market === o.market);
            tap.cnt.push([now(), 'S']);
            emit({ t: 'trade', d: { s: 'S', m: o.market, n: o.name, q: nn(p ? o.qty - p.qty : o.qty), px: nn(tr?.exit ?? tr?.exitPx ?? engine.prices?.[o.market]), ...(tr && Number.isFinite(tr.pnl) ? { pnl: Math.round(tr.pnl) } : {}), ...(tr?.why ? { why: String(tr.why) } : {}) } });
          }
        }
      }
      lastPos = new Map([...pm].map(([id, p]) => [id, { market: p.market, name: p.name, qty: +p.qty || 0 }]));
      const cn = d.cn; delete d.cn; // 🤝 v228.17 합의(≤4KB)도 따로
      const rs = d.res; delete d.res; // ☁️ v228.7 후보(≤3KB)는 따로 보냄 → 보유·대기 작전이 많은 st 가 16000 자를 넘어 통째로 버려지지 않게
      let ld = d.ld; if (ld) { delete d.ld; if (resBytes(d) + resBytes(ld) < EMIT.ldJoin) { d.ld = ld; ld = null; } } // 🧪 v228.83 B1 직원 자세히(≤11000바이트): 바이트로 셈 (한글 3바이트) · 같이 실어 스트림 한 줄 16KB 넘을 것 같으면 따로
      const ac = d.ac; delete d.ac; // 💾 v228.20 캐시 요약(≤3KB)도 따로
      const aw = d.aw; delete d.aw; // 🧾 v228.26 비용 요약(≤2KB)도 따로
      const pb = d.pb; if (pb) delete d.pb; // 🧪 v228.92 연습 중인 길(≤4KB · pbFit)도 따로 (보유가 많은 st 가 16KB 를 넘지 않게 · 없음(null)은 그냥 st 에)
      let lb2 = null; if (d.lb2 && resBytes(d) > EMIT.ldJoin) { lb2 = d.lb2; delete d.lb2; } // 📐 v228.109 B1 연구소 2(≤8KB · 한글): 합이 크면만 따로 (📐 기술 길 tk · 🛒 mb 가 붙어 첫 st 가 16KB 를 넘지 않게)
      const bw = d.bw?.length ? d.bw : undefined; if (bw) delete d.bw; // 📈 v228.9 큰 코인 대기도 따로 (≤ 2KB · 빈 목록은 그냥 st 에)
      if (Object.keys(d).length) emit({ t: 'st', d });
      if (cn) emit({ t: 'st', d: { cn } });
      if (rs) emit({ t: 'st', d: { res: rs } });
      if (bw) emit({ t: 'st', d: { bw } });
      if (lb2) emit({ t: 'st', d: { lb2 } });
      if (ac) emit({ t: 'st', d: { ac } });
      if (aw) emit({ t: 'st', d: { aw } });
      if (ld) emit({ t: 'st', d: { ld } });
      if (pb) emit({ t: 'st', d: { pb } });
      saveCnt();
    } catch { /* 다음에 */ }
  };
  if (emit && host) setI(loop, EMIT.stMs);
  return { api, host, save, legacy, emitLoop: loop, tap };
}
