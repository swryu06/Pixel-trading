// 🔧 v228 4회차 고침 (서버 쪽): 다시 여는 중 eb 안 보냄 · 끄기 F3 모르는 주문은 취소 안 하고 멈춤 (🔧 ON=0개: 다시 깔기 전 새 매수 멈춤(hold) 길은 없앰 · 설치는 꺼짐+보유 0 일 때만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import * as L from '../../server/lib.mjs';
import { OFF_WHY } from '../../server/mode.mjs';
import { makeWorld, ST, POS, SID, SID2 } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const items = (pos = [POS('KRW-XRP')]) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live', minConfidence: 71 }), journal: '[]' });

test('4회차: eb 는 서버가 페이지를 다시 여는 중(busy · opening)이거나 페이지를 못 보면 안 보냄 · 새 페이지는 감시가 읽을 때까지 안 보냄', () => {
  const now = 1e9;
  const beat = { at: now - 130e3, running: true, pos: 1, seen: now - 30e3 };
  const base = { trade: true, phaseIdle: true, qBusy: false, busy: false, opening: false, alive: true, beat, now };
  assert.equal(Math.round(L.ebExtra(base).eb), 130, '진짜로 멈춘 엔진 (페이지는 살아 있는데 박동이 안 옴) → 보냄');
  assert.deepEqual(L.ebExtra({ ...base, busy: true }), {}, '다시 열기 전 비우는 중 (90초 · 감시가 못 읽음)');
  assert.deepEqual(L.ebExtra({ ...base, opening: true }), {}, '여는 중');
  assert.deepEqual(L.ebExtra({ ...base, alive: false }), {});
  assert.deepEqual(L.ebExtra({ ...base, phaseIdle: false }), {});
  assert.deepEqual(L.ebExtra({ ...base, qBusy: true }), {});
  assert.deepEqual(L.ebExtra({ ...base, beat: L.beatOf(null, now) }), {}, '새 페이지: 아직 안 읽음');
  assert.deepEqual(L.ebExtra({ ...base, beat: { ...beat, pos: 0 } }), {});
  const b = L.beatOf({ beatAt: now - 3e3, running: true, positions: [{}] }, now);
  assert.deepEqual(b, { at: now - 3e3, running: true, pos: 1, seen: now });
  assert.equal(Math.round(L.ebExtra({ ...base, beat: b }).eb), 3);
  // runner 가 이 함수로 (busy · opening 을 넘김) · 페이지를 열 때 옛 박동을 버림 · 메모리 정리 확인도 박동을 새로
  const r = read('server/runner.mjs');
  // 🔧 r5회차: resume · hold · pend 가 더해짐 (근무를 못 켠 채 보유가 있을 때 eb · v228r5.test.mjs)
  assert.match(r, /hbExtra: \(\) => \(ctl \? ebExtra\(\{ trade: ctl\.shouldTrade\(\), phaseIdle: ctl\.m\.phase === 'idle', resume: !!ctl\.resumeFlatten, qBusy: ctl\.qBusy, busy, opening, alive: pageAlive\(\), beat: beatSeen, hold: holdN\(\), pend, now: Date\.now\(\) \}\) : \{\}\)/);
  assert.match(r, /opening = true;\n  beatSeen = beatOf\(null\);/);
  assert.equal((r.match(/beatSeen = beatOf\(st\)/g) || []).length, 3);
  assert.match(r, /beatSeen = \{ \.\.\.beatSeen, tried: Date\.now\(\) \};.*\n    const ready = crashed/);
  // 다시 열기가 실패해 busy 가 막 풀림: 감시가 90초 넘게 못 읽음 → 옛 박동으로 안 보냄 · 감시가 읽으려 했는데 실패(페이지 멈춤) → 보냄
  assert.deepEqual(L.ebExtra({ ...base, beat: { ...beat, seen: now - 100e3, tried: 0 } }), {});
  assert.equal(Math.round(L.ebExtra({ ...base, beat: { ...beat, seen: now - 300e3, tried: now - 40e3 } }).eb), 130, '읽기 실패가 이어짐 = 진짜 멈춤');
  assert.deepEqual(L.ebExtra({ ...base, beat: { ...beat, seen: now - 300e3, tried: now - 80e3 } }), {});
});

test('4회차: 끄기 F3 에 누구 것인지 모르는 미체결 주문 → 취소·매도 없이 멈춤 (서버가 계속 주인 · 비트 그대로 · 이유를 폰에)', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  let cancels = 0;
  w.ctl.d.app.offCancel = async () => { cancels++; return { ok: false, unk: ['KRW-AAA'], n: 0, left: 0, markets: ['KRW-AAA'] }; };
  await w.ctl.off({ sid: SID2 }); await w.ctl.flatP;
  assert.equal(cancels, 1, '다시 해 보지 않음');
  assert.equal(w.ctl.m.offFail.why, 'unkord');
  assert.deepEqual(w.ctl.m.offFail.markets, ['KRW-AAA']);
  assert.match(w.ctl.m.offFail.msg, /누구 것인지 모르는 빗썸 미체결 주문.*빗썸 앱에서 직접 취소.*\(AAA\) · 서버가 계속 관리해요/);
  assert.ok(OFF_WHY.unkord);
  assert.ok(existsSync(w.flag), '비트 그대로');
  assert.deepEqual(w.app.bit.sells, [], '아무것도 안 팖');
  assert.equal(w.app.state().positions.length, 1);
});
