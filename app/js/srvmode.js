// ☁️ v228 서버 모드 켜기·끄기 (폰 쪽) · 매매 주인이 바뀌는 곳은 여기 두 절차뿐 (대표님이 누를 때만)
//  켜기 ON: prep → 기록 올리기(폰은 계속 매매) → 잠깐 멈춤(주문 막기 · 손절 감시는 계속) → 바뀐 것 + 보유 올리기 → on (서버가 펜스 파일을 씀) → 이 폰은 보기만
//  끄기 OFF: prep → 기록 받기(임시 저장소 · 서버는 계속 매매) → freeze(서버 새 매수 멈춤) → 바뀐 것 + 보유 받기 → off (서버가 펜스 파일을 지움) → 이 폰이 매매
//  답을 잃으면: /pt/fence (Caddy 만 · 서버 프로그램 없이) 와 /srv/mode 로 확인 · 모르면 주인을 바꾸지 않음
//  pt.srvOn: {on:false} · {on:false, arming:sid} · {on:true, sid} · {on:true, sid, handing:sid2} · {on:false, stale:true}
import { fnv2 } from './synccore.js';
import { relayBase } from './bithumb.js';
import { snapshot, manifestOf, upload, download, applyStage, LAST_KEYS, LITE_KEYS, MIG_MSG } from './migrate.js';

export const ON_KEY = 'pt.srvOn';
export const SM = Object.freeze({ freezeMs: 20e3, idlePollMs: 250, fenceMs: 2e3, lostMs: 60e3, pollMs: 2e3, offFreezeMs: 100e3, commitMs: 30e3, changedMax: 3 });
export const SM_MSG = Object.freeze({
  onLabel: '켜기: 서버가 매매해요 · 폰은 보기·조종만', offLabel: '끄기: 이 폰이 다시 매매해요',
  moving: '서버로 옮기는 중', getting: '서버에서 받는 중', busy: '주문 중이라 잠시 뒤 다시', exitFired: '손절·매도가 떠서 멈췄어요 · 이 폰이 계속 매매해요',
  stale: '☁️ 서버 모드가 다른 곳에서 꺼졌어요 · 이 폰 기록은 예전 것', saveFail: '기록 저장 실패 · 다시 시도', lost: '서버 답이 없어요 · 확인 중…',
  noSrv: '서버가 준비 안 됐어요', old: '서버를 srv-5 로 업데이트해 주세요', keys: '서버에 빗썸 키가 없어요 (sudo pt-keys)', onDone: '☁️ 서버 모드 켜짐 · 이제 서버가 매매해요', offDone: '☁️ 서버 모드 꺼짐 · 이 폰이 매매해요',
});

export function loadOn(ls = globalThis.localStorage) { try { const o = JSON.parse(ls?.getItem(ON_KEY) || 'null'); return o && typeof o === 'object' ? o : { on: false }; } catch { return { on: false }; } }
export function saveOn(o, ls = globalThis.localStorage) { try { ls?.setItem(ON_KEY, JSON.stringify(o)); return true; } catch { return false; } }
export function newSid(rand = () => crypto.getRandomValues(new Uint8Array(8))) { return [...rand()].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16); }
// 매니페스트 지문 = 서버 server/mode.mjs manifestHash 와 같은 식 ('k:h' 줄 · 이름 순 · run 뺌)
//  🔧 v228b 검사: 끄기 확정(OFF-5)엔 안 보냄 · 서버는 얼린 뒤에도 학습 기록(preds·scene2…)이 바뀌어 늘 'changed' 가 됨 → 보유(stateH)만 맞춤 (계약 §4.2 OFF-5: 서버는 stateH 를 다시 계산)
export function manifestH(m) { return fnv2(Object.keys(m || {}).filter(k => k !== 'run').sort().map(k => `${k}:${typeof m[k] === 'object' ? m[k]?.h : m[k]}`).join('\n')); }

// Caddy 만 보는 펜스 (서버 프로그램이 죽어도 답함) → 'on' | 'off' | null (모름)
export async function fenceNow(cfg, { fetchImpl = (...a) => globalThis.fetch(...a), timeoutMs = SM.fenceMs, du = null } = {}) {
  const b = relayBase(cfg?.relayIP); if (!b) return null;
  try {
    const r = await fetchImpl(`${b}/pt/fence`, { headers: { 'x-relay-key': String(cfg?.relayKey || '') }, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    const t = (await r.text()).trim(); du?.req('c', 0, t.length);
    return r.ok && (t === 'on' || t === 'off') ? t : null;
  } catch { return null; }
}

// 켤 때 규칙 → 'normal' (v226.8 그대로) | 'viewer' | 'stale' | 'resumeOff' (끄기 답을 잃었음: 서버 확인 뒤 받은 기록 넣기)
export function bootRule({ relayIP = '', ver = '', fence = null, srvOn = { on: false } } = {}) {
  if (!relayIP || ver !== 'srv-5') return 'normal';
  if (fence === 'on') return 'viewer';
  if (fence === 'off') { if (srvOn?.handing) return 'resumeOff'; return srvOn?.on ? 'stale' : 'normal'; }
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
  if (j.v && j.v !== 'srv-5') return { ok: false, msg: SM_MSG.old };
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

// ── 끄기 (서버 → 폰) · 이 폰은 보기만인 상태에서
//  d: { link, S, ls, dev, full, stage, phoneCfg(), onProgress, fence(), leaveView({run, manifest}) → {ok,bad}, now, wait }
export async function switchOff(d) {
  const { link, S, ls = globalThis.localStorage, stage, now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)) } = d;
  const prog = (t, a = 0, b = 0) => { try { d.onProgress?.(t, a, b); } catch { /* 화면만 */ } };
  const on0 = loadOn(ls), sid = newSid(d.rand);
  const lite = d.full === false ? LITE_KEYS : null;
  let p;
  try { p = await link.post('mode/prep', { dir: 'off', sid, dev: d.dev }); } catch (e) { return { ok: false, msg: `연결 안 됨 (${String(e?.message || e).slice(0, 60)})` }; }
  if (!p.j?.ok) return { ok: false, msg: String(p.j?.msg || SM_MSG.noSrv), why: p.j?.why };
  saveOn({ ...on0, on: true, handing: sid }, ls);
  const undo = async why => { saveOn({ ...on0, on: true }, ls); try { await link.post('mode/abort', { sid, why }); } catch { /* 서버가 60초 뒤 되돌림 */ } };
  const keys1 = Object.keys(p.j.manifest || {}).filter(k => !['state', 'run'].includes(k) && (!lite || lite.includes(k)));
  try { await download({ link, sid, manifest: p.j.manifest, stage, keys: keys1, onProgress: (a, b) => prog(SM_MSG.getting, a, b), now }); }
  catch (e) { await undo('download'); return { ok: false, msg: e.message || MIG_MSG.fail }; }
  let manifest = null, stateH = '';
  for (let n = 0; n < SM.changedMax; n++) {
    // OFF-3: 서버 새 매수 멈춤 · 주문이 끝나길 기다림 (최대 90초)
    prog('주문 끝나길 기다려요');
    let fz = null;
    try { fz = (await link.post('mode/freeze', { sid }, SM.offFreezeMs)).j; } catch { fz = null; }
    if (!fz?.ok) { await undo('freeze'); return { ok: false, msg: String(fz?.msg || SM_MSG.busy), why: fz?.why }; }
    manifest = fz.manifest || {}; stateH = fz.stateH || manifest.state?.h || '';
    // OFF-4: 바뀐 것 + 보유·근무·설정
    const keys2 = Object.keys(manifest).filter(k => LAST_KEYS.includes(k) || !lite || lite.includes(k));
    try { await download({ link, sid, manifest, stage, keys: keys2, onProgress: (a, b) => prog(SM_MSG.getting, a, b), now }); }
    catch (e) { await undo('download'); return { ok: false, msg: e.message || MIG_MSG.fail }; }
    const want = Object.fromEntries(Object.entries(manifest).filter(([k]) => keys2.includes(k)));
    // OFF-5: 확정 (답을 잃거나 앱이 꺼져도 다시 켤 때 넣을 수 있게 목록을 먼저 남김)
    try { await stage.putMany({ commit: { sid, manifest: want } }); } catch { /* 메모리 */ }
    let r = null;
    try { r = await link.post('mode/off', { sid, stateH }, SM.commitMs); } catch { r = null; }
    if (r?.j?.ok) return finishOff(d, sid, want);
    if (r?.j && r.j.ok === false) {
      if (r.j.why === 'changed') continue; // 그사이 서버가 팔았음 → 다시 받기
      await undo(r.j.why || 'refused'); return { ok: false, msg: String(r.j.msg || '서버가 거절했어요'), why: r.j.why };
    }
    // 답을 잃음
    const t0 = now();
    while (now() - t0 < SM.lostMs) {
      prog(SM_MSG.lost);
      const f = await d.fence();
      if (f === 'off') {
        let m = null; try { m = (await link.get('mode')).j; } catch { m = null; }
        if (m && m.mode === 'off' && m.sid === sid && !m.forced) return finishOff(d, sid, want);
        if (m && (m.forced || (m.mode === 'off' && m.sid !== sid))) { saveOn({ on: false, stale: true }, ls); return { ok: false, stale: true, msg: SM_MSG.stale }; }
      } else if (f === 'on') {
        let m = null; try { m = (await link.get('mode')).j; } catch { m = null; }
        if (m && m.mode === 'on' && m.phase !== 'handing') { saveOn({ ...on0, on: true }, ls); return { ok: false, msg: '서버가 끄지 않았어요 · 서버가 계속 매매해요' }; }
      }
      await wait(SM.pollMs);
    }
    return { ok: false, msg: '서버 답이 없어요 · 서버가 계속 매매해요 (다시 눌러 주세요)', lost: true };
  }
  await undo('changed');
  return { ok: false, msg: '서버가 계속 바뀌어요 · 잠시 뒤 다시' };
}
async function finishOff(d, sid, manifest) {
  const r = await d.leaveView({ sid, manifest });
  if (!r?.ok) { saveOn({ on: false, applyFail: sid }, d.ls); return { ok: false, applyFail: true, msg: SM_MSG.saveFail, bad: r?.bad || [] }; }
  saveOn({ on: false }, d.ls);
  return { ok: true, msg: SM_MSG.offDone, run: r.run };
}
// 받은 기록 넣기 (끄기 확정 뒤 · 다시 시도에도 씀)
export async function applyOff({ stage, S, manifest, phoneCfg }) { return applyStage({ stage, S, manifest, phoneCfg }); }
