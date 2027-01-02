// 🔬 v228.46 분석팀 업그레이드: 📰 뉴스 종류별 실제 영향 · 🧭 시장 상황별 가중치 (그림자 → 증명 → 실전 · 3일 되돌림)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
S.DEFAULT_SETTINGS.meetOne = 'off'; // 🪑 v228.277 새 회의 전 점수 회의 길 시험
const NC = await import('../../app/js/newscat.js');
const RG = await import('../../app/js/regime.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-01T00:00:00Z');
const iso = m => new Date(T0 + m * 20 * 60e3).toISOString();
const reset = () => { mem.clear(); NC._resetNc(); NC._resetNcTeam(); RG._resetRg(); RG._resetRgTeam(); };

// ── 📰 종류 나누기 ─────────────────────────────────────────────
test('📰 낱말 규칙: 한글·영어 · 상장폐지가 상장보다 먼저 · 기찬 태그 먼저 · 뉴스 없으면 null', () => {
  const C = NC.ncOfText;
  assert.equal(C('빗썸 원화 마켓 신규 상장'), 'listing'); assert.equal(C('Binance will list XYZ'), 'listing');
  assert.equal(C('상장폐지 결정'), 'delist'); assert.equal(C('투자 유의 종목 지정'), 'delist'); assert.equal(C('거래지원 종료 안내'), 'delist');
  assert.equal(C('브릿지 해킹으로 300억 탈취'), 'hack'); assert.equal(C('protocol exploit drained'), 'hack');
  assert.equal(C('삼성과 전략적 제휴'), 'partner'); assert.equal(C('토큰 소각 발표'), 'burn'); assert.equal(C('buyback program'), 'burn');
  assert.equal(C('다음 주 대규모 언락'), 'unlock'); assert.equal(C('에어드랍 이벤트'), 'event'); assert.equal(C('SEC 소송'), 'reg');
  assert.equal(C('메인넷 업그레이드'), 'earn'); assert.equal(C('그냥 소식'), 'other'); assert.equal(C(''), null);
  const n = { news: [{ market: 'KRW-A', title: '제휴 발표' }, { market: 'KRW-A', title: '해킹 의혹' }, { market: 'KRW-B', title: '아무 소식', cat: 'burn' }], items: [{ market: 'KRW-C', score: 1, view: '신규 상장 기대', evidence: ['상장'] }, { market: 'KRW-D', score: 0 }] };
  assert.equal(NC.ncOf('KRW-A', n), 'hack', '여러 개면 규칙 순서상 앞 (큰 악재 먼저)');
  assert.equal(NC.ncOf('KRW-B', n), 'burn', '기찬 태그');
  assert.equal(NC.ncOf('KRW-C', n), 'listing', '기사 없으면 기찬 근거 글로');
  assert.equal(NC.ncOf('KRW-D', n), null); assert.equal(NC.ncOf('KRW-E', n), null);
});

test('📰 5·30·60분 실제 수익 (같은 5분봉 · 비용 뺌) · 뉴스 없는 줄은 안 건드림', () => {
  const w = Array.from({ length: 12 }, (_, i) => ({ close: 100 + i }));
  const p = NC.ncRet({ nc: 'listing', price: 100, rt: 0.2 }, w);
  assert.equal(p.n5, -0.2); assert.equal(p.n30, 4.8); assert.equal(p.n60, 10.8);
  const q = NC.ncRet({ price: 100 }, w); assert.equal(q.n5, undefined);
  assert.match(read('app/js/journal.js'), /if \(p\.nc\) \{ try \{ ncRet\(p, w\); \}/);
});

// ── 📰 배우기 · 배수 ───────────────────────────────────────────
const nrow = (m, j, o = {}) => ({ src: 'TEAM', at: iso(m), market: 'KRW-' + j, total: 1, need: 1.5, xr: 0, parts: { NOVA: 1 }, ...o });
test('📰 종류별 평균을 전체 쪽으로 k=8 줄임 · 배수 0.5~1.5 · 부호 안 바뀜 · 해킹은 좋게 안 함', () => {
  const list = [];
  for (let i = 0; i < 16; i++) list.push(nrow(i, 'L', { nc: 'listing', n60: 2, n5: 1 }), nrow(i, 'H', { nc: 'hack', n60: -2 }));
  const L = NC.ncLearn(list);
  assert.equal(L.n, 32); assert.equal(L.all, 0);
  assert.equal(L.cats.listing.est, +((16 * 2) / 24).toFixed(3)); assert.equal(L.cats.listing.n5, 1);
  assert.equal(L.cats.hack.est, -1.333);
  assert.equal(NC.ncScale('listing', 1, L), 1.5, '+ 몫·좋은 종류 → 크게 (위 1.5)');
  assert.equal(NC.ncScale('listing', -1, L), 0.5, '− 몫·좋은 종류 → 작게 (아래 0.5)');
  assert.equal(NC.ncScale('hack', 1, L), 0.5, '해킹 + 몫은 작게');
  assert.equal(NC.ncScale('hack', -1, L), 1.5, '해킹 − 몫은 더 나쁘게');
  // 해킹이 실제로 좋았어도(est > 전체) − 몫을 덜 나쁘게 안 함 · + 몫을 키우지 않음
  const G = { n: 40, all: 0, cats: { hack: { n: 30, est: 2 }, delist: { n: 30, est: 2 } } };
  assert.equal(NC.ncScale('hack', -1, G), 1); assert.equal(NC.ncScale('hack', 1, G), 1); assert.equal(NC.ncScale('delist', -2, G), 1);
  for (const c of [-2, -0.5, 0.5, 2]) for (const cat of NC.NC_CATS) { const s = NC.ncScale(cat, c, L); assert.ok(s >= 0.5 && s <= 1.5); assert.ok(Math.sign(c * s) === Math.sign(c), '부호 그대로'); }
  assert.equal(NC.ncScale('listing', 1, { n: 3, all: 0, cats: L.cats }), 1, '전체 8건 전엔 1');
  assert.equal(NC.ncScale(null, 1, L), 1); assert.equal(NC.ncScale('listing', 0, L), 1);
});

// ── 📰 증명 · 실전 · 되돌림 ────────────────────────────────────
// 회의마다 2후보: 원래 1등(G: total 2, xr g) · 맞춘 점수면 1등(N: total 1.8 + ncD 0.5, xr n)
const meetN = (m, g, n, o = {}) => [nrow(m, 'G', { total: 2, xr: g, ncD: 0 }), nrow(m, 'N', { total: 1.8, xr: n, nc: 'listing', ncD: 0.5, ...o })];
test('📰 증명: 뉴스 후보 30↑ · 회의 1등 차이 평균 + · t>1 → 실전 · 모자라면 그림자', () => {
  reset();
  const cfg = { newsCal: 'auto' };
  const few = Array.from({ length: 20 }, (_, i) => meetN(i, 0, i % 3 ? 1 : -0.5)).flat();
  assert.equal(NC.ncProof(few).n, 20); assert.equal(NC.ncTick(cfg, T0, few), null, '20개면 아직');
  const good = Array.from({ length: 40 }, (_, i) => meetN(i, 0, i % 3 ? 1 : -0.5)).flat();
  const P = NC.ncProof(good); assert.equal(P.n, 40); assert.ok(P.d > 0 && P.t > 1, JSON.stringify(P));
  assert.equal(NC.ncTick({ newsCal: 'shadow' }, T0, good), null, '그림자만이면 안 바꿈');
  const bad = Array.from({ length: 40 }, (_, i) => meetN(i, 1, -1)).flat();
  assert.equal(NC.ncTick(cfg, T0, bad), null, '나쁘면 그대로');
  const tk = NC.ncTick(cfg, T0, good); assert.match(tk.say, /실전/);
  assert.equal(NC.ncState().ph, 'act'); assert.equal(NC.ncAct(cfg, T0), true); assert.equal(NC.ncAct({ newsCal: 'shadow' }, T0), false);
});

test('📰 되돌림: 실전 뒤 뉴스 매수 20번 합 < 0 이고 원래 점수보다 못하면 3일 · 3일 뒤 그 뒤 줄만 다시', () => {
  reset();
  const cfg = {}, at = T0;
  S.save(NC.NC.st, { ph: 'act', at });
  // 실전 줄: 맞춘 점수로 산 줄(N: total 1.8 ≥ 1.5 · xr −1) · 원래였으면 N 은 1.3 이라 안 샀음 · G 는 늘 삼 (xr +0.2)
  const act = Array.from({ length: 20 }, (_, i) => [nrow(i + 1, 'N', { total: 1.8, need: 1.5, xr: -1, nc: 'listing', ncD: 0.5, ncA: 1 }), nrow(i + 1, 'G', { total: 2, need: 1.5, xr: 0.2, nc: 'other', ncD: 0, ncA: 1 })]).flat();
  const rv = NC.revertOf(act.filter(p => p.nc), { flag: 'ncA', delta: p => p.ncD });
  assert.equal(rv.n, 20); assert.ok(rv.sum < 0 && rv.sum < rv.raw, JSON.stringify(rv));
  const tk = NC.ncTick(cfg, at + 9e6, act); assert.match(tk.say, /되돌림/);
  assert.equal(NC.ncState().ph, 'rest'); assert.equal(NC.ncAct(cfg, at + 1e7), false);
  assert.equal(NC.ncTick(cfg, at + 86400e3, act), null, '쉬는 중');
  const later = at + 3 * 86400e3 + 1e7, t2 = NC.ncTick(cfg, later, act); assert.match(t2.say, /쉼 끝/);
  assert.equal(NC.ncState().ph, 'shadow'); assert.ok(NC.ncState().from > at);
  assert.equal(NC.ncProof(act, NC.ncState().from).n, 0, '예전 줄은 다시 안 셈');
  // 합이 + 면 그대로
  reset(); S.save(NC.NC.st, { ph: 'act', at });
  assert.equal(NC.ncTick(cfg, at + 9e6, act.map(p => ({ ...p, xr: 0.3 }))), null);
});

test('📰 점수판 고리: 그림자는 합계 그대로 · 칸(nc·ncD) 기록 · 실전이면 합계에 더함 · ai0·끔은 안 건드림', () => {
  reset();
  const L = []; for (let i = 0; i < 16; i++) L.push(nrow(i, 'L', { nc: 'listing', n60: 2 }), nrow(i, 'O', { nc: 'other', n60: -2 }));
  S.save('preds', L); NC._resetNc();
  const n = { news: [{ market: 'KRW-A', title: '빗썸 신규 상장' }, { market: 'KRW-Z', title: '상장' }], items: [] };
  const mk = () => [{ market: 'KRW-A', total: 2 }, { market: 'KRW-B', total: 1 }, { market: 'KRW-Z', total: 1, ai0: 1 }];
  const b1 = mk(); assert.equal(NC.ncBoard(b1, n, {}, () => 1, T0), 1);
  assert.equal(b1[0].total, 2, '그림자는 합계 그대로'); assert.equal(b1[0].nc, 'listing'); assert.ok(b1[0].ncD > 0); assert.equal(b1[0].ncA, undefined);
  assert.equal(b1[1].nc, undefined); assert.equal(b1[2].nc, undefined, 'ai0 줄 안 건드림');
  assert.deepEqual(NC.ncTeam('KRW-A', T0 + 60e3), { nc: 'listing', ncD: b1[0].ncD });
  assert.deepEqual(NC.ncTeam('KRW-A', T0 + 30 * 60e3), {}, '20분 지나면 안 붙음');
  S.save(NC.NC.st, { ph: 'act', at: T0 });
  const b2 = mk(); NC.ncBoard(b2, n, {}, () => 1, T0);
  assert.equal(b2[0].total, +(2 + b2[0].ncD).toFixed(2)); assert.equal(b2[0].ncA, 1);
  assert.ok(b2[0].ncD <= 0.5 + 1e-9, '±50% 넘지 않음');
  const b3 = mk(); assert.equal(NC.ncBoard(b3, n, { newsCal: 'off' }, () => 1, T0), 0); assert.equal(b3[0].nc, undefined);
  const b4 = mk(); NC.ncBoard(b4, n, { newsCal: 'shadow' }, () => 1, T0); assert.equal(b4[0].total, 2, 'shadow 는 실전이어도 안 더함');
});

// ── 🧭 시장 상황 ───────────────────────────────────────────────
test('🧭 상황 읽기: 급변(BTC 1%·ATR 위 20%) · 추세(ADX 25↑ 같은 방향) · 횡보 · 두 번 연속이어야 바뀜', () => {
  const C = RG.rgClassify;
  assert.equal(C({ adx: 30, atr: 0.5, up: 0.8, br: 70, btc: 1.2 }), 'v');
  assert.equal(C({ adx: 30, atr: 2, up: 0.8, br: 70, btc: 0 }), 'v', '기록 없으면 ATR 1.5% 고정');
  const hist = Array.from({ length: 50 }, (_, i) => i / 10);
  assert.equal(C({ adx: 10, atr: 4.5, up: 0.5, br: 50, btc: 0 }, hist), 'v'); assert.equal(C({ adx: 10, atr: 2, up: 0.5, br: 50, btc: 0 }, hist), 'r');
  assert.equal(C({ adx: 30, atr: 0.5, up: 0.8, br: 70, btc: 0.2 }), 't'); assert.equal(C({ adx: 30, atr: 0.5, up: 0.2, br: 30, btc: 0.2 }), 't', '같이 빠지는 추세');
  assert.equal(C({ adx: 30, atr: 0.5, up: 0.8, br: 30, btc: 0.2 }), 'r', '방향 안 맞으면 횡보');
  assert.equal(C({ adx: 15, atr: 0.5, up: 0.8, br: 70, btc: 0 }), 'r'); assert.equal(C(null), null);
  let s = RG.rgStep({}, 'r'); assert.equal(s.cur, 'r', '처음은 바로');
  s = RG.rgStep(s, 't'); assert.equal(s.cur, 'r'); s = RG.rgStep(s, 'r'); assert.equal(s.cur, 'r'); s = RG.rgStep(s, 't'); assert.equal(s.cur, 'r');
  s = RG.rgStep(s, 't'); assert.equal(s.cur, 't', '두 번 연속');
  s = RG.rgStep(s, 'v'); s = RG.rgStep(s, 'r'); assert.equal(s.cur, 't', '다른 것끼리 번갈아는 안 바뀜');
  const snap = { picks: [{ f: { adx14: 30, atrPct: 0.5, trend1h: 'up' } }, { f: { adx14: 28, atrPct: 0.6, trend1h: 'up' } }, { f: { adx14: 10, atrPct: 0.4, trend1h: 'down' } }], market: { breadthUpPct: 70 } };
  assert.deepEqual(RG.rgInputs(snap, 0.1), { adx: 28, atr: 0.5, up: 0.667, br: 70, btc: 0.1 });
  reset(); assert.equal(RG.rgRead(snap, 0.1, T0), 't'); assert.equal(RG.rgChip(T0 + 60e3), '🧭 추세장');
  assert.equal(RG.rgRead({ ...snap, market: { breadthUpPct: 50 } }, 0.1, T0), 't', '한 번은 그대로'); assert.equal(RG.rgRead({ ...snap, market: { breadthUpPct: 50 } }, 0.1, T0), 'r');
  assert.equal(RG.rgChip(T0 + 4 * 3600e3), '', '3시간 넘게 안 읽으면 칩 없음');
});

// 회의마다 3후보 · 추세장에선 TARO 가 맞고 횡보장에선 DIANA 가 맞음 (전체로는 둘 다 반쯤)
function world(nMeet, seed = 7) {
  let s = seed >>> 0 || 1; const R = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 - 0.5; };
  const out = [];
  for (let m = 0; m < nMeet; m++) { const mg = m % 2 ? 't' : 'r';
    for (let j = 0; j < 3; j++) { const T = Math.round(R() * 8) / 2, D = Math.round(R() * 8) / 2; out.push({ src: 'TEAM', at: iso(m), market: 'KRW-' + j, total: T + D, need: 1, mg, mgD: 0, parts: { TARO: T, DIANA: D, NOVA: 0 }, xr: +((mg === 't' ? T : D) * 0.5 + R() * 0.5).toFixed(3) }); } }
  return out;
}
test('🧭 상황별 배수: 그 상황에서 더 맞는 직원 ↑ · 덜 맞는 직원 ↓ · 0.5~1.5 · 30건 미만이면 1', () => {
  const L = RG.rgLearn(world(80));
  assert.ok(L.w.t.TARO > 1 && L.w.t.DIANA < 1, JSON.stringify(L.w.t));
  assert.ok(L.w.r.DIANA > 1 && L.w.r.TARO < 1, JSON.stringify(L.w.r));
  for (const g of ['t', 'r', 'v']) for (const a of RG.RG_AG) assert.ok(L.w[g][a] >= 0.5 && L.w[g][a] <= 1.5);
  assert.equal(L.w.v.TARO, 1, '급변장 줄 없음'); assert.equal(L.w.t.NOVA, 1, '점수 차이 없는 직원');
  const few = RG.rgLearn(world(16)); assert.equal(few.w.t.TARO, 1, '30건 미만');
});

test('🧭 점수판 고리 · 증명 · 실전 · 되돌림 · 끔', () => {
  reset();
  S.save('preds', world(80)); RG._resetRg();
  const snap = { picks: [{ f: { adx14: 30, atrPct: 0.5, trend1h: 'up' } }, { f: { adx14: 30, atrPct: 0.5, trend1h: 'up' } }], market: { breadthUpPct: 70 } };
  const mk = () => [{ market: 'KRW-A', total: 2 }, { market: 'KRW-B', total: 2 }];
  const con = (m, a) => (a === 'TARO' ? (m === 'KRW-A' ? 1 : -1) : 0);
  const b1 = mk(); assert.equal(RG.rgBoard(b1, snap, 0.1, {}, con, T0), 't');
  assert.equal(b1[0].total, 2, '그림자는 합계 그대로'); assert.ok(b1[0].mgD > 0 && b1[1].mgD < 0); assert.equal(b1[0].mg, 't');
  assert.deepEqual(RG.rgTeam('KRW-A', T0), { mg: 't', mgD: b1[0].mgD });
  assert.equal(RG.rgBoard(mk(), snap, 0.1, { regimeW: 'off' }, con, T0), null);
  // ±1점 한도
  const big = mk(); RG.rgBoard(big, snap, 0.1, {}, () => 50, T0); assert.ok(Math.abs(big[0].mgD) <= 1);
  // 증명 (40줄↑ · 1등 차이 t>1)
  const meet = (m, g, n) => [{ src: 'TEAM', at: iso(m), market: 'KRW-G', total: 2, need: 1.5, xr: g, mg: 'r', mgD: 0 }, { src: 'TEAM', at: iso(m), market: 'KRW-N', total: 1.8, need: 1.5, xr: n, mg: 'r', mgD: 0.5 }];
  const good = Array.from({ length: 25 }, (_, i) => meet(i, 0, i % 3 ? 1 : -0.5)).flat();
  assert.equal(RG.rgProof(good).n, 50); assert.match(RG.rgTick({}, T0, good).say, /실전/); assert.equal(RG.rgAct({}, T0), true);
  const b2 = mk(); RG.rgBoard(b2, snap, 0.1, {}, con, T0); assert.equal(b2[0].total, +(2 + b2[0].mgD).toFixed(2)); assert.equal(b2[0].mgA, 1);
  // 되돌림: 회의 매수 20번 합 < 0 이고 지금 무게보다 못함
  const st = RG.rgState(), act = Array.from({ length: 20 }, (_, i) => [{ src: 'TEAM', at: new Date(st.at + (i + 1) * 60e3).toISOString(), market: 'KRW-N', total: 1.8, need: 1.5, xr: -1, mgD: 0.5, mgA: 1 }, { src: 'TEAM', at: new Date(st.at + (i + 1) * 60e3).toISOString(), market: 'KRW-G', total: 2, need: 1.5, xr: 0.2, mgD: 0, mgA: 1 }]).flat();
  assert.match(RG.rgTick({}, st.at + 9e6, act).say, /되돌림/); assert.equal(RG.rgAct({}, st.at + 1e7), false);
  assert.match(RG.rgLine({}, st.at + 1e7, act), /↩ 쉼/);
  assert.match(RG.rgLine({ regimeW: 'off' }, T0), /끔/);
});

// ── 연결 ───────────────────────────────────────────────────────
test('⚙ 설정 네 곳 · 💾 백업 열쇠 · 📋 장치 현황판 · 사무실 칩 · ☁️ 서버 칩 · 회의 고리 · 엔진·주문 안 건드림', () => {
  const su = read('app/js/settingsui.js'), html = read('app/index.html'), main = read('app/js/main.js'), st = read('app/js/store.js');
  for (const k of ['newsCal', 'regimeW']) {
    const row = su.match(new RegExp(`${k}: \\['proof', '([^']+)', '([^']+)'\\]`)); assert.ok(row, k);
    assert.ok(row[1].length <= 24 && row[2].length <= 40, `${k} ${row[1].length} ${row[2].length}`);
    assert.match(html, new RegExp(`<select name="${k}"><option value="auto">`)); assert.equal(U.formDefault(k), 'auto');
    assert.match(st, new RegExp(`  ${k}: 'auto',`)); assert.equal(S.DEFAULT_SETTINGS[k], 'auto');
  }
  assert.match(main, /for \(const k of \['newsCal', 'regimeW'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = \['shadow', 'off'\]\.includes\(c\[k\]\) \? c\[k\] : 'auto';/);
  assert.match(main, /for \(const k of \['newsCal', 'regimeW'\]\) if \(f\.elements\[k\]\) \{ const v = f\.elements\[k\]\.value; c\[k\] = \['shadow', 'off'\]\.includes\(v\) \? v : 'auto'; \}/);
  assert.match(main, /ncHtml\(engine\.cfg, Date\.now\(\)\) \+ rgHtml\(engine\.cfg, Date\.now\(\)\)/);
  assert.match(main, /\$\('#rgchip'\)/); assert.match(html, /<span id="rgchip" class="rgchip" hidden><\/span>/);
  assert.ok(B.LEVER_KEYS.includes('newsCalSt') && B.LEVER_KEYS.includes('regimeSt'));
  assert.equal(NC.NC.st, 'newsCalSt'); assert.equal(RG.RG.st, 'regimeSt');
  assert.match(read('app/js/srvhost.js'), /rg: \(\(\) => \{ try \{ return cfg\.regimeW === 'off' \? '' : rgChip\(now\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.rgView = typeof M\.rg === 'string'/);
  assert.match(read('app/js/v175.js'), /\.\.\.ncTeam\(market\), \.\.\.rgTeam\(market\)/);
  const ag = read('app/js/agents.js');
  assert.ok(ag.indexOf('ncBoard(board, n, ctx.cfg') < ag.indexOf('  board.sort((a, b) => b.total - a.total);'), '정렬 전에');
  for (const f of ['engine.js', 'broker.js']) assert.ok(!/newscat|regime\.js|ncBoard|rgBoard/.test(read('app/js/' + f)), f);
  const sw = read('app/sw.js'); assert.match(sw, /'js\/newscat\.js'/); assert.match(sw, /'js\/regime\.js'/);
  assert.match(read('app/README.md'), /^## v228\.52 🔬 분석팀 업그레이드 \(📰 뉴스 종류별 실제 영향 · 🧭 시장 상황별 가중치 · 그림자 → 증명 후 실전\)$/m);
  assert.match(NC.ncLine({}, T0, []), /^📰 뉴스 종류 맞춤: 그림자 \(증명 0\/30/); assert.match(NC.ncLine({ newsCal: 'off' }), /끔/);
  assert.match(NC.ncHtml({}), /<p class="note newscat">/); assert.match(RG.rgHtml({}), /<p class="note regime">/);
});

test('☁️ stSlice 에 시장 상황 칩 (서버 모드 같음)', async () => {
  reset();
  const H = await import('../../app/js/srvhost.js');
  S.save(RG.RG.st, { cur: 'v', rAt: Date.now() });
  const e = { st: { positions: [], day: {} }, cfg: {}, equity: () => 0 };
  assert.equal(H.stSlice(e).rg, '🧭 급변장');
  assert.equal(H.stSlice({ ...e, cfg: { regimeW: 'off' } }).rg, '');
});

// 회의 점수판 끝까지 (가짜 AI): 기찬 뉴스 종류 기록 · 그림자면 합계 그대로
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 0.5, adx14: 30, trend1h: 'up', price }, q: 0, sim: null, book: null });
function fakeLLM(picks) {
  return { async ask({ who }) {
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (who === 'NOVA') j = { summary: '뉴스', mood: '', news: [{ title: '빗썸 원화 마켓 신규 상장', market: 'KRW-AAA', url: '' }], items: picks.map((p, i) => ({ market: p.market, score: i ? 0 : 2, view: '좋음', evidence: ['근거'] })) };
    else if (['TARO', 'DIANA', 'LEVI'].includes(who)) j = { summary: who, items: picks.map(p => ({ market: p.market, score: 1, view: '좋음', evidence: ['근거'] })) };
    else if (who === 'ZEN') j = { verdict: 'AVOID', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['sell_pressure'] };
    else return { text: `${who} 의견`, json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
test('🧾 회의 점수판: 뉴스 종류·상황 칸이 붙고 그림자면 합계는 예전과 같음 · 끄면 칸 없음', async () => {
  reset();
  const { runResearch } = await import('../../app/js/agents.js');
  const run = async extra => { const picks = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)]; // 🔧 검사: 상황은 후보 3개↑ 회의에서만 새로 읽음
    return runResearch(fakeLLM(picks), { cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, ...extra }, snap: { picks, market: { breadthUpPct: 70 } }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], needConf: 65,
      newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) }, { say() {}, busy() {}, note() {}, recall: () => [] }); };
  const on = await run({}), off = await run({ newsCal: 'off', regimeW: 'off' });
  const A1 = on.board.find(b => b.market === 'KRW-AAA'), A0 = off.board.find(b => b.market === 'KRW-AAA');
  assert.equal(A1.nc, 'listing'); assert.equal(A1.ncD, 0, '배운 것 없으면 0'); assert.equal(A1.mg, 't');
  assert.equal(A1.total, A0.total, '그림자: 합계 그대로'); assert.equal(A0.nc, undefined); assert.equal(A0.mg, undefined);
  assert.equal(on.board.find(b => b.market === 'KRW-BBB').nc, undefined, '뉴스 없는 코인');
});

// ── 🔧 v228.46 검사 고침 ──────────────────────────────────────
test('🔧 검사 1: 지난 회의 뉴스·상황 칸이 다음 회의(뉴스 없음·끔·상황 못 읽음) 줄에 붙지 않음', () => {
  reset();
  const n1 = { news: [{ market: 'KRW-A', title: '빗썸 신규 상장' }], items: [] }, none = { news: [], items: [] };
  NC.ncBoard([{ market: 'KRW-A', total: 2 }], n1, {}, () => 1, T0);
  assert.equal(NC.ncTeam('KRW-A', T0).nc, 'listing');
  const b = [{ market: 'KRW-A', total: 2 }]; NC.ncBoard(b, none, {}, () => 1, T0 + 10 * 60e3);
  assert.equal(b[0].nc, undefined); assert.deepEqual(NC.ncTeam('KRW-A', T0 + 10 * 60e3), {}, '10분 뒤 뉴스 없는 회의');
  NC.ncBoard([{ market: 'KRW-A', total: 2 }], n1, {}, () => 1, T0 + 11 * 60e3);
  NC.ncBoard([{ market: 'KRW-A', total: 2 }], n1, { newsCal: 'off' }, () => 1, T0 + 12 * 60e3);
  assert.deepEqual(NC.ncTeam('KRW-A', T0 + 12 * 60e3), {}, '끔');
  NC.ncBoard([{ market: 'KRW-A', total: 2 }], n1, {}, () => 1, T0 + 13 * 60e3);
  NC.ncBoard([{ market: 'KRW-A', total: 2, ai0: 1 }], n1, {}, () => 1, T0 + 14 * 60e3);
  assert.deepEqual(NC.ncTeam('KRW-A', T0 + 14 * 60e3), {}, 'AI 밖 줄');
  // 🧭 같은 새는 곳
  const snap = { picks: [0, 1, 2].map(() => ({ f: { adx14: 30, atrPct: 0.5, trend1h: 'up' } })), market: { breadthUpPct: 70 } };
  RG.rgBoard([{ market: 'KRW-A', total: 2 }], snap, 0.1, {}, () => 0, T0);
  assert.equal(RG.rgTeam('KRW-A', T0).mg, 't');
  RG.rgBoard([{ market: 'KRW-A', total: 2 }], snap, 0.1, { regimeW: 'off' }, () => 0, T0 + 60e3);
  assert.deepEqual(RG.rgTeam('KRW-A', T0 + 60e3), {}, '끔');
  RG.rgBoard([{ market: 'KRW-A', total: 2 }], snap, 0.1, {}, () => 0, T0 + 2 * 60e3);
  S.save(RG.RG.st, { ph: 'shadow', from: 0 });
  assert.equal(RG.rgBoard([{ market: 'KRW-A', total: 2 }], { picks: [] }, null, {}, () => 0, T0 + 10 * 60e3), null);
  assert.deepEqual(RG.rgTeam('KRW-A', T0 + 10 * 60e3), {}, '상황 못 읽음');
});

test('🔧 검사 3: 재회의·후보 적은 회의·4분 안 회의는 상황을 새로 읽지 않음 (흔들림 막기·ATR 기록 그대로)', () => {
  reset();
  const calm = { picks: [0, 1, 2].map(() => ({ f: { adx14: 15, atrPct: 0.5, trend1h: 'up' } })), market: { breadthUpPct: 50 } };
  const hot = { picks: [{ f: { adx14: 40, atrPct: 5, trend1h: 'up' } }], market: { breadthUpPct: 50 } };
  const mk = () => [{ market: 'KRW-A', total: 1 }];
  assert.equal(RG.rgBoard(mk(), calm, 0, {}, () => 0, T0), 'r');
  const h0 = RG.rgState().atrH.length;
  for (let i = 1; i <= 3; i++) assert.equal(RG.rgBoard(mk(), hot, 0, {}, () => 0, T0 + i * 10 * 60e3, { step: false }), 'r', '즉시 회의는 저장된 상황만');
  assert.equal(RG.rgState().atrH.length, h0, 'ATR 기록 안 늘어남'); assert.equal(RG.rgState().cand, null);
  // 정기 회의라도 4분 안이면 다시 안 읽음
  const t1 = T0 + 60 * 60e3; assert.equal(RG.rgBoard(mk(), calm, 1.5, {}, () => 0, t1), 'r', '한 번은 그대로');
  assert.equal(RG.rgBoard(mk(), calm, 1.5, {}, () => 0, t1 + 60e3), 'r', '1분 뒤 또 급변 → 안 읽음');
  assert.equal(RG.rgBoard(mk(), calm, 1.5, {}, () => 0, t1 + 5 * 60e3), 'v', '5분 뒤 두 번째 → 바뀜');
  // 회의 고리: 재회의(pr)·후보 3개 미만이면 step 끔
  assert.match(read('app/js/agents.js'), /rgBoard\(board, ctx\.snap, ctx\.btc15 \?\? null, ctx\.cfg, one, Date\.now\(\), \{ step: !pr && ctx\.snap\.picks\.length >= 3 \}\)/);
});

// 회의 끝까지 (가짜 AI · 후보 여러 개)
const runR = async (picks, llm, cfgX = {}, ctxX = {}) => { const { runResearch } = await import('../../app/js/agents.js');
  return runResearch(llm, { cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, ...cfgX }, snap: { picks, market: { breadthUpPct: 70 } }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], needConf: 65,
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), ...ctxX }, { say() {}, busy() {}, note() {}, recall: () => [] }); };
const llmOf = (picks, nova) => ({ async ask({ who }) { let j;
  if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
  else if (who === 'NOVA') j = nova(picks);
  else if (['TARO', 'DIANA', 'LEVI'].includes(who)) j = { summary: who, items: picks.map(p => ({ market: p.market, score: 1, view: '좋음', evidence: ['근거'] })) };
  else if (who === 'ZEN') j = { verdict: 'AVOID', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['sell_pressure'] };
  else return { text: `${who} 의견`, json: null };
  return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' }; } });

test('🔧 검사 2: 📐 자리 후보는 합계와 같은 계산으로 기찬 몫을 봄 (해킹 −2 → 합계엔 −0.6 → 바뀔 몫 −0.3까지)', async () => {
  reset();
  const L = []; for (let i = 0; i < 16; i++) L.push(nrow(i, 'H', { nc: 'hack', n60: -3, parts: { NOVA: -1 } }), nrow(i, 'O', { nc: 'other', n60: 1 }));
  S.save('preds', L); NC._resetNc();
  const picks = [{ ...pick('KRW-AAA', '에이', 1000), su: { id: 'pb', ev: 5 } }, pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
  const r = await runR(picks, llmOf(picks, ps => ({ summary: '뉴스', mood: '', news: [{ title: '브릿지 해킹 탈취', market: 'KRW-AAA', url: '' }], items: ps.map((p, i) => ({ market: p.market, score: i ? 0 : -2, view: '나쁨', evidence: ['해킹'] })) })), { style: 'scalp' }, { snap: { picks, su: true, market: { breadthUpPct: 70 } } });
  const A = r.board.find(b => b.market === 'KRW-AAA');
  assert.ok(A.suD != null, '자리 후보'); assert.equal(A.nc, 'hack');
  assert.ok(A.ncD < 0 && A.ncD >= -0.3 - 1e-9, `합계에 든 기찬 몫(−0.6)의 50% 넘게 못 바꿈: ${A.ncD}`);
  assert.match(read('app/js/agents.js'), /cut = \+\(row\.get\(m\)\?\.bc\?\.cut \|\| \[\]\)\.find\(x => x\[0\] === k\)\?\.\[1\] \|\| 0; return c - cut;/, '🔁 몰림으로 뺀 몫은 빼고');
});

test('🔧 검사 4: AI 밖 후보(ai0)는 회의 중에도 상황 무게로 안 바뀜 (승격된 민재 코드 몫이 있어도)', async () => {
  reset();
  S.save('preds', world(80)); RG._resetRg();
  const picks = Array.from({ length: 8 }, (_, i) => pick('KRW-X' + i, 'x' + i, 1000 + i));
  const r = await runR(picks, llmOf(picks, ps => ({ summary: '뉴스', mood: '', news: [], items: ps.map(p => ({ market: p.market, score: 1, view: '좋음', evidence: ['근거'] })) })), {}, { taroUse: { code: true } });
  const out = r.board.filter(b => b.ai0), inn = r.board.filter(b => !b.ai0);
  assert.ok(out.length >= 1 && inn.length >= 1, 'AI 밖 후보 있음');
  assert.ok(inn.some(b => b.mgD !== 0), '안 후보는 바뀔 몫 있음 (시험이 의미 있음)');
  for (const b of out) { assert.equal(b.mgD, 0, b.market); assert.equal(b.nc, undefined); assert.ok(b.parts.TB != null, '민재 코드 몫은 있음'); }
});
