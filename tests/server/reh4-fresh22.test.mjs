// 🔧 v228 설치 리허설 4회차 fresh22 (새 우분투 22.04 컨테이너 · 가짜 키 · apt·Node·크롬·서비스 등록 뒤 강제 종료 → 다시)
//  찾은 것: 새 프로그램으로 바꾼 뒤 · 켜지는지 확인하는 사이(약 20초)에 설치가 끊기면(재부팅·강제 종료) 확인된 예전 프로그램은 .prev 에 남는데
//   다시 돌린 설치가 .prev 를 먼저 지우고 '확인 안 된 지금 것' 을 .prev 로 옮김 → 새 것이 또 안 켜지면 '예전 것' 이라며 같은 안 켜지는 것을 되돌림
//   (서버 모드 켜짐이면 손절 공백이 끝나지 않음 · 화면은 '예전 서버 프로그램으로 되돌려 다시 켰어요')
//   그사이 pt-srv-status 는 'sudo systemctl start pt-srv' (이미 끝없이 다시 켜지는 중이라 소용없음)
//  고침: srv_swap 이 .swap-pending 표시를 남기고 확인 뒤에만 지움 · 표시가 남아 있으면 .prev 를 지키고 파일마다 예전 것을 골라 남김
//   · 되돌린 뒤 진짜 답하는지 봄 · pt-srv-status 는 '설치 한 줄을 다시'
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i, j + b.length); };
const sh = async (script, env) => { try { const r = await promisify(execFile)('sh', ['-c', script], { env: { PATH: process.env.PATH, ...env } }); return { code: 0, out: r.stdout + r.stderr }; } catch (e) { return { code: e.code, out: String(e.stdout) + String(e.stderr) }; } };

const FILES = 'runner.mjs lib.mjs mode.mjs stream.mjs mirror.mjs synccore.mjs toss.mjs package.json package-lock.json'.split(' ');
const fill = (d, tag, only = null) => { mkdirSync(d, { recursive: true }); for (const f of only || FILES) writeFileSync(path.join(d, f), tag); mkdirSync(path.join(d, 'node_modules', 'playwright'), { recursive: true }); writeFileSync(path.join(d, 'node_modules', 'tag'), tag); };
const tagOf = (d, f = 'runner.mjs') => existsSync(path.join(d, f)) ? readFileSync(path.join(d, f), 'utf8') : null;
const swapFn = () => between(read('relay/srv-install.sh'), 'srv_swap() {', '\n  rm -rf "$NEXT"\n}');
const runSwap = (D) => sh(`set -eu; DIR=${D}/opt; NEXT=${D}/opt.next; PT_FILES="${FILES.join(' ')}"\n${swapFn()}\nsrv_swap; echo SWAPPED`);

test('🔧 4회차 fresh22: 확인 전에 끊긴 설치를 다시 돌려도 확인된 예전 프로그램(.prev)을 지키고 되돌릴 몫으로 씀', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r4s-'));
  try {
    const O = path.join(D, 'opt'), N = path.join(D, 'opt.next');
    fill(O, 'good');
    fill(N, 'bad1');
    let r = await runSwap(D); assert.match(r.out, /SWAPPED/);
    assert.equal(tagOf(O), 'bad1'); assert.equal(tagOf(path.join(O, '.prev')), 'good');
    assert.ok(existsSync(path.join(O, '.swap-pending')), '확인 전 표시');
    // ← 여기서 설치가 끊김 (확인·지우기 없음) · 다시 돌린 설치가 또 (안 켜지는) 새 것을 준비
    fill(N, 'bad2');
    r = await runSwap(D); assert.match(r.out, /SWAPPED/); assert.match(r.out, /확인된 예전 프로그램을 되돌릴 몫으로 남겨요/);
    assert.equal(tagOf(O), 'bad2');
    for (const f of FILES) assert.equal(tagOf(path.join(O, '.prev'), f), 'good', f);
    assert.equal(readFileSync(path.join(O, '.prev', 'node_modules', 'tag'), 'utf8'), 'good');
    // 되돌리기 (설치의 실패 갈래와 같은 줄) → 예전 good
    const rb = await sh(`set -eu; DIR=${O}; for f in ${FILES.join(' ')} node_modules; do if [ -e "$DIR/.prev/$f" ]; then rm -rf "$DIR/$f"; mv "$DIR/.prev/$f" "$DIR/$f"; fi; done`);
    assert.equal(rb.code, 0); assert.equal(tagOf(O), 'good');
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 4회차 fresh22: 바꾸는 도중(파일 몇 개만 옮김)에 끊겨도 다시 돌리면 파일마다 예전 것이 .prev 에 모임', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r4p-'));
  try {
    const O = path.join(D, 'opt'), P = path.join(O, '.prev'), N = path.join(D, 'opt.next');
    // runner.mjs 는 옮겨 바꿈 · lib.mjs 는 .prev 로만 옮기고 끊김 · 나머지는 그대로 예전
    fill(O, 'old', FILES.filter(f => f !== 'runner.mjs' && f !== 'lib.mjs'));
    writeFileSync(path.join(O, 'runner.mjs'), 'new1');
    mkdirSync(P); writeFileSync(path.join(P, 'runner.mjs'), 'old'); writeFileSync(path.join(P, 'lib.mjs'), 'old');
    writeFileSync(path.join(O, '.swap-pending'), '');
    fill(N, 'new2');
    const r = await runSwap(D); assert.match(r.out, /SWAPPED/, r.out);
    for (const f of FILES) { assert.equal(tagOf(O, f), 'new2', f); assert.equal(tagOf(P, f), 'old', f); }
    assert.equal(readFileSync(path.join(P, 'node_modules', 'tag'), 'utf8'), 'old');
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 4회차 fresh22: 표시가 없으면(지난 설치가 확인까지 끝냄) 예전처럼 .prev 를 새로', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r4n-'));
  try {
    const O = path.join(D, 'opt'), N = path.join(D, 'opt.next');
    fill(O, 'cur'); fill(path.join(O, '.prev'), 'stale'); fill(N, 'next');
    const r = await runSwap(D); assert.match(r.out, /SWAPPED/); assert.doesNotMatch(r.out, /끊겼어요/);
    assert.equal(tagOf(O), 'next'); assert.equal(tagOf(path.join(O, '.prev')), 'cur');
  } finally { rmSync(D, { recursive: true, force: true }); }
});

test('🔧 4회차 fresh22: 확인이 끝나면 .prev 와 표시를 지우고 · 되돌리기는 진짜 답하는지 봄', () => {
  const s = read('relay/srv-install.sh');
  const ok = s.indexOf('rm -rf "$DIR/.prev" "$DIR/.swap-pending"\nsystemctl enable pt-srv.service');
  assert.ok(ok > 0, '확인 뒤 표시 지움');
  const fail = between(s, 'if [ -z "$OK" ]; then', '\nrm -rf "$DIR/.prev" "$DIR/.swap-pending"\nsystemctl enable');
  assert.match(fail, /rm -rf "\$DIR\/\.prev" "\$DIR\/\.swap-pending"\n\s+systemctl restart pt-srv/);
  assert.match(fail, /8790\/status/); assert.match(fail, /그것도 답이 없어요/);
  assert.ok(s.indexOf(': > "$DIR/.swap-pending"') < s.indexOf('for f in $PT_FILES node_modules; do\n    if [ -n "$KEEP" ]'), '옮기기 전에 표시');
});

test('🔧 4회차 fresh22: pt-srv-status 는 확인 전에 끊긴 설치면 systemctl start 대신 설치 한 줄을 다시', async () => {
  const D = mkdtempSync(path.join(tmpdir(), 'r4st-'));
  try {
    const O = path.join(D, 'opt'), F = path.join(D, 'fence'); fill(O, 'bad'); fill(path.join(O, '.prev'), 'good'); mkdirSync(F);
    writeFileSync(path.join(O, '.swap-pending'), ''); writeFileSync(path.join(F, 'mode-on'), '{}');
    const sc = path.join(D, 'systemctl'); writeFileSync(sc, '#!/bin/sh\ncase "$1" in is-active) [ "$2" = pt-relay ] && echo active || echo activating ;; is-enabled) echo enabled ;; *) echo "" ;; esac\n', { mode: 0o755 });
    const env = { PT_NOROOT: '1', PT_SRV_URL: 'http://127.0.0.1:1', PT_SYSTEMCTL: sc, PT_SRV_DIR: O, PT_FLAG_DIR: F, PT_ETC_DIR: D, PT_SECRETS_FILE: path.join(D, 'none'), PT_TOKEN_FILE: path.join(D, 'tok') };
    let r = await sh(`sh ${path.join(ROOT, 'relay/pt-srv-status')}`, env);
    assert.match(r.out, /지난 설치가 새 서버 프로그램이 켜지는지 확인하기 전에 끊겼어요 → 설치 한 줄을 다시/);
    assert.match(r.out, /아무도 손절을 못 내요 \(폰은 🆘 매도만\) · 위 설치 한 줄을 다시/);
    assert.doesNotMatch(r.out, /systemctl start pt-srv/);
    // 표시가 없으면 예전 안내 그대로
    rmSync(path.join(O, '.swap-pending'));
    r = await sh(`sh ${path.join(ROOT, 'relay/pt-srv-status')}`, env);
    assert.doesNotMatch(r.out, /확인하기 전에 끊겼어요/); assert.match(r.out, /sudo systemctl start pt-srv/);
  } finally { rmSync(D, { recursive: true, force: true }); }
});
