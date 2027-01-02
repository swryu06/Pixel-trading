// 🛒 v228.106 매수 횟수 늘리기: 끔 = 예전 그대로 · 단계 칸 · 증명(25건·3일·코인 6·t>1.3·앞뒤 +) · 빠른 길(이미 채점된 줄 1→2→3) ·
//  다음 단계는 앞 단계 실전 거래 15건↑ 평균 ≥ 0 뒤 · 되돌림 한 단계 + 3일 쉼 · 하루 한도 · 유진 고리 · 화면·설정 네 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const MBm = await import('../../app/js/morebuy.js');
const RF = await import('../../app/js/labrf.js');
const PB = await import('../../app/js/proofboard.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const V = await import('../../app/js/viewer.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { MB } = MBm;
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); MBm._mbReset(); RF.rfArm(null); };
const pick = (m, o = {}) => ({ market: m, name: m.slice(4), ticker: { price: 1000 }, book: { spreadPct: 0.1 }, sim: { stopPct: 0.8, targetPct: 1.2 }, ...o });
// 채점된 그림자 줄: 코인 8개 · 4일
const rows = (g, k, n, v, at0 = T0 - 6 * DAY) => Array.from({ length: n }, (_, i) => ({ g, k, m: `KRW-C${i % 8}`, at: at0 + i * (4 * DAY / n), px: 1000, rt: 0.18, x: 0.05, gr: [0, v(i), 1] }));
const good = i => 0.3 + (i % 3) * 0.1;
const put = rs => { S.save(MB.bk, { v: 1, rows: rs }); MBm._mbReset(); };

test('⚙ 끔 = 예전 그대로: 고리가 null · 기록·상태 안 바뀜', () => {
  reset();
  const c = cfg({ moreBuys: 'off' });
  assert.equal(MBm.mbPre(c, [{ p: pick('KRW-AAA'), best0: 0.7 }], 0.75, T0), null);
  assert.equal(MBm.mbZen(c, pick('KRW-AAA'), { gap: 0.1 }, T0), null);
  assert.deepEqual(MBm.mbStepAll(c, { now: T0 }), []);
  assert.equal(mem.has('pt.' + MB.bk), false); assert.equal(mem.has('pt.' + MB.st), false);
  const S0 = MBm.mbSum(c, T0, { trades: [] }); assert.ok(S0.r.every(x => x[9] === 'o' && x[1] === 0));
  assert.match(MBm.mbLine(S0), /⚙ 끔/);
});

test('단계 칸: 1·2·3 · 3단계 밖·막히지 않음 = 0', () => {
  assert.equal(MBm.mbBand('pre', 0.05), 1); assert.equal(MBm.mbBand('pre', 0.1), 1); assert.equal(MBm.mbBand('pre', 0.15), 2); assert.equal(MBm.mbBand('pre', 0.3), 3); assert.equal(MBm.mbBand('pre', 0.31), 0);
  assert.equal(MBm.mbBand('btc5', 0.15), 2); assert.equal(MBm.mbBand('ev', 0.46), 0); assert.equal(MBm.mbBand('zen', -0.1), 0);
  assert.equal(MBm.mbCapGap({ v: 1010, fl: 1014 }, 1000), 0.4);
});

test('💸 회의 전 점검: 연습이면 1·2등 그림자 줄 (회의 안 엶) · 실전 단계 안이면 엶 · 하루 4번', () => {
  reset();
  const c = cfg();
  const r = MBm.mbPre(c, [{ p: pick('KRW-AAA'), best0: 0.6 }, { p: pick('KRW-BBB'), best0: 0.5 }, { p: pick('KRW-CCC'), best0: 0.1 }], 0.75, T0);
  assert.equal(r.pass, false); assert.equal(r.k, 2);
  const bk = MBm.mbRows(); assert.equal(bk.length, 2); assert.deepEqual(bk.map(x => [x.m, x.k]), [['KRW-AAA', 2], ['KRW-BBB', 3]]);
  assert.ok(bk[0].px > 1000 && bk[0].sp === 0.8 && bk[0].tp === 1.2, '매도 1호가 · 시완 손절·목표');
  // 실전 2단계
  const st = MBm.mbState(); st.g.pre = { lv: 2, since: {}, liveAt: { 1: T0 - DAY, 2: T0 - DAY }, p: {}, boot: T0 - DAY }; MBm._mbReset(); S.save(MB.st, st); MBm._mbReset();
  let n = 0; for (let i = 0; i < 6; i++) if (MBm.mbPre(c, [{ p: pick('KRW-AAA'), best0: 0.6 }], 0.75, T0 + i * 15 * MIN)?.pass) n++;
  assert.equal(n, MBm.MB_DAY.pre); // 하루 4번
  assert.equal(MBm.mbState().ev.filter(e => e.g === 'pre').length, 4);
  assert.equal(MBm.mbPre(c, [{ p: pick('KRW-AAA'), best0: 0.4 }], 0.75, T0 + 2 * DAY).pass, false, '3단계 칸은 2단계 실전에서 안 엶');
  assert.equal(MBm.mbPre(cfg({ moreBuys: 'shadow' }), [{ p: pick('KRW-AAA'), best0: 0.7 }], 0.75, T0 + 2 * DAY).pass, false, '기록만이면 안 엶');
});

test('📝 다인 관망: 섞은 관망(근거 없음) = 1단계 · 실전이면 넘김 · 하루 8번', () => {
  reset();
  const c = cfg();
  assert.equal(MBm.mbZen(c, pick('KRW-AAA'), { gap: 0.3, sp: 0.8, tp: 1.2, rt: 0.2 }, T0).pass, false);
  assert.equal(MBm.mbRows()[0].k, 2); assert.equal(MBm.mbRows()[0].rt, 0.2);
  const st = MBm.mbState(); st.g.zen = { lv: 1, since: {}, liveAt: { 1: T0 }, p: {}, boot: T0 }; S.save(MB.st, st); MBm._mbReset();
  const z = MBm.mbZen(c, pick('KRW-BBB'), { mix: 1 }, T0 + MIN); assert.equal(z.pass, true); assert.equal(z.k, 1); assert.match(z.say, /리스크 위원회·승우/);
  assert.equal(MBm.mbZen(c, pick('KRW-CCC'), { gap: 0.3 }, T0 + 2 * MIN).pass, false, '2단계 칸은 아직');
});

test('증명: 25건·3일·코인 6·평균 +·t > 1.3·앞뒤 절반 + · 빠른 길 1→2→3 이어서 · 🧮 심판 보류면 연습', () => {
  reset();
  put([...rows('pre', 1, 30, good), ...rows('pre', 2, 30, good), ...rows('pre', 3, 10, good)]);
  let says = MBm.mbStepAll(cfg(), { now: T0, trades: [] });
  assert.equal(MBm.mbState().g.pre.lv, 2, '3단계는 10건이라 멈춤'); assert.equal(says.length, 2); assert.match(says[0], /1단계 증명.*이미 채점된 줄/);
  assert.ok(MBm.mbState().g.pre.since[3] === T0, '못 이은 다음 단계는 지금부터 새 줄');
  // 앞뒤 절반: 앞 절반이 − 면 안 됨
  reset(); put(rows('zen', 1, 30, i => (i < 15 ? -0.2 : 0.9)));
  MBm.mbStepAll(cfg(), { now: T0, trades: [] }); assert.equal(MBm.mbState().g.zen.lv, 0);
  // 코인 6개 미만
  reset(); put(rows('pre', 1, 30, good).map(r => ({ ...r, m: `KRW-C${r.at % 3}` })));
  MBm.mbStepAll(cfg(), { now: T0, trades: [] }); assert.equal(MBm.mbState().g.pre.lv, 0);
  // 기록만이면 증명돼도 실전 안 함 (빠른 길 표시도 안 씀)
  reset(); put(rows('pre', 1, 30, good));
  MBm.mbStepAll(cfg({ moreBuys: 'shadow' }), { now: T0, trades: [] }); assert.equal(MBm.mbState().g.pre.lv, 0); assert.equal(MBm.mbState().g.pre.boot, undefined);
  // 🧮 심판 켬 · 보류 → 연습 그대로
  reset(); put(rows('pre', 1, 30, good)); S.save('settings', cfg({ refJudge: 'on', labRef: 'on' }));
  RF.rfArm(() => ({ ...cfg(), refJudge: 'on', labRef: 'on' }));
  MBm.mbStepAll(cfg(), { now: T0, trades: [] });
  const lv = MBm.mbState().g.pre.lv; assert.ok(lv === 0 || lv === 1, '심판이 정함'); RF.rfArm(null);
});

test('빠른 길 근거: 🔭 관망 성적표 다인 관망·이유 없음 줄 (장치 전) · 🎯 유진 기대 그림자 ev:0 (그때 기대 차이)', () => {
  reset();
  const hb = Array.from({ length: 30 }, (_, i) => ({ m: `KRW-H${i % 8}`, at: T0 - 6 * DAY + i * 3 * 3600e3, k: 'zen', c: ['nocode'], g: [0, good(i), 1] }));
  const hbBad = hb.map(r => ({ ...r, c: ['resistance'] }));
  assert.equal(MBm.mbProofRows('zen', 1, 0, { rows: [], hbRows: [...hb, ...hbBad], t0: T0 }).length, 30);
  assert.equal(MBm.mbProofRows('zen', 1, 0, { rows: [], hbRows: hb, t0: T0 - 7 * DAY }).length, 0, '장치 뒤 줄은 자기 줄로만');
  const ev = Array.from({ length: 40 }, (_, i) => ({ t: T0 - 6 * DAY + i * 3 * 3600e3, m: `KRW-E${i % 8}`, ev: 0, fill: 1, net: good(i), sf: [0.1, 0.5, 0.8, 1.2, 0.2, i < 30 ? -0.02 : -0.05, 0] }));
  assert.equal(MBm.mbProofRows('ev', 1, 0, { evRows: ev }).length, 30); assert.equal(MBm.mbProofRows('ev', 2, 0, { evRows: ev }).length, 10);
  const says = MBm.mbStepAll(cfg(), { now: T0, trades: [], hbRows: hb, evRows: ev });
  assert.equal(MBm.mbState().g.zen.lv, 1); assert.equal(MBm.mbState().g.ev.lv, 1); assert.ok(says.length >= 2);
});

const tr = (m, at, pct, o = {}) => ({ market: m, opened: new Date(at).toISOString(), at: new Date(at + 20 * MIN).toISOString(), pct, mode: 'dry', mno: 7, via: 'meet', ...o });
test('다음 단계는 앞 단계 실전 거래 15건↑ 평균 ≥ 0 뒤 · 되돌림 = 한 단계 내림 + 3일 쉼 → 새 줄만', () => {
  reset();
  const st = MBm.mbState(); st.t0 = T0 - 10 * DAY;
  st.g.zen = { lv: 1, since: { 2: T0 - 9 * DAY }, liveAt: { 1: T0 - 9 * DAY }, p: {}, boot: T0 - 9 * DAY };
  const evs = [], T = [];
  for (let i = 0; i < 16; i++) { const at = T0 - 8 * DAY + i * 4 * 3600e3, m = `KRW-L${i % 8}`; evs.push({ g: 'zen', k: 1, m, at }); T.push(tr(m, at + 5 * MIN, i % 2 ? 0.4 : -0.1)); }
  st.ev = evs; S.save(MB.st, st); MBm._mbReset();
  put(rows('zen', 2, 30, good, T0 - 6 * DAY));
  MBm.mbStepAll(cfg(), { now: T0, trades: T });
  assert.equal(MBm.mbState().g.zen.lv, 2, '1단계 실전 16건 평균 + → 2단계 증명 → 실전');
  // 같은 상황인데 1단계 거래가 모자라면 2단계 안 감
  reset(); const s2 = MBm.mbState(); s2.t0 = T0 - 10 * DAY; s2.g.zen = { lv: 1, since: { 2: T0 - 9 * DAY }, liveAt: { 1: T0 - 9 * DAY }, p: {}, boot: 1 }; s2.ev = evs.slice(0, 5); S.save(MB.st, s2); MBm._mbReset(); put(rows('zen', 2, 30, good, T0 - 6 * DAY));
  MBm.mbStepAll(cfg(), { now: T0, trades: T }); assert.equal(MBm.mbState().g.zen.lv, 1);
  // 되돌림: 2단계로 산 거래 15건 평균 − · t < −1
  reset(); const s3 = MBm.mbState(); s3.t0 = T0 - 10 * DAY; s3.g.zen = { lv: 2, since: {}, liveAt: { 1: T0 - 9 * DAY, 2: T0 - 8 * DAY }, p: {}, boot: 1 };
  const T3 = []; s3.ev = [];
  for (let i = 0; i < 15; i++) { const at = T0 - 7 * DAY + i * 4 * 3600e3, m = `KRW-B${i % 8}`; s3.ev.push({ g: 'zen', k: 2, m, at }); T3.push(tr(m, at + MIN, -0.3 - (i % 3) * 0.1)); }
  T3.push(tr('KRW-ZZZ', T0 - 7 * DAY, 5)); // 짝 없는 거래는 안 셈
  T3.push(tr('KRW-B0', T0 - 7 * DAY + MIN, 5, { via: 'desk' })); // 유진 거래는 회의 관문에 안 셈
  S.save(MB.st, s3); MBm._mbReset();
  const says = MBm.mbStepAll(cfg(), { now: T0, trades: T3 });
  const z = MBm.mbState().g.zen; assert.equal(z.lv, 1); assert.ok(z.rest.until === T0 + 3 * DAY); assert.match(says[0], /2단계로 산 거래 15건.*1단계로 내림/);
  assert.equal(MBm.mbRest('zen', T0 + DAY), true);
  const S1 = MBm.mbSum(cfg(), T0 + DAY, { trades: [] }); assert.equal(S1.r.find(x => x[0] === 'zen')[9], 'r');
  // 쉼 끝 → 2단계 since = 쉼 끝 (새 줄만)
  MBm.mbStepAll(cfg(), { now: T0 + 3 * DAY + MIN, trades: [] });
  assert.equal(MBm.mbState().g.zen.since[2], T0 + 3 * DAY); assert.equal(MBm.mbState().g.zen.rest, undefined);
});

test('🎯 유진 고리: btc5 −0.5 위·모름 = null · 3단계 밖 null · 연습 sh → 그림자 줄 · 실전 live · 기대 관문 기대 ≤ 0 은 안 풂', async () => {
  reset();
  class E { deskTry() { return Promise.resolve({ pos: { id: 1 } }); } v175Res() { return null; } v175Tick() { return null; } }
  MBm.mbInstall(E); const e = new E(); e.cfg = cfg();
  assert.equal(e.mbDeskF('KRW-AAA', T0, -0.4), null); assert.equal(e.mbDeskF('KRW-AAA', T0, null), null); assert.equal(e.mbDeskF('KRW-AAA', T0, -0.9), null);
  assert.equal(e.mbDeskF('KRW-AAA', T0, -0.65), 'sh');
  assert.equal(e.mbDeskRow('KRW-AAA', T0, { ask: 1001, sp: 0.6, tp: 0.9, rt: 0.2, hs: 0.05 }), true);
  assert.equal(MBm.mbRows()[0].k, 2); assert.equal(e.mbDeskF('KRW-AAA', T0 + 5 * MIN, -0.65), null, '30분 안 같은 코인은 다시 안 적음');
  const st = MBm.mbState(); st.g.btc5 = { lv: 2, since: {}, liveAt: { 1: T0, 2: T0 }, p: {}, boot: T0 }; st.g.ev = { lv: 1, since: {}, liveAt: { 1: T0 }, p: {}, boot: T0 }; S.save(MB.st, st); MBm._mbReset();
  assert.equal(e.mbDeskF('KRW-BBB', T0 + MIN, -0.65), 'live'); assert.deepEqual([e.mbLast.g, e.mbLast.k], ['btc5', 2]);
  await e.deskTry('KRW-BBB', { mb: 'btc5:2' }, T0 + MIN);
  assert.equal(MBm.mbState().ev.filter(x => x.g === 'btc5').length, 1);
  assert.equal(e.mbDeskEv('KRW-CCC', T0, { en: 0.25, need: 0.27, rt: 0.2 }), 'live');
  assert.equal(e.mbDeskEv('KRW-CCC', T0, { en: -0.01, need: 0.01, rt: 0.2 }), null, '기대 ≤ 0');
  assert.equal(e.mbDeskEv('KRW-CCC', T0, { en: 0.1, need: 0.27, rt: 0.2 }), null, '2단계 칸');
  e.cfg = cfg({ moreBuys: 'off' }); assert.equal(e.mbDeskF('KRW-BBB', T0 + MIN, -0.65), null); assert.equal(e.mbDeskEv('KRW-CCC', T0, { en: 0.25, need: 0.27, rt: 0.2 }), null);
});

test('채점: 그림자 줄 65분 뒤 5분봉 → [30분, 60분, 최고] 비용 뺌 · 16시간 넘으면 버림', async () => {
  reset();
  put([{ g: 'pre', k: 1, m: 'KRW-AAA', at: T0, px: 1000, rt: 0.2, x: 0.05 }, { g: 'pre', k: 1, m: 'KRW-OLD', at: T0 - 20 * 3600e3, px: 1000, rt: 0.2, x: 0.05 }]);
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const api = { candles: async () => Array.from({ length: 14 }, (_, i) => ({ candle_date_time_kst: kst(T0 + i * 5 * MIN), opening_price: 1000 + i, high_price: 1002 + i, low_price: 999 + i, trade_price: 1001 + i })) };
  const n = await MBm.mbGrade(api, T0 + 70 * MIN);
  assert.equal(n, 2); const r = MBm.mbRows().find(x => x.m === 'KRW-AAA'); assert.equal(r.gr.length, 3); assert.ok(r.gr[1] > r.gr[0]); assert.ok(MBm.mbRows().find(x => x.m === 'KRW-OLD').gx);
});

test('요약 · 폰 받기 · 카드 · 깔때기 · 📋 줄 · 🧪 길 4개', () => {
  reset();
  const st = MBm.mbState(); st.g.pre = { lv: 1, since: {}, liveAt: { 1: T0 }, p: { 2: { n: 12, d: 2, c: 5, m: 0.12, t: 0.9 } }, boot: T0 }; st.d[MBm.kstDay(T0)] = { b: { pre: 5, btc5: 3 }, f: [10, 6, 2], u: {} }; S.save(MB.st, st); MBm._mbReset();
  const S1 = MBm.mbSum(cfg(), T0, { trades: [tr('KRW-AAA', T0 - MIN, 0.3)] });
  assert.deepEqual(S1.f, [10, 6, 2, 1]);
  const pre = S1.r.find(x => x[0] === 'pre'); assert.equal(pre[1], 1); assert.equal(pre[2], 5); assert.equal(pre[4], 12); assert.equal(pre[9], 'l');
  const I = MBm.mbIn(JSON.parse(JSON.stringify(S1))); assert.deepEqual(I, S1);
  assert.equal(MBm.mbIn({ r: [['zzz', 1]] }).r.length, 0); assert.equal(MBm.mbIn(null), null);
  const html = MBm.mbCard(I); assert.match(html, /후보 10 → 회의 6 → 통과 2 → 매수 1/); assert.match(html, /1\/3/); assert.match(html, /12\/25건/);
  assert.equal(MBm.mbCard(null, true), '<p class="empty">서버 값 기다리는 중</p>');
  assert.match(MBm.mbLine(I), /실전 💸1단계/);
  assert.ok(JSON.stringify(MBm.mbSlim(cfg(), T0, { force: 1, trades: [] })).length <= MB.slimMax);
  for (const id of ['mbPre', 'mbZen', 'mbBtc5', 'mbEv']) { const L = PB.pbLanes().find(l => l.id === id); assert.ok(L, id); assert.equal(L.set, 'moreBuys'); }
  assert.equal(PB.pbLanes().find(l => l.id === 'mbPre').state({ cfg: cfg(), now: T0 }), 'live');
  assert.equal(PB.pbLanes().find(l => l.id === 'mbZen').state({ cfg: cfg(), now: T0 }), 'shadow');
  assert.equal(PB.pbLanes().find(l => l.id === 'mbZen').state({ cfg: cfg({ moreBuys: 'off' }), now: T0 }), 'off');
  void V;
});

test('⚙ moreBuys 네 곳 · 한 번 옮기기 · 💾 mbSt·mbBook · SW · README · 고정 파일 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.moreBuys, 'auto'); assert.equal(S.DEFAULT_SETTINGS.maxOpen === undefined || S.DEFAULT_SETTINGS.maxOpen === 2, true, '동시 보유 기본값 안 바꿈');
  const f = U.FIELDS.moreBuys; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="moreBuys"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  assert.match(read('app/index.html'), /<div id="mbcard"><\/div>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.moreBuys\.value = \['shadow', 'off'\]\.includes\(c\.moreBuys\)/); assert.match(m, /c\.moreBuys = \['shadow', 'off'\]\.includes\(f\.elements\.moreBuys\.value\)/);
  assert.match(m, /mbHtml\(mbNow\(\)\)/); assert.match(m, /\$\('#mbcard'\)/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry', maxOpen: 30, maxTradesPerDay: 300 })); assert.equal(S.mbMigrate(store), true);
  const v = JSON.parse(ls.get('pt.settings')); assert.equal(v.moreBuys, 'auto'); assert.equal(v.maxOpen, 30); assert.equal(v.maxTradesPerDay, 300); assert.equal(S.mbMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ moreBuys: 'off' })); S.mbMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).moreBuys, 'off', '직접 고른 값 그대로');
  assert.ok(B.LEVER_KEYS.includes('mbSt') && B.LEVER_KEYS.includes('mbBook'));
  const sw = read('app/sw.js'); assert.match(sw, /'js\/morebuy\.js'/); assert.match(sw, /pt-v228\.286/);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.286'/);
  const Rd = read('app/README.md'); assert.ok(Rd.indexOf('\n## v228.108 🛒 매수 횟수 늘리기') > 0);
  assert.ok(!/claude-|budget_tokens/.test(read('app/js/morebuy.js')));
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/grid.js']) assert.ok(!/morebuy|mbDesk|moreBuys/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/morebuy\.js'\)\.then\(m => m\.mbInstall\(Engine\)\)/);
  assert.match(read('app/js/srvhost.js'), /mb: \(\(\) => \{ try \{ return mbSlim\(/);
  assert.match(read('app/js/viewer.js'), /st\.mb = mbIn\(M\.mb\)/);
  const D = read('app/js/desk.js'); assert.match(D, /this\.mbDeskF\(m, now, this\.deskBtc5\(now\)\)/); assert.match(D, /this\.mbDeskEv\(m, now, \{ en, need, rt \}\)/); assert.match(D, /const sgX = !!sgF \|\| !!mbF \|\| !!mbE;/);
  const A = read('app/js/agents.js'); assert.match(A, /mbPre\(ctx\.cfg, rows\.filter\(r => !r\.p\.sgInj\), minNeed\)/); assert.match(A, /const hold = !!dpl\.hold && !mbz\?\.pass;/); assert.match(A, /mbZen\(ctx\.cfg, pick, \{ mix: 1/);
});

test('🔧 검사: 되돌림은 실전 단계 1~lv 모두 봄 (빠른 길 1→2→3 뒤 1단계 거래가 나쁘면 0단계) · 💸 회의만 열고 산 거래 0건 12번 → 내림', () => {
  reset();
  const st = MBm.mbState(); st.t0 = T0 - 10 * DAY;
  st.g.ev = { lv: 3, since: {}, liveAt: { 1: T0 - 8 * DAY, 2: T0 - 8 * DAY, 3: T0 - 8 * DAY }, p: {}, boot: 1 };
  const T = []; st.ev = [];
  for (let i = 0; i < 15; i++) { const at = T0 - 7 * DAY + i * 4 * 3600e3, m = `KRW-E${i % 8}`; st.ev.push({ g: 'ev', k: 1, m, at }); T.push(tr(m, at + MIN, -0.3 - (i % 3) * 0.1, { via: 'desk' })); }
  S.save(MB.st, st); MBm._mbReset();
  const says = MBm.mbStepAll(cfg(), { now: T0, trades: T });
  const e = MBm.mbState().g.ev; assert.equal(e.lv, 0, '맨 위(3단계) 거래가 없어도 1단계가 나쁘면 0단계'); assert.equal(e.rest.k, 1); assert.match(says[0], /1단계로 산 거래 15건.*3단계에서 0단계로 내림/);
  // 💸 회의 전 점검: 2단계로 연 회의 12번 · 산 거래 0건 → 1단계로 (AI 비용만)
  reset(); const s2 = MBm.mbState(); s2.t0 = T0 - 10 * DAY;
  s2.g.pre = { lv: 2, since: {}, liveAt: { 1: T0 - 8 * DAY, 2: T0 - 6 * DAY }, p: {}, boot: 1 };
  s2.ev = Array.from({ length: 12 }, (_, i) => ({ g: 'pre', k: 2, m: '*', at: T0 - 5 * DAY + i * 6 * 3600e3 }));
  S.save(MB.st, s2); MBm._mbReset();
  const s2s = MBm.mbStepAll(cfg(), { now: T0, trades: [] });
  const p = MBm.mbState().g.pre; assert.equal(p.lv, 1); assert.equal(p.rest.dry, 12); assert.match(s2s[0], /회의 12번 · 산 거래 0건/);
  // 11번이면 그대로
  reset(); const s3 = MBm.mbState(); s3.t0 = T0 - 10 * DAY; s3.g.pre = { lv: 2, since: {}, liveAt: { 1: T0 - 8 * DAY, 2: T0 - 6 * DAY }, p: {}, boot: 1 };
  s3.ev = s2.ev.slice(0, 11); S.save(MB.st, s3); MBm._mbReset();
  MBm.mbStepAll(cfg(), { now: T0, trades: [] }); assert.equal(MBm.mbState().g.pre.lv, 2);
});

test('🔧 검사: 한 걸음이 터져도 mbTick 은 거부 없이 끝남 · 🤝 같이 쓰기 재료 코드 계획은 관망을 안 풂 (쓰일 때만 mbCodeLate)', async () => {
  reset();
  const eng = { cfg: cfg(), api: null, deskL: () => { throw new Error('x'); }, ui: { say: () => { throw new Error('y'); } } };
  const p = MBm.mbTick(eng, T0); assert.ok(p); await p; // 거부 없음
  const a = read('app/js/agents.js');
  assert.match(a, /c = dainPlanCode\(z0, true\)/);
  assert.match(a, /return mbCodeLate\(c\); \}/);
  assert.match(a, /if \(!r\?\.d\) return lp === c \? mbCodeLate\(c\) : lp;/);
  assert.match(a, /if \(mbq && !noMb\)/);
});
