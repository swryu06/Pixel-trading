// 📚 v228.41 복기·매도실 (그림만 · 매매·회의 결정은 안 건드림)
//  · 화이트보드: 매도 회의 중이면 코인 · 작은 가격 선 · 산 값 · 지금 손익 % / 아니면 지난 📚 복기의 ✅ 더한 수칙 · 🗑 내린 수칙 쪽지 (다음 복기까지 남음 · 폰에 작게 저장)
//  · 그림판은 내용이 바뀔 때만 다시 그림 (같은 내용이면 안 그림)
//  · 수칙 메모: 📚 복기에서 ✅ 수칙을 받은 직원이 복기·매도실에 와서 메모를 받아 들고 자기 자리로 (앉으면 메모가 사라짐)
//  이 파일은 three 를 모름 (3D 는 office3d.js · 상태는 office.js)
import { NAMES } from './names.js';

export const RVB = Object.freeze({ key: 'pt.rvboard', max: 6, chars: 34, pts: 40, poll: 2000, w: 384, h: 248 });
export const MEMO = Object.freeze({ max: 6, pick: 2200, stuck: 60000, flat: 1500 });

const BY_NAME = (() => { const m = {}; for (const [k, [n]] of Object.entries(NAMES)) if (!(n in m)) m[n] = k; return m; })();
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// 끝의 (괄호 묶음) 하나 빼기 · 괄호 안 괄호도
export function dropTail(s) {
  s = String(s || '').trim();
  if (!s.endsWith(')')) return s;
  let d = 0;
  for (let i = s.length - 1; i >= 0; i--) { if (s[i] === ')') d++; else if (s[i] === '(' && --d === 0) return i > 0 ? s.slice(0, i).trim() : s; }
  return s;
}
// '📚 복기 회의 …' 한 말 → 쪽지 [{ ok: 'add'|'drop', k, t }] (✅ 적용 · 🗑 내림 · 🗑 · 관찰·버림은 안 붙임)
export function rvParse(text) {
  const out = [];
  for (const ln of String(text || '').split('\n')) {
    const m = ln.trim().match(/^(✅ 적용|🗑(?: 내림)?)\s+(.+?):\s*(.+)$/u); if (!m) continue;
    const nm = m[2].trim(), k = BY_NAME[nm] || (NAMES[nm] ? nm : null); if (!k) continue;
    out.push({ ok: m[1].startsWith('✅') ? 'add' : 'drop', k, t: cut(dropTail(m[3]), RVB.chars) });
    if (out.length >= RVB.max) break;
  }
  return out;
}
// 같은 말이 다시 와도 (다시 연결 등) 메모 걷기는 한 번만
export const rvHash = s => { let h = 0; s = String(s || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + s.length; };
// 지난 복기 쪽지 (localStorage · 작게)
export function rvLoad(ls = globalThis.localStorage) {
  try { const b = JSON.parse(ls?.getItem(RVB.key) || 'null'); return b && Array.isArray(b.notes) ? { at: +b.at || 0, src: String(b.src || ''), notes: b.notes.slice(0, RVB.max).filter(n => n && NAMES[n.k]).map(n => ({ ok: n.ok === 'drop' ? 'drop' : 'add', k: n.k, t: cut(n.t, RVB.chars) })) } : null; } catch { return null; }
}
export function rvSave(b, ls = globalThis.localStorage) { try { ls?.setItem(RVB.key, JSON.stringify({ at: b.at, src: b.src, notes: b.notes })); } catch { /* 저장 못 해도 그림은 그림 */ } }

// ── 화이트보드에 보일 것 (o: Office) → { mode: 'sell'|'notes'|'idle', … }
export function rvView(o) {
  let sell = false; for (const p of Object.values(o?.people || {})) if (p.atSell) { sell = true; break; }
  if (sell) { const s = o.sellBd; return { mode: 'sell', name: s?.name || '', entry: +s?.entry || 0, pts: s?.pts || [] }; }
  const b = o?.rvBoard; if (b && (b.notes?.length || b.at)) return { mode: 'notes', at: b.at || 0, notes: b.notes || [] };
  return { mode: 'idle' };
}
const sig = x => (Number.isFinite(+x) ? +(+x).toPrecision(6) : 0);
// 그림 내용 열쇠 (같으면 다시 안 그림)
export function boardKey(v) {
  if (!v) return '';
  if (v.mode === 'sell') return `s|${v.name}|${sig(v.entry)}|${v.pts.map(sig).join(',')}`;
  if (v.mode === 'notes') return `n|${v.at}|${v.notes.map(n => `${n.ok}:${n.k}:${n.t}`).join('|')}`;
  return 'i';
}
// 그림판 하나: set(view) → 내용이 바뀌었을 때만 draw · n = 그린 횟수
export function mkBoard(draw) {
  return { key: null, n: 0, set(v) { const k = boardKey(v); if (k === this.key) return false; this.key = k; this.n++; draw(v); return true; } };
}
// 매도 회의 가격 (2초에 한 번 · 바뀌면 점 추가) → 바뀌었는지
export function sellTick(o) {
  const s = o?.sellBd; if (!s) return false;
  if (o.t - (s.last ?? -1e9) < RVB.poll) return false;
  s.last = o.t;
  if (typeof s.src === 'function') { let i = null; try { i = s.src(); } catch { /* 그대로 */ } if (i && String(i.name || '').slice(0, 20) !== s.name) { sellSet(s, i); return true; } } // 코인이 바뀜 → 새로
  if (typeof s.get !== 'function') return false;
  let px; try { px = +s.get(); } catch { return false; }
  if (!(px > 0) || px === s.pts.at(-1)) return false;
  s.pts.push(px); if (s.pts.length > RVB.pts) s.pts.splice(0, s.pts.length - RVB.pts);
  return true;
}
// 매도 회의 코인 정하기 (이름·산 값·가격 선 새로)
export function sellSet(s, info) {
  if (!s || !info) return;
  const px = +info.px > 0 ? +info.px : 0;
  s.name = String(info.name || '').slice(0, 20); s.entry = +info.entry || 0; s.pts = px ? [px] : []; s.get = typeof info.get === 'function' ? info.get : null;
}

// ── 그리기 (2D 캔버스 · RVB.w × RVB.h)
const won = x => (x >= 100 ? Math.round(x).toLocaleString('ko-KR') : (+x).toPrecision(4));
function wrap(g, s, w, max) {
  const out = []; let cur = '';
  for (const ch of String(s)) { if (g.measureText(cur + ch).width > w && cur) { out.push(cur); cur = ch; if (out.length >= max) break; } else cur += ch; }
  if (out.length < max && cur) out.push(cur);
  return out;
}
export function drawBoard(g, v) {
  const W = RVB.w, H = RVB.h;
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#c9c4ba'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if (v.mode === 'sell') {
    g.fillStyle = '#2f6fd0'; g.font = 'bold 22px sans-serif'; g.fillText('매도 회의', 16, 34);
    g.fillStyle = '#23202a'; g.font = 'bold 30px sans-serif'; g.fillText(cut(v.name || '보유 코인', 12), 132, 36);
    const pts = v.pts.filter(x => x > 0), e = v.entry > 0 ? v.entry : 0, last = pts.at(-1) || 0;
    const x0 = 18, y0 = 52, w = W - 36, h = 120;
    g.fillStyle = '#f1efe9'; g.fillRect(x0, y0, w, h);
    if (pts.length) {
      let lo = Math.min(...pts, e || Infinity), hi = Math.max(...pts, e || -Infinity); if (hi - lo < hi * 1e-4) { hi += hi * 5e-4 || 1; lo -= lo * 5e-4 || 1; }
      const Y = p => y0 + 8 + (hi - p) / (hi - lo) * (h - 16), X = i => x0 + 8 + (pts.length < 2 ? w - 16 : i / (pts.length - 1) * (w - 16));
      if (e) { g.strokeStyle = '#9a948a'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(x0 + 4, Y(e)); g.lineTo(x0 + w - 4, Y(e)); g.stroke(); g.setLineDash([]); }
      g.strokeStyle = last >= e ? '#2e9b63' : '#d24c3c'; g.lineWidth = 4; g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(X(i), Y(p)) : g.moveTo(X(i), Y(p)))); if (pts.length === 1) g.lineTo(X(0) - 1, Y(pts[0])); g.stroke();
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(X(pts.length - 1), Y(last), 6, 0, 7); g.fill();
    }
    g.font = 'bold 20px sans-serif'; g.fillStyle = '#5a554d'; g.fillText(e ? `산 값 ${won(e)}` : '산 값 —', 18, 204);
    if (e && last) { const pc = (last / e - 1) * 100; g.fillStyle = pc >= 0 ? '#2e9b63' : '#d24c3c'; g.font = 'bold 34px sans-serif'; g.textAlign = 'right'; g.fillText(`${pc >= 0 ? '+' : '−'}${Math.abs(pc).toFixed(2)}%`, W - 18, 212); g.textAlign = 'left'; }
    g.fillStyle = '#5a554d'; g.font = '16px sans-serif'; g.fillText(last ? `지금 ${won(last)}` : '', 18, 232);
    return;
  }
  g.fillStyle = '#23202a'; g.font = 'bold 22px sans-serif'; g.fillText(v.mode === 'notes' ? '지난 복기 수칙' : '복기·매도실', 16, 34);
  if (v.mode === 'notes' && v.at) { const d = new Date(v.at + 9 * 3600e3); g.fillStyle = '#8a847a'; g.font = '16px sans-serif'; g.textAlign = 'right'; g.fillText(`${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`, W - 16, 32); g.textAlign = 'left'; }
  const ns = v.mode === 'notes' ? v.notes : [];
  if (!ns.length) { g.fillStyle = '#a39d93'; g.font = '18px sans-serif'; g.fillText(v.mode === 'notes' ? '수칙은 그대로' : '다음 복기를 기다리는 중', 16, 72); return; }
  const cols = 3, nw = 112, nh = 92;
  ns.slice(0, 6).forEach((n, i) => {
    const x = 14 + (i % cols) * (nw + 10), y = 48 + Math.floor(i / cols) * (nh + 8), add = n.ok !== 'drop';
    g.save(); g.translate(x + nw / 2, y + nh / 2); g.rotate(((i * 7) % 5 - 2) * 0.012); g.translate(-nw / 2, -nh / 2);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(3, 4, nw, nh);
    g.fillStyle = add ? '#ffe98a' : '#ffc4c4'; g.fillRect(0, 0, nw, nh);
    g.fillStyle = add ? '#2e9b63' : '#d24c3c'; g.fillRect(0, 0, nw, 24);
    g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText(`${add ? '추가' : '내림'} · ${cut(NAMES[n.k]?.[0] || n.k, 6)}`, 6, 17);
    g.fillStyle = add ? '#3d3520' : '#5a2a2a'; g.font = '14px sans-serif';
    wrap(g, n.t, nw - 10, 4).forEach((l, j) => g.fillText(l, 5, 41 + j * 16));
    if (!add) { g.strokeStyle = 'rgba(160,40,40,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(5, 36); g.lineTo(nw - 6, 36); g.stroke(); }
    g.restore();
  });
}

// ── 수칙 메모 들고 자리로 (p.memo = { ph: 'go'|'pick'|'back', i, at, t0 })
const reduced = () => { try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
// ✅ 받은 직원만 · 자리에 있고 할 일 없는 사람만 · 매도·복기 회의가 방을 쓰는 중이면 안 감 · 🧘 동작 줄이기면 안 감
export function memoStart(o, notes, { calm = reduced() } = {}) {
  if (!o?.people || calm) return [];
  for (const p of Object.values(o.people)) if (p.atSell || p.atReview) return []; // 방을 쓰는 중이면 안 감
  const used = new Set(Object.values(o.people).filter(p => p.memo).map(p => p.memo.i));
  const out = [];
  for (const n of notes || []) {
    if (n?.ok !== 'add') continue;
    const k = typeof o.who === 'function' ? o.who(n.k) : n.k, p = o.people[k];
    if (!p || out.includes(k) || !o.L?.seats?.[k] || p.memo || p.hidden || p.busy || p.atMeet || p.atReview || p.away || p.carry) continue;
    let i = 0; while (used.has(i)) i++; if (i >= MEMO.max) break;
    used.add(i); p.memo = { ph: 'go', i, at: o.t, t0: o.t }; out.push(k);
  }
  return out;
}
// 매 step (메모 든 사람이 없으면 바로 끝) · 3D 가 있으면 3D 사람이 도착해야 다음 단계
export function memoStep(o) {
  let room = null; // 매도·복기 회의가 방을 쓰는 중? (메모 자리와 회의 자리가 붙어 있음 → 가던 사람은 메모 없이 자리로 · 받던 사람은 들고 자리로)
  for (const [k, p] of Object.entries(o.people)) {
    const m = p.memo; if (!m) continue;
    if (room === null) room = Object.values(o.people).some(q => q.atSell || q.atReview);
    if (room && m.ph === 'go') { p.memo = null; continue; }
    if (room && m.ph === 'pick') { m.ph = 'back'; m.at = o.t; }
    const t = o.t, r3 = o.r3, at = key => (r3 ? !!r3.at?.(k, key) : t - m.at >= MEMO.flat);
    if (p.atMeet || p.atSell || p.atReview || p.away || p.carry || p.hidden || t - m.t0 > MEMO.stuck) { p.memo = null; continue; } // 다른 일이 먼저
    if (m.ph === 'go') { if (p.busy) p.memo = null; else if (at('away:memo')) { m.ph = 'pick'; m.at = t; } }
    else if (m.ph === 'pick') { if (t - m.at >= MEMO.pick || p.busy) { m.ph = 'back'; m.at = t; } }
    else if (at('seat')) p.memo = null; // 자리에 앉음 → 메모 사라짐
  }
}
export const memoHeld = p => p?.memo?.ph === 'back';
