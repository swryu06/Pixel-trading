// 🗂 v228.18 회의 기록 줄: 회의 머리 줄 #N · 후보 줄 · 📝 다인 계획 줄(결정·확신·가격 원) · 멈춘 이유(다인 계획) · 접힌 줄 펼침 한 번만
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const M = await import('../../app/js/meetlog.js');
const N = await import('../../app/js/names.js');
const H = await import('../../app/js/srvhost.js');
const { Hub } = await import('../../server/stream.mjs');
const { consoleSince } = await import('../../server/lib.mjs');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── 순수 함수 ──
test('🗂 회의 번호: KST 하루마다 1부터 · 저장 meetDayNo · 머리 줄 · 🤖 다 걸리면 짧은 한 줄', () => {
  mem.clear();
  const t0 = Date.parse('2026-12-25T14:59:00Z'); // KST 23:59
  assert.equal(M.meetNoNext(t0), 1); assert.equal(M.meetNoNext(t0 + 1e3), 2); assert.equal(M.meetNoNow(t0), 2);
  assert.equal(M.meetNoNext(t0 + 120e3), 1, 'KST 자정 넘으면 1부터'); assert.deepEqual(S.load('meetDayNo', null), { d: '2026-12-26', n: 1 });
  const cs = [{ name: '헤데라', total: 1.2 }, { name: '엑스알피[리플]', total: 0.91 }];
  assert.equal(M.meetHead(3, cs), '🗂 오늘 회의 #3 시작 · 후보 2개 (헤데라 → 엑스알피[리플])');
  assert.equal(M.meetHead(3, [...cs, ...cs, ...cs], { top: 3 }), '🗂 오늘 회의 #3 시작 · 후보 6개 (최대 3개 심사) (헤데라 → 엑스알피[리플] → 헤데라 → 엑스알피[리플] → 헤데라 …)');
  assert.equal(M.meetHead(4, cs, { lc: 2 }), '🗂 오늘 회의 #4 · 후보 2개 모두 🤖 코드 점수 낮음 → 토론 없이 관망 (AI 0원)');
  assert.equal(M.candHead(1, 2, cs[0]), '▶ 후보 1/2 헤데라 (점수 1.2)');
  for (const t of [M.meetHead(3, cs), M.candHead(2, 2, cs[1])]) assert.ok(!/\n/.test(t) && t.length < 150, '한 줄');
});

test('📝 멈춘 이유: 다인 계획(새 길)이면 "다인 계획에서 관망/대기로" · 예전 도현 길만 "도현 판정" · 나머지 그대로', () => {
  assert.equal(M.stopWhy({ reason: 'zen', decision: 'HOLD', zen: { dain: 1, verdict: 'HOLD' } }), '📝 다인 계획에서 관망으로 멈췄');
  assert.equal(M.stopWhy({ reason: 'zen', decision: 'HOLD', zen: { dain: 1, wait: 1, verdict: 'HOLD' } }), '📝 다인 계획에서 🪝 대기로 멈췄');
  assert.equal(M.stopWhy({ reason: 'zen', decision: 'HOLD', zen: { zo: 1, verdict: 'HOLD' } }), '📝 다인 계획 없이 멈췄');
  assert.equal(M.stopWhy({ reason: 'zen', decision: 'HOLD', zen: { verdict: 'HOLD' } }), '다인 판정에서 멈췄');
  assert.equal(M.stopWhy({ reason: 'lowcut' }), M.STOP_TXT.lowcut); assert.equal(M.stopWhy({ reason: 'ace' }), '승우 최종 판정에서 멈췄'); assert.equal(M.stopWhy(null), '통과하지 못했'); assert.equal(M.stopWhy({ reason: 'zz' }), '통과하지 못했');
  assert.doesNotMatch(read('app/js/agents.js'), /STOP_WHY\[/, 'agents 는 stopWhy 만 씀');
  assert.match(A.verdictLine({ reason: 'insp', cf: 1, zo: { ia: 'N' }, ip: {} }, {}), /표본 감사 회의 \(기록만 · 안 삼\): 다인 —$/, '새 길 표본 감사 줄에 도현 없음');
});

test('📝 다인 계획 줄: 결정·확신·진입/현재가·손절 원(−%)·목표 원(+%)·크기가 맨 앞 문장 → 접혀도 다 보임 · 코드 계획 줄도 원', () => {
  const d = { decision: 'HOLD', sp: 2, tp: 4.5, size: 0.5, plan: { stop_price: 98, target_price: 104.5 } };
  const long = '헤데라는 거래대금이 줄고 바로 위 저항이 가까워 지금 사기엔 이릅니다. 체결이 매수 쪽으로 돌고 저항을 넘으면 다시 봅니다. '.repeat(2);
  const t = M.planLine('헤데라', d, { verdict: 'HOLD', conviction: 42, summary: long }, 100);
  assert.match(t, /^📝 헤데라 다인 계획: 관망 · 확신 42% · 진입 100원 · 손절 98원\(−2%\) · 목표 104\.5원\(\+4\.5%\) · 크기 ×0\.5\. 헤데라는/);
  const sh = N.shortLine(t); assert.ok(sh, '길면 접힘');
  for (const k of ['다인 계획: 관망', '확신 42%', '진입 100원', '손절 98원(−2%)', '목표 104.5원(+4.5%)', '×0.5']) assert.ok(sh.includes(k), `접힌 줄에 ${k}: ${sh}`);
  const w = M.planLine('엑스알피[리플]', { decision: 'WAIT', entry: 3051.2, sp: 1.2, tp: 2.4, size: 0.8, plan: { stop_price: 3014.6, target_price: 3124.4 } }, { verdict: 'HOLD', conviction: 61, wait: 1, summary: '📝 다인 계획: WAIT' }, 3070);
  assert.equal(w, '📝 엑스알피[리플] 다인 계획: 🪝 대기 · 확신 61% · 대기 3,051원 (현재가 3,070원) · 손절 3,015원(−1.2%) · 목표 3,124원(+2.4%) · 크기 ×0.8');
  assert.equal(N.shortLine(w), null, '머리 줄만이면 안 접힘');
  const b = M.planLine('에이', { decision: 'BUY', sp: 1, tp: 2, size: 1, plan: { stop_price: 0.0123, target_price: 0.0128 } }, { verdict: 'BUY', conviction: null, forced: 1 }, 0.01245);
  assert.match(b, /^📝 에이 다인 계획: 매수 \(⚖ 근거 없는 반대라 매수로\) · 확신 — · 진입 0\.01245원 · 손절 0\.0123원/);
  const f = M.planFbLine('헤데라', '⏱ 시간 초과', { stop_price: 98, target_price: 104 }, 100, false);
  assert.equal(f, '📝 헤데라 다인 계획 AI 못 씀 (⏱ 시간 초과) → 코드 계획: 현재가 100원 · 손절 98원(−2%) · 목표 104원(+4%) · 승우가 토론을 직접 봐요');
  assert.match(M.planFbLine('x', 'y', null, 0, true), /현재가 —원 · 손절 —원\(−—%\)/, '숫자 없어도 안 깨짐');
});

// ── 콘솔 접힌 줄 ──
test('🔧 접힌 줄 펼치기: 전체 글은 한 번만 (접힌 첫 문장은 펼치면 숨김 · CSS) · 짧은 줄은 그대로', () => {
  const t = '비트코인 -2.35%라 위축돼 있습니다 [V85]. 그래서 추격 매수는 피하고 짧은 확인 뒤 접근하는 게 안전하다고 보고 점수는 보수적으로 줬습니다 & <끝>.';
  const h = N.foldHtml(t, esc);
  assert.match(h, /^<details class="more"><summary><span class="sh">비트코인 -2\.35%라 위축돼 있습니다\.<\/span> <small class="muted op">＋<\/small><small class="muted cl">－ 접기<\/small><\/summary><span class="full">/);
  assert.equal(h.split(esc(t)).length - 1, 1, '전체 글 한 번');
  assert.equal(h.split('그래서 추격 매수는').length - 1, 1, '뒤 문장도 한 번');
  assert.equal(N.foldHtml('짧은 말 <b>', esc), '짧은 말 &lt;b&gt;');
  const css = read('app/style.css');
  assert.match(css, /\.msg details\.more\[open\] summary \.sh/); assert.match(css, /\.msg details\.more\[open\] summary \.op/); assert.match(css, /\.msg details\.more summary \.cl/);
  const main = read('app/js/main.js');
  assert.match(main, /const txtHtml = text => foldHtml\(text, esc\);/); assert.doesNotMatch(main, /<\/summary>\$\{esc\(text\)\}<\/details>/, '예전 (첫 문장 + 전체) 모양 없음');
});

// ── 다인 계획 줄이 서버 → 폰 콘솔까지 ──
test('☁️ 다인 계획 줄: wrapUi → 서버 스트림(Hub) → 폰 ui.say → 콘솔 거르기·이름·접힌 줄 · 끊긴 동안 기록(/srv/console)에도 그대로', () => {
  const line = M.planLine('헤데라', { decision: 'HOLD', sp: 2, tp: 4.5, size: 0.5, plan: { stop_price: 98, target_price: 104.5 } }, { verdict: 'HOLD', conviction: 42, summary: '가'.repeat(300) + '.' }, 100);
  const page = []; const ui = { say: (w, t) => page.push([w, t]) };
  const sent = []; H.wrapUi(ui, ev => sent.push(JSON.stringify(ev)));
  ui.say('INSP', line);
  assert.deepEqual(page, [['INSP', line]]);
  const hub = new Hub({ now: () => 1000 });
  for (const s of sent) hub.ingest(s);
  const fr = hub.ring.map(r => JSON.parse(r.line)).find(f => f.t === 'ui' && f.d.f === 'say');
  assert.ok(fr, '스트림에 say 가 있음'); assert.deepEqual(fr.d.a, ['INSP', line], '잘리지 않음');
  const [w, t] = fr.d.a;
  assert.equal(N.dispWho(w), 'INSP'); assert.equal(N.nameOf(N.dispWho(w)), '다인');
  for (const f of ['all', 'agent', 'debate']) assert.ok(N.logPassOf(f, w), `${f} 탭에 보임`);
  for (const f of ['all', 'agent', 'debate']) assert.ok(N.logPassOf(f, 'ZEN'), `회의 머리·후보 줄(ZEN → 다인) ${f} 탭`);
  const html = N.foldHtml(N.koNames(t), esc);
  const sh = html.match(/<span class="sh">([^<]*)<\/span>/)[1];
  for (const k of ['다인 계획: 관망', '확신 42%', '손절 98원(−2%)', '목표 104.5원(+4.5%)']) assert.ok(sh.includes(k), `폰 접힌 줄에 ${k}`);
  // 끊긴 동안: 서버 페이지 콘솔 기록 → /srv/console (600자) → 폰 logAt
  const back = consoleSince(JSON.stringify([{ who: 'INSP', text: line, t: 5 }]), 0);
  assert.ok(N.shortLine(back[0].text).includes('확신 42%'));
});

// ── 회의 (가짜 AI) ──
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
const DH = { decision: 'HOLD', confidence: 40, entry: 1000, stop: 980, target: 1045, size: 0.5, risk_codes: ['chasing_top'], risk_evidence: '꼭대기 (T1)', thesis: '비쌈', invalidation: '980 아래', key_evidence: ['T1'], summary: '지금은 비싸서 관망합니다. 눌림을 기다립니다.' };
function fakeLLM(script, picks) {
  const calls = [];
  return {
    calls,
    async ask(q) {
      const { who } = q; calls.push(who);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 2][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else j = { summary: '' };
      q.onCost?.(0.001, {}, who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, aiDailyBudgetKRW: 0, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };

test('🗂 회의: 머리 줄 #N → ▶ 후보 1/2 → 📝 다인 계획 줄(원) → "다인 계획에서 관망으로 멈췄" → ▶ 후보 2/2 · 다음 회의는 #2 · 결정은 그대로', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
  const o = io();
  const r = await A.runResearch(fakeLLM({ INSP: [{ ...DH }, { ...DH, entry: 2000, stop: 1960, target: 2090 }] }, P), ctx(P, { dainAi: true, dainPass: 'off' /* 🏅 v228.180 예전 길 */ }), o); // v228.23 기본은 코드 다인 → 이 시험은 ⚙ 다인 AI 길 (planLine);
  assert.equal(r.decision, 'HOLD');
  const txt = o.said.map(([a, t]) => `${a}: ${t}`);
  const at = re => txt.findIndex(x => re.test(x));
  const head = at(/^ZEN: 🗂 오늘 회의 #1 시작 · 후보 2개 \(에이 → 비비\)$/), c1 = at(/^ZEN: ▶ 후보 1\/2 에이 \(점수 /), p1 = at(/^INSP: 📝 에이 다인 계획: (관망|🪝 대기) · 확신 40% · .*손절 980원\(−2%\) · 목표 1,045원\(\+4\.5%\)/);
  const stop = at(/^ZEN: (1순위 )?에이은\(는\) 📝 다인 계획에서 (관망으로|🪝 대기로) 멈췄습니다/), c2 = at(/^ZEN: ▶ 후보 2\/2 비비 \(점수 /);
  assert.ok(head >= 0 && c1 > head && p1 > c1 && stop > p1 && c2 > stop, txt.join('\n'));
  assert.ok(!txt.some(x => /토론 판정에서 멈췄/.test(x)), '새 길에서 옛 글 없음');
  assert.equal(txt.filter(x => /^ZEN: 🗂/.test(x)).length, 1, '머리 줄 한 번');
  const o2 = io();
  await A.runResearch(fakeLLM({ INSP: [{ ...DH }, { ...DH }] }, P), ctx(P, { dainAi: true, dainPass: 'off' }), o2);
  assert.ok(o2.said.some(([a, t]) => a === 'ZEN' && /^🗂 오늘 회의 #2 시작/.test(t)), '다음 회의 #2');
});

// ── v228.21 고침 (검사 결과) ──
test('🔧 v228.21 대기인데 AI 대기 가격이 범위 밖(entry 없음) → "대기 가격은 코드 대기 작전" (진입 현재가 아님)', () => {
  const d = { decision: 'WAIT', entry: null, sp: 1.5, tp: 3, size: 0.6, plan: { stop_price: 985, target_price: 1030 } };
  const t = M.planLine('헤데라', d, { verdict: 'HOLD', conviction: 55, wait: 1 }, 1000);
  assert.equal(t, '📝 헤데라 다인 계획: 🪝 대기 · 확신 55% · 대기 가격은 코드 대기 작전 (현재가 1,000원) · 손절 985원(−1.5%) · 목표 1,030원(+3%) · 크기 ×0.6');
  assert.doesNotMatch(t, /진입 1,000원/);
});
test('🔧 v228.21 코드 계획 줄: 이유(오류 글)의 ". " 에서 안 끊겨 접힌 줄에도 코드 계획 가격이 보임', () => {
  const why = '오류: Request failed. Retry later! socket hang up?';
  const f = M.planFbLine('헤데라', why, { stop_price: 1234.5, target_price: 1290 }, 1260, false) + ' ' + '다른 설명이 이어집니다. '.repeat(6);
  assert.doesNotMatch(f.split(' → ')[0], /[.!?]/, '이유에 문장 끝 기호 없음');
  const sh = N.shortLine(f); assert.ok(sh, '길면 접힘');
  for (const k of ['다인 계획 AI 못 씀', '현재가 1,260원', '손절 1,235원', '목표 1,290원']) assert.ok(sh.includes(k), `접힌 줄에 ${k}: ${sh}`);
  assert.match(M.planFbLine('x', '', null, 0, true), /AI 못 씀 \(이유 모름\)/);
});
test('🔧 v228.21 150자 접기는 회의 기록 줄만 (📝 BLITZ 계획서 · 📝 회의 순서 같은 예전 📝 줄은 70자)', () => {
  for (const s of ['🗂 오늘 회의 #3 시작', '🗂 오늘 회의 #2 (M-12) · 심사할 후보 없음', '▶ 후보 1/2 헤데라 (점수 1.2)', '📝 헤데라 다인 계획: 관망', '📝 엑스알피[리플] 다인 계획 AI 못 씀 (x)']) assert.ok(N.HEAD_RE.test(s), s);
  for (const s of ['📝 헤데라 계획서: 손절 98', '📝 회의 순서: 토론 → 다인 계획 (확신·손절·목표) → 리스크', '📝 헤데라: 증명된 🛡 리스크 팀 최종 계획', '📝 교훈 후보: x', '▶ 근무 시작']) assert.ok(!N.HEAD_RE.test(s), s);
  const old = '📝 헤데라 계획서: 진입 100원 · 손절 98원 · 목표 104원 · 크기 ×1 · 대기 없음 · 분할 없음 · 시간 손절 40분. (지금 실전 규칙 그대로 · 리스크 팀이 숫자를 고쳐요)';
  assert.ok(old.length > 70 && old.length < 150); assert.ok(N.shortLine(old), '예전 📝 줄은 70자 넘으면 접힘 (예전 그대로)');
});
test('🔧 v228.21 기록 줄 키: 같은 ms·같은 사람 줄도 키가 다름 (펼침 하나가 여럿을 펼치지 않게) · e2e 흐름 검사는 멈춘 이유 줄 제외', () => {
  const main = read('app/js/main.js');
  const m = main.match(/const logKey = (l => \{[^\n]*?\});/); assert.ok(m, 'logKey');
  const esc = s => String(s); const logKey = new Function('esc', `return ${m[1]}`)(esc);
  const t = 1700000000000, ks = ['🗂 오늘 회의 #3 시작 · 후보 2개 (헤데라 → 엑스알피)', '헤데라은(는) 승우 최종 판정에서 멈췄습니다. 다음 후보…', '▶ 후보 2/2 엑스알피 (점수 1.1)'].map(text => logKey({ t, who: 'ZEN', text }));
  assert.equal(new Set(ks).size, 3);
  assert.equal(logKey({ t, who: 'ZEN', text: 'a' }), logKey({ t, who: 'ZEN', text: 'a' }), '같은 줄은 다시 그려도 같은 키');
  const e2e = read('tests/app/e2e.cjs');
  const re = new Function(`return ${e2e.match(/zen: at\('ZEN', (\/[^\n]*?\/)\)/)[1]}`)();
  assert.ok(!re.test('헤데라은(는) 승우 최종 판정에서 멈췄습니다. 다음 후보 엑스알피(점수 1)를 심사합니다.'));
  assert.ok(re.test('도현 판정: 매수 · 확신 70%'));
});

test('🗂 v228.23 다인 코드 계획 줄 (기본 · 0원): 이름 · 손절·목표 원이 맨 앞 · 150자 접기 · 관망 멈춘 이유는 다인 계획', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000)];
  const o = io();
  await A.runResearch(fakeLLM({}, P), ctx(P), o);
  const ln = o.said.find(([a, t]) => a === 'INSP' && /^📝 에이 다인 계획 \(코드 · 0원\): 손절 [\d,.]+원\(−[\d.]+%\) · 목표 [\d,.]+원\(\+[\d.]+%\) · 크기 ×1/.test(t));
  assert.ok(ln, JSON.stringify(o.said.filter(([a]) => a === 'INSP')));
  assert.ok(N.HEAD_RE.test(ln[1]), '회의 기록 줄 (150자 접기)');
  assert.equal(M.stopWhy({ reason: 'zen', decision: 'HOLD', zen: { dain: 1, code: 1, verdict: 'HOLD' } }), '📝 다인 계획에서 관망으로 멈췄');
});
