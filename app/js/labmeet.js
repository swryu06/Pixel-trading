// 🏛 v228.103 B1 연구실 회의실 (대표님이 고른 1 + 2 · 횟수는 추천대로) · 매매·⚙ 설정은 절대 안 바꿈 · 그림자 실험 숫자와 메모만
//  ① 📌 연구실 공용 게시판 (코드 · 0원): 직원이 따로 찾은 것을 한 판에 모음 (1분마다 · 이미 있는 기록만 읽음 · 각 기록은 본 데까지만)
//     · 🧮 규리 심판 기록(refSt.log)이 바뀌면 → 통과 'proven' / 보류 'hold'
//     · 🔬 은호 아이디어·밤 실험 (labEhSt) → 합격 'proven' / 불합격 'dropped' (🩺 보미가 넣은 규칙은 보미 이름으로)
//     · 🩺 보미 가장 새는 곳 (labQaSt.rank.top) → 'leak' (id 는 이미 기계 꼬리표: chase · ed:chase:… · ed:hour:… · hb:… · up:…)
//     글 = { id: kind:who:what, who, kind, what(기계 꼬리표·규칙 열쇠), tag, ko, effect { n, mean, t }, at, pt(게시 시각), merged? }
//     · 같은 글(id)은 다시 안 올림 (숫자만 새로) · 같은 실험(what)을 다른 직원이 또 하면 나중 글에 '합침 → 앞 글 id' (회의에 안 셈)
//     · 60개 · 14일까지
//     · ✂ 게시판에 '증명된 나쁜 무늬'(새는 곳 chase · ed:chase 등)가 있으면 밤 03:10 은호·보미 규칙을 그 무늬 줄을 뺀 성적으로도 다시 셈
//       (전체 n·평균·t 와 '추격 뺀' n·평균·t 를 같이 보여 줌 · 그림자 실험 숫자만 · 합격 판정·매매·설정은 그대로)
//  ② 🗣 연구 회의 (Haiku claude-haiku-5-5 · effort medium): 날마다 정해 두지 않음 · 일이 생기면
//     게시판 새 글 2개↑ · 지난 회의 3시간↑ · 하루 4번까지 · 한국 08:00~24:00 · 한 번 ~10원 · 하루 60원 (장부 LABM)
//     AI 하루 예산 · 곁 일 몫 · 서킷 브레이커 · 키 없음이면 건너뜀
//     → JSON { summary 1~2줄, next ≤3 [{ who 직원 id, what, why }], drop [그만할 길 id] } 코드가 검사 · 자름
//     → next 는 🔬 은호 실험 줄(qaQueue · 하루 3개 · 7일 같은 것 안 넣음)에 메모로 + 직원마다 할 일 목록 (그림자 실험만)
//     → drop 은 보여 주기만 (그 길 스스로 증명이 이미 실패한 것만 '이미 실패'로 표시 · 아무것도 끄지 않음)
//     → 새 할 일이 생긴 회의만 텔레그램 한 줄 (하루 4번까지 · 보미와 같은 알림 길 tgSend)
//  ⚙ labMeet: 'on' 게시판 + 회의 · 'board' 게시판만 (AI 0원) · 'off' 끔
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { budgetOut } from './dainplan.js';
import { aiSideOut } from './risk.js';
import { LAB_STAFF, labStaff, labKst, labAt, labStats } from './lab.js';
import { EH, EH_RT, ehLoad, ehSeries, ehWalk, ehFeat, ehRsi } from './labeh.js';
import { qaLoad, qaQueue } from './labqa.js';
import { rfLoad } from './labrf.js';

export const BM = Object.freeze({
  key: 'labMeetSt', who: 'LABM', model: 'claude-haiku-5-5', effort: 'medium', maxTokens: 4000, estKRW: 10, capKRW: 60, timeoutMs: 60e3,
  gapMs: 3 * 3600e3, perDay: 4, hmFrom: 8 * 60, minNew: 2, retryMs: 30 * 60e3, tgDay: 4,
  keep: 60, keepDays: 14, firstDays: 3, loopMs: 60e3, showMs: 60e3, runMs: 3 * 60e3, top: 8, nextMax: 3, dropMax: 5, qKeep: 3,
  xsHm: 3 * 60 + 10, xsMax: 8, xsKeep: 20,
});
export const BM_KIND = Object.freeze(['proven', 'dropped', 'leak', 'hold']);
export const BM_KO = Object.freeze({ proven: '✅ 증명', dropped: '❌ 탈락', leak: '🩸 새는 곳', hold: '⏸ 보류' });
export const BM_IDS = Object.freeze(LAB_STAFF.map(s => s.id));
//  🛠 v228.106 회의실 실패 고침: Haiku 깊게 생각(adaptive)이 1000 토큰을 거의 다 써서 JSON 이 잘림 → 'AI 실패' (1원만 쓰고 30분마다 다시)
//   · max_tokens 4000 (생각 + JSON) · 잘렸으면 같은 회의에서 생각 끄고 한 번만 더 (오늘 60원 상한 안에서만)
//   · 답 읽기 너그럽게: 코드 울타리(```json)·앞뒤 글 걷고 첫 {...} 만 · 모르는 직원은 그 줄만 버림 (이름으로도 찾음) · 길이는 자름
//   · 실패 이유를 남기고 보여 줌: '지금 안 하는 이유: 실패 (답이 잘림) · 30분 뒤' + '⚠ 마지막 실패 HH:MM'
const fin = Number.isFinite, r2 = x => (x != null && x !== '' && fin(+x) ? +(+x).toFixed(2) : null), r3 = x => (x != null && x !== '' && fin(+x) ? +(+x).toFixed(3) : null); // 없는 숫자는 null (0 으로 안 바꿈)
const clean = (s, n) => String(s ?? '').replace(/[<>\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const bmMode = cfg => (cfg?.labMeet === 'off' ? 'off' : cfg?.labMeet === 'board' ? 'board' : 'on');

// ── ✂ 나쁜 무늬 (은호가 찾은 것: 추격 = 5분 거래대금 급증 · 과열 전 15분 오름 · BTC 같이 오름 → t≈−3) · ehFeat 값으로 판정
export const BM_XT = Object.freeze({ chase: f => f.vr >= 2 && f.ch15 >= 1 && f.btc60 > 0, overheat: f => f.ch15 >= 1.5 && f.rsi >= 70, btcSync: f => f.btc60 >= 0.5 && f.ch15 > 0 });
export const BM_XKO = Object.freeze({ chase: '추격', overheat: '과열', btcSync: 'BTC 동조' });
export const bmXLabel = tags => `${(Array.isArray(tags) ? tags : []).map(k => BM_XKO[k]).filter(Boolean).join('·') || '나쁜 무늬'} 뺀`;
// 보미 새는 곳 id → 기계 꼬리표 (chase · ed:chase:<k> → chase · ed:hour:<k> → hour:<k> · 나머지는 그대로)
export function bmLeakTag(id) {
  const s = String(id || '');
  if (s === 'chase' || s.startsWith('ed:chase')) return 'chase';
  const m = s.match(/^ed:(hour|lane|sp|sc):(.+)$/); if (m) return `${m[1]}:${m[2]}`.slice(0, 40);
  return s.slice(0, 40);
}
// 규칙 열쇠 (같은 실험인지 · 이름 말고 조건으로)
const OPK = { '>': 'gt', '>=': 'ge', '<': 'lt', '<=': 'le' };
export const bmRuleKey = r => (r && Array.isArray(r.when) ? `rule:${r.when.map(c => `${c?.f}.${OPK[c?.op] || 'x'}.${c?.v}`).sort().join('&')}|${r.stop}|${r.target}|${r.hold}`.slice(0, 60) : '');

// ── 저장
export function bmLoad() {
  let v = null; try { v = load(BM.key, null); } catch { v = null; }
  if (!v || typeof v !== 'object') v = {};
  return { ...v, posts: Array.isArray(v.posts) ? v.posts.filter(p => p && typeof p === 'object' && p.id) : [], seen: v.seen && typeof v.seen === 'object' ? v.seen : {}, q: v.q && typeof v.q === 'object' ? v.q : {}, xs: v.xs && typeof v.xs === 'object' ? v.xs : {}, hist: Array.isArray(v.hist) ? v.hist : [] };
}
export const bmSave = v => { try { save(BM.key, v); } catch { /* 기록만 */ } return v; };
export function bmCost(now = Date.now()) { try { return +load('aicost', {})?.[labKst(now).day]?.[BM.who] || 0; } catch { return 0; } }

// ── 📌 글 올리기 (순수 · s 를 고침) → { ok, id, merged?, why? }
const effIn = e => ({ n: Math.max(0, Math.round(+e?.n || 0)), mean: r3(e?.mean), t: r2(e?.t) });
const isExp = k => k === 'proven' || k === 'dropped';
export function bmPost(s, p, now = Date.now()) {
  if (!s || !Array.isArray(s.posts) || !p || typeof p !== 'object' || !labStaff(p.who) || !BM_KIND.includes(p.kind)) return { ok: false, why: '모양' };
  const what = clean(p.what, 60); if (!what) return { ok: false, why: '모양' };
  const id = `${p.kind}:${p.who}:${what}`.slice(0, 100), eff = effIn(p.effect);
  const old = s.posts.find(x => x.id === id);
  if (old) { old.effect = eff; if (p.ko) old.ko = clean(p.ko, 40); return { ok: false, why: '이미', id }; }
  const at = fin(+p.at) && +p.at > 0 ? Math.min(+p.at, now) : now;
  const post = { id, who: p.who, kind: p.kind, what, tag: clean(p.tag || what, 40), ko: clean(p.ko || what, 40), effect: eff, at, pt: now };
  if (isExp(p.kind)) { const dup = s.posts.find(x => !x.merged && isExp(x.kind) && x.what === what && x.who !== p.who); if (dup) post.merged = `합침 → ${dup.id}`.slice(0, 110); }
  s.posts.push(post);
  bmTrim(s, now);
  return { ok: true, id, ...(post.merged ? { merged: post.merged } : {}) };
}
export function bmTrim(s, now = Date.now()) {
  s.posts = s.posts.filter(x => Math.max(+x.at || 0, +x.pt || 0) > now - BM.keepDays * 864e5).sort((a, b) => (+a.pt || 0) - (+b.pt || 0)).slice(-BM.keep);
  return s;
}
// 지난 회의 뒤 새 글 (합친 글은 안 셈)
export const bmNew = (s, since = +s?.mAt || 0) => (s?.posts || []).filter(x => !x.merged && (+x.pt || 0) > since);
// 지금 켜진 '뺄 무늬' (새는 곳 · 탈락 글 중 BM_XT 꼬리표 · 14일)
export function bmExTags(s, cfg = {}, now = Date.now()) {
  if (bmMode(cfg) === 'off') return [];
  return [...new Set((s?.posts || []).filter(x => !x.merged && (x.kind === 'leak' || x.kind === 'dropped') && Object.hasOwn(BM_XT, x.tag) && Math.max(+x.at || 0, +x.pt || 0) > now - BM.keepDays * 864e5).map(x => x.tag))];
}

// ── 모으기 (각 기록은 본 데까지만 · 처음이면 3일 전부터) · src 를 주면 그것을 씀 (시험)
export function bmCollect(s, now = Date.now(), src = null) {
  const g = f => { try { return f(); } catch { return null; } };
  const rf = src ? src.rf : g(rfLoad), eh = src ? src.eh : g(ehLoad), qa = src ? src.qa : g(qaLoad);
  const from = now - BM.firstDays * 864e5, sn = k => (fin(+s.seen[k]) ? +s.seen[k] : from);
  const out = [], tr = f => { try { f(); } catch { /* 이 기록만 건너뜀 · 다른 기록·회의는 그대로 */ } };
  // 🧮 규리: 통과·보류가 바뀐 줄
  if (rf && Array.isArray(rf.log)) tr(() => {
    let m = sn('rf');
    for (const r of rf.log) {
      if (!Array.isArray(r) || !(+r[0] > sn('rf'))) continue;
      const [at, id, ok, why] = r, v = rf.v?.[id] || {};
      out.push(bmPost(s, { who: 'ref', kind: ok ? 'proven' : 'hold', what: id, tag: id, ko: `${v.ko || id}${!ok && why ? ` · ${why}` : ''}`, effect: { n: v.n, t: v.t, mean: null }, at }, now));
      m = Math.max(m, +at);
    }
    s.seen.rf = m;
  });
  // 🔬 은호 아이디어 (💡 · 🩺 보미 규칙 · 🏛 회의) · 밤 실험
  if (eh && typeof eh === 'object') tr(() => {
    let m = sn('eh');
    for (const x of Array.isArray(eh.ideas) ? eh.ideas : []) {
      if (!x || !(+x.at > sn('eh'))) continue;
      m = Math.max(m, +x.at);
      if (x.bad || !x.rule) continue;
      out.push(bmPost(s, { who: x.src === '🩺' ? 'qual' : 'lead', kind: x.pass ? 'proven' : 'dropped', what: bmRuleKey(x.rule), tag: 'rule', ko: x.name || x.txt, effect: x.oos, at: x.at }, now));
    }
    s.seen.eh = m;
    const e = eh.exp;
    if (e && +e.at > sn('ex') && !e.skip) {
      for (const x of Array.isArray(e.ideas) ? e.ideas : []) {
        if (!x || x.bad) continue;
        const ps = (eh.pass || []).find(p => p && +p.at === +e.at && p.name === x.name && p.rule);
        out.push(bmPost(s, { who: 'lead', kind: x.pass ? 'proven' : 'dropped', what: ps ? bmRuleKey(ps.rule) : `exp:${clean(x.name, 50)}`, tag: 'rule', ko: x.name, effect: x.oos, at: e.at }, now));
      }
      s.seen.ex = +e.at;
    }
  });
  // 🩺 보미 새는 곳 (순위가 새로 셈될 때 · 같은 곳은 숫자만 새로)
  const rk = qa?.rank;
  if (rk && +rk.at > sn('qa')) tr(() => {
    for (const x of Array.isArray(rk.top) ? rk.top : []) if (x && x.id) out.push(bmPost(s, { who: 'qual', kind: 'leak', what: x.id, tag: bmLeakTag(x.id), ko: x.ko, effect: x, at: rk.at }, now));
    s.seen.qa = +rk.at;
  });
  return { n: out.filter(r => r.ok && !r.merged).length, merged: out.filter(r => r.merged).length };
}

// ── ✂ 무늬 뺀 성적 (순수 · 은호 다시 걸기(ehWalk)를 그대로 쓰고 신호 봉의 특징으로 무늬 줄만 표시) → 뒤 40% 전체 · 뺀 것
export function bmSplit(rule, list, btc = null, tags = [], { split = EH.split, rt = EH_RT } = {}) {
  const T = (tags || []).filter(k => Object.hasOwn(BM_XT, k)), xf = f => !!f && T.some(k => BM_XT[k](f));
  const rows = [];
  for (const S of list || []) {
    const w = ehWalk(rule, S, btc, rt); if (!w.length) continue;
    const rsi = ehRsi(Array.from(S.c)), idx = new Map(Array.from(S.t).map((t, i) => [+t, i]));
    for (const r of w) { const i = idx.get(r.t / 60e3 - 5); rows.push({ t: r.t, v: r.v, x: i != null && xf(ehFeat(S, i, rsi, btc)) ? 1 : 0 }); }
  }
  const clus = rs => { const hr = new Map(); for (const r of rs) { const k = Math.floor(r.t / 3600e3); const a = hr.get(k) || []; a.push(r.v); hr.set(k, a); } return [...hr].sort((a, b) => a[0] - b[0]).map(([k, a]) => ({ t: k * 3600e3, v: a.reduce((q, x) => q + x, 0) / a.length })); };
  const st = a => { const q = labStats(a.map(x => x.v)); return { n: q.n, mean: r2(q.mean) ?? 0, t: r2(q.t) ?? 0 }; };
  const cl = clus(rows);
  if (!cl.length) return { all: { n: 0, mean: 0, t: 0 }, ex: { tags: T, n: 0, mean: 0, t: 0 }, xn: 0, sig: 0 };
  const t0 = cl[0].t, t1 = cl[cl.length - 1].t, cut = t0 + (t1 - t0) * split;
  return { all: st(cl.filter(x => x.t > cut)), ex: { tags: T, ...st(clus(rows.filter(r => !r.x)).filter(x => x.t > cut)) }, xn: rows.filter(r => r.x).length, sig: rows.length };
}
// 밤: 최근 은호·보미 규칙(합격·아이디어)을 무늬 뺀 성적으로 (8개까지 · 저장만)
export async function bmXs(eng, s, cfg = {}, now = Date.now(), { series = ehSeries, eh = null } = {}) {
  const tags = bmExTags(s, cfg, now); if (!tags.length) return 0;
  const v = eh || (() => { try { return ehLoad(); } catch { return {}; } })(), seen = new Set(), rules = [];
  for (const x of [...(v.pass || []), ...(v.ideas || [])].filter(x => x && x.rule).sort((a, b) => (+b.at || 0) - (+a.at || 0))) { const k = bmRuleKey(x.rule); if (!k || seen.has(k)) continue; seen.add(k); rules.push({ k, x }); if (rules.length >= BM.xsMax) break; }
  if (!rules.length) return 0;
  let ser = null; try { ser = await series(eng, now); } catch { ser = null; }
  if (!ser?.list?.length) return 0;
  for (const { k, x } of rules) { const r = bmSplit(x.rule, ser.list, ser.btc, tags); s.xs[k] = { at: now, name: clean(x.name || x.txt, 30), all: r.all, ex: r.ex, xn: r.xn }; }
  const ks = Object.keys(s.xs).sort((a, b) => (+s.xs[b].at || 0) - (+s.xs[a].at || 0)); for (const k of ks.slice(BM.xsKeep)) delete s.xs[k];
  return rules.length;
}

// ── 🗣 회의를 안 할 이유 ('' 이면 함) · 싼 검사부터
const brake = eng => { try { return ['constrained', 'stopped'].includes(eng?.brakeLevel); } catch { return false; } };
export function bmSkip(eng, s, now = Date.now(), cost = bmCost(now)) {
  const cfg = eng?.cfg || {}, md = bmMode(cfg), k = labKst(now), day = eng?.st?.day || {};
  if (md === 'off') return '꺼짐';
  if (md === 'board') return '게시판만 (⚙)';
  if (k.min < BM.hmFrom) return '08시 전';
  const nn = bmNew(s).length; if (nn < BM.minNew) return `새 글 ${nn}개 (2개↑에 회의)`;
  if (s.mDay === k.day && +s.mN >= BM.perDay) return `오늘 ${BM.perDay}번 다 함`;
  if (now - (+s.last?.at || 0) < BM.gapMs) return '지난 회의 3시간 안 됨';
  if (now - (+s.tryAt || 0) < BM.retryMs) return s.err?.why && +s.err.at >= (+s.tryAt || 0) ? `실패 (${clean(String(s.err.why).replace(/^AI 실패:\s*/, ''), 40)}) · 30분 뒤` : '조금 전 실패 · 30분 뒤';
  if (!eng?.llm?.ready) return 'AI 키 없음';
  if (cost + BM.estKRW > BM.capKRW) return `오늘 ${BM.capKRW}원 다 씀`;
  try { if (budgetOut(day, cfg)) return 'AI 하루 예산 다 씀'; if (aiSideOut(day, cfg)) return '곁 일 몫 다 씀'; } catch { /* 그대로 */ }
  if (brake(eng)) return '서킷 브레이커';
  return '';
}
// 회의 자료 (작은 JSON)
const tup = p => ({ who: p.who, kind: p.kind, what: p.ko || p.what, n: p.effect?.n ?? 0, mean: p.effect?.mean, t: p.effect?.t });
export function bmInput(s, now = Date.now(), src = null) {
  const g = f => { try { return f(); } catch { return null; } };
  const rf = src ? src.rf : g(rfLoad), eh = src ? src.eh : g(ehLoad), qa = src ? src.qa : g(qaLoad);
  const rv = Object.entries(rf?.v || {});
  return {
    staff: LAB_STAFF.map(x => ({ id: x.id, name: x.name, role: x.role })),
    new: bmNew(s).slice(-10).map(tup),
    lanes: { proven: rv.filter(([, v]) => v?.ok).length, hold: rv.filter(([, v]) => v && !v.ok).length, ehPass: (eh?.pass || []).length, ehTop: (eh?.pass || []).slice(-3).map(p => ({ name: clean(p.name, 30), n: p.oos?.n, mean: p.oos?.mean, t: p.oos?.t })) },
    leaks: (qa?.rank?.top || []).slice(0, 3).map(x => ({ id: x.id, what: clean(x.ko, 40), n: x.n, mean: x.mean, t: x.t })),
    holds: rv.filter(([, v]) => v && !v.ok).sort((a, b) => (+b[1].at || 0) - (+a[1].at || 0)).slice(0, 5).map(([id, v]) => ({ id, what: clean(v.ko || id, 24), why: (v.why || []).slice(0, 2).map(w => clean(w, 40)) })),
    split: Object.values(s.xs || {}).slice(0, 3).map(x => ({ name: x.name, all: x.all, ex: x.ex })),
  };
}
export const BM_SCHEMA = Object.freeze({
  type: 'object', additionalProperties: false, required: ['summary', 'next', 'drop'],
  properties: {
    summary: { type: 'string' },
    next: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['who', 'what', 'why'], properties: { who: { type: 'string', enum: [...BM_IDS] }, what: { type: 'string' }, why: { type: 'string' } } } },
    drop: { type: 'array', items: { type: 'string' } },
  },
});
export function bmPrompt(inp) {
  return {
    system: `당신은 B1 픽셀 랩스(빗썸 원화 코인 단타 앱의 뒤쪽 연구소) 연구 회의 진행자입니다. 직원들이 공용 게시판에 올린 발견(증명 ✅ · 탈락 ❌ · 새는 곳 🩸 · 심판 보류 ⏸)을 보고, 같은 일을 두 번 하지 않게 정리하고 다음에 할 그림자 실험을 정합니다.
규칙: 매매·설정은 절대 안 바꿈 (그림자 실험 · 기록만) · 숫자를 지어내지 말 것 · 자료에 없는 길을 drop 에 넣지 말 것.
답은 JSON 만: summary (한국어 1~2줄 · 120자 안), next (최대 ${BM.nextMax}개 · who 는 직원 id 하나 · what 은 할 그림자 실험 한 줄 40자 안 · why 근거 한 줄), drop (그만해도 될 길 id · 없으면 빈 배열).`,
    user: `회의 자료 (JSON):\n${JSON.stringify(inp)}`,
  };
}
// 🛠 v228.106 답 글 → JSON (코드 울타리 · 앞뒤 설명 글 · 첫 {...} 만) · 못 읽으면 null
export function bmParse(t) {
  if (t && typeof t === 'object') return Array.isArray(t) ? null : t;
  let x = String(t ?? '').trim(); if (!x) return null;
  const f = x.match(/```[A-Za-z]*\s*([\s\S]*?)```/); if (f) x = f[1].trim(); else x = x.replace(/^```[A-Za-z]*\s*/, '');
  try { const j = JSON.parse(x); if (j && typeof j === 'object' && !Array.isArray(j)) return j; } catch { /* 아래 */ }
  for (let i = x.indexOf('{'); i >= 0;) { // 바깥 {...} 만 (안 닫히면 잘린 답 → null · 안쪽 조각을 답으로 잘못 읽지 않게)
    let d = 0, q = false, e = false, end = -1;
    for (let k = i; k < x.length; k++) {
      const c = x[k];
      if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; }
      if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && --d === 0) { end = k; break; }
    }
    if (end < 0) return null;
    try { const j = JSON.parse(x.slice(i, end + 1)); if (j && typeof j === 'object') return j; } catch { /* 다음 바깥 { */ }
    i = x.indexOf('{', end + 1);
  }
  return null;
}
// 직원: id 그대로 · 아니면 이름·이모지 붙은 이름 ('🩺보미' · '보미')
export function bmWho(w) {
  const x = String(w ?? '').trim(); if (!x) return null;
  if (BM_IDS.includes(x)) return x;
  const lo = x.toLowerCase(); if (BM_IDS.includes(lo)) return lo;
  const s = LAB_STAFF.find(y => y.name && (x === y.name || x.includes(y.name))); return s ? s.id : null;
}
// 검사 (너그럽게): 요약·다음 할 일 중 하나는 있어야 함 · 모르는 직원·빈 줄은 그 줄만 버림 · 길이는 자름 · next·drop 이 없으면 빈 배열
export function bmValid(j0) {
  const no = why => ({ ok: false, why });
  let j = j0;
  if (j && typeof j === 'object' && !Array.isArray(j) && !('summary' in j) && j.meeting && typeof j.meeting === 'object') j = j.meeting; // 한 겹 싸서 준 답
  if (!j || typeof j !== 'object' || Array.isArray(j)) return no('답이 JSON 이 아님');
  const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : typeof v === 'string' && v.trim() ? [v] : []);
  const next = [];
  for (const x of arr(j.next)) {
    if (next.length >= BM.nextMax) break;
    if (!x || typeof x !== 'object') continue;
    const who = bmWho(x.who), what = typeof x.what === 'string' ? x.what : typeof x.task === 'string' ? x.task : '';
    if (!who || !what.trim()) continue;
    next.push({ who, what: clean(what, 60), why: clean(x.why, 80) });
  }
  const drop = [...new Set(arr(j.drop).filter(d => typeof d === 'string' && d.trim()).map(d => clean(d, 60)))].slice(0, BM.dropMax);
  const sum0 = typeof j.summary === 'string' ? j.summary : typeof j.sum === 'string' ? j.sum : '';
  if (!sum0.trim() && !next.length) return no('요약 없음');
  const sum = sum0.trim() ? clean(sum0.split(/\n/).slice(0, 2).join(' '), 120) : `다음 할 일 ${next.length}개`;
  return { ok: true, v: { sum, next, drop } };
}
// 실패 이유 (짧게 · 화면용)
export function bmWhy(e) {
  const m = String(e?.message || e || '');
  if (/잘림|max_tokens/.test(m)) return '답이 잘림';
  if (/time.?out|timed out|시간 초과|aborted/i.test(m)) return `시간 초과 (${Math.round(BM.timeoutMs / 1e3)}초)`;
  if (/거절/.test(m)) return 'AI 거절';
  if (/읽지 못|JSON/.test(m)) return '답을 JSON 으로 못 읽음';
  if (/키가 없/.test(m)) return 'AI 키 없음';
  if (e?.status) return `HTTP ${e.status} ${clean(m, 24)}`.trim();
  return clean(m, 40) || '알 수 없음';
}
// o.noThink: 생각 끄고 (잘린 뒤 한 번 더)
export async function bmAsk(eng, { system, user, schema }, o = {}) {
  let r;
  try { r = await eng.llm.ask({ system, user, schema, model: BM.model, effort: BM.effort, ...(o.noThink ? { noThink: true } : { think: 'adaptive' }), maxTokens: BM.maxTokens, who: BM.who, bill: BM.who, side: true, timeoutMs: BM.timeoutMs }); }
  catch (e) { const j = e?.text ? bmParse(e.text) : null; if (j) return j; throw e; } // 🛠 울타리·앞뒤 글 때문에 못 읽었으면 여기서 다시 읽음
  const j = r?.json && typeof r.json === 'object' ? r.json : bmParse(r?.text);
  if (!j) throw new Error('AI 응답을 읽지 못했습니다');
  return j;
}
const hhmm = t => new Date(+t + 9 * 3600e3).toISOString().slice(11, 16);
const nm = id => { const x = labStaff(id); return x ? `${x.emoji}${x.name}` : id; };
// 회의 한 번 (바깥에서 bmSkip 확인 뒤) → { ok, id?, skip? }
export async function bmMeet(eng, now = Date.now(), { ask = bmAsk, send = tgSend, q = qaQueue, src = null, cost = bmCost } = {}) {
  const cfg = eng?.cfg || {};
  let s = bmLoad(); s.tryAt = now; s.run = { at: now }; bmSave(s);
  const inp = bmInput(s, now, src), newP = bmNew(s);
  let j = null, err = '';
  const P = { ...bmPrompt(inp), schema: BM_SCHEMA };
  try { j = await ask(eng, P); } catch (e) { err = bmWhy(e); }
  // 🛠 v228.106 잘렸으면 같은 회의에서 생각 끄고 한 번만 더 (오늘 상한 60원 안일 때만)
  if (err === '답이 잘림') { let c = 0; try { c = cost(now); } catch { c = BM.capKRW; } if (c + BM.estKRW <= BM.capKRW) { try { j = await ask(eng, P, { noThink: true }); err = ''; } catch (e) { err = `${bmWhy(e)} (다시 해도)`; } } }
  if (err) err = `AI 실패: ${err}`;
  const r = err ? { ok: false, why: err } : bmValid(j);
  s = bmLoad(); delete s.run;
  if (!r.ok) { s.err = { at: now, why: clean(r.why, 60) }; s.skip = bmSkip(eng, s, now); bmSave(s); return { ok: false, skip: r.why }; }
  const k = labKst(now); if (s.mDay !== k.day) { s.mDay = k.day; s.mN = 0; }
  s.mN = (+s.mN || 0) + 1;
  const id = `m${k.day.replace(/-/g, '').slice(2)}-${s.mN}`;
  const next = r.v.next.map((x, i) => {
    let ok = 0; try { ok = q({ key: `bm:${id}:${i}`, txt: `${labStaff(x.who)?.name || x.who} ${x.what}`, src: '🏛' }, now)?.ok ? 1 : 0; } catch { ok = 0; }
    const L = Array.isArray(s.q[x.who]) ? s.q[x.who] : []; s.q[x.who] = [...L, { at: now, what: x.what, why: x.why, mid: id }].slice(-BM.qKeep);
    return { ...x, q: ok };
  });
  const failed = new Set(s.posts.filter(p => p.kind === 'hold' || p.kind === 'dropped').flatMap(p => [p.what, p.ko].filter(Boolean))); // AI 는 자료의 이름(ko)이나 id 를 씀
  const drop = r.v.drop.map(d => ({ id: d, f: failed.has(d) ? 1 : 0 }));
  const who = [...new Set(['lead', ...newP.map(p => p.who), ...next.map(x => x.who)])].filter(x => BM_IDS.includes(x)).slice(0, 6);
  s.last = { id, at: now, sum: r.v.sum, next, drop, who, n: newP.length };
  s.mAt = now; delete s.err;
  s.hist = [...s.hist, [now, r.v.sum]].slice(-10);
  if (next.length) {
    if (s.tgDay !== k.day) { s.tgDay = k.day; s.tgN = 0; }
    if ((+s.tgN || 0) < BM.tgDay) {
      s.tgN = (+s.tgN || 0) + 1;
      try { send(`🏛 B1 연구 회의 ${hhmm(now)}: ${r.v.sum} · 다음: ${next.map(x => `${nm(x.who)} ${x.what}`).join(' / ')} (그림자 실험만 · 설정 안 바꿈)`, `bm:${id}`, cfg); } catch { /* 알림만 */ }
    }
  }
  bmSave(s);
  return { ok: true, id };
}

// ── 1분마다 (서버 페이지 · 서버 없는 폰)
export async function bmTick(eng, { now = Date.now(), ask = bmAsk, send = tgSend, q = qaQueue, series = ehSeries, src = null } = {}) {
  const cfg = eng?.cfg || {};
  if (bmMode(cfg) === 'off') return null;
  if (eng.__bmBusy) return null;
  eng.__bmBusy = true;
  try {
    let s = bmLoad();
    bmCollect(s, now, src); bmTrim(s, now);
    const xd = labAt(now, BM.xsHm, s.xsDay || '');
    if (xd) { s.xsDay = xd; bmSave(s); try { await bmXs(eng, s, cfg, now, { series, eh: src?.eh || null }); } catch { /* 내일 */ } }
    const why = bmSkip(eng, s, now);
    s.skip = why; bmSave(s);
    if (!why) { await bmMeet(eng, now, { ask, send, q, src }); s = bmLoad(); }
    return s;
  } finally { eng.__bmBusy = false; }
}
export function bmInstall(eng, { on = () => true, every = BM.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__bmOn) return false;
  eng.__bmOn = true;
  const go = () => { try { if (on() && !eng.roOn) bmTick(eng).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 80e3)?.unref?.();
  return true;
}

// ── 📋 요약 (서버 → 폰 · 작게) · 글 [at, who, kind, ko, n, mean, t, 합침?]
const T = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n);
const effT = e => [Math.round(+e?.n || 0), r3(e?.mean), r2(e?.t)];
export function bmSum(cfg = {}, now = Date.now(), s = bmLoad()) {
  const md = bmMode(cfg); if (md === 'off') return { on: 0 };
  const day = labKst(now).day, P = s.posts || [];
  const last = s.last ? { id: T(s.last.id, 16), at: +s.last.at || 0, sum: T(s.last.sum, 120), next: (s.last.next || []).slice(0, BM.nextMax).map(x => [T(x.who, 8), T(x.what, 60), T(x.why, 80), x.q ? 1 : 0]), drop: (s.last.drop || []).slice(0, BM.dropMax).map(d => [T(d.id, 60), d.f ? 1 : 0]), who: (s.last.who || []).slice(0, 6).map(x => T(x, 8)) } : null;
  return {
    on: md === 'board' ? 2 : 1, n: P.filter(p => !p.merged).length, nt: P.filter(p => labKst(+p.pt || 0).day === day).length, nw: bmNew(s).length,
    p: P.slice().sort((a, b) => (+b.pt || 0) - (+a.pt || 0)).slice(0, BM.top).map(p => [+p.at || 0, T(p.who, 8), T(p.kind, 8), T(p.ko || p.what, 40), ...effT(p.effect), p.merged ? 1 : 0]),
    last, run: s.run && now - (+s.run.at || 0) < BM.runMs ? +s.run.at : 0, ex: bmExTags(s, cfg, now),
    xs: Object.values(s.xs || {}).sort((a, b) => (+b.at || 0) - (+a.at || 0)).slice(0, 3).map(x => [T(x.name, 30), ...effT(x.all), ...effT(x.ex), (x.ex?.tags || []).filter(k => Object.hasOwn(BM_XT, k)), Math.round(+x.xn || 0)]),
    skip: T(s.skip, 70), cost: Math.round(bmCost(now)), mn: s.mDay === day ? Math.round(+s.mN || 0) : 0,
    ...(s.err?.at ? { er: [+s.err.at || 0, T(s.err.why, 60)] } : {}), // 🛠 v228.106 마지막 실패 [시각, 이유]
  };
}
const A = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
const num3 = (n, m, t) => [Math.max(0, Math.round(+n || 0)), r3(m), r2(t)];
export function bmIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const L = x.last && typeof x.last === 'object' ? x.last : null;
  return {
    on: x.on === 2 ? 2 : 1, n: Math.round(+x.n || 0), nt: Math.round(+x.nt || 0), nw: Math.round(+x.nw || 0),
    p: A(x.p, BM.top).filter(Array.isArray).map(([at, who, kind, ko, n, m, t, mg]) => [+at || 0, BM_IDS.includes(who) ? who : 'lead', BM_KIND.includes(kind) ? kind : 'hold', T(ko, 40), ...num3(n, m, t), mg ? 1 : 0]),
    last: L ? { id: T(L.id, 16), at: +L.at || 0, sum: T(L.sum, 120), next: A(L.next, BM.nextMax).filter(Array.isArray).filter(a => BM_IDS.includes(a[0])).map(([w, wt, wy, q]) => [w, T(wt, 60), T(wy, 80), q ? 1 : 0]), drop: A(L.drop, BM.dropMax).filter(Array.isArray).map(([d, f]) => [T(d, 60), f ? 1 : 0]), who: A(L.who, 6).filter(w => BM_IDS.includes(w)) } : null,
    run: +x.run || 0, ex: A(x.ex, 3).filter(k => Object.hasOwn(BM_XT, k)),
    xs: A(x.xs, 3).filter(Array.isArray).map(([nm0, n, m, t, xn, xm, xt, tags, c]) => [T(nm0, 30), ...num3(n, m, t), ...num3(xn, xm, xt), A(tags, 3).filter(k => Object.hasOwn(BM_XT, k)), Math.round(+c || 0)]),
    skip: T(x.skip, 70), cost: Math.round(+x.cost || 0), mn: Math.round(+x.mn || 0),
    ...(Array.isArray(x.er) && +x.er[0] > 0 ? { er: [+x.er[0], T(x.er[1], 60)] } : {}),
  };
}
// 3D: 회의 중(또는 끝나고 60초)인지 · 누가 가는지
export function bmMeetNow(v, now = Date.now()) {
  if (!v || !v.on) return { on: false, who: new Set() };
  const L = v.last, on = !!(v.run && now - v.run < BM.runMs) || !!(L && now - L.at >= 0 && now - L.at <= BM.showMs);
  return { on, who: new Set(on ? (L?.who?.length ? L.who : ['lead', 'qual']) : []) };
}
// B1 머리 줄 꼬리: '📌 게시판 n · 마지막 회의 HH:MM'
export function bmHeadText(v) {
  if (!v || !v.on) return '';
  return `📌 게시판 ${v.n} · ${v.last?.at ? `마지막 회의 ${hhmm(v.last.at)}` : '회의 아직'}`;
}
const sg = x => (x == null ? '—' : `${x >= 0 ? '+' : '−'}${Math.abs(+x).toFixed(2)}%`);
const effS = (n, m, t) => `n ${n} · 평균 ${sg(m)} · t ${t ?? '—'}`;
const kst = (t, now) => { const d = labKst(t).day === labKst(now).day; return `${d ? '' : `${labKst(t).day.slice(5).replace('-', '/')} `}${hhmm(t)}`; };
// 🏛 회의실 큰 판 (labui 자세히 · 폰은 서버 값)
export function bmHtml(v, esc = s => String(s), now = Date.now()) {
  const p = (t, c = '') => `<p class="ld-l${c}">${esc(t)}</p>`, box = (t, L) => `<div class="ldi"><b>${esc(t)}</b>${L.map(l => p(l)).join('')}</div>`;
  if (!v) return `<section class="ldsec"><h4>🏛 연구실 회의실</h4>${p('아직 값이 없어요')}</section>`;
  if (!v.on) return `<section class="ldsec"><h4>🏛 연구실 회의실</h4>${p('⚙ 설정에서 꺼져 있어요 (B1 연구실 회의실)')}</section>`;
  let h = `<section class="ldsec"><h4>🗣 마지막 연구 회의</h4>`;
  const L = v.last;
  if (v.run) h += `<div class="lps"><i style="background:#2fbf71"></i>${esc('지금 회의 중…')}</div>`;
  if (L) {
    h += box(`${kst(L.at, now)} · 참석 ${L.who.map(nm).join(' ')}`, [L.sum]);
    if (L.next.length) h += box('➡ 다음 할 일 (그림자 실험만 · 🔬 은호 실험 줄에 메모)', L.next.map(([w, wt, wy, q]) => `${nm(w)} ${wt}${wy ? ` — ${wy}` : ''}${q ? ' · 📥 줄에 넣음' : ''}`));
    if (L.drop.length) h += box('✋ 그만해도 될 길 (제안만 · 자동으로 안 끔)', L.drop.map(([d, f]) => `${d}${f ? ' · 이미 스스로 증명 실패' : ''}`));
  } else h += p(v.on === 2 ? '⚙ 게시판만 (회의는 꺼짐 · AI 0원)' : '아직 회의 전이에요 · 새 글 2개↑ 모이면 (3시간에 한 번 · 하루 4번 · 08~24시)', ' muted');
  h += p(`💰 오늘 회의 ${v.mn}번 · Haiku ${v.cost}원 / ${BM.capKRW}원${v.skip && !v.run ? ` · 지금 안 하는 이유: ${v.skip}` : ''}`, ' muted');
  if (Array.isArray(v.er) && v.er[0] > (L?.at || 0)) h += p(`⚠ 마지막 실패 ${kst(v.er[0], now)} · ${v.er[1]} (30분 뒤 다시 · 오늘 ${BM.capKRW}원 안)`, ' muted'); // 🛠 v228.106
  h += `</section><section class="ldsec"><h4>📌 공용 게시판 (${v.n}개 · 오늘 ${v.nt} · 회의 뒤 새 글 ${v.nw})</h4>`;
  h += v.p.length ? box('최근 8개', v.p.map(([at, w, k, ko, n, m, t, mg]) => `${kst(at, now)} ${BM_KO[k] || k} ${nm(w)} ${ko} · ${effS(n, m, t)}${mg ? ' · 합침' : ''}`)) : p('아직 올라온 글이 없어요 (규리 판정 · 은호 실험 · 보미 새는 곳이 생기면 자동으로)', ' muted');
  if (v.ex.length || v.xs.length) h += box(`✂ ${bmXLabel(v.ex)} 성적 (그림자 실험 숫자만 · 매매 그대로)`, v.xs.length ? v.xs.map(([n0, n, m, t, xn, xm, xt, tags, c]) => `${n0}: 전체 ${effS(n, m, t)} · ${bmXLabel(tags)} ${effS(xn, xm, xt)}${c ? ` (무늬 줄 ${c})` : ''}`) : ['밤 03:10 에 은호·보미 규칙을 다시 셈해요']);
  return h + '</section>';
}
