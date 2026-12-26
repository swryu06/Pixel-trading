// 🧪 v228.73 B1 픽셀 랩스 (Pixel Labs) · 백그라운드 연구소 명단
//  대표님이 킵해 둔 뒤쪽 일(아이디어 번호 nos)을 맡을 직원 7명. 아직 일은 안 만들어서 모두 '준비 중' (가짜 숫자 없음)
//  그림·DOM·three 없음 (서버 페이지·시험에서도 안전) · 나중에 진짜 일이 setLabStatus 로 상태를 바꿈
export const LAB_NAME = 'B1 · 픽셀 랩스 (Pixel Labs)';
export const LAB_HEAD = '🧪 B1 픽셀 랩스 · 백그라운드 연구소';
export const LAB_WAIT = '⏳ 준비 중 (대표님 ㄱ 대기)';
export const LAB_FPS = 20;

// 구역 (회사 느낌 방 이름 · 넓게 다섯 곳)
export const LAB_ZONES = Object.freeze({
  chief: '소장실', desk: '분석 데스크', ctrl: '관제 모니터 벽', stop: '손절 연구 벤치', ops: '살림 선반',
});

//  nos: 맡은 대표님 아이디어 번호들 (no = 첫 번호)
const S = (id, nos, emoji, name, role, desc, zone) => ({ id, no: nos[0], nos, emoji, name, role, desc, zone, status: 'wait', line: LAB_WAIT });
export const LAB_STAFF = [
  S('lead', [1, 33, 2], '🔬', '은호', '연구소장', '새 아이디어 실험 + 대표님 아이디어 수첩 + 놓친 급등 탐색', 'chief'),
  S('acct', [3, 16], '🧾', '채원', '성적 분석', '장치별 손익 회계 + 무작위 매매 대결', 'desk'),
  S('fill', [9, 22, 35], '📏', '이안', '체결·속도', '체결 품질 + 신호→체결 속도 + 주문 실패 원인', 'desk'),
  S('guard', [5, 34, 6], '👀', '무진', '관제실장', '1분 사고 점검 + 자가 진단 + 버그 사냥', 'ctrl'),
  S('report', [21], '🧯', '하람', '사고 보고', '큰 손실 원인 보고서', 'ctrl'),
  S('stop', [31], '📍', '태윤', '손절 위치', '꼬리 털림 줄이기', 'stop'),
  S('cfg', [13, 23], '🗂', '소율', '살림', '설정 정리 + 저장 공간', 'ops'),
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
