// 🔧 v228 설치 리허설 3회차 fresh24 (새 컨테이너 ubuntu 24.04 · 4GB · 대표님 순서 · 가짜 키)
//  - pt-keys 가 텔레그램 칸에 아무 글이나 저장 → 상태는 '텔레그램: 있음' 인데 앱은 모양이 틀린 값을 조용히 안 씀 (서버 매매 중 손절 알림 없음)
//    → 모양 확인 (BotFather 안내문째 붙여 넣으면 토큰만) · 시험 메시지 한 번 · 결과와 다음 할 일
//  - runner 의 텔레그램 알림 실패를 최근 기록에 남김
//  - pt-srv-status: 전달 서버가 꺼져 있으면 무엇이 안 되는지 · 다음 할 일
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i + a.length, j); };
const TOK = '7012345678:AAH' + 'x'.repeat(32);

test('🔧 fresh24(3): pt-keys 텔레그램 모양 확인 · 시험 메시지 · 값은 화면에 안 나옴', async () => {
  const js = between(read('relay/pt-keys'), 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  const D = mkdtempSync(path.join(tmpdir(), 'f24c-'));
  let tgMode = 200; const hits = [];
  const tg = createServer((q, res) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { hits.push({ url: q.url, body: b }); res.writeHead(tgMode, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: tgMode === 200 })); }); });
  const bt = createServer((q, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('[]'); });
  await Promise.all([new Promise(r => tg.listen(0, '127.0.0.1', r)), new Promise(r => bt.listen(0, '127.0.0.1', r))]);
  const base = { PATH: process.env.PATH, PT_BITHUMB_URL: `http://127.0.0.1:${bt.address().port}`, PT_TG_URL: `http://127.0.0.1:${tg.address().port}`, PT_K_bithumbKey: 'FAKEKEY_REHEARSAL_123', PT_K_bithumbSecret: 'FAKESECRET_REHEARSAL_789' };
  let n = 0;
  const run = (env, old) => new Promise(res => {
    const F = path.join(D, `s${++n}.json`), T = path.join(D, `t${n}`);
    if (old) writeFileSync(F, JSON.stringify(old));
    const c = spawn(process.execPath, ['-e', js], { env: { ...base, PT_F: F, PT_TMP: T, ...env } }); let o = '';
    c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d);
    c.on('close', code => res({ code, o, saved: existsSync(T) ? JSON.parse(readFileSync(T, 'utf8')) : null }));
  });
  try {
    // 리허설에서 넣은 값 그대로 (토큰 모양 아님) → 이번 값은 저장 안 함 · 시험 안 보냄
    let r = await run({ PT_K_tgToken: 'FAKETG_REHEARSAL_555', PT_K_tgChat: '12345678' });
    assert.equal(r.code, 0, r.o);
    assert.match(r.o, /텔레그램 봇 토큰 모양이 아니에요[^\n]*이번 값은 저장 안 함\n   → BotFather/);
    assert.ok(!('tgToken' in r.saved) && r.saved.tgChat === '12345678', JSON.stringify(Object.keys(r.saved)));
    assert.match(r.o, /텔레그램 없음/); assert.equal(hits.length, 0);
    // 예전(모양 확인 전)에 저장된 틀린 토큰은 Enter 만 쳐도 버림 (남으면 상태가 계속 '텔레그램: 있음')
    r = await run({ PT_K_bithumbKey: '', PT_K_bithumbSecret: '' }, { bithumbKey: 'FAKEKEY_REHEARSAL_123', bithumbSecret: 'FAKESECRET_REHEARSAL_789', tgToken: 'FAKETG_REHEARSAL_555', tgChat: '12345678' });
    assert.equal(r.code, 0, r.o); assert.ok(!('tgToken' in r.saved) && r.saved.tgChat === '12345678'); assert.match(r.o, /텔레그램 없음/); assert.equal(hits.length, 0);
    assert.match(r.o, /예전에 넣은 텔레그램 봇 토큰 모양이 틀려 지웠어요/);
    // 토큰·채팅 ID 를 바꿔 넣음 (채팅 칸에 토큰)
    r = await run({ PT_K_tgToken: TOK, PT_K_tgChat: TOK });
    assert.match(r.o, /채팅 ID 는 숫자예요/); assert.ok(!('tgChat' in r.saved));
    // BotFather 안내문째 붙여 넣음 → 토큰만 · 시험 메시지 감 · 성공
    r = await run({ PT_K_tgToken: `Use this token to access the HTTP API: ${TOK} Keep it safe`, PT_K_tgChat: '987654321' });
    assert.equal(r.saved.tgToken, TOK);
    assert.match(r.o, /✅ 텔레그램 시험 메시지 보냄/);
    assert.equal(hits.length, 1); assert.equal(hits[0].url, `/bot${TOK}/sendMessage`); assert.equal(JSON.parse(hits[0].body).chat_id, '987654321');
    // 토큰 틀림 · 채팅 틀림 · 연결 안 됨 → 저장은 하고 다음 할 일
    tgMode = 401; r = await run({ PT_K_tgToken: TOK, PT_K_tgChat: '987654321' });
    assert.match(r.o, /봇 토큰이 틀려요 \(401\) · 저장은 함[^\n]*\n   → BotFather/); assert.equal(r.saved.tgToken, TOK);
    tgMode = 400; r = await run({ PT_K_tgToken: TOK, PT_K_tgChat: '987654321' });
    assert.match(r.o, /채팅 ID 가 틀리거나 봇에게 먼저 말을 안 걸었어요 \(400\)/);
    r = await run({ PT_K_tgToken: TOK, PT_K_tgChat: '987654321', PT_TG_URL: 'http://127.0.0.1:1' });
    assert.match(r.o, /텔레그램에 연결이 안 돼 시험 메시지를 못 보냄 · 저장은 함 → 5분 뒤 sudo pt-keys/);
    // Enter 만 (예전 값) → 시험 다시 보냄 · 지우기(-) → 시험 안 함
    tgMode = 200; const before = hits.length;
    r = await run({ PT_K_bithumbKey: '', PT_K_bithumbSecret: '' }, { bithumbKey: 'FAKEKEY_REHEARSAL_123', bithumbSecret: 'FAKESECRET_REHEARSAL_789', tgToken: TOK, tgChat: '987654321' });
    assert.equal(r.code, 3, r.o); assert.equal(hits.length, before + 1);
    r = await run({ PT_K_tgToken: '-', PT_K_tgChat: '-' }, { bithumbKey: 'K', bithumbSecret: 'S', tgToken: TOK, tgChat: '987654321' });
    assert.equal(hits.length, before + 1); assert.ok(!('tgToken' in r.saved));
    for (const h of [r.o]) { assert.doesNotMatch(h, /FAKE|AAHxxx|987654321/); }
  } finally { tg.close(); bt.close(); rmSync(D, { recursive: true, force: true }); }
});

test('🔧 fresh24(3): pt-keys 출력 어디에도 텔레그램 토큰이 안 나옴 (모든 경우)', () => {
  const s = read('relay/pt-keys');
  const js = between(s, 'PT_F="$F" PT_TMP="$TMP" node -e \'', "' && SAME=0");
  assert.doesNotMatch(js, /'/, 'sh 작은따옴표 안');
  assert.doesNotMatch(js, /console\.(log|error)\([^)]*out\.tg/);
});

test('🔧 fresh24(3): runner 텔레그램 알림 실패는 최근 기록에 (토큰 없이)', () => {
  const body = between(read('server/runner.mjs'), 'async function alert(', '\n}');
  // 🔧 5회차 fresh24: 실패를 tgFail 에도 기억 (pt-srv-status) · 연결 안 됨에도 다음 할 일
  assert.match(body, /if \(!r\.ok\) \{ tgFail = \{ at: Date\.now\(\), why: String\(r\.status\) \}; log\(`텔레그램 알림이 안 감 \(\$\{r\.status\}\) → sudo pt-keys/);
  assert.match(body, /catch \{ tgFail = \{ at: Date\.now\(\), why: '연결 안 됨' \}; log\('텔레그램 알림이 안 감 \(연결 안 됨\) → /);
  assert.doesNotMatch(body.split('\n').filter(l => /log\(/.test(l)).join('\n'), /tg\.token|tg\.chat/);
});

test('🔧 fresh24(3): pt-srv-status 전달 서버 꺼짐 → 무엇이 안 되는지 · 다음 할 일', () => {
  const D = mkdtempSync(path.join(tmpdir(), 'f24s-'));
  try {
    const sc = path.join(D, 'systemctl');
    writeFileSync(sc, '#!/bin/sh\n[ "$1" = is-active ] && { case "$2" in pt-relay) echo failed; exit 3;; *) echo active; exit 0;; esac; }\nexit 0\n', { mode: 0o755 });
    const env = { PATH: process.env.PATH, PT_NOROOT: 1, PT_SYSTEMCTL: sc, PT_SRV_URL: 'http://127.0.0.1:1', PT_TOKEN_FILE: path.join(D, 'tok'), PT_FLAG_DIR: D, PT_ETC_DIR: D, PT_SRV_DIR: D };
    const r = spawnSync('sh', [path.join(ROOT, 'relay/pt-srv-status')], { env, timeout: 60e3 });
    const o = String(r.stdout);
    assert.match(o, /서비스: 켜짐 · 전달 서버: 실패 \(멈춤\)\n⚠ 전달 서버가 실패 \(멈춤\) → 폰 주문\(🆘 매도 포함\)·서버 주문이 빗썸에 안 가요 → sudo systemctl restart pt-relay/);
    writeFileSync(sc, '#!/bin/sh\n[ "$1" = is-active ] && { echo active; exit 0; }\nexit 0\n', { mode: 0o755 });
    assert.doesNotMatch(String(spawnSync('sh', [path.join(ROOT, 'relay/pt-srv-status')], { env, timeout: 60e3 }).stdout), /⚠ 전달 서버가/);
  } finally { rmSync(D, { recursive: true, force: true }); }
});
