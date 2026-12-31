// 📈 업비트 선행 · 📢 업비트 공지 (공개 자료, 키 없음, AI 0원)
//  - 선행: 국내 거래는 업비트가 훨씬 커서 빗썸이 몇 초~몇십 초 늦게 따라가는 일이 많음.
//          15초마다 두 거래소 가격을 같이 받아, 업비트가 1분 새 먼저 크게 움직였는데 빗썸이 아직이면 신호.
//  - 공지: 업비트 거래 공지(신규 상장 · 유의 종목 지정 · 거래지원 종료). 같은 코인이 빗썸에서도 크게 움직임.
//          공지 목록은 업비트 웹이 쓰는 비공식 주소라 바뀌면 못 받을 수 있음 (못 받으면 조용히 쉼).
// 받는 길: 폰에서 바로 → 안 되면 AWS 전달 서버의 정해진 /upbit/* 경로 (서버 업데이트 필요)
import { relayBase } from './bithumb.js';
import { linkOk, linkFail, linkSeen, linkUntil, linkForget } from './links.js';

export const UPBIT = {
  everySec: 15, keepMin: 12, winSec: 60,
  leadPct: 0.5,      // 업비트가 1분 새 이만큼 오르고
  followRatio: 0.5,  // 빗썸은 그 절반도 안 따라왔고
  gapPct: 0.3,       // 두 거래소 가격 차이가 평소보다 이만큼 벌어졌으면 → 선행 신호
  dropPct: 0.5,      // 보유 코인: 업비트가 1분 새 이만큼 먼저 빠지면 매도 회의
  noticeEverySec: 60, freshMin: 30, timeoutMs: 6000, failMin: 10,
  cooldownMin: 30, listingCooldownH: 6, blockH: 24, maxMarkets: 60,
};
const okM = m => /^KRW-[A-Z0-9]{1,12}$/.test(m);
export const SRC = {
  markets: { direct: () => 'https://api.upbit.com/v1/market/all?is_details=true', relay: () => '/upbit/markets' }, // is_details: 공식 유의 종목 표시(market_event.warning) 포함 (서버 경로는 표시 없이 목록만)
  ticker: { direct: ms => `https://api.upbit.com/v1/ticker?markets=${ms.join(',')}`, relay: ms => `/upbit/ticker/${ms.join(',')}` },
  tickerW: { direct: ms => `https://api.upbit.com/v1/ticker?markets=${ms.join(',')}`, relay: ms => `/upbit/ticker/${ms.join(',')}` }, // 📡 넓힌 감시 코인 (같은 주소 · 실패해도 원래 감시는 안 쉬게 따로 셈, 서버 경로는 60개까지)
  tickerD: { direct: ms => `https://api.upbit.com/v1/ticker?markets=${ms.join(',')}`, relay: ms => `/upbit/ticker/${ms.join(',')}` }, // 👀 v228.45 유진 데스크 코인 3초 (같은 주소·경로 · 실패해도 다른 감시는 안 쉬게 따로 셈)
  orderbook: { direct: ms => `https://api.upbit.com/v1/orderbook?markets=${ms.join(',')}`, relay: ms => `/upbit/orderbook/${ms.join(',')}` }, // 🏯 v228.x 업비트 그림자: 빗썸 실제 체결 때 한 번 (서버 경로는 업데이트 뒤 · 10개까지)
  notices: { direct: () => 'https://api-manager.upbit.com/api/v1/announcements?os=web&page=1&per_page=20&category=trade', relay: () => '/upbit/notices' },
  ticks: { direct: m => `https://api.upbit.com/v1/trades/ticks?market=${encodeURIComponent(m)}&count=200`, relay: null }, // 🧾 업비트 체결 쏠림: 폰에서 바로만 (서버 경로 없음 · 못 받으면 30초부터 두 배씩 쉬고 '못 받음')
};

const route = new Map();
// 🔌 v170: 실패하면 30초 → 1분 → 2분 → 4분 → 최대 10분 쉼 (links.js). 업비트·전달 서버가 4xx·429 로 거절하면 10분 그대로 (Retry-After 가 더 길면 그만큼)
export function _resetUpbit() { route.clear(); linkForget('upbit:'); }
export const upDownUntil = kind => linkUntil('upbit:' + kind); // 그 자료를 쉬는 끝 시각 (최근 실패 · 0 이면 안 쉼)
export async function upGet(kind, arg, cfg = {}, { fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now() } = {}) {
  if (linkUntil('upbit:' + kind) > now) throw new Error('잠시 쉼 (최근 실패)');
  const base = relayBase(cfg.relayIP), S = SRC[kind], ways = [['direct', S.direct(arg), {}]];
  if (base && S.relay) ways.push(['relay', base + S.relay(arg), { 'x-relay-key': cfg.relayKey || '' }]); // relay 가 없는 자료(체결)는 폰에서 바로만
  if (route.get(kind) === 'relay') ways.reverse();
  const errs = [];
  let status = 0, retryAfter = null;
  for (const [how, url, headers] of ways) {
    try {
      const r = await fetchImpl(url, { headers, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(UPBIT.timeoutMs) });
      if (!r.ok) {
        if (r.status >= 400 && r.status < 500 && !status) { status = r.status; retryAfter = r.headers?.get?.('retry-after') ?? null; }
        const body = how === 'relay' ? String(await r.text?.().catch(() => '') ?? '').trim() : '';
        if (how === 'relay') linkSeen('relay', r.status !== 403, { now, status: r.status, err: `HTTP ${r.status}` }); // 전달 서버는 답함 (403 = 비밀번호 틀림)
        throw new Error(how === 'relay' && r.status === 404 && body === 'not found' ? '서버에 경로 없음 (서버 업데이트 필요)' : `HTTP ${r.status}`);
      }
      const j = await r.json();
      route.set(kind, how);
      linkOk('upbit:' + kind, now);
      if (how === 'relay') linkOk('relay', now);
      return { j, how };
    } catch (e) {
      if (how === 'relay' && !e?.message?.startsWith?.('HTTP') && !/경로 없음/.test(e?.message)) linkSeen('relay', false, { now, err: e });
      errs.push(`${how === 'relay' ? '서버' : '폰'}: ${e?.name === 'TypeError' ? '연결 막힘' : e?.name === 'TimeoutError' ? '응답 없음' : e?.message || e}`);
    }
  }
  linkFail('upbit:' + kind, { now, status, retryAfter, err: errs.join(' / '), longMs: UPBIT.failMin * 60e3 });
  throw new Error(errs.join(' / '));
}

// ── 선행: 두 거래소 가격 기록
export class UpbitLead {
  constructor(P = UPBIT) { this.P = P; this.h = []; this.markets = null; this.marketsAt = 0; }
  push(at, up, bt) {
    this.h.push({ at, up, bt });
    while (this.h.length && at - this.h[0].at > this.P.keepMin * 60e3) this.h.shift();
  }
  // 1분 전 기록 (45~90초 전 중 가장 오래된 것)
  ago(now) { return this.h.find(x => now - x.at <= (this.P.winSec + 30) * 1e3 && now - x.at >= (this.P.winSec - 15) * 1e3); }
  // 코인 하나: 1분 등락(업비트·빗썸), 지금 가격 차이(빗썸÷업비트−1)와 평소(기록 중앙값)
  info(m, now = Date.now()) {
    const last = this.h.at(-1), prev = this.ago(now);
    if (!last?.up[m] || !last?.bt[m]) return null;
    const gaps = this.h.filter(x => x.up[m] && x.bt[m]).map(x => (x.bt[m] / x.up[m] - 1) * 100).sort((a, b) => a - b);
    const usual = gaps[gaps.length >> 1], gap = (last.bt[m] / last.up[m] - 1) * 100;
    const r = (a, b) => a && b ? +((a / b - 1) * 100).toFixed(2) : null;
    return { up1m: prev ? r(last.up[m], prev.up[m]) : null, bt1m: prev ? r(last.bt[m], prev.bt[m]) : null, gapPct: +gap.toFixed(2), usualGapPct: +usual.toFixed(2), n: gaps.length };
  }
  // 업비트가 먼저 오름: 빗썸이 아직 못 따라옴 + 가격 차이가 평소보다 벌어짐 (기록이 5번 이상 쌓인 뒤부터)
  sane(x) { const r = this.P.gapSane; return !r || (x.usualGapPct >= r[0] && x.usualGapPct <= r[1]); }
  leads(now = Date.now()) {
    const last = this.h.at(-1); if (!last) return [];
    return Object.keys(last.up).map(m => ({ market: m, ...this.info(m, now) })).filter(x => x.n >= 5 && this.sane(x) && x.up1m != null
      && x.up1m >= this.P.leadPct && x.bt1m <= x.up1m * this.P.followRatio && x.usualGapPct - x.gapPct >= this.P.gapPct).sort((a, b) => b.up1m - a.up1m);
  }
  // 🚧 업비트가 최근 1분 반 고점에서 얼마나 꺾였나 (%)
  fade(m, now = Date.now()) {
    const xs = this.h.filter(x => now - x.at <= (this.P.winSec + 30) * 1e3 && x.up[m]);
    const last = this.h.at(-1)?.up[m];
    if (!xs.length || !last) return null;
    const peak = Math.max(...xs.map(x => x.up[m]));
    return +((peak / last - 1) * 100).toFixed(2);
  }
  // 보유 코인: 업비트가 먼저 빠짐
  drop(m, now = Date.now()) {
    const x = this.info(m, now);
    return x && x.n >= 5 && this.sane(x) && x.up1m != null && x.up1m <= -this.P.dropPct && x.bt1m > x.up1m * this.P.followRatio ? x : null;
  }
}

// ── 공지
// 제목 예: "[거래] 아이오엑스(IOTX) KRW, USDT 마켓 디지털 자산 추가", "[거래] 유의 종목 지정 안내 (ABC, DEF)", "[거래] 거래지원 종료 안내 (XYZ)"
export function noticeKind(title) {
  const t = String(title || '');
  if (/해제/.test(t)) return null;
  if (/거래\s*지원\s*종료/.test(t)) return 'delist';
  if (/유의\s*종목/.test(t)) return 'warn';
  if (/디지털\s*자산\s*추가|신규\s*거래\s*지원|마켓\s*추가/.test(t)) return 'listing';
  return null;
}
// 🔧 v209 검사: 공지 기호 읽기는 여기 하나 (📢 상장 공지 매매 uplist.js 도 이것을 씀)
//  마켓 이름 괄호는 코인 아님 — "(KRW, BTC 마켓)" · "비트코인(BTC) 마켓" 처럼 뒤에 '마켓'이 오는 괄호 · BTC·ETH·USDT·USDC·KRW 기준 통화 뺌
const BASE = new Set(['BTC', 'ETH', 'USDT', 'USDC', 'KRW']);
export function noticeSyms(title) {
  const t = String(title || ''), out = new Set();
  for (const g of t.matchAll(/\(([^)]*)\)/g)) {
    if (/마켓/.test(g[1]) || /^\s*마켓/.test(t.slice(g.index + g[0].length))) continue;
    for (const s of g[1].split(/[,\s/]+/)) if (/^[A-Z0-9]{2,12}$/.test(s) && !BASE.has(s)) out.add(s);
  }
  return [...out];
}
// 🔧 v209 검사: 제목이 말하는 마켓 (KRW·BTC·USDT) · 마켓을 말하지 않으면 [] (코인 전체)
const MK = { 원화: 'KRW', KRW: 'KRW', BTC: 'BTC', 비트코인: 'BTC', USDT: 'USDT', 테더: 'USDT' };
export function noticeMkts(title) {
  const out = new Set();
  for (const g of String(title || '').matchAll(/((?:(?:원화|KRW|BTC|USDT|비트코인|테더)\s*(?:\(\s*(?:BTC|USDT)\s*\))?\s*(?:,|·|\/|및|와|과)?\s*)+)마켓/g))
    for (const w of g[1].match(/원화|KRW|BTC|USDT|비트코인|테더/g) || []) out.add(MK[w]);
  return [...out];
}
const listOf = j => [j?.data?.notices, j?.data?.list, j?.data?.items, j?.notices, j?.list, j?.data].find(Array.isArray) || [];
export function parseNotices(j) {
  return listOf(j).map(n => {
    const title = n.title || n.subject || '', atS = n.first_listed_at || n.listed_at || n.created_at || n.start_date || n.date; // 🔧 v209 검사: 처음 올린 시각 먼저 (고친 공지는 listed_at 만 새로 바뀜 · uplist 와 같게)
    const kind = noticeKind(title), mk = noticeMkts(title);
    return kind ? { id: String(n.id ?? title), title, at: Date.parse(atS) || null, kind, syms: noticeSyms(title), mk, krw: !mk.length || mk.includes('KRW') } : null; // krw: 원화 마켓을 말하거나 마켓을 말하지 않음(코인 전체)
  }).filter(x => x && x.syms.length);
}
// 📋 공지 대신 공식 마켓 목록: 공지 주소가 막혀도(HTTP 403) 공식 API로 유의 종목 지정과 새 원화 마켓(거래 시작)을 알아냄
//  돌려줌: { krw: Set(원화 마켓), warn: Set(유의 종목) | null(표시 없는 응답) }
export function marketEvents(list) {
  const krw = new Set(), warn = new Set(); let flagged = false;
  for (const m of Array.isArray(list) ? list : []) {
    if (!okM(m?.market)) continue;
    krw.add(m.market);
    if (m.market_event || m.market_warning) flagged = true;
    if (m.market_event?.warning === true || m.market_warning === 'CAUTION') warn.add(m.market);
  }
  return { krw, warn: flagged ? warn : null };
}
export const KIND_WORD = { listing: '신규 상장', warn: '유의 종목 지정', delist: '거래지원 종료' };
