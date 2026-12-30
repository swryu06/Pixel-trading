// 🔥🔒 v228.211 하준 매수 조건 강화 (대표님 지시 · ⚙ huntTight 'on' 기본 | 'off' = 예전 조건 그대로)
//  ① 찾기: 1시간 거래대금 상위 50 → 40 · 공통 관문의 '1분 매수 체결 55%' 대신 하준의 '60초 매수 체결 60%' 하나로
//  ② 고점·윗꼬리: 지금 값이 최근 10분 고점의 −0.5% 안 · 바로 전에 끝난 1분봉 윗꼬리 ≤ 전체 길이의 40%
//  ③ BTC 역풍: KRW-BTC 5분 수익률 ≥ −0.3% (모르면 안 삼)
//  ④ 지속·건수: 60초 체결 ≥ 30건 · 모든 조건이 5초 간격 2번 연속일 때만 삼
//  손절·목표·본전·쉼·매도벽·매수 받침·VWAP·기대 1.5배는 안 바꿈 (이 거름은 예전 조건을 다 통과한 신호에만 → 태그 = '예전이면 샀을 신호')
//  탈락 태그: 신호마다 태그별 한 줄 + '샀다면' 결과 (huntSt.trows) → 서버 거울 → 파이썬 봇이 trades.db 에 skip 줄로 (reason_tag 'hunt_…' · 코인 거래 일지와 안 섞임)
//  가벼운 모듈 (저장·요청 없음 · 순수)
const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2);
export const HT = Object.freeze({ topN: 40, brPct: 60, hiMs: 10 * 60e3, hiPct: 0.5, wick: 0.4, btcMs: 5 * 60e3, btcMin: -0.3, trN: 30, gapMs: 12e3, need: 30, keep: 400, openMax: 40 });
export const HT_TAG = Object.freeze({ top10: '10분 고점에서 멀어짐', wick: '직전 봉 윗꼬리', btc: 'BTC 역풍', few: '체결 30건 미만', twice: '2번 연속 아님' });
export const htOn = cfg => cfg?.huntTight === 'on';
// 예전 조건 백업 (한 번 적어 둠 · ⚙ 끔이면 코드가 이 값으로 돔)
export const HT_OLD = Object.freeze({ v: 'v228.210', huntTight: 'off', topN: 50, gate1m: 55, tape60s: 60, high10: null, wick: null, btc5: null, trades60s: null, checks: 1 });

// BTC 5분 수익률 % (live: 10초 안 실시간 값 · 없으면 90초 안 기록) · 모르면 null
export function htBtc(polls = [], live = 0, now = Date.now(), P = HT) {
  const ok = (polls || []).filter(p => p && p.at <= now + 1e3 && +p.px?.['KRW-BTC'] > 0), last = ok.at(-1);
  const cur = live > 0 ? live : last && now - last.at <= 90e3 ? +last.px['KRW-BTC'] : 0;
  let prev = null; for (const p of ok) { const d = Math.abs(now - p.at - P.btcMs); if (d <= 75e3 && (!prev || d < prev.d)) prev = { d, px: +p.px['KRW-BTC'] }; }
  return cur > 0 && prev ? (cur / prev.px - 1) * 100 : null;
}
// 새 거름 3묶음 (순수): → { tags: [태그], why, hi, wick, btc, n }
//  bars 1분봉 {at, o, h, l, c} · barsAt 1분봉을 받은 시각 (그때 이미 끝난 봉만 '직전 봉') · buf 체결 {t, v, p}
export function htCheck({ bars = [], barsAt = 0, buf = [], px = 0, btc = null, now = Date.now() } = {}, P = HT) {
  const tags = [], why = [], add = (k, t) => { tags.push(k); why.push(t); };
  let hi = px > 0 ? px : 0, seen = false;
  for (const b of bars || []) if (b.at > now - P.hiMs && b.at <= now) { seen = true; if (b.h > hi) hi = b.h; }
  let n = 0; for (const x of buf || []) { if (!(x.v > 0) || x.t > now) continue; if (x.t > now - P.hiMs && x.p > hi) hi = x.p; if (x.t > now - 60e3) n++; }
  const off = hi > 0 && px > 0 && seen ? (px / hi - 1) * 100 : null;
  if (off == null) add('top10', '10분 고점 모름'); else if (off < -P.hiPct - 1e-9) add('top10', `10분 고점보다 ${r2(off)}% (−${P.hiPct}% 안이어야)`);
  const L = (bars || []).filter(b => b.at + 60e3 <= (barsAt || now)).at(-1), last = L && now - L.at <= 4 * 60e3 ? L : null;
  const wick = last ? (last.h > last.l ? (last.h - Math.max(last.o, last.c)) / (last.h - last.l) : 0) : null;
  if (!fin(wick)) add('wick', '직전 1분봉 모름'); else if (wick > P.wick + 1e-9) add('wick', `직전 봉 윗꼬리 ${Math.round(wick * 100)}% > ${P.wick * 100}%`);
  if (!fin(btc)) add('btc', 'BTC 5분 흐름 모름'); else if (btc < P.btcMin - 1e-9) add('btc', `BTC 5분 ${r2(btc)}% < ${P.btcMin}%`);
  if (n < P.trN) add('few', `60초 체결 ${n}건 < ${P.trN}건`);
  return { tags, why: why.join(' · '), off: off == null ? null : r2(off), wick: fin(wick) ? r2(wick) : null, btc: fin(btc) ? r2(btc) : null, n };
}
// 연속 확인: 바로 앞 판단이 통과였나 (12초 안) → 그 기록 | null · 읽으면 지움 (이번에 통과해야 다시 적음)
export function htTake(C, now = Date.now(), P = HT) { const s = C.ht; C.ht = null; return s && now - s.at <= P.gapMs ? s : null; }

// 끝난 '샀다면' → 태그별 한 줄 (trades.db 로 갈 모양: 숫자·짧은 글만)
export const htRows = s => (Array.isArray(s?.tags) ? s.tags : []).filter(k => HT_TAG[k]).map(k => ({ id: `${s.at}-${s.m}-${k}`, t: s.at, m: s.m, tag: k, net: s.net, win: s.win || 0, px: s.ask, md: s.md === 'live' ? 'live' : 'dry', set: s.tags.join('+') }));
// 태그별 성적 · 산 거래와 비교 (trades: 하준 거래 [{pct, at}] 중 강화 뒤 것만)
export function htSum(hs, trades = []) {
  const R = (hs?.trows || []).filter(r => HT_TAG[r?.tag] && fin(r.net)), avg = a => (a.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : null);
  const T = trades.filter(t => fin(t?.pct) && Date.parse(t.opened || t.at) >= (+hs?.htBak?.at || Infinity)).map(t => t.pct);
  const tags = Object.keys(HT_TAG).map(k => { const a = R.filter(r => r.tag === k).map(r => r.net); return { k, n: a.length, avg: avg(a), win: a.length ? Math.round(a.filter(x => x > 0).length / a.length * 100) : null, st: a.length < HT.need ? 'few' : avg(a) > 0 ? 'bad' : 'good' }; });
  return { tags, buy: { n: T.length, avg: avg(T), win: T.length ? Math.round(T.filter(x => x > 0).length / T.length * 100) : null } };
}
export const htVerdict = x => (x.st === 'few' ? `모으는 중 ${x.n}/${HT.need}` : x.st === 'good' ? '✓ 잘 막음 (샀으면 손해)' : '✗ 이익도 막음 (느슨하게 검토)');
export function htCard(cfg, hs, trades = []) {
  if (!htOn(cfg)) return '<p class="note">🔒 매수 조건 강화: ⚙ 끔 (예전 조건: 상위 50 · 거름 없음)</p>';
  const s = htSum(hs, trades), pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');
  return `<p class="note">🔒 매수 조건 강화: 켬 · 고점 −${HT.hiPct}% 안 · 윗꼬리 ≤ ${HT.wick * 100}% · BTC 5분 ≥ ${HT.btcMin}% · 60초 ${HT.trN}건↑ · 5초 간격 2번 연속 (예전 조건은 백업됨 · ⚙ 끔이면 되돌아감)</p>`
    + `<table class="sb"><tr><th>막은 이유</th><th>횟수</th><th>샀다면</th><th>판정</th></tr>${s.tags.map(x => `<tr><td>${HT_TAG[x.k]}</td><td>${x.n}</td><td>${pc(x.avg)}${x.win == null ? '' : ` · 승률 ${x.win}%`}</td><td>${htVerdict(x)}</td></tr>`).join('')}<tr><td>실제로 산 것</td><td>${s.buy.n}</td><td>${pc(s.buy.avg)}${s.buy.win == null ? '' : ` · 승률 ${s.buy.win}%`}</td><td>비교 기준</td></tr></table>`;
}
