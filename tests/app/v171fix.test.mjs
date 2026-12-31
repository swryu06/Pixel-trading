// 🔧 v171 검사 결과 반영: 증명 안 된 변경은 한쪽으로만 (가점·찬성은 막고 감점·반대는 그대로) · 회색 구간 · 구조 매수 · 복기 대화 증명
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const SB = await import('../../app/js/scorebar.js');
const F = await import('../../app/js/famcrit.js');
const R = await import('../../app/js/rescue.js');
const T = await import('../../app/js/talk.js');
const K = await import('../../app/js/kit.js');
const O = await import('../../app/js/owner.js');
const { JOBS } = await import('../../app/js/jobs.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const DAY = 86400e3, T0 = Date.parse('2026-12-01T01:00:00Z');
const iso = ms => new Date(ms).toISOString();

// ── 🌫 회색 구간 ─────────────────────────────────────────────────────────────
const gDays = (k, m, from = 0) => Array.from({ length: k }, (_, i) => ({ d: SB.dayAdd('2026-11-01', from + i), r: { neutral: { c: { gz: [3, 3 * (m + (i % 2 ? 0.05 : -0.05)), 0] } } } }));
const openGray = () => {
  const now = Date.parse('2026-12-20T03:00:00Z');
  let { s } = SB.grayStep(null, gDays(10, 0.3), 'neutral', now);
  const x = SB.grayStep(s, gDays(11, 0.3), 'neutral', now);
  assert.equal(x.change?.kind, 'gopen');
  return { s: x.s, now };
};

test('🌫 브레이크가 기준을 올리면 회색 구간은 바로 닫히고 증명 횟수 0 · 브레이크 풀린 뒤 새로 2번', () => {
  const { s, now } = openGray();
  assert.equal(s.from, '2026-11-11', '연 날짜를 기억');
  const b = SB.grayStep(s, gDays(12, 0.3), 'neutral', now, true);
  assert.equal(b.change.kind, 'gclose'); assert.equal(b.change.why, 'brake'); assert.equal(b.s.open, false); assert.equal(b.s.up, 0);
  assert.match(SB.changeText(b.change), /🛑 브레이크가 기준을 올려서/);
  // 브레이크 중엔 계속 닫힘 (증명 횟수도 안 쌓임)
  const b2 = SB.grayStep(b.s, gDays(13, 0.3), 'neutral', now, true); assert.equal(b2.change, null); assert.equal(b2.s.up, 0);
  // 풀린 뒤: 첫 확인은 1/2
  const u = SB.grayStep(b2.s, gDays(14, 0.3), 'neutral', now, false); assert.equal(u.change, null); assert.equal(u.s.up, 1);
  // 회의에 넘길 때도 브레이크가 실제로 올린 분위기는 빼요 (하루 확인 전이라도)
  const st = { gray: { neutral: { open: true }, risk_on: { open: true } }, br: { neutral: { b: 0.5 } } };
  assert.deepEqual(SB.grayOf({ grayZone: 'auto', passBrake: 'auto' }, st), { risk_on: true });
  assert.deepEqual(SB.grayOf({ grayZone: 'auto', passBrake: 'shadow' }, st), { risk_on: true, neutral: true }, '브레이크 그림자면 기준이 안 올라가 그대로');
});

test('🌫 연 뒤 새 날짜 3일↑ 평균이 + 가 아니면 닫힘 (예전 날짜가 많아도)', () => {
  F.setFamK(17); // 🐘 v187: 예전 11일 기록은 장치 17개 기준 경계값 (18개면 전체 증명이 먼저 풀림)
  try {
  const { s, now } = openGray();
  const after = [...gDays(11, 0.3), ...gDays(2, -0.05, 11)];
  const a = SB.grayStep(s, after, 'neutral', now); assert.equal(a.change, null, '2일은 아직');
  const b = SB.grayStep(a.s, [...gDays(11, 0.3), ...gDays(3, -0.05, 11)], 'neutral', now);
  assert.equal(b.change?.kind, 'gclose'); assert.equal(b.change.why, 'after'); assert.equal(b.change.B, 3);
  assert.ok(SB.grayTest([...gDays(11, 0.3), ...gDays(3, -0.05, 11)], 'neutral').ok, '전체 기록 증명은 아직 살아 있음');
  assert.match(SB.changeText(b.change), /연 뒤 3일간 샀다면 −0\.\d+%/);
  } finally { F.setFamK(null); }
});

test('🌫 하루 요약 gz 칸 = 기본 기준 바로 아래 줄만 (브레이크로 올린 기준 아래 줄은 안 섞음) · ⚙ 끔이면 증명 기록 지움', () => {
  const at = '2026-12-10T03:00:00.000Z';
  const r = SB.summarizeDay([
    { src: 'TEAM', at, market: 'KRW-A', total: 1.3, need: 1.5, needBase: 1.5, xr: 0.4, gz: 1 },
    { src: 'TEAM', at: '2026-12-10T05:00:00.000Z', market: 'KRW-B', total: 1.8, need: 2, needBase: 1.5, xr: -0.6, gz: 1 },
  ]).neutral;
  assert.deepEqual(r.c.gz, [1, 0.4, 0.16]);
  mem.clear();
  S.save(SB.BAR_KEY, { v: 1, last: '2026-12-18', gray: { neutral: { open: true, up: 0 } } });
  SB.barTick({ grayZone: 'off', passBrake: 'off' }, Date.parse('2026-12-20T03:00:00Z'), { list: [], oldOn: true });
  assert.equal(SB.barState().gray, undefined, '⚙ 끔 → 다시 켜면 새로 2번 증명');
  assert.match(read('js/engine.js'), /gzOpen = \(\(\) => \{ try \{ return SB\.grayOf\(this\.cfg\)\[res\.regime\] === true;/);
  assert.match(read('js/agents.js'), /const gOpen = ctx\.gray\?\.\[v\.regime\] === true && !bAdd/);
});

// ── 🔍 구조 매수: 회의 몫은 회의로 ─────────────────────────────────────────────
test('🔍 구조 매수: 몰림 빼기 전 합계가 문턱 위 · 이번 회의가 판단한 코인 · 열린 회색 구간 후보는 실전 매수 안 함', () => {
  const ctx = { cfg: { rescueBuy: 'auto', style: 'scalp', mode: 'dry' }, autoOn: false, scalpAuto: true, st: { positions: [], waits: [], pending: null } };
  const st = { mode: 'live', rv: 3, buys: [] };
  const x = { m: 'KRW-A', rs: { v: 1, rv: 3 }, sp: 0.7, tp: 1.2, total: 1.3, need: 1.5 };
  const no = o => R.methods.rescueNo.call(ctx, { ...x, ...o }, st, T0);
  assert.equal(no({}), '');
  assert.match(no({ t0: 1.6 }), /몰림 빼기 전 합계는 문턱 위/);
  assert.equal(no({ t0: 1.4 }), '');
  assert.match(no({ met: 1 }), /이번 회의가 이미 판단함/);
  assert.match(no({ gz: 1, go: 1 }), /열린 회색 구간/);
  assert.equal(no({ gz: 1 }), '', '닫힌 회색 구간은 예전 그대로');
  assert.match(read('js/rescue.js'), /const met = new Set\(\[res\?\.market, \.\.\.\(res\?\.others/);
});

// ── 🗣 복기 대화 ──────────────────────────────────────────────────────────────
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
function rows(n, { days = 10, eff = -0.6, seed = 1, dayShock = 0, start = T0 } = {}) {
  const r = prng(seed), out = [], pd = Math.ceil(n / days), shock = Array.from({ length: days + 1 }, () => gauss(r) * dayShock);
  for (let i = 0; i < n; i++) {
    const d = Math.floor(i / pd), at = start + d * DAY + (i % pd) * Math.floor(1380 / pd) * 60e3, hot = r() < 0.4, rsi = hot ? 72 + r() * 8 : 45 + r() * 20;
    out.push({ src: 'TEAM', at: iso(at), market: 'KRW-C' + (i % 7), xr: +(0.1 + (hot ? eff + shock[d] : 0) + gauss(r) * 0.5).toFixed(3), total: 1, needBase: 1, parts: { TAPE: 1 }, rk: { rsi: +rsi.toFixed(1) } });
  }
  return out;
}
const RSI = T.parseRule('rsi >= 70 => worse').rule;
const KST0 = Date.parse('2026-11-30T15:30:00Z'); // 한국 00:30 (하루 충격이 한국 날짜와 맞게)

test('🗣 증명은 날짜로 묶어 셈 (같은 날 묶음은 닮음) · 하루 충격만 큰 세계는 증명 안 됨 · 교훈이 많으면 기준을 올림', () => {
  const ok = T.proveRule(RSI, T.talkPoints(rows(200)));
  assert.ok(ok.ok, JSON.stringify(ok)); assert.ok(ok.days >= 8 && ok.crit >= 2);
  // 평균 효과 0 + 날마다 크게 흔들리는 조건: 묶음 Welch 는 자주 우연 증명하지만 날짜 t 는 약 1%
  let hit = 0; for (let s = 1; s <= 60; s++) if (T.proveRule(RSI, T.talkPoints(rows(200, { eff: 0, dayShock: 0.8, seed: s, start: KST0 }))).ok) hit++;
  assert.ok(hit <= 3, `우연 증명 ${hit}/60`);
  const one = T.proveRule(RSI, T.talkPoints(rows(200)), 0, 1), many = T.proveRule(RSI, T.talkPoints(rows(200)), 0, 20);
  assert.ok(many.crit > one.crit, `기준 ${one.crit} → ${many.crit}`);
  // 만든 뒤 맞은 묶음이 모자라면 아직
  const pts = T.talkPoints(rows(200)), late = T.proveRule(RSI, pts, T0 + 9 * DAY);
  assert.equal(late.ok, false); assert.match(late.why, /만든 뒤 맞은 묶음/);
});

test('🗣 그림자 → 증명은 새 날짜로 2번 연속 (30분마다 같은 자료는 한 번) · 만료된 교훈은 또 나와도 다시 안 만듦', () => {
  const c = { kind: 'loss', name: '에이', pct: -0.8 }, crew = { wrong: [{ k: 'TAPE' }], right: { k: 'DIANA' } };
  const { ls } = T.addLesson([], RSI, c, crew, T0 - DAY);
  const p10 = T.talkPoints(rows(200)), p11 = T.talkPoints(rows(220, { days: 11 }));
  assert.equal(T.recheckLessons(ls, p10, T0 + 20 * DAY).length, 0); assert.equal(ls[0].st, 'shadow'); assert.equal(ls[0].up, 1);
  assert.equal(T.recheckLessons(ls, p10, T0 + 20 * DAY + 30 * 60e3).length, 0, '같은 날짜 자료는 두 번째로 안 셈'); assert.equal(ls[0].up, 1);
  const ch = T.recheckLessons(ls, p11, T0 + 21 * DAY);
  assert.equal(ch[0]?.[0], 'up'); assert.equal(ls[0].st, 'proven');
  T.recheckLessons(ls, T.talkPoints(rows(200, { eff: 0.4, seed: 5 })), T0 + 22 * DAY); assert.equal(ls[0].st, 'expired');
  const again = T.addLesson(ls, { ...RSI }, c, crew, T0 + 23 * DAY);
  assert.equal(again.dup, true); assert.equal(again.ls.length, 1); assert.equal(again.l.st, 'expired');
});

test('🗣 ⚙ 한도 0 = 끔: 다시 증명도 안 하고 경우도 안 씀 (다시 켜면 대화) · 깨진 기억은 사본을 남김', async () => {
  mem.clear();
  S.save('preds', rows(220, { days: 11 }));
  S.save(T.TALK_KEY, { since: 0, lessons: [{ id: 'a', at: T0 - DAY, st: 'shadow', up: 1, lk: '2026-12-10', rule: RSI }], done: [], log: [], chk: 0 });
  const said = [], logs = [];
  const e = Object.assign(Object.create(T.methods), { said, logs, cfg: { reviewTalkCap: 0 }, st: { day: { aiKRW: 0 } }, llm: { ready: true, ask: async () => assert.fail('AI 부름') }, ui: { say: (k, t) => said.push([k, t]) }, log: m => logs.push(m), ph: () => ({ kst: { date: '2026-12-21' } }) });
  assert.equal(await e.talkMaybe(), null);
  assert.equal(said.length, 0); assert.equal(T.talkState().lessons[0].st, 'shadow', '끈 동안 증명 안 함'); assert.equal(T.talkState().chk, 0);
  assert.deepEqual(T.talkLines({ reviewTalkCap: 0 }), []);
  // 깨진 기억
  mem.set('pt.' + T.TALK_KEY, '{깨짐');
  e.cfg = { reviewTalkCap: 300 };
  await e.talkMaybe();
  assert.equal(JSON.parse(mem.get('pt.talkMem.bad')).raw, '{깨짐'); assert.match(logs.join('\n'), /공유 기억 기록이 깨져/);
});

test('🗣 말·카드: 조사 없이 "제 점수: +1" · 카드 머리에 방향별 t · 상태는 교훈 앞 · 📸 줄 · 접기 칩 · 수빈 장치 · 비용표 이름', () => {
  assert.equal(T.codeLine({ k: 'TAPE', s: 1 }, false, {}), '제 점수: +1. 이번엔 틀렸어요.');
  assert.equal(T.codeLine({ k: 'ACE', v: 'HOLD', conf: 60 }, true, {}), '제 결정: 관망(매수 확신 60%). 이번엔 맞았어요.');
  assert.doesNotMatch(T.codeLine({ k: 'TC', s: 3 }, false, {}), /였어요/);
  const st = { lessons: [{ id: 'a', at: T0, st: 'shadow', rule: RSI, src: 'loss', name: '에이', pf: { n: 30, nOut: 40, days: 9, diff: -0.3, t: -1.1, crit: 2.9, nA: 5, up: 1, why: '우연일 수 있음' } }], log: [] };
  const html = T.talkCard({}, st, T0);
  assert.match(html, /덜 벌었음: t ≤ −기준 · 더 벌었음: t ≥ 기준/); assert.match(html, /white-space:nowrap">\[그림자\]<\/b> 5분봉 RSI/);
  assert.doesNotMatch(html, /<th>상태<\/th>/); assert.match(html, /\(기준 2\.9\)/); assert.match(html, /증명 1\/2번/);
  const kit = T.talkKit({}, st, T0); assert.equal(kit[0], '✓ 켬'); assert.match(kit[1], /교훈 그림자 1 · 증명 0 · 만료 0/);
  assert.equal(T.talkKit({ reviewTalkCap: 0 }, st, T0)[0], '⚙ 끔');
  const row = K.kitRows({ ...S.DEFAULT_SETTINGS }, {}).find(r => r.at(-1) === 'talk'); assert.ok(row && !/undefined|NaN/.test(row.join(' ')));
  assert.equal(O.FOLD_KIT.talkcard, 'talk'); assert.ok(JOBS.CHIEF.devices.includes('talk'));
  const M = read('js/main.js'); assert.match(M, /const costName = w =>/); assert.doesNotMatch(M, /row\(esc\(nameOf\(w\)\)/); assert.match(M, /map\(\(\[w\]\) => costName\(w\)\)/);
  assert.match(read('index.html'), /name="reviewTalkCap" type="number" step="50" min="0"><\/label>(?:<span><\/span>|<label>📈 아이\(주식 AI\) 하루 한도[^<]*<input name="stockAiBudgetKRW"[^>]*><\/label>)<\/div>/);
});
