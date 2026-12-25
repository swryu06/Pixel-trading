// 📱 v228 서버 설치 안내 페이지: 복사 글 = 설치 명령 하나 (srv-install.sh · README 와 같음) · 비밀 없음 · 단계 0~9 · sw.js 캐시 · ✅ 저장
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
  const s3 = h.slice(h.indexOf('id="s3"'), h.indexOf('id="s4"'));
  assert.deepEqual(copies(s3).slice(0, 1), [cmd]);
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

test('🧭 단계 0~9 순서 · 그림 · ✅ · 이럴 땐 · OFF = 전부 매도 · 🆘', () => {
  const st = G.guideSteps('13.124.119.8');
  assert.deepEqual(st.map(s => s.n), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const want = ['준비', '스냅샷', 'SSH', '설치', 'pt-keys', '13.124.119.8', 'pt-check', '서버 모드 켜기', '확인', 'Ubuntu-1'];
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
  assert.ok(h.indexOf('id="s9"') > h.indexOf('id="s8"'));
  assert.match(st[9].body.join(' '), /고정 IP[\s\S]*새 서버/);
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
  assert.match(h, /2\/10 끝/); assert.match(h, /id="s3"[^>]*|class="g-step is-done" id="s3"/);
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
  assert.match(read('app/sw.js'), /^const V = 'pt-v226\.8';$/m);
  const html = read('app/srv-guide.html');
  assert.match(html, /<main id="guide">/); assert.match(html, /import \{ mountGuide \} from '\.\/js\/srvguide\.js'/); assert.match(html, /srv-guide\.css/);
  assert.doesNotMatch(html + read('app/srv-guide.css'), /https?:\/\//);
  const idx = read('app/index.html'), main = read('app/js/main.js');
  assert.ok((idx.match(/data-srv-guide/g) || []).length >= 2);
  assert.match(main, /import \{ openGuide \} from '\.\/srvguide\.js'/); assert.match(main, /closest\?\.\('\[data-srv-guide\]'\)/);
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
