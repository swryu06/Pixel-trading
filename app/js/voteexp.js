// 🧪 v228.251 찬성 중복 비교 (이 칸은 기록만 · AI 0원 · 같은 규칙이 v228.252부터 실전 결재에 켜짐 acesign.js ksVote): 회의 기록을 읽어 다시 셈 → 따로 저장 안 함
//  지금 통과(점수 ≥ 기준 · 찬성 3명↑)한 후보 중 ① 재윤·하준이 둘 다 + 면 평균 1표로 셌을 때 ② 헌재가 0점이면 뺐을 때 1시간 뒤 결과
//  붙인 때(from) 뒤 기록만 셈 (이 규칙을 고를 때 본 옛 기록은 안 섞음)
import { tnRows } from './tourney.js';
import { CS_STAFF } from './consensus.js';
import { load } from './store.js';
export const VE = Object.freeze({ from: Date.parse('2027-01-01T12:00:00+09:00'), cut: 30, all: 100, boot: 1000, lo: 0.05 });
const D = CS_STAFF.indexOf('DIANA'), T = CS_STAFF.indexOf('TAPE'), L = CS_STAFF.indexOf('LEVI'), fin = v => typeof v === 'number' && Number.isFinite(v);
const up = v => v.filter(x => x > 0).length, both = v => v[D] > 0 && v[T] > 0;
export const veOne = r => up(r.v) - (both(r.v) ? 1 : 0) >= 3 && r.total - (both(r.v) ? (r.v[D] + r.v[T]) / 2 : 0) >= r.need;
export const veLevi = r => r.v[L] !== 0;
export function veRows(preds, from = VE.from) {
  const k = (t, m) => `${t}|${m}`, by = new Map((preds || []).filter(p => p?.src === 'TEAM' && fin(p.total) && fin(p.need)).map(p => [k(p.at, p.market), p]));
  return tnRows(preds, from).filter(r => fin(r.y) && r.pass && up(r.v) >= 3).map(r => { const p = by.get(k(r.at, r.m)); return p ? { t: r.t, y: r.y, v: r.v, total: p.total, need: p.need } : null; }).filter(Boolean);
}
const sum = X => ({ n: X.length, win: X.length ? X.filter(r => r.y > 0).length / X.length : 0, per: X.length ? Math.round(X.reduce((a, r) => a + r.y, 0) / X.length * 1000) / 10 : null }); // 1% = 1만원당 100원
// 나아진 폭의 아래쪽 5% (같은 시간 회의끼리 묶어 다시 뽑기) · 0 보다 크면 운이 아닐 만함
export function veJudge(R, f) {
  const cut = R.filter(r => !f(r)).length; if (cut < VE.cut || R.length < VE.all || cut === R.length) return null;
  const B = new Map(); for (const r of R) { const h = Math.floor(r.t / 36e5), b = B.get(h) || [0, 0, 0, 0]; b[0] += r.y; b[1]++; if (f(r)) { b[2] += r.y; b[3]++; } B.set(h, b); }
  const G = [...B.values()], g = []; let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < VE.boot; i++) { let a = 0, n = 0, b = 0, m = 0; for (let j = 0; j < G.length; j++) { const x = G[Math.floor(rnd() * G.length)]; a += x[0]; n += x[1]; b += x[2]; m += x[3]; } if (n && m) g.push(b / m - a / n); }
  g.sort((a, b) => a - b); return { ok: g[Math.floor(g.length * VE.lo)] > 0 ? 1 : 0 };
}
export function veSum(R) { const k = f => { const x = sum(R.filter(f)); return { ...x, j: veJudge(R, f) }; }; return { now: sum(R), one: k(veOne), levi: k(veLevi), two: k(r => veOne(r) && veLevi(r)) }; }
let C = { k: '', r: null };
export function veNow() { let P; try { P = load('preds', []); } catch { P = []; } const R = veRows(P), k = `${R.length}|${R[0]?.t}|${R.at(-1)?.t}`; if (C.k !== k) C = { k, r: veSum(R) }; return C.r; }
export function veHtml(x, { art = '', badge = '' } = {}) {
  const w = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}원`), row = (k, a) => `<tr><td>${k}</td><td>${a.n}번</td><td>${a.n ? `${Math.round(a.win * 100)}%` : '—'}</td><td class="${a.per > 0 ? 'zup' : a.per < 0 ? 'zdn' : ''}">${w(a.per)}</td></tr>`;
  const say = (k, a) => (a.j ? `<p class="cl"><b>판사</b> ${k}: ${a.j.ok ? '✅ 예전보다 나아요.' : '❌ 아직 나아졌다고 못 해요.'}</p>` : `<p class="note">${k}: 빠진 것 ${x.now.n - a.n}/${VE.cut}번 · 전체 ${Math.min(x.now.n, VE.all)}/${VE.all}번 모이면 판결해요.</p>`);
  return `<div class="zc"><div class="zh">${art}<h3>🗳 찬성 중복 비교</h3>${badge}</div>${x?.now?.n ? `<table class="zt"><tr><th>1시간 뒤</th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${row('예전 기준', x.now)}${row('재윤·하준을 1표로', x.one)}${row('헌재 0점은 빼고', x.levi)}${row('둘 다', x.two)}</table>${say('재윤·하준 1표', x.one)}${say('헌재 0점 빼기', x.levi)}${say('둘 다', x.two)}` : '<p class="empty">모으는 중이에요. 회의에서 점수와 찬성 수를 통과한 후보가 나오면 쌓여요.</p>'}<p class="note">지금 실전 결재는 '둘 다'를 써요 (⚙ 설정 → 🗳 찬성 새 규칙). 여기는 회의 후보 전체로 잰 비교예요. 진짜 매매가 아니라 1시간 뒤 값으로 잰 결과예요.</p></div>`;
}
