// 🔧 v228 설치 리허설 3 fresh22 (새 컨테이너 ubuntu 22.04 · apt·Node·크롬·서비스 등록·바꾸기 중간에 강제 종료 → 다시 · 가짜 키)
//  1) 'curl | sudo bash' 를 받는 중에 끊겨 스크립트 뒷부분이 잘리면 셸은 받은 데까지 돌렸음:
//     pt-srv.service 가 ExecStart 줄에서 잘려(Restart·메모리·보안 설정 없음) 다음 재부팅부터 꺼지면 다시 안 켜지고, 화면은 ✅·❌ 없이 EXIT=0
//     → 전체를 { } 한 묶음으로: 끝 줄까지 받기 전에는 한 줄도 안 돎
//  2) 서버 프로그램·전달 서버 설정을 못 받으면 영어 'curl: (22)' 만 남고 끝났음 (임시 폴더도 남음) → 한국어 안내
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const SRC = readFileSync(path.join(ROOT, 'relay/srv-install.sh'), 'utf8');

test('🔧 리허설 3: 잘린 srv-install.sh 는 한 줄도 안 돎 (sh · bash 둘 다)', () => {
  const lines = SRC.split('\n');
  const cuts = [];
  for (let i = 8; i < lines.length - 2; i += 23) cuts.push(lines.slice(0, i).join('\n') + '\n');
  const unit = SRC.indexOf('ExecStart=$NODE');
  assert.ok(unit > 0);
  cuts.push(SRC.slice(0, SRC.indexOf('\n', unit) + 1));  // 리허설에서 본 자리 (서비스 파일 중간)
  cuts.push(SRC.slice(0, SRC.lastIndexOf('}')));          // 마지막 } 만 빠짐
  for (const sh of ['sh', 'bash']) {
    for (const c of cuts) {
      const r = spawnSync(sh, [], { input: c, encoding: 'utf8', env: { PATH: process.env.PATH }, timeout: 10000 });
      assert.equal(r.stdout, '', `${sh}: 잘린 스크립트가 무언가를 돌렸어요 (${c.length}B): ${r.stdout.slice(0, 200)}`);
      assert.notEqual(r.status, 0);
      assert.match(r.stderr, /end of file|unexpected|expecting|unterminated/i);
    }
    // 다 받으면 돎 (root 가 아니면 첫 확인에서 한국어로 멈춤)
    if (process.getuid && process.getuid() !== 0) {
      const r = spawnSync(sh, [], { input: SRC, encoding: 'utf8', env: { PATH: process.env.PATH } });
      assert.match(r.stdout, /sudo 로 돌려 주세요/);
    }
  }
  assert.match(SRC, /^\{\nset -eu\n/m);
  assert.match(SRC, /\n\}[^\n]*\n$/);
});

test('🔧 리허설 3: 서버 프로그램·전달 서버 설정을 못 받으면 한국어로 멈춤 (영어 curl 오류만 남지 않게)', () => {
  assert.match(SRC, /-o "\$TMPD\/\$f" \|\| \{ rm -rf "\$TMPD"; echo "❌ 서버 프로그램\(\$f\)을 못 받았어요/);
  assert.match(SRC, /-o \/opt\/pt-relay\/Caddyfile\.new \|\| \{ rm -f \/opt\/pt-relay\/Caddyfile\.new; echo "❌ 새 전달 서버 설정을 못 받았어요/);
  // set -e 아래에서 || 없이 밖에서 받는 curl 이 남지 않게 (주석·안내 글·|| 가 있는 줄 빼고)
  const bare = SRC.split('\n').filter(l => /^\s*curl /.test(l) && !l.includes('||'));
  assert.deepEqual(bare, []);
});
