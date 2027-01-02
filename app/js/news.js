// NOVA 뉴스: 한국 언론 RSS (AWS 전달 서버의 /news/* 경로로 받음)
// 원본 TradingAgents 처럼 "정해진 곳에서 기사 목록을 받아 오고, AI는 호재/악재 표시와 판단만" 하는 구조입니다.
// 웹 검색 비용이 없고, 기사마다 게시 시각이 정확합니다.
// 구글 뉴스는 AWS 서버 IP를 403으로 막아서 쓰지 않고, 언론사 RSS를 직접 받습니다.
// 빗썸 유의종목·주의 지정은 뉴스가 아니라 빗썸 API(virtual_asset_warning)로 따로 걸러집니다.
import { relayBase } from './bithumb.js';
import { isStable } from './market.js'; // 스테이블코인은 코인 찾기에서 뺌 (후보에서 빼는 목록과 같음)
import { load } from './store.js'; // ⚡ v226.35 코인니스 증명 상태 (newsGateCn)

// filter: 코인과 상관없는 기사가 섞인 피드는 코인·거시 관련 제목만 남김
export const FEEDS = {
  blockmedia: { name: '블록미디어', path: '/news/blockmedia' },
  tokenpost: { name: '토큰포스트', path: '/news/tokenpost', filter: true },
  digitaltoday: { name: '디지털투데이', path: '/news/digitaltoday', filter: true },
  yna: { name: '연합뉴스 경제', path: '/news/yna', filter: true },
};
// 📰 v228.277 기찬 회의 기사 목록은 밖에서 넣음 (gichan.js · config/news_feeds.json) · 못 읽으면 위 네 곳
let FEED_NOW = null; export const setFeeds = f => { FEED_NOW = f && Object.keys(f).length ? f : null; }; export const feedsNow = () => FEED_NOW || FEEDS;
// ⚡ v226.35 코인니스 (한글 실시간 속보 · JSON): 전달 서버 /news/coinness → api.coinness.com/feed/v1/breaking-news?languageCode=ko&limit=10 (고정 주소)
//  📰 FEEDS 4곳과 따로: 먼저 그림자(기록·채점만) → 코인니스만의 증명(newsGateCn)이 켜져야 회의·기찬 회의 기사에 들어감 (⚙ newsCoinness)
export const CN_FEED = { name: '코인니스', path: '/news/coinness', json: true, maxH: 6, top: 4 };
export const CN_MODES = ['auto', 'on', 'off']; // auto: 증명 전 그림자 → 증명되면 실전 · on: 기록만 (그림자 고정, 'shadow' 도 같음) · off: 안 받음
export const cnMode = cfg => cfg?.newsWatch === false ? 'off' : cfg?.newsCoinness === 'shadow' ? 'on' : CN_MODES.includes(cfg?.newsCoinness) ? cfg.newsCoinness : 'auto';
export const cnLive = cfg => { if (cnMode(cfg) !== 'auto') return false; try { return load('newsGateCn', {})?.on === true; } catch { return false; } };
export const CN_FMT = '형식 확인 필요';
export const RELEVANT = /비트코인|가상자산|가상화폐|암호화폐|디지털자산|코인|블록체인|빗썸|업비트|코빗|이더리움|리플|솔라나|스테이블|토큰|ETF|연준|FOMC|금리|CPI|나스닥/;

const ENT = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&(lt|gt|quot|apos|nbsp);/g, (_, k) => ENT[k]).replace(/&amp;/g, '&');
const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`)); return m ? decode(m[1]).trim() : ''; };

// RSS 2.0 / Atom → [{title, url, at(ms), source, summary}]
export function parseFeed(xml, fallbackSource = '') {
  const out = [];
  for (const it of String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || []) {
    const source = strip(tag(it, 'source')) || fallbackSource;
    let title = strip(decode(tag(it, 'title')));
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3)); // 구글 뉴스 "제목 - 매체"
    const url = tag(it, 'link') || (it.match(/<link[^>]*href="([^"]+)"/) || [])[1] || '';
    const at = Date.parse(tag(it, 'pubDate') || tag(it, 'published') || tag(it, 'updated') || tag(it, 'dc:date'));
    let summary = strip(decode(tag(it, 'description') || tag(it, 'summary')));
    if (!summary || summary.startsWith(title.slice(0, 20))) summary = ''; // 구글 뉴스 설명은 제목 반복
    if (title) out.push({ title, url: decode(url), at, source, summary: summary.slice(0, 200) });
  }
  return out;
}

// ⚡ v226.35 코인니스 응답 읽기 (관대하게): JSON 배열 · { data|items|list|result|news|content: [...] } · 안 되면 RSS · 그래도 없으면 '형식 확인 필요' 오류
//  항목: id · title · content(요약) · publishAt(ISO, +09:00) · link(없으면 coinness.com/news/{id}) · 같은 id/제목은 한 번만 · 최대 cap 개
//  너무 큰 응답(maxLen 글자↑)도 거절 (데이터 아낌 · 이상한 응답)
export function parseCoinness(text, { cap = 30, maxLen = 400e3, source = CN_FEED.name } = {}) {
  const raw = String(text ?? '');
  if (raw.length > maxLen) throw new Error(CN_FMT);
  let j = null; try { j = JSON.parse(raw); } catch { j = null; }
  if (j == null) { const r = parseFeed(raw, source).filter(x => Number.isFinite(x.at)).slice(0, cap); if (r.length) return r; throw new Error(CN_FMT); }
  const arr = Array.isArray(j) ? j : ['data', 'items', 'list', 'result', 'news', 'content'].map(k => j?.[k]).find(v => Array.isArray(v)) || (Array.isArray(j?.data?.list) ? j.data.list : null);
  if (!arr) throw new Error(CN_FMT);
  const out = [], seen = new Set();
  for (const it of arr) {
    if (!it || typeof it !== 'object') continue;
    const title = typeof it.title === 'string' ? strip(decode(it.title)).slice(0, 200) : '';
    const tv = it.publishAt ?? it.publishedAt ?? it.publish_at ?? it.createdAt ?? it.date;
    const at = typeof tv === 'number' ? (tv < 1e12 ? tv * 1e3 : tv) : Date.parse(String(tv ?? ''));
    if (!title || !Number.isFinite(at)) continue;
    const id = it.id != null && /^[A-Za-z0-9_-]{1,40}$/.test(String(it.id)) ? String(it.id) : '';
    if ((id && seen.has('#' + id)) || seen.has(title)) continue; // 같은 id · 같은 제목은 한 번
    if (id) seen.add('#' + id);
    seen.add(title);
    const body = typeof it.content === 'string' ? it.content : typeof it.description === 'string' ? it.description : '';
    const link = typeof it.link === 'string' && /^https:\/\//.test(it.link) ? it.link : id ? `https://coinness.com/news/${id}` : '';
    out.push({ title, url: link, at, source, summary: strip(decode(body)).slice(0, 200), ...(id ? { cid: id } : {}), ...(it.isImportant === true ? { imp: 1 } : {}) });
    if (out.length >= cap) break;
  }
  if (!out.length && arr.length) throw new Error(CN_FMT); // 항목은 있는데 하나도 못 읽음 = 모양이 바뀜
  return out;
}

const key = t => t.replace(/[\s\p{P}\p{S}]/gu, '').slice(0, 40);
export const articleId = t => { let h = 0; for (const c of key(t)) h = (h * 31 + c.codePointAt(0)) >>> 0; return 'a' + h.toString(36); };

// 🔧 v226.35 고침: 코인니스 응답은 512KB 까지만 읽음 (넘으면 그만 받고 '형식 확인 필요' · 전달 서버(Caddy)는 크기 상한이 없음 → LTE·메모리 보호)
export const CN_MAX_BYTES = 512 * 1024;
export async function readCapped(res, max = CN_MAX_BYTES) {
  const rd = res.body?.getReader?.();
  if (!rd) { const t = await res.text(); if (t.length > max) throw new Error(CN_FMT); return t; }
  const dec = new TextDecoder(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { try { await rd.cancel(); } catch { /* 이미 닫힘 */ } throw new Error(CN_FMT); }
    parts.push(dec.decode(value, { stream: true }));
  }
  parts.push(dec.decode());
  return parts.join('');
}

// 피드 하나 받기 (전달 서버 비밀번호 필요)
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function fetchFeed(base, relayKey, f, fetchImpl = globalThis.fetch.bind(globalThis), wait = sleep) {
  const qs = f.params ? '?' + new URLSearchParams(f.params) : '';
  // 🔧 v226.35 고침: 전달 서버가 다른 곳으로 보내라고(3xx) 해도 따라가지 않음 (비밀번호가 다른 서버로 새지 않게)
  const get = () => f.url ? fetchImpl(f.url, { cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000) }) /* 📰 v228.277 밖 주소: 우리 비밀번호는 안 보냄 */ : fetchImpl(base + f.path + qs, { headers: { 'x-relay-key': relayKey }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) });
  let res = await get();
  if (res.status === 403 || res.status === 429 || res.status >= 500) { await wait(1500); res = await get(); } // 잠깐 막힘이면 한 번 더
  if (!res.ok) throw new Error(res.status === 404 ? '서버에 뉴스 경로 없음 (서버 업데이트 필요)' : `HTTP ${res.status}`);
  if (f.json) return parseCoinness(await readCapped(res, f.maxBytes || CN_MAX_BYTES), { source: f.name }); // ⚡ v226.35 코인니스 (JSON) · 🔧 크기 상한
  const txt = await res.text();
  return parseFeed(txt, f.path === '/news/gn' ? '' : f.name);
}

// 📰 피드 4곳 한꺼번에 (회의 · 📰 뉴스 신호가 같이 씀): 60초 안에 받은 피드는 다시 안 받음 (실패는 저장 안 함 · 시험용 fetchImpl 이면 저장 안 함)
//  → [{ kind, f, a }|{ kind, f, err }] · 전달 서버가 없으면 null
export const FEED_CACHE = new Map(), FEED_TTL_MS = 60e3;
//  feeds: 받을 피드 (기본 FEEDS 4곳 · ⚡ v226.35 코인니스는 { coinness: CN_FEED } 로 따로)
export async function fetchFeeds(cfg, { fetchImpl, wait = sleep, now = Date.now(), cache = fetchImpl ? null : FEED_CACHE, feeds = FEEDS } = {}) {
  const base = relayBase(cfg.relayIP);
  if (!base) return null;
  return Promise.all(Object.entries(feeds).map(async ([kind, f]) => {
    const key = base + f.path, c = cache?.get(key);
    if (c && now >= c.at && now - c.at < FEED_TTL_MS) return { kind, f, a: c.a };
    try { const a = await fetchFeed(base, cfg.relayKey, f, fetchImpl, wait); cache?.set(key, { at: now, a }); return { kind, f, a }; }
    catch (e) { return { kind, f, err: e.message || String(e) }; }
  }));
}

// 🔎 코인 찾기 (빗썸 원화 코인 목록 { market, korean_name, english_name } · 후보 { market, name, en } 도 됨)
//  한글 이름(2글자↑, 앞 글자가 한글이면 안 셈: '트리플'의 '리플') · 띄어쓰기 달라도 셈 ('비트코인캐시' = '비트코인 캐시', 4글자↑ 이름) · 뉴스에서 다르게 부르는 이름도 (KO_ALIAS)
//   뒤에 한글이 붙으면 조사·흔한 뒷말일 때만 ('솔라나가' ○ · '갈라파고스' ✗)
//  영어 이름(대소문자 무시, 앞뒤가 영문·숫자 아님, 4글자↑ 또는 두 단어↑) · 기호(대문자 그대로, 앞뒤가 영문·숫자 아님, 3글자↑)
//  2글자 기호는 "(OP)" "$OP" "OP코인" "OP 코인" "OP토큰" 꼴만 · "(OP)"는 앞이 한글 풀이면 안 셈 ('영지식(ZK)' ✗ · '옵티미즘(OP)' ○)
//  흔한 낱말인 이름 · 코인 아닌 약어 · 은행 앱 이름(신한 'SOL뱅크')은 안 셈 (다른 방법으로는 찾음). 겹치면 긴 것 ('비트코인캐시' > '비트코인'). 스테이블코인은 뺌
//  stop: false (회의 후보 코인 표시): 이미 아는 코인이라 흔한 한글 이름·약어 목록 · 뒷말 · 은행 앱 규칙 없이 (예전처럼 '샌드박스'·'세이' 기사도 그 후보 기사)
//   흔한 영어 낱말 목록은 그대로 (예전엔 영어 이름을 안 봤으니 새로 잘못 붙는 것만 막음)
export const KO_STOP = new Set(['가스', '스팀', '보라', '밀크', '아이콘', '스토리', '샌드박스', '메이커', '커브', '밴드', '트럼프', '펌프', '하이브', '무브먼트', '플로우', '웨이브', '코어', '베이스', '링크', '그래프', '체인', '엔진', '알파', '오리진', '에이전트', '레이어', '월드', '파이', '네오', '드림', '시그마', '엣지', '메타', '오션', '앵커', '마스크', '플레이', '게임', '갤럭시', '서울', '파워', '에너지', '골드', '실버', '스카이', '퀀텀', '아크', '세이', '제로', '아이디', '비트', '코인', '토큰', '유니온', '스타', '크로스', '에이아이', '트루', '헤지', '센트', '나노', '페이', '스왑', '그린', '블루', '레드', '스페이스', '시티', '리얼', '포인트', '블록', '디지털', '오아시스', '하모니', '브릿지', '에코', '오로라', '플럭스', '쎄타', '세타', '밈코인', '갈라']);
export const EN_STOP = new Set(['gas', 'wave', 'waves', 'flow', 'core', 'base', 'link', 'story', 'maker', 'curve', 'band', 'mask', 'magic', 'space', 'power', 'energy', 'gold', 'silver', 'ocean', 'origin', 'alpha', 'sigma', 'edge', 'dream', 'world', 'layer', 'zero', 'trump', 'pump', 'hive', 'movement', 'icon', 'quantum', 'meta', 'galaxy', 'agent', 'open', 'swarm', 'bounce', 'render', 'mobile', 'game', 'play', 'union', 'super', 'stable', 'safe', 'moon', 'star', 'light', 'fire', 'water', 'cyber', 'smart', 'vision', 'data', 'cloud', 'prime', 'pixel', 'green', 'blue', 'real', 'swap', 'city', 'true', 'just', 'cross', 'spark', 'nano', 'hedge', 'cent', 'future', 'point', 'token', 'coin', 'network', 'protocol', 'finance', 'chain', 'labs', 'oasis', 'harmony', 'compound', 'status', 'civic', 'loom', 'request', 'anchor', 'bridge', 'echo', 'monster', 'aurora', 'flux', 'theta', 'sonic', 'kernel', 'digital', 'block', 'memecoin']);
export const SYM_STOP = new Set(['ETF', 'ETN', 'ETP', 'SEC', 'CEO', 'CFO', 'CTO', 'COO', 'CIO', 'NFT', 'USD', 'KRW', 'JPY', 'EUR', 'CNY', 'CPI', 'PPI', 'PCE', 'FED', 'FOMC', 'IPO', 'ICO', 'IEO', 'IDO', 'STO', 'GDP', 'API', 'DAO', 'DEX', 'CEX', 'OTC', 'KYC', 'AML', 'TVL', 'APY', 'APR', 'ATH', 'ATL', 'RWA', 'CBDC', 'DID', 'MEV', 'USA', 'UAE', 'IMF', 'ECB', 'BOJ', 'BOK', 'FBI', 'DOJ', 'CFTC', 'FSC', 'FSS', 'FDIC', 'OCC', 'IRS', 'NYSE', 'CME', 'SPAC', 'ESG', 'GPU', 'CPU', 'LLM', 'AGI', 'GPT', 'MOU', 'NFP', 'WTI', 'KST', 'UTC', 'GMT', 'EPS', 'PER', 'PBR', 'ROE', 'YTD', 'MAU', 'DAU', 'KOSPI', 'KOSDAQ', 'NASDAQ', 'SNS', 'APP', 'WEB', 'NEW', 'TOP', 'HOT', 'ONE', 'WIN', 'MAX', 'BIG', 'ALL', 'ARK', 'MEME', 'META', 'AI', 'IT', 'PC', 'TV', 'OK', 'US', 'UK', 'EU', 'L1', 'L2', 'VC', 'PR', 'IR']);
// 빗썸 이름과 뉴스에서 흔히 부르는 이름이 다른 코인 (빗썸 '엑스알피' = 뉴스 '리플')
export const KO_ALIAS = { 'KRW-XRP': ['리플'], 'KRW-ADA': ['카르다노'] };
// 한글 이름 바로 뒤에 붙어도 되는 말 (조사 · 흔한 뒷말). 그 밖의 한글이 붙으면 다른 낱말 ('갈라파고스' · '맨틀층')
const KO_NEXT = /^(은|는|이|가|을|를|의|에|와|과|도|로|으로|만|까지|부터|보다|처럼|마저|조차|나|랑|하고|엔|라는|란|인|였|측|사|팀|재단|랩|코인|토큰|값|기반|기술|발|형|진영|생태계|체인|네트워크|커뮤니티|창업|창시|개발|홀더|고래|선물|현물|시세|시총|시장|투자|급등|급락|상승|상장|하락|반등|폭등|폭락|강세|약세|매수|매도|거래|지갑|월렛|메인넷|테스트넷|업그레이드|디파이|레이어|프로젝트|보유|공급|소각|스테이킹|채굴|해킹|브릿지|펀드|재무)/;
// 코인 기호가 은행 앱 이름으로 쓰이는 꼴: 신한 'SOL뱅크' · '쏠(SOL)' · 'SOL 트래블'
const SYM_CTX = { SOL: [/(신한\S*|쏠)\s?\(?$/, /^\s?(뱅크|트래블|페이)/] };
const HANGUL = /[가-힣]/, ALNUM = /[A-Za-z0-9]/, NONE = new Set();
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 한글 이름 → 띄어쓰기 무시 패턴: 이름에 띄어쓰기가 있던 곳 · 4글자↑ 이름은 글자 사이 모두
const koRe = k => { const ws = k.split(/\s+/).filter(Boolean), n = ws.join('').length; return new RegExp(ws.map(w => [...w].map(reEsc).join(n >= 4 ? '\\s?' : '')).join('\\s?'), 'g'); };
export function coinMatcher(list, { stop = true } = {}) {
  const ko = [], en = [], sym = new Map(), sym2 = new Map(), own = {}, KS = stop ? KO_STOP : NONE, SS = stop ? SYM_STOP : NONE;
  for (const x of list || []) {
    const m = String(x?.market || '');
    if (!/^KRW-[A-Z0-9]+$/.test(m) || isStable(m)) continue;
    const k = String(x.korean_name ?? x.name ?? '').trim(), e = String(x.english_name ?? x.en ?? '').trim().toLowerCase(), s = m.slice(4);
    own[m] = [...new Set([k, ...(KO_ALIAS[m] || [])].filter(Boolean).map(y => y.replace(/\s+/g, '')))];
    for (const y of new Set([k, ...(KO_ALIAS[m] || [])])) if (y.replace(/\s+/g, '').length >= 2 && !KS.has(y)) ko.push([koRe(y), m]);
    if (e && (e.length >= 4 || /\s/.test(e)) && !EN_STOP.has(e)) en.push([e, m]);
    if (!SS.has(s)) { if (s.length >= 3) sym.set(s, m); else if (s.length === 2) sym2.set(s, m); }
  }
  const after = (t, j) => !stop || !HANGUL.test(t[j] || '') || KO_NEXT.test(t.slice(j)); // 뒤에 붙은 한글이 조사·흔한 뒷말인가
  const ctxOk = (s, t, i, j) => !stop || !SYM_CTX[s] || !(SYM_CTX[s][0].test(t.slice(0, i)) || SYM_CTX[s][1].test(t.slice(j)));
  const gloss = (m, t, i) => { const b = t.slice(0, i - 1); return HANGUL.test(b.at(-1) || '') && !own[m].some(y => b.replace(/\s+/g, '').endsWith(y)); }; // "(XX)" 앞이 다른 한글 풀이
  return text => {
    const t = String(text || ''), lo = t.toLowerCase(), hits = [];
    for (const [re, m] of ko) for (const w of t.matchAll(re)) { const i = w.index, j = i + w[0].length; if (!HANGUL.test(t[i - 1] || '') && after(t, j)) hits.push([i, j, m]); }
    for (const [e, m] of en) for (let i = lo.indexOf(e); i >= 0; i = lo.indexOf(e, i + 1)) if (!ALNUM.test(lo[i - 1] || '') && !ALNUM.test(lo[i + e.length] || '')) hits.push([i, i + e.length, m]);
    for (const w of t.matchAll(/[A-Za-z0-9]+/g)) {
      const s = w[0], i = w.index, j = i + s.length;
      if (sym.has(s)) { if (ctxOk(s, t, i, j)) hits.push([i, j, sym.get(s)]); }
      else if (sym2.has(s)) {
        const m = sym2.get(s);
        if ((t[i - 1] === '(' && t[j] === ')' && !gloss(m, t, i)) || t[i - 1] === '$' || /^ ?(코인|토큰)(?!화)/.test(t.slice(j))) hits.push([i, j, m]);
      }
    }
    hits.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0]); // 겹치면 긴 것
    const took = [];
    for (const h of hits) if (!took.some(x => h[0] < x[1] && x[0] < h[1])) took.push(h);
    return [...new Set(took.sort((a, b) => a[0] - b[0]).map(h => h[2]))]; // 글에 나온 순서
  };
}

// 회의용 기사 모음: 최근 24시간(공지는 48시간), 중복 제거, 최신순, 최대 maxN개
// → { articles:[{id,title,source,at,summary,url,feed,market}], status:[{name, ok, n, err}] }
// 제목에 후보 코인이 있으면(🔎 코인 찾기와 같은 규칙, 흔한 낱말 목록은 빼고: 이미 아는 후보라) 그 코인 기사로 표시. en: { market: 영어 이름 } (후보에 en 이 없을 때)
export function tagMarket(title, picks, en = null) {
  const ps = picks || [], hit = new Set(coinMatcher(ps.map(p => ({ market: p.market, name: p.name, en: p.en || en?.[p.market] || '' })), { stop: false })(title));
  return ps.find(p => hit.has(p.market))?.market || '';
}
// 📰 뉴스 신호로 연 회의: 그 기사를 그 코인 기사로 맨 앞에 꼭 넣음 (RSS 모으기에서 빠졌어도). focus: [{ market, news: { title, pub, src } }]
export function withFocus(articles, focus) {
  const out = [...(articles || [])];
  for (const f of (focus || []).filter(x => x?.market && x.news?.title)) {
    const id = articleId(f.news.title), i = out.findIndex(a => a.id === id);
    const a = { ...(i >= 0 ? out[i] : { id, title: f.news.title, source: f.news.src || '뉴스 신호', at: f.news.pub, summary: '', url: '', feed: 'signal' }), market: f.market };
    if (i >= 0) out.splice(i, 1);
    out.unshift(a);
  }
  return out;
}
export async function gatherNews(cfg, picks, { now = Date.now(), maxN = 36, fetchImpl, wait = sleep, maxH = 99 } = {}) {
  const got = await fetchFeeds(cfg, { fetchImpl, wait, now, feeds: cnLive(cfg) ? { ...feedsNow(), coinness: CN_FEED } : feedsNow() }); // ⚡ v226.35 코인니스는 증명된 뒤에만 기찬 회의 기사에
  if (!got) return { articles: [], status: [], noRelay: true };
  const seen = new Map();
  for (const g of got) {
    if (g.err) continue;
    const maxAge = Math.min(g.f.maxH || 24, maxH) * 3600e3; // ⚡ 스캘핑은 최근 6시간만
    const fresh = g.a.filter(x => Number.isFinite(x.at) && now - x.at <= maxAge && x.at <= now + 3600e3)
      .filter(x => !g.f.filter || RELEVANT.test(x.title + ' ' + x.summary) || tagMarket(x.title, picks));
    for (const x of fresh.sort((a, b) => b.at - a.at).slice(0, g.f.top || 10)) { // 🔧 v226.35 고침: 코인니스는 최근 top(4)건만 (자주 올라와 다른 기사를 밀어내지 않게)
      const id = articleId(x.title);
      const prev = seen.get(id);
      if (prev) continue;
      seen.set(id, { id, ...x, feed: g.kind, market: tagMarket(x.title + ' ' + x.summary, picks) });
    }
  }
  // 후보 코인 기사 → 나머지(최신순)
  const rank = a => a.market ? 1 : 0;
  const articles = [...seen.values()].sort((a, b) => rank(b) - rank(a) || b.at - a.at).slice(0, maxN);
  return { articles, status: got.map(g => ({ name: g.f.name, ok: !g.err, n: g.err ? 0 : g.a.length, err: g.err || '' })) };
}

// 📰 v183 이 후보들 중 '그 코인을 직접 다룬 기사' 가 있는 후보 (코드 이름 맞추기 · AI 0원)
//  회의 후보 표시(tagMarket)와 같은 규칙(흔한 낱말 목록 없이) + 📰 뉴스 신호의 전체 코인 이름표(all: [{ market, korean_name, english_name }]) 둘 다 봄
//  · 기사에 이미 붙은 후보 표시(a.market)도 셈 → 하나라도 맞으면 '기사 있음' (헷갈리면 AI 를 부르는 쪽)
export function newsHit(articles, picks, all = null) {
  const ps = picks || [], ms = new Set(ps.map(p => p.market)), hit = new Set();
  if (!ps.length) return hit;
  const f1 = coinMatcher(ps.map(p => ({ market: p.market, name: p.name, en: p.en || '' })), { stop: false });
  let f2 = null; try { f2 = all?.length ? coinMatcher(all) : null; } catch { f2 = null; }
  for (const a of articles || []) {
    const t = `${a?.title || ''} ${a?.summary || ''}`;
    if (ms.has(a?.market)) hit.add(a.market);
    for (const m of f1(t)) hit.add(m);
    if (f2) for (const m of f2(t)) if (ms.has(m)) hit.add(m);
  }
  return hit;
}
// 지난 정리를 그대로 써도 되나: 같은 날, 60분 안, 새 기사 없음
//  📰 v183: 새 후보가 있어도 그 후보를 직접 다룬 기사가 하나도 없으면 재사용 (어차피 그 후보 점수는 0점 · 중립: agents coinItems 규칙)
//   새 후보 중 하나라도 기사가 있으면 예전처럼 AI 로 다시 정리
export function rssReuse(cache, articles, picks, today, now = Date.now(), maxMin = 60, all = null) {
  if (!cache || cache.src !== 'rss' || cache.date !== today || now - cache.fullAt > maxMin * 60e3) return false;
  const ids = new Set(cache.ids || []), coins = new Set(cache.coins || []);
  // 🔧 v226.35 고침: 새 코인니스 속보가 후보 코인과 무관하면 재사용을 막지 않음 (몇 분마다 올라와서 매번 NOVA AI 정리를 다시 부르던 것)
  const unseen = articles.filter(a => !ids.has(a.id));
  if (unseen.some(a => a.feed !== 'coinness' || a.market || newsHit([a], picks, all).size)) return false;
  const fresh = picks.filter(p => !coins.has(p.market));
  if (!fresh.length) return true;
  const hit = newsHit(articles, fresh, all);
  for (const n of cache.news || []) if (n?.market) hit.add(n.market); // 🔧 v183 검사: AI 가 지난 정리에서 기사에 붙인 코인 표시도 셈 (코드 이름 맞추기가 놓쳐도 그 코인 점수를 다시 받음)
  return fresh.every(p => !hit.has(p.market));
}

export const SENT_ICON = { 호재: '🟢', 악재: '🔴', 중립: '⚪' };
export const kst = ms => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
