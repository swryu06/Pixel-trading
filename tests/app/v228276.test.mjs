import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { LS, lsNote, lsSlow, lsHold, thinDraw, _resetLs } from '../../app/js/loadshed.js';
import { kstParts } from '../../app/js/schedule.js';
test('점검이 밀리면 공부만 미루고 · 10분에 한 번은 하고 · 2분 괜찮으면 풀림', () => {
  _resetLs(); const t = 1e12; assert.equal(lsHold('su', t), false); lsNote(4999, t); assert.equal(lsSlow(t), false);
  lsNote(92400, t + 1e3); assert.equal(lsHold('su', t + 2e3), true); assert.equal(lsHold('chart', t + 2e3), false, '처음 한 번은 함'); assert.equal(lsHold('chart', t + 3e3), true);
  for (let i = 1; i < 600; i++) lsNote(9e3, t + i * 1e3); assert.equal(lsHold('su', t + 599e3), true); assert.equal(lsHold('su', t + 600e3), false); assert.equal(lsHold('su', t + 601e3), true);
  assert.equal(lsHold('su', t + 599e3 + LS.calmMs), false); _resetLs(); assert.equal(lsSlow(t), false);
});
test('서버는 10초에 한 번만 그림 · 폰은 그대로', () => {
  let n = 0, t = 0, srv = true; const d = thinDraw(() => n++, { on: () => srv, now: () => t });
  for (t = 0; t < 30e3; t += 500) d(); assert.equal(n, 3); t = 100; d(); assert.equal(n, 4, '시계가 뒤로 가도 멈추지 않음'); srv = false; for (let i = 0; i < 5; i++) d(); assert.equal(n, 9);
});
test('한국 시각: 예전 계산과 같은 값', () => {
  const old = now => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(now).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, weekend: p.weekday === 'Sat' || p.weekday === 'Sun', hm: `${p.hour}:${p.minute}` }; };
  for (let i = 0; i < 3000; i++) { const d = new Date(1.76e12 + i * 7654321); assert.deepEqual(kstParts(d), old(d)); }
  for (const s of ['2026-12-31T14:59:59.999Z', '2026-12-31T15:00:00Z', '2027-01-02T14:59:00Z', '2028-02-28T15:00:00Z']) assert.deepEqual(kstParts(new Date(s)), old(new Date(s)));
  assert.throws(() => kstParts(new Date(NaN)));
});
test('손절·보유 감시는 미루기를 모름 · 새 파일은 오프라인 목록에', () => {
  for (const f of ['engine.js', 'broker.js', 'desk.js', 'sellmeet.js', 'risk.js']) { const p = new URL(`../../app/js/${f}`, import.meta.url); if (fs.existsSync(p)) assert.ok(!/loadshed|lsHold/.test(fs.readFileSync(p, 'utf8')), f); }
  assert.match(fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /loadshed\.js/);
});
