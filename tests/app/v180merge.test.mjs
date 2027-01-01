// 🔀 v180 합치기: 💽 큰 저장소(A) + 🏆🤝 토너먼트·합의실(B)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const T = await import('../../app/js/tourney.js');
const C = await import('../../app/js/consensus.js');
const B = await import('../../app/js/backup.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
// 점수판 TEAM 줄 (하루 meets 회의 × perMeet 후보)
function world(days, meets = 40, perMeet = 5, seed = 3) {
  const R = rng(seed), out = [], T0 = Date.parse('2026-07-01T00:00:00+09:00');
  for (let d = 0; d < days; d++) for (let j = 0; j < meets; j++) {
    const at = new Date(T0 + d * 86400e3 + Math.floor((j + R() * 0.5) * 86400e3 / meets)).toISOString();
    for (let i = 0; i < perMeet; i++) {
      const sc = () => Math.max(-2, Math.min(2, Math.round(gauss(R) * 0.9)));
      const parts = { TARO: sc(), DIANA: sc(), NOVA: Math.round(gauss(R) * 0.6), LEVI: sc(), VIBE: Math.round(gauss(R) * 0.6), TAPE: sc(), Q: +R().toFixed(2) };
      const total = +(parts.TARO + parts.DIANA + parts.NOVA + parts.VIBE + parts.TAPE + parts.LEVI).toFixed(2);
      out.push({ src: 'TEAM', at, market: 'KRW-C' + Math.floor(R() * 40), total, need: 2.5, needBase: 2.5, parts, knn: +(gauss(R) * 0.15).toFixed(3), rk: { kpm: 0 }, xr: +(-0.1 + 0.9 * gauss(R)).toFixed(3) });
    }
  }
  return out;
}

test('🔀 💽 큰 저장소 열쇠: 🏆 하루 요약(tnDaily)은 큰 저장소 · 증명 상태는 💾 LEVER_KEYS', () => {
  assert.ok(S.IDB_KEYS.includes(T.DAILY_KEY));
  assert.ok(S.GUARD_LABEL[T.DAILY_KEY]);
  for (const k of [T.STATE_KEY, C.CN_KEY]) assert.ok(!S.IDB_KEYS.includes(k), `${k}: 작은 상태는 그대로`);
  for (const k of [T.DAILY_KEY, T.STATE_KEY, C.CN_KEY]) assert.ok(B.LEVER_KEYS.includes(k), k);
});

test('🔀 토너먼트·합의실은 store load()/save() 로만 읽고 씀 (큰 저장소 메모리가 원본)', () => {
  for (const f of ['app/js/tourney.js', 'app/js/consensus.js']) {
    const src = read(f);
    assert.doesNotMatch(src, /localStorage|indexedDB/, f);
    assert.match(src, /import \{[^}]*\bload\b[^}]*\} from '\.\/store\.js'/, f);
  }
  assert.match(read('app/js/tourney.js'), /import \{ preds \} from '\.\/journal\.js'/);
  assert.match(read('app/js/journal.js'), /export const preds = \(\) => load\('preds', \[\]\)/);
});

test('🔀 합의 숫자(cn·cnK·cnD)는 회의 예측 줄과 같이 predBatch 안에서 씀', () => {
  const eng = read('app/js/engine.js');
  const i = eng.indexOf('J.predBatch(() => { // ⚡ v178 이 회의의 예측 줄');
  assert.ok(i > 0);
  const j = eng.indexOf('\n', eng.indexOf('\n', i) + 1);
  assert.match(eng.slice(i, j), /recTeam\(\{.*cn: b\.cn, cnK: b\.cnK, cnD: b\.cnD/);
});

test('🔀 🏆 틱: 예측 30000줄(약 150일)에서도 틱마다 < 200ms · 필요한 날짜만 읽음', () => {
  mem.clear();
  const list = world(150).slice(-30000); assert.equal(list.length, 30000);
  const N0 = Date.parse(list.at(-1).at) + 2 * 86400e3;
  const lo = N0 - T.TN.rowDays * 86400e3;
  // 다른 검사와 같이 돌아 CPU 차례를 기다린 시간은 앱 속도가 아님 → 3번 재서 가장 덜 밀린 값 (한도 200ms 그대로)
  let worst = Infinity;
  for (let k = 0; k < 3 && !(worst < 200); k++) {
  mem.clear(); let w = 0;
  for (let i = 0; i < 8; i++) {
    const now = N0 + i * 11 * 60e3 + (i === 7 ? 7 * 3600e3 : 0);
    const c = process.cpuUsage(), t = performance.now(); const r = T.tnTick({}, now, { list }); const u = process.cpuUsage(c), ms = Math.min(performance.now() - t, (u.user + u.system) / 1e3);
    w = Math.max(w, ms);
    if (i === 0) assert.equal(r.trained, true);
    if (i === 7) assert.equal(r.trained, true, '6시간 뒤 다시 배움');
  }
  worst = Math.min(worst, w);
  }
  console.log(`  30000줄 틱 최악 ${worst.toFixed(0)}ms`);
  assert.ok(worst < 200, `${worst}ms`);
  const ds = T.tnDaily().map(x => x.d);
  assert.ok(ds.length > 0);
  assert.ok(ds.every(d => Date.parse(d + 'T00:00:00+09:00') + 86400e3 > lo), '62일보다 오래된 날짜는 안 걸음');
  // 마지막 닫은 날이 있으면 그 30일 전보다 오래된 줄은 아예 안 풂
  assert.ok(T.tnRows(list, lo).length < T.tnRows(list).length);
  mem.clear();
});
