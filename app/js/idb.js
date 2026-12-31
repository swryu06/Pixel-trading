// 💽 v180 큰 저장소 (IndexedDB): 아주 작은 약속(Promise) 포장
//  DB 하나 'pt' · 칸 하나 'kv' (이름 → 글자 그대로의 기록). 시험에서는 가짜 indexedDB 를 넣어 씀 (npm 꾸러미 없음)
export const DB_NAME = 'pt', STORE = 'kv', DB_VER = 1;

// 거래(transaction) 하나: fn 이 요청을 걸고 · 다 끝나면(complete) fn 이 돌려준 값으로 풀림 · 실패·중단이면 거절
//  commit: 요청을 다 건 뒤 바로 확정 (🔧 화면을 닫는 중에도 끝까지 쓰게 · 지원 안 하면 그대로)
function tx(db, mode, fn, commit = false) {
  return new Promise((ok, no) => {
    let t, out;
    try { t = db.transaction(STORE, mode); out = fn(t.objectStore(STORE)); if (commit) t.commit?.(); } catch (e) { no(e); return; }
    t.oncomplete = () => ok(out);
    t.onerror = () => no(t.error || new Error('idb 쓰기 실패'));
    t.onabort = () => no(t.error || new Error('idb 쓰기 중단'));
  });
}

// 열기 → { getMany, get, putMany, close } · 못 열면 거절 (사생활 보호 모드 · 막힘 · 없음)
//  onLost(kv): 🔧 연결이 끊기면 (아이폰이 뒤에 있던 앱의 연결을 끊음 · 다른 창이 새 판 · 닫힘) 알림 → store 가 다시 엶
export function openKV(factory = globalThis.indexedDB, name = DB_NAME, onLost = null) {
  return new Promise((ok, no) => {
    if (!factory || typeof factory.open !== 'function') { no(new Error('이 브라우저엔 큰 저장소가 없음')); return; }
    let r;
    try { r = factory.open(name, DB_VER); } catch (e) { no(e); return; }
    r.onupgradeneeded = () => { try { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE); } catch { /* onerror 로 */ } };
    r.onsuccess = () => ok(wrap(r.result, onLost));
    r.onerror = () => no(r.error || new Error('큰 저장소를 못 엶'));
    r.onblocked = () => no(new Error('큰 저장소가 막힘'));
  });
}

function wrap(db, onLost = null) {
  const kv = {
    // 여러 이름을 한 번에 읽기 → { 이름: 값 } (없는 이름은 빠짐)
    getMany: keys => tx(db, 'readonly', s => {
      const out = {};
      for (const k of keys) { const q = s.get(k); q.onsuccess = () => { if (q.result !== undefined && q.result !== null) out[k] = q.result; }; }
      return out;
    }),
    get: k => kv.getMany([k]).then(o => (k in o ? o[k] : null)),
    // 한 거래로 쓰기 · 지우기 (전부 되거나 전부 안 됨)
    putMany: (obj, del = [], commit = false) => tx(db, 'readwrite', s => { for (const [k, v] of Object.entries(obj)) s.put(v, k); for (const k of del) s.delete(k); return true; }, commit),
    close: () => { try { db.close(); } catch { /* 이미 닫힘 */ } },
  };
  try {
    db.onclose = () => { onLost?.(kv); };
    db.onversionchange = () => { kv.close(); onLost?.(kv); };
  } catch { /* 없음 */ }
  return kv;
}
