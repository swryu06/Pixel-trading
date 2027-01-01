// 🔧 v226.16 검사 고침: 👑 빨리 끄기 · 📰 조사 여러 개·예정된 점검만 알림 · ⚡ 사전 검토 계획 kn 유지 · 💧 김프 100% · 📊 증명 뒤 예전 판단 고정 · 사용 중 표시
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/acecode.js');
const { hardVeto, coinIn } = await import('../../app/js/setups.js');
const { kimchi } = await import('../../app/js/ta.js');
const { waitPlan } = await import('../../app/js/engine-rules.js');
const H = await import('../../app/js/hunt.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('👑 켜진 뒤 진짜 승우와 어긋나면 빨리 꺼짐 (최근 5번 중 2번 다름 · 최근 20번 90% 아래)', () => {
  let tot = 0, worst = 0;
  for (const sd of [1, 2, 3, 4, 5, 6, 7, 8]) {
    S.save('aceShadow', []);
    let seed = sd; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const step = p => {
      const code = { decision: 'BUY', confidence: 70, size_multiplier: 0.5 }, skip = A.aceSkip({ aceCode: true }, code);
      const a = skip ? code : { decision: R() < p ? 'BUY' : 'HOLD', confidence: 70, size_multiplier: 0.5 };
      A.logAce(A.aceRow({ market: 'KRW-X', code, a, skip, need: 60 })); return skip;
    };
    let sk = 0; for (let i = 0; i < 600; i++) if (step(0.97)) sk++;
    assert.ok(sk > 300, `켜짐 ${sk}`);
    let drift = 0; for (let i = 0; i < 400; i++) if (step(0.5)) drift++;
    tot += drift; worst = Math.max(worst, drift);
    assert.equal(A.aceGate(S.load('aceShadow', []), 'BUY').on, false);
  }
  assert.ok(tot / 8 <= 30 && worst <= 60, `어긋난 뒤 코드 대신 매수 평균 ${tot / 8} · 최대 ${worst} (예전 135번)`);
  // 순수 규칙: 200번 창은 95%여도 최근 5번 중 2번 다르면 꺼짐
  const row = o => ({ code: 'BUY', ace: 'BUY', conf: 70, need: 60, probe: false, size: 0.5, codeSize: 0.5, ...o });
  const base = Array.from({ length: 120 }, () => row());
  assert.equal(A.aceGate(base, 'BUY').on, true);
  assert.equal(A.aceGate([...base, row({ ace: 'HOLD' }), row(), row({ ace: 'HOLD' })], 'BUY').on, false);
  assert.equal(A.aceGate([...base, row({ ace: 'HOLD' }), row(), row()], 'BUY').on, true); // 한 번은 그대로
  S.save('aceShadow', []);
});

test('👑 ⚙·현황판 "사용 중" 표시는 실제 켜짐(aceGate)과 같음', () => {
  assert.match(read('app/js/main.js'), /aceGate\(S\.load\('aceShadow', \[\]\), k\)\.on/);
  assert.match(read('app/js/levers.js'), /aceGate\(load\('aceShadow', \[\]\), k\)\.on/);
});

test('📰 조사 여러 개·코인 뒷말도 그 코인 (비트코인에도 · 이더리움에서는 · 수이네트워크) · 긴 이름은 그대로 아님', () => {
  const names = { 'KRW-BTC': '비트코인', 'KRW-BCH': '비트코인 캐시', 'KRW-ETH': '이더리움', 'KRW-ETC': '이더리움 클래식', 'KRW-SUI': '수이', 'KRW-ONT': '온톨로지', 'KRW-ONG': '온톨로지가스' };
  const hv = (m, n, title, nm = names) => hardVeto(m, { news: [{ title, sentiment: '악재' }] }, n, nm);
  assert.match(hv('KRW-BTC', '비트코인', '비트코인에도 상장폐지 우려'), /큰 악재/);
  assert.match(hv('KRW-ETH', '이더리움', '이더리움에서는 해킹 사고 발생'), /큰 악재/);
  assert.match(hv('KRW-BTC', '비트코인', '비트코인과의 연동 지갑 해킹 발생'), /큰 악재/);
  assert.match(hv('KRW-SUI', '수이', '수이네트워크 해킹 발생'), /큰 악재/);
  assert.match(hv('KRW-SUI', '수이', '수이네트워크 해킹 발생', {}), /큰 악재/); // 이름표 없어도 '네트워크'
  assert.equal(hv('KRW-BTC', '비트코인', '비트코인캐시 상장폐지'), ''); // 이름표 '비트코인 캐시' (띄어쓰기 없이 써도)
  assert.equal(hv('KRW-ETH', '이더리움', '이더리움 클래식 투자유의 지정'), '');
  assert.equal(hv('KRW-ONT', '온톨로지', '온톨로지가스 상장폐지'), '');
  assert.equal(coinIn('비트코인골드 소식', 'KRW-BTC', '비트코인', {}), false); // 이름표 없으면 조사·뒷말만
});

test('📰 예정된 정기 점검만 알림 · 실패·체인 정지·장기화·날짜 없는 점검은 큰 악재', () => {
  const run = (title, summary = '') => { const al = []; const r = hardVeto('KRW-SOL', { news: [{ title, summary, market: 'KRW-SOL', sentiment: '중립' }] }, '솔라나', {}, al); return r ? 'veto' : al.length ? 'note' : '-'; };
  assert.equal(run('SOL 출금 중단 – 메인넷 업그레이드 실패로 체인 정지'), 'veto');
  assert.equal(run('솔라나 업그레이드 후 입출금 중단 장기화'), 'veto');
  assert.equal(run('솔라나 입출금 중단 안내', '네트워크 점검'), 'veto');
  assert.equal(run('솔라나 네트워크 점검 입출금 중단, 재개 일정 미정'), 'veto');
  assert.equal(run('솔라나 정기 점검 입출금 중단 지연'), 'veto');
  assert.equal(run('빗썸, 솔라나 네트워크 정기 점검으로 SOL 입출금 일시 중단'), 'note');
  assert.equal(run('솔라나 네트워크 업그레이드 예정, 입출금 일시 중단'), 'note');
  assert.equal(run('솔라나 지갑 점검 입출금 중단 (12월 26일 14:00~16:00)'), 'note');
});

test('⚡ 사전 검토에서 다시 세운 코드 계획: 도착 때도 kn·planSrc·rt 그대로 (배수 학습 · 서진 다시 계획)', () => {
  const kn = { stopX: 1, tgtX: 1, sb: 0.6, tb: 1.2, rt: 0.3 };
  const w = { entry: 1000, plan: { stop_price: 994, target_price: 1012, kn, planSrc: 'BLITZ', rt: 0.3 } };
  const p = waitPlan(w, 1002);
  assert.deepEqual(p.kn, kn); assert.equal(p.planSrc, 'BLITZ'); assert.equal(p.rt, 0.3);
  assert.ok(Math.abs(p.stop_price - 1002 * 0.994) < 1e-9);
  assert.deepEqual(Object.keys(waitPlan({ entry: 1000, plan: { stop_price: 990, target_price: 1020 } }, 1000)).sort(), ['stop_price', 'target_price']); // AI 작전은 그대로
  assert.match(read('app/js/agents.js'), /w\.plan = \{ stop_price: pr\.plan\.stop_price, target_price: pr\.plan\.target_price, \.\.\.\(pr\.plan\.kn \? \{ kn: pr\.plan\.kn, planSrc: pr\.plan\.planSrc, rt: pr\.plan\.rt \?\? null \} : \{\}\) \}/);
});

test('💧 김프: 30~100% 진짜 큰 김프는 남김 (국내 과열 감점) · 100% 넘는 기호 충돌만 버림', () => {
  assert.equal(kimchi(1450 * 100 * 1.45, 1450, 100), 45);
  assert.equal(kimchi(1450 * 100 * 1.9, 1450, 100), 90);
  assert.equal(kimchi(30, 1450, 0.0004), null);
  assert.equal(kimchi(1450 * 100 * 0.001, 1450, 100), -99.9); // 아래쪽은 -100% 밑으로 못 감
});

test('📊 급등 전 기준 증명: 켜진 뒤 새 기준으로 판단한 줄(bu)은 예전 판단 평균에서 뺌 (저절로 꺼졌다 켜지지 않음)', () => {
  const day = 86400e3, t0 = Date.parse('2026-12-01T03:00:00Z');
  const mk = (n, f) => Array.from({ length: n }, (_, i) => ({ t: t0 + Math.floor(i / 8) * day + (i % 8) * 3 * 3600e3, m: 'KRW-X', net: f(i), win: f(i) > 0 ? 1 : 0, cur: 0 }));
  const good = mk(48, i => 0.3 + (i % 4) * 0.1 - 0.05);
  const old = [{ t: t0 + day, ok: 1, net: 0.1 }, { t: t0 + 2 * day, ok: 1, net: -0.2 }];
  assert.equal(H.huntBaseProof({ nrows: good, rows: old }).ok, true);
  const after = Array.from({ length: 20 }, (_, i) => ({ t: t0 + 3 * day + i * 3600e3, ok: 1, bu: 1, net: 0.9 })); // 증명 뒤 새 기준 줄 (좋음)
  const p = H.huntBaseProof({ nrows: good, rows: [...old, ...after] });
  assert.equal(p.ok, true, p.why); assert.equal(p.cN, 2);
  const src = read('app/js/hunt.js');
  assert.match(src, /\.\.\.\(bUse \? \{ bu: 1 \} : \{\}\)/);
  assert.match(src, /\.\.\.\(s\.bu \? \{ bu: 1 \} : \{\}\)/);
});
