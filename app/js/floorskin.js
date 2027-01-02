// 🖥 v228.282 전광판 픽셀 사무실 (새 테마): 팀 방마다 픽셀 직원 · 말풍선 · 승우 옆 최종 판정판 · 화면 전체 어두운 전광판 색
//  화면만 바꿈 (매매·요청·AI·기록 없음) · office.js 가 부르는 그리기 약속은 officepx.js 와 같음 · 초당 4번만 그림 (배터리)
// 직원 얼굴: [머리색, 옷색, 피부, 머리 모양]
export const LOOK = Object.freeze({
  TARO: ['#3a72d8', '#28498c', '#f1c8a0', 'phones'], DIANA: ['#8c5730', '#ad4f72', '#f1c8a0', 'long'], NOVA: ['#eacb4b', '#3f9a72', '#f1c8a0', ''], VIBE: ['#7b49c6', '#5b379c', '#f1c8a0', 'long'],
  BULL: ['#e2852f', '#dd7c28', '#f2a95f', 'horn'], BEAR: ['#c2352b', '#b23028', '#e08074', 'ear'],
  BGRD: ['#9aa3b8', '#4d4ba6', '#f1c8a0', 'cap'], AGGR: ['#f9743a', '#e0562a', '#f4a866', 'crown'], NEUT: ['#8297bb', '#5b6a88', '#eec9a6', 'tie'], CONS: ['#2f9f8c', '#22695f', '#eec9a6', 'bib'],
  ACE: ['#e9c968', '#2a2a35', '#f1c8a0', 'shade'], WATCH: ['#40404d', '#15151f', '#f1c8a0', 'suit'],
  SIM: ['#4fc47c', '#2c6044', '#f1c8a0', ''], TAPE: ['#2f4f96', '#3b82a0', '#f1c8a0', 'phones'], LEVI: ['#d9a040', '#80602c', '#f1c8a0', 'cap'], DESK: ['#ef8fae', '#b04f7c', '#f5d3b6', 'long'], INSP: ['#34425a', '#3f8f6a', '#f1c8a0', 'tie'], CHIEF: ['#9a5a3a', '#8a4a6a', '#f5d3b6', 'bow'],
});
export const ROOMS = Object.freeze([['애널리스트 팀', '#7d6139', 'p4', ['TARO', 'DIANA', 'NOVA', 'VIBE']], ['리서치룸', '#27437a', 'p2', ['BULL', 'BEAR']], ['리스크 · 검사팀', '#1d4f47', 'p4', ['BGRD', 'AGGR', 'NEUT', 'CONS']], ['트레이딩 본부', '#4c2b74', 'p2', ['ACE', 'WATCH']], ['데스크 · 지원팀', '#5a3440', 'p3', ['SIM', 'TAPE', 'LEVI', 'DESK', 'INSP', 'CHIEF']]]);
const STAND = ['BULL', 'BEAR', 'WATCH'], IDLE = { SIM: '새 신호 찾는 중', TAPE: '체결창 보는 중', LEVI: '펀딩비 모으는 중', DESK: '전담 코인 보는 중', INSP: '계획 점검 중', CHIEF: '하루 정리 중', WATCH: '보유 코인 지키는 중' };
// 픽셀 직원 한 칸 (40×25) · t 가 바뀌면 숨쉬기·눈 깜빡임·모니터 글자
export function face(c, k, t = 1, q = LOOK[k]) {
  const g = c?.getContext?.('2d'); if (!g || !q) return false; const [h, b, f, z] = q, r = (col, x, y, w, e) => { g.fillStyle = col; g.fillRect(x + 13, y, w, e); }, blink = t % 19 === 0, y = (t % 8 < 4 ? 0 : 1) + 2, B = y - 2; g.clearRect(0, 0, 40, 25);
  r(b, 2, 13 + B, 10, 1); r(b, 1, 14 + B, 12, 5); r(b, 2, 19 + B, 10, 2); r(b, 3, 21 + B, 8, 1); r('#0003', 5, 16 + B, 4, 1);
  r(h, 4, 1 + y, 6, 1); r(h, 2, 2 + y, 10, 1); r(h, 1, 3 + y, 12, z === 'long' ? 8 : 5); r(f, 2, 5 + y, 10, 5); r(f, 3, 10 + y, 8, 1); r(h, 3, 4 + y, 8, 1);
  if (z === 'shade') r('#0b0b12', 3, 6 + y, 8, 1); else { const e = blink ? '#0003' : '#1a1626', d = blink ? 7 : 6; r(e, 4, d + y, 2, 1); r(e, 8, d + y, 2, 1); }
  if (z === 'glasses') { r('#1d2540', 3, 6 + y, 3, 1); r('#1d2540', 8, 6 + y, 3, 1); r('#1d2540', 6, 6 + y, 2, 1); }
  r(['BULL', 'BEAR', 'AGGR'].includes(k) ? '#7c3016' : '#bd5b58', 6, 8 + y, 2, 1);
  if (z === 'phones') { r('#20222e', 0, 5 + y, 1, 3); r('#20222e', 13, 5 + y, 1, 3); }
  if (z === 'horn') { r('#f5ecd2', 1, y, 1, 2); r('#f5ecd2', 12, y, 1, 2); r('#f5ecd2', 0, 1 + y, 2, 1); r('#f5ecd2', 12, 1 + y, 2, 1); }
  if (z === 'ear') { r(h, 1, y, 2, 1); r(h, 11, y, 2, 1); r(h, 2, 1 + y, 2, 1); r(h, 10, 1 + y, 2, 1); }
  if (z === 'crown') { for (const x of [2, 5, 8, 11]) r('#ffd51f', x, y, 1, 2); r('#ffd51f', 5, 15 + B, 4, 1); r('#ffd51f', 4, 16 + B, 6, 1); }
  if (z === 'cap') { r('#f08a3a', 2, 1 + y, 10, 3); r('#f08a3a', 1, 3 + y, 13, 1); }
  if (z === 'tie') { r('#c9dbe8', 3, 14 + B, 8, 1); r('#c9dbe8', 6, 15 + B, 2, 2); } if (z === 'bib') r('#a9ecd9', 3, 14 + B, 8, 2);
  if (z === 'shade') { r('#d6b53c', 5, 14 + B, 4, 1); r('#d6b53c', 6, 15 + B, 2, 1); }
  if (z === 'suit') { r('#fff', 5, 13 + B, 4, 1); r('#fff', 4, 14 + B, 1, 1); r('#fff', 9, 14 + B, 1, 1); r('#d6b53c', 6, 14 + B, 2, 4); } if (z === 'bow') { r('#f07a9a', 9, 1 + y, 3, 2); r('#fff', 10, 1 + y, 1, 1); }
  if (!STAND.includes(k)) { const m = ['AGGR', 'NEUT', 'CONS', 'BGRD'].includes(k) ? 6 : 3; r('#0b0b14', m, 17, 9, 6); r('#2fb45c', m + 1, 18, 7, 4); r('#56d680', m + 1, 18, 7, 1); r('#a9f5bf', m + 2 + t % 5, 20, 1, 1); r('#20222e', m + 3, 23, 3, 2); }
  return true;
}
// 직원 카드 얼굴 (24×32 칸에 머리·어깨만)
export function cardFace(c, k) { const g = c?.getContext?.('2d'); if (!g || !LOOK[k] || !globalThis.document) return false; const o = document.createElement('canvas'); o.width = 40; o.height = 25; face(o, k, 1); g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height); g.drawImage(o, 12, 1, 16, 22, 0, 0, 24, 32); return true; }

// ── 색 바꾸기 ── style.css 에 박아 둔 밝은 색을 켤 때만 어둡게 (끄면 원래 글자 그대로 되돌림)
const hex2 = s => { let h = s.slice(1); if (h.length < 6) h = [...h].map(x => x + x).join(''); const n = [0, 2, 4, 6].map(i => parseInt(h.slice(i, i + 2), 16)); return [n[0], n[1], n[2], h.length > 6 ? n[3] / 255 : 1]; };
const lum = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255, sat = ([r, g, b]) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255, mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = (c, a) => (a < 1 ? `rgba(${c},${+a.toFixed(3)})` : `rgb(${c})`);
export function darkOf(rgba, role) { // role: bg 바탕 · fg 글자 · ln 줄
  const [r, g, b, a] = rgba, c = [r, g, b], L = lum(c), S = sat(c); if (a === 0) return null;
  if (role === 'fg') return L > 0.55 ? null : css(S > 0.25 ? mix(c, [255, 255, 255], 0.5) : mix([233, 230, 214], [150, 148, 168], Math.min(1, L / 0.55)), a);
  if (role === 'ln') return L < 0.45 ? null : css([42, 42, 64], a); if (L < 0.55) return null;
  return css(S > 0.13 ? mix([14, 14, 24], c, 0.16) : mix([11, 11, 19], [30, 30, 46], (1 - L) * 2), a);
}
const COL = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\bwhite\b/gi, rgba = s => (s[0] === '#' ? hex2(s) : /^white$/i.test(s) ? [255, 255, 255, 1] : (q => [+q[0], +q[1], +q[2], q[3] == null ? 1 : +q[3]])(s.match(/[\d.]+/g) || []));
const roleOf = p => (/^(color|fill|-webkit-text-fill-color|caret-color|text-decoration)/.test(p) ? 'fg' : /^(border|outline|stroke|box-shadow|text-shadow)/.test(p) ? 'ln' : /^background/.test(p) ? 'bg' : '');
const decls = t => { const o = []; let d = 0, s = ''; for (const ch of t) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ';' && !d) { o.push(s); s = ''; } else s += ch; } if (s.trim()) o.push(s); return o; };
export function darkText(t) {
  const D = decls(t).map(x => { const i = x.indexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }), gold = D.some(([p, v]) => /^background/.test(p) && /var\(--(acc|ok|gold|up|dn)\)/.test(v)); let ch = false;
  const out = D.map(([p, v]) => { const role = roleOf(p); if (!role || /url\(/.test(v)) return `${p}:${v}`; if (gold && p === 'color') { ch = true; return 'color:#14120a'; } const n = v.replace(COL, m => { const q = rgba(m); if (q.some(x => !Number.isFinite(x))) return m; const r = darkOf(q, role); if (r) ch = true; return r || m; }); return `${p}:${n}`; });
  return ch ? out.join(';') : null;
}
let kept = null;
export function floorTheme(on, doc = globalThis.document) {
  const h = doc?.documentElement; if (!h) return; h.classList.toggle('fl', !!on); try { if (on) localStorage.setItem('pt.fl', '1'); else localStorage.removeItem('pt.fl'); } catch { /* 깜빡임만 */ }
  const tc = doc.querySelector?.('meta[name=theme-color]'); if (tc) { tc.dataset.o ||= tc.content; tc.content = on ? '#171724' : tc.dataset.o; }
  if (!on) { for (const [r, t] of kept || []) try { r.style.cssText = t; } catch { /* 없어진 줄 */ } kept = null; return; } if (kept) return; kept = [];
  const walk = L => { for (const r of L) { if (r.cssRules?.length && !r.style) { walk(r.cssRules); continue; } if (!r.style || !r.selectorText || /^:root|\.fl\b|\.bubble|\.ver0|3d/.test(r.selectorText)) continue; const t = r.style.cssText, n = /:\s*;/.test(t) ? null /* 빈 칸이 섞인 줄은 글자로 되돌릴 수 없어 그대로 둠 */ : darkText(t); if (n) { kept.push([r, t]); r.style.cssText = n; } } };
  for (const s of doc.styleSheets) { if (/floor\.css/.test(s.href || '')) continue; try { walk(s.cssRules); } catch { /* 다른 곳 꾸밈 */ } }
}

// ── 방 그리기 ──
const E = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
export function createFloor(office, host, { nameOf, roleOf: job, open = null, held = null, verdict = null, stock = [], onStk = null, onBoard = null } = {}) {
  const root = E('div', 'fl-rooms'), P = [], slow = !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches; let ver = null, acc = 1e3, t = 1, hold = new Set(), heldAt = 0;
  const man = (k, nm, jb, look, go) => { const b = E('button', 'fl-man'); b.type = 'button'; const s = E('span', 'fl-say off'), cv = E('canvas'); cv.width = 40; cv.height = 25; b.append(s, cv, E('span', 'fl-desk' + (STAND.includes(k) ? ' no' : '')), E('em', '', nm), E('small', '', jb)); b.onclick = go; const p = { k, b, s, cv, look, tx: null, cls: '' }; P.push(p); return b; };
  const room = (title, col, cls, kids, i) => { const r = E('section', 'fl-room'), eq = E('i', 'fl-eq'), pp = E('div', 'fl-ppl ' + cls); r.style.setProperty('--c', col); eq.setAttribute('aria-hidden', 'true'); for (let j = 0; j < 12; j++) { const s = E('s'); s.style.height = 25 + (j * 37 + i * 19) % 70 + '%'; if (!((j * 7 + i) % 3)) s.className = 'r'; eq.append(s); } pp.append(...kids); r.append(E('h3', '', title), eq, pp); return r; };
  ROOMS.forEach(([title, col, cls, all], i) => {
    const ks = all.filter(k => office.people?.[k]), r = room(title, col, cls === 'p2' ? cls : ks.length === 4 ? 'p4' : 'p3', ks.map(k => man(k, nameOf?.(k) || k, job?.(k) || '', LOOK[k], () => open?.(k))), i);
    if (i === 1) { const b = E('button', 'fl-board'); b.type = 'button'; b.setAttribute('aria-label', '시완 예측 차트'); b.onclick = () => onBoard?.(); r.append(b); }
    if (i === 3) { ver = E('div', 'fl-ver'); const q = E('div', 'fl-hq'); q.append(r.lastChild, ver); r.append(q); } root.append(r);
  });
  if (stock.length) root.append(room('주식팀 · B1', '#2f3f2a', 'p3', stock.map(s => man('stk:' + s.id, s.name, s.role.split(/[·(]/)[0].trim(), [s.look.hair, s.look.shirt, s.look.skin, s.look.kind === 'glasses' ? 'glasses' : ''], () => onStk?.(s.id))), 5));
  host.append(root); host.classList.add('flc');
  const sayOf = p => { const o = office.people?.[p.k]; if (!o) return p.k.startsWith('stk:') ? '' : null; const b = office.bubbles?.[p.k]; if (b?._say && (b.classList.contains('show') || performance.now() - (b._at || 0) < 600e3) && !(b.classList.contains('work') && !o.busy)) return b._say; return o.busy ? '일하는 중…' : IDLE[p.k] || '대기 중'; };
  function text() {
    if (Date.now() - heldAt > 2e3) { heldAt = Date.now(); try { hold = new Set(held?.() || []); } catch { hold = new Set(); } }
    for (const p of P) { const tx = sayOf(p), o = office.people?.[p.k], cls = 'fl-man' + (o?.busy ? ' on' : '') + (hold.has(p.k) ? ' has' : '') + (o?.away ? ' rest' : ''); if (tx !== p.tx) { p.tx = tx; p.s.textContent = tx || ''; p.s.className = 'fl-say' + (tx ? '' : ' off'); } if (cls !== p.cls) p.b.className = p.cls = cls; }
    let v = null; try { v = verdict?.(); } catch { v = null; } if (!ver || !v) return; const key = JSON.stringify(v); if (ver.dataset.k === key) return; ver.dataset.k = key; ver.className = 'fl-ver ' + (v.cls || '');
    ver.replaceChildren(E('span', 'fl-dim', `최종 판정 · ${v.coin}`), E('strong', '', v.side)); if (v.yes != null) { const b = E('div', 'fl-bar'), a = E('s'), z = E('s'); a.style.width = v.yes * 100 / 3 + '%'; z.style.width = v.no * 100 / 3 + '%'; b.append(a, z); ver.append(b, E('p', 'fl-dim', `찬성 ${v.yes} · 반대 ${v.no} · 합계 ${v.sum}`)); }
    const d = E('dl'); for (const [a, x] of v.rows) d.append(E('dt', '', a), E('dd', '', x)); ver.append(d);
  }
  const draw = () => { t++; P.forEach((p, i) => face(p.cv, p.k, slow ? 1 : t + i * 5, p.look)); };
  text(); draw();
  return { skin: 'floor', frame(dt) { acc += dt; if (acc < 250) return; acc = 0; text(); if (!slow) draw(); }, anchor: () => ({ x: 0, y: 60, h: 0 }), boardPoint: () => ({ x: -1, y: -1 }), boardHit: () => false, walking: () => false, rushing: () => false, at: () => true, destroy() { root.remove(); host.classList.remove('flc'); } };
}
