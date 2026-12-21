// 💾 백업 · 불러오기
//  폰 안에만 있는 기록(거래 일지 · 직원 성적 · 📚 수칙 · 그림자 채점 · 설정)을 파일 하나로.
//  빗썸·Claude 키와 전달 서버 비밀번호는 절대 넣지 않음. 불러올 때는 지금 폰의 키를 그대로 둠.
//  보유 코인·대기 주문 같은 "지금 상태"(state)는 백업에 넣지 않음 (옛 보유 코인이 되살아나면 위험).
export const BACKUP_APP = 'pixel-trading-backup';
export const SECRET_KEYS = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey'];
// 지금 상태 · 금방 다시 생기는 캐시 · 이 폰 저장소 기록(quotaLog: 꽉 차서 줄인 횟수)은 뺌
export const SKIP = new Set(['state', 'lastTick', 'console', 'cacheSeen', 'newsCache', 'reuse', 'chartSel', 'lastResult', 'bkDay', 'quotaLog', 'mcap', 'errlog', 'errdays', 'fold']); // 📊 mcap: 시총 캐시 (다시 받으면 됨) · 🧯 errlog·errdays · 📂 fold: 이 폰 화면용
// 🛡 v170: 깨진 원본 사본('<key>.bad')은 백업에 안 넣음 (설정 사본엔 키가 들어 있을 수 있음)
const isBadCopy = name => /\.bad2?$/.test(name); // '.bad2': 두 번째 사고 원본
// 불러올 때 모양 검사 (깨진 값으로 덮어쓰지 않음)
const SHAPE = { journal: Array.isArray, preds: Array.isArray, settings: v => !!v && typeof v === 'object' && !Array.isArray(v) };
const PREFIX = 'pt.';

const keysOf = ls => Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter(k => k && k.startsWith(PREFIX));

export function makeBackup(ls = globalThis.localStorage, now = Date.now()) {
  const data = {};
  for (const k of keysOf(ls)) {
    const name = k.slice(PREFIX.length);
    if (SKIP.has(name) || isBadCopy(name)) continue;
    let v = ls.getItem(k);
    if (name === 'settings') {
      try { const o = JSON.parse(v); for (const s of SECRET_KEYS) delete o[s]; v = JSON.stringify(o); } catch { continue; }
    }
    data[name] = v;
  }
  return { app: BACKUP_APP, v: 1, at: new Date(now).toISOString(), data };
}

// 🔧 v178 증명 장치 상태 (기록(preds·journal·makerLog)에서 하루 요약·켜짐을 쌓아 가는 것): 백업에 없으면(그 장치가 생기기 전 백업) 불러올 때 지움 → 새로 시작
//  지우지 않으면 '마지막으로 요약한 날'·켜진 상태가 방금 되돌린 기록보다 앞을 가리켜, 그 날들은 다시 요약되지 않고
//  ×1.5 · 벌점 같은 켜진 장치를 끌 증거(그 뒤 거래·줄)가 사라짐. 지운 장치는 다음 10분 점검에서 되돌린 기록으로 처음부터 다시 증명 (증명 전엔 예전대로)
//   v169 scoreDaily · scoreBar(🛑 브레이크 · 🌫 회색 · ⭐ 끄기) · v172 simUp(🎲 시완 개선) · v173 makerDaily · makerBar(매수호가 대기) · hourDaily · hourBar(🕒 시간대)
//   v175 combo175(✖ 조합) · kimp175(🌏 김프) · feeLearn175(💸 비용 문턱)
export const LEVER_KEYS = ['scoreDaily', 'scoreBar', 'simUp', 'makerDaily', 'makerBar', 'hourDaily', 'hourBar', 'combo175', 'kimp175', 'feeLearn175'];
// 돌려줌: { ok, n, why, reset(지운 장치 상태 이름) }. 설정은 백업 값 위에 지금 폰의 키를 덮어씀
export function restoreBackup(obj, ls = globalThis.localStorage) {
  if (!obj || obj.app !== BACKUP_APP || typeof obj.data !== 'object') return { ok: false, n: 0, why: '픽셀 트레이딩 백업 파일이 아닙니다' };
  let n = 0;
  for (const [name, v] of Object.entries(obj.data)) {
    if (SKIP.has(name) || typeof v !== 'string' || !/^[A-Za-z0-9_]+$/.test(name)) continue;
    let val = v;
    if (name === 'settings') {
      try {
        const o = JSON.parse(v), cur = JSON.parse(ls.getItem(PREFIX + 'settings') || '{}');
        for (const s of SECRET_KEYS) { delete o[s]; if (cur[s]) o[s] = cur[s]; }
        val = JSON.stringify(o);
      } catch { continue; }
    }
    let parsed;
    try { parsed = JSON.parse(val); } catch { continue; }
    if (SHAPE[name] && !SHAPE[name](parsed)) continue;
    ls.setItem(PREFIX + name, val); n++;
  }
  const reset = [];
  if (n > 0) for (const k of LEVER_KEYS) if (!Object.prototype.hasOwnProperty.call(obj.data, k) && ls.getItem(PREFIX + k) != null) { ls.removeItem(PREFIX + k); reset.push(k); }
  return { ok: n > 0, n, why: n ? '' : '불러올 기록이 없습니다', ...(reset.length ? { reset } : {}) };
}
