// 📚 v228.212 유진 공부 성적표 (대표님 지시 · 기록 저장 + 보기만 · 매매 규칙·주문은 하나도 안 바꿈 · AI 0원 · 새 요청 0)
//  유진이 말풍선으로 하던 '실전 ↔ 연습 · 되돌림 · 크기 단계 · 기준 바꿈' 말을 버리지 않고 yjStudyLog 에 쌓음 → 기록 탭 카드 3칸
//   ① 실전 전환 / 되돌림  ② 참고하고 고친 것  ③ 지금 공부 중
//  · 적는 곳은 엔진을 돌리는 쪽 하나 (서버 모드면 서버 앱) · 폰은 서버 기록을 보기만 (viewdata.js)
//  · 줄 모양: { t: 시각, x: 말 그대로 } | { t, g: [규칙, 전 배수, 뒤 배수, 근거 건, 실전 건, t값, 이유] } (손절 공부 배수) · 풀이는 볼 때 함
import { load, save, srvView, roWatch } from './store.js';
import { TK, TECH, TECH_BY, laneRows, rowUnpack, tkSt0, tkIdOf } from './techlanes.js';
import { YG2, offOn } from './yjguard.js';
import { LD } from './sellfix.js';
import { YSC_P, yscPb } from './yjscore.js';

const fin = Number.isFinite, arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const YST = Object.freeze({ key: 'yjStudyLog', keep: 1000, show: 5, dupMs: 60e3, txMax: 260, pre: '📚 유진 공부 · ' });
const won = n => Math.round(n).toLocaleString('en-US'), lvOf = krw => LD.krw.indexOf(+String(krw).replace(/,/g, '')) + 1;
const pc = v => (v == null || !fin(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`);
const stage = krw => `실전 ${lvOf(krw) || '?'}단계 (${krw}원)`;

// ── 말 → 기록할 것인가 (상태·규칙이 바뀐 말만 · 코인 하나 사고판 말은 아님)
const IS = /다시 실전|→ (?:이제 )?실전|증명됨|증명됐|✅ (?:증명|실전)|증명 →|증명 풀림|증명 못 함 →|일 쉼|일 끔|일 동안|되돌|돌아갑|일 연습|그림자로 내림|→ 그림자로|다시 비교 기록만|길 크기 .+ → |크기 올림|방식 바꿈|다시 켬|다시 배움|기준 \S+ \S+ → |오답노트|유진 점수 배움|기록 부족 → 예전|손절 공부: |가지 시험 \d+번째|^🎓/;
const NOT = /안 삼 \(|매수 걸기|매수 시도|팝니다|전담 코인|그림자 기록 \(|교체 후보|체결 \d|복기: |BTC 급락/;
export const isStudy = (who, x) => (who === 'DESK' || (who === 'WATCH' && /^🎯 유진 손절 공부/.test(x))) && typeof x === 'string' && IS.test(x) && !NOT.test(x);

// ── 풀이 (순수): 줄 → { t, k: 'up'|'down'|'fix', sw(전환 기록 칸에도), nm, n, v, vk, from, to, ref, chg, rb, x }
const LAD_RB = `최근 ${LD.badMin}~${LD.w}회 손해가 뚜렷하면 연습으로 · 최근 ${LD.dn}회 합계 손해면 한 단계 내림`;
const TK_RB = `최근 ${TK.offN}회 손해면 3일 끔`;
const laneNm = l => { const T = TECH_BY[tkIdOf(l)]; return T ? `${T.ko} (${l})` : { desk: '전담 데스크', meet: '회의', hunt: '급등 사냥 (하준)', sqzh: '스퀴즈 (sqzh)' }[l] || l; };
const TOP = [ // [찾기, 이름, 참고한 것, 자동 되돌림]
  [/손절 공부: /, null, '손절 노트 (산 순간 숫자 · 판 뒤 30분 값)', '실전 15건이 앞 30건보다 나쁘면 3일 쉼'],
  [/오답노트/, '오답노트', '손절 원인별 합계', '다시 좋아지면 스스로 되돌림'],
  [/^🎓/, '기술 공부', '과거 봉 시험 + 실전 성적', '성적이 나쁘면 벤치로'],
  [/유진 점수/, '유진 점수', '유진 결정 기록과 결과', '성적이 나쁘면 예전 방식으로'],
  [/1,500가지 시험/, '1,500가지 시험', '과거 봉 앞기간·뒷기간 시험', '모의 비교를 통과해야만 실전'],
  [/^🧪 유진 /, null, '1,500가지 시험에서 나온 새 규칙의 모의·실전 비교', '실전이 나쁘면 예전 규칙으로'],
  [/맛보기/, '맛보기 매수', '맛보기 거래 최근 성적', '최근 30회 손해면 연습으로'],
  [/반박 점수/, '반박 점수', '반박한 매수와 안 한 매수 비교', '조절한 쪽이 더 나쁘면 3일 연습'],
  [/상황별 신호/, '상황별 신호', '상황별(시장·시간) 신호 성적', '거른 신호가 이기면 예전처럼'],
  [/이익 잠금/, '이익 잠금', '잠갔을 때와 안 잠갔을 때 비교', '안 잠근 것보다 나쁘면 비교 기록으로'],
  [/단골/, '단골 10', '코인별 승률·합계', '최근 성적이 나쁘면 3일 쉼'],
  [/추가 매수/, '추가 매수', '추가 매수 최근 성적', '최근 합계 손해면 3일 쉼'],
  [/나눠 사기:|🪜 나눠/, '나눠 사기', '한 번에 살 때와 비교', '최근 합계 손해면 3일 쉼'],
  [/1시간 교체/, '1시간 교체', '바꾼 코인과 안 바꾼 코인 비교', '성적이 나쁘면 연습으로'],
  [/지정가 먼저/, '지정가 먼저', '지정가와 예전 방식 짝 비교', '평균 차이가 손해면 예전 방식'],
  [/목표 1\.5배/, '목표 1.5배', '새 목표와 예전 목표 짝 비교', '평균 차이가 손해면 예전 목표'],
  [/극단 몰림/, '극단 몰림 거르기', '체결 몰림 신호 짝 비교', '평균 차이가 손해면 예전 방식'],
  [/겹침/, '신호 겹침', '겹친 신호와 단독 신호 비교', '겹침이 더 나쁘면 3일 연습'],
  [/이긴 매매 키우기/, '이긴 매매 키우기', '키운 매매와 그냥 판 매매 비교', '차이가 손해면 3일 연습'],
  [/넓힌 목표·손절/, '목표·손절 넓히기', '넓힌 뒤 유진 거래 성적', '5연속 손실 또는 최근 10회 합 −3%면 예전 폭 (이미 적용)'],
  [/기준 /, '매수 기준 맞추기', '기준별 최근 신호 성적', '그 기준으로 산 거래가 손해면 기본값 + 3일 쉼'],
];
const num = s => (s == null ? null : +String(s).replace(/[+,]/g, '').replace('−', '-'));
export function stuParse(r) {
  const t = +r?.t; if (!(t > 0)) return null;
  if (Array.isArray(r.g)) {
    const [ko, a, b, n, nl, tv, why] = r.g;
    return { t, k: b < a ? 'down' : 'up', sw: 0, nm: String(ko), n: +n || 0, v: null, from: `금액 ×${a}`, to: `금액 ×${b}`, ref: `손절 노트 ${+n || 0}건 (실전 ${+nl || 0}건)${fin(+tv) && tv != null ? ` · t ${(+tv).toFixed(1)}` : ''}`, chg: `이 조건일 때 매수 금액 ×${a} → ×${b}${why ? ' · 3일 쉼' : ''}`, rb: '실전이 앞보다 나쁘면 ×1로 되돌리고 3일 쉼', x: why ? String(why) : '' };
  }
  const x = String(r.x || ''); let m; if (!x) return null;
  const mk = o => ({ t, sw: 1, n: null, v: null, vk: '합계', x, ...o });
  if ((m = x.match(/유진: (\S+) 길 연습 최근 (\d+)번 합 ([+−-]?[\d.]+)% → 다시 실전 \(1단계 ([\d,]+)원/))) return mk({ k: 'up', nm: laneNm(m[1]), n: +m[2], v: num(m[3]), from: '연습', to: stage(m[4]), ref: `연습 최근 ${m[2]}회 성적`, chg: `실전 다시 켬 · 1단계 ${m[4]}원부터`, rb: LAD_RB });
  if ((m = x.match(/유진: (\S+) 길 최근 (\d+)번 합 ([+−-]?[\d.]+)% .*그림자로 내림/))) return mk({ k: 'down', nm: laneNm(m[1]), n: +m[2], v: num(m[3]), from: '실전', to: '연습', ref: `실전 최근 ${m[2]}회 성적`, chg: '실전 매수 끔 · 연습으로만 기록', rb: `연습 ${LD.shMin}회↑ 합계가 이익이면 1단계로 다시`, back: 1 });
  if ((m = x.match(/유진: (\S+) 길 크기 (\S+?)(?:원)? → ([\d,]+)원 \(실전 (\d+)번 · 합 ([+−-]?[\d.]+)%/))) { const a = lvOf(m[2]), b = lvOf(m[3]), up = b > a; return mk({ k: up ? 'up' : 'down', nm: laneNm(m[1]), n: +m[4], v: num(m[5]), from: a ? stage(m[2]) : '연습', to: stage(m[3]), ref: `실전 ${m[4]}회 전체 성적${up ? '' : ` + 최근 ${LD.dn}회`}`, chg: `한 번에 사는 한도 ${a ? `${m[2]}원` : '연습'} → ${m[3]}원`, rb: LAD_RB, back: up ? 0 : 1 }); }
  const cnt = (x.match(/최근 (\d+)[번건]/) || x.match(/(?:증명|실전|연습|그림자|모의|꺼진 뒤 그림자|신호|겹침) (\d+)[번건개]/) || x.match(/\((\d+)[번건]/) || x.match(/(\d+)[번건]/) || [])[1];
  const sm = x.match(/합(?:계)? ([+−-]?[\d.]+)%/), av = x.match(/평균(?: 차이)? ([+−-]?[\d.]+)%/), n = cnt ? +cnt : null, v = sm ? num(sm[1]) : av ? num(av[1]) : null, vk = sm ? '합계' : '평균';
  if ((m = x.match(/^🎯 유진 · 📐 (.+?): (3일 끔|다시 켬|크기 올림|방식 바꿈)([^·]*)· (.+)$/))) {
    const on = m[2] === '다시 켬', off = m[2] === '3일 끔', sz = m[2] === '크기 올림', why = m[4];
    return mk({ k: off ? 'down' : sz || on ? 'up' : 'fix', sw: m[2] === '방식 바꿈' ? 0 : 1, nm: m[1], n, v, vk, from: on ? '연습 (꺼짐)' : off ? '실전' : sz ? (/→ ×1\b/.test(why) ? '실전 ×0.5' : '실전 ×0.25') : '예전 방식', to: on ? '실전 ×0.25' : off ? '3일 연습' : sz ? (/→ ×1\b/.test(why) ? '실전 ×1' : '실전 ×0.5') : m[3].replace(/^ → /, '').trim(), ref: `이 신호의 ${on ? '연습' : off ? '실전' : '실전·연습'} 성적`, chg: on ? '신호 ON · ×0.25 부터' : off ? '신호 OFF · 3일 쉼 (연습만)' : sz ? '매수 크기 한 단계 올림' : `사는 방식${m[3]}`.trim(), rb: off ? `꺼진 뒤 연습 ${TK.backN}회↑ 이익이면 다시 켬` : TK_RB, back: off ? 1 : 0 });
  }
  const T = TOP.find(a => a[0].test(x)), again = /다시 실전/.test(x) && !/이면 다시 실전|다시 실전[^→]*\)$/.test(x.replace(/→ 다시 실전/, '')) || /→ 다시 실전/.test(x);
  const drop = !again && /되돌|돌아갑|풀림|일 쉼 ·|→ .*일 쉼|↩|일 끔|일 동안|일 연습으로|→ 그림자로|다시 비교 기록만|못 함|기록 부족/.test(x) && !/쉼 끝|연습 끝/.test(x);
  const up = !drop && (again || /증명됨|증명됐|✅|증명 →|→ (?:이제 )?실전|합격/.test(x)), cut = x.lastIndexOf(' → '), tail = (cut > 0 ? x.slice(cut + 3) : x.replace(/^[^:]*: /, '')).trim();
  const keep = /^🔁|^🎓|점수 배움|기록 부족|가지 시험|기준 \S+ \S+ → |다시 배움|못 함/.test(x); // 규칙 고침 (실전 전환 칸엔 안 넣음)
  const nm = T?.[1] || (/손절 공부/.test(x) ? x.replace(/^.*손절 공부: [^·]*· /, '').slice(0, 40) : (x.match(/유진 ([^:→(]{2,24})/) || [])[1]?.trim()) || '유진';
  const out = mk({ k: drop ? 'down' : up ? 'up' : 'fix', sw: keep ? 0 : 1, nm, n, v, vk, from: drop ? '실전' : up ? '연습' : '예전', to: drop ? (/예전|되돌|풀림/.test(x) ? '예전 방식으로' : '3일 쉼 (연습)') : up ? '실전' : '새 기준', ref: T?.[2] || '최근 실전·연습 성적', chg: /손절 공부/.test(x) ? x.replace(/^.*손절 공부: /, '').slice(0, 90) : tail.slice(0, 90), rb: T?.[3] || '', back: drop ? 1 : 0 });
  if ((m = x.match(/기준 (\S+) (\S+) → (\S+)/))) Object.assign(out, { k: 'fix', sw: 0, nm: `매수 기준 ${m[1]}`, from: m[2], to: m[3], chg: `파라미터 ${m[1]}: ${m[2]} → ${m[3]}` });
  return out;
}
// 말풍선 한 줄 요약 (방금 일어난 1건)
export function stuShort(x) { const e = stuParse({ t: 1, x }); return e ? `${YST.pre}${e.nm}: ${e.sw ? `${e.from} → ${e.to}` : e.chg}${e.n != null && e.v != null ? ` (${e.n}회 ${e.vk} ${pc(e.v)})` : ''}` : x; }
export const isShort = x => String(x || '').startsWith(YST.pre);

// ── 저장 (엔진 주인만)
const quiet = () => { try { return !!(srvView() || roWatch()); } catch { return true; } };
export function stuLoad(get = load) { let v = null; try { v = get(YST.key, null); } catch { v = null; } return { a: arr(v?.a).filter(r => +r?.t > 0), sd: +v?.sd || 0, gt: +v?.gt || 0 }; }
const put = s => { try { s.a.sort((p, q) => p.t - q.t); save(YST.key, { ...s, a: s.a.slice(-YST.keep) }); } catch { /* 기록만 */ } return s; };
export function stuAdd(who, x, now = Date.now()) {
  if (quiet() || !isStudy(who, x)) return false;
  const s = stuLoad(), tx = x.slice(0, YST.txMax); if (s.a.some(r => r.x === tx && Math.abs(now - r.t) < YST.dupMs)) return false;
  s.a.push({ t: now, x: tx }); put(s); return true;
}
// 처음 한 번: 남아 있는 대화 기록·길 상태에서 지난 것 되살리기 · 1분마다: 손절 공부 배수가 바뀐 것
export function stuSync(logs = [], now = Date.now()) {
  if (quiet()) return 0;
  const s = stuLoad(), n0 = s.a.length; let ch = false;
  if (!s.sd) {
    s.sd = now; ch = true;
    for (const l of arr(logs)) if (+l?.t > 0 && l.t <= now && isStudy(l.who, l.text)) { const x = String(l.text).slice(0, YST.txMax); if (!s.a.some(r => r.x === x && Math.abs(r.t - l.t) < YST.dupMs)) s.a.push({ t: +l.t, x }); }
    const v = obj(load(LD.key, null)); // 말이 이미 지워졌어도 길 상태에 남은 마지막 '다시 실전' 시각
    for (const [lane, L] of Object.entries(obj(v.lanes))) if (+L?.pr > 0 && !s.a.some(r => String(r.x || '').includes(`유진: ${lane} 길 연습`) && Math.abs(r.t - L.pr) < 5 * 60e3)) {
      const p = arr(v.paper).filter(r => r.lane === lane && fin(r.d) && r.at < L.pr).slice(-LD.w), sum = +p.reduce((a, r) => a + r.d, 0).toFixed(3); // 연습 줄은 최근 300개만 남아 있어 다시 셈 → 이익으로 안 맞으면 안 적음
      if (p.length >= LD.shMin && sum > 0) s.a.push({ t: +L.pr, x: `🎯 유진: ${lane} 길 연습 최근 ${p.length}번 합 +${sum}% → 다시 실전 (1단계 ${won(LD.krw[0])}원부터)` });
    }
  }
  const ev = arr(obj(load('yjgSt', null)).ev).filter(e => +e?.at > s.gt);
  if (ev.length) { for (const e of ev) s.a.push({ t: +e.at, g: [String(e.ko || e.id || '').slice(0, 60), e.from, e.to, e.n, e.nl, e.t, ...(e.why ? [String(e.why).slice(0, 80)] : [])] }); s.gt = Math.max(...ev.map(e => +e.at)); ch = true; }
  if (ch) put(s);
  return s.a.length - n0;
}

// ── ③ 지금 공부 중: [이름, 종류, 한 횟수, 목표, 합계 %, 승률 %, 메모]
export function stuPractice(cfg = {}, pb = null, get = load) {
  const g = (k, d) => { try { return get(k, d); } catch { return d; } }, st = ds => ({ n: ds.length, sum: ds.length ? +ds.reduce((a, b) => a + b, 0).toFixed(2) : null, win: ds.length ? Math.round(ds.filter(d => d > 0).length / ds.length * 100) : null });
  const out = [], v = obj(g(LD.key, null));
  for (const [lane, L] of Object.entries(obj(v.lanes))) if (L?.sh) out.push({ nm: laneNm(lane), kd: '연습 (실전 쉼)', need: LD.shMin, ...st(arr(v.paper).filter(r => r?.lane === lane && fin(r.d) && r.at >= L.sh).slice(-LD.w).map(r => r.d)), me: '합계가 이익이면 실전 1단계' });
  const s0 = obj(obj(g(TK.key, null)).st), rows = arr(g(TK.logKey, [])).map(r => { try { return rowUnpack(r); } catch { return null; } }).filter(r => r && TECH_BY[r.i]), zero = [];
  for (const T of TECH) {
    const s = { ...tkSt0(), ...obj(s0[T.id]) }, stop = offOn(cfg) && YG2.off.includes(T.id), all = laneRows(rows, T.id, s.v); if (!stop && !s.off && s.lv > 0) continue; // 이미 증명된 길
    const xs = (s.off ? all.filter(r => r.a >= s.offAt) : all).map(r => r.d), z = st(xs); if (!z.n) { zero.push(T.ko); continue; }
    out.push({ nm: `📐 ${T.ko}`, kd: stop ? '연습만 (꺼 둔 신호)' : s.off ? '연습 (3일 끔)' : '시험 실전 ×0.25', need: s.off && !stop ? TK.backN : TK.proofN, ...z, me: stop ? '대표님이 끈 신호 · 스스로 안 켜짐' : '' });
  }
  for (const [id, nm] of YSC_P) { const [a, r] = yscPb(pb, id); if (a !== 's' || !r) continue; const [, , n, need, d, dn] = r, m = r[9]; if (!(need > 0) && !(dn > 0)) continue; out.push({ nm, kd: '연습', n: need > 0 ? +n || 0 : +d || 0, need: need > 0 ? need : dn, sum: null, avg: fin(m) && m != null ? +m : null, win: null, me: need > 0 ? '' : '날짜로 셈' }); }
  out.sort((a, b) => Math.min(1, b.n / b.need) - Math.min(1, a.n / a.need));
  return { rows: out, zero };
}

// ── 카드 (다시 그려도 펼친 것·더 본 것 그대로)
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
const DOT = { up: '🟢', down: '🔴', fix: '🔧' };
export function stuCard(cfg, pb, { esc = s => String(s), get = load, ui = { more: {}, open: new Set() }, srv = false } = {}) {
  const L = stuLoad(get).a.map(stuParse).filter(Boolean).sort((a, b) => b.t - a.t), sw = L.filter(e => e.sw), P = stuPractice(cfg, pb, get);
  const cut = (k, a) => (ui.more[k] ? a : a.slice(0, YST.show)), more = (k, a) => (a.length > YST.show ? `<button type="button" class="mini" data-stu="${k}">${ui.more[k] ? '접기' : `더보기 (전체 ${a.length}건)`}</button>` : '');
  const none = `<p class="empty">아직 없어요${srv ? ' · 서버에서 받는 중이면 1분쯤 뒤에 보여요' : ' · 바뀌는 순간부터 쌓여요'}</p>`;
  const num1 = e => `${e.n != null ? `${e.n}회` : '—'}${e.v != null ? `<br><b class="${e.v > 0 ? 'up' : e.v < 0 ? 'dn' : ''}">${e.vk === '평균' ? '평균 ' : ''}${pc(e.v)}</b>` : ''}`;
  let h = `<h3>① 실전 전환 · 되돌림</h3>${sw.length ? `<table class="sb"><tr><th>시각</th><th>신호(길)</th><th>기준</th><th>바뀐 것</th></tr>${cut('sw', sw).map(e => `<tr><td>${kst(e.t)}</td><td>${esc(e.nm)}</td><td>${num1(e)}</td><td>${DOT[e.k]} ${esc(e.from)} → <b>${esc(e.to)}</b></td></tr>`).join('')}</table>${more('sw', sw)}` : none}`;
  h += `<h3>② 스스로 참고하고 고친 것</h3>${L.length ? cut('fix', L).map(e => { const id = `${e.t}|${e.nm}`; return `<details class="stu" data-stuid="${esc(id)}"${ui.open.has(id) ? ' open' : ''}><summary>${DOT[e.k]} <small>${kst(e.t)}</small> <b>${esc(e.nm)}</b> · ${esc(e.chg)}</summary><p class="note">📖 참고한 것: ${esc(e.ref)}${e.n != null && e.v != null ? ` (${e.n}회 ${e.vk} ${pc(e.v)})` : ''}<br>✏️ 바꾼 것: ${esc(e.chg)}<br>💾 바꾸기 전: ${esc(e.from)} (${kst(e.t)} 기록)<br>${e.back ? '↩ <b>이미 되돌린 기록</b>' : e.rb ? '✅ <b>자동 되돌림 있음</b>' : '➖ 자동 되돌림 없음'}${e.rb ? ` · ${esc(e.rb)}` : ''}${e.x ? `<br><small class="muted">${esc(e.x)}</small>` : ''}</p></details>`; }).join('') + more('fix', L) : none}`;
  h += `<h3>③ 지금 공부 중</h3>${P.rows.length ? `<table class="sb"><tr><th>길</th><th>진행</th><th>손익</th><th>승률</th></tr>${cut('prac', P.rows).map(r => `<tr><td><b>${esc(r.nm)}</b><br><small class="muted">${esc([r.kd, r.me].filter(Boolean).join(' · '))}</small></td><td>${r.n}/${r.need}${r.n >= r.need ? ' ✓' : ''}</td><td class="${(r.sum ?? r.avg) > 0 ? 'up' : (r.sum ?? r.avg) < 0 ? 'dn' : ''}">${r.sum != null ? pc(r.sum) : r.avg != null ? `평균 ${pc(r.avg)}` : '—'}</td><td>${r.win == null ? '—' : `${r.win}%`}</td></tr>`).join('')}</table>${more('prac', P.rows)}` : none}`;
  if (P.zero.length) h += `<p class="note">아직 0회: ${esc(P.zero.join(' · '))}</p>`;
  return h + `<p class="note">목표 횟수는 길마다 실제 규칙 그대로예요 (다시 실전 ${LD.shMin}회 · 신호 증명 ${TK.proofN}회 · 다시 켜기 ${TK.backN}회). 횟수를 채워도 이익이어야 올라가요. 승률이 없는 줄은 짝 비교라 승률을 안 세요.</p>`;
}
export function stuWire(el, ui, draw) {
  if (!el || el.dataset.on) return; el.dataset.on = '1';
  el.addEventListener('click', ev => { const b = ev.target?.closest?.('[data-stu]'); if (!b) return; ui.more[b.dataset.stu] = !ui.more[b.dataset.stu]; draw(); });
  el.addEventListener('toggle', ev => { const d = ev.target; if (!d?.dataset?.stuid) return; if (d.open) ui.open.add(d.dataset.stuid); else ui.open.delete(d.dataset.stuid); }, true);
}
