// 픽셀 사무실: 위에서 내려다본 오픈 오피스(퀀트·서버실·회의실·대표실 + 분석팀·리서치팀·트레이딩팀·리스크팀 구역)에 직원·책상·고양이를 직접 그립니다.
// 그림은 모두 이 파일의 코드로 만든 오리지널입니다.

export const W = 360, H = 460;   // 논리 좌표
const S = 2;                      // 캔버스 내부 배율 (한글 이름표를 또렷하게)
const SC = 2;                     // 캐릭터 픽셀 배율
const OL = '#23202a';             // 외곽선
const FONT = 'Galmuri11, monospace';
// 🎨 v194 화면 글은 시스템 글꼴 → 픽셀 글꼴은 이 캔버스만 씀 (화면 글이 안 쓰니 직접 불러 둠)
try { globalThis.document?.fonts?.load?.(`8px ${FONT}`)?.catch?.(() => {}); globalThis.document?.fonts?.load?.(`bold 8px ${FONT}`)?.catch?.(() => {}); } catch { /* 글꼴 못 불러도 그림은 그림 */ }

import { NAMES, nameOf, roleOf } from './names.js';
import { carryMeet, carryStep, carryDraw, carryTag } from './carry.js'; // 📄 v226.18 보고서 들고 가기
import { rvLoad, rvSave, rvHash, memoStart, memoStep, sellTick, sellSet } from './rvroom.js'; // 📚 v228.41 복기·매도실 (화이트보드 · 수칙 메모)
export { NAMES, nameOf, roleOf };

// 캐릭터 틀 (12x16). h 머리 s 피부 e 눈 m 입 c 옷 a 포인트 p 바지 k 신발 g 안경 o 뿔/귀 w 흰색
const BASE = [
  '....hhhh....',
  '...hhhhhh...',
  '..hhhhhhhh..',
  '..hssssssh..',
  '..sseesses..',
  '..ssssssss..',
  '...ssmmss...',
  '....ssss....',
  '..cccaaccc..',
  '.ccccaacccc.',
  '.sccccccccs.',
  '.s.cccccc.s.',
  '...pppppp...',
  '...pp..pp...',
  '...pp..pp...',
  '...kk..kk...',
];
const put = (rows, r, s) => { rows[r] = s; };
function variant(kind) {
  const r = BASE.slice();
  switch (kind) {
    case 'long': put(r, 3, '.hhssssssh..'.replace(/^\./, 'h')); put(r, 4, 'hsseessesh..'.slice(0, 12)); put(r, 5, 'hssssssssh..'); put(r, 6, 'h..ssmmss.h.'); put(r, 7, 'h...ssss..h.'); break;
    case 'cap': put(r, 0, '...aaaaa....'); put(r, 1, '..aaaaaaaaa.'); put(r, 2, '..hhhhhhhh..'); break;
    case 'glasses': put(r, 4, '..sggsggss..'); break;
    case 'shades': put(r, 4, '..gggggggs..'); break;
    case 'phones': put(r, 2, '.ahhhhhhhha.'); put(r, 3, '.ahssssssha.'); put(r, 4, '.asseessesa.'); break;
    case 'horns': put(r, 0, 'o..hhhh...o.'); put(r, 1, 'oo.hhhhhh.oo'.slice(0, 12)); break;
    case 'ears': put(r, 0, '.oo.hhhh.oo.'); put(r, 1, '.oohhhhhhoo.'); break;
    case 'bald': put(r, 0, '............'); put(r, 1, '....ssss....'); put(r, 2, '..hssssssh..'); break;
    case 'bun': put(r, 0, '....hhhh....'); r.unshift; put(r, 1, '...hhhhhh...'); put(r, 2, '..hhhhhhhh..'); put(r, 3, '.hhssssssh..'); break;
    // 🔍 감사관: 단발머리 + 초록 눈가리개 챙(o) + 목에 건 흰 출입증(w)
    // 🎯 유진: 옆으로 묶은 머리(h) + 한쪽 귀 헤드셋·마이크(a)
    case 'headset': put(r, 1, '...hhhhhhh..'); put(r, 2, '..hhhhhhhhhh'); put(r, 3, '.ahssssssh.h'); put(r, 4, '.asseesses.h'); put(r, 5, '.assssssss..'); put(r, 6, '..assmmss...'); break;
    case 'visor': put(r, 0, '...hhhhhh...'); put(r, 1, '..hhhhhhhh..'); put(r, 2, '.oooooooooo.'); put(r, 3, '.hssssssssh.'); put(r, 4, '.hsseessesh.'); put(r, 5, '.hssssssssh.'); put(r, 6, '.h.ssmmss.h.'); put(r, 9, '.cccaacwccc.'); break;
  }
  return r;
}

export const AGENTS = {
  NOVA: { kind: 'bun', hair: '#e0c068', skin: '#f2c9a0', shirt: '#e8b830', acc: '#fff3c4', pants: '#4b3a2a', label: 'NOVA', role: '뉴스' },
  TARO: { kind: 'glasses', hair: '#2a2a3a', skin: '#f0c8a0', shirt: '#3d6fd8', acc: '#9bd1ff', pants: '#2b2b40', glass: '#1d2540', label: 'TARO', role: '차트' },
  DIANA: { kind: 'long', hair: '#8a3a5a', skin: '#f5d0b0', shirt: '#c8436a', acc: '#ffd0e0', pants: '#3a2030', label: 'DIANA', role: '돈 흐름' },
  VIBE: { kind: 'phones', hair: '#6b3fb0', skin: '#e8c09a', shirt: '#7a4fc8', acc: '#40e0d0', pants: '#2b2040', label: 'VIBE', role: '심리' },
  BULL: { kind: 'horns', hair: '#5a2a1a', skin: '#e8b890', shirt: '#d63a3a', acc: '#ffd23f', pants: '#3a1a1a', horn: '#f4ead0', label: 'BULL', role: '강세' },
  BEAR: { kind: 'ears', hair: '#6a4428', skin: '#e0b088', shirt: '#2f6fd6', acc: '#c9e2ff', pants: '#1a2440', horn: '#6a4428', label: 'BEAR', role: '약세' },
  ZEN: { kind: 'bald', hair: '#c89870', skin: '#eac4a0', shirt: '#3a9a6a', acc: '#e8f5c8', pants: '#24402e', label: 'ZEN', role: '판정' },
  BLITZ: { kind: 'cap', hair: '#40c0e8', skin: '#f0c8a0', shirt: '#2a6ae0', acc: '#ffd23f', pants: '#20304a', label: 'BLITZ', role: '트레이더' },
  LEVI: { kind: 'cap', hair: '#1e8a7a', skin: '#eec49c', shirt: '#e87a2a', acc: '#ffe08a', pants: '#3a2a20', label: 'LEVI', role: '파생' },
  SIM: { kind: 'glasses', hair: '#4fd37e', skin: '#f0c8a0', shirt: '#eef2f8', acc: '#4fd37e', pants: '#2a3a4a', glass: '#1d2540', label: 'SIM', role: '시뮬' },
  WATCH: { kind: 'phones', hair: '#3a2a1e', skin: '#eec49c', shirt: '#1f8a6a', acc: '#ff6a3a', pants: '#1e2a2a', label: 'WATCH', role: '보유 감시' },
  TAPE: { kind: 'glasses', hair: '#2a4a8a', skin: '#f2c9a0', shirt: '#14a3a8', acc: '#ffef8a', pants: '#1e2e3a', glass: '#e8782a', label: 'TAPE', role: '체결·호가' },
  AGGR: { kind: 'cap', hair: '#2a1a1a', skin: '#eec49c', shirt: '#e04848', acc: '#ff9a3a', pants: '#3a1e1e', label: 'AGGR', role: '공격형' },
  NEUT: { kind: 'base', hair: '#7a5230', skin: '#f0c8a0', shirt: '#a89a5a', acc: '#f4ecc8', pants: '#3a3628', label: 'NEUT', role: '중립형' },
  CONS: { kind: 'long', hair: '#1e2a4a', skin: '#f5d0b0', shirt: '#4a6a9a', acc: '#d8e4f4', pants: '#1e2638', label: 'CONS', role: '보수형' },
  // 👔 대표 승우: 최종 결정 (예전 준혁의 일을 대표가 직접 맡음. 내부 키는 기록이 이어지게 ACE 그대로)
  ACE: { kind: 'base', hair: '#18181e', skin: '#f2caa4', shirt: '#1c2238', acc: '#d02a3a', pants: '#12141e', label: 'CEO', role: '대표 · 최종 결정' },
  // 🧑‍💼 실장 수빈: 하루 한 번 숫자로 일일 보고 (회의·투표엔 안 들어감). 올림머리 · 짙은 회색 정장 · 민트 포인트 (오리지널)
  CHIEF: { kind: 'bun', hair: '#2c1e1a', skin: '#f3cda6', shirt: '#4a4e5a', acc: '#7fe0c0', pants: '#262832', label: 'CHIEF', role: '실장 · 일일 보고' },
  // 🔍 감사관 다인: 검사원 4명을 합친 코드 직원. 짙은 자주 단발 · 초록 눈가리개 챙 · 갈색 조끼 · 금색 넥타이 · 흰 출입증 (오리지널)
  // 🎯 전담 데스크 유진: 코드 직원 (AI 0원). 밤색 옆 묶음 머리 · 연두 헤드셋 · 남색 후드 (오리지널)
  DESK: { kind: 'headset', hair: '#5a3424', skin: '#f2cba6', shirt: '#2e3e6e', acc: '#9be05a', pants: '#232a3a', label: 'DESK', role: '전담 데스크' },
  // 🛡 v228.279 블리츠가드 도윤: 짧은 은회색 머리 · 남보라 점퍼 · 주황 모자 (오리지널)
  BGRD: { kind: 'cap', hair: '#8d96a8', skin: '#f0c8a0', shirt: '#4b4a9c', acc: '#ff9a3a', pants: '#24243a', label: 'BGRD', role: '블리츠가드' },
  INSP: { kind: 'visor', hair: '#3a2448', skin: '#f0c8a4', shirt: '#8e5a3c', acc: '#ffd84a', pants: '#2a2430', horn: '#2fae6e', label: 'INSP', role: '감사관' },
};

function sprite(a, frame) {
  const rows = variant(a.kind).map(s => s.padEnd(12, '.').slice(0, 12));
  if (frame.blink) rows[4] = rows[4].replace(/e/g, 's');
  if (frame.talk) rows[6] = rows[6].replace('mm', 'mk');
  if (frame.walk) { rows[13] = frame.walk === 1 ? '...pp...pp..' : '..pp...pp...'; rows[14] = frame.walk === 1 ? '...pp...pp..' : '..pp...pp...'; rows[15] = frame.walk === 1 ? '...kk...kk..' : '..kk...kk...'; }
  if (frame.type) rows[11] = frame.type === 1 ? '.s.cccccc.s.' : 's..cccccc..s';
  return rows;
}
function drawChar(ctx, a, x, y, frame) {
  const pal = { h: a.hair, s: a.skin, e: '#1a1420', m: '#a0404a', k: '#1a1420', c: a.shirt, a: a.acc, p: a.pants, g: a.glass || '#222', o: a.horn || a.hair, w: '#fff' };
  const rows = sprite(a, frame);
  const ox = Math.round(x - 6 * SC), oy = Math.round(y - 16 * SC - (frame.bob ? 1 : 0));
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(ox + 2 * SC, Math.round(y) - 2, 8 * SC, 3);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 12; c++) {
    const ch = rows[r][c]; if (ch === '.') continue;
    ctx.fillStyle = pal[ch] || '#f0f'; ctx.fillRect(ox + c * SC, oy + r * SC, SC, SC);
  }
}


// ── 자리 (발 위치). 책상은 발 위치 + 4에 놓임
//  윗줄: 퀀트·서버실(시완) · 회의실 · 대표실(대표 승우 + 실장 수빈)
//  가운데: 분석팀 (책상 섬 3+3) | 리서치팀 (강혁·동헌 + 도현 · 감사관 다인은 대표실 가는 길목 오른쪽 끝)
//  🧑‍⚖️ v191 ⚙ zenOff 켬: 도현 자리 없음 · 다인이 리서치팀 아랫줄 가운데 (layout())
//  아랫줄: 트레이딩팀 (성안·지훈) + 휴게 공간 | 리스크팀 (태오·서진·민호, 결정은 승우가 함)
const SEATS = {
  SIM: [52, 114], ACE: [312, 96], CHIEF: [272, 117],
  NOVA: [46, 204], TARO: [116, 204], DIANA: [186, 204],
  VIBE: [46, 278], LEVI: [116, 278], TAPE: [186, 278],
  BULL: [282, 204], BEAR: [336, 204], ZEN: [310, 278], INSP: [344, 278],
  BLITZ: [56, 360], WATCH: [142, 360], DESK: [100, 360], // 🎯 v212 유진: 트레이딩팀 가운데 (작은 모니터 벽)
  AGGR: [210, 360], NEUT: [270, 360], CONS: [330, 360],
};
export const WALL_N = 15; // 🎯 v226.24 유진 모니터 벽 = 감시 코인 수 (desk.js DK.n · 테스트가 같은지 봄)
const DESK = { SIM: { mons: 3, wide: 52, paper: false }, BLITZ: { mons: 3, wide: 52 }, ACE: { wide: 44, plate: true }, ZEN: { wide: 36 }, CHIEF: { wide: 26 }, INSP: { wide: 24, paper: false }, DESK: { wide: 26, paper: false, wall: true } };
// 회의 때 앉는 자리: 강세·약세는 테이블 양 끝, 판정은 가운데, 감사관은 판정 오른쪽
const MEET = { BULL: [122, 96], BEAR: [240, 96], ZEN: [180, 74], INSP: [214, 74] };
// 이름표 왼쪽 x: 사람 가운데 · 바깥 벽(양쪽 2px) 안쪽으로 (테두리 1px 포함) → 벽 옆 자리(다인)의 이름표가 벽에 붙거나 잘리지 않게
// 🧑‍⚖️ v191 도현 자리 없앰 (⚙ zenOff 켬): 리서치팀은 강혁·동헌 위 · 다인이 아래 가운데 (강혁·동헌 책상 사이 틈 바로 밑) · 회의 땐 다인이 가운데
export function layout(zo) {
  if (!zo) return { seats: SEATS, meet: MEET, routeUp: ROUTE_UP, desk: DESK };
  const seats = { ...SEATS, INSP: [313, 278], BGRD: SEATS.BLITZ.slice() }; delete seats.ZEN; delete seats.BLITZ; // 가운데(309)에서 살짝 오른쪽: 왼쪽 '리서치팀' 표지판과 띄움 · 📝 v229 성안 자리도 없음 (다인에 합침)
  const meet = { BULL: MEET.BULL, BEAR: MEET.BEAR, INSP: [180, 74] };
  const desk = { ...DESK, INSP: { wide: 36, paper: true }, BGRD: DESK.BLITZ }; delete desk.ZEN; delete desk.BLITZ;
  return { seats, meet, routeUp: { INSP: [[313, 240], [309, 240], [309, LANE2]] }, desk };
}
// 말·일·서류를 받을 사람 (도현이 없으면 다인이 대신 말함 · 📝 v229 성안 몫도 다인 · 기록 키는 그대로)
export const zoWho = (zo, k) => (zo && (k === 'ZEN' || k === 'BLITZ') ? 'INSP' : k);
const tagX = (x, w) => Math.max(3, Math.min(W - 3 - w, Math.round(x - w / 2)));
const LANE2 = 154, LANE3 = 306, AISLE = 240, DOOR = [158, 128];
// 📡 매도 회의 (지훈 + 리스크팀 태오·서진·민호): 리스크팀 원탁에 넷이 둘러앉음 (지훈은 위, 태오 왼쪽, 민호 오른쪽, 서진 아래)
const SELL_MEET = { WATCH: [256, 396], AGGR: [218, 420], CONS: [294, 420], NEUT: [256, 452] };
// 리스크팀으로 가는 길: 책상 사이 틈(x 246 · 304)으로 내려감. 지훈은 트레이딩팀에서 칸막이 위 통로로 돌아서 옴
const GAP_L = 246, GAP_R = 304, TABLE_Y = 398;
const SELL_PATH = {
  WATCH: [[142, LANE3], [GAP_L, LANE3], [GAP_L, TABLE_Y], SELL_MEET.WATCH],
  AGGR: [[GAP_L, 360], [GAP_L, TABLE_Y], [218, TABLE_Y], SELL_MEET.AGGR],
  NEUT: [[GAP_R, 360], [GAP_R, TABLE_Y], [GAP_R, 452], SELL_MEET.NEUT],
  CONS: [[GAP_R, 360], [GAP_R, TABLE_Y], SELL_MEET.CONS],
};
// 걷는 길: 자리 → (아랫줄이면 아랫줄 통로 → 가운데 통로) → 위 통로 → 회의실 문 → 회의 자리. 벽·책상을 뚫고 걷지 않게
// 🔍 다인: 동헌 책상 앞을 돌아 강혁·동헌 책상 사이 틈(x 309)으로 올라감 (대표실 문 바로 아래로 나옴)
const ROUTE_UP = { INSP: [[344, 240], [309, 240], [309, LANE2]] };
function routeTo(k, target, L = layout(false)) {
  const [sx, sy] = L.seats[k];
  const up = L.routeUp[k] || (sy > 300 ? [[sx, LANE3], [AISLE, LANE3], [AISLE, LANE2]] : sy > 140 ? [[sx, LANE2]] : []);
  return [...up, [DOOR[0], LANE2], DOOR, target];
}
const MEET_HOLD = 90000; // 마지막 발언 뒤 이 시간이 지나면 자리로 돌아감
const sellPath = k => SELL_PATH[k].map(p => p.slice());
// 🗣 v220 단체 복기: 회의실 탁자 둘레 6자리 (그림만 · 진짜 회의가 열리면 바로 비켜 줌)
export const REVIEW_SLOTS = [[146, 72], [180, 70], [214, 72], [122, 96], [240, 96], [180, 116]];
//  가는 길: 자리 → 통로 그물 → 회의실 문 → 자리 (대표실·서버실 사람도 벽을 뚫지 않게)
export function reviewRoute(k, target, L = layout(false)) {
  const ex = PX_EXIT[k];
  if (!ex || L.seats[k] !== SEATS[k]) return routeTo(k, target, L);
  return [...ex[0], ...netPath(PX_NET, ex[1], '2:158'), DOOR, target].map(q => q.slice());
}

// 🚶 쉬는 시간 (그림만 · 매매와 무관): 일·회의가 없는 직원이 가끔 정수기 · 화장실 · 커피 · 창가 · 옆자리 수다를 다녀옴
//  한 번에 최대 2명 · 한 사람당 3~10분에 한 번 · 회의·일이 생기면 바로 그쪽으로 · 같은 씨앗이면 같은 움직임 (시험용)
export const AWAY = { water: ['💧', '정수기'], wc: ['🚻', '화장실'], coffee: ['☕', '커피'], window: ['🪟', '창가'], chat: ['💬', '수다'] };
export const WANDER = { gap: [180e3, 600e3], first: [20e3, 300e3], max: 2, stay: [8e3, 20e3], wc: [15e3, 35e3], retry: 20e3 };
export function mkRng(seed = 1) { // mulberry32
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const span = (r, [a, b]) => a + r() * (b - a);
// 산책 가도 되는 사람: 일·회의·매도 회의·걷는 중·말하는 중이 아님
// 🏃 v228.38 3D 에서 회의 시작하며 뛰어가는 사람이 있으면 말풍선만 잠깐 기다림 (최대 2초 · 말·회의·매매는 안 기다림)
export const BUBBLE_WAIT = 2000;
export const bubbleHold = (rushing, waited) => !!rushing && waited < BUBBLE_WAIT;
export const canWander = (p, t) => !!p && !p.busy && !p.carry && !p.memo && !p.atMeet && !p.atSell && !p.atReview && !p.away && !p.path.length && !(p.talkUntil > t);
// 길 그물 (점 이름 → 좌표 · 이웃) → 가장 짧은 길 (점 좌표들, 양 끝 포함)
export function mkNet(nodes, edges) {
  const adj = {}; for (const k of Object.keys(nodes)) adj[k] = [];
  for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  return { nodes, adj };
}
export function netPath(net, a, b) {
  const { nodes, adj } = net; if (!nodes[a] || !nodes[b]) return [];
  const dist = { [a]: 0 }, prev = {}, todo = new Set([a]);
  while (todo.size) {
    let u = null; for (const v of todo) if (u === null || dist[v] < dist[u]) u = v;
    todo.delete(u); if (u === b) break;
    for (const v of adj[u]) {
      const d = dist[u] + Math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1]);
      if (dist[v] === undefined || d < dist[v] - 1e-9) { dist[v] = d; prev[v] = u; todo.add(v); }
    }
  }
  if (dist[b] === undefined) return [];
  const out = []; for (let u = b; u !== undefined; u = prev[u]) out.unshift(nodes[u].slice());
  return out;
}
// 픽셀 사무실 길: 위 통로(LANE2) · 분석팀 가운데 통로(244) · 아래 통로(LANE3) · 가운데 세로 통로(AISLE)로 이어짐
const LANE_M = 244;
const PX_NET = (() => {
  const nodes = {}, edges = [];
  for (const [id, y, xs] of [['2', LANE2, [46, 50, 116, 158, 186, 240, 282, 298, 309, 310, 336]], ['m', LANE_M, [46, 116, 186, 240]], ['3', LANE3, [12, 56, 100, 142, 210, 240, 270, 330]]]) {
    xs.forEach((x, i) => { nodes[`${id}:${x}`] = [x, y]; if (i) edges.push([`${id}:${xs[i - 1]}`, `${id}:${x}`]); });
  }
  edges.push(['2:240', 'm:240'], ['m:240', '3:240']);
  return mkNet(nodes, edges);
})();
// 자리 → 통로 (거쳐 가는 점 · 통로 점)
const PX_EXIT = {
  SIM: [[[84, 114], [84, 132], [50, 132]], '2:50'], ACE: [[[344, 96], [344, 128], [298, 128]], '2:298'], CHIEF: [[[298, 117]], '2:298'],
  NOVA: [[], '2:46'], TARO: [[], '2:116'], DIANA: [[], '2:186'], VIBE: [[], 'm:46'], LEVI: [[], 'm:116'], TAPE: [[], 'm:186'],
  BULL: [[], '2:282'], BEAR: [[], '2:336'], ZEN: [[], '2:310'],
  BLITZ: [[], '3:56'], BGRD: [[], '3:56'], WATCH: [[], '3:142'], DESK: [[], '3:100'], AGGR: [[], '3:210'], NEUT: [[], '3:270'], CONS: [[], '3:330'],
};
const pxExit = (k, L) => (k === 'INSP' ? [L.routeUp.INSP.slice(0, -1).map(p => p.slice()), '2:309'] : PX_EXIT[k] ? [PX_EXIT[k][0].map(p => p.slice()), PX_EXIT[k][1]] : null);
// 산책 장소: 통로 점 → 거쳐 가는 점 → 설 자리 (마지막) · 정수기·커피는 휴게 공간 · 화장실 문·창문은 왼쪽 벽
export const PX_SPOT = { water: ['3:100', [[100, 404], [160, 431]]], coffee: ['3:100', [[100, 404], [132, 431]]], window: ['3:12', [[12, 409]]], wc: ['3:12', [[12, 346]]] };
// 자리에서 산책 장소까지 길 (자리 빼고 · 마지막이 설 자리) · 수다는 옆 사람 자리 옆
export function pxAwayRoute(k, spot, L, w) {
  const ex = pxExit(k, L); if (!ex) return null;
  const [pts, node] = ex;
  if (spot === 'chat') {
    const ey = pxExit(w, L), s = L.seats[w]; if (!ey || !s) return null;
    const back = ey[0].slice().reverse(), last = back.length ? back[back.length - 1] : PX_NET.nodes[ey[1]];
    const sx = s[0] + (last[0] < s[0] - 1 ? -16 : last[0] > s[0] + 1 ? 16 : s[0] > 300 ? -16 : 16); // 온 쪽 옆에 섬 (앉은 사람·책상을 뚫고 지나가지 않게)
    return [...pts, ...(node === ey[1] ? [] : netPath(PX_NET, node, ey[1])), ...back, [sx, last[1]], [sx, s[1] - 2]];
  }
  const sp = PX_SPOT[spot]; if (!sp) return null;
  return [...pts, ...netPath(PX_NET, node, sp[0]), ...sp[1].map(p => p.slice())];
}

const R = (c, col, a, b, w, h) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
const box = (c, col, a, b, w, h) => { R(c, OL, a - 1, b - 1, w + 2, h + 2); R(c, col, a, b, w, h); };

// ── 하늘 (창문 색)
function sky(hour) {
  if (hour >= 7 && hour < 17) return ['#bfe0f6', '#e8f6ff', false];
  if (hour >= 17 && hour < 19) return ['#f6b47a', '#ffe0b0', false];
  if (hour >= 5 && hour < 7) return ['#b8a8e0', '#f0c8c0', false];
  return ['#1c2458', '#3a4a8a', true];
}
const t0kst = () => Date.now() + 9 * 3600e3;

// ── 바닥
function tiles(c, a, b, w, h, c1 = '#9bb3a3', c2 = '#93ab9b', ln = '#83998b') {
  for (let y = b; y < b + h; y += 20) for (let x = a; x < a + w; x += 20) {
    const tw = Math.min(20, a + w - x), th = Math.min(20, b + h - y);
    R(c, ((x - a) / 20 + (y - b) / 20) % 2 ? c1 : c2, x, y, tw, th);
    R(c, ln, x, y, tw, 1); R(c, ln, x, y, 1, th); R(c, 'rgba(255,255,255,.08)', x + 1, y + 1, tw - 1, 1);
  }
}
function carpet(c, a, b, w, h, c1, c2) { R(c, c1, a, b, w, h); for (let y = b; y < b + h; y += 4) for (let x = a + (y % 8); x < a + w; x += 8) R(c, c2, x, y, 2, 2); }

// ── 소품
function plant(c, a, b) { box(c, '#e9e2d2', a - 4, b - 7, 8, 7); R(c, '#c9c0ac', a - 4, b - 2, 8, 2); R(c, OL, a - 6, b - 20, 13, 13); R(c, '#3f9a52', a - 5, b - 19, 11, 11); R(c, '#58b868', a - 3, b - 18, 4, 4); R(c, '#58b868', a + 1, b - 14, 3, 3); R(c, '#2f7a40', a - 4, b - 11, 3, 3); }
function board(c, a, b, w, h, notes) { box(c, '#c99a5e', a, b, w, h); R(c, '#b48548', a, b + h - 2, w, 2); notes.forEach(([dx, dy, col]) => { R(c, col, a + dx, b + dy, 6, 5); R(c, 'rgba(0,0,0,.15)', a + dx, b + dy + 4, 6, 1); }); }
function shelf(c, a, b, w) { box(c, '#8a5a34', a, b, w, 22); R(c, '#6e4628', a, b + 10, w, 2); const cs = ['#d64a4a', '#3a6ad0', '#e8b830', '#3a9a5a', '#7a4fc8']; for (let i = 0; i < w - 4; i += 4) { R(c, cs[i / 4 % 5 | 0], a + 2 + i, b + 2, 3, 8); R(c, cs[(i / 4 + 2) % 5 | 0], a + 2 + i, b + 13, 3, 8); } }
function cooler(c, a, b) { box(c, '#e8edf2', a - 5, b - 16, 10, 16); box(c, '#8fd0f2', a - 4, b - 26, 8, 10); R(c, '#c9ecff', a - 2, b - 25, 2, 7); R(c, '#d03a3a', a - 3, b - 10, 2, 2); R(c, '#3a6ad0', a + 1, b - 10, 2, 2); }
function printer(c, a, b) { box(c, '#dcdcd4', a, b, 22, 12); R(c, '#b8b8ae', a, b + 8, 22, 4); R(c, '#fffdf2', a + 5, b - 3, 12, 4); R(c, '#4fd37e', a + 18, b + 2, 2, 2); }
function lamp(c, a, b) { R(c, OL, a - 1, b - 16, 3, 16); R(c, '#fff3a8', a - 5, b - 20, 11, 5); }
function sign(c, s, a, b) { c.font = `8px ${FONT}`; c.textBaseline = 'middle'; const w = Math.ceil(c.measureText(s).width) + 8; R(c, OL, a - 1, b - 1, w + 2, 12); R(c, '#2e3448', a, b, w, 10); c.fillStyle = '#ffd84a'; c.fillText(s, a + 4, b + 5.5); }

// 책상 (위에서 비스듬히): 상판·앞판·모니터·키보드·머그·서류·의자
function desk(c, a, b, { busy = false, mons = 1, wide = 40, paper = true, plate = false, wall = false, sig = false } = {}, t = 0) {
  const top = b - 12, l = a - wide / 2;
  if (wall) { for (let i = 0; i < WALL_N; i++) { const r = Math.floor(i / 5), x = a - 12 + (i % 5) * 5, y = top - 15 - (Math.ceil(WALL_N / 5) - 1 - r) * 5; R(c, '#2a2d38', x, y, 5, 5); R(c, sig ? (((t / 120 + i) | 0) % 2 ? '#9be05a' : '#e8f86a') : busy ? '#5ab8e4' : '#4a5868', x + 1, y + 1, 3, 3); } } // 🎯 v212 유진 모니터 벽 (신호 때 깜빡) · 🎯 v226.24 15대 = 5대 × 3줄 (아래 두 줄 자리 그대로 · 한 줄 위로)
  box(c, '#e7c793', l, top, wide, 9); R(c, '#f4dcae', l, top, wide, 2);
  box(c, '#c99d62', l, top + 9, wide, 6); R(c, '#ad8148', l + 3, top + 15, 3, 5); R(c, '#ad8148', l + wide - 6, top + 15, 3, 5);
  const xs = mons === 3 ? [-13, 0, 13] : [0];
  for (const d of xs) {
    box(c, '#3a3d48', a + d - 6, top - 10, 12, 9);
    R(c, busy ? (((t / 220 + d) | 0) % 2 ? '#6fc8f0' : '#5ab8e4') : '#5a6878', a + d - 5, top - 9, 10, 6);
    if (busy) R(c, '#c8f0ff', a + d - 4, top - 8, 4, 1);
    R(c, '#3a3d48', a + d - 1, top - 1, 2, 2);
  }
  R(c, '#f0f0ea', a - 7, top + 3, 12, 3); R(c, '#c8c8c0', a - 7, top + 5, 12, 1);
  R(c, OL, l + wide - 8, top - 2, 5, 5); R(c, '#f4f4f0', l + wide - 7, top - 1, 3, 3);
  if (paper) { R(c, '#fffdf2', l + 3, top + 1, 7, 5); R(c, '#b8b0a0', l + 4, top + 3, 5, 1); }
  if (plate) { box(c, '#3a2a20', a - 10, top - 5, 20, 4); R(c, '#e8b830', a - 8, top - 4, 16, 2); }
  box(c, '#b0703a', a - 6, b + 5, 12, 6); R(c, '#8a5426', a - 6, b + 9, 12, 2); R(c, OL, a - 1, b + 12, 2, 3);
}
// 📈 v228.167 주식팀 자리 (stockseats.js)가 같은 픽셀 그림을 씀 (새 그림 없음 · 이 파일의 오리지널 그대로)
export { drawChar as pxChar, desk as pxDesk, carpet as pxCarpet, plant as pxPlant, shelf as pxShelf };
function meetTable(c) {
  box(c, '#d9b47e', 132, 66, 96, 34); R(c, '#eccb98', 132, 66, 96, 3); R(c, '#b88d55', 132, 96, 96, 4);
  R(c, '#fffdf2', 142, 74, 12, 8); R(c, '#fffdf2', 204, 76, 11, 8); R(c, '#d63a3a', 177, 80, 4, 4);
}

// 낮은 칸막이 (사람 허리 높이, 걸어서 지나가지는 않음)
const partH = (c, a, b, w) => { R(c, OL, a - 1, b - 1, w + 2, 5); R(c, '#b9c3d6', a, b, w, 3); R(c, '#e4ebf6', a, b, w, 1); };
const partV = (c, a, b, h) => { R(c, OL, a - 1, b - 1, 5, h + 2); R(c, '#b9c3d6', a, b, 3, h); R(c, '#e4ebf6', a, b, 1, h); };
function sofa(c, a, b, w) { box(c, '#5a4fb0', a, b, w, 20); R(c, '#6e63c8', a, b, w, 7); R(c, '#4a40a0', a, b, 6, 20); R(c, '#4a40a0', a + w - 6, b, 6, 20); R(c, '#ffd84a', a + 12, b + 6, 8, 6); R(c, '#9ad0ff', a + w - 22, b + 6, 8, 6); }
function coffee(c, a, b) { box(c, '#3a3d48', a - 7, b - 18, 14, 18); R(c, '#55596a', a - 6, b - 17, 12, 5); R(c, '#e8402a', a + 3, b - 15, 2, 2); R(c, '#1a1420', a - 3, b - 9, 6, 4); box(c, '#fffdf2', a - 2, b - 5, 4, 4); }
function rug(c, a, b, w, h, col) { box(c, col, a, b, w, h); R(c, 'rgba(255,255,255,.14)', a + 2, b + 2, w - 4, 1); R(c, 'rgba(0,0,0,.08)', a + 2, b + h - 3, w - 4, 1); }

// ── 바뀌지 않는 배경 (방·벽·가구). 시간대(창문 색)가 바뀔 때만 다시 그림
function background(c, hour) {
  tiles(c, 0, 24, W, H - 24);
  // 윗줄 방 바닥
  tiles(c, 0, 24, 104, 118, '#7f978a', '#7a9184', '#6c8276');
  carpet(c, 104, 24, 150, 118, '#a7b8c6', '#b1c1ce');
  carpet(c, 254, 24, 106, 118, '#c9b48c', '#d2bf98');
  // 팀 구역 바닥 (팀마다 카펫 색이 다름)
  carpet(c, 6, 156, 226, 140, '#a9b6cf', '#b3c0d8');      // 분석팀
  carpet(c, 256, 156, 100, 140, '#d1b9a2', '#dac4ae');    // 리서치팀
  carpet(c, 6, 314, 172, 72, '#a6c4b0', '#b0cdb9');       // 트레이딩팀
  carpet(c, 186, 314, 170, 140, '#c6b2cc', '#cfbcd5');    // 리스크팀
  // 위쪽 벽: 창문·달력 (전광판·시계는 매번 그림)
  R(c, '#efeee6', 0, 0, W, 24); R(c, '#d3d2c6', 0, 20, W, 4); R(c, OL, 0, 0, W, 1); R(c, OL, 0, 23, W, 1);
  const [s1, s2, night] = sky(hour);
  for (const wx of [10, 40, 290, 320]) {
    box(c, '#6d7f92', wx, 4, 24, 14); R(c, s1, wx + 2, 6, 9, 10); R(c, s1, wx + 13, 6, 9, 10); R(c, s2, wx + 3, 7, 2, 4); R(c, s2, wx + 14, 7, 2, 4);
    if (night) { R(c, '#fff', wx + 7, 8, 1, 1); R(c, '#fff', wx + 18, 12, 1, 1); }
  }
  box(c, '#111', 108, 4, 150, 14);
  box(c, '#f4f4f0', 266, 5, 12, 12); R(c, '#d63a3a', 266, 5, 12, 3); R(c, '#888', 268, 10, 8, 1); R(c, '#888', 268, 13, 6, 1);
  // 흰 벽 (윗줄 방만 벽으로 막힘. 아래는 칸막이로 팀 구역만 나눈 오픈 오피스)
  const WL = '#f6f5ee', WS = '#cfcfc4';
  const hw = (a, b, w) => { R(c, OL, a - 1, b - 1, w + 2, 9); R(c, WL, a, b, w, 5); R(c, WS, a, b + 5, w, 2); };
  const vw = (a, b, h) => { R(c, OL, a - 1, b - 1, 8, h + 2); R(c, WL, a, b, 6, h); R(c, WS, a + 5, b, 1, h); };
  vw(102, 24, 114); vw(252, 24, 114);
  hw(0, 140, 36); hw(64, 140, 80); hw(172, 140, 112); hw(312, 140, 48);
  R(c, OL, 0, 24, 2, H - 24); R(c, OL, W - 2, 24, 2, H - 24); R(c, OL, 0, H - 2, W, 2);
  // 칸막이: 분석팀 | 리서치팀, 가운데줄 | 아랫줄(가운데 통로만 열림), 트레이딩 | 리스크
  partV(c, 250, 176, 122);
  partH(c, 2, 300, 222); partH(c, 256, 300, 102);
  partV(c, 182, 316, 136);
  // 퀀트·서버실
  for (let i = 0; i < 5; i++) { const sx = 8 + i * 18; box(c, '#1d2029', sx, 30, 14, 36); for (let j = 0; j < 7; j++) R(c, '#2d313d', sx + 1, 32 + j * 5, 12, 3); }
  R(c, '#1d2029', 6, 68, 92, 2);
  // 회의실: 화이트보드·의자
  box(c, '#fbfbf6', 112, 30, 48, 20); R(c, '#d63a3a', 117, 40, 3, 6); R(c, '#d63a3a', 122, 36, 3, 10); R(c, '#3a6ad0', 127, 41, 3, 5); R(c, '#3a9a5a', 134, 34, 22, 1); R(c, '#3a9a5a', 134, 38, 18, 1); R(c, '#3a9a5a', 134, 42, 20, 1);
  for (let i = 0; i < 5; i++) { box(c, '#c8384a', 137 + i * 19, 55, 11, 8); R(c, '#a02a38', 137 + i * 19, 61, 11, 2); box(c, '#c8384a', 137 + i * 19, 103, 11, 8); R(c, '#a02a38', 137 + i * 19, 109, 11, 2); }
  plant(c, 242, 50); plant(c, 116, 136);
  // 대표실
  box(c, '#8a2d3a', 262, 66, 90, 58); R(c, '#a3404c', 265, 69, 84, 52); for (let i = 268; i < 346; i += 8) { R(c, '#e8b830', i, 71, 3, 1); R(c, '#e8b830', i, 118, 3, 1); }
  shelf(c, 300, 30, 52); R(c, '#e8b830', 270, 42, 8, 6); R(c, '#e8b830', 273, 48, 2, 4); R(c, '#e8b830', 270, 52, 8, 2);
  plant(c, 346, 136);
  // 분석팀: 책상 섬 두 줄 사이 칸막이 · 팀 보드 · 프린터
  board(c, 8, 150, 30, 16, [[3, 3, '#ffd84a'], [12, 4, '#ff9ab0'], [20, 3, '#8fd0ff'], [6, 9, '#a8f0b0']]);
  partH(c, 20, 221, 188);
  printer(c, 214, 282);
  // 리서치팀: 토론 보드 (강세 빨강 · 약세 파랑)
  board(c, 316, 150, 36, 16, [[3, 3, '#ff9ab0'], [12, 3, '#8fd0ff'], [22, 3, '#ff9ab0'], [8, 9, '#8fd0ff'], [24, 9, '#ffd84a']]);
  plant(c, 268, 292);
  // 트레이딩팀 + 휴게 공간 (소파·커피·정수기, 고양이 놀이터)
  board(c, 12, 316, 40, 14, [[4, 3, '#ffd84a'], [14, 3, '#8fd0ff'], [26, 4, '#a8f0b0']]);
  rug(c, 12, 392, 160, 56, '#c99a6a');
  sofa(c, 20, 418, 76);
  coffee(c, 132, 418); cooler(c, 160, 418);
  plant(c, 110, 452);
  // 🚶 왼쪽 벽: 화장실 문 (작은 남녀 표시) · 창문 (휴게 공간 옆) — 산책 장소
  R(c, OL, 0, 332, 10, 27); R(c, '#9db8d6', 2, 333, 7, 25); R(c, '#7f9cbf', 2, 345, 7, 1); R(c, '#f4e7b8', 7, 346, 1, 2);
  R(c, OL, 2, 335, 7, 8); R(c, '#fffdf6', 3, 336, 5, 6); R(c, '#3a6ad0', 4, 337, 1, 4); R(c, '#d6455a', 6, 337, 1, 4);
  R(c, OL, 0, 392, 8, 30); R(c, '#6d7f92', 2, 393, 5, 28); R(c, s1, 3, 394, 3, 26); R(c, s2, 3, 396, 1, 8); R(c, '#6d7f92', 3, 406, 3, 1);
  // 리스크팀: 셋이 의견을 맞춰 보는 작은 원탁 · 서류장
  shelf(c, 192, 404, 24); shelf(c, 290, 404, 52);
  box(c, '#d9b47e', 236, 410, 40, 18); R(c, '#eccb98', 236, 410, 40, 3); R(c, '#fffdf2', 244, 415, 9, 6); R(c, '#ff9ab0', 260, 416, 6, 5);
  for (const [x, y] of [[226, 414], [280, 414], [250, 432]]) { box(c, '#8a6ac0', x, y, 10, 8); R(c, '#6a4aa0', x, y + 6, 10, 2); }
  board(c, 300, 316, 50, 14, [[4, 3, '#ff9ab0'], [16, 3, '#ffd84a'], [30, 3, '#a8f0b0'], [40, 6, '#8fd0ff']]);
  plant(c, 350, 452);
  // 방·팀 이름
  sign(c, '퀀트·서버실', 6, 126); sign(c, '회의실', 108, 126); sign(c, '대표실', 262, 28); // 수빈 책상(문 옆)·승우 이름표에 안 가리게 윗벽 바로 아래 (트로피는 그 밑)
  sign(c, '분석팀', 68, 288); sign(c, '리서치팀', 256, 252);
  sign(c, '트레이딩팀', 72, 381); sign(c, '리스크팀', 298, 384);
}

// ── 고양이 (휴게 공간 소파 근처를 돌아다님)
class Cat {
  constructor() { this.x = 110; this.y = 440; this.tx = this.x; this.ty = this.y; this.sit = 0; this.dir = 1; }
  step(dt) {
    if (this.sit > 0) { this.sit -= dt; return; }
    const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
    if (d < 1) { this.sit = 2000 + Math.random() * 6000; this.tx = 20 + Math.random() * 140; this.ty = 400 + Math.random() * 48; return; }
    this.x += dx / d * dt * 0.012; this.y += dy / d * dt * 0.012; this.dir = dx > 0 ? 1 : -1;
  }
  draw(c, t) {
    const x = Math.round(this.x), y = Math.round(this.y), f = this.dir;
    const walking = this.sit <= 0;
    R(c, 'rgba(0,0,0,.2)', x - 5, y, 11, 1);
    R(c, OL, x - 6, y - 6, 12, 6); R(c, '#e0903a', x - 5, y - 5, 10, 4);
    const hx = x + (f > 0 ? 3 : -9);
    R(c, OL, hx, y - 10, 7, 7); R(c, '#e0903a', hx + 1, y - 9, 5, 5); R(c, '#e0903a', hx + 1, y - 11, 1, 2); R(c, '#e0903a', hx + 4, y - 11, 1, 2);
    R(c, OL, hx + (f > 0 ? 4 : 1), y - 7, 1, 1);
    const tail = ((t / 300) | 0) % 2; R(c, '#e0903a', x + (f > 0 ? -8 : 6), y - 6 - tail, 2, 3);
    const leg = walking && ((t / 150) | 0) % 2; R(c, OL, x - 4 + leg, y - 1, 1, 1); R(c, OL, x + 3 - leg, y - 1, 1, 1);
  }
}

// ── 이펙트
class Particles {
  constructor() { this.list = []; }
  burst(x, y, kind, g0 = y + 36) { // g0: 바닥 y (🏢 v193 3D 높이 계산용)
    const colors = kind === 'lose' ? ['#5c9bff', '#8ab8ff'] : kind === 'buy' ? ['#ffd23f', '#e8b830', '#fff3a0'] : ['#ff5a6e', '#4fd37e', '#ffd23f', '#5c9bff', '#c878ff'];
    for (let i = 0; i < (kind === 'lose' ? 30 : 40); i++) this.list.push({
      x: x + (Math.random() - .5) * (kind === 'lose' ? 24 : 6), y: kind === 'lose' ? y - 30 : y,
      vx: kind === 'lose' ? 0 : (Math.random() - .5) * .12, vy: kind === 'lose' ? .05 + Math.random() * .04 : -.08 - Math.random() * .1,
      life: 1200 + Math.random() * 800, c: colors[i % colors.length], g: kind === 'lose' ? 0 : .00018, g0,
    });
  }
  step(dt) { for (const p of this.list) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt; } this.list = this.list.filter(p => p.life > 0); }
  draw(ctx) { for (const p of this.list) { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, p.g ? 1 : 2); } }
}

// ── 서류 던지기: 한 직원이 다른 직원들에게 종이를 포물선으로 날림 (받는 사람이 움직여도 따라감)
// 🔧 v190 검사: 말풍선 누르기 → 펼쳤으면 true (자세히 안 엶)
//  잘림은 누른 때 다시 잼 (다른 탭에서 뜬 말풍선은 처음 잴 때 높이 0 → 'cut' 이 안 붙었음) · 펼친 말풍선은 맨 앞 (다른 말풍선이 가리지 않게)
// 📈 픽셀 사무실 회의실 화이트보드 누르는 칸 (논리 좌표)
export const BOARD2 = { l: 108, r: 164, t: 26, b: 54 };
export const inBoard = (x, y) => x >= BOARD2.l && x <= BOARD2.r && y >= BOARD2.t && y <= BOARD2.b;
export function bubbleTap(b, all = []) {
  if (b.classList.contains('open')) return false;
  const tx = b.querySelector?.('.bt');
  const cut = b.classList.contains('cut') || (!!tx && tx.scrollHeight > tx.clientHeight + 1);
  if (!cut) return false;
  b.classList.add('cut', 'open');
  for (const o of all) if (o !== b && o.classList.contains('show')) o.style.zIndex = 2;
  b.style.zIndex = 4;
  return true;
}
export class Papers {
  constructor() { this.list = []; this.sparks = []; }
  // from: [x, y], to: () => [x, y] (도착 순간의 위치), delay(ms)
  throw(from, to, delay = 0, dur = 900) { this.list.push({ fx: from[0], fy: from[1], to, t: -delay, dur, spin: Math.random() < .5 ? 1 : -1 }); }
  step(dt) {
    for (const p of this.list) {
      p.t += dt;
      if (p.t >= p.dur && !p.done) {
        p.done = true;
        const [x, y] = p.to();
        for (let i = 0; i < 6; i++) this.sparks.push({ x, y, vx: (Math.random() - .5) * .06, vy: -.03 - Math.random() * .04, life: 350 + Math.random() * 200 });
      }
    }
    this.list = this.list.filter(p => !p.done);
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
    this.sparks = this.sparks.filter(s => s.life > 0);
  }
  // 진행 중인 종이의 위치 (그리기·테스트용)
  pos(p) {
    const k = Math.max(0, Math.min(1, p.t / p.dur)), [tx, ty] = p.to();
    const h = 26 + Math.abs(tx - p.fx) * .15; // 멀수록 높이 날아감
    return [p.fx + (tx - p.fx) * k, p.fy + (ty - p.fy) * k - h * 4 * k * (1 - k), k];
  }
  get active() { return this.list.length; }
  draw(ctx) {
    for (const p of this.list) {
      if (p.t < 0) continue;
      const [x, y, k] = this.pos(p), X = Math.round(x), Y = Math.round(y);
      const f = ((p.t / 90) | 0) % 4; // 빙글빙글: 정면 → 기울기 → 옆면 → 기울기
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(X - 2, Math.round(p.fy + (p.to()[1] - p.fy) * k) - 1, 5, 1); // 바닥 그림자
      ctx.fillStyle = '#1a1420';
      if (f === 0) { ctx.fillRect(X - 3, Y - 4, 7, 8); ctx.fillStyle = '#fffbe8'; ctx.fillRect(X - 2, Y - 3, 5, 6); ctx.fillStyle = '#8a94b8'; ctx.fillRect(X - 1, Y - 2, 3, 1); ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X - 1, Y + 1, 2, 1); }
      else if (f === 2) { ctx.fillRect(X - 3, Y - 1, 7, 2); ctx.fillStyle = '#fffbe8'; ctx.fillRect(X - 2, Y - 1, 5, 1); }
      else { const d = (f === 1 ? 1 : -1) * p.spin; ctx.fillRect(X - 3, Y - 3, 7, 6); ctx.fillStyle = '#fffbe8'; ctx.fillRect(X - 2, Y - 2, 5, 4); ctx.fillStyle = '#8a94b8'; ctx.fillRect(X - 1 + (d > 0 ? 1 : 0), Y - 1, 2, 1); ctx.fillRect(X - 1, Y + 1, 2, 1); }
    }
    ctx.fillStyle = '#fff3a0';
    for (const s of this.sparks) ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
  }
}


// 🤝 v180 합의실: 분석 직원 6명이 서로 안 보고 낸 표 (+ 초록 · − 빨강 · 0 회색)
//  cn: { votes: { 직원: 몫 % }, dirs: { 직원: +1|0|−1 }, k, n, ev, d, name, tag, raw } · pos: 직원 → [x, y] (발 위치) · 그림만
export const CN_STAFF = ['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI'];
const pcs = v => (Number.isFinite(+v) ? `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(+(+v).toFixed(2))}` : '—');
export const cnSplitKo = d => (!Number.isFinite(+d) ? '—' : d < 0.45 ? '낮음' : d < 0.8 ? '보통' : '높음');
// 🤝 v185: 머리 위 숫자 표지판은 말풍선에 가려서 없앰 · 자세한 숫자는 사무실 아래 한 줄(🤝 …)을 누르면 뜨는 작은 창에서 (그림만 · 결정엔 안 씀)
// 🪧 v190: 발밑 점 대신 각 분석 직원 책상 옆에 작은 숫자 팻말 ('+0.3' 초록 · '−0.2' 빨강 · '0' 회색 · 숫자가 없으면 ✔/✖/·) · 8px · 머리 위 아님
//  자리: 책상과 옆 책상 사이 틈 가운데 (책상 윗면 높이) · 시완은 서버실 벽이 가까워 책상 앞 오른쪽 아래 (이름표·팀 표지판·다른 직원과 안 겹침 · 테스트)
//  글자는 4자까지 ('+0.3' · '−1.2' · 0.1 보다 작으면 '+.05') → 틈(30px)에 들어감
export const CN_TAG = { SIM: [16, 13, 0], NOVA: [35, -6, 1], TARO: [35, -6, 1], DIANA: [35, -6, 1], VIBE: [35, -6, 1], LEVI: [35, -6, 1] }; // [dx, dy, 가운데 맞춤] (발 위치 기준)
export const CN_TAG_H = 10;
// 팻말 글자: 숫자(몫 %) → '+0.3' · '−.04' · '0' · 숫자 없음 → 방향 ✔ ✖ ·
export function cnTagText(v, d) {
  if (v == null || v === '' || !Number.isFinite(+v)) return d > 0 ? '✔' : d < 0 ? '✖' : '·';
  const a = Math.min(9.9, Math.abs(+v)); if (a < 0.005) return '0';
  return `${+v > 0 ? '+' : '−'}${a >= 0.095 ? a.toFixed(1) : a.toFixed(2).slice(1)}`;
}
export const CN_TAG_COL = { y: '#1f9a4a', n: '#c8323c', z: '#6a6070' };
// 팻말 상자 (논리 좌표 [x, y, w, h]) · c 로 글자 너비를 잼 → 겹침 확인(테스트)·그리기 같은 셈
export function cnTagBox(c, k, text, pos) {
  const o = CN_TAG[k], p = pos?.[k]; if (!o || !p) return null;
  c.font = `8px ${FONT}`; const w = Math.ceil(c.measureText(text).width) + 5;
  return [Math.round(p[0] + o[0] - (o[2] ? w / 2 : 0)), Math.round(p[1] + o[1]), w, CN_TAG_H];
}
export function drawConsensus(c, cn, pos) {
  if (!cn) return 0;
  let n = 0;
  c.textBaseline = 'middle';
  for (const k of CN_STAFF) {
    const d = cnDir(cn, k), t = cnTagText(cn.votes?.[k], d), bx = cnTagBox(c, k, t, pos); if (!bx) continue;
    const [x, y, w, h] = bx;
    R(c, OL, x - 1, y - 1, w + 2, h + 2); R(c, '#fffdf6', x, y, w, h); R(c, d > 0 ? '#3cc46a' : d < 0 ? '#e0505a' : '#9aa0b4', x, y + h - 2, w, 2);
    c.fillStyle = CN_TAG_COL[d > 0 ? 'y' : d < 0 ? 'n' : 'z']; c.font = `8px ${FONT}`; c.fillText(t, x + 3, y + 4.5);
    n++;
  }
  return n;
}
const cnDir = (cn, k) => { const v = cn.votes?.[k], d = cn.dirs?.[k]; return Number.isFinite(+d) && d !== null && d !== '' ? Math.sign(+d) : (v > 0 ? 1 : v < 0 ? -1 : 0); };
// 🤝 v185 한 줄: '🤝 비비 4/6 · +0.15% · 관망' (태그는 있을 때만 · 긴 이름은 8자로 줄임)
export function cnLineText(cn) {
  if (!cn) return '';
  const nm = String(cn.name || '').trim(), short = nm.length > 8 ? nm.slice(0, 7) + '…' : nm;
  return `🤝 ${short ? short + ' ' : ''}${cn.k}/${cn.n || 6} · ${pcs(cn.ev)}%${cn.tag ? ` · ${cn.tag}` : ''}`;
}
// 🤝 v185 눌러서 자세히: 코인 · 합의 · 기대(비용 뺌) · 갈림 · 직원 6줄 · 아랫줄
export function cnPopRows(cn) {
  if (!cn) return null;
  const say = d => (d > 0 ? '사요' : d < 0 ? '안 사요' : '몰라요');
  return {
    name: String(cn.name || '').trim() || '코인',
    head: [`합의 ${cn.k}/${cn.n || 6} 산다`, `기대 (비용 뺀) ${pcs(cn.ev)}%`, `갈림 ${cnSplitKo(cn.d)}`],
    rows: CN_STAFF.map(k => { const d = cnDir(cn, k); return { k, name: nameOf(k), say: say(d), dir: d, v: pcs(cn.votes?.[k]) }; }),
    foot: cn.raw ? '성적 기록이 적어 점수로만 계산 · 그림·기록만' : '그림·기록만 · 매매엔 증명 뒤에만 써요',
    tag: cn.tag || '',
  };
}

// 직원 카드용 얼굴 그림
export function avatar(cv, k) { const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height); drawChar(c, AGENTS[k], cv.width / 2, cv.height, {}); }

const DARK = { hair: OL, skin: OL, shirt: OL, acc: OL, pants: OL, glass: OL, horn: OL };
const DK_LT = { g: '#2ecc40', y: '#f0c020', r: '#e8402a' }; // 🟢 v224 유진 작동 불빛
const STATUS = { work: '#3cc46a', talk: '#f2a83a', idle: '#9aa0b4', walk: '#3a8ae0' };

export class Office {
  constructor(canvas, overlay) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.ov = overlay;
    canvas.width = W * S; canvas.height = H * S;
    this.bg = document.createElement('canvas'); this.bg.width = W * S; this.bg.height = H * S; this.bgHour = -1;
    this.people = {}; this.zo = false; this.L = layout(false);
    for (const k of Object.keys(AGENTS)) if (this.L.seats[k]) this.addPerson(k);
    this.cat = new Cat(); this.fx = new Particles(); this.papers = new Papers();
    this.ticker = ''; this.alertUntil = 0; this.t = 0; this.prev = performance.now();
    this.bubbles = {}; this.lv = {};
    this._paused = false; this.visible = true; this.r3 = null; this.reacts = null; // 🏢 v193 3D 사무실 (office3d.js) · 사무실 탭 보임
    this.rng = mkRng((Math.random() * 2 ** 31) | 0); this.wanderOff = false; // 🚶 쉬는 시간 산책 (시험은 o.rng = mkRng(씨앗))
    this.rvBoard = rvLoad(); this.sellBd = null; // 📚 v228.41 화이트보드: 지난 복기 쪽지 (다음 복기까지) · 매도 회의 코인
    canvas.addEventListener('click', e => this.tap(e));
    // 🌙 절전이면 rAF 자체를 멈춤 (paused = false 로 다시 돎) · 🏢 3D 는 초당 30번 (다른 탭이면 걷기 계산만 15번)
    this._loop = now => {
      this.raf = 0;
      if (this._paused) return;
      const dt = Math.min(200, now - this.prev), r3 = this.r3;
      const tab = this._tab === undefined ? (this._tab = this.cv.closest?.('.tab') || null) : this._tab; // 사무실 탭이 아니면 3D 그리기 쉼
      const seen = (!tab || tab.classList.contains('on')) && !(typeof document !== 'undefined' && document.hidden), show = r3 && this.visible !== false && seen;
      if (dt >= (show ? 30 : 66)) { // 30: 60Hz 2칸(33ms)·120Hz 4칸 → 초당 30번 (33 이면 흔들림에 20번으로 떨어짐)
        this.prev = now; this.t += dt; this.step(dt);
        if (!r3) { if (seen) this.draw(); } // 🔧 v226.15 2D 도 사무실 탭이 안 보이면 그리기 쉼 (걷기 계산만)
        else if (show) { try { r3.frame(dt); } catch (e) { this.r3fail?.(e); } }
      }
      this.raf = requestAnimationFrame(this._loop);
    };
    this.raf = requestAnimationFrame(this._loop);
  }
  get paused() { return this._paused; }
  set paused(v) {
    v = !!v; if (v === this._paused) return;
    this._paused = v;
    if (v) { if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf); this.raf = 0; return; }
    this.prev = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(this._loop);
  }
  // 🏢 v193 3D 켜기/끄기 (픽셀 캔버스는 숨김만 · 끄면 그대로 다시 보임)
  use3d(r) {
    this.drop3d(); this.r3 = r;
    this.cv.parentNode?.classList?.add('o3d');
    for (const k of Object.keys(this.bubbles)) this.place(k);
  }
  drop3d() {
    const r = this.r3; if (!r) return;
    this.r3 = null; try { r.destroy(); } catch { /* 이미 */ }
    this.cv.parentNode?.classList?.remove('o3d');
    this.bgHour = -1;
    for (const k of Object.keys(this.bubbles)) this.place(k);
  }
  // 🙌 v226.13 결과 반응 (3D 사무실이 읽어 자세에 더함 · 자리·회의·걷기 상태는 안 건드림) — plan { 키: 'cheer'|'clap'|'slump'|'nod'|'stamp' }
  react(plan, ms = 2600) { const p = {}; for (const [k, v] of Object.entries(plan || {})) if (this.people[k] && typeof v === 'string') p[k] = v; this.reacts = Object.keys(p).length ? { plan: p, t0: this.t, until: this.t + Math.max(0, +ms || 0) } : null; return this.reacts; }
  reaction(k, t = this.t) { const r = this.reacts; if (!r) return null; if (t >= r.until) { this.reacts = null; return null; } const kind = r.plan[k]; return kind ? { kind, age: t - r.t0 } : null; }
  // 📈 화이트보드 화면 위치 (시험·3D 공통)
  boardPoint() {
    if (this.r3) return this.r3.boardPoint();
    const r = this.cv.getBoundingClientRect();
    return { x: r.left + 136 / W * r.width, y: r.top + 40 / H * r.height };
  }
  // 💬 v226.10 화면 좌표가 화이트보드 위인가 (말풍선이 덮고 있어도 칠판이 먼저) · 픽셀·3D 공통
  boardHit(cx, cy) {
    if (this.r3) return !!this.r3.boardHit?.(cx, cy);
    const r = this.cv.getBoundingClientRect(); if (!r.width || !r.height) return false;
    return inBoard((cx - r.left) / r.width * W, (cy - r.top) / r.height * H);
  }
  addPerson(k) {
    const [x, y] = this.L.seats[k];
    this.people[k] = { a: AGENTS[k], x, y, path: [], busy: false, busySrc: new Set(), talkUntil: 0, last: '', blinkAt: Math.random() * 4000, atMeet: false, meetUntil: 0 };
  }
  // 🧑‍⚖️ v191 도현 자리 없애기 켬/끔 (⚙ zenOff 저장 때 다시 배치 · 걷던 사람은 새 자리로 바로)
  setZenOff(on) {
    on = !!on; if (on === this.zo) return false;
    this.zo = on; this.L = layout(on);
    for (const g of ['ZEN', 'BLITZ']) { // 📝 v229 성안도 (다인에 합침)
      const b = this.bubbles[g]; if (b) { b.remove(); delete this.bubbles[g]; }
      if (on) delete this.people[g]; else this.addPerson(g);
    }
    if (on) this.addPerson('BGRD'); else { this.bubbles.BGRD?.remove(); delete this.bubbles.BGRD; delete this.people.BGRD; } // 🛡 v228.279
    for (const [k, p] of Object.entries(this.people)) {
      const d1 = p.busySrc.delete('ZEN'), d2 = p.busySrc.delete('BLITZ'); if (d1 || d2) p.busy = p.busySrc.size > 0; // 도현·성안 몫 일은 내려놓음
      if (!p.atMeet && !p.atSell) { [p.x, p.y] = this.L.seats[k]; p.path = []; p.away = null; p.hidden = false; p.atReview = null; continue; } // 🚶 산책 중이던 사람도 새 자리로
      if (p.atMeet && this.L.meet[k]) { p.path = [this.L.meet[k].slice()]; continue; }
      if (p.atMeet) { p.atMeet = false; p.path = [this.L.seats[k].slice()]; }
    }
    return true;
  }
  // 🧹 v228.284 지금 회의에 할 일이 없는 직원은 사무실에 안 그림 (말은 대화 기록에만 · 목록이 바뀌면 true)
  setGone(list = []) {
    const now = new Set(list), was = this.goneK || new Set(); if (now.size === was.size && [...now].every(k => was.has(k))) return false;
    this.goneK = now;
    for (const k of now) { this.bubbles[k]?.remove(); delete this.bubbles[k]; delete this.people[k]; }
    for (const k of was) if (!now.has(k) && !this.people[k] && this.L.seats[k]) this.addPerson(k);
    return true;
  }
  who(k) { const w = zoWho(this.zo, k); return w === 'INSP' && this.goneK?.has('INSP') ? 'BGRD' : w; } // 📝 v228.294 다인이 빠지면 그 말·일은 도윤 자리로
  // 자리 그림 상자 (논리 좌표 [x, y, w, h]): 몸 · 이름표 · 책상(의자 포함) — 겹침 확인(테스트)용
  boxes() {
    const c = this.ctx, out = {}, L = this.L || layout(!!this.zo);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const k of Object.keys(this.people)) {
      if (!L.seats[k]) continue;
      const [x, y] = L.seats[k], d = L.desk[k] || {}, wide = d.wide || 40;
      c.font = `8px ${FONT}`; const nw = c.measureText(nameOf(k)).width; c.font = `6px ${FONT}`; const rw = c.measureText(roleOf(k)).width;
      const w = Math.ceil(Math.max(nw + 11, rw + 6));
      out[k] = { body: [x - 12, y - 32, 24, 32], tag: [tagX(x, w) - 1, y - 53, w + 2, 19], desk: [x - wide / 2 - 1, y - 9, wide + 2, 28] };
    }
    c.restore();
    return out;
  }
  // 토론팀(강세·약세·판정)과 감사관은 회의가 열리면 회의실로 걸어가고, 조용해지면 자리로 돌아감
  // 🗣 v220 단체 복기 (그림만): 회의실로 모임 → 끝나면 자리로. 진짜 회의·매도 회의가 열리면 바로 끝냄
  reviewBusy() { return Object.values(this.people).some(p => p.atMeet || p.atSell); }
  reviewOn() { return Object.values(this.people).some(p => p.atReview); }
  reviewStart(keys) {
    this.reviewEnd();
    if (this.reviewBusy()) return false;
    let i = 0;
    for (const k of keys) {
      const p = this.people[k]; if (!p || !this.L.seats[k] || p.busy || i >= REVIEW_SLOTS.length) continue;
      const back = this.homeward(k), e = back.at(-1), seat = this.L.seats[k];
      p.atReview = { i, spot: REVIEW_SLOTS[i].slice() }; i++;
      p.path = [...back, ...(e && (e[0] !== seat[0] || e[1] !== seat[1]) ? [seat.slice()] : []), ...reviewRoute(k, p.atReview.spot, this.L)];
    }
    return i > 0;
  }
  reviewArrived() { return Object.entries(this.people).every(([k, p]) => !p.atReview || (!p.path.length && !this.r3?.walking?.(k))); }
  reviewEnd() { for (const k of Object.keys(this.people)) this.reviewLeave(k); }
  // 한 사람만 복기에서 빠짐 (온 길을 거꾸로 자리로 · 나머지는 계속)
  reviewLeave(k) {
    const p = this.people[k]; if (!p?.atReview) return;
    const pts = reviewRoute(k, p.atReview.spot, this.L);
    let near = 0, best = Infinity;
    pts.forEach(([x, y], j) => { const d = Math.hypot(x - p.x, y - p.y); if (d < best) { best = d; near = j; } });
    p.atReview = null; p.path = [...pts.slice(0, near + 1).reverse(), this.L.seats[k].slice()];
  }
  // 새 길을 붙이기 전, 지금 걷는 길: 산책 중이면 되돌아오는 길 · 자리로 돌아오는 중이면 그 길 그대로 (벽을 뚫지 않게) · 아니면 없음
  homeward(k) {
    const p = this.people[k]; if (!p) return [];
    if (p.away) return this.recall(k);
    const e = p.path?.at(-1), seat = this.L.seats[k];
    return e && seat && e[0] === seat[0] && e[1] === seat[1] ? p.path.map(q => q.slice()) : [];
  }
  toMeeting(k) {
    k = this.who(k);
    const p = this.people[k]; if (!this.L.meet[k] || !p) return;
    if (this.reviewOn()) this.reviewEnd(); // 🗣 v220 진짜 회의가 먼저 (회의 자리가 있는 사람만 · 그냥 일은 그 사람만 빠짐)
    p.meetUntil = this.t + MEET_HOLD;
    if (p.atMeet) return;
    const back = this.homeward(k); // 🚶 산책 중이면 지금 자리에서 바로 회의실로 · 자리로 돌아오는 중이면 그 길 따라
    p.atMeet = true; p.path = [...back, ...routeTo(k, this.L.meet[k], this.L)];
  }
  // 🚶 산책 중인 사람 부르기: 지금 위치에서 왔던 길을 거꾸로 (자리 앞 통로까지) → 그 뒤 길은 부른 쪽이 붙임
  recall(k) {
    const p = this.people[k], a = p?.away; if (!a) return [];
    let near = 0, best = Infinity;
    a.route.forEach(([x, y], i) => { const d = Math.hypot(x - p.x, y - p.y); if (d < best) { best = d; near = i; } });
    p.away = null; p.hidden = false; p.nextWander = this.t + span(this.rng, WANDER.gap);
    return a.route.slice(0, near + 1).reverse().map(q => q.slice());
  }
  // 🚶 산책 한 걸음 (step 마다): 새로 보낼 사람 고르기 · 다녀오는 사람 단계 (가는 중 → 머묾 → 돌아옴)
  wanderTick(dt = 0) {
    if ((this._wt = (this._wt || 0) + dt) < 250) return; // 초당 4번이면 충분 (매 프레임 할 일 아님)
    this._wt = 0;
    const t = this.t, ps = Object.entries(this.people);
    let n = 0; for (const [, p] of ps) if (p.away) n++;
    for (const [k, p] of ps) {
      if (p.away) { this.awayStep(k, p); continue; }
      if (this.wanderOff) continue; // 새로 안 보냄 (다녀오는 사람은 마저)
      if (p.nextWander == null) { p.nextWander = t + span(this.rng, WANDER.first); continue; }
      if (t < p.nextWander) continue;
      if (n >= WANDER.max || !canWander(p, t) || !this.goWander(k)) { p.nextWander = t + WANDER.retry; continue; }
      n++;
    }
  }
  // 산책 보내기 (spot 을 안 주면 비어 있는 곳 중 아무 데나 · 수다는 자리에 있는 가장 가까운 사람)
  goWander(k, spot) {
    const p = this.people[k]; if (!canWander(p, this.t) || !this.L.seats[k] || this.r3?.walking?.(k) || Object.values(this.people).some(o => o.away?.with === k)) return false; // 수다 상대는 그동안 자리에
    const used = new Set(Object.values(this.people).map(q => q.away?.spot).filter(s => s && s !== 'chat'));
    const free = Object.keys(AWAY).filter(s => !used.has(s));
    spot = spot || free[Math.floor(this.rng() * free.length)];
    if (!spot || used.has(spot)) return false;
    let w = null;
    if (spot === 'chat') {
      const [sx, sy] = this.L.seats[k]; let bd = Infinity;
      for (const [j, q] of Object.entries(this.people)) {
        if (j === k || !this.L.seats[j] || !canWander(q, this.t) || Object.values(this.people).some(o => o.away?.with === j)) continue;
        const d = Math.hypot(this.L.seats[j][0] - sx, this.L.seats[j][1] - sy); if (d < bd) { bd = d; w = j; }
      }
      if (!w) return false;
    }
    const route = pxAwayRoute(k, spot, this.L, w); if (!route?.length) return false;
    p.away = { spot, phase: 'go', route, with: w, at: this.t }; p.path = route.map(q => q.slice());
    return true;
  }
  awayStep(k, p) {
    const a = p.away, t = this.t, w3 = !!this.r3?.walking?.(k); // 3D 사람이 아직 걷는 중이면 기다림 (3D 길이 더 길 수 있음)
    if (a.phase === 'go' && !p.path.length && !w3) { a.phase = 'stay'; a.until = t + span(this.rng, a.spot === 'wc' ? WANDER.wc : WANDER.stay); p.hidden = a.spot === 'wc'; }
    else if (a.phase === 'stay') {
      const q = a.with && this.people[a.with]; if (a.with && (!q || q.busy || q.atMeet || q.atSell || q.away)) a.until = Math.min(a.until, t); // 수다 상대가 일하러 가면 끝
      if (t >= a.until) { a.phase = 'back'; p.hidden = false; p.path = [...a.route.slice(0, -1).reverse(), this.L.seats[k]].map(q2 => q2.slice()); }
    } else if (a.phase === 'back' && !p.path.length && !w3) { p.away = null; p.nextWander = t + span(this.rng, WANDER.gap); }
  }
  // 직원 카드·실시간 발언용 한 줄 ('💧 정수기 다녀오는 중' · '💬 시완과 수다')
  awayText(k) {
    const a = this.people[this.who(k)]?.away; if (!a) return '';
    const [e, n] = AWAY[a.spot] || ['', ''];
    return a.spot === 'chat' ? `${e} ${nameOf(a.with)}${a.phase === 'back' ? ' 자리에서 돌아오는 중' : '와 수다'}` : `${e} ${n}${a.phase === 'stay' ? (a.spot === 'wc' ? ' 다녀오는 중' : '에서 쉬는 중') : a.phase === 'back' ? '에서 돌아오는 중' : ' 가는 중'}`;
  }
  fromMeeting(k) {
    const p = this.people[k]; if (!p?.atMeet) return;
    // 가던 길 중간이면 지금 위치에서 가장 가까운 지점부터 거꾸로 (회의실까지 갔다 오지 않게)
    const pts = routeTo(k, this.L.meet[k], this.L);
    let near = 0, best = Infinity;
    pts.forEach(([x, y], i) => { const d = Math.hypot(x - p.x, y - p.y); if (d < best) { best = d; near = i; } });
    p.atMeet = false; p.path = [...pts.slice(0, near + 1).reverse(), this.L.seats[k]];
  }
  // 📡 매도 회의: 넷이 회의실로 (on) / 자리로 (off). 매수 회의(토론팀)와 같이 열려도 자리가 겹치지 않음
  sellMeeting(on) {
    if (on && this.reviewOn()) this.reviewEnd(); // 🗣 v220 진짜 회의가 먼저
    for (const k of Object.keys(SELL_MEET)) {
      const p = this.people[k]; if (!p) continue;
      const pts = sellPath(k);
      if (on && !p.atSell) { const back = this.homeward(k); p.atSell = true; const e = back.at(-1); p.path = [...back, ...(e && (e[0] !== pts[0][0] || e[1] !== pts[0][1]) ? [this.L.seats[k].slice()] : []), ...pts]; } // 🚶 산책 중이면 (길이 안 이어지면 자리 거쳐서)
      else if (!on && p.atSell) {
        let near = 0, best = Infinity;
        pts.forEach(([x, y], i) => { const d = Math.hypot(x - p.x, y - p.y); if (d < best) { best = d; near = i; } });
        p.atSell = false; p.path = [...pts.slice(0, near + 1).reverse(), this.L.seats[k]];
      }
    }
  }
  // 회의가 끝나면(분석 한 바퀴 종료) 회의실에 있던 사람은 바로 자리로
  endMeeting() {
    for (const k of Object.keys(this.L.meet)) { const p = this.people[k]; if (p?.atMeet) { p.busy = false; p.busySrc.clear(); this.fromMeeting(k); } } // 🧑‍⚖️ v191 남은 도현 몫도 비움 (안 비우면 다인이 계속 '일하는 중'으로 회의실에 남음)
    if (this.cn) this.cn.until = Math.min(this.cn.until, this.t + 8000); // 🤝 회의 끝 → 표지판·카드도 곧 내림
  }
  // 🤝 v180 합의실: 회의 때 분석 직원 6명 표지판 + 합의 카드 (최대 3분 · 회의가 끝나면 8초 뒤 내림)
  consensus(c) {
    if (!c || !Number.isFinite(+c.ev)) { this.cn = null; return; }
    const g = Array.isArray(c.g) ? c.g : [], dr = Array.isArray(c.dirs) ? c.dirs : [];
    this.cn = { votes: Object.fromEntries(CN_STAFF.map((k, i) => [k, g[i]])), dirs: Object.fromEntries(CN_STAFF.map((k, i) => [k, dr[i]])), k: c.k, n: c.n || 6, ev: c.ev, d: c.d, name: c.name || '', tag: typeof c.tag === 'string' ? c.tag.slice(0, 8) : '', raw: !!c.raw, until: this.t + 180000 };
    this.cnSync();
  }
  // 🤝 v185 합의 한 줄 (HTML · 사무실 맨 아래: 말풍선이 닿지 않는 곳 · 말풍선보다 위) → 누르면 작은 창
  cnSync() {
    const on = !!(this.cn && this.cn.until > this.t);
    if (!on && !this.cnEl) return;
    if (!this.cnEl) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cnline hide';
      b.addEventListener('click', ev => { ev.stopPropagation(); if (this.cnPop) this.cnClose(); else this.cnOpen(); }); // 다시 누르면 닫힘
      this.ov.appendChild(b); this.cnEl = b;
    }
    if (on && this._cnRef !== this.cn) { this._cnRef = this.cn; this.cnEl.textContent = cnLineText(this.cn); this.cnEl.classList.toggle('ok', this.cn.k >= (this.cn.n || 6) / 2); if (this.cnPop) this.cnOpen(); } // 새 합의 → 열린 창도 새 코인으로
    if (on !== this._cnOn) { this._cnOn = on; this.cnEl.classList.toggle('hide', !on); }
    if (!on && this.cnPop) this.cnClose();
  }
  cnOpen() {
    const r = cnPopRows(this.cn); if (!r) return;
    this.cnClose();
    const p = document.createElement('div'); p.className = 'cnpop'; p.setAttribute('role', 'dialog');
    const el = (tag, cls, txt, to = p) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; to.appendChild(e); return e; };
    const hd = el('div', 'cnh'); el('b', '', `🤝 ${r.name}${r.tag ? ` · ${r.tag}` : ''}`, hd);
    const x = el('button', 'cnx', '✕', hd); x.type = 'button'; x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', ev => { ev.stopPropagation(); this.cnClose(); });
    for (const h of r.head) el('div', 'cnm', h);
    const ul = el('div', 'cnrows');
    for (const w of r.rows) { const row = el('div', `cnr ${w.dir > 0 ? 'cn-y' : w.dir < 0 ? 'cn-n' : 'cn-z'}`, null, ul); el('span', 'cnn', w.name, row); el('span', 'cns', w.say, row); el('span', 'cnv', w.v, row); }
    el('div', 'cnf', r.foot);
    p.addEventListener('click', ev => ev.stopPropagation());
    this.ov.appendChild(p); this.cnPop = p;
    // 바깥을 누르면 닫힘 (그 한 번은 사무실 누르기로 안 넘김)
    this._cnOut = ev => { if (this.cnPop && !this.cnPop.contains(ev.target) && ev.target !== this.cnEl) { this.cnClose(); if (this.ov.parentNode?.contains(ev.target)) { ev.stopPropagation(); ev.preventDefault(); } } };
    setTimeout(() => this.cnPop === p && document.addEventListener('click', this._cnOut, true), 0);
  }
  cnClose() {
    if (this._cnOut) { document.removeEventListener('click', this._cnOut, true); this._cnOut = null; }
    if (this.cnPop) { this.cnPop.remove(); this.cnPop = null; }
  }
  setBusy(k, on, workText) {
    const src = k; k = this.who(k);
    const p = this.people[k]; if (!p) return;
    if (on) p.busySrc.add(src); else p.busySrc.delete(src);
    if (!on && p.busySrc.size) return; // 다인이 도현 몫까지 일하는 중이면 하나 끝나도 계속
    if (on && p.atReview) this.reviewLeave(k); // 🗣 v220 일이 오면 그 사람만 복기에서 빠짐
    if (on && !p.busy) p.busyAt = Date.now(); // 🏢 v193 이름표에 일한 시간
    p.busy = on;
    if (on && p.away && !this.L.meet[k]) p.path = [...this.recall(k), this.L.seats[k].slice()]; // 🚶 산책 중에 일이 오면 바로 자리로
    if (on) this.toMeeting(k);
    if (on && workText) this.showBubble(k, workText, 90000, true);
    else if (!on) { const b = this.bubbles[k]; if (b && b.classList.contains('work')) b.classList.remove('show'); if (this._bubQ?.length) this._bubQ = this._bubQ.filter(q => !(q.k === k && q.work)); }
  }
  say(k, text) {
    k = this.who(k);
    const p = this.people[k]; if (!p) return;
    p.last = text; p.talkUntil = this.t + 7000;
    if (p.atMeet) p.meetUntil = this.t + MEET_HOLD;
    try { text = this.bubbleText?.(k, text) || text; } catch { /* 📚 v228.212 원래 글 그대로 */ }
    this.showBubble(k, text, 9000);
  }
  showBubble(k, text, ms, work = false, now = false) {
    k = this.who(k); if (!this.people[k]) return;
    if (now && this._bubQ?.length) this._bubQ = this._bubQ.filter(b => b.k !== k); // 👆 누르면 바로 (기다리던 옛 말은 버림)
    if (!now && !this._bubGo && (this._bubQ?.length || this.r3?.rushing?.())) { // 🏃 그림만 기다림 (같은 사람 옛 말풍선은 버림)
      this._bubQ = [...(this._bubQ || []).filter(b => b.k !== k), { k, text, ms, work, at: Date.now() }];
      this.bubPump(); return;
    }
    let b = this.bubbles[k];
    if (!b) {
      b = document.createElement('div'); b.className = 'bubble'; this.ov.appendChild(b); this.bubbles[k] = b;
      // 🪧 v190 말풍선은 두 줄까지 (…) → 잘린 말풍선을 누르면 먼저 전체 글 · 그다음(또는 안 잘렸으면) 예전처럼 자세히 보기
      b.addEventListener('click', ev => { ev.stopPropagation(); if (this.onBoard && this.boardHit(ev.clientX, ev.clientY)) { this.onBoard(); return; } if (this.onBubble?.(k, b._say)) { b.classList.remove('show'); return; } /* 📚 v228.212 유진 공부 말풍선은 누르면 바로 성적표 */ /* 💬 v226.10 화이트보드 위에 뜬 말풍선은 칠판 누르기를 막지 않음 (칠판이 먼저) */ if (bubbleTap(b, Object.values(this.bubbles))) { this.place(k); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 15000); return; } this.onOpen?.(k); });
    }
    b.classList.toggle('work', work);
    const more = !work && this.hasNote?.(k);
    b.textContent = ''; b.classList.remove('open', 'cut');
    const tx = document.createElement('span'); tx.className = 'bt'; b.appendChild(tx);
    const who = document.createElement('b'); who.className = 'bw'; who.textContent = nameOf(k) + ' '; tx.appendChild(who);
    tx.appendChild(document.createTextNode(text.length > 240 ? text.slice(0, 238) + '…' : text)); // 전체 글 (눌러서 펼침) · 보이는 건 두 줄
    if (work) { const d = document.createElement('i'); d.className = 'dots'; tx.appendChild(d); }
    if (more) { const m = document.createElement('span'); m.className = 'more'; m.textContent = '눌러서 자세히 ▸'; b.appendChild(m); }
    b._say = text; b._at = performance.now();
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    b.classList.toggle('cut', tx.scrollHeight > tx.clientHeight + 1); // 두 줄 넘음
    const open = Object.entries(this.bubbles).filter(([, o]) => o.classList.contains('show')).sort((x, y) => y[1]._at - x[1]._at);
    open.slice(2).forEach(([, o]) => o.classList.remove('show'));
    for (const [, o] of open) o.style.zIndex = o === b ? 3 : 2;
    this.place(k); // 오래된 말풍선은 place 안에서 새 말 자리를 보고 비킴
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms);
  }
  place(k) {
    const b = this.bubbles[k], p = this.people[k]; if (!b || !p) return;
    const box = this.ov.getBoundingClientRect(); if (!box.width) return;
    const bw = b.offsetWidth, bh = b.offsetHeight;
    const a3 = this.r3?.anchor?.(k); // 🏢 3D: 이름표 바로 위
    const ax = a3 ? a3.x : p.x / W * box.width, ay = a3 ? a3.y : (p.y - 54) / H * box.height; // 이름표 위
    const left = Math.min(box.width - bw - 4, Math.max(4, ax - bw / 2));
    const top0 = a3 ? 38 : 4; // 🎨 v194 3D: 위쪽 TRADING FLOOR 표 아래로 (📱 v228.71 표 글자 11px → 38)
    let top = ay - bh - 6 < top0 ? Math.max(top0, ay + 4 + (a3?.h || 0)) : ay - bh - 6, nudged = false; // 📱 v228.71 3D 에서 아래로 가면 자기 이름표(높이 h) 밑으로 (자기 이름을 덮지 않게)
    // 🎨 v194 말풍선 두 개가 겹치면 오래된 쪽을 비켜 놓음 (새 말이 제자리)
    for (const o of Object.values(this.bubbles)) {
      if (o === b || !o.classList.contains('show') || (o._at || 0) < (b._at || 0)) continue;
      const ot = parseFloat(o.style.top) || 0, ol = parseFloat(o.style.left) || 0, oh = o.offsetHeight, ow = o.offsetWidth;
      if (left < ol + ow && ol < left + bw && top < ot + oh && ot < top + bh) {
        const up = ot - bh - 3, dn = ot + oh + 3;
        top = up >= top0 ? up : Math.min(box.height - bh - 2, dn); nudged = true;
      }
    }
    b.style.left = left + 'px'; b.style.top = top + 'px';
    b.style.setProperty('--tail', Math.min(bw - 12, Math.max(8, ax - left)) + 'px');
    b.classList.toggle('below', nudged || ay - bh - 6 < top0);
    // 새 말풍선이 움직이면 오래된 것도 다시 비킴 (오래된 쪽은 다시 부르지 않음)
    for (const [ok, o] of Object.entries(this.bubbles)) if (o !== b && o.classList.contains('show') && (o._at || 0) < (b._at || 0)) this.place(ok);
  }
  // 누른 곳에서 가장 가까운 직원 (머리~이름표까지 넓게 잡음)
  pick(x, y) {
    let best = null, bd = 24;
    for (const [k, p] of Object.entries(this.people)) { const d = Math.hypot(p.x - x, p.y - 26 - y); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  tap(e) {
    const r = this.cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    // 📈 회의실 화이트보드(차트표) → 시완 예측 차트
    if (this.onBoard && inBoard(x, y)) { this.onBoard(); return; }
    const best = this.pick(x, y);
    if (best) this.tapWho(best);
    else if (Math.hypot(this.cat.x - x, this.cat.y - 5 - y) < 12) this.tapCat();
  }
  // 직원을 누름 (픽셀·3D 같은 동작): 말풍선이 떠 있으면 자세히 · 아니면 최근 말
  tapWho(best) {
    if (!this.people[best]) return;
    const b = this.bubbles[best];
    if (b && b.classList.contains('show') && !b.classList.contains('work') && this.hasNote?.(best)) this.onOpen?.(best);
    else this.showBubble(best, this.people[best].last || `${roleOf(best)} 담당입니다. 대기 중이에요.`, 6000, false, true);
  }
  tapCat() { this.cat.sit = 3000; this.fx.burst(this.cat.x, this.cat.y - 12, 'buy', this.cat.y); }
  clearBubbles() { this._bubQ = []; for (const b of Object.values(this.bubbles)) b.classList.remove('show'); }
  // 🏃 기다리던 말풍선: 뛰던 사람이 앉거나 2초가 지나면 순서대로 보임
  bubPump() {
    if (this._bubT) return;
    const go = () => {
      this._bubT = 0;
      const q = this._bubQ || [], r = !!this.r3?.rushing?.(), now = Date.now();
      while (q.length && !bubbleHold(r, now - q[0].at)) { const b = q.shift(); this._bubGo = true; try { this.showBubble(b.k, b.text, b.ms, b.work); } finally { this._bubGo = false; } }
      if (q.length) this._bubT = setTimeout(go, 100);
    };
    this._bubT = setTimeout(go, 100);
  }
  setLevels(l) { this.lv = Object.fromEntries(Object.entries(l || {}).map(([k, x]) => [k, x.lv])); }
  // 직원 상태 (이름표 점 색·직원 카드에 씀)
  lightOf(k) { return k === 'DESK' ? this.deskLight || '' : k === 'WATCH' ? this.watchLight || '' : ''; } // 🟢 v224 유진 · 📡 v226.30 지훈 작동 불빛 ('g'|'y'|'r'|'')
  status(k) {
    const p = this.people[this.who(k)]; if (!p) return 'idle';
    if (p.path.length) return 'walk';
    if (p.busy) return 'work';
    if (p.atMeet || p.atSell || p.atReview || p.talkUntil > this.t) return 'talk';
    return 'idle';
  }
  burst(kind) {
    const who = (kind === 'lose' || kind === 'buy' ? this.people[this.who('BLITZ')] : null) || this.people.ACE; // 📝 v229 성안이 없으면 다인 (없으면 승우)
    if (who) this.fx.burst(who.x, who.y - 36, kind);
  }
  alert(ms = 60000) { this.alertUntil = this.t + ms; }
  toss(from, to, perEach = 2) {
    from = this.who(from);
    const a = this.people[from]; if (!a) return;
    let i = 0;
    for (const k of [...new Set([].concat(to).map(x => this.who(x)))]) {
      const b = this.people[k]; if (!b || k === from) continue;
      for (let j = 0; j < perEach; j++, i++) this.papers.throw([a.x, a.y - 24], () => [b.x, b.y - 22], i * 140);
    }
    if (i) { a.talkUntil = this.t + 1200; this.onToss?.(i); }
  }
  // 분석가들이 토론팀에게 서류를 모음 → 토론팀은 회의실로 출발
  // 📄 v226.18 영향 큰 분석 직원 1~2명이 보고서를 들고 회의실로 (inf: 회의 계산표 한 줄 · 그림만)
  carry(inf, o = {}) { return carryMeet(this, inf, { route: reviewRoute, ...o }); }
  // 📚 v228.41 복기 결과 → 화이트보드 쪽지 (✅ 더한 수칙 · 🗑 내린 수칙) · ✅ 받은 직원은 메모를 받으러 왔다가 들고 자리로 (같은 말이 또 오면 쪽지만)
  reviewBoard(notes, src = '') {
    const h = src ? rvHash(src) : '', again = !!h && this.rvBoard?.src === h;
    this.rvBoard = { at: again ? this.rvBoard.at : Date.now(), src: h, notes: (notes || []).slice(0, 6) };
    rvSave(this.rvBoard);
    return again ? [] : memoStart(this, this.rvBoard.notes);
  }
  // 📡 매도 회의 코인 (info: { name, entry, px, get() → 지금 값 } 또는 그걸 돌려주는 함수 · null 이면 내림) · 가격은 2초에 한 번 (바뀌면 점 추가)
  //  함수면 2초마다 다시 불러 코인이 바뀌면 (겹친 회의 중 하나가 끝남) 이름·산 값·가격 선을 새로
  sellBoard(info) {
    if (!info) { this.sellBd = null; return; }
    const src = typeof info === 'function' ? info : null;
    this.sellBd = { name: '', entry: 0, pts: [], get: null, src, last: this.t };
    sellSet(this.sellBd, src ? (() => { try { return src(); } catch { return null; } })() : info);
  }
  gather(froms, to, perEach = 1) {
    for (const k of new Set([].concat(to).map(x => this.who(x)))) this.toMeeting(k);
    froms.forEach((f, n) => setTimeout(() => this.toss(f, to, perEach), n * 220));
  }
  step(dt) {
    this.wanderTick(dt); carryStep(this); memoStep(this); sellTick(this);
    for (const [k, p] of Object.entries(this.people)) {
      if (p.atMeet && !p.busy && !p.path.length && this.t > p.meetUntil) this.fromMeeting(k);
      let move = dt * 0.06;
      while (p.path.length && move > 0) {
        const [tx, ty] = p.path[0], dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
        if (d <= move) { p.x = tx; p.y = ty; move -= d; p.path.shift(); }
        else { p.x += dx / d * move; p.y += dy / d * move; p.dir = dx; move = 0; }
      }
      p.walking = p.path.length > 0;
    }
    for (const [k, b] of Object.entries(this.bubbles)) if (b.classList.contains('show') && this.people[k].walking) this.place(k);
    this.cat.step(dt); this.fx.step(dt); this.papers.step(dt);
  }
  draw() {
    const c = this.ctx, t = this.t;
    const hour = new Date(t0kst()).getUTCHours();
    if (hour !== this.bgHour) {
      const b = this.bg.getContext('2d'); b.setTransform(S, 0, 0, S, 0, 0); b.imageSmoothingEnabled = false;
      background(b, hour); this.bgHour = hour;
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    c.drawImage(this.bg, 0, 0);
    c.setTransform(S, 0, 0, S, 0, 0);
    // 서버 불빛 (시뮬 중이면 빠르게)
    const fast = this.people.SIM.busy ? 120 : 600;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
      const sx = 8 + i * 18, on = ((t / fast + i * 3 + j * 5) | 0) % 4;
      R(c, on ? (j % 3 ? '#4fd37e' : '#ffb020') : '#2d313d', sx + 11, 33 + j * 5, 1, 1);
      R(c, (j + i) % 2 ? '#40e0d0' : '#4fd37e', sx + 2, 33 + j * 5, 1, 1);
    }
    // 전광판 (흐르는 글자)
    c.save(); c.beginPath(); c.rect(110, 5, 146, 12); c.clip();
    c.font = `8px ${FONT}`; c.textBaseline = 'middle'; c.fillStyle = '#ffb020';
    const s = this.ticker || 'PIXEL TRADING · BITHUMB KRW', tw = c.measureText(s).width + 40, off = (t / 40) % tw;
    c.fillText(s, 256 - off, 11.5); c.fillText(s, 256 - off + tw, 11.5);
    c.restore();
    // 시계 (한국 시간)
    const d = new Date(t0kst()), hh = d.getUTCHours() % 12 + d.getUTCMinutes() / 60, mm = d.getUTCMinutes();
    c.beginPath(); c.fillStyle = OL; c.arc(80, 12, 7, 0, 7); c.fill(); c.beginPath(); c.fillStyle = '#fffdf2'; c.arc(80, 12, 6, 0, 7); c.fill();
    c.strokeStyle = OL; c.lineWidth = 1;
    for (const [len, ang] of [[3.2, hh / 12], [5, mm / 60]]) { c.beginPath(); c.moveTo(80, 12); c.lineTo(80 + Math.sin(ang * 2 * Math.PI) * len, 12 - Math.cos(ang * 2 * Math.PI) * len); c.stroke(); }

    // 깊이 순서대로 그림: 사람 → 앞에 놓인 책상·테이블이 아랫몸을 가림
    const items = [{ y: 100, draw: () => meetTable(c) }];
    for (const [k, p] of Object.entries(this.people)) {
      const [sx, sy] = this.L.seats[k], home = !p.atMeet && !p.atSell && !p.atReview && !p.walking && p.x === sx && p.y === sy;
      items.push({ y: sy + 4.5, draw: () => desk(c, sx, sy + 4, { ...(this.L.desk[k] || {}), busy: p.busy && home, sig: k === 'DESK' && Date.now() - (this.deskSig || 0) < 4000 }, t) });
      if (!p.hidden) items.push({ y: p.y, draw: () => { // 🚶 화장실 안이면 안 보임 (이름표는 문 앞에)
        const blink = ((t + p.blinkAt) % 4200) < 140;
        const frame = { blink, talk: p.talkUntil > t && ((t / 160) | 0) % 2, walk: p.walking ? 1 + (((t / 130) | 0) % 2) : 0, type: p.busy && home ? 1 + (((t / 110) | 0) % 2) : 0, bob: !p.walking && ((t / 900 + p.blinkAt) | 0) % 2 };
        const dark = { ...p.a, ...DARK };
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawChar(c, dark, p.x + ox, p.y + oy, frame);
        drawChar(c, p.a, p.x, p.y, frame);
      } });
    }
    items.push({ y: this.cat.y, draw: () => this.cat.draw(c, t) });
    items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
    this.tags(c, t);
    if (this.cn && this.cn.until > t) drawConsensus(c, this.cn, Object.fromEntries(CN_STAFF.map(k => [k, SEATS[k]]))); // 🤝 v180 (v185: 발밑 작은 점 · 🪧 v190: 책상 옆 숫자 팻말 · 분석 직원은 자리에 있음)
    this.cnSync();
    this.papers.draw(c); carryDraw(this, c);
    this.fx.draw(c);
    if (sky(hour)[2]) { c.fillStyle = 'rgba(20,20,60,.12)'; c.fillRect(0, 24, W, H - 24); }
  }
  // 이름표: 상태 점 · 한국 이름 · 직급 별, 아래에 작게 직책
  tags(c, t) {
    c.textBaseline = 'middle';
    for (const [k, p] of Object.entries(this.people)) {
      const name = nameOf(k), role = p.carry?.ph === 'go' ? carryTag(k) : roleOf(k), lv = this.lv[k] || 0, stars = Math.max(0, lv - 1);
      c.font = `8px ${FONT}`; const nw = c.measureText(name).width;
      c.font = `6px ${FONT}`; const rw = c.measureText(role).width, stw = stars ? c.measureText('★'.repeat(stars)).width + 2 : 0;
      const w = Math.ceil(Math.max(nw + 11 + stw, rw + 6)), bx = tagX(p.x, w), by = Math.round(p.y - (p.hidden ? 28 : 52)); // 🚶 화장실 안이면 이름표만 문 옆에
      const gold = k === 'ACE';
      R(c, OL, bx - 1, by - 1, w + 2, 19); R(c, gold ? '#ffd84a' : lv >= 4 ? '#fff0c0' : '#fffdf6', bx, by, w, 17); R(c, 'rgba(0,0,0,.18)', bx, by + 17, w, 1);
      R(c, STATUS[this.status(k)], bx + 3, by + 3, 4, 4);
      c.fillStyle = OL; c.font = `8px ${FONT}`; c.fillText(name, bx + 9, by + 5.5);
      if (stars) { c.fillStyle = '#e8a010'; c.font = `6px ${FONT}`; c.fillText('★'.repeat(stars), bx + 11 + nw, by + 5.5); }
      c.fillStyle = '#6a6070'; c.font = `6px ${FONT}`; c.fillText(role, bx + (w - rw) / 2, by + 13);
      if (lv >= 5) { const hx = Math.round(p.x) - 5, hy = by - 6; R(c, '#ffd23f', hx, hy + 2, 10, 3); R(c, '#ffd23f', hx, hy, 2, 2); R(c, '#ffd23f', hx + 4, hy - 1, 2, 3); R(c, '#ffd23f', hx + 8, hy, 2, 2); R(c, '#e8402a', hx + 4, hy + 3, 2, 1); }
      if (p.away) { c.font = '8px sans-serif'; c.fillText(AWAY[p.away.spot]?.[0] || '', bx + w + 2, by + 6); } // 🚶 어디 갔는지
      { const lt = DK_LT[this.lightOf(k)]; if (lt) { R(c, OL, bx + w + 1, by - 6, 7, 7); R(c, lt, bx + w + 2, by - 5, 5, 5); } } // 🟢 v224 유진 · 📡 v226.30 지훈 작동 불빛 (이름표 옆 작은 점)
      if (k === 'ACE' && this.alertUntil > t && ((t / 250) | 0) % 2) { R(c, '#ff5a6e', bx + w + 3, by, 4, 10); R(c, '#ff5a6e', bx + w + 3, by + 12, 4, 3); }
    }
  }
}
