// 📌 v228.125 연구소 메모 게시판 3D (그림만 · 매매·메모 결정은 labmemo.js)
//  · 📚 복기·매도실 북쪽 유리벽 안쪽 (탁자 동쪽 · 남쪽 카메라를 봄) 작은 코르크 판 · 색 쪽지 3장까지 (⚠ 빨강 · ✅ 초록 · 실전은 진하게)
//    그림판은 쪽지가 바뀔 때만 다시 그림 · 판을 누르면 📚 복기·매도실 시트 (📌 메모 게시판 포함)
//  · 1층 대표실 문 옆 바닥에 'B1 ⬇ 계단' (B1 연구소는 따로 그린 장면이라 계단은 그림)
//  · 🔬 은호: 메모를 새로 붙이면 (pin 시각이 바뀜) 계단 → 대표실 문 앞 → 복기·매도실 → 판 앞에서 붙이고 (손 뻗기 · '📌 연구 메모 붙였어요') → 계단으로 돌아감
//    새 쪽지는 은호가 붙인 뒤에 보임 · 🧘 동작 줄이기면 걷지 않고 바로 보임
//  · 붙이고 1~2분 뒤 🎯 유진 · 👔 승우 · 📝 다인이 가끔 메모를 받으러 감 (📚 복기 수칙 메모 걷기 그대로 · 붙임마다 한 번)
//  이 파일은 three 를 직접 안 읽음 (office3d 의 kit3 를 받음)
import { lmNotes } from './labmemo.js';
import { memoStart } from './rvroom.js';

export const LM3 = Object.freeze({
  board: [-7.55, 1.56], stand: [-7.55, 2.2], stair: [-4.75, 9.3],
  way: [[-4.75, 8.7], [-4.75, 6.4], [-5.7, 6.4], [-5.7, 4.7], [-7.1, 4.7], [-7.1, 3.95], [-7.2, 2.6], [-7.55, 2.2]],
  speed: 2.2, pinMs: 2500, sayMs: 4000, fresh: 10 * 60e3, takeMin: 60e3, takeMax: 120e3, w: 256, h: 168,
});
const COL = { neg: '#ffb3a7', negL: '#e8573f', pos: '#bfe8b0', posL: '#2e9b63' };
export const lmNoteKey = ns => ns.map(([d, t, p]) => `${d}|${t}|${p}`).join('/');
// 코르크 판 그리기 (canvas 2d · 순수에 가깝게 · 시험은 가짜 g)
export function lmDrawBoard(g, notes, { w = LM3.w, h = LM3.h } = {}) {
  g.fillStyle = '#7a5532'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c99a63'; g.fillRect(8, 8, w - 16, h - 16);
  g.fillStyle = 'rgba(90,60,30,.18)'; for (let i = 0; i < 70; i++) g.fillRect((i * 53) % (w - 20) + 10, (i * 31) % (h - 20) + 10, 2, 2);
  g.fillStyle = '#3a2614'; g.font = 'bold 17px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('📌 연구소 메모', 14, 12);
  if (!notes.length) { g.fillStyle = 'rgba(58,38,20,.6)'; g.font = '14px sans-serif'; g.fillText('(아직 없음)', 14, 44); return; }
  notes.slice(0, 3).forEach(([d, t, p], i) => {
    const x = 12 + i * 80, y = 40 + (i % 2) * 8, pos = d > 0, live = p === 'live' || p === 'ok';
    g.save(); g.translate(x + 36, y + 50); g.rotate((i - 1) * 0.06); g.translate(-36, -50);
    g.fillStyle = pos ? COL.pos : COL.neg; g.globalAlpha = live ? 1 : 0.8; g.fillRect(0, 0, 72, 100); g.globalAlpha = 1;
    g.fillStyle = pos ? COL.posL : COL.negL; g.fillRect(0, 0, 72, 6);
    g.beginPath(); g.arc(36, 8, 5, 0, Math.PI * 2); g.fillStyle = '#d23a32'; g.fill();
    g.fillStyle = '#222'; g.font = 'bold 13px sans-serif'; g.fillText(pos ? '✅' : '⚠', 6, 18);
    g.font = '11px sans-serif';
    const s = String(t || ''); for (let k = 0; k < 4; k++) { const ln = s.slice(k * 6, k * 6 + 6); if (ln) g.fillText(ln, 6, 38 + k * 14); }
    if (p === 'ok') { g.font = 'bold 11px sans-serif'; g.fillStyle = COL.posL; g.fillText('검증됨', 6, 86); }
    g.restore();
  });
}
// 판 (buildRoom 안 · 굽기 전에) → { set(notes) 다시 그렸나, hit(proj, x, y) }
export function lmBoard3(K, stat) {
  const { T, at, rbox, mesh } = K, [bx, bz] = LM3.board;
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null; if (!c) return null;
  c.width = LM3.w; c.height = LM3.h;
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  stat.add(at(rbox(1.16, 0.78, 0.05, 0.02, '#6b4a2e'), bx, 1.55, bz + 0.03));
  stat.add(at(mesh(new T.PlaneGeometry(1.1, 0.72), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), false, false), bx, 1.55, bz + 0.06));
  // 🪜 B1 계단 (대표실 문 옆 앞쪽 바닥 · 어두운 구멍 · 계단 줄 · 표지)
  { const [sx, sz] = LM3.stair; stat.add(at(rbox(0.95, 0.02, 1.0, 0.01, '#3b3630'), sx, 0.012, sz));
    for (let i = 0; i < 4; i++) stat.add(at(rbox(0.85, 0.02, 0.05, 0.005, '#9a8f80'), sx, 0.03, sz - 0.38 + i * 0.25));
    const sg = K.canvasTex(160, 64, q => { q.fillStyle = '#1f3b2b'; q.fillRect(0, 0, 160, 64); q.fillStyle = '#e8f5ec'; q.font = 'bold 30px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('B1 ⬇ 계단', 80, 33); });
    stat.add(at(K.cyl(0.02, 0.02, 1.1, '#2a2b2e', 6), sx + 0.5, 0.55, sz - 0.5));
    stat.add(at(mesh(new T.PlaneGeometry(0.5, 0.2), new T.MeshStandardMaterial({ map: sg, roughness: 0.5 }), false, false), sx + 0.5, 1.15, sz - 0.48)); }
  const g = c.getContext('2d');
  let key = null;
  const set = notes => { const k = lmNoteKey(notes); if (k === key) return false; key = k; try { g.setTransform(1, 0, 0, 1, 0, 0); lmDrawBoard(g, notes); tex.needsUpdate = true; } catch { /* 그림만 */ } return true; };
  set([]);
  const hit = (proj, x, y) => { let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const dx of [-0.58, 0.58]) for (const yy of [1.16, 1.94]) { const q = proj(bx + dx, yy, bz); l = Math.min(l, q.x); r = Math.max(r, q.x); t = Math.min(t, q.y); b = Math.max(b, q.y); } return x >= l - 4 && x <= r + 4 && y >= t - 4 && y <= b + 4; };
  return { set, hit };
}
// 은호 걸음 상태 (순수 · 시험) : v.pin 이 바뀌면 시작 (처음 본 값은 10분 안에 붙인 것만)
export function lmVisitStart(st, v, now = Date.now()) {
  if (!v || !v.on) return false; // 값이 오기 전엔 기억 안 함 (늦게 온 옛 값으로 걷지 않게)
  const pin = +v.pin || 0;
  if (st.pin === undefined) { st.pin = pin; return !!pin && now - pin < LM3.fresh; }
  if (pin && pin !== st.pin) { st.pin = pin; return now - pin < LM3.fresh; }
  return false;
}
const LOOK = { hair: '#2b2a33', shirt: '#f4f1ea', collar: '#5a7fd6', glasses: '#3a3a44', pants: '#3b4256' }; // lab3d 🔬 은호와 같은 모습
// 은호 손님 (makeRenderer 안) → step(office, t, dt) → 움직였나
export function lmVisitor3(K, scene, layer, proj, { board = null, calm = false } = {}) {
  const st = {}; let c = null, ph = 'idle', at0 = 0, path = [], bub = null, shown = [], want = [], takeAt = 0, sayUntil = 0;
  const P = ([x, z]) => ({ x, z });
  const mk = () => {
    c = K.person(LOOK); c.root.visible = false; scene.add(c.root);
    Object.assign(c, { pos: P(LM3.way[0]), yaw: Math.PI, ph: 0, walkAmt: 0, seed: 7.3 });
  };
  const walk = (move) => { let w = null; while (path.length && move > 0) { const q = path[0], dx = q.x - c.pos.x, dz = q.z - c.pos.z, d = Math.hypot(dx, dz); if (d > 1e-4) w = Math.atan2(dx, dz); if (d <= move) { c.pos.x = q.x; c.pos.z = q.z; move -= d; path.shift(); } else { c.pos.x += dx / d * move; c.pos.z += dz / d * move; move = 0; } } return w; };
  const say = (t, show) => {
    if (!bub && show) { bub = document.createElement('div'); bub.className = 'o3meow o3lm'; bub.textContent = '📌 연구 메모 붙였어요'; bub.style.whiteSpace = 'nowrap'; layer.appendChild(bub); }
    if (!bub) return;
    if (!show) { if (bub.style.display !== 'none') bub.style.display = 'none'; return; }
    const q = proj(c.pos.x, 2.25, c.pos.z); bub.style.display = ''; bub.style.opacity = '1'; bub.style.transform = `translate(${(q.x - 60).toFixed(1)}px,${(q.y - 22).toFixed(1)}px)`;
  };
  return {
    get ph() { return ph; },
    step(o, t, dt) {
      const v = o?.lmV, notes = lmNotes(v);
      let moving = false;
      if (lmVisitStart(st, v)) {
        want = notes;
        const busy = Object.values(o?.people || {}).some(p => p.atSell || p.atReview);
        if (ph !== 'idle') { if (ph === 'down') shown = want; } // 🔧 검사: 걷는 중 새 붙임 → 순간이동 없이 (올라가는 중이면 붙일 때 · 내려가는 중이면 바로)
        else if (calm || busy) { shown = want; takeAt = t + LM3.takeMin; }
        else { if (!c) mk(); ph = 'up'; at0 = t; path = LM3.way.map(P); c.pos = P(LM3.way[0]); c.root.visible = true; }
      } else if (ph === 'idle') { if (lmNoteKey(notes) !== lmNoteKey(shown)) shown = notes; } // 상태만 바뀜 (그림자 → 실전 · 떼어짐)
      if (ph !== 'idle' && c) {
        moving = true;
        let walking = false, reach = null;
        if (ph === 'up' || ph === 'down') { const w = walk(dt / 1000 * LM3.speed); if (w !== null) c.yaw = w; walking = path.length > 0; }
        if (ph === 'up' && !path.length) { ph = 'pin'; at0 = t; c.yaw = Math.PI; }
        else if (ph === 'pin') { reach = { s: 1, amt: Math.min(1, (t - at0) / 400) }; if (t - at0 >= LM3.pinMs) { shown = want; ph = 'down'; at0 = t; sayUntil = t + LM3.sayMs; path = [...LM3.way].reverse().map(P); takeAt = t + LM3.takeMin + Math.random() * (LM3.takeMax - LM3.takeMin); } }
        else if (ph === 'down' && !path.length) { ph = 'idle'; c.root.visible = false; }
        c.walkAmt += ((walking ? 1 : 0) - c.walkAmt) * Math.min(1, dt / 100);
        if (walking) c.ph += dt * 0.012;
        c.root.position.set(c.pos.x, 0, c.pos.z); c.root.rotation.y = c.yaw;
        K.pose(c, { sit: 0, walkAmt: c.walkAmt, ph: c.ph, t, seed: c.seed, reach });
      }
      if (c) say(t, (ph === 'pin' && t - at0 > 600) || (t < sayUntil && ph !== 'idle'));
      if (board?.set(shown)) moving = true;
      // 🎯 👔 📝 메모 받으러 (붙임마다 한 번 · 맞는 쪽지 수만큼)
      if (takeAt && t >= takeAt) { takeAt = 0; try { const n = Math.min(3, shown.length); if (n) memoStart(o, [{ ok: 'add', k: 'DESK' }, { ok: 'add', k: 'ACE' }, { ok: 'add', k: 'INSP' }].slice(0, n), { calm }); } catch { /* 그림만 */ } }
      return moving;
    },
  };
}
