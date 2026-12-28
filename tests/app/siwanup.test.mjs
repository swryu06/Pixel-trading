// 🎲 v228.x 시완 업그레이드: 🚧 흔들림 거르기 (⚙ shakeGate) · 📈 장면 기대 수익 예측 (⚙ sceneEv)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const W = await import('../../app/js/siwanup.js');
const C = await import('../../app/js/candscene.js');
const A = await import('../../app/js/agents.js');
const M = await import('../../app/js/market.js');
const AN = await import('../../app/js/analog.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const ML = await import('../../app/js/meetlog.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const t0 = Date.parse('2026-12-20T00:00:00Z');
const simOf = (pn, extra = {}) => ({ stopPct: 0.6, stopMap: { recommend: 0.6, rows: [{ stop: 0.4, pNoise20: 60, pNoiseRaw: 55 }, { stop: 0.6, pNoise20: pn + 5, pNoiseRaw: pn }] }, ...extra });

test('🚧 흔들림 확률: 채점 줄과 같은 값 (추천 손절 줄 · 보정 전) · 35%↑ 거름 · 35% 아래·끔·쉼은 안 거름', () => {
  mem.clear(); W._shReset();
  assert.equal(W.shakeP(simOf(40)), 40);
  assert.equal(W.shakeP({ stopPct: 0.5, stopMap: { recommend: null, rows: [{ stop: 0.4, pNoise20: 50 }, { stop: 0.6, pNoise20: 33 }] } }), 33, '추천 없으면 손절 이상 첫 줄');
  assert.equal(W.shakeP({}), null);
  const row = { market: 'KRW-A', cnK: 2, cnV: 5, total: 2 };
  assert.deepEqual(W.shGate({ cfg: {}, row, pick: { sim: simOf(40) } }), { p: 40 });
  assert.equal(W.shGate({ cfg: {}, row, pick: { sim: simOf(34) } }), null);
  assert.equal(W.shGate({ cfg: { shakeGate: 'off' }, row, pick: { sim: simOf(80) } }), null);
  S.save(W.SH.st, { rest: { until: Date.now() + 3600e3, at: Date.now() } });
  assert.equal(W.shPhase({}), 'rest');
  assert.equal(W.shGate({ cfg: {}, row, pick: { sim: simOf(80) } }), null, '쉬는 중엔 안 거름');
  mem.clear();
});

test('🚧 예외: 사요 5↑ · 💪 압도적 합의 · 🪑 바꾼 자리는 그대로 회의', () => {
  mem.clear();
  const pick = { sim: simOf(50) };
  assert.equal(W.shGate({ cfg: {}, row: { market: 'KRW-A', cnK: 5, cnV: 7, total: 1 }, pick }), null, '사요 5');
  assert.equal(W.shExempt({}, { market: 'KRW-A', cnK: 4, cnV: 5, total: 4.2 }, null), 's4', '💪 사요 4 · 안 사요 1 · 4점');
  assert.equal(W.shGate({ cfg: {}, row: { market: 'KRW-A', cnK: 4, cnV: 5, total: 4.2 }, pick }), null);
  assert.equal(W.shGate({ cfg: {}, row: { market: 'KRW-A', cnK: 1, cnV: 5, total: 1 }, pick, M: { q: { 'KRW-A': 'y' } } }), null, '🪑 바꾼 자리');
  assert.deepEqual(W.shGate({ cfg: {}, row: { market: 'KRW-A', cnK: 1, cnV: 5, total: 1 }, pick, M: { o: { 'KRW-A': 'n' } } }), { p: 50 }, '보통 자리는 거름');
});

const cal = (n, p, hitRate, from = t0) => Array.from({ length: n }, (_, i) => ({ at: new Date(from + i * 60e3).toISOString(), market: 'KRW-X', pNoise: p, ret30: 0.1, hit20: (i % 20) < Math.round(20 * hitRate) }));
test('🚧 늘 확인: 35%↑ 칸 최근 100건(40↑) 실제 < 30% 면 3일 쉼 · 대표님 칸(예측 39 · 실제 45)은 그대로', () => {
  mem.clear(); W._shReset();
  const own = [...cal(127, 39, 0.45), ...cal(300, 12, 0.05)];
  const c = W.shCal(own); assert.equal(c.n, 100); assert.ok(c.real >= 40);
  assert.equal(W.shStep({}, t0 + 864e5, { rows: own, force: true }).rest, undefined);
  assert.equal(W.shStep({}, t0 + 864e5, { rows: cal(39, 40, 0.1), force: true }).rest, undefined, '40건 전엔 판단 안 함');
  const st = W.shStep({}, t0 + 864e5, { rows: cal(60, 40, 0.2), force: true });
  assert.ok(st.rest && st.rest.until === t0 + 864e5 + 3 * 864e5);
  assert.equal(W.shPhase({}, t0 + 2 * 864e5), 'rest'); assert.equal(W.shPhase({}, t0 + 5 * 864e5), 'live');
  // 쉼 뒤에는 쉼 시작 뒤 줄로만 다시 봄 (예전 나쁜 줄로 바로 다시 쉬지 않음)
  assert.equal(W.shStep({}, t0 + 5 * 864e5, { rows: cal(60, 40, 0.2), force: true }).rest.at, t0 + 864e5);
  mem.clear();
});

test('🚧 거른 후보 기록 · 같은 스캔 채점 줄로 20·30분 \'샀다면\' (비용 뺌) · 카드 줄', () => {
  mem.clear(); W._swReset();
  const now = t0 + 3600e3;
  assert.equal(W.shRec('KRW-A', 41.6, t0), true); assert.equal(W.shRec('KRW-A', 41, t0 + 60e3), false, '30분 안 같은 코인 한 번');
  W.shRec('KRW-B', 50, t0 + 120e3);
  const rows = [{ at: new Date(t0 - 60e3).toISOString(), market: 'KRW-A', ret30: 0.5, r20: 0.3, rt: 0.2 }, { at: new Date(t0 - 30 * 60e3).toISOString(), market: 'KRW-B', ret30: 9, rt: 0.2 }, { at: new Date(t0 + 60e3).toISOString(), market: 'KRW-B', ret30: -0.4, rt: 0.2, picked: true }];
  const w = W.shWhatIf(W.shLog(), rows, now);
  assert.equal(w.n, 2); assert.equal(w.m30, -0.15); assert.equal(w.n20, 1); assert.equal(w.m20, 0.1);
  const v = W.swIn(W.swSum({}, now, { rows }));
  assert.ok(JSON.stringify(v).length <= 1500);
  assert.equal(v.d, 2, '오늘(KST) 거른 수');
  assert.equal(W.swSum({}, now + 2 * 864e5, { rows }).d, 0, '다른 날이면 0');
  const html = W.swCard({ ...v, d: 2 });
  assert.match(html, /🚧 흔들림 거름 오늘 2 · 거른 후보 샀다면 평균 −?-?0\.15% \(2\)/);
  assert.match(W.swCard({ ...v, g: 'off' }), /흔들림 거르기: ⚙ 끔/);
  mem.clear();
});

test('📈 analog: 최근 순간일수록 무겁게 (반감기 5일) ew · ne', () => {
  const day = 864e5, mk = (i, ago, up) => { const b = [{ t: t0 - ago * day, close: 100 }, ...Array.from({ length: 12 }, (_, k) => ({ t: t0 - ago * day + (k + 1) * 3e5, open: 100, high: up ? 102 : 100.1, low: up ? 100 : 98, close: up ? 101.9 : 98.1 }))]; return { market: 'M' + i, i: 0, f: [0, 0], b, atr: 1 }; };
  const rows = [...Array.from({ length: 25 }, (_, i) => mk(i, 0, true)), ...Array.from({ length: 25 }, (_, i) => mk(30 + i, 10, false))];
  const an = AN.analogOf({ rows, now: { 'KRW-X': { f: [0, 0], atr: 1, t: t0 } } }, 'KRW-X', { stopPct: 1, targetPct: 1.5, rtPct: 0.2 });
  assert.ok(an && Number.isFinite(an.ew) && an.ew > an.ev, `최근 순간(오름)이 더 무거움 ${an?.ew} > ${an?.ev}`);
  assert.ok(an.ne < an.n && an.ne > 20);
});

test('📈 예측: 승률 칸 실제 평균 쪽으로 당김 (k 30) · 칸이 적으면 전체 평균 · 없으면 그대로', () => {
  const G = { bands: [{ a: 0, b: 40, n: 547, avg: -0.319 }, { a: 40, b: 50, n: 37, avg: -0.91 }, { a: 50, b: 60, n: 4, avg: 1 }, { a: 60, b: 101, n: 0, avg: null }] };
  const k = { n: 60, ne: 30, pWin: 45, ev: 0.4, ew: 0.5 };
  assert.equal(W.evPred(k, G, null), +(0.5 * 0.5 + 0.5 * -0.91).toFixed(3));
  assert.equal(W.evPred(k, G, { evBias: -0.2, w: 0.5 }), +(0.5 * 0.4 + 0.5 * -0.91).toFixed(3), '채점 치우침 보정');
  const all = (547 * -0.319 + 37 * -0.91 + 4 * 1) / 588;
  assert.equal(W.evPred({ ...k, pWin: 55 }, G, null), +(0.5 * 0.5 + 0.5 * all).toFixed(3), '4건 칸 → 전체 평균');
  assert.equal(W.evPred(k, null, null), 0.5);
  assert.equal(W.evPred({ n: 0 }, G), null);
});

// 예측(ep)이 높을수록 실제(anNet)도 높은 채점 줄
const evRows = (n, from = t0, f = e => e) => Array.from({ length: n }, (_, i) => { const ep = -0.6 + (i % 40) * 0.03; return { at: new Date(from + i * 60e3).toISOString(), market: 'KRW-Y', anP: 30, ep: +ep.toFixed(3), anNet: +(f(ep) + ((i * 7) % 5 - 2) * 0.02).toFixed(3) }; });
test('📈 그림자 → 실전: 칸 순서 맞고 맨 위 칸 + · 40건↑ · t > 1 · 실전이면 eL · 나쁜 칸은 🛡 · 맨 위 칸 최근 40건 − 면 그림자로', () => {
  mem.clear(); W._evReset();
  const good = evRows(200);
  const bs = W.evBands(good); assert.equal(bs.length, 4); assert.ok(W.evMono(bs)); assert.ok(bs[3].real > 0 && bs[3].n >= 40 && bs[3].t > 1);
  let st = W.evStep({}, t0 - 1, { rows: good, force: true }); assert.equal(st.on, undefined); assert.ok(Number.isFinite(st.from));
  assert.equal(W.evStep({ sceneEv: 'shadow' }, t0 + 864e5, { rows: good, force: true }).on, undefined, '⚙ 그림자는 실전 안 감');
  const flat = evRows(200, t0, e => -e);
  assert.equal(W.evStep({}, t0 + 864e5, { rows: flat, force: true }).on, undefined, '순서 안 맞으면 그대로');
  st = W.evStep({}, t0 + 864e5, { rows: good, force: true });
  assert.equal(st.on, true); assert.equal(st.cuts.length, 3); assert.equal(W.evPhase({}), 'live'); assert.equal(W.evPhase({ sceneEv: 'off' }), 'off');
  // 실전 표시: 나쁜 칸(10건↑ 평균 < 0)이면 gd (가점만 막음) · 좋은 칸이면 gd 없음 · 예전 승률 gd 는 뗌
  const G = { bands: [{ a: 0, b: 101, n: 0, avg: null }] }, cb = W.evCutBands(good, st.cuts);
  const C0 = { G, cal: null, cb };
  const hi = W.evMark({ n: 60, ne: 60, pWin: 30, ev: 0.5, ew: 0.5, gd: { b: '0~40%', inv: 0 } }, {}, { C: C0, live: true });
  assert.equal(hi.eL, 1); assert.equal(hi.ep, 0.5); assert.equal(hi.gd, undefined);
  const lo = W.evMark({ n: 60, ne: 60, pWin: 30, ev: -0.5, ew: -0.5 }, {}, { C: C0, live: true });
  assert.ok(lo.gd && lo.eL === 1);
  assert.equal(W.evMark({ n: 60, pWin: 30, ev: -0.5 }, { sceneGuard: 'off' }, { C: C0, live: true }).gd, undefined);
  const sh = W.evMark({ n: 60, pWin: 30, ev: 0.2, gd: { b: 'x', inv: 0 } }, {}, { C: C0, live: false });
  assert.equal(sh.eL, undefined); assert.equal(sh.ep, 0.2); assert.ok(sh.gd, '그림자면 예전 막기 그대로');
  assert.equal(W.evMark({ n: 60, pWin: 30, ev: 0.2, v2: true }, {}, { C: C0 }).ep, undefined, '새 장면 v2 는 안 건드림');
  assert.equal(W.evMark({ n: 60, pWin: 30, ev: 0.2 }, { sceneEv: 'off' }, { C: C0 }).ep, undefined);
  // 되돌림
  const bad = [...good, ...evRows(60, t0 + 2 * 864e5, () => -0.5).map(r => ({ ...r, ep: 0.6 }))];
  S.save(W.EV.st, { ...st, at: t0 + 2 * 864e5 - 1 });
  st = W.evStep({}, t0 + 3 * 864e5, { rows: bad, force: true });
  assert.equal(st.on, false); assert.ok(st.rev); assert.equal(W.evPhase({}), 'shadow');
  mem.clear(); W._evReset();
});

test('📈 실전이면 장면 신호가 이 예측: kEdge · knnTie · sceneFor · AI 자료 evPred (실전 아니면 자료 그대로)', () => {
  const k = { n: 60, coins: 5, pWin: 30, ev: 0.1, evCal: 0.05, calN: 100, baseEv: -0.2, edge: 0.3, pWinCal: 25 };
  assert.equal(C.kEdge(k), 0.25);
  assert.equal(C.kEdge({ ...k, ep: -0.4 }), 0.25, '그림자 ep 는 안 씀');
  assert.equal(C.kEdge({ ...k, ep: -0.4, eL: 1 }), -0.4);
  assert.equal(M.knnTie({ ...k, ep: 0.15, eL: 1 }), 0.25); assert.equal(M.knnTie({ ...k, ep: -0.6, eL: 1 }), -0.5);
  assert.equal(A.sceneFor({ scene2: {} }, { sim: { knn: { ...k, ep: 0.2, eL: 1 } } }).ok, true);
  assert.equal(A.sceneFor({ scene2: {} }, { sim: { knn: { ...k, ep: 0.2, eL: 1, gd: { b: 'x', inv: 0 } } } }).ok, false, '🛡 막힌 칸은 그대로 막음');
  assert.equal(A.sceneFor({ scene2: {} }, { sim: { knn: { ...k, ep: 0.2 } } }).ok, false, '그림자는 예전 증명 규칙');
  const a = JSON.stringify(A.simRefOf({ sim: { knn: k } }).similarScenes), b = JSON.stringify(A.simRefOf({ sim: { knn: { ...k, ep: 0.2 } } }).similarScenes);
  assert.equal(a, b, '그림자면 AI 자료 그대로 (해시 그대로)');
  assert.equal(A.simRefOf({ sim: { knn: { ...k, ep: 0.2, eL: 1 } } }).similarScenes.evPred, 0.2);
  assert.equal(C.sgHide({ ...k, ep: -0.3, eL: 1, gd: { b: 'x', inv: 0 } }), false, '− 예측은 숨기지 않음');
});

test('📈 실전이어도 승률 칸 막기(gw)는 예전 승률·평균 쓰는 곳에 그대로 (+ 예전 값으로 코인을 못 올림) · 그림자면 예전과 같음', () => {
  const N = { bands: [{ a: 0, b: 101, n: 0, avg: null }] };
  const k = { n: 60, coins: 5, pWin: 30, ev: 0.4, baseEv: -0.1, gd: { b: '0~40%', inv: 0 } };
  const L = W.evMark(k, {}, { C: { G: N, cal: null, cb: [] }, live: true });
  assert.equal(L.gd, undefined); assert.ok(L.gw, '승률 칸 막기는 gw 로 남김');
  assert.equal(C.sgOld(L), true); assert.equal(C.sgHideW(L), true);
  const r = A.simRefOf({ sim: { knn: L } }).similarScenes;
  assert.equal(r.winRate, undefined, '실전이어도 막힌 승률 칸의 + 승률·평균은 AI 자료에 안 줌'); assert.equal(r.avgNet, undefined); assert.equal(r.evPred, L.ep);
  // 그림자 (gw 없음): sgHideW 는 sgHide 와 같음 → AI 자료 그대로
  for (const x of [k, { ...k, ev: -0.4 }, { ...k, gd: undefined }]) assert.equal(C.sgHideW(x), C.sgHide(x));
  const src = f => read(`app/js/${f}`);
  assert.match(src('instant.js'), /k\?\.gd \|\| k\?\.gw\) continue/);
  assert.match(src('codecrew.js'), /\(k\.gd \|\| k\.gw\) && s > 0/);
  assert.match(src('simup.js'), /k\.gd \|\| k\.gw \? Math\.min\(0, e\)/);
  assert.match(src('agents.js'), /over\.find\(b => !cands\.includes\(b\)\)/, '🚧 거른 자리는 다음 후보로 채움');
});

test('📈 🎲 카드 표 · 폰 조각 1.5KB · 끔', () => {
  mem.clear(); W._swReset();
  const v = W.swIn(W.swSum({}, t0 + 864e5, { rows: evRows(200), log: [] }));
  assert.equal(v.b.length, 4); assert.equal(v.e, 'shadow'); assert.ok(JSON.stringify(v).length <= 1500);
  const html = W.swCard(v);
  assert.match(html, /📈 장면 기대 수익 예측/); assert.match(html, /<th>건수<\/th><th>예측<\/th><th>실제<\/th>/);
  assert.match(W.swCard({ ...v, e: 'off', b: [] }), /장면 기대 수익 예측: ⚙ 끔/);
  assert.equal(W.swIn(null), null);
  assert.equal(W.swIn({ g: 'x', e: 'y', b: 'z' }).g, 'live');
  mem.clear();
});

test('⚙ 네 곳 · 옮기기 · 백업 · LEVER_KEYS · 📋 증명판 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.shakeGate, 'live'); assert.equal(S.DEFAULT_SETTINGS.sceneEv, 'auto');
  const html = read('app/index.html'), main = read('app/js/main.js'), ui = read('app/js/settingsui.js');
  for (const k of ['shakeGate', 'sceneEv']) { assert.ok(html.includes(`name="${k}"`), k); assert.ok(main.includes(`f.elements.${k}.value = `), k); assert.ok(main.includes(`c.${k} = `), k); assert.ok(ui.includes(`  ${k}: ['proof'`), k); }
  assert.deepEqual(S.swFixS({ shakeGate: 'x', sceneEv: 'shadow' }), { shakeGate: 'live', sceneEv: 'shadow', swV1: 1 });
  mem.clear(); mem.set('pt.settings', JSON.stringify({ shakeGate: 'off' }));
  assert.equal(S.swMigrate(), true); assert.deepEqual(JSON.parse(mem.get('pt.settings')), { shakeGate: 'off', sceneEv: 'auto', swV1: 1 });
  assert.equal(S.swMigrate(), false);
  assert.match(read('app/js/backup.js'), /if \(!\(o\.swV1 >= 1\)\) swFixS\(o\)/);
  for (const k of ['shakeGateSt', 'shakeGateLog', 'sceneEvSt']) assert.ok(B.LEVER_KEYS.includes(k), k);
  const ids = PB.pbLanes().map(l => l.id);
  assert.ok(ids.includes('shakeGate') && ids.includes('sceneEv'));
  assert.ok(read('app/sw.js').includes("'js/siwanup.js'"));
  const ag = read('app/js/agents.js');
  assert.equal((ag.match(/shSkip\(c, /g) || []).length, 5, '회의 심사 · 🧾 여러 코인 · ⭐ 추가 · ➕ 2등 · 👯 2번째');
  assert.match(ag, /if \(shSkip\(c, i === cands\.length - 1 && !nx\)\) \{ prev = \{ name: c\.name, reason: 'shake' \}; if \(nx\) cands\.push\(nx\); continue; \}/);
  assert.equal(ML.stopWhy({ reason: 'shake' }), ML.STOP_TXT.shake);
  assert.match(read('app/js/market.js'), /s\.sim\.knn = evMark\(s\.sim\.knn, cfg\)/);
  assert.match(read('app/js/journal.js'), /ep: kOld\(s\)\.ep/);
  assert.match(read('app/js/journal.js'), /if \(r\.picked && w20\.length\) r\.r20 = /);
  assert.match(read('app/js/srvhost.js'), /sw: \(\(\) => \{ try \{ return swIn\(swSum\(cfg, now\)\)/);
  assert.match(read('app/js/viewer.js'), /st\.sw = swIn\(M\.sw\)/);
  assert.match(main, /\$\{csHtml\(\)\}\$\{swHtml\(\)\}/);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js']) assert.ok(!read('app/js/' + f).includes('siwanup'), f);
  mem.clear();
});
