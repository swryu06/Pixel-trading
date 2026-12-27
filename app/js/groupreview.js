// 🗣 v220 단체 복기 회의 + 🎬 다시 보기
//  · 하루 한 번 (한국 시간 밤 10시 넘어 앱이 처음 켜져 있을 때 · 놓쳤으면 다음에 켤 때 어제 것) · 하루 최대 1번
//  · 말은 코드가 그날 일지로만 만듦 (AI 0원 · 인터넷 안 씀) · 매매는 절대 안 건드림 (그림만)
//  · 직원들이 회의실로 걸어가 차례로 말풍선 → 자리로. 진짜 회의(토론·매도 회의)가 열리면 복기는 바로 비켜 줌
//  · 대화 기록에 접힌 🗣 카드로도 남김 · 최근 14개 대본은 저장 → 🎬 다시 보기 · ✋ 지금 복기 (10분에 1번)
import { load, save } from './store.js';
import { nameOf } from './names.js';
import { causesOf, mainCause, CAUSE_KO, autKey } from './autopsy.js';

export const GR = Object.freeze({ hour: 22, keep: 14, manualGapMs: 10 * 60e3, maxLines: 14, maxFix: 3, lineMs: [2600, 6000], walkMaxMs: 14000, slots: 6, maxChars: 16000 });
export const GR_KEY = 'groupRev';
const HOUR = 3600e3, DAY = 24 * HOUR;
export const kstDay = ms => new Date(ms + 9 * HOUR).toISOString().slice(0, 10);
export const kstHour = ms => new Date(ms + 9 * HOUR).getUTCHours();

// 레인(산 길) → 이름 · 말할 직원
export const LANE = {
  meet: ['회의', 'ACE'], remeet: ['회의', 'ACE'], instant: ['즉시 회의', 'ACE'], early: ['앞당긴 회의', 'ACE'], box: ['박스 돌파 회의', 'ACE'], rescue: ['구조 매수', 'ACE'], big: ['큰 코인', 'ACE'], timing: ['타이밍 맛보기', 'ACE'],
  wait: ['눌림 대기', 'BLITZ'], wbreak: ['돌파 대기', 'BLITZ'],
  desk: ['유진 데스크', 'DESK'],
  fast: ['빠른 돌파', 'TAPE'], lead: ['선행 신호', 'TAPE'], upbit: ['업비트 선행', 'TAPE'],
  chartSig: ['차트 신호', 'TARO'], codeLane: ['코드', 'TARO'], nearMiss: ['아깝게 탈락', 'TARO'],
  grid: ['그리드', 'SIM'], newlist: ['신규 상장', 'NOVA'], upListing: ['업비트 상장', 'NOVA'],
  reentry: ['재진입', 'WATCH'], recon: ['잔고 확인', 'WATCH'],
  manual: ['수동 회의', 'ACE'],
};
export const laneOf = t => { const v = t?.via || 'meet'; const l = LANE[v] || (/^tk:/.test(v) ? ['유진 기술', 'DESK'] /* 🎯 v228.111 📐 기술 길은 유진 */ : ['기타', 'ACE']); return { id: v, ko: l[0], k: l[1] }; };
const WHY = { stop: '손절', target: '익절', partial: '절반 익절', trailstop: '추적 익절', time: '시간 정리', scalptime: '20분 정리', scalpmax: '60분 정리', meetsell: '매도 회의', meethalf: '매도 회의 절반', autoend: '오토 종료', cutoff: '반납 전 정리', stale: '제자리 정리', manual: '수동 매도', warning: '유의 종목', upwarning: '업비트 공지', scoutavoid: '선발대 회수' };
const whyKo = w => (w ? WHY[w] || '기타' : '');
// 매도 회의로 절반 판 거래는 나머지가 끝난 이유(restWhy)로 셈
const rw = t => t?.restWhy || t?.why;
export const TIME_WHY = new Set(['time', 'scalptime', 'scalpmax', 'stale']);
const CHASE = ['surge', 'overheat', 'far_vwap', 'late_breakout'];
const fin = Number.isFinite;
const won = x => `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(+x || 0)).toLocaleString('ko-KR')}원`;
const pct = x => `${x >= 0 ? '+' : '−'}${Math.abs(+x || 0).toFixed(2)}%`;
const nm = t => String(t?.name || t?.market?.slice(4) || '?').slice(0, 14);
const md = day => `${+day.slice(5, 7)}월 ${+day.slice(8, 10)}일`;
const WHO_OK = new Set(['TARO', 'NOVA', 'DIANA', 'LEVI', 'VIBE', 'TAPE', 'TARO_CODE', 'SIM', 'ZEN', 'ACE']);

// 그날(한국 날짜) 끝난 거래 · '수동 정리'(gone)는 뺌 (대본 첫 줄에 'n건 뺌'으로 알림) · 지금 모드만
//  · 절반 매도 수익은 마지막에 끝난 날에 셈 · 밤 복기 뒤에 끝난 거래는 다음 ✋ 지금 복기에서만 보임
const goneN = (list, day, mode) => (Array.isArray(list) ? list : []).filter(t => t?.gone && typeof t.at === 'string' && kstDay(Date.parse(t.at)) === day && (!mode || !t.mode || t.mode === mode)).length;
export function dayTrades(list, day, mode) {
  return (Array.isArray(list) ? list : []).filter(t => t && !t.gone && fin(t.pct) && typeof t.at === 'string' && kstDay(Date.parse(t.at)) === day && (!mode || !t.mode || t.mode === mode));
}
// 손실 이유 한마디: 부검 기록이 있으면 그 원인 · 없으면 같은 규칙으로 바로
export function causeOf(t, aut = {}) {
  const a = aut?.[autKey(t)];
  const c = a?.main || (t.pct < 0 ? mainCause(causesOf(t)) : null);
  const why = t.be && rw(t) === 'stop' ? '본전 손절' : whyKo(t.why);
  const ko = c && c !== 'other' ? String(CAUSE_KO[c] || '').replace(/\s*\(.*\)$/, '') : '';
  return [why, ko].filter(Boolean).join(' · ');
}
// 내일 고칠 점 (간단한 규칙 · 말만 · 매매 규칙은 안 바꿈)
export function fixLines(ts) {
  const out = [], n = ts.length; if (!n) return out;
  const tm = ts.filter(t => TIME_WHY.has(rw(t)));
  if (n >= 3 && tm.length / n >= 0.4) out.push({ k: 'WATCH', t: `⏱ 시간 정리가 ${tm.length}건이에요. 힘 없는 자리는 덜 사요.` });
  const lanes = {};
  for (const t of ts) { const l = laneOf(t); (lanes[l.id] ||= { l, n: 0, st: 0 }).n++; if (rw(t) === 'stop' && t.pct < 0) lanes[l.id].st++; }
  const bad = Object.values(lanes).filter(g => g.st >= 2 && g.st / g.n >= 0.6).sort((a, b) => b.st - a.st)[0];
  if (bad) out.push({ k: bad.l.k, t: `🛑 ${bad.l.ko}에서 손절 ${bad.st}건. 내일은 그 길 더 조심할게요.` });
  const ch = ts.filter(t => (t.sit || []).some(s => CHASE.includes(s)) || t.ch);
  if (ch.length >= 2 && ch.reduce((s, t) => s + t.pct, 0) < 0) out.push({ k: 'TAPE', t: `🏔 급등 뒤 따라 산 게 ${ch.length}건, 합계 손해. 눌림을 기다려요.` });
  const be = ts.filter(t => t.be && rw(t) === 'stop');
  if (out.length < GR.maxFix && be.length >= 2) out.push({ k: 'WATCH', t: `🚪 본전 손절 ${be.length}건. 조금 더 지켜볼 자리였는지 볼게요.` });
  const w = ts.filter(t => t.pct > 0).length;
  if (out.length < GR.maxFix && n >= 4 && w / n < 0.4) out.push({ k: 'CHIEF', t: `📉 승률 ${Math.round(w / n * 100)}%. 내일은 확실한 자리만 사요.` });
  return out.slice(0, GR.maxFix);
}
// 직원 적중 (그날 채점 끝난 예측만 · 3건 이상)
export function accLine(preds, day) {
  const m = {};
  for (const p of Array.isArray(preds) ? preds : []) {
    if (!p || p.hit == null || p.expired || !WHO_OK.has(p.src) || typeof p.at !== 'string' || kstDay(Date.parse(p.at)) !== day) continue;
    const g = m[p.src] ||= { n: 0, h: 0 }; g.n++; if (p.hit) g.h++;
  }
  const rows = Object.entries(m).filter(([, g]) => g.n >= 3).sort((a, b) => b[1].n - a[1].n).slice(0, 4);
  if (!rows.length) return null;
  return `🎯 오늘 적중: ${rows.map(([k, g]) => `${nameOf(k)} ${Math.round(g.h / g.n * 100)}%(${g.n})`).join(' · ')}`;
}

// 대본 만들기 (코드만 · 0원). opt: { day, now, preds, aut, manual }
export function buildScript(ts, { day, now = Date.now(), preds = [], aut = {}, manual = false, gone = 0 } = {}) {
  const n = ts.length, base = { v: 1, day, at: now, n, ...(manual ? { manual: true } : {}) };
  if (!n) return { ...base, win: 0, sum: 0, lines: [{ k: 'CHIEF', t: `🗣 ${md(day)} 복기: 오늘 매매 없음. 내일 봐요.` }] };
  const win = ts.filter(t => t.pct > 0).length, sum = ts.reduce((s, t) => s + (+t.pnl || 0), 0), avg = ts.reduce((s, t) => s + t.pct, 0) / n;
  const L = [{ k: 'CHIEF', t: `🗣 ${md(day)}${manual ? ' 지금까지' : ''} 복기 시작할게요. ${n}건 · 승률 ${Math.round(win / n * 100)}% · 합계 ${won(sum)} (평균 ${pct(avg)})${gone > 0 ? ` · 수동 정리 ${gone}건 뺌` : ''}` }];
  const by = [...ts].sort((a, b) => b.pct - a.pct), best = by[0], worst = by.at(-1);
  if (best.pct > 0) { const l = laneOf(best); L.push({ k: l.k, t: `👍 최고: ${nm(best)} ${pct(best.pct)} (${l.ko} · ${whyKo(best.why)})` }); }
  if (worst.pct < 0 && (n > 1 || best.pct <= 0)) { const c = causeOf(worst, aut); L.push({ k: 'WATCH', t: `👎 최악: ${nm(worst)} ${pct(worst.pct)} (${laneOf(worst).ko}${c ? ' · ' + c : ''})` }); }
  // 길별 성적 (말하는 직원별로 한 줄 · 최대 4줄)
  const g = {};
  for (const t of ts) { const l = laneOf(t); const x = g[l.id] ||= { l, n: 0, w: 0, s: 0 }; x.n++; if (t.pct > 0) x.w++; x.s += +t.pnl || 0; }
  const lanes = Object.values(g).sort((a, b) => b.n - a.n);
  if (lanes.length > 1 || n >= 3) for (const x of lanes.slice(0, 4)) L.push({ k: x.l.k, t: `📊 ${x.l.ko} ${x.n}건 · ${x.w}승 · ${won(x.s)}` });
  const acc = accLine(preds, day); if (acc) L.push({ k: 'ACE', t: acc });
  const fx = fixLines(ts);
  L.push(...(fx.length ? fx : [{ k: 'CHIEF', t: '✅ 특별히 고칠 점은 없어요. 내일도 이렇게!' }]));
  L.push({ k: 'CHIEF', t: '수고했어요. 자리로 돌아가요 👋' });
  return { ...base, win, sum: Math.round(sum), lines: L.slice(0, GR.maxLines).map(x => ({ k: x.k, t: String(x.t).slice(0, 110) })) };
}
export const scriptText = s => (s?.lines || []).map(x => `${nameOf(x.k)}: ${x.t}`).join('\n');
export const scriptHead = s => (!s?.n ? `🗣 단체 복기 ${s?.day || ''} · 매매 없음` : `🗣 단체 복기 ${s.day}${s.manual ? ' (지금까지)' : ''} · ${s.n}건 · 승률 ${Math.round(s.win / s.n * 100)}% · ${won(s.sum)}`);

// ── 하루 한 번 (언제 할지)
export const grState = () => { const s = load(GR_KEY, null); return s && typeof s === 'object' && Array.isArray(s.list) ? s : { day: '', manualAt: 0, list: [] }; };
// 해야 할 날: 밤 10시 넘음 → 오늘 · 아니면 어제를 놓쳤으면 어제 (그 전은 안 함) · 이미 한 날이면 null
export function dueDay(st, now = Date.now()) {
  const today = kstDay(now), yday = kstDay(now - DAY), done = st?.day || '';
  if (kstHour(now) >= GR.hour) return done < today ? today : null;
  return done < yday ? yday : null;
}
// 대본 저장 (최근 14개 · 같은 날 같은 종류는 바꿔 넣음)
//  · 폰 저장 공간 아끼기: 글자 합이 GR.maxChars 넘으면 오래된 것부터 뺌 (방금 것은 늘 남김)
export function keepScript(list, s, cap = GR.keep, maxChars = GR.maxChars) {
  const out = (Array.isArray(list) ? list : []).filter(x => !(x.day === s.day && !!x.manual === !!s.manual));
  out.push(s); out.sort((a, b) => (a.day === b.day ? (a.at || 0) - (b.at || 0) : a.day < b.day ? -1 : 1));
  const kept = out.slice(-cap);
  let n = kept.reduce((a, x) => a + JSON.stringify(x).length, 0);
  while (n > maxChars && kept.length > 1) { const i = kept[0] === s ? 1 : 0; n -= JSON.stringify(kept[i]).length; kept.splice(i, 1); }
  return kept;
}
// 매일 확인 (1분마다 불러도 됨): 할 날이면 대본을 만들어 저장하고 돌려줌. 거래 0건인 '놓친 어제'는 조용히 넘김 (null)
//  dep: { trades, preds, aut, cfg, now }
export function dailyTick({ trades = [], preds = [], aut = {}, cfg = {}, now = Date.now() } = {}) {
  if (cfg.groupReview === false) return null;
  const st = grState(), day = dueDay(st, now); if (!day) return null;
  const ts = dayTrades(trades, day, cfg.mode);
  st.day = day;
  if (!ts.length && day !== kstDay(now)) { save(GR_KEY, st); return null; }
  const s = buildScript(ts, { day, now, preds, aut, gone: goneN(trades, day, cfg.mode) });
  st.list = keepScript(st.list, s); save(GR_KEY, st);
  return s;
}
// ✋ 지금 복기 (오늘 지금까지 · 10분에 1번)
export function manualReview({ trades = [], preds = [], aut = {}, cfg = {}, now = Date.now() } = {}) {
  const st = grState(), left = (st.manualAt || 0) + GR.manualGapMs - now;
  if (left > 0) return { wait: Math.ceil(left / 60e3) };
  const day = kstDay(now), s = buildScript(dayTrades(trades, day, cfg.mode), { day, now, preds, aut, manual: true, gone: goneN(trades, day, cfg.mode) });
  st.manualAt = now; st.list = keepScript(st.list, s); save(GR_KEY, st);
  return { s };
}
export const grList = () => grState().list.slice().reverse();

// ── 🎬 장면 (그림만 · 매매와 무관): 회의실로 → 차례로 말풍선 → 자리로. 진짜 회의가 열리면 비켜 줌
//  office: Office (reviewStart·reviewEnd·reviewOn·say) · wait: 시험용 기다리기
//  hold: 진짜 회의(토론·매도 회의) 중인가 (기본: office.reviewBusy · 그냥 훑기는 안 막음) → 시작 안 함 · 하는 중이면 비켜 줌
export function makePlayer(office, { wait = ms => new Promise(r => setTimeout(r, ms)), hold = () => !!office?.reviewBusy?.() } = {}) {
  let run = 0;
  const held = () => { try { return !!hold(); } catch { return false; } };
  const alive = id => id === run && office.reviewOn?.() && !held();
  const stop = () => { run++; try { office.reviewEnd?.(); } catch { /* 그림만 */ } };
  async function play(s) {
    stop();
    if (!s?.lines?.length || !office?.reviewStart) return false;
    const id = ++run;
    const keys = [...new Set(s.lines.map(x => x.k))].filter(k => office.people?.[k]).slice(0, GR.slots);
    if (held() || !office.reviewStart(keys)) return false; // 진짜 회의 중이면 장면 없이 (기록 카드는 남음)
    try {
      for (let t = 0; t < GR.walkMaxMs && alive(id) && !office.reviewArrived(); t += 400) await wait(400);
      for (const x of s.lines) {
        if (!alive(id)) return false;
        office.say(x.k, x.t);
        await wait(Math.min(GR.lineMs[1], GR.lineMs[0] + x.t.length * 30));
      }
      if (alive(id)) await wait(1500);
      return alive(id);
    } catch { return false; } finally { if (id === run) { try { office.reviewEnd(); } catch { /* 그림만 */ } } }
  }
  return { play, stop, get playing() { return office.reviewOn?.() || false; } };
}

// ── 🗣 기록 탭 카드 (HTML)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function grCard(cfg = {}, st = grState(), now = Date.now()) {
  const on = cfg.groupReview !== false, left = Math.max(0, (st.manualAt || 0) + GR.manualGapMs - now);
  const rows = st.list.slice().reverse().map(s => `<li><button type="button" class="grplay" data-grat="${+s.at || 0}">🎬 ${esc(s.day.slice(5))}${s.manual ? ' ✋' : ''}</button> <span class="muted">${s.n ? `${s.n}건 · ${won(s.sum)}` : '매매 없음'}</span></li>`).join('');
  return `<p class="note">${on ? '매일 밤 10시 넘어 직원들이 회의실에 모여 오늘 매매를 짧게 복기해요.' : '⚙ 에서 꺼져 있어요 (지금 복기·다시 보기는 돼요).'} 말은 코드가 일지로 만들어요 (AI 0원 · 매매엔 영향 없음).</p>
<div class="btnrow"><button type="button" id="gr-now"${left ? ' disabled' : ''}>🗣 지금 복기${left ? ` (${Math.ceil(left / 60e3)}분 뒤)` : ''}</button><button type="button" id="gr-stop">✋ 그만</button></div>
${rows ? `<ul class="grlist">${rows}</ul>` : '<p class="empty">아직 복기 기록이 없어요.</p>'}`;
}
