// 🧾 하준(TAPE, 체결·호가 분석가): 빗썸 실시간 체결 내역과 호가창으로 "지금 실제로 누가 사고 있나"를 봄.
// AI를 쓰지 않고 코드가 계산합니다 (공개 API, 0원). ⚡스캘핑에서만 회의에 들어갑니다.
//   체결 쏠림: 최근 3분(과 1분) 체결 금액 중 시장가 매수 비율
//   체결 속도: 최근 3분 체결 수가 그 전보다 몇 배인가
//   고래 체결: 한 번에 큰 체결(보통 체결의 8배 이상, 500만 원 이상)이 사는 쪽인지 파는 쪽인지
//   호가 두께: 현재가 ±1% 안의 매수 호가 금액 ÷ 매도 호가 금액
//   호가 벽: 현재가 0.5% 안에 평소 호가의 3배 넘는 큰 주문 (위면 저항, 아래면 받침)
import { knobs } from './codecrew.js';
// eatPct: 매도벽 가격대에서 최근 3분 시장가 매수로 먹힌 비율이 이 이상(%)이고 매수 쏠림이면 '벽 소진 중' (곧 돌파 가능 → 저항 감점 대신 가점)
export const TAPE = { eatPct: 50, eatBuy: 55, winMin: 3, count: 200, minTrades: 5, whaleX: 8, whaleMinKRW: 5e6, wallX: 3, nearPct: 0.5, depthPct: 1, fakeBuyPct: 45 };

const median = xs => { if (!xs.length) return 0; const s = xs.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
const r1 = x => Math.round(x * 10) / 10;
const won = x => x >= 1e8 ? `${r1(x / 1e8)}억` : `${Math.round(x / 1e4).toLocaleString()}만`;

export function tapeOf(ticks, ob, now = Date.now()) {
  const ts = (ticks || []).map(k => ({ t: +k.timestamp, p: +k.trade_price, v: +k.trade_price * +k.trade_volume, buy: k.ask_bid === 'BID' })).filter(k => k.t > 0 && k.v > 0);
  const recent = ts.filter(k => k.t >= now - TAPE.winMin * 60e3), last1 = ts.filter(k => k.t >= now - 60e3);
  const sum = xs => xs.reduce((s, k) => s + k.v, 0);
  const pct = xs => sum(xs) ? Math.round(sum(xs.filter(k => k.buy)) / sum(xs) * 100) : null;
  const older = ts.filter(k => k.t < now - TAPE.winMin * 60e3);
  const olderMin = older.length > 1 ? (Math.max(...older.map(k => k.t)) - Math.min(...older.map(k => k.t))) / 60e3 : 0;
  const paceX = olderMin >= 1 && older.length ? r1((recent.length / TAPE.winMin) / (older.length / olderMin)) : null;
  const big = Math.max(TAPE.whaleX * median(ts.map(k => k.v)), TAPE.whaleMinKRW);
  const whales = recent.filter(k => k.v >= big);
  const out = {
    n: recent.length, valKRW: Math.round(sum(recent)), buyPct: pct(recent), buyPct1: pct(last1), paceX,
    whaleN: whales.length, whaleBuy: Math.round(sum(whales.filter(k => k.buy))), whaleSell: Math.round(sum(whales.filter(k => !k.buy))),
    depthRatio: null, askWall: null, bidWall: null,
  };
  const u = (ob?.orderbook_units || []).slice(0, 15);
  if (u.length && u[0].ask_price > 0 && u[0].bid_price > 0) {
    const mid = (u[0].ask_price + u[0].bid_price) / 2;
    const bid = u.filter(x => x.bid_price >= mid * (1 - TAPE.depthPct / 100)).reduce((s, x) => s + x.bid_price * x.bid_size, 0);
    const ask = u.filter(x => x.ask_price <= mid * (1 + TAPE.depthPct / 100)).reduce((s, x) => s + x.ask_price * x.ask_size, 0);
    out.depthRatio = ask > 0 ? +(bid / ask).toFixed(2) : null;
    const wall = side => {
      const lv = u.map(x => ({ p: x[side + '_price'], v: x[side + '_price'] * x[side + '_size'] }));
      const avg = lv.reduce((s, x) => s + x.v, 0) / lv.length;
      const w = lv.filter(x => Math.abs(x.p / mid - 1) * 100 <= TAPE.nearPct && x.v >= TAPE.wallX * avg).sort((a, b) => b.v - a.v)[0];
      return w ? { price: w.p, distPct: +(Math.abs(w.p / mid - 1) * 100).toFixed(2), x: r1(w.v / avg), krw: Math.round(w.v) } : null;
    };
    out.askWall = wall('ask'); out.bidWall = wall('bid');
    // 🔧 v228.92 🧱 저항 완화용: 0.5% 밖 매도벽도 (보이는 호가 끝까지 · 가까운 것) · askCov = 본 매도 호가 끝까지 거리 % (그 너머는 모름)
    const al = u.map(x => ({ p: x.ask_price, v: x.ask_price * x.ask_size })).filter(x => x.p > 0), aAvg = al.length ? al.reduce((s, x) => s + x.v, 0) / al.length : 0;
    const dOf = p => +((p / mid - 1) * 100).toFixed(2);
    out.askCov = al.length ? Math.max(0, dOf(Math.max(...al.map(x => x.p)))) : 0;
    const far = al.filter(x => dOf(x.p) > TAPE.nearPct && aAvg > 0 && x.v >= TAPE.wallX * aAvg).sort((a, b) => a.p - b.p)[0];
    out.askFar = far ? { price: far.p, distPct: dOf(far.p), x: r1(far.v / aAvg), krw: Math.round(far.v) } : null;
    // 🧱 매도벽 소진: 벽 가격(살짝 아래 포함)에서 최근 3분 시장가 매수로 체결된 금액 ÷ (그 금액 + 남은 벽)
    if (out.askWall) {
      const eat = sum(recent.filter(k => k.buy && k.p >= out.askWall.price * (1 - 0.0005)));
      out.askWall.eatKRW = Math.round(eat);
      out.askWall.eatPct = eat > 0 ? Math.round(eat / (eat + out.askWall.krw) * 100) : 0;
    }
  }
  return out;
}

// 점수 −2~+2 (0.5 단위) + 근거 문장
// K: 🔧 자동 조정되는 기준 (buy 매수 쏠림 % · pace 체결 속도 배 · depth 호가 두께 배)
export function tapeScore(m, K = knobs('TAPE')) {
  if (!m || m.n < TAPE.minTrades) return { score: 0, view: `최근 ${TAPE.winMin}분 체결이 ${m?.n ?? 0}건뿐이라 판단하지 않음`, evidence: [] };
  let s = 0; const ev = [];
  const lo = 100 - K.buy;
  if (m.buyPct >= K.buy + 10) s += 1.5; else if (m.buyPct >= K.buy) s += 1; else if (m.buyPct <= lo - 10) s -= 1.5; else if (m.buyPct <= lo) s -= 1;
  ev.push(`최근 ${TAPE.winMin}분 체결 ${m.n}건 (${won(m.valKRW)}원) 중 시장가 매수 ${m.buyPct}%${m.buyPct1 != null ? `, 최근 1분 ${m.buyPct1}%` : ''}`);
  if (m.paceX != null) {
    if (m.paceX >= K.pace && m.buyPct >= 55) s += 0.5; else if (m.paceX >= K.pace && m.buyPct <= 45) s -= 0.5;
    ev.push(`체결 속도 평소의 ${m.paceX}배`);
  }
  if (m.whaleN) {
    if (m.whaleBuy > 2 * m.whaleSell) s += 0.5; else if (m.whaleSell > 2 * m.whaleBuy) s -= 0.5;
    ev.push(`큰 체결 ${m.whaleN}건: 매수 ${won(m.whaleBuy)}원 · 매도 ${won(m.whaleSell)}원`);
  }
  if (m.depthRatio != null) {
    if (m.depthRatio >= K.depth) s += 0.5; else if (m.depthRatio <= +(1 / K.depth).toFixed(2)) s -= 0.5;
    ev.push(`현재가 ±${TAPE.depthPct}% 호가: 매수 쪽이 매도 쪽의 ${m.depthRatio}배`);
  }
  if (m.askWall && m.askWall.eatPct >= TAPE.eatPct && m.buyPct >= TAPE.eatBuy) { s += 0.5; ev.push(`🧱 위 ${m.askWall.distPct}% 매도벽 ${won(m.askWall.krw)}원이 먹히는 중: 최근 ${TAPE.winMin}분 그 가격에서 시장가 매수 ${won(m.askWall.eatKRW)}원 (벽의 ${m.askWall.eatPct}% 소진, 곧 돌파 가능)`); }
  else if (m.askWall) { s -= 0.5; ev.push(`위 ${m.askWall.distPct}%에 매도벽 ${won(m.askWall.krw)}원 (평소 호가의 ${m.askWall.x}배, 저항)${m.askWall.eatPct ? ` · 소진 ${m.askWall.eatPct}%` : ''}`); }
  if (m.bidWall) { s += 0.5; ev.push(`아래 ${m.bidWall.distPct}%에 매수벽 ${won(m.bidWall.krw)}원 (평소 호가의 ${m.bidWall.x}배, 받침)`); }
  const score = Math.max(-2, Math.min(2, Math.round(s * 2) / 2));
  const view = score >= 1 ? '지금 사는 힘이 강함' : score <= -1 ? '지금 파는 힘이 강함' : '사고파는 힘이 비슷함';
  return { score, view, evidence: ev };
}

// 회의 후보마다 체결·호가를 받아 점수. 못 받으면 그 코인은 0점(모름)
export async function readTape(api, picks, now = Date.now()) {
  const ms = picks.map(p => p.market);
  const books = await api.orderbook(ms).catch(() => []);
  const data = {}, items = [], fail = [];
  for (const p of picks) {
    try {
      const ticks = await api.ticks(p.market, TAPE.count);
      data[p.market] = tapeOf(ticks, (books || []).find(b => b.market === p.market), now);
      items.push({ market: p.market, ...tapeScore(data[p.market]), inp: data[p.market] }); // 🔧 본 숫자도 남김 → 자동 조정
    } catch (e) { fail.push(p.name); items.push({ market: p.market, score: 0, view: `체결 내역을 못 받음 (${e.message})`, evidence: [] }); }
  }
  const best = items.slice().sort((a, b) => b.score - a.score)[0];
  const name = m => picks.find(p => p.market === m)?.name || m;
  const summary = !items.length ? '' : fail.length === items.length ? '체결 내역을 받지 못했어요. 이번엔 0점(모름)으로 둡니다.'
    : `체결·호가: ${items.map(i => `${name(i.market)} ${i.score > 0 ? '+' : ''}${i.score} (${i.view})`).join(', ')}.${best?.score >= 1 ? ` ${name(best.market)}은 실제로 사는 돈이 들어오고 있어요.` : ''}`;
  return { summary, items, data };
}

// 박스 돌파 확인: 돌파 중인데 최근 체결이 매도 쪽이면 가짜 돌파로 봄. 체결이 너무 적거나 못 받으면 판단 안 함(null)
export async function fakeBreakout(api, market, now = Date.now()) {
  try {
    const m = tapeOf(await api.ticks(market, TAPE.count), null, now);
    if (m.n < TAPE.minTrades) return null;
    return m.buyPct < TAPE.fakeBuyPct ? m : null;
  } catch { return null; }
}
