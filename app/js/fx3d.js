// 🏆 v226.13 3D 결과 연출: 3D 사무실이 켜져 있을 때만 (픽셀 사무실은 예전 pxPop 그대로)
//  🪧 나무 간판 (주인 고른 시안 A): 회의 탁자 위로 크림색 간판 + 갈색 나무 테 + 말랑한 두꺼운 글자가 쏙 (늘었다 줄었다)
//     아래 흰 알약에 코인 이름 + '+1.2% · +3,400원' (오르면 빨강 · 내리면 파랑) · 사무실 색 꽃종이
//     WIN!/BONUS! 금색 · BUY!/GO!/MORE! 민트 (꽃종이 적게) · LOSE… 기운 간판 + 회색 비구름 · PASS 흐린 회색 (도현/다인 이름·점수)
//     ⏸ v226.22 HOLD 흐린 회색 (승우 관망 · '코인 · 확신 22%' · 짧은 이유 · 꽃종이 없음)
//     보이는 동안 이름표는 흐리게 · 말풍선 숨김 → 끝나면 그대로
//  2) 직원 반응 (Office.react · 걷기·회의 자리는 그대로) 3) 조명 잠깐 금빛/파랑
//  pxPop 과 같은 내용(payload)을 받음 → 서버 모드가 보내는 결과도 그대로 부를 수 있음. 매매 코드와는 상관없음 (그림만).
//  그림·모델은 모두 이 파일의 코드로 만든 오리지널입니다. three(T) 는 office3d 가 넘겨줌.
//  글꼴: 나눔스퀘어라운드 Bold (SIL OFL) 를 작게 자른 fonts/PTSignRound-Bold.woff2 (영문·숫자·기호·고정 한글 몇 자) · 코인 한글 이름은 폰 글꼴
export const FXC = { dur: 3900, life: 3600, out: 3300, maxAge: 5 * 60e3, retry: 1500, react: 2600, tint: 1500, confetti: 46, confettiBuy: 26, drops: 10 };
export const FXFONT = 'PTSignRound'; // 🔤 간판 글꼴 (style.css @font-face)

const sign = v => (v > 0 ? '+' : '') + v;
const won = v => Math.round(+v || 0).toLocaleString('ko-KR');
// 🪧 알약용 짧은 금액: 10만 원부터는 '만' (−1,234,567 → -123.5만) · 화면 읽기 줄은 원 단위 그대로
export const wonS = v => { const n = Math.round(+v || 0), a = Math.abs(n); return a >= 1e5 ? (n < 0 ? '-' : '') + (Math.round(a / 1e3) / 10).toLocaleString('ko-KR') + '만' : n.toLocaleString('ko-KR'); };
const hasN = v => v != null && v !== '' && Number.isFinite(+v);
// 결과 내용(pxPop 과 같은 payload) → 연출 종류 · 큰 글자 · 색 · 두 줄(card) · 🪧 알약(pill) · 화면 읽기 한 줄
//  WIN/LOSE 기준은 pxPop 과 똑같이 o.pnl >= 0 (pnl 이 없으면 LOSE…) · zen: 화면 읽기 줄에 넣을 도현(빼기면 다인) 이름
export function fxOf(o = {}, { zen = '' } = {}) {
  o = o || {};
  const k = o.kind;
  const fx = k === 'nope' ? 'pass' : k === 'hold' ? 'hold' : k === 'buy' ? 'buy' : k === 'part' ? 'bonus' : o.pnl >= 0 ? 'win' : 'lose';
  const big = fx === 'pass' ? 'PASS' : fx === 'hold' ? 'HOLD' : fx === 'buy' ? (o.tag === 'scout' || o.tag === 'fast' ? 'GO!' : o.tag === 'add' ? 'MORE!' : 'BUY!') : fx === 'bonus' ? 'BONUS!' : fx === 'win' ? 'WIN!' : 'LOSE…';
  const color = { pass: '#9aa4b2', hold: '#9aa4b2', buy: '#5ad1ff', bonus: '#ffd23f', win: '#ff5a5a', lose: '#6b8cff' }[fx];
  const name = String(o.name || '').slice(0, 14);
  const pct = o.pct != null && hasN(o.pct) ? sign(+o.pct) + '%' : '';
  const amt = f => (hasN(o.pnl) ? (+o.pnl > 0 ? '+' : '') + f(o.pnl) + '원' : '');
  const pass = `${o.verdict || '관망'}${o.conf != null ? ` · 확신 ${o.conf}` : ''}`;
  const hold = o.conf != null ? `확신 ${o.conf}%` : '관망', hold2 = `${o.by ? o.by + ' ' : ''}관망${o.conf != null ? ` · 확신 ${o.conf}%` : ''}`; // ⏸ 알약 '코인 · 확신 22%'
  const l2 = fx === 'buy' ? `${wonS(o.krw)}원 · 손절 −${o.stopPct ?? '—'}%` : fx === 'pass' ? pass : fx === 'hold' ? hold2 : [pct, amt(wonS)].filter(Boolean).join(' · ');
  const tmS = fx === 'buy' && o.tm && Number.isFinite(+o.tm.pt) && Number.isFinite(+o.tm.ps) ? ` · ⏳ 목표 먼저 ${Math.round(o.tm.pt)}% · 손절 먼저 ${Math.round(o.tm.ps)}%` : ''; // ⏳ v228.45 타임머신 (있을 때만)
  const s2 = fx === 'buy' ? `${won(o.krw)}원 · 손절 −${o.stopPct ?? '—'}%${o.targetPct != null ? ` · 목표 +${o.targetPct}%` : ''}${tmS}`
    : fx === 'pass' ? `${zen ? zen + ' ' : ''}${pass}` : fx === 'hold' ? hold2 : [pct, amt(won)].filter(Boolean).join(' · ');
  const card = [`${big} ${name}`.trim(), l2];
  // 🪧 알약: 이름 · 금액(main) · 둘째 줄에 매수 목표(extra) · 거절 이유·점수(sub) · 색(tone: up 빨강 · dn 파랑 · buy 민트 · pass 회색)
  const v = hasN(o.pnl) ? +o.pnl : hasN(o.pct) ? +o.pct : 0;
  const tone = fx === 'buy' ? 'buy' : fx === 'pass' || fx === 'hold' ? 'pass' : v > 0 ? 'up' : v < 0 ? 'dn' : '';
  const pill = {
    name: String(o.name || '').slice(0, 24), main: fx === 'pass' ? `${zen ? zen + ' ' : ''}${pass}` : fx === 'hold' ? hold : l2,
    extra: fx === 'buy' && o.targetPct != null ? `목표 +${o.targetPct}%` : '',
    sub: fx === 'pass' ? [o.why, o.score].filter(Boolean).join(' · ') : fx === 'hold' ? String(o.why || '') : tmS ? tmS.slice(3) : '', tone,
    why: (fx === 'pass' || fx === 'hold') && o.why ? String(o.why) : '', score: fx === 'pass' && o.score ? String(o.score) : '', // 둘째 줄: 이유는 줄여도 점수는 통째로
  };
  const sr = `${big.replace('…', '')} ${name} ${s2}${o.why ? ` · ${o.why}` : ''}${fx === 'pass' && o.score ? ` · ${o.score}` : ''}`.replace(/\s+/g, ' ').trim();
  return { fx, big, color, card, pill, sr };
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

// 🔧 v226.22 고침 4: 절전 중 남길 결과 순위 · HOLD·PASS(관망) < 돈 결과 (화면 꺼진 동안 관망이 익절·손절·매수 결과를 지우지 않게)
export const fxRank = o => { const k = o?.kind; return k === 'hold' || k === 'nope' ? 0 : 1; };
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
      if (this.q.length > 1) { const keep = this.q.reduce((a, x) => (fxRank(x.o) >= fxRank(a.o) ? x : a)); this.dropped += this.q.length - 1; this.q = [keep]; } // 🔧 v226.22 고침 4: 돈 결과(WIN·LOSE·BUY·BONUS)가 HOLD·PASS 보다 먼저 남음 (같은 급이면 마지막)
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
// 🎬 v226.28 결과 팝업(⏸ HOLD·BUY·WIN…)이 떠 있는 동안 사무실 연출(회의실로 걷기·서류·합의 표지판·회의 끝 자리로·⚡ 앞당긴 회의 반짝)은 줄 서서 기다림
//  팝업이 끝나면(또는 첫 대기부터 maxMs 뒤 · 팝업 길이만큼) 들어온 순서대로 한꺼번에 → 엔진·주문·AI 는 안 기다림 (그림 함수만 이 줄을 탐)
//  busy(): 지금 결과 팝업이 보이는 중 (절전·숨김으로 기다리는 줄은 아님 → 예전처럼 바로)
//  줄을 타는 사무실 그림 함수 (main.js 가 office 에서 감쌈): 일하는 중(회의실로) · 회의 끝 자리로 · 회의실 모임 · 보고서 들고 감 · 서류 · 매도 회의 걷기 · 🤝 합의 표지판
//  말풍선(say)은 예전처럼 바로 (팝업을 가리지 않음: 픽셀 팝업이 말풍선 위 · 3D 는 간판 동안 말풍선을 숨겼다가 끝나면 보여 줌)
export const VIS_FNS = ['setBusy', 'endMeeting', 'gather', 'carry', 'toss', 'sellMeeting', 'consensus'];
export class VisGate {
  constructor({ busy, now = () => Date.now(), timer = (f, ms) => setTimeout(f, ms), clear = id => clearTimeout(id), maxMs = FXC.dur, poll = 150 } = {}) {
    Object.assign(this, { busy, now, timer, clearT: clear, maxMs, poll });
    this.q = []; this.tid = 0; this.since = 0; this.held = 0; this.ran = 0;
  }
  get length() { return this.q.length; }
  on() { try { return !!this.busy?.(); } catch { return false; } }
  // 바로 할 수 있으면 예전과 똑같이 그 자리에서 부름 (돌려주는 값·던지는 오류 그대로 → 엔진 흐름이 안 바뀜) · 기다리면 줄에 넣고 undefined
  run(fn) {
    if (!this.q.length && !this.on()) { this.ran++; return fn(); }
    if (!this.q.length) this.since = this.now();
    this.q.push(fn); this.held++; if (!this.tid) this.tid = this.timer(() => this.tick(), this.poll);
    return undefined;
  }
  tick() {
    this.tid = 0;
    if (this.q.length && this.on() && this.now() - this.since < this.maxMs) { this.tid = this.timer(() => this.tick(), this.poll); return; }
    this.flush();
  }
  flush() { if (this.tid) this.clearT(this.tid); this.tid = 0; const q = this.q; this.q = []; for (const f of q) this.call(f); return q.length; }
  call(fn) { this.ran++; try { fn(); } catch { /* 그림만 */ } }
}

// ── 🪧 나무 간판 (three 연출 엔진 · office3d 가 만듦) ──────────────────
//  간판 크기 (월드 단위 · 탁자 위로 lift 만큼 기둥) · 글자 색은 연출 종류마다
export const SIGN = { w: 14, h: 5.8, lift: 1.7, y0: 0.78, k: 1.2, tex: [1024, 424] }; // k: 전체 크기 (아이폰에서 글자 크게)
export const SIGNLOOK = {
  win: { top: '#f6b73c', top2: '#ffd978', side: '#b9741a', wood: '#a8693f', dot: '#f2b83b' },
  bonus: { top: '#f6b73c', top2: '#ffd978', side: '#b9741a', wood: '#a8693f', dot: '#f2b83b' },
  buy: { top: '#4fb892', top2: '#8fe0c0', side: '#2f7f62', wood: '#a8693f', dot: '#4fb892' },
  lose: { top: '#8796ab', top2: '#b4c0cf', side: '#5c6a7d', wood: '#9a7a62', dot: '#9aa8bb' },
  pass: { top: '#a7a29c', top2: '#cfcac3', side: '#7c766f', wood: '#9b8b7c', dot: '#b5aea6' },
  hold: { top: '#a7a29c', top2: '#cfcac3', side: '#7c766f', wood: '#9b8b7c', dot: '#b5aea6' }, // ⏸ v226.22 PASS 와 같은 흐린 회색
};
export const CONFETTI = ['#fff3dc', '#8fd6b8', '#f39a82', '#f2c14e', '#fffdf9', '#b9e3d3']; // 사무실 색
const SFONT = `'${FXFONT}','Apple SD Gothic Neo','Noto Sans KR',sans-serif`;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = x => 1 - (1 - x) ** 3;
const easeBack = x => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; }; // 쏙 (조금 넘었다 돌아옴)
// 🔍 화면 안에 맞추기 (확대·작은 폰): r = 간판이 차지할 화면 칸(px · y 아래로) + 기준점(ax, ay) · view = 카드 크기
//  → s(≤1, 기준점 중심으로 줄임) · dx, dy(px 옮김) · 위는 HUD(40px) · 아래는 🔍 단추(44px) 피함 · 글자를 찌그러뜨리지 않음 (같은 비율로만)
export function signFit(r, { w, h, top = 40, side = 8, bottom = 44 } = {}) {
  if (!r || !(w > 0) || !(h > 0)) return { s: 1, dx: 0, dy: 0 };
  const aw = w - side * 2, ah = h - top - bottom, rw = r.x1 - r.x0, rh = r.y1 - r.y0;
  const s = Math.min(1, rw > 0 ? aw / rw : 1, rh > 0 ? ah / rh : 1);
  const ax = r.ax ?? (r.x0 + r.x1) / 2, ay = r.ay ?? r.y1;
  const x0 = ax + (r.x0 - ax) * s, x1 = ax + (r.x1 - ax) * s, y0 = ay + (r.y0 - ay) * s, y1 = ay + (r.y1 - ay) * s;
  let dx = 0, dy = 0;
  if (x0 < side) dx = side - x0; else if (x1 > w - side) dx = w - side - x1;
  if (y1 > h - bottom) dy = h - bottom - y1;
  if (y0 + dy < top) dy = top - y0; // 위(제목)가 먼저
  return { s, dx, dy };
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
// 말랑한 두꺼운 글자: 옆면 여러 겹(아래로) + 위 그라데이션 + 하이라이트 · 길면 같은 비율로 작게 (찌그러뜨리지 않음)
//  scr(i, W, H): 다시 쓰는 그림판 두 장 (연출마다 큰 캔버스를 새로 만들지 않음 · iOS 캔버스 메모리)
function chunky(scr, g, txt, cx, cy, size, { top, top2, side, depth = 20, maxW = 900, stroke = 0.09, ls = 18 }) {
  g.font = `900 ${size}px ${SFONT}`; try { g.letterSpacing = ls + 'px'; } catch { /* 옛 사파리 */ }
  let w = g.measureText?.(txt)?.width || size * txt.length * 0.6;
  if (w > maxW) { size = size * maxW / w; ls = ls * maxW / w; g.font = `900 ${size}px ${SFONT}`; try { g.letterSpacing = ls + 'px'; } catch { /* */ } w = maxW; }
  const pad = size * 0.4, W = Math.ceil(w + pad * 2), H = Math.ceil(size * 1.6 + depth + pad);
  const set = o => { o.font = g.font; try { o.letterSpacing = ls + 'px'; } catch { /* */ } o.textAlign = 'center'; o.textBaseline = 'middle'; o.lineJoin = 'round'; o.lineWidth = size * stroke; };
  const oc = scr(0, W, H), o = oc?.getContext('2d'), tc = scr(1, W, H), t = tc?.getContext('2d');
  const ox = W / 2, oy = size * 0.75 + pad / 2;
  if (!o || !t) return;
  set(o); o.fillStyle = side; o.strokeStyle = side;
  for (let d = depth; d >= 1; d--) { o.strokeText(txt, ox, oy + d); o.fillText(txt, ox, oy + d); }
  set(t); t.fillStyle = '#000'; t.strokeStyle = '#000'; t.strokeText(txt, ox, oy); t.fillText(txt, ox, oy);
  t.globalCompositeOperation = 'source-in';
  const gr = t.createLinearGradient?.(0, oy - size * 0.55, 0, oy + size * 0.55);
  if (gr) { gr.addColorStop(0, top2); gr.addColorStop(1, top); t.fillStyle = gr; } else t.fillStyle = top;
  t.fillRect(0, 0, W, H);
  t.globalCompositeOperation = 'source-atop'; t.fillStyle = 'rgba(255,255,255,0.32)';
  t.beginPath(); t.ellipse?.(ox, oy - size * 0.42, w * 0.55, size * 0.16, 0, 0, Math.PI * 2); t.fill();
  o.drawImage(tc, 0, 0, W, H, 0, 0, W, H);
  g.drawImage(oc, 0, 0, W, H, cx - ox, cy - oy, W, H);
}
// 간판 면 그림 (크림 + 나뭇결 살짝 + 가장자리 그늘 + 큰 글자)
function drawFace(scr, c, big, look) {
  const [W, H] = SIGN.tex, g = c.getContext('2d'); if (!g) return;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#fff6e6'; rr(g, 0, 0, W, H, 70); g.fill();
  g.fillStyle = 'rgba(160,105,63,0.07)'; for (let i = 0; i < 9; i++) g.fillRect(0, 30 + i * 46, W, 6);
  const gi = g.createRadialGradient?.(512, 200, 80, 512, 212, 560);
  if (gi) { gi.addColorStop(0, 'rgba(255,255,255,0)'); gi.addColorStop(1, 'rgba(160,105,63,0.16)'); g.fillStyle = gi; rr(g, 0, 0, W, H, 70); g.fill(); }
  g.save?.(); chunky(scr, g, big, 512, 206, 290, look); g.restore?.();
}
function shadowTex(T, canvas) {
  const c = canvas(128, 128), g = c.getContext('2d');
  const gr = g?.createRadialGradient?.(64, 64, 4, 64, 64, 62);
  if (gr) { gr.addColorStop(0, 'rgba(70,45,25,0.42)'); gr.addColorStop(1, 'rgba(70,45,25,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function roundShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

//  T: three · scene · cam · lights: [hemi, key, ...] · table: [x, z] 회의 탁자 · mkCanvas(w, h)
//  ov: 겹쳐 그리는 HTML 칸 (🪧 알약을 넣음) · box: 이름표 흐리게 할 카드 (.fxon) · view(): { w, h } 카드 크기 (🔍 화면 안에 맞추기)
//  풀(간판·꽃종이·구름 도형·재료·간판 면 그림판·텍스처·글자 그림판 둘)은 처음 한 번만 · 연출마다 새 캔버스·텍스처 없음 (iOS 캔버스 메모리 · stats 로 셈)
export function makeFx(T, { scene, cam, lights = [], table = [0, 0], mkCanvas, ov = null, box = null, view = null, fonts = globalThis.document?.fonts, now = () => performance.now() } = {}) {
  const st = { made: 0, freed: 0, runs: 0, pool: 0 };
  const own = []; // 연출마다 만든 것 (dispose 대상)
  const free = o => { if (!o) return; const i = own.indexOf(o); if (i >= 0) own.splice(i, 1); try { o.dispose?.(); } catch { /* 이미 */ } st.freed++; };
  const canvas = mkCanvas || ((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  // 글자 그림판 두 장: 모자라면 같은 캔버스를 키우고 · 아니면 지우고 다시 씀 (상태도 처음으로)
  const scv = [];
  const scr = (i, W, H) => {
    let c = scv[i];
    if (!c) return (scv[i] = canvas(Math.max(W, 1140), Math.max(H, 640))); // 큰 글자(290px · 900px 폭) 가 들어가는 크기로 처음 한 번
    if (c.width < W || c.height < H) { c.width = Math.max(W, c.width); c.height = Math.max(H, c.height); return c; } // 같은 캔버스를 키움 (지워짐)
    const x = c.getContext('2d');
    if (x) { x.setTransform?.(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect?.(0, 0, c.width, c.height); }
    return c;
  };
  const [tx, tz] = table, { w: SW, h: SH, lift, y0, k: K } = SIGN;
  const FSPEC = `700 100px ${FXFONT}`;
  try { fonts?.load?.(FSPEC)?.catch?.(() => {}); } catch { /* 글꼴 없으면 폰 글꼴 */ }
  let P = null; // 풀
  const pool = () => {
    if (P) return P;
    const ex = new T.ExtrudeGeometry(roundShape(T, SW, SH, 1.1), { depth: 0.35, bevelEnabled: true, bevelThickness: 0.28, bevelSize: 0.28, bevelSegments: 3, curveSegments: 8 }); ex.translate(0, 0, -0.175);
    // 간판은 카메라를 보고 서 있음 → 유리벽(투명)까지 다 그린 뒤 깊이 검사 없이 순서대로 그림 (책상·유리벽에 안 가림 · 🔍 확대로 옮겨도 그대로)
    //  깊이는 써서 뒤에 있는 꽃종이·빗방울은 숨음
    P = {
      frame: ex, faceG: new T.PlaneGeometry(SW - 0.9, (SW - 0.9) * SIGN.tex[1] / SIGN.tex[0]), nailG: new T.SphereGeometry(0.17, 10, 8),
      poleG: new T.CylinderGeometry(0.22, 0.26, lift + 0.6, 10), shG: new T.PlaneGeometry(SW * 1.1, SW * 0.5),
      cfG: new T.BoxGeometry(0.42, 0.07, 0.26), puffG: new T.SphereGeometry(0.85, 14, 10), dropG: new T.CapsuleGeometry(0.1, 0.3, 3, 6),
      wood: new T.MeshStandardMaterial({ color: SIGNLOOK.win.wood, roughness: 0.88 }), poleM: new T.MeshStandardMaterial({ color: SIGNLOOK.win.wood, roughness: 0.88 }), // 기둥은 가려져도 됨 (깊이 검사)
      faceM: new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.95 }),
      nailM: new T.MeshStandardMaterial({ color: '#7d4a2b', roughness: 0.7 }),
      fc: canvas(SIGN.tex[0], SIGN.tex[1]), shTex: shadowTex(T, canvas), cfM: new T.MeshStandardMaterial({ roughness: 0.85 }),
      cloudM: new T.MeshStandardMaterial({ color: '#c3cbd6', roughness: 0.95 }), dropM: new T.MeshStandardMaterial({ color: '#8fb3e8', roughness: 0.6 }),
    };
    P.shM = new T.MeshBasicMaterial({ map: P.shTex, transparent: true, depthWrite: false });
    // 간판 면 그림·텍스처 하나를 계속 씀 (연출마다 다시 그리고 needsUpdate · 같은 크기라 GPU 자리도 그대로)
    P.faceT = new T.CanvasTexture(P.fc); P.faceT.colorSpace = T.SRGBColorSpace; P.faceT.anisotropy = 4;
    P.faceM.map = P.faceT; P.faceM.emissiveMap = P.faceT;
    const root = new T.Group(), sway = new T.Group(); root.add(sway);
    const add = (geo, mat, ro, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = ro; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; sway.add(m); return m; };
    for (const m of [P.wood, P.faceM, P.nailM, P.cloudM]) { m.transparent = true; m.opacity = 1; m.depthTest = false; m.depthWrite = true; }
    for (const m of [P.cfM, P.dropM]) m.transparent = true; // 간판 다음에 (깊이 검사)
    const poles = [-1, 1].map(s => add(P.poleG, P.poleM, 40, s * SW * 0.3, -SH / 2 - (lift + 0.6) / 2 + 0.3, -0.2));
    const frame = add(P.frame, P.wood, 41), face = add(P.faceG, P.faceM, 42, 0, 0, 0.48);
    const nails = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => { const m = add(P.nailG, P.nailM, 43, x * (SW / 2 - 0.42), y * (SH / 2 - 0.42), 0.5); m.scale.z = 0.5; return m; });
    sway.position.y = lift + SH / 2;
    const sh = new T.Mesh(P.shG, P.shM); sh.rotation.x = -Math.PI / 2;
    const cf = new T.InstancedMesh(P.cfG, P.cfM, FXC.confetti); cf.frustumCulled = false; cf.renderOrder = 44;
    for (let i = 0; i < FXC.confetti; i++) cf.setColorAt(i, new T.Color(CONFETTI[i % CONFETTI.length]));
    cf.instanceColor.needsUpdate = true;
    const cloud = new T.Group();
    for (const [x, y, s] of [[-1.1, 0, 1], [0, 0.45, 1.35], [1.1, 0, 1.05], [0, -0.15, 1.1]]) { const m = new T.Mesh(P.puffG, P.cloudM); m.position.set(x, y, 0); m.scale.setScalar(s); m.renderOrder = 39; m.frustumCulled = false; cloud.add(m); }
    const drops = new T.InstancedMesh(P.dropG, P.dropM, FXC.drops); drops.frustumCulled = false; drops.renderOrder = 46;
    Object.assign(P, { root, sway, frame, face, nails, poles, sh, cf, cloud, drops });
    st.pool = 8;
    return P;
  };
  const dummy = new T.Object3D(), v3 = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const yaw = () => { const d = new T.Vector3(); cam?.getWorldDirection?.(d); return Math.atan2(-d.x, -d.z) || 0; };
  // 💡 조명 원래 색
  const base = lights.map(l => l.color.clone()), tcol = new T.Color();
  let tint = null;
  const applyTint = t => {
    let k = 0, c = null;
    if (tint) { k = tintAt(tint.fx, t - tint.t0); c = TINT[tint.fx]; if (!(t - tint.t0 < FXC.tint)) tint = null; }
    lights.forEach((l, i) => { l.color.copy(base[i]); if (k > 0 && c) l.color.lerp(tcol.set(c), k * 0.7); });
  };
  // 🔍 화면 안에 맞추기: 간판(+LOSE 구름 · 아래 알약) 칸을 화면에 비춰 보고 줄임·옮김 → off(월드) · s
  const TILT = -0.09; // LOSE 기울기 (라디안 · 시계 방향)
  const layout = c => {
    c.off = new T.Vector3(); c.s = K; c.anchor = null;
    const vw = view?.(); if (!vw || !(vw.w > 0) || !cam?.isCamera) return;
    cam.updateMatrixWorld?.(true);
    const y = c.yaw, cs = Math.cos(y), sn = Math.sin(y), hw = SW / 2 + 0.3, topY = y0 + lift + SH + 0.3 + (c.info.fx === 'lose' ? 3.3 : 0);
    const px = (X, Y, Z) => { v3.set(X, Y, Z).project(cam); return [(v3.x + 1) / 2 * vw.w, (1 - v3.y) / 2 * vw.h]; };
    let x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9;
    for (const a of [-1, 1]) for (const Y of [y0 + (lift - 0.3) * K, y0 + (topY - y0) * K]) { const [X, Yp] = px(tx + a * hw * K * cs, Y, tz - a * hw * K * sn); x0 = Math.min(x0, X); x1 = Math.max(x1, X); ya = Math.min(ya, Yp); yb = Math.max(yb, Yp); }
    const [ax, ay] = px(tx, y0, tz);
    const f = signFit({ x0, x1, y0: ya, y1: yb + (c.info.pill.extra || c.info.pill.sub ? 44 : 26), ax, ay }, vw); // 알약이 아래로 나옴 (둘째 줄이면 더)
    const wx = (cam.right - cam.left) / (cam.zoom || 1) / vw.w, wy = (cam.top - cam.bottom) / (cam.zoom || 1) / vw.h;
    const R = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), U = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    // 줄이면 기준점(탁자)이 그대로 → 줄인 만큼은 그대로 두고 옮김만 더함
    c.off.addScaledVector(R, f.dx * wx).addScaledVector(U, -f.dy * wy); c.s = f.s * K;
    // 🪧 알약 자리: 간판 아래 가운데 (LOSE 는 기운 만큼)
    const th = c.info.fx === 'lose' ? TILT : 0, h2 = SH / 2;
    const lx = h2 * Math.sin(th) * c.s, ly = (lift + h2 - h2 * Math.cos(th)) * c.s;
    const bp = new T.Vector3(tx + lx * cs, y0 + ly, tz - lx * sn).add(c.off);
    const [bx, by] = px(bp.x, bp.y, bp.z); c.anchor = { x: bx, y: by, w: vw.w, h: vw.h };
  };
  // 🪧 알약 (HTML · 글씨 13px · 둘째 줄 12px · 긴 이름은 … · 금액은 안 자름 · 매수 목표·거절 이유는 둘째 줄)
  const mkPill = c => {
    if (!ov || !c.anchor) return null;
    const d = ov.ownerDocument || globalThis.document; if (!d?.createElement) return null;
    const p = c.info.pill, e = d.createElement('div');
    e.className = `fxpill ${c.info.fx} ${p.tone ? 't-' + p.tone : ''}${c.reduced ? ' calm' : ''}`;
    e.setAttribute?.('aria-hidden', 'true');
    e.innerHTML = `<div class="r1"><i style="background:${SIGNLOOK[c.info.fx].dot}"></i>${p.name ? `<b class="nm">${esc(p.name)}</b>` : ''}<span class="am">${esc(p.main)}</span></div>${p.extra || p.sub ? `<div class="r2">${[[p.extra, 'ex'], [p.why, 'wy'], [p.score, 'sc']].filter(x => x[0]).map(([v, k]) => `<span class="${k}">${esc(v)}</span>`).join('')}</div>` : ''}`;
    ov.appendChild(e);
    placePill(e, c);
    return e;
  };
  const placePill = (e, c) => {
    if (!e?.style || !c.anchor) return;
    const { x, y, w } = c.anchor, pw = Math.min(e.offsetWidth || 0, w - 12);
    const left = pw ? clamp(x, 6 + pw / 2, w - 6 - pw / 2) : x;
    e.style.left = left.toFixed(1) + 'px'; e.style.top = y.toFixed(1) + 'px';
  };
  const dim = on => { try { box?.classList?.[on ? 'add' : 'remove']('fxon'); } catch { /* 그림만 */ } };
  let cur = null; // 지금 연출
  const end = () => {
    if (!cur) return;
    const p = P;
    for (const o of [p.root, p.sh, p.cf, p.cloud, p.drops]) o.parent?.remove(o);
    for (const o of cur.own) free(o);
    try { cur.pill?.remove?.(); } catch { /* */ }
    dim(false);
    cur = null;
  };
  function start(o, { reduced = false, zen = '' } = {}) {
    const info = fxOf(o, { zen }), t0 = now();
    end();
    st.runs++;
    tint = !reduced && TINT[info.fx] ? { fx: info.fx, t0 } : null;
    const p = pool(), look = SIGNLOOK[info.fx];
    const c = { info, t0, own: [], reduced, yaw: yaw() };
    // 간판 면 (풀 그림판에 다시 그림 · 새 캔버스·텍스처 없음)
    const fc = p.fc, ft = p.faceT; drawFace(scr, fc, info.big, look); ft.needsUpdate = true; c.tex = ft;
    p.wood.color.set(look.wood); p.poleM.color.set(look.wood);
    // 🔤 글꼴이 아직이면 받는 대로 다시 그림
    try { if (fonts?.check && !fonts.check(FSPEC)) fonts.load(FSPEC).then(() => { if (cur === c) { drawFace(scr, fc, info.big, look); ft.needsUpdate = true; } }, () => {}); } catch { /* */ }
    p.root.rotation.set(0, c.yaw, 0); p.sway.rotation.set(0, 0, 0);
    scene.add(p.root, p.sh);
    p.sh.rotation.z = c.yaw;
    c.cf = !reduced && (info.fx === 'win' || info.fx === 'bonus' || info.fx === 'buy') ? (info.fx === 'buy' ? FXC.confettiBuy : FXC.confetti) : 0;
    if (c.cf) { p.cf.count = c.cf; scene.add(p.cf); c.seed = Array.from({ length: c.cf }, (_, i) => ({ a: i * 2.399, v: 5 + (i % 7) * 0.8, r: 3 + (i % 5) * 1.3, sp: 2 + (i % 4) })); }
    c.rain = info.fx === 'lose';
    if (c.rain) { scene.add(p.cloud); if (!reduced) scene.add(p.drops); }
    layout(c);
    cur = c;
    pose(c, 0);
    c.pill = mkPill(c); dim(true);
    return info;
  }
  // 한 장면: 쏙(늘었다 줄었다) · 흔들 · LOSE 기울어짐 · PASS 고개 젓기 · 꽃종이 · 비
  function pose(c, age) {
    const p = P, s = age / 1000, fx = c.info.fx, calm = c.reduced;
    const g = calm ? 1 : easeBack(clamp(age / 420)), w = calm ? 0 : Math.exp(-age / 260) * Math.sin(age * 0.022) * 0.28;
    const out = !calm && age > FXC.out ? clamp((age - FXC.out) / (FXC.life - FXC.out)) : 0; // 동작 줄이기: 줄어들지 않고 그냥 들어감
    const k = Math.max(0.001, g * (1 - easeOut(out))), S = k * c.s;
    p.root.position.set(tx, y0, tz).add(c.off);
    p.root.scale.set(S * (1 - w * 0.6), S * (1 + w), S * (1 - w * 0.6));
    p.sway.rotation.z = calm ? (fx === 'lose' ? TILT : 0)
      : fx === 'lose' ? TILT * easeOut(clamp((age - 500) / 700)) + Math.sin(s * 1.6) * 0.015
        : fx === 'pass' || fx === 'hold' ? Math.sin(age * 0.014) * 0.07 * Math.max(0, 1 - age / 1600)
          : Math.sin(s * 2.2) * 0.025;
    p.sh.position.set(tx, 0.06, tz).add(c.off); p.sh.scale.setScalar(c.s); p.shM.opacity = k;
    if (c.cf) {
      const cx = tx + c.off.x, cz = tz + c.off.z, cy = 6 + c.off.y;
      c.seed.forEach((q, i) => {
        const r = q.r * easeOut(clamp(s * 1.3)), y = cy + q.v * s - 4.2 * s * s;
        dummy.position.set(cx + Math.cos(q.a) * r + Math.sin(s * q.sp + i) * 0.3, Math.max(0.1, y), cz + Math.sin(q.a) * r);
        dummy.rotation.set(s * q.sp * 2 + i, s * 3 + i, s * q.sp); dummy.scale.setScalar(1 - out); dummy.updateMatrix(); p.cf.setMatrixAt(i, dummy.matrix);
      });
      p.cf.instanceMatrix.needsUpdate = true;
    }
    if (c.rain) {
      const cy = (lift + SH + 2.2) * c.s;
      p.cloud.position.set(tx + (calm ? 0 : Math.sin(s * 1.2) * 0.2), y0 + cy * k, tz).add(c.off); p.cloud.rotation.y = c.yaw; p.cloud.scale.setScalar(k * c.s);
      if (!calm) {
        for (let i = 0; i < FXC.drops; i++) {
          const f = (s * 1.3 + i * 0.37) % 1;
          v3.set((i % 5 - 2) * 0.55, -0.6 - f * 2.4, (i % 2 - 0.5) * 0.6).multiplyScalar(c.s).applyAxisAngle(up, c.yaw);
          dummy.position.copy(p.cloud.position).add(v3); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(k * c.s * (f < 0.85 ? 1 : 0) + 0.001); dummy.updateMatrix(); p.drops.setMatrixAt(i, dummy.matrix);
        }
        p.drops.instanceMatrix.needsUpdate = true;
      }
    }
    if (c.pill?.classList && out > 0 && !c.pillOut) { c.pillOut = true; c.pill.classList.add('out'); }
  }
  function update(t = now()) {
    applyTint(t);
    if (!cur) return false;
    const age = t - cur.t0;
    if (age >= FXC.life) { end(); return true; }
    pose(cur, age);
    return true;
  }
  // 🔍 카드 크기·확대가 바뀌면 간판·알약 자리 다시
  function relayout() { if (!cur) return; layout(cur); placePill(cur.pill, cur); }
  // 🔥 미리 데우기: 처음 결과 때 셰이더 만들기·그림 올리기로 한 장이 길어지지 않게, 쉬는 때 한 번 (renderer.compile)
  let warmed = false;
  function warm(r) {
    if (warmed || !r || typeof r.compile !== 'function' || cur) return false;
    const p = pool(); drawFace(scr, p.fc, 'WIN!', SIGNLOOK.win); p.faceT.needsUpdate = true;
    const objs = [p.root, p.sh, p.cf, p.cloud, p.drops];
    scene.add(...objs);
    try {
      r.compile(scene, cam); r.initTexture?.(p.faceT); r.initTexture?.(p.shTex);
      // 도형 버퍼(간판·꽃종이·구름·비)도 지금 GPU 로: 한 점(1px)에만 한 번 그림 → 다음 장면이 덮음 (같은 셰이더 · 화면엔 안 보임)
      if (typeof r.render === 'function' && typeof r.setScissorTest === 'function' && typeof r.setScissor === 'function') {
        const was = r.getScissorTest?.() ?? false, sc = new T.Vector4(); r.getScissor?.(sc);
        try { r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.render(scene, cam); p.rendered = true; }
        finally { r.setScissor(sc); r.setScissorTest(was); }
      }
      warmed = true;
    } finally { scene.remove(...objs); }
    return true;
  }
  return {
    start, update, relayout, warm,
    get warmed() { return warmed; },
    get active() { return !!cur; },
    get pill() { return cur ? { ...cur.info.pill, el: cur.pill || null, anchor: cur.anchor, s: cur.s } : null; },
    stats: () => ({ ...st, live: st.made - st.freed, own: own.length, active: !!cur, tint: !!tint }),
    clear() { end(); tint = null; applyTint(now()); },
    dispose() {
      end(); tint = null; lights.forEach((l, i) => l.color.copy(base[i]));
      warmed = false;
      if (P) {
        for (const v of Object.values(P)) if (v && typeof v.dispose === 'function' && !v.isGroup && !v.isMesh) v.dispose();
        P.cf.dispose?.(); P.drops.dispose?.(); for (const c of [P.fc, ...scv]) if (c) { c.width = 0; c.height = 0; } scv.length = 0; P = null; st.pool = 0;
      }
    },
  };
}
