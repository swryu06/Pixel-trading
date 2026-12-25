// 📰 뉴스 신호 (기찬 · AI 0원): 뉴스 피드 4곳을 ⚡스캘핑 2분 · 그 외 5분마다 훑어 빗썸 코인 새 기사를 기록 → 30·60분 뒤 실제 비용 빼고 채점
//  먼저 기록만(그림자) → 호재 기사(상장·제휴·출시)가 비용 빼고 확실히 플러스로 증명되면 새 호재 기사에 바로 회의 (⚙ newsWatch · ⚡스캘핑)
//  회의가 결정 (직접 안 삼) · 보유 코인 악재 기사는 알림만 (자동 매도·매도 회의 없음)
//  행동은 engine.js 안에 있을 때와 똑같음: Object.assign(Engine.prototype, …) 로 붙임
import { fetchFeeds, coinMatcher, articleId, RELEVANT, SENT_ICON } from './news.js';
import { roundTripPct } from './risk.js';
import { bookImbalance, normCandles } from './ta.js';
import { priceAt, barStart } from './upgate.js';
import { simTrade, kstTo } from './backtest.js';
import { scalpPlan, atrPctOf, isScalp } from './sim.js';
import * as J from './journal.js';
import * as S from './store.js';
import { warnRead } from './market.js'; // 🚨 v226.15 빗썸 유의 목록 (못 읽으면 닫힘)
import { riskCrit, probFail, probWin } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 · 켜진 뒤 시험 기간
import { linkOk, linkSeen } from './links.js'; // 🔌 v170 불빛 · 📋 직무표 '데이터 못 받음'
import { NEWS_FREED as SEV_FREED, NEWS_NOTBAD as SEV_NOTBAD, newsSevere } from './newssev.js'; // 🚫 v228 큰 악재(막음)·경고(막지 않음) 가르기

// everyMin: 피드 훑는 간격 · freshMin: 이보다 오래된 기사는 새 소식 아님 · maxCoins: 코인이 이보다 많이 나오면 시황 모음 기사라 뺌
// 채점: scoreMin 분 뒤 1분봉 한 번 (+30·+60분 가격 · 표준 스캘핑 출구 재시뮬) · maxAgeH 시간 지나도 못 하면 버림
// 관문(호재만): 같은 코인 2시간 안 기사는 한 묶음 · 묶음 minN개↑ · 평균 minMean%↑ · t ≥ onT · 앞뒤 절반 모두 + → 켜짐. 켜진 뒤엔 t < offT 또는 평균 ≤ 0 일 때만 꺼짐
// 회의: 같은 코인 coolMin 분에 한 번 · 1시간 perHour 번 · 앞당긴 회의끼리 gapSec 초 (쿨다운·횟수는 보유 기록 st 에 저장: 폰이 앱을 껐다 켜도 그대로)
// lagSec: 피드·가격 받는 데 이보다 오래 걸리면(폰이 멈췄다 깨어남) 가격 받은 시각으로 기록 · 그때 기준 freshMin 지난 기사는 버림
export const NEWSW = { everyMin: { scalp: 2, swing: 5 }, freshMin: 30, futureMin: 5, maxCoins: 3, seenKeep: 500, get logKeep() { return S.room(300, 2000); }, /* 💽 v180 큰 저장소면 2000 */ titleMax: 60, scoreMin: 65, maxAgeH: 16, blockH: 2, minN: 20, minMean: 0.05, onT: 2, offT: 1, minDays: 8, looks: 2, coolMin: 30, perHour: 3, gapSec: 60, scoreEveryMin: 5, perScore: 4, lagSec: 60, spLast: 200 };
export const KIND_KO = { listing: '상장', partner: '제휴', launch: '출시', bad: '악재', move: '시세', other: '기타' };

// 🏷 제목 낱말로 종류 · 호재/악재 (악재가 이김: '상장 폐지' · '거래 지원 종료' · '상장 철회·연기' · '거래 중단'). '유의 종목 해제'는 상장 쪽 호재
//  '자금 유출' · '순유출'(ETF 돈 흐름)은 해킹 유출이 아니라 시세 소식
const W = {
  freed: SEV_FREED,
  notBad: SEV_NOTBAD,
  flow: /(자금|순)\s?유[입출]|유입\s?[·/,]?\s?유출/,
  notList: /비상장|상장(사|기업|지수|주식|회사)/g,
  bad: /해킹|탈취|유출|도난|상장\s?폐지|상폐|(상장|거래\s?지원)\s?(일시\s?)?(종료|철회|연기|무산|취소|보류|불발|실패|반대|중단|중지|정지)|거래\s?(일시\s?)?(중단|중지|정지)|유의\s?종목|(투자|거래)\s?(유의|주의|경고)|(입출금|출금|입금)\s?(일시\s?)?(중단|중지|정지)|소송|피소|조사|수사|고발|고소|기소|압수|제재|벌금|과징금|언락|락업\s?해제|대량\s?(매도|매각)|덤핑|파산|러그풀|사기|취약점|exploit|hack/i,
  listing: /상장|거래\s?지원|원화\s?마켓|마켓\s?추가|디지털\s?자산\s?추가/,
  partner: /제휴|파트너|협력|협업|협약|MOU|채택|도입|연동|맞손|손잡/i,
  launch: /출시|런칭|론칭|메인넷|업그레이드|하드포크|에어드[랍롭]|소각|바이백/,
  move: /급등|급락|상승|하락|반등|약세|강세|폭등|폭락|랠리|신고가|\d+(\.\d+)?\s?%/,
};
export const NEWS_FREED = W.freed, NEWS_NOTBAD = W.notBad; // 📐 v195 큰 악재 거르기(setups.hardVeto)가 같은 '해제'·'자금 유출' 빼기를 씀
export function classify(title) {
  const t0 = String(title || ''), freed = W.freed.test(t0), t = t0.replace(new RegExp(W.freed, 'g'), ' ').replace(W.notBad, ' ');
  if (W.bad.test(t)) return { k: 'bad', s: '악재' };
  const tl = t.replace(W.notList, ' ');
  const k = freed || W.listing.test(tl) ? 'listing' : W.partner.test(t) ? 'partner' : W.launch.test(t) ? 'launch' : W.move.test(t) || W.flow.test(t0) ? 'move' : 'other';
  return { k, s: ['listing', 'partner', 'launch'].includes(k) ? '호재' : '중립' };
}

// 🆕 새 기사 고르기: seen { at(처음 본 시각), ids } 에 없는 기사 · 게시 freshMin 분 안 · 코인 maxCoins 개 이하 (비트코인은 뺌)
//  처음 켰을 때(seen 없음)는 지금 기사를 다 본 것으로만 표시 (한꺼번에 쏟아지지 않게) · 처음 본 시각 전에 올라온 기사도 새 소식 아님
//  종류·호재/악재는 제목 전체로 (저장하는 제목은 60자로 자름: 뒤쪽 '해킹'을 놓치지 않게)
//  → { evs: [{ id, pub, m, t, k, s, src }], seen }
export function pickNew(articles, seen, match, now = Date.now()) {
  const first = !seen?.ids, ids = [...(seen?.ids || [])], has = new Set(ids), from = first ? now : seen.at || 0, evs = [];
  for (const a of articles || []) {
    const id = articleId(a.title || '');
    if (has.has(id)) continue;
    has.add(id); ids.push(id);
    if (first || !Number.isFinite(a.at) || a.at < from || now - a.at > NEWSW.freshMin * 60e3 || a.at - now > NEWSW.futureMin * 60e3) continue;
    const ms = match(a.title);
    if (ms.length > NEWSW.maxCoins) continue; // 시황 모음 기사
    const c = classify(a.title);
    for (const m of ms.filter(x => x !== 'KRW-BTC')) evs.push({ id, pub: a.at, m, t: String(a.title).slice(0, NEWSW.titleMax), k: c.k, s: c.s, ...(c.k === 'bad' ? { sev: newsSevere(a.title) ? 'block' : 'warn' } : {}), src: a.source || '' }); // 🚫 v228 sev: 큰 악재(막음)·경고(막지 않음) — 제목 전체로
  }
  return { evs, seen: { at: from, ids: ids.slice(-NEWSW.seenKeep) } };
}
// 피드 결과 → 기사 목록 (코인과 상관없는 기사가 섞인 피드는 코인·거시 낱말이 있는 기사만: 모든 코인 이름을 찾으니 흔한 낱말 오인 줄임)
export const feedArticles = got => (got || []).filter(g => !g.err).flatMap(g => g.a.filter(x => !g.f.filter || RELEVANT.test(x.title + ' ' + (x.summary || ''))));

// 💸 실제 왕복 비용(%): ⚙ ghostCost 면 그 코인 실제 비용(수수료 + 미끄러짐·호가 차이) · 매도호가로 기록했으면 사는 쪽 호가 반은 이미 값에 들어 있어 뺌. 끄면 예전 평평한 비용
//  호가를 못 받아 호가 차이(sp)를 모르면 spDef(그 코인 최근 호가 차이 → 최근 거래 평균, 👻 부검 유령 spDef 와 같은 생각)로 셈 (0으로 두면 낙관적)
export function newsCost(cfg, e, spDef = 0) {
  if (cfg.ghostCost === false) return roundTripPct(cfg);
  const sp = e.sp >= 0 ? e.sp : Math.max(0, +spDef || 0);
  return +Math.max(cfg.feePct * 2, J.roundTrip(cfg, e.m, sp) - (e.a ? sp / 2 : 0)).toFixed(3);
}
// 호가 차이 모를 때 쓸 값: 그 코인 가장 최근 기사 때 호가 차이 → 최근 거래(spLast건) 매수 때 호가 차이 평균 → 0
const fin = v => Number.isFinite(v);
export function spDefOf(m, log, trades = []) {
  const own = (log || []).filter(x => x.m === m && fin(x.sp)).at(-1);
  if (own) return own.sp;
  const sps = (trades || []).slice(-NEWSW.spLast).map(t => (fin(t.sp) ? t.sp : fin(t.ent?.spread) ? t.ent.spread : null)).filter(fin);
  return sps.length ? +(sps.reduce((a, b) => a + b, 0) / sps.length).toFixed(3) : 0;
}
// 1분봉 → 5분봉 (ATR 용)
export function bars5(bars) {
  const by = new Map();
  for (const b of [...(bars || [])].sort((x, y) => barStart(x) - barStart(y))) {
    const k = Math.floor(barStart(b) / 300e3), c = by.get(k);
    if (!c) by.set(k, { t: b.t, open: b.open, high: b.high, low: b.low, close: b.close });
    else { c.high = Math.max(c.high, b.high); c.low = Math.min(c.low, b.low); c.close = b.close; }
  }
  return [...by.values()];
}
// 📏 채점: n30·n60 (+30·+60분 가격 − 비용) · xr (표준 스캘핑 출구로 샀다면: 손절·목표·20분 점검·60분, 평평한 비용으로 돌린 뒤 실제 비용 차이를 뺌)
export function scoreNews(e, bars, cost, rtFlat) {
  if (!(e.px > 0)) return { n30: null, n60: null, xr: null };
  const net = p => p ? +((p / e.px - 1) * 100 - cost).toFixed(3) : null;
  const atr = atrPctOf(bars5((bars || []).filter(b => barStart(b) < e.at)), 12);
  const r = simTrade(bars, e.px, e.at, { ...scalpPlan(atr, rtFlat), rtPct: rtFlat });
  return { n30: net(priceAt(bars, e.at + 30 * 60e3)), n60: net(priceAt(bars, e.at + 60 * 60e3)), xr: r ? +(r.pct - (cost - rtFlat)).toFixed(3) : null };
}
export const newsDue = (log, now = Date.now()) => (log || []).filter(e => !e.sc && now - e.at >= NEWSW.scoreMin * 60e3);

// 📊 호재 기사 성적: 같은 코인 2시간 칸은 한 묶음(묶음 평균) → 시각 순서 · 평균 · t · 앞 절반 · 뒤 절반 (n30 기준)
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const r3 = v => v == null ? null : +v.toFixed(3);
export function newsStats(log) {
  const cl = new Map();
  for (const e of (log || []).filter(x => x.s === '호재' && Number.isFinite(x.n30))) {
    const k = `${e.m}|${Math.floor(e.at / (NEWSW.blockH * 3600e3))}`, c = cl.get(k);
    if (c) c.xs.push(e.n30); else cl.set(k, { at: e.at, xs: [e.n30] });
  }
  const ms = [...cl.values()].sort((a, b) => a.at - b.at).map(c => avg(c.xs)), h = Math.floor(ms.length / 2), t = J.tOf(ms);
  return { n: ms.length, mean: r3(avg(ms)), t: +Math.max(-99, Math.min(99, t)).toFixed(2), h1: r3(avg(ms.slice(0, h))), h2: r3(avg(ms.slice(h))), wait: (log || []).filter(x => !x.sc).length };
}
// 📅 🔧 v176 검사: 호재 묶음 → 한국 날짜 평균 (같은 날 묶음은 시장 흐름을 같이 타서 따로 세면 t 가 부풀음) → { B 날짜, n 묶음, mean, t, h1, h2 }
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function newsDays(log) {
  const cl = new Map();
  for (const e of (log || []).filter(x => x.s === '호재' && Number.isFinite(x.n30) && Number.isFinite(x.at))) {
    const k = `${e.m}|${Math.floor(e.at / (NEWSW.blockH * 3600e3))}`, c = cl.get(k);
    if (c) c.xs.push(e.n30); else cl.set(k, { at: e.at, xs: [e.n30] });
  }
  const by = new Map();
  for (const c of cl.values()) { const d = kd(c.at), o = by.get(d) || []; o.push(avg(c.xs)); by.set(d, o); }
  const ds = [...by.keys()].sort(), ms = ds.map(d => avg(by.get(d))), h = Math.floor(ms.length / 2), t = ms.length > 1 ? J.tOf(ms) : null;
  return { B: ms.length, n: cl.size, mean: r3(avg(ms)), t: t == null || !Number.isFinite(t) ? null : +Math.max(-99, Math.min(99, t)).toFixed(2), h1: r3(avg(ms.slice(0, h))), h2: r3(avg(ms.slice(h))), days: ds };
}
export const newsCrit = B => riskCrit(B, NEWSW.onT); // 📋 전체 기준 (날짜 수로)
// 🚦 관문 (호재만 · 히스테리시스): prev { on, at, from, up, seen } → { on, at(바뀐 시각), st, flip, from, up, seen, D, why }
//  🔧 v176 검사: 켜기 = 날짜 평균 · 날짜 minDays↑ · 묶음 minN↑ · t ≥ 전체 기준(날짜) · 앞뒤 절반 + · 새 날짜에 한 번만 보고 2번 연속 (피드 볼 때마다 보던 것)
//   · 켠 뒤: 예전처럼 t < offT 또는 평균 ≤ 0 → 끔 + 시험 기간 (켠 뒤 처음 20일 날짜 평균이 + 아니면 끔)
//   · 끈 뒤: 그 뒤 기사(at > from)로만 다시 증명 (끄자마자 같은 기록으로 다시 켜지던 것)
export function newsGate(log, prev = null, now = Date.now()) {
  const st = newsStats(log), was = !!prev?.on, mean = st.mean ?? 0, today = kd(now), from = fin(prev?.from) ? prev.from : 0;
  let on = was, up = fin(prev?.up) ? prev.up : 0, seen = prev?.seen || '', why = '', D = null;
  if (was) {
    const pl = prev?.at ? probWin((log || []).filter(x => x.s === '호재' && Number.isFinite(x.n30) && x.at > prev.at), x => kd(x.at)) : [], P = newsDays(pl);
    const prob = probFail(P.B, P.mean);
    if (st.t < NEWSW.offT || mean <= 0 || prob) { on = false; why = prob ? 'prob' : 'off'; }
  } else if (seen !== today) {
    D = newsDays(from ? (log || []).filter(x => x.at > from) : log);
    const ok = D.B >= NEWSW.minDays && D.n >= NEWSW.minN && D.mean >= NEWSW.minMean && D.t != null && D.t >= newsCrit(D.B) && D.h1 > 0 && D.h2 > 0;
    up = ok ? up + 1 : 0; seen = today;
    if (up >= NEWSW.looks) { on = true; up = 0; why = 'proof'; }
  }
  const flip = on !== was;
  return { on, at: flip ? now : prev?.at || 0, st, flip, from: flip && !on ? now : from, up, seen, D, why };
}
export const gateSave = g => ({ on: g.on, at: g.at, from: g.from || 0, up: g.up || 0, seen: g.seen || '' });
// 🎯 회의 열 기사 하나 고르기 (켜졌을 때만): 너무 지난 기사는 버림 · 앞당긴 회의 gapSec 초 · 1시간 perHour 번 · 같은 코인 coolMin 분 · 보유·유의·막힌 코인 빼고
//  → { pick, q(남은 줄) } · 막힌 코인은 줄에 남겨 둠 (풀리면 신선할 때까지 다시 봄)
export function newsPick(q, { now = Date.now(), lastEarly = 0, meets = [], cool = {}, held = new Set(), warn = new Set(), blockOf = () => '' } = {}) {
  const live = (q || []).filter(e => now - e.pub <= NEWSW.freshMin * 60e3);
  if (now - lastEarly < NEWSW.gapSec * 1e3 || meets.filter(t => now - t < 3600e3).length >= NEWSW.perHour) return { pick: null, q: live };
  const i = live.findIndex(e => !held.has(e.m) && !warn.has(e.m) && !(now - (cool[e.m] || 0) < NEWSW.coolMin * 60e3) && !blockOf(e.m));
  return i < 0 ? { pick: null, q: live } : { pick: live[i], q: live.filter((_, j) => j !== i) };
}

// 🖼 📰 뉴스 신호 카드 (기록 탭)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = v => v == null ? '—' : (v > 0 ? '+' : '') + v + '%';
const sc = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
const kt = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
export function newsCard({ log = S.load('newsLog', []), gate = S.load('newsGate', {}), cfg = {}, names = {}, now = Date.now() } = {}) {
  const st = newsStats(log), g = { on: !!gate?.on }; // 🔧 v176 검사: 저장된 관문 상태 그대로 (켜기는 하루 한 번 2번 연속이라 여기서 다시 판단 안 함)
  const state = cfg.newsWatch === false ? '꺼짐 (⚙): 피드를 안 훑어요' : g.on ? `✓ 켜짐${gate?.at ? ` (${kt(gate.at)}부터)` : ''}: 새 호재 기사가 오면 바로 회의 (⚡스캘핑)` : '기록만 (그림자): 회의·매수 없이 기사와 30·60분 뒤 결과만 적어요';
  const half = st.n ? `앞 절반 ${pc(st.h1)} · 뒤 절반 ${pc(st.h2)}` : '—';
  const grid = `<div class="grid3"><div><span>호재 묶음</span><b>${st.n}개</b><span>${NEWSW.minN}개부터 판단</span></div><div><span>30분 뒤 평균 (비용 뺌)</span><b class="${sc(st.mean)}">${pc(st.mean)}</b><span>t ${st.n ? st.t : '—'}</span></div><div><span>앞뒤 절반</span><b>${st.n ? (st.h1 > 0 && st.h2 > 0 ? '둘 다 +' : '아님') : '—'}</b><span>${half}</span></div></div>`;
  const rows = (log || []).slice(-10).reverse().map(e => `<tr><td>${kt(e.at)}</td><td>${esc(names[e.m] || e.m.slice(4))}${e.held ? ' (보유)' : ''}</td><td>${SENT_ICON[e.s] || ''} ${KIND_KO[e.k] || e.k}</td><td>${esc(String(e.t).slice(0, 24))}</td><td class="${sc(e.n30)}">${e.sc ? pc(e.n30) : '채점 전'}</td></tr>`).join('');
  const tb = rows ? `<table class="sb"><tr><th>시각</th><th>코인</th><th>종류</th><th>제목</th><th>30분 뒤</th></tr>${rows}</table>` : '<p class="empty">아직 기록된 새 기사가 없습니다.</p>';
  return grid + tb + `<p class="note">${state}<br>기사 ${(log || []).length}건 (채점 대기 ${st.wait}건)</p>`;
}

export const methods = {
  // 📰 tick 에서 기다리지 않고 부름 (한 번에 하나): 피드 훑기 → 새 기사 기록 → 채점 → 관문
  async newsTick(now = Date.now()) {
    if (this.newsBusy) return;
    this.newsBusy = true;
    try {
      if (this.cfg.newsWatch === false) return;
      // 🚨 v170: 빗썸 이상 · 새 매수 멈춤 · 브레이커 제한이어도 피드는 계속 훑음 → 보유 코인 악재 알림은 절대 안 꺼짐 (채점도 계속)
      //  그동안은 사는 쪽만 쉼: 유의 종목 조회 · 회의 줄에 올리기 · 앞당긴 회의
      const buyOff = !!(this.down || this.st.kill || ['constrained', 'stopped'].includes(this.brakeLevel));
      const every = NEWSW.everyMin[isScalp(this.cfg) ? 'scalp' : 'swing'] * 60e3;
      if (now - (this.newsAt || 0) >= every) { this.newsAt = now; await this.newsPoll(now, { buyOff }).catch(() => {}); } // 조용히 실패 (다음에 다시)
      if (now - (this.newsScAt || 0) >= NEWSW.scoreEveryMin * 60e3) { this.newsScAt = now; await this.newsScore(now).catch(() => {}); }
    } finally { this.newsBusy = false; }
  },
  async newsPoll(now = Date.now(), { buyOff = false } = {}) {
    const clk = this.newsClock || Date.now, w0 = clk(); // 실제로 걸린 시간 재기 (폰이 멈췄다 깨어난 것 알아채기)
    const got = await fetchFeeds(this.cfg, { fetchImpl: this.newsFetch, now });
    if (!got || got.every(g => g.err)) { linkSeen('feeds', false, { now, err: got?.[0]?.err || '피드 없음' }); return 0; } // 🔌 v170 기록만
    linkOk('feeds', now);
    let list; // 빗썸 목록을 못 받아도(빗썸 이상) 지난 목록 · 없으면 보유 코인만으로 찾음 (보유 코인 악재 알림이 먼저)
    try { list = await this.krwMarkets(now); } catch { list = this.allM?.list || this.st.positions.map(p => p.market); }
    const mk = this.allM?.at ?? 'held:' + list.join(',');
    const posName = m => this.st.positions.find(p => p.market === m)?.name || '';
    if (!this.newsM || this.newsM.at !== mk) this.newsM = { at: mk, f: coinMatcher(list.map(m => ({ market: m, korean_name: this.names?.[m] || posName(m), english_name: this.enNames?.[m] || '' }))) };
    const r = pickNew(feedArticles(got), S.load('newsSeen', null), this.newsM.f, now);
    S.save('newsSeen', r.seen);
    if (!r.evs.length) return 0;
    const ms = [...new Set(r.evs.map(e => e.m))];
    const [ts, obs] = await Promise.all([this.api.ticker(ms).catch(() => []), this.api.orderbook(ms).catch(() => [])]);
    const lag = clk() - w0, at = lag > NEWSW.lagSec * 1e3 ? now + lag : now; // 오래 걸렸으면 가격 받은 시각으로 (기록 시각과 가격이 같은 순간)
    const evs = r.evs.filter(v => at - v.pub <= NEWSW.freshMin * 60e3); // 그 시각 기준으로도 30분 안 기사만 (본 기사 표시는 이미 저장)
    if (!evs.length) return 0;
    const tp = Object.fromEntries((ts || []).map(t => [t.market, +t.trade_price])), ob = Object.fromEntries((obs || []).map(o => [o.market, o]));
    const held = new Set(this.st.positions.map(p => p.market)), on = !!S.load('newsGate', {})?.on, log = S.load('newsLog', null) || [];
    let warn = null;
    for (const v of evs) {
      const { k, s } = v, b = ob[v.m], ask = +b?.orderbook_units?.[0]?.ask_price, sp = bookImbalance(b)?.spreadPct, h = held.has(v.m);
      const e = { id: v.id, at, pub: v.pub, m: v.m, k, s, t: v.t, ...(v.sev ? { sev: v.sev } : {}), px: ask > 0 ? ask : tp[v.m] || null, ...(ask > 0 ? { a: 1 } : {}), ...(h ? { held: 1 } : {}), ...(sp != null ? { sp } : {}) };
      log.push(e);
      const name = this.names?.[v.m] || posName(v.m) || v.m.slice(4);
      if (h && s === '악재') { this.ui.say('NOVA', `🚨 보유 중인 ${name} 악재 기사: "${v.t}". 자동으로 팔지는 않아요. 직접 확인해 주세요.`); this.ui.alert?.(); continue; }
      if (on && s === '호재' && !h && isScalp(this.cfg) && !buyOff) { // 새 매수 쉬는 동안(buyOff)은 기록만
        if (!warn) { const wr = await warnRead(this.api); warn = wr.ok ? wr.set : { has: () => true, size: 0, bad: wr.why }; } // 빗썸 유의 종목은 회의 안 함 · 🚨 v226.15 목록을 못 읽으면 다 안 함 (닫힘)
        this.newsWarn = warn;
        if (!warn.has(v.m)) { (this.newsQ ||= []).push({ m: v.m, t: v.t, k, pub: v.pub, src: v.src }); this.log(`📰 ${name} 새 호재 기사 "${v.t.slice(0, 30)}" → 회의 줄에 올림`, 'NOVA'); continue; }
      }
      this.log(`📰 기록만: ${name} 새 소식 "${v.t.slice(0, 30)}" (${KIND_KO[k]} ${SENT_ICON[s]}) · 30·60분 뒤 채점${buyOff && on && s === '호재' ? ' (지금은 새 매수 쉼)' : ''}`, 'NOVA');
    }
    S.save('newsLog', log.slice(-NEWSW.logKeep));
    return evs.length;
  },
  // 📏 채점 (5분마다 최대 4건, 1분봉 한 번) → 관문 다시 계산 · 바뀌면 기찬이 알림
  async newsScore(now = Date.now()) {
    const log = S.load('newsLog', null) || [], rtFlat = roundTripPct(this.cfg), cache = {};
    let n = 0, got = 0, trs = null; // trs: 호가 차이 모르는 기사가 있을 때만 최근 거래를 읽음
    for (const e of newsDue(log, now)) {
      if (!(e.px > 0) || now - e.at > NEWSW.maxAgeH * 3600e3) { e.sc = 1; if (e.px > 0) e.x = 1; n++; continue; } // 가격 모름 · 너무 지남 → 채점 없이 끝
      if (got >= NEWSW.perScore) continue;
      const to = kstTo(Math.min(now, e.at + 125 * 60e3)), key = e.m + to;
      if (!cache[key]) { got++; try { cache[key] = normCandles(await this.api.candles(e.m, 1, 200, to)); } catch { continue; } }
      const spDef = e.sp >= 0 || this.cfg.ghostCost === false ? 0 : spDefOf(e.m, log, trs ||= J.trades()); // 호가 차이는 코인 시세라 실전·가상 거래 모두
      Object.assign(e, scoreNews(e, cache[key], newsCost(this.cfg, e, spDef), rtFlat), { sc: 1 }); n++;
    }
    if (n) S.save('newsLog', log);
    const prev = S.load('newsGate', {}) || {}, g = newsGate(log, prev, now);
    if (g.flip || g.seen !== (prev.seen || '') || g.up !== (prev.up || 0)) S.save('newsGate', gateSave(g)); // 🔧 v176 검사: 하루 한 번 확인 · 연속 횟수 · 끈 때도 저장
    if (g.flip) {
      this.ui.say('NOVA', g.on ? `📰 뉴스 신호가 증명됐어요 (${g.D?.B ?? '—'}일 · 호재 묶음 ${g.D?.n ?? g.st.n}개 · 날짜 평균 ${pc(g.D?.mean ?? g.st.mean)} 비용 뺌 · t ${g.D?.t ?? g.st.t} · ${NEWSW.looks}번 연속). 이제 새 호재 기사가 오면 바로 회의합니다 (사는 건 회의가 정해요).` : g.why === 'prob' ? `📰 뉴스 신호를 껐어요 (켠 뒤 시험 기간: 켠 뒤 처음 날짜 평균이 + 아님). 다시 기록만 하고, 이제부터 쌓이는 기사로 다시 증명해요.` : `📰 뉴스 신호 성적이 떨어져서 (평균 ${pc(g.st.mean)} · t ${g.st.t}) 다시 기록만 합니다.`);
      if (!g.on) this.newsQ = [];
    }
    return n;
  },
  // 🎯 앞당긴 회의 (upbitEarly 안: 업비트 상장 공지 다음 · 업비트 선행 앞). 켜졌을 때만 · ⚡스캘핑만
  newsEarly(now = Date.now()) {
    if (this.cfg.newsWatch === false || !isScalp(this.cfg) || !this.newsQ?.length || this.down || this.st.kill || ['constrained', 'stopped'].includes(this.brakeLevel)) return null; // 사는 쪽만 쉼 (줄은 그대로 · 30분 지나면 newsPick 이 버림)
    if (!S.load('newsGate', {}).on) { this.newsQ = []; return null; }
    const ph = this.ph(), held = new Set(this.st.positions.map(p => p.market)), st = this.st;
    const cool = Object.fromEntries(Object.entries(st.newsCool || {}).filter(([, t]) => now - t < NEWSW.coolMin * 60e3)), meets = (st.newsMeets || []).filter(t => now - t < 3600e3);
    const r = newsPick(this.newsQ, { now, lastEarly: st.lastEarly || 0, meets, cool, held, warn: this.newsWarn || new Set(), blockOf: m => this.block(ph, m, null, true, true) });
    this.newsQ = r.q;
    if (!r.pick) return null;
    const e = r.pick, name = this.names?.[e.m] || e.m.slice(4), minAgo = Math.max(0, Math.round((now - e.pub) / 60e3));
    st.newsCool = { ...cool, [e.m]: now }; st.newsMeets = [...meets, now]; this.save(); // 💾 같은 코인 30분 · 1시간 3번을 보유 기록에 (앱을 다시 켜도 그대로)
    return { kind: 'news', focus: [{ market: e.m, name, news: { title: e.t, kind: e.k, minAgo, pub: e.pub, src: e.src } }], who: 'NOVA', text: `📰 ${name} 새 소식: "${e.t}" (${minAgo}분 전). 바로 회의합니다.` };
  },
};
