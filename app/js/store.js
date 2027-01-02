// 폰(localStorage)에만 저장합니다. 키·잔고·기록은 어디에도 올라가지 않습니다.
// 💽 v180: 큰 기록(IDB_KEYS)은 같은 폰의 큰 저장소(IndexedDB)에 · 못 쓰면 예전처럼 localStorage (아래 '큰 저장소')
// 기록이 끝없이 쌓이지 않게 Munder Difflin 의 보관 정리 코드(retention.ts planTrim)를 씁니다.
import { planTrim } from '../vendor/upstream.mjs';
import { openKV } from './idb.js';
const mem = new Map();
const ls = (() => { try { const k = '__pt'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return null; } })();
const LS = ls;

// 🛡 v170 저장 보호 (munder-difflin 교훈: 깨진 저장 파일을 조용히 기본값으로 덮어쓰지 않음)
//  보유(state) · 설정(settings) · 거래 일지(journal) · 예측(preds)이 깨져 읽히면 (글자 깨짐 · 모양 틀림)
//   · 깨진 원본은 한 번만 'pt.<key>.bad' 로 남김 (공간이 되면 · 이미 있으면 그대로)
//   · storeIssue.bad[key] = { at, why } → 엔진이 새로 안 삼 (보유 손절·정리는 계속) + 알림 (🔁 복구 시도 / 🆕 새로 시작)
//   · 그 키는 다시 제대로 읽히거나 '새로 시작'할 때까지 폰에 덮어쓰지 않음 (앱을 켜 둔 동안은 메모리에만)
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const GUARDED = Object.freeze({
  state: v => isObj(v) && (v.positions === undefined || Array.isArray(v.positions)),
  settings: isObj,
  journal: Array.isArray,
  preds: Array.isArray,
});
export const GUARD_LABEL = { meetOneLog: '새 회의 기록', crew4Log: '4인 회의 성적 기록', meetLineLog: '회의 매수 4단계 기록', swingLog: '스윙 엔진 가상 거래', assetChk: '총자산 대사 기록', yjLane3St: '같은 신호 3개 연습', courtOptRows: '청문회 비교 시세', yjMlLog: '유진 ML 매수 기록', yjMlModel: '유진 ML 모델', walletSync: '지갑 맞추기 기록', novaGate: '기찬 뉴스 캐시', courtRows: '청문회 판정 근거', meetCodeLog: '회의 코드 판정 기록', aceShadowBook: '승우 코드 결재 비교', aceSignLog: '승우 코드 결재 기록', talkFixSt: '토론팀 새 규칙 비교', riskExpLog: '민호·태오 성적', levLabLog: '레버리지 실험', confScoreLog: '새 확신 점수', state: '보유 기록', settings: '설정', journal: '거래 일지', preds: '예측 채점',
  // 💽 v180 큰 저장소 기록 이름 (🔔 못 쓴 기록 알림용)
  scene2: '장면 기록', simcal: 'SIM 채점', eqsnap: '자산 곡선', iftrail: '이때 샀다면', makerLog: '매수호가 기록', newsLog: '뉴스 기록', newsLogCn: '⚡ 코인니스 기록', themeLog: '테마 기록', meetings: '회의 기록', asks: '결재 기록', sellmeets: '매도 회의', console: '직원 대화', chiefLog: '실장 보고', outcomes: '회의 결과', scoreDaily: '📏 하루 요약', evDaily: '🎯 하루 요약', hourDaily: '🕒 하루 요약', makerDaily: '💱 하루 요약', tnDaily: '🏆 하루 요약', cnbDaily: '🤝 합의 가점 하루 요약', bigLog: '🐘 큰 코인 4시간 기록', wrongNote: '📕 틀린 수정 오답노트', deskLog: '🎯 전담 데스크 그림자 기록' , yjbLog: '📚 유진 과거 공부 노트' };
function checkRaw(key, raw) {
  let v;
  try { v = JSON.parse(raw); } catch { return { why: '글자가 깨져 읽을 수 없음' }; }
  return GUARDED[key](v) ? { v } : { why: '모양이 틀림 (' + (Array.isArray(v) ? '목록' : v === null ? '빈 값' : typeof v) + ')' };
}
function markBad(key, raw, why) {
  if (!storeIssue.bad[key]) storeIssue.bad[key] = { at: Date.now(), why, kept: false };
  storeIssue.bad[key].kept = keepBad(key, raw);
}
// 깨진 원본을 사본으로 남김 → 이번 원본이 정말 어딘가 남았을 때만 true
//  '.bad' 에 예전 사고 원본이 있으면 그대로 두고 이번 것은 '.bad2' (가장 최근 것 하나만) · 자리가 없으면 화면용 기록부터 줄이고 다시
export const BAD_COPIES = key => ['pt.' + key + '.bad', 'pt.' + key + '.bad2'];
function keepBad(key, raw) {
  if (!ls || raw == null) return false;
  const [a, b] = BAD_COPIES(key);
  try { if (ls.getItem(a) === raw || ls.getItem(b) === raw) return true; } catch { return false; }
  const slot = (() => { try { return ls.getItem(a) == null ? a : b; } catch { return b; } })();
  for (let i = 0; i < SHRINK_TRIES; i++) {
    try { ls.setItem(slot, raw); return true; } catch { if (!shrinkOne(key)) break; }
  }
  return false; // 공간 없음: 원본은 그 자리에 그대로 둠 (덮어쓰지 않으니 '새로 시작' 전까지는 안 사라짐)
}
// 🆕 새로 시작 전에 원본을 한 번 더 남겨 봄 (그사이 자리가 생겼을 수 있음) → 남았으면 true
export function keepBadNow(key) {
  if (!storeIssue.bad[key]) return true;
  if (bootBad.has(key)) return !!storeIssue.bad[key].kept; // 💽 v180 큰 저장소 기록: 사본은 큰 저장소에 남김 (켤 때)
  let raw = null; try { raw = ls?.getItem('pt.' + key); } catch { raw = null; }
  return (storeIssue.bad[key].kept = keepBad(key, raw));
}
// 깨진 기록마다 실제로 무엇이 안 되는지 (보유·설정이 깨지면 손절도 못 할 수 있음 · 대표님께 거꾸로 말하지 않게)
export const BAD_EFFECT = Object.freeze({
  state: '보유 코인 기록을 못 읽어 앱이 손절을 못 봅니다 · 빗썸 앱에서 직접 확인',
  settings: '빗썸 키를 못 읽어 실전 손절 매도가 안 됩니다 · ⚙에서 키를 다시 넣어 주세요',
  journal: '보유 손절·정리는 계속',
  preds: '보유 손절·정리는 계속',
});
export const badEffect = (keys = badKeys()) => [...new Set(keys.map(k => BAD_EFFECT[k] || BAD_EFFECT.journal))].join(' · ');
export const badKeys = () => Object.keys(storeIssue.bad);
// ⚡ v178 한 번 읽은 기록 같이 쓰기 (S.shared 안에서만 · 읽기 전용 화면 계산용): 2MB 예측 기록을 카드마다 다시 풀지 않음
//  폰 값(글자 그대로)이 같을 때만 같은 목록을 돌려줌 (그사이 저장했거나 다른 곳이 바꿨으면 다시 읽음) · 범위가 끝나면 버림
export const SHARED_KEYS = new Set(['preds', 'journal']);
let scope = null;
export function shared(fn) {
  if (scope) return fn();
  scope = new Map();
  try { return fn(); } finally { scope = null; }
}
// 🔧 v183 읽은 기록 이름 모으기 (화면 칩: 읽은 기록이 그대로면 다시 안 셈 · 엔진이 5초마다 쓰는 lastTick·보유 같은 기록에 흔들리지 않게)
let readLog = null;
export function readKeys(fn) {
  const prev = readLog, got = new Set(); readLog = got;
  try { return [fn(), got]; } finally { readLog = prev; if (prev) for (const k of got) prev.add(k); }
}
// ☁️ v228 보기만 폰: 서버에서 받은 기록(거래 일지 등)을 화면용으로만 (메모리 · 폰 저장소에 안 씀 · 서버 모드에서만 읽힘)
const viewOv = new Map();
const ovRaw = key => (storeIssue.leaseHold === 'srv' && viewOv.has(key) ? viewOv.get(key) : null);
export function setViewData(key, raw) { if (raw == null) viewOv.delete(key); else viewOv.set(key, String(raw)); bump(key); }
export function clearViewData() { for (const k of [...viewOv.keys()]) { viewOv.delete(k); bump(k); } }
// ☁️ v228.6 '모든 내용을 폰에도': 보기만 폰에서 화면이 실제로 읽는 기록 이름 (viewdata.js 가 그 기록만 서버에서 받음)
let viewRead = null;
export const onViewRead = fn => { viewRead = typeof fn === 'function' ? fn : null; };
export const viewRaw = key => viewOv.get(key) ?? null; // 🧳 v228.209 받은 서버 기록 그대로 (yjkeep.js)
export const hasViewData = key => viewOv.has(key);
export const viewDataKeys = () => [...viewOv.keys()];
export function load(key, fallback) {
  if (readLog) readLog.add(key);
  if (viewRead && storeIssue.leaseHold === 'srv') { try { viewRead(key); } catch { /* 화면만 */ } }
  if (scope && SHARED_KEYS.has(key)) {
    let raw = ovRaw(key); // ☁️ v228.6 서버 기록(화면용)도 같은 글이면 한 번만 풂 (카드마다 1.6MB 예측 기록을 다시 풀지 않게)
    if (raw == null) { try { raw = mem.has(key) ? mem.get(key) : ls ? ls.getItem('pt.' + key) : null; } catch { raw = null; } }
    const c = scope.get(key);
    if (c && c.raw === raw) return c.v;
    const v = load0(key, fallback);
    if (raw != null && !storeIssue.bad[key]) scope.set(key, { raw, v });
    return v;
  }
  return load0(key, fallback);
}
function load0(key, fallback) {
  try {
    const ov = ovRaw(key), fromMem = ov != null || mem.has(key), raw = ov != null ? ov : mem.has(key) ? mem.get(key) : ls ? ls.getItem('pt.' + key) : null; // 폰 저장소가 꽉 차 메모리에 둔 최신 값이 먼저
    if (raw == null) return structuredClone(fallback);
    let v;
    if (GUARDED[key] && !fromMem) {
      if (storeIssue.bad[key]) return structuredClone(fallback); // 이미 깨진 것으로 표시됨 (다시 읽기는 retryBad)
      const r = checkRaw(key, raw);
      if (r.why) { markBad(key, raw, r.why); return structuredClone(fallback); }
      v = r.v;
    } else v = JSON.parse(raw);
    return fallback && typeof fallback === 'object' && !Array.isArray(fallback) ? { ...structuredClone(fallback), ...v } : v;
  } catch { return structuredClone(fallback); }
}
// 🔁 복구 시도: 폰에 있는 값을 다시 읽어 봄 (백업 불러오기 뒤 등) → 제대로 읽히면 표시를 지우고 true (화면은 다시 켜야 새 값을 씀)
export function retryBad(key) {
  if (!storeIssue.bad[key]) return true;
  const raw = bootBad.has(key) ? bootBad.get(key) : ls?.getItem('pt.' + key); // 💽 v180 큰 저장소 기록은 켤 때 읽은 값으로
  if (raw == null) return false;
  const r = checkRaw(key, raw);
  if (r.why) return false;
  // 깨져 있던 동안 메모리에만 쌓인 목록(거래 일지 등)은 폰 값에 없는 것만 뒤에 붙여 저장 (연속 손실 브레이크가 최근 손실을 잃지 않게)
  let add = [];
  if (Array.isArray(r.v) && mem.has(key)) {
    try { const m = JSON.parse(mem.get(key)), have = new Set(r.v.map(x => JSON.stringify(x))); add = Array.isArray(m) ? m.filter(x => !have.has(JSON.stringify(x))) : []; } catch { add = []; }
  }
  delete storeIssue.bad[key]; mem.delete(key);
  if (bootBad.has(key)) { bootBad.delete(key); mem.set(key, raw); } // 💽 큰 저장소 기록은 메모리가 원본
  bump(key); // 🔧 v183 검사: keyVer 로 묶은 화면 캐시(🔮 · 직급)가 복구한 값을 다시 읽게
  if (add.length) save(key, [...r.v, ...add]);
  return true;
}
// 🆕 새로 시작: 지금 앱이 쓰는 값(깨진 값 대신 기본값에서 시작한 것)을 폰에 씀 · 깨진 원본은 'pt.<key>.bad' 에 남아 있음
export function resetBad(key, fallback) {
  if (!storeIssue.bad[key]) return false;
  delete storeIssue.bad[key];
  save(key, mem.has(key) ? JSON.parse(mem.get(key)) : structuredClone(fallback));
  return true;
}
// 💾 폰 저장소(약 5MB)가 꽉 차면: 화면용 기록(대화·회의·결재·매도 회의)의 오래된 20%부터 줄이고 다시 저장.
//  그래도 모자라면 학습 기록(예측·SIM 채점)을 줄이되 바닥(예측 800 · SIM 1000건) 밑으로는 안 줄임 (학습 표본 지킴).
//  그래도 안 되면 메모리에 두고(앱을 켜 둔 동안은 최신 값으로 읽힘) 옛 값은 지워 헷갈리지 않게 함.
//  🚨 보유 기록(state)을 못 저장하면 storeIssue.stateFail → 새로 안 삼 (engine.block) + 알림
export const SHRINK = ['console', 'meetings', 'asks', 'sellmeets', 'chiefLog']; // 🧑‍💼 실장 보고도 꽉 차면 오래된 것부터
export const NEWEST_FIRST = new Set(['chiefLog']); // 최신이 맨 앞인 기록: 뒤(오래된 쪽)부터 줄임
export const SHRINK_FLOOR = { preds: 800, simcal: 1000, newsLog: 150, themeLog: 150, scoreDaily: 60, scene2: 1500, makerLog: 200, eqsnap: 400 }; // 📰 뉴스 신호 · 🧩 테마 동반 상승 기록도 150건 밑으로는 안 줄임 · 📏 하루 요약은 60일 밑으로는 안 줄임 (오래된 날부터) · 🎲 장면 기록(scene2)은 1500줄 밑으로는 안 줄임 (오래된 장면부터) · 💱 매수호가 대기 기록은 200건 밑으로는 안 줄임 · 📈 v174 자산 곡선(eqsnap)은 400개 밑으로는 안 줄임 (dash.js EQ.floor 와 같은 값)
export const SHRINK_CUT = 0.2, SHRINK_TRIES = 16;
export const CACHE_FIRST = ['scene2']; // 🎲 v172: 다시 쌓을 수 있는 기록 → 꽉 차면 가장 먼저 줄이고, 자기를 저장하다 꽉 차면 자기만 줄임 (다른 기록을 안 깎음)
export const storeIssue = { quota: 0, stateFail: 0, bad: {}, memOnly: {}, bigHold: '', leaseHold: '', switchHold: 0 }; // ☁️ v228 switchHold: 서버 모드 켜기 몇 초 (새 회의 안 엶) // ☁️ v228 leaseHold 'srv': 서버가 매매 주인 (이 폰은 보기만) // bad: 🛡 깨져 읽힌 기록 { key: { at, why, kept } } · memOnly: 🚨 v178 폰에 못 쓰고 메모리에만 있는 중요 기록 { key: at }
// 🛡 v178: 예측 채점(preds)도 옛 값을 지우지 않음 (예전엔 바닥까지 줄여도 안 들어가면 폰에서 통째로 지워 앱을 다시 켜면 예측 기록이 0건이었음)
const KEEP_OLD = new Set(['state', 'settings', 'journal', 'preds']);
export const memOnlyKeys = () => Object.keys(storeIssue.memOnly);
// ✍ 저장 횟수 (화면 계산을 건너뛸지 판단용 · 키마다 · 전체)
const ver = {}; let seq = 0;
export const keyVer = k => ver[k] || 0;
export const writeSeq = () => seq;
const bump = k => { ver[k] = (ver[k] || 0) + 1; seq++; };
// 📏 줄인 횟수는 폰에 남김 (앱을 다시 켜도 카드에서 보임): cut 화면용 기록 · learn 학습 기록
const QLOG = 'pt.quotaLog';
export function quotaLog() { try { return { cut: 0, learn: 0, ...JSON.parse(ls?.getItem(QLOG) || '{}') }; } catch { return { cut: 0, learn: 0 }; } }
function bumpQuota(kind, k) { try { const q = quotaLog(); q[kind]++; q.last = new Date().toISOString(); q.lastKey = k; ls.setItem(QLOG, JSON.stringify(q)); } catch { /* 기록용 */ } }
function trimTo(k, a, keep) { ls.setItem('pt.' + k, JSON.stringify(keep)); mem.delete(k); bump(k); return a.length > keep.length; }
const arrOf = k => { try { const a = JSON.parse(ls.getItem('pt.' + k)); return Array.isArray(a) ? a : null; } catch { return null; } };
// own: 지금 저장하려던 값(배열)도 같은 순서의 후보 — 그 값을 줄이면 { arr, kind } 로 돌려줌
//  (대화를 저장하다 꽉 차도 대화 자신부터 줄임: 예전엔 자기는 건너뛰어 학습 기록을 줄이거나, 예측 저장이면 예측을 통째로 지웠음)
// 🧑 v221 자리가 모자라면 직원 얼굴 사진('pt-face3d' · 언제든 다시 찍음)부터 버림 → 거래 기록을 줄이기 전에
export const FACE_CACHE = 'pt-face3d';
function dropFaces() { try { if (ls?.getItem(FACE_CACHE) == null) return false; ls.removeItem(FACE_CACHE); return true; } catch { return false; } }
function shrinkOne(skip, own = null, ownLen = 0) {
  if (dropFaces()) return true; // 다시 써 봄 (아무것도 안 줄임)
  const mine = k => k === skip && Array.isArray(own);
  const big = ks => ks.filter(k => k !== skip || mine(k)).map(k => [k, mine(k) ? ownLen : ls.getItem('pt.' + k)?.length || 0]).sort((x, y) => y[1] - x[1]);
  // 🛡 v178: 메모리에 더 새 값이 있는 기록(폰에 못 쓴 예측 등)은 폰의 옛 값을 줄이지 않음 — 줄이면 mem 을 지워 새 값이 사라지고 옛 값이 다시 읽힘
  const arr = k => mine(k) ? own : mem.has(k) ? null : arrOf(k);
  const cut = (kind, k, a, keep) => { if (!(a.length > keep.length)) return false; if (mine(k)) return { arr: keep, kind }; trimTo(k, a, keep); bumpQuota(kind, k); return true; };
  try {
    for (const k of CACHE_FIRST) { // 0) 다시 쌓을 수 있는 기록부터 (바닥까지)
      const a = arr(k); if (!(a?.length > (SHRINK_FLOOR[k] || 0))) continue;
      const r = cut('learn', k, a, a.slice(-Math.max(SHRINK_FLOOR[k] || 0, Math.floor(a.length * (1 - SHRINK_CUT))))); if (r) return r;
    }
    if (CACHE_FIRST.includes(skip)) return false; // 자기를 저장하다 꽉 차면 다른 기록은 안 깎음 (메모리로)
    for (const [k, n] of big(SHRINK)) { // 1) 화면용 기록: 큰 것부터 오래된 20%
      const a = n >= 2000 ? arr(k) : null;
      const drop = Math.max(1, Math.floor((a?.length || 0) * SHRINK_CUT));
      const r = a?.length >= 2 && cut('cut', k, a, NEWEST_FIRST.has(k) ? a.slice(0, a.length - drop) : a.slice(drop));
      if (r) return r;
    }
    for (const [k] of big(Object.keys(SHRINK_FLOOR))) { // 2) 학습 기록: 바닥보다 많을 때만, 바닥까지
      const a = arr(k); if (!(a?.length > SHRINK_FLOOR[k])) continue;
      const max = Math.max(SHRINK_FLOOR[k], Math.floor(a.length * (1 - SHRINK_CUT)));
      const keep = k === 'preds' ? predShrink(a, max) : a.slice(-max); // 🛡 v178 예측은 AI 밖 점수판 줄 → 직원 줄 → 점수판 순으로 (점수판 근거를 가장 오래 지킴)
      const r = cut('learn', k, a, keep); if (r) return r;
    }
  } catch { /* 못 줄임 */ }
  // 🔧 v180 재검사: 큰 저장소 기록의 폰 저장소 사본(rescue)은 사본일 뿐 (메모리가 원본 · 🔔 은 그대로) → 보유·일지 등을 못 쓰느니 가장 큰 사본부터 지움
  if (!IDB_SET.has(skip) && rescued.size) {
    const k = [...rescued].sort((x, y) => (ls.getItem('pt.' + y)?.length || 0) - (ls.getItem('pt.' + x)?.length || 0))[0];
    rescued.delete(k); big.rescued = [...rescued];
    try { ls.removeItem('pt.' + k); } catch { /* 그대로 */ }
    return true;
  }
  return false;
}
// 💽 v228.140 작은 저장소 줄이기: 늘기만 하는 그림자 기록·장부도 큰 저장소로 (폰 저장소 5MB 가 77%까지 차 소율이 못 줄이던 것)
//  · 옮기는 길은 v180 그대로 (켤 때 복사 → 다시 읽어 같으면 → 그때만 폰 저장소에서 지움 · 못 열면 예전대로 폰 저장소)
//  · 보유(state) · 설정 · 거래 일지 · 키 · 대기 주문 · 서버 표시 같은 작은 상태는 절대 안 옮김 (SPILL_NEVER)
export const MORE_KEYS = Object.freeze(['aceCondLog', 'aceDainBook', 'aceDainLog', 'aceFlowLog', 'aceHkLog', 'aceMoreBook', 'aceMoreLog', 'aceNoteLog', 'acevoLog',
  'chaseLog', 'confirmLog', 'dainHkLog', 'depthLog', 'deskLockLog', 'dprLog', 'driftLog', 'dupWaitLog', 'exitxLog', 'fastLog', 'holdBook', 'inspLog',
  'jhCalLog', 'jhFlowLog', 'jhTmLog', 'jhUpLog', 'labIaLog', 'leadLog', 'mfeTgtLog', 'replayLog', 'rplanLog', 'simPassLog', 'sqzHistLog', 'sspLog', 'staleLog',
  'surgeLog', 'techLaneLog', 'tgtFitLog', 'tkWinLog', 'tpLimitLog', 'waitLog', 'wallLog', 'yjlLog', 'sgBook', 'mbBook', 'upShadowLog', 'meetRep', 'blkCntLog', 'jhCloseLog', 'meetCodeLog', 'aceShadowBook', 'courtRows', 'assetChk', 'yjLane3St', 'walletSync', 'novaGate', 'courtOptRows', 'yjMlLog', 'yjMlModel']);
for (const k of MORE_KEYS) GUARD_LABEL[k] ??= '🗃 그림자 기록 ' + k;
// 🧺 켤 때·소율 점검 때: 폰 저장소가 SPILL.hi% 넘으면 남은 큰 기록(SPILL.minBytes 이상 · 목록·묶음)을 큰 것부터 SPILL.lo% 밑까지 옮김
//  어디로 옮겼는지는 큰 저장소 안 '__more' 에 (폰 저장소에 안 남김 · 백업·서버 동기화에 안 섞임)
export const SPILL = Object.freeze({ hi: 35, lo: 25, minBytes: 16 * 1024, max: 40, regKey: '__more' });
// 절대 안 옮기는 기록: 보유·설정·일지·근무·키·대기 주문·창 주인 기록 + 폰 저장소를 직접 읽는 기록 (talk · 🆘 · 서버 표시 · 기기 번호 등)
export const SPILL_NEVER = Object.freeze(new Set(['state', 'settings', 'journal', 'run', 'lastTick', 'tgSent', 'tgStat', 'deskSt', 'huntSt', 'idSeq', 'devId',
  'talkMem', 'ai0Want', 'sosLog', 'errlog', 'errdays', 'quotaLog', 'rvboard', 'dataUse', 'o3d', 'o3life', 'sui', 'updReq', 'idbAsk', 'idbGone', 'idbUsed',
  'labSySt', 'labSyArc', 'pending', 'orders', 'posLock', 'syncMeta', 'leaseMe', 'leaseOn', 'leaseOff', '__room', 'fold', 'chartSel']));
export const spillOk = k => typeof k === 'string' && /^[A-Za-z0-9_]{2,64}$/.test(k) && !SPILL_NEVER.has(k) && !GUARDED[k] && !KEEP_OLD.has(k) && !RO_SKIP.has(k)
  && !/^(srv|lease|idb|tg|upd|sync|dev)/.test(k) && !/key|secret|token|pass|relay|fence/i.test(k);
// 고를 기록 (순수 · 시험용): usage = storeUsage() 모양 → 옮길 이름 [큰 것부터] · 이미 큰 저장소인 것은 뺌
export function spillPick(usage, { hi = SPILL.hi, lo = SPILL.lo, minBytes = SPILL.minBytes, max = SPILL.max, has = k => IDB_SET.has(k), raw = k => ls?.getItem('pt.' + k) } = {}) {
  const q = +usage?.quota || QUOTA_BYTES; let tot = +usage?.total || 0;
  if (!(tot / q * 100 > hi)) return [];
  const out = [];
  for (const x of [...(usage?.keys || [])].sort((a, b) => b.bytes - a.bytes)) {
    if (tot / q * 100 <= lo || out.length >= max) break;
    if (!(x.bytes >= minBytes) || has(x.k) || !spillOk(x.k)) continue;
    let v; try { v = JSON.parse(raw(x.k)); } catch { continue; }
    if (!Array.isArray(v)) continue; // 🔧 검토: 쌓이는 목록만 (묶음 상태는 큰 저장소를 못 연 날 빈 값으로 시작했다가 합칠 때 덮일 수 있음 · 증명 상태 보호)
    out.push(x.k); tot -= x.bytes;
  }
  return out;
}
const regOf = v => { try { const a = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(a) ? a.filter(k => spillOk(k)) : []; } catch { return []; } };
const spilled = new Set(); let regDirty = false, regBad = false; // regBad: 이번 켜기에 '__more' 를 못 읽음 → 더 옮기지도 · 명부를 다시 쓰지도 않음 (지난번에 옮긴 이름을 덮어 잃지 않게) // 켤 때·점검 때 더 옮긴 기록 (MORE_KEYS 밖) · regDirty: '__more' 를 다시 써야 함
export const spilledKeys = () => [...spilled];
// 💽 v180 큰 저장소 (IndexedDB · 수백 MB): 큰 기록(IDB_KEYS)만 옮김 · 앱 전체가 쓰는 load()/save() 는 그대로 (바로 돌아옴)
//  · 큰 기록은 메모리(mem)가 원본: save() 는 메모리를 바로 바꾸고 1.5초 모아 큰 저장소에 씀 (화면을 숨기거나 닫을 때도 바로 씀)
//  · 켤 때(ready) 큰 기록을 전부 메모리로 읽음 · 처음 한 번은 폰 저장소(localStorage) 기록을 옮기고 다시 읽어 맞으면 폰 저장소에서 지움 (자리 비움)
//  · 큰 저장소를 못 쓰면(사생활 보호 모드 · 오류 · 시간 초과) 모두 예전처럼 폰 저장소 (기록은 안 사라짐) · 💾 줄에 보임
//  · 보유(state) · 설정(settings) · 거래 일지(journal) · 키 · 작은 장치 상태는 그대로 폰 저장소 (중요 · 작음)
//  · 큰 저장소에 못 쓰면 그 기록은 storeIssue.memOnly (🔔) · 다음에 제대로 쓰면 지움
export const IDB_KEYS = (['preds', 'scene2', 'simcal', 'eqsnap', 'iftrail', 'makerLog', 'newsLog', 'themeLog', 'meetings', 'asks', 'sellmeets', 'console', 'chiefLog', 'outcomes', 'scoreDaily', 'evDaily', 'hourDaily', 'makerDaily', 'tnDaily', 'cnbDaily', 'bigLog', 'wrongNote', 'deskLog', 'newsLogCn', 'yjbLog', ...MORE_KEYS]); // 💽 v228.140 MORE_KEYS: 그림자 기록·장부 (아래) · 🧺 큰 기록은 켤 때 더 붙을 수 있음 (spill · 그래서 얼리지 않음) // 📚 v228.121 yjbLog: 유진 과거 공부 노트 (다시 만들 수 있음) // 🏆 v180 tnDaily: 토너먼트 날짜별 선수 요약 (180일) · 🤝 v182 cnbDaily: 합의 가점 날짜별 요약 · 🐘 v186 bigLog: 큰 코인 4시간 그림자 기록
const IDB_SET = new Set(IDB_KEYS);
const BASE_BIG = new Set(IDB_KEYS); // 코드에 적힌 큰 기록 (켤 때 더 붙은 것과 구분)
const addBig = k => { if (IDB_SET.has(k)) return false; IDB_SET.add(k); IDB_KEYS.push(k); return true; };
const dropBig = k => { if (!IDB_SET.delete(k)) return; const i = IDB_KEYS.indexOf(k); if (i >= 0) IDB_KEYS.splice(i, 1); };
export const BIG = { flushMs: 1500, timeoutMs: 4000, srvTimeoutMs: 20e3, retryMs: 30e3, rescueRoom: 256 * 1024, bootRetryMs: 5e3, bootRetryMax: 15 * 60e3, bootRetryTimeoutMs: 30e3 }; // rescueRoom: 사본을 써도 폰 저장소에 남길 자리 (보유·일지용) · bootRetry: 폰 저장소로 켜진 뒤 큰 저장소 다시 열어 보기 (5초 뒤부터 점점 길게) · srvTimeoutMs: 서버는 켤 때 바빠 4초로는 모자람
const big = { mode: 'wait', why: '', moved: [], merged: [], est: null, persisted: null, fails: 0, lastOk: 0, lastFail: 0, ro: false, lost: '', reopened: 0, rescued: [], retries: 0 }; // mode: wait(켜는 중) · idb · ls(예전대로) · ro: 다른 창이 주인 (이 창은 읽기만)
let kv = null, timer = null, estAt = 0, kvFactory = null, reopening = null, rescueAt = 0, unlock = null, flushQ = Promise.resolve(), waitLock = null, bootTimer = null, hideOn = false;
const dirty = new Set(), gone = new Set(), bootBad = new Map(), rescued = new Set();
// 🔧 v180 검사: 큰 저장소를 쓴 적이 있는 폰 (폰 저장소엔 큰 기록이 없음) · ls 에서 지운 큰 기록 (다음에 큰 저장소가 열리면 거기서도 지움)
const USED = 'pt.idbUsed', GONE = 'pt.idbGone';
const goneList = () => { try { const a = JSON.parse(ls?.getItem(GONE) || '[]'); return Array.isArray(a) ? a.filter(k => IDB_SET.has(k)) : []; } catch { return []; } };
const addGone = ks => { try { ls?.setItem(GONE, JSON.stringify([...new Set([...goneList(), ...ks])])); } catch { /* 그대로 */ } };
export const bigOn = () => big.mode === 'idb';
export const bigMode = () => big.mode;
export const bigRO = () => big.ro; // 🔧 v180 재검사: 다른 창이 큰 저장소 주인 (이 창은 읽기만 · 백업 불러오기 막음)
export const isBigKey = k => bigOn() && IDB_SET.has(k);
// 보관 한도: 큰 저장소일 때만 크게 (폰 저장소로 돌아가면 예전 한도)
export const room = (lsN, idbN) => (bigOn() ? idbN : lsN);
function later(ms = BIG.flushMs) { if (timer) return; timer = setTimeout(() => { timer = null; flush().catch(() => {}); }, ms); timer?.unref?.(); }
// 🔧 연결이 끊김 (아이폰이 뒤에 있던 앱의 연결을 끊음 등): 버리고 다음 쓰기 때 다시 엶
const lost = w => { if (kv !== w) return; kv = null; big.lost = '연결 끊김'; if (dirty.size || gone.size) later(); };
// 다시 열기 (한 번에 하나 · 4초 안) → 열렸으면 true
function reopen() {
  if (kv) return Promise.resolve(true);
  if (!kvFactory || big.mode !== 'idb') return Promise.resolve(false);
  if (reopening) return reopening;
  const p = openKV(kvFactory, undefined, lost);
  reopening = withTime(p, BIG.timeoutMs, () => { p.then(d => d.close(), () => {}); })
    .then(d => { kv = d; big.reopened++; big.lost = ''; return true; }, e => { big.err = String(e?.message || e).slice(0, 80); return false; })
    .finally(() => { reopening = null; });
  return reopening;
}
// 큰 저장소를 끝내 못 열면: 못 쓴 큰 기록을 폰 저장소에 (자리가 모자라면 그 기록의 오래된 줄부터 줄여서) → 앱을 다시 켜도 남음 (다음에 큰 저장소가 열리면 합침)
function rescue(now = false) {
  if (!ls || (!now && Date.now() - rescueAt < 60e3)) return;
  rescueAt = Date.now();
  for (const k of dirty) {
    if (CACHE_FIRST.includes(k)) continue; // 🔧 v180 재검사: 다시 쌓을 수 있는 기록은 사본 안 남김
    const raw = mem.get(k); if (raw == null) continue;
    let r = raw, a = null, ok = false;
    for (let i = 0; i < SHRINK_TRIES && !ok; i++) {
      try { ls.setItem('pt.' + k, r); if (roomLeft()) ok = true; else ls.removeItem('pt.' + k); } catch { /* 줄여서 다시 */ }
      if (ok) break;
      try { a ??= JSON.parse(raw); } catch { break; }
      const c = Array.isArray(a) ? shrinkOne(k, a, r.length) : null; if (c === true) continue; if (!c?.arr) break; // true = 얼굴 사진만 버림 → 그대로 다시
      a = c.arr; r = JSON.stringify(a);
    }
    if (ok) rescued.add(k); else if (rescued.delete(k)) { try { ls.removeItem('pt.' + k); } catch { /* 그대로 */ } }
  }
  if (gone.size) addGone([...gone]);
  big.rescued = [...rescued];
}
// 🔧 v180 재검사: 사본을 쓴 뒤에도 보유(state)·거래 일지(journal)가 커질 자리가 남는지 (사본이 폰 저장소를 꽉 채우지 않게)
function roomLeft() {
  const k = 'pt.__room';
  try { ls.setItem(k, 'x'.repeat(BIG.rescueRoom)); return true; } catch { return false; } finally { try { ls.removeItem(k); } catch { /* 그대로 */ } }
}
const unrescue = k => { if (rescued.delete(k)) { try { ls?.removeItem('pt.' + k); } catch { /* 그대로 */ } big.rescued = [...rescued]; } };
// 모아 둔 큰 기록을 지금 씀 → 다 썼으면 true · commit: 화면을 닫는 중 (바로 확정 · 큰 저장소가 안 열리면 폰 저장소에라도)
//  🔧 v180 재검사: 한 번에 하나씩 (차례로) · 뒤에 부른 쪽은 앞의 쓰기가 끝난 뒤 다시 봄 (아직 쓰는 중인데 '다 씀'이라 하지 않게)
export function flush(commit = false) {
  if (timer) { clearTimeout(timer); timer = null; }
  // 닫히는 중인데 연결이 끊겨 있거나 지난번에 못 썼음: 다시 열기·앞 쓰기를 못 기다리니 폰 저장소에 먼저 (바로 · 동기)
  if (commit && !big.ro && big.mode === 'idb' && (dirty.size || gone.size) && (!kv || big.lastFail > big.lastOk)) rescue(true);
  const p = flushQ.then(() => flush0(commit), () => flush0(commit));
  flushQ = p.catch(() => {});
  return p;
}
async function flush0(commit) {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!dirty.size && !gone.size) return true;
  if (big.ro) { for (const k of dirty) storeIssue.memOnly[k] ||= Date.now(); return false; } // 다른 창이 큰 저장소 주인: 이 창은 덮어쓰지 않음 (서로 지우지 않게) · 🔧 메모리에만 있음 → 🔔 (주인 창이 닫히면 이어받아 씀)
  if (big.mode !== 'idb') return true;
  let tried = [], shut = false;
  for (let n = 0; n < 2; n++) { // 실패하면 연결을 버리고 한 번 다시 엶
    if (!kv && !(await reopen())) { shut = true; break; }
    if (!dirty.size && !gone.size) return true;
    const keys = [...dirty], del = [...gone], obj = {}, db = kv;
    dirty.clear(); gone.clear();
    for (const k of keys) if (mem.has(k)) obj[k] = mem.get(k);
    const reg = regDirty && !regBad; if (reg) { obj[SPILL.regKey] = JSON.stringify([...spilled]); regDirty = false; } // 💽 v228.140 더 옮긴 기록 이름도 같은 거래로
    try {
      await db.putMany(obj, del, commit);
      for (const k of [...keys, ...del]) { delete storeIssue.memOnly[k]; unrescue(k); }
      big.lastOk = Date.now();
      return true;
    } catch (e) {
      big.fails++; big.lastFail = Date.now(); big.err = String(e?.message || e).slice(0, 80);
      if (reg) regDirty = true;
      for (const k of keys) if (!gone.has(k)) dirty.add(k);
      for (const k of del) if (!dirty.has(k)) gone.add(k);
      tried = keys;
      if (kv === db) { kv = null; db.close(); }
      if (commit) rescue(true); // 🔧 닫히는 중에 못 씀: 다시 열기(최대 4초)를 기다리기 전에 폰 저장소에 먼저
    }
  }
  for (const k of tried.length ? tried : dirty) if (dirty.has(k)) storeIssue.memOnly[k] ||= Date.now(); // 🚨 큰 저장소에 못 씀 → 🔔 (앱을 켜 둔 동안은 메모리 값)
  if (shut) rescue(commit); // 다시 열기도 실패
  later(BIG.retryMs);
  return false;
}
// 지우기 (큰 기록이면 큰 저장소에서도)
export function remove(key) {
  if (storeIssue.leaseHold === 'srv' && viewOv.has(key)) return; // ☁️ v228.6 보기만: 서버 기록(화면용)을 보는 중엔 이 폰 기록을 지우지 않음
  mem.delete(key); bump(key); delete storeIssue.memOnly[key];
  if (isBigKey(key)) { dirty.delete(key); gone.add(key); later(); }
  else if (IDB_SET.has(key) && big.mode !== 'idb') addGone([key]); // 🔧 폰 저장소로 쓰는 동안 지운 큰 기록: 다음에 큰 저장소가 열리면 거기서도 지움 (옛 값이 되살아나지 않게)
  rescued.delete(key);
  try { ls?.removeItem('pt.' + key); } catch { /* 그대로 */ }
}
// 🧺 v228.140 켜 둔 동안 옮기기 (🗂 소율 30분 점검 · 폰 저장소가 SPILL.hi% 넘을 때)
//  ① 이름을 큰 저장소 쪽으로 · 값은 메모리 (읽기·쓰기는 바로 메모리 · 동기 그대로) ② 큰 저장소에 씀 (쓰기 차례 줄) ③ 다시 읽어 같은 글이면 그때만 폰 저장소에서 지움
//  못 쓰거나 다르게 읽히면 되돌림: 폰 저장소 값 그대로 (그사이 새로 쓴 값은 폰 저장소에 다시) · 큰 저장소 사본은 다음 쓰기에 지움
let spillBusy = false;
export async function spill({ keys = null, usage = null } = {}) {
  if (!bigOn() || big.ro || !ls || spillBusy || regBad) return { moved: [], bad: [], skip: !bigOn() ? 'off' : big.ro ? 'ro' : !ls ? 'nols' : regBad ? 'reg' : 'busy' };
  let pick; try { pick = (keys || spillPick(usage || storeUsage())).filter(k => spillOk(k) && !IDB_SET.has(k)); } catch { pick = []; }
  if (!pick.length) return { moved: [], bad: [], skip: 'none' };
  spillBusy = true;
  const raw0 = {}, moved = [], bad = [];
  try {
    for (const k of pick) {
      let r = null; try { r = ls.getItem('pt.' + k); } catch { r = null; }
      if (r == null || storeIssue.bad[k]) continue;
      raw0[k] = r; spilled.add(k); addBig(k); mem.set(k, r); bump(k); dirty.add(k); gone.delete(k);
    }
    const ks = Object.keys(raw0);
    if (!ks.length) return { moved, bad, skip: 'none' };
    regDirty = true;
    let ok = false; try { ok = await flush(); } catch { ok = false; }
    let back = {};
    if (ok) { try { if (!kv && !(await reopen())) throw new Error('못 엶'); back = await kv.getMany(ks); } catch { ok = false; } }
    for (const k of ks) {
      const cur = mem.get(k), b = back[k];
      // 같은 글 (길이·내용) · 그사이 새로 쓴 값이 있으면 (dirty) 큰 저장소엔 그 전 값이 제대로 들어감 → 다음 쓰기에 새 값
      if (ok && typeof b === 'string' && (b === cur || (dirty.has(k) && b === raw0[k]))) { try { ls.removeItem('pt.' + k); } catch { /* 사본일 뿐 */ } rescued.delete(k); moved.push(k); continue; }
      dropBig(k); spilled.delete(k); dirty.delete(k); gone.add(k); rescued.delete(k); delete storeIssue.memOnly[k];
      mem.delete(k); bump(k);
      if (cur != null && cur !== raw0[k]) { try { ls.setItem('pt.' + k, cur); } catch { mem.set(k, cur); } } // 그사이 쓴 값은 폰 저장소에 (안 되면 메모리)
      bad.push(k);
    }
    if (bad.length) { regDirty = true; later(); }
    return { moved, bad };
  } finally { spillBusy = false; }
}
// 🗂 v228.140 소율 줄이기 전 사본: 큰 저장소 안 '__bak:<tag>' (폰 저장소엔 안 씀 · 꽉 찬 폰 저장소에 사본을 쓰다 못 만들던 것)
//  키·설정·보유는 안 넣음 · 다시 읽어 같은 글이면 { at, n, bytes, where: 'idb' } · 못 하면 null
export async function bigCopy(keys = [], tag = 'sy', now = Date.now()) {
  if (!bigOn() || big.ro) return null;
  const data = {};
  for (const k of keys) { if (SPILL_NEVER.has(k) || /key|secret|token|pass|relay|fence/i.test(k)) continue; const r = rawOf(k); if (r != null) data[k] = r; }
  const id = '__bak:' + String(tag).replace(/[^A-Za-z0-9_]/g, '').slice(0, 20), raw = JSON.stringify({ at: now, data });
  try {
    if (!kv && !(await reopen())) return null;
    const d = kv; await d.putMany({ [id]: raw });
    const back = await d.getMany([id]);
    return back[id] === raw ? { at: now, n: Object.keys(data).length, bytes: raw.length, where: 'idb', id } : null;
  } catch { return null; }
}
// 글자 그대로 읽기 (백업 · 시험용)
export function rawOf(key) { if (mem.has(key)) return mem.get(key); try { return ls?.getItem('pt.' + key) ?? null; } catch { return null; } }
// 백업 · 불러오기용 저장소 모양: 큰 기록은 메모리(→ 큰 저장소), 나머지는 폰 저장소 그대로 · big(이름): 폰 자리(5MB)를 안 쓰는 기록
export function backupLS(base = ls) {
  const isB = k => typeof k === 'string' && k.startsWith('pt.') && isBigKey(k.slice(3));
  const keys = () => {
    const out = [];
    try { for (let i = 0; i < (base?.length || 0); i++) { const k = base.key(i); if (k != null && !isB(k)) out.push(k); } } catch { /* 그대로 */ }
    if (bigOn()) for (const k of IDB_KEYS) if (mem.has(k)) out.push('pt.' + k);
    return out;
  };
  return {
    get length() { return keys().length; },
    key: i => keys()[i] ?? null,
    getItem: k => (isB(k) ? (mem.has(k.slice(3)) ? mem.get(k.slice(3)) : null) : base.getItem(k)),
    setItem: (k, v) => {
      if (!isB(k)) return base.setItem(k, v);
      const key = k.slice(3), raw = String(v);
      delete storeIssue.bad[key]; bootBad.delete(key); // 불러온 값이 새 원본
      mem.set(key, raw); bump(key); dirty.add(key); gone.delete(key); later();
    },
    removeItem: k => (isB(k) ? remove(k.slice(3)) : base.removeItem(k)),
    big: name => isBigKey(name),
  };
}
// 줄 이름표 (🔧 v180 검사: 글자 그대로가 아니라 같은 줄인지로): id · 예측(출처 + 시각 + 코인 + 몇 시간 뒤) · 하루 요약(날짜) · 나머지는 글자 그대로
export function rowId(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return 'j' + JSON.stringify(x);
  if (x.id != null) return 'i' + x.id + '|' + (x.m ?? x.market ?? ''); // 🔧 v180 재검사: 뉴스 기록은 기사 하나(id)가 코인마다 한 줄씩
  if (typeof x.src === 'string' && x.at != null && x.market != null) return 'p' + [x.src, x.at, x.market, x.horizonH ?? ''].join('|');
  if (typeof x.d === 'string' && x.r && typeof x.r === 'object') return 'd' + x.d;
  { const mk = x.market ?? x.m; if (x.src == null && x.at != null && mk != null) return 'a' + x.at + '|' + mk + '|' + (x.pid ?? ''); } // 🔧 v183: 채점되며 고쳐지는 줄 (SIM 채점 · 매도 회의 · 테마 기록) → 시각 + 코인 (+ 보유 id) 로 같은 줄
  return 'j' + JSON.stringify(x);
}
// 두 목록 합치기 (큰 저장소가 안 열린 동안 폰 저장소에 쌓인 것을 잃지 않게): 배열이면 큰 저장소 것 + 폰에만 있는 줄 · 같은 줄은 폰 것 (그사이 채점·고친 값) · 아니면 폰 것
//  keepA: 같은 줄은 큰 저장소 것 (🔧 읽기만 하던 창이 주인이 될 때: 그사이 주인 창이 채점한 값을 옛 사본으로 덮지 않음 · 새 줄만 붙임)
const DEEP = k => MORE_SET.has(k) || spilled.has(k);
const MORE_SET = new Set(MORE_KEYS);
function mergeArr(key, a, b, keepA) {
  const at = new Map();
  a.forEach((x, i) => { const k = rowId(x); if (at.has(k)) at.get(k).push(i); else at.set(k, [i]); });
  const out = a.slice(), add = [], used = new Map();
  for (const x of b) {
    const k = rowId(x), ix = at.get(k), u = used.get(k) || 0;
    if (ix && u < ix.length) { used.set(k, u + 1); if (!keepA) out[ix[u]] = x; } else add.push(x);
  }
  return NEWEST_FIRST.has(key) ? [...add, ...out] : [...out, ...add];
}
function deepMerge(key, a, b, keepA, d) {
  const o = { ...a };
  for (const f of Object.keys(b)) {
    const x = a[f], y = b[f];
    if (Array.isArray(x) && Array.isArray(y)) o[f] = mergeArr(key, x, y, keepA);
    else if (d < 3 && isObj(x) && isObj(y)) o[f] = deepMerge(key, x, y, keepA, d + 1);
    else if (!keepA || !(f in a)) o[f] = y;
  }
  return o;
}
export function mergeRaw(key, idbRaw, lsRaw, keepA = false) {
  try {
    const a = JSON.parse(idbRaw), b = JSON.parse(lsRaw);
    if (isObj(a) && isObj(b) && DEEP(key)) { const o = deepMerge(key, a, b, keepA, 0); const r = JSON.stringify(o); return r === JSON.stringify(a) ? idbRaw : r; } // 💽 v228.140 검토: 옮긴 장부({ v, rows } 등)는 안쪽 목록도 줄마다 합침 (큰 저장소를 못 연 날 쓴 몇 줄이 7일 장부를 통째로 덮지 않게)
    if (isObj(a) && isObj(b)) { // 🔧 v183: 목록이 아닌 기록(🔮 이때 샀다면 등)은 칸마다 합침 (폰 저장소로 켜진 동안 쓴 작은 값이 큰 저장소 값을 통째로 덮지 않게)
      const o = keepA ? { ...b, ...a } : { ...a, ...b };
      return JSON.stringify(o) === JSON.stringify(a) ? idbRaw : JSON.stringify(o);
    }
    if (!Array.isArray(a) || !Array.isArray(b)) return lsRaw;
    const at = new Map();
    a.forEach((x, i) => { const k = rowId(x); if (at.has(k)) at.get(k).push(i); else at.set(k, [i]); });
    const out = a.slice(), add = [], used = new Map();
    let changed = false;
    for (const x of b) {
      const k = rowId(x), ix = at.get(k), u = used.get(k) || 0;
      if (ix && u < ix.length) { used.set(k, u + 1); if (!keepA && JSON.stringify(out[ix[u]]) !== JSON.stringify(x)) { out[ix[u]] = x; changed = true; } } else add.push(x);
    }
    if (!add.length && !changed) return idbRaw;
    return JSON.stringify(NEWEST_FIRST.has(key) ? [...add, ...out] : [...out, ...add]);
  } catch { return lsRaw; }
}
const withTime = (p, ms, on) => new Promise((ok, no) => { const t = setTimeout(() => { on(); no(new Error('시간 초과')); }, ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
let readyP = null;
const srvPage = () => { try { return ls?.getItem('pt.srvHost') === '1'; } catch { return false; } }; // srvhost.js SRV_HOST_KEY 와 같은 이름 (서로 부르지 않게 글자로)
// 켜기: 엔진·회의보다 먼저 await · 실패해도 거절하지 않음 (예전대로 폰 저장소)
//  🔧 v180 재검사: 폰 저장소로 켜졌으면 뒤에서 큰 저장소를 다시 열어 봄 (점점 길게) · 읽기만 하는 창은 주인 창이 닫히면 이어받음
export function ready({ factory = globalThis.indexedDB, timeoutMs = srvPage() ? BIG.srvTimeoutMs : BIG.timeoutMs, nav = globalThis.navigator } = {}) {
  if (readyP) return readyP;
  readyP = attempt({ factory, timeoutMs, nav, retry: false });
  return readyP;
}
// 한 번 켜 보기 · retry: 폰 저장소로 쓰던 중에 다시 열어 봄 (못 하면 그대로 · 읽기만 하는 창이 되지 않음 · 메모리 값은 안 버림)
function attempt({ factory, timeoutMs, nav, retry }) {
  let off = false; // 시간 초과 뒤엔 폰 저장소를 지우지 않음
  const boot = async () => {
    // 🔧 v180 검사: 창(탭)이 여럿이면 하나만 큰 저장소 주인 (서로 덮어써 줄이 사라지지 않게) · 나머지 창은 읽기만 + 알림
    const lk = nav?.locks;
    if (typeof lk?.request === 'function') {
      const mine = await new Promise(ok => {
        try { lk.request('pt-big', { ifAvailable: true }, l => { ok(!!l); return l ? new Promise(r => { unlock = r; }) : null; }).catch(() => ok(true)); } catch { ok(true); }
      });
      if (!mine && retry) throw new Error('다른 창이 주인');
      big.ro = !mine;
    }
    const db = await openKV(factory, undefined, lost);
    // 💽 v228.140 지난번에 더 옮긴 기록 이름 ('__more') → 같이 읽음 · 폰 저장소가 SPILL.hi% 넘으면 이번에 더 옮길 기록을 고름 (읽기만 하는 창은 안 고름)
    { let reg = []; regBad = false; try { reg = regOf(await db.get(SPILL.regKey)); } catch { reg = []; regBad = true; }
      for (const k of reg) { spilled.add(k); addBig(k); }
      if (!big.ro && !regBad) { let pick = []; try { pick = spillPick(storeUsage()); } catch { pick = []; } for (const k of pick) { spilled.add(k); addBig(k); fresh.add(k); regDirty = true; } } }
    const got = await db.getMany(IDB_KEYS);
    const put = {}, moved = [], merged = [], orig = {}, seen = {};
    let del = goneList(); // 폰 저장소로 쓰는 동안 지운 큰 기록
    for (const k of del) delete got[k];
    for (const k of IDB_KEYS) {
      seen[k] = keyVer(k);
      if (retry && storeIssue.bad[k]) continue; // 깨진 기록은 그대로 둠 (🔁 복구 · 🆕 새로 시작이 정함)
      let lsRaw = null; try { lsRaw = mem.has(k) && !storeIssue.bad[k] ? mem.get(k) : ls?.getItem('pt.' + k) ?? null; } catch { lsRaw = null; } // 폰 저장소가 꽉 차 메모리에만 있던 값이 먼저
      if (lsRaw == null) continue;
      if (got[k] == null) { put[k] = lsRaw; moved.push(k); } else { orig[k] = got[k]; put[k] = mergeRaw(k, got[k], lsRaw); merged.push(k); }
    }
    del = del.filter(k => !(k in put)); // 🔧 v180 재검사: 지운 뒤 다시 저장한 기록은 지우지 않음 (방금 옮긴 값을 같은 거래에서 지우면 영영 못 켬)
    if (off) throw new Error('시간 초과');
    if (big.ro) Object.assign(got, put); // 읽기만 하는 창: 합친 값은 메모리에만 (폰 저장소도 그대로)
    else if (Object.keys(put).length || del.length || regDirty) {
      await db.putMany(regDirty ? { ...put, [SPILL.regKey]: JSON.stringify([...spilled]) } : put, del);
      regDirty = false;
      const back = await db.getMany(Object.keys(put));
      for (const k of Object.keys(put)) if (back[k] !== put[k]) throw new Error('옮긴 기록이 다르게 읽힘');
      if (off) { await db.putMany(orig, moved).catch(() => {}); throw new Error('시간 초과'); } // 🔧 늦게 끝남: 방금 쓴 것을 되돌림 (이번엔 폰 저장소로 · 다음에 두 번 합쳐지지 않게)
      for (const k of Object.keys(put)) { got[k] = put[k]; if (!(retry && keyVer(k) !== seen[k])) try { ls?.removeItem('pt.' + k); } catch { /* 그대로 */ } } // 자리 비움 (옮기는 사이 다시 저장한 것은 아래에서 합친 뒤)
      try { ls?.removeItem(GONE); } catch { /* 그대로 */ }
    }
    if (off) throw new Error('시간 초과');
    const badCopy = {}, late = [];
    for (const k of IDB_KEYS) {
      if (retry && keyVer(k) !== seen[k]) { late.push(k); continue; } // 옮기는 사이 폰 저장소로 저장·지운 기록: 아래에서 합침
      const raw = got[k]; if (raw == null) { if (retry && !storeIssue.bad[k]) mem.delete(k); continue; }
      if (GUARDED[k]) { const r = checkRaw(k, raw); if (r.why) { storeIssue.bad[k] = { at: Date.now(), why: r.why, kept: false }; bootBad.set(k, raw); badCopy[k + '.bad'] = raw; continue; } } // 🛡 깨진 값은 메모리에 안 올리고 덮어쓰지 않음
      if (retry && storeIssue.bad[k]) continue;
      mem.set(k, raw); bump(k);
    }
    if (Object.keys(badCopy).length) db.putMany(badCopy).then(() => { for (const k of Object.keys(badCopy)) { const b = storeIssue.bad[k.slice(0, -4)]; if (b) b.kept = true; } }, () => {}); // 사본 (기다리지 않음)
    kv = db; kvFactory = factory; big.mode = 'idb'; big.moved = moved; big.merged = merged; big.why = '';
    for (const k of late) { // 방금 저장한 값(폰 저장소 · 메모리)을 큰 저장소 값과 합쳐 다음 쓰기에
      let cur = null; try { cur = mem.has(k) ? mem.get(k) : ls?.getItem('pt.' + k) ?? null; } catch { cur = null; }
      try { ls?.removeItem('pt.' + k); } catch { /* 그대로 */ }
      if (cur == null) { mem.delete(k); if (got[k] != null) gone.add(k); continue; }
      mem.set(k, got[k] != null ? mergeRaw(k, got[k], cur) : cur); bump(k); dirty.add(k);
    }
    if (late.length) later();
    storeIssue.bigHold = big.ro ? 'ro' : '';
    if (!big.ro) try { ls?.setItem(USED, '1'); } catch { /* 그대로 */ }
    applyRetention(true);
    try { if (!ls?.getItem('pt.idbAsk') && nav?.storage?.persist) { ls?.setItem('pt.idbAsk', '1'); nav.storage.persist().then(v => { big.persisted = !!v; }, () => {}); } } catch { /* 아이폰이 정함 */ }
    try { nav?.storage?.persisted?.().then(v => { big.persisted = !!v; }, () => {}); } catch { /* 없음 */ }
    estimate(nav, true);
    if (!hideOn) {
      hideOn = true;
      const hide = () => { flush(true); }; // 🔧 바로 확정 (닫히는 중에도 끝까지)
      try { globalThis.addEventListener?.('pagehide', hide); globalThis.document?.addEventListener?.('visibilitychange', () => { if (globalThis.document.visibilityState === 'hidden') hide(); }); } catch { /* 없음 */ }
    }
    if (big.ro) waitOwner(lk);
    return big;
  };
  const fresh = new Set(); // 이번 켜기에 처음 고른 기록 (못 켜면 되돌림 · 폰 저장소에 아직 있으면)
  return withTime(boot(), timeoutMs, () => { off = true; }).catch(e => {
    try { unlock?.(); } catch { /* 없음 */ } unlock = null;
    for (const k of fresh) { let still = false; try { still = ls?.getItem('pt.' + k) != null; } catch { still = true; } if (still) { dropBig(k); spilled.delete(k); } }
    if (!retry) {
      for (const k of IDB_KEYS) if (!storeIssue.bad[k]) { mem.delete(k); bump(k); } // 반쯤 읽은 값은 버리고 폰 저장소 값으로
      for (const k of bootBad.keys()) delete storeIssue.bad[k];
      bootBad.clear(); kv = null; big.ro = false;
      big.mode = 'ls';
      // 🔧 v180 검사: 큰 저장소를 쓰던 폰이면 폰 저장소엔 큰 기록이 없음 → 일부 기록으로 증명 날짜를 닫지 않음 (큰 저장소가 다시 열릴 때까지)
      try { storeIssue.bigHold = ls?.getItem(USED) ? 'ls' : ''; } catch { storeIssue.bigHold = ''; }
      applyRetention(false);
    }
    big.why = String(e?.message || e || '못 엶').slice(0, 80);
    retryBoot({ factory, nav });
    return big;
  });
}
// 🔧 v180 재검사: 폰 저장소로 켜졌으면 뒤에서 다시 열어 봄 (5초 → 10초 → … 최대 15분) · 열리면 폰 저장소 기록을 합치고 증명 쉼을 풂
function retryBoot({ factory, nav }) {
  if (bootTimer || big.mode !== 'ls' || typeof factory?.open !== 'function') return;
  const ms = Math.min(BIG.bootRetryMax, BIG.bootRetryMs * 2 ** Math.min(big.retries, 8));
  bootTimer = setTimeout(() => {
    bootTimer = null; big.retries++;
    if (big.mode === 'ls') attempt({ factory, nav, timeoutMs: BIG.bootRetryTimeoutMs, retry: true });
  }, ms);
  bootTimer?.unref?.();
}
// 🔧 v180 재검사: 읽기만 하는 창은 주인 창이 닫히길 기다림 → 이어받아 큰 저장소 값에 이 창의 새 줄을 합쳐 씀 (혼자 남은 창이 계속 읽기만 하지 않게)
function waitOwner(lk) {
  if (waitLock || typeof lk?.request !== 'function') return;
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  waitLock = ac || {};
  try {
    lk.request('pt-big', ac ? { signal: ac.signal } : {}, l => {
      if (!l || waitLock !== (ac || waitLock)) return null;
      const held = new Promise(r => { unlock = r; });
      takeOver().catch(() => {});
      return held;
    }).catch(() => {});
  } catch { /* 없음 */ }
}
// 🔧 v183 검사: 이어받는 순간 엔진에 알림 (다음 5초 점검을 기다리지 않고 보유·설정을 폰에서 다시 읽게)
const takeCbs = [];
export const onTakeOver = f => { if (typeof f === 'function') takeCbs.push(f); };
//  큰 저장소를 못 읽으면 쓰지 않고 (주인 창이 쓴 줄을 옛 사본으로 덮지 않게) 잠시 뒤 다시
async function takeOver() {
  waitLock = null;
  if (!big.ro || big.mode !== 'idb') return;
  let got = null;
  for (let n = 0; n < 2 && !got; n++) {
    if (!kv && !(await reopen())) break;
    const d = kv;
    try { got = await d.getMany(IDB_KEYS); } catch { if (kv === d) { kv = null; d.close(); } }
  }
  if (!got) { const t = setTimeout(() => { takeOver().catch(() => {}); }, BIG.retryMs); t?.unref?.(); return; }
  for (const k of IDB_KEYS) {
    if (storeIssue.bad[k] || gone.has(k)) continue;
    if (dirty.has(k) && mem.has(k)) { if (got[k] != null) mem.set(k, mergeRaw(k, got[k], mem.get(k), true)); }
    else if (got[k] != null) mem.set(k, got[k]); // 주인 창이 그사이 쓴 값
    else continue;
    bump(k);
  }
  big.ro = false; storeIssue.bigHold = '';
  for (const f of takeCbs) try { f(); } catch { /* 엔진 알림만 */ }
  try { ls?.setItem(USED, '1'); } catch { /* 그대로 */ }
  if (dirty.size || gone.size) await flush();
}
// 큰 저장소 사용량 (아이폰이 알려 주는 대략 값 · 1분에 한 번)
function estimate(nav = globalThis.navigator, now = false) {
  if (!bigOn() || (!now && Date.now() - estAt < 60e3)) return;
  estAt = Date.now();
  try { nav?.storage?.estimate?.().then(e => { big.est = { usage: e?.usage || 0, quota: e?.quota || 0 }; }, () => {}); } catch { /* 없음 */ }
}
// 시험용: 처음 상태로
export function _resetBig() { for (const k of spilled) if (!BASE_BIG.has(k)) dropBig(k); spilled.clear(); regDirty = false; regBad = false; spillBusy = false; if (timer) clearTimeout(timer); timer = null; if (bootTimer) clearTimeout(bootTimer); bootTimer = null; try { waitLock?.abort?.(); } catch { /* 없음 */ } waitLock = null; flushQ = Promise.resolve(); kv = null; kvFactory = null; reopening = null; rescueAt = 0; try { unlock?.(); } catch { /* 없음 */ } unlock = null; readyP = null; dirty.clear(); gone.clear(); bootBad.clear(); rescued.clear(); storeIssue.bigHold = ''; Object.assign(big, { mode: 'wait', why: '', moved: [], merged: [], est: null, persisted: null, fails: 0, lastOk: 0, lastFail: 0, ro: false, lost: '', reopened: 0, rescued: [], retries: 0 }); applyRetention(false); }
// 🔧 v183 🪟 다른 창이 큰 저장소 주인(ro): 이 창은 보기만 → 보유(state) · 거래 일지(journal)를 폰에 쓰지 않음 (주인 창이 쓴 보유를 옛 메모리 값으로 덮어 손절 감시가 빠지지 않게)
export const RO_SKIP = Object.freeze(new Set(['state', 'journal', 'deskLog', 'deskSt'])); // 🔧 v212 검사: 데스크 기록도 주인 창만
// ☁️ v228 보기만: 다른 창이 주인(ro) 이거나 서버가 매매 주인(leaseHold 'srv')
export const roWatch = () => storeIssue.bigHold === 'ro' || !!storeIssue.leaseHold;
export const roSkip = roWatch;
export const setLeaseHold = why => { storeIssue.leaseHold = why ? String(why) : ''; };
export const srvView = () => storeIssue.leaseHold === 'srv';
// ☁️ v228 서버에서 받은 값을 그대로 넣기 (서버 모드 끄기 · 받은 기록) · raw === null 이면 지움 · 쓴 뒤 rawOf 로 다시 확인은 부르는 쪽
export function importRaw(key, raw) {
  delete storeIssue.bad[key]; bootBad.delete(key);
  if (raw == null) { remove(key); return true; }
  raw = String(raw);
  if (IDB_SET.has(key) && bigOn()) { mem.set(key, raw); bump(key); dirty.add(key); gone.delete(key); later(); return true; }
  // 🔧 v228b 검사: 큰 저장소가 아직 안 열림(wait) · 못 씀(ls) → 폰 저장소에 씀 (열리면 거기서 옮겨 감 · 열기에 실패해도 남음)
  if (ls) { try { ls.setItem('pt.' + key, raw); mem.delete(key); bump(key); delete storeIssue.memOnly[key]; if (key === 'state') storeIssue.stateFail = 0; return true; } catch { storeIssue.quota++; } }
  mem.set(key, raw); bump(key); if (KEEP_OLD.has(key)) storeIssue.memOnly[key] ||= Date.now();
  return false;
}
export function save(key, value) {
  // ☁️ v228.6 보기만 폰: 서버에서 받아 보여 주는 기록은 메모리(화면용)만 바꿈 · 이 폰 저장소에는 절대 안 씀 (서버 모드를 끄면 이 폰 기록 그대로)
  if (storeIssue.leaseHold === 'srv' && viewOv.has(key)) { viewOv.set(key, JSON.stringify(value)); bump(key); return value; }
  if (RO_SKIP.has(key) && roSkip()) return null; // 폰엔 안 씀 (메모리에도 안 둠: 읽으면 주인 창이 쓴 값)
  let raw = JSON.stringify(value);
  if (storeIssue.bad[key]) { mem.set(key, raw); bump(key); return; } // 🛡 깨진 기록은 고칠 때까지 폰에 덮어쓰지 않음 (메모리에만)
  if (isBigKey(key)) { mem.set(key, raw); bump(key); dirty.add(key); gone.delete(key); later(); return value; } // 💽 v180 큰 저장소: 메모리가 원본 · 1.5초 모아서 씀
  if (ls) {
    const cuts = [];
    for (let i = 0; i < SHRINK_TRIES; i++) {
      try { ls.setItem('pt.' + key, raw); mem.delete(key); bump(key); delete storeIssue.memOnly[key]; if (key === 'state') storeIssue.stateFail = 0; cuts.forEach(c => bumpQuota(c, key)); return value; } // 실제로 폰에 쓴 값 (줄였으면 줄인 값)
      catch { // 용량 초과 → 화면용 기록부터 줄이고 다시 (저장하려던 값도 후보)
        storeIssue.quota++; const r = shrinkOne(key, value, raw.length); if (!r) break;
        if (r.arr) { value = r.arr; raw = JSON.stringify(value); cuts.push(r.kind); }
      }
    }
    if (key === 'state') storeIssue.stateFail ||= Date.now(); // 🚨 앱을 다시 켜면 옛 보유 기록이 읽힘 → 새로 안 삼
    if (KEEP_OLD.has(key)) storeIssue.memOnly[key] ||= Date.now(); // 🚨 v178 중요 기록이 메모리에만 → 엔진·🔔 이 대표님께 알림 (조용히 사라지지 않게)
    if (!KEEP_OLD.has(key)) try { ls.removeItem('pt.' + key); } catch { /* 그대로 */ } // 보유·설정·거래 일지는 옛 값이라도 남김 (앱을 다시 켰을 때 비면 더 위험)
  }
  mem.set(key, raw); bump(key);
  return null; // 폰엔 못 씀 (메모리에만)
}
// 📏 저장 공간: 키마다 바이트 (아이폰 WebKit: 한글 등이 섞인 글은 글자당 2바이트, 아니면 1바이트) vs 약 5MiB
export const QUOTA_BYTES = 5 * 1024 * 1024;
export const strBytes = s => (/[^\u0000-\u00ff]/.test(s) ? 2 : 1) * s.length;
export function storeUsage(store = ls) {
  const keys = [];
  if (typeof store?.key === 'function') for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k == null) continue; const v = store.getItem(k) || ''; keys.push({ k: k.replace(/^pt\./, ''), bytes: strBytes(k) + strBytes(v) }); }
  keys.sort((a, b) => b.bytes - a.bytes);
  const total = keys.reduce((s, x) => s + x.bytes, 0);
  // 💽 v180 큰 저장소 기록은 메모리가 원본이라 '메모리에만'이 아님 (쓰기 실패는 memOnly 로)
  const bigKeys = bigOn() ? IDB_KEYS.filter(k => mem.has(k)).map(k => ({ k, bytes: strBytes(mem.get(k)) })).sort((a, b) => b.bytes - a.bytes) : [];
  estimate();
  return { total, quota: QUOTA_BYTES, pct: Math.round(total / QUOTA_BYTES * 100), keys, mem: [...mem.keys()].filter(k => !isBigKey(k) || storeIssue.memOnly[k]), ...quotaLog(), stateFail: storeIssue.stateFail, bad: badKeys(), memOnly: memOnlyKeys(),
    big: { mode: big.mode, why: big.why, moved: big.moved, merged: big.merged, est: big.est, persisted: big.persisted, fails: big.fails, lastOk: big.lastOk, ro: big.ro, hold: storeIssue.bigHold, rescued: big.rescued, retries: big.retries, total: bigKeys.reduce((a, x) => a + x.bytes, 0), keys: bigKeys } };
}

export const DEFAULT_SETTINGS = {
  bithumbKey: '', bithumbSecret: '', claudeKey: '',
  style: 'scalp',                 // ⚡ 보유 스타일: scalp(20분 점검·최대 60분, 결재 없이 바로 매수) · swing(몇 시간 단타)
  simGate: true, simPaths: 10000, simMinWin: 50, teamCheck: true, teamMin: 0.5, nearFill: false, // SIM 관문: 시뮬에서 승산 있을 때만 AI 회의
  tgOn: true, tgToken: '', tgChat: '', tgBuy: true, tgSell: true, tgRisk: true, tgDaily: false, tgMiss: 'on' /* 🎯 v228.50 유진 못 삼 알림 'on'|'off' (10분 1번 · 하루 60) */, // ✈️ v216 텔레그램 알림 (토큰·채팅 ID 를 넣어야 켜짐 · 이 폰에만 · 백업에 안 넣음)
  relayIP: '', relayKey: '',      // AWS 전달 서버 고정 IP와 비밀번호 (빗썸 키는 고정 IP가 필요)
  vdCap: 0,                       // 📶 v228.50 서버 기록 하루 받기 한도 MB (0 = 무제한 · 25·50·100)
  srvMode: 'off',                 // ☁️ v226 서버 보기: off(이 폰이 매매) · view(서버가 매매 · 이 폰은 보기·조종만)
  mode: 'dry',                    // dry: 가상 주문 · live: 실제 주문
  model: 'claude-opus-5-6',        // 🧠 v226.17 Opus 5.6 (5.5 와 같은 값)
  favorites: ['BTC', 'ETH', 'XRP', 'SOL'],
  // 자료 수집 직원별 모델: 판단이 필요한 뉴스·차트는 Sonnet, 숫자를 읽는 수급·심리·파생은 Haiku (토론·결정은 model)
  agentModels: { ACE: 'claude-fable-5-2', ZEN: 'claude-sonnet-5-6', NOVA: 'claude-haiku-5-5', TARO: 'claude-sonnet-5-6', DIANA: 'claude-haiku-5-5', VIBE: 'claude-haiku-5-5', LEVI: 'claude-haiku-5-5', BULL: 'claude-haiku-5-5', BEAR: 'claude-haiku-5-5', BLITZ: 'claude-sonnet-5-6', AGGR: 'claude-haiku-5-5', NEUT: 'claude-haiku-5-5', CONS: 'claude-haiku-5-5' }, // 🧠 v228.76 토론·리스크 Haiku (1층 모델 stfPlan · 민재·재윤·헌재 값은 ⚙ 끔·복귀 때만) // 💸 도현(판정)은 Sonnet(생각 medium) · 🧠 v226.17 Sonnet 직원 5.6 · 🧠 v226.34 승우 Fable 5.2 (코드 점수별 생각 깊이 · fabtier.js)
  timeStopMin: 150,               // 시간 손절: 이 시간(분) 지나도 0.5R 못 가면 정리 (0=끔)
  partialTakePct: 50,             // 목표가에서 이만큼(%) 먼저 팔고 나머지는 추적 손절 (0=끔, 전량 익절)
  coinMode: 'auto',               // auto: 거래대금 상위 + 고른 코인 / only: 고른 코인만
  sound: 'on',                    // off · on(무음 스위치 따름) · always(무음이어도 소리)
  officeSkin: '3d',               // 🎨 v228.206 사무실 화면: '3d' 원래 것(office3d 를 따름) · 'room' 픽셀 테마 · 'floor' 전광판 픽셀 (v228.282)
  office3d: true,                 // 🏢 v193 3D 사무실 (WebGL 안 되면 픽셀 사무실)
  lab3d: 'on',                    // 🧪 v228.76 B1 픽셀 랩스 3D ('on'|'off' · 끄면 칩 목록)
  fx3d: true,                     // 🏆 v226.13 3D 결과 연출 (3D 사무실일 때만 · 끄면 예전 픽셀 팝업)
  autoBak: true,                  // 💾 v228.17 자동 백업 (매일 · 새 버전 전 · 되돌리기 전 · 키 안 넣음 · 이 기기 큰 저장소 'ptbak')
  groupReview: true,              // 🗣 v220 단체 복기 회의 (밤 10시 넘어 하루 한 번 · 코드만 · 그림만)
  reportCarry: true,              // 📄 v226.18 보고서 들고 가기 (회의 때 영향 큰 직원 1~2명이 회의실로 · 그림만)
  autoSleepMin: 0,                // 🌙 v193 자동 절전: 이 분 동안 안 만지면 절전 화면 (0=끔 · 5·10·30)
  candidates: 10,                 // 한 번에 볼 후보 코인 수 (🔟 v175 3 → 10 · 코드 직원·점수판은 전부, AI 직원은 기준에 닿을 수 있는 후보 중 최대 5개)
  capitalKRW: 1000000,            // 이 앱에 맡긴 돈 (dry 시작 잔고이기도 함)
  maxPositionPct: 30,             // 한 코인에 최대 몇 %
  entryAuto: true,                // 🧭 지는 매수 유형(최근 15번 평균 마이너스) 3일 자동 끄기
  minSizePct: 50,                 // 🚫 찔끔 매수 방지: 아무리 줄여도 평소 크기의 이 % 밑으로는 안 삼 (0이면 끔)
  riskPerTradePct: 0.7,           // 손절까지 갔을 때 잃는 돈 (자본 대비 %)
  dailyLossPct: 2,                // 하루 손실 한도
  maxTradesPerDay: 4,
  maxOpen: 2,
  minConfidence: 50,              // 최종 판정 확신도가 이 이상이어야 제안 · 🔓 v228.x A안 6: 65 → 60 (기준 아래 10 안은 ¼ 맛보기) · 🔥 v228.x 승우 공격: 60 → 50 (⚙ aceAggr 끄면 60)
  social: true,                   // 🗣 영민이 해외 커뮤니티 글(StockTwits·/biz/·Bluesky·Mastodon) 수·분위기도 봄
  btcGuard: true,                 // 📉 ⚡스캘핑: BTC 15분 -0.7% 이하면 새로 안 삼 + 급락 시작 때 보유 손절선 당김
  confCalib: true,                // 🎯 거래 30건부터 확신 구간별 실제 결과로 매수 기준 ±5 (55~85)
  slipLearn: true,
  slipAuto: 'auto',               // 📏 v228.41 실제 미끄러짐(전체 5건부터)이 가정보다 크면 비용을 그만큼 높여 봄 (낮추진 않음) / 'off'
  scout: true,                    // 🚩 ⚡스캘핑 선발대: 점수 기준+1.5 · 시장가 매수 70%↑ · 체결 속도 1.5배↑면 회의 전에 1/4 먼저 (매수→채움, 회피→회수)
  strongBonus: true,              // ⭐ 회의 점수가 기준+1.5 이상이면 매수가 기본(반대엔 구체적 위험 필요) · 확신 기준 −5. 검증 실패 시 자동 꺼짐 → ⭐ 전용 기능(빠른 길·전액 크기·2등 추가 매수·재회의·선발대)도 같이 쉼                // 📏 실전 체결가로 미끄러짐을 배워 비용 계산 (5건 전엔 0.15%)
  upbit: true,                    // 📈 업비트 선행(15초) · 📢 업비트 공지(1분): 상장이면 바로 회의, 유의·종료면 24시간 안 사고 보유분 정리
  autoTune: true,                 // 🔧 거래 3번마다 코드 직원(재윤·헌재·민재 코드·성안) 기준 숫자를 기록으로 다시 채점해 조금씩 조정
  codeCrew: true,                 // 🔢 코드 직원: 재윤(수급)·헌재(파생)·성안(손절·목표·대기 가격)·태오·서진·민호(리스크)를 AI 대신 코드로 (AI 0원). 끄면 예전 AI
  taroPromote: true,              // 📈 민재 코드 승격: 같은 회의 짝 비교로 코드가 AI보다 확실히 나으면(60회의·t 2·앞뒤 절반) 차트 점수를 코드로 (AI는 3번에 1번 비교용). 끄면 늘 AI
  riskTeam: true,                 // 🛡 리스크 팀: 태오(공격형)·서진(중립형)·민호(보수형)가 따로 의견 → 승우가 매수·크기 결정 (끄면 승우 혼자, AI 3번 절약)
  timingProbe: true,              // ⏱ ⚡스캘핑 타이밍 맛보기: 점수 압도적 + 보류 이유가 저항·꼭대기 추격뿐이면 맛보기 크기로 지금 일부, 작전 가격에 오면 추가 (⭐ 가산점 켜졌을 때만)
  meetGate: true,                 // 🚪 ⚡스캘핑 회의 문턱: 최근 회의 후보 성적이 마이너스면 쫓아 사는 후보는 정기 회의에 안 올림 (없으면 회의 안 엶, AI 0원)
  gateNet: true,                  // 🎯 🚪 회의 문턱을 '규칙대로 팔았으면'(비용 뺌)으로 판단 + 쫓는 후보가 나머지보다 정말 못할 때만 뺌 (끄면 30분 뒤 가격)
  calmSlow: true,                 // 💤 조용한 시장이면 정기 회의 간격 2배 · 헌재·영민 재사용 60분
  noAgain: true,                  // 🔁 30분 안에 안 사기로 한 코인이 가격 그대로면 다시 토론 안 함
  holdWeak: true,                 // 🧷 지훈 판 결정 채점이 나쁘면 약한 신호에선 팔지 않고 손절선만 올림
  dipBounce: true,                // 🪃 눌림 가격에 닿으면 바닥에서 반등 확인 뒤 삼
  reMeet: true,                   // 🔁 고득점(기준 +1.5)인데 결론이 애매하면 바로 한 번 더 회의 (⭐ 가산점 켜졌을 때만)
  preCheck: true,                 // 💸 AI 부르기 전 코드 점수로 기준 못 넘을 게 확실하면 AI 회의 안 함
  dangerSize: true,               // ⚠ 산 직후 바로 손절되던 상황이면 절반 크기
  autopsy: true,                  // 🔬 손실 부검: 백테스트 통과한 방지 규칙만 적용
  autT: true,                     // 🧪 부검 막기 규칙을 '막힌 거래 vs 남긴 거래' t ≥ 2(앞·뒤 절반 모두)로 시험 · t < 1 이면 표시 (끄면 예전 시험)
  re60: true,                     // 🔁 판 지 60분 안 된 코인(힘 빠져 판 것·손실) 다시 안 사기 — 부검 규칙 하나로 시험해 통과할 때만
  squeeze: true,                  // 🗜 스퀴즈 해제: 막 풀린 코인 가점 (최근 성적 플러스일 때만)
  breadth: true,                  // 🌊 시장 폭: 최근 5분 오른 코인 30% 미만이면 새로 안 삼
  agreeSize: true,                // 🤝 기록상 지는 직원 의견 일치도 구간이면 크기 절반
  livePrice: true,                // ⚡ 보유 코인 실시간 시세 (빗썸 웹소켓) · 끄면 v197 실시간도 꺼짐
  multiJudge: 3,                  // 🧾 v202 회의 한 번에 여러 코인 결재: 1등이 통과해도 다음 후보를 같은 관문으로 (회의당 최대 1~3개 · 1 = 예전)
  deskMode: 'auto',               // 🎯 v212 전담 코인 데스크(유진): 'auto' 바로 실전 · 'shadow' 기록만 · 'off'
  deskRe: 'auto',                 // ↩ v228.38 유진 놓친 신호 눌림 재진입: 'auto' 켬 (값이 올라서만 못 산 신호 10분 · 신호 값 근처로 눌리면 한 번) · 'off' 끔
  yjUp: 'auto',                   // 👀 v228.45 유진 업비트 먼저 오름 신호: 'auto' 그림자 → 증명되면 실전 (최근 15번 손해면 3일 그림자) | 'shadow' | 'off'
  yjFlow: 'auto',                 // ⚡ v228.45 유진 체결 몰림 신호 (30초 매수 70%↑ · 거래대금 ×3↑ · 막 오름): 'auto' | 'shadow' | 'off'
  yjTune: 'auto',                 // 🔧 v228.45 유진 신호 기준 자동 조정 (줄 10개마다 한 칸 · 기본 70~150% · 실전 20번 손해면 기본값): 'auto' 씀 | 'shadow' 배우기만 | 'off'
  yjLadder: 'auto',               // 🪜 v228.45 유진 나눠 사기 (반 지금 · 반 −0.3×ATR1분 60초): 'auto' 그림자 → 증명되면 실전 | 'shadow' | 'off'
  deskEvNet: 'auto',             // 🔓 v228.44 ② 유진 비용 한 번만: 'auto' 문턱 = 비용 × 0.3 (새 문턱 덕분에만 산 매수 첫 20번 ×0.5 · 15번 손해면 3일 예전 문턱) · 'off' 예전
  cgRescue: 'auto',              // 🔓 v228.44 ④ 🎚 확신도 구제: 'auto' 문턱 바로 아래(−6 안) ×0.5 (유형 쉼 · 최근 15번 합 < 0 → 3일 끔) · 'off' 끔
  posLock: 'on',                 // 🔒 v228.66 보유 이익 잠금 (데스크·직접 주문 빼고 모든 보유): 'on' 본전 보호(1R·비용 2.5배) · 목표 70% 넘으면 최고 수익 절반 지킴 · 시간 한도 10분 전 본전 · 손절 안 내림 | 'shadow' 기록만 | 'off'
  profitLock: 'shadow',          // 🔒📡 v228.179 번 돈 지키기 이익 잠금 (✋ 직접 주문 빼고): 최고 +0.45% → 손절선 본전+비용+0.1% · 목표 70% → 최고 수익 절반 따라 | 'shadow'(기본) 기록·채점 → 30건·5일·합>0·t>1.5 면 자동 실전 | 'live' | 'off' · 📡 회의 실패 코드 판단은 늘 실전
  labCw: 'on',                   // 🧾 v228.79 B1 채원 성적 분석 (장치별 손익 · 🐒 원숭이 대결 · 보고만 · AI 0원) | 'off'
  labMj: 'on',                   // 👀 v228.79 B1 무진 관제실장 (☁️ 서버 페이지 1분 점검 · 🩻 자가 진단 · 🐞 버그 사냥) | 'off'
  probeGuard: 'auto',            // 🧪 v228.181 맛보기 따로 성적표: 최근 30번(15번↑) 합<0 · t<−0.5 → 맛보기 매수 그림자(실전 주문 안 함 · 👻 기록) → 연습 최근 합>0 이면 다시 실전 | 'off'
  labEh: 'on',                   // 🔬 v228.79 B1 은호 연구소장 (놓친 급등 · Haiku 실험 하루 300원 · 💡 아이디어 수첩 · 자동 매매 안 함) | 'off'
  labIa: 'on',                   // 📏 v228.82 B1 이안 체결·속도 (코인·시간별 미끄러짐 · 신호→주문→체결 · 회의 지연 · 주문 실패 원인 · 10건↑ 코인은 비용 어림만 올림 · AI 0원) | 'off'
  labHr: 'on',                   // 🧯 v228.82 B1 하람 사고 보고 (−1.5R · 하루 −1% → 2분 안 시간표 + Haiku 원인 · 하루 50원 · 텔레그램 · 최근 30개) | 'off'
  labTy: 'auto',                 // 📍 v228.82 B1 태윤 손절 위치 (꼬리 털림 · 그림자 → 증명 → 실전 회의 매수 처음 손절만 · 같은 원 손실 · 3일 되돌림) | 'shadow' | 'off'
  labSy: 'on',                   // 🗂 v228.82 B1 소율 살림 (주간 설정 점검 보고 · 저장 70%↑ 백업 뒤 오래된 기록 요약 · AI 0원) | 'off'
  labQa: 'on',                   // 🩺 v228.92 B1 보미 매매 품질 (하루 한 번 가장 새는 곳 3개 · 고칠 거리 → 🔬 은호 실험 줄 · 아침 08:10 텔레그램 한 줄 · 설정 안 바꿈 · AI 0원) | 'off'
  labMemo: 'auto',               // 📌 v228.125 연구소 메모 게시판: 연구 회의 뒤 🔬 은호가 |t| 3↑ 발견 3개를 📚 복기·매도실 판에 (⚠ 주의 · ✅ 괜찮다 둘 다) → 🎯 유진 크기 ×0.85/×1.15 · 👔 승우·📝 다인 한 줄 (메모마다 그림자 → 🧮 심판 → 실전 · 나쁘면 떼어짐) | 'shadow' 기록만 | 'off'
  labMeet: 'on',                 // 🏛 v228.103 B1 연구실 회의실: 'on' 📌 공용 게시판 + 🗣 Haiku 연구 회의 (새 글 2개↑ · 3시간에 한 번 · 하루 4번 · 08~24시 · 하루 60원) | 'board' 게시판만 (AI 0원) | 'off'
  refGate: 'on',                 // 🧮 v228.92 B1 규리 증명 심판 (그림자 → 실전 바로 전에: 동시 시험 장치 수만큼 t 기준↑ · 앞뒤 절반 모두 + · 겹친 거래 뺌 · 코인 8개↑ · 되돌리기는 안 막음) | 'off' 예전 그대로
  keyChk: 'on',                  // 🔐 v228.69 빗썸 키 자동 점검 (읽기만 · 하루 한 번 + 켤 때): 만료 14일 전 알림 · 위험(출금 허용·만료 3일·인증 실패)이면 새 매수 멈춤 | 'off'
  srvHealth: 'on',               // 🩺 v228.69 서버 건강 (메모리·틱 지연·저장·오류 · 기준 넘으면 텔레그램 30분 1번): 'on' | 'off' 재기만
  tkOffSig: 'on',                // 🛟 v228.204 유진 지는 신호 5개 끄기 (스토캐스틱·매수벽·볼린저 하단·전고점 돌파·ADX): 'on' 실제로 안 삼 (연습만) | 'off' 예전 (yjguard.js)
  meetSmall: 'on',               // 🪙 v228.232 회의 AI 반대·확신도 낮음 매수는 6,000원 (4점↑ 압도적은 ×0.5 그대로): 'on' | 'off' (smallbuy.js)
  huntBtcSmall: 'on',            // 🔥 v228.234 BTC 약할 때(20시간 평균 아래 + 1시간 −0.2%↓) 하준 새 매수는 6,000원 (안 막음): 'on' | 'off' (huntbtc.js)
  meetCode: 'on',                // 🧮 v228.237 회의 직원 코드 전환 (민재·재윤·헌재·강혁·동헌·다인·태오·서진 · AI 는 기찬·민호·영민·승우): 'on' | 'off' 예전 방식 (meetcode.js)
  talkFix: 'on',                 // 🗣 v228.253 토론팀 새 규칙: 동헌 매도벽 중복 감점 뺌 · 강혁 매수 힘 3개면 중간 목표 · v228.254 윗꼬리 완화 · 목표 최소폭 비용 3배: 'on' | 'off' (meetcode.js · talkfix.js)
  twoTier: 'on',                 // 🚦 v228.258 거절 2단계: 절대 차단 4개만 막고 나머지는 6,000원 통과 'on' | 'off' (twotier.js)
  confScore: 'shadow',           // 🎯 v228.271 새 확신 점수: 'shadow' 기록만 (매수·금액에 안 씀) | 'off' (confscore.js)
  cardVote: 'on',                // 🎴 v228.290 직원 카드를 실전 투표에 씀: 'on' | 'off' 예전 투표 (crew4.js)
  swingC: 'on',                  // 🌊 v228.288 스윙 실전 C안 + 가상 스윙·가상 손절 끔: 'on' | 'off' (swlive.js)
  swingLab: 'shadow',            // 🌊 v228.273 스윙 엔진 1단계: 'shadow' 가상 매매 기록만 (진짜 주문 없음) | 'off' (swing.js)
  levLab: 'on',                  // 🎚 v228.269 실험실: 회의 매수 레버리지 비교 (기록만) 'on' | 'off' (levlab.js)
  meetOne: 'on',                 // 🪑 v228.277 통일된 코인 회의 (점수 없음 · AI 0번): 'on' | 'off' 예전 회의 4단계 + AI 매도 회의 (meetone.js)
  meetKrw: '15000',              // 💰 v228.293 새 회의 주문 금액 (대표님 결정: 15,000원 고정 · 관문 통과 전엔 더 큰 값을 골라도 15,000원): 원 | 'risk' 비중대로 (한 번 손실 한도·한 코인 한도)
  m6V1: 2,                       // 💰 v228.281 새로 설치한 폰은 옮기기(m6Migrate) 필요 없음
  gcV1: 1,                       // 📰 v228.278 새로 설치한 폰은 옮기기(gcMigrate) 필요 없음
  gichanAi: 'on',                // 📰 v228.278 기찬 AI (대표님 결정: 켬): 'off' 규칙만 | 'on' 애매한 기사만 회의당 1번 (gichan.js)
  meetLine: 'on',                // 📏 v228.275 회의 매수 일직선 4단계 · 15,000원 고정: 'on' | 'off' 예전 회의 규칙 (meetline.js)
  siwanGate: 'on',               // 🔎 v228.270 정기회의엔 시완 점수 상위 20% 코인만 'on' | 'off' (meetsw.js)
  slRest: 'on',                  // 😴 v228.268 유진: 손절한 코인 30분 쉼 'on' | 'off' = 쉬지 않고 6,000원 (twotier.js)
  yjAlways: 'on',                // 🔁 v228.260 유진 상시 가동: 꺼 둔 신호·쉼·호가 한 칸 큼도 안 막고 6,000원 'on' | 'off' (twotier.js)
  minhoCode: 'code',             // 🛡 v228.267 민호: 'code' 코드 (AI 0원 · 위험 개수로 금액) | 'haiku' 예전 민호 (minho.js)
  fastTrack: 'on',               // 🏎 v228.260 시완 신호 패스트트랙: 소액 결재는 기다리지 않고 바로 6,000원 'on' | 'off' (fasttrack.js)
  meetEase: 'on',                // 🙋 v228.257 회의 매수 늘리기: 찬성 2명도 6,000원 · 통과할 후보 먼저 심사 'on' | 'off' (ksease.js)
  ksVote: 'on',                  // 🗳 v228.252 코드 결재: 헌재 0점 거절 · 재윤·하준 둘 다 + 면 1표: 'on' | 'off' (acesign.js)
  aceSign: 'code',               // 👔 v228.251 승우 최종 결재: 'code' 코드 (AI 0원) | 'haiku' 예전 승우 (acesign.js)
  aceFast: 'on',                 // ⚡ v228.240 승우 빠른 결재: 생각 끔 · 핵심 5줄 · 한 줄 답 'on' | 'off' 예전 (acefast.js)
  aceNoCap: 'on',                // ♾ v228.237 승우 하루 결재 한도 없음: 'on' | 'off' aceCap 번까지 (zenoff.js)
  yjNight: 'on',                 // 🌙 v228.231 유진 새벽 0~3시 새 매수는 6,000원 (안 막음 · 하준·회의 상관없음): 'on' | 'off' 평소 크기 (yjguard.js)
  tkRot: 'h1',                   // 🛟 v228.204 유진 감시 코인: 'h1' 최근 1시간 거래대금 위 40개 | 'day' 오늘 누적 (예전)
  tkBtcTight: 'on',              // 🛟 v228.204 BTC 급락 시작 때 유진 보유분 손절선을 남은 거리 절반만큼 올림: 'on' | 'off'
  tkSurge: 'on',                 // 🚀 v228.205 유진 급등 추격 막기: 최근 5분 +2%↑ 또는 15분 +4%↑ 오른 코인은 'on' 안 삼 (연습만) | 'shadow' 기록만 | 'off' (yjguard.js)
  tgtUp: 'auto',                 // 🎯 v228.218 태오 목표 올리기: 'auto' 연습 → 기준(30회·7일 …) 넘으면 실전 · 'shadow' 기록만 · 'off'
  yhMore: 'on',                  // 🚀 v228.220 유진 쿨다운 예외 · 하준 돌파 즉시·봉 진행 중 작게: 'on' | 'off' = 예전 (yjbuy.js)
  buyMore: 'on',                 // 🚀 v228.219 회의 매수 더 사기 (AI 반대는 ×0.5 · 쿨다운 예외 · 자리 교체 · 시장가 · 즉시 회의 · 점수 구간별 바탕): 'on' | 'off' = 예전 (buymore.js)
  aggr15: 'on',                  // 🚀 v228.219 태오 ×1.5 (합의 5점↑ · 찬성 5명↑ · 결함 없음): 'on' | 'off' ×1 까지 (껐다 켜면 자동 브레이크 풀림)
  neutCap: 'on',                 // 🛡 v228.216 서진 기각은 코드로 확인된 결함(큰 악재·얇은 호가·목표 앞 매도벽)만 · 나머지는 ×0.5 주의: 'on' | 'off' = 예전
  conf50: 'on',                  // 🎚 v228.214 회의 확신도 문턱 50까지만 (안전망 켜진 날은 60 그대로): 'on' | 'off' = 예전 (매수 강도·자동 맞춤대로)
  mixTpl: 'on',                  // 💸 v228.213 민재·재윤·헌재 해석·재정리를 코드 템플릿으로 (AI 0원 · 코드 점수): 'on' | 'off' = 예전 Haiku (mixcode.js)
  huntTight: 'on',               // 🔥🔒 v228.211 하준 매수 조건 강화 (상위 40 · 고점·윗꼬리 · BTC · 30건 · 2번 연속): 'on' | 'off' = 예전 조건 (huntight.js)
  tkFlow55: 'on',                // 🏁 v228.209 유진 매수 관문: 최근 1시간 거래대금 위 40개 + 최근 1분 매수 체결 55%↑ 만 삼: 'on' | 'off' (yjfinal.js)
  yjWide: 'on',                  // 🏁 v228.209 유진 목표·손절 ×1.25 (금액 ×0.8): 'on' (5연속 손실·최근 10번 합계 −3% 이하면 자동 되돌림) | 'off' 예전 폭
  yjHalf: 'on',                  // ⬆ v228.256 유진 기술 매수 첫 단계 ×0.25 → ×0.5: 'on' (최근 10번 합계 −3% 이하 · 20번 모인 뒤 최근 20번 합계 마이너스면 자동 되돌림) | 'off' ×0.25
  yjHold: 'on',                  // 🏁 v228.209 유진 만기 예외: 본전 위 + 추세(1분 이평선 위·거래량 유지)면 120분까지: 'on' | 'off'
  yjBlack: 'on',                 // 🏁 v228.209 유진 연패 코인 쉼: 3번 이어 지면 30분 (v228.240): 'on' | 'off'
  yjFocus: 'on',                 // 🏁 v228.209 유진 집중 15개 코인 (나머지는 금액 절반): 'on' | 'off'
  techLanes: 'live',             // 📐 v228.108 유진 차트 기술별 매수 길 (기술 21개 · 기술 하나 = 매수 길 하나): 'live' 바로 실전 ×0.25 (지정가 30초 · 증명 ×0.5 → ×1 · 최근 15번 손해면 그 기술 3일 연습) | 'shadow' 연습(그림자)만 | 'off' 예전 그대로
  tkV1: 1,                       // 📐 v228.108 새로 설치한 폰은 옮기기(tkMigrate) 필요 없음
  yjLearn: 'auto',               // 🎯 v228.111 유진 손절 공부 + 🧭 유진 혼자 복기: 'auto' 손절 노트 → 원인 규칙·방식 그림자 → 증명·🧮 심판 → 실전 (안 사기·반만·손절 폭·지훈 매도 · 나빠지면 3일 쉼) | 'shadow' 기록·채점·복기만 | 'off' 예전 그대로
  ylV1: 1,                       // 🎯 v228.111 새로 설치한 폰은 옮기기(ylMigrate) 필요 없음
  btcLead: 'auto',               // 🔗 v228.69 비트코인 따라잡기: 'auto' 그림자 → 증명(30줄↑ 평균 > 0 · t > 2) 뒤 작게 실전 · 최근 합 < 0 이면 3일 그림자 | 'shadow' 기록만 | 'off'
  monthRep: 'on',                // 📅 v228.69 월간 손익표: 'on' 매달 1일 09:05 지난달 표를 텔레그램으로 (서버) | 'off' (기록 탭 내려받기는 늘 됨)
  replayChk: 'on',               // ⏩ v228.69 과거 기록 검사: 'on' 한가할 때 하루 한 번 지난 14일 봉으로 다시 걸어 봄 → 과거 좋음이면 실전 그림자 최소 수 반 · 나쁨이면 t +0.5 (실전 증명은 늘 필요) | 'off'
  prune: 'on',                   // 🧹 v228.69 오래된 그림자 정리: 'on' 그림자 30일↑ + 증명 쪽 아님 → 3일 보인 뒤 그 ⚙ 칸만 끔 (되돌리기 · 유지 · 안전 장치는 안 끔) | 'off'
  deskAdd: 'on',                 // ➕ v228.62 유진 보유 코인 추가 매수: 'on' 수익 중(평균 × (1+왕복 비용) 이상)일 때만 한 번 · 처음 금액·평소 크기 ×0.5 · 손절 안 내림 · 최근 10번 합 < 0 이면 3일 쉼 · 'off' 예전 ('이미 보유')
  deskScore: 'on',               // 🧠 v228.70 유진 점수 하나로: 'on' 예전 관문이 안 산 신호도 점수(비용 뺀 기대) > 기준이면 실전 (처음 30번 ×0.5 · 20번 합 < 0 이면 3일 끔) · 'off' 예전 방식만
  deskRty: 'auto',               // 🔓 v228.44 ⑥ 유진 60초 재시도: 'auto' 잠깐 막힘·주문 놓침이면 같은 신호 한 번 더 · 단계별 매수 목표 % 그대로 · 'off' 예전
  deskBt: 'auto',                 // 📚 v228.38 90일 봉으로 증명 미리 채우기: 'auto' 켬 (봉 줄 ×0.5 · 기준의 절반까지 · 봉 증명 매수 15번 손해면 3일 끔) · 'off' 끔
  deskLock: 'auto',               // 🔒 v228.64 유진 목표 근처 이익 잠금: 'auto' 그림자(목표 거리 X·번 것 Y 9칸) → 증명(30번 · 평균 > 0 · t > 1) 뒤 실전 손절선 올리기만 (실전 20번 합 < 0 이면 3일 그림자) · 'shadow' 기록만 · 'off' 끔
  tpLimit: 'auto',               // 🎯 v228.69 목표가에 미리 매도 걸기: 'auto' 그림자('걸었다면' 채점) → 증명(30번 · 평균 > 0 · t > 1 · 닿고 손절 0) 뒤 실전 보유에 목표가 지정가 (다른 매도 전엔 꼭 취소 · 실전 20번 합 < 0 이면 3일 그림자) · 'shadow' 기록만 · 'off' 끔
  yjStop: 'auto',                 // 🛑 v228.47 유진 신호별 손절 위치 학습: 'auto' 그림자 → 증명(30묶음 · 평균 > 0 · t > 1) 뒤 새 매수만 학습 손절 (상한 그대로 · 20번 손해면 3일 기본) · 'shadow' 기록만 · 'off' 끔
  deskWide: 'auto',               // 📏 유진 손절 폭 상한 ATR 맞춤: 'auto' 켬 (1.2% 넘으면 clamp(1.2, 2.5×ATR5m%, 2.5) · 손실 한도 안 · 크기 ×1.2÷손절% · 최근 15번 합 < 0 이면 3일 1.2% 고정) · 'off' 예전 1.2%
  deskTrial: 'auto',              // 🟡 유진 시험 매수: 'auto' 켬 (🟢 아닌 코인 중 손해 아님 + 줄인 점수 > 0 → ×0.5 · 하루 6번 · 최근 시험 15번 합 < 0 이면 3일 쉼) · 'off' 끔
  ind4: 'on',                     // 📊 v228.70 유진 새 지표 4개 (VWAP 회복 · 누적 체결 차이 · 시간대 범위 돌파 · 풋프린트): 'on' 신호마다 그림자 → 증명된 것만 가족 표 (관문 그대로) · 숫자 값은 데스크 줄마다 · 'off' 계산 안 함 (ind4.js)
  deskRg: 'auto',                 // 📉 v228.53 유진 시장 상황별 신호 고르기: 'auto' 그림자 → 거른 신호 30개↑ 손해 확실하면 지는 상황 신호 반만·쉼 (20개 합이 이득이면 3일 되돌림) · 'shadow' 기록만 · 'off' 끔 (deskrg.js)
  deskLoose: 'auto',              // 🎯 v226.31 유진 사는 조건 완화: 'auto' 켬 (최근 실전 완화 15번 합 < 0 이면 자동으로 원래 조건) · 'on' 늘 켬 · 'off' 끔 (그림자만)
  deskEntry: 'step',              // 🎯 v225 유진 매수 방식: 'step' 지정가 20초 → 새 매수호가 다시 2번 → 조건 맞으면 남은 돈 시장가 · 'maker' 예전 (지정가 20초만)
  deskTl: 'on',                   // 📐 v228.70 추세선 돌파 (1분·5분 하락 추세선 위 마감 + 거래량 ×1.5): 'on' 유진 신호 가족 'tl' (그림자 · 기대 · 코인 증명 · 데스크 관문 그대로) · 'off' 끔
  brkClose: 'on',                 // ✅ v228.70 돌파 마감 확인 (⚡ 빠른 돌파 · 유진 돌파형): 'on' 신호 든 1분봉이 기준선 위로 마감할 때만 삼 (최대 60초 · 실전 20번 손해면 3일 예전) · 'shadow' 짝 기록만 · 'off' 예전
  runTl: 'on',                    // 📈 v228.70 상승 추세선 매도 (일부 익절 뒤 남은 몫): 'on' 봉이 오르는 추세선 아래로 마감하면 남은 몫 팖 (손절 안 내림 · 20번 손해면 3일 예전) · 'shadow' · 'off'
  deskMaxOpen: 10,                // 🎯 v212 데스크 동시 보유 (전체 maxOpen·하루 손실은 같이 씀) · 예전 기본 3 → 5 (desk5Fix) · 📦 v228.68 5 → 10 (desk10Fix · 1~20 · 6번째↑ 자리 20번 손해면 3일 5개)
  deskFam: 'on',                  // 🟢 v228.68 유진 신호 종류 증명: 'on' 데스크 전체에서 증명된 종류(60묶음·코인 8개·평균>0·t>2) 신호는 🟢 아닌 코인도 ×0.5 실전 (자기 기록 손해 코인·⛔ 빼고 · 종류 20번 합 < 0 이면 그 종류 3일 쉼) · 'off' 끔
  debateReasonW: 'auto',          // 🗣📏 v225.7 근거별 무게: 'auto' 증명된 근거만 토론 넣은 합의(📏 재기용)에 ×0·×1.25 · 'shadow' 계산만 · 'off' 모두 ×1 (실제 매수는 안 바뀜)
  debW: 'auto',                   // 🔄 v228.46 토론 기여도: 'auto' 강혁이 사게 바꾼 결정이 손해로 확인되면 토론이 사게 한 매수 크기 ×0.5→×0.25 · 'show' 표시만 · 'off' 판정 안 함
  riskPlan: 'shadow',             // 📝🛡 v226.9 리스크 팀 계획서: 'shadow' 기본 (주문 그대로 · 결과만 비교) · 'auto' 증명되면 최종 계획서 숫자로 주문 · 'off'
  huntTaro: 'auto',               // 📈 v225.2 급등 매수 코드 민재: 'auto' 그림자 → 증명되면 차트 점수 낮으면 안 삼 · 'shadow' 기록만 · 'off' 점수 안 냄
  tkMaker: 'auto',               // 💱 v228.133 유진 지정가 먼저 (되돌림·지지·호가·다른 시장 기술 길): 'auto' 그림자 → 증명(30줄·평균 차이>0·t>1.5·🧮 심판)되면 지정가만 (안 사지면 안 삼 · 실전 20번 손해면 되돌림) | 'shadow' 기록만 | 'off'
  tkMakerSec: 20,                // 💱 v228.133 지정가 기다리는 초 (10·15·20·30)
  mkV1: 1,                       // 💱 v228.133 새로 설치한 폰은 옮기기 필요 없음
  yjCombo: 'auto',               // 🧪 v228.193 유진 1,500가지 시험: 'auto' 일주일에 한 번 앞기간에서 고르고 뒷기간에서 확인 → 모의 비교 → 증명되면 실전 (절반부터 · 나쁘면 되돌림) | 'shadow' 실전 없이 | 'off' (yjcombo.js)
  dynSize: 'on',                 // 📉 v228.195 승우 매수 금액 조절: 연속 손실·오늘 손익·비트코인 흔들림으로 ×0.25~×1.0 (줄이기만 · 6,000원 바닥 · 실전만) | 'off' (dynsize.js)
  jhSplit: 'on',                // ✂ v228.239 지훈 50% 분할 익절: 산 금액 10,500원↑ 회의·하준 보유는 첫 목표가에서 반 팔고 나머지는 본절 +0.15% · 추적 | 'off' 예전처럼 (jhsplit.js)
  exitEv: 'auto',                // ⚖ v228.195 지훈 파는 방법 고르기: 전부 / 절반+본전 손절 / 5분 더 → 20번 비교 뒤 지금보다 확실히 나으면 실전 | 'shadow' 비교만 | 'off' (exitev.js)
  meetRep: 'on',                 // 📑 v228.196 회의 리포트 · 코드 자습: 저장 + 여러 번 맞은 교훈을 바로 실전 회의에 (AI 0원) | 'save' 저장만 | 'off' (meetrep.js)
  tkRR: 'auto',                  // 🔧 점검 ⑤ 📐 유진 기술 길 목표 1.5배: 'auto' 그림자 먼저 (지금 목표 vs 비용 뺀 목표 ≥ 손절 × 1.5) → 증명(30짝·평균 차이>0·t>1.5·🧮 심판)되면 실전 (실전 20번 손해면 되돌림) | 'shadow' 기록만 | 'off'
  rrV1: 1,                       // 🔧 점검 ⑤ 새로 설치한 폰은 옮기기 필요 없음
  tkExh: 'auto',                 // 🌋 유진 극단 몰림 거르기: 'auto' 그림자 먼저 (체결 매수 95%↑ · 금액 ×10↑ 신호 → 첫 되돌림 vs 두 번째 눌림) → 증명(20짝·평균 차이>0·t>1.5·🧮 심판)되면 실전 (실전 15번 손해면 되돌림) | 'shadow' 기록만 | 'off'
  exV1: 1,                       // 🌋 새로 설치한 폰은 옮기기 필요 없음
  huntDip: 'auto',               // 🔥↘ v228.128 급등 뒤 첫 눌림 반등 (하준): 'auto' 그림자 → 증명(20줄·3일·코인 8·t>1.5·앞뒤 +·🧮 심판)되면 ×0.5 실전 (급등 사냥 한도 같이 · 실전 15번 손해면 3일 쉼) | 'shadow' 기록만 | 'off'
  huntBase: 'shadow',             // 🔧 v226.16 하준 급등 전 기준: 'shadow' 기록만 · 'auto' 증명되면 실전 판단에 씀 (늘 ×0.5 · 관문 그대로) · 'off'
  mfeTgt: 'auto',                // 📏 v228.45 지훈 학습 목표가: auto = 코인별 보통 오르는 폭으로 학습 목표를 그림자 채점 → 증명되면(30번·평균>0·t>1) 새 매수 목표만 학습 목표로 (실전 20번 합계<0 이면 3일 예전 목표) · shadow = 기록만 · off
  tgtFit: 'auto',               // 🎯 v228.91 목표가 맞추기: auto = 코인 묶음 실제 오름 폭(MFE)으로 맞춘 목표를 연습 → 증명(30건·3일·t>1.5·앞뒤 절반 +)되면 새 매수 목표만 (실전 20건 나쁘면 3일 예전 목표) · off = 연습만 · on = 바로 실전
  deskSwap: 'auto',               // 🎯 v226.19 유진 1시간 교체: 'auto' 증명되면 근무 중 1시간마다 확실히 나은 후보로 교체 (🎯 v226.24 기본 · 안전 장치 그대로) · 'shadow' 교체할 뻔만 기록·채점 (예전 기본) · 'off'
  sqzHist: 'auto',               // 🗜 v226.29 유진 히스토그램 매매: 'auto' 그림자 → 증명되면 실전 (기본) · 'off' 끔 · 'on' 증명 안 기다리고 바로 실전 (안전 장치 그대로)
  swap226V: 1,                    // 🎯 v226.24 새로 설치한 폰은 1시간 교체 옮기기(swap226) 필요 없음
  desk5V: 1,                      // 🎯 새로 설치한 폰은 데스크 동시 보유 3 → 5 옮기기(desk5) 필요 없음 (기본이 5 · 직접 고른 3 을 안 바꿈)
  stfV1: 1,                       // 🧠 v228.76 새로 설치한 폰은 1층 모델 옮기기(stfMigrate) 필요 없음 (기본이 1층 모델)
  stfV2: 1,                       // ⚡ v228.84 새로 설치한 폰은 토론·리스크 깊이 정리(stfHiMigrate) 필요 없음
  desk10V: 1,                     // 📦 v228.68 새로 설치한 폰은 데스크 동시 보유 5 → 10 옮기기(desk10) 필요 없음
  fabTierV: 1,                    // 🧠 v226.34 새로 설치한 폰은 승우 Fable 옮기기(fabTier) 필요 없음 (기본이 Fable)
  inspRule: 'shadow',             // 📏 v226.19 다인 임시 규칙 하나씩 채점: 'shadow' 성적만 (기본) · 'auto' 이긴 후보를 확실히 막는 규칙만 끔 (되돌림 있음) · 'off'
  lowCut: 'auto',                 // 🤖 v226.32 코드 점수(점수판 cs) 1점 이하 회의 후보는 토론·승우 안 부르고 코드가 관망 · 'auto' 거른 후보 그림자가 잘 오르면 0.5점으로 (내리기만) · 'off' 예전처럼
  dainPred: 'auto',               // 🔮 v228.34 다인 거절 예측 거르기: 'auto' 비슷한 지난 후보 12번↑ 중 90%↑ 거절이면 다인이 토론 전에 거름 (0원 · 거른 후보가 오히려 오르면 3일 쉼) · 'off' 끔
  simPass: 'auto',               // 🎯🔭 v228.51 시완 통과 순서 · 넓게 훑기: 'auto' 그림자로 재다가 증명되면 심사 3자리를 (통과 가능성 × 기대 순수익) 순으로 (손해면 3일 그림자) · 'shadow' 그림자만 · 'off' 끔
  flagTune: 'auto',               // 🔧 v228.46 리스크팀 깃발 기준 자동 조정: 'auto' 그림자로 배우다 증명되면 실제 회의에 (손해면 3일 기본값) · 'shadow' 그림자만 · 'off' 끔
  depthCap: 'on',                 // 🌊 v228.46 호가 깊이 충격: 'on' 실전 매수가 매도호가를 먹어 0.1% 넘게 비싸지면 크기 줄임 (너무 얇으면 안 삼) · 'off' 끔
  reScore: 'auto',                // 🧭 v228.202 회의 점수 다시 맞추기: 결과와 맞은 직원 점수만 → 연습 → 지금 점수보다 확실히 나으면 실전 | 'shadow' | 'off' (rescore.js)
  riskEase: 'auto',               // 🛡 v228.199 리스크팀 기각 줄이기: 태오 찬성 + 타이밍 위험뿐인 서진 기각 → ×0.5 까지로 승우에게 (하루 8번 · 15번 합 < 0 이면 3일 쉼) | 'off' (riskease.js)
  aceVeto: 'auto',                // 👔 v228.34 승우 거절권만: 'auto' 위원회 통과 후보는 구체적 위험 코드+숫자 근거 없는 기각을 ×0.5 매수로 (하루 8번 · 15번 합 < 0 이면 3일 쉼) · 'off' 끔
  jhUp: 'auto',                  // 👀 v228.45 지훈 업비트 먼저 보기: 'auto' 그림자 → 증명(25건·3분 뒤 빗썸 하락 > 왕복/2·t>1.5)되면 손절선 올림 · 'shadow' 기록만 · 'off' (jhwatch.js)
  jhCal: 'auto',                 // 📊 v228.45 지훈 결정 성적 보정: 나쁜 칸 결정 → 손절선 올림 (그림자 15건 이기면 실전 · 15번 합 손해면 되돌림)
  jhFlow: 'auto',                // ⚡ v228.45 지훈 체결 흐름: 30초 매도 75%↑ + 거래 3배↑ → 증명되면 손절선을 30초 저가 아래로
  inspGray: 'shadow',             // 🌫 v226.19 다인 회색 구간 ×0.5: 'shadow' 샀다면만 기록 (기본) · 'auto' 증명되면 문턱 근처 후보 ×0.5 · 'off'
  huntMode: 'auto',               // 🔥 v219 하준 급등 사냥: 'auto' 체결 확인되면 늘 ×0.5 실전 · 'shadow' 기록만 · 'off'
  codeLane: 'on',                 // 📐 v202 코드 전용 매수: 믿을 만한 📐 자리 · 기대 ≥ 문턱 2배 · 확신도 코드 칸 통과면 AI 회의 없이 작게 (1시간 6번) / 'off'
  staleExit: 'on',                // 😴 v202 제자리 정리: 스캘핑 보유가 N분 ±max(0.3%, 비용) 안이면 시장가로 정리 (🐘·직접 주문 안 함) / 'off'
  exitHold: 'on',                 // ⏱ v211 60분 정리 예외 (그림자 → 증명 뒤만 실전) / 'off'
  wickConfirm: 'on',              // 🪤 v211 올린 손절 5분봉 확인 (그림자 → 증명 뒤만 실전) / 'off'
  limitSell: 'on',                // 💸 v211 지정가 먼저 매도 (그림자 → 증명 뒤만 실전 · 손절은 늘 시장가) / 'off'
  leadLane: 'on',                 // ⚡ v211 선행 신호 코드 매수 (그림자 → 증명 뒤만 실전) / 'off'
  staleMin: 'auto',               // 😴 v202 제자리 정리 분: 'auto' (45분에서 '들고 있었다면' 성적으로 30~60) · 30 · 45 · 60
  instantMeet: 'on',              // 🎯 v198 즉시 회의: 'on' 좋은 신호(📐 시완 · 📈 업비트 · 🌏 바이낸스 · ⚡ 실시간)가 보이면 정기 간격을 안 기다리고 그 코인부터 바로 회의 (같은 코인 20분 · 3분 간격 · 1시간 8번) / 'off' 예전대로
  realtimeWs: 'on',               // ⚡ v197 실시간 시세: 'on' 빗썸 웹소켓 2.0 (보유·결재·대기·후보 30개까지 · 체결마다 손절·익절 점검 · 5분봉 마감 · 신선하면 조회 ×3 늦춤) / 'off' 예전 조회만
  targetLock: true,               // 🔒 목표가 닿으면 매도 회의 전에 손절선부터 올림
  zenCheck: true,                 // 🔍 도현 관망 이유를 지금 숫자로 검산 (정반대면 뺌)
  zenWhy: true,                   // ✋ 기록상 자주 틀린 관망 이유는 도현이 못 쓰게
  zenXr: true,                    // 🎯 ✋ 관망 이유 막기를 '규칙대로 팔았으면'(xr) + t ≥ 1.5로 판단 (끄면 1시간 뒤 가격)
  feeGate: true,                  // 💸 목표 수익이 왕복 비용보다 0.1%도 안 남으면 안 삼
  sprSkip: true,                  // 📏 호가 차이 ÷ 손절 폭이 기준(0.25)을 넘으면 안 삼 (📏 카드가 나쁘다고 할 때만 켜짐 · 막힌 유령이 안 지면 기준을 올려 저절로 꺼짐) + 유령을 그 코인 실제 왕복 비용으로 채점
  ghostCost: true,                // 👻 부검·유형 쉼·보호 장치 유령도 그 코인 실제 왕복 비용(매수 쪽 호가·미끄러짐 포함)으로 채점 (끄면 예전: 평평한 비용이라 매수 쪽만큼 낙관적)
  driftWait: true,                // ⏱ 회의 중 손절 폭의 30% 넘게 오른 코인은 쫓아 사지 않고 회의 가격으로 돌아오면 삼 (📏 카드가 나쁘다고 할 때만 · 짝 채점이 손해면 3일 쉼)
  chaseWait: true,                // 🪝 급등·VWAP 위·과열 코인은 바로 안 사고 손절 폭의 0.25~0.75배 아래에서 5분 (후보 기록·짝 채점이 근거일 때만 · 기다려도 손해면 3일 쉼 · 끄면 예전대로)
  waitTune: true,                 // ⏳ 회의가 세운 눌림 작전 가격을 기록으로 조정: 절반 깊이가 끝까지보다 확실히 나을 때만 (묶음 15개·t ≥ 2·앞뒤 절반 모두) · 끄면 예전대로 끝까지
  model56V: 1,                    // 🧠 v226.17 새로 설치한 폰은 모델 옮기기(model56) 필요 없음 (처음 저장 뒤 코드 판정을 끄거나 알림을 다시 띄우지 않게)
  aceCode: false,                 // 🤖 승우 분명한 경우 코드 판정 · 🧠 v226.17 기본 끔 (승우는 AI 로만 결재 · 코드 판정은 그림자 비교 기록만 · ⚙에서 켜야 켜짐)
  fastStop: true,                 // 🎯 손절선 근처면 1.5초마다 따로 감시
  bePlus: false,                  // ✋ v228.x 기본 끔 (연구실 회의: 증명 실패 · 그만해도 될 길 · ⚙ 에서 다시 켤 수 있음) · 🛟 정직한 본전선(BE+): 손절 매도가 실제로 밀리는 만큼 본전선을 올림 (그림자 짝 15건·앞뒤 모두 승률↑·수익 같거나↑일 때만, 아니면 예전 선)
  execPick: true,                 // 🧑‍💼🛡 v228.13 주문 방식 고르기: 승우(코드) 매수 바로·지정가·나눠 · 지훈 매도 손절 바로·익절 지정가 (끄면 예전 길)
  limitBuy: true,                 // 💱 실전 매수는 최우선 매도호가 지정가 먼저 (5초 안 안 사지면 시장가)
  sellFix: true,                  // 🏃 '더 들고 가기' 채점이 나쁘면 목표가·20분 점검에서 그냥 팖
  splitBuy: true,                 // ✂ 고득점(기준 +1.5) 매수는 70% 먼저, 10분 뒤 산 값 위면 30% 더
  strongExit: true,               // ⭐ 고득점 매수 매도 방식 자동 선택 (기본·90분·목표 없이 추적·점검 완화 중 기록상 가장 나은 것)
  exitPick: true,                 // 📐 모든 매수 매도 방식 자동 선택 (90분·목표 없이 추적·점검 완화·🏃 목표가에서 더 들고 가기 — 같은 후보 짝 차이가 2시간 묶음 30개·t ≥ 2.8·앞뒤 절반 모두 + 일 때만, 아니면 기본)
  rankGate: true,                 // 🎓 순위 실력 관문: 같은 회의 비교에서 못 맞히는 직원은 점수 발언권 정지·축소 (학습 공식이 아직일 때)
  scoreLearn: true,               // 📐 점수 공식 자동 학습 (규칙대로 팔았으면 수익으로 시험해서 확실히 나을 때만)
  analog: true,                   // 🔎 시완 비슷한 장면 찾기 (여러 코인 3일 5분봉 · 60분 뒤 채점으로 보정)
  scoreSize: true,                // 📊 점수별 크기: 회의 점수가 ⭐(기준 +1.5) 미만이면 절반 크기. ⭐ 가산점이 꺼져 있으면 ⭐도 절반 (크기 차이 없음)
  binance: true,                  // 🌏 바이낸스 선행: 바이낸스가 먼저 오르고 빗썸이 아직이면 바로 회의 (공개 시세, AI 0원)
  confirmEntry: false,            // ⏳ 확인 매수 (기본 끔: 결재처럼 보이는 대기 없이 바로 삼): 꼭대기 위험이 있으면 최대 3분 1분봉 확인 뒤 매수 (그림자 채점 · 손해면 자동 쉼)
  rescueBuy: 'auto',              // 🔍 구조 매수 (코드 · AI 0원): auto = 문턱 아래 후보를 문턱 아래끼리 맞춘 고정 규칙으로 판정해 그림자로 기록 → '살 만함' 후보의 규칙대로 팔았으면(비용 뺌) 평균이 증명되면(30묶음·8일·t 기준(못 넘은 확인마다 올림)·앞뒤 절반·같은 날 나머지 문턱 아래보다 나음도 t 기준·2번 연속) ⚡스캘핑 자동에서 회의 매수와 같은 절차로 삼 (1시간 2번 · 오토 모드 횟수·코인 그대로 · 나빠지면 자동 되돌림) / shadow = 기록만 / off = 안 함
  passBrake: 'auto',              // 🛑 통과 구간 브레이크 (📏 v169 · 코드 · AI 0원): auto = 하루 한 번 분위기마다 통과 구간(기준~+1.5) 후보를 '규칙대로 팔았으면'(비용 뺌) 날짜 평균으로 검사 → 8일↑·20묶음↑·평균 < 0·t ≤ −max(2, 날짜 기준)·바로 아래보다 낫지 않음이 2번 연속이면 그 분위기 기준 +0.5 (최대 +1 · 올리기만) · 올린 기준이 새 날짜로 + 가 2번 연속이면 −0.5 · ⭐ 두 번째 끄기 검사도 적용 / shadow = 계산·기록만 / off = 예전 기준
  grayZone: 'auto',               // 🌫 v171 회색 구간 (코드 · AI 0원): 실제 기준 바로 아래 0.3점 후보를 '샀다면'으로 기록 → auto = 분위기마다 8일↑·20묶음↑·평균 +·t ≥ 기준이 2번 연속이면 회의에 넣고 크기 ×0.5 (증명 풀리면 바로 닫음 · 증명 전엔 절대 안 삼) / shadow = 기록·계산만 / off = 기록도 안 함
  makerBuy: 'auto',               // 💱 v173 매수호가 대기 지정가 (코드 · AI 0원): 보통 회의 매수마다 "매수호가에 20·60초 걸었다면"을 그림자로 채점 → auto = 지금 방식보다 거래당 + 가 증명되면(8일↑·20묶음↑·t 기준·2번 연속) 실전 보통 회의 매수만 그 방식 (🎲 4개 중 1개는 지금 방식 · 풀리면 바로 되돌림 · 매도·손절·급한 매수엔 안 씀) / shadow = 채점만 / off = 기록도 안 함
  evGate: 'auto',                 // 🎯 v179 기대 수익 관문 (코드 · AI 0원): 점수 합계 대신 비용 뺀 기대 수익(능형 회귀 + 구간 보정 · 6시간마다 배움)을 그림자로 기록 → auto = 앞으로 걷기·실전 기록 8일↑·30묶음↑에서 평균 + · t 엄격 · 승률 ≥ 지금 기준 · 하루 거래 ≥ ×1.5 가 2번 연속이면 열림 (기대 ≥ 문턱이면 기준 아래도 회의 · 기준 넘어도 기대 < 0 이면 보류 · 첫 5일 ×0.5) / shadow = 기록·계산만 / off = 예전 기준만
  tourney: 'auto',                // 🏆 v180 알고리즘 토너먼트 (코드 · AI 0원): 🎯 기대 수익 · ⚖ 직원 가중 투표 · 🤝 합의 투표 · 🥇 상위 2개를 지금 기준과 날마다 앞으로 걸으며 겨룸 → auto = 8일↑·30묶음↑ · 하루 거래 ×1.5 · 승률 유지 · 엄격한 t · 2번 연속이면 그 방식으로 회의 후보 (🎯 이기면 관문에 맡김 · 첫 5일 ×0.5) / shadow = 표만 / off = 안 함
  scalpSplit: 'auto',             // ✂ v226.26 스캘핑 나눠 사기: 스캘핑 자동 매수(🎯·🐘·📢·🆕·📦·🚩 빼고)를 반 먼저 · 20분 안 눌렸다 버티면 나머지 반 → 한 번에와 그림자로 짝 비교 → 증명되면 실전 / on = 증명 없이 실전 / off = 한 번에 (기록 안 함)
  bigDca: 'auto',                 // 🐘 v187 큰 코인 나눠 사기: 🐘 길로 살 때 1차 50% · −d1 에서 25% · −d2 에서 25% (손절선 위만 · 합계 ≤ 한 번에 금액) 를 그림자로 짝 비교 → 증명되면 실전 / shadow = 기록만 / off = 안 함
  bigLane: 'auto',                // 🐘 v186 큰 코인 4시간 길: BTC·ETH·XRP·SOL (🐘 v190 + DOGE·ADA·TRX·LINK·AVAX·BCH·SUI · 11개) 4시간 보유 신호를 그림자로 기록·채점 → 8일↑ 증명되면 그 코인 신호에 바로 회의 (산 것만 4시간 계획 · 처음 5일 ×0.5) / shadow = 기록만 / off = 안 함
  fakeDropStop: 'on',            // 🪤 v196 종가 확인 손절 (📐 차트 자리로 산 보유만): 처음 손절선은 5분봉이 그 아래로 '마감'할 때만 팖 (꼬리만 빠지면 안 팖) + 비상 손절선 max(손절 − 0.5×(산 값−손절), 산 값×(1−손실 한도))은 닿자마자 · 본전 앞당김 +max(0.6R, 비용×2.5) · 시험(같은 자리 100번↑)에서 예전보다 못하면 자동으로 예전 / off = 예전 즉시 손절
  maxLossPct: null,              // 🛑 v196 한 번 손실 한도 %: 📐 자리 구조 손절(무효선)이 이보다 멀면 안 삼 ('손절이 너무 멀어 안 삼') · 주문 손절 폭도 이 위로 안 넓힘 · 비우면(null) 💪 매수 강도 따라감 (1.5/2.0/2.5)
  buyStrength: 'normal',         // 💪 v196 매수 강도: safe 🛡 신중(기대 0.15 · 손실 1.5 · 확신도 60 · 합의 5/6) / normal ⚖ 보통(0.08 · 2.0 · 50 · 5/6) / aggr 🔥 공격(0.03 · 2.5 · 45 · 4/6) · 🌵 3시간 매수 없으면 한 단계 자동 완화
  confGate: 'on',                // 🎚 v196 확신도 관문: 자동 매수에서 확신도(📐 기대·승률·세기 · 🤝 합의 · 🔍 다인 · 승우 · 📊 방향 · 0~100) < 문턱이면 안 삼 · 문턱 처음 60 · 채점 40줄↑ · 20줄마다 50~80 중 날짜 평균 최고(후보 30%↑ · 5일↑ · 확실히 나을 때만) / off = 보여만 줌
  chartScalp: 'on',              // 📐 v195 차트 단타: 5분봉 단타 자리 9가지(눌림·돌파 되돌림·지지·과매도·스퀴즈·깃발·VWAP·골든크로스·거래량 급증) + 나쁜 자리 감점 · 자리 1년 성적(비용 뺌)으로 후보·점수(📐 칸 −1.5~+3)·토론 바닥(기대 +0.15%↑)·성안 손절·목표 · 민재·시완 차트 ×1.5 · 뉴스·커뮤니티는 더하기만(큰 악재만 막음) / off = 예전 그대로
  chartFeat: 'auto',              // 📊 v190 차트 특징: 여러 봉(15분·1시간·4시간) 방향 · 자동 지지·저항을 회의 후보 줄에 기록 (그림자) → 칸마다 8일↑ 증명되면 점수 조정 (오름 맞음 +0.3 · 저항 근처 −0.3 · 지지 근처 +0.2) / shadow = 기록만 / off = 안 함
  cnBonus: 'auto',                // 🤝 v182 합의 가점: 분석 직원 5/6↑ 산다 · 합의 기대 + 면 합계 +0.3 (기준 바로 아래 후보) → 증명 전엔 그림자 기록만 · 8일↑ 증명되면 켬 (처음 5일 ×0.5) / shadow = 기록만 / off = 안 함
  vsV1: 1,                       // 🗳 v228.222 새로 설치한 폰은 옮기기(vsMigrate) 필요 없음
  voteSize: 'live',               // 🟢 v228.222 'live' 바로 실전(기본) · 🗳 v226.12 다수결 크기: 분석 직원 찬성 ≥5/6 ×1.15 (6/6 ×1.2) · ≤2/6 ×0.7 · 승우가 산 매수만 · 한도 안 / shadow = 기록만(기본) / auto = 증명되면 실제로 / off
  voteEsc: 'shadow',              // ⚖ v226.12 갈리면 AI로: 승우 코드 판정인데 표가 크게 갈리면 진짜 승우(AI)에게 / shadow = 기록만·AI 0원(기본) / auto = 증명되면 / off
  consensusSplit: 'auto',         // 🤝 v180 의견 갈림 조심 (덜 삼): 분석 직원 6명 의견이 크게 갈린(≥0.8) 후보가 나머지보다 여러 날 확실히 나쁘면 그 후보 크기 ×0.5 / shadow = 계산만 / off = 안 함
  hourGate: 'auto',               // 🕒 v173 시간대 성적 (코드 · AI 0원): 한국 시각 3시간 칸마다 회의가 살 후보의 '규칙대로 팔았으면' + 실제 거래 → auto = 어떤 칸이 여러 날 확실히 손해이고 다른 시간보다 나쁘면(8일↑·20묶음↑·t 기준·2번 연속) 그 시간엔 새 매수만 쉼 (회의·보유 감시·손절·매도는 그대로 · 근무 시간 설정과 따로) / shadow = 계산만 / off = 기록도 안 함
  burstOnce: true,                // 🔁 v171 같은 매수 몰림 한 번만: 재윤·민재(코드)·하준·헌재가 같은 5분 몰림으로 받은 + 점수는 가장 큰 한 명만 합계에 (직원 점수·성적표는 그대로) / false = 예전 합계
  simLow: 'auto',                 // 🎲 v172 ① 손절 위험 낮은 후보 우대 (코드 · AI 0원): 기준 바로 아래 · 흔들림 낮은 후보가 여러 날 + 로 증명되면 회의에 올림 (크기 ×0.5) · shadow = 기록만 · off
  scene2: 'auto',                 // 🎲 v172 ② 새 장면 찾기 (14일 · 시장 분위기): 순위를 맞힌다고 증명되면 점수판 장면 점수를 새 것으로 · shadow = 기록만 · off = 계산 안 함
  kimpLever: 'auto',              // 🌏 v175 김프 신호: 급등 코인 벌점 · 바이낸스 먼저 가점 (그림자 → 증명되면) · shadow = 기록만 · off
  macroOn: true,                  // 📅 v175 큰 경제 일정(FOMC·CPI) 30분 전~60분 뒤 새 매수 쉼 (보유·손절·매도는 그대로)
  macroList: '',                  // 📅 일정 고치기: 한 줄에 'YYYY-MM-DD HH:MM 이름' (한국 시간) · 비우면 기본 일정
  feeLearn: 'auto',               // 💸 v175 비용 문턱 학습 (거래 규모별 · 올리기만 · 증명되면) · shadow = 기록만 · off
  wideScan: true,                 // 🔭 v175 전체 코인 1단계 훑기 → 상위 30개만 깊게
  wideMinKRW: 3e8,                // 🔭 1단계 거래 규모 문턱 (하루 거래대금 · 원)
  combo15: 'auto',                // ✖ v175 잘 맞는 조합 ×1.5 (엄격한 증명 뒤 · 하루 3번 · 한도 안) · shadow = 기록만 · off
  simPick: 'auto',                // 🎲 v172 ③ 시완 추천 후보: 안 고른 코인보다 낫다고 증명되면 스캔마다 최대 2개를 회의 후보에 · shadow = 기록만 · off
  inspectPanel: 'off',            // 🔍 v228.103 기본 끔 (대표님 결정 · 💪 강한 코인·🎯 기대 수익 관문·🪝 추격 대기·🛡 리스크팀 규칙 공부와 겹침 · 다인은 📝 계획만 · ⚙에서 다시 켤 수 있음) · 🔍 감사관 다인 (코드 검사원 4명 · AI 0원): auto = 그림자로 기록 → 거부권이 증명되면 승우 결재 전에 감사하고(회의실이 살 후보 안에서 거부한 거래가 통과시킨 거래보다 나쁨 · 거부 20건·비교한 날 8일·t 기준·앞뒤 절반·2번 연속) 회의실 매수 중 '안 사기'만 막음 · 나빠지면 자동 되돌림 / shadow = 기록만 / off = 안 함
  research: 'on',                // 🔬 v201 수빈 전략 연구: 밤 하루 한 번 규칙 후보(AI 1번 · 300원 안) → 90일 5분봉 시험 → 그림자 30줄 → 증명되면 📐 자리 'rs:<n>' · off = 안 함 (채택된 규칙도 안 씀)
  chiefReport: true,              // 🧑‍💼 실장 일일 보고: 근무 시간 첫 틱에 하루 한 번 수빈이 숫자로 보고 (Sonnet 1번 · 제안은 글로만, 설정은 안 바꿈)
  fut5: true,                     // 📊 헌재 5분 선물 숫자 (바이낸스 선물 미결제약정 5·30분 · 시장가 매수÷매도 · 롱숏): 회의 후보만 1분 캐시 · 기록만 (헌재 점수·매매는 안 바뀜)
  mcap: true,                     // 📊 시총·유통량 (CoinGecko 6시간마다 · 공용 문 하나: 배경 요청 20초에 하나 · 429면 모두 쉼): 기록만 (매매는 안 바뀜)
  themeLane: 'auto',              // 🧩 테마 동반 상승 (영민 · 코드 · AI 0원): auto = 같은 테마 코인이 같이 오를 때 덜 오른 코인을 그림자로 기록 → 비용 빼고 증명되면(20묶음·8일·t 기준(못 넘은 확인마다 올림)·날짜 순 앞뒤 절반·2번 연속) ⚡스캘핑에서 바로 회의 (1시간 2번 · 하루 8번 · 직접 안 삼 · 나빠지면 그림자로) · shadow = 기록·채점만 · off = 끔
  newsCoinness: 'auto',          // ⚡ v226.35 코인니스 한글 속보 (75~90초 · 화면 켜졌을 때만): auto = 그림자로 기록·채점 → 코인니스만의 증명(📰 와 같은 관문)이 되면 새 호재 속보에 바로 회의 · 기찬 회의 기사에 넣음 / on = 기록만 (그림자 고정) / off = 안 받음
  newsWatch: true,                // 📰 뉴스 신호: 새 코인 기사를 먼저 기록만 → 호재 기사 30분 뒤 성적이 비용 빼고 증명되면(묶음 20개↑ · t ≥ 2) 새 호재 기사에 바로 회의 (⚡스캘핑 · 사는 건 회의가 정함)
  wideWatch: true,                // 📡 업비트·바이낸스 선행 감시를 호가 좁은(문턱 기준 이하) · 시간당 3천만 원↑ 코인까지 넓힘 (넓힌 통과 신호 15건↑ 평균 손해면 3일 예전 목록 · 끄면 예전대로)
  fastLane: true,                 // ⚡ 빠른 돌파: 박스 위로 막 넘고 거래대금 3배↑면 그림자로 기록 · 65분 뒤 채점이 비용 빼고 확실히 +면 ⚡스캘핑 자동에서 작게 바로 삼 (끄면 감시·기록 안 함 = 예전대로)
  upGate: true,                   // 🚧 업비트 선행 문턱: 회의 전에 시완이 늦은·꺾인·과열·노이즈·호가 나쁜 신호를 거름 (0원)
  review: true,                   // 📚 복기 회의: 새 거래 3개(또는 마지막 거래 뒤 2시간)마다 승우가 전체 누적 기록으로 직원 수칙을 고침 (Sonnet 1번)
  tradeReflect: false,            // 거래마다 교훈 한 줄 (예전 방식 · 복기 회의로 대체)
  reviewTalkCap: 300,             // 🗣 v171 매매 후 복기 대화: 손실 거래·놓친 급등마다 틀린 직원 + 맞은 직원 1명이 짧게 말하고 숫자 교훈 1개 (가장 싼 AI 1번 · 하루 이 원까지 · 하루 6번 · 0 = 끔). 교훈은 그림자 → 증명된 것만 도현·승우에게 한 줄
  strongFast: true,               // ⭐ 빠른 길: ⭐ 점수면 토론·도현 판정 생략 → 성안 계획·리스크 팀·승우 최종 (⭐ 검증 실패 시 같이 꺼짐)
  dipWait: false,                 // ⏳ 눌림 대기 작전 (성적표: 5번 승률 20%라 기본 끔). 돌파 대기는 그대로 · 🚀⑥ 'shadow' = 그림자 (dipShadow 가 끔이 아니면 false 도 그림자)
  dipShadow: true,                // 🚀⑥ 눌림 대기 그림자 (주문 없이 기록 → 증명되면 실전 ×0.5)
  restProbe: true,                // 🚀④ 쉼 맛보기 ×0.5
  deskEvLoose: true,              // 🚀⑤ 유진 기대 관문 비용 ×1.0 (본전·30분 청산 반영)
  waitKeep: true,                 // 🚀① 잠깐 막힘엔 대기 작전 유지
  waitGo: true,                   // 🟢 v228.x 👔 조건 닿으면 그냥 삼 (같은 코인 다른 작전은 산 뒤 정리 · 눌림 줄 닿으면 바로 · 다시 켜도 실전 이어 봄) · false = 예전 그대로
  dipGo: true,                    // 🟢 v228.x 회의·승우 눌림 대기 바로 실전 (평소 크기) · false = 예전 그대로 (그림자 → 증명 → ×0.5)
  brdBand: true,                  // 🚀⑧ 시장 폭 20~30% 유령 → 증명되면 기준 20%
  softGate: 'auto',               // 🟠 v228.43 시간대·경제 일정·김프 쉼이 유일한 이유면 ×0.5 로 삼 ('off' = 예전처럼 막음) · 종류마다 최근 20번 손해면 3일 막음
  drought: 'auto',                // 🏜 v228.43 가뭄 모드: 실전 2시간 매수 0 → 점수 기준 30분마다 −0.1 (최대 −0.3) · 최근 15번 손해면 3일 끔 ('off' = 끔)
  extraBuy: true,                 // ⭐ 1등을 사도 2등이 ⭐ 점수면 같은 기준으로 심사해 70% 크기로 하나 더
  reflectBatch: true,             // 📦 거래 뒤 교훈 쓰기를 Batch(반값, 몇 분 늦게)로
  reuseMin: 30,                   // ♻ 파생(헌재)·심리(영민) 분석을 같은 후보면 이 분 동안 재사용 (0이면 끔)
  sellMeet: true,                 // 📡 보유 감시 지훈: 스캘핑 보유 코인의 목표가·20분 점검·약한 신호 때 성안·태오·민호와 빠른 매도 회의
  protect: true,                  // 🛡 보호 장치: 연속 손실·코인별 손실·며칠 낙폭이면 신규 매수 쉼
  maxReview: 2,                   // 1순위가 떨어지면 점수 기준을 넘은 다음 순위도 같은 기준으로 심사 (최대 1~3개, 💸 기본 2)
  closeRound: false,              // 점수가 기준 바로 위(경계선)면 토론 한 판 더 (💸 기본 끔)
  waitEntry: true,                // "좋은데 지금은 비싸다" → 더 낮은 진입가를 기다렸다가 재확인
  probeBand: 10,                  // 확신이 기준보다 이만큼 이내로 낮으면 1/4 금액 맛보기 매수 (0=끔)
  debateRounds: 1,
  zenOff: true,                  // 📝 v229 늘 켬 (⚙ 칸 없앰 · 키만 남김) · 🧑‍⚖️ v191 도현 빼기 (다인이 거름): 토론 → 🔍 다인(증명 없이 거부권) → 리스크 팀 → 승우 (하루 ⚙ aceCap 번 · 넘으면 다인 확실만) → 성안 · 도현 AI 안 부름 / false = 예전 그대로 (토론 → 도현 → 리스크 팀 → 다인 → 승우)
  dainAi: false,                 // 📝 v228.20 다인 AI 계획: false = 코드 (AI 0원 · 성안 계산 + 토론 가격 제안으로 손절 좁히기·목표 낮추기만 · 매수 여부는 리스크 위원회·승우) / true = 예전 v229 AI 계획 (도현 모델 · 회의마다 비용)
  newsCal: 'auto',               // 📰 v228.46 뉴스 종류별 실제 영향 (코드 · AI 0원): 'auto' 그림자로 기록 → 뉴스 후보 30↑ · 회의 1등 xr 차이 t>1 이면 기찬 점수 몫을 종류별로 ×0.5~1.5 (부호 그대로 · 해킹·유의는 안 좋게) · 뉴스 매수 20번 합 < 0 이고 원래보다 못하면 3일 되돌림 · 'shadow' 기록만 · 'off' 끔 (newscat.js)
  wgtKeep: 'auto',               // ⚖️ v228.92 직원 무게 합계 유지 + 최소 ×0.8 + ⏱ 스캘핑 30분 채점 (대표님 결정 · 바로 실전): 'auto' 실전 + 바꾼 뒤 회의 거래 20건↑ 전 40건보다 나쁘고 t<−1 이면 3일 예전 방식 · 'on' 되돌림 없음 · 'off' 예전
  learnMore: 'auto',             // 📐 v228.92 학습 공식 다른 직원에게도 (재윤·헌재·하준 · 민재 학습 공식과 같은 방법): 'auto' 그림자 → 시험 → 새 회의 확인 → 실전 · 'on' 시험 통과하면 바로 · 'off' 기본 규칙
  gridGuard: 'auto',             // 🛠 v228.106 그리드 손해 줄이기: 'auto' 그림자(그리드 거래에 '미뤘을 것' 표시) → 증명 → 실전(1분·3분 내림·호가 넓으면 그 1분 안 삼) → 실전 20건 예전보다 나쁘면 3일 되돌림 · 'shadow' 기록만 · 'off' 예전 그대로
  ggV1: 1,                       // 🛠 v228.106 새로 설치한 폰은 옮기기(ggMigrate) 필요 없음
  meetUnblock: 'auto',           // 🚪 v228.97 회의 막힘 풀기 (대표님: 바로 실전): 'auto' 약한 장에서 💪 혼자 강한 코인만 시장 하락분 빼고 회의 전 점검 · 위험 회피 장 기준 2→1.5 (강한 코인만) · 풀어서 산 거래 20건↑ 더 나쁘면 3일 예전 방식 · 'on' 되돌림 없음 · 'off' 예전 그대로
  lmV1: 1,                       // 🏛 v228.103 새로 설치한 폰은 옮기기(lmMigrate) 필요 없음
  ubV1: 1,                       // 🚪 v228.97 새로 설치한 폰은 옮기기(ubMigrate) 필요 없음
  wkV1: 1,                       // ⚖️📐 v228.92 새로 설치한 폰은 옮기기(wkMigrate) 필요 없음
  barLow: 'auto',                // 📉 v228.98 기준 점수 반만 내리기 (대표님 결정 · 바로 실전): 'auto' 0.75·1.25·1.75 + 낮춘 기준으로 산 회의 거래 20건↑ 전 40건보다 나쁘고 t<−1 이면 3일 예전 기준 · 'on' 되돌림 없음 · 'off' 예전 1·1.5·2
  blV1: 1,                       // 📉 v228.98 새로 설치한 폰은 옮기기(blMigrate) 필요 없음
  regimeW: 'auto',               // 🧭 v228.46 시장 상황별 직원 가중치 (코드 · AI 0원): 추세장·횡보장·급변장마다 직원 점수↔결과 상관으로 무게 ×0.5~1.5 · 'auto' 그림자 → 40줄↑ · t>1 이면 실전 · 회의 매수 20번 합 < 0 이고 지금보다 못하면 3일 되돌림 · 'shadow' 기록만 · 'off' 끔 (regime.js)
  dainHk: 'shadow',             // 📝 v228.39 다인 계획 Haiku 깊게: 'shadow' 실전은 코드 · Haiku 계획은 뒤에서 기록만 (하루 1,000원) → 20쌍↑ 평균 더 높고 55%↑ 이기면 실전 전환 (15번 합이 코드보다 못하면 3일 되돌림) · 'on' 늘 Haiku · 'off' 끔 · dainAi===true 면 dainAi 가 이김 (dainhk.js)
  dainMix: 'auto',              // 🤝 v228.102 다인 코드+하이쿠 같이 쓰기: 'auto' 그림자(코드·Haiku 계획이 비슷하면 중간값 · 다르면 Haiku 한 번 더 정리 · 기록·채점) → 20쌍↑ 평균 더 높고 55%↑ 이기고 t > 1 · 앞뒤 절반 + · 🧮 심판 → 실전 (15번 합이 예전 계획 그림자보다 못하면 3일 쉼) · 'shadow' 기록만 · 'off' 예전 그대로 · dainHk 'off' 면 안 씀 (dainmix.js)
  dmV1: 1,                       // 🤝 v228.102 새로 설치한 폰은 옮기기(dmMigrate) 필요 없음
  mixRe: 'live',                // ✅ v228.106 기본 'live' 바로 실전 (세 직원 증명 없이 · 짝 12번↑ 평균 −·t < −1 이면 그 직원만 연습 + 3일 쉼 → 그 뒤 증명돼야 실전) · 🤝 v228.100 코드+하이쿠 합의·재정리 (mixA 위에 · 민재·재윤·헌재): 같은 쪽이면 지금 점수 × (1 + 최대 0.25) · 엇갈리면 Haiku 한 번 더 (직원마다 한 요청 · 20초 · 실패 → 지금 점수) · 'auto' 🧪 기록 → 짝 회의 30번↑·평균 +·t > 1.5·앞뒤 절반 + → 🧮 심판 → 실전 (20번↑ 평균 −·t < −1 이면 3일 지금 점수) · 'shadow' 기록만 · 'off' 예전 그대로 · 🤝 해석 하루 1,500원을 같이 씀 (mixre.js)
  mrV1: 1,                       // 🤝 v228.100 새로 설치한 폰은 옮기기(mrMigrate) 필요 없음
  mrV2: 1,                       // ✅ v228.106 새로 설치한 폰은 옮기기(mr2Migrate) 필요 없음 (기본이 이미 'live')
  mixA: 'auto',                 // 🤝 v228.84 민재·재윤·헌재 코드+Haiku 해석 (코드가 계산 → Haiku 깊게가 해석): 'auto' 🧪 연습(기록만) → 직원마다 짝 회의 30번↑·평균 +·t > 1.5·앞뒤 절반 + 면 실전 (20번↑ 평균 −·t < −1 이면 3일 코드) · 'shadow' 연습만 · 'off' 끔 · 하루 1,500원 (mixa.js)
  strongPick: 'auto',           // 💪 v228.91 회의 AI 자리를 혼자 강한 순서로: 'auto' 그림자 → 30건↑·3일↑·평균 +·t > 1.5·앞뒤 절반 +·지금 순서 평균 이상이면 실전 (20건↑ 평균 −·t < −1 → 3일 예전) · 'off' 늘 예전 (그림자 기록만) · 'on' 바로 실전
  deskStrong: 'auto',           // 💪 v228.91 유진 'BTC 5분 약함'에 막힌 혼자 강한 코인 완화: 'auto' 그림자 → 같은 증명 (유진 실제 평균 이상) → 실전 · 'off' · 'on'
  resistSoft: 'auto',           // 🧱 v228.89 '바로 위 저항' 기준 연습: 'auto' 그림자(가깝고 단단한 저항만 막는다면?) → 30건↑·3일↑·평균 +·t > 1.5·앞뒤 절반 +·산 거래 평균 이상이면 실전 (완화로 산 거래 20건↑ 평균 −·t < −1 이면 3일 예전 규칙) · 'off' 예전 규칙 · 'on' 늘 실전 (rsoft.js)
  riskLearn: 'auto',            // 🛡 v228.99 리스크팀 규칙 공부: 'auto' 규칙 하나로만 막은 관망 후보를 채점 → 판단 규칙(체결 매도 쏠림·하락 추세)만 30건↑·3일↑·코인 8↑·평균 +·t > 1.5·앞뒤 절반 +·실제 매수 평균 이상·🧮 심판이면 그 규칙 걸림 → 아슬 (약해진 채 산 거래 20건↑ 평균 −·t < −1 이면 3일 예전 규칙) · 'shadow' 성적만 · 'off' 예전 그대로 · 안전 규칙은 절대 안 풂 (risklearn.js)
  rlV1: 1,                       // 🛡 v228.99 새로 설치한 폰은 옮기기(rlMigrate) 필요 없음
  moreBuys: 'auto',             // 🛒 v228.106 매수 횟수 늘리기 (대표님 결정 'A' · 크기 그대로): 'auto' 막는 곳 4개(💸 회의 전 점검 · 📝 다인 관망 근거 없음 · 🎯 유진 BTC 5분 · 🎯 유진 기대 수익)를 막은 후보 채점 → 단계마다 25건↑·3일↑·코인 6↑·평균 +·t > 1.3·앞뒤 절반 +·🧮 심판이면 그 단계 실전 (최대 3단계 · 단계로 산 거래 15건↑ 평균 −·t < −1 이면 한 단계 내림 3일) · 'shadow' 기록만 · 'off' 예전 그대로
  mbV1: 1,                       // 🛒 v228.106 새로 설치한 폰은 옮기기(mbMigrate) 필요 없음
  aceMore: 'live',              // 👔 v228.111 승우 매수 늘리기 6가지 (대표님 승인): 'live' 저항만 이유인 관망 약함 ×0.5·강함 15분 조건 주문 ×0.5 · 🤏 작게 사기 ×0.3 · 확신 조금 모자람 ×0.25 · 숫자 없는 관망 다시 묻기(하루 6번) · 2등도 ×0.5 (하루 15건 · 항목마다·전체 손해면 3일 연습) · 'shadow' 기록·채점만 · 'off' 예전 그대로
  amV1: 1,                       // 👔 v228.111 새로 설치한 폰은 옮기기(amMigrate) 필요 없음
  dupWait: 'live',              // ⏳⏳ v228.137 같은 코인 작전 겹치면 ×1.5 (대표님 결정): 'live' 살아 있는 ⏳ 작전이 있는데 3분 넘게 뒤 다른 회의가 또 작전 → 그 작전이 사면 ×1.5 (한 코인 한도·한 번 손실 한도·하루 손실·현금·다른 키우기와 합쳐 ×1.5 안) · 최근 10건(5건↑) 합 < 0 이면 3일 쉼 · 'off' 예전 그대로 (새 작전이 덮음 · ×1)
  meetFloor: 'live',            // 🛎 v228.x 회의 매수 바닥 (대표님: 관망만 하고 안 삼): 'live' 근무 중 회의 길이 90분 못 사면 조심 관문에만 걸린 승우 사자 후보 1개를 ×0.3 (막는 관문 그대로 · 45분 1번 · 하루 8번 · 최근 8건 합 < −1.5% 면 하루 쉼 · 오늘 손실 ≥ 자산 0.3% 면 그만) · 'off' 예전 그대로
  mfV1: 1,                       // 🛎 v228.x 새로 설치한 폰은 옮기기(mfMigrate) 필요 없음
  tideBar: 'live',              // 🌊 v228.x 상승장 회의 기준 완화 (대표님 결정): 'live' BTC 15분 > +0.3% · 오른 코인 ≥ 60% · 가운데값 > +0.2% (BTC 60분 > +2.5%·15분 > +1.5% 급등·급락·브레이커면 안 켬) → 회의 기준 −0.5 · 이걸로만 넘어 산 것 ×0.5 · 최근 15건(8건↑) 합 < −1.5% 면 3일 끔 · 'off' 예전 그대로
  tdV1: 1,                       // 🌊 v228.x 새로 설치한 폰은 옮기기(tdMigrate) 필요 없음
  strongBuy: 'live',            // 💪 v228.x 압도적 합의 매수 (대표님 결정): 'live' 토론 전 표 사요 ≥ 4 · 안 사요 ≤ 1 · 점수 ≥ 4.0 이면 다인 관망·승우 관망이어도 조심 관문만 넘겨 ×1 (손절 멂·공지·BTC 급락·호가 넓음은 관망 · 막는 관문 그대로 · 최근 10건 합 < 0 이면 3일 쉼) · 'off' 예전 그대로
  baseBySize: 'live',           // 🤝 v228.x 합의 바탕 크기별 (대표님 결정): 'live' 바탕(최근 30일 평균 결과)을 대형 · 그 외 따로 (20줄 모자라면 전체 바탕 절반) · 'off' 예전 그대로 (바탕 하나)
  s4V1: 1,                       // 💪 v228.x 새로 설치한 폰은 옮기기(s4Migrate) 필요 없음
  baseBySrc: 'live',            // 🔓 v228.x 합의 바탕 출처별 (대표님 결정 1): 'live' 바탕을 후보가 들어온 자리 출처(보통·🎯 유진·💪 강한·⏳ 시완·🚪·📉·🪑 바꾼 자리)별 30일 결과로 (출처 줄 20개↑ · 모자라면 크기별 → 절반) · 'off' 크기별 그대로
  hideBase: 'live',             // 🔓 v228.x 승우·도현·다인 AI 에게는 바탕을 숨김 (대표님 결정 2): 'live' '🤝 합의 몫 +0.20 (사요 4/7)' 처럼 직원 몫 합(+ 🏅 가산)만 · 코드 관문은 그대로 전체 기대 · 'off' 예전 줄 (바탕 포함 기대)
  wMeet: 'scout',               // 🚩 v228.x 'scout' 정찰 실전 (기본 · 증명 전 ×0.3 · 실전 거래로 증명되면 ×0.5·×1) · 🔓 v228.x B1 ⚖ 가중 회의 점수: 'auto' 그림자 → 증명(15건↑ 평균+ t>1 · 또는 48시간 10건↑ 평균+)되면 실전 구제 매수 (×1·×0.5·×0.3) · 'shadow' 기록만 · 'off' 끔
  oppCost: 'scout',             // 🚩 v228.x 'scout' 정찰 실전 (기본 · 증명 전 ×0.3 · 실전 거래로 증명되면 ×0.5·×1) · 🔓 v228.x B2 ⏱ 기회비용: 'auto' 회의 길 매수 없이 60분마다 정찰 문턱 −0.025 (바닥 0.38) · 증명되면 실전 (승우 한 줄) · 'shadow' · 'off'
  scalpCrit: 'scout',           // 🚩 v228.x 'scout' 정찰 실전 (기본 · 증명 전 ×0.3 · 실전 거래로 증명되면 ×0.5·×1) · 🔓 v228.x B3 ⚡ 스캘핑 기준: 'auto' 확신도 📊 칸을 1·5분 짧은 칸으로 · 승우 자료 하루 VaR 뺌 (증명되면 실전) · 'shadow' · 'off'
  candFix: 'live',              // 🔎 v228.x 후보 고르기 고침 (대표님 결정 1 · 실전): 'live' 고친 순위로 바로 (돌파 가점은 3일 돌파 성적 + 일 때만 · 이미 오른 코인 감점) · 같은 스캔 '고친 쪽만 − 예전 쪽만' 30분 비교는 계속 · 최근 40스캔(20↑) − 면 그림자로 · 'auto' 그림자 → 증명되면 실전 · 'shadow' 기록만 · 'off' 끔
  shakeGate: 'live',            // 🚧 v228.x 흔들림 거르기 (대표님 결정 1): 'live' 시완 20분 안 흔들림 손절 확률 ≥ 35% 회의 후보는 토론·승우 안 부르고 다음 후보 (💪 압도적 합의 · 🪑 증명된 출처 자리 · 사요 5↑ 빼고) · 35%↑ 칸 최근 100건(40↑) 실제 < 30% 면 3일 쉼 · 'off' 예전대로
  sceneEv: 'auto',              // 📈 v228.x 장면 기대 수익 예측 (대표님 결정 2): 'auto' 그림자 → 예측 4칸 순서 맞고 맨 위 칸 + · 40건↑ · t>1 (또는 48시간 25건↑) 면 실전 (승률 대신 장면 신호) · 맨 위 칸 최근 40건 − 면 그림자 · 'shadow' 기록만 · 'off' 끔
  swV1: 1,                       // 🎲 v228.x 새로 설치한 폰은 옮기기(swMigrate) 필요 없음
  famFast: 'live',              // 🎯 v228.x 유진 신호 종류 빨리 실전 (대표님 결정 2): 'live' 15묶음↑ · 코인 4개↑ · 평균>0 · t>1 이면 실전 (예전 60묶음·8개·t>2 로 이미 실전인 종류는 그대로) · 이렇게 연 종류는 최근 15번(8번↑) 합 < 0 이면 3일 그림자 · 'off' 예전 기준만
  tkTgSl: 'live',               // 🎯 v228.x 유진 기술 길 목표 ≥ 손절 (대표님 결정 3): 'live' 목표 < 손절이면 손절을 max(목표, 왕복×2, 0.5%) 로 좁힘 (원래보다 좁을 때만) · 안 되면 '🎯 목표<손절 건너뜀' · 'off' 예전대로
  bbV1: 1,                       // 🚩 v228.x 새로 설치한 폰은 옮기기(bbMigrate) 필요 없음
  sceneGuard: 'live',           // 🛡 v228.x 시완 장면 예측 거꾸로 구간 막기: 'live' 채점 칸(10건↑)의 실제 평균 < 0 또는 실제 승률 < 예측 − 15%p 면 그 칸 예측은 점수·순위·크기를 안 올림 · AI 자료엔 '장면 예측 이 구간 안 맞음' · 'off' 예전대로
  scoutExit: 'live',            // 🔓 v228.x B4 🚩 정찰 청산: 'live' ×0.3·×0.5 구제 매수 → 최대 25분 · 손절 0.5~0.8% · +0.4% 본전 · 'off' 보통 청산
  abV1: 1,                       // 🔓 v228.x 새로 설치한 폰은 옮기기(abMigrate) 필요 없음
  wFloor: 'live',               // ⚖ v228.x 직원 무게 바닥 (대표님 결정 · 바로 실전): 'live' 점수판 합계에 쓰는 직원 무게가 wFloorX 아래면 그 값으로 (저장된 학습 그대로 · 바닥 덕분에 산 거래 최근 10건(5건↑) 합 < 0 → 3일 쉼) · 'off' 예전 무게
  wFloorX: 0.7,                 // ⚖ v228.x 무게 바닥 값 (0.3~1)
  devil: 'live',                // 🗣 v228.x 승우 관망 때 사는 쪽 의견 한 번 더 (대표님 결정 · 바로 실전): 'live' 점수 ≥ 기준 − 1 · HARD 위험 없음 · 한 회의 1번 · 하루 30번 → Haiku 근거 → 승우 다시 · 사면 ×0.5 (최근 10건(5건↑) 합 < 0 → 3일 쉼) · 'off' 끔
  dangol: 'live',               // 🎯 v228.x 유진 단골 10 (대표님 결정): 'live' 매일 30일 결과(n 15↑ · 평균 +)로 단골 10개 → 신호 나면 회의 앞으로 · 코인 맞춤 손절·눌림 (크기 그대로 · 다른 코인 그대로 · 손해면 3일 쉼) · 'off' 예전 그대로
  dgV1: 1,                       // 🎯 v228.x 새로 설치한 폰은 옮기기(dgMigrate) 필요 없음
  upShadow: 'on',               // 🏯 v228.x 업비트 그림자 (대표님 결정 · 키 없이): 'on' 빗썸 실제 체결마다 업비트 호가 한 번 → 같은 거래를 업비트에서 했다면 (주문 없음 · 기록만) · 'off' 안 봄
  upFeePct: 0.05,               // 🏯 v228.x 업비트 수수료 % (한쪽 · 0~1)
  upV1: 1,                       // 🏯 v228.x 새로 설치한 폰은 옮기기(upMigrate) 필요 없음
  scoreCenter: 'live',          // ⚖ v228.x 직원 점수 영점 (대표님 결정 4): 'live' 직원(AI·코드)마다 최근 3일 점수 평균을 빼고 ±2 로 잘라 점수판 합계에 (기록·지시문·EV 는 원래 점수 · 영점 덕분에만 산 거래 최근 10건(5건↑) 합 < 0 → 3일 쉼) · 'off' 예전 합계
  sigCand: 'live',              // 🎯 v228.x 신호 후보 (대표님 결정 5): 'live' 회의 후보 10 중 최대 4자리를 10분 안 유진 신호·🔥·스퀴즈·눌림 코인에게 (있을 때만 · 기존 거르기 그대로 · 신호 후보 30분 최근 60줄(30↑) 평균 < 다른 후보 − 0.1%p → 3일 쉼) · 'off' 예전 후보
  clV1: 1,                       // 🔎⚖🎯 v228.x 새로 설치한 폰은 옮기기(clMigrate) 필요 없음
  meetTwo: 'live',              // 👯 v228.x 한 회의에서 2개 사기 (대표님 결정 '26 ㄱ'): 'live' 1번째 매수 뒤 같은 회의에서 승우가 통과시킨 다른 코인(다른 테마 · 테마 모르면 30분 상관 < 0.7)을 ×0.5 로 하나 더 (모든 관문 그대로 · 하루 12번 · 최근 15건(8건↑) 합 < −1.5% → 3일 쉼) · 'off' 예전 그대로
  mtV1: 1,                       // 👯 v228.x 새로 설치한 폰은 옮기기(mtMigrate) 필요 없음
  wfV1: 1,                      // ⚖🗣 v228.x 새로 설치한 폰은 옮기기(wfMigrate) 필요 없음
  aceAggr: 'live',              // 🔥🪙 v228.x 승우 공격 성향 (대표님 결정 '1,2'): 'live' 승우 지시문에 '관망도 비용 · 비용 뺀 기대 수익 + 면 산다 · 애매하면 작게' + 확신 기준 50 · 관망인데 위험 신호 코드가 없고 HARD 막음 없고 기대 수익 + 면 작게 사기 ×0.3 · 'off' 예전 지시문 · 기준 60
  agV1: 1,                      // 🔥 v228.x 새로 설치한 폰은 옮기기(agMigrate) 필요 없음
  aceMiss: 'live',              // 🧪 v228.x 승우 지난 실수 (대표님 결정 17): 'live' 승우 결재 자료 끝에 최근 3일 관망 중 30분 비용 뺀 +1%↑ 2줄 · −1%↓ 1줄 (채점 끝난 줄만 · 10분 기억) · 'off' 없음
  aceTune: 'live',              // 📈 v228.x 승우 확신도 자동 (대표님 결정 20): 'live' 하루 한 번 09시 뒤 첫 회의 · 산 것 20줄 평균 < −0.10% → 확신 기준 +5 (최대 60) · 관망 40줄 평균 > +0.10% 이고 산 것보다 높으면 −5 (최소 45) · 🔥 끄면 안 함·되돌림 · 'off' 안 함
  alV1: 1,                      // 🧪📈 v228.x 새로 설치한 폰은 옮기기(alMigrate) 필요 없음
  scoreBonus: 'live',           // 🏅 v228.x 압도적 점수 가산점 (대표님 결정 1·2): 'live' 점수 3.5↑ 합의 기대 +0.30 · 3↑ +0.20 (점수대 실측 15줄↑면 clamp(점수대 평균 − 전체, 0, 0.40)) · 가산 덕 매수 15건(8건↑) 합 < −1.5% → 3일 쉼 · 'off' 예전 그대로
  sbV1: 1,                       // 🏅 v228.x 새로 설치한 폰은 옮기기(sbMigrate) 필요 없음
  dwV1: 1,                       // ⏳⏳ v228.137 새로 설치한 폰은 옮기기(dwMigrate) 필요 없음
  dainSoft: 'live',             // 👔 v228.x ① 다인 약한 관망 ×0.5 (대표님 결정): 'live' 다인 관망 이유가 짧은 흐름(1분 매도 우세·거래량 조금 부족·확신 조금 모자람)뿐이면 리스크 위원회·승우에게 · 사면 ×0.5 (최근 10건(5건↑) 합 < 0 이면 3일 쉼) · 'off' 예전 그대로
  waitReal: 'live',             // 👔 v228.x ② 작전 현실화: 'live' '넘으면 사' 돌파 작전 가격이 보통 30분 움직임보다 멀면 지금 값 + 0.8×움직임으로 당김 (손익 비율 1.2↑ · 최근 15건(5건↑) 합 < 0 이면 3일 원래 규칙) · 'off' 예전 그대로
  yjSeat: 'live',               // 👔 v228.x ③ 유진 신호 코인 회의 자리: 'live' 10분 안 🎯 유진 신호·🔥 집중 코인에게 가장 약한 AI 자리 1~2개 (자리 수 그대로) · 'off' 예전 그대로
  m3V1: 1,                       // 👔 v228.x 새로 설치한 폰은 옮기기(m3Migrate) 필요 없음
  seatSwap: 'live',             // 🪑 v228.x 보통 AI 자리 → 증명된 출처로 (대표님 결정 1): 'live' 회의마다 보통 자리를 60분 뒤 성적이 보통보다 0.15%p↑ 나은 출처(🎯 유진 신호·💪 강한 코인·⏳ 시완 장면 · n 30↑)의 후보로 바꿈 (자리 수·AI 비용 그대로 · 보통 자리 1개 남김 · 🎯 유진 신호 자리 1~2개 한도 없앰 · 바꾼 자리 최근 40건(20건↑)이 보통보다 나쁘면 3일 끔) · 'off' 예전 그대로
  sqV1: 1,                       // 🪑 v228.x 새로 설치한 폰은 옮기기(sqMigrate) 필요 없음
  beOffV1: 1,                    // ✋ v228.x 새로 설치한 폰은 옮기기(beOffMigrate) 필요 없음 (기본이 이미 끔)
  ipV2: 1,                       // 🔍 v228.103 새로 설치한 폰은 옮기기(ipMigrate) 필요 없음 (기본이 이미 끔)
  stfPlan: 'on',                // 🧠 v228.76 1층 직원 모델 (대표님 결정): 'on' 토론(강혁·동헌)·리스크(태오·민호·서진) Haiku 보통 (⚡ v228.87 medium · ⏱ v228.85 8000 · 토론 40초 · 태오·민호 30초 · 서진 40초+20초 한 번) · 기찬·영민 Haiku 보통 · 하준·민재·헌재·재윤 코드 (AI 0원) · 묶음마다 20건↑ 결과가 전보다 나쁘면(t < −1) 그 묶음만 3일 깊게 (v228.86 설정) (stf.js) · 'off' 예전 모델
  aceOnly: 'hk',                 // 👔 v228.208 승우 하이쿠로만: 'hk' 점수와 상관없이 Haiku | 'mix' 1.5점 이상은 Sonnet (예전 · acefab.js)
  aceFab: 'off',                 // 💸 v228.203 승우 손해면 Fable 3일: 'off' 안 돌아감 (비용 줄이기) | 'on' 예전처럼 (acefab.js)
  aceHk: 'on',                  // 👔 v228.46 승우 Haiku 결재 → 🔀 v228.79 섞어 쓰기: 'on' 코드 점수 < 1.5 Haiku 매우 깊게(xhigh · v228.87) · ≥ 1.5 Sonnet 5.6 보통(medium) · 결재 실전 최근 10건 합 < 0 이고 Fable 평균보다 나쁘면 3일 Fable (acehk.js) · 'off' 설정 모델(agentModels.ACE) + 점수별 깊이
  aceCond: 'auto',              // ⏳ v228.67 승우 조건부 승인: 'auto' 바로 실전 ×0.5 (v228.221 · 실전 최근 20건 합 < 0 이면 3일 그림자) · 'shadow' 기록만 · 'off' 끔 (acecond.js)
  aceFlow: 'on',                // 📊 v228.67 승우 자료 맨 앞 체결 힘 묶음 (≤400자 · AI 0원): 'on' (켠 뒤 승인 실전 20건 합 < 0 이고 전보다 나쁘면 3일 뺌) · 'off' (aceflow.js)
  aceNote: 'auto',              // 📝 v228.67 놓친 수익 오답노트: 'auto' A/B(짝수 회의만 노트) → 회의 40번씩 증명되면 모든 회의 (나빠지면 3일 쉼) · 'off' (acenote.js)
  tmMode: 'shadow',             // ⏳ v228.45 타임머신 (tmgate.js · AI 0원): 'shadow' 매수 직전 1000번 굴려 기록만 → 실제 거래 40개↑로 증명되면 저절로 실전 (기대 −0.15%↓ 안 삼 · 0 아래 ×0.5 · 안 산 후보가 더 나으면 되돌림) · 'act' 늘 실전 · 'off' 끔
  jhTm: 'auto',                // ⏳ v228.48 지훈 팔기 전 타임머신 (jhtm.js · AI 0원): 'auto' 매도 회의 직전 15분 1,000번 굴려 그림자 제안 → 지금 모드 채점 40개↑ 평균 이득 > 0 · t > 1 이면 실전 (기대 +0.1%↑ 회의 안 엶 · −0.15%↓ 손절선 올림) · 'shadow' 기록만 · 'off' 끔
  inspTerr: true,                // ⛔ v228.16 다인 입뺀은 형편없는 코인만 (inspterr.js): 숫자로 본 심한 위험 2개↑·유의 종목만 회의를 끝냄 · 나머지 '안 사기'는 ⚠ 경고 (회의 계속 · 사면 ×0.5) / false = 예전처럼 다인 판정대로 막음
  dainPass: 'live',             // 🏅 v228.175 고득점 다인 통과 (dainpass.js): 점수 3.0↑ 후보는 다인 관망이어도 심각한 이유(유의·형편없음·확신 70↑ 단단한 위험)가 아니면 리스크 위원회·승우로 (사면 ×0.5) · 최근 15건(8건↑) 합 < 0 → 3일 쉼 / 'off' 예전 그대로
  yjContra: 'auto',            // 🎯 v228.178 유진 반박 점수 (yjcontra.js): 유진 코드 매수 직전 반박 이유 수 → ×1·×0.75·×0.5·안 삼 · 'auto' 먼저 연습(기록만) → 30건·5일·t>1.5·고르는 힘 + 이면 실전 · 최근 20건 나쁘면 3일 연습 / 'shadow' 기록만 / 'off' 예전 그대로
  inspTerrCap: 25,               // ⛔ v228.16 다인 입뺀 비율 한도 % (최근 50개 · 넘으면 위험 3개↑·유의만 막음 · 5~100)
  aceCapV: 1,                    // 🧑‍⚖️ v228.229 새로 설치한 폰은 한도 옮기기(aceCap200) 필요 없음
  aceCap: 200,                   // 🧑‍⚖️ v226.33 승우 하루 결재 한도 (정수 20~200 · 예전 40 → 80 · 🔓 v228.x A안 2: 160 · 대기 작전 결재는 따로 셈 · zenoff.js aceCapOf)
  odReuse: false,                // ♻ v228.20 20분 안 같은 코인 지난 결론 재사용 (토론 생략): 기본 끔 (대표님 요청 · 켜면 AI 아낌)
  openDebate: true,              // 🗣 v188 토론 항상 열기: 분석 직원은 분석·합의만 → 점수 관문(기준·🛑·🎯·🏆·🌫·🎲·🤝)은 참고만 · 합의+점수 순위 앞 3개를 토론 → 도현 → 리스크 팀 → 다인 → 승우 (통과하면 멈춤 · 크기 ×1 · ♻ 20분 같은 코인 재사용) / false = 예전 점수 관문
  yearTest: true,               // 📈 v189 1년 시험: 15분봉 1년·5분봉 90일을 천천히 받아 (빗썸 공개 봉 · 폰 'ptc' DB · 백업 안 함) 시완 비슷한 장면 1년 시험(도현 참고 한 줄) · 🔬 부검 규칙 이중 시험 · 🔭 미래 엿보기 검사 / false = 안 받고 안 씀
  debateNumeric: true,            // 🗣 숫자 토론: 강혁·동헌이 서로 안 보고 한 번씩 · 숫자표·분석 직원 결과만 보고 숫자 근거 → 코드 검산(✅·❌·⚪) · 도현은 ✅만 (끄면 예전 토론)
  analysisEveryMin: 45,
  aiDailyBudgetKRW: 10000,
  stockMock: true,                // 📈 v228.172 주식 모의매매 (야후 일봉 · 모의만 · 끄면 장부를 그대로 둠 · stockmock.js) · 📈 v228.173 v1.0 30:50:20
  stockMockCapUSD: 10000,         // 📈 v228.172 주식 모의 시작 돈 (달러 · 첫 입금 · 아직 한 번도 안 샀고 다른 입금이 없을 때만 바뀜)
  stockSwingMode: 'nvdl',         // 📈 v228.173 🎯 스윙 종목: 'nvdl' NVDL 100% (기본) · 'half' NVDL/TSLL 반반 (둘 다 SPXL 200일선만 봄)
  stockLockMode: 'auto',          // 📈 v228.173 🔒 수익 확정 (레버리지 ≥ 80% → 70% 까지 VOO 로): 'auto' 다음 개장에 자동 (모의 기본) · 'manual' 알림 + 카드 '수익 확정 실행'
  stockDcaDay: 1,                 // 📈 v228.173 🔁 자동 적립 날 (1~28 · 그날 뒤 첫 마감 확인에 한 번)
  stockDcaUSD: 0,                 // 📈 v228.173 🔁 자동 적립 금액 (달러 · 0 = 끔 · 기본 끔) · 수동 입금은 카드 '💵 입금 기록' (stockDeps)
  stockHaltCore: false,           // 📈 v228.173 🚨 본진만 현금 (카드 단추 · 모의) · stockHaltSwing 스윙만 · stockMockHalt 전부 (v228.174 레버리지만 · VOO 금고는 그대로)
  stockHaltSwing: false,
  stockLive: false,               // 🔑 v228.174 토스 실전 (기본 꺼짐 · 카드 '실전 켜기' 두 번 + 토스 확인 ✅ + 장부 맞춤 · 서버 앱만 주문 · 끄면 바로 모의 + 이 앱 열린 주문 취소)
  stockLiveDeps: [],              // 🔑 v228.174 실전 입금 기록 (카드 '이번 달 적립 $' · 현금 변화로 짐작 안 함 · 배당·판 돈은 입금 아님)
  stockLiveDcaUSD: 0,             // 🔑 v228.174 실전 자동 적립 금액 (달러 · 0 = 끔) · 날은 stockDcaDay
  stockLimOrdPct: 25,             // 🧠 v228.174 아이 부드러운 한도: 한 건 max($300, 전체 25%) · 하루 max($1,000, 전체 60%) · 넘어도 규칙 주문은 자동 · 보고에 ⚠
  stockLimDayPct: 60,
  stockLimOrdUSD: 300,
  stockLimDayUSD: 1000,
  yjStock: 'scan',               // 📈 v228.186 유진 주식 두뇌 (yjsdata.js · yjsscan.js · 서버 앱만): 'scan' 스캔 (데이터 + 거르기·지표 · 주문 없음) · 'data' 데이터 점검만 (2단계) · 'off' 끔 (조회 0번)
  yjPaper: 'on',                // 📒 v228.187 유진 주식 모의 매매 (yjspaper.js · 스캔이 켜져 있을 때 · 진짜 주문 없음): 'on' · 'stop' 새 매수 정지 (보유는 규칙대로 청산 · 3연패면 30분 쉼 · 정지→켬 = 바로 풂)
  yjStockWatch: 20,              // 📈 v228.184 유진 주식 두뇌 관찰 종목 수 (시장마다 · 1~20)
  krTeam: 'live',                // 🇰🇷 v228.183 국내 3칸 (50:30:20 · 시드 50만 원 · stockkr.js): 'live' 실전 (서버 앱 + 서버 모드 + 토스 + 국내 영업일 + 원화 충분할 때만 · 아니면 그날 그림자) · 'shadow' 그림자만 · 'off' 끔
  stockSumAt: '18:00',            // 🧠 v228.174 아이 하루 요약 시각 (한국 시각 HH:MM · 'off' 끔)
  stockAiBudgetKRW: 0,            // 📈 v228.173 주식 AI 영구 끔 (v1.0 은 코드만 · 이 값은 안 씀) · 예전: v228.170 아이 하루 예산 3000
  skV1: 1,                        // 📈 v228.170 새로 설치한 폰은 옮기기(skMigrate) 필요 없음
  breakerHardStop: false,         // 서킷 브레이커가 끝까지 가면 '새 매수 멈춤'(kill)까지 할지 (Munder Difflin 기본값: 아니오)
  usdKrw: 1450,                   // AI 비용 환산용
  approvalTimeoutMin: 10,
  approvalMaxMovePct: 0.7,        // 승인 대기 중 가격이 이만큼 움직이면 제안 취소
  feePct: 0.04,                   // 빗썸 수수료 (쿠폰·등급에 따라 다름)
  slippagePct: 0.05,
  schedule: { weekday: ['18:00', '21:00'], weekend: ['08:30', '21:00'], noEntryMin: 60, flattenMin: 30, holidays: [], extra: [] },
};

export const DEFAULT_STATE = {
  cash: null,             // dry 모드 가상 현금 (null 이면 capitalKRW 로 시작)
  positions: [],          // {id, market, qty, entry, stop, target, openedAt, cost, plan, mode}
  waits: [],              // ⏳ 눌림 대기 {market, name, entry, ref, dropPct, atrPct, by, setAt, expiresAt, zen, bull, bear, views, regime}
  day: { date: '', trades: 0, realized: 0, aiKRW: 0, startEquity: 0, blocked: '' },
  pending: null,          // 승인 대기 중인 제안
  auto: null,             // 오토 모드 {on, coins[], maxBuys(null=하루 한도까지), bought, until(ms|null), minConf, startedAt}
  kill: false,
  lastCycle: 0,
};

// Gemini는 뺐습니다: 예전에 넣어 둔 Gemini 키와 기록은 폰에서 지웁니다
function dropGemini() {
  if (!ls) return;
  for (const k of ['pt.geminiOut', 'pt.geminiNoSearch']) ls.removeItem(k);
  const raw = ls.getItem('pt.settings');
  if (raw && /"gemini(Key|Model)"/.test(raw)) { try { const v = JSON.parse(raw); delete v.geminiKey; delete v.geminiModel; ls.setItem('pt.settings', JSON.stringify(v)); } catch { /* 그대로 둠 */ } }
}
dropGemini();
// SIM 최소 승률 기본값 40 → 50 (한 번만 올림. 그 뒤에 직접 바꾼 값은 그대로 둠)
function simMinWin50() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.simMinWinV >= 2) return;
    if (v.simMinWin == null || v.simMinWin === 40) v.simMinWin = 50;
    v.simMinWinV = 2; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
simMinWin50();
// 💸 태오·서진(리스크팀 공격·중립) 기본 모델 Sonnet → Haiku (한 번만. 예전 기본값 그대로인 경우만 바꿈, 직접 고른 값은 둠)
export function riskHaiku() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.riskHaikuV >= 1) return;
    for (const a of ['AGGR', 'NEUT']) if (v.agentModels?.[a] === 'claude-sonnet-5-5') v.agentModels[a] = 'claude-haiku-5-5';
    v.riskHaikuV = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
riskHaiku();
// 📝 v229 도현 빼기가 유일한 길: 예전에 ⚙ 끔(false)으로 저장했어도 켬으로 (도현 판정 길 없앰 · 다인 계획 → 리스크 팀 Haiku → 승우)
export function zenOffAlways() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.zenOff !== false) return;
    v.zenOff = true; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
zenOffAlways();
// 💸 최대 심사 수 기본 3 → 2 (한 번만. 예전 기본값 3 그대로인 경우만)
export function review2() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.review2V >= 1) return;
    if (v.maxReview === 3) v.maxReview = 2;
    v.review2V = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
review2();
// 💸 기찬(뉴스) 기본 모델 Sonnet → Haiku (적중률이 절반 아래라 비싼 모델값을 못 함. 한 번만, 예전 기본값 그대로인 경우만)
export function novaHaiku() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.novaHaikuV >= 1) return;
    if (v.agentModels?.NOVA === 'claude-sonnet-5-5') v.agentModels.NOVA = 'claude-haiku-5-5';
    v.novaHaikuV = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
novaHaiku();
// 💸 도현(판정) Opus → Sonnet (스캘핑으로 회의가 많아져 비용 절감, 승우 최종은 Opus 유지. 한 번만, 직접 고른 값은 둠)
export function zenSonnet() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.zenSonnetV >= 1) return;
    if (v.agentModels && !v.agentModels.ZEN) v.agentModels.ZEN = 'claude-sonnet-5-5';
    v.zenSonnetV = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
zenSonnet();
// ⚡ 결재 없이 바로 사기: ⏳ 확인 매수(최대 3분 대기 카드)를 한 번 끔 (사용자 요청). 나중에 ⚙에서 다시 켤 수 있음
export function directBuy() {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.directBuyV >= 1) return;
    v.confirmEntry = false; v.directBuyV = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
directBuy();
// 📏 손절 ×1.25 (사용자 요청, 백테스트 상위 4개 조합이 모두 손절 ×1.25): 성안 손절 배수를 한 번 1.25로. 이후엔 🔧 자동 조정이 계속 판단
export function stopWide(ls = LS) {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.stopWideV >= 1) return;
    const t = JSON.parse(ls.getItem('pt.tune') || 'null') || { knobs: {}, log: [], lastN: 0, base: {} };
    t.knobs ||= {}; t.log ||= [];
    const from = t.knobs.BLITZ?.stopX ?? 1;
    if (from < 1.25) {
      t.knobs.BLITZ = { ...(t.knobs.BLITZ || {}), stopX: 1.25 };
      t.log.unshift({ at: new Date().toISOString(), who: 'BLITZ', key: 'stopX', from, to: 1.25, why: `손절 폭 배수 ${from} → 1.25: 대표님 요청 (백테스트 상위 4개 조합이 모두 손절 ×1.25)` });
      ls.setItem('pt.tune', JSON.stringify(t));
    }
    v.stopWideV = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
stopWide();
// 🔟 v175 회의 후보 수 3 → 10 (대표님 요청 · 한 번만 · 예전 기본값 3 그대로인 경우만, 직접 고른 다른 값은 둠)
export function cand10(ls = LS) {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.cand10V >= 1) return;
    if (v.candidates == null || v.candidates === 3) v.candidates = 10;
    v.cand10V = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
cand10();
// 🔧 v199 손실 한도: v196 첫 판이 기본값으로 저장한 1.5 가 '직접 정함'으로 남아 💪 매수 강도(보통 2.0)를 못 따라가던 것 → 직접 고친 표시(maxLossOwned)가 없으면 한 번 비움 (매수 강도 따라감)
export function lossNull(ls = LS) {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.lossNullV >= 1) return;
    if (+v.maxLossPct === 1.5 && !v.maxLossOwned) { v.maxLossPct = null; v.lossNullSay = 1; } // 🔧 v199 검토: 대표님이 직접 1.5를 적었을 수도 있어 한 번 알려 드림 (main.js)
    v.lossNullV = 1; ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
lossNull();
// 🧠 v226.17 직원 모델 바꿈 (대표님 결정 · 한 번만): 예전 기본값 그대로인 칸만 새 모델로 (직접 고른 다른 값은 둠)
//  승우 Fable 5.2 → Opus 5.6 · Sonnet 5.5 기본 직원(도현·민재·강혁·동헌·성안·민호) → Sonnet 5.6 · AI 모델 Opus 5.5 → 5.6
//  + 승우 AI 로만 결재: 코드 판정(aceCode)을 한 번 끔 (⚙에서 다시 켤 수 있음 · 코드 판정은 그림자 비교 기록만 계속)
//  + 승우 모델이 실제로 바뀌면 aceEra(바뀐 시각·모델)를 남김 → 승우 확신도 눈금·관문 문턱·코드 판정 비교는 그 뒤 줄로만 다시 셈 (Fable 줄과 안 섞음)
export const MODEL56 = Object.freeze({
  old: { ACE: 'claude-fable-5-2', ZEN: 'claude-sonnet-5-5', TARO: 'claude-sonnet-5-5', BULL: 'claude-sonnet-5-5', BEAR: 'claude-sonnet-5-5', BLITZ: 'claude-sonnet-5-5', CONS: 'claude-sonnet-5-5' },
  oldModel: 'claude-opus-5-5', newModel: 'claude-opus-5-6', say: '🧠 직원 모델 바꿈: 승우 Opus 5.6 · Sonnet 직원 5.6',
  to: Object.freeze({ ZEN: 'claude-sonnet-5-6', TARO: 'claude-sonnet-5-6', BULL: 'claude-sonnet-5-6', BEAR: 'claude-sonnet-5-6', BLITZ: 'claude-sonnet-5-6', CONS: 'claude-sonnet-5-6' }), // 🧠 v228.76 그때 결정 그대로 고정 (기본값이 Haiku 로 바뀌어도 이 옮기기는 Sonnet 5.6 · 뒤이어 stfMigrate 가 Haiku 로)
  aceTo: 'claude-opus-5-6', // 🧠 v226.34 그때 결정 그대로 고정 (기본값이 Fable 로 바뀌어도 이 옮기기는 Opus 5.6 · 뒤이어 fabTier 가 Fable 로)
});
export function model56(ls = LS, now = Date.now()) {
  if (!ls) return;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return;
    const v = JSON.parse(raw); if (v.model56V >= 1) return;
    const am = v.agentModels && typeof v.agentModels === 'object' ? v.agentModels : null;
    const aceWas = am?.ACE || MODEL56.old.ACE; // 저장 안 된 칸 = 예전 기본값 (엔진이 기본값을 합쳐 씀)
    if (am) for (const [k, old] of Object.entries(MODEL56.old)) if (am[k] === old) am[k] = k === 'ACE' ? MODEL56.aceTo : MODEL56.to[k] || DEFAULT_SETTINGS.agentModels[k];
    if (v.model == null || v.model === MODEL56.oldModel) v.model = MODEL56.newModel;
    const aceNow = am?.ACE || DEFAULT_SETTINGS.agentModels.ACE;
    if (aceNow !== aceWas) ls.setItem('pt.aceEra', JSON.stringify({ at: now, from: aceWas, to: aceNow }));
    v.aceCode = false; v.model56Say = 1; v.model56V = 1;
    ls.setItem('pt.settings', JSON.stringify(v));
  } catch { /* 그대로 둠 */ }
}
model56();
// 🎯 v226.24 유진 1시간 교체 기본 그림자 → 자동 (한 번만 · swap226V 표시)
//  저장된 값이 예전 기본(그림자)이거나 없으면 자동으로 · 대표님이 고른 끔·자동은 그대로 · 옮긴 뒤 ⚙에서 다시 그림자로 고르면 그대로 둠 (표시가 있어 다시 안 옮김)
//  🎯 v226.24 고침: 저장된 '그림자'는 직접 고른 것일 수도 있음(⚙ 저장 때 같이 저장됨) → 바꿨으면 대화에 한 번 알림(swap226Say)
export const SWAP226_SAY = '🎯 1시간 교체를 자동으로 바꿨어요 (증명되면 교체 · 안전 장치 그대로) · 그림자로 두려면 ⚙에서 다시 골라 주세요';
// 🎯 v226.24 고침 3: 설정 한 벌을 옮김 (폰 저장 · v226.24 전 백업 불러오기 둘 다 같은 규칙 · backup.js)
export function swap226Fix(v, now = Date.now()) {
  const was = v.deskSwap ?? null;
  if (was == null || was === 'shadow') v.deskSwap = 'auto';
  if (was === 'shadow') v.swap226Say = 1; // 🎯 v226.24 고침: v226.19부터 ⚙ 저장마다 'shadow'가 같이 저장돼 직접 고른 그림자와 구별 못 함 → 한 번 알려 드림 (main.js)
  v.swap226V = 1; v.swap226 = { at: now, from: was, to: v.deskSwap };
  return v;
}
export function swap226(ls = LS) {
  if (!ls) return '';
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return '';
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.swap226V >= 1) return '';
    swap226Fix(v);
    ls.setItem('pt.settings', JSON.stringify(v));
    return v.deskSwap;
  } catch { return ''; }
}
swap226();
// 🎯 유진 데스크 동시 보유 기본 3 → 5 (대표님 결정 · 한 번만 · desk5V): 저장된 값이 예전 기본 3 이거나 없으면 5 · 직접 고른 1·2·4 는 그대로
//  ⚙ 저장 때 3 이 같이 저장돼 직접 고른 3 과 구별 못 함 → 바꿨으면 대화에 한 번 알림(desk5Say · main.js) · 폰 설정·예전 백업 불러오기(backup.js) 둘 다 같은 규칙
export const DESK5_SAY = '🎯 유진 데스크 동시 보유를 3개 → 5개로 바꿨어요 (전체 보유 수·하루 손실 한도는 그대로) · 3개로 두려면 ⚙에서 다시 골라 주세요';
export function desk5Fix(v) {
  const was = v.deskMaxOpen ?? null;
  if (was == null || +was === 3) v.deskMaxOpen = 5;
  if (was != null && +was === 3) v.desk5Say = 1;
  v.desk5V = 1;
  return v;
}
export function desk5(ls = LS) {
  if (!ls) return 0;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return 0;
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.desk5V >= 1) return 0;
    desk5Fix(v); ls.setItem('pt.settings', JSON.stringify(v));
    return v.deskMaxOpen;
  } catch { return 0; }
}
desk5();
// 📦 v228.68 유진 데스크 동시 보유 기본 5 → 10 (대표님: "유진 매수률 폭등" · 한 번만 · desk10V): 저장된 값이 예전 기본 5 거나 없으면 10 · 직접 고른 1~4·6~20 은 그대로
//  5 는 예전 기본이라 저장 때 같이 저장돼 직접 고른 5 와 구별 못 함 → 바꿨으면 대화에 한 번 알림(desk10Say · main.js) · 폰 설정·예전 백업(backup.js) 같은 규칙
export const DESK10_SAY = '📦 유진 데스크 동시 보유를 5개 → 10개로 바꿨어요 (전체 보유 수·하루 손실 한도는 그대로 · 6번째 이상 자리가 20번 손해면 3일 5개) · 5개로 두려면 ⚙에서 다시 골라 주세요';
export function desk10Fix(v) {
  const was = v.deskMaxOpen ?? null;
  if (was == null || +was === 5) v.deskMaxOpen = 10;
  if (was != null && +was === 5) v.desk10Say = 1;
  delete v.desk5Say; // 3 → 5 → 10 한꺼번이면 알림 한 번만 (5 → 10)
  v.desk10V = 1;
  return v;
}
export function desk10(ls = LS) {
  if (!ls) return 0;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return 0;
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.desk10V >= 1) return 0;
    desk10Fix(v); ls.setItem('pt.settings', JSON.stringify(v));
    return v.deskMaxOpen;
  } catch { return 0; }
}
desk10();
// 🧑‍⚖️ v228.229 승우 하루 결재 한도 → 200 (대표님 결정 · 한 번만 · aceCapV) · 옮긴 뒤 ⚙에서 고른 값은 그대로 · 예전 백업(backup.js)도 같은 규칙
export function aceCapFix(v) { v.aceCap = 200; v.aceCapV = 1; return v; }
export function aceCap200(ls = LS) {
  if (!ls) return 0;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return 0;
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.aceCapV >= 1) return 0;
    aceCapFix(v); ls.setItem('pt.settings', JSON.stringify(v)); return v.aceCap;
  } catch { return 0; }
}
aceCap200();
// 🧠 v226.34 승우 Fable 5.2 (대표님 결정 · 한 번만 · fabTierV): v226.17 기본값(Opus 5.6) 그대로거나 칸이 없으면 Fable 로
//  직접 고른 다른 모델(Opus 5.5·Sonnet 등)은 그대로 · 실제로 바뀌면 aceEra(바뀐 시각) → 확신도 눈금·관문 문턱·코드 판정 비교는 그 뒤 줄로만 (Opus 줄과 안 섞음)
//  폰 설정·v226.34 전 백업 불러오기(backup.js) 둘 다 같은 규칙. 생각 깊이는 회의 결재마다 코드 점수로 (fabtier.js)
export const FAB226 = Object.freeze({ from: 'claude-opus-5-6', to: 'claude-fable-5-2', say: '🧠 승우를 Fable 5.2 로 바꿨어요: 코드 점수 1~1.5점 얕게 · 1.5~2.5점 보통 · 2.5점↑ 약간 깊게 (못 쓰면 Opus 로 대신 · 같은 깊이) · 💸 값 어림: 예전 Opus 결재 1번 ≈ 70원 → Fable 얕게 90 · 보통 140 · 깊게 230원 (보통이 약 2배) · 값을 낮추려면 ⚙ 승우를 Opus 5.6 으로 (같은 점수별 깊이 · 45 · 70 · 115원)' }); // 💸 v228.5 고침: 전후 값 (fabtier.js FT_KRW · FT_KRW_OPUS 와 같은 수)
export function fabTierFix(v, now = Date.now()) {
  if (!v || typeof v !== 'object') return null;
  const am = v.agentModels && typeof v.agentModels === 'object' ? v.agentModels : (v.agentModels = {});
  const was = am.ACE || FAB226.from; // 칸 없음 = 그때 기본값(Opus 5.6)을 쓰던 폰
  let era = null;
  if (was === FAB226.from) { am.ACE = FAB226.to; v.fabTierSay = 1; era = { at: now, from: was, to: FAB226.to }; }
  v.fabTierV = 1;
  return era;
}
export function fabTier(ls = LS, now = Date.now()) {
  if (!ls) return '';
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return '';
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.fabTierV >= 1) return '';
    const era = fabTierFix(v, now);
    if (era) ls.setItem('pt.aceEra', JSON.stringify(era));
    ls.setItem('pt.settings', JSON.stringify(v));
    return v.agentModels.ACE;
  } catch { return ''; }
}
fabTier();
// 🧠 v228.76 1층 직원 모델 (대표님 직접 지시 · 한 번만 · stfV1): 토론·리스크·기찬·영민 모델 칸을 Haiku 로 (직접 고른 값도 · 대표님 지시)
//  예전 값은 stfPrev 에 남김 · stfPlan 'on' · 대화에 한 번 알림(stfSay · main.js) · 자동 복귀 기준 시각 pt.stfSt.at = 지금 (이 앞 40건이 비교 기준)
//  폰 설정·예전 백업(backup.js) 같은 규칙 · 서버 화면도 같은 페이지라 열릴 때 옮김
export const STF_KEYS = Object.freeze(['BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS', 'NOVA', 'VIBE']);
export function stfFix(v) {
  if (!v || typeof v !== 'object') return v;
  const am = v.agentModels && typeof v.agentModels === 'object' ? v.agentModels : (v.agentModels = {});
  v.stfPrev = { agentModels: Object.fromEntries(['BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS', 'NOVA', 'VIBE', 'TARO', 'DIANA', 'LEVI'].filter(k => am[k]).map(k => [k, am[k]])), ...(v.codeCrew !== undefined ? { codeCrew: v.codeCrew } : {}), ...(v.stfPlan !== undefined ? { stfPlan: v.stfPlan } : {}) };
  for (const k of STF_KEYS) am[k] = 'claude-haiku-5-5';
  v.stfPlan = 'on'; v.stfSay = 1; v.stfV1 = 1;
  return v;
}
export function stfMigrate(ls = LS, now = Date.now()) {
  if (!ls) return false;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return false;
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.stfV1 >= 1) return false;
    stfFix(v); ls.setItem('pt.settings', JSON.stringify(v));
    try { const o = JSON.parse(ls.getItem('pt.stfSt') || 'null'); if (!(o && Number.isFinite(o.at))) ls.setItem('pt.stfSt', JSON.stringify({ ...(o && typeof o === 'object' ? o : {}), at: now })); } catch { /* 복귀 기준은 첫 점검 때 */ }
    return true;
  } catch { return false; }
}
stfMigrate();
// ⚖️📐 v228.92 (대표님 결정 · 바로 실전 · 한 번만 · wkV1): 저장된 설정에 칸이 없으면 'auto' 를 적음 (직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function wkFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'on', 'off'].includes(v.wgtKeep)) v.wgtKeep = 'auto'; if (!['auto', 'on', 'off'].includes(v.learnMore)) v.learnMore = 'auto'; v.wkV1 = 1; return v; }
export function wkMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.wkV1 >= 1) return false; wkFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
wkMigrate();
// 📉 v228.98 (대표님 결정 · 바로 실전 · 한 번만 · blV1): 저장된 설정에 barLow 칸이 없으면 'auto' (직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function blFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'on', 'off'].includes(v.barLow)) v.barLow = 'auto'; v.blV1 = 1; return v; }
export function blMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.blV1 >= 1) return false; blFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
blMigrate();
// 🚪 v228.97 (대표님 결정 · 바로 실전 · 한 번만 · ubV1): 저장된 설정에 칸이 없으면 'auto' (직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function ubFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'on', 'off'].includes(v.meetUnblock)) v.meetUnblock = 'auto'; v.ubV1 = 1; return v; }
export function ubMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.ubV1 >= 1) return false; ubFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
ubMigrate();
// 📐 v228.108 유진 기술별 매수 길 (대표님 결정 · 한 번만 · tkV1): 저장된 설정에 칸이 없거나 모르는 값이면 'live' (바로 실전 ×0.25 · 직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function tkFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'shadow', 'off'].includes(v.techLanes)) v.techLanes = 'live'; v.tkV1 = 1; return v; }
export function tkMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.tkV1 >= 1) return false; tkFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
tkMigrate();
// 🎯 v228.111 유진 손절 공부 (한 번만 · ylV1): 칸이 없거나 모르는 값이면 'auto' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function ylFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.yjLearn)) v.yjLearn = 'auto'; v.ylV1 = 1; return v; }
export function ylMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.ylV1 >= 1) return false; ylFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
ylMigrate();
// 🔥↘ v228.128 급등 뒤 첫 눌림 반등 (대표님 결정 · 한 번만 · hdV1): 칸이 없거나 모르는 값이면 'auto' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function hdFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.huntDip)) v.huntDip = 'auto'; v.hdV1 = 1; return v; }
export function hdMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.hdV1 >= 1) return false; hdFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
hdMigrate();
// 💱 v228.133 유진 지정가 먼저 (대표님 결정 · 한 번만 · mkV1): 칸이 없거나 모르는 값이면 'auto' · 초는 10·15·20·30 아니면 20 (직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function mkFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.tkMaker)) v.tkMaker = 'auto'; if (![10, 15, 20, 30].includes(+v.tkMakerSec)) v.tkMakerSec = 20; else v.tkMakerSec = +v.tkMakerSec; v.mkV1 = 1; return v; }
export function mkMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.mkV1 >= 1) return false; mkFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
mkMigrate();
// 🔧 점검 ⑤ 📐 목표 1.5배 (한 번만 · rrV1): 칸이 없거나 모르는 값이면 'auto' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function rrFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.tkRR)) v.tkRR = 'auto'; v.rrV1 = 1; return v; }
export function rrMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.rrV1 >= 1) return false; rrFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
rrMigrate();
// 🧪 v228.193 유진 1,500가지 시험 (한 번만 · cbV1): 칸이 없거나 모르는 값이면 'auto' · 예전 백업(backup.js)도 같은 규칙
export function cbFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.yjCombo)) v.yjCombo = 'auto'; v.cbV1 = 1; return v; }
export function cbMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.cbV1 >= 1) return false; cbFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
cbMigrate();
// 🌋 극단 몰림 거르기 (대표님 결정 · 한 번만 · exV1): 칸이 없거나 모르는 값이면 'auto' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function exFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.tkExh)) v.tkExh = 'auto'; v.exV1 = 1; return v; }
export function exMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.exV1 >= 1) return false; exFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
exMigrate();
// 🏛 v228.103 (한 번만 · lmV1): 저장된 설정에 칸이 없거나 모르는 값이면 'on' (직접 고른 'board'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function lmFixS(v) { if (!v || typeof v !== 'object') return v; if (!['on', 'board', 'off'].includes(v.labMeet)) v.labMeet = 'on'; v.lmV1 = 1; return v; }
export function lmMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.lmV1 >= 1) return false; lmFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
lmMigrate();
// 🤝 v228.102 (대표님 결정 · 한 번만 · dmV1): 저장된 설정에 칸이 없으면 'auto' (직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function dmFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.dainMix)) v.dainMix = 'auto'; v.dmV1 = 1; return v; }
export function dmMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.dmV1 >= 1) return false; dmFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
dmMigrate();
// 🤝 v228.100 (대표님 결정 · 한 번만 · mrV1): 저장된 설정에 칸이 없으면 'auto' (🧪 연습부터 · 직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function mrFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'auto', 'shadow', 'off'].includes(v.mixRe)) v.mixRe = 'live'; v.mrV1 = 1; return v; } // ✅ v228.106 'live' 도 받음 · 칸 없으면 'live'
export function mrMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.mrV1 >= 1) return false; mrFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
mrMigrate();
// 🛠 v228.106 (한 번만 · ggV1): 저장된 설정에 gridGuard 칸이 없으면 'auto' (🧪 연습부터 · 직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
export function ggFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.gridGuard)) v.gridGuard = 'auto'; v.ggV1 = 1; return v; }
export function ggMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.ggV1 >= 1) return false; ggFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
ggMigrate();
// ✅ v228.106 합의·재정리 바로 실전 (대표님 결정 "이거 바로 해줘" · 한 번만 · mrV2): 저장된 'auto'(·칸 없음·모르는 값) → 'live' · 직접 고른 'shadow'·'off' 는 그대로 · 예전 백업(backup.js)도 같은 규칙
export function mr2FixS(v) { if (!v || typeof v !== 'object') return v; if (!['shadow', 'off', 'live'].includes(v.mixRe)) v.mixRe = 'live'; v.mrV1 = 1; v.mrV2 = 1; return v; }
export function mr2Migrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.mrV2 >= 1) return false; mr2FixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
mr2Migrate();
// ⚡ v228.84 토론·리스크 깊이 정리 (대표님 결정 · 한 번만 · stfV2): 강혁·동헌·태오·서진·민호는 Haiku 깊게(high) → ⚡ v228.87 보통(medium) · 깊이는 stf.js 상수 (이 정리는 옛 칸만 · 깊이 칸 값은 안 씀)
//  깊이는 stf.js 상수라 저장된 설정은 그대로 새 값을 씀 · 혹시 칸에 깊이 글자가 남아 있으면 정리:
//  모델 칸(agentModels)엔 모델 이름·'stf'·'hk' 만 와야 함 → 깊이 글자면 기본 모델 (Haiku) · 깊이 칸(agentEffort)이 있으면 'high'
export const STF_HI_KEYS = Object.freeze(['BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS']);
export function stfHiFix(v) {
  if (!v || typeof v !== 'object') return v;
  const am = v.agentModels && typeof v.agentModels === 'object' ? v.agentModels : null, ae = v.agentEffort && typeof v.agentEffort === 'object' ? v.agentEffort : null;
  for (const k of STF_HI_KEYS) {
    if (am && typeof am[k] === 'string' && !/^claude-/.test(am[k]) && !['stf', 'hk'].includes(am[k])) am[k] = DEFAULT_SETTINGS.agentModels[k];
    if (ae && ae[k] != null && ae[k] !== 'high') ae[k] = 'high';
  }
  v.stfV2 = 1;
  return v;
}
export function stfHiMigrate(ls = LS) {
  if (!ls) return false;
  try {
    const raw = ls.getItem('pt.settings'); if (!raw) return false;
    const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.stfV2 >= 1) return false;
    stfHiFix(v); ls.setItem('pt.settings', JSON.stringify(v));
    return true;
  } catch { return false; }
}
stfHiMigrate();
// 🛡 v228.99 리스크팀 규칙 공부 (대표님 결정 · 한 번만 · rlV1): 저장된 설정에 칸이 없거나 이상한 값이면 'auto' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function rlFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.riskLearn)) v.riskLearn = 'auto'; v.rlV1 = 1; return v; }
export function rlMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.rlV1 >= 1) return false; rlFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
rlMigrate();
// 🛒 v228.106 매수 횟수 늘리기 (대표님 결정 · 한 번만 · mbV1): 저장된 설정에 칸이 없거나 이상한 값이면 'auto' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙 · 동시 보유·하루 횟수 설정은 안 건드림
export function mbFixS(v) { if (!v || typeof v !== 'object') return v; if (!['auto', 'shadow', 'off'].includes(v.moreBuys)) v.moreBuys = 'auto'; v.mbV1 = 1; return v; }
export function mbMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.mbV1 >= 1) return false; mbFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
mbMigrate();
// 👔 v228.111 승우 매수 늘리기 (대표님 승인 · 한 번만 · amV1): 저장된 설정에 칸이 없거나 모르는 값이면 'live' (직접 고른 'shadow'·'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function amFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'shadow', 'off'].includes(v.aceMore)) v.aceMore = 'live'; v.amV1 = 1; return v; }
export function amMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.amV1 >= 1) return false; amFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
amMigrate();
// 🗳 v228.222 다수결 크기 바로 실전 (대표님 결정 · 한 번만 · vsV1): 'off' 만 그대로 두고 'live' (예전 기본값이 'shadow' 라 직접 고른 것과 구분 안 됨)
export function vsFixS(v) { if (!v || typeof v !== 'object') return v; if (v.voteSize !== 'off') v.voteSize = 'live'; v.vsV1 = 1; return v; }
export function vsMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.vsV1 >= 1) return false; vsFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
vsMigrate();
// ⏳⏳ v228.137 같은 코인 작전 겹치면 ×1.5 (대표님 결정 · 한 번만 · dwV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function dwFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.dupWait)) v.dupWait = 'live'; v.dwV1 = 1; return v; }
export function dwMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.dwV1 >= 1) return false; dwFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
dwMigrate();
// 👔 v228.x 회의 매수 늘리기 3가지 (대표님 결정 1·2·3 · 한 번만 · m3V1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function m3FixS(v) { if (!v || typeof v !== 'object') return v; for (const k of ['dainSoft', 'waitReal', 'yjSeat']) if (!['live', 'off'].includes(v[k])) v[k] = 'live'; v.m3V1 = 1; return v; }
export function m3Migrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.m3V1 >= 1) return false; m3FixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
m3Migrate();
// 🪑 v228.x 보통 AI 자리 → 증명된 출처로 (대표님 결정 · 한 번만 · sqV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function sqFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.seatSwap)) v.seatSwap = 'live'; v.sqV1 = 1; return v; }
export function sqMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.sqV1 >= 1) return false; sqFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
sqMigrate();
// ✋ v228.x 🛟 BE+ 끔 (연구실 회의: '이미 스스로 증명에 실패' · 대표님 결정 3 · 한 번만 · beOffV1): 저장된 값이 켬이어도 끔 · 그 뒤 ⚙ 에서 다시 켜면 그대로 · 예전 백업(backup.js)도 같은 규칙
export function beOffFixS(v) { if (!v || typeof v !== 'object') return v; v.bePlus = false; v.beOffV1 = 1; return v; }
export function beOffMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.beOffV1 >= 1) return false; beOffFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
beOffMigrate();
// 🛎 v228.x 회의 매수 바닥 (대표님 요청 · 한 번만 · mfV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function mfFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.meetFloor)) v.meetFloor = 'live'; v.mfV1 = 1; return v; }
export function mfMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.mfV1 >= 1) return false; mfFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
mfMigrate();
// 🌊 v228.x 상승장 회의 기준 완화 (대표님 결정 · 한 번만 · tdV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function tdFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.tideBar)) v.tideBar = 'live'; v.tdV1 = 1; return v; }
export function tdMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.tdV1 >= 1) return false; tdFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
tdMigrate();
// 💪🤝 v228.x 압도적 합의 매수 · 바탕 크기별 (대표님 결정 1·2 · 한 번만 · s4V1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function s4FixS(v) { if (!v || typeof v !== 'object') return v; for (const k of ['strongBuy', 'baseBySize']) if (!['live', 'off'].includes(v[k])) v[k] = 'live'; v.s4V1 = 1; return v; }
export function s4Migrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.s4V1 >= 1) return false; s4FixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
s4Migrate();
// 🔓 v228.x A안 (대표님 결정 · 한 번만 · abV1): 승우 하루 한도 80 → 160 · 확신 기준 65 → 60 (저장된 값이 예전 기본값 그대로일 때만 · 직접 바꾼 값은 그대로)
//  + 🤝 바탕 출처별 · 승우엔 바탕 숨김: 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function abFixS(v) {
  if (!v || typeof v !== 'object') return v;
  if (v.aceCap === 80 || v.aceCap === '80') v.aceCap = 160;
  if (v.minConfidence === 65 || v.minConfidence === '65') v.minConfidence = 60;
  for (const k of ['baseBySrc', 'hideBase', 'scoutExit']) if (!['live', 'off'].includes(v[k])) v[k] = 'live';
  for (const k of ['wMeet', 'oppCost', 'scalpCrit']) if (!['scout', 'auto', 'shadow', 'off'].includes(v[k])) v[k] = 'auto'; // 🔓 v228.x B안 (그림자 → 증명되면 실전) · 🚩 'auto' 는 bbFixS 가 'scout' 로
  v.abV1 = 1; return v;
}
export function abMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.abV1 >= 1) return false; abFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
abMigrate();
// 🔎🛡 v228.x 후보 고치기 · 장면 예측 막기 (대표님 결정 · 한 번만 · csV1): 칸이 없거나 모르는 값이면 기본 (candFix 'auto' · sceneGuard 'live') · 직접 고른 값은 그대로 · 예전 백업(backup.js)도 같은 규칙
export function csFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'auto', 'shadow', 'off'].includes(v.candFix)) v.candFix = 'live'; if (!['live', 'off'].includes(v.sceneGuard)) v.sceneGuard = 'live'; v.csV1 = 1; return v; }
export function csMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.csV1 >= 1) return false; csFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
csMigrate();
// ⚖🗣 v228.x 무게 바닥 · 사는 쪽 의견 (대표님 결정 · 한 번만 · wfV1): 칸이 없거나 모르는 값이면 'live' · 바닥 값 0.3~1 (아니면 0.7) · 직접 고른 'off' 는 그대로 · 예전 백업(backup.js)도 같은 규칙
export function wfFixS(v) {
  if (!v || typeof v !== 'object') return v;
  for (const k of ['wFloor', 'devil']) if (!['live', 'off'].includes(v[k])) v[k] = 'live';
  const x = +v.wFloorX; v.wFloorX = Number.isFinite(x) && x >= 0.3 && x <= 1 ? x : 0.7;
  v.wfV1 = 1; return v;
}
export function wfMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.wfV1 >= 1) return false; wfFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
wfMigrate();
// 🔥🪙 v228.x 승우 공격 성향 (대표님 결정 '1,2' · 한 번만 · agV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로)
//  켜짐이면 확신 기준 60(예전 기본) → 50 · 직접 바꾼 다른 값은 그대로 · 예전 백업(backup.js)도 같은 규칙
export function agFixS(v) {
  if (!v || typeof v !== 'object') return v;
  if (!['live', 'off'].includes(v.aceAggr)) v.aceAggr = 'live';
  if (v.aceAggr === 'live' && (v.minConfidence === 60 || v.minConfidence === '60')) v.minConfidence = 50;
  v.agV1 = 1; return v;
}
export function agMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.agV1 >= 1) return false; agFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
agMigrate();
// 🧪📈 v228.x 승우 지난 실수 · 확신도 자동 (대표님 결정 '17, 20' · 한 번만 · alV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function alFixS(v) { if (!v || typeof v !== 'object') return v; for (const k of ['aceMiss', 'aceTune']) if (!['live', 'off'].includes(v[k])) v[k] = 'live'; v.alV1 = 1; return v; }
export function alMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.alV1 >= 1) return false; alFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
alMigrate();
// ⚙ 저장할 때 🔥 켬/끔이 바뀌면 확신 기준도 같이 (끔: 50 → 60 · 켬: 60 → 50 · 다른 값은 직접 고른 값이라 그대로)
export function agSync(c, was, conf0 = undefined) {
  if (!c || typeof c !== 'object') return c;
  const on = c.aceAggr !== 'off', on0 = was !== 'off';
  if (on === on0) return c;
  if (conf0 !== undefined && +c.minConfidence !== +conf0) return c; // 🔧 검토: 같은 저장에서 확신 기준도 직접 바꿨으면 그 값 그대로
  if (!on && +c.minConfidence === 50) c.minConfidence = 60;
  if (on && +c.minConfidence === 60) c.minConfidence = 50;
  return c;
}
// 🎲 v228.x 시완 업그레이드 (대표님 결정 1·2 · 한 번만 · swV1): 칸이 없거나 모르는 값이면 기본 (shakeGate 'live' · sceneEv 'auto') · 직접 고른 값은 그대로 · 예전 백업(backup.js)도 같은 규칙
export function swFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.shakeGate)) v.shakeGate = 'live'; if (!['auto', 'shadow', 'off'].includes(v.sceneEv)) v.sceneEv = 'auto'; v.swV1 = 1; return v; }
export function swMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.swV1 >= 1) return false; swFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
swMigrate();
// 🚩🎯 v228.x 매수 늘리기 · 유진 승률 (대표님 결정 1·2·3 · 한 번만 · bbV1): B안 ⚖·⏱·⚡ 'auto'(또는 모르는 값) → 'scout' 정찰 실전 (직접 고른 'shadow'·'off' 는 그대로)
//  + famFast · tkTgSl 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function bbFixS(v) {
  if (!v || typeof v !== 'object') return v;
  for (const k of ['wMeet', 'oppCost', 'scalpCrit']) if (!['scout', 'shadow', 'off'].includes(v[k])) v[k] = 'scout';
  for (const k of ['famFast', 'tkTgSl']) if (!['live', 'off'].includes(v[k])) v[k] = 'live';
  v.bbV1 = 1; return v;
}
export function bbMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.bbV1 >= 1) return false; bbFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
bbMigrate();
// 🎯 v228.x 유진 단골 10 (대표님 결정 · 한 번만 · dgV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function dgFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.dangol)) v.dangol = 'live'; v.dgV1 = 1; return v; }
export function dgMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.dgV1 >= 1) return false; dgFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
dgMigrate();
// 🏯 v228.x 업비트 그림자 (대표님 결정 · 한 번만 · upV1): 칸이 없거나 모르는 값이면 'on' (직접 고른 'off' 는 그대로) · 수수료 0~1 (아니면 0.05) · 예전 백업(backup.js)도 같은 규칙
export function upFixS(v) {
  if (!v || typeof v !== 'object') return v;
  if (!['on', 'off'].includes(v.upShadow)) v.upShadow = 'on';
  const x = +v.upFeePct; v.upFeePct = v.upFeePct != null && v.upFeePct !== '' && Number.isFinite(x) && x >= 0 && x <= 1 ? x : 0.05;
  v.upV1 = 1; return v;
}
export function upMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.upV1 >= 1) return false; upFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
upMigrate();
// 🔎⚖🎯 v228.x 후보 고르기 실전 · 점수 영점 · 신호 후보 (대표님 결정 1·4·5 · 한 번만 · clV1): candFix 'auto'(예전 기본)·없음·모르는 값 → 'live' ('shadow'·'off' 그대로)
//  scoreCenter · sigCand 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙 (csFixS 뒤)
export function clFixS(v) {
  if (!v || typeof v !== 'object') return v;
  if (!['shadow', 'off'].includes(v.candFix)) v.candFix = 'live';
  for (const k of ['scoreCenter', 'sigCand']) if (!['live', 'off'].includes(v[k])) v[k] = 'live';
  v.clV1 = 1; return v;
}
export function clMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.clV1 >= 1) return false; clFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
clMigrate();
// 👯 v228.x 한 회의에서 2개 사기 (대표님 결정 · 한 번만 · mtV1): meetTwo 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function mtFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.meetTwo)) v.meetTwo = 'live'; v.mtV1 = 1; return v; }
export function mtMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.mtV1 >= 1) return false; mtFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
mtMigrate();
// 📈💰 v228.170 주식팀 아이 예산 (한 번만 · skV1): stockAiBudgetKRW 칸이 없거나 0 미만·숫자 아님이면 3000 (직접 고른 값은 그대로) · 예전 백업(backup.js)도 같은 규칙
//  📈 v228.173 v1.0: 주식 AI 영구 끔 → 옮기기도 0 으로 (stockguard 는 이 값을 안 봄)
export function skFixS(v) { if (!v || typeof v !== 'object') return v; v.stockAiBudgetKRW = 0; v.skV1 = 1; return v; }
export function skMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.skV1 >= 1) return false; skFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
skMigrate();
// 🏅 v228.x 압도적 점수 가산점 (대표님 결정 · 한 번만 · sbV1): 칸이 없거나 모르는 값이면 'live' (직접 고른 'off' 는 그대로) · 예전 백업(backup.js)도 같은 규칙
export function sbFixS(v) { if (!v || typeof v !== 'object') return v; if (!['live', 'off'].includes(v.scoreBonus)) v.scoreBonus = 'live'; v.sbV1 = 1; return v; }
export function sbMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.sbV1 >= 1) return false; sbFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
sbMigrate();
// 📰 v228.278 기찬 AI 켜기 (대표님 결정 · 한 번만 · gcV1): v228.277 처음 값 'off' → 'on' · 옮긴 뒤 ⚙에서 끄면 그대로 둠 · 예전 백업(backup.js)도 같은 규칙
export function gcFixS(v) { if (!v || typeof v !== 'object') return v; v.gichanAi = 'on'; v.gcV1 = 1; return v; }
export function gcMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.gcV1 >= 1) return false; gcFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
gcMigrate();
// 💰 v228.293 회의 금액 15,000원으로 (대표님 결정 · 한 번만 · m6V1 = 2): 저장된 6,000원 등 → 15,000원 · 옮긴 뒤 ⚙에서 고르면 그대로 · 예전 백업(backup.js)도 같은 규칙
export function m6FixS(v) { if (!v || typeof v !== 'object') return v; v.meetKrw = '15000'; v.m6V1 = 2; return v; }
export function m6Migrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.m6V1 >= 2) return false; m6FixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
m6Migrate();
// 🔍 v228.103 다인 검사원 4명 정리 (대표님 결정 · 한 번만 · ipV2): 저장된 inspectPanel 을 'off' 로 (자동·그림자 다 · 겹치는 장치가 이미 함 · 대부분 '—')
//  감사가 꺼지면 📏 임시 규칙 채점·🌫 회색 ×0.5 도 같이 쉼 (inspplus ydMode) · 옮긴 뒤 ⚙에서 다시 켜면 그대로 둠 (표시가 있어 다시 안 옮김) · 예전 백업(backup.js)도 같은 규칙
export function ipFixS(v) { if (!v || typeof v !== 'object') return v; v.inspectPanel = 'off'; v.ipV2 = 1; return v; }
export function ipMigrate(ls = LS) {
  if (!ls) return false;
  try { const raw = ls.getItem('pt.settings'); if (!raw) return false; const v = JSON.parse(raw); if (!v || typeof v !== 'object' || v.ipV2 >= 1) return false; ipFixS(v); ls.setItem('pt.settings', JSON.stringify(v)); return true; } catch { return false; }
}
ipMigrate();
// 승우 모델이 바뀐 시각 (없으면 0): 이 시각 이전 줄은 승우 확신도 학습에서 뺌
export const aceEraAt = () => { const e = load('aceEra', null); return e && Number.isFinite(e.at) ? e.at : 0; };
export const settings = () => load('settings', DEFAULT_SETTINGS);
// 🔧 v226.17 검사: ⚙에서 승우 모델을 바꿔도(예: Opus 5.6 → Fable) aceEra 를 남김 → 확신도 눈금·관문 문턱·코드 판정 비교가 두 모델 줄을 안 섞음
const aceOf = s => (s?.agentModels && s.agentModels.ACE) || DEFAULT_SETTINGS.agentModels.ACE;
export const saveSettings = s => {
  try { const was = aceOf(load('settings', null)), now = aceOf(s); if (was !== now) save('aceEra', { at: Date.now(), from: was, to: now }); } catch { /* 설정 저장은 그대로 */ }
  return save('settings', s);
};
export const state = () => load('state', DEFAULT_STATE);
// 🔧 v228 z3회차: 저장마다 늘기만 하는 시각(savedAt) → 서버가 크롬이 기록을 잃었나(사본보다 오래됨)를 비교 (runner restoreIfOlder · 전엔 비교할 칸이 없었음)
let stAt = 0;
// 🔧 v228 z4회차: 페이지가 열릴 때 크롬 디스크에 있던 state 의 savedAt (첫 저장 전에 한 번만 읽음) → 서버 runner 가 이것과 사본을 비교
//  (앱이 열리자마자 다시 저장해 savedAt 이 '지금' 이 되면 낡은 기록인지 알 수 없었음)
export const bootSavedAt = (() => { try { const o = JSON.parse(globalThis.localStorage?.getItem('pt.state') || 'null'); const n = +o?.savedAt; return Number.isFinite(n) && n > 0 ? n : 0; } catch { return 0; } })();
// 🔧 v228 z5회차: 서버 안의 앱만 · 보유·주문 기록이 바뀐 저장을 바로 서버 디스크 사본에 (크롬은 localStorage 를 늦게 써서 갑자기 죽으면 잃음)
let stateHook = null;
export const setStateHook = f => { stateHook = typeof f === 'function' ? f : null; };
export const saveState = s => { if (!s || typeof s !== 'object' || Array.isArray(s)) return save('state', s); stAt = Math.max(Date.now(), stAt + 1, (+s.savedAt || 0) + 1); const r = save('state', { ...s, savedAt: stAt }); if (stateHook) { try { stateHook(s); } catch { /* 사본은 runner 가 1초 뒤에도 */ } } return r; };

// 보관 정책: Munder Difflin RetentionPolicy 형식 (why 는 그 숫자인 이유)
export const RETENTION = {
  console: { id: 'console', label: '직원 대화', kind: 'bytes', max: 200_000, why: '폰 저장 공간(약 5MB)을 다른 기록과 나눠 쓰므로 대화는 최근 200KB, 대략 며칠 치만 남깁니다.' },
  journal: { id: 'journal', label: '거래 일지', kind: 'count', max: 1000, why: '성적 계산에 필요한 만큼. 하루 4회면 8개월 치입니다. 긴 글(직원 의견·논리·토론)은 최근 100건만 다 남기고 그 전은 앞 40자(점수)만.' },
  // 📊 출처별 몫: 회의마다 후보 3개 × (점수판 1 + 직원 기록 5~6) ≈ 18건이 쌓여, 한 통으로 자르면 점수판이 약 490건(4일)뿐이던 문제.
  //  몫을 넘은 출처는 그 출처의 가장 오래된 것부터 지움. 나머지 자리는 점수판(TEAM): 스캘핑이면 약 1,140건(회의 하루 40번 기준 약 9일)
  //  민재·기찬·영민 240 (💸 AI 최고점 계산이 최근 200건) · 재윤·하준·민재 코드·헌재 240 (🔧 자동 조정이 채점된 120건 + 채점 전 1시간) · 도현·승우 250 · 시완(스윙) 150
  //  🔟 v175 회의 후보 10개: 코드 직원 줄이 회의마다 최대 10건 → 160 → 240 · 점수판(TEAM)도 회의마다 최대 10줄
  //   AI 직원이 본 점수판 줄(최대 5줄)과 AI 밖 줄(ai0 · 코드 점수만)을 나눠 셈: AI 밖 줄은 몫 TEAM0 800 (하루 최대 200줄 → 약 4일)
  //   → 전체 5000 (AI 본 점수판 자리 약 1,870건 = 회의 하루 40번 × 5줄이면 약 9일 · 8일 증명들(검사·구조 매수·대화·숫자표)이 원래 줄로 8일을 모을 수 있게)
  //   약 1.7MB · 폰이 꽉 차면 예전처럼 화면용 기록 → 학습 기록(바닥 800) 순으로 줄임
  //  💾 v178 저장 예산 (아이폰 약 5MiB 를 모든 기록이 나눠 씀 · PRED_BUDGET): 5000건(약 1.9MB)이면 다른 기록과 합쳐 꽉 차 20%씩 잘리기를 되풀이
  //   → 4550건 · AI 밖 줄(ai0 · 가장 덜 중요) 800 → 400 (약 2일) · 직원 몫은 그대로 · AI 본 점수판 자리 약 1,820건 (회의 하루 40번 × 5줄이면 약 9일)
  //   약 1.67MB (예전 약 1.93MB) · 그래도 꽉 차면 AI 밖 줄 → 직원 줄 → 점수판 순으로 줄임 (predShrink) · 오래된 날의 근거는 하루 요약(scoreDaily 등)에 남음
  preds: { id: 'preds', label: '예측 채점', kind: 'count', max: 4550, bySrc: { TEAM0: 400, TARO: 240, NOVA: 240, VIBE: 240, DIANA: 240, TAPE: 240, TARO_CODE: 240, LEVI: 240, ZEN: 250, ACE: 250, SIM: 150 },
    why: '회의 점수판(TEAM) 약 1,820건 + AI 밖 점수판 줄 400건 + 직원별 몫. AI가 본 점수판 줄(회의마다 최대 5줄)은 회의 하루 40번이면 약 9일, AI 밖 줄은 약 2일 치입니다. 폰이 꽉 차면 AI 밖 줄 → 직원 줄 → 점수판 순으로 줄입니다.' },
  lessons: { id: 'lessons', label: '교훈 메모', kind: 'count', max: 400, why: '회상은 최근 교훈 위주로 3개만 쓰므로 200개면 충분합니다.' },
  meetings: { id: 'meetings', label: '회의 기록', kind: 'count', max: 30, why: '회의 다시 보기용. 최근 30번이면 충분합니다.' },
  sellmeets: { id: 'sellmeets', label: '매도 회의 기록', kind: 'count', max: 300, why: '지훈(보유 감시) 매도 회의 성적 채점용.' },
  asks: { id: 'asks', label: '결재 기록', kind: 'count', max: 300, why: '승인·반려 이력 확인용.' },
};

// 💽 v180 큰 저장소일 때 보관 한도 (폰 저장소로 돌아가면 위 예전 한도 그대로)
//  예측: 20000건 · 직원 몫 ×3 · AI 밖 줄 1200 (약 6일) → AI 본 점수판 자리 약 11,800건 (회의 하루 40번 × 5줄이면 약 59일)
//   (30000건도 넣을 수 있지만 회의마다 기록 전체를 읽고 써서 폰이 느려짐 · 약 9MB 면 두 달 증명에 충분)
//  대화 1MB · 회의 100번 · 매도 회의 · 결재 1500
const BIG_BYSRC = { TEAM0: 1200, TARO: 720, NOVA: 720, VIBE: 720, DIANA: 720, TAPE: 720, TARO_CODE: 720, LEVI: 720, ZEN: 750, ACE: 750, SIM: 450 };
export const BIG_RETENTION = {
  preds: { max: 20000, bySrc: BIG_BYSRC, why: '💽 큰 저장소: 회의 점수판(TEAM) 약 11,800건(회의 하루 40번이면 약 59일) + AI 밖 점수판 줄 1,200건(약 6일) + 직원별 몫(예전의 3배).' },
  console: { max: 1_000_000, why: '💽 큰 저장소: 대화는 최근 1MB (예전 200KB).' },
  meetings: { max: 100, why: '💽 큰 저장소: 최근 100번 회의.' },
  sellmeets: { max: 1500, why: '💽 큰 저장소: 매도 회의 1500건.' },
  asks: { max: 1500, why: '💽 큰 저장소: 결재 1500건.' },
};
let LS_RETENTION = null;
// ☁️ v228.6 폰 저장소(5MB) 보관 한도 (큰 저장소로 바뀌기 전 값 · 고정 사본) · 서버 기록을 폰에 보여 줄 때 이만큼만 보냄 (LTE)
export const LS_CAP = Object.freeze(Object.fromEntries(Object.keys(BIG_RETENTION).map(k => [k, Object.freeze({ max: RETENTION[k].max, ...(RETENTION[k].bySrc ? { bySrc: Object.freeze({ ...RETENTION[k].bySrc }) } : {}) })])));
function applyRetention(on) {
  LS_RETENTION ||= Object.fromEntries(Object.keys(BIG_RETENTION).map(k => [k, { max: RETENTION[k].max, why: RETENTION[k].why, ...(RETENTION[k].bySrc ? { bySrc: RETENTION[k].bySrc } : {}) }]));
  for (const k of Object.keys(BIG_RETENTION)) Object.assign(RETENTION[k], on ? BIG_RETENTION[k] : LS_RETENTION[k]);
}
// 📊 출처별 몫(quota: { src: 최대 건수 })으로 자르기: 몫이 있는 출처는 최신부터 몫까지, 나머지 출처(TEAM 등)는 max 에서 남은 자리만큼 최신부터. 순서는 그대로
// 🔟 v175: AI 직원이 안 본 점수판 줄(ai0)은 따로 'TEAM0' 몫
// 🔧 v178: 증명·학습에 쓰는 점수판 줄 = AI 직원이 본 줄만 (ai0 · 코드 점수만 · 회의·매수 못 하는 줄은 빼서 증명과 실제 매수가 같은 후보를 보게)
//  ai0 를 일부러 쓰는 곳: 🌏 김프(회의 전 코드가 10개 후보 전부에 씀 · 점수와 무관) · 🔎 비슷한 장면(판정 직원은 판정이 있는 줄만 · 애널리스트는 그 직원 점수가 있는 줄만 이웃으로 씀 → ai0 는 AI 직원 줄에서 자연히 빠짐) · 🔧 민재 코드(10개 후보 전부 채점)
export const isEvidenceTeam = p => p?.src === 'TEAM' && !p.ai0;
export const srcKey = r => (r?.src === 'TEAM' && r.ai0 ? 'TEAM0' : r?.src);
export function capBySource(arr, quota, max) {
  const n = {}, keep = new Array(arr.length);
  let used = 0;
  for (let i = arr.length - 1; i >= 0; i--) {
    const s = srcKey(arr[i]);
    if (quota[s] == null) { keep[i] = null; continue; }
    keep[i] = (n[s] = (n[s] || 0) + 1) <= quota[s] && used < max;
    if (keep[i]) used++;
  }
  let room = max - used;
  for (let i = arr.length - 1; i >= 0; i--) if (keep[i] === null) keep[i] = room-- > 0;
  return arr.filter((_, i) => keep[i]);
}
// 💾 v178 저장 예산 (바이트 · 아이폰 약 5MiB · 한글이 섞인 기록은 글자당 2바이트): 기록마다 대략 이만큼 → 예측은 나머지 안에서
//  대화 400K · 거래 일지 1.0M · 회의·결재·매도 회의 0.5M · SIM 채점 0.45M · 장면(scene2) 0.25M · 이때 샀다면 0.15M · 자산 곡선 0.1M · 뉴스·테마 0.3M · 그 밖 0.25M
//  → 약 3.4M · 5MiB(5.24M) 에서 빼면 예측 자리 약 1.84M · 예측 4550건 ≈ 1.67M (점수판 줄 약 550B · AI 밖 줄 약 500B · 직원 줄 약 200B · 예전 5000건 ≈ 1.93M 은 넘침)
export const STORE_BUDGET = { console: 400e3, journal: 1.0e6, screens: 0.5e6, simcal: 0.45e6, scene2: 0.25e6, iftrail: 0.15e6, eqsnap: 0.1e6, newsTheme: 0.3e6, other: 0.25e6 };
export const PRED_ROW_BYTES = { TEAM: 550, TEAM0: 500, staff: 200 };
export const predBytes = (r = RETENTION.preds) => { const q = Object.entries(r.bySrc), staff = q.filter(([s]) => s !== 'TEAM0').reduce((a, [, x]) => a + x, 0); return (r.max - staff - r.bySrc.TEAM0) * PRED_ROW_BYTES.TEAM + r.bySrc.TEAM0 * PRED_ROW_BYTES.TEAM0 + staff * PRED_ROW_BYTES.staff; };
// 🛡 v178 꽉 찼을 때 예측 줄이기 순서 (점수판 근거를 가장 오래 지킴): 단계마다 출처별 남길 수까지 · 같은 단계 안에서는 남는 만큼 비율로 · 오래된 것부터
//  ① AI 밖 점수판 줄(ai0) 100 까지 ② 직원 줄 몫의 절반까지 ③ 점수판 800 까지 ④ 직원 줄 30 · AI 밖 줄 0 까지
const STAFF_SRCS = () => Object.keys(RETENTION.preds.bySrc).filter(s => s !== 'TEAM0');
export const PRED_TIERS = [
  { srcs: () => ['TEAM0'], keep: () => 100 },
  { srcs: STAFF_SRCS, keep: s => Math.floor((RETENTION.preds.bySrc[s] || 0) / 2) },
  { srcs: () => ['TEAM'], keep: () => 800 },
  { srcs: () => [...STAFF_SRCS(), 'TEAM0'], keep: s => (s === 'TEAM0' ? 0 : 30) },
];
const tierKey = r => { const k = srcKey(r); return k === 'TEAM0' || RETENTION.preds.bySrc[k] != null ? k : 'TEAM'; }; // 몫 없는 출처는 점수판과 같이
export function predShrink(arr, target) {
  let need = arr.length - target;
  if (!(need > 0)) return arr;
  const drop = new Set();
  for (const t of PRED_TIERS) {
    if (need <= 0) break;
    const srcs = t.srcs(), by = new Map(srcs.map(s => [s, []]));
    arr.forEach((r, i) => { if (!drop.has(i)) by.get(tierKey(r))?.push(i); });
    const av = srcs.map(s => [s, Math.max(0, by.get(s).length - t.keep(s))]), tot = av.reduce((a, [, x]) => a + x, 0);
    if (!tot) continue;
    const take = Math.min(need, tot);
    let left = take;
    const cut = av.map(([s, x]) => { const c = Math.min(x, Math.floor(x * take / tot)); left -= c; return [s, c]; });
    for (const c of cut) { if (left <= 0) break; const x = av.find(([s]) => s === c[0])[1]; const more = Math.min(left, x - c[1]); c[1] += more; left -= more; }
    for (const [s, c] of cut) for (const i of by.get(s).slice(0, c)) drop.add(i);
    need -= take;
  }
  return arr.filter((_, i) => !drop.has(i));
}
// prep(arr): 새 항목을 넣은 뒤 · 자르기 전에 고칠 것 (예: 거래 일지 오래된 긴 글 줄이기)
export function append(key, item, prep) { return appendMany(key, [item], prep); }
// ⚡ v178 여러 줄을 한 번에: 읽기 1번 · 자르기 1번 · 쓰기 1번 (회의 한 번에 예측 약 75줄을 줄마다 2MB 다시 쓰던 것)
export function appendMany(key, items, prep) {
  const arr = load(key, []);
  if (items?.length) arr.push(...items);
  prep?.(arr);
  const policy = RETENTION[key] || { id: key, label: key, kind: 'count', max: 500, why: '기본 상한' };
  const kept = policy.bySrc ? capBySource(arr, policy.bySrc, policy.max) : arr.slice(planTrim(arr.map(x => ({ bytes: JSON.stringify(x).length + 1 })), policy).drop);
  save(key, kept);
  return kept;
}
