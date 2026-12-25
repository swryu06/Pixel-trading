// ☁️ v228 장애 시험: 진짜 server/runner.mjs 앞에 붙이는 작은 덧대기 (node --import 로만 · 시험 전용 · 배포에 안 들어감)
//  1) 제어 API 포트 8790 → PT_TEST_PORT (시험마다 빈 포트)
//  2) runner.mjs 의 긴 타이머(30초 이상)만 PT_TEST_TIMESCALE 배로 줄임 (감시·잔고 대조·메모리 정리 · playwright 시간은 그대로)
//  3) 텔레그램(api.telegram.org)은 밖으로 안 나가고 PT_TEST_TG 파일에 적음 (알림 글에 키가 섞이는지 시험이 봄)
//  4) PT_TEST_MEM 파일에 숫자(%)가 있으면 그 메모리 사용률로 보이게 (크롬 메모리 정리 시험)
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const PORT = +process.env.PT_TEST_PORT || 0;
if (PORT) {
  const l0 = http.Server.prototype.listen;
  http.Server.prototype.listen = function (...a) {
    if (a[0] === 8790) a[0] = PORT;
    else if (a[0] && typeof a[0] === 'object' && a[0].port === 8790) a[0] = { ...a[0], port: PORT };
    return l0.apply(this, a);
  };
}

const SCALE = +process.env.PT_TEST_TIMESCALE || 1;
if (SCALE > 0 && SCALE < 1) {
  const st0 = globalThis.setTimeout;
  globalThis.setTimeout = function (f, ms, ...a) {
    if (+ms >= 30e3) {
      const st = new Error().stack || '';
      if (/\/runner\.mjs:\d/.test(st)) ms = Math.max(1500, Math.round(+ms * SCALE));
    }
    return st0.call(this, f, ms, ...a);
  };
}

const TG = process.env.PT_TEST_TG || '';
const f0 = globalThis.fetch;
globalThis.fetch = async function (u, o = {}) {
  const url = String(u?.url || u);
  if (/^https:\/\/api\.telegram\.org\//.test(url)) {
    let text = '';
    try { text = JSON.parse(o.body || '{}').text || ''; } catch { text = String(o.body || ''); }
    if (TG) { try { fs.appendFileSync(TG, JSON.stringify({ at: Date.now(), text }) + '\n'); } catch { /* 그대로 */ } }
    return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (/^https?:\/\/(?!127\.0\.0\.1)/.test(url)) return new Response('', { status: 503 }); // 시험 중 바깥으로 안 나감
  return f0.call(this, u, o);
};

const MEM = process.env.PT_TEST_MEM || '';
if (MEM) {
  const r0 = fs.readFileSync;
  const pct = () => { try { const n = +r0(MEM, 'utf8'); return Number.isFinite(n) && n > 0 ? n : 0; } catch { return 0; } };
  const TOT = 4096 * 1048576;
  const tm0 = os.totalmem, fm0 = os.freemem;
  os.totalmem = () => (pct() ? TOT : tm0());
  os.freemem = () => { const p = pct(); return p ? Math.round(TOT * (1 - p / 100)) : fm0(); };
  fs.readFileSync = function (p, ...a) {
    if (pct() && (p === '/proc/self/cgroup' || String(p).startsWith('/sys/fs/cgroup'))) throw Object.assign(new Error('ENOENT (test)'), { code: 'ENOENT' });
    return r0.call(this, p, ...a);
  };
  syncBuiltinESMExports();
}
