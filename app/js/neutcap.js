// 🛡 v228.216 서진 기각 권한 제한 + 압도적 신호 빠른 길 (대표님 확정 규칙 · 코드 · AI 0원)
//  서진(리스크 위원회 결론)의 기각은 코드로 확인된 치명적 결함이 있을 때만 인정: ① 큰 악재 ② 얇은 호가 ③ 목표가를 막는 매도벽
//   · 없으면 기각 대신 '주의(금액 축소)' → 크기 ×0.5 까지 (서진이 더 작게 적었으면 그 크기 · 바닥 ×0.25) 로 승우에게 (마지막 결정은 승우)
//   · 합의 점수 +4.0↑ (v228.217 · 예전 5.0) · 찬성 5명↑ 이면 ⚡ 빠른 길: 크기 ×0.5
//  그대로 막음: 🧱 코드 바닥(손익 비율 · 코드 점검 둘 이상 반대) · 서진이 두 번 다 답을 못 함(시간 초과·오류) · AI 없이 코드 계산으로 반대(손익 비율·비슷한 장면 마이너스) · 손실 한도·비상 정지·보유 수·주문 크기 한도(엔진)
//  '막지 않음' 뉴스 경고는 서진 자료에서 빼고, 기각 이유로도 안 씀
//  ⚙ neutCap 'on'(기본) | 'off' 예전처럼
export const NC = Object.freeze({ size: 0.5, min: 0.5 /* 🚀 v228.219 늘 ×0.5 (예전 0.25) */, score: 4, buy: 5, wallK: 5, wallMin: 5e6 });
const fin = Number.isFinite, r2 = v => Math.round(v * 100) / 100;
export const ncMode = cfg => (cfg?.neutCap === 'off' ? 'off' : 'on');

// 매도호가 큰 벽 (순수): 매도호가 가운데값 × 5↑ · 500만 원↑ → 가까운 것부터 3개 [{ p, k(원) }] (회의 자료 만들 때 받은 호가 그대로 · 요청 0)
export function askWalls(ob) {
  const a = (Array.isArray(ob?.orderbook_units) ? ob.orderbook_units : []).map(u => ({ p: +u?.ask_price, k: Math.round((+u?.ask_price || 0) * (+u?.ask_size || 0)) })).filter(x => x.p > 0 && x.k > 0);
  if (a.length < 5) return [];
  const s = a.map(x => x.k).sort((x, y) => x - y), thr = Math.max(NC.wallMin, NC.wallK * s[s.length >> 1]);
  return a.filter(x => x.k >= thr).sort((x, y) => x.p - y.p).slice(0, 3);
}
// 지금 값과 목표 사이에서 목표를 막는 벽 (5분 평균 거래대금보다 큰 벽만 · 그보다 작으면 금방 먹힘)
export function wallOn(pick, target) {
  const px = +pick?.ticker?.price, v5 = +pick?.ticker?.value24hKRW / 288;
  if (!(px > 0) || !(+target > px)) return null;
  return (Array.isArray(pick?.aw) ? pick.aw : []).find(w => w && w.p > px && w.p <= +target && !(v5 > 0 && w.k < v5)) || null;
}
// 코드로 확인된 치명적 결함 → 글 | '' · code: 코드가 건 위험 코드들 (민호 점검표 onCodes)
export function ncFatal({ hv = '', code = [], pick = null, target = null } = {}) {
  const o = [];
  if (hv) o.push(`큰 악재${typeof hv === 'string' ? ` (${hv.slice(0, 40)})` : ''}`);
  if (Array.isArray(code) && code.includes('thin_book')) o.push(`얇은 호가${fin(+pick?.book?.spreadPct) ? ` (호가 차이 ${pick.book.spreadPct}%)` : ''}`);
  const w = wallOn(pick, target); if (w) o.push(`목표 앞 매도벽 (${w.p.toLocaleString('ko-KR', { maximumFractionDigits: 8 })}원에 ${Math.round(w.k / 1e4).toLocaleString('ko-KR')}만 원)`);
  return o.join(' · ');
}
export const ncFast = (score, buy) => fin(score) && Math.round(score * 100) / 100 >= NC.score && fin(+buy) && +buy >= NC.buy;

// 위원회 결론이 서진 기각일 때만: 결함 있음 → { fatal } (그대로 기각) · 없음 → hk·서진 의견을 주의로 고치고 { size, fast }
//  noNews: 큰 악재를 코드로 다시 못 보는 자리(대기 작전 결재) → 뉴스·공지 이유 기각은 그대로 둠
export function ncApply(cfg, views, { score = null, buy = null, hv = '', pick = null, plan = null, noNews = false, ko = null } = {}) {
  try {
    const hk = views?.hk, n = views?.NEUT;
    if (ncMode(cfg) === 'off' || !hk || hk.verdict !== 'reject' || hk.floor || !n?.haiku) return null; // AI 판단 기각만 (코드 계산 반대·답 못 함은 그대로 막음)
    const codes = Array.isArray(n.risk_codes) ? n.risk_codes : [];
    const fatal = ncFatal({ hv, code: views.CONS?.onCodes, pick, target: (hk.plan || plan)?.target_price }) || (noNews && (codes.includes('notice') || views.CONS?.haiku?.hard === 'news') ? '뉴스·공지' : '');
    if (fatal) { hk.fatal = fatal; return { fatal }; }
    const fast = ncFast(score, buy), own = +n.haiku?.size, size = fast ? NC.size : r2(Math.max(NC.min, Math.min(NC.size, own > 0 ? own : NC.size)));
    const why = (typeof ko === 'function' && codes.length ? ko(codes) : '') || '';
    Object.assign(hk, { verdict: 'modify', size, rejects: (hk.rejects || []).filter(k => k !== 'NEUT'), changed: [...(hk.changed || []), '서진 주의 → 크기 줄임'], cau: fast ? 2 : 1 });
    views.NEUT = { ...n, approve: true, risk_codes: [], view: `⚠ 주의(금액 축소 권고)${why ? ` ${why}` : ''}: ${n.view || ''}`, size_multiplier: Math.min(size, +n.size_multiplier > 0 ? +n.size_multiplier : 1), ...(n.haiku ? { haiku: { ...n.haiku, verdict: 'modify', size } } : {}), cau: 1 };
    return { size, fast, why };
  } catch { return null; }
}
export const ncSay = (nm, r, score, buy) => (r.fast ? `${nm}: ⚡ 압도적 신호(${score > 0 ? '+' : ''}${score}점 · 찬성 ${buy}명)라 서진 반대${r.why ? `(${r.why})` : ''}는 주의로만 → 크기 ×${r.size} 까지로 승우에게 넘깁니다` : `${nm}: ⚠ 서진 반대${r.why ? `(${r.why})` : ''}지만 코드로 확인된 큰 결함이 없어 주의로만 → 크기 ×${r.size} 까지로 승우에게 넘깁니다`);

// 막힌 진짜 이유 한 줄 (기록·카드용) · 바닥이면 코드 점검표, 기각이면 서진
export function ncWhy(views, ko = null) {
  try {
    const hk = views?.hk; if (!hk) return '';
    const NM = { AGGR: '태오', NEUT: '서진', CONS: '민호' }, K = cs => (typeof ko === 'function' && Array.isArray(cs) && cs.length ? ko(cs) : ''), cut = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 70);
    if (hk.floor) { const f = hk.codeFloor || {}; if (f.NEUT?.rrNo === 'hard') return cut(f.NEUT.view); return ['AGGR', 'NEUT', 'CONS'].filter(k => f[k]?.approve === false).map(k => `${NM[k]} ${K(f[k].risk_codes) || cut(f[k].view)}`).join(' / ').slice(0, 110); }
    const n = views.NEUT; if (['timeout', 'error'].includes(n?.fb)) return `서진이 답을 못 함 (${n.fb === 'timeout' ? '시간 초과' : 'AI 오류'})`;
    return [hk.fatal ? `확인된 결함: ${hk.fatal}` : '', [K(n?.risk_codes), cut(n?.view)].filter(Boolean).join(' — ')].filter(Boolean).join(' · ');
  } catch { return ''; }
}
// 서진 자료에서 '막지 않음' 뉴스 경고 줄 빼기 + 지시문 (코드 규칙과 같은 말)
export const ncStrip = t => String(t || '').split('\n').filter(l => !/^⚠ 뉴스 경고 \(막지 않음\)/.test(l)).join('\n');
export const NC_RULE = " 기각(reject)은 코드로 확인된 치명적 결함(큰 악재 · 얇은 호가 · 목표가를 막는 매도벽)이 [코드로 확인된 결함]에 적혀 있을 때만 쓰세요. '없음'이면 우려는 modify 로 적고 size 를 줄이세요 (reject 를 적어도 코드가 주의로 바꿉니다). '막지 않음' 뉴스 경고나 시장 전체 뉴스는 기각 이유로 쓰지 마세요.";
