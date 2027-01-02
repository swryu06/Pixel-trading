// 📋 직무표: 직원 18명 (🔍 v168 감사관 다인) · 장치 상태는 📸 한 장 요약(kit)과 같음 · 오늘 한 일은 오늘(한국 날짜) 기록만 · 하나가 망가져도 나머지는 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const { JOBS, JOB_KEYS, jobRows, kstDay } = await import('../../app/js/jobs.js');
const { kitRows } = await import('../../app/js/kit.js');
const { AGENTS } = await import('../../app/js/office.js').catch(() => ({ AGENTS: null })); // 캔버스 없는 node: office.js 는 import 만 됨

const NOW = Date.parse('2026-12-20T03:00:00Z'), DAY = kstDay(NOW); // 한국 12:00
const cfg = o => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const bad = /못 읽음|undefined|NaN/;

test('📋 새로 깐 앱(기록 0)에서도 18명 · 깨진 값 없음 · 감사관 다인은 승우 바로 앞', () => {
  mem.clear();
  const rows = jobRows(cfg(), { today: DAY }, NOW);
  assert.equal(rows.length, 20); // 🎯 v212 유진
  assert.equal(JOB_KEYS[JOB_KEYS.indexOf('ACE') - 1], 'INSP', '검사원 다음 승우');
  assert.equal(rows.find(r => r.key === 'INSP').name, '다인');
  assert.deepEqual(rows.map(r => r.key), JOB_KEYS);
  assert.ok(JOB_KEYS.includes('CHIEF'));
  for (const r of rows) {
    assert.ok(r.name && r.job, r.key);
    assert.ok(r.today.length >= 1);
    assert.doesNotMatch(JSON.stringify(r), bad, r.key);
  }
  if (AGENTS) for (const k of JOB_KEYS) assert.ok(AGENTS[k], `사무실에 ${k}`);
});

test('📋 장치 주인: 시완 문턱·빠른 돌파·급등·회의 문턱·숫자 재검사 · 기찬 뉴스 · 성안 작전·추격·기다림·BE+ · 동헌 부검·보호 · 리스크팀 호가÷손절 · 승우 수칙·모델 · 수빈 보고', () => {
  const own = k => JOBS[k].devices;
  assert.deepEqual(own('SIM').filter(d => d !== 'wide'), ['upgate', 'fast', 'surge', 'meetgate', 'numcheck', 'simlow', 'scene2', 'simpick', 'widescan', 'big']); // 🎲 v172 · 🔭 v175
  assert.deepEqual(own('NOVA'), ['news']);
  assert.ok(own('TARO').includes('tune:TARO_CODE') && own('TARO').includes('vpflow')); // 📊 매물대·MFI·OBV
  assert.deepEqual(own('DIANA'), ['tune:DIANA', 'burst', 'kimp']); // 🔁 v171 같은 몰림 한 번만 · 🌏 v175 김프
  assert.deepEqual(own('LEVI'), ['tune:LEVI', 'fut5']); // 📊 선물 5분
  assert.deepEqual(own('TAPE'), ['hunt', 'huntDip', 'huntBase', 'tune:TAPE', 'upticks', 'burst']); // 🔥 v219 급등 사냥 · 🔧 v226.16 급등 전 기준 · 🧾 업비트 체결 쏠림
  assert.deepEqual(own('VIBE'), ['need', 'barcheck', 'passbrake', 'grayzone', 'mcap', 'theme']); // 🌫 v171 회색 구간 // 📏 기준 점수 검사 · 🛑 통과 구간 브레이크 · 📊 시총·유통량 · 🧩 테마 동반 상승
  assert.deepEqual(own('BLITZ').slice(0, 4), ['wait', 'chase', 'drift', 'beplus']);
  assert.deepEqual(own('WATCH'), ['sellmeet', 'check20', 'yjLearn']); // 🎯 v228.111 🧭 유진 손절 같이 복기
  assert.deepEqual(own('BEAR'), ['numdebate', 'autopsy', 'protect', 'short']); // 🗣 숫자 토론 · 🩳 그림자 숏 (기록만)
  for (const k of ['AGGR', 'NEUT', 'CONS']) assert.ok(own(k).includes('spr') && own(k).includes('tune:RISK'));
  assert.deepEqual(own('ZEN'), ['rescue', 'evgate']); assert.deepEqual(own('BULL'), ['numdebate']); // 🔍 구조 매수 (🔍 검사 장치는 v168 부터 다인) · 🎯 v179 기대 수익 관문
  assert.deepEqual(own('INSP'), ['insp', 'inspRule', 'inspGray', 'wait', 'chase', 'drift', 'beplus', 'tune:BLITZ', 'makerbuy', 'feelearn']); // 🔍 감사관 다인 · 📝 v229 성안 장치도 다인 카드에
  assert.match(JOBS.INSP.job, /^감사 · 📝 계획 \(코드 · 토론 손절·목표 반영\).* · 감사관 · 🔍 검사원 4명 \(🚀💰🏔🎭\) · 증명되면 토론 전에 거름 \(🎲 4개 중 1개는 회의 끝까지 기록만\) · 🧑‍⚖️ 판정 단계 빼기면 토론 뒤 증명 없이 거름/); // 🧭 v171
  assert.doesNotMatch(JOBS.ZEN.job, /검사팀장|검사원/, '도현은 더는 검사팀장이 아님');
  assert.deepEqual(own('ACE'), ['review', 'acemodel', 'acetier', 'combo']); // 🧠 v226.34
  assert.deepEqual(own('CHIEF'), ['chief', 'talk']);
});

test('📋 상태는 📸 한 장 요약 🆕 새 장치 표와 똑같음 (⚙ 끔 · 켬 그대로)', () => {
  mem.clear();
  for (const c of [cfg(), cfg({ fastLane: false, newsWatch: false, bePlus: false, meetGate: false, protect: false, chiefReport: false })]) {
    const kit = Object.fromEntries(kitRows(c, { today: DAY }).map(r => [r[3], r]));
    const rows = jobRows(c, { today: DAY }, NOW), dev = (k, id) => rows.find(r => r.key === k).devices.find(d => d.id === id);
    for (const [k, id] of [['SIM', 'fast'], ['SIM', 'surge'], ['SIM', 'meetgate'], ['SIM', 'numcheck'], ['NOVA', 'news'], ['BLITZ', 'wait'], ['BLITZ', 'chase'], ['BLITZ', 'drift'], ['BLITZ', 'beplus'], ['BEAR', 'autopsy'], ['BEAR', 'protect'], ['BULL', 'numdebate'], ['BEAR', 'numdebate'], ['AGGR', 'spr'], ['ACE', 'acemodel'], ['CHIEF', 'chief'], ['INSP', 'insp'], ['ZEN', 'rescue'], ['BEAR', 'short']]) {
      assert.equal(dev(k, id).state, kit[id][1], `${k} ${id}`);
      assert.equal(dev(k, id).num, kit[id][2], `${k} ${id}`);
    }
    if (c.fastLane === false) { assert.equal(dev('SIM', 'fast').state, '⚙ 끔'); assert.equal(dev('CHIEF', 'chief').state, '⚙ 끔'); }
    else { assert.equal(dev('SIM', 'surge').state, '측정만'); assert.equal(dev('CHIEF', 'chief').state, '아직'); }
  }
  const r = jobRows(cfg({ upGate: false, autoTune: false, sellMeet: false, review: false }), { today: DAY }, NOW), d = (k, id) => r.find(x => x.key === k).devices.find(v => v.id === id).state;
  assert.equal(d('SIM', 'upgate'), '⚙ 끔'); assert.equal(d('DIANA', 'tune:DIANA'), '⚙ 끔'); assert.equal(d('WATCH', 'sellmeet'), '⚙ 끔'); assert.equal(d('ACE', 'review'), '⚙ 끔');
});

test('📋 오늘 한 일: 오늘(한국 날짜) 기록만 셈 · 어제 것은 안 셈', () => {
  mem.clear();
  const today = NOW - 3600e3, yday = NOW - 30 * 3600e3;
  S.save('upGate', [{ at: today, ok: true }, { at: today, ok: false }, { at: yday, ok: true }]);
  S.save('fastLog', [{ at: today, m: 'KRW-A' }, { at: yday, m: 'KRW-B' }]);
  S.save('surgeLog', [{ t1: today, m: 'KRW-A' }]);
  S.save('newsLog', [{ at: today, s: '호재' }, { at: today, s: '악재' }, { at: yday, s: '호재' }]);
  S.save('waitLog', [{ at: today }]); S.save('chaseLog', [{ at: today }]); S.save('driftLog', [{ at: today }, { at: yday }]);
  S.save('meetings', [{ at: today, lines: [{ who: 'BULL', text: 'x' }, { who: 'ZEN', text: 'y' }, { who: 'INSP', text: '🔍 감사' }] }, { at: yday, lines: [{ who: 'BULL', text: 'z' }] }]);
  S.save('preds', [{ src: 'TEAM', at: new Date(today).toISOString(), market: 'KRW-A', ip: { v: 'N', P: 0, C: 1, pv: 1, x: 1 } }, { src: 'TEAM', at: new Date(today).toISOString(), market: 'KRW-B', ip: { v: 'W', P: 0, C: 1, pv: 1, au: 1 } }, { src: 'TEAM', at: new Date(yday).toISOString(), market: 'KRW-C', ip: { v: 'N', P: 0, C: 1, pv: 1 } }]);
  S.save('sellmeets', [{ at: new Date(today).toISOString(), act: 'hold' }]);
  S.save('autopsy', { a: { at: new Date(today).toISOString(), main: 'chase' }, b: { at: new Date(yday).toISOString() } });
  S.save('tune', { knobs: {}, log: [{ at: new Date(today).toISOString(), who: 'DIANA', why: 'x' }], lastN: 0, base: {} });
  S.save('review', { last: '', day: '', count: 0, log: [{ at: new Date(today).toISOString(), n: 3, summary: 's', applied: [], dropped: [] }] });
  S.save('outcomes', [{ at: today, reason: 'gate' }, { at: today, reason: 'spr' }, { at: today, reason: 'buy' }, { at: today, reason: 'insp' }]);
  const rows = jobRows(cfg(), { today: DAY }, NOW), t = k => rows.find(r => r.key === k).today.join(' / ');
  assert.match(t('SIM'), /신호 2건 거름 \(통과 1 · 막음 1\)/);
  assert.match(t('SIM'), /빠른 돌파 신호 1건/); assert.match(t('SIM'), /급등 1건/); assert.match(t('SIM'), /회의 1번 안 엶/);
  assert.match(t('NOVA'), /기사 2건 기록 \(호재 1\)/);
  assert.match(t('BLITZ'), /대기 작전 1건/); assert.match(t('BLITZ'), /추격 대기 1건/); assert.match(t('BLITZ'), /기다림 1건/);
  assert.match(t('BULL'), /회의 1번 참석/); assert.match(t('ZEN'), /회의 1번 참석/);
  assert.match(t('WATCH'), /매도 회의 1번/);
  assert.match(t('BEAR'), /부검 1건/);
  assert.match(t('DIANA'), /기준 1번 바꿈/);
  assert.match(t('ACE'), /복기 1번/); assert.match(t('ACE'), /매수 결정 1번/);
  assert.match(t('CONS'), /호가 커서 안 삼 1번/);
  assert.equal(t('LEVI'), '오늘 기록 없음');
  assert.match(t('CHIEF'), /보고 아직/);
  // 🔍 다인: 오늘 감사 수 · 승우 결재 전에 거른 수 (🎲 표본 감사) · 거부로 안 삼 · 회의 참석 (도현 줄엔 이제 없음)
  assert.match(t('INSP'), /🔍 2건 감사 \(안 사기 1 · 🪝 대기 1\)/); assert.match(t('INSP'), /승우 결재 전에 거름 2건 \(🎲 표본 감사 1\)/);
  assert.match(t('INSP'), /🔍 감사로 안 삼 1번 \(거부 · 🪝 대기 가격 안 옴\)/); assert.match(t('INSP'), /회의 1번 참석/);
  assert.doesNotMatch(t('ZEN'), /검사/);
});

test('📋 망가진 기록이 있어도 그 줄만 \'—\' · 나머지 직원은 그대로', () => {
  mem.clear();
  S.save('upGate', 'not-an-array'); S.save('newsLog', { x: 1 }); S.save('meetings', [null, 5, { at: 'x' }]); S.save('tune', null); S.save('chiefLog', 'x');
  const rows = jobRows(cfg(), { today: DAY }, NOW);
  assert.equal(rows.length, 20);
  for (const r of rows) assert.doesNotMatch(JSON.stringify(r), /undefined|NaN/, r.key);
  assert.ok(rows.find(r => r.key === 'BULL').today.length >= 1);
});

test('📋 코드 자동 조정: 코드 직원이 꺼지면 엔진처럼 꺼짐으로 보임', () => {
  mem.clear();
  const r = jobRows(cfg({ codeCrew: false, autoTune: true }), { today: DAY }, NOW), d = (k, id) => r.find(x => x.key === k).devices.find(v => v.id === id).state;
  assert.match(d('DIANA', 'tune:DIANA'), /^⚙ 끔/);
  const on = jobRows(cfg({ codeCrew: true, autoTune: true }), { today: DAY }, NOW);
  assert.equal(on.find(x => x.key === 'DIANA').devices.find(v => v.id === 'tune:DIANA').state, '✓ 켬');
});

test('📋 회의 기록(최근 30번)이 오늘 것으로 꽉 차면 \'N번+\' · 시완 시뮬 횟수 · 건너뛴 복기는 안 셈 · 시완 성적은 표본 수와 함께', () => {
  mem.clear();
  const today = NOW - 3600e3, yday = NOW - 30 * 3600e3, iso = t => new Date(t).toISOString();
  S.save('meetings', Array.from({ length: 30 }, (_, i) => ({ at: today + i, lines: [{ who: 'BULL', text: 'x' }] })));
  S.save('simcal', [{ at: iso(today), market: 'KRW-A' }, { at: iso(today), market: 'KRW-B' }, { at: iso(today + 60e3), market: 'KRW-A' }, { at: iso(yday), market: 'KRW-A' }]);
  S.save('preds', [{ at: iso(today + 120e3), src: 'SIM', market: 'KRW-C' }, { at: iso(today + 120e3), src: 'TEAM', market: 'KRW-C' }]);
  S.save('review', { last: '', day: '', count: 0, log: [{ at: iso(today), n: 5, skipped: true }] });
  let rows = jobRows(cfg(), { today: DAY }, NOW), t = k => rows.find(r => r.key === k).today.join(' / '), g = k => rows.find(r => r.key === k).grade;
  assert.match(t('BULL'), /회의 30번\+ 참석/);
  assert.match(t('SIM'), /시뮬 3번 돌림/);
  assert.doesNotMatch(t('ACE'), /복기/);
  assert.equal(g('SIM'), '문턱 채점 전 (표본 부족)');
  S.save('meetings', [{ at: yday, lines: [{ who: 'BULL' }] }, ...Array.from({ length: 29 }, (_, i) => ({ at: today + i, lines: [{ who: 'BULL' }] }))]);
  S.save('upGate', [{ at: today, kind: 'breakout', ok: true, ret: 1 }, { at: today, kind: 'breakout', ok: false, ret: -1 }]);
  rows = jobRows(cfg(), { today: DAY }, NOW);
  assert.match(t('BULL'), /회의 29번 참석$/);
  assert.match(g('SIM'), /박스 통과 [^ ]+\(1\) vs 막음 [^ ]+\(1\).*표본 부족/);
  assert.doesNotMatch(g('SIM'), /업비트/);
});
