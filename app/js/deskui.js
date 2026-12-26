// 🎯 v212 전담 데스크 화면 (유진 직원 카드 · 📋 전담 일지) · 그리기만 (요청 0 · AI 0원)
import { DK, dsLoad, dkLoad, coinProof, coinRest, deskModeOf, deskMaxOf, liveCount, deskSizeK, deskWhy, FU_ST, FU_KO, deskEntryOf, entStats } from './desk.js';
import { SU_KO } from './setups.js';
import { techPool, techEv, bestTech, dnChip } from './desktechx.js'; // 🎯 v212 유진 기술 · 🔍 다인 감사 그림자
import { flowChip, leadChip } from './deskplus.js'; // 🌒⚡ v213 유진 강화 (🔥 급등은 v219부터 하준 hunt.js)
import { leadOn } from './leadlane.js';
import { studyCardHtml } from './deskstudy2.js'; // 🎓 v215 유진 공부 성적표
import { looseCardHtml } from './deskloose.js'; // 🎯 v226.31 완화 매수 (원래 vs 완화)
import { deepCardHtml } from './deskdeep.js';
import { i4Chip, ind4ModeOf } from './ind4.js'; // 📊 v228.70 새 지표 4개
import { BT, btCtx, deskBtOf, deskReOf, RE } from './deskre.js'; // ↩📚 v228.38 // 🔬📓🗺 v218 유진 개인 트레이더

const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const nm = m => String(m || '').replace(/^KRW-/, '');
const pc = v => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%` : '—');
const id0 = s => String(s ?? '');

// 코인 한 줄 상태: 😴 쉼 · 🟢 실전 · 그림자 n/30
export function coinStateOf(m, { cfg = {}, v = dkLoad(), trades = [], now = Date.now(), ds = null } = {}) {
  const r = coinRest(trades, m, now, cfg.mode);
  if (r) return { k: 'rest', t: `😴 쉼 (${r.why})` };
  const d0 = ds || dsLoad(), p = coinProof(v.rows, m, null, d0.since?.[m] || 0, btCtx({ cfg, ds: d0, m, now, trades })); // 🔧 v212 검사: 들어온 뒤 줄로만 · 📚 v228.38 봉 증명 (절반 무게)
  // 🔧 v212 대표님: 바로 실전 · 첫 20번 절반 → 성적 좋으면 ×1 · 확실히 손해면 뺌
  if (p.live && deskModeOf(cfg) === 'auto') { const n = liveCount(trades, m, cfg.mode), k = deskSizeK(trades, m, cfg.mode); return { k: 'live', t: `${n < DK.halfN ? `🟢 실전 · 절반 ${n}/${DK.halfN}` : `🟢 실전 · ×${k}`}${p.bt ? ` · bt ${p.nb}` : ''}` }; }
  if (p.live) return { k: 'proven', t: '🟢 (⚙ 그림자만)' };
  return { k: 'shadow', t: `⛔ 뺌 · ${p.why}` };
}
// 🟢 v224 작동 불빛 줄 (light = engine.deskLightNow())
export function deskLightHtml(light, esc = id0) {
  if (!light?.t) return '';
  return `<p class="dklight dk-${esc(light.k)}"><b>${esc(light.t)}</b></p>`;
}
// 🟢 v224 왜 아직 안 샀나 (오늘 · 셈만 · 매매 그대로)
export function deskWhyHtml({ ds = dsLoad(), names = {}, esc = id0, now = Date.now(), light = null } = {}) {
  const w = deskWhy(ds, now), n = w.n, coins = (ds.coins || []).length;
  const line = [`감시 코인 ${coins}`, ...FU_ST.map(k => `${FU_KO[k]} ${n[k]}`)].join(' · ');
  const top = w.top.length ? w.top.map(([k, c], i) => `${i + 1}. ${esc(k)} ${c}번`).join(' · ') : '아직 없음';
  const last = w.last ? `${esc(names[w.last.m] || nm(w.last.m) || '—')} · ${esc(w.last.why)} · ${esc(w.last.ago)}` : '아직 없음';
  const plain = light && light.k !== 'g' ? `<p class="note">${/보기만 창/.test(light.t) ? '🪟 이 창은 보기만 · 매매는 다른 창' : `⚠ 지금은 실전으로 못 삼: ${esc(String(light.t).replace(/^\S+\s/, ''))}`}</p>` : ''; // 🔧 v224 검사
  const none = !n.sig ? `<p class="note">오늘 아직 신호가 없어요 (자리·눌림 + 체결·호가 + 추세 + BTC 괜찮음이 같이 켜져야 신호)</p>` : '';
  return `<h4>🤔 왜 아직 안 샀나 (오늘)</h4><p class="note">${esc(line)}</p>${plain}${none}`
    + `<p class="note">막힌 이유 위 3개: ${top}</p><p class="note">마지막 신호: ${w.sigAt ? esc(w.sigAgo) : '아직 없음'} · 마지막 거절: ${last}</p>`
    + '<p class="note">(코인마다 5분에 한 번 셈 · 기록만)</p>';
}
// 유진 직원 카드
export function deskCardHtml({ cfg = {}, ds = dsLoad(), v = dkLoad(), trades = [], names = {}, esc = id0, now = Date.now(), light = null, cap = null } = {}) {
  const md = deskModeOf(cfg), mx0 = deskMaxOf(cfg), mx = cap > 0 ? Math.min(cap, mx0) : mx0, day = kstDay(now), pins = new Set(ds.pins || []), tr = trades.filter(t => t.via === 'desk' && !t.hot && t.mode === cfg.mode && !t.gone); // 📦 mx: 자리 쉼이면 지금 상한 (5)
  const today = tr.filter(t => kstDay(Date.parse(t.at)) === day), d = ds.days?.[day] || {};
  const head = deskLightHtml(light, esc) + deskWhyHtml({ ds, names, esc, now, light }) + `<p class="note">${md === 'off' ? '⚙ 꺼짐 (전담 데스크 쉼)' : md === 'shadow' ? '⚙ 그림자만 (실제로 안 삼)' : `✓ 켬 · 동시 보유 ${mx}개까지${mx < mx0 ? ' (📦 6번째↑ 자리 손해 → 3일 5개)' : ''} · 실전 첫 ${DK.halfN}번은 크기 ×${DK.half}`} · 코드 · AI 0원</p>`
    + `<p class="note">오늘: 합의 신호 ${d.sig || 0} · 그림자 ${d.sh || 0} · 실전 ${today.length}번${today.length ? ` · 승 ${today.filter(t => t.pnl > 0).length} · ${pc(today.reduce((a, t) => a + (t.pct || 0), 0))} · ${Math.round(today.reduce((a, t) => a + (t.pnl || 0), 0)).toLocaleString()}원` : ''}</p>`;
  const pool = techPool(ds.tech || {}), trows = v.trows || [];
  const fl = flowChip(trows); // 🌒 v213 후보 30개까지 같이 모음 · 데스크 코인 줄 수 · 데스크만 평균
  let lc = ''; try { lc = leadChip(null, leadOn(cfg)); } catch { lc = ''; }
  const head2 = `<p class="note">${esc(dnChip(ds.dn || {}))}</p><p class="note">🌒 체결·호가 기술 (후보 ${(ds.pool || []).length || '—'}개까지 같이 · 증명 전엔 그림자만 · 후보는 안 삼): ${esc(fl)}</p>${lc ? `<p class="note">${esc(lc)}${d.lead ? ` · 오늘 데스크 코인 선행 ${d.lead}번` : ''}</p>` : ''}`;
  const es = entStats(trades, cfg.mode), miss = d.miss || 0; // 🎯 v225 산 방식별 성적
  const ent = `<p class="note">🎯 매수 방식: ${deskEntryOf(cfg) === 'maker' ? '예전 (지정가 20초만)' : '단계별 (지정가 → 재호가 → 조건 맞으면 시장가)'}${miss ? ` · 오늘 안 사진 신호 ${miss}번` : ''}</p><table class="sb dk-ent"><tr><th>산 방식</th><th>횟수</th><th>승률</th><th>합계</th></tr>${es.map(e => `<tr><td>${esc(e.ko)}</td><td>${e.n}</td><td>${e.win == null ? '—' : `${Math.round(e.win * 100)}%`}</td><td>${e.n ? pc(e.sum) : '—'}</td></tr>`).join('')}</table>`;
  const rb = `<p class="note">↩ 눌림 재진입: ${deskReOf(cfg) === 'off' ? '⚙ 끔' : `켬 (값이 올라 놓친 신호 ${RE.ms / 60e3}분 · 한 번)`}${d.remiss || d.rebuy ? ` · 오늘 놓침 ${d.remiss || 0} · 다시 산 ${d.rebuy || 0}` : ''} · 📚 bt 봉 증명: ${deskBtOf(cfg) === 'off' ? '⚙ 끔' : ds.btOff && now < (+ds.btOff.until || 0) ? `⛔ ${kstDay(ds.btOff.until).slice(5)} 까지 끔 (최근 ${BT.n}번 ${Math.round(ds.btOff.sum || 0).toLocaleString()}원)` : `켬 (90일 봉 ×${BT.w} · 기준의 절반까지 · 코인 ${Object.keys(ds.bt || {}).filter(k => ds.coins.includes(k)).length}개 셈)`}</p>`; // ↩📚 v228.38
  let lz = ''; try { lz = looseCardHtml({ cfg, ds, v, trades, now, esc }); } catch { lz = ''; } // 🎯 v226.31
  let i4c = ''; try { const d4 = d.i4 || {}; i4c = `<p class="note">📊 새 지표 4개 (그림자 → 40줄↑ 증명된 것만 가족 표): ${ind4ModeOf(cfg) === 'off' ? '⚙ 끔' : esc(i4Chip(v.i4rows || []))}${Object.keys(d4).length ? ` · 오늘 신호 ${esc(Object.entries(d4).map(([k, n]) => `${k} ${n}`).join(' · '))}` : ''}</p>`; } catch { i4c = ''; } // 📊 v228.70
  const hotNote = ent + rb + lz + i4c + '<p class="note">🔥 급등 코인은 v219부터 하준 담당 (🔥 급등 사냥 · 데스크는 정규 코인만)</p>';
  let stu = ''; try { stu = studyCardHtml({ esc, now }); } catch { stu = ''; } // 🎓 v215
  if (!ds.coins.length) return head + head2 + hotNote + stu + `<p class="none">아직 고른 코인이 없어요. 근무를 시작하면 거래대금 상위 ${DK.pool}개 중 ${DK.n}개를 고릅니다.</p>`;
  const rows = ds.coins.map(m => {
    const s = coinStateOf(m, { cfg, v, trades, now, ds }), pf = ds.prof?.[m] || {}, b = (pf.best || [])[0], t = today.filter(x => x.market === m), bt = bestTech(techEv(ds.tech || {}, m, pool), 2);
    const sh = v.rows.filter(r => r.m === m && Number.isFinite(r.net) && r.ev !== 0 /* 🔧 v228.31 */), shM = sh.length ? sh.reduce((a, r) => a + r.net, 0) / sh.length : null;
    return `<tr><td>${pins.has(m) ? '📌 ' : ''}${esc(names[m] || nm(m))}</td><td>${esc(s.t)}</td><td>${t.length ? `${t.length}번 ${pc(t.reduce((a, x) => a + (x.pct || 0), 0))}` : '—'}</td><td>${sh.length ? `${sh.length}줄 ${pc(shM)}` : '—'}</td><td>${b ? esc(`${SU_KO[b.id] || b.id} ${pc(b.ev)}`) : '—'}</td><td>${bt.length ? esc(bt.map(x => `${x.emoji} ${x.ko} ${pc(x.s)}`).join(' · ')) : ds.tech?.[m] ? '기대 + 없음' : '시험 전'}</td><td>${Number.isFinite(pf.atrPct) ? `ATR ${pf.atrPct}% · 손절×${pf.sK} 목표×${pf.tK}${pf.rb === 'ok' ? ' 🧪✓' : ''}` : '성격 계산 전'}</td><td><button type="button" data-dkpin="${esc(m)}" data-on="${pins.has(m) ? 0 : 1}">${pins.has(m) ? '📌 풀기' : '📌 고정'}</button></td></tr>`;
  }).join('');
  let deep = ''; try { deep = deepCardHtml({ ds, names, esc, now, rows: v.rows }); } catch { deep = ''; } // 🔬📓🗺 v218
  return head + head2 + `<table class="sb"><tr><th>코인</th><th>상태</th><th>오늘</th><th>그림자</th><th>잘 맞는 자리</th><th>잘 맞는 기술</th><th>성격</th><th></th></tr>${rows}</table>` + hotNote
    + stu + `<p class="note">고르기: 거래대금 상위 ${DK.pool} · 호가 차이 ≤ ${DK.spMax}% · 우리 성적을 풀 평균 쪽으로 줄여 순위 (k=${DK.k}) · 지키던 코인은 도전 코인이 표준오차 1배 넘게 나을 때만 바뀜 · 한국 09시·6시간마다${ds.selAt ? ` · 마지막 ${new Date(ds.selAt + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')}` : ''}</p>` + deep;
}
// 📋 전담 일지 (기록 탭 · 최근 7일)
export function deskLogHtml({ cfg = {}, ds = dsLoad(), v = dkLoad(), trades = [], esc = id0, now = Date.now() } = {}) {
  const tr = trades.filter(t => t.via === 'desk' && t.mode === cfg.mode && !t.gone), out = [];
  for (let i = 0; i < 7; i++) {
    const day = kstDay(now - i * 86400e3), d = ds.days?.[day] || {}, t = tr.filter(x => kstDay(Date.parse(x.at)) === day), sh = v.rows.filter(r => kstDay(r.t) === day && Number.isFinite(r.net) && r.ev !== 0 /* 🔧 v228.31 */);
    if (!d.sig && !t.length && !sh.length) continue;
    const best = Object.entries(t.reduce((a, x) => { a[x.market] = (a[x.market] || 0) + (x.pct || 0); return a; }, {})).sort((a, b) => b[1] - a[1])[0];
    out.push(`<tr><td>${day.slice(5)}</td><td>${d.sig || 0}</td><td>${sh.length ? `${sh.length}줄 ${pc(sh.reduce((a, r) => a + r.net, 0) / sh.length)}` : '—'}</td><td>${t.length ? `${t.length}번 · 승 ${t.filter(x => x.pnl > 0).length} · ${pc(t.reduce((a, x) => a + (x.pct || 0), 0))}` : '—'}</td><td>${t.length ? `${Math.round(t.reduce((a, x) => a + (x.pnl || 0), 0)).toLocaleString()}원` : '—'}</td><td>${best ? esc(`${nm(best[0])} ${pc(best[1])}`) : '—'}</td></tr>`);
  }
  const ch = (ds.hist || []).slice(-3).reverse().map(h => `${new Date(h.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')} ${h.in?.length ? `+${h.in.map(nm).join('·')}` : ''}${h.out?.length ? ` −${h.out.map(nm).join('·')}` : ''}`).join(' / ');
  return (out.length ? `<table class="sb"><tr><th>날짜</th><th>신호</th><th>그림자</th><th>실전</th><th>손익</th><th>잘한 코인</th></tr>${out.join('')}</table>` : '<p class="empty">아직 전담 일지가 없어요. 신호가 나면 날마다 적어요.</p>')
    + `<p class="note">지금 코인: ${esc(ds.coins.map(nm).join('·') || '—')}${ch ? ` · 바뀐 기록: ${esc(ch)}` : ''}</p>`;
}
