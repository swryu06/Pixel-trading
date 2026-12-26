// 🗣 v220 단체 복기 회의 + 🎬 다시 보기: 대본은 코드만 (가짜 일지) · 하루 한 번 · 놓친 어제 · 매매 없는 날 · AI·인터넷 0 ·
//  다시 보기 14개 · ⚙ 켬/끔 · 회의실 자리 (2D·3D) · 진짜 회의가 열리면 비켜 줌
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const fetched = [];
globalThis.fetch = async (...a) => { fetched.push(a); throw new Error('no net'); };

const G = await import('../../app/js/groupreview.js');
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/settingsui.js');
const O = await import('../../app/js/office.js');
const O3 = await import('../../app/js/office3d.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const KST = (d, h, m = 0) => Date.UTC(2026, 11, d, h - 9, m); // 2026-12-d h:m (한국)
const iso = ms => new Date(ms).toISOString();
const T = (d, h, o) => ({ at: iso(KST(d, h)), market: 'KRW-' + o.name, mode: 'dry', holdMin: 12, sit: [], ...o });
const DAY24 = [
  T(24, 10, { name: 'AAA', pct: 2.1, pnl: 4200, why: 'target', via: 'desk' }),
  T(24, 11, { name: 'BBB', pct: -1.6, pnl: -3200, why: 'stop', via: 'meet', sit: ['surge'] }),
  T(24, 12, { name: 'CCC', pct: -0.4, pnl: -800, why: 'scalptime', via: 'meet', sit: ['overheat'] }),
  T(24, 13, { name: 'DDD', pct: -0.2, pnl: -400, why: 'scalpmax', via: 'fast' }),
  T(24, 14, { name: 'EEE', pct: 0.6, pnl: 1200, why: 'scalptime', via: 'desk' }),
  T(24, 15, { name: 'GONE', pct: 5, pnl: 9999, why: 'manual', gone: true }),
  T(23, 15, { name: 'OLD', pct: 1, pnl: 100, why: 'target' }),
  T(24, 16, { name: 'LIVE', pct: 3, pnl: 600, why: 'target', mode: 'live' }),
];
const reset = () => mem.delete('pt.' + G.GR_KEY);

test('🗣 대본: 가짜 일지로 성적·최고(길 담당)·최악(지훈·원인)·길별·고칠 점·마무리 (코드만)', () => {
  const ts = G.dayTrades(DAY24, '2026-12-24', 'dry');
  assert.equal(ts.length, 5, '그날 · 지금 모드 · 수동 정리 뺌');
  const preds = [...Array(4)].map((_, i) => ({ at: iso(KST(24, 9 + i)), src: 'TAPE', hit: i < 3 })).concat([{ at: iso(KST(24, 9)), src: 'TARO', hit: true }]);
  const s = G.buildScript(ts, { day: '2026-12-24', now: KST(24, 22), preds });
  assert.equal(s.n, 5); assert.equal(s.win, 2); assert.equal(s.sum, 1000);
  const L = s.lines;
  assert.equal(L[0].k, 'CHIEF'); assert.match(L[0].t, /12월 24일 복기 시작.*5건 · 승률 40% · 합계 \+1,000원/);
  const best = L.find(x => /최고/.test(x.t)); assert.equal(best.k, 'DESK'); assert.match(best.t, /AAA \+2\.10% \(유진 데스크 · 익절\)/);
  const worst = L.find(x => /최악/.test(x.t)); assert.equal(worst.k, 'WATCH'); assert.match(worst.t, /BBB −1\.60% \(회의 · 손절 · 🏔 꼭대기 추격\)/);
  assert.ok(L.some(x => x.k === 'DESK' && /📊 유진 데스크 2건 · 2승 · \+5,400원/.test(x.t)));
  assert.ok(L.some(x => x.k === 'ACE' && /📊 회의 2건 · 0승/.test(x.t)));
  assert.ok(L.some(x => x.k === 'TAPE' && /📊 빠른 돌파 1건/.test(x.t)), '하준 길');
  assert.ok(L.some(x => x.k === 'ACE' && /오늘 적중: 하준 75%\(4\)/.test(x.t)) && !L.some(x => /민재/.test(x.t)), '3건 이상만');
  assert.ok(L.some(x => x.k === 'WATCH' && /시간 정리가 3건/.test(x.t)), '시간 정리 많음');
  assert.ok(L.some(x => x.k === 'TAPE' && /급등 뒤 따라 산 게 2건/.test(x.t)), '추격 매수');
  assert.equal(L.at(-1).k, 'CHIEF'); assert.match(L.at(-1).t, /자리로/);
  assert.ok(L.length <= G.GR.maxLines && L.every(x => x.t.length <= 110));
  assert.match(G.scriptHead(s), /🗣 단체 복기 2026-12-24 · 5건 · 승률 40%/);
  // 부검 기록이 있으면 그 원인
  const aut = { [`${ts[1].at}|${ts[1].market}`]: { main: 'btc' } };
  assert.match(G.buildScript(ts, { day: '2026-12-24', aut }).lines.find(x => /최악/.test(x.t)).t, /BTC 동반 하락/);
  // 한 길에 손절이 몰림
  const st = [1, 2, 3].map(i => T(24, 10 + i, { name: 'S' + i, pct: -1, pnl: -100, why: 'stop', via: 'desk' }));
  assert.ok(G.fixLines(st).some(x => x.k === 'DESK' && /유진 데스크에서 손절 3건/.test(x.t)));
  // 다 좋은 날: 최악 줄 없음 · 고칠 점 없음 한 줄
  const good = G.buildScript([T(24, 10, { name: 'W', pct: 1, pnl: 100, why: 'target' })], { day: '2026-12-24' });
  assert.ok(!good.lines.some(x => /최악/.test(x.t)) && good.lines.some(x => /고칠 점은 없어요/.test(x.t)));
});

test('🗣 하루 한 번: 밤 10시 뒤 오늘 · 그 전엔 놓친 어제 · 같은 날 두 번 안 함', () => {
  reset();
  assert.equal(G.dueDay({ day: '2026-12-23' }, KST(24, 21, 59)), null, '10시 전 · 어제 함');
  assert.equal(G.dueDay({ day: '2026-12-23' }, KST(24, 22, 0)), '2026-12-24');
  assert.equal(G.dueDay({ day: '2026-12-24' }, KST(24, 23)), null);
  assert.equal(G.dueDay({ day: '2026-12-24' }, KST(25, 9)), null, '다음 날 아침: 어제(24일) 이미 함');
  assert.equal(G.dueDay({ day: '2026-12-22' }, KST(24, 9)), '2026-12-23', '놓친 어제만 (그 전은 안 함)');
  const s = G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 22, 5) });
  assert.equal(s.day, '2026-12-24'); assert.equal(s.n, 5);
  assert.equal(G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 22, 6) }), null, '두 번째는 안 함');
  assert.equal(G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(25, 8) }), null, '다음 날 아침에도 안 함');
  assert.equal(G.grState().list.length, 1);
});

test('🗣 놓친 어제 따라잡기 · 매매 없는 날', () => {
  reset(); S.save(G.GR_KEY, { day: '2026-12-22', manualAt: 0, list: [] });
  const s = G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(25, 7) });
  assert.equal(s.day, '2026-12-24', '25일 아침 → 어제(24일)'); assert.equal(G.grState().day, '2026-12-24');
  // 놓친 어제가 0건이면 조용히 넘김 (표시만)
  reset(); S.save(G.GR_KEY, { day: '2026-12-20', manualAt: 0, list: [] });
  assert.equal(G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(26, 7) }), null);
  assert.equal(G.grState().day, '2026-12-25'); assert.equal(G.grState().list.length, 0);
  // 오늘 밤 0건 → '오늘 매매 없음' 한 줄
  const e = G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(26, 22, 30) });
  assert.equal(e.n, 0); assert.equal(e.lines.length, 1); assert.match(e.lines[0].t, /오늘 매매 없음/);
  assert.match(G.scriptHead(e), /매매 없음/);
});

test('🗣 ✋ 지금 복기 10분에 1번 · 🎬 다시 보기 14개만 · ⚙ 끔이면 자동 안 함', () => {
  reset();
  const a = G.manualReview({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 15) });
  assert.ok(a.s.manual); assert.equal(a.s.n, 5);
  assert.deepEqual(G.manualReview({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 15, 9) }), { wait: 1 });
  const b = G.manualReview({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 15, 11) });
  assert.ok(b.s); assert.equal(G.grState().list.length, 1, '같은 날 지금 복기는 바꿔 넣음');
  assert.ok(G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 22) }), '지금 복기를 해도 밤 회의는 함');
  assert.equal(G.grState().list.length, 2);
  let list = [];
  for (let d = 1; d <= 20; d++) list = G.keepScript(list, { day: `2026-11-${String(d).padStart(2, '0')}`, at: d, n: 0, lines: [] });
  assert.equal(list.length, 14); assert.equal(list[0].day, '2026-11-07'); assert.equal(list.at(-1).day, '2026-11-20');
  assert.ok(JSON.stringify(list).length < 4000, '작게');
  // ⚙ 끔
  reset();
  assert.equal(G.dailyTick({ trades: DAY24, cfg: { mode: 'dry', groupReview: false }, now: KST(24, 22) }), null);
  assert.equal(G.grState().day, '', '끔이면 표시도 안 함');
  assert.equal(S.DEFAULT_SETTINGS.groupReview, true);
  assert.equal(U.FIELDS.groupReview[0], 'base'); assert.equal(U.formDefault('groupReview'), 'true');
  const idx = read('app/index.html');
  assert.match(idx, /<select name="groupReview"><option value="true">켬[^<]*<\/option><option value="false">끔<\/option><\/select>/);
  assert.match(idx, /id="grcard"/);
  const m = read('app/js/main.js');
  assert.match(m, /c\.groupReview = f\.elements\.groupReview\.value !== 'false'/);
  assert.match(m, /f\.elements\.groupReview\.value = String\(c\.groupReview !== false\)/);
  // 카드
  const html = G.grCard({ groupReview: true }, { day: '', manualAt: 0, list: [{ day: '2026-12-24', at: 1, n: 2, sum: 300, lines: [] }] }, 0);
  assert.match(html, /🎬 12-24/); assert.match(html, /id="gr-now"/);
});

test('🗣 AI·인터넷 0 · 매매 코드 안 건드림 · SW 목록 · README', async () => {
  reset();
  G.dailyTick({ trades: DAY24, preds: [], cfg: { mode: 'dry' }, now: KST(24, 22) });
  G.manualReview({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 23) });
  assert.equal(fetched.length, 0);
  const src = read('app/js/groupreview.js');
  assert.doesNotMatch(src, /fetch\(|llm|claude|sonnet|haiku|opus|https?:\/\//i);
  assert.doesNotMatch(src, /from '\.\/(engine|broker|risk|llm|ai)[\w-]*\.js'/);
  const sw = read('app/sw.js');
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js'))) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(read('app/README.md'), /v220/);
});

test('🗣 회의실 자리: 2D 길·끝나면 자리로 · 진짜 회의가 오면 비켜 줌 · 산책 안 감', () => {
  const L = O.layout(false), P = O.Office.prototype;
  const mk = () => { const people = {}; for (const k of Object.keys(L.seats)) people[k] = { x: L.seats[k][0], y: L.seats[k][1], path: [], busy: false, busySrc: new Set(), atMeet: false }; return people; };
  const o = { people: mk(), L, r3: null, recall: () => [], who: k => k, t: 0 };
  for (const f of ['reviewStart', 'reviewEnd', 'reviewLeave', 'homeward', 'reviewOn', 'reviewBusy', 'reviewArrived', 'toMeeting', 'sellMeeting', 'setBusy', 'showBubble']) o[f] = P[f];
  o.showBubble = () => {};
  assert.equal(o.reviewStart(['CHIEF', 'WATCH', 'DESK', 'TAPE', 'ACE', 'BLITZ', 'SIM']), true);
  const on = Object.entries(o.people).filter(([, p]) => p.atReview).map(([k]) => k);
  assert.equal(on.length, 6, '6자리까지');
  assert.deepEqual(o.people.ACE.path.at(-1), O.REVIEW_SLOTS[o.people.ACE.atReview.i]);
  assert.ok(o.people.ACE.path.some(([x, y]) => y === 154), '대표실 사람도 통로로');
  assert.equal(O.canWander(o.people.CHIEF, 0), false);
  assert.equal(o.reviewArrived(), false);
  for (const k of on) { const p = o.people[k]; [p.x, p.y] = p.path.at(-1); p.path = []; }
  assert.equal(o.reviewArrived(), true);
  o.sellMeeting(true); // 📡 매도 회의
  assert.equal(o.reviewOn(), false, '진짜 회의가 먼저');
  assert.deepEqual(o.people.CHIEF.path.at(-1), L.seats.CHIEF, '자리로');
  // 진짜 회의 중엔 시작 안 함
  assert.equal(o.reviewStart(['CHIEF']), false);
  o.sellMeeting(false);
  o.reviewStart(['CHIEF', 'DESK']); o.setBusy('DESK', true);
  assert.equal(o.people.DESK.atReview, null, '일이 오면 그 사람만 빠짐');
  assert.ok(o.people.CHIEF.atReview && o.reviewOn(), '나머지는 계속');
  assert.deepEqual(o.people.DESK.path.at(-1), L.seats.DESK);
});

// 길이 벽을 뚫지 않는지: 이어진 두 점은 같은 길(복기 길·매도 길·자리) 위의 점이어야 함
test('🗣 검사: 복기 중 매도 회의 → 지훈은 온 길로 나간 뒤 매도 길 · 걷는 중 다시 시작해도 온 길 따라', () => {
  const L = O.layout(false), P = O.Office.prototype;
  const mk = () => { const people = {}; for (const k of Object.keys(L.seats)) people[k] = { x: L.seats[k][0], y: L.seats[k][1], path: [], busy: false, busySrc: new Set(), atMeet: false }; return people; };
  const o = { people: mk(), L, r3: null, recall: () => [], who: k => k, t: 0, showBubble: () => {} };
  for (const f of ['reviewStart', 'reviewEnd', 'reviewLeave', 'homeward', 'reviewOn', 'reviewBusy', 'reviewArrived', 'toMeeting', 'sellMeeting', 'setBusy']) o[f] = P[f];
  const keys = ['CHIEF', 'WATCH', 'ACE', 'SIM'];
  o.reviewStart(keys);
  for (const k of keys) { const p = o.people[k]; [p.x, p.y] = p.path.at(-1); p.path = []; }
  const W = o.people.WATCH, rv = O.reviewRoute('WATCH', W.atReview.spot, L);
  o.sellMeeting(true);
  const key = q => q.join(',');
  const rset = new Set(rv.map(key));
  // 먼저 복기 길을 거꾸로 (회의실 → 자리) 걸은 뒤에야 매도 길
  const firstOff = W.path.findIndex(q => !rset.has(key(q)));
  assert.ok(firstOff > 1, '복기 길로 먼저 나감');
  assert.deepEqual(W.path[firstOff], L.seats.WATCH, '자리를 거쳐서');
  assert.ok(W.atSell);
  o.sellMeeting(false);
  // 복기 도중 🎬 다시 시작: 회의실에 있던 승우는 온 길로 돌아 나간 뒤 다시 들어옴 (대표실로 벽을 뚫고 바로 가지 않음)
  const o2 = { people: mk(), L, r3: null, recall: () => [], who: k => k, t: 0, showBubble: () => {} };
  for (const f of ['reviewStart', 'reviewEnd', 'reviewLeave', 'homeward', 'reviewOn', 'reviewBusy', 'reviewArrived']) o2[f] = P[f];
  o2.reviewStart(keys);
  for (const k of keys) { const p = o2.people[k]; [p.x, p.y] = p.path.at(-1); p.path = []; }
  o2.reviewStart(keys);
  for (const k of keys) {
    const p = o2.people[k], r2 = new Set(O.reviewRoute(k, [0, 0], L).slice(0, -1).map(key));
    const si = p.path.findIndex(q => key(q) === key(L.seats[k]));
    assert.ok(si > 0, `${k}: 자리까지 먼저 돌아감`);
    for (const q of p.path.slice(0, si)) assert.ok(r2.has(key(q)) || O.REVIEW_SLOTS.some(s => key(s) === key(q)), `${k}: 돌아가는 길은 복기 길 위 ${q}`);
    assert.ok(p.atReview);
  }
});

test('🗣 검사: 장면은 진짜 회의만 비켜 줌 (기본 hold = office.reviewBusy)', async () => {
  let on = false, meet = false;
  const office = { people: { CHIEF: {} }, reviewStart: () => (on = true), reviewEnd: () => { on = false; }, reviewOn: () => on, reviewArrived: () => true, reviewBusy: () => meet, say: () => {} };
  const s = { lines: [{ k: 'CHIEF', t: 'a' }] };
  assert.equal(await G.makePlayer(office, { wait: async () => {} }).play(s), true);
  meet = true;
  assert.equal(await G.makePlayer(office, { wait: async () => {} }).play(s), false);
  const m = read('app/js/main.js');
  assert.match(m, /makePlayer\(office, \{ hold: \(\) => office\.reviewBusy\(\) \}\)/, '그냥 훑기(engine.busy)는 안 막음');
  const tick = m.slice(m.indexOf('function grTick'), m.indexOf('window.__ptGr'));
  assert.match(tick, /S\.roWatch\(\) \|\| engine\.roOn \|\| document\.hidden\) return/, '보기만 창·안 보이는 창은 안 함');
  assert.match(tick, /grPend = \{ s, until:/, '못 보여 주면 다시 해 봄');
  assert.match(m, /data-grat|dataset\.grat/);
});

test('🗣 검사: 이름표 · 수동 정리 알림 · 절반 매도 나머지 이유 · 저장 크기', () => {
  assert.equal(G.laneOf({ via: 'manual' }).ko, '수동 회의');
  assert.equal(G.laneOf({ via: 'zzz_raw' }).ko, '기타');
  assert.equal(G.causeOf({ why: 'scoutavoid', pct: 1 }), '선발대 회수');
  assert.equal(G.causeOf({ why: 'weird_id', pct: 1 }), '기타');
  const ts = [1, 2, 3].map(i => T(24, 10 + i, { name: 'H' + i, pct: -1, pnl: -100, why: 'meethalf', restWhy: 'scalptime', via: 'desk' }));
  assert.ok(G.fixLines(ts).some(x => /시간 정리가 3건/.test(x.t)), 'restWhy 도 셈');
  const st = [1, 2].map(i => T(24, 10 + i, { name: 'B' + i, pct: -0.1, pnl: -10, why: 'meethalf', restWhy: 'stop', be: 1 }));
  assert.ok(G.fixLines(st).some(x => /본전 손절 2건/.test(x.t)));
  reset();
  const s = G.dailyTick({ trades: DAY24, cfg: { mode: 'dry' }, now: KST(24, 22, 5) });
  assert.match(s.lines[0].t, /수동 정리 1건 뺌/);
  // 진짜 길이 대본 14개 → 글자 합 상한 안 (방금 것은 늘 남김)
  const full = d => ({ v: 1, day: `2026-11-${String(d).padStart(2, '0')}`, at: d, n: 9, win: 4, sum: 1000, lines: [...Array(14)].map(() => ({ k: 'CHIEF', t: '가'.repeat(110) })) });
  let list = [];
  for (let d = 1; d <= 20; d++) list = G.keepScript(list, full(d));
  assert.ok(JSON.stringify(list).length <= G.GR.maxChars + 50, '작게');
  assert.ok(list.length >= 8 && list.at(-1).day === '2026-11-20');
  const html = G.grCard({}, { day: '', manualAt: 0, list }, 0);
  assert.match(html, /data-grat="20"/); assert.doesNotMatch(html, /data-gr="/);
});

test('🗣 3D: 복기 자리는 토론방 · 회의가 먼저 · 길은 통로로', () => {
  const sp = O3.spotOf('DESK', { atReview: { i: 0 } });
  assert.equal(sp.key, 'away:review');
  assert.ok(sp.x > 5.2 && sp.x < O3.FX3 && sp.z < -4.5 && sp.z > -O3.FZ3, '토론방(회의실 1) 안');
  assert.ok(sp.way.length >= 3);
  for (let i = 0; i < 6; i++) { const r = O3.reviewSpot('ACE', { i }); assert.ok(r && r.x > 5.2 && r.x < O3.FX3 && r.z < -4.5 && r.z > -O3.FZ3); }
  assert.equal(O3.spotOf('WATCH', { atReview: { i: 1 }, atSell: true }).key, 'sell');
  assert.equal(O3.spotOf('CHIEF', { atReview: null }).key, 'seat');
});

test('🎬 장면: 차례로 말풍선 · 진짜 회의(hold)면 시작 안 함 · 중간에 비켜 줌', async () => {
  const said = [];
  let on = false, busy = false;
  const office = { people: { CHIEF: {}, WATCH: {}, DESK: {} }, reviewStart: () => (on = true), reviewEnd: () => { on = false; }, reviewOn: () => on, reviewArrived: () => true, say: (k, t) => said.push([k, t]) };
  const s = G.buildScript(G.dayTrades(DAY24, '2026-12-24', 'dry'), { day: '2026-12-24' });
  const pl = G.makePlayer(office, { wait: async () => {}, hold: () => busy });
  assert.equal(await pl.play(s), true);
  assert.equal(said.length, s.lines.length); assert.equal(on, false, '끝나면 자리로');
  busy = true; said.length = 0;
  assert.equal(await pl.play(s), false); assert.equal(said.length, 0);
  busy = false; let n = 0;
  const pl2 = G.makePlayer(office, { wait: async () => { if (++n === 3) busy = true; } , hold: () => busy });
  assert.equal(await pl2.play(s), false); assert.ok(said.length < s.lines.length && said.length > 0);
});
