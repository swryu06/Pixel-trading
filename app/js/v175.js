// 🌏 v175 묶음 (엔진에 붙는 것 · 카드 · 📸 줄 · ⚙ 칸): 김프 · 큰 경제 일정 쉬기 · 비용 문턱 학습 · 전체 코인 1단계 훑기 · 잘 맞는 조합 ×1.5
//  모두 코드 · AI 0원 · 어떤 오류도 매매로 안 넘어옴 (실패하면 예전대로)
import { soOf } from './cnbase.js'; // 🔓 v228.x 점수판 줄 자리 출처 so
import { load, storeIssue } from './store.js';
import { preds, trades as jTrades } from './journal.js';
import { bnAll } from './binance.js';
import { snapshot } from './market.js';
import * as K from './kimp.js';
import * as M from './macro.js';
import * as F from './feelearn.js';
import * as C from './combo.js';
import { wideLog, wideOn, wideMin, WS } from './widescan.js';
import { poolC, pairOf, barCrit, liveRows } from './proof175.js';
import { dailyLoad, poolOf, REGS, REG_KO } from './scorebar.js';
import { hbMeet, hbTick } from './holdbook.js'; // 🔭🧱 v228.89 관망 성적표 · 저항 완화 연습 (회의 끝 기록 · 10분마다 채점)
import { ncTeam } from './newscat.js'; import { rgTeam } from './regime.js'; // 📰🧭 v228.46
import { apTeam } from './labap.js'; import { blTeam } from './barlow.js'; // 📉 v228.98 낮춘 기준 회의 줄 brl:1
import { ubTeam } from './unblock.js'; // 🚪 v228.97 점수판 줄 ub (회의 막힘 풀기가 바꾼 회의)
import { zcTeam } from './scorezc.js'; /* ⚖ v228.x 점수판 줄 zcT */ import { wkTeam } from './wgtkeep.js'; import { lmTeam } from './learnmore.js'; // ⚖️📐 v228.92 점수판 줄 wk·wkD · lmS (학습 공식 그림자 점수)

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const N = v => (v != null && v !== '' && fin(+v) ? String(+v) : '—');
const cls = v => (v > 0 ? 'up' : v < 0 ? 'down' : '');
const pct = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const MODE_KO = { auto: '자동', shadow: '그림자', off: '끔' };
const won = n => Math.round(n || 0).toLocaleString();
const row = (ko, p) => `<tr><td>${esc(ko)}</td><td>${N(p?.n)}</td><td>${N(p?.B)}</td><td class="${cls(p?.mean)}">${pct(p?.mean)}</td><td>${+p?.B >= 2 ? sgn(p.t) : '—'}</td></tr>`;
const head = first => `<tr><th>${esc(first)}</th><th>묶음</th><th>날짜</th><th>날짜 평균</th><th>t</th></tr>`;
const stOf = (s, mode) => (mode === 'off' ? '⚙ 끔 (예전대로)' : s?.on ? `<b>켜짐</b>${mode !== 'auto' ? ' (⚙ 그림자: 실제론 안 씀)' : ''}` : `꺼짐 (증명 전 · 아무것도 안 바뀜)${s?.up ? ` · 통과 ${s.up}/2` : ''}`);

// ── 엔진 ────────────────────────────────────────────────────────────────
export const methods = {
  // 🌏 pollAll 이 방금 성공한 뒤에만 (엔진 같은 자리): 바이낸스 전체 가격 한 번 · 빗썸은 받은 시세 그대로 (기다리지 않음)
  //  빗썸 시세가 15초보다 묵었으면 안 함 (바이낸스와 시각이 어긋나 '바이낸스 먼저'처럼 보이는 착시) · 기록 시각 = 빗썸 시세 시각
  //  이번 1분 거래대금(acc)이 안 바뀐 코인 = 체결 없음 → 급등·늦음 표시 안 함
  kimpPollTick(now = Date.now()) {
    try {
      if (K.kpMode(this.cfg) === 'off') return;
      const last = this.polls?.at(-1), prev = this.polls?.at(-2), px = last?.px; if (!px || !(now - last.at >= 0 && now - last.at <= K.KP.pxAgeMs)) return;
      const quiet = prev?.acc && last.acc ? Object.fromEntries(Object.keys(px).filter(m => prev.acc[m] != null && last.acc[m] === prev.acc[m]).map(m => [m, 1])) : null;
      K.kimpPoll(last.usdt > 0 ? { ...px, 'KRW-USDT': last.usdt } : px, o => bnAll(o), now, last.at, quiet).catch(() => {}); // 🌏 v226.15 테더 시세는 따로 받음
    } catch { /* 김프는 매매와 무관 */ }
  },
  // 10분마다: 🌏 김프 증명 · 💸 비용 문턱 · ✖ 조합 → 바뀌면 한 줄 (⚙ 그림자면 기록 줄만)
  v175Tick(now = Date.now(), force = false) {
    if (!force && now - (this.v175Polled || 0) < 10 * 60e3) return null;
    this.v175Polled = now;
    const out = [];
    try { hbTick(this, now); } catch { /* 🔭🧱 v228.89 관망 성적표 채점 (기다리지 않음 · 🧱 실전·되돌림은 사무실 한 줄) */ }
    const hold = !!(storeIssue.bigHold || storeIssue.bad?.preds); // 🔧 v183: 큰 저장소를 못 연 동안·예측 기록이 깨진 동안은 🌏 · 💸 날짜를 닫지 않음 (일부 기록으로 닫으면 영영 빠짐 · ✖ 조합은 거래 일지라 계속)
    let list = null; if (!hold) try { list = preds(); } catch { return null; }
    const say = (who, t, mode) => { if (mode === 'auto') this.ui.say(who, t); else this.log(`${t} (그림자: 실제론 안 바뀜)`, who); };
    if (!hold) try { for (const c of K.kimpTick(this.cfg, list, now).changes) { say('DIANA', K.kpText(c), c.mode); out.push(c); } } catch { /* 예전대로 */ }
    if (!hold) try { for (const c of F.flTick(this.cfg, list, now).changes) { say('GUARD', F.flText(c), c.mode); out.push(c); } } catch { /* 예전대로 */ }
    try { for (const c of C.comboTick(this.cfg, jTrades(), now).changes) { say('ACE', C.cbText(c), c.mode); out.push(c); } } catch { /* 예전대로 */ }
    return out;
  },
  // 🔭 snapshot 에 넘길 것: 5·15분 전 가격 (엔진 1분 시세) · 김프 숫자 · 증명된 '바이낸스 먼저' 가점
  v175Wide(now = Date.now()) {
    try {
      const h = this.polls || [], at = m => h.find(p => now - p.at <= (m + 1.5) * 60e3)?.px || null;
      return { px5: at(5), px15: at(15), kpf: m => K.premFeat(m, now), bonus: K.kpOn(this.cfg, 'bon') };
    } catch { return null; }
  },
  // 🌏 회의 후보에 김프 숫자 붙이기 + (증명 + ⚙ 자동이면) 벌점·가점
  v175Picks(snap, now = Date.now()) {
    try {
      if (K.kpMode(this.cfg) === 'off' || !snap?.picks?.length) return;
      for (const p of snap.picks) { const x = K.premFeat(p.market, now); if (x) p.kp = x; }
      const r = K.kimpApply(snap.picks, this.cfg, undefined, !!this.softLet?.('kimp', now));
      if (r.soft?.length) { const m = (this.kpSoftM ||= {}); for (const p of r.soft) m[p.market] = now + 20 * 60e3; this.ui.say('DIANA', `🌏 ${r.soft.map(p => `${p.name}(김프 15분 ${sgn(p.kp?.dm15)}%p)`).join(', ')}: 김프가 갑자기 뛴 코인 → 빼지 않고 후보 맨 뒤 · 사면 🟠 절반 크기`); } // 🟠 v228.43
      if (r.cut.length) this.ui.say('DIANA', `🌏 ${r.cut.map(p => `${p.name}(김프 15분 ${sgn(p.kp?.dm15)}%p)`).join(', ')}: 김프가 갑자기 뛴 코인은 기록상 덜 올라 회의 후보에서 빼요 (증명됨).`);
      if (r.up.length) this.log(`🌏 바이낸스 먼저 오르고 빗썸이 늦은 코인을 회의 후보 앞으로: ${r.up.map(p => p.name).join(', ')} (증명됨)`, 'DIANA');
      snap.picks = r.picks;
    } catch { /* 예전 후보 그대로 */ }
  },
  // 회의 화면 결과(계산 보기)에 김프 한 줄
  v175Res(res, snap) { try { const kp = Object.fromEntries((snap?.picks || []).filter(p => p.kp).map(p => [p.market, p.kp])); if (Object.keys(kp).length) res.kp = kp; } catch { /* 표시만 */ } try { hbMeet(res, snap, this.cfg); } catch { /* 🔭 v228.89 관망 성적표 기록만 */ } },
  // 점수판 줄: 24시간 거래대금(억 원 · 💸 비용 문턱 규모)
  v175Team(snap, market) { let a = {}; try { a = { ...ncTeam(market), ...rgTeam(market), ...wkTeam(market), ...lmTeam(market), ...blTeam(), ...apTeam(market), ...ubTeam(market), ...zcTeam(market) }; } catch { a = {}; } try { const so = soOf(snap?.sgM, market); if (so) a.so = so; } catch { /* 🔓 v228.x 자리 출처 (🤝 바탕 출처별이 배움) */ } /* 📰🧭 v228.46 nc·ncD·mg·mgD 그림자 칸 */ try { const v = snap?.picks?.find(p => p.market === market)?.ticker?.value24hKRW; return fin(+v) && v > 0 ? { v24: rnd(v / 1e8, 1), ...a } : a; } catch { return a; } },
  // 📅 지금 쉬는 창이면 이유 (block 이 부름 · 보유·손절·매도는 block 을 안 거침)
  macroBlock(now = Date.now()) { try { this.macroHit = M.macroNow(this.cfg, now); if (this.macroHit && this.softLet?.('econ', now)) { this.macroHit = null; return ''; } return this.macroHit ? M.macroWhy(this.macroHit) : ''; } catch { this.macroHit = null; return ''; } }, // 🟠 v228.43 ⚙ softGate 자동: 막지 않음 (주문 때 ×0.5)
  // 📅 쉬는 동안 15분에 한 번: 회의라면 올라갔을 1등을 '샀다면' 유령으로 (시세만 · AI 0원)
  async macroSkip(ph, e = this.macroHit, now = Date.now()) {
    if (!e || this.down || this.cfg.mode === 'hand' || this.busy || now - (this.macroAt || 0) < M.MACRO.ghostEveryMin * 60e3) return null;
    this.macroAt = now; this.busy = true;
    try {
      // 정기 분석과 같은 코인 범위 (🤖 오토 모드 고른 코인) · ghost: 🎲 시완 추천 기억(riMemo)·새 장면 기록·🔭 요청 수 기록은 안 건드림
      const scanCfg = this.autoOn && this.st.auto?.coins?.length ? { ...this.cfg, favorites: this.st.auto.coins, coinMode: 'only' } : this.cfg;
      const snap = await snapshot(this.api, scanCfg, () => {}, { minutesLeft: ph.minutesLeft, hourValue: this.hourValues?.() || null, focus: [], wide: this.v175Wide?.(now), ghost: true });
      const top = (snap.picks || []).find(p => !this.st.positions.some(x => x.market === p.market)) || null;
      return top ? M.macroGhost(this.ghostOf(top), e, now) : null;
    } catch { return null; } finally { this.busy = false; }
  },
  // 💸 매수 직전 비용 문턱 (거래 규모별 · ⚙ 자동일 때만 배운 값)
  feeMinFor(pick) { try { return F.feeMin(this.cfg, pick?.ticker?.value24hKRW); } catch { return F.FL.base; } },
  // ✖ 매수 직전 조합 크기 배수
  //  baseG = 점수대 크기 몫(scoreCut) · risk = 다른 위험 줄이기가 걸림 (그땐 ×1)
  //  🔧 v178: 🛑 브레이크(실제 기준 > 기본 기준) · ⭐ 가산점 꺼짐이면 ×1
  comboFor(res, sb, probe, held, baseG, risk = false) {
    try {
      const needBase = fin(res?.needBase) ? res.needBase : null;
      const brake = +res?.bar?.add > 0 || (fin(res?.need) && needBase != null && res.need > needBase + 1e-9);
      let starOff = false; try { starOff = typeof this.starOn === 'function' && !this.starOn(); } catch { starOff = true; }
      return C.comboX(this.cfg, { regime: res?.regime, total: sb?.total, needBase, baseG, probe: !!probe, held: !!held, risk: !!risk || !!(res?.od && res.og === 0), brake, starOff, nToday: C.todayX(jTrades(), this.st.positions) }); // 🗣 v188 옛 관문 밖 후보(od · og 0)는 ×1.5 안 씀 (조합 증명 밖)
    } catch { return null; }
  },
};

// ── 계산 보기 한 줄 (main.js) ──────────────────────────────────────────────
export const kpCalc = (r, market) => { try { const x = r?.kp?.[market]; return x ? [K.kpLine(x)] : []; } catch { return []; } };
// 📅 위쪽 칩 (쉬는 중이면 글 · 아니면 '')
export const macroChipText = (cfg, now = Date.now()) => { try { const e = M.macroNow(cfg, now); return e ? M.macroChip(e) : ''; } catch { return ''; } };
// ⚡ v178 1초 화면: 일정 글을 매초 다시 읽지 않음 (분 · 켬/끔 · 일정 글이 같으면 지난 값 · 쉬는 창은 분 단위라 결과가 같음)
let mcMemo = { k: null, v: '' };
export function macroChipNow(cfg, now = Date.now()) {
  const k = `${Math.floor(now / 60e3)}|${cfg?.macroOn}|${typeof cfg?.macroList === 'string' ? cfg.macroList : ''}`;
  if (mcMemo.k !== k) mcMemo = { k, v: macroChipText(cfg, now) };
  return mcMemo.v;
}

// ── 카드 ────────────────────────────────────────────────────────────────
export function v175Card(cfg = {}, list = preds(), trades = jTrades(), now = Date.now()) {
  const parts = [];
  // 🌏 김프
  try {
    const km = K.kpMode(cfg), st = K.kpState(), mk = K.premMarket(now), D = liveRows(list, st.days, st.last, now, K.kpCell);
    const S = poolC(D, ['s']), L = poolC(D, ['l']), O = poolC(D, ['o']), vs = pairOf(S, O), vl = pairOf(L, O);
    const top = mk ? mk.top.slice(0, 5).map(([m, x]) => `${esc(m.slice(4))} ${sgn(x.p)}% (${sgn(x.pm)}%p)`).join(' · ') : '';
    parts.push(`<h3>🌏 김프 신호 (⚙ ${MODE_KO[km]})</h3><p class="note">${mk ? `지금 시장 가운데 김프 ${sgn(mk.med)}%${mk.med15 != null ? ` (15분 ${sgn(mk.med15)}%p)` : ''} · USDT ${won(mk.usdt)}원 · ${mk.n}개 코인 · 🔺 급등 ${mk.spike.length}개 · 🌏 바이낸스 먼저 ${mk.lag.length}개<br>김프 높은 코인: ${top}` : `아직 김프 기록 없음 (⚡스캘핑 근무 중 1분마다 · 바이낸스 ${K.kpInfo.fail > K.kpInfo.ok ? `못 받음: ${esc(K.kpInfo.err)}` : '받는 중'})`}<br>🔺 급등 벌점: ${stOf(st.pen, km)} · 🌏 바이낸스 먼저 가점: ${stOf(st.bon, km)}</p><table class="sb">${head('점수판 후보')}${row('🔺 김프 급등 (15분 +1%p↑)', S)}${row('🌏 바이낸스 먼저 · 빗썸 늦음', L)}${row('나머지', O)}</table><p class="note">같은 날 짝: 급등 − 나머지 ${vs.B ? `${sgn(vs.mean)}%p (${vs.B}일 · t ${sgn(vs.t)} · 기준 −${rnd(barCrit(vs.B), 2)})` : '—'} · 늦음 − 나머지 ${vl.B ? `${sgn(vl.mean)}%p (${vl.B}일 · t ${sgn(vl.t)})` : '—'}</p>`);
  } catch (e) { parts.push(`<p class="empty">🌏 김프 카드를 못 그렸어요: ${esc(e.message)}</p>`); }
  // 📅 경제 일정
  try {
    const on = M.macroOn(cfg), e = M.macroNow(cfg, now), nx = M.macroNext(cfg, now), ms = M.macroStats(M.macroGhosts());
    const fmt = x => `${esc(x.src)} ${esc(x.name)}`;
    const sw = M.macroStale(cfg, now);
    parts.push(`<h3>📅 큰 경제 일정 쉬기 (⚙ ${on ? '켬' : '끔'})</h3><p class="note">${sw ? `<b>${esc(sw)}</b> (⚙ 일정 칸) · FOMC 날짜는 연준이 바로 앞 회의에서 확정할 때까지 잠정<br>` : ''}${e ? `<b>지금 쉬는 중: ${fmt(e)}</b> (새 매수만 쉼 · 보유 · 손절 · 매도 · 알림은 그대로)` : nx ? `다음: ${fmt(nx)} (${M.MACRO.before}분 전부터 ${M.MACRO.after}분 뒤까지 새 매수 쉼)` : '남은 일정 없음 (⚙에서 더하기)'}<br>쉬는 동안 '샀다면' 👻 ${ms.n}번 · 채점 ${ms.scored}번${ms.scored ? ` · 평균 ${pct(ms.avg)} · 이긴 비율 ${ms.win}%  → ${ms.avg < 0 ? '쉰 게 돈을 아꼈어요' : '쉬어서 놓친 몫이 있어요'}` : ''}${Object.keys(ms.by).length ? `<br>${Object.entries(ms.by).map(([k, v]) => `${esc(k)} ${v.n}번 ${pct(v.avg)}`).join(' · ')}` : ''}</p>`);
  } catch (e) { parts.push(`<p class="empty">📅 경제 일정 카드를 못 그렸어요: ${esc(e.message)}</p>`); }
  // 💸 비용 문턱
  try {
    const fm = F.flMode(cfg), st = F.flState(), D = liveRows(list, st.days, st.last, now, F.flCells);
    const rows = F.TIERS.map(T => {
      const th = +st.t?.[T]?.th || F.FL.base, tt = F.tierTest(D, T, st.t?.[T]?.back || null);
      const b = tt.rows.find(r => r.th === (tt.th ?? F.FL.ths[1])) || tt.rows[1];
      return `<tr><td>${esc(F.TIER_KO[T])}</td><td><b>${th}%</b>${fm !== 'auto' && th > F.FL.base ? ' (그림자)' : ''}</td><td>${b ? `0.1~${b.th}%: ${N(b.B.n)}묶음 · ${N(b.B.B)}일 · ${pct(b.B.mean)}` : '—'}</td><td>${b ? `${b.th}%↑: ${pct(b.A.mean)}` : '—'}</td></tr>`;
    }).join('');
    parts.push(`<h3>💸 비용 문턱 자동 학습 (⚙ ${MODE_KO[fm]})</h3><p class="note">목표 − 왕복 비용이 문턱보다 작으면 안 삼 (기본 0.1%). 거래 규모마다 '남는 몫 0.1%~문턱' 후보가 여러 날 확실히 손해일 때만 문턱을 올려요 (올리기만 · 0.1% 아래로 절대 안 감 · 2번 연속 확인 · 회의 전 점검은 0.1% 그대로라 계속 채점됨)</p><table class="sb"><tr><th>규모</th><th>지금 문턱</th><th>막힐 칸</th><th>남는 칸</th></tr>${rows}</table>`);
  } catch (e) { parts.push(`<p class="empty">💸 비용 문턱 카드를 못 그렸어요: ${esc(e.message)}</p>`); }
  // 🔭 전체 코인 훑기
  try {
    const w = wideLog.slice(-5), avg = w.length ? Math.round(w.reduce((s, x) => s + x.n, 0) / w.length) : null;
    parts.push(`<h3>🔭 전체 코인 1단계 훑기 (⚙ ${wideOn(cfg) ? '켬' : '끔'})</h3><p class="note">1단계: 빗썸 원화 코인 전부를 받은 시세로만 (거래대금 ${wideMin(cfg) / 1e8}억↑) → 2단계: 상위 ${WS.deep}개만 봉을 받아 깊게 → 3단계: 회의 (후보 ${N(cfg.candidates)}개)<br>${w.length ? `최근 스캔 ${w.length}번: 빗썸 요청 평균 ${avg}번 (마지막: 전체 ${w.at(-1).all}개 · 깊게 ${w.at(-1).deep}개 · 요청 ${w.at(-1).n}번)` : '아직 스캔 기록 없음'}</p>`);
  } catch { /* 표시만 */ }
  // ✖ 조합
  try {
    const cm = C.cbMode(cfg), st = C.cbState(), recs = dailyLoad(), pn = C.comboPnl(trades);
    const rows = C.COMBOS.map(k => { const [g, b] = k.split(':'), P = poolOf(recs, g, b === 'star' ? ['s0', 's1', 's2'] : ['p0', 'p1', 'p2']), s = st.c?.[k], x = pn[k];
      return `<tr><td>${esc(C.comboKo(k))}</td><td>${N(P.n)} · ${N(P.B)}일</td><td class="${cls(P.mean)}">${pct(P.mean)}</td><td>${P.B >= 2 ? sgn(P.t) : '—'}</td><td>${s?.on ? (cm === 'auto' ? '<b>×1.5</b>' : '×1.5 (그림자)') : '×1'}</td><td>${x ? `${x.n}건 · ${x.extra >= 0 ? '+' : ''}${won(x.extra)}원` : '—'}</td></tr>`; }).join('');
    parts.push(`<h3>✖ 잘 맞는 조합 ×1.5 (⚙ ${MODE_KO[cm]})</h3><p class="note">조합 = 시장 분위기 × 점수대. 켜는 조건(엄격): ${C.CB.minDays}일↑ · ${C.CB.minN}묶음↑ · 날짜 평균 + · t ≥ 기준 · 2번 연속. 켜지면 그 조합 후보 크기 ×1.5 (하루 ${C.CB.perDay}번 · 한 번 손실 한도·한 종목 한도·현금 안 넘음). ×1.5 거래 2번 연속 손실이나 새 날짜 평균이 + 아니면 바로 ×1.<br>오늘 ×1.5 ${C.todayX(trades, [], now)}/${C.CB.perDay}번</p><table class="sb"><tr><th>조합</th><th>묶음·날짜</th><th>날짜 평균</th><th>t</th><th>지금</th><th>×1.5 였다면 더</th></tr>${rows}</table>`);
  } catch (e) { parts.push(`<p class="empty">✖ 조합 카드를 못 그렸어요: ${esc(e.message)}</p>`); }
  return parts.join('');
}

// ── 📸 한 장 요약 · 📋 직무표 줄 [상태, 숫자] ──────────────────────────────
export function v175Kit(cfg = {}, which, now = Date.now()) {
  try {
    if (which === 'kimp') { const m = K.kpMode(cfg); if (m === 'off') return ['⚙ 끔', '']; const st = K.kpState(), mk = K.premMarket(now); return [st.pen?.on || st.bon?.on ? `✓ ${[st.pen?.on && '벌점', st.bon?.on && '가점'].filter(Boolean).join('·')} 켜짐${m === 'shadow' ? ' (그림자)' : ''}` : '모으는 중 (증명 전)', mk ? `가운데 김프 ${sgn(mk.med)}% · 급등 ${mk.spike.length} · 늦음 ${mk.lag.length}` : '김프 기록 없음']; }
    if (which === 'macro') { if (!M.macroOn(cfg)) return ['⚙ 끔', '']; const e = M.macroNow(cfg, now), nx = M.macroNext(cfg, now), ms = M.macroStats(M.macroGhosts()); const sw = M.macroStale(cfg, now); return [e ? `📅 쉬는 중 (${e.name})` : sw ? '⚠ 일정 업데이트 필요' : '✓ 켬', `${sw ? `${sw} · ` : ''}${nx ? `다음 ${nx.src} ${nx.name}` : '남은 일정 없음'} · 👻 ${ms.scored}건${ms.scored ? ` ${pct(ms.avg)}` : ''}`]; }
    if (which === 'feelearn') { const m = F.flMode(cfg); if (m === 'off') return ['⚙ 끔', '0.1% 그대로']; const st = F.flState(); return [F.TIERS.some(T => +st.t?.[T]?.th > F.FL.base) ? `✓ 올림${m === 'shadow' ? ' (그림자)' : ''}` : '0.1% (증명 전)', F.TIERS.map(T => `${F.TIER_KO[T].split(' ')[0]} ${+st.t?.[T]?.th || F.FL.base}%`).join(' · ')]; }
    if (which === 'wide') { const w = wideLog.at(-1); return [wideOn(cfg) ? '✓ 켬' : '⚙ 끔', w ? `전체 ${w.all}개 → 깊게 ${w.deep}개 · 빗썸 요청 ${w.n}번` : '스캔 전']; }
    if (which === 'combo') { const m = C.cbMode(cfg); if (m === 'off') return ['⚙ 끔', '×1 그대로']; const st = C.cbState(), on = C.COMBOS.filter(k => st.c?.[k]?.on); return [on.length ? `✓ ×1.5 ${on.length}개${m === 'shadow' ? ' (그림자)' : ''}` : '모으는 중 (증명 전)', on.length ? on.map(C.comboKo).join(' · ') : `${C.CB.minDays}일 · ${C.CB.minN}묶음 필요`]; }
  } catch { /* 표시만 */ }
  return ['—', ''];
}

// ── ⚙ 칸 (main.js) ──────────────────────────────────────────────────────
const MODES3 = ['kimpLever', 'feeLearn', 'combo15'];
export function v175FormLoad(f, c) {
  try {
    for (const k of MODES3) if (f.elements[k]) f.elements[k].value = ['auto', 'shadow', 'off'].includes(c[k]) ? c[k] : 'auto';
    if (f.elements.macroOn) f.elements.macroOn.value = String(c.macroOn !== false);
    if (f.elements.macroList) f.elements.macroList.value = typeof c.macroList === 'string' && c.macroList.trim() ? c.macroList : M.MACRO_2027;
    { const w = f.querySelector?.('#macroWarn'); if (w) w.textContent = M.macroStale(c); } // 📅 일정이 곧 끝나면 ⚙에 경고
    if (f.elements.wideScan) f.elements.wideScan.value = String(c.wideScan !== false);
    if (f.elements.wideMinEok) f.elements.wideMinEok.value = String(wideMin(c) / 1e8);
  } catch { /* 예전 칸 그대로 */ }
}
export function v175FormSave(f, c) {
  try {
    for (const k of MODES3) if (f.elements[k]) { const v = f.elements[k].value; c[k] = ['auto', 'shadow', 'off'].includes(v) ? v : 'auto'; }
    if (f.elements.macroOn) c.macroOn = f.elements.macroOn.value !== 'false';
    if (f.elements.macroList) { const t = String(f.elements.macroList.value || '').slice(0, 4000); c.macroList = t.trim() === M.MACRO_2027 ? '' : t; } // 기본 그대로면 '' (나중에 기본 일정이 고쳐지면 따라감)
    if (f.elements.wideScan) c.wideScan = f.elements.wideScan.value !== 'false';
    if (f.elements.wideMinEok) { const v = +f.elements.wideMinEok.value; c.wideMinKRW = fin(v) && v >= 1 ? Math.min(1000, v) * 1e8 : WS.minKRW; }
  } catch { /* 예전 값 그대로 */ }
}
export { REGS, REG_KO, load };
