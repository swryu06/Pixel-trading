// 🔌 빗썸 연결 점검: 앱이 쓰는 빗썸 API를 하나씩 실제로 불러 보고 ✓/✗ 로 알려 줍니다 (주문 없음, AI 0원)
import { normCandles } from './ta.js';
import { row0 } from './bithumb.js'; // 🧯 v228.133

const step = async (name, fn, fail) => {
  try { return { ok: true, line: `✓ ${name}: ${await fn()}` }; }
  catch (e) { return { ok: false, line: `✗ ${name}: ${e.message}${fail ? ` → ${fail}` : ''}` }; }
};
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

export async function bithumbCheck(api, { hasKeys = false, market = 'KRW-BTC' } = {}) {
  const rs = [];
  rs.push(await step('시세', async () => {
    const t = row0(await api.ticker(market)); // 🧯 v228.133
    need(+t?.trade_price > 0, '가격이 비어 있음');
    return `비트코인 ${Math.round(+t.trade_price).toLocaleString()}원`;
  }, '빗썸이나 서버(릴레이) 연결 문제'));
  let fresh = [];
  rs.push(await step('5분봉', async () => {
    fresh = normCandles(await api.candles(market, 5, 200));
    need(fresh.length >= 100, `${fresh.length}개만 옴`);
    return `${fresh.length}개`;
  }, '차트 분석이 안 됨'));
  rs.push(await step('과거 5분봉 (to)', async () => {
    need(fresh.length, '5분봉이 먼저 와야 함');
    const oldest = fresh.reduce((a, b) => (a.t < b.t ? a : b)).t;
    const page = normCandles(await api.candles(market, 5, 200, `${oldest}+09:00`));
    const older = page.filter(b => b.t < oldest);
    need(older.length >= 50, `더 옛날 봉이 ${older.length}개만 옴 (to 를 무시하는 듯)`);
    return `더 옛날 봉 ${older.length}개 → 시완이 약 3일치를 봄`;
  }, '시완 참고 자료가 최근 약 16시간치로 줄어듦 (매매는 그대로 됨)'));
  rs.push(await step('최근 체결', async () => {
    const ks = await api.ticks(market, 50);
    need(Array.isArray(ks) && ks.length, '빈 응답');
    const k = ks[0];
    need(+k.trade_price > 0 && +k.trade_volume > 0 && +k.timestamp > 0 && /^(ASK|BID)$/.test(k.ask_bid), '필드 모양이 다름');
    const buy = Math.round(ks.filter(x => x.ask_bid === 'BID').length / ks.length * 100);
    return `${ks.length}건 (시장가 매수 ${buy}%)`;
  }, '하준(체결·호가)이 0점(모름)으로 빠짐'));
  rs.push(await step('호가', async () => {
    const ob = row0(await api.orderbook([market])); // 🧯 v228.133
    const u = ob?.orderbook_units || [];
    need(u.length && +u[0].ask_price > 0 && +u[0].bid_price > 0, '호가가 비어 있음');
    return `${u.length}단계 (매도 ${(+u[0].ask_price).toLocaleString()} / 매수 ${(+u[0].bid_price).toLocaleString()})`;
  }, '호가 차이(비용) 계산과 하준의 호가벽 분석이 안 됨'));
  if (hasKeys) rs.push(await step('잔고 (자산조회 권한)', async () => {
    const acc = await api.accounts();
    need(Array.isArray(acc), '응답 모양이 다름');
    const krw = acc.find(a => a.currency === 'KRW');
    return `자산 ${acc.length}종 · 원화 ${Math.round(+(krw?.balance || 0)).toLocaleString()}원`;
  }, 'API 키·권한(자산조회)·IP 허용을 확인'));
  else rs.push({ ok: null, line: '· 잔고: 빗썸 키가 없어 건너뜀' });
  const bad = rs.filter(r => r.ok === false).length;
  return { ok: !bad, bad, lines: rs.map(r => r.line), text: `${bad ? `✗ ${bad}곳 문제` : '✓ 빗썸 연결 모두 정상'}\n` + rs.map(r => r.line).join('\n') };
}
