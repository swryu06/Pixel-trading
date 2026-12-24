// 🧾 v226.11 매매·회의 짧은 번호 (T-123 · M-45)
//  · 보유(=거래)와 회의마다 한 번 붙이면 안 바뀜 · 번호는 늘기만 함 (지워진 번호도 다시 안 씀)
//  · 마지막 번호는 폰 저장소 'idSeq' { t, m } (백업에 들어감 · 불러올 때 더 큰 값을 남김)
//  · 켤 때 한 번: 기록 안 가장 큰 번호보다 작게 세지 않음 (백업 되돌림 · 저장소 옮김 뒤에도 겹치지 않게)
//  · 예전 기록(번호 없음)은 켤 때 한 번 오래된 것부터 번호만 붙임 (다른 칸·순서는 그대로)
//  · 🪟 보기만 창은 번호를 새로 안 만듦 (주인 창이 만듦)
import * as S from './store.js';

export const SEQ_KEY = 'idSeq';
export const SID = Object.freeze({ t: 'T', m: 'M' });
const KINDS = ['t', 'm'];
const num = v => (Number.isInteger(+v) && +v > 0 ? +v : 0);
// 🔧 v226.11 검사: 번호는 기기마다 따로 셈 → ☁️ 서버에서 도는 앱은 앞에 '☁' (폰 T-12 와 서버 ☁T-12 가 헷갈리지 않게)
let PFX = '';
export function sidPfx(p) { PFX = p ? '☁' : ''; return PFX; }
export const SRV_PFX = '☁';
export const tTag = no => (num(no) ? `${PFX}T-${num(no)}` : '');
export const mTag = no => (num(no) ? `${PFX}M-${num(no)}` : '');
export const tagOf = (x, kind = 't') => (kind === 'm' ? mTag(x?.no) : tTag(x?.no));
// 글 뒤에 붙일 짧은 꼬리 (' T-12' · 없으면 '')
export const tSuf = x => (tTag(x?.no) ? ' ' + tTag(x.no) : '');
// 화면용 작은 칩 (esc 는 부르는 쪽 것을 넘김)
export const sidHtml = (tag, esc = s => s) => (tag ? ` <small class="sid">${esc(tag)}</small>` : '');
export const maxNo = list => (Array.isArray(list) ? list.reduce((a, x) => Math.max(a, num(x?.no)), 0) : 0);
// 'T-12' · 't12' · 'M 5' · '12' · '☁T-12' → { kind, no } (못 읽으면 null)
export function parseSid(q) {
  const m = String(q ?? '').trim().replace(/^☁\s*/, '').match(/^([TtMm])?\s*-?\s*(\d{1,9})$/);
  if (!m) return null;
  return { kind: m[1] ? m[1].toLowerCase() : '', no: +m[2] };
}

const seqOf = v => ({ t: num(v?.t), m: num(v?.m) });
// 두 번호 기록 합치기 (각각 큰 값) · 백업 불러오기에서 씀
export const seqMerge = (a, b) => ({ t: Math.max(seqOf(a).t, seqOf(b).t), m: Math.max(seqOf(a).m, seqOf(b).m) });

// 저장소 (시험에서 바꿔 끼움)
let D0 = { load: k => S.load(k, null), save: (k, v) => S.save(k, v), ro: () => S.roWatch() };
let D = { ...D0 };
const floor = { t: 0, m: 0 };
export function sidDeps(o) { D = { ...D, ...o }; }
export function sidReset() { D = { ...D0 }; floor.t = 0; floor.m = 0; }
export const sidSeq = () => seqOf(D.load(SEQ_KEY));

// 새 번호 하나 (보기만 창이면 0 = 안 붙임)
export function nextNo(kind) {
  if (!KINDS.includes(kind)) return 0;
  try { if (D.ro()) return 0; } catch { return 0; }
  const s = sidSeq(), n = Math.max(s[kind], floor[kind]) + 1;
  s[kind] = n; floor[kind] = n;
  D.save(SEQ_KEY, s);
  return n;
}
// 번호 없으면 붙이고 번호를 돌려줌 (이미 있으면 그대로)
export function ensureNo(x, kind = 't') {
  if (!x || typeof x !== 'object') return 0;
  if (num(x.no)) return x.no;
  const n = nextNo(kind);
  if (n) x.no = n;
  return n;
}

// 켤 때 한 번: 기록 속 가장 큰 번호를 바닥으로 · 번호 없는 예전 기록에 오래된 것부터 번호 (붙인 개수를 돌려줌)
//  trades · meetings 는 오래된 것이 앞 (저장 순서 그대로) · positions 는 열린 보유 (거래 뒤에)
export function sidInit({ trades = [], positions = [], meetings = [] } = {}) {
  floor.t = Math.max(floor.t, maxNo(trades), maxNo(positions));
  floor.m = Math.max(floor.m, maxNo(meetings));
  let ro = false; try { ro = !!D.ro(); } catch { ro = true; }
  if (ro) return { t: 0, m: 0 };
  const out = { t: 0, m: 0 };
  for (const x of [...(Array.isArray(trades) ? trades : []), ...(Array.isArray(positions) ? positions : [])]) if (x && typeof x === 'object' && !num(x.no) && ensureNo(x, 't')) out.t++;
  for (const x of Array.isArray(meetings) ? meetings : []) if (x && typeof x === 'object' && !num(x.no) && ensureNo(x, 'm')) out.m++;
  // 번호가 더 컸던 기록(다른 폰 백업 등)이 있으면 저장된 번호도 끌어올림
  const s = sidSeq();
  if (s.t < floor.t || s.m < floor.m) D.save(SEQ_KEY, seqMerge(s, floor));
  return out;
}

// 🔎 번호로 찾기 (기록 탭)
export function sidFind(q, { trades = [], positions = [], meetings = [] } = {}) {
  const p = parseSid(q); if (!p) return null;
  const of = (list, kind, extra = {}) => (p.kind && p.kind !== kind ? [] : (Array.isArray(list) ? list : []).filter(x => num(x?.no) === p.no).map(x => ({ kind, x, ...extra })));
  return [...of(positions, 't', { open: true }), ...of(trades, 't'), ...of(meetings, 'm')];
}
