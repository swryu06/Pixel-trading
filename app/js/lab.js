// 🧪 v228.76 B1 픽셀 랩스 (Pixel Labs) · 백그라운드 연구소 명단
//  대표님이 킵해 둔 뒤쪽 일(아이디어 번호 nos)을 맡을 직원 7명 (🧮 v228.92 심판석 2명 더 → 9명). 아직 일은 안 만들어서 모두 '준비 중' (가짜 숫자 없음)
//  그림·DOM·three 없음 (서버 페이지·시험에서도 안전) · 나중에 진짜 일이 setLabStatus 로 상태를 바꿈
export const LAB_NAME = 'B1 · 픽셀 랩스 (Pixel Labs)';
export const LAB_HEAD = '🧪 B1 픽셀 랩스 · 백그라운드 연구소';
export const LAB_WAIT = '⏳ 준비 중 (대표님 ㄱ 대기)';
export const LAB_FPS = 20;

// 구역 (회사 느낌 방 이름 · 넓게 다섯 곳)
export const LAB_ZONES = Object.freeze({
  chief: '소장실', desk: '분석 데스크', ctrl: '관제 모니터 벽', stop: '손절 연구 벤치', ops: '살림 선반', judge: '심판석', // 🧮 v228.92
});

//  nos: 맡은 대표님 아이디어 번호들 (no = 첫 번호)
const S = (id, nos, emoji, name, role, desc, zone) => ({ id, no: nos[0] ?? 0, nos, emoji, name, role, desc, zone, status: 'wait', line: LAB_WAIT });
export const LAB_STAFF = [
  S('lead', [1, 33, 2], '🔬', '은호', '연구소장', '새 아이디어 실험 + 대표님 아이디어 수첩 + 놓친 급등 탐색', 'chief'),
  S('acct', [3, 16], '🧾', '채원', '성적 분석', '장치별 손익 회계 + 무작위 매매 대결', 'desk'),
  S('fill', [9, 22, 35], '📏', '이안', '체결·속도', '체결 품질 + 신호→체결 속도 + 주문 실패 원인', 'desk'),
  S('guard', [5, 34, 6], '👀', '무진', '관제실장', '1분 사고 점검 + 자가 진단 + 버그 사냥', 'ctrl'),
  S('report', [21], '🧯', '하람', '사고 보고', '큰 손실 원인 보고서', 'ctrl'),
  S('stop', [31], '📍', '태윤', '손절 위치', '꼬리 털림 줄이기', 'stop'),
  S('cfg', [13, 23], '🗂', '소율', '살림', '설정 정리 + 저장 공간', 'ops'),
  S('ref', [], '🧮', '규리', '증명 심판', '그림자→실전 바로 전에 증명 다시 보기 (동시 시험 수 · 최근 운 · 겹침 · 코인 수)', 'judge'), // 🧮 v228.92 대표님이 고른 새 직원
  S('qual', [], '🩺', '보미', '매매 품질', '오늘 가장 새는 곳 3개 + 고칠 거리 → 🔬 은호 실험 · 아침 한 줄', 'judge'), // 🩺 v228.92
].map(Object.seal);

export const labStaff = id => LAB_STAFF.find(s => s.id === id) || null;
export const LAB_DOT = { wait: '#f0a830', work: '#2fbf71', off: '#9a948c', warn: '#e8462f' };
export const labStatusText = s => (s && s.line) || LAB_WAIT;

// ── 상태 바꾸기 (나중에 진짜 일이 부름) · 'wait' | 'work' | 'off' | 'warn' · line 은 한 줄 (예: '🟢 근무 중 · 오늘 실험 3개')
const subs = new Set();
export function setLabStatus(id, status, line) {
  const s = labStaff(id);
  if (!s || !(status in LAB_DOT)) return false;
  s.status = status;
  s.line = typeof line === 'string' && line.trim() ? line.trim().slice(0, 60) : status === 'wait' ? LAB_WAIT : s.line;
  for (const f of subs) { try { f(s); } catch { /* 그림만 */ } }
  return true;
}
export function onLabChange(f) { subs.add(f); return () => subs.delete(f); }
// 🧪 v228.89 B1 머리 줄: 자세히 판과 같은 직원 상태(LAB_STAFF · ☁️ 폰은 서버 lb.s)로 셈 · 예 '7명 · 🟢 근무 6 · 💤 꺼짐 1'
const LAB_CNT = [['work', '🟢 근무'], ['warn', '⚠ 경고'], ['off', '💤 꺼짐'], ['wait', '⏳ 준비 중']];
export function labHeadText(staff = LAB_STAFF) {
  const a = Array.isArray(staff) ? staff : [], c = {};
  for (const s of a) { const k = s && s.status in LAB_DOT ? s.status : 'wait'; c[k] = (c[k] || 0) + 1; }
  return [`${a.length}명`, ...LAB_CNT.filter(([k]) => c[k]).map(([k, t]) => `${t} ${c[k]}`)].join(' · ');
}

// ── 그릴지 (순수 함수 · 시험용)
//  srv: 서버 페이지면 카드 자체를 끔 · on: 설정(lab3d·office3d) · gl/soft/force: WebGL
//  → 'off' 숨김 · 'chips' 칩 목록 (3D 없음) · 'stop' 3D 지만 지금은 안 그림 · 'render' 그림
export function labMode({ srv = false, on = true, gl = true, soft = false, force = false, visible = true, paused = false, hidden = false } = {}) {
  if (srv) return 'off';
  if (!on || !gl || (soft && !force)) return 'chips';
  if (!visible || paused || hidden) return 'stop';
  return 'render';
}
// 20fps 넘지 않게: 지난 그림에서 몇 ms 지났는지 → 그릴지
export const labDue = (dt, fps = LAB_FPS) => dt >= 1000 / fps - 2;

// ── 🧪 v228.79 1차 출근 (🧾 채원 · 👀 무진 · 🔬 은호) 공용 도구 (순수 · DOM 없음)
export const LAB_KST = 9 * 3600e3;
export const LAB_OFF = '⏸ 쉼 (⚙ 꺼짐)';
// 한국 시각 조각: day 'YYYY-MM-DD' · dow 0(일)~6 · min 하루 몇 분째
export const labKst = ms => { const d = new Date(ms + LAB_KST); return { day: d.toISOString().slice(0, 10), dow: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
// 하루 한 번 일: 한국 hh:mm(hm 분) 지났고 오늘 안 했으면 → 오늘 날짜 · 아니면 '' (dow 를 주면 그 요일만)
export function labAt(now, hm, last = '', dow = null) {
  const k = labKst(now);
  if (dow != null && k.dow !== dow) return '';
  if (k.min < hm) return '';
  return last === k.day ? '' : k.day;
}
// 평균·표준편차·t (표본)
export function labStats(xs) {
  const a = (Array.isArray(xs) ? xs : []).map(Number).filter(Number.isFinite), n = a.length;
  if (!n) return { n: 0, mean: 0, sd: 0, t: 0 };
  const mean = a.reduce((s, x) => s + x, 0) / n;
  const sd = n > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : 0;
  const t = n > 1 && sd > 0 ? mean / (sd / Math.sqrt(n)) : 0;
  return { n, mean, sd, t };
}
// 같은 씨앗이면 같은 수 (mulberry32) · 씨앗은 글자도 됨
export function labRng(seed) {
  let h = 0x9e3779b9 ^ 0;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0;
  let s = h >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// ☁️ 서버 → 폰: 준비 중이 아닌 직원 상태만 { id: [status, line] }
export function labOut() {
  const s = {};
  for (const x of LAB_STAFF) if (x.status !== 'wait') s[x.id] = [x.status, String(x.line || '').slice(0, 60)];
  return s;
}
// 폰: 서버 상태를 그대로 (모르는 직원·상태는 버림) · 바뀐 것만 알림
export function labIn(x) {
  if (!x || typeof x !== 'object') return false;
  let n = 0;
  for (const s of LAB_STAFF) {
    const v = x[s.id];
    if (v === undefined) { if (s.status !== 'wait' && setLabStatus(s.id, 'wait')) n++; continue; } // 🧪 v228.89 서버가 안 보냄 = 서버에선 준비 중 (labOut 은 준비 중을 뺌)
    if (!Array.isArray(v) || !(v[0] in LAB_DOT) || typeof v[1] !== 'string') continue;
    const line = v[1].replace(/[<>]/g, '').slice(0, 60);
    if (s.status === v[0] && s.line === line) continue;
    if (setLabStatus(s.id, v[0], line || undefined)) n++;
  }
  return n > 0;
}
