// ⚖ v228.235 청문회 3D 법정 (사무실 3D 와 같은 사람 모델·조명 · kit3 도구만 빌림 · 모델은 모두 코드로 만든 오리지널)
//  보기만 · 탭이 보일 때만 그림 (courtui.js 가 부름) · 3D 를 못 쓰는 폰은 courtui 의 도트 그림으로
import { kit3, glInfo, lookOf } from './office3d.js';

export const CREW3 = Object.freeze({
  pro: { hair: '#24222c', shirt: '#8f2f3a', suit: true, glasses: '#22222a', pants: '#3a2228' },
  def: { hair: '#a8623a', shirt: '#2f6d8f', collar: '#f4f1ea', long: true, pants: '#24394a' },
  jud: { hair: '#d5d0dc', shirt: '#2a2536', collar: '#ffffff', glasses: '#c9a24a', pants: '#2a2536' },
});
const POS = { pro: [-2.75, 0, 0.35, 0.42], def: [2.75, 0, 0.35, -0.42], jud: [0, 0.75, -2.15, 0], who: [0, 0.12, 1.75, 0] };
// 망치 각도 (순수): 판사 차례 a ms 뒤 · 들었다가 hit 에 내려침 → 두 번 튐
export function gavel(a, hit = 350) {
  if (a < 0) return 0; if (a < hit * 0.7) return Math.sin(a / (hit * 0.7) * Math.PI / 2); if (a < hit) return 1 - (a - hit * 0.7) / (hit * 0.3);
  const b = a - hit; return b < 420 ? Math.abs(Math.sin(b / 210 * Math.PI)) * 0.35 * (1 - b / 420) : 0;
}
export async function createCourt3d(box, { force = false, onFail = () => {} } = {}) {
  const info = glInfo(); if (!info.ok || (info.soft && !force)) return null;
  const K = kit3(await import('./../vendor/three.module.min.js')), { T, C, M, mesh, at, rbox, cyl, sphere, person, pose, plant, canvasTex, glowTex, bake } = K;
  let r; try { r = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' }); } catch { return null; }
  r.setPixelRatio(Math.min(2.5, globalThis.devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
  const cv = r.domElement; cv.className = 'c3d'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '검사, 판사, 변호사와 피고가 있는 3D 법정'); box.prepend(cv);
  const own = [], scene = new T.Scene(); scene.background = new T.Color('#6b4a35');
  scene.add(new T.HemisphereLight('#fff7ec', '#b08a68', 1.5));
  const key = new T.DirectionalLight('#fff0dc', 2.3); key.position.set(-4, 9, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, near: 1, far: 24 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; scene.add(key);
  const fl = new T.DirectionalLight('#e9f0ff', 0.45); fl.position.set(6, 5, 4); scene.add(fl);
  const st = new T.Group(), add = (o, x, y, z) => { st.add(at(o, x, y, z)); return o; }, tex = (w, h, f) => { const t = canvasTex(w, h, f); own.push(t); return t; };
  const wood = M('#8a5a3c', { r: 0.6 }), dark = M('#6b4029', { r: 0.55 }), light = M('#c08a5a', { r: 0.6 }), gold = M('#e0b04a', { r: 0.35, m: 0.35 }), wall = M('#a97b58', { r: 0.8 });
  // 바닥 (나무 널) · 붉은 길
  const ft = tex(512, 512, g => { for (let y = 0; y < 8; y++) { g.fillStyle = y % 2 ? '#d9b78c' : '#d2ae82'; g.fillRect(0, y * 64, 512, 64); g.fillStyle = 'rgba(110,70,40,.35)'; g.fillRect(0, y * 64, 512, 2); g.fillRect((y * 190) % 512, y * 64, 2, 64); } }); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(2, 1.6);
  const fm = new T.MeshStandardMaterial({ map: ft, roughness: 0.7 }); own.push(fm); const floor = mesh(new T.PlaneGeometry(12, 9), fm, false, true); floor.rotation.x = -Math.PI / 2; at(floor, 0, 0, 0.8); scene.add(floor);
  add(rbox(2.3, 0.03, 5.2, 0.01, M('#a8434b', { r: 0.95 }), false), 0, 0.015, 2.0); for (const s of [-1, 1]) add(rbox(0.07, 0.034, 5.2, 0.01, gold, false), s * 1.05, 0.018, 2.0);
  // 뒷벽 · 나무 판 · 기둥 · 창 · 저울 문장
  add(rbox(12, 5, 0.3, 0.02, wall), 0, 2.5, -3.6); for (let i = -4; i <= 4; i++) add(rbox(1.08, 1.75, 0.08, 0.04, wood), i * 1.22, 0.98, -3.42); add(rbox(12, 0.12, 0.16, 0.03, dark), 0, 1.95, -3.4);
  for (const x of [-1.95, 1.95, -4.3, 4.3]) { add(cyl(0.2, 0.23, 3.9, '#efe3cd', 20), x, 1.95, -3.2); add(rbox(0.6, 0.18, 0.5, 0.04, '#f6ecd8'), x, 3.95, -3.2); add(rbox(0.6, 0.2, 0.5, 0.04, '#e3d3b8'), x, 0.1, -3.2); }
  for (const x of [-3.12, 3.12]) { add(rbox(1.25, 1.6, 0.08, 0.04, '#f0e4ce'), x, 2.95, -3.42); add(rbox(1.05, 1.4, 0.06, 0.02, M('#bfe3f5', { emissive: '#9fd0ea', ei: 0.35 }), false), x, 2.95, -3.38); add(rbox(0.05, 1.4, 0.08, 0.01, '#f0e4ce'), x, 2.95, -3.35); add(rbox(1.05, 0.05, 0.08, 0.01, '#f0e4ce'), x, 2.95, -3.35); }
  { const y = 3.35, d = cyl(0.62, 0.62, 0.08, dark, 32); d.rotation.x = Math.PI / 2; add(d, 0, y, -3.4); const rg = mesh(new T.TorusGeometry(0.6, 0.045, 8, 36), gold); add(rg, 0, y, -3.35);
    add(rbox(0.05, 0.62, 0.05, 0.015, gold), 0, y, -3.32); add(rbox(0.72, 0.05, 0.05, 0.015, gold), 0, y + 0.22, -3.32); add(rbox(0.34, 0.06, 0.06, 0.02, gold), 0, y - 0.32, -3.32);
    for (const s of [-1, 1]) { add(rbox(0.015, 0.24, 0.02, 0.004, gold), s * 0.32, y + 0.09, -3.32); const p = mesh(new T.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gold); p.scale.y = 0.6; add(p, s * 0.32, y - 0.03, -3.3); } }
  // 판사석 (단 위) · 검사석 · 변호사석 · 피고석 난간
  add(rbox(3.6, 0.75, 1.9, 0.04, dark), 0, 0.37, -2.35); add(rbox(3.0, 1.55, 0.35, 0.05, wood), 0, 0.78, -1.45); add(rbox(3.25, 0.12, 0.7, 0.04, light), 0, 1.6, -1.52); for (const x of [-1, 0, 1]) add(rbox(0.82, 1.0, 0.06, 0.03, light), x, 0.75, -1.26);
  add(rbox(1.0, 1.5, 0.16, 0.08, '#8c2f38'), 0, 1.75, -2.85); add(rbox(0.42, 0.05, 0.3, 0.02, '#ffffff'), -0.75, 1.69, -1.5); add(cyl(0.17, 0.19, 0.07, dark, 18), 0.78, 1.69, -1.42);
  for (const s of [-1, 1]) { const g = new T.Group(); g.add(at(rbox(1.75, 0.86, 0.12, 0.03, wood), 0, 0.43, 0.3), at(rbox(1.95, 0.09, 0.8, 0.03, light), 0, 0.9, 0), at(rbox(0.1, 0.86, 0.6, 0.03, wood), -0.82, 0.43, 0), at(rbox(0.1, 0.86, 0.6, 0.03, wood), 0.82, 0.43, 0), at(rbox(1.3, 0.55, 0.05, 0.02, light), 0, 0.45, 0.37));
    const pp = rbox(0.34, 0.02, 0.44, 0.005, '#fffdf4'); pp.rotation.y = s * 0.2; g.add(at(pp, s * 0.45, 0.96, 0.05), at(rbox(0.3, 0.16, 0.22, 0.02, s < 0 ? '#8f2f3a' : '#2f6d8f'), -s * 0.55, 1.02, 0)); g.rotation.y = -s * 0.42; at(g, s * 2.52, 0, 0.92); st.add(g); add(plant(0.95), s * 4.35, 0, -1.9); }
  add(rbox(1.75, 0.12, 1.3, 0.04, dark), 0, 0.06, 1.75); add(rbox(1.75, 0.09, 0.1, 0.03, light), 0, 0.9, 2.35); for (const s of [-1, 1]) add(rbox(0.1, 0.09, 1.2, 0.03, light), s * 0.83, 0.9, 1.78); for (let i = -4; i <= 4; i++) add(cyl(0.032, 0.032, 0.76, wood, 8), i * 0.2, 0.5, 2.35);
  scene.add(bake(st));
  const ppl = {}, set = (k, look) => { const c = person(look), p = POS[k]; at(c.root, p[0], p[1], p[2]); c.root.rotation.y = p[3]; if (ppl[k]) { const o = ppl[k].root; scene.remove(o); o.traverse(x => x.geometry?.dispose?.()); } ppl[k] = c; scene.add(c.root); };
  for (const k of ['pro', 'def', 'jud']) set(k, CREW3[k]);
  let who = ''; const seat = w => { if (w !== who) { who = w; set('who', lookOf(w)); } };
  const gv = new T.Group(); { const h = cyl(0.11, 0.11, 0.3, dark, 16); h.rotation.x = Math.PI / 2; gv.add(at(h, -0.42, 0.06, 0), at(rbox(0.46, 0.05, 0.05, 0.02, light), -0.18, 0.06, 0)); for (const s of [-1, 1]) { const q = cyl(0.118, 0.118, 0.03, gold, 16); q.rotation.x = Math.PI / 2; gv.add(at(q, -0.42, 0.06, s * 0.1)); } } at(gv, 1.2, 1.75, -1.42); scene.add(gv);
  const gt = glowTex(); own.push(gt); const sm = new T.SpriteMaterial({ map: gt, color: '#ffd76a', transparent: true, depthWrite: false }); own.push(sm); const spark = new T.Sprite(sm); at(spark, 0.78, 1.8, -1.2); spark.visible = false; scene.add(spark);
  const cam = new T.PerspectiveCamera(33, 1.5, 0.1, 60); let W = 0, H = 0, dead = false;
  const size = () => { const w = box.clientWidth, h = Math.round(w * 0.72); if (!w || (w === W && h === H)) return; W = w; H = h; r.setSize(w, h, false); cv.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const v = new T.Vector3(), proj = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) * 50, (1 - v.y) * 50]; };
  const lost = e => { e.preventDefault?.(); api.destroy(); onFail(); }; cv.addEventListener('webglcontextlost', lost);
  const api = {
    // t: 진행 ms (쉬는 중 null) · p: 'pro'|'def'|'jud'|'' · hit: 판사 차례에서 내려치는 ms
    draw({ who: w, t, p, at0 = 0, hit = 350, now }) {
      if (dead) return; seat(w); size(); const a = p === 'jud' ? t - at0 : -1, g = gavel(a, hit), sway = Math.sin(now * 0.00025) * 0.22;
      cam.position.set(sway, 3.35, 9.6); cam.lookAt(sway * 0.3, 1.62, -0.6);
      for (const [k, c] of Object.entries(ppl)) { const on = p === k; pose(c, { sit: 0, walkAmt: 0, ph: 0, type: false, talk: on, t: now, seed: { pro: 1.3, def: 2.9, jud: 4.1, who: 0.7 }[k], look: k === 'who' ? (p ? [p === 'pro' ? -0.5 : p === 'def' ? 0.5 : 0, p === 'jud' ? 0.4 : 0.14] : null) : k === 'jud' && !on ? [p === 'pro' ? -0.45 : p === 'def' ? 0.45 : 0, 0.12] : null, reach: on && k !== 'jud' ? { s: k === 'pro' ? 1 : -1, amt: 1 } : null }); }
      const A = ppl.jud.arms.find(x => x.s > 0); A.sh.rotation.x = -0.95 - g * 0.9; A.el.rotation.x = -0.5; gv.rotation.z = -g * 1.15;
      const sp = a >= hit && a < hit + 260; spark.visible = sp; if (sp) spark.scale.setScalar(0.5 + (a - hit) / 260 * 1.1); sm.opacity = sp ? 1 - (a - hit) / 260 : 0;
      r.render(scene, cam);
    },
    tag: k => { const q = POS[k]; return proj(...({ pro: [-2.5, 0.3, 1.45], def: [2.5, 0.3, 1.45], jud: [-1.42, 1.02, -1.2] }[k] || q)); },
    destroy() { if (dead) return; dead = true; cv.removeEventListener('webglcontextlost', lost); scene.traverse(o => { if (o.isMesh) o.geometry?.dispose?.(); }); for (const x of own) x.dispose?.(); key.shadow.map?.dispose?.(); r.dispose(); r.forceContextLoss?.(); cv.remove(); },
    info: () => ({ calls: r.info.render.calls, tris: r.info.render.triangles }),
  };
  return api;
}
