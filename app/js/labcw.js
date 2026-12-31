// 🧾 v228.79 B1 채원 · 성적 분석 (코드 · AI 0원 · 보기·기록만 · 매매·설정은 절대 안 바꿈)
//  ① 장치별 손익 회계: 판 거래(일지)마다 실현 손익(원·수수료 뺀 %)을 그 거래를 만든 장치들에 나눠 적음
//     · 산 쪽: 길(via) · 유진 표시(dk.*) · 거래량 늘리기 꼬리표(ai.*) · 🔥 급등 자리 · 하준 관문(hu.tg) · 🏃 더 들고 감 · 🧪 맛보기 · 매도 방식(exitStyle)
//     · 판 쪽: 🧑‍⚖ 누가 팔았나(exitwho.js 가 적은 xw.d) · 손절선을 올린 장치(xw.r)
//     · 7일 · 30일 표: 장치 → 건수 · 원 합계 · 평균 % · t
//     · '💸 돈 먹는 장치': 건수 15↑ · 평균 < 0 · t < −1 → 📋 판·월요일 09:05(한국) 텔레그램에만 (절대 스스로 안 끔)
//  ② 🐒 원숭이 대결 (하루 한 번 00:40): 최근 7일 우리가 실제로 산 코인·시간대 그대로, 산 시각만 무작위(씨앗 고정 · 200번)
//     · 같은 매도 규칙(처음 손절선 · 처음 목표가 · 실제 보유 시간 한도) · 같은 비용(수수료 0.04% · 미끄러짐 0.05% · 한쪽씩)
//     · 1분봉: 1분봉 저장(tfCache)에 있으면 그것 · 없으면 빗썸 봉 받기 (한 번에 20번까지 · 3초 간격)
//     · 우리 평균(일지 %) vs 원숭이 평균 · 우리가 원숭이 200번 중 상위 몇 %
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { ENTRY_LABEL } from './journal.js';
import { DEV } from './exitwho.js';
import { rpTrade, fromS, rpClip, rpBars } from './replay.js';
import { kstTo } from './entry.js';
import { setLabStatus, labStats, labAt, labRng, LAB_OFF } from './lab.js';

export const CW = Object.freeze({
  key: 'labCwSt', minN: 15, tBad: -1, fee: 0.04, slip: 0.05, samples: 200, preMin: 60, maxTr: 60, days: 7, maxReq: 20, gapMs: 3000,
  monkeyHm: 40, weekHm: 9 * 60 + 5, weekDow: 1, rows: 6, cacheMs: 10 * 60e3, loopMs: 60e3, holdMax: 240, holdMin: 5,
});
const fin = Number.isFinite;
const r2 = x => (fin(+x) ? +(+x).toFixed(2) : 0);
export const cwMode = cfg => (cfg?.labCw === 'off' ? 'off' : 'on');
export const CW_RT = +((CW.fee + CW.slip) * 2).toFixed(2); // 왕복 0.18%

// ── 장치 이름
const DK_KO = { loose: '🎯 유진 완화 매수', trial: '🟡 유진 시험 매수', re: '↩ 유진 눌림 재진입', bt: '📚 유진 봉 증명', wide: '📏 유진 넓은 손절', evx: '🔓 유진 새 문턱', ent: '🎯 유진 산 방식' };
const AI_KO = { rp: '🚀 쉼 맛보기', dw: '🚀 눌림 실전', brd: '🚀 시장 폭 20~30%', yc: '🎯 유진 반박 점수' };
const ONE_KO = { hot: '🔥 급등 자리', ride: '🏃 더 들고 감', probe: '🧪 맛보기', cb: '🧩 조합 보너스', od: '📤 주문 방식 고르기' };
export function cwName(k) {
  const [a, b] = String(k).split(':');
  if (a === 'via') return ENTRY_LABEL[b] || b;
  if (a === 'x') return `매도 · ${DEV[b] || b}`;
  if (a === 'r') return `손절선 · ${DEV[b] || b}`;
  if (a === 'dk') return DK_KO[b] || `🎯 유진 ${b}`;
  if (a === 'ai') return AI_KO[b] || `🚀 ${b}`;
  if (a === 'hu') return `🔥 하준 관문 ${b}`;
  if (a === 'xs') return `📐 매도 방식 ${b}`;
  return ONE_KO[a] || a;
}
// 판 거래 하나 → 장치 열쇠들 (같은 열쇠는 한 번)
export function cwDevices(t) {
  if (!t || typeof t !== 'object') return [];
  const out = new Set([`via:${String(t.via || 'meet').slice(0, 16)}`]);
  for (const k of Object.keys(t.dk && typeof t.dk === 'object' ? t.dk : {})) if (k !== 'lw' && t.dk[k]) out.add(`dk:${k}`);
  for (const k of Object.keys(t.ai && typeof t.ai === 'object' ? t.ai : {})) if (t.ai[k] && (k !== 'yc' || t.ai.yc?.L)) out.add(`ai:${k}`); // 🎯 v228.178 검토: 반박 점수는 실전으로 크기를 바꾼 것만 장치로 셈 (연습 꼬리표는 매매를 안 바꿈)
  if (t.hot) out.add('hot');
  if (t.hu?.tg) out.add(`hu:${String(t.hu.tg).slice(0, 4)}`);
  if (t.ride) out.add('ride');
  if (t.probe) out.add('probe');
  if (t.cb) out.add('cb');
  if (t.od) out.add('od');
  if (t.exitStyle) out.add(`xs:${String(t.exitStyle).slice(0, 10)}`);
  if (t.xw?.d) out.add(`x:${String(t.xw.d).slice(0, 8)}`);
  if (t.xw?.r && t.xw.r !== t.xw.d) out.add(`r:${String(t.xw.r).slice(0, 8)}`);
  return [...out];
}
// 모드 무리 (모의 · 실전+직접)
const grp = m => (m === 'live' || m === 'hand' ? 'live' : 'dry');
export function cwTrades(trades, { now = Date.now(), days = 7, mode = 'dry' } = {}) {
  const from = now - days * 864e5, g = grp(mode);
  return (Array.isArray(trades) ? trades : []).filter(t => t && !t.gone && fin(+t.pnl) && fin(+t.pct) && grp(t.mode || 'dry') === g && Date.parse(t.at) >= from && Date.parse(t.at) <= now);
}
// 표: [{ k, name, n, net, mean, t, bad }] · 원 합계 작은 것(손해 큰 것)부터
export function cwTable(trades, { now = Date.now(), days = 7, mode = 'dry' } = {}) {
  const by = new Map();
  for (const t of cwTrades(trades, { now, days, mode })) for (const k of cwDevices(t)) { const a = by.get(k) || { pct: [], net: 0 }; a.pct.push(+t.pct); a.net += +t.pnl; by.set(k, a); }
  const rows = [];
  for (const [k, a] of by) { const s = labStats(a.pct); rows.push({ k, name: cwName(k), n: s.n, net: Math.round(a.net), mean: r2(s.mean), t: r2(s.t), bad: s.n >= CW.minN && s.mean < 0 && s.t < CW.tBad }); }
  return rows.sort((a, b) => a.net - b.net || b.n - a.n);
}
export const cwBad = rows => (rows || []).filter(r => r.bad);

// ── 🐒 원숭이 대결 (순수 · 씨앗 고정)
//  T: rpTrade 모양 ({ m, o, c, e, sp, tg, pct }) · barsOf(t) → 1분봉 [{ t, o, h, l, c }] (산 1시간 전 ~ 판 뒤 보유 시간)
export function cwHold(t) { return Math.max(CW.holdMin, Math.min(CW.holdMax, Math.round((t.c - t.o) / 60e3) || CW.holdMin)); }
export function cwMonkeyWin(t, now = Infinity) { return { from: t.o - CW.preMin * 60e3, to: Math.min(now, t.c + cwHold(t) * 60e3) }; }
// 봉 i 종가에 사서 같은 규칙으로 팔기 → 비용 뺀 %
export function cwWalk(B, i, { sp, tg, hold, rt = CW_RT }) {
  const ep = +B[i]?.c; if (!(ep > 0)) return null;
  const stop = ep * (1 - sp / 100), tgt = ep * (1 + tg / 100), t0 = B[i].t;
  let px = null;
  for (let j = i + 1; j < B.length; j++) {
    const b = B[j];
    if (b.l <= stop) { px = stop; break; } // 봉 안에서 둘 다 닿으면 손절 먼저 (불리하게)
    if (b.h >= tgt) { px = tgt; break; }
    if (b.t + 60e3 - t0 >= hold * 60e3) { px = b.c; break; }
  }
  if (px == null) px = +B[B.length - 1].c;
  return (px / ep - 1) * 100 - rt;
}
export function cwMonkey(T, barsOf, { seed = 'cw', samples = CW.samples, rt = CW_RT } = {}) {
  const use = [];
  for (const t of T || []) {
    const B = barsOf(t); if (!B?.length) continue;
    const w = { from: t.o - CW.preMin * 60e3, to: t.c };
    const idx = []; for (let i = 0; i < B.length - 1; i++) if (B[i].t >= w.from && B[i].t <= w.to) idx.push(i);
    if (!idx.length) continue;
    const sp = t.sp > 0 ? t.sp : 2, tg = t.tg > 0 ? t.tg : sp * 1.5;
    use.push({ B, idx, sp, tg, hold: cwHold(t), pct: +t.pct });
  }
  if (!use.length) return null;
  const rnd = labRng(seed), runs = [];
  for (let s = 0; s < samples; s++) {
    const v = [];
    for (const u of use) { const x = cwWalk(u.B, u.idx[Math.floor(rnd() * u.idx.length)], { sp: u.sp, tg: u.tg, hold: u.hold, rt }); if (fin(x)) v.push(x); }
    if (v.length) runs.push(v.reduce((a, b) => a + b, 0) / v.length);
  }
  if (!runs.length) return null;
  const us = use.reduce((a, u) => a + u.pct, 0) / use.length, mk = runs.reduce((a, b) => a + b, 0) / runs.length;
  const top = Math.max(1, Math.round(runs.filter(x => x >= us).length / runs.length * 100)); // 우리보다 잘한 원숭이 비율 = 상위 %
  return { n: use.length, us: r2(us), mk: r2(mk), top, runs: runs.length };
}

// ── 저장
export function cwLoad() { try { const v = load(CW.key, null); if (v && typeof v === 'object') return v; } catch { /* 새로 */ } return {}; }
const cwSave = v => { try { save(CW.key, v); } catch { /* 기록만 */ } return v; };

// 1분봉 받기 (tfCache 먼저 · 없으면 빗썸 봉 · 한도 안 · 간격) — 서버 페이지·서버 없는 폰만 부름
const sleep0 = ms => new Promise(r => setTimeout(r, ms));
export async function cwBars(eng, T, now, { maxReq = CW.maxReq, gapMs = CW.gapMs, sleep = sleep0 } = {}) {
  const B = new Map(), tfS = new Map(); let req = 0;
  const tf = eng?.tfCache || null, api = eng?.api || null;
  for (const t of T) {
    const w = cwMonkeyWin(t, now); let bars = null;
    if (tf) {
      try {
        if (!tfS.has(t.m)) tfS.set(t.m, (await tf.init()) === false ? null : await tf.load(t.m, 1, now, false));
        bars = fromS(tfS.get(t.m), w);
      } catch { bars = null; }
    }
    if (!bars && api?.candles && req < maxReq) {
      let got = [], to = w.to;
      for (let p = 0; p < 2 && to > w.from && req < maxReq; p++) {
        if (req) await sleep(gapMs);
        req++;
        let raw = null; try { raw = await api.candles(t.m, 1, 200, kstTo(to)); } catch { raw = null; }
        const b = rpBars(raw); if (!b.length) break;
        got = [...b.filter(x => x.t < to), ...got]; to = b[0].t;
      }
      bars = rpClip(got, w);
    }
    if (bars) B.set(t, bars);
  }
  return { B, req };
}
export async function cwMonkeyRun(eng, trades, now = Date.now(), opt = {}) {
  const mode = eng?.cfg?.mode || 'dry';
  const T = cwTrades(trades, { now, days: CW.days, mode }).map(rpTrade).filter(Boolean).sort((a, b) => b.c - a.c).slice(0, CW.maxTr);
  if (!T.length) return { at: now, n: 0, none: 1 };
  const { B, req } = await cwBars(eng, T, now, opt);
  const r = cwMonkey(T, t => B.get(t) || null, { seed: `cw:${new Date(now + 9 * 3600e3).toISOString().slice(0, 10)}` });
  return r ? { at: now, ...r, req } : { at: now, n: 0, miss: T.length, req };
}

// ── 글
const won = n => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(n)).toLocaleString('ko-KR')}원`;
const sp2 = x => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}%`;
export function cwMkLine(mk) {
  if (!mk || !fin(+mk.at) || !(+mk.n > 0)) return '';
  return `🐒 우리 ${sp2(+mk.us)} vs 원숭이 ${sp2(+mk.mk)} (상위 ${Math.round(+mk.top)}%) · ${Math.round(+mk.n)}건`;
}
export function cwWeekText(rows7, rows30, mk) {
  const bad = cwBad(rows30.length ? rows30 : rows7);
  const top = rows7.filter(r => r.n >= 3 && r.net > 0).slice().sort((a, b) => b.net - a.net).slice(0, 3), low = rows7.filter(r => r.n >= 3 && r.net < 0).slice(0, 3);
  return [
    '🧾 채원 주간 성적표 (최근 7일 · 30일)',
    bad.length ? `💸 돈 먹는 장치 (30일 · 보고만, 안 끔): ${bad.slice(0, 5).map(r => `${r.name} ${r.n}건 평균 ${sp2(r.mean)} t ${r.t}`).join(' · ')}` : '💸 돈 먹는 장치: 없음',
    top.length ? `👍 7일 잘한 장치: ${top.map(r => `${r.name} ${won(r.net)}`).join(' · ')}` : '',
    low.length ? `👎 7일 아쉬운 장치: ${low.map(r => `${r.name} ${won(r.net)}`).join(' · ')}` : '',
    cwMkLine(mk),
  ].filter(Boolean).join('\n');
}

// ── 📋 요약 (서버 → 폰 · 작은 값만)
let memo = null;
export function cwSum(cfg = {}, trades = null, now = Date.now(), v = cwLoad(), force = false) {
  if (cwMode(cfg) === 'off') return { on: 0 };
  if (!force && memo && now - memo.at < CW.cacheMs && memo.mode === (cfg.mode || 'dry')) return { ...memo.s, mk: v.mk || null };
  if (!trades) return { on: 1, at: 0, d7: [], d30: [], bad: [], dev7: 0, mk: v.mk || null }; // ☁️ 서버 st 는 1분 일이 만든 값만 (빈 표로 덮지 않음)
  const tr = trades;
  const r7 = cwTable(tr, { now, days: 7, mode: cfg.mode }), r30 = cwTable(tr, { now, days: 30, mode: cfg.mode });
  const pick = rs => rs.slice(0, CW.rows).map(r => ({ name: r.name.slice(0, 24), n: r.n, net: r.net, mean: r.mean, t: r.t, ...(r.bad ? { bad: 1 } : {}) }));
  const s = { on: 1, at: now, d7: pick(r7), d30: pick(r30), bad: cwBad(r30).slice(0, 5).map(r => r.name.slice(0, 24)), dev7: r7.length };
  memo = { at: now, mode: cfg.mode || 'dry', s };
  return { ...s, mk: v.mk || null };
}
const rowIn = r => (r && typeof r === 'object' ? { name: String(r.name || '').slice(0, 24), n: Math.round(+r.n || 0), net: Math.round(+r.net || 0), mean: r2(r.mean), t: r2(r.t), ...(r.bad ? { bad: 1 } : {}) } : null);
const mkIn = m => (m && typeof m === 'object' && fin(+m.at) ? { at: +m.at, n: Math.round(+m.n || 0), us: r2(m.us), mk: r2(m.mk), top: Math.round(+m.top || 0) } : null);
export function cwIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const rows = a => (Array.isArray(a) ? a : []).slice(0, CW.rows).map(rowIn).filter(Boolean);
  return { on: 1, at: +x.at || 0, d7: rows(x.d7), d30: rows(x.d30), bad: (Array.isArray(x.bad) ? x.bad : []).slice(0, 5).map(s => String(s).slice(0, 24)), dev7: Math.round(+x.dev7 || 0), mk: mkIn(x.mk) };
}
export function cwLines(x) {
  const v = cwIn(x); if (!v) return [];
  if (!v.on) return ['🧾 채원 성적 분석: 꺼짐'];
  const row = r => `${r.bad ? '💸 ' : ''}${r.name} ${r.n}건 ${won(r.net)} 평균 ${sp2(r.mean)} t ${r.t}`;
  return [
    `🧾 채원 장치별 손익 (7일 · 장치 ${v.dev7}개)${v.d7.length ? `: ${v.d7.slice(0, 3).map(row).join(' · ')}` : ': 아직 판 거래 없음'}`,
    v.bad.length ? `💸 돈 먹는 장치 (30일 · 보고만, 안 끔): ${v.bad.join(' · ')}` : '💸 돈 먹는 장치: 없음 (30일 · 15건↑ 평균 손해 t < −1)',
    cwMkLine(v.mk) || '🐒 원숭이 대결: 아직 안 함 (매일 00:40)',
  ];
}
export function cwHtml(x, esc = s => String(s)) { try { const L = cwLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
export function cwStatus(cfg, s, v = cwLoad()) {
  if (cwMode(cfg) === 'off') return setLabStatus('acct', 'off', LAB_OFF);
  const b = s?.bad?.length || 0, mk = v.mk && v.mk.n > 0 ? ` · 🐒 상위 ${v.mk.top}%` : '';
  return setLabStatus('acct', 'work', `🟢 근무 중 · 장치 ${s?.dev7 || 0}개${b ? ` · 💸 ${b}` : ''}${mk}`);
}

// ── 1분마다 (서버 페이지 · 서버 없는 폰): 표 · 원숭이(하루 한 번) · 주간 텔레그램(월 09:05)
export async function cwTick(eng, { trades = [], now = Date.now(), send = tgSend, run = cwMonkeyRun } = {}) {
  const cfg = eng?.cfg || {};
  if (cwMode(cfg) === 'off') { cwStatus(cfg, null); return null; }
  const s = cwSum(cfg, trades, now, cwLoad(), true);
  let v = cwLoad();
  cwStatus(cfg, s, v);
  const wk = labAt(now, CW.weekHm, v.wk || '', CW.weekDow);
  if (wk) {
    v.wk = wk; cwSave(v);
    try { send(cwWeekText(cwTable(trades, { now, days: 7, mode: cfg.mode }), cwTable(trades, { now, days: 30, mode: cfg.mode }), v.mk), `cw:wk:${wk}`, cfg); } catch { /* 알림만 */ }
  }
  const d = labAt(now, CW.monkeyHm, v.mkDay || '');
  if (d && !eng.__cwBusy) {
    v.mkDay = d; cwSave(v); // 먼저 적음 (실패해도 하루 한 번)
    eng.__cwBusy = true;
    try { const mk = await run(eng, trades, now); v = cwLoad(); if (mk) { v.mk = mk.n > 0 ? mk : v.mk || null; v.mkLast = { at: now, n: mk.n || 0 }; cwSave(v); } cwStatus(cfg, cwSum(cfg, trades, now, v, true), v); }
    catch { /* 다음 날 */ } finally { eng.__cwBusy = false; }
  }
  return s;
}
export function cwInstall(eng, { on = () => true, trades = () => [], every = CW.loopMs, setI = setInterval } = {}) {
  if (!eng || eng.__cwOn) return false;
  eng.__cwOn = true;
  const go = () => { try { if (on() && !eng.roOn) cwTick(eng, { trades: trades() }).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 5000);
  return true;
}
