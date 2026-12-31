// 📱 v228 서버 설치 안내 페이지: 복사 글 = 설치 명령 하나 (srv-install.sh · README 와 같음) · 비밀 없음 · 단계 0~10 · sw.js 캐시 · ✅ 저장
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const G = await import('../../app/js/srvguide.js');
const V = await import('../../app/js/srvview.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const mkLS = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const unesc = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const copies = h => [...h.matchAll(/data-copy="([^"]*)"/g)].map(m => unesc(m[1]));

test('📋 3단계 복사 글 = 설치 명령 (srv-install.sh 머리글 · 스크립트 안내 · server/README.md 와 똑같음)', () => {
  const cmd = G.SRV_INSTALL_CMD;
  assert.equal(cmd, 'curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash');
  const inst = read('relay/srv-install.sh');
  assert.ok(inst.split('\n').slice(0, 4).some(l => l.trim() === `#   ${cmd}`.trim()), 'srv-install.sh 머리글');
  assert.match(inst, /^SRC="\$\{PT_SRC:-https:\/\/swryu06\.github\.io\/Pixel-trading\}"$/m);
  assert.ok(inst.includes(`curl -fsSL $SRC/relay/srv-install.sh | sudo bash`));
  assert.ok(read('server/README.md').includes(`   ${cmd}\n`), 'README 설치 한 줄');
  const h = G.guideHtml({ ip: '13.124.119.8' });
  const s4 = h.slice(h.indexOf('id="s4"'), h.indexOf('id="s5"'));
  assert.deepEqual(copies(s4).slice(0, 1), [cmd]);
  const all = copies(h);
  assert.ok(all.includes('sudo pt-keys') && all.includes('sudo pt-check') && all.includes('13.124.119.8'));
  // 설치 명령은 한 곳만 (다른 글자로 따로 적지 않음)
  assert.equal(read('app/js/srvguide.js').split('srv-install.sh | sudo bash').length - 1, 1);
});

test('🔒 비밀 없음: 전달 서버 비밀번호·키를 ⚙ 에 넣어 둬도 페이지·복사 글에 안 나옴 · IP 만 읽음', () => {
  const SEC = { bithumbKey: 'BK_live_access_9f8e7d6c5b', bithumbSecret: 'BS_secret_value_1234567890', claudeKey: 'sk-ant-api03-zzzzzzzz', relayKey: 'abcdef0123456789abcdef01', tgToken: '123456789:AAEhBOweik6ad', tgChat: '987654321' };
  const ls = mkLS({ 'pt.settings': JSON.stringify({ relayIP: '13.124.119.8', ...SEC }) });
  assert.equal(G.settingsIP(ls), '13.124.119.8');
  const h = G.guideHtml({ ip: G.settingsIP(ls), done: { s1: true } });
  for (const v of Object.values(SEC)) assert.ok(!h.includes(v), v);
  assert.doesNotMatch(h, /__RELAY_KEY__|RELAY_KEY=|x-relay-key|sk-ant-|BEGIN [A-Z ]*PRIVATE|secrets\.json/i);
  for (const c of copies(h)) assert.doesNotMatch(c, /[A-Za-z0-9]{24,}|key=|token|password|secret/i, c);
  // 이상한 IP 는 안 씀 (숫자·점만)
  assert.equal(G.settingsIP(mkLS({ 'pt.settings': JSON.stringify({ relayIP: '1.2.3.4"><script>' }) })), '');
  assert.ok(!G.guideHtml({ ip: '1.2.3.4<b>' }).includes('<b>1.2.3.4<b>'));
  // 소스에도 키·비밀번호 값이 없음
  const src = read('app/js/srvguide.js') + read('app/srv-guide.html');
  assert.doesNotMatch(src, /relayKey|bithumbSecret|INSTALL_SH/);
});

test('🧭 단계 0~10 순서 · 그림 · ✅ · 이럴 땐 · OFF = 전부 매도 · 🆘', () => {
  const st = G.guideSteps('13.124.119.8');
  assert.deepEqual(st.map(s => s.n), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const want = ['준비', '스냅샷', '고정 IP', 'SSH', '설치', 'pt-keys', '13.124.119.8', 'pt-check', '서버 모드 켜기', '확인', 'Ubuntu-1'];
  st.forEach((s, i) => assert.ok(s.title.includes(want[i]), s.title));
  for (const s of st) assert.ok(s.help?.length, `${s.id} 이럴 땐`);
  const h = G.guideHtml({});
  for (const s of st) {
    const sec = h.slice(h.indexOf(`id="${s.id}"`));
    assert.match(sec.slice(0, 400), /<svg class="g-art"/);
    assert.ok(sec.includes(`data-done="${s.id}"`));
  }
  assert.match(h, /입력해도 화면에 아무것도 안 보여요/); assert.match(h, /채팅[^<]*절대 붙여 넣지/);
  assert.match(h, /설치가 끝난 뒤에/); assert.match(h, /전부 ✅/); assert.match(h, /출금은 끄기/);
  assert.match(h, /끄면 서버가 보유 코인을 전부 팔아요/); assert.match(h, /🆘/);
  assert.ok(h.indexOf('id="s10"') > h.indexOf('id="s9"'));
  assert.match(st[10].body.join(' '), /고정 IP[\s\S]*새 서버/);
  // 그림: 모두 12×10
  for (const n of ['ready', 'snap', 'ssh', 'install', 'keys', 'ip', 'check', 'cloud', 'done', 'trash', 'sos']) {
    const svg = G.pixelSvg(n); assert.match(svg, /viewBox="0 0 12 10"/);
    for (const m of svg.matchAll(/x="(\d+)" y="(\d+)"/g)) assert.ok(+m[1] < 12 && +m[2] < 10, n);
  }
});

test('✅ 저장: 단계 표시만 (다른 값은 버림)', () => {
  const ls = mkLS();
  assert.ok(G.saveDone({ s0: true, s3: true, bithumbKey: 'x', s4: 'yes' }, ls));
  assert.equal(ls.getItem(G.DONE_KEY), '{"s0":true,"s3":true}');
  assert.deepEqual(G.loadDone(ls), { s0: true, s3: true });
  assert.deepEqual(G.loadDone(mkLS({ [G.DONE_KEY]: 'nope' })), {});
  const h = G.guideHtml({ done: { s0: true, s3: true } });
  assert.match(h, /2\/11 끝/); assert.match(h, /id="s3"[^>]*|class="g-step is-done" id="s3"/);
  assert.ok(h.includes('class="g-step is-done" id="s3"'));
});

test('📋 복사: clipboard 먼저 · 안 되면 숨은 칸 · 둘 다 안 되면 false', async () => {
  let got = '';
  assert.equal(await G.copyCmd('sudo pt-keys', { nav: { clipboard: { writeText: async t => { got = t; } } }, doc: null }), true);
  assert.equal(got, 'sudo pt-keys');
  const el = { style: {}, setAttribute() {}, focus() {}, select() {}, setSelectionRange() {}, remove() { this.gone = true; } };
  const doc = { createElement: () => el, body: { appendChild: e => { e.in = true; } }, execCommand: c => c === 'copy' };
  assert.equal(await G.copyCmd('x', { nav: { clipboard: { writeText: async () => { throw new Error('no'); } } }, doc }), true);
  assert.ok(el.in && el.gone && el.value === 'x');
  assert.equal(await G.copyCmd('x', { nav: {}, doc: { ...doc, execCommand: () => false } }), false);
});

test('🗂 sw.js 캐시 · 앱에서 여는 곳 (⚙ · ☁️ 카드) · 앱 페이지를 안 떠남', () => {
  const sw = read('app/sw.js');
  const files = JSON.parse(sw.match(/const FILES = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
  for (const f of ['js/srvguide.js', 'srv-guide.html', 'srv-guide.css']) assert.ok(files.includes(f), f);
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(files.includes(`js/${f}`), f);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.233';$/m);
  const html = read('app/srv-guide.html');
  assert.match(html, /<main id="guide">/); assert.match(html, /import \{ mountGuide \} from '\.\/js\/srvguide\.js'/); assert.match(html, /srv-guide\.css/);
  assert.doesNotMatch(html + read('app/srv-guide.css'), /https?:\/\//);
  const idx = read('app/index.html'), main = read('app/js/main.js');
  assert.ok((idx.match(/data-srv-guide/g) || []).length >= 2);
  assert.match(main, /import \{ openGuide, closeGuide \} from '\.\/srvguide\.js'/); assert.match(main, /closest\?\.\('\[data-srv-guide\]'\)/);
  assert.ok(V.srvCardHtml(null, { err: '서버에 매매 프로그램이 없어요' }).includes('data-srv-guide'));
  assert.ok(V.srvCardHtml({ ok: true, running: true, tg: false }, { lastOk: Date.now() }).includes('data-srv-guide'));
  // 겹친 창: iframe 으로 열고 ✕ 로 닫음 (location 을 바꾸지 않음)
  const made = [];
  const mk = tag => { const e = { tag, style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, querySelector: () => ({ addEventListener(_, f) { e.close = f; } }), remove() { e.gone = true; } }; made.push(e); return e; };
  const doc = { getElementById: () => null, createElement: mk, body: { appendChild(e) { e.in = true; } } };
  const o = G.openGuide(doc);
  assert.ok(o.in && o.innerHTML.includes('<iframe src="srv-guide.html"') && o.innerHTML.includes('✕ 닫기'));
  o.close(); assert.ok(o.gone);
});

// 🔧 v228 guide 고침 1 (리뷰 5건)
const helpText = s => s.help.map(([q, a]) => `${q} ${a}`).join('\n');
test('🔧 guide 1: 설치가 "서버 모드 켜짐·보유" 로 멈춰도 서버 모드를 끄라고 하지 않음 (끄기 = 전부 매도)', () => {
  const st = G.guideSteps('13.124.119.8');
  const inst = st.find(s => s.cmds?.includes(G.SRV_INSTALL_CMD));
  // v228 합치기: 설치는 서버 모드가 꺼진 뒤에만 (0개일 때만 설계) → 새 매수 멈춤 · 보유 0 · 그다음 끄기 (팔 것 없음) 순서
  const e = inst.help.find(([q]) => q.includes('서버 모드가 켜져 있어요'));
  assert.ok(e, '이럴 땐 있음');
  assert.ok(e[1].indexOf('새 매수 멈춤') < e[1].indexOf('보유가 0') && e[1].indexOf('보유가 0') < e[1].indexOf('서버 모드 끄기'), e[1]);
  assert.match(e[1], /보유가 있을 때 끄면 전부 시장가로 팔려요/);
  const sh = read('relay/srv-install.sh');
  assert.match(sh, /'새 매수 멈춤' → 서버 보유가 0 이 될 때까지 기다림 → 폰 ⚙ ☁️ 서버 모드 끄기/);
});

test('🔧 guide 1: 고정 IP 옮기기가 설치 전 (SSH·설치보다 앞) · pt-check 는 서버 IP 부터 · 마지막 단계는 다시 확인만', () => {
  const st = G.guideSteps('13.124.119.8');
  const ipStep = st.findIndex(s => /고정 IP/.test(s.title) && /새 서버/.test(s.title));
  const inst = st.findIndex(s => s.cmds?.includes(G.SRV_INSTALL_CMD));
  const allow = st.findIndex(s => s.title.includes('허용 IP'));
  assert.ok(ipStep > 0 && ipStep < inst && inst < allow, `${ipStep} < ${inst} < ${allow}`);
  const b = st[ipStep].body.join(' ');
  assert.match(b, /13\.124\.119\.8/); assert.match(b, /Ubuntu-1[\s\S]*분리[\s\S]*연결/); assert.match(b, /443/);
  assert.match(st[inst].body.join(' '), /서버 IP: 13\.124\.119\.8/);
  assert.ok(st[inst].help.some(([q]) => q.includes('서버 IP')));
  const chk = st.find(s => s.cmds?.includes('sudo pt-check'));
  assert.match(chk.help[0][1], /서버 IP[\s\S]*13\.124\.119\.8/); assert.match(chk.help[0][1], new RegExp(`${ipStep}단계`));
  assert.equal(chk.help[0][2], 'cat /var/lib/pt-relay/ip');
  const last = st.at(-1);
  assert.match(last.title, /Ubuntu-1/); assert.match(last.body.join(' '), /다시 확인/);
  assert.match(helpText(last), new RegExp(`${ipStep}단계`));
  // 단계 번호 = 위치 · 이럴 땐의 'N단계' 가 있는 단계를 가리킴
  st.forEach((s, i) => { assert.equal(s.n, i); assert.equal(s.id, `s${i}`); });
  for (const s of st) for (const m of (helpText(s) + s.body.join(' ')).matchAll(/(\d+)단계/g)) assert.ok(+m[1] < st.length, `${s.id}: ${m[0]}`);
  // ✅ 저장: s10 도 남음
  const ls = mkLS(); G.saveDone({ s10: true, s2: true, s100: true }, ls);
  assert.deepEqual(G.loadDone(ls), { s10: true, s2: true });
});

test('🔧 guide 1: 서버 모드 켜기 전에 앱 다시 열기 · 단추 안 보임 이럴 땐 · 앱은 안내 창 닫기·다시 보기 때 버전을 다시 봄', () => {
  const st = G.guideSteps('13.124.119.8');
  const on = st.find(s => s.title.includes('서버 모드 켜기'));
  assert.match(on.body[0], /앱을 완전히 닫았다 다시 열기/);
  assert.ok(on.help.some(([q, a]) => /단추가 안 보여요/.test(q) && /다시 여세요/.test(a)));
  const main = read('app/js/main.js');
  assert.match(main, /openGuide\(document, \{ onClose: srvReprobe, onTouch: \(\) => \{ lastTouch = Date\.now\(\); \} \}\)/);
  assert.match(main, /async function srvReprobe\(\) \{\n  if \(!viewer \|\| !srvBoot\.done \|\| srv5 \|\| viewer\.on \|\| !engine\.cfg\.relayIP/);
  assert.match(main, /=== 'new' && !srv5\) \{ srv5 = true; srvModeBox\(\); fenceNowCheck\(\); \}/);
  assert.match(main, /visibilityState === 'visible'\) srvReprobe\(\)/);
  assert.match(main, /srvBoot\.done = true;/);
  // ✕ 닫기 → onClose
  let closed = 0, cb;
  const o0 = { style: {}, setAttribute() {}, set innerHTML(v) {}, querySelector: () => ({ addEventListener(_, f) { cb = f; } }), remove() { this.gone = true; } };
  G.openGuide({ getElementById: () => null, createElement: () => o0, body: { appendChild() {} } }, { onClose: () => { closed++; } });
  cb(); assert.ok(o0.gone); assert.equal(closed, 1);
});

test('🔧 guide 1: 전달 서버가 없으면 설치 스크립트 복사로 새 서버 만들기 (막다른 길 아님) · 메모리/10분 따로', () => {
  const st = G.guideSteps('13.124.119.8');
  assert.match(st[0].body.join(' '), /설치 스크립트 복사/);
  const inst = st.find(s => s.cmds?.includes(G.SRV_INSTALL_CMD));
  const relay = inst.help.find(([q]) => q.includes('pt-relay'));
  assert.match(relay[1], /설치 스크립트 복사/); assert.match(relay[1], /시작 스크립트/); assert.doesNotMatch(relay[1], /여기서 멈추고/);
  assert.match(read('relay/srv-install.sh'), /전달 서버\(pt-relay\)가 없습니다/);
  const mem = inst.help.find(([q]) => q.includes('메모리가 너무 작아요'));
  const ver = inst.help.find(([q]) => q.includes('10분 뒤'));
  assert.ok(mem && ver && mem !== ver);
  assert.doesNotMatch(mem[1], /10분/); assert.match(mem[1], /물어봐/); assert.match(ver[1], /10분 뒤/);
  const sh = read('relay/srv-install.sh');
  assert.match(sh, /메모리가 너무 작아요/); assert.match(sh, /버전이 \$VER 가 아니에요 \(방금 올라온 앱이면 10분 뒤/);
});

test('🔧 guide 2: 고정 IP 옮기기 전에 새 서버 pt-relay 검사 (active) · 막히면 Ubuntu-1 로 되돌리기', () => {
  const st = G.guideSteps('13.124.119.8');
  const s2 = st.find(s => /고정 IP/.test(s.title) && /새 서버/.test(s.title));
  assert.deepEqual(s2.cmds, ['systemctl is-active pt-relay']);
  const b = s2.body.join(' ');
  assert.ok(b.indexOf('active') < b.indexOf('분리'), '검사가 옮기기보다 먼저');
  assert.match(b, /옮기지 마세요/);
  const back = s2.help.find(([q]) => /3분 넘게/.test(q));
  assert.match(back[1], /Ubuntu-1 로 바로 되돌리/); assert.match(back[1], /분리 → 연결 → Ubuntu-1/);
  const inst = st.find(s => s.cmds?.includes(G.SRV_INSTALL_CMD));
  assert.match(inst.help.find(([q]) => q.includes('pt-relay'))[1], /Ubuntu-1 로 바로 되돌리/);
  assert.match(st[0].help.find(([q]) => q.includes('시작 스크립트 없이'))[1], /고정 IP 는 옮기지 마세요/);
  // 복사 단추로 보임
  const h = G.guideHtml({ ip: '13.124.119.8' });
  assert.ok(copies(h.slice(h.indexOf('id="s2"'), h.indexOf('id="s3"'))).includes('systemctl is-active pt-relay'));
  // 서비스 이름이 install.sh 와 같음
  assert.match(read('relay/install.sh'), /systemctl enable --now pt-relay\.service/);
});

test('🔧 guide 2: pt-keys "허용 IP" → 서버 IP 부터 · 설치 "IP 바뀌었어요" 설명 · 🟡 은 성공 아님 · pt-check 없으면 pt-srv-status', () => {
  const st = G.guideSteps('13.124.119.8');
  const keys = st.find(s => s.cmds?.includes('sudo pt-keys'));
  const ipq = keys.help.find(([q]) => q.includes('허용 IP'));
  assert.doesNotMatch(ipq[1], /지금은 괜찮아요/);
  assert.match(ipq[1], /서버 IP 부터/); assert.match(ipq[1], /13\.124\.119\.8 가 아니면 2단계/); assert.match(ipq[1], /6단계/);
  assert.equal(ipq[2], 'cat /var/lib/pt-relay/ip');
  assert.match(read('relay/pt-keys'), /빗썸 허용 IP 에 이 서버 IP/);
  const inst = st.find(s => s.cmds?.includes(G.SRV_INSTALL_CMD));
  const ch = inst.help.find(([q]) => q.includes('서버 IP 가 바뀌었어요'));
  assert.ok(ch); assert.match(ch[0], /13\.124\.119\.8/); assert.match(ch[1], /2단계/); assert.match(ch[1], /그대로 두세요/);
  assert.match(read('relay/srv-install.sh'), /⚠ 서버 IP 가 바뀌었어요 \(\$IP\)/);
  const s9 = st.at(-2).body.join(' ');
  assert.match(s9, /🟢 서버 매매 중<\/b> 이어야/); assert.match(s9, /🟡 서버 근무 꺼짐이면[\s\S]*근무 켜기/);
  assert.doesNotMatch(s9, /또는 🟡/);
  assert.match(read('app/js/srvview.js'), /'근무 켜기'/);
  const chk = st.find(s => s.cmds?.includes('sudo pt-check'));
  const nf = chk.help.find(([q]) => q.includes('command not found'));
  assert.equal(nf[2], 'sudo pt-srv-status'); assert.doesNotMatch(nf[1], /4단계 명령을 다시/);
  assert.match(read('relay/srv-install.sh'), /for f in pt-keys pt-srv-status /);
});

test('🔧 guide 3: 443 방화벽은 고정 IP 옮기기 전 (조건) · 0단계에도', () => {
  const st = G.guideSteps('13.124.119.8');
  const b = st[2].body.join(' ');
  assert.ok(b.indexOf('HTTPS (443)') > -1 && b.indexOf('HTTPS (443)') < b.indexOf('분리'), '443 이 옮기기보다 먼저');
  assert.ok(b.indexOf('active') < b.indexOf('HTTPS (443)'));
  assert.match(b, /HTTPS \(443\)<\/b> 가 있어야 옮겨요/);
  assert.equal(b.split('443').length - 1, 1, '옮긴 뒤에 다시 보라는 줄 없음');
  assert.match(st[0].body.join(' '), /HTTPS \(443\)/);
  assert.ok(st[2].help.some(([q, a]) => /시간 초과/.test(q) && /443/.test(a) && /Ubuntu-1 로 되돌리/.test(a)));
  assert.match(read('app/index.html'), /HTTPS\(443\)/);
});

test('🔧 guide 3: Claude 키는 꼭 (Enter 로 건너뛰기는 텔레그램만) · 없으면 9단계 이럴 땐 → pt-keys · pt-keys 경고', () => {
  const st = G.guideSteps('13.124.119.8');
  const k = st.find(s => s.cmds?.includes('sudo pt-keys'));
  const b = k.body.join(' ');
  assert.doesNotMatch(b, /3~5 는 없으면/);
  assert.match(b, /3 <b>Claude API 키<\/b>[\s\S]*꼭/);
  assert.match(b, /4·5 텔레그램[^']*Enter/);
  // 엔진이 멈출 때 쓰는 글 그대로 이럴 땐에 있음
  assert.match(read('app/js/engine.js'), /'설정에서 Claude 키를 넣어 주세요\.'/);
  const s9 = st[9];
  const h = s9.help.find(([q]) => q.includes('설정에서 Claude 키를 넣어 주세요'));
  assert.ok(h); assert.equal(h[2], 'sudo pt-keys'); assert.match(h[1], /5단계/); assert.match(h[1], /새로 사지 못해요/);
  assert.match(s9.body.join(' '), /Claude 키를 넣어 주세요[\s\S]*성공이 아니에요/);
  const pk = read('relay/pt-keys');
  assert.match(pk, /ask "3\/5 Claude API 키 \([^"]*꼭/); assert.doesNotMatch(pk, /3\/5 Claude API 키 \(없으면 Enter\)/);
  assert.match(pk, /if \(!out\.claudeKey\) console\.log\("⚠ Claude 키가 없어[^"]*sudo pt-keys/);
  // 빈 칸 Enter = 예전 값 그대로 (안내의 '1·2 는 Enter (그대로 둠)' 이 맞음)
  assert.match(pk, /if \(v\) out\[k\] = v; else if \(typeof old\[k\] === "string" && old\[k\]\) out\[k\] = old\[k\];/);
});

test('🔧 guide 3: 키는 어디서? · 폰 ⚙ 에서 복사 안 됨 → 새로 발급 (출금 끄기 · 허용 IP) · "다시 복사" 없음', () => {
  const st = G.guideSteps('13.124.119.8');
  const k = st.find(s => s.cmds?.includes('sudo pt-keys'));
  const b = k.body.join(' ');
  assert.match(b, /키는 어디서\?/); assert.match(b, /복사가 안 돼요/);
  assert.match(b, /새로 발급[\s\S]*자산조회·주문조회·주문하기만[\s\S]*출금 끄기[\s\S]*허용 IP 13\.124\.119\.8/);
  assert.match(b, /폰 ⚙ 에도 새 키/);
  const wrong = k.help.find(([q]) => q.includes('키가 틀렸다고'));
  assert.doesNotMatch(wrong[1], /다시 복사해서/);
  assert.match(wrong[1], /한 번만 보여요/); assert.match(wrong[1], /새 키를 발급/); assert.match(wrong[1], /출금 끄기/);
  const cl = k.help.find(([q]) => /Claude 키가 없어요/.test(q));
  assert.ok(cl); assert.match(cl[1], /새 키/); assert.match(cl[1], /채팅·메모에 붙여 넣지 마세요/);
  // 폰 ⚙ 키 칸은 password (복사 안 됨) 이라는 전제가 맞음
  const ix = read('app/index.html');
  for (const n of ['bithumbKey', 'bithumbSecret', 'claudeKey']) assert.match(ix, new RegExp(`name="${n}" type="password"`));
});

test('🔧 guide 3: 스냅샷 = Ubuntu-1 (1단계) · 끝에 새 서버 자동 스냅샷 (srv-install 다음 할 일 4) · 키 주의', () => {
  const st = G.guideSteps('13.124.119.8');
  const b1 = st[1].body.join(' ');
  assert.match(b1, /<b>Ubuntu-1<\/b> 누르기 → <b>스냅샷<\/b>/); assert.doesNotMatch(b1, /새 서버\(4GB\) 누르기/);
  assert.match(b1, /남에게 주지 마세요/);
  const b10 = st[10].body.join(' ');
  assert.match(b10, /자동 스냅샷 켜기/); assert.match(b10, /스냅샷엔 키가 있어요[\s\S]*남에게 주지 마세요/);
  assert.match(read('relay/srv-install.sh'), /4\. 라이트세일 → 서버 → 스냅샷 → 자동 스냅샷 켜기/);
  assert.ok(st[1].help.some(([, a]) => /10단계에서 자동 스냅샷/.test(a)));
});

// 🔧 v228 guide 고침 4 (리뷰 3건)
test('🔧 guide 4: 2단계 active 가 아니면 먼저 기다렸다 다시 (설치 중일 수 있음) · 10분 넘으면 그때 새 서버', () => {
  const st = G.guideSteps('13.124.119.8');
  const s2 = st.find(s => s.cmds?.includes('systemctl is-active pt-relay'));
  const b = s2.body.join(' ');
  assert.match(b, /10분이 안 됐으면/); assert.match(b, /5분 기다렸다 다시 붙여 넣기/);
  assert.ok(b.indexOf('5분 기다렸다') < b.indexOf('새 서버를 다시 만들어요'), '기다리기가 다시 만들기보다 먼저');
  assert.doesNotMatch(s2.body.find(t => t.includes('다른 글이 나오면')), /다시 만들기/);
  const h = s2.help.find(([q]) => /active 가 아니에요/.test(q));
  assert.match(h[1], /5분 기다렸다/); assert.match(h[1], /10분이 넘었는데도/);
  assert.ok(h[1].indexOf('기다렸다') < h[1].indexOf('다시 만드세요'));
  assert.equal(h[2], 'sudo tail -n 5 /var/log/cloud-init-output.log');
  // relay/install.sh 는 맨 끝에서야 pt-relay 를 켬 (그 전엔 inactive) → 기다리기가 맞음
  const ins = read('relay/install.sh');
  assert.ok(ins.indexOf('systemctl enable --now pt-relay') > ins.indexOf('caddy_'), '켜기는 caddy 받은 뒤');
  // 비밀 없음
  for (const t of [b, helpText(s2)]) assert.doesNotMatch(t, /secret|비밀번호 넣|키를 붙여/i);
});

test('🔧 guide 4: 2단계에서 SSH 여는 법·붙여넣기를 바로 알려 줌 (3단계를 안 봐도 됨)', () => {
  const st = G.guideSteps('13.124.119.8');
  const s2 = st.find(s => s.cmds?.includes('systemctl is-active pt-relay'));
  const b = s2.body.join(' ');
  assert.doesNotMatch(b, /3단계처럼/);
  assert.match(b, /터미널 모양 단추/); assert.match(b, /SSH 를 사용하여 연결/);
  assert.match(b, /길게 누르기 → <b>붙여넣기<\/b>/); assert.match(b, /ubuntu@/);
  assert.ok(b.indexOf('붙여넣기') < b.indexOf('active'), '붙여넣기 법이 검사보다 먼저');
  assert.ok(s2.help.some(([q]) => /SSH 가 처음/.test(q)));
  st.forEach((s, i) => { assert.equal(s.n, i); assert.equal(s.id, `s${i}`); }); // 번호는 그대로 (✅ 저장 그대로)
});

test('🔧 guide 4: 결재·🚨 알람이 뜨면 안내 창을 닫음 · 안내 안 터치도 자동 절전 시계를 되돌림', () => {
  // closeGuide: 겹친 창이 있으면 닫고 onClose 부름 · 없으면 false
  let closed = 0, loadCb, xCb;
  const listened = [];
  const frDoc = { addEventListener(ev, f) { listened.push(ev); this[ev] = f; } };
  const fr = { contentDocument: frDoc, addEventListener(ev, f) { if (ev === 'load') loadCb = f; } };
  const o = { style: {}, setAttribute() {}, set innerHTML(v) {}, querySelector: q => q === 'iframe' ? fr : { addEventListener(_, f) { xCb = f; } }, remove() { this.gone = true; } };
  let have = null;
  const doc = { getElementById: id => id === 'srv-guide-ov' ? have : null, createElement: () => o, body: { appendChild(e) { have = e; } } };
  let touched = 0;
  G.openGuide(doc, { onClose: () => { closed++; }, onTouch: () => { touched++; } });
  loadCb();
  for (const ev of ['pointerdown', 'touchstart']) assert.ok(listened.includes(ev), ev);
  frDoc.touchstart(); frDoc.pointerdown(); assert.equal(touched, 2);
  assert.equal(G.closeGuide(doc), true); assert.ok(o.gone); assert.equal(closed, 1);
  assert.equal(G.closeGuide({ getElementById: () => null }), false);
  assert.ok(typeof xCb === 'function');
  // main.js: 결재 (dip·confirm 아님) · ui.alert · ui.wake 때 guideAway → closeGuide
  const main = read('app/js/main.js');
  assert.match(main, /function guideAway\(\) \{ try \{ if \(closeGuide\(document\)\)/);
  assert.match(main, /box\.dataset\.id = p\.id; box\.classList\.remove\('hide'\);\n  if \(!p\.dip && !p\.confirm\) guideAway\(\);/);
  assert.match(main, /alert: \(tab = 'office'\) => \{\n    try \{ exitSleep\(\); \} catch \{ \/\* 절전 화면 없음 \*\/ \}\n    guideAway\(\);/);
  assert.match(main, /ui\.wake = \(\) => \{ guideAway\(\); exitSleep\(\); \};/);
});
