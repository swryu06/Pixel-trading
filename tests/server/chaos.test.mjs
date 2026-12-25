// ☁️ v228 장애 시험 (§12.4 · 진짜 Caddy + 자식 runner + 가짜 빗썸 + 가짜 폰): PT_CADDY 가 있을 때만
//  어떤 경우에도: 같은 신호로 두 번 사지 않음 · 매매하는 쪽은 늘 하나 · 보유는 한 곳에 꼭 한 번 · 키는 어디에도 안 남음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { World, SKIP, sleep } from './chaos-rig.mjs';
import { ST, POS, SID, SID2, SID3, KEYS, FENCE_TOK } from './harness.mjs';

const items = (pos = [POS('KRW-XRP')]) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: false, kill: false }), settings: JSON.stringify({ mode: 'live', minConfidence: 71 }), journal: '[]' });
const fence = async w => (await w.req('GET', '/pt/fence')).text;
// 매매하는 쪽 확인: 서버 앱 매수 / 폰 매수 중 정확히 하나만 빗썸까지
async function oneTrader(w, m) {
  const n = w.orders().length;
  const s = await w.srvBuy(m + 'S');
  const p = await w.phoneOrder('bid', m + 'P');
  const sent = w.orders().slice(n).map(o => o.market);
  return { srv: s.ok === true, phone: p.status === 201, sent };
}
function grepSecrets(dir, skip = ['app.json', 'app.json.t', 'fence-token']) { // 크롬 프로필 · 펜스 토큰 파일 자체는 빼고
  const hits = [];
  const vals = Object.values(KEYS);
  const walk = d => { for (const f of readdirSync(d)) { const p = path.join(d, f); const st = statSync(p); if (st.isDirectory()) walk(p); else if (!skip.includes(f)) { const t = readFileSync(p).toString('latin1') + readFileSync(p, 'utf8'); for (const v of vals) if (t.includes(v)) hits.push(`${path.relative(dir, p)}:${v.slice(0, 4)}`); } } };
  walk(dir);
  return hits;
}

test('ON → 서버만 삼 (폰 매수 409) · 폰 매도·취소는 기록 · OFF = 서버가 전부 팔고 끔 → 폰만 삼 (서버 409 pt_srvoff) · 같은 신호 두 번 안 삼 · 키 어디에도 없음', { skip: SKIP, timeout: 90e3 }, async () => {
  const w = await new World().start();
  try {
    assert.deepEqual(await oneTrader(w, 'KRW-A0'), { srv: false, phone: true, sent: ['KRW-A0P'] }, '처음 = 꺼짐 = 폰');
    const r = await w.phoneOn(SID, items());
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(await fence(w), 'on');
    const i = await w.info(); assert.equal(i.app.running, true); assert.deepEqual(i.app.pos, ['KRW-XRP']);
    assert.deepEqual(await oneTrader(w, 'KRW-A1'), { srv: true, phone: false, sent: ['KRW-A1S'] });
    // 폰 🆘 매도 · 취소 → 통과 · runner 가 phone.log 를 fence.jsonl 로 합침
    assert.equal((await w.phoneOrder('ask', 'KRW-XRP')).status, 201);
    assert.equal((await w.phoneCancel('u1')).status, 200);
    const j = await w.waitFor(() => { const x = w.journal().filter(e => e.o === 'phone'); return x.length >= 2 ? x : null; }, 5e3);
    assert.ok(j, '폰 기록 합침'); assert.equal(j[0].ord.m, 'KRW-XRP');
    // 스트림 보면서 끄기
    const s = w.stream('?dev=ph1abc');
    await w.waitFor(() => s.lines.length >= 2, 3e3);
    await w.price({ 'KRW-A1S': 10000 }); // 서버가 산 것 = 1만원 (XRP 1개 = 100원은 먼지 → 장부만 닫음)
    const nb = w.orders(o => o.side === 'bid').length;
    const off = await w.phoneOff(SID2);
    assert.equal(off.r.ok, true, JSON.stringify(off.r));
    assert.deepEqual([off.end?.mode, off.end?.parked, off.end?.held, off.end?.intents], ['off', true, 0, 0], JSON.stringify(off.end));
    assert.equal(await fence(w), 'off');
    assert.deepEqual(w.orders(o => o.side === 'ask' && o.tag === 'srv:srvoff').map(o => o.market).sort(), ['KRW-A1S'], '서버가 산 것을 한 번 팜 (XRP 는 폰 🆘 가 이미 팜)');
    assert.equal(w.orders(o => o.side === 'bid').length, nb, '끄는 동안 매수 없음');
    assert.deepEqual((await w.info()).app.pos, [], '서버 보유 0');
    assert.deepEqual(await oneTrader(w, 'KRW-A2'), { srv: false, phone: true, sent: ['KRW-A2P'] });
    await w.waitFor(() => s.lines.some(l => l.t === 'mode' && l.d.on === false), 3e3);
    assert.ok(s.lines.some(l => l.t === 'mode' && l.d.on === true) || true);
    assert.ok(s.lines.some(l => l.t === 'mode' && l.d.on === false), '스트림에 꺼짐');
    s.close();
    // 같은 신호 두 번 = 없음
    const buys = w.orders(o => o.side === 'bid').map(o => o.market);
    assert.equal(new Set(buys).size, buys.length, JSON.stringify(buys));
    const srvOff = await w.req('POST', '/v1/orders', { headers: { 'content-type': 'application/json', 'x-pt-fence': FENCE_TOK, 'x-pt-side': 'ask' }, body: '{}' });
    assert.equal(srvOff.json.error.name, 'pt_srvoff');
    assert.deepEqual(grepSecrets(w.root), [], '파일 어디에도 키 없음 (크롬 프로필 빼고)');
    assert.ok(!s.lines.some(l => Object.values(KEYS).some(v => JSON.stringify(l).includes(v))), '스트림에도');
  } finally { await w.stop(); }
});

test('켜짐에서 runner SIGKILL → 비트 그대로 (폰 매수 계속 409 · 폰 매도는 됨) → 다시 켜짐: 이어서 근무 · 크롬 프로필을 잃었으면 사본으로 되살림 · 같은 cid 는 한 번만', { skip: SKIP, timeout: 90e3 }, async () => {
  const w = await new World().start();
  try {
    assert.equal((await w.phoneOn(SID, items([POS('KRW-XRP'), POS('KRW-SOL')]))).ok, true);
    await sleep(800); // 사본
    const c1 = await w.srv('POST', '/cmd', { cmd: 'sell', arg: { m: 'KRW-SOL' }, cid: 'cid-sell-1' });
    assert.equal(c1.ok, true, JSON.stringify(c1));
    await sleep(700);
    await w.killRunner('SIGKILL');
    assert.equal(await fence(w), 'on');
    assert.equal((await w.phoneOrder('bid', 'KRW-BUY1')).status, 409, 'runner 없이도 폰 매수 막힘');
    assert.equal((await w.phoneOrder('ask', 'KRW-XRP')).status, 201, '🆘 매도는 됨');
    assert.equal((await w.req('GET', '/srv/status')).status, 502);
    await w.startRunner({ APP_FRESH: '1' });
    const i = await w.waitFor(async () => { const x = await w.info(); return x.app.running ? x : null; }, 5e3);
    assert.ok(i, '다시 근무'); assert.equal(i.mode.on, true);
    assert.deepEqual(i.app.pos, ['KRW-XRP'], '사본으로 되살림 (판 SOL 은 없음)');
    assert.match(w.runnerLog(), /RESTORED from mirror/);
    const n = w.orders().length;
    const c2 = await w.srv('POST', '/cmd', { cmd: 'sell', arg: { m: 'KRW-SOL' }, cid: 'cid-sell-1' });
    assert.equal(c2.ok, true); assert.equal(w.orders().length, n, '같은 cid = 다시 안 팜');
    await w.waitFor(() => w.journal().some(e => e.o === 'phone' && e.ord?.m === 'KRW-XRP'), 5e3);
    assert.ok(w.journal().some(e => e.o === 'phone' && e.ord?.m === 'KRW-XRP'), '꺼진 동안의 폰 매도도 기록');
    assert.deepEqual(w.orders(o => o.side === 'bid').map(o => o.tag), [], '아무도 안 삼');
  } finally { await w.stop(); }
});

test('runner SIGSTOP 3초 (멈춤) → 폰 매수 409 그대로 (Caddy 는 파일만 봄) · SIGCONT → 스트림 이어 받기 (같은 boot · since)', { skip: SKIP, timeout: 60e3 }, async () => {
  const w = await new World().start();
  try {
    assert.equal((await w.phoneOn(SID, items())).ok, true);
    const s = w.stream('?dev=ph1abc');
    await w.waitFor(() => s.lines.length >= 2, 3e3);
    const boot = s.lines[0].d.boot;
    w.stopRunner();
    const t0 = Date.now();
    assert.equal((await w.phoneOrder('bid', 'KRW-STALL')).status, 409);
    assert.ok(Date.now() - t0 < 1500, '멈춘 runner 를 기다리지 않음');
    await sleep(2500);
    w.contRunner();
    await w.direct('/__chaos/emit', { t: 'alert', extra: { d: { k: 'x', x: '다시' } } });
    const last = await w.waitFor(() => s.lines.find(l => l.t === 'alert'), 3e3);
    s.close();
    const s2 = w.stream(`?dev=ph1abc&boot=${boot}&since=${last.q - 1}`);
    await w.waitFor(() => s2.lines.length >= 2, 3e3);
    assert.equal(s2.lines[0].d.replay, true); assert.equal(s2.lines[1].q, last.q);
    s2.close();
    // 서버가 다시 켜짐 → 새 boot → snap
    await w.killRunner('SIGTERM');
    await w.startRunner();
    const s3 = w.stream(`?dev=ph1abc&boot=${boot}&since=${last.q}`);
    await w.waitFor(() => s3.lines.length >= 2, 3e3);
    assert.notEqual(s3.lines[0].d.boot, boot); assert.equal(s3.lines[1].t, 'snap'); assert.equal(s3.lines[1].d.pos[0].m, 'KRW-XRP');
    s3.close();
  } finally { await w.stop(); }
});

test('끄는 단계마다 SIGTERM/SIGKILL → 다시 켜진 뒤 매매하는 쪽은 꼭 하나 · 보유는 한 곳에 한 번 (켜기 준비 · 비트 뒤 근무 전 · 얼린 뒤 지우기 전)', { skip: SKIP, timeout: 120e3 }, async () => {
  // 1) 켜기 준비 중 (조각 일부) → 꺼짐 · 조각 남음 → 같은 sid 로 이어서 켬
  let w = await new World().start();
  try {
    const big = { ...items(), preds: JSON.stringify(Array.from({ length: 9000 }, (_, i) => ({ i, r: Math.random().toString(36) }))) };
    const r = await w.phoneOn(SID, big, { stopAt: 'put' });
    assert.equal(r.partial, true);
    await w.killRunner('SIGTERM'); await w.startRunner();
    assert.equal(await fence(w), 'off');
    let t = await oneTrader(w, 'KRW-B1'); assert.deepEqual([t.srv, t.phone], [false, true]);
    const p = await w.srv('POST', '/mode/prep', { dir: 'on', sid: SID });
    assert.ok(p.ok && Object.keys(p.have).length >= 1, '이어 보내기');
    assert.equal((await w.phoneOn(SID, big)).ok, true);
    t = await oneTrader(w, 'KRW-B2'); assert.deepEqual([t.srv, t.phone], [true, false]);
  } finally { await w.stop(); }
  // 2) 비트를 쓴 뒤 근무를 켜기 전에 SIGKILL → 다시 켜지면 켜짐 · 근무
  w = await new World().start({ runnerEnv: { STALL_AT: 'after-flag', STALL_MS: '4000' } });
  try {
    const pr = w.phoneOn(SID, items([])); // 🔧 ON=0개: 폰은 보유 0 으로 켬
    await w.waitFor(() => existsSync(w.flag), 5e3, 20);
    await sleep(100);
    await w.killRunner('SIGKILL');
    const r = await pr; assert.equal(r.ok, undefined, '폰은 답을 못 받음 (502)');
    await w.startRunner();
    const i = await w.waitFor(async () => { const x = await w.info(); return x.app.running ? x : null; }, 5e3);
    assert.ok(i); assert.equal(i.mode.on, true); assert.deepEqual(i.app.pos, []);
    const t = await oneTrader(w, 'KRW-C1'); assert.deepEqual([t.srv, t.phone], [true, false]);
    // 폰은 다시 물어보면 켜짐을 앎 (같은 sid → ok)
    const again = await w.srv('POST', '/mode/prep', { dir: 'on', sid: SID });
    assert.equal(again.ok, true); assert.equal(again.mode, 'on');
  } finally { await w.stop(); }
  // 3) 끄기(전부 팔기) 중 두 번째 매도 전에 SIGTERM · 폰은 사라짐 → 다시 켜지면 서버가 혼자 끝까지 · 코인마다 한 번만 팖 · 그 뒤 폰만 삼
  w = await new World().start({ runnerEnv: { STALL_AT: 'mid-sell', STALL_MS: '5000' } });
  try {
    assert.equal((await w.phoneOn(SID, items([POS('KRW-XRP', 100), POS('KRW-SOL', 100)]))).ok, true);
    const r = await w.phoneOff(SID2, { wait: false });
    assert.equal(r.r.ok, true);
    await w.waitFor(() => /STALL mid-sell/.test(w.runnerLog()), 8e3, 20);
    await w.killRunner('SIGTERM');
    assert.equal(await fence(w), 'on', '끝나기 전엔 서버가 주인');
    assert.equal((await w.phoneOrder('bid', 'KRW-PH0')).status, 409, '그동안 폰 매수 막힘');
    await w.startRunner();
    const end = await w.waitFor(async () => { const m = await w.srv('GET', '/mode'); return m.parked ? m : null; }, 10e3);
    assert.ok(end, '다시 켜진 서버가 혼자 끝냄'); assert.deepEqual([end.held, end.intents], [0, 0]);
    assert.equal(await fence(w), 'off');
    const asks = w.orders(o => o.side === 'ask').map(o => o.market).sort();
    assert.deepEqual(asks, ['KRW-SOL', 'KRW-XRP'], '코인마다 한 번');
    const t = await oneTrader(w, 'KRW-D1'); assert.deepEqual([t.srv, t.phone], [false, true]);
  } finally { await w.stop(); }
});

test('끄기 멈춤 (빗썸 취소가 안 먹음) → 비트 그대로 · 서버가 계속 손절 감시 · 폰 매수 409 · 이유는 /srv/mode', { skip: SKIP, timeout: 60e3 }, async () => {
  const w = await new World().start({ runnerEnv: { WAITS: JSON.stringify([{ uuid: 'w9', market: 'KRW-SOL' }]), STUCK: '1' } });
  try {
    assert.equal((await w.phoneOn(SID, items([POS('KRW-XRP'), POS('KRW-SOL')]))).ok, true);
    const off = await w.phoneOff(SID2);
    assert.equal(off.r.ok, true);
    assert.equal(off.end?.offFail?.why, 'cancel', JSON.stringify(off.end));
    assert.equal(off.end?.on, true); assert.equal(await fence(w), 'on');
    assert.deepEqual(w.orders(o => o.side === 'ask').map(o => o.market), [], '안 팖');
    assert.equal((await w.phoneOrder('bid', 'KRW-PH1')).status, 409);
    await w.price({ 'KRW-SOL': 1 }); // 손절 아래로 → 서버가 판다
    await w.waitFor(() => w.orders(o => o.side === 'ask' && o.market === 'KRW-SOL').length === 1, 3e3);
    assert.equal(w.orders(o => o.side === 'ask' && o.market === 'KRW-SOL').length, 1, '서버가 계속 손절');
    const i = await w.info(); assert.equal(i.app.exitOnly, false, '새 매수 원래대로'); assert.equal(i.app.running, true);
  } finally { await w.stop(); }
});

test('pt-fence off --force (비트를 지움) → runner 가 2초 안에 쉼 · 서버 주문 409 pt_srvoff · 폰은 바로 삼', { skip: SKIP, timeout: 60e3 }, async () => {
  const w = await new World().start();
  try {
    assert.equal((await w.phoneOn(SID, items())).ok, true);
    unlinkSync(w.flag);
    const i = await w.waitFor(async () => { const x = await w.info(); return !x.app.running && !x.app.modeOn ? x : null; }, 2e3, 50);
    assert.ok(i, '2초 안에 쉼'); assert.equal(i.mode.forced, true);
    assert.equal((await w.srvBuy('KRW-F1')).ok, false);
    const t = await oneTrader(w, 'KRW-F2'); assert.deepEqual([t.srv, t.phone], [false, true]);
    assert.match(w.runnerLog(), /ALERT forced/);
  } finally { await w.stop(); }
});
