// 🧯 v228.20 오류함·합의 카드 고침: 펼친 카드가 끝없이 받던 것 · ❌ 먼저 남기기 · rev 가 뒤로 안 감 · 잘린 키 조각 · 짧은 채팅 번호 · IPv6
//  🔄 합의 카드: 앱을 다시 열어도 이번 회의 합의를 '지난 회의' 로 안 봄 · '✔ 끝' 은 끝 프레임 시각 · 다시 보기가 진짜 회의를 끝내지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const E = await import('../../app/js/errbox.js');
const K = await import('../../app/js/cncard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-25T01:00:00Z');
const fresh = () => { mem.clear(); E.ebReset(); E.ebSetSecrets(() => []); E.ebSetKnownIp(''); };
const tick = () => new Promise(r => setTimeout(r, 0));

test('🧯 HIGH: 다시 그릴 때 나는 toggle 로 전체 받기가 끝없이 돌지 않음 (예전 서버 앱 · 실패)', async () => {
  fresh();
  let posts = 0, toggles = 0, t = T0;
  const els = {};
  const mk = id => (els[id] ||= { id, _h: '', textContent: '', title: '', classList: { toggle() {}, contains() { return false; } }, h: {}, addEventListener(k, f) { this.h[k] = f; },
    get innerHTML() { return this._h; },
    // 브라우저처럼: 열린 <details> 를 innerHTML 로 다시 만들면 toggle 이 또 남
    set innerHTML(v) { this._h = v; if (id === 'eb-box' && v.includes('<details id="eb-det" open')) setTimeout(() => { if (toggles++ < 500) this.h.toggle?.({ target: { id: 'eb-det', open: true } }); }, 0); } });
  for (const id of ['eb-box', 'eb-chip']) mk(id);
  const viewer = { on: true, V: { M: { eb: { rev: 5, n: 1, e: 1, w: 0, lastE: T0, top: [{ k: 'e', s: 'app', m: 'x', n: 1, a: T0, b: T0 }] } } }, link: { vdPost: async () => { posts++; return { status: 200, j: { ok: true, msg: '확인했어요' } }; } } };
  const box = E.setupEbBox({ $: s => els[s.slice(1)] || null, getViewer: () => viewer, now: () => t, copy: async () => {} });
  box.render();
  els['eb-chip'].h.click();
  for (let i = 0; i < 30; i++) await tick();
  assert.equal(posts, 1, `한 번만 (${posts})`); assert.ok(box.st.msg.includes('예전 버전'));
  // 닫았다 30초 안에 다시 열어도 저절로는 안 받음 · 30초 뒤엔 받음
  els['eb-box'].h.toggle({ target: { id: 'eb-det', open: false } }); box.render();
  els['eb-box'].h.toggle({ target: { id: 'eb-det', open: true } }); for (let i = 0; i < 10; i++) await tick();
  assert.equal(posts, 1);
  els['eb-box'].h.toggle({ target: { id: 'eb-det', open: false } }); t += 31e3;
  els['eb-box'].h.toggle({ target: { id: 'eb-det', open: true } }); for (let i = 0; i < 30; i++) await tick();
  assert.equal(posts, 2);
  // 실패(throw)도 같음
  viewer.link.vdPost = async () => { posts++; throw new Error('offline'); };
  els['eb-box'].h.toggle({ target: { id: 'eb-det', open: false } }); t += 31e3;
  els['eb-box'].h.toggle({ target: { id: 'eb-det', open: true } }); for (let i = 0; i < 30; i++) await tick();
  assert.equal(posts, 3);
});

test('🧯 꽉 차면 ℹ → ⚠ → ❌ 순서로 밀어냄 · 리스크팀 보통 거절은 ⚠ 아님', () => {
  fresh();
  for (let i = 0; i < 20; i++) E.ebAdd('e', 'order', `진짜 오류 ${i}`, T0 + i);
  for (let i = 0; i < 300; i++) E.ebAdd(i % 10 ? 'w' : 'i', 'guard', `⚠ 경고 ${i}`, T0 + 1000 + i);
  const l = E.ebList();
  assert.equal(l.length, E.EB.max); assert.equal(l.filter(x => x.k === 'e').length, 20, '❌ 는 다 남음');
  assert.equal(l.filter(x => x.k === 'i').length, 0, 'ℹ 먼저 지움'); assert.equal(l.at(-1).m, '⚠ 경고 299', '새 것은 남음');
  for (let i = 0; i < 250; i++) E.ebAdd('e', 'js', `오류 ${i}`, T0 + 5000 + i);
  assert.equal(E.ebList().length, E.EB.max); assert.ok(E.ebList().every(x => x.k === 'e'), '❌ 만 남으면 오래된 ❌ 부터');
  assert.equal(E.ebFromLog('GUARD', '매수 제안을 막았습니다: 하루 거래 수'), null);
  assert.equal(E.ebFromLog('GUARD', '🛑 에이: 손절이 너무 멀어 안 삼'), null);
  assert.equal(E.ebFromLog('GUARD', '⏳ 에이: AI 재확인을 못 해 접습니다'), null);
  assert.deepEqual(E.ebFromLog('GUARD', '🛑 하루 손실 한도 · 새 매수 멈춤'), { k: 'w', s: 'order' });
});

test('🧯 rev: 저장 전에 다시 켜져도 뒤로 안 감 · ebFlush · 새로고침 전에 저장', () => {
  fresh(); const T0 = Date.now() + 1e6; // 실제 시계: 다시 켜기는 수백 ms 뒤
  E.ebAdd('e', 'js', 'a', T0); const r1 = E.ebRev();
  E.ebAdd('e', 'js', 'b', T0 + 1000); const r2 = E.ebRev(); assert.ok(r2 > r1);
  E.ebReset(); // 5초 저장 전에 멈춤 → 'b' 잃음
  E.ebAdd('i', 'start', '앱 시작', T0 + 2000);
  assert.ok(E.ebRev() > r2, `rev ${E.ebRev()} > ${r2}`);
  E.ebAdd('e', 'js', 'c', T0 + 3000); E.ebFlush(); E.ebReset();
  assert.equal(E.ebList().at(-1).m, 'c', 'flush 로 저장됨');
  const sh = read('app/js/srvhost.js');
  assert.ok(/새로고침'\} 요청`\); ebFlush\(\); \} catch \{[^}]*\} setTimeout\(function wait/.test(sh), 'reload·update 전에 저장 (새로고침은 그대로)');
});

test('🧯 지우기: 300자에서 잘린 키 조각 · 짧은 채팅 번호 · IPv6 (시각은 그대로)', () => {
  fresh();
  const TOK = 'fenceTokABCDEFghijklmnopQRSTUV0123456789xyz';
  E.ebSetSecrets(() => [TOK, '1234567']);
  for (let pad = 250; pad < 300; pad++) {
    const s = E.ebClean(E.ebArgs([{ pad: 'z'.repeat(pad), fenceTok: TOK }]));
    for (let k = 6; k <= TOK.length; k++) assert.ok(!s.includes(TOK.slice(0, k)) || k < 8, `pad ${pad}: ${s.slice(-60)}`);
  }
  assert.equal(E.ebClean('tg send fail chat 1234567'), 'tg send fail chat [키 지움]');
  E.ebSetSecrets(() => []);
  assert.ok(!E.ebClean('chat_id=987654 fail').includes('987654')); assert.ok(!E.ebClean('{"chat_id":"-100123456"}').includes('100123456'));
  const v6 = E.ebClean('connect fe80::1ff:fe23:4567:890a and 2001:db8:85a3::8a2e:370:7334 and ::1');
  for (const bad of ['fe80', '2001:db8', '7334']) assert.ok(!v6.includes(bad), v6);
  assert.equal(E.ebClean('12:34:56 at engine.js:12:34 KST 01:00'), '12:34:56 at engine.js:12:34 KST 01:00');
  const main = read('app/js/main.js');
  assert.ok(main.includes("ebSetSecrets(() => { ebSetKnownIp(String(engine.cfg?.relayIP || '')); return SECRET_KEYS.map(k => engine.cfg?.[k])"), '설정 키 값을 그대로 (8글자 아래도)');
});

function rig(t0 = T0) {
  let t = t0; const el = { _h: '', get innerHTML() { return this._h; }, set innerHTML(v) { this._h = v; }, addEventListener() {} };
  const card = K.setupCnCard({ $: () => el, S: { load: () => null, save() {} }, now: () => t });
  return { card, el, adv: ms => { t += ms; }, at: () => t };
}
const row = (m, k, ev) => ({ m, nm: m.slice(4), k, n: 7, ev, g: [0.1, 0, 0, 0, 0, 0, 0], dirs: [1, 0, 0, 0, 0, 0, 0] });
test('🔄 합의 카드: 다시 열어 snap 으로 같은 합의를 받아도 이번 회의 것 · 지난 회의 것은 그대로 표시', () => {
  const START = T0, CN = T0 + 3 * 60e3;
  // 폰 앱을 다시 엶: 저장된 이번 회의 합의 → snap stage(회의 시작 시각) → snap consensusAll (같은 at)
  const r = rig(T0 + 5 * 60e3); r.card.set({ at: CN, rows: [row('KRW-NEW', 6, 0.5)], none: [] });
  r.card.stage('ACE', 7, START); assert.ok(!r.el.innerHTML.includes('cn-prev'), r.el.innerHTML.slice(0, 200));
  r.card.set({ at: CN, rows: [row('KRW-NEW', 6, 0.5)], none: [] }); assert.ok(!r.el.innerHTML.includes('cn-prev'));
  // 시작 시각 없이 (예전 서버) 와도 set 이 회의 시작 뒤 것이면 이번 것
  const r2 = rig(T0 + 5 * 60e3); r2.card.stage('ACE', 7); r2.card.set({ at: r2.at(), rows: [row('KRW-NEW', 6, 0.5)], none: [] }); assert.ok(!r2.el.innerHTML.includes('cn-prev'));
  // 지난 회의 합의는 여전히 '지난 회의'
  const r3 = rig(T0 + 5 * 60e3); r3.card.set({ at: START - 20 * 60e3, rows: [row('KRW-OLD', 4, 0.2)], none: [] });
  r3.card.stage('BULL', 3, START); assert.ok(r3.el.innerHTML.includes('cn-prev'));
  r3.card.set({ at: START - 20 * 60e3, rows: [row('KRW-OLD', 4, 0.2)], none: [] }); assert.ok(r3.el.innerHTML.includes('cn-prev'));
});
test('🔄 합의 카드: 밀린 meetEnd 는 그 시각으로 · 다시 보기가 진짜 회의를 끝내지 않음', () => {
  const r = rig(); r.card.stage('BULL', 3); r.adv(10 * 60e3); r.card.stage('ACE', 7);
  r.card.end(r.at() - 4 * 60e3); assert.ok(r.el.innerHTML.includes('✔ 끝 · 4분 전'), r.el.innerHTML.slice(0, 300));
  const r2 = rig(); r2.card.stage('BULL', 3); r2.card.end(r2.at() + 60e3); assert.ok(r2.el.innerHTML.includes('✔ 끝 · 방금'), '앞날 시각은 지금으로');
  const main = read('app/js/main.js');
  assert.ok(main.includes("if (i >= m.lines.length || engine.busy) { clearInterval(replayT); replayT = null; if (!engine.busy) ui.stage('', -1); return; }"));
  assert.ok(main.includes("replayT = null; if (!engine.busy) ui.stage('', -1); } }"));
});
