// 🧳 v228.209 유진 연습 기록을 이 폰에도 남기기 (서버 다시 깔기·서버 모드 끄기 때 사라지지 않게)
//  예전: 서버 모드를 끄면 거래 일지·교훈·결과만 폰으로 옴 → 유진의 기술 성적·연습 줄은 서버와 함께 지워졌음
//  지금: 서버 모드에서 앱을 열어 두면 12시간마다 + 서버 모드를 끄기 바로 전에 아래 기록을 받아 폰에 저장 → 다시 켤 때 서버로 같이 올라감
//  · 읽기만 (서버 기록은 안 바꿈) · 보유·주문·설정·키는 안 받음 · 서버에 없으면 폰 것 그대로 · 못 받아도 끄기는 그대로 진행
export const YK = Object.freeze({ keys: Object.freeze(['techLaneSt', 'techLaneLog', 'techLaneOld', 'tkSlip', 'yjBuyLog', 'yjFlowF', 'yjSurgeF', 'yjWallF', 'yjRepSt', 'yjFinSt', 'yjStudyLog', 'yjgSt', 'yjlSt', 'yjlLog', 'tkWinLog', 'tkMakerSt', 'tkRrSt', 'tkExhSt', 'tkTgSlSt', 'yjComboSt', 'yjContraSt',
  'sqzHistLog', 'deskLog', 'deskStop', 'deskScoreSt', 'deskRgSt']), everyMs: 12 * 3600e3, retryMs: 10 * 60e3, offMs: 15e3, at: 'pt.yjKeepAt' });
// 받은 것만 폰에 씀 → 쓴 개수
export function ykStore(S) {
  let n = 0;
  for (const k of YK.keys) { const raw = S.viewRaw(k); if (typeof raw !== 'string' || raw.length < 3) continue; try { JSON.parse(raw); if (S.importRaw(k, raw)) n++; } catch { /* 깨진 글은 안 씀 */ } }
  return n;
}
export async function ykPull(v, S, { ms = YK.offMs, now = () => Date.now(), ls = globalThis.localStorage, wait = t => new Promise(r => setTimeout(r, t)) } = {}) {
  if (!v?.on || !v.vd) return 0;
  const end = now() + ms; let done = false;
  while (now() < end && v.on && !done) {
    for (const k of YK.keys) v.vd.want(k);
    let tm = null; const r = await Promise.race([v.vd.pull('manual').catch(() => null), new Promise(z => { tm = setTimeout(() => z(null), Math.max(0, end - now())); })]); clearTimeout(tm);
    if (r?.ok) done = !r.bytes || r.bytes < 1.5 * 1024 * 1024; else if (r?.err || r === null) break;
    if (!done) await wait(500);
  }
  if (!v.on) return 0; // 그새 서버 모드가 끝남 (화면용 칸은 이미 비워짐)
  const n = ykStore(S); if (done && n) { try { ls?.setItem(YK.at, String(now())); } catch { /* 다음에 */ } }
  return n;
}
let busy = false, tryAt = 0;
export async function ykTick(v, S, o = {}) {
  const now = (o.now || Date.now)(), ls = o.ls || globalThis.localStorage; if (busy || !v?.on || now - tryAt < YK.retryMs) return 0;
  let at = 0; try { at = +ls?.getItem(YK.at) || 0; } catch { at = 0; } if (now - at < YK.everyMs) return 0;
  busy = true; tryAt = now; try { return await ykPull(v, S, { ms: 60e3, ...o }); } finally { busy = false; }
}
