// 🐍 v228.189 파이썬봇(krbot) 로봇청소기: 서버에서 도는 파이썬봇의 진짜 상태를 B1 에 보여 주기만 (AI 0원 · 주문·매매 없음)
//  길: krbot 이 5분마다 상태 쪽지(개수·시각만) → 서버 프로그램 __ptBot (읽기만) → 서버 앱 → 폰 상태 'sl' 의 bot → B1 3D·카드
import { usDst } from './stockseats.js';
export const BOT_STAFF = Object.freeze({ id: 'krbot', emoji: '🐍', name: '파이썬봇', role: '로봇청소기 · 기록 수집' });
export const BOT = Object.freeze({ stale: 16 * 60e3, busy: 11 * 60e3, poll: 60e3 }); // 5분마다 도는 일이 3번 넘게 안 오면 멈춘 것
const N = v => (Number.isFinite(+v) && +v > 0 ? Math.min(9e15, Math.round(+v)) : 0);

// 받은 상태 → 숫자·참거짓만 · st: ok | none(안 깔림) | err(쪽지 이상) | old(서버 프로그램이 예전)
export function botIn(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (o.old || o.st === 'old') return { st: 'old' };
  if (o.none || o.st === 'none') return { st: 'none' };
  if (o.err || o.st === 'err' || !N(o.at)) return { st: 'err' };
  return { st: 'ok', at: N(o.at), bad: N(o.bad), kr: o.kr === true, rows: N(o.rows), newAt: N(o.newAt), safe: N(o.safe), rep: { kr_close: N(o.rep?.kr_close), us_close: N(o.rep?.us_close), daily: N(o.rep?.daily) }, prop: { n: N(o.prop?.n), at: N(o.prop?.at) } };
}
// 로봇이 할 몸짓: off(모름 · 충전대에서 잠) · dead(뒤집힘 · 빨간 불) · report · collect · idle · idea = 살펴볼 제안 수
export function botMood(b, now = Date.now()) {
  if (!b || b.st !== 'ok') return { k: 'off', icon: '💤', text: !b ? '서버 상태 기다리는 중' : b.st === 'old' ? '서버 업데이트 필요' : b.st === 'none' ? '서버에 봇 상태 없음' : '상태를 못 읽음', idea: 0, warn: false };
  const x = { idea: b.prop.n, warn: b.bad > 0 || b.safe > 0 }, near = t => t > 0 && now - t < BOT.busy && now - t > -BOT.busy;
  if (now - b.at > BOT.stale) return { ...x, k: 'dead', icon: '🔴', text: '멈춤' };
  if (Math.max(b.rep.kr_close, b.rep.us_close, b.rep.daily) && near(Math.max(b.rep.kr_close, b.rep.us_close, b.rep.daily))) return { ...x, k: 'report', icon: '📨', text: '보고 중' };
  if (b.kr || near(b.newAt)) return { ...x, k: 'collect', icon: '🧹', text: b.kr ? '국내 모의 도는 중' : '기록 모으는 중' };
  return { ...x, k: 'idle', icon: x.warn ? '⚠' : x.idea ? '💡' : '🔋', text: '정상 · 다음 일 기다림' };
}
const kst = t => { const d = new Date(t + 9 * 3600e3), p = n => String(n).padStart(2, '0'); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
const HELP = { old: '서버 업데이트를 한 번 하면 진짜 상태가 보여요', none: '서버에서 파이썬봇 설치 명령을 한 번 더 돌리면 보여요 (예전 설치는 상태를 안 내보냄)', err: '파이썬봇 상태 쪽지를 못 읽었어요 · 5분 뒤 다시 봐요' };
export function botCardHtml(b, { esc = s => String(s), now = Date.now() } = {}) {
  const m = botMood(b, now), ok = b?.st === 'ok', li = a => `<ul>${a.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`;
  const st = !b ? ['서버 모드를 켜면 진짜 상태가 보여요'] : !ok ? [HELP[b.st] || HELP.err] : [
    m.k === 'dead' ? `🔴 마지막 소식 ${kst(b.at)} · 그 뒤로 안 돌아요 → 서버에서 sudo krbot-status` : `${m.icon} ${m.text} · 마지막 확인 ${kst(b.at)}`,
    ...(b.bad ? ['⚠ 지난 실행에서 실패한 일이 있어요 (5분마다 다시 해요)'] : []),
    ...(b.safe ? ['🚨 안전 모드: 모의 매수 정지 → sudo krbot-status --reset'] : []),
    `📚 모은 기록 ${b.rows.toLocaleString('en-US')}줄${b.newAt ? ` · 실전 기록 마지막 추가 ${kst(b.newAt)}` : ''}`,
    b.prop.at ? (b.prop.n ? `💡 살펴볼 제안 ${b.prop.n}건 (${kst(b.prop.at)} · 자동 적용 안 함)` : `💡 제안 없음 (${kst(b.prop.at)} 분석)`) : '💡 제안 분석은 아직 없음'];
  const r = (t, k) => `${t}${ok ? ` · 마지막 ${b.rep[k] ? kst(b.rep[k]) : '아직 없음'}` : ''}`;
  return `<header><b id="sheet-name">🐍 파이썬봇</b><span>${esc(BOT_STAFF.role)}</span><button id="sheet-x" aria-label="닫기">✕</button></header>`
    + `<p class="sum">🧹 B1 로봇청소기 · AI 0원 · 진짜 주문 안 함</p><h4>📌 상태</h4>${li(st)}`
    + `<h4>📋 하는 일</h4>${li(['코인·주식 실전 기록을 모음', '국내·미국 모의 매매를 돌림', '기록을 분석해서 개선 제안을 씀'])}`
    + `<h4>📨 텔레그램 보고</h4>${li([r('15:35 국장 마감', 'kr_close'), r('20:00 하루 통합', 'daily'), r(`${usDst(now) ? '06:10' : '06:25'} 미장 마감`, 'us_close')])}`;
}
// 서버 앱: 1분마다 서버 프로그램에서 읽음 (없으면 '예전 서버') · 오류여도 이 칸만
export function makeBotPoll({ call = () => globalThis.__ptBot, every = BOT.poll } = {}) {
  let v = null, t = 0;
  const step = async () => { try { const f = call(); v = typeof f === 'function' ? botIn(JSON.parse(await f() || '{"err":1}')) : { st: 'old' }; } catch { v = { st: 'err' }; } return v; };
  return { step, view: () => v, start() { if (!t) { step(); t = setInterval(step, every); } }, stop() { clearInterval(t); t = 0; } };
}

// ── B1 길 (한 바퀴 · 책상·의자·벽을 피하는 통로) · 첫 점 = 충전대 (소장실 유리벽 앞)
export const BOT_DOCK = Object.freeze({ x: -7.7, z: -1.95 });
export const BOT_R = 0.27;
export const BOT_LOOP = Object.freeze([[-7.7, -1.95], [-7.7, -1.0], [0.35, -1.0], [0.35, -2.1], [6.9, -2.1], [6.9, 2.75], [0.35, 2.75], [-0.25, 3.78], [-5.45, 3.78], [-5.45, 1.0], [-0.9, 1.0], [-0.9, 0.35], [-7.4, 0.35], [-7.4, -0.3], [-7.7, -1.0], [-7.7, -1.95]].map(p => Object.freeze(p)));
const SPD = 0.00055, REST = { idle: 45e3, collect: 4e3, report: 4e3 };
export const mkBot = () => ({ x: BOT_DOCK.x, z: BOT_DOCK.z, yaw: 0, i: 0, rest: 6e3, flip: 0, held: 0, moving: false });
// 한 걸음 · near(x, z): 걷는 사람이 앞에 있음 → 잠깐 비켜 줌 (6초까지) · off/dead 는 제자리 (off 는 충전대로 돌아간 뒤 쉼)
export function botStep(r, dt, k, near = () => false) {
  r.flip += ((k === 'dead' ? 1 : 0) - r.flip) * Math.min(1, dt / 350); if (r.flip < 0.002) r.flip = 0; if (r.flip > 0.998) r.flip = 1;
  r.moving = false;
  if (k === 'dead' || r.flip > 0.05) return r;
  if (r.i === 0) { if (k === 'off') return r; r.rest -= dt; if (r.rest > 0) return r; r.i = 1; }
  const [tx, tz] = BOT_LOOP[r.i], dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
  let da = ((want - r.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (d > 1e-3 && Math.abs(da) > 0.08) { r.yaw += Math.sign(da) * Math.min(Math.abs(da), dt * 0.0035); return r; } // 제자리에서 먼저 돎
  if (near(r.x + Math.sin(want) * 0.5, r.z + Math.cos(want) * 0.5) && r.held < 6e3) { r.held += dt; return r; }
  r.held = Math.max(0, r.held - dt * 0.5); r.moving = true;
  const mv = SPD * dt;
  if (d > mv) { r.x += dx / d * mv; r.z += dz / d * mv; return r; }
  r.x = tx; r.z = tz; r.i++;
  if (r.i >= BOT_LOOP.length) { r.i = 0; r.rest = REST[k] || REST.idle; }
  return r;
}
