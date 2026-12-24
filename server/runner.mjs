#!/usr/bin/env node
// ☁️ 픽셀 트레이딩 24시간 매매 서버
// pt-srv-ver: srv-4  (runner.mjs · lib.mjs · lease.mjs · mirror.mjs · synccore.mjs · package.json 이 같아야 설치됨)
//  라이트세일 서버에서 앱(GitHub Pages)을 화면 없는 크롬으로 켜 두고 24시간 근무시킴.
//  폰은 /srv 로 상태를 보고 명령만 보냄. 키는 /etc/pt-srv/secrets.json (600) 에서만 읽고 절대 출력하지 않음.
//  🔁 v227 이어 매매: 임대(lease.json) · 펜스(/fence + 표시 파일) · 동기화 거울(mirror) 은 크롬과 상관없이 늘 켜져 있음 (serve 먼저)
import { chromium } from 'playwright';
import http from 'node:http';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { makeBridge, handle, readBody, decideWatch, decideUpdate, parseSwVersion, secretValues, maskValues, redactValues, leaseFresh, leaseHold, tradingLive, stripSecrets, WATCH, PORT } from './lib.mjs';
import { LeaseCtl } from './lease.mjs';
import { Mirror } from './mirror.mjs';

const APP_URL = process.env.APP_URL || 'https://swryu06.github.io/Pixel-trading/app/';
const PROFILE = process.env.PT_PROFILE || '/var/lib/pt-srv/profile';
const SECRETS = process.env.PT_SECRETS || '/etc/pt-srv/secrets.json';
const TOKEN_FILE = process.env.PT_TOKEN || '/etc/pt-srv/srv-token';
const STATE = path.join(path.dirname(PROFILE), 'runner.json'); // 폰 실전 알림 시각 · 크롬 실패 횟수 (키 없음)
const RELAY_IP_FILE = '/var/lib/pt-relay/ip';
const SW_URL = new URL('sw.js', APP_URL).href;
const LIB = path.dirname(PROFILE); // /var/lib/pt-srv (lease.json · fence.jsonl · mirror)
const FENCE_DIR = process.env.PT_FENCE_DIR || '/var/lib/pt-fence'; // 표시 파일 (Caddy 가 runner 꺼졌을 때 봄)
const FLAG = path.join(process.env.PT_FLAG_DIR || '/etc/pt-relay', 'fence-on'); // 있으면 펜스 켜짐 (srv-install 이 만듦)
const FB_LOG = process.env.PT_FB_LOG || '/var/lib/pt-relay/fence-log/fallback.log'; // Caddy 예비 기록 (runner 가 꺼졌을 때 통과한 주문 · 읽기만)
const T0 = Date.now();

let ctx = null, page = null;
let loadedAt = 0, loadedV = '', newV = '', crashed = false, busy = false;
let fails = 0, noapps = 0, relayIP = '', stopping = false;
let opening = false; // 🔁 v227 반복 검사 7: 앱 화면을 여는 중 (그동안 서버 앱은 죽은 것으로 셈)
let values = []; // 키 값 (로그에서 지우는 데만 씀)
let masks = []; // 🔁 v227 반복 검사: 거울·상태에서 가릴 진짜 키만 (채팅 번호·서버 주소 빼고)
let tg = null; // 텔레그램 (서버 알림용, 키 파일에서)
let hasKeys = false; // 빗썸 키가 있나 (값은 안 남김)

const log = s => console.log(redactValues(s, values).slice(0, 300));
const short = e => String(e?.message || e).split('\n')[0];

// ── 작은 상태 파일 (키 없음)
function loadState() { try { const o = JSON.parse(readFileSync(STATE, 'utf8')); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
function saveState(patch) { try { const o = { ...loadState(), ...patch }; writeFileSync(STATE + '.tmp', JSON.stringify(o)); renameSync(STATE + '.tmp', STATE); } catch { /* 디스크 문제면 그냥 */ } }
let leaseAt = +loadState().leaseAt || 0;

function readIP() { try { const ip = readFileSync(RELAY_IP_FILE, 'utf8').trim(); return /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : ''; } catch { return ''; } }
function readToken() { try { const t = readFileSync(TOKEN_FILE, 'utf8').trim(); return t.length >= 16 ? t : ''; } catch { return ''; } }

function readSecrets() {
  // 🧰 키 파일이 없어도 서버 주소(relayIP)는 앱에 줌 · 키 표시는 지움 (파일을 지웠으면 키 없음)
  const noKeys = () => { values = []; masks = []; hasKeys = false; tg = null; const ip = readIP(); return ip ? { relayIP: ip } : {}; };
  try {
    const o = JSON.parse(readFileSync(SECRETS, 'utf8'));
    if (!o || typeof o !== 'object') return noKeys();
    const ip = readIP(); if (ip) o.relayIP = ip;
    values = secretValues(o);
    masks = maskValues(o);
    hasKeys = !!(o.bithumbKey && o.bithumbSecret);
    tg = o.tgToken && o.tgChat ? { token: o.tgToken, chat: o.tgChat } : null;
    return o;
  } catch (e) {
    log(e.code === 'ENOENT' ? '키 파일 없음: sudo pt-keys 로 넣으세요' : '키 파일을 못 읽음 (sudo pt-keys 다시)');
    return noKeys();
  }
}

// ── 텔레그램 알림 (종류마다 30분에 한 번까지 · 🔁 v227 검사: 다른 알림에 묻히지 않게) · 토큰은 로그에 안 씀
const alertAt = new Map();
async function alert(text, kind = String(text).slice(0, 10)) {
  log('알림: ' + text);
  const gap = String(kind).startsWith('L-') ? 0 : 30 * 60e3; // 임대 알림은 LeaseCtl 이 종류마다 셈
  if (!tg || Date.now() - (alertAt.get(kind) || -Infinity) < gap) return;
  alertAt.set(kind, Date.now());
  try {
    await fetch(`https://api.telegram.org/bot${tg.token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: tg.chat, text: '☁️ 서버: ' + text }), signal: AbortSignal.timeout(10e3) });
  } catch { /* 알림 실패는 그냥 */ }
}

async function swVersion() {
  try {
    const r = await fetch(SW_URL, { cache: 'no-store', signal: AbortSignal.timeout(15e3) });
    return r.ok ? parseSwVersion(await r.text()) : '';
  } catch { return ''; }
}

const bridge = makeBridge(() => page);
const pageAlive = () => !!(page && !page.isClosed() && !crashed);

// 🔁 거울 · 임대 (크롬 없이도 돎)
const mirror = new Mirror(path.join(LIB, 'mirror'), {
  log: s => log('거울: ' + s),
  strip: o => stripSecrets(o),
  redact: s => redactValues(s, masks.flatMap(v => [v, JSON.stringify(v).slice(1, -1)])),
});
// 앱(ptSrv) 다리 · 페이지가 없으면 모두 실패 → 임대는 그대로 (가진 쪽이 계속 가짐)
const appAd = {
  ready: async () => pageAlive() && (await bridge.ready()),
  status: () => (pageAlive() ? bridge.status() : Promise.resolve(null)), // 🧰 T8 (주인 없을 때 보유가 있나) · T6 (실전인데 키 없음)
  proto: () => (pageAlive() ? bridge.proto() : Promise.resolve(0)),
  idle: () => bridge.idle(),
  status: () => (pageAlive() ? bridge.status() : Promise.resolve(null)),
  cmd: (n, a) => bridge.cmd(n, a),
  lease: a => bridge.lease(a),
  freeze: () => bridge.freeze(),
  syncTake: a => bridge.syncTake(a),
  syncAck: (a, n) => bridge.syncAck(a, n),
  syncImport: a => bridge.syncImport(a),
  takeover: a => bridge.takeover(a),
};
const ctl = new LeaseCtl({
  dir: LIB, markerDir: FENCE_DIR, journalFile: path.join(LIB, 'fence.jsonl'), flagFile: FLAG, fbLog: FB_LOG,
  mirror, app: appAd, log, alert: (t, k) => alert(t, 'L-' + (k || 'misc')), hasKeys: () => hasKeys, tg: () => !!tg,
});

// ── 페이지를 열고 닫는 일은 한 번에 하나만 (겹치면 앱이 두 개 떠서 두 번 살 수 있음)
let chain = Promise.resolve();
function exclusive(fn) {
  const p = chain.then(async () => { busy = true; try { return await fn(); } finally { busy = false; } });
  chain = p.catch(() => {});
  return p;
}

// exclusive 안에서만 부름
async function openPage(why) {
  if (stopping || !ctx) return;
  opening = true;
  try {
    // 남은 페이지는 모두 닫음 (앱은 늘 하나)
    for (const p of ctx.pages()) await p.close().catch(() => {});
    page = null;
    const p = await ctx.newPage();
    page = p;
    crashed = false; fails = 0;
    // 펜스 꺼짐(v226 처럼)일 때만: 최근 10분 안에 폰이 실전 매매 중이었으면 앱이 새 매수 멈춤으로 켜지게 · 켜짐이면 임대가 대신함
    const fenceOn = ctl.fenceOn();
    await p.addInitScript(([hold, at]) => { try { if (hold) localStorage.setItem('pt.srvLease', String(at)); else localStorage.removeItem('pt.srvLease'); } catch {} }, [!fenceOn && leaseHold(leaseAt), leaseAt]);
    p.on('crash', () => { if (page === p) { crashed = true; log('앱 화면이 죽음 → 곧 다시 켬'); } });
    p.on('pageerror', e => log('앱 오류: ' + short(e)));
    loadedV = (await swVersion()) || loadedV;
    loadedAt = Date.now();
    log(`앱 여는 중 (${why}) ${loadedV}`);
    await p.goto(APP_URL, { waitUntil: 'load', timeout: 90e3 });
    try {
      await p.waitForFunction(() => !!globalThis.ptSrv, null, { timeout: 120e3 });
    } catch { log('앱에 서버 기능이 없음 (앱 업데이트 기다림)'); return; }
    const s = readSecrets();
    relayIP = s.relayIP || '';
    if (Object.keys(s).length) { await bridge.secrets(s); log(hasKeys ? '키 넣음' : '서버 주소만 넣음 (키 없음 · sudo pt-keys)'); }
    log('앱 켜짐');
    // 🔁 임대 알려 주기 (서버가 가진 쪽이면 번호를 올려 예전 페이지를 막고 넘겨받음 · 아니면 보기만)
    const how = await ctl.pageOpened();
    if (how === 'old') log('앱이 이어 매매를 몰라요 (앱 업데이트 기다림 · 펜스가 켜져 있으면 서버 주문은 막힘)');
  } catch (e) {
    log('앱 열기 실패: ' + short(e));
  } finally { opening = false; }
}

// 다시 열기: 먼저 새 매수·회의를 막고 주문이 끝나길 기다림 (force 면 기다려도 안 끝나면 그냥)
async function drainAndOpen(why, force) {
  const alive = page && !page.isClosed() && !crashed && (await bridge.ready());
  if (alive) {
    const idle = await bridge.drain(force ? 60e3 : 90e3);
    if (!idle && !force) { await bridge.undrain(); return false; }
  }
  await openPage(why);
  return true;
}

async function reload(force) {
  if (busy) return '이미 다시 여는 중';
  if (ctl.lease.phase !== 'held') return '폰으로 넘겨주는 중이라 나중에';
  const ok = await exclusive(() => drainAndOpen(force ? '강제' : '명령', force));
  return ok ? '다시 켬' : '주문·회의 중이라 나중에';
}

async function update() {
  if (busy) return '이미 다시 여는 중';
  if (ctl.lease.phase !== 'held') return '폰으로 넘겨주는 중이라 나중에';
  const v = await swVersion();
  if (v) newV = v;
  if (!decideUpdate({ curV: loadedV, newV }).reload) return '이미 새 앱이에요';
  const ok = await exclusive(() => drainAndOpen('업데이트', false));
  return ok ? `새 앱으로 (${newV})` : '주문·회의 중이라 나중에';
}

// 키 파일 다시 읽기 (pt-keys 가 부름) · 바뀐 게 없으면 앱이 엔진을 건드리지 않음
async function keys() {
  const s = readSecrets();
  if (!hasKeys) return '키 파일 없음';
  if (busy || !page || page.isClosed() || !(await bridge.ready())) return '앱이 켜지면 넣어요';
  return (await bridge.secrets(s).then(() => true, () => false)) ? '키 다시 읽음' : '앱이 답 없음';
}

// 폰이 실전 매매 중이라는 알림 (30초마다) · 서버가 실전으로 사는 중이면 서버 새 매수를 멈춤
async function lease(on) {
  if (!on) { leaseAt = 0; saveState({ leaseAt }); return { ok: true, msg: '폰 실전 끝' }; }
  const was = leaseFresh(leaseAt);
  leaseAt = Date.now(); saveState({ leaseAt });
  const st = busy ? null : await bridge.status().catch(() => null);
  if (tradingLive(st)) {
    await bridge.cmd('pause').catch(() => null);
    log('📱 폰이 실전 매매 중 → 서버 새 매수 멈춤 (보유 감시는 계속)');
    return { ok: true, msg: '서버 새 매수 멈춤' };
  }
  if (!was) log('📱 폰이 실전 매매 중 (서버는 새로 사지 않음)');
  return { ok: true, msg: '알겠어요' };
}

// ── 30초마다 (겹치지 않게: 끝난 뒤에 다음 번 예약)
async function watch() {
  try {
    if (busy || stopping || !ctx) return;
    // 넘겨주는 중에는 다시 열지 않음 (주문을 기다리는 중)
    if (ctl.lease.phase !== 'held' || ctl.qBusy) return;
    // 서버 IP 가 바뀌면 앱에도 새 주소
    const ip = readIP();
    if (ip && relayIP && ip !== relayIP && page && !page.isClosed()) {
      try { await bridge.secrets({ relayIP: ip }); relayIP = ip; log('서버 IP 바뀜 → 앱에 새 주소'); alert('서버 IP 가 바뀌었어요. 빗썸 허용 IP 도 새 IP 로 바꾸세요.'); } catch { /* 다음에 */ }
    }
    if (!page || page.isClosed()) { await exclusive(() => openPage('닫힘')); return; }
    const ready = crashed ? false : await bridge.ready();
    const st = ready ? await bridge.status().catch(() => null) : null;
    fails = st ? 0 : fails + 1;
    if (st) noapps = 0;
    const idle = st ? await bridge.idle() : false;
    const d = decideWatch({ now: Date.now(), loadedAt, beatAt: st?.beatAt, running: !!st?.running, ready: !!st, idle, crashed, fails, noapps });
    if (d.reload) {
      if (d.why === 'noapp') { noapps++; if (noapps >= 3) alert(`앱이 계속 안 켜져요 (${noapps}번째). sudo pt-srv-status 로 보세요.`); }
      log(`감시: 다시 켬 (${d.why})`);
      // 죽은 화면은 바로 · 그 밖은 새 매수 막고 주문 끝나길 기다린 뒤 (stale-force·noapp 는 못 기다리면 그냥)
      await exclusive(() => (d.why === 'crash' ? openPage(d.why) : drainAndOpen(d.why, d.why !== 'stale')));
    } else if (d.why === 'stale-busy') log('감시: 틱 멈춤, 주문 끝나길 기다림');
  } catch (e) { log('감시 오류: ' + short(e)); }
}
function loopWatch() { if (!stopping) watch().finally(() => setTimeout(loopWatch, WATCH.everyMs)); }

// 새 앱이 나왔는지 10분마다 보기만 함 (바꾸는 건 폰에서 '새 앱 받기' 를 눌렀을 때만)
async function checkNew() {
  const v = await swVersion();
  if (v && v !== newV) { newV = v; if (loadedV && v !== loadedV) log(`새 앱 있음 ${loadedV} → ${v} (폰에서 '새 앱 받기')`); }
}
function loopNew() { checkNew().finally(() => setTimeout(loopNew, 10 * 60e3)); }

function serve(token) {
  const srv = http.createServer(async (req, res) => {
    let body = '';
    try {
      if (req.method === 'POST') body = await readBody(req);
    } catch (e) {
      res.writeHead(e.code === 413 ? 413 : 400, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, msg: e.code === 413 ? '너무 큼' : '읽기 실패' }));
    }
    const r = await handle({ method: req.method, path: req.url, body, headers: req.headers }, {
      bridge, up: () => Math.round((Date.now() - T0) / 1e3), reload, update, keys, lease, leaseAt: () => leaseAt, ctl,
      newVer: () => (newV && loadedV && newV !== loadedV ? newV : ''), values: masks, token, tg: () => !!tg,
    });
    res.writeHead(r.code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(r.json));
  });
  srv.requestTimeout = 150e3;
  srv.listen(PORT, '127.0.0.1', () => log(`제어 API 127.0.0.1:${PORT}`));
  return srv;
}

// 🔁 임대 점검 (1초마다 · 겹치지 않게) · 크롬을 다시 여는 중에는 건너뜀
function loopLease() {
  if (stopping) return;
  (busy ? Promise.resolve(ctl.skipTick({ down: opening || crashed || !page || page.isClosed() })) : ctl.tick()).catch(e => log('임대 점검 오류: ' + short(e))).finally(() => setTimeout(loopLease, 1e3));
}

// 크롬 켜기 · 꺼지면 이 프로그램 안에서 다시 켬 (점점 늦게 10초 → 최대 10분 · 3번째부터 텔레그램) · 제어 API·펜스는 그동안에도 답함
async function launch() {
  if (stopping || ctx) return;
  try {
    ctx = await chromium.launchPersistentContext(PROFILE, {
      headless: true,
      // 끄기 신호는 이 프로그램이 받아서 주문을 기다린 뒤 크롬을 닫음 (Playwright 가 먼저 닫지 않게)
      handleSIGTERM: false, handleSIGINT: false, handleSIGHUP: false,
      viewport: { width: 420, height: 900 },
      args: ['--disable-gpu', '--disable-dev-shm-usage', '--disable-extensions', '--mute-audio', '--disable-crash-reporter', '--disable-breakpad', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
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
  c.on('close', onClose);
  await exclusive(() => openPage('시작'));
}
function onClose() {
  if (stopping) return;
  log('브라우저 꺼짐 → 다시 켬 (임대·펜스는 그대로)');
  ctx = null; page = null;
  const n = (+loadState().launchFails || 0) + 1; saveState({ launchFails: n });
  setTimeout(launch, Math.min(600e3, 3e3 * 2 ** Math.min(7, n - 1)));
}

async function main() {
  readSecrets(); // 처음 켤 때 나오는 앱 오류 글에도 키가 안 섞이게 먼저 읽음
  const token = readToken();
  if (!token) { log('토큰 파일 없음: 설치 스크립트를 다시 돌려 주세요 (그동안 모든 요청을 거절 · 펜스는 주문을 막음)'); alert('서버 토큰 파일이 없어요 · 설치 스크립트를 다시 돌려 주세요', 'token'); }
  // 🔁 거울·임대를 먼저 (크롬보다) · 표시 파일을 다시 쓴 뒤에야 듣기 시작
  mirror.load();
  ctl.boot();
  log(`임대: ${ctl.lease.holder} · 번호 ${ctl.lease.epoch} · 펜스 ${ctl.fenceOn() ? '켜짐' : '꺼짐'} · 거울 rev ${mirror.head}`);
  const srv = serve(token);
  setTimeout(loopLease, 1e3);
  setTimeout(loopWatch, WATCH.everyMs);
  setTimeout(loopNew, 60e3);
  await launch();
  // 끌 때: 크롬을 차분히 닫아야 앱 저장소(주문 기록)가 디스크에 써짐
  //  주문·회의 중이면 새 매수를 막고 12초까지 기다림 (systemd 는 40초 기다려 줌) · 임대는 그대로 (다시 켜지면 T7)
  //  🔁 서버가 가진 쪽이면: 주문 끝 → 마지막 기록을 거울에 → 알림 (꺼져 있는 동안은 손절이 안 나감)
  //  펜스(/fence)는 크롬을 닫을 때까지 계속 답함 (주문이 펜스 기록에 남게 · 넘겨주기 요청은 거절)
  const stop = async () => {
    if (stopping) return; stopping = true;
    log('끄는 중');
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    if (ctl.fenceOn() && ctl.lease.holder === 'server') {
      const pos = await Promise.race([bridge.status().then(st => (st?.positions || []).length, () => 0), wait(2e3).then(() => 0)]);
      const warn = `서버가 매매를 가진 채 꺼져요${pos ? ` (보유 ${pos}개)` : ''}. 다시 켜질 때까지 손절이 안 나가요. 오래 끌 거면 켠 뒤 폰에서 넘겨받고 끄세요.`;
      const a = alert(warn).catch(() => {});
      await Promise.race([ctl.shutdown({ waitMs: 12e3 }), wait(18e3)]).catch(() => {});
      await Promise.race([a, wait(1e3)]);
    } else {
      ctl.stopping = true;
      if (pageAlive()) await Promise.race([bridge.drain(12e3), wait(13e3)]).catch(() => {});
    }
    await Promise.race([chain, wait(3e3)]); // 다시 여는 중이면 잠깐 기다림
    if (ctx) {
      ctx.off('close', onClose); // 이 처리만 뺌 (모두 지우면 Playwright 자신의 닫힘 대기까지 지워져 close() 가 멈춤)
      await Promise.race([ctx.close().catch(() => {}), wait(8e3)]);
    }
    srv.close();
    process.exit(0);
  };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}

main().catch(e => { log('시작 실패: ' + short(e)); process.exit(1); });
