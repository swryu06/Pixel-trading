// 🚶🐈 v228.18 사무실 생활 (그림만 · 매매·회의와 무관): 쉬는 직원이 일어나 정수기·커피·화분·창가·소파·옆자리 수다·고양이 쓰다듬기를 다녀옴
//  고양이는 혼자 돌아다님 (앉기·털 고르기·소파에서 잠·빈 책상 위·승우 책상·걷는 직원 따라가기·앉은 직원 다리에 비비기 · 여럿이 오면 도망)
//  결정은 초당 2번 (lifeTick · catTick) · 움직임은 매 프레임 (catStep) · 같은 씨앗이면 같은 움직임 (시험용)
//  이 파일은 three·DOM 을 모름 (자리·길은 office3d.js 가 world 로 줌)

export function lifeRng(seed = 1) { // mulberry32
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const span = (r, [a, b]) => a + r() * (b - a);
const pick = (r, a) => a[Math.floor(r() * a.length)];

// ── 🚶 쉬는 시간
//  max: 한 번에 자리를 비운 사람 (office.js 산책 포함) · first: 켠 뒤 처음 · gap: 다녀온 뒤 다음까지 · stay: 머무는 시간
export const LIFE = { tick: 500, max: 3, first: [8e3, 45e3], gap: [60e3, 200e3], retry: 8e3, lost: 60e3, stay: [6e3, 13e3], chat: [8e3, 15e3], pet: [6e3, 10e3], sofa: [12e3, 22e3], rare: { ACE: 4 } };
export const LIFE_FAST = { first: [1e3, 5e3], gap: [5e3, 12e3] }; // 미리보기·시험용
// 누가 어디로 (승우는 대표실 안 · 유진은 트레이딩룸 안 · 나머지는 밖)
export const LIFE_SPOTS = { _: ['water', 'coffee', 'plant', 'window', 'sofa', 'chat', 'pet'], ACE: ['shelf', 'chief'], DESK: ['trlounge', 'trwall'] };
export const PAIR = { chat: null, chief: 'CHIEF' }; // 둘이 마주 보는 곳 (chief: 승우 → 수빈 자리)
const SHARE = new Set(['chat']); // 여럿이 같이 써도 되는 곳 (수다는 상대 자리 옆)
const CHAT_OK = k => !LIFE_SPOTS[k] && k !== 'CHIEF'; // 수다 상대 (승우·유진·수빈은 자기 방)
export const lifeSpots = k => LIFE_SPOTS[k] || LIFE_SPOTS._;

export function mkLife(seed = 1, opt = {}) { return { rng: lifeRng(seed), who: {}, acc: 0, opt: { ...LIFE, ...opt } }; }
const st = (L, k) => L.who[k] || (L.who[k] = { ph: 'idle', next: null, spot: null, with: null, until: 0, at: 0, sp: null });
export const lifeOut = L => Object.values(L.who).filter(w => w.ph === 'go' || w.ph === 'stay' || w.ph === 'back').length;
const toIdle = (L, w, now) => { w.ph = 'idle'; w.spot = null; w.with = null; w.sp = null; w.next = now + span(L.rng, L.opt.gap); };

// 한 번 돌기 (초당 2번이면 충분)
//  staff: { k: { free (일·회의·말 없음 · 있어야 할 곳이 자기 자리), home (자기 자리에 앉아 있음), goal (3D 목적지 키), walking, x, z (자리) } }
//  ext: { out: office.js 산책 중인 사람 수, used: Set(office.js 산책 장소) } · cat: 고양이 (쓰다듬기 예약)
export function lifeTick(L, now, staff, ext = {}, cat = null) {
  const O = L.opt, r = L.rng;
  for (const k of Object.keys(L.who)) if (!staff[k]) { const w = L.who[k]; if (cat?.petBy === k) cat.petBy = null; delete L.who[k]; void w; }
  // 1) 지금 다녀오는 사람 · 상대
  for (const [k, s] of Object.entries(staff)) {
    const w = st(L, k);
    if (w.ph === 'host') {
      const a = L.who[w.with];
      if (!s.free || !a || a.with !== k || (a.ph !== 'go' && a.ph !== 'stay')) { if (a && a.with === k && (a.ph === 'go' || a.ph === 'stay')) { a.ph = 'back'; a.sp = null; } toIdle(L, w, now); }
      continue;
    }
    if (w.ph === 'go' || w.ph === 'stay') {
      if (!s.free) { // 🔔 일·회의가 오면 바로 끝 (그쪽 길은 office3d 가 지나온 길을 되짚어 붙임)
        const h = w.with && L.who[w.with]; if (h?.ph === 'host' && h.with === k) toIdle(L, h, now);
        if (cat?.petBy === k) cat.petBy = null;
        toIdle(L, w, now); continue;
      }
      if (w.ph === 'go') {
        if (s.goal === 'life:' + w.spot && !s.walking) { w.ph = 'stay'; w.until = now + span(r, w.spot === 'chat' || PAIR[w.spot] ? O.chat : w.spot === 'pet' ? O.pet : w.spot === 'sofa' || w.spot === 'trlounge' ? O.sofa : O.stay); }
        else if (now - w.at > O.lost) w.ph = 'back';
      } else {
        const h = w.with && staff[w.with];
        if ((w.with && (!h || !h.free)) || now >= w.until) w.ph = 'back';
      }
      if (w.ph === 'back') { w.sp = null; const h = w.with && L.who[w.with]; if (h?.ph === 'host' && h.with === k) toIdle(L, h, now); if (cat?.petBy === k) cat.petBy = null; }
      continue;
    }
    if (w.ph === 'back') { if (s.home || !s.free) toIdle(L, w, now); else if (now - w.at > O.lost * 2) toIdle(L, w, now); continue; }
    if (w.next == null) w.next = now + span(r, O.first) * (O.rare[k] || 1);
  }
  // 2) 새로 보낼 사람
  if (O.off) return;
  let out = lifeOut(L) + (ext.out || 0);
  const used = new Set([...(ext.used || []), ...Object.values(L.who).filter(w => w.spot && w.ph !== 'idle' && w.ph !== 'host').map(w => w.spot)]);
  for (const k of Object.keys(staff).sort((a, b) => (st(L, a).next ?? 0) - (st(L, b).next ?? 0))) {
    const w = st(L, k), s = staff[k];
    if (w.ph !== 'idle' || w.next == null || now < w.next) continue;
    if (out >= O.max || !s.free || !s.home) { w.next = now + O.retry; continue; }
    const opts = lifeSpots(k).filter(p => SHARE.has(p) || !used.has(p)).filter(p => p !== 'pet' || (cat && catPetOk(cat)));
    let spot = null, mate = null;
    for (let n = 0; n < 3 && !spot && opts.length; n++) {
      const p = pick(r, opts);
      if (p === 'chat' || PAIR[p]) {
        const free = j => j !== k && staff[j]?.free && staff[j].home && st(L, j).ph === 'idle';
        if (PAIR[p]) { if (free(PAIR[p])) { spot = p; mate = PAIR[p]; } continue; }
        const near = Object.keys(staff).filter(j => CHAT_OK(j) && free(j)).sort((a, b) => Math.hypot(staff[a].x - s.x, staff[a].z - s.z) - Math.hypot(staff[b].x - s.x, staff[b].z - s.z));
        if (near.length) { spot = p; mate = near[Math.min(near.length - 1, Math.floor(r() * 2))]; }
      } else spot = p;
    }
    if (!spot) { w.next = now + O.retry; continue; }
    Object.assign(w, { ph: 'go', spot, with: mate, at: now, sp: null });
    if (mate) Object.assign(st(L, mate), { ph: 'host', with: k, spot: null, sp: null });
    if (spot === 'pet') cat.petBy = k;
    if (!SHARE.has(spot)) used.add(spot);
    out++;
  }
}
// 3D 에서 이 사람이 갈 곳 → { spot, with } (자리면 null) · host: 상대가 도착했으면 일어서서 마주 봄
export function lifeWant(L, k) {
  const w = L.who[k]; if (!w) return null;
  if (w.ph === 'go' || w.ph === 'stay') return { spot: w.spot, with: w.with, ph: w.ph };
  if (w.ph === 'host') { const a = L.who[w.with]; return a?.ph === 'stay' ? { spot: 'host', with: w.with, ph: 'stay' } : null; }
  return null;
}
// 갈 곳을 못 만들면 (길 없음) 그냥 끝
export function lifeDrop(L, k, now) { const w = L.who[k]; if (!w) return; const h = w.with && L.who[w.with]; if (h?.ph === 'host' && h.with === k) toIdle(L, h, now); toIdle(L, w, now); }

// ── 🐈 고양이
//  st: walk(어디로 가는 중) · sit · groom(털 고르기) · sleep · loaf(책상 위) · ace(승우 책상 위) · rub(다리에 비빔) · purr(쓰다듬 받음) · follow · flee
export const CAT = { tick: 500, walk: 1.15, run: 3.8, follow: 2.6, jump: 450, near: 2.4, crowd: 1.9, followFor: [5e3, 9e3], rest: { sit: [4e3, 9e3], groom: [4e3, 8e3], sleep: [18e3, 40e3], loaf: [8e3, 15e3], ace: [8e3, 14e3], rub: [4e3, 7e3], window: [8e3, 16e3] } };
export const CAT_REST = new Set(['sit', 'groom', 'sleep', 'loaf', 'ace', 'rub', 'window', 'purr']);
export function mkCat(seed = 3, world = null, at = 'lobby') {
  const d = world?.spot(at), [x, z] = d?.at || [0, 0];
  const trail = d ? [...(d.legs || []).map(([a, b]) => ({ x: a, z: b, y: 0 })), { x, z, y: d.y || 0 }] : [];
  return { rng: lifeRng(seed), st: 'sit', act: 'sit', spot: at, x, z, y: d?.y || 0, yaw: 0, wantYaw: d?.yaw ?? 0, path: [], trail, anchor: d?.node || null, until: 0, follow: null, petBy: null, petSpot: d?.pet || null, goal: d || null, meowAt: -1e9, acc: 0, seg: null, calm: false };
}
// 쓰다듬기 예약 가능: 쉬는 중 · 사람이 다가갈 자리가 있는 곳
export const catPetOk = c => !c.petBy && !c.path.length && ['sit', 'groom', 'sleep'].includes(c.st) && !!c.petSpot;
// 길 그물 점 이름으로 가장 짧은 길 (양 끝 포함)
export function netNames(net, a, b) {
  const { nodes, adj } = net; if (!nodes[a] || !nodes[b]) return [];
  const dist = { [a]: 0 }, prev = {}, todo = new Set([a]);
  while (todo.size) {
    let u = null; for (const n of todo) if (u === null || dist[n] < dist[u]) u = n;
    todo.delete(u); if (u === b) break;
    for (const v of adj[u]) { const d = dist[u] + Math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1]); if (dist[v] === undefined || d < dist[v]) { dist[v] = d; prev[v] = u; todo.add(v); } }
  }
  if (dist[b] === undefined) return [];
  const out = [b]; while (out[0] !== a) out.unshift(prev[out[0]]);
  return out;
}
// 지금 자리 → 갈 곳: 지나온 점(trail)을 거꾸로 → 길목(anchor) → 그물 → 마지막 몇 점 → 도착 (높이 y 는 점마다)
export function catRoute(c, world, d) {
  const P = ([x, z], y = 0, n = null) => ({ x, z, y, n });
  const lt = c.trail.at(-1), onLast = lt && Math.abs(lt.x - c.x) < 0.02 && Math.abs(lt.z - c.z) < 0.02; // 두 점 사이에서 멈췄으면 (따라가다 그만둠 · 가다가 도망) 마지막 점부터 되짚음
  const back = (onLast ? c.trail.slice(0, -1) : c.trail.slice()).reverse().map(q => ({ ...q, n: null }));
  const from = c.anchor || d.node, names = netNames(world.net, from, d.node);
  if (!names.length) return null;
  const net = names.map(n => P(world.net.nodes[n], 0, n));
  return [...back, ...net, ...(d.legs || []).map(q => P(q)), P(d.at, d.y || 0)];
}
function goSpot(c, world, name, now, run = false) {
  const d = world.spot(name); if (!d) return false;
  const p = catRoute(c, world, d); if (!p) return false;
  c.path = p; c.st = run ? 'flee' : 'walk'; c.act = run ? 'sit' : d.act || 'sit'; c.spot = name; c.follow = null; c.seg = null; c.petSpot = null; c.goal = d;
  return true;
}
const catRest = (c, act, now) => { c.st = act; c.until = now + span(c.rng, CAT.rest[act] || CAT.rest.sit); };
// 한 번 돌기 (초당 2번)
//  world: { net, spot(name) → { node, legs, at, y, act, yaw, pet }, options(c) → [[name, 무게]], staff: [{ k, x, z, walking, wander }], clear(a, b), ok(name) (그 자리가 아직 괜찮은지) }
export function catTick(c, now, world) {
  if (c.calm) { if (c.st === 'walk' || c.st === 'flee' || c.st === 'follow') { c.path.length = 0; c.st = 'sit'; } return; } // 🧘 동작 줄이기: 그 자리에서 쉼만
  const staff = world.staff || [];
  const nearBy = (q, r) => Math.hypot(q.x - c.x, q.z - c.z) < r;
  // 쓰다듬 받는 중 (예약한 사람이 옆에 도착)
  if (c.petBy) {
    const p = world.petter?.(c.petBy);
    if (p === 'here' && CAT_REST.has(c.st)) { if (c.st !== 'purr') { c.pre = c.st; c.st = 'purr'; } c.until = Math.max(c.until, now + 1500); return; }
    if (p === 'gone') c.petBy = null;
    else if (CAT_REST.has(c.st)) { c.until = Math.max(c.until, now + 2000); return; } // 오는 중이면 기다림
  }
  if (c.st === 'purr' && !c.petBy) { c.st = c.pre || 'sit'; c.until = now + 2500; }
  // 우르르 지나가면 도망 (바닥에 있을 때)
  if (c.y < 0.05 && c.st !== 'flee' && !c.petBy && staff.filter(s => s.walking && nearBy(s, CAT.crowd)).length >= 2) {
    const far = world.options(c).filter(([n]) => world.spot(n)?.floor).map(([n]) => [n, world.spot(n)]).sort((a, b) => Math.hypot(b[1].at[0] - c.x, b[1].at[1] - c.z) - Math.hypot(a[1].at[0] - c.x, a[1].at[1] - c.z));
    if (far.length && goSpot(c, world, far[0][0], now, true)) return;
  }
  // 걷기·도망: 도착하면 그 자리 할 일
  if (c.st === 'walk' || c.st === 'flee') {
    if (!c.path.length) { c.petSpot = c.goal?.pet || null; catRest(c, c.act, now); if (c.goal?.yaw != null) c.wantYaw = c.goal.yaw; }
    else if (c.spot && world.ok && !world.ok(c.spot)) { const d = world.spot('lobby') ? 'lobby' : null; if (d) goSpot(c, world, d, now); }
    return;
  }
  // 따라가기: 걷는 사람 뒤를 그 사람이 지난 점으로 (벽·책상을 안 뚫음)
  if (c.st === 'follow') {
    const s = staff.find(q => q.k === c.follow);
    if (!s || now >= c.until || (!s.walking && !c.path.length)) { c.follow = null; c.path.length = 0; catRest(c, 'sit', now); c.petSpot = null; return; }
    const last = c.path.at(-1) || c, d = Math.hypot(s.x - c.x, s.z - c.z);
    if (d < 0.9) c.path.length = 0;
    else if (Math.hypot(s.x - last.x, s.z - last.z) > 0.5) {
      if (world.clear && !world.clear(last, s)) { c.follow = null; c.path.length = 0; catRest(c, 'sit', now); c.petSpot = null; return; } // 모퉁이·문을 질러가야 하면 그만 따라감 (유리·책상을 안 뚫음)
      c.path.push({ x: s.x, z: s.z, y: 0, n: null });
    }
    return;
  }
  // 쉬는 중: 그 자리가 못 쓰게 되면 (책상 주인이 옴 · 승우가 일어남) 바로 일어남
  const bad = c.spot && world.ok && !world.ok(c.spot);
  if (!bad && c.y < 0.05 && (c.st === 'sit' || c.st === 'groom') && c.rng() < 0.12) { // 옆을 지나가는 사람 따라가기
    const s = staff.find(q => q.walking && q.wander && nearBy(q, CAT.near) && (!world.clear || world.clear(c, q)));
    if (s) { c.st = 'follow'; c.follow = s.k; c.until = now + span(c.rng, CAT.followFor); c.path = [{ x: s.x, z: s.z, y: 0, n: null }]; c.spot = null; c.petSpot = null; return; }
  }
  if (!bad && now < c.until) return;
  if (c.st === 'sleep' && !bad && c.rng() < 0.3) { c.until = now + 6e3; return; } // 조금 더 잠
  const opts = world.options(c).filter(([n]) => n !== c.spot);
  if (!opts.length) { c.until = now + 3e3; return; }
  let tot = 0; for (const [, w] of opts) tot += w;
  let x = c.rng() * tot, name = opts[0][0];
  for (const [n, w] of opts) { x -= w; if (x <= 0) { name = n; break; } }
  if (!goSpot(c, world, name, now)) c.until = now + 3e3;
}
// 매 프레임 움직임 → 움직였는지 · 점에 닿으면 지나온 점(trail)에 넣음 (그물 점이면 길목으로 기억하고 trail 비움)
export function catStep(c, dt) {
  if (!c.path.length) return false;
  let left = dt / 1000 * (c.st === 'flee' ? CAT.run : c.st === 'follow' ? CAT.follow : CAT.walk);
  while (c.path.length && left > 0) {
    const q = c.path[0], dy = (q.y || 0) - c.y, dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) c.wantYaw = Math.atan2(dx, dz);
    if (Math.abs(dy) > 0.05 || c.seg) { // 🦘 뛰어오르기·내리기: 시간으로 (포물선)
      if (!c.seg) c.seg = { x0: c.x, z0: c.z, y0: c.y, k: 0, arc: 0.3 + Math.max(0, dy) * 0.3 }; // 높이 오를수록 더 높이 (책상 모서리를 안 스침)
      const s = c.seg; s.k = Math.min(1, s.k + dt / CAT.jump);
      c.x = s.x0 + (q.x - s.x0) * s.k; c.z = s.z0 + (q.z - s.z0) * s.k; c.y = s.y0 + ((q.y || 0) - s.y0) * s.k + Math.sin(Math.PI * s.k) * s.arc;
      if (s.k < 1) return true;
      c.seg = null; c.y = q.y || 0; left = 0;
    } else if (d > left) { c.x += dx / d * left; c.z += dz / d * left; return true; }
    else { c.x = q.x; c.z = q.z; left -= d; }
    c.path.shift();
    if (q.n) { c.anchor = q.n; c.trail = []; }
    else { const n = c.trail.length; if (n > 1 && Math.abs(c.trail[n - 2].x - q.x) < 0.02 && Math.abs(c.trail[n - 2].z - q.z) < 0.02) c.trail.pop(); else c.trail.push({ x: q.x, z: q.z, y: q.y || 0 }); }
  }
  return true;
}
// 🐾 누르면 야옹 (자던 고양이도 깸)
export function catMeow(c, now) { c.meowAt = now; if (c.st === 'sleep') { c.st = 'sit'; c.until = now + 4e3; } }

// ── 🏃 v228.38 회의가 시작되면 쉬던 사람은 각자 자리(회의 자리)로 뛰어감 (그림만 · 회의·매매와 무관)
//  speed: 걷기의 몇 배 · bang: 머리 위 '!' · put: 컵 내려놓는 시간 · cup: 내려놓은 컵이 남는 시간 · wait: 말풍선 최대 기다림 · max: 뛰기 최대
export const RUSH = { speed: 2, bang: 1000, put: 350, cup: 2500, wait: 2000, max: 20000 };
export const meetRise = (was, now) => !was && !!now; // 회의가 막 시작됨 (꺼짐 → 켜짐)
const OUT = new Set(['go', 'stay', 'back']);
// 쉬던 사람 부르기 → [{ k, spot, ph }] · keys 를 주면 그 사람만 · 수다 상대(host)·고양이 예약도 풂 · 다음 쉬는 시간은 gap 뒤
export function lifeRecall(L, now, cat = null, keys = null) {
  const out = [];
  for (const [k, w] of Object.entries(L.who)) {
    if (!OUT.has(w.ph) || (keys && !keys.includes(k))) continue;
    out.push({ k, spot: w.spot, ph: w.ph });
    const h = w.with && L.who[w.with]; if (h?.ph === 'host' && h.with === k) toIdle(L, h, now);
    if (cat?.petBy === k) cat.petBy = null;
    toIdle(L, w, now);
  }
  return out;
}
// 뛰기 r = { at(시작), go(걷기 시작 · 컵 내려놓은 뒤), cup } · 회의로 부를 때만 만듦 (그냥 돌아올 땐 없음 → 걷기)
export const rushOn = (r, now) => !!r && now - r.at < RUSH.max;
export const rushMul = (r, now) => (rushOn(r, now) && now >= r.go ? RUSH.speed : 1);
export const bangOn = (r, now) => !!r && now >= r.at && now - r.at < RUSH.bang;
export const rushStart = (now, cup = null) => ({ at: now, go: now + (cup ? RUSH.put : 0), cup });
// ☕ 컵을 든 사람: 커피·정수기에 도착해 서 있음
export const cupHeld = (goal, walking) => !walking && /^(life|away):(coffee|water)$/.test(String(goal));
export const cupSpot = goal => (cupHeld(goal, false) ? String(goal).split(':')[1] : null);
// 말풍선 기다릴지: 뛰는 사람이 있고 아직 최대 시간 안 (말·회의·매매는 안 기다림 · 그림만)
export const rushWait = cs => { for (const c of cs) if (c?.rush && c.path?.length) return true; return false; };
