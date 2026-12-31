// 🧪 v228.193 유진 1,500가지 시험 — 📐 카드 칸 (서버 → 폰 · 순수 · 다른 파일을 안 씀: techlanes.js 가 써서 돌려 부르기 없게)
export const CB_MODES = Object.freeze(['auto', 'shadow', 'off']);
const fin = Number.isFinite, nn = v => (v == null || v === '' || !fin(+v) ? null : +v), nz = v => Math.max(0, Math.round(nn(v) || 0));
const txt = s => String(s ?? '').replace(/[<>&"'\n\r]/g, '').slice(0, 24);
export function cboIn(x) {
  if (!x || typeof x !== 'object') return null;
  const L = Array.isArray(x.l) ? x.l.filter(Array.isArray).slice(0, 18).map(a => [txt(a[0]), nz(a[1]), nn(a[2]), nn(a[3])]) : [];
  return { md: CB_MODES.includes(x.md) ? x.md : 'auto', sv: x.sv ? 1 : 0, rd: nz(x.rd), at: nz(x.at), run: nz(x.run), nt: nz(x.nt), nc: nz(x.nc), f: nz(x.f), b: nz(x.b), c: nz(x.c), cn: nz(x.cn), l: L, e: txt(x.e) };
}
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`);
export function cboLine(v) {
  if (!v) return '';
  const H = '🧪 1,500가지 시험';
  if (v.md === 'off') return `${H}: 끔 (예전 규칙 그대로)`;
  const rd = v.run ? `과거 봉 받는 중 ${v.run}%` : v.rd ? `${v.rd}번 돌림 · 지난번 기술 ${v.nt}개 × ${v.nc.toLocaleString('ko-KR')}가지 → 앞기간 통과 ${v.f} → 뒷기간 통과 ${v.b}` : v.sv ? '첫 시험 기다리는 중 (일주일에 한 번)' : '서버에서만 돌아요 (데이터 아낌)';
  const sh = v.c ? ` · 모의 비교 ${v.c}개 (가장 많은 것 ${v.cn}/30)` : '';
  const lv = v.l.length ? ` · 🟢 실전 ${v.l.map(a => `${a[0]} ×${a[1] === 1 ? '1' : '0.5'} (${a[2] || 0}번 ${sg(a[3])}%)`).join(', ')}` : '';
  return `${H}${v.md === 'shadow' ? ' (기록만)' : ''}: ${rd}${sh}${lv}${v.e ? ` · ${v.e}` : ''}`;
}
