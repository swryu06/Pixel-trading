// 🤝 v197 합의 카드 (사무실 탭 · 그림만 · 결정·AI 지시문엔 안 씀)
//  대표님: "왜 코인 한 종목의 합의 결과만 보여줘?" → 마지막 회의의 합의 있는 후보 전부를 한 카드에
//  한 줄: '비트코인 5/6 · +0.30% · 🗣 토론함' + 6칸 점 (초록 산다 · 빨강 안 산다 · 회색 의견 없음) · 임시(배운 무게 없음) → '(임시)'
//  줄을 누르면 분석 직원 6명 표 · AI 직원이 안 본 후보는 맨 아래 'AI 안 봄 n개' (이름만 · 접힘)
//  사무실 1등 표지판·한 줄(office.consensus)은 그대로 (이 카드는 따로)
import { nameOf } from './names.js';
import { OUTCOME_LABEL } from './journal.js'; // 🧾 v228.216 서버가 다시 보낸 결과에 이유 글이 빠져도 이름표로
import { c67Chip } from './consensus.js'; // 🤝 v212 7명 · 6명 비교 칩
import { whyNote, whyText, whyPipe, whyOf, cnMath, NO_WHY } from './whynot.js'; // 🔍 v223 왜 안 샀나 한 줄

export const CN_KEY_ALL = 'cnAll';
export const CN_ORDER = ['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'TAPE']; // consensus.js votesOf 순서 (시완 · 기찬 · 민재 · 재윤 · 영민 · 헌재)
const MAX = 20;
const BK = new Set(['big', 'oth', 'half', 'src', 'band']); const BS = new Set(['n', 'y', 'j', 's', 'u', 'b', 'q', 'b5', 'b3', 'hi', 'b0']); // 🔓 v228.x 'src' 출처별 · bs 출처 글자 // 🤝 v228.x 바탕 크기별 칸 (cnbase.js)
const fin = x => x != null && x !== '' && Number.isFinite(+x);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r3 = x => Math.round(+x * 1000) / 1000;
export const pct = v => (!fin(v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${Math.abs(+v).toFixed(2)}%`);
// 📊 v226.4 점수 (그림만): t = 회의 점수판 합계 (최근 분석 후보 '+2.35점'과 같은 값) · sc = 직원 7명 원래 점수 (합의가 본 값 · 없으면 null)
const r2 = x => Math.round(+x * 100) / 100;
const bnd = (x, m) => (fin(x) ? r2(Math.max(-m, Math.min(m, +x))) : null);
const scOf = b => { const pa = b?.parts || {}, P = a => (fin(pa[a]) ? +pa[a] : null);
  return [fin(b?.knn) ? +b.knn : null, P('NOVA'), P('TB') ?? P('TARO') ?? P('TC'), P('DIANA'), P('VIBE'), P('LEVI'), P('TAPE')].map(x => bnd(x, 10)); }; // consensus.js votesOf 와 같은 칸 (자르기 전)
export const ptx = v => (!fin(v) ? '—' : `${+v > 0 ? '+' : ''}${+v}점`); // 점수판과 같은 모양
// 🔧 v226.4 검사: 직원 칸 점수 (좁은 폰에서 안 넘치게 '점' 뺌 · 시완은 기대 차이라 %p · 빼기는 −)
export const stx = (v, i) => (!fin(v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${Math.abs(+v)}${i === 0 ? '%p' : ''}`);
const dirOf = (row, i) => { const d = row.dirs?.[i]; if (fin(d)) return Math.sign(+d); const g = row.g?.[i]; return fin(g) ? Math.sign(+g) : 0; };

// 🤝 v228.17 순서: 찬성 수 → 점수 → 기대 수익 (대표님 요청 · 점수 없는 옛 기록은 맨 뒤)
const tOf = r => (fin(r?.t) ? +r.t : -1e9);
export const cnCmp = (a, b) => b.k - a.k || tOf(b) - tOf(a) || b.ev - a.ev;

// 회의 점수판 + 합의 Map → { at, rows, none } (순수)
//  rows: 합의 있는 후보 (k 큰 순 → 점수 큰 순 → 기대 큰 순) · none: AI 직원이 안 본 후보·합의 없는 후보 이름
//  res: [{ m, o }] 심사(토론)한 후보와 결과 (o: 'B' 통과 · 'H' 관망 · 'A' 피함)
//  🔍 v223 notes: 회의 notes (심사 안 한 이유) · res 항목의 st·w (멈춘 단계·이유) · main: 회의 결론 코인 → 줄마다 st·w (wv:1 = 회의 끝)
export function cnRows(board, cns, { picks = [], res = null, at = Date.now(), notes = null, main = null } = {}) {
  const nm = b => String(b?.name || picks.find(p => p.market === b?.market)?.name || String(b?.market || '').replace('KRW-', '')).slice(0, 20);
  const R = (Array.isArray(res) ? res : []).filter(x => x?.m), out = new Map(R.map(x => [x.m, x.o])), why = new Map(R.filter(x => x.w).map(x => [x.m, { st: x.st, w: x.w, ...(x.dp ? { dp: 1 } : {}) }])); // 🏅 v228.175 dp
  const done = !!notes && typeof notes === 'object';
  const wy = m => { try { return why.get(m) || (out.has(m) ? { ...NO_WHY } : done && notes[m] ? whyNote(notes[m]) : { ...NO_WHY }); } catch { return { ...NO_WHY }; } }; // 심사한 후보는 이유 셈이 실패해도 notes(승우 판정 글)로 안 돌림
  const rows = [], none = [], seen = new Set();
  for (const b of Array.isArray(board) ? board : []) {
    if (!b?.market || seen.has(b.market)) continue; seen.add(b.market);
    const c = b.ai0 ? null : cns?.get?.(b.market);
    if (!c || !fin(c.ev)) { none.push(nm(b)); continue; }
    const n = fin(c.n) ? +c.n : 6;
    rows.push({
      m: b.market, nm: nm(b), k: fin(c.k) ? +c.k : 0, n, ev: r3(c.ev), ...(fin(c.d) ? { d: +c.d } : {}), ...(c.raw ? { raw: 1 } : {}),
      ...(BK.has(c.bk) && fin(c.b) ? { bk: c.bk, bn: fin(c.bn) ? Math.round(+c.bn) : 0, b: r3(c.b), ...(c.bk === 'src' && BS.has(c.bs) ? { bs: c.bs } : {}) } : {}), // 🤝 v228.x 바탕 크기별 (대형 · 그 외 · 절반)
      ...(fin(b.total) ? { t: bnd(b.total, 50) } : {}), sc: scOf(b),
      ...(fin(c.sb) && +c.sb > 0 ? { sb: r2(Math.min(0.4, +c.sb)), sbS: String(c.sbS || '고정').slice(0, 16) } : {}), // 🏅 v228.x 점수 가산 (합의 기대에 이미 더함)
      g: CN_ORDER.map((_, i) => (fin(c.g?.[i]) ? +c.g[i] : null)), dirs: CN_ORDER.map((_, i) => (fin(c.dirs?.[i]) ? Math.sign(+c.dirs[i]) : null)),
      ...(out.has(b.market) ? { deb: 1, o: out.get(b.market) || 'H' } : {}),
      ...(done ? wy(b.market) : {}),
      ...(b.nw && !b.hv ? { nw: String(b.nw).slice(0, 60) } : {}), // ⚠ v228 뉴스 경고 (막지 않음) · 큰 악재(막음)는 notes → 왜 안 샀나 줄로
    });
  }
  rows.sort(cnCmp);
  return { at, rows: rows.slice(0, MAX), none: none.slice(0, MAX), ...(done ? { wv: 1, ...(typeof main === 'string' && main ? { main } : {}) } : {}) };
}

// 저장된 값 → 깨끗한 모양 (깨졌으면 null) · 칸마다 다시 맞춤 (저장소 값이 그대로 innerHTML 에 들어가지 않게)
const OK_O = new Set(['B', 'A', 'H']);
const arr6 = (a, f) => CN_ORDER.map((_, i) => (Array.isArray(a) && fin(a[i]) ? f(+a[i]) : null));
function cleanRow(r) {
  const n = fin(r.n) && +r.n >= 1 && +r.n <= 12 ? Math.round(+r.n) : 6;
  return {
    m: r.m.slice(0, 40), nm: String(r.nm ?? r.m.replace('KRW-', '')).slice(0, 20), k: fin(r.k) ? Math.max(0, Math.min(n, Math.round(+r.k))) : 0, n, ev: r3(r.ev),
    ...(fin(r.d) ? { d: +r.d } : {}), ...(r.raw ? { raw: 1 } : {}), g: arr6(r.g, x => x), dirs: arr6(r.dirs, Math.sign),
    ...(BK.has(r.bk) && fin(r.b) ? { bk: r.bk, bn: fin(r.bn) ? Math.max(0, Math.min(1e6, Math.round(+r.bn))) : 0, b: r3(r.b), ...(r.bk === 'src' && BS.has(r.bs) ? { bs: r.bs } : {}) } : {}), // 🤝 v228.x
    ...(fin(r.t) ? { t: bnd(r.t, 50) } : {}), ...(Array.isArray(r.sc) ? { sc: arr6(r.sc, x => bnd(x, 10)) } : {}), // 📊 v226.4 옛 기록엔 없음
    ...(fin(r.sb) && +r.sb > 0 ? { sb: r2(Math.min(0.4, +r.sb)), sbS: /^(고정|실측 n=\d{1,5})$/.test(String(r.sbS)) ? String(r.sbS) : '고정' } : {}), // 🏅 v228.x
    ...(r.deb ? { deb: 1, o: OK_O.has(r.o) ? r.o : 'H' } : {}),
    ...(fin(r.st) && +r.st >= -1 && +r.st <= 5 && r.w != null ? { st: Math.round(+r.st), w: String(r.w).slice(0, 160), ...(r.dp ? { dp: 1 } : {}) } : {}), // 🏅 v228.175 dp: 고득점 다인 통과
    ...(r.nw != null && r.nw !== '' ? { nw: String(r.nw).slice(0, 60) } : {}), // ⚠ v228
  };
}
export function cnClean(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.rows)) return null;
  const rows = x.rows.filter(r => r && typeof r.m === 'string' && r.m && fin(r.ev)).slice(0, MAX).map(cleanRow).sort(cnCmp);
  const s = (v, n) => String(v ?? '').slice(0, n), xo = x.out;
  const o = xo && typeof xo === 'object' && fin(xo.at) ? { at: +xo.at, r: s(xo.r, 20), ko: s(xo.ko || koOf(xo.r), 80),
    ...(typeof xo.m === 'string' && xo.m ? { m: xo.m.slice(0, 40) } : {}), ...(typeof xo.m0 === 'string' && xo.m0 ? { m0: xo.m0.slice(0, 40), r0: s(xo.r0, 20), ko0: s(xo.ko0 || koOf(xo.r0), 80) } : {}),
    ...(xo.t ? { t: 1 } : {}), ...(Array.isArray(xo.x) ? { x: xo.x.filter(y => y && typeof y.m === 'string' && y.m).slice(0, 6).map(y => ({ m: y.m.slice(0, 40), r: s(y.r, 20), ko: s(y.ko || koOf(y.r), 80) })) } : {}) } : null;
  return { at: fin(x.at) ? +x.at : 0, rows, none: Array.isArray(x.none) ? x.none.slice(0, MAX).map(v => String(v ?? '').slice(0, 20)) : [],
    ...(x.wv ? { wv: 1 } : {}), ...(typeof x.main === 'string' && x.main ? { main: x.main.slice(0, 40) } : {}), ...(o ? { out: o } : {}) };
}

export function ago(at, now = Date.now()) {
  if (!fin(at) || !at) return '';
  const m = Math.floor(Math.max(0, now - at) / 60e3);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
}
const OUT = { B: '✅ 통과', A: '✋ 피함', H: '관망' }; // 토론 뒤 결과 (통과 · 피함 · 관망)
const debTx = r => (r.deb ? `🗣 토론함 · ${OUT[r.o] || OUT.H}` : '');
// 한 줄 글 (테스트·화면 같은 셈)
export const cnRowText = r => `${r.nm}${fin(r.t) ? ` ${ptx(r.t)} ·` : ''} ${r.k}/${r.n || 6} · ${pct(r.ev)}${r.deb ? ` · ${debTx(r)}` : ''}${r.raw ? ' (임시)' : ''}`;
export const cnNwText = r => (r?.nw ? `⚠ 뉴스 경고 (막지 않음): ${String(r.nw).replace(/^(뉴스|기찬) 경고:\s*/, '')}` : ''); // ⚠ v228 막지 않은 나쁜 뉴스 (토론·다인·리스크 팀·승우가 봄)
const say = d => (d > 0 ? '사요' : d < 0 ? '안 사요' : '몰라요');
const koOf = r => { try { return Object.hasOwn(OUTCOME_LABEL, String(r ?? '')) ? OUTCOME_LABEL[r][0] : ''; } catch { return ''; } };
const num = v => (!fin(v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : '±'}${Math.abs(+v).toFixed(2)}`);

// 🔄 v228.19 회의 단계 이름 (ui.stage 의 직원 키 → 짧은 단계 · 모르는 이름은 '분석') · 대표님: "회의 여러 번 하면 순서가 어케 되는 건지 모르겠네"
const STAGE_OF = { SIM: '시완 시뮬', NOVA: '분석', TARO: '분석', DIANA: '분석', VIBE: '분석', LEVI: '분석', TAPE: '분석', TARO_CODE: '분석',
  BULL: '토론', BEAR: '토론', ZEN: '다인 계획', BLITZ: '다인 계획', INSP: '다인 계획', AGGR: '리스크 점검', NEUT: '리스크 점검', CONS: '리스크 점검', GUARD: '리스크 점검', ACE: '승우 결재', WATCH: '보유 감시' };
export const cnStageLabel = name => { const n = String(name ?? '').trim(); return n === '시장 스캔' ? '시장 스캔' : STAGE_OF[n] || '분석'; };
export const CN_LIVE = Object.freeze({ staleMs: 10 * 60e3 }); // 신호 없이 10분 → '회의 중' 지움 (멈춰 보이지 않게)
// 카드 머리 오른쪽 글 (순수): live = { n, met, fresh } 회의 중 · endAt = 이 화면이 본 회의 끝 시각
export function cnHeadText(d, { now = Date.now(), live = null, endAt = 0 } = {}) {
  if (live) return live.met ? `🔄 회의 중 · ${cnStageLabel(live.n)}` : '🔄 시장 스캔 중'; // 스캔만 하고 회의 없이 끝나는 바퀴가 많음 → 회의 말(step ≥ 1)이 나와야 '회의 중'
  if (endAt > 0) return `✔ 끝 · ${ago(endAt, now)}`;
  return d?.at ? ago(d.at, now) : '';
}
// 카드 HTML (순수) · open: 펼친 코인 Set · noneOpen: 'AI 안 봄' 펼침
//  🔄 v228.19 live: { n, met, fresh } 회의 중이면 머리에 단계 · 새 합의(fresh)가 오기 전엔 아래 줄이 '지난 회의' 것이라고 표시
export function cnCardHtml(data, { now = Date.now(), open = new Set(), noneOpen = false, lastOpen = false, clean = false, live = null, endAt = 0 } = {}) {
  const d = clean ? data : cnClean(data);
  const ht = cnHeadText(d, { now, live, endAt });
  const t = ht ? `<span class="lbl${live ? ' cn-live' : ''}">${esc(ht)}</span>` : '';
  const prev = !!(live && live.met && !live.fresh && d && (d.rows.length || d.none.length));
  let chip = ''; try { chip = c67Chip(); } catch { chip = ''; }
  const head = `<div class="cn-h"><b>🤝 합의 (후보 ${d ? d.rows.length : 0}개)</b>${t}${chip ? ` <span class="cn-67 lbl">${esc(chip)}</span>` : ''}</div>`;
  if (!d || (!d.rows.length && !d.none.length)) return `${head}<div class="cn-empty lbl">아직 합의 기록이 없어요 · 다음 회의 뒤에 나와요</div>`;
  const wOn = !!d.wv, oo = d.out && d.out.at >= d.at ? d.out : null; // 🔍 v223 회의가 끝난 기록만 (회의 중·옛 기록엔 줄 없음)
  const rows = d.rows.map(r => {
    const wl = wOn ? `<span class="cn-why${whyOf(r, oo, d.at).buy ? ' cn-buy' : ''}">${esc(whyText(r, oo, d.at))}</span>` : '';
    const on = open.has(r.m), dots = CN_ORDER.map((_, i) => { const x = dirOf(r, i); return `<i class="${x > 0 ? 'y' : x < 0 ? 'n' : 'z'}"></i>`; }).join('');
    const tags = `${r.deb ? `<span class="cn-tg">${debTx(r)}</span>` : ''}${r.raw ? '<span class="cn-raw">(임시)</span>' : ''}`;
    const btn = `<button type="button" class="cn-row${on ? ' on' : ''}" data-m="${esc(r.m)}" aria-expanded="${on}"><span class="cn-nm">${esc(r.nm)}</span>${fin(r.t) ? `<span class="cn-t">${esc(ptx(r.t))}</span>` : ''}<span class="cn-k">${r.k}/${r.n || 6}</span><span class="cn-dots" aria-hidden="true">${dots}</span><span class="cn-ev ${r.ev > 0 ? 'up' : r.ev < 0 ? 'dn' : ''}">${pct(r.ev)}</span>${tags}${wl}${r.nw ? `<span class="cn-nw">${esc(cnNwText(r))}</span>` : ''}</button>`;
    if (!on) return btn;
    const staff = CN_ORDER.map((k, i) => { const x = dirOf(r, i); return `<div class="cn-s ${x > 0 ? 'y' : x < 0 ? 'n' : 'z'}"><span>${esc(nameOf(k))}</span><span>${say(x)}</span>${r.sc ? `<span class="cn-sc">${esc(i >= (r.n || 6) || (r.dirs?.[i] == null && r.g?.[i] == null) ? '—' : stx(r.sc[i], i))}</span>` : ''}<b>${num(r.g?.[i])}</b></div>`; }).join('');
    const foot = `${r.raw ? '성적 기록이 적어 점수로만 낸 임시 값' : `분석 직원 ${CN_ORDER.length}명이 토론 전에 서로 안 보고 낸 몫 (%)`}${r.sc ? ' · 작은 글 = 그 회의 원래 점수 (시완은 기대 차이 %p)' : ''}`;
    const mt = cnMath(r), pipe = wOn ? whyPipe(r, oo, d.at) : '';
    const wx = wOn ? `<div class="cn-wx"><b>🔍 왜 안 샀나</b> ${esc(whyOf(r, oo, d.at).w)}${pipe ? `<br><span class="lbl">${esc(pipe)}</span>` : ''}</div>` : '';
    const mx = mt ? `<div class="cn-f lbl">🧮 합의 ${esc(mt)}${r.raw ? '' : ' (바탕 = 최근 30일 평균 결과 · 비용 뺀 값)'}</div>` : '';
    return `${btn}<div class="cn-staff${r.sc ? ' sc' : ''}">${staff}<div class="cn-f lbl">${foot}</div>${mx}${wx}</div>`;
  }).join('');
  const nr = d.rows.length ? '' : '<div class="cn-empty lbl">합의를 낸 후보가 없어요</div>';
  const none = d.none.length ? `<button type="button" class="cn-none" data-none="1" aria-expanded="${noneOpen}">AI 안 봄 ${d.none.length}개 ${noneOpen ? '▴' : '▾'}</button>${noneOpen ? `<div class="cn-nl lbl">${d.none.map(esc).join(' · ')}</div>` : ''}` : '';
  const mr = wOn && oo ? (() => { // 🔍 마지막 회의 한 줄 (누르면 펼침) · 결론 코인 + 엔진이 산다고 해 본 코인(다르면)
    const ms = [...new Set([d.main, oo.m].filter(Boolean))], rs = ms.map(m => d.rows.find(x => x.m === m)).filter(Boolean);
    const lab = oo.ko || (oo.r ? `이유 기록 없음 (${oo.r})` : '이유 기록 없음');
    return `<button type="button" class="cn-last lbl${lastOpen ? ' on' : ''}" data-last="1" aria-expanded="${lastOpen}">🔍 마지막 회의: ${esc(lab)}${rs.map(r => ` · ${esc(r.nm)}: ${esc(whyOf(r, oo, d.at).w)}`).join('')}</button>`;
  })() : '';
  const pv = prev ? `<div class="cn-prev lbl">⏳ 아래는 지난 회의${d.at ? ` (${esc(ago(d.at, now))})` : ''} 합의예요 · 이번 회의 합의가 오면 바뀌어요</div>` : '';
  return `${head}${pv}${prev ? '' : mr}<div class="cn-rows${prev ? ' cn-old' : ''}">${rows}</div>${nr}${none}`;
}

// 화면 연결: 메모리 + 가벼운 저장 (다시 켜도 마지막 회의)
export function setupCnCard({ $, S, now = () => Date.now() }) {
  let data = null; try { data = cnClean(S?.load?.(CN_KEY_ALL, null)); } catch { data = null; }
  const open = new Set(); let noneOpen = false, lastOpen = false, last = '', ver = 0, key = '';
  // 🔄 v228.19 회의 상태 (메모리만): live = { n: 단계 직원, at: 시작, sig: 마지막 신호, fresh: 이번 회의 합의 받음 } · endAt: 끝난 시각 (이 화면이 본 것)
  let live = null, endAt = 0;
  const box = () => $('#cncard');
  const expire = t => { if (live && t - live.sig > CN_LIVE.staleMs) { live = null; endAt = 0; ver++; } }; // 신호가 끊김 (서버 재시작·놓친 프레임) → 끝 시각은 모르니 예전처럼 'n분 전'
  // 매초 render 에서 불려도: 상태가 같고 'n분 전' 글이 같으면 HTML 을 다시 만들지 않음
  function render() {
    const el = box(); if (!el) return;
    const t = now(); expire(t);
    const k = `${ver}|${cnHeadText(data, { now: t, live, endAt })}|${data?.at ? ago(data.at, t) : ''}`; if (k === key) return; key = k;
    const h = cnCardHtml(data, { now: t, open, noneOpen, lastOpen, clean: true, live, endAt });
    if (h !== last) { el.innerHTML = h; last = h; }
  }
  box()?.addEventListener('click', ev => {
    const b = ev.target.closest?.('[data-m],[data-none],[data-last]'); if (!b) return;
    if (b.dataset.last) lastOpen = !lastOpen; else if (b.dataset.none) noneOpen = !noneOpen; else if (open.has(b.dataset.m)) open.delete(b.dataset.m); else open.add(b.dataset.m);
    ver++; render();
  });
  let fresh = false; // 🔍 v223 이번 바퀴에 회의 합의가 새로 왔을 때만 엔진 결과를 붙임
  function out(o) {
    if (!fresh || !data?.wv || !o || !fin(o.at)) { fresh = false; return; }
    fresh = false; data = cnClean({ ...data, out: o }) || data;
    try { S?.save?.(CN_KEY_ALL, data); } catch { /* 그림만 */ }
    ver++; render();
  }
  function set(d) {
    const c = cnClean(d); if (!c) return;
    if (data && fin(data.at) && fin(c.at) && +c.at < +data.at) return; // 🤝 v228.17 예전 회의 합의가 늦게 와도 지금 것을 덮지 않음
    if (data && +c.at === +data.at && data.wv && !c.wv) return; // 같은 회의: 끝난 것(wv)을 처음 것으로 되돌리지 않음
    const newer = !data || !fin(data.at) || +c.at > +data.at;
    data = c; fresh = !!c.wv; for (const m of [...open]) if (!c.rows.some(r => r.m === m)) open.delete(m);
    if (live && (newer || (fin(c.at) && +c.at >= live.at))) live.fresh = true; // 🔄 v228.20 같은 합의를 다시 받아도(앱 다시 열기 · snap) 회의 시작 뒤 것이면 이번 회의 것 // 🔄 v228.19 이번 회의 합의가 옴 → '지난 회의' 표시 지움
    try { S?.save?.(CN_KEY_ALL, c); } catch { /* 그림만 */ }
    ver++; render();
  }
  // 🔄 v228.19 ui.stage(name, step) · ui.meetEnd 에서 (서버 모드 폰은 viewer callUi 로 같은 신호) · 단계 이름이 같으면 다시 안 그림
  // at: 회의 시작 시각 (서버 모드 snap · 없으면 처음 본 때)
  function stage(name, step, at = 0) {
    const t = now();
    if (!(+step >= 0)) { end(); return; }
    const n = String(name ?? '').slice(0, 20);
    const met = +step > 0;
    if (!live) { const a0 = fin(at) && +at > 0 && +at <= t ? +at : t; live = { n, at: a0, sig: t, fresh: !!(data && fin(data.at) && +data.at >= a0), met }; ver++; }
    else { live.sig = t; if (fin(at) && +at > 0 && +at < live.at) live.at = +at; if (cnStageLabel(live.n) !== cnStageLabel(n) || (met && !live.met)) ver++; live.n = n; live.met ||= met; }
    render();
  }
  function end(at = 0) { if (!live) return; const met = live.met, t = now(); live = null; if (met) endAt = fin(at) && +at > 0 ? Math.min(+at, t) : t; ver++; render(); } // 🔄 v228.20 at: 회의 끝 프레임 시각 (밀린 장면을 늦게 틀어도 '방금' 이 아니게) // 스캔만 한 바퀴는 끝 시각을 안 바꿈
  render();
  return { set, render, out, stage, end, get: () => data, get live() { return live ? { ...live } : null; }, get endAt() { return endAt; } };
}
