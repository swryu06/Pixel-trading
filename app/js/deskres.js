// 🎯 v228.50 유진 결과 한 줄 (대표님: "삽니다 하고 안 샀는데 아무 말이 없어" · 코드 · AI 0원 · 매매는 그대로)
//  · 유진 매수 시도(deskTry: 신호 · 🔁 60초 재시도 · ↩ 재진입)마다 결과를 정확히 한 줄 (유진 말):
//    '✅ {코인} 체결 {원}원 (평균 {값})' | '✅ {코인} 추가 체결 {원}원 (평균 {전}→{후})' (➕ v228.62) | '✗ {코인} 못 삼: {이유} · {60초 뒤 다시 | ↩ 재진입 감시 | 다시 안 함}'
//  · 이유는 모든 실패 길에서: 지정가 안 사짐 · 값 움직임 · 다른 데스크 매수 중 · 주문 직전 확인(멈춤·쉼·유의·한도) · 다인 감사 ·
//    ⏳ 타임머신 거름 · 거래소 거절(최소 주문·잔고·API) · 호가 깊이 · 결과 모름 · 오류
//  · 90초 지켜보기: 결정(주문 길로 넘어간 때) 뒤 90초 안에 결과가 없으면 '✗ 못 삼: 결과 확인 안 됨' (늦게 체결이 오면 ✅ 한 줄 더)
//  · ✈️ 못 산 것도 텔레그램 (⚙ tgMiss · 기본 켬): 같은 코인+이유 10분에 1번 · 하루 60번 → 그 뒤 '그만 보냄' 한 번 · 줄(notify)에 넣기만
//  · 📋 장치 현황판 '🎯 유진 오늘: 결정 n · 체결 a · 못 삼 b (이유 top3)' · ☁️ 서버 모드: stSlice 'dr' → 폰 (st.drView)
//  · 엔진·desk.js·broker.js 본문은 그대로: main.js 가 drInstall(engine) 로 고리만 닮 (deskTry · 재시도 기억 · broker.buy 바깥 한 겹)
//  · 저장: pt.deskRes (오늘 셈 · 텔레그램 하루 수 · 💾 LEVER_KEYS)
import { load, save } from './store.js';
import { tgSend, tgReady, tgMuted } from './notify.js';
import { scTag } from './deskscore.js'; // 🧠 v228.70

export const DR = Object.freeze({ key: 'deskRes', dogMs: 90e3, tgGapMs: 10 * 60e3, tgDay: 60, whyMax: 30, top: 3 });
export const tgMissOf = cfg => (cfg?.tgMiss === 'off' ? 'off' : 'on');
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const won = x => Math.round(+x || 0).toLocaleString('ko-KR');
const pxS = x => (+x > 0 ? (+(+x).toPrecision(6)).toLocaleString('ko-KR') : '—');
const cut = (s, n = 80) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// ── 이유 → 짧은 한국어 (순수) · e: 주문 길(broker.buy)에서 난 오류 (있으면 꼬리표로 먼저 봄)
export function drReason(no, e = null) {
  let s = cut(no ?? e?.message ?? '', 200), m;
  if (!s) return '이유 모름 (주문 안 됨)';
  s = s.replace(/^주문 길: /, '');
  if (e?.tmSkip || /^⏳ 타임머신:/.test(s)) { m = s.match(/기대 (-?[\d.]+)%/); return `⏳ 타임머신 거름${m ? ` (기대 ${m[1]}%)` : ''}`; }
  if ((m = s.match(/단계별 매수에 안 사져서 사지 않았어요 \((.*)\)$/))) { const w = m[1]; return /^주문 직전/.test(w) ? `주문 직전 확인: ${cut(w.replace(/^주문 직전 안 삼: /, ''), 60)}` : `지정가 안 사짐 (${cut(w, 60)})`; }
  if ((m = s.match(/매수호가 (\d+)초 대기에 안 사져서/))) return `지정가 ${m[1]}초 안 사짐`;
  if ((m = s.match(/주문 직전 다시 보니 안 삼: (.*)$/))) return `주문 직전 확인: ${cut(m[1], 60)}`;
  if ((m = s.match(/값이 ([+-]?[\d.]+)% 움직여/))) return `값이 움직임 (${m[1]}%)`;
  if ((m = s.match(/^값이 움직임 \((.*)\)$/))) return `값이 움직임 (${m[1]})`;
  if (/최소 주문/.test(s)) return '최소 주문 금액(5,000원) 미만';
  if (s === '이미 보유') return '이미 보유 중'; if (s === '이미 보유 (다른 팀)') return '회의·하준이 보유 중'; // 🔓 v228.60 다른 매수 중보다 먼저 보는 진짜 이유
  if (s === '호가 깊이' || /호가 깊이/.test(s)) return '호가 깊이 모자람';
  if (s === '손실 한도' || /손절 −[\d.]+% > 한도/.test(s)) return '손절 폭이 손실 한도보다 큼';
  if (/주문 결과를 아직 몰라요|결과를 아직 확인 중/.test(s)) return '주문 결과 확인 중 (잔고로 다시 맞춤)';
  if (/insufficient|잔고|주문 가능 금액|balance/i.test(s)) return `잔고 부족 (${cut(s, 50)})`;
  if (e && !e.bookSkip && !e.makerMiss) return `거래소 거절: ${cut(s, 60)}`; // 결과를 아는 거절 (API 오류 등)
  return cut(s, 80);
}
// 같은 이유 묶기 (숫자 뺌 · 10분 제한·top3)
export const drKey = why => cut(String(why ?? '').replace(/[+\-−]?\d[\d,.]*%?/g, '#'), 40);

// ── 오늘 셈 (pt.deskRes) { d, n, a, b, why: {이유: 수}, tg: { n, stop } }
const fresh = d => ({ d, n: 0, a: 0, b: 0, why: {}, tg: { n: 0, stop: 0, last: {} } }); // tg.last: '코인|이유' → 보낸 때 (새로고침에도 10분 유지)
export function drLoad(now = Date.now()) {
  const d = kstDay(now);
  let v = null;
  try { v = load(DR.key, null); if (v && typeof v === 'object' && v.d === d) return { ...fresh(d), ...v, why: v.why && typeof v.why === 'object' ? v.why : {}, tg: { n: +v.tg?.n || 0, stop: v.tg?.stop ? 1 : 0, last: v.tg?.last && typeof v.tg.last === 'object' ? v.tg.last : {} } }; } catch { /* 새로 */ }
  const f = fresh(d); // 날 바뀜: 10분 기억만 이어감 (자정 앞뒤 두 번 안 보냄)
  try { for (const [k, t] of Object.entries(v?.tg?.last || {})) if (now - (+t || 0) < DR.tgGapMs) f.tg.last[k] = +t; } catch { /* 새로 */ }
  return f;
}
export function drSave(v) { try { save(DR.key, v); } catch { /* 셈만 */ } return v; }
export function drBump(kind, why = '', now = Date.now(), d = 1) {
  try {
    const v = drLoad(now);
    v[kind] = Math.max(0, (+v[kind] || 0) + d);
    if (why) { const k = drKey(why); v.why[k] = Math.max(0, (v.why[k] || 0) + d); if (!v.why[k]) delete v.why[k]; const ks = Object.keys(v.why); if (ks.length > DR.whyMax) { ks.sort((x, y) => v.why[x] - v.why[y]); for (const z of ks.slice(0, ks.length - DR.whyMax)) delete v.why[z]; } }
    return drSave(v);
  } catch { return null; }
}
// 📋 요약 { n, a, b, top: [[이유, 수]…] } (서버 → 폰도 이 모양)
export function drSum(now = Date.now()) { const v = drLoad(now); return { n: v.n, a: v.a, b: v.b, top: Object.entries(v.why).sort((x, y) => y[1] - x[1]).slice(0, DR.top) }; }
export function drIn(x) {
  if (!x || typeof x !== 'object') return null;
  const f = n => Math.max(0, Math.round(+n || 0));
  return { n: f(x.n), a: f(x.a), b: f(x.b), top: (Array.isArray(x.top) ? x.top : []).filter(t => Array.isArray(t) && t.length === 2).slice(0, DR.top).map(([k, c]) => [cut(k, 40), f(c)]) };
}
export const drLineHtml = x => `🎯 유진 오늘: 결정 ${x.n} · 체결 ${x.a} · 못 삼 ${x.b}${x.top?.length ? ` (${x.top.map(([k, c]) => `${k} ${c}`).join(' · ')})` : ''}`;
export function drHtml(x, esc = s => String(s)) { try { const v = drIn(x); return v ? `<p class="note">${esc(drLineHtml(v))}</p>` : ''; } catch { return ''; } }

// ── ✈️ 못 산 것 텔레그램 (줄에 넣기만 · 절대 throw 안 함)
// 10분 기억은 저장된 오늘 기록(tg.last)에 둠 (새로고침·서버 다시 띄워도 이어짐 · 고정 10분 칸이 아니라 마지막 보낸 때부터 10분)
export const drTgReset = () => {}; // (옛 메모리 기억 · 시험용으로 이름만 남김)
export function drTg(cfg, coin, krw, why, now = Date.now()) {
  try {
    if (tgMissOf(cfg) === 'off' || !tgReady(cfg || {}) || tgMuted()) return false;
    const k = `${coin}|${drKey(why)}`;
    const v = drLoad(now);
    if (now - (+v.tg.last[k] || -Infinity) < DR.tgGapMs) return false;
    if (v.tg.stop) return false;
    if (v.tg.n >= DR.tgDay) { v.tg.stop = 1; drSave(v); tgSend('오늘 못 삼 알림이 많아 그만 보냄 (현황판에서 확인)', `xm:${v.d}:stop`, cfg); return false; }
    const ok = tgSend(`✗ 유진 못 삼 ${coin}${krw > 0 ? ` ${won(krw)}원` : ''} · ${why}`, `xm:${v.d}:${k}:${now}`, cfg);
    if (ok) { // 줄에 들어간 것만 셈 (버린 것은 하루 60에 안 셈)
      v.tg.n += 1; delete v.tg.last[k]; v.tg.last[k] = now;
      const ks = Object.keys(v.tg.last); if (ks.length > 200) for (const z of ks.slice(0, ks.length - 200)) delete v.tg.last[z];
      drSave(v);
    }
    return ok;
  } catch { return false; }
}

// ── 엔진 고리
const say = (eng, t) => { try { eng.ui?.say?.('DESK', t); } catch { /* 말만 */ } };
const tagOf = x => (x?.rty ? ' (🔁 재시도)' : x?.re ? ' (↩ 재진입)' : '') + (x?.loose ? ' (완화)' : '') + (x?.fam ? ' (종류 증명)' : '') + scTag(x?.sc); // 🧠 v228.70 점수 매수 "(🧠 점수 +0.4%)" // 🟢 v228.68 종류 증명 매수 · 🔓 v228.60 완화 신호도 표시 (재시도 여부를 알 수 있게)
const later = (fn, ms) => { const t = setTimeout(fn, ms); try { t?.unref?.(); } catch { /* 그대로 */ } return t; };
// 90초 지켜보기 (결정 때 다시 맞춤)
function arm(eng, a) { try { clearTimeout(a.dog); a.dog = later(() => dog(eng, a), +eng.drDogMs > 0 ? +eng.drDogMs : DR.dogMs); } catch { /* 지켜보기만 */ } }
function dog(eng, a) {
  if (a.done) return;
  a.done = true; a.dogged = true;
  const why = '결과 확인 안 됨 (90초)';
  say(eng, `✗ ${a.name} 못 삼: ${why} · 다시 안 함${tagOf(a.x)}`);
  drBump('b', why); drTg(eng.cfg, a.name, a.krw, why);
}
function start(eng, m, x) {
  const a = { m, x: x || {}, name: String(x?.name || eng.names?.[m] || String(m).slice(4)).slice(0, 24), said: false, krw: 0, fill: null, err: null, done: false };
  try { (eng.__drAct ||= new Set()).add(a); drBump('n'); arm(eng, a); } catch { /* 셈만 */ }
  return a;
}
function end(eng, a, r, err) {
  try { eng.__drAct?.delete(a); clearTimeout(a.dog); } catch { /* 그대로 */ }
  const pos = r?.pos, f = a.fill?.qty > 0 ? a.fill : null;
  const got = pos ? { krw: +r.krw || +pos.cost || 0, avg: +pos.entry || 0 } : f ? { krw: +f.cost || 0, avg: +f.avg || 0, odd: 1 } : null;
  if (a.done) { // 지켜보기가 먼저 말함 → 늦게 체결이면 ✅ 한 줄 더 (못 삼은 이미 말함)
    if (got && a.dogged) { say(eng, `✅ ${a.name} 체결 ${won(got.krw)}원 (평균 ${pxS(got.avg)}) · 늦게 확인${tagOf(a.x)}`); drBump('b', '결과 확인 안 됨 (90초)', Date.now(), -1); drBump('a'); }
    return;
  }
  a.done = true;
  if (got && r?.add) { say(eng, `✅ ${a.name} 추가 체결 ${won(got.krw)}원 (평균 ${pxS(r.add.a0)}→${pxS(r.add.a1)})${tagOf(a.x)}`); drBump('a'); return; } // ➕ v228.62 보유 코인 추가 매수
  if (got) { say(eng, `✅ ${a.name} 체결 ${won(got.krw)}원 (평균 ${pxS(got.avg)})${got.odd ? ' · 보유 기록 확인 필요' : ''}${tagOf(a.x)}`); drBump('a'); return; }
  const why = err ? `오류: ${cut(err?.message || err, 60)}` : r == null ? '결과 없음 (주문 안 됨)' : drReason(r.no || (r.miss ? '지정가 안 사짐' : ''), a.err);
  const nt = eng.__drNote?.get(a.x) || {};
  const tail = nt.rty ? '60초 뒤 다시' : nt.re ? '↩ 재진입 감시' : '다시 안 함';
  say(eng, `✗ ${a.name} 못 삼: ${why} · ${tail}${tagOf(a.x)}`);
  drBump('b', why); drTg(eng.cfg, a.name, a.krw, why);
}
// broker.buy 바깥 한 겹: 유진 주문(via desk)이 주문 길에 들어선 때 = 결정 (금액·체결·오류만 봄 · 값은 그대로 넘김)
export function drWrap(eng) {
  const b = eng?.broker; if (!b || typeof b.buy !== 'function' || b.buy.__dr) return false;
  const b1 = b.buy;
  const w = async function (st, m, krw, px, plan = {}) {
    let a = null;
    try { if (plan?.via === 'desk') for (const x of eng.__drAct || []) if (x.m === m && !x.said) { a = x; break; } if (a) { a.said = true; a.krw = +krw || 0; if (!a.done) arm(eng, a); } } catch { a = null; }
    try { const f = await b1.call(this, st, m, krw, px, plan); if (a) a.fill = f; return f; }
    catch (e) { if (a) a.err = e; throw e; }
  };
  w.__dr = true; b.buy = w; return true;
}
export function drInstall(eng) {
  if (!eng || eng.__drOn || typeof eng.deskTry !== 'function') return false;
  eng.__drOn = true; eng.__drNote = new WeakMap();
  const t0 = eng.deskTry, n0 = eng.deskReNote, n1 = eng.deskRtyNote;
  // 재진입·60초 재시도 기억은 그 시도(x)에 표시 (말 끝 '↩ 재진입 감시' · '60초 뒤 다시')
  const note = (x, k) => { try { if (x && typeof x === 'object') eng.__drNote.set(x, { ...(eng.__drNote.get(x) || {}), [k]: 1 }); } catch { /* 표시만 */ } };
  if (typeof n0 === 'function') eng.deskReNote = function (m, x, r, ...a) { const p = n0.call(this, m, x, r, ...a); if (p) note(x, 're'); return p; };
  if (typeof n1 === 'function') eng.deskRtyNote = function (m, x, r, ...a) { const p = n1.call(this, m, x, r, ...a); if (p) note(x, 'rty'); return p; };
  eng.deskTry = async function (m, x, ...rest) {
    const a = start(this, m, x);
    let r, err = null;
    try { r = await t0.call(this, m, x, ...rest); } catch (e) { err = e; }
    try { end(this, a, r, err); } catch { /* 말만 · 매매는 그대로 */ }
    if (err) throw err;
    return r;
  };
  drWrap(eng);
  const R = eng.reload; if (typeof R === 'function') eng.reload = function (...a) { const r = R.apply(this, a); try { drWrap(this); } catch { /* 다음 reload */ } return r; };
  return true;
}
