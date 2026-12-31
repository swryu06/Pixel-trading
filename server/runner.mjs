#!/usr/bin/env node
// ☁️ 픽셀 트레이딩 24시간 매매 서버
// pt-srv-ver: srv-5.1  (runner.mjs · lib.mjs · mode.mjs · stream.mjs · mirror.mjs · synccore.mjs · package.json 이 같아야 설치됨)
//  라이트세일 서버에서 앱(GitHub Pages)을 화면 없는 크롬으로 켜 두고 24시간 근무시킴.
//  ☁️ v228: 서버 모드가 켜져 있으면(/var/lib/pt-fence/mode-on) 서버 앱만 매매 · 꺼져 있으면 서버 앱은 쉼 (폰이 v226.8 처럼 매매)
//  폰은 /srv/stream 으로 실시간으로 보고 /srv/cmd 로 버튼을 보냄. 키는 /etc/pt-srv/secrets.json (600) 에서만 읽고 절대 출력하지 않음.
import { chromium } from 'playwright';
import http from 'node:http';
import os from 'node:os';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import path from 'node:path';
import { botRead, makeBridge, handle, readBody, decideWatch, ebExtra, startRetry, stNeedsDurable, SnapKeep, beatOf, decideUpdate, decideRecycle, cgLimitMB, cgUsedMB, runAfterOpen, mirrorNewer, parseSwVersion, secretValues, maskValues, redactValues, stripSecrets, auditCompare, AuditCtl, auditText, CidCache, AUDIT, WATCH, PORT, readOldRecs, oldRecSig } from './lib.mjs';
import { ModeCtl } from './mode.mjs';
import { Hub } from './stream.mjs';
import { Mirror, keepLoad } from './mirror.mjs';
import { fnv2 } from './synccore.mjs'; // 🧾 v228.x
import { makeToss, tossCallerOk, liveCopyPick, krCopyPick, YJ_OPS } from './toss.mjs'; // 🔑 v228.174 토스 실전 (키는 이 프로그램 메모리에만)

const APP_URL = process.env.APP_URL || 'https://swryu06.github.io/Pixel-trading/app/';
const PROFILE = process.env.PT_PROFILE || '/var/lib/pt-srv/profile';
const BOT_FILE = process.env.PT_BOT || '/var/lib/krbot-pub/status.json'; // 🐍 파이썬봇이 쓰는 상태 쪽지
const SECRETS = process.env.PT_SECRETS || '/etc/pt-srv/secrets.json';
const TOKEN_FILE = process.env.PT_TOKEN || '/etc/pt-srv/srv-token';
const FENCE_TOKEN_FILE = process.env.PT_FENCE_TOKEN || '/etc/pt-srv/fence-token'; // 서버 앱 주문만 통과시키는 표 (Caddy 와 같은 값)
const LIB = path.dirname(PROFILE); // /var/lib/pt-srv (mode.json · fence.jsonl · mirror · cids.json)
const STATE = path.join(LIB, 'runner.json'); // 크롬 실패 횟수 · 마지막 메모리 정리 (키 없음)
const RELAY_IP_FILE = '/var/lib/pt-relay/ip';
const SW_URL = new URL('sw.js', APP_URL).href;
const FLAG = path.join(process.env.PT_FLAG_DIR || '/var/lib/pt-fence', 'mode-on'); // ★ 서버 모드 비트 (Caddy 도 봄)
const PHONE_LOG = process.env.PT_FB_LOG || '/var/lib/pt-relay/fence-log/phone.log'; // Caddy 가 적은 폰 🆘 매도·취소 (읽기만)
const REBOOT_FILE = process.env.PT_REBOOT_FILE || '/var/run/reboot-required';
const T0 = Date.now();
// 시험(tests/server/e2e-real.mjs)에서만: 가짜 빗썸·Claude 로 보내는 크롬 옵션 (설치된 서버에는 이 변수가 없음)
const CHROME_TEST_ARGS = (() => { try { const a = JSON.parse(process.env.PT_CHROME_TEST_ARGS || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string' && /^--(host-resolver-rules|ignore-certificate-errors|no-proxy-server)\b/.test(x)) : []; } catch { return []; } })();

let ctx = null, page = null;
let loadedAt = 0, loadedV = '', newV = '', crashed = false, busy = false;
let fails = 0, noapps = 0, relayIP = '', stopping = false, opening = false, proto = 0;
let beatSeen = { at: 0, running: false, pos: 0, seen: 0 }; // 감시가 본 엔진 박동 (페이지가 멈춰 답이 없으면 그대로 → 나이가 늚)
// 🔧 v228 r5회차: 서버가 주인인데 근무를 아직 못 켬 (페이지를 연 뒤 afterOpen 이 끝나지 않음 · mode(true)·start 실패 · 켜기 확정 뒤 start 실패)
//  pend = 그때부터 (0 = 아님) · 감시가 startRetry 로 다시 함 · 보유가 있고 2분 넘으면 폰에 eb (🆘) · 대표님 '멈춤' 은 pend 아님
let pend = 0, startTries = 0, startLast = 0;
const markPend = (fresh = false) => { if (!pend) pend = Date.now(); if (fresh) { startTries = 0; startLast = 0; } };
const clearPend = () => { pend = 0; startTries = 0; startLast = 0; };
let values = []; // 키 값 (로그에서 지우는 데만 씀)
let masks = []; // 거울·상태·스트림에서 가릴 진짜 키만
let tg = null; // 텔레그램 (서버 알림용, 키 파일에서)
// 🔧 리허설 5회차 fresh24: 알림이 안 가도 pt-srv-status 는 '텔레그램: 있음' 뿐이었음 (실패는 최근 기록 8줄에만 · 금방 밀려남) → 마지막 실패를 상태에 (텔레그램 값을 바꾸면 지움)
let tgFail = null;
let hasKeys = false;
// 🔑 v228 토스 키 (pt-keys 토스 칸 · 골라서): 이 프로그램 메모리에만 · 크롬 속 앱·폰·백업·상태에는 절대 안 줌 (상태는 있음/없음 참·거짓만)
//  아직 토스에 보내는 요청 없음 (토스 Open API 주소·인증 방식을 확인한 뒤에)
let tossKeys = null;
let reboot = false;
// 🔧 설치 리허설: 앱 열기 연달은 실패 수 · 종류 (pt-srv-status 요약 줄 · 값 대신 종류만)
let appFail = 0, appFailWhy = '';
const failKind = e => { const t = short(e); return /ERR_CERT|certificate/i.test(t) ? '인증서 문제' : /ERR_NAME|ERR_CONNECTION|ERR_INTERNET|ERR_ADDRESS|ERR_TIMED_OUT|Timeout|timeout/i.test(t) ? '연결 안 됨' : /ERR_HTTP|404|50\d/.test(t) ? '앱 주소 오류' : '기타'; };
const snapKeep = new SnapKeep(); // 페이지가 답 없을 때 스트림 snap 에 씀 (마지막 snap + 그 뒤 st · 6회차)

const log = s => console.log(redactValues(s, values).slice(0, 300));
const short = e => String(e?.message || e).split('\n')[0];
const wait = ms => new Promise(r => setTimeout(r, ms));

function loadState() { try { const o = JSON.parse(readFileSync(STATE, 'utf8')); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
function saveState(patch) { try { const o = { ...loadState(), ...patch }; writeFileSync(STATE + '.tmp', JSON.stringify(o)); renameSync(STATE + '.tmp', STATE); } catch { /* 디스크 문제면 그냥 */ } }
function readIP() { try { const ip = readFileSync(RELAY_IP_FILE, 'utf8').trim(); return /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : ''; } catch { return ''; } }
function readToken() { try { const t = readFileSync(TOKEN_FILE, 'utf8').trim(); return t.length >= 16 ? t : ''; } catch { return ''; } }
function readFenceTok() { try { const t = readFileSync(FENCE_TOKEN_FILE, 'utf8').trim(); return /^[A-Za-z0-9_-]{32,128}$/.test(t) ? t : ''; } catch { return ''; } }

// 🔧 설치 리허설 고침 4: 파일은 있는데 못 읽으면(손으로 sudo cp 해 주인이 root · 반쯤 쓴 JSON) 예전 값을 그대로 둠
//  (앱은 예전 키로 계속 매매하는데 runner 만 가릴 값·텔레그램을 잊으면 알림이 조용히 끊기고 키가 로그에 안 가려짐)
//  · 지우는 것은 파일이 정말 없거나 비었을 때만 · 못 읽은 동안은 secretsErr 에 이유 (상태·pt-keys 가 봄)
let lastSecrets = null, secretsErr = '';
function readSecrets() {
  const noKeys = () => { lastSecrets = null; secretsErr = ''; const ft = readFenceTok(); values = ft ? [ft] : []; masks = ft ? [ft] : []; hasKeys = false; tg = null; tossKeys = null; const ip = readIP(); return { ...(ip ? { relayIP: ip } : {}), ...(ft ? { fenceTok: ft } : {}) }; };
  const keepOld = why => {
    secretsErr = why; log('키 파일을 못 읽음 (' + why + ') → 예전 키로 계속 · sudo pt-keys (Enter 만 5번) 로 고치기');
    return lastSecrets ? { ...lastSecrets } : noKeysErr(why);
  };
  const noKeysErr = why => { const o = noKeys(); secretsErr = why; return o; };
  let raw;
  try { raw = readFileSync(SECRETS, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT') { log('키 파일 없음: sudo pt-keys 로 넣으세요'); return noKeys(); }
    return keepOld(e.code === 'EACCES' || e.code === 'EPERM' ? '권한' : String(e.code || '읽기 오류'));
  }
  if (!raw.trim()) { log('키 파일이 비었음: sudo pt-keys 로 넣으세요'); return noKeys(); }
  let o = null;
  try { o = JSON.parse(raw); } catch { /* 아래 */ }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return keepOld('모양이 깨짐');
  const ip = readIP(); if (ip) o.relayIP = ip;
  const ft = readFenceTok(); if (ft) o.fenceTok = ft;
  // 토스 키는 떼어 메모리에만 (아래 o 는 bridge.secrets 로 앱에 감 → toss 칸은 절대 안 남김) · 로그 가리기 값에는 넣음
  const tk = tossOf(o.toss); delete o.toss; tossKeys = tk;
  const tv = tk ? [tk.k1, tk.k2] : [];
  values = [...secretValues(o), ...tv];
  masks = [...maskValues(o), ...tv];
  hasKeys = !!(o.bithumbKey && o.bithumbSecret);
  // 🔧 설치 리허설: pt-keys 에서 '-' 로 지운 Claude·텔레그램 칸은 앱에도 빈 값으로 (안 보내면 앱이 예전 값을 계속 씀) · 빗썸 키가 있는 파일일 때만
  if (hasKeys) for (const k of ['claudeKey', 'tgToken', 'tgChat']) if (typeof o[k] !== 'string') o[k] = '';
  { const t2 = o.tgToken && o.tgChat ? { token: o.tgToken, chat: o.tgChat } : null; if (!t2 || !tg || t2.token !== tg.token || t2.chat !== tg.chat) tgFail = null; tg = t2; } // 텔레그램을 바꾸면 지난 실패는 지움
  lastSecrets = o; secretsErr = '';
  return o;
}
function tossOf(t) { const ok = v => typeof v === 'string' && /^[\x21-\x7e]{8,512}$/.test(v); return t && typeof t === 'object' && !Array.isArray(t) && ok(t.k1) && ok(t.k2) ? { k1: t.k1, k2: t.k2 } : null; }
const redactAll = s => redactValues(s, masks.flatMap(v => [v, JSON.stringify(v).slice(1, -1)]));

// ── 텔레그램 알림 (종류마다 gap 에 한 번까지) · 토큰은 로그에 안 씀
const alertAt = new Map();
async function alert(text, kind = String(text).slice(0, 10), gap = 30 * 60e3) {
  log('알림: ' + text);
  if (!tg || Date.now() - (alertAt.get(kind) ?? -Infinity) < gap) return;
  alertAt.set(kind, Date.now());
  try {
    const r = await fetch(`https://api.telegram.org/bot${tg.token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: tg.chat, text: '☁️ 서버: ' + text }), signal: AbortSignal.timeout(10e3) });
    // 🔧 리허설 3회차 fresh24: 틀린 토큰·채팅 ID 는 조용히 버려졌음 → 최근 기록(pt-srv-status)에 남김 (토큰은 안 씀)
    if (!r.ok) { tgFail = { at: Date.now(), why: String(r.status) }; log(`텔레그램 알림이 안 감 (${r.status}) → sudo pt-keys 로 토큰·채팅 ID 확인 (시험 메시지를 보내 줘요)`); }
    else tgFail = null;
  } catch { tgFail = { at: Date.now(), why: '연결 안 됨' }; log('텔레그램 알림이 안 감 (연결 안 됨) → 서버 인터넷·텔레그램 문제 · sudo pt-keys (Enter 만 5번) 로 시험 메시지'); }
}

async function swVersion() {
  try { const r = await fetch(SW_URL, { cache: 'no-store', signal: AbortSignal.timeout(15e3) }); return r.ok ? parseSwVersion(await r.text()) : ''; } catch { return ''; }
}

const bridge = makeBridge(() => page);
// 🔑 v228.174 토스 Open API (조회 + 주문 만들기 + 이 앱 주문 취소만) · 장부 파일엔 하루 건수·이 앱 주문 번호만 (키 없음)
const TOSS_FILE = path.join(LIB, 'toss.json');
// 📈 v228.184 유진 주식 두뇌 (YJ_OPS · 조회만 · 읽기 목록에만 · 쓰기 목록엔 절대 없음 · 같은 토큰 하나 · 한도는 미국·국내 다음)
const toss = makeToss({ keys: () => tossKeys, log: s => log('토스: ' + s), store: { load: () => { try { return JSON.parse(readFileSync(TOSS_FILE, 'utf8')); } catch { return null; } }, save: o => { try { writeFileSync(TOSS_FILE + '.tmp', JSON.stringify(o)); renameSync(TOSS_FILE + '.tmp', TOSS_FILE); } catch { /* 디스크 */ } } } });
const TOSS_READ = new Set(['status', 'check', 'snap', 'candles', 'get', 'sellable', 'resolve', 'tx', 'krSnap', 'krCandles', 'krPrices', 'krGet']), TOSS_WRITE = new Set(['plan', 'order', 'cancelOwn', 'krOrder']); // 🇰🇷 v228.183 국내 3칸 (원화 · 국내 장부 따로)
for (const o of YJ_OPS) if (!TOSS_WRITE.has(o)) TOSS_READ.add(o); // 📈 v228.184 유진 조회만 (읽기 목록에만)
let tossChk = { at: 0, r: null, p: null };
async function tossOp(op, raw) {
  let arg = null; try { arg = raw == null ? null : JSON.parse(String(raw).slice(0, 8192)); } catch { arg = null; }
  op = String(op || '');
  if (!TOSS_READ.has(op) && !TOSS_WRITE.has(op)) return JSON.stringify({ ok: false, why: '없는 일' });
  if (!tossKeys) return JSON.stringify({ ok: false, why: '토스 키 없음 (sudo pt-keys)' });
  if (TOSS_WRITE.has(op) && op !== 'cancelOwn' && !ctl.shouldTrade()) return JSON.stringify({ ok: false, code: 'market', why: '서버 모드가 꺼져 있어 서버 앱은 주문 안 함' }); // 주문은 서버 모드 주인(서버 앱)만
  const r = await toss.op(op, arg);
  if (op === 'krSnap' && r?.ok) r.srv = !!ctl.shouldTrade(); // 🇰🇷 서버 모드 켜짐일 때만 실전 (꺼짐이면 앱이 그림자로)
  if (op === 'order' || op === 'cancelOwn' || op === 'krOrder') log(`토스 ${op}: ${r?.ok ? '됨' : '안 됨 ' + String(r?.code || '')} ${String(arg?.sym || '').slice(0, 6)} ${String(arg?.side || '')}`);
  return redactAll(JSON.stringify(r ?? null));
}
const tossCaller = src => { const ok = tossCallerOk(src, APP_URL); if (!ok) log('토스 길: 앱 화면 아닌 곳에서 부름 → 거절'); return ok; };
// 🔴 v228.177 카드 '토스 확인' 이 겹쳐 와도 한 번만 (토큰 받기도 toss.mjs 가 한 번에 하나)
async function tossCheck() {
  if (!tossKeys) return { ok: false, why: '토스 키 없음 (sudo pt-keys)' };
  if (Date.now() - tossChk.at < 60e3 && tossChk.r) return tossChk.r;
  if (!tossChk.p) tossChk.p = toss.check().then(r => { tossChk = { at: Date.now(), r, p: null }; return r; }, e => { tossChk.p = null; throw e; });
  return tossChk.p;
}
const pageAlive = () => !!(page && !page.isClosed() && !crashed && !opening);

// ── 서버 사본 (크롬이 기록을 잃어도 되살림) · 키는 절대 디스크에 안 씀
const mirror = new Mirror(path.join(LIB, 'mirror'), { log: s => log('사본: ' + s), strip: o => stripSecrets(o), redact: s => redactAll(s) });
const cids = new CidCache(path.join(LIB, 'cids.json'));
const audits = new AuditCtl();
const resolved = new Map(); // 🆘 폰이 판 코인 → 잔고 대조에서 잠깐 뺌

// 앱 다리 (페이지가 없으면 실패 → 모드 절차는 '바쁨'으로)
const down = () => Promise.reject(new Error('서버 앱이 열리는 중'));
const appAd = {
  proto: () => (pageAlive() ? bridge.proto() : Promise.resolve(0)),
  status: () => (pageAlive() ? bridge.status() : Promise.resolve(null)),
  idle: () => (pageAlive() ? bridge.idle() : Promise.resolve(false)),
  dump: () => (pageAlive() ? bridge.dump() : down()),
  read: k => (pageAlive() ? bridge.read(k) : down()),
  adopt: a => (pageAlive() ? bridge.adopt(a) : down()),
  start: r => (pageAlive() ? bridge.start(r) : down()),
  park: () => (pageAlive() ? bridge.park() : Promise.resolve({ ok: true })),
  mode: on => (pageAlive() ? bridge.mode(on) : Promise.resolve(null)),
  cmd: (n, a) => (pageAlive() ? bridge.cmd(n, a) : down()),
  // ☁️ v228 끄기 = 전부 팔기 (페이지가 없으면 실패 → 끄기는 멈추고 서버가 계속 주인)
  offPos: () => (pageAlive() ? bridge.offPos() : down()),
  offCancel: ms => (pageAlive() ? bridge.offCancel(ms) : down()),
  offSell: a => (pageAlive() ? bridge.offSell(a) : down()),
  offVerify: a => (pageAlive() ? bridge.offVerify(a) : down()),
};

const hub = new Hub({
  redact: s => redactAll(s), log,
  snap: () => buildSnap(),
  info: () => ({ mode: ctl.frame(), ver: loadedV, newVer: newV && loadedV && newV !== loadedV ? newV : '' }),
  // 🔧 v228 5회차: eq 만 바뀐 st 는 백업 안 함 (보유 중 1초마다 다시 쓰지 않게)
  onSt: d => { snapKeep.st(d); if (stNeedsDurable(d)) durableSoon(['state', 'run']); },
  // 🔧 v228 1회차: 끄기(전부 팔기)·전환 중에는 eb 를 안 보냄 (서버가 살아서 파는 중인데 폰 🆘 가 켜져 같은 코인을 같이 팔지 않게)
  // 🔧 v228 4회차: 다시 여는 중(busy · opening)이면 안 보냄 (ebExtra · lib.mjs)
  // 🔧 v228 r5회차: 근무를 못 켠 채(pend) 보유가 있으면 새 페이지의 running 과 상관없이 eb (hold · pend · resume)
  hbExtra: () => (ctl ? ebExtra({ trade: ctl.shouldTrade(), phaseIdle: ctl.m.phase === 'idle', resume: !!ctl.resumeFlatten, qBusy: ctl.qBusy, busy, opening, alive: pageAlive(), beat: beatSeen, hold: holdN(), pend, now: Date.now() }) : {}),
});
const ctl = new ModeCtl({
  dir: LIB, flagFile: FLAG, mirror, app: appAd, log, journalFile: path.join(LIB, 'fence.jsonl'), phoneLog: PHONE_LOG,
  alert: (t, k) => alert(t, 'M-' + (k || 'misc'), 0), emit: (t, d) => hub.push(t, d), hasKeys: () => hasKeys, secrets: () => masks,
  onForcedOff: () => log('펜스 파일이 없어져 서버 앱을 쉬게 함'),
  onPhone: j => onPhone(j),
  durable: () => Promise.race([durable(), wait(10e3)]), // 끄기 확정 직전: 평평한 상태를 사본에
  pageOk: () => pageAlive(), // 🔧 v228 1회차: 끄기 걸음마다 페이지가 살아 있나 (죽었으면 바로 멈춤)
  // 🔧 v228 r5회차: 켜기 확정 뒤 근무를 못 켜면 감시가 다시 함 (전엔 아무도 안 불러 엔진이 영영 안 켜졌음)
  onStartFail: () => { markPend(true); hub.push('alert', { k: 'start-fail', x: '서버 근무를 켜지 못했어요 · 서버가 다시 켜 봐요' }); },
  onStarted: () => clearPend(),
});

// 🔧 v228 r5회차: 서버가 가진 보유 수 (페이지가 답 없어도 · 마지막 st → snap → 사본)
function holdN() {
  const p = Array.isArray(snapKeep.live?.pos) ? snapKeep.live.pos : Array.isArray(snapKeep.last?.pos) ? snapKeep.last.pos : null;
  if (p) return p.length;
  const st = mirror.getJSON('state');
  return Array.isArray(st?.positions) ? st.positions.length : 0;
}

// ── 스트림 snap: 페이지 snap + runner 것 (페이지가 답 없으면 마지막 것 · 그것도 없으면 사본)
const P = p => ({ m: p.market ?? p.m, n: p.name ?? p.n ?? String(p.market ?? p.m ?? '').replace(/^KRW-/, ''), q: +(p.qty ?? p.q) || 0, e: +(p.entry ?? p.e) || 0, s: +(p.stop ?? p.s) || 0, tg: +(p.target ?? p.tg) || 0, via: p.via || 'meet', o: Date.parse(p.openedAt) || +p.openedAt || +p.o || 0, ...(p.add ? { add: p.add } : {}) });
async function buildSnap() {
  let d = null; const mk = snapKeep.mark();
  if (pageAlive()) { try { d = await Promise.race([bridge.snap(), wait(3e3).then(() => null)]); } catch { d = null; } }
  if (d && typeof d === 'object') snapKeep.page(d, mk);
  else d = snapKeep.fallback(() => { // 🔧 6회차: 마지막 snap 뒤의 st 를 덧씌움 (팔린 코인이 되살아나거나 새 보유가 빠지지 않게)
    const st = mirror.getJSON('state') || {}, run = mirror.getJSON('run') || {};
    return { pos: (st.positions || []).map(P), run: { on: !!run.run, auto: !!run.auto, kill: !!run.kill, noBuy: !!run.kill, exitOnly: false } };
  });
  return { ...d, mode: ctl.frame(), audit: audits.last, reboot };
}

// ── 서버 사본 쓰기 (st 다음 1초 · 1분마다 · 페이지를 닫기 전)
let durT = null, durKeys = new Set();
function durableSoon(keys) { for (const k of keys) durKeys.add(k); if (durT) return; durT = setTimeout(() => { durT = null; const ks = [...durKeys]; durKeys = new Set(); durable(ks).catch(() => {}); }, 1e3); }
// 🔴 v228.177 주식 실전 장부(stockLive)도 서버 사본에 (크롬 기록을 잃어도 앱이 혼자 장부 맞추기를 하지 않게 · 아래 restoreLive)
//  📒 v228.191 크롬이 실전 장부를 잃고 쓴 빈 새 장부로 사본의 실전 장부를 덮지 않음 (되살리기 전까지 사본 그대로)
let stockKept = false; // 이번에 다시 깔고 이어받음 (되살릴 때 알림 글만 다르게)
const stockLost = (k, raw) => (k === 'stockLive' ? !!liveCopyPick(raw, mirror.get(k)) : k === 'stockKr' ? !!krCopyPick(raw, mirror.get(k)) : false);
async function durable(keys = ['state', 'run', 'settings', 'journal', 'stockLive', 'stockKr']) { // 🇰🇷 v228.183 국내 3칸 장부도 사본
  if (!ctl.shouldTrade() || !pageAlive()) return false; // 꺼짐이면 사본 안 씀 (꺼짐에서는 되살리지도 않음)
  const items = [];
  for (const k of keys) { try { const raw = await bridge.read(k); if (typeof raw === 'string' && !stockLost(k, raw)) items.push({ k, raw }); } catch { /* 다음에 */ } }
  if (!items.length) return false;
  try { mirror.store(items); return true; } catch (e) { log('사본 저장 실패: ' + (e.code || short(e))); alert('서버 디스크에 사본을 못 써요 (꽉 참?) · sudo pt-srv-status', 'disk'); return false; }
}

// 🔧 v228 z5회차: 앱이 직접 보낸 state (보유·주문 기록이 바뀐 저장) → 바로 사본 · 꺼짐이면 안 씀 (false = 앱이 매수를 안 보냄)
function durableState(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 8 * 1024 * 1024 || !ctl.shouldTrade()) return false;
  try { JSON.parse(raw); } catch { return false; }
  try { mirror.store([{ k: 'state', raw }]); return true; } catch (e) { log('사본 저장 실패 (주문 기록): ' + (e.code || short(e))); alert('서버 디스크에 주문 기록을 못 써요 (꽉 참?) · 새 매수 안 함 · sudo pt-srv-status', 'disk'); return false; }
}
// 🧾 v228.x 잃은 기록 찾기: 설치 전 보관(/var/lib/pt-srv-old) · 켜기 전 사본(preimport-*.json) → 앱 (앱이 이미 같은 것을 가졌으면 안 보냄)
const OLD_DIR = process.env.PT_OLD_DIR || '/var/lib/pt-srv-old';
async function recPrep() {
  if (!pageAlive()) return false;
  const sig = fnv2(oldRecSig({ oldDir: OLD_DIR, lib: LIB }) + '#' + masks.length); // 내용은 안 읽고 이름·크기·시각만
  const r = await bridge.call('recOld', { sig }, 10e3).catch(() => null);
  if (!r || r.have) return true; // 예전 앱(recOld 없음) · 이미 가짐
  const list = readOldRecs({ oldDir: OLD_DIR, lib: LIB, vals: masks });
  await bridge.call('recOld', { sig, list }, 60e3).catch(() => null);
  return true;
}
// ── 페이지를 열고 닫는 일은 한 번에 하나만 (겹치면 앱이 두 개 떠서 두 번 살 수 있음)
let chain = Promise.resolve();
function exclusive(fn) {
  const p = chain.then(async () => { busy = true; try { return await fn(); } finally { busy = false; } });
  chain = p.catch(() => {});
  return p;
}

// 크롬이 기록을 잃었나 (앱 state 가 없거나 사본보다 오래됨) → 사본으로 되살림 (켜짐에서만)
async function restoreIfOlder() {
  const mRaw = mirror.get('state');
  if (typeof mRaw !== 'string') return false;
  const aRaw = await bridge.read('state').catch(() => null);
  if (typeof aRaw === 'string' && mirror.clean('state', aRaw) === mRaw) return false;
  let a = null, m = null; try { a = JSON.parse(aRaw || 'null'); } catch { a = null; } try { m = JSON.parse(mRaw); } catch { m = null; }
  const bootAt = await bridge.bootAt().catch(() => 0); // 🔧 z4회차: 앱이 열리자마자 다시 저장해 savedAt 이 '지금' 이 돼도 열릴 때 값으로
  const older = mirrorNewer(a, m, bootAt); // 🔧 z3회차: 앱이 저장마다 savedAt 을 찍음 → 크롬 디스크가 사본보다 오래되면 (보유가 있어도) 되살림
  if (!older) return false;
  const items = [];
  for (const k of ['state', 'run', 'journal', 'settings']) { const raw = mirror.get(k); if (typeof raw === 'string') items.push({ k, raw }); }
  const lv = liveCopyPick(await bridge.read('stockLive').catch(() => null), mirror.get('stockLive')); if (lv) items.push({ k: 'stockLive', raw: lv });
  const kv = krCopyPick(await bridge.read('stockKr').catch(() => null), mirror.get('stockKr')); if (kv) items.push({ k: 'stockKr', raw: kv }); // 🇰🇷 v228.183
  const r = await bridge.adopt({ items }).catch(e => ({ ok: false, msg: short(e) }));
  if (!r?.ok) { log('사본으로 되살리기 실패: ' + (r?.msg || '')); alert('크롬 기록이 사본보다 오래됐는데 되살리지 못했어요 · sudo pt-srv-status', 'restore-fail'); return false; }
  log('크롬이 기록을 잃어 서버 사본으로 되살림' + (lv ? ' (주식 실전 장부 포함)' : '') + (kv ? ' (국내 3칸 장부 포함)' : ''));
  alert('크롬이 기록을 잃어 서버 사본으로 되살렸어요', 'restore', 0);
  hub.push('alert', { k: 'restore', x: '크롬이 기록을 잃어 서버 사본으로 되살렸어요' });
  return true;
}

// 🔴 v228.177 크롬에 주식 실전 장부가 없는데 사본엔 있음 (크롬 손상·프로필 지움) → 사본으로 되살림 + 🚨 알림 (앱은 혼자 장부 맞추기 안 함)
async function restoreLive() {
  if (!pageAlive()) return false;
  const kr = await restoreKr(); // 🇰🇷 v228.183 국내 3칸 실전 장부도 (따로 · 미국 것과 상관없이)
  const lv = liveCopyPick(await bridge.read('stockLive').catch(() => null), mirror.get('stockLive'));
  if (!lv) return kr;
  const r = await bridge.adopt({ items: [{ k: 'stockLive', raw: lv }] }).catch(e => ({ ok: false, msg: short(e) }));
  const x = r?.ok && stockKept ? '📒 다시 깔기 전 주식 실전 장부를 이어받았어요' : r?.ok ? '🚨 크롬에서 주식 실전 장부가 없어져 서버 사본으로 되살렸어요 · 토스와 다르면 실전이 멈춰요 → 카드에서 확인' : '🚨 크롬에서 주식 실전 장부가 없어졌는데 사본으로 못 되살렸어요 · 실전 주문은 멈춰요 → 카드에서 확인';
  log(r?.ok ? '주식 실전 장부를 서버 사본으로 되살림' : '주식 실전 장부 되살리기 실패: ' + (r?.msg || ''));
  alert(x, 'live-restore', r?.ok ? 0 : 6 * 3600e3); hub.push('alert', { k: 'live-restore', x });
  return !!r?.ok;
}

// 🇰🇷 v228.183 크롬에 국내 3칸 실전 장부가 없는데 (빈 새 장부 포함) 사본엔 있음 → 사본으로 되살림 + 🚨
async function restoreKr() {
  const kv = krCopyPick(await bridge.read('stockKr').catch(() => null), mirror.get('stockKr'));
  if (!kv) return false;
  const r = await bridge.adopt({ items: [{ k: 'stockKr', raw: kv }] }).catch(e => ({ ok: false, msg: short(e) }));
  const x = r?.ok && stockKept ? '📒 다시 깔기 전 국내 3칸 장부를 이어받았어요' : r?.ok ? '🚨 크롬에서 국내 3칸 실전 장부가 없어져 서버 사본으로 되살렸어요 · 토스 보유와 다르면 카드에서 확인' : '🚨 크롬에서 국내 3칸 실전 장부가 없어졌는데 사본으로 못 되살렸어요 · 토스에 보유가 있으면 국내 3칸은 그림자로만 돌아요';
  log(r?.ok ? '국내 3칸 장부를 서버 사본으로 되살림' : '국내 3칸 장부 되살리기 실패: ' + (r?.msg || ''));
  alert(x, 'kr-restore', r?.ok ? 0 : 6 * 3600e3); hub.push('alert', { k: 'kr-restore', x });
  return !!r?.ok;
}

// 🔧 v228 z5회차: 못 맞춘 🆘 코인 목록 → 서버 앱 (그 코인은 매도·새 매수 안 함 · 장부가 틀렸을 수 있어 대표님 코인을 팔 수 있음) · 바뀔 때마다 (새 페이지는 force)
let sosHeld = null;
async function syncSosHold(force = false) {
  const ms = [...new Set(ctl.sosLeft().map(x => x.m))].sort(), k = ms.join();
  if (!force && k === sosHeld) return;
  const r = await bridge.cmd('sosHold', { ms }).catch(() => null);
  if (r?.ok) { sosHeld = k; if (ms.length) log(`🆘 맞출 때까지 매도 멈춤: ${ms.join(',')}`); } else sosHeld = null;
}
// 🔧 v228 2회차: 엔진을 켜기 전에 폰 🆘 매도를 장부에 맞춤 (안 그러면 없는 보유의 손절·목표가 대표님 코인을 팖) · 3번 (2초)
async function sosBeforeStart() {
  try { ctl.mergePhoneLog(); } catch (e) { log('폰 기록 오류: ' + short(e)); }
  for (let t = 0; t < 3; t++) {
    const left = await ctl.applySos().catch(e => { log('🆘 맞추기 오류: ' + short(e)); return -1; });
    if (left === 0) { await syncSosHold(true); return true; }
    await wait(2e3);
  }
  const left = ctl.sosLeft();
  await syncSosHold(true); // 근무 켜기 전에 (못 맞춘 코인은 팔지 않음)
  if (left.length) { log(`🆘 맞추지 못한 폰 매도 ${left.length}건 (${left.map(x => x.m).join(',')}) · 근무는 켜고 10초마다 다시`); alert(`폰 🆘 매도를 서버 장부에 못 맞췄어요 (${left.map(x => x.m.replace(/^KRW-/, '')).join('·')}) · 10초마다 다시 해요`, 'sos-start', 30 * 60e3); }
  return false;
}

// 페이지가 열린 뒤: 모드 알려 주기 → (켜짐) 되살리기 → 근무 · (꺼짐) 쉬기
//  🔧 v228 r5회차: proto 가 한 번 늦어 0 이어도 3번까지 다시 · 근무를 켜면 pend 를 지움 (못 켜면 감시가 startRetry 로 다시)
//   끄기 이어서는 근무를 못 켜도 늘 resumeOff (끝까지 팔거나 · 못 하면 끄기를 멈추고 서버가 평소 주인으로 → 감시가 근무를 다시)
async function afterOpen() {
  proto = 0;
  for (let t = 0; t < 3 && proto !== 2; t++) { if (t) await wait(2e3); proto = await bridge.proto(); }
  if (proto !== 2) {
    log('앱이 서버 모드(proto 2)를 몰라요 (앱 업데이트 기다림 · 서버 앱은 매매 안 함)');
    if (!ctl.shouldTrade()) clearPend();
    else if (ctl.resumeFlatten) ctl.resumeOff(); // 이어서 팔 수 없으면 끄기가 멈춤 → phase idle · 서버가 주인 (다시 열기·감시가 막히지 않게)
    return;
  }
  if (ctl.shouldTrade() && ctl.resumeFlatten) {
    // ☁️ 전부 팔고 끄기 중간에 꺼졌음 → 새 매수 없이(새 매수 멈춤 · 오토 끔) 엔진만 켜서 손절 감시 → 서버가 혼자 끝까지
    try {
      await bridge.mode(true);
      if (!(await restoreIfOlder())) await restoreLive();
      await sosBeforeStart();
      const r = await bridge.start({ run: true, auto: false, kill: true }).catch(e => ({ ok: false, msg: short(e) }));
      if (r && r.ok === false) log('끄기 이어서: 근무를 못 켬 (' + (r.msg || '') + ') · 그래도 이어서 팖');
      else clearPend();
    } catch (e) { log('끄기 이어서: 근무를 못 켬 (' + short(e) + ') · 그래도 이어서 팖'); }
    finally { ctl.resumeOff(); }
    return;
  }
  if (ctl.shouldTrade()) {
    // 🔧 v228 1회차: 끄기 중 페이지가 죽어 다시 엶 → 그 끄기가 멈출 때까지 (닫힌 페이지로 곧 멈춤) 기다린 뒤 끄기 전 근무로
    if (ctl.m.phase === 'flatten' && ctl.flatP) await Promise.race([ctl.flatP, wait(15e3)]);
    await bridge.mode(true);
    if (!(await restoreIfOlder())) await restoreLive();
    await sosBeforeStart();
    const fix = ctl.m.runFix && typeof ctl.m.runFix === 'object' ? ctl.m.runFix : null; // 멈춘 끄기가 못 되돌린 끄기 전 근무
    const run = fix || runAfterOpen(mirror.getJSON('run')); // 새 페이지의 run(엔진이 아직 안 돎 · 잠깐 멈춤 값)은 안 씀
    const r = await bridge.start(run).catch(e => ({ ok: false, msg: short(e) }));
    if (r && r.ok === false) { log('서버 근무를 못 켬: ' + (r.msg || '')); alert('서버 근무를 켜지 못했어요 · 서버가 다시 켜 봐요 · sudo pt-srv-status', 'start-fail'); hub.push('alert', { k: 'start-fail', x: '서버 근무를 켜지 못했어요 · 서버가 다시 켜 봐요' }); }
    else { clearPend(); if (fix) ctl.save({ runFix: null }); log('☁️ 서버 모드 · 근무 이어서'); }
    durable().catch(() => {});
  } else {
    clearPend(); // 꺼짐: 서버가 지킬 보유 없음 (켜기 확정이 근무를 못 켜면 onStartFail 이 다시 세움)
    await bridge.mode(false);
    await restoreLive().catch(e => log('주식 장부 되살리기 오류: ' + short(e))); // 📒 v228.191 켜기 전에 (다시 깔면 크롬이 비어 있음 → 켤 때 빈 장부로 시작하지 않게)
    await bridge.park().catch(() => null);
    if (ctl.needVerify) await ctl.reverify().catch(e => log('끄기 다시 확인 실패: ' + short(e)));
    log(ctl.m.unknown ? '모르는 펜스 파일 → 서버 앱은 쉼' : '서버 모드 꺼짐 → 서버 앱은 쉼 (폰이 매매)');
  }
}

// exclusive 안에서만 부름
async function openPage(why) {
  if (stopping || !ctx) return;
  opening = true;
  beatSeen = beatOf(null); // 🔧 v228 4회차: 옛 페이지의 박동은 버림 (새 페이지를 감시가 읽을 때까지 eb 안 보냄)
  markPend(true); // 🔧 v228 r5회차: 새 페이지가 근무를 켤 때까지 (못 켜면 2분 뒤 폰 🆘 · 감시가 다시)
  try {
    for (const p of ctx.pages()) await p.close().catch(() => {}); // 앱은 늘 하나
    page = null;
    const p = await ctx.newPage();
    page = p;
    crashed = false; fails = 0;
    p.on('crash', () => { if (page === p) { crashed = true; log('앱 화면이 죽음 → 곧 다시 켬'); } });
    p.on('pageerror', e => log('앱 오류: ' + short(e)));
    loadedV = (await swVersion()) || loadedV;
    loadedAt = Date.now();
    log(`앱 여는 중 (${why}) ${loadedV}`);
    await p.goto(APP_URL, { waitUntil: 'load', timeout: 90e3 });
    try { await p.waitForFunction(() => !!globalThis.ptSrv, null, { timeout: 120e3 }); } catch { log('앱에 서버 기능이 없음 (앱 업데이트 기다림)'); return; }
    const s = readSecrets();
    relayIP = s.relayIP || '';
    if (Object.keys(s).length) { await bridge.secrets(s); log(hasKeys ? '키 넣음' : '서버 주소만 넣음 (키 없음 · sudo pt-keys)'); }
    opening = false;
    await afterOpen();
    log('앱 켜짐');
    appFail = 0; appFailWhy = '';
  } catch (e) {
    appFail++; appFailWhy = failKind(e);
    log('앱 열기 실패: ' + short(e));
  } finally { opening = false; }
}

// 다시 열기: 먼저 새 매수·회의를 막고(exitOnly · 손절·매도는 계속) 주문이 끝나길 기다림 → 사본 → 열기 → 되살리기 → 근무
async function drainAndOpen(why, force) {
  const alive = pageAlive() && (await bridge.ready());
  if (alive) {
    const idle = await bridge.drain(force ? 60e3 : 90e3);
    if (!idle && !force) { await bridge.undrain(); const st = await bridge.status().catch(() => null); if (st) beatSeen = beatOf(st); return false; } // 🔧 4회차: 박동을 새로 (옛 박동으로 eb 를 보내지 않게)
    await durable().catch(() => false);
  }
  await openPage(why);
  return true;
}

async function reload(force) {
  if (busy) return '이미 다시 여는 중';
  // 🔧 v228 r5회차: 끄기 이어서를 아직 못 함(resumeFlatten · 파는 중 아님) 이면 다시 열기 됨 (다시 연 페이지가 이어서 함)
  if (ctl.m.phase !== 'idle' && !ctl.resumeFlatten) return '서버 모드를 바꾸는 중이라 나중에';
  const ok = await exclusive(() => drainAndOpen(force ? '강제' : '명령', force));
  return ok ? '다시 켬' : '주문·회의 중이라 나중에';
}

async function update() {
  if (busy) return '이미 다시 여는 중';
  if (ctl.m.phase !== 'idle') return '서버 모드를 바꾸는 중이라 나중에';
  const v = await swVersion();
  if (v) newV = v;
  if (!decideUpdate({ curV: loadedV, newV }).reload) return '이미 새 앱이에요';
  const ok = await exclusive(() => drainAndOpen('업데이트', false));
  return ok ? `새 앱으로 (${newV})` : '주문·회의 중이라 나중에';
}

// 🔧 v228 3회차: pt-srv-stop 이 끄기 전에 부름 · on: 새 매수·회의 막고(exitOnly · 손절·매도는 계속) 주문이 끝나길 30초까지 · off: 되돌림
//  (막은 상태는 저장 안 함 → 다시 켜지면 원래대로)
// 🔧 v228 6회차: 멈춤은 HOLD_MS 뒤 저절로 풀림 (pt-srv-stop 이 Ctrl-C·kill 로 죽어 되돌리기를 못 보내도 새 매수가 영영 멈추지 않게)
//  · 되돌리기(off)가 멈추기(on)보다 먼저 처리돼도 뒤늦은 on 이 다시 막지 않게 차례 번호(holdSeq)로 봄
const HOLD_MS = 5 * 60e3;
let holdT = null, holdSeq = 0, holdEnd = 0;
function holdExpire(my) {
  holdT = null;
  if (my !== holdSeq) return;
  // 다시 열기·서버 모드 바꾸는 중이면 그쪽이 막은 것 → 건드리지 않음
  if (busy || ctl.m.phase !== 'idle' || !pageAlive()) return;
  holdSeq++;
  bridge.undrain().then(() => log('새 매수 멈춤(pt-srv-stop·설치)이 5분 지나 저절로 풀림'), () => {});
}
async function hold(on) {
  const my = ++holdSeq;
  if (holdT) { clearTimeout(holdT); holdT = null; }
  if (busy) return { ok: false, msg: '다시 여는 중' };
  if (!pageAlive() || !(await bridge.ready())) return { ok: false, msg: '앱이 답 없음' };
  if (!on) { await bridge.undrain(); return { ok: true, msg: '새 매수 다시' }; }
  if (my !== holdSeq) return { ok: false, msg: '되돌리기가 먼저 옴' };
  holdEnd = Date.now() + HOLD_MS;
  holdT = setTimeout(() => holdExpire(my), HOLD_MS); holdT.unref?.();
  const idle = await bridge.drain(30e3);
  return { ok: true, idle: !!idle, msg: idle ? '새 매수 멈춤 · 주문 없음' : '주문이 아직 끝나지 않음' };
}

// 키 파일 다시 읽기 (pt-keys 가 부름) · 바뀐 게 없으면 앱이 엔진을 건드리지 않음
async function keys() {
  const s = readSecrets();
  if (secretsErr) return '키 파일을 못 읽음 (' + secretsErr + ')' + (hasKeys ? ' · 예전 키로 계속' : '');
  if (!hasKeys) return '키 파일 없음';
  if (busy || !pageAlive() || !(await bridge.ready())) return '앱이 켜지면 넣어요';
  const ok = await bridge.secrets(s).then(() => true, () => false);
  log(ok ? '키 다시 읽음 (sudo pt-keys)' : '키를 다시 못 읽음 (앱이 답 없음 · 1~2분 뒤 sudo pt-keys)'); // 🔧 리허설 fresh24(2): 최근 기록에 '키 파일 없음' 만 남지 않게
  return ok ? '키 다시 읽음' : '앱이 답 없음';
}

// ── 30초마다 감시 (겹치지 않게)
async function watch() {
  try {
    if (busy || stopping || !ctx) return;
    // 모드를 바꾸는 중(켜기)에는 다시 열지 않음 · 🔧 v228 1회차: 끄기(전부 팔기) 중에는 감시를 계속 (페이지가 죽거나 멈추면 끄기를 멈추고 다시 엶 · 손절 감시가 비지 않게)
    const flat = ctl.m.phase === 'flatten';
    if ((ctl.m.phase !== 'idle' && !flat) || (ctl.qBusy && !flat)) return;
    const ip = readIP();
    if (ip && relayIP && ip !== relayIP && pageAlive()) {
      try { await bridge.secrets({ relayIP: ip }); relayIP = ip; log('서버 IP 바뀜 → 앱에 새 주소'); alert('서버 IP 가 바뀌었어요. 빗썸 허용 IP 도 새 IP 로 바꾸세요.'); } catch { /* 다음에 */ }
    }
    const flatRun = flat && !ctl.resumeFlatten; // 끄기가 지금 도는 중
    if (!page || page.isClosed()) { if (flatRun) ctl.stopFlat('page'); await exclusive(() => openPage('닫힘')); return; }
    beatSeen = { ...beatSeen, tried: Date.now() }; // 🔧 v228 4회차: 읽으려 한 때 (실패해도 · 진짜 멈춤은 eb 를 계속 보냄)
    const ready = crashed ? false : await bridge.ready();
    const st = ready ? await bridge.status().catch(() => null) : null;
    if (st) beatSeen = beatOf(st);
    fails = st ? 0 : fails + 1;
    if (st) noapps = 0;
    const idle = st ? await bridge.idle() : false;
    const hold = ctl.shouldTrade() ? holdN() : 0;
    const d = decideWatch({ now: Date.now(), loadedAt, beatAt: st?.beatAt, running: !!st?.running, ready: !!st, idle, crashed, fails, noapps, hold });
    if (d.reload) {
      if (d.why === 'noapp') {
        noapps++; if (noapps >= 3) alert(`앱이 계속 안 켜져요 (${noapps}번째). sudo pt-srv-status 로 보세요.`);
        if (hold > 0) hub.push('alert', { k: 'noapp', x: `서버 앱이 안 켜져 다시 열어요 (${noapps}번째) · 서버 보유 ${hold}개 손절을 지금 아무도 안 봐요` }); // 🔧 r5회차
      }
      log(`감시: 다시 켬 (${d.why})`);
      if (flatRun) ctl.stopFlat('page'); // 끄기는 멈춤 (서버가 계속 주인) → 다시 연 페이지가 끄기 전 근무로 손절 감시
      await exclusive(() => (d.why === 'crash' ? openPage(d.why) : drainAndOpen(d.why, d.why !== 'stale')));
    } else if (d.why === 'stale-busy') log('감시: 틱 멈춤, 주문 끝나길 기다림');
    else if (st && pend) await retryStart(st);
  } catch (e) { log('감시 오류: ' + short(e)); }
}
// 🔧 v228 r5회차: 서버가 주인인데 근무를 못 켠 채 (pend) → 다시 (afterOpen) · 4번 넘게 안 되면 페이지를 다시 엶
//  엔진이 이미 돌고 모드도 켜져 있으면 (끄기 멈춤이 되돌림 · 대표님 원격 시작) 그냥 pend 를 지움
async function retryStart(st) {
  if (!ctl.shouldTrade()) { clearPend(); return; }
  if (ctl.m.phase !== 'idle' && !ctl.resumeFlatten) return; // 끄기가 도는 중 (서버가 파는 중)
  if (st.running && st.modeOn !== false && !ctl.resumeFlatten) { clearPend(); return; }
  const r = startRetry({ pend, tries: startTries, lastTry: startLast, now: Date.now() });
  if (!r.go) return;
  startTries++; startLast = Date.now();
  if (r.reopen) { log(`감시: 근무를 ${startTries - 1}번 못 켜 페이지를 다시 엶`); await exclusive(() => drainAndOpen('근무 못 켬', true)); return; }
  log(`감시: 서버 근무 다시 켜기 (${startTries}번째)`);
  await exclusive(() => afterOpen()).catch(e => log('근무 다시 켜기 실패: ' + short(e)));
}
function loopWatch() { if (!stopping) watch().finally(() => setTimeout(loopWatch, WATCH.everyMs)); }

async function checkNew() {
  const v = await swVersion();
  if (v && v !== newV) { newV = v; if (loadedV && v !== loadedV) log(`새 앱 있음 ${loadedV} → ${v} (폰에서 '새 앱 받기')`); }
}
function loopNew() { checkNew().finally(() => setTimeout(loopNew, 10 * 60e3)); }

// ── 잔고 대조 (5분 · 켜짐에서만 · 절대 매매 안 함)
async function auditOnce() {
  if (!ctl.shouldTrade() || !pageAlive() || busy) return;
  const r = await bridge.audit().catch(() => null);
  if (!r || r.ok === false) return;
  const diffs = Array.isArray(r.diffs) ? r.diffs : auditCompare(r);
  const now = Date.now();
  for (const [m, t] of resolved) if (now - t > 15 * 60e3) resolved.delete(m);
  const before = [...audits.hold].sort().join();
  const tell = audits.feed(diffs, { resolved: [...resolved.keys()] });
  for (const d of tell) {
    const x = auditText(d);
    alert(x, 'audit-' + d.m, 0);
    hub.push('alert', { k: 'audit', x, m: d.m });
  }
  const after = [...audits.hold].sort();
  if (after.join() !== before) await bridge.cmd('auditHold', { ms: after }).catch(() => null);
}
function loopAudit() { if (!stopping) auditOnce().catch(e => log('대조 오류: ' + short(e))).finally(() => setTimeout(loopAudit, AUDIT.everyMs)); }

// ── 메모리 (systemd cgroup · 없으면 이 서버 전체)
function memInfo() {
  const total = Math.round(os.totalmem() / 1048576);
  try {
    const cg = readFileSync('/proc/self/cgroup', 'utf8').split('\n').find(l => l.startsWith('0::'));
    if (cg) {
      const dir = path.join('/sys/fs/cgroup', cg.slice(3).trim()), rd = f => { try { return readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
      const cur = rd('memory.current'), n = +cur;
      if (n > 0) return { rss: cgUsedMB(cur, rd('memory.stat')) ?? Math.round(n / 1048576), raw: Math.round(n / 1048576), total, limit: cgLimitMB(rd('memory.high'), rd('memory.max')) }; // 한도(MemoryHigh)에 대해 잼 · 🚑 v228.147 파일 캐시는 뺌
    }
  } catch { /* cgroup v1 등 */ }
  return { rss: Math.round((os.totalmem() - os.freemem()) / 1048576), total };
}
const kstHour = (t = Date.now()) => new Date(t + 9 * 3600e3).getUTCHours();
let recycleHeldSaid = 0;
async function recycleOnce() {
  if (busy || stopping || !pageAlive() || ctl.m.phase !== 'idle') return;
  const mem = memInfo();
  { const s0 = loadState(); if (+s0.recycleBefore > 0 && !(+s0.recycleAfter > 0) && Date.now() - (+s0.recycleAt || 0) >= 3 * 60e3 && mem.rss > 0) saveState({ recycleAfter: mem.rss }); } // 🚑 v228.147 정리 뒤 메모리 (줄었나)
  const st = await bridge.status().catch(() => null);
  if (!st) return;
  beatSeen = beatOf(st);
  const pos = Array.isArray(st.positions) ? st.positions : [];
  const flat = !pos.length && !(+st.intents > 0);
  const idle = await bridge.idle();
  const dist = pos.length ? Math.min(...pos.map(p => (+p.px > 0 && +p.stop > 0 ? ((+p.px - +p.stop) / +p.px) * 100 : 0))) : null;
  const rs = loadState(), last = +rs.recycleAt || T0;
  const lastDrop = +rs.recycleBefore > 0 && +rs.recycleAfter > 0 ? (rs.recycleBefore - rs.recycleAfter) / rs.recycleBefore : null; // 🚑 v228.147 지난 정리가 줄인 몫
  const d = decideRecycle({ rssMB: mem.rss, totalMB: mem.total, limitMB: mem.limit || null, upMs: Date.now() - T0, sinceRecycleMs: Date.now() - last, lastGoMs: +rs.recycleAt > 0 ? Date.now() - rs.recycleAt : null, lastDrop, kstHour: kstHour(), flat, idle, meeting: false, minStopDistPct: dist, intents: +st.intents || 0 });
  if (d.want && Date.now() - (recycleHeldSaid || 0) > 60 * 60e3) { recycleHeldSaid = Date.now(); log(`크롬 메모리 정리 쉼 (${d.want} · ${Math.round(d.pct)}% · ${d.why === 'cool' ? '지난 정리 뒤 얼마 안 됨' : '지난 정리가 메모리를 못 줄임'})`); }
  if (d.warn) { alert(`크롬 메모리가 많아요 (${Math.round(d.pct)}%) · 손절이 가까운 보유가 있어 정리를 미뤄요`, 'mem', 60 * 60e3); hub.push('alert', { k: 'mem', x: '크롬 메모리 많음 · 정리 미룸' }); }
  if (!d.go) return;
  log(`크롬 메모리 정리 (${d.why} · ${Math.round(d.pct)}%)`);
  if (pos.length) alert(`크롬 메모리 정리 (보유 ${pos.length}개 · 약 20초)`, 'recycle', 0);
  const ok = await exclusive(() => drainAndOpen('메모리 정리', false));
  if (ok) saveState({ recycleAt: Date.now(), recycleBefore: mem.rss, recycleAfter: 0 });
}
function loopRecycle() { if (!stopping) recycleOnce().catch(e => log('정리 오류: ' + short(e))).finally(() => setTimeout(loopRecycle, 5 * 60e3)); }

// ── 보안 업데이트 뒤 재시작 필요 (1시간마다 · 알림은 하루 한 번)
function rebootOnce() {
  const r = existsSync(REBOOT_FILE);
  if (r && !reboot) hub.push('alert', { k: 'reboot', x: '서버 보안 업데이트 뒤 재시작이 필요해요' });
  reboot = r;
  if (r) alert("서버 보안 업데이트 뒤 재시작이 필요해요 · 서버 보유가 0 일 때: sudo pt-srv-stop --reboot (빨리 하려면 폰에서 '새 매수 멈춤' 을 누르고 기다림 · 서버 모드는 켜진 채 · 폰 서버 모드 끄기는 보유를 전부 팔아요)", 'reboot', 24 * 3600e3);
}
function loopReboot() { if (!stopping) { try { rebootOnce(); } catch { /* 그대로 */ } setTimeout(loopReboot, 3600e3); } }

// ── 🆘 폰 매도 기록 합치기 (10초)
//  🔧 v228 2회차: 판 것은 ModeCtl 이 sos-pending.json 에 남기고 extsell 이 ok 일 때만 지움 (서버 앱이 꺼져 있던 동안 판 것도 다시 켜지면 맞춤)
function onPhone(j) {
  const m = j.ord?.m || '';
  hub.push('sos', { m, side: j.mth === 'DELETE' ? 'del' : j.side || j.ord?.s || '', at: j.at });
  if (j.mth === 'POST' && m) resolved.set(m, Date.now());
}
async function phoneLogOnce() {
  ctl.mergePhoneLog();
  if (ctl.shouldTrade() && pageAlive() && !busy && !opening) {
    await syncSosHold(); // 🔧 z5회차: 새 🆘 기록 → 맞추기 전에 먼저 그 코인 매도 멈춤
    await ctl.applySos(); // 페이지를 여는 중(되살리기 전)엔 안 함
    await syncSosHold();
  }
}
function loopPhoneLog() { if (!stopping) phoneLogOnce().catch(e => log('폰 기록 오류: ' + short(e))).finally(() => setTimeout(loopPhoneLog, 10e3)); }

// ── 서버 모드 점검 (1초) · 사본 (1분)
function loopMode() {
  if (stopping) return;
  const vf = ctl.needVerify && pageAlive() && !busy && !ctl.qBusy ? ctl.reverify().catch(e => log('끄기 다시 확인 실패: ' + short(e))) : null; // 끄기 확정 직후 꺼졌던 것: 빗썸으로 확인될 때까지
  Promise.resolve(vf).then(() => ctl.tick()).catch(e => log('모드 점검 오류: ' + short(e))).finally(() => setTimeout(loopMode, 1e3));
}
function loopDurable() { if (!stopping) durable().catch(() => {}).finally(() => setTimeout(loopDurable, 60e3)); }

function serve(token) {
  const srv = http.createServer(async (req, res) => {
    let body = '';
    try {
      if (req.method === 'POST') body = await readBody(req);
    } catch (e) {
      res.writeHead(e.code === 413 ? 413 : 400, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, why: 'toolarge', msg: e.code === 413 ? '너무 큼' : '읽기 실패' }));
    }
    const r = await handle({ method: req.method, path: req.url, body, headers: req.headers }, {
      bridge, mode: ctl, hub, cids, mirror, up: () => Math.round((Date.now() - T0) / 1e3), reload, update, keys, hold,
      newVer: () => (newV && loadedV && newV !== loadedV ? newV : ''), values: masks, token, tg: () => !!tg, hasKeys: () => hasKeys, toss: () => !!tossKeys,
      proto: () => proto, pageUp: pageAlive,
      extra: () => ({ audit: audits.last, reboot, mem: memInfo(), stream: hub.stats(), ...(appFail ? { appFail, appFailWhy } : {}), ...(secretsErr ? { keysErr: secretsErr } : {}), ...(tg && tgFail ? { tgFail: { ago: Math.round((Date.now() - tgFail.at) / 1e3), why: tgFail.why } } : {}),
        // 🔧 리허설 4회차: pt-srv-stop·설치가 막아 둔 새 매수 멈춤이 남은 시간 (끊긴 설치 뒤 pt-srv-status 가 까닭·풀리는 때를 보여 줌)
        ...(holdT && holdEnd > Date.now() ? { holdLeft: Math.ceil((holdEnd - Date.now()) / 1e3) } : {}) }),
      ackAudit: m => audits.ack(m),
      recPrep, // 🧾 v228.x 잃은 기록 찾기 전에 서버 디스크 보관본을 앱에
      tossCheck, // 🔑 v228.174 카드 '토스 확인' (조회만)
    });
    if (r.stream) { await hub.attach(req, res, r.stream); return; }
    res.writeHead(r.code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(r.json));
  });
  srv.requestTimeout = 0; // 스트림은 오래 열려 있음 (보통 요청은 앱 쪽 시간 제한으로)
  srv.headersTimeout = 30e3;
  srv.keepAliveTimeout = 65e3;
  srv.listen(PORT, '127.0.0.1', () => log(`제어 API 127.0.0.1:${PORT}`));
  return srv;
}

// 크롬 켜기 · 꺼지면 이 프로그램 안에서 다시 켬 (점점 늦게 10초 → 최대 10분 · 3번째부터 텔레그램)
async function launch() {
  if (stopping || ctx) return;
  try {
    ctx = await chromium.launchPersistentContext(PROFILE, {
      headless: true,
      handleSIGTERM: false, handleSIGINT: false, handleSIGHUP: false,
      viewport: { width: 420, height: 900 },
      args: ['--disable-gpu', '--disable-dev-shm-usage', '--disable-extensions', '--mute-audio', '--disable-crash-reporter', '--disable-breakpad', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...CHROME_TEST_ARGS],
    });
  } catch (e) {
    const n = (+loadState().launchFails || 0) + 1; saveState({ launchFails: n });
    log('크롬 시작 실패: ' + short(e));
    if (n >= 3) await alert(`크롬이 안 켜져요 (${n}번째). 설치 스크립트를 다시 돌려 주세요.`);
    setTimeout(launch, Math.min(600e3, 10e3 * 2 ** Math.min(6, n - 1)));
    return;
  }
  saveState({ launchFails: 0 });
  const c = ctx;
  await c.addInitScript(() => { try { localStorage.setItem('pt.srvHost', '1'); localStorage.setItem('pt.o3d', 'off'); } catch {} });
  // 페이지 → runner 실시간 글 (goto 전에) · runner 가 번호를 붙임
  await c.exposeFunction('__ptEmit', s => { try { hub.ingest(String(s).slice(0, 64 * 1024)); } catch { /* 그대로 */ } }).catch(e => log('__ptEmit 실패: ' + short(e)));
  // 🔧 v228 z5회차: 앱이 보유·주문 기록을 바꿀 때마다 바로 사본에 (fsync) · 앱은 매수 주문을 이게 끝난 뒤에 보냄 (크롬은 localStorage 를 늦게 써서 갑자기 죽으면 잃음)
  await c.exposeFunction('__ptDurable', raw => durableState(raw)).catch(e => log('__ptDurable 실패: ' + short(e)));
  // 🔑 v228.174 서버 앱만 쓰는 토스 길 (폰·다른 곳엔 없음) · 키·토큰은 안 넘어감 · 답은 가린 글
  //  🔒 검토: exposeBinding 으로 부른 곳을 확인 → 앱 주소(APP_URL 과 같은 출처)의 맨 위 화면만 · 다른 사이트·끼워 넣은 창(iframe)은 거절
  await c.exposeBinding('__ptToss', (src, op, raw) => (tossCaller(src) ? tossOp(op, raw).catch(e => JSON.stringify({ ok: false, why: redactAll(short(e)).slice(0, 80) })) : Promise.resolve(JSON.stringify({ ok: false, why: '앱 화면이 아님' })))).catch(e => log('__ptToss 실패: ' + short(e)));
  // 🐍 v228.189 파이썬봇 상태 쪽지 (읽기만 · 개수·시각 · 앱 화면만)
  await c.exposeBinding('__ptBot', src => (tossCaller(src) ? botRead(BOT_FILE) : '')).catch(e => log('__ptBot 실패: ' + short(e)));
  c.on('close', onClose);
  await exclusive(() => openPage('시작'));
}
function onClose() {
  if (stopping) return;
  log('브라우저 꺼짐 → 다시 켬 (서버 모드는 그대로)');
  ctx = null; page = null;
  const n = (+loadState().launchFails || 0) + 1; saveState({ launchFails: n });
  setTimeout(launch, Math.min(600e3, 3e3 * 2 ** Math.min(7, n - 1)));
}

async function main() {
  readSecrets(); // 처음 켤 때 나오는 앱 오류 글에도 키가 안 섞이게 먼저 읽음
  const token = readToken();
  if (!token) { log('토큰 파일 없음: 설치 스크립트를 다시 돌려 주세요 (그동안 모든 요청을 거절)'); alert('서버 토큰 파일이 없어요 · 설치 스크립트를 다시 돌려 주세요', 'token'); }
  if (!readFenceTok()) log('펜스 표 파일 없음 (서버 모드에서 서버 주문이 막혀요) · 설치 스크립트를 다시 돌려 주세요');
  mirror.load();
  { const k = keepLoad(LIB, mirror); if (k.n) { stockKept = true; log(`📒 다시 깔기 전 주식팀 장부 ${k.n}개를 이어받음`); } else if (k.err) { log('📒 주식팀 장부를 못 이어받음: ' + k.err); alert('다시 깔기 전 주식팀 장부를 못 이어받았어요 (파일은 남아 있음) · 주식 실전을 켜지 말고 알려 주세요', 'stock-keep', 0); } } // v228.191
  cids.load();
  ctl.boot();
  log(`서버 모드 ${ctl.flagOn() ? '켜짐' : '꺼짐'} · ${ctl.m.sid || '-'} · 스트림 ${hub.boot}`);
  const srv = serve(token);
  setTimeout(loopMode, 1e3);
  setTimeout(loopWatch, WATCH.everyMs);
  setTimeout(loopNew, 60e3);
  setTimeout(loopAudit, 60e3);
  setTimeout(loopRecycle, 10 * 60e3);
  setTimeout(loopReboot, 30e3);
  setTimeout(loopPhoneLog, 5e3);
  setTimeout(loopDurable, 60e3);
  await launch();
  // 끌 때: 스트림에 bye → (켜짐) 새 매수 막고 주문 끝나길 12초까지 → 사본 → 알림 → 크롬을 차분히 닫음 (비트는 그대로 → 다시 켜지면 이어서)
  const stop = async () => {
    if (stopping) return; stopping = true;
    log('끄는 중');
    hub.close('stop');
    if (ctl.shouldTrade() && pageAlive()) {
      await Promise.race([bridge.drain(12e3), wait(13e3)]).catch(() => {});
      // 🔧 v228 3회차: 보유 수는 주문이 끝난 뒤에 셈 (기다리는 사이 사진 코인도 알림에 · 모르면 '?')
      const pos = await Promise.race([bridge.status().then(st => (Array.isArray(st?.positions) ? st.positions.length : '?'), () => '?'), wait(2e3).then(() => '?')]);
      const a = alert(pos === 0 ? '서버가 꺼져요 · 보유 0개 · 다시 켜지면 이어서 해요'
        : `⚠ 서버가 꺼져요 · 보유 ${pos}개 · 다시 켜질 때까지 손절·목표를 아무도 안 봐요 (sudo systemctl start pt-srv · 폰은 🆘 매도만)`, 'stop', 0).catch(() => {});
      await Promise.race([durable(), wait(4e3)]).catch(() => {});
      await Promise.race([a, wait(1e3)]);
    } else if (pageAlive()) await Promise.race([bridge.drain(5e3), wait(6e3)]).catch(() => {});
    await Promise.race([chain, wait(3e3)]);
    if (ctx) {
      ctx.off('close', onClose);
      await Promise.race([ctx.close().catch(() => {}), wait(8e3)]);
    }
    srv.close();
    process.exit(0);
  };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}

main().catch(e => { log('시작 실패: ' + short(e)); process.exit(1); });
