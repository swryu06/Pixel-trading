// 🩺 v228.92 B1 보미 · 매매 품질 담당 (코드 · AI 0원 · ⚙ 설정은 절대 안 바꿈 · 보고 + 🔬 은호 실험 줄에만 넣음)
//  하루 한 번 (07:50 한국) + 대표님이 자세히를 열 때: 이미 있는 기록을 모아 "오늘 가장 새는 곳 3개" (n · 평균 · t)
//   · 🩺 매수 직후 진단 (entrydip · 7일 · 칸마다 가장 나쁜 것 · 평균 손익 < 0)
//   · 🔭 관망 성적표 (holdbook · 관망 이유별 · 관망했는데 60분 뒤 올랐으면 놓친 돈)
//   · 🛟 본전 보호 시점 (1R 그대로인데 다른 시점이 나음) · 🛟 정직한 본전선 (꺼져 있는데 짝이 이김)
//   · 🪝 추격 대기 (산 거래 중 추격 자리가 나머지보다 나쁨)
//   · 🌏 바이낸스 · 업비트 선행 막은 이유 (막은 신호가 호가·왕복 비용 빼고도 남음 = 놓친 돈)
//   · 🎯 목표가 맞추기 · 💪 강한 코인 (v228.96 합친 뒤 기본으로 붙임 · 실전 줄 손해 · 지금 AI 자리 코인 성적) · 다른 것은 qaSrc(이름, 함수)
//  새는 양 = |평균| × n (% 합) 큰 순 · n 8↑만 · 하나마다 정해진 고칠 거리 하나 (⚙ 이름만 알려 줌 · 안 바꿈)
//  고칠 거리를 🔬 은호 실험 줄(qaQueue)에 넣음: 시험할 수 있는 것은 DSL 규칙과 함께 밤 02:20 은호 방식(ehReplay)으로 다시 걸어 은호 아이디어 목록에 ·
//   규칙 없는 것은 은호 02:30 밤 실험의 '새는 곳' 메모(qaBad → ehInstall bad)로 · 하루 3개 · 같은 것 7일 안 다시 안 넣음
//  아침 08:10 한국: 텔레그램 한 줄 (하루 한 번 · 열쇠 qa:am:날짜 · 10시 넘어 켜졌으면 그날은 건너뜀)
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { setLabStatus, labAt, labKst, labStats, LAB_OFF } from './lab.js';
import { EH, ehValid, ehReplay, ehSeries, ehLoad } from './labeh.js'; // 🔬 은호 규칙 모양·다시 걸기를 빌림 (labeh.js 는 안 고침)

export const QA = Object.freeze({ key: 'labQaSt', qKey: 'labQaQ', qDay: 3, qKeep: 6, qSeenDays: 7, runHm: 2 * 60 + 20, dayHm: 7 * 60 + 50, amHm: 8 * 60 + 10, minN: 8, top: 3, loopMs: 60e3, memoMs: 5 * 60e3, refreshMs: 30 * 60e3, keepHist: 7, amEnd: 10 * 60, qRuleDays: 7 });
const fin = Number.isFinite, r2 = x => (fin(+x) ? +(+x).toFixed(2) : null), r3 = x => (fin(+x) ? +(+x).toFixed(3) : null);
export const qaMode = cfg => (cfg?.labQa === 'off' ? 'off' : 'on');
export function qaLoad() { try { const v = load(QA.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const qaSave = v => { try { save(QA.key, v); } catch { /* 기록만 */ } return v; };

// ── 고칠 거리 (정해진 목록 · ⚙ 이름만 · 절대 안 바꿈) · rule: 🔬 은호가 다시 걸어 볼 DSL (없으면 메모만)
const R_DIP = { name: '급등 뒤 눌림에서 사기', when: [{ f: 'ch15', op: '>', v: 1.5 }, { f: 'ch5', op: '<', v: -0.3 }], stop: 1, target: 1.5, hold: 30 };
const R_MOM = { name: '거래대금 몰린 오름', when: [{ f: 'ch15', op: '>', v: 1 }, { f: 'vr', op: '>', v: 2 }], stop: 1, target: 1.5, hold: 30 };
const R_TIGHT = { name: '호가 좁을 때만', when: [{ f: 'ch15', op: '>', v: 0.8 }, { f: 'spr', op: '<', v: 0.1 }], stop: 1, target: 1.5, hold: 30 };
export const QA_FIX = Object.freeze({
  'ed:chase': { t: '⚙ 🪝 추격 대기(chaseWait) 켬 유지 · 추격 자리는 눌림 기다리기', set: 'chaseWait', rule: R_DIP },
  'ed:lane': { t: '그 길을 ⚙ 그림자로 두고 지켜보기 (설정 이름은 길마다)', set: '' },
  'ed:hour': { t: '⚙ 🕒 시간대 성적(hourGate) 자동 확인', set: 'hourGate' },
  'ed:sp': { t: '⚙ 🚧 선행 문턱(upGate) 켬 · 호가 넓은 자리 피하기', set: 'upGate', rule: R_TIGHT },
  'ed:sc': { t: '점수 낮은 칸: 📋 점수 기준(자동) 줄 확인', set: '' }, // 🔧 scoreBar 는 ⚙ 칸이 아니라 저장 이름
  hb: { t: '⚙ 🧱 저항 완화(resistSoft) 자동 · 관망 이유 완화 증명 기다리기', set: 'resistSoft', rule: R_MOM },
  be: { t: '⚙ 🛟 본전 보호 자동(bePlus 켬) · 심판 통과 기다리기', set: 'bePlus' },
  bp: { t: '⚙ 🛟 정직한 본전선(bePlus) 켬 유지', set: 'bePlus' },
  chase: { t: '⚙ 🪝 추격 대기(chaseWait) 켬', set: 'chaseWait', rule: R_DIP },
  up: { t: '⚙ 🚧 선행 문턱(upGate) 이유별 자동 완화 (그림자 증명 중)', set: 'upGate', rule: R_MOM },
  'ext:sg': { t: '⚙ 💪 강한 코인(strongPick·deskStrong) 자동 · 나쁘면 스스로 3일 쉼', set: 'strongPick' }, // 🧮🩺 v228.96
  'ext:sg:base': { t: '보통 AI 자리 그림자 성적 (보고만 · 약한 장 몫 · 장치 탓 아님)', set: '' }, // 🛠 v228.106 strongPick 탓 아님
  'ext:sg:inj': { t: '⚙ 🚪 회의 막힘 풀기(meetUnblock) 자동 · 💪 더하기가 보통 자리보다 나쁘면 스스로 3일 기록만', set: 'meetUnblock' },
  'ext:sg:ubs': { t: '⚙ 🚪 회의 막힘 풀기(meetUnblock) 자동 · 🚪 자리가 보통 자리보다 나쁘면 스스로 3일 기록만', set: 'meetUnblock' },
  'ext:tgt': { t: '⚙ 🎯 목표가 맞추기(tgtFit) 자동 · 나쁘면 스스로 3일 쉼', set: 'tgtFit' },
  ext: { t: '그 장치 증명 기다리기 (보고만)', set: '' },
});
export const qaFix = id => QA_FIX[id] || QA_FIX[id.split(':').slice(0, 2).join(':')] || QA_FIX[id.split(':')[0]] || QA_FIX.ext;

// ── 새는 곳 (순수): 모은 숫자 → [{ id, ko, n, mean(% · 손해 −), t, loss }] 큰 순
//  src: { ed: edSum 값, hb: hbSum 값, be: { n, base, best, r }, bp: { on, n, d, t }, ch: { n1, a1, a0, t }, up: { binance: reasons[], upbit: reasons[] }, rt, ext: [{ id, ko, n, mean, t }] }
const ED_KO = { lane: '산 길', hour: '시간대', chase: '추격', sp: '호가 차이', sc: '점수' };
export function qaLeaks(src = {}, o = {}) {
  const out = [], minN = o.minN ?? QA.minN, add = (id, ko, n, mean, t = null) => { if (n >= minN && fin(+mean) && +mean < 0) out.push({ id, ko: String(ko).slice(0, 40), n: Math.round(n), mean: r3(mean), t: t == null || !fin(+t) ? null : r2(t), loss: r2(-mean * n) }); };
  const ed = src.ed;
  if (ed?.groups) for (const [dim, gs] of Object.entries(ed.groups)) { const g = (gs || []).filter(x => x.n >= minN && x.net < 0).sort((a, b) => a.net * a.n - b.net * b.n)[0]; if (g) add(`ed:${dim}:${g.k}`, `🩺 ${ED_KO[dim] || dim} ${g.k} · 산 직후 빠짐 ${g.dip}%`, g.n, g.net); }
  for (const r of src.hb?.r || []) { const [k, n, , m, t] = r; if (m > 0) add(`hb:${k}`, `🔭 관망 이유 ${o.hbKo?.[k] || k} → 놓친 오름`, n, -m, t == null ? null : -t); }
  const be = src.be; if (be && be.r === 1 && fin(be.base) && fin(be.best) && be.best > be.base) add('be', `🛟 본전 보호 1R 그대로 (${be.bestR}R 이 나음)`, be.n, be.base - be.best);
  const bp = src.bp; if (bp && !bp.on && fin(bp.d) && bp.d > 0) add('bp', '🛟 정직한 본전선 꺼짐 (짝이 이김)', bp.n, -bp.d, bp.t == null ? null : -bp.t);
  const ch = src.ch; if (ch && fin(ch.a1) && fin(ch.a0) && ch.a1 < ch.a0) add('chase', `🪝 추격 자리 매수 (나머지 ${ch.a0}%)`, ch.n1, ch.a1 - ch.a0, ch.t);
  const rt = fin(+src.rt) ? +src.rt : 0.2;
  for (const kind of ['binance', 'upbit']) for (const x of src.up?.[kind] || []) if (fin(x.avg) && x.avg > rt) add(`up:${kind}:${x.k}`, `🌏 ${kind === 'binance' ? '바이낸스' : '업비트'} 선행 '${o.upKo?.[x.k] || x.k}'로 막음 → 놓친 오름`, x.n, -(x.avg - rt));
  for (const x of src.ext || []) if (x && x.id) add(`ext:${x.id}`, x.ko || x.id, +x.n || 0, +x.mean, x.t);
  return out.sort((a, b) => b.loss - a.loss || b.n - a.n);
}
// 상위 3개 + 고칠 거리
export function qaTop(leaks, k = QA.top) { return (leaks || []).slice(0, k).map(x => { const f = qaFix(x.id); return { ...x, fix: f.t, set: f.set || '', ...(f.rule ? { rule: f.rule } : {}) }; }); }

// ── 모으기 (이미 있는 모듈 · 각각 실패해도 다음) · 붙일 곳 (🎯 MFE · 💪 강한 코인 합친 뒤)
const EXT = new Map();
export function qaSrc(id, fn) { if (typeof fn === 'function') EXT.set(String(id), fn); else EXT.delete(String(id)); return EXT.size; }
// 🩺 v228.96 💪 강한 코인 · 🎯 목표가 맞추기 숫자 (순수 · 있으면 · 그 파일 증명·되돌림 함수 그대로)
//  sg: { rows, pick: 상태, desk: 상태, trades, now } → 실전 줄 손해 · 지금 순서 AI 자리 코인 60분 뒤 손해
export function qaSgRows(S, x = {}) {
  const out = [], { rows = [], trades = [], now = Date.now() } = x;
  const ph = st => S.sgPhase(now, st || {});
  if (ph(x.pick) === 'live') { const R = S.sgRevertB(rows, +x.pick?.liveAt || 0); out.push({ id: 'pick', ko: '💪 강한 순서 AI 자리 실전', n: R.n, mean: R.m, t: R.t }); }
  if (ph(x.desk) === 'live') { const R = S.sgRevertD(trades, +x.desk?.liveAt || 0); out.push({ id: 'desk', ko: '💪 유진 강한 코인 완화 실전', n: R.n, mean: R.m, t: R.t }); }
  // 🛠 v228.106 출신별로 나눔 (그림자 60분 · 실제 거래 아님): 보통 자리(꼬리표 n · 예전 줄은 꼬리표 없음) · 💪 더하기(j) · 🚪 자리(u)
  const R7 = rows.filter(r => r && r.k === 'c' && !r.lv && fin(r.g?.[1]) && now - r.at <= 7 * 864e5);
  const c = labStats(R7.filter(r => !r.o || r.o === 'n' || r.o === 'b').map(r => r.g[1]));
  if (c.n) out.push({ id: 'base', ko: '🧑‍💼 보통 AI 자리 코인 60분 뒤 (그림자)', n: c.n, mean: c.mean, t: c.t });
  const cj = labStats(R7.filter(r => r.o === 'j').map(r => r.g[1])); if (cj.n) out.push({ id: 'inj', ko: '💪 더한 강한 코인 AI 자리 60분 뒤 (그림자)', n: cj.n, mean: cj.mean, t: cj.t });
  const cu = labStats(R7.filter(r => r.o === 'u').map(r => r.g[1])); if (cu.n) out.push({ id: 'ubs', ko: '🚪 막힘 풀기 AI 자리 60분 뒤 (그림자)', n: cu.n, mean: cu.mean, t: cu.t });
  return out;
}
export function qaTgtRows(T, v = {}, now = Date.now()) {
  const st = v.st || {};
  if (T.tfPhase(st, now) !== 'live') return [];
  const R = T.tfRevert(v.rows || [], +st.liveAt || 0);
  return [{ id: 'live', ko: '🎯 맞춘 목표 실전 − 예전 목표', n: R.n, mean: R.m, t: R.t }];
}
qaSrc('sg', async (cfg, now) => { const [S, SL, J] = await Promise.all([import('./strong.js'), import('./strongslot.js'), import('./journal.js')]); return qaSgRows({ ...S, sgPhase: SL.sgPhase }, { rows: S.sgRows(), pick: SL.sgState('pick'), desk: SL.sgState('desk'), trades: J.trades?.() || [], now }); });
qaSrc('tgt', async (cfg, now) => { const T = await import('./tgtfit.js'); return qaTgtRows(T, T.tfLoad(), now); });
export async function qaGather(cfg = {}, now = Date.now()) {
  const src = {}, o = {}, T = async f => { try { return await f(); } catch { return null; } };
  const J = await T(() => import('./journal.js'));
  const trades = (() => { try { return J?.trades?.() || []; } catch { return []; } })();
  src.ed = await T(async () => (await import('./entrydip.js')).edSumC(cfg, now));
  await T(async () => { const H = await import('./holdbook.js'); src.hb = H.hbSum(cfg, now); o.hbKo = H.HB_KO; });
  await T(async () => {
    const E = await import('./entry.js');
    const b = E.beTune(undefined, { hold: false }), base = b.rows?.find(x => x.r === 1), best = (b.rows || []).reduce((a, x) => (x.avg > (a?.avg ?? -1e9) ? x : a), null);
    src.be = { r: E.beTune(undefined, { hold: cfg.bePlus !== false }).r, n: b.n, base: base?.avg, best: best?.avg, bestR: best?.r };
    const ps = E.bePlusPairs(), S = labStats(ps.map(v => v.plus - v.cur));
    src.bp = { on: !!load('bePlusSt', {})?.on, n: S.n, d: S.mean, t: S.t };
    const tp = E.chaseTradePrem(trades, cfg.mode); src.ch = tp;
  });
  await T(async () => { const U = await import('./upgate.js'); const L = U.upGateLog(), rt = (+cfg.feePct + +cfg.slippagePct) * 2 || 0.2; src.rt = rt; src.up = { binance: U.upGateStats(L, rt, 'binance').reasons, upbit: U.upGateStats(L, rt, 'upbit').reasons }; o.upKo = U.TAG_KO; });
  src.ext = [];
  for (const [id, fn] of EXT) { const x = await T(() => fn(cfg, now)); for (const r of Array.isArray(x) ? x : x ? [x] : []) src.ext.push({ ...r, id: `${id}:${r.id || ''}` }); }
  return { src, o, trades: trades.length };
}
let memo = null;
export const qaReset = () => { memo = null; kickAt = 0; };
// 순위 (5분 기억 · 무거운 셈은 몇 분에 한 번만)
export async function qaRank(cfg = {}, now = Date.now(), { force = false, gather = qaGather } = {}) {
  if (!force && memo && now - memo.at < QA.memoMs && now >= memo.at) return memo.v;
  const g = await gather(cfg, now), all = qaLeaks(g.src, g.o);
  const v = { at: now, n: all.length, top: qaTop(all) };
  memo = { at: now, v };
  return v;
}
// 자세히를 열 때 (대표님 요청 때): 5분 넘었으면 뒤에서 새로 셈 (기다리지 않음 · 다음 열 때 보임)
let kickAt = 0;
export function qaKick(cfg = {}, now = Date.now()) {
  if (qaMode(cfg) === 'off' || (memo && now - memo.at < QA.memoMs && now >= memo.at) || now - kickAt < 30e3) return false;
  kickAt = now; qaRank(cfg, now).catch(() => {}); return true;
}
// ── 🔬 은호 실험 줄 (작게: 6개 · 본 열쇠 7일)
export function qaQLoad() { try { const v = load(QA.qKey, null); if (v && typeof v === 'object') return { q: Array.isArray(v.q) ? v.q : [], qDay: String(v.qDay || ''), qN: +v.qN || 0, seen: v.seen && typeof v.seen === 'object' ? v.seen : {}, seenR: v.seenR && typeof v.seenR === 'object' ? v.seenR : {}, ...(v.last ? { last: v.last } : {}), ...(v.run ? { run: String(v.run) } : {}) }; } catch { /* 새로 */ } return { q: [], qDay: '', qN: 0, seen: {}, seenR: {} }; }
const qaQSave = v => { try { save(QA.qKey, v); } catch { /* 기록만 */ } return v; };
export function qaQueue(item, now = Date.now()) {
  if (!item || typeof item !== 'object' || !item.key || !item.txt) return { ok: false, why: '모양' };
  const v = qaQLoad(), d = labKst(now).day, key = String(item.key).slice(0, 60);
  for (const k of Object.keys(v.seen)) if (now - (+v.seen[k] || 0) > QA.qSeenDays * 864e5) delete v.seen[k];
  for (const k of Object.keys(v.seenR)) if (now - (+v.seenR[k] || 0) > QA.qRuleDays * 864e5) delete v.seenR[k];
  if (v.qDay !== d) { v.qDay = d; v.qN = 0; }
  if (v.seen[key] || v.q.some(x => x.key === key)) { qaQSave(v); return { ok: false, why: '이미 받음' }; }
  if (v.qN >= QA.qDay) return { ok: false, why: `오늘 ${QA.qDay}개 다 받음` };
  // 🔧 같은 규칙(이름)은 7일 안 한 번만 다시 걸어 봄 (다른 새는 곳이 같은 규칙을 가리켜도) · 그 밖엔 메모로만
  let r = item.rule ? ehValid(item.rule) : null;
  if (r?.ok && (v.seenR[r.rule.name] || v.q.some(x => x.rule?.name === r.rule.name))) r = null;
  v.q = [...v.q, { at: now, key, txt: String(item.txt).replace(/[<>\n\r]/g, ' ').slice(0, 60), src: String(item.src || '🩺').slice(0, 4), ...(r?.ok ? { rule: r.rule } : {}) }].slice(-QA.qKeep);
  v.qN++; v.seen[key] = now; if (r?.ok) v.seenR[r.rule.name] = now;
  qaQSave(v);
  return { ok: true, rule: !!r?.ok };
}
// 은호 02:30 밤 실험 메모에 붙일 글 (규칙 없는 고칠 거리 · 실험 끝나면 비움)
export function qaBad(cfg = {}) { try { return qaMode(cfg) === 'off' ? [] : qaQLoad().q.filter(x => !x.rule).map(x => `${x.src || '🩺'} ${x.txt}`).slice(0, 3); } catch { return []; } }
// 밤 02:20: 규칙 있는 것은 은호 방식으로 다시 걸어 은호 아이디어 목록에 (코드만 · 봉은 이미 받은 것) · 규칙 없는 것은 02:30 은호 메모 뒤 다음 날 비움
export async function qaRunQ(eng, now = Date.now(), { series = ehSeries } = {}) {
  const v = qaQLoad(), R = v.q.filter(x => x.rule);
  const out = [];
  if (R.length) {
    let ser = null; try { ser = await series(eng, now); } catch { ser = null; }
    for (const x of ser?.list?.length ? R : []) { // 🔧 봉 자료가 없으면 줄에 그대로 두고 다음 밤에 다시 (7일 지나면 버림)
      const r = ehReplay(x.rule, ser.list, ser.btc);
      out.push({ at: now, txt: `${x.src} ${x.txt}`, src: x.src, name: x.rule.name, rule: x.rule, oos: r.oos, n: r.n, pass: r.pass ? 1 : 0, coins: ser.list.length });
    }
    if (out.length) try {
      const w = ehLoad();
      w.ideas = [...(w.ideas || []), ...out].slice(-EH.keepIdeas);
      const had = new Set((w.pass || []).map(p => p?.name)); // 🔧 이미 합격 목록에 있는 같은 규칙은 다시 안 넣음
      w.pass = [...(w.pass || []), ...out.filter(o => o.pass && !had.has(`${o.src} ${o.name}`)).map(o => ({ at: now, name: `${o.src} ${o.name}`, rule: o.rule, oos: o.oos }))].slice(-EH.keepPass);
      save(EH.key, w);
    } catch { /* 다음 밤 */ }
  }
  const done = out.length > 0, w2 = qaQLoad();
  w2.q = w2.q.filter(x => (x.rule ? !done && x.at > now - QA.qRuleDays * 864e5 : x.at > now - 864e5));
  w2.last = { at: now, n: out.length, pass: out.filter(o => o.pass).length, ...(R.length && !done ? { wait: R.length } : {}) }; w2.run = labKst(now).day; qaQSave(w2);
  return { done: out.length, pass: out.filter(o => o.pass).length };
}
// 🔬 은호 실험 줄에 넣기 (하루 3개 · 같은 것 7일 안 안 넣음)
export function qaPush(top, now = Date.now(), q = qaQueue) {
  const res = [];
  for (const x of (top || []).slice(0, QA.top)) { let r; try { r = q({ key: `qa:${x.id}`, txt: `${x.ko.replace(/^\S+\s/, '')} → ${x.fix}`.slice(0, 60), rule: x.rule || null, src: '🩺' }, now); } catch { r = { ok: false }; } res.push([x.id, r?.ok ? 1 : 0]); }
  return res;
}
const sg = x => `${x >= 0 ? '+' : '−'}${Math.abs(+x || 0).toFixed(2)}%`;
export const qaAmText = v => (v?.top?.length ? `🩺 보미 매매 품질 (아침): 오늘 가장 새는 곳 ${v.top.map((x, i) => `${i + 1}) ${x.ko} n${x.n} 평균 ${sg(x.mean)}${x.t != null ? ` t${x.t}` : ''}`).join(' · ')} · 고칠 거리는 🔬 은호 실험 줄에 (설정은 안 바꿈)` : '🩺 보미 매매 품질 (아침): 크게 새는 곳 없음 (n 8↑ 칸 기준)');

// ── 1분마다 (서버 페이지 · 서버 없는 폰)
export async function qaTick(eng, { now = Date.now(), send = tgSend, gather = qaGather, q = qaQueue, series = ehSeries } = {}) {
  const cfg = eng?.cfg || {};
  if (qaMode(cfg) === 'off') { setLabStatus('qual', 'off', LAB_OFF); return null; }
  if (eng.__qaBusy) return null;
  eng.__qaBusy = true;
  try {
    let v = qaLoad();
    const d = labAt(now, QA.dayHm, v.day || '');
    if (d || !v.rank || now - (+v.rank.at || 0) >= QA.refreshMs) { // 하루 한 번 순위·은호에게 넣기 · 30분마다 숫자만 새로
      const r = await qaRank(cfg, now, { force: true, gather });
      v = qaLoad(); v.rank = r; if (d) { v.day = d; v.push = qaPush(r.top, now, q); v.hist = [...(v.hist || []), [d, r.top.map(x => [x.id, x.loss])]].slice(-QA.keepHist); }
      qaSave(v);
    }
    const qv = qaQLoad(), rd = labAt(now, QA.runHm, qv.run || ''); // 🔬 밤 02:20 (은호 02:30 전)
    if (rd && qv.q.length) await qaRunQ(eng, now, { series }); else if (rd) { qv.run = rd; qaQSave(qv); }
    const am = labKst(now).min < QA.amEnd ? labAt(now, QA.amHm, v.am || '') : ''; // 아침(10시 전)에만 · 늦게 켜졌으면 그날은 안 보냄
    if (am && v.rank) { v.am = am; qaSave(v); try { send(qaAmText(v.rank), `qa:am:${am}`, cfg); } catch { /* 알림만 */ } }
    const t = v.rank?.top || [];
    setLabStatus('qual', 'work', `🟢 근무 중 · 새는 곳 ${t.length}${t[0] ? ` · 1위 ${t[0].ko.replace(/^\S+\s/, '').slice(0, 18)}` : ''}`);
    return v;
  } finally { eng.__qaBusy = false; }
}
export function qaInstall(eng, { on = () => true, every = QA.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__qaOn) return false;
  eng.__qaOn = true;
  const go = () => { try { if (on() && !eng.roOn) qaTick(eng).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 70e3)?.unref?.();
  return true;
}

// ── 📋 요약 (서버 → 폰)
const T = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n);
const rowOut = x => [T(x.ko, 40), Math.round(+x.n || 0), r3(x.mean) ?? 0, x.t == null ? null : r2(x.t), T(x.fix, 60)];
export function qaSum(cfg = {}, v = qaLoad()) {
  if (qaMode(cfg) === 'off') return { on: 0 };
  return { on: 1, at: +v.rank?.at || 0, top: (v.rank?.top || []).slice(0, QA.top).map(rowOut), pn: (v.push || []).filter(p => p?.[1]).length };
}
export function qaIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  return { on: 1, at: +x.at || 0, top: (Array.isArray(x.top) ? x.top : []).filter(Array.isArray).slice(0, QA.top).map(([k, n, m, t, f]) => [T(k, 40), Math.round(+n || 0), fin(+m) ? +(+m).toFixed(3) : 0, t == null || !fin(+t) ? null : +(+t).toFixed(2), T(f, 60)]), pn: Math.round(+x.pn || 0) };
}
export function qaLines(x) {
  const v = qaIn(x); if (!v) return [];
  if (!v.on) return ['🩺 보미 매매 품질: 꺼짐'];
  return [`🩺 보미 오늘 가장 새는 곳: ${v.top.length ? v.top.map(([k, n, m, t], i) => `${i + 1}) ${k} n${n} ${sg(m)}${t != null ? ` t${t}` : ''}`).join(' · ') : '아직 없음'}${v.pn ? ` · 🔬 은호에게 ${v.pn}개` : ''} (설정 안 바꿈)`];
}
export function qaHtml(x, esc = s => String(s)) { try { const L = qaLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
// 자세히 (labdet): 저장된 순위 (폰 혼자면 열 때 qaRank 로 새로 · labdet 가 부름)
export function qaDet(cfg = {}, now = Date.now(), v = qaLoad()) {
  if (qaMode(cfg) === 'off') return { on: 0 };
  const r = memo?.v && (!v.rank || memo.v.at > (+v.rank.at || 0)) ? memo.v : v.rank;
  return { on: 1, last: +r?.at || 0, n: +r?.n || 0, top: (r?.top || []).slice(0, QA.top).map(x => [...rowOut(x), x.rule ? 1 : 0]), push: (v.push || []).slice(0, 3).map(p => [T(p?.[0], 30), p?.[1] ? 1 : 0]), am: T(v.am, 10) };
}
