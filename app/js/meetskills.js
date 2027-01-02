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

// 🛡 v228.281 주문 안전검사 (직원 투표와 따로): 큰 악재 · 추격 · 손익비 · 매도벽 · 매수 잔량 · 그새 오른 값 → 걸린 첫 이유 { code, why } | null
//  자료가 없으면(null · NaN · 무한대) 0 으로 안 치고 MISSING 으로 막음
export const SAFE = Object.freeze({ cost: 0.18, rr: 1, wallNear: 0.5, wallX: 3, bidX: 2, slip: 0.3, spread: 0.25, freshMs: 15e3 });
export const rrOf = (sp, tp, cost = SAFE.cost) => (num(sp) && num(tp) && num(cost) && sp + cost > 0 ? r2((tp - cost) / (sp + cost)) : null);
export function safety_check({ bad = '', hot = '', sp = null, tp = null, cost = SAFE.cost, wall = null, bids = null, orderKRW = null, drift = null } = {}, C = SAFE) {
  const no = (code, why) => ({ code, why }); if (bad) return no('BAD_NEWS', String(bad)); if (hot) return no('CHASE', `이미 많이 오름 (${hot})`);
  const rr = rrOf(sp, tp, cost); if (rr == null || !(sp > 0) || !(tp > 0) || !num(bids)) return no('MISSING', '손절·목표나 호가를 못 읽음'); if (rr < C.rr) return no('STOP_RR', `비용 빼고 손익비 ${rr}배 (${C.rr}배 이상이어야 함)`);
  if (wall && num(wall.distPct) && num(wall.x) && wall.distPct <= C.wallNear && wall.x >= C.wallX) return no('WALL_NEAR', `+${wall.distPct}%에 평균 ${wall.x}배 매도벽`);
  if (num(orderKRW) && bids < orderKRW * C.bidX) return no('DEPTH_LOW', `위 3칸 매수 잔량 ${Math.round(bids / 1e4)}만 원뿐`);
  return num(drift) && drift > C.slip ? no('SLIPPAGE', `그새 +${r2(drift)}% 오름`) : null;
}
// ⏱ 사기 바로 앞에 새로 받은 호가: 15초 넘게 낡았거나, 그새 비싸졌거나, 호가 차이가 벌어졌으면 안 삼
//  ob: 빗썸 호가 원본 · t0: 물어본 시각 · now: 받은 시각 · px: 회의 때 값
export function fresh_quote_guard({ ob, t0, now = Date.now(), px } = {}, C = SAFE) {
  const u = ob?.orderbook_units?.[0], a = +u?.ask_price, b = +u?.bid_price, ts = +ob?.timestamp, age = Math.max(now - t0, ts > 0 ? now - ts : 0); if (!(a > 0) || !(b > 0)) return { code: 'MISSING', why: '새 호가를 못 읽음', age: null };
  if (!num(age) || age > C.freshMs) return { code: 'STALE_MARKET', why: `시세가 ${Math.round(age / 1e3)}초 늦음 (15초 안이어야 함)`, age };
  const sp = (a - b) / ((a + b) / 2) * 100, up = (a / px - 1) * 100 - sp; return sp > C.spread ? { code: 'SPREAD_WIDE', why: `호가 차이 ${r2(sp)}%`, age } : px > 0 && up > C.slip ? { code: 'SLIPPAGE', why: `그새 +${r2(up)}% 오름`, age } : { code: null, age };
}
// 예상 미끄러짐 bps: 이 금액을 지금 매도 호가로 다 사면 가운데 값보다 얼마나 비싼가 · 호가: [[값, 원]]
export function slip_bps(ob, krw) { const A = ob?.a, b0 = ob?.b?.[0]?.[0]; if (!A?.length || !(b0 > 0) || !(krw > 0)) return null; let left = krw, q = 0; for (const [p, v] of A) { const t = Math.min(left, v); q += t / p; left -= t; if (left <= 0) break; } if (left > 0 || !(q > 0)) return null; const mid = (A[0][0] + b0) / 2; return Math.round((krw / q / mid - 1) * 1e5) / 10; }
