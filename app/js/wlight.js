// 📡 v226.30 지훈 작동 불빛 (보기만 · 요청 0 · 매매 그대로)
//  🟢 근무 중 + 보유 1개 이상 + 보유 코인 가격이 모두 신선(30초 안) · 🟡 근무 중 + 보유 0개
//  🔴 근무 전 · 보유 중인데 가격이 30초 넘게 안 들어옴 (감시 끊김 = 안전 신호)
//  화면을 다시 켠 직후·근무를 막 켠 직후·꺼진 동안 따라잡는 중(gapBusy)엔 10초 동안 빨강 대신 🟡 (가짜 빨강 방지)
//  🔧 v226.30 고침 1: 보기만 창(다른 창이 매매 중)은 이 창이 가격을 안 받으니 🟡 보기만 (가짜 빨강 없음)
export const WL = Object.freeze({ staleMs: 30e3, graceMs: 10e3, gapMs: 10e3 });

const ageKo = ms => (ms >= 120e3 ? `${Math.round(ms / 60e3)}분째` : `${Math.round(ms / 1e3)}초째`);

// s = { now, running, ro, grace, why, pos: [{ m, name, at }] } → { k: 'g'|'y'|'r', t }
export function watchLight(s = {}) {
  const now = s.now ?? Date.now();
  if (!s.running) return { k: 'r', t: '🔴 지훈: 근무 전' };
  if (s.ro) return { k: 'y', t: '🟡 지훈: 보기만 창 (다른 창이 감시 중)' };
  const ps = s.pos || [], n = ps.length;
  if (!n) return { k: 'y', t: '🟡 지훈: 보유 코인 없음' };
  const old = ps.map(p => ({ ...p, age: p.at > 0 ? now - p.at : Infinity })).filter(p => p.age > WL.staleMs).sort((a, b) => b.age - a.age);
  if (!old.length) return { k: 'g', t: `🟢 지훈: 보유 ${n}개 감시 중` };
  if (s.grace) return { k: 'y', t: `🟡 지훈: 보유 ${n}개 가격 따라잡는 중${s.why ? ` (${s.why})` : ''}` };
  const w = old[0], more = old.length > 1 ? ` (외 ${old.length - 1}개)` : '';
  return { k: 'r', t: `🔴 지훈: ${w.name} ${Number.isFinite(w.age) ? `가격 ${ageKo(w.age)} 안 들어옴` : '가격이 아직 안 들어옴'}${more}` };
}

export const methods = {
  // 그리기 틱(1초)마다 · 보유 코인 가격 시각(pxAt · 실시간 체결)만 봄
  watchLightNow(now = Date.now()) {
    const running = !!this.timer, last = this.wlSeen || 0;
    this.wlSeen = now;
    if (running && (!this.wlRun || (last && now - last > WL.gapMs))) { this.wlFrom = now; this.wlWhy = this.wlRun ? '화면 다시 켬' : '근무 막 켬'; } // 막 켬 · 그리기가 10초 넘게 멈췄음(화면 꺼짐)
    this.wlRun = running;
    let v;
    try {
      let ro = !!this.roOn; try { ro = this.deskRO ? this.deskRO() : ro; } catch { /* roOn 만 */ }
      const fromAt = this.wlFrom || 0, resAt = this.resumeAt || 0;
      const grace = !!this.gapBusy || now - Math.max(fromAt, resAt) < WL.graceMs;
      const why = this.gapBusy ? '꺼진 동안 점검 중' : resAt > fromAt ? '화면 다시 켬' : this.wlWhy || '';
      let rt = null; try { rt = this.rtLive?.() || null; } catch { rt = null; }
      const seen = new Set(), pos = [];
      for (const p of this.st?.positions || []) {
        const m = p.market; if (!m || seen.has(m)) continue; seen.add(m);
        let at = this.pxAt?.[m]?.at || 0;
        try { if (rt?.fresh?.(m)) at = now; } catch { /* 실시간 확인 못 하면 가격 시각만 */ }
        pos.push({ m, name: p.name || m.replace(/^KRW-/, ''), at });
      }
      v = watchLight({ now, running, ro, grace, why, pos });
    } catch (e) { v = { k: 'y', t: `🟡 지훈: 확인 못 함 · ${String(e?.message || e).slice(0, 40)}` }; }
    return v;
  },
};
