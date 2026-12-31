// 📈 시완 예측 차트 (회의실 화이트보드를 누르면): 최근 5분봉 + 앞으로 60분 가격 범위(시뮬) + 손절·목표선
//  - 범위: 최근 약 3일 5분봉의 실제 움직임(15분씩 묶음)을 무작위로 이어 붙인 경로 N개 → 시점마다 10·25·50·75·90% 가격
//  - 추세는 절반만 믿고(SIM과 같음), 변동성은 최근 4시간 기준으로 맞춤
//  - 예측이 아니라 "지난 움직임이 반복된다면"의 범위. AI 비용 0원
import { normCandles } from './ta.js';
import { history5 } from './market.js';
import { simScalpRef, SCALP, DRIFT_SHRINK } from './sim.js';

export const FAN = { steps: SCALP.maxMin / SCALP.barMin, paths: 1000, block: 3, recent: 48, show: 36, qs: [10, 25, 50, 75, 90] };

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const qOf = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q / 100 * (sorted.length - 1))))];

// 마감된 5분봉 → 앞으로 steps 봉 가격 범위 (현재가 px 기준 배수가 아니라 가격). stopPct·tgtPct 주면 경로로 센 목표/손절 먼저 비율도
export function fanOf(bars, px, { stopPct = 0, tgtPct = 0, seed = 7, K = FAN } = {}) {
  const done = (bars || []).slice(0, -1).filter(b => b.close > 0);
  if (done.length < K.recent + K.block * 4 || !(px > 0)) return null;
  const lr = [], hiR = [], loR = [];
  for (let i = 1; i < done.length; i++) { const pc = done[i - 1].close; lr.push(Math.log(done[i].close / pc)); hiR.push(Math.log(done[i].high / pc)); loR.push(Math.log(done[i].low / pc)); }
  const mu = mean(lr), all = sd(lr), rec = sd(lr.slice(-K.recent));
  const scale = all > 0 && rec > 0 ? Math.min(3, Math.max(0.33, rec / all)) : 1;
  const drift = mu * DRIFT_SHRINK; // 추세는 절반만
  const R = rng(seed), n = lr.length, cols = Array.from({ length: K.steps }, () => []);
  let win = 0, loss = 0;
  const up = tgtPct > 0 ? Math.log(1 + tgtPct / 100) : Infinity, dn = stopPct > 0 ? Math.log(1 - stopPct / 100) : -Infinity;
  for (let p = 0; p < K.paths; p++) {
    let x = 0, j = 0, hit = 0;
    while (j < K.steps) {
      const s = Math.floor(R() * (n - K.block));
      for (let b = 0; b < K.block && j < K.steps; b++, j++) {
        const k = s + b, d = (lr[k] - mu) * scale + drift;
        // 보수적: 한 봉에서 저가가 손절에 닿으면 손절 먼저 (고가·목표보다 먼저 봄)
        if (!hit && x + (loR[k] - mu) * scale + drift <= dn) hit = -1;
        else if (!hit && x + (hiR[k] - mu) * scale + drift >= up) hit = 1;
        x += d; cols[j].push(x);
      }
    }
    if (hit > 0) win++; else if (hit < 0) loss++;
  }
  const bands = Object.fromEntries(K.qs.map(q => [q, []]));
  for (const c of cols) { c.sort((a, b) => a - b); for (const q of K.qs) bands[q].push(+(px * Math.exp(qOf(c, q))).toPrecision(8)); }
  return { bands, steps: K.steps, paths: K.paths, scale: +scale.toFixed(2), ...(stopPct > 0 && tgtPct > 0 ? { pWin: Math.round(win / K.paths * 100), pLoss: Math.round(loss / K.paths * 100) } : {}) };
}

// 한 코인 자료 모으기 (빗썸 공개 차트만, AI 0원). plan: 회의 점수판의 {sp, tp} 가 있으면 그 손절·목표
export async function simViewOf(api, market, rt, plan = null) {
  const c5 = normCandles(await api.candles(market, 5, 200));
  const bars = await history5(api, market, c5);
  const px = bars.at(-1)?.close;
  if (!(px > 0)) throw new Error('차트를 받지 못했어요');
  const ref = simScalpRef(bars, rt, px);
  const stopPct = plan?.sp || ref.stopPct, tgtPct = plan?.tp || ref.targetPct;
  const fan = fanOf(bars, px, { stopPct, tgtPct });
  const rows = ref.stopMap?.rows || [];
  const row = rows.length ? rows.reduce((a, b) => (Math.abs(b.stop - stopPct) < Math.abs(a.stop - stopPct) ? b : a)) : null;
  return { market, px, bars: bars.slice(-(FAN.show + 1)), fan, stopPct, tgtPct, stop: px * (1 - stopPct / 100), target: px * (1 + tgtPct / 100), ref, row, fromPlan: !!plan?.sp, hours: ref.stopMap?.hours ?? null };
}

// 캔버스에 그리기 (픽셀 느낌: 굵은 선, 단색). w·h 는 CSS 픽셀
export function drawSimChart(cv, v, { w = 340, h = 220, dpr = 1 } = {}) {
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#14171f'; c.fillRect(0, 0, w, h);
  const past = v.bars, f = v.fan, nP = past.length, nF = f ? f.steps : 0, N = nP + nF;
  const ys = [...past.flatMap(b => [b.high, b.low]), v.stop, v.target, ...(f ? [...f.bands[10], ...f.bands[90]] : []), ...(v.ref?.boxHi ? [v.ref.boxHi] : [])].filter(Number.isFinite);
  let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo) * 0.06 || hi * 0.002; lo -= pad; hi += pad;
  const L = 4, Rt = 58, T = 6, B = 16, pw = w - L - Rt, ph = h - T - B, bw = pw / N;
  const X = i => L + (i + 0.5) * bw, Y = p => T + (hi - p) / (hi - lo) * ph;
  // 지금 경계
  c.fillStyle = '#1b2030'; c.fillRect(X(nP - 0.5), T, pw - (X(nP - 0.5) - L), ph);
  // 범위 (90%·50%)
  if (f) {
    const band = (a, b, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(X(nP - 1), Y(v.px)); f.bands[a].forEach((p, i) => c.lineTo(X(nP + i), Y(p))); for (let i = nF - 1; i >= 0; i--) c.lineTo(X(nP + i), Y(f.bands[b][i])); c.lineTo(X(nP - 1), Y(v.px)); c.fill(); };
    band(90, 10, 'rgba(143,208,255,.16)'); band(75, 25, 'rgba(143,208,255,.32)');
    c.strokeStyle = '#8fd0ff'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(nP - 1), Y(v.px)); f.bands[50].forEach((p, i) => c.lineTo(X(nP + i), Y(p))); c.stroke(); c.setLineDash([]);
  }
  // 봉
  past.forEach((b, i) => {
    const upC = b.close >= b.open, col = upC ? '#ff5a5a' : '#4a8cff';
    c.fillStyle = col; c.fillRect(Math.round(X(i)) - 0.5, Y(b.high), 1, Math.max(1, Y(b.low) - Y(b.high)));
    const t = Y(Math.max(b.open, b.close)), bt = Y(Math.min(b.open, b.close));
    c.fillRect(Math.round(X(i) - bw * 0.35), t, Math.max(1, Math.round(bw * 0.7)), Math.max(1, bt - t));
  });
  // 선 + 오른쪽 이름표
  c.font = '9px monospace'; c.textBaseline = 'middle';
  const line = (p, col, txt, dash = [5, 3]) => { if (!Number.isFinite(p)) return; const y = Math.round(Y(p)) + 0.5; c.strokeStyle = col; c.lineWidth = 1; c.setLineDash(dash); c.beginPath(); c.moveTo(L, y); c.lineTo(L + pw, y); c.stroke(); c.setLineDash([]); c.fillStyle = col; c.fillRect(L + pw + 2, y - 6, Rt - 4, 12); c.fillStyle = '#10131a'; c.fillText(txt, L + pw + 4, y); };
  line(v.ref?.boxHi, '#ffd84a', '박스 상단', [2, 3]);
  line(v.target, '#5ee07a', `목표+${v.tgtPct}%`);
  line(v.stop, '#ff7a7a', `손절-${v.stopPct}%`);
  line(v.px, '#e8e8f0', '지금', []);
  // 아래 시간 표시
  c.fillStyle = '#9aa4b2'; c.textBaseline = 'alphabetic';
  c.fillText(`-${(nP - 1) * 5}분`, L, h - 4); c.fillText('지금', X(nP - 1) - 10, h - 4); if (nF) c.fillText(`+${nF * 5}분`, L + pw - 24, h - 4);
  return { lo, hi };
}

// 아래 설명 줄 (화면 글자)
export function simViewLines(v, sgn = n => (n > 0 ? '+' : '') + n) {
  const f = v.fan, out = [];
  if (f) {
    const pct = p => sgn(+((p / v.px - 1) * 100).toFixed(2));
    out.push(`🔮 ${f.steps * 5}분 뒤 가격: 가운데 ${pct(f.bands[50].at(-1))}% · 절반은 ${pct(f.bands[25].at(-1))}~${pct(f.bands[75].at(-1))}% · 열에 아홉은 ${pct(f.bands[10].at(-1))}~${pct(f.bands[90].at(-1))}%`);
    if (f.pWin != null) out.push(`🎯 시뮬 경로 ${f.paths}개: 목표 먼저 ${f.pWin}% · 손절 먼저 ${f.pLoss}% · 60분 안에 둘 다 안 닿음 ${100 - f.pWin - f.pLoss}%`);
  }
  if (v.row) out.push(`📜 지난 ${v.hours ?? '?'}시간 실제 봉 (손절 -${v.row.stop}% / 목표 +${v.row.target}%): 목표 먼저 ${v.row.pWin}% · 손절 먼저 ${v.row.pLoss}% · 20분 안 흔들림 손절 ${v.row.pNoise20}%`);
  const r = v.ref || {};
  const tags = [
    r.breakout ? `⚡ 박스 돌파 +${r.breakout.upPct}% (거래대금 ${r.breakout.volX}배${r.breakout.late ? ', 늦음' : ''})` : '',
    r.squeeze?.fired ? `🗜 스퀴즈 해제 (${r.squeeze.onBars}봉 압축 → ${r.squeeze.agoBars ? `${r.squeeze.agoBars * 5}분 전` : '방금'} 풀림)` : r.squeeze?.on ? '🗜 압축 중' : '',
    r.weather ? `🌤 변동성 ${r.weather.word}` : '',
  ].filter(Boolean);
  if (tags.length) out.push(tags.join(' · '));
  out.push(`손절·목표: ${v.fromPlan ? '회의 점수판 계획' : '시완 추천'} · 범위는 최근 움직임을 이어 붙인 시뮬이라 예측이 아니에요 (추세 절반만 반영, 변동성 ×${f?.scale ?? 1})`);
  return out;
}
