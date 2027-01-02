// 📉 v202 매수 깔때기: 후보가 훑기 → 회의 → 결재 → 주문까지 어디서 빠지는지 단계마다 셈 (코드 · AI 0원 · 기록만 · 매매 그대로)
//  단계 (후보 하나가 '여기서 빠짐' 하나만 가짐 · 그 앞 단계는 다 통과로 셈)
//   🔭 훑기 → 🚪 회의 전 점검(🛡 보호·공지·같은 후보·🚪 문턱·💸 현금·코드 점검) → 🔟 AI 직원 → 📐 자리·기대 바닥 → 🗣 합의·토론 관문
//   → 🔍 다인 → 🗣 토론 → 🛡 리스크 팀 → 🧑‍💼 승우 → 🎚 확신도·직전 점검 → 💰 크기·현금·주문 → ✅ 체결
//  차선 (따로): 🎯 즉시 회의 · ⚡ 빠른 돌파 · 📐 코드 매수 (신호 → 매수) · 😴 제자리 정리
//  저장: 날짜(한국)마다 한 칸 · 14일 · 단계마다 통과 수 + 빠진 이유 수
import * as S from './store.js';

export const FN = Object.freeze({ key: 'funnel', keepDays: 14, whyMax: 12, ws: 7 });
export const FN_ST = Object.freeze(['scan', 'pre', 'ai', 'setup', 'gate', 'insp', 'debate', 'risk', 'ace', 'conf', 'size', 'fill']);
export const FN_KO = Object.freeze({ scan: '🔭 훑기 후보', pre: '🚪 회의 전 점검', ai: '🔟 AI 직원', setup: '📐 자리·기대 바닥', gate: '🗣 합의·토론 관문', insp: '🔍 다인', debate: '🗣 토론', risk: '🛡 리스크 팀', ace: '🧑‍💼 승우', conf: '🎚 확신도·직전 점검', size: '💰 크기·현금·주문', fill: '✅ 체결' });
export const FN_LANE = Object.freeze({ instant: '🎯 즉시 회의', fast: '⚡ 빠른 돌파', code: '📐 코드 매수', multi: '🧾 여러 코인 결재', near: '⏳ 아깝게 떨어진 코인', desk: '🎯 전담 데스크', hunt: '🔥 급등 사냥', depth: '🌊 호가 깊이' }); // 🌊 v228.46 sig: 충격 한도 넘음 · buy: 줄여서 보냄 · 이유: 호가 얇아 안 삼
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── 저장 ─────────────────────────────────────────────────────────────
export function fnLoad() { try { const s = S.load(FN.key, null); return s && typeof s === 'object' && s.days && typeof s.days === 'object' ? s : { days: {} }; } catch { return { days: {} }; } }
export function fnSave(s, now = Date.now()) {
  try {
    const keep = new Set(Array.from({ length: FN.keepDays }, (_, i) => kstDay(now - i * 86400e3)));
    for (const d of Object.keys(s.days)) if (!keep.has(d)) delete s.days[d];
    S.save(FN.key, s);
  } catch { /* 기록만 */ }
}
const dayOf = (s, now) => (s.days[kstDay(now)] ||= { p: {}, w: {}, ln: {} });
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
// 빠진 이유 표는 단계마다 많아야 FN.whyMax 개 (넘으면 '기타')
const bumpWhy = (w, k, n = 1) => { if (!(k in w) && Object.keys(w).length >= FN.whyMax) k = '기타'; bump(w, k, n); };

// 후보 한 무리 기록: drops = [{ st: 단계(빠진 곳 · null 이면 체결까지), why }]
export function fnRecord(s, drops, now = Date.now()) {
  const d = dayOf(s, now);
  for (const x of drops || []) {
    const k = x?.st ? FN_ST.indexOf(x.st) : FN_ST.length;
    if (k < 0) continue;
    for (let i = 0; i < k; i++) bump(d.p, FN_ST[i]);
    if (k === FN_ST.length) continue;
    if (k === FN_ST.length - 1) { bump(d.p, '_ord'); } // 주문까지는 갔는데 아직 체결 아님 (대기 주문 등)
    bumpWhy((d.w[FN_ST[k]] ||= {}), String(x.why || '?').slice(0, 40));
  }
  return d;
}
// 차선: kind 'sig'(신호·후보) · 'pass'(점검 통과) · 'buy'(체결) · null(이유만) · why(빠진 이유)
export function fnLane(s, lane, kind, why = '', now = Date.now()) {
  const d = dayOf(s, now), l = (d.ln[lane] ||= { sig: 0, pass: 0, buy: 0, w: {} });
  if (kind) bump(l, kind);
  if (why) bumpWhy(l.w, String(why).slice(0, 40));
  return l;
}
// 여러 날 합치기 (오늘 · 7일)
export function fnSum(s, now = Date.now(), days = 1) {
  const out = { p: {}, w: {}, ln: {} };
  for (let i = 0; i < days; i++) {
    const d = s?.days?.[kstDay(now - i * 86400e3)]; if (!d) continue;
    for (const [k, v] of Object.entries(d.p || {})) bump(out.p, k, v);
    for (const [st, w] of Object.entries(d.w || {})) for (const [k, v] of Object.entries(w)) bump((out.w[st] ||= {}), k, v);
    for (const [ln, l] of Object.entries(d.ln || {})) { const o = (out.ln[ln] ||= { sig: 0, pass: 0, buy: 0, w: {} }); for (const k of ['sig', 'pass', 'buy']) o[k] += l[k] || 0; for (const [k, v] of Object.entries(l.w || {})) bump(o.w, k, v); }
  }
  return out;
}
// 단계 줄: [{ st, ko, n(통과), drop(빠짐), pct(빠진 %), why:[[이유, 수]...] }] + 가장 큰 병목
export function fnRows(sum) {
  const rows = [];
  let prev = null;
  for (const st of FN_ST) {
    const n = sum.p[st] || 0, base = prev == null ? n + Object.values(sum.w[st] || {}).reduce((a, b) => a + b, 0) : prev;
    const drop = Math.max(0, base - n), pct = base > 0 ? Math.round(drop / base * 100) : 0;
    rows.push({ st, ko: FN_KO[st], n, base, drop, pct, why: Object.entries(sum.w[st] || {}).sort((a, b) => b[1] - a[1]).slice(0, 2) });
    prev = n;
  }
  const big = rows.filter(r => r.drop > 0).sort((a, b) => b.drop - a.drop || b.pct - a.pct)[0] || null;
  return { rows, big: big?.st || null };
}

// ── 회의 결과 → 후보마다 빠진 곳 ────────────────────────────────────────
//  notes: 회의가 후보마다 남긴 '왜 심사 안 했나' · results: 심사한 후보 · props: 매수 시도 결과 { market: 'buy'|'lowconf'|... } · held: 지금 보유 코인
const CONF_OUT = new Set(['conf', 'lowconf', 'rdrop', 'sufar']);
const OUT_KO = { conf: '승우 확신 < 기준', lowconf: '🎚 확신도 < 문턱', rdrop: '🧨 진짜 하락', sufar: '🛑 손절이 너무 멂', size: '💰 크기·현금 모자람', wallno: '🧱 목표 앞 매도벽', fee: '💸 목표가 비용 못 넘음', spr: '📏 호가÷손절', autopsy: '🔬 손실 부검 규칙', block: '🛡 매수 막힘', late: '⏱ 늦은 신호', latewait: '⏱ 회의 가격 대기', entryoff: '🧭 매수 유형 쉼', s2rest: '😴 새 매매법 쉼', busy: '다른 주문 대기 중', insp: '🔍 다인 직전 거부', inspno: '🔍 다인 직전 거부', timing: '⏱ 타이밍 맛보기' };
export function noteWhy(t = '') {
  t = String(t || '');
  if (/큰 악재|🚫/.test(t)) return ['setup', '🚫 큰 악재'];
  if (/📐 차트 자리 없음/.test(t)) return ['setup', '📐 자리 없음'];
  if (/📐/.test(t)) return ['setup', '📐 기대 < 문턱'];
  if (/🤖 코드 점수/.test(t)) return ['gate', '🤖 코드 점수 1점 이하 (AI 안 부름)']; // 🤖 v226.32
  if (/🚦/.test(t)) return ['gate', '🚦 어차피 못 삼'];
  if (/♻/.test(t)) return ['gate', '♻ 20분 안 같은 결론'];
  if (/앞 순위가 통과/.test(t)) return ['gate', '앞 순위 통과 (결재 안 함)'];
  if (/앞 순위를 🔍/.test(t)) return ['gate', '앞 순위를 다인이 거름'];
  if (/최대 \d+개/.test(t)) return ['gate', '한 회의 심사 수 한도'];
  if (/멈춤|분째|예산/.test(t)) return ['gate', '시간·AI 예산 멈춤'];
  if (/토론 바닥|순위 밖/.test(t)) return ['gate', '🗣 토론 바닥·순위 밖'];
  if (/⭐ 추가/.test(t)) return ['gate', '⭐ 추가 매수 안 됨'];
  return ['gate', '점수 기준 미달'];
}
export function resultDrop(r, passes, prop, held) {
  if (!r) return { st: 'gate', why: '?' };
  if (r.ml && r.decision !== 'BUY') return { st: 'gate', why: `📏 ${String(r.why || '관문 미달').split(' (')[0].replace(/[\d.%−-]+/g, '').trim()}` };
  if (r.reason === 'insp') return { st: 'insp', why: '🔍 다인 안 사기' };
  if (r.reason === 'zocap') return { st: 'ace', why: '🧑‍⚖️ 승우 하루 한도' };
  if (r.reason === 'pskip') return { st: 'gate', why: '🚦 어차피 못 삼' };
  if (r.reason === 'zen') return { st: 'debate', why: r.zen?.dain ? (r.zen.wait ? '다인 🪝 대기' : '다인 관망') : r.decision === 'AVOID' ? '다인 회피' : '다인 관망' };
  if (r.reason === 'risk') { const no = Object.values(r.guard?.team || {}).filter(x => x?.approve === false).length; return { st: 'risk', why: r.riskWhy ? (/^🧱/.test(r.riskWhy) ? '🧱 코드 바닥' : '🛡 리스크 위원회 기각') : no >= 2 ? `리스크 팀 반대 ${no}명` : '🧱 코드 안전장치' }; } // 📝 v229 검토: 승우 전에 멈춤
  if (!passes) {
    const no = Object.values(r.guard?.team || {}).filter(x => x?.approve === false).length;
    if (no >= 2) return { st: 'risk', why: `리스크 팀 반대 ${no}명` };
    return { st: 'ace', why: r.ace?.decision === 'BUY' ? '승우 확신 < 기준' : '승우 관망' };
  }
  if (prop == null) return { st: 'size', why: '주문 안 함 (앞 주문·한도)' };
  if (CONF_OUT.has(prop)) return { st: 'conf', why: OUT_KO[prop] };
  if (prop === 'buy' || prop === 'probe') return held ? { st: null } : { st: 'fill', why: '대기 주문 (아직 안 삼)' };
  return { st: 'size', why: OUT_KO[prop] || String(prop) };
}
// 🔟 v226.22 고침 4: AI 직원이 안 본 후보(ai0) 이유 · 회의 노트(agents outWhy)와 같은 말
export function ai0Why(t = '') {
  t = String(t || '');
  if (/기준.*미달|못 닿아요/.test(t)) return '🔟 기준 미달이라 AI 안 부름';
  if (/자리 \d+개 꽉 참|코인 몫/.test(t)) return '🔟 AI 자리 꽉 참';
  const f = t.match(/앞 (\d+)개만 봐요/); if (f) return `🔟 AI 직원 앞 ${f[1]}개만 봐요`;
  return '🔟 AI 직원 후보 밖';
}
export function meetDrops(res, { passes = () => false, props = {}, held = new Set() } = {}) {
  const out = [], seen = new Set();
  const rs = [res, ...(res?.others || []), ...(res?.extras || [])].filter(r => r?.market && (r.ace || r.reason || r.debate));
  for (const r of rs) { if (seen.has(r.market)) continue; seen.add(r.market); out.push({ m: r.market, ...resultDrop(r, passes(r), props[r.market], held.has(r.market)) }); }
  for (const b of res?.board || []) {
    if (!b?.market || seen.has(b.market)) continue; seen.add(b.market);
    if (b.ai0) { out.push({ m: b.market, st: 'ai', why: ai0Why(res?.notes?.[b.market]) }); continue; } // 🔧 v226.22 고침 4: 회의 노트와 같은 이유
    if (b.hv) { out.push({ m: b.market, st: 'setup', why: '🚫 큰 악재' }); continue; }
    const [st, why] = noteWhy(res?.notes?.[b.market]); out.push({ m: b.market, st, why });
  }
  return out;
}
// 회의 안 열린 이유 (J.addOutcome 마지막 값)
const PRE_KO = { same: '같은 후보·가격 (건너뜀)', gate: '🚪 회의 문턱', cash: '💸 현금 모자람', sim: '시완 관문', nocoin: '후보 없음', autopsy: '🔬 코드 점검', size: '💰 크기 점검', fee: '💸 비용 점검', spr: '📏 호가 점검' };
export const preWhy = reason => PRE_KO[reason] || (reason ? String(reason) : '회의 전 거름');

// ── 화면 ────────────────────────────────────────────────────────────
const pc = x => `${x}%`;
function table(sum, esc) {
  const { rows, big } = fnRows(sum);
  if (!(sum.p.scan > 0)) return '<p class="empty">아직 센 후보가 없어요 (회의가 열리면 쌓여요).</p>';
  const tr = rows.map(r => `<tr${r.st === big ? ' class="bad"' : ''}><td>${r.st === big ? '⚠ ' : ''}${esc(r.ko)}</td><td>${r.n}</td><td>${r.st === 'scan' ? '' : `${r.drop} (${pc(r.pct)})`}</td><td>${r.why.map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr>`).join('');
  const b = rows.find(r => r.st === big);
  return `<table class="mini"><tr><th>단계</th><th>통과</th><th>빠짐</th><th>주된 이유</th></tr>${tr}</table>`
    + (b ? `<p class="note">⚠ 가장 큰 병목: <b>${esc(b.ko)}</b> (${b.drop}개 · ${pc(b.pct)} 빠짐${b.why[0] ? ` · 주로 ${esc(b.why[0][0])}` : ''})${sum.p._ord ? ` · 주문 후 아직 안 산 것 ${sum.p._ord}` : ''}</p>` : '');
}
export function laneLine(sum) {
  const xs = Object.entries(FN_LANE).map(([k, ko]) => { const l = sum.ln[k]; if (!l || !(l.sig || l.buy)) return ''; const w = Object.entries(l.w || {}).sort((a, b) => b[1] - a[1])[0]; return `${ko} ${l.sig}→${l.buy}${w ? ` (주로 ${w[0]})` : ''}`; }).filter(Boolean);
  return xs.length ? `차선: ${xs.join(' · ')}` : '차선: 아직 없음';
}
export function fnCard(s = fnLoad(), now = Date.now(), esc = x => String(x ?? ''), extra = '') {
  const t = fnSum(s, now, 1), w = fnSum(s, now, FN.ws);
  return `<h3>오늘</h3>${table(t, esc)}<p class="note">${esc(laneLine(t))}</p><details><summary>최근 ${FN.ws}일</summary>${table(w, esc)}<p class="note">${esc(laneLine(w))}</p></details>${extra}`;
}
// 📋 현황판 한 줄
export function fnBoardText(s = fnLoad(), now = Date.now()) {
  const t = fnSum(s, now, 1), { rows, big } = fnRows(t), b = rows.find(r => r.st === big);
  return `📉 매수 깔때기 (오늘): 후보 ${t.p.scan || 0} → 결재 ${t.p.ace || 0} → 체결 ${t.p.fill || 0}${b ? ` · 병목 ${b.ko} ${b.pct}%` : ''} · ${laneLine(t)}`;
}

// ── 엔진 메서드 ───────────────────────────────────────────────────────
export const methods = {
  fnS() { return (this.fnState ||= fnLoad()); },
  fnPut() { try { fnSave(this.fnS()); } catch { /* 기록만 */ } },
  // 회의 시작 (훑기 직후): 후보 수
  fnScan(snap) { try { this.fnCur = { at: Date.now(), n0: (snap?.picks || []).length, n1: null, res: null, via: this.via || 'meet' }; this.fnOut = {}; } catch { /* 기록만 */ } },
  // 회의 전 점검을 다 지난 후보 수 (AI 회의 직전)
  fnPre(n) { try { if (this.fnCur) this.fnCur.n1 = n; } catch { /* 기록만 */ } },
  fnMeet(res) { try { if (this.fnCur) this.fnCur.res = res; } catch { /* 기록만 */ } },
  fnProp(res, out) { try { if (res?.market) (this.fnOut ||= {})[res.market] = out || 'buy'; } catch { /* 기록만 */ } },
  // 회의 끝 (finally): 셈 한 번
  fnEnd(lo = null) {
    const c = this.fnCur; this.fnCur = null;
    if (!c || !(c.n0 > 0)) return null;
    try {
      const s = this.fnS(), drops = [], res = c.res && Array.isArray(c.res.board) && c.res.board.length ? c.res : null;
      const n1 = res ? Math.min(c.n0, res.board.length) : 0;
      const why0 = c.res?.reason === 'veto' ? preWhy(c.res.veto?.[0]?.kind || 'autopsy') : res ? '🛡 보호·공지·재토론·문턱·현금' : lo?.at >= c.at ? preWhy(lo.reason) : '회의 안 엶';
      for (let i = 0; i < c.n0 - n1; i++) drops.push({ st: 'pre', why: why0 });
      if (res) {
        const held = new Set((this.st?.positions || []).map(p => p.market));
        drops.push(...meetDrops(res, { passes: r => r?.decision === 'BUY', props: this.fnOut || {}, held }).slice(0, n1));
        const mj = [res, ...(res.others || []), ...(res.extras || [])].filter(r => r?.mj).length;
        if (mj) for (let i = 0; i < mj; i++) fnLane(s, 'multi', 'sig');
        for (const x of res.extras || []) if (x?.mj && held.has(x.market)) fnLane(s, 'multi', 'buy');
      }
      if (c.via === 'instant') fnLane(s, 'instant', 'sig');
      fnRecord(s, drops); this.fnPut();
      return drops;
    } catch { return null; }
  },
  // 차선 체결 셈 (보유가 새로 생기면 한 번) · ⚡ 빠른 돌파 신호 수는 fastScan 이 기록할 때 fnLaneHit('fast', 'sig')
  fnTick(now = Date.now()) {
    try {
      let n = 0; const s = this.fnS();
      for (const p of this.st.positions || []) {
        if (p.fnC) continue; p.fnC = 1; n++;
        if (!(now - (p.openedAt || 0) <= 15 * 60e3)) continue;
        const ln = p.via === 'fast' ? 'fast' : p.via === 'codeLane' ? 'code' : p.via === 'instant' ? 'instant' : null; // 🎯 v212 데스크 체결은 deskTry 가 셈
        if (ln) fnLane(s, ln, 'buy');
      }
      if (n) { this.fnPut(); this.save?.(); }
      return n;
    } catch { return 0; }
  },
  // 🔧 v202 검사: 틱마다 저장하지 않게 60초에 한 번 (회의 끝 fnEnd 는 바로 저장)
  fnLaneHit(lane, kind, why = '', now = Date.now()) { try { fnLane(this.fnS(), lane, kind, why, now); if (now - (this.fnLaneAt || 0) >= 60e3) { this.fnLaneAt = now; this.fnPut(); } } catch { /* 기록만 */ } },
};
// 매수 시도 결과를 깔때기에 남김 (propose 를 한 번 감쌈 · 결과·동작 그대로)
export function fnInstall(P) {
  if (!P || P.propose?.fnW) return;
  const orig = P.propose;
  if (typeof orig !== 'function') return;
  const w = async function (res) { const out = await orig.call(this, res); try { this.fnProp?.(res, out); } catch { /* 기록만 */ } return out; };
  w.fnW = 1; P.propose = w;
}
