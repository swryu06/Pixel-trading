// ☁️ v228 서버 모드 켜기·끄기 (폰 쪽) · 매매 주인이 바뀌는 곳은 여기 두 절차뿐 (대표님이 누를 때만)
//  켜기 ON (보유 0 개일 때만 · 코인을 넘기지 않음): 이 폰 보유·주문·빗썸 미체결이 0 → prep → 기록(이력·학습) 올리기 → on (서버가 펜스 파일을 씀 · 서버는 0 개로 시작) → 이 폰은 보기만
//  끄기 OFF (srv-5.1): 폰이 끄기를 보냄 → 서버가 새 매수 멈춤 · 미체결 취소 · 보유 전부 팔기 · 빗썸으로 0 확인 → 펜스 파일을 지움 → 이 폰이 보유 0 으로 매매
//   보유·주문 기록은 안 넘김 (서버의 거래 일지·교훈·결과만 덧붙임) · 하나라도 확인 못 하면 서버가 계속 주인
//  답을 잃으면: /pt/fence (Caddy 만 · 서버 프로그램 없이) 와 /srv/mode 로 확인 · 모르면 주인을 바꾸지 않음
//  pt.srvOn: {on:false} · {on:false, wz:{at}} (0 개 기다림) · {on:false, arming:sid} · {on:true, sid, at} · {on:true, sid, offing:sid2} · {on:false, stale:true}
import { relayBase } from './bithumb.js';
import { snapshot, manifestOf, upload, MIG_MSG } from './migrate.js';

export const ON_KEY = 'pt.srvOn';
export const SM = Object.freeze({ zeroPollMs: 5e3, zeroOrdMs: 15e3, fenceMs: 2e3, lostMs: 60e3, lostBgMs: 300e3, pollMs: 2e3, commitMs: 30e3, offPostMs: 15e3, offPollMs: 5e3, offGraceMs: 45e3 });
// 🔧 v228 설치 리허설: 서버 모드 설치 한 줄 (앱 ⚙ 에서 복사 · README 와 같음)
export const SRV_INSTALL_CMD = 'curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash';
export const SM_MSG = Object.freeze({
  onLabel: '켜기: 서버가 매매해요 · 폰은 보기·조종만', offLabel: '끄기: 서버가 보유 코인을 전부 팔고 꺼요 · 그 뒤 이 폰이 매매해요',
  offAsk: '서버를 끄면 보유 코인을 전부 팝니다', offAsk2: '정말 전부 팔까요? (시장가 · 되돌릴 수 없어요)', offStarted: '☁️ 서버가 전부 팔고 끄는 중이에요 (폰을 닫아도 서버가 끝까지 해요)',
  offLost: '서버 답을 못 받았어요 · 확인 중 (서버가 받았으면 끝까지 해요)', offCheck: '☁️ 서버 확인 중 · 서버가 다 팔고 쉬는지 보고 있어요 (이 폰은 주문 안 함)', offBusy: '이미 끄는 중이에요', offWait: '☁️ 끄기 보냄 · 서버가 받았는지 확인 중 (받았으면 전부 팔고 꺼요)', offNot: '서버가 끄지 않았어요 · 서버가 계속 매매해요',
  offDoneFlat: (n, dust = []) => `☁️ 서버가 전부 팔고 꺼졌어요${n ? ` (${n}개)` : ''}${dust?.length ? ` · 먼지 ${dust.length}개는 빗썸에 남음` : ''} · 이제 이 폰이 매매해요 (오토는 꺼 둠)`,
  staleForced: '☁️ 서버가 팔지 않고 꺼졌어요 · 서버 보유는 아무도 손절을 안 봐요 → 아래 🆘 로 팔거나 빗썸 앱에서 정리해 주세요 (이 폰은 맡지 않아요)', staleHeld: '☁️ 펜스는 꺼졌는데 서버 보유가 남았어요 · 서버는 손절을 안 봐요 → 아래 🆘 로 팔거나 빗썸 앱에서 정리해 주세요 (이 폰은 맡지 않아요)',
  moving: '서버로 옮기는 중', busy: '주문 중이라 잠시 뒤 다시',
  waitZero: n => `보유 ${n}개가 정리되면 서버로 넘어가요 · 그동안 새 매수 멈춤 (손절·목표·시간 정리는 그대로)`, waitCancel: '서버로 넘기기를 그만뒀어요 · 이 폰이 평소처럼 매매해요',
  // 🔧 v228 z5회차: 근무가 꺼져 있으면 보유 손절·목표·시간 정리를 아무도 안 봄 → 기다리지 않음 (0 이 안 돼 영영 안 넘어감)
  waitStopped: n => `근무가 꺼져 있어 보유 ${n}개의 손절·목표를 아무도 안 봐요 · ▶ 근무 시작 뒤 다시 켜기 (또는 빗썸 앱에서 정리)`,
  ordOpen: n => `빗썸에 이 폰이 낸 미체결 주문 ${n}개가 있어요 · 끝나거나 취소되면 넘어가요 (대표님 주문이면 빗썸 앱에서 취소)`, ordUnknown: '빗썸 미체결 주문을 확인하지 못했어요 · 다시 볼게요', notFlat: '이 폰 기록에 보유·주문이 남아 있어요 · 0개가 되면 넘어가요',
  stale: '☁️ 서버 모드가 다른 곳에서 꺼졌어요 · 이 폰 기록은 예전 것', staleDown: '☁️ 서버 모드가 꺼졌는데 서버 프로그램이 답을 안 해요 · 서버 보유가 남았을 수 있어요 (아무도 손절을 안 봐요) → 아래 🆘 로 팔거나 빗썸 앱에서 정리해 주세요', lost: '서버 답이 없어요 · 확인 중… (이 폰은 팔기만 · 손절은 나가요)', lostWait: '전달 서버 답이 없어요 · 서버가 켰는지 모르니 이 폰은 팔기만 해요 (손절·매도는 나감 · 새 매수 안 함) · 확인되면 알려요', lostCancel: '확인을 멈췄어요',
  noSrv: '서버가 준비 안 됐어요 → ⚙ 아래 「서버 모드 설치 명령 복사」 → 라이트세일 브라우저 SSH 에 붙여 넣기 → ✅ 뒤 sudo pt-keys', old: '서버를 srv-5.1 로 업데이트해 주세요 → ⚙ 아래 「서버 모드 설치 명령 복사」 → 라이트세일 브라우저 SSH 에 붙여 넣기', keys: '서버에 빗썸 키가 없어요 (sudo pt-keys)', onDone: '☁️ 서버 모드 켜짐 · 이제 서버가 매매해요', offDone: '☁️ 서버 모드 꺼짐 · 이 폰이 매매해요',
});

export function loadOn(ls = globalThis.localStorage) { try { const o = JSON.parse(ls?.getItem(ON_KEY) || 'null'); return o && typeof o === 'object' ? o : { on: false }; } catch { return { on: false }; } }
export function saveOn(o, ls = globalThis.localStorage) { try { ls?.setItem(ON_KEY, JSON.stringify(o)); return true; } catch { return false; } }
export function newSid(rand = () => crypto.getRandomValues(new Uint8Array(8))) { return [...rand()].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16); }

// Caddy 만 보는 펜스 (서버 프로그램이 죽어도 답함) → 'on' | 'off' | null (모름)
export async function fenceNow(cfg, { fetchImpl = (...a) => globalThis.fetch(...a), timeoutMs = SM.fenceMs, du = null } = {}) {
  const b = relayBase(cfg?.relayIP); if (!b) return null;
  try {
    const r = await fetchImpl(`${b}/pt/fence`, { headers: { 'x-relay-key': String(cfg?.relayKey || '') }, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    const t = (await r.text()).trim(); du?.req('c', 0, t.length);
    return r.ok && (t === 'on' || t === 'off') ? t : null;
  } catch { return null; }
}

// 켤 때 규칙 → 'normal' (v226.8 그대로) | 'viewer' | 'resolveOff' (서버 모드였는데 펜스 꺼짐: /srv/mode 로 '쉼 · 보유 0' 이면 주인 · 아니면 stale)
//  🔧 v228 r3회차: 'arming' = 켜기 답을 잃은 채 앱이 꺼졌다 다시 열림 (서버가 켰을 수 있음) → 펜스 on 이면 보기만 · 아니면 '팔기만' 으로 확인 (resumeArming) · 'normal' 아님
export function bootRule({ relayIP = '', ver = '', fence = null, srvOn = { on: false } } = {}) {
  if (relayIP && srvOn?.arming && !srvOn?.on) return fence === 'on' ? 'viewer' : 'arming';
  if (!relayIP || ver !== 'srv-5.1') return 'normal';
  if (fence === 'on') return 'viewer';
  if (fence === 'off') return srvOn?.on || srvOn?.offing ? 'resolveOff' : 'normal';
  return srvOn?.on ? 'viewer' : 'normal'; // 펜스를 모름: 서버가 주인이던 폰은 보기만 (어차피 주문은 전달 서버를 거침)
}

// ── 켜기 (폰 → 서버) · 🔧 대표님 결정 (v228 'ON = 0개일 때만'): 코인을 넘기지 않음 · 이 폰 보유·주문이 0 일 때만 바꿈
//  폰이 보유·주문 기록·빗썸 미체결(이 폰 것)을 갖고 있으면 → 'wait' (부른 쪽이 새 매수만 멈추고 0 이 되길 기다렸다 다시 부름)
//  0 이면: 기록(이력·학습)만 올림 · state 는 보유·주문·대기 작전 없이 (서버는 0 개로 시작) → on (서버가 펜스 파일을 씀) → 이 폰은 보기만
//  d: { link, cfg(), engine, S, ls, dev, full, idle(), openMine() → {ok, n}, onProgress(text, a, b), fence(), enterView(sid), sellOnly(), onLate(p), now, wait }
//  → { ok, sid } · { ok:false, wait:true, msg } (아직 0 이 아님 · 다시) · { ok:false, msg } (못 켬 · 이 폰이 주인) · { ok:false, pending:true } (답을 잃음 · 팔기만으로 확인 중)
export function zeroOf(engine) {
  const st = engine?.st || {};
  const n = Array.isArray(st.positions) ? st.positions.length : 0, it = Array.isArray(st.orderIntents) ? st.orderIntents.filter(Boolean).length : 0;
  return { zero: n === 0 && it === 0, n, intents: it };
}
// 서버로 올릴 state 가 0 개인가 (보유·주문 기록·대기 작전·결재 카드 없음) · 서버(mode.mjs stateFlat)도 같은 것을 봄
export function stateFlat(raw) {
  let o; try { o = JSON.parse(raw); } catch { return false; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
  const empty = v => v == null || (Array.isArray(v) && v.length === 0);
  return empty(o.positions) && empty(o.orderIntents) && empty(o.waits) && o.pending == null;
}
export async function switchOn(d) {
  const { link, S, ls = globalThis.localStorage, now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)) } = d;
  const prog = (t, a = 0, b = 0) => { try { d.onProgress?.(t, a, b); } catch { /* 화면만 */ } };
  const eng = d.engine;
  const z = zeroOf(eng);
  if (!z.zero) return { ok: false, wait: true, n: z.n + z.intents, msg: SM_MSG.waitZero(z.n + z.intents) };
  if (!d.idle()) return { ok: false, wait: true, n: 0, msg: SM_MSG.busy };
  let oo; try { oo = await d.openMine(); } catch { oo = null; }
  if (!oo?.ok) return { ok: false, wait: true, n: 0, msg: SM_MSG.ordUnknown };
  if (oo.n > 0) return { ok: false, wait: true, n: 0, open: oo.n, msg: SM_MSG.ordOpen(oo.n) };
  if (!zeroOf(eng).zero || !d.idle()) return { ok: false, wait: true, n: 0, msg: SM_MSG.busy }; // 빗썸을 읽는 사이 바뀜
  let st0; try { st0 = await link.get('status'); } catch { st0 = null; }
  const j = st0?.j;
  if (!j?.ok) return { ok: false, msg: SM_MSG.noSrv };
  if (j.v && j.v !== 'srv-5.1') return { ok: false, msg: SM_MSG.old };
  if (j.keys === false) return { ok: false, msg: SM_MSG.keys };
  if (j.mode?.on) return { ok: false, msg: '이미 서버 모드예요' };
  // 대기 작전·결재 카드는 버림 (새 매수는 이미 멈춤 · 서버로 넘기지 않음)
  try { if (eng.st && ((eng.st.waits?.length) || eng.st.pending)) { eng.st.waits = []; eng.st.pending = null; eng.save?.(); } } catch { /* 아래 stateFlat 이 막음 */ }
  let snap;
  try { snap = snapshot({ ls, S, run: d.runOf?.() || null, full: d.full !== false, cfg: d.cfg() }); }
  catch (e) { return { ok: false, msg: e.message, code: e.code }; }
  if (!snap.items.has('state') || !stateFlat(snap.items.get('state').raw)) return { ok: false, wait: true, n: 0, msg: SM_MSG.notFlat };
  const sid = newSid(d.rand);
  saveOn({ on: false, arming: sid }, ls);
  const cleanup = async (why) => { saveOn({ on: false }, ls); try { await link.post('mode/abort', { sid, why }); } catch { /* 서버가 30분 뒤 정리 */ } };
  let p;
  try { p = await link.post('mode/prep', { dir: 'on', sid, dev: d.dev, est: snap.total }); } catch (e) { saveOn({ on: false }, ls); return { ok: false, msg: `연결 안 됨 (${String(e?.message || e).slice(0, 60)})` }; }
  if (!p.j?.ok) { saveOn({ on: false }, ls); return { ok: false, msg: String(p.j?.msg || SM_MSG.noSrv), why: p.j?.why }; }
  const manifest = manifestOf(snap), stateH = manifest.state || '';
  for (let tries = 0; tries < 2; tries++) {
    try { await upload({ link, sid, snap, onProgress: (a, b) => prog(SM_MSG.moving, a, b), wait, stop: () => !zeroOf(eng).zero }); }
    catch (e) { await cleanup('upload'); return { ok: false, msg: e.code === 'stop' ? SM_MSG.busy : e.message || MIG_MSG.fail, code: e.code }; }
    if (!zeroOf(eng).zero) { await cleanup('held'); return { ok: false, msg: SM_MSG.busy }; } // 새 매수는 막혀 있음 · 그래도 생겼으면 안 넘어감
    // 확정
    let r = null;
    try { r = await link.post('mode/on', { sid, manifest, stateH }, SM.commitMs); } catch { r = null; }
    if (r?.j?.ok) { d.enterView(sid); return { ok: true, sid, msg: SM_MSG.onDone, warn: r.j.warn || '' }; }
    if (r?.j && r.j.ok === false) {
      if (r.j.why === 'need' && Array.isArray(r.j.need) && tries === 0) continue; // 모자란 키만 다시 (upload 가 have 로 걸러 냄)
      saveOn({ on: false }, ls);
      return { ok: false, msg: String(r.j.msg || '서버가 거절했어요'), why: r.j.why };
    }
    // 답을 잃음 → 펜스·서버 상태로 확인 (이 폰은 보유 0 · 새 매수 안 함)
    return lostOn({ ...d, ls, sid, unhold: d.unhold || (() => {}), now, wait });
  }
  await cleanup('need');
  return { ok: false, msg: MIG_MSG.fail };
}
// 🔧 v228 r2회차: 답을 잃으면 (1) 바로 '팔기만' (손절·매도는 나감 · 새 매수는 안 함 · 펜스가 켜졌으면 Caddy 도 막음)
//  (2) 펜스를 모르는 채로는 이 폰이 주인으로 돌아가지 않음: 1분 뒤에도 모르면 '팔기만' 그대로 두고 뒤에서 계속 확인 (d.onLate 로 결과)
//  (3) 이 폰이 주인 = 펜스 off + 서버가 취소(abort)를 받았을 때만 · 펜스 on = 보기만
async function lostLoop(d, ms) {
  const { link, sid, now, wait } = d;
  const t0 = now(); let onSid = '';
  while (now() - t0 < ms) {
    if (d.cancelled?.()) return { ok: false, msg: SM_MSG.lostCancel, cancelled: true };
    const f = await d.fence();
    if (f === 'on') {
      let m = null; try { m = (await link.get('mode')).j; } catch { m = null; }
      if (!m || m.sid === sid || !m.sid) { d.enterView(sid); return { ok: true, sid, msg: SM_MSG.onDone }; }
      d.enterView(m.sid); return { ok: true, sid: m.sid, msg: SM_MSG.onDone }; // 다른 sid 로 켜짐: 그래도 서버가 주인 (이 폰은 보기만이 안전)
    }
    if (f === 'off') {
      let a = null; try { a = (await link.post('mode/abort', { sid, why: 'lost' })).j; } catch { a = null; }
      // 취소가 켜기 확정 뒤에 처리되면 서버는 mode:'on' 으로 답함 → 서버가 주인 (이 폰은 보기만)
      if (a && (a.mode === 'on' || a.why === 'mode')) { onSid = a.sid || sid; await wait(Math.min(SM.pollMs, 250)); continue; }
      if (a?.ok) {
        const f2 = await d.fence(); // 취소가 끝난 뒤 한 번 더 (켜졌으면 보기만)
        if (f2 === 'on') continue;
        if (f2 === 'off') { d.unhold(); saveOn({ on: false }, d.ls); return { ok: false, msg: '서버가 켜지지 않았어요 · 이 폰이 계속 매매해요' }; }
        // 취소 뒤 펜스를 모름: 주인으로 안 돌아감 (다시 확인)
      }
      // 취소 답이 없음 (서버 프로그램이 답을 안 함): 펜스 off 만으로는 주인이 안 됨 (켜기 확정이 아직 줄에 있을 수 있음) · 팔기만으로 계속 확인
    }
    if (onSid && now() - t0 >= Math.min(ms, SM.lostMs)) { d.enterView(onSid); return { ok: true, sid: onSid, msg: SM_MSG.onDone }; } // 서버가 '켜짐' 이라고 했음
    await wait(SM.pollMs);
  }
  if (onSid) { d.enterView(onSid); return { ok: true, sid: onSid, msg: SM_MSG.onDone }; }
  return null;
}
async function lostOn(d) {
  d.onProgress?.(SM_MSG.lost, 0, 0);
  try { d.sellOnly?.(); } catch { /* 그대로 멈춤 */ } // 손절이 떠도 팔 수 있게 (새 매수·새 회의는 계속 안 함)
  const r = await lostLoop(d, SM.lostMs);
  if (r) return r;
  // 1분 동안 펜스를 모름: 서버가 켰을 수 있음 → 이 폰은 주인으로 돌아가지 않음 (팔기만) · 뒤에서 계속 확인
  const late = (async () => { for (;;) { const x = await lostLoop(d, SM.lostBgMs); if (x) return x; } })();
  try { d.onLate?.(late); } catch { /* 그대로 */ }
  return { ok: false, pending: true, sid: d.sid, msg: SM_MSG.lostWait };
}

// 🔧 v228 r3회차: 켜기 답을 잃은 채 앱이 꺼졌다 다시 열림 (pt.srvOn.arming) → 켜는 중과 같은 규칙으로 뒤에서 계속 확인 (팔기만은 부른 쪽이 먼저 걸어 둠)
//  펜스 on = 보기만 · 펜스 off + 서버가 그 sid 취소(abort)를 받고 다시 봐도 off = 이 폰이 주인 · 모르면 끝없이 다시 (주인으로 안 돌아감)
//  d: { link, sid, ls, fence(), enterView(sid), unhold(), cancelled(), now, wait } → { ok, sid, msg } | { ok:false, msg } | { cancelled }
export async function resumeArming(d) {
  const x = { now: () => Date.now(), wait: ms => new Promise(r => setTimeout(r, ms)), ls: globalThis.localStorage, ...d };
  for (;;) { const r = await lostLoop(x, SM.lostBgMs); if (r) return r; }
}

// ── 끄기 = 서버가 전부 팔고 끔 (대표님 결정 · 보유·주문 기록은 폰으로 안 넘김 · 폰은 보유 0 으로 주인)
//  폰은 POST /srv/mode/off {sid} 만 보내고 바로 돌아옴 · 진행은 스트림 mode 프레임 · 끝은 펜스 off + /srv/mode '쉼 · 보유 0 · 주문 0' (resolveOff)
//  답을 잃어도 pt.srvOn.offing 이 남아 있어 다시 켜거나 화면이 켜질 때 확인함 · 서버는 폰과 상관없이 끝까지 하거나 스스로 멈춤
export async function switchOffFlat(d) {
  const { link, ls = globalThis.localStorage } = d;
  const on0 = loadOn(ls);
  if (on0.offing) return { ok: false, msg: SM_MSG.offBusy };
  const sid = newSid(d.rand);
  saveOn({ ...on0, on: true, offing: sid, offAt: (d.now || Date.now)() }, ls); // 보내기 전에 (답을 잃으면 확인으로)
  let r = null;
  try { r = await link.post('mode/off', { sid, dev: d.dev }, SM.offPostMs); } catch { r = null; }
  if (r?.j?.ok) return { ok: true, sid, msg: r.j.mode === 'off' ? SM_MSG.offDoneFlat(0, []) : SM_MSG.offStarted };
  if (r?.j && r.j.ok === false) {
    saveOn({ ...on0, on: true }, ls);
    return { ok: false, msg: String(r.j.msg || '서버가 거절했어요'), why: r.j.why };
  }
  return { ok: true, sid, lost: true, msg: SM_MSG.offLost };
}
// 서버가 '쉼 · 보유 0 · 주문 0' 이라고 하나 (펜스 off 와 같이 볼 때만 주인이 됨)
export const offDone = m => !!m && m.mode === 'off' && m.on !== true && m.parked === true && m.held === 0 && m.intents === 0;
// 펜스 + /srv/mode → 'owner' (주인이 됨) | 'wait' (서버가 끄는 중 · 보기만) | 'aborted' (서버가 안 끔 · 보기만) | 'stale' (서버가 팔지 않고 꺼짐) | 'unknown' (모름 · 보기만)
//  🔧 v228 빠진 것: 켜짐 + 쉼(idle) + 끄는 중 표시 = 'aborted' 는 서버가 그 끄기를 멈췄다고 할 때(offFail.sid) 또는 보낸 지 45초가 지났을 때만
//   (답이 늦거나 서버 차례 줄이 밀려 아직 끄기를 시작 안 했을 수 있음 → 그동안은 'wait' · '안 껐어요' 라고 했다가 전부 파는 일 없게)
export function resolveRule(fence, m, offing = '', offAt = 0, now = Date.now()) {
  if (fence === 'off') {
    if (!m) return 'unknown';
    if (offDone(m)) return 'owner';
    if (m.mode === 'off' && !m.forced && m.held === -1) return 'unknown'; // 서버가 빗썸으로 다시 확인하는 중
    return 'stale';
  }
  if (fence === 'on') {
    if (!m) return 'unknown';
    if (m.phase === 'flatten') return 'wait';
    if (!offing) return 'viewer';
    if (m.offFail && m.offFail.sid === offing) return 'aborted';
    if (+offAt > 0 && now - +offAt < SM.offGraceMs) return 'wait';
    return 'aborted';
  }
  return 'unknown';
}
// 🔧 v228 빠진 것 (D4): 끄기 확인에 보일 예상 수수료·미끄러짐 (막지 않음 · 보여 주기만)
//  pos = 서버 보유 [{m, q, e}] · prices = {m: 지금가} · books = {m: orderbook_units} (빗썸 호가 · 없으면 slipPct 로 어림)
//  미끄러짐 = 지금가 × 수량 − 매수호가를 차례로 먹었을 때 받을 돈 · 수수료 = 받을 돈 × feePct
export function offCost(pos = [], { prices = {}, feePct = 0.04, slipPct = 0.05, books = {} } = {}) {
  const fin = Number.isFinite, fp = fin(+feePct) && +feePct >= 0 ? +feePct : 0.04, sp = fin(+slipPct) && +slipPct >= 0 ? +slipPct : 0.05;
  let est = 0, fee = 0, slip = 0, nBook = 0;
  const per = [];
  for (const p of Array.isArray(pos) ? pos : []) {
    const q = +p?.q || 0, px = +prices?.[p?.m] || +p?.e || 0;
    if (!(q > 0 && px > 0)) continue;
    const val = q * px;
    const units = Array.isArray(books?.[p.m]) ? books[p.m].filter(u => +u?.bid_price > 0 && +u?.bid_size > 0) : [];
    let got = 0, src = 'est', thin = false;
    if (units.length) {
      let rem = q;
      for (const u of units) { if (rem <= 0) break; const t = Math.min(rem, +u.bid_size); got += t * +u.bid_price; rem -= t; }
      if (rem > 1e-12) { thin = true; got += rem * +units.at(-1).bid_price * (1 - sp / 100); }
      src = 'book'; nBook++;
    } else got = val * (1 - sp / 100);
    const s1 = Math.max(0, val - got), f1 = Math.max(0, val - s1) * fp / 100;
    est += val; slip += s1; fee += f1;
    per.push({ m: p.m, est: Math.round(val), slip: Math.round(s1), fee: Math.round(f1), src, ...(thin ? { thin: true } : {}) });
  }
  return { est: Math.round(est), fee: Math.round(fee), slip: Math.round(slip), net: Math.round(est - fee - slip), per, src: !per.length ? 'none' : nBook === per.length ? 'book' : nBook ? 'mix' : 'est', feePct: fp };
}
export function offCostText(c) {
  if (!c || !c.per?.length) return '';
  const w = n => Math.round(n).toLocaleString();
  const thin = c.per.filter(x => x.thin).map(x => String(x.m).replace(/^KRW-/, ''));
  return `예상 수수료 약 ${w(c.fee)}원 (${c.feePct}%) · 미끄러짐 약 ${w(c.slip)}원 (${c.src === 'book' ? '지금 호가 기준' : c.src === 'mix' ? '일부 호가 · 일부 어림' : '어림'}) · 받을 돈 약 ${w(c.net)}원${thin.length ? `\n호가가 얇아요: ${thin.join(', ')} (더 싸게 팔릴 수 있어요)` : ''}`;
}
// 끄기가 멈췄을 때 보일 글
export function abortText(m, offing) {
  const f = m?.offFail;
  if (f && (!offing || !f.sid || f.sid === offing)) return `☁️ 끄기 멈춤: ${f.msg || f.why || ''}`;
  return SM_MSG.offNot;
}
// 끄기 진행 한 줄
export function offProgText(m) {
  const p = m?.progress || m?.prog || {}, st = m?.step || '';
  const S = { stop: '새 매수 멈춤', settle: '주문 끝나길 기다림', cancel: '빗썸 주문 취소 확인', sell: '파는 중', verify: '빗썸 잔고 확인', park: '마무리' };
  const n = Number.isFinite(+p.left) && +p.left >= 0 ? ` · 판 것 ${+p.sold || 0} · 남음 ${+p.left}` : '';
  return `☁️ 서버가 전부 팔고 끄는 중 · ${S[st] || st || '시작'}${st === 'sell' || st === 'verify' || st === 'park' ? n : ''}`;
}
