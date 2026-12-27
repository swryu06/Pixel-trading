// 🩺 v228.133 고장 나면 바로 알리기 (코드 · 요청 0 · 이미 있는 기록만 읽음)
//  · 시세 연결: 빗썸 마지막 정상 응답(🔌 links 'bithumb') · 연속 실패 · 엔진 🚧 빗썸 이상(engine.down)
//  · AI 키: Claude 마지막 호출 (🔌 links 'claude') · 401/403 연속 → 키 거절 · 💳 충전금 부족(st.credit)
//  · 근무 중(▶ 근무 시작 · 쉬는 시간 아님)에만 시세를 판단 (쉬는 시간엔 시세를 안 받으니 거짓 경보 없음)
//  · 이상이면: 🩺 점검 '이상 n개' · 🔔 대표님 할 일 · 모든 탭 위 빨간 띠 (✕ 30분 숨김 · 고쳐지면 저절로 사라짐)
//  · ☁️ 서버 보기 폰: 서버가 계산한 것(stSlice hw)만 보여 줌 (폰 자신의 연결 기록은 안 씀)
import { linkOf } from './links.js';

export const HW = Object.freeze({ wakeMs: 60e3, staleMs: 3 * 60e3, failN: 3, keyN: 2, aiWarnN: 5, hideMs: 30 * 60e3, wMax: 90, fMax: 40, nMax: 4 });
const fin = Number.isFinite;
const R = (key, ko, lv = 'ok', why = '', fix = '') => ({ key, ko, lv, why, fix });
const mins = ms => Math.max(1, Math.round(ms / 60e3));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 영어 오류 → 쉬운 한국말 (모르는 영어는 '연결 오류' 로)
export function koErr(s, status = 0) {
  const t = String(s ?? ''), st = +status || +(t.match(/\b([45]\d\d)\b/) || [])[1] || 0;
  if (st === 429 || /rate.?limit|too many/i.test(t)) return '요청 한도 (잠깐 쉼)';
  if (st === 503) return '빗썸 점검·과부하 (503)';
  if (/maintenance|점검/i.test(t)) return '빗썸 점검 중일 수 있음';
  if (st >= 500) return `서버 오류 (${st})`;
  if (st === 401 || /unauthori[sz]ed|invalid.*key|authentication/i.test(t)) return '키 거절 (401)';
  if (st === 403 || /forbidden|permission/i.test(t)) return '권한 없음 (403)';
  if (/time.?out|timed out|응답 없음|초 넘게/i.test(t)) return '응답 없음';
  if (/failed to fetch|network|ECONN|ENOTFOUND|EAI_AGAIN|socket|연결 못 함|연결하지 못/i.test(t)) return '인터넷·서버 연결 끊김';
  if (/[가-힣]/.test(t)) return t.replace(/\s*\([^)]*[A-Za-z]{4,}[^)]*\)/g, '').slice(0, 50); // 한국말이면 괄호 속 영어만 빼고
  return t ? '연결 오류' : '';
}

// 근무 중? (▶ 근무 시작 · 쉬는 시간 아님)
export function hwWorking(engine) {
  try { return !!engine?.timer && engine?.ph?.()?.phase !== 'off'; } catch { return false; }
}
let wSince = 0, seenAt = 0; // 근무를 처음 본 때 (켠 직후 · 폰이 잠들었다 깬 직후 3분은 '오래 못 받음' 을 안 봄)
export function _resetHw() { wSince = 0; seenAt = 0; keyBad = null; hid = null; said = {}; }

// ① 시세 연결
export function feedItem({ bx = null, down = null, working = false, since = 0, now = Date.now() } = {}) {
  const ko = '시세 연결';
  if (!working) return R('feed', ko, 'ok', '쉬는 시간이라 안 봄');
  const x = bx || {};
  const fixT = '자동 재시도 중 · 새로 안 삼 · 보유 감시 계속 (오래가면 인터넷·빗썸 공지 확인)';
  if (down) {
    const m = mins(now - (+down.since || now));
    return R('feed', ko, 'bad', `빗썸 연결 끊김 · 자동 재시도 중 ${m}분 (${koErr(down.why) || '응답 이상'})`, fixT);
  }
  if (+x.n >= HW.failN && +x.fail > +x.ok) {
    const m = mins(now - (+x.since || +x.fail || now));
    return R('feed', ko, 'bad', `빗썸 연결 끊김 · 자동 재시도 중 ${m}분 (${koErr(x.err, x.status) || '응답 이상'} ${x.n}번)`, fixT);
  }
  if (+x.ok > 0 && now - +x.ok > HW.staleMs && since && now - since > HW.staleMs) {
    return R('feed', ko, 'bad', `빗썸 시세가 ${mins(now - +x.ok)}분째 안 들어옴 · 자동 재시도 중`, fixT);
  }
  if (+x.n > 0 && +x.fail > +x.ok) return R('feed', ko, 'ok', `잠깐 못 받음 ${x.n}번 (다시 받는 중)`);
  return R('feed', ko, 'ok', +x.ok > 0 ? `정상 · ${Math.max(0, Math.round((now - +x.ok) / 1e3))}초 전` : '아직 안 받음');
}

// ② AI 키 (키를 바꾸면 그 거절은 잊음 · 키 값은 저장 안 함 · 길이와 끝 글자 하나만 메모리에)
let keyBad = null;
const keySig = k => (k ? `${String(k).length}:${String(k).slice(-1)}` : '');
export function aiItem({ ai = null, credit = null, key = '', working = false } = {}) {
  const ko = 'AI 키';
  if (!key) return R('aikey', ko, 'ok', 'Claude 키 없음 (코드만 일함)');
  if (credit) return R('aikey', ko, 'bad', '💳 Claude 충전금 부족 · AI 회의 쉼', '⚙ Anthropic 콘솔에서 충전 (충전되면 자동으로 다시)');
  const x = ai || {}, failing = +x.fail > +x.ok;
  if (failing && [401, 403].includes(+x.status) && +x.n >= HW.keyN) {
    if (keyBad == null) keyBad = keySig(key);
    if (keyBad === keySig(key)) return R('aikey', ko, 'bad', `Claude 키가 거절됨 (${koErr('', x.status)}) · AI 회의 멈춤`, '⚙ Claude 키 확인 (다시 넣으면 다음 AI 때 확인)');
    return R('aikey', ko, 'ok', '키를 바꿈 · 다음 AI 때 확인');
  }
  if (!failing) keyBad = null;
  if (working && failing && +x.n >= HW.aiWarnN) return R('aikey', ko, 'warn', `AI 응답 오류 ${x.n}번 (${koErr(x.err, x.status)}) · 자동 재시도 중`, '잠깐이면 그대로 두세요 · 오래가면 ⚙ Claude 키·충전금 확인');
  return R('aikey', ko, 'ok', +x.ok > 0 ? '정상' : '아직 안 씀');
}

// 지금 두 줄 (☁️ 서버 보기 폰이면 서버가 보낸 것)
export function hwItems(engine, now = Date.now(), { view = false } = {}) {
  if (view) {
    const v = Array.isArray(engine?.st?.hwView) ? engine.st.hwView : [];
    const one = (k, ko) => { const x = v.find(i => i.k === k); return x ? R(k, ko, x.lv, x.w, x.f) : R(k, ko, 'ok', '서버 기준 정상'); };
    return [one('feed', '시세 연결'), one('aikey', 'AI 키')];
  }
  const working = hwWorking(engine);
  if (!working) wSince = 0; else if (!wSince || now - seenAt > HW.wakeMs) wSince = now; // 화면 꺼짐·잠듦으로 타이머가 멈췄다 깨면 새로 시작으로 봄 (깬 순간 거짓 경보 없음)
  seenAt = now;
  let bx = null, ai = null; try { bx = linkOf('bithumb'); ai = linkOf('claude'); } catch { /* 기록 없음 */ }
  return [
    feedItem({ bx, down: engine?.down || null, working, since: wSince, now }),
    aiItem({ ai, credit: engine?.st?.credit || null, key: engine?.cfg?.claudeKey || '', working }),
  ];
}

// 서버 → 폰 (이상한 것만 · 작게) · 정상이면 [] (고쳐진 것도 폰에 전해지게)
export function hwOut(engine, now = Date.now()) {
  try { return hwSlim(hwItems(engine, now)); } catch { return []; }
}
export const hwSlim = items => (items || []).filter(x => x && x.lv !== 'ok').slice(0, HW.nMax).map(x => ({ k: x.key, lv: x.lv, w: String(x.why || '').slice(0, HW.wMax), f: String(x.fix || '').slice(0, HW.fMax * 2) }));
export function hwIn(v) {
  if (!Array.isArray(v)) return [];
  return v.filter(x => x && (x.k === 'feed' || x.k === 'aikey') && (x.lv === 'warn' || x.lv === 'bad')).slice(0, HW.nMax)
    .map(x => ({ k: x.k, lv: x.lv, w: String(x.w ?? '').slice(0, HW.wMax), f: String(x.f ?? '').slice(0, HW.fMax * 2) }));
}

// 🔔 할 일 줄 (⛔ 만 · 충전금은 owner.js 'credit' 이 이미 띄움)
const BELL = { feed: '🚧 빗썸 연결 끊김', aikey: '⚙ Claude 키 확인' };
export function hwNeeds(items) {
  return (items || []).filter(x => x.lv === 'bad' && !(x.key === 'aikey' && /충전금/.test(x.why))).map(x => ({ k: 'hw:' + x.key, t: x.key === 'feed' ? `${BELL.feed} · ${String(x.why).replace(/^빗썸 연결 끊김 · /, '').replace(/\s*\(.*$/, '')}` : BELL[x.key] || x.ko, go: 'health' }));
}

// 🩺 점검 결과에 지금 두 줄을 끼움 (6시간마다 점검이라 그사이 고장도 바로 보이게)
export function mergeLive(res, live) {
  if (!res || !Array.isArray(live) || !live.length) return res;
  const ks = new Set(live.map(x => x.key)), items = [...(res.items || []).filter(x => !ks.has(x.key)), ...live];
  return { ...res, items, n: items.filter(x => x.lv !== 'ok').length, bad: items.filter(x => x.lv === 'bad').length };
}

// 🟥 빨간 띠 (모든 탭 위 · ✕ 누르면 같은 문제는 30분 숨김 · 고쳐지면 사라짐)
let hid = null; // { sig, until }
export const hwSig = items => (items || []).filter(x => x.lv === 'bad').map(x => x.key).sort().join(',');
export function bannerShow(items, now = Date.now()) {
  const sig = hwSig(items);
  if (!sig) { hid = null; return false; } // 고쳐짐 → 다음 고장은 바로 다시 보임
  return !(hid && hid.sig === sig && now < hid.until);
}
export function bannerHide(items, now = Date.now()) { hid = { sig: hwSig(items), until: now + HW.hideMs }; }
export function bannerHtml(items) {
  const bad = (items || []).filter(x => x.lv === 'bad');
  if (!bad.length) return '';
  return `<span class="hwt">${bad.map(x => `⛔ ${esc(x.why)}${x.fix ? ` <small>👉 ${esc(x.fix)}</small>` : ''}`).join('<br>')}</span><button type="button" class="hwx" data-hw-x="1" aria-label="30분 숨기기">✕</button>`;
}
// 💬 Claude 키 거절은 처음 한 번 지훈이 말함 (고쳐질 때까지 다시 안 말함 · 빗썸 끊김·충전금은 엔진이 이미 말함)
let said = {};
export function hwSayNew(items, say) {
  for (const x of items || []) {
    if (x.key !== 'aikey' || /충전금/.test(x.why)) continue;
    if (x.lv === 'bad' && !said[x.key]) { said[x.key] = 1; try { say('WATCH', `🩺 ${x.ko} 이상: ${x.why}. 👉 ${x.fix}`); } catch { /* 화면 */ } }
    else if (x.lv !== 'bad' && said[x.key]) delete said[x.key];
  }
}

// 앱에 붙이기: 머리 아래 빨간 띠 · 5초마다 다시 봄
export function setupHw({ engine, doc = globalThis.document, timers = globalThis, view = () => false, say = null, everyMs = 5e3 } = {}) {
  if (!doc?.createElement) return { tick() { return []; } };
  const box = doc.createElement('div'); box.id = 'hwbanner'; box.className = 'hwbanner hide'; box.setAttribute('role', 'alert');
  doc.querySelector('header')?.after(box);
  let last = [];
  const tick = (now = Date.now()) => {
    try {
      const v = !!view(); last = hwItems(engine, now, { view: v });
      if (!v && say) hwSayNew(last, say);
      const on = bannerShow(last, now), h = on ? bannerHtml(last) : '';
      if (box.innerHTML !== h) box.innerHTML = h;
      box.classList.toggle('hide', !on);
    } catch { /* 화면 보조 */ }
    return last;
  };
  box.addEventListener?.('click', e => { if (!e.target?.closest?.('[data-hw-x]')) return; bannerHide(last); tick(); });
  timers.setInterval?.(() => tick(), everyMs);
  tick();
  return { tick, items: () => last };
}
