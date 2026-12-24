#!/usr/bin/env node
// ☁️ 픽셀 트레이딩 24시간 매매 서버
//  라이트세일 서버에서 앱(GitHub Pages)을 화면 없는 크롬으로 켜 두고 24시간 근무시킴.
//  폰은 /srv 로 상태를 보고 명령만 보냄. 키는 /etc/pt-srv/secrets.json (600) 에서만 읽고 절대 출력하지 않음.
import { chromium } from 'playwright';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { makeBridge, handle, readBody, decideWatch, decideUpdate, parseSwVersion, secretValues, redactValues, PORT } from './lib.mjs';

const APP_URL = process.env.APP_URL || 'https://swryu06.github.io/Pixel-trading/app/';
const PROFILE = process.env.PT_PROFILE || '/var/lib/pt-srv/profile';
const SECRETS = process.env.PT_SECRETS || '/etc/pt-srv/secrets.json';
const RELAY_IP_FILE = '/var/lib/pt-relay/ip';
const SW_URL = new URL('sw.js', APP_URL).href;
const T0 = Date.now();

let ctx = null, page = null;
let loadedAt = 0, lastReloadAt = 0, loadedV = '', crashed = false, busy = false;
let values = []; // 키 값 (로그에서 지우는 데만 씀)

const log = s => console.log(redactValues(s, values).slice(0, 300));

function readSecrets() {
  try {
    const o = JSON.parse(readFileSync(SECRETS, 'utf8'));
    if (!o || typeof o !== 'object') return {};
    try { const ip = readFileSync(RELAY_IP_FILE, 'utf8').trim(); if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) o.relayIP = ip; } catch {}
    values = secretValues(o);
    return o;
  } catch (e) {
    log(e.code === 'ENOENT' ? '키 파일 없음: sudo pt-keys 로 넣으세요' : '키 파일을 못 읽음 (sudo pt-keys 다시)');
    return {};
  }
}

async function swVersion() {
  try {
    const r = await fetch(SW_URL, { cache: 'no-store', signal: AbortSignal.timeout(15e3) });
    return r.ok ? parseSwVersion(await r.text()) : '';
  } catch { return ''; }
}

const bridge = makeBridge(() => page);

async function openPage(why) {
  busy = true;
  try {
    if (page && !page.isClosed()) await page.close().catch(() => {});
    page = await ctx.newPage();
    crashed = false;
    page.on('crash', () => { crashed = true; log('앱 화면이 죽음 → 곧 다시 켬'); });
    page.on('pageerror', e => log('앱 오류: ' + String(e?.message || e).split('\n')[0]));
    loadedV = (await swVersion()) || loadedV;
    loadedAt = lastReloadAt = Date.now();
    log(`앱 여는 중 (${why}) ${loadedV}`);
    await page.goto(APP_URL, { waitUntil: 'load', timeout: 90e3 });
    try {
      await page.waitForFunction(() => !!globalThis.ptSrv, null, { timeout: 120e3 });
    } catch { log('앱에 서버 기능이 없음 (앱 업데이트 기다림)'); return; }
    const s = readSecrets();
    if (Object.keys(s).length) { await bridge.secrets(s); log('키 넣음'); }
    log('앱 켜짐');
  } catch (e) {
    log('앱 열기 실패: ' + String(e?.message || e).split('\n')[0]);
  } finally { busy = false; }
}

async function reload(force) {
  if (busy) return '이미 다시 여는 중';
  if (!force && page && !crashed && (await bridge.ready()) && !(await bridge.idle())) return '주문·회의 중이라 나중에';
  await openPage(force ? '강제' : '명령');
  return '다시 켬';
}

async function watch() {
  if (busy) return;
  try {
    if (!page || page.isClosed()) { await openPage('닫힘'); return; }
    const ready = crashed ? false : await bridge.ready();
    let st = null;
    if (ready) st = await bridge.status().catch(() => null);
    const idle = ready ? await bridge.idle() : false;
    const d = decideWatch({ now: Date.now(), loadedAt, beatAt: st?.beatAt, running: !!st?.running, ready: !!st, idle, crashed });
    if (d.reload) { log(`감시: 다시 켬 (${d.why})`); await openPage(d.why); }
    else if (d.why === 'stale-busy') log('감시: 틱 멈춤, 주문 끝나길 기다림');
  } catch (e) { log('감시 오류: ' + String(e?.message || e).split('\n')[0]); }
}

async function update() {
  if (busy || !page || page.isClosed()) return;
  const newV = await swVersion();
  if (!newV) return;
  if (!loadedV) { loadedV = newV; return; }
  const d = decideUpdate({ now: Date.now(), curV: loadedV, newV, idle: await bridge.idle(), lastReloadAt });
  if (d.reload) { log(`새 앱 ${loadedV} → ${newV}`); await openPage('업데이트'); }
}

function serve() {
  const srv = http.createServer(async (req, res) => {
    let body = '';
    try {
      if (req.method === 'POST') body = await readBody(req);
    } catch (e) {
      res.writeHead(e.code === 413 ? 413 : 400, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, msg: e.code === 413 ? '너무 큼' : '읽기 실패' }));
    }
    const r = await handle({ method: req.method, path: req.url, body }, { bridge, up: () => Math.round((Date.now() - T0) / 1e3), reload, values });
    res.writeHead(r.code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(r.json));
  });
  srv.requestTimeout = 60e3;
  srv.listen(PORT, '127.0.0.1', () => log(`제어 API 127.0.0.1:${PORT}`));
  return srv;
}

async function main() {
  ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    viewport: { width: 420, height: 900 },
    args: ['--disable-gpu', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=384', '--disable-extensions', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('pt.srvHost', '1'); localStorage.setItem('pt.o3d', 'off'); } catch {} });
  ctx.on('close', () => { log('브라우저 꺼짐 → 서비스 다시 시작'); process.exit(1); });
  for (const p of ctx.pages()) await p.close().catch(() => {});
  const srv = serve();
  await openPage('시작');
  setInterval(watch, 30e3);
  setInterval(update, 10 * 60e3);
  const stop = async () => { log('끄는 중'); srv.close(); ctx.removeAllListeners('close'); await ctx.close().catch(() => {}); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}

main().catch(e => { log('시작 실패: ' + String(e?.message || e).split('\n')[0]); process.exit(1); });
