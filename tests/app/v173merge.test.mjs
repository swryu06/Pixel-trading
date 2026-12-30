// 🔀 v173 합치기 (v172 위에): 💱 매수호가 대기 대상 ↔ 🎲 lr · 🌫 회색 · 🎲 시완 추천 · 🕒 시간대 쉼 ↔ 모든 새 매수 길 · 저장 키·바닥
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const MK = await import('../../app/js/maker.js');
const HG = await import('../../app/js/hourgate.js');
const SC2 = await import('../../app/js/scene2.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

test('💱 매수호가 대기 대상: 🎲 lr · 🌫 회색 · 🎲 시완 추천(보통 회의) 매수는 됨 · 구조·빠른·뉴스·대기 작전은 아님', () => {
  assert.equal(MK.makerOk({ via: 'meet', lr: 1 }), true);
  assert.equal(MK.makerOk({ via: 'meet', gray: 1 }), true);
  assert.equal(MK.makerOk({ via: 'remeet', lr: 1 }), true);
  assert.equal(MK.makerOk({ via: 'manual' }), true);
  for (const via of ['rescue', 'fast', 'news', 'theme', 'wait', 'wbreak', 'timing', 'upbit', 'binance', 'breakout']) assert.equal(MK.makerOk({ via }), false, via);
  assert.equal(MK.makerOk({ via: 'meet', gray: 1, probe: true }), false);
  assert.equal(MK.makerOk({ via: 'meet', lr: 1, px0: 100 }), false);
});

test('🕒 시간대 쉼: 코인이 정해진 매수 길(회의 결재·lr·회색·시완 추천 모두 propose/approveNow)은 막고 · 후보 고르기(noHour)는 안 막음', () => {
  const fake = { brakeLevel: 'normal', down: null, st: {}, cfg: { mode: 'dry' }, hourPaused: () => '🕒 이 시간대 새 매수 쉼', equity() { throw new Error('시간대 지나 다음 검사'); } };
  assert.match(Engine.prototype.block.call(fake, {}, 'KRW-AAA'), /🕒/);
  assert.throws(() => Engine.prototype.block.call(fake, {}, 'KRW-AAA', null, true, true), /시간대 지나 다음 검사/); // noHour: 쉼을 건너뛰고 다음 검사로
  const eng = read('js/engine.js');
  assert.match(eng, /const block = this\.blockOrd\(ph, res\.market, scoutPos \|\| lotOf, !!scoutPos\?\.scout\);/); // 🤝 v228.32 코드 몫은 skipPos // propose (lr · 회색 · 시완 추천 · 구조 매수)
  assert.match(eng, /const block = this\.blockOrd\(ph, p\.market, scoutPos \|\| lotOf, wasScout\);/); // 🤝 v228.32 // approveNow
  assert.match(eng, /const block = this\.blockOrd\(ph, w\.market\);/); // 대기 작전 (회색 후보 작전 포함)
});

test('💾 저장 키 따로 · 바닥: 장면(scene2) · 매수호가 기록(makerLog) · 상태는 서로 안 겹침', () => {
  const keys = [MK.LOG_KEY, MK.DAILY_KEY, MK.STATE_KEY, HG.DAILY_KEY, HG.STATE_KEY, SC2.SC2.key, SC2.SC2.seenKey, SC2.SC2_STATE];
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(S.SHRINK_FLOOR.scene2, 1500); assert.equal(S.SHRINK_FLOOR.makerLog, 200);
  assert.ok(S.CACHE_FIRST.includes('scene2') && !S.CACHE_FIRST.includes('makerLog'));
});

test('📦 합친 버전: 서비스 워커 pt-v198 · v172·v173 모듈 · ⚙ 4개 + 2개', () => {
  const sw = read('sw.js'); assert.match(sw, /^const V = 'pt-v228.212';$/m);
  for (const f of ['scene2', 'simup', 'maker', 'hourgate']) assert.match(sw, new RegExp(`'js/${f}\\.js'`));
  const html = read('index.html');
  for (const n of ['simLow', 'scene2', 'simPick', 'makerBuy', 'hourGate', 'grayZone']) assert.match(html, new RegExp(`name="${n}"`));
  assert.equal(S.DEFAULT_SETTINGS.makerBuy, 'auto'); assert.equal(S.DEFAULT_SETTINGS.hourGate, 'auto');
});
