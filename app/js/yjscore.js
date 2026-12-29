// 🏫 v228.201 유진 새 기능 성적표 (보기만 · AI 0원 · 매매에 아무 영향 없음)
//  실전으로 산 기능 = 거래 일지의 꼬리표 (한 거래에 꼬리표가 여러 개면 여러 줄에 셈 → 줄끼리 더하면 안 됨)
//  연습 중인 기능 = 🧪 현황판(pbNow)의 상태·진행 + 저장된 연습 기록
//  서버 보기 폰: J.trades()·load() 가 서버 기록 (viewdata.js) → 서버 재설치 없음
import { load } from './store.js';
import { pbProg, PB_KO } from './proofboard.js';
import { FAM, TECH_BY, tkIdOf } from './techlanes.js';

const fin = Number.isFinite, arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const YSC = Object.freeze({ minN: 10, tOk: 2, keys: Object.freeze(['yjComboSt', 'tkTgSlSt', 'yjlLog']) });
const isYj = t => t?.via === 'desk' || !!tkIdOf(t?.via);
const opened = t => Date.parse(t.opened || '') || Date.parse(t.at || '') || 0;
const desk = t => t.via === 'desk', dk = t => obj(t.dk), ai = t => obj(t.ai);

// [id, 이름, 쉬운 설명, 이 거래가 그 기능인가, 현황판 id]
export const YSC_F = Object.freeze([
  ['dangol', '🎯 단골 10', '성적 좋은 코인 10개 우대', t => !!ai(t).dg, 'dangol'],
  ['fam', '🟢 신호 종류 증명', '증명된 신호면 새 코인도 삼', t => desk(t) && !!ai(t).fm, 'famFast'],
  ['xs', '📦 6번째 넘는 자리', '동시에 6개 넘게 들기', t => desk(t) && !!ai(t).xs, ''],
  ['sgF', '💪 강한 코인 완화', '비트코인만 약할 때도 삼', t => desk(t) && !!ai(t).sgF, 'deskStrong'],
  ['uplead', '👀 업비트 먼저', '업비트가 먼저 오르면 삼', t => desk(t) && ai(t).yk === 'uplead', ''],
  ['flow', '⚡ 체결 몰림', '사는 체결이 몰리면 삼', t => desk(t) && ai(t).yk === 'flow', ''],
  ['tl', '📐 추세선 돌파', '추세선을 넘으면 삼', t => desk(t) && ai(t).yk === 'tl', 'deskTl'],
  ['re', '↩ 눌림 재진입', '익절 뒤 눌리면 다시 삼', t => desk(t) && !!dk(t).re, ''],
  ['evx', '🔓 새 문턱', '비용을 한 번만 셈', t => desk(t) && !!dk(t).evx, ''],
  ['wide', '📏 넓은 손절', '많이 흔들리는 코인용', t => desk(t) && !!dk(t).wide, ''],
  ['trial', '🟡 시험 매수', '증명 전 코인을 반만', t => desk(t) && !!dk(t).trial, ''],
  ['loose', '🔸 완화 매수', '조건 하나 모자라도 반만', t => desk(t) && !!dk(t).loose, ''],
  ...Object.entries(FAM).map(([f, F]) => [`tk${f}`, `${F.ko} 기술`, '차트 기술로 삼', t => TECH_BY[tkIdOf(t.via)]?.fam === f, `tk${f}`]),
]);
// 연습·규칙 기능 (거래 줄로 못 재는 것 → 상태와 진행)
export const YSC_P = Object.freeze([
  ['yjCombo', '🧪 1,500가지 시험'], ['yjContra', '🎯 반박 점수'], ['yjLearn', '📚 손절 공부'], ['yjStop', '🛑 신호별 손절'], ['deskLock', '🔒 이익 잠금'],
  ['deskRg', '📉 상황별 신호'], ['tkMaker', '💱 지정가 먼저'], ['tkRR', '📐 목표 1.5배'], ['tkTgSl', '🎯 목표 ≥ 손절'], ['yjSeat', '👔 회의 자리'],
]);

export function yscStat(T) {
  const P = T.map(t => +t.pct), n = P.length; if (!n) return { n: 0, win: null, avg: null, sum: 0, t: null };
  const avg = P.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(P.reduce((a, b) => a + (b - avg) ** 2, 0) / (n - 1)) : 0;
  return { n, win: Math.round(P.filter(p => p > 0).length / n * 100), avg, sum: Math.round(T.reduce((a, t) => a + (+t.pnl || 0), 0)), t: sd > 0 ? avg / (sd / Math.sqrt(n)) : null };
}
// 판정: 10번 전엔 판단 안 함 · 우연으로 보기 어려울 때(|t| ≥ 2)만 잘함·못함
export function yscGrade(s) {
  if (s.n < YSC.minN) return ['⏳', '아직 적음'];
  if (s.t != null && s.t >= YSC.tOk) return ['👍', '잘함'];
  if (s.t != null && s.t <= -YSC.tOk) return ['👎', '못함'];
  return s.avg > 0 ? ['🙂', '조금 +'] : ['😕', '조금 −'];
}
export function yscPb(pb, id) { // 현황판에서 [상태 글자, 진행 줄]
  if (!pb || !id) return ['', null];
  const a = arr(pb.p).find(x => x[0] === id); if (a) return [a[1], a];
  return [Object.keys(obj(pb.s)).find(k => arr(pb.s[k]).includes(id)) || '', null];
}
export function yscView(cfg = {}, trades = [], pb = null, get = load) {
  const Y = arr(trades).filter(t => t && !t.gone && isYj(t) && t.pct != null && fin(+t.pct) && (t.mode || 'dry') === (cfg.mode || 'dry'));
  const rows = YSC_F.map(([id, ko, ez, is, pid]) => {
    const T = Y.filter(is), s = yscStat(T), t0 = T.length ? Math.min(...T.map(opened)) : 0;
    const o = T.length ? yscStat(Y.filter(t => !is(t) && opened(t) >= t0)) : null; // 이 기능이 시작된 뒤의 다른 유진 매매
    return { id, ko, ez, st: yscPb(pb, pid)[0], ...s, g: yscGrade(s), gap: o && o.n >= YSC.minN && s.n >= YSC.minN ? s.avg - o.avg : null };
  });
  const base = yscStat(Y.filter(t => !YSC_F.some(f => f[3](t))));
  const notes = {};
  const get0 = (k, d) => { try { return get(k, d); } catch { return d; } };
  { const c = obj(get0('yjComboSt', null)), L = Object.keys(obj(c.L)).length, C = Object.keys(obj(c.c)).length, lr = arr(c.lr).filter(r => fin(+r?.[4])).map(r => +r[4]);
    notes.yjCombo = [`시험 ${+c.rd || 0}번 돎`, C ? `모의 비교 ${C}개` : '', L ? `실전 ${L}개` : '', lr.length ? `실전 ${lr.length}번 평균 ${pc(lr.reduce((a, b) => a + b, 0) / lr.length)}` : ''].filter(Boolean).join(' · '); }
  { const T = Y.filter(t => fin(+ai(t).yc?.k)), h = yscStat(T.filter(t => +t.ai.yc.k < 1)), e = yscStat(T.filter(t => +t.ai.yc.k >= 1));
    if (h.n && e.n) notes.yjContra = `반박 있던 ${h.n}번 평균 ${pc(h.avg)} · 없던 ${e.n}번 ${pc(e.avg)}${Math.min(h.n, e.n) < YSC.minN ? ' (아직 적음)' : h.avg < e.avg ? ' → 반박이 맞는 쪽' : ' → 반박이 틀리는 쪽'}`; }
  { const W = arr(obj(get0('tkTgSlSt', null)).w).map(x => x?.[2]).filter(x => x != null && fin(+x)).map(Number), m = W.length ? W.reduce((a, b) => a + b, 0) / W.length : null;
    if (m != null) notes.tkTgSl = `안 산 ${W.length}번, 샀다면 평균 ${pc(m)}${W.length < YSC.minN ? ' (아직 적음)' : m < 0 ? ' → 안 사길 잘함' : ' → 놓친 쪽'}`; }
  { const N = arr(get0('yjlLog', [])), dn = new Set(N.filter(n => arr(n?.ap).some(a => a === 'gk' || a === 'half')).map(n => n.id)), up = new Set(N.filter(n => arr(n?.ap).includes('gu')).map(n => n.id));
    const a = yscStat(Y.filter(t => dn.has(t.pid))), b = yscStat(Y.filter(t => up.has(t.pid))), f = (k, s) => (s.n ? `${k} ${s.n}번 평균 ${pc(s.avg)}` : '');
    notes.yjLearn = [f('줄여 산', a), f('키워 산', b)].filter(Boolean).join(' · '); }
  const prac = YSC_P.map(([id, ko]) => { const [st, a] = yscPb(pb, id); return { id, ko, st, note: notes[id] || '', prog: st === 's' && a ? pbProg(a) : '' }; });
  return { all: yscStat(Y), base, rows, prac };
}

const ST = { s: PB_KO.shadow, l: PB_KO.live, r: PB_KO.rest, o: PB_KO.off, n: PB_KO.on };
const pc = v => (v == null || !fin(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`);
const won = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('en-US')}원`;
const cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const td = s => `<td>${s.n}번<br><small class="muted">승률 ${s.win ?? '—'}%</small></td><td class="${cl(s.avg)}">${pc(s.avg)}<br><small>${won(s.sum)}</small></td>`;
export function yscCard(cfg, trades, pb, { esc = s => String(s), srv = false, sw = null, get = load } = {}) {
  const v = yscView(cfg, trades, pb, get), on = v.rows.filter(r => r.n).sort((a, b) => (a.n < YSC.minN) - (b.n < YSC.minN) || b.avg - a.avg), no = v.rows.filter(r => !r.n);
  const cut = v.rows.filter(r => r.st === 'r').map(r => r.ko);
  const st = s => (s && s !== 'l' && s !== 'n' ? ` · ${ST[s]}` : '');
  let h = v.all.n ? `<p class="note"><b>유진 전체 ${v.all.n}번 · 승률 ${v.all.win}% · 평균 ${pc(v.all.avg)} · ${won(v.all.sum)}</b> (${cfg?.mode === 'live' ? '실전' : '모의'} · 비용 뺌)</p>` : `<p class="note">아직 유진 매매가 없어요${srv ? ' · 서버에서 받는 중이면 1분쯤 뒤에 보여요' : ''}</p>`;
  if (on.length) h += `<table class="sb"><tr><th>기능</th><th>거래</th><th>평균 · 합계</th><th>성적</th></tr>${on.map(r => `<tr><td><b>${esc(r.ko)}</b><br><small class="muted">${esc(r.ez)}${st(r.st)}</small></td>${td(r)}<td>${r.g[0]} ${r.g[1]}${r.gap != null ? `<br><small class="muted">다른 매매보다 ${pc(r.gap)}p</small>` : ''}</td></tr>`).join('')}`
    + `${v.base.n ? `<tr><td><b>기본 매수</b><br><small class="muted">새 기능 없이 산 것 (비교용)</small></td>${td(v.base)}<td>${yscGrade(v.base).join(' ')}</td></tr>` : ''}</table>`;
  if (cut.length) h += `<p class="note">😴 성적이 나빠 스스로 쉬는 중: ${esc(cut.join(' · '))}</p>`;
  if (no.length) h += `<p class="note">아직 이 기능으로 산 적 없음: ${esc(no.map(r => r.ko).join(' · '))}</p>`;
  h += `<h3>🧪 연습·규칙 기능</h3>${v.prac.map(p => `<div class="row"><span><b>${esc(p.ko)}</b> ${ST[p.st] || '상태 받는 중'}${p.note || p.prog ? `<br><small class="muted">${esc([p.note, p.prog && `증명까지 ${p.prog}`].filter(Boolean).join(' · '))}</small>` : ''}</span></div>`).join('')}`;
  if (sw?.ready) { const s = obj(sw.st); h += `<h3>📈 주식 유진 (모의)</h3><p class="note">${s.n > 0 ? `${s.n}번 · 승률 ${Math.round(+s.win || 0)}% · 평균 ${pc(s.avg)}${s.n < YSC.minN ? ' · ⏳ 아직 적음' : ''}` : '아직 끝난 거래 없음'}${sw.pos ? ` · 보유 ${esc(sw.pos.nm || sw.pos.sym)} (${+sw.pos.day || 0}거래일째)` : ''}</p>`; }
  return h + '<p class="note">10번 전엔 판단하지 않아요. 👍·👎 는 우연으로 보기 어려울 때만 붙어요. 한 거래가 여러 기능에 같이 셀 수 있어서 줄끼리 더하면 안 맞아요.</p>';
}
