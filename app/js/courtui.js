// ⚖ v228.235 청문회 탭 화면 (보기만 · 주문 기능과 안 이어짐 · 요청 0 · AI 0원)
//  위: 3D 법정 (court3d.js · 사무실 3D 와 같은 사람 모델 · 3D 를 못 쓰면 도트 그림) · 새 판결이면 5초: 검사 → 변호사 → 판사 망치 + 도장 · 아래: 판결 기록
//  본 판결은 이 기기에만 적음 ('pt-court' · 'pt.' 이 아니라서 서버·백업과 안 섞임)
import { hrHtml, hrLoad } from './courttune.js';
import { optHtml } from './courtopt.js'; import { mlHtml } from './yjml.js'; // 🧮🤖 v228.245
import { load } from './store.js';
import { drawMan, CREW_AT } from './officepx.js';
import { CREW, CT, VERD, courtCases } from './court.js';
import { quLoad } from './yjquit.js';
import { spLoad } from './yjspeed.js';
import { hbLoad } from './huntbtc.js';

const W = 195, H = 128, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => v != null && Number.isFinite(+v), arr = v => (Array.isArray(v) ? v : []);
const won = v => (num(v) ? `${v > 0.05 ? '+' : v < -0.05 ? '−' : ''}${Math.abs(v).toFixed(1)}원` : '—'), cls = v => (v > 0.05 ? 'zup' : v < -0.05 ? 'zdn' : '');
const pct = v => (num(v) ? `${Math.round(v * 100)}%` : '—'), hm = t => { const d = new Date(+t + 9 * 3600e3), p = x => String(x).padStart(2, '0'); return `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
const FIL = [['all', '전체'], ['lab', '실험칸'], ['grave', '무덤칸'], ['ok', '결재']];
const lookOf = who => { for (const z of Object.values(CREW_AT)) { const m = z.find(p => p[0] === who); if (m) return { cl: m[1], look: m.slice(2), i: 1 }; } return { cl: '#6f7787', look: [0, '#5b3a2e', ''], i: 1 }; };
const PRO = { cl: '#8f2f3a', look: [0, '#2f2c3c', 'glass'], i: 0 }, DEF = { cl: '#2f6d8f', look: [1, '#a8623a', ''], i: 2 }, JUD = { cl: '#2a2536', look: [5, '#c9c4d2', 'glass'], i: 1 };
export const STEP = Object.freeze({ pro: 0, def: 1700, jud: 3400, hit: 3750, end: 5000 });
export const phase = t => (t < STEP.def ? 'pro' : t < STEP.jud ? 'def' : t < STEP.end ? 'jud' : 'end');

// ── 법정 그림 (t: 진행 ms · null 이면 쉬는 중) ──
export function drawCourt(c, who, t, T) {
  const R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); }, O = '#2b2a3f', B = (x, y, w, h, f, hi) => { R(x, y, w, h, O); R(x + 1, y + 1, w - 2, h - 2, f); R(x + 1, y + 1, w - 2, 2, hi); };
  const p = t == null ? '' : phase(t);
  R(0, 0, W, 70, '#8d6a4c'); for (let x = 0; x < W; x += 15) { R(x, 0, 1, 70, '#7a5a40'); R(x + 3, 34, 9, 30, '#835f43'); } R(0, 68, W, 3, O);
  R(0, 71, W, H - 71, '#d9c3a0'); for (let y = 79; y < H; y += 9) R(0, y, W, 1, '#cbb28c'); R(72, 71, 51, H - 71, '#a8434b'); R(74, 71, 1, H - 71, '#d9a441'); R(120, 71, 1, H - 71, '#d9a441');
  for (const x of [26, 160]) { R(x, 38, 9, 22, O); R(x + 1, 39, 7, 20, '#bfe3f2'); R(x + 1, 48, 7, 1, O); }
  for (const x of [56, 134]) { R(x, 40, 5, 30, '#e9dcc4'); R(x + 4, 40, 1, 30, '#c9b795'); R(x - 1, 38, 7, 3, '#f4ead6'); }
  drawMan(c, { ...JUD, blink: T % 27 === 0 }, 97, 64, { bob: p === 'jud' });
  B(74, 62, 47, 22, '#7a4427', '#a5653a'); R(94, 69, 7, 1, '#ffd23f'); R(97, 67, 1, 9, '#ffd23f'); R(93, 70, 3, 2, '#ffd23f'); R(99, 70, 3, 2, '#ffd23f'); R(95, 76, 5, 1, '#ffd23f');
  R(109, 60, 9, 2, O); const up = p === 'jud' && t < STEP.hit && t > STEP.jud + 100, dn = p === 'jud' && t >= STEP.hit && t < STEP.hit + 250; // 망치
  if (up) { R(112, 44, 2, 11, '#c98a4c'); R(108, 40, 10, 6, O); R(109, 41, 8, 4, '#a5653a'); } else { R(116, 56, 9, 2, '#c98a4c'); R(109, 53, 7, 8, O); R(110, 54, 5, 6, '#a5653a'); }
  if (dn) for (const [x, y] of [[104, 54], [106, 49], [120, 49], [123, 53]]) R(x, y, 2, 2, '#ffd23f');
  const side = (m, x, on) => { drawMan(c, { ...m, blink: (T + x) % 31 === 0 }, x, 101 - (on && T % 2 ? 1 : 0), { stand: true, type: on && T % 2 }); B(x - 15, 95, 30, 16, '#b9824f', '#e0ab74'); R(x - 9, 92, 8, 4, '#fff'); R(x - 8, 93, 5, 1, '#8a90ab'); };
  side(PRO, 28, p === 'pro'); side(DEF, 167, p === 'def');
  const L = lookOf(who), sh = p === 'pro' && T % 2 ? 1 : 0; drawMan(c, { ...L, blink: T % 23 === 0 }, 97 + sh, 121, { stand: true }); // 피고석
  R(80, 110, 35, 2, O); for (let x = 81; x < 115; x += 6) { R(x, 111, 3, 14, O); R(x + 1, 112, 1, 12, '#c98a4c'); } R(80, 124, 35, 2, O);
}

// ── 사건 카드 ──
const cell = (k, v, c = '') => `<span>${k}<b class="${c}">${v}</b></span>`;
const table = (s, kb, ka) => { const r = (k, x) => (x?.n ? `<tr><td>${k}</td><td>${x.n}번</td><td>${pct(x.win)}</td><td>${num(x.rr) ? x.rr.toFixed(2) : '—'}</td><td class="${cls(x.per)}">${won(x.per)}</td></tr>` : `<tr><td>${k}</td><td colspan="4">아직 0번</td></tr>`); return `<table class="zt"><tr><th></th><th>횟수</th><th>승률</th><th>손익비</th><th>1만원당</th></tr>${r(kb, s.b)}${r(ka, s.a)}</table>`; };
export function gainHtml(s, real) {
  if (!s?.b?.n || !s?.a?.n || !num(s.b.per) || !num(s.a.per)) return `<p class="note">${s?.a?.n ? '견줄 바꾸기 전 기록이 없어요.' : '새 기록이 쌓이면 자동으로 견줘요.'}</p>`;
  const d = s.a.per - s.b.per, f = Math.abs(d) < 0.05, one = real && num(s.b.one) && num(s.a.one) ? `<br>한 번에 평균 ${won(s.b.one)} → ${won(s.a.one)}` : '';
  return `<p class="cgain ${f ? '' : d > 0 ? 'zup' : 'zdn'}">${s.a.n}건 누적, ${f ? '차이 없음' : `${won(d)} ${d > 0 ? '개선 ↑' : '나빠짐 ↓'}`}</p>${one || s.a.n < CT.big ? `<p class="note">${s.a.n < CT.big ? `${CT.big}번이 안 돼서 아직 운일 수 있어요.` : ''}${one}</p>` : ''}`;
}
export function caseHtml(v) {
  const s = v.stat, auto = !v.rule, b = s?.b, kb = auto ? '판결 전' : s?.real ? '바꾸기 전' : '지금 방식', ka = auto ? '판결 후' : s?.real ? '바꾼 뒤' : '가상 기록', h2 = v.k === 'grave' ? (auto ? '기각 사유' : '영구 기각 사유') : v.k === 'lab' ? '가상 기록 진행 중' : auto ? '대표님 결재 대기' : '실전에 반영';
  return `<details class="zc cc" data-k="${esc(v.id)}"><summary><span class="cs"><small>${hm(v.at)}</small><b>${esc(v.ko)}</b></span><em class="cv cv-${v.k}">${VERD[v.k]}</em></summary>
<h4>1. 청문회</h4><p class="cl"><b>검사</b>${esc(v.pro)}</p><p class="cl"><b>변호사</b>${esc(v.def)}</p><p class="cl"><b>판사</b>${esc(v.jud)}</p>
<div class="zg">${cell('1만원당', won(b?.per), cls(b?.per))}${cell('손익비', num(b?.rr) ? b.rr.toFixed(2) : '—')}${cell('승률', pct(b?.win))}${cell('매매수', `${b?.n || 0}번`)}</div>
<h4>2. 바꾼 점</h4><p class="cl"><b>${h2}</b>${esc(v.what)}</p>${auto ? (v.k === 'lab' && v.cut ? `<p class="note">6,000원으로 줄였다면 손익이 ${Math.round(v.save) > 0 ? '+' : v.save < 0 ? '−' : ''}${Math.abs(Math.round(v.save)).toLocaleString()}원 달라졌어요.</p>` : '') : `<p class="note">${v.k === 'grave' ? '버린' : v.k === 'lab' ? '기록 시작' : '반영'} 시각 ${hm(v.at)}</p>`}
<h4>3. 성적 변화</h4>${s ? table(s, kb, ka) + gainHtml(s, s.real) + (auto ? '<p class="note">규칙은 안 바꿨으니 판결 뒤 그대로 둔 성적이에요.</p>' : s.same ? '<p class="note">같은 거래를 두 방식으로 센 값이에요.</p>' : '') : '<p class="note">과거 시세로 시험하고 버려서 이 기기에는 성적 기록이 없어요.</p>'}
<button type="button" class="btn" data-ct="play" data-id="${esc(v.id)}">▶ 판결 다시 보기</button></details>`;
}
const rd = ls => { try { const v = JSON.parse(ls?.getItem(CT.key) || 'null'); return { v: arr(v?.v), seen: +v?.seen || 0 }; } catch { return { v: [], seen: 0 }; } };

export function setupCourt({ el, cfgOf, trades, act = null, flat = null, force3d = false, doc = globalThis.document, ls = globalThis.localStorage } = {}) {
  if (!el) return null;
  const slow = !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  el.innerHTML = `<div class="zc ct"><div class="cbox"><canvas class="c2d" width="${W * 3}" height="${H * 3}" role="img" aria-label="검사, 판사, 변호사와 피고가 있는 픽셀 법정"></canvas><i class="cn" data-n="pro" style="left:14.4%">검사 ${CREW.pro[1]}</i><i class="cn cj" data-n="jud" style="left:50%">판사 ${CREW.jud[1]}</i><i class="cn" data-n="def" style="left:85.6%">변호사 ${CREW.def[1]}</i><div class="cb" hidden></div><div class="cst" hidden></div></div><p class="cw"></p></div>
<div class="hrx"></div><div class="optx"></div>
<div class="zseg cf">${FIL.map(([k, t]) => `<button type="button" data-ct="fil" data-id="${k}"></button>`).join('')}</div><div class="clist"></div>`;
  const $ = q => el.querySelector(q), cv = $('canvas'), c = cv.getContext('2d'), bub = $('.cb'), st = $('.cst'), cap = $('.cw'), list = $('.clist');
  let M = [], fil = 'all', cur = null, t0 = 0, tick = 0, tm = 0, sig = '', more = 30, ph = '';
  const on = () => el.classList.contains('on') && !doc?.hidden;
  // 🧊 3D: 탭을 열 때 만들고 닫으면 지움 (폰 GPU 아끼기) · 못 만들면 도트 그림 그대로
  let g3 = null, g3s = 0; // g3s: 0 아직 · 1 만드는 중 · 2 됨 · 3 못 씀
  const tags = () => { for (const n of el.querySelectorAll('.cn')) { const q = g3 ? g3.tag(n.dataset.n) : { pro: [14.4, 91], def: [85.6, 91], jud: [50, 61] }[n.dataset.n]; n.style.left = q[0] + '%'; n.style.top = q[1] + '%'; } };
  const drop3 = () => { g3?.destroy(); g3 = null; if (g3s === 2) g3s = 0; $('.cbox').classList.remove('on3'); tags(); };
  async function make3() {
    if (g3s || flat?.()) return; g3s = 1;
    try { const m = await import('./court3d.js'), g = await m.createCourt3d($('.cbox'), { force: force3d, onFail: () => { g3 = null; g3s = 3; $('.cbox').classList.remove('on3'); tags(); } }); if (!g) { g3s = 3; return; } if (!on()) { g.destroy(); g3s = 0; return; } g3 = g; g3s = 2; $('.cbox').classList.add('on3'); paint(); tags(); } catch { g3 = null; g3s = 3; }
  }
  const paint = () => { if (g3) { const t = t0 ? performance.now() - t0 : null, p = t == null ? '' : phase(t); try { g3.draw({ who: cur?.who || 'DESK', t, p: p === 'end' ? '' : p, at0: STEP.jud, hit: STEP.hit - STEP.jud, now: performance.now() }); tick++; if (tick % 10 === 1) tags(); return; } catch { drop3(); g3s = 3; } }
    c.setTransform(3, 0, 0, 3, 0, 0); c.imageSmoothingEnabled = false; drawCourt(c, cur?.who || 'DESK', t0 ? performance.now() - t0 : null, ++tick); };
  function show(p) {
    if (p === ph) return; ph = p; const say = p === 'pro' || p === 'def' || p === 'jud';
    bub.hidden = !say; if (say) { bub.className = `cb cb-${p}`; bub.innerHTML = `<b>${CREW[p][0]}</b> ${esc(p === 'jud' ? cur.jud : cur[p])}`; }
    st.hidden = p !== 'jud' && p !== 'end'; if (!st.hidden) { st.className = `cst cv-${cur.k}`; st.textContent = VERD[cur.k]; }
  }
  let nf = 0;
  function frame() { if (!on()) { stop(); drop3(); return; } nf++; if (!t0 && nf % 2) return; if (!g3 && nf % 4) return; if (t0) { const p = phase(performance.now() - t0); show(p); if (p === 'end') t0 = 0; } paint(); }
  const stop = () => { clearInterval(tm); tm = 0; if (t0) { t0 = 0; show('end'); } }, go = () => { make3(); if (!tm) tm = setInterval(frame, 45); };
  function play(v) {
    cur = v; ph = ''; cap.innerHTML = `<b>피고 ${esc(v.ko)}</b><small>${hm(v.at)}</small>`;
    if (slow) { t0 = 0; show('end'); paint(); return; }
    t0 = performance.now(); show('pro'); paint(); go();
  }
  function drawList() {
    for (const b of el.querySelectorAll('.cf button')) { const k = b.dataset.id; b.textContent = `${FIL.find(f => f[0] === k)[1]} ${k === 'all' ? M.length : M.filter(v => v.k === k).length}`; b.classList.toggle('on', k === fil); }
    const open = new Set([...list.querySelectorAll('details[open]')].map(d => d.dataset.k)), L = M.filter(v => fil === 'all' || v.k === fil);
    list.innerHTML = (L.length ? L.slice(0, more).map(caseHtml).join('') : '<p class="empty">아직 판결이 없어요.</p>') + (L.length > more ? '<button type="button" class="btn cmore" data-ct="more">더 보기</button>' : '');
    for (const d of list.querySelectorAll('details')) if (open.has(d.dataset.k)) d.open = true;
  }
  let hrMsg = '', hrS = '', hrB = false; // ⚖ v228.242 규칙 고치기 (맨 위 칸)
  function drawHr() { const h = hrHtml(esc, hrLoad(), { msg: hrMsg }); if (h === hrS) return; hrS = h; const x = $('.hrx'), o = !!x.querySelector('details[open]'); x.innerHTML = h; const d = x.querySelector('details'); if (d && o) d.open = true; }
  let opS = ''; function drawOpt() { const h = optHtml(esc) + mlHtml(esc); if (h === opS) return; opS = h; const x = $('.optx'), o = new Set([...x.querySelectorAll('details[open]')].map(d => d.dataset.k)); x.innerHTML = h; for (const d of x.querySelectorAll('details')) if (o.has(d.dataset.k)) d.open = true; }
  async function hrGo(a, id) { if (!act || hrB) return; hrB = true; hrMsg = '보내는 중이에요.'; drawHr(); try { hrMsg = (await act(a, id))?.line || ''; } catch { hrMsg = '못 보냈어요. 잠시 뒤 다시 눌러 주세요.'; } finally { hrB = false; } drawHr(); setTimeout(() => { hrMsg = ''; drawHr(); }, 20e3); }
  function render(force = true) {
    drawHr(); drawOpt();
    const J = arr(trades()), s = `${J.length}|${J.at(-1)?.at}|${arr(load('yjlLog', [])).length}`; if (!force && s === sig) return; sig = s;
    try {
      const cfg = cfgOf() || {}, S = rd(ls), mode = J.some(t => t?.mode === 'live') ? 'live' : 'dry', fee = Math.round(2 * (num(cfg.feePct) ? +cfg.feePct : 0.04) * 100);
      const r = courtCases({ J, mode, old: S.v.filter(v => v.mode === mode), fee, notes: arr(load('yjlLog', [])), qu: quLoad(), sp: spLoad(), hb: hbLoad(), hu: load('huntSt', {}) || {}, seed: +cfg.capitalKRW || 0 });
      M = r.list; const top = M[0], fresh = top && top.at > S.seen; drawList();
      try { ls?.setItem(CT.key, JSON.stringify({ v: [...r.saved.map(v => ({ ...v, mode })), ...S.v.filter(v => v.mode !== mode)].slice(0, CT.keep * 2), seen: Math.max(S.seen, top?.at || 0) })); } catch { /* 이 기기 기록만 */ }
      if (fresh && on()) play(top); else if (!cur && top) { cur = top; cap.innerHTML = `<b>피고 ${esc(top.ko)}</b><small>${hm(top.at)}</small>`; show('end'); paint(); go(); } else go();
    } catch { list.innerHTML = '<p class="empty">청문회를 못 그렸어요. 매매에는 영향이 없어요.</p>'; }
  }
  el.addEventListener('click', e => {
    const b = e.target?.closest?.('[data-ct]'); if (!b) return; const k = b.dataset.ct;
    if (k === 'hr') hrGo(b.dataset.a, b.dataset.id); else if (k === 'fil') { fil = b.dataset.id; more = 30; drawList(); } else if (k === 'more') { more += 30; drawList(); }
    else if (k === 'play') { const v = M.find(x => x.id === b.dataset.id); if (v) { play(v); try { globalThis.scrollTo?.({ top: 0, behavior: slow ? 'auto' : 'smooth' }); } catch { /* 화면 */ } } }
  });
  const poll = setInterval(() => { if (on()) { go(); if (!t0) render(false); } }, 5000); poll?.unref?.();
  return { render: () => render(true), play, pixel: () => { drop3(); paint(); } };
}
