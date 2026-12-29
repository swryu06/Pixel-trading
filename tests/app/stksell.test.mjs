// 📡 지훈 매도 교육 (미국 v1.0 + 국내 3칸 · 글만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { sellPlanLines, sellPlanSec, SELL_RULES_US, SELL_RULES_KR } from '../../app/js/stkvisit.js';
import { KR, KR_OLD } from '../../app/js/stockkr.js';
import { V1, STK_REG } from '../../app/js/stockmock.js';

const us = (o = {}) => ({ hold: [{ w: 'vault', sym: 'VOO', qty: 1, avg: 500, px: 510 }, { w: 'core', sym: 'SPXL', qty: 2, avg: 150, px: 160 }, { w: 'swing', sym: 'NVDL', qty: 3, avg: 60, px: 66 }], dec: { SPXL: { close: 160, sma: 150, distPct: 6.67 } }, lev: 62, lockAt: 80, lockTo: 70, ...o });

test('미국: 200일선 위면 매도선·여유, VOO 는 줄 없음, NVDL 은 SPXL 선', () => {
  const L = sellPlanLines({ us: us(), sleeves: KR.sleeves });
  assert.match(L[0], /미국 보유 2종목 · 레버리지 62%/);
  assert.ok(L.some(l => /^SPXL: SPXL 종가가 \$150\.00 아래로 마감하면/.test(l) && l.includes('+6.7%')));
  assert.ok(L.some(l => /^NVDL: SPXL 종가가 \$150\.00/.test(l)));
  assert.ok(!L.some(l => l.startsWith('VOO')));
  assert.ok(L.some(l => l.includes('수익 확정까지 18%p')));
});

test('미국: 200일선 아래면 🔻 다음 시가 전량 매도 · 80% 넘으면 🔒', () => {
  const L = sellPlanLines({ us: us({ dec: { SPXL: { close: 140, sma: 150, distPct: -6.67 } }, lev: 83 }), sleeves: KR.sleeves });
  assert.equal(L.filter(l => l.startsWith('🔻')).length, 2);
  assert.ok(L.some(l => l.startsWith('🔒 레버리지 83% ≥ 80% → 70%')));
  assert.equal(sellPlanSec({ us: us({ dec: { SPXL: { close: 140, sma: 150 } } }), sleeves: KR.sleeves }).open, true);
});

test('미국: 같으면 보유 (V1 gte 와 같음) · 200일선 숫자 없으면 기다림', () => {
  assert.equal(STK_REG.core200.params.cmp, 'gte');
  const L = sellPlanLines({ us: us({ dec: { SPXL: { close: 150, sma: 150, distPct: 0 } } }), sleeves: KR.sleeves });
  assert.ok(!L.some(l => l.startsWith('🔻')));
  assert.ok(sellPlanLines({ us: us({ dec: {} }), sleeves: KR.sleeves }).some(l => l.includes('200일선 숫자 아직')));
});

test('국내: A 는 15:20 · B 는 익절·손절가 (settings 값) · 시가 매도 대기 · 체결 기다림', () => {
  const kr = { act: 'live', sl: [
    { t: '091160', qty: 2, entry: 80000, px: 81600 },
    { t: '229200', qty: 5, entry: 20000, px: 19800 },
    { t: '069500', qty: 1, entry: 80000, px: 80000, pend: 'sell_open' },
    { t: '042700', qty: 1, entry: 170000, px: 0, busy: true },
  ] };
  const L = sellPlanLines({ kr, sleeves: [...KR.sleeves, ...KR_OLD], exit: KR.exit });
  assert.ok(L.some(l => l.includes('국내 보유 4칸 (🔴 실전)')));
  assert.ok(L.some(l => l.startsWith('KODEX 반도체 2주: 오늘 15:20 전량 매도') && l.includes('+2.0%')));
  assert.ok(L.some(l => l.startsWith('KODEX 코스닥150 5주: 익절 22,000원 이상 · 손절 19,000원 이하')));
  assert.ok(L.some(l => l.startsWith('🔻 KODEX 200 1주: 20일선 이탈')));
  assert.ok(L.some(l => l.startsWith('⏳ 한미반도체 1주')));
});

test('보유 없음 · 이상한 입력에도 안 터짐 · 규칙 글은 늘 붙음', () => {
  const L = sellPlanLines({});
  assert.deepEqual(L, ['🇺🇸 미국 보유 없음 (레버리지)', '🇰🇷 국내 보유 없음']);
  for (const bad of [null, undefined, { us: 1, kr: 'x' }, { us: { hold: [null, {}] }, kr: { sl: [null, { t: 'ZZZ', qty: 1 }] } }]) {
    const s = sellPlanSec(bad || undefined);
    assert.equal(s.open, false);
    assert.ok(s.lines.includes(SELL_RULES_US[0]) && s.lines.includes(SELL_RULES_KR[0]));
  }
  // 규칙 글의 숫자가 실제 설정과 같음
  assert.ok(SELL_RULES_US[2].includes(`${V1.lockAt * 100}%`) && SELL_RULES_US[2].includes(`${V1.lockTo * 100}%`));
  assert.ok(SELL_RULES_KR[0].includes(KR.exit));
  const b1 = KR.sleeves.find(s => s.t === '229200'), b2 = KR.sleeves.find(s => s.t === '069500');
  assert.ok(SELL_RULES_KR[2].includes(`+${b1.tp}/−${b1.sl}%`) && SELL_RULES_KR[2].includes(`+${b2.tp}/−${b2.sl}%`));
});

// 🧱 지훈 코인 매도(빗썸 · engine/broker)와 주식 매도(토스 · stockmock/stockkr)가 코드로 안 섞임
test('지훈: 코인 매도 길과 주식 매도 길은 서로 안 불러옴', async () => {
  const fs = await import('node:fs'); const dir = new URL('../../app/js/', import.meta.url);
  const rd = f => fs.readFileSync(new URL(f, dir), 'utf8'), all = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  const COIN = /from '\.\/(engine[a-z-]*|broker|exitx|sellmeet|execpick|bithumb[a-z-]*)\.js'/;
  const STOCK = /from '\.\/(stockmock|stockkr|stocklive[a-z]*|stkvisit)\.js'/;
  for (const f of all.filter(f => /^(stk|stock)/.test(f))) assert.ok(!COIN.test(rd(f)), `${f} 가 코인 매매 코드를 불러옴`);
  for (const f of all.filter(f => /^(engine|broker|exitx|sellmeet|execpick)/.test(f))) assert.ok(!STOCK.test(rd(f)), `${f} 가 주식 매매 코드를 불러옴`);
  const v = rd('stkvisit.js'); // 지훈 주식 파일: 그림·글만 (주문·저장·네트워크 없음)
  assert.ok(!/\bfetch\(|tossRun|localStorage|\.save\(|krOrder|import /.test(v));
});
