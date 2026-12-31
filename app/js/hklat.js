// ⏱ v228.85 1층 Haiku 직원 응답 시간 (대표님: "모든 하이쿠 깊게 애들 시간 줄여줘" → 얼마나 빨라졌는지 보이게)
//  회의 길의 Haiku 직원 (⚡ v228.87 보통 · 쉬는 묶음은 깊게)(토론 강혁·동헌 · 리스크 태오·민호·서진 · 기찬·영민 · 📝 다인은 빼기 (대표님))이 부를 때마다 걸린 시간과 결과를 셈
//  결과: ok(답 받음) · to(시간 초과 → 코드 길) · tr(잘림: max_tokens 8000 에 걸림 → 코드 길) · er(그 밖 오류)
//  📋 "⏱ Haiku 응답 시간" 한 줄 + 폰 보기 (작은 칸) · 지난 24시간만 · 메모리 + 작은 키 'hkLat' (증명 기록 아님 · 매매 판단에 안 씀)
import { load, save } from './store.js';

export const HL = Object.freeze({ key: 'hkLat', winMs: 24 * 3600e3, keep: 60, who: Object.freeze(['BULL', 'BEAR', 'AGGR', 'CONS', 'NEUT', 'NOVA', 'VIBE']) });
export const HL_KO = Object.freeze({ BULL: '강혁', BEAR: '동헌', AGGR: '태오', CONS: '민호', NEUT: '서진', NOVA: '기찬', VIBE: '영민' });
const KINDS = ['ok', 'to', 'tr', 'er'];
const fin = Number.isFinite;
let mem = null; // { who: [[초, 0.1초, 결과 번호], …] }

const clean = o => {
  const out = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  for (const w of HL.who) if (Array.isArray(o[w])) out[w] = o[w].filter(r => Array.isArray(r) && fin(+r[0]) && fin(+r[1]) && +r[1] >= 0 && KINDS[+r[2]]).slice(-HL.keep).map(r => [+r[0], +r[1], +r[2]]);
  return out;
};
const get = () => { if (!mem) { try { mem = clean(load(HL.key, {})); } catch { mem = {}; } } return mem; };
export const hlReset = () => { mem = {}; try { save(HL.key, {}); } catch { /* 메모리만 */ } };

// 결과 나누기: 시간 초과 · 잘림 · 그 밖 오류
export const hlKind = e => /응답이 잘림/.test(String(e?.message || '')) ? 'tr' : (e?.timeout || (!e?.status && (e?.name === 'APIConnectionTimeoutError' || /timed? ?out|시간 초과/i.test(e?.message || '')))) ? 'to' : 'er';

// 한 번 기록 (ms: 걸린 시간 · kind: ok|to|tr|er)
export function hlAdd(who, ms, kind = 'ok', now = Date.now()) {
  try {
    if (!HL.who.includes(who) || !fin(+ms) || ms < 0) return;
    const k = KINDS.indexOf(kind); if (k < 0) return;
    const m = get(), cut = Math.floor((now - HL.winMs) / 1e3);
    m[who] = [...(m[who] || []).filter(r => r[0] >= cut), [Math.floor(now / 1e3), Math.round(ms / 100), k]].slice(-HL.keep);
    save(HL.key, m);
  } catch { /* 셈만 · 회의는 그대로 */ }
}
// ⏱ 부름 하나를 재기: 답이면 ok (글 답이 잘렸으면 tr) · 오류면 결과를 적고 그대로 던짐 (부른 쪽이 코드 길로)
export async function hlTime(who, p, now = () => Date.now()) {
  const t0 = now();
  try { const r = await p; hlAdd(who, now() - t0, r?.stop === 'max_tokens' ? 'tr' : 'ok', now()); return r; }
  catch (e) { hlAdd(who, now() - t0, hlKind(e), now()); throw e; }
}

const q = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]; };
const sec = x => (x == null ? null : Math.round(x) / 10); // 0.1초 → 초 (소수 한 자리)
// 직원별 지난 24시간: { who: { n, p50(답 온 것), p90(시간 초과 포함), to, tr, er } (초) }
export function hlStats(now = Date.now(), m = get()) {
  const cut = Math.floor((now - HL.winMs) / 1e3), out = {};
  for (const w of HL.who) {
    const rs = (m?.[w] || []).filter(r => r[0] >= cut);
    if (!rs.length) continue;
    const ok = rs.filter(r => r[2] === 0 || r[2] === 2).map(r => r[1]); // 보통: 답이 온 것(잘림 포함)의 시간
    const slow = rs.filter(r => r[2] !== 3).map(r => r[1]); // 느릴 때: 시간 초과도 끊긴 시간으로 넣음 (늦은 부름을 빼면 실제보다 빨라 보임)
    const all = rs.map(r => r[1]);
    const ds = ok.length ? ok : all;
    out[w] = { n: rs.length, p50: sec(q(ds, 0.5)), p90: sec(q(slow.length ? slow : all, 0.9)), to: rs.filter(r => r[2] === 1).length, tr: rs.filter(r => r[2] === 2).length, er: rs.filter(r => r[2] === 3).length };
  }
  return out;
}
// ☁️ 서버 → 폰 (작은 칸: 직원 7명 × 숫자 6개)
export const hlSlim = (now = Date.now()) => { try { const s = hlStats(now); return Object.keys(s).length ? s : undefined; } catch { return undefined; } };
export function hlIn(M) {
  if (!M || typeof M !== 'object' || Array.isArray(M)) return null;
  const out = {};
  for (const w of HL.who) {
    const x = M[w]; if (!x || typeof x !== 'object') continue;
    const n = Math.max(0, Math.round(+x.n || 0)); if (!n) continue;
    const c = v => Math.max(0, Math.min(n, Math.round(+v || 0)));
    const s = v => (fin(+v) && +v >= 0 ? Math.min(600, Math.round(+v * 10) / 10) : null);
    out[w] = { n, p50: s(x.p50), p90: s(x.p90), to: c(x.to), tr: c(x.tr), er: c(x.er) };
  }
  return Object.keys(out).length ? out : null;
}
// 📋 한 줄: "⏱ Haiku 응답 시간 (24시간): 강혁 보통 12초 · 느릴 때 30초 · 시간 초과 1 · 잘림 1 / …"
export function hlLine(now = Date.now(), sv = null) {
  const s = sv ? hlIn(sv) || {} : hlStats(now);
  const ws = HL.who.filter(w => s[w]);
  if (!ws.length) return '⏱ Haiku 응답 시간 (24시간): 아직 기록 없음';
  return '⏱ Haiku 응답 시간 (24시간): ' + ws.map(w => { const x = s[w]; return `${HL_KO[w]} ${x.p50 ?? '—'}초/${x.p90 ?? '—'}초 (${x.n}번${x.to ? ` · 시간 초과 ${x.to}` : ''}${x.tr ? ` · 잘림 ${x.tr}` : ''}${x.er ? ` · 오류 ${x.er}` : ''})`; }).join(' · ') + ' · 보통/느릴 때';
}
