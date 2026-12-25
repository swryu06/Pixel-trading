// 🧯 v228.18 서버 오류함: 오류·경고 고리 (200줄 · 48시간 · 같은 글은 횟수) · 키·메일·IP 지움 · st 'eb' 요약 · ackAudit 터널 쪽 · 폰 카드·칩·복사
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const E = await import('../../app/js/errbox.js');
const { errAdd, errTap } = await import('../../app/js/errlog.js');
const { registerSecrets } = await import('../../app/js/redact.js');
const { parseCmd } = await import('../../server/lib.mjs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-25T01:00:00Z');
const fresh = () => { mem.clear(); E.ebReset(); E.ebSetSecrets(() => []); E.ebSetKnownIp(''); };

test('🧯 글 지우기: 설정 키 · 등록 키 · 메일 · IP(서버 고정 IP 말고) · 긴 hex/base64 · sk-/Bearer/JWT', () => {
  fresh();
  const KEY = 'bithumbSecretValue_AbC123xyz', REL = 'relayPw-9f8e7d', TG = '7654321:AAEhBOweik9ai2o4kKxXyZz0123456789abcd';
  registerSecrets(['registeredKeyValue12345']);
  E.ebSetSecrets(() => [KEY, REL]); E.ebSetKnownIp('3.38.120.15');
  const s = E.ebClean(`fail ${KEY} pw=${REL} ${REL} mail owner.name+x@example.co.kr at 10.0.0.7 and 3.38.120.15 hex deadbeefdeadbeefdeadbeef00 b64 QUJDREVGR0hJSktMTU5PUFFSU1RVVldY1234 sk-ant-api03-abcdefgh Bearer abc.def.ghi123 eyJhbGciOi.eyJzdWIiOiIx.sig ${TG} registeredKeyValue12345 https://secret-host.example.com/x?y=1`);
  for (const bad of [KEY, REL, 'owner.name', 'example.co.kr', '10.0.0.7', 'deadbeefdeadbeef', 'QUJDREVG', 'sk-ant-api03', 'abc.def.ghi123', 'eyJhbGciOi', 'AAEhBOweik9', 'registeredKeyValue12345', 'secret-host']) assert.ok(!s.includes(bad), `지움: ${bad} · ${s}`);
  assert.ok(s.includes('3.38.120.15'), '서버 고정 IP 는 그대로'); assert.ok(s.includes('[메일 지움]')); assert.ok(s.includes('[IP 지움]'));
  assert.ok(E.ebClean('x'.repeat(500)).length <= E.EB.len);
  registerSecrets([]);
});

test('🧯 고리: 같은 글은 한 줄에 횟수·처음·마지막 · 맨 뒤로 · 200줄 · 48시간 · pt. 아닌 이 기계 칸에 저장', () => {
  fresh();
  E.ebAdd('e', 'order', '매수 주문 실패: 잔고 부족', T0);
  E.ebAdd('w', 'guard', '⚠ 하루 손실 한도 가까움', T0 + 1000);
  const x = E.ebAdd('e', 'order', '매수 주문 실패: 잔고 부족', T0 + 60e3);
  assert.equal(x.n, 2); assert.equal(x.a, T0); assert.equal(x.b, T0 + 60e3);
  assert.equal(E.ebList().length, 2); assert.equal(E.ebList().at(-1).m, '매수 주문 실패: 잔고 부족', '맨 뒤로');
  E.ebAdd('w', 'order', '매수 주문 실패: 잔고 부족', T0 + 61e3); assert.equal(E.ebList().length, 3, '심각도가 다르면 따로');
  for (let i = 0; i < 250; i++) E.ebAdd('e', 'console', `오류 ${i}`, T0 + 120e3 + i);
  assert.equal(E.ebList().length, E.EB.max);
  E.ebAdd('e', 'js', '새 오류', T0 + E.EB.keepMs + 200e3);
  assert.equal(E.ebList().length, 1, '48시간 지난 줄은 지움');
  // 저장: 'pt-errbox' (백업·옮기기·화면용 기록은 'pt.' 칸만 봄)
  assert.ok([...mem.keys()].includes('pt-errbox')); assert.ok(![...mem.keys()].some(k => k.startsWith('pt.')));
  E.ebReset(); assert.equal(E.ebList()[0].m, '새 오류', '다시 켜도 남음');
});

test('🧯 어디서 오나: errlog 고리 · 기록 줄(SYS·GUARD 만) · console 감싸기', () => {
  fresh();
  assert.deepEqual(E.ebFromErrlog('net', '끊김'), { k: 'w', s: 'net', m: '끊김' });
  assert.deepEqual(E.ebFromErrlog('error', '🧠 AI 연결 실패', 'llm.js'), { k: 'e', s: 'ai', m: '🧠 AI 연결 실패 @ llm.js' });
  assert.equal(E.ebFromErrlog('promise', 'x').s, 'promise'); assert.equal(E.ebFromErrlog('warn', '튄 체결').k, 'w');
  assert.deepEqual(E.ebFromLog('SYS', '🆘 주문 조회 실패: timeout'), { k: 'e', s: 'order' });
  assert.deepEqual(E.ebFromLog('SYS', '오류: AI 응답 없음'), { k: 'e', s: 'ai' });
  assert.deepEqual(E.ebFromLog('SYS', '⚠ 서버의 오늘 손익을 못 받았어요'), { k: 'w', s: 'app' });
  assert.equal(E.ebFromLog('SYS', '☁️ 서버 근무 시작'), null);
  assert.deepEqual(E.ebFromLog('GUARD', '🛑 하루 손실 한도 · 새 매수 멈춤'), { k: 'w', s: 'order' });
  assert.deepEqual(E.ebFromLog('GUARD', '⛔ 위험 신호'), { k: 'w', s: 'guard' });
  assert.equal(E.ebFromLog('GUARD', '리스크팀 통과'), null);
  assert.equal(E.ebFromLog('TARO', '차트 오류 가능성은 낮아요'), null, '직원 분석 글은 안 봄');
  // errlog errAdd → 고리
  errTap((k, m, w, t) => { const x = E.ebFromErrlog(k, m, w); E.ebAdd(x.k, x.s, x.m, t); });
  errAdd('error', 'TypeError: x is undefined', 'https://my.host.example/app/js/engine.js?v=1:12', T0);
  errTap(null);
  const l = E.ebList().at(-1); assert.equal(l.k, 'e'); assert.equal(l.s, 'js'); assert.ok(l.m.startsWith('TypeError')); assert.ok(!l.m.includes('my.host.example'));
  // console
  const got = [], con = { error: (...a) => got.push(['e', ...a]), warn: (...a) => got.push(['w', ...a]), log: () => {} };
  assert.equal(E.installErrBox({ con }), true); assert.equal(E.installErrBox({ con }), false, '한 번만');
  con.error(new Error('폭발'), { a: 1 }); con.warn('조심', 3); con.warn('조심', 3);
  assert.equal(got.length, 3, '원래 console 도 그대로');
  const cs = E.ebList().filter(x => x.s === 'console');
  assert.equal(cs.length, 2); assert.ok(cs[0].m.startsWith('폭발')); assert.equal(cs[1].n, 2);
});

test('🧯 요약(st eb)·쪽(터널)·받은 값 다듬기 · 크기 한도', () => {
  fresh();
  for (let i = 0; i < 120; i++) E.ebAdd(i % 3 ? 'w' : 'e', 'app', `경고 ${i} ${'가'.repeat(150)}`, T0 + i * 60e3);
  E.ebAdd('i', 'start', '앱 시작 v228.18', T0 + 200 * 60e3);
  const now = T0 + 200 * 60e3, sm = E.ebSum(now, { v: 'v228.18' });
  assert.equal(sm.n, 120, 'ℹ 시작은 안 셈'); assert.equal(sm.e, 40); assert.equal(sm.w, 80); assert.equal(sm.v, 'v228.18');
  assert.equal(sm.top.length, 3); assert.equal(sm.top[0].k, 'i'); assert.ok(sm.top.every(x => x.m.length <= E.EB.topLen));
  assert.ok(JSON.stringify(sm).length < 1200, 'st 에 넣어도 작음');
  assert.equal(E.ebSum(now + 25 * 3600e3).n < 120, true, '24시간 밖은 개수에서 빠짐');
  // 쪽
  assert.equal(E.ebM(0), 'KRW-ZZEBL00'); assert.equal(E.ebM(11), 'KRW-ZZEBL0B'); assert.ok(E.isEbM(E.ebM(3))); assert.ok(!E.isEbM('KRW-ZZVDM000000')); assert.ok(!E.isEbM('KRW-BTC'));
  assert.deepEqual(parseCmd({ cmd: 'ackAudit', arg: { m: E.ebM(7) } }), { cmd: 'ackAudit', arg: { m: E.ebM(7) } }, '지금 서버 프로그램이 받는 모양');
  const p0 = E.ebPage(0, { now }), all = [];
  assert.equal(p0.eb, 1); assert.ok(p0.of >= 5); assert.equal(p0.list[0].k, 'i', '새 것부터');
  for (let i = 0; i < p0.of; i++) { const p = E.ebTunnel(E.ebM(i)).run; assert.ok(JSON.stringify(p).length <= E.EB.pageMax, `쪽 ${i} 크기`); all.push(...p.list); }
  assert.ok(all.length >= 100);
  // 받은 값: 이상한 칸은 버리고 글 길이 자름
  const si = E.ebSumIn({ rev: 3, n: '5', e: 2, w: 3, lastE: 9, v: 'x'.repeat(50), top: [{ k: 'e', s: 'evil', m: '<img src=x onerror=1>', n: 2, b: 5 }, { k: 'zz', m: 1, b: 1 }, null] });
  assert.equal(si.n, 5); assert.equal(si.v.length, 20); assert.equal(si.top.length, 1); assert.equal(si.top[0].s, 'app');
  assert.equal(E.ebPageIn({ eb: 1, i: 0, of: 99, list: [{ k: 'w', s: 'ai', m: 'x', b: 1 }] }).of, E.EB.pagesMax);
  assert.equal(E.ebPageIn({ vd: 1 }), null);
});

test('🧯 카드·복사 글: 글은 escape · 서버/이 폰 · 키 없음 · 최근 50줄', () => {
  fresh();
  const SEC = 'claudeKeyValue-1234567890abcdef';
  E.ebSetSecrets(() => [SEC]);
  const list = Array.from({ length: 70 }, (_, i) => ({ k: i % 2 ? 'w' : 'e', s: 'order', m: i === 0 ? `<script>alert(1)</script> ${SEC}` : `줄 ${i}`, n: i === 1 ? 4 : 1, a: T0, b: T0 + i * 1000 }));
  const srv = { n: 12, e: 5, w: 7, v: 'v228.18', top: list.slice(0, 3), lastE: T0 };
  const h = E.ebCardHtml({ srv, list, own: { n: 1, e: 1, w: 0 }, open: true });
  assert.ok(h.includes('🧯 서버 오류 12건 (최근 24시간)')); assert.ok(h.includes('❌ 5 · ⚠ 7')); assert.ok(!h.includes('<script>')); assert.ok(h.includes('&lt;script&gt;'));
  assert.ok(h.includes('×4')); assert.ok(h.includes('data-eb="copy"')); assert.ok(h.includes('📱 이 폰 오류 1건'));
  assert.ok(h.includes('12-25 10:00'), 'KST 시각');
  assert.ok(E.ebCardHtml({ list: [], own: { n: 0, e: 0, w: 0 } }).includes('🧯 이 폰 오류 0건'));
  const r = E.ebReport({ appV: 'v228.18', srvV: 'v228.17', mode: 'srv', srvList: list, srvSum: srv, ownList: [{ k: 'e', s: 'js', m: '폰 오류', n: 1, a: T0, b: T0 }], now: T0 });
  assert.ok(r.includes('폰 앱 v228.18 · 서버 앱 v228.17')); assert.ok(!r.includes(SEC)); assert.ok(r.includes('[서버]')); assert.ok(r.includes('폰 오류'));
  assert.equal(r.split('\n').filter(l => /^\d\d-\d\d \d\d:\d\d [❌⚠]/.test(l)).length, 51, '서버 50 + 폰 1');
});

test('🧯 서버 페이지: ackAudit 터널은 오류함 쪽만 (잔고 대조 그대로) · st 루프·snap 에 eb', async () => {
  fresh();
  E.ebAdd('e', 'order', '매도 주문 실패', Date.now());
  const H = await import('../../app/js/srvhost.js');
  const ls = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, String(v)); }, removeItem(k) { this.m.delete(k); }, key: () => null, length: 0 };
  ls.setItem('pt.srvHost', '1');
  const engine = { cfg: { mode: 'paper' }, st: { positions: [], orderIntents: [], day: {} }, prices: {}, timer: null, tick: async () => {}, start() {}, stop() {}, reload() {} };
  const sent = []; let loop = null;
  const host = H.makeSrvHost({ engine, S: { load: () => null, rawOf: () => null }, ls, ver: () => 'v228.18', emit: e => sent.push(e), ui: {}, setI: f => { loop = f; return 0; } });
  await host.api.cmd('mismatch', { m: 'KRW-BTC' });
  const r = await host.api.cmd('ackAudit', { m: E.ebM(0) });
  assert.equal(r.ok, true); assert.equal(r.run.eb, 1); assert.equal(r.run.list.at(-1)?.m ?? r.run.list[0].m, '매도 주문 실패');
  assert.deepEqual(host.api.status().mism, ['KRW-BTC'], '대조 상태 그대로');
  loop();
  const st = sent.filter(e => e.t === 'st' && e.d.eb);
  assert.equal(st.length, 1); assert.equal(st[0].d.eb.e, 1); assert.equal(st[0].d.eb.v, 'v228.18');
  loop(); assert.equal(sent.filter(e => e.t === 'st' && e.d.eb).length, 1, '바뀔 때만');
  E.ebAdd('w', 'guard', '⚠ 새 경고', Date.now()); loop();
  assert.equal(sent.filter(e => e.t === 'st' && e.d.eb).length, 2);
  assert.equal(host.api.snap().eb.w, 1);
});

test('🧯 폰 카드: 서버 모드 요약 → 펼치면 전체 쪽 받기 · 빨간 칩(새 ❌) · 확인하면 꺼짐 · 예전 서버 앱 · 복사', async () => {
  fresh();
  const els = {}; const mk = id => (els[id] ||= { id, innerHTML: '', textContent: '', title: '', sets: 0, classList: { s: new Set(['hide']), toggle(c, on) { if (on) this.s.add(c); else this.s.delete(c); }, contains(c) { return this.s.has(c); } }, h: {}, addEventListener(t, f) { this.h[t] = f; } });
  for (const id of ['eb-box', 'eb-chip']) mk(id);
  const $ = sel => els[sel.slice(1)] || null;
  // 서버 쪽 고리 (터널은 진짜 ebTunnel 로 · 다른 고리처럼 쓰려고 지금 고리에서 만듦)
  for (let i = 0; i < 40; i++) E.ebAdd(i % 4 ? 'w' : 'e', 'order', `서버 줄 ${i}`, T0 + i * 1000);
  const srvSum = E.ebSum(T0 + 50e3, { v: 'v228.18' }), srvPages = Array.from({ length: E.ebPage(0, { now: T0 + 50e3 }).of }, (_, i) => E.ebPage(i, { now: T0 + 50e3 }));
  fresh(); // 폰 고리는 비움
  let old = false, posts = 0, copied = '';
  const viewer = { on: true, V: { M: { eb: srvSum } }, link: { vdPost: async m => { posts++; return old ? { status: 200, j: { ok: true, msg: '확인했어요' } } : { status: 200, j: { ok: true, msg: '', run: srvPages[parseInt(m.slice(-2), 36)] } }; } } };
  let chipped = 0;
  const box = E.setupEbBox({ $, getViewer: () => viewer, appV: 'v228.18', now: () => T0 + 60e3, copy: async t => { copied = t; }, onChip: () => chipped++ });
  box.render(); box.chip();
  assert.ok(els['eb-box'].innerHTML.includes('🧯 서버 오류 40건')); assert.ok(els['eb-box'].innerHTML.includes('🔄 전체 받기'));
  assert.equal(els['eb-chip'].classList.contains('hide'), false); assert.ok(els['eb-chip'].textContent.startsWith('🧯 '));
  // 칩 누르기 → 펼침 · 본 것으로 · 전체 받기
  els['eb-chip'].h.click(); await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
  assert.equal(chipped, 1); assert.equal(posts, srvPages.length); assert.equal(box.st.full.list.length, 40);
  box.render(); box.chip(); assert.equal(els['eb-chip'].classList.contains('hide'), true, '본 뒤엔 칩 꺼짐');
  assert.ok(els['eb-box'].innerHTML.includes('서버 줄 0'), '전체 목록');
  // 새 ❌ 가 서버에 생기면 다시 칩
  viewer.V.M.eb = { ...srvSum, rev: srvSum.rev + 1, lastE: T0 + 90e3, e: srvSum.e + 1, top: [{ k: 'e', s: 'ai', m: '새 AI 오류', n: 1, a: T0 + 90e3, b: T0 + 90e3 }, ...srvSum.top.slice(0, 2)] };
  box.st.open = false; box.chip(); assert.equal(els['eb-chip'].classList.contains('hide'), false);
  // 복사
  els['eb-box'].h.click({ target: { closest: () => ({ dataset: { eb: 'copy' } }) } }); await new Promise(r => setTimeout(r, 0));
  assert.ok(copied.includes('서버 앱 v228.18')); assert.ok(copied.includes('[서버]'));
  // 예전 서버 앱 (run 없음) → 최근 몇 줄만
  old = true; box.st.full = null; await box.full();
  assert.ok(box.st.msg.includes('예전 버전'));
  // 서버 모드가 아니면 이 폰 고리
  viewer.on = false; E.ebAdd('e', 'js', '폰 오류', T0 + 61e3); box.render(); box.chip();
  assert.ok(els['eb-box'].innerHTML.includes('🧯 이 폰 오류 1건 (최근 24시간)'), '이 폰 개수'); assert.ok(els['eb-box'].innerHTML.includes('폰 오류')); assert.ok(!els['eb-box'].innerHTML.includes('📱 이 폰 오류'), '서버 모드에서만 따로 한 줄');
  assert.equal(els['eb-chip'].textContent, '🧯 1');
});

test('🧯 연결: main · errlog · srvhost · sw · index · 터널이 매매 명령이 아님 · 저장 칸', () => {
  const main = read('app/js/main.js'), html = read('app/index.html'), sw = read('app/sw.js'), sh = read('app/js/srvhost.js'), src = read('app/js/errbox.js');
  assert.ok(main.includes('errTap(') && main.includes('installErrBox()') && main.includes('setupEbBox(') && main.includes('ebFromLog(who, tx)'));
  assert.ok(/vo = !!viewer\?\.on/.test(main), '서버 모드 폰은 서버 글을 이 폰 오류로 안 셈');
  assert.ok(html.includes('id="eb-box"') && html.includes('id="eb-chip"'));
  assert.ok(sw.includes("'js/errbox.js'"));
  assert.ok(sh.indexOf('isEbM(arg?.m)') < sh.indexOf('isVdM(arg?.m)') && sh.indexOf('isEbM(arg?.m)') < sh.indexOf('needMode(name)'), '터널은 모드·매매 검사 전에 바로 답');
  assert.ok(!/['"]pt\.errbox|['"]pt\.ebSeen/.test(src), "'pt.' 칸이 아님 (백업·옮기기·화면용 기록에 안 들어감)");
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(src), '바깥으로 안 보냄');
});
