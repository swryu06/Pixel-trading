// 🏆 v226.13 3D 결과 연출: 3D 사무실이 켜져 있을 때만 (픽셀 사무실은 예전 pxPop 그대로)
//  1) 회의 탁자 위로 3D 글자 (BUY!/WIN!/LOSE…/BONUS!/PASS/GO!/MORE!) 가 떠올라 돌고 사라짐 + 작은 효과
//     WIN 동전·별 · LOSE 파란 비구름 · BONUS 금빛 반짝이 · PASS 회색 손바닥
//  2) 직원 반응 (Office.react · 걷기·회의 자리는 그대로) 3) 조명 잠깐 금빛/파랑 4) 📊 결과판 (가운데 큰 팝업 대신)
//  pxPop 과 같은 내용(payload)을 받음 → 서버 모드가 보내는 결과도 그대로 부를 수 있음. 매매 코드와는 상관없음 (그림만).
//  그림·모델은 모두 이 파일의 코드로 만든 오리지널입니다. three(T) 는 office3d 가 넘겨줌.

export const FXC = { dur: 3900, life: 3600, maxAge: 5 * 60e3, retry: 1500, react: 2600, tint: 1500, boardMs: 20e3, coins: 10, stars: 8, drops: 10, sparks: 12 };

const sign = v => (v > 0 ? '+' : '') + v;
const won = v => Math.round(+v || 0).toLocaleString('ko-KR');
// 📊 결과판용 짧은 금액: 10만 원부터는 '만' (−1,234,567 → -123.5만) · 화면 읽기 줄은 원 단위 그대로
export const wonS = v => { const n = Math.round(+v || 0), a = Math.abs(n); return a >= 1e5 ? (n < 0 ? '-' : '') + (Math.round(a / 1e3) / 10).toLocaleString('ko-KR') + '만' : n.toLocaleString('ko-KR'); };
const hasN = v => v != null && v !== '' && Number.isFinite(+v);
// 결과 내용(pxPop 과 같은 payload) → 연출 종류 · 큰 글자 · 색 · 결과판 두 줄 · 화면 읽기 한 줄
//  WIN/LOSE 기준은 pxPop 과 똑같이 o.pnl >= 0 (pnl 이 없으면 LOSE…) · zen: 화면 읽기 줄에 넣을 도현(빼기면 다인) 이름
export function fxOf(o = {}, { zen = '' } = {}) {
  o = o || {};
  const k = o.kind;
  const fx = k === 'nope' ? 'pass' : k === 'buy' ? 'buy' : k === 'part' ? 'bonus' : o.pnl >= 0 ? 'win' : 'lose';
  const big = fx === 'pass' ? 'PASS' : fx === 'buy' ? (o.tag === 'scout' || o.tag === 'fast' ? 'GO!' : o.tag === 'add' ? 'MORE!' : 'BUY!') : fx === 'bonus' ? 'BONUS!' : fx === 'win' ? 'WIN!' : 'LOSE…';
  const color = { pass: '#9aa4b2', buy: '#5ad1ff', bonus: '#ffd23f', win: '#ff5a5a', lose: '#6b8cff' }[fx];
  const name = String(o.name || '').slice(0, 14);
  const pct = o.pct != null && hasN(o.pct) ? sign(+o.pct) + '%' : '';
  const amt = f => (hasN(o.pnl) ? (+o.pnl > 0 ? '+' : '') + f(o.pnl) + '원' : '');
  const pass = `${o.verdict || '관망'}${o.conf != null ? ` · 확신 ${o.conf}` : ''}`;
  const l2 = fx === 'buy' ? `${wonS(o.krw)}원 · 손절 −${o.stopPct ?? '—'}%` : fx === 'pass' ? pass : [pct, amt(wonS)].filter(Boolean).join(' · ');
  const s2 = fx === 'buy' ? `${won(o.krw)}원 · 손절 −${o.stopPct ?? '—'}%${o.targetPct != null ? ` · 목표 +${o.targetPct}%` : ''}`
    : fx === 'pass' ? `${zen ? zen + ' ' : ''}${pass}` : [pct, amt(won)].filter(Boolean).join(' · ');
  const card = [`${big} ${name}`.trim(), l2];
  const sr = `${big.replace('…', '')} ${name} ${s2}${o.why ? ` · ${o.why}` : ''}${fx === 'pass' && o.score ? ` · ${o.score}` : ''}`.replace(/\s+/g, ' ').trim();
  return { fx, big, color, card, sr };
}
// ✂️ 결과판 한 줄 맞추기: 옆으로 찌그러뜨리지 않음 → 글씨를 min 까지 줄이고, 그래도 길면 끝을 '…' 로
//  measure(글, 크기) → 폭(px)
export function fitText(measure, txt, size, min, maxW) {
  let s = size; txt = String(txt);
  while (s > min && measure(txt, s) > maxW) s -= 2;
  if (measure(txt, s) <= maxW) return { size: s, text: txt };
  const ch = [...txt];
  while (ch.length > 1 && measure(ch.join('') + '…', s) > maxW) ch.pop();
  return { size: s, text: ch.join('') + '…' };
}
// 🧭 어디로: 3D 사무실(연출 함수 있음) + ⚙ 켬 → '3d' · 아니면 'px' (예전 픽셀 팝업)
export function fxRoute({ r3 = null, on = true } = {}) { return r3 && typeof r3.fx === 'function' && on !== false ? '3d' : 'px'; }
// 직원 반응 계획: 키 → 'cheer'(뛰며 박수) · 'clap' · 'slump'(어깨 처짐) · 'nod'(끄덕) · 'stamp'(결재 도장)
//  zen: 도현 자리 키 (도현 빼기면 다인) · meet: 그때 회의·매도 회의에 있던 직원
export function reactPlan(fx, { zen = 'ZEN', meet = [], has = () => true } = {}) {
  const p = {};
  const put = (k, v) => { if (k && has(k) && !p[k]) p[k] = v; };
  if (fx === 'win') { put('ACE', 'cheer'); put(zen, 'cheer'); put('BULL', 'cheer'); for (const k of meet) put(k, 'cheer'); }
  else if (fx === 'bonus') { put('ACE', 'clap'); put(zen, 'clap'); for (const k of meet) put(k, 'clap'); }
  else if (fx === 'lose') { put('BEAR', 'nod'); put('ACE', 'slump'); put(zen, 'slump'); put('BULL', 'slump'); for (const k of meet) put(k, 'slump'); }
  else if (fx === 'buy') { put('ACE', 'stamp'); put('BULL', 'clap'); }
  return p;
}
// 💡 조명: 0~1 세기 (0.25초 올라가고 · 0.6초까지 · 1.5초에 원래대로) · WIN 금빛 · LOSE 파랑 · 나머지 없음
export const TINT = { win: '#ffcf6a', bonus: '#ffe08a', lose: '#7f9cff' };
export function tintAt(fx, age, total = FXC.tint) {
  if (!TINT[fx] || !(age >= 0) || age >= total) return 0;
  const s = fx === 'bonus' ? 0.5 : 1;
  if (age < 250) return s * age / 250;
  if (age < 600) return s;
  const x = (age - 600) / (total - 600); return s * (1 - x * x * (3 - 2 * x)); // 부드럽게 원래대로
}

// 🎮 차례 줄: 한 번에 하나 · pxPop 과 같은 순서 · 절전·숨김(stop)이면 연출 건너뜀 (마지막 결과 하나만 남겼다가 다시 보이면 보여 줌 · 5분 넘으면 조용히 버림)
export class FxQueue {
  constructor({ play, mode = () => 'render', now = () => Date.now(), timer = (f, ms) => setTimeout(f, ms), clear = id => clearTimeout(id), dur = FXC.dur, maxAge = FXC.maxAge, retry = FXC.retry } = {}) {
    Object.assign(this, { play, mode, now, timer, clearT: clear, dur, maxAge, retry });
    this.q = []; this.busy = false; this.waiting = false; this.tid = 0; this.played = 0; this.dropped = 0;
  }
  get length() { return this.q.length; }
  push(o) { this.q.push({ o, at: this.now() }); if (!this.busy) this.next(); }
  next() {
    this.tid = 0; this.busy = false; this.waiting = false;
    if (!this.q.length) return;
    if (this.mode() === 'stop') { // 💤 연출 안 함: 마지막 결과 하나만 남기고 기다림
      if (this.q.length > 1) { this.dropped += this.q.length - 1; this.q = this.q.slice(-1); }
      this.busy = true; this.waiting = true; this.tid = this.timer(() => this.next(), this.retry); return;
    }
    const it = this.q.shift();
    if (this.now() - it.at > this.maxAge) { this.dropped++; this.next(); return; } // 너무 오래된 결과는 조용히 버림
    this.busy = true; this.played++;
    let ms = this.dur; try { const r = this.play(it.o); if (Number.isFinite(r)) ms = r; } catch { /* 그림만 · 줄은 계속 */ }
    this.tid = this.timer(() => this.next(), ms);
  }
  kick() { if (this.waiting && this.mode() !== 'stop') { if (this.tid) this.clearT(this.tid); this.next(); } } // 절전에서 깨면 바로 (연출 중이면 그대로)
  clear() { if (this.tid) this.clearT(this.tid); this.q = []; this.busy = false; this.waiting = false; this.tid = 0; }
  // 🧭 길이 바뀜(3D 꺼짐·⚙ 끔): 남은 것을 들어온 순서대로 fn(예: pxPop) 에 넘기고 줄 비움 → 새 결과보다 먼저 나옴
  flush(fn) { const q = this.q.map(x => x.o); this.clear(); for (const o of q) { try { fn(o); } catch { /* 그림만 */ } } return q.length; }
}

// ── three 연출 엔진 (office3d 가 만듦) ──────────────────────────────
//  T: three · scene · cam · lights: [hemi, key, ...] · table: [x, z] 회의 탁자 · board: { x, y, z } 결과판 자리 · mkCanvas(w, h)
//  공유(풀) 도형·재료는 한 번만 만들고, 연출마다 새로 만든 것(글자 그림·재료·인스턴스)은 끝나면 바로 dispose (stats 로 셈)
export function makeFx(T, { scene, cam, lights = [], table = [0, 0], board = null, mkCanvas, now = () => performance.now() } = {}) {
  const st = { made: 0, freed: 0, runs: 0, pool: 0 };
  const own = []; // 연출마다 만든 것 (dispose 대상)
  const mk = o => { st.made++; own.push(o); return o; };
  const free = o => { if (!o) return; const i = own.indexOf(o); if (i >= 0) own.splice(i, 1); try { o.dispose?.(); } catch { /* 이미 */ } st.freed++; };
  const canvas = mkCanvas || ((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  let P = null; // 풀: 도형·재료 (처음 쓸 때 한 번)
  const pool = () => {
    if (P) return P;
    const hand = new T.Group();
    P = {
      plane: new T.PlaneGeometry(1, 1),
      coin: new T.CylinderGeometry(0.42, 0.42, 0.1, 14),
      star: new T.OctahedronGeometry(0.4, 0),
      puff: new T.SphereGeometry(0.62, 10, 8),
      drop: new T.BoxGeometry(0.12, 0.5, 0.12),
      box: new T.BoxGeometry(1, 1, 1),
      gold: new T.MeshStandardMaterial({ color: '#f2c230', metalness: 0.6, roughness: 0.3, emissive: '#5a4200', emissiveIntensity: 0.6 }),
      starM: new T.MeshBasicMaterial({ color: '#fff3a0', toneMapped: false }),
      sparkM: new T.MeshBasicMaterial({ color: '#ffd84a', toneMapped: false }),
      cloudM: new T.MeshStandardMaterial({ color: '#8fa3c8', roughness: 0.9 }),
      dropM: new T.MeshBasicMaterial({ color: '#4f7dff', toneMapped: false }),
      handM: new T.MeshStandardMaterial({ color: '#a7adb6', roughness: 0.6 }),
      hand,
    };
    // ✋ 손바닥 (상자 6개 · 오리지널): 손바닥 · 손가락 4 · 엄지
    const B = (w, h, d, x, y) => { const m = new T.Mesh(P.box, P.handM); m.scale.set(w, h, d); m.position.set(x, y, 0); hand.add(m); };
    B(0.5, 0.5, 0.14, 0, 0); for (let i = 0; i < 4; i++) B(0.1, 0.34 - Math.abs(i - 1.5) * 0.05, 0.12, -0.18 + i * 0.12, 0.38 - Math.abs(i - 1.5) * 0.025);
    { const m = new T.Mesh(P.box, P.handM); m.scale.set(0.1, 0.28, 0.12); m.position.set(0.3, 0.02, 0); m.rotation.z = -0.7; hand.add(m); }
    st.pool = 7;
    return P;
  };
  // 글자 그림 (512×160 · 굵은 글씨 · 검은 테)
  const textTex = (txt, color) => {
    const c = canvas(512, 160), g = c.getContext('2d');
    if (g) {
      g.clearRect(0, 0, 512, 160); g.font = 'bold 104px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText?.(txt)?.width || 0; if (w > 0) g.font = `bold ${Math.round(Math.min(150, 104 * 460 / w))}px sans-serif`; // 짧은 글자(WIN!)도 판을 채움
      g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#1a1420'; g.strokeText(txt, 256, 84); g.fillStyle = color; g.fillText(txt, 256, 84);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillText(txt, 252, 78);
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  };
  const inst = (geo, mat, n) => { const m = mk(new T.InstancedMesh(geo, mat, n)); m.frustumCulled = false; m.castShadow = false; return m; };
  const dummy = new T.Object3D();
  // 💡 조명 원래 색
  const base = lights.map(l => l.color.clone()), tcol = new T.Color();
  let tint = null;
  const applyTint = t => {
    let k = 0, c = null;
    if (tint) { k = tintAt(tint.fx, t - tint.t0); c = TINT[tint.fx]; if (!(t - tint.t0 < FXC.tint)) tint = null; }
    lights.forEach((l, i) => { l.color.copy(base[i]); if (k > 0 && c) l.color.lerp(tcol.set(c), k * 0.7); });
  };
  // 📊 결과판 (한 장 · 그림은 결과마다 다시 그림 · 새 재료 안 만듦)
  let B = null;
  const buildBoard = () => {
    if (B || !board) return B;
    const g = new T.Group(), c = canvas(512, 200), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const bw = board.w || 8, bh = bw * 200 / 512 + 0.25, leg = Math.max(0.3, board.y - bh / 2 - (board.floor ?? 3.1));
    const frame = new T.Mesh(new T.BoxGeometry(bw + 0.3, bh + 0.3, 0.14), new T.MeshStandardMaterial({ color: '#2b2622', roughness: 0.6 }));
    const face = new T.Mesh(new T.PlaneGeometry(bw, bh), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.z = 0.075; g.add(frame, face);
    for (const s of [-1, 1]) { const pole = new T.Mesh(new T.BoxGeometry(0.14, leg, 0.14), frame.material); pole.position.set(s * bw * 0.36, -bh / 2 - leg / 2, -0.02); g.add(pole); }
    g.position.set(board.x, board.y, board.z); g.rotation.y = board.yaw ?? Math.PI / 4; g.visible = false; g.scale.setScalar(0.001);
    scene.add(g);
    B = { g, c, tex, frame, face, until: 0, t0: 0, lines: null };
    applySpot();
    return B;
  };
  const FONT = 'sans-serif'; // 작게 줄여 보이는 판이라 픽셀 글꼴(Galmuri)보다 또렷함
  const drawBoard = info => {
    const b = buildBoard(); if (!b) return;
    const g = b.c.getContext('2d');
    if (g) {
      g.fillStyle = '#14202a'; g.fillRect(0, 0, 512, 200);
      g.strokeStyle = info.color; g.lineWidth = 8; g.strokeRect(6, 6, 500, 188);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const meas = (t, z) => { g.font = `bold ${z}px ${FONT}`; return g.measureText?.(t)?.width || 0; };
      const line = (t, y, z, min, col) => { const f = fitText(meas, t, z, min, 476); g.font = `bold ${f.size}px ${FONT}`; g.fillStyle = col; g.fillText(f.text, 256, y); return f; };
      b.lines = [line(info.card[0], 60, 70, 44, info.color), line(info.card[1], 142, 66, 44, '#f4efe6')];
    }
    b.tex.needsUpdate = true;
  };
  // 📍 결과판 자리 (🔍 확대면 화면 안 오른쪽 위로 옮김 · 다리 숨김 · 맨 위에 그림)
  let spot = board ? { x: board.x, y: board.y, z: board.z, pin: false, s: 1, tdx: 0 } : null;
  const applySpot = () => {
    if (!B || !spot) return;
    B.g.position.set(spot.x, spot.y, spot.z);
    for (const m of B.g.children) { if (m !== B.frame && m !== B.face) m.visible = !spot.pin; }
    // 확대: 떠 있는 글자(투명 · 20)보다 위에 그리도록 투명 칸으로 · 31/32
    [B.frame, B.face].forEach((m, i) => { m.material.depthTest = !spot.pin; m.material.transparent = spot.pin; m.renderOrder = spot.pin ? 31 + i : 0; });
  };
  //  p: { x, y, z, pin, s: 크기 배율, tdx: 떠 있는 글자를 화면 옆으로 옮길 거리(카메라 오른쪽 · 결과판과 안 겹치게) } · null 이면 벽 자리
  const place = p => { if (!board) return; spot = p ? { x: p.x, y: p.y, z: p.z, pin: !!p.pin, s: p.s > 0 ? p.s : 1, tdx: +p.tdx || 0 } : { x: board.x, y: board.y, z: board.z, pin: false, s: 1, tdx: 0 }; applySpot(); };
  let cur = null; // 지금 연출 { info, t0, parts: [...], text, ... }
  const end = () => {
    if (!cur) return;
    for (const o of cur.objs) { o.parent?.remove(o); }
    for (const o of cur.own) free(o);
    cur = null;
  };
  function start(o, { reduced = false } = {}) {
    const info = fxOf(o), t0 = now();
    end();
    drawBoard(info); if (B) { B.until = t0 + FXC.boardMs; B.t0 = t0; B.g.visible = true; }
    st.runs++;
    if (reduced) return info; // 움직임 줄이기: 결과판만
    tint = TINT[info.fx] ? { fx: info.fx, t0 } : null;
    const p = pool(), c = { info, t0, objs: [], own: [] };
    const add = (obj, ...owned) => { scene.add(obj); c.objs.push(obj); c.own.push(...owned); return obj; };
    // 3D 글자: 같은 그림을 4겹(뒤로 갈수록 어둡게) → 돌 때 두께가 보임
    const tex = mk(textTex(info.big, info.color)), grp = new T.Group(), layers = [];
    for (let i = 0; i < 4; i++) {
      const m = mk(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false, color: i ? new T.Color(1, 1, 1).multiplyScalar(0.45 - i * 0.07) : 0xffffff }));
      const ms = new T.Mesh(p.plane, m); ms.scale.set(7.2, 2.25, 1); ms.position.z = -i * 0.09; ms.renderOrder = 20 - i; grp.add(ms); layers.push(m);
    }
    const spin = new T.Group(); spin.add(grp);
    add(spin, tex, ...layers); c.text = { spin, grp, layers };
    const [tx, tz] = table;
    spin.position.set(tx, 2.0, tz);
    // 작은 효과
    if (info.fx === 'win') {
      c.coins = add(inst(p.coin, p.gold, FXC.coins)); c.stars = add(inst(p.star, p.starM, FXC.stars));
      c.own.push(c.coins, c.stars);
      c.seed = Array.from({ length: FXC.coins + FXC.stars }, (_, i) => ({ a: i * 2.399, v: 3.2 + (i % 5) * 0.45, r: 1.6 + (i % 3) * 0.7 }));
    } else if (info.fx === 'bonus') {
      c.sparks = add(inst(p.star, p.sparkM, FXC.sparks)); c.own.push(c.sparks);
    } else if (info.fx === 'lose') {
      const cloud = new T.Group();
      for (const [x, y, s] of [[-0.8, 0, 1], [0.15, 0.3, 1.3], [1.05, 0, 0.95], [0.15, -0.2, 1.1]]) { const m = new T.Mesh(p.puff, p.cloudM); m.position.set(x, y, 0); m.scale.setScalar(s); cloud.add(m); }
      cloud.position.set(tx, 5.6, tz); c.cloud = add(cloud);
      c.drops = add(inst(p.drop, p.dropM, FXC.drops)); c.own.push(c.drops);
    } else if (info.fx === 'pass') {
      const h = p.hand; h.position.set(tx, 4.4, tz); h.scale.setScalar(2.6); c.hand = add(h);
    }
    cur = c;
    return info;
  }
  const easeOut = x => 1 - (1 - x) ** 3;
  function update(t = now()) {
    applyTint(t);
    if (B?.g.visible) { // 📊 결과판: 쏙 나왔다가 20초 뒤 들어감
      const a = t - B.t0, left = B.until - t;
      const s = left <= 0 ? 0 : Math.min(1, a / 300, left / 300);
      B.g.scale.setScalar(Math.max(0.001, easeOut(Math.max(0, s)) * (spot?.s || 1)));
      if (left <= 0) B.g.visible = false;
    }
    if (!cur) return false;
    const age = t - cur.t0, x = Math.min(1, age / FXC.life);
    if (age >= FXC.life) { end(); return true; }
    const qc = cam?.quaternion, [tx, tz] = table;
    const { spin, grp, layers } = cur.text;
    if (qc) spin.quaternion.copy(qc); // 카메라를 봄
    spin.position.y = 2.0 + easeOut(Math.min(1, age / 1400)) * 1.3;
    { const d = spot?.tdx || 0; if (d && cam?.matrixWorld) { const e = cam.matrixWorld.elements; spin.position.x = tx + e[0] * d; spin.position.z = tz + e[2] * d; } else { spin.position.x = tx; spin.position.z = tz; } }
    grp.rotation.y = age < 1400 ? (1 - easeOut(age / 1400)) * Math.PI * 2 : Math.sin((age - 1400) * 0.004) * 0.15;
    const sc = age < 250 ? 0.4 + 0.6 * (age / 250) : 1; grp.scale.setScalar(sc);
    const op = x > 0.78 ? Math.max(0, 1 - (x - 0.78) / 0.22) : 1; for (const m of layers) m.opacity = op;
    const s = age / 1000;
    if (cur.coins) { // 🪙 동전·별: 위로 튀었다가 떨어짐
      cur.seed.forEach((q, i) => {
        const im = i < FXC.coins ? cur.coins : cur.stars, j = i < FXC.coins ? i : i - FXC.coins;
        const r = q.r * Math.min(1, s * 1.6), y = 2.6 + q.v * s - 3.2 * s * s;
        dummy.position.set(tx + Math.cos(q.a) * r, Math.max(0.8, y), tz + Math.sin(q.a) * r);
        dummy.rotation.set(s * 6 + i, s * 4, 0); dummy.scale.setScalar(op); dummy.updateMatrix(); im.setMatrixAt(j, dummy.matrix);
      });
      cur.coins.instanceMatrix.needsUpdate = true; cur.stars.instanceMatrix.needsUpdate = true;
    }
    if (cur.sparks) { // ✨ 금빛 반짝이: 둥글게 돌며 올라감
      for (let i = 0; i < FXC.sparks; i++) {
        const a = i / FXC.sparks * Math.PI * 2 + s * 1.5, r = 2.6 + Math.sin(s * 3 + i) * 0.4;
        dummy.position.set(tx + Math.cos(a) * r, 2.0 + ((s * 1.2 + i * 0.21) % 2.6), tz + Math.sin(a) * r);
        dummy.rotation.set(0, s * 5, 0); dummy.scale.setScalar(op * (0.6 + 0.4 * Math.abs(Math.sin(s * 8 + i)))); dummy.updateMatrix(); cur.sparks.setMatrixAt(i, dummy.matrix);
      }
      cur.sparks.instanceMatrix.needsUpdate = true;
    }
    if (cur.drops) { // 🌧 비: 구름 아래로 계속 떨어짐
      cur.cloud.position.x = tx + Math.sin(s * 1.2) * 0.15; cur.cloud.scale.setScalar(op);
      for (let i = 0; i < FXC.drops; i++) {
        const f = (s * 1.4 + i * 0.37) % 1;
        dummy.position.set(cur.cloud.position.x - 1.0 + (i % 5) * 0.5, 5.1 - f * 2.6, tz - 0.3 + (i % 2) * 0.6);
        dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(op * (f < 0.9 ? 1 : 0)); dummy.updateMatrix(); cur.drops.setMatrixAt(i, dummy.matrix);
      }
      cur.drops.instanceMatrix.needsUpdate = true;
    }
    if (cur.hand) { // ✋ 회색 손바닥: 올라와서 좌우로 '안 돼'
      if (qc) cur.hand.quaternion.copy(qc);
      cur.hand.rotateZ(Math.sin(age * 0.012) * 0.25 * Math.max(0, 1 - s / 2.5));
      cur.hand.position.y = 4.0 + easeOut(Math.min(1, age / 600)) * 1.0;
      cur.hand.scale.setScalar(2.6 * op);
    }
    return true;
  }
  // 🔥 미리 데우기: 처음 결과 때 셰이더 만들기·그림 올리기로 한 장이 길어지지 않게, 쉬는 때 한 번 (renderer.compile)
  let warmed = false;
  function warm(r) {
    if (warmed || !r || typeof r.compile !== 'function') return false;
    const p = pool(), b = buildBoard(), tmp = new T.Group(), tex = textTex('WIN!', '#ffffff');
    const tm = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false });
    const ims = [new T.InstancedMesh(p.coin, p.gold, 1), new T.InstancedMesh(p.star, p.starM, 1), new T.InstancedMesh(p.star, p.sparkM, 1), new T.InstancedMesh(p.drop, p.dropM, 1)];
    tmp.add(new T.Mesh(p.plane, tm), new T.Mesh(p.puff, p.cloudM), new T.Mesh(p.box, p.handM), ...ims);
    const vis = b ? b.g.visible : false;
    scene.add(tmp); if (b) { if (!vis) drawBoard(fxOf({ kind: 'sell', pnl: 0 })); b.g.visible = true; }
    try { r.compile(scene, cam); r.initTexture?.(tex); if (b) r.initTexture?.(b.tex); warmed = true; }
    finally { scene.remove(tmp); tex.dispose(); for (const m of ims) m.dispose(); if (b) b.g.visible = vis; }
    P.warmM = tm; // 재료를 버리면 three 가 셰이더도 버림 → 글자 재료 하나는 남겨 둠 (그림은 버림 · 그리지 않음)
    return true;
  }
  return {
    start, update, place, warm,
    get warmed() { return warmed; },
    get boardLines() { return B?.lines || null; },
    get active() { return !!cur; },
    get boardOn() { return !!B?.g.visible; },
    stats: () => ({ ...st, live: st.made - st.freed, own: own.length, active: !!cur, tint: !!tint, board: !!B?.g.visible }),
    clear() { end(); tint = null; applyTint(now()); if (B) B.g.visible = false; },
    dispose() {
      end(); tint = null; lights.forEach((l, i) => l.color.copy(base[i]));
      warmed = false;
      if (B) { scene.remove(B.g); B.tex.dispose(); B.frame.geometry.dispose(); B.frame.material.dispose(); B.face.geometry.dispose(); B.face.material.dispose(); B.g.children.forEach(m => { if (m !== B.frame && m !== B.face) m.geometry.dispose(); }); B = null; }
      if (P) { for (const v of Object.values(P)) if (v && v.dispose && !v.isGroup) v.dispose(); P = null; st.pool = 0; }
    },
  };
}
