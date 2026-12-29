// 📈 v228.186 유진 주식 두뇌 3단계: 스캐너 (관찰 목록 → 1분마다 거름 + 특징 사진 · 사고팔 판단 없음 · 점수 없음 · 주문 없음)
//  넣는 것: 2단계 엔진이 모은 것만 (끝난 1분봉 · 값 · 호가 차이 · 종목 조건 · 지난 장 기록) · 이 파일은 토스를 부르지 않음
//  거름 (하나라도 걸리면 scan_ok 아님 · 걸린 이유를 다 적음): 주식팀·지수 종목 · 보통주 조건·유의사항/VI · 정규장 · 값 신선·지연 · 값 범위 · 호가차 · 봉 (수·신선·빈 분) · 거래대금
//  순위는 보여 주기용 (RVOL 큰 순 → 거래대금 큰 순) · 매수 신호 아님
//  사진: 종목마다 1분에 한 장 · 장 시작 뒤 60분씩 한 묶음 · 하루 최대 snapMax 장 · 저장은 엔진의 'pt-yjs' (날짜 수는 엔진이 지킴)
//  숫자는 전부 가설 (⚙ 설정 yjScan 으로 바꿀 수 있음 · 화면 칸은 아직 없음)
import { yjiAll, yjiPrep, yjiDirection } from './yjsind.js';

const MIN = 60e3;
const fin = x => typeof x === 'number' && Number.isFinite(x);
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
const short = (x, n = 80) => String(x?.message ?? x ?? '').replace(/[\r\n]+/g, ' ').slice(0, n);
export const YJC = Object.freeze({
  scanAtMs: 30e3, top: 5, snapMax: 420, snapChunk: 60, minBars: 20, lagMaxMs: 60e3, barLagMaxMs: 150e3, obMaxAgeMs: 6 * 60e3, pxStaleMs: 180e3,
  KR: Object.freeze({ maxSpreadBp: 30, pxMin: 1000, pxMax: 1e6, minValue: 2e9 }),
  US: Object.freeze({ maxSpreadBp: 15, pxMin: 3, pxMax: 2000, minValue: 2e6 }),
});
// 설정 (기본값 + ⚙ yjScan 의 양수만) · 시장마다 따로
export function yjcParams(cfg, mc) {
  const o = obj(cfg?.yjScan) || {}, m = obj(o[mc]) || {}, D = YJC[mc] || YJC.KR;
  const pos = (x, d) => (fin(+x) && +x > 0 && x !== null && x !== '' && typeof x !== 'boolean' ? +x : d);
  return { maxSpreadBp: pos(m.maxSpreadBp, D.maxSpreadBp), pxMin: pos(m.pxMin, D.pxMin), pxMax: pos(m.pxMax, D.pxMax), minValue: pos(m.minValue, D.minValue),
    minBars: Math.round(pos(o.minBars, YJC.minBars)), lagMaxMs: pos(o.lagMaxMs, YJC.lagMaxMs), barLagMaxMs: pos(o.barLagMaxMs, YJC.barLagMaxMs), obMaxAgeMs: pos(o.obMaxAgeMs, YJC.obMaxAgeMs), pxStaleMs: pos(o.pxStaleMs, YJC.pxStaleMs) };
}
export const YJC_WHY_KO = Object.freeze({ excluded: '주식팀·지수 종목', ineligible: '종목 조건', warning: '유의·VI', session: '정규장 아님', px_stale: '값 오래됨', lag: '지연 큼', price_range: '값 범위 밖', spread_unknown: '호가 모름', spread_wide: '호가차 넓음', few_bars: '봉 모자람', bars_stale: '봉 오래됨', gap: '빈 분 있음', value_low: '거래대금 적음', value_unknown: '거래대금 모름', error: '계산 오류' });

// 거름 (셈만): 걸린 것·통과한 것을 다 돌려줌 [{ k, ok, why }] · never = 절대 후보가 아닌 종목 (주식팀 + 지수 대신 보는 ETF)
export function yjcFilters({ sym, never = [], elig = null, phase = '', px = null, ob = null, f = null, t = 0, p }) {
  const out = [], add = (k, why) => out.push({ k, ok: !why, why: why || '' });
  add('excluded', never.includes(sym) ? 'excluded' : '');
  add('eligible', elig?.ok === true ? '' : /^warn_/.test(String(elig?.why || '')) ? 'warning' : 'ineligible');
  add('session', phase === 'regular' ? '' : 'session');
  const pxOk = px && fin(px.px) && px.px > 0 && fin(px.ts) && t - px.ts <= p.pxStaleMs;
  add('price_fresh', pxOk ? '' : 'px_stale');
  add('lag', pxOk && fin(px.lag) && px.lag <= p.lagMaxMs ? '' : pxOk ? 'lag' : 'px_stale');
  add('price_range', pxOk && px.px >= p.pxMin && px.px <= p.pxMax ? '' : pxOk ? 'price_range' : 'px_stale');
  const obOk = ob && fin(ob.spr) && ob.spr >= 0 && fin(ob.rx) && t - ob.rx <= p.obMaxAgeMs;
  add('spread', !obOk ? 'spread_unknown' : ob.spr > p.maxSpreadBp ? 'spread_wide' : '');
  const barWhy = !f || f.st === 'stale' || !fin(f.asOf) || t - f.asOf > p.barLagMaxMs ? 'bars_stale' : f.holes > 0 ? 'gap' : f.n1 < p.minBars ? 'few_bars' : '';
  add('bars', barWhy);
  const val = f?.vwap?.st === 'ok' ? f.vwap.val : null;
  add('value', !fin(val) ? 'value_unknown' : val < p.minValue ? 'value_low' : '');
  return out;
}
// 순위 (보여 주기용): 통과한 것 먼저 → RVOL 아는 것 먼저·큰 순 → 거래대금 큰 순 → 종목 이름
export function yjcRank(rows) {
  const rv = r => (r.f?.rvol?.st === 'ok' ? r.f.rvol.v : null), val = r => (fin(r.f?.vwap?.val) ? r.f.vwap.val : -1);
  return rows.slice().sort((a, b) => (b.ok - a.ok) || ((rv(b) != null) - (rv(a) != null)) || ((rv(b) ?? 0) - (rv(a) ?? 0)) || (val(b) - val(a)) || (a.sym < b.sym ? -1 : 1));
}
const r7 = x => (fin(x) ? +x.toPrecision(7) : x);
const pack = x => (Array.isArray(x) ? x.map(pack) : obj(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, pack(v)])) : r7(x));

// 한 시장 한 번 훑기 (셈만) · m = 엔진의 그 시장 상태 (읽기만) · hist(sym) → 지난 장들
export function yjcScan({ mc, m, t, ct, cfg = {}, never = [], proxy = [], hist = () => [], ind = yjiAll }) {
  const sess = m.cal.reg, p = yjcParams(cfg, mc), rows = [];
  const dir = proxy.map(s => {
    try { const se = m.proxy?.[s]; const d = se ? yjiDirection(yjiPrep(se.bars, sess, ct), sess) : { v: { ema: null, vwap: null }, st: 'stale' }; return { sym: s, ema: d.v.ema, vw: d.v.vwap, st: d.st }; } catch { return { sym: s, ema: null, vw: null, st: 'stale' }; }
  });
  for (const s of m.watch || []) {
    let row;
    try {
      const hs = hist(s) || [], pd = m.cal.prevDate, pc = pd ? hs.find(h => h.date === pd && h.lastT === h.e) : null;
      const f = ind({ bars: m.series?.[s]?.bars || [], sess, ct, prior: hs, prevClose: pc ? pc.lastC : null });
      const px = m.px?.[s] || null, ob = m.ob?.[s] || null;
      const flt = yjcFilters({ sym: s, never, elig: m.elig?.[s], phase: m.phase, px, ob, f, t, p });
      const fail = flt.filter(x => !x.ok).map(x => x.why);
      row = { sym: s, nm: String(m.info?.[s]?.name || '').slice(0, 20), ok: !fail.length, why: fail[0] || '', fail: [...new Set(fail)], flt, f, px: px && fin(px.px) ? px.px : null, lag: px && fin(px.lag) ? px.lag : null, spr: ob && fin(ob.spr) ? ob.spr : null };
    } catch (e) { row = { sym: s, nm: '', ok: false, why: 'error', fail: ['error'], flt: [], f: null, px: null, lag: null, spr: null, err: short(e, 60) }; }
    if (never.includes(s)) { row.ok = false; if (!row.fail.includes('excluded')) { row.fail.unshift('excluded'); row.why = 'excluded'; } } // 무슨 일이 있어도 후보 아님
    rows.push(row);
  }
  const ranked = yjcRank(rows), okRows = ranked.filter(r => r.ok), failN = {};
  for (const r of rows) if (!r.ok) failN[r.why] = (failN[r.why] || 0) + 1;
  return { mc, at: t, ct, date: m.date, n: rows.length, okN: okRows.length, rows: ranked, fail: failN, dir,
    top: okRows.slice(0, YJC.top).map(r => ({ sym: r.sym, nm: r.nm, px: r.px, vw: r.f.vwap.st === 'ok' ? r.f.vwap.dist : null, rsi: r.f.rsi.v, rv: r.f.rvol.v, rvSt: r.f.rvol.st, spr: r.spr })) };
}

// 스캐너 (엔진 박자 끝에 tick(X, t) · 시장마다 1분에 한 번 · 정규장만 · 오류는 그 시장·그 종목 안에서 끝남)
//  X = 엔진이 주는 것: mk(mc) · excl · proxy · closeGraceMs · hist(mc, syms) · histOf(mc, sym) · snapLoad · snapSave
export function makeYjsScan({ cfg = () => ({}), ind = yjiAll } = {}) {
  const mk = () => ({ d: '', minute: -1, res: null, live: false, err: '', errAt: 0, chunks: {}, n: 0 });
  const S = { KR: mk(), US: mk() };
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  async function snap(X, mc, st, res, sess) {
    const i = Math.floor((res.at - sess.s) / MIN);
    if (!(i >= 0) || i >= YJC.snapMax) return; // 하루 최대 장수
    const k = Math.floor(i / YJC.snapChunk);
    for (const r of res.rows) {
      try {
        let c = st.chunks[r.sym];
        if (!c || c.k !== k) { // 새 묶음 (다시 켠 뒤면 저장된 묶음을 이어 씀)
          let old = null; try { old = await X.snapLoad(mc, res.date, r.sym, k); } catch { old = null; }
          c = st.chunks[r.sym] = { k, rows: Array.isArray(old) ? old.filter(x => obj(x) && fin(x.i) && Math.floor(x.i / YJC.snapChunk) === k && x.i < i).slice(-YJC.snapChunk) : [] };
        }
        const row = pack({ i, t: res.at, asOf: r.f?.asOf ?? null, ok: r.ok, fail: r.fail, px: r.px, lag: r.lag, spr: r.spr, flt: Object.fromEntries(r.flt.map(x => [x.k, x.ok ? 1 : x.why])), f: r.f, dir: res.dir });
        if (c.rows.length && c.rows[c.rows.length - 1].i === i) c.rows[c.rows.length - 1] = row; else c.rows.push(row);
        if (c.rows.length > YJC.snapChunk) c.rows.splice(0, c.rows.length - YJC.snapChunk);
        X.snapSave(mc, res.date, r.sym, k, c.rows);
      } catch (e) { st.err = `사진 저장: ${short(e, 50)}`; st.errAt = res.at; }
    }
    for (const s of Object.keys(st.chunks)) if (!res.rows.some(r => r.sym === s)) delete st.chunks[s]; // 관찰에서 빠진 종목 (메모리 안 쌓이게)
  }
  async function market(X, mc, t) {
    const m = X.mk(mc), st = S[mc];
    if (!m || m.phase !== 'regular' || !m.cal?.reg) { st.live = false; return; }
    if (st.d !== m.date) { st.d = m.date; st.minute = -1; st.res = null; st.chunks = {}; st.err = ''; }
    st.live = true;
    const minute = Math.floor(t / MIN);
    if (minute === st.minute || t % MIN < YJC.scanAtMs) return; // 1분에 한 번 · 분의 뒤쪽 (그 분의 봉이 들어올 시간)
    st.minute = minute;
    const ct = Math.floor((t - (X.closeGraceMs || 0)) / MIN) * MIN, never = [...new Set([...(X.excl || []), ...Object.values(X.proxy || {}).flat()])];
    try { await X.hist(mc, m.watch || []); } catch { /* 지난 장 기록 없이 (RVOL = 기록 모자람) */ }
    const res = yjcScan({ mc, m, t, ct, cfg: C(), never, proxy: X.proxy?.[mc] || [], hist: s => X.histOf(mc, s), ind });
    st.res = res; st.n++; st.err = '';
    await snap(X, mc, st, res, m.cal.reg);
  }
  return {
    async tick(X, t) {
      for (const mc of Object.keys(S)) { try { await market(X, mc, t); } catch (e) { S[mc].err = short(e); S[mc].errAt = t; } }
    },
    last: mc => S[mc]?.res || null,
    // 화면·폰으로 (숫자·짧은 글만)
    view() {
      const out = { v: 1, mk: {} };
      for (const [mc, st] of Object.entries(S)) {
        const r = st.res;
        out.mk[mc] = { live: st.live, at: r?.at || 0, n: r?.n || 0, okN: r?.okN || 0, top: r?.top || [], fail: { ...(r?.fail || {}) }, dir: r?.dir || [], err: st.err, runs: st.n };
      }
      return out;
    },
    _s: S,
  };
}

// ── 폰으로 보낼 것 거르기 (숫자·짧은 글·종목 이름만)
const SYM_RE = /^(?:(?=.*\d)[0-9A-Z]{6}|[A-Z]{1,5}(?:[.-][A-Z]{1,2})?)$/;
const S_ = (x, n) => String(x ?? '').replace(/[<>\r\n]/g, ' ').slice(0, n);
const N_ = x => (x !== null && x !== '' && typeof x !== 'boolean' && fin(+x) ? +x : null);
const DIR_E = ['up', 'down', 'flat'], DIR_V = ['above', 'below', 'at'], ST = ['ok', 'warmup', 'stale', 'gap', 'need_history'];
export function yjcViewIn(o) {
  if (!obj(o) || !obj(o.mk)) return null;
  const one = x => {
    if (!obj(x)) return null;
    const at = N_(x.at);
    return {
      live: x.live === true, at: at != null && at > 0 && at < 8.64e15 ? Math.round(at) : 0, n: Math.max(0, Math.min(99, Math.round(N_(x.n) || 0))), okN: Math.max(0, Math.min(99, Math.round(N_(x.okN) || 0))),
      top: (Array.isArray(x.top) ? x.top : []).filter(r => obj(r) && SYM_RE.test(String(r.sym || ''))).slice(0, YJC.top).map(r => ({ sym: String(r.sym), nm: S_(r.nm, 20), px: N_(r.px), vw: N_(r.vw), rsi: N_(r.rsi), rv: N_(r.rv), rvSt: ST.includes(r.rvSt) ? r.rvSt : 'stale', spr: N_(r.spr) })),
      fail: Object.fromEntries(Object.entries(obj(x.fail) || {}).filter(([k]) => Object.hasOwn(YJC_WHY_KO, k)).slice(0, 16).map(([k, v]) => [k, Math.max(0, Math.round(+v || 0))])),
      dir: (Array.isArray(x.dir) ? x.dir : []).filter(r => obj(r) && SYM_RE.test(String(r.sym || ''))).slice(0, 4).map(r => ({ sym: String(r.sym), ema: DIR_E.includes(r.ema) ? r.ema : null, vw: DIR_V.includes(r.vw) ? r.vw : null, st: ST.includes(r.st) ? r.st : 'stale' })),
      err: S_(x.err, 80), runs: Math.max(0, Math.round(N_(x.runs) || 0)),
    };
  };
  const mk = {};
  for (const mc of ['KR', 'US']) { const v = one(o.mk[mc]); if (v) mk[mc] = v; }
  return { v: 1, mk };
}

// ── 유진 카드에 붙는 줄 (그리기만) · 390px 폰에 맞는 짧은 글
const PROXY_KO = Object.freeze({ '069500': 'KODEX 200', '229200': '코스닥150', SPY: 'SPY', QQQ: 'QQQ' });
const sign = (x, d = 1) => (fin(x) ? `${x > 0 ? '+' : ''}${x.toFixed(d)}%` : '—');
export const yjcPx = (mc, x) => (!fin(x) ? '—' : mc === 'KR' ? `${Math.round(x).toLocaleString('en-US')}원` : `$${x.toFixed(2)}`);
export function yjcCardHtml(x, mc, { esc = s => String(s), flag = '', hm = () => '' } = {}) {
  if (!x) return '';
  const out = [];
  if (!x.at) out.push(`<p class="note">${flag} 🔎 스캔: ${x.live ? '첫 스캔 기다리는 중 (1분마다)' : '정규장에만 해요'}</p>`);
  else {
    out.push(`<p class="note">${flag} 🔎 스캔 ${esc(hm(x.at))} · 통과 ${x.okN}/${x.n}종목${x.live ? '' : ' (장 끝 · 마지막 것)'}</p>`);
    x.top.forEach((r, i) => {
      const rv = r.rvSt === 'ok' && fin(r.rv) ? `${r.rv.toFixed(1)}배` : r.rvSt === 'need_history' ? '기록 모자람' : '—';
      out.push(`<p class="note">　${i + 1}. ${esc(r.nm || r.sym)} ${esc(yjcPx(mc, r.px))} · VWAP ${sign(r.vw, 2)} · RSI ${fin(r.rsi) ? Math.round(r.rsi) : '—'} · RVOL ${rv} · 호가차 ${fin(r.spr) ? `${(r.spr / 100).toFixed(2)}%` : '—'}</p>`);
    });
    if (!x.top.length) out.push('<p class="note">　통과한 종목 없음</p>');
    const fl = Object.entries(x.fail).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    if (fl.length) out.push(`<p class="note">　걸러짐 ${fl.reduce((a, [, n]) => a + n, 0)}: ${fl.slice(0, 3).map(([k, n]) => `${YJC_WHY_KO[k] || k} ${n}`).join(' · ')}</p>`);
  }
  if (x.dir.length) {
    const d = x.dir.map(r => `${PROXY_KO[r.sym] || r.sym} ${r.vw === 'above' ? 'VWAP 위' : r.vw === 'below' ? 'VWAP 아래' : r.vw === 'at' ? 'VWAP 근처' : '준비 중'}${r.ema === 'up' ? ' · 추세 ↑' : r.ema === 'down' ? ' · 추세 ↓' : r.ema === 'flat' ? ' · 추세 →' : ''}`).join(' / ');
    out.push(`<p class="note">　🧭 시장 방향 (보기만 · 안 삼): ${esc(d)}</p>`);
  }
  if (x.err) out.push(`<p class="note">　스캔 오류: ${esc(x.err)}</p>`);
  return out.join('');
}
