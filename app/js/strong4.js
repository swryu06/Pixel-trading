// 💪 v228.x 압도적 합의는 다인 관망이어도 삼 (대표님 결정 2 · 01:58 비트코인 +5.4점 · 사요 4 · 안 사요 0 인데 다인 관망이라 안 삼 → "이번 비트코인은 샀어야지")
//  조건 (토론 전 서로 안 본 표 · 🤝 합의 카드와 같은 값): 사요 ≥ 4명 · 안 사요 ≤ 1명 · 회의 점수 ≥ 4.0점
//  지금 (⚙ strongBuy 'live' 기본 · 'off' 예전 그대로):
//   · 다인(또는 도현)이 관망이면 → 이유와 상관없이 리스크 위원회·승우에게 넘김 (agents · s4Dain) · 📝 다인 약한 관망 ×0.5 · 다인 더 사기보다 먼저
//   · 승우·리스크 위원회가 관망·반대여도, 조심 관문(승우 확신 기준 · 🎚 확신도 · 💸 배운 비용 문턱(기본 비용 확인은 그대로) · 늦은 신호·대기 · 회의 중 관문 닫힘 · 🔍 다인 거부)에 걸려도 → 평소 크기 ×1 로 삼
//   · 예외 (관망 그대로): 손절이 너무 멂 · 공지·유의·큰 악재 · BTC 급락 · 호가 넓음·얇음 (호가 차이 > 0.5%)
//   · 막는 관문(HARD)은 그대로: 킬·브레이커·하루 손실·보유 수·하루 거래 수·한 코인 한도·손실 중인 보유(물타기 없음)·현금·최소 주문·같은 코인 대기 주문·저장소·빗썸 끊김·경제 일정·업비트 공지·시장 폭·BTC 15분 하락·손절 너무 멂
//   · 크기: 승우·리스크 위원회 크기 대신 ×1 · 📝 ×0.5 · 🛎 ×0.3 · 👔 줄이기와 안 겹침 (꼬리표를 뗌) · ⏳⏳ ×1.5 · 조합·투표 키우기도 빼고 평소 크기까지만
//   · 손절·목표: 회의 계획 (다인·리스크 위원회 계획) · 같은 코인 2시간에 1번 · 꼬리표 pos.ai.s4 = 1
//   · ↩ 자동 쉼: 이 꼬리표 거래 최근 10건(5건↑) 수익률 합 < 0 → 3일 쉼 (예전 그대로) → 다시 실전 (그 뒤 거래만 셈)
//  가벼운 모듈 (store 만) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈
import { load, save } from './store.js';

export const S4 = Object.freeze({ buy: 4, no: 1, score: 4.0, coinMs: 2 * 3600e3, n: 10, minN: 5, offMs: 3 * 86400e3, spMax: 0.5, st: 'strong4St', keep: 60 });
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`;
const won = v => Math.round(+v || 0).toLocaleString();
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const s4Mode = cfg => (cfg?.strongBuy === 'off' ? 'off' : 'live');

// ── 상태 { buys: [{ at, m, md }], rest?: { until, at, n, s }, from } ─────
let ST = null;
export function s4State() {
  if (ST) return ST;
  try { const s = load(S4.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.buys)) ST.buys = [];
  return ST;
}
const stSave = () => { try { if (ST) { ST.buys = ST.buys.slice(-S4.keep); save(S4.st, ST); } } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _s4Reset = () => { ST = null; };

// ── 표 (순수): 점수판 줄 (agents: cnK 사요 수 · cnV 표 낸 수 · total 점수) → { buy, no, sc, ok } ─────
export function s4Votes(row) {
  if (!row || row.ai0 || row.pre) return null;
  const buy = +row.cnK, nv = +row.cnV, sc = +row.total;
  if (!fin(buy) || !fin(nv) || !fin(sc)) return null;
  const no = Math.max(0, nv - buy);
  return { buy, no, sc: r2(sc), ok: buy >= S4.buy && no <= S4.no && sc >= S4.score - 1e-9 };
}
// 토론 전 (agents): 이 후보가 💪 조건이면 🔍 다인 토론 전 거름 · 🔮 다인 거절 예측으로 회의를 끊지 않음 (다인 관망이어도 삼 · 토론·다인 계획·리스크 위원회·승우는 그대로)
export function s4Pre(cfg, row, now = Date.now()) {
  try { if (s4Mode(cfg) === 'off' || cfg?.mode === 'hand' || row?.hv || !s4Votes(row)?.ok) return false; return s4Phase(cfg, now) !== 'rest'; } catch { return false; }
}
export const s4Say = (nm, q, tail = '다인 관망이어도 삽니다') => `💪 ${nm}: 사요 ${q.buy} · 안 사요 ${q.no} · ${q.sc}점 → 압도적 합의라 ${tail}`;

// ── 예외 (순수): 손절이 너무 멂 · 공지·유의 · BTC 급락 · 호가 넓음·얇음 → 이유 글 | '' ─────
export const S4_EXC_CODE = Object.freeze({ notice: '공지·유의', btc_drop: 'BTC 급락', thin_book: '호가 얇음' });
//  🔧 검토: 글 찾기는 부정·가정 말(없음·아님·않음·낮음·하면·경우·뒤)이 바로 뒤에 오면 예외 아님 · '유의미'·'유의해' 같은 보통 말은 공지·유의로 안 봄
const NEG = '(?!.{0,8}(없|아니|아님|않|낮|적음|하면|할 ?경우|할 ?때|시 |대비|뒤|이후|후 |후에|후엔))';
export const S4_EXC_TXT = Object.freeze([
  [new RegExp(`(?:손절.{0,6}(너무|지나치게|과하게|과도하게).{0,4}(멀|넓|깊)|손절.{0,4}(멂|멀어|멀다|멀고|멀리)|손실 ?한도.{0,6}(넘|초과))${NEG}`), '손절이 너무 멂'],
  [new RegExp(`(?:투자 ?유의|거래 ?유의|유의 ?(종목|지정|촉구)|공지|상장 ?폐지|상폐|거래 ?지원 ?종료|입출금 ?(중단|정지))${NEG}`), '공지·유의'],
  [new RegExp(`(?:(BTC|비트코인|비트).{0,6}(급락|폭락))${NEG}`), 'BTC 급락'],
  [new RegExp(`(?:호가.{0,6}(넓|얇|공백)|스프레드.{0,6}(넓|큼|커)|밀림 ?큼)${NEG}`), '호가 넓음·얇음'],
]);
export function s4Exc({ codes = [], texts = [], hv = false, spreadPct = null } = {}) {
  if (hv) return '큰 악재 뉴스';
  for (const c of Array.isArray(codes) ? codes : []) if (S4_EXC_CODE[c]) return S4_EXC_CODE[c];
  const t = (Array.isArray(texts) ? texts : []).filter(x => typeof x === 'string').join(' \n ').slice(0, 4000);
  for (const [re, ko] of S4_EXC_TXT) if (re.test(t)) return ko;
  if (fin(+spreadPct) && spreadPct !== null && +spreadPct > S4.spMax + 1e-9) return `호가 차이 ${r2(+spreadPct)}% > ${S4.spMax}%`;
  return '';
}
const zTexts = z => (z ? [z.summary, z.thesis, z.risk_evidence, z.bear_best] : []);
// 회의 결과 전체에서 예외 찾기 (다인·승우·리스크 위원회 글 · 위험 칸 · 호가)
export function s4ExcRes(res, row = null) {
  const z = res?.zen || {}, a = res?.ace || {};
  const codes = [...(Array.isArray(z.risk_codes) ? z.risk_codes : []), ...(Array.isArray(a.risk_codes) ? a.risk_codes : [])];
  const texts = [...(z.s4 ? [] : zTexts(z)), res?.riskWhy]; // 💪 다인 관망을 넘긴 회의는 다인 글을 이미 봄 (s4Dain) · 승우 글은 위험 칸만 (가정 문장 '급락하면 손절' 로 막지 않게)
  return s4Exc({ codes, texts: texts.filter(Boolean), hv: !!(row?.hv || res?.pick?.hv), spreadPct: res?.pick?.book?.spreadPct ?? null });
}

// ── 지금 상태 · 자동 쉼 ─────
const mOk = (t, mode) => !mode || (t?.mode || 'dry') === mode;
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const s4Tr = (trades, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.s4 && mOk(t, mode) && fin(+t.pct));
export function s4Guard(st, trades = [], { now = Date.now(), mode = null } = {}) {
  const says = [];
  if (st.rest && !(now < +st.rest.until)) { st.from = +st.rest.until; delete st.rest; says.push('💪 압도적 합의 매수: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'); }
  if (!st.rest) {
    const last = s4Tr(trades, mode).filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-S4.n), s = last.reduce((a, t) => a + +t.pct, 0);
    if (last.length >= S4.minN && s < 0) { st.rest = { until: now + S4.offMs, at: now, n: last.length, s: r2(s) }; says.push(`↩ 💪 압도적 합의 매수: 최근 ${last.length}건 합 ${sg(s)}% < 0 → 3일 쉼 (다인 관망이면 예전처럼 안 삼)`); }
  }
  return says;
}
export function s4Phase(cfg, now = Date.now(), st = s4State()) {
  if (s4Mode(cfg) === 'off') return 'off';
  if (st.rest && now < +st.rest.until) return 'rest';
  return 'live';
}
const coinRecent = (m, now, mode, st = s4State()) => st.buys.some(b => b?.m === m && (b.md || mode) === mode && now - +b.at < S4.coinMs);

// ── 회의 자리 (agents · 다인 계획 뒤 · 다인/도현 관망일 때) → { q, warn } | null ─────
//  o: { z, dp, top (점수판 줄), pick, cfg, io, hv, now, mode }
export function s4Dain(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), z = o.z;
  if (!z || z.verdict !== 'HOLD' || s4Mode(cfg) === 'off' || cfg.mode === 'hand') return null;
  const q = s4Votes(o.top); if (!q?.ok) return null;
  const nm = o.pick?.name || o.pick?.market || o.top?.name || '';
  const say = t => { try { o.io?.say?.('INSP', t); } catch { /* 말만 */ } };
  const dp = o.dp, ex = s4Exc({ codes: z.risk_codes, texts: [...zTexts(z), ...(Array.isArray(dp?.d?.warn) ? dp.d.warn : [])], hv: !!o.hv, spreadPct: o.pick?.book?.spreadPct ?? null });
  if (ex) { say(`💪 ${nm}: 사요 ${q.buy} · 안 사요 ${q.no} · ${q.sc}점이지만 ${ex}라 관망 그대로`); return null; }
  const st = s4State(); s4Guard(st, jTrades(), { now, mode: cfg.mode || 'dry' });
  if (s4Phase(cfg, now, st) === 'rest') { say(`💪👻 ${nm}: 압도적 합의지만 최근 성적이 나빠 3일 쉼이라 관망 그대로 (기록만)`); return null; }
  if (coinRecent(String(o.pick?.market || o.top?.market || ''), now, cfg.mode || 'dry', st)) return null; // 같은 코인 2시간에 1번
  const codes = (Array.isArray(z.risk_codes) ? z.risk_codes : []).filter(c => typeof c === 'string').slice(0, 8);
  return { q: { ...q, ...(codes.length ? { c: codes } : {}) }, warn: `💪 압도적 합의 (사요 ${q.buy} · 안 사요 ${q.no} · ${q.sc}점) → 다인 관망을 넘겨 리스크 위원회·승우가 봄 (사면 ×1)` };
}

// ── 엔진: 이 회의 결과를 💪 로 살까 → { res } · { deny } · null ─────
export function s4WhyNot(eng, res, now = Date.now()) {
  const cfg = eng?.cfg || {}, mode = cfg.mode || 'dry';
  if (s4Mode(cfg) === 'off') return '⚙ 끔';
  if (mode === 'hand') return '직접 주문';
  const st = s4State();
  const says = s4Guard(st, jTrades(), { now, mode }); if (says.length) { stSave(); for (const t of says) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } } }
  if (s4Phase(cfg, now, st) === 'rest') return `3일 쉼 (최근 ${st.rest.n}건 합 ${sg(st.rest.s)}%)`;
  if (coinRecent(res.market, now, mode, st)) return '같은 코인 2시간 안';
  const pd = eng.st?.pending; if (pd && pd.status !== 'done' && pd.market === res.market) return '같은 코인 주문 대기 중';
  const px = +res.pick?.ticker?.price, held = (eng.st?.positions || []).find(p => p?.market === res.market);
  if (held && px > 0 && +held.entry > 0 && px < +held.entry) return '이미 보유 중인데 손실 중 (물타기 없음)';
  return '';
}
const planOk = (res, px) => { const s = +res?.plan?.stop_price, g = +res?.plan?.target_price; return s > 0 && s < px && g > px; };
// 💪 매수용 회의 결과 (승우 매수 · ×1 · 다른 줄이기·키우기 꼬리표 뗌)
export function s4Res(res, q) {
  const { wait, others, sizeX, extra, am, amK, amW, amP, acd, ad, adK, adF, adX, forceProbe, dw5, mf, dpz, ...x } = res;
  const { am: _a1, ad: _a2, adF: _a3, adX: _a4, dw5: _a5, dw5k: _a6, mf: _a7, dp: _a8, dpk: _a9, ...ai0 } = res.ai || {}; // 🏅 v228.175 검토: 💪 ×1 은 고득점 다인 통과 ×0.5 꼬리표(dp)도 뗌
  const { av, avX, avk, am: _c1, amS, ...ace0 } = res.ace || { confidence: 0, noCal: true };
  const { dw5: _z1, ...zen0 } = res.zen || {};
  return { ...x, ...(res.decision === 'BUY' ? {} : { extras: [] }), pick: { ...res.pick, s4: 1 }, decision: 'BUY', s4: { buy: q.buy, no: q.no, sc: q.sc }, zen: zen0,
    ace: { ...ace0, decision: 'BUY', confidence: fin(+ace0.confidence) ? +ace0.confidence : 0, ...(res.ace ? {} : { noCal: true }) },
    guard: { ...(res.guard || {}), approve: true, size_multiplier: res.ai?.nc ? Math.min(0.5, +res.guard?.size_multiplier > 0 ? +res.guard.size_multiplier : 0.5) : 1 }, ai: { ...ai0, s4: 1 }, via: res.via || undefined,
    ...(res.cfd && typeof res.cfd === 'object' ? { cfd: { ...res.cfd, ...(Array.isArray(res.cfd.cc) ? { cc: [...res.cfd.cc] } : {}) } } : {}) };
}
const tailOf = res => (res.zen?.s4 ? '다인 관망이어도 삽니다' : res.decision !== 'BUY' ? (res.reason === 'risk' ? '리스크 위원회가 막아도 삽니다' : '승우 관망이어도 삽니다') : '조심 관문 없이 ×1로 삽니다');
export function s4Try(eng, res, now = Date.now()) {
  if (!res || typeof res !== 'object' || res.extra || res.mf || res.bigIn || res.s4 || !res.market || !res.pick) return null;
  const conv = !!res.zen?.s4; // 💪 agents 가 다인 관망을 넘긴 회의 (못 사면 관망으로 되돌림)
  const no = why => (conv ? { deny: why } : null);
  if (s4Mode(eng?.cfg) === 'off') return no('⚙ 끔');
  const row = Array.isArray(res.board) ? res.board.find(b => b?.market === res.market) : null;
  const q = s4Votes(row); if (!q?.ok) return no('표·점수 모자람');
  const px = +res.pick?.ticker?.price;
  if (!(px > 0) || !planOk(res, px) || !res.zen) return no('회의 계획 없음');
  const ex = s4ExcRes(res, row); if (ex) return no(ex);
  const why = s4WhyNot(eng, res, now); if (why) return no(why);
  return { res: s4Res(res, q), q, tail: tailOf(res) };
}

// ── 주문 직전: 키운 배수는 빼고 평소 크기까지만 (×1) ─────
export function s4Cap(pd, cfg = {}) {
  if (!pd || !pd.ai?.s4 || pd.s4Done) return null;
  pd.s4Done = 1;
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1) * (+pd.ai?.dwk > 1 ? +pd.ai.dwk : 1);
  if (!(u0 > 1 + 1e-9)) return null;
  const rt = ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2;
  if (pd.dca && +pd.dca.S > 0) {
    const S = +pd.dca.S, S1 = Math.floor(S / u0), f = S1 / S;
    pd.dca = { ...pd.dca, S: S1, k1: Math.floor(+pd.dca.k1 * f), k2: Math.floor(+pd.dca.k2 * f) }; pd.krw = Math.floor(+pd.krw * f);
    pd.maxLossKRW = Math.min(+pd.maxLossKRW || Infinity, Math.round(S1 * ((+pd.stopPct || 0) + rt) / 100));
    return { krw: S1, tot: S };
  }
  const tot = (+pd.krw || 0) + (+pd.split?.rest || 0); if (!(tot > 0)) return null;
  const krw = Math.floor(tot / u0);
  if (pd.split?.rest > 0) { const first = Math.floor(pd.krw * krw / tot); pd.split.rest = Math.floor(krw - first); pd.krw = first; } else pd.krw = krw;
  pd.maxLossKRW = Math.min(+pd.maxLossKRW || Infinity, Math.round(krw * ((+pd.stopPct || 0) + rt) / 100));
  try { const qa = Array.isArray(pd.humanQA) ? pd.humanQA[0] : null; if (qa && typeof qa.q === 'string') qa.q += ` · 💪 압도적 합의 ×1 (${won(krw)}원)`; } catch { /* 글만 */ }
  return { krw, tot };
}

// ── 엔진에 붙이기 (simpass installSp 자리) ─────
export function s4Install(Engine) {
  const P = Engine?.prototype; if (!P || P.s4Inst) return;
  P.s4Inst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  const is4 = r => !!r?.s4;
  // 넘기는 관문 (💪 회의 결과에만): 확신 기준은 propose 첫 줄(동기)에서만 읽음 → 그 사이만 0
  wrap('propose', function (o, a) { const k = this.s4Nc; this.s4Nc = is4(a[0]) ? 1 : 0; try { return o.apply(this, a); } finally { this.s4Nc = k; } });
  wrap('needConf', function (o, a) { return this.s4Nc ? 0 : o.apply(this, a); });
  wrap('v196Pre', function (o, a) {
    if (!is4(a[0])) return o.apply(this, a);
    // 🎚 v228.210 확신도는 💪 를 못 막으므로 '확신도 낮음 → 안 삽니다' 말은 내지 않음 (사는데 안 산다고 보이던 것) · 다른 말은 그대로
    const ui = this.ui, nm0 = this.nmArmFrom;
    let r; try {
      this.ui = Object.create(ui || null, { say: { value: (w, t, ...x) => (/확신도 .*< 문턱 .*안 삽니다/.test(String(t)) ? undefined : ui?.say?.(w, t, ...x)) } });
      if (typeof nm0 === 'function') this.nmArmFrom = () => null; // ⏳ 문턱에 '떨어진 코인'이 아니므로 한 봉 더 보기 기록에도 안 넣음
      r = o.apply(this, a);
    } finally { this.ui = ui; if (typeof nm0 === 'function') delete this.nmArmFrom; }
    try { const cf = a[0].cfd; if (cf?.cgr) { delete cf.cgr; if (Array.isArray(cf.cc)) cf.cc = cf.cc.slice(0, 4); } } catch { /* 표시만 */ } // 🔓 확신도 구제 꼬리표는 뗌 (그 성적에 안 섞임)
    return r === 'lowconf' ? '' : r; // 🧨 진짜 하락·😴 쉼·🛑 손절 너무 멂은 그대로
  });
  wrap('inspVeto', function (o, a) { return is4(a[0]) ? null : o.apply(this, a); });
  wrap('lateCheck', function (o, a) { return is4(a[0]) ? Promise.resolve(null) : o.apply(this, a); });
  wrap('gateGone', function (o, a) { return is4(a[0]) ? '' : o.apply(this, a); });
  wrap('feeMinFor', function (o, a) { return a[0]?.s4 ? 0 : o.apply(this, a); }); // 💸 배운 문턱만 넘김 (목표 > 왕복 비용 기본 확인은 feeGate 가 그대로)
  wrap('buyStep', async function (o, a) {
    const res0 = a[0], now = Date.now();
    let x = null; try { x = s4Try(this, res0, now); } catch { x = null; }
    // 🔧 검토: 회의 결론(main)이 매수가 아니면 같은 회의의 다른 후보(others)도 봄 (💪 후보 뒤에 🔍 다인이 거른 후보가 있으면 main 이 그 후보가 됨)
    let res = res0;
    if (!x?.res && res0 && res0.decision !== 'BUY' && Array.isArray(res0.others)) {
      for (const r of res0.others) { let y = null; try { y = s4Try(this, r, now); } catch { y = null; } if (y?.res) { x = y; res = r; break; } }
      if (res !== res0 && x?.res) x.res.others = [res0, ...res0.others.filter(r => r !== res)]; // 다른 후보의 조건 주문(⏳ 승우)은 예전처럼 그대로 받게
    }
    // 💪 후보가 있었으면 (샀든 막혔든) 🛎 바닥 ×0.3 은 이 회의에 안 붙음 (바깥 감싸기가 같은 객체를 봄 · 이중 주문 없음)
    const mark = () => { try { for (const r of [res0, ...(Array.isArray(res0?.others) ? res0.others : [])]) if (r && typeof r === 'object' && !r.s4) r.s4 = { x: 1 }; } catch { /* 표시만 */ } };
    if (x?.deny) { mark(); try { this.log?.(`💪 ${res0.name || res0.market}: 압도적 합의 매수 못 함 (${x.deny}) → 관망 그대로`, 'ACE'); } catch { /* 말만 */ } return o.call(this, { ...res0, decision: 'HOLD', reason: 'zen', wait: null }, a[1], null); }
    if (!x?.res) return o.apply(this, a);
    mark();
    const nm = res.name || res.market;
    try { this.ui?.say?.('ACE', s4Say(nm, x.q, x.tail)); } catch { /* 말만 */ }
    const out = await o.call(this, x.res, a[1], null);
    if (out === 'buy' || out === 'probe') {
      try { for (const r of [res0, ...(Array.isArray(res0?.others) ? res0.others : [])]) if (r?.market === res.market) { delete r.acd; delete r.amW; } } catch { /* 같은 코인 조건 주문은 안 받음 (바깥 감싸기가 같은 객체를 봄) */ }
      try { for (const w of [...(this.acOn || [])]) if (w?.m === res.market && !w.done && typeof this.acEnd === 'function') this.acEnd(w, 's4'); } catch { /* ⏳ 승우 조건부 승인 (같은 코인 · 이미 삼) */ }
      const st = s4State(); st.buys.push({ at: now, m: res.market, md: this.cfg?.mode || 'dry' }); stSave();
      try { if (Array.isArray(this.st?.waits)) { this.st.waits = this.st.waits.filter(w => w?.market !== res.market); this.save?.(); } } catch { /* 작전은 그대로 */ }
      try { for (const w of [...(this.amOn || [])]) if (w?.m === res.market && !w.done && typeof this.amEnd === 'function') this.amEnd(w, 's4'); } catch { /* 👔 승우 조건 주문 (같은 코인 · 이미 삼) */ }
      try { if (Array.isArray(this.nmW)) this.nmW = this.nmW.filter(w => w?.m !== res.market); } catch { /* 기록만 */ }
    } else try { this.ui?.say?.('GUARD', `💪 ${nm}: 압도적 합의 매수도 막는 관문에 걸려 안 삽니다 (${out})`); } catch { /* 말만 */ }
    this.s4Last = { at: now, m: res.market, out };
    return out;
  });
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (pd?.ai?.s4 && !pd.s4Done) { const r = s4Cap(pd, this.cfg); if (r) this.log?.(`💪 ${pd.name || pd.market}: 압도적 합의는 평소 크기까지만 → ${won(r.tot)}원 → ${won(r.krw)}원`, 'ACE'); } } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  });
}

// ── 요약 (서버 → 폰 · 숫자만) · 카드 한 줄 ─────
export function s4Sum(cfg = {}, now = Date.now(), o = {}) {
  const st = s4State(), mode = cfg?.mode || 'dry', T = Array.isArray(o.trades) ? o.trades : jTrades();
  const today = kd(now), bs = st.buys.filter(b => b && (b.md || mode) === mode);
  const last = s4Tr(T, mode).sort((a, b) => tOpen(a) - tOpen(b)).slice(-20), s = last.reduce((a, t) => a + +t.pct, 0);
  return { ph: s4Phase(cfg, now, st), ...(st.rest && now < +st.rest.until ? { u: +st.rest.until, rn: st.rest.n, rs: st.rest.s } : {}),
    d: bs.filter(b => kd(+b.at) === today).length, n: bs.length, tn: last.length, tw: last.filter(t => +t.pct > 0).length, ts: r2(s) };
}
export function s4In(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : 0), c = v => Math.max(0, Math.round(n(v)));
  return { ph: ['live', 'rest', 'off'].includes(x.ph) ? x.ph : 'live', ...(n(x.u) > 0 ? { u: n(x.u), rn: c(x.rn), rs: n(x.rs) } : {}), d: c(x.d), n: c(x.n), tn: c(x.tn), tw: c(x.tw), ts: n(x.ts) };
}
export function s4Line(x) {
  if (!x) return '';
  const ph = x.ph === 'off' ? ' · ⚙ 끔' : x.ph === 'rest' ? ` · 3일 쉼${x.u ? ` ~${md(x.u)}` : ''} (최근 ${x.rn}건 합 ${sg(x.rs)}%)` : '';
  return `💪 압도적 합의 매수 오늘 ${x.d} · 성적 ${x.tn ? `${x.tn}건 ${x.tw}승 합 ${sg(x.ts)}%` : '아직 없음'}${ph}`;
}
export const s4Card = x => (x ? `<p class="note">${esc(s4Line(x))} · 토론 전 표 사요 ${S4.buy}↑·안 사요 ${S4.no}↓·${S4.score}점↑이면 다인 관망이어도 ×1 (같은 코인 2시간 1번 · 최근 ${S4.n}건 합 < 0 이면 3일 쉼)</p>` : '');
