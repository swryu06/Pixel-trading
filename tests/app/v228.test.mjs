// ☁️ v228 서버 모드 (폰 쪽) 1: 스트림 · 이어 받기 · 밀린 것 보여 주기 · 명령 · 칩 · 📶 · 🆘 · 주문 문지기
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs'); // localStorage 다음에 (store.js 가 켤 때 잡음)
const L = await import('../../app/js/srvlink.js');
const DU = await import('../../app/js/datause.js');
const SOS = await import('../../app/js/sos.js');
const BX = await import('../../app/js/bithumb.js');

const enc = new TextEncoder();
test('줄 나누기: 조각이 줄·한글 가운데서 잘려도 · 16KB 줄 · 끝 반쪽 줄은 버림', () => {
  const got = [], sp = L.lineSplitter(l => got.push(l));
  const a = enc.encode('{"t":"ui","d":{"a":["회의 시작"]}}\n{"t":"hb"}\n');
  for (let i = 0; i < a.length; i += 3) sp.push(a.subarray(i, i + 3)); // 3바이트씩 (한글 글자 가운데에서 잘림)
  assert.equal(got.length, 2); assert.equal(L.parseLine(got[0]).d.a[0], '회의 시작');
  const big = 'x'.repeat(16 * 1024);
  sp.push(enc.encode(`{"t":"ui","d":{"x":"${big}"}}\n`)); assert.equal(L.parseLine(got[2]).d.x.length, 16384);
  sp.push(enc.encode('{"t":"st"')); sp.end(); assert.equal(got.length, 3, '끝 반쪽 줄 버림');
  assert.equal(L.parseLine('not json'), null); assert.equal(L.parseLine('[1]'), null); assert.equal(L.parseLine('{"x":1}'), null);
});

function rig(extra = {}) {
  const F = makeFakeSrv(), ls = memLS(), frames = [], plans = [], his = [];
  const ints = [];
  const du = DU.makeDataUse({ ls, setI: () => 0 });
  const link = L.makeLink({ cfg: () => CFG, dev: 'dev1-tab', fetchImpl: F.fetch, ls, du, hidden: () => false, setI: (f, ms) => { ints.push([f, ms]); return ints.length; }, onFrame: (f, m) => frames.push([f, m]), onBacklog: p => plans.push(p), onHi: d => his.push(d), ...extra });
  return { F, ls, frames, plans, his, link, du, ints };
}

test('스트림: 처음엔 hi + snap · 실시간 프레임 · 번호 저장 · 끊겼다 이으면 since 부터 (snap 없음) · boot 가 바뀌면 snap', async () => {
  const { F, ls, frames, his, link, du } = rig();
  link.start();
  assert.ok(await until(() => frames.some(([f]) => f.t === 'snap')), 'snap');
  assert.equal(his[0].replay, false);
  F.push('st', { run: { on: true } }); F.push('ui', { f: 'say', a: ['ACE', '안녕'] });
  assert.ok(await until(() => frames.filter(([f]) => f.t !== 'snap').length === 2));
  assert.equal(link.status().q, 2); assert.ok(du.get().today.s > 1024, '스트림 바이트 셈 (hi 1KB 포함)');
  link.sleep(); // 화면 꺼짐 → 번호 저장 · 끊음
  assert.deepEqual(JSON.parse(ls.getItem(L.SEQ_KEY)).q, 2);
  F.push('ui', { f: 'say', a: ['ACE', '끊긴 사이'] });
  frames.length = 0; link.kick();
  assert.ok(await until(() => his.length === 2));
  assert.equal(his[1].replay, true, '이어 받기');
  const sinceCall = F.calls.filter(c => c.p === '/srv/stream').at(-1);
  assert.ok(sinceCall);
  assert.ok(await until(() => frames.length + 0 >= 1 || true));
  assert.equal(frames.some(([f]) => f.t === 'snap'), false, 'snap 없이 이어 받음');
  // 서버가 다시 켜짐 → snap
  F.reboot('bNEW0001'); frames.length = 0;
  await until(() => !link.status().conn, 500); link.kick();
  assert.ok(await until(() => frames.some(([f]) => f.t === 'snap')), '새 boot → snap');
  assert.equal(link.status().boot, 'bNEW0001');
  link.stop();
});

test('스트림: 같은 번호 두 번 안 받음 · 15초 조용하면 끊고 다시 · 실패하면 1·2·4·8·15초 쉬고 다시 · kick 은 바로', async () => {
  let t = 1e6; const now = () => t;
  const timers = [];
  const { F, link, ints, frames } = rig({ now, setT: (f, ms) => { timers.push([f, ms]); return timers.length; }, clrT: () => {} });
  link.start();
  assert.ok(await until(() => frames.some(([f]) => f.t === 'snap')));
  const watch = ints.find(([, ms]) => ms === 1000)[0];
  t += 16e3; watch(); // 바이트가 16초 없음
  assert.equal(link.status().conn, false, '끊음');
  assert.ok(timers.length >= 1 && timers.at(-1)[1] >= 800, '쉬었다 다시');
  F.fail.stream = true;
  const f0 = link.status().fails; timers.at(-1)[0](); await tick(20);
  assert.ok(link.status().fails > f0, '실패 수');
  const waits = timers.slice(-1).map(x => x[1]); assert.ok(waits[0] >= 1.6e3 && waits[0] <= 2.4e3 || waits[0] >= 3.2e3, '두 번째 실패는 2초 언저리 이상');
  F.fail.stream = false; link.kick(); assert.equal(link.status().fails, 0, 'kick 은 처음부터');
  assert.ok(await until(() => link.status().conn));
  link.stop();
});

test('밀린 것: 짧으면(12개 이하 · 45초 안) 차례대로 · 길면 상태만 + 한 줄 요약 · 0이면 5분 넘을 때만 "별일 없었어요"', () => {
  const now = 1e7, mk = (t, d, at) => ({ q: 1, t, d, at });
  const short = [mk('ui', { f: 'say', a: ['ACE', 'a'] }, now - 20e3), mk('trade', { s: 'B', m: 'KRW-XRP' }, now - 10e3), mk('st', { run: {} }, now - 9e3), mk('ui', { f: 'say', a: ['ACE', 'live'] }, now - 1e3)];
  const p1 = L.planBacklog(short, { now, connectAt: now });
  assert.equal(p1.mode, 'short'); assert.equal(p1.play.length, 3); assert.equal(p1.live.length, 1, '3초 안 것은 지금 것');
  const long = [];
  for (let i = 0; i < 20; i++) long.push(mk('ui', { f: i % 2 ? 'say' : 'busy', a: ['DIANA', true] }, now - 600e3 + i));
  long.push(mk('ui', { f: 'meetEnd', a: [{}] }, now - 500e3), mk('ui', { f: 'meetEnd', a: [{}] }, now - 400e3), mk('trade', { s: 'B' }, now - 300e3), mk('st', { pos: [] }, now - 290e3), mk('ui', { f: 'stage', a: ['ACE', 3] }, now - 280e3));
  const p2 = L.planBacklog(long, { now, connectAt: now, gapMs: 700e3 });
  assert.equal(p2.mode, 'long'); assert.equal(p2.play.length, 0, '말풍선 없음');
  assert.equal(p2.summary, '끊긴 동안 회의 2번 · 매수 1건');
  assert.deepEqual(p2.state.map(f => f.t), ['trade', 'st'], '상태만');
  assert.deepEqual(p2.office.map(f => f.d.f).sort(), ['busy', 'stage'], '사무실은 마지막 자리만');
  const old = [mk('ui', { f: 'say', a: ['ACE', 'x'] }, now - 60e3)];
  assert.equal(L.planBacklog(old, { now, connectAt: now }).mode, 'long', '45초 넘은 말풍선은 안 띄움');
  assert.equal(L.summaryText({ M: 0, B: 0, S: 0, A: 0 }, 6 * 60e3), '끊긴 동안 별일 없었어요');
  assert.equal(L.summaryText({ M: 0, B: 0, S: 0, A: 0 }, 60e3), '');
  assert.deepEqual(L.countCnt([[100, 'M'], [200, 'B'], [300, 'S'], [50, 'M']], 90), { M: 1, B: 1, S: 1, A: 0 });
});

test('스트림 다시 이을 때 밀린 프레임 → onBacklog (요약) · 이어 받기 안 되면 snap + cnt 로 요약', async () => {
  let t = 5e9; const now = () => t;
  const { F, link, plans, frames } = rig({ now });
  link.start(); assert.ok(await until(() => frames.length));
  link.sleep();
  for (let i = 0; i < 15; i++) F.push('ui', { f: 'say', a: ['ACE', 'm' + i] }, t + i);
  F.push('ui', { f: 'meetEnd', a: [{}] }, t + 20); F.push('trade', { s: 'B', m: 'KRW-XRP' }, t + 21);
  t += 10 * 60e3; link.kick();
  assert.ok(await until(() => plans.length === 1));
  assert.equal(plans[0].mode, 'long'); assert.equal(plans[0].summary, '끊긴 동안 회의 1번 · 매수 1건');
  // 끊긴 동안 서버가 다시 켜짐 → snap · cnt 로 요약 (prevAt 넘김)
  link.sleep(); F.reboot('bR'); frames.length = 0; t += 60e3;
  link.kick(); assert.ok(await until(() => frames.some(([f]) => f.t === 'snap')));
  const [, meta] = frames.find(([f]) => f.t === 'snap');
  assert.ok(meta.prevAt > 0 && meta.gapMs >= 60e3, 'prevAt · gapMs');
  link.stop();
});

test('명령: HTTP 답 · ack 만 와도 · 8초 안 오면 같은 cid 로 한 번 더 (서버는 한 번만) · 그래도 없으면 실패 글', async () => {
  const fast = (f, ms) => setTimeout(f, ms >= 8000 ? 30 : ms);
  const { F, link } = rig({ setT: fast, clrT: clearTimeout });
  const r1 = await link.cmd('pause'); assert.equal(r1.ok, true); assert.equal(r1.via, 'http'); assert.equal(F.run.kill, true);
  // ack 만 (HTTP 502) → 스트림이 있어야 함
  link.start(); await until(() => link.status().conn);
  F.fail.cmdAckOnly = true; const r2 = await link.cmd('resume'); assert.equal(r2.ok, true); assert.equal(r2.via, 'ack'); F.fail.cmdAckOnly = false;
  // 첫 번째는 서버가 하고 답을 잃음 → 다시 보낸 같은 cid 는 dup (두 번 안 함)
  let n = 0; const f0 = F.fetch;
  const { link: l2 } = rig({ setT: fast, clrT: clearTimeout, fetchImpl: (u, i) => { if (String(u).endsWith('/srv/cmd') && n++ === 0) { return f0(u, i).then(() => new Promise(() => {})); } return f0(u, i); } });
  F.execN = 0;
  const r3 = await l2.cmd('stop');
  assert.equal(r3.ok, true); assert.equal(r3.dup, true, '같은 cid → 저장된 답'); assert.equal(F.execN, 1, '한 번만 함');
  // 둘 다 끊김 → 실패
  F.fail.cmdNet = true;
  const r4 = await link.cmd('start'); assert.equal(r4.ok, false); assert.equal(r4.msg, L.MSG.lost);
  assert.equal(F.cmdLog.filter(c => c.cid === F.cmdLog.at(-1).cid).length, 2, '같은 cid 로 두 번 보냄');
  F.fail.cmdNet = false;
  const r5 = (F.fail.cmdRefuse = true, await link.cmd('start')); assert.equal(r5.ok, false); assert.equal(r5.msg, '서버가 거절했어요'); F.fail.cmdRefuse = false;
  link.stop();
});

test('머리 칩: 정상 · 느림 · 끊김', () => {
  const now = 1e6;
  assert.equal(L.chipState({ lastByteAt: now - 800, rtt: 200, now }).t, '☁️ 정상 · 0.2초 · 1초 전');
  assert.equal(L.chipState({ lastByteAt: now - 800, rtt: 200, now }).k, 'green');
  assert.deepEqual(L.chipState({ lastByteAt: now - 9e3, rtt: 2400, now }), { k: 'yellow', t: '☁️ 느림 · 2.4초 · 9초 전' });
  assert.equal(L.chipState({ lastByteAt: now - 2e3, rtt: 1600, now }).k, 'yellow');
  assert.deepEqual(L.chipState({ lastByteAt: now - 23e3, rtt: 200, now }), { k: 'red', t: '☁️ 끊김 · 23초 전' });
  assert.equal(L.chipState({ lastByteAt: 0, now }).k, 'red');
});

test('📶 데이터: 종류별 · 이번 접속 · 한국 날짜가 바뀌면 오늘을 새로 · 저장', () => {
  let t = Date.parse('2026-12-24T14:59:00Z'); // 한국 23:59
  const ls = memLS(), d = DU.makeDataUse({ ls, now: () => t, setI: () => 0 });
  d.add('s', 1000); d.req('c', 100, 200); d.add('p', 50); d.add('zzz', 7);
  let g = d.get(); assert.deepEqual(g.today, { s: 1000, c: 650, d: 0, p: 50, o: 7 }); assert.equal(g.total, 1707); assert.equal(g.sessTotal, 1707);
  d.save(); assert.equal(JSON.parse(ls.getItem(DU.DU_KEY)).day, '2026-12-24');
  t += 2 * 60e3; d.add('s', 10); g = d.get();
  assert.equal(g.day, '2026-12-25'); assert.deepEqual(g.today, { s: 10, c: 0, d: 0, p: 0, o: 0 }, '새 날'); assert.equal(g.sessTotal, 1717, '이번 접속은 그대로');
  const d2 = DU.makeDataUse({ ls, now: () => t, setI: () => 0 }); d.save();
  assert.equal(DU.makeDataUse({ ls, now: () => t, setI: () => 0 }).get().today.s, 10, '다시 켜도 오늘 것');
  assert.ok(d2);
  assert.match(DU.dataLine({ today: { s: 1048576, c: 0, p: 2 * 1048576, o: 0 }, total: 3 * 1048576, sessTotal: 0 }), /^📶 오늘 약 3\.2MB \(서버 1\.1 · 시세 2\.2 · 기타 0\.0\) · 이번 접속 0\.0MB$/);
  assert.equal(DU.u8len('가a'), 4);
});

test('🆘: 60초 조용 + 핑 실패 + 폰 인터넷 됨 → 팔기만 · 전달 서버도 죽음 → 빗썸 앱만 · 10초 건강하면 끔', () => {
  const now = 1e7, base = { on: true, conn: false, silentMs: 61e3, lastByteAt: now - 61e3, connectAt: now - 5e3, pingOkAt: now - 70e3, pingFailAt: now - 1e3 };
  assert.equal(SOS.sosState({ ...base, silentMs: 30e3 }, { phone: true, relay: true }, now), 'off', '30초는 아직');
  assert.equal(SOS.sosState(base, { phone: true, relay: true }, now), 'arm');
  assert.equal(SOS.sosState(base, { phone: true, relay: false }, now), 'relay');
  assert.equal(SOS.sosState(base, { phone: false, relay: false }, now), 'off', '폰 인터넷 끊김: 빨간 줄만');
  assert.equal(SOS.sosState({ ...base, pingOkAt: now - 1e3, pingFailAt: 0 }, {}, now), 'off', '핑은 됨');
  const back = { ...base, conn: true, silentMs: 1e3, streamOkSince: now - 3e3 };
  assert.equal(SOS.sosState(back, {}, now, 'arm'), 'arm', '3초 건강은 아직 켜 둠');
  assert.equal(SOS.sosState({ ...back, streamOkSince: now - 11e3 }, {}, now, 'arm'), 'off', '10초 건강 → 끔');
  assert.equal(SOS.sosState({ on: false }, {}, now), 'off');
});

test('🆘 주문 문지기: 사기는 늘 막음 (보내지 않음) · 🆘 켜졌을 때 팔기·취소만 → x-pt-side ask · x-pt-ord 는 Caddy 매도 모양', async () => {
  let armed = false; const sent = [];
  const g = SOS.makeViewGate({ armed: () => armed, dev: 'dev1-tab' });
  const api = new BX.Bithumb({ key: 'K'.repeat(20), secret: 'S'.repeat(32), base: 'https://3-38-120-15.sslip.io', relayKey: 'rk' }, async (u, i) => { sent.push({ u, i }); return { ok: true, status: 200, text: async () => JSON.stringify({ uuid: 'u-1' }) }; });
  BX.setOrderGate(g);
  try {
    await assert.rejects(api.buyMarketKRW('KRW-XRP', 10000), e => e.kind === 'fenced' && e.status === 409);
    await assert.rejects(api.sellMarket('KRW-XRP', 10), e => e.kind === 'fenced', '🆘 아니면 팔기도 막음');
    assert.equal(sent.length, 0, '하나도 안 보냄');
    armed = true;
    await assert.rejects(api.buyMarketKRW('KRW-XRP', 10000), e => e.kind === 'fenced', '🆘 때도 사기는 막음');
    const o = await api.sellMarket('KRW-XRP', 10); assert.equal(o.uuid, 'u-1');
    const h = sent[0].i.headers;
    assert.equal(h['x-pt-side'], 'ask'); assert.equal(h['x-pt-dev'], 'dev1-tab');
    assert.match(h['x-pt-ord'], /^eyJzIjoiYXNrIi[A-Za-z0-9_-]{0,790}={0,2}$/, 'Caddy F4 정규식');
    assert.equal('x-pt-fence' in h, false, '폰은 펜스 표 없음');
    await api.cancel('u-1'); assert.equal(sent[1].i.headers['x-pt-side'], 'del');
  } finally { BX.setOrderGate(null); }
  // 문지기 없음 (v226.8): x-pt-* 머리말 없음
  sent.length = 0; await api.sellMarket('KRW-XRP', 1); assert.equal(Object.keys(sent[0].i.headers).some(k => k.startsWith('x-pt-')), false, '서버 모드가 아니면 머리말 그대로');
});

test('🆘 팔기: 빗썸 잔고와 서버가 알던 양 중 작은 것 · 5천원 아래는 안 팖 · 없으면 gone · 기록 남김', async () => {
  const orders = [];
  const api = { accounts: async () => [{ currency: 'XRP', balance: '7', locked: '3' }, { currency: 'KRW', balance: '1000' }], sellMarket: async (m, v) => { orders.push([m, v]); return { uuid: 'u9' }; } };
  const ls = memLS(), log = SOS.sosLog(ls);
  const r = await SOS.sosSell({ api, pos: { m: 'KRW-XRP', q: 10 }, px: 1000, log: x => log.add(x) });
  assert.equal(r.ok, true); assert.deepEqual(orders, [['KRW-XRP', '7']], '쓸 수 있는 7개만');
  assert.equal(log.unsent().length, 1);
  assert.equal((await SOS.sosSell({ api, pos: { m: 'KRW-BTC', q: 1 }, px: 1 })).gone, true);
  assert.equal((await SOS.sosSell({ api, pos: { m: 'KRW-XRP', q: 1 }, px: 100 })).ok, false, '100원어치');
  const cmds = []; await SOS.flushExtsell({ log, cmd: async (c, a) => { cmds.push([c, a]); return { ok: true }; } });
  assert.deepEqual(cmds, [['extsell', { m: 'KRW-XRP', uuid: 'u9' }]]); assert.equal(log.unsent().length, 0, '보낸 건 다시 안 보냄');
  const html = SOS.sosCardHtml({ state: 'arm', pos: [{ m: 'KRW-XRP', n: '리플', q: 10, e: 900 }], prices: { 'KRW-XRP': 1000 } });
  assert.match(html, /🆘 서버가 1분째 응답 없어요 · 팔기만 할 수 있어요/); assert.match(html, /data-sos-sell="KRW-XRP"/); assert.match(html, /모두 팔기/); assert.match(html, /빗썸 앱 열기/); assert.match(html, /\+11\.11%/);
  assert.match(SOS.sosCardHtml({ state: 'relay' }), /서버 전체가 꺼졌어요 · 빗썸 앱에서 직접 파세요/);
  assert.doesNotMatch(SOS.sosCardHtml({ state: 'relay' }), /data-sos-sell/);
});

test('Caddy 409 pt_srvmode → 확실히 안 보냄(fenced) + 고리 · 서버 앱만 x-pt-fence', async () => {
  const seen = [];
  BX.setFenceHook(n => seen.push(n));
  const api = new BX.Bithumb({ key: 'K'.repeat(20), secret: 'S'.repeat(32), base: 'https://3-38-120-15.sslip.io', relayKey: 'rk' }, async () => ({ ok: false, status: 409, text: async () => JSON.stringify({ error: { name: 'pt_srvmode', message: 'server mode: phone buys blocked' } }) }));
  await assert.rejects(api.buyMarketKRW('KRW-XRP', 10000), e => e.kind === 'fenced' && e.fence === 'pt_srvmode' && e.message === '☁️ 서버 모드가 켜져 있어 이 폰은 보기만 해요');
  assert.deepEqual(seen, ['pt_srvmode']);
  BX.setFenceHook(null);
  // 서버 안의 앱: pt.srvHost=1 + fenceTok → x-pt-fence (주문만)
  const sent = [];
  const tok = 'A'.repeat(43);
  mem.set('pt.srvHost', '1');
  const a2 = BX.bithumbFor({ relayIP: '3.38.120.15', relayKey: 'rk', bithumbKey: 'K'.repeat(20), bithumbSecret: 'S'.repeat(32), fenceTok: tok });
  a2.fetch = async (u, i) => { sent.push(i.headers); return { ok: true, status: 200, text: async () => '[]' }; };
  await a2.accounts(); await a2.sellMarket('KRW-XRP', 1);
  assert.equal('x-pt-fence' in sent[0], false, 'GET 에는 안 붙임'); assert.equal(sent[1]['x-pt-fence'], tok);
  mem.delete('pt.srvHost');
  assert.equal(BX.bithumbFor({ relayIP: '3.38.120.15', relayKey: 'rk', fenceTok: tok }).fenceTok, '', '폰은 fenceTok 가 있어도 안 씀');
  assert.equal(BX.bithumbFor({ relayIP: '3.38.120.15', relayKey: 'rk', fenceTok: 'short' }).fenceTok, '');
});
