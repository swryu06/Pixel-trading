// 🏢 v193 3D 사무실: office.js 의 Office 상태(자리·걷기·일·회의·말풍선)를 매 프레임 읽어 아이소메트릭 3D 로 그림.
//  상태·누르기 동작은 모두 Office 그대로 (이 파일은 그리기만). three.js 는 켤 때만 불러옴 (못 켜면 예전 픽셀 사무실).
//  절전·숨은 탭·다른 탭이면 그리기를 멈춤 (절전은 rAF 자체가 멈춤 · office.js).
//  그림·모델은 모두 이 파일의 코드로 만든 오리지널입니다.
import { W, H, AGENTS, CN_STAFF, cnTagText, layout, nameOf, AWAY, mkNet, netPath } from './office.js';
import { makeFx } from './fx3d.js'; // 🏆 v226.13 3D 결과 연출
import { carryTag, carryPaperOn } from './carry.js'; // 📄 v226.18 보고서 들고 가기
import { lmBoard3, lmVisitor3 } from './labmemo3d.js'; // 📌 v228.125 연구소 메모 코르크 판 · 🔬 은호
import { RVB, rvView, mkBoard, drawBoard, memoHeld } from './rvroom.js'; // 📚 v228.41 복기·매도실 화이트보드 · 수칙 메모
import { mkLife, lifeTick, lifeWant, lifeDrop, lifeOut, LIFE_FAST, mkCat, catTick, catStep, catMeow, catPetOk, CAT, RUSH, meetRise, lifeRecall, rushOn, rushMul, bangOn, rushStart, cupHeld, cupSpot, rushWait } from './life3d.js'; // 🚶🐈 v228.18 사무실 생활 · 🏃 v228.38 회의면 뛰어감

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
//  📱 v228.71 prev = 지난 그림의 자리 { k: { left, top } } → 겹친 두 이름표의 위·아래(왼·오른) 순서를 지난번 그대로 (순서가 프레임마다 뒤집혀 흔들리지 않게)
export function pillLayout(items, bw, bh, { gap = 2, pad = 3, iter = 40, up = 0.75, prev = null } = {}) {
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
      const pa = prev?.[a.k], pb = prev?.[b.k];
      if (oy <= ox) { const d = oy + 0.5, s = (pa && pb && Math.abs(pa.top - pb.top) > 0.5 ? pa.top < pb.top : a.top < b.top || (a.top === b.top && i < j)) ? -1 : 1; a.top += s * d * (s < 0 ? up : 1 - up); b.top -= s * d * (s < 0 ? 1 - up : up); } // 위쪽 것을 더 올림 (아래 사람 머리를 덜 가림)
      else { const d = ox / 2 + 0.25, s = (pa && pb && Math.abs(pa.left - pb.left) > 0.5 ? pa.left < pb.left : a.left < b.left || (a.left === b.left && i < j)) ? -1 : 1; a.left += s * d; b.left -= s * d; }
    }
    r.forEach(clamp);
    if (!moved) break;
  }
  return r;
}
export const overlaps = (a, b) => a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;
// 📱 v228.71 이름표 흔들림 막기 (hysteresis): 새 자리가 지난 자리에서 eps px 안이면 지난 자리 그대로 둠
//  (단, 그대로 두면 다른 이름표와 겹치는 것은 새 자리로) · lay = pillLayout 결과 · prev = { k: { left, top } }
export function tagSettle(lay, prev = {}, eps = 1.5) {
  const out = lay.map(b => { const p = prev?.[b.k]; return p && Math.abs(p.left - b.left) < eps && Math.abs(p.top - b.top) < eps ? { ...b, left: p.left, top: p.top, kept: true } : { ...b, kept: false }; });
  for (let n = 0; n < 4; n++) {
    let ch = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[i]; if (!a.kept) continue;
      if (out.some((o, j) => j !== i && overlaps(a, o))) { const b = lay[i]; out[i] = { ...b, kept: false }; ch = true; }
    }
    if (!ch) break;
  }
  return out;
}
// 📱 v228.71 말풍선이 덮는 이름표: tags [{ k, left, top, w, h }] · bubbles [{ k, left, top, w, h }] → Set(k)
//  말하는 사람 자기 이름표는 빼고 · min px 넘게 겹칠 때만 (가장자리 스침은 그대로)
export function tagsUnder(tags, bubbles, min = 2) {
  const hit = new Set();
  for (const t of tags) for (const b of bubbles) {
    if (!b || b.k === t.k) continue;
    const ox = Math.min(t.left + t.w, b.left + b.w) - Math.max(t.left, b.left), oy = Math.min(t.top + t.h, b.top + b.h) - Math.max(t.top, b.top);
    if (ox > min && oy > min) { hit.add(t.k); break; }
  }
  return hit;
}
// 📱 v228.71 이름 옆 🟢🟡🔴 뜻 (누르면 안 보이는 아이폰용 aria-label · title)
export const LIGHT_TIP = Object.freeze({
  DESK: Object.freeze({ g: '유진 전담 데스크: 작동 중', y: '유진 전담 데스크: 쉼·준비 중 (그림자만이거나 새 매수 쉬는 중)', r: '유진 전담 데스크: 멈춤 (근무 시작 전 · 데스크 꺼짐 · 오래 안 돎)' }),
  WATCH: Object.freeze({ g: '지훈 보유 감시: 보유 코인 가격 감시 중', y: '지훈 보유 감시: 보유 코인 없음 (또는 보기만 창)', r: '지훈 보유 감시: 멈춤 (근무 시작 전이거나 보유 코인 가격이 30초 넘게 안 들어옴)' }),
});
export const lightTip = (k, c) => LIGHT_TIP[k]?.[c] || (c === 'r' ? '빨간 불: 멈춤' : c === 'y' ? '노란 불: 쉼·준비 중' : c === 'g' ? '초록 불: 작동 중' : '');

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
  BGRD: { hair: '#8d96a8', shirt: '#4b4a9c', cap: '#f08a3a' }, // 🛡 v228.279 도윤 (블리츠가드)
  ACE: { hair: '#1e1c1b', shirt: '#2c2f38', suit: true, pants: '#25272e' },
  CHIEF: { hair: '#4b3426', shirt: '#9a9b9f', bun: true },
  DESK: { hair: '#5a3424', shirt: '#2e3e6e', phones: '#9be05a' }, // 🎯 v212 유진 (헤드셋)
};
// 책상 모양 (모니터 수 · 폭은 논리 wide 에서)
const MONS = { SIM: 3, BLITZ: 3, WATCH: 2, TAPE: 2 };
// 회의 테이블 가운데 (회의 자리는 이쪽을 봄)
const MEET_C = [180, 92], SELL_C = [256, 419];
// 방·팀 이름 (바닥 위치)
export const ZONES = [['퀀트·서버실', 80, 133], ['회의실', 232, 133], ['대표실', 340, 133], ['분석팀', 212, 292], ['리서치팀', 336, 292], ['트레이딩팀', 150, 386], ['리스크팀', 334, 448], ['복기·매도실', 17, 337]]; // 방 앞쪽 모서리 (이름표와 덜 겹침)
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
// s: 실제 그림판 크기 배율 (그리는 좌표는 w×h 그대로 · 📱 폰 GPU 메모리 아끼기)
function canvasTex(w, h, draw, s = 1) { const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s); const g = c.getContext('2d'); if (s !== 1) g.scale(s, s); draw(g, c); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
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
// 🖥 직무별 화면 (폰 폭에서도 모양으로 알아보게 굵고 단순하게) · 그리는 좌표 320×200 (실제 256×160) · 한 번만 그리고 안 바꿈
function jobTex(kind, seed = 1) {
  return canvasTex(320, 200, g => {
    const r = rnd(seed * 131 + kind.length * 17);
    const bg = kind === 'approve' || kind === 'audit' || kind === 'board' ? '#f5f1e8' : '#121c24';
    g.fillStyle = bg; g.fillRect(0, 0, 320, 200);
    const light = bg !== '#121c24';
    const head = (txt, col) => { g.fillStyle = col; g.fillRect(0, 0, 320, 34); g.fillStyle = '#ffffff'; g.font = 'bold 24px sans-serif'; g.textBaseline = 'middle'; g.fillText(txt, 10, 18); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 'chart' || kind === 'scalp') {
      head(kind === 'chart' ? '차트 · 15분' : 'SCALP · 1분', kind === 'chart' ? '#3f73c7' : '#7a3fc7');
      drawCandles(g, 8, 44, 304, 148, candles(kind === 'chart' ? 22 : 30, seed), true);
      if (kind === 'scalp') { g.strokeStyle = '#ffb020'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(8, 90 + (seed % 3) * 20); g.lineTo(312, 90 + (seed % 3) * 20); g.stroke(); g.setLineDash([]); }
    } else if (kind === 'news') {
      head('속보 NEWS', '#d23a32');
      for (let i = 0; i < 5; i++) { const y = 46 + i * 30; g.fillStyle = i === 0 ? '#ff5b4f' : '#e9eef2'; g.fillRect(12, y + 6, 12, 12); g.fillStyle = i === 0 ? '#ffd6d2' : '#7f93a1'; g.fillRect(34, y + 4, 140 + r() * 130, 8); g.fillStyle = '#4b5d6a'; g.fillRect(34, y + 16, 80 + r() * 100, 6); }
    } else if (kind === 'gauge') {
      head('공포 · 탐욕', '#7754b5');
      const cx = 160, cy = 172, R = 112;
      const segs = ['#d24c3c', '#f08a3a', '#f0c84a', '#9acb4f', '#2fbf71'];
      segs.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 30; g.beginPath(); g.arc(cx, cy, R, Math.PI + i * Math.PI / 5 + 0.03, Math.PI + (i + 1) * Math.PI / 5 - 0.03); g.stroke(); });
      const a = Math.PI + (0.62 + (seed % 3) * 0.08) * Math.PI; g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill();
    } else if (kind === 'flow') {
      head('돈 흐름 IN/OUT', '#c4505a');
      for (let i = 0; i < 7; i++) { const v = (r() - 0.35) * 2, h = Math.abs(v) * 56, x = 18 + i * 42; g.fillStyle = v >= 0 ? '#2fbf71' : '#d24c3c'; g.fillRect(x, v >= 0 ? 116 - h : 116, 28, h); }
      g.fillStyle = '#5a6c78'; g.fillRect(10, 115, 300, 2);
      g.fillStyle = '#2fbf71'; g.beginPath(); g.moveTo(262, 52); g.lineTo(300, 52); g.lineTo(281, 40); g.fill(); g.fillRect(274, 52, 14, 18);
    } else if (kind === 'deriv') {
      head('펀딩 · 미결제', '#e07a2a');
      g.font = 'bold 20px sans-serif'; g.textBaseline = 'middle';
      for (let i = 0; i < 5; i++) { const y = 54 + i * 29; g.fillStyle = i % 2 ? '#18252f' : '#1f303c'; g.fillRect(8, y - 13, 304, 27); g.fillStyle = '#c9d4dc'; g.fillRect(16, y - 4, 56, 8); const f = (r() - 0.45) * 0.08; g.fillStyle = f >= 0 ? '#2fbf71' : '#ff6b5b'; g.fillText((f >= 0 ? '+' : '') + f.toFixed(3) + '%', 92, y); g.fillStyle = '#f0c84a'; g.fillRect(210, y - 6, 20 + r() * 80, 12); }
    } else if (kind === 'sim') {
      head('백테스트 시뮬', '#2f8a4f');
      g.strokeStyle = '#2a3a46'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(10, 50 + i * 34); g.lineTo(310, 50 + i * 34); g.stroke(); }
      for (let j = 0; j < 6; j++) { g.strokeStyle = j === 0 ? '#2fbf71' : `rgba(150,180,200,${0.35 + j * 0.05})`; g.lineWidth = j === 0 ? 5 : 2; g.beginPath(); let v = 150; for (let i = 0; i <= 30; i++) { v -= (r() - 0.42 + (j === 0 ? 0.1 : 0)) * 12; v = Math.max(46, Math.min(190, v)); const x = 10 + i * 10; i ? g.lineTo(x, v) : g.moveTo(x, v); } g.stroke(); }
    } else if (kind === 'book') {
      head('호가 · 체결', '#2f9f9a');
      for (let i = 0; i < 8; i++) { const y = 40 + i * 20, ask = i < 4, w = 30 + r() * 120; g.fillStyle = ask ? 'rgba(210,76,60,.85)' : 'rgba(47,159,154,.9)'; g.fillRect(ask ? 160 : 160 - w, y, w, 16); g.fillStyle = '#c9d4dc'; g.fillRect(ask ? 16 : 250, y + 4, 50, 8); }
      g.fillStyle = '#ffffff'; g.fillRect(150, 38, 4, 162);
    } else if (kind === 'watch') {
      head('보유 감시', '#4e9c5a');
      g.font = 'bold 22px sans-serif'; g.textBaseline = 'middle';
      for (let i = 0; i < 3; i++) { const y = 62 + i * 46, p = [2.4, -0.8, 1.1][i]; g.fillStyle = '#1f303c'; g.fillRect(8, y - 18, 304, 38); g.fillStyle = '#c9d4dc'; g.fillRect(18, y - 5, 60, 10); g.fillStyle = p >= 0 ? '#2fbf71' : '#ff6b5b'; g.fillText((p >= 0 ? '+' : '') + p.toFixed(1) + '%', 96, y); g.strokeStyle = '#ff6b5b'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(200, y + 12); g.lineTo(304, y + 12); g.stroke(); g.setLineDash([]); g.strokeStyle = '#9fd9ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(200, y + 4); for (let k = 1; k <= 8; k++) g.lineTo(200 + k * 13, y + 4 - (r() - 0.5) * 18 - (p > 0 ? k * 1.2 : 0)); g.stroke(); }
    } else if (kind === 'audit') {
      head('감사 체크', '#8b5e3c');
      g.font = 'bold 28px sans-serif'; g.textBaseline = 'middle';
      for (let i = 0; i < 5; i++) { const y = 54 + i * 29, ok = i !== 2 && i !== 4 ? true : i === 4 ? (seed % 2 === 0) : false; g.fillStyle = ok ? '#2a9d55' : '#d23a32'; g.fillText(ok ? '✓' : '✗', 14, y); g.fillStyle = '#5b544c'; g.fillRect(52, y - 5, 120 + r() * 120, 10); }
    } else if (kind === 'board') {
      head('할 일 보드', '#6f7480');
      const cols = ['#f0c84a', '#9fd3e8', '#b9e3a8'];
      for (let c = 0; c < 3; c++) { g.fillStyle = '#e4ddd0'; g.fillRect(10 + c * 102, 42, 96, 152); for (let i = 0; i < 3 - (c === 2 ? 1 : 0); i++) { g.fillStyle = cols[c]; g.fillRect(16 + c * 102, 50 + i * 46, 84, 38); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(22 + c * 102, 60 + i * 46, 60, 6); g.fillRect(22 + c * 102, 72 + i * 46, 40, 6); } }
    } else if (kind === 'approve') {
      head('결재 · 보고서', '#2c2f38');
      g.fillStyle = '#5b544c'; for (let i = 0; i < 5; i++) g.fillRect(16, 50 + i * 22, 150 + r() * 120, 9);
      g.strokeStyle = '#d23a32'; g.lineWidth = 6; g.beginPath(); g.arc(250, 156, 34, 0, 7); g.stroke();
      g.fillStyle = '#d23a32'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('승인', 250, 157); g.textAlign = 'left';
    } else if (kind === 'risk') {
      head('RISK', ['#d24a3e', '#7d8450', '#5f6b7b'][seed % 3]);
      const cx = 160, cy = 180, R = 100, v = [0.82, 0.5, 0.22][seed % 3];
      g.strokeStyle = '#26343e'; g.lineWidth = 34; g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke();
      g.strokeStyle = v > 0.66 ? '#ff5b4f' : v > 0.33 ? '#f0c84a' : '#2fbf71'; g.beginPath(); g.arc(cx, cy, R, Math.PI, Math.PI * (1 + v)); g.stroke();
    } else if (kind === 'risk3') {
      head('리스크팀 · 위험도', '#5f6b7b');
      [['공격', 0.82], ['중립', 0.5], ['보수', 0.22]].forEach(([n, v], i) => { const cx = 56 + i * 104, cy = 150, R = 40; g.strokeStyle = '#26343e'; g.lineWidth = 16; g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke(); g.strokeStyle = v > 0.66 ? '#ff5b4f' : v > 0.33 ? '#f0c84a' : '#2fbf71'; g.beginPath(); g.arc(cx, cy, R, Math.PI, Math.PI * (1 + v)); g.stroke(); g.fillStyle = '#e9eef2'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, cx, cy + 26); g.textAlign = 'left'; });
    } else if (kind === 'ceo') {
      head('오늘 요약 · 대표', '#2c2f38');
      g.fillStyle = '#2fbf71'; g.font = 'bold 46px sans-serif'; g.textBaseline = 'middle'; g.fillText('+1.8%', 14, 72);
      g.strokeStyle = '#2fbf71'; g.lineWidth = 5; g.beginPath(); let v = 180; for (let i = 0; i <= 20; i++) { v -= (r() - 0.38) * 12; v = Math.max(110, Math.min(192, v)); const x = 14 + i * 14.5; i ? g.lineTo(x, v) : g.moveTo(x, v); } g.stroke();
      g.fillStyle = '#e9eef2'; g.font = 'bold 22px sans-serif'; g.fillText('결재 3 · 승인 2', 180, 60); g.fillStyle = '#f0c84a'; g.fillText('보유 2', 180, 92);
    } else if (kind === 'ticker') {
      head('MARKET · 실시간', '#1d6b8a');
      g.font = 'bold 22px sans-serif'; g.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) { const x = 10 + (i % 4) * 77, y = 44 + Math.floor(i / 4) * 52, p = (r() - 0.45) * 9; g.fillStyle = p >= 0 ? `rgba(47,191,113,${0.35 + Math.min(0.6, p / 8)})` : `rgba(210,76,60,${0.35 + Math.min(0.6, -p / 8)})`; g.fillRect(x, y, 72, 46); g.fillStyle = '#ffffff'; g.fillText((p >= 0 ? '+' : '') + p.toFixed(1), x + 8, y + 24); }
    }
    g.fillStyle = light ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; g.fillRect(0, 196, 320, 4);
  }, 0.8); // 📱 실제 256×160 (화면이 작게 보여 충분 · 직무 화면 수십 장이라 GPU 메모리 아낌)
}
const jobMat = (kind, seed = 1) => {
  const key = 'job:' + kind + seed;
  if (!SCREENS[key]) SCREENS[key] = jobTex(kind, seed);
  return new T.MeshStandardMaterial({ map: SCREENS[key], emissive: '#ffffff', emissiveMap: SCREENS[key], emissiveIntensity: 0.6, roughness: 0.3 });
};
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
//  🚶 v228.18 앉기·일어나기: sit 을 부드럽게 (smoothstep) · 중간에 몸을 앞으로 숙였다 폄 · 걸을 때 몸이 살짝 좌우로 흔들림
//  crouch 0~1: 쪼그려 앉아 고양이 쓰다듬기 · look: 머리 돌림 [좌우, 위아래] · reach: 한 팔을 앞으로 (s: 어느 팔 · 0~1)
export const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function pose(c, { sit, walkAmt, ph, type, talk, t, seed, crouch = 0, look = null, reach = null, nod = 0, run = 0, hold = 0 }) {
  const e = ease(sit), tr = Math.sin(Math.PI * e) * (walkAmt < 0.5 ? 1 : 0), sw = Math.sin(ph) * walkAmt;
  for (const L of c.legs) {
    const swing = sw * L.s * (0.6 + 0.35 * run); // 🏃 뛰면 다리를 크게
    L.hip.rotation.x = -Math.PI / 2 * e + swing * (1 - e) - crouch * 1.25 * (1 - e);
    L.knee.rotation.x = Math.PI / 2 * e + Math.max(0, -swing) * 0.9 * (1 - e) + crouch * 2.1 * (1 - e);
    L.shin.scale.y = 1 + 1.4 * e; L.shin.position.y = -0.08 - 0.17 * e;
    L.foot.position.y = -0.21 - 0.33 * e;
  }
  for (const A of c.arms) {
    let sh = -sw * A.s * (0.55 + 0.5 * run) * (1 - e), el = -0.15 * (1 - e) - Math.abs(sw) * 0.25 - 0.85 * run; // 🏃 뛰면 팔을 굽혀 크게 흔듦
    if (e > 0.5) { sh = -0.62; el = -0.72; } else if (tr > 0.05) { sh = -0.5 * tr; el = -0.5 * tr; } // 일어날 때 손으로 짚음
    if (type) { sh = -0.78 + Math.sin(t * 0.022 + A.s * 1.7 + seed) * 0.07; el = -0.85 + Math.sin(t * 0.03 + A.s) * 0.08; }
    else if (talk && e > 0.5 && A.s > 0) { sh = -0.9 + Math.sin(t * 0.006) * 0.25; el = -0.9; }
    else if (talk && e < 0.2 && A.s > 0) { sh = -0.55 + Math.sin(t * 0.005) * 0.2; el = -0.8; } // 서서 말할 때 손짓
    if (crouch > 0.05) { sh = sh * (1 - crouch) - 0.75 * crouch; el = el * (1 - crouch) - 0.35 * crouch; }
    if (hold > 0 && A.s > 0) { sh += (-0.35 - sh) * hold; el += (-1.05 - el) * hold; } // ☕ 컵 든 손
    A.sh.rotation.x = sh; A.el.rotation.x = el; A.sh.rotation.z = A.s * 0.1;
  }
  if (reach && reach.amt > 0) { const A = c.arms.find(a => a.s === reach.s) || c.arms[0], k = reach.amt; A.sh.rotation.x += (-1.15 + Math.sin(t * 0.009) * 0.22 - A.sh.rotation.x) * k; A.el.rotation.x += (-0.25 - A.el.rotation.x) * k; A.sh.rotation.z = A.s * (0.1 + 0.15 * k); }
  c.body.position.y = (walkAmt > 0.1 ? Math.abs(Math.sin(ph)) * (0.06 + 0.05 * run) * walkAmt : Math.sin(t * 0.0021 + seed) * 0.012) - 0.05 * tr - 0.25 * crouch;
  c.body.rotation.x = 0.3 * tr + 0.32 * crouch + (0.05 + 0.17 * run) * walkAmt; c.body.rotation.z = Math.sin(ph) * 0.045 * walkAmt; // 🏃 뛰면 몸을 앞으로 숙임
  c.head.rotation.x = type ? 0.12 + Math.sin(t * 0.004 + seed) * 0.03 : talk ? Math.sin(t * 0.012) * 0.08 : Math.sin(t * 0.0013 + seed) * 0.04;
  c.head.rotation.y = type ? 0 : Math.sin(t * 0.0007 + seed * 3) * 0.18;
  if (nod) c.head.rotation.x += Math.sin(t * 0.007 + seed) * 0.1 * nod;
  if (look) { c.head.rotation.y = look[0]; c.head.rotation.x = look[1] + Math.sin(t * 0.004) * 0.03; }
  c.mouth.scale.y = talk ? 1 + (Math.sin(t * 0.03) > 0 ? 1.2 : 0) : 1;
  const blink = ((t + seed * 997) % 4200) < 120;
  for (const e2 of c.eyes) e2.scale.y = blink ? 0.15 : 1.15;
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
// 🐈 고양이 (오리지널 · 주황 줄무늬 없는 단순한 몸) · 다리 넷 · 꼬리는 뿌리에서 돌림 · 눈은 감을 수 있음
function cat() {
  const g = new T.Group(), body = new T.Group(), cm = M('#e59a4f', { r: 0.8 }), wm = M('#f7ead8', { r: 0.85 }); g.add(body);
  const b = sphere(0.2, cm); b.scale.set(1, 0.85, 1.4); at(b, 0, 0.27, 0); body.add(b);
  const bl = sphere(0.15, wm, false); bl.scale.set(0.95, 0.7, 1.3); at(bl, 0, 0.2, 0.03); body.add(bl);
  const head = new T.Group(); at(head, 0, 0.45, 0.27); body.add(head);
  head.add(sphere(0.16, cm));
  const mz = sphere(0.075, wm, false); mz.scale.set(1.2, 0.8, 0.8); at(mz, 0, -0.05, 0.12); head.add(mz);
  head.add(at(sphere(0.022, M('#e58a8a'), false), 0, -0.01, 0.17));
  const eyes = [];
  for (const s of [-1, 1]) {
    head.add(at(mesh(new T.ConeGeometry(0.06, 0.12, 4), cm), s * 0.09, 0.15, -0.02));
    const e = sphere(0.026, M('#222'), false); at(e, s * 0.065, 0.025, 0.14); head.add(e); eyes.push(e);
  }
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const lg = new T.Group(); at(lg, sx * 0.1, 0.2, sz * 0.17); body.add(lg);
    const m = cyl(0.045, 0.04, 0.2, cm, 8); m.position.y = -0.1; lg.add(m);
    legs.push({ g: lg, s: sx * sz, front: sz > 0 });
  }
  const tail = new T.Group(); at(tail, 0, 0.3, -0.27); body.add(tail);
  const tm = capsule(0.035, 0.3, cm); tm.position.y = 0.17; tail.add(tm);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.geometry.parameters?.radius > 0.05 || o.geometry.parameters?.radiusTop > 0.03; });
  return { g, body, head, legs, tail, eyes };
}
// 고양이 자세 (매 프레임) · st: life3d.js 의 상태 · walk 위상 ph · 야옹 나이 meow(ms, 없으면 -1)
const CAT_L = [0, 0, 0, 0]; // 다리 각도 (매 프레임 새 배열 안 만듦)
function catPose(K, st, { t, ph, moving, meow = -1, run = false }) {
  const { body, head, legs, tail, eyes } = K;
  let by = 0, bx = 0, bz = 0, hx = 0, hz = 0, tx = -0.95, tz = Math.sin(t * 0.004) * 0.3, eye = 1, sc = 1;
  const L = CAT_L; L.fill(0);
  if (moving) {
    const f = run ? 1.6 : 1;
    legs.forEach((l, i) => { L[i] = Math.sin(ph + (l.front ? 0 : Math.PI) + (l.s > 0 ? Math.PI : 0)) * 0.55 * f; });
    by = Math.abs(Math.sin(ph * 2)) * 0.025 * f; tx = run ? -0.35 : st === 'follow' ? -0.3 : -0.85; tz = Math.sin(ph) * 0.2; sc = run ? 1.3 : 1;
  } else if (st === 'sit' || st === 'groom' || st === 'purr' || st === 'window') {
    bx = -0.42; by = -0.02; legs.forEach((l, i) => { L[i] = l.front ? 0.42 : -1.4; });
    tx = -1.95; tz = 0.5 + Math.sin(t * 0.003) * 0.15;
    if (st === 'groom') { hx = 0.55 + Math.sin(t * 0.014) * 0.15; L[0] = -0.6 + Math.sin(t * 0.014) * 0.2; eye = 0.4; }
    if (st === 'purr') { tx = -0.3; tz = Math.sin(t * 0.03) * 0.06; by += Math.abs(Math.sin(t * 0.016)) * 0.03; hx = -0.25; eye = 0.25; hz = Math.sin(t * 0.004) * 0.15; }
  } else if (st === 'sleep' || st === 'loaf' || st === 'ace') {
    by = -0.1; legs.forEach((l, i) => { L[i] = l.front ? -1.45 : 1.45; });
    tx = -1.75; tz = 1.1; sc = 1;
    if (st === 'sleep') { hx = 0.3; eye = 0.12; body.scale.y = 1 + Math.sin(t * 0.0025) * 0.035; } else { hz = Math.sin(t * 0.0013) * 0.25; tz = 1.1 + Math.sin(t * 0.005) * 0.25; }
  } else if (st === 'rub') {
    bz = Math.sin(t * 0.004) * 0.18; tx = -0.25; tz = Math.sin(t * 0.008) * 0.15; hz = bz * 1.4; eye = 0.4;
    legs.forEach((l, i) => { L[i] = Math.sin(t * 0.008 + i * 1.6) * 0.25; });
  }
  if (st !== 'sleep') body.scale.y = 1;
  if (meow >= 0 && meow < 1200) { const k = 1 - meow / 1200; by += Math.abs(Math.sin(meow * 0.012)) * 0.12 * k; hx = -0.45 * k + hx * (1 - k); eye = Math.max(eye, k); }
  body.position.y = by; body.rotation.x = bx; body.rotation.z = bz;
  head.rotation.x = hx - bx * 0.6; head.rotation.z = hz;
  legs.forEach((l, i) => { l.g.rotation.x = L[i]; });
  tail.rotation.x = tx; tail.rotation.z = tz; tail.scale.set(sc, 1, sc);
  for (const e of eyes) e.scale.y = eye;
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
const DIRV = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1], cam: [Math.SQRT1_2, Math.SQRT1_2] };
const ROT = { '-z': 0, '+x': -Math.PI / 2, '+z': Math.PI, '-x': Math.PI / 2, cam: Math.PI * 1.25 }; // cam: 사람이 카메라(폰 화면)를 봄
// 책상 [x, z, 사람이 보는 쪽, 책상 모양] → 사람은 책상에서 0.78(+깊은 책상이면 더) 떨어진 의자 (책상을 봄)
// 🖥 v-preview 새 배치: 뒤 벽 큰 차트 화면 앞에 분석 책상 3줄 (모두 차트를 봄 · 직무 화면은 카메라 쪽으로 살짝 돌림)
//  오른쪽 뒤 회의실 1 (토론팀) · 오른쪽 가운데 회의실 2 (리스크팀) · 오른쪽 앞 트레이딩룸 (유진) · 왼쪽 앞 대표실 (승우·수빈 마주 앉음)
const JOB = { tilt: 0.38, off: 0.3 };
export const SEAT3 = {
  // 1줄 (차트 바로 앞): 기찬 뉴스 · 민재 차트 · 영민 심리
  NOVA: [-10.0, -6.2, '-z', { job: 'news', w: 2.2 }], TARO: [-4.4, -6.2, '-z', { job: 'chart', w: 2.2, mons: 2 }], VIBE: [1.2, -6.2, '-z', { job: 'gauge', w: 2.2 }],
  // 2줄: 재윤 돈 흐름 · 헌재 파생 · 시완 시뮬
  DIANA: [-10.0, -1.5, '-z', { job: 'flow', w: 2.2, mons: 2 }], LEVI: [-4.4, -1.5, '-z', { job: 'deriv', w: 2.2 }], SIM: [1.2, -1.5, '-z', { job: 'sim', w: 2.2, mons: 2 }],
  // 3줄: 하준 체결·호가 · 지훈 보유 감시 (왼쪽 칸은 작은 회의 탁자)
  TAPE: [-4.4, 3.0, '-z', { job: 'book', w: 2.2, mons: 2 }], WATCH: [1.2, 3.0, '-z', { job: 'watch', w: 2.2, mons: 2 }],
  BGRD: [-1.6, 3.0, '-z', { job: 'book', w: 1.7 }], // 🛡 v228.279 블리츠가드 도윤 (하준·지훈 사이)
  // 회의실 1 (토론팀): 책상 없이 탁자 의자가 자리
  BULL: [8.68, -6.38, 'room'], BEAR: [10.52, -8.22, 'room'],
  // 회의실 2 (리스크팀)
  //  다섯 자리 (조금 큰 원탁) · 화면에서 앞줄 셋(태오·지훈 자리·민호)과 뒷줄 둘(서진·다인)이 엇갈려 서로 안 가림
  AGGR: [8.89, 1.33, 'room2'], CONS: [10.73, -0.51, 'room2'], NEUT: [8.26, -0.3, 'room2'],
  // 🔍 감사관 다인: 리스크팀 탁자 뒤 (벽 리스크 화면 쪽 · 카메라 쪽을 보며 감사 계획을 보여 줌 · 리스크팀이 검토)
  INSP: [9.1, -1.14, 'room2'],
  // 🎯 트레이딩룸 (오른쪽 앞 · 옛 대표실): 유진 · 둥근 모니터 6대
  DESK: [10.4, 7.35, '-z', { trade: true, w: 3.0, d: 1.0 }],
  // 👔 대표실 (왼쪽 앞): 승우는 대표 책상에서 문 쪽(+x · 카메라 쪽)을 봄 · 수빈은 맞은편 자기 책상(할 일 보드 화면)에서 승우 쪽(-x)을 봄 → 둘이 마주 앉음
  ACE: [-10.6, 7.7, '+x', { exec: true, w: 2.3, d: 1.05 }], CHIEF: [-8.6, 7.65, '-x', { job: 'board', w: 1.3, tilt: -0.38, off: -0.2 }],
};
const PILL_OFF3 = { DESK: [-0.95, -0.2, 0.35], AGGR: [-1.35, -0.5, 1.35], CONS: [1.35, -0.5, -1.35], NEUT: [-0.55, 0, 0.55], INSP: [0.75, 0.1, -0.75], ACE: [-0.45, 0.1, 0.45], CHIEF: [0.55, 0.15, -0.55] }, NO_OFF = [0, 0, 0]; // 자리에 앉아 있을 때 이름표 기준점 옮김 [x, y, z]
export const GONE3 = new Set(['ZEN', 'BLITZ']); // 🧹 미리보기: 도현·성안은 회사에서 빠짐 (3D 에 안 그림)
const seatBack = o => 0.78 + Math.max(0, ((o?.d || 0.85) - 0.85) / 2);
const DEB_T = [9.6, -7.3], SELL_T = [9.6, 0.2];
// 탁자 둘레 자리를 45° 돌림 → 위에서 비스듬히 볼 때 세 사람이 화면 가로로 갈라져 이름표가 안 겹침
const DEB = { BULL: [8.68, -6.38], BEAR: [10.52, -8.22] };
export const MEET3 = { BULL: DEB.BULL, BEAR: DEB.BEAR, INSP: [10.52, -6.38] };
// 📚 v228.41 복기·매도실 (왼쪽 가운데 · 3줄 왼쪽 빈 칸 · 옛 작은 회의 탁자 자리): 긴 탁자 · 의자 6 (위 3 · 아래 3) · 서쪽 벽 화이트보드 · 문은 남쪽 동쪽 끝
//  매도 회의(지훈·태오·서진·민호)와 단체 복기는 여기 · 매수 회의(토론방)와 따로 열림
export const RVR = [-12.7, 1.5, -6.1, 4.35, 5.05, 1.1], RV_T = [-9.35, 2.92], RV_TW = [2.9, 0.8];
export const RV_SEATS = [[-10.3, 1.98], [-9.35, 1.98], [-8.4, 1.98], [-10.3, 3.86], [-9.35, 3.86], [-8.4, 3.86]]; // 위 3 (카메라를 봄) · 아래 3
export const RV_BOARD = [-12.6, 2.92]; // 화이트보드 (서쪽 벽 안쪽 · 동쪽을 봄)
export const SELL3 = { WATCH: RV_SEATS[1], AGGR: RV_SEATS[0], CONS: RV_SEATS[2], NEUT: RV_SEATS[4] };
export const MEMO3 = [[-11.75, 2.27], [-11.75, 2.92], [-11.75, 3.57], [-10.3, 2.27], [-9.35, 2.27], [-10.3, 3.57]]; // ✅ 수칙 메모 받는 곳 (화이트보드 앞에 서서)
const R2_CHAIRS = [[10.55, 1.15], SEAT3.AGGR.slice(0, 2), SEAT3.CONS.slice(0, 2), SEAT3.NEUT.slice(0, 2)]; // 리스크팀 원탁 의자 (지훈 빈 자리 포함 · 그대로)
const ROUTE3 = {
  meet: { INSP: [[8.9, -2.1], [6.9, -2.0], [6.9, -3.75], [6.9, -5.3], [10.52, -5.3]] }, // 리스크방 → 문 → 토론방
};
const face = (x, z, [cx, cz]) => Math.atan2(cx - x, cz - z);
export function seatSpot(k) {
  const s = SEAT3[k]; if (!s) return null;
  if (s[2] === 'room' || s[2] === 'room2') return { x: s[0], z: s[1], yaw: face(s[0], s[1], s[2] === 'room' ? DEB_T : SELL_T), desk: false };
  const [dx, dz] = DIRV[s[2]], bk = seatBack(s[3]);
  return { x: s[0] - dx * bk, z: s[1] - dz * bk, yaw: Math.atan2(dx, dz), desk: true };
}
// 🚶 길 그물: 뒤 통로 z −7.5 · 줄 사이 z −3.75 · 0.6 · 4.7 · 앞 통로 z 6.4 · 왼쪽 x −13.2 · 방 앞 복도 x 4.4 · 회의실 문 앞 (6.9, −3.6)
// 🚶 왼쪽 앞은 대표실이 됨 → A4 없앰 · 3줄 통로 가운데 G · 대표실 문 앞 FL
// 🚶 v228.45 복기·매도실 뒤로 안 다님: 왼쪽 통로 A2–A3 (방 서쪽 벽과 0.5 틈) 없앰 · 2줄 뒤 통로 z 1.1 → 0.6 (방 북쪽 유리에서 0.9)
//  방 동쪽 N2(−5.7, 0.6) → G 로 내려가 문 앞 RD 로 (방 뒤·서쪽 틈은 아무도 안 지남)
const ROW2Z = 0.6;
const NET3 = mkNet({
  A0: [-13.2, -7.5], A1: [-13.2, -3.75], A2: [-13.2, ROW2Z], N2: [-5.7, ROW2Z], G: [-5.7, 4.7], FL: [-5.7, 6.4],
  B4: [4.4, -7.5], M1: [4.4, -3.75], M2: [4.4, ROW2Z], M3: [4.4, 4.7], F: [4.4, 6.4], D1: [6.9, -3.75],
  W0: [-0.2, 6.4], CF: [-3.6, 6.4], RD: [-7.1, 4.7], // 📚 RD: 복기·매도실 문 앞
}, [['A0', 'A1'], ['A1', 'A2'], ['A0', 'B4'], ['B4', 'M1'], ['M1', 'M2'], ['M2', 'M3'], ['M3', 'F'], ['A1', 'M1'], ['A2', 'N2'], ['N2', 'M2'], ['N2', 'G'], ['RD', 'G'], ['G', 'M3'], ['G', 'FL'], ['M1', 'D1'], ['FL', 'CF'], ['CF', 'W0'], ['W0', 'F']]);
const rowExit = (x, z) => [[[x, z]], x < -5 ? (z < -3 ? 'A1' : z < 2 ? 'N2' : 'G') : (z < -3 ? 'M1' : z < 2 ? 'M2' : 'M3')]; // 왼쪽 2·3줄은 방 동쪽 길목으로
const EXIT3 = {
  NOVA: rowExit(-10.0, -3.75), TARO: rowExit(-4.4, -3.75), VIBE: rowExit(1.2, -3.75),
  DIANA: rowExit(-10.0, ROW2Z), LEVI: rowExit(-4.4, ROW2Z), SIM: rowExit(1.2, ROW2Z),
  TAPE: [[[-4.4, 4.7]], 'G'], WATCH: rowExit(1.2, 4.7), BGRD: rowExit(-1.6, 4.7),
  BULL: [[[6.9, -5.3]], 'D1'], BEAR: [[[11.8, -8.22], [11.8, -5.6], [6.9, -5.3]], 'D1'],
  AGGR: [[[7.4, 1.5], [7.4, -0.4], [6.9, -2.0]], 'D1'], NEUT: [[[7.4, -0.3], [7.4, -1.0], [6.9, -2.0]], 'D1'], CONS: [[[11.1, -1.7], [9.0, -2.15], [6.9, -2.0]], 'D1'],
  DESK: [[[8.6, 8.2], [7.7, 6.7], [6.0, 6.7]], 'F'],
  ACE: [[[-11.6, 6.2], [-9.3, 6.2], [-7.4, 6.6], [-6.9, 6.6]], 'FL'], CHIEF: [[[-7.4, 7.0], [-6.9, 6.6]], 'FL'],
  INSP: [[[8.9, -2.1], [6.9, -2.0]], 'D1'],
};
export const WC3 = [-9.67, -FZ3];
// 🪴 화분 [x, z, 크기] — 걷는 길(왼쪽 통로 x −13.2 · 방 앞 복도 x 4.4)에서 비켜 놓음 (사람이 화분을 뚫고 지나가지 않게)
export const PLANTS3 = [[-13.1, -9.1, 1.25], [2.6, -9.3, 1.0], [3.3, -1.2, 0.75], [-5.9, 9.45, 0.9], [3.2, 3.9, 0.8], [-6.5, 1.85, 0.6]]; // 📚 v228.41 3줄 왼쪽 화분 둘 → 복기·매도실 구석 하나
const COOL3 = [-0.2, 9.25], RECEP3 = [-2.2, 9.31]; // 정수기 · 안내 데스크 (앞 가운데)
export const SPOT3 = { water: ['W0', [], [-0.2, 8.44], COOL3], coffee: ['CF', [[-2.9, 6.4]], [-2.9, 8.44], [-2.9, 9.31]], window: ['A0', [], [-13.2, -8.0], [-FX3, -8.0]], wc: ['A0', [[-9.67, -7.5]], [-9.67, -9.06], WC3] };
// 유리방: 회의실 1 · 회의실 2 · 대표실 [x0, z0, x1, z1, 문 위치, 문 폭] · 큰 차트 가운데 x
const R1 = [5.2, -FZ3, FX3, -4.5, 1.0, 1.4], R2 = [5.2, -2.8, FX3, 3.2, 1.0, 1.4], TRR = [7.0, 5.0, FX3, FZ3, 1.0, 1.4], CEOR = [-FX3, 5.4, -6.4, FZ3, 0.5, 1.4], TVX = -3.3;
export const GLASS3 = { R1, R2, TRR, CEOR, RVR }; // 📚 v228.41 유리방 목록 [x0, z0, x1, z1, 문 위치, 문 폭] (회의실 1 · 회의실 2 · 트레이딩룸 · 대표실 · 복기·매도실)
const awayMemo = new WeakMap();
function awaySpot(k, a) {
  const ex = EXIT3[k], s = seatSpot(k); if (!ex || !s) return null;
  const P = ([x, z]) => ({ x, z }), head = ex[0].map(P);
  if (a.spot === 'chat') {
    const ey = EXIT3[a.with], n = seatSpot(a.with); if (!ey || !n) return null;
    const st = nearNode(ex[0].at(-1), ex[1], ey[1]), way = unback([...head, ...(st === ey[1] ? [] : netPath(NET3, st, ey[1]).map(P)), ...ey[0].slice().reverse().map(P)]), l = way.at(-1) || s; // 같은 통로 점이면 문 밖까지 안 나감 · 🚶 v228.45 가까운 길목 · 되돌아가는 꺾임 뺌
    const dx = Math.sin(n.yaw), dz = Math.cos(n.yaw), side = sg => [n.x - dx * 0.15 + sg * dz * 0.8, n.z - dz * 0.15 - sg * dx * 0.8]; // 의자 옆 (뒤가 벽인 자리도 있어서 거의 옆)
    const A = side(1), B = side(-1), [x, z] = a.with === 'CHIEF' ? [n.x + 0.1, n.z - 0.8] : // 수빈 자리 · 문 쪽 옆에서 말 걺
       Math.hypot(A[0] - l.x, A[1] - l.z) <= Math.hypot(B[0] - l.x, B[1] - l.z) ? A : B; // 옆 사람 의자 옆 (온 쪽 · 앉은 사람을 뚫고 지나가지 않게)
    return { x, z, yaw: face(x, z, [n.x, n.z]), way };
  }
  const sp = SPOT3[a.spot]; if (!sp) return null;
  const [x, z] = sp[2];
  return { x, z, yaw: face(x, z, sp[3]), way: unback([...head, ...netPath(NET3, nearNode(ex[0].at(-1), ex[1], sp[0]), sp[0]).map(P), ...sp[1].map(P)]) };
}
// 🚶 v228.18 쉬는 시간 (life3d.js 가 누가 언제 어디로 · 여기는 어디·어떤 길): [길 그물 점(없으면 자기 자리에서 바로), 거쳐 갈 점, 서는 곳, 보는 곳, 앉음(보는 방향)]
export const LIFE3 = {
  plant: ['M3', [], [3.75, 4.5], [3.2, 3.9]], // 화분 물 주기
  sofa: ['F', [[4.4, 8.2]], [4.6, 9.15], null, Math.PI], // 앞 손님 소파에 잠깐 앉음
  shelf: [null, [], [-12.75, 7.0], [-FX3, 7.0]], // 👔 승우: 책장 앞
  chief: [null, [[-11.6, 6.2], [-9.3, 6.2]], [-8.35, 6.45], null], // 👔 승우 → 수빈 책상 앞 (수빈이 일어나 마주 봄)
  trlounge: [null, [[8.6, 8.2]], [8.1, 9.1], null, Math.PI * 0.75], // 🎯 유진: 트레이딩룸 휴식 의자
  trwall: [null, [[8.6, 8.2]], [7.55, 8.55], [7.0, 8.8]], // 🎯 유진: 세계 시계 앞
};
const lifeHead = k => { const ex = EXIT3[k]; return ex ? ex[0].map(([x, z]) => ({ x, z })) : null; };
// k 가 spot 으로 갈 때 3D 목적지 (spotOf 와 같은 모양 · key 'life:…') · 못 가면 null
//  w: 수다 상대 · cat: 고양이 쓰다듬는 자리 { node, legs, at, cat:[x,z] }
export function lifeSpot3(k, spot, w = null, cat = null) {
  const P = ([x, z]) => ({ x, z }), s = seatSpot(k); if (!s) return null;
  if (spot === 'water' || spot === 'coffee' || spot === 'window' || spot === 'chat') { const v = awaySpot(k, { spot, with: w }); return v ? { ...v, key: 'life:' + spot, desk: false } : null; }
  if (spot === 'pet') {
    const ex = EXIT3[k]; if (!cat || !ex) return null;
    const [x, z] = cat.at;
    return { key: 'life:pet', x, z, yaw: face(x, z, cat.cat), desk: false, crouch: true, way: unback([...lifeHead(k), ...netPath(NET3, nearNode(ex[0].at(-1), ex[1], cat.node), cat.node).map(P), ...(cat.legs || []).map(P)]) };
  }
  const d = LIFE3[spot]; if (!d) return null;
  const [node, pts, [x, z], look, sit] = d;
  let way;
  if (node) { const ex = EXIT3[k]; if (!ex) return null; way = unback([...lifeHead(k), ...netPath(NET3, nearNode(ex[0].at(-1), ex[1], node), node).map(P), ...pts.map(P)]); }
  else way = pts.map(P);
  const to = spot === 'chief' ? seatSpot('CHIEF') : null;
  return { key: 'life:' + spot, x, z, yaw: sit != null ? sit : face(x, z, look || [to.x, to.z]), desk: false, sit: sit != null, way };
}
// 수다·수빈 상대: 제자리에서 일어나 온 사람을 봄
export function hostSpot3(k, at) { const s = seatSpot(k); return s && at ? { key: 'life:host', x: s.x, z: s.z, yaw: face(s.x, s.z, [at.x, at.z]), desk: false, stand: true } : null; }

// 🐈 고양이 자리: { node, legs, at, y(높이), act(가서 할 일), yaw, floor, pet(쓰다듬는 사람 자리) }
const CATP = (o, pet) => ({ ...o, pet: pet ? { ...pet, cat: o.at } : null });
export const CAT3 = {
  lobby: CATP({ node: 'W0', legs: [], at: [0.9, 7.5], y: 0, act: 'groom', floor: true }, { node: 'W0', legs: [], at: [0.35, 7.0] }),
  lobbyL: CATP({ node: 'CF', legs: [], at: [-4.8, 8.1], y: 0, act: 'sit', floor: true }, { node: 'CF', legs: [], at: [-4.25, 7.5] }),
  pouf: CATP({ node: 'W0', legs: [[1.1, 8.3]], at: [1.6, 9.3], y: 0.42, act: 'sleep' }, { node: 'W0', legs: [], at: [1.55, 8.5] }),
  sofa: CATP({ node: 'F', legs: [[4.4, 8.2], [3.75, 8.4]], at: [3.75, 9.2], y: 0.46, act: 'sleep' }, { node: 'F', legs: [[4.4, 7.9]], at: [3.75, 8.35] }),
  window: CATP({ node: 'A0', legs: [[-13.3, -7.9]], at: [-13.72, -8.0], y: 0.58, act: 'window', yaw: -Math.PI / 2 }),
  rug: CATP({ node: 'FL', legs: [[-6.9, 6.6], [-7.4, 6.6], [-9.3, 6.2]], at: [-9.55, 7.75], y: 0.05, act: 'sleep' }),
  trade: CATP({ node: 'F', legs: [[6.0, 6.7], [7.7, 6.7]], at: [8.3, 6.2], y: 0, act: 'sit', floor: true }),
  aisle: CATP({ node: 'M2', legs: [], at: [3.0, 1.1], y: 0, act: 'groom', floor: true }),
  ace: CATP({ node: 'FL', legs: [[-6.9, 6.6], [-7.4, 6.6], [-9.3, 6.2], [-9.7, 7.95]], at: [-10.3, 8.1], y: 0.83, act: 'ace', yaw: -Math.PI / 2 }),
};
const ROW3 = ['NOVA', 'TARO', 'VIBE', 'DIANA', 'LEVI', 'SIM', 'TAPE', 'WATCH'];
// 빈 책상 위 (키보드 위) · 앉은 사람 다리 옆
export function catSpot3(name) {
  if (CAT3[name]) return CAT3[name];
  const [kind, k] = String(name).split(':'), ex = EXIT3[k], s = SEAT3[k], ss = seatSpot(k);
  if (!ex || !s || !ROW3.includes(k)) return null;
  const head = ex[0].slice().reverse();
  if (kind === 'desk') return { node: ex[1], legs: [...head, [ss.x, ss.z]], at: [s[0], s[1] + 0.12], y: 0.8, act: 'loaf', yaw: 0, desk: k };
  if (kind === 'rub') return { node: ex[1], legs: head, at: [ss.x + 0.82, ss.z - 0.1], y: 0, act: 'rub', yaw: -Math.PI / 2, rub: k }; // 의자 옆 (머리가 의자·다리 속으로 안 들어감)
  return null;
}
// 3D 에서 바닥에 금 긋기: 선분이 유리벽·책상 안을 지나는지 (고양이 따라가기 첫 걸음)
const WALL3 = (() => { const t = 0.05, o = [];
  for (const [x0, z0, x1, z1, at, w, side] of [[...R1, 'S'], [...R2, 'N'], [...TRR, 'W'], [...CEOR, 'E'], [...RVR, 'S4']]) {
    const H = (z, a, b) => o.push([a, z - t, b, z + t]), V = (x, a, b) => o.push([x - t, a, x + t, b]);
    if (side === 'S') { V(x0, z0, z1); H(z1, x0, x0 + at); H(z1, x0 + at + w, x1); }
    if (side === 'N') { V(x0, z0, z1); H(z1, x0, x1); H(z0, x0, x0 + at); H(z0, x0 + at + w, x1); }
    if (side === 'W') { H(z0, x0, x1); V(x0, z0, z0 + at); V(x0, z0 + at + w, z1); }
    if (side === 'E') { H(z0, x0, x1); V(x1, z0, z0 + at); V(x1, z0 + at + w, z1); }
    if (side === 'S4') { H(z0, x0, x1); V(x0, z0, z1); V(x1, z0, z1); H(z1, x0, x0 + at); H(z1, x0 + at + w, x1); } // 📚 네 벽 · 문은 남쪽
  }
  o.push([RV_T[0] - RV_TW[0] / 2, RV_T[1] - RV_TW[1] / 2, RV_T[0] + RV_TW[0] / 2, RV_T[1] + RV_TW[1] / 2]); // 📚 긴 탁자
  for (const [, [x, z, dir, oo = {}]] of Object.entries(SEAT3)) if (/^[+-][xz]$/.test(dir)) { const w = (oo.w || 1.6) / 2, d = (oo.d || 0.85) / 2, al = dir === '+x' || dir === '-x'; o.push(al ? [x - d, z - w, x + d, z + w] : [x - w, z - d, x + w, z + d]); }
  return o; })();
export function clear3(a, b) {
  for (let i = 0; i <= 24; i++) { const t = i / 24, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; for (const [x0, z0, x1, z1] of WALL3) if (x > x0 && x < x1 && z > z0 && z < z1) return false; }
  return true;
}
export { NET3 };

// 🗣 v220 단체 복기 · 📚 v228.41 복기·매도실로 옮김: 탁자 둘레 6자리 [x, z, 거쳐 갈 점들] (문 안쪽 → 탁자 옆 통로 → 자리)
const RV_IN = [-7.1, 3.95], RV_LN = { n: 2.27, s: 3.57 }, RV_E = -7.2; // 문 안쪽 · 탁자 위·아래 통로 z · 탁자 동쪽 통로 x
const rvLegs = ([x, z]) => { const ln = z < RV_T[1] ? RV_LN.n : RV_LN.s; return [RV_IN, [RV_E, ln], [x, ln]]; };
export const REVIEW3 = RV_SEATS.map(([x, z]) => [x, z, rvLegs([x, z])]);
// 지나온 길에서 되돌아가는 점 빼기 (자리 앞 통로점 → 그물 점 → 다시 같은 길로 돌아오는 꺾임)
export function unback(pts) {
  const o = pts.slice();
  for (let i = 1; i < o.length - 1; i++) {
    const a = o[i - 1], b = o[i], c = o[i + 1], ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z;
    if (Math.abs(ux * vz - uz * vx) < 1e-6 && ux * vx + uz * vz < 0) { o.splice(i, 1); i = Math.max(0, i - 2); }
  }
  return o;
}
// 자리 → 복기·매도실 안 (x, z) 까지 길 (문 앞 RD → 문 안쪽 → legs)
//  자리 앞 통로점이 그물 선 위에 있으면 그 선 양 끝 중 더 가까운 쪽으로 (왼쪽 방으로 가는데 오른쪽 길목까지 갔다 오지 않게)
const plen = pts => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; };
export function nearNode(h, start, to, net = NET3) {
  const cand = new Set([start]), { nodes, adj } = net;
  for (const u of Object.keys(nodes)) for (const v of adj[u]) {
    const [ax, az] = nodes[u], [bx, bz] = nodes[v], cr = (bx - ax) * (h[1] - az) - (bz - az) * (h[0] - ax), dt = (h[0] - ax) * (bx - ax) + (h[1] - az) * (bz - az);
    if (Math.abs(cr) < 1e-6 && dt >= 0 && dt <= (bx - ax) ** 2 + (bz - az) ** 2) { cand.add(u); cand.add(v); }
  }
  let best = start, bd = Infinity;
  for (const n of cand) { const d = Math.hypot(nodes[n][0] - h[0], nodes[n][1] - h[1]) + plen(netPath(net, n, to)); if (d < bd - 1e-9) { bd = d; best = n; } }
  return best;
}
function rvWay(k, legs) {
  const ex = EXIT3[k]; if (!ex) return null;
  const P = ([x, z]) => ({ x, z }), st = nearNode(ex[0].at(-1), ex[1], 'RD');
  return unback([...ex[0].map(P), ...netPath(NET3, st, 'RD').map(P), ...legs.map(P)]);
}
const RV_YAW = (x, z) => face(x, z, [x, RV_T[1]]); // 탁자를 똑바로 봄
const revMemo = new WeakMap(), rvSpots = new Map();
export function reviewSpot(k, rv) {
  const r = REVIEW3[rv?.i]; if (!r) return null;
  const way = rvWay(k, r[2]); if (!way) return null;
  return { key: 'away:review', x: r[0], z: r[1], yaw: RV_YAW(r[0], r[1]), desk: false, way };
}
// 📡 매도 회의 자리 (복기·매도실 · 한 번 만들고 그대로)
export function sellSpot(k) {
  const id = 's:' + k; if (rvSpots.has(id)) return rvSpots.get(id);
  const s = SELL3[k], way = s && rvWay(k, rvLegs(s)), v = way ? { key: 'sell', x: s[0], z: s[1], yaw: RV_YAW(s[0], s[1]), desk: false, way } : null;
  rvSpots.set(id, v); return v;
}
// 📝 수칙 메모 받는 곳 (화이트보드 앞에 서서 봄)
export function memoSpot(k, i) {
  const id = 'm:' + k + ':' + i; if (rvSpots.has(id)) return rvSpots.get(id);
  const q = MEMO3[i]; let v = null;
  if (q) { const ln = q[1] > RV_T[1] && q[0] > -11 ? RV_LN.s : RV_LN.n, legs = [RV_IN, [RV_E, ln], [q[0], ln]], way = rvWay(k, legs); if (way) v = { key: 'away:memo', x: q[0], z: q[1], yaw: q[0] < -11 ? -Math.PI / 2 : face(q[0], q[1], RV_BOARD), desk: false, stand: true, way }; }
  rvSpots.set(id, v); return v;
}
// 사람이 있어야 할 곳 (자리 · 회의 · 매도 회의 · 🚶 산책 장소) — 상태만 보고 정함 (같은 입력이면 같은 답)
//  📚 v228.41 매수 회의(atMeet)와 매도 회의(atSell)가 둘 다 켜진 사람은 매수 회의가 먼저 (토론방) · 매도 회의·복기는 복기·매도실
export function spotOf(k, p) {
  if (p?.carry && p.carry.ph !== 'back' && !p.atMeet && !p.atSell && !p.atReview && !p.away) { const v = carrySpot3(k, p.carry); if (v) return v; } // 📄 v226.18
  if (p?.atReview && !p.atMeet && !p.atSell) { let v = revMemo.get(p.atReview); if (v === undefined) { v = reviewSpot(k, p.atReview); revMemo.set(p.atReview, v); } if (v) return v; }
  if (p?.memo && p.memo.ph !== 'back' && !p.atMeet && !p.atSell && !p.away) { const v = memoSpot(k, p.memo.i); if (v) return v; } // 📝 수칙 메모 받으러
  if (p?.away && p.away.phase !== 'back' && !p.atMeet && !p.atSell) {
    let v = awayMemo.get(p.away); if (v === undefined) { v = awaySpot(k, p.away); awayMemo.set(p.away, v); }
    if (v) return { key: 'away:' + p.away.spot, desk: false, ...v };
  }
  if (p?.atMeet && MEET3[k]) { const [x, z] = MEET3[k]; return { key: 'meet', x, z, yaw: face(x, z, DEB_T), desk: false }; }
  if (p?.atSell && SELL3[k]) { const v = sellSpot(k); if (v) return v; }
  const s = seatSpot(k);
  if (s) return { key: 'seat', ...s };
  const x = ((p?.x ?? 180) / W - 0.5) * (FX3 * 2 - 2), z = (((p?.y ?? 242) - 24) / (H - 24) - 0.5) * (FZ3 * 2 - 2); // 모르는 직원: 바닥 안쪽 비율로
  return { key: 'seat', x, z, yaw: 0, desk: false };
}
// 📄 v226.18 보고서 들고 가기: 토론방 탁자 문 쪽 두 자리 [x, z, 거쳐 갈 점들] · 종이 놓는 탁자 위 점
const D1_IN = [6.9, -5.3]; // 토론방 문 안쪽
export const CARRY3 = [[11.5, -7.3, [[11.8, -5.6], [11.8, -7.3]]], [9.6, -9.2, [[7.2, -5.6], [7.2, -9.2]]]], CARRY3_PAPER = [[10.2, -7.3], [9.6, -7.9]];
const carryMemo = new WeakMap(), NONE = [];
export function carrySpot3(k, c) {
  let v = carryMemo.get(c); if (v !== undefined) return v;
  const r = CARRY3[c?.slot], ex = EXIT3[k]; v = null;
  if (r && ex) { const P = ([x, z]) => ({ x, z }); v = { key: 'away:carry', x: r[0], z: r[1], yaw: face(r[0], r[1], DEB_T), desk: false, way: unback([...ex[0].map(P), ...netPath(NET3, nearNode(ex[0].at(-1), ex[1], 'D1'), 'D1').map(P), P(D1_IN), ...r[2].map(P)]) }; }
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
// 📝 v228.41 수칙 메모 (노란 쪽지 · 오른손에 들고 자리로) · 처음 필요할 때 만들고 매 프레임 자리만 옮김 · 아무도 안 들면 바로 끝
function memoMeshes(scene) {
  const pool = []; let mat = null, geo = null, on0 = false;
  return (o, chars) => {
    let n = 0;
    for (const [k, p] of Object.entries(o.people)) {
      const ch = chars[k], pick = p.memo?.ph === 'pick'; if (!ch || !(pick || (memoHeld(p) && ch.path.length))) continue; // 받는 중 · 들고 걷는 중만 (자리에 앉으면 사라짐)
      if (!mat) { const tex = canvasTex(48, 48, g => { g.fillStyle = '#ffe98a'; g.fillRect(0, 0, 48, 48); g.fillStyle = '#2e9b63'; g.fillRect(0, 0, 48, 10); g.fillStyle = '#8a7a3a'; for (let y = 18; y < 44; y += 8) g.fillRect(6, y, y % 16 ? 30 : 36, 3); }); mat = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, toneMapped: false }); geo = new T.PlaneGeometry(0.4, 0.4); }
      const m = pool[n] || (pool[n] = (() => { const q = new T.Mesh(geo, mat); q.rotation.y = Math.PI / 4; scene.add(q); return q; })());
      const sy = Math.sin(ch.yaw), cy = Math.cos(ch.yaw);
      m.position.set(ch.pos.x + sy * 0.4 - cy * 0.3, 1.3 + Math.abs(Math.sin(ch.ph)) * 0.04, ch.pos.z + cy * 0.4 + sy * 0.3); m.visible = true; n++; // 오른손 앞에 들어 보임
    }
    for (let i = n; i < pool.length; i++) pool[i].visible = false;
    const ch = n > 0 || on0; on0 = n > 0; return ch;
  };
}
// 걷는 길: 회의 길(있으면) · 🚶 산책 길(가는 길 · 돌아올 땐 거꾸로 · 산책 중 회의면 거꾸로 나와서 회의 길) · 아니면 ㄱ자 두 토막
export function route3(k, from, fromKey, to, fromWay = null) {
  const P = ([x, z]) => ({ x, z });
  if (to.way) return [...to.way.map(q => ({ ...q })), { x: to.x, z: to.z }];
  if ((String(fromKey).startsWith('away') || fromKey === 'sell') && fromWay) return [...fromWay.slice().reverse().map(q => ({ ...q })), ...(to.key !== 'seat' ? ROUTE3[to.key]?.[k] || [] : []).map(P), { x: to.x, z: to.z }];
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
  if (!c.path.length && sp.key === 'seat' && (sp.desk || SEAT3[k])) { c.crumbs.length = 0; c.home = true; } // 회의실 탁자 자리(강혁·동헌·리스크팀·다인)도 자기 자리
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
function chair3(color = C.chair, high = false) {
  const g = new T.Group(); // 앉는 사람은 -z 를 봄 (등받이 +z)
  g.add(at(rbox(0.62, 0.1, 0.58, 0.04, color), 0, 0.46, 0));
  if (high) { // 👔 높은 가죽 등받이 + 팔걸이
    g.add(at(rbox(0.66, 1.05, 0.13, 0.06, color), 0, 1.02, 0.31)); g.add(at(rbox(0.5, 0.16, 0.12, 0.05, color), 0, 1.6, 0.31));
    for (const sx of [-1, 1]) g.add(at(rbox(0.08, 0.06, 0.5, 0.02, '#2a2b2e'), sx * 0.34, 0.68, 0.02));
  } else g.add(at(rbox(0.6, 0.62, 0.09, 0.04, color), 0, 0.82, 0.3));
  g.add(at(cyl(0.04, 0.04, 0.38, '#2a2b2e', 8), 0, 0.24, 0));
  g.add(at(cyl(0.28, 0.3, 0.04, '#2a2b2e'), 0, 0.04, 0));
  return g;
}
// 책상: 사람은 +z (앉아서 -z 를 봄) · 모니터는 -z 쪽 · 화면 재료(빛남)는 따로 돌려줌
// 🖥 직무 화면(job): 큰 모니터 하나를 사람 머리 옆으로 비켜 놓고 카메라 쪽으로 살짝 돌림 (tilt) · 두 번째 작은 모니터는 반대쪽
function desk3({ w = 1.6, d = 0.85, mons = 1, seed = 1, wood = false, job = null, tilt = JOB.tilt, off = JOB.off } = {}) {
  const g = new T.Group(), screens = [];
  g.add(at(rbox(w, 0.07, d, 0.03, wood ? '#6b4a34' : C.desk), 0, 0.76, 0));
  const leg = wood ? '#4f3727' : C.deskLeg;
  g.add(at(rbox(0.06, 0.74, d - 0.06, 0.02, leg), -w / 2 + 0.07, 0.37, 0));
  g.add(at(rbox(0.06, 0.74, d - 0.06, 0.02, leg), w / 2 - 0.07, 0.37, 0));
  g.add(at(rbox(w - 0.2, 0.36, 0.04, 0.015, leg), 0, 0.52, -d / 2 + 0.08));
  if (job) {
    const big = w >= 1.8, mw = big ? 1.85 : 1.3, mh = big ? 1.15 : 0.82, cy = big ? 1.72 : 1.5, m = new T.Group();
    m.add(at(rbox(mw, mh, 0.06, 0.025, C.mon), 0, cy, 0));
    const sm = jobMat(job, seed), scr = mesh(new T.PlaneGeometry(mw - 0.08, mh - 0.08), sm, false, false);
    at(scr, 0, cy, 0.032); scr.userData.dyn = true; m.add(scr); screens.push(sm);
    m.add(at(rbox(0.08, cy - mh / 2 - 0.76, 0.06, 0.02, C.mon), 0, (cy - mh / 2 + 0.78) / 2, -0.04));
    m.add(at(rbox(0.38, 0.03, 0.24, 0.01, C.mon), 0, 0.795, -0.02));
    m.position.set(off * (big ? 1.15 : 0.8), 0, -d / 2 + 0.26); m.rotation.y = tilt; g.add(m);
    if (mons > 1) { // 옆 작은 화면 (보조)
      const n = new T.Group(), sw = 0.62, sh = 0.42;
      n.add(at(rbox(sw, sh, 0.05, 0.02, C.mon), 0, 1.16, 0));
      const s2 = screenMat(seed % 2 ? 'code' : 'chart', seed + 3), sc2 = mesh(new T.PlaneGeometry(sw - 0.06, sh - 0.06), s2, false, false);
      at(sc2, 0, 1.16, 0.027); sc2.userData.dyn = true; n.add(sc2); screens.push(s2);
      n.add(at(rbox(0.06, 0.2, 0.05, 0.02, C.mon), 0, 0.88, -0.03)); n.add(at(rbox(0.26, 0.025, 0.18, 0.01, C.mon), 0, 0.78, 0));
      n.position.set(-Math.sign(off || 1) * (w / 2 - 0.42), 0, -d / 2 + 0.3); n.rotation.y = Math.sign(off || 1) * 0.3; g.add(n);
    }
  } else if (mons > 0) {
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
  }
  g.add(at(rbox(0.46, 0.025, 0.15, 0.01, '#e3ded6'), job ? -0.15 : 0, 0.81, 0.12));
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
function roundTable(g, x, z, r = 0.75) { g.add(at(cyl(r, r, 0.06, '#fbf9f5', 28), x, 0.74, z)); g.add(at(cyl(0.06, 0.06, 0.7, '#2f2f2f', 10), x, 0.37, z)); g.add(at(cyl(0.35, 0.35, 0.03, '#2f2f2f', 18), x, 0.02, z)); }
const rugM = (col, bor) => new T.MeshStandardMaterial({ map: rugTex(col, bor), roughness: 0.95 });

// 📚 v228.41 복기·매도실 만들기 → { tex, board } (화이트보드 그림판 · 내용이 바뀔 때만 다시 그림)
function rvRoom(stat, gm) {
  const [x0, z0, x1, z1, dat, dw] = RVR, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  glassBox(stat, x0, z0, x1, z1, 2.4, 'NWSE', gm, { side: 'S', at: dat, w: dw });
  { const wd = M('#4a5568', { r: 0.6 }); // 아랫판 (낮은 띠 · 남쪽은 문 빼고)
    stat.add(at(rbox(x1 - x0, 0.3, 0.08, 0.02, wd), cx, 0.15, z0)); stat.add(at(rbox(0.08, 0.3, z1 - z0, 0.02, wd), x0, 0.15, cz)); stat.add(at(rbox(0.08, 0.3, z1 - z0, 0.02, wd), x1, 0.15, cz));
    stat.add(at(rbox(dat, 0.3, 0.08, 0.02, wd), x0 + dat / 2, 0.15, z1)); stat.add(at(rbox(x1 - x0 - dat - dw, 0.3, 0.08, 0.02, wd), x1 - (x1 - x0 - dat - dw) / 2, 0.15, z1)); }
  { const tex = canvasTex(128, 128, g => { g.fillStyle = '#5d6f86'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.09)'; g.lineWidth = 2; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); } });
    tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(4, 2);
    const r = mesh(new T.BoxGeometry(x1 - x0 - 0.1, 0.03, z1 - z0 - 0.1), new T.MeshStandardMaterial({ map: tex, roughness: 0.92 }), false, true); at(r, cx, 0.03, cz); stat.add(r); }
  // 긴 탁자 (흰 상판 · 짙은 다리) · 종이·펜
  const [tw, td] = RV_TW, [tx, tz] = RV_T;
  stat.add(at(rbox(tw, 0.06, td, 0.03, '#fbf9f5'), tx, 0.75, tz));
  for (const sx of [-1, 1]) stat.add(at(rbox(0.07, 0.72, td - 0.12, 0.02, '#3a3d44'), tx + sx * (tw / 2 - 0.15), 0.37, tz));
  stat.add(at(rbox(tw - 0.4, 0.05, 0.05, 0.01, '#3a3d44'), tx, 0.2, tz));
  for (const [dx, dz, r] of [[-0.9, -0.12, 0.2], [0.15, 0.1, -0.15], [0.95, -0.08, 0.3]]) { const pp = rbox(0.26, 0.012, 0.34, 0.004, '#fffdf4'); pp.rotation.y = r; stat.add(at(pp, tx + dx, 0.79, tz + dz)); }
  stat.add(at(cyl(0.012, 0.012, 0.2, '#2f6fd0', 6).rotateZ(Math.PI / 2), tx + 0.4, 0.8, tz + 0.2));
  for (const [x, z] of RV_SEATS) { const ch = chair3('#4b5a70'); ch.position.set(x, 0, z); ch.rotation.y = face(x, z, [x, tz]) + Math.PI; stat.add(ch); }
  // 화이트보드 (서쪽 벽 안쪽 · 동쪽을 봄) · 그림판
  const c = document.createElement('canvas'); c.width = RVB.w; c.height = RVB.h;
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const bg = new T.Group();
  bg.add(at(rbox(2.3, 1.5, 0.06, 0.02, '#d8d6d2'), 0, 1.45, 0));
  bg.add(at(mesh(new T.PlaneGeometry(2.2, 1.42), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), false, false), 0, 1.45, 0.035));
  bg.add(at(rbox(1.5, 0.04, 0.1, 0.01, '#9a958c'), 0, 0.68, 0.06)); // 펜 받침
  for (const [dx, col] of [[-0.4, '#2f6fd0'], [-0.25, '#d24c3c'], [-0.1, '#2e9b63']]) bg.add(at(cyl(0.018, 0.018, 0.14, col, 6).rotateZ(Math.PI / 2), dx, 0.72, 0.07));
  bg.rotation.y = Math.PI / 2; at(bg, RV_BOARD[0], 0, RV_BOARD[1]); stat.add(bg);
  const g = c.getContext('2d'), board = mkBoard(v => { g.setTransform(1, 0, 0, 1, 0, 0); drawBoard(g, v); tex.needsUpdate = true; });
  // 문 위 이름판 (밖 · 카메라 쪽)
  { const ds = canvasTex(256, 72, q => { q.fillStyle = '#26324a'; q.fillRect(0, 0, 256, 72); q.strokeStyle = '#8fb3e8'; q.lineWidth = 4; q.strokeRect(4, 4, 248, 64); q.fillStyle = '#eaf2ff'; q.font = 'bold 34px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('복기·매도실', 128, 38); });
    const sg = mesh(new T.PlaneGeometry(1.05, 0.3), new T.MeshStandardMaterial({ map: ds, roughness: 0.4 }), false, false); at(sg, x0 + dat + dw / 2, 2.2, z1 + 0.06); stat.add(sg); }
  return { tex, board };
}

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
  // 🖥 뒤 벽 큰 차트 화면 (모든 책상이 이쪽을 봄) + 흐르는 시세 띠 + 아래 낮은 장
  stat.add(at(rbox(11.8, WH - 0.02, 0.06, 0.01, M('#2c3033', { r: 0.7 })), TVX, WH / 2, -FZ + 0.03));
  const tvTex = canvasTex(2048, 512, g => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#132029'); gr.addColorStop(1, '#0b1318'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 512);
    g.fillStyle = '#e9e2d6'; g.font = 'bold 34px sans-serif'; g.fillText('빗썸 · 원화마켓 · 회의 후보', 40, 56);
    g.fillStyle = '#2fbf71'; g.font = 'bold 30px sans-serif'; g.fillText('▲ +2.41%', 1820, 56);
    drawCandles(g, 30, 84, 1380, 400, candles(80, 3), true);
    // 오른쪽: 거래량 막대 + 작은 선 차트 3개
    const r = rnd(11); g.fillStyle = '#1a2a33'; g.fillRect(1440, 84, 578, 400);
    for (let j = 0; j < 3; j++) { const y0 = 100 + j * 128; g.fillStyle = '#9fb3bf'; g.font = '22px sans-serif'; g.fillText(['후보 A', '후보 B', '후보 C'][j], 1456, y0 + 22); g.strokeStyle = ['#2fbf71', '#d8b46a', '#d24c3c'][j]; g.lineWidth = 3; g.beginPath(); let v = 60; for (let i = 0; i <= 40; i++) { v += (r() - 0.45 + (j === 2 ? -0.12 : 0)) * 14; v = Math.max(10, Math.min(100, v)); const xx = 1560 + i * 11, yy = y0 + 108 - v; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); }
  }, 0.5); // 📱 실제 1024×256 (2048 은 폰 GPU 메모리만 4배)
  const tv = mesh(new T.PlaneGeometry(11.0, 2.5), new T.MeshStandardMaterial({ map: tvTex, emissive: '#ffffff', emissiveMap: tvTex, emissiveIntensity: 0.9, roughness: 0.25 }), false, false);
  at(tv, TVX, 1.78, -FZ + 0.08); tv.userData.dyn = true; dyn.add(tv);
  stat.add(at(rbox(11.2, 2.68, 0.05, 0.03, '#111416'), TVX, 1.78, -FZ + 0.05));
  const tick = { c: document.createElement('canvas'), text: '' }; tick.c.width = 1024; tick.c.height = 48;
  tick.tex = new T.CanvasTexture(tick.c); tick.tex.colorSpace = T.SRGBColorSpace; tick.tex.wrapS = T.RepeatWrapping;
  { const tm = mesh(new T.PlaneGeometry(11.0, 0.22), new T.MeshBasicMaterial({ map: tick.tex, toneMapped: false }), false, false); at(tm, TVX, 0.42, -FZ + 0.08); tm.userData.dyn = true; dyn.add(tm); }
  stat.add(at(rbox(9.4, 0.3, 0.5, 0.06, '#e9e2d6'), TVX, 0.15, -FZ + 0.4));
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
  // 시계 (뒤 벽 · 진짜 한국 시간)
  const hands = [];
  { const clk = new T.Group(); at(clk, -10.56, 2.35, -FZ + 0.03); stat.add(clk);
    clk.add(at(cyl(0.3, 0.3, 0.04, '#34302c', 24), 0, 0, 0).rotateX(Math.PI / 2)); clk.add(at(cyl(0.26, 0.26, 0.045, '#fffdf2', 24), 0, 0, 0.005).rotateX(Math.PI / 2));
    for (const [len, wd] of [[0.15, 0.03], [0.22, 0.018]]) { const hg = new T.Group(); hg.position.z = 0.04; const hm = mesh(new T.BoxGeometry(wd, len, 0.01), '#23202a', false); hm.position.y = len / 2; hm.userData.dyn = true; hg.add(hm); hg.userData.dyn = true; clk.add(hg); hands.push(hg); }
  }
  const gm = glassMat(); gm.transparent = true; gm.opacity = 0.26; gm.depthWrite = false; gm.side = T.DoubleSide;
  // 🗣 회의실 1 (오른쪽 뒤 유리방 · 토론팀 강혁·동헌 + 회의 때 다인): 갈색 깔개 · 탁자 · 의자 3 · 화이트보드
  glassBox(stat, R1[0], R1[1], R1[2], R1[3], 2.5, 'WSE', gm, { side: 'S', at: R1[4], w: R1[5] });
  { const r = mesh(new T.BoxGeometry(R1[2] - R1[0] - 0.1, 0.03, R1[3] - R1[1] - 0.1), M('#b9876a', { r: 0.95 }), false, true); at(r, (R1[0] + R1[2]) / 2, 0.03, (R1[1] + R1[3]) / 2); stat.add(r); }
  roundTable(stat, DEB_T[0], DEB_T[1], 0.8); stat.add(at(rbox(0.3, 0.02, 0.22, 0.01, '#ffffff'), DEB_T[0] + 0.05, 0.78, DEB_T[1] + 0.05));
  for (const [x, z] of [DEB.BULL, DEB.BEAR, MEET3.INSP]) { const ch = chair3('#7b5a45'); ch.position.set(x, 0, z); ch.rotation.y = face(x, z, DEB_T) + Math.PI; stat.add(ch); }
  const board = new T.Group();
  board.add(at(rbox(1.7, 1.1, 0.06, 0.02, '#d8d6d2'), 0, 1.55, 0));
  board.add(at(mesh(new T.PlaneGeometry(1.6, 1.0), new T.MeshStandardMaterial({ map: wbTex(), roughness: 0.4 }), false, false), 0, 1.55, 0.035));
  for (const s of [-1, 1]) { board.add(at(cyl(0.03, 0.03, 1.0, '#555', 8), s * 0.8, 0.5, 0)); board.add(at(rbox(0.06, 0.04, 0.5, 0.01, '#555'), s * 0.8, 0.02, 0)); }
  at(board, BOARD3[0], 0, BOARD3[1]); stat.add(board);
  stat.add(at(plant(0.9), 5.8, 0, -9.38));
  // 🛡 회의실 2 (오른쪽 가운데 유리방 · 리스크팀 태오·서진·민호): 초록 바닥 · 원탁 · 의자 (지훈 자리 하나 비워 둠)
  glassBox(stat, R2[0], R2[1], R2[2], R2[3], 2.4, 'NWSE', gm, { side: 'N', at: R2[4], w: R2[5] });
  { const r = mesh(new T.BoxGeometry(R2[2] - R2[0] - 0.1, 0.02, R2[3] - R2[1] - 0.1), M('#5f7466', { r: 0.95 }), false, true); at(r, (R2[0] + R2[2]) / 2, 0.025, (R2[1] + R2[3]) / 2); stat.add(r); }
  roundTable(stat, SELL_T[0], SELL_T[1], 0.85); stat.add(at(rbox(0.3, 0.02, 0.22, 0.01, '#ffffff'), SELL_T[0] + 0.05, 0.78, SELL_T[1] + 0.05));
  for (const [x, z] of [...R2_CHAIRS, SEAT3.INSP]) { const ch = chair3('#3f5a4a'); ch.position.set(x, 0, z); ch.rotation.y = face(x, z, SELL_T) + Math.PI; stat.add(ch); }
  // 리스크 벽 화면 (문 옆 유리벽 안쪽 · 카메라 쪽) · 탁자 위 노트북 3 (위험 막대)
  { const sc = mesh(new T.PlaneGeometry(2.6, 1.05), jobMat('risk3', 1), false, false); at(sc, 11.2, 1.55, R2[1] + 0.09); sc.userData.dyn = true; stat.add(sc); stat.add(at(rbox(2.72, 1.17, 0.05, 0.02, C.mon), 11.2, 1.55, R2[1] + 0.06)); }
  for (const [k, i, jk] of [['AGGR', 0], ['NEUT', 1], ['CONS', 2], ['INSP', 3, 'audit']]) { // 다인: 감사 체크 노트북
    const [px, pz] = SEAT3[k], a = face(SELL_T[0], SELL_T[1], [px, pz]), lx = SELL_T[0] + Math.sin(a) * 0.6, lz = SELL_T[1] + Math.cos(a) * 0.6, lg = new T.Group();
    lg.add(at(rbox(0.42, 0.02, 0.3, 0.01, '#c9ccd2'), 0, 0.785, 0.05));
    const lid = new T.Group(); lid.add(at(rbox(0.42, 0.3, 0.02, 0.01, '#c9ccd2'), 0, 0.15, 0)); const ls = mesh(new T.PlaneGeometry(0.38, 0.26), jobMat(jk || 'risk', i), false, false); at(ls, 0, 0.15, 0.012); ls.userData.dyn = true; lid.add(ls);
    lid.position.set(0, 0.8, -0.1); lid.rotation.x = -0.25; lg.add(lid);
    lg.position.set(lx, 0, lz); lg.rotation.y = a; stat.add(lg);
  }
  stat.add(at(plant(0.8), 13.3, 0, 2.6));
  // 🎯 트레이딩룸 (오른쪽 앞 유리방 · 옛 대표실 · 유진): 짙은 남색 격자 카펫 · 벽 시세 LED 띠 · 벽 화면 · 서버 랙 · 화분
  glassBox(stat, TRR[0], TRR[1], TRR[2], TRR[3], 2.5, 'NWE', gm, { side: 'W', at: TRR[4], w: TRR[5] });
  { const tex = canvasTex(256, 256, g => { g.fillStyle = '#1b2433'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(80,150,255,.22)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } g.strokeStyle = '#2f6fd0'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 244); });
    tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(2.2, 1.6);
    const r = mesh(new T.BoxGeometry(TRR[2] - TRR[0] - 0.1, 0.03, TRR[3] - TRR[1] - 0.1), new T.MeshStandardMaterial({ map: tex, roughness: 0.9 }), false, true); at(r, (TRR[0] + TRR[2]) / 2, 0.03, (TRR[1] + TRR[3]) / 2); stat.add(r); }
  { const lt = canvasTex(1024, 64, g => { g.fillStyle = '#05080c'; g.fillRect(0, 0, 1024, 64); g.font = 'bold 40px monospace'; g.textBaseline = 'middle'; let x = 10; for (const [n, v] of [['BTC', 2.1], ['ETH', -0.4], ['XRP', 3.8], ['SOL', 1.2], ['DOGE', -2.6], ['ADA', 0.7]]) { g.fillStyle = '#ffb020'; g.fillText(n, x, 34); x += g.measureText(n).width + 8; g.fillStyle = v >= 0 ? '#3cff8f' : '#ff5b4f'; const t = (v >= 0 ? '▲' : '▼') + Math.abs(v).toFixed(1); g.fillText(t, x, 34); x += g.measureText(t).width + 26; } });
    const led = mesh(new T.PlaneGeometry(5.6, 0.34), new T.MeshBasicMaterial({ map: lt, toneMapped: false }), false, false); at(led, 10.5, 2.56, TRR[1] + 0.06); stat.add(led);
    stat.add(at(rbox(5.7, 0.42, 0.05, 0.02, '#0b0d10'), 10.5, 2.56, TRR[1] + 0.03)); }
  // 📺 비디오 월 (뒤 유리 안쪽 · 3 × 2 · 유진 머리 위로 보임): 단타 차트 · 호가 · 시세판 · 히트맵 · 펀딩
  { const vw = [['scalp', 4], ['flow', 3], ['scalp', 5], ['book', 3], ['ticker', 5], ['deriv', 3]]; let i = 0;
    stat.add(at(rbox(3.95, 1.5, 0.06, 0.02, '#0b0d10'), 10.4, 1.62, TRR[1] + 0.04));
    for (const y of [1.98, 1.26]) for (const x of [9.12, 10.4, 11.68]) { const [kd, sd] = vw[i++]; const sm = jobMat(kd, sd), sc = mesh(new T.PlaneGeometry(1.22, 0.68), sm, false, false); at(sc, x, y, TRR[1] + 0.08); sc.userData.dyn = true; stat.add(sc); }
    stat.add(at(rbox(0.12, 0.9, 0.12, 0.02, '#1d2026'), 10.4, 0.45, TRR[1] + 0.12)); }
  // 🕒 세계 시계 셋 (왼쪽 유리 안쪽 · 서울 · 뉴욕 · 런던)
  { for (const [i, [nm, hh]] of [['SEOUL', 9], ['NEW YORK', 19], ['LONDON', 0]].entries()) { const ct = canvasTex(128, 150, g => { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 128, 150); g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(64, 60, 50, 0, 7); g.fill(); g.strokeStyle = '#2a2d33'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 60); const ah = (hh % 12) / 12 * Math.PI * 2; g.lineTo(64 + Math.sin(ah) * 28, 60 - Math.cos(ah) * 28); g.moveTo(64, 60); g.lineTo(64, 18); g.stroke(); g.fillStyle = '#3aa0ff'; g.font = 'bold 19px sans-serif'; g.textAlign = 'center'; g.fillText(nm, 64, 136); });
      const cm = mesh(new T.PlaneGeometry(0.42, 0.49), new T.MeshBasicMaterial({ map: ct, toneMapped: false }), false, false); cm.rotation.y = Math.PI / 2; at(cm, TRR[0] + 0.07, 1.95, 8.55 + i * 0.5); stat.add(cm); } }
  // 트레이더 휴식 의자 (앞 왼쪽) · 작은 탁자 · 에너지 음료
  { const s = new T.Group(), sm = '#262a33'; s.add(at(rbox(0.85, 0.4, 0.8, 0.1, sm), 0, 0.24, 0)); s.add(at(rbox(0.85, 0.6, 0.2, 0.08, sm), 0, 0.6, -0.32)); for (const sx of [-1, 1]) s.add(at(rbox(0.16, 0.5, 0.8, 0.06, sm), sx * 0.42, 0.38, 0)); s.add(at(mesh(new T.BoxGeometry(0.88, 0.02, 0.02), new T.MeshBasicMaterial({ color: '#3aa0ff', toneMapped: false }), false, false), 0, 0.06, 0.41)); s.position.set(8.1, 0, 9.15); s.rotation.y = Math.PI * 0.75; stat.add(s);
    stat.add(at(cyl(0.26, 0.26, 0.04, '#1d2026', 18), 9.15, 0.5, 9.4)); stat.add(at(cyl(0.04, 0.04, 0.48, '#1d2026', 8), 9.15, 0.25, 9.4)); stat.add(at(cyl(0.04, 0.04, 0.13, '#2fbf71', 10), 9.1, 0.58, 9.4)); stat.add(at(cyl(0.04, 0.04, 0.13, '#ffb020', 10), 9.22, 0.58, 9.35)); }
  { const rk = new T.Group(); rk.add(at(rbox(0.7, 1.9, 0.7, 0.04, '#1d2029'), 0, 0.95, 0)); const lm = new T.MeshBasicMaterial({ map: ledTex(), toneMapped: false }); const lp = mesh(new T.PlaneGeometry(0.5, 1.7), lm, false, false); at(lp, 0, 0.98, 0.356); lp.rotation.y = 0; rk.add(lp); rk.position.set(13.25, 0, 5.45); stat.add(rk); }
  stat.add(at(plant(0.85, '#2c2f36'), 13.3, 0, 9.4));
  // 👔 대표실 (왼쪽 앞 · 왼쪽은 벽 · 뒤·오른쪽 유리 + 나무 아랫판 · 문은 오른쪽): 깔개 · 큰 원목 책상(카메라 쪽을 보는 승우) · 책장 · 상패 · 소파 · 창문 · 벽 요약 화면
  glassBox(stat, CEOR[0], CEOR[1], CEOR[2], CEOR[3], 2.5, 'NE', gm, { side: 'E', at: CEOR[4], w: CEOR[5] });
  { const wd = M('#6b4a34', { r: 0.55 });
    stat.add(at(rbox(CEOR[2] - CEOR[0], 0.85, 0.1, 0.02, wd), (CEOR[0] + CEOR[2]) / 2, 0.43, CEOR[1]));
    for (const [z0, z1] of [[CEOR[1], CEOR[1] + CEOR[4]], [CEOR[1] + CEOR[4] + CEOR[5], CEOR[3]]]) stat.add(at(rbox(0.1, 0.85, z1 - z0, 0.02, wd), CEOR[2], 0.43, (z0 + z1) / 2)); }
  { const pq = canvasTex(256, 256, g => { for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const o = (j % 2) * 32; g.fillStyle = ['#6e4a33', '#7a5239', '#664430', '#73503a'][(i + j * 3) % 4]; g.fillRect(i * 64 - o, j * 32, 64, 32); g.fillRect(i * 64 - o + 256, j * 32, 64, 32); g.strokeStyle = 'rgba(30,18,10,.45)'; g.lineWidth = 2; g.strokeRect(i * 64 - o, j * 32, 64, 32); g.strokeRect(i * 64 - o + 256, j * 32, 64, 32); } });
    pq.wrapS = pq.wrapT = T.RepeatWrapping; pq.repeat.set(3.2, 2.0);
    const r = mesh(new T.BoxGeometry(CEOR[2] - CEOR[0] - 0.1, 0.03, CEOR[3] - CEOR[1] - 0.1), new T.MeshStandardMaterial({ map: pq, roughness: 0.6 }), false, true); at(r, (CEOR[0] + CEOR[2]) / 2, 0.03, (CEOR[1] + CEOR[3]) / 2); stat.add(r); }
  { const r = mesh(new T.BoxGeometry(4.2, 0.02, 3.0), rugM('#8a3b34', '#d8b46a'), false, true); at(r, (SEAT3.ACE[0] + SEAT3.CHIEF[0]) / 2 - 0.25, 0.05, SEAT3.ACE[1] + 0.1); stat.add(r); } // 깔개: 두 책상 사이
  // 책장 (왼쪽 벽) + 책 + 트로피 · 위 벽에 상패 액자 셋
  stat.add(at(rbox(0.5, 1.7, 2.2, 0.04, '#5a3d2b'), -FX + 0.27, 0.85, 6.85));
  for (const y of [0.55, 1.1, 1.62]) stat.add(at(rbox(0.46, 0.04, 2.1, 0.01, '#4a3222'), -FX + 0.3, y, 6.85));
  for (let i = 0; i < 12; i++) stat.add(at(rbox(0.3, 0.34 + (i % 3) * 0.05, 0.14, 0.02, ['#a65f3a', '#3f5f8a', '#d8c7a8', '#5b7f6a', '#7a2f3a'][i % 5]), -FX + 0.32, (i < 6 ? 0.75 : 1.3) + (i % 3) * 0.025, 6.0 + (i % 6) * 0.3 + (i < 6 ? 0 : 0.12)));
  { const gold = M('#e8b830', { m: 0.6, r: 0.3 }); stat.add(at(cyl(0.1, 0.06, 0.06, gold, 12), -FX + 0.3, 1.75, 7.6)); stat.add(at(cyl(0.025, 0.025, 0.16, gold, 8), -FX + 0.3, 1.86, 7.6)); stat.add(at(cyl(0.13, 0.05, 0.16, gold, 14), -FX + 0.3, 2.02, 7.6)); stat.add(at(rbox(0.22, 0.06, 0.16, 0.01, '#2a1d14'), -FX + 0.3, 1.72, 7.6)); }
  { const aw = canvasTex(96, 128, g => { g.fillStyle = '#3b2a1e'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#f7f0df'; g.fillRect(10, 10, 76, 108); g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(48, 46, 18, 0, 7); g.fill(); g.fillStyle = '#7a5a2a'; g.fillRect(22, 76, 52, 5); g.fillRect(28, 88, 40, 4); g.fillRect(28, 98, 40, 4); });
    const am = new T.MeshStandardMaterial({ map: aw, roughness: 0.6 });
    for (const z of [6.2, 6.9, 7.6]) { const f = mesh(new T.PlaneGeometry(0.46, 0.6), am, false, false); f.rotation.y = Math.PI / 2; at(f, -FX + 0.03, 2.35, z); stat.add(f); } }
  // 앞쪽 작은 창문 (왼쪽 벽)
  { const wm = new T.MeshStandardMaterial({ color: '#dfe9ee', emissive: '#eef5f8', emissiveIntensity: 0.55, roughness: 0.1 }); const pane = mesh(new T.PlaneGeometry(1.3, 1.1), wm, false, false); pane.rotation.y = Math.PI / 2; at(pane, -FX + 0.02, 1.95, 9.0); pane.userData.dyn = true; dyn.add(pane); win.push(wm);
    const fm = M('#2f2c29'); for (const dz of [-0.68, 0.68]) stat.add(at(mesh(new T.BoxGeometry(0.08, 1.2, 0.07), fm), -FX + 0.05, 1.95, 9.0 + dz)); for (const y of [1.38, 2.52]) stat.add(at(mesh(new T.BoxGeometry(0.1, 0.07, 1.44), fm), -FX + 0.05, y, 9.0)); }
  // 소파 (손님) · 낮은 탁자
  { const s = new T.Group(), sm = '#5a3a2c'; s.add(at(rbox(1.7, 0.42, 0.9, 0.12, sm), 0, 0.25, 0)); s.add(at(rbox(1.7, 0.55, 0.25, 0.1, sm), 0, 0.62, -0.34)); s.add(at(rbox(0.22, 0.6, 0.9, 0.1, sm), -0.85, 0.4, 0)); s.add(at(rbox(0.22, 0.6, 0.9, 0.1, sm), 0.85, 0.4, 0)); s.add(at(rbox(0.45, 0.32, 0.14, 0.07, '#d8b46a'), -0.4, 0.6, -0.15)); s.position.set(-13.05, 0, 9.05); s.rotation.y = Math.PI / 2; stat.add(s); }
  stat.add(at(cyl(0.38, 0.38, 0.05, '#4a3222', 20), -11.85, 0.42, 9.15)); stat.add(at(cyl(0.05, 0.05, 0.4, '#2a1d14', 8), -11.85, 0.2, 9.15)); stat.add(at(cyl(0.06, 0.05, 0.1, '#f4f1ec', 10), -11.75, 0.5, 9.1));
  // 벽 요약 화면 (승우 뒤 유리벽 안쪽)
  { const ws = mesh(new T.PlaneGeometry(1.9, 1.0), jobMat('ceo', 1), false, false); at(ws, -12.1, 1.9, CEOR[1] + 0.09); ws.userData.dyn = true; stat.add(ws); stat.add(at(rbox(2.0, 1.1, 0.05, 0.02, C.mon), -12.1, 1.9, CEOR[1] + 0.06)); }
  stat.add(at(plant(0.9, '#cfc1ad'), -6.85, 0, 9.6));
  { const cz = M('#4f3727', { r: 0.5 }); stat.add(at(rbox(2.3, 0.72, 0.46, 0.03, cz), -12.1, 0.36, CEOR[1] + 0.3)); stat.add(at(rbox(2.36, 0.05, 0.5, 0.02, '#6b4a34'), -12.1, 0.74, CEOR[1] + 0.3)); for (const dx of [-0.75, 0, 0.75]) stat.add(at(rbox(0.12, 0.025, 0.02, 0.008, '#c9a24a'), -12.1 + dx, 0.5, CEOR[1] + 0.54));
    stat.add(at(sphere(0.17, '#3f7fb0', false), -11.3, 1.03, CEOR[1] + 0.3)); stat.add(at(cyl(0.02, 0.02, 0.12, '#c9a24a', 6), -11.3, 0.82, CEOR[1] + 0.3)); stat.add(at(cyl(0.09, 0.11, 0.04, '#c9a24a', 12), -11.3, 0.78, CEOR[1] + 0.3));
    stat.add(at(rbox(0.36, 0.26, 0.04, 0.01, '#c9a24a'), -12.9, 0.92, CEOR[1] + 0.32)); stat.add(at(rbox(0.3, 0.2, 0.01, 0.005, '#f4efe2'), -12.9, 0.92, CEOR[1] + 0.345)); }
  { const ds = canvasTex(256, 72, q => { q.fillStyle = '#2a1d14'; q.fillRect(0, 0, 256, 72); q.strokeStyle = '#d9a92c'; q.lineWidth = 4; q.strokeRect(4, 4, 248, 64); q.fillStyle = '#e8c25a'; q.font = 'bold 38px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('대표실', 128, 38); });
    const sg = mesh(new T.PlaneGeometry(0.9, 0.26), new T.MeshStandardMaterial({ map: ds, roughness: 0.4 }), false, false); sg.rotation.y = Math.PI / 2; at(sg, CEOR[2] + 0.07, 2.22, CEOR[1] + CEOR[4] + CEOR[5] / 2); stat.add(sg); }
  { const cs = '#3a2a1f'; stat.add(at(cyl(0.025, 0.025, 1.7, cs, 8), -6.85, 0.85, 5.8)); stat.add(at(cyl(0.2, 0.22, 0.03, cs, 14), -6.85, 0.02, 5.8)); stat.add(at(rbox(0.3, 0.5, 0.18, 0.06, '#2c3550'), -6.85, 1.38, 5.85)); }
  { const lm = new T.MeshBasicMaterial({ color: '#ffe9b8', toneMapped: false }); stat.add(at(cyl(0.18, 0.18, 0.03, '#2a1d14', 14), -10.55, 0.02, 5.78)); stat.add(at(cyl(0.02, 0.02, 1.55, '#c9a24a', 8), -10.55, 0.8, 5.78)); stat.add(at(mesh(new T.CylinderGeometry(0.16, 0.24, 0.3, 16, 1, true), lm, false, false), -10.55, 1.65, 5.78)); }
  // 📚 v228.41 복기·매도실 (3줄 왼쪽 칸 · 옛 작은 회의 탁자 자리): 유리 네 벽 (문 남쪽) · 남색 바닥 · 긴 탁자 · 의자 6 · 화이트보드(그림은 매 프레임 아님 · 내용이 바뀔 때만) · 문 위 이름판
  const rvb = rvRoom(stat, gm);
  let lmb = null; try { lmb = lmBoard3(kit3(T), stat); } catch { lmb = null; } // 📌 v228.125 연구소 메모 코르크 판 · B1 계단
  // ☕ 앞 가운데: 안내 데스크 · 커피 · 정수기
  stat.add(at(rbox(3.0, 0.9, 0.7, 0.05, M('#b78a5e', { r: 0.55 })), RECEP3[0], 0.45, RECEP3[1])); stat.add(at(rbox(3.04, 0.05, 0.74, 0.02, '#f2ede6'), RECEP3[0], 0.92, RECEP3[1]));
  stat.add(at(cyl(0.12, 0.1, 0.22, '#2e2e30', 14), SPOT3.coffee[3][0], 1.06, RECEP3[1])); for (let i = 0; i < 3; i++) stat.add(at(cyl(0.05, 0.045, 0.1, '#f4f1ec', 10), RECEP3[0] + 0.4 + i * 0.18, 1.0, RECEP3[1] + 0.05));
  { const wc = new T.Group(); wc.add(at(rbox(0.45, 1.0, 0.45, 0.05, '#f3f1ee'), 0, 0.5, 0)); const bt = mesh(new T.CylinderGeometry(0.17, 0.17, 0.45, 16), new T.MeshStandardMaterial({ color: '#8cc5ea', transparent: true, opacity: 0.85, roughness: 0.1 })); bt.position.y = 1.24; bt.userData.dyn = true; wc.add(bt); wc.position.set(COOL3[0], 0, COOL3[1]); stat.add(wc); }
  // 🚶 화장실 문 (뒤 벽 왼쪽 · 산책 장소) — 문틀 · 문 · 손잡이 · 남녀 표시 판 (오리지널)
  { const d = new T.Group(); d.add(at(rbox(1.12, 2.22, 0.1, 0.02, '#5b4636'), 0, 1.11, 0)); d.add(at(rbox(0.96, 2.1, 0.06, 0.02, '#cfd9e2'), 0, 1.06, 0.05));
    d.add(at(sphere(0.045, '#c9a24a', false), 0.36, 1.05, 0.1));
    const sg = mesh(new T.PlaneGeometry(0.42, 0.26), new T.MeshStandardMaterial({ map: wcTex(), roughness: 0.6 }), false, false); at(sg, 0, 1.72, 0.085); d.add(sg);
    d.position.set(WC3[0], 0, WC3[1] + 0.06); stat.add(d); }
  for (const [x, z, s] of PLANTS3) stat.add(at(plant(s), x, 0, z));
  // 🛋 앞 가운데 손님 대기 소파 (트레이딩룸 문 쪽 · 빈 바닥 채움) · 작은 탁자 · 신문
  { const s = new T.Group(), sm = '#4f6f8a'; s.add(at(rbox(1.9, 0.4, 0.8, 0.12, sm), 0, 0.24, 0)); s.add(at(rbox(1.9, 0.5, 0.22, 0.1, sm), 0, 0.6, 0.3)); for (const sx of [-1, 1]) s.add(at(rbox(0.2, 0.55, 0.8, 0.08, sm), sx * 0.95, 0.36, 0)); s.add(at(rbox(0.4, 0.3, 0.12, 0.06, '#e8c25a'), 0.45, 0.58, 0.18)); s.position.set(4.2, 0, 9.3); stat.add(s);
    stat.add(at(cyl(0.32, 0.32, 0.04, '#f2ede6', 20), 2.75, 0.46, 9.2)); stat.add(at(cyl(0.04, 0.04, 0.44, '#2f2f2f', 8), 2.75, 0.23, 9.2)); stat.add(at(rbox(0.32, 0.015, 0.22, 0.005, '#e9e4da'), 2.72, 0.49, 9.18)); stat.add(at(plant(0.75), 5.6, 0, 9.45)); }
  { stat.add(at(cyl(0.34, 0.36, 0.36, M('#c9a47e', { r: 0.9 }), 24), 1.6, 0.18, 9.3)); stat.add(at(mesh(new T.TorusGeometry(0.33, 0.035, 8, 24), '#b38b65'), 1.6, 0.36, 9.3).rotateX(Math.PI / 2)); }
  return { scene, stat, dyn, win, leds: [], hands, tick, board, rvb, lmb };
}
const BOARD3 = [12.6, -FZ3 + 0.45];

// 자리 책상 (도현 빼기 켬/끔마다 다시 만듦) · 강혁·동헌은 토론방 의자라 책상 없음
function buildDesks(L) {
  const g = new T.Group(), screens = {}, chairList = {};
  let seed = 1;
  for (const k of Object.keys(L.seats)) {
    const s = SEAT3[k]; if (!s || !(s[2] in ROT) || GONE3.has(k)) continue; // 회의실 자리는 탁자 의자 (책상 없음)
    const u = new T.Group(), o = s[3] || {};
    const { g: dg, screens: sc } = o.exec ? execDesk(o) : o.trade ? tradeDesk(o, seed++) : desk3({ ...o, seed: seed++ }); u.add(dg);
    const style = k === 'ACE' ? '#3a2620|1' : k === 'DESK' ? '#1d2230|' : C.chair + '|';
    (chairList[style] ||= []).push({ k, x: s[0], z: s[1], ry: ROT[s[2]], bk: seatBack(o) }); // 🪑 의자는 따로 (일어날 때 뒤로 밀림)
    u.position.set(s[0], 0, s[1]); u.rotation.y = ROT[s[2]]; g.add(u);
    screens[k] = sc;
  }
  // 🪑 v228.18 의자: 모양마다 한 번만 합쳐 InstancedMesh (그리기 횟수 거의 그대로) · 자리마다 뒤로 미는 거리만 바꿈
  const chairs = {};
  for (const [style, list] of Object.entries(chairList)) {
    const [col, high] = style.split('|'), parts = bake(chair3(col, !!high)).children;
    const inst = parts.map(m => { const im = new T.InstancedMesh(m.geometry, m.material, list.length); im.castShadow = m.castShadow; im.receiveShadow = m.receiveShadow; im.frustumCulled = false; im.userData.dyn = true; g.add(im); return im; });
    list.forEach((it, i) => { chairs[it.k] = { ...it, inst, i, slide: -1 }; setChair(chairs[it.k], 0); });
  }
  return { g, screens, chairs };
}
// 의자 자리 = 책상 + (책상에서 사람 쪽으로 bk + 민 거리) · 바뀔 때만 고침
const chairObj = { o: null };
export const CHAIR_SLIDE = 0.42;
function setChair(ch, slide) {
  if (Math.abs(ch.slide - slide) < 1e-3) return false;
  ch.slide = slide;
  const o = chairObj.o || (chairObj.o = new T.Object3D()), d = ch.bk + slide;
  o.position.set(ch.x + Math.sin(ch.ry) * d, 0, ch.z + Math.cos(ch.ry) * d); o.rotation.set(0, ch.ry, 0); o.updateMatrix();
  for (const im of ch.inst) { im.setMatrixAt(ch.i, o.matrix); im.instanceMatrix.needsUpdate = true; }
  return true;
}
// 👔 대표 책상: 두꺼운 원목 상판 · 앞판(카메라 쪽) · 서랍장 둘 · 결재 서류(도장) · 노트북 · 금색 명패(앞) · 펜꽂이
function execDesk({ w = 2.3, d = 1.05 } = {}) {
  const g = new T.Group(), screens = [], wd = M('#6b4a34', { r: 0.5 }), dk = M('#4f3727', { r: 0.55 });
  g.add(at(rbox(w, 0.09, d, 0.035, wd), 0, 0.78, 0));
  g.add(at(rbox(w - 0.1, 0.62, 0.06, 0.02, dk), 0, 0.43, -d / 2 + 0.06));
  for (const sx of [-1, 1]) { g.add(at(rbox(0.52, 0.72, d - 0.12, 0.03, dk), sx * (w / 2 - 0.32), 0.37, 0)); for (const y of [0.22, 0.46, 0.66]) g.add(at(rbox(0.12, 0.025, 0.02, 0.008, '#c9a24a'), sx * (w / 2 - 0.32), y, -d / 2 + 0.04)); }
  const doc = jobMat('approve', 2), dm = mesh(new T.PlaneGeometry(0.62, 0.42), doc, false, false); dm.rotation.x = -Math.PI / 2; dm.rotation.z = Math.PI; at(dm, 0.05, 0.831, -0.02); dm.userData.dyn = true; g.add(dm); screens.push(doc);
  const lap = new T.Group(); lap.add(at(rbox(0.5, 0.02, 0.34, 0.01, '#b9bcc2'), 0, 0.84, 0.1)); const lid = at(rbox(0.5, 0.34, 0.02, 0.01, '#b9bcc2'), 0, 1.0, -0.08); lid.rotation.x = 0.2; lap.add(lid); lap.add(at(sphere(0.035, '#f2efe9', false), 0, 1.02, -0.1)); lap.position.set(-0.72, 0, 0.05); lap.rotation.y = 0.25; g.add(lap);
  const pt = canvasTex(256, 64, q => { q.fillStyle = '#d9a92c'; q.fillRect(0, 0, 256, 64); q.fillStyle = '#2a1d14'; q.font = 'bold 34px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('대표 · 승우', 128, 34); });
  g.add(at(rbox(0.66, 0.15, 0.08, 0.02, M('#e8b830', { m: 0.6, r: 0.3 })), 0.1, 0.9, -d / 2 + 0.12));
  const pm = mesh(new T.PlaneGeometry(0.62, 0.14), new T.MeshStandardMaterial({ map: pt, roughness: 0.35, metalness: 0.3 }), false, false); pm.rotation.y = Math.PI; at(pm, 0.1, 0.9, -d / 2 + 0.075); g.add(pm);
  g.add(at(cyl(0.06, 0.05, 0.14, '#2a1d14', 10), 0.82, 0.89, 0.15)); for (const dx of [-0.02, 0.02]) g.add(at(cyl(0.008, 0.008, 0.16, dx > 0 ? '#c9a24a' : '#d23a32', 6), 0.82 + dx, 1.0, 0.15));
  g.add(at(cyl(0.05, 0.045, 0.1, '#f2efe9', 10), 0.55, 0.88, 0.25));
  return { g, screens };
}
// 🎯 트레이딩 책상: 짙은 상판 + 파란 LED 띠 · 사람을 둘러싼 둥근 모니터 2줄 × 3 (단타 차트·호가·시세판) · 키보드 둘
function tradeDesk({ w = 3.0, d = 1.0 } = {}, seed = 1) {
  const g = new T.Group(), screens = [], bk = seatBack({ d });
  g.add(at(rbox(w, 0.07, d, 0.03, '#2a2d33'), 0, 0.76, 0));
  g.add(at(mesh(new T.BoxGeometry(w - 0.1, 0.025, 0.02), new T.MeshBasicMaterial({ color: '#3aa0ff', toneMapped: false }), false, false), 0, 0.74, d / 2 + 0.005));
  for (const sx of [-1, 1]) g.add(at(rbox(0.07, 0.74, d - 0.08, 0.02, '#1d2026'), sx * (w / 2 - 0.08), 0.37, 0));
  const kinds = [['scalp', 1], ['scalp', 2], ['book', 2], ['scalp', 3]];
  let i = 0;
  for (const a of [-1.12, -0.42, 0.3, 0.98]) { // 사람을 둘러싼 둥근 모니터 4대 (낮게 · 뒤 비디오 월이 머리 위로 보임)
    const [kd, sd] = kinds[i++], m = new T.Group(), R = 1.3;
    m.add(at(rbox(0.74, 0.5, 0.05, 0.02, C.mon), 0, 0, 0));
    const sm = jobMat(kd, sd + seed), sc = mesh(new T.PlaneGeometry(0.69, 0.45), sm, false, false); at(sc, 0, 0, 0.028); sc.userData.dyn = true; m.add(sc); screens.push(sm);
    m.add(at(rbox(0.06, 0.3, 0.05, 0.02, C.mon), 0, -0.36, -0.03));
    m.position.set(Math.sin(a) * R, 1.13, bk - Math.cos(a) * R); m.rotation.y = -a; g.add(m);
  }
  { const hs = new T.Group(); hs.add(at(mesh(new T.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), '#1d2026'), 0, 0.1, 0)); for (const sx of [-1, 1]) hs.add(at(cyl(0.045, 0.045, 0.04, '#9be05a', 10).rotateZ(Math.PI / 2), sx * 0.1, 0.1, 0)); hs.position.set(w / 2 - 0.45, 0.8, 0.2); g.add(hs); }
  g.add(at(rbox(0.5, 0.025, 0.16, 0.01, '#3a3e46'), -0.2, 0.81, 0.18)); g.add(at(rbox(0.36, 0.025, 0.14, 0.01, '#3a3e46'), 0.42, 0.81, 0.16));
  g.add(at(cyl(0.05, 0.045, 0.1, '#2fbf71', 10), w / 2 - 0.25, 0.85, 0.25));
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
    renderer.setPixelRatio(prMax()); // 🖥 v228.197 화면 그대로 선명하게 (최대 3배 · 느리면 저절로 내림)
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
    wrap.appendChild(renderer.domElement);
    return makeRenderer(office, host, wrap, renderer);
  } catch (e) { try { renderer.dispose(); } catch { /* 이미 */ } wrap.remove(); throw e; }
}

// 🖥 v228.197 선명도: 폰 화면 배율 그대로 (최대 3) · 그림이 밀리면 (평균 간격 > 44ms · 40장) 0.5씩 내림 (최소 1.5) · 다시 올리지 않음 (왔다 갔다 안 함)
export const PR = Object.freeze({ max: 3, min: 1.5, step: 0.5, slowMs: 44, n: 40 });
export const prMax = (d = globalThis.devicePixelRatio) => Math.min(PR.max, Math.max(1, +d || 1));
export function prGov(cur, dpr = globalThis.devicePixelRatio) {
  let pr = cur, sum = 0, n = 0; const floor = Math.min(PR.min, prMax(dpr));
  return { get pr() { return pr; }, push(dt) { if (!(dt > 0) || dt >= 190) { sum = n = 0; return 0; } sum += dt; if (++n < PR.n) return 0; const slow = sum / n > PR.slowMs; sum = n = 0; if (!slow || pr <= floor) return 0; pr = Math.max(floor, pr - PR.step); return pr; } };
}
// 카메라 높이 (사무실만 조금 위에서 → 자리가 위아래로 벌어져 크게 보임 · B1 은 ELEV 그대로)
export const ELEV_OFF = 1.2;
// 카드 비율 (시안 358×300) · 카메라 확대·이동 (시안 값)
export const CARD_RATIO = 300 / 358, CAM = { zoom: 1.0, panX: -0.35, panY: 1.0 };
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
    if (desks) { const keep = new Set(Object.values(SCREENS)); desks.g.traverse(o => { for (const m of [].concat(o.material || [])) if (m.map && !keep.has(m.map)) m.map.dispose(); }); } // 👔 명패 그림처럼 책상만 쓰는 그림도 정리 (직무 화면 그림은 SCREENS 공유라 남김)
    if (desks) { scene.remove(desks.g); disposeTree(desks.g, isShared); } // 화면 재료(모니터마다 새것)도 정리 · 그림은 SCREENS 공유
    const d = buildDesks(office.L); deskZo = office.zo;
    const bk = bake(d.g); const all = new T.Group(); all.add(bk, d.g);
    desks = { g: all, screens: d.screens, chairs: d.chairs }; scene.add(all);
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
    Object.assign(c, { k, ring, rg, gl, sit: 1, yaw: sp.yaw, ph: 0, walkAmt: 0, pos: { x: sp.x, z: sp.z }, path: [], goal: sp.key, way: sp.way || null, crumbs: [], cr: 0, dx: 0, dz: 0, home: sp.key === 'seat' && !!(sp.desk || SEAT3[k]), seed: (k.charCodeAt(0) * 7 + k.length * 13) % 17 });
    c.root.traverse(o => { if (o.isMesh && o.geometry.parameters?.radius < 0.08) o.castShadow = false; });
    return c;
  };
  const kitty = cat(); scene.add(kitty.g);
  // 🚶🐈 v228.18 쉬는 시간 · 고양이 (그림만 · 결정은 초당 2번) · 🧘 동작 줄이기면 안 돌아다님 · 미리보기: localStorage pt.o3life = fast
  const calm = (() => { try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
  const fast = (() => { try { return globalThis.localStorage?.getItem('pt.o3life') === 'fast'; } catch { return false; } })();
  const seed0 = (Math.random() * 2 ** 31) | 0;
  const life = mkLife(seed0, { ...(fast ? LIFE_FAST : {}), off: calm });
  const homeOf = k => { const c = chars[k], s = c && seatSpot(k); return !!(s && c.home && !c.path.length && c.goal === 'seat' && c.sit > 0.95); };
  const awayFrom = k => { const c = chars[k], s = seatSpot(k), w = life.who[k], p = office.people[k]; return !!(c && s && Math.hypot(c.pos.x - s.x, c.pos.z - s.z) > 0.6 && ((w && (w.ph === 'go' || w.ph === 'stay')) || (p?.away && p.away.phase !== 'back'))); };
  const catWorld = {
    net: NET3, spot: catSpot3, clear: clear3, staff: [],
    options: () => {
      const o = [['lobby', 3], ['lobbyL', 2], ['pouf', 1.6], ['sofa', 1.6], ['window', 1], ['rug', 1], ['trade', 0.7], ['aisle', 1.5]];
      const empty = ROW3.filter(k => chars[k] && awayFrom(k)), seated = ROW3.filter(k => homeOf(k));
      if (empty.length) o.push(['desk:' + empty[Math.floor(Math.random() * empty.length)], 2.5]);
      if (seated.length) o.push(['rub:' + seated[Math.floor(Math.random() * seated.length)], 1.3]);
      if (homeOf('ACE')) o.push(['ace', 1]);
      return o;
    },
    ok: name => { const [kd, k] = String(name).split(':'); return kd === 'desk' ? awayFrom(k) : kd === 'rub' ? homeOf(k) : kd === 'ace' ? homeOf('ACE') : true; },
    petter: k => { const w = life.who[k]; if (!w || w.spot !== 'pet' || (w.ph !== 'go' && w.ph !== 'stay')) return 'gone'; return w.ph === 'stay' && chars[k] && !chars[k].path.length ? 'here' : 'coming'; },
  };
  const kat = mkCat(seed0 + 1, catWorld, 'lobby'); kat.calm = calm;
  let lifeAcc = 0, catAcc = 0, meowEl = null, dead = false;
  const paperGeo = new T.BoxGeometry(0.2, 0.012, 0.26), paperMat = M('#fffbe8', { r: 0.9 }), papers = [];
  const ptsGeo = new T.BufferGeometry(), PMAX = 160;
  ptsGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(PMAX * 3), 3)); ptsGeo.setAttribute('color', new T.BufferAttribute(new Float32Array(PMAX * 3), 3));
  const pts = new T.Points(ptsGeo, new T.PointsMaterial({ size: 4 * prMax(), sizeAttenuation: false, vertexColors: true, toneMapped: false, transparent: true }));
  pts.frustumCulled = false; scene.add(pts);
  const carry3 = carryMeshes(scene); // 📄 v226.18
  const memo3 = memoMeshes(scene); // 📝 v228.41 수칙 메모 (든 것만)
  let lmv = null; // 📌 v228.125 🔬 은호 (메모 붙이러 · 이름표 층이 생긴 뒤 만듦)
  let rvAcc = 1e9; // 📚 화이트보드: 0.5초에 한 번 내용 확인 · 바뀔 때만 다시 그림
  // 카메라: 정사영 아이소메트릭 · 판 전체를 카드 폭에 맞춤 (시안과 같은 계산) · 🔍 확대
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  cam.position.copy(new T.Vector3(1, ELEV_OFF, 1).normalize().multiplyScalar(60)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const ext = (() => {
    const inv = cam.matrixWorldInverse; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const x of [-FX3 - 0.6, FX3 + 0.4]) for (const z of [-FZ3 - 0.6, FZ3 + 0.4]) for (const y of [-0.9, WH3 + 0.1]) { const q = new T.Vector3(x, y, z).applyMatrix4(inv); a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); }
    return { cx: (a + b) / 2, cy: (c + d) / 2, w: b - a, h: d - c };
  })();
  // 🏆 v226.13 3D 결과 연출 (회의 탁자 위 🪧 나무 간판 + 알약 · 💡 조명) — fx3d.js · 🔍 확대·작은 폰이면 화면 안으로 줄이고 옮김
  const rfx = makeFx(T, { scene, cam, lights: [hemi, key], table: DEB_T, ov: office.ov, box: host, view: () => ({ w: BW, h: BH }) });
  let zoom = 1, BW = 0, BH = 0, lastPillAt = 0, panX = 0, panY = 0; // ✋ v228.197 확대하면 손가락으로 밀어 보기
  const gov = prGov(renderer.getPixelRatio());
  scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m.map) m.map.anisotropy = 4; }); // 비스듬한 벽·바닥 그림 또렷하게
  const fit = () => {
    BW = Math.max(100, host.clientWidth || wrap.clientWidth || 358);
    BH = Math.round(BW * CARD_RATIO);
    wrap.style.height = BH + 'px';
    renderer.setSize(BW, BH, true); aim();
  };
  const aim = () => {
    let w = ext.w, h = ext.h; const asp = BW / BH;
    if (w / h > asp) h = w / asp; else w = h * asp;
    const zm = CAM.zoom * zoom * 0.985; w /= zm; h /= zm;
    if (zoom > 1) { const mx = Math.max(0, (ext.w - w) / 2 + 0.5), my = Math.max(0, (ext.h - h) / 2 + 1.5); panX = Math.max(-mx, Math.min(mx, panX)); panY = Math.max(-my, Math.min(my, panY)); } else panX = panY = 0;
    const cx = ext.cx + CAM.panX + panX, cy = ext.cy + CAM.panY + (zoom > 1 ? 1.2 : 0) + panY;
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
  zb.addEventListener('click', ev => { ev.stopPropagation(); zoom = zoom > 1 ? 1 : 1.6; zb.textContent = zoom > 1 ? '🔍 전체' : '🔍 확대'; cvEl.style.touchAction = zoom > 1 ? 'none' : ''; fit(); });
  ov.appendChild(zb);
  // ✋ 확대했을 때만 밀기 (전체 보기에선 화면 스크롤 그대로) · 민 뒤의 손 떼기는 누르기로 안 침
  const cvEl = renderer.domElement; let drag = null, dragAt = 0;
  const dDown = ev => { drag = zoom > 1 && ev.isPrimary !== false ? { x: ev.clientX, y: ev.clientY, m: 0 } : null; };
  const dMove = ev => { if (!drag) return; const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = ev.clientX; drag.y = ev.clientY; if (drag.m < 6) return; dragAt = performance.now(); const u = (cam.right - cam.left) / BW; panX -= dx * u; panY += dy * u; aim(); };
  const dUp = () => { drag = null; };
  cvEl.addEventListener('pointerdown', dDown); cvEl.addEventListener('pointermove', dMove); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) cvEl.addEventListener(n, dUp);
  const pills = {}, tags = {};
  try { lmv = lmVisitor3(kit3(T), scene, layer, (x, y, z) => proj(x, y, z), { board: room.lmb, calm }); } catch { lmv = null; }
  const mkPill = k => {
    const e = document.createElement('div'); e.className = 'o3pill' + (k === 'ACE' ? ' gold' : ''); e.dataset.k = k;
    e.innerHTML = '<i></i><b></b><span class="lt" role="img" hidden></span><span class="t"></span>'; // 📱 v228.71 🟢🟡🔴 는 따로 (크게 · 뜻 aria-label)
    layer.appendChild(e);
    return { e, dot: e.firstChild, nm: e.children[1], lt: e.children[2], tm: e.children[3], w: 0, h: 0, txt: '', col: '', left: 0, top: 0 };
  };
  const mkTag = k => { const e = document.createElement('div'); e.className = 'o3tag'; layer.appendChild(e); return { e, txt: '', cls: '', k }; };
  // 누르기: 사람(가장 가까운 머리~몸) · 화이트보드 · 고양이
  // 🧭 v228.111 방 바닥(네 모서리를 화면에 비춘 네모) 안을 눌렀나
  const inRoom2D = ([x0, z0, x1, z1], px, py) => { const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => proj(a, 0, b)); let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const a = P[i], b = P[j]; if ((a.y > py) !== (b.y > py) && px < (b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const onTap = ev => {
    if (performance.now() - dragAt < 350) return; // ✋ 방금 민 것
    const r = renderer.domElement.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = null, bd = 30;
    for (const [k, c] of Object.entries(chars)) {
      const P = c.root.position;
      for (const hy of [1.0, 1.7]) { const q = proj(P.x, hy, P.z), d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = k; } }
    }
    const b = boardRect(); if (b && x >= b.l && x <= b.r && y >= b.t && y <= b.b && !(best && bd < 12)) { office.onBoard?.(); return; }
    for (const [k, pl] of Object.entries(pills)) if (x >= pl.left && x <= pl.left + pl.w && y >= pl.top && y <= pl.top + pl.h) { office.tapWho(k); return; }
    if (best) { office.tapWho(best); return; }
    if (office.onRoom && room.lmb?.hit(proj, x, y)) { office.onRoom('RVR'); return; } // 📌 v228.125 코르크 판 → 복기·매도실 시트 (메모 게시판 포함)
    { const q = proj(kat.x, kat.y + 0.3, kat.z); if (Math.hypot(q.x - x, q.y - y) >= 24 && office.onRoom && inRoom2D(RVR, x, y)) { office.onRoom('RVR'); return; } } // 🧭 v228.111 복기·매도실 바닥을 누르면 마지막 유진·지훈 복기
    const q = proj(kat.x, kat.y + 0.3, kat.z); if (Math.hypot(q.x - x, q.y - y) < 24) { catMeow(kat, t); office.tapCat(); dirty = true; } // 🐾 야옹 (작게 뛰며 '야옹')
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
  // 매 프레임
  let t = 0, frameN = 0, hourAt = -1, tickText = null, tickOff = 0;
  const angTo = (c, q) => { let r = Math.atan2(q.x - c.pos.x, q.z - c.pos.z) - c.yaw; while (r > Math.PI) r -= 2 * Math.PI; while (r < -Math.PI) r += 2 * Math.PI; return r; };
  const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
  const colTmp = new T.Color(), SPEED = 2.4;
  // 🏃 v228.38 회의가 시작되면 쉬던 사람은 뛰어감 · '!' · 컵 내려놓기 (그림만 · 🧘 동작 줄이기면 그냥 걸음)
  let meetWas = false, lastFrame = -1e9;
  const CUP3 = { coffee: [-2.55, 1.01, RECEP3[1] - 0.25], water: [COOL3[0] + 0.17, 1.07, COOL3[1] - 0.17] }, cupsOn = {}; // 내려놓은 컵 자리 (안내 데스크 · 정수기 위)
  const CUP_COL = { coffee: '#c8643f', water: '#9fd3ee' }; // ☕ 머그 · 💧 종이컵 (데스크·바닥과 구별)
  const rushGo = (k, now) => { const c = chars[k]; if (!c || calm) return; const cup = cupSpot(c.path.length ? '' : c.goal); c.rush = rushStart(now, cup); dirty = true; };
  const handCup = (c, spot) => { if (!c.cup) { const A = c.arms.find(a => a.s > 0) || c.arms[0]; c.cup = at(cyl(0.065, 0.055, 0.13, CUP_COL.coffee, 10), 0, -0.26, 0.05); c.cup.visible = false; A.el.add(c.cup); } if (spot && CUP_COL[spot]) c.cup.material = M(CUP_COL[spot]); return c.cup; };
  const dropCup = (spot, now) => { const q = CUP3[spot]; if (!q) return; const m = cupsOn[spot] || (cupsOn[spot] = cyl(0.065, 0.055, 0.13, CUP_COL[spot] || CUP_COL.coffee, 10)); if (!m.parent) scene.add(m); m.position.set(q[0], q[1], q[2]); m.visible = true; m.userData.until = now + RUSH.cup; };
  const bangs = {}, cu0 = c => !!c.cup?.visible; // 이미 든 컵은 색 그대로
  function frame(dt) {
    t += dt; frameN++;
    const npr = gov.push(dt); if (npr) { renderer.setPixelRatio(npr); pts.material.size = 4 * npr; dirty = true; }
    const o = office, ot = o.t;
    syncDesks();
    for (const k of Object.keys(chars)) if (!o.people[k]) { const c = chars[k]; scene.remove(c.root, c.ring); disposeTree(c.root, isShared); disposeTree(c.ring, () => false); delete chars[k]; delete anchors[k]; pills[k]?.e.remove(); delete pills[k]; tags[k]?.e.remove(); delete tags[k]; bangs[k]?.remove(); delete bangs[k]; dirty = true; }
    let moving = false;
    const k1 = Math.min(1, dt / 1000 * 10), k2 = Math.min(1, dt / 1000 * 6), kTurn = Math.min(1, dt / 1000 * 7), kSit = dt / 520; // 🪑 앉기·일어나기 ≈ 0.5초
    const lifeDue = lifeAcc + dt >= 500, lifeStaff = lifeDue ? {} : null, catNear = kat.y < 0.1; // 결정 차례일 때만 모음 (매 프레임 새 객체 안 만듦)
    lastFrame = performance.now();
    // 🏃 회의가 막 시작됨 → 쉬던 사람 모두 부름 (뛰어서 자리·회의 자리로)
    let meetNow = false; for (const p of Object.values(o.people)) if (p.atMeet || p.atSell) { meetNow = true; break; }
    if (meetRise(meetWas, meetNow)) for (const r of lifeRecall(life, t, kat)) rushGo(r.k, t);
    meetWas = meetNow;
    for (const [k, p] of Object.entries(o.people)) {
      if (GONE3.has(k)) continue; // 🧹 도현·성안 (미리보기에서 회사에서 빠짐)
      const c = chars[k] || (chars[k] = mkChar(k));
      // 🚶 v194 걷기는 3D 쪽에서: 상태(자리·회의·매도 회의)가 바뀌면 그 자리까지 길을 따라 걸어감
      let sp = spotOf(k, p);
      // 🚶 v228.18 쉬는 시간: 일·회의·말이 없고 있어야 할 곳이 자기 자리면 → life3d 가 고른 곳 (부르면 바로 끝 → 지나온 길을 되짚어 그쪽으로)
      const ss = seatSpot(k), free = sp.key === 'seat' && !!ss && !p.busy && !(p.talkUntil > ot) && !p.carry && !p.hidden;
      const inM = !!(p.atMeet || p.atSell); // 🏃 나중에 회의에 불린 사람도 쉬던 중이면 뛰어감
      if (inM && !c.inM) for (const r of lifeRecall(life, t, kat, [k])) rushGo(r.k, t);
      c.inM = inM;
      if (lifeDue) lifeStaff[k] = { free, home: homeOf(k), goal: c.goal, walking: c.path.length > 0, x: ss?.x ?? c.pos.x, z: ss?.z ?? c.pos.z };
      const lw = free ? lifeWant(life, k) : null;
      if (lw) {
        const w = life.who[k]; let v = w.sp;
        if (!v) { v = lw.spot === 'host' ? hostSpot3(k, life.who[lw.with]?.sp) : lifeSpot3(k, lw.spot, lw.with, lw.spot === 'pet' ? kat.petSpot : null); if (v) w.sp = v; else if (lw.spot !== 'host') { if (kat.petBy === k) kat.petBy = null; lifeDrop(life, k, t); } }
        if (v) sp = v;
      }
      aim3(c, k, sp);
      let want = sp.yaw, walking = false;
      const ru = c.rush; let putting = false;
      if (ru && ru.cup && t >= ru.go) { dropCup(ru.cup, t); ru.cup = null; } // ☕ 컵을 데스크·정수기 위에 내려놓고 뜀
      if (c.path.length) {
        moving = true;
        putting = !!ru && t < ru.go;
        if (c.sit < 0.3 && c.cr < 0.2 && !putting) { const w = walk3(c, dt / 1000 * SPEED * rushMul(ru, t)); if (w !== null) want = w; walking = c.path.length > 0; } // 일어난 뒤 걸음 (🏃 회의면 2배)
        else want = c.yaw;
      }
      if (ru && ((!c.path.length && t >= ru.go) || !rushOn(ru, t))) c.rush = null; // 도착하면 끝
      const running = walking && !!c.rush;
      c.runAmt = (c.runAmt || 0) + ((running ? 1 : 0) - (c.runAmt || 0)) * k1;
      const holdCup = (cupHeld(c.goal, c.path.length > 0) && c.sit < 0.05) || (putting && !!ru.cup);
      if (holdCup || c.cup) { const cu = handCup(c, holdCup && !cu0(c) ? (putting ? ru.cup : cupSpot(c.goal)) : null); if (cu.visible !== holdCup) { cu.visible = holdCup; dirty = true; } }
      const seated = !c.path.length;
      // 앉는 곳: 자기 자리·회의 자리·복기·보고서 · 소파 같은 쉬는 의자 (정수기·커피·수다·창가는 서서)
      const sitHere = seated && !sp.stand && !sp.crouch && (sp.sit || !/^(life:|away:(water|coffee|window|chat|wc))/.test(sp.key));
      const st0 = c.sit;
      c.yaw = lerpAng(c.yaw, want, kTurn);
      c.sit = Math.max(0, Math.min(1, c.sit + (sitHere ? kSit : -kSit)));
      c.cr = Math.max(0, Math.min(1, c.cr + (seated && sp.crouch ? kSit * 0.8 : -kSit)));
      if (st0 !== c.sit || c.cr > 0) moving = true;
      c.walkAmt += ((walking ? 1 : 0) - c.walkAmt) * k1;
      if (walking) c.ph += dt * 0.012 * (1 + 0.6 * c.runAmt);
      // 🐈 고양이를 밟지 않게 옆으로 살짝 비켜 걸음 (그림만 · 길은 그대로)
      let ox = 0, oz = 0;
      if (walking && catNear) { const dx = c.pos.x - kat.x, dz = c.pos.z - kat.z, d = Math.hypot(dx, dz); if (d < 0.8 && d > 1e-3) { const f = Math.min(0.35, (0.8 - d) * 0.6); ox = dx / d * f; oz = dz / d * f; if (!clear3(c.pos, { x: c.pos.x + ox * 1.6, z: c.pos.z + oz * 1.6 })) ox = oz = 0; } } // 문·책상 옆이면 안 비킴 (유리·책상 안으로 안 밀림)
      c.dx = (c.dx || 0) + (ox - (c.dx || 0)) * k2; c.dz = (c.dz || 0) + (oz - (c.dz || 0)) * k2;
      c.root.position.set(c.pos.x + c.dx, 0, c.pos.z + c.dz); c.root.rotation.y = c.yaw;
      const hide = !!p.hidden && seated && c.goal === 'away:wc'; if (c.root.visible === hide) { c.root.visible = !hide; dirty = true; } // 🚶 화장실 안 (이름표는 문 앞에 남음)
      const home = seated && sp.key === 'seat';
      // 🐈 고양이 반응: 다리에 비비면 내려다봄 · 승우 책상에 앉으면 쳐다보고 가끔 쓰다듬음 · 쓰다듬는 사람은 쪼그려 손을 뻗음 · 수다는 서로 끄덕
      let look = null, reach = null, nod = 0, talk = p.talkUntil > ot;
      if (home && !kat.path.length && ((kat.st === 'rub' && kat.goal?.rub === k) || (kat.st === 'ace' && k === 'ACE'))) {
        const r = angTo(c, kat); look = [Math.max(-1.1, Math.min(1.1, r)), kat.st === 'rub' ? 0.45 : 0.25];
        if (k === 'ACE' && kat.st === 'ace') { const ph2 = (t % 5000) / 5000; reach = { s: r > 0 ? 1 : -1, amt: ph2 > 0.55 ? Math.sin((ph2 - 0.55) / 0.45 * Math.PI) : 0 }; }
      }
      if (sp.crouch && seated) reach = { s: 1, amt: c.cr };
      if (putting && ru.cup) reach = { s: 1, amt: ease((t - ru.at) / RUSH.put) }; // ☕ 컵을 앞에 내려놓음
      if (seated && (sp.key === 'life:chat' || sp.key === 'life:host' || sp.key === 'life:chief')) { nod = 1; talk = talk || Math.sin(t * 0.0016 + (sp.key === 'life:host' ? Math.PI : 0)) > 0.25; }
      pose(c, { sit: c.sit, walkAmt: c.walkAmt, ph: c.ph, type: p.busy && home && sp.desk && c.sit > 0.95, talk, t, seed: c.seed, crouch: ease(c.cr), look, reach, nod, run: c.runAmt, hold: holdCup && !putting ? 1 : 0 });
      if (c.cup?.visible) { const A = c.cup.parent; c.cup.rotation.x = -(A.rotation.x + A.parent.rotation.x + c.body.rotation.x); } // 컵은 똑바로
      const rx = seated ? o.reaction?.(k, ot) : null; // 🙌 v226.13 결과 반응 (걷는 중이면 안 함)
      if (rx) { reactPose(c, rx.kind, rx.age, c.sit); moving = true; }
      const ch = desks.chairs?.[k]; // 🪑 자리에서 일어나면 의자가 뒤로 밀림 · 다시 앉으면 들어감
      if (ch && ss) { const near = Math.hypot(c.pos.x - ss.x, c.pos.z - ss.z) < 0.05; if (setChair(ch, CHAIR_SLIDE * (near ? 1 - ease(c.sit) : 1))) moving = true; }
      const rk = ringKind(p, ot);
      c.ring.visible = !!rk && seated;
      if (c.ring.visible) {
        c.ring.position.set(c.pos.x, 0, c.pos.z); colTmp.set(RING_COL[rk]); c.rg.material.color.copy(colTmp); c.gl.material.color.copy(colTmp);
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.004 + c.seed);
        c.gl.material.opacity = 0.28 + 0.2 * pulse; c.rg.material.opacity = 0.75 + 0.2 * pulse;
      }
      const sc = desks.screens[k];
      if (sc) { const want2 = k === 'DESK' && Date.now() - (o.deskSig || 0) < 4000 ? 1.4 + Math.sin(t * 0.03) * 0.5 : p.busy && home ? 1.05 + Math.sin(t * 0.01 + c.seed) * 0.08 : k === 'DESK' ? 0.75 : 0.55; for (const m of sc) m.emissiveIntensity += (want2 - m.emissiveIntensity) * k2; }
    }
    for (const m of Object.values(cupsOn)) if (m.visible && t >= m.userData.until) { m.visible = false; dirty = true; } // 내려놓은 컵은 잠깐 뒤 치움
    for (const [k, c] of Object.entries(chars)) { // ❗ 뛰기 시작할 때 머리 위 (1초)
      const on = bangOn(c.rush, t), b = bangs[k];
      if (!on) { if (b && b.style.display !== 'none') b.style.display = 'none'; continue; }
      const e = b || (bangs[k] = Object.assign(document.createElement('div'), { className: 'o3bang', textContent: '!' })); if (!b) layer.appendChild(e);
      const a = (t - c.rush.at) / RUSH.bang, pl = pills[k], q = pl?.w ? { x: pl.left + pl.w / 2, y: pl.top } : proj(c.root.position.x, 2.4, c.root.position.z); // 이름표 바로 위 (이름을 안 가림)
      e.style.display = ''; e.style.opacity = String(a < 0.75 ? 1 : (1 - a) / 0.25); e.style.transform = `translate(${(q.x - 8).toFixed(1)}px,${(q.y - 18 - Math.min(1, a * 4) * 3).toFixed(1)}px) scale(${(a < 0.15 ? 0.6 + a / 0.15 * 0.5 : 1.1 - Math.min(0.1, a - 0.15)).toFixed(2)})`; moving = true;
    }
    // 🚶🐈 결정 (초당 2번): 누가 쉬러 갈지 · 고양이가 뭘 할지
    if ((lifeAcc += dt) >= 500) {
      lifeAcc = 0;
      const ext = { out: 0, used: new Set() }; for (const p of Object.values(o.people)) if (p.away) { ext.out++; ext.used.add(p.away.spot); }
      lifeTick(life, t, lifeStaff, ext, kat);
    }
    if ((catAcc += dt) >= CAT.tick) {
      catAcc = 0;
      catWorld.staff = Object.entries(chars).map(([k, c]) => ({ k, x: c.pos.x, z: c.pos.z, walking: c.path.length > 0 && c.sit < 0.3, wander: !!life.who[k] && life.who[k].ph !== 'idle' && life.who[k].ph !== 'host' }));
      catTick(kat, t, catWorld);
    }
    // 고양이 (혼자 돌아다님 · 뛰어오르기 · 쉬는 자세)
    const catMoving = catStep(kat, dt), cg = kitty.g;
    if (catMoving) kitty.ph = (kitty.ph || 0) + dt * (kat.st === 'flee' ? 0.03 : 0.016);
    let cox = 0; if (kat.st === 'rub' && !catMoving) cox = Math.sin(t * 0.002) * 0.12; // 다리 옆을 왔다 갔다
    cg.position.set(kat.x + cox * Math.cos(kat.yaw), kat.y, kat.z - cox * Math.sin(kat.yaw));
    kat.yaw = lerpAng(kat.yaw, kat.wantYaw ?? kat.yaw, kTurn); cg.rotation.y = kat.yaw;
    catPose(kitty, kat.st, { t, ph: kitty.ph || 0, moving: catMoving, meow: t - kat.meowAt < 1200 ? t - kat.meowAt : -1, run: kat.st === 'flee' });
    if (t - kat.meowAt < 1200) {
      if (!meowEl) { meowEl = document.createElement('div'); meowEl.className = 'o3meow'; meowEl.textContent = '야옹'; layer.appendChild(meowEl); }
      const q = proj(kat.x, kat.y + 0.95, kat.z), a = (t - kat.meowAt) / 1200; meowEl.style.display = ''; meowEl.style.opacity = String(a < 0.8 ? 1 : (1 - a) / 0.2); meowEl.style.transform = `translate(${(q.x - 12).toFixed(1)}px,${(q.y - 14 - a * 8).toFixed(1)}px)`; moving = true;
    } else if (meowEl && meowEl.style.display !== 'none') meowEl.style.display = 'none';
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
    if (memo3(o, chars)) moving = true; // 📝 v228.41 ✅ 수칙 메모 들고 자리로
    if (lmv) { try { if (lmv.step(o, t, dt)) moving = true; } catch { /* 📌 그림만 */ } } // 📌 v228.125 은호 · 코르크 판
    if ((rvAcc += dt) >= 500) { rvAcc = 0; if (room.rvb.board.set(rvView(o))) dirty = true; } // 📚 화이트보드 (내용이 바뀔 때만)
    // 반짝이 (점)
    const fx = o.fx.list, pa = ptsGeo.attributes.position.array, ca = ptsGeo.attributes.color.array;
    const n = Math.min(PMAX, fx.length);
    for (let i = 0; i < n; i++) {
      const q = fx[i], g0 = q.g0 ?? q.y + 36, nearCat = Math.abs(q.x - o.cat.x) < 30 && Math.abs(g0 - o.cat.y) < 20, B = nearCat ? { x: kat.x + (q.x - o.cat.x) * SC * 0.5, z: kat.z } : nearPos(q.x, g0);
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
  let lastLay = {}, lastUnderAt = 0; // 📱 v228.71 지난 이름표 자리 · 말풍선 덮임 검사 시각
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
      const P = c.root.position, po = !c.path.length && c.goal === 'seat' && PILL_OFF3[k] || NO_OFF, q = proj(P.x + po[0], 2.35 + po[1] + c.body.position.y - (1 - c.sit) * -0.15, P.z + po[2]); // 머리 위 (🎯 유진은 모니터를 가리지 않게 옆으로)
      const pl = pills[k] || (pills[k] = mkPill(k));
      const st = c.path.length ? 'walk' : o.status(k), col = DOT_COL[!c.path.length && (p.atMeet || p.atSell) ? (p.busy ? 'work' : 'meet') : st] || DOT_COL.idle;
      const tm0 = p.carry && p.carry.ph === 'go' ? carryTag(k) : p.busy && p.busyAt ? fmtElapsed(now - p.busyAt) : p.away?.spot === 'wc' ? AWAY.wc[0] : ''; // 🚶 v228.18 쉬러 간 곳은 아이콘 대신 3D 로 걸어가서 보임 (화장실 안만 🚻)
      const dot = DK_DOT[o.lightOf?.(k)], tm = tm0, tip = dot ? lightTip(k, o.lightOf(k)) : ''; // 🟢 v224 유진 · 📡 v226.30 지훈 작동 불빛 (이름 옆) · 📱 v228.71 불빛은 따로 크게 + 뜻
      const txt = nameOf(k) + '|' + tm + '|' + (dot || '');
      if (pl.txt !== txt) {
        pl.txt = txt; pl.nm.textContent = nameOf(k); pl.tm.textContent = tm;
        pl.lt.textContent = dot || ''; pl.lt.hidden = !dot;
        if (tip) { pl.lt.setAttribute('aria-label', tip); pl.lt.title = tip; pl.e.title = `${nameOf(k)} · ${tip}`; } else { pl.lt.removeAttribute('aria-label'); pl.lt.removeAttribute('title'); pl.e.removeAttribute('title'); }
        pl.w = pl.e.offsetWidth; pl.h = pl.e.offsetHeight;
      }
      if (pl.col !== col) { pl.col = col; pl.dot.style.background = col; pl.e.classList.toggle('dim', st === 'idle' && !p.atMeet && !p.atSell); }
      const pw = pl.w || 40, tw = tagW[k] || 0;
      items.push({ k, x: q.x + tw / 2, y: q.y, w: pw + tw, h: pl.h || 14 });
    }
    const lay = tagSettle(pillLayout(items, BW, BH, { pad: 3, gap: 2, prev: lastLay }), lastLay); // 📱 v228.71 지난 순서·자리 기억 (흔들림 없음)
    lastLay = {}; for (const b of lay) lastLay[b.k] = { left: b.left, top: b.top };
    for (const b of lay) {
      const pl = pills[b.k]; pl.left = b.left; pl.top = b.top;
      pl.e.style.transform = `translate(${b.left.toFixed(1)}px,${b.top.toFixed(1)}px)`;
      const a = anchors[b.k] || (anchors[b.k] = { x: 0, y: 0, h: 0 }), nx = b.left + (pl.w || 40) / 2, ny = b.top - 1; a.h = (pl.h || 14) + 2; // 📱 v228.71 h: 말풍선이 아래로 갈 때 자기 이름표를 덮지 않게
      if (Math.abs(a.x - nx) > 0.5 || Math.abs(a.y - ny) > 0.5) { a.x = nx; a.y = ny; const bb = o.bubbles[b.k]; if (bb?.classList.contains('show')) o.place(b.k); }
    }
    // 🤝 합의 팻말 (이름표 바로 오른쪽 · 자리는 위 겹침 풀기에서 같이 잡음)
    if (cnOn) for (const k of CN_STAFF) {
      const pl = pills[k], tg = tags[k]; if (!pl || !tg?.on) continue;
      tg.e.style.transform = `translate(${(pl.left + pl.w + 2).toFixed(1)}px,${(pl.top + (pl.h - (tg.h || pl.h)) / 2).toFixed(1)}px)`;
    }
    // 📱 v228.71 말풍선이 덮는 다른 사람 이름표는 잠깐 흐리게 (초당 5번 · 말하는 사람 자기 이름표는 그대로)
    if (now - lastUnderAt > 200) {
      lastUnderAt = now;
      const bubs = [];
      for (const [bk, bb] of Object.entries(o.bubbles || {})) if (bb?.classList?.contains('show')) bubs.push({ k: bk, left: parseFloat(bb.style.left) || 0, top: parseFloat(bb.style.top) || 0, w: bb.offsetWidth || 0, h: bb.offsetHeight || 0 });
      const under = bubs.length ? tagsUnder(lay, bubs) : new Set();
      for (const b of lay) { const pl = pills[b.k], u = under.has(b.k); if (pl.under !== u) { pl.under = u; pl.e.classList.toggle('under', u); tags[b.k]?.e.classList.toggle('under', u); } }
    }
    if (now - lastPillAt > 1000) { lastPillAt = now; for (const z of zones) z.e.remove(); }
  }
  const api = {
    frame,
    anchor: k => anchors[k] || null,
    boardPoint() { const b = boardRect(), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (b.l + b.r) / 2, y: r.top + (b.t + b.b) / 2 }; },
    boardHit(cx, cy) { const b = boardRect(), r = renderer.domElement.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; return x >= b.l && x <= b.r && y >= b.t && y <= b.b; }, // 💬 v226.10 말풍선이 덮어도 칠판이 먼저
    project: (x, y, h = 0) => { const [X, Z] = toWorld(x, y); return proj(X, h, Z); },
    walking: k => !!chars[k]?.path.length,
    at: (k, key) => { const c = chars[k]; return !!c && c.goal === key && !c.path.length; }, // 📝 v228.41 그 자리에 도착함 (수칙 메모 단계)
    board: () => ({ key: room.rvb.board.key, n: room.rvb.board.n }), // 📚 화이트보드 (시험·미리보기)
    rushing: () => { // 🏃 v228.38 회의로 뛰는 중 (말풍선만 잠깐 기다림 · 최대 2초) · 회의가 막 켜졌는데 아직 그림이 못 본 때도 (쉬던 사람이 있으면)
      if (calm || performance.now() - lastFrame > 600) return false;
      if (rushWait(Object.values(chars))) return true;
      if (meetWas) return false;
      for (const p of Object.values(office.people)) if (p.atMeet || p.atSell) return lifeOut(life) > 0;
      return false;
    },
    life: () => ({ out: lifeOut(life), who: Object.fromEntries(Object.entries(life.who).filter(([, w]) => w.ph !== 'idle').map(([k, w]) => [k, `${w.ph}:${w.spot || ''}${w.with ? '>' + w.with : ''}`])), cat: { st: kat.st, spot: kat.spot, x: +kat.x.toFixed(2), z: +kat.z.toFixed(2), y: +kat.y.toFixed(2), petBy: kat.petBy } }), // 🚶🐈 v228.18 (시험·미리보기)
    meow: () => { catMeow(kat, t); dirty = true; }, // 🚶 산책 단계는 3D 사람이 도착한 뒤에 넘어감 (office.js)
    where: k => (chars[k] ? { x: chars[k].pos.x, z: chars[k].pos.z, walking: chars[k].path.length > 0, sit: chars[k].sit } : null),
    head: k => { const c = chars[k]; return c ? proj(c.pos.x, 2.35, c.pos.z) : null; },
    get zoom() { return zoom; },
    setZoom(z) { zoom = z > 1 ? 1.6 : 1; zb.textContent = zoom > 1 ? '🔍 전체' : '🔍 확대'; cvEl.style.touchAction = zoom > 1 ? 'none' : ''; fit(); },
    pr: () => gov.pr, pan: () => ({ x: panX, y: panY }),
    size: () => ({ w: BW, h: BH }),
    fx: (o, opts) => { rfx.start(o, opts); dirty = true; return true; }, // 🏆 v226.13 (pxPop 과 같은 내용)
    fxInfo: () => rfx.stats(),
    fxClear: () => rfx.clear(),
    fxWarm: () => rfx.warm(renderer),
    fxPill: () => rfx.pill,
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, prog: renderer.info.programs?.length ?? 0 }),
    destroy() {
      if (dead) return; dead = true;
      if (office._o3w > 0 && --office._o3w === 0) office.wanderOff = office._o3w0; if (globalThis.__o3life === api) delete globalThis.__o3life;
      if (warmT) clearTimeout(warmT); rfx.dispose(); ro?.disconnect(); renderer.domElement.removeEventListener('click', onTap); renderer.domElement.removeEventListener('webglcontextlost', onLost);
      scene.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry?.dispose?.(); const ms = [].concat(o.material || []); for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); } } });
      renderer.dispose(); renderer.forceContextLoss?.();
      for (const b of Object.values(bangs)) b.remove();
      wrap.remove(); layer.remove(); zb.remove(); matCache.clear(); for (const k of Object.keys(SCREENS)) delete SCREENS[k];
    },
  };
  if (fast) globalThis.__o3life = api; // 미리보기에서만 (localStorage pt.o3life = fast)
  // 🚶 3D 에선 쉬는 시간을 life3d 가 맡음 (office.js 산책은 새로 안 보냄) · 다 만든 뒤에만 켬 (만들다 실패하면 그대로) · 3D 가 모두 꺼지면 원래대로 (픽셀 사무실)
  if (!office._o3w) office._o3w0 = office.wanderOff;
  office._o3w = (office._o3w || 0) + 1; office.wanderOff = true;
  return api;
}
// 🧪 v228.76 B1 픽셀 랩스 (lab3d.js) 가 같은 모양·같은 사람 모델을 쓰게 도구만 빌려줌 (사무실 동작은 그대로)
export function kit3(three) { if (!T) T = three; return { T, C, M, mesh, at, rbox, cyl, sphere, capsule, person, pose, chair3, desk3, plant, canvasTex, glowTex, glassWall, glassMat, glassBox, roundTable, bake, rnd, floorTex, rugTex }; }
