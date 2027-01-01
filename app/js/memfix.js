// 🚑 v228.147 가짜 브레이커 정지 고침 (대표님 "1,2,3,4ㄱ")
//  ① 잠깐 시세 조회(GET) 실패(8초 응답 없음 · 연결 못 함 · 답 모양 이상 · 빗썸 5xx·429)는 서킷 브레이커 오류로 안 셈
//     → 주문·잔고 바꾸는 요청 실패 · 키·인증 오류 · AI 오류는 예전처럼 셈 · 빗썸이 진짜 안 되면 엔진의 '빗썸 응답 이상'(down) 멈춤이 새 매수를 막고 저절로 풀림
//  ② 점검(tick)이 아직 도는데(60초 안) 다음 점검이 오면 건너뜀 (느린 응답 때 조회가 겹겹이 쌓이지 않게 · 60초 넘으면 새로 돎)
//     보유·주문·결재 대기가 있거나 앞 점검이 회의 중이면 건너뛰지 않음 (손절 감시는 예전처럼 5초마다)
//  ③ 오류가 연달아 나서 걸린 서킷 브레이커 정지(by:'breaker' · 오류 폭풍)는 20분 동안 건강하면(브레이커 정상 · 빗썸 정상 · 점검 성공) 저절로 풀림
//     → GUARD + 텔레그램 '✅ 오류가 멎어 새 매수 다시 (서킷 브레이커 자동 풀림)' · 그 멈춤이 꺼 둔 오토는 대표님 설정대로 다시 켬
//     비용 한도(spend) · 같은 주문 반복 거절(repeat_loop) · 대표님 멈춤 · 손실 관련 멈춤은 그대로 (▶ 새 매수 다시로만)
//     이 버전을 받기 전에 걸려 있던 오류 폭풍 정지도 같음 (이유 글 '오류가 연달아 남' 으로 앎)
//  가벼운 모듈 (bithumb · notify · store) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈 · 어떤 오류도 매매로 안 던짐
import { Bithumb } from './bithumb.js';
import { tgSend, tgReady, tgRisk } from './notify.js';
import { srvView } from './store.js';

export const MX = Object.freeze({ healMs: 20 * 60e3, seenMs: 2 * 60e3, tickMaxMs: 60e3, okFreshMs: 30e3, askMs: 3 * 60e3, remindMs: 30 * 60e3 });
export const MX_MSG = '✅ 오류가 멎어 새 매수 다시 (서킷 브레이커 자동 풀림)';

// 잠깐 지나가는 조회 실패인가 (GET 만 · 인증·키 오류는 아님)
export function mxTransient(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.kind === 'shape') return true; // 빗썸 답이 목록이 아님 (조회만 씀)
  if (!e.rd) return false;
  if (e.timeout || e.kind === 'network') return true;
  const st = +e.status || 0;
  return e.kind === 'api' && (st >= 500 || st === 429);
}
// 🔧 v228.266 매도가 빗썸 끊김(5xx · 429 · 응답 없음 · 연결 못 함)으로 실패했나 → 다시 파는 것은 '이상한 반복 주문' 이 아님
//  빗썸이 진짜로 거절(4xx)한 매도·매수 쪽 실패는 아님 (예전처럼 셈)
export function mxAskDown(e) {
  if (mxTransient(e)) return true;
  if (!e || typeof e !== 'object' || e.askTx !== true) return false;
  const st = +e.status || 0;
  return e.timeout === true || e.kind === 'network' || (e.kind === 'api' && (st >= 500 || st === 429));
}
// ⏸ v228.266 자동 멈춤을 푸는 방법 (텔레그램)
export function killHow(kw) {
  if (mxStorm(kw)) return '오류가 멎으면 20분 뒤 저절로 풀려요 · 바로 풀려면 앱에서 ▶ 새 매수 다시';
  if (kw?.by === 'keychk') return '빗썸 API 키 설정(출금 꺼짐 · 만료일)을 확인한 뒤 앱에서 ▶ 새 매수 다시';
  if (kw?.by === 'labmj') return '앱에서 자가 진단 결과를 확인한 뒤 ▶ 새 매수 다시';
  if (kw?.by !== 'breaker') return ''; // 폰이 매매 중 · 서버 확인 등은 스스로 풀리는 멈춤 → 누르라고 안 함
  if (/비용/.test(String(kw?.why || ''))) return 'AI 비용을 확인한 뒤 앱에서 ▶ 새 매수 다시 · ⚡오토가 켜졌는지도 확인';
  return '빗썸이 정상인지 본 뒤 앱에서 ▶ 새 매수 다시 · ⚡오토가 켜졌는지도 확인';
}
// 오류 폭풍으로 걸린 브레이커 정지인가 (비용 한도·반복 거절은 아님)
export function mxStorm(kw) {
  if (!kw || typeof kw !== 'object' || kw.by !== 'breaker') return false;
  if (kw.cause) return kw.cause === 'other';
  return /오류가 연달아/.test(String(kw.why || ''));
}

// 건너뛰어도 되는 때: 보유·주문·결재 대기가 없고 앞 점검이 회의(AI) 중이 아님 → 손절·주문 확인 점검은 예전처럼 겹쳐도 돎
//  (tick 안에서 회의(cycle)를 기다리면 30~120초 걸림 → 그동안 보유 손절 점검을 막으면 안 됨)
export function mxIdle(e) {
  const st = e?.st || {};
  return !e?.busy && !e?.surging && !(st.positions?.length) && !(st.orderIntents?.length) && !st.pending && !(e?.buyN > 0);
}

export function mxInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.mxInst) return;
  P.mxInst = 1;
  // ① GET 오류에 꼬리표 (rd)
  try {
    const B = Bithumb?.prototype, d0 = B?._do;
    if (typeof d0 === 'function' && !B.mxDo) {
      B.mxDo = 1;
      B._do = async function (method, ...a) {
        try { return await d0.call(this, method, ...a); } catch (e) { try { if (method === 'GET' && e && typeof e === 'object') e.rd = true; else if (method === 'POST' && a[1]?.body?.side === 'ask' && e && typeof e === 'object') e.askTx = true; } catch { /* 그대로 */ } throw e; }
      };
    }
  } catch { /* 예전대로 셈 */ }
  const f0 = P.fail;
  if (typeof f0 === 'function') P.fail = function (e) {
    try {
      if (mxAskDown(e)) { this.mxSkip = (this.mxSkip || 0) + 1; return e; }
      if (!e?.bookSkip) this.mxBadAt = Date.now();
    } catch { /* 예전대로 */ }
    return f0.call(this, e);
  };
  // 🔧 v228.266 빗썸이 끊긴 동안의 매도 재시도는 '같은 주문 반복' 으로 안 셈 (예전: 손절을 10초마다 다시 팔다가 새 매수 멈춤 · 오토 꺼짐 · 저절로 안 풀림)
  //  첫 매도는 예전처럼 셈 · 진짜 거절(4xx)이 오면 바로 다시 셈 · 매도 자체는 그대로 계속 시도
  const x0 = P.exitFailed;
  P.exitFailed = function (pos, e, ...a) {
    try {
      const m = pos?.market, k = (this.mxAsk ||= {}), rej = +e?.status >= 400 && +e?.status < 500 && +e?.status !== 429;
      if (m) { if (mxAskDown(e) || (this.down && !rej)) k[m] = Date.now(); else delete k[m]; }
      const b = this.breaker;
      if (b && !b.mxTool && typeof b.recordToolUse === 'function') {
        b.mxTool = 1; const r0 = b.recordToolUse, eng = this;
        b.recordToolUse = function (id, tool, inp, ...z) {
          if (tool === 'order' && inp?.side === 'ask' && Date.now() - (eng.mxAsk?.[inp.market] || 0) < MX.askMs) { eng.mxAskN = (eng.mxAskN || 0) + 1; return undefined; }
          return r0.call(this, id, tool, inp, ...z);
        };
      }
    } catch { /* 예전대로 셈 */ }
    return x0?.call(this, pos, e, ...a);
  };
  // ② 겹친 점검 건너뛰기 · ③ 점검마다 자동 풀림 확인
  const t0 = P.tick;
  if (typeof t0 === 'function') P.tick = async function (...a) {
    const now = Date.now();
    if (this.mxRun && now - this.mxRun < MX.tickMaxMs && mxIdle(this)) { this.mxOver = (this.mxOver || 0) + 1; return; }
    const me = now; this.mxRun = me;
    try {
      const r = await t0.apply(this, a);
      this.mxTickOk = Date.now();
      return r;
    } catch (e) {
      try { if (!mxTransient(e)) this.mxBadAt = Date.now(); } catch { /* 그대로 */ }
      throw e;
    } finally {
      if (this.mxRun === me) this.mxRun = 0;
      try { this.mxCheck(); } catch { /* 매매 그대로 */ }
      try { this.mxRemind(); } catch { /* 알림만 */ }
    }
  };
  P.mxCheck = function (now = Date.now()) {
    const st = this.st, kw = st?.killWhy;
    if (!this.mxFirst) this.mxFirst = now;
    if (!st?.kill || !mxStorm(kw)) return false;
    if (srvView()) return false; // 보기만 폰은 서버가 함
    const lvl = this.breaker?.levelFor?.('FIRM') || 'healthy';
    if (!(+this.mxTickOk > 0 && now - this.mxTickOk < MX.okFreshMs)) return false; // 최근 점검이 성공했을 때만 봄
    const ok = lvl === 'healthy' && !this.down && !(+this.mxBadAt > 0 && now - this.mxBadAt < MX.healMs);
    if (!ok) { if (kw.okFrom) { delete kw.okFrom; try { this.save?.(); } catch { /* 다음 저장에 */ } } return false; }
    if (!(+kw.okFrom > 0)) { kw.okFrom = now; try { this.save?.(); } catch { /* 다음 저장에 */ } } // 페이지를 다시 열어도 이어 셈 (st.killWhy 에 저장)
    const from = Math.max(+kw.okFrom || now, +kw.at || 0, +this.mxBadAt || 0);
    if (now - from < MX.healMs || now - this.mxFirst < MX.seenMs) return false;
    return this.mxRelease(kw, now);
  };
  // ⏸ v228.266 자동 멈춤이 안 풀렸으면 30분마다 텔레그램 (첫 알림은 srvhost · 서킷 브레이커 · 키 점검 · 자가 진단 멈춤만 · 마지막 알림 시각은 저장)
  P.mxRemind = function (now = Date.now(), tell = tgRisk) {
    const kw = this.st?.killWhy;
    if (!this.st?.kill || !['breaker', 'keychk', 'labmj'].includes(kw?.by) || srvView()) return false;
    const last = Math.max(+kw.at || 0, +kw.remAt || 0);
    if (!(last > 0)) { kw.remAt = now; return false; }
    if (now - last < MX.remindMs) return false;
    kw.remAt = now; try { this.save?.(); } catch { /* 다음 저장에 */ }
    tell(`⏸ 새 매수가 아직 멈춰 있어요 (${Math.round((now - (+kw.at || now)) / 60e3)}분째): ${String(kw.why || kw.by).slice(0, 80)} · 보유 손절·정리는 계속\n👉 ${killHow(kw)}`, `kwr:${now}`, this.cfg || {});
    return true;
  };
  P.mxRelease = function (kw, now = Date.now()) {
    const au = this.st.auto;
    const wantAuto = !!au && typeof au === 'object' && !au.on && au.why === '새 매수 멈춤' && +au.endedAt >= (+kw.at || 0) - 60e3 && !(au.untilMs && +au.untilMs <= now) && !(au.maxBuys && (+au.bought || 0) >= +au.maxBuys);
    try { if (this.st.kill) this.toggleKill(); } catch { return false; }
    if (this.st.kill) return false;
    this.ui?.say?.('GUARD', MX_MSG);
    try { const c = this.cfg || {}; if (tgReady(c) && c.tgRisk !== false) tgSend(MX_MSG, `mx:${kw.at || now}`, c); } catch { /* 알림만 */ }
    if (wantAuto) {
      try {
        const p = au;
        if (Array.isArray(p.coins)) {
          this.startAuto({ coins: p.coins.filter(c => typeof c === 'string'), maxBuys: p.maxBuys ?? null, untilMs: p.untilMs || null, minConf: Number.isFinite(+p.minConf) ? +p.minConf : this.cfg.minConfidence, sellAtEnd: !!p.sellAtEnd });
          const n = this.st.auto; if (n?.on) { n.bought = +p.bought || 0; if (p.startedAt) n.startedAt = p.startedAt; this.save?.(); }
        }
      } catch { /* 오토는 대표님이 */ }
    }
    return true;
  };
}
