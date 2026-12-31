// 🔴 v228.176 주식 실전 켜기 고침: 실전 칸은 서버 것 (통째 보내기·켜기 넘기기로 안 꺼짐) · 폰 카드는 서버 상태 · 서버 모드 끄기 확인 · 단계 알림
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { memLS } = await import('./fakesrv.mjs');
const L = await import('../../app/js/stocklivectl.js');
const H = await import('../../app/js/srvhost.js');
const SV = await import('../../app/js/srvview.js');
const M = await import('../../app/js/stockmock.js');
const SC = await import('../../app/js/synccore.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const memIO = () => { const m = new Map(); return { m, load: (k, d) => (m.has(k) ? JSON.parse(m.get(k)) : d), save: (k, v) => { m.set(k, JSON.stringify(v)); return true; } }; };

function host(settings) {
  const ls = memLS({ 'pt.srvHost': '1' });
  ls.setItem('pt.settings', JSON.stringify(settings));
  const S2 = { rawOf: k => ls.getItem('pt.' + k), importRaw: (k, raw) => { ls.setItem('pt.' + k, raw); return true; }, settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), saveSettings: s => { ls.setItem('pt.settings', JSON.stringify(s)); return true; }, save: (k, v) => { ls.setItem('pt.' + k, JSON.stringify(v)); return true; }, load: (k, d) => { const r = ls.getItem('pt.' + k); return r == null ? d : JSON.parse(r); }, setLeaseHold: () => {}, storeIssue: {} };
  const e = { cfg: S2.settings(), st: { positions: [], day: {} }, timer: null, reload() {}, start() { this.timer = 1; }, stop() { this.timer = null; }, tick: async () => {}, equity: () => 0 };
  const h = H.makeSrvHost({ engine: e, S: S2, ls, emit: () => {}, ui: {}, setI: () => 0, bak: () => null });
  return { h, ls, S2, cfg: () => JSON.parse(ls.getItem('pt.settings')) };
}

test('통째 보내기(📤)·⚙ 저장 diff 는 서버 실전 칸을 못 바꿈 · 카드 단추 패치(그 칸만)는 바꿈 · 끄기 단추는 대표님 표시', async () => {
  const { h, cfg, ls } = host({ mode: 'paper', stockLive: true, stockLiveAdopt: 'a1', stockLiveDeps: [{ id: 'm1', usd: 5 }], maxOpen: 3 });
  // 폰 📤: 폰 설정 통째 (실전 꺼짐·옛 장부 맞추기)
  const phone = { mode: 'paper', stockLive: false, stockLiveAdopt: '', stockAiResume: 'old', stockLiveDeps: [], maxOpen: 5 };
  const body = SV.pushBody(phone, 'paper', () => false);
  for (const k of L.LIVE_SRV_KEYS) assert.ok(!(k in body), `📤 에 ${k} 없음`);
  // 예전 폰이 실전 칸을 섞어 보내도 서버가 뺌
  const r = await h.api.cmd('settings', { patch: phone });
  assert.equal(r.ok, true);
  assert.equal(cfg().stockLive, true, '실전 그대로'); assert.equal(cfg().stockLiveAdopt, 'a1'); assert.equal(cfg().stockLiveDeps.length, 1); assert.equal(cfg().maxOpen, 5, '다른 칸은 바뀜');
  // 카드 단추 (그 칸만)
  assert.equal((await h.api.cmd('settings', { patch: { stockLiveAdopt: 'a2' } })).ok, true); assert.equal(cfg().stockLiveAdopt, 'a2');
  assert.equal(ls.getItem('pt.' + L.OFF_KEYS.own), null);
  assert.equal((await h.api.cmd('settings', { patch: { stockLive: false } })).ok, true); assert.equal(cfg().stockLive, false);
  assert.ok(+ls.getItem('pt.' + L.OFF_KEYS.own) > 0, '대표님 끄기 시각');
  // ctlGuard 순수
  assert.deepEqual(L.ctlGuard({ stockLive: true }).ctl, { stockLive: true });
  assert.deepEqual(L.ctlGuard({ stockLive: false, maxOpen: 1 }), { inc: { maxOpen: 1 }, ctl: null, dropped: ['stockLive'] });
});

test('서버 모드 켜기 넘기기(adopt)·사본 되살리기: 서버 실전 칸·실전 장부는 서버 값 그대로 · runner 지문은 받은 글 그대로', async () => {
  const { h, cfg, ls } = host({ mode: 'paper', stockLive: true, stockLiveAdopt: 'a9', bithumbKey: 'SRVKEY-111111111' });
  ls.setItem('pt.stockLive', JSON.stringify({ v: 2, live: { on: true }, w: {}, trades: [] }));
  const raw = JSON.stringify(SC.stripSettings({ mode: 'paper', stockLive: false, stockLiveAdopt: '', maxOpen: 4 }));
  const ledger = JSON.stringify({ v: 2, live: null, w: {}, trades: [], old: 1 });
  const r = await h.api.adopt({ items: [{ k: 'settings', raw }, { k: 'stockLive', raw: ledger }, { k: 'state', raw: '{"positions":[]}' }] });
  assert.equal(r.ok, true);
  assert.equal(r.h.settings, SC.fnv2(raw), 'runner 확인 그대로'); assert.equal(r.h.stockLive, SC.fnv2(ledger));
  assert.equal(cfg().stockLive, true, '서버 모드 다시 켜도 실전 그대로'); assert.equal(cfg().stockLiveAdopt, 'a9'); assert.equal(cfg().maxOpen, 4);
  assert.equal(cfg().bithumbKey, 'SRVKEY-111111111');
  assert.equal(JSON.parse(ls.getItem('pt.stockLive')).live.on, true, '실전 장부도 서버 것');
  // 크롬이 설정을 잃음(칸 없음) → 받은 값 (사본 되살리기)
  assert.equal(L.ctlKeep({ stockLive: true }, '{"mode":"paper"}').stockLive, true);
  assert.equal(L.ctlKeep({ stockLive: true }, null).stockLive, true);
  assert.equal(L.ctlKeep({ stockLive: false }, '{"stockLive":true}').stockLive, true);
});

test('폰 ⚙ 저장 diff 에 실전 칸 없음 · 카드 단추 값은 폰 설정에도 · 서버 모드 끄기 확인 · 서버 설정은 ⚙ 탭 없이도', () => {
  const main = read('app/js/main.js');
  assert.match(main, /const SRV_SKIP = new Set\(\[\.\.\.SECRET_KEYS, 'relayIP', 'relayKey', 'srvMode', \.\.\.LIVE_SRV_KEYS\]\)/);
  assert.match(main, /S\.saveSettings\(\{ \.\.\.S\.settings\(\), \.\.\.mp \}\)/, '단추 값은 폰 설정에도');
  assert.match(main, /if \(lv && !confirm\(SL_OFF_ASK\)\) return;/);
  assert.equal(L.SL_OFF_ASK, '📈 주식 실전이 켜져 있어요 · 서버 모드를 끄면 주식 실전 주문이 멈춰요 (보유 주식은 그대로) · 계속할까요?');
  const off = main.slice(main.indexOf("$('#srv-off').onclick"), main.indexOf('viewer.turnOff()'));
  assert.ok(off.indexOf('SL_OFF_ASK') > 0 && off.indexOf('SL_OFF_ASK') < off.indexOf('SM_MSG.offAsk'), '보유 확인보다 먼저');
  assert.match(main, /function stkCardSrv\(\) \{\n  if \(!viewer\?\.on\) return \{\};\n  const sc = srvCfg \|\| stkSrv, sv = stkSvNow\(\);\n  if \(sv\) return \{ srv: sv/, '서버 상태가 있으면 srvCfg 없이도');
  assert.match(main, /if \(viewer\?\.on\) stkSrvPull\(\)/);
  assert.match(read('app/js/viewer.js'), /st\.slView = slIn\(M\.sl\) \|\| undefined;/);
  assert.match(read('app/js/srvhost.js'), /sl: \(\(\) => \{ try \{ return liveViewOut\(now\); \} catch \{ return null; \} \}\)\(\),/);
});

test('폰 카드 (서버 모드): 폰 설정이 꺼짐·srvCfg 없음이어도 서버 상태로 🔴 · ⏳ 서버 이유 · 장부 맞추기 단추 · 토스 확인', () => {
  const io = memIO(), R = M.makeStockMock({ io, cfg: () => ({ stockLive: false }), writer: () => false, now: () => Date.UTC(2026, 11, 29, 3) });
  const t = Date.UTC(2026, 11, 29, 3);
  const wait = L.slIn({ on: true, isLive: false, need: '③ 장부 맞추기 필요 (\'토스 잔고로 장부 맞추기\')', check: { ok: true, why: '', acctMask: '123-**-4567', at: t - 1000 }, base: '모의 일봉 2026-12-28' });
  const c1 = R.card(t, { viewer: true, srv: wait });
  const all = JSON.stringify(c1);
  assert.match(c1.head[0], /^🟢 모의/);
  assert.ok(c1.btns.some(b => b.id === 'stk-live-adopt'), '장부 맞추기 단추');
  assert.ok(c1.btns.some(b => b.id === 'stk-live-off') && !c1.btns.some(b => b.id === 'stk-live-on'), '서버가 켜짐 → 끄기 단추');
  assert.match(all, /⏳ 실전 켜는 중: ③ 장부 맞추기 필요/); assert.match(all, /토스 확인 ✅ \(123-\*\*-4567\)/);
  const bad = L.slIn({ on: true, isLive: false, need: '모의 장부가 먼저 일봉을 받아야 해요 (시세 응답 500)', check: { ok: false, why: '허용 IP 아님', at: t } });
  const c2 = JSON.stringify(R.card(t, { viewer: true, srv: bad })); assert.match(c2, /⏳ 실전 켜는 중: 모의 장부가 먼저 일봉을 받아야 해요 \(시세 응답 500\)/); assert.match(c2, /토스 확인 ✗ 허용 IP 아님/);
  // 폰 '토스 확인' 이 더 새것이면 그것
  const c2b = JSON.stringify(R.card(t, { viewer: true, srv: bad, chk: { ok: true, why: '', acct: { mask: '9-9' }, at: t + 5 } })); assert.match(c2b, /토스 확인 ✅ \(9-9\)/);
  const live = L.slIn({ on: true, isLive: true, check: { ok: true, at: t }, lastOrders: [{ side: 'BUY', sym: 'VOO', at: t, usd: 100, status: 'FILLED' }] });
  const c3 = R.card(t, { viewer: true, srv: live });
  assert.match(c3.head[0], /^🔴 실전/); assert.ok(!c3.btns.some(b => b.id === 'stk-live-adopt'));
  assert.match(JSON.stringify(c3), /VOO 매수 \$100 · FILLED/);
  const blk = L.slIn({ on: true, isLive: true, block: '장부 다름 — SPXL', blockCode: 'reconcile' });
  const c4 = R.card(t, { viewer: true, srv: blk });
  assert.ok(c4.btns.some(b => b.id === 'stk-live-adopt') && c4.btns.some(b => b.id === 'stk-ai-resume'), '막힘이면 장부 맞추기·다시 시작');
  assert.match(c4.head[0], /🚨 주문 멈춤/);
  // 서버 토스 길 없음 (예전 서버)
  assert.match(JSON.stringify(R.card(t, { viewer: true, srv: L.slIn({ on: true, path: false }) })), /서버 토스 길 없음/);
});

test('서버 → 폰 상태(sl): 키·토큰 없음 · 모양만 · 길이 제한', () => {
  const s = L.slIn({ on: true, isLive: false, need: 'x'.repeat(500), err: 'e', token: 'TOSS-SECRET-1234', appKey: 'K', check: { ok: false, why: 'no', acctMask: 'SECRETKEY<script>', usd: 5, krw: 7, at: 9, token: 'T' }, lastOrders: [{ side: 'BUY', sym: 'VOO', at: 1, usd: 1, cid: 'pt-x', secret: 'S' }, { sym: 'bad sym' }] });
  const j = JSON.stringify(s);
  assert.ok(!/SECRET|token|appKey|cid/.test(j), j);
  assert.equal(s.need.length, 160); assert.equal(s.check.acctMask, ''); assert.equal(s.lastOrders.length, 1);
  assert.deepEqual(Object.keys(s).sort(), ['adoptDone', 'adoptWait', 'base', 'block', 'blockCode', 'check', 'err', 'extra', 'fxNeed', 'isLive', 'lastAt', 'lastOrders', 'mkt', 'need', 'nextAt', 'on', 'path', 'okAt', 'since', 'mis', 'led', 'tax', 'mk', 'kr', 'yjs', 'bot', 'sc'].sort()); // 📊 v228.209 sc (주식 성적표 · 숫자만) // 🐍 v228.189 bot (파이썬봇 상태 · 숫자만) // 📈 v228.184 yjs (유진 주식 두뇌 · 숫자·짧은 글만) // 🇰🇷 v228.183 kr (국내 3칸 숫자만) // 📈 v228.182 mk (차트 ▲▼ 날짜·종목·사고팖만) // 🔴 v228.177 실전 장부 숫자·마지막 성공·실현손익
  assert.equal(L.slIn(null), null); assert.equal(L.slIn([]), null);
  // 서버 앱 liveView → liveViewOut (2초 기억)
  let n = 0; L.setLiveView(() => { n++; return { on: true, check: { ok: true, acctMask: '1-2', at: 1 } }; });
  assert.equal(L.liveViewOut(1000).on, true); L.liveViewOut(1500); assert.equal(n, 1); L.liveViewOut(3500); assert.equal(n, 2);
  L.setLiveView(null); assert.equal(L.liveViewOut(9e9), null);
});

test('뜻밖의 실전 꺼짐 → 텔레그램 · 대표님 실전 끄기면 안 보냄', () => {
  let r = L.offWatchStep({ cur: true, seen: null, now: 100 }); assert.equal(r.msg, ''); assert.deepEqual(r.seen, { on: true, at: 100 });
  r = L.offWatchStep({ cur: false, seen: { on: true, at: 100 }, ownAt: 0, now: 130 }); assert.match(r.msg, /^🟢 주식 실전 꺼짐 \(/);
  r = L.offWatchStep({ cur: false, seen: { on: true, at: 100 }, ownAt: 120, now: 130 }); assert.equal(r.msg, '', '대표님 단추');
  r = L.offWatchStep({ cur: false, seen: { on: false, at: 100 }, now: 130 }); assert.equal(r.msg, '');
  assert.match(read('app/js/main.js'), /setLiveView\(t => stkMock\.liveView\(t\)\)/);
});

test('켜는 길 단계 알림: 토스 확인 ✗ → 장부 맞추기 → 모의 일봉 못 받음 · 바뀔 때만 한 번 · 끄면 처음부터 · 상태에 이유', async () => {
  const io = memIO(), tgs = []; let t = Date.UTC(2026, 11, 29, 3), chk = { ok: false, why: '허용 IP 아님' };
  const cfg = { stockMock: true, stockLive: true };
  const tossRun = async op => (op === 'check' ? chk : op === 'snap' ? { ok: false, why: 'x' } : { ok: false });
  const R = M.makeStockMock({ io, cfg: () => cfg, writer: () => true, tg: (x, k) => tgs.push([x, k]), now: () => t, tossRun });
  await R.step();
  assert.deepEqual(tgs.map(x => x[0]), ['🔑 토스 확인 ✗ 허용 IP 아님']);
  assert.match(R.liveView(t).need, /토스 확인.*허용 IP 아님/);
  t += 11 * 60e3; await R.step(); assert.equal(tgs.length, 1, '같은 이유면 다시 안 보냄');
  chk = { ok: true, acct: { mask: '1-2' } }; t += 11 * 60e3; await R.step();
  assert.equal(tgs.at(-1)[0], '⏳ 장부 맞추기를 눌러 주세요 (카드 🧾 토스 잔고로 장부 맞추기)');
  const v = L.slIn(R.liveView(t)); assert.equal(v.on, true); assert.equal(v.isLive, false); assert.equal(v.check.ok, true); assert.equal(v.check.acctMask, '1-2'); assert.match(v.need, /장부 맞추기/);
  cfg.stockLiveAdopt = 'a1'; await R.step();
  assert.match(tgs.at(-1)[0], /^⏳ 모의 장부가 일봉을 아직 못 받음 \(.+\)$/);
  assert.match(R.liveView(t).need, /^모의 장부가 먼저 일봉을 받아야 해요 \(.+\)$/);
  const n = tgs.length; t += 6 * 60e3; await R.step(); assert.equal(tgs.length, n, '같은 단계 다시 안 보냄');
  cfg.stockLive = false; await R.step(); assert.equal(R.liveView(t).on, false); assert.equal(R.liveView(t).need, '');
  cfg.stockLive = true; t += 11 * 60e3; await R.step(); assert.match(tgs.at(-1)[0], /^⏳ 모의 장부가 일봉을 아직 못 받음/, '끄고 다시 켜면 다시 알림');
  assert.equal(L.gateMsg('live').msg, '🔴 실전 시작');
  // 알림·상태에 키 없음
  assert.ok(!JSON.stringify([tgs, R.liveView(t)]).includes('SECRET'));
});

test('고정 파일은 그대로 (주문·한도·막기 안 바꿈)', () => {
  const main = read('app/js/main.js');
  assert.doesNotMatch(read('app/js/stocklivectl.js'), /tossRun|fetch\(|__ptToss/);
  assert.match(main, /if \(!SRV_HOST\) return null;\n  return async \(op, arg\) =>/, '폰은 토스 길 없음 그대로');
});

test('검토: 단추 직후 카드는 방금 보낸 값 (서버 상태가 옛 값이어도 🟢 모의·실전 켜기로 안 돌아감) · 서버가 따라오면 서버 값', () => {
  const t = 1e6, off = L.slIn({ on: false, isLive: false });
  const p = L.slPend(off, { p: { stockLive: true }, at: t }, t + 1000);
  assert.equal(p.on, true); assert.equal(p.isLive, false); assert.match(p.need, /실전 켜기 보냄/);
  assert.equal(L.slPend(off, { p: { stockLive: true }, at: t }, t + 91e3), null, '90초 뒤엔 서버 값');
  assert.equal(L.slPend(L.slIn({ on: true }), { p: { stockLive: true }, at: t }, t + 1000), null, '서버가 따라옴');
  const lv = L.slIn({ on: true, isLive: true, block: 'x', blockCode: 'reconcile' });
  const o = L.slPend(lv, { p: { stockLive: false }, at: t }, t + 1000); assert.equal(o.on, false); assert.equal(o.isLive, false); assert.equal(o.block, '');
  assert.match(L.slPend(L.slIn({ on: true, need: '장부 맞추기' }), { p: { stockLiveAdopt: 'a1' }, at: t }, t + 1000).need, /장부 맞추기 보냄/);
  // 폰 카드에서 실제로 🔴 쪽 (끄기 단추)
  const io = memIO(), R = M.makeStockMock({ io, cfg: () => ({ stockLive: false }), writer: () => false, now: () => t });
  const c = R.card(t, { viewer: true, srv: p });
  assert.ok(c.btns.some(b => b.id === 'stk-live-off') && !c.btns.some(b => b.id === 'stk-live-on'));
  const main = read('app/js/main.js');
  assert.match(main, /stkPend = \{ p: \{ \.\.\.patch \}, at: Date\.now\(\) \}/);
  assert.match(main, /const sc = srvCfg \|\| stkSrv, sv = stkSvNow\(\);/);
  assert.match(main, /filter\(\(\[k\]\) => !\/Req\$\/\.test\(k\)\)/, '요청 칸(stockLockReq)은 폰 설정에 안 적음 (폰 모의가 나중에 수익 확정을 하지 않게)');
});

test('검토: 상태 글에 토큰 모양이 섞여도 지움 · 단계 알림은 흔들려도 3시간에 한 번', () => {
  const s = L.slIn({ on: true, err: 'HTTP 401 Bearer eyJhbGciOiJIUzI1NiJ9.x', need: 'key=ab12cd34ef56ab12cd34ef56ab12cd34ef56 거절', check: { ok: false, why: 'Authorization: Basic dXNlcjpwYXNz' } });
  const j = JSON.stringify(s);
  assert.ok(!/eyJhbGci|ab12cd34ef56ab12cd34|dXNlcjpwYXNz/.test(j), j);
  assert.match(read('app/js/stockmock.js'), /stkgate:\$\{g\.key\}:\$\{Math\.floor\(t \/ \(3 \* 3600e3\)\)\}/);
});

test('📒 v228.191 켜기 넘기기(adopt): 서버의 국내 3칸 실전 장부를 실전 장부가 없는 폰 사본으로 안 덮음 · 서버에 없으면 받음', async () => {
  const kr = live => JSON.stringify({ v: 'kr1', bk: { live, shadow: {} } }), real = kr({ sl: { '091160': { qty: 7 } } }), blank = kr(null);
  const { h, ls } = host({ mode: 'paper' }); ls.setItem('pt.stockKr', real);
  let r = await h.api.adopt({ items: [{ k: 'stockKr', raw: blank }] }); assert.equal(r.h.stockKr, SC.fnv2(blank), 'runner 확인 그대로'); assert.equal(ls.getItem('pt.stockKr'), real);
  ls.setItem('pt.stockKr', blank); r = await h.api.adopt({ items: [{ k: 'stockKr', raw: real }] }); assert.equal(r.h.stockKr, SC.fnv2(real)); assert.equal(ls.getItem('pt.stockKr'), real);
});
