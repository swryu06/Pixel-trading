// 📊 예측 채점 3,000건 출처별 몫 · 💾 예측·시완 기록에 한글 이름 안 남김 · 거래 일지 긴 글은 최근 100건만
import test from 'node:test';
import assert from 'node:assert/strict';
import { capBySource, RETENTION, append, save, load } from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { tuneRows, TUNE } from '../../app/js/tune.js';
import { learnRows, LEARN, xrBands } from '../../app/js/scorelearn.js';
import { sceneIndex, _resetScenes, SCENE } from '../../app/js/scenes.js';
import { tradeRows } from '../../app/js/review.js';

const Q = RETENTION.preds.bySrc, MAX = RETENTION.preds.max;
const count = (list, s) => list.filter(p => p.src === s).length;

// ⚡ 스캘핑 회의 흐름 (15분마다 · 후보 3개): 점수판 3 · 재윤·하준·민재 코드·헌재 각 3 · 민재(0점 아닐 때) 2 · 영민 1 · 기찬 가끔 · 도현·승우 1
function meeting(k, t0) {
  const at = new Date(t0 + k * 15 * 60e3).toISOString(), rows = [];
  for (let c = 0; c < 3; c++) rows.push({ at, market: `KRW-C${c}`, src: 'TEAM', verdict: 'HOLD', total: c, need: 2.5, parts: { TARO: c - 1, DIANA: 1 - c, TAPE: c % 2 }, rk: { r15: c * 0.3 + (k % 5) * 0.1, pos: 30 + c * 20, valX: 1 + c }, ret: null, hit: null, xr: null });
  for (const s of ['DIANA', 'TAPE', 'TARO_CODE', 'LEVI']) for (let c = 0; c < 3; c++) rows.push({ at, market: `KRW-C${c}`, src: s, verdict: 'UP', score: 1, inp: { v: c }, horizonH: 1, ret: null, hit: null });
  for (let c = 0; c < 2; c++) rows.push({ at, market: `KRW-C${c}`, src: 'TARO', verdict: 'UP', score: 1 + c, horizonH: 1, ret: null, hit: null });
  rows.push({ at, market: 'KRW-C0', src: 'VIBE', verdict: 'UP', score: 0.5, horizonH: 1, ret: null, hit: null });
  if (k % 3 === 0) rows.push({ at, market: 'KRW-C1', src: 'NOVA', verdict: 'DOWN', score: -1, horizonH: 1, ret: null, hit: null });
  rows.push({ at, market: 'KRW-C2', src: 'ZEN', verdict: 'HOLD', horizonH: 1, ret: null, hit: null }, { at, market: 'KRW-C2', src: 'ACE', verdict: 'HOLD', horizonH: 1, ret: null, hit: null });
  return rows;
}
// 채점: 1시간(4회의) 지난 줄은 ret, 점수판은 xr 까지
function scoreAll(list, nowK, t0) {
  const cut = t0 + (nowK - 4) * 15 * 60e3;
  for (const p of list) if (Date.parse(p.at) <= cut) { p.ret = 0.3; p.hit = true; if (p.src === 'TEAM') p.xr = +(p.total * 0.1 - 0.1).toFixed(2); }
  return list;
}

test('출처별 몫: 몫을 넘은 출처는 그 출처의 오래된 것부터 · 나머지 자리는 점수판 · 순서 그대로', () => {
  const rows = [...Array.from({ length: 10 }, (_, i) => ({ i, src: 'DIANA' })), ...Array.from({ length: 10 }, (_, i) => ({ i: 10 + i, src: 'TEAM' })), ...Array.from({ length: 4 }, (_, i) => ({ i: 20 + i, src: 'ZEN' }))];
  const out = capBySource(rows, { DIANA: 3, ZEN: 10 }, 12);
  assert.equal(out.length, 12);
  assert.deepEqual(out.filter(r => r.src === 'DIANA').map(r => r.i), [7, 8, 9], '재윤은 최근 3건만');
  assert.equal(count(out, 'ZEN'), 4, '몫 안이면 그대로');
  assert.deepEqual(out.filter(r => r.src === 'TEAM').map(r => r.i), [15, 16, 17, 18, 19], '점수판은 남은 5자리, 최근 것부터');
  assert.ok(out.every((r, k) => k === 0 || r.i > out[k - 1].i), '순서 그대로');
  // 몫 합이 상한보다 작게 정해져 있어 점수판 자리가 늘 남음
  const sum = Object.values(Q).reduce((s, x) => s + x, 0);
  assert.ok(MAX - sum >= 990, `점수판 최소 ${MAX - sum}`);
});

test('스캘핑 회의 400번(100시간): 점수판이 예전(한 통 3000건)의 2배 넘게 남고, 읽는 쪽마다 필요한 만큼 있음', () => {
  const t0 = Date.parse('2026-12-01T00:00:00Z'), N = 400;
  let all = [], capped = [];
  for (let k = 0; k < N; k++) { const m = meeting(k, t0); all.push(...m); capped = capBySource([...capped, ...m], Q, MAX); }
  const old = all.slice(-3000); // 예전: 한 통 3000건
  assert.ok(capped.length <= MAX);
  const team = count(capped, 'TEAM');
  assert.ok(team >= 1100, `점수판 ${team}건 (스캘핑 약 1,100건 이상)`);
  assert.ok(team >= 2 * count(old, 'TEAM'), `예전 ${count(old, 'TEAM')}건의 2배 이상`);
  for (const s of ['DIANA', 'TAPE', 'TARO_CODE', 'LEVI']) assert.equal(count(capped, s), Q[s], `${s} 몫 ${Q[s]}`);
  for (const s of ['TARO', 'VIBE', 'ZEN', 'ACE']) assert.equal(count(capped, s), Q[s]);
  assert.ok(count(capped, 'NOVA') <= Q.NOVA && count(capped, 'NOVA') > 0);
  // 출처마다 가장 최근 기록은 늘 남음
  for (const s of Object.keys(Q).filter(s => s !== 'SIM')) assert.equal(capped.filter(p => p.src === s).at(-1)?.at, all.filter(p => p.src === s).at(-1)?.at, s);
  scoreAll(capped, N, t0);
  // 🔧 자동 조정: 코드 직원마다 채점된 120건 (채점 전 1시간 줄이 있어도)
  for (const s of ['DIANA', 'TAPE', 'TARO_CODE', 'LEVI']) assert.equal(tuneRows(capped, s).length, TUNE.recent, s);
  // 💸 AI 최고점(aiCeil): 최근 200건 창이 다 참
  for (const s of ['TARO', 'VIBE']) assert.ok(capped.filter(p => p.src === s && Number.isFinite(p.score)).length >= 200, s);
  assert.equal(J.aiCeil('TARO', capped), 2);
  // 📐 점수 공식 학습 · 🎓 순위 관문(200건) · 🔁 비슷한 장면(800건 창)
  const lr = learnRows(capped).flatMap(g => g.rows).length;
  assert.ok(lr <= LEARN.last && lr > LEARN.last - 10, `학습 표본 ${lr}`); // 🧪 v226.15 맨 앞 회의가 반쯤 잘리면 그 회의는 뺌
  assert.ok(xrBands(capped).n >= LEARN.last);
  _resetScenes();
  assert.equal(sceneIndex(capped).n, SCENE.last);
  // 직원 성적표(최근 40건) · 도현 관망 이유(200건)
  const st = J.agentStats(capped, null);
  for (const s of ['DIANA', 'TAPE', 'LEVI', 'TARO', 'VIBE']) assert.equal(st[s].n, 40, s);
  assert.ok(capped.filter(p => p.src === 'ZEN' && p.ret != null).length >= 200);
});

test('append: 예측은 출처별 몫으로 자르고, 한글 이름(name)은 안 남김', () => {
  const t0 = Date.parse('2026-12-02T00:00:00Z');
  let pre = [];
  for (let k = 0; k < 200; k++) pre.push(...meeting(k, t0));
  save('preds', pre);
  J.recordPrediction({ at: new Date(t0 + 200 * 15 * 60e3).toISOString(), market: 'KRW-XRP', name: '리플', price: 3000, verdict: 'UP', score: 1, src: 'DIANA', horizonH: 1 });
  const ps = J.preds();
  assert.ok(ps.length <= MAX);
  assert.equal(count(ps, 'DIANA'), Q.DIANA);
  assert.equal(ps.filter(p => p.src === 'DIANA').at(-1).market, 'KRW-XRP');
  assert.equal('name' in ps.at(-1), false, '한글 이름 안 남김');
  assert.equal(ps.at(-1).ret, null);
  // 다른 키는 예전처럼 개수 상한만
  save('asks', Array.from({ length: 300 }, (_, i) => ({ i })));
  const a = append('asks', { i: 300 });
  assert.equal(a.length, 300); assert.equal(a[0].i, 1);
  save('preds', []);
});

test('예전 기록의 한글 이름도 다음 저장 때 지움 (한 줄이라도 남으면 통째로 2바이트 · 몫 안의 오래된 도현·승우·시완 줄은 오래 남음)', () => {
  const old = [{ at: '2026-11-01T00:00:00.000Z', market: 'KRW-XRP', name: '리플', src: 'ZEN', verdict: 'HOLD', ret: 0.1, hit: null },
    { at: '2026-11-01T00:00:00.000Z', market: 'KRW-XRP', name: '리플', src: 'SIM', verdict: 'UP', ret: 0.2, hit: true },
    { at: '2026-11-01T00:00:00.000Z', market: 'KRW-XRP', name: '리플', src: 'TEAM', verdict: 'HOLD', total: 1, ret: 0.1, hit: null }];
  save('preds', old);
  J.recordPrediction({ at: '2026-12-01T00:00:00.000Z', market: 'KRW-ETH', name: '이더리움', price: 1, verdict: 'HOLD', src: 'ACE', horizonH: 1 });
  const ps = J.preds();
  assert.equal(ps.length, 4, '예전 기록은 그대로 (이름만 뺌)');
  assert.deepEqual(ps.map(p => p.src), ['ZEN', 'SIM', 'TEAM', 'ACE']);
  assert.equal(ps[0].ret, 0.1);
  assert.ok(!/[^\u0000-\u00ff]/.test(JSON.stringify(ps)), '예측 기록 전체에 한글 없음 → 글자당 1바이트');
  save('simcal', [{ at: '2026-11-01T00:00:00.000Z', market: 'KRW-XRP', name: '리플', price: 1, stop: 0.5, ret30: 0.1 }]);
  J.recordSimScalp({ picks: [], sim: [{ market: 'KRW-ETH', price: 1, stopPct: 0.6 }] }, '2026-12-01T00:00:00.000Z');
  const sc = load('simcal', []);
  assert.equal(sc.length, 2); assert.equal(sc[0].ret30, 0.1);
  assert.ok(!/[^\u0000-\u00ff]/.test(JSON.stringify(sc)));
  save('preds', []); save('simcal', []);
});

test('시완 채점 기록도 한글 이름 없이 (market 만)', () => {
  save('simcal', []);
  J.recordSimScalp({ picks: [], sim: [{ market: 'KRW-XRP', name: '리플', price: 1000, stopPct: 0.6, stopMap: { recommend: 0.6, rows: [{ stop: 0.6, pNoise20: 20 }] } }] }, '2026-12-01T00:00:00.000Z');
  const r = load('simcal', [])[0];
  assert.equal(r.market, 'KRW-XRP');
  assert.equal('name' in r, false);
  assert.ok(!/[^\u0000-\u00ff]/.test(JSON.stringify(load('simcal', []))), '한글이 없으면 폰 저장소에서 글자당 1바이트');
  save('simcal', []);
});

test('거래 일지: 최근 100건만 긴 글 다 남기고, 그 전은 앞 40자(점수)만 · 복기 점수 줄은 그대로', () => {
  save('journal', []);
  const long = '가'.repeat(200);
  const trade = i => ({ at: new Date(Date.parse('2026-12-01T00:00:00Z') + i * 60e3).toISOString(), market: 'KRW-XRP', name: '리플', pct: i % 2 ? 0.5 : -0.3, pnl: 1, mode: 'live', why: 'stop', holdMin: 5,
    thesis: long, invalidation: long, views: { TARO: `${i % 2 ? 2 : 0}점 ${long}`, VIBE: `risk_on · 1점 ${long}`, BULL: long, BEAR: '', NOVA: '' }, ent: { pos: 80 } });
  for (let i = 0; i < 105; i++) J.logTrade(trade(i));
  const ts = J.trades();
  assert.equal(ts.length, 105);
  for (const t of ts.slice(0, 5)) {
    assert.equal(t.thesis.length, J.JOURNAL_TEXT.cut); assert.equal(t.invalidation.length, J.JOURNAL_TEXT.cut);
    assert.equal(t.views.BULL.length, J.JOURNAL_TEXT.cut);
    assert.match(t.views.TARO, /^[02]점 가/); assert.match(t.views.VIBE, /^risk_on · 1점/);
    assert.equal(t.views.BEAR, ''); assert.equal(t.ent.pos, 80); assert.equal(t.name, '리플', '거래 일지엔 이름 그대로');
  }
  for (const t of ts.slice(5)) { assert.equal(t.thesis, long); assert.equal(t.views.BULL, long); }
  // 📚 복기: 민재 점수 +1.5 이상 줄은 줄인 거래까지 다 셈 (의견 앞 'N점')
  const row = tradeRows(ts).find(r => r.id === 'v:TARO:hi');
  assert.equal(row.n, ts.filter((_, i) => i % 2).length);
  // 이미 줄인 거래는 다시 안 바뀜 (같은 객체)
  const c = J.compactTrade(ts[0]);
  assert.equal(c, ts[0]);
  assert.ok(JSON.stringify(ts.slice(0, 5)).length < JSON.stringify(ts.slice(5, 10)).length / 2, '줄인 거래는 절반 아래');
  save('journal', []);
});
