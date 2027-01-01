// ☁️ v228 서버 실시간 연결 (폰 쪽): GET /srv/stream (NDJSON · fetch 스트림 · x-relay-key 머리말)
//  · EventSource 는 머리말을 못 보내서 fetch ReadableStream (아이폰 사파리 됨)
//  · 끊기면 마지막 번호(seq)부터 이어 받기 (pt.srvSeq={boot,q,at}) · 서버가 다시 켜졌거나(boot 다름) 너무 오래면 snap
//  · 15초 동안 한 바이트도 안 오면 끊고 다시 (서버는 5초마다 hb)
//  · 명령: POST /srv/cmd {cmd, arg, cid, dev} → HTTP 답 또는 스트림 ack 중 먼저 온 것 · 8초 안 오면 같은 cid 로 한 번 더 · 그래도 없으면 실패
//  · 이 파일은 화면을 모름 (viewer.js 가 그림)
import { relayBase } from './bithumb.js';
import { u8len } from './datause.js';

export const SL = Object.freeze({ sayMax: 400, conMax: 400, conFirstMs: 6 * 3600e3, hbMs: 5e3, silentMs: 15e3, sosMs: 60e3, cmdMs: 8e3, pingMs: 30e3, backoff: [1e3, 2e3, 4e3, 8e3, 15e3], shortN: 12, shortAgeMs: 45e3, playGapMs: 450, oldMs: 3e3, quietGapMs: 5 * 60e3, seqSaveMs: 1e3, healthyMs: 10e3, maxBuf: 64 * 1024,
  // 🔄 v228.35 앱 복귀: graceMs 안엔 '끊김' 대신 '다시 잇는 중' · blipMs 보이는 동안 짧은 끊김도 · fastMs 복귀 뒤 첫 연결이 이만큼 말이 없으면 바로 다시 (iOS 가 얼린 소켓) · gapMs 시계가 이만큼 멈췄으면 복귀로 봄
  graceMs: 20e3, blipMs: 30e3, fastMs: 5e3, fastN: 4, gapMs: 5e3, resumeMinMs: 1500 });
export const SEQ_KEY = 'pt.srvSeq';
export const MSG = Object.freeze({
  lost: '☁️ 서버가 못 받았어요 · 다시 눌러 주세요',
  silent: '☁️ 서버 응답 없음 · 매매는 서버 책임',
  offline: '📶 폰 인터넷 끊김 · 서버는 계속 매매해요',
  reconn: '🔄 다시 잇는 중 · 서버는 매매 중', // 🔄 v228.35 앱 복귀·짧은 끊김 (빨간 끊김 아님)
  quiet: '끊긴 동안 별일 없었어요',
});
// 상태를 바꾸는 프레임 (긴 공백 뒤에도 조용히 적용)
export const STATE_T = new Set(['snap', 'st', 'run', 'trade', 'mode', 'ack', 'alert', 'sos']);
// 사무실 자리 상태 (긴 공백 뒤엔 마지막 값만 · 말풍선 없이)
export const OFFICE_F = new Set(['stage', 'busy', 'levels', 'sellMeet', 'consensusAll']); // 🤝 v228.17 오래 끊겨도 마지막 합의 카드는 보여 줌

// ── 줄 나누기: 조각이 줄 가운데·한글 가운데서 잘려도 됨 (TextDecoder stream)
export function lineSplitter(onLine, { maxBuf = SL.maxBuf, onOverflow = () => {} } = {}) {
  const dec = new TextDecoder();
  let buf = '';
  return {
    push(u8) {
      buf += dec.decode(u8, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l.trim()) onLine(l); }
      if (buf.length > maxBuf) { buf = ''; onOverflow(); } // 줄 끝이 안 오는 이상한 글 → 버림 · 🔧 v228b 검사: 프레임을 잃었으니 다시 연결해 snap
    },
    end() { dec.decode(); buf = ''; }, // 끝에 줄바꿈 없이 남은 반쪽 줄은 잘린 것 → 버림
  };
}
export function parseLine(l) {
  let f; try { f = JSON.parse(l); } catch { return null; }
  return f && typeof f === 'object' && !Array.isArray(f) && typeof f.t === 'string' ? f : null;
}

// ── 머리 칩: '☁️ 정상 · 0.2초 · 1초 전'
const secs = ms => (Number.isFinite(ms) && ms > 0 ? `${(ms / 1000).toFixed(1)}초` : '—');
export function agoText(ms) { if (!Number.isFinite(ms)) return '—'; const s = Math.max(1, Math.round(ms / 1000)); return s < 90 ? `${s}초 전` : s < 5400 ? `${Math.round(s / 60)}분 전` : `${Math.round(s / 3600)}시간 전`; }
export function chipState({ lastByteAt = 0, rtt = NaN, now = Date.now() } = {}) {
  const age = lastByteAt ? now - lastByteAt : Infinity;
  if (!(age <= SL.silentMs)) return { k: 'red', t: `☁️ 끊김 · ${lastByteAt ? agoText(age) : '연결 중'}` };
  if (rtt > 1500 || age > 8e3) return { k: 'yellow', t: `☁️ 느림 · ${secs(rtt)} · ${agoText(age)}` };
  return { k: 'green', t: `☁️ 정상 · ${secs(rtt)} · ${agoText(age)}` };
}
// 🔄 v228.35 연결 보기: down = 진짜 끊김 (빨강·알림) · reconn = 다시 잇는 중 (중립 · 서버는 매매 중)
//  앱 복귀(resumeAt) 뒤 아직 한 바이트도 못 받았으면 graceMs(20초)까지 중립 · 보이는 동안 짧은 끊김은 blipMs(30초)까지 중립
//  (🆘 판단은 sos.js 그대로: 1분 조용 + 핑 실패 → 이것과 따로)
export function linkView({ on = true, lastByteAt = 0, visAt = 0, resumeAt = 0, conn = false, rtt = NaN, now = Date.now() } = {}) {
  const silent = now - Math.max(+lastByteAt || 0, +visAt || 0);
  const back = resumeAt > 0 && !(lastByteAt >= resumeAt); // 돌아온 뒤 아직 못 받음
  const lim = back ? SL.graceMs : SL.blipMs;
  if (on && silent > lim) return { k: 'red', t: `☁️ 끊김 · ${lastByteAt ? agoText(now - lastByteAt) : '연결 중'}`, down: true, reconn: false };
  if (on && (back || !conn || !lastByteAt || silent > SL.silentMs)) return { k: 'blue', t: MSG.reconn, down: false, reconn: true };
  return { ...chipState({ lastByteAt, rtt, now }), down: false, reconn: false };
}

// ── 끊긴 동안 요약
export function countFrames(frames) {
  const c = { M: 0, B: 0, S: 0, A: 0 };
  for (const f of frames || []) {
    if (f?.t === 'ui' && f.d?.f === 'meetEnd') c.M++;
    else if (f?.t === 'trade') { if (f.d?.s === 'B') c.B++; else if (f.d?.s === 'S') c.S++; }
    else if (f?.t === 'alert') c.A++;
  }
  return c;
}
export function countCnt(cnt, sinceAt) {
  const c = { M: 0, B: 0, S: 0, A: 0 };
  for (const x of Array.isArray(cnt) ? cnt : []) if (Array.isArray(x) && +x[0] > (+sinceAt || 0) && x[1] in c) c[x[1]]++;
  return c;
}
export function summaryText(c, gapMs = 0) {
  const p = [];
  if (c?.M) p.push(`회의 ${c.M}번`);
  if (c?.B) p.push(`매수 ${c.B}건`);
  if (c?.S) p.push(`매도 ${c.S}건`);
  if (c?.A) p.push(`알림 ${c.A}건`);
  if (p.length) return `끊긴 동안 ${p.join(' · ')}`;
  return gapMs > SL.quietGapMs ? MSG.quiet : '';
}
// 받은 밀린 프레임 → 짧으면 차례대로 보여 주기 · 길면 상태만 + 한 줄 요약
//  old: connectAt − 3초 전에 생긴 프레임 · 말풍선은 45초 넘은 것은 절대 안 띄움
export function planBacklog(frames, { now = Date.now(), connectAt = now, gapMs = 0 } = {}) {
  const cut = connectAt - SL.oldMs, old = [], live = [];
  for (const f of frames || []) (+f?.at < cut ? old : live).push(f);
  if (!old.length) return { mode: 'none', play: [], state: [], office: [], summary: '', live };
  const vis = old.filter(f => f.t === 'ui' || f.t === 'trade');
  const oldest = Math.min(...old.map(f => +f.at || 0));
  if (vis.length <= SL.shortN && oldest >= now - SL.shortAgeMs) return { mode: 'short', play: old, state: [], office: [], summary: '', live };
  const office = new Map();
  for (const f of old) if (f.t === 'ui' && OFFICE_F.has(f.d?.f)) office.set(f.d.f === 'busy' ? 'busy:' + (f.d.a?.[0] ?? '') : f.d.f, f);
  return { mode: 'long', play: [], state: old.filter(f => STATE_T.has(f.t)), office: [...office.values()], say: old.filter(f => f.t === 'ui' && f.d?.f === 'say' && Array.isArray(f.d.a)).slice(-SL.sayMax), summary: summaryText(countFrames(old), gapMs) || '', live }; // ☁️ v228.3 say: 끊긴 동안 직원 말 (말풍선 없이 기록에만)
}

// ── 연결 (폰 화면이 쓰는 것) ───────────────────────────────────────────
//  cfg(): {relayIP, relayKey} · onFrame(f, {replay}) · onBacklog(plan) · onHi(d) · onStatus() · du: datause
export function makeLink({ cfg, dev = 'phone', fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setT = setTimeout, clrT = clearTimeout, setI = setInterval, ls = globalThis.localStorage, rand = Math.random, hidden = () => !!globalThis.document?.hidden, du = null,
  onFrame = () => {}, onBacklog = () => {}, onHi = () => {}, onStatus = () => {} } = {}) {
  // visAt: 화면이 보이기 시작한(또는 연결을 시작한) 시각 · 🔧 v228b 검사: '조용함'·🆘 는 이때부터 잼 (숨어 있던 동안은 셈하지 않음)
  const L = { on: false, conn: null, lastByteAt: 0, connectAt: 0, fails: 0, timer: null, rtt: NaN, pingOkAt: 0, pingFailAt: 0, pingTryAt: 0, streamOkSince: 0, boot: '', q: 0, at: 0, head: 0, replay: null, savedAt: 0, prevAt: 0, byeDup: false, byeStop: false, forceSnap: true, gaps: 0, lastErr: '', visAt: 0, flat: false, resumeAt: 0, fastN: 0, wdAt: 0, pingCtrl: null, resumes: 0, gapChk: 0, syncAt: 0 };
  // 🔧 v228 2회차: 이 페이지의 첫 연결은 늘 snap (아이폰이 앱을 죽였다 다시 열면 화면 상태가 비어 있음 · 이어 받기는 같은 페이지 안에서 다시 이을 때만)
  try { const o = JSON.parse(ls?.getItem(SEQ_KEY) || 'null'); if (o && typeof o.boot === 'string') { L.boot = o.boot; L.q = +o.q || 0; L.at = +o.at || 0; } } catch { /* 처음 */ }
  const base = () => relayBase(cfg()?.relayIP);
  const hdr = () => ({ 'x-relay-key': String(cfg()?.relayKey || '') });
  const saveSeq = (force = false) => { const t = now(); if (!force && t - L.savedAt < SL.seqSaveMs) return; L.savedAt = t; try { ls?.setItem(SEQ_KEY, JSON.stringify({ boot: L.boot, q: L.q, at: L.at })); } catch { /* 메모리만 */ } };
  const st = () => { try { onStatus(api.status()); } catch { /* 화면만 */ } };
  const pend = new Map(); // cid → resolve
  const t36 = now().toString(36).slice(-5); let n = 0;
  const ewma = ms => { L.rtt = Number.isFinite(L.rtt) ? L.rtt * 0.7 + ms * 0.3 : ms; };

  function sched() {
    if (!L.on || L.conn || L.timer || hidden()) return;
    const b = SL.backoff[Math.min(SL.backoff.length - 1, L.fails)], ms = L.fails ? Math.round(b * (0.8 + rand() * 0.4)) : 0;
    L.timer = setT(() => { L.timer = null; connect(); }, L.byeDup ? SL.backoff.at(-1) : L.byeStop ? Math.max(ms, SL.backoff[2]) : ms); // 🔧 v228b 서버가 꺼지는 중(bye stop) → 바로 다시 두드리지 않음
  }
  function drop(why) {
    const c = L.conn; if (!c) return;
    L.conn = null; L.lastErr = why || ''; L.streamOkSince = 0; L.syncAt = 0; c.why = why || '';
    try { c.ctrl.abort(); } catch { /* 이미 끝 */ }
    saveSeq(true); st();
  }
  // 받은 프레임 하나
  function frame(f, c) {
    if (f.t === 'hi') {
      const d = f.d || {};
      L.head = +d.head || 0; L.replay = !!d.replay; c.backlog = [];
      c.prevAt = L.at; // 끊기기 전 마지막 프레임 시각 (snap.cnt 요약용)
      c.newBoot = false;
      if (typeof d.boot === 'string' && d.boot !== L.boot) { c.newBoot = !!L.boot; L.boot = d.boot; L.q = 0; }
      c.inReplay = L.head > (c.since || 0) && !!d.replay;
      L.syncAt = d.replay && !c.inReplay ? now() : 0; // 🔄 v228.35 이어 받을 게 없음 → 지금 화면 상태 = 서버 상태 · 아니면 snap·이어 받기가 끝날 때
      if (d.mode && typeof d.mode === 'object') L.flat = d.mode.phase === 'flatten' && !d.mode.rs;
      try { onHi(d, { gapMs: c.prevAt ? now() - c.prevAt : 0, prevAt: c.prevAt }); } catch { /* 화면만 */ }
      return;
    }
    if (f.t === 'hb') {
      if (c.inReplay) flushBacklog(c);
      if (+f.at > 0) { L.at = +f.at; saveSeq(); } // 🔧 v228b 조용했던 시간은 끊김이 아님 ('별일 없었어요' 는 진짜 끊긴 시간으로)
      const hq = Number.isInteger(f.d?.q) ? f.d.q : Number.isInteger(f.q) ? f.q : null;
      if (hq != null && L.q > 0 && hq > L.q) gap(c, 'hb'); // 🔧 v228b 검사: 서버는 더 보냈는데 못 받음
      L.eb = Number.isFinite(+f.d?.eb) ? +f.d.eb : 0; L.ebAt = now(); // 🔧 v228 검사 #19: 서버 엔진이 멈춘 지 몇 초 (보유가 있고 근무 중일 때만 옴)
      return;
    }
    if (f.t === 'bye') { L.byeDup = f.d === 'dup'; L.byeStop = f.d === 'stop'; drop('bye:' + f.d); return; }
    if (f.t === 'ack' && f.d?.cid && pend.has(f.d.cid)) { const r = pend.get(f.d.cid); pend.delete(f.d.cid); r({ ok: !!f.d.ok, msg: String(f.d.msg || ''), run: f.d.run, via: 'ack' }); }
    if (Number.isInteger(f.q)) {
      if (f.q <= L.q && f.t !== 'snap') return; // 이미 받은 것 (다시 보낸 것)
      if (f.t !== 'snap' && L.q > 0 && f.q > L.q + 1) { gap(c, 'seq'); return; } // 🔧 v228b 검사: 번호가 빠짐 → 이 프레임은 버리고 snap 으로 다시
      L.q = f.q;
    }
    if (+f.at > 0) L.at = +f.at;
    saveSeq();
    // 🔧 v228 1회차: 서버가 전부 팔고 끄는 중 (phase flatten) 이면 '엔진 멈춤' 🆘 는 안 켬 (서버가 살아서 파는 중 · 폰이 같이 팔면 끄기가 꼬임)
    { const md = f.t === 'mode' ? f.d : f.t === 'snap' ? f.d?.mode : null; if (md && typeof md === 'object' && 'phase' in md) L.flat = md.phase === 'flatten' && !md.rs; } // 🔧 r5회차: rs = 서버가 끄기를 아직 못 이어 감 (파는 중 아님)
    if (f.t === 'snap') {
      // 이어 받기가 안 됨 → snap 이 지금 상태 · 끊긴 동안 일은 snap.cnt 로 요약
      c.inReplay = false; c.backlog = [];
      try { onFrame(f, { snap: true, prevAt: c.prevAt, gapMs: c.prevAt ? now() - c.prevAt : 0, newBoot: !!c.newBoot }); } catch (e) { console.error(e); }
      if (L.conn === c) L.syncAt = now(); // 🔄 v228.35
      return;
    }
    if (c.inReplay) { c.backlog.push(f); if (f.q >= L.head) flushBacklog(c); return; }
    try { onFrame(f, {}); } catch (e) { console.error(e); }
  }
  // 번호가 빠짐 (또는 줄이 깨짐): 끊고 since 없이 다시 → 서버가 snap (지금 상태 전체)
  function gap(c, why) {
    if (L.conn !== c) return;
    L.gaps++; L.forceSnap = true; c.inReplay = false; c.backlog = [];
    drop('gap:' + why); sched();
  }
  function flushBacklog(c) {
    c.inReplay = false;
    const fr = c.backlog; c.backlog = [];
    if (!fr.length) { if (L.conn === c) L.syncAt = now(); return; }
    const plan = planBacklog(fr, { now: now(), connectAt: c.at, gapMs: c.prevAt ? now() - c.prevAt : 0 });
    try { onBacklog(plan); } catch (e) { console.error(e); }
    if (L.conn === c) L.syncAt = now(); // 🔄 v228.35 이어 받기 끝 → 화면 상태 = 서버 상태
  }
  // ☁️ v228.3 끊긴 동안 프레임 한 번 훑기: 다른 dev 이름으로 이어 받기만 (본 연결은 그대로) · 서버가 아직 갖고 있으면 head 까지 받고 끊음
  //  서버 보관(20분·3000개)보다 오래면 서버가 snap 을 주려 함 → hi 를 보고 바로 끊음 · 4초 넘으면 받은 것까지
  async function peek(boot, since, head, ms = 4000) {
    const b = base(); if (!b || !boot || !(since >= 0) || !(head > since)) return { ok: false, frames: [] };
    const ctrl = new AbortController(), out = []; let ok = false, stop = false;
    const tm = setT(() => { stop = true; try { ctrl.abort(); } catch { /* 그대로 */ } }, ms);
    const qs = new URLSearchParams({ v: '1', dev: `${String(dev).slice(0, 36)}-pk`, boot, since: String(since), at: '' });
    try {
      const r = await fetchImpl(`${b}/srv/stream?${qs}`, { headers: hdr(), cache: 'no-store', signal: ctrl.signal });
      if (!r.ok || !r.body) return { ok: false, frames: [] };
      const rd = r.body.getReader();
      const sp = lineSplitter(l => {
        const f = parseLine(l); if (!f || stop) return;
        if (f.t === 'hi') { if (!f.d?.replay) stop = true; else ok = true; return; }
        if (f.t === 'snap') { stop = true; return; }
        if (+f.q > since && +f.q <= head) out.push(f);
        if (+f.q >= head) stop = true;
      }, { onOverflow: () => { stop = true; } });
      while (!stop) {
        const { value, done } = await rd.read();
        if (done) break;
        if (value?.byteLength) { du?.add('s', value.byteLength); sp.push(value); }
      }
    } catch { /* 받은 것까지 */ } finally { clrT(tm); try { ctrl.abort(); } catch { /* 그대로 */ } }
    return { ok, frames: ok ? out : [] };
  }
  async function connect() {
    if (!L.on || L.conn || hidden()) return;
    const b = base(); if (!b) { L.lastErr = 'noip'; st(); return; }
    const ctrl = new AbortController(), c = { ctrl, at: now(), since: L.q, backlog: [], inReplay: false, prevAt: L.at };
    L.conn = c; L.connectAt = c.at; L.byeDup = false; L.syncAt = 0; st();
    const snapNow = L.forceSnap; L.forceSnap = false;
    if (L.boot && L.q > 0) { c.pkBoot = L.boot; c.pkQ = L.q; } // ☁️ v228.3 snap 을 받아도 끊긴 동안 말은 peek 로 따로 (서버 20분 보관분)
    const qs = new URLSearchParams({ v: '1', dev, boot: L.boot || '', since: L.boot && !snapNow ? String(L.q) : '', at: String(L.at || '') });
    let ok = false;
    try {
      const r = await fetchImpl(`${b}/srv/stream?${qs}`, { headers: hdr(), cache: 'no-store', signal: ctrl.signal });
      if (!r.ok || !r.body) { L.lastErr = `http ${r.status}`; throw new Error(L.lastErr); }
      const rd = r.body.getReader(), sp = lineSplitter(l => { const f = parseLine(l); if (f && L.conn === c) frame(f, c); }, { onOverflow: () => gap(c, 'big') });
      for (;;) {
        const { value, done } = await rd.read();
        if (done || L.conn !== c) break;
        if (value?.byteLength) {
          L.lastByteAt = now(); du?.add('s', value.byteLength);
          if (!ok) { ok = true; L.fails = 0; L.byeStop = false; L.streamOkSince = L.lastByteAt; }
          sp.push(value);
        }
      }
      sp.end();
      if (L.conn === c) L.lastErr = 'end';
    } catch (e) { if (L.conn === c) L.lastErr = String(e?.message || e).slice(0, 80); }
    if (c.inReplay) flushBacklog(c);
    if (L.conn === c) { L.conn = null; L.streamOkSince = 0; L.syncAt = 0; }
    if (!ok && !/^(resume|fast)/.test(c.why || '')) L.fails++; // 🔄 v228.35 복귀로 일부러 끊은 건 실패로 안 셈 (쉬는 시간이 늘지 않게)
    saveSeq(true); st(); sched();
  }
  // 15초 동안 바이트가 없으면 끊고 다시 (서버 hb 5초)
  function watch() {
    const t = now();
    // 🔄 v228.35 시계가 멈췄다 옴 (아이폰이 앱을 얼렸다 깨움 · visibilitychange 가 안 올 때도) → 복귀로 봄
    const wg = L.wdAt ? t - L.wdAt : 0; L.wdAt = t;
    if (wg > SL.gapMs && !hidden()) { api.resume('gap'); return; }
    if (L.gapChk && t - L.gapChk >= 2e3) { const g = L.gapChk; L.gapChk = 0; if (L.conn && !(L.lastByteAt >= g) && L.conn.at < g) { drop('resume:gap'); connect(); return; } }
    // 🔄 v228.35 복귀 뒤 첫 연결이 fastMs 동안 한 바이트도 없음 → 얼었던 소켓 · 기다리지 말고 바로 다시 (두 번까지 · 실패 수에 안 셈)
    if (L.conn && L.resumeAt && L.conn.at >= L.resumeAt && !(L.lastByteAt >= L.conn.at) && t - L.conn.at > SL.fastMs && L.fastN < SL.fastN) { L.fastN++; drop('fast'); connect(); return; }
    if (L.conn && t - Math.max(L.lastByteAt, L.connectAt) > SL.silentMs) { drop('silent'); L.fails++; sched(); }
    if (L.on && !L.conn && !L.timer && !hidden()) sched(); // 🔄 v228.35 안전망: 보이는데 연결도 다시 잇기 예약도 없음 → 다시

    // 🔧 v228b 검사: 조용하면 서버 핑을 10초마다 (🆘 는 '보이는 동안 실제로 핑이 실패' 해야 켜짐)
    if (!hidden() && silent(t) > SL.silentMs && t - L.pingTryAt > 10e3) ping();
    st();
  }
  // 마지막 바이트(또는 화면이 보이기 시작한 때)부터 지난 시간 · 다시 연결 시도로는 줄지 않음
  const silent = t => t - Math.max(L.lastByteAt, L.visAt);
  async function ping() {
    const b = base(); if (!b || hidden()) return null;
    const t0 = now(); L.pingTryAt = t0;
    // 🔄 v228.35 내 AbortController (복귀 때 얼어 있던 핑을 끊음 · 끊은 건 실패로 안 셈 → 🆘 판단을 흐리지 않음)
    const ctrl = new AbortController(); L.pingCtrl = ctrl;
    const tm = setTimeout(() => { try { ctrl.abort(); } catch { /* 그대로 */ } }, SL.cmdMs); // 진짜 시계 (예전 AbortSignal.timeout 처럼)
    try {
      const r = await fetchImpl(`${b}/srv/ping`, { headers: hdr(), cache: 'no-store', signal: ctrl.signal });
      const tx = await r.text(); du?.req('c', 0, u8len(tx));
      if (!r.ok) throw new Error(`http ${r.status}`);
      if (ctrl.stale) return null;
      ewma(now() - t0); L.pingOkAt = now(); return L.rtt;
    } catch { if (!ctrl.stale) L.pingFailAt = now(); return null; } finally { clearTimeout(tm); if (L.pingCtrl === ctrl) L.pingCtrl = null; }
  }
  // ☁️ v228.6 opt: rtt false = 속도(칩)에 안 넣음 · kind = 📶 데이터 종류 ('d' 서버 기록 보기)
  async function post(path, body, ms = SL.cmdMs, { rtt = true, kind = 'c' } = {}) {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 가 없어요');
    const s = JSON.stringify(body), t0 = now();
    const r = await fetchImpl(`${b}/srv/${path}`, { method: 'POST', headers: { ...hdr(), 'content-type': 'application/json' }, body: s, cache: 'no-store', signal: AbortSignal.timeout(ms) });
    const tx = await r.text(); du?.req(kind, u8len(s), u8len(tx));
    if (path === 'cmd' && rtt) ewma(now() - t0); // 🔧 v228b 검사: 기록 옮기기·켜기·끄기처럼 오래 걸리는 요청은 속도(칩)에 안 넣음
    let j = null; try { j = JSON.parse(tx); } catch { j = null; }
    return { status: r.status, j };
  }
  async function get(path, ms = SL.cmdMs, { kind = 'c' } = {}) {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 가 없어요');
    const r = await fetchImpl(`${b}/srv/${path}`, { headers: hdr(), cache: 'no-store', signal: AbortSignal.timeout(ms) });
    const tx = await r.text(); du?.req(kind, 0, u8len(tx));
    let j = null; try { j = JSON.parse(tx); } catch { j = null; }
    return { status: r.status, j };
  }
  // 명령 하나 (낙관적 화면은 부르는 쪽): HTTP 답 · 스트림 ack 중 먼저 · 8초 → 같은 cid 로 한 번 더 → 실패
  async function cmd(name, arg = {}) {
    const cid = `${String(dev).slice(0, 8)}-${t36}${(n++).toString(36)}`;
    const acked = new Promise(res => pend.set(cid, res));
    const once = () => new Promise(res => {
      let done = false;
      const fin = v => { if (!done) { done = true; clrT(tm); res(v); } };
      const tm = setT(() => fin(null), SL.cmdMs);
      acked.then(fin);
      post('cmd', { cmd: name, arg, cid, dev }).then(({ status, j }) => {
        if (j && typeof j === 'object' && 'ok' in j) fin({ ok: !!j.ok, msg: String(j.msg || ''), run: j.run, dup: !!j.dup, via: 'http' });
        else if (status === 403) fin({ ok: false, msg: '서버 비밀번호가 달라요' });
        // 그 밖(502 등)은 서버가 못 받은 것일 수 있음 → ack 또는 시간 초과를 기다림
      }, () => { /* 끊김: ack 또는 시간 초과 */ });
    });
    try {
      let r = await once();
      if (!r) r = await once(); // 같은 cid 로 한 번 더 (서버는 같은 cid 를 두 번 하지 않음)
      return r || { ok: false, msg: MSG.lost, lost: true };
    } finally { pend.delete(cid); }
  }
  let pingT = null, wdT = null;
  const api = {
    start() {
      if (L.on) return; L.on = true; L.fails = 0; L.visAt = now();
      L.forceSnap = true; // 🔧 v228 r5회차: 보기를 다시 시작할 때마다 첫 연결은 snap (이어 받기만 하면 snapAt 0 → 끄기 버튼·보유 저장이 영영 안 됨)
      wdT = setI(watch, 1000);
      pingT = setI(() => { if (!hidden()) ping(); }, SL.pingMs);
      connect(); ping();
    },
    stop() { L.on = false; drop('stop'); if (L.timer) clrT(L.timer); L.timer = null; try { clearInterval(wdT); clearInterval(pingT); } catch { /* 시험 */ } wdT = pingT = null; },
    // 화면이 다시 보이거나 인터넷이 돌아옴 → 바로 다시
    kick() { if (!L.on || hidden()) return; if (L.timer) { clrT(L.timer); L.timer = null; } if (!L.conn) L.visAt = now(); L.fails = 0; L.byeDup = false; if (!L.conn) connect(); ping(); },
    // 🔄 v228.35 앱 복귀 (visibilitychange·pageshow·focus·online·시계 멈춤): 기다림 없이 바로 다시 잇기
    //  · 쉬는 시간(backoff)·실패 수 0 · 얼어 있던 스트림(5초+ 말 없음)·핑은 끊고 새로 · 핑 한 번 (빠른 상태 확인)
    //  · 같은 복귀에 여러 사건이 와도(1.5초 안) 한 번만 · 서버가 꺼지는 중(bye stop)이면 그 쉬는 시간은 지킴
    resume(why = '') {
      if (!L.on || hidden()) return false;
      const t = now();
      // 🔄 v228.35 같은 복귀의 두 번째 사건: 쉬는 시간·핑은 그대로 · 그래도 연결이 없으면 꼭 다시 (나갔다 1.5초 안에 다시 오면 영영 안 이어지던 것)
      if (L.resumeAt && t - L.resumeAt < SL.resumeMinMs) { if (!L.conn && !L.timer) connect(); return false; }
      L.resumes++;
      L.resumeAt = t; L.visAt = t; L.wdAt = t; L.fastN = 0;
      L.fails = 0; L.byeDup = false;
      if (L.timer && !L.byeStop) { clrT(L.timer); L.timer = null; }
      if (L.pingCtrl) { L.pingCtrl.stale = true; try { L.pingCtrl.abort(); } catch { /* 그대로 */ } L.pingCtrl = null; }
      if (L.conn && t - Math.max(L.lastByteAt, L.connectAt) > SL.hbMs + 1e3) { if (why === 'gap') L.gapChk ||= t; else drop('resume:' + why); } // 🔧 v228.262 시계만 멈췄던 것(화면이 무거움)이면 밀린 글이 곧 옴 → 2초 보고 끊음 (멀쩡한 연결을 되풀이해 끊던 것)
      if (!L.conn && !L.timer) connect();
      ping();
      return true;
    },
    // 화면이 안 보임 → 번호 저장 · 끊음 (아이폰은 어차피 멈춤)
    sleep() { saveSeq(true); drop('hidden'); if (L.timer) { clrT(L.timer); L.timer = null; } },
    vis() { if (hidden()) api.sleep(); else api.resume('vis'); },
    // 새로 켠 서버 모드: 예전 번호로 이어 받지 않고 지금 상태(snap)부터 (끄기·켜기 전 프레임이 다시 오지 않게)
    reset() { L.boot = ''; L.q = 0; L.at = 0; saveSeq(true); },
    cmd, ping, post, get, peek,
    // ☁️ v228.6 서버 기록 보기 터널: cid 없이 (서버가 cid 를 디스크에 안 적고 · 스트림 ack 도 안 보냄) · 속도 칩에 안 넣음 · 📶 'd'
    vdPost: m => post('cmd', { cmd: 'ackAudit', arg: { m }, dev }, 16e3, { rtt: false, kind: 'd' }),
    status() {
      const t = now();
      // 🔧 v228b 검사: silentMs = 마지막 바이트부터 (다시 연결 시도마다 0 으로 돌아가 빨간 줄이 깜빡이던 것 고침) · 숨어 있던 시간은 빼고(visAt)
      return { on: L.on, conn: !!L.conn, hidden: hidden(), visAt: L.visAt, lastByteAt: L.lastByteAt, connectAt: L.connectAt, silentMs: L.on ? silent(t) : Infinity, rtt: L.rtt, pingOkAt: L.pingOkAt, pingFailAt: L.pingFailAt, streamOkSince: L.streamOkSince, syncAt: L.syncAt, err: L.lastErr, boot: L.boot, q: L.q, at: L.at, fails: L.fails, gaps: L.gaps, stalledS: L.conn && L.ebAt && t - L.ebAt < 20e3 && !L.flat ? +L.eb || 0 : 0, flat: !!L.flat };
    },
    chip() { return api.view(); },
    view() { return linkView({ on: L.on, lastByteAt: L.lastByteAt, visAt: L.visAt, resumeAt: L.resumeAt, conn: !!L.conn, rtt: L.rtt, now: now() }); },
    get L() { return L; },
  };
  return api;
}

// ── 보여 주기 줄 (짧은 공백 뒤): 450ms 간격으로 하나씩 · 소리는 마지막 것만
export function playQueue(frames, { apply, setT = setTimeout, gapMs = SL.playGapMs } = {}) {
  const list = (frames || []).slice();
  return new Promise(res => {
    let i = 0;
    const step = () => {
      if (i >= list.length) { res(i); return; }
      const f = list[i++];
      try { apply(f, { last: i === list.length, quiet: i !== list.length }); } catch (e) { console.error(e); }
      if (i >= list.length) { res(i); return; }
      setT(step, f.t === 'ui' || f.t === 'trade' ? gapMs : 0);
    };
    step();
  });
}
