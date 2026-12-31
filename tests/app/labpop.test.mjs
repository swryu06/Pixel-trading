// 🧪 v228.83 B1 연구소 직원 자세히 보기 (말풍선·이름표 누르면 · 지금 하는 일 + 발견한 것 · ☁️ 폰도 같은 판)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/lab.js');
const D = await import('../../app/js/labdet.js');
const U = await import('../../app/js/labui.js');
const H = await import('../../app/js/srvhost.js');
const MJ = await import('../../app/js/labmj.js');
const IA = await import('../../app/js/labia.js');
const { Hub, STREAM } = await import('../../server/stream.mjs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TOK = '123456789:AAH' + 'abcdefghijklmnopqrstuvwxyz0123';
const NOW = Date.parse('2026-12-26T03:00:00Z'); // 12:00 KST 토요일
const IDS = ['lead', 'acct', 'fill', 'guard', 'report', 'stop', 'cfg'];
const XSS = '<img src=x onerror=alert(1)>';
const clear = () => { mem.clear(); IA.iaReset(); D.ldReset(); };
const trade = (i, o = {}) => ({ pid: i, market: 'KRW-AAA', name: 'AAA', mode: 'dry', via: 'meet', at: new Date(NOW - 3600e3 * (i + 1)).toISOString(), opened: new Date(NOW - 3600e3 * (i + 2)).toISOString(), pnl: i % 2 ? -1200 : 3400, pct: i % 2 ? -0.6 : 1.7, hot: i % 3 === 0, probe: i % 2 === 1, ...o });

function seed() {
  clear();
  S.save('labEhSt', {
    scanAt: NOW - 10 * 60e3, miss: [{ m: 'KRW-OLD', at: NOW - 5 * 3600e3, up: 4.4, t0: NOW - 6 * 3600e3, t1: NOW - 5 * 3600e3, why: '문턱' }, { m: 'KRW-NEW', at: NOW - 3600e3, up: 6.1, t0: NOW - 2 * 3600e3, t1: NOW - 3600e3, why: `회의가 거름 ${XSS}` }],
    exp: { at: NOW - 9.5 * 3600e3, coins: 30, cost: 12, ideas: [{ name: '거래대금 폭발', oos: { n: 41, mean: 0.31, t: 2.1 }, pass: 1 }, { name: '느린 오름', oos: { n: 12, mean: -0.1, t: -0.4 }, pass: 0 }, { name: '틀린 규칙', bad: 'stop 는 0.3~5' }] },
    ideas: [{ at: NOW - 2 * 3600e3, txt: `BTC 오를 때 알트 ${TOK}`, name: '동반 상승', rule: { name: '동반 상승', when: [{ f: 'btc60', op: '>', v: 1 }], stop: 1, target: 2, hold: 30 }, oos: { n: 33, mean: 0.2, t: 1.7 }, pass: 1 }],
    pass: [{ at: NOW, name: '거래대금 폭발', oos: { n: 41, mean: 0.31, t: 2.1 } }],
  });
  S.save('labCwSt', { mk: { at: NOW - 11 * 3600e3, n: 20, us: 0.4, mk: -0.1, top: 12 }, mkLast: { at: NOW - 11 * 3600e3, n: 20 } });
  S.save('labMjSt', { last: { at: NOW - 30e3, iss: [{ k: 'stale', t: 'BBB 시세가 4분째 안 옴' }] }, fixN: 2, fixes: [{ at: NOW - 600e3, t: 'CCC 손절선 다시 걺' }], al: [{ at: NOW - 60e3, t: 'AAA 손절선 없음' }],
    diag: { v: 'v228.240', at: NOW - 3600e3, ok: 0, crit: 1, n: 6, bad: [{ id: 'fee', ko: '왕복 비용', crit: 1, got: '0.2' }] }, bug: { at: NOW - 8 * 3600e3, n: 2, L: ['⚡ AAA 산 뒤 1.0초 만에 팜 (stop)', '📉 BBB 손절선보다 2% 아래서 팔림'] } });
  for (let i = 0; i < 12; i++) IA.iaFill({ side: i % 2 ? 'sell' : 'buy', market: i < 8 ? 'KRW-AAA' : 'KRW-BBB', ref: 1000, avg: 1002, sent: 1, done: 301, sig: 0, at: NOW - i * 60e3 });
  IA.iaErr({ side: 'buy', market: 'KRW-AAA', e: new Error(`잔고 부족 key=${TOK}`), at: NOW - 90e3 });
  IA.iaDelay({ market: 'KRW-AAA', p0: 1000, px: 1004, seen: NOW - 5000, at: NOW - 1000 });
  IA.iaReset();
  S.save('labHrSt', { from: 1, rep: [
    { at: NOW - 7200e3, kind: '큰 손실 (-1.80R)', nm: 'OLD', pct: -3.6, pnl: -9000, r: -1.8, cause: '옛 원인', fixes: [], lines: ['옛 줄'], ai: 0 },
    { at: NOW - 600e3, kind: '큰 손실 (-2.10R)', nm: 'AAA', pct: -4.2, pnl: -12000, r: -2.1, cause: `급락 ${XSS}`, fixes: ['손절선을 더 빨리'], lines: ['10:00 매수 AAA 1,000원', '10:30 매도 958원 · 손절'], ai: 1 },
  ] });
  S.save('tyStopSt', { rows: [...Array.from({ length: 12 }, (_, i) => ({ pid: i, m: 'KRW-AAA', c: NOW - (20 - i) * 3600e3, d: { 0.1: 0.05 + i * 0.01, 0.25: 0.12 - i * 0.004, 0.5: -0.02 + (i % 3) * 0.01 } })), { pid: 99, m: 'KRW-HNT', c: NOW - 3600e3, st: 1, hunt: 1, d: { 0.25: 0.4 } }], done: [], pend: {}, off: 0, revAt: 0 });
  S.save('labSySt', { stAt: NOW - 600e3, use: { at: NOW - 600e3, ls: 42, idb: 75, hi: 75 }, act: { at: NOW - 600e3, cut: 120, by: [['meetings', 120]], hi: 75, after: 60 }, rev: { at: NOW - 86400e3, c: [{ id: 'riskDay', t: '한 번에 다 손절되면 하루 한도 넘음' }], dead: [{ key: 'x', ko: '🧪 쉬는 장치', age: 40, n: 0 }], dup: 1 } });
}

test('🧪 7명 모두 자세히: 지금 하는 일(상태·마지막·다음·설정) + 진짜 발견 (새 것부터)', () => {
  seed();
  const trades = Array.from({ length: 20 }, (_, i) => trade(i));
  const d = D.ldOut({ mode: 'dry' }, { trades, now: NOW });
  const H7 = Object.fromEntries(IDS.map(id => [id, D.ldHtml(id, d, esc, NOW)]));
  for (const id of IDS) {
    assert.match(H7[id], /🛠 지금 하는 일/, id); assert.match(H7[id], /🔎 발견한 것/, id);
    assert.match(H7[id], /⚙ 설정: 켬/, id); assert.match(H7[id], /🕐 마지막 일: /, id);
    assert.ok(!H7[id].includes('아직 발견한 게 없어요'), `${id} 발견 있음`);
  }
  // 🔬 은호
  assert.ok(H7.lead.indexOf('NEW') < H7.lead.indexOf('OLD'), '놓친 급등 새 것부터');
  assert.match(H7.lead, /✅ 합격 거래대금 폭발 · n 41 · 평균 \+0\.31% · t 2\.1/); assert.match(H7.lead, /❌ 불합격 느린 오름/); assert.match(H7.lead, /규칙 틀림/);
  assert.match(H7.lead, /텔레그램 아이디어/); assert.match(H7.lead, /btc60&gt;1 → 손절 1%/); assert.match(H7.lead, /오늘 비용/); assert.match(H7.lead, /⏭ 🔬 밤 실험: 12\/27 02:30/);
  // 🧾 채원
  assert.match(H7.acct, /👍 7일(·30일)? 잘 번 장치/); assert.match(H7.acct, /👎 7일(·30일)? 잃은 장치/); assert.match(H7.acct, /🧪 맛보기 · 10건 · −12,000원/); assert.match(H7.acct, /건 · [+−][\d,]+원 · 평균 [+−][\d.]+% · t /);
  assert.match(H7.acct, /🐒 원숭이 대결/); assert.match(H7.acct, /상위 12%/);
  // 👀 무진
  assert.match(H7.guard, /⚠ BBB 시세가 4분째 안 옴/); assert.match(H7.guard, /📣 최근 알림/); assert.match(H7.guard, /🔧 안전 고침 2번/);
  assert.match(H7.guard, /❌ 왕복 비용 \(수수료\+미끄러짐\) \(받은 값 0\.2\)/); assert.match(H7.guard, /✅ 손절 닿음/); assert.match(H7.guard, /새 매수 멈춤/); assert.match(H7.guard, /1\.0초 만에 팜/);
  // 📏 이안
  assert.match(H7.fill, /📏 미끄러짐 \(실전 12건\)/); assert.match(H7.fill, /🪙 코인별/); assert.match(H7.fill, /🕐 시간별/); assert.match(H7.fill, /주문→체결 0\.3초/);
  assert.match(H7.fill, /회의 지연 손해/); assert.match(H7.fill, /현금·잔고 부족 1번 → 금액·동시 매수 확인/);
  // 🧯 하람 (전체 글 · 새 것부터)
  assert.ok(H7.report.indexOf('AAA') < H7.report.indexOf('OLD'), '새 보고부터'); assert.match(H7.report, /원인 \(Haiku\)/); assert.match(H7.report, /— 시간표 —/); assert.match(H7.report, /10:30 매도 958원/); assert.match(H7.report, /손절선을 더 빨리/);
  // 📍 태윤
  assert.match(H7.stop, /증명 13\/30/); assert.match(H7.stop, /아직 실전 아님/); assert.match(H7.stop, /k 0\.25: 13줄/); assert.match(H7.stop, /🪤 꼬리 털림 1\/1/); assert.match(H7.stop, /HNT/);
  // 🗂 소율
  assert.match(H7.cfg, /폰 42% · 큰 저장소 75%/); assert.match(H7.cfg, /✂ 줄임 .* 120줄/); assert.match(H7.cfg, /meetings 120줄/); assert.match(H7.cfg, /⚠ 한 번에 다 손절되면/); assert.match(H7.cfg, /💤 🧪 쉬는 장치 · 40일째/);
});

test('🧪 빈 상태: 7명 모두 "아직 발견한 게 없어요" + 무엇을 기다리는지 · 꺼짐 · 값 없음', () => {
  clear();
  const d = D.ldOut({}, { trades: [], now: NOW });
  for (const id of IDS) {
    const h = D.ldHtml(id, d, esc, NOW);
    assert.match(h, /아직 발견한 게 없어요/, id); assert.match(h, /⏳ /, id);
  }
  assert.match(D.ldHtml('stop', d, esc, NOW), /0\/30/); assert.match(D.ldHtml('fill', d, esc, NOW), /실전 체결을 기다려요/);
  assert.match(D.ldHtml('acct', d, esc, NOW), /⏭ 🐒 원숭이 대결: 12\/27 00:40/); assert.match(D.ldHtml('cfg', d, esc, NOW), /⏭ 🗂 주간 설정 점검: 12\/27 04:10/);
  const off = D.ldOut({ labEh: 'off', labCw: 'off', labIa: 'off', labMj: 'off', labHr: 'off', labTy: 'off', labSy: 'off' }, { now: NOW });
  for (const id of IDS) { assert.deepEqual(off[id], { on: 0 }, id); assert.match(D.ldHtml(id, off, esc, NOW), /꺼져 있어요/, id); }
  assert.match(D.ldHtml('lead', null, esc, NOW, { srv: true }), /서버 값을 기다려요/);
  assert.equal(D.ldHtml('nobody', d, esc, NOW), '');
  assert.equal(D.labNext(NOW, 2 * 60 + 30), Date.parse('2026-12-26T17:30:00Z')); assert.equal(D.labNext(NOW, 9 * 60 + 5, 1), Date.parse('2026-12-28T00:05:00Z'));
});

test('☁️ 서버 stSlice ld → 폰 viewer ldIn → 같은 판 · 키 없음 · 크기 한도', () => {
  seed();
  const big = Array.from({ length: 30 }, (_, i) => ({ at: NOW - (29 - i) * 60e3, kind: '큰 손실', nm: 'N' + i, pct: -4, pnl: -1000, r: -2, cause: '가'.repeat(200), fixes: ['나'.repeat(80), '다'.repeat(80)], lines: Array.from({ length: 14 }, () => '라'.repeat(160)), ai: 1 }));
  S.save('labHrSt', { from: 1, rep: big });
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry', tgToken: TOK }, equity: () => 0 };
  const sl = H.stSlice(e, { now: NOW, trades: Array.from({ length: 20 }, (_, i) => trade(i)) });
  assert.ok(sl.ld && typeof sl.ld === 'object');
  assert.ok(D.ldBytes(sl.ld) <= D.LD_MAX, `ld ${D.ldBytes(sl.ld)}바이트`);
  assert.ok(sl.ld.report.reps.length >= 1, '최근 보고는 남김'); assert.equal(sl.ld.report.reps[0].nm, 'N29', '새 것부터');
  assert.ok(!JSON.stringify(sl).includes(TOK), '키·토큰 없음'); assert.ok(!JSON.stringify(sl.ld).includes('abcdefghijklmnopqrstuvwxyz0123'));
  // 폰: JSON 으로 오고 → ldIn → ldHtml
  const v = D.ldIn(JSON.parse(JSON.stringify(sl.ld)), JSON.parse(JSON.stringify(sl.ldt)));
  for (const id of IDS) { const h = D.ldHtml(id, v, esc, NOW, { srv: true }); assert.match(h, /🔎 발견한 것/, id); assert.ok(!h.includes(TOK), id); }
  assert.match(D.ldHtml('guard', v, esc, NOW), /❌ 왕복 비용/); assert.match(D.ldHtml('lead', v, esc, NOW), /거래대금 폭발/); assert.match(D.ldHtml('lead', v, esc, NOW), /💡 아이디어 수첩: 1분마다/);
  assert.equal(D.ldIn(null), null); assert.equal(D.ldIn([1]), null);
  const junk = D.ldIn({ lead: { on: 1, miss: 'x', ideas: [[1, 2]] }, acct: 5, fill: { on: 1, err: [['zz', 1, 'q']] } });
  assert.equal(junk.acct, null); assert.deepEqual(junk.lead.miss, []); assert.equal(junk.fill.err[0][0], 'other');
  // 서버 → 폰 st 프레임: ld 는 따로 보냄 (16000 한도) · viewer 는 ldIn 만 (네트워크·일 없음)
  const sh = read('app/js/srvhost.js'), vw = read('app/js/viewer.js');
  assert.match(sh, /let ld = d\.ld; if \(ld\) \{ delete d\.ld; if \(resBytes\(d\) \+ resBytes\(ld\) < EMIT\.ldJoin\)/); assert.match(sh, /if \(ld\) emit\(\{ t: 'st', d: \{ ld \} \}\)/);
  assert.match(vw, /ldIn\(M\.ld, M\.ldt\)/); assert.match(vw, /st\.ldView = V\.ldc\.v;/);
  const det = read('app/js/labdet.js'); assert.ok(!/fetch\(|XMLHttpRequest|https?:\/\//.test(det), '자세히는 네트워크 안 씀');
  const emit = H.makeEmit({ send: () => {} }); assert.equal(emit({ t: 'st', d: { ld: sl.ld } }), true, 'ld 프레임은 한도 안');
});

test('🧪 글 지우기: 발견 글의 < > & " 는 모두 바뀜 · 키 모양 지움', () => {
  seed();
  const d = D.ldOut({}, { now: NOW });
  const all = IDS.map(id => D.ldHtml(id, d, esc, NOW)).join('');
  assert.ok(!all.includes('<img'), 'html 안 들어감'); assert.match(all, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.ok(!all.includes(TOK)); assert.match(D.ldHtml('fill', d, esc, NOW), /키 지움|지움/);
  const v = D.ldIn({ report: { on: 1, reps: [{ at: NOW, c: '<b>x</b>', f: ['"q"'], l: ['a & b'] }] } });
  const h = D.ldHtml('report', v, esc, NOW); assert.ok(!h.includes('<b>x')); assert.match(h, /a &amp; b/);
});

test('🧪 말풍선·이름표·칩 → 큰 판 (✕ 44px · 스크롤 · 3D·칩 둘 다 같은 show) · 작은 카드는 그대로', () => {
  const s = L.labStaff('acct');
  const p = U.labPopHtml(s, '<section>X</section>');
  assert.match(p, /class="labpop labsheet"/); assert.match(p, /aria-modal="true"/); assert.match(p, /data-labx aria-label="닫기">✕/); assert.match(p, /<div class="ldbody"><section>X<\/section><\/div>/);
  assert.ok(!U.labPopHtml(s).includes('labsheet'));
  const ui = read('app/js/labui.js'), l3 = read('app/js/lab3d.js'), main = read('app/js/main.js'), css = read('app/style.css');
  assert.match(l3, /onPick\(b\.dataset\.lab\)/); assert.match(l3, /if \(best\) onPick\(best\.s\.id\)/); assert.match(ui, /onPick: show/);
  assert.match(main, /detail: labDetail/); assert.match(main, /engine\.st\?\.ldView/); assert.match(main, /ldOut\(engine\.cfg, \{ trades: J\.trades\(\)/);
  assert.match(css, /\.labpop\.labsheet\{position:fixed[^}]*max-height:82vh[^}]*\}/); assert.match(css, /\.labpop\.labsheet \.labx\{width:44px;height:44px/); assert.match(css, /\.ldbody\{[^}]*overflow-y:auto/);
  assert.match(css, /\.labchip\{min-height:44px\}/); assert.match(css, /\.labtag::before\{content:'';position:absolute;inset:-13px -4px\}/);
  for (const m of css.match(/\.ld[-\w .]*\{[^}]*\}/g) || []) { const f = m.match(/(\d+)px\/[\d.]+ /); if (f) assert.ok(+f[1] >= 11, m); }
  assert.ok(read('app/sw.js').includes("'js/labdet.js'"));
});

test('👀 무진: 알림·안전 고침·버그 목록을 남김 (자세히 보기용)', async () => {
  clear();
  const v = {}; MJ.mjTell(v, { k: 'stale', m: 'KRW-X', t: 'X 시세 끊김' }, {}, NOW, () => {});
  assert.deepEqual(v.al, [{ at: NOW, t: 'X 시세 끊김' }]);
  for (let i = 0; i < 12; i++) MJ.mjTell(v, { k: 'k' + i, m: '', t: 't' + i }, {}, NOW + i, () => {});
  assert.equal(v.al.length, 8);
  const src = read('app/js/labmj.js'); assert.match(src, /v\.fixes = \[/); assert.match(src, /v\.bug = \{ at: now, n: L\.length, L: /);
});

// ── v228.83 검사 고침
const KO = n => '가나다라마바사아자차카타파하'.repeat(Math.ceil(n / 14)).slice(0, n);
function seedKo() { // 한글만 · 모든 칸 최대 길이 (가장 큰 경우)
  clear();
  S.save('labEhSt', { scanAt: NOW - 60e3, miss: Array.from({ length: 12 }, (_, i) => ({ m: 'KRW-' + KO(12), at: NOW - i * 60e3, up: 4.4, why: KO(20) })),
    exp: { at: NOW - 3600e3, coins: 30, skip: '', ideas: Array.from({ length: 5 }, () => ({ name: KO(30), oos: { n: 41, mean: 0.31, t: 2.1 }, pass: 1, bad: KO(40) })) },
    ideas: Array.from({ length: 8 }, (_, i) => ({ at: NOW - i * 60e3, txt: KO(60), name: KO(30), bad: KO(60), oos: { n: 3, mean: 0.1, t: 1 }, pass: 0 })), pass: Array.from({ length: 5 }, () => ({ name: KO(30), oos: { n: 41, mean: 0.31, t: 2.1 } })) });
  S.save('labMjSt', { last: { at: NOW - 30e3, iss: Array.from({ length: 8 }, () => ({ k: 'x', t: KO(80) })) }, fixN: 9, fixes: Array.from({ length: 8 }, (_, i) => ({ at: NOW - i, t: KO(80) })), al: Array.from({ length: 8 }, (_, i) => ({ at: NOW - i, t: KO(80) })),
    diag: { v: 'v228.240', at: NOW - 3600e3, ok: 0, crit: 1, n: 6, bad: Array.from({ length: 6 }, (_, i) => ({ id: 'fee' + i, got: KO(40) })) }, bug: { at: NOW - 3600e3, n: 10, L: Array.from({ length: 10 }, () => KO(90)) } });
  S.save('labHrSt', { from: 1, rep: Array.from({ length: 30 }, (_, i) => ({ at: NOW - (29 - i) * 60e3, kind: KO(30), nm: KO(16), pct: -4, pnl: -1000, r: -2, cause: KO(200), fixes: [KO(80), KO(80), KO(80)], lines: Array.from({ length: 14 }, () => KO(160)), ai: 1 })) });
  S.save('labSySt', { stAt: NOW - 600e3, use: { at: NOW - 600e3, ls: 42, idb: 75 }, act: { at: NOW - 600e3, cut: 120, by: Array.from({ length: 6 }, () => [KO(20), 3]), hi: 75, after: 60 }, skip: { at: NOW, why: KO(40) },
    rev: { at: NOW - 86400e3, c: Array.from({ length: 6 }, () => ({ t: KO(80) })), dead: Array.from({ length: 6 }, () => ({ ko: KO(30), age: 40, n: 0 })), dup: 1 } });
}

test('🧪 바이트로 셈: 한글만 가득한 자세히도 스트림 한 줄(16KB) 안 · 첫 고리(모든 칸)도 skip 없음', async () => {
  seedKo();
  const trades = Array.from({ length: 40 }, (_, i) => trade(i, { name: KO(24), market: 'KRW-K' + (i % 9) }));
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 };
  const sl = H.stSlice(e, { now: NOW, trades });
  const b = D.ldBytes(sl.ld);
  assert.ok(b <= D.LD_MAX, `ld ${b}바이트`); assert.ok(b > JSON.stringify(sl.ld).length * 1.5, '한글이라 바이트가 글자보다 훨씬 큼 (글자로 세면 틀림)');
  const line = JSON.stringify({ q: 999999, t: 'st', at: NOW, d: { ld: sl.ld } }) + '\n';
  assert.ok(Buffer.byteLength(line) < STREAM.lineMax, `따로 보낸 ld 한 줄 ${Buffer.byteLength(line)}바이트`);
  const HRm = await import('../../app/js/labhr.js'); assert.ok(D.ldBytes(sl.lb2.hr) <= HRm.HR_EMIT_MAX, `하람 보고 ${D.ldBytes(sl.lb2.hr)}바이트 (바이트로 셈)`);
  // 서버 고리 첫 번째 (last = {} → 모든 칸이 d 에): 나온 st 프레임마다 Hub 를 지나도 skip 이 아님
  const sent = []; const ls = { getItem: k => (k === H.SRV_HOST_KEY ? '1' : null), setItem() {}, removeItem() {} };
  const pos = Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, market: 'KRW-K' + i, name: KO(20), qty: 10, entry: 1000, stop: 980, at: NOW - 3600e3 }));
  const eng = { st: { positions: pos, day: {} }, cfg: { mode: 'dry' }, tick: async () => {}, equity: () => 0, prices: {} };
  const h = H.makeSrvHost({ engine: eng, S: { load: () => null }, ls, emit: f => sent.push(f), ui: {}, setI: () => 0, now: () => NOW, trades: () => trades });
  h.emitLoop();
  const st = sent.filter(f => f.t === 'st');
  assert.ok(st.some(f => f.d.ld), 'ld 는 감'); assert.ok(st.some(f => f.d.ldt), '시각 ldt 도 감');
  let T = NOW; const hub = new Hub({ noTimer: true, now: () => T, hbExtra: () => ({}) });
  for (const f of st) hub.push('st', f.d);
  for (const r of hub.ring) assert.ok(!r.line.includes('"t":"skip"'), `skip 됨 ${r.line.trim()} · ${st.map(f => Object.entries(f.d).map(([k, x]) => k + ':' + D.ldBytes(x ?? null)).join(',')).join(' / ')}`);
  for (const f of st) if (f.d.ld) assert.ok(D.ldBytes(f.d) < STREAM.lineMax - 200, `ld 실은 프레임 ${D.ldBytes(f.d)}바이트`);
});

test('🧪 폰 글에 < > 그대로 (btc60>1 · rsi<30 · <200ms) · 화면은 esc 로', () => {
  seed();
  const sl = H.stSlice({ st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 }, { now: NOW, trades: [] });
  const v = D.ldIn(JSON.parse(JSON.stringify(sl.ld)), JSON.parse(JSON.stringify(sl.ldt)));
  assert.match(D.ldHtml('lead', v, esc, NOW, { srv: true }), /btc60&gt;1 → 손절 1%/);
  const g = D.ldIn({ guard: { on: 1, last: NOW, iss: ['rsi<30 인데 안 삼'], bug: { at: NOW, n: 1, L: ['⚡ 응답 <200ms 아님'] } } });
  const h = D.ldHtml('guard', g, esc, NOW);
  assert.match(h, /rsi&lt;30 인데 안 삼/); assert.match(h, /응답 &lt;200ms 아님/); assert.ok(!h.includes('<200ms'));
});

test('☁️ 1분마다 바뀌는 시각은 작은 ldt 로 · 본문 ld 는 그대로 (폰으로 다시 안 감)', () => {
  seed();
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 };
  const a = H.stSlice(e, { now: NOW, trades: [] });
  // 무진이 1분 뒤 다시 점검 (내용 같음 · 시각만 바뀜) · 16초 뒤 (15초 기억 지남)
  const v = S.load('labMjSt'); v.last.at = NOW + 60e3 - 30e3; S.save('labMjSt', v);
  const b = H.stSlice(e, { now: NOW + 60e3, trades: [] });
  assert.equal(JSON.stringify(b.ld), JSON.stringify(a.ld), '본문 같음 → srvhost 는 안 보냄');
  assert.notEqual(JSON.stringify(b.ldt), JSON.stringify(a.ldt), '시각만 바뀜');
  assert.ok(D.ldBytes(b.ldt) < 400, `ldt ${D.ldBytes(b.ldt)}바이트`);
  assert.ok(!('last' in a.ld.guard)); assert.ok(a.ld.guard.nx.every(n => n[1] === 0));
  // 폰: 본문 + ldt → 마지막·다음 시각 그대로
  const w = D.ldIn(JSON.parse(JSON.stringify(b.ld)), b.ldt), hg = D.ldHtml('guard', w, esc, NOW + 60e3, { srv: true });
  assert.match(hg, /🕐 마지막 일: 12:00/); assert.match(hg, /⏭ 1분 점검: 12:01/); assert.match(hg, /👀 지금 점검 12:00/);
  // 예전 서버 (ldt 없음 · 본문에 last) 도 그대로 읽음
  const old = D.ldIn({ guard: { on: 1, last: NOW, nx: [['1분 점검', NOW + 60e3]] } });
  assert.equal(old.guard.last, NOW); assert.equal(old.guard.nx[0][1], NOW + 60e3);
  // 꺼진 직원은 ldt 없음
  const off = D.ldSplit({ lead: { on: 0 }, guard: null }); assert.deepEqual(off, { b: { lead: { on: 0 }, guard: null }, t: {} });
});

test('🧪 작은 고침: 예전 서버 안내 · 폰 viewer 는 ld 가 바뀐 때만 다시 · 폰 혼자 15초 기억 · 판 열면 뒤 스크롤 막음', () => {
  assert.match(D.ldHtml('lead', null, esc, NOW, { srv: true, old: true }), /서버 앱을 새 버전으로 올려 주세요/);
  const main = read('app/js/main.js'), ui = read('app/js/labui.js');
  assert.match(main, /old: sv && !d && !!engine\.st\?\.lbView/); assert.match(main, /ldOut\(engine\.cfg, \{ trades: J\.trades\(\), now: t, cacheMs: 15e3 \}\)/);
  assert.match(ui, /document\.body\.style\.overflow = 'hidden'/); assert.match(ui, /document\.body\.style\.overflow = ovf/); assert.match(ui, /e\.key === 'Tab'/);
  // viewer: 같은 ld·ldt 면 ldIn 을 다시 안 부름 (같은 값 그대로)
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'dry' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  return import('../../app/js/viewer.js').then(VW => {
    const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-9', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
    v.V.on = true;
    v.frame({ t: 'st', q: 1, d: { ld: { guard: { on: 1, iss: [], nx: [['1분 점검', 0]] } }, ldt: { guard: [NOW, NOW + 60e3] } } });
    const a = engine.st.ldView; assert.equal(a.guard.last, NOW);
    v.frame({ t: 'st', q: 2, d: { eq: 5 } }); assert.equal(engine.st.ldView, a, '같은 값이면 다시 안 다듬음');
    v.frame({ t: 'st', q: 3, d: { ldt: { guard: [NOW + 60e3, NOW + 120e3] } } }); assert.notEqual(engine.st.ldView, a); assert.equal(engine.st.ldView.guard.last, NOW + 60e3);
  });
});
