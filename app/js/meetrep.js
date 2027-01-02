// 📑 v228.196 회의 리포트 저장 · 코드 자습 (대표님 결정 '리포트 2번 ㄱ' + '바로 실전 투입' · AI 0원)
//  저장: 회의가 끝날 때마다 분석 · 토론 · 리스크 심사 · 최종 승인 · 그때 본 교훈을 한 줄로 (meetRep · 큰 저장소 300번 · 폰 저장소 12번)
//        70분 뒤 결과(규칙대로 팔았으면 xr · 비용 뺌)를 채점 기록(TEAM 줄)에서 붙임 → 기록 탭에서 .md · ZIP 으로 받기
//  자습: 글이 아니라 실제 결과로만 공부 (이미 쌓인 채점 기록부터 바로 씀)
//        ① 두 분석 직원의 의견이 반대였을 때 누구 쪽이 맞았나 (15쌍 · 같은 회의 후보 평균을 뺀 결과)
//        ② 승우가 '산다' / '안 산다' 한 뒤 상황별 실제 결과 (비용 뺌)
//        통과: 회의 20번↑ · 5일↑ · 차이 0.15%p↑ · 앞뒤 절반 같은 방향 · t ≥ 37가지 함께 시험 기준 → 바로 실전 회의에 (최대 3줄)
//        은퇴: 투입 뒤 새 회의 15번 평균 ≤ 0 → 14일 쉼 · 유지 기준(t 2 · 0.08%p) 아래면 내림
//  쓰는 곳: 다인 · 리스크 위원회 · 승우 지시문의 '배운 점' 칸만 (글) · 크기 · 손절 · 한도 · 비상 정지 · 주문은 안 건드림
//  키 값은 저장 · 파일 모두에서 *** 로 지움
import { load, save, isEvidenceTeam, bigOn } from './store.js';
import { preds, trades as trades0 } from './journal.js';
import { AG } from './scorelearn.js';
import { SITS, tNeed } from './tutor.js';
import { nameOf } from './names.js';

export const MR2 = Object.freeze({ key: 'meetRep', st: 'repLearnSt', max: 300, maxLs: 12, txt: 300, lines: 60, doneMin: 70, giveUpH: 30, fillMs: 5 * 60e3, learnMs: 30 * 60e3,
  minN: 20, minD: 5, minGap: 0.15, tests: 37, keepT: 2, keepGap: 0.08, fwdN: 15, offMs: 14 * 86400e3, epMin: 60, show: 3, act: 6 });
export const mrpMode = cfg => (['on', 'save', 'off'].includes(cfg?.meetRep) ? cfg.meetRep : 'on');
export const JUDGES = Object.freeze(['INSP', 'AGGR', 'NEUT', 'CONS', 'ACE']);
const fin = Number.isFinite;
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const sg = v => (fin(v) ? `${v > 0 ? '+' : ''}${v.toFixed(2)}%` : '—');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString();
const day = ms => kst(ms).slice(0, 10);
const arr = v => (Array.isArray(v) ? v : []);
const DEC = { BUY: '매수', HOLD: '관망', AVOID: '회피' };
export const scrub = (s, secrets = []) => { let t = String(s ?? ''); for (const x of secrets) if (typeof x === 'string' && x.length >= 6) t = t.split(x).join('***'); return t; };

// ── 저장 ────────────────────────────────────────────────
export const mrpRows = () => arr(load(MR2.key, []));
export function repOf(res, lines, now = Date.now(), { ls = [], secrets = [], mode = 'dry' } = {}) {
  const num = v => (fin(v) ? +(+v).toFixed(2) : null);
  const row = {
    at: now, ...(res?.mno ? { no: res.mno } : {}), md: mode, name: res?.name || res?.board?.[0]?.name || '', m: res?.market || res?.board?.[0]?.market || '',
    dec: res?.decision || 'HOLD', why: String(res?.reason || ''), reg: res?.regime || '', need: num(res?.need),
    bd: arr(res?.board).filter(b => b && !b.pre && b.market).slice(0, 5).map(b => ({ m: b.market, n: b.name || '', t: num(b.total), px: b.price, p: Object.fromEntries(AG.filter(a => fin(b.parts?.[a])).map(a => [a, num(b.parts[a])])) })),
    ln: arr(lines).slice(0, MR2.lines).map(l => ({ w: l.who, t: String(l.text || '').slice(0, MR2.txt) })),
    ...(ls.length ? { ls } : {}),
  };
  return JSON.parse(scrub(JSON.stringify(row), secrets));
}
const put = rows => save(MR2.key, rows.slice(-(bigOn() ? MR2.max : MR2.maxLs)));
export const addRep = row => put([...mrpRows(), row]);
// 결과 붙이기: 회의 바로 뒤 15초 안에 적힌 같은 코인 점수판 줄 (engine 이 화면 → 채점 기록 순으로 적음)
export function fillReps(rows, ps, ts = [], now = Date.now()) {
  const todo = rows.filter(r => !r.z && now - r.at >= MR2.doneMin * 60e3); if (!todo.length) return 0;
  const by = {}; for (const p of ps) if (p?.src === 'TEAM') (by[p.market] ||= []).push([Date.parse(p.at), p]);
  let n = 0;
  for (const r of todo) {
    const z = {};
    for (const b of r.bd) { const h = (by[b.m] || []).find(([t]) => t >= r.at - 1000 && t <= r.at + 15e3)?.[1]; if (h && !h.expired && fin(h.xr)) z[b.m] = +h.xr.toFixed(2); }
    const ready = r.bd.length && r.bd.every(b => b.m in z);
    if (ready || now - r.at > MR2.giveUpH * 3600e3) { r.z = z; n++; }
  }
  return n;
}
const tradeOf = (r, ts) => (r.no ? arr(ts).filter(t => t?.mno === r.no && fin(t.pct)) : []);

// ── 코드 자습 ────────────────────────────────────────────
// 시험 재료: { id: [{ T, y }] } · 같은 코인이 60분 안에 또 나오면 처음 것만 (결과가 겹침)
export function studyCells(list) {
  const ms = new Map(), ace = new Map();
  for (const p of arr(list)) {
    if (isEvidenceTeam(p) && fin(p.xr) && !p.expired) { if (!ms.has(p.at)) ms.set(p.at, []); ms.get(p.at).push(p); }
    else if (p?.src === 'ACE' && !p.code && !p.forced) ace.set(`${p.at}|${p.market}`, p.verdict);
  }
  const C = {}, last = new Map();
  const add = (id, m, T, y) => { const k = `${id}|${m}`, l = last.get(k); if (l != null && T - l < MR2.epMin * 60e3) return; last.set(k, T); (C[id] ||= []).push({ T, y }); };
  for (const [at, rs] of [...ms].sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]))) {
    const T = Date.parse(at); if (!fin(T)) continue;
    const my = mean(rs.map(r => r.xr));
    for (const r of rs) {
      if (rs.length >= 2 && r.parts) for (let i = 0; i < AG.length; i++) for (let j = i + 1; j < AG.length; j++) {
        const a = +r.parts[AG[i]] || 0, b = +r.parts[AG[j]] || 0;
        if (a * b < 0) add(`p:${AG[i]}:${AG[j]}`, r.market, T, (a > 0 ? 1 : -1) * (r.xr - my));
      }
      const v = ace.get(`${at}|${r.market}`); if (!v) continue;
      const k = v === 'BUY' ? 'b' : 'h', y = v === 'BUY' ? -r.xr : r.xr; // 양수 = 승우 판단이 틀렸던 쪽
      add(`${k}:all`, r.market, T, y);
      for (const s of SITS) if (s.f(r) === true) add(`${k}:${s.id}`, r.market, T, y);
    }
  }
  return C;
}
// 회의(같은 시각)로 묶어 평균 · t · 앞뒤 절반 · 날짜 수
export function cellStat(xs) {
  const g = new Map(); for (const x of arr(xs)) { if (!g.has(x.T)) g.set(x.T, []); g.get(x.T).push(x.y); }
  const v = [...g].sort((a, b) => a[0] - b[0]).map(([T, y]) => ({ T, y: mean(y) })), n = v.length;
  if (n < 2) return { n, avg: n ? v[0].y : null, t: 0, days: n, h1: 0, h2: 0 };
  const ys = v.map(x => x.y), avg = mean(ys), sd = Math.max(0.1, Math.sqrt(ys.reduce((s, y) => s + (y - avg) ** 2, 0) / (n - 1))), h = n >> 1;
  return { n, avg, t: avg / (sd / Math.sqrt(n)), days: new Set(v.map(x => day(x.T))).size, h1: mean(ys.slice(0, h)), h2: mean(ys.slice(h)) };
}
const flip = c => ({ ...c, avg: -c.avg, t: -c.t, h1: -c.h1, h2: -c.h2 });
export const cellPass = c => c.n >= MR2.minN && c.days >= MR2.minD && c.avg >= MR2.minGap && c.h1 > 0 && c.h2 > 0 && c.t >= tNeed(c.n - 1, 0.05 / 2 / MR2.tests);
// id 끝의 '-' = 뒤쪽 직원이 맞음 (쌍만 · 승우는 '틀렸던 쪽'만 교훈)
const statOf = (C, id) => { const neg = id.endsWith('-'), c = cellStat(C[neg ? id.slice(0, -1) : id]); return neg && c.avg != null ? flip(c) : c; };
export function lessonText(id, c) {
  const [k, a, b0] = id.replace(/-$/, '').split(':'), n = `회의 ${c.n}번 · 평균`;
  if (k === 'p') { const [w, l] = id.endsWith('-') ? [b0, a] : [a, b0]; return `${nameOf(w)}·${nameOf(l)} 의견이 반대일 때는 ${nameOf(w)} 쪽이 더 자주 맞았음 (${n} ${c.avg.toFixed(2)}%p 차이). 둘이 갈리면 ${nameOf(w)}의 근거를 먼저 확인할 것`; }
  const ko = a === 'all' ? '전체로' : SITS.find(s => s.id === a)?.ko || a;
  return k === 'b' ? `승우가 '산다'고 한 것 중 ${ko}: 비용 빼고 ${n} −${c.avg.toFixed(2)}% 손해. 이런 때 사려면 다른 근거가 더 있어야 함`
    : `승우가 '안 산다'고 한 것 중 ${ko}: 비용 빼고 ${n} +${c.avg.toFixed(2)}% 올랐음. 이 상황만으로 거절하지 말 것`;
}
export const lrnLoad = () => { const v = load(MR2.st, null) || {}; return { at: +v.at || 0, act: arr(v.act), off: v.off && typeof v.off === 'object' && !Array.isArray(v.off) ? v.off : {}, seen: +v.seen || 0, near: v.near || null }; };
export function study(list, v = lrnLoad(), now = Date.now()) {
  const C = studyCells(list), act = [], off = Object.fromEntries(Object.entries(v.off).filter(([, t]) => t > now)), out = { add: [], drop: [] };
  for (const l of v.act) {
    const c = statOf(C, l.id), neg = l.id.endsWith('-');
    const f = cellStat(arr(C[neg ? l.id.slice(0, -1) : l.id]).filter(x => x.T > l.since)), fa = f.avg == null ? null : neg ? -f.avg : f.avg;
    if (f.n >= MR2.fwdN && fa <= 0) { off[l.id] = now + MR2.offMs; out.drop.push(l); continue; }
    if (!(c.n >= MR2.minN && c.avg >= MR2.keepGap && c.t >= MR2.keepT)) { out.drop.push(l); continue; }
    act.push({ ...l, n: c.n, avg: r3(c.avg), t: r3(c.t), txt: lessonText(l.id, c), fn: f.n, fa: r3(fa) });
  }
  let near = null; const cand = [];
  for (const id0 of Object.keys(C)) for (const id of id0.startsWith('p:') ? [id0, `${id0}-`] : [id0]) {
    if (act.some(l => l.id === id) || off[id]) continue;
    const c = statOf(C, id); if (!(c.avg > 0)) continue;
    if (cellPass(c)) cand.push({ id, c }); else if (c.n >= 8 && (!near || c.t > near.t)) near = { id, n: c.n, t: r3(c.t), txt: lessonText(id, c) };
  }
  cand.sort((a, b) => b.c.t - a.c.t);
  for (const { id, c } of cand) { if (act.length >= MR2.act) break; const l = { id, since: now, n: c.n, avg: r3(c.avg), t: r3(c.t), txt: lessonText(id, c) }; act.push(l); out.add.push(l); }
  return { v: { at: now, act, off, seen: Object.values(C).reduce((s, x) => Math.max(s, x.length), 0), near }, ...out };
}
export function lessonsFor(who, v = lrnLoad()) {
  if (!JUDGES.includes(who)) return [];
  return [...v.act].sort((a, b) => b.t - a.t).slice(0, MR2.show).map(l => ({ id: `rep:${l.id}`, date: day(l.since), market: '회의 리포트', outcome: '실제 결과로 채점', text: l.txt, support: l.n }));
}

// ── 고리 ────────────────────────────────────────────────
export function mrpInstall(eng, { on = () => true, secrets = () => [], trades = trades0, list = preds } = {}) {
  if (!eng || eng.__mrp || !eng.ui || typeof eng.meetCtx !== 'function') return false; eng.__mrp = 1;
  const live = () => on() && !eng.roOn, md = () => mrpMode(eng.cfg);
  const tick = (now = Date.now()) => {
    if (!live() || md() === 'off') return;
    if (now - (eng.__mrpF || 0) >= MR2.fillMs) { eng.__mrpF = now; const rows = mrpRows(); if (rows.some(r => !r.z && now - r.at >= MR2.doneMin * 60e3) && fillReps(rows, list(), [], now)) put(rows); }
    if (md() === 'on' && now - (eng.__mrpL || 0) >= MR2.learnMs) {
      eng.__mrpL = now; const s = study(list(), lrnLoad(), now); save(MR2.st, s.v);
      for (const l of s.add) eng.ui.say?.('CHIEF', `📑 회의 자습: 새 교훈을 실전 회의에 씁니다 — ${l.txt}`);
      for (const l of s.drop) eng.ui.say?.('CHIEF', `📑 회의 자습: 이제 안 맞아 내립니다 — ${l.txt}`);
    }
  };
  const r0 = eng.ui.result;
  eng.ui.result = function (res, ...a) {
    try { if (live() && md() !== 'off' && res) addRep(repOf(res, eng.meetingLines, Date.now(), { mode: eng.cfg?.mode || 'dry', secrets: secrets() || [], ls: md() === 'on' ? lessonsFor('ACE').map(l => l.text) : [] })); } catch { /* 기록만 */ }
    return typeof r0 === 'function' ? r0.call(this, res, ...a) : undefined;
  };
  const m0 = eng.meetCtx;
  eng.meetCtx = function (...a) {
    const ctx = m0.apply(this, a);
    try {
      if (ctx && live() && md() === 'on') {
        try { tick(); } catch { /* 지난 교훈 그대로 */ }
        const g0 = ctx.agentLessons, v = lrnLoad();
        ctx.agentLessons = who => { const o = typeof g0 === 'function' ? g0(who) || [] : []; try { return [...o, ...lessonsFor(who, v)]; } catch { return o; } };
      }
    } catch { /* 교훈 없이 예전 그대로 */ }
    return ctx;
  };
  const t0 = eng.tick;
  if (typeof t0 === 'function') eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { tick(); } catch { /* 다음에 */ } } };
  return true;
}

// ── 파일 ────────────────────────────────────────────────
const SEC = [['📊 분석', ['SIM', 'TARO', 'TARO_CODE', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE']], ['🗣 토론', ['BULL', 'BEAR', 'ZEN']], ['🛡 계획 · 리스크 심사', ['INSP', 'BLITZ', 'BGRD', 'AGGR', 'NEUT', 'CONS', 'GUARD']], ['👔 최종 승인', ['ACE']]];
const one = s => String(s ?? '').replace(/\s*\n\s*/g, ' / ');
export function repMd(r, ts = []) {
  const o = [`# ${kst(r.at).slice(0, 16).replace('T', ' ')} ${r.name || '회의'} — ${DEC[r.dec] || r.dec}`, '', `- 모드: ${{ live: '실전', dry: '모의', hand: '직접' }[r.md] || r.md}${r.no ? ` · 회의 번호: ${r.no}` : ''}`, `- 시장 분위기: ${r.reg || '—'} · 매수 기준: ${r.need ?? '—'}점`];
  if (r.bd?.length) {
    o.push('', '## 점수판', '', `| 코인 | 합계 | ${AG.map(nameOf).join(' | ')} | 결과 |`, `|${'---|'.repeat(AG.length + 3)}`);
    for (const b of r.bd) o.push(`| ${b.n || b.m} | ${b.t ?? '—'} | ${AG.map(a => b.p?.[a] ?? '—').join(' | ')} | ${r.z ? sg(r.z[b.m]) : '채점 전'} |`);
  }
  const used = new Set(SEC.flatMap(x => x[1])), etc = arr(r.ln).filter(l => !used.has(l.w));
  for (const [h, ws] of SEC) { const ls = arr(r.ln).filter(l => ws.includes(l.w)); if (ls.length) o.push('', `## ${h}`, '', ...ls.map(l => `- **${nameOf(l.w) || l.w}**: ${one(l.t)}`)); }
  if (etc.length) o.push('', '## 그 밖', '', ...etc.map(l => `- **${nameOf(l.w) || l.w}**: ${one(l.t)}`));
  if (r.ls?.length) o.push('', '## 🧠 이 회의가 본 자습 교훈', '', ...r.ls.map(x => `- ${x}`));
  o.push('', '## 🎯 결과', '');
  const tr = tradeOf(r, ts), z = r.z?.[r.m];
  o.push(!r.z ? '- 아직 채점 전 (회의 70분 뒤)' : fin(z) ? `- 우리 규칙대로 팔았으면 (비용 뺌): ${sg(z)} → ${r.dec === 'BUY' ? (z > 0 ? '✓ 산 판단이 맞음' : '✗ 산 판단이 틀림') : z > 0 ? '✗ 놓침' : '✓ 안 산 판단이 맞음'}` : '- 채점 자료 없음');
  for (const t of tr) o.push(`- 실제 거래: ${sg(t.pct)}${fin(t.pnl) ? ` (${Math.round(t.pnl).toLocaleString('ko-KR')}원)` : ''}`);
  return o.join('\n') + '\n';
}
export function studyMd(v = lrnLoad(), now = Date.now()) {
  return ['# 🧠 코드 자습', '', `기준 시각: ${kst(now).slice(0, 16).replace('T', ' ')} (한국)`, '', '## 지금 실전 회의에 쓰는 교훈', '', ...(v.act.length ? v.act.map(l => `- ${l.txt} (투입 ${day(l.since)}${l.fn ? ` · 투입 뒤 ${l.fn}번 ${sg(l.fa)}` : ''})`) : ['- 아직 없음 (여러 번 맞은 것만 씁니다)']), ...(v.near ? ['', '## 가장 가까운 후보 (아직 안 씀)', '', `- ${v.near.txt}`] : [])].join('\n') + '\n';
}
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
export const crc32 = u => { let c = 0xFFFFFFFF; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// 압축 없는 ZIP (UTF-8 이름)
export function zipOf(files, now = Date.now()) {
  const te = new TextEncoder(), parts = [], cen = []; let off = 0;
  const d = new Date(now + 9 * 3600e3), dt = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate(), tm = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5);
  for (const [name, text] of files) {
    const n = te.encode(name), b = te.encode(text), c = crc32(b);
    const head = (sig, ce) => { const h = new DataView(new ArrayBuffer(ce ? 46 : 30)); h.setUint32(0, sig, true); let p = 4; const s = x => { h.setUint16(p, x, true); p += 2; }, w = x => { h.setUint32(p, x, true); p += 4; }; if (ce) s(20); s(20); s(0x0800); s(0); s(tm); s(dt); w(c); w(b.length); w(b.length); s(n.length); s(0); if (ce) { s(0); s(0); s(0); w(0); w(off); } return new Uint8Array(h.buffer); };
    cen.push(head(0x02014b50, 1), n); const l = head(0x04034b50, 0); parts.push(l, n, b); off += l.length + n.length + b.length;
  }
  const cs = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const all = [...parts, ...cen, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of all) { out.set(x, p); p += x.length; } return out;
}
export function repFiles(rows, ts = [], secrets = [], now = Date.now()) {
  const seen = {}, fn = r => { const k = kst(r.at), b = `reports/${k.slice(0, 10)}/${k.slice(11, 19).replace(/:/g, '')}_${String(r.m || '').replace(/^KRW-/, '').replace(/[^A-Za-z0-9]/g, '') || 'MEET'}`; const n = seen[b] = (seen[b] || 0) + 1; return `${b}${n > 1 ? `_${n}` : ''}.md`; };
  return [['reports/자습.md', scrub(studyMd(lrnLoad(), now), secrets)], ...rows.map(r => [fn(r), scrub(repMd(r, ts), secrets)])];
}
export function mrpCard(cfg, esc = s => String(s), srv = false) {
  if (mrpMode(cfg) === 'off') return '<p class="empty">⚙ 설정에서 꺼져 있어요.</p>';
  const rows = mrpRows(), v = lrnLoad(), z = rows.filter(r => r.z).length;
  return `<p class="note">저장 ${rows.length}번 · 결과까지 채점 ${z}번${rows.length ? '' : srv ? ' · 서버에서 받는 중이면 1분쯤 뒤에 보여요' : ' · 다음 회의부터 쌓여요'}</p>`
    + (rows.length ? '<div class="btnrow"><button type="button" data-mrp="zip">📦 전부 ZIP</button><button type="button" data-mrp="last">📄 마지막 회의</button></div>' : '')
    + `<h3>🧠 실전 회의에 쓰는 교훈 ${mrpMode(cfg) === 'on' ? v.act.length : 0}개</h3>${mrpMode(cfg) !== 'on' ? '<p class="note">저장만 하는 중</p>' : v.act.length ? v.act.map(l => `<div class="row"><span>${esc(l.txt)}</span></div>`).join('') : '<p class="note">아직 여러 번 맞은 교훈이 없어요. 통과하는 순간 바로 씁니다.</p>'}`
    + (v.near && mrpMode(cfg) === 'on' ? `<p class="note">가장 가까운 후보 (아직 안 씀): ${esc(v.near.txt)}</p>` : '');
}
export function mrpProg(cfg, v = lrnLoad()) { return mrpMode(cfg) !== 'on' ? null : { n: v.act.length ? v.act[0].n : v.near?.n || 0, need: MR2.minN, noEta: 1 }; }
