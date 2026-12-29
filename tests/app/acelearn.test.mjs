// 🧪 v228.x 승우 지난 실수 · 📈 승우 결재 성적표 · 확신도 자동 (대표님 결정 '17, 20')
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/acelearn.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-28T03:00:00Z'); // KST 12:00
const H = 3600e3;
// 관망 성적표 줄 (k 'ace' 관망 · 'buy' 산다) · g = [30분, 60분, 최고]
const row = (m, agoH, k, g30, x = {}) => ({ m: 'KRW-' + m, at: NOW - agoH * H, px: 100, rt: 0.2, k, c: k === 'buy' ? [] : ['resistance'], ...(g30 == null ? {} : { g: [g30, g30, 1] }), ...x });

// ── 17 🧪 지난 실수 ───────────────────────────────────────────────────
test('🧪 지난 실수: 최근 3일 · 같은 모드 · 채점 끝난 승우 관망만 · +1%↑ 2줄 + −1%↓ 1줄 · 3줄 · 60자 안', () => {
  const rows = [
    row('AAA', 2, 'ace', 1.5), row('BBB', 5, 'ace', 2.4), row('CCC', 7, 'ace', 1.1), // 오른 3 → 큰 2개
    row('DDD', 3, 'ace', -1.8), row('EEE', 4, 'ace', -1.2), // 내린 2 → 가장 큰 1개
    row('FFF', 1, 'ace', null), // 채점 전 (미래 값 없음)
    row('GGG', 80, 'ace', 5), // 3일 밖
    row('HHH', 2, 'ace', 3, { b: 1 }), // 그 뒤 실제로 삼
    row('III', 2, 'ace', 3, { c: ['below_bar'] }), // 🎚 기준 아래 (승우는 산다였음)
    row('JJJ', 2, 'ace', 3, { md: 'live' }), // 다른 모드
    row('KKK', 2, 'buy', 3), row('LLL', 2, 'risk', 3), // 승우 관망 아님
  ];
  const c = L.alMissCases(rows, { mode: 'dry' }, NOW);
  assert.deepEqual(c.up.map(r => r.m), ['KRW-BBB', 'KRW-AAA']); assert.deepEqual(c.dn.map(r => r.m), ['KRW-DDD']);
  const t = L.alMissText(rows, {}, NOW), ln = t.split('\n');
  assert.equal(ln.length, 3); for (const l of ln) assert.ok(l.length <= 60, l);
  assert.equal(ln[0], '🧪 지난 관망 12/28 BBB(바로 위 저항): 30분 +2.40% 놓침');
  assert.match(ln[2], /DDD\(.+\): 30분 -1\.80% 피함$/);
  assert.deepEqual(L.alMissCases(rows, { mode: 'live' }, NOW).up.map(r => r.m), ['KRW-JJJ'], '실전은 실전 줄만');
  assert.equal(L.alMissText([row('AAA', 2, 'ace', 0.5), row('BBB', 2, 'ace', -0.5)], {}, NOW), '', '±1% 안 되면 없음');
  const long = L.alMissLine({ m: 'KRW-ABCDEFGHIJKLMNOP', at: NOW, g: [12.345], c: ['made_up_long_code_x'] }, true);
  assert.ok(long.length <= 60);
});
test('🧪 지시문 줄: 10분 기억 · 끄면 없음 · 승우 결재 user 끝에만 (system 그대로)', () => {
  L.alMissReset();
  localStorage.setItem('pt.holdBook', JSON.stringify({ v: 1, rows: [row('AAA', 2, 'ace', 1.5)] }));
  const a = L.alMissBlock({}, NOW); assert.match(a, /AAA/);
  localStorage.setItem('pt.holdBook', JSON.stringify({ v: 1, rows: [row('ZZZ', 2, 'ace', 1.5)] }));
  assert.equal(L.alMissBlock({}, NOW + 9 * 60e3), a, '10분 안은 기억');
  assert.match(L.alMissBlock({}, NOW + 11 * 60e3), /ZZZ/);
  assert.equal(L.alMissBlock({ aceMiss: 'off' }, NOW), '');
  const ag = read('app/js/agents.js');
  assert.match(ag, /const mxA = skip \? '' : \(\(\) => \{ try \{ return alMissBlock\(ctx\.cfg\); \}/);
  assert.match(ag, /\$\{lmA \? `\\n\\n\$\{lmA\}` : ''\}\$\{mxA \? `\\n\\n\$\{mxA\}` : ''\}\$\{mwUser\(ctx\)\}`/);
  assert.equal((ag.match(/alMissBlock\(/g) || []).length, 1, '회의 결재 한 곳만');
  localStorage.removeItem('pt.holdBook'); L.alMissReset();
});

// ── 20 📈 성적표 ──────────────────────────────────────────────────────
test('📈 성적표: 날마다 · 7일 · 산다 vs 관망 · 놓친 +1%↑ · 폰 묶음 작게 · 받기 검사', () => {
  const rows = [row('A', 1, 'buy', 0.4), row('B', 2, 'buy', -0.2), row('C', 1, 'ace', 1.2), row('D', 2, 'ace', -0.4), row('E', 30, 'ace', 0.6), row('F', 30, 'buy', null), row('G', 200, 'ace', 9)];
  const x = L.alSum({ minConfidence: 50 }, NOW, { rows, st: { last: { d: '2026-12-28', f: 50, t: 45 } } });
  assert.deepEqual(x.t, [2, 0.1, 3, 0.47, 1]);
  assert.deepEqual(x.d[0], ['12/28', 2, 0.1, 2, 0.4, 1]); assert.deepEqual(x.d[1], ['12/27', 0, null, 1, 0.6, 0]);
  assert.equal(x.c, 50); assert.equal(x.on, 1); assert.deepEqual(x.x, ['12-28', 50, 45]);
  assert.equal(L.alSum({ aceAggr: 'off' }, NOW, { rows }).on, 0, '🔥 끄면 자동 꺼짐');
  const big = Array.from({ length: 400 }, (_, i) => row('X' + i, (i % 160) + 1, i % 2 ? 'buy' : 'ace', (i % 7) - 3));
  const s = L.alSum({ minConfidence: 50 }, NOW, { rows: big }); assert.ok(JSON.stringify(s).length <= 1500, JSON.stringify(s).length);
  const v = L.alIn(JSON.parse(JSON.stringify(x))); assert.deepEqual(v.t, x.t); assert.deepEqual(v.d, x.d);
  assert.equal(L.alIn(null), null); assert.equal(L.alIn({ d: 'x' }), null);
  assert.deepEqual(L.alIn({ t: ['a', 'b', -3], d: [['12/28', 1, 'x']] }).t, [0, null, 0, null, 0]);
  const h = L.alCard(v);
  assert.match(h, /📈 7일 승우 산다 \+0\.10% \(2\) · 관망 \+0\.47% \(3\) · 관망이 놓친 \+1%↑ 1/); assert.match(h, /마지막 12-28 50→45/);
  assert.match(L.alCard(null), /아직/); assert.doesNotMatch(L.alCard({ ...v, d: [['<b>', 0, null, 0, null, 0]] }), /<b>/);
});

// ── 20 🎚 확신도 자동 ─────────────────────────────────────────────────
const many = (k, n, g, h0 = 1) => Array.from({ length: n }, (_, i) => row(k + i, h0 + i * 0.1, k === 'B' ? 'buy' : 'ace', g));
test('🎚 판단: 관망 40줄 평균 > +0.10% · 산 것보다 높음 → −5 (45 까지) · 산 것 20줄 < −0.10% → +5 (60 까지) · 먼저 돈 지키기 · 45~60 밖 안 건드림', () => {
  const up = [...many('H', 40, 0.3), ...many('B', 20, 0.05)];
  let r = L.alTuneCalc(up, { minConfidence: 50 }, NOW); assert.deepEqual([r.from, r.to], [50, 45]); assert.equal(r.why, '관망이 놓친 평균 +0.30%');
  assert.equal(L.alSay(r), '📈 승우 확신도 50→45: 관망이 놓친 평균 +0.30%');
  assert.equal(L.alTuneCalc(up, { minConfidence: 45 }, NOW).to, 45, '최소 45');
  assert.equal(L.alTuneCalc([...many('H', 39, 0.3), ...many('B', 20, 0.05)], { minConfidence: 50 }, NOW).to, 50, '40줄 안 되면 그대로');
  assert.equal(L.alTuneCalc([...many('H', 40, 0.3), ...many('B', 20, 0.4)], { minConfidence: 50 }, NOW).to, 50, '산 것이 더 나으면 그대로');
  assert.equal(L.alTuneCalc([...many('H', 40, 0.08)], { minConfidence: 50 }, NOW).to, 50, '+0.10% 안 넘으면 그대로');
  const dn = [...many('H', 40, 0.3), ...many('B', 20, -0.2)];
  r = L.alTuneCalc(dn, { minConfidence: 45 }, NOW); assert.deepEqual([r.from, r.to], [45, 50], '산 것 손해가 먼저');
  assert.equal(L.alTuneCalc(dn, { minConfidence: 60 }, NOW).to, 60, '최대 60');
  assert.equal(L.alTuneCalc(dn, { minConfidence: 70 }, NOW).to, 70, '직접 고른 70 그대로');
  assert.equal(L.alTuneCalc(many('H', 40, 0.3).map(x => ({ ...x, md: 'live' })), { minConfidence: 50 }, NOW).to, 50, '다른 모드 줄은 안 셈');
});
test('🎚 하루 한 번 · 09시 뒤 첫 회의 · ⚙ 저장 · 콘솔 한 줄 · 🔥 끄면 되돌림 · 직접 바꾸면 멈춤', () => {
  mem.clear();
  const saved = []; const o = rows => ({ force: 1, rows, settings: () => ({ minConfidence: saved.at(-1) ?? 50 }), saveSettings: c => saved.push(c.minConfidence) });
  const said = []; const eng = { cfg: { minConfidence: 50 }, ui: { say: (w, t) => said.push(t) } };
  const up = [...many('H', 40, 0.3), ...many('B', 20, 0.05)];
  assert.equal(L.alStep(eng, Date.parse('2026-12-27T23:30:00Z') /* KST 08:30 */, o(up)), null, '09시 전');
  const r = L.alStep(eng, NOW, o(up));
  assert.deepEqual([r.from, r.to], [50, 45]); assert.equal(eng.cfg.minConfidence, 45); assert.deepEqual(saved, [45]);
  assert.deepEqual(said, ['📈 승우 확신도 50→45: 관망이 놓친 평균 +0.30%']);
  assert.equal(L.alStep(eng, NOW + H, o(up)), null, '같은 날 한 번'); assert.equal(eng.cfg.minConfidence, 45);
  assert.deepEqual([L.alState().cur, L.alState().base], [45, 50]);
  // 🔥 끄면 되돌림 (끔이면 50 → 60)
  eng.cfg = { minConfidence: 45, aceAggr: 'off' };
  const b = L.alStep(eng, NOW + 2 * H, o(up)); assert.deepEqual([b.from, b.to], [45, 60]); assert.equal(eng.cfg.minConfidence, 60);
  assert.match(said.at(-1), /자동 끔: 45→60 되돌림/); assert.equal(L.alState().cur, undefined);
  assert.equal(L.alStep(eng, NOW + 3 * H, o(up)), null, '끔이면 자동 안 함');
  // 다음 날 · 자동 끔 칸
  eng.cfg = { minConfidence: 50, aceTune: 'off' }; assert.equal(L.alStep(eng, NOW + 24 * H, o(up)), null);
  // 직접 바꾸면 따라가기 멈춤
  eng.cfg = { minConfidence: 50 }; L.alStep(eng, NOW + 24 * H, o(up)); assert.equal(eng.cfg.minConfidence, 45);
  eng.cfg.minConfidence = 55; L.alStep(eng, NOW + 25 * H, o(up)); assert.equal(L.alState().cur, undefined, '직접 바꾼 값');
  // ↩ 🔥 쉬는 중(자동 되돌림): 자동 안 함 · 50 으로만 되돌림 (60 은 aceaggr 가 쉼 동안만 씀 → 쉼 끝나면 다시 50)
  eng.cfg = { minConfidence: 50 }; L.alStep(eng, NOW + 48 * H, o(up)); assert.equal(eng.cfg.minConfidence, 45);
  S.save('aceAggrSt', { rest: { at: NOW, until: NOW + 100 * H } });
  const rr = L.alStep(eng, NOW + 49 * H, o(up)); assert.deepEqual([rr.from, rr.to], [45, 50], '쉼 → 50');
  assert.equal(L.alStep(eng, NOW + 72 * H, o(up)), null, '쉬는 동안 자동 안 함'); assert.equal(eng.cfg.minConfidence, 50);
  S.save('aceAggrSt', {});
  // ⚙ 저장 때 되돌림 (alSync)
  const st = { cur: 45, base: 50 };
  assert.equal(L.alSync({ aceAggr: 'off', minConfidence: 45 }, 45, st).minConfidence, 60);
  assert.equal(L.alSync({ aceTune: 'off', minConfidence: 45 }, 45, st).minConfidence, 50);
  assert.equal(L.alSync({ aceTune: 'off', minConfidence: 45 }, 50, st).minConfidence, 45, '같은 저장에서 직접 바꿈');
  assert.equal(L.alSync({ minConfidence: 45 }, 45, st).minConfidence, 45, '켜져 있으면 그대로');
  mem.clear();
});
test('🎚 엔진: 회의 자료 앞에서 한 번 · 오토도 자동 기준을 따름 (직접 고른 70 그대로)', () => {
  mem.clear();
  localStorage.setItem('pt.aceLearnSt', JSON.stringify({ cur: 45, base: 50, day: L.kd(Date.now()) }));
  let n = 0;
  class E { constructor() { this.cfg = { minConfidence: 45 }; this.st = { auto: { on: true, minConf: 50 } }; } get autoOn() { return !!this.st.auto?.on; } baseConf() { return this.cfg.minConfidence; } needConf() { return this.autoOn ? Math.max(this.baseConf(), this.st.auto.minConf) : this.baseConf(); } meetCtx() { n++; return { cfg: this.cfg }; } }
  L.alInstall(E); L.alInstall(E);
  const e = new E();
  assert.equal(e.needConf(), 45);
  e.st.auto.minConf = 70; assert.equal(e.needConf(), 70);
  e.st.auto.minConf = 55; assert.equal(e.needConf(), 55, '오토를 55 로 직접 켰으면 그대로');
  e.st.auto.minConf = 50; e.cfg = { minConfidence: 45, aceTune: 'off' }; assert.equal(e.needConf(), 50, '자동 끔이면 예전 그대로');
  e.cfg = { minConfidence: 45 }; e.meetCtx(); assert.equal(n, 1); assert.equal(e.cfg.minConfidence, 45, '오늘 이미 봄');
  mem.clear();
});

// ── ⚙ 네 곳 · 옮기기 · 백업 · 📋 · SW · ☁️ · README · 고정 파일 ─────────
test('⚙ 네 곳 · 옮기기 · 💾 · 📋 · SW · ☁️ · README · 고정 파일 안 건드림', async () => {
  for (const k of ['aceMiss', 'aceTune']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'live');
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="live">`));
    assert.match(read('app/js/settingsui.js'), new RegExp(`^\\s*${k}: \\['proof', `, 'm'));
  }
  assert.equal(S.DEFAULT_SETTINGS.alV1, 1);
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['aceMiss', 'aceTune'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = c\[k\] === 'off' \? 'off' : 'live';/);
  assert.match(m, /for \(const k of \['aceMiss', 'aceTune'\]\) if \(f\.elements\[k\]\) c\[k\] = f\.elements\[k\]\.value === 'off' \? 'off' : 'live';/);
  assert.match(m, /alSync\(c, B\.minConfidence\);[^\n]*\n\s*S\.agSync\(c, B\.aceAggr, B\.minConfidence\);/, 'agSync 앞에서 되돌림');
  { const st = { cur: 50, base: 55 }, c = L.alSync({ aceAggr: 'off', minConfidence: 50 }, 50, st); S.agSync(c, 'live', 50); assert.equal(c.minConfidence, 55, '자동 전 직접 고른 55 로 (agSync 가 60 으로 안 바꿈)'); }
  { const st = { cur: 45, base: 50 }, c = L.alSync({ aceAggr: 'off', minConfidence: 45 }, 45, st); S.agSync(c, 'live', 45); assert.equal(c.minConfidence, 60); }
  assert.match(m, /el\.innerHTML = alCard\(alNow\(\), esc\)/);
  assert.match(read('app/index.html'), /<div id="abcard"><\/div><\/div>\n\s*<div class="px card"><h2>📈 승우 결재 성적표/);
  assert.deepEqual(S.alFixS({}), { aceMiss: 'live', aceTune: 'live', alV1: 1 });
  assert.equal(S.alFixS({ aceTune: 'off' }).aceTune, 'off', '직접 고른 끔 그대로');
  localStorage.setItem('pt.settings', JSON.stringify({ aceMiss: 'x' })); assert.equal(S.alMigrate(), true);
  assert.deepEqual(JSON.parse(localStorage.getItem('pt.settings')), { aceMiss: 'live', aceTune: 'live', alV1: 1 }); assert.equal(S.alMigrate(), false);
  const B = await import('../../app/js/backup.js');
  assert.ok(B.LEVER_KEYS.includes('aceLearnSt'));
  assert.match(read('app/js/backup.js'), /if \(!\(o\.alV1 >= 1\)\) alFixS\(o\);/);
  assert.match(read('app/sw.js'), /'js\/acelearn\.js'/);
  const PB = await import('../../app/js/proofboard.js');
  for (const id of ['aceMiss', 'aceTune']) { const ln = PB.pbLanes().find(l => l.id === id); assert.ok(ln, id); assert.equal(ln.set, id); }
  assert.equal(PB.pbLanes().find(l => l.id === 'aceTune').state({ cfg: { aceAggr: 'off' }, now: NOW }), 'rest');
  assert.equal(PB.pbLanes().find(l => l.id === 'aceMiss').state({ cfg: { aceMiss: 'off' }, now: NOW }), 'off');
  assert.match(read('app/js/srvhost.js'), /al: \(\(\) => \{ try \{ return alSlim\(cfg, now\) \|\| undefined;/);
  assert.match(read('app/js/viewer.js'), /st\.al = alIn\(M\.al\)/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/acelearn\.js'\)\.then\(m => m\.alInstall\(Engine\)\)/);
  assert.match(read('app/js/holdbook.js'), /\.\.\.\(cfg\.mode === 'live' \|\| cfg\.mode === 'hand' \? \{ md: cfg\.mode \} : \{\}\)/);
  const md = read('app/README.md'); assert.ok(/^## v228\.\S+ 🧪 승우 지난 실수 · 📈 승우 성적표·확신도 자동$/m.test(md), 'README 절 (👯 v228.166 합침: 맨 앞 절은 다른 기능일 수 있음)');
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/acelearn|aceMiss|aceTune/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  assert.doesNotMatch(read('app/js/acelearn.js'), /claude-|haiku-\d|sonnet-\d|opus-\d|fable/i, '모델 이름 없음');
});
