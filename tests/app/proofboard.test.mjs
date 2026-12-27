// 🧪 v228.92 연습 중인 길 한눈에 (proofboard.js) + 표본 더 빨리 (채점 칸 늘림 · 기준 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const PB = await import('../../app/js/proofboard.js');
const LV = await import('../../app/js/levers.js');
const U = await import('../../app/js/settingsui.js');
const RS = await import('../../app/js/rsoft.js');
const UG = await import('../../app/js/upgate.js');
const EN = await import('../../app/js/entry.js');
const BLm = await import('../../app/js/btclead.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T12:00:00+09:00'), DAY = 864e5, MIN = 60e3;
const cfg0 = () => ({ ...S.DEFAULT_SETTINGS });
const reset = () => { mem.clear(); };
const lane = id => PB.pbLanes().find(l => l.id === id);

test('🧪 명부: ⚙ 🧪 칸 전부 + 📋 장치 줄 전부 + 설정 없는 길에 어댑터가 있음 (새 칸이 생기면 여기서 실패)', () => {
  const L = PB.pbLanes(), cov = new Set(L.flatMap(l => [l.id, l.set]).filter(Boolean));
  const proof = Object.keys(U.FIELDS).filter(k => U.FIELDS[k][0] === 'proof');
  assert.ok(proof.length >= 100, `proof ${proof.length}`);
  const miss = proof.filter(k => !cov.has(k));
  assert.deepEqual(miss, [], `어댑터 없는 증명 칸: ${miss.join(' ')} → proofboard.js 에 어댑터(또는 PB_STATUS) 추가`);
  for (const l of LV.LEVERS) assert.ok(lane(l.key), `📋 ${l.key}`);
  for (const id of ['noiseRel', 'stf', 'posLock', 'aceHk', 'aceFlow', 'dainHk', 'mfeTgt', 'btcLead', 'resistSoft', 'chaseWait', 'bePlus', 'mixAT', 'mixAD', 'mixAL', 'labTy', 'newsCal', 'regimeW', 'aceCond', 'deskLock', 'tpLimit', 'yjStop', 'tmMode', 'jhTm', 'deskTl', 'brkClose', 'runTl']) assert.ok(lane(id), id);
  const ids = L.map(l => l.id); assert.equal(new Set(ids).size, ids.length, 'id 겹침 없음');
  for (const k of PB.PB_STATUS) assert.ok(U.FIELDS[k], `상태만 칸 ${k} 은 ⚙ 칸`);
  // 진행을 읽는 길은 progress 가 있음 (상태만 칸은 없음)
  assert.equal(typeof lane('resistSoft').progress, 'function'); assert.equal(lane('prune').progress, null);
  // 📋 장치 줄 → ⚙ 칸 이름이 다른 것
  assert.equal(PB.LV_SET.hour, 'hourGate'); assert.equal(PB.LV_SET.gray, 'grayZone'); assert.equal(PB.LV_SET.kimpPen, 'kimpLever');
});

test('🧪 다른 작업의 길은 스스로 들어옴 (plRegister) · 이상한 id 는 거절', () => {
  const n = PB.pbLanes().length;
  assert.equal(PB.plRegister({ id: 'bad id!', state: () => 'shadow' }), false);
  assert.equal(PB.plRegister({ id: 'zzTest', name: '💪 시험 길', state: () => 'shadow', progress: () => ({ n: 3, need: 30 }) }), true);
  assert.equal(PB.pbLanes().length, n + 1);
  assert.equal(PB.plRegister({ id: 'zzTest', name: '💪 시험 길 2', state: () => 'live' }), true, '같은 id 는 바꿔 씀');
  assert.equal(PB.pbLanes().length, n + 1); assert.equal(lane('zzTest').name, '💪 시험 길 2');
});

test('🧪 진행 숫자는 그 길의 함수 그대로 (🧱 rsProof · 🔓 noiseRelOf · 🔗 blProof · 🪝 chaseTune · 📋 장치 줄)', () => {
  reset();
  const cfg = cfg0(), now = T0;
  // 🧱 관망 성적표 그림자 줄
  const rows = Array.from({ length: 12 }, (_, i) => ({ m: `KRW-A${i}`, at: now - (i % 4) * DAY - i * MIN, s: 1, g: [0.1, 0.2 + (i % 3) * 0.05, 0.4] }));
  S.save('holdBook', { rows }); S.save('rsSoftSt', { since: now - 10 * DAY });
  const P = RS.rsProof(rows, now - 10 * DAY), r = PB.pbRow(lane('resistSoft'), PB.pbCtx(cfg, now));
  assert.equal(r.p.n, P.n); assert.equal(r.p.need, 30); assert.equal(r.p.d, P.days); assert.equal(r.p.dNeed, 3); assert.equal(r.p.t, P.t); assert.equal(r.p.tNeed, 1.5);
  assert.equal(r.r, RS.rsProof(rows.filter(x => now - x.at <= DAY), now - 10 * DAY).n, '24시간 속도 = 그 길의 함수로 센 최근 24시간');
  // 🔓 노이즈 기준 풀기
  const ug = Array.from({ length: 9 }, (_, i) => ({ at: now - i * 3 * 3600e3, kind: 'binance', m: `KRW-B${i}`, ret: 0.6, ok: false, tags: ['noise'], info: { noise: 80, spread: 0.1 } }));
  S.save('upGate', ug);
  const x = UG.noiseRelOf(ug, 0.18, 'binance'), r2 = PB.pbRow(lane('noiseRel'), PB.pbCtx({ ...cfg, feePct: 0.04, slippagePct: 0.05 }, now));
  assert.equal(r2.p.n, x.n); assert.equal(r2.p.need, UG.NREL.minN); assert.equal(r2.p.m, x.avg);
  // 🔗 비트코인 따라잡기
  const bl = Array.from({ length: 5 }, (_, i) => ({ at: now - i * 2 * 3600e3, net: 0.1 * (i + 1) }));
  S.save(BLm.BL.key, { rows: bl });
  const bp = BLm.blProof(bl), r3 = PB.pbRow(lane('btcLead'), PB.pbCtx(cfg, now));
  assert.equal(r3.p.n, bp.n); assert.equal(r3.p.t, bp.t); assert.equal(r3.p.tNeed, BLm.BL.tMin);
  // 🪝 추격 짝
  const r4 = PB.pbRow(lane('chaseWait'), PB.pbCtx(cfg, now));
  assert.equal(r4.p.n, EN.chaseTune(EN.chaseLog()).n); assert.equal(r4.p.need, EN.CHASE.minN);
  // 📋 장치 줄: read 그대로
  const lr = LV.leverRows(cfg, now).find(z => z.key === 'gray'), r5 = PB.pbRow(lane('gray'), PB.pbCtx(cfg, now));
  assert.equal(r5.p.need, lr.ev.minN); assert.equal(r5.p.dNeed, lr.ev.minDays); assert.equal(r5.p.n, lr.ev.n);
});

test('🧪 예상 증명일: leverEta 그대로 (24시간 속도 · 표본 부족 · 성적 나쁨 · 실전은 어림 안 함)', () => {
  reset();
  const cx = PB.pbCtx(cfg0(), T0);
  const mk = (p, st = 'shadow') => ({ id: 'zzEta', state: () => st, progress: () => p });
  // 10/30 · 하루 5개 · t 없음 → (30−10)/5 = 4일 (+ 연속 확인 1일)
  const a = PB.pbRow(mk({ n: 10, need: 30, n24: 5 }), cx);
  const want = LV.leverEta({ key: 'zzEta', state: 'wait', kind: 'x', ev: { B: 0, n: 10, mean: undefined, t: 1, crit: 1, minDays: 0, minN: 30, dir: 1, unit: '날짜' } }, {}, T0, 5);
  assert.equal(a.eta.d, want.d); assert.equal(a.eta.d, 5); assert.equal(a.r, 5);
  // t 가 있으면 √n: n 20 · t 1 · 기준 2 → 80 필요
  const b = PB.pbRow(mk({ n: 20, need: 30, t: 1, tNeed: 2, n24: 10 }), cx); assert.equal(b.eta.d, Math.ceil((80 - 20) / 10) + 1);
  assert.deepEqual(PB.pbRow(mk({ n: 0, need: 30 }), cx).eta, { no: true, why: 'few' }, '표본 없음');
  assert.equal(PB.pbRow(mk({ n: 20, need: 30, t: -0.5, tNeed: 1.5, n24: 4 }), cx).eta.why, 'trend', 't 반대쪽');
  assert.equal(PB.pbRow(mk({ n: 30, need: 15, m: -0.1, mNeed: 0.05, n24: 4 }), cx).eta.why, 'trend', '개수 다 찼는데 평균이 기준 아래');
  assert.equal(PB.pbRow(mk({ n: 5, need: 30, n24: 5 }, 'live'), cx).eta, null, '실전은 어림 안 함');
  // 7일 기록으로 속도 (24시간 숫자 없을 때)
  const h = { zzEta: [['2026-12-13', 0, 2]] }, c = PB.pbRow(mk({ n: 16, need: 30 }), cx, h); assert.equal(c.eta.rate, 2); assert.equal(c.eta.d, 7 + 1);
  // 글자
  const v = { at: T0, p: [['x', 's', 10, 30, 0, 0, 0, null, null, null, 5, 5], ['y', 's', 0, 30, 0, 0, 0, null, null, null, null, -1], ['z', 's', 30, 15, 0, 0, 0, null, null, -0.1, 1, -2], ['w', 'l', 30, 30, 0, 0, 0, 2, 1.5, 0.1, null, null]], s: {} };
  assert.match(PB.pbEtaText(v.p[0], T0), /12\/25 쯤 \(D-5\)/); assert.equal(PB.pbEtaText(v.p[1], T0), '표본 부족'); assert.equal(PB.pbEtaText(v.p[2], T0), '성적이 안 좋아 증명 어려움'); assert.equal(PB.pbEtaText(v.p[3], T0), '실전 중');
  assert.equal(PB.pbProg(['a', 's', 18, 30, 2, 3, 0, 0.9, 1.5, 0.05]), 'n 18/30 · 2/3일 · t 0.9/1.5 · 평균 +0.05');
  assert.equal(PB.pbProg(['a', 's', 18, 30, 12, 20, 2, 0.9, 1.5, null]), 'n 18/30 · 2시간 칸 12/20 · t 0.9/1.5');
});

test('🧪 정렬: 예상일 가까운 연습 → 증명에 가까운 연습 → 쉼 → 실전 → 켬 → 꺼짐', () => {
  const R = (id, st, d, near = 0, p = true) => ({ id, st, eta: d == null ? null : d < 0 ? { no: true, why: 'few' } : { d }, near, p: p ? {} : null });
  const out = PB.pbSort([R('off1', 'off'), R('live1', 'live'), R('far', 'shadow', 20), R('near', 'shadow', 3), R('none', 'shadow', -1, 0.9), R('none2', 'shadow', -1, 0.1), R('rest1', 'rest'), R('on1', 'on', null, 0, false), R('stat', 'shadow', null, 0, false)]).map(r => r.id);
  assert.deepEqual(out, ['near', 'far', 'none', 'none2', 'stat', 'rest1', 'live1', 'on1', 'off1']);
});

test('🧪 서버 → 폰: 작은 묶음 · 같은 모양으로 돌아옴 · 크기 한도 · 서버 보기 폰은 계산 안 함', () => {
  reset();
  const now = T0, eng = { cfg: cfg0() };
  const v = PB.pbTick(eng, now, { force: true });
  assert.ok(v && Array.isArray(v.p) && v.p.length > 20, '진행 줄');
  assert.ok(S.load('pbBoard', null)?.at === now); assert.ok(S.load('pbHist', null), '하루 기록');
  const out = PB.pbOut(now), back = PB.pbIn(out), direct = PB.pbIn(S.load('pbBoard', null));
  assert.deepEqual(back, direct, '폰이 받은 값 = 서버 값');
  assert.ok(JSON.stringify(out).length <= PB.PB.slimMax, `크기 ${JSON.stringify(out).length}`);
  // 가장 큰 경우: 모든 길이 진행 줄 · 큰 숫자 · 예상일
  const big = PB.pbView(PB.pbLanes().map(l => ({ id: l.id, st: 'shadow', p: { n: 99999, need: 99999, d: 999, dNeed: 999, u: 2, t: -12.34, tNeed: 12.5, m: -1.234 }, r: 123.45, eta: { d: 59 }, near: 0 })), now);
  assert.ok(JSON.stringify(big).length <= PB.PB.slimMax * 2.5, `가장 큰 경우 ${JSON.stringify(big).length}`); // 진행 줄은 PB.maxRows 까지만
  assert.ok(big.p.length <= PB.PB.maxRows);
  // 이상한 값은 버림
  assert.equal(PB.pbIn(null), null); assert.equal(PB.pbIn({ p: 'x' }), null);
  assert.deepEqual(PB.pbIn({ at: 1, p: ['bad id,s,1', 'ok,zz,1', 'ok2,s,3,30'], s: { s: 'a b <x>', q: 'c' } }), { at: 1, p: [['ok2', 's', 3, 30, 0, 0, 0, null, null, null, null, null]], s: { s: ['a', 'b'] } });
  // 화면
  const html = PB.pbHtml(back, now); assert.match(html, /🧪 연습 \d+/); assert.match(html, /증명까지 n \d+\/\d+/); assert.doesNotMatch(html, /<script/);
  assert.match(PB.pbLine(back), /^🧪 연습 \d+ · 실전 \d+ · 쉼 \d+ · 꺼짐 \d+/);
  assert.equal(PB.pbKit(cfg0(), now).length, 2);
  // 10분 안엔 다시 안 셈
  assert.equal(PB.pbTick(eng, now + MIN), null);
  // 서버 보기 폰: pbNow 는 서버 값 그대로
  assert.equal(PB.pbNow(cfg0(), now, back), back);
});

test('🧪 화면 연결: 기록 탭 맨 위 카드 · 📋 첫 줄 · 직무표 줄 · 서버 st.pb · 폰 pbTake · 고리', () => {
  const html = read('app/index.html'), i = html.indexOf('id="pbcard"'), j = html.indexOf('id="sid-q"');
  assert.ok(i > 0 && i < j, '기록 탭에서 번호 찾기보다 위');
  const main = read('app/js/main.js'); assert.match(main, /pbInstall\(engine\)/); assert.match(main, /\$\('#pbcard'\)/); assert.match(main, /pbLine\(pbView0\(\)\)/);
  assert.match(read('app/js/kit.js'), /add\('proofs', '🧪 연습 중인 길', \(\) => pbKit\(c\)\)/);
  assert.match(read('app/js/srvhost.js'), /pb: \(\(\) => \{ try \{ return pbOut\(now\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.pbView = M\.pb \? pbTake\(M\.pb\)/);
  assert.match(read('app/sw.js'), /'js\/proofboard\.js'/);
  assert.match(read('app/README.md').split('\n## ')[1], /^v228\.9\d 🧪 연습 중인 길 한눈에/);
});

test('🧪 표본 더 빨리: 🔓 upGate 채점 5 → 12 · 짝 채점 3 → 5 (오래된 것부터 · 그 시각 값으로만 · 한 줄 한 번)', async () => {
  assert.deepEqual({ ...UG.UG_GRADE }, { perRun: 12, was: 5 }); assert.deepEqual({ ...EN.PAIR_GRADE }, { perRun: 5, was: 3 });
  const src = read('app/js/engine-shadow.js');
  assert.match(src, /dueUpGate\(now\)\.slice\(0, UG_GRADE\.perRun\)/); assert.match(src, /confirmDue\(now\)\.slice\(0, PAIR_GRADE\.perRun\)/);
  assert.match(src, /driftDue\(now\)\.slice\(0, PAIR_GRADE\.perRun\), cd = chaseDue\(now\)\.slice\(0, PAIR_GRADE\.perRun\)/); assert.match(src, /\.slice\(-PAIR_GRADE\.perRun\); \/\/ 🧪 v228\.92/);
  // 실제로 돌려 봄: 밀린 20줄 → 한 번에 12줄 · 오래된 것부터 · 요청한 봉은 그 줄 시각 +40분까지 (앞을 미리 안 봄)
  reset();
  const now = T0, rows = Array.from({ length: 20 }, (_, i) => ({ at: now - 3 * 3600e3 + i * MIN, kind: 'binance', m: `KRW-C${i}`, px: 100, ok: false, tags: ['noise'], info: { noise: 80 } }));
  S.save('upGate', rows);
  const ES = await import('../../app/js/engine-shadow.js');
  const asked = [];
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const api = { candles: async (m, u, n, to) => { asked.push([m, to]); const e = rows.find(r => r.m === m); const t = e.at + 30 * MIN; return [{ candle_date_time_kst: kst(t - (t % MIN)), opening_price: 101, high_price: 101, low_price: 101, trade_price: 101, candle_acc_trade_volume: 1 }]; } };
  const n = await ES.methods.upGateScore.call({ api }, now);
  assert.equal(n, 12); assert.equal(asked.length, 12);
  assert.deepEqual(asked.map(a => a[0]), rows.slice(0, 12).map(r => r.m), '오래된 것부터');
  for (const [m, to] of asked) { const e = rows.find(r => r.m === m); assert.equal(to, kst(Math.min(now, e.at + 40 * MIN)), '그 줄 시각 기준 봉만'); }
  const L = S.load('upGate', []); assert.equal(L.filter(e => e.ret === 1).length, 12); assert.equal(L.filter(e => e.ret == null).length, 8);
  // 다시 돌리면 남은 8줄만 (같은 줄 두 번 안 셈)
  asked.length = 0; assert.equal(await ES.methods.upGateScore.call({ api }, now), 8); assert.equal(new Set(asked.map(a => a[0])).size, 8);
  assert.ok(asked.every(a => rows.slice(12).some(r => r.m === a[0])));
  // 기록 자체(중복·보관·기준 학습 줄 고르기)는 그대로: 넓힌 감시(w) 줄은 여전히 기준 학습에 안 씀
  assert.match(read('app/js/upgate.js'), /const xs = \(list \|\| \[\]\)\.filter\(e => e && !e\.w && /);
});

test('🧪 증명 기준은 그대로 (v228.91 값과 같음)', async () => {
  const b = '../../app/js/', pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
  const SNAP = {"rsoft.js:RS":{"minN":30,"minDays":3,"t":1.5,"revN":20,"revT":-1,"offDays":3},"upgate.js:NREL":{"minN":15,"recent":30,"avgMin":0.05},"upgate.js:UPGATE":{"scoreMin":30,"keep":300,"spreadMax":0.25,"noiseMax":50},"entry.js:CHASE":{"minN":15,"recent":30,"premN":30,"tradeN":10,"sigT":2,"halfN":3,"offDays":3,"minGain":0.03},"entry.js:BEP":{"minN":15,"recent":60,"liveN":15,"offDays":3,"offT":-1},"entry.js:CONFIRM":{"maxMin":3,"everySec":10,"cancelR":0.5,"cancelMin":0.3,"goPct":0.3,"minN":15,"recent":30,"offDays":3,"scoreMin":65,"scoreMaxMin":960,"keep":200},"btclead.js:BL":{"proofN":30,"tMin":2,"top":2,"revN":20,"offMs":259200000},"mixa.js:MXA":{"minN":30,"minB":20,"t":1.5,"revN":20,"revB":10,"revT":-1,"offDays":3},"labty.js:TY":{"minN":30,"tMin":1,"revN":20},"newscat.js:NC":{"proofN":30,"proofT":1,"revN":20,"restDays":3},"regime.js:RG":{"proofN":40,"revN":20,"restDays":3},"acecond.js:AC":{"minMet":30,"t":1,"slack":0.1,"revN":20,"offDays":3},"desklock.js:DL":{"proofN":30,"tMin":1,"actN":20},"tplimit.js:TL":{"proofN":30,"tMin":1,"actN":20},"deskstop.js:YS":{"proofN":30,"tMin":1,"revN":20},"dainhk.js:DH":{"minPairs":20,"winPct":55,"revN":15},"tmgate.js:TMG":{"minN":40,"tNeg":-1,"revN":20},"jhtm.js:JH":{"minN":40,"tMin":1,"revN":20},"scorebar.js:BAR":{"keep":180,"waitH":16,"clusterMin":60,"lo":-2,"hi":2.5,"minDays":8,"minN":20,"p":0.003,"tMin":2,"looks":2,"step":0.5,"cap":1,"passW":1.5,"nearW":0.5,"flat":[1.25,1.5,1.75],"hist":40,"everyMin":10,"starWin":30},"holdbook.js:HB":{"minN":10,"t":1.5,"dedupMin":30,"perRun":24}};
  for (const [k, want] of Object.entries(SNAP)) { const [f, n] = k.split(':'), m = await import(b + f); assert.deepEqual(pick(m[n], Object.keys(want)), want, k); }
  assert.deepEqual({ ...LV.ETA }, { key: 'lvEta', keep: 8, win: 7, maxDays: 60, looks: 2 });
});
