// 🆕 v226.11 새 버전 알림 띠 (위쪽 · 눌러야만 적용 · 자동 새로고침 없음)
//  · 새 서비스 워커가 자리 잡으면 '🆕 vX 준비됨 · [지금 적용]'
//  · 누르면: 주문·회의·결과 모르는 주문 확인이 도는 중이면 '주문·회의 끝나면 적용할게요' → 한가해지는 순간 새로고침
//    (최대 UPD.waitMaxMs 기다리고, 그래도 바쁘면 새로고침 안 하고 다시 누르게 함 · 주문 도중엔 절대 안 함)
//  · 새로고침 전에 '적용 요청'을 폰에 남김 (근무 · 절전 화면) → 다시 켜지면 '✓ vX 적용됨' + 근무 그대로 이어서
//  · 새 버전 확인: 화면을 다시 볼 때 + 보이는 동안 10분마다
// 🔧 v226.11 검사: 지금 도는 코드의 버전 (캐시 이름이 아니라 코드 안에 박음 · sw.js V 와 같은지 시험이 확인)
export const APP_V = 'v228.277';
// 🔄 v228.262 폰과 서버를 같이 바꿈 (대표님 결정): 폰이 새 버전이 되면 서버도 30분 간격 없이 한가한 순간 바로 · 늘 true (false 면 예전 30분 간격)
export const APP_URGENT = true;
export const UPD = Object.freeze({ checkMs: 10 * 60e3, pollMs: 1000, waitMaxMs: 10 * 60e3, reqTtlMs: 30 * 60e3, doneShowMs: 8000, key: 'pt.updReq' });

// sw.js 글에서 버전 ('pt-v226.11' → 'v226.11')
export function verOf(text) { const m = String(text ?? '').match(/const V = '(pt-v[\d.]+)'/); return m ? m[1].replace(/^pt-/, '') : ''; }
export const verNorm = v => String(v ?? '').trim().replace(/^pt-/, '');
// 버전 순서 (숫자로: v226.11 > v226.8 · 글자 정렬은 거꾸로 됨)
export function verCmp(a, b) {
  const n = v => (verNorm(v).match(/\d+/g) || []).map(Number), x = n(a), y = n(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? -1) - (y[i] ?? -1); if (d) return d; }
  return 0;
}

// 지금 바쁜가 → 이유 ('' = 한가함). 주문 중 · 회의 중 · 결과 모르는 주문 확인 중 · 매도 중
export function updBusy(engine) {
  try {
    if (!engine) return '';
    const st = engine.st || {};
    if (engine.broker?.busy?.() || engine.broker?.exWaitN > 0 || engine.buyN > 0 || engine.closing?.size || engine.sellBusy?.size || engine.gapBusy || engine.waitIn || engine.fastBusy) return '주문';
    if (engine.settling || (st.orderIntents || []).length) return '주문 확인';
    if (engine.busy) return '회의';
    return '';
  } catch { return '주문'; } // 모르면 바쁜 것으로 (새로고침 안 함)
}

// 적용 요청 남기기 · 꺼내기 (꺼내면 지움)
export function reqSave(ls, r, now = Date.now()) {
  try { ls?.setItem(UPD.key, JSON.stringify({ to: verNorm(r?.to), from: verNorm(r?.from), run: !!r?.run, sleep: !!r?.sleep, at: now })); return true; } catch { return false; }
}
export function reqTake(ls, now = Date.now()) {
  let o = null;
  try { o = JSON.parse(ls?.getItem(UPD.key) || 'null'); } catch { o = null; }
  try { ls?.removeItem(UPD.key); } catch { /* 그대로 */ }
  if (!o || typeof o !== 'object' || !(now - (+o.at || 0) < UPD.reqTtlMs) || +o.at > now + 60e3) return null; // 오래된 요청은 버림
  return { to: verNorm(o.to), from: verNorm(o.from), run: !!o.run, sleep: !!o.sleep, at: +o.at };
}
// 다시 켜진 뒤 한 줄
export function doneText(req, cur) {
  const c = verNorm(cur);
  if (!req) return '';
  if (req.to && c && c !== req.to && c === req.from) return `⚠ 아직 ${c} 그대로예요 · 잠시 뒤 다시 눌러 주세요`;
  return `✓ ${c || req.to || '새 버전'} 적용됨`;
}

// 띠 글 (state: ready · wait · busy · done)
export function bannerHtml(s, esc = x => String(x ?? '')) {
  if (!s || !s.state || s.state === 'idle') return '';
  const v = esc(s.ver || '새 버전');
  if (s.state === 'ready') return `<span>🆕 ${v} 준비됨</span><button type="button" data-upd="go">지금 적용</button><button type="button" data-upd="x" aria-label="닫기">✕</button>`;
  if (s.state === 'wait' && s.mini) return `<button type="button" data-upd="open" aria-label="새 버전 기다리는 중">⏳</button>`;
  if (s.state === 'wait') return `<span>⏳ ${esc(s.why || '주문·회의')} 끝나면 적용할게요</span><button type="button" data-upd="cancel">취소</button><button type="button" data-upd="min" aria-label="작게">✕</button>`;
  if (s.state === 'busy') return `<span>⚠ 아직 ${esc(s.why || '주문·회의')} 중이라 못 했어요</span><button type="button" data-upd="go">다시</button><button type="button" data-upd="x" aria-label="닫기">✕</button>`;
  if (s.state === 'done') return `<span>${esc(s.text || '')}</span><button type="button" data-upd="x" aria-label="닫기">✕</button>`;
  return '';
}

// 적용 순서 (화면·시계는 넘겨 받음 → 시험 가능)
//  o: { engine, ls, cur(): 지금 버전, reload(), halt(): 근무 멈춤 (새로고침 직전), flush(): Promise, info(): { run, sleep }, onChange(state), now, setT, clearT }
export function makeUpdater(o) {
  const now = o.now || (() => Date.now()), setT = o.setT || ((f, ms) => setTimeout(f, ms)), clearT = o.clearT || (t => clearTimeout(t));
  const s = { state: 'idle', ver: '', why: '', since: 0, text: '', mini: false };
  let t = null;
  const emit = () => { try { o.onChange?.({ ...s }); } catch { /* 화면만 */ } };
  // 🔧 v226.11 검사: 저장 → 다시 한가한지 확인 → 근무 멈춤(halt: 5초 점검·빠른 감시·실시간 끔) → 요청 남김 → 새로고침
  //  (새 화면이 오는 몇 초 사이 예전 화면이 주문·회의를 시작해 중간에 끊기지 않게 · 요청은 새로고침 바로 앞에서만 남김)
  const wait = (why, keep = false) => { s.state = 'wait'; s.why = why; if (!keep || !s.since) s.since = now(); emit(); if (t) clearT(t); t = setT(poll, (o.pollMs ?? UPD.pollMs)); };
  const go = async (keep = false) => { // keep: 기다리다 온 것 (최대 대기는 처음 기다린 때부터)
    s.state = 'going'; emit();
    try { await Promise.race([Promise.resolve(o.flush?.()), new Promise(r => setT(r, 1500))]); } catch { /* 그래도 새로고침 */ }
    if (s.state !== 'going') return; // 그 사이 취소됨
    if (o.pre) { try { await Promise.race([Promise.resolve(o.pre()), new Promise(r => setT(r, 8000))]); } catch { /* 그래도 */ } if (s.state !== 'going') return; } // 💾 v228.17 새 버전 전 자동 백업 (한가할 때만 · 최대 8초)
    { const why = updBusy(o.engine); if (why) { wait(why, keep); return; } } // 저장하는 사이 바빠졌으면 다시 기다림 (🔧 검사: 최대 대기 시계를 꼭 켬)
    let inf = {}; try { inf = o.info?.() || {}; } catch { inf = {}; }
    try { o.halt?.(); } catch { /* 그래도 */ }
    reqSave(o.ls, { to: s.ver, from: o.cur?.(), run: inf.run, sleep: inf.sleep }, now());
    try { await Promise.race([Promise.resolve(o.flush?.()), new Promise(r => setT(r, 1500))]); } catch { /* 그래도 새로고침 */ }
    o.reload?.();
  };
  function poll() {
    t = null;
    if (s.state !== 'wait') return;
    const why = updBusy(o.engine);
    if (!why) { go(true); return; }
    if (now() - s.since >= (o.waitMaxMs ?? UPD.waitMaxMs)) { s.state = 'busy'; s.why = why; try { o.ls?.removeItem(UPD.key); } catch { /* 그대로 */ } emit(); return; } // 너무 오래 바쁨 → 새로고침 안 함 · 다시 누르게
    if (why !== s.why) { s.why = why; emit(); }
    t = setT(poll, o.pollMs ?? UPD.pollMs);
  }
  return {
    get: () => ({ ...s }),
    // 새 버전 찾음 (같은 버전이거나 이미 기다리는 중이면 그대로)
    found(ver, force = false) { // force: 새 워커가 이 화면을 넘겨받음 (이 화면은 예전 코드) → 같은 버전으로 읽혀도 띄움
      const v = verNorm(ver);
      if (!force && (!v || v === verNorm(o.cur?.()))) return false;
      if (s.state === 'wait' || s.state === 'going') { if (v) s.ver = v; return false; }
      if (s.state === 'ready' && s.ver === v) return false;
      s.state = 'ready'; s.ver = v; s.why = ''; s.mini = false; emit(); return true;
    },
    apply() {
      if (s.state === 'going' || s.state === 'wait') return s.state;
      const why = updBusy(o.engine);
      if (!why) { s.since = 0; go(); return 'now'; }
      s.since = 0; wait(why);
      return 'wait';
    },
    cancel() { if (t) clearT(t); t = null; try { o.ls?.removeItem(UPD.key); } catch { /* 그대로 */ } if (s.state === 'wait' || s.state === 'busy' || s.state === 'going') { s.state = 'ready'; s.why = ''; s.mini = false; emit(); } },
    // 🔧 기다리는 띠 작게 (위 칸을 가리지 않게 · 기다림은 그대로)
    mini(on = true) { if (s.state === 'wait') { s.mini = !!on; emit(); } },
    hide() { if (t) clearT(t); t = null; if (s.state !== 'going') { s.state = 'idle'; emit(); } },
    done(text) { s.state = 'done'; s.text = text; emit(); },
    poll,
  };
}

// 다시 켜진 뒤: 근무를 이어서 켤지 (요청 때 근무 중이었고 · 지금 안 켜져 있음)
export const resumeWant = (req, running) => !!(req && req.run && !running);
