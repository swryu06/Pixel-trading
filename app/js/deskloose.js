// 🎯 v226.31 유진 사는 조건 완화 (대표님: "사는 조건 조금 완화 · 바로 실전") · 코드 · AI 0원
//  원래 규칙: (A 또는 E) 그리고 (B 또는 C) 그리고 (D 또는 E) 그리고 F · 원래 규칙을 넘은 신호는 하나도 안 바뀜 (크기·기록·증명 그대로)
//  완화 (원래 규칙을 못 넘은 신호만 · 넷을 같이):
//   1. 셋 중 둘: [(A 또는 E) · (B 또는 C) · (D 또는 E)] 중 2개 + F (F 는 꼭) · 가족 2개↑ 도 그대로
//   2. B 체결 쏠림 p80 → p70 · C 위 5호가 매수 우위 p75 → p65
//   3. E VWAP −1.5σ → −1.2σ · 1분 RSI < 25 → < 30
//   4. D 마지막 닫힌 5분봉 종가 > 5분 EMA20 도 됨
//  그대로: 기대 ≥ 왕복 비용 × 1.5 (나쁜 시간 × 2) · F · 손절(구조 · 최소 0.3% · 1.2% 넘으면 안 삼) · 목표·본전·30분 · 쉼 · 보유 3 · 하루 한도 · 브레이커 · 잠금 · codeBuy 길
//  완화 매수: 크기 ×0.5 (첫 20번 ×0.5 등과 곱함 · 5,000원 아래면 codeBuy 가 안 삼) · pos.dk.loose = 1 · 일지 trade.dk.loose = 1
//  실전은 이미 🟢 실전인 코인에서만 · 그 밖은 완화 그림자 (v.lrows · 원래 그림자 v.rows·증명·교체 증거·성적표에 안 섞임)
//  자동 되돌리기 (⚙ deskLoose 'auto' 기본): 최근 실전 완화 15번 손익 합(수수료 뺀 원) < 0 → 완화 끔 (저장 · 한 번 말함)
//   'on' 늘 켬 (자동 되돌리기 없음) · 'off' 끔 (그림자만 기록) · 자동으로 꺼진 뒤 ⚙ 에서 다른 값 → 'auto' 로 다시 저장하면 다시 켜고 그 뒤 거래부터 셈
//   (고침 2: 저장할 때 cfg.deskLooseAt 를 적어 엔진이 안 돌 때 바꿔도 됨)
import { voteMatch } from './desktechx.js';
import { REG_BLOCK, weightOf } from './deskstudy.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

export const DL = Object.freeze({ pB: 0.7, pC: 0.65, eK: 1.2, eRsi: 30, half: 0.5, n: 15, days: 7, tickMs: 30e3 });
export const LOOSE_MODES = Object.freeze(['auto', 'off', 'on']);
export const deskLooseOf = cfg => (LOOSE_MODES.includes(cfg?.deskLoose) ? cfg.deskLoose : 'auto');
export const LOOSE_KO = Object.freeze({ g: '셋 중 둘', B: '체결 p70', C: '호가 p65', E: '눌림 −1.2σ·RSI<30', D: '5분 EMA20 위' });

// 원래 규칙의 세 묶음 몇 개 찼나
export const looseGroups = f => [!!(f.A || f.E), !!(f.B || f.C || f.G), !!(f.D || f.E)].filter(Boolean).length;

// 완화 합의 (원래 deskConf 를 못 넘은 신호에만 부름)
//  f·fv: 원래 가족 · lf: 완화로만 켜진 가족 { B, C, D, E } (true 면 완화 기준 통과)
//  → { ok, n, g, why, f, fv, tags: ['셋 중 둘', '체결 p70', …] }
export function looseConf(f = {}, fv = null, lf = {}) {
  const F = { ...f }, V = fv ? { ...fv } : null, add = [];
  for (const k of ['B', 'C', 'D', 'E']) if (!f[k] && lf[k]) { F[k] = true; add.push(k); if (V) V[k] = (V[k] || []).length ? V[k] : [k]; }
  const on = ['A', 'B', 'C', 'D', 'E', 'G'].filter(k => F[k]);
  const n = V ? voteMatch(Object.fromEntries(on.map(k => [k, (V[k] || []).length ? V[k] : [k]]))) : on.length, g = looseGroups(F);
  const out = (ok, why) => ({ ok, n, g, why, f: F, fv: V, tags: [...(g < 3 ? [LOOSE_KO.g] : []), ...add.map(k => LOOSE_KO[k])] });
  if (!F.F) return out(false, 'BTC 5분 약함');
  if (g < 2) return out(false, '완화: 셋 중 둘도 못 채움');
  if (n < 2) return out(false, '가족 2개 미만');
  return out(true, '');
}
// 🎯 v226.31 고침 1: 🎓 공부 관문(sg)이 뺀 가족은 완화로 다시 못 켬
//  lf: 완화로 켜진 가족 · f0: 관문 전 원래 가족 · sg: studyGate 결과 · items: 시험대 장치 (🌦 f_rg 가 반무게↑ 이면 그 장세의 막힌 가족은 완화도 안 됨)
export function looseGate(lf = {}, f0 = {}, sg = null, items = {}) {
  const out = {};
  const rg = sg && weightOf(items?.f_rg) > 0 ? (REG_BLOCK[sg.ctx?.rg] || []) : [];
  for (const k of ['B', 'C', 'D', 'E']) out[k] = !!lf[k] && !(sg && f0?.[k] && !sg.f?.[k]) && !rg.includes(k);
  return out;
}
export const looseSay = (name, tags = []) => `🎯 ${name} 완화 조건으로 반만 삽니다 (${tags.slice(0, 2).join(' · ') || '완화'})`;
export const looseSizeK = k => r3((k > 0 ? k : 1) * DL.half);

// 최근 실전 완화 거래 15번 (닫힌 · 이 모드 · from 뒤) 손익 합(원)
export function looseRecent(trades = [], { mode = null, from = 0, n = DL.n } = {}) {
  const T = trades.filter(t => t?.via === 'desk' && t.dk?.loose && !t.hot && !t.gone && fin(t.pnl) && (!mode || t.mode === mode) && Date.parse(t.at) >= (from || 0))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  const sum = Math.round(T.reduce((a, t) => a + t.pnl, 0));
  return { n: T.length, sum, off: T.length >= n && sum < 0 };
}
export const looseOffSay = sum => `🎯 완화 매수 최근 ${DL.n}번 합계 −${Math.abs(Math.round(sum)).toLocaleString()}원이라 원래 조건으로 돌아갑니다`;

// 저장된 상태(ds.loose) 갱신 · { live: 실전 완화 되나, ch: 바뀜, say: 한 번 할 말, why }
export function looseTick(ds = {}, cfg = {}, trades = [], now = Date.now()) {
  const md = deskLooseOf(cfg), L = (ds.loose ||= {}); let ch = false, say = '';
  if (L.seen !== md) { if (md === 'auto' && L.seen && L.off) { delete L.off; L.from = now; } L.seen = md; ch = true; }
  // 🎯 v226.31 고침 2: ⚙ 에서 바꾼 때(cfg.deskLooseAt)가 자동으로 끈 때보다 뒤면 다시 켬 (사이에 틱이 없어도 · 엔진 멈춤·쉬는 시간에 바꿔도)
  const la = fin(+cfg?.deskLooseAt) ? +cfg.deskLooseAt : 0;
  if (md === 'auto' && L.off && la > (+L.off.at || 0)) { delete L.off; L.from = la; ch = true; }
  if (md === 'auto' && !L.off) {
    const r = looseRecent(trades, { mode: cfg?.mode || null, from: L.from || 0 });
    if (r.off) { L.off = { at: now, sum: r.sum, n: r.n }; ch = true; say = looseOffSay(r.sum); }
  }
  const live = md === 'on' || (md === 'auto' && !L.off);
  return { live, ch, say, md, why: live ? '' : md === 'off' ? '⚙ 완화 끔' : `완화 최근 ${DL.n}번 합계 ${(L.off?.sum ?? 0).toLocaleString()}원 → 원래 조건` };
}

// 패널 성적 (최근 7일): 원래 vs 완화 · 그림자(비용 뺀 %) · 실전(원)
export function looseStats({ rows = [], lrows = [], trades = [], mode = null, now = Date.now(), days = DL.days } = {}) {
  const from = now - days * 86400e3;
  const sh = R => { const x = R.filter(r => fin(r.net) && r.t >= from), n = x.length, s = x.reduce((a, r) => a + r.net, 0); return { n, win: n ? x.filter(r => r.win).length / n : null, avg: n ? r3(s / n) : null, sum: r2(s) }; };
  const tr = trades.filter(t => t?.via === 'desk' && !t.hot && !t.gone && fin(t.pct) && (!mode || t.mode === mode) && Date.parse(t.at) >= from);
  const lv = T => { const n = T.length, s = T.reduce((a, t) => a + (t.pnl || 0), 0); return { n, win: n ? T.filter(t => t.pnl > 0).length / n : null, avg: n ? Math.round(s / n) : null, sum: Math.round(s), pct: n ? r2(T.reduce((a, t) => a + t.pct, 0) / n) : null }; };
  return { sh: { o: sh(rows), l: sh(lrows) }, live: { o: lv(tr.filter(t => !t.dk?.loose)), l: lv(tr.filter(t => t.dk?.loose)) } };
}
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%` : '—');
const wr = v => (fin(v) ? `${Math.round(v * 100)}%` : '—');
const won = v => (fin(v) ? `${v > 0 ? '+' : ''}${Math.round(v).toLocaleString()}원` : '—');
export function looseCardHtml({ cfg = {}, ds = {}, v = {}, trades = [], now = Date.now(), esc = s => String(s ?? '') } = {}) {
  const md = deskLooseOf(cfg), L = ds?.loose || {}, S = looseStats({ rows: v.rows || [], lrows: v.lrows || [], trades, mode: cfg.mode || null, now });
  const R = looseRecent(trades, { mode: cfg.mode || null, from: L.from || 0 });
  const st = md === 'off' ? '⚙ 끔 (완화 신호는 그림자만)' : md === 'on' ? '✓ 늘 켬 (자동 되돌리기 없음)' : L.off ? `⛔ 자동으로 원래 조건 (최근 ${DL.n}번 합계 ${won(L.off.sum)}) · ⚙ 완화를 다른 값으로 저장 → 다시 자동으로 저장하면 다시 켬` : `✓ 켬 · 최근 실전 완화 ${R.n}/${DL.n}번 합계 ${won(R.sum)} (${DL.n}번 합계 < 0 이면 자동으로 원래 조건)`;
  const td = ds?.days?.[kstDay(now)] || {};
  const tr = (k, a, b) => `<tr><td>${esc(k)}</td><td>${a.n}</td><td>${wr(a.win)}</td><td>${a.pct !== undefined ? pc(a.pct) : pc(a.avg)}</td><td>${a.pct !== undefined ? won(a.sum) : pc(a.sum)}</td></tr>`;
  return `<h4>🎯 완화 매수 (셋 중 둘 · 체결 p70 · 호가 p65 · 눌림 −1.2σ·RSI<30 · 5분 EMA20 위)</h4><p class="note">${esc(st)} · 완화 매수는 크기 ×${DL.half} · 실전 🟢 코인만 · 오늘 완화 신호 ${td.lsig || 0} · 그림자 ${td.lsh || 0}</p>`
    + `<table class="sb dk-loose"><tr><th>최근 ${DL.days}일</th><th>횟수</th><th>승률</th><th>한 번 평균</th><th>합계</th></tr>${tr('그림자 · 원래', S.sh.o)}${tr('그림자 · 완화', S.sh.l)}${tr('실전 · 원래', S.live.o)}${tr('실전 · 완화', S.live.l)}</table>`;
}
