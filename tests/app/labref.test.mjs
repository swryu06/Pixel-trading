// 🧮🩺 v228.92 B1 새 직원: 🧮 규리 증명 심판 (그림자 → 실전 바로 전 다시 보기) · 🩺 보미 매매 품질 (가장 새는 곳 3개 → 🔬 은호 실험 · 아침 한 줄)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/lab.js');
const RF = await import('../../app/js/labrf.js');
const QA = await import('../../app/js/labqa.js');
const EH = await import('../../app/js/labeh.js');
const D = await import('../../app/js/labdet.js');
const RS = await import('../../app/js/rsoft.js');
const SU = await import('../../app/js/simup.js');
const H = await import('../../app/js/srvhost.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-26T03:00:00Z'); // 12:00 KST
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fresh = () => { mem.clear(); RF.rfReset(); RF.rfLatReset(); QA.qaReset(); RF.setRefK(10); };
// 좋은 근거: 40줄 · 4일 · 코인 10개 · 모두 + (조금씩 다름)
const good = (o = {}) => Array.from({ length: o.n ?? 40 }, (_, i) => ({ m: `KRW-C${i % (o.coins ?? 10)}`, at: NOW - (o.span ?? 2.4 * 3600e3) * (i + 1), v: (o.v ?? 0.5) + ((i * 7) % 5) / 10 }));

test('🧮 (a) 여러 장치 동시 시험: 장치 수 K 가 늘면 t 기준이 오름 (한쪽 α 0.10/K · 최소 2)', () => {
  assert.equal(RF.refCrit(29, 10), 2.46); assert.equal(RF.refCrit(29, 25), 2.85); assert.equal(RF.refCrit(29, 1), 2); assert.equal(RF.refCrit(0, 10), 99);
  assert.ok(RF.refCrit(29, 40) > RF.refCrit(29, 25));
  assert.equal(RF.refKOf([{ state: 'shadow' }, { state: 'wait' }, { state: 'closed' }, { state: 'live' }, { state: 'off' }]), 3);
  fresh(); assert.equal(RF.setRefK(3), 3); assert.equal(RF.setRefK(99), 40); assert.equal(RF.setRefK(null), 10, '모르면 10');
  const x = { t: 2.6, df: 29, n: 30 };
  assert.equal(RF.refJudge(x, { K: 10, coin: false }).ok, true);
  const r = RF.refJudge(x, { K: 25, coin: false });
  assert.equal(r.ok, false); assert.match(r.why[0], /장치 25개 동시 시험 → t 2\.85↑ 필요 \(지금 2\.6\)/);
});

test('🧮 (b) 최근 운: 앞·뒤 절반 모두 + · 하루치만은 보류', () => {
  fresh();
  assert.equal(RF.refJudge({ rows: good() }, { K: 10 }).ok, true);
  // 예전 절반은 −, 최근 절반만 크게 + (전체 t 는 높음)
  const late = good().map((r, i) => ({ ...r, v: i < 20 ? 2 + (i % 3) / 10 : -0.1 - (i % 2) / 10 })); // i 작을수록 최근
  const r = RF.refJudge({ rows: late }, { K: 1 });
  assert.equal(r.ok, false); assert.ok(r.why.some(w => /앞 절반 평균 -/.test(w)), r.why.join());
  const oneDay = RF.refJudge({ rows: good({ span: 60e3 }) }, { K: 10 });
  assert.equal(oneDay.ok, false); assert.ok(oneDay.why.some(w => /하루치 근거뿐 \(1일\)/.test(w)));
  // 날짜 묶음 장치: 장치가 준 절반 값
  assert.match(RF.refJudge({ t: 5, df: 20, h: [-0.1, 0.4] }, { K: 10, coin: false }).why.join(), /앞 절반/);
  assert.match(RF.refJudge({ t: 5, df: 20, h: [0.3, 0], days: 21 }, { K: 10, coin: false }).why.join(), /뒤 절반/);
});

test('🧮 (c) 겹침: 다른 통과 장치와 같은 거래는 빼고 셈 · 60% 넘게 겹치면 보류', () => {
  fresh();
  const rows = good(), keys = rows.map(RF.refKey);
  const r = RF.refJudge({ rows }, { K: 10, id: 'b', others: { a: keys.slice(0, 30) } });
  assert.equal(r.ok, false); assert.match(r.why.join(), /다른 장치 증명과 75% 겹침/);
  assert.equal(RF.refJudge({ rows }, { K: 10, id: 'a', others: { a: keys } }).ok, true, '자기 열쇠는 안 셈');
  const s = RF.refJudge({ rows }, { K: 10, id: 'b', others: { a: keys.slice(0, 8) } });
  assert.equal(s.ok, true); assert.equal(s.n, 32, '겹친 8줄 빼고 32줄');
  // 장치 자기 t 는 겹친 몫만큼 줄임
  assert.equal(RF.refJudge({ rows, t: 4 }, { K: 10, id: 'b', others: { a: keys.slice(0, 20) } }).t, +(4 * Math.sqrt(0.5)).toFixed(2));
});

test('🧮 (d) 코인 수: 8개↑ · 한 코인 50% 이하 · 코인별 장치는 이 규칙 안 봄', () => {
  fresh();
  const r = RF.refJudge({ rows: good({ coins: 5 }) }, { K: 10 });
  assert.equal(r.ok, false); assert.match(r.why.join(), /코인 5개뿐 \(8개↑\)/);
  const one = good().map((x, i) => (i % 3 ? { ...x, m: 'KRW-BIG' } : x));
  assert.match(RF.refJudge({ rows: one }, { K: 10 }).why.join(), /한 코인이 \d+%/);
  assert.equal(RF.refJudge({ rows: good({ coins: 5 }) }, { K: 10, coin: false }).ok, true);
  assert.equal(RF.refJudge({ t: 3, df: 29, coins: ['KRW-A', 'KRW-B'] }, { K: 10 }).ok, false);
  assert.deepEqual(RF.refJudge({}, { K: 10 }).na, ['c', 'a', 'b', 'd'], '근거 없으면 n/a (장치 자기 증명은 이미 통과)');
});

test('🧮 관문: 무장 전·⚙ 끔이면 예전 그대로 · 켜면 판정 기록 · 10분 기억 · 오늘 통과·보류', () => {
  fresh();
  const bad = { rows: good({ coins: 3 }) };
  RF.rfArm(null);
  assert.equal(RF.refOk('x', bad, { now: NOW }), true, '무장 전 = 예전');
  let cfg = { refGate: 'off' }; RF.rfArm(() => cfg);
  assert.equal(RF.refOk('x', bad, { now: NOW }), true, '끔 = 예전');
  assert.equal(RF.refLive('y', true, bad, { now: NOW }), true); assert.equal(RF.refLive('y', false, bad, { now: NOW }), false);
  cfg = { refGate: 'on' };
  assert.equal(RF.refOk('x', bad, { now: NOW, ko: '🧪 장치 X' }), false);
  assert.match(RF.refWhy('x'), /^🧮 심판: 조금 더 지켜보기 \(코인 3개뿐/);
  let calls = 0;
  assert.equal(RF.refOk('x', () => { calls++; return { rows: good() }; }, { now: NOW + 60e3 }), false, '10분 기억');
  assert.equal(calls, 0);
  assert.equal(RF.refOk('x', () => { calls++; return { rows: good() }; }, { now: NOW + 11 * 60e3 }), true); assert.equal(calls, 1);
  assert.equal(RF.refOk('z', { rows: good({ coins: 2 }) }, { now: NOW }), false);
  assert.deepEqual(RF.rfDay(NOW), { p: 1, h: 1 }, '보류 뒤 통과하면 통과로만 셈');
  const s = RF.rfLoad(); assert.equal(s.v.x.ok, 1); assert.equal(s.v.z.ok, 0); assert.equal(s.keys.x.length, 40); assert.ok(!s.keys.z, '보류 장치 열쇠는 안 남김');
  assert.ok(RF.refK() >= 10);
  assert.match(RF.rfLines(RF.rfSum({}, NOW))[0], /^🧮 심판: 오늘 통과 1 · 보류 1 \(시험 중 장치 \d+개 → 30건이면 t [\d.]+↑\)/);
  assert.equal(RF.rfLines(RF.rfSum({ refGate: 'off' }, NOW))[0], '🧮 심판: 꺼짐 (예전처럼 증명만 보면 실전)');
  // 고장 나도 매매를 멈추지 않음
  assert.equal(RF.refOk('boom', () => { throw new Error('x'); }, { now: NOW + 30 * 60e3 }), true);
  RF.rfArm(null);
});

test('🧮 매번 다시 셈하는 장치 (refLive): 되돌리기는 절대 안 막음 · 통과는 기억 · 심판이 처음 볼 때 이미 실전이던 것은 그대로 (시간 제한 없음)', () => {
  fresh(); RF.rfArm(() => ({}));
  const bad = { rows: good({ coins: 2 }) };
  assert.equal(RF.refLive('old', true, bad, { now: NOW }), true, '처음 볼 때 이미 실전 → 그대로');
  assert.equal(RF.refLive('new', false, bad, { now: NOW + 30 * 60e3 }), false, '실전 아님을 봄');
  assert.equal(RF.refLive('new', true, bad, { now: NOW + 31 * 60e3 }), false, '실전 아님 → 실전 가려 함 → 보류');
  assert.equal(RF.refLive('new', false, bad, { now: NOW + 32 * 60e3 }), false, '되돌리기 (장치 자기 증명이 깨짐) → 그대로 false');
  assert.equal(RF.refLive('ok', false, bad, { now: NOW + 39 * 60e3 }), false);
  assert.equal(RF.refLive('ok', true, () => ({ rows: good() }), { now: NOW + 40 * 60e3 }), true);
  RF.rfLatReset();
  assert.equal(RF.refLive('ok', true, bad, { now: NOW + 60 * 60e3 }), true, '통과 기억 (저장) → 근거가 바뀌어도 바로 안 끔');
  assert.equal(RF.refLive('ok', false, bad, { now: NOW + 61 * 60e3 }), false, '장치가 끄면 끔');
  assert.equal(RF.refLive('ok', true, bad, { now: NOW + 80 * 60e3 }), false, '끈 뒤 다시 가려면 다시 심판');
  RF.rfArm(null);
});

test('🔧 검사 2: 드물게 불리는 장치가 이미 실전이면 늦게 처음 봐도 안 끔 · ⚙ 끔 동안 실전이 된 것도 다시 켤 때 그대로', () => {
  fresh(); let cfg = {}; RF.rfArm(() => cfg);
  const weak = { rows: Array.from({ length: 20 }, (_, i) => ({ m: 'KRW-A', at: NOW - i * 3600e3, v: 0.1 + (i % 3) * 0.3 })) };
  RF.refOk('other', { t: 3, df: 30 }, { now: NOW, coin: false });
  assert.equal(RF.refLive('chase', true, () => weak, { now: NOW + 31 * 60e3 }), true, '31분 뒤 처음 봄 · 이미 실전 → 그대로');
  assert.equal(RF.refWhy('chase'), '');
  assert.equal(RF.refLive('chase', true, () => weak, { now: NOW + 5 * 864e5 }), true, '며칠 뒤에도 그대로');
  // ⚙ 끔 동안: 실전 아님 → 실전 (예전 그대로 허락) → 다시 켜도 그대로
  RF.refLive('lane', false, weak, { now: NOW });
  cfg = { refGate: 'off' };
  assert.equal(RF.refLive('lane', true, weak, { now: NOW + 864e5 }), true, '끔 = 예전');
  cfg = {}; RF.rfLatReset();
  assert.equal(RF.refLive('lane', true, () => weak, { now: NOW + 3 * 864e5 }), true, '다시 켜도 그때 실전이던 것은 안 끔');
  // ⚙ 끔 동안 실전 아님이 되면 → 켠 뒤 실전 가려면 심판
  cfg = { refGate: 'off' }; RF.refLive('lane', false, weak, { now: NOW + 4 * 864e5 }); cfg = {}; RF.rfLatReset();
  assert.equal(RF.refLive('lane', true, () => weak, { now: NOW + 5 * 864e5 }), false);
  RF.rfArm(null);
});

test('🔧 검사 1: K 는 📋 현황판 줄 수만 (보류가 K 를 올리지 않음) · 처음 보류 시각은 그대로', () => {
  fresh(); RF.rfArm(() => ({})); RF.setRefK(5);
  for (let i = 0; i < 30; i++) RF.refOk('l' + i, { t: 2.1, df: 29 }, { now: NOW + i, coin: false });
  assert.equal(RF.refK(), 5, '보류 30개여도 K 5'); assert.equal(RF.refCrit(29), RF.refCrit(29, 5));
  const h0 = RF.rfLoad().v.l0.h0; assert.equal(h0, NOW);
  RF.refOk('l0', { t: 2.1, df: 29 }, { now: NOW + 11 * 60e3, coin: false });
  assert.equal(RF.rfLoad().v.l0.h0, NOW, '다시 봐도 처음 보류 시각'); assert.equal(RF.rfLoad().v.l0.at, NOW + 11 * 60e3);
  RF.rfArm(null);
});

test('🔧 검사 6: 저장 크기 · 메모리 사본 · 통과 장치 열쇠는 보류 장치보다 늦게 지움', () => {
  fresh(); RF.rfArm(() => ({})); RF.setRefK(1);
  assert.equal(RF.RF.keepKeys, 100);
  assert.equal(RF.refOk('P', { rows: good({ n: 150 }) }, { now: NOW }), true);
  assert.equal(RF.rfLoad().keys.P.length, 100);
  assert.strictEqual(RF.rfLoad(), RF.rfLoad(), '저장이 안 바뀌면 다시 안 풂');
  for (let i = 0; i < 70; i++) RF.refOk('h' + i, { rows: good({ coins: 2 }) }, { now: NOW + 1000 + i });
  const s = RF.rfLoad(); assert.equal(Object.keys(s.v).length, 60); assert.ok(s.v.P && s.keys.P, '통과 장치는 남음');
  // 다른 곳에서 저장하면 다시 읽음
  S.save('refSt', { v: {}, keys: {}, lat: {}, day: '', dp: [], dh: [], log: [] });
  assert.deepEqual(RF.rfLoad().v, {});
  RF.rfArm(null);
});

test('🔧 검사 4·5: 본전 보호 1R 이면 심판 말 없음 · 같은 beSim 거래는 같은 열쇠 · 추격 대기 가짜 절반 없음', async () => {
  const E = await import('../../app/js/entry.js');
  for (const c of [null, { refGate: 'off' }, {}]) { fresh(); RF.rfArm(c ? () => c : null); const b = E.beTuneFor({}); if (b.r === 1) assert.ok(!String(b.why || '').includes('🧮'), JSON.stringify(c)); }
  RF.rfArm(null);
  const src = read('app/js/entry.js');
  assert.ok(!src.includes('h: [1, 1]')); assert.ok(!src.includes('`bp|')); assert.ok(!read('app/js/dainhk.js').includes('`dh|'));
  assert.equal(RF.refKey({ m: 'KRW-A', at: 5 }), 'KRW-A|5');
  // 김프: 더 사는 가점만 심판
  assert.match(read('app/js/kimp.js'), /lv === 'bon' \? `🌏 김프 \$\{lv\}` : null/);
});

test('🧮 연결: 🧱 저항 완화 (rsoft) · 보류면 그림자 그대로 · 끄면 예전처럼 실전 · 실전→쉼(되돌림)은 안 막음', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ at: NOW - 2.4 * 3600e3 * (i + 1), m: i % 2 ? 'KRW-A' : 'KRW-B', s: 1, g: [0.3, 0.6 + (i % 4) / 10, 1] }));
  for (const [gate, want] of [['on', null], ['off', 'live']]) {
    fresh(); RF.rfArm(() => ({ refGate: gate }));
    S.save('rsSoftSt', { ph: 'shadow', since: NOW - 10 * 864e5 });
    const r = RS.rsStep({ resistSoft: 'auto' }, rows, null, NOW);
    assert.equal(r?.ph ?? null, want, gate);
    assert.equal(RS.rsState().ph, want || 'shadow');
    if (gate === 'on') assert.match(RF.refWhy('rsoft'), /코인 2개뿐/);
  }
  // 실전 → 나쁘면 쉼 (심판 켬이어도 그대로)
  fresh(); RF.rfArm(() => ({}));
  S.save('rsSoftSt', { ph: 'live', since: NOW - 10 * 864e5, liveAt: NOW - 5 * 864e5 });
  const lv = Array.from({ length: 30 }, (_, i) => ({ at: NOW - 3600e3 * (i + 1), m: 'KRW-A', lv: 1, b: 1, x: -1 - (i % 3) / 10, g: [0, 0, 0] }));
  const r = RS.rsStep({ resistSoft: 'auto' }, lv, null, NOW);
  assert.equal(r?.ph, 'rest'); RF.rfArm(null);
});

test('🧮 연결: 📋 v176 날짜 묶음 장치 (simup leverStep · 시완·김프) · 켜기만 심판 · 끄기는 그대로', () => {
  const days = [{ d: '2026-12-25' }];
  const test0 = () => ({ ok: true, bad: false, chk: { t: 1.2, B: 12, n: 40 } });
  for (const [gate, open] of [['on', false], ['off', true]]) {
    fresh(); RF.rfArm(() => ({ refGate: gate }));
    const { change } = SU.leverStep({ on: false, up: 1 }, days, test0, NOW, null, '🎯 시완 추천');
    assert.equal(change?.kind === 'open', open, gate);
  }
  fresh(); RF.rfArm(() => ({}));
  const { change } = SU.leverStep({ on: true, dn: 1, from: '2026-12-01' }, days, () => ({ ok: false, bad: true, chk: { t: -3, B: 10 } }), NOW, null, '🎯 시완 추천');
  assert.equal(change?.kind, 'close', '끄기는 심판 안 봄'); RF.rfArm(null);
});

test('🧮 연결: 자동으로 실전 가는 길마다 심판을 부름 (켜는 쪽만 · 끄는 쪽은 안 부름)', () => {
  const W = {
    rsoft: /refOk\('rsoft'/, upgate: /refLive\(`up:\$\{kind\}:spread`[\s\S]*refLive\(`up:\$\{kind\}:\$\{tag\}`[\s\S]*refLive\(`up:\$\{kind\}:noiseRel`/, entry: /refLive\('beTune'[\s\S]*refOk\('bePlus'[\s\S]*refLive\('chase'/,
    mixa: /refOk\(`mixa:\$\{who\}`/, desk: /refLive\(`desk:fam:\$\{k\}`/, newswatch: /refOk\(rid,/, newscat: /refOk\('newsCal'/, regime: /refOk\('regime'/, taropromo: /refOk\('taroPromo'/,
    evgate: /refOk\('evGate'/, combo: /refOk\(`combo:\$\{k\}`/, simup: /refOk\(rid, refDay\(T\.chk\)/, kimp: /`🌏 김프 \$\{lv\}`/, simpass: /refOk\('simPass'[\s\S]*|refOk\('simPassW'/, dainhk: /refOk\('dainHk'/, dainmix: /refOk\('dainMix'/,
    labty: /refLive\('labTy'/, biglane: /refOk\('big'/, bigdca: /refOk\('bigDca'/, cnbonus: /refOk\('cnBonus'/, tourney: /refOk\('tourney'/, scalpsplit: /refOk\('scalpSplit'/, chartfeat: /DIR\[k\] <= 0 \|\| refOk\(`cf:\$\{k\}`/,
    votesize: /refOk\(rid, refDay\(P\)/, scorebar: /refOk\(`gray:\$\{g\}`/, maker: /refOk\(`maker:\$\{pick\}`/, inspplus: /refOk\(`inspRule:\$\{id\}`[\s\S]*refOk\(`inspGray:\$\{k\}`/, deskswap: /refOk\('deskSwap'/, sqzhist: /refOk\('sqzHist'/,
    rescue: /refOk\('rescue'/, themelane: /refOk\('theme'/, talk: /refOk\(`talk:\$\{l\.id\}`/, fastlane: /refOk\('fast'/, protgate: /refOk\('protRel'/, acecond: /refOk\('aceCond'/, acenote: /refOk\('aceNote'/, allin: /refOk\('dipWait'/,
    waitscore: /refOk\('waitTune'/, desklock: /refOk\('deskLock'/, tplimit: /refOk\('tpLimit'/, jhtm: /refOk\(`jhTm:\$\{md\}`/, jhwatch: /refOk\(`jhCal:\$\{k\}`/, deskladder: /refLive\('desk:ladder'/, deskup: /refLive\(`desk:yj:\$\{kind\}`/,
    btclead: /refLive\('btcLead'/, leadlane: /refLive\('leadLane'/, rplan: /refLive\('rPlan'/,
    deskstop: /refOk\('deskStop'/, wall: /refLive\('wlProof'/, flagtune: /refOk\('flagTune'/, poslock: /refOk\('posLock:b'/,
  };
  assert.match(read('app/js/jhwatch.js'), /refOk\('jhUp'[\s\S]*refOk\('jhFlow'[\s\S]*refOk\(`jhCal:/);
  assert.match(read('app/js/labrf.js'), /안 막는 것 \(이유\)[\s\S]*exitx 매도 쪽/); assert.ok(!read('app/js/exitx.js').includes('labrf'), 'exitx 고정');
  for (const [f, re] of Object.entries(W)) assert.match(read(`app/js/${f}.js`), re, f);
  assert.ok(Object.keys(W).length >= 45);
  // 엔진·주문·알림은 안 건드림
  for (const f of ['engine', 'broker', 'notify']) assert.ok(!read(`app/js/${f}.js`).includes('labrf'), f);
  // 시험 중 장치 수는 📋 장치 현황판이 10분마다 알려 줌
  assert.match(read('app/js/levers.js'), /setRefK\(refKOf\(rows\)\)/);
});

test('🩺 새는 곳 순위 (순수): n 8↑ · 손해만 · |평균|×n 큰 순 · 하나마다 정해진 고칠 거리', () => {
  const src = {
    ed: { groups: { chase: [{ k: '추격', n: 20, net: -0.4, dip: 70 }, { k: '아님', n: 30, net: 0.2, dip: 30 }], hour: [{ k: '03시', n: 5, net: -3, dip: 90 }], lane: [{ k: '회의', n: 12, net: -0.1, dip: 50 }] } },
    hb: { r: [['wall', 25, 40, 0.5, 2.1], ['rsi', 10, 70, -0.2, -1]] },
    be: { r: 1, n: 40, base: 0.1, best: 0.3, bestR: 0.7 },
    bp: { on: false, n: 30, d: 0.05, t: 1.1 },
    ch: { n1: 9, a1: -0.5, a0: 0.1, t: -1.5 },
    up: { binance: [{ k: 'rsi', n: 15, avg: 0.9 }, { k: 'fade', n: 3, avg: 3 }], upbit: [] }, rt: 0.2,
    ext: [{ id: 'mfe', ko: '🎯 MFE 목표 너무 멂', n: 8, mean: -0.3 }],
  };
  const all = QA.qaLeaks(src, { hbKo: { wall: '매도벽' }, upKo: { rsi: '과열(RSI)' } });
  assert.deepEqual(all.map(x => x.id), ['hb:wall', 'up:binance:rsi', 'be', 'ed:chase:추격', 'chase', 'ext:mfe', 'bp', 'ed:lane:회의']);
  assert.ok(!all.some(x => x.id.includes('03시') || x.id.includes('fade') || x.id.includes('rsi') && x.id.startsWith('hb')), 'n 8 미만 · 이득은 뺌');
  assert.deepEqual(all[0], { id: 'hb:wall', ko: '🔭 관망 이유 매도벽 → 놓친 오름', n: 25, mean: -0.5, t: -2.1, loss: 12.5 });
  assert.equal(all[1].mean, -0.7); assert.match(all[1].ko, /바이낸스 선행 '과열\(RSI\)'로 막음/);
  const top = QA.qaTop(all);
  assert.equal(top.length, 3);
  assert.match(top[0].fix, /resistSoft/); assert.match(top[1].fix, /upGate/); assert.match(top[2].fix, /bePlus/);
  assert.ok(top[0].rule && top[1].rule && !top[2].rule, '시험할 수 있는 것만 규칙');
  for (const x of Object.values(QA.QA_FIX)) if (x.rule) assert.equal(EH.ehValid(x.rule).ok, true, x.t);
  assert.equal(QA.qaFix('ed:chase:추격').set, 'chaseWait'); assert.equal(QA.qaFix('ext:mfe:').set, ''); assert.equal(QA.qaFix('zzz').t, QA.QA_FIX.ext.t);
  assert.deepEqual(QA.qaLeaks({}), []);
  // 설정은 절대 안 바꿈 (설정 저장 함수를 안 부름)
  const src2 = read('app/js/labqa.js'); assert.ok(!/saveSettings|cfg\.\w+\s*=[^=]/.test(src2));
});

test('🩺 🔬 은호 실험 줄: 같은 것 7일 안 안 넣음 · 하루 3개 · 밤 02:20 은호 방식으로 다시 걸어 은호 목록에 · 규칙 없는 것은 은호 02:30 메모로', async () => {
  fresh();
  const top = [{ id: 'a', ko: '🩺 가', fix: '고침1', rule: QA.QA_FIX.chase.rule }, { id: 'b', ko: '🩺 나', fix: '고침2' }, { id: 'c', ko: '🩺 다', fix: '고침3' }];
  assert.deepEqual(QA.qaPush(top, NOW), [['a', 1], ['b', 1], ['c', 1]]);
  assert.deepEqual(QA.qaPush(top, NOW + 60e3), [['a', 0], ['b', 0], ['c', 0]], '같은 것 다시 안 넣음');
  assert.deepEqual(QA.qaPush([{ id: 'd', ko: '🩺 라', fix: 'x' }], NOW + 120e3), [['d', 0]], '하루 3개');
  assert.equal(QA.qaQueue({ key: 'qa:d', txt: 'x' }, NOW + 864e5).ok, true, '다음 날은 됨');
  assert.equal(QA.qaQueue({ key: 'qa:a', txt: 'x' }, NOW + 2 * 864e5).ok, false, '7일 안 같은 것');
  assert.equal(QA.qaQueue({ key: 'qa:bad', txt: 'x', rule: { name: 'x', when: [], stop: 99 } }, NOW + 864e5 + 1).rule, false, '틀린 규칙은 글만');
  const v = QA.qaQLoad(); assert.equal(v.q.length, 5); assert.ok(v.q[0].rule && !v.q[1].rule);
  assert.deepEqual(QA.qaBad({}).length, 3); assert.match(QA.qaBad({})[0], /^🩺 가 → 고침2|^🩺 나 → 고침2/); assert.deepEqual(QA.qaBad({ labQa: 'off' }), []);
  // 봉 자료 (아주 작은 가짜 · 규칙에 안 걸려도 됨) → 은호 아이디어 목록에 🩺 표시로
  const n = 400, t = Array.from({ length: n }, (_, i) => i * 5), c = Array.from({ length: n }, (_, i) => 100 + Math.sin(i / 7) * 3);
  const X = m => ({ m, t, o: c, h: c.map(x => x + 0.5), l: c.map(x => x - 0.5), c, v: c.map(() => 1000), n });
  const r = await QA.qaRunQ({ cfg: {} }, NOW + 2 * 864e5, { series: async () => ({ list: [X('KRW-A'), X('KRW-B')], btc: null }) });
  assert.equal(r.done, 1);
  const w = EH.ehLoad(); assert.match(w.ideas.at(-1).txt, /^🩺 /); assert.ok(w.ideas.at(-1).oos);
  const q2 = QA.qaQLoad(); assert.ok(!q2.q.some(x => x.rule), '규칙 있는 것은 걸었으니 뺌'); assert.equal(q2.last.n, 1);
  // labeh.js 는 안 고침 · main 이 은호 메모에 보미 글을 붙임
  assert.match(read('app/js/main.js'), /b = \[\.\.\.b, \.\.\.qaBad\(engine\.cfg\)\]/);
});

test('🔧 검사 7·9·11: 같은 규칙은 7일에 한 번 · 합격 목록에 같은 것 안 쌓임 · 봉 자료 없으면 줄에 남겨 다음 밤 · ⚙ 아닌 이름 없음 · 아침 줄 10시 전', async () => {
  fresh();
  const R = QA.QA_FIX.chase.rule;
  assert.equal(QA.QA_FIX['ed:chase'].rule, R, '같은 규칙을 가리키는 두 칸');
  assert.equal(QA.qaQueue({ key: 'qa:ed:chase:x', txt: 'a', rule: R }, NOW).rule, true);
  assert.equal(QA.qaQueue({ key: 'qa:chase', txt: 'b', rule: R }, NOW + 1).rule, false, '같은 이름 규칙은 메모로만');
  // 봉 자료 없음 → 규칙 있는 것은 줄에 그대로 · 은호 목록에도 안 넣음
  const n0 = (EH.ehLoad().ideas || []).length;
  const r0 = await QA.qaRunQ({ cfg: {} }, NOW + 864e5, { series: async () => null });
  assert.equal(r0.done, 0); assert.equal((EH.ehLoad().ideas || []).length, n0);
  assert.ok(QA.qaQLoad().q.some(x => x.rule?.name === R.name), '다음 밤에 다시'); assert.equal(QA.qaQLoad().last.wait, 1);
  // 다음 밤: 걸어 봄 · 합격이면 은호 합격 목록에 한 번만
  const fakePass = async () => { const n = 400, t = Array.from({ length: n }, (_, i) => i * 5), c = Array.from({ length: n }, (_, i) => 100 + Math.sin(i / 7) * 3); return { list: [{ m: 'KRW-A', t, o: c, h: c, l: c, c, v: c, n }], btc: null }; };
  const w0 = EH.ehLoad(); S.save(EH.EH.key, { ...w0, pass: [{ at: NOW, name: `🩺 ${R.name}`, rule: R, oos: {} }] });
  await QA.qaRunQ({ cfg: {} }, NOW + 2 * 864e5, { series: fakePass });
  assert.ok(!QA.qaQLoad().q.some(x => x.rule), '걸었으면 뺌');
  assert.equal(EH.ehLoad().pass.filter(p => p.name === `🩺 ${R.name}`).length, 1, '합격 목록에 같은 것 안 쌓임');
  // 7일 안: 새 열쇠여도 같은 규칙은 메모로만 · 8일 뒤엔 다시 규칙
  assert.equal(QA.qaQueue({ key: 'qa:other', txt: 'c', rule: R }, NOW + 3 * 864e5).rule, false);
  assert.equal(QA.qaQueue({ key: 'qa:other2', txt: 'd', rule: R }, NOW + 9 * 864e5).rule, true);
  assert.equal(QA.QA_FIX['ed:sc'].set, '');
  assert.equal(QA.QA.amEnd, 600);
  assert.match(read('app/js/labqa.js'), /runHm: 2 \* 60 \+ 20/); assert.match(read('app/README.md'), /밤 02:20 은호 방식/);
  assert.match(read('app/README.md'), /qaSrc\(이름, 함수\)로 붙임\./); assert.match(read('app/README.md'), /## v228\.9\d 🧪 B1 새 직원: 🧮 증명 심판 · 🩺 매매 품질 담당/); // 🔧 v228.96 합친 뒤: 있는지만
});

test('🩺 하루 한 번 순위 · 아침 08:10 한 줄 (하루 한 번만) · 끄면 쉼', async () => {
  fresh();
  const KST = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
  const gather = async () => ({ src: { hb: { r: [['wall', 25, 40, 0.5, 2.1]] }, ch: { n1: 9, a1: -0.5, a0: 0.1, t: -1.5 } }, o: {} });
  const sent = []; const send = (t, k) => { sent.push([t, k]); return true; };
  const eng = { cfg: {} };
  await QA.qaTick(eng, { now: KST('2026-12-26', '07:55'), send, gather });
  let v = QA.qaLoad(); assert.equal(v.day, '2026-12-26'); assert.equal(v.rank.top.length, 2); assert.deepEqual(v.push.map(p => p[1]), [1, 1]);
  assert.equal(sent.length, 0, '08:10 전엔 안 보냄');
  await QA.qaTick(eng, { now: KST('2026-12-26', '08:11'), send, gather });
  await QA.qaTick(eng, { now: KST('2026-12-26', '08:30'), send, gather });
  assert.equal(sent.length, 1); assert.equal(sent[0][1], 'qa:am:2026-12-26');
  assert.match(sent[0][0], /^🩺 보미 매매 품질 \(아침\): 오늘 가장 새는 곳 1\) 🔭 관망 이유 wall → 놓친 오름 n25 평균 −0\.50% t-2\.1 · 2\) /);
  assert.ok(sent[0][0].length < 400);
  assert.equal(L.labStaff('qual').status, 'work'); assert.match(L.labStaff('qual').line, /새는 곳 2/);
  // 다음 날 낮 12시 넘어 처음 켜지면 그날 아침 한 줄은 건너뜀
  await QA.qaTick(eng, { now: KST('2026-12-27', '13:00'), send, gather }); assert.equal(sent.length, 1);
  await QA.qaTick(eng, { now: KST('2026-12-28', '08:15'), send, gather }); assert.equal(sent.length, 2);
  await QA.qaTick({ cfg: { labQa: 'off' } }, { now: KST('2026-12-29', '08:15'), send, gather });
  assert.equal(sent.length, 2); assert.equal(L.labStaff('qual').status, 'off');
  assert.equal(QA.qaAmText({ top: [] }), '🩺 보미 매매 품질 (아침): 크게 새는 곳 없음 (n 8↑ 칸 기준)');
});

test('🧮🩺 자세히 판 · ☁️ 서버 → 폰 (lb3 · ld) 같은 값 · 작음 · 키·태그 없음', async () => {
  fresh(); RF.rfArm(() => ({}));
  RF.refOk('rsoft', { rows: good({ coins: 3 }) }, { now: NOW, ko: '🧱 저항 완화 <b>' });
  RF.refOk('evGate', { t: 3, df: 29, n: 30 }, { now: NOW, ko: '🎯 기대 수익 관문' });
  await QA.qaTick({ cfg: {} }, { now: NOW, send: () => true, gather: async () => ({ src: { ch: { n1: 9, a1: -0.5, a0: 0.1, t: -1.5 } }, o: {} }) });
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry', tgToken: '123456789:AAHabcdefghijklmnopqrstuvwxyz0123' }, equity: () => 0 };
  const sl = JSON.parse(JSON.stringify(H.stSlice(e, { now: NOW, trades: [] })));
  assert.ok(sl.lb3 && sl.lb3.rf.on === 1 && sl.lb3.qa.on === 1);
  assert.ok(JSON.stringify(sl.lb3).length < 1200, '작음');
  const vw = { rf: RF.rfIn(sl.lb3.rf), qa: QA.qaIn(sl.lb3.qa) };
  assert.deepEqual(RF.rfLines(vw.rf), RF.rfLines(RF.rfSum({}, NOW)));
  assert.deepEqual(QA.qaLines(vw.qa), QA.qaLines(QA.qaSum({})));
  assert.match(QA.qaLines(vw.qa)[0], /^🩺 보미 오늘 가장 새는 곳: 1\) 🪝 추격 자리 매수/);
  assert.ok(!JSON.stringify(sl.lb3).includes('<b>') && !JSON.stringify(sl.lb3).includes('AAH'));
  assert.match(read('app/js/viewer.js'), /st\.lb3View = M\.lb3 && typeof M\.lb3 === 'object' \? \{ rf: rfIn\(M\.lb3\.rf\), qa: qaIn\(M\.lb3\.qa\) \}/);
  // 자세히 (서버 ld → 폰 ldIn → 같은 글)
  const d = D.ldOut({ mode: 'dry' }, { trades: [], now: NOW });
  const hr = D.ldHtml('ref', d, esc, NOW), hq = D.ldHtml('qual', d, esc, NOW);
  assert.match(hr, /🧮 오늘 통과 1 · 보류 1/); assert.match(hr, /⏸ 보류 🧱 저항 완화 b/); assert.match(hr, /→ 코인 3개뿐/); assert.match(hr, /✅ 통과 🎯 기대 수익 관문/);
  assert.match(hq, /🩺 오늘 가장 새는 곳/); assert.match(hq, /고칠 거리: ⚙ 🪝 추격 대기\(chaseWait\) 켬 \(🔬 은호가 규칙으로 시험\)/); assert.match(hq, /🔬 은호 실험 줄에 넣음/);
  assert.ok(JSON.stringify(sl.ld).length <= 11000, 'ld 한도');
  const sd = D.ldIn(sl.ld, sl.ldt);
  assert.ok(sd?.ref?.on && sd?.qual?.on);
  assert.equal(D.ldHtml('ref', sd, esc, NOW, { srv: true }).replace(/<p class="ldn">⏭[^]*?<\/p>/g, ''), hr.replace(/<p class="ldn">⏭[^]*?<\/p>/g, ''), '폰 판 = 서버 판');
  assert.match(D.ldHtml('qual', sd, esc, NOW, { srv: true }), /추격 자리 매수/);
  const off = D.ldOut({ refGate: 'off', labQa: 'off' }, { now: NOW });
  assert.deepEqual(off.ref, { on: 0 }); assert.deepEqual(off.qual, { on: 0 });
  RF.rfArm(null);
});

test('🧮🩺 설정 4곳 · 명단 · 3D 자리 · 버전', () => {
  const st = read('app/js/store.js'), html = read('app/index.html'), ui = read('app/js/settingsui.js'), main = read('app/js/main.js');
  for (const k of ['refGate', 'labQa']) {
    assert.match(st, new RegExp(`\\b${k}: 'on'`)); assert.match(html, new RegExp(`<select name="${k}">`)); assert.match(ui, new RegExp(`\\b${k}: \\['`));
    assert.ok((main.match(new RegExp(`'labQa', 'refGate'`, 'g')) || []).length === 2, 'main 불러오기·저장');
  }
  assert.match(main, /rfInstall\(engine, \{ on: \(\) => !S\.srvView\(\) \}\)/); assert.match(main, /qaInstall\(engine, \{ on: \(\) => !S\.srvView\(\) \}\)/);
  assert.deepEqual([L.labStaff('ref').name, L.labStaff('ref').role, L.labStaff('qual').name, L.labStaff('qual').role], ['규리', '증명 심판', '보미', '매매 품질']);
  const l3 = read('app/js/lab3d.js'); for (const id of ['ref', 'qual']) { assert.match(l3, new RegExp(`\\n  ${id}: \\{ hair:`)); assert.match(l3, new RegExp(`\\n  ${id}: \\{ x: `)); }
  assert.match(l3, /심판석/);
});
