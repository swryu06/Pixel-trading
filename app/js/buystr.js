// 💪 v196 매수 강도 (코드 · AI 0원) — 대표님: "규칙이 엄격하면 ㅂㄹ"
//  ① ⚙ buyStrength: 'safe' 🛡 신중 | 'normal' ⚖ 보통 (기본) | 'aggr' 🔥 공격 — v195/v196 문턱 4개를 한 번에 정함
//     📐 기대 문턱(후보·토론 바닥 · 비용 뺀 EV)  0.15 / 0.08 / 0.03 %
//     🛑 한 번 손실 한도(⚙ maxLossPct 비우면 따라감) 1.5 / 2.0 / 2.5 %   (손절 폭 상한 SCALP.stopMax 는 그대로)
//     🎚 확신도 문턱                               60 / 50 / 45
//     🤝 자리 없을 때 토론 합의                     5/6 / 5/6 / 4/6
//     ⚙ maxLossPct 를 대표님이 직접 적으면 그 값이 이김 (가뭄 완화도 안 건드림)
//  ② 🌵 가뭄 자동 완화: 오토(자동 매수)에서 시장 열림 · 막힘 없음(브레이크·쉼·시간대) · 후보가 있는 회의가 이어졌는데
//     3시간(회의 사이 최대 30분만 셈) 새 매수가 없으면 한 단계 낮춤 (신중 → 보통 → 공격 · 공격 밑은 없음)
//     되돌림: 산 뒤 한 단계 (선발대·⚡ 빠른 돌파·추가 매수 포함) · 완화한 뒤 연속 손실 2번이면 한 단계 · KST 날짜가 바뀌면 한 단계
//     🔧 검사: 30분 넘게 회의가 비면(앱 꺼짐 등) 그 사이는 안 셈 · 후보 = 보호 장치·업비트 공지·💸 현금 점검 뒤 남은 것
//     절대 안 낮춤: 큰 악재 거부권 · 손실 한도 2.5% 위 · 하루 손실 브레이크 · 🧨 진짜 하락 · 손절 규칙 (이 파일은 위 4개 숫자만 바꿈)
//  ③ 📐 자동 맞춤: 확신도 문턱(v196 confgate)과 같은 방법을 기대 문턱에도 — 후보 줄(점수판 suEv · 규칙대로 팔았으면 xr) +
//     👻 확신도 관문에 막힌 '샀다면'(sue · 같은 코인 15분 안 점수판 줄이 있으면 그 줄만 · 모드 표시 없는 예전 줄은 안 씀) · 40줄↑ · 날짜 5일↑ · 날짜 평균 · 지금보다 표준오차 1배 넘게 나을 때만 · 모드(dry/live) 따로
//     고르는 값은 고른 매수 강도 한 칸 이웃만 (0.03 · 0.05 · 0.08 · 0.12 · 0.15 · 0.20 중) · 확신도 문턱도 매수 강도 ±5 안에서만
//     🔧 검사: 맞춘 값은 그때 매수 강도에서만 씀 (강도를 바꾸면 처음부터) · 🌵 가뭄 완화 중엔 낮춘 강도 기본값보다 엄하지 않게
import { load, save } from './store.js';
import { cgState, tuneBy, cg2On } from './confgate.js';
import { snOn } from './safetynet.js'; // 🛡 v201 안전망: 켜진 날은 매수 강도 🛡 신중 · 🌵 가뭄 완화 멈춤

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => Math.round(x * 100) / 100;
export const BS_LEVELS = Object.freeze(['safe', 'normal', 'aggr']);
export const BS = Object.freeze({
  def: 'normal', key: 'buyStr', evKey: 'evTune',
  P: Object.freeze({ safe: Object.freeze({ ev: 0.15, loss: 1.5, conf: 60, cons: 5 }), normal: Object.freeze({ ev: 0.08, loss: 2.0, conf: 50, cons: 5 }), aggr: Object.freeze({ ev: 0.03, loss: 2.5, conf: 45, cons: 4 }) }),
  evMin: 0.03, confMin: 45, confCap: 50, lossMax: 2.5, confStep: 5,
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
// 🔧 v196 검사: KST 날짜가 바뀌면 완화를 하루에 한 단계씩 되돌림 (지시대로 · 가뭄 시간·연속 손실은 새로)
export function bsRoll(s, now = Date.now()) {
  const t = kstDay(now);
  if (!s || typeof s !== 'object' || typeof s.day !== 'string') return fresh(now);
  if (s.day === t) return { ...fresh(now), ...s };
  const g = Math.round((Date.parse(t) - Date.parse(s.day)) / 864e5), r0 = fin(s.relax) ? s.relax : 0;
  return { ...fresh(now), relax: Math.max(0, r0 - (fin(g) && g >= 1 ? g : 1)) };
}
export function bsState(now = Date.now()) {
  try { return bsRoll(load(BS.key, null), now); } catch { return fresh(now); }
}
// 날짜를 안 따지고 저장된 그대로 (🌵 날짜 바뀜 알림용) · 없으면 오늘 새것
const bsRaw = (now = Date.now()) => { try { const s = load(BS.key, null); return s && typeof s === 'object' && typeof s.day === 'string' ? { ...fresh(now), ...s } : fresh(now); } catch { return fresh(now); } };
// 저장된 완화가 지금 매수 강도로 낮출 수 있는 칸보다 크면 (하루 중 강도를 바꿈) 그만큼으로
const fit = (st, pre) => { const m = maxRelax(pre); if (!fin(st.relax) || st.relax < 0) st.relax = 0; else if (st.relax > m) st.relax = m; return st; };
const put = st => { try { save(BS.key, st); } catch { /* 저장 못 하면 다음에 다시 */ } memo = null; };
const maxRelax = pre => BS_LEVELS.length - 1 - BS_LEVELS.indexOf(pre);

// 회의 한 번 (순수 함수): ok = 오토 · 시장 열림 · 안 막힘 · 시간대 쉼 아님 · cand = 후보 있음
//  → { st, act: 'relax' | 'day' | null }
export function bsDryStep(st0, { now = Date.now(), ok = false, cand = false, pre = BS.def } = {}) {
  let st = { ...st0 }, act = null;
  if (st.day !== kstDay(now)) { const r1 = bsRoll(st, now); act = (st.relax || 0) > 0 ? 'day' : null; st = r1; }
  fit(st, pre);
  if (ok && cand) {
    const gap = fin(st.lastT) && now > st.lastT ? (now - st.lastT) / 60e3 : null;
    if (gap != null && gap <= BS.gapMin) st.dry = (st.dry || 0) + gap; // 🔧 v196 검사: 30분 넘게 비면(앱 꺼짐 등) 그 사이는 안 셈
    st.lastT = now;
  } else st.lastT = null; // 막혔거나 후보 없는 동안은 안 셈 (다음 회의부터 다시)
  if (st.dry >= BS.dryMin) {
    if ((st.relax || 0) < maxRelax(pre)) { st.relax = (st.relax || 0) + 1; st.dry = 0; st.loss = 0; act = 'relax'; } // 🔧 v196 검사: 완화 전 손실 수는 안 셈
    else st.dry = BS.dryMin; // 더 낮출 단계가 없음
  }
  st.dry = Math.round(st.dry * 10) / 10;
  return { st, act };
}
// 새로 삼 → 가뭄 끝 (한 단계 되돌림)
export function bsBuyStep(st0, now = Date.now(), pre = BS.def) {
  const st = fit(bsRoll(st0, now), pre), act = st.relax > 0 ? 'restore' : null;
  if (st.relax > 0) st.relax -= 1;
  st.dry = 0; st.lastT = now;
  return { st, act };
}
// 판 거래 → 연속 손실 2번이면 한 단계 되돌림
export function bsCloseStep(st0, pct, now = Date.now(), pre = BS.def) {
  const st = fit(bsRoll(st0, now), pre); let act = null;
  if (!fin(pct)) return { st, act };
  st.loss = st.relax > 0 && pct < 0 ? (st.loss || 0) + 1 : 0; // 🔧 v196 검사: 완화 중 손실만 셈
  if (st.loss >= BS.lossN && st.relax > 0) { st.relax -= 1; st.loss = 0; act = 'lose'; }
  return { st, act };
}

// ── 📐 자동 맞춤 (기대 문턱) ─────────────────────────────────────────────────
// 고른 매수 강도 한 칸 이웃: 신중 [0.12 0.15 0.2] · 보통 [0.05 0.08 0.12] · 공격 [0.03 0.05]
export const evNb = pre => { const i = BS.evs.indexOf(BS.P[pre].ev); return BS.evs.slice(Math.max(0, i - 1), i + 2); };
export const confNb = pre => [Math.max(BS.confMin, BS.P[pre].conf - BS.confStep), BS.P[pre].conf + BS.confStep];
export const evTuneState = () => { try { const s = load(BS.evKey, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const mdOf = cfg => (cfg?.mode === 'live' ? 'live' : 'dry');
// 🔧 v196 검사: 그 매수 강도에서 맞춘 값만 (다른 강도에서 맞춘 값은 안 씀 · 확신도는 기준값 base 로 확인 · 예전 기록 base 없음 = 60)
export function evTuned(pre, md = 'dry', ts = evTuneState()) { const x = ts?.[md], nb = evNb(pre); return x && fin(x.ev) && x.n > 0 && x.pre === pre ? clamp(x.ev, nb[0], nb[nb.length - 1]) : null; }
export function confTuned(pre, md = 'dry', cs = cgState()) { const nb = confNb(pre); return cs && fin(cs.thr) && cs.n > 0 && (!cs.mode || cs.mode === md) && (fin(cs.base) ? cs.base : 60) === BS.P[pre].conf && (cs.f || 1) === (cg2On(md) ? 2 : 1) ? clamp(cs.thr, nb[0], nb[1]) : null; } // 🔧 v199 다른 식으로 배운 문턱은 안 씀

// 줄: 점수판 TEAM(📐 suEv · xr 채점됨 · md) + 👻 확신도 관문 막힘(sue · pct/sim · md) → [{ at, ev, pct }] (같은 코인 15분 안 👻 는 점수판 줄과 겹쳐 뺌)
export function evRows(preds = [], gs = [], mode = null) {
  const okM = m => !mode || m === mode; // 🔧 v196 검사: 모드 표시 없는 예전(v195) 줄은 어느 모드인지 몰라 안 씀
  // 🔧 v199: 실제 계획으로 채점한 줄(pg)만 · 예전 줄은 시완 계획(꼬리 닿으면 손절)으로 채점돼 자리 성적이 낮게 나왔음 → 안 씀
  const a = (preds || []).filter(p => p?.src === 'TEAM' && fin(p.suEv) && fin(p.xr) && p.pg && okM(p.md)).map(p => ({ at: +p.at || Date.parse(p.at), ev: p.suEv, pct: p.xr, m: p.market }));
  const near = g => a.some(r => r.m === g.market && Math.abs(r.at - g.at) < 15 * 60e3);
  const b = (gs || []).filter(g => fin(g?.sue) && g.pg && okM(g.md) && !near(g)) /* 🔧 v199 실제 매도 규칙으로 채점한 유령만 */.map(g => ({ at: g.at, ev: g.sue, pct: fin(g.pct) ? g.pct : g.sim, m: g.market })).filter(r => fin(r.pct));
  return [...a, ...b].filter(r => fin(r.at)).sort((x, y) => x.at - y.at).map(({ at, ev, pct }) => ({ at, ev, pct }));
}
export function evTune(rows = [], cur = BS.P[BS.def].ev, cands = BS.evs) {
  const t = tuneBy(rows, cands, cur, r => r.ev, { keepMin: BS.keepMin, minDays: BS.minDays, seK: BS.seK });
  return { ev: t.thr, best: t.best, table: t.table, n: rows.length, ...(t.rb ? { rb: t.rb } : {}) }; // 🧪 v207 운 거르기 (tuneBy 안에서)
}
// 20줄 늘 때마다 (40줄↑) · 모드 따로 · 고른 매수 강도 이웃 안에서만 → 바뀌면 { from, to, n, changed }
export function evMaybe(preds, gs, { now = Date.now(), mode = 'dry', pre = BS.def } = {}) {
  if (mode === 'hand') return null;
  const all = evTuneState(), st = all[mode] || {}, rows = evRows(preds, gs, mode);
  const n0 = rows.length < (st.n || 0) || (st.pre && st.pre !== pre) ? 0 : (st.n || 0); // 기록이 줄었거나 매수 강도를 바꿨으면 다시 셈
  if (rows.length < BS.minRows || rows.length - n0 < BS.every) return null;
  const from = evTuned(pre, mode, all) ?? BS.P[pre].ev, t = evTune(rows, from, evNb(pre));
  save(BS.evKey, { ...all, [mode]: { ev: t.ev, n: rows.length, at: now, pre, table: t.table, rb: t.rb || null } }); memo = null;
  return { from, to: t.ev, n: rows.length, changed: t.ev !== from };
}

// ── 지금 쓸 숫자 ─────────────────────────────────────────────────────────────
//  relax: false 면 가뭄 완화 없이 고른 매수 강도 그대로 (1년 시험 계산 등)
export function bsKnobs(cfg = {}, { relax = true, now = Date.now(), st = null, ts = null, cs = null } = {}) {
  const sn = relax && snOn(now), pre = sn ? 'safe' : bsLevel(cfg), pi = BS_LEVELS.indexOf(pre), s = st || bsState(now), md = mdOf(cfg); // 🛡 v201 안전망: 오늘만 🛡 신중 (고른 값은 그대로)
  const rx = relax && !sn ? clamp(fin(s.relax) ? s.relax : 0, 0, maxRelax(pre)) : 0, eff = BS_LEVELS[pi + rx];
  const P0 = BS.P[pre], P1 = BS.P[eff];
  const evT = evTuned(pre, md, ts || evTuneState()), cfT = confTuned(pre, md, cs || cgState());
  // 🌵 완화 중: 맞춘 값에서 강도 차이만큼 낮추되 낮춘 강도 기본값보다 엄하지 않게 (보통 → 공격이면 기대 0.03 · 확신도 45 이하)
  const ev = r2(Math.max(BS.evMin, rx ? Math.min((evT ?? P0.ev) + P1.ev - P0.ev, P1.ev) : (evT ?? P0.ev)));
  const conf = Math.max(BS.confMin, rx ? Math.min((cfT ?? P0.conf) + P1.conf - P0.conf, P1.conf) : (cfT ?? P0.conf));
  // 🎚 v228.214 대표님 "문턱 50": 확신도 문턱은 50 을 안 넘음 (매수 강도 신중·자동 맞춤이 올려도) · 50 아래로 내려간 값은 그대로 · 🛡 안전망 켜진 날은 예전 그대로 60
  const conf50 = cfg?.conf50 === 'on' && !sn && conf > BS.confCap;
  const own = lossOwn(cfg), loss = own ?? Math.min(BS.lossMax, P1.loss);
  return { pre, eff, relax: rx, ev, conf: conf50 ? BS.confCap : conf, ...(conf50 ? { conf0: conf } : {}), loss, cons: P1.cons, evT, cfT, own: own != null, dry: Math.round(s.dry || 0), ...(sn ? { sn: true } : {}) };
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
  const rel = (k.relax ? ` · 🌵 가뭄 완화 ${BS_KO[k.pre]} → ${BS_KO[k.eff]}` : '') + (k.sn ? ' · 🛡 안전망 (오늘만)' : '');
  return `매수 강도 ${BS_KO[k.pre]}${rel} · 📐 기대 문턱 +${k.ev}% · 🛑 손실 한도 ${k.loss}%${k.own ? ' (직접 정함)' : ''} · 🎚 확신도 문턱 ${k.conf}${fin(k.conf0) ? ' (⚙ 50까지만)' : ''} · 🤝 자리 없으면 합의 ${k.cons}/6↑`;
}
export function tuneLine(k) {
  const out = [];
  if (fin(k.evT) && k.evT !== BS.P[k.pre].ev) out.push(`기대 문턱 ${BS.P[k.pre].ev} → ${k.evT}`);
  if (fin(k.cfT) && k.cfT !== BS.P[k.pre].conf && !fin(k.conf0)) out.push(`확신도 문턱 ${BS.P[k.pre].conf} → ${k.cfT}`);
  return out.length ? `자동 맞춤: ${out.join(' · ')}` : '';
}

// ── 엔진 메서드 ─────────────────────────────────────────────────────────────
const SAY = {
  relax: (k, b) => `🌵 3시간 매수 없음 → 기준 한 단계 낮춤 (${BS_KO[b.eff]} → ${BS_KO[k.eff]}: 📐 기대 +${k.ev}% · 🎚 확신도 ${k.conf} · 🛑 손실 한도 ${k.loss}% · 큰 악재·하루 손실 브레이크·진짜 하락·손절은 그대로)`,
  restore: k => `🌵 샀으니 기준 한 단계 되돌림 (${BS_KO[k.eff]} · 📐 기대 +${k.ev}% · 🎚 확신도 ${k.conf})`,
  lose: k => `🌵 연속 손실 ${BS.lossN}번 → 기준 한 단계 되돌림 (${BS_KO[k.eff]} · 📐 기대 +${k.ev}% · 🎚 확신도 ${k.conf})`,
  day: k => `🌵 날짜가 바뀌어 기준을 한 단계 되돌림 (${BS_KO[k.eff]}${k.relax ? ' · 아직 완화 중' : ' · 고른 매수 강도 그대로'})`,
};
export const methods = {
  // 정기 회의마다 (cycle): snap 없음 = 막혀서 안 열림
  //  cand: 후보 있음 (엔진이 보호 장치·업비트 공지·💸 현금 점검 뒤 남은 후보로 넘김)
  bsTick(snap, ph, now = Date.now(), cand = !!snap?.picks?.length) {
    try {
      bsSet(this.cfg);
      const auto = (this.autoOn || this.scalpAuto) && this.cfg.mode !== 'hand';
      const ok = !!snap && auto && ph?.phase === 'trade' && !(this.hourPaused?.(now, true)) && !snOn(now); // 🛡 v201 안전망 켜진 동안 가뭄으로 안 셈
      const b = bsKnobs(this.cfg, { now }), r = bsDryStep(bsRaw(now), { now, ok, cand: !!cand, pre: bsLevel(this.cfg) });
      put(r.st);
      if (r.act) { const k = bsKnobs(this.cfg, { now }); this.ui.say('ACE', SAY[r.act](k, b)); }
      return r.act;
    } catch { return null; }
  },
  bsBuy(now = Date.now()) {
    try { const r = bsBuyStep(bsRaw(now), now, bsLevel(this.cfg)); put(r.st); if (r.act) this.ui.say('ACE', SAY.restore(bsKnobs(this.cfg, { now }))); return r.act; } catch { return null; }
  },
  bsClose(pct, now = Date.now()) {
    try { const r = bsCloseStep(bsRaw(now), pct, now, bsLevel(this.cfg)); put(r.st); if (r.act) this.ui.say('ACE', SAY.lose(bsKnobs(this.cfg, { now }))); return r.act; } catch { return null; }
  },
  bsTune(preds, gs, now = Date.now()) {
    try {
      const pre = bsLevel(this.cfg), r = evMaybe(preds, gs, { now, mode: this.cfg.mode, pre });
      if (r?.changed) this.ui.say('ACE', `📐 자동 맞춤: 기대 문턱 ${r.from} → ${r.to} (채점된 ${r.n}줄 · 날짜마다 평균이 가장 좋은 문턱 · ${BS_KO[pre]} 한 칸 이웃 안 · 지금보다 확실히 나을 때만)`);
      return r;
    } catch { return null; }
  },
};
