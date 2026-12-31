// 🎯 v228.218 태오 목표 올리기 (대표님 확정 규칙 · 연습 → 증명되면 실전 · 코드 · AI 0원)
//  태오가 회의(대기 작전 결재 포함)에서 목표를 올리자고 한 매수마다, 산 뒤 같은 1분봉으로 [기존 목표]와 [올린 목표]를 나란히 다시 계산
//  상한 (가장 낮은 값): 태오가 적은 값 · 기존 목표 % × 1.3 · 코드로 확인된 매도벽 −0.1% · 절대 +2.5% · 손절·금액은 안 바꿈
//  계산: rplan.rpSim (수수료·슬리피지 왕복 뺌 · 한 봉에서 손절과 목표가 겹치면 손절 · 일부 익절·더 들고 가기·매도 회의는 안 셈)
//  실전 (모두): 30회↑ · 첫 줄부터 7일↑ · 도달률 하락 ≤ 5%p · 평균 순수익 +15%↑ (기존 평균 ≤ 0 이면 올린 쪽 > 0 이고 +0.05%p↑) · 역전 손실률 ≤ 20%
//   역전 손실률 = 원래 목표에 닿았던 건 중 올린 탓에 순손실로 끝난 비율
//  되돌림: 실전 최근 15회 역전 손실률 > 20% → 연습 (그 뒤 기록만으로 다시 증명) · 15회 전이라도 역전 손실 4번이면 (15회 중 20% 를 이미 넘음) 바로
//  ⚙ tgtUp 'auto'(기본) | 'shadow' 기록만 | 'off' · 저장 'tgtUpSt' (💾 LEVER_KEYS) · 거래·주문 기록엔 손 안 댐 · engine.js 안 바꿈
import { load, save } from './store.js';
import { roundTripPct } from './risk.js';
import { SCALP } from './sim.js';
import { rpSim, barsOf } from './rplan.js';
import { wallOn } from './neutcap.js';

export const TU = Object.freeze({
  key: 'tgtUpSt', x: 1.3, wall: 0.1, abs: 2.5, minUp: 0.02,
  need: 30, days: 7, hitDrop: 5, gain: 0.15, gain0: 0.05, rev: 0.2, liveN: 15, liveBad: 4,
  keep: 400, pendMax: 60, openMs: 2 * 86400e3, lagMs: 2 * 60e3, maxMs: 16 * 3600e3, everyMs: 60e3,
});
export const TU_MODES = ['auto', 'shadow', 'off'];
export const tuMode = cfg => (TU_MODES.includes(cfg?.tgtUp) ? cfg.tgtUp : 'auto');
export const TU_RULE = ' 목표가 너무 낮다고 데이터로 보이면 target 에 올린 목표 가격(원)을 적으세요 (다른 사람과 달리 당신만 올리기를 적을 수 있고, 코드가 상한을 지켜 연습으로 비교합니다 · 손절 넓히기와 크기 ×1 위는 안 받음).';
const fin = Number.isFinite, r3 = v => Math.round(v * 1000) / 1000, DAY = 86400e3;
const BY = { ask: '태오가 적은 값', x: '기존의 1.3배', wall: '매도벽 바로 앞', abs: '+2.5% 한도' };

// ── 올린 목표 (순수): px 지금 값 · o 기존 목표 % · askPct 태오 목표 % → { o, u, by } | null (올릴 수 없음)
export function tuRaise({ px, o, askPct, pick = null }) {
  if (!(px > 0) || !(o > 0) || !(askPct > o)) return null;
  let u = askPct, by = 'ask';
  if (o * TU.x < u) { u = o * TU.x; by = 'x'; }
  if (TU.abs < u) { u = TU.abs; by = 'abs'; }
  const w = pick ? wallOn({ ...pick, ticker: { ...(pick.ticker || {}), price: px } }, px * (1 + u / 100) / (1 - TU.wall / 100)) : null;
  if (w) { const v = (w.p * (1 - TU.wall / 100) / px - 1) * 100; if (v < u) { u = v; by = 'wall'; } }
  u = Math.floor(u * 1000 + 1e-6) / 1000; // 상한 위로 안 넘게 내림
  return u >= o + TU.minUp ? { o: r3(o), u, by } : null;
}

// ── 저장 { rows, pend, open: { id: … }, live: 0|1, from(이 때 뒤 기록만 증명에), at(바뀐 때), why } ─────
export function tuLoad() {
  let v = null; try { v = load(TU.key, null); } catch { v = null; }
  v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  return { ...v, rows: Array.isArray(v.rows) ? v.rows : [], pend: Array.isArray(v.pend) ? v.pend : [], open: v.open && typeof v.open === 'object' && !Array.isArray(v.open) ? v.open : {} };
}
export function tuSave(v, now = Date.now()) {
  try { v.rows = v.rows.slice(-TU.keep); v.pend = v.pend.slice(-TU.pendMax); for (const k of Object.keys(v.open)) if (!(now - v.open[k]?.t < TU.openMs)) delete v.open[k]; save(TU.key, v); } catch { /* 기록만 */ }
  return v;
}

// ── 성적 · 관문 (순수) ─────
const ok = r => r && fin(r.o?.n) && fin(r.u?.n);
export function tuStat(rows) {
  const R = (rows || []).filter(ok), n = R.length, avg = k => (n ? r3(R.reduce((a, r) => a + r[k].n, 0) / n) : 0), hit = k => (n ? R.filter(r => r[k].h).length / n * 100 : 0);
  const H = R.filter(r => r.o.h), rv = H.filter(r => r.u.n < 0).length;
  return { n, days: n ? (Math.max(...R.map(r => r.t)) - Math.min(...R.map(r => r.t))) / DAY : 0, ao: avg('o'), au: avg('u'), ho: hit('o'), hu: hit('u'), hn: H.length, rv, rr: H.length ? rv / H.length : null };
}
const proofRows = (v, mode) => v.rows.filter(r => !r.lv && (r.md || 'dry') === mode && r.t >= (+v.from || 0));
export function tuGate(s) {
  const no = [];
  if (s.n < TU.need) no.push(`${s.n}/${TU.need}회`);
  if (s.days < TU.days) no.push(`${Math.floor(s.days)}/${TU.days}일`);
  if (s.ho - s.hu > TU.hitDrop + 1e-9) no.push(`도달률 −${(s.ho - s.hu).toFixed(1)}%p (한도 −${TU.hitDrop}%p)`);
  if (!(s.ao > 0 ? s.au >= s.ao * (1 + TU.gain) - 1e-9 : s.au > 0 && s.au - s.ao >= TU.gain0 - 1e-9)) no.push(s.ao > 0 ? `순수익 ${Math.round((s.au / s.ao - 1) * 100)}% (필요 +${TU.gain * 100}%)` : `순수익 ${s.au}% (필요 플러스이고 +${TU.gain0}%p)`);
  if (s.rr == null) no.push('원래 목표에 닿은 건 없음'); else if (s.rr > TU.rev + 1e-9) no.push(`역전 손실 ${Math.round(s.rr * 100)}% (한도 ${TU.rev * 100}%)`);
  return { ok: !no.length, no };
}
const liveRows = (v, mode) => v.rows.filter(r => r.lv && (r.md || 'dry') === mode && r.t >= (+v.at || 0)).slice(-TU.liveN);
export function tuBad(v, mode) { const s = tuStat(liveRows(v, mode)); return s.rv >= TU.liveBad || (s.n >= TU.liveN && s.rr != null && s.rr > TU.rev + 1e-9) ? s : null; }
// 연습 ↔ 실전 (바뀌면 말 한 줄) · 모드(가상/실전 매매)가 다르면 실전 아님
export function tuJudge(v, cfg, now = Date.now()) {
  const mode = cfg?.mode || 'dry', m = tuMode(cfg);
  if (v.live && v.lm === mode) {
    const b = tuBad(v, mode);
    if (b) { v.live = 0; v.from = now; v.at = now; return `↩ 태오 목표 올리기: 실전 최근 ${b.n}회 중 원래 목표에 닿은 ${b.hn}건에서 역전 손실 ${b.rv}건 → 연습으로 되돌림 (지금부터 다시 모아 증명)`; }
    return '';
  }
  if (m !== 'auto' || mode === 'hand') return '';
  const s = tuStat(proofRows(v, mode));
  if (!tuGate(s).ok) return '';
  v.live = 1; v.lm = mode; v.at = now;
  return `🟢 태오 목표 올리기: 기준을 모두 넘어 실전으로 (${s.n}회 · 평균 ${s.ao}% → ${s.au}% · 역전 손실 ${Math.round(s.rr * 100)}%) · 손절과 금액은 그대로`;
}
export const tuOn = (v, cfg) => tuMode(cfg) === 'auto' && !!v.live && v.lm === (cfg?.mode || 'dry');

// 1분봉으로 두 목표를 나란히 → 줄 | null (봉 모자람)
export function tuGrade(p, bars) {
  const run = target => { const r = rpSim(bars, { from: p.from, e: p.e, stop: p.s, target, time: p.tm, off: 0, sizeX: 1, rt: p.rt }); return r ? { n: r.net, w: r.why, h: r.why === 'target' ? 1 : 0, x: +r.px } : null; };
  const o = run(p.o), u = run(p.u); if (!o || !u) return null;
  return { t: p.from, id: p.id, m: p.m, ...(p.mno ? { mno: p.mno } : {}), md: p.md, e: p.e, s: p.s, rt: p.rt, to: p.o, tu: p.u, by: p.by, o, u, ...(fin(p.act) ? { act: p.act } : {}), ...(o.h && u.n < 0 ? { rv: 1 } : {}), ...(p.lv ? { lv: 1 } : {}) };
}

// ── 엔진에 붙이기 (simpass 설치 자리) ─────
export function tuInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.tuInst) return;
  P.tuInst = 1;
  const p0 = P.propose, c0 = P.closeAsk, r0 = P.rpClose, k0 = P.rpTick;
  // 회의에서 태오가 적은 올린 목표 (%) 를 계획에 붙임
  if (typeof p0 === 'function') P.propose = Object.assign(async function (res, ...a) {
    try {
      const ask = +res?.guard?.team?.AGGR?.haiku?.target, ref = +res?.pick?.ticker?.price;
      if (res?.plan && !res.plan.wt /* 🧱 벽 아래로 낮춘 목표는 안 올림 */ && tuMode(this.cfg) !== 'off' && this.cfg?.mode !== 'hand' && !res.bigIn && ask > ref && ref > 0) res.plan = { ...res.plan, tu: { a: r3((ask / ref - 1) * 100), pick: { aw: res.pick.aw, ticker: { price: ref, value24hKRW: res.pick.ticker.value24hKRW } } } };
    } catch { /* 예전 그대로 */ }
    return p0.call(this, res, ...a);
  }, p0);
  // 주문 직전: 상한을 셈 · 실전이면 목표만 올림 · 연습이면 기록만
  if (typeof c0 === 'function') P.closeAsk = function (answer, ...a) {
    try {
      const pd = this.st?.pending, q = pd?.plan?.tu;
      if (q) {
        delete pd.plan.tu;
        const px = +pd.price > 0 ? +pd.price : +q.pick?.ticker?.price, r = answer && answer !== '반려' && pd.scalp && !pd.topUp && !pd.big4 ? tuRaise({ px, o: +pd.targetPct, askPct: q.a, pick: q.pick }) : null;
        if (r) {
          const v = tuLoad(), on = tuOn(v, this.cfg);
          v.open[pd.id] = { t: Date.now(), o: r.o, u: r.u, by: r.by, ...(on ? { lv: 1 } : {}) }; tuSave(v);
          if (on) { pd.targetPct = r.u; if (pd.target > 0) pd.target = px * (1 + r.u / 100); }
          this.ui?.say?.('AGGR', `🎯 ${pd.name}: 목표 +${r.o}% → +${r.u}% (${BY[r.by]}까지) ${on ? '올려서 삽니다' : '연습 비교 (주문 목표는 그대로)'}`);
        }
      }
    } catch { /* 주문 그대로 */ }
    return c0.call(this, answer, ...a);
  };
  // 다 팔면 채점 대기 줄로
  if (typeof r0 === 'function') P.rpClose = function (pos, f, now = Date.now(), pct = null) {
    try {
      const v = tuLoad(), q = pos && v.open[pos.id];
      if (q) {
        delete v.open[pos.id];
        const s = pos.initStop > 0 && pos.entry > 0 ? (1 - pos.initStop / pos.entry) * 100 : 0, from = +pos.openedAt;
        if (s > 0 && from > 0) v.pend.push({ id: pos.id, m: pos.market, ...(pos.mno ? { mno: pos.mno } : {}), md: pos.mode || this.cfg?.mode || 'dry', from, tm: SCALP.maxMin, e: +pos.entry, s: r3(s), rt: r3(roundTripPct(this.cfg)), o: q.o, u: q.u, by: q.by, ...(fin(pct) ? { act: r3(pct) } : {}), ...(q.lv ? { lv: 1 } : {}) });
        tuSave(v, now);
      }
    } catch { /* 기록만 */ }
    return r0.call(this, pos, f, now, pct);
  };
  if (typeof k0 === 'function') P.rpTick = function (now = Date.now(), ...a) {
    try { if (now - (this.tuAt || 0) >= TU.everyMs && !this.tuBusy && this.api?.candles && tuMode(this.cfg) !== 'off') { this.tuAt = now; this.tuBusy = true; this.tuGradeOne(now).catch(() => {}).finally(() => { this.tuBusy = false; }); } } catch { this.tuBusy = false; }
    return k0.call(this, now, ...a);
  };
  P.tuGradeOne = async function (now = Date.now()) {
    const v = tuLoad(), end = x => x.from + x.tm * 60e3, p = v.pend.find(x => now >= end(x) + TU.lagMs && now - end(x) <= TU.maxMs);
    if (!p) { const k = v.pend.filter(x => now - end(x) <= TU.maxMs); if (k.length !== v.pend.length) { v.miss = (+v.miss || 0) + v.pend.length - k.length; v.pend = k; tuSave(v, now); } return null; }
    const late = now - p.from > 195 * 60e3, n = Math.min(200, Math.ceil(((late ? end(p) : now) - p.from) / 60e3) + 8);
    let raw; try { raw = await this.api.candles(p.m, 1, n, late ? new Date(end(p) + 60e3 + 9 * 3600e3).toISOString().slice(0, 19) : ''); } catch { return null; }
    const g = tuGrade(p, barsOf(raw)), w = tuLoad();
    w.pend = w.pend.filter(x => x.id !== p.id);
    if (g) w.rows.push(g); else w.miss = (+w.miss || 0) + 1;
    const say = tuJudge(w, this.cfg || {}, now); tuSave(w, now);
    if (say) this.ui?.say?.('AGGR', say);
    return g;
  };
}

// ── 화면 (기록 탭 카드 · 서버 → 폰은 숫자만) ─────
export function tuSum(cfg, v = tuLoad()) {
  const mode = cfg?.mode || 'dry', on = tuOn(v, cfg), s = tuStat(on ? liveRows(v, mode) : proofRows(v, mode)), g = on ? { no: [] } : tuGate(s), r1 = x => Math.round(x * 10) / 10;
  return { st: tuMode(cfg) === 'off' ? 'off' : on ? 'live' : tuMode(cfg) === 'shadow' ? 'only' : 'shadow', n: s.n, d: r1(s.days), ao: s.ao, au: s.au, ho: r1(s.ho), hu: r1(s.hu), hn: s.hn, rv: s.rv, w: v.pend.length + Object.keys(v.open).length, ms: +v.miss || 0, no: g.no.slice(0, 5),
    l: v.rows.filter(r => ok(r) && (r.md || 'dry') === mode).slice(-3).reverse().map(r => [r.t, String(r.m).replace(/^KRW-/, ''), r.to, r.tu, r.o.n, r.u.n, r.rv ? 1 : 0]) };
}
export function tuIn(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const num = v => (fin(+v) && v !== null ? +v : 0), o = { st: ['off', 'live', 'only', 'shadow'].includes(x.st) ? x.st : 'shadow' };
  for (const k of ['n', 'd', 'ao', 'au', 'ho', 'hu', 'hn', 'rv', 'w', 'ms']) o[k] = num(x[k]);
  o.no = (Array.isArray(x.no) ? x.no : []).filter(t => typeof t === 'string').slice(0, 5).map(t => t.slice(0, 60));
  o.l = (Array.isArray(x.l) ? x.l : []).filter(Array.isArray).slice(0, 3).map(r => [num(r[0]), String(r[1] || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12), ...r.slice(2, 7).map(num)]);
  return o;
}
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`, cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : ''), hm = t => new Date(t + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
export function tuCard(x, esc = s => String(s)) {
  if (!x) return '<p class="note">아직 기록이 없어요.</p>';
  const st = { off: '⚙ 꺼짐', live: '🟢 실전 (최근 15회)', only: '연습만 (⚙ 그림자)', shadow: `연습 ${x.n}/${TU.need}회 · ${Math.floor(x.d)}/${TU.days}일` }[x.st];
  return `<p class="note"><b>${st}</b>${x.w ? ` · 채점 대기 ${x.w}건` : ''}${x.ms ? ` · 봉이 모자라 못 셈 ${x.ms}건` : ''}</p>`
    + (x.n ? `<table class="sb"><tr><th></th><th>도달률</th><th>건당 순수익</th></tr><tr><td>기존 목표</td><td>${x.ho}%</td><td class="${cl(x.ao)}">${pc(x.ao)}</td></tr><tr><td>올린 목표</td><td>${x.hu}%</td><td class="${cl(x.au)}">${pc(x.au)}</td></tr></table><p class="note">역전 손실: 원래 목표에 닿은 ${x.hn}건 중 ${x.rv}건</p>` : '<p class="note">태오가 목표를 올리자고 한 매수가 다 팔린 뒤부터 쌓여요.</p>')
    + x.l.map(r => `<p class="note">${hm(r[0])} <b>${esc(r[1])}</b> 목표 +${r[2]}% → +${r[3]}% · 결과 ${pc(r[4])} → ${pc(r[5])}${r[6] ? ' · 역전 손실' : ''}</p>`).join('')
    + (x.n && x.no.length ? `<p class="note">아직 안 되는 까닭: ${x.no.map(esc).join(' · ')}</p>` : '');
}
