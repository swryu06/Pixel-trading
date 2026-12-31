// 🧪 v228.76 B1 픽셀 랩스 카드: 3D 연구소(lab3d.js) 또는 칩 목록 · 직원 누르면 작은 카드
//  ☁️ 서버 페이지면 카드 숨김 (아무것도 안 돎 · 매매 CPU 0) · 3D 는 카드가 처음 화면 가까이 올 때만 불러옴
import { LAB_STAFF, LAB_ZONES, LAB_DOT, labMode, labStatusText, onLabChange, labStaff, labHeadText } from './lab.js';
import { BOT_STAFF, botMood } from './krbotview.js'; // 🐍 v228.189

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ZONE_ORDER = ['chief', 'desk', 'ctrl', 'stop', 'ops', 'judge']; // 🧮 v228.92 심판석

// 📈 v228.169 연구소 안 주식팀 구석 (태민 · 아이): 연구소 직원 아님 · 회색 점 · 머리 줄 근무 수·회의·일·보고에 안 셈 · 누르면 주식팀 카드
export const LAB_STK_ZONE = '📈 주식팀 (모의 준비)';
const stkChip = s => `<button type="button" class="labchip labstk" data-lab="${esc(s.id)}"><i style="background:${LAB_DOT.off}"></i><span class="le">${s.emoji}</span><b>${esc(s.name)}</b><span class="lr">${esc(String(s.role || '').split(' · ')[0])}</span></button>`;
// 칩 목록 (3D 끔·WebGL 없음·실패) — 구역별 · 그림 루프 없음 · stock: 📈 주식팀 직원 (있으면 맨 끝 구역)
const botChip = b => `<button type="button" class="labchip labstk" data-lab="${BOT_STAFF.id}"><i style="background:${b.k === 'dead' ? '#d24c3c' : b.k === 'off' ? LAB_DOT.off : '#2fbf71'}"></i><span class="le">🐍</span><b>파이썬봇</b><span class="lr">${esc(b.text)}</span></button>`; // 🐍 v228.189
export function labChipsHtml(stock = [], bot = null) {
  const st = Array.isArray(stock) ? stock : [];
  return '<div class="labchips">' + ZONE_ORDER.map(z => {
    const list = LAB_STAFF.filter(s => s.zone === z);
    return `<div class="labzone"><div class="labzn">${esc(LAB_ZONES[z])}</div><div class="labzr">${list.map(s => `<button type="button" class="labchip" data-lab="${s.id}"><i style="background:${LAB_DOT[s.status]}"></i><span class="le">${s.emoji}</span><b>${esc(s.name)}</b><span class="lr">${esc(s.role)}</span></button>`).join('')}</div></div>`;
  }).join('') + (st.length ? `<div class="labzone labstkz"><div class="labzn">${esc(LAB_STK_ZONE)}</div><div class="labzr">${st.map(stkChip).join('')}${bot ? botChip(bot) : ''}</div></div>` : '') + '</div>';
}
// 작은 카드 (이름 · 하는 일 · 한 줄 설명 · 상태 · 대표님 아이디어 번호)
//  🧪 v228.83 det(자세히 글)를 주면 화면 아래에서 올라오는 큰 판: 지금 하는 일 + 발견한 것 (스크롤 · ✕ 닫기)
export function labPopHtml(s, det = '') {
  if (!s) return '';
  return `<div class="labpop${det ? ' labsheet' : ''}" role="dialog"${det ? ' aria-modal="true"' : ''} aria-label="${esc(s.name)} ${det ? '자세히' : '카드'}"><button type="button" class="labx" data-labx aria-label="닫기">✕</button>`
    + `<div class="lph"><span class="le">${s.emoji}</span><b>${esc(s.name)}</b><span class="lr">${esc(s.role)}</span></div>`
    + `<p class="lpd">${esc(s.desc)}</p>`
    + (det ? `<div class="ldbody">${det}</div>` : `<div class="lps"><i style="background:${LAB_DOT[s.status]}"></i>${esc(labStatusText(s))}</div>`)
    + `<div class="lpm"><span>📍 ${esc(s.where || LAB_ZONES[s.zone] || '')}</span>${s.meta ? `<span>${esc(s.meta)}</span>` : (s.nos || []).length ? `<span>💡 대표님 아이디어 ${s.nos.map(n => '#' + n).join(' · ')}</span>` : '<span>💡 대표님이 고른 새 직원</span>'}</div></div>`;
}

// 🏛 v228.103 연구실 회의실 (직원 아님 · 큰 판만 · 3D 회의 탁자·머리 단추·이름표로 엶)
export const LAB_MEET = Object.freeze({ id: 'meet', emoji: '🏛', name: '연구실 회의실', role: '📌 공용 게시판 · 🗣 연구 회의', desc: '직원들이 찾은 것(증명·탈락·새는 곳·보류)을 한 판에 모으고, 새 글이 모이면 Haiku 가 짧게 회의해 다음 그림자 실험 3개를 정해요 (매매·설정은 안 바꿈)', zone: '', where: '회의 탁자 (앞 가운데)', meta: '🗣 3시간에 한 번 · 하루 4번까지', nos: [], status: 'work', line: '' });
// card: #labcard · opt: { srv, on(), gl(), force(), isPaused(), detail(id) → 자세히 글 (없으면 작은 카드), meet() → { on, who:Set } 3D 회의, meetHead() → 머리 줄 꼬리,
//  stock: { staff: [{ id, emoji, name, role, look }], open(id) } 📈 v228.169 연구소 안 주식팀 구석 (그림 + 카드 열기만) }
export function mountLab(card, { srv = false, on = () => true, gl = () => ({ ok: false }), force = () => false, isPaused = () => false, detail = null, meet = () => ({ on: false, who: new Set() }), meetHead = () => '', stock = null, bot = null } = {}) {
  const stk = Array.isArray(stock?.staff) ? stock.staff.filter(s => s && s.id && !labStaff(s.id)) : [], stkIds = new Set(stk.map(s => s.id));
  const stub = { kick() {}, sync() {}, destroy() {}, mode: 'off' };
  if (!card) return stub;
  if (labMode({ srv }) === 'off') { card.hidden = true; return stub; } // ☁️ 서버 페이지
  const box = card.querySelector('#labbox') || card;
  let r3 = null, busy = false, failed = false, glc = null, near = false, dead = false, pop = null, bg = null, tick = 0;
  let ovf = null; // 큰 판이 열린 동안 뒤 페이지 스크롤 막음 (iOS)
  const close = () => { pop?.remove(); bg?.remove(); pop = bg = null; if (tick) { clearInterval(tick); tick = 0; } if (ovf != null) { try { document.body.style.overflow = ovf; } catch { /* 그대로 */ } ovf = null; } };
  const onKey = e => {
    if (e.key === 'Escape' && pop) close();
    if (e.key === 'Tab' && pop?.classList.contains('labsheet')) { // 큰 판 안에서만 초점이 돎 (aria-modal)
      const f = [...pop.querySelectorAll('button,[href],[tabindex]:not([tabindex="-1"])')], a = f[0], z = f.at(-1), at = document.activeElement;
      if (!a) return;
      if (!pop.contains(at) || (e.shiftKey && at === a) || (!e.shiftKey && at === z)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); }
    }
  };
  const mood = () => { try { return botMood(bot.now()); } catch { return botMood(null); } }; // 🐍 v228.189 로봇청소기 (그림·카드만)
  const show = (id, again = false) => {
    if (bot && id === BOT_STAFF.id) { if (!again) { close(); try { bot.open(); } catch (e) { console.warn('🐍 파이썬봇 카드', e); } } return; }
    if (stkIds.has(id)) { if (!again) { close(); try { stock.open?.(id); } catch (e) { console.warn('📈 주식팀 카드', e); } } return; } // 📈 주식팀 카드 (연구소 판 아님)
    const s = id === 'meet' ? LAB_MEET : labStaff(id); if (!s) return;
    let det = ''; if (typeof detail === 'function') { try { det = String(detail(id) || ''); } catch { det = ''; } }
    const old = pop, y = again && old?.dataset.lab === id ? old.querySelector('.ldbody')?.scrollTop || 0 : 0;
    const w = document.createElement('div'); w.innerHTML = labPopHtml(s, det); const el = w.firstChild; el.dataset.lab = id;
    if (again && old && old.dataset.lab === id && det && old.classList.contains('labsheet')) { // 열린 판은 글만 바꿈 (스크롤 그대로)
      const b = old.querySelector('.ldbody'), nb = el.querySelector('.ldbody');
      if (b && nb && b.innerHTML !== nb.innerHTML) { b.innerHTML = nb.innerHTML; b.scrollTop = y; }
      return;
    }
    close(); pop = el;
    if (det) {
      bg = document.createElement('div'); bg.className = 'labbg'; bg.addEventListener('click', close);
      document.body.append(bg, pop);
      try { ovf = document.body.style.overflow || ''; document.body.style.overflow = 'hidden'; } catch { ovf = null; }
      tick = setInterval(() => { if (pop && !dead) show(id, true); }, 5000); // ☁️ 폰: 서버 값이 바뀌면 다시 씀
    } else card.appendChild(pop);
    pop.querySelector('[data-labx]')?.addEventListener('click', e => { e.stopPropagation(); close(); });
    if (det) { try { pop.querySelector('[data-labx]')?.focus({ preventScroll: true }); } catch { /* 초점만 */ } }
  };
  document.addEventListener('keydown', onKey);
  const chips = () => {
    if (r3) { try { r3.destroy(); } catch { /* 이미 */ } r3 = null; }
    card.classList.remove('lab3d'); card.classList.add('labflat');
    box.innerHTML = labChipsHtml(stk, bot && stk.length ? mood() : null);
  };
  box.addEventListener('click', e => { const b = e.target.closest?.('[data-lab]'); if (b) show(b.dataset.lab); });
  const cnt = card.querySelector('#labcnt'), head = () => { if (cnt) { const t = labHeadText(); if (cnt.textContent !== t) cnt.textContent = t; } }; // 🧪 v228.89 머리 줄 = 진짜 상태 수 · 📈 v228.169 주식팀은 안 셈 (꼬리도 안 붙임: 390 폰에서 연구소 제목이 잘림)
  head();
  // 🏛 v228.103 머리 줄 꼬리 (📌 게시판 n · 마지막 회의 HH:MM) · 회의실 단추
  const mh = card.querySelector('#labmeet'), mb = card.querySelector('#labmeetbtn'), mhead = () => { if (!mh) return; let t = ''; try { t = String(meetHead() || ''); } catch { t = ''; } if (mh.textContent !== t) mh.textContent = t; mh.hidden = !t; if (mb) mb.hidden = !t; }; // 🏛 ⚙ 끄면 단추도 숨김 (끈 것 = 예전 그대로)
  mhead(); const mtick = setInterval(() => { if (!dead) mhead(); }, 10e3);
  card.querySelector('#labmeetbtn')?.addEventListener('click', e => { e.stopPropagation(); show('meet'); });
  const off = onLabChange(s => { head(); if (!r3) { const b = box.querySelector(`[data-lab="${s.id}"]`); if (b) chips(); } else r3.status?.(s); if (pop && pop.dataset.lab === s.id) show(s.id, true); });
  const want = () => {
    if (!on() || failed) return 'chips';
    if (!near) return 'wait';
    glc ||= gl() || { ok: false };
    return labMode({ on: true, gl: !!glc.ok, soft: !!glc.soft, force: !!force() }) === 'chips' ? 'chips' : '3d';
  };
  const sync = async () => {
    if (dead) return;
    const m = want();
    if (m === 'wait') { if (!r3 && !box.firstChild) { card.classList.add('lab3d'); box.innerHTML = '<div class="labwait">🧪 B1 불 켜는 중…</div>'; } return; }
    if (m === 'chips') { if (r3 || !box.querySelector('.labchips')) chips(); return; }
    if (r3 || busy) { r3?.kick(); return; }
    busy = true;
    try {
      const mod = await import('./lab3d.js');
      if (dead || want() !== '3d') return;
      box.innerHTML = ''; card.classList.remove('labflat'); card.classList.add('lab3d');
      r3 = await mod.createLab3d(box, { force: !!force(), isPaused, onPick: show, onFail: () => { failed = true; chips(); }, meet, stock: stk, bot: bot ? mood : null });
      if (!r3) { failed = true; chips(); }
    } catch (e) { console.warn('B1 픽셀 랩스 3D 를 못 켜서 칩 목록으로 봅니다', e); failed = true; chips(); }
    finally { busy = false; }
  };
  // 카드가 화면 가까이 오면 그때 3D 를 불러옴 (시작 때 안 함)
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !near) { near = true; sync(); } }, { rootMargin: '200px 0px' }) : null;
  if (io) io.observe(card); else near = true;
  sync();
  return {
    get mode() { return r3 ? '3d' : box.querySelector('.labchips') ? 'chips' : 'wait'; },
    kick() { r3?.kick(); },
    show(id) { show(id); }, // 🎨 v228.206 픽셀 테마에서 연구원을 누름
    sync() { if (!on()) failed = false; sync(); },
    destroy() { dead = true; clearInterval(mtick); io?.disconnect(); off(); close(); document.removeEventListener('keydown', onKey); try { r3?.destroy(); } catch { /* 이미 */ } r3 = null; },
  };
}
