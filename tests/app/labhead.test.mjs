// 🧪 v228.89 B1 머리 줄: '7명 · ⏳ 준비 중' 고정 글 → 자세히 판과 같은 직원 상태로 셈 (폰 혼자 · ☁️ 서버 보기 둘 다)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const L = await import('../../app/js/lab.js');
const U = await import('../../app/js/labui.js');
const D = await import('../../app/js/labdet.js');
const H = await import('../../app/js/srvhost.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const IDS = ['lead', 'acct', 'fill', 'guard', 'report', 'stop', 'cfg', 'ref', 'qual']; // 🧮🩺 v228.92 9명
const allWait = () => { for (const id of IDS) L.setLabStatus(id, 'wait'); };
const work = (ids = IDS) => { for (const id of ids) L.setLabStatus(id, 'work', '🟢 근무 중 · 시험'); };

// 아주 작은 가짜 DOM (mountLab 칩 목록 길만)
function fakeDom() {
  const ev = () => ({ add() {}, remove() {}, contains: () => false });
  const cnt = { textContent: '9명' };
  const box = { innerHTML: '', firstChild: null, addEventListener() {}, querySelector(q) { return q === '.labchips' && this.innerHTML.includes('labchips') ? {} : null; } };
  const card = { hidden: false, classList: ev(), querySelector: q => (q === '#labcnt' ? cnt : q === '#labbox' ? box : null), appendChild() {} };
  globalThis.document = { addEventListener() {}, removeEventListener() {}, body: { style: {} } };
  return { card, cnt, box };
}

test('🧪 labHeadText: 진짜 상태 수 · 준비 중은 정말 준비 중인 직원만', () => {
  allWait();
  assert.equal(L.labHeadText(), '9명 · ⏳ 준비 중 9');
  work(); L.setLabStatus('cfg', 'off', L.LAB_OFF);
  assert.equal(L.labHeadText(), '9명 · 🟢 근무 8 · 💤 꺼짐 1');
  assert.ok(!L.labHeadText().includes('준비 중'), '모두 일하면 준비 중 안 보임');
  L.setLabStatus('guard', 'warn', '⚠ 자가 진단 실패'); L.setLabStatus('stop', 'wait');
  assert.equal(L.labHeadText(), '9명 · 🟢 근무 6 · ⚠ 경고 1 · 💤 꺼짐 1 · ⏳ 준비 중 1');
  assert.equal(L.labHeadText([]), '0명'); assert.equal(L.labHeadText(null), '0명');
  assert.equal(L.labHeadText([{ status: 'zzz' }]), '1명 · ⏳ 준비 중 1', '모르는 상태는 준비 중');
});

test('🧪 폰 혼자: 카드 머리 줄이 처음부터 진짜 상태 · 직원 상태가 바뀌면 바로 따라감 (자세히 판과 같은 값)', () => {
  allWait(); work(['acct', 'guard', 'lead', 'fill', 'report', 'stop', 'ref', 'qual']); L.setLabStatus('cfg', 'off', L.LAB_OFF);
  const { card, cnt } = fakeDom();
  const m = U.mountLab(card, { srv: false });
  try {
    assert.equal(cnt.textContent, '9명 · 🟢 근무 8 · 💤 꺼짐 1');
    // 자세히 판도 같은 상태 줄을 보여 줌
    const esc = s => String(s);
    assert.match(D.ldHtml('acct', null, esc, Date.now()), /🟢 근무 중/);
    assert.match(D.ldHtml('cfg', null, esc, Date.now()), /쉼 \(⚙ 꺼짐\)/);
    L.setLabStatus('cfg', 'work', '🟢 근무 중 · 저장 공간 42%');
    assert.equal(cnt.textContent, '9명 · 🟢 근무 9');
    L.setLabStatus('acct', 'wait');
    assert.equal(cnt.textContent, '9명 · 🟢 근무 8 · ⏳ 준비 중 1');
  } finally { m.destroy(); }
  L.setLabStatus('acct', 'work', 'x'); assert.equal(cnt.textContent, '9명 · 🟢 근무 8 · ⏳ 준비 중 1', '없앤 뒤엔 안 고침');
  // ☁️ 서버 페이지는 카드 숨김 (머리 줄도 안 만짐)
  const f2 = fakeDom(); U.mountLab(f2.card, { srv: true }); assert.equal(f2.card.hidden, true); assert.equal(f2.cnt.textContent, '9명');
});

test('☁️ 폰 보기: 서버 stSlice lb.s → labIn → 머리 줄이 서버 직원 상태와 같음 (준비 중으로 돌아간 직원도 따라감)', () => {
  // 서버: 6명 근무 · 소율 꺼짐
  allWait(); work(['acct', 'guard', 'lead', 'fill', 'report', 'stop', 'ref', 'qual']); L.setLabStatus('cfg', 'off', L.LAB_OFF);
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'dry' }, equity: () => 0 };
  const sl = JSON.parse(JSON.stringify(H.stSlice(e, { now: Date.now(), trades: [] })));
  const srvHead = L.labHeadText();
  assert.equal(srvHead, '9명 · 🟢 근무 8 · 💤 꺼짐 1');
  assert.equal(Object.keys(sl.lb.s).length, 9);
  // 폰: 처음엔 모두 준비 중 → 서버 값을 받으면 머리 줄이 서버와 같음
  allWait();
  const { card, cnt } = fakeDom();
  const m = U.mountLab(card, { srv: false });
  try {
    assert.equal(cnt.textContent, '9명 · ⏳ 준비 중 9');
    assert.equal(L.labIn(sl.lb.s), true);
    assert.equal(cnt.textContent, srvHead);
    assert.equal(L.labIn(sl.lb.s), false, '같은 값이면 바뀐 것 없음');
    // 서버에서 태윤이 준비 중으로 돌아감 → labOut 이 빼서 보냄 → 폰도 준비 중
    const s2 = { ...sl.lb.s }; delete s2.stop;
    assert.equal(L.labIn(s2), true);
    assert.equal(L.labStaff('stop').status, 'wait'); assert.equal(L.labStaff('stop').line, L.LAB_WAIT);
    assert.equal(cnt.textContent, '9명 · 🟢 근무 7 · 💤 꺼짐 1 · ⏳ 준비 중 1');
    // 이상한 값은 그대로 둠 (지우지 않음)
    assert.equal(L.labIn({ ...s2, acct: ['zzz', 'x'] }), false); assert.equal(L.labStaff('acct').status, 'work');
  } finally { m.destroy(); }
  const vw = read('app/js/viewer.js'); assert.match(vw, /labIn\(M\.lb\.s\)/);
});

test('🧪 index.html 머리 줄은 고정 "준비 중" 글이 아님 · labui 가 labHeadText 로 채움', () => {
  const html = read('app/index.html'), ui = read('app/js/labui.js');
  assert.match(html, /id="labcnt"[^>]*>9명</); assert.ok(!html.includes('9명 · ⏳ 준비 중'));
  assert.match(ui, /labHeadText\(\)/); assert.match(ui, /onLabChange\(s => \{ head\(\);/);
});
