// 🗣 커뮤니티 글 (영민 VIBE가 봄): 해외 커뮤니티에서 후보 코인 이야기가 얼마나·어떤 분위기로 올라오나
//  - StockTwits: 코인별 최근 글 30개. 글쓴이가 직접 단 강세/약세 표시를 셈
//  - 4chan /biz/: 코인 게시판 활성 글 목록. 코인 이름이 나온 글 수·댓글 수
//  - Bluesky: $기호 검색 최근 글
//  - Mastodon: 해시태그 최근 글
// 받는 길: 폰에서 바로 → 안 되면 AWS 전달 서버의 정해진 /social/* 경로 (서버 업데이트 필요)
// 레딧은 2026년부터 키 없는 요청을 막고 새 키 발급도 사실상 막혀 있어서 쓰지 않습니다.
// X(트위터)는 유료, 한국 커뮤니티(디시·코인판 등)는 공식 통로가 없어 쓰지 않습니다.
// 글 내용은 남이 쓴 자료일 뿐이고, 못 받으면 "모름"입니다 (악재 아님).
import { relayBase } from './bithumb.js';
import { linkOk, linkFail, linkSeen, linkUntil, linkForget } from './links.js';

export const SOURCES = {
  stocktwits: { name: 'StockTwits', direct: s => `https://api.stocktwits.com/api/2/streams/symbol/${s}.X.json`, relay: s => `/social/st/${s}` },
  biz: { name: '4chan /biz/', direct: null, relay: () => '/social/biz', board: true },
  bluesky: { name: 'Bluesky', direct: s => `https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=%24${s}&sort=latest&limit=50`, relay: s => `/social/bsky/${s}` },
  mastodon: { name: 'Mastodon', direct: (s, tag) => `https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=40`, relay: null },
};
export const SOCIAL = { ttlMin: 5, failMin: 20, maxCoins: 8, samples: 3, sampleLen: 140, timeoutMs: 8000 };

const cache = new Map();   // `${src}:${sym}` → {at, v}
const route = new Map();   // src → 'direct' | 'relay' (마지막으로 된 길)
// 쉬는 시각은 links.js 'social:<src>' (v170: 30초부터 두 배씩 · 최대 10분, 사이트·서버가 4xx·429 로 거절하면 20분 그대로)
const okSym = s => /^[A-Z0-9]{1,12}$/.test(s);

export const clean = s => String(s || '')
  .replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')
  .replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
const cut = s => { const t = clean(s); return t.length > SOCIAL.sampleLen ? t.slice(0, SOCIAL.sampleLen - 1) + '…' : t; };

// 글 [{at(ms), text}] → 최근 1시간 글 수, 받은 글 전체가 몇 시간에 걸쳐 있나, 평소 대비 배수
export function pace(posts, now = Date.now()) {
  const ts = posts.map(p => p.at).filter(Number.isFinite).sort((a, b) => b - a);
  if (!ts.length) return { n: 0, n1h: 0, spanH: null, perH: null, surge: null };
  const n1h = ts.filter(t => now - t <= 3600e3).length;
  const spanH = Math.max((now - ts.at(-1)) / 3600e3, 0.25);
  const perH = ts.length / spanH;
  // 받은 글이 1시간 안에 다 들어 있으면(글이 많음) 배수를 셀 수 없음 → null. 글이 적으면(5개 미만) 배수 의미 없음
  const older = ts.filter(t => now - t > 3600e3);
  const base = older.length >= 5 ? older.length / Math.max((now - ts.at(-1)) / 3600e3 - 1, 0.25) : null;
  return { n: ts.length, n1h, spanH: +spanH.toFixed(1), perH: +perH.toFixed(1), surge: base ? +(n1h / base).toFixed(1) : null };
}

// 코인 이름이 글에 나왔나: $BTC 는 항상, 3글자 이상 기호는 단어로(대문자 그대로), 영문 이름(4글자 이상)은 대소문자 무시
export function mentions(text, sym, en = '') {
  const t = String(text || '');
  if (new RegExp(`\\$${sym}(?![A-Za-z0-9])`, 'i').test(t)) return true;
  if (sym.length >= 3 && new RegExp(`(^|[^A-Za-z0-9])${sym}(?![A-Za-z0-9])`).test(t)) return true;
  const name = en.trim();
  return name.length >= 4 && new RegExp(`(^|[^A-Za-z])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'i').test(t);
}

// ── 출처별 읽기 ──
export function readStocktwits(j, now = Date.now()) {
  const ms = j?.messages || [];
  const posts = ms.map(m => ({ at: Date.parse(m.created_at), text: m.body, s: m.entities?.sentiment?.basic || null }));
  const recent = posts.filter(p => now - p.at <= 24 * 3600e3);
  return {
    ...pace(posts, now),
    bull: recent.filter(p => p.s === 'Bullish').length, bear: recent.filter(p => p.s === 'Bearish').length,
    watchers: j?.symbol?.watchlist_count ?? null,
    samples: posts.slice(0, SOCIAL.samples).map(p => (p.s ? `[${p.s === 'Bullish' ? '강세' : '약세'}] ` : '') + cut(p.text)),
  };
}
export function readBluesky(j, now = Date.now()) {
  const posts = (j?.posts || []).map(p => ({ at: Date.parse(p.record?.createdAt || p.indexedAt), text: p.record?.text || '', likes: p.likeCount || 0 }));
  return { ...pace(posts, now), likes: posts.reduce((a, p) => a + p.likes, 0), samples: posts.slice(0, SOCIAL.samples).map(p => cut(p.text)) };
}
export function readMastodon(j, now = Date.now()) {
  const posts = (Array.isArray(j) ? j : []).map(p => ({ at: Date.parse(p.created_at), text: p.content || '' }));
  return { ...pace(posts, now), samples: posts.slice(0, SOCIAL.samples).map(p => cut(p.text)) };
}
// /biz/ 카탈로그: [{page, threads:[{no, sub, com, time, last_modified, replies}]}] → 코인별
export function readBiz(j, picks, now = Date.now()) {
  const threads = (Array.isArray(j) ? j : []).flatMap(pg => pg.threads || []).filter(t => !t.sticky);
  const out = {};
  for (const p of picks) {
    const sym = p.market.replace(/^KRW-/, '');
    const hit = threads.filter(t => mentions(clean(t.sub) + ' ' + clean(t.com), sym, p.en || ''));
    out[p.market] = {
      threads: hit.length, ofTotal: threads.length, replies: hit.reduce((a, t) => a + (t.replies || 0), 0),
      new6h: hit.filter(t => now - t.time * 1e3 <= 6 * 3600e3).length,
      active1h: hit.filter(t => now - (t.last_modified || t.time) * 1e3 <= 3600e3).length,
      samples: hit.sort((a, b) => (b.replies || 0) - (a.replies || 0)).slice(0, SOCIAL.samples).map(t => cut((t.sub ? t.sub + ': ' : '') + t.com)),
    };
  }
  return out;
}

// 한 출처에서 받기: 폰에서 바로 → 안 되면 전달 서버. 둘 다 안 되면 쉼 (30초 → 1분 → … 최대 10분 · 거절 4xx·429 는 20분)
const restOf = src => linkUntil('social:' + src);
async function get(src, sym, tag, cfg, fetchImpl, now) {
  const S = SOURCES[src];
  if (restOf(src) > now) throw new Error('잠시 쉼 (최근 실패)');
  const base = relayBase(cfg?.relayIP);
  const ways = [];
  if (S.direct) ways.push(['direct', S.direct(sym, tag), {}]);
  if (S.relay && base) ways.push(['relay', base + S.relay(sym), { 'x-relay-key': cfg.relayKey || '' }]);
  if (route.get(src) === 'relay') ways.reverse();
  if (!ways.length) throw new Error('전달 서버 필요');
  const errs = [];
  let status = 0, retryAfter = null;
  for (const [how, url, headers] of ways) {
    try {
      const r = await fetchImpl(url, { headers, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(SOCIAL.timeoutMs) });
      if (!r.ok) {
        if (r.status >= 400 && r.status < 500 && !status) { status = r.status; retryAfter = r.headers?.get?.('retry-after') ?? null; }
        // 전달 서버가 직접 답한 404("not found")만 "경로 없음". 나머지는 그 사이트가 거절한 것
        const body = how === 'relay' ? String(await r.text?.().catch(() => '') ?? '').trim() : '';
        throw new Error(how === 'relay' && r.status === 404 && body === 'not found' ? '서버에 경로 없음 (서버 업데이트 필요)'
          : how === 'relay' && r.status === 403 && /relay key/.test(body) ? '서버 비밀번호 틀림'
          : `${how === 'relay' ? '사이트가 서버 요청 거절' : '사이트가 거절'} HTTP ${r.status}`);
      }
      const j = await r.json();
      route.set(src, how);
      linkOk('social:' + src, now);
      if (how === 'relay') linkOk('relay', now);
      return { j, how };
    } catch (e) {
      if (how === 'relay' && e?.name === 'TypeError') linkSeen('relay', false, { now, err: e });
      errs.push(`${how === 'relay' ? '서버' : '폰'}: ${e?.name === 'TypeError' ? '연결 막힘' : e?.name === 'TimeoutError' ? '응답 없음' : (e?.message || String(e))}`);
    }
  }
  linkFail('social:' + src, { now, status, retryAfter, err: errs.join(' / '), longMs: SOCIAL.failMin * 60e3 });
  throw new Error(errs.join(' / '));
}
const fresh = (k, now) => { const c = cache.get(k); return c && now - c.at < SOCIAL.ttlMin * 60e3 ? c.v : undefined; };
const tagOf = p => { const en = String(p.en || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return en.length >= 3 ? en : p.market.replace(/^KRW-/, '').toLowerCase(); };

// picks: [{market, name, en}] → { coins: {market: {stocktwits, biz, bluesky, mastodon}}, status: [{src, name, ok, how, n, err}] }
export async function social(picks, cfg = {}, { fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now() } = {}) {
  const list = picks.filter(p => okSym(p.market.replace(/^KRW-/, ''))).slice(0, SOCIAL.maxCoins);
  const coins = Object.fromEntries(list.map(p => [p.market, {}]));
  const st = {};
  const note = (src, ok, how, err) => { const s = st[src] ||= { src, name: SOURCES[src].name, ok: false, how: '', n: 0, err: '' }; if (ok) { s.ok = true; s.how = how || s.how; s.n++; } else if (!s.ok) s.err = err; };
  const perCoin = async (src, read) => {
    for (const p of list) { // 한 출처 안에서는 차례로 (요청 한도)
      const sym = p.market.replace(/^KRW-/, ''), k = `${src}:${sym}`;
      const c = fresh(k, now);
      if (c !== undefined) { coins[p.market][src] = c; note(src, true, route.get(src)); continue; }
      try { const { j, how } = await get(src, sym, tagOf(p), cfg, fetchImpl, now); const v = read(j, now); cache.set(k, { at: now, v }); coins[p.market][src] = v; note(src, true, how); }
      catch (e) { note(src, false, '', e.message); if (restOf(src) > now) break; }
    }
  };
  const board = async () => {
    try {
      let j = fresh('biz:*', now), how = route.get('biz');
      if (j === undefined) { ({ j, how } = await get('biz', '', '', cfg, fetchImpl, now)); cache.set('biz:*', { at: now, v: j }); }
      const r = readBiz(j, list, now);
      for (const p of list) coins[p.market].biz = r[p.market];
      note('biz', true, how);
    } catch (e) { note('biz', false, '', e.message); }
  };
  await Promise.all([perCoin('stocktwits', readStocktwits), board(), perCoin('bluesky', readBluesky), perCoin('mastodon', readMastodon)]);
  const status = Object.keys(SOURCES).map(src => st[src] || { src, name: SOURCES[src].name, ok: false, how: '', n: 0, err: list.length ? '안 부름' : '후보 없음' });
  return { coins, status, ok: status.some(s => s.ok) };
}
// 코인에 글이 하나라도 잡혔나
export const hasSocial = c => !!c && ['stocktwits', 'bluesky', 'mastodon'].some(k => c[k]?.n > 0) || !!c?.biz?.threads;
// 전달 서버 설정이 커뮤니티 경로를 아는 버전인가 ('new' | 'old' | 'down' | 'none')
export const RELAY_VERSION = 'srv-5.1'; // ☁️ v228 서버 모드 (고정 주인)
export async function relayVersion(cfg, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const base = relayBase(cfg?.relayIP);
  if (!base) return 'none';
  try {
    const r = await fetchImpl(base + '/version', { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(SOCIAL.timeoutMs) });
    return r.ok && (await r.text()).trim() === RELAY_VERSION ? 'new' : 'old';
  } catch { return 'down'; }
}
export function _resetSocial() { cache.clear(); route.clear(); linkForget('social:'); }
