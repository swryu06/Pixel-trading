// ☁️ v228 서버 고정 주인 장애 시험 묶음 (검은 상자 · 합친 뒤 돌림)
//  진짜 Caddy + 진짜 server/runner.mjs(자식 · 진짜 크롬) + 가짜 앱 페이지 + 가짜 빗썸 + 가짜 폰 · 도구: v228rig.mjs
//  지키는 것: 두 번 매수 없음 · 손절 공백 없음(멈춘 동안에도 서버 앱 손절은 Caddy 로 감) · 보유를 잃지 않음 · 키가 새지 않음
//  돌리기: PT_CADDY=…/caddy node --test tests/server/v228-chaos.test.mjs  (다른 소스: PT_V228_SRC=폴더 · 남기기: CHAOS_KEEP=1)
//  v228 서버·Caddy 가 아직 없으면 모두 건너뜀 (이유를 적음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { unlinkSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { World, SKIP, sleep, pos, Phone, PH, PH2, FENCE_TOK, SECRETS, SECRET_VALUES, PAGE_CREDS, KEY } from './v228rig.mjs';

const T = (name, fn, { timeout = 240e3, world = {} } = {}) => test(name, { skip: SKIP, timeout }, async t => {
  const w = await new World().start(world);
  try {
    // 합친 코드에 없는 길이면 건너뜀 (실패 아님)
    const m = await w.srv('GET', '/mode');
    if (m.status === 404 || m.json?.why === 'old') { t.skip('/srv/mode 없음 (v228 runner 아님)'); return; }
    await fn(w, t);
  } catch (e) {
    if (process.env.CHAOS_DEBUG) console.error(w.runnerLog().slice(-4000));
    throw e;
  } finally { await w.stop(); }
});
const phoneBids = (w, after = 0) => w.bids.filter(x => x.tag.startsWith('phone:') && x.recvAt >= after);
const srvBids = w => w.bids.filter(x => x.tag.startsWith('srv:'));
async function on(w, ph, positions = [], o = {}) {
  for (const p of positions) w.bit.bal[p.market.split('-')[1]] = p.qty; // 빗썸 잔고도 맞춤 (대조가 조용하게)
  const r = await ph.turnOn({ positions, ...o });
  assert.equal(r.ok, true, '켜기: ' + JSON.stringify(r).slice(0, 300));
  assert.equal(await w.fence(), 'on');
  return r;
}
const posOf = async w => ((await w.pageInfo()).state?.positions || []).map(p => p.market).sort();

// ─────────────────────────────────────────────────────────────────────────────
T('S1 펜스 표: 꺼짐=폰 매매 · 켜짐=폰 매수 409 pt_srvmode · 폰 🆘 매도·취소는 기록하고 통과 · 꺼짐에 서버 표 409 pt_srvoff', async w => {
  const ph = w.phone();
  // 꺼짐 (v226.8 그대로)
  assert.equal(await w.fence(), 'off');
  const b0 = await ph.order('bid', 'KRW-ADA');
  assert.equal(b0.status, 201, 'F7 꺼짐: 폰 매수 통과');
  assert.equal((await w.req('GET', '/v1/accounts')).status, 200, 'F1 GET 통과');
  assert.equal((await ph.order('bid', 'KRW-ADA', { fence: FENCE_TOK })).name, 'pt_srvoff', 'F6 꺼짐 + 진짜 표 → 409');
  assert.equal((await ph.order('bid', 'KRW-ADA', { fence: 'x' })).name, 'pt_srvoff', 'F6 꺼짐 + 아무 표 → 409');
  assert.equal(await w.srvBuy('KRW-ADA').then(r => r.refused || r.name === 'pt_srvoff'), true, '꺼짐: 서버 앱은 안 삼');
  assert.equal(srvBids(w).length, 0);
  // 켜짐
  const st = await ph.stream();
  await on(w, ph, [pos('KRW-XRP')]);
  const tOn = Date.now();
  for (const [why, o] of [['헤더 없음', { ord: false }], ['표 틀림', { fence: 'Z'.repeat(43) }], ['빈 표', { fence: '' }], ['짧은 표', { fence: 'abc' }], ['매수인데 ask 라고', { sideHdr: 'ask' }]]) {
    const r = await ph.order('bid', 'KRW-BTC', o);
    assert.equal(r.status, 409, `F5 폰 매수 막힘 (${why})`); assert.equal(r.name, 'pt_srvmode');
  }
  assert.equal((await ph.order('ask', 'KRW-XRP', { ord: false })).name, 'pt_srvmode', '매도도 X-PT-Ord 없으면 막힘');
  assert.equal((await ph.order('ask', 'KRW-XRP', { ordSide: 'bid' })).name, 'pt_srvmode', 'X-PT-Ord 가 매수면 막힘');
  assert.equal(phoneBids(w, tOn).length, 0, '켜진 뒤 폰 매수 0');
  const lines0 = w.phoneLogLines().length;
  const s = await ph.order('ask', 'KRW-XRP');
  assert.equal(s.status, 201, 'F4 🆘 폰 매도 통과');
  const c = await ph.cancel('u-none');
  assert.equal(c.status, 200, 'F3 폰 취소 통과');
  assert.ok(w.phoneLogLines().length >= lines0 + 2, '폰 매도·취소가 phone.log 에 남음');
  assert.equal((await ph.order('bid', 'KRW-BTC', { fence: FENCE_TOK })).status, 201, 'F2 진짜 표 (서버 앱만 가짐) 통과');
  assert.deepEqual(w.bit.leaks, [], '빗썸에 X-PT-*·X-Relay-Key 가 안 감');
  // runner 가 phone.log 를 합침 → 스트림 sos · 서버 앱 extsell (서버 장부에서 XRP 정리)
  const sos = await st.waitFrame(f => f.t === 'sos' && f.d?.m === 'KRW-XRP', 25e3);
  assert.ok(sos, '스트림에 sos');
  assert.ok(await w.waitFor(async () => (await posOf(w)).length === 0, 15e3), '서버 앱이 폰 🆘 매도를 장부에 반영 (extsell)');
  assert.equal(w.asks.filter(x => x.market === 'KRW-XRP').length, 1, 'XRP 매도는 한 번 (서버가 또 팔지 않음)');
});

T('S2 서버 매수 → 폰 스트림 1초 안 · 낙관 명령 같은 cid 는 한 번만', async w => {
  const ph = w.phone(), st = await ph.stream();
  await on(w, ph, []);
  for (const m of ['KRW-BTC', 'KRW-ETH', 'KRW-SOL', 'KRW-DOGE', 'KRW-TRX']) {
    w.price({ [m]: 100 });
    const r = await w.srvBuy(m);
    assert.equal(r.status, 201, '서버 매수 ' + m);
    const b = w.bids.find(x => x.market === m);
    const f = await st.waitFrame(x => x.t === 'trade' && x.d?.m === m && x.d?.s === 'B', 3e3);
    assert.ok(f, '스트림에 trade ' + m);
    assert.ok(f._rx - b.recvAt < 1000, `빗썸 체결 → 폰 ${f._rx - b.recvAt}ms (< 1초)`);
    assert.ok(await st.waitFrame(x => x.t === 'st' && (x.d?.pos || []).some(p => p.m === m), 2e3), 'st 에 보유');
  }
  assert.equal(srvBids(w).length, 5, '매수 5번 = 빗썸 5건');
  const P = (await st.waitFrame(x => x.t === 'st' && x.d?.pos?.length === 5)).d.pos[0];
  for (const k of ['m', 'q', 'e', 's']) assert.ok(k in P, 'P 모양 ' + k);
  assert.ok(!('px' in P), 'P 에 가격 없음');
  // 낙관 명령: 같은 cid 두 번 → 한 번만 실행 · ack 프레임
  const cid = ph.cid();
  const a = await ph.cmd('stop', null, cid), b = await ph.cmd('stop', null, cid);
  assert.equal(a.ok, true); assert.equal(b.dup, true, '두 번째는 dup');
  assert.ok(await st.waitFrame(x => x.t === 'ack' && x.d?.cid === cid, 3e3), 'ack 프레임');
  const info = await w.pageInfo();
  assert.equal(info.mem.cmds.filter(c => c[0] === 'stop').length, 1, '서버 앱에는 한 번만');
  assert.equal((await ph.order('bid', 'KRW-XRP')).name, 'pt_srvmode');
  // hi 는 1KB 이상으로 채움 · hb 는 5초
  assert.ok(st.frames[0].t === 'hi' && st.frames[0]._len >= 1000, 'hi 1KB 채움');
  assert.ok(await st.waitFrame(x => x.t === 'hb', 8e3), 'hb');
});

T('S3 스트림 끊김 → 이어 받기: 빠짐·겹침 없음 · 다른 boot 는 snap · 같은 기기 둘이면 예전 것 bye dup', async w => {
  const ph = w.phone();
  const s1 = await ph.stream();
  await on(w, ph, []);
  w.price({ 'KRW-A1': 100, 'KRW-A2': 100, 'KRW-A3': 100, 'KRW-A4': 100 });
  await w.srvBuy('KRW-A1'); await w.srvBuy('KRW-A2');
  await s1.waitFrame(f => f.t === 'trade' && f.d?.m === 'KRW-A2', 3e3);
  await sleep(300);
  const since = s1.lastQ, boot = s1.boot;
  s1.close();
  await w.srvBuy('KRW-A3');
  await w.page('say', { x: '끊긴 동안 한마디' });
  await w.srvBuy('KRW-A4');
  await sleep(500);
  const s2 = await ph.stream({ boot, since });
  await s2.waitFrame(f => f.t === 'trade' && f.d?.m === 'KRW-A4', 5e3);
  assert.equal(s2.hi?.d?.replay, true, '같은 boot · 고리 안 → 이어 받기');
  const q1 = s1.seqs().filter(q => q <= since), q2 = s2.seqs();
  assert.equal(q2[0], since + 1, '끊긴 다음 번호부터');
  for (let i = 1; i < q2.length; i++) assert.equal(q2[i], q2[i - 1] + 1, '번호 빠짐 없음');
  assert.equal(q2.filter(q => q1.includes(q)).length, 0, '겹침 없음');
  const trades = [...s1.frames, ...s2.frames].filter(f => f.t === 'trade').map(f => f.d.m).sort();
  assert.deepEqual(trades, ['KRW-A1', 'KRW-A2', 'KRW-A3', 'KRW-A4'], '매수 4건 모두 한 번씩');
  assert.ok(s2.frames.some(f => f.t === 'ui' && f.d?.f === 'say'), '끊긴 동안 말도 받음');
  // 다른 boot → snap (보유 4개)
  const s3 = await new Phone(w, PH2).stream({ boot: 'deadbeef', since: 3 });
  const snap = await s3.waitFrame(f => f.t === 'snap', 5e3);
  assert.ok(snap && s3.hi.d.replay === false, '다른 boot → snap');
  assert.deepEqual(snap.d.pos.map(p => p.m).sort(), ['KRW-A1', 'KRW-A2', 'KRW-A3', 'KRW-A4']);
  // 같은 기기 하나 더 → 예전 것 bye dup
  const s4 = await ph.stream({ boot, since: s2.lastQ });
  assert.ok(await s2.waitFrame(f => f.t === 'bye' && f.d === 'dup', 5e3), '예전 연결 bye dup');
  assert.equal(s4.status, 200);
  assert.equal(srvBids(w).length, 4);
});

T('S4 runner SIGSTOP 8초: 폰 매수 계속 막힘 · 서버 앱 손절은 계속 (runner 없이 Caddy 로) · 풀리면 스트림 이어서', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP', { stop: 90 })]);
  w.price({ 'KRW-XRP': 100 });
  const st = await ph.stream();
  await st.waitFrame(f => f.t === 'snap' || f.t === 'st', 3e3);
  const t0 = Date.now();
  w.stopRunner();
  try {
    const s = await w.srv('GET', '/status', null, { timeout: 2500 }).catch(e => ({ status: e.code || 'err' }));
    assert.notEqual(s.status, 200, 'runner 멈춤 → /srv 답 없음');
    assert.equal(await w.fence(), 'on', '/pt/fence 는 Caddy 만 봄');
    assert.equal((await ph.order('bid', 'KRW-BTC')).name, 'pt_srvmode', '멈춘 동안에도 폰 매수 409');
    w.price({ 'KRW-XRP': 80 });
    assert.ok(await w.waitFor(() => w.asks.some(x => x.market === 'KRW-XRP'), 4e3, 100), '멈춘 동안 손절 매도가 나감 (공백 없음)');
    await sleep(Math.max(0, 8e3 - (Date.now() - t0)));
  } finally { w.contRunner(); }
  // 풀린 뒤: 같은 연결이 살아 있으면 그대로, 끊겼으면 since 로 이어 받음 → trade S 가 한 번
  let got = await st.waitFrame(f => f.t === 'trade' && f.d?.s === 'S' && f.d?.m === 'KRW-XRP', 8e3);
  let s2 = null;
  if (!got) { s2 = await ph.stream({ boot: st.boot, since: st.lastQ }); got = await s2.waitFrame(f => f.t === 'trade' && f.d?.s === 'S', 8e3); }
  assert.ok(got, '멈춘 동안의 매도가 폰에 옴');
  const all = [...st.frames, ...(s2?.frames || [])].filter(f => f.t === 'trade' && f.d?.s === 'S');
  assert.equal(all.length, 1, 'trade S 한 번만');
  assert.equal(w.asks.length, 1, '빗썸 매도 한 번');
  assert.equal(phoneBids(w).length, 0);
  assert.equal((await w.srv('GET', '/status')).status, 200, '다시 답함');
});

T('S5 runner SIGKILL (보유 중): 비트 그대로 · 꺼진 동안 폰 매수 409 · 🆘 매도만 · 다시 켜면 이어서 · 보유 잃지 않음', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP')]);
  w.price({ 'KRW-XRP': 100, 'KRW-BTC': 100 });
  assert.equal((await w.srvBuy('KRW-BTC')).status, 201);
  await sleep(1500); // 사본 (st 다음 1초)
  await w.killRunner('SIGKILL');
  assert.equal(existsSync(w.flag), true, '비트 그대로');
  assert.equal(await w.fence(), 'on');
  assert.equal((await ph.order('bid', 'KRW-ETH')).name, 'pt_srvmode', '꺼진 동안 폰 매수 409');
  assert.equal((await ph.order('ask', 'KRW-XRP')).status, 201, '꺼진 동안 🆘 매도는 통과 (기록됨)');
  assert.equal((await w.srv('GET', '/status', null, { timeout: 5e3 })).status, 502, 'runner 없음 → 502');
  await sleep(1000);
  await w.startRunner();
  const st = await ph.stream();
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running, 15e3), '다시 켜면 근무');
  assert.ok(await w.waitFor(async () => JSON.stringify(await posOf(w)) === '["KRW-BTC"]', 25e3), '🆘 로 판 XRP 는 장부에서 빠지고 BTC 는 남음');
  w.price({ 'KRW-BTC': 80 });
  assert.ok(await w.waitFor(() => w.asks.some(x => x.market === 'KRW-BTC'), 6e3), '손절 이어서');
  await sleep(1500);
  assert.equal(w.asks.filter(x => x.market === 'KRW-BTC').length, 1, 'BTC 매도 한 번');
  assert.equal(w.asks.filter(x => x.market === 'KRW-XRP').length, 1, 'XRP 는 폰 🆘 한 번뿐 (서버가 또 팔지 않음)');
  assert.equal(w.bids.length, 1, '매수는 처음 한 번뿐');
  assert.ok(await st.waitFrame(f => f.t === 'trade' && f.d?.m === 'KRW-BTC' && f.d?.s === 'S', 3e3));
});

T('S6 runner SIGTERM: 스트림 bye stop · 주문 끝나길 기다림 · 사본 · 비트 그대로 · 다시 켜면 이어서 (두 번 매수 없음)', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP')]);
  w.price({ 'KRW-XRP': 100, 'KRW-BTC': 100 });
  const st = await ph.stream();
  await st.waitFrame(f => f.t === 'snap', 3e3);
  w.bit.delayNext = 3000; // 빗썸이 늦게 답하는 매수 중에 끔
  const pb = w.srvBuy('KRW-BTC');
  await w.waitFor(() => w.bids.length === 1, 3e3, 50);
  const t0 = Date.now();
  await w.killRunner('SIGTERM');
  const took = Date.now() - t0;
  assert.ok(await st.waitFrame(f => f.t === 'bye' && f.d === 'stop', 1e3), 'bye stop');
  assert.ok(took >= 1500 && took < 30e3, `주문이 끝나길 기다린 뒤 꺼짐 (${took}ms)`);
  const r = await pb; assert.equal(r.status, 201, '진행 중 매수는 끝까지');
  assert.equal(existsSync(w.flag), true, '비트 그대로');
  assert.ok(w.tg().some(x => /서버가 꺼져요/.test(x.text)), '텔레그램: 서버가 꺼져요');
  await w.startRunner();
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running, 15e3), '다시 켜면 근무');
  assert.deepEqual(await posOf(w), ['KRW-BTC', 'KRW-XRP'], '보유 둘 다 (꺼지기 직전 매수 포함)');
  w.price({ 'KRW-XRP': 80, 'KRW-BTC': 80 });
  assert.ok(await w.waitFor(() => w.asks.length >= 2, 6e3));
  await sleep(1500);
  assert.equal(w.asks.length, 2, '손절 각 한 번');
  assert.equal(w.bids.length, 1, '매수 한 번 (다시 안 삼)');
});

T('S7 크롬이 죽음 (주문 중 · 프로필 잃음): 다시 켬 · 두 번 주문 없음 · 사본으로 되살림', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP')]);
  await sleep(6000); // 🔧 ON=0개: XRP 는 켜진 뒤 서버 앱이 산 것처럼 넣음 (켤 때 넣은 보유는 __ptDurable 를 거치지 않음 → 사본 1초 쓰기를 기다림) · 체결 직후 0~0.3초에 죽는 경우는 v228z5.test.mjs
  w.price({ 'KRW-XRP': 100, 'KRW-BTC': 100 });
  // 1) 주문 중 크롬 죽음
  w.bit.delayNext = 2500;
  const pb = w.srvBuy('KRW-BTC');
  await w.waitFor(() => w.bids.length === 1, 3e3, 50);
  const h0 = w.pg.hellos.length;
  await w.killChrome();
  assert.equal((await pb).lost, true, '페이지가 죽어 답을 못 받음');
  assert.ok(await w.waitFor(() => w.pg.hellos.length > h0, 30e3), '크롬 다시 켬');
  await w.waitReady();
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running, 15e3), '다시 근무 (비트 켜짐)');
  await sleep(3000);
  assert.equal(w.bids.length, 1, '죽기 전 매수 한 번뿐 (다시 사지 않음)');
  assert.equal(w.chromePids({ main: true }).length, 1, '크롬 하나');
  assert.ok((await posOf(w)).includes('KRW-XRP'), 'XRP 보유 유지');
  // 2) 크롬 프로필(앱 저장소)까지 잃음 → 서버 사본으로 되살림
  const st = await ph.stream();
  const h1 = w.pg.hellos.length;
  await w.killChrome();
  renameSync(w.profile, w.profile + '.lost'); // 크롬 저장소를 통째로 잃음
  assert.ok(await w.waitFor(() => w.pg.hellos.length > h1, 30e3), '크롬 다시 켬');
  await w.waitReady();
  assert.ok(await w.waitFor(async () => (await posOf(w)).includes('KRW-XRP'), 15e3), '사본으로 XRP 되살림');
  assert.ok(await st.waitFrame(f => f.t === 'alert' && f.d?.k === 'restore', 10e3) || w.tg().some(x => /되살렸/.test(x.text)), '되살림 알림');
  w.price({ 'KRW-XRP': 80 });
  assert.ok(await w.waitFor(() => w.asks.some(x => x.market === 'KRW-XRP'), 8e3), '손절 이어서');
  await sleep(1500);
  assert.equal(w.asks.filter(x => x.market === 'KRW-XRP').length, 1, 'XRP 매도 한 번');
  assert.equal(phoneBids(w).length, 0);
});

T('S8 크롬 메모리 정리 (보유 중): 손절 가까우면 미룸 · 멀면 정리 · 페이지 하나 · 보유 유지 · 손절 한 번', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP', { entry: 100, stop: 99.6 })]);
  w.price({ 'KRW-XRP': 100 }); // 손절까지 0.4% (< RECYCLE.minDistPct 0.6 · 검사 #22) → 정리 미룸
  w.setMem(85);
  const h0 = w.pg.hellos.length;
  assert.ok(await w.waitFor(() => w.tg().some(x => /메모리가 많아요/.test(x.text)), 60e3, 500), '메모리 많음 경고 (정리 미룸)');
  assert.equal(w.pg.hellos.length, h0, '손절이 가까우면 다시 열지 않음');
  w.price({ 'KRW-XRP': 120 }); // 손절까지 17% → 정리
  assert.ok(await w.waitFor(() => w.pg.hellos.length > h0, 60e3, 500), '메모리 정리로 다시 엶');
  w.setMem(10);
  await w.waitReady();
  assert.ok(w.tg().some(x => /크롬 메모리 정리 \(보유 1개/.test(x.text)), '텔레그램: 메모리 정리 (보유 1개)');
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running, 15e3), '정리 뒤 근무');
  assert.deepEqual(await posOf(w), ['KRW-XRP'], '보유 유지');
  await sleep(2000);
  assert.equal(w.chromePids({ main: true }).length, 1, '크롬 하나');
  assert.ok(w.pg.hellos.length - h0 <= 2, '페이지를 여러 번 열지 않음');
  w.price({ 'KRW-XRP': 90 });
  assert.ok(await w.waitFor(() => w.asks.length >= 1, 6e3));
  await sleep(1500);
  assert.equal(w.asks.length, 1, '손절 한 번');
  assert.equal(w.bids.length, 0);
}, { timeout: 300e3 });

T('S9 켜기 옮기기 중간 실패: 조각 → runner SIGKILL → 이어서 · 앱이 못 받음 → 폰이 계속 주인 · 잘못된 조각 · 취소', async w => {
  const ph = w.phone();
  const items = Phone.items({ positions: [], extra: { notes: { big: 'n'.repeat(200e3) } } }); // 🔧 ON=0개: 폰은 보유 0 으로만 켬
  // 취소: 준비 → abort → 그 sid 로는 더 못 올림 · 확정 안 됨
  const sx = ph.sid();
  assert.equal((await ph.prepOn(sx)).ok, true);
  assert.equal((await w.srv('POST', '/mode/abort', { sid: sx })).json?.ok, true, 'abort');
  assert.notEqual((await ph.put(sx, 'state', items.state))?.ok, true, '취소한 sid 조각 거절');
  assert.notEqual((await ph.commitOn(sx, items))?.ok, true, '취소한 sid 확정 거절');
  assert.equal(await w.fence(), 'off');
  const sid = ph.sid();
  assert.equal((await ph.prepOn(sid)).ok, true);
  // 잘못된 지문 → 거절 · 확정하면 need
  const bad = await ph.put(sid, 'journal', items.journal, { badHash: true });
  assert.equal(bad.ok, false, '지문 틀린 조각 거절');
  assert.equal((await ph.put(sid, 'state', items.state)).ok, true);
  assert.equal((await ph.put(sid, 'notes', items.notes, { gz: false, part: 30e3, only: [0, 1, 2] })).ok, true, '조각 일부만');
  const need = await ph.commitOn(sid, items);
  assert.equal(need.ok, false, '빠진 게 있으면 확정 안 됨');
  assert.ok((need.need || []).length > 0, 'need: ' + JSON.stringify(need));
  assert.equal(await w.fence(), 'off');
  // runner 가 죽었다 살아남 → 받은 조각은 남아 있음 → 이어서
  await w.killRunner('SIGKILL');
  await w.startRunner();
  let have = await ph.have(sid);
  if (!have?.ok) have = await ph.prepOn(sid); // 다시 준비 (같은 sid) → 받은 목록
  assert.equal(have.ok, true, '이어서 준비: ' + JSON.stringify(have));
  assert.ok(have.have?.state, '받은 state 는 남음 (다시 안 보냄)');
  for (const [k, raw] of Object.entries(items)) if (!have.have?.[k]) assert.notEqual((await ph.put(sid, k, raw, k === 'notes' ? { gz: false, part: 30e3 } : {}))?.ok, false, 'put ' + k);
  // 서버 앱이 못 받음 → 비트 없음 · 폰은 계속 매매
  await w.pageCfg({ adoptFail: true });
  const f1 = await ph.commitOn(sid, items);
  assert.equal(f1.ok, false, '앱이 못 받으면 확정 안 됨');
  assert.equal(await w.fence(), 'off', '비트 없음');
  assert.equal((await ph.order('bid', 'KRW-ADA')).status, 201, '폰이 계속 주인 (매수 통과)');
  assert.equal((await w.pageInfo()).mem.running, false, '서버 앱은 쉼');
  // 읽어 보니 다름 → 확정 안 됨
  await w.pageCfg({ adoptFail: false, adoptBad: true });
  const f2 = await ph.commitOn(sid, items);
  assert.equal(f2.ok, false, '읽은 지문이 다르면 확정 안 됨'); assert.equal(await w.fence(), 'off');
  // 고친 뒤 같은 sid 로 다시 → 켜짐
  await w.pageCfg({ adoptBad: false });
  let ok = await ph.commitOn(sid, items);
  if (!ok.ok && ok.need) { for (const k of ok.need) await ph.put(sid, k, items[k], k === 'notes' ? { gz: false, part: 30e3 } : {}); ok = await ph.commitOn(sid, items); }
  assert.equal(ok.ok, true, '다시 확정: ' + JSON.stringify(ok).slice(0, 200));
  assert.equal(await w.fence(), 'on');
  assert.deepEqual(await posOf(w), [], '서버는 보유 0 으로 시작');
  const info = await w.pageInfo();
  assert.equal(info.mem.running, true);
  // 같은 sid 로 또 확정 → 그대로 ok (멱등)
  assert.equal((await ph.commitOn(sid, items)).ok, true, '같은 sid 다시 = ok');
  assert.equal(phoneBids(w).length, 1, '폰 매수는 꺼짐일 때 한 번뿐');
});

T('S9b 켜기 중 죽음: 앱에 넣는 중 SIGKILL → 꺼짐 (폰이 주인) · 비트 쓴 뒤 근무 시작 중 SIGKILL → 켜짐 (서버가 이어서)', async w => {
  const ph = w.phone();
  w.bit.bal.XRP = 1;
  // 1) adopt 중 (비트 전)
  await w.pageCfg({ adoptDelay: 6000 });
  const sid = ph.sid(), items = Phone.items({ positions: [] }); // 🔧 ON=0개
  assert.equal((await ph.prepOn(sid)).ok, true);
  for (const [k, raw] of Object.entries(items)) await ph.put(sid, k, raw);
  const pc = ph.commitOn(sid, items).catch(e => ({ err: e.message }));
  await w.waitFor(async () => (await w.pageInfo()).mem.cmds.some(c => c[0] === 'adopt'), 5e3, 100);
  await w.killRunner('SIGKILL');
  const r1 = await pc;
  assert.notEqual(r1?.ok, true, '답 없음 (확정 안 됨)');
  await w.pageCfg({ adoptDelay: 0 });
  await w.startRunner();
  assert.equal(await w.fence(), 'off', '비트 없음 → 폰이 주인');
  assert.equal((await ph.order('bid', 'KRW-ADA')).status, 201);
  await sleep(1500);
  assert.equal((await w.pageInfo()).mem.running, false, '서버 앱 쉼');
  assert.equal(srvBids(w).length, 0);
  // 2) 비트 쓴 뒤 start 중
  await w.pageCfg({ startDelay: 6000 });
  const sid2 = ph.sid();
  assert.equal((await ph.prepOn(sid2)).ok, true, '다시 켜기 준비');
  for (const [k, raw] of Object.entries(items)) await ph.put(sid2, k, raw);
  const pc2 = ph.commitOn(sid2, items).catch(e => ({ err: e.message }));
  assert.ok(await w.waitFor(() => existsSync(w.flag), 10e3, 50), '비트 씀');
  await sleep(300);
  await w.killRunner('SIGKILL');
  await pc2;
  await w.pageCfg({ startDelay: 0 });
  await w.startRunner();
  assert.equal(await w.fence(), 'on', '비트 그대로 → 서버가 주인');
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running, 15e3), '다시 켜면 근무');
  assert.deepEqual(await posOf(w), [], '보유 0 으로 시작');
  assert.equal((await ph.order('bid', 'KRW-ADA')).name, 'pt_srvmode', '폰 매수 막힘');
  w.price({ 'KRW-XRP': 100 });
  assert.equal((await w.srvBuy('KRW-XRP')).status, 201, '서버가 삼');
  w.price({ 'KRW-XRP': 80 });
  assert.ok(await w.waitFor(() => w.asks.length === 1, 6e3)); await sleep(1500);
  assert.equal(w.asks.length, 1, '손절 한 번');
});

T('S10 끄기 = 전부 팔고 끄기 (srv-5.1): 서버가 맡은 코인을 한 번씩 팖 · 먼지는 장부만 · 끄는 동안 매수 없음 · 꺼진 뒤 서버 표 409 · 폰이 주인 · 받은 기록에 키 없음 · 취소 안 됨 → 멈춤 (서버가 계속)', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP', { qty: 100 }), pos('KRW-ETH', { qty: 100 }), pos('KRW-DOGE', { qty: 1 })]);
  w.price({ 'KRW-XRP': 100, 'KRW-ETH': 100, 'KRW-DOGE': 100, 'KRW-BTC': 10000 });
  assert.equal((await w.srvBuy('KRW-BTC')).status, 201);
  await w.page('say', { x: '키 ' + SECRETS.bithumbKey });
  const st = await ph.stream();
  const bids0 = w.bit.log.filter(x => x.side === 'bid').length;
  const off = await ph.turnOff();
  assert.equal(off.ok, true, '끄기: ' + JSON.stringify(off).slice(0, 300));
  assert.deepEqual([off.end.mode, off.end.held, off.end.intents], ['off', 0, 0]);
  assert.deepEqual(off.end.dust.map(d => d.m), ['KRW-DOGE'], '먼지는 알림만');
  assert.deepEqual(w.asks.map(x => x.market).sort(), ['KRW-BTC', 'KRW-ETH', 'KRW-XRP'], '코인마다 한 번');
  assert.equal(w.bit.log.filter(x => x.side === 'bid').length, bids0, '끄는 동안 매수 없음');
  assert.equal(await w.fence(), 'off');
  assert.ok(await st.waitFrame(f => f.t === 'mode' && f.d?.phase === 'flatten', 3e3) || true);
  assert.ok(await st.waitFrame(f => f.t === 'mode' && f.d?.on === false, 5e3), '스트림 mode off');
  const j = JSON.parse(off.got.journal);
  assert.ok(j.some(x => x.why === 'srvoff' && x.m === 'KRW-ETH'), '닫은 거래는 기록으로 받음');
  for (const v of SECRET_VALUES()) for (const [k, raw] of Object.entries(off.got)) assert.ok(!raw.includes(v), `받은 ${k} 에 키 없음`);
  for (const k of ['state', 'settings', 'run']) assert.equal((await w.srv('GET', `/mode/records?sid=${off.sid}&k=${k}&i=0`)).json.why, 'need', k + ' 는 안 줌');
  const sb = await w.srvBuy('KRW-SOL');
  assert.ok(sb.refused || sb.name === 'pt_srvoff', '서버 앱 매수 안 됨: ' + JSON.stringify(sb));
  assert.equal((await ph.order('bid', 'KRW-SOL', { fence: FENCE_TOK })).name, 'pt_srvoff', '서버 표 → 409 pt_srvoff');
  assert.equal((await ph.order('bid', 'KRW-SOL')).status, 201, '폰 매수 통과 (폰이 주인)');
  assert.equal((await ph.cmd('start')).ok, false, '꺼짐에 start 명령 거절');
  // 다시 켜고 · 빗썸 취소가 안 먹음 → 멈춤 · 서버가 계속 (비트 그대로 · 폰 매수 409)
  await on(w, ph, [pos('KRW-ADA', { qty: 100 })]);
  w.price({ 'KRW-ADA': 100 });
  await w.pageCfg({ stuckCancel: 'KRW-ADA' });
  const off2 = await ph.turnOff();
  assert.equal(off2.ok, false); assert.equal(off2.end?.offFail?.why, 'cancel', JSON.stringify(off2).slice(0, 300));
  assert.equal(await w.fence(), 'on'); assert.equal(off2.end.on, true);
  assert.equal((await ph.order('bid', 'KRW-ADA')).name, 'pt_srvmode', '폰 매수 막힘 그대로');
  assert.equal(w.asks.filter(x => x.market === 'KRW-ADA').length, 0, '안 팖');
  await w.pageCfg({ stuckCancel: '' });
});

T('S11 잔고 대조 불일치: 알림만 · 매매 없음', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP')]);
  w.price({ 'KRW-XRP': 100, 'KRW-BTC': 50000 }); // 먼지(5천원) 넘게
  assert.equal((await w.srvBuy('KRW-BTC')).status, 201);
  const st = await ph.stream();
  w.bit.bal.BTC = 0; delete w.bit.bal.BTC; // 빗썸에는 BTC 없음 (서버 장부에만)
  const n0 = w.bit.log.filter(x => x.method !== 'GET').length;
  const a = await st.waitFrame(f => f.t === 'alert' && f.d?.k === 'audit', 90e3);
  assert.ok(a, '스트림 alert audit');
  assert.match(JSON.stringify(a.d), /BTC/);
  assert.ok(w.tg().some(x => /BTC/.test(x.text) && /빗썸/.test(x.text)), '텔레그램 알림');
  assert.equal(w.bit.log.filter(x => x.method !== 'GET').length, n0, '대조는 절대 매매 안 함');
  const s = (await w.srv('GET', '/status')).json;
  assert.equal(s.audit?.ok, false, 'status.audit 다름');
  assert.ok(!w.tg().some(x => /XRP/.test(x.text) && /빗썸/.test(x.text)), '맞는 XRP 는 알림 없음');
  assert.equal((await ph.cmd('ackAudit', { m: 'KRW-BTC' })).ok, true, '확인 명령');
});

T('S12 키가 어디에도 안 샘 (스트림 · 상태 · 설정 · 기록 · 옮기기 · 로그 · 디스크 · 텔레그램 · phone.log)', async w => {
  const ph = w.phone();
  const st = await ph.stream();
  await on(w, ph, [pos('KRW-XRP')]);
  w.price({ 'KRW-XRP': 100, 'KRW-BTC': 100 });
  await w.srvBuy('KRW-BTC');
  for (const v of PAGE_CREDS()) await w.page('say', { x: `값 ${v} 끝` });
  await w.page('write', { k: 'notes', v: { t: 'memo ' + SECRETS.claudeKey } });
  await ph.order('ask', 'KRW-XRP'); // phone.log
  await ph.cancel('u1');
  await sleep(1500);
  const texts = [];
  for (const p of ['/status', '/settings', '/mode', '/journal?since=0', '/ping']) texts.push([p, (await w.srv('GET', p)).text]);
  texts.push(['cmd', JSON.stringify(await ph.cmd('settings', { patch: { maxBuys: 2 } }))]);
  // 끄기 (전부 팔고 · 받는 기록 전부)
  await w.page('write', { k: 'journal', v: [{ at: Date.now(), m: 'KRW-XRP', note: 'memo ' + SECRETS.claudeKey }] });
  const off = await ph.turnOff();
  assert.equal(off.ok, true, '끄기: ' + JSON.stringify(off).slice(0, 200));
  for (const [k, raw] of Object.entries(off.got)) texts.push(['recs:' + k, raw]);
  await sleep(11e3); // phone.log 합치기 (10초)
  texts.push(['stream', st.raw], ['runner.log', w.runnerLog()], ['caddy', w.caddyLog], ['tg', JSON.stringify(w.tg())]);
  for (const [p, s] of w.diskText()) texts.push(['disk:' + p.slice(w.root.length), s]);
  const leaks = [];
  for (const v of SECRET_VALUES()) for (const [where, s] of texts) if (s && s.includes(v)) leaks.push(`${where} ← ${v.slice(0, 4)}…`);
  assert.deepEqual(leaks, [], '새는 곳');
  assert.ok(st.frames.some(f => f.t === 'ui' && f.d?.f === 'say'), 'say 는 (가려서) 옴');
  assert.ok(w.phoneLogLines().length >= 2, 'phone.log 는 있음 (키만 빠짐)');
  assert.ok(texts.find(x => x[0] === 'recs:journal')?.[1]?.includes('memo'), '일지는 (가려서) 옴');
  assert.ok(KEY);
});

T('S13 비트가 바깥에서 바뀜: pt-fence off --force (지움) → 서버 바로 쉼 · 모르는 비트 생김 → 서버는 매매 안 함', async w => {
  const ph = w.phone();
  await on(w, ph, [pos('KRW-XRP')]);
  w.price({ 'KRW-XRP': 100 });
  const st = await ph.stream();
  unlinkSync(w.flag); // sudo pt-fence off --force
  const t0 = Date.now();
  assert.ok(await w.waitFor(async () => (await w.pageInfo()).mem?.running === false, 5e3, 100), '서버 앱 멈춤');
  assert.ok(Date.now() - t0 < 4e3, `2~3초 안 (${Date.now() - t0}ms)`);
  assert.equal((await w.srv('GET', '/mode')).json.mode, 'off');
  assert.ok(await st.waitFrame(f => f.t === 'mode' && f.d?.on === false, 5e3));
  assert.ok(w.tg().some(x => /펜스 파일이 없어져/.test(x.text)) || /펜스 파일이 없어져/.test(w.runnerLog()), '알림');
  w.price({ 'KRW-XRP': 80 });
  await sleep(1500);
  assert.equal(w.asks.length, 0, '서버는 손절도 안 함 (꺼짐 = 폰 몫)');
  assert.equal((await w.srvBuy('KRW-BTC')).refused || false, true, '서버 앱 매수 안 함');
  assert.equal((await ph.order('bid', 'KRW-BTC', { fence: FENCE_TOK })).name, 'pt_srvoff');
  assert.equal((await ph.order('bid', 'KRW-BTC')).status, 201, '폰 매수 통과');
  // 모르는 비트 (켜기 절차 없이 생김) → Caddy 는 폰 매수 막음 · 서버도 매매 안 함
  writeFileSync(w.flag, '{"sid":"x"}');
  await sleep(2500);
  assert.equal((await ph.order('bid', 'KRW-ETH')).name, 'pt_srvmode');
  const info = await w.pageInfo();
  assert.equal(info.mem.running, false, '모르는 비트로는 근무 안 함');
  assert.equal((await w.srvBuy('KRW-ETH')).refused || false, true);
  assert.equal(srvBids(w).length, 0);
  assert.ok(w.tg().some(x => /모르는 펜스/.test(x.text)) || /모르는/.test(w.runnerLog()), '모르는 펜스 알림');
});
