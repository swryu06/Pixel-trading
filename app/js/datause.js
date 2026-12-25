// 📶 v228 폰 데이터 사용량 (LTE): 서버 스트림·명령·시세·기타 전달 서버 요청을 이 폰에서 센 바이트로 어림
//  종류: s 스트림 · c 명령·상태·핑·옮기기 · d 서버 기록 보기 (☁️ v228.6) · p 시세(빗썸 공개 웹소켓·REST) · o 기타 전달 서버
//  하루(한국 날짜)마다 'pt.dataUse' 에 {day, s, c, p, o} · 이번 접속(sess)은 메모리만 · 30초마다 저장
//  TLS·머리말은 정확히 못 세서 '약' (+8%) · 백업·서버 옮기기에 안 넣음 (DENY · SKIP)
export const DU_KEY = 'pt.dataUse';
export const DU = Object.freeze({ hdr: 350, tls: 1.08, saveMs: 30e3 });
export const KINDS = ['s', 'c', 'd', 'p', 'o'];
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const zero = () => ({ s: 0, c: 0, d: 0, p: 0, o: 0 });

export function makeDataUse({ ls = globalThis.localStorage, now = () => Date.now(), setI = setInterval } = {}) {
  let day = kstDay(now()), today = zero(), sess = zero(), dirty = false;
  try {
    const o = JSON.parse(ls?.getItem(DU_KEY) || 'null');
    if (o && o.day === day) for (const k of KINDS) today[k] = Math.max(0, +o[k] || 0);
  } catch { /* 처음부터 */ }
  const roll = () => { const d = kstDay(now()); if (d !== day) { day = d; today = zero(); dirty = true; } };
  const api = {
    add(kind, bytes) {
      const k = KINDS.includes(kind) ? kind : 'o', n = Math.max(0, Math.round(+bytes || 0));
      if (!n) return;
      roll(); today[k] += n; sess[k] += n; dirty = true;
    },
    // fetch 한 번: 보낸 글 + 받은 글 + 머리말 어림
    req(kind, sent, got) { api.add(kind, (+sent || 0) + (+got || 0) + DU.hdr); },
    save() { if (!dirty) return; dirty = false; try { ls?.setItem(DU_KEY, JSON.stringify({ day, ...today })); } catch { /* 화면만 */ } },
    get() { roll(); const t = KINDS.reduce((a, k) => a + today[k], 0), s = KINDS.reduce((a, k) => a + sess[k], 0); return { day, today: { ...today }, sess: { ...sess }, total: t, sessTotal: s }; },
  };
  try { setI(() => api.save(), DU.saveMs); } catch { /* 시험 */ }
  return api;
}
export const mb = n => `${(Math.max(0, +n || 0) * DU.tls / 1048576).toFixed(1)}MB`;
// ⚙ 한 줄: '📶 오늘 약 3.2MB (서버 1.1 · 시세 2.0 · 기타 0.1) · 이번 접속 0.4MB'
export function dataLine(g) {
  const t = g?.today || zero(), f = n => (Math.max(0, +n || 0) * DU.tls / 1048576).toFixed(1);
  return `📶 오늘 약 ${mb(g?.total)} (서버 ${f(t.s + t.c)}${+t.d > 0 ? ` · 기록 ${f(t.d)}` : ''} · 시세 ${f(t.p)} · 기타 ${f(t.o)}) · 이번 접속 ${mb(g?.sessTotal)}`;
}
// 글자 바이트 (UTF-8)
export function u8len(s) {
  s = String(s ?? ''); let n = 0;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c < 0x80) n += 1; else if (c < 0x800) n += 2; else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } else n += 3; }
  return n;
}
