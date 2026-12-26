// 💾 v228.20 서버 모드: 직원별 캐시 통계 요약 (서버 페이지 → 폰)
//  폰의 'aicache' 는 서버와 동기화하지 않음 (기기마다 다름) → 서버 모드 폰의 🧠 AI 비용 카드 💾 캐시 · 저장 · 📤 출력 · 📏 최대 칸은
//  서버가 보낸 이 요약으로 그림 (원 금액은 원래대로 서버 aicost)
//  모양: { d: 서버 날짜, w: { 키: [n, days, pct, wrPct, h1Pct, outPct, max, read?1:0, wr?1:0, mk, mk0, 오늘 n, 오늘 pct, 오늘 sv(원)] } }
export const AC = Object.freeze({ ms: 5000, max: 3000, keys: 40 });
const KEY_RE = /^[A-Z][A-Z0-9_]{0,23}$/;
// '기타' (who 없이 부른 AI) 는 줄에서 ASCII 키 'ETC' 로 보냄 (키 검사를 지나도록) · 폰에서 다시 '기타'
const ETC = Object.freeze({ ko: '기타', key: 'ETC' });
// 🧪 싼 모델 그림자 (cheapsh.js CS.costWho) 도 같은 식으로 ASCII 'CSHADOW' 로 보냄 · 폰에서 원래 이름으로 (안 그러면 '기타'에 섞임)
export const CSH = Object.freeze({ ko: '🧪 싼 모델 그림자', key: 'CSHADOW' });
const OUT = { [ETC.ko]: ETC.key, [CSH.ko]: CSH.key }, IN = { [ETC.key]: ETC.ko, [CSH.key]: CSH.ko };
const keyOut = k => (Object.hasOwn(OUT, k) ? OUT[k] : k), keyIn = k => (Object.hasOwn(IN, k) ? IN[k] : k);
const int = v => (Number.isFinite(+v) ? Math.round(+v) : null);
const pct = v => (v == null || !Number.isFinite(+v) ? null : Math.max(0, Math.min(100, Math.round(+v))));

// wk = cacheByAgent(7일 전) · td = cacheByAgent(오늘) (journal.js 와 같은 모양)
export function acPack(wk = {}, td = {}, day = '') {
  const rows = Object.entries(wk || {}).filter(([k, c]) => KEY_RE.test(keyOut(k)) && !(Object.hasOwn(IN, k) && IN[k] in (wk || {})) && c && c.n > 0).sort((a, b) => (b[1].n || 0) - (a[1].n || 0)).slice(0, AC.keys);
  const w = {};
  for (const [k, c] of rows) {
    const t = td?.[k] || null;
    w[keyOut(k)] = [int(c.n) || 0, int(c.days) || 0, pct(c.pct), pct(c.wrPct), pct(c.h1Pct), pct(c.outPct), int(c.max) || 0, c.read > 0 ? 1 : 0, c.wr > 0 ? 1 : 0, int(c.mk) || 0, int(c.mk0) || 0, int(t?.n) || 0, pct(t?.pct), int(t?.sv) || 0];
  }
  const out = { d: String(day || '').slice(0, 10), w };
  // 줄 크기 한도: 넘으면 적게 부른 직원부터 뺌
  while (JSON.stringify(out).length > AC.max && Object.keys(out.w).length) delete out.w[Object.keys(out.w).at(-1)];
  return out;
}

// 폰: 요약 → { cache, cacheT } (main.js 비용 카드가 쓰는 cacheByAgent 모양) · 이상한 값은 버림
export function acUnpack(ac) {
  const cache = {}, cacheT = {};
  if (!ac || typeof ac !== 'object' || !ac.w || typeof ac.w !== 'object') return { cache, cacheT, ok: false, d: '' };
  for (let [k, a] of Object.entries(ac.w)) {
    if (!KEY_RE.test(k) || !Array.isArray(a)) continue;
    const [n, days, p, wp, hp, op, max, read, wr, mk, mk0, tn, tp, sv] = a.map(v => (v == null ? null : +v));
    if (!(n > 0)) continue;
    k = keyIn(k);
    cache[k] = { n, days: days || 0, pct: p, wrPct: wp, h1Pct: hp, outPct: op, max: max || 0, read: read ? 1 : 0, wr: wr ? 1 : 0, mk: mk || 0, mk0: mk0 || 0 };
    if (tn > 0) cacheT[k] = { n: tn, pct: tp, sv: sv || 0 };
  }
  return { cache, cacheT, ok: true, d: typeof ac.d === 'string' ? ac.d.slice(0, 10) : '' };
}

// 🧾 v228.26 서버 모드: 직원별 AI 비용(원) 요약 (서버 페이지 → 폰)
//  폰의 'aicost' 는 화면용 동기화가 늦거나 빠질 수 있음 (사진: 오늘 0원 · 지난 직원 도현만 · 다인·태오·서진·민호 없음)
//  → 서버 모드 폰의 🧠 AI 비용 카드 오늘·최근 7일·비중·줄 목록은 이 요약으로 · 크기 한도 · 바뀔 때만
//  모양: { d: 서버 날짜, t: 서버 오늘 합계(st.day.aiKRW · 메뉴 'AI 오늘' 칩과 같은 값), k: [[키, 오늘 원, 7일 원], ...] (7일 큰 순) }
export const AW = Object.freeze({ max: 1800, rows: 40 });
// ct·cw = costByAgent(오늘)·costByAgent(7일 전) ([[키, 원]] · journal.js 와 같은 모양) · 이상한 키·넘친 줄은 '기타'(ETC)로 합침 (합계가 맞게)
export function awPack(ct = [], cw = [], day = '', dayAi = 0) {
  const td = new Map(), wk = new Map();
  const add = (m, k, v) => { if (!(+v > 0)) return; const kk = KEY_RE.test(keyOut(k)) ? keyOut(k) : ETC.key; m.set(kk, (m.get(kk) || 0) + +v); };
  for (const [k, v] of Array.isArray(ct) ? ct : []) add(td, k, v);
  for (const [k, v] of Array.isArray(cw) ? cw : []) add(wk, k, v);
  for (const [k, v] of td) if (!wk.has(k)) wk.set(k, v); // 오늘 것은 7일에도 들어감 (날짜 경계에서 빠지지 않게)
  let rows = [...wk].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, w]) => [k, Math.round(td.get(k) || 0), Math.round(w)]);
  const fold = n => { // 뒤쪽(적게 쓴) 줄을 ETC 로 합침
    const keep = rows.slice(0, n).filter(r => r[0] !== ETC.key), rest = rows.slice(n).concat(rows.slice(0, n).filter(r => r[0] === ETC.key));
    if (rest.length) keep.push([ETC.key, rest.reduce((s, r) => s + r[1], 0), rest.reduce((s, r) => s + r[2], 0)]);
    return keep;
  };
  if (rows.length > AW.rows) rows = fold(AW.rows - 1);
  const out = () => ({ d: String(day || '').slice(0, 10), t: Math.max(0, Math.round(+dayAi || 0)), k: rows });
  while (JSON.stringify(out()).length > AW.max && rows.length > 1) rows = fold(rows.length - 2);
  return out();
}
// 폰: {ok, d, t, today: {키: 원}, rows: [[키, 7일 원]] (7일 큰 순)} · 받은 게 없거나 모양이 틀리면 ok:false
export function awUnpack(aw) {
  if (!aw || typeof aw !== 'object' || !Array.isArray(aw.k)) return { ok: false, d: '', t: 0, today: {}, rows: [] };
  const today = {}, rows = [];
  for (const r of aw.k.slice(0, AW.rows)) {
    if (!Array.isArray(r) || typeof r[0] !== 'string' || !KEY_RE.test(r[0])) continue;
    const k = keyIn(r[0]), a = Number.isFinite(+r[1]) ? Math.max(0, +r[1]) : 0, w = Number.isFinite(+r[2]) ? Math.max(0, +r[2]) : 0;
    if (k in today) continue;
    today[k] = a; rows.push([k, Math.max(w, a)]);
  }
  rows.sort((a, b) => b[1] - a[1]);
  return { ok: true, d: typeof aw.d === 'string' ? aw.d.slice(0, 10) : '', t: Number.isFinite(+aw.t) ? Math.max(0, +aw.t) : 0, today, rows };
}
// 🧾 v228.26 비용 카드 줄 고르기: 서버 요약(sc.ok)이 있으면 그것만 (이 폰의 낡은 aicost 는 안 봄) · 아니면 이 폰 기록 (local 은 늦게 읽음)
//  → { ct: [[키, 오늘 원]], cw: [[키, 7일 원]] (7일 큰 순), src: 'srv' | 'old'(예전 서버) | 'wait'(아직 못 받음) | 'local'(서버 모드 아님) }
export function costView(sc, local = {}) {
  if (sc?.ok) return { ct: Object.entries(sc.today || {}), cw: (sc.rows || []).slice(), src: 'srv' };
  const ct = typeof local.ct === 'function' ? local.ct() : [], cw = typeof local.cw === 'function' ? local.cw() : [];
  return { ct, cw, src: sc ? (sc.old ? 'old' : 'wait') : 'local' };
}
