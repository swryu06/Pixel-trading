// 거래 일지 · 예측 채점 · 교훈 메모리
import { load, save, append } from './store.js';

export const trades = () => load('journal', []);
export const preds = () => load('preds', []);
export const lessons = () => load('lessons', []);

export function logTrade(t) { append('journal', t); }
export function addLesson(l) { append('lessons', l); }

export function recordPrediction(p) { append('preds', { ...p, ret: null, hit: null }); }

// 비슷한 상황의 교훈 3개: 같은 코인 우선, 그다음 태그가 겹치는 것
export function recall(market, tags = []) {
  const all = lessons().filter(l => !l.agent);
  const sc = l => (l.market === market ? 2 : 0) + (l.tags || []).filter(t => tags.includes(t)).length;
  return all.map((l, i) => ({ l, s: sc(l), i })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || b.i - a.i).slice(0, 3).map(x => x.l);
}

const kstDate = s => new Date(s.replace(' ', 'T') + '+09:00');

// horizonH 시간이 지난 예측을 실제 가격으로 채점
export async function scorePredictions(api, cfg, now = Date.now()) {
  const ps = preds();
  const due = ps.filter(p => p.ret == null && now - Date.parse(p.at) >= p.horizonH * 3600e3);
  if (!due.length) return 0;
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const byM = {};
  for (const p of due) (byM[p.market] ||= []).push(p);
  let n = 0;
  for (const [m, list] of Object.entries(byM)) {
    let cs;
    try { cs = await api.candles(m, 60, 200); } catch { continue; }
    for (const p of list) {
      const t = Date.parse(p.at) + p.horizonH * 3600e3;
      const c = cs.find(k => kstDate(k.candle_date_time_kst).getTime() >= t - 3600e3 + 1);
      if (!c) { if (now - t > 8 * 86400e3) { p.ret = 0; p.hit = null; p.expired = true; } continue; }
      p.ret = +((+c.trade_price / p.price - 1) * 100).toFixed(2);
      p.hit = p.verdict === 'BUY' ? p.ret > rt : p.verdict === 'AVOID' ? p.ret < 0
        : p.verdict === 'UP' ? (p.ret > 0.2 ? true : p.ret < -0.2 ? false : null)
        : p.verdict === 'DOWN' ? (p.ret < -0.2 ? true : p.ret > 0.2 ? false : null) : null;
      n++;
    }
  }
  save('preds', ps);
  return n;
}

// 직원 성적표: 애널리스트가 준 방향(오른다/내린다)이 4시간 뒤 맞았는지. 최근 40건 기준.
export const ANALYSTS = ['NOVA', 'TARO', 'DIANA', 'LEVI', 'VIBE', 'TAPE'];
// 📡 매도 회의 채점: 결정 20분 뒤 가격으로 "잘했나". 판 결정은 그 뒤 떨어졌으면(아낀 손실) 잘함, 들고 간 결정은 올랐으면 잘함
export const SELL_SCORE_MIN = 20;
const SELL_ACTS = new Set(['sell', 'half']);
export const sellMeets = () => load('sellmeets', []);
export async function scoreSellMeets(api, now = Date.now()) {
  const ms = sellMeets();
  const due = ms.filter(m => m.ret20 == null && !m.expired && now - Date.parse(m.at) >= SELL_SCORE_MIN * 60e3);
  if (!due.length) return 0;
  let n = 0;
  for (const m of due) {
    const t = Date.parse(m.at) + SELL_SCORE_MIN * 60e3;
    if (now - t > 3 * 3600e3) { m.expired = true; continue; } // 1분봉 200개 밖
    let cs; try { cs = await api.candles(m.market, 1, 200); } catch { continue; }
    const k = cs.find(c => kstDate(c.candle_date_time_kst).getTime() <= t && kstDate(c.candle_date_time_kst).getTime() > t - 60e3);
    if (!k || !(m.px > 0)) continue;
    const ret = (+k.trade_price / m.px - 1) * 100;
    m.ret20 = +ret.toFixed(2);
    m.good = SELL_ACTS.has(m.act) ? ret < 0 : ret >= 0; // 판 뒤 떨어졌으면 / 들고 간 뒤 올랐으면
    n++;
  }
  save('sellmeets', ms);
  return n;
}
export function sellMeetStats(list = sellMeets()) {
  const done = list.filter(m => m.good != null);
  const side = f => { const x = done.filter(f); return { n: x.length, good: x.length ? Math.round(x.filter(m => m.good).length / x.length * 100) : null, avg: x.length ? +(x.reduce((s, m) => s + m.ret20, 0) / x.length).toFixed(2) : null }; };
  return { n: list.length, scored: done.length, all: side(() => true), sold: side(m => SELL_ACTS.has(m.act)), kept: side(m => !SELL_ACTS.has(m.act)) };
}

export function agentStats(list = preds()) {
  const out = {};
  for (const a of ANALYSTS) {
    const ps = list.filter(p => p.src === a && p.hit != null && !p.expired).slice(-40);
    const hits = ps.filter(p => p.hit).length;
    const hit = ps.length ? Math.round(hits / ps.length * 100) : null;
    const w = ps.length >= 8 ? +Math.min(1.5, Math.max(0.5, hit / 55)).toFixed(2) : 1;
    const edge = ps.length ? +(ps.reduce((s, p) => s + (p.verdict === 'UP' ? p.ret : -p.ret), 0) / ps.length).toFixed(2) : null;
    const side = v => { const x = ps.filter(p => p.verdict === v); return { n: x.length, hit: x.length ? Math.round(x.filter(p => p.hit).length / x.length * 100) : null }; };
    out[a] = { n: ps.length, hit, w, edge, up: side('UP'), down: side('DOWN') };
  }
  return out;
}
// 직원 개인 교훈 (가장 최근 3개)
export function agentLessons(agent) { return lessons().filter(l => l.agent === agent).slice(-3); }

export function stats(mode) {
  const ts = trades().filter(t => t.mode === mode);
  const wins = ts.filter(t => t.pnl > 0), loss = ts.filter(t => t.pnl <= 0);
  const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -loss.reduce((s, t) => s + t.pnl, 0);
  let eq = 0, peak = 0, mdd = 0;
  for (const t of ts) { eq += t.pnl; peak = Math.max(peak, eq); mdd = Math.min(mdd, eq - peak); }
  const ps = preds().filter(p => p.ret != null && !p.expired && p.src !== 'SIM' && !['UP', 'DOWN'].includes(p.verdict));
  const avg = a => a.length ? +(a.reduce((s, p) => s + p.ret, 0) / a.length).toFixed(2) : null;
  const buys = ps.filter(p => p.verdict === 'BUY'), avoid = ps.filter(p => p.verdict === 'AVOID');
  const bucket = (lo, hi) => { const b = buys.filter(p => p.conf >= lo && p.conf < hi); return { n: b.length, hit: b.length ? Math.round(b.filter(p => p.hit).length / b.length * 100) : null }; };
  return {
    n: ts.length, winRate: ts.length ? Math.round(wins.length / ts.length * 100) : null,
    pnl: Math.round(gw - gl), pf: gl ? +(gw / gl).toFixed(2) : (gw ? Infinity : null), mdd: Math.round(mdd),
    preds: ps.length, avgAll: avg(ps), avgBuy: avg(buys), avgAvoid: avg(avoid),
    calib: { low: bucket(0, 65), mid: bucket(65, 80), high: bucket(80, 101) },
  };
}

// 직원별 AI 비용 (날짜별, 최근 30일)
export function addCost(date, who, krw) {
  if (!(krw > 0)) return;
  const all = load('aicost', {});
  (all[date] ||= {})[who] = (all[date][who] || 0) + krw;
  const days = Object.keys(all).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 30))) delete all[d];
  save('aicost', all);
}
export function costByAgent(fromDate) {
  const all = load('aicost', {}), out = {};
  for (const [d, m] of Object.entries(all)) if (d >= fromDate) for (const [w, k] of Object.entries(m)) out[w] = (out[w] || 0) + k;
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

// 분석이 어디서 끝났나 (관망 이유 통계)
export const OUTCOME_LABEL = {
  buy: ['매수 제안·매수', '끝까지 통과'], probe: ['🧪 맛보기 매수', '확신이 기준보다 조금 낮아 1/4 금액으로'], sim: ['SIM 관문', '시뮬에서 승산 있는 코인이 없음 (시장이 약함)'], same: ['변화 없음', '지난 회의 뒤로 가격이 거의 그대로라 건너뜀'],
  nocoin: ['코인 없음', '분석할 코인을 못 찾음'], weak: ['점수 부족', '분석가 점수 합이 토론 기준에 못 미침'], zen: ['ZEN 관망', '토론 판정에서 근거가 약함'],
  guard: ['GUARD 반대', '리스크 팀이 구체적 위험을 찾음'], ace: ['ACE 관망', '최종 판정에서 사지 않기로 함'], conf: ['확신 부족', 'ACE는 사자고 했지만 확신도가 기준보다 낮음'],
  wait: ['⏳ 눌림 대기 매수', '비싸서 기다렸다가 내려온 가격에 매수'], waitbuy: ['⏳ 눌림 대기 → 매수', '비싸서 기다렸다가 내려온 가격에 매수'], waitprobe: ['⏳ 눌림 대기 → 🧪 맛보기', '내려온 가격에서 재확인 확신이 조금 낮아 1/4 금액'],
  waitno: ['⏳ 눌림 재확인 관망', '가격은 왔지만 재확인에서 근거가 깨짐'], waitsim: ['⏳ 눌림 시뮬 탈락', '가격은 왔지만 새 수치로 시뮬·팀 기준 미달'], waitknife: ['⏳ 급락 접음', '기다린 가격을 한 번에 뚫고 밀림'], waitchase: ['⚡ 돌파 추격 접음', '돌파 가격을 넘었지만 이미 너무 올라감'],
  late: ['⏱ 늦은 신호', '회의가 본 가격에서 10분 넘게 지났거나 1% 넘게 움직임'], latewait: ['⏱ 늦어서 눌림 대기', '회의 사이 1% 넘게 올라 회의 가격까지 기다림'],
  block: ['한도·시간', '하루 한도·보유 한도·시간 때문에 막힘'], size: ['금액 너무 작음', '계산한 주문 금액이 최소 주문보다 작음'],
};
export function addOutcome(reason, meet = null) { append('outcomes', { at: Date.now(), reason, ...(meet ? { meet } : {}) }); }
// 회의(AI 팀 분석까지 간 것) → 매수 전환율. meet: { picks:[{m, pWin, ev, team, trend1h, rsi}], regime }
export function conversion(sinceMs) {
  const ms = load('outcomes', []).filter(o => o.at >= sinceMs && o.meet);
  const won = ms.filter(o => o.reason === 'buy' || o.reason === 'probe');
  const avgTeam = xs => { const v = xs.flatMap(o => o.meet.picks.map(p => p.team)).filter(Number.isFinite); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; };
  const down = xs => { const v = xs.flatMap(o => o.meet.picks); return v.length ? Math.round(v.filter(p => p.trend1h === 'down').length / v.length * 100) : null; };
  const rest = ms.filter(o => !won.includes(o));
  return { n: ms.length, buys: won.length, rate: ms.length ? Math.round(won.length / ms.length * 100) : null, teamBuy: avgTeam(won), teamHold: avgTeam(rest), downBuy: down(won), downHold: down(rest) };
}
export function outcomeStats(sinceMs) {
  const out = {};
  for (const o of load('outcomes', [])) if (o.at >= sinceMs) out[o.reason] = (out[o.reason] || 0) + 1;
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

// SIM 성적: 통과시킨 코인과 떨어뜨린 코인이 4시간 뒤 실제로 얼마나 움직였나 (SIM이 쓸모 있으면 통과 쪽이 더 높아야 함)
export function simCard(list = preds()) {
  const side = v => {
    const x = list.filter(p => p.src === 'SIM' && p.verdict === v && p.ret != null && !p.expired).slice(-300);
    return { n: x.length, avg: x.length ? +(x.reduce((s, p) => s + p.ret, 0) / x.length).toFixed(2) : null, upRate: x.length ? Math.round(x.filter(p => p.ret > 0).length / x.length * 100) : null };
  };
  return { pass: side('UP'), fail: side('SKIP') };
}

// 직원 직급: 예측 적중률과 건수로 승진 (애널리스트 + ZEN·ACE)
export const TITLES = ['', '인턴', '사원', '대리', '과장', '부장'];
export function levels(list = preds()) {
  const out = {};
  for (const a of ['SIM', ...ANALYSTS, 'ZEN', 'ACE']) {
    const ps = list.filter(p => p.src === a && p.hit != null && !p.expired).slice(-60);
    const n = ps.length, hit = n ? Math.round(ps.filter(p => p.hit).length / n * 100) : 0;
    const lv = n < 8 ? 1 : 1 + (hit >= 50) + (hit >= 56 && n >= 15) + (hit >= 62 && n >= 25) + (hit >= 68 && n >= 35);
    out[a] = { lv, title: TITLES[lv], hit: n ? hit : null, n };
  }
  return out;
}
// 오늘 결산 (한국 날짜 기준)
export function dayRecap(date, mode) {
  const kd = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
  const ts = trades().filter(t => kd(t.at) === date && t.mode === mode);
  const ps = preds().filter(p => p.hit != null && kd(p.at) === date && ANALYSTS.includes(p.src));
  const per = ANALYSTS.map(a => { const x = ps.filter(p => p.src === a); return { a, n: x.length, hit: x.length ? Math.round(x.filter(p => p.hit).length / x.length * 100) : null }; }).filter(x => x.n >= 2).sort((a, b) => b.hit - a.hit || b.n - a.n);
  const pnl = ts.reduce((s, t) => s + t.pnl, 0);
  const best = ts.slice().sort((a, b) => b.pnl - a.pnl)[0] || null;
  return { date, n: ts.length, wins: ts.filter(t => t.pnl > 0).length, pnl: Math.round(pnl), best, mvp: per[0] || null, trades: ts };
}

// ⚡ 스캘핑 시완 채점: 회의마다 본 코인의 추천 손절과 "20분 안 흔들림 손절 확률"을 기록 → 30분 뒤 5분봉으로 실제와 비교
export const SIMCAL = { horizonMin: 30, noiseMin: 20, keep: 3000 };
export const simcal = () => load('simcal', []);
export function recordSimScalp(snap, at = new Date().toISOString()) {
  const picked = new Set((snap.picks || []).map(p => p.market));
  const add = (snap.sim || []).filter(s => s.price && s.stopPct).map(s => {
    const r = s.stopMap?.rows?.find(x => x.stop === s.stopMap.recommend) || s.stopMap?.rows?.find(x => x.stop >= s.stopPct) || null;
    return { at, market: s.market, name: s.name, price: s.price, stop: s.stopPct, pNoise: r ? r.pNoise20 : null,
      bo: !!(s.breakout && !s.breakout.late), weather: s.weather?.tier || null, hot: !!(s.hot && !s.top), picked: picked.has(s.market), ret30: null, hit20: null, hit30: null };
  });
  if (add.length) save('simcal', [...simcal(), ...add].slice(-SIMCAL.keep));
  return add.length;
}
export async function scoreSimScalp(api, now = Date.now()) {
  const all = simcal();
  const due = all.filter(r => r.ret30 == null && !r.expired && now - Date.parse(r.at) >= (SIMCAL.horizonMin + 5) * 60e3);
  if (!due.length) return 0;
  const byM = {};
  for (const r of due) (byM[r.market] ||= []).push(r);
  let n = 0;
  for (const [m, list] of Object.entries(byM)) {
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstDate(k.candle_date_time_kst).getTime(), low: +k.low_price, close: +k.trade_price })).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) {
      const t0 = Date.parse(r.at), lo = r.price * (1 - r.stop / 100);
      // 기록 시각 다음 봉부터 (그 봉이 이미 지난 움직임을 품지 않게)
      const win = mins => cs.filter(k => k.t >= t0 && k.t < t0 + mins * 60e3);
      const w30 = win(SIMCAL.horizonMin), w20 = win(SIMCAL.noiseMin);
      if (w30.length < SIMCAL.horizonMin / 5 - 1) { if (now - t0 > 16 * 3600e3) r.expired = true; continue; }
      r.ret30 = +((w30.at(-1).close / r.price - 1) * 100).toFixed(2);
      r.hit20 = w20.some(k => k.low <= lo);
      r.hit30 = w30.some(k => k.low <= lo);
      n++;
    }
  }
  save('simcal', all);
  return n;
}
// 성적표: 회의 후보 vs 안 고른 코인 · 돌파 vs 아님 · 흔들림 확률 예측 vs 실제
export function simScalpCard(list = simcal()) {
  const x = list.filter(r => r.ret30 != null).slice(-1000);
  const grp = f => { const g = x.filter(f); return { n: g.length, avg: g.length ? +(g.reduce((s, r) => s + r.ret30, 0) / g.length).toFixed(2) : null, upRate: g.length ? Math.round(g.filter(r => r.ret30 > 0).length / g.length * 100) : null }; };
  const cal = x.filter(r => r.pNoise != null);
  const bands = [[0, 20], [20, 35], [35, 101]].map(([a, b]) => {
    const g = cal.filter(r => r.pNoise >= a && r.pNoise < b);
    return { band: `${a}~${Math.min(b, 100)}%`, n: g.length, pred: g.length ? Math.round(g.reduce((s, r) => s + r.pNoise, 0) / g.length) : null, real: g.length ? Math.round(g.filter(r => r.hit20).length / g.length * 100) : null };
  });
  return { n: x.length, picked: grp(r => r.picked), other: grp(r => !r.picked), bo: grp(r => r.bo), noBo: grp(r => !r.bo), stopHit30: x.length ? Math.round(x.filter(r => r.hit30).length / x.length * 100) : null, bands };
}
