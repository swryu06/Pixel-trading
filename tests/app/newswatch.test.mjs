// 📰 뉴스 신호: 코인 찾기 · 종류 · 새 기사 · 채점 · 관문 · 그림자 · 켜졌을 때 회의 · 보유 악재 알림 · 카드 · 설정
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coinMatcher, tagMarket, withFocus, articleId, gatherNews } from '../../app/js/news.js';
import { NEWSW, classify, pickNew, feedArticles, newsCost, spDefOf, scoreNews, newsStats, newsGate, newsPick, newsCard, newsDue, newsDays, newsCrit, gateSave } from '../../app/js/newswatch.js';
import { scalpPlan } from '../../app/js/sim.js';
import { kstTo } from '../../app/js/backtest.js';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { nova } from '../../app/js/agents.js';
import { warnReset } from '../../app/js/market.js';

const T0 = Math.floor(Date.now() / 60e3) * 60e3; // 분 단위 (RSS 시각은 초까지)
// 빗썸 이름 그대로 (XRP 는 빗썸에서 '엑스알피' · 뉴스는 '리플'): 띄어 쓴 이름(이더리움 클래식)과 붙여 쓴 이름(비트코인캐시) 둘 다
const MK = [['BTC', '비트코인', 'Bitcoin'], ['BCH', '비트코인캐시', 'Bitcoin Cash'], ['ETC', '이더리움 클래식', 'Ethereum Classic'], ['XRP', '엑스알피', 'XRP'], ['SOL', '솔라나', 'Solana'], ['OP', '옵티미즘', 'Optimism'], ['GAS', '가스', 'Gas'], ['USDT', '테더', 'Tether'],
  ['SEI', '세이', 'Sei'], ['ETH', '이더리움', 'Ethereum'], ['ADA', '에이다', 'Cardano'], ['DOGE', '도지코인', 'Dogecoin'], ['TRX', '트론', 'TRON'],
  ['GALA', '갈라', 'Gala'], ['MEME', '밈코인', 'Memecoin'], ['ZK', '지케이싱크', 'ZKsync'], ['IP', '스토리', 'Story'], ['META', '메타디움', 'Metadium'], ['AR', '알위브', 'Arweave'], ['MNT', '맨틀', 'Mantle']].map(([s, k, e]) => ({ market: `KRW-${s}`, korean_name: k, english_name: e }));
const match = coinMatcher(MK);

test('🔎 코인 찾기: 한글 · 영어(대소문자 무시, 낱말 경계) · 기호(대문자 3글자↑) · 2글자 기호 꼴 · 흔한 낱말·약어 · 긴 것 · 스테이블코인', () => {
  assert.deepEqual(match('솔라나 메인넷 업그레이드'), ['KRW-SOL']);
  assert.deepEqual(match('SOLANA and solana ETF filing'), ['KRW-SOL']);
  assert.deepEqual(match('Solanas 아님'), [], '영어 이름 낱말 경계');
  assert.deepEqual(match('XRP 급등'), ['KRW-XRP']);
  assert.deepEqual(match('xrp 소문자 · XRPL 붙은 글자'), [], '기호는 대문자 그대로 · 앞뒤가 영문·숫자 아님');
  assert.deepEqual(match('OP 급등'), [], '2글자 기호는 정해진 꼴만');
  for (const t of ['옵 (OP) 상승', '$OP 상승', 'OP코인 상승', 'OP 코인 상승', 'OP토큰 상승']) assert.deepEqual(match(t), ['KRW-OP'], t);
  assert.deepEqual(match('비트코인캐시 급등'), ['KRW-BCH'], '겹치면 긴 이름');
  assert.deepEqual(match('Bitcoin Cash 반등'), ['KRW-BCH']);
  assert.deepEqual(match('트리플 크라운'), [], "'트리플'의 '리플'은 안 셈");
  assert.deepEqual(match('테더 USDT 추가 발행'), [], '스테이블코인은 뺌');
  assert.deepEqual(match('SEC, ETF 승인 · CEO 발언 · 가스비 상승'), [], '약어·흔한 낱말');
  assert.deepEqual(match('세이 SEI 생태계'), ['KRW-SEI'], '흔한 한글 이름이어도 기호로는 찾음');
  assert.deepEqual(match('리플·솔라나·이더리움 동반 상승'), ['KRW-XRP', 'KRW-SOL', 'KRW-ETH'], '여러 코인 · 글에 나온 순서');
  assert.deepEqual(match('리플 XRP Ripple 리플'), ['KRW-XRP'], '한 코인은 한 번');
  // 회의 뉴스 표시도 같은 규칙 (영어 이름은 en 표로)
  const P = [{ market: 'KRW-SOL', name: '솔라나' }, { market: 'KRW-XRP', name: '리플' }];
  assert.equal(tagMarket('Solana 생태계 확장', P, { 'KRW-SOL': 'Solana' }), 'KRW-SOL');
  assert.equal(tagMarket('Solana 생태계 확장', P), '', '영어 이름을 모르면 안 찾음');
  assert.equal(tagMarket('XRP ETF 승인 기대', P), 'KRW-XRP');
});

test('🔎 코인 찾기 더 정확히: 다른 이름(리플) · 띄어쓰기 · 붙은 낱말 · 한글 풀이 (XX) · 상표 · 흔한 이름 · 회의 후보는 흔한 낱말 목록 없이', () => {
  // 빗썸 '엑스알피' = 뉴스 '리플' · '카르다노' = 에이다
  assert.deepEqual(match('리플, 글로벌 은행과 파트너십'), ['KRW-XRP']);
  assert.deepEqual(match('카르다노 업그레이드'), ['KRW-ADA']);
  assert.deepEqual(match('엑스알피 상승'), ['KRW-XRP']);
  // 띄어쓰기가 달라도 긴 이름 (짧은 이름에 뺏기지 않음)
  for (const t of ['이더리움클래식 상승', '이더리움 클래식 상승']) assert.deepEqual(match(t), ['KRW-ETC'], t);
  for (const t of ['비트코인캐시 급등', '비트코인 캐시 급등']) assert.deepEqual(match(t), ['KRW-BCH'], t);
  // 뒤에 한글이 붙으면 조사·흔한 뒷말일 때만
  assert.deepEqual(match('맨틀층 연구 결과'), [], '다른 낱말');
  for (const t of ['맨틀, 메인넷 출시', '맨틀이 상승', '솔라나가 반등', '솔라나재단 발표', '리플랩스 소송 종결', '솔라나의 새 기능']) assert.equal(match(t).length, 1, t);
  // 흔한 낱말인 이름 (기호로는 찾음)
  assert.deepEqual(match("'갈라파고스' 韓 가상자산 규제…법인 거래 ETF 도입"), []);
  assert.deepEqual(match('트럼프 밈코인 출시'), []);
  assert.deepEqual(match('밈코인 열풍 다시…솔라나 밈코인 런치패드 출시'), ['KRW-SOL']);
  assert.deepEqual(match('GALA 급등 · $MEME 반등'), ['KRW-GALA'], 'MEME 는 흔한 낱말 기호');
  // "(XX)" 앞이 한글 풀이면 코인 아님 · 그 코인 한글 이름이나 띄어쓰기·영어 뒤면 코인
  assert.deepEqual(match('이더리움, 영지식(ZK) 증명 도입'), ['KRW-ETH']);
  assert.deepEqual(match('엔터사 지식재산(IP) 토큰화 플랫폼 출시'), []);
  assert.deepEqual(match('증강현실(AR) 글래스 출시'), []);
  assert.deepEqual(match('IP 토큰화 시장'), [], "'토큰화'는 'IP 토큰' 꼴 아님");
  for (const t of ['스토리(IP) 메인넷', '지케이싱크 (ZK) 에어드랍', 'Optimism(OP) 상승', '옵티미즘(OP) 업그레이드']) assert.equal(match(t).length, 1, t);
  // 상표·주식 기호
  assert.deepEqual(match('메타(META), 스테이블코인 결제 도입 검토'), []);
  assert.deepEqual(match('메타디움 메인넷'), ['KRW-META']);
  assert.deepEqual(match('신한은행 SOL뱅크, 스테이블코인 지갑 연동'), []);
  assert.deepEqual(match('신한 쏠(SOL), 원화 스테이블코인 시범 도입'), []);
  assert.deepEqual(match('솔라나(SOL) 급등'), ['KRW-SOL']); assert.deepEqual(match('SOL 급등'), ['KRW-SOL']);
  // 회의 후보는 이미 아는 코인: 흔한 낱말 이름도 그 후보 기사 (예전처럼)
  assert.equal(tagMarket('샌드박스, 해킹 피해로 입출금 중단', [{ market: 'KRW-SAND', name: '샌드박스' }]), 'KRW-SAND');
  assert.equal(tagMarket('세이 생태계 확장', [{ market: 'KRW-SEI', name: '세이' }]), 'KRW-SEI');
  assert.equal(tagMarket('트리플 크라운', [{ market: 'KRW-XRP', name: '리플' }]), '');
  const FL = [{ market: 'KRW-FLOW', name: '플로우', en: 'Flow' }];
  assert.equal(tagMarket('플로우 메인넷 업그레이드', FL), 'KRW-FLOW');
  assert.equal(tagMarket('기업 cash flow 개선', FL), '', '흔한 영어 낱말은 후보여도 안 붙임 (예전엔 영어 이름을 안 봄)');
});

test('🗞 회의 뉴스: 흔한 낱말 이름 후보 기사도 코인 낱말 없는 피드에서 남음', async () => {
  const xml = `<rss><channel><item><title>샌드박스, 해킹 피해로 입출금 중단</title><link>https://x/1</link><pubDate>${new Date(T0 - 60e3).toUTCString()}</pubDate></item></channel></rss>`;
  const fetchImpl = async url => ({ ok: true, status: 200, text: async () => (new URL(url).pathname === '/news/tokenpost' ? xml : '<rss></rss>') });
  const g = await gatherNews({ relayIP: '1.2.3.4', relayKey: 'k' }, [{ market: 'KRW-SAND', name: '샌드박스' }], { now: T0, fetchImpl });
  assert.deepEqual(g.articles.map(a => [a.title, a.market]), [['샌드박스, 해킹 피해로 입출금 중단', 'KRW-SAND']]);
});

test('🏷 종류: 상장·제휴·출시는 호재 · 악재가 이김 · 유의 해제는 호재 · 상장사·설문조사는 아님 · 나머지 중립', () => {
  const c = t => { const r = classify(t); return `${r.k}/${r.s}`; };
  assert.equal(c('업비트, 솔라나 원화 마켓 상장'), 'listing/호재');
  assert.equal(c('리플, 글로벌 은행과 파트너십'), 'partner/호재');
  assert.equal(c('이더리움 업그레이드 메인넷 적용'), 'launch/호재');
  assert.equal(c('빗썸 리플 유의 종목 지정 해제'), 'listing/호재');
  assert.equal(c('도지코인 상장 폐지 우려'), 'bad/악재');
  assert.equal(c('트론 거래 지원 종료 안내'), 'bad/악재');
  assert.equal(c('솔라나 해킹으로 출금 중단'), 'bad/악재');
  assert.equal(c('에이다 제휴 발표했지만 SEC 소송'), 'bad/악재', '악재가 이김');
  assert.equal(c('설문조사: 리플 투자자 늘어'), 'other/중립');
  assert.equal(c('코스피 상장사 비트코인 매입'), 'other/중립');
  assert.equal(c('솔라나 5% 급등'), 'move/중립');
  assert.equal(c('이더리움 재단 인터뷰'), 'other/중립');
  // 상장 철회·연기·무산 · 거래 지원 중단 · 거래 정지 · 투자 주의는 악재 (호재 아님)
  for (const t of ['빗썸, 솔라나 상장 철회', '업비트 리플 상장 연기', '에이다 상장 무산', '도지코인 원화 마켓 상장 취소', '리플 상장 보류', '솔라나 ETF 상장 불발', '트론 거래지원 일시 중단',
    '빗썸, 위믹스 거래지원 중단', '업비트, 솔라나 거래 지원 일시 중단', '바이낸스 상장 무산된 솔라나 밈코인', '솔라나 거래 정지', '리플 투자 주의 지정', '에이다 투자경고 종목']) assert.equal(c(t), 'bad/악재', t);
  assert.equal(c('리플 투자경고 해제'), 'listing/호재'); assert.equal(c('솔라나 거래 정지 해제'), 'listing/호재');
  // ETF 돈 흐름 '유출'은 해킹 유출이 아니라 시세 소식
  for (const t of ['솔라나 ETF 자금 순유출', '비트코인 ETF 자금 유출 지속', 'ETF 자금 유입·유출 엇갈려']) assert.equal(c(t), 'move/중립', t);
  assert.equal(c('거래소 고객 정보 유출'), 'bad/악재');
});

const art = (title, at, extra = {}) => ({ title, at, source: '블록미디어', ...extra });
test('🆕 새 기사: 처음엔 기록만 표시(쏟아지지 않음) · 본 기사 다시 안 셈 · 30분 넘은 · 미래 · 시황 모음 · 비트코인 빼고 · 500개까지 기억', () => {
  const a0 = [art('솔라나 원화 마켓 상장', T0 - 5 * 60e3), art('리플 파트너십', T0 - 60e3)];
  const p0 = pickNew(a0, null, match, T0);
  assert.equal(p0.evs.length, 0, '처음 켰을 때는 지금 기사를 본 것으로만');
  assert.equal(p0.seen.at, T0); assert.equal(p0.seen.ids.length, 2);
  const t1 = T0 + 3 * 60e3;
  const a1 = [...a0, art('에이다 메인넷 출시', T0 + 60e3), art('도지코인 예전 기사 (처음 본 뒤 첫 수집)', T0 - 2 * 60e3), art('비트코인 리플 동반 상승', T0 + 2 * 60e3),
    art('리플·솔라나·이더리움·에이다 시황', T0 + 60e3), art('트론 미래 기사', t1 + 10 * 60e3), art('시각 없는 기사', NaN)];
  const p1 = pickNew(a1, p0.seen, match, t1);
  assert.deepEqual(p1.evs.map(e => e.m), ['KRW-ADA', 'KRW-XRP'], '비트코인은 빼고 · 코인 4개 시황 모음 빼고 · 처음 본 시각 전 기사 빼고');
  assert.equal(p1.evs[0].pub, T0 + 60e3); assert.equal(p1.evs[0].id, articleId('에이다 메인넷 출시'));
  assert.equal(p1.evs[0].k, 'launch'); assert.equal(p1.evs[0].s, '호재');
  // 종류는 제목 전체로 (저장 제목은 60자): 61번째 글자 뒤의 '해킹'도 봄
  const long = '업비트·빗썸 동시 상장으로 화제 모은 솔라나 기반 디파이 프로젝트 ○○, 메인넷 출시 한 달 만에 브릿지 해킹';
  assert.ok(long.length > NEWSW.titleMax && !long.slice(0, NEWSW.titleMax).includes('해킹'));
  const pl = pickNew([art(long, t1 - 60e3)], p1.seen, match, t1).evs;
  assert.equal(pl.length, 1); assert.equal(pl[0].t.length, NEWSW.titleMax); assert.equal(pl[0].s, '악재'); assert.equal(pl[0].k, 'bad');
  assert.equal(pickNew(a1, p1.seen, match, t1 + 60e3).evs.length, 0, '본 기사는 다시 안 셈');
  const late = pickNew([art('리플 상장', T0 + 60e3)], p1.seen, match, T0 + 60e3 + (NEWSW.freshMin + 1) * 60e3);
  assert.equal(late.evs.length, 0, '30분 넘게 지난 기사');
  const many = Array.from({ length: 600 }, (_, i) => art(`기사 ${i}`, T0));
  assert.equal(pickNew(many, p1.seen, match, t1).seen.ids.length, NEWSW.seenKeep);
  // 코인과 상관없는 기사가 섞인 피드는 코인·거시 낱말이 있는 기사만
  const got = [{ f: { filter: true }, a: [art('갤럭시 신제품', T0), art('솔라나 가상자산 ETF', T0)] }, { f: {}, a: [art('솔라나 상장', T0)] }, { f: {}, err: 'x' }];
  assert.deepEqual(feedArticles(got).map(a => a.title), ['솔라나 가상자산 ETF', '솔라나 상장']);
});

// 1분봉 (빗썸 응답 꼴): 기사 전 100 → +30분부터 101 → +60분부터 102
const raw = (at, f) => Array.from({ length: 205 }, (_, k) => { const i = k - 80, p = f(i); return { candle_date_time_kst: kstTo(at + i * 60e3), opening_price: p, high_price: p + 0.01, low_price: p - 0.01, trade_price: p, candle_acc_trade_volume: 1, candle_acc_trade_price: p }; });
const step = i => (i < 30 ? 100 : i < 60 ? 101 : 102);
const bars = at => raw(at, step).map(k => ({ t: k.candle_date_time_kst, open: k.opening_price, high: k.high_price, low: k.low_price, close: k.trade_price }));

test('📏 채점: 30·60분 뒤 가격 − 그 코인 실제 왕복 비용 · 표준 스캘핑 출구 재시뮬 · ⚙ ghostCost 끄면 평평한 비용', () => {
  const cfg = { ...S.DEFAULT_SETTINGS };
  const e = { at: T0, m: 'KRW-SOL', px: 100, a: 1, sp: 0.1 };
  assert.equal(newsCost(cfg, e), 0.23, '수수료 0.08 + 미끄러짐 0.1 + 호가 0.1 − 사는 쪽 호가 반 (매도호가로 기록)');
  assert.equal(newsCost(cfg, { ...e, a: 0 }), 0.28);
  assert.equal(newsCost({ ...cfg, ghostCost: false }, e), 0.18, '끄면 예전 평평한 비용');
  assert.equal(newsCost(cfg, { m: 'KRW-SOL', px: 100 }), 0.18, '호가 차이를 모르고 참고값도 없으면 수수료 + 미끄러짐');
  // 호가를 못 받았으면(체결가로 기록) 참고 호가 차이를 양쪽 다 뺌 → 매도호가로 기록한 것보다 낙관적이지 않음
  assert.equal(newsCost(cfg, { m: 'KRW-SOL', px: 100 }, 0.3), 0.48);
  assert.ok(newsCost(cfg, { m: 'KRW-SOL', px: 100 }, 0.3) > newsCost(cfg, { m: 'KRW-SOL', px: 100.15, a: 1, sp: 0.3 }));
  assert.equal(newsCost({ ...cfg, ghostCost: false }, { m: 'KRW-SOL', px: 100 }, 0.3), 0.18, '끄면 예전 평평한 비용');
  // 참고 호가 차이: 그 코인 최근 기사 → 최근 거래 평균 → 0
  const lg = [{ m: 'KRW-SOL', sp: 0.5 }, { m: 'KRW-SOL', sp: 0.3 }, { m: 'KRW-XRP', sp: 0.1 }, { m: 'KRW-SOL' }];
  assert.equal(spDefOf('KRW-SOL', lg, []), 0.3);
  assert.equal(spDefOf('KRW-ADA', lg, [{ sp: 0.2 }, { ent: { spread: 0.4 } }, {}]), 0.3);
  assert.equal(spDefOf('KRW-ADA', lg, []), 0);
  const s = scoreNews(e, bars(T0), 0.23, 0.18);
  assert.equal(s.n30, +(1 - 0.23).toFixed(3)); assert.equal(s.n60, +(2 - 0.23).toFixed(3));
  const plan = scalpPlan(0.02, 0.18); // 기사 전 5분봉 흔들림이 작아 손절 0.5% · 목표 0.85%
  assert.equal(plan.targetPct, 0.85);
  assert.equal(s.xr, +(plan.targetPct - 0.23).toFixed(3), '목표가에서 팖 − 실제 비용');
  assert.deepEqual(scoreNews({ ...e, px: null }, bars(T0), 0.23, 0.18), { n30: null, n60: null, xr: null });
  assert.equal(scoreNews(e, [], 0.23, 0.18).n30, null, '봉이 없으면 모름');
  assert.deepEqual(newsDue([{ at: T0 }, { at: T0 - 70 * 60e3 }, { at: T0 - 70 * 60e3, sc: 1 }], T0).length, 1, '65분 지난 채점 전 기사만');
});

const ev = (m, at, n30, s = '호재') => ({ m, at, n30, s, sc: 1, k: 'listing', t: m });
const coins = Array.from({ length: 30 }, (_, i) => `KRW-C${i}`);
const series = vals => vals.map((v, i) => ev(coins[i], T0 + i * 3 * 3600e3, v));
const daily = vals => vals.map((v, i) => ev(coins[i], T0 + i * 86400e3, v)); // 🔧 v176 검사: 하루 한 묶음 (관문은 날짜 평균)
const kdOf = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// 🕛 v226.10 한국 낮 12시에 맞춘 기준 시각 (자정 근처에 돌리면 '같은 날 +1시간'이 다음 날이 되어 깨지던 것)
const noonKst = ms => Math.floor((ms + 9 * 3600e3) / 86400e3) * 86400e3 - 9 * 3600e3 + 12 * 3600e3;
const G0 = noonKst(T0);
test('🚦 관문 (🔧 v176 검사): 같은 코인 2시간은 한 묶음 → 날짜 평균 · 날짜 8↑ · 묶음 20↑ · 평균 +0.05% · t ≥ 전체 기준 · 앞뒤 절반 + · 하루 한 번 2번 연속 · 켜진 뒤엔 t < 1 또는 평균 ≤ 0', () => {
  const good = daily(Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.3 : 0.1)));
  const st = newsStats(good), D = newsDays(good);
  assert.equal(st.n, 20); assert.equal(st.mean, 0.2); assert.ok(st.t > 2); assert.equal(st.h1, 0.2); assert.equal(st.h2, 0.2);
  assert.equal(D.B, 20); assert.equal(D.n, 20); assert.ok(D.t >= newsCrit(20));
  const g1 = newsGate(good, null, G0 + 25 * 86400e3);
  assert.equal(g1.on, false, '첫 확인 (1/2)'); assert.equal(g1.up, 1); assert.equal(g1.seen, kdOf(G0 + 25 * 86400e3));
  assert.equal(newsGate(good, gateSave(g1), G0 + 25 * 86400e3 + 3600e3).on, false, '같은 날 다시 봐도 안 셈 (피드 볼 때마다 보던 것)');
  const g2 = newsGate(good, gateSave(g1), G0 + 26 * 86400e3);
  assert.equal(g2.on, true); assert.equal(g2.flip, true); assert.equal(g2.why, 'proof');
  assert.equal(newsGate(good.slice(1), { up: 1, seen: '2000-01-01' }, T0).on, false, '19개는 아직');
  // 같은 날 여러 묶음은 날짜 하나 (하루 안 묶음 20개는 t 가 커도 안 켜짐)
  const oneDay = series(Array.from({ length: 8 }, (_, i) => (i % 2 ? 0.3 : 0.1)));
  assert.ok(newsDays(oneDay).B <= 2); assert.equal(newsGate(oneDay, { up: 1, seen: '2000-01-01' }, T0).on, false);
  // 같은 코인 2시간 칸 → 묶음 평균 하나 · 악재·중립·채점 안 된 기사는 안 셈
  const blk = Math.floor(T0 / 7200e3) * 7200e3;
  const one = newsStats([ev('KRW-A', blk + 60e3, 0.5), ev('KRW-A', blk + 600e3, -0.1), ev('KRW-B', blk, 1, '악재'), ev('KRW-C', blk, 1, '중립'), { ...ev('KRW-D', blk, null), sc: 0 }]);
  assert.equal(one.n, 1); assert.equal(one.mean, 0.2);
  // 앞 절반이 마이너스면 평균·t 가 좋아도 안 켜짐 (최근에만 좋아진 것)
  const late = daily([...Array(10).fill(-0.05), ...Array(10).fill(0.5)]);
  assert.ok(newsDays(late).h1 < 0);
  assert.equal(newsGate(late, { up: 1, seen: '2000-01-01' }, T0).on, false);
  // 평균 +0.05% 밑이면 안 켜짐
  assert.equal(newsGate(daily(Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.05 : 0.03))), { up: 1, seen: '2000-01-01' }, T0).on, false);
  // 히스테리시스: 1 ≤ t < 2 면 켜진 건 그대로 · 꺼진 건 그대로
  const mid = series(Array.from({ length: 20 }, (_, i) => (i % 2 ? -0.1 : 0.2)));
  assert.ok(newsStats(mid).t >= 1 && newsStats(mid).t < 2);
  assert.equal(newsGate(mid, { on: true, at: 5 }, T0).on, true); assert.equal(newsGate(mid, { on: true, at: 5 }, T0).at, 5);
  assert.equal(newsGate(mid, { on: false }, T0).on, false);
  const weak = series(Array.from({ length: 20 }, (_, i) => (i % 2 ? -0.2 : 0.25)));
  const off = newsGate(weak, { on: true, at: 5 }, T0 + 1);
  assert.equal(off.on, false); assert.equal(off.flip, true); assert.equal(off.at, T0 + 1); assert.equal(off.from, T0 + 1, '끈 때부터 새 기사로만 다시 증명');
  assert.equal(newsGate([], { on: true, at: 5 }, T0).on, false, '기록이 없어지면 꺼짐');
});

test('🎯 회의 고르기: 30분 지난 기사 버림 · 60초 간격 · 1시간 3번 · 같은 코인 30분 · 보유·유의·막힌 코인 건너뜀', () => {
  const q = [{ m: 'KRW-OLD', pub: T0 - 31 * 60e3 }, { m: 'KRW-H', pub: T0 }, { m: 'KRW-W', pub: T0 }, { m: 'KRW-B', pub: T0 }, { m: 'KRW-C', pub: T0 }, { m: 'KRW-OK', pub: T0 }];
  const o = { now: T0, held: new Set(['KRW-H']), warn: new Set(['KRW-W']), blockOf: m => (m === 'KRW-B' ? '막힘' : ''), cool: { 'KRW-C': T0 - 10 * 60e3 } };
  const r = newsPick(q, o);
  assert.equal(r.pick.m, 'KRW-OK');
  assert.deepEqual(r.q.map(x => x.m), ['KRW-H', 'KRW-W', 'KRW-B', 'KRW-C'], '막힌 코인은 줄에 남음 · 지난 기사는 버림');
  assert.equal(newsPick(q, { ...o, lastEarly: T0 - 30e3 }).pick, null, '앞당긴 회의 60초 간격');
  assert.equal(newsPick(q, { ...o, meets: [T0 - 1e3, T0 - 2e3, T0 - 3e3] }).pick, null, '1시간 3번');
  assert.equal(newsPick(q, { ...o, meets: [T0 - 3700e3, T0 - 2e3, T0 - 3e3] }).pick.m, 'KRW-OK', '1시간 지난 회의는 안 셈');
  assert.equal(newsPick(q, { ...o, cool: { 'KRW-C': T0 - 31 * 60e3 } }).pick.m, 'KRW-C', '30분 지나면 같은 코인 다시');
});

// ── 엔진
const RSS = items => `<rss><channel>${items.map(([t, ms]) => `<item><title>${t}</title><link>https://x/${encodeURIComponent(t)}</link><pubDate>${new Date(ms).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;
async function engine({ gate = false, held = [], warn = [], keep = false } = {}) {
  warnReset(); // 🚨 v226.15 빗썸 유의 목록 기억은 모듈 하나 (시험끼리 안 섞이게)
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : k === 'log' ? (a, t) => logs.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '1.2.3.4', relayKey: 'k', newsWatch: true });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.upBlock = {}; e.st.lastCycle = 0; e.st.lastEarly = 0;
  if (!keep) { e.st.newsCool = {}; e.st.newsMeets = []; }
  e.st.positions = held.map((m, i) => ({ id: 'p' + i, market: m, name: m, qty: 1, entry: 100, cost: 100, stop: 99, target: 102, openedAt: T0, mode: 'dry', scalp: true }));
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  const calls = { warn: 0, candles: [] };
  e.api = {
    markets: async () => MK, ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 100 })),
    orderbook: async m => { if (calls.obFail) throw new Error('429'); return [].concat(m).map(x => ({ market: x, orderbook_units: [{ ask_price: 100.1, bid_price: 100, ask_size: 1, bid_size: 1 }] })); },
    warnings: async () => { calls.warn++; return warn.map(market => ({ market })); },
    candles: async (m, unit, n, to) => { calls.candles.push([m, unit, to]); return raw(T0, step); },
  };
  let feed = [];
  e.newsFetch = async (url, opt) => { assert.equal(opt.headers['x-relay-key'], 'k'); return { ok: true, status: 200, text: async () => (new URL(url).pathname === '/news/blockmedia' ? RSS(feed) : RSS([])) }; };
  for (const k of ['newsLog', 'newsSeen', 'newsGate']) S.save(k, null);
  if (gate) S.save('newsGate', { on: true, at: T0 - 3600e3 });
  return { e, said, logs, calls, setFeed: f => { feed = f; } };
}

test('👻 그림자(관문 꺼짐): 기록·채점만 · 회의 줄 없음 · 앞당긴 회의 없음 · 기사마다 기찬 한 줄', async () => {
  const { e, said, logs, calls, setFeed } = await engine();
  setFeed([['솔라나 예전 기사', T0 - 5 * 60e3]]);
  assert.equal(await e.newsPoll(T0), 0, '처음엔 본 것으로만');
  setFeed([['솔라나 예전 기사', T0 - 5 * 60e3], ['업비트, 솔라나 원화 마켓 상장', T0 + 60e3], ['리플 5% 급등', T0 + 60e3]]);
  const t1 = T0 + 2 * 60e3;
  assert.equal(await e.newsPoll(t1), 2);
  const log = S.load('newsLog', []);
  assert.deepEqual(log.map(x => [x.m, x.k, x.s]), [['KRW-SOL', 'listing', '호재'], ['KRW-XRP', 'move', '중립']]);
  assert.equal(log[0].px, 100.1, '매도호가'); assert.equal(log[0].a, 1); assert.equal(log[0].sp, 0.1); assert.equal(log[0].at, t1); assert.equal(log[0].pub, T0 + 60e3);
  assert.ok(!e.newsQ?.length, '회의 줄 없음');
  assert.equal(e.upbitEarly(t1), null); assert.equal(e.newsEarly(t1), null);
  assert.equal(said.length, 0, '말풍선 없음');
  const lines = logs.filter(([a, t]) => a === 'NOVA' && /^📰 기록만: /.test(t));
  assert.equal(lines.length, 2); assert.match(lines[0][1], /솔라나 새 소식/);
  assert.equal(await e.newsPoll(t1 + 2 * 60e3), 0, '같은 기사는 다시 안 셈');
  // 채점: 65분 뒤 1분봉 한 번 → 관문은 그대로 (묶음 1개)
  assert.equal(await e.newsScore(t1 + 60 * 60e3), 0, '아직 65분 안 됨');
  const n = await e.newsScore(t1 + 66 * 60e3);
  assert.equal(n, 2);
  assert.deepEqual(calls.candles.map(c => c[2]), [kstTo(t1 + 66 * 60e3), kstTo(t1 + 66 * 60e3)], '봉은 채점 시각까지 (코인마다 한 번)');
  const sc = S.load('newsLog', []);
  assert.ok(sc.every(x => x.sc === 1 && Number.isFinite(x.n30)));
  assert.equal(sc[0].n30, +((101 / 100.1 - 1) * 100 - newsCost(e.cfg, sc[0])).toFixed(3));
  assert.ok(!S.load('newsGate', {}).on, '관문 안 바뀜 (하루 한 번 확인만 남음)');
  // ⚙ 끄면 훑지 않음
  e.cfg.newsWatch = false; e.newsAt = 0;
  let fetched = 0; const f0 = e.newsFetch; e.newsFetch = async (...a) => { fetched++; return f0(...a); };
  await e.newsTick(t1 + 70 * 60e3);
  assert.equal(fetched, 0);
});

test('🎯 켜짐: 새 호재 기사 → 기찬이 바로 회의 요청 (상장 공지 다음 · 업비트 선행 앞) · 같은 코인 30분 · 60초 간격 · 보유·유의 코인 빼고 · 스윙은 기록만', async () => {
  const { e, said, logs, calls, setFeed } = await engine({ gate: true, held: ['KRW-DOGE'], warn: ['KRW-TRX'] });
  await e.newsPoll(T0);
  setFeed([['솔라나, 글로벌 결제사와 파트너십 체결', T0 + 60e3], ['도지코인 신규 상장', T0 + 60e3], ['트론 메인넷 출시', T0 + 60e3], ['에이다 해킹 피해', T0 + 60e3]]);
  const t1 = T0 + 3 * 60e3;
  await e.newsPoll(t1);
  assert.deepEqual(e.newsQ.map(x => x.m), ['KRW-SOL'], '보유(도지)·빗썸 유의(트론)·악재(에이다)는 회의 줄에 안 올림');
  assert.equal(calls.warn, 1);
  assert.ok(logs.some(([a, t]) => a === 'NOVA' && /솔라나 새 호재 기사/.test(t)));
  // 업비트 상장 공지가 먼저
  e.upListings = [{ market: 'KRW-ETH', name: '이더리움', title: '업비트 이더리움 원화 마켓', at: t1 }];
  assert.equal(e.upbitEarly(t1).kind, 'listing');
  e.st.lastEarly = t1;
  assert.equal(e.upbitEarly(t1 + 30e3), null, '앞당긴 회의 60초 간격');
  const ev = e.upbitEarly(t1 + 61e3);
  assert.equal(ev.kind, 'news'); assert.equal(ev.who, 'NOVA');
  assert.equal(ev.focus[0].market, 'KRW-SOL'); assert.equal(ev.focus[0].news.title, '솔라나, 글로벌 결제사와 파트너십 체결'); assert.equal(ev.focus[0].news.kind, 'partner');
  assert.equal(ev.text, '📰 솔라나 새 소식: "솔라나, 글로벌 결제사와 파트너십 체결" (3분 전). 바로 회의합니다.');
  // 회의 때 기찬이 그 기사를 꼭 봄 (meetCtx → newsFocus)
  e.focus = ev.focus;
  const ctx = e.meetCtx({ picks: [] }, e.ph());
  assert.deepEqual(ctx.newsFocus, ev.focus);
  e.focus = [];
  assert.equal(e.meetCtx({ picks: [] }, e.ph()).newsFocus, undefined);
  // 같은 코인 30분에 한 번
  e.st.lastEarly = t1 + 61e3;
  setFeed([['솔라나 또 다른 제휴 소식', t1 + 60e3]]);
  await e.newsPoll(t1 + 2 * 60e3);
  assert.equal(e.newsEarly(t1 + 4 * 60e3), null);
  assert.equal(e.newsQ.length, 1, '쿨다운 코인은 줄에 남음');
  // 업비트 유의·막힌 코인 · 1시간 3번
  assert.equal(S.state().newsCool['KRW-SOL'], t1 + 61e3, '쿨다운은 보유 기록에 저장'); assert.deepEqual(S.state().newsMeets, [t1 + 61e3]);
  e.st.newsCool = {}; e.st.upBlock = { 'KRW-SOL': t1 + 3600e3 };
  assert.equal(e.newsEarly(t1 + 5 * 60e3), null, '막힌 코인');
  e.st.upBlock = {}; e.st.newsMeets = [t1, t1 + 1, t1 + 2];
  assert.equal(e.newsEarly(t1 + 5 * 60e3), null, '1시간 3번');
  e.st.newsMeets = [];
  assert.equal(e.newsEarly(t1 + 5 * 60e3).focus[0].market, 'KRW-SOL');
  // 관문이 꺼지면 줄을 비움
  e.newsQ = [{ m: 'KRW-XRP', t: 'x', k: 'listing', pub: t1 + 5 * 60e3 }];
  S.save('newsGate', { on: false, at: t1 });
  assert.equal(e.newsEarly(t1 + 6 * 60e3), null); assert.equal(e.newsQ.length, 0);
  // 스윙은 회의 줄 없이 기록만
  S.save('newsGate', { on: true, at: t1 }); e.cfg.style = 'swing';
  setFeed([['리플, 거래 지원 신규 상장', t1 + 7 * 60e3]]);
  await e.newsPoll(t1 + 8 * 60e3);
  assert.equal(e.newsQ.length, 0); assert.equal(e.newsEarly(t1 + 8 * 60e3), null);
  assert.ok(!said.some(([, t]) => /회의합니다/.test(t)), '회의 요청은 upbitEarly 가 돌려줄 뿐 직접 사지 않음');
  assert.equal(J.ENTRY_LABEL.news, '📰 뉴스 신호', '매수 유형으로 따로 셈');
});

test('🚨 보유 코인 악재 기사: 기찬 알림 한 번 + 기록 (자동 매도·매도 회의 없음)', async () => {
  const { e, said, setFeed } = await engine({ held: ['KRW-SOL'] });
  const closed = [];
  e.close = async (...a) => closed.push(a); e.sellMeeting = async (...a) => closed.push(a); e.askSell = (...a) => closed.push(a);
  await e.newsPoll(T0);
  setFeed([['솔라나 해킹으로 출금 중단', T0 + 60e3]]);
  await e.newsPoll(T0 + 2 * 60e3);
  assert.equal(said.length, 1); assert.equal(said[0][0], 'NOVA'); assert.match(said[0][1], /^🚨 보유 중인 솔라나 악재 기사: "솔라나 해킹으로 출금 중단"/);
  assert.deepEqual(closed, []);
  const log = S.load('newsLog', []);
  assert.equal(log.length, 1); assert.equal(log[0].held, 1); assert.equal(log[0].s, '악재');
  await e.newsPoll(T0 + 4 * 60e3);
  assert.equal(said.length, 1, '같은 기사는 한 번만');
});

test('💾 앱을 다시 켜도: 같은 코인 30분 · 1시간 3번은 보유 기록에서 이어짐', async () => {
  const { e } = await engine({ gate: true });
  const q = (m, at) => [{ m, t: `${m} 파트너십`, k: 'partner', pub: at }];
  for (const [i, m] of ['KRW-SOL', 'KRW-XRP', 'KRW-ADA'].entries()) { e.newsQ = q(m, T0 + i * 60e3); assert.equal(e.newsEarly(T0 + (i + 1) * 60e3).focus[0].market, m); }
  // 앱이 꺼졌다 켜짐: 새 엔진은 저장된 보유 기록을 읽음 (메모리 값 없음)
  const { e: e2 } = await engine({ gate: true, keep: true });
  e2.newsQ = q('KRW-DOGE', T0 + 4 * 60e3);
  assert.equal(e2.newsEarly(T0 + 5 * 60e3), null, '1시간 3번 (다시 켜도)');
  e2.st.newsMeets = e2.st.newsMeets.slice(1);
  e2.newsQ = q('KRW-SOL', T0 + 4 * 60e3);
  assert.equal(e2.newsEarly(T0 + 5 * 60e3), null, '같은 코인 30분 (다시 켜도)');
  assert.equal(e2.newsQ.length, 1, '쿨다운 코인은 줄에 남음');
  e2.newsQ = q('KRW-DOGE', T0 + 4 * 60e3);
  assert.equal(e2.newsEarly(T0 + 5 * 60e3).focus[0].market, 'KRW-DOGE');
  // 지난 것은 정리돼 저장 (30분 지난 쿨다운 · 1시간 지난 회의)
  e2.newsQ = q('KRW-TRX', T0 + 70 * 60e3);
  e2.newsEarly(T0 + 70 * 60e3);
  assert.deepEqual(Object.keys(S.state().newsCool), ['KRW-TRX']); assert.deepEqual(S.state().newsMeets, [T0 + 70 * 60e3]);
});

test('📱 폰이 멈췄다 깨어나면: 가격 받은 시각으로 기록 · 그때 기준 30분 지난 기사는 버림 · 호가 못 받으면 체결가 + 참고 호가 차이로 채점', async () => {
  const { e, calls, setFeed } = await engine();
  await e.newsPoll(T0);
  // 3시간 멈춤: 피드 받기 시작 → 가격 받은 때 사이가 3시간
  let tick = 0; e.newsClock = () => (tick++ ? T0 + 3 * 3600e3 : T0);
  setFeed([['업비트, 솔라나 원화 마켓 상장', T0 + 60e3]]);
  assert.equal(await e.newsPoll(T0 + 2 * 60e3), 0);
  assert.ok(!S.load('newsLog', null)?.length, '기록 시각과 가격이 다른 순간이면 버림');
  e.newsClock = null;
  assert.equal(await e.newsPoll(T0 + 4 * 60e3), 0, '본 기사로는 남음 (다시 안 셈)');
  // 2분 늦음: 아직 30분 안이면 가격 받은 시각으로 기록
  tick = 0; e.newsClock = () => (tick++ ? 1e6 + 2 * 60e3 : 1e6);
  setFeed([['리플 메인넷 출시', T0 + 5 * 60e3]]);
  assert.equal(await e.newsPoll(T0 + 6 * 60e3), 1);
  assert.equal(S.load('newsLog', [])[0].at, T0 + 8 * 60e3);
  e.newsClock = null;
  // 호가를 못 받음 → 체결가 · sp 없음 → 채점 때 그 코인 앞선 호가 차이(0.3%)를 양쪽 다 뺌 (⚙ ghostCost)
  calls.obFail = true;
  setFeed([['솔라나 메인넷 업그레이드', T0 + 9 * 60e3]]);
  assert.equal(await e.newsPoll(T0 + 10 * 60e3), 1);
  const lg = S.load('newsLog', []), x = lg.at(-1);
  assert.equal(x.px, 100); assert.equal(x.a, undefined); assert.equal(x.sp, undefined);
  S.save('newsLog', [{ m: 'KRW-SOL', at: T0 - 3 * 3600e3, sp: 0.3, sc: 1, s: '중립' }, { ...x, at: T0 }]);
  await e.newsScore(T0 + 66 * 60e3);
  const y = S.load('newsLog', [])[1];
  assert.equal(y.n30, +(1 - J.roundTrip(e.cfg, 'KRW-SOL', 0.3)).toFixed(3));
  // 늦게 채점해도 봉은 기사 뒤 125분까지만
  calls.candles.length = 0;
  S.save('newsLog', [{ m: 'KRW-XRP', at: T0, px: 100, a: 1, sp: 0.1, s: '호재' }]);
  await e.newsScore(T0 + 5 * 3600e3);
  assert.deepEqual(calls.candles.map(c => c[2]), [kstTo(T0 + 125 * 60e3)]);
});

test('📈 채점으로 관문이 켜지면 기찬이 알림 · 꺼지면 줄 비움', async () => {
  const { e, said } = await engine();
  S.save('newsLog', daily(Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.3 : 0.1))));
  const t1 = T0 + 25 * 86400e3, t2 = t1 + 86400e3;
  await e.newsScore(t1);
  assert.equal(S.load('newsGate', {}).on, false); assert.equal(S.load('newsGate', {}).up, 1, '하루 한 번 · 1/2');
  await e.newsScore(t2);
  assert.equal(S.load('newsGate', {}).on, true); assert.equal(S.load('newsGate', {}).at, t2);
  assert.match(said.at(-1)[1], /증명됐어요/);
  e.newsQ = [{ m: 'KRW-SOL', pub: T0 }];
  S.save('newsLog', series(Array.from({ length: 20 }, (_, i) => (i % 2 ? -0.3 : 0.1))));
  await e.newsScore(t2 + 3600e3);
  assert.equal(S.load('newsGate', {}).on, false); assert.match(said.at(-1)[1], /다시 기록만/); assert.equal(e.newsQ.length, 0);
  assert.equal(S.load('newsGate', {}).from, t2 + 3600e3, '끈 때를 저장');
  // 가격 모르는 기사 · 16시간 넘은 기사는 채점 없이 끝 (봉 안 받음)
  const { e: e2, calls } = await engine();
  S.save('newsLog', [{ m: 'KRW-SOL', at: T0, px: null, s: '호재' }, { m: 'KRW-XRP', at: T0, px: 100, s: '호재' }]);
  await e2.newsScore(T0 + 17 * 3600e3);
  assert.equal(calls.candles.length, 0);
  assert.deepEqual(S.load('newsLog', []).map(x => [x.sc, x.x]), [[1, undefined], [1, 1]]);
});

test('🗞 기찬 회의: 신호 기사를 그 코인 기사로 맨 앞에 넣어 AI 에게 보여 줌', async () => {
  const f = [{ id: articleId('다른 기사'), title: '다른 기사', at: T0, market: '' }, { id: articleId('솔라나 파트너십'), title: '솔라나 파트너십', at: T0, market: '' }];
  const w = withFocus(f, [{ market: 'KRW-SOL', news: { title: '솔라나 파트너십', pub: T0 } }]);
  assert.deepEqual(w.map(a => [a.title, a.market]), [['솔라나 파트너십', 'KRW-SOL'], ['다른 기사', '']]);
  const n = withFocus([], [{ market: 'KRW-SOL', news: { title: '피드에 없는 기사', pub: T0, src: '블록미디어' } }]);
  assert.equal(n[0].source, '블록미디어'); assert.equal(n[0].at, T0); assert.equal(n[0].market, 'KRW-SOL');
  const asks = [];
  const llm = { ask: async o => { asks.push(o); return { json: { summary: 's', mood: '', tags: [], items: [] } }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, relayIP: '1.2.3.4', relayKey: 'k' };
  const ctx = { cfg, today: '2026-12-20', snap: { picks: [{ market: 'KRW-SOL', name: '솔라나', ticker: { price: 1 } }], market: {} }, day: {}, newsCache: null, saveNews: () => {}, weights: {}, agentLessons: () => [],
    newsFetch: async () => ({ ok: true, status: 200, text: async () => RSS([]) }), newsFocus: [{ market: 'KRW-SOL', name: '솔라나', news: { title: '솔라나, 결제사와 파트너십', pub: Date.now() - 60e3 } }] };
  await nova(llm, ctx);
  assert.equal(asks.length, 1, '피드에 기사가 없어도 신호 기사로 AI 판단');
  assert.match(asks[0].user, /솔라나, 결제사와 파트너십/); assert.match(asks[0].user, /KRW-SOL/);
});

test('🖼 카드: 기록만/켜짐/꺼짐 · 묶음 · 평균 · t · 앞뒤 절반 · 최근 10건 (제목 이스케이프)', () => {
  const log = [...series(Array.from({ length: 12 }, () => 0.2)), { m: 'KRW-SOL', at: T0, s: '악재', k: 'bad', t: '<b>솔라나</b> 해킹', held: 1 }];
  const h = newsCard({ log, gate: {}, cfg: {}, names: { 'KRW-SOL': '솔라나' }, now: T0 });
  assert.match(h, /기록만 \(그림자\)/); assert.match(h, /12개/); assert.match(h, /\+0\.2%/); assert.match(h, /둘 다 \+/);
  assert.equal((h.match(/<tr><td>/g) || []).length, 10, '최근 10건');
  assert.match(h, /&lt;b&gt;솔라나&lt;\/b&gt; 해킹/); assert.ok(!h.includes('<b>솔라나'));
  assert.match(h, /솔라나 \(보유\)/); assert.match(h, /채점 전/); assert.match(h, /🔴 악재/);
  const on = newsCard({ log: series(Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.3 : 0.1))), gate: { on: true, at: T0 }, cfg: {}, now: T0 });
  assert.match(on, /✓ 켜짐 \(/);
  assert.match(newsCard({ log: [], gate: {}, cfg: { newsWatch: false } }), /꺼짐 \(⚙\)/);
  assert.match(newsCard({ log: [], gate: {}, cfg: {} }), /아직 기록된 새 기사가 없습니다/);
});

test('⚙ 설정 · 화면 · 저장 · 서비스 워커 연결', () => {
  const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
  assert.equal(S.DEFAULT_SETTINGS.newsWatch, true);
  const html = read('index.html'), main = read('js/main.js'), sw = read('sw.js');
  assert.match(html, /<select name="newsWatch"><option value="true">켬[^<]*<\/option><option value="false">끔/);
  assert.match(html, /📰 뉴스 신호 \(먼저 기록만 → 증명되면 바로 회의\)/);
  assert.match(html, /<div id="newscard"><\/div>/);
  assert.match(main, /^ {2}f\.elements\.newsWatch\.value = String\(c\.newsWatch !== false\);/m, '불러오기는 따로 한 줄');
  assert.match(main, /^ {2}c\.newsWatch = f\.elements\.newsWatch\.value !== 'false';/m, '저장도 따로 한 줄');
  assert.ok(!/for \(const k of \[[^\]]*'newsWatch'/.test(main), '긴 공용 줄에 안 붙임');
  assert.match(main, /renderNews\(\);/);
  assert.ok(sw.includes("'js/newswatch.js'"));
  assert.ok(S.SHRINK_FLOOR.newsLog > 0, '꽉 차면 줄이는 학습 기록');
  // 설정 저장·불러오기 흉내
  const form = { elements: { newsWatch: { value: '' } } };
  new Function('f', 'c', 'f.elements.newsWatch.value = String(c.newsWatch !== false);')(form, {});
  assert.equal(form.elements.newsWatch.value, 'true');
  const c = {}; form.elements.newsWatch.value = 'false';
  new Function('f', 'c', "c.newsWatch = f.elements.newsWatch.value !== 'false';")(form, c);
  assert.equal(c.newsWatch, false);
});
