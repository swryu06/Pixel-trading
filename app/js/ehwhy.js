// 🔧 v228.181 🔬 은호 '놓친 이유: 확인 중' 고침 (labeh.js 는 고정 · 밖에서 감쌈 · 요청 0 · AI 0원)
//  원인: 은호는 놓친 이유를 🎯 놓친 급등 진단 기록(surgeLog)의 나눈 값(c)에서만 찾음. 그런데
//   ① 진단 기록은 스캘핑일 때 · 5분 0.8%↑ · 거래대금 바닥 넘는 급등만 적고 (은호는 60분 4%↑ · 기준이 달라 짝이 없을 때가 많음)
//   ② 진단 나누기(surgeScore)는 5분 그림자 채점 맨 뒤라 앞의 1분봉 채점 하나만 실패해도(던짐) 같이 안 돎
//   → 짝 기록이 '안 나눈 채' 남으면 은호는 17시간까지 '확인 중' 으로 기다림 (새 급등이 계속 들어와 목록이 늘 '확인 중')
//  고침: 급등 끝 70분 뒤 아직 모르는 것은 진단과 같은 나누기(surgeClass · 이미 있는 기록만)로 그 급등을 바로 나눔
//   · 진단이 먼저 나눴으면 그 값 그대로 · 문턱·회의·바빠서·대기·샀음 은 바로 · 아무도 안 건드렸으면 2시간 뒤 '못 봄' (예전과 같음)
//   · 1분마다 (은호 고리와 같은 창에서) · 바뀐 것이 있을 때만 저장 · 알림·채팅 없음
import { load, save } from './store.js';
import { EH, ehMode, ehLoad, EH_FILL, EH_NOSEE } from './labeh.js';
import { CAT, surgeClass, surgeData } from './surgediag.js';

const near = (x, ev) => x && x.m === ev.m && +x.t1 >= ev.t0 - 10 * 60e3 && +x.t1 <= ev.t1 + 5 * 60e3;
const mdOf = cfg => (cfg?.mode === 'live' ? 'live' : cfg?.mode === 'hand' ? 'hand' : 'dry');
// 한 급등의 이유 (순수 · cls(ev) → { c }) · null = 아직 (70분 전 · 아무도 안 건드렸고 2시간 전)
export function ewWhy(ev, log, now, cls) {
  if (!(+ev?.t0 > 0 && +ev?.t1 > 0)) return EH_NOSEE;
  const e = (Array.isArray(log) ? log : []).filter(x => near(x, ev) && x.c).sort((a, b) => a.t1 - b.t1)[0];
  if (e) return CAT[e.c] || String(e.c);
  const age = now - +ev.t1;
  if (!(age >= EH_FILL.minMs)) return null;
  let r = null; try { r = cls(ev); } catch { r = null; }
  if (r?.c && r.c !== 'u') return CAT[r.c] || String(r.c);
  return age >= EH_FILL.noneMs ? EH_NOSEE : null; // 아무도 안 건드림 (또는 나누기 실패): 2시간 기다린 뒤 못 봄
}
// 은호 기록의 모르는 이유 채우기 → 바뀐 수
export function ewFill(eng, now = Date.now(), { data = null } = {}) {
  const cfg = eng?.cfg || {};
  if (ehMode(cfg) === 'off') return 0;
  const v = ehLoad();
  if (!Array.isArray(v.miss) || !v.miss.some(x => x && x.why == null && now - (+x.t1 || 0) >= EH_FILL.minMs)) return 0;
  let log = []; try { log = load('surgeLog', []); } catch { log = []; }
  let D = data; const cls = ev => surgeClass(ev, (D ||= surgeData(mdOf(cfg), eng?.st?.positions || []))); // 기록 읽기는 필요할 때 한 번
  let n = 0;
  for (const x of v.miss) {
    if (!x || x.why != null) continue;
    const w = ewWhy(x, log, now, cls); if (w != null) { x.why = w; n++; }
  }
  if (n) { try { save(EH.key, v); } catch { /* 다음 분 */ } }
  return n;
}
export function ehwInstall(eng, { on = () => true, every = 60e3, setI = setInterval } = {}) {
  if (!eng || eng.__ewOn) return false;
  eng.__ewOn = true;
  setI(() => { try { if (on() && !eng.roOn) ewFill(eng); } catch { /* 다음 분 */ } }, every);
  return true;
}
