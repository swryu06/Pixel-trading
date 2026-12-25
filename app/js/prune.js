// 🗂 v217 안 쓰는 기능 정리 목록 (코드 · AI 0원 · 보여 주기만): 📋 장치 현황판(levers.js)의 그림자·증명 장치마다
//  처음 본 날 · 모인 묶음 · 증명 상태 · 마지막으로 묶음이 늘어난 때 → '정리 후보' 표시
//  정리 후보: 처음 본 지 14일↑ · 켜짐(실전) 아님 · ⚙ 끔 아님 · (묶음 < 필요한 수의 10% 또는 7일 동안 묶음이 안 늚)
//  끄기 버튼은 그 장치의 ⚙ 끄는 칸이 있을 때만 (누르면 확인 뒤 그 칸만 끔) · 자동으로는 아무것도 안 끔
//  📰 뉴스 감시는 끄지 않음: 피드가 멈추면 '큰 악재' 거부권·보유 코인 악재 알림이 같이 꺼짐 (v170 절대 안 꺼짐)
//  정리로 끈 장치는 증명 기준 K(Holm)에 그대로 남김 (levers.js famCount · pruneReg.off) → 남은 장치 증명이 쉬워지지 않음
//  덜 사게 하는 장치(🛑·🕒·🔍 등 안전 쪽)는 여기서 끄지 않음 · 여러 장치가 같이 쓰는 칸(김프·복기 교훈)도 버튼 없음
import { load, save, DEFAULT_SETTINGS } from './store.js';
import { leverSync } from './levers.js';

export const PR = { key: 'pruneReg', minDays: 14, quietDays: 7, frac: 0.1 };
// 장치 → ⚙ 끄는 칸 [설정 이름, 끈 값]
export const OFF = {
  gray: ['grayZone', 'off'], simLow: ['simLow', 'off'], simPick: ['simPick', 'off'], scene: ['scene2', 'off'], combo: ['combo15', 'off'],
  maker: ['makerBuy', 'off'], rescue: ['rescueBuy', 'off'], theme: ['themeLane', 'off'], fast: ['fastLane', false],
  evGate: ['evGate', 'off'], tourney: ['tourney', 'off'], cnBonus: ['cnBonus', 'off'], bigLane: ['bigLane', 'off'], bigDca: ['bigDca', 'off'], scalpSplit: ['scalpSplit', 'off'], chartFeat: ['chartFeat', 'off'],
  deskSwap: ['deskSwap', 'off'], sqzHist: ['sqzHist', 'off'], inspGray: ['inspGray', 'off'], inspRule: ['inspRule', 'off'], // 🎯🔍 v226.19
  newsCn: ['newsCoinness', 'off'], // ⚡ v226.35 고침: 코인니스도 정리 목록에서 끄기 (📰 기본 뉴스 · 보유 코인 악재 알림은 그대로)
};
const DAY = 86400e3, fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => (fin(ms) && ms > 0 ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/') : '—');
const LIVE = new Set(['open', 'blk', 'base']);

// 기록 갱신 (순수: 새 reg 를 돌려줌) · t0 처음 본 때(켠 때가 더 이르면 그때) · n 마지막 묶음 수 · nAt 묶음이 마지막으로 는 때
export function pruneTrack(rows = [], reg = {}, now = Date.now()) {
  const out = { ...(reg || {}) };
  for (const r of rows || []) {
    if (!r?.key) continue;
    const n = +r.ev?.n || 0, o = out[r.key] ? { ...out[r.key] } : { t0: now, n, nAt: now };
    if (fin(+r.at) && +r.at > 0 && +r.at < o.t0) o.t0 = +r.at;
    if (n > (+o.n || 0)) o.nAt = now;
    o.n = n; out[r.key] = o;
  }
  return out;
}
// 한 장치 판정
export function pruneItem(r, g = {}, now = Date.now()) {
  const need = +r.ev?.minN || 0, n = +r.ev?.n || 0, age = (now - (+g.t0 || now)) / DAY, quiet = (now - (+g.nAt || now)) / DAY;
  const proof = !(need > 0) || r.kind === 'info' || r.rule; // 증명 수를 안 쓰는 줄 (방식·규칙)
  const live = LIVE.has(r.state), off = r.mode === 'off';
  const few = need > 0 && n < need * PR.frac, stale = quiet >= PR.quietDays;
  const cand = !proof && !live && !off && age >= PR.minDays && (few || stale);
  const sw = OFF[r.key] && r.kind !== 'buy-less' && Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, OFF[r.key][0]) ? { k: OFF[r.key][0], v: OFF[r.key][1] } : null;
  const why = cand ? [few ? `묶음 ${n}/${need} (10% 미만)` : '', stale ? `${Math.floor(quiet)}일째 새 묶음 없음` : ''].filter(Boolean).join(' · ') : '';
  return { key: r.key, ko: r.ko, kind: r.kind, state: r.state, mode: r.mode, t0: +g.t0 || now, n, need, nAt: +g.nAt || now, age: Math.floor(age), cand, why, sw, proof };
}
export function pruneRows(cfg = {}, now = Date.now(), { rows = null, persist = true } = {}) {
  let rs = rows; if (!rs) { try { rs = leverSync(cfg, now).rows || []; } catch { rs = []; } }
  let reg0 = {}; try { reg0 = load(PR.key, {}) || {}; } catch { reg0 = {}; }
  const reg = pruneTrack(rs, reg0, now);
  if (persist && JSON.stringify(reg) !== JSON.stringify(reg0)) { try { save(PR.key, reg); } catch { /* 화면용 */ } }
  // 끈 직후 (현황판 10분 캐시): ⚙ 칸이 실제로 꺼져 있으면 '꺼짐'으로 덮어씀
  return rs.map(r => pruneItem(reg[r.key]?.off && OFF[r.key] && cfg?.[OFF[r.key][0]] === OFF[r.key][1] ? { ...r, mode: 'off', state: 'off' } : r, reg[r.key], now));
}
// 정리로 끈 표시 (K 계산에 남기기 · 화면 '꺼짐')
export function pruneMark(key, now = Date.now()) {
  let reg = {}; try { reg = load(PR.key, {}) || {}; } catch { reg = {}; }
  reg[key] = { ...(reg[key] || { t0: now, n: 0, nAt: now }), off: now };
  try { save(PR.key, reg); } catch { /* 표시 실패 → K 는 다음 동기화 때 */ }
  return reg;
}
// 끄기: 정리 후보 + 끄는 칸이 있는 것만 · 설정을 돌려줌 (저장은 부르는 쪽)
export function pruneOff(key, cfg = {}, items = null) {
  const it = (items || []).find(x => x.key === key);
  if (!it || !it.cand || !it.sw) return null;
  return { ...cfg, [it.sw.k]: it.sw.v };
}
export function pruneHtml(cfg = {}, now = Date.now(), items = null) {
  let xs; try { xs = items || pruneRows(cfg, now); } catch { return ''; }
  const c = xs.filter(x => x.cand), st = xs.filter(x => !x.proof);
  const btn = x => (x.sw ? `<button type="button" class="btn" data-prune-off="${esc(x.key)}">끄기 (⚙ ${esc(x.sw.k)})</button>` : `<small class="muted">${x.kind === 'buy-less' ? '안전 장치라 여기선 안 끔' : '끄는 칸 없음'}</small>`);
  const line = x => `<div class="lv lv-${x.cand ? 'wait' : 'sh'}"><div class="lvh"><b>${esc(x.ko)}</b><span class="lvc">${x.cand ? '정리 후보' : LIVE.has(x.state) ? '실전' : x.mode === 'off' ? '꺼짐' : '모으는 중'}</span></div>`
    + `<div class="lvb">처음 ${md(x.t0)} · 묶음 ${x.n}/${x.need} · 마지막 늘어남 ${md(x.nAt)}${x.why ? ` · ${esc(x.why)}` : ''}</div>${x.cand ? `<div class="lve">${btn(x)}</div>` : ''}</div>`;
  return `<details class="pr" id="prline"><summary><b>🗂 정리 후보 ${c.length}개</b> <small class="muted">자동으로 안 꺼요 · 14일↑ 묶음 10% 미만이거나 7일 새 묶음 없음</small></summary><div class="lvlist">${[...c, ...st.filter(x => !x.cand)].map(line).join('')}</div></details>`;
}
// 앱에 붙이기: 끄기 버튼 (확인 뒤 그 ⚙ 칸만 · 엔진 설정 다시 읽음)
export function setupPrune({ engine, saveSettings, settings, rerender = () => {}, doc = globalThis.document, ask = q => globalThis.confirm?.(q) } = {}) {
  doc?.addEventListener?.('click', e => {
    const b = e.target?.closest?.('[data-prune-off]'); if (!b) return;
    e.preventDefault();
    try {
      const key = b.getAttribute('data-prune-off'), items = pruneRows(engine.cfg, Date.now()), it = items.find(x => x.key === key);
      if (!it?.sw || !ask(`${it.ko} 를 ⚙ 에서 끌까요? (나중에 ⚙ 에서 다시 켤 수 있어요 · 끈 장치도 증명 기준 수에는 그대로 남아요)`)) return;
      const c = pruneOff(key, settings(), items); if (!c) return;
      saveSettings(c); engine.cfg[it.sw.k] = it.sw.v; pruneMark(key);
      try { leverSync(engine.cfg, Date.now(), true); } catch { /* 다음 10분 동기화 */ }
      engine.ui?.say?.('CHIEF', `🗂 ${it.ko} 를 ⚙ 에서 껐어요 (${it.why}).`);
      rerender();
    } catch { /* 화면 */ }
  });
}
