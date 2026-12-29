// 📈 v228.167 주식팀 자리 (태민 · 아이) · 모의 준비
//  지금은 자리 + 정보 카드만: 거래 없음 · 네트워크 요청 없음 · AI 부름 없음 · 저장 없음 · 코인 매매·회의·엔진과 안 이어짐
//  그림은 픽셀 사무실(office.js)의 오리지널 그림 함수를 그대로 씀 (새 외부 그림 없음)
import { pxChar, pxDesk, pxCarpet, pxPlant, pxShelf } from './office.js';
import { usClockLines } from './stockcore.js'; // 📈 v228.168 장 시간·휴장일 (Intl 뉴욕 시간대 · 요청 없음)
import { stkGuardLines } from './stockguard.js'; // 📈 v228.170 모의 보호 줄 (증명 기준·아이 예산·분리 · 읽기만)

export const STK_HEAD = '📈 주식팀 (모의 준비)';
export const STK_STATE = '모의 준비 중 · 토스 키 아직 없음 · 거래 안 함';
export const STK_STATE_ON = '모의 준비 중 · 토스 키 서버에 있음 · 거래 안 함'; // 🔑 v228 서버 상태의 토스 키 참·거짓 (값은 폰에 없음)
export const stkTossLine = toss => `🔑 토스 키: ${toss === true ? '서버에 있음' : '아직 없음'}`;
export const STK_NEXT = '토스 키(서버 sudo pt-keys) → 시세 연결 → 모의 매매';
export const STK_NEXT_MOCK = '토스 키(서버 sudo pt-keys) → 토스 시세가 맞으면 자동으로 토스 · 아니면 야후 그대로'; // 📈 v228.172
export const STK_V1_NOTE = '모의만 · 실제 주문 없음'; // 📈 v228.173

// 직원 2명 (사무실 직원·B1 연구소와 다른 새 이름)
//  look: 사무실 캐릭터 틀(12x16)의 색·모양 (office.js drawChar 가 그림)
export const STK_STAFF = Object.freeze([
  Object.freeze({
    id: 'STK_CODE', emoji: '🤖', name: '태민', role: '주식 코드 · v1.0 30:50:20 (AI 0원)', tag: 'STOCK CODE',
    look: Object.freeze({ kind: 'glasses', hair: '#2b3a2a', skin: '#f0c9a2', shirt: '#2f8a5a', acc: '#c8f5a0', pants: '#1f2a24', glass: '#1d2540' }),
    lines: Object.freeze([ // 📈 v228.173 v1.0 최종안 (코드만 · 하루 한 번 미국 마감 뒤)
      '🏦 금고 30% VOO: 입금마다 조건 없이 사서 안 팖',
      '⚔ 본진 50% SPXL·TQQQ: 각자 200일선 위면 보유 · 아래면 현금 (입금은 대기 현금)',
      '🎯 스윙 20% NVDL: SPXL 200일선 위일 때만 보유',
      '🔒 레버리지 80% 넘으면 70% 까지 팔아 VOO 로 (수익 확정)',
      '🕒 마감 20분 뒤 판단 · 다음 개장 시가 체결 (모의)',
      '💸 AI 비용 0원 (코드만)',
      '🇰🇷 국내 4칸 (KST 08:45~15:30): 반도체·한미반도체 돌파 · 코스닥150·KODEX 200 20MA 스윙',
    ]),
    idle: Object.freeze(['📚 공부 중', '☕', '🔑 키 기다리는 중', '…']),
  }),
  Object.freeze({
    id: 'STK_AI', emoji: '🧠', name: '아이', role: '주식 AI · v1.0 에선 꺼짐 (자리만)', tag: 'STOCK AI',
    look: Object.freeze({ kind: 'long', hair: '#3a2a5a', skin: '#f4cfae', shirt: '#5a4fc8', acc: '#ffd84a', pants: '#232040' }),
    lines: Object.freeze([ // 📈 v228.173 주식 AI 영구 끔 (자리·그림만 남김)
      '😴 v1.0 은 AI 를 안 불러요 (코드만 · 하루 한 번)',
      '🪑 자리·그림만 남음 (매매에 안 닿음)',
    ]),
    idle: Object.freeze(['☕', '📖 읽는 중', '…', '🔑 키 기다리는 중']),
  }),
]);
export const stkStaff = id => STK_STAFF.find(s => s.id === id) || null;

// ── 🇺🇸 서머타임 (미국 규칙: 3월 둘째 일요일 02:00 ~ 11월 첫째 일요일 02:00, 동부 시각)
const sunday = (y, m, nth) => { const d1 = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + ((7 - d1) % 7) + 7 * (nth - 1); };
export function usDst(ms = Date.now()) {
  const t = Number(ms); if (!Number.isFinite(t)) return false;
  const y = new Date(t).getUTCFullYear();
  const start = Date.UTC(y, 2, sunday(y, 2, 2), 7); // 02:00 EST = 07:00 UTC
  const end = Date.UTC(y, 10, sunday(y, 10, 1), 6); // 02:00 EDT = 06:00 UTC
  return t >= start && t < end;
}
// 미국 정규장 (한국 시각)
export const US_KST = Object.freeze({ dst: '22:30~05:00', std: '23:30~06:00' });
export function usHoursKst(ms = Date.now()) {
  const dst = usDst(ms);
  return { dst, hours: dst ? US_KST.dst : US_KST.std, label: dst ? '서머타임' : '평시' };
}

// ── 카드 (사무실 직원 카드와 같은 #sheet-card 모양 · 글만)
const esc0 = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 📈 v228.172 mock: stockmock.js mockCard() 글 묶음 (있으면 모의 매매 줄 · 🚨 전부 현금 단추) · 없으면 예전 모의 준비 카드
const ul = (a, esc) => `<ul>${a.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
export function stkSheetHtml(id, now = Date.now(), esc = esc0, toss = null, mock = null) {
  const s = stkStaff(id); if (!s) return '';
  const u = usHoursKst(now), other = u.dst ? `평시 ${US_KST.std}` : `서머타임 ${US_KST.dst}`;
  if (mock && typeof mock === 'object' && mock.status && Array.isArray(mock.secs)) { // 📈 v228.173 v1.0 카드: 접는 묶음 · 단추 (390px · 짧게)
    const S = mock.secs.filter(x => x && x.h && Array.isArray(x.lines) && x.lines.length);
    const B = (Array.isArray(mock.btns) ? mock.btns : []).filter(b => b && /^stk-[a-z-]+$/.test(String(b.id || '')));
    return `<header><b id="sheet-name">${esc(s.emoji + ' ' + s.name)}</b><span>${esc(s.role)}</span><button id="sheet-x" aria-label="닫기">✕</button></header>`
      + `<p class="sum">📈 주식팀 · ${esc(s.tag)}${mock.badge ? ` · <b class="stk-badge">${esc(mock.badge)}</b>` : ''}</p>`
      + `<h4>📌 상태</h4>${ul([...(Array.isArray(mock.head) ? mock.head.filter(Boolean).map(String) : []), stkTossLine(toss)], esc)}`
      + S.map(x => `<details class="stk-sec"${x.open ? ' open' : ''}><summary>${esc(x.h)}</summary>${ul(x.lines.filter(Boolean).map(String), esc)}</details>`).join('')
      + (B.length ? `<p class="note stk-btns">${B.map(b => `<button type="button" id="${esc(b.id)}">${esc(b.t)}</button>`).join(' ')} <small>${esc(typeof mock.note === 'string' && mock.note ? mock.note : STK_V1_NOTE)}</small></p>` : '')
      + `<details class="stk-sec"><summary>🕘 미국 장 · 🛡 보호 · 📋 하는 일</summary><ul><li>${esc(u.hours)} (지금 ${esc(u.label)})<small>${esc(other)}</small></li>${usClockLines(now).map(l => `<li>${esc(l)}</li>`).join('')}${stkGuardLines(now).map(l => `<li>${esc(l)}</li>`).join('')}${s.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
  }
  if (mock && typeof mock === 'object' && mock.status) {
    const A = k => (Array.isArray(mock[k]) ? mock[k].filter(Boolean).map(String) : []);
    return `<header><b id="sheet-name">${esc(s.emoji + ' ' + s.name)}</b><span>${esc(s.role)}</span><button id="sheet-x" aria-label="닫기">✕</button></header>`
      + `<p class="sum">📈 주식팀 · ${esc(s.tag)}</p>`
      + `<h4>📌 상태</h4>${ul([...A('head'), stkTossLine(toss)], esc)}`
      + (A('now').length ? `<h4>📍 지금</h4>${ul(A('now'), esc)}` : '')
      + (A('money').length ? `<h4>💵 모의 자산</h4>${ul(A('money'), esc)}` : '')
      + (A('trades').length ? `<h4>🧾 거래 (최근 5)</h4>${ul(A('trades'), esc)}` : '')
      + (A('proof').length ? `<h4>📏 증명 진행</h4>${ul(A('proof'), esc)}` : '')
      + (mock.btn !== false ? `<p class="note">${mock.halted ? '<button type="button" id="stk-resume">▶ 다시 시작</button>' : '<button type="button" id="stk-flat">🚨 전부 현금</button>'} <small>모의만 · 실제 주문 없음</small></p>` : '')
      + `<h4>🕘 미국 정규장 (한국 시각)</h4><ul><li>${esc(u.hours)} (지금 ${esc(u.label)})<small>${esc(other)}</small></li></ul>`
      + `<h4>🕒 지금 미국 장</h4>${ul(usClockLines(now), esc)}`
      + `<h4>🛡 모의 보호</h4>${ul(stkGuardLines(now), esc)}`
      + `<h4>📋 하는 일</h4>${ul(s.lines, esc)}`
      + `<h4>➡ 다음 단계</h4><ul><li>${esc(STK_NEXT_MOCK)}</li></ul>`;
  }
  return `<header><b id="sheet-name">${esc(s.emoji + ' ' + s.name)}</b><span>${esc(s.role)}</span><button id="sheet-x" aria-label="닫기">✕</button></header>`
    + `<p class="sum">${esc(STK_HEAD)} · ${esc(s.tag)}</p>`
    + `<h4>📋 하는 일</h4><ul>${s.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`
    + `<h4>📌 상태</h4><ul><li>${esc(toss === true ? STK_STATE_ON : STK_STATE)}</li><li>${esc(stkTossLine(toss))}</li></ul>`
    + `<h4>🕘 미국 정규장 (한국 시각)</h4><ul><li>${esc(u.hours)} (지금 ${esc(u.label)})<small>${esc(other)}</small></li></ul>`
    + `<h4>🕒 지금 미국 장</h4><ul>${usClockLines(now).map(l => `<li>${esc(l)}</li>`).join('')}</ul>`
    + `<h4>🛡 모의 보호</h4><ul>${stkGuardLines(now).map(l => `<li>${esc(l)}</li>`).join('')}</ul>`
    + `<h4>➡ 다음 단계</h4><ul><li>${esc(STK_NEXT)}</li></ul>`;
}

// ── 그림 (작은 주식팀 구석 · 논리 360x88 · 2배로 또렷하게)
export const STK_W = 360, STK_H = 88;
const SC2 = 2, OL = '#23202a', FONT = 'Galmuri11, monospace';
export const STK_SEATS = Object.freeze({ STK_CODE: [222, 62], STK_AI: [306, 62] });
// 누를 자리 (사람 몸 + 책상 · 이름표)
export function stkHit(x, y) {
  for (const s of STK_STAFF) {
    const [sx, sy] = STK_SEATS[s.id];
    if (x >= sx - 30 && x <= sx + 30 && y >= sy - 50 && y <= sy + 22) return s.id;
  }
  return null;
}
const R = (c, col, a, b, w, h) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
function tag(c, text, x, y) {
  c.font = `8px ${FONT}`; c.textBaseline = 'middle';
  const w = Math.ceil(c.measureText(text).width) + 6, l = Math.round(x - w / 2);
  R(c, OL, l - 1, y - 1, w + 2, 12); R(c, '#fffdf4', l, y, w, 10); c.fillStyle = '#23202a'; c.fillText(text, l + 3, y + 5.5);
}
function bubble(c, text, x, y, left = false) {
  c.font = `8px ${FONT}`; c.textBaseline = 'middle';
  const w = Math.ceil(c.measureText(text).width) + 8, l = Math.round(left ? Math.max(2, x - 14 - w) : Math.min(STK_W - w - 2, x + 14));
  R(c, OL, l - 1, y - 1, w + 2, 13); R(c, '#ffffff', l, y, w, 11); R(c, '#ffffff', left ? l + w - 5 : l + 2, y + 11, 3, 2);
  c.fillStyle = '#3a3448'; c.fillText(text, l + 4, y + 6);
}
export function stkDraw(c, t = 0, talk = {}) {
  c.imageSmoothingEnabled = false;
  pxCarpet(c, 0, 0, STK_W, STK_H, '#b9c9b2', '#c3d2bc');
  R(c, '#8a9a84', 0, 0, STK_W, 3); // 윗벽 선
  pxShelf(c, 250, 24, 28); pxPlant(c, 346, 84); pxPlant(c, 160, 84);
  for (const s of STK_STAFF) {
    const [x, y] = STK_SEATS[s.id], k = Math.floor(t / 400) + (s.id === 'STK_AI' ? 3 : 0);
    pxChar(c, s.look, x, y, { blink: k % 11 === 0, type: (k % 6 < 3) ? 0 : (k % 2) + 1 });
    pxDesk(c, x, y + 4, { wide: 40, paper: s.id === 'STK_CODE' });
    tag(c, `${s.emoji} ${s.name}`, x, y - 46);
    if (talk[s.id]) bubble(c, talk[s.id], x, 28, s.id === 'STK_AI');
  }
}

// ── 화면에 달기 (DOM 있을 때만 · 보일 때만 0.4초마다 다시 그림 · 저장 없음)
export function mountStock(el, { srv = false, open = () => {}, isPaused = () => false } = {}) {
  if (!el || typeof document === 'undefined') return null;
  if (srv) { el.hidden = true; return null; }
  const cv = el.querySelector('canvas'); if (!cv) return null;
  cv.width = STK_W * SC2; cv.height = STK_H * SC2;
  const c = cv.getContext('2d'); if (!c) return null;
  const talk = {}; let until = 0, timer = 0;
  const draw = () => {
    if (document.hidden || isPaused() || !cv.offsetParent) return; // 다른 탭이면(안 보이면) 안 그림 · 배터리
    const t = Date.now();
    if (t > until) { // 💬 가끔 한 명만 짧게 (말은 쉬는 말뿐 · 매매 말 없음)
      for (const k of Object.keys(talk)) delete talk[k];
      if (Math.random() < 0.35) { const s = STK_STAFF[Math.random() < 0.5 ? 0 : 1]; talk[s.id] = s.idle[Math.floor(Math.random() * s.idle.length)]; }
      until = t + 4000 + Math.random() * 5000;
    }
    c.setTransform(SC2, 0, 0, SC2, 0, 0); stkDraw(c, t, talk);
  };
  cv.addEventListener('click', ev => {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const id = stkHit((ev.clientX - r.left) * STK_W / r.width, (ev.clientY - r.top) * STK_H / r.height);
    if (id) open(id);
  });
  for (const b of el.querySelectorAll('[data-stk]')) b.addEventListener('click', () => open(b.dataset.stk));
  draw(); timer = setInterval(draw, 400);
  return { draw, stop: () => clearInterval(timer) };
}
