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

// 돌려줌: { ok, n, why }. 설정은 백업 값 위에 지금 폰의 키를 덮어씀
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
  return { ok: n > 0, n, why: n ? '' : '불러올 기록이 없습니다' };
}
