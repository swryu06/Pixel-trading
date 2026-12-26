// 🧯 v228.82 B1 하람 · 사고 보고 (코드 시간표 + Haiku 짧은 원인 · 하루 50원 한도)
//  언제: 판 거래가 −1.5R 보다 나쁨 (pct ≤ −1.5 × 처음 손절 폭) · 또는 오늘 실현 손익이 처음으로 −1% 아래 (하루 한 번)
//  2분 안에 (30초마다 봄): 코드가 시간표를 만듦 (산 이유·장치 · 손절선 움직임 · 누가 팔았나 · 값 움직임 · 그사이 오류)
//   → Haiku(claude-haiku-5-5 · effort high · 깊게 생각 · 출력 800 토큰 · 기존 Claude 길 · 장부 LAB_HR) 에 짧은 한국어 원인 + 고칠 점
//   · 하루 50원 넘거나 AI 키·예산 없으면 Haiku 없이 코드 원인만 (보고는 그대로 감)
//  → 텔레그램 · 최근 30개 보관 (기록 탭 🧯 카드 · ☁️ 서버면 폰은 서버 값)
//  매매·설정은 절대 안 바꿈 · 키·토큰은 글에 안 넣음
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { budgetOut } from './dainplan.js';
import { aiSideOut } from './risk.js';
import { scrubKeys } from './redact.js';
import { EXIT_LABEL } from './engine-rules.js';
import { ENTRY_LABEL } from './journal.js';
import { DEV } from './exitwho.js';
import { cwDevices, cwName } from './labcw.js';
import { fromS } from './replay.js';
import { setLabStatus, labKst, LAB_OFF } from './lab.js';

export const HR = Object.freeze({
  key: 'labHrSt', who: 'LAB_HR', model: 'claude-haiku-5-5', effort: 'high', maxTokens: 800, capKRW: 50, estKRW: 3, timeoutMs: 90e3,
  rBad: 1.5, dayPct: -1, keep: 30, loopMs: 30e3, dueMs: 2 * 60e3, lookMs: 6 * 3600e3, perTick: 2, stopKeep: 12, stopPos: 40,
});
const fin = Number.isFinite;
export const hrMode = cfg => (cfg?.labHr === 'off' ? 'off' : 'on');
export function hrLoad() { try { const v = load(HR.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const hrSave = v => { try { if (Array.isArray(v.rep) && v.rep.length > HR.keep) v.rep = v.rep.slice(-HR.keep); save(HR.key, v); } catch { /* 기록만 */ } return v; };
export function hrCost(now = Date.now()) { try { return +load('aicost', {})?.[labKst(now).day]?.[HR.who] || 0; } catch { return 0; } }
const hhmm = t => new Date(+t + 9 * 3600e3).toISOString().slice(11, 16);
const won = n => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(+n || 0)).toLocaleString('ko-KR')}원`;
const sg = x => `${x >= 0 ? '+' : '−'}${Math.abs(+x).toFixed(2)}%`;

// ── 언제 (순수)
export function hrR(t) { const sp = +t?.stopPct0; return sp > 0 && fin(+t?.pct) ? +t.pct / sp : null; }
export const hrBigLoss = t => !!t && !t.gone && t.mode !== 'hand' && (() => { const r = hrR(t); return r != null && r <= -HR.rBad; })();
// 오늘 실현 손익 % (하루 시작 자산 어림 = 지금 자산 − 오늘 실현)
export function hrDayPct(eng) {
  const d = eng?.st?.day || {}, real = +d.realized || 0; let eq = 0;
  try { eq = +eng.equity?.() || 0; } catch { eq = 0; }
  const base = eq - real; return base > 0 ? real / base * 100 : null;
}

// ── 손절선 움직임 기억 (30초마다 보유를 봄 · 바뀐 것만)
export function hrSnapStops(eng, now = Date.now()) {
  const M = (eng.__hrStops ||= new Map());
  for (const p of eng?.st?.positions || []) {
    if (!p?.id || !(+p.stop > 0)) continue;
    const a = M.get(p.id) || [], last = a.at(-1);
    if (!last || Math.abs(last[1] / +p.stop - 1) > 1e-6) { a.push([now, +p.stop]); M.set(p.id, a.slice(-HR.stopKeep)); }
  }
  if (M.size > HR.stopPos) for (const k of [...M.keys()].slice(0, M.size - HR.stopPos)) M.delete(k);
  return M;
}

// ── 코드 시간표 (순수 · 거래 한 건)
export function hrTimeline(t, { stops = [], errs = [], bars = null } = {}) {
  const o = Date.parse(t.opened), c = Date.parse(t.at), e = +t.entry, x = +t.exit, L = [];
  const nm = String(t.name || t.market || '').slice(0, 16);
  const dev = cwDevices(t).filter(k => !k.startsWith('x:') && !k.startsWith('r:')).map(cwName).slice(0, 6);
  L.push(`${fin(o) ? hhmm(o) : '?'} 매수 ${nm} ${e > 0 ? Math.round(e).toLocaleString() : '?'}원 · 길 ${ENTRY_LABEL[t.via] || t.via || '정기 회의'}${dev.length > 1 ? ` · 장치 ${dev.slice(1).join(', ')}` : ''}${fin(+t.conf) ? ` · 확신 ${t.conf}` : ''}${t.thesis ? ` · 이유: ${String(t.thesis).slice(0, 80)}` : ''}`);
  if (+t.stopPct0 > 0 && e > 0) L.push(`  처음 손절선 −${t.stopPct0}% (${Math.round(e * (1 - t.stopPct0 / 100)).toLocaleString()}원)${+t.targetPct0 > 0 ? ` · 목표 +${t.targetPct0}%` : ''}`);
  for (const [at, s] of (stops || []).slice(1, 8)) L.push(`${hhmm(at)} 손절선 → ${Math.round(s).toLocaleString()}원${e > 0 ? ` (${sg((s / e - 1) * 100)})` : ''}`);
  if (bars?.length && e > 0) {
    const lo = Math.min(...bars.map(b => +b.l)), hi = Math.max(...bars.map(b => +b.h));
    L.push(`  보유 중 값: 최저 ${sg((lo / e - 1) * 100)} · 최고 ${sg((hi / e - 1) * 100)}`);
  } else if (fin(+t.maxPct)) L.push(`  보유 중 최고 ${sg(+t.maxPct)}`);
  for (const r of (errs || []).slice(0, 4)) L.push(`${hhmm(r.at)} 오류: ${r.m}`);
  const who = t.xw?.d ? DEV[t.xw.d] || t.xw.d : '';
  L.push(`${fin(c) ? hhmm(c) : '?'} 매도 ${x > 0 ? Math.round(x).toLocaleString() : '?'}원 · ${EXIT_LABEL[t.why] || t.why || '?'}${t.restWhy ? ` (마지막 ${EXIT_LABEL[t.restWhy] || t.restWhy})` : ''}${who ? ` · 정한 장치 ${who}` : ''}${t.xw?.r && t.xw.r !== t.xw.d ? ` · 손절선 올린 장치 ${DEV[t.xw.r] || t.xw.r}` : ''}${fin(+t.overStop) ? ` · 손절선보다 ${t.overStop}% 아래 체결` : ''}${fin(+t.lagS) ? ` · 신호→체결 ${t.lagS}초` : ''}`);
  L.push(`  결과 ${sg(+t.pct || 0)} (${won(t.pnl)}${hrR(t) != null ? ` · ${hrR(t).toFixed(2)}R` : ''}) · 보유 ${Math.round(+t.holdMin || 0)}분 · ${t.mode === 'live' ? '실전' : '모의'}`);
  return L.map(s => scrubKeys(s).slice(0, 220));
}
// 코드만의 원인 (Haiku 없을 때도 · 순수)
export function hrCodeCause(t) {
  const out = [], sp = +t.stopPct0, r = hrR(t);
  if (fin(+t.overStop) && +t.overStop > 0.3) out.push(`손절선보다 ${t.overStop}% 아래서 팔림 (급락·체결 지연)`);
  if (fin(+t.lagS) && +t.lagS > 20) out.push(`손절 신호 뒤 ${t.lagS}초 만에 팔림 (매도 실패·재시도)`);
  if (r != null && sp > 0 && r <= -HR.rBad && !['stop', 'trailstop', 'bestop'].includes(t.why)) out.push(`손절선 아닌 '${EXIT_LABEL[t.why] || t.why}'로 −${Math.abs(r).toFixed(1)}R (손절선이 안 걸렸거나 늦음)`);
  if (fin(+t.maxPct) && +t.maxPct <= 0.1) out.push('산 뒤 한 번도 못 오름 (꼭대기 매수 의심)');
  if (t.gone) out.push('계좌에 이미 없음 (손으로 판 것)');
  return out.length ? out : ['큰 갭 하락 · 손절선 밖 급락 (코드로는 더 못 봄)'];
}

// ── Haiku (기존 Claude 길 · 장부 LAB_HR)
export const HR_SCHEMA = { type: 'object', properties: { cause: { type: 'string' }, fixes: { type: 'array', items: { type: 'string' } } }, required: ['cause', 'fixes'], additionalProperties: false };
export function hrSkip(eng, now = Date.now(), cost = hrCost(now)) {
  const cfg = eng?.cfg || {}, day = eng?.st?.day || {};
  if (hrMode(cfg) === 'off') return '꺼짐';
  if (!eng?.llm?.ready) return 'AI 키 없음';
  if (cost + HR.estKRW > HR.capKRW) return `오늘 ${HR.capKRW}원 다 씀`;
  try { if (budgetOut(day, cfg)) return 'AI 하루 예산 다 씀'; if (aiSideOut(day, cfg)) return '곁 일 몫 다 씀'; } catch { /* 그대로 */ }
  return '';
}
export async function hrAsk(eng, { system, user }) {
  const r = await eng.llm.ask({ system, user, schema: HR_SCHEMA, model: HR.model, effort: HR.effort, think: 'adaptive', maxTokens: HR.maxTokens, who: HR.who, bill: HR.who, side: true, timeoutMs: HR.timeoutMs });
  return r?.json ?? null;
}
export function hrPrompt(kind, lines, code) {
  return {
    system: '당신은 B1 사고 보고 담당 하람입니다. 빗썸 원화 코인 단타 앱의 큰 손실 하나를 코드가 만든 시간표로만 봅니다. 숫자를 지어내지 말고 시간표에 있는 것만 근거로, 원인 한두 문장(cause · 120자 안)과 고칠 점 최대 3개(fixes · 각 60자 안 · 어떤 장치·설정을 어떻게)를 한국어로 짧게 답하세요. 확실하지 않으면 그렇다고 말하세요.',
    user: `${kind}\n시간표:\n${lines.join('\n')}\n코드가 본 원인 후보: ${code.join(' · ')}`,
  };
}

// ── 보고 한 건 만들기
export async function hrReport(eng, { kind, t = null, lines = [], code = [], now = Date.now(), ask = hrAsk } = {}) {
  let cause = '', fixes = [], ai = 0, skip = hrSkip(eng, now);
  if (!skip) {
    try {
      const j = await ask(eng, hrPrompt(kind, lines, code));
      if (j && typeof j.cause === 'string' && j.cause.trim()) { cause = j.cause.trim(); fixes = (Array.isArray(j.fixes) ? j.fixes : []).filter(s => typeof s === 'string' && s.trim()).slice(0, 3); ai = 1; } else skip = 'AI 답 못 읽음';
    } catch (e) { skip = `AI 실패: ${String(e?.message || e).slice(0, 30)}`; }
  }
  if (!cause) cause = code.join(' · ');
  const clean = s => scrubKeys(String(s)).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  return { at: now, kind, ...(t ? { pid: t.pid ?? null, m: String(t.market || '').slice(0, 20), nm: String(t.name || t.market || '').slice(0, 16), pct: +(+t.pct || 0).toFixed(2), pnl: Math.round(+t.pnl || 0), r: hrR(t) != null ? +hrR(t).toFixed(2) : null } : {}), cause: clean(cause).slice(0, 200), fixes: fixes.map(s => clean(s).slice(0, 80)), lines: lines.slice(0, 14).map(s => clean(s).slice(0, 160)), ai, ...(skip && !ai ? { skip: String(skip).slice(0, 40) } : {}) };
}
export function hrText(r) {
  const head = r.nm ? `🧯 하람 사고 보고 · ${r.nm} ${sg(r.pct)} (${won(r.pnl)}${r.r != null ? ` · ${r.r}R` : ''})` : `🧯 하람 사고 보고 · ${r.kind}`;
  return [head, `원인: ${r.cause}${r.ai ? '' : ' (코드)'}`, ...(r.fixes.length ? ['고칠 점:', ...r.fixes.map(f => `· ${f}`)] : []), '— 시간표 —', ...r.lines.slice(0, 10)].join('\n');
}

// ── 30초마다
export async function hrTick(eng, { now = Date.now(), trades = [], errs = () => [], bars = null, ask = hrAsk, send = tgSend } = {}) {
  const cfg = eng?.cfg || {};
  if (hrMode(cfg) === 'off') { setLabStatus('report', 'off', LAB_OFF); return null; }
  const M = hrSnapStops(eng, now);
  if (eng.__hrBusy) return null;
  const v = hrLoad(), seen = new Set(Array.isArray(v.seen) ? v.seen : []);
  // 처음 켤 땐 예전 거래로 보고하지 않음 (지금부터)
  if (!v.from) { v.from = now; hrSave(v); }
  const todo = [];
  for (const t of Array.isArray(trades) ? trades : []) {
    const c = Date.parse(t?.at), id = `${t?.pid ?? ''}:${t?.at}`;
    if (!fin(c) || c < +v.from - HR.dueMs || now - c > HR.lookMs || seen.has(id) || !hrBigLoss(t)) continue;
    todo.push([id, t]);
  }
  const dp = hrDayPct(eng), dk = labKst(now).day;
  const dayHit = dp != null && dp <= HR.dayPct && v.dayX !== dk;
  if (!todo.length && !dayHit) { hrStatus(cfg, v); return v; }
  eng.__hrBusy = true;
  try {
    let ER = []; try { ER = (errs() || []).filter(e => e && e.k !== 'net' && e.k !== 'warn').map(e => ({ at: +e.at || Date.parse(e.t) || 0, m: scrubKeys(String(e.m || e.msg || '')).slice(0, 80) })).filter(e => e.at > 0); } catch { ER = []; }
    for (const [id, t] of todo.slice(0, HR.perTick)) {
      seen.add(id);
      const o = Date.parse(t.opened), c = Date.parse(t.at);
      let B = null; try { B = bars ? await bars(eng, t, now) : null; } catch { B = null; }
      const lines = hrTimeline(t, { stops: M.get(t.pid) || [], errs: ER.filter(e => e.at >= o - 60e3 && e.at <= c + 60e3), bars: B });
      const rep = await hrReport(eng, { kind: `큰 손실 (${hrR(t).toFixed(2)}R)`, t, lines, code: hrCodeCause(t), now, ask });
      const w = hrLoad(); (w.rep ||= []).push(rep); w.seen = [...seen].slice(-100); hrSave(w);
      try { send(hrText(rep), `hr:${id}`, cfg); } catch { /* 알림만 */ }
    }
    if (dayHit) {
      const w = hrLoad(); w.dayX = dk; hrSave(w);
      const today = (Array.isArray(trades) ? trades : []).filter(t => t && !t.gone && labKst(Date.parse(t.at)).day === dk).slice(-8);
      const lines = [`오늘 실현 손익 ${sg(dp)} (−1% 넘음) · 오늘 판 거래 ${today.length}건`, ...today.map(t => `${hhmm(Date.parse(t.at))} ${String(t.name || t.market || '').slice(0, 12)} ${sg(+t.pct || 0)} · ${EXIT_LABEL[t.why] || t.why} · ${ENTRY_LABEL[t.via] || t.via || '정기 회의'}`)];
      const loss = today.filter(t => +t.pct < 0), code = [loss.length ? `손실 ${loss.length}건 중 손절 ${loss.filter(t => ['stop', 'trailstop'].includes(t.why)).length}` : '손실 거래 없음 (보유 평가 손실?)'];
      const rep = await hrReport(eng, { kind: `하루 손익 ${sg(dp)}`, lines, code, now, ask });
      const w2 = hrLoad(); (w2.rep ||= []).push(rep); hrSave(w2);
      try { send(hrText(rep), `hr:day:${dk}`, cfg); } catch { /* 알림만 */ }
    }
    const w = hrLoad(); w.seen = [...seen].slice(-100); hrSave(w);
  } finally { eng.__hrBusy = false; }
  const out = hrLoad(); hrStatus(cfg, out); return out;
}
export function hrStatus(cfg, v = hrLoad()) {
  if (hrMode(cfg) === 'off') return setLabStatus('report', 'off', LAB_OFF);
  const r = (v.rep || []).at(-1);
  return setLabStatus('report', 'work', `🟢 근무 중 · 보고 ${(v.rep || []).length}${r ? ` · 마지막 ${hhmm(r.at)}` : ' · 큰 손실 없음'}`);
}
// 보유 중 값 (1분봉 · 저장 먼저 · 없으면 빗썸 봉 1번)
export async function hrBars(eng, t) {
  const o = Date.parse(t.opened), c = Date.parse(t.at); if (!fin(o) || !fin(c)) return null;
  try {
    const tf = eng?.tfCache;
    if (tf && (await tf.init()) !== false) { const B = fromS(await tf.load(t.market, 1, c + 60e3, false), { from: o, to: c + 60e3 }); if (B?.length) return B; }
  } catch { /* 없음 */ }
  return null;
}
export function hrInstall(eng, { on = () => true, trades = () => [], errs = () => [], every = HR.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__hrOn) return false;
  eng.__hrOn = true;
  const go = () => { try { if (on() && !eng.roOn) hrTick(eng, { trades: trades(), errs, bars: hrBars }).catch(() => {}); } catch { /* 다음 번 */ } };
  setI(go, every); setTimeout(go, 30e3)?.unref?.();
  return true;
}

// ── 📋 · 🧯 카드 (서버 → 폰)
// 🔧 Wave 2 검사: 서버 → 폰은 max 바이트 안으로 (makeEmit 16000 넘는 st 는 통째로 버림 → 포지션·현금도 같이 사라짐)
//  max 주면 원인 120 · 고칠 점 3×60 · 줄 3×80 으로 줄이고 그래도 넘으면 오래된 보고부터 뺌
export const HR_EMIT_MAX = 6000; // 🔧 v228.83 바이트로 셈 (한글 글자당 3바이트 · 스트림 한 줄 16KB 는 바이트)
const hrB = o => new TextEncoder().encode(JSON.stringify(o)).length;
export function hrSum(cfg = {}, v = hrLoad(), now = Date.now(), { max = 0 } = {}) {
  if (hrMode(cfg) === 'off') return { on: 0 };
  const sl = max > 0, cN = sl ? 120 : 200, fN = sl ? 60 : 80, lK = sl ? 3 : 10, lN = sl ? 80 : 120;
  const o = { on: 1, cost: Math.round(hrCost(now)), rep: (v.rep || []).slice(-HR.keep).map(r => ({ at: +r.at || 0, k: String(r.kind || '').slice(0, 30), nm: String(r.nm || '').slice(0, 16), pct: fin(+r.pct) ? +r.pct : null, pnl: Math.round(+r.pnl || 0), r: fin(+r.r) ? +r.r : null, c: String(r.cause || '').slice(0, cN), f: (r.fixes || []).slice(0, 3).map(s => String(s).slice(0, fN)), l: (r.lines || []).slice(0, lK).map(s => String(s).slice(0, lN)), ai: r.ai ? 1 : 0 })) };
  if (sl) { let n = hrB(o); while (n > max && o.rep.length) { n -= hrB(o.rep[0]) + 1; o.rep.shift(); } }
  return o;
}
export function hrIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const s = (a, n) => String(a ?? '').replace(/[<>]/g, '').slice(0, n);
  return { on: 1, cost: Math.round(+x.cost || 0), rep: (Array.isArray(x.rep) ? x.rep : []).filter(r => r && typeof r === 'object').slice(-HR.keep).map(r => ({ at: +r.at || 0, k: s(r.k, 30), nm: s(r.nm, 16), pct: fin(+r.pct) && r.pct !== null ? +r.pct : null, pnl: Math.round(+r.pnl || 0), r: r.r != null && fin(+r.r) ? +r.r : null, c: s(r.c, 200), f: (Array.isArray(r.f) ? r.f : []).slice(0, 3).map(a => s(a, 80)), l: (Array.isArray(r.l) ? r.l : []).slice(0, 10).map(a => s(a, 120)), ai: r.ai ? 1 : 0 })) };
}
export function hrLines(x) {
  const v = hrIn(x); if (!v) return [];
  if (!v.on) return ['🧯 하람 사고 보고: 꺼짐'];
  const r = v.rep.at(-1);
  return [`🧯 하람 사고 보고 ${v.rep.length}개${r ? ` · 마지막 ${hhmm(r.at)} ${r.nm || r.k} ${r.pct != null ? sg(r.pct) : ''}` : ' · 아직 없음 (−1.5R · 하루 −1% 때만)'} · Haiku 오늘 ${v.cost}원/${HR.capKRW}원`];
}
export function hrHtml(x, esc = s => String(s)) { try { const L = hrLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
// 기록 탭 카드: 최근 30개 (새 것부터 · 접기)
export function hrCardHtml(x, esc = s => String(s)) {
  try {
    const v = hrIn(x);
    if (!v) return '<p class="empty">서버 값을 기다려요</p>';
    if (!v.on) return '<p class="empty">⚙ 🧯 하람 사고 보고가 꺼져 있어요</p>';
    if (!v.rep.length) return `<p class="empty">아직 보고 없음 · 판 거래가 −${HR.rBad}R 보다 나쁘거나 하루 손익이 ${HR.dayPct}% 아래로 가면 2분 안에 써요</p>`;
    return [...v.rep].reverse().map(r => `<details class="pr"><summary><b>${esc(new Date(r.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))}</b> ${esc(r.nm || r.k)} ${r.pct != null ? esc(sg(r.pct)) : ''}${r.r != null ? ` · ${esc(r.r)}R` : ''} <small class="muted">${esc(r.c.slice(0, 60))}</small></summary><p class="note">원인${r.ai ? ' (Haiku)' : ' (코드)'}: ${esc(r.c)}</p>${r.f.length ? `<p class="note">고칠 점: ${r.f.map(esc).join(' · ')}</p>` : ''}<p class="note"><small>${r.l.map(esc).join('<br>')}</small></p></details>`).join('');
  } catch { return ''; }
}
