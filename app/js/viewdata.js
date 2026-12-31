// ☁️ v228.6 '모든 내용을 폰에도': 서버 모드에서 폰 화면(사무실 카드 · 기록 탭 · 현황판 · 직원 성적 · AI 비용 · 결산 · 합의 · 차트 표시 …)이
//  이 폰의 낡은 기록 대신 서버 앱의 기록을 보여 줌 (보기만 · 메모리만 · 이 폰 저장소에는 절대 안 씀)
//  · 무엇을: 폰 화면이 실제로 읽은 기록 이름(store.onViewRead)만 · 서버 허용 목록(viewOk)에 있고 바뀐 것(지문 tag)만
//  · 어떻게 (지금 서버 그대로): POST /srv/cmd {cmd:'ackAudit', arg:{m:'KRW-ZZVD…'}} (cid 없음) → 서버 앱이 HTTP 답의 run 칸으로 돌려줌
//     스트림·링·SnapKeep·디스크 사본을 안 거침 (물은 폰만 받음) · 'KRW-ZZVD…' 코인은 빗썸에 없음 → 잔고 대조 상태는 그대로
//  · 다시 깐 서버(GET /srv/data)가 있으면 그쪽을 먼저 (없으면 404 old → 위 길)
//  · 키(빗썸·Claude·텔레그램·서버 비밀번호·fenceTok)·설정·보유 상태·근무는 절대 안 보냄 (양쪽에서 거름 · 키 값이 섞인 기록은 통째로 안 보냄)
//  · 이 데이터로는 주문·AI 를 절대 안 함 (보기만 폰은 엔진·AI 가 막혀 있음 · 받은 값은 store 의 화면용 칸에만)
import { fnv2, classify, validKey } from './synccore.js';
import { SKIP } from './backup.js';
import { b64u, encode, joinItem, secretVals, leakIn } from './migrate.js';

export const VD = Object.freeze({
  partGz: 30000, // 길(터널) 조각: gzip 30KB (base64 약 40KB)
  routePart: 48000, // 새 서버 길 조각 (runner 가 gzip)
  pinMs: 180e3, perKey: 2, cacheMax: 8 * 1024 * 1024, buildGapMs: 20e3, meetDeferMs: 60e3,
  smallRaw: 256 * 1024, arrMax: 1024 * 1024, objMax: 3 * 1024 * 1024, srcMax: 32 * 1024 * 1024, recheckMs: 10 * 60e3,
  wantMs: 180e3, bigEveryMs: 600e3, tabBigMs: 120e3, tradeBigMs: 300e3, pollMs: 60e3, manFreshMs: 15e3,
  pullCap: 1.5 * 1024 * 1024, dayCap: 25 * 1024 * 1024, routeProbeMs: 30 * 60e3, offMs: 10 * 60e3, waitMax: 10e3, tries: 3, reqMs: 16e3, routeMs: 20e3,
});
// 서버 모드 화면용으로도 안 보내는 기록 (보유 상태·근무·설정은 스트림 · /srv/settings 가 · 거래 일지 · 대화는 따로 길이 있음)
export const VD_DENY = Object.freeze(['state', 'run', 'settings', 'journal', 'console', 'lastTick', 'newsCache', 'aicache']);
const DENY = new Set(VD_DENY);
// 🔧 v228.9: 백업엔 안 넣지만(그 기계에서 다시 셈) 화면이 읽는 서버 기록 → 서버 값을 보여 줌 (🌵 가뭄 완화 · 📐 자리 성적 · 🧪 운 거르기 · 키 없음)
export const VD_SHOW = Object.freeze(['buyStr', 'setupStats', 'setupStatsTF', 'robust']);
const SHOW = new Set(VD_SHOW);
export const viewOk = k => validKey(k) && /^[A-Za-z0-9_]+$/.test(k) && classify(k) !== 'deny' && (!SKIP.has(k) || SHOW.has(k)) && !DENY.has(k);
// 폰 저장소 한도로 자르는 기록 (서버 큰 저장소는 더 많이 갖고 있음 · LTE 아낌)
export const VD_TRIM = Object.freeze(['preds', 'meetings', 'sellmeets', 'asks']);
const NEWEST_FIRST = new Set(['chiefLog']);

// ── 지문 6글자 (A-Z0-9 · 빗썸 코인 이름 모양 안에 들어가게)
const B36 = 36 ** 6;
export function tag6(s) {
  const h = fnv2(s), a = parseInt(h.slice(0, 8), 16), b = parseInt(h.slice(8, 16), 16), n = +h.slice(17) || 0;
  return ((((a ^ Math.imul(b, 31)) ^ Math.imul(n, 2654435761)) >>> 0) % B36).toString(36).toUpperCase().padStart(6, '0');
}
// ── 터널 글: 'KRW-' + 'ZZVDM' + mt(6)  |  'KRW-' + 'ZZVDP' + kk(2) + tag(6) + ii(3)   (A-Z0-9 · 20자 이하 · runner MKT 모양)
export const VD_PRE = 'KRW-ZZVD';
const up36 = (n, w) => Math.max(0, Math.floor(+n || 0)).toString(36).toUpperCase().padStart(w, '0');
export const mMan = (mt = '') => `${VD_PRE}M${/^[0-9A-Z]{6}$/.test(mt) ? mt : '000000'}`;
export function mPart(kk, tag, i) {
  if (!(kk >= 0 && kk < 36 ** 2) || !/^[0-9A-Z]{6}$/.test(tag) || !(i >= 0 && i < 36 ** 3)) return null;
  return `${VD_PRE}P${up36(kk, 2)}${tag}${up36(i, 3)}`;
}
export function parseM(m) {
  const s = String(m || '');
  if (!s.startsWith(VD_PRE) || !/^KRW-[A-Z0-9]{1,20}$/.test(s)) return null;
  const r = s.slice(VD_PRE.length);
  if (/^M[0-9A-Z]{6}$/.test(r)) return { op: 'M', mt: r.slice(1) === '000000' ? '' : r.slice(1) };
  if (/^P[0-9A-Z]{11}$/.test(r)) return { op: 'P', kk: parseInt(r.slice(1, 3), 36), tag: r.slice(3, 9), i: parseInt(r.slice(9, 12), 36) };
  return null;
}
export const isVdM = m => typeof m === 'string' && m.startsWith(VD_PRE);

// ── 서버 페이지 쪽 (srvhost.js 가 부름) ───────────────────────────────────
//  S: store.js · engine: 키(cfg)·주문 중인지 · 읽기만 (save·importRaw·remove 안 부름)
const ordersBusy = e => { try { return !!(e?.st?.orderIntents?.length || e?.closing?.size || e?.sellBusy?.size || e?.broker?.busy?.() || e?.buyN > 0); } catch { return true; } };
export const keyVals = cfg => secretVals(cfg).filter(v => !/^[\d.\-]+$/.test(v)); // 채팅 번호처럼 숫자만인 값은 숫자 기록 속에 우연히 있을 수 있어 뺌 (진짜 키만)
export function makeVdHost({ S, ls = globalThis.localStorage, engine = null, now = () => Date.now(), vals = () => keyVals(engine?.cfg), log = () => {}, gz } = {}) {
  const src = new Map(); // k → { ver, at, tag, sz, big }
  const snaps = new Map(); // k → [{ tag, h, parts, n, enc, z, rows, at, bytes }]
  const sec = new Set(), building = new Map(), lastBuild = new Map(), defer = new Map();
  let manCache = null;
  function names() {
    const out = new Set();
    try { for (let i = 0; i < (ls?.length || 0); i++) { const k = ls.key(i); if (typeof k === 'string' && k.startsWith('pt.')) out.add(k.slice(3)); } } catch { /* 그대로 */ }
    for (const k of S?.IDB_KEYS || []) out.add(k);
    return [...out].filter(viewOk).sort();
  }
  function info(k) {
    const ver = S.keyVer?.(k) ?? 0, c = src.get(k), t = now();
    if (c && c.ver === ver && t - c.at < VD.recheckMs) return c;
    let raw = null; try { raw = S.rawOf(k); } catch { raw = null; }
    if (typeof raw !== 'string') { src.delete(k); return null; }
    const sz = raw.length, arr = /^\s*\[/.test(raw);
    const x = { ver, at: t, tag: tag6(raw), sz, big: sz > VD.srcMax || (!arr && sz > VD.objMax) ? 1 : 0 };
    src.set(k, x);
    return x;
  }
  // 화면용 글 (자름) · 키가 섞였으면 null (그 기록은 안 보냄)
  function view(k) {
    const x = info(k); if (!x || x.big) return null;
    let raw = null; try { raw = S.rawOf(k); } catch { raw = null; }
    if (typeof raw !== 'string') return null;
    let out = raw, rows = 0;
    if (/^\s*\[/.test(raw) && (VD_TRIM.includes(k) || raw.length > VD.arrMax)) {
      let a; try { a = JSON.parse(raw); } catch { a = null; }
      if (Array.isArray(a)) {
        const cap = S.LS_CAP?.[k];
        if (k === 'preds' && cap?.bySrc && typeof S.capBySource === 'function') a = S.capBySource(a, cap.bySrc, cap.max);
        else if (cap?.max && a.length > cap.max) a = NEWEST_FIRST.has(k) ? a.slice(0, cap.max) : a.slice(-cap.max);
        let j = JSON.stringify(a);
        const lim = cap?.max ? VD.objMax : VD.arrMax; // 폰 한도로 자른 기록(예측 4550줄 약 1.7MB)은 3MB 까지 · 나머지는 1MB 까지 최신 것
        if (j.length > lim) {
          const nf = NEWEST_FIRST.has(k), keep = []; let n = 2;
          for (let i = 0; i < a.length; i++) { const r = a[nf ? i : a.length - 1 - i], l = JSON.stringify(r ?? null).length + 1; if (n + l > lim) break; n += l; keep.push(r); }
          a = nf ? keep : keep.reverse(); j = JSON.stringify(a);
        }
        out = j; rows = a.length;
      }
    }
    if (leakIn(out, vals() || [])) { if (!sec.has(k)) { sec.add(k); log(`☁️ ${k} 기록에 키 값이 섞여 있어 폰에 안 보냄`); } return null; }
    sec.delete(k);
    return { tag: x.tag, raw: out, rows };
  }
  function man(a = {}) {
    const ks = [], tg = [], sz = [], big = [], se = [];
    for (const k of names()) { const x = info(k); if (!x) continue; ks.push(k); tg.push(x.tag); sz.push(x.sz); big.push(x.big); se.push(sec.has(k) ? 1 : 0); }
    const mt = tag6(ks.map((k, i) => `${k}=${tg[i]}${se[i]}`).join(','));
    manCache = { ks, mt };
    if (a?.mt && a.mt === mt) return { vd: 1, op: 'M', same: 1, mt };
    return { vd: 1, op: 'M', mt, ks, tg, sz, big, sec: se, at: now() };
  }
  const cacheBytes = () => { let n = 0; for (const l of snaps.values()) for (const s of l) n += s.bytes; return n; };
  function keep(k, s) {
    const t = now(), l = (snaps.get(k) || []).filter(o => o.tag !== s.tag && t - o.at < VD.pinMs);
    l.push(s); while (l.length > VD.perKey) l.shift();
    snaps.set(k, l);
    for (;;) { // 다 합쳐 8MB 넘으면 가장 오래된 것부터
      if (cacheBytes() <= VD.cacheMax) break;
      let ok = null, oa = Infinity; for (const [kk, ll] of snaps) for (const o of ll) if (o !== s && o.at < oa) { oa = o.at; ok = [kk, o]; }
      if (!ok) break; const ll = snaps.get(ok[0]).filter(o => o !== ok[1]); if (ll.length) snaps.set(ok[0], ll); else snaps.delete(ok[0]);
    }
  }
  async function build(k) {
    const v = view(k); if (!v) return null;
    const { enc, bytes } = await (gz || encode)(v.raw);
    const parts = []; for (let j = 0; j < bytes.length || j === 0; j += VD.partGz) parts.push(b64u(bytes.subarray(j, j + VD.partGz)));
    const s = { tag: v.tag, h: fnv2(v.raw), parts, n: parts.length, enc, z: bytes.length, rows: v.rows, at: now(), bytes: parts.reduce((a, p) => a + p.length, 0) };
    keep(k, s); lastBuild.set(k, s.at);
    return s;
  }
  const reply = (k, s, i) => ({ vd: 1, op: 'P', k, tag: s.tag, h: s.h, i, n: s.n, enc: s.enc, z: s.z, rows: s.rows, b: s.parts[i] });
  async function part(k, tag, i) {
    if (!viewOk(k)) return { vd: 1, err: 'deny', k };
    if (!(Number.isInteger(i) && i >= 0)) return { vd: 1, err: 'need', k };
    const t = now(), l = (snaps.get(k) || []).filter(o => t - o.at < VD.pinMs);
    const hit = l.find(o => o.tag === tag);
    if (hit) return i < hit.n ? reply(k, hit, i) : { vd: 1, err: 'need', k };
    if (i > 0) return { vd: 1, err: 'need', k };
    if (ordersBusy(engine)) return { vd: 1, wait: 3000, k }; // 주문이 도는 중: 화면용 일은 뒤로
    if (building.has(k)) return { vd: 1, wait: 1500, k };
    const x = info(k); if (!x) return { vd: 1, err: 'gone', k };
    if (x.big) return { vd: 1, err: 'big', k };
    const newest = l.at(-1);
    if (newest && x.sz > VD.smallRaw && t - (lastBuild.get(k) || 0) < VD.buildGapMs) return reply(k, newest, 0); // 큰 기록을 방금 만듦 (20초 안) → 그대로 (회의마다 다시 풀지 않게)
    if (x.sz > VD.arrMax && engine?.busy) { const d0 = defer.get(k) || t; defer.set(k, d0); if (t - d0 < VD.meetDeferMs) return { vd: 1, wait: 3000, k }; } // 회의 중엔 큰 기록 풀기를 잠깐 미룸 (최대 1분)
    defer.delete(k);
    const p = build(k).catch(e => { log(`☁️ ${k} 화면용 기록 만들기 실패: ${String(e?.message || e).slice(0, 60)}`); return null; }).finally(() => building.delete(k));
    building.set(k, p);
    if (x.sz > VD.smallRaw) return { vd: 1, wait: 1500, k }; // 큰 기록: 뒤에서 만들고 곧 다시 물어봄 (페이지를 오래 붙잡지 않음)
    const s = await p;
    if (!s) return { vd: 1, err: sec.has(k) ? 'secret' : 'gone', k };
    return reply(k, s, 0);
  }
  // runner 터널 (ackAudit) 한 번 · 절대 던지지 않음 · 저장·그림 없음
  async function tunnel(m) {
    try {
      const q = parseM(m);
      if (!q) return { ok: true, msg: '', run: { vd: 1, err: 'bad' } };
      if (q.op === 'M') return { ok: true, msg: '', run: man({ mt: q.mt }) };
      const ks = manCache?.ks || names(), k = ks[q.kk];
      if (!k) return { ok: true, msg: '', run: { vd: 1, err: 'man' } };
      return { ok: true, msg: '', run: await part(k, q.tag, q.i) };
    } catch (e) { return { ok: true, msg: '', run: { vd: 1, err: 'fail', m: String(e?.message || e).slice(0, 60) } }; }
  }
  // 새 서버 길 (runner 가 gzip · 키 검사를 한 번 더)
  function raw(a = {}) {
    const k = String(a?.k || '');
    if (!viewOk(k)) return { err: 'deny' };
    const x = info(k); if (!x) return { err: 'gone' };
    if (x.big) return { err: 'big' };
    if (ordersBusy(engine)) return { wait: 3000 };
    const v = view(k); if (!v) return { err: sec.has(k) ? 'secret' : 'gone' };
    return { tag: v.tag, raw: v.raw, rows: v.rows };
  }
  return { man, part, tunnel, raw, view, info, names, get snaps() { return snaps; }, get sec() { return sec; } };
}

// ── 폰 쪽 (viewer.js 가 부름) ─────────────────────────────────────────────
//  link: srvlink (get · vdPost) · S: store.js (setViewData · onViewRead) · du: datause ('d' 기록)
export const VD_MSG = Object.freeze({ fail: '서버 기록을 못 받아 이 폰 기록을 보여 줘요', old: '서버 앱이 예전 버전이라 이 폰 기록을 보여 줘요', cap: '오늘 기록 받기 한도를 넘어 🔄 로만 받아요 (⚙ 기록 받기 한도)', local: '(이 폰 기록)' });
export function makeViewData({ link, S, du = null, now = () => Date.now(), setT = setTimeout, clrT = clearTimeout, setI = setInterval, clrI = clearInterval, hidden = () => !!globalThis.document?.hidden, isOn = () => true, renderSoon = () => {}, wait = ms => new Promise(r => setTimeout(r, ms)), log = () => {}, capMB = () => null } = {}) {
  const have = new Map(), want = new Map();
  const D = { on: false, gen: 0, busy: false, route: 'unk', routeAt: 0, offUntil: 0, mt: '', man: null, manAt: 0, okAt: 0, err: '', timer: null, poll: null, again: '', bytes: 0, lastWhy: '' };
  // 📶 v228.50 하루 받기 한도 (⚙ vdCap · MB · 0 = 무제한 · 없으면 예전 25MB)
  const dayCapB = () => { let v = null; try { v = capMB(); } catch { v = null; } if (v == null || v === '') return VD.dayCap; v = Number(v); return v === 0 ? Infinity : Number.isFinite(v) && v > 0 ? v * 1024 * 1024 : VD.dayCap; };
  const dayBytes = () => { try { return +du?.get?.()?.today?.d || 0; } catch { return 0; } };
  const alive = g => D.on && g === D.gen && isOn();
  const runOf = r => { const j = r?.j; return j && typeof j === 'object' && j.run && typeof j.run === 'object' && j.run.vd ? j.run : null; };
  async function tunnelCall(m) {
    const r = await link.vdPost(m);
    const run = runOf(r);
    if (!run) {
      const j = r?.j && typeof r.j === 'object' ? r.j : null;
      // 예전 서버 앱: ok:true '확인했어요' 만 답함 (run 없음) → 10분 쉼
      if (j && j.ok === true && !('run' in j)) { D.route = 'off'; D.offUntil = now() + VD.offMs; D.err = VD_MSG.old; throw Object.assign(new Error('old'), { soft: true }); }
      // 🔧 v228.8: ok:false (앱 다시 읽는 중·메모리 정리·400 등 busy) 는 잠깐 못 답한 것 → 다음 받기 때 다시 (예전 버전 아님 · 쉬지 않음)
      throw Object.assign(new Error(String(j?.why || j?.msg || 'busy').slice(0, 40)), { soft: true });
    }
    return run;
  }
  async function getMan() {
    if (D.route === 'off' && now() < D.offUntil) throw Object.assign(new Error('off'), { soft: true });
    if (D.route === 'off') D.route = 'unk';
    if (D.route === 'unk' || (D.route === 'tunnel' && now() - D.routeAt > VD.routeProbeMs)) {
      let r = null; try { r = await link.get(`data?m=1&t=${encodeURIComponent(D.mt)}`, VD.routeMs, { kind: 'd' }); } catch { r = null; }
      if (r?.j?.ok && r.j.vd) { D.route = 'data'; return r.j; }
      if (r && (r.status === 404 || r.j?.why === 'old')) { D.route = 'tunnel'; D.routeAt = now(); }
      else if (!r) throw new Error('net');
      else if (r.j && typeof r.j === 'object' && r.j.ok === false) { D.route = 'data'; throw new Error(String(r.j.msg || r.j.why || 'busy')); } // 새 서버인데 앱이 잠깐 못 답함
      else { D.route = 'tunnel'; D.routeAt = now(); } // 모르는 답 (전달 서버가 다른 글을 줌) → 터널
    }
    if (D.route === 'data') {
      const r = await link.get(`data?m=1&t=${encodeURIComponent(D.mt)}`, VD.routeMs, { kind: 'd' });
      if (r?.j?.ok && r.j.vd) return r.j;
      if (r?.status === 404 || r?.j?.why === 'old') { D.route = 'tunnel'; D.routeAt = now(); }
      else throw new Error(String(r?.j?.msg || 'busy'));
    }
    return tunnelCall(mMan(D.mt));
  }
  async function getPart(k, kk, tag, i) {
    if (D.route === 'data') {
      const r = await link.get(`data?k=${encodeURIComponent(k)}&h=${encodeURIComponent(tag)}&i=${i}`, VD.routeMs, { kind: 'd' });
      const j = r?.j;
      if (!j || typeof j !== 'object') throw new Error('net');
      if (j.ok === false) return { vd: 1, err: j.why || 'fail', wait: j.why === 'busy' ? 3000 : undefined, k };
      return { vd: 1, ...j };
    }
    const m = mPart(kk, tag, i); if (!m) return { vd: 1, err: 'man', k };
    return tunnelCall(m);
  }
  // 한 기록: 조각 0 … n-1 (조각 0 이 새 tag 를 주면 그걸로) → 합치고 지문 확인 → 화면용 칸에
  async function fetchKey(g, k, kk, tag0) {
    let tag = tag0, restarts = 0;
    for (;;) {
      const parts = []; let n = 1, h = '', enc = '', got = 0, need = false;
      for (let i = 0; i < n; i++) {
        let r = null;
        for (let t = 0, w = 0; ; t++) {
          if (!alive(g)) return { stop: true };
          try { r = await getPart(k, kk, tag, i); } catch (e) { if (e?.soft) throw e; if (t >= VD.tries - 1) throw e; await wait(800 * (t + 1)); continue; }
          if (r?.wait && !r.b && w < 5) { w++; await wait(Math.min(VD.waitMax, +r.wait || 1500)); t--; continue; }
          break;
        }
        if (!alive(g)) return { stop: true };
        if (r?.k && r.k !== k) return { man: true }; // 서버 목록이 바뀜 → 목록부터 다시
        if (r?.err === 'need') { need = true; break; }
        if (r?.err || typeof r?.b !== 'string') return { err: r?.err || (r?.wait ? 'wait' : 'bad') };
        if (i === 0) { tag = String(r.tag || tag); n = Math.max(1, Math.min(2000, +r.n || 1)); h = r.h; enc = r.enc; }
        else if (r.tag !== tag || +r.n !== n || r.h !== h) { need = true; break; }
        parts.push({ k, i, n, h, enc, b: r.b }); got += r.b.length;
      }
      if (!need) {
        const raw = await joinItem(parts);
        let okJ = false; if (raw != null) { try { JSON.parse(raw); okJ = true; } catch { okJ = false; } }
        if (okJ && alive(g)) { S.setViewData(k, raw); have.set(k, { tag, h, at: now(), z: got }); return { ok: true, bytes: got }; }
        if (!alive(g)) return { stop: true };
      }
      if (++restarts > 1) return { err: 'bad' };
      tag = tag0;
    }
  }
  const isBig = sz => +sz > VD.smallRaw;
  function bigDue(k, why) {
    const h = have.get(k); if (!h) return true;
    const age = now() - h.at;
    if (why === 'manual') return true;
    if (age >= VD.bigEveryMs) return true;
    if (why === 'tab' && age >= VD.tabBigMs) return true;
    if (why === 'trade' && age >= VD.tradeBigMs) return true;
    return false;
  }
  async function pull(why = 'poll') {
    if (!D.on || D.busy || !isOn()) return { skip: 'busy' };
    if (hidden() && why !== 'manual') return { skip: 'hidden' };
    if (why !== 'manual' && dayBytes() > dayCapB()) { D.err = VD_MSG.cap; return { skip: 'cap' }; }
    D.busy = true; D.lastWhy = why;
    const g = D.gen; let bytes = 0, n = 0, again = false;
    try {
      let m = null;
      for (let t = 0; ; t++) { // 목록: 끊기면 세 번까지
        try { m = await getMan(); break; } catch (e) { if (e?.soft || t >= VD.tries - 1 || !alive(g)) throw e; await wait(800 * (t + 1)); }
      }
      if (!alive(g)) return { stop: true };
      D.manAt = now();
      if (m.same && D.man) m = D.man; else if (m.same) { D.mt = ''; m = await getMan(); }
      if (!Array.isArray(m.ks)) throw new Error('bad');
      D.man = m; D.mt = String(m.mt || '');
      const t = now(), list = [];
      m.ks.forEach((k, kk) => {
        if (m.sec?.[kk] || m.big?.[kk] || !viewOk(k)) return;
        if (!(want.get(k) >= t - VD.wantMs)) return;
        if (have.get(k)?.tag === m.tg[kk]) return;
        if (isBig(m.sz?.[kk]) && !bigDue(k, why)) return;
        list.push({ k, kk, tag: m.tg[kk], sz: +m.sz?.[kk] || 0 });
      });
      list.sort((a, b) => (isBig(a.sz) - isBig(b.sz)) || a.sz - b.sz);
      for (const x of list) {
        if (bytes > 0 && bytes >= VD.pullCap) { again = true; break; }
        const r = await fetchKey(g, x.k, x.kk, x.tag);
        if (r.stop) return { stop: true };
        if (r.man) { D.mt = ''; again = true; break; }
        if (r.ok) { n++; bytes += r.bytes; renderSoon(); }
      }
      D.okAt = now(); D.err = ''; D.bytes += bytes;
      return { ok: true, n, bytes };
    } catch (e) {
      if (!e?.soft) D.err = VD_MSG.fail;
      return { err: String(e?.message || e) };
    } finally {
      D.busy = false;
      if (again && alive(g)) kick('poll', 2000);
    }
  }
  function kick(why = 'poll', ms = 0) {
    if (!D.on) return;
    if (why === 'tab' && now() - D.manAt < VD.manFreshMs) return;
    if (D.timer) { if (why === 'manual' || why === 'trade' || why === 'tab') { clrT(D.timer); D.timer = null; } else return; }
    D.timer = setT(() => { D.timer = null; pull(why).catch(() => {}); }, ms);
  }
  const api = {
    start() {
      if (D.on) return; D.on = true; D.gen++; D.err = '';
      S.onViewRead?.(k => { want.set(k, now()); });
      try { D.poll = setI(() => { if (D.on && !hidden()) kick('poll'); }, VD.pollMs); } catch { D.poll = null; }
    },
    stop() {
      D.on = false; D.gen++;
      if (D.timer) { try { clrT(D.timer); } catch { /* 시험 */ } D.timer = null; }
      if (D.poll) { try { clrI(D.poll); } catch { /* 시험 */ } D.poll = null; }
      S.onViewRead?.(null);
      have.clear(); want.clear(); D.man = null; D.mt = ''; D.busy = false; D.okAt = 0; D.err = '';
    },
    kick, pull,
    want: k => want.set(k, now()),
    status() { return { on: D.on, n: have.size, okAt: D.okAt, err: D.err, route: D.route, day: dayBytes(), busy: D.busy }; },
    // '☁️ 서버 기록 보기 · 12개 · 1분 전 · 📶 기록 오늘 1.2MB'
    line() {
      if (!D.on) return '';
      const s = api.status(), ago = s.okAt ? Math.max(0, Math.round((now() - s.okAt) / 60e3)) : null;
      const mb = (s.day * 1.08 / 1048576).toFixed(1);
      return `☁️ 서버 기록 보기 · ${s.n}개${ago == null ? ' · 받는 중' : ` · ${ago ? `${ago}분 전` : '방금'}`} · 📶 기록 오늘 ${mb}MB${s.err ? ` · ${s.err}` : ''}`;
    },
    has: k => have.has(k),
    get D() { return D; }, get have() { return have; }, get wantMap() { return want; },
  };
  return api;
}
