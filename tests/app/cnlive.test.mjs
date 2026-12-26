// 🔄 v228.19 합의 카드 머리: 회의 중이면 '🔄 회의 중 · 단계' + 아래 줄은 지난 회의 것 표시 (이번 합의가 오면 지움) · 끝나면 '✔ 끝 · n분 전'
//  대표님: "회의 여러 번 하면 순서가 어케 되는 건지 모르겠네" · 멈춰 보이지 않게 (끝 신호 · step -1 · 10분 신호 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const K = await import('../../app/js/cncard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-25T03:00:00Z');
const row = (m, k, ev) => ({ m, nm: m.slice(4), k, n: 7, ev, g: [0.1, 0, 0, 0, 0, 0, 0], dirs: [1, 0, 0, 0, 0, 0, 0] });
const cn = (at, rows) => ({ at, rows, none: [] });

test('🔄 단계 이름: 직원 키 → 짧은 단계 (모르는 것은 분석)', () => {
  assert.equal(K.cnStageLabel('BULL'), '토론'); assert.equal(K.cnStageLabel('BEAR'), '토론');
  assert.equal(K.cnStageLabel('INSP'), '다인 계획'); assert.equal(K.cnStageLabel('ZEN'), '다인 계획');
  assert.equal(K.cnStageLabel('CONS'), '리스크 점검'); assert.equal(K.cnStageLabel('GUARD'), '리스크 점검');
  assert.equal(K.cnStageLabel('ACE'), '승우 결재'); assert.equal(K.cnStageLabel('시장 스캔'), '시장 스캔');
  assert.equal(K.cnStageLabel('TARO'), '분석'); assert.equal(K.cnStageLabel('<img onerror=1>'), '분석'); assert.equal(K.cnStageLabel(null), '분석');
});

test('🔄 카드 HTML: 회의 중(지난 회의 표시) · 새 합의 옴 · 스캔만 · 끝', () => {
  const d = cn(T0 - 20 * 60e3, [row('KRW-AAA', 5, 0.3)]);
  const h1 = K.cnCardHtml(d, { now: T0, live: { n: 'BULL', met: true, fresh: false } });
  assert.ok(h1.includes('🔄 회의 중 · 토론')); assert.ok(h1.includes('cn-prev')); assert.ok(h1.includes('지난 회의 (20분 전) 합의')); assert.ok(h1.includes('cn-rows cn-old'));
  const h2 = K.cnCardHtml(d, { now: T0, live: { n: 'ACE', met: true, fresh: true } });
  assert.ok(h2.includes('🔄 회의 중 · 승우 결재')); assert.ok(!h2.includes('cn-prev')); assert.ok(!h2.includes('cn-old'));
  const h3 = K.cnCardHtml(d, { now: T0, live: { n: '시장 스캔', met: false } });
  assert.ok(h3.includes('🔄 시장 스캔 중')); assert.ok(!h3.includes('cn-prev'), '스캔만으로는 지난 회의 표시 안 함');
  const h4 = K.cnCardHtml(d, { now: T0, endAt: T0 - 3 * 60e3 });
  assert.ok(h4.includes('✔ 끝 · 3분 전')); assert.ok(!h4.includes('회의 중'));
  assert.ok(K.cnCardHtml(d, { now: T0 }).includes('20분 전'), '예전 그대로');
  assert.ok(K.cnCardHtml(null, { now: T0, live: { n: 'BULL', met: true } }).includes('🔄 회의 중 · 토론'), '기록 없어도 머리는 보임');
});

function rig() {
  let t = T0, sets = 0; const el = { _h: '', get innerHTML() { return this._h; }, set innerHTML(v) { this._h = v; sets++; }, addEventListener() {} };
  const card = K.setupCnCard({ $: () => el, S: { load: () => null, save() {} }, now: () => t });
  return { card, el, adv: ms => { t += ms; }, at: () => t, get sets() { return sets; } };
}
test('🔄 흐름: 스캔 → 회의 단계 → 이번 합의 → 끝 → n분 전 · 같은 단계는 다시 안 그림', () => {
  const r = rig(), { card, el } = r;
  card.set(cn(T0 - 30 * 60e3, [row('KRW-OLD', 4, 0.2)]));
  card.stage('시장 스캔', 0); assert.ok(el.innerHTML.includes('🔄 시장 스캔 중'));
  r.adv(5e3); card.stage('TARO', 1); assert.ok(el.innerHTML.includes('🔄 회의 중 · 분석')); assert.ok(el.innerHTML.includes('cn-prev'));
  r.adv(5e3); card.stage('NOVA', 2); const n0 = r.sets; card.stage('DIANA', 3); card.render(); assert.equal(r.sets, n0, '같은 단계 이름 → 깜빡이지 않음');
  r.adv(5e3); card.stage('BULL', 4); assert.ok(el.innerHTML.includes('🔄 회의 중 · 토론'));
  r.adv(5e3); card.set(cn(r.at(), [row('KRW-NEW', 6, 0.5)]));
  assert.ok(!el.innerHTML.includes('cn-prev'), '이번 회의 합의가 옴'); assert.ok(el.innerHTML.includes('NEW'));
  card.set(cn(T0 - 30 * 60e3, [row('KRW-OLD', 4, 0.2)])); assert.ok(el.innerHTML.includes('NEW'), '늦게 온 지난 합의는 무시');
  r.adv(5e3); card.stage('INSP', 5); assert.ok(el.innerHTML.includes('다인 계획'));
  r.adv(5e3); card.stage('AGGR', 6); assert.ok(el.innerHTML.includes('리스크 점검'));
  r.adv(5e3); card.stage('ACE', 7); assert.ok(el.innerHTML.includes('승우 결재'));
  r.adv(5e3); card.end(); assert.ok(el.innerHTML.includes('✔ 끝 · 방금')); assert.equal(card.live, null);
  card.stage('', -1); assert.ok(el.innerHTML.includes('✔ 끝 · 방금'), 'meetEnd 뒤 stage -1 도 그대로');
  r.adv(5 * 60e3); card.render(); assert.ok(el.innerHTML.includes('✔ 끝 · 5분 전'));
  // 스캔만 하고 끝난 바퀴는 끝 시각을 안 바꿈
  card.stage('시장 스캔', 0); r.adv(3e3); card.stage('', -1); card.render();
  assert.ok(el.innerHTML.includes('✔ 끝 · 5분 전'));
});
test('🔄 멈춰 보이지 않게: step -1 · 10분 신호 없음 · 서버 모드 snap 다시 맞춤', () => {
  const r = rig(), { card, el } = r;
  card.set(cn(T0 - 60e3, [row('KRW-AAA', 5, 0.3)]));
  card.stage('BULL', 3); r.adv(60e3); card.stage('', -1); assert.ok(!el.innerHTML.includes('회의 중'), 'step -1 → 끝');
  card.stage('BEAR', 4); r.adv(K.CN_LIVE.staleMs - 1000); card.render(); assert.ok(el.innerHTML.includes('회의 중'));
  r.adv(2000); card.render(); assert.ok(!el.innerHTML.includes('회의 중'), '10분 신호 없음 → 지움'); assert.ok(!el.innerHTML.includes('✔ 끝'), '끝 시각은 모름 → 예전처럼 n분 전');
  assert.equal(card.live, null);
  // snap: 서버 회의 중(stage n,s) → 다시 회의 중
  card.stage('ACE', 9); assert.ok(el.innerHTML.includes('승우 결재'));
});
test('🔄 연결: main ui.stage·meetEnd → 카드 · 서버 모드 폰도 같은 신호 (UI_FWD · snap)', () => {
  const main = read('app/js/main.js'), sh = read('app/js/srvhost.js'), vw = read('app/js/viewer.js');
  assert.ok(main.includes('cncard?.stage(name, step, at)')); assert.ok(/meetEnd: o => \{ try \{ cncard\?\.end\(\+o\?\.at \|\| 0\); \}/.test(main));
  assert.ok(/UI_FWD = Object\.freeze\(\[[^\]]*'stage'[^\]]*'meetEnd'/.test(sh));
  assert.ok(vw.includes("callUi('stage', [o.stage.n, o.stage.s, +o.meet.id || 0])"));
  assert.ok(read('app/style.css').includes('.cncard .cn-prev'));
});
