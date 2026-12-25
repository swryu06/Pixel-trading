// 폰 사용 시간(한국 시간 기준)에 맞춘 매매 시간표
const KST = 'Asia/Seoul';

export function kstParts(now = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: KST, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour) * 60 + (+p.minute), weekend: p.weekday === 'Sat' || p.weekday === 'Sun', hm: `${p.hour}:${p.minute}` };
}
// 🕛 v226.10 한국 날짜 'YYYY-MM-DD' (하루 칸·결산·이름 붙이기는 모두 이 기준 · UTC 날짜는 아침 9시 전에 어제로 나옴)
export const kstDay = (ms = Date.now()) => { const t = typeof ms === 'string' ? Date.parse(ms) : +ms; return Number.isFinite(t) ? new Date(t + 9 * 3600e3).toISOString().slice(0, 10) : ''; };
const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const toHM = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// 오늘 쓸 수 있는 시간대: 정규 시간표 + 대표님이 추가한 임시 근무(extra)
export function windows(sched, k) {
  const holiday = k.weekend || (sched.holidays || []).includes(k.date);
  const reg = (holiday ? sched.weekend : sched.weekday).map(toMin);
  const ws = [{ s: reg[0], e: reg[1], extra: false }];
  for (const x of sched.extra || []) if (x.date === k.date) ws.push({ s: toMin(x.s), e: toMin(x.e), extra: true });
  return ws;
}

// 오늘 임시 근무 시간 추가: 지금부터 반납 시각(untilHM)까지
export function addExtra(sched, untilHM, now = new Date()) {
  const k = kstParts(now);
  const e = toMin(untilHM);
  if (!(e > k.min)) throw new Error('반납 시각이 지금보다 늦어야 합니다');
  const keep = (sched.extra || []).filter(x => x.date === k.date && toMin(x.e) <= k.min);
  return { ...sched, extra: [...keep, { date: k.date, s: k.hm, e: toHM(e) }] };
}

// 진행 중인 임시 근무를 지금 끝냄 (정규 시간표는 그대로)
export function endExtra(sched, now = new Date()) {
  const k = kstParts(now);
  return { ...sched, extra: (sched.extra || []).filter(x => x.date === k.date).map(x => (toMin(x.s) <= k.min && toMin(x.e) > k.min ? { ...x, e: k.hm } : x)) };
}

// phase: off(폰 없음) · trade(매매) · noentry(신규 진입 금지) · flatten(전량 정리 시간)
export const ALWAYS_HOLD_MIN = 480; // 시간 제한 없음: 늘 '앞으로 8시간 남음'으로 보고 계산 (보유는 시간 손절·추적 손절이 끝냄)
export function phase(sched, now = new Date()) {
  const k = kstParts(now);
  if (sched.always) return { phase: 'trade', minutesLeft: ALWAYS_HOLD_MIN, start: k.min, end: (k.min + ALWAYS_HOLD_MIN) % 1440, extra: false, always: true, kst: k };
  const ws = windows(sched, k);
  // 지금 들어 있는 시간대 중 가장 늦게 끝나는 것 (겹치면 이어서 계산)
  let cur = null;
  for (const w of ws) if (k.min >= w.s && k.min < w.e && (!cur || w.e > cur.e)) cur = w;
  if (cur) for (const w of ws) if (w.s <= cur.e && w.e > cur.e) cur = { ...w, s: cur.s, extra: cur.extra || w.extra };
  const w = cur || ws[0];
  const left = w.e - k.min;
  let ph = 'off';
  if (cur) ph = left <= sched.flattenMin ? 'flatten' : left <= sched.noEntryMin ? 'noentry' : 'trade';
  return { phase: ph, minutesLeft: Math.max(0, left), start: w.s, end: w.e, extra: !!(cur && cur.extra), kst: k };
}

export const PHASE_LABEL = { off: '폰 반납 시간', trade: '매매 시간', noentry: '신규 진입 금지', flatten: '전량 정리 시간' };
