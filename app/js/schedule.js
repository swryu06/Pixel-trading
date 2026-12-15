// 폰 사용 시간(한국 시간 기준)에 맞춘 매매 시간표
const KST = 'Asia/Seoul';

export function kstParts(now = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: KST, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour) * 60 + (+p.minute), weekend: p.weekday === 'Sat' || p.weekday === 'Sun', hm: `${p.hour}:${p.minute}` };
}
const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

// phase: off(폰 없음) · trade(매매) · noentry(신규 진입 금지) · flatten(전량 정리 시간)
export function phase(sched, now = new Date()) {
  const k = kstParts(now);
  const holiday = k.weekend || (sched.holidays || []).includes(k.date);
  const [s, e] = (holiday ? sched.weekend : sched.weekday).map(toMin);
  const left = e - k.min;
  let ph = 'off';
  if (k.min >= s && k.min < e) ph = left <= sched.flattenMin ? 'flatten' : left <= sched.noEntryMin ? 'noentry' : 'trade';
  return { phase: ph, minutesLeft: Math.max(0, left), start: s, end: e, kst: k };
}

export const PHASE_LABEL = { off: '폰 반납 시간', trade: '매매 시간', noentry: '신규 진입 금지', flatten: '전량 정리 시간' };
