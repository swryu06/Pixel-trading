// 🔌 연결 상태 · 빠른 복구 (v170)
//  생각은 munder-difflin(HarnessMD/munder-difflin, MIT)에서 옮김: 연결마다 마지막 성공·실패를 보여 주고,
//  끊기면 2초 → 60초로 두 배씩 기다리며 다시 붙고 폰(노트북)이 깨어나면 바로 다시 시도 (src/main/slackSocket.ts reconnectNow).
//  코드·그림은 복사하지 않고 이 앱에 맞게 새로 씀.
//  · 기록만 (요청 0): linkSeen(이름, 성공?) — 빗썸 시세 · 전달 서버 · Claude · CoinGecko · 뉴스 피드 · 바이낸스 선물
//  · 쉬는 시간도 정함: linkFail → 30초 → 1분 → 2분 → 4분 → 최대 10분 (예전: 한 번 실패하면 10분·20분 통째로 쉼)
//    서버가 거절한 4xx·429 는 긴 쉼 그대로 (전달 서버·사이트를 두드리지 않음 · Retry-After 가 더 길면 그만큼, 최대 1시간)
//  · 앱을 다시 보거나(visible) 인터넷이 돌아오면(online) linkWake: 짧은 쉼만 바로 끝냄 (긴 쉼은 그대로)
import { redact, scrubKeys } from './redact.js';

export const BACK = Object.freeze({ steps: [30e3, 60e3, 120e3, 240e3, 600e3], longMs: 10 * 60e3, raMaxMs: 60 * 60e3 });
const L = new Map();
const blank = () => ({ ok: 0, fail: 0, since: 0, n: 0, k: 0, until: 0, hard: false, err: '', status: 0 });
const get = name => { let s = L.get(name); if (!s) L.set(name, (s = blank())); return s; };
const short = e => scrubKeys(redact(String(e?.message ?? e ?? ''))).replace(/\s+/g, ' ').slice(0, 80);

// 지금 상태 (복사본): { ok 마지막 성공 · fail 마지막 실패 · since 이번 실패 줄 시작 · n 연속 실패 · k 쉰 횟수(다음 쉼 길이) · until 쉬는 끝 · hard 긴 쉼 · err · status }
export const linkOf = name => ({ ...(L.get(name) || blank()) });
export const linkNames = () => [...L.keys()];
export function linkOk(name, now = Date.now()) { Object.assign(get(name), { ok: now, since: 0, n: 0, k: 0, until: 0, hard: false, err: '', status: 0 }); }
// Retry-After: 초(숫자) 또는 HTTP 날짜 → ms (모르면 0)
export function retryAfterMs(v, now = Date.now()) {
  if (v == null || v === '') return 0;
  const n = Number(v);
  if (Number.isFinite(n)) return n > 0 ? n * 1e3 : 0;
  const t = Date.parse(v);
  return Number.isFinite(t) && t > now ? t - now : 0;
}
export const isHard = status => status >= 400 && status < 500; // 4xx (429·418 포함): 서버가 거절 → 긴 쉼
// 실패 기록 (+ rest 면 쉬는 시간 정함) → 기다릴 ms
export function linkFail(name, { now = Date.now(), status = 0, retryAfter = null, err = '', longMs = BACK.longMs, rest = true } = {}) {
  const s = get(name);
  s.fail = now; s.since ||= now; s.err = short(err); s.status = +status || 0;
  if (!rest) { s.n++; return 0; }
  const hard = isHard(s.status);
  const wait = hard ? Math.min(BACK.raMaxMs, Math.max(longMs, retryAfterMs(retryAfter, now))) : BACK.steps[Math.min(s.k, BACK.steps.length - 1)];
  s.n++; s.k++; s.hard = hard; s.until = now + wait;
  return wait;
}
// 기록만 (쉬는 시간은 그 모듈이 따로 정함)
export const linkSeen = (name, ok, o = {}) => (ok ? linkOk(name, o.now) : linkFail(name, { ...o, rest: false }));
export const linkUntil = name => L.get(name)?.until || 0;
export const linkResting = (name, now = Date.now()) => (L.get(name)?.until || 0) > now;
// 깨우기 (online · 화면 다시 봄): 짧은 쉼은 끝내고 단계도 처음부터 (긴 쉼 4xx·429 는 그대로) → 깨운 수
export function linkWake(now = Date.now()) {
  let k = 0;
  for (const s of L.values()) if (s.until > now && !s.hard) { s.until = 0; s.k = 0; k++; }
  return k;
}
// 쉬는 시간을 사람이 읽게: 30초 · 2분
export const waitWord = ms => (ms < 60e3 ? `${Math.max(1, Math.round(ms / 1e3))}초` : `${Math.round(ms / 60e3)}분`);
export function linkForget(prefix) { for (const k of [...L.keys()]) if (k === prefix || k.startsWith(prefix)) L.delete(k); }
export function _resetLinks() { L.clear(); }

// ── 🔌 불빛 (요청 0 · 지금 기록과 쉬는 상태만 읽음) ──────────────────────────
const ago = (ms, now) => { const s = Math.max(0, Math.round((now - ms) / 1e3)); return s < 5 ? '방금' : s < 60 ? `${s}초 전` : s < 3600 ? `${Math.round(s / 60)}분 전` : `${Math.round(s / 3600)}시간 전`; };
const left = (until, now) => { const s = Math.max(1, Math.round((until - now) / 1e3)); return s < 60 ? `${s}초 뒤` : `${Math.ceil(s / 60)}분 뒤`; };
const hm = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
// 여러 이름을 한 불빛으로: 가장 최근 성공 · 가장 나쁜 쉼
function merged(names) {
  const xs = names.map(linkOf), seen = xs.filter(x => x.ok || x.fail);
  if (!seen.length) return null;
  const rest = xs.filter(x => x.until > 0).sort((a, b) => b.until - a.until)[0];
  const ok = Math.max(...xs.map(x => x.ok)), fail = Math.max(...xs.map(x => x.fail));
  const worst = xs.filter(x => x.fail > x.ok).sort((a, b) => b.n - a.n)[0];
  return { ok, fail, n: worst?.n || 0, since: worst?.since || 0, until: rest?.until || 0, hard: !!rest?.hard, err: worst?.err || '', status: worst?.status || 0 };
}
// 한 줄: { c: 'ok'|'warn'|'bad'|'off'|'idle', t: 쉬운 말 }
export function lightOf(x, now = Date.now(), { off = '', bad = '' } = {}) {
  if (off) return { c: 'off', t: `꺼짐 (${off})` };
  if (bad) return { c: 'bad', t: bad };
  if (!x) return { c: 'idle', t: '아직 안 받음' };
  if (x.until > now) return { c: 'bad', t: `쉬는 중 (${x.hard ? (x.status === 429 ? '요청 한도' : `거절 ${x.status || ''}`.trim()) : `오류 ${x.n}번`}) · ${left(x.until, now)} 다시` };
  if (x.fail > x.ok) return { c: x.n >= 3 ? 'bad' : 'warn', t: `못 받음 ${x.n}번 (${hm(x.since || x.fail)}부터)${x.ok ? ` · 마지막 정상 ${ago(x.ok, now)}` : ''}` };
  return { c: 'ok', t: `정상 · ${ago(x.ok, now)}` };
}
// 불빛 줄 [{ k, label, c, t }] · ctx: { cfg, down, credit, cg: { until, hits, ok, fail } }
//  ⚡ v197 rt: 실시간 시세 불빛 { c, t } (realtime.js rtLight) · 주면 맨 앞 줄에
export function lightRows({ cfg = {}, down = null, credit = null, cg = null, rt = null } = {}, now = Date.now()) {
  const rows = [], add = (k, label, l) => rows.push({ k, label, ...l });
  if (rt?.c) add('ws', '⚡ 실시간', rt);
  add('bithumb', '빗썸 시세', lightOf(merged(['bithumb']), now, { bad: down ? `이상 ${Math.max(1, Math.round((now - (down.since || now)) / 60e3))}분째 (${String(down.why || '').slice(0, 40)}) · 새로 안 삼 · 보유 감시 계속` : '' }));
  add('relay', '전달 서버', lightOf(merged(['relay']), now, { off: !cfg.relayIP ? '설정' : '' }));
  add('claude', 'Claude', lightOf(merged(['claude']), now, { off: !cfg.claudeKey ? '설정' : '', bad: credit ? '충전금 부족 (충전하면 자동으로 다시)' : '' }));
  add('upbit', '업비트', lightOf(merged(['upbit:ticker']) || merged(['upbit:markets', 'upbit:notices']), now, { off: cfg.upbit === false ? '설정' : '' })); // 색은 시세 기준 (공지 주소는 자주 막혀 공식 마켓 정보로 대신 봄)
  add('binance', '바이낸스', lightOf(merged(['binance']), now, { off: cfg.binance === false ? '설정' : '' }));
  const g = merged(['cg']), cgx = cg?.until > now ? { ...(g || blank()), until: cg.until, hard: true, status: 429 } : g; // 🦎 CoinGecko 는 공용 문(cgGate)이 쉼을 정함
  add('cg', 'CoinGecko', lightOf(cgx, now));
  return rows;
}
export const LIGHT_DOT = { ok: '🟢', warn: '🟡', bad: '🔴', off: '⚪', idle: '⚫' };
