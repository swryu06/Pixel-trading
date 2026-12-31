// 🧪 v207 운 거르기 검사 (6시간에 한 번 + 한국 날짜가 바뀌면 · 기다리지 않음 · 장치마다 쉬어 감 · 회의 중엔 안 함)
//  이미 쌓인 성적만 읽어서(차트 다시 안 받음 · 다시 시험 안 함) 장치마다 판정 → 'robust' 저장 → 매수 길이 rbBlocked 로 읽음
//  · 📐 자리 성적(5분·15분·1분봉 · 늦게 본 자리) 'su:<자리>' · ⚡ 차트 신호 'cs:<분>:<신호>' · 🔬 수빈 살 규칙 'rs:<n>'
//  · 🎚 확신도 새 식 'cg2:<모드>' · 🚀 BTC→알트 제안 'ba' · 📊 전체 시험 추천 'ft' · 🎚💪 문턱 맞춤 'tune:cf' · 'tune:ev:<모드>' (맞출 때 이미 검사 · 여기선 보여 주기)
//  켜져 있던 것이 걸리면 '🧪 운일 수 있어 다시 그림자로' (보유·매도는 안 건드림 · 새로 사는 것만) · 다시 통과하면 다시 씀
import { RB, verdict, binMerge, binAggs, aggSum, statA, rbState, rbSave } from './robust.js';
import { suState, SU, SU_KO } from './setups.js';
import { tfState } from './setupstf.js';
import { csState, CS, TF_KO, K_KO } from './chartsig.js';
import { rsState } from './research.js';
import { cg2All, cgState, CG } from './confgate.js';
import { evTuneState } from './buystr.js';
import { ghosts } from './autopsy.js';
import { baLoad, baRobust, baProof } from './btcalt.js';
import { ftLast, ftRobust } from './fulltest.js';
import * as J from './journal.js';

const fin = Number.isFinite;
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const RB_STRICT = Object.freeze({ su: 1, cs: 1, rs: 1 }); // 이 장치들은 검사 뒤 새로 켜지는 것도 다음 검사까지 막음 (+ 기대를 믿는 길만)
// 엄격 막기는 시간 칸이 있는 코인이 80%↑ 일 때만 (판이 바뀐 뒤 코인마다 다시 셀 때까지(약 6시간) 성적은 있는데 칸이 없어 막히는 가뭄 방지)
export const rbCover = (coins, has) => { const v = Object.values(coins || {}); return v.length ? v.filter(has).length / v.length : 1; };
export function rbStrictNow(su = suState(), tf = tfState(), cs = csState()) {
  const a = Math.min(rbCover(su?.coins, x => !!x?.r5?.b), rbCover(tf?.coins, x => !!x?.r1?.b)), b = rbCover(cs?.u5, x => !!x?.w);
  return { ...RB_STRICT, su: a >= 0.8 ? 1 : 0, cs: b >= 0.8 ? 1 : 0 };
}

// 📐 자리: 코인마다 저장한 시간 칸을 합침 → 판정 목록 (순수 · 시험)
export function suItems(st = suState(), tf = tfState(), K = SU) {
  const out = [];
  const pool = (coins, rk, suffix) => {
    const B = {}, C = {}, NB = {}, UC = {}, UN = {}, uk = `u${rk.slice(1)}`;
    for (const rec of Object.values(coins || {})) {
      // 🔧 v207 검토: 📐 evStat 이 믿는 기준(모든 코인의 성적 · 코인 5개·100번↑)도 따로 셈 → 칸이 모자라면 '표본 부족' 판정으로 넣음 (막힘 없이 예전 그대로)
      for (const [id, a] of Object.entries(rec?.[uk] || {})) { if (!(a?.[0] > 0) || id.includes('|') || id.startsWith('q:') || id.startsWith('_') || (suffix && id.includes('@'))) continue; UC[id] = (UC[id] || 0) + 1; UN[id] = (UN[id] || 0) + a[0]; }
      const r = rec?.[rk]; if (!r?.b) continue;
      for (const [id, arr] of Object.entries(r.b)) { if (suffix && id.includes('@')) continue; B[id] = binMerge(B[id], arr); C[id] = (C[id] || 0) + 1; }
      for (const [id, z] of Object.entries(r.nb || {})) { const a = (NB[id] ||= [0, 0, 0, 0, 0, 0, 0, 0]); z.forEach((v, k) => { a[k] += v || 0; }); }
    }
    for (const id of new Set([...Object.keys(B), ...Object.keys(UC)])) {
      const ko = `📐 ${SU_KO[id.split('@')[0]] || id}${suffix ? ` (${suffix.slice(1)})` : /@\d+$/.test(id) ? ` (${id.split('@')[1] * 5}분 늦게 봄)` : ''}`, key = `su:${id}${suffix || ''}`;
      const aggs = B[id] ? binAggs(B[id]) : [], tot = statA(aggSum(aggs.map(x => x.a)));
      if (!(tot.n >= K.minAll && C[id] >= K.minCoins)) { // 칸으로는 아직 못 셈
        if (UC[id] >= K.minCoins && UN[id] >= K.minAll) out.push({ key, ko, on: true, v: { st: 'few', why: `표본 부족 (시간 칸 쌓는 중 · 코인 ${C[id] || 0}/${K.minCoins} · ${tot.n}/${K.minAll}번)` } });
        continue; // 믿을 만한 표본(코인 5개·100번↑)이 된 자리만
      }
      const z = NB[id], nb = z ? RB.nbF.map((_, k) => ({ n: z[2 * k], m: z[2 * k] ? z[2 * k + 1] / z[2 * k] : null })).filter(x => x.n >= 20) : null;
      out.push({ key, ko, on: tot.m > 0, v: verdict(aggs, { nb: nb && nb.length >= 4 ? nb : null, center: tot.m }) });
    }
  };
  pool(st?.coins, 'r5', '');
  pool(st?.coins, 'r15', '@15m');
  pool(tf?.coins, 'r1', '@1m');
  return out;
}
// ⚡ 차트 신호: 1분봉은 신호 줄(시각 있음) · 5분봉은 시간 칸
export function csItems(st = csState(), K = CS) {
  const out = [];
  for (const k of ['bo', 'sq']) {
    const rows = [], cs1 = new Set(), byMin = new Map();
    for (const [m, u] of Object.entries(st?.u1 || {})) for (const x of u?.e || []) if (['bo', 'sq', '_b'][x[1]] === k && x[3]) { rows.push({ t: x[0] * 60e3, net: x[2] / 1000 }); cs1.add(m); const g = byMin.get(x[0]) || [0, 0]; g[0]++; g[1] += x[2] / 1000; byMin.set(x[0], g); }
    // 🔧 v207 검토: 같은 분에 여러 코인이 낸 신호(BTC 하나가 움직인 것)는 평균 한 줄로 (t 부풀림 방지 · evOf nEff 와 같은 생각)
    const rowsM = [...byMin.entries()].map(([t, g]) => ({ t: t * 60e3, net: g[1] / g[0] }));
    if (rows.length >= K.minAll && cs1.size >= K.minCoins) { const v = verdict(rowsM, { embargoMs: K.hold[1] * 60e3 }), m = rows.reduce((s, r) => s + r.net, 0) / rows.length; out.push({ key: `cs:1:${k}`, ko: `⚡ ${TF_KO[1]}봉 ${K_KO[k]}`, on: m > 0, v }); }
    let B = null, c5 = 0, a5 = 0, n5 = 0; for (const u of Object.values(st?.u5 || {})) { if (u?.w?.[k]) { B = binMerge(B, u.w[k]); c5++; } if (u?.a?.[k]?.[0] > 0) { a5++; n5 += u.a[k][0]; } }
    const aggs = B ? binAggs(B) : [], tot = statA(aggSum(aggs.map(x => x.a)));
    if (tot.n >= K.minAll && c5 >= K.minCoins) out.push({ key: `cs:5:${k}`, ko: `⚡ ${TF_KO[5]}봉 ${K_KO[k]}`, on: tot.m > 0, v: verdict(aggs) });
    else if (a5 >= K.minCoins && n5 >= K.minAll) out.push({ key: `cs:5:${k}`, ko: `⚡ ${TF_KO[5]}봉 ${K_KO[k]}`, on: true, v: { st: 'few', why: `표본 부족 (시간 칸 쌓는 중 · 코인 ${c5}/${K.minCoins})` } }); // 🔧 v207 검토: evOf 가 믿는데 칸이 없으면 막지 않음
  }
  return out;
}
// 🔬 수빈 살 규칙 (채택된 것) · 그림자 줄(규칙이 생긴 뒤 · 수빈이 본 48시간은 이미 시험에서 뺌)
//  🔧 v207 검토: 채택이 그림자 30줄(RS.shadowN)에서 되므로 판정도 30줄부터 (앞 15 · 뒤 9) → 채택 순간에도 '표본 부족'이 아니라 판정이 나옴
export const RB_RS = Object.freeze({ minN: 30, minIs: 15, minOos: 9 });
export const rsItems = (s = rsState()) => (s.list || []).filter(r => r.stage === 'proven' && r.side === 'buy').map(r => ({ key: r.id, ko: `🔬 ${r.ko || r.id}`, on: true, v: verdict((r.sh || []).filter(z => fin(z.net)).map(z => ({ t: z.t * 60e3, net: z.net })), RB_RS) }));
// 🎚 확신도 새 식 (모드마다): 예전 식은 막고 새 식만 통과시킨 👻 줄 + 🔧 v207 검토: 켠 뒤 그런 줄은 실제로 산 거래가 됨 → 그 거래(pct · 산 시각)도 합침 (cg2Back 재료와 같은 줄)
const trAt = t => Date.parse(t?.opened || t?.at) || NaN;
const trades0 = () => { try { return J.trades() || []; } catch { return []; } };
export function cg2Items(all = cg2All(), gs = ghosts(CG.ghost), trs = trades0()) {
  const out = [], onlyNew = w => Array.isArray(w) && fin(w[0]) && fin(w[1]) && fin(w[2]) && w[0] < w[2] && w[1] >= w[2];
  for (const md of ['dry', 'live']) {
    const cur = all?.[md]; if (!cur?.on) continue;
    const rows = (gs || []).filter(g => (g.md || 'dry') === md && onlyNew(g.cfw)).map(g => ({ t: g.at, net: fin(g.pct) ? g.pct : g.sim }))
      .concat((trs || []).filter(t => (t?.mode || 'dry') === md && !t.gone && fin(t.pct) && onlyNew(t.cfw)).map(t => ({ t: trAt(t), net: t.pct })));
    out.push({ key: `cg2:${md}`, ko: `🎚 확신도 새 식 (${md === 'live' ? '실전' : '연습'})`, on: true, v: verdict(rows) });
  }
  return out;
}
// 문턱 맞춤 · 제안 · 추천 (보여 주기 · 🔧 v207 검토: on:false → '그림자로' 개수·말풍선에 안 셈)
export function miscItems() {
  const out = [], put = (key, ko, rb, on = false) => { if (rb?.st) out.push({ key, ko, on, v: { st: rb.st, why: rb.why || '' } }); };
  try { put('tune:cf', '🎚 확신도 문턱 맞춤', cgState().rb); } catch { /* 없음 */ }
  try { const t = evTuneState(); for (const md of ['dry', 'live']) put(`tune:ev:${md}`, `💪 기대 문턱 맞춤 (${md === 'live' ? '실전' : '연습'})`, t?.[md]?.rb); } catch { /* 없음 */ }
  try { const g = baLoad(); if (baProof(g.rows).ok) { const v = baRobust(g.rows); out.push({ key: 'ba', ko: '🚀 BTC→알트 제안', on: false, v }); } } catch { /* 없음 */ }
  try { const r = ftLast(); if (r?.rows?.length) { const best = r.rows.slice().sort((a, b) => b.ret - a.ret)[0], t = ftRobust(r.rows, best); out.push({ key: 'ft', ko: '📊 전체 시험 추천', on: false, v: { st: /✗/.test(t) ? 'fail' : best.rb?.st || 'few', why: t } }); } } catch { /* 없음 */ }
  return out;
}

// 판정 목록 → 저장 · 바뀐 것 (순수에 가까움: 저장만)
export function rbApply(lists, now = Date.now(), s = rbState(), strict = RB_STRICT) {
  const old = s.items || {}, items = {}, down = [], up = [];
  for (const [src, list] of Object.entries(lists)) {
    if (!list) continue; // 그 장치 검사 실패 → 예전 판정 그대로
    for (const it of list) {
      const prev = old[it.key]?.st, st = it.v?.st || 'few';
      items[it.key] = { st, ko: it.ko, why: String(it.v?.why || '').slice(0, 160), on: it.on !== false, at: now, ...(it.v?.wf ? { wf: { is: it.v.wf.is?.m ?? null, oos: it.v.wf.oos?.m ?? null, n: it.v.wf.n } } : {}), ...(it.v?.plateau?.vals?.length ? { pl: it.v.plateau.vals } : {}) };
      if (it.on !== false && st === 'fail' && (prev === 'ok' || prev === 'few')) down.push(it); // 🔧 v207 검토: 켜져 쓰이던 것만 '다시 그림자로'
      if (st === 'ok' && prev === 'fail') up.push(it);
    }
    s.src[src] = now;
  }
  for (const [k, x] of Object.entries(old)) if (!(k.split(':')[0] in lists) || lists[k.split(':')[0]] == null) items[k] ||= x; // 검사 못 한 장치는 그대로
  const seen = {}; for (const [k, f] of Object.entries(s.seen || {})) if (!items[k] && fin(f) && now - f < 3 * 86400e3) seen[k] = f; // 처음 본 시각 (판정이 생기면 지움)
  s.items = items; s.seen = seen; s.at = now; s.day = kstDay(now); s.strict = { ...strict };
  rbSave(s);
  return { down, up, s };
}

export const methods = {
  rbTick(now = Date.now()) {
    if (this.rbBusy || this.busy) return null;
    const s = rbState(), due = !s.at || now - s.at >= RB.everyH * 3600e3 || s.day !== kstDay(now);
    if (!due) return null;
    this.rbBusy = true;
    return this.rbRun(now).catch(() => null).finally(() => { this.rbBusy = false; });
  },
  async rbRun(now = Date.now()) {
    const pause = () => new Promise(r => setTimeout(r, 0)), lists = {};
    let ms = 0;
    const step = async (src, f) => { await pause(); const t0 = Date.now(); try { lists[src] = f(); } catch { lists[src] = null; } ms += Date.now() - t0; };
    await step('su', () => suItems());
    await step('cs', () => csItems());
    await step('rs', () => rsItems());
    await step('cg2', () => cg2Items());
    await step('tune', () => miscItems().filter(x => x.key.startsWith('tune:')));
    await step('ba', () => miscItems().filter(x => x.key === 'ba'));
    await step('ft', () => miscItems().filter(x => x.key === 'ft'));
    let strict = RB_STRICT; try { strict = rbStrictNow(); } catch { strict = {}; }
    const r = rbApply(lists, now, rbState(), strict); r.s.ms = ms; rbSave(r.s);
    const say = (t) => { try { this.log?.(t); } catch { /* 기록만 */ } };
    const nm = xs => xs.slice(0, 3).map(x => `${x.ko} (${String(x.v?.why || '').slice(0, 60)})`).join(' · ') + (xs.length > 3 ? ` 외 ${xs.length - 3}개` : '');
    if (r.down.length) { say(`🧪 운일 수 있어 다시 그림자로: ${nm(r.down)} → 이 길로 새로 사지 않음 (보유·매도는 그대로)`); try { this.ui?.say?.('CHIEF', `🧪 운일 수 있어 다시 그림자로 ${r.down.length}개 (앞학습·뒤시험 · 이웃값 검사)`); } catch { /* 화면 */ } }
    if (r.up.length) say(`🧪 다시 통과 → 다시 씀: ${nm(r.up)}`);
    return r;
  },
};
