// 🧪 v228.76 B1 픽셀 랩스 카드: 3D 연구소(lab3d.js) 또는 칩 목록 · 직원 누르면 작은 카드
//  ☁️ 서버 페이지면 카드 숨김 (아무것도 안 돎 · 매매 CPU 0) · 3D 는 카드가 처음 화면 가까이 올 때만 불러옴
import { LAB_STAFF, LAB_ZONES, LAB_DOT, labMode, labStatusText, onLabChange, labStaff } from './lab.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ZONE_ORDER = ['chief', 'desk', 'ctrl', 'stop', 'ops'];

// 칩 목록 (3D 끔·WebGL 없음·실패) — 구역별 · 그림 루프 없음
export function labChipsHtml() {
  return '<div class="labchips">' + ZONE_ORDER.map(z => {
    const list = LAB_STAFF.filter(s => s.zone === z);
    return `<div class="labzone"><div class="labzn">${esc(LAB_ZONES[z])}</div><div class="labzr">${list.map(s => `<button type="button" class="labchip" data-lab="${s.id}"><i style="background:${LAB_DOT[s.status]}"></i><span class="le">${s.emoji}</span><b>${esc(s.name)}</b><span class="lr">${esc(s.role)}</span></button>`).join('')}</div></div>`;
  }).join('') + '</div>';
}
// 작은 카드 (이름 · 하는 일 · 한 줄 설명 · 상태 · 대표님 아이디어 번호)
export function labPopHtml(s) {
  if (!s) return '';
  return `<div class="labpop" role="dialog" aria-label="${esc(s.name)} 카드"><button type="button" class="labx" data-labx aria-label="닫기">✕</button>`
    + `<div class="lph"><span class="le">${s.emoji}</span><b>${esc(s.name)}</b><span class="lr">${esc(s.role)}</span></div>`
    + `<p class="lpd">${esc(s.desc)}</p>`
    + `<div class="lps"><i style="background:${LAB_DOT[s.status]}"></i>${esc(labStatusText(s))}</div>`
    + `<div class="lpm"><span>📍 ${esc(LAB_ZONES[s.zone] || '')}</span><span>💡 대표님 아이디어 ${(s.nos || [s.no]).map(n => '#' + n).join(' · ')}</span></div></div>`;
}

// card: #labcard · opt: { srv, on(), gl(), force(), isPaused() }
export function mountLab(card, { srv = false, on = () => true, gl = () => ({ ok: false }), force = () => false, isPaused = () => false } = {}) {
  const stub = { kick() {}, sync() {}, destroy() {}, mode: 'off' };
  if (!card) return stub;
  if (labMode({ srv }) === 'off') { card.hidden = true; return stub; } // ☁️ 서버 페이지
  const box = card.querySelector('#labbox') || card;
  let r3 = null, busy = false, failed = false, glc = null, near = false, dead = false, pop = null;
  const show = id => {
    pop?.remove(); pop = null;
    const s = labStaff(id); if (!s) return;
    const w = document.createElement('div'); w.innerHTML = labPopHtml(s); pop = w.firstChild; card.appendChild(pop);
    pop.querySelector('[data-labx]')?.addEventListener('click', e => { e.stopPropagation(); pop?.remove(); pop = null; });
  };
  const chips = () => {
    if (r3) { try { r3.destroy(); } catch { /* 이미 */ } r3 = null; }
    card.classList.remove('lab3d'); card.classList.add('labflat');
    box.innerHTML = labChipsHtml();
  };
  box.addEventListener('click', e => { const b = e.target.closest?.('[data-lab]'); if (b) show(b.dataset.lab); });
  const off = onLabChange(s => { if (!r3) { const b = box.querySelector(`[data-lab="${s.id}"]`); if (b) chips(); } else r3.status?.(s); if (pop && pop.querySelector('b')?.textContent === s.name) show(s.id); });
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
      r3 = await mod.createLab3d(box, { force: !!force(), isPaused, onPick: show, onFail: () => { failed = true; chips(); } });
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
    sync() { if (!on()) failed = false; sync(); },
    destroy() { dead = true; io?.disconnect(); off(); pop?.remove(); try { r3?.destroy(); } catch { /* 이미 */ } r3 = null; },
  };
}
