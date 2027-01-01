// 👔 대표 화면 정리 (v170) — 생각은 munder-difflin(HarnessMD/munder-difflin, MIT)에서 옮김:
//  "사람이 봐야 할 것만 한 곳에 모으고(받은 편지함), 연결 상태는 불빛으로, 긴 화면은 접어 둔다". 코드·그림은 복사하지 않고 새로 씀
//  index.html 은 거의 안 건드리고 시작할 때 화면에 덧붙임 (다른 버전과 합치기 쉽게)
//   🔌 연결 불빛 칩 · 🔔 대표님 할 일 칩 · 판정 상자 아래 '관망 · 🔍 감사로 안 삼' 줄 · 💾 깨진 저장 기록 상자 · 기록 탭 카드 접기 · 🧯 오류 기록 카드
//  매매 판단은 하나도 안 바꿈 (보여 주기만 · 요청 0)
import * as S from './store.js';
import * as J from './journal.js';
import { lightRows, LIGHT_DOT } from './links.js';
import { rtLight, rtChip } from './realtime.js'; // ⚡ v197 실시간 불빛
import { cgGate } from './community.js';
import { kitRows } from './kit.js'; import { wsLoad, wsTx } from './walletchk.js'; import { acTx } from './assetchk.js'; import { ngTx } from './novagate.js'; // 🔄📰 v228.243
import { errCardHtml, errCounts } from './errlog.js';
import { dispName } from './names.js';
import { lcOne, lcView } from './lowconf.js'; // 🎚 v228.x 확신도로 막힌 매수 성적표

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const ago = (ms, now) => { const m = Math.max(0, Math.round((now - ms) / 60e3)); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };

// ⏸ 아래 버튼 (안쪽 이름 kill 그대로 · 예전 상태도 그대로 읽힘)
export const KILL_WORD = Object.freeze({ on: '▶ 새 매수 다시', off: '⏸ 새 매수 멈춤', sub: '보유 손절·정리는 계속' });
// ⏸ v228.34 why: 자동 멈춤 이유 ({by, why} 또는 서버 {by, w}) → 버튼 아래 '자동 멈춤 · 이유' (대표님이 멈춘 것은 예전 글)
const escK = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const killSub = (on, why) => on && why && typeof why === 'object' && why.by && why.by !== 'owner' ? `자동 멈춤 · ${String(why.w || why.why || why.by).slice(0, 60)}` : KILL_WORD.sub;
export const killHtml = (on, why = null) => `${on ? KILL_WORD.on : KILL_WORD.off}<small>${escK(killSub(on, why))}</small>`;
// 🚧 빗썸 이상 한 줄 (아래 막대)
export const downMsg = (down, now = Date.now()) => `🚧 빗썸 응답 이상 ${Math.max(1, Math.round((now - (down?.since || now)) / 60e3))}분째 · 새로 안 삼 · 보유 감시 계속`;

// 🧾 판정 상자 아래: 마지막 회의가 어디서 멈췄나 (J.OUTCOME_LABEL 그대로)
const BUY_R = new Set(['buy', 'probe', 'timing', 'wait', 'waitbuy', 'waitprobe']);
const WAIT_R = new Set(['chasewait', 'latewait', 'driftwait']);
// 회의 전에 멈춘 이유 (회의가 안 열림) → '마지막 분석:' · 나머지는 '마지막 회의:'
export const PRE_MEET = new Set(['same', 'nocoin', 'gate', 'precheck', 'cash', 'protect', 'sim']);
const MEET_R = { has: r => !!r && !PRE_MEET.has(r) };
//  🔧 v192: 영어 키(ZEN·ACE·GUARD) 대신 한국 이름 · ⚙ 도현 빼기(cfg.zenOff 켬)면 도현 몫은 다인 (dispName)
export function verdictWhy(o = J.lastOutcome(), now = Date.now(), cfg = null) {
  if (!o?.reason) return '';
  let lab = (J.OUTCOME_LABEL[o.reason] || [o.reason])[0];
  lab = lab.replace(/^도현(?= )/, dispName('ZEN', cfg)).replace(/(?<![A-Za-z])(ZEN|BLITZ|ACE|GUARD)(?![A-Za-z])/g, k => dispName(k, cfg));
  const side = BUY_R.has(o.reason) ? '매수' : WAIT_R.has(o.reason) ? '대기' : '관망';
  return `${lab.includes(side) ? lab : `${side} · ${lab}`}${o.at ? ` (${ago(o.at, now)})` : ''}`;
}

// ⚡ v178 칩 다시 계산 기준: 기록을 저장한 횟수 · 분 · 설정 · 엔진 상태(넓힌 감시 · 모델 대신 씀 · 날짜)가 같으면 같은 결과
//  🔧 v183: 전체 저장 횟수(writeSeq) 대신 칩이 실제로 읽은 기록(keys)의 저장 횟수만 (엔진이 5초마다 lastTick·보유를 써서 늘 다시 세던 것) · keys 를 모르면 예전 그대로
//  🔧 v183 검사: 모듈 기억(sceneRows · hourPauseNow · leverSync 10분)으로 읽은 줄은 keys 에 안 잡힐 수 있음 → 그 줄 칩은 분이 바뀔 때(최대 60초) 새로 셈 (알고 받아들인 한계)
let cfgRef = null, cfgN = 0;
export function chipSig(cfg, ctx = {}, now = Date.now(), keys = null) {
  if (cfg !== cfgRef) { cfgRef = cfg; cfgN++; }
  let w = ''; try { w = JSON.stringify(ctx.wideNow ?? null); } catch { w = '?'; }
  const kv = keys ? [...keys].sort().map(k => `${k}:${S.keyVer(k)}`).join(',') : `*${S.writeSeq()}`; // 이름을 모르면 예전처럼 전체 저장 횟수
  return `${kv}|${Math.floor(now / 60e3)}|${cfgN}|${ctx.today || ''}|${ctx.fableBad ? 1 : 0}${[].concat(ctx.down56 || []).join(',')}|${w}`;
}
// 🔔 대표님만 할 수 있는 일 (한 곳에서만 정함 → 칩 숫자 · 누르면 첫 번째로)
//  ctx: { st, cfg, autoOn, phase, today, bkDay, autoDay, storeBad, stateFail } · 💾 v228.17 autoDay: 자동 백업이 있는 마지막 날 (오늘이면 백업 알림 안 함)
export function ownerNeeds({ st = {}, cfg = {}, autoOn = false, phase = '', today = '', bkDay = '', autoDay = '', storeBad = [], stateFail = 0, memOnly = [], trades = null, hw = [] } = {}) {
  const out = [], add = (k, t, go) => out.push({ k, t, go });
  for (const x of Array.isArray(hw) ? hw : []) if (x?.k && x?.t) add(x.k, x.t, x.go || 'health'); // 🩺 v228.133 빗썸 연결 끊김 · Claude 키 거절 (맨 앞)
  if (storeBad.length || stateFail || memOnly.length) add('store', storeBad.length ? '💾 깨진 저장 기록 고치기' : '💾 폰 저장 공간 확인', 'store'); // 🚨 v178 memOnly: 중요 기록을 폰에 못 씀
  for (const p of st.positions || []) if (p?.exitFail?.alarmAt) add('stopsell', `🚨 ${p.name || p.market} 손절 매도가 안 됨`, 'trade');
  for (const p of st.positions || []) if (p?.mode === 'hand' && p?.sellAsk) add('hand', `✋ ${p.name || p.market} 빗썸 앱에서 팔고 '팔았어요'`, 'trade');
  const pd = st.pending;
  if (pd && !autoOn && !pd.dip && !pd.confirm) add('approve', `✍ ${pd.name || '매수'} 결재 기다림`, 'approval');
  if (st.credit) add('credit', '💳 Claude 충전금 부족 (충전하면 자동으로 다시)', 'credit');
  const tradedToday = (trades || []).some(t => kstDay(Date.parse(t?.at) || +t?.at || 0) === today);
  if (phase === 'off' && today && bkDay !== today && autoDay !== today && tradedToday) add('backup', '💾 오늘 기록 백업', 'backup');
  return out;
}
export const isOwnerNeeded = ctx => ownerNeeds(ctx).length > 0;

// 📂 기록 탭 카드 접기: 열림/닫힘을 카드마다 기억 ({ 카드: 1 열림 | 0 닫힘, _all: 1 이면 모두 열림 })
// 📁 v181: 이 탭에 있는 동안만 기억 (앱을 켜거나 다른 탭에 갔다 오면 전부 접힘 · 예전 pt.fold 는 켤 때 지움)
export const FOLD_KEY = 'fold';
// 카드 → 📸 한 장 요약 🆕 장치 줄 (상태 칩)
export const FOLD_KIT = { evcard: 'evgate', bigcard: 'big', tncard: 'tourney', fastcard: 'fast', waitscorecard: 'wait', chasecard: 'chase', surgecard: 'surge', newscard: 'news', themecard: 'theme', autcard: 'autopsy', protcard: 'protect', taropromo: 'taroPromote', numcard: 'numcheck', inspcard: 'insp', nums2card: 'newnums', rescuecard: 'rescue', shortcard: 'short', debatecard: 'numdebate', chiefcard: 'chief', upgatecard: 'wide', confirmcard: 'beplus', barcard: 'passbrake', talkcard: 'talk', makercard: 'makerbuy', hourcard: 'hourgate', v175card: 'combo', leverscard: 'levers' }; // 📏 v169 기준 점수 검사 카드 → 🛑 브레이크 상태 · 🔀 v175 카드 → ✖ 조합 ×1.5 상태
const FOLD_LINE = { stats: '거래 수 · 승률 · 손익을 한눈에', errcard: '앱이 못 잡고 지나간 오류 (키는 지우고 남김)' };
// 첫 문장만 (쉬운 한 줄)
export function firstLine(text, max = 64) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const m = t.match(/^.+?(?:[.!?。](?=\s|$)|니다(?=[\s.])|요(?=[\s.]))/);
  const s = (m ? m[0] : t).replace(/[.。]$/, '');
  const a = Array.from(s); // 글자 단위 (이모지 반쪽 안 자름)
  return a.length > max ? a.slice(0, max - 1).join('') + '…' : s;
}
export const foldOpen = (fold, key) => (fold?._all ? true : fold?.[key] === 1);

export function setupOwner({ engine, $ = s => document.querySelector(s), showTab = () => {}, showCard = () => {}, openRecap = () => {}, doc = globalThis.document, autoDay = () => '', hw = () => [], openHealth = () => {} } = {}) {
  if (!doc?.querySelector) return { tick() {} };
  const strip = doc.querySelector('.strip'); // 🎨 v194 칩 줄은 ☰ 메뉴 창 안
  const mk = (tag, attrs = {}, html = '') => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.innerHTML = html; return el; };
  // 🔔 · 🔌 칩
  const bell = mk('button', { type: 'button', id: 'bell', class: 'chip bell hide', 'aria-label': '대표님 할 일' });
  const lights = mk('button', { type: 'button', id: 'lights', class: 'chip lights', 'aria-label': '연결 상태' }, '🔌');
  if (strip) { strip.insertBefore(bell, strip.firstChild); const ai = doc.getElementById('aicost'); (ai?.nextSibling ? strip.insertBefore(lights, ai.nextSibling) : strip.appendChild(lights)); }
  // 💾 깨진 저장 기록 상자 (어느 탭에서나 보이게 머리 아래)
  const storeBox = mk('div', { id: 'storebad', class: 'px storebad hide', role: 'alert' });
  doc.querySelector('header')?.after(storeBox);
  // 🧾 판정 상자 아래 한 줄
  const why = mk('div', { id: 'v-why', class: 'vwhy' });
  doc.querySelector('#tab-office .verdict')?.after(why);
  // 🧯 오류 기록 카드 (기록 탭 맨 아래)
  const rec = doc.getElementById('tab-record');
  if (rec && !doc.getElementById('errcard')) rec.appendChild(mk('div', { class: 'px card' }, '<h2>🧯 숨은 오류 기록</h2><div id="errcard"></div>'));
  const ctx = (now = Date.now()) => ({ st: engine.st, cfg: engine.cfg, autoOn: !!(engine.autoOn || engine.scalpAuto), phase: engine.ph().phase, today: engine.ph().kst.date, bkDay: S.load('bkDay', ''), autoDay: (() => { try { return String(autoDay() || ''); } catch { return ''; } })(), storeBad: S.badKeys(), stateFail: S.storeIssue.stateFail, memOnly: S.memOnlyKeys(), trades: null, now, hw: (() => { try { return hw() || []; } catch { return []; } })() });
  let tradesAt = 0, tradesC = null; // 백업 알림용 거래 일지는 1분에 한 번만 읽음 (매초 전체를 읽지 않게)
  const needs = () => { const c = ctx(); if (c.phase === 'off' && c.bkDay !== c.today && c.autoDay !== c.today) { if (!tradesC || c.now - tradesAt > 60e3) { tradesC = J.trades(); tradesAt = c.now; } c.trades = tradesC; } return ownerNeeds(c); };
  const go = it => {
    if (!it) return;
    const scroll = sel => setTimeout(() => doc.querySelector(sel)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 60);
    if (it.go === 'store') return scroll('#storebad');
    if (it.go === 'trade') { showTab('trade'); return scroll('#positions'); }
    if (it.go === 'approval') { showTab('office'); return scroll('#approval'); }
    if (it.go === 'backup') return openRecap();
    if (it.go === 'health') return openHealth(); // 🩺 v228.133
    if (it.go === 'credit') return showCard('<div class="recap"><header><b>💳 Claude 충전금 부족</b><button data-x aria-label="닫기">✕</button></header><p>Anthropic 콘솔(console.anthropic.com)에서 충전해 주세요. 충전되면 30분 안에 저절로 다시 분석해요. 그동안 보유 코인 손절·정리는 계속 지켜요.</p></div>');
  };
  const rtOf = now => { try { return rtLight(engine.rtInfo?.(), engine.cfg, now); } catch { return null; } }; // ⚡ v197
  bell.onclick = () => go(needs()[0]);
  lights.onclick = () => {
    const now = Date.now(), rows = lightRows({ cfg: engine.cfg, down: engine.down, credit: engine.st.credit, cg: cgGate, rt: rtOf(now) }, now);
    showCard(`<div class="recap lightsheet"><header><b>🔌 연결 상태</b><button data-x aria-label="닫기">✕</button></header><table class="sb">${rows.map(r => `<tr><td>${LIGHT_DOT[r.c]} ${esc(r.label)}</td><td>${esc(r.t)}</td></tr>`).join('')}</table>`
      + '<p class="note">새로 묻지 않고 최근 기록만 보여 줘요. 쉬는 연결은 30초 → 1분 → 2분 → 4분 → 최대 10분 뒤 다시 해 보고, 앱을 다시 보거나 인터넷이 돌아오면 바로 다시 해요. 사이트가 거절한 경우(요청 한도 등)는 그대로 쉬어요.</p></div>');
  };
  // 💾 상자 버튼: 복구 시도 · 새로 시작 (두 번 확인)
  storeBox.onclick = ev => {
    const b = ev.target.closest?.('[data-fix]'); if (!b) return;
    const key = b.dataset.key, label = S.GUARD_LABEL[key] || key, msg = storeBox.querySelector('.sbmsg');
    if (b.dataset.fix === 'retry') {
      if (S.retryBad(key)) { if (msg) msg.textContent = `✓ ${label}이(가) 제대로 읽혀요. 다시 시작합니다…`; setTimeout(() => globalThis.location?.reload(), 600); }
      else if (msg) msg.textContent = key === 'settings' ? `✗ ${label}은(는) 아직 깨져 있어요. ⚙에서 빗썸·Claude 키를 다시 넣은 뒤 '새로 시작'을 고르세요 (넣은 키가 저장돼요).` : `✗ ${label}은(는) 아직 깨져 있어요. 📂 백업 불러오기(⚙ 맨 아래) 뒤 다시 눌러 보거나 '새로 시작'을 고르세요.`;
      return;
    }
    const warn = key === 'state' ? '\n실전 보유 코인이 있다면 빗썸 앱에서 직접 확인해 주세요 (앱이 그 코인을 모를 수 있어요).' : '';
    const kept = S.keepBadNow(key); // 원본 사본이 정말 남았을 때만 '남겨 둡니다'
    if (!globalThis.confirm?.(`${label}을(를) 새로 시작할까요? ${kept ? '깨진 원본은 따로 남겨 둡니다.' : '⚠ 폰에 자리가 없어 깨진 원본을 따로 남기지 못했어요. 새로 시작하면 깨진 원본은 지워집니다.'}${warn}`)) return;
    if (!globalThis.confirm?.(`정말 ${label}을(를) 새로 시작합니다. 되돌릴 수 없어요. 계속할까요?`)) return;
    const fb = { state: S.DEFAULT_STATE, settings: S.DEFAULT_SETTINGS, journal: [], preds: [] }[key];
    S.resetBad(key, fb);
    if (msg) msg.textContent = `✓ ${label}을(를) 새로 시작했어요. 다시 시작합니다…`;
    setTimeout(() => globalThis.location?.reload(), 600);
  };
  // 📂 접기
  try { S.remove(FOLD_KEY); } catch { /* 없음 */ }
  let F = {}; // 📁 v181 폰에 저장 안 함
  const fold = () => F;
  const cards = () => (rec ? [...rec.querySelectorAll(':scope > .card')] : []);
  const keyOf = card => card.dataset.fold || (card.dataset.fold = card.querySelector('[id$="card"]')?.id || card.querySelector('[id]')?.id || firstLine(card.querySelector('h2')?.textContent, 20));
  const applyFold = () => {
    const f = fold();
    for (const card of cards()) {
      const k = keyOf(card), h2 = card.querySelector(':scope > h2'); if (!h2) continue;
      if (!card.querySelector(':scope > .foldline')) {
        card.classList.add('foldable');
        h2.setAttribute('role', 'button'); h2.tabIndex = 0;
        const note = card.querySelector(':scope > p.note');
        h2.after(mk('div', { class: 'foldline' }, `<span class="fl">${esc(FOLD_LINE[k] || firstLine(note?.textContent) || '')}</span><span class="fchip"></span>`));
        h2.onclick = ev => { if (ev.target.closest('button,a,input,select')) return; const f2 = fold(), open = !card.classList.contains('folded'); delete f2._all; f2[k] = open ? 0 : 1; card.classList.toggle('folded', open); if (!open) refreshChips(); };
      }
      card.classList.toggle('folded', !foldOpen(f, k));
    }
  };
  let kitAt = 0, kitSig = '', kitLast = {}, kitKeys = null;
  const refreshChips = (force = true) => {
    // ⚡ v178: 5초마다 다시 계산하던 것 → 저장된 기록·설정·분이 그대로면 지난 결과를 씀 (접기·펼치기 때는 늘 다시)
    const kctx = { edView: engine.st?.edView, wideNow: engine.wideNow, fableBad: engine.llm?.claude?.fableBad, down56: [...(engine.llm?.claude?.bad56 || [])], today: engine.ph().kst.date }, sig = chipSig(engine.cfg, kctx, Date.now(), kitKeys);
    let kit = kitLast;
    if (force || sig !== kitSig) {
      try { const [rows, keys] = S.readKeys(() => kitRows(engine.cfg, kctx)); kit = Object.fromEntries(rows.map(r => [r[3], r[1]])); kitKeys = keys; } catch { kit = {}; kitKeys = null; }
      kitLast = kit; kitSig = chipSig(engine.cfg, kctx, Date.now(), kitKeys); // 방금 읽은 기록 이름으로 (다음 5초에 같으면 안 셈)
    }
    for (const card of cards()) { const c = card.querySelector(':scope > .foldline .fchip'); if (!c) continue; const st = kit[FOLD_KIT[keyOf(card)]]; c.textContent = st || ''; c.classList.toggle('hide', !st); }
    kitAt = Date.now();
  };
  // 모두 펼치기 · 접기 (📸 한 장 요약 옆)
  const row = rec?.querySelector(':scope > .btnrow');
  let all = null;
  if (row) {
    all = mk('button', { type: 'button', id: 'fold-all' }, '📂 모두 펼치기');
    all.onclick = () => { const open = !fold()._all; F = open ? { _all: 1 } : {}; applyFold(); all.textContent = open ? '📁 모두 접기' : '📂 모두 펼치기'; if (open) refreshChips(); };
    row.appendChild(all);
  }
  applyFold();
  // 📁 v181 기록 탭에 들어올 때: 카드 · 카드 속 접기(details) 전부 닫음 (탭 안에서 다시 그릴 때는 안 부름)
  const collapseAll = () => {
    F = {}; applyFold();
    if (all) all.textContent = '📂 모두 펼치기';
    for (const d of rec?.querySelectorAll('details[open]') || []) d.open = false;
  };
  let lastErr = '';
  const tick = (now = Date.now()) => {
    try {
      // 🔌 불빛 칩: 점 여섯 개
      const rows = lightRows({ cfg: engine.cfg, down: engine.down, credit: engine.st.credit, cg: cgGate }, now);
      let rtTail = ''; try { rtTail = ' ' + rtChip(engine.rtInfo?.(), engine.cfg, now); } catch { /* ⚡ v197 표시만 */ }
      const dots = '🔌' + rows.map(r => LIGHT_DOT[r.c]).join('') + rtTail; // ⚡ v197 ⚡🟢3초 (초록 실시간 · 노랑 다시 연결 중 · 회색 꺼짐)
      if (lights.textContent !== dots) lights.textContent = dots;
      lights.classList.toggle('bad', rows.some(r => r.c === 'bad'));
      // 🔔 대표님 할 일
      const n = needs(); bell.textContent = `🔔 ${n.length}`; bell.classList.toggle('hide', !n.length); bell.title = n.map(x => x.t).join(' · ');
      // 🧾 관망 이유
      let w = verdictWhy(J.lastOutcome(), now, engine.cfg);
      if (w && J.lastOutcome()?.reason === 'lowconf') { try { const one = lcOne(lcView(engine.cfg, now, engine.st?.lcb || null, !!S.srvView?.())); if (one) w += ` · ${one}`; } catch { /* 🎚 v228.x 보기만 */ } } // 🎚 v228.x 막힌 것 성적 한 줄 (30초 기억 · 서버 보기면 서버 값)
      why.textContent = w ? `${MEET_R.has(J.lastOutcome()?.reason) ? '마지막 회의' : '마지막 분석'}: ${w}` : ''; why.classList.toggle('hide', !w);
      // 💾 깨진 저장 기록
      const bad = S.badKeys();
      storeBox.classList.toggle('hide', !bad.length);
      const sig = bad.map(k => k + (S.storeIssue.bad[k]?.kept ? 1 : 0)).join(',');
      if (bad.length && storeBox.dataset.sig !== sig) {
        storeBox.dataset.sig = sig;
        storeBox.innerHTML = `<b>💾 폰에 저장된 기록이 깨져서 읽지 못했어요</b><p>덮어쓰지 않고 그대로 두었어요. 고칠 때까지 <b>새로 사지 않아요</b> (${esc(S.badEffect(bad))}).</p>`
          + bad.map(k => `<div class="sbrow"><span>${esc(S.GUARD_LABEL[k] || k)} · ${esc(S.storeIssue.bad[k]?.why || '')}${S.storeIssue.bad[k]?.kept ? ' · 원본 따로 보관함' : ' · ⚠ 원본 사본 못 남김 (자리 없음)'}</span><button type="button" data-fix="retry" data-key="${esc(k)}">🔁 복구 시도</button><button type="button" data-fix="reset" data-key="${esc(k)}">🆕 새로 시작</button></div>`).join('')
          + '<p class="sbmsg note"></p>';
      }
      // 기록 탭이 보이면: 접힌 카드 상태 칩 (5초마다) · 오류 카드
      if (rec?.classList.contains('on')) {
        if (cards().some(c => !c.classList.contains('foldable') && c.querySelector(':scope > h2'))) { applyFold(); refreshChips(); } // 나중에 붙은 카드도 접히게
        else if (now - kitAt > 5e3) refreshChips(false);
        const ec = doc.getElementById('errcard'), h = errCardHtml(engine.ph().kst.date);
        if (ec && h !== lastErr) { ec.innerHTML = h; lastErr = h; }
      }
    } catch { /* 화면 보조: 실패해도 앱은 그대로 */ }
  };
  // 📋 v183 D-n 칩: 기록 탭에 들어온 뒤(전부 접힘) 이 카드 하나만 펼침 · 돌려줌: 그 카드 (없으면 null)
  const openOnly = key => {
    const card = cards().find(c => keyOf(c) === key);
    if (!card) return null;
    F = { [key]: 1 }; applyFold();
    return card;
  };
  return { tick, needs, go, applyFold, refreshChips, collapseAll, openOnly };
}

// 💸 AI 비용 카드 '📏 최대 입력' 칸: 한 번에 보낸 가장 긴 입력 (10만 토큰 넘으면 Haiku 값 5배라 ⚠)
export const maxPromptCell = c => (c?.max > 0 ? `${c.max > 100_000 ? '⚠ ' : ''}${c.max >= 1000 ? Math.round(c.max / 1000) + 'K' : c.max}` : '—');

// 📸 한 장 요약에 붙는 줄: 🔌 연결 6개 · 🧯 숨은 오류 수 (오늘/7일) · 💾 깨진 저장 기록 (요청 0 · 기록만 읽음)
export function onePageOwnerHtml({ cfg = {}, down = null, credit = null, today = kstDay(), now = Date.now() } = {}) {
  try {
    const rows = lightRows({ cfg, down, credit, cg: cgGate }, now), ec = errCounts(today, 7);
    const e7 = Object.values(ec).reduce((a, b) => a + b, 0), bad = S.badKeys();
    return `<h4>🔌 연결 · 🧯 오류 · 💾 저장</h4><table class="kit">${rows.map(r => `<tr><td>${LIGHT_DOT[r.c]} ${esc(r.label)}</td><td>${esc(r.t)}</td></tr>`).join('')}`
      + `<tr><td>🧯 숨은 오류</td><td>오늘 ${ec[today] || 0}번 · 7일 ${e7}번</td></tr>`
      + `<tr><td>💾 저장 기록</td><td>${bad.length ? `깨짐: ${esc(bad.map(k => S.GUARD_LABEL[k] || k).join(', '))} (새로 안 삼)` : '정상'}</td></tr>`
      + `<tr><td>🔄 지갑 맞추기 (5분)</td><td>${esc(wsTx(wsLoad().last).replace(/^🔄 지갑 맞추기:? ?/, ''))}</td></tr><tr><td>🧮 총자산 대사</td><td>${esc(acTx())}</td></tr><tr><td>📰 기찬 AI</td><td>${esc(ngTx().replace(/^📰 기찬[^:]*: /, ''))}</td></tr></table>`;
  } catch { return ''; }
}
