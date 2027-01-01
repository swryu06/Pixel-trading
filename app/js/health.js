// 🩺 v217 하루 정합성 점검 (코드 · AI 0원 · 보고만): 앱 켤 때 + 6시간마다 + 한국 날짜마다 요약 한 번
//  점검마다 ✓ ok · ⚠ warn · ⛔ bad + 쉬운 고치는 법. 돈에 관한 건 절대 자동으로 안 고침 (카운터도 안 고침 · 보고만)
//  거래소는 읽기만: 이미 쓰던 잔고 읽기(accounts) · 주문 목록 읽기(orders) 두 가지 · 주문·취소는 이 파일에 없음 · 새 주소 없음
//  가상·직접 주문 모드는 거래소 점검을 건너뜀 · 거래소 읽기는 5분에 한 번까지 (요청 한도)
import * as S from './store.js';
import * as J from './journal.js';
import { SCALP } from './sim.js';
import { RETENTION, IDB_KEYS } from './store.js';
import { SKIP } from './backup.js';
import { XH } from './risk.js';
import { hwItems, mergeLive } from './hwatch.js'; // 🩺 v228.133 시세 연결 · AI 키 (지금 상태)

export const HC = { firstMs: 20e3, everyMs: 6 * 3600e3, exMinMs: 5 * 60e3, exForceMs: 60e3, dustKRW: 5000, orderOldMin: 30, pendMin: 30, holdGraceMin: 30, longHoldMin: 24 * 60, lsWarn: 85, lsBad: 95, bigWarn: 0.9, capX: 1.2, bigRows: 30000, realTol: 5000, realFrac: 0.2, jLook: 300, saidKeep: 3 };
export const LV_KO = { ok: '✓', warn: '⚠', bad: '⛔' };
const RANK = { ok: 0, warn: 1, bad: 2 };
const fin = Number.isFinite;
const KST = 9 * 3600e3;
export const kday = ms => new Date(ms + KST).toISOString().slice(0, 10);
const won = n => Math.round(n || 0).toLocaleString('ko-KR');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ms = v => (typeof v === 'number' ? v : Date.parse(v));
const nm = p => p?.name || String(p?.market || '?').replace(/^KRW-/, '');
for (const k of ['health', 'healthSaid']) SKIP.add(k); // 다시 생기는 화면용 기록 (백업에 안 넣음 · backup.js 를 안 건드리고 등록)

// 한 점검 결과: { key, ko(점검 이름), lv, why(무엇이 이상한지), fix(고치는 법) }
const R = (key, ko, lv = 'ok', why = '', fix = '') => ({ key, ko, lv, why, fix });
const worst = xs => xs.reduce((a, x) => (RANK[x] > RANK[a] ? x : a), 'ok');

// ① 손절선 없는 보유 (없음·숫자 아님 → ⛔ · 매수가 이상인데 본전 이동·추적 기록이 없음 → ⚠)
const raised = p => !!(p.beDone || p.ride || p.ran || p.partialDone || p.halfDone || p.locked || p.checked || p.trailOn || (fin(+p.peak) && +p.peak > +p.entry));
export function checkStops(positions = []) {
  const bad = [], warn = [];
  for (const p of positions || []) {
    if (!p || p.mode === 'hand') continue; // ✋ 직접 주문 보유는 대표님이 정함
    const s = +p.stop;
    if (!fin(s) || s <= 0 || p.stop == null) bad.push(nm(p));
    else if (fin(+p.entry) && s >= +p.entry && !raised(p)) warn.push(nm(p));
  }
  if (bad.length) return R('stop', '손절선', 'bad', `손절선 없는 보유: ${bad.join(', ')}`, '빗썸 앱에서 그 코인 가격을 보고, 필요하면 💼 보유 카드에서 직접 파세요.');
  if (warn.length) return R('stop', '손절선', 'warn', `손절선이 매수가 이상인데 본전 이동 기록이 없음: ${warn.join(', ')}`, '보유 카드의 손절선을 확인해 주세요 (바로 팔릴 수 있어요).');
  return R('stop', '손절선');
}
// ② 숫자 깨진 보유 (수량·원금·매수가 NaN·0·음수) · 같은 id 두 번
export function checkShape(positions = []) {
  const broken = [], seen = new Map(), dup = [];
  for (const p of positions || []) {
    if (!p) { broken.push('빈 칸'); continue; }
    if (!(+p.qty > 0) || !(+p.cost > 0) || !(+p.entry > 0)) broken.push(nm(p));
    const k = `${p.market}|${p.id}`;
    if (seen.has(k)) dup.push(nm(p)); else seen.set(k, 1);
  }
  const out = [];
  if (broken.length) out.push(R('nan', '보유 숫자', 'bad', `수량·원금·매수가가 이상한 보유: ${broken.join(', ')}`, '빗썸 앱 잔고와 비교해 주세요. 앱이 자동으로 고치지 않아요.'));
  else out.push(R('nan', '보유 숫자'));
  if (dup.length) out.push(R('dup', '같은 보유 두 번', 'bad', `같은 코인·같은 번호가 두 번: ${dup.join(', ')}`, '두 번 팔려고 할 수 있어요. 빗썸 앱 잔고를 확인하고 Claude에게 화면을 보여 주세요.'));
  else out.push(R('dup', '같은 보유 두 번'));
  return out;
}
// ③ 최대 보유 시간을 한참 넘긴 보유 (매도 계획 없음이면 같이 알림)
export function checkOld(positions = [], now = Date.now()) {
  const xs = [];
  for (const p of positions || []) {
    if (!p || p.mode === 'hand' || !fin(+p.openedAt)) continue;
    const max0 = +p.maxMin > 0 ? +p.maxMin : p.scalp ? SCALP.maxMin : HC.longHoldMin, max = p.xh ? Math.max(max0, XH.maxMin) : max0, age = (now - p.openedAt) / 60e3; // ⏱ v211B 120분 보유(xh)는 정상
    if (age > max + HC.holdGraceMin) xs.push(`${nm(p)} ${Math.round(age)}분${fin(+p.target) && +p.target > 0 ? '' : ' (목표가 없음)'}`);
  }
  return xs.length ? R('old', '오래 보유', 'warn', `최대 보유 시간을 넘김: ${xs.join(', ')}`, '근무가 멈춰 있었는지 확인하고, 필요하면 보유 카드에서 파세요.') : R('old', '오래 보유');
}
// ④ 하루 숫자 (st.day.* ↔ 거래 일지) · 오토 매수 수
const LANES = { fast: ['fast'], desk: ['desk'] };
export function checkDay(st = {}, trades = [], cfg = {}, now = Date.now()) {
  const day = st.day || {}, d = day.date || kday(now), mode = cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? 'hand' : 'dry', why = [];
  const tm = t => (t.mode || 'dry') === mode;
  const opened = new Map(); // pid → via (오늘 산 것: 판 것 + 들고 있는 것)
  for (const t of trades || []) if (t && tm(t) && t.opened && fin(ms(t.opened)) && kday(ms(t.opened)) === d) opened.set(t.pid || `${t.market}|${t.opened}`, t.via || '');
  for (const p of st.positions || []) if (p && (p.mode || 'dry') === mode && fin(+p.openedAt) && kday(p.openedAt) === d) opened.set(p.id || `${p.market}|${p.openedAt}`, p.via || '');
  if (!fin(+day.trades)) why.push('오늘 매수 수가 숫자가 아님');
  else if (+day.trades < opened.size) why.push(`오늘 매수 수 ${day.trades}번 < 실제 산 것 ${opened.size}번 (하루 한도가 늦게 걸릴 수 있음)`);
  for (const [k, vias] of Object.entries(LANES)) {
    const n = [...opened.values()].filter(v => vias.includes(v)).length;
    if (n && fin(+day[k]) && +day[k] < n) why.push(`${k} 길 ${day[k]}번 < 실제 ${n}번`);
  }
  if (fin(+day.realized)) {
    const todayT = (trades || []).filter(t => t && tm(t) && fin(ms(t.at)) && kday(ms(t.at)) === d && fin(+t.pnl));
    const todayP = (st.positions || []).filter(p => p && (p.mode || 'dry') === mode && fin(+p.partPnl));
    // 날짜를 넘긴 보유는 전날 절반 익절(partPnl)이 섞여 오늘 몫을 알 수 없음 → 그날은 비교 안 함
    const cross = todayT.some(t => !t.opened || !fin(ms(t.opened)) || kday(ms(t.opened)) !== d) || todayP.some(p => !fin(+p.openedAt) || kday(+p.openedAt) !== d);
    if (!cross) {
      const sum = todayT.reduce((a, t) => a + +t.pnl, 0) + todayP.reduce((a, p) => a + +p.partPnl, 0), diff = +day.realized - sum;
      if (Math.abs(diff) > HC.realTol && Math.abs(diff) > Math.abs(sum) * HC.realFrac) why.push(`오늘 실현 손익 ${won(day.realized)}원 ↔ 일지 ${won(sum)}원 (차이 ${won(diff)}원 · 참고)`);
    }
  } else why.push('오늘 실현 손익이 숫자가 아님');
  const au = st.auto;
  if (au && au.bought != null && (!fin(+au.bought) || (+au.maxBuys > 0 && +au.bought > +au.maxBuys))) why.push(`오토 매수 수 ${au.bought}/${au.maxBuys}`);
  return why.length ? R('day', '하루 숫자', 'warn', why.join(' · '), '앱은 숫자를 고치지 않아요. 한도 계산이 맞는지 Claude에게 이 줄을 보여 주세요.') : R('day', '하루 숫자');
}
// ⑤ 거래 일지 수익률(pct) 빠진 줄
export function checkJournal(trades = []) {
  const xs = (trades || []).slice(-HC.jLook).filter(t => t && !fin(+t.pct));
  return xs.length ? R('jpct', '거래 일지', 'warn', `수익률 없는 거래 ${xs.length}건 (최근 ${HC.jLook}건 중)`, '성적 계산에서 빠질 수 있어요. 그대로 두셔도 매매엔 영향 없어요.') : R('jpct', '거래 일지');
}
// ⑥ 저장 공간 (폰 저장소 % · 큰 저장소 어림)
export function checkStorage(u = {}) {
  const pct = +u.pct || 0, est = u.big?.est, bp = est?.quota > 0 ? est.usage / est.quota : 0;
  if (pct >= HC.lsBad) return R('store', '저장 공간', 'bad', `폰 저장소 ${pct}% 참`, '⚙ 💾 저장 공간에서 오래된 기록을 줄이거나 백업 뒤 정리해 주세요.');
  if (pct >= HC.lsWarn || bp >= HC.bigWarn) return R('store', '저장 공간', 'warn', `폰 저장소 ${pct}%${bp ? ` · 큰 저장소 ${Math.round(bp * 100)}%` : ''}`, '곧 오래된 기록부터 잘려요. 백업을 한 번 받아 두세요.');
  return R('store', '저장 공간', 'ok', `${pct}%`);
}
// ⑦ 30분 넘게 걸린 결재 카드
export function checkPending(st = {}, now = Date.now()) {
  const p = st.pending, at = +(p?.createdAt || p?.at || 0);
  if (p && at > 0 && now - at > HC.pendMin * 60e3) return R('pend', '결재 카드', 'warn', `${nm(p)} 결재 카드가 ${Math.round((now - at) / 60e3)}분째 걸려 있음`, '결재 카드에서 승인·반려를 눌러 정리해 주세요.');
  return R('pend', '결재 카드');
}
// ⑧ 쌓인 기록이 상한을 넘음 (그림자·학습 기록)
export function checkCaps(loadFn = (k, f) => S.load(k, f)) {
  const xs = [];
  for (const [k, r] of Object.entries(RETENTION)) {
    if (r.kind !== 'count' || !(r.max > 0)) continue;
    let v; try { v = loadFn(k, []); } catch { continue; }
    if (Array.isArray(v) && v.length > r.max * HC.capX) xs.push(`${r.label || k} ${v.length}/${r.max}`);
  }
  for (const k of IDB_KEYS) {
    if (RETENTION[k]) continue;
    let v; try { v = loadFn(k, null); } catch { continue; }
    if (Array.isArray(v) && v.length > HC.bigRows) xs.push(`${S.GUARD_LABEL?.[k] || k} ${v.length}줄`);
  }
  return xs.length ? R('caps', '기록 상한', 'warn', `상한을 넘은 기록: ${xs.join(', ')}`, '앱이 다음 저장 때 줄여요. 계속 보이면 Claude에게 알려 주세요.') : R('caps', '기록 상한');
}

// ── 거래소 (실전만 · 읽기만) ────────────────────────────────────────────────
const amt = a => (+a?.balance || 0) + (+a?.locked || 0);
// ⑨ 앱 보유 ↔ 빗썸 잔고: 앱이 아는 양보다 빗썸에 적으면 ⛔ (먼지 5,000원 아래 · 파는 중인 코인 · 결과를 모르는 주문 코인은 뺌)
//  빗썸이 더 많은 건 대표님이 직접 가진 것일 수 있어 안 셈 (💾 잔고 비교가 따로 알림)
export function balanceItem(positions = [], acc = [], { prices = {}, skip = new Set() } = {}) {
  const want = {};
  for (const p of positions || []) if (p && p.mode === 'live' && +p.qty > 0) (want[p.market] ||= { q: 0, px: +p.entry || 0, n: nm(p) }).q += Math.max(0, +p.qty - (+p.tl?.fv || +p.tl?.pv || 0)); // 🎯 v228.265 이미 팔린 것을 아는 양은 뺌
  const xs = [];
  for (const [m, w] of Object.entries(want)) {
    if (skip.has(m)) continue;
    const have = amt((acc || []).find(a => a.currency === m.slice(4))), px = +prices[m] > 0 ? +prices[m] : w.px, short = (w.q - have) * px;
    if (short > HC.dustKRW) xs.push({ m, t: `${w.n} 앱 ${+w.q.toFixed(8)}개 · 빗썸 ${+have.toFixed(8)}개 (약 ${won(short)}원 모자람)` });
  }
  return xs.length ? { ...R('bal', '빗썸 잔고', 'bad', xs.map(x => x.t).join(' · '), '빗썸 앱에서 잔고·체결 내역을 확인해 주세요. 앱은 자동으로 사고팔지 않아요.'), coins: xs.map(x => x.m).sort() } : R('bal', '빗썸 잔고');
}
// ⑩ 오래 걸린 미체결 주문 (N분 넘음 · 취소 안 함)
export function ordersItem(orders = [], now = Date.now(), minMin = HC.orderOldMin) {
  const old = (orders || []).filter(o => o && (o.state == null || o.state === 'wait') && now - ms(o.created_at) > minMin * 60e3);
  return old.length ? R('ord', '미체결 주문', 'warn', `${minMin}분 넘은 미체결 ${old.length}건: ${old.slice(0, 5).map(o => `${String(o.market || '').replace(/^KRW-/, '')} ${o.side === 'bid' ? '매수' : '매도'}`).join(', ')}`, '빗썸 앱 → 주문 내역에서 확인해 주세요. 직접 거신 주문이면 괜찮아요 (앱은 취소하지 않아요).') : R('ord', '미체결 주문');
}
let exMemo = { at: 0, items: null };
export function _resetHealth() { exMemo = { at: 0, items: null }; }
export async function checkExchange({ cfg = {}, st = {}, api = null, prices = {}, closing = null, busy = () => false, seq = () => 0, now = Date.now(), force = false } = {}) {
  if (cfg.mode !== 'live') return [R('bal', '빗썸 잔고', 'ok', '가상·직접 주문 모드라 건너뜀'), R('ord', '미체결 주문', 'ok', '가상·직접 주문 모드라 건너뜀')];
  if (!cfg.bithumbKey || !api || typeof api.accounts !== 'function') return [R('bal', '빗썸 잔고', 'ok', '빗썸 키가 없어 건너뜀'), R('ord', '미체결 주문', 'ok', '빗썸 키가 없어 건너뜀')];
  if (exMemo.items && now - exMemo.at < (force ? HC.exForceMs : HC.exMinMs)) return exMemo.items; // 요청 한도: 5분에 한 번 (🩺 다시 점검 버튼은 1분)
  if (busy()) return exMemo.items || [R('bal', '빗썸 잔고', 'ok', '주문 중이라 다음에'), R('ord', '미체결 주문', 'ok', '주문 중이라 다음에')];
  const out = [];
  // 잔고 읽는 사이 체결되면 (읽은 잔고는 체결 전 · 앱 보유는 체결 후) 가짜 ⛔ → 읽기 전 실전 보유·주문 번호를 적어 두고 달라졌으면 다음에
  const snap = () => `${seq()}|${(st.positions || []).filter(p => p && p.mode === 'live').map(p => `${p.id}:${p.qty}`).sort().join(',')}`;
  try {
    const s0 = snap(), acc = await api.accounts();
    if (busy() || snap() !== s0) out.push(R('bal', '빗썸 잔고', 'ok', '그사이 주문이 오가 다음에'));
    else {
      const skip = new Set([...(st.orderIntents || []).map(x => x?.market), ...(st.positions || []).filter(p => closing?.has?.(p.id) || p.selling || p.sellAgain?.at > 0).map(p => p.market)].filter(Boolean));
      out.push(Array.isArray(acc) ? balanceItem(st.positions, acc, { prices, skip }) : R('bal', '빗썸 잔고', 'ok', '잔고를 못 읽어 건너뜀'));
    }
  } catch (e) { out.push(R('bal', '빗썸 잔고', 'ok', `잔고를 못 읽어 건너뜀 (${String(e?.message || e).slice(0, 40)})`)); }
  if (typeof api.orders === 'function') {
    try { out.push(ordersItem(await api.orders({ state: 'wait', limit: 100 }), now)); }
    catch (e) { out.push(R('ord', '미체결 주문', 'ok', `주문 목록을 못 읽어 건너뜀 (${String(e?.message || e).slice(0, 40)})`)); }
  } else out.push(R('ord', '미체결 주문', 'ok', '주문 목록 읽기가 없어 건너뜀'));
  exMemo = { at: now, items: out };
  return out;
}

// ── 한 번 돌리기 ───────────────────────────────────────────────────────────
export async function runHealth(engine, { now = Date.now(), exchange = true, force = false, trades = null, usage = null, loadFn } = {}) {
  const st = engine?.st || {}, cfg = engine?.cfg || {}, ps = st.positions || [];
  let tr = trades; if (!tr) { try { tr = J.trades() || []; } catch { tr = []; } }
  const safe = (f, key, ko) => { try { return f(); } catch (e) { return R(key, ko, 'warn', `점검 실패 (${String(e?.message || e).slice(0, 40)})`); } };
  const items = [
    safe(() => checkStops(ps), 'stop', '손절선'),
    ...(() => { try { return checkShape(ps); } catch (e) { return [R('nan', '보유 숫자', 'warn', `점검 실패 (${String(e?.message || e).slice(0, 40)})`)]; } })(),
    safe(() => checkOld(ps, now), 'old', '오래 보유'),
    safe(() => checkDay(st, tr, cfg, now), 'day', '하루 숫자'),
    safe(() => checkJournal(tr), 'jpct', '거래 일지'),
    safe(() => checkStorage(usage || S.storeUsage()), 'store', '저장 공간'),
    safe(() => checkPending(st, now), 'pend', '결재 카드'),
    safe(() => checkCaps(loadFn), 'caps', '기록 상한'),

    ...(() => { try { return hwItems(engine, now, { view: (() => { try { return S.srvView(); } catch { return false; } })() }); } catch { return []; } })(), // 🩺 v228.133
  ];
  if (exchange) {
    try { items.push(...await checkExchange({ cfg, st, api: engine?.api, prices: engine?.prices || {}, closing: engine?.closing, busy: () => !!(engine?.closing?.size || engine?.broker?.busy?.()), seq: () => engine?.broker?.seq?.() ?? 0, now, force })); }
    catch (e) { items.push(R('bal', '빗썸 잔고', 'ok', `건너뜀 (${String(e?.message || e).slice(0, 40)})`)); }
  }
  const n = items.filter(x => x.lv !== 'ok').length, bad = items.filter(x => x.lv === 'bad').length;
  return { at: now, items, n, bad, lv: worst(items.map(x => x.lv)) };
}

// ── 화면 ───────────────────────────────────────────────────────────────────
export const lastHealth = () => { try { return S.load('health', null); } catch { return null; } };
export const healthLine = res => (!res ? '🩺 점검: 아직 안 함' : `🩺 점검: 이상 ${res.n}${res.bad ? ` (⛔ ${res.bad})` : ''}`);
// 🩺 v228.133 6시간 점검 사이에도 시세 연결 · AI 키는 지금 상태로 (main.js 가 setHealthLive 로 걸어 둠)
let liveFn = null;
export const setHealthLive = f => { liveFn = typeof f === 'function' ? f : null; };
export function healthHtml(res = lastHealth()) {
  if (res && liveFn) { try { res = mergeLive(res, liveFn()); } catch { /* 예전 결과 그대로 */ } }
  if (!res) return `<p class="note" id="hcline">${esc(healthLine(res))}</p>`;
  const t = new Date(res.at + KST).toISOString().slice(5, 16).replace('T', ' ').replace('-', '/');
  const rows = (res.items || []).slice().sort((a, b) => RANK[b.lv] - RANK[a.lv]).map(x => `<div class="lv lv-${x.lv === 'ok' ? 'on' : x.lv === 'bad' ? 'off' : 'wait'}"><div class="lvh"><b>${LV_KO[x.lv] || ''} ${esc(x.ko)}</b></div>${x.why ? `<div class="lvb">${esc(x.why)}</div>` : ''}${x.lv !== 'ok' && x.fix ? `<div class="lve">👉 ${esc(x.fix)}</div>` : ''}</div>`).join('');
  return `<details class="hc" id="hcline"><summary><b>${esc(healthLine(res))}</b> <small class="muted">${esc(t)} · 보고만 (자동으로 안 고침)</small></summary><div class="lvlist">${rows}</div><p><button type="button" class="btn" data-hc-run="1">🩺 다시 점검</button></p></details>`;
}

// 알림 훅 (v216 notify.js 가 globalThis.ptNotify 를 걸어 두면 · 없으면 조용히 넘어감)
//  globalThis.ptNotify(text) 하나만 씀 (다른 모양의 함수를 잘못 부르지 않게)
function notifyHook() { return typeof globalThis.ptNotify === 'function' ? globalThis.ptNotify : null; }
// 같은 문제 키: 시세 따라 바뀌는 금액('약 N원')은 빼고 점검 + 코인 목록만
export const dupKey = x => `${x.key}|${Array.isArray(x.coins) ? x.coins.join(',') : String(x.why || '').replace(/[\d,.]+/g, '#')}`;
// 결과 알리기: ⛔ 는 지훈(WATCH)이 한 번씩 (같은 내용은 그날 한 번) · 한국 날짜마다 요약 한 번
export async function announce(res, { say = () => {}, notify, now = Date.now(), load = S.load, save = S.save } = {}) {
  if (!res) return { said: 0 };
  const d = kday(now), memo = (() => { try { return load('healthSaid', {}) || {}; } catch { return {}; } })(), out = { said: 0, sent: 0, sum: false };
  for (const k of Object.keys(memo)) if (k !== '_d' && (Date.parse(memo[k] + 'T00:00:00Z') || 0) < Date.parse(d + 'T00:00:00Z') - HC.saidKeep * 86400e3) delete memo[k];
  const f = notify === undefined ? notifyHook() : notify;
  for (const x of res.items || []) {
    if (x.lv !== 'bad') continue;
    const k = dupKey(x); if (memo[k] === d) continue;
    memo[k] = d; const text = `🩺 점검 ⛔ ${x.ko}: ${x.why}. ${x.fix}`;
    try { say('WATCH', text); out.said++; } catch { /* 화면 */ }
    if (f) { try { await Promise.resolve(f(text)); out.sent++; } catch { /* 알림 실패는 무시 */ } }
  }
  if (memo._d !== d) { memo._d = d; out.sum = true; try { say('WATCH', `🩺 오늘 점검 요약: 이상 ${res.n}개${res.bad ? ` (⛔ ${res.bad})` : ''}${res.n ? ` · ${res.items.filter(x => x.lv !== 'ok').map(x => x.ko).join(', ')}` : ' · 모두 괜찮아요'}`); } catch { /* 화면 */ } }
  try { save('healthSaid', memo); } catch { /* 기록용 */ }
  return out;
}

// 앱에 붙이기: 켠 뒤 20초 · 6시간마다 · 🩺 다시 점검 버튼
export function setupHealth({ engine, rerender = () => {}, doc = globalThis.document, timers = globalThis } = {}) {
  let running = false;
  const go = async (force = false) => {
    if (running) { try { rerender(); } catch { /* 화면 */ } return null; } running = true;
    try {
      const res = await runHealth(engine, { force });
      try { S.save('health', res); } catch { /* 화면용 */ }
      await announce(res, { say: (a, t) => engine?.ui?.say?.(a, t) });
      try { rerender(); } catch { /* 화면 */ }
      return res;
    } catch { return null; } finally { running = false; }
  };
  timers.setTimeout?.(() => go(), HC.firstMs);
  timers.setInterval?.(() => go(), HC.everyMs);
  doc?.addEventListener?.('click', e => { const b = e.target?.closest?.('[data-hc-run]'); if (!b) return; e.preventDefault(); b.disabled = true; b.textContent = '🩺 점검 중…'; go(true); });
  return { run: go };
}
