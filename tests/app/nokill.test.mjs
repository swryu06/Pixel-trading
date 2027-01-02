// ⏸ v228.34 서버 새 버전·다시 열기 뒤 새 매수가 저절로 멈추던 것 고침 · 자동 멈춤은 이유를 꼭 알림
//  진짜 엔진(engine.js)으로 '다시 열기' = 같은 저장소에서 새 Engine 을 만듦 (잠깐 멈춤(drain)이 저장한 state 를 읽음)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../../app/js/store.js';
import { makeSrvHost, SRV_HOST_KEY, SRV_RUN_KEY, stSlice, killWhyOf } from '../../app/js/srvhost.js';
import { killHtml, killSub } from '../../app/js/owner.js';

const { Engine } = await import('../../app/js/engine.js');
const memLs = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const ls = memLs(); ls.setItem(SRV_HOST_KEY, '1');

// 새 페이지 = 새 Engine (저장된 state 를 읽음) · 오토는 흉내 (진짜 startAuto 는 AI 키가 필요)
function page({ fresh = false, owner = null } = {}) {
  const said = [], alerts = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'alert' ? () => alerts.push(1) : () => {} }));
  if (fresh) { e.st.kill = false; e.st.killWhy = null; e.st.auto = { on: true, coins: [], startedAt: 1 }; e.st.positions = [{ id: 'p1', market: 'KRW-XRP', name: '엑스알피', qty: 1, entry: 1000, cost: 1000, stop: 900, target: 1100, openedAt: Date.now(), mode: 'live' }]; e.save(); }
  e.startAuto = function () { if (this.st.kill) throw new Error('kill'); this.st.auto = { ...(this.st.auto || {}), on: true }; this.save(); };
  e.stopAuto = function (why) { if (this.st.auto) { this.st.auto.on = false; this.st.auto.why = why; } this.save(); };
  const emitted = [], logs = [];
  const h = makeSrvHost({ engine: e, S, ls, emit: x => emitted.push(x), log: t => logs.push(t), setI: () => 0, start: () => { e.timer = 1; }, stop: () => { e.timer = null; } });
  if (owner) owner(e);
  h.api.mode(true);
  return { e, h, said, alerts, emitted, logs };
}
// runner 가 하는 일 흉내: 사본 'run' (durable 은 read 가 문자열일 때만 씀)
const mirror = { run: null };
const durable = h => { const r = h.api.read('run'); if (typeof r === 'string') mirror.run = JSON.parse(r); };
const startAfterOpen = h => h.api.start(mirror.run ? { run: !!mirror.run.run, auto: !!mirror.run.auto, kill: !!mirror.run.kill } : null);
const update = async old => { await old.h.api.cmd('drain'); durable(old.h); const n = page(); durable(n.h); n.h.save(); n.h.emitLoop(); return n; };

test('업데이트(drain → 새 페이지) 뒤에도 근무·오토 켜짐 · 새 매수 멈춤 꺼짐 (대표님이 둔 그대로)', async () => {
  let p = page({ fresh: true }); p.h.api.start({ run: true, auto: true, kill: false }); durable(p.h);
  assert.deepEqual([mirror.run.run, mirror.run.auto, mirror.run.kill], [true, true, false]);
  const n = await update(p);
  // 새 페이지는 엔진이 저장한 drain 값(kill true) 을 읽지만 start 전에는 run 을 안 내보냄
  assert.equal(n.e.st.kill, true); assert.equal(n.e.st.killWhy?.by, 'drain');
  assert.equal(n.h.api.read('run'), null, 'start 전 read(run) = null → runner 가 사본을 안 덮음');
  assert.deepEqual([mirror.run.run, mirror.run.auto, mirror.run.kill], [true, true, false], '사본 그대로');
  assert.equal(n.emitted.some(x => x.t === 'st' && 'run' in (x.d || {})), false, 'start 전 st 에 run 없음');
  const saved = JSON.parse(ls.getItem(SRV_RUN_KEY));
  assert.equal(saved.kill, false, 'pt.srvRun 도 안 덮음');
  startAfterOpen(n.h);
  assert.equal(n.e.st.kill, false); assert.equal(n.e.st.auto?.on, true); assert.ok(n.e.timer);
  assert.equal(n.e.st.killWhy, null);
  durable(n.h); assert.equal(mirror.run.kill, false);
  // 두 번 연달아 업데이트 (두 번째 drain 이 start 전 페이지에 옴) → 그래도 원래대로
  const n2 = await update(n); const n3 = await update(n2);
  startAfterOpen(n3.h);
  assert.equal(n3.e.st.kill, false); assert.equal(n3.e.st.auto?.on, true);
  p = n3;
});

test('크래시 다시 열기 (drain 없음) · drain 시간 넘김(undrain) · 대표님이 둔 멈춤은 그대로', async () => {
  mirror.run = null; ls.removeItem(SRV_RUN_KEY);
  const p = page({ fresh: true }); p.h.api.start({ run: true, auto: true, kill: false }); durable(p.h);
  // 크래시: 새 페이지 (timer 없음 → runNow run:false) 가 start 전에 사본을 안 덮음
  const c = page(); durable(c.h); c.h.save();
  assert.equal(mirror.run.run, true); assert.equal(mirror.run.auto, true);
  startAfterOpen(c.h); assert.ok(c.e.timer); assert.equal(c.e.st.kill, false); assert.equal(c.e.st.auto?.on, true);
  // drain 시간 넘김 → undrain → 원래대로
  await c.h.api.cmd('drain'); assert.equal(c.e.st.kill, true);
  await c.h.api.cmd('undrain'); assert.equal(c.e.st.kill, false); assert.equal(c.e.st.auto?.on, true); assert.equal(c.e.st.killWhy, null);
  // 대표님 멈춤 → 업데이트 뒤에도 멈춤
  await c.h.api.cmd('pause'); assert.equal(c.e.st.kill, true); assert.equal(c.e.st.killWhy.by, 'owner'); durable(c.h);
  const n = await update(c); startAfterOpen(n.h);
  assert.equal(n.e.st.kill, true, '대표님 멈춤 그대로'); assert.equal(n.e.st.killWhy.by, 'owner');
  // drain 중에 대표님이 누른 멈춤도 그대로
  await n.h.api.cmd('resume'); assert.equal(n.e.st.kill, false); durable(n.h);
  await n.h.api.cmd('drain'); await n.h.api.cmd('pause'); durable(n.h);
  assert.equal(mirror.run.kill, true);
  const n2 = page(); startAfterOpen(n2.h); assert.equal(n2.e.st.kill, true); assert.equal(n2.e.st.killWhy.by, 'owner');
  await n2.h.api.cmd('resume'); assert.equal(n2.e.st.kill, false);
});

test('끄기 이어서 (start kill:true) 는 drain 이 남긴 멈춤을 풀지 않음 · 오토 안 켬 · 끄기 중 undrain 도 그대로', async () => {
  const p = page({ fresh: true }); p.h.api.start({ run: true, auto: true, kill: false });
  await p.h.api.cmd('exitOnly'); assert.equal(p.e.st.kill, true); assert.equal(p.e.st.killWhy.by, 'drain'); assert.match(p.e.st.killWhy.why, /새 매수만 멈춤/);
  // 끄기 중 페이지가 죽음 → runner: bridge.start({ run:true, auto:false, kill:true })
  const n = page(); n.h.api.start({ run: true, auto: false, kill: true });
  assert.equal(n.e.st.kill, true, '새 매수 멈춤 그대로'); assert.equal(n.e.st.auto?.on, false, '오토 안 켬'); assert.notEqual(n.e.st.killWhy.by, 'drain');
  await n.h.api.cmd('exitOnly'); await n.h.api.cmd('undrain');
  assert.equal(n.e.st.kill, true, '끄기 이어서 뒤 undrain 도 멈춤 그대로 (폰에서 재개)'); assert.equal(n.e.st.auto?.on, false);
  // 폰이 멈춤으로 켜도 (run kill:true) 그대로
  const q = page(); q.h.api.start({ run: true, auto: true, kill: true }); assert.equal(q.e.st.kill, true); assert.equal(q.e.st.auto?.on, false);
});

test('서킷 브레이커 멈춤 뒤 사본이 늦어도 (kill:false) 크래시 다시 열기에서 안 풀림', () => {
  const p = page({ fresh: true }); p.h.api.start({ run: true, auto: true, kill: false });
  p.e.breaker = { tick: () => [{ changed: true, action: 'pause', state: { level: 'stopped', cause: 'loss' } }] };
  p.e.brakeTick(); assert.equal(p.e.st.kill, true);
  const n = page(); n.h.api.start({ run: true, auto: true, kill: false });
  assert.equal(n.e.st.kill, true, '안전 멈춤 그대로'); assert.equal(n.e.st.killWhy.by, 'breaker');
  assert.equal(stSlice(n.e).run.why.by, 'breaker');
});

test('서킷 브레이커 정지는 그대로 멈추고 이유를 남김 · 폰 버튼 아래 · 텔레그램 글 · drain 이 풀지 않음', async () => {
  const p = page({ fresh: true }); p.h.api.start({ run: true, auto: true, kill: false });
  p.e.breaker = { tick: () => [{ changed: true, action: 'pause', state: { level: 'stopped', cause: 'spend' } }] };
  p.e.brakeTick();
  assert.equal(p.e.st.kill, true); assert.equal(p.e.st.killWhy.by, 'breaker'); assert.match(p.e.st.killWhy.why, /^서킷 브레이커 \(/);
  assert.ok(p.said.some(t => /^⏸ 새 매수 자동 멈춤: 서킷 브레이커/.test(t)), 'GUARD 줄'); assert.equal(p.alerts.length, 1);
  p.h.emitLoop(); assert.equal(p.logs.filter(t => /^⏸ 새 매수 자동 멈춤: 서킷 브레이커/.test(t)).length, 1, '서버 콘솔 한 번'); p.h.emitLoop(); assert.equal(p.logs.filter(t => /자동 멈춤/.test(t)).length, 1, '또 안 보냄');
  assert.equal(p.emitted.filter(x => x.t === 'st' && x.d?.run?.why?.by === 'breaker').length, 1, '폰으로 이유');
  const sl = stSlice(p.e); assert.equal(sl.run.why.by, 'breaker'); assert.match(sl.run.why.w, /서킷 브레이커/);
  assert.match(killHtml(true, sl.run.why), /^▶ 새 매수 다시<small>자동 멈춤 · 서킷 브레이커 \(/);
  await p.h.api.cmd('drain'); await p.h.api.cmd('undrain'); assert.equal(p.e.st.kill, true, '안전 멈춤은 drain 이 풀지 않음');
  // 대표님 멈춤은 예전 글
  assert.deepEqual(killWhyOf({ kill: true, killWhy: { by: 'owner' } }), {});
  assert.equal(killSub(true, null), '보유 손절·정리는 계속'); assert.equal(killHtml(false), '⏸ 새 매수 멈춤<small>보유 손절·정리는 계속</small>');
  assert.equal(killSub(true, { by: 'x', w: '<b>' }), '자동 멈춤 · <b>'); assert.match(killHtml(true, { by: 'x', w: '<b>' }), /&lt;b&gt;/);
});

test('텔레그램: 자동 멈춤은 이유 · drain 은 안 보냄 (소스 확인) · 폰 보기는 이유를 엔진에', () => {
  const n = fs.readFileSync(new URL('../../app/js/srvhost.js', import.meta.url), 'utf8');
  assert.match(n, /kw.by !== 'drain' && kw.at !== kwSaid/); assert.match(n, /tgRisk\(/);
  const v = fs.readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8'); assert.match(v, /st\.killWhy = run\.kill && run\.why/);
  const m = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8'); assert.match(m, /killHtml\(st\.kill, st\.killWhy\)/);
});
