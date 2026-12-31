// 🔁 서버 거울 (폰·서버 앱의 매매 기록 사본) · /var/lib/pt-srv/mirror (700)
// pt-srv-ver: srv-5.1
//  meta.json 이 확정 지점: { head, keys: { k: { e, s, rev, h, file, at, size, del? } }, recent: [최근 확정 묶음] }
//  값은 v/<k>.<rev>.json · 바뀐 줄 기록은 oplog.jsonl ({rev,k,e,s,kind,base,ops|null,h,at})
//  묶음 조각은 staging/<owner>-<epoch>-<batch>/<i>.json 에 모았다가 다 오면 한 번에 확정
//  확정 순서: 새 값 파일 쓰기 → fsync → meta.tmp → rename → 디렉터리 fsync → oplog 덧붙임 (oplog 는 늦어도 됨: 빠지면 full)
//  키·비밀번호는 절대 디스크에 안 씀: settings 는 stripSecrets · 모든 값은 키 값 가리기
import { openSync, writeSync, fsyncSync, fdatasyncSync, closeSync, readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, rmSync, statSync, existsSync, readSync, unlinkSync, ftruncateSync } from 'node:fs';
import path from 'node:path';
import { maskLeaves } from './lib.mjs';
import { fnv2, applyOps, classify, cmpES, joinParts, splitItem, jsonBytes, NEWEST_FIRST } from './synccore.mjs';

export const SYNC = { bodyMax: 48 * 1024, pullPageBytes: 512 * 1024, bigEveryMs: 30e3, smallEveryMs: 10e3, scanMs: 30e3, stagingTtlMs: 30 * 60e3, oplogMaxBytes: 64 << 20, oplogDays: 7, batchMax: 32 << 20, chunksMax: 800, recentMax: 30 };
const BATCH_RE = /^[A-Za-z0-9_-]{4,48}$/;
const NO_DEL = ['state', 'settings', 'journal'];
// settings 에서 늘 빼는 칸 (키·서버 주소·서버 모드 · 범위는 hb 로만)
const SETTINGS_DROP = ['relayIP', 'srvMode', 'srvScope', 'srvPolAt', 'fenceTok', 'srvOn'];

function fsyncDir(d) { try { const fd = openSync(d, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); } } catch { /* 일부 파일 시스템은 안 됨 */ } }
function writeDurable(file, data, mode = 0o600) {
  const fd = openSync(file, 'w', mode);
  try { writeSync(fd, data); fsyncSync(fd); } finally { closeSync(fd); }
}

export class Mirror {
  // opts: { now, log, strip(obj)→obj (키 빼기), redact(str)→str (키 값 가리기), ...SYNC 덮어쓰기 }
  constructor(dir, opts = {}) {
    this.dir = dir;
    this.now = opts.now || Date.now;
    this.log = opts.log || (() => {});
    this.strip = opts.strip || (o => o);
    this.redact = opts.redact || (s => s);
    this.cfg = { ...SYNC, ...(opts.cfg || {}) };
    this.meta = { head: 0, keys: {}, recent: [], gen: '' };
    this.idx = new Map(); // k → [{ rev, base, kind, pos, len, at }]
    this.opBytes = 0;
  }
  get head() { return this.meta.head; }
  // 🔁 v227 검사: 거울 세대 (meta 를 못 읽어 새로 시작하면 바뀜 → 폰·앱이 받은 rev 를 버리고 처음부터)
  get gen() { return this.meta.gen || ''; }
  p(...a) { return path.join(this.dir, ...a); }
  newGen() { return Math.random().toString(36).slice(2, 10) + this.now().toString(36); }
  // 🔁 v227 반복 검사 11: 폰이 이 거울보다 앞선 기록을 가짐 (스냅샷 되살림) → 세대를 바꿔 모두 처음부터 맞춤 (같은 번호 다른 값을 '이미 받음'으로 건너뛰지 않게)
  regen() { this.meta.gen = this.newGen(); this.saveMeta(); return this.meta.gen; }
  // 그 번호(rev)에 확정한 기록의 지문 · 모르면(oplog 에서 지워짐) undefined
  hashAt(k, rev) {
    const v = this.meta.keys[k];
    if (v && v.rev === rev) return v.h ?? null;
    const x = (this.idx.get(k) || []).find(e => e.rev === rev);
    if (!x) return undefined;
    const o = this.readOps([x]);
    return o ? (o[0].h ?? null) : undefined;
  }

  load() {
    for (const d of [this.dir, this.p('v'), this.p('staging')]) mkdirSync(d, { recursive: true, mode: 0o700 });
    try {
      const m = JSON.parse(readFileSync(this.p('meta.json'), 'utf8'));
      if (m && Number.isInteger(m.head) && m.keys && typeof m.keys === 'object') this.meta = { head: m.head, keys: m.keys, recent: Array.isArray(m.recent) ? m.recent : [], gen: typeof m.gen === 'string' && /^[a-z0-9]{6,32}$/.test(m.gen) ? m.gen : '' };
    } catch (e) { if (e.code !== 'ENOENT') this.log('거울 meta 를 못 읽어 새로 시작 (' + (e.code || 'JSON') + ')'); }
    if (!this.meta.gen) { this.meta.gen = this.newGen(); try { this.saveMeta(); } catch { /* 다음 확정 때 */ } }
    // 값 파일이 없거나 깨졌으면 그 키는 버림 (다음 push 가 full 로 채움)
    for (const [k, v] of Object.entries(this.meta.keys)) {
      if (v.del) continue;
      try { const raw = readFileSync(this.p('v', v.file), 'utf8'); if (fnv2(raw) !== v.h) throw new Error('hash'); } catch { this.log(`거울 ${k} 값이 깨져 버림`); delete this.meta.keys[k]; }
    }
    this.gcValues();
    this.cleanStaging(true);
    this.loadOplog();
    return this;
  }

  // ── 값 읽기
  info(k) { return this.meta.keys[k] || null; }
  get(k) { const v = this.meta.keys[k]; if (!v || v.del) return null; try { return readFileSync(this.p('v', v.file), 'utf8'); } catch { return null; } }
  getJSON(k) { const r = this.get(k); try { return r == null ? null : JSON.parse(r); } catch { return null; } }
  keys() { return Object.keys(this.meta.keys); }

  // ── 확정 (한 묶음 전체) · items 는 조각이 모인 것
  // writer = { owner: 'phone'|'server', epoch } → { acked: {k: rev}, need: [k], deny: [k], smax, rev }
  // opts.at: 묶음의 첫 조각이 온 시각 (폰이 사진 찍은 때에 가까움) → state.at 이 '이때보다 늦지 않게 찍음' 이 되게
  commit(items, writer, opts = {}) {
    const now = this.now(), keys = this.meta.keys, acked = {}, need = [], deny = [], hs = {};
    const staged = []; // { k, e, s, kind, base, ops, h, raw|null, del }
    const cur = new Map(); // 같은 묶음 안에서 같은 키가 두 번이면 앞의 결과 위에
    let smax = 0;
    for (const v of Object.values(keys)) if (v.e === writer.epoch && v.s > smax) smax = v.s;
    for (const it of items) {
      const k = it?.k;
      if (classify(k) === 'deny') { if (typeof k === 'string') deny.push(k); continue; }
      if (k === 'run' && writer.owner !== 'phone') { deny.push(k); continue; } // 근무 뜻은 폰만
      if (!Number.isInteger(it.e) || !Number.isInteger(it.s) || it.s < 0 || it.e < 0) { need.push(k); continue; }
      const st = cur.get(k) || keys[k] || null;
      const c = st ? cmpES(it, st) : 1;
      if (st && c <= 0) {
        if (c === 0 && (it.kind === 'del' ? st.del : it.h === st.h)) { acked[k] = st.rev ?? 0; continue; } // 같은 것 두 번 → 그대로
        if (it.e === st.e) { need.push(k); continue; } // 같은 epoch 인데 순번이 뒤로 감 → 더 큰 순번으로 full 다시 (smax 보고)
        acked[k] = st.rev ?? 0; continue; // 옛 epoch → 무시
      }
      let raw = null;
      if (it.kind === 'del' && NO_DEL.includes(k)) { deny.push(k); acked[k] = st?.rev ?? 0; continue; } // 🔁 v227 검사: 보유·설정·일지는 지우지 않음
      if (it.kind === 'del') { /* 지움 */ } else if (it.kind === 'full') {
        if (typeof it.raw !== 'string' || fnv2(it.raw) !== it.h) { need.push(k); continue; }
        raw = it.raw;
      } else if (it.kind === 'rows') {
        if (!st || st.del || it.base !== st.rev) { need.push(k); continue; }
        const old = st.raw ?? this.get(k);
        const nr = old == null ? null : applyOps(old, it.ops, NEWEST_FIRST.includes(k));
        if (nr == null || fnv2(nr) !== it.h) { need.push(k); continue; } // 되돌림 (아무것도 안 바꿈)
        raw = nr;
      } else { need.push(k); continue; }
      let kind = it.kind, ops = it.kind === 'rows' ? it.ops : null, h = it.h;
      if (raw != null) {
        const clean = this.clean(k, raw);
        if (clean !== raw) { raw = clean; kind = 'full'; ops = null; h = fnv2(raw); }
      }
      const rev = ++this.meta.head;
      const ent = { k, e: it.e, s: it.s, kind, base: kind === 'rows' ? it.base : null, ops, h: raw == null ? null : h, raw, rev, del: it.kind === 'del' };
      staged.push(ent);
      if (ent.h !== it.h && ent.h) hs[k] = ent.h; else delete hs[k]; // 가려서 바뀐 지문 (폰이 거울 지문으로 맞춰 보게)
      cur.set(k, { e: it.e, s: it.s, rev, h: ent.h, raw, del: ent.del });
      acked[k] = rev;
    }
    const from = this.meta.head - staged.length; // 이 묶음 앞의 rev (받는 쪽이 자기 것만 쌓였는지 봄)
    if (!staged.length) return { acked, need, deny, smax, rev: this.meta.head, hs };
    // 1) 새 값 파일
    const nextKeys = { ...keys };
    const at = Number.isFinite(opts.at) && opts.at > 0 ? Math.min(opts.at, now) : now; // 🔁 v227 반복 검사: 여러 조각 묶음은 첫 조각 시각
    const last = new Map(); for (const e of staged) last.set(e.k, e);
    for (const e of last.values()) {
      if (e.del) { nextKeys[e.k] = { e: e.e, s: e.s, rev: e.rev, h: null, file: null, at, size: 0, del: true }; continue; }
      const file = `${e.k}.${e.rev}.json`;
      writeDurable(this.p('v', file), e.raw);
      nextKeys[e.k] = { e: e.e, s: e.s, rev: e.rev, h: e.h, file, at, size: e.raw.length };
    }
    fsyncDir(this.p('v'));
    // 2) meta (확정)
    const old = this.meta.keys;
    this.meta.keys = nextKeys;
    this.saveMeta();
    // 3) oplog (늦어도 됨)
    this.appendOps(staged, now);
    // 4) 옛 값 파일 지우기
    for (const k of last.keys()) { const o = old[k]; if (o?.file && o.file !== nextKeys[k]?.file) { try { unlinkSync(this.p('v', o.file)); } catch { /* 그대로 */ } } }
    return { acked, need, deny, smax, rev: this.meta.head, from, hs };
  }

  // ☁️ v228 서버 사본: 서버 앱의 최신 값을 통째로 (state·settings·run·journal) · 순번 비교 없음 · 늘 가리고 씀
  //  items = [{ k, raw }] → { k: { h, rev } } (h 는 가린 뒤의 지문)
  store(items, at = this.now()) {
    const keys = this.meta.keys, out = {}, last = new Map();
    for (const it of items || []) {
      if (!it || typeof it.raw !== 'string' || classify(it.k) === 'deny') continue;
      last.set(it.k, this.clean(it.k, it.raw));
    }
    if (!last.size) return out;
    const nextKeys = { ...keys }, old = this.meta.keys;
    let changed = false;
    for (const [k, raw] of last) {
      const h = fnv2(raw);
      if (keys[k] && !keys[k].del && keys[k].h === h) { out[k] = { h, rev: keys[k].rev, same: true }; continue; }
      const rev = ++this.meta.head, file = `${k}.${rev}.json`;
      writeDurable(this.p('v', file), raw);
      nextKeys[k] = { e: 0, s: 0, rev, h, file, at, size: raw.length };
      out[k] = { h, rev };
      changed = true;
    }
    if (!changed) return out;
    fsyncDir(this.p('v'));
    this.meta.keys = nextKeys;
    this.saveMeta();
    for (const k of last.keys()) { const o = old[k]; if (o?.file && o.file !== nextKeys[k]?.file) { try { unlinkSync(this.p('v', o.file)); } catch { /* 그대로 */ } } }
    return out;
  }

  saveMeta() {
    const tmp = this.p('meta.tmp');
    writeDurable(tmp, JSON.stringify(this.meta));
    renameSync(tmp, this.p('meta.json'));
    fsyncDir(this.dir);
  }

  // settings: 키·서버 주소 빼기 · 모든 값: 키 값 가리기
  // 🔁 v227 반복 검사: 가리기는 JSON 글자 칸 안에서만 (숫자 속 글자를 가리면 보유 기록이 깨진 JSON 이 됨)
  clean(k, raw) {
    let r = raw;
    if (k === 'settings') {
      try {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object' && !Array.isArray(o)) { const c = this.strip(o); for (const d of SETTINGS_DROP) delete c[d]; r = JSON.stringify(c); }
      } catch { /* 그대로 (가리기는 함) */ }
    }
    const red = this.redact(r);
    if (red === r) return r;
    let o;
    try { o = JSON.parse(r); } catch { return red; } // JSON 이 아닌 값은 글자 그대로 가림
    return JSON.stringify(maskLeaves(o, this.redact));
  }

  // ── 묶음 받기 (조각 · 같은 조각 두 번 · 다 오면 확정)
  // body = { batch, i, n, items } · writer = { owner, epoch, dev }
  push(body, writer) {
    const b = body && typeof body === 'object' ? body : {};
    const items = Array.isArray(b.items) ? b.items : null;
    if (!items) return { ok: false, code: 400, msg: 'items 없음' };
    const n = Number.isInteger(b.n) ? b.n : 1, i = Number.isInteger(b.i) ? b.i : 0;
    if (n < 1 || n > this.cfg.chunksMax || i < 0 || i >= n) return { ok: false, code: 400, msg: '조각 번호 틀림' };
    const batch = typeof b.batch === 'string' && BATCH_RE.test(b.batch) ? b.batch : null;
    if (n > 1 && !batch) return { ok: false, code: 400, msg: 'batch 없음' };
    const id = batch ? `${writer.owner}-${writer.epoch}-${batch}` : null;
    if (id) { const r = this.meta.recent.find(x => x.id === id); if (r) return { ok: true, done: true, acked: r.acked, need: r.need || [], rev: this.meta.head, smax: r.smax || 0, dup: true }; }
    let all = items, firstAt = NaN;
    if (n > 1) {
      this.cleanStaging(false);
      const d = this.p('staging', id);
      if (!existsSync(d)) { mkdirSync(d, { recursive: true, mode: 0o700 }); writeDurable(path.join(d, 'at'), String(this.now())); }
      const f = path.join(d, `${i}.json`);
      if (!existsSync(f)) writeDurable(f, JSON.stringify({ n, items }));
      const have = readdirSync(d).filter(x => /^\d+\.json$/.test(x));
      if (have.length < n) return { ok: true, done: false, acked: {}, need: [], rev: this.meta.head, got: have.length };
      try { firstAt = +readFileSync(path.join(d, 'at'), 'utf8'); } catch { firstAt = NaN; }
      if (!(firstAt > 0)) firstAt = this.now() - this.cfg.stagingTtlMs; // 모르면 가장 이른 때로 (넘김 때 더 넓게 봄)
      all = []; let bytes = 0;
      for (let j = 0; j < n; j++) {
        let c;
        try { c = JSON.parse(readFileSync(path.join(d, `${j}.json`), 'utf8')); } catch { rmSync(d, { recursive: true, force: true }); return { ok: false, code: 400, msg: '조각이 깨짐 · 다시 보내 주세요' }; }
        if (c.n !== n) { rmSync(d, { recursive: true, force: true }); return { ok: false, code: 400, msg: '조각 수가 다름' }; }
        bytes += jsonBytes(c.items);
        if (bytes > this.cfg.batchMax) { rmSync(d, { recursive: true, force: true }); return { ok: false, code: 413, msg: '묶음이 너무 큼' }; }
        all.push(...c.items);
      }
    }
    const { items: joined, incomplete } = joinParts(all);
    const r = this.commit(joined, writer, n > 1 ? { at: firstAt } : {});
    for (const k of incomplete) if (!r.need.includes(k)) r.need.push(k);
    if (id) {
      this.meta.recent = [...this.meta.recent, { id, acked: r.acked, need: r.need, smax: r.smax }].slice(-this.cfg.recentMax);
      this.saveMeta();
      rmSync(this.p('staging', id), { recursive: true, force: true });
    }
    return { ok: true, done: true, acked: r.acked, need: r.need, deny: r.deny, rev: this.meta.head, smax: r.smax, ...(Number.isFinite(r.from) ? { from: r.from } : {}), ...(r.hs && Object.keys(r.hs).length ? { hs: r.hs } : {}) };
  }

  // 덜 모인 묶음은 처음 조각이 온 뒤 stagingTtlMs 가 지나면 지움 (시각은 묶음 폴더의 at 파일)
  cleanStaging() {
    const now = this.now();
    let list = [];
    try { list = readdirSync(this.p('staging')); } catch { return; }
    for (const x of list) {
      const d = this.p('staging', x);
      let at = NaN;
      try { at = +readFileSync(path.join(d, 'at'), 'utf8'); } catch { /* 없음 → 지움 */ }
      if (!(now - at <= this.cfg.stagingTtlMs)) { try { rmSync(d, { recursive: true, force: true }); } catch { /* 그대로 */ } }
    }
  }

  gcValues() {
    const keep = new Set(Object.values(this.meta.keys).map(v => v.file).filter(Boolean));
    let list = [];
    try { list = readdirSync(this.p('v')); } catch { return; }
    for (const f of list) if (!keep.has(f)) { try { unlinkSync(this.p('v', f)); } catch { /* 그대로 */ } }
  }

  // ── oplog: 줄 위치만 메모리에 (값은 필요할 때 파일에서 읽음)
  loadOplog() {
    this.idx = new Map(); this.opBytes = 0;
    const f = this.p('oplog.jsonl');
    let fd;
    try { fd = openSync(f, 'r'); } catch { return; }
    let dropTail = null;
    const take = (pos, len, headTxt) => {
      const m = headTxt.match(/^\{"rev":(\d+),"k":"([^"]+)","e":\d+,"s":\d+,"kind":"(\w+)","base":(null|\d+),"at":(\d+)/);
      if (!m) return; // 깨진 줄은 건너뜀
      const rev = +m[1];
      if (rev > this.meta.head) { dropTail ??= pos; return; } // 확정 안 된 줄 (있을 수 없지만)
      this.addIdx({ rev, k: m[2], kind: m[3], base: m[4] === 'null' ? null : +m[4], at: +m[5], pos, len });
    };
    try {
      const buf = Buffer.alloc(1 << 20);
      let pos = 0, carry = Buffer.alloc(0), carryPos = 0;
      for (;;) {
        const n = readSync(fd, buf, 0, buf.length, pos);
        if (!n) break;
        const data = carry.length ? Buffer.concat([carry, buf.subarray(0, n)]) : buf.subarray(0, n);
        const base = carryPos;
        let start = 0;
        for (let j = data.indexOf(10, start); j >= 0; j = data.indexOf(10, start)) { take(base + start, j - start, data.subarray(start, Math.min(j, start + 200)).toString('utf8')); start = j + 1; }
        carry = Buffer.from(data.subarray(start)); carryPos = base + start;
        pos += n;
      }
      this.opBytes = carryPos; // 끝에 줄바꿈 없는 반쪽 줄은 버림
      if (carry.length) dropTail ??= carryPos;
    } finally { closeSync(fd); }
    if (dropTail != null) { try { const fd2 = openSync(f, 'r+'); try { ftruncateSync(fd2, dropTail); } finally { closeSync(fd2); } this.opBytes = dropTail; } catch { /* 그대로 */ } }
    this.pruneOplog();
  }
  addIdx(x) { let a = this.idx.get(x.k); if (!a) this.idx.set(x.k, a = []); a.push(x); }

  appendOps(staged, at) {
    const f = this.p('oplog.jsonl');
    try {
      const fd = openSync(f, 'a', 0o600);
      try {
        let pos = this.opBytes;
        for (const e of staged) {
          const line = JSON.stringify({ rev: e.rev, k: e.k, e: e.e, s: e.s, kind: e.del ? 'del' : e.kind, base: e.base ?? null, at, h: e.h, ops: e.kind === 'rows' ? e.ops : null }) + '\n';
          const buf = Buffer.from(line, 'utf8');
          writeSync(fd, buf);
          this.addIdx({ rev: e.rev, k: e.k, kind: e.del ? 'del' : e.kind, base: e.base ?? null, at, pos, len: buf.length - 1 });
          pos += buf.length;
        }
        fdatasyncSync(fd);
        this.opBytes = pos;
      } finally { closeSync(fd); }
    } catch (err) {
      this.log('oplog 쓰기 실패 (다음 pull 은 full): ' + (err.code || err.message));
      this.idx = new Map();
      try { this.opBytes = statSync(f).size; } catch { this.opBytes = 0; }
    }
    if (this.opBytes > this.cfg.oplogMaxBytes) this.pruneOplog();
  }

  // 크기(oplogMaxBytes)·나이(oplogDays) 넘으면 오래된 줄부터 버리고 다시 씀
  pruneOplog() {
    const cut = this.now() - this.cfg.oplogDays * 86400e3;
    const all = [...this.idx.values()].flat().sort((a, b) => a.rev - b.rev);
    let bytes = all.reduce((s, x) => s + x.len + 1, 0);
    const target = this.cfg.oplogMaxBytes * 0.75;
    let drop = 0;
    while (drop < all.length && (all[drop].at < cut || (this.opBytes > this.cfg.oplogMaxBytes && bytes > target))) { bytes -= all[drop].len + 1; drop++; }
    if (!drop && this.opBytes <= bytes + (1 << 20)) return; // 깨진 줄이 많으면 다시 씀
    const keep = all.slice(drop), f = this.p('oplog.jsonl'), tmp = this.p('oplog.tmp');
    try {
      const src = openSync(f, 'r'), dst = openSync(tmp, 'w', 0o600);
      let pos = 0;
      try {
        for (const x of keep) {
          const buf = Buffer.alloc(x.len + 1);
          readSync(src, buf, 0, x.len + 1, x.pos);
          writeSync(dst, buf);
          x.pos = pos; pos += x.len + 1;
        }
        fsyncSync(dst);
      } finally { closeSync(src); closeSync(dst); }
      renameSync(tmp, f); fsyncDir(this.dir);
      this.idx = new Map(); for (const x of keep) this.addIdx(x);
      this.opBytes = pos;
    } catch (err) { this.log('oplog 줄이기 실패: ' + (err.code || err.message)); }
  }

  readOps(list) {
    const out = [];
    let fd;
    try {
      fd = openSync(this.p('oplog.jsonl'), 'r');
      for (const x of list) {
        const buf = Buffer.alloc(x.len);
        readSync(fd, buf, 0, x.len, x.pos);
        const o = JSON.parse(buf.toString('utf8'));
        if (o.rev !== x.rev || o.k !== x.k) return null;
        out.push(o);
      }
      return out;
    } catch { return null; } finally { if (fd != null) closeSync(fd); }
  }

  // ── 받아 가기: since 뒤에 바뀐 키 (rev 순) · 바뀐 줄이 다 남아 있으면 ops 로, 아니면 full
  //  받는 쪽은 rows 를 적용하기 전에 자기 그 키 rev === item.base 를 확인 (다르면 full=k 로 다시 받음)
  //  upto: 이 rev 까지의 키는 모두 최신값이 들어 있음 · more: 더 받을 것 있음
  //  keys: 이 기록만 (🔁 v227 검사: 넘겨받을 때 보유·설정을 먼저) · 그때 upto 는 쓰지 않음
  pull({ since = 0, max = this.cfg.pullPageBytes, full = [], partBytes = this.cfg.pullPageBytes, keys = null } = {}) {
    since = Math.max(0, Math.floor(+since || 0));
    const force = new Set(full || []), only = Array.isArray(keys) && keys.length ? new Set(keys) : null;
    const list = Object.entries(this.meta.keys).filter(([k, v]) => (!only || only.has(k)) && (v.rev > since || force.has(k))).sort((a, b) => a[1].rev - b[1].rev);
    const items = [];
    let bytes = 0, upto = since, more = false;
    for (const [k, v] of list) {
      if (items.length && bytes >= max) { more = true; break; }
      let add = null;
      if (v.del) add = [{ k, e: v.e, s: v.s, kind: 'del', rev: v.rev }];
      else {
        if (!force.has(k) && v.rev > since) add = this.chain(k, v, since);
        if (!add) {
          const raw = this.get(k);
          if (raw == null) continue;
          add = splitItem({ k, e: v.e, s: v.s, kind: 'full', raw, h: v.h, rev: v.rev }, partBytes);
        }
      }
      for (const x of add) { items.push(x); bytes += x.raw ? x.raw.length : jsonBytes(x.ops || 0); }
      upto = Math.max(upto, v.rev);
    }
    if (!more && !only) upto = Math.max(upto, this.meta.head);
    return { rev: this.meta.head, upto: only ? since : upto, more, items, gen: this.gen };
  }
  chain(k, v, since) {
    const a = (this.idx.get(k) || []).filter(x => x.rev > since);
    if (!a.length || a.some(x => x.kind !== 'rows') || a.at(-1).rev !== v.rev) return null;
    for (let j = 1; j < a.length; j++) if (a[j].base !== a[j - 1].rev) return null;
    if (!(a[0].base <= since)) return null;
    const ops = this.readOps(a);
    if (!ops) return null;
    const bytes = ops.reduce((s, o) => s + jsonBytes(o.ops), 0);
    if (bytes > (v.size || 0)) return null; // full 이 더 작으면 full
    return ops.map(o => ({ k, e: o.e, s: o.s, kind: 'rows', base: o.base, ops: o.ops, h: o.h, rev: o.rev }));
  }
}

// 📒 v228.191 다시 깔 때 설치 파일이 남긴 주식팀 장부 (stock-keep.json: 국내 3칸·미국 실전) → 새 사본에 넣음 · 사본에 이미 있으면 사본 것 그대로
//  넣기가 디스크에 확정된 뒤에만 파일을 지움 · 못 읽으면 지우지 않음 → { n: 넣은 수, err }
export const KEEP_FILE = 'stock-keep.json', KEEP_KEYS = Object.freeze(['stockLive', 'stockKr']);
export function keepLoad(lib, mirror) {
  const f = path.join(lib, KEEP_FILE);
  try {
    if (!existsSync(f)) return { n: 0, err: '' };
    const d = JSON.parse(readFileSync(f, 'utf8'))?.data;
    const items = KEEP_KEYS.filter(k => typeof d?.[k] === 'string' && mirror.get(k) == null).map(k => ({ k, raw: d[k] }));
    for (const x of items) { const o = JSON.parse(x.raw); if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('모양 이상'); }
    if (items.length) mirror.store(items);
    if (items.some(x => mirror.get(x.k) == null)) throw new Error('사본에 안 들어감');
    unlinkSync(f);
    return { n: items.length, err: '' };
  } catch (e) { return { n: 0, err: String(e?.code || e?.message || e).slice(0, 60) }; }
}
