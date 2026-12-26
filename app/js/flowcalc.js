// ⚡ v228.45 체결 몰림 계산 (순수 · AI 0원 · 유진 데스크가 이미 모으는 빗썸 체결 dkFl 그대로)
//  체결 한 건: { t(ms), v(원), b(1 매수 · 0 매도 · −1 모름), p(가격) }
//  · 30초 창: 거래대금 · 매수 비율(br) · 창 첫 체결가 → 지금까지 오른 % (mv)
//  · 기준(평소 30초 거래대금): 데스크 10초 표본(60초 거래대금 · 최대 1시간) 중앙값 ÷ 2 · 표본 30개 아래면 모름(null)
//  · 몰림: br ≥ 0.7 · 거래대금 ≥ 기준 × 3 · 막 오르기 시작 (0 < mv < 0.5%)
//  지훈 매도 쪽 흐름(다른 가지)과 따로 · 여기는 계산만 (주문·저장 없음)
export const FC = Object.freeze({ win: 30e3, br: 0.7, vm: 3, mvMax: 0.5, sampMin: 30, minN: 5 });
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };

// 30초 창 (끝에서 거꾸로 · 미래 체결은 뺌)
export function flowWin(buf = [], now = Date.now(), win = FC.win) {
  let val = 0, buy = 0, kn = 0, n = 0, p0 = 0, p1 = 0;
  for (let i = buf.length - 1; i >= 0; i--) {
    const x = buf[i]; if (!x || !fin(x.t)) continue;
    if (x.t > now) continue;
    if (now - x.t > win) break;
    const v = +x.v || 0; val += v; n++;
    if (x.b === 0 || x.b === 1) { kn += v; if (x.b === 1) buy += v; }
    if (x.p > 0) { if (!p1) p1 = +x.p; p0 = +x.p; } // 거꾸로 돌아서 p0 = 창 첫 체결 · p1 = 마지막
  }
  return { val: Math.round(val), buy: Math.round(buy), br: kn > 0 ? r3(buy / kn) : null, n, p0, p1 };
}
// 평소 30초 거래대금 (60초 표본 중앙값 ÷ 2) · 모르면 null
export function flowBase30(samples = [], min = FC.sampMin) {
  const xs = (samples || []).filter(x => fin(x) && x > 0);
  if (xs.length < min) return null;
  const m = med(xs); return m > 0 ? m / 2 : null;
}
// 몰림 판단: { ok, br, vm(기준 배수), mv(창 첫 체결 → 지금 %), val, why }
//  o: { base30, px, br, vm, mvMax } (br·vm 은 🔧 자동 조정 값을 넘김 · 기본 0.7·3)
export function flowBurst(buf = [], now = Date.now(), o = {}) {
  const w = flowWin(buf, now, o.win || FC.win), brK = fin(o.br) ? o.br : FC.br, vmK = fin(o.vm) ? o.vm : FC.vm, mvMax = fin(o.mvMax) ? o.mvMax : FC.mvMax;
  const base = +o.base30 > 0 ? +o.base30 : null, px = +o.px > 0 ? +o.px : w.p1;
  const vm = base ? r3(w.val / base) : null, mv = w.p0 > 0 && px > 0 ? r3((px / w.p0 - 1) * 100) : null;
  const out = { ok: false, br: w.br, vm, mv, val: w.val, n: w.n };
  if (w.n < FC.minN) return { ...out, why: `30초 체결 ${w.n}건 (적음)` };
  if (!base) return { ...out, why: '평소 거래대금 모름' };
  if (!(w.br >= brK)) return { ...out, why: `매수 비율 ${w.br ?? '—'} < ${brK}` };
  if (!(vm >= vmK)) return { ...out, why: `거래대금 ×${vm} < ×${vmK}` };
  if (!(mv > 0)) return { ...out, why: '아직 안 오름' };
  if (!(mv < mvMax)) return { ...out, why: `이미 ${mv}% 오름 (≥ ${mvMax}%)` };
  return { ...out, ok: true, why: '' };
}
