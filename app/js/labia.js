// 📏 v228.82 B1 이안 · 체결·속도 (코드 · AI 0원 · 기록·보고 + 비용 어림만 올림)
//  ① 미끄러짐: 실전 체결마다 체결 평균 vs 결정 가격 (매수·매도 둘 다 · 불리하면 +) → 코인별 · 한국 시각(시)별 · 최근 14일
//     · 손절류 매도(급락 중 손절선 대비)는 적되 평균엔 안 넣음 (slipreal 과 같은 규칙)
//  ② 속도: 신호(회의가 가격을 본 시각) → 주문 보냄 → 체결 (ms) · 회의 지연 손해 = 회의가 본 값 → 결정 값 % (매수라 오르면 손해 +)
//     · 브로커 매수·매도는 broker.js 를 안 바꾸고 바깥에서 감쌈 (main.js 가 iaWrapBroker(Broker.prototype) · 시각만 잼)
//     · 회의가 본 값·시각은 엔진 lateCheck 를 인스턴스에서 감싸 기억 (15분)
//  ③ 주문 실패: 빗썸 오류 글을 원인별로 묶고 고칠 곳 한 줄 (키·토큰 모양은 지움)
//  ④ 비용 어림 먹이: iaSlip(코인) = 그 코인 최근 14일 실전 체결 10건↑ 평균 (설정 없이 부름) → journal.js 가 '더 큰 쪽'만 씀 (비용은 올리기만 · 0.6% 위로 안 감 · ⚙ labIa 끄면 안 씀)
//  ⑤ 📋 판 · 월요일 09:15(한국) 텔레그램 주간 요약
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { scrubKeys } from './redact.js';
import { setLabStatus, labAt, labKst, labStats, LAB_OFF } from './lab.js';

export const IA = Object.freeze({
  key: 'labIaLog', keepF: 600, keepE: 200, keepD: 300, days: 14, minN: 10, cap: 0.6, lo: -1, hi: 2, memoMs: 5e3, seenMs: 15 * 60e3,
  weekHm: 9 * 60 + 15, weekDow: 1, loopMs: 60e3, rows: 5,
});
const fin = Number.isFinite;
const STOP_WHY = new Set(['stop', 'trailstop', 'scalpmax', 'cutoff', 'scoutavoid']);
export const iaMode = cfg => (cfg?.labIa === 'off' ? 'off' : 'on');
const r2 = x => (fin(+x) ? +(+x).toFixed(2) : 0), r3 = x => (fin(+x) ? +(+x).toFixed(3) : 0);

// ── 저장 (짧게 기억 · 비용 계산이 코인마다 불러도 매번 안 풂)
let memo = null;
const empty = () => ({ f: [], e: [], d: [] });
export function iaLoad(fresh = false) {
  const t = Date.now();
  if (!fresh && memo && t - memo.at < IA.memoMs && t >= memo.at) return memo.v;
  let v = empty();
  try { const x = load(IA.key, null); if (x && typeof x === 'object') v = { f: Array.isArray(x.f) ? x.f : [], e: Array.isArray(x.e) ? x.e : [], d: Array.isArray(x.d) ? x.d : [], ...(x.wk ? { wk: String(x.wk) } : {}) }; } catch { v = empty(); }
  memo = { at: t, v };
  return v;
}
export const iaReset = () => { memo = null; };
export function iaSave(v) {
  try {
    const from = Date.now() - IA.days * 864e5;
    const cut = (a, n) => a.filter(x => x && +x.at >= from).slice(-n);
    save(IA.key, { f: cut(v.f || [], IA.keepF), e: cut(v.e || [], IA.keepE), d: cut(v.d || [], IA.keepD), ...(v.wk ? { wk: v.wk } : {}) });
  } catch { /* 기록만 */ }
  memo = null;
  return v;
}

// ── ① 체결 한 건 (실전만) · 돌려줌: 적은 줄 (안 적었으면 null)
export const iaSlipPct = (side, ref, avg) => (ref > 0 && avg > 0 ? +((side === 'buy' ? avg / ref - 1 : 1 - avg / ref) * 100).toFixed(4) : null);
export function iaFill({ side, market, ref, avg, sent = 0, done = 0, why = '', sig = 0, at = Date.now() } = {}) {
  if (!['buy', 'sell'].includes(side) || !/^KRW-[A-Z0-9]{1,20}$/.test(market || '')) return null;
  const p = iaSlipPct(side, +ref, +avg);
  if (!fin(p) || Math.abs(p) > 20) return null; // 엉뚱한 값 (단위 착오)
  const x = { m: market, s: side === 'buy' ? 'b' : 's', p, h: Math.floor(labKst(at).min / 60), at, ...(sent > 0 && done >= sent ? { lat: Math.round(done - sent) } : {}), ...(sig > 0 && sent >= sig ? { sig: Math.round(sent - sig) } : {}), ...(side === 'sell' && STOP_WHY.has(why) ? { st: 1 } : {}) };
  try { const v = iaLoad(true); v.f.push(x); iaSave(v); } catch { /* 기록 못 해도 매매 그대로 */ }
  return x;
}
// 회의 지연 손해 한 건 (매수 · 모드 상관없음 · 값만): mv = 결정 값 ÷ 회의가 본 값 − 1 (%) · ms = 본 시각 → 주문
export function iaDelay({ market, p0, px, seen, at = Date.now() } = {}) {
  if (!/^KRW-[A-Z0-9]{1,20}$/.test(market || '') || !(p0 > 0) || !(px > 0) || !(seen > 0) || at < seen) return null;
  const mv = +((px / p0 - 1) * 100).toFixed(3);
  if (!fin(mv) || Math.abs(mv) > 20) return null;
  const x = { m: market, mv, ms: Math.round(at - seen), at };
  try { const v = iaLoad(true); v.d.push(x); iaSave(v); } catch { /* 기록만 */ }
  return x;
}

// ── ③ 주문 실패 원인 (빗썸 오류 글 · 우리 거절 글)
export const IA_CAUSE = Object.freeze({
  cash: ['💰 현금·잔고 부족', '금액·동시 매수 확인 (다른 길이 먼저 썼는지)'],
  min: ['🪙 최소 주문 미만', '5,000원 바닥·남은 양 확인 (찌꺼기 정리)'],
  tick: ['📐 호가 단위·가격', '지정가 가격 호가 단위로 맞춤 확인'],
  rate: ['⏱ 요청 너무 많음', '주문·조회 간격 늘리기 (같은 분에 몰림)'],
  auth: ['🔐 키·권한·IP', '빗썸 API 키 권한·전달 서버 고정 IP 확인'],
  net: ['📡 연결·시간 초과', '전달 서버·인터넷 확인 (결과 모름 주문은 자동 확인)'],
  halt: ['⛔ 거래 정지·유의', '그 코인을 후보에서 빼기'],
  nofill: ['🫥 안 사짐·0개 체결', '넓은 호가·지정가 대기 확인 (실패 아님일 때도)'],
  other: ['❓ 기타', '오류함에서 전체 글 보기'],
});
export function iaCause(e) {
  const m = String(e?.message || e || '');
  if (/잔고|부족|insufficient|balance|현금/i.test(m)) return 'cash';
  if (/최소|minimum|5,?000\s*원/i.test(m)) return 'min';
  if (/호가\s*단위|tick|price\s*unit|가격\s*단위|invalid.*price/i.test(m)) return 'tick';
  if (/\b429\b|too many|rate.?limit|요청.*(많|초과)/i.test(m)) return 'rate';
  if (/\b40[13]\b|인증|권한|unauthori|forbidden|jwt|api.?key|\bip\b|허용되지/i.test(m)) return 'auth';
  if (/timeout|시간\s*초과|network|fetch|연결|ECONN|socket|abort/i.test(m)) return 'net';
  if (/거래\s*정지|중지|suspend|유의|폐지|not\s*available|불가/i.test(m)) return 'halt';
  if (e?.nofill) return 'nofill';
  return 'other';
}
export function iaErr({ side, market, e, at = Date.now() } = {}) {
  if (!e || e.makerMiss || e.bookSkip) return null; // 💱 지정가 안 사짐 · 📖 넓은 호가 건너뜀은 실패 아님
  const x = { m: /^KRW-[A-Z0-9]{1,20}$/.test(market || '') ? market : '', s: side === 'sell' ? 's' : 'b', c: iaCause(e), t: scrubKeys(String(e?.message || e || '')).replace(/\s+/g, ' ').slice(0, 80), at };
  try { const v = iaLoad(true); v.e.push(x); iaSave(v); } catch { /* 기록만 */ }
  return x;
}

// ── ④ 비용 어림 먹이 (설정 없이 · 순수 읽기): 이 코인 최근 14일 실전 체결 10건↑ 평균 한쪽 % (0.6% 위로 안 감) · 아니면 null
export function iaSlip(market = '', now = Date.now(), v = iaLoad()) {
  if (!market) return null;
  const from = now - IA.days * 864e5, xs = [];
  for (const x of v.f) if (x && x.m === market && !x.st && +x.at >= from && fin(+x.p)) xs.push(Math.max(IA.lo, Math.min(IA.hi, +x.p)));
  if (xs.length < IA.minN) return null;
  return +Math.min(IA.cap, xs.reduce((s, a) => s + a, 0) / xs.length).toFixed(4);
}

// ── 표 (순수)
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export function iaTable(v = iaLoad(), now = Date.now()) {
  const from = now - IA.days * 864e5, F = v.f.filter(x => x && +x.at >= from), use = F.filter(x => !x.st && fin(+x.p));
  const grp = (xs, key) => { const g = new Map(); for (const x of xs) { const k = key(x); (g.get(k) || g.set(k, []).get(k)).push(+x.p); } return [...g].map(([k, a]) => ({ k, n: a.length, mean: r3(avg(a)), t: r2(labStats(a).t) })); };
  const coin = grp(use, x => x.m).sort((a, b) => b.mean - a.mean), hour = grp(use, x => x.h).sort((a, b) => b.mean - a.mean);
  const side = { b: grp(use.filter(x => x.s === 'b'), () => 'b')[0] || null, s: grp(use.filter(x => x.s === 's'), () => 's')[0] || null };
  const lat = F.map(x => +x.lat).filter(x => fin(x) && x >= 0), sig = F.map(x => +x.sig).filter(x => fin(x) && x >= 0);
  const D = v.d.filter(x => x && +x.at >= from && fin(+x.mv));
  const E = v.e.filter(x => x && +x.at >= from), ec = new Map(); for (const x of E) ec.set(x.c, (ec.get(x.c) || 0) + 1);
  const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  return {
    n: F.length, nUse: use.length, all: use.length ? r3(avg(use.map(x => +x.p))) : null, coin, hour, side,
    lat: lat.length ? { n: lat.length, med: Math.round(med(lat)), avg: Math.round(avg(lat)) } : null,
    sig: sig.length ? { n: sig.length, med: Math.round(med(sig)), avg: Math.round(avg(sig)) } : null,
    dly: D.length ? { n: D.length, mv: r3(avg(D.map(x => +x.mv))), ms: Math.round(avg(D.map(x => +x.ms))), bad: D.filter(x => x.mv > 0).length } : null,
    err: [...ec].sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ c, n, ko: (IA_CAUSE[c] || IA_CAUSE.other)[0], fix: (IA_CAUSE[c] || IA_CAUSE.other)[1], last: (E.filter(x => x.c === c).at(-1)?.t || '').slice(0, 60) })),
    feed: coin.filter(c => c.n >= IA.minN).map(c => [c.k, iaSlip(c.k, now, v)]).filter(([, p]) => p != null),
  };
}

// ── 글
const sg = x => `${x >= 0 ? '+' : '−'}${Math.abs(+x).toFixed(2)}%`;
const sec = ms => (ms >= 10e3 ? `${Math.round(ms / 1e3)}초` : `${(ms / 1e3).toFixed(1)}초`);
export function iaWeekText(t) {
  const L = [`📏 이안 체결·속도 주간 (최근 ${IA.days}일 · 실전 체결 ${t.n}건)`];
  L.push(t.all == null ? '· 미끄러짐: 아직 실전 체결 없음' : `· 미끄러짐 평균 ${sg(t.all)} (${t.nUse}건${t.side.b ? ` · 매수 ${sg(t.side.b.mean)}` : ''}${t.side.s ? ` · 매도 ${sg(t.side.s.mean)}` : ''})`);
  if (t.coin.length) L.push(`· 코인 나쁜 순: ${t.coin.slice(0, IA.rows).map(c => `${String(c.k).slice(4)} ${sg(c.mean)}(${c.n})`).join(' · ')}`);
  if (t.hour.length) L.push(`· 시간(한국) 나쁜 순: ${t.hour.slice(0, 3).map(h => `${h.k}시 ${sg(h.mean)}(${h.n})`).join(' · ')}`);
  if (t.sig || t.lat) L.push(`· 속도: ${t.sig ? `신호→주문 ${sec(t.sig.med)}` : ''}${t.sig && t.lat ? ' · ' : ''}${t.lat ? `주문→체결 ${sec(t.lat.med)}` : ''} (가운데값)`);
  if (t.dly) L.push(`· 회의 지연 손해: 평균 ${sg(t.dly.mv)} · ${sec(t.dly.ms)} (${t.dly.n}번 중 오른 뒤 삼 ${t.dly.bad})`);
  L.push(t.err.length ? `· 주문 실패: ${t.err.slice(0, 4).map(e => `${e.ko} ${e.n} → ${e.fix}`).join(' / ')}` : '· 주문 실패: 없음');
  if (t.feed.length) L.push(`· 비용 어림에 씀 (10건↑ · 올리기만): ${t.feed.slice(0, 4).map(([m, p]) => `${String(m).slice(4)} ${p.toFixed(2)}%`).join(' · ')}`);
  return L.join('\n');
}

// ── 📋 요약 (서버 → 폰)
export function iaSum(cfg = {}, now = Date.now(), v = iaLoad()) {
  if (iaMode(cfg) === 'off') return { on: 0 };
  const t = iaTable(v, now);
  return {
    on: 1, n: t.n, all: t.all, b: t.side.b?.mean ?? null, s: t.side.s?.mean ?? null,
    cw: t.coin.slice(0, 3).map(c => [String(c.k).slice(0, 16), c.mean, c.n]), hw: t.hour.slice(0, 2).map(h => [+h.k, h.mean, h.n]),
    lat: t.lat?.med ?? null, sig: t.sig?.med ?? null, dly: t.dly ? [t.dly.mv, t.dly.ms, t.dly.n] : null,
    err: t.err.slice(0, 3).map(e => [e.c, e.n]), feed: t.feed.length,
  };
}
const num = x => (x == null || !fin(+x) ? null : +x);
export function iaIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const arr = (a, n) => (Array.isArray(a) ? a : []).filter(Array.isArray).slice(0, n);
  return {
    on: 1, n: Math.round(+x.n || 0), all: num(x.all), b: num(x.b), s: num(x.s),
    cw: arr(x.cw, 3).map(([m, p, n]) => [String(m).replace(/[<>]/g, '').slice(0, 16), num(p) ?? 0, Math.round(+n || 0)]), hw: arr(x.hw, 2).map(([h, p, n]) => [Math.round(+h || 0) % 24, num(p) ?? 0, Math.round(+n || 0)]),
    lat: num(x.lat), sig: num(x.sig), dly: Array.isArray(x.dly) ? [num(x.dly[0]) ?? 0, num(x.dly[1]) ?? 0, Math.round(+x.dly[2] || 0)] : null,
    err: arr(x.err, 3).map(([c, n]) => [IA_CAUSE[c] ? c : 'other', Math.round(+n || 0)]), feed: Math.round(+x.feed || 0),
  };
}
export function iaLines(x) {
  const v = iaIn(x); if (!v) return [];
  if (!v.on) return ['📏 이안 체결·속도: 꺼짐'];
  if (!v.n && !v.dly && !v.err.length) return [`📏 이안 체결·속도: 실전 체결을 기다려요 (최근 ${IA.days}일 0건 · 모의는 가짜 체결이라 안 셈)`];
  const L = [`📏 이안 미끄러짐 ${v.all == null ? '—' : sg(v.all)} (실전 ${v.n}건${v.b != null ? ` · 매수 ${sg(v.b)}` : ''}${v.s != null ? ` · 매도 ${sg(v.s)}` : ''})${v.cw.length ? ` · 나쁜 코인 ${v.cw.map(([m, p, n]) => `${m.slice(4)} ${sg(p)}(${n})`).join(' · ')}` : ''}`];
  const sp = [v.sig != null ? `신호→주문 ${sec(v.sig)}` : '', v.lat != null ? `주문→체결 ${sec(v.lat)}` : '', v.dly ? `회의 지연 ${sg(v.dly[0])} · ${sec(v.dly[1])} (${v.dly[2]}번)` : ''].filter(Boolean);
  if (sp.length) L.push(`⏱ ${sp.join(' · ')}`);
  if (v.err.length) L.push(`🧯 주문 실패: ${v.err.map(([c, n]) => `${IA_CAUSE[c][0]} ${n} → ${IA_CAUSE[c][1]}`).join(' / ')}`);
  if (v.feed) L.push(`💸 비용 어림: 10건↑ 코인 ${v.feed}개는 실제 미끄러짐이 더 크면 그만큼 올려 봄 (내리지 않음)`);
  return L;
}
export function iaHtml(x, esc = s => String(s)) { try { const L = iaLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
export function iaStatus(cfg, v = iaLoad(), now = Date.now()) {
  if (iaMode(cfg) === 'off') return setLabStatus('fill', 'off', LAB_OFF);
  const t = iaTable(v, now);
  return setLabStatus('fill', 'work', `🟢 근무 중 · 체결 ${t.n}${t.all != null ? ` · 밀림 ${sg(t.all)}` : ''}${t.err.length ? ` · 실패 ${t.err.reduce((s, e) => s + e.n, 0)}` : ''}`);
}

// ── 고리 (broker.js 그대로 · 바깥에서 감쌈) ─────────────────────────────
//  매수 결정 가격 = 길이 정한 값(price) · 넓은 호가로 기다렸으면 그 뒤 값(r.ref) · 매도 = 팔기로 한 값(price)
//  지정가(매수호가) 몫은 시장가 미끄러짐이 아님 → 안 적음 (slipfill 과 같은 규칙) · 시각·값만 재고 결과는 그대로 돌려줌
const SEEN = new Map(); // market → { p0, seen, at } (회의가 본 값 · 15분)
export const iaSeen = (m, now = Date.now()) => { const s = SEEN.get(m); return s && now - s.at <= IA.seenMs ? s : null; };
export function iaNoteSeen(m, p0, seen, now = Date.now()) {
  if (!/^KRW-/.test(m || '') || !(p0 > 0) || !(seen > 0)) return false;
  SEEN.set(m, { p0: +p0, seen: +seen, at: now });
  for (const [k, s] of SEEN) if (now - s.at > IA.seenMs) SEEN.delete(k);
  return true;
}
const isMk = (side, f) => (side === 'buy' ? f?.mk?.qty > 0 || f?.ex?.lq > 0 : f?.ex?.sty === 'lim' && f.ex.share > 0);
export function iaWrapBroker(P, { on = () => true } = {}) {
  if (!P || P.__iaWrap || typeof P.buy !== 'function' || typeof P.sell !== 'function') return false;
  const b0 = P.buy, s0 = P.sell;
  P.buy = async function (st, market, krw, price, plan = {}) {
    const t0 = Date.now(), live = !!this.live;
    let r;
    try { r = await b0.call(this, st, market, krw, price, plan); } catch (e) { try { if (on() && live) iaErr({ side: 'buy', market, e }); } catch { /* 기록만 */ } throw e; }
    try {
      if (on()) {
        const t1 = Date.now(), s = iaSeen(market, t0);
        if (s && +price > 0) { iaDelay({ market, p0: s.p0, px: +price, seen: s.seen, at: t0 }); SEEN.delete(market); }
        if (live && r?.uuid && r.qty > 0 && r.avg > 0 && !isMk('buy', r)) iaFill({ side: 'buy', market, ref: +r?.ref > 0 ? +r.ref : +price, avg: r.avg, sent: t0, done: t1, sig: s?.seen || 0, at: t1 });
      }
    } catch { /* 측정만 */ }
    return r;
  };
  P.sell = async function (st, pos, price, why = '', opt = {}) {
    const t0 = Date.now(), live = (pos?.mode || this.cfg?.mode) === 'live';
    let f;
    try { f = await s0.call(this, st, pos, price, why, opt); } catch (e) { try { if (on() && live) iaErr({ side: 'sell', market: pos?.market, e }); } catch { /* 기록만 */ } throw e; }
    try { if (on() && live && !f?.gone && f?.uuid && f.qty > 0 && f.avg > 0 && !isMk('sell', f)) iaFill({ side: 'sell', market: pos?.market, ref: +price, avg: f.avg, sent: t0, done: Date.now(), why, sig: +pos?.exitFail?.since || 0 }); } catch { /* 측정만 */ }
    return f;
  };
  Object.defineProperty(P, '__iaWrap', { value: true });
  return true;
}
// 엔진 인스턴스: 회의가 본 값·시각 기억 (lateCheck 감싸기 · 판단은 그대로)
export function iaInstall(eng, { on = () => true, every = IA.loopMs, setI = setInterval, send = tgSend } = {}) {
  if (!eng || eng.__iaOn) return false;
  eng.__iaOn = true;
  const lc0 = eng.lateCheck;
  if (typeof lc0 === 'function') eng.lateCheck = function (res, ...a) { try { const p = res?.pick; if (iaMode(this.cfg) !== 'off') iaNoteSeen(res?.market, +p?.ticker?.price, +p?.seenAt); } catch { /* 기억만 */ } return lc0.call(this, res, ...a); };
  const go = () => { try { if (on() && !eng.roOn) iaTick(eng, { send }); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 25e3)?.unref?.();
  return true;
}
export function iaTick(eng, { now = Date.now(), send = tgSend } = {}) {
  const cfg = eng?.cfg || {};
  if (iaMode(cfg) === 'off') { iaStatus(cfg); return null; }
  const v = iaLoad(true);
  const wk = labAt(now, IA.weekHm, v.wk || '', IA.weekDow);
  if (wk) { v.wk = wk; iaSave(v); try { send(iaWeekText(iaTable(v, now)), `ia:wk:${wk}`, cfg); } catch { /* 알림만 */ } }
  iaStatus(cfg, v, now);
  return v;
}
