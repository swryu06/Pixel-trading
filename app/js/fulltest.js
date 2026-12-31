// 📊 v201 앱 전체 성적 시험 (AI 판단 빼고 코드만 · AI 0원 · 요청 0 · 받아 둔 차트만)
//  받아 둔 5분봉 90일(chartcache)로 상위 코인들을 시간 순서대로 다시 돌려 봄:
//   스캔(10분마다 닫힌 봉) → 📐 자리 + 기대 수익(1년 시험 성적 · 줄여 봄 · 감점) ≥ 매수 강도 문턱 → 🎚 확신도(코드 대용: 자리 세기·기대 수익) ≥ 문턱
//   → 🛑 손절이 손실 한도 안 → 동시 보유 maxOpen · 현금 · 최소 주문 5,000원 → 다음 봉 시가에 사서 우리 매도 규칙(📐 자리와 같음) → 자산 곡선
//  AI 가 하는 일(토론·승우 결재·뉴스)은 못 넣음 → "AI 판단 빼고 코드만". 기대 수익은 같은 차트로 셈한 성적이라 실제보다 좋게 나올 수 있음 (참고)
//  매수 강도 3가지(신중·보통·공격) × 동시 보유 8·15·30 표 · 나눠 돌림(화면 안 멈춤) · 멈춤 버튼 · 결과는 폰에 저장
import { load, save } from './store.js';
import { prep, judgeAt, planOf, exitOpt, evStat, suState, resistAt, SU, stopCapOf } from './setups.js';
import { exitWhy } from './analog.js';
import { SCALP } from './sim.js';
import { BS, BS_LEVELS, BS_KO, bsKnobs, lossOwn } from './buystr.js';
import { MIN_ORDER_KRW, sizePlan } from './risk.js';
import { verdict, plateauTest } from './robust.js'; // 🧪 v207 운 거르기 (추천 검사)
import { rsCard } from './research.js';
import { costOf } from './slippage.js'; // 🔬 v200 비용 한 곳
import { snCard, snCancel } from './safetynet.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
export const FT = Object.freeze({ key: 'fullTest', coins: 20, every: 2, start: 1e6, opens: [8, 15, 30], loss: 2.5, chunk: 400, keepCurve: 120, spread: 0.05 });

// 🎚 확신도 코드 대용 (AI 없음): 40 + 30×자리 세기 + 100×기대 수익(%) · 0~99
export const confOf = (s0, ev) => clamp(Math.round(40 + 30 * (fin(s0) ? s0 : 0) + 100 * (fin(ev) ? ev : 0)), 0, 99);

// ── ① 신호 (코인 하나 · 매수 강도와 무관하게 한 번만) ──────────────────────────
//  evOf(m, id, s0, pen) → 기대 수익 | null (기본: 📐 1년 성적 evStat · 믿을 만할 때만)
//  buyCap: 손절이 이보다 멀면 안 삼 (기본 2.5 · ⚙ maxLossPct 직접 적었으면 그 값까지)
export async function ftCoin(S, { m = S?.m || '', rt = SU.rt0, cap = SU.maxLoss, buyCap = FT.loss, st = null, evOf = null, every = FT.every, pause = null, stop = () => false, beR = 1, cc = true } = {}) {
  const out = [], u = S?.u || 5, mb = Math.max(1, Math.round(SCALP.maxMin / u));
  if (!S?.n || S.n < SU.warm + mb + 10) return out;
  const I = prep(S), sx = st || suState();
  const ev0 = evOf || ((mm, id, s0, pen) => { const e = evStat(sx, mm, id); return e.trusted ? (e.m > 0 ? e.m * s0 : e.m) - pen : null; });
  for (let i = SU.warm, k = 0; i < S.n - 1 - mb; i += every, k++) {
    if (pause && k % FT.chunk === 0) { await pause(); if (stop()) return null; }
    if (S.t[i + mb] - S.t[i] > mb * u) continue;
    const j = judgeAt(S, I, i, rt, null, { cap, buyCap }); if (!j.hits.length) continue;
    const pen = j.anti.reduce((s, a) => s + a.pen, 0);
    let best = null;
    for (const x of j.hits) { const s0 = fin(x.s0) ? x.s0 : x.strength, ev = ev0(m, x.id, s0, pen); if (fin(ev) && (!best || ev > best.ev || (ev === best.ev && x.id < best.x.id))) best = { x, ev, s0 }; }
    if (!best) continue;
    const ent = S.o[i + 1], p = planOf(ent, best.x, resistAt(S, I, i), j.atrPct, rt, cap, buyCap);
    if (p.far || !(ent > (p.stopUse ?? best.x.stop))) continue;
    const bars = []; for (let q = i + 1; q <= i + mb; q++) bars.push({ open: S.o[q], high: S.h[q], low: S.l[q], close: S.c[q] });
    const xo = exitOpt(p.stopPct, rt, cap, cc, beR), w = exitWhy(ent, bars, p.stopPct, p.targetPct, { bm: u, rt, ...xo, ...(xo.cc ? { cc: { hard: ent * (1 - xo.cc.hard / 100) } } : {}) });
    if (!fin(w.r)) continue;
    out.push({ t: S.t[i + 1], m, id: best.x.id, ev: r3(best.ev), conf: confOf(best.s0, best.ev), raw: r2(p.rawPct), sp: r2(p.stopPct), atr: r2(j.atrPct || 0), net: r3(w.r - rt), min: Math.max(u, w.min || mb * u) });
  }
  return out;
}

// ── ② 돈 흐름 (순수 · 같은 입력이면 같은 답) ───────────────────────────────────
//  pre: 매수 강도 (기대 문턱 · 확신도 · 손실 한도) · kn: 그 강도의 실제 숫자 (bsKnobs · 맞춘 값·⚙ maxLossPct) · maxOpen: 동시 보유
//  크기: cfg 가 있으면 실제와 같은 sizePlan (한 번 손실 한도·한 종목 한도·찔끔 바닥·현금) · 없으면 자산 ÷ maxOpen (현금 안 · 5,000원↑)
//  🔧 검사: 최대 낙폭은 보수적으로 — 산 순간 그 거래 손실을 바로 반영 (들고 있는 동안 내려간 것도 셈)
export function ftSim(sigs, { pre = 'normal', maxOpen = 15, start = FT.start, kn = null, cfg = null } = {}) {
  const P = kn || BS.P[pre] || BS.P.normal, xs = (sigs || []).slice().sort((a, b) => a.t - b.t || b.ev - a.ev || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  let cash = start, peak = start, mdd = 0; const open = [], by = {}, curve = [], done = [], dt = [];
  const eq = () => cash + open.reduce((s, p) => s + p.size, 0);
  const mark = () => { const e = cash + open.reduce((s, p) => s + p.size * (1 + Math.min(0, p.net) / 100), 0); peak = Math.max(peak, e); mdd = Math.max(mdd, (peak - e) / peak * 100); };
  const closeTo = t => {
    open.sort((a, b) => a.out - b.out);
    while (open.length && open[0].out <= t) {
      const p = open.shift(); cash += p.size * (1 + p.net / 100); done.push(p.net); dt.push({ t: p.out * 60e3, net: p.net });
      const b = (by[p.id] ||= [0, 0, 0]); b[0]++; if (p.net > 0) b[1]++; b[2] += p.net;
      const e = eq(); mark();
      const d = new Date((p.out + 540) * 60e3).toISOString().slice(0, 10); if (curve.at(-1)?.[0] === d) curve.at(-1)[1] = Math.round(e); else curve.push([d, Math.round(e)]);
    }
  };
  for (const s of xs) {
    closeTo(s.t);
    if (s.ev < P.ev - 1e-9 || s.conf < P.conf || s.raw > P.loss + 1e-9) continue;
    if (open.length >= maxOpen || open.some(p => p.m === s.m)) continue;
    let size;
    if (cfg && fin(cfg.riskPerTradePct) && fin(cfg.maxPositionPct) && fin(s.sp)) {
      const z = sizePlan({ price: 100, plan: { stop_price: 100 * (1 - s.sp / 100), target_price: 0, size_pct: 100 }, atrPct: s.atr || 0, cfg, equity: eq(), cash, scalp: true });
      if (z.reject) continue; size = z.krw;
    } else size = Math.min(cash, Math.max(MIN_ORDER_KRW, eq() / maxOpen));
    if (!(size >= MIN_ORDER_KRW)) continue;
    cash -= size; open.push({ m: s.m, id: s.id, size, net: s.net, out: s.t + s.min }); mark();
  }
  closeTo(Infinity);
  const n = done.length, end = eq();
  let rb = null; try { const v = verdict(dt); rb = { st: v.st, why: v.why, is: v.wf.is?.m ?? null, oos: v.wf.oos?.m ?? null }; } catch { rb = null; } // 🧪 v207 앞 70% · 뒤 30% (거래가 끝난 시각 순)
  return { rb, pre, maxOpen, n, win: n ? Math.round(done.filter(x => x > 0).length / n * 100) : null, avg: n ? r3(done.reduce((a, x) => a + x, 0) / n) : null, ret: r2((end / start - 1) * 100), mdd: r2(mdd), end: Math.round(end),
    by: Object.fromEntries(Object.entries(by).map(([k, b]) => [k, { n: b[0], win: Math.round(b[1] / b[0] * 100), avg: r3(b[2] / b[0]) }])), curve: curve.slice(-FT.keepCurve) };
}
//  cfg 가 있으면 강도마다 실제 숫자 (bsKnobs: 맞춘 기대·확신도 문턱 · ⚙ maxLossPct 직접 적은 값 · 🌵 완화·🛡 안전망은 뺌)
const knOf = (cfg, pre) => { try { return cfg ? bsKnobs({ ...cfg, buyStrength: pre }, { relax: false }) : null; } catch { return null; } };
export const ftTable = (sigs, o = {}) => BS_LEVELS.flatMap(pre => { const kn = knOf(o.cfg, pre); return FT.opens.map(maxOpen => ftSim(sigs, { ...o, pre, maxOpen, kn })); });

// ── ③ 한 번 돌리기 (받아 둔 차트 · 코인 하나씩 · 멈춤 가능) ────────────────────
//  cc: ChartCache · onProg(0~1, 글) · stop() → true 면 멈춤 (돌려줌: { cancelled })
// 🔬 v200·v201 합침: 지난 성적 비용 = costOf(코인 · 지금 호가 안 봄) · 못 구하면 설정값
export const ftCost = (m, cfg = {}, rt0 = 0.18) => { try { const v = costOf(m, { ...cfg, feePct: cfg.feePct ?? 0.04, slippagePct: cfg.slippagePct ?? 0.05 }, { book: false }); return fin(v) && v > 0 ? v : rt0; } catch { return rt0; } };
export async function ftRun({ cc, cfg = {}, now = Date.now(), onProg = () => {}, stop = () => false, pause = () => new Promise(r => setTimeout(r, 0)), st = null } = {}) {
  if (!cc?.idx) return { error: '받아 둔 차트가 없어요 (📈 1년 시험 켜기)' };
  const coins = Object.values(cc.idx).filter(x => x?.u === 5 && x.n > SU.warm + 50).sort((a, b) => b.n - a.n || (a.m < b.m ? -1 : 1)).slice(0, FT.coins).map(x => x.m);
  if (coins.length < 3) return { error: `받아 둔 5분봉 코인이 ${coins.length}개뿐이에요 (3개↑ 필요)` };
  // 🔧 검사: 비용 = 수수료·미끄러짐 + 호가 차이 (📐 코인별 실제 비용을 알면 그것 · 모르면 호가 차이 0.05% 더함)
  const rt0 = ((cfg.feePct ?? 0.04) + (cfg.slippagePct ?? 0.05)) * 2, cap = stopCapOf(cfg), buyCap = Math.max(FT.loss, lossOwn(cfg) ?? 0), sigs = [];
  let sx = st; if (!sx) { try { sx = suState(); } catch { sx = { coins: {} }; } }
  let t0 = Infinity, t1 = -Infinity;
  for (let k = 0; k < coins.length; k++) {
    if (stop()) return { cancelled: true };
    onProg(k / coins.length, `${coins[k]} (${k + 1}/${coins.length})`);
    const S = await cc.load(coins[k], 5, now, false).catch(() => null); if (!S?.n) continue;
    t0 = Math.min(t0, S.t[0]); t1 = Math.max(t1, S.t[S.n - 1]);
    const rc = sx?.coins?.[coins[k]]?.rt, rt = Math.max(ftCost(coins[k], cfg, rt0) + FT.spread, fin(rc) ? rc : 0); // 🔬 v200 배운 슬리피지 (그 코인 10건부터 · 없으면 설정값)
    const xs = await ftCoin({ ...S, u: 5 }, { m: coins[k], rt, cap, buyCap, st: sx, pause, stop, cc: cfg.fakeDropStop !== 'off' });
    if (xs == null) return { cancelled: true };
    sigs.push(...xs);
  }
  onProg(1, '돈 흐름 계산');
  const rows = ftTable(sigs, { cfg });
  const res = { at: now, coins: coins.length, days: fin(t1 - t0) ? Math.round((t1 - t0) / 1440) : 0, sigs: sigs.length, rows };
  try { save(FT.key, res); } catch { /* 저장 못 해도 화면엔 */ }
  return res;
}
export const ftLast = () => { try { const r = load(FT.key, null); return r && Array.isArray(r.rows) ? r : null; } catch { return null; } };

// ── 화면 ──────────────────────────────────────────────────────────────────────
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—'), cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
export function ftCard(r = ftLast(), esc = x => String(x ?? ''), run = null) {
  const head = `<p class="note"><b>AI 판단 빼고 코드만</b> · 받아 둔 5분봉 90일 · 스캔 → 📐 자리·기대 문턱 → 🎚 확신도(코드 대용) → 🛑 손실 한도 → 동시 보유·실제 크기 계산·현금·최소 주문 → 우리 매도 규칙 · 비용(호가 차이 포함) 뺌 · 최대 낙폭은 손실을 산 순간 반영(보수적). 기대 수익은 같은 차트로 셈한 성적이라 실제보다 좋게 나올 수 있어요.</p>`;
  const btn = run ? `<div class="btnrow"><button type="button" id="ft-stop">■ 멈춤</button></div><p class="note" id="ft-prog">${esc(run)}</p>` : '<div class="btnrow"><button type="button" id="ft-run">📊 90일 전체 시험</button></div>';
  if (!r) return head + btn + '<p class="empty">아직 시험 결과가 없어요.</p>';
  const best = r.rows.slice().sort((a, b) => b.ret - a.ret)[0], nm = r.rows.find(x => x.pre === 'normal' && x.maxOpen === 15) || r.rows[0];
  const by = Object.entries(nm?.by || {}).sort((a, b) => b[1].n - a[1].n).slice(0, 10);
  const rbt = (() => { try { return ftRobust(r.rows, best); } catch { return ''; } })(); // 🧪 v207
  return head + btn + `<p class="note">${esc(new Date(r.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))} · 코인 ${r.coins}개 · ${r.days}일 · 신호 ${r.sigs}개</p>`
    + (rbt ? `<p class="note">${esc(rbt)}</p>` : '')
    + `<table class="sb"><tr><th>매수 강도 · 동시 보유</th><th>거래</th><th>승률</th><th>평균</th><th>수익</th><th>최대 낙폭</th></tr>${r.rows.map(x => `<tr${x === best ? ' style="font-weight:bold"' : ''}><td>${esc(BS_KO[x.pre] || x.pre)} · ${x.maxOpen}</td><td>${x.n}</td><td>${x.win ?? '—'}${x.win != null ? '%' : ''}</td><td class="${cl(x.avg)}">${pc(x.avg)}</td><td class="${cl(x.ret)}">${pc(x.ret)}</td><td class="dn">${x.mdd ? `−${x.mdd}%` : '—'}</td></tr>`).join('')}</table>`
    + (by.length ? `<h3>자리별 (⚖ 보통 · 15)</h3><table class="sb"><tr><th>자리</th><th>거래</th><th>승률</th><th>평균</th></tr>${by.map(([k, b]) => `<tr><td>${esc(k)}</td><td>${b.n}</td><td>${b.win}%</td><td class="${cl(b.avg)}">${pc(b.avg)}</td></tr>`).join('')}</table>` : '');
}

// 🧪 v207 굵게 표시한(가장 좋은) 줄 검사: 앞학습·뒤시험(그 줄 거래 시간 순) + 이웃값(같은 강도 다른 동시 보유 · 같은 동시 보유 옆 강도의 거래 평균)
export function ftRobust(rows = [], best = null) {
  if (!best) return '';
  const i = BS_LEVELS.indexOf(best.pre), nb = rows.filter(x => x !== best && ((x.pre === best.pre) || (x.maxOpen === best.maxOpen && Math.abs(BS_LEVELS.indexOf(x.pre) - i) === 1))).map(x => ({ m: x.avg, n: x.n }));
  const p = plateauTest(best.avg, nb, { nbPass: 1 });
  // 🔧 v207 검토: 전체 기간으로 고른 줄을 그대로 나눠 시험하지 않음 → 앞 70% 평균으로 다시 고른 줄이 뒤 30% 에서도 + 여야 (예전 결과엔 값이 없어 건너뜀)
  const cs = rows.filter(x => Number.isFinite(x.rb?.is)), bi = cs.length ? cs.slice().sort((x, y) => y.rb.is - x.rb.is)[0] : null;
  const selBad = !!bi && !(Number.isFinite(bi.rb.oos) && bi.rb.oos > 0), wf = best.rb?.st === 'ok' && selBad ? 'fail' : best.rb?.st;
  const a = wf === 'ok' ? '✓' : wf === 'fail' ? '✗' : '표본 부족', b = p.st === 'few' ? '' : ` · 이웃값 ${p.ok ? '✓' : '✗'}`;
  const bad = wf === 'fail' || p.st === 'fail', sel = selBad ? ` · 앞 기간으로 고른 줄(${BS_KO[bi.pre] || bi.pre} · ${bi.maxOpen})이 뒤에서 ${bi.rb.oos ?? '—'}%` : '';
  return `🧪 굵은 줄 검사: 앞학습·뒤시험 ${a}${b}${bad ? ' → 운일 수 있어 추천 안 함 (참고만)' : wf === 'ok' ? ' → 참고로 믿을 만함' : ''}${best.rb?.why ? ` · ${best.rb.why}` : ''}${sel}`;
}

// ── 기록 탭 v201 카드 세 개 붙이기 (main.js renderRecord 에서 부름) ───────────────
let FTRUN = null;
export function mountV201(engine, esc = x => String(x ?? ''), $ = s => document.querySelector(s)) {
  const rs = $('#rscard'); if (rs) { try { rs.innerHTML = rsCard(engine.cfg, esc); } catch (e) { rs.innerHTML = `<p class="empty">수빈 연구 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
  const sn = $('#sncard'); if (sn) { try { sn.innerHTML = snCard(engine.cfg, esc); const b = sn.querySelector('#sn-cancel'); if (b) b.onclick = () => { snCancel(); try { engine.ui?.say?.('CHIEF', '🛡 대표님이 안전망을 껐어요 → 고른 매수 강도로 돌아감 (오늘은 다시 안 켬)'); } catch { /* 화면 */ } mountV201(engine, esc, $); }; } catch (e) { sn.innerHTML = `<p class="empty">안전망 카드를 못 그렸어요: ${esc(e.message)}</p>`; } }
  const ft = $('#ftcard'); if (!ft) return;
  const draw = () => {
    ft.innerHTML = ftCard(ftLast(), esc, FTRUN ? FTRUN.msg : null);
    const go = ft.querySelector('#ft-run'), st = ft.querySelector('#ft-stop');
    if (st) st.onclick = () => { if (FTRUN) FTRUN.stop = true; };
    if (go) go.onclick = async () => {
      if (FTRUN) return;
      FTRUN = { stop: false, msg: '준비 중…' }; draw();
      try {
        if (engine.yrCache?.init) await engine.yrCache.init();
        const r = await ftRun({ cc: engine.yrCache, cfg: engine.cfg, onProg: (f, t) => { if (FTRUN) { FTRUN.msg = `${Math.round(f * 100)}% · ${t}`; const p = ft.querySelector('#ft-prog'); if (p) p.textContent = FTRUN.msg; } }, stop: () => !!FTRUN?.stop });
        FTRUN = null; draw();
        if (r?.error || r?.cancelled) { const p = document.createElement('p'); p.className = 'note'; p.textContent = r.error || '멈췄어요 (예전 결과 그대로)'; ft.appendChild(p); }
      } catch (e) { FTRUN = null; draw(); }
    };
  };
  if (!FTRUN || !ft.querySelector('#ft-prog')) draw();
}
