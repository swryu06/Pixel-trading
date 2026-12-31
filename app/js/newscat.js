// 📰 v228.46 뉴스 종류별 실제 영향 (코드 · AI 0원): 기찬(NOVA) 뉴스가 붙은 후보를 종류(상장·유의·제휴·해킹·소각·언락·이벤트·규제·실적·기타)로 나눔
//  · 종류: 기찬 태그(cat)가 있으면 그것 · 없으면 한글·영어 낱말 규칙
//  · 1시간 채점(xr) 때 같은 5분봉으로 5·30·60분 실제 수익(비용 뺌) 기록 (n5·n30·n60 · 새 요청 없음)
//  · 종류별 평균 → 전체 평균 쪽으로 k=8 줄임 → 기찬 점수 몫 ×0.5~1.5 (부호는 절대 안 바뀜 · 해킹·유의 악재는 덜 나쁘게 안 만듦)
//  · 그림자: 점수판 줄에 nc(종류)·ncD(바뀌었을 몫) 기록 → 증명(뉴스 후보 30↑ · 회의 1등 xr 차이 t>1) → 실전 (⚙ newsCal auto)
//  · 실전 뒤 뉴스 매수 20번 합 < 0 이고 그림자(원래 점수)보다 못하면 3일 되돌림
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, isEvidenceTeam } from './store.js';

export const NC = Object.freeze({ k: 8, minAll: 8, ref: 1, sMin: 0.5, sMax: 1.5, last: 800, proofN: 30, proofT: 1, revN: 20, restDays: 3, memoMs: 10 * 60e3, teamMs: 20 * 60e3, st: 'newsCalSt' });
export const NC_CATS = ['delist', 'hack', 'listing', 'unlock', 'burn', 'partner', 'event', 'reg', 'earn', 'other'];
export const NC_KO = { delist: '상폐·유의', hack: '해킹', listing: '상장', unlock: '언락·물량', burn: '소각·바이백', partner: '제휴', event: '이벤트·에어드랍', reg: '규제', earn: '실적·업데이트', other: '기타' };
export const NC_HARD = new Set(['delist', 'hack']); // 큰 악재: 덜 나쁘게·좋게 바꾸지 않음
// 낱말 규칙 (앞에서부터 · 상장폐지가 상장보다 먼저)
const RULES = [
  ['delist', /상장\s?폐지|상폐|거래\s?지원\s?종료|유의\s?종목|투자\s?유의|투자\s?경고|유의\s?지정|경고\s?지정|delist|trading\s+halt|caution|warning/i],
  ['hack', /해킹|탈취|익스플로잇|취약점|도난|exploit|hack|drain|stolen|breach/i],
  ['listing', /신규\s?상장|상장|원화\s?마켓\s?추가|마켓\s?추가|listing|listed|will\s+list/i],
  ['unlock', /언락|락업\s?해제|물량\s?해제|토큰\s?해제|대량\s?(이체|입금|매도)|물량|unlock|vesting/i],
  ['burn', /소각|바이백|자사주|buy\s?back|burn/i],
  ['partner', /제휴|파트너십|협력|협약|MOU|partnership|partner|integrat/i],
  ['event', /에어드[랍롭]|이벤트|스테이킹|리워드|프로모션|airdrop|staking|event|reward/i],
  ['reg', /규제|금융위|금감원|소송|제재|법안|기소|SEC|regulat|lawsuit|ban\b|sanction/i],
  ['earn', /실적|업데이트|업그레이드|메인넷|하드포크|로드맵|출시|earnings|upgrade|mainnet|launch|release|roadmap/i],
];
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r3 = v => Math.round(v * 1e3) / 1e3;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

export const ncMode = cfg => (['shadow', 'off'].includes(cfg?.newsCal) ? cfg.newsCal : 'auto');
// 글 → 종류 (없으면 null)
export function ncOfText(text) {
  const t = String(text || '');
  if (!t.trim()) return null;
  for (const [c, re] of RULES) if (re.test(t)) return c;
  return 'other';
}
// 기찬 보고서(n) 안 이 코인 뉴스 → 종류 (기찬 태그 cat/category 먼저 · 여러 개면 규칙 순서상 앞의 것) · 기사 없으면 0 아닌 점수+근거 글로 · 둘 다 없으면 null
export function ncOf(market, n) {
  const news = (n?.news || []).filter(x => x && x.market === market);
  const it = (n?.items || []).find(i => i?.market === market);
  const cats = [];
  for (const x of news) { const tag = String(x.cat || x.category || ''); cats.push(NC_CATS.includes(tag) ? tag : ncOfText(`${x.title || ''} ${x.summary || ''}`)); }
  if (!news.length && it && it.evidence?.length && fin(+it.score) && +it.score !== 0) cats.push(ncOfText(`${it.view || ''} ${(it.evidence || []).join(' ')}`));
  const ok = cats.filter(Boolean);
  if (!ok.length) return null;
  return NC_CATS.find(c => ok.includes(c)) || 'other';
}
// 📏 5·30·60분 실제 수익 (비용 뺌) · w: 회의 뒤 5분봉 (journal 1시간 채점과 같은 봉)
export function ncRet(p, w) {
  if (!p?.nc || !(p.price > 0) || !Array.isArray(w)) return p;
  const rt = +p.rt || 0, at = i => (w[i] && w[i].close > 0 ? r3((w[i].close / p.price - 1) * 100 - rt) : null);
  if (w.length >= 1) p.n5 = at(0);
  if (w.length >= 6) p.n30 = at(5);
  if (w.length >= 12) p.n60 = at(11); else if (w.length >= 11) p.n60 = at(w.length - 1);
  return p;
}
const rowsOf = list => (Array.isArray(list) ? list : load('preds', [])).filter(p => isEvidenceTeam(p));
// 종류별 평균 (60분 · 5·30분은 보기만) · 줄인 값 est = (n·평균 + k·전체)/(n+k)
export function ncLearn(list = null, upTo = Infinity) {
  const rs = rowsOf(list).filter(p => p.nc && fin(p.n60) && Date.parse(p.at) < upTo).slice(-NC.last);
  const all = mean(rs.map(p => p.n60));
  const cats = {};
  for (const c of NC_CATS) {
    const a = rs.filter(p => p.nc === c); if (!a.length) continue;
    const m = mean(a.map(p => p.n60)), av = k => { const v = a.map(p => p[k]).filter(fin); return v.length ? r3(mean(v)) : null; };
    cats[c] = { n: a.length, m: r3(m), est: r3((a.length * m + NC.k * all) / (a.length + NC.k)), n5: av('n5'), n30: av('n30') };
  }
  return { n: rs.length, all: r3(all), cats };
}
let memo = { at: 0, v: null };
export const _resetNc = () => { memo = { at: 0, v: null }; };
const learned = (now = Date.now()) => { if (!memo.v || now - memo.at > NC.memoMs) memo = { at: now, v: ncLearn() }; return memo.v; };
// 기찬 몫 c(점수판에 실제로 더한 값) → 종류로 맞춘 배수 (0.5~1.5 · 부호 그대로)
export function ncScale(cat, c, L) {
  const e = L?.cats?.[cat];
  if (!cat || !fin(c) || c === 0 || !e || (L?.n || 0) < NC.minAll) return 1;
  let s = clamp(1 + Math.sign(c) * (e.est - L.all) / NC.ref, NC.sMin, NC.sMax);
  if (NC_HARD.has(cat)) s = c < 0 ? Math.max(1, s) : Math.min(1, s); // 큰 악재: 덜 나쁘게·더 좋게 안 함
  return r3(s);
}
// 상태 (shadow → act → rest 3일 → shadow · from 뒤 줄만 다시 셈)
export const ncState = () => load(NC.st, { ph: 'shadow', from: 0 }) || { ph: 'shadow', from: 0 };
export const ncAct = (cfg, now = Date.now()) => ncMode(cfg) === 'auto' && ncState().ph === 'act' && !(ncState().until > now);
// 회의 1등 비교: 원래 점수 1등 vs 맞춘 점수 1등의 xr 차이 (회의마다) → 평균·t
export function ncProof(list = null, from = 0) {
  const rs = rowsOf(list).filter(p => fin(p.xr) && fin(p.total) && fin(p.ncD) && Date.parse(p.at) >= from).slice(-NC.last);
  return pairT(rs, p => p.total - (p.ncA ? p.ncD : 0), p => p.total + (p.ncA ? 0 : p.ncD), p => !!p.nc);
}
// 공용: 회의(at)마다 두 점수의 1등 xr 차이 · cnt(p) 인 줄 수
export function pairT(rs, raw, alt, cnt) {
  const g = new Map();
  for (const p of rs) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  const ds = []; let n = 0;
  for (const arr of g.values()) {
    if (arr.length < 2 || !arr.some(cnt)) continue;
    n += arr.filter(cnt).length;
    const top = f => arr.reduce((a, p) => (f(p) > f(a) ? p : a), arr[0]);
    ds.push(top(alt).xr - top(raw).xr);
  }
  const m = mean(ds), sd = ds.length > 1 ? Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (ds.length - 1)) : 0;
  return { n, meets: ds.length, d: r3(m), t: sd > 0 ? +(m / (sd / Math.sqrt(ds.length))).toFixed(2) : null };
}
// 🧮 v228.92 증명 심판용: 회의마다 { at, m(다른 점수 1등 코인), v(1등 xr 차이) } (pairT 와 같은 묶음)
export function pairRows(rs, raw, alt, cnt) {
  const g = new Map(), out = [];
  for (const p of rs || []) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  for (const [at, arr] of g) {
    if (arr.length < 2 || !arr.some(cnt)) continue;
    const top = f => arr.reduce((a, p) => (f(p) > f(a) ? p : a), arr[0]), b = top(alt);
    out.push({ at: Date.parse(at) || 0, m: b.market || '', v: b.xr - top(raw).xr, k: `meet|${at}` });
  }
  return out;
}
export const proofOk = (P, needN) => P.n >= needN && P.d > 0 && P.t != null && P.t > NC.proofT;
// 되돌림: 실전(act) 뒤 실제 매수 줄(합계 ≥ 기준) 최근 revN 번 합 < 0 이고, 같은 기간 원래 점수로 샀을 줄 합보다 못함
export function revertOf(rs, { flag, delta, n = NC.revN }) {
  const ok = rs.filter(p => p[flag] && fin(p.xr) && fin(p.total) && fin(p.need));
  const buys = ok.filter(p => p.total >= p.need).slice(-n);
  if (buys.length < n) return { n: buys.length, off: false };
  const t0 = Date.parse(buys[0].at), win = ok.filter(p => Date.parse(p.at) >= t0);
  const sum = r3(buys.reduce((s, p) => s + p.xr, 0)), raw = r3(win.filter(p => p.total - delta(p) >= p.need).reduce((s, p) => s + p.xr, 0));
  return { n: buys.length, sum, raw, off: sum < 0 && sum < raw };
}
// ⏱ 회의마다 한 번 (아무 일 없으면 null · 바뀌면 { say })
export function ncTick(cfg, now = Date.now(), list = null) {
  if (ncMode(cfg) !== 'auto') return null;
  const st = ncState();
  if (st.ph === 'rest') { if (now < (st.until || 0)) return null; save(NC.st, { ph: 'shadow', from: st.until || now }); return { say: '📰 뉴스 종류 맞춤: 3일 쉼 끝 · 다시 그림자로 증명부터' }; }
  if (st.ph === 'act') {
    const rs = rowsOf(list).filter(p => Date.parse(p.at) >= (st.at || 0) && p.nc);
    const rv = revertOf(rs, { flag: 'ncA', delta: p => p.ncD || 0 });
    if (!rv.off) return null;
    const until = now + NC.restDays * 86400e3;
    save(NC.st, { ph: 'rest', until, at: st.at, rv });
    return { say: `📰 뉴스 종류 맞춤 되돌림: 뉴스 매수 ${rv.n}번 합 ${rv.sum}% < 0 · 원래 점수였으면 ${rv.raw}% → ${NC.restDays}일 원래 점수` };
  }
  const P = ncProof(list, st.from || 0);
  if (!proofOk(P, NC.proofN)) return null;
  if (!refOk('newsCal', () => ({ rows: pairRows(rowsOf(list).filter(p => fin(p.xr) && fin(p.total) && fin(p.ncD) && Date.parse(p.at) >= (st.from || 0)).slice(-NC.last), p => p.total - (p.ncA ? p.ncD : 0), p => p.total + (p.ncA ? 0 : p.ncD), p => !!p.nc), t: P.t, df: P.meets - 1 }), { ko: '📰 뉴스 종류 맞춤', now })) return null; // 🧮 v228.92 심판 보류 → 그림자 그대로
  save(NC.st, { ph: 'act', at: now, P });
  return { say: `📰 뉴스 종류 맞춤 실전: 뉴스 후보 ${P.n}개 · 회의 ${P.meets}번 1등 차이 +${P.d}% (t ${P.t}) → 기찬 점수 몫을 종류별로 ×0.5~1.5` };
}
// 🧾 회의 점수판에 붙이기: board 줄마다 종류·바뀔 몫 · 실전이면 합계에 더함 · novaC(m) = 실제로 더한 기찬 몫
const team = new Map();
export function ncBoard(board, n, cfg, novaC, now = Date.now()) {
  if (!Array.isArray(board)) return 0;
  for (const b of board) if (b?.market) team.delete(b.market); // 🔧 검사: 지난 회의 칸이 뉴스 없는 이번 줄에 붙지 않게 먼저 지움
  if (ncMode(cfg) === 'off') return 0;
  const L = learned(now), act = ncAct(cfg, now);
  let k = 0;
  for (const b of board) {
    if (!b || b.ai0 || b.pre) continue;
    const cat = ncOf(b.market, n); if (!cat) continue;
    const c = +novaC(b.market) || 0, s = ncScale(cat, c, L), d = r3(c * s - c);
    if (act && d) { b.total = +(b.total + d).toFixed(2); if (fin(b.t0)) b.t0 = +(b.t0 + d).toFixed(2); }
    b.nc = cat; b.ncD = d; if (act) b.ncA = 1;
    team.set(b.market, { at: now, v: { nc: cat, ncD: d, ...(act ? { ncA: 1 } : {}) } });
    k++;
  }
  return k;
}
// 점수판 기록 줄에 붙는 칸 (v175Team 이 부름 · 20분 안 회의 것만)
export function ncTeam(market, now = Date.now()) { const x = team.get(market); return x && now - x.at <= NC.teamMs ? x.v : {}; }
export const _resetNcTeam = () => team.clear();
// 📋 장치 현황판 한 줄
export function ncLine(cfg, now = Date.now(), list = null) {
  const md = ncMode(cfg);
  if (md === 'off') return '📰 뉴스 종류 맞춤: ⚙ 끔';
  const st = ncState(), L = list ? ncLearn(list) : learned(now), P = ncProof(list, st.from || 0);
  const top = Object.entries(L.cats).sort((a, b) => b[1].n - a[1].n).slice(0, 4).map(([c, e]) => `${NC_KO[c]} ${e.n}건 ${e.m > 0 ? '+' : ''}${e.m}%`).join(' · ');
  const ph = md === 'shadow' ? '그림자만' : st.ph === 'act' ? '✅ 실전' : st.ph === 'rest' && now < (st.until || 0) ? `↩ 쉼 ~${new Date(st.until + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}` : `그림자 (증명 ${P.n}/${NC.proofN} · t ${P.t ?? '—'})`;
  return `📰 뉴스 종류 맞춤: ${ph} · 60분 결과 ${L.n}건${top ? ` (${top})` : ''}`;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const ncHtml = (cfg, now = Date.now()) => { try { return `<p class="note newscat">${esc(ncLine(cfg, now))}</p>`; } catch { return ''; } };
