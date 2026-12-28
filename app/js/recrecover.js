// 🧾 v228.x 잃은 기록 찾기 · 서버 기록 안 잃게
//  사고 (12-28): 서버 모드 끄기에서 '그만 기다리기' → 서버 거래 기록을 안 받은 채 다시 켜기 → 켜기가 서버 일지를 폰 일지로 덮음 (12-26·12-27·아침 거래가 사라짐)
//  · 찾기: 남은 사본(자동 백업 ptbak · 켜기 전 사본 · 설치 전 보관 · 서버에서 받은 사본)마다 '지금 기록에 없는 줄' 수만 셈 (줄은 안 보냄)
//  · 합치기: 거래 일지·교훈·회의 결과는 없는 줄만 덧붙임 (줄 이름 rowId · 몇 번 눌러도 한 번만) · 시간 순서로 끼움 · rec '복구' 표시
//    AI 비용(aicost)은 없는 날만 · 보유·주문·설정·키·근무(state·settings·run·orderIntents)는 절대 안 건드림 · 키 값이 섞인 줄은 버림
//  · 서버 페이지는 ackAudit 터널 'KRW-ZZRC…' 로 (자동 백업 ZZBK · 화면용 ZZVD 와 같은 길 · 빗썸에 없는 코인 이름)
import { rowId, rowAt, leakIn, b64u, encode, joinItem } from './migrate.js';
import { fnv2 } from './synccore.js';
import { tag6 } from './viewdata.js';

export const REC_KEYS = Object.freeze(['journal', 'lessons', 'outcomes']);
export const REC_TAG = '복구';
export const RC = Object.freeze({ part: 30000, maxParts: 200, maxRows: 3000, sliceMs: 6000, waitMs: 2500, waits: 30, tries: 3 });
export const RC_MSG = Object.freeze({
  none: '잃은 기록이 없어요 (남은 사본이 모두 지금 기록에 들어 있어요)',
  busy: '주문·회의 중이에요 · 끝난 뒤 다시 눌러 주세요',
  old: '서버 앱이 예전 버전이에요 (서버 사본은 앱 새 버전 뒤 찾아요 · 이 폰 사본만 봤어요)',
  ask1: n => `빠진 기록 ${n}건을 합칠까요? (없는 줄만 덧붙여요 · 보유·주문·설정·키는 그대로)`,
  ask2: '한 번 더 확인: 합친 줄은 🧾 복구 표시가 붙고 다시 눌러도 두 번 안 들어가요. 합칠까요?',
  pend: '🧾 서버 거래 기록을 아직 못 받았어요 · 서버가 답하면 저절로 다시 받아요 (⚙ 🧾 잃은 기록 찾기)',
  pendOn: '서버 기록을 아직 못 받았어요 · 켜면 서버가 합쳐 둬요',
  stale: '🧾 서버 모드를 끌 때 서버 거래 기록을 못 받았을 수 있어요 · ⚙ 🧾 잃은 기록 찾기',
});
export const SRC_KO = Object.freeze({ day: '매일 사본', upd: '새 버전 전', ver: '새 버전 뒤', rst: '되돌리기 전', srv: '서버에서 받음', sy: '정리 전', imp: '켜기 전', old: '설치 전 보관', pre: '켜기 전 (서버 디스크)' });

const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const kstD = ms => (Number.isFinite(+ms) && +ms > 0 ? new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
export function arrOf(v) { if (Array.isArray(v)) return v; if (typeof v !== 'string') return []; try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch { return []; } }
export function objOf(v) { if (plain(v)) return v; if (typeof v !== 'string') return {}; try { const o = JSON.parse(v); return plain(o) ? o : {}; } catch { return {}; } }
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// 사본 안의 줄 중 지금 기록(cur)에 없는 것 (키 값이 섞인 줄은 뺌)
export function missingRows(k, cur, rows, vals = []) {
  const have = new Set(arrOf(cur).map(r => rowId(k, r)));
  const out = [];
  for (const r of arrOf(rows)) {
    if (!plain(r)) continue;
    const id = rowId(k, r);
    if (!id || have.has(id) || leakIn(JSON.stringify(r), vals)) continue;
    have.add(id); out.push(r);
  }
  return out;
}
// 없는 줄만 덧붙여 시간 순서로 (몇 번 해도 같음) → { rows, add }
export function mergeRows(k, cur, inc, { src = '', vals = [], max = 0, tag = REC_TAG } = {}) {
  const base = arrOf(cur), miss = missingRows(k, base, inc, vals);
  if (!miss.length) return { rows: base, add: 0 };
  const add = miss.map(r => ({ ...r, rec: tag, ...(src ? { recSrc: String(src).slice(0, 24) } : {}) }));
  let rows = [...base, ...add];
  if (rows.every(r => rowAt(r) > 0)) rows = rows.map((r, i) => [r, i]).sort((a, b) => rowAt(a[0]) - rowAt(b[0]) || a[1] - b[1]).map(x => x[0]); // 같은 시각은 원래 순서
  if (max > 0 && rows.length > max) rows = rows.slice(rows.length - max);
  return { rows, add: add.length };
}
// AI 비용: 없는 날만 (있는 날은 그대로 · 더하지 않음)
export function mergeCost(cur, inc) {
  const a = objOf(cur), b = objOf(inc), out = { ...a }; let add = 0;
  for (const [d, v] of Object.entries(b)) if (DAY_RE.test(d) && !(d in out) && plain(v)) { out[d] = v; add++; }
  return { obj: out, add };
}

// 사본 한 개 요약 (줄은 안 보냄) · data: {journal, lessons, outcomes, aicost} (글 또는 배열) · live: 지금 기록
export function summarize({ id, kind, at, data, live, vals = [] }) {
  const j = arrOf(data?.journal), mj = missingRows('journal', live?.journal, j, vals);
  const ts = j.map(rowAt).filter(t => t > 0);
  const days = {};
  for (const r of mj) { const d = kstD(rowAt(r)); if (d) days[d] = (days[d] || 0) + 1; }
  const miss = { journal: mj.length, lessons: missingRows('lessons', live?.lessons, data?.lessons, vals).length, outcomes: missingRows('outcomes', live?.outcomes, data?.outcomes, vals).length, aicost: mergeCost(live?.aicost, data?.aicost).add };
  return { id: String(id), kind: String(kind || ''), at: +at || 0, from: ts.length ? kstD(Math.min(...ts)) : '', to: ts.length ? kstD(Math.max(...ts)) : '', trades: j.length, jrows: j.length, lessons: arrOf(data?.lessons).length, outcomes: arrOf(data?.outcomes).length, missing: miss, miss: miss.journal + miss.lessons + miss.outcomes, days };
}
// 화면 한 줄: '12-27 서버 사본 · 31건 중 빠진 19건 (12-26 7 · 12-27 12)'
export function recRow(s, { where = '' } = {}) {
  const d = s.at ? kstD(s.at).slice(5) : '';
  const dd = Object.entries(s.days || {}).sort().map(([k, n]) => `${k.slice(5)} ${n}`).join(' · ');
  const more = [s.missing?.lessons ? `교훈 ${s.missing.lessons}` : '', s.missing?.outcomes ? `결과 ${s.missing.outcomes}` : '', s.missing?.aicost ? `AI 비용 ${s.missing.aicost}일` : ''].filter(Boolean).join(' · ');
  return `${d} ${where}${SRC_KO[s.kind] || s.kind} · ${s.jrows}건 중 빠진 ${s.missing?.journal || 0}건${dd ? ` (${dd})` : ''}${more ? ` · ${more}` : ''}`;
}

// ── 기록 읽기·쓰기 (화면용 서버 기록(view overlay)을 거치지 않고 이 기기 기록 그대로 · 보기만 폰에서도)
export function liveOf(S) {
  const raw = k => { try { return S.rawOf(k); } catch { return null; } };
  return { journal: arrOf(raw('journal')), lessons: arrOf(raw('lessons')), outcomes: arrOf(raw('outcomes')), aicost: objOf(raw('aicost')) };
}
const capOf = (S, k) => { const p = S?.RETENTION?.[k]; return p && p.kind === 'count' && +p.max > 0 ? +p.max : 0; };
// 사본 data → 이 기기 기록에 합침 → { n: {k: 수}, total, leak }
export function mergeInto(S, data, { src = '', vals = [] } = {}) {
  const n = {}; let total = 0;
  for (const k of REC_KEYS) {
    const inc = arrOf(data?.[k]); if (!inc.length) { n[k] = 0; continue; }
    const cur = arrOf(S.rawOf(k));
    const r = mergeRows(k, cur, inc, { src, vals, max: capOf(S, k) });
    if (r.add) { const raw = JSON.stringify(r.rows); if (leakIn(raw, vals)) { n[k] = 0; continue; } S.importRaw(k, raw); }
    n[k] = r.add; total += r.add;
  }
  if (data && data.aicost != null) {
    const c = mergeCost(S.rawOf('aicost'), data.aicost);
    if (c.add) { const raw = JSON.stringify(c.obj); if (!leakIn(raw, vals)) { S.importRaw('aicost', raw); n.aicost = c.add; } }
  }
  return { n, total };
}
// 자동 백업 사본 obj(backup.js 모양 {data:{k: 글}}) → 기록 4종만
export const dataOfBak = obj => (obj && plain(obj.data) ? { journal: obj.data.journal, lessons: obj.data.lessons, outcomes: obj.data.outcomes, aicost: obj.data.aicost } : null);
// 복구 표시가 붙은 줄만 (서버가 합친 것 → 폰도 받음)
export const recOnly = rows => arrOf(rows).filter(r => plain(r) && r.rec);

// ── 터널 이름 (A-Z0-9 · 'KRW-' + 20자 안)
export const RC_PRE = 'KRW-ZZRC';
export const isRcM = m => typeof m === 'string' && m.startsWith(RC_PRE) && /^KRW-[A-Z0-9]{1,20}$/.test(m);
const KL = { J: 'journal', L: 'lessons', O: 'outcomes' };
export const mFind = () => `${RC_PRE}F`;
export const mMerge = id => (/^[0-9A-Z]{6}$/.test(String(id)) ? `${RC_PRE}M${id}` : null);
export function mRows(k, i) { const c = Object.keys(KL).find(x => KL[x] === k); if (!c || !(Number.isInteger(i) && i >= 0 && i < 36 ** 3)) return null; return `${RC_PRE}R${c}${i.toString(36).toUpperCase().padStart(3, '0')}`; }
export function parseRc(m) {
  if (!isRcM(m)) return null;
  const r = m.slice(RC_PRE.length);
  if (r === 'F') return { op: 'F' };
  if (/^M[0-9A-Z]{6}$/.test(r)) return { op: 'M', id: r.slice(1) };
  if (/^R[JLO][0-9A-Z]{3}$/.test(r)) return { op: 'R', k: KL[r[1]], i: parseInt(r.slice(2), 36) };
  return null;
}
// 서버 디스크 사본(설치 전 보관 · 켜기 전) → 페이지 (runner 가 줌) · 모양 검사
export function oldIn(list) {
  const out = [];
  for (const o of Array.isArray(list) ? list : []) {
    if (!plain(o) || !plain(o.data)) continue;
    const kind = o.kind === 'pre' ? 'pre' : 'old', at = +o.at || 0, name = String(o.name || '').slice(0, 80);
    if (!(at > 0)) continue;
    out.push({ id: tag6(`${kind}:${name}:${at}`), kind, at, name, data: { journal: o.data.journal ?? null, lessons: o.data.lessons ?? null, outcomes: o.data.outcomes ?? null, aicost: o.data.aicost ?? null } });
  }
  return out.slice(0, 40);
}

// ── 서버 페이지: 찾기·합치기 (bak: autobak 실행기 · idle(): 주문·회의 없음 · vals(): 서버 키 값)
export function makeRecHost({ S, bak = () => null, idle = () => true, vals = () => [], now = () => Date.now(), log = () => {}, gz } = {}) {
  const old = new Map();
  let scan = null, last = null, lastAt = 0, oldAt = 0, oldT = null;
  // 서버 디스크 보관본은 크다 (수십 MB) → 20분 안 쓰면 비움 (runner 가 찾기 때 다시 넣음 · oldFresh)
  const OLD_TTL = 20 * 60e3;
  const oldFresh = () => { if (old.size && now() - oldAt > OLD_TTL) { old.clear(); last = null; } return now() - oldAt <= OLD_TTL; };
  const rowsCache = new Map();
  const R = run => ({ ok: true, msg: '', run: { rc: 1, ...run } });
  async function sources() {
    const out = [];
    const b = bak();
    if (b) { try { await b.load(); for (const m of b.status().list) out.push({ id: m.id, kind: m.kind, at: m.at, get: async () => dataOfBak(await b.getObj(m.id)) }); } catch { /* 자동 백업 없음 */ } }
    oldFresh(); if (old.size) oldAt = now();
    for (const o of old.values()) out.push({ id: o.id, kind: o.kind, at: o.at, get: async () => o.data });
    return out;
  }
  async function find() {
    const live = liveOf(S), v = vals(), list = [];
    for (const s of await sources()) {
      let data = null; try { data = await s.get(); } catch { data = null; }
      if (!data) continue;
      list.push(summarize({ id: s.id, kind: s.kind, at: s.at, data, live, vals: v }));
      await new Promise(r => setTimeout(r, 0)); // 주문 감시를 오래 안 막게
    }
    list.sort((a, b) => b.at - a.at);
    return list;
  }
  async function merge(id) {
    if (!idle()) return { wait: RC.waitMs };
    const s = (await sources()).find(x => x.id === id);
    if (!s) return { err: 'gone', id };
    const data = await s.get(); if (!data) return { err: 'gone', id };
    if (!idle()) return { wait: RC.waitMs };
    const r = mergeInto(S, data, { src: `${s.kind}:${kstD(s.at).slice(5)}`, vals: vals() });
    rowsCache.clear(); last = null;
    if (r.total || r.n.aicost) log(`🧾 잃은 기록 합침: ${SRC_KO[s.kind] || s.kind} ${kstD(s.at).slice(5)} · 거래 ${r.n.journal || 0} · 교훈 ${r.n.lessons || 0} · 결과 ${r.n.outcomes || 0}${r.n.aicost ? ` · AI 비용 ${r.n.aicost}일` : ''}`);
    return { op: 'M', id, n: r.n, total: r.total };
  }
  async function rowsPart(k, i) {
    let c = rowsCache.get(k);
    if (!c || now() - c.at > 60e3) {
      const raw = JSON.stringify(recOnly(S.rawOf(k)).slice(-RC.maxRows));
      if (leakIn(raw, vals())) return { err: 'secret' };
      const { enc, bytes } = await (gz || encode)(raw);
      c = { at: now(), h: fnv2(raw), enc, bytes, n: Math.max(1, Math.ceil(bytes.length / RC.part)) };
      rowsCache.set(k, c);
    }
    if (i >= c.n || c.n > RC.maxParts) return { err: 'need' };
    return { op: 'R', k, i, n: c.n, h: c.h, enc: c.enc, b: b64u(c.bytes.subarray(i * RC.part, (i + 1) * RC.part)) };
  }
  async function tunnel(m) {
    try {
      const q = parseRc(m); if (!q) return R({ err: 'bad' });
      if (q.op === 'F') {
        if (last && now() - lastAt < 30e3 && !scan) return R({ op: 'F', list: last, at: lastAt });
        if (!scan) scan = find().then(l => { last = l; lastAt = now(); return l; }).finally(() => { scan = null; });
        const l = await Promise.race([scan, new Promise(r => setTimeout(() => r(null), RC.sliceMs))]);
        return l ? R({ op: 'F', list: l, at: lastAt }) : R({ wait: RC.waitMs });
      }
      if (q.op === 'M') return R(await merge(q.id));
      if (q.op === 'R') return R(await rowsPart(q.k, q.i));
      return R({ err: 'bad' });
    } catch (e) { return R({ err: 'fail', m: String(e?.message || e).slice(0, 60) }); }
  }
  function setOld(list) { old.clear(); for (const o of oldIn(list)) old.set(o.id, o); last = null; oldAt = now(); try { clearTimeout(oldT); if (old.size) { oldT = setTimeout(() => { old.clear(); last = null; }, OLD_TTL + 5e3); oldT?.unref?.(); } } catch { /* 다음 찾기에서 비움 */ } return { ok: true, n: old.size }; }
  return { tunnel, find, merge, setOld, sources, oldFresh, get old() { return old; } };
}

// ── 폰: 서버 터널 부르기 (link.vdPost) · wait 이면 기다렸다 다시
export async function rcCall(link, m, { wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  for (let t = 0, w = 0; ; t++) {
    let r = null; try { r = await link.vdPost(m); } catch (e) { if (t >= RC.tries - 1) throw e; await wait(800 * (t + 1)); continue; }
    const j = r?.j, run = j && plain(j.run) && j.run.rc ? j.run : null;
    if (!run) { if (j && j.ok === true && !('run' in j)) throw Object.assign(new Error('old'), { old: true }); if (j?.run && !j.run.rc) throw Object.assign(new Error('old'), { old: true }); if (t >= RC.tries - 1) throw new Error(String(j?.why || j?.msg || 'busy').slice(0, 40)); await wait(800 * (t + 1)); continue; }
    if (run.wait && w < RC.waits) { w++; t--; await wait(Math.min(10e3, +run.wait || 1500)); continue; }
    if (run.wait) throw new Error('busy');
    return run;
  }
}
// 서버가 복구 표시한 줄 받기 (k 마다 조각) → 배열
export async function pullRecRows(link, k, opt = {}) {
  const parts = []; let n = 1, h = '', enc = '';
  for (let i = 0; i < n; i++) {
    const m = mRows(k, i); if (!m) throw new Error('bad');
    const r = await rcCall(link, m, opt);
    if (r.err || typeof r.b !== 'string') throw new Error(String(r.err || 'bad'));
    if (i === 0) { n = Math.max(1, Math.min(RC.maxParts, +r.n || 1)); h = r.h; enc = r.enc; } else if (+r.n !== n || r.h !== h || r.enc !== enc) throw new Error('bad');
    parts.push({ k, i, n, h, enc, b: r.b });
  }
  const raw = await joinItem(parts); if (raw == null) throw new Error('bad');
  return arrOf(raw);
}

// ── 폰 이 기기 사본 (자동 백업 ptbak 의 모든 사본 · 서버에서 받은 것 포함) 찾기 · 합치기
export async function findLocal({ S, ab, vals = [] }) {
  if (!ab) return [];
  await ab.load();
  const live = liveOf(S), out = [];
  for (const m of ab.status().list) {
    let data = null; try { data = dataOfBak(await ab.getObj(m.id)); } catch { data = null; }
    if (!data) continue;
    out.push({ ...summarize({ id: m.id, kind: m.kind, at: m.at, data, live, vals }), local: true });
  }
  return out.sort((a, b) => b.at - a.at);
}
export async function mergeLocal({ S, ab, id, vals = [] }) {
  const m = ab?.status().list.find(x => x.id === id); if (!m) return null;
  const data = dataOfBak(await ab.getObj(id)); if (!data) return null;
  return mergeInto(S, data, { src: `${m.kind}:${kstD(m.at).slice(5)}`, vals });
}
// pt.srvDay (서버 오늘 장부 · 받은 것) 와 맞춰 보기: '서버 장부 12-28 매수 9 · 기록 7'
export function dayCheck(srvDay, journal) {
  if (!plain(srvDay) || !DAY_RE.test(String(srvDay.d || ''))) return null;
  const n = arrOf(journal).filter(r => kstD(rowAt(r)) === srvDay.d).length;
  return { d: srvDay.d, t: Math.max(0, +srvDay.t || 0), real: Math.round(+srvDay.real || 0), have: n };
}

// ── 켜기 (서버 adopt): 서버가 가진 기록 줄은 지우지 않고 받은 줄과 합침 · 지문은 받은 글 그대로 (runner commitOn 이 확인)
//  → { raw: 넣을 글, keep: 서버에만 있던 줄 수 }
export function adoptMerge(k, curRaw, incRaw, { vals = [] } = {}) {
  if (k === 'aicost') { const c = mergeCost(objOf(incRaw), objOf(curRaw)); return { raw: c.add ? JSON.stringify(c.obj) : incRaw, keep: c.add }; }
  if (!REC_KEYS.includes(k)) return { raw: incRaw, keep: 0 };
  let inc; try { inc = JSON.parse(incRaw); } catch { return { raw: incRaw, keep: 0 }; }
  if (!Array.isArray(inc)) return { raw: incRaw, keep: 0 };
  const r = mergeRows(k, inc, arrOf(curRaw), { src: '켜기', vals });
  return r.add ? { raw: JSON.stringify(r.rows), keep: r.add } : { raw: incRaw, keep: 0 };
}
