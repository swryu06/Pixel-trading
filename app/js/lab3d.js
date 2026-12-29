// 🧪 v228.76 B1 픽셀 랩스 (Pixel Labs) 3D: 사무실 바로 아래층 · 백그라운드 연구소 (직원 9명 · 🧮 v228.92 오른쪽 뒤 심판석 2명)
//  위층 사무실(office3d.js)과 같은 분위기: 같은 테라조 바닥·크림 벽·조명·책상·모니터·의자·화분 (kit3 도구를 그대로 빌림)
//  그림·모델은 모두 코드로 만든 오리지널 · 연구소 느낌은 간판·소장 책상 플라스크 정도만
//  🔋 카드가 화면에 보일 때만 · 초당 20번까지 · 절전·숨은 탭이면 멈춤 · 그림자 없음 (발밑 동그란 그늘만) · 서버 페이지에선 안 불림
import { kit3, glInfo, pillLayout, ELEV } from './office3d.js';
import { LAB_STAFF, LAB_NAME, LAB_DOT, LAB_FPS, labMode, labDue } from './lab.js';
import { AGENTS } from './office.js'; // 📡 v228.174 지훈 모습 (사무실 WATCH 색 그대로)
import { stkVisitNow } from './stkvisit.js';
import { BOT_STAFF, BOT_DOCK, BOT_R, mkBot, botStep } from './krbotview.js'; // 🐍 v228.189 파이썬봇 로봇청소기

export const LFX = 9, LFZ = 6.5, LWH = 2.8; // 바닥 반 크기 (18 × 13) · 벽 높이
const YAW = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2, cam: Math.PI / 4, nw: -Math.PI * 3 / 4 }; // 사람이 보는 쪽 (사람 모델 앞 = +z)

// 모습 (오리지널 조합 · 사무실 직원과 겹치지 않게 · 연구소장·손절 연구원만 흰 가운)
const LOOKS = {
  lead: { hair: '#2b2a33', shirt: '#f4f1ea', collar: '#5a7fd6', glasses: '#3a3a44', pants: '#3b4256' },
  acct: { hair: '#3b2a24', shirt: '#f0d9a8', long: true, glasses: '#8a5a3a' },
  fill: { hair: '#4a3a5c', shirt: '#7a8fb0', glasses: '#2a2a2a' },
  guard: { hair: '#1d1f24', shirt: '#2f4a7a', cap: '#1f2f50', pants: '#222634' },
  report: { hair: '#8a2f2f', shirt: '#e86a3a', phones: '#2b2b30' },
  stop: { hair: '#2f3a2a', shirt: '#f4f1ea', collar: '#e0656a' },
  cfg: { hair: '#6a4a3a', shirt: '#e8b4c8', long: true },
  ref: { hair: '#24262e', shirt: '#3c3f46', collar: '#f4f1ea', glasses: '#2a2a2a', pants: '#2a2d33' }, // 🧮 규리 (짙은 정장 · 심판)
  qual: { hair: '#7a4a2a', shirt: '#cfeee6', collar: '#3aa58a', long: true }, // 🩺 보미 (민트 가운)
};

// 자리: sit 책상에 앉음 · 길(route)이 있으면 그 사이를 걸음
const SEAT = {
  lead: { x: -7.25, z: -5.0, f: 'cam', sit: true },
  acct: { x: 2.3, z: 1.35, f: '-z', sit: true },
  fill: { x: 5.3, z: 1.35, f: '-z', sit: true },
  report: { x: -0.9, z: -4.0, f: '-z', sit: true },
  guard: { x: 1.9, z: -4.0, f: '-z', sit: true },
  stop: { x: -2.3, z: 3.35, f: 'nw' },
  cfg: { x: -7.6, z: 2.0, f: '-x' },
  ref: { x: 5.7, z: -3.7, f: '-z', sit: true },
  qual: { x: 7.7, z: -3.7, f: '-z', sit: true },
};
// 걷는 길 (돌고 돎) · w 머무는 ms · sit 앉음 · f 보는 쪽 · act: type 타자 · talk 말 · reach 손 뻗기 · look 둘러봄
const ROUTE = {
  lead: [
    { x: -7.25, z: -5.0, f: 'cam', sit: true, w: 9000, act: 'type' },
    { x: -5.9, z: -3.7 }, { x: -5.9, z: -1.4 },
    { x: 1.1, z: 2.0, f: '+x', w: 6000, act: 'talk' },
    { x: -5.9, z: -1.4 }, { x: -5.9, z: -3.7 },
  ],
  guard: [
    { x: 1.9, z: -4.0, f: '-z', sit: true, w: 8000, act: 'type' },
    { x: 1.9, z: -3.2 }, { x: 4.3, z: -3.2, f: '-z', w: 2600, act: 'look' }, { x: -2.9, z: -3.2, f: '-z', w: 2600, act: 'look' }, { x: 1.9, z: -3.2 },
  ],
  stop: [{ x: -2.3, z: 3.35, f: 'nw', w: 4200, act: 'talk' }, { x: -0.9, z: 3.2, f: '-z', w: 3600, act: 'reach' }],
  qual: [ // 🩺 보미: 자리에서 셈 → 은호 방 앞에 가서 고칠 거리 전달 → 돌아옴
    { x: 7.7, z: -3.7, f: '-z', sit: true, w: 9000, act: 'type' },
    { x: 7.7, z: -2.5 }, { x: -3.9, z: -1.7, f: '-x', w: 4200, act: 'talk' }, { x: 7.7, z: -2.5 },
  ],
  cfg: [{ x: -7.6, z: 2.0, f: '-x', w: 3200, act: 'reach' }, { x: -7.6, z: 4.0, f: '-x', w: 3200, act: 'reach' }, { x: -6.2, z: 5.3, f: 'cam', w: 2600, act: 'idle' }],
};

// 📈 v228.169 주식팀 구석 (태민 · 아이 · 앞쪽 손절 벤치와 회의실 사이 빈 바닥 · 연구소 직원 아님: 걷기·회의·일 없음 · 자리에서 타자만)
export const STK_SEAT = Object.freeze({ STK_CODE: Object.freeze({ x: -3.75, z: 5.35, f: '-z', sit: true }), STK_AI: Object.freeze({ x: -1.75, z: 5.35, f: '-z', sit: true }) });
export const STK_RUG = Object.freeze({ x: -2.75, z: 4.95, w: 4.2, d: 2.5 });
export const STK_SIGN = Object.freeze({ x: -4.55, z: 5.95 }); // 깔개 앞 왼쪽 모서리
// 주식팀 그림 틀(stockseats look) → 3D 사람 모습 (같은 색 · 안경/긴 머리)
export const stkLook3 = l => { const o = { hair: l?.hair || '#333', shirt: l?.shirt || '#888' }; if (l?.pants) o.pants = l.pants; if (l?.kind === 'glasses') o.glasses = l.glass || '#2a2a2a'; if (l?.kind === 'long') o.long = true; if (l?.acc && l?.kind === 'glasses') o.collar = l.acc; return o; };

// 🏛 v228.103 연구실 회의실 (앞 가운데 빈 바닥 · 긴 탁자 + 둥근 의자 6개 · 📌 게시판 판) · 회의 중이면 참석자가 걸어와 앉음
export const MEET_T = Object.freeze({ x: 2.0, z: 4.7 });
const MEET_SEATS = [[-0.8, -1], [0.8, 1], [0.8, -1], [-0.8, 1], [0, -1], [0, 1]].map(([dx, side]) => ({ x: MEET_T.x + dx, z: MEET_T.z + side * 0.68, f: side < 0 ? '+z' : '-z' }));
const MEET_LANE = 3.0; // 들어오고 나가는 길 (태윤 벤치 앞 · 분석 데스크 깔개 뒤)
const MEET_AX = MEET_T.x + 1.7; // 탁자 건너편 자리는 동쪽 끝으로 돌아 들어감 (탁자를 뚫지 않게)
// 자리에서 회의 길까지 (유리방·책상·벤치를 피하는 통로 · 가운데 통로 x 0.6) · 지금 있는 곳에서 가장 가까운 점부터
const MEET_EXIT = {
  lead: [[-5.9, -3.7], [-5.9, -1.4], [0.6, -1.4], [0.6, MEET_LANE]],
  guard: [[1.9, -3.2], [0.6, -3.2], [0.6, MEET_LANE]], report: [[-0.9, -3.2], [0.6, -3.2], [0.6, MEET_LANE]],
  ref: [[5.7, -2.5], [0.6, -2.5], [0.6, MEET_LANE]], qual: [[7.7, -2.5], [0.6, -2.5], [0.6, MEET_LANE]],
  acct: [[2.3, 2.5]], fill: [[5.3, 2.5]], stop: [], cfg: [[-7.6, MEET_LANE]],
};

export async function createLab3d(box, { force = false, isPaused = () => false, onPick = () => {}, onFail = () => {}, meet = () => ({ on: false, who: new Set() }), stock = [], visit = stkVisitNow, bot = null } = {}) {
  const info = glInfo();
  if (!info.ok || (info.soft && !force)) return null;
  const three = await import('./../vendor/three.module.min.js');
  const K = kit3(three), T = K.T;
  const wrap = document.createElement('div'); wrap.className = 'labhost'; box.appendChild(wrap);
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { wrap.remove(); return null; }
  try {
    renderer.setPixelRatio(Math.min(2.5, globalThis.devicePixelRatio || 1));
    renderer.shadowMap.enabled = false; renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.02; // 사무실과 같음
    wrap.appendChild(renderer.domElement);
    return makeLab(K, box, wrap, renderer, { isPaused, onPick, onFail, meet, stock: Array.isArray(stock) ? stock.filter(s => s && STK_SEAT[s.id]) : [], visit, bot });
  } catch (e) { try { renderer.dispose(); renderer.forceContextLoss?.(); } catch { /* 이미 */ } wrap.remove(); throw e; }
}

function makeLab(K, box, wrap, renderer, { isPaused, onPick, onFail, meet, stock = [], visit = () => null, bot = null }) {
  const { T, C, M, mesh, at, rbox, cyl, sphere, person, pose, chair3, desk3, plant, canvasTex, glowTex, bake, glassBox, roundTable, floorTex, rugTex } = K;
  const own = []; // 이 파일이 만든 그림·재료 (정리용 · 공유 재료 캐시 M 은 안 지움)
  const mat = (o) => { const m = new T.MeshStandardMaterial(o); own.push(m); return m; };
  const tex = (w, h, f, s = 1) => { const t = canvasTex(w, h, f, s); own.push(t); return t; };
  const scene = new T.Scene();
  // 💡 위층 사무실과 같은 따뜻한 빛
  scene.add(new T.HemisphereLight('#fff7ec', '#b9a58c', 1.6));
  const key = new T.DirectionalLight('#fff0dc', 2.2); key.position.set(-9, 22, 12); scene.add(key);
  const fill = new T.DirectionalLight('#e9f0ff', 0.4); fill.position.set(15, 10, -5); scene.add(fill);
  const stat = new T.Group(), dyn = new T.Group(); scene.add(stat, dyn);
  const shadowTex = glowTex(); own.push(shadowTex);
  const shM = new T.MeshBasicMaterial({ color: '#3a2a1c', map: shadowTex, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }); own.push(shM);
  const blob = (x, z, sx, sz = sx, g = stat) => { const m = mesh(new T.PlaneGeometry(sx, sz), shM, false, false); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; at(m, x, 0.02, z); g.add(m); return m; };
  const text = (q, s, x, y, font, col, align = 'center') => { q.font = font; q.fillStyle = col; q.textAlign = align; q.textBaseline = 'middle'; q.fillText(s, x, y); };
  const plane = (w, h, map, emiss = 0) => mesh(new T.PlaneGeometry(w, h), mat({ map, roughness: 0.5, emissive: emiss ? '#ffffff' : '#000000', emissiveMap: emiss ? map : null, emissiveIntensity: emiss }), false, false);
  const rug = (x, z, w, d, col, bor) => { const t = rugTex(col, bor); own.push(t); const r = mesh(new T.PlaneGeometry(w, d), mat({ map: t, roughness: 0.95 }), false, true); r.rotation.x = -Math.PI / 2; at(r, x, 0.02, z); stat.add(r); };
  const place = (o, x, z, f) => { o.position.set(x, 0, z); o.rotation.y = YAW[f] + Math.PI; stat.add(o); return o; };
  const fwd = f => [Math.sin(YAW[f]), Math.cos(YAW[f])];
  const screens = [];
  // 사무실 책상(desk3 · 사람 쪽 +z) + 의자를 자리 앞에 놓음
  const deskAt = (s, opt = {}, chairCol = C.chair, high = false) => {
    const [fx, fz] = fwd(s.f), d = desk3({ w: 1.6, d: 0.85, mons: 2, seed: 3, ...opt });
    place(d.g, s.x + fx * 0.8, s.z + fz * 0.8, s.f); screens.push(...d.screens);
    const ch = chair3(chairCol, high); ch.position.set(s.x, 0, s.z); ch.rotation.y = YAW[s.f] + Math.PI; stat.add(ch);
    blob(s.x + fx * 0.45, s.z + fz * 0.45, 2.1, 1.8);
    return d.g;
  };

  // ── 바닥·벽 (위층 사무실과 같은 따뜻한 테라조 · 크림 벽 · 갈색 판)
  const FX = LFX, FZ = LFZ, WH = LWH;
  stat.add(at(rbox(FX * 2 + 0.7, 0.9, FZ * 2 + 0.7, 0.12, M('#9c8063', { r: 0.85 })), 0, -0.45, 0));
  stat.add(at(rbox(FX * 2 + 0.75, 0.08, FZ * 2 + 0.75, 0.03, M('#5c4535', { r: 0.7 })), 0, -0.03, 0));
  const ft = floorTex(); own.push(ft); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(1.4, 1.02 * (FZ / 10.9)); ft.anisotropy = 4;
  const floor = mesh(new T.PlaneGeometry(FX * 2, FZ * 2), mat({ map: ft, roughness: 0.78 }), false, true); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; stat.add(floor);
  const WT = 0.35, wallM = M(C.wall, { r: 0.9 }), capM = M(C.wallCap, { r: 0.6 });
  stat.add(at(rbox(WT, WH, FZ * 2 + WT, 0.02, wallM), -FX - WT / 2, WH / 2, -WT / 2));
  stat.add(at(rbox(FX * 2 + WT, WH, WT, 0.02, wallM), -WT / 2, WH / 2, -FZ - WT / 2));
  stat.add(at(mesh(new T.BoxGeometry(WT + 0.04, 0.1, FZ * 2 + WT + 0.04), capM), -FX - WT / 2, WH + 0.05, -WT / 2));
  stat.add(at(mesh(new T.BoxGeometry(FX * 2 + WT + 0.04, 0.1, WT + 0.04), capM), -WT / 2, WH + 0.05, -FZ - WT / 2));
  stat.add(at(mesh(new T.BoxGeometry(0.05, 0.14, FZ * 2), '#d9cdbb'), -FX + 0.02, 0.07, 0));
  stat.add(at(mesh(new T.BoxGeometry(FX * 2, 0.14, 0.05), '#d9cdbb'), 0, 0.07, -FZ + 0.02));
  // 벽 등 (따뜻한 둥근 등 · 지하라 창문 대신)
  for (const [x, z, ry] of [[4.9, -FZ + 0.05, 0], [7.6, -FZ + 0.05, 0], [-FX + 0.05, 0.4, Math.PI / 2], [-FX + 0.05, 5.4, Math.PI / 2]]) {
    const g = new T.Group(); g.add(at(sphere(0.14, M('#fff6e0', { emissive: '#ffe2a8', ei: 1.1 }), false), 0, 0, 0.13)); g.add(at(cyl(0.12, 0.12, 0.05, C.frame, 14).rotateX(Math.PI / 2), 0, 0, 0.03));
    g.rotation.y = ry; at(g, x, 2.25, z); stat.add(g);
  }

  // ── 간판: 왼쪽 벽 "B1 · 픽셀 랩스" (사무실 간판처럼 테라코타 · 오리지널 플라스크 그림)
  {
    const sg = tex(512, 256, q => {
      q.fillStyle = '#a65f3a'; q.fillRect(0, 0, 512, 256);
      q.strokeStyle = '#f3e6d3'; q.lineWidth = 6; q.strokeRect(12, 12, 488, 232);
      q.fillStyle = '#f3e6d3'; q.beginPath(); q.moveTo(70, 58); q.lineTo(98, 58); q.lineTo(98, 110); q.lineTo(134, 192); q.lineTo(34, 192); q.lineTo(70, 110); q.closePath(); q.fill();
      q.fillStyle = '#7fd0b8'; q.beginPath(); q.moveTo(52, 150); q.lineTo(116, 150); q.lineTo(134, 192); q.lineTo(34, 192); q.closePath(); q.fill();
      q.fillStyle = '#a65f3a'; q.fillRect(64, 50, 40, 12);
      text(q, 'B1', 320, 72, 'bold 64px sans-serif', '#ffd76a');
      text(q, '픽셀 랩스', 320, 140, 'bold 54px sans-serif', '#fffaf2');
      text(q, 'PIXEL LABS · R&D', 320, 200, 'bold 24px sans-serif', '#f3d9bf');
    });
    const p = plane(2.3, 1.15, sg, 0.15); p.rotation.y = Math.PI / 2; at(p, -FX + 0.08, 1.75, -1.1); stat.add(p);
    stat.add(at(rbox(0.06, 1.23, 2.38, 0.03, C.frame), -FX + 0.02, 1.75, -1.1));
  }

  const gm = mat({ color: '#cde3e7', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.26, depthWrite: false, side: T.DoubleSide });

  // ── 🔬 소장실 (은호 · 뒤 왼쪽 유리방 · 나무 책상 · 책장 · 플라스크 몇 개)
  {
    const s = SEAT.lead, x0 = -FX, x1 = -4.4, z0 = -FZ, z1 = -2.5;
    rug((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 - 0.5, z1 - z0 - 0.5, '#b9876a', '#f3e6d3');
    glassBox(stat, x0, z0, x1, z1, 2.4, 'SE', gm, { side: 'S', at: 2.55, w: 1.1 });
    const dg = deskAt(s, { wood: true, mons: 0, w: 1.8 }, '#7b5a45', true);
    // 노트북 (낮아서 얼굴을 안 가림) + 플라스크 3개
    const lap = new T.Group(), lc = '#c7ccd4';
    lap.add(at(rbox(0.46, 0.02, 0.32, 0.01, lc), 0, 0.81, -0.05));
    const lid = at(rbox(0.46, 0.3, 0.02, 0.01, lc), 0, 0.96, -0.21); lid.rotation.x = -0.22; lap.add(lid);
    dg.add(lap);
    const glass = mat({ color: '#e6f4f8', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false });
    const flask = (x, z, r, col) => { const c = mesh(new T.ConeGeometry(r, r * 1.5, 14), glass, false, false); c.renderOrder = 2; dg.add(at(c, x, 0.8 + r * 0.75, z)); dg.add(at(mesh(new T.ConeGeometry(r * 0.86, r * 0.75, 14), M(col, { r: 0.3, emissive: col, ei: 0.3 }), false), x, 0.8 + r * 0.38, z)); dg.add(at(cyl(r * 0.25, r * 0.25, r * 0.6, glass, 10), x, 0.8 + r * 1.75, z)); };
    flask(-0.62, -0.15, 0.11, '#7fd0b8'); flask(-0.38, -0.22, 0.08, '#f2b35e'); flask(0.6, -0.2, 0.09, '#e88aa8');
    dg.add(at(rbox(0.3, 0.03, 0.22, 0.01, '#fffbe8'), 0.45, 0.8, 0.12)); // 아이디어 수첩
    // 책장 (왼쪽 벽 · 사무실 책장 색)
    const bs = new T.Group(); bs.add(at(rbox(0.4, 1.9, 1.6, 0.03, '#6b4a34'), 0, 0.95, 0));
    const bc = ['#c8643f', '#3f73c7', '#2e9b63', '#e8a010', '#8a6ad0', '#d9cdbb'];
    for (let r = 0; r < 3; r++) { bs.add(at(rbox(0.36, 0.04, 1.5, 0.01, '#4f3727'), 0.02, 0.4 + r * 0.55, 0)); for (let i = 0; i < 7; i++) if ((i + r) % 4 !== 3) bs.add(at(rbox(0.26, 0.38, 0.14, 0.01, bc[(i * 3 + r) % bc.length]), 0.04, 0.62 + r * 0.55, -0.6 + i * 0.2)); }
    at(bs, x0 + 0.25, 0, -3.6); stat.add(bs);
    stat.add(at(plant(0.95), -4.95, 0, -6.0)); blob(-4.95, -6.0, 0.9);
    const np = tex(256, 72, q => { q.fillStyle = '#26324a'; q.fillRect(0, 0, 256, 72); q.strokeStyle = '#8fb3e8'; q.lineWidth = 4; q.strokeRect(4, 4, 248, 64); text(q, '소장실', 128, 38, 'bold 36px sans-serif', '#eaf2ff'); });
    const npm = plane(0.9, 0.25, np, 0.3); at(npm, -5.85, 2.15, z1 + 0.03); stat.add(npm);
  }

  // ── 👀 관제 모니터 벽 (무진·하람 · 뒤 벽 화면 6장 · 사무실 큰 화면과 같은 짙은 틀)
  {
    const W0 = -3.4, cols = 3, rows = 2, sw = 2.35, sh = 0.82, gap = 0.08;
    const kinds = ['ok', 'pulse', 'wait', 'log', 'diag', 'report'];
    const draw = (q, kind) => {
      const gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#132029'); gr.addColorStop(1, '#0b1318'); q.fillStyle = gr; q.fillRect(0, 0, 320, 128);
      if (kind === 'ok') { text(q, '✔ 이상 없음', 160, 54, 'bold 38px sans-serif', '#2fbf71'); text(q, '1분 점검 · 준비 중', 160, 100, 'bold 20px sans-serif', '#9fb3bf'); }
      else if (kind === 'pulse') { q.strokeStyle = '#2fbf71'; q.lineWidth = 4; q.beginPath(); for (let x = 0; x <= 320; x += 4) { const k = x % 80; const y = k > 30 && k < 38 ? 70 - (k - 30) * 8 : k >= 38 && k < 46 ? 6 + 32 + (k - 38) * 6 : 70; x ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); text(q, '자가 진단', 24, 110, 'bold 18px sans-serif', '#9fb3bf', 'left'); }
      else if (kind === 'log') { for (let i = 0; i < 7; i++) { q.fillStyle = i === 2 ? '#e8a010' : '#2b4a57'; q.fillRect(16, 12 + i * 16, 50 + ((i * 53) % 210), 8); } }
      else if (kind === 'diag') { q.strokeStyle = '#d8b46a'; q.lineWidth = 9; q.beginPath(); q.arc(160, 104, 64, Math.PI, Math.PI * 1.75); q.stroke(); q.strokeStyle = '#26363f'; q.beginPath(); q.arc(160, 104, 64, Math.PI * 1.75, Math.PI * 2); q.stroke(); text(q, '버그 사냥', 160, 116, 'bold 18px sans-serif', '#9fb3bf'); }
      else if (kind === 'report') { text(q, '🧯 사고 보고서', 160, 54, 'bold 32px sans-serif', '#e9e2d6'); text(q, '준비 중', 160, 100, 'bold 20px sans-serif', '#9fb3bf'); }
      else { text(q, '⏳ 대기', 160, 54, 'bold 38px sans-serif', '#ffd76a'); text(q, '대표님 ㄱ 기다리는 중', 160, 100, 'bold 20px sans-serif', '#9fb3bf'); }
    };
    const TW = cols * (sw + gap) + 0.18, TH = rows * (sh + gap) + 0.18, cx = W0 + cols * (sw + gap) / 2 - gap / 2, cy = 1.28 + rows * (sh + gap) / 2 - gap / 2;
    stat.add(at(rbox(TW, TH, 0.05, 0.03, '#111416'), cx, cy, -FZ + 0.05));
    kinds.forEach((kd, i) => {
      const c = i % cols, r = (i / cols) | 0, t = tex(320, 128, q => draw(q, kd), 0.8);
      const p = plane(sw, sh, t, 0.85); at(p, W0 + c * (sw + gap) + sw / 2, 1.28 + (rows - 1 - r) * (sh + gap) + sh / 2, -FZ + 0.09); p.userData.dyn = true; dyn.add(p);
    });
    // 아래 낮은 장 (사무실과 같음)
    stat.add(at(rbox(TW - 0.4, 0.3, 0.5, 0.06, '#e9e2d6'), cx, 0.15, -FZ + 0.4));
    // 관제 책상 둘 (하람 · 무진)
    deskAt(SEAT.report, { mons: 2, seed: 5 }, '#4b5a70');
    deskAt(SEAT.guard, { mons: 3, seed: 2 }, '#4b5a70');
    stat.add(at(plant(0.9), 4.6, 0, -5.9)); blob(4.6, -5.9, 0.9);
  }

  // ── 🧾 분석 데스크 (채원 · 이안 · 가운데 오른쪽 · 사무실 깔개)
  {
    rug(3.8, 0.75, 5.6, 3.1, '#c9a27e', '#f3e6d3');
    const a = deskAt(SEAT.acct, { mons: 2, seed: 1 }), b = deskAt(SEAT.fill, { mons: 2, seed: 4 });
    for (const [dx, r] of [[-0.55, 0.2], [-0.45, -0.15]]) { const p = rbox(0.24, 0.012, 0.32, 0.004, '#fffdf4'); p.rotation.y = r; a.add(at(p, dx, 0.8, 0.1)); } // 장부
    { const sw = cyl(0.09, 0.09, 0.04, '#f2f4f7', 16); sw.rotation.x = Math.PI / 2 - 0.4; b.add(at(sw, -0.55, 0.88, 0.12)); b.add(at(cyl(0.02, 0.02, 0.04, '#d24c3c', 8), -0.55, 0.99, 0.09)); } // 초시계
    stat.add(at(plant(0.85), 7.9, 0, -0.9)); blob(7.9, -0.9, 0.85);
  }

  // ── 📍 손절 연구 벤치 (태윤 · 앞 가운데 · 차트판 + 높은 작업대)
  {
    const bt = tex(320, 220, q => {
      q.fillStyle = '#fbf9f5'; q.fillRect(0, 0, 320, 220);
      text(q, '손절 위치 연구', 160, 26, 'bold 24px sans-serif', '#a65f3a');
      const cs = [[150, 140], [140, 128], [128, 150], [150, 160], [160, 186], [182, 150], [150, 120], [120, 104], [104, 90], [90, 96]];
      cs.forEach(([o, c], i) => { const x = 30 + i * 27, up = c < o, col = up ? '#2e9b63' : '#d24c3c'; q.strokeStyle = col; q.fillStyle = col; q.lineWidth = 2; q.beginPath(); q.moveTo(x, Math.min(o, c) - 10); q.lineTo(x, Math.max(o, c) + (i === 4 ? 18 : 8)); q.stroke(); q.fillRect(x - 8, Math.min(o, c), 16, Math.max(3, Math.abs(c - o))); });
      q.strokeStyle = '#d24c3c'; q.lineWidth = 3; q.setLineDash([10, 7]); q.beginPath(); q.moveTo(14, 196); q.lineTo(306, 196); q.stroke(); q.setLineDash([]);
      text(q, '손절선 ↓ 꼬리 아래로', 300, 210, 'bold 15px sans-serif', '#d24c3c', 'right');
    });
    const eb = new T.Group();
    eb.add(at(rbox(1.75, 1.22, 0.06, 0.02, '#d8d6d2'), 0, 1.45, 0));
    const bp = plane(1.66, 1.14, bt, 0.15); at(bp, 0, 1.45, 0.035); eb.add(bp);
    for (const sx of [-1, 1]) { eb.add(at(rbox(0.05, 0.86, 0.05, 0.01, '#8a93a0'), sx * 0.78, 0.43, 0)); eb.add(at(rbox(0.06, 0.04, 0.5, 0.01, '#8a93a0'), sx * 0.78, 0.03, 0)); }
    eb.position.set(-3.4, 0, 2.2); eb.rotation.y = YAW.cam; stat.add(eb); blob(-3.4, 2.2, 2.0, 1.0);
    // 높은 작업대 (출력한 차트 · 핀)
    const wb = new T.Group();
    wb.add(at(rbox(1.6, 0.07, 0.75, 0.03, C.desk), 0, 0.98, 0));
    for (const sx of [-1, 1]) wb.add(at(rbox(0.06, 0.96, 0.66, 0.02, C.deskLeg), sx * 0.72, 0.48, 0));
    wb.add(at(rbox(1.4, 0.04, 0.6, 0.01, C.deskLeg), 0, 0.3, 0));
    for (const [dx, dz, r] of [[-0.4, -0.05, 0.15], [0.1, 0.08, -0.1], [0.5, -0.1, 0.25]]) { const p = rbox(0.28, 0.012, 0.36, 0.004, '#fffdf4'); p.rotation.y = r; wb.add(at(p, dx, 1.02, dz)); }
    for (const [dx, dz] of [[-0.35, 0.0], [0.15, 0.12], [0.45, -0.05]]) wb.add(at(sphere(0.035, M('#d24c3c', { r: 0.4 }), false), dx, 1.05, dz));
    wb.position.set(-0.9, 0, 2.35); stat.add(wb); blob(-0.9, 2.35, 2.2, 1.3);
  }

  // ── 🗂 살림 선반 (소율 · 왼쪽 벽 앞쪽 · 상자 선반 + 서류함)
  {
    const rk = new T.Group(), boxc = ['#c89b6a', '#b5865a', '#d8ad7a'];
    for (const y of [0.05, 0.6, 1.2, 1.8]) rk.add(at(rbox(0.6, 0.04, 3.2, 0.01, '#8a6a4f'), 0, y, 0));
    for (const z of [-1.55, 1.55]) for (const x of [-0.27, 0.27]) rk.add(at(rbox(0.04, 1.85, 0.04, 0.01, '#5c4535'), x, 0.93, z));
    let n = 0; for (const y of [0.07, 0.62, 1.22]) for (let i = 0; i < 5; i++) if ((i + n++) % 3 !== 2) { const h = 0.3 + ((i * 7 + Math.round(y * 10)) % 3) * 0.07; rk.add(at(rbox(0.5, h, 0.5, 0.03, boxc[(i + n) % 3]), 0, y + h / 2 + 0.02, -1.25 + i * 0.62)); rk.add(at(rbox(0.02, 0.06, 0.3, 0.005, '#f3e6d3'), 0.26, y + h / 2 + 0.05, -1.25 + i * 0.62)); }
    at(rk, -FX + 0.42, 0, 3.0); stat.add(rk); blob(-FX + 0.5, 3.0, 1.3, 3.6);
    // 서류함 둘 (설정 정리)
    for (const [x, z, col] of [[-6.8, 5.9, '#e7e2da'], [-6.2, 5.9, '#d9cdbb']]) { const c = new T.Group(); c.add(at(rbox(0.5, 1.1, 0.5, 0.03, col), 0, 0.55, 0)); for (const y of [0.3, 0.62, 0.94]) c.add(at(rbox(0.18, 0.03, 0.02, 0.008, C.frame), 0, y, 0.26)); c.position.set(x, 0, z); c.rotation.y = Math.PI; stat.add(c); blob(x, z, 0.8); }
    stat.add(at(plant(0.8), -8.3, 0, 6.0)); blob(-8.3, 6.0, 0.8);
  }

  // ── 🧮 심판석 (규리 · 보미 · 오른쪽 뒤 · 🧮 v228.92) · 짙은 판 책상 · 저울 · 진찰 차트판 · 간판
  {
    rug(6.7, -4.2, 4.0, 2.6, '#6f7f9a', '#eef0f4');
    const a = deskAt(SEAT.ref, { mons: 1, seed: 6 }, '#3c3f46'), b = deskAt(SEAT.qual, { mons: 1, seed: 7 }, '#3aa58a');
    // 저울 (기둥 + 가로대 + 접시 둘 · 한쪽이 살짝 낮음)
    const bar = new T.Group(), brass = M('#c9a24a', { r: 0.35, m: 0.4 });
    bar.add(at(cyl(0.012, 0.012, 0.3, brass, 8), 0, 0.15, 0)); bar.add(at(cyl(0.07, 0.08, 0.02, brass, 14), 0, 0.01, 0));
    const beam = at(rbox(0.36, 0.012, 0.012, 0.004, '#c9a24a'), 0, 0.3, 0); beam.rotation.z = 0.08; bar.add(beam);
    for (const [dx, dy] of [[-0.17, 0.2], [0.17, 0.17]]) { bar.add(at(cyl(0.002, 0.002, 0.1, brass, 4), dx, dy + 0.06, 0)); bar.add(at(cyl(0.06, 0.04, 0.015, brass, 14), dx, dy, 0)); }
    a.add(at(bar, -0.55, 0.8, 0.05));
    a.add(at(rbox(0.22, 0.012, 0.3, 0.004, '#fffdf4'), 0.5, 0.8, 0.12)); // 판정 서류
    // 보미: 진찰 차트판 (세 막대 · 빨강이 가장 김 = 가장 새는 곳)
    const clip = new T.Group(); clip.add(at(rbox(0.24, 0.012, 0.32, 0.004, '#8a6a4f'), 0, 0, 0));
    for (const [i, w, col] of [[0, 0.16, '#d24c3c'], [1, 0.11, '#e8a010'], [2, 0.07, '#2e9b63']]) clip.add(at(rbox(w, 0.006, 0.035, 0.002, col), -0.08 + w / 2, 0.01, -0.08 + i * 0.07));
    b.add(at(clip, -0.5, 0.81, 0.1));
    b.add(at(cyl(0.045, 0.04, 0.09, '#f2efe9', 10), 0.55, 0.85, 0.15)); // 컵
    // 간판 (뒤 벽)
    const np = tex(320, 80, q => { q.fillStyle = '#2b3140'; q.fillRect(0, 0, 320, 80); q.strokeStyle = '#c9a24a'; q.lineWidth = 4; q.strokeRect(4, 4, 312, 72); text(q, '🧮 심판석 · 🩺 품질', 160, 42, 'bold 30px sans-serif', '#f3eee2'); });
    const npm = plane(1.6, 0.4, np, 0.3); at(npm, 6.7, 2.1, -FZ + 0.06); stat.add(npm);
  }

  // ── ☕ 쉼터 (오른쪽 앞 · 사무실 둥근 탁자 · 화분)
  {
    rug(5.8, 4.6, 3.4, 2.8, '#8fae9a', '#f3e6d3');
    roundTable(stat, 5.8, 4.6, 0.6);
    for (const a of [0.5, 2.6, 4.4]) { const x = 5.8 + Math.cos(a) * 0.98, z = 4.6 + Math.sin(a) * 0.98; stat.add(at(cyl(0.22, 0.2, 0.45, ['#e8a010', '#7b5a45', '#c8643f'][Math.round(a) % 3], 16), x, 0.225, z)); }
    stat.add(at(cyl(0.05, 0.045, 0.1, '#f2efe9', 10), 5.7, 0.82, 4.5)); stat.add(at(cyl(0.05, 0.045, 0.1, '#c8643f', 10), 5.95, 0.82, 4.7));
    blob(5.8, 4.6, 2.6, 2.6);
    for (const [x, z, s] of [[8.3, 6.0, 1.0], [8.3, 2.7, 0.85], [2.6, 6.0, 0.8]]) { stat.add(at(plant(s), x, 0, z)); blob(x, z, 0.9 * s); }
  }

  // ── 🏛 연구실 회의실 (v228.103 · 앞 가운데 · 오리지널 긴 탁자 + 둥근 의자 6개 + 📌 게시판 판 + 간판)
  {
    const { x: mx, z: mz } = MEET_T;
    rug(mx, mz, 3.0, 2.2, '#c7b08a', '#f3e6d3');
    const tb = new T.Group();
    tb.add(at(rbox(2.1, 0.07, 0.86, 0.04, C.desk), 0, 0.76, 0));
    for (const sx of [-1, 1]) { tb.add(at(rbox(0.07, 0.72, 0.6, 0.02, C.deskLeg), sx * 0.9, 0.37, 0)); }
    tb.add(at(rbox(1.7, 0.04, 0.08, 0.01, C.deskLeg), 0, 0.22, 0));
    // 탁자 위: 가운데 판(오늘 게시판 출력) · 노트 · 컵
    tb.add(at(rbox(0.5, 0.012, 0.34, 0.004, '#fffdf4'), 0, 0.8, 0));
    for (const [dx, dz, col] of [[-0.12, -0.06, '#ffd76a'], [0.08, 0.04, '#7fd0b8'], [0.16, -0.08, '#e88aa8']]) tb.add(at(rbox(0.08, 0.006, 0.08, 0.002, col), dx, 0.81, dz));
    for (const [dx, dz] of [[-0.75, -0.22], [0.72, 0.2]]) { const n = rbox(0.22, 0.012, 0.28, 0.004, '#f6f0e6'); n.rotation.y = dx * 0.4; tb.add(at(n, dx, 0.8, dz)); }
    tb.add(at(cyl(0.045, 0.04, 0.09, '#f2efe9', 10), -0.42, 0.83, 0.25)); tb.add(at(cyl(0.045, 0.04, 0.09, '#c8643f', 10), 0.4, 0.83, -0.24));
    at(tb, mx, 0, mz); stat.add(tb); blob(mx, mz, 2.8, 1.6);
    for (const [i, sp] of MEET_SEATS.entries()) { stat.add(at(cyl(0.2, 0.18, 0.44, ['#6f7f9a', '#c8643f', '#3aa58a'][i % 3], 16), sp.x, 0.22, sp.z)); stat.add(at(cyl(0.21, 0.21, 0.04, '#f3e6d3', 16), sp.x, 0.46, sp.z)); }
    // 📌 게시판 판 (코르크 · 쪽지 · 왼쪽 끝에 세움)
    const cb = tex(256, 192, q => {
      q.fillStyle = '#b98a5a'; q.fillRect(0, 0, 256, 192); q.strokeStyle = '#6b4a34'; q.lineWidth = 10; q.strokeRect(5, 5, 246, 182);
      text(q, '📌 공용 게시판', 128, 30, 'bold 24px sans-serif', '#fffaf2');
      const notes = [[22, 52, '#fff3a8', '✅'], [94, 50, '#cfeee6', '❌'], [166, 54, '#ffd6d6', '🩸'], [40, 116, '#dfe8ff', '⏸'], [118, 118, '#fff3a8', '✅'], [186, 112, '#cfeee6', '🗣']];
      for (const [x, y, c, e] of notes) { q.fillStyle = c; q.fillRect(x, y, 56, 52); q.fillStyle = '#d24c3c'; q.beginPath(); q.arc(x + 28, y + 6, 4, 0, 7); q.fill(); text(q, e, x + 28, y + 30, '22px sans-serif', '#3a2c20'); }
    });
    const bd = new T.Group();
    bd.add(at(rbox(1.0, 0.78, 0.05, 0.02, '#6b4a34'), 0, 1.28, 0));
    const bp = plane(0.94, 0.72, cb, 0.12); at(bp, 0, 1.28, 0.03); bd.add(bp);
    for (const sx of [-1, 1]) { bd.add(at(rbox(0.05, 0.9, 0.05, 0.01, '#8a6a4f'), sx * 0.45, 0.45, 0)); bd.add(at(rbox(0.06, 0.04, 0.44, 0.01, '#8a6a4f'), sx * 0.45, 0.03, 0)); }
    bd.position.set(mx - 1.35, 0, mz + 0.85); bd.rotation.y = YAW.cam; stat.add(bd); blob(mx - 1.35, mz + 0.85, 1.2, 0.7);
    // 간판 (작은 세움 판)
    const sgT = tex(320, 80, q => { q.fillStyle = '#2b3140'; q.fillRect(0, 0, 320, 80); q.strokeStyle = '#c9a24a'; q.lineWidth = 4; q.strokeRect(4, 4, 312, 72); text(q, '🏛 연구실 회의실', 160, 42, 'bold 30px sans-serif', '#f3eee2'); });
    const sgM = plane(1.1, 0.28, sgT, 0.3); sgM.rotation.y = YAW.cam; at(sgM, mx - 1.45, 1.05, mz - 0.95); stat.add(sgM);
    const pole = at(cyl(0.025, 0.025, 0.9, C.frame, 8), mx - 1.45, 0.45, mz - 0.95); stat.add(pole);
  }

  // ── 📈 주식팀 구석 (v228.169 · 앞 왼쪽 · 초록 깔개 + 책상 2 + 작은 세움 간판 · 오리지널)
  if (stock.length) {
    const { x: rx, z: rz, w: rw, d: rd } = STK_RUG;
    rug(rx, rz, rw, rd, '#9fb79a', '#f3e6d3');
    const a = stock.some(s => s.id === 'STK_CODE') ? deskAt(STK_SEAT.STK_CODE, { mons: 2, seed: 8 }, '#2f8a5a') : null;
    const b = stock.some(s => s.id === 'STK_AI') ? deskAt(STK_SEAT.STK_AI, { mons: 1, seed: 9 }, '#5a4fc8') : null;
    if (a) for (const [dx, r] of [[-0.55, 0.15], [0.52, -0.1]]) { const p = rbox(0.24, 0.012, 0.32, 0.004, '#fffdf4'); p.rotation.y = r; a.add(at(p, dx, 0.8, 0.1)); } // 공부 노트
    if (b) { b.add(at(cyl(0.045, 0.04, 0.09, '#f2efe9', 10), 0.55, 0.85, 0.15)); b.add(at(rbox(0.22, 0.012, 0.3, 0.004, '#fff3a8'), -0.5, 0.8, 0.12)); } // 컵 · 결재 메모
    const sgT = tex(320, 80, q => { q.fillStyle = '#24402f'; q.fillRect(0, 0, 320, 80); q.strokeStyle = '#c8f5a0'; q.lineWidth = 4; q.strokeRect(4, 4, 312, 72); text(q, '📈 주식팀 · 모의 준비', 160, 42, 'bold 28px sans-serif', '#f3eee2'); });
    const sgM = plane(1.2, 0.3, sgT, 0.3); sgM.rotation.y = YAW.cam; at(sgM, STK_SIGN.x, 1.05, STK_SIGN.z); stat.add(sgM);
    stat.add(at(cyl(0.025, 0.025, 0.9, C.frame, 8), STK_SIGN.x, 0.45, STK_SIGN.z));
    stat.add(at(plant(0.75), rx + rw / 2 - 0.25, 0, rz + rd / 2 - 0.25)); blob(rx + rw / 2 - 0.25, rz + rd / 2 - 0.25, 0.75);
  }

  // 🐍 v228.189 로봇청소기 충전대 (소장실 유리벽 앞 · 오리지널)
  if (bot) {
    const g = new T.Group();
    g.add(at(rbox(0.62, 0.02, 0.5, 0.01, '#4b5a70'), 0, 0.03, 0)); g.add(at(rbox(0.5, 0.3, 0.1, 0.03, '#e9e2d6'), 0, 0.17, -0.3)); g.add(at(rbox(0.12, 0.05, 0.02, 0.008, M('#2fbf71', { emissive: '#2fbf71', ei: 0.8 })), 0, 0.22, -0.24));
    at(g, BOT_DOCK.x, 0, BOT_DOCK.z); stat.add(g); blob(BOT_DOCK.x, BOT_DOCK.z, 1.0, 0.9);
  }

  stat.add(bake(stat)); // 고정 가구 합치기 (그리기 횟수 ↓) · 빛나는 화면(dyn)은 그대로

  // ── 사람
  const people = [];
  for (const s of LAB_STAFF) {
    const sp = SEAT[s.id]; if (!sp) continue;
    const c = person(LOOKS[s.id] || { hair: '#333', shirt: '#888' });
    c.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const sh = blob(sp.x, sp.z, 1.0, 1.0, dyn);
    scene.add(c.root);
    const seed = (s.no * 37 + s.name.charCodeAt(0)) % 97;
    const route = ROUTE[s.id] || null;
    Object.assign(c, { s, sp, sh, seed, route, ri: 0, wait: route ? route[0].w * (0.3 + (seed % 7) / 10) : 0, pos: { x: sp.x, z: sp.z }, yaw: YAW[sp.f], sit: sp.sit ? 1 : 0, ph: 0, walkAmt: 0, act: sp.sit ? 'type' : 'idle', reachT: 0 });
    c.root.position.set(sp.x, 0, sp.z); c.root.rotation.y = c.yaw;
    people.push(c);
  }
  // 📈 주식팀 (연구소 직원 아님 · people 에 안 넣음 → 회의·길·상태 바꾸기와 안 이어짐 · 자리에서 타자만)
  const stkPeople = [];
  for (const s of stock) {
    const sp = STK_SEAT[s.id];
    const c = person(stkLook3(s.look));
    c.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const sh = blob(sp.x, sp.z, 1.0, 1.0, dyn);
    scene.add(c.root);
    Object.assign(c, { s, sp, sh, seed: (s.name.charCodeAt(0) * 7) % 97, route: null, ri: 0, wait: 0, pos: { x: sp.x, z: sp.z }, yaw: YAW[sp.f], sit: 1, ph: 0, walkAmt: 0, act: 'type', reachT: 0, stk: true });
    c.root.position.set(sp.x, 0, sp.z); c.root.rotation.y = c.yaw;
    stkPeople.push(c);
  }
  // 📡 v228.174 주식 매도 때 잠깐 들르는 지훈 (연구소 직원 아님 · 그림만 · 평소엔 숨김 · 오류 나도 연구소는 그대로)
  let vis = null;
  if (stkPeople.length) {
    try {
      const w = AGENTS.WATCH || {}, c = person({ hair: w.hair || '#3a2a1e', shirt: w.shirt || '#1f8a6a', ...(w.pants ? { pants: w.pants } : {}) });
      c.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      c.root.visible = false; scene.add(c.root);
      vis = { c, e: null, on: false, text: '' }; // 말풍선은 이름표 층이 생긴 뒤 처음 들를 때 만듦
    } catch { vis = null; }
  }
  function visStep() {
    if (!vis) return;
    let v = null; try { v = visit(); } catch { v = null; }
    if (!v) { if (vis.on) { vis.on = false; vis.c.root.visible = false; if (vis.e) vis.e.hidden = true; } return; }
    if (!vis.e) { vis.e = document.createElement('span'); vis.e.className = 'labtag labstkvis'; vis.e.setAttribute('aria-hidden', 'true'); layer.appendChild(vis.e); }
    if (!vis.on) { vis.on = true; vis.c.root.visible = true; vis.e.hidden = false; }
    if (vis.text !== v.text) { vis.text = v.text; vis.e.textContent = `📡 지훈 · ${v.text}`; }
    vis.c.root.position.set(v.x, 0, v.z);
    vis.c.root.rotation.y = v.phase === 'stand' ? YAW['-z'] : Math.atan2(v.phase === 'in' ? 1 : -1, 0.3) * (v.phase === 'in' ? 1 : -1);
    const q = proj(v.x, 2.25, v.z); vis.e.style.transform = `translate(${(q.x - 40).toFixed(1)}px,${(q.y - 18).toFixed(1)}px)`;
  }
  // 🐍 v228.189 파이썬봇 로봇청소기 (오리지널 둥근 로봇 · 직원 아님 · 그림만 · 오류 나도 연구소는 그대로)
  let rb = null;
  const botMoodNow = () => { try { return bot(); } catch { return null; } };
  if (bot) {
    try {
      const root = new T.Group(), body = new T.Group(); root.add(body);
      const ledM = mat({ color: '#2fbf71', emissive: '#2fbf71', emissiveIntensity: 1 }), R = BOT_R, a = (o, x, y, z) => { body.add(at(o, x, y, z)); return o; };
      a(cyl(R, R, 0.07, '#3b4256', 24), 0, 0.07, 0); a(cyl(R * 0.94, R * 0.98, 0.05, '#f4f1ea', 24), 0, 0.13, 0); a(cyl(R * 0.45, R * 0.45, 0.02, '#7fd0b8', 20), 0, 0.165, -0.03); // 바퀴 띠 · 뚜껑 · 가운데 단추
      a(rbox(0.05, 0.03, 0.03, 0.008, ledM), 0, 0.185, -0.03);
      for (const s of [-1, 1]) { a(sphere(0.035, '#24262e', false), s * 0.085, 0.165, R * 0.68); a(rbox(0.05, 0.09, 0.12, 0.02, '#24262e'), s * R * 0.72, 0.045, 0); } // 눈 · 바퀴
      a(cyl(0.008, 0.008, 0.16, '#8a93a0', 6), -0.12, 0.23, -0.14); a(sphere(0.028, ledM, false), -0.12, 0.32, -0.14); // 안테나 불
      const sos = a(sphere(0.06, ledM, false), 0, 0.02, 0); sos.visible = false; // 뒤집혔을 때만 배 쪽 빨간 불
      const br = a(cyl(0.09, 0.09, 0.012, '#e8a010', 5), R * 0.75, 0.03, R * 0.62); // 옆 솔 (돎)
      root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      const dustM = mat({ color: '#a08a6c', roughness: 1 }), dust = Array.from({ length: 6 }, (_, i) => { const m = mesh(new T.SphereGeometry(0.03, 6, 5), dustM, false, false); m.visible = false; scene.add(m); return { m, p: i / 6, dx: ((i * 37) % 11) / 11 - 0.5 }; });
      scene.add(root); root.scale.setScalar(1.6);
      rb = { root, body, br, sos, ledM, dust, r: mkBot(), sh: blob(BOT_DOCK.x, BOT_DOCK.z, 0.95, 0.95, dyn), mood: null, at: -1e9, e: null, txt: '', w: 0, h: 0 };
    } catch { rb = null; }
  }
  function rbStep(dt, t) {
    if (!rb) return;
    if (t - rb.at > 1000) { rb.at = t; rb.mood = botMoodNow(); }
    const m = rb.mood, k = m?.k || 'off', r = botStep(rb.r, dt, k, (x, z) => people.some(c => c.walkAmt > 0.3 && Math.hypot(c.pos.x - x, c.pos.z - z) < 0.75));
    rb.root.position.set(r.x, 0, r.z); rb.root.rotation.y = r.yaw; rb.sh.position.set(r.x, 0.025, r.z);
    rb.body.rotation.z = Math.PI * r.flip; rb.body.position.y = 0.2 * r.flip + Math.sin(Math.PI * r.flip) * 0.3;
    rb.sos.visible = r.flip > 0.5;
    if (r.moving) rb.br.rotation.y += dt * 0.012;
    const col = k === 'dead' ? '#ff3b30' : k === 'off' ? '#8a93a0' : m.warn ? '#ff9f0a' : k === 'report' ? '#4aa3ff' : '#2fbf71';
    rb.ledM.color.set(col); rb.ledM.emissive.set(col); rb.ledM.emissiveIntensity = k === 'dead' || k === 'report' ? (Math.sin(t * 0.006) > 0 ? 1.4 : 0.1) : 0.9;
    const suck = r.moving && k !== 'off', sx = Math.sin(r.yaw), sz = Math.cos(r.yaw);
    for (const d of rb.dust) { d.m.visible = suck && (k === 'collect' || d.p < 0.34); if (!suck) continue; d.p = (d.p + dt * 0.0011) % 1; const f = 0.33 + (1 - d.p) * 0.55, s = d.dx * (1 - d.p); d.m.position.set(r.x + sx * f + sz * s, 0.05 + d.p * 0.03, r.z + sz * f - sx * s); d.m.scale.setScalar(1 - d.p * 0.7); }
    const txt = `🐍${k === 'dead' || k === 'report' ? ` ${m.text} ${m.icon}` : k === 'off' ? '💤' : k === 'collect' || r.i ? '🧹' : '🔋'}${m?.idea && k !== 'dead' ? '💡' : ''}${m?.warn && k !== 'dead' ? '⚠' : ''}`; // 짧게 (직원 이름표를 안 가림 · 자세히는 누르면)
    if (rb.txt !== txt) { rb.txt = txt; rb.e.textContent = txt; rb.w = 0; }
  }
  const SPEED = 0.0011; // m/ms
  // 🏛 v228.103 회의: 참석자는 길(MEET_LANE)로 들어와 회의 자리에 앉아 말함 · 끝나면 원래 길(없으면 제자리)로
  const P = ([x, z]) => ({ x, z });
  const exitFrom = c => { const E = MEET_EXIT[c.s.id] || []; if (!E.length) return []; let bi = 0, bd = 1e9; E.forEach(([x, z], i) => { const d = Math.hypot(x - c.pos.x, z - c.pos.z); if (d < bd) { bd = d; bi = i; } }); return E.slice(bi); };
  const approach = sp => (sp.f === '-z' ? [[MEET_AX, MEET_LANE], [MEET_AX, sp.z]] : [[sp.x, MEET_LANE]]);
  let mAt = -1e9, mOn = false, mWho = new Set();
  // 다음 점 · 회의에서 돌아오는 길이 끝나면 원래 도는 길로
  const adv = c => { c.ri = (c.ri + 1) % c.route.length; if (c.backN && c.ri >= c.backN) { c.route = ROUTE[c.s.id]; c.ri = 0; c.backN = 0; } };
  function meetSync(t) {
    if (t - mAt < 500) return; mAt = t;
    let m = null; try { m = meet(); } catch { m = null; }
    mOn = !!m?.on; mWho = mOn && m.who instanceof Set ? m.who : new Set();
    let k = 0;
    for (const c of people) {
      const inM = mOn && mWho.has(c.s.id);
      if (inM && !c.meet) {
        const sp = MEET_SEATS[k++ % MEET_SEATS.length];
        c.meet = sp; c.backN = 0; c.route = [...exitFrom(c), ...approach(sp)].map(P).concat([{ x: sp.x, z: sp.z, f: sp.f, sit: true, w: 1e9, act: 'talk' }]); c.ri = 0; c.wait = 0;
      } else if (inM) k++;
      else if (!inM && c.meet) {
        const back = [...approach(c.meet).reverse(), ...(MEET_EXIT[c.s.id] || []).slice().reverse()].map(P), R0 = ROUTE[c.s.id];
        c.meet = null; c.ri = 0; c.wait = 0;
        if (R0) { c.route = [...back, ...R0]; c.backN = back.length; } else { c.route = [...back, { x: c.sp.x, z: c.sp.z, f: c.sp.f, sit: !!c.sp.sit, w: 1e9, act: c.sp.sit ? 'type' : 'idle' }]; c.backN = 0; }
      }
    }
  }
  const lerpYaw = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
  function step(c, dt, t) {
    const R = c.route;
    let walking = false;
    if (R) {
      const cur = R[c.ri];
      if (c.wait > 0) { // 머무는 중
        c.wait -= dt; if (cur.sit) c.sit = Math.min(1, c.sit + dt / 500); c.act = cur.act || 'idle';
        if (cur.f) c.yaw = lerpYaw(c.yaw, YAW[cur.f], Math.min(1, dt / 200));
        if (cur.w >= 1e8 && c.wait < 1e8) c.wait = 1e9; // 🏛 회의 자리·집 자리는 계속 머묾
        if (c.wait <= 0) adv(c);
      } else if (c.sit > 0.01) { c.sit = Math.max(0, c.sit - dt / 500); c.act = 'idle'; } // 일어나기 먼저
      else {
        const nx = R[c.ri], dx = nx.x - c.pos.x, dz = nx.z - c.pos.z, d = Math.hypot(dx, dz), mv = SPEED * dt;
        if (d <= mv) { c.pos.x = nx.x; c.pos.z = nx.z; if (nx.w) c.wait = nx.w; else adv(c); }
        else { c.pos.x += dx / d * mv; c.pos.z += dz / d * mv; walking = true; c.yaw = lerpYaw(c.yaw, Math.atan2(dx, dz), Math.min(1, dt / 140)); }
        c.act = 'walk';
      }
    }
    c.walkAmt += ((walking ? 1 : 0) - c.walkAmt) * Math.min(1, dt / 160);
    if (walking) c.ph += dt * 0.0105;
    c.root.position.set(c.pos.x, 0, c.pos.z); c.root.rotation.y = c.yaw; c.sh.position.set(c.pos.x, 0.025, c.pos.z);
    const a = c.act;
    let reach = null, nod = 0, look = null;
    if (a === 'reach') { const k = Math.max(0, Math.sin(t * 0.0011 + c.seed)); reach = { s: c.seed % 2 ? 1 : -1, amt: k * k }; }
    if (a === 'look') look = [Math.sin(t * 0.0012 + c.seed) * 0.6, -0.15];
    pose(c, { sit: c.sit, walkAmt: c.walkAmt, ph: c.ph, type: a === 'type' && c.sit > 0.9, talk: a === 'talk' ? 1 : 0, t, seed: c.seed, reach, nod, look });
  }

  // ── 카메라 (사무실과 같은 정사영 아이소)
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  cam.position.copy(new T.Vector3(1, ELEV, 1).normalize().multiplyScalar(60)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const ext = (() => {
    const inv = cam.matrixWorldInverse; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const x of [-FX - 0.5, FX + 0.35]) for (const z of [-FZ - 0.5, FZ + 0.35]) for (const y of [-0.9, WH + 0.15]) { const q = new T.Vector3(x, y, z).applyMatrix4(inv); a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); }
    return { cx: (a + b) / 2, cy: (c + d) / 2, w: b - a, h: d - c };
  })();
  const RATIO = Math.min(0.95, Math.max(0.6, ext.h / ext.w + 0.02));
  let BW = 0, BH = 0, dirty = true;
  const fit = () => {
    BW = Math.max(100, box.clientWidth || wrap.clientWidth || 358); BH = Math.round(BW * RATIO);
    wrap.style.height = BH + 'px'; renderer.setSize(BW, BH, true);
    let w = ext.w * 1.02, h = ext.h * 1.02; const asp = BW / BH; if (w / h > asp) h = w / asp; else w = h * asp;
    Object.assign(cam, { left: ext.cx - w / 2, right: ext.cx + w / 2, top: ext.cy + h / 2, bottom: ext.cy - h / 2 }); cam.updateProjectionMatrix(); dirty = true;
  };
  fit();
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (Math.abs((box.clientWidth || 0) - BW) > 1) { fit(); kick(); } }) : null; ro?.observe(box);
  const v3 = new T.Vector3();
  const proj = (X, Y, Z) => { v3.set(X, Y, Z).project(cam); return { x: (v3.x + 1) / 2 * BW, y: (1 - v3.y) / 2 * BH }; };

  // ── 이름표 (11px · 겹침 풀기) · 누르면 카드
  const layer = document.createElement('div'); layer.className = 'lablayer'; wrap.appendChild(layer);
  const pills = {};
  for (const c of people) {
    const e = document.createElement('button'); e.type = 'button'; e.className = 'labtag'; e.dataset.lab = c.s.id; e.setAttribute('aria-label', `${c.s.name} · ${c.s.role}`);
    e.innerHTML = `<i></i><span class="le">${c.s.emoji}</span><b>${c.s.name}</b>`;
    e.querySelector('i').style.background = LAB_DOT[c.s.status];
    layer.appendChild(e); pills[c.s.id] = { e, w: 0, h: 0 };
  }
  for (const c of stkPeople) { // 📈 회색 점 (근무 아님 · 준비 중)
    const e = document.createElement('button'); e.type = 'button'; e.className = 'labtag labstk'; e.dataset.lab = c.s.id; e.setAttribute('aria-label', `${c.s.name} · 📈 주식팀 (모의 준비 · 거래 안 함)`);
    e.innerHTML = `<i></i><span class="le">${c.s.emoji}</span><b>${c.s.name}</b>`;
    e.querySelector('i').style.background = LAB_DOT.off;
    layer.appendChild(e); pills[c.s.id] = { e, w: 0, h: 0 };
  }
  // 🏛 회의실 이름표 (누르면 회의실 판) · 회의 중이면 탁자 위 '🗣 연구 회의' 말풍선 + 앉은 사람 이름표에 🗣
  for (const c of people) { const m = document.createElement('span'); m.className = 'lm'; m.textContent = '🗣'; m.hidden = true; pills[c.s.id].e.appendChild(m); pills[c.s.id].m = m; }
  const mtag = document.createElement('button'); mtag.type = 'button'; mtag.className = 'labtag labmtag'; mtag.dataset.lab = 'meet'; mtag.setAttribute('aria-label', '연구실 회의실 · 게시판 · 연구 회의'); mtag.innerHTML = '<span class="le">🏛</span><b>회의실</b>'; layer.appendChild(mtag);
  const mpl = { e: mtag, w: 0, h: 0 };
  // 📈 주식팀 구석 이름표 (글만 · 누르면 아님 · 간판 자리)
  let spl = null;
  if (stkPeople.length) { const e = document.createElement('span'); e.className = 'labtag labstksign'; e.textContent = '📈 주식팀'; e.setAttribute('aria-hidden', 'true'); layer.appendChild(e); spl = { e, w: 0, h: 0 }; }
  if (rb) { const e = document.createElement('button'); e.type = 'button'; e.className = 'labtag labstk labbot'; e.dataset.lab = BOT_STAFF.id; e.setAttribute('aria-label', '파이썬봇 로봇청소기 · 누르면 상태'); layer.appendChild(e); rb.e = e; }
  const zl = document.createElement('div'); zl.className = 'labsign'; zl.textContent = LAB_NAME; layer.appendChild(zl);
  layer.addEventListener('click', e => { const b = e.target.closest?.('[data-lab]'); if (b) { e.stopPropagation(); onPick(b.dataset.lab); } });
  const onTap = ev => {
    const r = renderer.domElement.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = null, bd = 34;
    for (const c of [...people, ...stkPeople]) for (const hy of [1.0, 1.7]) { const q = proj(c.pos.x, hy - (c.sit > 0.5 ? 0.35 : 0), c.pos.z), d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = c; } }
    let hitBot = false; if (rb) { const q = proj(rb.r.x, 0.12, rb.r.z), d = Math.hypot(q.x - x, q.y - y); hitBot = d < Math.min(26, bd); } // 🐍 로봇
    if (hitBot) onPick(BOT_STAFF.id);
    else if (best) onPick(best.s.id);
    else { const q = proj(MEET_T.x, 0.8, MEET_T.z); if (Math.hypot(q.x - x, q.y - y) < 48) onPick('meet'); } // 🏛 회의 탁자
  };
  renderer.domElement.addEventListener('click', onTap);
  function overlay() {
    const items = [];
    for (const c of people) {
      const pl = pills[c.s.id], sm = !!c.meet && c.sit > 0.5;
      if (pl.m.hidden === sm) { pl.m.hidden = !sm; pl.w = 0; }
      if (!pl.w) { pl.w = pl.e.offsetWidth || 54; pl.h = pl.e.offsetHeight || 18; }
      const q = proj(c.pos.x, 2.3 - c.sit * 0.42 + c.body.position.y, c.pos.z);
      items.push({ k: c.s.id, x: q.x, y: q.y, w: pl.w, h: pl.h });
    }
    for (const c of stkPeople) {
      const pl = pills[c.s.id];
      if (!pl.w) { pl.w = pl.e.offsetWidth || 54; pl.h = pl.e.offsetHeight || 18; }
      const q = proj(c.pos.x, 2.3 - c.sit * 0.42 + c.body.position.y, c.pos.z);
      items.push({ k: c.s.id, x: q.x, y: q.y, w: pl.w, h: pl.h });
    }
    if (spl) { if (!spl.w) { spl.w = spl.e.offsetWidth || 60; spl.h = spl.e.offsetHeight || 18; } const q = proj(STK_RUG.x - 0.3, -0.6, LFZ + 0.35); /* 깔개 앞 (사람 이름표 아래 · 안 다툼) */ items.push({ k: '#s', x: q.x, y: q.y, w: spl.w, h: spl.h }); }
    const talk = people.some(c => c.meet && c.sit > 0.5);
    if (mtag.classList.contains('on') !== talk) { mtag.classList.toggle('on', talk); mtag.innerHTML = talk ? '<span class="le">🗣</span><b>연구 회의</b>' : '<span class="le">🏛</span><b>회의실</b>'; mpl.w = 0; }
    if (!mpl.w) { mpl.w = mtag.offsetWidth || 60; mpl.h = mtag.offsetHeight || 18; }
    { const q = talk ? proj(MEET_T.x, 1.9, MEET_T.z) : proj(MEET_T.x - 1.45, 1.5, MEET_T.z - 0.95); items.push({ k: '#m', x: q.x, y: q.y, w: mpl.w, h: mpl.h }); }
    // 🐍 로봇: 자리는 진짜 자리 그대로 · 몸을 가리는 다른 이름표는 잠깐 흐리게 (배치는 예전 그대로)
    let rq = null;
    if (rb?.e) { if (!rb.w) { rb.w = rb.e.offsetWidth || 40; rb.h = rb.e.offsetHeight || 18; } const q = proj(rb.r.x, 0.1, rb.r.z); rq = { x: q.x, y0: q.y - 11, y1: q.y + 9, w: 16 }; rb.e.style.transform = `translate(${(q.x - rb.w / 2).toFixed(1)}px,${(q.y + 12).toFixed(1)}px)`; }
    for (const b of pillLayout(items, BW, BH, { pad: 3, gap: 2, iter: 30 })) {
      const e = b.k === '#m' ? mtag : b.k === '#s' ? spl.e : pills[b.k].e, dim = !!rq && b.left < rq.x + rq.w && b.left + b.w > rq.x - rq.w && b.top < rq.y1 && b.top + b.h > rq.y0;
      e.style.transform = `translate(${b.left.toFixed(1)}px,${b.top.toFixed(1)}px)`;
      const op = dim ? '0.3' : ''; if (e.style.opacity !== op) e.style.opacity = op;
    }
  }

  // ── 그리기 루프 (카드가 보일 때만 · 초당 20번 · 절전·숨은 탭이면 멈춤)
  let raf = 0, tmo = 0, last = 0, t = 0, seen = true, dead = false;
  const mode = () => labMode({ visible: seen, paused: !!isPaused(), hidden: typeof document !== 'undefined' && !!document.hidden });
  function frame(dt) {
    t += dt;
    meetSync(t);
    for (const c of people) step(c, dt, t);
    for (const c of stkPeople) step(c, dt, t);
    try { rbStep(dt, t); } catch { /* 그림만 */ }
    try { visStep(); } catch { /* 그림만 */ }
    renderer.render(scene, cam); dirty = false;
    overlay();
  }
  const loop = now => {
    raf = 0; if (dead || mode() !== 'render') return;
    const dt = now - last;
    if (labDue(dt) || dirty) { last = now; try { frame(Math.min(200, dt)); } catch (e) { fail(e); return; } }
    tmo = setTimeout(() => { tmo = 0; if (!dead && !raf) raf = requestAnimationFrame(loop); }, Math.max(0, 1000 / LAB_FPS - 12)); // rAF 를 매번 깨우지 않음 (120Hz 폰 배터리)
  };
  function kick() { if (dead || raf || tmo || mode() !== 'render') return; last = performance.now() - 1000 / LAB_FPS; raf = requestAnimationFrame(loop); }
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) seen = e.isIntersecting; kick(); }, { threshold: 0.01 }) : null;
  io?.observe(wrap);
  const onVis = () => kick(); document.addEventListener('visibilitychange', onVis);
  const onLost = ev => { ev.preventDefault?.(); fail(Object.assign(new Error('GPU 잃음'), { lost: true })); };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  function fail(e) { console.warn('B1 픽셀 랩스 3D 오류 → 칩 목록', e); api.destroy(); onFail(e); }
  frame(16); // 첫 장
  kick();
  const api = {
    kick,
    status(s) { const pl = pills[s.id]; if (pl) pl.e.querySelector('i').style.background = LAB_DOT[s.status]; },
    head: id => { const c = people.find(p => p.s.id === id); return c ? proj(c.pos.x, 1.7 - c.sit * 0.35, c.pos.z) : null; },
    get bot() { return rb ? { ...rb.r, mood: rb.mood, text: rb.txt } : null; }, // 🐍 시험·확인용
    get running() { return !!(raf || tmo); },
    get meeting() { return people.filter(c => c.meet).map(c => c.s.id); }, // 🏛 시험·확인용
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, w: BW, h: BH }),
    destroy() {
      if (dead) return; dead = true;
      if (raf) cancelAnimationFrame(raf); if (tmo) clearTimeout(tmo); raf = tmo = 0;
      io?.disconnect(); ro?.disconnect(); document.removeEventListener('visibilitychange', onVis);
      renderer.domElement.removeEventListener('click', onTap); renderer.domElement.removeEventListener('webglcontextlost', onLost);
      scene.traverse(o => { if (o.isMesh) o.geometry?.dispose?.(); });
      for (const x of own) x.dispose?.();
      renderer.dispose(); renderer.forceContextLoss?.();
      wrap.remove();
    },
  };
  return api;
}
