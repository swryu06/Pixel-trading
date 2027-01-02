// 🧰 v228.279 회의 스킬 6종 (순수 함수 · AI 0번 · 저장 안 함 · 다른 파일을 안 부름)
//  stale_snapshot_seal 낡은 시세 막기 · correlation_cluster_check 같이 움직이는 코인 막기 · gichan_rss_budgeter 기찬 AI 를 불러도 되나
//  debate_arbiter 토론 무효화·동률 판정 · order_feasibility_guard 이 금액으로 사고팔 수 있나 · audit_attribution 손익이 어디서 났나
const num = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100;
export const SK = Object.freeze({ ageMs: 90e3, aheadMs: 2e3, same: 2, minOrder: 5000, minBuy: 6000, slack: 5200, half: 6000, sellKeep: 0.998, lossTags: Object.freeze(['STOP_RR', 'SUPPORT_BROKEN', 'RECENT_LOSS']) });

// 시세를 본 시각(ts)이 지금 써도 되는가 → { ok, age, code }
export function stale_snapshot_seal({ ts, now = Date.now(), ageMs = SK.ageMs } = {}) { const t = +ts, age = t > 0 ? now - t : null, ok = age != null && age <= ageMs && age >= -SK.aheadMs; return { ok, age, code: ok ? null : 'STALE_SNAPSHOT' }; }

// 이미 1시간 흐름이 비슷한 코인을 2개 들고 있으면 3번째는 안 삼 (H: acesign.sameHeld 답 · 모르는 것은 안 막음)
export function correlation_cluster_check(H, max = SK.same) { const n = num(H?.n) ? H.n : 0, names = Array.isArray(H?.names) ? H.names : []; return { ok: n < max, n, names, code: n < max ? null : 'CLUSTER', why: n < max ? '' : `보유 ${names.slice(0, 2).join('·')}와 같이 움직임` }; }

// 기찬 AI 를 불러도 되나: 켜짐 + 애매·고충격 + 저장된 답 없음 + 이번 회의 몫이 남음 → { allow, why }
export function gichan_rss_budgeter({ enabled = false, kind = 'CLEAR', cached = false, used = 0, perCycle = 1 } = {}) {
  const why = !enabled ? 'AI_OFF' : kind !== 'AMBIGUOUS' && kind !== 'HIGH_IMPACT_CANDIDATE' ? 'CLEAR' : cached ? 'AI_CACHE' : used >= perCycle ? 'AI_BUDGET' : 'OK'; return { allow: why === 'OK', why };
}

// 토론 판정: 무효화 꼬리표 확정 + 동률 처리 (side 'B' 2:2 → HOLD · 'S' 2:2 → KEEP) · yes = 살만하다(유지) 수
export function debate_arbiter({ side = 'B', yes = 0, n = 4, facts = {} } = {}) {
  const tags = []; if (side === 'B') { if (facts.stop === false) tags.push('STOP_RR'); if (facts.invalid === false) tags.push('SUPPORT_BROKEN'); if (facts.recall === false) tags.push('RECENT_LOSS'); }
  const tie = yes * 2 === n; return { tags, tie, count: `${yes}:${n - yes}`, void: tags.length > 0, verdict: tie ? (side === 'B' ? 'HOLD' : 'KEEP') : null };
}

// 이 금액으로 사고, 손절선까지 내려가도 팔 수 있나 · 반만 팔 때는 팔 반·남을 반 둘 다 → { ok, code }
export function order_feasibility_guard({ side = 'B', krw = 0, stopPct = 0, stop = 0, px = 0, part = 1 } = {}) {
  if (side === 'B') { const ok = krw >= Math.max(SK.minBuy, SK.slack / (1 - stopPct / 100)); return { ok, code: ok ? null : 'MIN_ORDER' }; }
  if (part >= 1) return { ok: true, code: null }; // 전부 팔기는 늘 시도 (손절을 막지 않음)
  const a = krw * Math.min(part, 1 - part), ok = a >= SK.half && px > 0 && a * Math.min(1, (+stop || 0) / px) * SK.sellKeep >= SK.minOrder; return { ok, code: ok ? null : 'MIN_ORDER' };
}

// 손익이 어디서 났나: 신호 · 관리(파는 판단) · 실행(미끄러짐·수수료) 가운데 손익을 가장 크게 움직인 칸
export const CAUSE_KO = Object.freeze({ SIGNAL: '신호', MGMT: '파는 판단', EXEC: '미끄러짐·수수료' });
export function audit_attribution(e) {
  if (!num(e?.sig) || !num(e?.mgmt) || !num(e?.drag) || !num(e?.net)) return null; const L = [['SIGNAL', e.sig], ['MGMT', e.mgmt], ['EXEC', e.drag]], s = e.net < 0 ? -1 : 1;
  const [k, v] = L.reduce((a, x) => (x[1] * s > a[1] * s ? x : a)); return { cause: k, pct: r2(v), win: e.net > 0 };
}
