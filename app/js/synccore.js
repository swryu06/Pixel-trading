// 🔁 v227 폰 ⇄ 서버 기록 맞추기의 공통 계산 (server/synccore.mjs 와 같은 계산 · 시험이 둘을 같은 값으로 비교)
//  fnv2: 글자 그대로의 짧은 지문 · rowId: store.js 와 같은 줄 이름표 · diffRows/applyOps: 큰 목록은 바뀐 줄만 보냄
//  classify: 어떤 기록을 보내나 ('auth' 매매 주인 것 · 'learn' 학습 기록 · 'deny' 절대 안 보냄)

export const NEWEST_FIRST = ['chiefLog'];
const NF = new Set(NEWEST_FIRST);

// FNV-1a 32비트 두 번 (시작 값만 다름) + 길이 → '<16hex>:<len>' · 글자 단위(UTF-16) 그대로
export function fnv2(str) {
  const s = String(str ?? '');
  let a = 0x811c9dc5, b = 0x050c5d1f;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619) >>> 0;
    b = Math.imul(b ^ c, 16777619) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0') + ':' + s.length;
}

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// store.js rowId 와 글자까지 같은 규칙
export function rowId(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return 'j' + JSON.stringify(x);
  if (x.id != null) return 'i' + x.id + '|' + (x.m ?? x.market ?? '');
  if (typeof x.src === 'string' && x.at != null && x.market != null) return 'p' + [x.src, x.at, x.market, x.horizonH ?? ''].join('|');
  if (typeof x.d === 'string' && x.r && typeof x.r === 'object') return 'd' + x.d;
  { const mk = x.market ?? x.m; if (x.src == null && x.at != null && mk != null) return 'a' + x.at + '|' + mk + '|' + (x.pid ?? ''); }
  return 'j' + JSON.stringify(x);
}

// 바뀐 줄 적용: 1) id 로 지움 (앞에서부터 한 번에 하나) 2) 남은 같은 id 자리에 바꿔 넣음 (차례대로) 3) 없으면 새 줄 (뒤 · 최신이 앞인 기록은 앞)
//  모양이 틀리면 throw (받는 쪽이 지문을 다시 보고 되돌림)
export function applyOps(raw, ops, newestFirst = false) {
  const a = raw == null || raw === '' ? [] : JSON.parse(raw);
  if (!Array.isArray(a)) throw new Error('목록이 아님');
  const del = Array.isArray(ops?.del) ? ops.del : [], put = Array.isArray(ops?.put) ? ops.put : [];
  let out = a;
  if (del.length) {
    const want = new Map();
    for (const id of del) want.set(String(id), (want.get(String(id)) || 0) + 1);
    out = [];
    for (const x of a) { const k = rowId(x), n = want.get(k) || 0; if (n > 0) want.set(k, n - 1); else out.push(x); }
  } else out = a.slice();
  const at = new Map();
  out.forEach((x, i) => { const k = rowId(x); if (at.has(k)) at.get(k).push(i); else at.set(k, [i]); });
  const used = new Map(), add = [];
  for (const p of put) {
    if (!Array.isArray(p) || p.length < 2) throw new Error('줄 모양이 틀림');
    const k = String(p[0]), row = JSON.parse(p[1]), ix = at.get(k), u = used.get(k) || 0;
    if (ix && u < ix.length) { out[ix[u]] = row; used.set(k, u + 1); } else add.push(row);
  }
  return JSON.stringify(newestFirst ? [...add, ...out] : [...out, ...add]);
}

// 지난번 보낸 줄 목록(prev: [[rowId, 줄 지문], ...] 차례 그대로)과 지금 목록 비교 → { ops | null (통째로 보내야 함), map (지금 줄 목록) }
//  ops 를 지난 목록에 적용해 지금 목록과 차례·지문이 같을 때만 ops (끼워 넣기·정렬 등은 통째로)
export function diffRows(prev, arr, newestFirst = false) {
  const cur = (Array.isArray(arr) ? arr : []).map(x => { const j = JSON.stringify(x); return [rowId(x), fnv2(j), j]; });
  const map = cur.map(([k, h]) => [k, h]);
  if (!Array.isArray(prev)) return { ops: null, map };
  const cntP = new Map(), cntC = new Map();
  for (const [k] of prev) cntP.set(k, (cntP.get(k) || 0) + 1);
  for (const [k] of cur) cntC.set(k, (cntC.get(k) || 0) + 1);
  const del = [];
  for (const [k, n] of cntP) { const m = cntC.get(k) || 0; for (let i = m; i < n; i++) del.push(k); }
  // 지운 뒤 남은 지난 줄 (앞에서부터 지움)
  const left = new Map(); for (const k of del) left.set(k, (left.get(k) || 0) + 1);
  const rest = [];
  for (const [k, h] of prev) { const n = left.get(k) || 0; if (n > 0) left.set(k, n - 1); else rest.push([k, h]); }
  const restBy = new Map(); for (const [k, h] of rest) { if (!restBy.has(k)) restBy.set(k, []); restBy.get(k).push(h); }
  const seen = new Map(), put = [];
  // 같은 id 의 k 번째 줄이 바뀌었으면 그 앞 줄까지 같이 보냄 (받는 쪽은 차례대로 바꿔 넣음)
  const lastDiff = new Map();
  for (const [k, h] of cur) { const i = seen.get(k) || 0; seen.set(k, i + 1); const r = restBy.get(k); if (!r || i >= r.length || r[i] !== h) lastDiff.set(k, i); }
  seen.clear();
  for (const [k, h, j] of cur) { const i = seen.get(k) || 0; seen.set(k, i + 1); const r = restBy.get(k); if ((lastDiff.get(k) ?? -1) >= i || !r || i >= r.length) put.push([k, j]); }
  const ops = { del, put };
  // 확인: 지난 목록에 ops 를 적용하면 지금 목록과 같아야 함 (id·지문 차례)
  const sim = simulate(prev, ops, cur, newestFirst);
  return sim ? { ops, map } : { ops: null, map };
}
function simulate(prev, ops, cur, newestFirst) {
  const want = new Map(); for (const k of ops.del) want.set(k, (want.get(k) || 0) + 1);
  const out = [];
  for (const [k, h] of prev) { const n = want.get(k) || 0; if (n > 0) want.set(k, n - 1); else out.push([k, h]); }
  const at = new Map(); out.forEach(([k], i) => { if (!at.has(k)) at.set(k, []); at.get(k).push(i); });
  const used = new Map(), add = [];
  for (const [k, j] of ops.put) { const h = fnv2(j), ix = at.get(k), u = used.get(k) || 0; if (ix && u < ix.length) { out[ix[u]] = [k, h]; used.set(k, u + 1); } else add.push([k, h]); }
  const res = newestFirst ? [...add, ...out] : [...out, ...add];
  if (res.length !== cur.length) return false;
  for (let i = 0; i < res.length; i++) if (res[i][0] !== cur[i][0] || res[i][1] !== cur[i][1]) return false;
  return true;
}
export const isNewestFirst = k => NF.has(k);

// ── 기록 나누기
export const AUTH_KEYS = Object.freeze(['state', 'settings', 'journal', 'run', 'lastTick', 'tgSent', 'deskSt', 'deskLog', 'huntSt']);
export const DENY_KEYS = Object.freeze(['srvHost', 'srvRun', 'srvLease', 'devId', 'leaseMe', 'syncMeta', 'leaseOn',
  'tgStat', 'idbAsk', 'idbGone', 'idbUsed', '__room', 'quotaLog', 'errlog', 'errdays', 'fold', 'chartSel', 'sui', 'o3d', 'dashUi',
  'cacheSeen', 'newsCache', 'mcap', 'aicache', 'bkDay']);
const AUTH = new Set(AUTH_KEYS), DENY = new Set(DENY_KEYS);
// key: 'pt.' 뺀 이름 ('run' 은 만든 이름) · 'pt.' 로 시작하는 원래 이름도 받음
export function classify(key) {
  let k = String(key ?? '');
  if (k.startsWith('pt.')) k = k.slice(3);
  else if (k !== 'run' && /\./.test(k)) return 'deny';
  if (!k || !/^[A-Za-z0-9_]+$/.test(k)) return 'deny';
  if (DENY.has(k)) return 'deny';
  if (AUTH.has(k)) return 'auth';
  return 'learn';
}
// 설정에서 늘 빼는 칸 (키 · 서버 주소 · 서버 모드 · 넘겨받기 범위: 이 기계 것)
export const SETTINGS_DROP = Object.freeze(['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat', 'relayIP', 'srvMode', 'srvScope']);
export function stripSettings(o) {
  if (!isObj(o)) return {};
  const c = JSON.parse(JSON.stringify(o));
  for (const k of SETTINGS_DROP) delete c[k];
  return c;
}
// (e, s) 비교: 앞이 크면 1
export const cmpES = (a, b) => ((+a?.e || 0) - (+b?.e || 0)) || ((+a?.s || 0) - (+b?.s || 0));
