#!/usr/bin/env node
// 토스 소수점(금액) 주문 dry-run: 공식 문서(POST /api/v1/orders) 규칙으로 주문 몸통을 만들고 검사만 함.
// 네트워크·키·토큰 없음 · 주문 안 나감. 쓰는 법: node scripts/toss-frac-dryrun.mjs [YYYY-MM-DDTHH:MM(KST)]
const DEC = /^\d+(\.\d+)?$/, CID = /^[a-zA-Z0-9\-_]{1,36}$/, KR = /^[0-9A-Z]{6}$/, US = /^[A-Z][A-Z.]{0,9}$/;
const isKr = s => KR.test(s) && /\d/.test(s);
// 문서 규칙 그대로: quantity·orderAmount 중 하나 · 금액은 US MARKET 전용 · 소수 수량은 US MARKET SELL 만 (6자리) · MARKET 은 price 금지
export function checkOrder(b) {
  const E = [];
  if (!b || typeof b !== 'object') return ['몸통 없음'];
  if (!['BUY', 'SELL'].includes(b.side)) E.push('side 는 BUY/SELL');
  if (!['LIMIT', 'MARKET'].includes(b.orderType)) E.push('orderType 은 LIMIT/MARKET');
  const kr = isKr(String(b.symbol || '')), us = !kr && US.test(String(b.symbol || ''));
  if (!kr && !us) E.push('symbol 형식 아님');
  if (b.clientOrderId != null && !CID.test(b.clientOrderId)) E.push('clientOrderId 36자·영숫자-_');
  const hasQ = b.quantity != null, hasA = b.orderAmount != null;
  if (hasQ === hasA) E.push('quantity·orderAmount 중 정확히 하나');
  if (hasA) {
    if (!DEC.test(String(b.orderAmount)) || !(+b.orderAmount > 0)) E.push('orderAmount 는 양수 문자열');
    if (!us) E.push('금액 주문은 미국 전용 (국내 소수점 주문 없음)');
    if (b.orderType !== 'MARKET') E.push('금액 주문은 MARKET 만');
    if (b.price != null) E.push('MARKET 은 price 금지');
    if (b.timeInForce && b.timeInForce !== 'DAY') E.push('금액 주문은 DAY');
  }
  if (hasQ) {
    const q = String(b.quantity);
    if (!DEC.test(q) || !(+q > 0)) E.push('quantity 는 양수 문자열');
    else if (q.includes('.') && +q % 1 !== 0) {
      if (!(us && b.orderType === 'MARKET' && b.side === 'SELL')) E.push('소수 수량은 미국 시장가 매도만 (400 invalid-request)');
      if ((q.split('.')[1] || '').replace(/0+$/, '').length > 6) E.push('소수 6자리 넘음 (fractional-quantity-scale-exceeded)');
    }
    if (b.orderType === 'LIMIT' && b.price == null) E.push('LIMIT 은 price 필수');
    if (b.orderType === 'MARKET' && b.price != null) E.push('MARKET 은 price 금지');
  }
  if (b.timeInForce === 'OPG' && !kr) E.push('OPG 는 국내 전용');
  if (b.timeInForce === 'CLS' && !(us && b.orderType === 'LIMIT')) E.push('CLS 는 미국 LIMIT 만');
  return E;
}
export const isFractional = b => b.orderAmount != null || (String(b.quantity || '').includes('.') && +b.quantity % 1 !== 0);
// 미국 서머타임 (3월 둘째 일요일 ~ 11월 첫째 일요일 · 뉴욕 02:00)
export function usDst(ms) {
  const y = new Date(ms).getUTCFullYear(), nth = (m, n) => { const d = new Date(Date.UTC(y, m, 1)); return Date.UTC(y, m, 1 + ((7 - d.getUTCDay()) % 7) + 7 * (n - 1)); };
  return ms >= nth(2, 2) + 7 * 3600e3 && ms < nth(10, 1) + 6 * 3600e3;
}
// 소수점·금액 주문 접수 창 (평소 정규장 기준 · 반일장·휴장은 토스 장 달력 regularMarket 로 다시 계산해야 함)
export function fracWindow(ms, reg = null) {
  const dst = usDst(ms), off = (dst ? 4 : 5) * 3600e3, ny = new Date(ms - off);
  const d0 = Date.UTC(ny.getUTCFullYear(), ny.getUTCMonth(), ny.getUTCDate()) + off;
  const s = reg?.start ?? d0 + 9.5 * 3600e3, e = reg?.end ?? d0 + 16 * 3600e3, wd = ny.getUTCDay();
  return { dst, start: s, end: e - 3600e3, open: wd >= 1 && wd <= 5 && ms >= s && ms < e - 3600e3 };
}
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
if (import.meta.url === `file://${process.argv[1]}`) {
  const now = process.argv[2] ? Date.parse(`${process.argv[2]}:00+09:00`) : Date.now();
  const cases = [
    ['미국 금액 매수 $1.00', { clientOrderId: 'dry-0001', symbol: 'VOO', side: 'BUY', orderType: 'MARKET', orderAmount: '1.00' }],
    ['미국 금액 매도 $1.00', { symbol: 'VOO', side: 'SELL', orderType: 'MARKET', orderAmount: '1.00' }],
    ['미국 소수 수량 매도 0.001234', { symbol: 'VOO', side: 'SELL', orderType: 'MARKET', quantity: '0.001234' }],
    ['✗ 미국 소수 수량 매수', { symbol: 'VOO', side: 'BUY', orderType: 'MARKET', quantity: '0.5' }],
    ['✗ 미국 소수 7자리 매도', { symbol: 'VOO', side: 'SELL', orderType: 'MARKET', quantity: '0.1234567' }],
    ['✗ 미국 금액 지정가', { symbol: 'VOO', side: 'BUY', orderType: 'LIMIT', orderAmount: '1.00', price: '500' }],
    ['✗ 국내 금액 주문', { symbol: '005930', side: 'BUY', orderType: 'MARKET', orderAmount: '1000' }],
    ['✗ 국내 소수 수량', { symbol: '005930', side: 'SELL', orderType: 'MARKET', quantity: '0.5' }],
    ['국내 정수 시장가', { symbol: '005930', side: 'BUY', orderType: 'MARKET', quantity: '1' }],
  ];
  const w = fracWindow(now);
  console.log(`기준 KST ${kst(now)} · 미국 ${w.dst ? '서머타임' : '표준시'}`);
  console.log(`소수점·금액 주문 접수 창 (KST): ${kst(w.start)} ~ ${kst(w.end)} · 지금 ${w.open ? '접수 가능' : '접수 불가 (422)'}`);
  for (const [name, b] of cases) {
    const E = checkOrder(b);
    console.log(`${E.length ? '거절' : '통과'} | ${name} | ${E.length ? E.join(' · ') : JSON.stringify(b)}${!E.length && isFractional(b) && !w.open ? ' | 지금 보내면 422 (시간 밖)' : ''}`);
  }
  console.log('주문은 보내지 않았습니다 (dry-run).');
}
