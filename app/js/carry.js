// 📄 v226.18 보고서 들고 가기 (그림만 · 매매와 무관)
//  분석이 끝나면(회의 gather) 이번 1등 후보 점수에 가장 크게 영향 준 분석 직원 1~2명이 자리에서 일어나
//  종이를 들고 회의실(토론방)로 걸어가 탁자에 내려놓고 자리로 돌아옴
//  누구: 시완·민재·하준·기찬·재윤·영민·헌재 중 |가중 점수 몫|이 가장 큰 사람 · 2등은 1등의 70% 이상일 때만 · 자리에 없는 직원은 뺌
//  자료: 회의 계산표 한 줄 (agents calc[후보] = { s: [[직원, 원래, 가중치, 환산, 몫], …], kn: [장면 차이, 무게], kz, sq }) → 서버가 같은 모양을 보내도 그대로
//  한 번에 최대 2명 · 새 회의가 걷는 중에 열리면 지금 사람은 자리로 (자리를 비워 새 회의 사람이 감) · 탭이 안 보이면 안 함 · ⚙ reportCarry 끔 → 안 함
export const CARRY_ROLE = { SIM: '장면', TARO: '차트', TAPE: '체결', NOVA: '뉴스', DIANA: '수급', VIBE: '분위기', LEVI: '선물' };
const ORDER = Object.keys(CARRY_ROLE);
export const CARRY = { max: 2, ratio: 0.7, drop: 1800, show: 6000, stuck: 90000, bubble: 9000 };
export const carryText = k => `${CARRY_ROLE[k]} 보고서 가져갑니다!`; // 말풍선이 이름을 앞에 붙임 → '하준 체결 보고서 가져갑니다!'
export const carryTag = k => `📄 ${CARRY_ROLE[k]} 보고서`;
// 픽셀 사무실: 회의실 탁자 아래 두 자리 (서는 곳) · 종이를 놓는 탁자 위 점
export const CARRY_SPOT2 = [[160, 116], [200, 116]];
export const CARRY_PAPER2 = [[160, 88], [200, 88]];

// 계산표 한 줄 → 직원별 가중 몫 { SIM, TARO, … } (숫자 아닌 것은 뺌)
export function carryInf(cr) {
  const out = {};
  if (!cr || typeof cr !== 'object') return out;
  for (const r of Array.isArray(cr.s) ? cr.s : []) {
    if (!Array.isArray(r)) continue;
    const k = r[0] === 'TARO_CODE' ? 'TARO' : r[0], v = +r[4];
    if (CARRY_ROLE[k] && Number.isFinite(v)) out[k] = (out[k] || 0) + v;
  }
  let sim = 0, has = false;
  if (Array.isArray(cr.kn) && Number.isFinite(+cr.kn[0]) && Number.isFinite(+cr.kn[1])) { const x = +cr.kn[0] * +cr.kn[1]; sim += cr.kz ? Math.min(0, x) : x; has = true; } // 증명 전엔 장면 가점 0 (점수판과 같음)
  if (Number.isFinite(+cr.sq) && cr.sq !== null) { sim += +cr.sq; has = true; }
  if (has) out.SIM = sim;
  return out;
}
// 영향 큰 직원 고르기: inf = { 직원: 몫 } (계산표 한 줄이어도 됨) · present(k) = 사무실에 있나
export function carryPick(inf, present = () => true) {
  const m = inf && Array.isArray(inf.s) ? carryInf(inf) : inf || {};
  const rows = [];
  for (const k of ORDER) { const v = Math.abs(+m[k]); if (Number.isFinite(v) && v > 1e-9 && present(k)) rows.push([k, v]); }
  rows.sort((a, b) => b[1] - a[1] || ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])); // 같으면 정해진 순서 (같은 입력 → 같은 답)
  if (!rows.length) return [];
  return rows.length > 1 && rows[1][1] >= rows[0][1] * CARRY.ratio ? [rows[0][0], rows[1][0]] : [rows[0][0]];
}
const seen = o => {
  if (o.visible === false) return false;
  if (typeof document !== 'undefined' && document.hidden) return false;
  const tab = o._tab === undefined ? (o._tab = o.cv?.closest?.('.tab') || null) : o._tab;
  return !tab || !tab.classList || tab.classList.contains('on');
};
const near = (pts, x, y) => { let n = 0, b = Infinity; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - x, pts[i][1] - y); if (d < b) { b = d; n = i; } } return n; };
// 회의 시작 (office.gather 때) → 보낸 직원 목록
export function carryMeet(o, inf, { route, force = false } = {}) {
  if (!o || o.carryOff) return [];
  if (!force && !seen(o)) return [];
  const list = o._carry || (o._carry = []);
  const pick = carryPick(inf, k => !!o.people?.[k] && !!o.L?.seats?.[k] && !o.people[k].hidden && !o.people[k].away && !o.people[k].atReview);
  for (const k of list.slice()) if (!pick.includes(k)) { carryBack(o, k); carryEnd(o, k); } // 새 회의 → 지금 걷는 사람은 자리로 (종이는 안 놓음 · 그냥 걸어서 돌아감 · 자리를 비워 새 사람이 감)
  const sent = [];
  for (const k of pick) {
    const p = o.people[k];
    if (p.carry) { if (p.carry.ph === 'back') carryAgain(o, k); continue; } // 돌아가던 중 또 뽑힘 → 지금 자리에서 다시 회의실로 (책상 쪽에서 새로 출발 안 함)
    if (list.length >= CARRY.max) break;
    const used = list.map(j => o.people[j]?.carry?.slot); const slot = used.includes(0) ? 1 : 0;
    if (used.includes(slot)) break;
    const spot = CARRY_SPOT2[slot], pts = (route || (() => []))(k, spot, o.L) || [];
    if (!pts.length) continue;
    p.carry = { ph: 'go', slot, pts, at: o.t, tag: carryTag(k), drop: 0 };
    p.path = pts.map(q => q.slice());
    list.push(k); sent.push(k);
    try { o.showBubble?.(k, carryText(k), CARRY.bubble); } catch { /* 그림만 */ }
  }
  return sent;
}
// 가던 길을 거꾸로 자리로 (지금 위치에서 가장 가까운 점부터)
export function carryBack(o, k) {
  const p = o.people?.[k], c = p?.carry; if (!c || c.ph === 'back') return;
  const seat = o.L.seats[k]; if (!seat) { carryEnd(o, k); return; }
  const n = near(c.pts, p.x, p.y);
  c.ph = 'back'; c.at = o.t;
  p.path = [...c.pts.slice(0, n + 1).reverse().map(q => q.slice()), seat.slice()];
}
// 돌아가던 사람을 지금 위치에서 가장 가까운 점부터 다시 회의실로
function carryAgain(o, k) {
  const p = o.people[k], c = p.carry, n = near(c.pts, p.x, p.y);
  c.ph = 'go'; c.at = o.t;
  p.path = c.pts.slice(n).map(q => q.slice());
  try { o.showBubble?.(k, carryText(k), CARRY.bubble); } catch { /* 그림만 */ }
}
export function carryEnd(o, k) {
  const p = o.people?.[k]; if (p) p.carry = null;
  const l = o._carry; if (l) { const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); }
}
// 매 step (사람이 없으면 바로 끝 · 새 배열 안 만듦)
export function carryStep(o) {
  const l = o._carry; if (!l || !l.length) return;
  for (let i = l.length - 1; i >= 0; i--) {
    const k = l[i], p = o.people[k], c = p?.carry, seat = o.L.seats[k];
    if (!c || !seat) { carryEnd(o, k); continue; }
    if (p.atMeet || p.atSell || p.atReview || p.away) { carryEnd(o, k); continue; } // 다른 일이 데려감
    const w3 = !!o.r3?.walking?.(k) && seen(o), still = !p.path.length && !w3; // 3D 그리기가 멈춘 탭이면 3D 걸음은 안 기다림 (멈춘 채 자리 차지 안 함)
    if (o.t - c.at > CARRY.stuck) { carryEnd(o, k); if (c.ph !== 'back') { p.path = []; [p.x, p.y] = seat; } continue; } // 🛟 오래 멈춤 (탭을 오래 떠남 등) → 자리로
    if (still && p.x === seat[0] && p.y === seat[1] && c.ph !== 'drop') { carryEnd(o, k); continue; } // 자리에 다시 앉음 (도현 빼기로 자리 다시 잡기 등)
    if (c.ph === 'go') {
      if (p.busy || o.carryOff) { carryBack(o, k); continue; }
      if (still) { c.ph = 'drop'; c.at = o.t; c.drop = o.t; (o._carryDrops || (o._carryDrops = [0, 0]))[c.slot] = o.t; } // 탁자에 종이 (사람이 떠나도 잠깐 남음)
    } else if (c.ph === 'drop') {
      if (o.t - c.at >= CARRY.drop || p.busy || o.carryOff) carryBack(o, k);
    } else if (still) carryEnd(o, k);
  }
}
// 탁자 위 종이가 보이는 중인가 (그리기용 · 3D 도 씀)
export const carryPaperOn = (o, i) => { const t = o._carryDrops?.[i]; return !!t && o.t - t < CARRY.show; };
// 픽셀 사무실 그리기: 든 종이 (손 위) · 탁자 위 종이
const R = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function sheet(c, x, y) { R(c, '#1a1420', x - 1, y - 1, 9, 11); R(c, '#fffbe8', x, y, 7, 9); R(c, '#2fbf71', x + 1, y + 1, 5, 1); R(c, '#8a94b8', x + 1, y + 3, 5, 1); R(c, '#8a94b8', x + 1, y + 5, 4, 1); R(c, '#8a94b8', x + 1, y + 7, 5, 1); }
export function carryDraw(o, c) {
  const l = o._carry;
  if (l && l.length) for (const k of l) {
    const p = o.people[k], cr = p?.carry; if (!cr || p.hidden) continue;
    if (cr.ph === 'go') sheet(c, Math.round(p.x) + 5, Math.round(p.y) - 36 + (p.walking && ((o.t / 130) | 0) % 2 ? 1 : 0)); // 오른손으로 들어 올림
  }
  const d = o._carryDrops; if (d) for (let i = 0; i < d.length; i++) if (d[i] && o.t - d[i] < CARRY.show) { const [x, y] = CARRY_PAPER2[i]; sheet(c, x - 3, y - 4); }
}
