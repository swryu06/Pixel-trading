// 💾 v228.20 서버 모드: 직원별 캐시 통계 요약 (서버 페이지 → 폰)
//  폰의 'aicache' 는 서버와 동기화하지 않음 (기기마다 다름) → 서버 모드 폰의 🧠 AI 비용 카드 💾 캐시 · 저장 · 📤 출력 · 📏 최대 칸은
//  서버가 보낸 이 요약으로 그림 (원 금액은 원래대로 서버 aicost)
//  모양: { d: 서버 날짜, w: { 키: [n, days, pct, wrPct, h1Pct, outPct, max, read?1:0, wr?1:0, mk, mk0, 오늘 n, 오늘 pct, 오늘 sv(원)] } }
export const AC = Object.freeze({ ms: 5000, max: 3000, keys: 40 });
const KEY_RE = /^[A-Z][A-Z0-9_]{0,23}$/;
// '기타' (who 없이 부른 AI) 는 줄에서 ASCII 키 'ETC' 로 보냄 (키 검사를 지나도록) · 폰에서 다시 '기타'
const ETC = Object.freeze({ ko: '기타', key: 'ETC' });
const keyOut = k => (k === ETC.ko ? ETC.key : k), keyIn = k => (k === ETC.key ? ETC.ko : k);
const int = v => (Number.isFinite(+v) ? Math.round(+v) : null);
const pct = v => (v == null || !Number.isFinite(+v) ? null : Math.max(0, Math.min(100, Math.round(+v))));

// wk = cacheByAgent(7일 전) · td = cacheByAgent(오늘) (journal.js 와 같은 모양)
export function acPack(wk = {}, td = {}, day = '') {
  const rows = Object.entries(wk || {}).filter(([k, c]) => KEY_RE.test(keyOut(k)) && !(k === ETC.key && ETC.ko in (wk || {})) && c && c.n > 0).sort((a, b) => (b[1].n || 0) - (a[1].n || 0)).slice(0, AC.keys);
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
