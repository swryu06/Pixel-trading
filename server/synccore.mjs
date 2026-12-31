// 🔁 이어 매매 동기화 공통 부분 (폰 앱 app/js/synccore.js 와 서버 server/synccore.mjs 가 똑같아야 함 · 테스트가 같은 예제로 확인)
// pt-srv-ver: srv-5.1
// 브라우저·Node 둘 다 그대로 돌게: Node 전용 기능(Buffer·fs) 없음 · import 없음
//
// Item (보내는 단위):
//  { k, e, s, base, kind: 'full'|'rows'|'del', raw?, ops?, h, part?, parts?, rev? }
//   k     키 이름 ('pt.' 뺀 것) · 'run' 은 폰만 씀 (근무·오토·새 매수 멈춤 = 대표님 뜻)
//   e, s  쓴 쪽의 epoch 와 순번 (사전식 비교 · 큰 쪽이 이김)
//   base  rows 일 때: 받는 쪽이 갖고 있어야 하는 그 키의 rev (다르면 need → full 로 다시)
//   h     적용한 뒤 전체 글자의 fnv2 (다르면 되돌리고 need)
//   part/parts  큰 full 은 여러 조각 (모두 모였을 때만 적용)
//   rev   받는 쪽(pull·import)에만: 서버 거울의 rev
// rows ops: { del: [oid...], put: [[oid, rowJSON]...] }
//   oid = rowId(줄) (같은 rowId 가 여러 번이면 두 번째부터 rowId + '\u0001' + 순번)
//   적용: 지우기 → 있는 자리에 바꿔 넣기 → 새 줄은 끝에 (NEWEST_FIRST 키는 맨 앞에) → fnv2 확인

export const SYNC_PROTO = 1;
export const NEWEST_FIRST = ['chiefLog'];

// 대표님 쪽이 정답인 키 (가진 쪽이 바뀌면 받은 값으로 통째로 바꿈)
export const AUTH_KEYS = ['state', 'settings', 'journal', 'run', 'lastTick', 'tgSent', 'deskSt', 'deskLog', 'huntSt'];
// 절대 안 보내는 키 (장치마다 다른 것 · 키 · 화면 상태 · 다시 만들 수 있는 캐시)
export const DENY_KEYS = ['srvHost', 'srvRun', 'srvLease', 'devId', 'leaseMe', 'syncMeta', 'leaseOn', 'leaseOff',
  'tgStat', 'idbAsk', 'idbGone', 'idbUsed', '__room', 'quotaLog', 'errlog', 'errdays', 'fold', 'chartSel', 'sui', 'o3d', 'dashUi',
  'cacheSeen', 'cacheGaps', 'newsCache', 'mcap', 'aicache', 'bkDay',
  // ☁️ v228: 서버 모드 표시·스트림 위치·데이터 사용량·칩·옮기기 임시 저장소 (장치마다 다름)
  'srvOn', 'srvSeq', 'dataUse', 'srvChip', 'pt-mig'];
const AUTH = new Set(AUTH_KEYS), DENY = new Set(DENY_KEYS);
// 키 이름: 파일 이름으로도 쓰므로 안전한 글자만 (점 두 개·슬래시 없음)
const KEY_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/;
export const validKey = k => typeof k === 'string' && KEY_RE.test(k) && !k.includes('..');

// 'auth' | 'learn' | 'deny' (k 는 'pt.' 뺀 이름 · 'pt.x' 를 줘도 됨)
export function classify(key) {
  let k = String(key ?? '');
  if (k.startsWith('pt.')) k = k.slice(3);
  // 앱이 쓰는 키는 글자·숫자·_ 뿐 (점·빗금·- 가 있으면 .bad 사본이거나 이상한 것 → 안 보냄)
  if (!validKey(k) || !/^[A-Za-z0-9_]+$/.test(k)) return 'deny';
  if (DENY.has(k)) return 'deny';
  if (AUTH.has(k)) return 'auth';
  return 'learn';
}
// localStorage 키 → 동기화 키 이름 (pt. 로 시작하지 않으면 null)
export const keyOfLs = lsKey => (typeof lsKey === 'string' && lsKey.startsWith('pt.') ? lsKey.slice(3) : null);

// 두 개의 FNV-1a 32비트 (시작값이 다름) + 길이 → '<16hex>:<len>'
export function fnv2(str) {
  const s = String(str ?? '');
  let a = 0x811c9dc5, b = 0x050c5d1f;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x01000193);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + ':' + s.length;
}

// store.js rowId 와 똑같음 (테스트가 확인)
export function rowId(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return 'j' + JSON.stringify(x);
  if (x.id != null) return 'i' + x.id + '|' + (x.m ?? x.market ?? ''); // 🔧 v180 재검사: 뉴스 기록은 기사 하나(id)가 코인마다 한 줄씩
  if (typeof x.src === 'string' && x.at != null && x.market != null) return 'p' + [x.src, x.at, x.market, x.horizonH ?? ''].join('|');
  if (typeof x.d === 'string' && x.r && typeof x.r === 'object') return 'd' + x.d;
  { const mk = x.market ?? x.m; if (x.src == null && x.at != null && mk != null) return 'a' + x.at + '|' + mk + '|' + (x.pid ?? ''); } // 🔧 v183: 채점되며 고쳐지는 줄 (SIM 채점 · 매도 회의 · 테마 기록) → 시각 + 코인 (+ 보유 id) 로 같은 줄
  return 'j' + JSON.stringify(x);
}

// 배열 → [{ oid, json }] (같은 rowId 는 나온 차례대로 번호)
export function rowsOf(arr) {
  const occ = new Map(), out = [];
  for (const x of arr) {
    const rid = rowId(x), n = occ.get(rid) || 0;
    occ.set(rid, n + 1);
    const json = JSON.stringify(x);
    out.push({ oid: n ? rid + '\u0001' + n : rid, json: json === undefined ? 'null' : json });
  }
  return out;
}
// 줄 지도 (oid → fnv2(줄)) · 다음 차이 계산의 바탕
export function rowMap(arr) { const m = new Map(); for (const r of rowsOf(arr)) m.set(r.oid, fnv2(r.json)); return m; }

// 예전 지도(Map 또는 [[oid, 지문]...])와 새 배열 → { ops, map } · 예전 지도가 없거나
//  ops 로는 차례가 안 맞으면(가운데 끼우기 · 순서 바뀜) ops = null (full 로 보냄)
export function diffRows(prevMap, arr, newestFirst = false) {
  if (Array.isArray(prevMap)) prevMap = new Map(prevMap);
  const rows = rowsOf(Array.isArray(arr) ? arr : []), map = new Map(), put = [];
  for (const r of rows) {
    const h = fnv2(r.json);
    map.set(r.oid, h);
    if (prevMap && prevMap.get(r.oid) !== h) put.push([r.oid, r.json]);
  }
  if (!prevMap) return { ops: null, map };
  const del = [];
  for (const oid of prevMap.keys()) if (!map.has(oid)) del.push(oid);
  // 확인: 적용한 결과의 차례가 지금 목록과 같아야 함 (남은 예전 줄 차례 + 새 줄은 끝 · 최신이 앞인 기록은 앞)
  const kept = [], add = [];
  for (const oid of prevMap.keys()) if (map.has(oid)) kept.push(oid);
  for (const r of rows) if (!prevMap.has(r.oid)) add.push(r.oid);
  const sim = newestFirst ? [...add, ...kept] : [...kept, ...add];
  if (sim.length !== rows.length) return { ops: null, map };
  for (let i = 0; i < sim.length; i++) if (sim[i] !== rows[i].oid) return { ops: null, map };
  return { ops: { del, put }, map };
}

// 받은 rows 를 예전 글자에 적용 → 새 글자 (못 하면 null · 해시 확인은 부르는 쪽에서)
export function applyOps(raw, ops, newestFirst = false) {
  let arr;
  try { arr = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(arr) || !ops || typeof ops !== 'object') return null;
  const dl = Array.isArray(ops.del) ? ops.del : [], pl = Array.isArray(ops.put) ? ops.put : [];
  const del = new Set(), put = new Map();
  for (const o of dl) { if (typeof o !== 'string') return null; del.add(o); }
  for (const p of pl) {
    if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== 'string' || typeof p[1] !== 'string') return null;
    try { JSON.parse(p[1]); } catch { return null; }
    put.set(p[0], p[1]);
  }
  const out = [], seen = new Set();
  for (const r of rowsOf(arr)) {
    if (del.has(r.oid)) continue;
    if (put.has(r.oid)) { out.push(put.get(r.oid)); seen.add(r.oid); } else out.push(r.json);
  }
  const add = [];
  for (const [oid, json] of put) if (!seen.has(oid)) add.push(json);
  return '[' + (newestFirst ? [...add, ...out] : [...out, ...add]).join(',') + ']';
}

// (e, s) 사전식 비교: -1 | 0 | 1
export function cmpES(a, b) {
  const ae = +a?.e || 0, be = +b?.e || 0;
  if (ae !== be) return ae < be ? -1 : 1;
  const as = +a?.s || 0, bs = +b?.s || 0;
  return as === bs ? 0 : as < bs ? -1 : 1;
}

// JSON 으로 보낼 때의 바이트 수 (UTF-8)
export function jsonBytes(v) {
  const s = JSON.stringify(v) ?? '';
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1; else if (c < 0x800) n += 2; else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } else n += 3;
  }
  return n;
}

// 큰 full 을 조각으로 (조각 하나가 JSON 으로 maxBytes 를 넘지 않게) · 작으면 그대로 [item]
export function splitItem(item, maxBytes) {
  if (item?.kind !== 'full' || typeof item.raw !== 'string' || jsonBytes(item) <= maxBytes) return [item];
  const raw = item.raw, head = jsonBytes({ ...item, raw: '', part: 99999, parts: 99999 });
  const room = Math.max(256, maxBytes - head);
  const pieces = [];
  let i = 0;
  while (i < raw.length) {
    let len = Math.min(raw.length - i, room);
    for (;;) {
      let end = i + len;
      const c = raw.charCodeAt(end - 1);
      if (end < raw.length && c >= 0xd800 && c <= 0xdbff) end--; // 두 칸 글자를 자르지 않음
      const piece = raw.slice(i, end), b = jsonBytes(piece);
      if (b <= room || end - i <= 1) { pieces.push(piece); i = end; break; }
      len = Math.max(1, Math.floor((end - i) * room / b * 0.95));
    }
  }
  return pieces.map((raw, n) => ({ ...item, raw, part: n, parts: pieces.length }));
}

// 조각 모으기: 같은 (k, e, s, rev) 조각이 다 있으면 하나로 · 모자라면 incomplete 에 키
export function joinParts(items) {
  const out = [], groups = new Map(), incomplete = [];
  for (const it of items || []) {
    if (!it || typeof it !== 'object') continue;
    if (!(+it.parts > 1)) { out.push(it); continue; }
    const id = [it.k, it.e, it.s, it.rev ?? '', it.parts].join('|');
    let g = groups.get(id);
    if (!g) { g = { it, got: new Map(), at: out.length }; groups.set(id, g); out.push(g); }
    if (Number.isInteger(+it.part) && +it.part >= 0 && +it.part < +it.parts && typeof it.raw === 'string') g.got.set(+it.part, it.raw);
  }
  const res = [];
  for (const x of out) {
    if (!x.got) { res.push(x); continue; }
    const n = +x.it.parts;
    if (x.got.size !== n) { incomplete.push(x.it.k); continue; }
    let raw = '';
    for (let i = 0; i < n; i++) raw += x.got.get(i);
    const { part, parts, ...rest } = x.it;
    res.push({ ...rest, raw });
  }
  return { items: res, incomplete };
}

export const isNewestFirst = k => NEWEST_FIRST.includes(k);
// 설정에서 늘 빼는 칸 (키 · 서버 주소 · 서버 모드 · 넘겨받기 범위: 기계마다 다른 것)
export const SETTINGS_DROP = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat', 'relayIP', 'srvMode', 'srvScope', 'srvPolAt', 'fenceTok'];
export function stripSettings(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const c = JSON.parse(JSON.stringify(o));
  for (const k of SETTINGS_DROP) delete c[k];
  return c;
}
