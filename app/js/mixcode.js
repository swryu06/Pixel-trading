// 💸 v228.213 해석·재정리 코드 템플릿 (대표님: "해석/재정리 Haiku → 코드 템플릿(0원) 대체") · 📈 민재 · 💰 재윤 · 📉 헌재
//  예전: 코드가 계산한 숫자를 Haiku 가 읽고 한 줄 해석(mixa.js) · 코드와 엇갈리면 한 번 더 정리(mixre.js) → 회의마다 직원당 최대 2번 호출
//  지금: 같은 숫자로 코드가 한 줄을 씀 (말풍선·노트·카드 모양 그대로 · AI 0원 · 기다림 없음)
//   · 점수는 코드 점수 그대로 (해석을 코드가 쓰면 '서로 다른 두 의견'이 아니므로 같은 쪽 가점도 엇갈림 재채점도 없음)
//   · 🤝 재정리 = 좋은 숫자와 나쁜 숫자가 같이 있는 후보를 한 줄로 정리
//  ⚙ mixTpl: 'on'(기본) · 'off' = 예전 Haiku 해석·재정리 그대로 (mixA·mixRe 설정과 증명 기록은 안 건드려서 그대로 이어짐)
import { MX_WHO, MX_KO, MX_ICON, mxMode, mxNums } from './mixa.js';
import { mrMode } from './mixre.js';

export const mtOn = cfg => cfg?.mixTpl !== 'off';
const fin = Number.isFinite;
const sg = v => (fin(+v) ? (v > 0 ? '+' : '') + v : '—');
const r2 = v => +(+v).toFixed(2);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 숫자 → 좋은 말(up) · 나쁜 말(dn) (중요한 순서 · 없는 숫자는 말하지 않음)
const READ = {
  TARO: (x, up, dn) => {
    if (x.valX >= 1.5 && x.ret5m > 0) up(`거래대금 ${r2(x.valX)}배에 상승`);
    if (x.valX >= 1.5 && x.ret5m < 0) dn(`거래대금 ${r2(x.valX)}배에 하락`);
    if (x.bo > 0) up(`1시간 박스 위 ${sg(r2(x.bo))}%`);
    if (x.ret15m >= 0.5) up(`15분 ${sg(r2(x.ret15m))}%`);
    if (x.ret15m <= -0.5) dn(`15분 ${sg(r2(x.ret15m))}%`);
    if (x.rsi >= 75) dn(`RSI ${Math.round(x.rsi)} 과열`);
    if (x.pos >= 95 && x.ret15m > 0) dn(`1시간 꼭대기 ${Math.round(x.pos)}%`);
    if (x.down1h === 1) dn('1시간 하락 추세');
    if (x.ema === 1) up('이평선(EMA20) 위');
    if (x.ema === 0) dn('이평선(EMA20) 아래');
    if (x.up10 >= 6 && x.ret5m > 0) up(`10분 양봉 ${x.up10}개`);
    if (x.up10 <= 3) dn(`10분 양봉 ${x.up10}개뿐`);
  },
  DIANA: (x, up, dn) => {
    if (x.valX >= 1.5 && x.ret5m > 0) up(`거래대금 ${r2(x.valX)}배에 상승`);
    if (x.valX >= 1.5 && x.ret5m < 0) dn(`거래대금 ${r2(x.valX)}배에 하락`);
    if (x.valX < 0.5) dn(`거래대금 ${r2(x.valX)}배로 한산`);
    if (x.spread >= 0.2) dn(`호가 차이 ${r2(x.spread)}%`);
    if (fin(x.kimchi) && fin(x.btcK)) { const g = r2(x.kimchi - x.btcK); if (g >= 1.5) dn(`김프 BTC보다 ${sg(g)}%p 과열`); if (g <= -1.5) dn(`김프 BTC보다 ${sg(g)}%p 매도 우위`); }
    if (x.volZ >= 2 && x.chg >= 0) up(`거래량 급증(z ${r2(x.volZ)})`);
    if (x.volZ >= 2 && x.chg < 0) dn(`거래량 급증(z ${r2(x.volZ)})에 하락`);
    if (x.imb >= 0.3) up(`매수벽 우위 ${sg(r2(x.imb))}`);
    if (x.imb <= -0.3) dn(`매도벽 우위 ${sg(r2(x.imb))}`);
  },
  LEVI: (x, up, dn) => {
    if (x.fund >= 0.03) dn(`펀딩비 ${x.fund}% 롱 과열`);
    if (x.fund <= -0.03) up(`펀딩비 ${x.fund}% 숏 쏠림`);
    if (x.oi >= 5 && x.ret > 0) dn(`미결제 ${sg(r2(x.oi))}% 레버리지 추격`);
    if (x.taker >= 1.1) up(`시장가 매수 ${r2(x.taker)}배`);
    if (x.taker <= 0.9) dn(`시장가 매도 우위 ${r2(x.taker)}배`);
    if (x.ls >= 2) dn(`롱숏 ${r2(x.ls)} 롱 쏠림`);
    if (x.ls <= 0.7) up(`롱숏 ${r2(x.ls)} 숏 쏠림`);
  },
};
const PLAIN = { // 눈에 띄는 숫자가 없을 때 (있는 숫자 하나는 보여 줌)
  TARO: x => (fin(x.ret15m) ? `15분 ${sg(r2(x.ret15m))}% 특이점 없음` : fin(x.q) ? `15분봉 차트 점수 ${sg(r2(x.q))}` : '차트 자료 부족'),
  DIANA: x => (fin(x.valX) ? `거래대금 ${r2(x.valX)}배 평범` : '수급 특이점 없음'),
  LEVI: x => (fin(x.fund) ? `펀딩비 ${x.fund}% 평범` : '바이낸스 선물 없음'),
};
export function mtRead(who, x = {}) {
  const u = [], d = [];
  READ[who]?.(x, t => u.push(t), t => d.push(t));
  return { u, d };
}
// 후보 하나 → { s 코드 점수, v 해석 한 줄, w? 재정리 한 줄(좋은·나쁜 숫자가 같이 있을 때) }
export function mtItem(who, it) {
  const s = +it.score || 0, x = mxNums(who, it.inp), { u, d } = mtRead(who, x);
  const [a, b] = s < 0 ? [d, u] : [u, d]; // 점수 쪽 숫자를 앞에
  const v = u.length && d.length ? `${a[0]} · 다만 ${b[0]}` : [...u, ...d].slice(0, 2).join(' · ') || PLAIN[who]?.(x) || '특이점 없음';
  const w = u.length && d.length ? `좋음 ${u[0]} ↔ 나쁨 ${d[0]} → ${s > 0 ? '좋은 쪽' : s < 0 ? '나쁜 쪽' : '비김'}` : '';
  return { s, v: v.slice(0, 60), ...(w ? { w: w.slice(0, 70) } : {}) };
}
// 회의 한 번: 직원 결과(reps) → { TARO?: { ok, live, code, map }, … } · ⚙ 해석 끔이면 null (예전 '끔'과 같음)
export function mtRun(cfg, reps = {}) {
  if (!mtOn(cfg) || mxMode(cfg) === 'off') return null;
  const out = {};
  for (const who of MX_WHO) {
    const its = (reps[who]?.items || []).filter(i => typeof i?.market === 'string');
    if (its.length) out[who] = { ok: true, live: true, code: 1, map: Object.fromEntries(its.map(i => [i.market, mtItem(who, i)])) };
  }
  return Object.keys(out).length ? out : null;
}
const nmOf = (ctx, m) => (ctx?.snap?.picks || []).find(p => p.market === m)?.name || String(m).replace(/^KRW-/, '');
const byAbs = r => Object.entries(r.map).sort((a, b) => Math.abs(b[1].s) - Math.abs(a[1].s));
// 말풍선 (예전 mxSay·mrSay 와 같은 모양)
export const mtSay = (r, ctx) => (r?.ok ? `🤝 코드 해석 (🟢 실전 · 코드 점수 · 0원): ${byAbs(r).slice(0, 3).map(([m, h]) => `${nmOf(ctx, m)} ${sg(h.s)} ${h.v}`).join(' · ')}` : '');
export function mtReSay(cfg, r, ctx) {
  if (!r?.ok || mrMode(cfg) === 'off') return '';
  const L = byAbs(r).filter(([, h]) => h.w);
  return L.length ? `🤝 합의·재정리 (✅ 실전 · 코드 0원): 숫자 엇갈림 ${L.length}개 정리 · ${L.slice(0, 3).map(([m, h]) => `${nmOf(ctx, m)} ${sg(h.s)} ${h.w}`).join(' · ')}` : '';
}
export const mtNote = (r, ctx) => (r?.ok ? { h: '🤝 코드 해석 (🟢 실전 · 코드 점수 · AI 0원) · 코드 숫자를 한 줄로', items: byAbs(r).map(([m, h]) => ({ t: `${nmOf(ctx, m)} 코드 ${sg(h.s)}점`, sub: [h.v, h.w].filter(Boolean).join(' / ') })) } : null);
// 📋 줄 · 카드 (v: 마지막 회의 한 줄 { T:[[이름,점수,말]], … })
export const mtHtml = cfg => `<p class="note mixa">${mxMode(cfg) === 'off' ? '🤝 코드 해석 (민재·재윤·헌재): ⚙ 끔' : '🤝 해석·재정리 (민재·재윤·헌재): 코드 템플릿 · AI 0원 · 코드 점수 그대로'}</p>`;
export function mtCard(cfg, v = null) {
  if (mxMode(cfg) === 'off') return '<p><b>⚙ 끔: 코드 점수만 (해석 말 없음 · 0원)</b></p>';
  const rows = MX_WHO.map(w => { const L = Array.isArray(v?.[w[0]]) ? v[w[0]] : [];
    return `<div><span>${esc(`${MX_ICON[w]} ${MX_KO[w]}`)}</span><b>코드 · 0원</b>${L.length ? `<small class="muted">${esc(L.map(r => `${r[0]} ${sg(r[1])} ${r[2]}`).join(' / '))}</small>` : ''}</div>`; }).join('');
  return `<p><b>💸 코드가 해석·재정리 (AI 0원)</b></p><div class="grid3">${rows}</div><p class="note">코드가 계산한 숫자를 코드가 한 줄로 풀어 써요. 점수는 코드 점수 그대로예요. 예전 Haiku 해석으로 돌리려면 ⚙ '해석·재정리 코드로'를 끔으로.</p>`;
}
