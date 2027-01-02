// 🔍 v228.103 다인 검사원 4명 정리 (대표님 결정): ⚙ inspectPanel 기본 끔 · 한 번 옮기기(ipV2) · 끄면 감사 계산·🎲 표본·ip 기록·감사 말 없음 · 다인은 📝 계획만
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const I = await import('../../app/js/inspect.js');
const P = await import('../../app/js/inspplus.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const L = await import('../../app/js/levers.js');
const JB = await import('../../app/js/jobs.js');
const C = await import('../../app/js/crewnow.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(picks) {
  const calls = [];
  return {
    calls,
    async ask(q) {
      const { who } = q; calls.push(who);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else j = { decision: 'HOLD', confidence: 40, size_multiplier: 1, summary: '관망' };
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const ctx = (insp, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, insp,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
// 진짜 엔진 감사 메서드 (inspect.js methods) 를 쓰는 가짜 엔진 · 회의 묶음(inspM)·저장 키로 계산을 했나 봄
const eng = cfg => { const e = { cfg: { ...S.DEFAULT_SETTINGS, ...cfg }, ui: { say() {} }, reMemo: () => { e.built = (e.built || 0) + 1; return null; } }; Object.assign(e, I.methods); return e; };
const AUDIT_KEYS = ['pt.inspPanel', 'pt.inspRuleOff', 'pt.inspGray', 'pt.inspVetoWin', 'pt.inspLog'];

test('⚙ 기본 끔 · 설정 칸 그대로 (다시 켤 수 있음) · 회색 한 줄 · 새 폰은 옮기기 필요 없음', () => {
  assert.equal(S.DEFAULT_SETTINGS.inspectPanel, 'off'); assert.equal(S.DEFAULT_SETTINGS.ipV2, 1);
  const f = U.FIELDS.inspectPanel; assert.equal(f[0], 'crew'); assert.equal(f[2], '꺼짐 권장: 다른 장치와 겹침'); assert.ok(f[2].length <= 40);
  assert.match(read('app/index.html'), /<select name="inspectPanel"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">끔[^<]*<\/option>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.inspectPanel\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.inspectPanel\) \? c\.inspectPanel : 'off';/);
  assert.match(m, /c\.inspectPanel = \['auto', 'shadow', 'off'\]\.includes\(v\) \? v : 'off';/);
  assert.equal(U.formDefault('inspectPanel'), 'off');
  // 파일은 그대로 (⚙에서 다시 켜면 예전처럼)
  for (const f2 of ['app/js/inspect.js', 'app/js/inspplus.js']) assert.ok(read(f2).length > 1000, f2);
});

test('🔁 한 번 옮기기 (ipV2): 자동·그림자 → 끔 · 한 번만 · 옮긴 뒤 다시 켠 값은 그대로 · 예전 백업도 같은 규칙', () => {
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  assert.equal(S.ipMigrate(store), false, '설정 없으면 안 함');
  for (const was of ['auto', 'shadow', undefined]) {
    ls.set('pt.settings', JSON.stringify({ mode: 'dry', ...(was ? { inspectPanel: was } : {}) }));
    assert.equal(S.ipMigrate(store), true, String(was));
    const v = JSON.parse(ls.get('pt.settings')); assert.equal(v.inspectPanel, 'off'); assert.equal(v.ipV2, 1); assert.equal(v.mode, 'dry');
    assert.equal(S.ipMigrate(store), false, '한 번만');
  }
  ls.set('pt.settings', JSON.stringify({ inspectPanel: 'auto', ipV2: 1 })); assert.equal(S.ipMigrate(store), false);
  assert.equal(JSON.parse(ls.get('pt.settings')).inspectPanel, 'auto', '옮긴 뒤 ⚙에서 다시 켠 값은 그대로');
  // 💾 예전 백업 불러오기
  const pm = new Map([['pt.settings', JSON.stringify({ claudeKey: 'mine' })]]);
  const phone = { getItem: k => pm.get(k) ?? null, setItem: (k, v) => pm.set(k, String(v)), removeItem: k => pm.delete(k), get length() { return pm.size; }, key: i => [...pm.keys()][i] };
  const r = B.restoreBackup({ app: B.BACKUP_APP, v: 1, data: { settings: JSON.stringify({ inspectPanel: 'auto', maxOpen: 3 }), journal: '[]' } }, phone);
  assert.ok(r.ok, JSON.stringify(r)); let v = JSON.parse(pm.get('pt.settings')); assert.equal(v.inspectPanel, 'off'); assert.equal(v.ipV2, 1); assert.equal(v.maxOpen, 3);
  B.restoreBackup({ app: B.BACKUP_APP, v: 1, data: { settings: JSON.stringify({ inspectPanel: 'shadow', ipV2: 1 }), journal: '[]' } }, phone);
  v = JSON.parse(pm.get('pt.settings')); assert.equal(v.inspectPanel, 'shadow', '새 백업은 고른 값 그대로');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.ipV2 >= 1\)\) ipFixS\(o\)/);
});

test('🔍 끄면 계산 없음: 회의 감사(inspPre) · 기록(inspPrep) · 데스크(inspDesk) · 카드 · 📏🌫 도 쉼 · 저장 안 함', () => {
  mem.clear();
  const e = eng({ inspectPanel: 'off', style: 'scalp' }), snap = { at: 1, picks: PICKS, market: {} };
  assert.equal(e.inspPre({ market: 'KRW-AAA' }, snap, { stage: 'pre' }), null);
  assert.deepEqual(e.inspPre({ market: 'KRW-AAA' }, snap, { stage: 'pre', zo: 1 }), { none: 1, why: '⚙ 다인 끔' });
  const res = { market: 'KRW-AAA', ace: { decision: 'BUY', confidence: 90 } };
  const f = e.inspPrep(res, snap); assert.deepEqual(f({ market: 'KRW-AAA', total: 9 }), {}, 'ip 기록 없음'); assert.equal(res.ip, undefined);
  assert.equal(e.inspDesk(PICKS[0]), null); assert.equal(e.inspVeto({ ip: { v: 'N', pv: 1 } }, true), null);
  assert.ok(!e.built && !e.inspM, '회의 묶음(meetBuild) 안 만듦');
  for (const k of AUDIT_KEYS) assert.ok(!mem.has(k), k);
  // 📏🌫 v226.19 도 같이 쉼 (⚙ 칸이 그림자여도)
  for (const k of ['inspRule', 'inspGray']) { assert.equal(P.ydMode({ inspectPanel: 'off', [k]: 'auto' }, k), 'off'); assert.equal(P.ydMode({ inspectPanel: 'auto', [k]: 'auto' }, k), 'auto'); assert.equal(P.ydMode({ inspectPanel: 'auto' }, k), 'shadow'); }
  assert.deepEqual(P.ruleDaily({ inspectPanel: 'off', inspRule: 'auto' }, [], [], Date.now()).ch, []);
  assert.deepEqual(P.grayDaily({ inspectPanel: 'off', inspGray: 'auto' }, []).ch, []); assert.equal(P.grayHalf({ inspectPanel: 'off', inspGray: 'auto' }, { v: 'N', P: 0, C: 0.3 }, 0.25, 0.5), '');
  assert.deepEqual(I.inspKit({ inspectPanel: 'off' }), ['⚙ 끔', '']);
  assert.match(I.inspCard([], { inspectPanel: 'off' }), /⚙ 꺼짐/);
  for (const k of AUDIT_KEYS) assert.ok(!mem.has(k), k);
});

test('🗣 회의: 끄면 🔍 감사 줄·🧮 임시 규칙·못 봐요 줄 없음 · 🎲 표본 없음 · 승우 결재 수 그대로 · 켜면(자동) 예전처럼 말함', async () => {
  const run = async cfg => { mem.clear(); const e = eng(cfg), llm = fakeLLM(PICKS), o = io(); const r = await A.runResearch(llm, ctx((b, x) => e.inspPre(b, { at: 1, picks: PICKS, market: {} }, x), cfg), o); return { e, llm, o, r }; };
  const off = await run({ inspectPanel: 'off' });
  const lines = off.o.said.filter(([a]) => a === 'INSP').map(x => x[1]);
  assert.ok(!lines.some(t => /감사 →|못 봐요|못 봄|🧮 임시 규칙|🚀|💰|🏔|🎭/.test(t)), lines.join('\n'));
  assert.ok(lines.some(t => /📝 회의 순서: 토론 → 다인 계획/.test(t)), '회의 순서 줄은 그대로');
  for (const x of [off.r, ...(off.r.others || [])]) { assert.equal(x.ip, undefined); assert.equal(x.insp, undefined); assert.notEqual(x.reason, 'insp'); assert.ok(!x.cf); }
  assert.ok(!off.llm.calls.includes('ZEN'));
  assert.equal(off.llm.calls.filter(c => c === 'ACE').length, 2, '승우는 후보마다 한 번 (🎲 표본 감사 추가 호출 없음)');
  assert.ok(!off.e.built && !off.e.inspM);
  for (const k of AUDIT_KEYS) assert.ok(!mem.has(k), k);
  // 켜면(⚙ 자동) 예전 길: 🧮 임시 규칙으로 감사 줄 (또는 못 보면 '못 봐요' 줄)
  const on = await run({ inspectPanel: 'auto' });
  assert.ok(on.o.said.some(([a, t]) => a === 'INSP' && /감사 →|다인이 이번엔 못 봐요/.test(t)), on.o.said.map(x => x.join(': ')).join('\n'));
  assert.ok(on.e.built >= 1, '켜면 감사 계산을 함');
});

test('🖥 화면: 다인은 계획만 (감사 꺼짐) · 📋 장치 줄 꺼짐 · 카드 숨김 · 회의 흐름 줄 그대로', () => {
  const cfg = { ...S.DEFAULT_SETTINGS };
  assert.equal(C.crewRows(cfg, C.crewState(null, Date.now())).find(r => r.k === 'INSP').where, '다른 일 (새 회의 검사는 블리츠가드)'); // 🛡 v228.279
  cfg.meetOne = 'off'; // 옛 회의 길의 다인
  const ins = C.crewRows(cfg, C.crewState(null, Date.now())).find(r => r.k === 'INSP');
  assert.equal(ins.where, '매수 회의 (계획만 · 감사 꺼짐)'); assert.ok(ins.buy); assert.doesNotMatch(ins.how, /감사/);
  assert.equal(C.crewRows({ ...cfg, inspectPanel: 'auto' }, C.crewState(null, Date.now())).find(r => r.k === 'INSP').where, '매수 회의 (계획·감사)');
  assert.match(JB.jobOf('INSP', cfg), /^📝 계획만 \(감사 꺼짐/); assert.doesNotMatch(JB.jobOf('INSP', cfg), /🚀💰🏔🎭|🎲/);
  assert.equal(JB.jobOf('INSP', { inspectPanel: 'auto' }), JB.JOBS.INSP.job); assert.equal(JB.jobOf('ACE', cfg), JB.JOBS.ACE.job);
  const rows = L.leverRows(cfg), by = k => rows.find(r => r.key === k);
  for (const k of ['insp', 'inspRule', 'inspGray']) assert.equal(by(k)?.state, 'off', k);
  assert.equal(L.STATE_KO.off, '꺼짐');
  const m = read('app/js/main.js');
  assert.match(m, /function renderInsp\(\) \{ const el = \$\('#inspcard'\); if \(!el\) return; try \{ el\.closest\('\.card'\)\?\.classList\.toggle\('hide', engine\.cfg\?\.inspectPanel === 'off'\);/);
  assert.match(m, /k === 'INSP' && engine\?\.cfg\?\.inspectPanel === 'off' \? `계획만 \(감사 꺼짐/);
  assert.match(read('app/js/floor.js'), /\['다인', '계획'\], \['리스크', '점검'\], \['승우', '결재'\]/);
});

test('📦 버전 · README · 고정 파일 그대로', () => {
  const v = read('app/js/update.js').match(/APP_V = 'v228\.(\d+)'/)[1];
  assert.match(read('app/sw.js'), new RegExp(`pt-v228\\.${v}\\b`));
  const Rd = read('app/README.md'); assert.ok(Rd.includes('\n## v228.') && Rd.includes('🔍 다인 검사원 4명 정리 (감사 끔)'));
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/ipV2|ipMigrate/.test(read(f)), f);
});
