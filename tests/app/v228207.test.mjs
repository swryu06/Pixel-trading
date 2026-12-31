// 🔁 v228.207 은호 → 규리 → 텔레그램 승인 루프 (숫자는 지어낸 예시)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const A = await import('../../app/js/labap.js'), N = await import('../../app/js/notify.js'), S = await import('../../app/js/store.js'), B = await import('../../app/js/backup.js');
const H = 3600e3, NOW = Date.parse('2026-12-30T16:00:00+09:00'), CHAT = '123456';
const cfg = { mode: 'live', tgToken: '12345678:' + 'a'.repeat(35), tgChat: CHAT, feePct: 0.04, slippagePct: 0.05 };
const eng = { cfg };
// 기준 1점 · 1.1점 줄은 손해, 2점 줄은 이익 → 기준 +0.25 가 나음 (back=false 면 뒤 절반은 거꾸로)
const mk = (back = true) => Array.from({ length: 160 }, (_, i) => { const late = i >= 80, lo = i % 2, good = late && !back ? lo : !lo; return { src: 'TEAM', market: `KRW-C${i % 40}`, at: new Date(NOW - (170 - i) * H).toISOString(), total: lo ? 1.1 : 2, need: 1, xr: good ? 0.5 : -0.5, rt: 0.18, parts: {} }; });
let calls = [], file = null;
const F = { write: async o => { file = JSON.parse(JSON.stringify(o)); return 'file'; }, read: async () => file };
const reset = () => { S.save(A.AP.key, null); calls = []; file = null; A.apDeps({ fetch: async (u, i) => { calls.push([u.split('/').pop(), JSON.parse(i.body)]); return { json: async () => ({ ok: true, result: { message_id: 7 } }) }; } }); N.tgDeps({ cfg: () => cfg, fetch: async (u, i) => { calls.push(['alert', JSON.parse(i.body)]); return { ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }; } }); };
const tick = (now, P = mk(), T = []) => A.apTick(eng, { preds: () => P, trades: () => T, now, file: F });
const click = (id, yn = 'y', o = {}) => ({ id: 'q1', data: `ap:${yn}:${id}`, from: { id: +CHAT }, message: { chat: { id: +CHAT }, message_id: 7 }, ...o });
const meet = (at, pnl, o = {}) => ({ mno: 5, via: 'meet', mode: 'live', opened: new Date(at).toISOString(), at: new Date(at + 60e3).toISOString(), pnl, pct: 0.1, ...o });

test('① 15:35~23:15 에만 · 하루 한 번 · 숫자 1개 · proposal.json 에만 (값은 그대로)', async () => {
  reset(); await tick(Date.parse('2026-12-30T15:34:00+09:00')); assert.equal(file, null);
  await tick(Date.parse('2026-12-30T23:15:00+09:00')); assert.equal(file, null);
  await tick(NOW); assert.deepEqual([file.k, file.from, file.to, file.by], ['need', 0, 0.25, '은호']);
  assert.equal(A.apVal('need'), 0); assert.equal(A.apLoad().vals, undefined);
  const id = file.id; A.apReject(id, NOW + 1); await tick(NOW + H); assert.equal(file.id, id, '같은 날 또 안 냄');
});
test('② 뒤 절반이 안 나으면 불합격 → 텔레그램 안 감 · 은호는 앞 절반만 봄', async () => {
  reset(); await tick(NOW, mk(false)); assert.equal(file.k, 'need'); assert.equal(calls.length, 0);
  const v = A.apLoad(); assert.equal(v.cur, undefined); assert.equal(v.hist.at(-1).st, 'fail'); assert.match(v.skip, /뒤 절반/);
  await tick(NOW + 24 * H, mk(false)); assert.notEqual(A.apLoad().hist.at(-1).at, NOW + 24 * H, '7일 안에 같은 제안 안 냄');
});
test('② 비용: xr 이 뺀 비용보다 설정 비용이 크면 더 뺌 · 기록이 모자라면 불합격', () => {
  const [r] = A.apRows([{ ...mk()[0], rt: 0.1 }], 'need', cfg); assert.ok(Math.abs(r.net - (0.5 - 0.08)) < 1e-9);
  assert.equal(A.apJudge({ k: 'need', from: 0, to: 0.25 }, mk().slice(0, 20), cfg, {}).why, '기록 모자람');
});
test('② 직원 세기: 그 줄에 적힌 몫만 바꿔 다시 셈 · 예전 배율로 나눔', () => {
  const p = { ...mk()[0], total: 1.2, apc: { TAPE: 0.5 } }, r = A.apRows([p], 'TAPE', cfg, [[1, 'TAPE', 0.5]])[0];
  assert.equal(r.c, 1); assert.equal(r.used, 0.5); assert.equal(A.apRows([mk()[0]], 'TAPE', cfg).length, 0, '몫을 안 적은 옛 줄은 안 씀');
});
test('③ 통과 → 값·앞뒤 성적·버튼 2개 · 24시간 답 없으면 버림', async () => {
  reset(); await tick(NOW); const [m, b] = calls[0]; assert.equal(m, 'sendMessage');
  assert.match(b.text, /\+0점 → \+0\.25점/); assert.match(b.text, /앞 절반/); assert.match(b.text, /뒤 절반/);
  assert.deepEqual(b.reply_markup.inline_keyboard[0].map(x => x.text), ['✅ 승인', '❌ 거절']); assert.ok(b.reply_markup.inline_keyboard[0].every(x => x.callback_data.length <= 64));
  const id = A.apLoad().cur.id; await tick(NOW + 24 * H - 1); assert.equal(A.apLoad().cur.id, id);
  await tick(NOW + 24 * H, []); const v = A.apLoad(); assert.ok(!v.cur); assert.equal(v.hist.at(-1).st, 'exp'); assert.equal(A.apClick(click(id), cfg, NOW + 25 * H).ok, false); assert.equal(A.apVal('need'), 0);
});
test('③ 다른 채팅·다른 사람·다른 번호·두 번 누름은 안 받음 · 거절은 그대로', async () => {
  reset(); await tick(NOW); const id = A.apLoad().cur.id;
  assert.equal(A.apClick(click(id, 'y', { message: { chat: { id: 9 } } }), cfg, NOW), null); assert.equal(A.apClick(click(id, 'y', { from: { id: 9 } }), cfg, NOW), null);
  assert.equal(A.apClick(click('0'.repeat(12)), cfg, NOW).ok, false); assert.equal(A.apVal('need'), 0);
  assert.equal(A.apClick(click(id, 'n'), cfg, NOW).ok, true); assert.equal(A.apClick(click(id), cfg, NOW).ok, false); assert.equal(A.apVal('need'), 0);
});
test('③ 은호 수첩의 getUpdates 로 버튼 답도 같이 받음 (아이디어 글은 그대로)', async () => {
  reset(); await tick(NOW); const id = A.apLoad().cur.id; let body = null; const real = Date.now; Date.now = () => NOW + 1;
  try {
    const f = A.apFetch(() => cfg, async (u, i) => { body = JSON.parse(i.body); return { ok: true, status: 200, json: async () => ({ ok: true, result: [{ update_id: 1, message: { text: '💡 a' } }, { update_id: 2, callback_query: click(id) }] }) }; });
    const j = await (await f('https://api.telegram.org/botx/getUpdates', { body: JSON.stringify({ offset: 3, allowed_updates: ['message'] }) })).json();
    assert.deepEqual(body.allowed_updates, ['message', 'callback_query']); assert.equal(body.offset, 3); assert.equal(j.result.length, 2); assert.equal(A.apVal('need'), 0.25);
  } finally { Date.now = real; }
});
test('④ 승인 → 백업 + 새 값 · 회의 매매 15번 합계 손해면 되돌리고 알림', async () => {
  reset(); await tick(NOW); const id = A.apLoad().cur.id; assert.equal(A.apAccept(id, NOW).ok, true);
  let v = A.apLoad(); assert.equal(v.bak.need.v, 0); assert.equal(A.apVal('need'), 0.25);
  const at = i => NOW + (i + 1) * 60e3, T = Array.from({ length: 14 }, (_, i) => meet(at(i), -100));
  const noise = [meet(NOW - H, -9e5), meet(at(1), -9e5, { via: 'desk' }), meet(at(1), -9e5, { via: 'tk:bb' }), meet(at(1), -9e5, { mode: 'dry' }), meet(at(1), -9e5, { mno: undefined })];
  await tick(NOW + H, [], [...noise, ...T]); assert.equal(A.apVal('need'), 0.25, '14번은 아직');
  await tick(NOW + 2 * H, [], [...noise, ...T, meet(at(20), 1399)]); assert.equal(A.apVal('need'), 0); v = A.apLoad(); assert.equal(v.live.length, 0); assert.equal(v.hist.at(-1).st, 'back');
  await new Promise(r => setTimeout(r, 20)); assert.match(calls.find(c => c[0] === 'alert')[1].text, /자동 되돌림/);
});
test('④ 15번 합계가 이익이면 유지 · 나중에 최근 15번이 손해가 되면 되돌림', async () => {
  reset(); await tick(NOW); A.apAccept(A.apLoad().cur.id, NOW); const T = Array.from({ length: 15 }, (_, i) => meet(NOW + (i + 1) * 60e3, 10));
  A.apGuard(T, NOW + H); assert.equal(A.apVal('need'), 0.25); assert.equal(A.apLoad().live[0].ok, 1);
  assert.equal(A.apGuard([...T, meet(NOW + 2 * H, -500)], NOW + 3 * H).length, 1); assert.equal(A.apVal('need'), 0);
});
test('🔒 바꿀 수 있는 것은 회의 점수 숫자 8개뿐 · 목록 밖·범위 밖은 못 바꿈', async () => {
  assert.deepEqual(Object.keys(A.AP_KNOBS), ['need', 'CH', 'TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE']);
  for (const k of ['dailyLossPct', 'maxPositionPct', 'riskPerTradePct', 'mode', 'kill', '__proto__', 'constructor']) { assert.equal(A.apOk(k, 1), false); assert.equal(A.apJudge({ k, from: 0, to: 1 }, mk(), cfg, {}).ok, false); }
  assert.equal(A.apOk('need', 9), false); assert.equal(A.apVal('need', { vals: { need: 9 } }), 0); assert.equal(A.apVal('TAPE', { vals: { TAPE: 0 } }), 1);
  reset(); await tick(NOW); const v = A.apLoad(); v.cur.k = 'dailyLossPct'; S.save(A.AP.key, v); assert.equal(A.apAccept(v.cur.id, NOW).ok, false);
  const src = readFileSync(new URL('../../app/js/labap.js', import.meta.url), 'utf8'); assert.doesNotMatch(src, /saveSettings|updateSettings|broker|journal\.js/);
  assert.deepEqual([...src.matchAll(/save\(([^,]+),/g)].map(m => m[1]).filter(x => !['AP.key', 'AP.prop'].includes(x)), []);
});
test('④ 모드가 바뀌어도 지금 모드의 매매로 되돌림 (모의도)', async () => {
  reset(); await tick(NOW); A.apAccept(A.apLoad().cur.id, NOW); const T = Array.from({ length: 15 }, (_, i) => meet(NOW + (i + 1) * 60e3, -10, { mode: 'dry' }));
  assert.equal(A.apGuard(T, NOW + H, 'live').length, 0); assert.equal(A.apGuard(T, NOW + H, 'dry').length, 1); assert.equal(A.apVal('need'), 0);
});
test('③ 보냈는데 답이 끊겨도 버튼은 받음 · 📐 자리 후보는 실제 합계로 셈', async () => {
  reset(); A.apDeps({ fetch: async () => { throw new Error('끊김'); } }); await tick(NOW); const c = A.apLoad().cur; assert.equal(c.st, 'ready');
  assert.equal(A.apClick(click(c.id), cfg, NOW + 1).ok, true); assert.equal(A.apVal('need'), 0.25);
  assert.ok(Math.abs(A.apRows([{ ...mk()[0], total: 0.6, tSu: 1.4 }], 'need', cfg)[0].d - 0.4) < 1e-9);
});
test('서버 페이지가 아니면 제안 안 함 · 증명 기록 목록 · 화면 줄', async () => {
  reset(); await A.apTick(eng, { preds: () => mk(), now: NOW, file: F, srv: false }); assert.equal(file, null); assert.ok(B.LEVER_KEYS.includes('apLoopSt'));
  assert.match(A.apHtml(), /승인 루프/); assert.match(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /js\/labap\.js/);
});

// ── 📋 유진 16개 신호 100번 보고
const Y = await import('../../app/js/yjrep.js'), G = await import('../../app/js/yjguard.js');
const yt = (i, o = {}) => ({ pid: 'y' + i, via: i % 2 ? 'tk:ema' : 'tk:rsi', market: i % 2 ? 'KRW-A' : 'KRW-B', mode: 'live', opened: new Date(Y.YR.from + (i + 1) * 60e3).toISOString(), at: new Date(Y.YR.from + (i + 2) * 60e3).toISOString(), pct: i % 2 ? -0.4 : 0.6, ...o });
test('📋 신호 16개 · 100번에 한 번만 보냄 · 끈 신호·예전 규칙·모의는 안 셈', () => {
  assert.equal(Y.YR_IDS.length, 16); S.save(Y.YR.key, null); const T = Array.from({ length: 99 }, (_, i) => yt(i)), sent = [], send = t => { sent.push(t); return true; };
  const bad = [yt(200, { via: 'tk:hh' }), yt(201, { via: 'desk' }), yt(202, { mode: 'dry' }), yt(203, { opened: new Date(Y.YR.from - 1).toISOString() })];
  assert.equal(Y.yrTick({ cfg }, [...T, ...bad], NOW, send), false); const F100 = [...T, yt(99)];
  assert.equal(Y.yrTick({ cfg }, F100, NOW, () => false), false, '못 보내면 다음에'); assert.equal(Y.yrTick({ cfg }, F100, NOW, send), true); assert.equal(Y.yrTick({ cfg }, F100, NOW, send), false); assert.equal(sent.length, 1);
  assert.match(sent[0], /더 끌 후보: EMA 골든크로스 50번/); assert.match(sent[0], /자주 잃는 코인: A 50번/); assert.match(sent[0], /잘 버는 코인: B 50번/); assert.match(Y.yjRepCard(T), /99\/100번/);
});
test('📋 출렁임 위 1/3 뺀 효과 · 체결 55% 위·아래 · 체결을 모르는 줄은 안 섞음', () => {
  const T = Array.from({ length: 9 }, (_, i) => yt(i, { pct: i < 3 ? -1 : 1 })), rows = T.map((t, i) => [t.pid, i === 8 ? null : i < 4 ? 40 : 70, i < 3 ? 5 : 1]), r = Y.yrStat(T, rows);
  assert.equal(r.vol.hi.n, 3); assert.equal(r.vol.hi.m, -1); assert.equal(r.vol.rest.m, 1); assert.equal(r.flow.lo.n, 4); assert.equal(r.flow.hi.n, 4);
});
test('📋 사기 전 1시간 폭: 1분봉 고가 ÷ 저가 · 봉이 모자라거나 낡으면 없음', async () => {
  const b = { at: NOW, bars: Array.from({ length: 60 }, (_, i) => ({ h: i === 5 ? 103 : 101, l: 100 })) }; assert.equal(G.hourSwing(b, NOW), 3); assert.equal(G.hourSwing({ ...b, bars: b.bars.slice(0, 9) }, NOW), null); assert.equal(G.hourSwing(b, NOW + 200e3), null);
  S.save(G.YG2.key, []); await G.flowProbe({}, 'KRW-A', NOW, 3).mark('z1'); assert.deepEqual(G.flowRows(), [['z1', null, 3]]);
});
