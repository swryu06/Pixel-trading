// 💪 v196 매수 강도 (코드 · AI 0원) — 대표님: "규칙이 엄격하면 ㅂㄹ"
//  ① ⚙ buyStrength: 'safe' 🛡 신중 | 'normal' ⚖ 보통 (기본) | 'aggr' 🔥 공격 — v195/v196 문턱 4개를 한 번에 정함
//     📐 기대 문턱(후보·토론 바닥 · 비용 뺀 EV)  0.15 / 0.08 / 0.03 %
//     🛑 한 번 손실 한도(⚙ maxLossPct 비우면 따라감) 1.5 / 2.0 / 2.5 %   (손절 폭 상한 SCALP.stopMax 는 그대로)
//     🎚 확신도 문턱                               60 / 50 / 45
//     🤝 자리 없을 때 토론 합의                     5/6 / 5/6 / 4/6
//     ⚙ maxLossPct 를 대표님이 직접 적으면 그 값이 이김 (가뭄 완화도 안 건드림)
//  ② 🌵 가뭄 자동 완화: 오토(자동 매수)에서 시장 열림 · 막힘 없음(브레이크·쉼·시간대) · 후보가 있는 회의가 이어졌는데
//     3시간(회의 사이 최대 30분만 셈) 새 매수가 없으면 한 단계 낮춤 (신중 → 보통 → 공격 · 공격 밑은 없음)
//     되돌림: 산 뒤 한 단계 · 연속 손실 2번이면 한 단계 · KST 날짜가 바뀌면 처음으로
//     절대 안 낮춤: 큰 악재 거부권 · 손실 한도 2.5% 위 · 하루 손실 브레이크 · 🧨 진짜 하락 · 손절 규칙 (이 파일은 위 4개 숫자만 바꿈)
//  ③ 📐 자동 맞춤: 확신도 문턱(v196 confgate)과 같은 방법을 기대 문턱에도 — 후보 줄(점수판 suEv · 규칙대로 팔았으면 xr) +
//     👻 확신도 관문에 막힌 '샀다면'(sue) · 40줄↑ · 날짜 5일↑ · 날짜 평균 · 지금보다 표준오차 1배 넘게 나을 때만 · 모드(dry/live) 따로
//     고르는 값은 고른 매수 강도 한 칸 이웃만 (0.03 · 0.05 · 0.08 · 0.12 · 0.15 · 0.20 중) · 확신도 문턱도 매수 강도 ±5 안에서만
import { load, save } from './store.js';
import { cgState, tuneBy } from './confgate.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => Math.round(x * 100) / 100;
export const BS_LEVELS = Object.freeze(['safe', 'normal', 'aggr']);
export const BS = Object.freeze({
  def: 'normal', key: 'buyStr', evKey: 'evTune',
  P: Object.freeze({ safe: Object.freeze({ ev: 0.15, loss: 1.5, conf: 60, cons: 5 }), normal: Object.freeze({ ev: 0.08, loss: 2.0, conf: 50, cons: 5 }), aggr: Object.freeze({ ev: 0.03, loss: 2.5, conf: 45, cons: 4 }) }),
  evMin: 0.03, confMin: 45, lossMax: 2.5, confStep: 5,
  dryMin: 180, gapMin: 30, lossN: 2,
  evs: Object.freeze([0.03, 0.05, 0.08, 0.12, 0.15, 0.2]), minRows: 40, minDays: 5, every: 20, keepMin: 0.3, seK: 1,
});
export const BS_KO = Object.freeze({ safe: '🛡 신중', normal: '⚖ 보통', aggr: '🔥 공격' });
export const bsLevel = cfg => (BS_LEVELS.includes(cfg?.buyStrength) ? cfg.buyStrength : BS.def);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// ⚙ maxLossPct 를 직접 적었으면 그 값 (0.5~5) · 비었으면 null (매수 강도 따라감)
export const lossOwn = cfg => { const v = cfg?.maxLossPct; return v != null && v !== '' && fin(+v) && +v > 0 ? clamp(+v, 0.5, 5) : null; };

// ── 🌵 가뭄 상태 ('buyStr' · 오늘만 · 백업 안 함) ─────────────────────────────
const fresh = now => ({ day: kstDay(now), relax: 0, dry: 0, lastT: null, loss: 0 });
export function bsState(now = Date.now()) {
  try { const s = load(BS.key, null); return s && typeof s === 'object' && s.day === kstDay(now) ? { ...fresh(now), ...s } : fresh(now); } catch { return fresh(now); }
}
// 날짜를 안 따지고 저장된 그대로 (🌵 날짜 바뀜 알림용) · 없으면 오늘 새것
const bsRaw = (now = Date.now()) => { try { const s = load(BS.key, null); return s && typeof s === 'object' && typeof s.day === 'string' ? { ...fresh(now), ...s } : fresh(now); } catch { return fresh(now); } };
const put = st => { try { save(BS.key, st); } catch { /* 저장 못 하면 다음에 다시 */ } memo = null; };
const maxRelax = pre => BS_LEVELS.length - 1 - BS_LEVELS.indexOf(pre);

// 회의 한 번 (순수 함수): ok = 오토 · 시장 열림 · 안 막힘 · 시간대 쉼 아님 · cand = 후보 있음
//  → { st, act: 'relax' | 'day' | null }
export function bsDryStep(st0, { now = Date.now(), ok = false, cand = false, pre = BS.def } = {}) {
  let st = { ...st0 }, act = null;
  if (st.day !== kstDay(now)) { act = st.relax > 0 ? 'day' : null; st = fresh(now); }
  if (ok && cand) {
    if (fin(st.lastT) && now > st.lastT) st.dry = (st.dry || 0) + Math.min((now - st.lastT) / 60e3, BS.gapMin);
    st.lastT = now;
  } else st.lastT = null; // 막혔거나 후보 없는 동안은 안 셈 (다음 회의부터 다시)
  if (st.dry >= BS.dryMin) {
    if ((st.relax || 0) < maxRelax(pre)) { st.relax = (st.relax || 0) + 1; st.dry = 0; act = 'relax'; }
    else st.dry = BS.dryMin; // 더 낮출 단계가 없음
  }
  st.dry = Math.round(st.dry * 10) / 10;
  return { st, act };
}
// 새로 삼 → 가뭄 끝 (한 단계 되돌림)
export function bsBuyStep(st0, now = Date.now()) {
  const st = st0.day === kstDay(now) ? { ...st0 } : fresh(now), act = st.relax > 0 ? 'restore' : null;
  if (st.relax > 0) st.relax -= 1;
  st.dry = 0; st.lastT = now;
  return { st, act };
}
// 판 거래 → 연속 손실 2번이면 한 단계 되돌림
export function bsCloseStep(st0, pct, now = Date.now()) {
  const st = st0.day === kstDay(now) ? { ...st0 } : fresh(now); let act = null;
  if (!fin(pct)) return { st, act };
  st.loss = pct < 0 ? (st.loss || 0) + 1 : 0;
  if (st.loss >= BS.lossN && st.relax > 0) { st.relax -= 1; st.loss = 0; act = 'lose'; }
  return { st, act };
}

// ── 📐 자동 맞춤 (기대 문턱) ─────────────────────────────────────────────────
// 고른 매수 강도 한 칸 이웃: 신중 [0.12 0.15 0.2] · 보통 [0.05 0.08 0.12] · 공격 [0.03 0.05]
export const evNb = pre => { const i = BS.evs.indexOf(BS.P[pre].ev); return BS.evs.slice(Math.max(0, i - 1), i + 2); };
export const confNb = pre => [Math.max(BS.confMin, BS.P[pre].conf - BS.confStep), BS.P[pre].conf + BS.confStep];
export const evTuneState = () => { try { const s = load(BS.evKey, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const mdOf = cfg => (cfg?.mode === 'live' ? 'live' : 'dry');
export function evTuned(pre, md = 'dry', ts = evTuneState()) { const x = ts?.[md], nb = evNb(pre); return x && fin(x.ev) && x.n > 0 ? clamp(x.ev, nb[0], nb[nb.length - 1]) : null; }
export function confTuned(pre, md = 'dry', cs = cgState()) { const nb = confNb(pre); return cs && fin(cs.thr) && cs.n > 0 && (!cs.mode || cs.mode === md) ? clamp(cs.thr, nb[0], nb[1]) : null; }

// 줄: 점수판 TEAM(📐 suEv · xr 채점됨 · md) + 👻 확신도 관문 막힘(sue · pct/sim · md) → [{ at, ev, pct }] (같은 코인 15분 안 👻 는 점수판 줄과 겹쳐 뺌)
export function evRows(preds = [], gs = [], mode = null) {
  const okM = m => !mode || (m || 'dry') === mode;
  const a = (preds || []).filter(p => p?.src === 'TEAM' && fin(p.suEv) && fin(p.xr) && okM(p.md)).map(p => ({ at: +p.at || Date.parse(p.at), ev: p.suEv, pct: p.xr, m: p.market }));
  const near = g => a.some(r => r.m === g.market && Math.abs(r.at - g.at) < 15 * 60e3);
  const b = (gs || []).filter(g => fin(g?.sue) && okM(g.md) && !near(g)).map(g => ({ at: g.at, ev: g.sue, pct: fin(g.pct) ? g.pct : g.sim, m: g.market })).filter(r => fin(r.pct));
  return [...a, ...b].filter(r => fin(r.at)).sort((x, y) => x.at - y.at).map(({ at, ev, pct }) => ({ at, ev, pct }));
}
export function evTune(rows = [], cur = BS.P[BS.def].ev, cands = BS.evs) {
  const t = tuneBy(rows, cands, cur, r => r.ev, { keepMin: BS.keepMin, minDays: BS.minDays, seK: BS.seK });
  return { ev: t.thr, best: t.best, table: t.table, n: rows.length };
}
// 20줄 늘 때마다 (40줄↑) · 모드 따로 · 고른 매수 강도 이웃 안에서만 → 바뀌면 { from, to, n, changed }
export function evMaybe(preds, gs, { now = Date.now(), mode = 'dry', pre = BS.def } = {}) {
  if (mode === 'hand') return null;
  const all = evTuneState(), st = all[mode] || {}, rows = evRows(preds, gs, mode);
  const n0 = rows.length < (st.n || 0) || (st.pre && st.pre !== pre) ? 0 : (st.n || 0); // 기록이 줄었거나 매수 강도를 바꿨으면 다시 셈
  if (rows.length < BS.minRows || rows.length - n0 < BS.every) return null;
  const from = evTuned(pre, mode, all) ?? BS.P[pre].ev, t = evTune(rows, from, evNb(pre));
  save(BS.evKey, { ...all, [mode]: { ev: t.ev, n: rows.length, at: now, pre, table: t.table } }); memo = null;
  return { from, to: t.ev, n: rows.length, changed: t.ev !== from };
}

// ── 지금 쓸 숫자 ─────────────────────────────────────────────────────────────
//  relax: false 면 가뭄 완화 없이 고른 매수 강도 그대로 (1년 시험 계산 등)
export function bsKnobs(cfg = {}, { relax = true, now = Date.now(), st = null, ts = null, cs = null } = {}) {
  const pre = bsLevel(cfg), pi = BS_LEVELS.indexOf(pre), s = st || bsState(now), md = mdOf(cfg);
  const rx = relax ? clamp(fin(s.relax) ? s.relax : 0, 0, maxRelax(pre)) : 0, eff = BS_LEVELS[pi + rx];
  const P0 = BS.P[pre], P1 = BS.P[eff];
  const evT = evTuned(pre, md, ts || evTuneState()), cfT = confTuned(pre, md, cs || cgState());
  const ev = r2(Math.max(BS.evMin, (evT ?? P0.ev) + P1.ev - P0.ev));
  const conf = Math.max(BS.confMin, (cfT ?? P0.conf) + P1.conf - P0.conf);
  const own = lossOwn(cfg), loss = own ?? Math.min(BS.lossMax, P1.loss);
  return { pre, eff, relax: rx, ev, conf, loss, cons: P1.cons, evT, cfT, own: own != null, dry: Math.round(s.dry || 0) };
}
// 엔진이 지금 설정을 알려 둠 → 설정을 안 넘기는 곳(📐 suWorth 등)이 씀 (2초 기억)
let CUR = null, memo = null;
export function bsSet(cfg) { CUR = cfg || null; memo = null; }
export function bsNow(now = Date.now()) {
  if (memo && now - memo.at < 2000 && now >= memo.at) return memo.k;
  const k = bsKnobs(CUR || {}, { now }); memo = { at: now, k }; return k;
}
export const bsReset = () => { memo = null; };
export function bsLine(k) {
  const rel = k.relax ? ` · 🌵 가뭄 완화 ${BS_KO[k.pre]} → ${BS_KO[k.eff]}` : '';
  return `매수 강도 ${BS_KO[k.pre]}${rel} · 📐 기대 문턱 +${k.ev}% · 🛑 손실 한도 ${k.loss}%${k.own ? ' (직접 정함)' : ''} · 🎚 확신도 문턱 ${k.conf} · 🤝 자리 없으면 합의 ${k.cons}/6↑`;
}
export function tuneLine(k) {
  const out = [];
  if (fin(k.evT) && k.evT !== BS.P[k.pre].ev) out.push(`기대 문턱 ${BS.P[k.pre].ev} → ${k.evT}`);
  if (fin(k.cfT) && k.cfT !== BS.P[k.pre].conf) out.push(`확신도 문턱 ${BS.P[k.pre].conf} → ${k.cfT}`);
  return out.length ? `자동 맞춤: ${out.join(' · ')}` : '';
}

// ── 엔진 메서드 ─────────────────────────────────────────────────────────────
const SAY = {
  relax: (k, b) => `🌵 3시간 매수 없음 → 기준 한 단계 낮춤 (${BS_KO[b.eff]} → ${BS_KO[k.eff]}: 📐 기대 +${k.ev}% · 🎚 확신도 ${k.conf} · 🛑 손실 한도 ${k.loss}% · 큰 악재·하루 손실 브레이크·진짜 하락·손절은 그대로)`,
  restore: k => `🌵 샀으니 기준 한 단계 되돌림 (${BS_KO[k.eff]} · 📐 기대 +${k.ev}% · 🎚 확신도 ${k.conf})`,
  lose: k => `🌵 연속 손실 ${BS.lossN}번 → 기준 한 단계 되돌림 (${BS_KO[k.eff]} · 📐 기대 +${k.ev}% · 🎚 확신도 ${k.conf})`,
  day: k => `🌵 날짜가 바뀌어 기준을 처음(${BS_KO[k.pre]})으로 되돌림`,
};
export const methods = {
  // 정기 회의마다 (cycle): snap 없음 = 막혀서 안 열림
  bsTick(snap, ph, now = Date.now()) {
    try {
      bsSet(this.cfg);
      const auto = (this.autoOn || this.scalpAuto) && this.cfg.mode !== 'hand';
      const ok = !!snap && auto && ph?.phase === 'trade' && !(this.hourPaused?.(now));
      const b = bsKnobs(this.cfg, { now }), r = bsDryStep(bsRaw(now), { now, ok, cand: !!snap?.picks?.length, pre: bsLevel(this.cfg) });
      put(r.st);
      if (r.act) { const k = bsKnobs(this.cfg, { now }); this.ui.say('ACE', SAY[r.act](k, b)); }
      return r.act;
    } catch { return null; }
  },
  bsBuy(now = Date.now()) {
    try { const r = bsBuyStep(bsRaw(now), now); put(r.st); if (r.act) this.ui.say('ACE', SAY.restore(bsKnobs(this.cfg, { now }))); return r.act; } catch { return null; }
  },
  bsClose(pct, now = Date.now()) {
    try { const r = bsCloseStep(bsRaw(now), pct, now); put(r.st); if (r.act) this.ui.say('ACE', SAY.lose(bsKnobs(this.cfg, { now }))); return r.act; } catch { return null; }
  },
  bsTune(preds, gs, now = Date.now()) {
    try {
      const pre = bsLevel(this.cfg), r = evMaybe(preds, gs, { now, mode: this.cfg.mode, pre });
      if (r?.changed) this.ui.say('ACE', `📐 자동 맞춤: 기대 문턱 ${r.from} → ${r.to} (채점된 ${r.n}줄 · 날짜마다 평균이 가장 좋은 문턱 · ${BS_KO[pre]} 한 칸 이웃 안 · 지금보다 확실히 나을 때만)`);
      return r;
    } catch { return null; }
  },
};
