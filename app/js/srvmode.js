// ☁️ v228 서버 모드 켜기·끄기 (폰 쪽) · 매매 주인이 바뀌는 곳은 여기 두 절차뿐 (대표님이 누를 때만)
//  켜기 ON: prep → 기록 올리기(폰은 계속 매매) → 잠깐 멈춤(주문 막기 · 손절 감시는 계속) → 바뀐 것 + 보유 올리기 → on (서버가 펜스 파일을 씀) → 이 폰은 보기만
//  끄기 OFF (srv-5.1): 폰이 끄기를 보냄 → 서버가 새 매수 멈춤 · 미체결 취소 · 보유 전부 팔기 · 빗썸으로 0 확인 → 펜스 파일을 지움 → 이 폰이 보유 0 으로 매매
//   보유·주문 기록은 안 넘김 (서버의 거래 일지·교훈·결과만 덧붙임) · 하나라도 확인 못 하면 서버가 계속 주인
//  답을 잃으면: /pt/fence (Caddy 만 · 서버 프로그램 없이) 와 /srv/mode 로 확인 · 모르면 주인을 바꾸지 않음
//  pt.srvOn: {on:false} · {on:false, arming:sid} · {on:true, sid, at, handed} · {on:true, sid, offing:sid2} · {on:false, stale:true}
import { relayBase } from './bithumb.js';
import { snapshot, manifestOf, upload, LAST_KEYS, MIG_MSG } from './migrate.js';

export const ON_KEY = 'pt.srvOn';
export const SM = Object.freeze({ freezeMs: 20e3, idlePollMs: 250, fenceMs: 2e3, lostMs: 60e3, pollMs: 2e3, commitMs: 30e3, offPostMs: 15e3, offPollMs: 5e3 });
// 🔧 v228 설치 리허설: 서버 모드 설치 한 줄 (앱 ⚙ 에서 복사 · README 와 같음)
export const SRV_INSTALL_CMD = 'curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash';
export const SM_MSG = Object.freeze({
  onLabel: '켜기: 서버가 매매해요 · 폰은 보기·조종만', offLabel: '끄기: 서버가 보유 코인을 전부 팔고 꺼요 · 그 뒤 이 폰이 매매해요',
  offAsk: '서버를 끄면 보유 코인을 전부 팝니다', offAsk2: '정말 전부 팔까요? (시장가 · 되돌릴 수 없어요)', offStarted: '☁️ 서버가 전부 팔고 끄는 중이에요 (폰을 닫아도 서버가 끝까지 해요)',
  offLost: '서버 답을 못 받았어요 · 확인 중 (서버가 받았으면 끝까지 해요)', offCheck: '☁️ 서버 확인 중 · 서버가 다 팔고 쉬는지 보고 있어요 (이 폰은 주문 안 함)', offBusy: '이미 끄는 중이에요', offNot: '서버가 끄지 않았어요 · 서버가 계속 매매해요',
  offDoneFlat: (n, dust = []) => `☁️ 서버가 전부 팔고 꺼졌어요${n ? ` (${n}개)` : ''}${dust?.length ? ` · 먼지 ${dust.length}개는 빗썸에 남음` : ''} · 이제 이 폰이 매매해요 (오토는 꺼 둠)`,
  staleForced: '☁️ 서버가 팔지 않고 꺼졌어요 · 서버 보유는 아무도 손절을 안 봐요 → 아래에서 팔거나 이 폰이 맡아요 (빗썸 앱에서도 확인)', staleHeld: '☁️ 펜스는 꺼졌는데 서버 보유가 남았어요 · 서버는 손절을 안 봐요 → 아래 🆘 로 팔거나 이 폰이 맡아요 (빗썸 앱에서도 확인)',
  moving: '서버로 옮기는 중', busy: '주문 중이라 잠시 뒤 다시', exitFired: '손절·매도가 떠서 멈췄어요 · 이 폰이 계속 매매해요',
  stale: '☁️ 서버 모드가 다른 곳에서 꺼졌어요 · 이 폰 기록은 예전 것', staleDown: '☁️ 서버 모드가 꺼졌는데 서버 프로그램이 답을 안 해요 · 서버 보유가 남았을 수 있어요 (아무도 손절을 안 봐요) → 아래 🆘 로 팔거나 이 폰이 맡아요 (빗썸 앱에서도 확인)', lost: '서버 답이 없어요 · 확인 중…',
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
export function bootRule({ relayIP = '', ver = '', fence = null, srvOn = { on: false } } = {}) {
  if (!relayIP || ver !== 'srv-5.1') return 'normal';
  if (fence === 'on') return 'viewer';
  if (fence === 'off') return srvOn?.on || srvOn?.offing ? 'resolveOff' : 'normal';
  return srvOn?.on ? 'viewer' : 'normal'; // 펜스를 모름: 서버가 주인이던 폰은 보기만 (어차피 주문은 전달 서버를 거침)
}

// ── 켜기 (폰 → 서버)
//  d: { link, cfg(), engine, S, ls, dev, full, idle(), hold(on), sellTried(), runOf(), onProgress(text, a, b), fence(), enterView(sid), now, wait }
export async function switchOn(d) {
  const { link, S, ls = globalThis.localStorage, now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)) } = d;
  const prog = (t, a = 0, b = 0) => { try { d.onProgress?.(t, a, b); } catch { /* 화면만 */ } };
  const eng = d.engine;
  if (eng.st?.orderIntents?.length || !d.idle()) return { ok: false, msg: SM_MSG.busy };
  let st0; try { st0 = await link.get('status'); } catch { st0 = null; }
  const j = st0?.j;
  if (!j?.ok) return { ok: false, msg: SM_MSG.noSrv };
  if (j.v && j.v !== 'srv-5.1') return { ok: false, msg: SM_MSG.old };
  if (j.keys === false) return { ok: false, msg: SM_MSG.keys };
  if (j.mode?.on) return { ok: false, msg: '이미 서버 모드예요' };
  const sid = newSid(d.rand);
  saveOn({ on: false, arming: sid }, ls);
  const cleanup = async (why) => { saveOn({ on: false }, ls); try { await link.post('mode/abort', { sid, why }); } catch { /* 서버가 30분 뒤 정리 */ } };
  let snap1;
  try { snap1 = snapshot({ ls, S, run: d.runOf(), full: d.full !== false, cfg: d.cfg() }); }
  catch (e) { saveOn({ on: false }, ls); return { ok: false, msg: e.message, code: e.code }; }
  let p;
  try { p = await link.post('mode/prep', { dir: 'on', sid, dev: d.dev, est: snap1.total }); } catch (e) { saveOn({ on: false }, ls); return { ok: false, msg: `연결 안 됨 (${String(e?.message || e).slice(0, 60)})` }; }
  if (!p.j?.ok) { saveOn({ on: false }, ls); return { ok: false, msg: String(p.j?.msg || SM_MSG.noSrv), why: p.j?.why }; }
  // ON-2: 학습 기록 (폰은 계속 매매)
  try {
    const keys = [...snap1.items.keys()].filter(k => !LAST_KEYS.includes(k));
    await upload({ link, sid, snap: snap1, keys, onProgress: (a, b) => prog(SM_MSG.moving, a, b), wait });
  } catch (e) { await cleanup('upload'); return { ok: false, msg: e.message || MIG_MSG.fail, code: e.code }; }
  // ON-3: 잠깐 멈춤 (주문 막기 · 새 회의 안 엶 · 손절 감시는 계속 → 손절이 뜨면 그만둠)
  d.hold(true);
  const unhold = () => { try { d.hold(false); } catch { /* 그대로 */ } };
  const t0 = now();
  while (!(d.idle() && !eng.st?.orderIntents?.length)) {
    if (d.sellTried()) { unhold(); await cleanup('exit'); return { ok: false, msg: SM_MSG.exitFired }; } // 🔧 v228b 검사: 손절이 뜨면 기다리지 않고 바로 (손절 공백 ≈ 왕복 한 번)
    if (now() - t0 > SM.freezeMs) { unhold(); await cleanup('busy'); return { ok: false, msg: SM_MSG.busy }; }
    await wait(SM.idlePollMs);
  }
  if (d.sellTried()) { unhold(); await cleanup('exit'); return { ok: false, msg: SM_MSG.exitFired }; }
  let snap2;
  try { snap2 = snapshot({ ls, S, run: d.runOf(), full: d.full !== false, cfg: d.cfg() }); }
  catch (e) { unhold(); await cleanup('snap'); return { ok: false, msg: e.message, code: e.code }; }
  const manifest = manifestOf(snap2), stateH = manifest.state || '';
  for (let tries = 0; tries < 2; tries++) {
    try { await upload({ link, sid, snap: snap2, onProgress: (a, b) => prog(SM_MSG.moving, a, b), wait, stop: () => d.sellTried() || now() - t0 > SM.freezeMs }); }
    catch (e) {
      unhold();
      if (e.code === 'stop') { await cleanup('exit'); return { ok: false, msg: d.sellTried() ? SM_MSG.exitFired : SM_MSG.busy }; }
      await cleanup('upload'); return { ok: false, msg: e.message || MIG_MSG.fail, code: e.code };
    }
    if (d.sellTried() || now() - t0 > SM.freezeMs) { unhold(); await cleanup('exit'); return { ok: false, msg: d.sellTried() ? SM_MSG.exitFired : SM_MSG.busy }; }
    // ON-4: 확정
    let r = null;
    try { r = await link.post('mode/on', { sid, manifest, stateH }, SM.commitMs); } catch { r = null; }
    if (r?.j?.ok) { d.enterView(sid); return { ok: true, sid, msg: SM_MSG.onDone, warn: r.j.warn || '' }; }
    if (r?.j && r.j.ok === false) {
      if (r.j.why === 'need' && Array.isArray(r.j.need) && tries === 0) continue; // 모자란 키만 다시 (upload 가 have 로 걸러 냄)
      unhold(); saveOn({ on: false }, ls);
      return { ok: false, msg: String(r.j.msg || '서버가 거절했어요'), why: r.j.why };
    }
    // 답을 잃음 → 펜스·서버 상태로 확인
    return lostOn({ ...d, sid, unhold, now, wait });
  }
  unhold(); await cleanup('need');
  return { ok: false, msg: MIG_MSG.fail };
}
async function lostOn(d) {
  const { link, sid, now, wait } = d;
  const t0 = now(); let offN = 0, onSid = '';
  d.onProgress?.(SM_MSG.lost, 0, 0);
  while (now() - t0 < SM.lostMs) {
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
        d.unhold(); saveOn({ on: false }, d.ls); return { ok: false, msg: '서버가 켜지 않았어요 · 이 폰이 계속 매매해요' };
      }
      if (++offN >= 3) { d.unhold(); saveOn({ on: false }, d.ls); return { ok: false, msg: '서버 확인이 안 돼요 · 이 폰이 계속 매매해요 (서버가 켜면 이 폰 매수는 막혀요)' }; }
    }
    await wait(SM.pollMs);
  }
  if (onSid) { d.enterView(onSid); return { ok: true, sid: onSid, msg: SM_MSG.onDone }; } // 서버가 '켜짐' 이라고 했음
  // 1분 동안 전달 서버도 모름: 펜스가 켜졌을 수 있음 → 이 폰은 매수하지 않음 (Caddy 가 막아 줌) · 손절은 다시 시도
  d.unhold(); saveOn({ on: false }, d.ls);
  return { ok: false, msg: '전달 서버 답이 없어요 · 이 폰이 계속 매매해요' };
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
export function resolveRule(fence, m, offing = '') {
  if (fence === 'off') {
    if (!m) return 'unknown';
    if (offDone(m)) return 'owner';
    if (m.mode === 'off' && !m.forced && m.held === -1) return 'unknown'; // 서버가 빗썸으로 다시 확인하는 중
    return 'stale';
  }
  if (fence === 'on') {
    if (!m) return 'unknown';
    if (m.phase === 'flatten') return 'wait';
    return offing ? 'aborted' : 'viewer';
  }
  return 'unknown';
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
