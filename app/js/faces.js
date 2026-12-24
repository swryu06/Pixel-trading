// 🧑 v221 직원 카드 얼굴: 3D 사무실 캐릭터(office3d person)를 머리·어깨만 찍어 둔 사진을 카드에 씀
//  메모리 + 폰 저장소('pt-face3d' · 백업에 안 들어감) · 버전(모델 지문)이 바뀌면 버리고 다시 찍음
//  3D 를 못 켜는 폰(WebGL 없음·소프트웨어)이나 ⚙ 3D 사무실 끔이면 예전 픽셀 얼굴 그대로
export const FACE_KEY = 'pt-face3d';
const okUrl = u => typeof u === 'string' && /^data:image\/(jpeg|png);base64,/.test(u) && u.length < 60000;

export function loadFaces(ver, ls = globalThis.localStorage) {
  try {
    const o = JSON.parse(ls?.getItem(FACE_KEY) || 'null');
    if (!o || o.v !== ver || !o.f || typeof o.f !== 'object') return {};
    return Object.fromEntries(Object.entries(o.f).filter(([, u]) => okUrl(u)));
  } catch { return {}; }
}
export function saveFaces(ver, faces, ls = globalThis.localStorage) {
  try { ls?.setItem(FACE_KEY, JSON.stringify({ v: ver, f: Object.fromEntries(Object.entries(faces || {}).filter(([, u]) => okUrl(u))) })); return true; } catch { return false; } // 자리 없으면 메모리만
}
// 얼굴을 써도 되나: ⚙ 3D 사무실 켬 + WebGL2 + (소프트웨어 렌더러면 시험용 force 만)
export const wantFaces = ({ on = true, ok = false, soft = false, force = false } = {}) => on !== false && !!ok && (!soft || !!force);
export const missingFaces = (keys, faces) => keys.filter(k => !okUrl(faces?.[k]));
// 카드 한 장에 얼굴 붙이기/떼기 (img.face ↔ 픽셀 canvas)
export function paintFace(card, url) {
  const img = card?.querySelector?.('img.face'), cv = card?.querySelector?.('canvas');
  if (!img) return false;
  const u = url && okUrl(url) ? url : '';
  if ((card.dataset.face || '') === (u ? u.length + u.slice(-24) : '')) return !!u;
  card.dataset.face = u ? u.length + u.slice(-24) : '';
  if (u) { img.src = u; img.hidden = false; if (cv) cv.hidden = true; } else { img.removeAttribute('src'); img.hidden = true; if (cv) cv.hidden = false; }
  return !!u;
}
