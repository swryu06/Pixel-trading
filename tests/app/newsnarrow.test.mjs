// 🚫/⚠ v228 뉴스로 막는 매수 좁히기: 그 코인 자체 큰 사고만 막음 (큰 악재 (막음)) · 나머지 나쁜 뉴스는 경고만 (막지 않음 · 토론·다인·리스크 팀·승우가 봄)
//  보유 코인 악재 알림은 그대로 (classify · newswatch 🚨 줄)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const SEV = await import('../../app/js/newssev.js');
const U = await import('../../app/js/setups.js');
const NW = await import('../../app/js/newswatch.js');
const CL = await import('../../app/js/codelane.js');
const CN = await import('../../app/js/cncard.js');
const WN = await import('../../app/js/whynot.js');
const FN = await import('../../app/js/funnel.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const XRP = '[크립토 인앤아웃] XRP 8180만 달러로 유출 1위…';
const BLOCK = ['개인키 유출', 'ABC 상폐 위기', 'ABC 상장폐지 결정', 'ABC 거래 일시 중지', '거래 유의 지정', '빗썸, ABC 입출금 중단', '업비트 ABC 입출금 일시 중지', 'ABC 해킹 피해', 'ABC 소송 제기', 'SEC, ABC 재단 기소', 'ABC 투자유의 종목 지정', 'ABC 러그풀 의혹', 'ABC 대표 구속', 'ABC 메인넷 중단', 'ABC 대규모 토큰 언락'];
const BLOCK_EN = ['ABC exploited for $10M', 'ABC hacked', 'Binance to delist ABC', 'Upbit suspends ABC withdrawals', 'ABC deposits suspended', 'SEC lawsuit against ABC', 'ABC founder arrested', 'ABC mainnet halted', 'ABC funds stolen'];
const WARN = [XRP, 'ETF 자금 유출 지속', 'XRP 10% 급락', '비트코인 하락에 알트 약세', 'ABC 고래 대량 매도', 'ABC 시장 조사', '거래 정지 해제', 'ABC hackathon 우승', '투자 유의 종목 지정 해제', 'XRP price drops 8%', 'ABC outflows lead weekly fund flows', 'ABC 조사 착수설', '고소득층 ABC 매수'];

test('🚫 newsSevere: 해킹·상폐·입출금 중단·소송·유의 (한글·영어) = 막음 · 돈 흐름 유출·가격 하락·시장 악재 = 아님', () => {
  for (const t of [...BLOCK, ...BLOCK_EN]) assert.equal(SEV.newsSevere(t), true, t);
  for (const t of WARN) assert.equal(SEV.newsSevere(t), false, t);
});

test('⚠ 오늘 XRP: 유출 1위 기사 → 큰 악재 아님 (hardVeto "") · 뉴스 경고 (막지 않음)', () => {
  const n = { news: [{ market: 'KRW-XRP', title: XRP, summary: '', sentiment: '악재' }] };
  assert.equal(U.hardVeto('KRW-XRP', n, '엑스알피'), '');
  const w = U.newsWarn('KRW-XRP', n, '엑스알피');
  assert.match(w, /^뉴스 경고: /); assert.doesNotMatch(w, /큰 악재|🚫/);
  // 호재·다른 코인 기사는 경고 아님
  assert.equal(U.newsWarn('KRW-XRP', { news: [{ market: 'KRW-XRP', title: 'XRP 상장', sentiment: '호재' }] }, '엑스알피'), '');
  assert.equal(U.newsWarn('KRW-XRP', { news: [{ market: 'KRW-SOL', title: '솔라나 10% 급락', sentiment: '악재' }] }, '엑스알피'), '');
  // 기찬 점수 -1.5 이하 · 큰 악재 아니면 경고
  assert.match(U.newsWarn('KRW-XRP', { items: [{ market: 'KRW-XRP', score: -2, view: '돈이 빠지는 중', evidence: [] }] }), /^기찬 경고: /);
  assert.equal(U.hardVeto('KRW-XRP', { items: [{ market: 'KRW-XRP', score: -2, view: '돈이 빠지는 중', evidence: [] }] }), '');
});

test('🚫 hardVeto: 해킹·상장폐지·입출금 중단·소송·영어 → 큰 악재 뉴스 (막음)', () => {
  const n = t => ({ news: [{ market: 'KRW-ABC', title: t, summary: '', sentiment: '악재' }] });
  for (const t of ['ABC 해킹 피해', 'ABC 상장폐지 결정', '빗썸, ABC 입출금 중단', 'ABC 소송 제기', 'Upbit suspends ABC withdrawals', 'ABC hacked']) assert.match(U.hardVeto('KRW-ABC', n(t)), /^큰 악재 뉴스 \(막음\): /, t);
  assert.match(U.hardVeto('KRW-ABC', { items: [{ market: 'KRW-ABC', score: -2, view: '해킹 우려', evidence: [] }] }), /^기찬 큰 악재 \(막음\): /);
  // 정기 점검 입출금 중단은 그대로 알림만
  const al = []; assert.equal(U.hardVeto('KRW-SOL', { news: [{ title: '솔라나 정기 점검 12월 3일 10시 입출금 중단', sentiment: '악재' }] }, '솔라나', {}, al), ''); assert.equal(al.length, 1);
  assert.equal(U.newsWarn('KRW-SOL', { news: [{ title: '솔라나 정기 점검 12월 3일 10시 입출금 중단', sentiment: '악재' }] }, '솔라나', {}), '', '알림만인 정기 점검은 경고도 아님');
});

test('📐 코드 길 clBad: 기록의 경고 기사는 안 막음 · 큰 악재(sev block · 예전 줄은 제목으로)는 막음 · clWarn 은 기록용', () => {
  const T0 = Date.now(), at = T0 - 3600e3;
  assert.equal(CL.clBad('KRW-XRP', '엑스알피', null, [{ m: 'KRW-XRP', k: 'bad', s: '악재', t: 'XRP 8180만 달러로 유출 1위', sev: 'warn', at }], T0), '');
  assert.equal(CL.clBad('KRW-XRP', '엑스알피', null, [{ m: 'KRW-XRP', k: 'bad', s: '악재', t: 'XRP 8180만 달러로 유출 1위', at }], T0), '', '예전 줄도 제목으로');
  assert.match(CL.clBad('KRW-A', '에이', null, [{ m: 'KRW-A', k: 'bad', s: '악재', t: '해킹 사고', at }], T0), /^큰 악재 \(막음\) · 악재 기사: 해킹 사고/);
  assert.match(CL.clBad('KRW-A', '에이', null, [{ m: 'KRW-A', k: 'bad', s: '악재', t: '무슨 일', sev: 'block', at }], T0), /큰 악재 \(막음\)/);
  assert.match(CL.clWarn('KRW-XRP', '엑스알피', null, [{ m: 'KRW-XRP', k: 'bad', s: '악재', t: 'XRP 유출 1위', sev: 'warn', at }], T0), /^뉴스 경고: /);
  // 차트 신호 코드 매수도 같은 규칙
  assert.match(read('app/js/chartsig.js'), /e\.s === '악재' && nlSevere\(e\)/);
});

test('📰 pickNew: 악재 기사에 sev (제목 전체로) · 🚨 보유 코인 악재 알림은 그대로 (classify 는 여전히 악재)', () => {
  const now = Date.parse('2026-12-25T10:00:00Z'), seen = { at: now - 3600e3, ids: [] };
  const arts = [{ title: XRP, at: now - 60e3 }, { title: '에이 거래소 해킹으로 출금 중단', at: now - 60e3 }, { title: '에이 메인넷 출시', at: now - 60e3 }];
  const match = t => (/XRP/.test(t) ? ['KRW-XRP'] : ['KRW-A']);
  const { evs } = NW.pickNew(arts, seen, match, now);
  assert.equal(evs.find(e => e.m === 'KRW-XRP').sev, 'warn');
  assert.equal(evs.find(e => /해킹/.test(e.t)).sev, 'block');
  assert.equal(evs.find(e => /출시/.test(e.t)).sev, undefined);
  // 보유 코인 알림: classify 그대로 → 유출 1위도 악재 기사로 알림 (막지 않는 경고와 상관없음)
  assert.equal(NW.classify('XRP 유출 1위').s, '악재');
  assert.equal(NW.classify(XRP).s, '악재');
  assert.ok(read('app/js/newswatch.js').includes("if (h && s === '악재') { this.ui.say('NOVA', `🚨 보유 중인 ${name} 악재 기사: \"${v.t}\". 자동으로 팔지는 않아요. 직접 확인해 주세요.`); this.ui.alert?.(); continue; }"), '🚨 보유 코인 알림 그대로');
});

test('🤝 합의 카드: 경고 줄은 분석에서 안 멈춤 · ⚠ 뉴스 경고 (막지 않음) 표시 / 큰 악재는 🔍 분석에서 멈춤 · 🚫 큰 악재 (막음)', () => {
  const cns = new Map([['KRW-XRP', { ev: 0.3, k: 5, n: 7, g: [0.1, 0.1, 0.1, 0, 0, 0, 0] }], ['KRW-ABC', { ev: 0.3, k: 5, n: 7, g: [0.1, 0.1, 0.1, 0, 0, 0, 0] }]]);
  const board = [{ market: 'KRW-XRP', name: '엑스알피', total: 2, nw: `뉴스 경고: ${XRP.slice(0, 40)}` }, { market: 'KRW-ABC', name: '에이비씨', total: 2, hv: '큰 악재 뉴스 (막음): ABC 해킹 피해' }];
  const notes = { 'KRW-ABC': '🚫 큰 악재 뉴스 (막음): ABC 해킹 피해 · 사지 않음' };
  const d = CN.cnRows(board, cns, { notes, res: [{ m: 'KRW-XRP', o: 'H', st: 4, w: '승우 관망' }] });
  const rx = d.rows.find(r => r.m === 'KRW-XRP'), ra = d.rows.find(r => r.m === 'KRW-ABC');
  assert.match(rx.nw, /^뉴스 경고: /); assert.equal(ra.nw, undefined);
  assert.doesNotMatch(WN.whyText(rx), /분석에서 멈춤/);
  assert.match(WN.whyText(ra), /^🔍 분석에서 멈춤 · 🚫 큰 악재 뉴스 \(막음\): ABC 해킹 피해/);
  const html = CN.cnCardHtml(d);
  assert.match(html, /cn-nw">⚠ 뉴스 경고 \(막지 않음\): \[크립토 인앤아웃\] XRP/);
  assert.equal((html.match(/cn-nw/g) || []).length, 1, '큰 악재 줄엔 경고 없음');
  assert.equal(CN.cnClean(JSON.parse(JSON.stringify(d))).rows.find(r => r.m === 'KRW-XRP').nw, rx.nw, '저장 후에도');
  // 깔때기: 경고 글은 큰 악재로 안 셈
  assert.notDeepEqual(FN.noteWhy(CN.cnNwText(rx)), ['setup', '🚫 큰 악재']);
  assert.deepEqual(FN.noteWhy(notes['KRW-ABC']), ['setup', '🚫 큰 악재']);
});

test('🗣 회의: 경고는 토론·리스크 팀·승우 글로 (dataText) · 기록 nwarn · 크기 안 줄임', () => {
  const a = read('app/js/agents.js'), e = read('app/js/engine.js');
  assert.match(a, /const nwL = top\.nw \? `\\n⚠ 뉴스 경고 \(막지 않음\): /);
  assert.ok(a.includes('${lessonsText(lessons)}${nwL}`'), 'dataText 끝 (토론·도현·리스크 팀·승우)');
  assert.ok(a.includes("io.say('NOVA', `⚠ 뉴스 경고 (막지 않음): "));
  assert.ok(a.includes("io.say('NOVA', `🚫 큰 악재 (막음): "));
  assert.ok(e.includes('...(b.hv ? { hv: 1 } : {}), ...(b.nw ? { nwarn: 1 } : {}),'), 'TEAM 기록');
  assert.doesNotMatch(a, /b\.nw[^\n]*(size|krw)\s*\*=/, '크기 안 줄임');
});

test('🚫 큰 악재 말 바꿈 (한글 변형·영어 변형) = 막음 · 정기 점검·끝난 소송·돈 흐름 = 막지 않음', () => {
  const blk = ['ABC 입출금 서비스 일시 중단', 'ABC 입·출금 중단', 'ABC 입출금이 중단됐다', 'ABC 출금 막혀', 'ABC 유의 지정', '업비트, ABC 투자주의 종목 지정', 'ABC 주의 종목', 'ABC 거래유의종목 지정',
    'ABC 해커 공격', 'ABC 익스플로잇 피해', 'ABC 브릿지 털려', 'ABC 지갑에서 300억 유출', 'ABC 부정 출금', 'ABC 디리스팅', 'ABC 거래지원종료', 'ABC 원화마켓 거래 지원 종료',
    'ABC security breach', 'Upbit suspends ABC trading', 'ABC trading halted', 'ABC 51% attack', 'SEC charges ABC founder', 'ABC withdrawals temporarily suspended', 'ABC unlocks 50M tokens'];
  for (const t of blk) assert.equal(SEV.newsSevere(t), true, t);
  const ok = ['ABC 네트워크 업그레이드로 12월 26일 입출금 서비스 일시 중단', 'ABC 12월 26일 정기 점검으로 입출금 일시 중단', 'ABC 소송 승소', 'SEC 소송 취하', 'ABC 주의 종목 지정 해제',
    'ABC 거래소 대량 유출', 'ABC unlocks new feature'];
  for (const t of ok) assert.equal(SEV.newsSevere(t), false, t);
  // 정기 점검은 hardVeto 도 알림만 (newsSevere 와 같은 규칙)
  const al = [];
  assert.equal(U.hardVeto('KRW-ABC', { news: [{ market: 'KRW-ABC', title: ok[0], sentiment: '악재' }] }, '', {}, al), '');
  assert.equal(al.length, 1);
  assert.match(U.hardVeto('KRW-ABC', { news: [{ market: 'KRW-ABC', title: 'ABC 입출금 서비스 일시 중단', sentiment: '악재' }] }, '', {}), /큰 악재 뉴스 \(막음\)/);
});

test('⚠ 차트 단타가 아니면 큰 악재를 "큰 사고 아님" 경고로 알리지 않음 (agents)', () => {
  const src = read('app/js/agents.js');
  assert.match(src, /if \(!suO\) \{ let sv = ''; try \{ sv = hardVeto\(b\.market, n, b\.name\); \} catch \{ sv = ''; \} if \(sv\) continue; \}/);
});
