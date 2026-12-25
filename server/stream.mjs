// ☁️ v228 실시간 스트림 (GET /srv/stream · NDJSON 한 줄에 하나) · 폰은 fetch ReadableStream 으로 받음 (X-Relay-Key 헤더)
// pt-srv-ver: srv-5.1
//  hi(1KB 채움) → 이어 받기(같은 boot · 고리에 있음) 또는 snap → 작은 변화(st·ui·trade·ack·mode·alert·sos) · 5초 조용하면 hb
//  고리: 최근 3000줄 또는 20분 (작은 쪽) · 기기(dev)마다 하나 (새로 오면 예전 것에 bye dup) · 최대 6 · 밀린 글 256KB 넘으면 끊음
import { randomBytes } from 'node:crypto';

export const STREAM = { ringMax: 3000, ringMs: 20 * 60e3, maxClients: 6, bufMax: 256 * 1024, hbMs: 5e3, lineMax: 16 * 1024, padTo: 1024, snapCacheMs: 1e3, cntMs: 24 * 3600e3, cntMax: 300, argMax: 8 * 1024 };
// 페이지 ui 호출 중 폰으로 보내는 것만 (render·recap·log 는 안 보냄)
export const UI_FWD = new Set(['say', 'busy', 'stage', 'fx', 'alert', 'toss', 'gather', 'levels', 'sellMeet', 'meetEnd', 'consensus', 'consensusAll', 'note', 'popup', 'wake', 'autoStopped', 'autoDone', 'deskSig', 'result']);
// 페이지가 보낼 수 있는 종류 (나머지는 runner 만)
export const PAGE_TYPES = new Set(['ui', 'trade', 'st', 'alert']);
export const TYPES = new Set(['hi', 'snap', 'st', 'ui', 'trade', 'ack', 'mode', 'alert', 'sos', 'hb', 'bye', 'skip']);
const DEV_RE = /^[A-Za-z0-9_-]{1,40}$/;
const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);

// 글자 칸만 고침 (키 값 가리기 · 너무 긴 글 자르기)
function mapStr(v, fn, depth = 0) {
  if (depth > 8) return null;
  if (typeof v === 'string') return fn(v);
  if (Array.isArray(v)) return v.slice(0, 400).map(x => mapStr(x, fn, depth + 1));
  if (plain(v)) { const o = {}; for (const [k, x] of Object.entries(v)) if (k !== '__proto__') o[k] = mapStr(x, fn, depth + 1); return o; }
  return v;
}
// result: 계산표(calc/board) 빼고 결정만
const slimResult = a => {
  const r = Array.isArray(a) ? a[0] : a;
  if (!plain(r)) return [null];
  const { decision, market, name, need, regime } = r;
  return [{ decision, market, name, need, regime }];
};

export class Hub {
  // o = { now, redact(str)→str, snap: async () => d, info: () => ({ mode, ver, newVer }), log, cfg, boot }
  constructor(o = {}) {
    this.o = o;
    this.cfg = { ...STREAM, ...(o.cfg || {}) };
    this.now = o.now || Date.now;
    this.redact = o.redact || (s => s);
    this.boot = o.boot || randomBytes(4).toString('hex');
    this.seq = 0;
    this.ring = []; // { q, at, line }
    this.clients = new Set();
    this.cnt = []; // [at, 'M'|'B'|'S'|'A']
    this.snapAt = 0; this.snapVal = null; this.snapP = null;
    this.timer = null;
    this.closed = false;
    this.bytes = 0;
  }
  get head() { return this.seq; }
  get size() { return this.clients.size; }
  tail() { return this.ring.length ? this.ring[0].q : this.seq + 1; }

  // 고리 정리 (개수·시간)
  trim() {
    const cut = this.now() - this.cfg.ringMs;
    let drop = 0;
    while (drop < this.ring.length && (this.ring.length - drop > this.cfg.ringMax || this.ring[drop].at < cut)) drop++;
    if (drop) this.ring.splice(0, drop);
    const c2 = this.now() - this.cfg.cntMs;
    while (this.cnt.length && (this.cnt[0][0] < c2 || this.cnt.length > this.cfg.cntMax)) this.cnt.shift();
  }
  count(t, d) {
    let k = '';
    if (t === 'ui' && d?.f === 'meetEnd') k = 'M';
    else if (t === 'trade') k = d?.s === 'B' ? 'B' : d?.s === 'S' ? 'S' : '';
    else if (t === 'alert') k = 'A';
    if (k) this.cnt.push([this.now(), k]);
  }

  // 새 줄 (번호 붙임) → 고리 · 모든 손님
  push(t, d) {
    if (this.closed || !TYPES.has(t)) return null;
    const at = this.now();
    const clean = mapStr(d, s => this.redact(s));
    let line = JSON.stringify({ q: this.seq + 1, t, at, d: clean }) + '\n';
    if (Buffer.byteLength(line) > this.cfg.lineMax) {
      // 큰 줄은 버리고 skip 만 (폰은 다음 st·snap 으로 맞춤)
      if (t === 'ui' || t === 'alert') line = JSON.stringify({ q: this.seq + 1, t: 'skip', at, d: { t, f: d?.f || '' } }) + '\n';
      else { const s = JSON.stringify(clean); line = JSON.stringify({ q: this.seq + 1, t: 'skip', at, d: { t, n: s.length } }) + '\n'; }
    }
    const q = ++this.seq;
    this.ring.push({ q, at, line });
    this.count(t, d);
    this.trim();
    for (const c of this.clients) this.send(c, line, q);
    return q;
  }

  // 페이지(__ptEmit)에서 온 글 → 걸러서 push
  ingest(s) {
    let e;
    try { e = typeof s === 'string' ? JSON.parse(s) : s; } catch { return null; }
    if (!plain(e) || !PAGE_TYPES.has(e.t)) return null;
    if (e.t === 'ui') {
      if (plain(e.d) && e.f === undefined) e = { t: 'ui', f: e.d.f, a: e.d.a }; // 앱(srvhost wrapUi)은 {t:'ui', d:{f, a}} 로 보냄
      const f = String(e.f || '');
      if (!UI_FWD.has(f)) return null;
      let a = Array.isArray(e.a) ? e.a : e.a === undefined ? [] : [e.a];
      if (f === 'result') a = slimResult(a);
      a = a.map(x => { const j = JSON.stringify(x ?? null); return j.length > this.cfg.argMax ? (typeof x === 'string' ? x.slice(0, 2000) : null) : x; });
      if (f === 'consensusAll' && JSON.stringify(a).length > 4096) return this.push('skip', { t: 'ui', f });
      return this.push('ui', { f, a });
    }
    const d = plain(e.d) ? e.d : (() => { const { t, ...rest } = e; return rest; })();
    if (e.t === 'st') { this.o.onSt?.(d); this.snapAt = 0; }
    if (e.t === 'trade') this.snapAt = 0;
    return this.push(e.t, d);
  }

  async snap() {
    if (this.snapVal && this.now() - this.snapAt < this.cfg.snapCacheMs) return this.snapVal;
    if (!this.snapP) {
      this.snapP = (async () => {
        let d = null;
        try { d = await this.o.snap?.(); } catch { d = null; }
        d = plain(d) ? d : {};
        d.cnt = this.cnt.slice(-this.cfg.cntMax);
        this.snapVal = mapStr(d, s => this.redact(s)); this.snapAt = this.now();
        return this.snapVal;
      })().finally(() => { this.snapP = null; });
    }
    return this.snapP;
  }

  // 손님에게 쓰기 (밀리면 끊음 · 아직 snap 전이면 모아 둠)
  send(c, line, q) {
    if (c.dead) return;
    if (!c.ready) { c.pend.push({ q, line }); return; }
    if (q != null && q <= c.sent) return;
    this.write(c, line);
    if (q != null) c.sent = q;
  }
  write(c, line) {
    if (c.dead) return;
    try {
      c.res.write(line);
      c.lastWrite = this.now();
      c.bytes += line.length; this.bytes += line.length;
      if ((c.res.writableLength || 0) > this.cfg.bufMax) this.drop(c, 'slow');
    } catch { this.drop(c, 'err'); }
  }
  drop(c, why) {
    if (c.dead) return;
    c.dead = true;
    this.clients.delete(c);
    try { c.res.destroy?.(); } catch { /* 그대로 */ }
    this.o.log?.(`스트림 끊음 ${c.dev} (${why})`);
  }
  bye(c, d) {
    if (c.dead) return;
    try { c.res.end(JSON.stringify({ t: 'bye', at: this.now(), d }) + '\n'); } catch { /* 그대로 */ }
    c.dead = true; this.clients.delete(c);
  }

  // GET /stream?dev&boot&since&at · res = node ServerResponse (또는 시험용 가짜)
  async attach(req, res, q = {}) {
    const dev = String(q.dev || '');
    if (this.closed) { res.writeHead(503, { 'content-type': 'application/json' }); res.end('{"ok":false,"why":"busy","msg":"서버가 꺼지는 중"}'); return null; }
    if (!DEV_RE.test(dev)) { res.writeHead(400, { 'content-type': 'application/json' }); res.end('{"ok":false,"why":"badsid","msg":"dev 없음"}'); return null; }
    for (const o of [...this.clients]) if (o.dev === dev) this.bye(o, 'dup');
    if (this.clients.size >= this.cfg.maxClients) { const old = [...this.clients].sort((a, b) => a.since - b.since)[0]; if (old) this.bye(old, 'dup'); }
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    try { res.flushHeaders?.(); } catch { /* 그대로 */ }
    try { req?.socket?.setNoDelay?.(true); req?.setTimeout?.(0); res.socket?.setNoDelay?.(true); } catch { /* 그대로 */ }
    const c = { dev, res, ready: false, pend: [], sent: 0, since: this.now(), lastWrite: this.now(), bytes: 0, dead: false };
    this.clients.add(c);
    const gone = () => { if (!c.dead) { c.dead = true; this.clients.delete(c); } };
    req?.on?.('close', gone); res.on?.('close', gone);
    const since = /^\d{1,12}$/.test(String(q.since ?? '')) ? +q.since : null;
    const replay = q.boot === this.boot && since != null && since <= this.seq && since + 1 >= this.tail();
    const info = (() => { try { return this.o.info?.() || {}; } catch { return {}; } })();
    const hi = { t: 'hi', at: this.now(), d: { v: 1, boot: this.boot, head: this.seq, srvAt: this.now(), mode: info.mode || null, ver: info.ver || '', newVer: info.newVer || '', replay } };
    let line = JSON.stringify(hi);
    const pad = Math.max(0, this.cfg.padTo - Buffer.byteLength(line));
    line = JSON.stringify({ ...hi, p: '.'.repeat(pad) }) + '\n';
    this.write(c, line);
    if (replay) {
      c.ready = true;
      for (const f of this.ring) if (f.q > since) { this.write(c, f.line); c.sent = f.q; }
      c.sent = Math.max(c.sent, since);
    } else {
      const head = this.seq;
      const d = await this.snap();
      if (c.dead) return c;
      this.write(c, JSON.stringify({ q: head, t: 'snap', at: this.now(), d }) + '\n');
      c.sent = head; c.ready = true;
    }
    const pend = c.pend; c.pend = [];
    for (const p of pend) if (p.q > c.sent) { this.write(c, p.line); c.sent = p.q; }
    this.startTimer();
    return c;
  }

  // 5초 조용하면 hb (마지막 번호)
  beat() {
    const now = this.now();
    let x = {}; try { x = this.o.hbExtra?.() || {}; } catch { x = {}; } // 🔧 v228 검사 #19: eb = 엔진이 마지막으로 돈 지 몇 초 (살아는 있는데 멈춘 서버 → 폰 🆘)
    const d = { q: this.seq, ...(Number.isFinite(x.eb) ? { eb: Math.max(0, Math.round(x.eb)) } : {}) };
    // 🔧 v228 5회차: eb 가 있으면 조용하지 않아도 (st 가 250ms 마다 가도) hbMs 마다 hb → 폰 멈춤 🆘 가 꼭 켜짐
    const eb = d.eb != null;
    for (const c of this.clients) {
      if (!c.ready) continue;
      if (now - c.lastWrite >= this.cfg.hbMs || (eb && now - (c.lastHb || 0) >= this.cfg.hbMs)) { this.write(c, JSON.stringify({ t: 'hb', at: now, d }) + '\n'); c.lastHb = now; }
    }
  }
  startTimer() {
    if (this.timer || this.o.noTimer) return;
    this.timer = setInterval(() => this.beat(), 1e3);
    this.timer.unref?.();
  }
  close(d = 'stop') {
    this.closed = true;
    for (const c of [...this.clients]) this.bye(c, d);
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  stats() { return { n: this.clients.size, head: this.seq, boot: this.boot, bytes: this.bytes, devs: [...this.clients].map(c => c.dev.slice(0, 8)) }; }
}
