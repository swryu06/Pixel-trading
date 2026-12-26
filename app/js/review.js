// 📚 매도 복기 회의 → 직원별 개인 수칙
//  매도가 끝날 때마다 검사해서, 지난 복기 뒤 새로 끝난 거래가 REVIEW.every 개 이상이면 승우(대표)가 복기합니다 (AI 1번, Sonnet).
//  운에 휘둘리지 않게: 승우는 새 거래만이 아니라 "전체 누적 통계"(코드가 조건별로 미리 계산, 0원)를 보고 수칙 후보를 내고,
//  코드가 전체 기록으로 다시 확인해서 표본·차이가 충분한 수칙만 '적용'합니다. 모자라면 '관찰 중'으로만 둡니다.
//  🎲 줄이 60개 넘게 훑어지니 우연히 튄 줄을 거르게: 거래 줄은 Welch t ≥ 2.5 + 앞뒤 절반 모두 같은 방향, 예측 줄은 나머지 예측과의 z ≥ 2.5.
//  결과로 정해지는 줄(어떻게 팔았나·10분 안에 끝남)은 참고만, 수칙 근거로는 못 씀 (매도 회의 정리·절반만 WATCH 수칙 근거 가능).
//  새로 확실해진 줄도, 내릴 수칙도 없으면 승우를 안 부르고 건너뜀 (AI 0원).
//  복기 때마다 전체 기록으로 다시 확인해서 더는 맞지 않는 수칙은 자동으로 내립니다.
//  수칙은 판단 습관만 바꿉니다. 손절·크기·한도 같은 숫자 규칙은 코드가 지키므로 그런 수칙은 버립니다.
import { load, save } from './store.js';
import { trades, preds } from './journal.js';
import { nameOf } from './names.js';
import { NG_RULE } from './numground.js'; // 📏 v206 수치 근거만 (고정 지시문 한 줄)
import { addWrong, coolUntil } from './wrongnote.js'; // 📕 v189 틀린 수정 오답노트 · 30일 쉼

export const REVIEW = { every: 3, maxPerDay: 6, idleMin: 120, perAgent: 3, minN: 10, minGap: 0.25, predMinN: 20, predHitGap: 10, keepWatch: 20, tMin: 2.5, zMin: 2.5 };
export const REVIEW_MODEL = 'claude-sonnet-5-6'; // 🧠 v226.17 Sonnet 5.6 (수빈 CHIEF 도 같은 모델)
export const RULE_AGENTS = ['TARO', 'NOVA', 'DIANA', 'VIBE', 'LEVI', 'TAPE', 'BULL', 'BEAR', 'ZEN', 'BLITZ', 'AGGR', 'NEUT', 'CONS', 'WATCH', 'ACE'];
const ANALYST = ['TARO', 'NOVA', 'DIANA', 'LEVI', 'TAPE'];
const SIT_KO = { surge: '30분 새 1% 넘게 급등한 뒤', far_vwap: 'VWAP보다 0.8% 넘게 위', overheat: '5분봉 RSI 68 이상(과열)', breakout: '박스 돌파', late_breakout: '늦은 박스 돌파', trend_down_1h: '1시간 추세 하락' };
const VIA_KO = { meet: '정기 회의', wait: '눌림 대기 작전', wbreak: '돌파 대기 작전', upbit: '업비트 선행', box: '박스 돌파 회의', probe: '맛보기', scout: '선발대', timing: '타이밍 맛보기', early: '앞당긴 회의', fast: '⚡ 빠른 돌파 매수', rescue: '🔍 구조 매수' };
const WHY_KO = { stop: '손절', target: '익절', trailstop: '추적 익절', scalptime: '20분 점검 정리', scalpmax: '60분 정리', meetsell: '매도 회의 정리', meethalf: '매도 회의 절반', autoend: '오토 종료 정리' };
const REG_KO = { risk_on: '위험 선호 날', neutral: '중립 날', risk_off: '위험 회피 날' };
// 숫자 규칙(손절·크기·한도)을 바꾸려는 수칙은 버림: 그건 코드 몫
const NUMERIC_RULE = /손절.{0,6}(넓|늘|키|올리지|낮추)|크기.{0,6}(늘|키|최대)|한도|레버리지|물타기/;

export const reviewState = () => load('review', { last: '', day: '', count: 0, log: [] });
export const rules = () => load('rules', []);
const ruleId = () => 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const avg = a => a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2) : null;
const kstHour = iso => (new Date(iso).getUTCHours() + 9) % 24;
const scoreOf = v => { const m = String(v || '').match(/^(-?\d+(?:\.\d+)?)점/); return m ? +m[1] : null; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
// 결과로 정해지는 줄 (어떻게 팔았나·10분 안에 끝남): 결과 그 자체라 늘 '맞아 보임' → 참고만, 수칙 근거로는 못 씀
//  예외: 매도 회의 정리·절반은 매도 회의를 여는 WATCH 수칙의 근거로만 씀
const WATCH_ROWS = new Set(['why:meetsell', 'why:meethalf']);
export const isOutcomeRow = id => String(id).startsWith('why:') || id === 'hold:short';
export const outcomeOnly = (id, agent) => isOutcomeRow(id) && !(agent === 'WATCH' && WATCH_ROWS.has(id));
// Welch t: 두 묶음 평균 차이 / 표준오차. 값이 다 같아도 무한대로 안 튀게 표준편차 하한 0.1%p
const SD_FLOOR = 0.1;
const welchT = (a, b) => {
  if (a.length < 2 || b.length < 2) return null;
  const ma = mean(a), mb = mean(b);
  const v = (xs, m) => Math.max(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1), SD_FLOOR ** 2);
  return +((ma - mb) / Math.sqrt(v(a, ma) / a.length + v(b, mb) / b.length)).toFixed(2);
};
// 시간 순 절반 하나에서의 차이 (조건 3건·나머지 3건 미만이면 null)
const halfGap = (half, f) => {
  const inn = half.filter(f).map(t => t.pct), out = half.filter(t => !f(t)).map(t => t.pct);
  return inn.length >= 3 && out.length >= 3 ? +(mean(inn) - mean(out)).toFixed(2) : null;
};
// 두 비율 z (합친 비율로 표준오차)
const twoPropZ = (h1, n1, h2, n2) => {
  if (!n1 || !n2) return null;
  const p = (h1 + h2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  return se > 0 ? +((h1 / n1 - h2 / n2) / se).toFixed(2) : null;
};

// 지난 복기 뒤 새로 끝난 거래 (중복 없이)
export const newTrades = (st = reviewState(), list = trades()) => list.filter(t => t.mode !== 'hand' && !t.gone && t.at > (st.last || '')); // 🧹 '수동 정리'는 복기에 안 씀

// 거래 조건별 누적 통계 (코드 계산). 각 줄: 그 조건에 해당한 거래 vs 나머지
export function tradeRows(list = trades()) {
  const ts = list.filter(t => t.mode !== 'hand' && !t.gone && Number.isFinite(t.pct));
  const conds = [];
  const add = (id, label, f) => conds.push({ id, label, f });
  for (const [k, ko] of Object.entries(SIT_KO)) add(`sit:${k}`, `${ko}에 산 거래`, t => (t.sit || []).includes(k));
  for (const [k, ko] of Object.entries(VIA_KO)) add(`via:${k}`, `${ko}로 산 거래`, t => (t.via || 'meet') === k || (k === 'scout' && t.scout) || (k === 'probe' && t.probe));
  for (const [k, ko] of Object.entries(WHY_KO)) add(`why:${k}`, `${ko}로 판 거래`, t => t.why === k);
  for (const [k, ko] of Object.entries(REG_KO)) add(`reg:${k}`, `${ko}에 산 거래`, t => t.regime === k);
  add('fast:1', '⭐ 빠른 길(토론·판정 생략)로 산 거래', t => t.fast === true);
  add('gap:hi', '후보 점수가 기준 +1.5 이상(⭐)', t => Number.isFinite(t.gap) && t.gap >= 1.5);
  add('gap:lo', '후보 점수가 기준 근처(0~+1.5)', t => Number.isFinite(t.gap) && t.gap >= 0 && t.gap < 1.5);
  add('conf:hi', '승우 확신 70 이상', t => t.conf >= 70);
  add('conf:lo', '승우 확신 60 미만', t => t.conf != null && t.conf < 60);
  add('hold:short', '10분 안에 끝난 거래', t => t.holdMin <= 10);
  // 산 시각 = 판 시각 - 들고 있던 분 (없으면 판 시각). 숫자(ms)로: 시각이 깨진 기록 하나로 복기 전체가 멈추지 않게 (toISOString 은 오류를 냄)
  const buyAt = t => Number.isFinite(t.holdMin) ? Date.parse(t.at) - t.holdMin * 60e3 : t.at;
  for (const [a, b] of [[0, 6], [6, 12], [12, 18], [18, 24]]) add(`hour:${a}`, `${a}~${b}시(한국)에 산 거래`, t => { const h = kstHour(buyAt(t)); return h >= a && h < b; });
  for (const a of ANALYST) {
    add(`v:${a}:hi`, `${nameOf(a)} 점수가 +2점 가까이인 코인`, t => scoreOf(t.views?.[a]) >= 1.5);
    add(`v:${a}:lo`, `${nameOf(a)} 점수가 0점 이하인 코인`, t => { const s = scoreOf(t.views?.[a]); return s != null && s <= 0; });
  }
  const all = ts.map(t => t.pct);
  // 시간 순 앞 절반·뒤 절반: 둘 다 같은 방향이어야 '요즘도 맞는' 패턴
  const byAt = [...ts].sort((x, y) => (x.at > y.at) - (x.at < y.at)), h1 = byAt.slice(0, byAt.length >> 1), h2 = byAt.slice(byAt.length >> 1);
  return conds.map(c => {
    const inn = ts.filter(c.f), out = ts.filter(t => !c.f(t));
    const a = avg(inn.map(t => t.pct)), b = avg(out.map(t => t.pct));
    return { id: c.id, label: c.label, n: inn.length, avg: a, win: inn.length ? Math.round(inn.filter(t => t.pct > 0).length / inn.length * 100) : null, rest: b, gap: a != null && b != null ? +(a - b).toFixed(2) : null, all: avg(all),
      t: welchT(inn.map(t => t.pct), out.map(t => t.pct)), g1: halfGap(h1, c.f), g2: halfGap(h2, c.f) };
  });
}
// 애널리스트 예측 조건별 통계 (예측 채점 기록, 표본이 훨씬 많음): 점수대별 실제 수익·적중
export function predRows(list = preds()) {
  const out = [];
  for (const a of ANALYST) {
    const ps = list.filter(p => p.src === a && p.ret != null && !p.expired && Number.isFinite(p.score));
    const hits = x => { const h = x.filter(p => p.hit != null); return [h.filter(p => p.hit).length, h.length]; };
    const hitOf = x => { const [h, n] = hits(x); return n ? Math.round(h / n * 100) : null; };
    const base = hitOf(ps);
    for (const [k, ko, f] of [['up2', '+2점 가까이(강한 상승)', p => p.score >= 1.5], ['up1', '+0.5~1.5점(약한 상승)', p => p.score > 0 && p.score < 1.5], ['dn', '0점 아래(하락)', p => p.score < 0]]) {
      const x = ps.filter(f), rest = ps.filter(p => !f(p));
      // 이 점수대 적중 vs 이 직원의 나머지 예측 적중 (평소엔 이 줄도 섞여 있어 차이가 작아 보임)
      out.push({ id: `p:${a}:${k}`, agent: a, label: `${nameOf(a)} 예측 ${ko}`, n: x.length, avg: avg(x.map(p => p.ret)), hit: hitOf(x), base, restHit: hitOf(rest), z: twoPropZ(...hits(x), ...hits(rest)) });
    }
  }
  return out;
}
// 수칙의 근거 줄이 지금 전체 기록으로도 충분한가 (표본·차이·우연 아님·앞뒤 절반 같은 방향). agent: 그 수칙을 받을 직원
//  never: 결과로 정해지는 줄이라 앞으로도 근거가 될 수 없음
export function verifyRow(row, agent) {
  if (!row) return { ok: false, why: '없는 통계 줄' };
  if (row.id.startsWith('p:')) {
    if (row.n < REVIEW.predMinN) return { ok: false, why: `예측 ${row.n}/${REVIEW.predMinN}건` };
    if (row.hit == null || row.restHit == null || Math.abs(row.hit - row.restHit) < REVIEW.predHitGap) return { ok: false, why: `적중 차이 ${row.hit ?? '—'}% vs 나머지 ${row.restHit ?? '—'}% (${REVIEW.predHitGap}%p 미만)` };
    if (row.z == null || Math.abs(row.z) < REVIEW.zMin) return { ok: false, why: `우연일 수 있음 (z ${row.z ?? '—'}, ${REVIEW.zMin} 미만)` };
    return { ok: true, why: `예측 ${row.n}건 · 적중 ${row.hit}% vs 나머지 ${row.restHit}% (z ${row.z})` };
  }
  if (outcomeOnly(row.id, agent)) return { ok: false, why: '결과로 정해지는 줄이라 수칙 근거로 못 씀', never: true };
  if (row.n < REVIEW.minN) return { ok: false, why: `거래 ${row.n}/${REVIEW.minN}건` };
  if (row.gap == null || Math.abs(row.gap) < REVIEW.minGap) return { ok: false, why: `차이 ${row.gap ?? '—'}%p (${REVIEW.minGap}%p 미만)` };
  if (row.t == null || Math.abs(row.t) < REVIEW.tMin) return { ok: false, why: `우연일 수 있음 (t ${row.t ?? '—'}, ${REVIEW.tMin} 미만)` };
  if (row.g1 == null || row.g2 == null) return { ok: false, why: `앞뒤 절반 중 표본 부족 (절반마다 조건 3건·나머지 3건 필요)` };
  if (Math.sign(row.g1) !== Math.sign(row.gap) || Math.sign(row.g2) !== Math.sign(row.gap)) return { ok: false, why: `앞뒤 절반 방향이 다름 (앞 ${row.g1} · 뒤 ${row.g2}%p)` };
  return { ok: true, why: `거래 ${row.n}건 · 평균 ${row.avg}% vs 나머지 ${row.rest}% (t ${row.t}, 앞뒤 절반 같은 방향)` };
}
// 어떤 직원에게든 근거가 되는 줄인가
const passAny = r => RULE_AGENTS.some(a => verifyRow(r, a).ok);
// 새로 확실해진 줄: 기준을 넘었는데 아직 (내리지 않은) 수칙의 근거가 아닌 줄
export const newEvidence = (rows, list = rules()) => { const held = new Set(list.filter(r => r.status !== 'dropped').map(r => r.row)); return rows.filter(r => !held.has(r.id) && passAny(r)); };
const rowText = r => (r.id.startsWith('p:')
  ? `[${r.id}] ${r.label}: ${r.n}건 · 1시간 뒤 평균 ${r.avg ?? '—'}% · 적중 ${r.hit ?? '—'}% (나머지 ${r.restHit ?? '—'}% · z ${r.z ?? '—'})`
  : `[${r.id}] ${r.label}: ${r.n}건 · 평균 ${r.avg ?? '—'}% · 승률 ${r.win ?? '—'}% · 나머지 평균 ${r.rest ?? '—'}% · t ${r.t ?? '—'}${isOutcomeRow(r.id) ? ` (결과로 정해지는 줄 · 참고만${WATCH_ROWS.has(r.id) ? ', WATCH만 근거 가능' : ''})` : ''}`) + (passAny(r) ? ' ✓' : '');
const tradeText = t => `${t.at.slice(5, 16).replace('T', ' ')} ${t.name || t.market} ${t.pct >= 0 ? '+' : ''}${t.pct}% · ${VIA_KO[t.via || 'meet'] || t.via}${t.scout ? '(선발대)' : ''}${t.fast ? '(⭐빠른 길)' : ''} → ${WHY_KO[t.why] || t.why} · ${t.holdMin}분 · 최고 ${t.maxPct ?? '—'}% · 상황 ${(t.sit || []).map(s => SIT_KO[s] || s).join(',') || '없음'} · 분위기 ${t.regime || '—'} · 확신 ${t.conf ?? '—'}${t.views ? ` · 의견 ${Object.entries(t.views).filter(([, v]) => v).map(([a, v]) => `${a} ${String(v).slice(0, 50)}`).join(' / ')}` : ''}`;

// 적용 중 수칙 (회의 지시문용): 직원마다 최대 perAgent 개
export const activeRules = (agent, list = rules()) => list.filter(r => r.agent === agent && r.status === 'active').slice(0, REVIEW.perAgent);

// 📕 v189 쉼 열쇠: 같은 직원 · 같은 근거 줄
export const rvKey = r => `rv:${r.agent}|${r.row}`;
// 📕 자동으로 내린 적용 수칙 → 틀린 수정 한 줄 (row: 지금 근거 줄 통계)
export function rvWrong(r, row, now = Date.now()) {
  return { k: rvKey(r), src: 'rv', id: r.id, ko: `${nameOf(r.agent)} 수칙: ${r.text}`, c: r.label || r.row, on: Date.parse(r.at) || null, off: now,
    n: row?.n ?? null, g0: Number.isFinite(r.gap0) ? r.gap0 : null, g1: row?.gap ?? null, ...(Number.isFinite(row?.t) ? { t: row.t } : {}), why: r.droppedWhy || '다시 확인하니 근거가 약해짐' };
}
// 다시 확인: 전체 기록으로 근거 줄을 다시 계산해서 적용/관찰 상태를 갱신 (맞지 않게 된 적용 수칙·결과 줄에 걸린 관찰 수칙은 내림)
export function recheck(list = rules(), rows = null, now = new Date().toISOString()) {
  const R = rows || [...tradeRows(), ...predRows()];
  const by = Object.fromEntries(R.map(r => [r.id, r]));
  const changes = [];
  for (const r of list) {
    if (r.status === 'dropped') continue;
    const v = verifyRow(by[r.row], r.agent);
    r.check = v.why; r.checkedAt = now;
    if (r.status === 'active' && !v.ok) { r.status = 'dropped'; r.droppedWhy = `전체 기록으로 다시 보니 근거가 약해짐 (${v.why})`; changes.push(['drop', r]); }
    else if (r.status === 'watch' && v.never) { r.status = 'dropped'; r.droppedWhy = v.why; changes.push(['drop', r]); }
    else if (r.status === 'watch' && v.ok && activeRules(r.agent, list).length < REVIEW.perAgent && !coolUntil(rvKey(r), Date.parse(now) || Date.now())) { r.status = 'active'; if (Number.isFinite(by[r.row]?.gap)) r.gap0 = by[r.row].gap; changes.push(['up', r]); } // 📕 30일 쉬는 수칙은 관찰만
  }
  // 관찰 중은 너무 오래 쌓이지 않게
  const watch = list.filter(r => r.status === 'watch');
  const dropW = new Set(watch.slice(0, Math.max(0, watch.length - REVIEW.keepWatch)));
  return { list: list.filter(r => !dropW.has(r) && !(r.status === 'dropped' && Date.parse(now) - Date.parse(r.at) > 14 * 86400e3)), changes };
}

// 승우 복기 회의 요청 (AI 1번)
export function reviewReq(fresh, rows, current) {
  const shown = rows.filter(r => r.n >= 3).map(rowText).join('\n');
  const cur = RULE_AGENTS.map(a => { const x = current.filter(r => r.agent === a && r.status !== 'dropped'); return x.length ? `${a}: ${x.map(r => `{${r.id}} ${r.text} [근거 ${r.row} · ${r.status === 'active' ? '적용 중' : '관찰 중'} · ${r.check || ''}]`).join(' / ')}` : ''; }).filter(Boolean).join('\n') || '(아직 없음)';
  return {
    system: `당신은 '픽셀 트레이딩 펌' 대표 승우(ACE)입니다. 매도가 끝나 복기 회의를 엽니다. 목표는 직원들이 감정·쏠림 없이 기록대로 판단하는 기계가 되도록 직원별 '개인 수칙'을 고치는 것입니다.
규칙:
- 거래 한두 개의 운에 휘둘리지 마세요. 수칙은 반드시 아래 "누적 통계" 줄 하나를 근거(row)로 고르고, 그 줄이 보여 주는 패턴만 말하세요. 새 거래는 요즘 달라진 점을 확인하는 용도입니다.
- 수칙은 그 직원의 판단 습관입니다. 예) "1시간 하락 추세 코인엔 +2점을 주지 말 것", "과열(RSI 68↑) 코인은 근거가 아주 강할 때만 매수 주장". 손절 폭·주문 크기·하루 한도 같은 숫자 규칙은 코드가 지키므로 쓰지 마세요.
- 직원마다 적용 수칙은 최대 ${REVIEW.perAgent}개입니다. 더 나은 수칙이 있으면 약한 것을 drop 하고 add 하세요. 효과 없어 보이는 기존 수칙은 drop 하세요. 바꿀 게 없으면 changes 는 비워도 됩니다.
- 코드가 근거 줄을 전체 기록으로 다시 확인해서, 표본(거래 ${REVIEW.minN}건·예측 ${REVIEW.predMinN}건)·차이가 충분하고 우연이 아닐 때(거래 줄 |t|≥${REVIEW.tMin} + 시간 순 앞·뒤 절반 모두 같은 방향, 예측 줄 |z|≥${REVIEW.zMin})만 적용하고, 아니면 '관찰 중'으로 둡니다. 끝에 ✓ 붙은 줄이 지금 이 기준을 넘은 줄입니다.
- '결과로 정해지는 줄'(어떻게 팔았나·10분 안에 끝남)은 결과 그 자체라 참고만 하고 근거로 고르지 마세요. 매도 회의 정리·절반 줄만 WATCH 수칙의 근거로 쓸 수 있습니다.
- 수칙 문장은 그 직원에게 직접 말하듯 한 문장(50자 안팎). summary 는 대표님 화면에 뜨는 복기 결론 한두 문장.
직원 키: TARO 민재(차트) · NOVA 기찬(뉴스) · DIANA 재윤(수급) · VIBE 영민(심리·시장 분위기) · LEVI 헌재(파생) · TAPE 하준(체결·호가) · BULL 강혁(매수 주장) · BEAR 동헌(반대 주장) · ZEN 도현(판정) · BLITZ 성안(트레이더·가격) · AGGR 태오 · NEUT 서진 · CONS 민호(리스크팀) · WATCH 지훈(매도 회의) · ACE 승우(최종 결정).
${NG_RULE}`,
    user: `[이번에 복기할 새 거래 ${fresh.length}건]\n${fresh.map(tradeText).join('\n')}\n\n[누적 통계: 전체 기록, 코드 계산]\n${shown || '(아직 표본 부족)'}\n\n[지금 직원 수칙]\n${cur}`,
    schema: { type: 'object', additionalProperties: false, required: ['summary', 'changes'], properties: {
      summary: { type: 'string' },
      changes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['action', 'agent', 'row', 'text', 'drop_id'], properties: {
        action: { type: 'string', enum: ['add', 'drop'] }, agent: { type: 'string', enum: RULE_AGENTS }, row: { type: 'string' }, text: { type: 'string' }, drop_id: { type: 'string' },
      } } },
    } },
    effort: 'medium', maxTokens: 6000, model: REVIEW_MODEL,
  };
}

// 승우 답 적용: 근거 줄 확인 → 적용/관찰, 숫자 규칙·없는 줄은 버림. 돌려줌: { list, applied: [[kind, rule, why]] }
export function applyReview(out, list, rows, at = new Date().toISOString()) {
  const by = Object.fromEntries(rows.map(r => [r.id, r]));
  const applied = [];
  for (const c of out?.changes || []) {
    if (c.action === 'drop') {
      const r = list.find(x => x.id === c.drop_id && x.status !== 'dropped');
      if (r) { r.status = 'dropped'; r.droppedWhy = '복기 회의에서 내림'; applied.push(['drop', r, '']); }
      continue;
    }
    const text = String(c.text || '').trim().slice(0, 120);
    if (!text || !RULE_AGENTS.includes(c.agent)) continue;
    if (NUMERIC_RULE.test(text)) { applied.push(['reject', { agent: c.agent, text }, '숫자 규칙은 코드 몫']); continue; }
    const row = by[c.row];
    if (!row) { applied.push(['reject', { agent: c.agent, text }, `없는 통계 줄(${c.row})`]); continue; }
    if (list.some(x => x.agent === c.agent && x.row === c.row && x.status !== 'dropped')) { applied.push(['reject', { agent: c.agent, text }, '같은 근거 수칙이 이미 있음']); continue; }
    { const cu = coolUntil(rvKey({ agent: c.agent, row: c.row }), Date.parse(at) || Date.now()); if (cu) { applied.push(['reject', { agent: c.agent, text }, `📕 틀린 수정으로 내린 수칙이라 ${new Date(cu + 9 * 3600e3).toISOString().slice(5, 10)}까지 쉼`]); continue; } }
    const v = verifyRow(row, c.agent);
    if (v.never) { applied.push(['reject', { agent: c.agent, text }, v.why]); continue; }
    const full = activeRules(c.agent, list).length >= REVIEW.perAgent;
    const r = { id: ruleId(), agent: c.agent, text, row: c.row, label: row.label, at, ...(Number.isFinite(row.gap) ? { gap0: row.gap } : {}), status: v.ok && !full ? 'active' : 'watch', check: v.ok && full ? `${v.why} · 수칙 ${REVIEW.perAgent}개가 차서 대기` : v.why };
    list.push(r);
    applied.push([r.status === 'active' ? 'add' : 'watch', r, r.check]);
  }
  return { list, applied };
}

// 복기할 때인가: 새 거래 every 개 이상, 또는 1개 이상인데 마지막 거래 뒤 idleMin 분 지남. 하루 maxPerDay 번까지
export function reviewDue(st, fresh, today, now = Date.now()) {
  if (!fresh.length) return false;
  if (st.day === today && st.count >= REVIEW.maxPerDay) return false;
  if (fresh.length >= REVIEW.every) return true;
  return now - Date.parse(fresh.at(-1).at) >= REVIEW.idleMin * 60e3;
}

// 복기 한 번 (엔진이 부름). llm.ask 1번. 돌려줌: { summary, applied, dropped, n, skipped? } 또는 null
export const SKIP_SUMMARY = '새로 확실해진 패턴이 없어 AI 복기는 건너뛰었어요 (0원)';
export async function runReview(llm, { today, now = Date.now() } = {}) {
  const st = reviewState(), fresh = newTrades(st);
  if (!reviewDue(st, fresh, today, now)) return null;
  const rows = [...tradeRows(), ...predRows()];
  const prevActive = new Set(rules().filter(r => r.status === 'active').map(r => r.id));
  const re = recheck(rules(), rows);
  let list = re.list;
  { const by = Object.fromEntries(rows.map(x => [x.id, x])); for (const [k, r] of re.changes) if (k === 'drop' && prevActive.has(r.id)) { try { addWrong(rvWrong(r, by[r.row], now), now); } catch { /* 기록만 */ } } } // 📕 적용 수칙이 자동으로 내려감
  // 💸 새로 확실해진 줄도, 내린 수칙도 없으면 승우를 안 부름 (AI 0원 · 하루 횟수도 안 셈). 이 거래들은 복기한 걸로 넘김
  if (!re.changes.some(([k]) => k === 'drop') && !newEvidence(rows, list).length) {
    save('rules', list);
    const prev = st.log || [], entry = { at: new Date(now).toISOString(), n: fresh.length, summary: SKIP_SUMMARY, skipped: true, applied: [], dropped: [] };
    // 연달아 건너뛰면 한 줄로 합침 (진짜 복기 기록이 밀려나지 않게)
    const log = prev[0]?.skipped ? [{ ...entry, n: prev[0].n + fresh.length }, ...prev.slice(1)] : [entry, ...prev].slice(0, 10);
    save('review', { last: fresh.at(-1).at, day: today, count: st.day === today ? st.count : 0, log });
    return { summary: SKIP_SUMMARY, applied: [], dropped: [], n: fresh.length, skipped: true };
  }
  const out = (await llm.ask({ ...reviewReq(fresh, rows, list), who: 'ACE', bill: 'ACE_REV', side: true })).json; // 🧾 v228.19 장부는 '🧑‍💼 승우 복기'로 따로 (모델은 승우 설정 그대로)
  const ap = applyReview(out, list, rows);
  list = ap.list;
  save('rules', list);
  const log = [{ at: new Date(now).toISOString(), n: fresh.length, summary: out?.summary || '', applied: ap.applied.map(([k, r, why]) => ({ k, agent: r.agent, text: r.text, why })), dropped: re.changes.filter(([k]) => k === 'drop').map(([, r]) => ({ agent: r.agent, text: r.text, why: r.droppedWhy })) }, ...(st.log || [])].slice(0, 10);
  save('review', { last: fresh.at(-1).at, day: today, count: (st.day === today ? st.count : 0) + 1, log });
  return { summary: out?.summary || '', applied: ap.applied, dropped: re.changes.filter(([k]) => k === 'drop').map(([, r]) => r), n: fresh.length };
}
