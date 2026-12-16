// 픽셀 사무실: 캔버스에 직접 그리는 직원·책상·고양이·낮밤. 그림은 모두 이 파일의 코드로 만든 오리지널입니다.
import { text3, width3 } from './font3x5.js';

export const W = 256, H = 312;
const SC = 2; // 캐릭터 픽셀 배율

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
  }
  return r;
}

export const AGENTS = {
  NOVA: { kind: 'bun', hair: '#e0c068', skin: '#f2c9a0', shirt: '#e8b830', acc: '#fff3c4', pants: '#4b3a2a', label: 'NOVA', role: '뉴스' },
  TARO: { kind: 'glasses', hair: '#2a2a3a', skin: '#f0c8a0', shirt: '#3d6fd8', acc: '#9bd1ff', pants: '#2b2b40', glass: '#1d2540', label: 'TARO', role: '차트' },
  DIANA: { kind: 'long', hair: '#8a3a5a', skin: '#f5d0b0', shirt: '#c8436a', acc: '#ffd0e0', pants: '#3a2030', label: 'DIANA', role: '수급' },
  VIBE: { kind: 'phones', hair: '#6b3fb0', skin: '#e8c09a', shirt: '#7a4fc8', acc: '#40e0d0', pants: '#2b2040', label: 'VIBE', role: '심리' },
  BULL: { kind: 'horns', hair: '#5a2a1a', skin: '#e8b890', shirt: '#d63a3a', acc: '#ffd23f', pants: '#3a1a1a', horn: '#f4ead0', label: 'BULL', role: '강세' },
  BEAR: { kind: 'ears', hair: '#6a4428', skin: '#e0b088', shirt: '#2f6fd6', acc: '#c9e2ff', pants: '#1a2440', horn: '#6a4428', label: 'BEAR', role: '약세' },
  ZEN: { kind: 'bald', hair: '#c89870', skin: '#eac4a0', shirt: '#3a9a6a', acc: '#e8f5c8', pants: '#24402e', label: 'ZEN', role: '판정' },
  BLITZ: { kind: 'cap', hair: '#40c0e8', skin: '#f0c8a0', shirt: '#2a6ae0', acc: '#ffd23f', pants: '#20304a', label: 'BLITZ', role: '트레이더' },
  GUARD: { kind: 'glasses', hair: '#a8a8b8', skin: '#e8c0a0', shirt: '#5a6070', acc: '#e0e0e8', pants: '#30343e', glass: '#202020', label: 'GUARD', role: '리스크' },
  LEVI: { kind: 'cap', hair: '#1e8a7a', skin: '#eec49c', shirt: '#e87a2a', acc: '#ffe08a', pants: '#3a2a20', label: 'LEVI', role: '파생' },
  SIM: { kind: 'glasses', hair: '#4fd37e', skin: '#f0c8a0', shirt: '#eef2f8', acc: '#4fd37e', pants: '#2a3a4a', glass: '#1d2540', label: 'SIM', role: '시뮬' },
  ACE: { kind: 'shades', hair: '#f0d040', skin: '#f0c8a0', shirt: '#22242c', acc: '#e8b830', pants: '#15161c', glass: '#0a0a10', label: 'ACE', role: '최종' },
  CEO: { kind: 'base', hair: '#18181e', skin: '#f2caa4', shirt: '#1c2238', acc: '#d02a3a', pants: '#12141e', label: '', role: '대표님' },
};

// 자리 (발 위치). seat: 평소 자리, meet: 토론 자리
const SEATS = {
  NOVA: [26, 112], TARO: [77, 112], DIANA: [128, 112], VIBE: [179, 112], LEVI: [230, 112],
  BULL: [30, 196], BEAR: [226, 196], ZEN: [128, 168], SIM: [226, 150],
  BLITZ: [36, 276], GUARD: [98, 276], ACE: [168, 270], CEO: [228, 280],
};
const MEET = { BULL: [98, 206], BEAR: [158, 206] };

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

// ── 사무실 가구
function desk(ctx, x, y, busy, t, kind = 'mon') {
  // y = 캐릭터 발 위치. 책상이 허리 아래를 가립니다.
  const top = y - 12;
  ctx.fillStyle = '#4a2c18'; ctx.fillRect(x - 22, top + 4, 44, 12);
  ctx.fillStyle = '#6b4226'; ctx.fillRect(x - 22, top, 44, 5);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(x - 22, top, 44, 1);
  ctx.fillStyle = '#3a2214'; ctx.fillRect(x - 22, top + 15, 44, 1);
  ctx.fillStyle = '#5a3820'; ctx.fillRect(x - 18, top + 7, 10, 6); ctx.fillRect(x + 8, top + 7, 10, 6);
  ctx.fillStyle = '#c8a070'; ctx.fillRect(x - 14, top + 9, 2, 1); ctx.fillRect(x + 12, top + 9, 2, 1);
  if (kind === 'none') return;
  // 노트북·모니터 (뒷면이 보이고, 화면 빛이 얼굴을 비춤)
  const mons = kind === 'triple' ? [-14, 0, 14] : [0];
  for (const dx of mons) {
    const mx = x + dx - 6, my = top - 7;
    ctx.fillStyle = '#20202c'; ctx.fillRect(mx, my, 12, 8);
    ctx.fillStyle = busy ? (((t / 200 + dx) | 0) % 2 ? '#4fd37e' : '#3ab86a') : '#2e9d57';
    ctx.fillRect(mx + 1, my + 1, 10, 1);
    ctx.fillStyle = '#2a2a38'; ctx.fillRect(mx + 4, my + 8, 4, 1);
    if (busy) { ctx.fillStyle = 'rgba(120,255,170,.18)'; ctx.fillRect(mx - 2, my - 10, 16, 10); }
  }
  // 커피잔
  ctx.fillStyle = '#f4ead0'; ctx.fillRect(x + 15, top - 4, 4, 4); ctx.fillStyle = '#6a3a20'; ctx.fillRect(x + 16, top - 4, 2, 1);
}
function plant(ctx, x, y) {
  ctx.fillStyle = '#8a4a2a'; ctx.fillRect(x - 4, y - 6, 8, 6);
  ctx.fillStyle = '#6a3a20'; ctx.fillRect(x - 4, y - 6, 8, 1);
  ctx.fillStyle = '#2e8a4a'; [[-5, -12], [-2, -16], [1, -13], [3, -17], [-1, -20], [4, -10], [-6, -9]].forEach(([a, b]) => ctx.fillRect(x + a, y + b, 3, 4));
  ctx.fillStyle = '#4fbf6a'; [[-3, -15], [2, -18], [0, -11]].forEach(([a, b]) => ctx.fillRect(x + a, y + b, 2, 2));
}
function cooler(ctx, x, y) {
  ctx.fillStyle = '#e8e8f0'; ctx.fillRect(x - 4, y - 14, 8, 14);
  ctx.fillStyle = '#7ac8f0'; ctx.fillRect(x - 3, y - 22, 6, 8);
  ctx.fillStyle = '#b0e0ff'; ctx.fillRect(x - 2, y - 21, 2, 6);
  ctx.fillStyle = '#d03a3a'; ctx.fillRect(x - 2, y - 9, 1, 2); ctx.fillStyle = '#3a6ad0'; ctx.fillRect(x + 1, y - 9, 1, 2);
}
function trophy(ctx, x, y, t) {
  ctx.fillStyle = '#e8b830'; ctx.fillRect(x - 3, y - 8, 7, 4); ctx.fillRect(x - 1, y - 4, 3, 2); ctx.fillRect(x - 2, y - 2, 5, 2);
  ctx.fillStyle = '#fff3a0'; if (((t / 400) | 0) % 6 === 0) ctx.fillRect(x - 2, y - 7, 1, 1);
}
function books(ctx, x, y) { ['#3a8a5a', '#2a6a4a', '#4aa06a'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x, y - 3 - i * 3, 14, 3); }); }
function rug(ctx, x, y, w, h) {
  ctx.fillStyle = '#7a1e2a'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#a83242'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = '#e8b830'; for (let i = x + 4; i < x + w - 4; i += 6) { ctx.fillRect(i, y + 3, 2, 1); ctx.fillRect(i, y + h - 4, 2, 1); }
}
function meetTable(ctx) {
  ctx.fillStyle = '#3a2214'; ctx.fillRect(112, 214, 4, 8); ctx.fillRect(140, 214, 4, 8);
  ctx.fillStyle = '#7a5030'; ctx.fillRect(106, 196, 44, 18);
  ctx.fillStyle = '#946038'; ctx.fillRect(106, 196, 44, 3);
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(106, 212, 44, 2);
  ctx.fillStyle = '#f4ead0'; ctx.fillRect(114, 201, 9, 7); ctx.fillRect(133, 200, 8, 8);
  ctx.fillStyle = '#c8b890'; ctx.fillRect(115, 203, 7, 1); ctx.fillRect(115, 205, 5, 1); ctx.fillRect(134, 202, 6, 1);
  ctx.fillStyle = '#d63a3a'; ctx.fillRect(126, 199, 3, 3);
}

// ── 하늘·벽
function sky(hour) {
  if (hour >= 7 && hour < 17) return ['#6ab8f0', '#a8dcff', false];
  if (hour >= 17 && hour < 19) return ['#f08a4a', '#ffc87a', false];
  if (hour >= 5 && hour < 7) return ['#8a7ac8', '#f0a8a0', false];
  return ['#0c1030', '#1c2458', true];
}
function wall(ctx, t, hour, tickerText) {
  ctx.fillStyle = '#2e2440'; ctx.fillRect(0, 0, W, 50);
  ctx.fillStyle = '#3a2e52'; for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, 48);
  ctx.fillStyle = '#1e1830'; ctx.fillRect(0, 46, W, 4);
  // 창문 두 개
  const [top, bot, night] = sky(hour);
  for (const wx of [8, 196]) {
    ctx.fillStyle = '#1a1424'; ctx.fillRect(wx - 1, 7, 54, 32);
    const g = ctx.createLinearGradient(0, 8, 0, 38); g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(wx, 8, 52, 30);
    if (night) { ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) if (((t / 700 + i) | 0) % 5) ctx.fillRect(wx + (i * 13 + 5) % 50, 10 + (i * 7) % 12, 1, 1); ctx.fillStyle = '#f4ead0'; ctx.fillRect(wx + 40, 11, 5, 5); ctx.fillStyle = g; }
    // 도시
    const bs = [[0, 14], [7, 20], [13, 10], [20, 24], [28, 16], [34, 22], [42, 12], [47, 18]];
    for (const [bx, bh] of bs) {
      ctx.fillStyle = night ? '#1a1a3a' : '#5a6a8a'; ctx.fillRect(wx + bx, 38 - bh, 6, bh);
      if (night) { ctx.fillStyle = '#f2c744'; for (let yy = 38 - bh + 2; yy < 36; yy += 4) if ((bx + yy) % 3) ctx.fillRect(wx + bx + 2, yy, 1, 1); }
    }
    ctx.fillStyle = '#4a3a2a'; ctx.fillRect(wx + 25, 8, 2, 30); ctx.fillRect(wx, 22, 52, 1);
    ctx.fillStyle = '#5a4632'; ctx.fillRect(wx - 2, 38, 56, 3);
  }
  // 전광판
  ctx.fillStyle = '#0a0a0e'; ctx.fillRect(68, 8, 120, 15);
  ctx.fillStyle = '#26201a'; ctx.fillRect(66, 6, 124, 2); ctx.fillRect(66, 23, 124, 2);
  ctx.save(); ctx.beginPath(); ctx.rect(70, 9, 116, 13); ctx.clip();
  const s = tickerText || 'PIXEL TRADING FIRM';
  const tw = width3(s, 2) + 40; const off = (t / 40) % tw;
  text3(ctx, s, 186 - off, 11, '#ffb020', 2); text3(ctx, s, 186 - off + tw, 11, '#ffb020', 2);
  ctx.restore();
  // 시계
  const d = new Date(t0kst());
  const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  ctx.fillStyle = '#f4ead0'; ctx.fillRect(108, 28, 40, 12); ctx.fillStyle = '#1a1424'; ctx.fillRect(109, 29, 38, 10);
  text3(ctx, hm, 110, 31, ((t / 500) | 0) % 2 ? '#4fd37e' : '#4fd37e', 2);
  if (((t / 500) | 0) % 2) { ctx.fillStyle = '#1a1424'; ctx.fillRect(126, 31, 4, 10); }
}
const t0kst = () => Date.now() + 9 * 3600e3;

function floor(ctx) {
  for (let y = 50; y < H; y += 6) {
    ctx.fillStyle = (y / 6) % 2 ? '#c09060' : '#b48454'; ctx.fillRect(0, y, W, 6);
    ctx.fillStyle = '#9a6e44'; ctx.fillRect(0, y + 5, W, 1);
    const off = ((y * 7) % 40);
    for (let x = off; x < W; x += 40) ctx.fillRect(x, y, 1, 5);
  }
  // 구역 표시 (바닥 매트)
  ctx.fillStyle = 'rgba(60,40,80,.12)'; ctx.fillRect(4, 76, 248, 50);
  rug(ctx, 134, 226, 122, 86);
}

// ── 고양이
class Cat {
  constructor() { this.x = 70; this.y = 150; this.tx = 70; this.ty = 150; this.sit = 0; }
  step(dt) {
    if (this.sit > 0) { this.sit -= dt; return; }
    const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
    if (d < 1) { this.sit = 2000 + Math.random() * 6000; this.tx = 12 + Math.random() * 232; this.ty = 132 + Math.random() * 40 + (Math.random() < .4 ? 70 : 0); return; }
    this.x += dx / d * dt * 0.012; this.y += dy / d * dt * 0.012; this.dir = dx > 0 ? 1 : -1;
  }
  draw(ctx, t) {
    const x = Math.round(this.x), y = Math.round(this.y), f = this.dir || 1;
    const walking = this.sit <= 0;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x - 4, y, 9, 1);
    ctx.fillStyle = '#f0a040';
    ctx.fillRect(x - 4, y - 4, 8, 3); // 몸
    ctx.fillRect(x + (f > 0 ? 3 : -6), y - 7, 4, 4); // 머리
    ctx.fillRect(x + (f > 0 ? 3 : -6), y - 8, 1, 1); ctx.fillRect(x + (f > 0 ? 6 : -3), y - 8, 1, 1); // 귀
    ctx.fillStyle = '#c87020'; ctx.fillRect(x - 2, y - 4, 1, 3); ctx.fillRect(x + 1, y - 4, 1, 3);
    const tail = ((t / 300) | 0) % 2;
    ctx.fillStyle = '#f0a040'; ctx.fillRect(x + (f > 0 ? -5 : 4), y - 6 - tail, 1, 3);
    const leg = walking && ((t / 150) | 0) % 2;
    ctx.fillRect(x - 3 + leg, y - 1, 1, 1); ctx.fillRect(x + 2 - leg, y - 1, 1, 1);
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x + (f > 0 ? 5 : -5), y - 6, 1, 1);
  }
}

// ── 이펙트
class Particles {
  constructor() { this.list = []; }
  burst(x, y, kind) {
    const colors = kind === 'lose' ? ['#5c9bff', '#8ab8ff'] : kind === 'buy' ? ['#ffd23f', '#e8b830', '#fff3a0'] : ['#ff5a6e', '#4fd37e', '#ffd23f', '#5c9bff', '#c878ff'];
    for (let i = 0; i < (kind === 'lose' ? 30 : 40); i++) this.list.push({
      x: x + (Math.random() - .5) * (kind === 'lose' ? 24 : 6), y: kind === 'lose' ? y - 30 : y,
      vx: kind === 'lose' ? 0 : (Math.random() - .5) * .12, vy: kind === 'lose' ? .05 + Math.random() * .04 : -.08 - Math.random() * .1,
      life: 1200 + Math.random() * 800, c: colors[i % colors.length], g: kind === 'lose' ? 0 : .00018,
    });
  }
  step(dt) { for (const p of this.list) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt; } this.list = this.list.filter(p => p.life > 0); }
  draw(ctx) { for (const p of this.list) { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, p.g ? 1 : 2); } }
}

// ── 서류 던지기: 한 직원이 다른 직원들에게 종이를 포물선으로 날림 (받는 사람이 움직여도 따라감)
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

export class Office {
  constructor(canvas, overlay) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.ov = overlay;
    canvas.width = W; canvas.height = H;
    this.people = {};
    for (const [k, a] of Object.entries(AGENTS)) {
      const [x, y] = SEATS[k];
      this.people[k] = { a, x, y, tx: x, ty: y, busy: false, talkUntil: 0, last: '', blinkAt: Math.random() * 4000 };
    }
    this.cat = new Cat(); this.fx = new Particles(); this.papers = new Papers();
    this.ticker = ''; this.alertUntil = 0; this.t = 0; this.prev = performance.now();
    this.bubbles = {}; this.lv = {};
    canvas.addEventListener('click', e => this.tap(e));
    const loop = now => {
      const dt = Math.min(200, now - this.prev);
      if (dt >= 66) { this.prev = now; this.t += dt; this.step(dt); this.draw(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    this.zoneLabels();
  }
  zoneLabels() {
    const L = [['◆ 애널리스트 팀 ◆', 50, 62], ['◆ 토론 테이블 ◆', 50, 231], ['◆ 트레이딩·리스크 ◆', 26, 303], ['◆ 대표실 ◆', 76, 303]];
    for (const [t, x, y] of L) { const d = document.createElement('div'); d.className = 'zone'; d.textContent = t; d.style.left = x + '%'; d.style.top = (y / H * 100) + '%'; this.ov.appendChild(d); }
  }
  setBusy(k, on, workText) {
    const p = this.people[k]; if (!p) return;
    p.busy = on;
    if (on && workText) this.showBubble(k, workText, 90000, true);
    else if (!on) { const b = this.bubbles[k]; if (b && b.classList.contains('work')) b.classList.remove('show'); }
    if (MEET[k]) { const [x, y] = on ? MEET[k] : SEATS[k]; p.tx = x; p.ty = y; }
  }
  say(k, text) {
    const p = this.people[k]; if (!p) return;
    p.last = text; p.talkUntil = this.t + 7000;
    this.showBubble(k, text, 9000);
  }
  // hasNote(k): 이 직원의 조사 노트가 있으면 말풍선에 '눌러서 보기' 표시
  showBubble(k, text, ms, work = false) {
    let b = this.bubbles[k];
    if (!b) {
      b = document.createElement('div'); b.className = 'bubble'; this.ov.appendChild(b); this.bubbles[k] = b;
      b.addEventListener('click', ev => { ev.stopPropagation(); this.onOpen?.(k); });
    }
    b.classList.toggle('work', work);
    const more = !work && this.hasNote?.(k);
    b.textContent = text.length > 64 ? text.slice(0, 62) + '…' : text;
    if (work) { const d = document.createElement('i'); d.className = 'dots'; b.appendChild(d); }
    if (more) { const m = document.createElement('span'); m.className = 'more'; m.textContent = '눌러서 자세히 ▸'; b.appendChild(m); }
    b._at = performance.now();
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    // 동시에 2개까지만
    const open = Object.entries(this.bubbles).filter(([, o]) => o.classList.contains('show')).sort((x, y) => y[1]._at - x[1]._at);
    open.slice(2).forEach(([, o]) => o.classList.remove('show'));
    for (const [, o] of open) o.style.zIndex = o === b ? 3 : 2;
    this.place(k);
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms);
  }
  place(k) {
    const b = this.bubbles[k], p = this.people[k]; if (!b) return;
    const box = this.ov.getBoundingClientRect(); if (!box.width) return;
    const bw = b.offsetWidth, bh = b.offsetHeight;
    const ax = p.x / W * box.width, ay = (p.y - 36) / H * box.height;
    const left = Math.min(box.width - bw - 4, Math.max(4, ax - bw / 2));
    const top = Math.max(4, ay - bh - 6);
    b.style.left = left + 'px'; b.style.top = top + 'px';
    b.style.setProperty('--tail', Math.min(bw - 12, Math.max(8, ax - left)) + 'px');
    b.classList.toggle('below', ay - bh - 6 < 4);
  }
  tap(e) {
    const r = this.cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    let best = null, bd = 22;
    for (const [k, p] of Object.entries(this.people)) { const d = Math.hypot(p.x - x, p.y - 18 - y); if (d < bd) { bd = d; best = k; } }
    if (best) {
      const b = this.bubbles[best];
      if (b && b.classList.contains('show') && !b.classList.contains('work') && this.hasNote?.(best)) this.onOpen?.(best);
      else this.showBubble(best, this.people[best].last || `${AGENTS[best].role} 담당입니다. 대기 중이에요.`, 6000);
    }
    else if (Math.hypot(this.cat.x - x, this.cat.y - 4 - y) < 10) { this.cat.sit = 3000; this.fx.burst(this.cat.x, this.cat.y - 10, 'buy'); }
  }
  clearBubbles() { for (const b of Object.values(this.bubbles)) b.classList.remove('show'); }
  setLevels(l) { this.lv = Object.fromEntries(Object.entries(l || {}).map(([k, x]) => [k, x.lv])); }
  burst(kind) {
    const who = kind === 'lose' ? this.people.BLITZ : kind === 'buy' ? this.people.BLITZ : this.people.CEO;
    this.fx.burst(who.x, who.y - 36, kind);
  }
  alert(ms = 60000) { this.alertUntil = this.t + ms; }
  // from 직원이 to 직원들에게 서류를 날림 (한 사람당 perEach 장, 조금씩 시간차)
  toss(from, to, perEach = 2) {
    const a = this.people[from]; if (!a) return;
    let i = 0;
    for (const k of [].concat(to)) {
      const b = this.people[k]; if (!b || k === from) continue;
      for (let j = 0; j < perEach; j++, i++) this.papers.throw([a.x, a.y - 24], () => [b.x, b.y - 22], i * 140);
    }
    if (i) { a.talkUntil = this.t + 1200; this.onToss?.(i); }
  }
  // 여러 직원이 한 곳(들)으로 서류를 모음
  gather(froms, to, perEach = 1) { froms.forEach((f, n) => setTimeout(() => this.toss(f, to, perEach), n * 220)); }
  step(dt) {
    for (const p of Object.values(this.people)) {
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      if (d > 0.5) { const v = Math.min(d, dt * 0.03); p.x += dx / d * v; p.y += dy / d * v; p.walking = true; } else { p.x = p.tx; p.y = p.ty; p.walking = false; }
    }
    for (const [k, b] of Object.entries(this.bubbles)) if (b.classList.contains('show') && this.people[k].walking) this.place(k);
    this.cat.step(dt); this.fx.step(dt); this.papers.step(dt);
  }
  draw() {
    const c = this.ctx, t = this.t;
    const hour = new Date(t0kst()).getUTCHours();
    c.imageSmoothingEnabled = false;
    wall(c, t, hour, this.ticker);
    floor(c);
    // 장식
     cooler(c, 196, 160); plant(c, 8, 238); plant(c, 128, 298); plant(c, 248, 162);
    meetTable(c);
    // 깊이 순서대로: 사람 → 앞에 책상
    const deskOf = { SIM: 'triple', NOVA: 'mon', TARO: 'mon', DIANA: 'mon', VIBE: 'mon', LEVI: 'mon', ZEN: 'mon', BLITZ: 'triple', GUARD: 'mon', ACE: 'mon', CEO: 'mon', BULL: 'mon', BEAR: 'mon' };
    const items = [];
    for (const [k, p] of Object.entries(this.people)) {
      const [sx, sy] = SEATS[k];
      items.push({ y: sy + 0.5 + (MEET[k] ? 0 : 0), draw: () => { desk(c, sx, sy, p.busy && !MEET[k], t, k === 'CEO' ? 'none' : deskOf[k]); if (k === 'CEO') { c.fillStyle = '#2a1810'; c.fillRect(sx - 26, sy - 14, 52, 4); c.fillStyle = '#4a2c18'; c.fillRect(sx - 26, sy - 10, 52, 16); c.fillStyle = '#6b4226'; c.fillRect(sx - 26, sy - 14, 52, 1); c.fillStyle = '#e8b830'; c.fillRect(sx - 9, sy - 5, 19, 7); text3(c, 'CEO', sx - 5, sy - 4, '#1a1420'); trophy(c, sx + 20, sy - 14, t); books(c, sx - 25, sy - 14); } } });
      items.push({ y: p.y, draw: () => {
        const talking = p.talkUntil > t;
        const blink = ((t + p.blinkAt) % 4200) < 140;
        const frame = { blink, talk: talking && ((t / 160) | 0) % 2, walk: p.walking ? 1 + (((t / 130) | 0) % 2) : 0, type: p.busy && !p.walking && !MEET[k] ? 1 + (((t / 110) | 0) % 2) : 0, bob: !p.walking && ((t / 900 + p.blinkAt) | 0) % 2 };
        drawChar(c, p.a, p.x, p.y, frame);
        if (p.busy) { const dots = ((t / 300) | 0) % 4; const bx = Math.round(p.x - 8), by = Math.round(p.y - 44); c.fillStyle = '#1a1420'; c.fillRect(bx - 1, by - 1, 18, 9); c.fillStyle = '#fff'; c.fillRect(bx, by, 16, 7); c.fillStyle = '#1a1420'; for (let i = 0; i < dots; i++) c.fillRect(bx + 3 + i * 4, by + 3, 2, 2); }
        if (k === 'ACE' && this.alertUntil > t && ((t / 250) | 0) % 2) { c.fillStyle = '#ff5a6e'; c.fillRect(Math.round(p.x + 12), Math.round(p.y - 46), 4, 9); c.fillRect(Math.round(p.x + 12), Math.round(p.y - 35), 4, 3); }
      } });
    }
    items.push({ y: this.cat.y, draw: () => this.cat.draw(c, t) });
    const labels = () => {
      for (const [k, p] of Object.entries(this.people)) if (p.a.label) {
        const lv = this.lv[k] || 0, w = width3(p.a.label), stars = Math.max(0, lv - 1);
        const tw = w + (stars ? stars * 3 + 1 : 0);
        const lx = Math.round(p.x - tw / 2), ly = Math.round(p.y + 6);
        c.fillStyle = lv >= 4 ? 'rgba(90,60,10,.92)' : 'rgba(20,16,30,.85)'; c.fillRect(lx - 2, ly - 1, tw + 4, 7);
        text3(c, p.a.label, lx, ly, p.busy ? '#f2c744' : lv >= 3 ? '#ffe08a' : '#f4ead0');
        c.fillStyle = '#ffd23f'; for (let i = 0; i < stars; i++) c.fillRect(lx + w + 1 + i * 3, ly + 1, 2, 2); // 직급 별
        if (lv >= 5) { // 부장: 왕관
          const hx = Math.round(p.x) - 5, hy = Math.round(p.y - 16 * 2 - 6);
          c.fillStyle = '#ffd23f'; c.fillRect(hx, hy + 2, 10, 3); c.fillRect(hx, hy, 2, 2); c.fillRect(hx + 4, hy - 1, 2, 3); c.fillRect(hx + 8, hy, 2, 2);
          c.fillStyle = '#e8402a'; c.fillRect(hx + 4, hy + 3, 2, 1);
        }
      }
    };
    items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
    labels();
    this.papers.draw(c);
    this.fx.draw(c);
    // 밤에는 실내를 살짝 어둡게
    if (sky(hour)[2]) { c.fillStyle = 'rgba(20,20,60,.16)'; c.fillRect(0, 50, W, H - 50); }
  }
}
