// 👀⚡ v228.45 유진 새 신호 두 가지 (코드 · AI 0원 · 그림자 먼저 → 증명되면 실전 · 자동 되돌리기)
//  👀 uplead (⚙ yjUp): 데스크 코인 중 업비트 원화 마켓에 있는 코인 · 업비트가 30초 안에 X%(기본 0.4 · 🔧 자동 조정) 넘게 올랐는데
//     빗썸은 그 절반도 안 따라옴 · 호가 차이 ≤ 0.2% · 매도 1~3호가 ≥ 100만원 → 바로 삼(매도호가) · 목표 = 남은 차이 + 0.1% · 손절 = 데스크 ATR 규칙(deskStop)
//     업비트 값: 이미 쓰는 /upbit/ticker 경로(폰에서 바로 → 안 되면 전달 서버)로 데스크 코인만 3초마다 한 번에 (새 주소·새 경로 없음)
//  ⚡ flow (⚙ yjFlow): 빗썸 체결(데스크가 이미 모으는 dkFl) 30초 매수 비율 ≥ 0.7 · 거래대금 ≥ 평소 × 3 · 막 오르기 시작(0 < 오른 폭 < 0.5%)
//     → 매수호가 지정가(데스크 단계별 매수) · 목표·손절 = 데스크 성격 배수 × ATR (flowcalc.js)
//  그림자: 신호마다 (코인·종류마다 5분에 한 번) 데스크와 같은 shStep 채점 (비용 costOf · 손절·시간 청산 미끄러짐) → v.yjRows
//     기준 학습(🔧)을 위해 기준의 70%(자동 조정 하한)부터 적고, 실전·증명은 지금 기준을 넘은 줄만 셈
//  증명: 그 종류 · 지금 기준을 넘은 줄 · 코인마다 30분 묶음 → 30묶음↑ · 평균 > 0 · t ≥ 2 (실전 때 데스크와 같은 기대 관문 ≥ 비용 × K 를 다시 · 맞을 확률은 그 줄들로)
//  실전: ⚙ 'auto' + 증명 + 쉼 아님 → 데스크 매수 길(deskTry: 데스크 보유 수·하루 횟수·코인 증명·쉼·유의·관문·잠금 그대로) · 첫 20번 ×0.5
//  되돌리기: 그 종류 실전(일지 ai.yk) 최근 15번(5번↑) 손익 % 합 < 0 → 3일 그림자만
//  저장: deskSt(ds.yj) · deskLog(v.yjOpen · v.yjRows) 안 (서버 모드와 같이 옮겨짐 · 새 저장 칸 없음)
import { refLive, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { upGet } from './upbit.js';
import { statA, aggSum } from './robust.js';
import { costOf } from './slippage.js';
import { roundTripPct } from './risk.js';
import { FC, flowBurst, flowBase30 } from './flowcalc.js';
import { TUNE_SPEC, tuneBounds, thrOf, tuneTick, tunedKinds, yjModeOf } from './desktune.js';
import * as J from './journal.js';
import { scSf } from './deskscore.js'; // 🧠 v228.70 유진 점수 그때 값

export const YU = Object.freeze({
  pollMs: 3000, winMs: 30e3, keepMs: 120e3, follow: 0.5, extra: 0.1, spMax: 0.2, depthMin: 1e6, upFresh: 8e3, maxN: 15,
  sigMs: 5 * 60e3, minRows: 30, tMin: 2, liveN: 15, liveMin: 5, restMs: 3 * 86400e3, halfN: 20, half: 0.5,
  keep: 800, openMax: 60, tickMs: 30e3, sayMs: 5 * 60e3,
});
export const YJ_KINDS = Object.freeze({ uplead: { set: 'yjUp', ko: '👀 업비트 먼저 오름' }, flow: { set: 'yjFlow', ko: '⚡ 체결 몰림' } });
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
const nm = m => String(m || '').replace(/^KRW-/, '');
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10);

// 데스크 함수 (desk.js 가 넣어 줌 · 서로 부르는 고리 없이)
export const YJ_FN = {};
export function yjInstall(fns = {}) { Object.assign(YJ_FN, fns); }

// ── 👀 업비트 먼저 오름 (순수) ─────────────────────────────────────────────
// H: [{ t, u(업비트 값), b(빗썸 값) }] · 마지막 표본이 8초 안 · 30초 안 업비트 가장 낮은 표본부터
export function upLeadScan(H = [], now = Date.now(), { win = YU.winMs, fresh = YU.upFresh, follow = YU.follow } = {}) {
  const last = H[H.length - 1];
  if (!last || now - last.t > fresh || !(last.u > 0 && last.b > 0)) return null;
  let base = null;
  for (const x of H) if (x && x.t < last.t && now - x.t <= win && x.u > 0 && x.b > 0 && (!base || x.u < base.u)) base = x;
  if (!base) return null;
  const up = r3((last.u / base.u - 1) * 100), bt = r3((last.b / base.b - 1) * 100);
  return { up, bt, gap: r3(up - bt), span: last.t - base.t, ok: up > 0 && bt < up * follow };
}
export function upPush(H = [], at, u, b, keep = YU.keepMs) {
  if (u > 0 && b > 0) H.push({ t: at, u: +u, b: +b });
  while (H.length && at - H[0].t > keep) H.shift();
  return H;
}
// ── 증명 (순수): 그 종류 · 지금 기준 넘음(pass) · 코인마다 30분 묶음 (기대 관문은 실전 때 다시 · 맞을 확률을 이 줄들로 배움)
export function yjProof(rows = [], kind, pass = () => true) {
  const R = rows.filter(r => r?.k === kind && fin(r.net) && fin(r.t) && pass(r)), by = new Map();
  for (const r of R) (by.get(r.m) || by.set(r.m, []).get(r.m)).push(r);
  const C = []; for (const L of by.values()) C.push(...(YJ_FN.deskClusters ? YJ_FN.deskClusters(L) : L.map(r => ({ t: r.t, net: r.net }))));
  const st = statA(aggSum(C.map(c => [1, c.net, c.net * c.net])));
  const ok = st.n >= YU.minRows && fin(st.t) && st.t >= YU.tMin && st.m > 0;
  return { ok, n: st.n, m: st.m, t: st.t, why: st.n ? `${st.n}묶음 평균 ${st.m}% · t ${st.t}${ok ? ' (증명)' : ` (${YU.minRows}묶음·t ≥ ${YU.tMin} 필요)`}` : '기록 쌓는 중' };
}
// 실전 되돌리기 셈 (일지 ai.yk)
export function yjRecent(trades = [], kind, { mode = null, from = 0 } = {}) {
  const T = (trades || []).filter(t => t?.via === 'desk' && t.ai?.yk === kind && fin(t.pct) && !t.gone && (!mode || t.mode === mode) && !(Date.parse(t.at) < (from || 0)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const L = T.slice(-YU.liveN), sum = r3(L.reduce((a, t) => a + t.pct, 0));
  return { n: T.length, ln: L.length, sum, off: L.length >= YU.liveMin && sum < 0 };
}
// 지금 기준을 넘었나 (줄의 tv · 🔧 자동 조정 값)
export function yjPass(kind, tv = {}, T = null, cfg = {}, now = Date.now()) {
  if (kind === 'uplead') return fin(tv.x) && tv.x >= thrOf(T, 'uplead', 'x', cfg, now) - 1e-9;
  if (kind === 'flow') return fin(tv.br) && fin(tv.vm) && tv.br >= thrOf(T, 'flow', 'br', cfg, now) - 1e-9 && tv.vm >= thrOf(T, 'flow', 'vm', cfg, now) - 1e-9;
  return false;
}
const scanLo = (kind, k) => tuneBounds(TUNE_SPEC[kind].find(s => s.k === k))[0]; // 그림자는 자동 조정 하한부터 적음

// ── 엔진 메서드 (desk.js 가 데스크 methods 에 합침) · 어떤 오류도 매매로 안 던짐 ──
export const methods = {
  yjS() { const ds = this.deskS(); return (ds.yj ||= { uplead: {}, flow: {}, lad: {}, tn: {} }); },
  // 1초마다 (deskFast 끝): 업비트 받기 · 신호 보기 · 그림자 걸음 · 30초마다 증명·되돌리기·🔧 조정
  yjTick(now = Date.now()) {
    try {
      const ds = this.deskS(), coins = (ds.coins || []).slice(0, YU.maxN);
      try { this.yjUpPoll(now, coins); } catch { /* 다음 */ }
      try { this.yjStep(now); } catch { /* 다음 */ }
      try { this.ladStepAll?.(now); } catch { /* 🪜 그림자 */ }
      try { this.ladWatch?.(now); } catch { /* 🪜 실전 둘째 주문 */ }
      if (now - (this.yjSlowAt || 0) >= YU.tickMs || now < (this.yjSlowAt || 0)) { this.yjSlowAt = now; try { this.yjSlow(now); } catch { /* 다음 */ } }
      for (const m of coins) { try { this.yjEval(m, now); } catch { /* 그 코인만 */ } }
    } catch { /* 기록만 */ }
  },
  // 👀 업비트 값 받기: 데스크 코인 ∩ 업비트 원화 (📈 업비트 선행이 받아 둔 마켓 목록) · 3초에 한 번 · 기다리지 않음
  yjUpPoll(now = Date.now(), coins = []) {
    if (yjModeOf(this.cfg, 'yjUp') === 'off' || this.cfg?.upbit === false || this.yjUpBusy || now - (this.yjUpAt || 0) < YU.pollMs) return 0;
    const mk = this.up?.markets; if (!mk?.size) return 0;
    const want = coins.filter(m => mk.has(m)); if (!want.length) return 0;
    this.yjUpAt = now; this.yjUpBusy = true;
    Promise.resolve().then(() => upGet('tickerD', want, this.cfg, { now })).then(({ j }) => {
      const at = Date.now(), H = (this.yuH ||= {});
      for (const t of Array.isArray(j) ? j : []) { const m = t?.market; if (!want.includes(m)) continue; upPush((H[m] ||= []), at, +t.trade_price, +this.prices?.[m]); }
      for (const m of Object.keys(H)) if (!coins.includes(m)) delete H[m];
    }).catch(() => null).finally(() => { this.yjUpBusy = false; });
    return want.length;
  },
  // 그림자 걸음 (데스크와 같은 shStep · 1초 lo/hi)
  yjStep(now = Date.now()) {
    const v = this.deskL(); if (!v.yjOpen?.length) return;
    const Pq = this.dkPx || {}, rt0 = roundTripPct(this.cfg || {}); let ch = false;
    for (const sh of v.yjOpen) {
      const q = Pq[sh.m], px = this.prices?.[sh.m];
      if (!(px > 0)) { if (now - sh.at > 40 * 60e3) { sh.st = 'done'; sh.net = null; ch = true; } continue; }
      const was = sh.st; YJ_FN.shStep?.(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt ?? rt0 }); if (sh.st !== was) ch = true;
    }
    const done = v.yjOpen.filter(s => s.st === 'done');
    if (done.length) {
      v.yjOpen = v.yjOpen.filter(s => s.st !== 'done'); v.yjRows ||= [];
      for (const s of done) if (fin(s.net)) v.yjRows.push({ t: s.at, m: s.m, k: s.k, net: s.net, fill: s.fill || 0, win: s.win || 0, why: s.why, ev: s.ev, tv: s.tv, ...(s.lv ? { lv: 1 } : {}), ...(s.sf ? { sf: s.sf } : {}), ...(s.sc ? { sc: 1, sev: s.sev } : {}) /* 🧠 v228.70 */ });
      if (v.yjRows.length > YU.keep) v.yjRows = v.yjRows.slice(-YU.keep);
      ch = true;
    }
    if (ch) this.dkLogDirty = true;
  },
  // 30초마다: 종류별 증명 · 되돌리기 · 🔧 기준 조정 (ds.yj 에 요약 · 📋 현황판이 읽음)
  yjSlow(now = Date.now()) {
    const Y = this.yjS(), v = this.deskL(); let tr = []; try { tr = J.trades(); } catch { tr = []; }
    let ch = false;
    for (const [kind, K] of Object.entries(YJ_KINDS)) {
      const S = (Y[kind] ||= {}), md = yjModeOf(this.cfg, K.set);
      if (S.off && now >= +S.off.until) { S.was = S.off; delete S.off; S.from = now; ch = true; if (md === 'auto') this.ui?.say?.('DESK', `🎯 유진 ${K.ko} 3일 쉼 끝 · 증명되면 다시 실전`); }
      if (md === 'auto' && !S.off) { const r = yjRecent(tr, kind, { mode: this.cfg?.mode || null, from: S.from || 0 }); if (r.off) { S.off = { at: now, until: now + YU.restMs, sum: r.sum, n: r.ln }; ch = true; this.ui?.say?.('DESK', `🎯 유진 ${K.ko} 실전 최근 ${r.ln}번 합계 ${r.sum}% → 3일 그림자만 (자동 되돌리기)`); } }
      const p0 = yjProof(v.yjRows || [], kind, r => yjPass(kind, r.tv || {}, Y.tn, this.cfg, now));
      const p = p0.ok && md === 'auto' && !refLive(`desk:yj:${kind}`, true, () => ({ t: p0.t, df: p0.n - 1, n: p0.n, coins: (v.yjRows || []).filter(r => r.k === kind).map(r => r.m) }), { ko: `🎯 유진 ${K.ko}`, now }) ? { ...p0, ok: false, why: `${refWhy(`desk:yj:${kind}`) || RF_SAY} · ${p0.why}` } : p0; // 🧮 v228.92 심판 보류 → 그림자만
      if (!p0.ok) refLive(`desk:yj:${kind}`, false);
      const was = !!S.pf?.ok; S.pf = { ok: p.ok, n: p.n, m: p.m, t: p.t, at: now }; if (was !== p.ok) { ch = true; if (md === 'auto') this.ui?.say?.('DESK', `🎯 유진 ${K.ko}: ${p.ok ? '✅ 증명 → 실전' : '증명 풀림 → 그림자만'} (${p.why})`); }
    }
    // 🔧 기준 조정 (그림자 줄 + 데스크 줄)
    const rowsOf = kind => (kind === 'uplead' || kind === 'flow') ? (v.yjRows || []).filter(r => r.k === kind && r.fill)
      : [...(v.rows || []), ...(v.lrows || [])].filter(r => r.fill && r.tv);
    const tu = tuneTick((Y.tn ||= {}), rowsOf, tr, this.cfg || {}, now);
    if (tu.ch) ch = true;
    for (const s of tu.say) this.ui?.say?.('DESK', s);
    if (ch) this.deskSaveS(this.deskS());
    return Y;
  },
  // 🔧 데스크 판단에 쓸 기준 (B·C·E · uplead · flow)
  yjThr(kind, k, now = Date.now()) { try { return thrOf(this.yjS().tn, kind, k, this.cfg || {}, now); } catch { return TUNE_SPEC[kind]?.find(s => s.k === k)?.def ?? null; } },
  yjTunedKinds(now = Date.now()) { try { return tunedKinds(this.yjS().tn, this.cfg || {}, now); } catch { return ''; } },
  // 종류가 실전인가: ⚙ auto · 증명 · 쉼 아님 · 데스크 auto
  yjLive(kind, now = Date.now()) {
    const K = YJ_KINDS[kind]; if (!K) return { live: false, why: '모름' };
    const md = yjModeOf(this.cfg, K.set), S = this.yjS()[kind] || {};
    if (md !== 'auto') return { live: false, why: md === 'off' ? '⚙ 끔' : '⚙ 그림자만' };
    if (S.off && now < +S.off.until) return { live: false, why: `최근 실전 합계 ${S.off.sum}% → ${kday(+S.off.until)}까지 그림자` };
    if (!S.pf?.ok) return { live: false, why: `증명 전 (${S.pf ? `${S.pf.n}묶음 평균 ${S.pf.m ?? '—'}% · t ${S.pf.t ?? '—'}` : '기록 쌓는 중'})` };
    if (YJ_FN.deskModeOf?.(this.cfg) !== 'auto') return { live: false, why: '전담 데스크 그림자만' };
    return { live: true, why: '' };
  },
  // 코인 하나 (1초에 한 번): 👀·⚡ 신호 → 그림자 · 실전이면 데스크 매수 길
  yjEval(m, now = Date.now()) {
    const px = +this.prices?.[m]; if (!(px > 0)) return null;
    const q = this.deskBook?.(m, now); if (!(q?.bid > 0 && q.ask >= q.bid)) return null;
    const sp = (q.ask - q.bid) / ((q.ask + q.bid) / 2) * 100, c = ((this.yjC ||= {})[m] ||= {}), Y = this.yjS(), out = [];
    // 👀 업비트 먼저 오름
    if (yjModeOf(this.cfg, 'yjUp') !== 'off' && this.cfg?.upbit !== false && !(now - (c.upAt || 0) < YU.sigMs)) {
      const s = upLeadScan(this.yuH?.[m] || [], now);
      if (s?.ok && s.up >= scanLo('uplead', 'x') - 1e-9 && sp <= YU.spMax + 1e-9 && this.yjDepth(m, now) >= YU.depthMin) {
        c.upAt = now;
        out.push(this.yjSig(m, now, 'uplead', { q, sp, px, mkt: true, entry: q.ask, tg: r3(s.gap + YU.extra), tv: { x: s.up }, why: `업비트 30초 +${s.up}% · 빗썸 ${s.bt >= 0 ? '+' : ''}${s.bt}% (남은 차이 ${s.gap}%)` }));
      }
    }
    // ⚡ 체결 몰림
    if (yjModeOf(this.cfg, 'yjFlow') !== 'off' && !(now - (c.flAt || 0) < YU.sigMs)) {
      const smp = this.dkC?.[m]?.smp, base30 = flowBase30(smp?.val || []);
      if (base30) {
        const f = flowBurst(this.dkFl?.[m] || [], now, { base30, px, br: scanLo('flow', 'br'), vm: scanLo('flow', 'vm'), mvMax: FC.mvMax });
        if (f.ok) {
          c.flAt = now;
          const prof = this.deskS().prof?.[m] || {};
          out.push(this.yjSig(m, now, 'flow', { q, sp, px, mkt: false, entry: q.bid, tgK: prof.tK || 2, tv: { br: f.br, vm: f.vm }, why: `30초 매수 ${Math.round(f.br * 100)}% · 거래대금 ×${f.vm} · +${f.mv}%` }));
        }
      }
    }
    return out.filter(Boolean);
  },
  // 매도 1~3호가 금액 (6초 안 호가 · 모르면 0)
  yjDepth(m, now = Date.now()) {
    const bk = this.dkBk?.[m]; if (!bk || now - bk.at > 6e3) return 0;
    return (bk.units || []).slice(0, 3).reduce((a, u) => a + (+u.ask_price || 0) * (+u.ask_size || 0), 0);
  },
  // 신호 → 계획(손절·목표·기대) · 그림자 줄 · 실전이면 deskTry
  yjSig(m, now, kind, o = {}) {
    const ds = this.deskS(), prof = ds.prof?.[m] || {}, c0 = this.dkC?.[m] || {}, rt = costOf(m, this.cfg, { spreadPct: o.sp });
    const cap = YJ_FN.capOf ? YJ_FN.capOf(this.cfg) : 1.2;
    const sto = YJ_FN.deskStop?.({ px: o.entry, atrPct: prof.atrPct, sK: prof.sK || 1, swingLow: c0.swing, wallP: 0, sp: o.sp, rt, cap });
    if (!sto || sto.no) return null;
    const tg = kind === 'uplead' ? o.tg : r3((o.tgK || 2) * (prof.atrPct > 0 ? prof.atrPct : sto.stopPct));
    if (!(tg > 0.1)) return null;
    const v = this.deskL(), Y = this.yjS(), R = (v.yjRows || []).filter(r => r.k === kind && yjPass(kind, r.tv || {}, Y.tn, this.cfg, now)); // 맞을 확률: 그 종류 · 지금 기준을 넘은 그림자 줄
    const p = YJ_FN.hitEst ? YJ_FN.hitEst(null, R, sto.stopPct, tg) : sto.stopPct / (sto.stopPct + tg), en = YJ_FN.expNet ? YJ_FN.expNet(p, sto.stopPct, tg, rt) : 0;
    let K = 1.5; try { K = this.deskNetK?.(now) ?? 1.5; } catch { K = 1.5; }
    const need = r3(rt * K), ev = en >= need ? 1 : 0, lv = yjPass(kind, o.tv, Y.tn, this.cfg, now);
    if ((v.yjOpen ||= []).length >= YU.openMax) v.yjOpen.shift();
    let sf = null; try { sf = scSf({ sp: o.sp, atr: prof.atrPct, s: sto.stopPct, tg, rt, gap: en - need, btc: this.deskBtc5?.(now) }); } catch { sf = null; } // 🧠 v228.70 그때 값
    const sh = { k: kind, at: now, m, bid: o.q.bid, ask: o.q.ask, mk: o.mkt ? 1 : 0, s: sto.stopPct, tg, rt, st: 'wait', ev, tv: o.tv, ...(lv && ev ? { lv: 1 } : {}), ...(sf ? { sf } : {}) };
    v.yjOpen.push(sh); this.dkLogDirty = true;
    try { const d = ((ds.days ||= {})[new Date(now + 9 * 3600e3).toISOString().slice(0, 10)] ||= { sig: 0, sh: 0, buy: 0 }); d[`yj_${kind}`] = (d[`yj_${kind}`] || 0) + 1; this.dkSaveLater?.(); } catch { /* 셈만 */ }
    const L = this.yjLive(kind, now), name = this.names?.[m] || nm(m), K0 = YJ_KINDS[kind].ko;
    // 🧠 v228.70 증명 전·기준 못 넘음·기대 모자람 → 점수 (⚙ 그림자만·끔 · 3일 되돌림 · 데스크 auto 아님이면 안 함) · 기대 모자라면 점수가 그 문턱도 넘어야
    if (!lv || !ev || !L.live) {
      const S = Y[kind] || {}, md = yjModeOf(this.cfg, YJ_KINDS[kind].set);
      if (md === 'auto' && !(S.off && now < +S.off.until) && YJ_FN.deskModeOf?.(this.cfg) === 'auto') { try { this.scTry?.(m, now, { kind, row: sh, need: ev ? 0 : need, x: { at: now, name, why: `${K0} · ${o.why}`, entry: o.entry, ask: o.q.ask, last: o.px, sp: r2(o.sp), stopPct: sto.stopPct, tg, mkt: !!o.mkt, rt, need: Math.min(need, en), cap, prof: null, f: { [kind]: 1 }, en, sk: kind } }); } catch { /* 점수만 */ } }
    }
    if (!lv || !ev) return { kind, sh, live: false };
    if (!L.live) { if (now - ((this.yjSaid ||= {})[kind] || 0) > YU.sayMs) { this.yjSaid[kind] = now; this.log?.(`🎯 ${name} ${K0}: ${o.why} → 그림자 기록 (${L.why})`); } return { kind, sh, live: false };}
    if (this.dkBuying) return { kind, sh, live: false };
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const n = tr.filter(t => t?.via === 'desk' && t.ai?.yk === kind && !t.gone).length;
    this.deskTry?.(m, { at: now, name, why: `${K0} · ${o.why}`, entry: o.entry, ask: o.q.ask, last: o.px, sp: r2(o.sp), stopPct: sto.stopPct, tg, mkt: !!o.mkt, rt, need, cap, prof: null, f: { [kind]: 1 }, en, sk: kind, ...(n < YU.halfN ? { dsz: YU.half } : {}) }, now)?.catch?.(() => null);
    return { kind, sh, live: true };
  },
};
