// ☁️ v228 가짜 서버 (시험용 · HTTP 없음): 계약(spec §4·§5.1·§7·§8) 대로 /srv/* · /pt/fence · /health 에 답하는 fetch
//  push(t, d) 로 프레임을 보내고 drop() 으로 끊고 reboot() 로 boot 를 바꿈 · 손으로 막기(fail*) 도 있음
import { joinItem, partsOf } from '../../app/js/migrate.js';
import { fnv2 } from '../../app/js/synccore.js';

export const RELAY = 'https://3-38-120-15.sslip.io';
export const CFG = { relayIP: '3.38.120.15', relayKey: 'relaykey-123456' };

export function makeFakeSrv({ now = () => Date.now(), partBytes = 64 } = {}) {
  const F = {
    boot: 'b0000001', seq: 0, ring: [], clients: new Set(), fence: 'off', mode: { mode: 'off', sid: '', phase: 'idle', forced: false },
    have: {}, parts: new Map(), adopted: null, cids: new Map(), cmdLog: [], execN: 0, settings: { capitalKRW: 1e6, mode: 'live', minConfidence: 65 },
    run: { on: true, auto: false, kill: false, noBuy: false, exitOnly: false }, pos: [], keys: true, calls: [], fail: {}, srvItems: new Map(), aborted: new Set(), changedN: 0, frozen: false, sellsSeen: [],
  };
  const enc = new TextEncoder();
  const line = f => enc.encode(JSON.stringify(f) + '\n');
  const snap = () => ({ q: F.seq, t: 'snap', at: now(), d: { pos: F.pos, run: F.run, day: F.day || { real: 1000, start: 1e6, n: 1, w: 1, sum: 1000 }, eq: 1e6, cash: 5e5, intents: 0, down: '', office: { meet: null, stage: { n: '', s: -1 }, busy: [] }, desk: { light: '🟢', text: '' }, logs: [], cnt: F.cnt || [], mode: { on: F.fence === 'on', sid: F.mode.sid, phase: F.mode.phase } } });
  F.push = (t, d, at = now()) => {
    const f = { q: ++F.seq, t, at, d };
    F.ring.push(f); if (F.ring.length > 3000) F.ring.shift();
    for (const c of F.clients) { try { c.ctrl.enqueue(line(f)); } catch { /* 닫힘 */ } }
    return f;
  };
  F.hb = () => { for (const c of F.clients) { try { c.ctrl.enqueue(line({ t: 'hb', at: now(), d: { q: F.seq } })); } catch { /* 닫힘 */ } } };
  F.drop = () => { for (const c of [...F.clients]) { try { c.ctrl.close(); } catch { /* 이미 */ } } F.clients.clear(); };
  F.reboot = (b = 'b' + Math.random().toString(16).slice(2, 9)) => { F.drop(); F.boot = b; F.ring = []; };
  F.setItem = (k, raw) => F.srvItems.set(k, raw);
  const json = (j, status = 200) => new Response(JSON.stringify(j), { status, headers: { 'content-type': 'application/json' } });
  function stream(u, init) {
    const sinceS = u.searchParams.get('since') || '', since = +sinceS || 0, boot = u.searchParams.get('boot') || '', dev = u.searchParams.get('dev') || '';
    if (F.fail.stream) return Promise.reject(new TypeError('network'));
    let c;
    const body = new ReadableStream({
      start(ctrl) {
        c = { ctrl, dev };
        for (const o of [...F.clients]) if (o.dev === dev) { try { o.ctrl.enqueue(line({ t: 'bye', d: 'dup' })); o.ctrl.close(); } catch { /* 닫힘 */ } F.clients.delete(o); }
        F.clients.add(c);
        const replay = !!boot && boot === F.boot && sinceS !== '' && (F.ring.length === 0 || since >= F.ring[0].q - 1);
        const hi = { t: 'hi', at: now(), d: { v: 1, boot: F.boot, head: F.seq, srvAt: now(), mode: { on: F.fence === 'on', sid: F.mode.sid, phase: F.mode.phase }, replay } };
        hi.p = 'x'.repeat(Math.max(0, 1024 - JSON.stringify(hi).length));
        ctrl.enqueue(line(hi));
        if (replay) { for (const f of F.ring) if (f.q > since) ctrl.enqueue(line(f)); }
        else ctrl.enqueue(line(snap()));
      },
      cancel() { F.clients.delete(c); },
    });
    init?.signal?.addEventListener?.('abort', () => { F.clients.delete(c); try { c.ctrl.error(new DOMException('aborted', 'AbortError')); } catch { /* 이미 */ } });
    return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'application/x-ndjson' } }));
  }
  async function route(u, init) {
    const p = u.pathname, m = (init?.method || 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(init.body) : null;
    F.calls.push({ p, m, body });
    if (init?.headers?.['x-relay-key'] !== CFG.relayKey) return json({ error: 'relay key' }, 403);
    if (p === '/health') return new Response('ok');
    if (p === '/pt/fence') { if (F.fail.fence) throw new TypeError('network'); return new Response(F.fence); }
    if (F.fail.srv) throw new TypeError('network');
    if (p === '/srv/stream') return stream(u, init);
    if (p === '/srv/ping') return json({ ok: true, at: now() });
    if (p === '/srv/status') return json({ ok: true, v: 'srv-5.1', proto: 2, keys: F.keys, mode: { on: F.fence === 'on', sid: F.mode.sid, phase: F.mode.phase } });
    if (p === '/srv/settings') return json({ ok: true, s: F.settings, h: fnv2(JSON.stringify(F.settings)) });
    if (p === '/srv/mode' && m === 'GET') return json({ ok: true, ...F.mode });
    // ☁️ v228.6 서버 기록 보기: ackAudit 'KRW-ZZVD…' 터널 (F.vdHost = viewdata makeVdHost · F.oldPage = 예전 서버 앱) · /srv/data (F.dataRoute = 다시 깐 runner · 진짜 lib.mjs handle)
    if (p === '/srv/cmd' && body?.cmd === 'ackAudit' && String(body?.arg?.m || '').startsWith('KRW-ZZVD')) {
      F.vdCalls = (F.vdCalls || 0) + 1; F.vdCid = F.vdCid || !!body.cid;
      if (F.fail.vdNet && F.vdCalls % 2) throw new TypeError('network');
      // 🔧 v228.8: F.pageDown = 서버 앱이 다시 읽는 중 (진짜 lib.mjs /cmd · bridge 가 던짐 → {ok:false, why:'busy'})
      if (F.pageDown) {
        const L = await import('../../server/lib.mjs');
        const bridge = { cmd: async () => { throw new Error('page reloading'); } };
        const r = await L.handle({ method: 'POST', path: '/cmd', headers: { 'content-type': 'application/json' }, body: JSON.stringify(F.pageDown === 'bad' ? { cmd: 'ackAudit', arg: { m: 7 } } : { cmd: body.cmd, arg: body.arg }) }, { bridge, values: F.masks || [] });
        F.pageDownLast = r; return json(r.json, r.code);
      }
      if (F.oldPage || !F.vdHost) return json({ ok: true, msg: '확인했어요' });
      const r = await F.vdHost.tunnel(body.arg.m);
      if (F.vdMut) F.vdMut(r.run);
      return json({ ok: r.ok !== false, msg: '', ...(r.run ? { run: r.run } : {}) });
    }
    if (p === '/srv/data') {
      F.dataCalls = (F.dataCalls || 0) + 1;
      if (!F.dataRoute) return json({ ok: false, why: 'old', msg: 'not found' }, 404);
      const L = await import('../../server/lib.mjs');
      F.vdCache ||= new L.VdCache();
      const bridge = { call: async (n, a) => { if (F.oldPage || !F.vdHost) throw new Error('앱에 ' + n + ' 없음'); return JSON.parse(JSON.stringify(n === 'vdMan' ? F.vdHost.man(a) : F.vdHost.raw(a))); } };
      const r = await L.handle({ method: 'GET', path: p.slice(4) + u.search, headers: {} }, { bridge, values: F.masks || [], vdCache: F.vdCache });
      return json(r.json, r.code);
    }
    if (p === '/srv/cmd') {
      const { cmd, arg, cid } = body;
      if (F.fail.cmdNet) { F.cmdLog.push({ cmd, cid, lost: true }); if (F.fail.cmdExec && !F.cids.has(cid)) { F.cids.set(cid, { ok: true, msg: '됐어요' }); F.execN++; } throw new TypeError('network'); }
      if (F.cids.has(cid)) return json({ ...F.cids.get(cid), cid, dup: true });
      F.cmdLog.push({ cmd, arg, cid }); F.execN++;
      let r = { ok: true, msg: '됐어요' };
      if (F.fail.cmdRefuse) r = { ok: false, msg: '서버가 거절했어요' };
      else if (cmd === 'pause') F.run = { ...F.run, kill: true }; else if (cmd === 'resume') F.run = { ...F.run, kill: false };
      else if (cmd === 'start') F.run = { ...F.run, on: true }; else if (cmd === 'stop') F.run = { ...F.run, on: false };
      else if (cmd === 'settings') { F.settings = { ...F.settings, ...arg.patch }; }
      else if (cmd === 'extsell') F.sellsSeen.push(arg);
      if (r.ok) r.run = F.run;
      F.cids.set(cid, r);
      if (F.fail.cmdAckOnly) { F.push('ack', { cid, ...r }); return new Response('bad gateway', { status: 502 }); }
      return json({ ...r, cid });
    }
    if (p === '/srv/mode/prep') {
      if (F.fail.prep) return json({ ok: false, why: 'busy', msg: '바빠요' });
      if (body.dir === 'on') { F.mode = { mode: 'off', sid: body.sid, phase: 'arming' }; F.have = {}; F.parts.clear(); return json({ ok: true, have: {} }); }
      return json({ ok: false, why: 'old', msg: '예전 끄기 길 (srv-5.1 은 POST /mode/off 하나)' });
    }
    if (p === '/srv/migr/put') {
      if (F.fail.putOnce) { F.fail.putOnce = false; throw new TypeError('network'); }
      const key = `${body.sid}|${body.k}|${body.h}`;
      const ps = F.parts.get(key) || []; ps[body.i] = body; F.parts.set(key, ps);
      if (ps.filter(Boolean).length === body.n) { const raw = await joinItem(ps); if (raw == null) return json({ ok: false, why: 'mismatch', msg: '깨짐' }); F.have[body.k] = body.h; F.got = F.got || {}; F.got[body.k] = raw; }
      return json({ ok: true });
    }
    if (p === '/srv/migr/have') return json({ ok: true, have: F.have });
    if (p === '/srv/mode/on') {
      const need = Object.entries(body.manifest).filter(([k, h]) => F.have[k] !== h).map(([k]) => k);
      if (need.length) return json({ ok: false, why: 'need', need, msg: '모자라요' });
      if (F.aborted.has(body.sid)) return json({ ok: false, why: 'aborted', msg: '취소됨' });
      F.fence = 'on'; F.mode = { mode: 'on', sid: body.sid, phase: 'idle' }; F.adopted = { ...F.got };
      if (F.fail.onLost) throw new TypeError('network');
      return json({ ok: true, mode: 'on', sid: body.sid });
    }
    // ☁️ 끄기 (srv-5.1): 서버가 전부 팔고 끔 · F.offPlan 'done'(바로 끝) | 'hang'(끄는 중 그대로 · F.finishOff()/F.abortOff(why) 로 끝) · F.fail.offLost 답을 잃음
    if (p === '/srv/mode/off') {
      F.offs = (F.offs || 0) + 1;
      if (F.fence !== 'on') return json({ ok: false, why: 'mode', msg: '서버 모드가 아니에요' });
      F.mode = { mode: 'on', sid: F.mode.sid, sid2: body.sid, phase: 'flatten', step: 'sell', offing: body.sid, progress: { sold: 0, left: F.pos.length } };
      if ((F.offPlan || 'done') === 'done') F.finishOff();
      if (F.fail.offLost) throw new TypeError('network');
      return json({ ok: true, sid: body.sid, phase: 'flatten' });
    }
    if (p === '/srv/mode/records') {
      const k = u.searchParams.get('k'), i = +u.searchParams.get('i'), sid = u.searchParams.get('sid');
      F.recCalls = (F.recCalls || 0) + 1;
      if (F.fail.records) return json({ ok: false, why: 'busy', msg: '바빠요' });
      if (F.mode.mode !== 'off' || F.mode.sid !== sid || !F.mode.parked) return json({ ok: false, why: 'mode', msg: '아니에요' });
      if (!['journal', 'lessons', 'outcomes'].includes(k)) return json({ ok: false, why: 'need', msg: '없음' });
      const ps = await partsOf(sid, k, JSON.stringify(F.recs?.[k] || []), { partBytes });
      return json({ ok: true, ...ps[i], rows: (F.recs?.[k] || []).length });
    }
    if (p === '/srv/mode/abort') {
      if (F.fence === 'on' && F.mode.sid === body.sid && F.mode.mode === 'on') return json({ ok: false, why: 'mode', msg: '이미 켜짐' });
      F.aborted.add(body.sid); if (F.mode.phase === 'arming') F.mode = { mode: 'off', sid: '', phase: 'idle' };
      if (F.mode.phase === 'handing') F.mode = { ...F.mode, phase: 'idle' };
      F.frozen = false;
      return json({ ok: true });
    }
    return json({ ok: false, why: 'old', msg: 'no route ' + p }, 404);
  }
  F.finishOff = ({ dust = [] } = {}) => { const sid = F.mode.sid2 || F.mode.offing; F.sells = F.pos.map(p => p.m); F.pos = []; F.fence = 'off'; F.mode = { mode: 'off', on: false, sid, phase: 'idle', parked: true, held: 0, intents: 0, dust, sold: F.sells.length }; F.push('mode', { on: false, sid, phase: 'idle', parked: true, held: 0, intents: 0 }); };
  F.abortOff = (why = 'cancel', markets = []) => { const sid2 = F.mode.sid2; F.mode = { mode: 'on', on: true, sid: F.mode.sid, phase: 'idle', offFail: { why, markets, sid: sid2, msg: '빗썸 주문 취소를 확인 못 했어요 · 서버가 계속 관리해요' } }; F.push('mode', { on: true, sid: F.mode.sid, phase: 'idle', offFail: F.mode.offFail }); };
  F.manifest = async sid => {
    const out = {};
    for (const [k, raw] of F.srvItems) out[k] = { h: fnv2(raw), size: raw.length, n: (await partsOf(sid, k, raw, { partBytes })).length };
    return out;
  };
  F.fetch = (url, init = {}) => { const u = new URL(String(url)); if (!u.href.startsWith(RELAY)) return Promise.reject(new TypeError('host')); return route(u, init); };
  return F;
}
// 테스트용 localStorage
export function memLS(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; }, _m: m };
}
export const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
export async function until(fn, ms = 2000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await tick(5); } return false; }
