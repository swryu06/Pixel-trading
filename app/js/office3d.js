// 🏢 v193 3D 사무실: office.js 의 Office 상태(자리·걷기·일·회의·말풍선)를 매 프레임 읽어 아이소메트릭 3D 로 그림.
//  상태·누르기 동작은 모두 Office 그대로 (이 파일은 그리기만). three.js 는 켤 때만 불러옴 (못 켜면 예전 픽셀 사무실).
//  절전·숨은 탭·다른 탭이면 그리기를 멈춤 (절전은 rAF 자체가 멈춤 · office.js).
//  그림·모델은 모두 이 파일의 코드로 만든 오리지널입니다.
import { W, H, AGENTS, CN_STAFF, cnTagText, layout, nameOf, AWAY, mkNet, netPath } from './office.js';
import { makeFx } from './fx3d.js'; // 🏆 v226.13 3D 결과 연출
import { carryTag, carryPaperOn } from './carry.js'; // 📄 v226.18 보고서 들고 가기

let T = null; // three (create3d 에서 불러옴)

// ── 좌표: 논리 360×460 (바닥은 y 24~460) → 월드 (1px = 0.05)
export const SC = 0.05, OX = W / 2, OY = (24 + H) / 2;
export const FX = (W / 2) * SC, FZ = ((H - 24) / 2) * SC; // 바닥 반 크기 (9 × 10.9)
export const toWorld = (x, y) => [(x - OX) * SC, (y - OY) * SC];
export const fromWorld = (X, Z) => [X / SC + OX, Z / SC + OY];

// ── 그리기 모드: 절전·화면 숨김이면 멈춤 · 사무실 탭이 아니면 걷기 계산만 · 아니면 그림
export function frameMode({ paused = false, hidden = false, tabOn = true } = {}) {
  if (paused || hidden) return 'stop';
  return tabOn ? 'render' : 'step';
}
// 🌙 자동 절전: 분(0=끔) 동안 손대지 않으면 · 결재 창이 열려 있으면 절대 안 함 · 이미 절전이면 안 함
export const AUTO_SLEEP_CHOICES = [0, 5, 10, 30];
export function autoSleepDue({ min = 0, idleMs = 0, sleeping = false, approval = false } = {}) {
  const m = +min;
  if (!(m > 0) || sleeping || approval) return false;
  return idleMs >= m * 60e3;
}
// 일한 시간 'm:ss'
export const fmtElapsed = ms => { const s = Math.max(0, Math.floor((+ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// 바닥 고리 색: 일 초록 · 회의 파랑 · 말하고 기다림 주황 · 없음
export function ringKind(p, t) {
  if (!p) return null;
  if (p.busy) return 'work';
  if (p.atMeet || p.atSell) return 'meet';
  if (p.talkUntil > t) return 'wait';
  return null;
}
export const RING_COL = { work: '#2fbf71', wait: '#f0a830', meet: '#3b82f6' };
const DK_DOT = { g: '🟢', y: '🟡', r: '🔴' }; // 🟢 v224
export const DOT_COL = { work: '#2fbf71', talk: '#f0a830', walk: '#3b82f6', meet: '#3b82f6', idle: '#b9b0a6' };

// ── 이름표 겹침 풀기: items [{ k, x, y, w, h }] (x 가운데 · y 아래) → [{ k, left, top, w, h }] · 틀(bw×bh) 안 · 서로 안 겹침
export function pillLayout(items, bw, bh, { gap = 2, pad = 3, iter = 40, up = 0.75 } = {}) {
  const r = items.map(it => ({ k: it.k, w: it.w, h: it.h, left: it.x - it.w / 2, top: it.y - it.h }));
  const clamp = b => { b.left = Math.max(pad, Math.min(bw - pad - b.w, b.left)); b.top = Math.max(pad, Math.min(bh - pad - b.h, b.top)); };
  r.forEach(clamp);
  for (let n = 0; n < iter; n++) {
    let moved = false;
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const a = r[i], b = r[j];
      const ox = Math.min(a.left + a.w, b.left + b.w) - Math.max(a.left, b.left) + gap;
      const oy = Math.min(a.top + a.h, b.top + b.h) - Math.max(a.top, b.top) + gap;
      if (ox <= 0 || oy <= 0) continue;
      moved = true;
      if (oy <= ox) { const d = oy + 0.5, s = a.top < b.top || (a.top === b.top && i < j) ? -1 : 1; a.top += s * d * (s < 0 ? up : 1 - up); b.top -= s * d * (s < 0 ? 1 - up : up); } // 위쪽 것을 더 올림 (아래 사람 머리를 덜 가림)
      else { const d = ox / 2 + 0.25, s = a.left < b.left || (a.left === b.left && i < j) ? -1 : 1; a.left += s * d; b.left -= s * d; }
    }
    r.forEach(clamp);
    if (!moved) break;
  }
  return r;
}
export const overlaps = (a, b) => a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;

// ── WebGL 되는지 (소프트웨어 렌더러면 배터리·속도 때문에 픽셀 사무실 · force 면 그래도 켬)
export function glInfo(doc = globalThis.document) {
  try {
    const c = doc.createElement('canvas');
    const g = c.getContext('webgl2'); // three r170 은 WebGL2 만 (WebGL1 뿐인 옛 폰은 픽셀 사무실)
    if (!g) return { ok: false, soft: false, name: '' };
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    const name = String((ext && g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || '');
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true, soft: /swiftshader|llvmpipe|software|basic render/i.test(name), name };
  } catch { return { ok: false, soft: false, name: '' }; }
}

// ── 사람 모습 (직원 키별 · 오리지널)
export const LOOK = {
  SIM: { hair: '#4f9a5e', shirt: '#f4f1ea', glasses: '#2b2b2b', collar: '#e4dfd4' },
  NOVA: { hair: '#e3c063', shirt: '#f0c84a', bun: true },
  TARO: { hair: '#24221f', shirt: '#3f73c7', glasses: '#202020' },
  DIANA: { hair: '#7d2a36', shirt: '#e0656a', long: true },
  VIBE: { hair: '#7754b5', shirt: '#cfc7e8', phones: '#2c2c30' },
  LEVI: { hair: '#3a2c24', shirt: '#ee8a3a', cap: '#2b9c95' },
  TAPE: { hair: '#24335c', shirt: '#2f9f9a', glasses: '#ef8a2f' },
  BULL: { hair: '#6b4630', shirt: '#cc3d3a', horns: true },
  BEAR: { hair: '#7a5236', shirt: '#4b7bd0', bear: '#7a5236' },
  ZEN: { hair: '#8a6a4e', shirt: '#3a9a6a', bald: true, collar: '#e8f5c8' },
  INSP: { hair: '#5c3d2a', shirt: '#8b5e3c', visor: '#4f9e5a' },
  AGGR: { hair: '#2c2420', shirt: '#d24a3e', cap: '#c43a35' },
  NEUT: { hair: '#6e4a2f', shirt: '#7d8450' },
  CONS: { hair: '#27365e', shirt: '#5f6b7b', long: true },
  BLITZ: { hair: '#2a2420', shirt: '#3b6fc4', cap: '#9fcbe8' },
  WATCH: { hair: '#3d2d22', shirt: '#4e9c5a', phones: '#e8e3da' },
  ACE: { hair: '#1e1c1b', shirt: '#2c2f38', suit: true, pants: '#25272e' },
  CHIEF: { hair: '#4b3426', shirt: '#9a9b9f', bun: true },
  DESK: { hair: '#5a3424', shirt: '#2e3e6e', phones: '#9be05a' }, // 🎯 v212 유진 (헤드셋)
};
// 책상 모양 (모니터 수 · 폭은 논리 wide 에서)
const MONS = { SIM: 3, BLITZ: 3, WATCH: 2, TAPE: 2 };
// 회의 테이블 가운데 (회의 자리는 이쪽을 봄)
const MEET_C = [180, 92], SELL_C = [256, 419];
// 방·팀 이름 (바닥 위치)
export const ZONES = [['퀀트·서버실', 80, 133], ['회의실', 232, 133], ['대표실', 340, 133], ['분석팀', 212, 292], ['리서치팀', 336, 292], ['트레이딩팀', 150, 386], ['리스크팀', 334, 448]]; // 방 앞쪽 모서리 (이름표와 덜 겹침)
const BOARD = [136, 36];
export const ELEV = 1.0; // 카메라 높이 (1 = 표준 아이소 · 🎨 v194 승인 시안과 같음)

// ── 작은 도구
const C = { wall: '#f1e9dc', wallCap: '#4a3a2f', slab: '#946c4b', slabDark: '#c9a77f', desk: '#f7f5f0', deskLeg: '#e7e2da', mon: '#26292d', chair: '#3d3f44', frame: '#34302c', skin: '#f6d6bd', pants: '#3a3d48', shoe: '#2a2a2e' };
const matCache = new Map();
function M(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const m = new T.MeshStandardMaterial({ color, roughness: o.r ?? 0.62, metalness: o.m ?? 0 });
  if (o.emissive) { m.emissive = new T.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  matCache.set(key, m);
  return m;
}
function mesh(geo, mat, cast = true, recv = true) { const m = new T.Mesh(geo, typeof mat === 'string' ? M(mat) : mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
function at(o, x, y, z) { o.position.set(x, y, z); return o; }
// 둥근 상자 (BoxGeometry 꼭짓점을 안쪽 상자에서 r 만큼 밀어냄)
function roundBox(w, h, d, r, seg = 2) {
  const s = seg * 2 + 1, g = new T.BoxGeometry(1, 1, 1, s, s, s);
  r = Math.max(0.001, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
  const P = g.attributes.position, N = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    for (let a = 0; a < 3; a++) {
      const u = P.getComponent(i, a), k = Math.round((u + 0.5) * s), hf = half[a];
      v[a] = k <= seg ? -hf + r * (k / seg) : k >= s - seg ? hf - r * ((s - k) / seg) : u * 2 * hf;
      c[a] = Math.max(-hf + r, Math.min(hf - r, v[a]));
    }
    const dx = v[0] - c[0], dy = v[1] - c[1], dz = v[2] - c[2], L = Math.hypot(dx, dy, dz);
    if (L > 1e-6) { P.setXYZ(i, c[0] + dx / L * r, c[1] + dy / L * r, c[2] + dz / L * r); N.setXYZ(i, dx / L, dy / L, dz / L); }
    else P.setXYZ(i, v[0], v[1], v[2]);
  }
  g.computeBoundingSphere();
  return g;
}
const rbox = (w, h, d, r, mat, cast = true) => mesh(roundBox(w, h, d, r), mat, cast);
const capsule = (r, len, mat) => mesh(new T.CapsuleGeometry(r, len, 5, 12), mat);
const sphere = (r, mat, cast = true) => mesh(new T.SphereGeometry(r, 14, 10), mat, cast);
const cyl = (r1, r2, h, mat, seg = 16) => mesh(new T.CylinderGeometry(r1, r2, h, seg), mat);

// ── 그림판 (텍스처)
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), c); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function candles(n, seed) {
  const r = rnd(seed * 9973 + 1), out = []; let p = 100;
  for (let i = 0; i < n; i++) { const o = p, c = o + (i / n < 0.5 ? 0.15 : -0.1) + (r() - 0.5) * 2.4; out.push({ o, c, h: Math.max(o, c) + r() * 0.8, l: Math.min(o, c) - r() * 0.8 }); p = c; }
  return out;
}
function drawCandles(g, x, y, w, h, cs, ma = false) {
  let lo = Infinity, hi = -Infinity; for (const c of cs) { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); }
  const Y = v => y + (hi - v) / (hi - lo || 1) * h, step = w / cs.length, bw = Math.max(1, step * 0.6);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const yy = Math.round(y + h * i / 4) + 0.5; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
  if (ma) {
    g.strokeStyle = '#d8b46a'; g.lineWidth = 2; g.beginPath();
    cs.forEach((c, i) => { const a = cs.slice(Math.max(0, i - 7), i + 1), m = a.reduce((s, q) => s + q.c, 0) / a.length, xx = x + step * i + step / 2; i ? g.lineTo(xx, Y(m)) : g.moveTo(xx, Y(m)); });
    g.stroke();
  }
  cs.forEach((c, i) => {
    const cx = x + step * i + step / 2, col = c.c >= c.o ? '#2e9b63' : '#d24c3c';
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1, bw * 0.18);
    g.beginPath(); g.moveTo(cx, Y(c.h)); g.lineTo(cx, Y(c.l)); g.stroke();
    const t = Y(Math.max(c.o, c.c)), b = Y(Math.min(c.o, c.c)); g.fillRect(cx - bw / 2, t, bw, Math.max(1, b - t));
  });
}
// 바닥: 따뜻한 테라조 (흐림 필터 없이 둥근 그라디언트로 → 사파리도 같음)
function floorTex() {
  return canvasTex(1024, 1024, g => {
    g.fillStyle = '#dfcbae'; g.fillRect(0, 0, 1024, 1024);
    const r = rnd(7);
    const blob = (x, y, rad, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    for (let i = 0; i < 90; i++) blob(r() * 1024, r() * 1024, 80 + r() * 160, r() < 0.5 ? `rgba(176,150,116,${0.1 + r() * 0.12})` : `rgba(242,232,214,${0.1 + r() * 0.14})`);
    for (let i = 0; i < 160; i++) blob(r() * 1024, r() * 1024, 15 + r() * 40, r() < 0.5 ? `rgba(170,146,116,${0.05 + r() * 0.06})` : `rgba(246,238,224,${0.06 + r() * 0.08})`);
    const chips = ['#f6efe2', '#9a7f66', '#7d6b5c', '#e6d6bc', '#b89a7c', '#fffaf2'];
    for (let i = 0; i < 1500; i++) { g.fillStyle = chips[(r() * chips.length) | 0]; g.globalAlpha = 0.18 + r() * 0.3; g.beginPath(); g.arc(r() * 1024, r() * 1024, 0.6 + r() * 1.4, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  });
}
const rugTex = (color, border) => canvasTex(256, 256, g => { g.fillStyle = color; g.fillRect(0, 0, 256, 256); g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(14, 14, 228, 228); g.lineWidth = 2; g.strokeRect(28, 28, 200, 200); });
function screenTex(kind, seed) {
  return canvasTex(256, 160, g => {
    g.fillStyle = '#16232b'; g.fillRect(0, 0, 256, 160);
    if (kind === 'chart') drawCandles(g, 8, 10, 240, 140, candles(30, seed));
    else { g.fillStyle = '#2b4a57'; for (let i = 0; i < 9; i++) g.fillRect(14, 16 + i * 15, 60 + ((i * 53 + seed * 31) % 150), 6); g.fillStyle = '#3fbf86'; g.fillRect(14, 16, 40, 6); }
  });
}
function wbTex() {
  return canvasTex(512, 320, g => {
    g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = '#3a6fb0'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 240); g.lineTo(130, 180); g.lineTo(200, 210); g.lineTo(300, 110); g.lineTo(380, 150); g.lineTo(470, 70); g.stroke();
    g.strokeStyle = '#d0533f'; g.lineWidth = 5; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(40, 120); g.lineTo(470, 120); g.stroke();
    g.fillStyle = '#444'; g.font = 'bold 34px sans-serif'; g.fillText('60분 뒤 가격 ?', 40, 290);
  });
}
function brandTex() {
  return canvasTex(512, 768, g => {
    g.fillStyle = '#a65f3a'; g.fillRect(0, 0, 512, 768);
    const rr = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }; // 옛 사파리(15)는 roundRect 없음
    g.fillStyle = '#fbf3e8'; rr(156, 200, 200, 200, 44);
    g.fillStyle = '#a65f3a'; for (const b of [[196, 320, 30, 46], [241, 286, 30, 80], [286, 240, 30, 126]]) rr(...b, 6);
    g.fillStyle = '#fbf3e8'; g.textAlign = 'center'; g.font = 'bold 62px sans-serif'; g.fillText('픽셀', 256, 500); g.fillText('트레이딩', 256, 572);
    g.font = 'bold 22px sans-serif'; g.globalAlpha = 0.7; g.fillText('P I X E L   T R A D I N G', 256, 630);
  });
}
function wcTex() { // 🚻 표시 (파랑·빨강 사람 모양 · 직접 그림)
  return canvasTex(128, 80, g => {
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#9aa0a8'; g.fillRect(63, 10, 2, 60);
    for (const [cx, col, skirt] of [[34, '#3a6ad0', false], [94, '#d6455a', true]]) {
      g.fillStyle = col; g.beginPath(); g.arc(cx, 20, 8, 0, 7); g.fill();
      g.beginPath(); if (skirt) { g.moveTo(cx, 30); g.lineTo(cx + 13, 58); g.lineTo(cx - 13, 58); } else g.rect(cx - 9, 30, 18, 28); g.fill();
      g.fillRect(cx - 7, 58, 5, 14); g.fillRect(cx + 2, 58, 5, 14);
    }
  });
}
function ledTex() {
  return canvasTex(32, 128, g => {
    g.fillStyle = '#1d2029'; g.fillRect(0, 0, 32, 128);
    const r = rnd(3);
    for (let y = 2; y < 128; y += 6) for (const x of [4, 12, 24]) { const v = r(); g.fillStyle = v < 0.45 ? '#4fd37e' : v < 0.6 ? '#ffb020' : v < 0.75 ? '#40e0d0' : '#2d313d'; g.fillRect(x, y, 3, 2); }
  });
}
function glowTex() { const t = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }); t.colorSpace = T.NoColorSpace; return t; }
function sky(hour) {
  if (hour >= 7 && hour < 17) return '#dfeff8';
  if (hour >= 17 && hour < 19) return '#f6c79a';
  if (hour >= 5 && hour < 7) return '#d6c8ec';
  return '#3a4a8a';
}

// ── 가구 (오리지널)
function chair(color = C.chair) {
  const g = new T.Group(); // 앉는 사람은 -z 를 봄 (등받이 +z)
  g.add(at(rbox(0.6, 0.1, 0.56, 0.04, color), 0, 0.46, 0));
  g.add(at(rbox(0.58, 0.6, 0.09, 0.04, color), 0, 0.8, 0.29));
  g.add(at(cyl(0.04, 0.04, 0.38, '#2a2b2e', 8), 0, 0.24, 0));
  g.add(at(cyl(0.28, 0.3, 0.04, '#2a2b2e'), 0, 0.03, 0));
  return g;
}
const SCREENS = {};
function screenMat(kind, seed) {
  const key = kind + (seed % 4);
  if (!SCREENS[key]) SCREENS[key] = screenTex(kind, seed % 4);
  return new T.MeshStandardMaterial({ map: SCREENS[key], emissive: '#ffffff', emissiveMap: SCREENS[key], emissiveIntensity: 0.35, roughness: 0.3 });
}
// 책상: 사람은 -z 쪽 (앉아서 +z 를 봄) · 모니터는 먼 쪽(+z)에서 사람을 봄 → 화면 재료(빛남)는 따로 돌려줌
function desk({ w = 1.6, d = 0.8, mons = 1, seed = 1, wood = false } = {}) {
  const g = new T.Group(), screens = [];
  g.add(at(rbox(w, 0.07, d, 0.03, wood ? '#7a5a42' : C.desk), 0, 0.76, 0));
  const leg = wood ? '#5f4534' : C.deskLeg;
  g.add(at(rbox(0.06, 0.74, d - 0.06, 0.02, leg), -w / 2 + 0.07, 0.37, 0));
  g.add(at(rbox(0.06, 0.74, d - 0.06, 0.02, leg), w / 2 - 0.07, 0.37, 0));
  g.add(at(rbox(w - 0.2, 0.36, 0.04, 0.015, leg), 0, 0.52, d / 2 - 0.08));
  const mw = mons > 2 ? 0.52 : mons > 1 ? 0.62 : 0.74;
  for (let i = 0; i < mons; i++) {
    const off = mons === 1 ? 0 : (i - (mons - 1) / 2) * (mw + 0.04), m = new T.Group();
    m.add(at(rbox(mw, 0.44, 0.05, 0.02, C.mon), 0, 1.12, 0));
    const sm = screenMat(i % 2 ? 'code' : 'chart', seed + i), scr = mesh(new T.PlaneGeometry(mw - 0.06, 0.38), sm, false, false);
    scr.rotation.y = Math.PI; at(scr, 0, 1.12, -0.027); m.add(scr); screens.push(sm); scr.userData.dyn = true;
    m.add(at(rbox(0.06, 0.26, 0.05, 0.02, C.mon), 0, 0.88, 0.03));
    m.add(at(rbox(0.28, 0.025, 0.18, 0.01, C.mon), 0, 0.79, 0));
    m.position.set(off, 0, d / 2 - 0.2);
    if (mons > 2) m.rotation.y = (i - 1) * 0.32;
    g.add(m);
  }
  g.add(at(rbox(0.44, 0.025, 0.14, 0.01, '#e3ded6'), 0, 0.81, -0.12));
  g.add(at(cyl(0.05, 0.045, 0.1, ['#c8643f', '#f2efe9', '#5b7f6a'][seed % 3], 10), w / 2 - 0.2, 0.85, -0.1));
  if (seed % 2) g.add(at(rbox(0.22, 0.02, 0.3, 0.005, '#fffdf2'), -w / 2 + 0.2, 0.8, -0.05));
  return { g, screens };
}
function plant(scale = 1, pot = '#e9e1d4') {
  const g = new T.Group();
  g.add(at(cyl(0.24, 0.18, 0.42, pot, 14), 0, 0.21, 0));
  g.add(at(cyl(0.22, 0.22, 0.02, '#5b4636', 14), 0, 0.42, 0));
  const a = M('#5f8f4f', { r: 0.8 }), b = M('#4d7c41', { r: 0.8 });
  for (const [x, y, z, r, m] of [[0, 0.78, 0, 0.3, a], [0.14, 0.66, 0.08, 0.22, b], [-0.13, 0.68, -0.06, 0.22, b], [0.02, 1.0, -0.03, 0.2, a], [-0.05, 0.62, 0.15, 0.18, a]]) g.add(at(mesh(new T.IcosahedronGeometry(r, 1), m), x, y, z));
  g.scale.setScalar(scale);
  return g;
}
const glassMat = () => M('#cde3e7', { r: 0.05, m: 0.1 });
function glassWall(ax, az, bx, bz, h, gm) {
  const g = new T.Group(), len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), fm = M(C.frame, { r: 0.4 }), ft = 0.06;
  const p = mesh(new T.BoxGeometry(len, h, 0.03), gm, false, false); p.position.set((ax + bx) / 2, h / 2, (az + bz) / 2); p.rotation.y = ry; p.renderOrder = 2; g.add(p);
  const top = mesh(new T.BoxGeometry(len + ft, ft, ft), fm, false); top.position.set((ax + bx) / 2, h, (az + bz) / 2); top.rotation.y = ry; g.add(top);
  const bot = mesh(new T.BoxGeometry(len + ft, ft * 1.4, ft), fm, false); bot.position.set((ax + bx) / 2, ft * 0.7, (az + bz) / 2); bot.rotation.y = ry; g.add(bot);
  const n = Math.max(1, Math.round(len / 1.7));
  for (let i = 0; i <= n; i++) g.add(at(mesh(new T.BoxGeometry(ft, h, ft), fm, true), ax + (bx - ax) * i / n, h / 2, az + (bz - az) * i / n));
  return g;
}

// ── 사람 (관절: 엉덩이·무릎·어깨·팔꿈치·머리 → 앉기·걷기·타자)
function person(look) {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const shirt = M(look.shirt, { r: 0.75 }), hairM = M(look.hair, { r: 0.55 }), skin = M(C.skin, { r: 0.55 }), pants = M(look.pants || C.pants);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = new T.Group(); hip.position.set(s * 0.13, 0.6, 0.02); body.add(hip);
    hip.add(at(capsule(0.11, 0.2, pants), 0, -0.17, 0));
    const knee = new T.Group(); knee.position.y = -0.34; hip.add(knee);
    const shin = capsule(0.095, 0.1, pants); shin.position.y = -0.08; knee.add(shin);
    const foot = rbox(0.16, 0.1, 0.26, 0.05, C.shoe); foot.position.set(0, -0.21, 0.05); knee.add(foot);
    legs.push({ hip, knee, shin, foot, s });
  }
  const torso = capsule(0.27, 0.26, shirt); torso.scale.set(1, 1, 0.86); at(torso, 0, 0.92, 0); body.add(torso);
  if (look.suit) { body.add(at(rbox(0.16, 0.3, 0.05, 0.02, '#f4f2ee', false), 0, 0.98, 0.215)); body.add(at(rbox(0.06, 0.24, 0.04, 0.015, '#c0392b', false), 0, 0.96, 0.245)); }
  if (look.collar) body.add(at(rbox(0.3, 0.07, 0.22, 0.03, look.collar, false), 0, 1.17, 0.04));
  for (const s of [-1, 1]) {
    const sh = new T.Group(); sh.position.set(s * 0.31, 1.12, 0.02); body.add(sh);
    sh.add(at(capsule(0.085, 0.14, shirt), 0, -0.13, 0));
    const el = new T.Group(); el.position.y = -0.27; sh.add(el);
    el.add(at(capsule(0.075, 0.1, shirt), 0, -0.08, 0));
    el.add(at(sphere(0.075, skin, false), 0, -0.2, 0));
    arms.push({ sh, el, s });
  }
  const headPos = new T.Group(); at(headPos, 0, 1.6, 0.02); headPos.scale.setScalar(1.12); body.add(headPos); // 머리 크게 (귀여운 2등신)
  const head = new T.Group(); // 머리 부품은 합쳐서 그리기 횟수를 줄임 (눈·입은 움직여서 따로)
  const R = 0.4;
  const hd = mesh(new T.SphereGeometry(R, 20, 14), skin); hd.scale.set(1.04, 0.96, 1); head.add(hd);
  for (const s of [-1, 1]) head.add(at(sphere(0.075, skin, false), s * R, -0.03, 0));
  const eyeM = M('#2a2220', { r: 0.3 }), eyes = [];
  for (const s of [-1, 1]) {
    const e = sphere(0.05, eyeM, false); e.scale.set(0.85, 1.15, 0.6); at(e, s * 0.14, -0.04, R * 0.93); e.userData.dyn = true; head.add(e); eyes.push(e);
    head.add(at(sphere(0.015, M('#ffffff', { emissive: '#ffffff', ei: 0.6 }), false), s * 0.14 + 0.015, -0.02, R * 0.96 + 0.01));
    const bl = sphere(0.055, M('#f3a6a0', { r: 0.9 }), false); bl.scale.set(1, 0.55, 0.3); at(bl, s * 0.24, -0.13, R * 0.84); head.add(bl);
  }
  const mouth = mesh(new T.TorusGeometry(0.035, 0.01, 6, 10, Math.PI), M('#7a3b33'), false); mouth.rotation.z = Math.PI; at(mouth, 0, -0.14, R * 0.95); mouth.userData.dyn = true; head.add(mouth);
  if (look.glasses) {
    const gm = M(look.glasses, { r: 0.3, m: 0.2 });
    for (const s of [-1, 1]) head.add(at(mesh(new T.TorusGeometry(0.085, 0.014, 6, 16), gm, false), s * 0.14, -0.035, R * 0.97));
    head.add(at(mesh(new T.BoxGeometry(0.09, 0.015, 0.015), gm, false), 0, -0.02, R * 0.99));
  }
  if (look.bald) {
    const back = mesh(new T.SphereGeometry(R * 1.04, 20, 12, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.32), hairM); back.rotation.x = -0.5; head.add(back);
  } else if (!look.cap) {
    const hc = mesh(new T.SphereGeometry(R * 1.07, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairM); hc.rotation.x = -0.42; hc.scale.set(1.04, 1, 1.02); at(hc, 0, 0.03, -0.02); head.add(hc);
    const bang = mesh(new T.SphereGeometry(R * 0.72, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM); bang.rotation.x = 0.95; bang.scale.set(1.25, 0.7, 0.9); at(bang, 0, 0.14, 0.12); head.add(bang);
    const back = mesh(new T.SphereGeometry(R * 1.04, 18, 12), hairM); back.scale.set(1.02, 0.92, 0.9); at(back, 0, 0, -0.07); head.add(back);
  }
  if (look.long) head.add(at(rbox(0.78, 0.7, 0.34, 0.16, hairM), 0, -0.32, -0.16));
  if (look.bun) head.add(at(sphere(0.17, hairM), 0, R * 0.95, -0.18));
  if (look.horns) for (const s of [-1, 1]) { const h = mesh(new T.ConeGeometry(0.07, 0.2, 10), M('#efe4cf')); h.rotation.z = -s * 0.35; at(h, s * 0.22, R * 0.98, 0); head.add(h); }
  if (look.bear) for (const s of [-1, 1]) {
    const e = sphere(0.13, M(look.bear)); e.scale.z = 0.6; at(e, s * 0.3, R * 0.84, -0.02); head.add(e);
    const ei = sphere(0.07, M('#e9b9a6'), false); ei.scale.z = 0.4; at(ei, s * 0.3, R * 0.84, 0.05); head.add(ei);
  }
  if (look.cap) {
    const cm = M(look.cap, { r: 0.6 });
    const back = mesh(new T.SphereGeometry(R * 1.03, 18, 12), hairM); back.scale.set(1.02, 0.85, 0.88); at(back, 0, -0.04, -0.08); head.add(back);
    head.add(at(mesh(new T.SphereGeometry(R * 1.09, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cm), 0, 0.06, -0.02));
    const brim = mesh(new T.CylinderGeometry(0.26, 0.26, 0.04, 20, 1, false, -Math.PI / 2, Math.PI), cm); brim.scale.set(1.3, 1, 1.4); at(brim, 0, 0.08, R * 0.82); head.add(brim);
  }
  if (look.visor) {
    const vm = M(look.visor, { r: 0.5 });
    const band = mesh(new T.TorusGeometry(R * 1.04, 0.05, 6, 24), vm); band.rotation.x = Math.PI / 2 + 0.25; at(band, 0, 0.16, 0); head.add(band);
    const brim = mesh(new T.CylinderGeometry(0.24, 0.24, 0.035, 20, 1, false, -Math.PI / 2, Math.PI), vm); brim.scale.set(1.35, 1, 1.45); at(brim, 0, 0.16, R * 0.85); head.add(brim);
  }
  if (look.phones) {
    const pm = M(look.phones, { r: 0.4 });
    head.add(at(mesh(new T.TorusGeometry(R * 1.12, 0.04, 6, 20, Math.PI), pm), 0, 0.02, 0));
    for (const s of [-1, 1]) { const cup = mesh(new T.CylinderGeometry(0.12, 0.12, 0.1, 14), pm); cup.rotation.z = Math.PI / 2; at(cup, s * R * 1.1, -0.02, 0); head.add(cup); }
  }
  headPos.add(bake(head), head);
  const tb = new T.Group(); for (const o of [...body.children]) if (o.isMesh) tb.add(o); body.add(bake(tb));
  return { root, body, head: headPos, legs, arms, mouth, eyes };
}
// 자세: sit 0(서기)~1(앉기) · walk 위상 · type 타자 · t 시간(ms)
function pose(c, { sit, walkAmt, ph, type, talk, t, seed }) {
  const sw = Math.sin(ph) * walkAmt;
  for (const L of c.legs) {
    const swing = sw * L.s * 0.55;
    L.hip.rotation.x = -Math.PI / 2 * sit + swing * (1 - sit);
    L.knee.rotation.x = Math.PI / 2 * sit + Math.max(0, -swing) * 0.6 * (1 - sit);
    L.shin.scale.y = 1 + 1.4 * sit; L.shin.position.y = -0.08 - 0.17 * sit;
    L.foot.position.y = -0.21 - 0.33 * sit;
  }
  for (const A of c.arms) {
    let sh = -sw * A.s * 0.5 * (1 - sit), el = -0.15 * (1 - sit);
    if (sit > 0.5) { sh = -0.62; el = -0.72; }
    if (type) { sh = -0.78 + Math.sin(t * 0.022 + A.s * 1.7 + seed) * 0.07; el = -0.85 + Math.sin(t * 0.03 + A.s) * 0.08; }
    else if (talk && sit > 0.5 && A.s > 0) { sh = -0.9 + Math.sin(t * 0.006) * 0.25; el = -0.9; }
    A.sh.rotation.x = sh; A.el.rotation.x = el; A.sh.rotation.z = A.s * 0.1;
  }
  c.body.position.y = walkAmt > 0.1 ? Math.abs(Math.sin(ph)) * 0.05 * walkAmt : Math.sin(t * 0.0021 + seed) * 0.012;
  c.head.rotation.x = type ? 0.12 + Math.sin(t * 0.004 + seed) * 0.03 : talk ? Math.sin(t * 0.012) * 0.08 : Math.sin(t * 0.0013 + seed) * 0.04;
  c.head.rotation.y = type ? 0 : Math.sin(t * 0.0007 + seed * 3) * 0.18;
  c.mouth.scale.y = talk ? 1 + (Math.sin(t * 0.03) > 0 ? 1.2 : 0) : 1;
  const blink = ((t + seed * 997) % 4200) < 120;
  for (const e of c.eyes) e.scale.y = blink ? 0.15 : 1.15;
}
// 🙌 v226.13 직원 반응 (Office.reaction → 자세 위에 살짝 더함 · 걷는 중이면 안 함): cheer 뛰며 박수 · clap 박수 · slump 어깨 처짐 · nod 끄덕 · stamp 결재 도장
export const REACT_KINDS = ['cheer', 'clap', 'slump', 'nod', 'stamp'];
function reactPose(c, kind, age, sit) {
  const fade = Math.min(1, age / 200), hop = sit > 0.5 ? 0.3 : 0.4;
  if (kind === 'cheer') c.body.position.y += Math.abs(Math.sin(age * 0.011)) * hop * fade;
  if (kind === 'cheer' || kind === 'clap') {
    const k = 0.5 + 0.5 * Math.sin(age * 0.035);
    for (const A of c.arms) { A.sh.rotation.x = -1.1; A.sh.rotation.z = A.s * (0.15 + 1.05 * k); A.el.rotation.x = -0.4; } // 팔을 옆으로 벌렸다 모아 손뼉 (큰 머리·모니터에 덜 가림)
  } else if (kind === 'slump') {
    c.body.rotation.x = 0.14 * fade; c.body.position.y -= 0.04 * fade; c.head.rotation.x = 0.45 * fade; c.head.rotation.y *= 0.3;
    for (const A of c.arms) { if (sit < 0.5) A.sh.rotation.x = 0.08; A.sh.rotation.z = A.s * 0.02; }
    c.mouth.scale.y = 0.6;
  } else if (kind === 'nod') {
    c.head.rotation.x = 0.18 + Math.sin(age * 0.012) * 0.24; c.head.rotation.y = 0;
  } else if (kind === 'stamp') {
    const p = (age % 900) / 900, A = c.arms.find(a => a.s > 0) || c.arms[0];
    A.sh.rotation.x = p < 0.55 ? -0.6 - 1.6 * (p / 0.55) : -2.2 + 1.5 * Math.min(1, (p - 0.55) / 0.12); A.el.rotation.x = -0.5; A.sh.rotation.z = 0.1;
    c.head.rotation.x = 0.2;
  }
}
function cat() {
  const g = new T.Group(), cm = M('#e59a4f', { r: 0.8 });
  const b = sphere(0.22, cm); b.scale.set(1, 0.9, 1.35); at(b, 0, 0.2, 0); g.add(b);
  const head = new T.Group(); at(head, 0, 0.42, 0.24); g.add(head);
  head.add(sphere(0.17, cm));
  for (const s of [-1, 1]) { head.add(at(mesh(new T.ConeGeometry(0.06, 0.12, 4), cm), s * 0.09, 0.16, -0.02)); head.add(at(sphere(0.02, M('#222'), false), s * 0.06, 0.02, 0.15)); }
  const tail = mesh(new T.TorusGeometry(0.18, 0.04, 6, 12, Math.PI), cm); tail.rotation.y = Math.PI / 2; at(tail, 0, 0.12, -0.3); g.add(tail);
  return { g, tail, head };
}

// ── 고정 가구 합치기 (그리기 횟수 줄임 · 재료별 한 덩어리)
function bake(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map(), drop = [];
  group.traverse(o => {
    if (!o.isMesh || o.userData.dyn) return;
    const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + o.renderOrder;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, ro: o.renderOrder, list: [] });
    const gg = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    buckets.get(key).list.push(gg); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  const out = new T.Group();
  for (const b of buckets.values()) {
    let n = 0; for (const g of b.list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let i = 0;
    for (const g of b.list) {
      pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, i * 2);
      i += g.attributes.position.count; g.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const m = new T.Mesh(geo, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; m.renderOrder = b.ro; out.add(m);
  }
  return out;
}

// ── 🧑 v221 직원 카드 얼굴: 사무실과 같은 person() 모델을 머리·어깨만 한 장씩 찍음 (카드·캐시용 사진)
//  버전 = 모델 코드 + 모습(LOOK) 지문 → office3d 의 사람 모습이 바뀌면 저절로 다시 찍음
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export const FACE_SIZE = 112, FACE_BG = '#f3ece2', FACE_REV = 2; // FACE_REV: 사진 찍는 법을 손으로 바꾸면 올림 (지문이 못 잡는 것까지)
// 정면에서 어색한 모습만 카메라를 조금 위로 (사무실은 위에서 보니 괜찮음) [x, y, z, 보는 높이]
const FACE_CAM = { _: [0.75, 1.9, 3.25, 1.56], ZEN: [0.6, 2.75, 2.85, 1.55], INSP: [0.6, 2.6, 2.95, 1.55] };
let faceV = '';
const faceKeys = () => [...new Set([...Object.keys(AGENTS), ...Object.keys(LOOK)])].sort();
export function faceVer() {
  return faceV || (faceV = 'f' + FACE_REV + '-' + fnv([person, faceShots, M, mesh, roundBox, rbox, capsule, sphere, bake, at, blankShot].map(String).join('|') + JSON.stringify(faceKeys().map(k => [k, lookOf(k)])) + JSON.stringify(FACE_CAM) + C.skin + C.pants + C.shoe + FACE_SIZE + FACE_BG));
}
export const lookOf = k => LOOK[k] || { hair: AGENTS[k]?.hair || '#333', shirt: AGENTS[k]?.shirt || '#888' };
// 빈 사진인가: 가운데 세로 줄 픽셀이 거의 다 배경색이면 (WebGL 이 끊겨 아무것도 안 그려짐) → 저장 안 함
export function blankShot(px, bg = FACE_BG) {
  if (!px || !px.length) return true;
  const b = [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16));
  let diff = 0; const n = Math.floor(px.length / 4);
  for (let i = 0; i < n; i++) if (Math.abs(px[i * 4] - b[0]) + Math.abs(px[i * 4 + 1] - b[1]) + Math.abs(px[i * 4 + 2] - b[2]) > 40) diff++;
  return diff < n * 0.12;
}
// keys 를 한 프레임에 한 명씩 찍어 each(k, dataURL) · WebGL 이 없거나 소프트웨어면(force 아니면) null
//  WebGL 이 끊기면(폰 메모리·뒤로 감) 바로 멈춤 · 빈 사진은 안 씀 · 화면이 숨으면 기다리지 않고 정리
export async function faceShots(keys, { size = FACE_SIZE, bg = FACE_BG, each = () => {}, stop = () => false, force = false, gl = null, doc = globalThis.document, make = null } = {}) {
  const info = gl || glInfo(doc);
  if (!info.ok || (info.soft && !force)) return null;
  T = T || await import('./../vendor/three.module.min.js');
  const cv = doc.createElement('canvas'); cv.width = cv.height = size;
  let lost = false;
  cv.addEventListener?.('webglcontextlost', e => { lost = true; e.preventDefault?.(); });
  let r;
  try { r = make ? make(cv) : new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); } catch { return null; }
  const gone = () => { if (lost) return true; try { return !!r.getContext?.()?.isContextLost?.(); } catch { return true; } };
  // 한 프레임 쉼 · 숨은 화면은 rAF 가 안 와서 150ms 뒤엔 그냥 넘어감 (stop 이 숨김을 보고 멈춤)
  const next = () => new Promise(res => { let d = false; const ok = () => { if (!d) { d = true; res(); } }; globalThis.requestAnimationFrame?.(ok); setTimeout(ok, 150); });
  let n = 0;
  try {
    r.setPixelRatio(1); r.setSize(size, size, false); r.setClearColor(bg, 1);
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight('#fff7ec', '#b9a58c', 1.6));
    const key = new T.DirectionalLight('#fff0dc', 2.0); key.position.set(-3, 5, 6); scene.add(key);
    const fill = new T.DirectionalLight('#e9f0ff', 0.45); fill.position.set(4, 2, 3); scene.add(fill);
    const cam = new T.PerspectiveCamera(26, 1, 0.1, 30);
    const aim = k => { const [x, y, z, ly] = FACE_CAM[k] || FACE_CAM._; cam.position.set(x, y, z); cam.lookAt(0, ly, 0); cam.updateMatrixWorld(); };
    if (keys.length && r.compileAsync) { // 첫 장의 셰이더를 미리 (가능하면 따로) 만들어 둠 → 첫 장에서 화면이 덜 멈춤
      const c0 = person(lookOf(keys[0])); scene.add(c0.root); aim(keys[0]);
      try { await r.compileAsync(scene, cam); } catch { /* 그냥 찍을 때 만듦 */ }
      scene.remove(c0.root); disposeTree(c0.root, isShared);
    }
    const g = r.getContext?.(), px = new Uint8Array(size * 4);
    for (const k of keys) {
      await next(); // 한 프레임에 한 명 (화면이 안 멈춤)
      if (stop() || gone()) break;
      const c = person(lookOf(k));
      scene.add(c.root); aim(k); r.render(scene, cam);
      let url = '', blank = true;
      if (!gone()) {
        try { g.readPixels(size >> 1, 0, 1, size, g.RGBA, g.UNSIGNED_BYTE, px); blank = blankShot(px, bg); } catch { blank = true; }
        if (!blank) try { url = cv.toDataURL('image/jpeg', 0.86); } catch { /* 못 읽음 */ }
      }
      scene.remove(c.root); disposeTree(c.root, isShared);
      if (gone()) break; // 끊긴 채 찍은 사진은 버림
      if (!blank && /^data:image\/(jpeg|png)/.test(url) && url.length > 400) { n++; each(k, url); }
    }
  } finally { try { r.dispose(); r.forceContextLoss?.(); } catch { /* 이미 */ } }
  return n;
}

// 빼낸 덩어리 정리 (모양은 모두 · 재료는 공유 캐시(M)·공유 그림(SCREENS·바닥 빛) 빼고)
export function disposeTree(root, shared) {
  root.traverse(o => {
    if (!o.isMesh && !o.isPoints) return;
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material || [])) if (!shared(m)) m.dispose?.();
  });
}
const isShared = m => { for (const v of matCache.values()) if (v === m) return true; return false; };

// ── 🏢 v194 승인 시안 배치 (월드 좌표) · 🏢 v214 넓은 사무실: 바닥 22×16 → 28×20 (자리·방·통로 간격을 x ×28/22 · z ×20/16 로 넓힘 · 책상·의자 크기는 그대로)
//  사람 자리·회의 자리는 여기서 정하고, office.js 는 상태(자리·회의·일·말)만 줌 · 2D 픽셀 사무실은 그대로
export const FX3 = 14, FZ3 = 10, WH3 = 3.1;
const DIRV = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };
const ROT = { '-z': 0, '+x': -Math.PI / 2, '+z': Math.PI, '-x': Math.PI / 2 };
// 책상 [x, z, 사람이 보는 쪽, 책상 모양] → 사람은 책상에서 0.78 떨어진 의자 (책상을 봄)
export const SEAT3 = {
  SIM: [-11.45, -3.25, '+x', { mons: 2 }], NOVA: [-7.13, -3.25, '+x'], TARO: [-11.45, 0.75, '+x'], DIANA: [-7.13, 0.75, '+x', { mons: 2 }],
  VIBE: [-11.45, 4.75, '+x'], LEVI: [-7.13, 4.75, '+x'], TAPE: [-9.29, 8.38, '+x', { mons: 2 }],
  INSP: [1.15, -6.75, '+z'], ZEN: [3.95, -6.75, '+z'],
  BULL: [-3.69, -2.0, '+z'], BEAR: [-0.32, -2.0, '+z'], // 🪑 토론팀 자리 (토론방 문 앞 · 토론 때만 토론방으로)
  BLITZ: [0.76, 3.75, '+z', { mons: 3, w: 1.9 }], WATCH: [3.69, 3.75, '+z', { mons: 2, w: 1.7 }],
  AGGR: [9.04, -0.62, '+z'], NEUT: [11.96, -0.62, '+z'], CONS: [10.56, 2.5, '+z', { mons: 2 }],
  ACE: [11.33, -8.0, '+z', { wood: true, w: 2.0, d: 0.95 }], CHIEF: [9.16, -4.94, '+x', { w: 1.3 }],
  DESK: [-2.8, 5.38, '+z', { w: 1.5, wall: 15 }], // 🎯 v212.2 유진: 사무실 한가운데 앞쪽 (성안 왼쪽 · 잘 보이는 자리) · 모니터 벽 (🎯 v226.24 10 → 15대 · desk.js DK.n)
};
// 토론방 (토론 때 강혁·동헌이 작은 탁자를 마주 봄)
const DEB_T = [-3.95, -7.62], SELL_T = [8.15, 3.25];
const DEB = { BULL: [-5.41, -7.62], BEAR: [-2.48, -7.62] };
// 회의 자리: 토론 → 토론방 탁자 · 매도 회의 → 리스크팀 방 원탁
export const MEET3 = { BULL: DEB.BULL, BEAR: DEB.BEAR, ZEN: [-3.95, -8.75], INSP: [-3.95, -6.5] };
export const SELL3 = { WATCH: [8.15, 2.28], AGGR: [7.15, 3.25], CONS: [9.14, 3.25], NEUT: [8.15, 4.22] };
// 회의 가는 길 (책상·유리벽을 돌아감 · 돌아올 땐 거꾸로)
const ROUTE3 = {
  meet: { BULL: [[-3.69, -4.87], [-2.1, -4.87], [-2.1, -5.94], [-5.41, -5.94]], BEAR: [[-0.32, -4.87], [-2.1, -4.87], [-2.1, -5.94]], INSP: [[-0.32, -7.53], [-0.32, -4.87], [-2.1, -4.87], [-2.1, -6.25]], ZEN: [[2.55, -7.53], [2.55, -4.87], [-2.1, -4.87], [-2.1, -6.12], [-3.05, -6.12], [-3.05, -8.75]] },
  sell: { WATCH: [[3.69, 1.5], [6.11, 1.5], [6.11, -0.94], [7.51, -0.94], [7.51, 2.28]], AGGR: [[7.51, -1.4], [7.51, 3.25]], NEUT: [[10.5, -1.4], [10.5, 0.94], [7.51, 0.94], [7.51, 4.22]], CONS: [[9.16, 1.72], [9.16, 3.25]] },
};
const face = (x, z, [cx, cz]) => Math.atan2(cx - x, cz - z);
export function seatSpot(k) {
  const s = SEAT3[k]; if (!s) return null;
  const [dx, dz] = DIRV[s[2]];
  return { x: s[0] - dx * 0.78, z: s[1] - dz * 0.78, yaw: Math.atan2(dx, dz), desk: true };
}
// 🚶 산책 길 그물 (월드 좌표): 위 통로 z −4.87 · 왼쪽 통로 x −9.67 · 가운데 통로 x −5.47 · z 1.88 · 앞 통로 z 6.6~7.3 · 오른쪽 통로 x 6.11
const NET3 = mkNet({
  A: [-9.67, -4.87], N: [-7.91, -4.87], C: [-5.47, -4.87], Lb: [-3.69, -4.87], D: [-2.1, -4.87], K: [-0.32, -4.87], E: [2.55, -4.87], F: [6.11, -4.87],
  G0: [6.11, -0.94], G: [6.11, 1.88], H: [6.11, 7.25], A1: [-9.67, -1.25], B: [-9.67, 6.63], J: [-7.91, 6.63], I: [-5.47, 7.0], P: [-0.89, 7.13], CF: [2.93, 7.25],
  W1: [-5.47, 1.88], BL: [0.76, 1.88], WA: [3.69, 1.88],
}, [['A', 'N'], ['N', 'C'], ['C', 'Lb'], ['Lb', 'D'], ['D', 'K'], ['K', 'E'], ['E', 'F'], ['F', 'G0'], ['G0', 'G'], ['G', 'H'], ['A', 'A1'], ['A1', 'B'], ['B', 'J'], ['J', 'I'], ['I', 'P'], ['P', 'CF'], ['CF', 'H'], ['C', 'W1'], ['W1', 'I'], ['W1', 'BL'], ['BL', 'WA'], ['WA', 'G']]);
// 자리 → 통로 (거쳐 가는 점 · 통로 점)
const EXIT3 = {
  SIM: [[[-12.23, -4.87]], 'A'], TARO: [[[-12.23, -1.25]], 'A1'], VIBE: [[[-12.23, 6.63]], 'B'], NOVA: [[], 'N'], DIANA: [[[-7.91, -1.25]], 'A1'], LEVI: [[], 'J'], TAPE: [[[-10.07, 6.63]], 'B'],
  INSP: [[[-0.32, -7.53]], 'K'], ZEN: [[[2.55, -7.53]], 'E'], BULL: [[], 'Lb'], BEAR: [[], 'K'], BLITZ: [[], 'BL'], WATCH: [[], 'WA'],
  AGGR: [[[7.51, -1.4], [7.51, -0.94]], 'G0'], NEUT: [[[10.5, -1.4], [10.5, 0.94], [7.51, 0.94], [7.51, -0.94]], 'G0'], CONS: [[[7.51, 1.72], [7.51, -0.94]], 'G0'],
  DESK: [[[-5.47, 4.6]], 'W1'], // 🎯 v212.2 가운데 앞 자리 → 왼쪽 가운데 통로
  CHIEF: [[[7.13, -4.94]], 'F'], ACE: [[[9.29, -8.78], [9.29, -6.06], [8.27, -6.06], [8.27, -5.41], [7.13, -5.41]], 'F'], // 문 앞 수빈 의자 뒤로 비켜 감
};
// 산책 장소: 통로 점 · 거쳐 가는 점 · 설 자리 · 바라볼 곳 (정수기·커피는 앞 안내 데스크 옆 · 창가·화장실 문은 왼쪽 뒤)
export const WC3 = [-9.67, -FZ3];
const COOL3 = [6.62, 9.25], RECEP3 = [4.07, 9.31]; // 정수기 · 안내 데스크 (커피는 데스크 왼쪽)
export const SPOT3 = { water: ['H', [], [6.62, 8.44], COOL3], coffee: ['CF', [], [2.93, 8.44], [2.93, 9.31]], window: ['A', [], [-12.85, -6.75], [-FX3, -6.75]], wc: ['A', [], [-9.67, -9.06], WC3] };
// 유리방 [x0, x1(또는 z1), …, 문 위치, 문 폭] · TV 가운데 x
const DEBR = [-7.13, -0.76, -5.5, 4.33, 1.4], CEOR = [7.89, -3.75, 4.5, 1.4], RSKR = [6.87, -2.0, 4.75, 0.38, 1.38], TVX = 4.07;
const awayMemo = new WeakMap();
function awaySpot(k, a) {
  const ex = EXIT3[k], s = seatSpot(k); if (!ex || !s) return null;
  const P = ([x, z]) => ({ x, z }), head = ex[0].map(P);
  if (a.spot === 'chat') {
    const ey = EXIT3[a.with], n = seatSpot(a.with); if (!ey || !n) return null;
    const way = [...head, ...(ex[1] === ey[1] ? [] : netPath(NET3, ex[1], ey[1]).map(P)), ...ey[0].slice().reverse().map(P)], l = way.at(-1) || s; // 같은 통로 점이면 문 밖까지 안 나감
    const dx = Math.sin(n.yaw), dz = Math.cos(n.yaw), side = sg => [n.x - dx * 0.15 + sg * dz * 0.8, n.z - dz * 0.15 - sg * dx * 0.8]; // 의자 옆 (뒤가 벽인 자리도 있어서 거의 옆)
    const A = side(1), B = side(-1), [x, z] = a.with === 'CHIEF' ? [n.x - 0.57, n.z] : // 수빈은 문 바로 안쪽에 앉아 있어 문 앞에서 말 걺
       Math.hypot(A[0] - l.x, A[1] - l.z) <= Math.hypot(B[0] - l.x, B[1] - l.z) ? A : B; // 옆 사람 의자 옆 (온 쪽 · 앉은 사람을 뚫고 지나가지 않게)
    return { x, z, yaw: face(x, z, [n.x, n.z]), way };
  }
  const sp = SPOT3[a.spot]; if (!sp) return null;
  const [x, z] = sp[2];
  return { x, z, yaw: face(x, z, sp[3]), way: [...head, ...netPath(NET3, ex[1], sp[0]).map(P), ...sp[1].map(P)] };
}
// 🗣 v220 단체 복기: 토론방 탁자 둘레 6자리 [x, z, 거쳐 갈 점들] (문 안쪽에서 탁자를 돌아감)
const RV_DOOR = [-2.1, -5.94];
export const REVIEW3 = [[-5.3, -8.8, [[-6.2, -6.2], [-6.2, -8.8]]], [-3.95, -9.2, [[-1.5, -6.2], [-1.5, -9.2]]], [-2.6, -8.8, [[-1.5, -6.2], [-1.5, -8.8]]], [-5.5, -7.0, [[-5.5, -6.0]]], [-2.4, -7.3, []], [-3.95, -6.25, []]];
const revMemo = new WeakMap();
export function reviewSpot(k, rv) {
  const r = REVIEW3[rv?.i], ex = EXIT3[k]; if (!r || !ex) return null;
  const P = ([x, z]) => ({ x, z });
  return { key: 'away:review', x: r[0], z: r[1], yaw: face(r[0], r[1], DEB_T), desk: false, way: [...ex[0].map(P), ...netPath(NET3, ex[1], 'D').map(P), P(RV_DOOR), ...r[2].map(P)] };
}
// 사람이 있어야 할 곳 (자리 · 회의 · 매도 회의 · 🚶 산책 장소) — 상태만 보고 정함 (같은 입력이면 같은 답)
export function spotOf(k, p) {
  if (p?.carry && p.carry.ph !== 'back' && !p.atMeet && !p.atSell && !p.atReview && !p.away) { const v = carrySpot3(k, p.carry); if (v) return v; } // 📄 v226.18
  if (p?.atReview && !p.atMeet && !p.atSell) { let v = revMemo.get(p.atReview); if (v === undefined) { v = reviewSpot(k, p.atReview); revMemo.set(p.atReview, v); } if (v) return v; }
  if (p?.away && p.away.phase !== 'back' && !p.atMeet && !p.atSell) {
    let v = awayMemo.get(p.away); if (v === undefined) { v = awaySpot(k, p.away); awayMemo.set(p.away, v); }
    if (v) return { key: 'away:' + p.away.spot, desk: false, ...v };
  }
  if (p?.atSell && SELL3[k]) { const [x, z] = SELL3[k]; return { key: 'sell', x, z, yaw: face(x, z, SELL_T), desk: false }; }
  if (p?.atMeet && MEET3[k]) { const [x, z] = MEET3[k]; return { key: 'meet', x, z, yaw: face(x, z, DEB_T), desk: false }; }
  const s = seatSpot(k);
  if (s) return { key: 'seat', ...s };
  const x = ((p?.x ?? 180) / W - 0.5) * (FX3 * 2 - 2), z = (((p?.y ?? 242) - 24) / (H - 24) - 0.5) * (FZ3 * 2 - 2); // 모르는 직원: 바닥 안쪽 비율로
  return { key: 'seat', x, z, yaw: 0, desk: false };
}
// 📄 v226.18 보고서 들고 가기: 토론방 탁자 문 쪽 두 자리 [x, z, 거쳐 갈 점들] · 종이 놓는 탁자 위 점
export const CARRY3 = [[-3.1, -8.95, [[-1.5, -6.2], [-1.5, -8.95]]], [-4.8, -8.95, [[-6.2, -6.2], [-6.2, -8.95]]]], CARRY3_PAPER = [[-3.6, -7.95], [-4.3, -7.95]]; // 탁자 뒤쪽에 서서 앞쪽에 놓음 (종이가 사람에 안 가림)
const carryMemo = new WeakMap(), NONE = [];
export function carrySpot3(k, c) {
  let v = carryMemo.get(c); if (v !== undefined) return v;
  const r = CARRY3[c?.slot], ex = EXIT3[k]; v = null;
  if (r && ex) { const P = ([x, z]) => ({ x, z }); v = { key: 'away:carry', x: r[0], z: r[1], yaw: face(r[0], r[1], DEB_T), desk: false, way: [...ex[0].map(P), ...netPath(NET3, ex[1], 'D').map(P), P(RV_DOOR), ...r[2].map(P)] }; }
  carryMemo.set(c, v); return v;
}
// 📄 종이 두 장 (든 것 · 탁자 위) × 2자리 · 한 번만 만들고 매 프레임 자리만 옮김
function carryMeshes(scene) {
  const tex = canvasTex(64, 80, g => { g.fillStyle = '#fffbe8'; g.fillRect(0, 0, 64, 80); g.fillStyle = '#2fbf71'; g.fillRect(8, 8, 48, 7); g.fillStyle = '#8a94b8'; for (let y = 24; y < 72; y += 10) g.fillRect(8, y, y % 20 ? 40 : 48, 4); g.strokeStyle = '#1a1420'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 77); });
  const mat = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, toneMapped: false });
  const held = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.64), mat); m.rotation.y = Math.PI / 4; m.visible = false; scene.add(m); return m; }); // 카메라 쪽을 봄
  const flat = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(0.42, 0.54), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.visible = false; scene.add(m); return m; });
  return (o, chars, t) => {
    let on = false;
    held[0].visible = held[1].visible = false;
    for (const k of o._carry || NONE) {
      const c = o.people[k]?.carry, ch = chars[k], m = c && held[c.slot]; if (!m || !ch || c.ph !== 'go') continue;
      const sy = Math.sin(ch.yaw), cy = Math.cos(ch.yaw); m.position.set(ch.pos.x + sy * 0.15 - cy * 0.6, 1.72 + Math.abs(Math.sin(ch.ph)) * 0.05, ch.pos.z + cy * 0.15 + sy * 0.6); m.visible = on = true; // 오른손으로 머리 옆에 들어 올림
    }
    for (let i = 0; i < 2; i++) { const v = carryPaperOn(o, i); flat[i].visible = v; if (v) { flat[i].position.set(CARRY3_PAPER[i][0], 0.8, CARRY3_PAPER[i][1]); flat[i].rotation.z = i ? 0.35 : -0.2; on = true; } }
    return on;
  };
}
// 걷는 길: 회의 길(있으면) · 🚶 산책 길(가는 길 · 돌아올 땐 거꾸로 · 산책 중 회의면 거꾸로 나와서 회의 길) · 아니면 ㄱ자 두 토막
export function route3(k, from, fromKey, to, fromWay = null) {
  const P = ([x, z]) => ({ x, z });
  if (to.way) return [...to.way.map(q => ({ ...q })), { x: to.x, z: to.z }];
  if (String(fromKey).startsWith('away') && fromWay) return [...fromWay.slice().reverse().map(q => ({ ...q })), ...(to.key !== 'seat' ? ROUTE3[to.key]?.[k] || [] : []).map(P), { x: to.x, z: to.z }];
  const way = to.key !== 'seat' ? ROUTE3[to.key]?.[k] : fromKey !== 'seat' ? ROUTE3[fromKey]?.[k]?.slice().reverse() : null;
  const pts = way ? way.map(P) : Math.abs(to.x - from.x) > 0.05 && Math.abs(to.z - from.z) > 0.05 ? [{ x: to.x, z: from.z }] : [];
  return [...pts, { x: to.x, z: to.z }];
}

// 걷는 중에 목표가 바뀌면 (회의 가다 돌아옴) 새 길에서 지금 위치에 가장 가까운 점부터 (처음 길목까지 되돌아가지 않게)
// 🚶 지나온 길 되짚기: 자리에서 나온 뒤 지난 점들(crumbs)을 거꾸로 걷다가 자리 → 새 곳 길과 만나는 점부터 그 길로 (중간에 부름이 바뀌어도 책상·벽을 질러가지 않음)
const same3 = (a, b) => Math.abs(a.x - b.x) < 0.02 && Math.abs(a.z - b.z) < 0.02;
export function trail3(k, crumbs, home, to) {
  const fwd = route3(k, home, 'seat', to), cp = q => ({ x: q.x, z: q.z });
  for (let i = crumbs.length - 1; i >= 0; i--) for (let j = fwd.length - 1; j >= 0; j--) if (same3(crumbs[i], fwd[j])) return [...crumbs.slice(i).reverse(), ...fwd.slice(j + 1)].map(cp);
  return [...crumbs.slice().reverse(), home, ...fwd].map(cp);
}
// 지난 점 기록 (되짚어 온 점이면 빼기)
export function crumb3(cs, q) {
  const n = cs.length;
  if (n && same3(cs[n - 1], q)) return;
  if (n > 1 && same3(cs[n - 2], q)) cs.pop(); else cs.push(q);
}
// 3D 사람 c 의 목적지 맞추기 (있어야 할 곳 sp 가 바뀌면 새 길) · 자리에 앉아 있으면 지난 길 지움
export function aim3(c, k, sp) {
  if (sp.key !== c.goal || (!c.path.length && Math.hypot(sp.x - c.pos.x, sp.z - c.pos.z) > 0.05)) {
    const mid = c.path.length > 0, home = c.home && seatSpot(k);
    if (home) c.path = trail3(k, c.crumbs, home, sp); // 자리에서 나온 길을 알면 되짚어 감
    else { c.path = route3(k, c.pos, c.goal, sp, c.way); if (mid) c.path = cutPath(c.path, c.pos); }
    c.goal = sp.key; c.way = sp.way || null;
  }
  if (!c.path.length && sp.key === 'seat' && sp.desk) { c.crumbs.length = 0; c.home = true; }
}
// 길 따라 move 만큼 걸음 → 바라볼 방향 (안 움직였으면 null)
export function walk3(c, move) {
  let want = null;
  while (c.path.length && move > 0) {
    const q = c.path[0], dx = q.x - c.pos.x, dz = q.z - c.pos.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) want = Math.atan2(dx, dz);
    if (d <= move) { c.pos.x = q.x; c.pos.z = q.z; move -= d; c.path.shift(); if (c.home) { crumb3(c.crumbs, q); if (c.crumbs.length > 80) c.home = false; } }
    else { c.pos.x += dx / d * move; c.pos.z += dz / d * move; move = 0; }
  }
  return want;
}
export function cutPath(path, pos) {
  if (path.length < 2) return path;
  let bi = 0, bd = Infinity;
  for (let i = 0; i < path.length - 1; i++) { const d = Math.hypot(path[i].x - pos.x, path[i].z - pos.z); if (d < bd) { bd = d; bi = i; } }
  return path.slice(bi);
}

// ── 가구 (시안)
function chair3(color = C.chair) {
  const g = new T.Group(); // 앉는 사람은 -z 를 봄 (등받이 +z)
  g.add(at(rbox(0.62, 0.1, 0.58, 0.04, color), 0, 0.46, 0));
  g.add(at(rbox(0.6, 0.62, 0.09, 0.04, color), 0, 0.82, 0.3));
  g.add(at(cyl(0.04, 0.04, 0.38, '#2a2b2e', 8), 0, 0.24, 0));
  g.add(at(cyl(0.28, 0.3, 0.04, '#2a2b2e'), 0, 0.04, 0));
  return g;
}
// 책상: 사람은 +z (앉아서 -z 를 봄) · 모니터는 -z 쪽 · 화면 재료(빛남)는 따로 돌려줌
function desk3({ w = 1.6, d = 0.85, mons = 1, seed = 1, wood = false } = {}) {
  const g = new T.Group(), screens = [];
  g.add(at(rbox(w, 0.07, d, 0.03, wood ? '#7a5a42' : C.desk), 0, 0.76, 0));
  const leg = wood ? '#5f4534' : C.deskLeg;
  g.add(at(rbox(0.06, 0.74, d - 0.06, 0.02, leg), -w / 2 + 0.07, 0.37, 0));
  g.add(at(rbox(0.06, 0.74, d - 0.06, 0.02, leg), w / 2 - 0.07, 0.37, 0));
  g.add(at(rbox(w - 0.2, 0.36, 0.04, 0.015, leg), 0, 0.52, -d / 2 + 0.08));
  const mw = mons > 2 ? 0.56 : 0.78;
  for (let i = 0; i < mons; i++) {
    const m = new T.Group();
    m.add(at(rbox(mw, 0.48, 0.05, 0.02, C.mon), 0, 1.14, 0));
    const sm = screenMat(i % 2 ? 'code' : 'chart', seed + i), scr = mesh(new T.PlaneGeometry(mw - 0.06, 0.42), sm, false, false);
    at(scr, 0, 1.14, 0.027); scr.userData.dyn = true; m.add(scr); screens.push(sm);
    m.add(at(rbox(0.06, 0.28, 0.05, 0.02, C.mon), 0, 0.9, -0.03));
    m.add(at(rbox(0.3, 0.025, 0.2, 0.01, C.mon), 0, 0.78, 0));
    m.position.set(mons === 1 ? 0 : (i - (mons - 1) / 2) * (mons > 2 ? 0.55 : 0.8), 0, -d / 2 + 0.22);
    if (mons > 2) m.rotation.y = -(i - 1) * 0.35;
    g.add(m);
  }
  g.add(at(rbox(0.46, 0.025, 0.15, 0.01, '#e3ded6'), 0, 0.81, 0.12));
  g.add(at(cyl(0.05, 0.045, 0.1, ['#c8643f', '#f2efe9', '#5b7f6a'][seed % 3], 10), w / 2 - 0.22, 0.85, 0.12));
  return { g, screens };
}
function glassBox(g0, x0, z0, x1, z1, h, sides, gm, door = null) {
  const seg = (ax, bx, az, bz, side) => {
    if (door && door.side === side) {
      const L = Math.hypot(bx - ax, bz - az), a = door.at, b = door.at + door.w, lp = t => [ax + (bx - ax) * t / L, az + (bz - az) * t / L];
      const [p1x, p1z] = lp(a), [p2x, p2z] = lp(b);
      if (a > 0.05) g0.add(glassWall(ax, az, p1x, p1z, h, gm));
      if (b < L - 0.05) g0.add(glassWall(p2x, p2z, bx, bz, h, gm));
    } else g0.add(glassWall(ax, az, bx, bz, h, gm));
  };
  if (sides.includes('N')) seg(x0, x1, z0, z0, 'N');
  if (sides.includes('S')) seg(x0, x1, z1, z1, 'S');
  if (sides.includes('W')) seg(x0, x0, z0, z1, 'W');
  if (sides.includes('E')) seg(x1, x1, z0, z1, 'E');
}
function stool(g, x, z) { g.add(at(cyl(0.2, 0.2, 0.08, '#2f2f2f', 16), x, 0.48, z)); g.add(at(cyl(0.03, 0.03, 0.46, '#2f2f2f', 8), x, 0.23, z)); }
function roundTable(g, x, z, r = 0.75) { g.add(at(cyl(r, r, 0.06, '#fbf9f5', 28), x, 0.74, z)); g.add(at(cyl(0.06, 0.06, 0.7, '#2f2f2f', 10), x, 0.37, z)); g.add(at(cyl(0.35, 0.35, 0.03, '#2f2f2f', 18), x, 0.02, z)); }
const rugM = (col, bor) => new T.MeshStandardMaterial({ map: rugTex(col, bor), roughness: 0.95 });

// ── 장면 만들기 → { scene, stat, dyn, win[], leds[], hands, tick, tv }
function buildRoom() {
  const scene = new T.Group(), stat = new T.Group(), dyn = new T.Group(); scene.add(stat, dyn);
  const FX = FX3, FZ = FZ3, WH = WH3;
  // 판 + 바닥
  stat.add(at(rbox(FX * 2 + 0.7, 0.9, FZ * 2 + 0.7, 0.12, M('#9c8063', { r: 0.85 })), 0, -0.45, 0));
  stat.add(at(rbox(FX * 2 + 0.75, 0.08, FZ * 2 + 0.75, 0.03, M('#5c4535', { r: 0.7 })), 0, -0.03, 0));
  const ft = floorTex(); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(1.4, 1.02); ft.anisotropy = 4;
  const floor = mesh(new T.PlaneGeometry(FX * 2, FZ * 2), new T.MeshStandardMaterial({ map: ft, roughness: 0.78 }), false, true);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; stat.add(floor);
  // 벽 (왼쪽 · 뒤)
  const WT = 0.35, wallM = M(C.wall, { r: 0.9 }), capM = M(C.wallCap, { r: 0.6 });
  stat.add(at(rbox(WT, WH, FZ * 2 + WT, 0.02, wallM), -FX - WT / 2, WH / 2, -WT / 2));
  stat.add(at(rbox(FX * 2 + WT, WH, WT, 0.02, wallM), -WT / 2, WH / 2, -FZ - WT / 2));
  stat.add(at(mesh(new T.BoxGeometry(WT + 0.04, 0.1, FZ * 2 + WT + 0.04), capM), -FX - WT / 2, WH + 0.05, -WT / 2));
  stat.add(at(mesh(new T.BoxGeometry(FX * 2 + WT + 0.04, 0.1, WT + 0.04), capM), -WT / 2, WH + 0.05, -FZ - WT / 2));
  stat.add(at(mesh(new T.BoxGeometry(0.05, 0.14, FZ * 2), '#d9cdbb'), -FX + 0.02, 0.07, 0));
  stat.add(at(mesh(new T.BoxGeometry(FX * 2, 0.14, 0.05), '#d9cdbb'), 0, 0.07, -FZ + 0.02));
  // 뒤 벽 어두운 판 + 큰 TV (차트) + 흐르는 시세 띠 + 아래 낮은 장
  stat.add(at(rbox(7.2, WH - 0.02, 0.06, 0.01, M('#34383b', { r: 0.7 })), TVX, WH / 2, -FZ + 0.03));
  const tvTex = canvasTex(1024, 512, g => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#16222a'); gr.addColorStop(1, '#0e171d'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#e9e2d6'; g.font = 'bold 30px sans-serif'; g.fillText('빗썸 · 원화마켓', 36, 56); drawCandles(g, 30, 90, 960, 390, candles(64, 3), true); });
  const tv = mesh(new T.PlaneGeometry(5.6, 2.2), new T.MeshStandardMaterial({ map: tvTex, emissive: '#ffffff', emissiveMap: tvTex, emissiveIntensity: 0.85, roughness: 0.25 }), false, false);
  at(tv, TVX, 1.8, -FZ + 0.08); tv.userData.dyn = true; dyn.add(tv);
  stat.add(at(rbox(5.76, 2.36, 0.05, 0.03, '#15181a'), TVX, 1.8, -FZ + 0.05));
  const tick = { c: document.createElement('canvas'), text: '' }; tick.c.width = 1024; tick.c.height = 48;
  tick.tex = new T.CanvasTexture(tick.c); tick.tex.colorSpace = T.SRGBColorSpace; tick.tex.wrapS = T.RepeatWrapping;
  { const tm = mesh(new T.PlaneGeometry(5.6, 0.22), new T.MeshBasicMaterial({ map: tick.tex, toneMapped: false }), false, false); at(tm, TVX, 0.5, -FZ + 0.08); tm.userData.dyn = true; dyn.add(tm); }
  stat.add(at(rbox(4.8, 0.45, 0.55, 0.06, '#e9e2d6'), TVX, 0.23, -FZ + 0.35));
  // 왼쪽 벽 창문 (하늘 색은 시간대) · 간판 · 낮은 책장
  const win = [];
  for (const z of [-8.0, -5.5]) {
    const wm = new T.MeshStandardMaterial({ color: '#dfe9ee', emissive: '#eef5f8', emissiveIntensity: 0.55, roughness: 0.1 });
    const pane = mesh(new T.PlaneGeometry(1.7, 2.0), wm, false, false); pane.rotation.y = Math.PI / 2; at(pane, -FX + 0.02, 1.55, z); pane.userData.dyn = true; dyn.add(pane); win.push(wm);
    const fm = M('#2f2c29');
    stat.add(at(mesh(new T.BoxGeometry(0.08, 2.1, 0.07), fm), -FX + 0.05, 1.55, z - 0.88));
    stat.add(at(mesh(new T.BoxGeometry(0.08, 2.1, 0.07), fm), -FX + 0.05, 1.55, z + 0.88));
    stat.add(at(mesh(new T.BoxGeometry(0.08, 0.07, 1.8), fm), -FX + 0.05, 2.57, z));
    stat.add(at(mesh(new T.BoxGeometry(0.12, 0.07, 1.8), fm), -FX + 0.06, 0.53, z));
    stat.add(at(mesh(new T.BoxGeometry(0.06, 2.0, 0.04), fm), -FX + 0.05, 1.55, z));
  }
  { const b = mesh(new T.PlaneGeometry(2.2, 2.4), new T.MeshStandardMaterial({ map: brandTex(), roughness: 0.7 }), false, false); b.rotation.y = Math.PI / 2; at(b, -FX + 0.04, 1.6, 1.25); stat.add(b); }
  stat.add(at(rbox(0.5, 1.1, 2.4, 0.05, '#e9e2d6'), -FX + 0.27, 0.55, 7.0));
  for (let i = 0; i < 6; i++) stat.add(at(rbox(0.3, 0.28 + (i % 3) * 0.06, 0.16, 0.02, ['#a65f3a', '#5b7f6a', '#d8c7a8', '#3f5f8a'][i % 4]), -FX + 0.3, 1.25 + (i % 3) * 0.03, 6.1 + i * 0.35));
  // 시계 (뒤 벽 · 진짜 한국 시간)
  const hands = [];
  { const clk = new T.Group(); at(clk, -10.56, 2.35, -FZ + 0.03); stat.add(clk);
    clk.add(at(cyl(0.3, 0.3, 0.04, '#34302c', 24), 0, 0, 0).rotateX(Math.PI / 2)); clk.add(at(cyl(0.26, 0.26, 0.045, '#fffdf2', 24), 0, 0, 0.005).rotateX(Math.PI / 2));
    for (const [len, wd] of [[0.15, 0.03], [0.22, 0.018]]) { const hg = new T.Group(); hg.position.z = 0.04; const hm = mesh(new T.BoxGeometry(wd, len, 0.01), '#23202a', false); hm.position.y = len / 2; hm.userData.dyn = true; hg.add(hm); hg.userData.dyn = true; clk.add(hg); hands.push(hg); }
  }
  const gm = glassMat(); gm.transparent = true; gm.opacity = 0.26; gm.depthWrite = false; gm.side = T.DoubleSide;
  // 토론방 (뒤 가운데 유리방): 깔개 · 작은 탁자 · 의자 · 화이트보드(누르면 시완 예측 차트)
  glassBox(stat, DEBR[0], -FZ, DEBR[1], DEBR[2], 2.5, 'SWE', gm, { side: 'S', at: DEBR[3], w: DEBR[4] });
  { const r = mesh(new T.BoxGeometry(5.6, 0.03, 3.75), rugM('#b9876a', '#9e6c52'), false, true); at(r, DEB_T[0], 0.03, DEB_T[1] - 0.1); stat.add(r); }
  roundTable(stat, DEB_T[0], DEB_T[1], 0.62); stat.add(at(rbox(0.3, 0.02, 0.22, 0.01, '#ffffff'), DEB_T[0] + 0.05, 0.78, DEB_T[1] + 0.05));
  for (const [x, z] of [DEB.BULL, DEB.BEAR, MEET3.ZEN, MEET3.INSP]) { const ch = chair3('#7b5a45'); ch.position.set(x, 0, z); ch.rotation.y = face(x, z, DEB_T) + Math.PI; stat.add(ch); }
  const board = new T.Group();
  board.add(at(rbox(1.7, 1.1, 0.06, 0.02, '#d8d6d2'), 0, 1.55, 0));
  board.add(at(mesh(new T.PlaneGeometry(1.6, 1.0), new T.MeshStandardMaterial({ map: wbTex(), roughness: 0.4 }), false, false), 0, 1.55, 0.035));
  for (const s of [-1, 1]) { board.add(at(cyl(0.03, 0.03, 1.0, '#555', 8), s * 0.8, 0.5, 0)); board.add(at(rbox(0.06, 0.04, 0.5, 0.01, '#555'), s * 0.8, 0.02, 0)); }
  at(board, BOARD3[0], 0, BOARD3[1]); stat.add(board);
  stat.add(at(plant(0.9), -6.49, 0, -9.38));
  // 대표실 (오른쪽 뒤 유리 구석): 초록 깔개 · 책장 · 화분
  glassBox(stat, CEOR[0], -FZ, FX, CEOR[1], 2.5, 'WSE', gm, { side: 'W', at: CEOR[2], w: CEOR[3] });
  { const r = mesh(new T.BoxGeometry(5.1, 0.03, 4.25), rugM('#5f7a5c', '#4b6449'), false, true); at(r, 10.95, 0.03, -6.75); stat.add(r); }
  stat.add(at(plant(1.0, '#cfc1ad'), 13.36, 0, -9.38));
  stat.add(at(rbox(2.0, 1.4, 0.4, 0.04, '#7a5a42'), 9.67, 0.7, -FZ + 0.25));
  for (let i = 0; i < 5; i++) stat.add(at(rbox(0.22, 0.38, 0.26, 0.02, ['#d8c7a8', '#a65f3a', '#3f5f8a', '#efe7da', '#5b7f6a'][i]), 8.97 + i * 0.34, 1.6, -FZ + 0.3));
  stat.add(at(rbox(0.7, 0.08, 0.16, 0.02, M('#e8b830', { m: 0.5, r: 0.35 })), SEAT3.ACE[0], 0.84, SEAT3.ACE[1] + 0.4)); // 대표 명패
  // 리스크팀 유리방 (앞 오른쪽): 초록 바닥 · 매도 회의 원탁
  glassBox(stat, RSKR[0], RSKR[1], FX, RSKR[2], 2.4, 'NWSE', gm, { side: 'W', at: RSKR[3], w: RSKR[4] });
  { const r = mesh(new T.BoxGeometry(FX - RSKR[0] - 0.1, 0.02, RSKR[2] - RSKR[1] - 0.1), M('#5f7466', { r: 0.95 }), false, true); at(r, (RSKR[0] + FX) / 2, 0.025, (RSKR[1] + RSKR[2]) / 2); stat.add(r); }
  roundTable(stat, SELL_T[0], SELL_T[1], 0.5); stat.add(at(rbox(0.3, 0.02, 0.22, 0.01, '#ffffff'), SELL_T[0] + 0.05, 0.78, SELL_T[1] + 0.05));
  for (const [x, z] of Object.values(SELL3)) stool(stat, x, z);
  // 휴게 공간 (앞 가운데): 소파 · 둥근 탁자 · 의자 4 · 안내 데스크 · 정수기 · 화분
  { const s = new T.Group(), sm = '#d9c3a5'; s.add(at(rbox(2.4, 0.42, 0.9, 0.12, sm), 0, 0.25, 0)); s.add(at(rbox(2.4, 0.55, 0.25, 0.1, sm), 0, 0.62, -0.34)); s.add(at(rbox(0.22, 0.6, 0.9, 0.1, sm), -1.2, 0.4, 0)); s.add(at(rbox(0.22, 0.6, 0.9, 0.1, sm), 1.2, 0.4, 0)); s.add(at(rbox(0.5, 0.35, 0.14, 0.07, '#a65f3a'), -0.6, 0.6, -0.15)); s.position.set(10.69, 0, 9.0); s.rotation.y = Math.PI; stat.add(s); }
  roundTable(stat, 10.18, 6.63); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; stool(stat, 10.18 + Math.cos(a) * 1.05, 6.63 + Math.sin(a) * 1.05); }
  stat.add(at(cyl(0.05, 0.04, 0.1, '#c8643f', 12), 10.38, 0.82, 6.73));
  stat.add(at(rbox(3.0, 0.9, 0.7, 0.05, M('#b78a5e', { r: 0.55 })), RECEP3[0], 0.45, RECEP3[1])); stat.add(at(rbox(3.04, 0.05, 0.74, 0.02, '#f2ede6'), RECEP3[0], 0.92, RECEP3[1]));
  stat.add(at(cyl(0.12, 0.1, 0.22, '#2e2e30', 14), SPOT3.coffee[3][0], 1.06, RECEP3[1])); for (let i = 0; i < 3; i++) stat.add(at(cyl(0.05, 0.045, 0.1, '#f4f1ec', 10), RECEP3[0] + 0.4 + i * 0.18, 1.0, RECEP3[1] + 0.05));
  { const wc = new T.Group(); wc.add(at(rbox(0.45, 1.0, 0.45, 0.05, '#f3f1ee'), 0, 0.5, 0)); const bt = mesh(new T.CylinderGeometry(0.17, 0.17, 0.45, 16), new T.MeshStandardMaterial({ color: '#8cc5ea', transparent: true, opacity: 0.85, roughness: 0.1 })); bt.position.y = 1.24; bt.userData.dyn = true; wc.add(bt); wc.position.set(COOL3[0], 0, COOL3[1]); stat.add(wc); }
  // 🚶 화장실 문 (뒤 벽 왼쪽 · 산책 장소) — 문틀 · 문 · 손잡이 · 남녀 표시 판 (오리지널)
  { const d = new T.Group(); d.add(at(rbox(1.12, 2.22, 0.1, 0.02, '#5b4636'), 0, 1.11, 0)); d.add(at(rbox(0.96, 2.1, 0.06, 0.02, '#cfd9e2'), 0, 1.06, 0.05));
    d.add(at(sphere(0.045, '#c9a24a', false), 0.36, 1.05, 0.1));
    const sg = mesh(new T.PlaneGeometry(0.42, 0.26), new T.MeshStandardMaterial({ map: wcTex(), roughness: 0.6 }), false, false); at(sg, 0, 1.72, 0.085); d.add(sg);
    d.position.set(WC3[0], 0, WC3[1] + 0.06); stat.add(d); }
  for (const [x, z, s] of [[-13.1, -9.1, 1.25], [-13.1, 9.1, 1.1], [-0.25, -9.25, 1.0], [7.13, 5.13, 0.75], [-4.07, 9.0, 0.9], [13.24, 5.75, 0.9], [-2.29, 1.25, 0.8]]) stat.add(at(plant(s), x, 0, z));
  { stat.add(at(cyl(0.34, 0.36, 0.36, M('#c9a47e', { r: 0.9 }), 24), -4.33, 0.18, 3.75)); stat.add(at(mesh(new T.TorusGeometry(0.33, 0.035, 8, 24), '#b38b65'), -4.33, 0.36, 3.75).rotateX(Math.PI / 2)); }
  return { scene, stat, dyn, win, leds: [], hands, tick, board };
}
const BOARD3 = [-3.95, -FZ3 + 0.45];

// 자리 책상 (도현 빼기 켬/끔마다 다시 만듦) · 강혁·동헌은 토론방 의자라 책상 없음
function buildDesks(L) {
  const g = new T.Group(), screens = {};
  let seed = 1;
  for (const k of Object.keys(L.seats)) {
    const s = SEAT3[k]; if (!s) continue;
    const u = new T.Group(), o = s[3] || {};
    const { g: dg, screens: sc } = desk3({ ...o, seed: seed++ }); u.add(dg);
    if (o.wall) { const n = o.wall, rows = Math.ceil(n / 5), w = (o.w || 1.6) - 0.1, sw = w / 5 - 0.04, sh = rows > 2 ? 0.17 : 0.26, py = rows > 2 ? 0.2 : 0.3; for (let i = 0; i < n; i++) { const sm = screenMat(i % 3 ? 'chart' : 'code', seed + i), s = mesh(new T.PlaneGeometry(sw, sh), sm, false, false); at(s, -w / 2 + sw / 2 + 0.02 + (i % 5) * (sw + 0.04), 1.65 + ((rows - 1) / 2 - Math.floor(i / 5)) * py, -(o.d || 0.85) / 2 + 0.06); s.userData.dyn = true; dg.add(s); sc.push(sm); } dg.add(at(rbox(w + 0.08, 0.66, 0.04, 0.01, C.mon), 0, 1.65, -(o.d || 0.85) / 2 + 0.03)); } // 🎯 v212 유진 모니터 벽 · 🎯 v226.24 15대 = 5대 × 3줄 (화면을 낮춰 같은 판 0.66 안에 · 사무실 배치 그대로)
    u.add(at(chair3(k === 'ACE' ? '#5a3a2c' : C.chair), 0, 0, 0.78));
    u.position.set(s[0], 0, s[1]); u.rotation.y = ROT[s[2]]; g.add(u);
    screens[k] = sc;
  }
  return { g, screens };
}

// ── 만들기: office(Office) · host(.officebox) → 렌더러 (실패하면 null · 예전 픽셀 사무실 그대로)
export async function create3d(office, host, { force = false } = {}) {
  const info = glInfo();
  if (!info.ok || (info.soft && !force)) return null;
  T = await import('./../vendor/three.module.min.js');
  const wrap = document.createElement('div'); wrap.className = 'o3host';
  host.insertBefore(wrap, office.ov);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false });
  } catch { wrap.remove(); return null; }
  try {
    renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
    wrap.appendChild(renderer.domElement);
    return makeRenderer(office, host, wrap, renderer);
  } catch (e) { try { renderer.dispose(); } catch { /* 이미 */ } wrap.remove(); throw e; }
}

// 카드 비율 (시안 358×300) · 카메라 확대·이동 (시안 값)
export const CARD_RATIO = 300 / 358, CAM = { zoom: 1.05, panX: 0.1, panY: 1.0 };
function makeRenderer(office, host, wrap, renderer) {
  const scene = new T.Scene();
  const hemi = new T.HemisphereLight('#fff7ec', '#b9a58c', 1.55); scene.add(hemi);
  const key = new T.DirectionalLight('#fff0dc', 2.3); key.position.set(-9, 22, 12); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4; scene.add(key);
  const fill = new T.DirectionalLight('#e9f0ff', 0.35); fill.position.set(15, 10, -5); scene.add(fill);
  const room = buildRoom(); scene.add(room.scene);
  room.scene.add(bake(room.stat)); // 남은 것(시계 바늘 등 움직이는 것)은 stat 에 그대로
  let desks = null, deskZo = null;
  const syncDesks = () => {
    if (deskZo === office.zo && desks) return;
    if (desks) { scene.remove(desks.g); disposeTree(desks.g, isShared); } // 화면 재료(모니터마다 새것)도 정리 · 그림은 SCREENS 공유
    const d = buildDesks(office.L); deskZo = office.zo;
    const bk = bake(d.g); const all = new T.Group(); all.add(bk, d.g);
    desks = { g: all, screens: d.screens }; scene.add(all);
  };
  syncDesks();
  // 바닥 고리 · 사람 · 고양이 · 종이 · 반짝이
  const glow = glowTex();
  const chars = {};
  const mkChar = k => {
    const c = person(LOOK[k] || { hair: AGENTS[k]?.hair || '#333', shirt: AGENTS[k]?.shirt || '#888' });
    const rg = new T.Mesh(new T.RingGeometry(0.87, 0.95, 48), new T.MeshBasicMaterial({ color: '#2fbf71', transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }));
    rg.rotation.x = -Math.PI / 2; rg.position.y = 0.06; rg.renderOrder = 1; // 깔개 위
    const gl = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), new T.MeshBasicMaterial({ color: '#2fbf71', map: glow, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }));
    gl.rotation.x = -Math.PI / 2; gl.position.y = 0.05; gl.renderOrder = 1;
    const ring = new T.Group(); ring.add(rg, gl); ring.visible = false;
    scene.add(c.root, ring);
    const sp = spotOf(k, office.people[k]);
    Object.assign(c, { k, ring, rg, gl, sit: 1, yaw: sp.yaw, ph: 0, walkAmt: 0, pos: { x: sp.x, z: sp.z }, path: [], goal: sp.key, way: sp.way || null, crumbs: [], home: sp.key === 'seat' && sp.desk, seed: (k.charCodeAt(0) * 7 + k.length * 13) % 17 });
    c.root.traverse(o => { if (o.isMesh && o.geometry.parameters?.radius < 0.08) o.castShadow = false; });
    return c;
  };
  const kitty = cat(); scene.add(kitty.g);
  const paperGeo = new T.BoxGeometry(0.2, 0.012, 0.26), paperMat = M('#fffbe8', { r: 0.9 }), papers = [];
  const ptsGeo = new T.BufferGeometry(), PMAX = 160;
  ptsGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(PMAX * 3), 3)); ptsGeo.setAttribute('color', new T.BufferAttribute(new Float32Array(PMAX * 3), 3));
  const pts = new T.Points(ptsGeo, new T.PointsMaterial({ size: 4 * Math.min(2, globalThis.devicePixelRatio || 1), sizeAttenuation: false, vertexColors: true, toneMapped: false, transparent: true }));
  pts.frustumCulled = false; scene.add(pts);
  const carry3 = carryMeshes(scene); // 📄 v226.18
  // 카메라: 정사영 아이소메트릭 · 판 전체를 카드 폭에 맞춤 (시안과 같은 계산) · 🔍 확대
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  cam.position.copy(new T.Vector3(1, ELEV, 1).normalize().multiplyScalar(60)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const ext = (() => {
    const inv = cam.matrixWorldInverse; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const x of [-FX3 - 0.6, FX3 + 0.4]) for (const z of [-FZ3 - 0.6, FZ3 + 0.4]) for (const y of [-0.9, WH3 + 0.1]) { const q = new T.Vector3(x, y, z).applyMatrix4(inv); a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); }
    return { cx: (a + b) / 2, cy: (c + d) / 2, w: b - a, h: d - c };
  })();
  // 🏆 v226.13 3D 결과 연출 (회의 탁자 위 🪧 나무 간판 + 알약 · 💡 조명) — fx3d.js · 🔍 확대·작은 폰이면 화면 안으로 줄이고 옮김
  const rfx = makeFx(T, { scene, cam, lights: [hemi, key], table: DEB_T, ov: office.ov, box: host, view: () => ({ w: BW, h: BH }) });
  let zoom = 1, BW = 0, BH = 0, lastPillAt = 0;
  const fit = () => {
    BW = Math.max(100, host.clientWidth || wrap.clientWidth || 358);
    BH = Math.round(BW * CARD_RATIO);
    wrap.style.height = BH + 'px';
    renderer.setSize(BW, BH, true);
    let w = ext.w, h = ext.h; const asp = BW / BH;
    if (w / h > asp) h = w / asp; else w = h * asp;
    const zm = CAM.zoom * zoom; w /= zm; h /= zm;
    const cx = ext.cx + CAM.panX, cy = ext.cy + CAM.panY + (zoom > 1 ? 1.2 : 0);
    Object.assign(cam, { left: cx - w / 2, right: cx + w / 2, top: cy + h / 2, bottom: cy - h / 2 });
    cam.updateProjectionMatrix(); dirty = true; lastPillAt = 0;
    rfx.relayout(); // 🪧 🔍 확대·크기 바뀌면 간판·알약 자리 다시 (화면 안)
  };
  let dirty = true;
  fit();
  // 🔥 첫 결과 때 한 장이 길어지지 않게: 쉬는 때 결과 연출 셰이더·그림을 한 번 미리 만듦
  let warmT = setTimeout(() => { warmT = 0; try { if (rfx.warm(renderer)) dirty = true; } catch { /* 그냥 처음 쓸 때 만듦 */ } }, 2500);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (Math.abs((host.clientWidth || 0) - BW) > 1) fit(); }) : null; ro?.observe(host);
  const v3 = new T.Vector3();
  const proj = (X, Y, Z) => { v3.set(X, Y, Z).project(cam); return { x: (v3.x + 1) / 2 * BW, y: (1 - v3.y) / 2 * BH, z: v3.z }; };
  // 겹쳐 그리는 HTML (이름표 · 합의 팻말 · 확대 단추) — 말풍선·합의 한 줄은 Office 것 그대로
  const ov = office.ov, layer = document.createElement('div'); layer.className = 'o3layer'; ov.insertBefore(layer, ov.firstChild);
  const zones = []; // 🎨 v194 시안처럼 방 이름표 없음 (이름표만)
  const zb = document.createElement('button'); zb.type = 'button'; zb.className = 'o3zoom'; zb.textContent = '🔍 확대'; zb.setAttribute('aria-label', '사무실 확대');
  zb.addEventListener('click', ev => { ev.stopPropagation(); zoom = zoom > 1 ? 1 : 1.6; zb.textContent = zoom > 1 ? '🔍 전체' : '🔍 확대'; fit(); });
  ov.appendChild(zb);
  const pills = {}, tags = {};
  const mkPill = k => {
    const e = document.createElement('div'); e.className = 'o3pill' + (k === 'ACE' ? ' gold' : ''); e.dataset.k = k;
    e.innerHTML = '<i></i><b></b><span class="t"></span>';
    layer.appendChild(e);
    return { e, dot: e.firstChild, nm: e.children[1], tm: e.children[2], w: 0, h: 0, txt: '', col: '', left: 0, top: 0 };
  };
  const mkTag = k => { const e = document.createElement('div'); e.className = 'o3tag'; layer.appendChild(e); return { e, txt: '', cls: '', k }; };
  // 누르기: 사람(가장 가까운 머리~몸) · 화이트보드 · 고양이
  const onTap = ev => {
    const r = renderer.domElement.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = null, bd = 30;
    for (const [k, c] of Object.entries(chars)) {
      const P = c.root.position;
      for (const hy of [1.0, 1.7]) { const q = proj(P.x, hy, P.z), d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = k; } }
    }
    const b = boardRect(); if (b && x >= b.l && x <= b.r && y >= b.t && y <= b.b && !(best && bd < 12)) { office.onBoard?.(); return; }
    for (const [k, pl] of Object.entries(pills)) if (x >= pl.left && x <= pl.left + pl.w && y >= pl.top && y <= pl.top + pl.h) { office.tapWho(k); return; }
    if (best) { office.tapWho(best); return; }
    const kp = kitty.g.position, q = proj(kp.x, 0.3, kp.z); if (Math.hypot(q.x - x, q.y - y) < 22) office.tapCat();
  };
  renderer.domElement.addEventListener('click', onTap);
  // 폰이 GPU 를 거둬 가면 (오래 백그라운드 등) 픽셀 사무실로 → main.js 가 잠시 뒤 다시 켜 봄
  const onLost = ev => { ev.preventDefault(); const e = new Error('WebGL context lost'); e.lost = true; office.r3fail?.(e); };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  const boardRect = () => {
    const [X, Z] = BOARD3; let l = 1e9, rr = -1e9, t = 1e9, b = -1e9;
    for (const dx of [-0.85, 0.85]) for (const y of [1.0, 2.1]) { const q = proj(X + dx, y, Z); l = Math.min(l, q.x); rr = Math.max(rr, q.x); t = Math.min(t, q.y); b = Math.max(b, q.y); }
    return { l, r: rr, t, b };
  };
  // 논리 좌표(종이·반짝이) → 가장 가까운 직원의 3D 자리 기준
  const nearPos = (lx, ly) => {
    let best = null, bd = Infinity;
    for (const [k, p] of Object.entries(office.people)) { const d = Math.hypot(p.x - lx, p.y - ly); if (d < bd && chars[k]) { bd = d; best = k; } }
    const c = best && chars[best], p = best && office.people[best];
    return c ? { x: c.pos.x + (lx - p.x) * SC * 0.5, z: c.pos.z } : { x: 0, z: 0 };
  };
  const catPos = () => ({ x: -2.55 + (office.cat.x / W) * 11.45, z: 7.4 });
  // 매 프레임
  let t = 0, frameN = 0, hourAt = -1, tickText = null, tickOff = 0;
  const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
  const colTmp = new T.Color(), SPEED = 2.4;
  function frame(dt) {
    t += dt; frameN++;
    const o = office, ot = o.t;
    syncDesks();
    for (const k of Object.keys(chars)) if (!o.people[k]) { const c = chars[k]; scene.remove(c.root, c.ring); disposeTree(c.root, isShared); disposeTree(c.ring, () => false); delete chars[k]; delete anchors[k]; pills[k]?.e.remove(); delete pills[k]; tags[k]?.e.remove(); delete tags[k]; dirty = true; }
    let moving = false;
    const k1 = Math.min(1, dt / 1000 * 10), k2 = Math.min(1, dt / 1000 * 6);
    for (const [k, p] of Object.entries(o.people)) {
      const c = chars[k] || (chars[k] = mkChar(k));
      // 🚶 v194 걷기는 3D 쪽에서: 상태(자리·회의·매도 회의)가 바뀌면 그 자리까지 길을 따라 걸어감
      const sp = spotOf(k, p);
      aim3(c, k, sp);
      let want = sp.yaw, walking = false;
      if (c.path.length) {
        moving = true;
        if (c.sit < 0.3) { const w = walk3(c, dt / 1000 * SPEED); if (w !== null) want = w; walking = c.path.length > 0; } // 일어난 뒤 걸음
        else want = c.yaw;
      }
      const seated = !c.path.length;
      c.yaw = lerpAng(c.yaw, want, k1);
      c.sit += ((seated ? 1 : 0) - c.sit) * k2;
      c.walkAmt += ((walking ? 1 : 0) - c.walkAmt) * k1;
      if (walking) c.ph += dt * 0.012;
      c.root.position.set(c.pos.x, 0, c.pos.z); c.root.rotation.y = c.yaw;
      const hide = !!p.hidden && seated && c.goal === 'away:wc'; if (c.root.visible === hide) { c.root.visible = !hide; dirty = true; } // 🚶 화장실 안 (이름표는 문 앞에 남음)
      const home = seated && sp.key === 'seat';
      pose(c, { sit: c.sit, walkAmt: c.walkAmt, ph: c.ph, type: p.busy && home && sp.desk, talk: p.talkUntil > ot, t, seed: c.seed });
      const rx = seated ? o.reaction?.(k, ot) : null; // 🙌 v226.13 결과 반응 (걷는 중이면 안 함)
      if (rx) { reactPose(c, rx.kind, rx.age, c.sit); moving = true; } else if (c.body.rotation.x) c.body.rotation.x = 0;
      const rk = ringKind(p, ot);
      c.ring.visible = !!rk && seated;
      if (c.ring.visible) {
        c.ring.position.set(c.pos.x, 0, c.pos.z); colTmp.set(RING_COL[rk]); c.rg.material.color.copy(colTmp); c.gl.material.color.copy(colTmp);
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.004 + c.seed);
        c.gl.material.opacity = 0.28 + 0.2 * pulse; c.rg.material.opacity = 0.75 + 0.2 * pulse;
      }
      const sc = desks.screens[k];
      if (sc) { const want2 = k === 'DESK' && Date.now() - (o.deskSig || 0) < 4000 ? 1.4 + Math.sin(t * 0.03) * 0.5 : p.busy && home ? 1.05 + Math.sin(t * 0.01 + c.seed) * 0.08 : k === 'DESK' ? 0.6 : 0.3; for (const m of sc) m.emissiveIntensity += (want2 - m.emissiveIntensity) * k2; }
    }
    // 고양이 (앞 안내 데스크 옆을 오감)
    const cg = kitty.g, cp = catPos(); cg.position.set(cp.x, 0, cp.z); cg.rotation.y = lerpAng(cg.rotation.y, o.cat.dir > 0 ? Math.PI / 2 : -Math.PI / 2, k1);
    kitty.tail.rotation.z = Math.sin(t * 0.006) * 0.4; kitty.head.position.y = 0.42 + (o.cat.sit <= 0 ? Math.abs(Math.sin(t * 0.012)) * 0.03 : 0);
    const catMoving = o.cat.sit <= 0;
    // 종이 (보낸 사람 → 받는 사람 · 포물선 · 빙글빙글)
    const live = o.papers.list.filter(pp => pp.t >= 0);
    while (papers.length < live.length) { const m = new T.Mesh(paperGeo, paperMat); m.castShadow = true; scene.add(m); papers.push(m); }
    papers.forEach((m, i) => {
      const pp = live[i]; m.visible = !!pp; if (!pp) return;
      const k = Math.max(0, Math.min(1, pp.t / pp.dur)), [tx, ty] = pp.to(), A = nearPos(pp.fx, pp.fy + 24), B = nearPos(tx, ty + 22);
      const hgt = 1.3 + (1.2 + Math.hypot(B.x - A.x, B.z - A.z) * 0.15) * 4 * k * (1 - k);
      m.position.set(A.x + (B.x - A.x) * k, hgt, A.z + (B.z - A.z) * k); m.rotation.set(pp.t * 0.012 * pp.spin, pp.t * 0.008, pp.t * 0.01);
    });
    if (live.length) moving = true;
    if (carry3(o, chars, t)) moving = true; // 📄 v226.18 든 종이 · 탁자 위 종이
    // 반짝이 (점)
    const fx = o.fx.list, pa = ptsGeo.attributes.position.array, ca = ptsGeo.attributes.color.array;
    const n = Math.min(PMAX, fx.length);
    for (let i = 0; i < n; i++) {
      const q = fx[i], g0 = q.g0 ?? q.y + 36, nearCat = Math.abs(q.x - o.cat.x) < 30 && Math.abs(g0 - o.cat.y) < 20, B = nearCat ? { x: cp.x + (q.x - o.cat.x) * SC * 0.5, z: cp.z } : nearPos(q.x, g0);
      pa[i * 3] = B.x; pa[i * 3 + 1] = Math.max(0.05, (g0 - q.y) * SC * 1.5); pa[i * 3 + 2] = B.z; colTmp.set(q.c); ca[i * 3] = colTmp.r; ca[i * 3 + 1] = colTmp.g; ca[i * 3 + 2] = colTmp.b;
    }
    ptsGeo.setDrawRange(0, n); ptsGeo.attributes.position.needsUpdate = true; ptsGeo.attributes.color.needsUpdate = true;
    // 시세 띠 · 시계 · 창문
    const tk = o.ticker || 'PIXEL TRADING · BITHUMB KRW';
    if (tk !== tickText) { tickText = tk; const g = room.tick.c.getContext('2d'); g.fillStyle = '#0e171d'; g.fillRect(0, 0, 1024, 48); g.fillStyle = '#ffb020'; g.font = 'bold 28px sans-serif'; g.textBaseline = 'middle'; g.fillText((tk + '     ').repeat(4).slice(0, 220), 8, 25); room.tick.tex.needsUpdate = true; }
    tickOff = (tickOff + dt * 0.00004) % 1; room.tick.tex.offset.x = tickOff;
    const d = new Date(Date.now() + 9 * 3600e3), hh = d.getUTCHours(), mm = d.getUTCMinutes();
    room.hands[0].rotation.z = -((hh % 12) + mm / 60) / 12 * Math.PI * 2; room.hands[1].rotation.z = -mm / 60 * Math.PI * 2;
    if (hh !== hourAt) { hourAt = hh; for (const wm of room.win) { wm.emissive.set(sky(hh)); wm.color.set(sky(hh)); } }
    // 그림자: 누가 움직일 때만 매 프레임 (아니면 가끔)
    rfx.update(performance.now()); // 🏆 결과 연출 🪧 간판 · 💡 조명 (그림자 안 만듦)
    if (moving || dirty || frameN % (catMoving ? 3 : 8) === 0) renderer.shadowMap.needsUpdate = true;
    dirty = false;
    renderer.render(scene, cam);
    overlay(ot);
  }
  // 이름표 (이름 · 상태 점 · 일하는 시간) + 겹침 풀기 → 말풍선은 이름표 위
  const anchors = {};
  function overlay(ot) {
    const o = office, items = [], now = Date.now(), cnOn = !!(o.cn && o.cn.until > ot), tagW = {};
    // 🤝 합의 팻말을 먼저 채워서 이름표+팻말을 한 덩어리로 겹침 풀기 (팻말이 옆 이름표를 덮지 않게)
    for (const k of CN_STAFF) {
      if (!pills[k] && !chars[k]) continue;
      const tg = tags[k] || (tags[k] = mkTag(k));
      if (!cnOn) { if (tg.on !== false) { tg.on = false; tg.e.style.display = 'none'; } continue; }
      const v = o.cn.votes?.[k], dr = o.cn.dirs?.[k], d = Number.isFinite(+dr) && dr !== null && dr !== '' ? Math.sign(+dr) : (v > 0 ? 1 : v < 0 ? -1 : 0);
      const txt = cnTagText(v, d), cls = 'o3tag ' + (d > 0 ? 'y' : d < 0 ? 'n' : 'z');
      if (tg.on !== true) { tg.on = true; tg.e.style.display = ''; }
      if (tg.txt !== txt || tg.cls !== cls) { tg.txt = txt; tg.cls = cls; tg.e.textContent = txt; tg.e.className = cls; tg.w = tg.e.offsetWidth; tg.h = tg.e.offsetHeight; }
      tagW[k] = (tg.w || 20) + 2;
    }
    for (const [k, c] of Object.entries(chars)) {
      const p = o.people[k]; if (!p) continue;
      const P = c.root.position, q = proj(P.x, 2.35 + c.body.position.y - (1 - c.sit) * -0.15, P.z); // 머리 위
      const pl = pills[k] || (pills[k] = mkPill(k));
      const st = c.path.length ? 'walk' : o.status(k), col = DOT_COL[!c.path.length && (p.atMeet || p.atSell) ? (p.busy ? 'work' : 'meet') : st] || DOT_COL.idle;
      const tm0 = p.carry && p.carry.ph === 'go' ? carryTag(k) : p.busy && p.busyAt ? fmtElapsed(now - p.busyAt) : p.away ? AWAY[p.away.spot]?.[0] || '' : ''; // 🚶 어디 갔는지
      const tm = k === 'DESK' && DK_DOT[o.deskLight] ? `${DK_DOT[o.deskLight]}${tm0 ? ' ' + tm0 : ''}` : tm0; // 🟢 v224 유진 작동 불빛 (이름 옆)
      const txt = nameOf(k) + '|' + tm;
      if (pl.txt !== txt) { pl.txt = txt; pl.nm.textContent = nameOf(k); pl.tm.textContent = tm; pl.w = pl.e.offsetWidth; pl.h = pl.e.offsetHeight; }
      if (pl.col !== col) { pl.col = col; pl.dot.style.background = col; pl.e.classList.toggle('dim', st === 'idle' && !p.atMeet && !p.atSell); }
      const pw = pl.w || 40, tw = tagW[k] || 0;
      items.push({ k, x: q.x + tw / 2, y: q.y, w: pw + tw, h: pl.h || 14 });
    }
    const lay = pillLayout(items, BW, BH, { pad: 3, gap: 2 });
    for (const b of lay) {
      const pl = pills[b.k]; pl.left = b.left; pl.top = b.top;
      pl.e.style.transform = `translate(${b.left.toFixed(1)}px,${b.top.toFixed(1)}px)`;
      const a = anchors[b.k] || (anchors[b.k] = { x: 0, y: 0 }), nx = b.left + (pl.w || 40) / 2, ny = b.top - 1;
      if (Math.abs(a.x - nx) > 0.5 || Math.abs(a.y - ny) > 0.5) { a.x = nx; a.y = ny; const bb = o.bubbles[b.k]; if (bb?.classList.contains('show')) o.place(b.k); }
    }
    // 🤝 합의 팻말 (이름표 바로 오른쪽 · 자리는 위 겹침 풀기에서 같이 잡음)
    if (cnOn) for (const k of CN_STAFF) {
      const pl = pills[k], tg = tags[k]; if (!pl || !tg?.on) continue;
      tg.e.style.transform = `translate(${(pl.left + pl.w + 2).toFixed(1)}px,${(pl.top + (pl.h - (tg.h || pl.h)) / 2).toFixed(1)}px)`;
    }
    if (now - lastPillAt > 1000) { lastPillAt = now; for (const z of zones) z.e.remove(); }
  }
  return {
    frame,
    anchor: k => anchors[k] || null,
    boardPoint() { const b = boardRect(), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (b.l + b.r) / 2, y: r.top + (b.t + b.b) / 2 }; },
    boardHit(cx, cy) { const b = boardRect(), r = renderer.domElement.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; return x >= b.l && x <= b.r && y >= b.t && y <= b.b; }, // 💬 v226.10 말풍선이 덮어도 칠판이 먼저
    project: (x, y, h = 0) => { const [X, Z] = toWorld(x, y); return proj(X, h, Z); },
    walking: k => !!chars[k]?.path.length, // 🚶 산책 단계는 3D 사람이 도착한 뒤에 넘어감 (office.js)
    where: k => (chars[k] ? { x: chars[k].pos.x, z: chars[k].pos.z, walking: chars[k].path.length > 0, sit: chars[k].sit } : null),
    head: k => { const c = chars[k]; return c ? proj(c.pos.x, 2.35, c.pos.z) : null; },
    get zoom() { return zoom; },
    setZoom(z) { zoom = z > 1 ? 1.6 : 1; zb.textContent = zoom > 1 ? '🔍 전체' : '🔍 확대'; fit(); },
    size: () => ({ w: BW, h: BH }),
    fx: (o, opts) => { rfx.start(o, opts); dirty = true; return true; }, // 🏆 v226.13 (pxPop 과 같은 내용)
    fxInfo: () => rfx.stats(),
    fxClear: () => rfx.clear(),
    fxWarm: () => rfx.warm(renderer),
    fxPill: () => rfx.pill,
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, prog: renderer.info.programs?.length ?? 0 }),
    destroy() {
      if (warmT) clearTimeout(warmT); rfx.dispose(); ro?.disconnect(); renderer.domElement.removeEventListener('click', onTap); renderer.domElement.removeEventListener('webglcontextlost', onLost);
      scene.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry?.dispose?.(); const ms = [].concat(o.material || []); for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); } } });
      renderer.dispose(); renderer.forceContextLoss?.();
      wrap.remove(); layer.remove(); zb.remove(); matCache.clear(); for (const k of Object.keys(SCREENS)) delete SCREENS[k];
    },
  };
}
