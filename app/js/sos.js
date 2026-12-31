// 🆘 v228 서버가 1분 넘게 응답 없을 때 (☁️ 서버 모드 · 폰은 보기만): 이 폰에서 '팔기만'
//  · 켜지는 때: 스트림이 60초 넘게 조용 + 서버 핑 실패 + 폰 인터넷은 됨 (빗썸 공개 시세나 전달 서버 /health 가 됨)
//  · 꺼지는 때: 스트림이 10초 넘게 건강
//  · 팔기: 확인 → 빗썸 잔고(서명 GET) → min(서버가 알던 양, 쓸 수 있는 양) → 시장가 매도 (x-pt-side: ask · x-pt-ord) → Caddy 가 기록하고 통과
//  · 사기는 절대 안 됨 (viewGate 가 그 자리에서 막음 · Caddy 도 409)
//  · 판 것은 pt.sosLog 에 남기고, 서버가 돌아오면 extsell {m, uuid} 로 알려 서버 기록을 맞춤
import { BithumbError, ordOf, fenced } from './bithumb.js';

export const SOS = Object.freeze({ armMs: 60e3, healthyMs: 10e3, minKRW: 5000, logMax: 50, stallS: 120 });
export const SOS_KEY = 'pt.sosLog';
export const SOS_MSG = Object.freeze({
  head: '🆘 서버가 1분째 응답 없어요 · 팔기만 할 수 있어요',
  note: '서버가 다시 살아나면 서버가 이어서 해요',
  allDown: '서버 전체가 꺼졌어요 · 빗썸 앱에서 직접 파세요',
  viewOnly: '☁️ 서버 모드라 이 폰은 주문 안 해요',
  app: '빗썸 앱 열기',
});
export const BITHUMB_APP = 'bithumb://', BITHUMB_WEB = 'https://m.bithumb.com';

// 지금 🆘 를 켤까 · st = link.status() · net: {phone:bool(폰 인터넷), relay:bool(전달 서버 /health)}
//  → 'off' | 'arm' (팔기 가능) | 'relay' (전달 서버도 죽음 → 빗썸 앱만)
//  🔧 v228b 검사: 화면이 보이는 동안 (visAt 뒤) 실제로 핑이 실패했어야 함 · 숨어 있으면 새로 켜지 않음 (안드로이드는 숨어도 타이머가 돎)
//   (전엔 잠깐 백그라운드에 있다 오면 옛 pingOkAt 때문에 서버가 멀쩡해도 켜졌음)
export function sosState(st, net = {}, now = Date.now(), was = 'off') {
  if (!st?.on) return 'off';
  // 🔧 v228 검사 #19: 서버는 살아 있는데(스트림 건강) 엔진이 2분 넘게 안 돎 · 보유 있고 근무 중 → 🆘 (손절이 안 나가는 중일 수 있음)
  // 🔧 v228 1회차: 서버가 전부 팔고 끄는 중(flat)이면 엔진 멈춤으로는 안 켬 (스트림이 끊기면 아래 규칙대로는 켜짐)
  if (!st.hidden && !st.flat && +st.stalledS >= SOS.stallS) return net.phone === false ? 'off' : 'arm';
  if (st.conn && st.streamOkSince && now - st.streamOkSince >= SOS.healthyMs) return 'off';
  if (st.hidden) return was;
  const quiet = (+st.silentMs || 0) > SOS.armMs;
  const failAt = +st.pingFailAt || 0;
  const pingBad = failAt > Math.max(+st.pingOkAt || 0, +st.visAt || 0);
  if (!quiet || !pingBad) return was; // 켜졌으면 10초 건강할 때까지 그대로
  if (net.phone === false) return 'off'; // 폰 인터넷이 끊김: 어차피 못 팖 (빨간 줄만)
  return net.relay === false ? 'relay' : 'arm';
}

// 보기만 폰의 주문 문지기 (bithumb.js setOrderGate): 🆘 켜졌을 때 매도·취소만 · 그 밖은 보내지 않고 409
export function makeViewGate({ armed = () => false, dev = 'phone', now = () => Date.now() } = {}) {
  return {
    view: true,
    headers(body, method, path, ctx = {}) {
      const side = method === 'DELETE' ? 'del' : body?.side === 'ask' ? 'ask' : 'bid';
      const sosOk = armed() && ((method === 'POST' && side === 'ask') || method === 'DELETE');
      if (!sosOk) throw fenced(SOS_MSG.viewOnly);
      return { 'x-pt-side': side, 'x-pt-ord': ordOf(body, method, ctx.params, { now: now() }), 'x-pt-dev': String(dev).slice(0, 40) };
    },
  };
}

const coinBal = (acc, coin, field = 'balance') => { const a = (Array.isArray(acc) ? acc : []).find(x => x?.currency === coin); return a ? +a[field] || 0 : 0; };
const fmtQ = q => String(Math.floor(q * 1e8) / 1e8);

// 한 코인 팔기 · pos: {m, q} (서버가 알던 양) · px: 지금 값 (최소 주문 확인)
//  🔧 v228 빠진 것 #20: 서버 지정가 매도(limitSellFlow)가 빗썸에 걸려 있으면 코인이 locked 에 묶임 (balance 0)
//   → 그 코인의 미체결 매도를 찾아 취소 → 잔고 다시 읽기 → 풀린 만큼 팖 · 못 풀면 '팔렸음' 이 아니라 '주문에 묶여 있어요'
export const SOS_LOCKED = '주문에 묶여 있어요 · 빗썸 앱에서 그 주문을 취소한 뒤 팔아 주세요';
//  🔧 v228 z3회차: 같은 코인 🆘 를 두 번 누르면 (첫 매도가 폰에서 시간 초과였지만 빗썸은 체결 · 판 뒤에도 카드에 남음) 대표님 코인까지 팔았음
//   → book = sosLog(ls) 를 주면: 매도 주문 전에 '보냄(pend)' 줄을 먼저 남김 · 카드 사진(since) 뒤에 이 코인을 판 양만큼 덜 팖 (다 팔았으면 안 팖)
//     결과를 모르는 지난 매도(pend)가 있으면 빗썸 완료·취소 주문으로 확인한 뒤에만 · 확인 못 하면 다시 팔지 않음 ('결과 모름 · 빗썸 앱 확인')
export const SOS_UNKNOWN = '지난번 매도 결과를 몰라요 · 또 팔지 않았어요 · 빗썸 앱에서 확인해 주세요';
const definite = e => e?.kind === 'nokey' || e?.kind === 'fenced' || e?.kind === 'arg' || (+e?.status >= 400 && +e?.status < 500); // 빗썸이 받지 않은 게 확실
// 결과 모르는 매도(pend) → 그 뒤 빗썸 매도 주문(완료·취소)의 체결량 · 못 읽으면 null
async function settlePend(api, m, pend, known) {
  if (typeof api.orders !== 'function') return null;
  const t0 = Math.min(...pend.map(r => +r.at || 0)) - 10e3;
  let got = [];
  for (const state of ['done', 'cancel']) {
    let os; try { os = await api.orders({ market: m, state, limit: 100 }); } catch { return null; }
    if (!Array.isArray(os)) return null;
    got = got.concat(os.filter(o => o?.side === 'ask' && (!o.market || o.market === m) && (Date.parse(o.created_at) || 0) >= t0 && !known.has(String(o.uuid || ''))));
  }
  const vol = got.reduce((a, o) => a + Math.max(0, +o.executed_volume || 0), 0);
  return { vol, uuid: String(got.find(o => +o.executed_volume > 0)?.uuid || '') };
}
// 🔧 v228 z5회차: 묶인 매도 주문 중 서버 것일 수 있는 것만 (대표님이 빗썸 앱에서 건 지정가 매도는 취소하지 않음)
//  서버가 보낸 보유 줄의 ask (서버 페이지 srvOrd: uuid · 모양·시각) 와 맞으면 서버 것 · 그 기록이 없으면 (예전 서버 · 사본) 보유가 생긴 뒤(1분 여유) 생겼고 양이 보유 양 이하인 것만
const SOS_ORD = Object.freeze({ earlyMs: 60e3, lateMs: 180e3 });
const nEq = (a, b) => Math.abs(+a - +b) <= 1e-9 * Math.max(1, Math.abs(+a), Math.abs(+b));
export function srvAsk(o, pos) {
  if (!o || o.side !== 'ask') return false;
  const t = Date.parse(o.created_at), q = +pos?.q || 0, opened = +pos?.o || 0;
  const recs = Array.isArray(pos?.ask) ? pos.ask : null;
  if (recs) return recs.some(r => {
    if (!r || typeof r !== 'object') return false;
    if (r.u) return String(r.u) === String(o.uuid);
    if (!Number.isFinite(t) || t < +r.at - SOS_ORD.earlyMs || t > +r.at + SOS_ORD.lateMs) return false;
    if (r.p != null && o.price != null && !nEq(r.p, o.price)) return false;
    if (r.v != null && o.volume != null && !nEq(r.v, o.volume)) return false;
    return r.p != null || r.v != null;
  });
  if (!(q > 0) || !(opened > 0) || !Number.isFinite(t) || t < opened - 60e3) return false;
  const v = +o.volume;
  return Number.isFinite(v) && v > 0 && v <= q * (1 + 1e-6);
}
const cxMsg = c => (c.length ? ` · 서버 매도 주문 ${c.length}건 취소함 (${c.map(u => u.slice(0, 8)).join(', ')})` : '');
export async function sosSell({ api, pos, px = 0, log = () => {}, book = null, since = 0, now = () => Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  const m = String(pos?.m || ''), coin = m.replace(/^KRW-/, '');
  if (!/^KRW-[A-Z0-9]{1,15}$/.test(m)) throw new BithumbError(0, '코인 이름이 이상해요', 'arg');
  let sold = 0;
  if (book) {
    const mine = () => book.all().filter(r => r && r.m === m && +r.at >= (+since || 0));
    const pend = mine().filter(r => r.pend);
    if (pend.length) {
      const known = new Set(book.all().map(r => String(r?.uuid || '')).filter(Boolean));
      const v = await settlePend(api, m, pend, known);
      if (!v) return { ok: false, unknown: true, msg: SOS_UNKNOWN };
      pend.forEach((r, i) => book.set(r.aid, i === 0 ? { pend: 0, vol: v.vol, uuid: v.uuid, sent: !v.uuid ? true : r.sent } : { pend: 0, vol: 0, sent: true }));
    }
    sold = mine().reduce((a, r) => a + Math.max(0, +r.vol || 0), 0);
    if (sold > 0 && !(+pos.q > 0)) return { ok: false, gone: true, msg: '이미 팔았어요 · 또 팔지 않아요 (빗썸 앱에서 확인)' };
  }
  let acc = await api.accounts();
  let have = coinBal(acc, coin), locked = coinBal(acc, coin, 'locked');
  const want = +pos.q > 0 ? Math.max(0, +pos.q - sold) : have + locked;
  if (+pos.q > 0 && !(want > +pos.q * 1e-6)) return { ok: false, gone: true, msg: '이미 팔았어요 · 또 팔지 않아요' };
  let stuck = false, freed = 0; const cancelled = [];
  if (locked > 0 && have < want - 1e-12) {
    let asks = null;
    try { const os = typeof api.orders === 'function' ? await api.orders({ market: m, state: 'wait', limit: 20 }) : null; asks = Array.isArray(os) ? os.filter(o => o?.side === 'ask' && o?.uuid && (!o.market || o.market === m)) : null; } catch { asks = null; }
    // 🔧 v228 z5회차: 서버 것일 수 있는 매도 주문만 취소 (대표님이 빗썸 앱에서 건 매도는 안 건드림)
    if (asks) asks = asks.filter(o => srvAsk(o, pos));
    if (!asks || !asks.length || typeof api.cancel !== 'function') stuck = true;
    else {
      for (const o of asks) { try { await api.cancel(o.uuid); freed++; cancelled.push(String(o.uuid)); } catch { stuck = true; } }
      // 취소가 잔고에 반영될 때까지 잠깐 (최대 약 3초)
      for (let i = 0; i < 5 && freed; i++) {
        await sleep(600);
        try { acc = await api.accounts(); } catch { continue; }
        have = coinBal(acc, coin); locked = coinBal(acc, coin, 'locked');
        if (have >= want - 1e-12 || !(locked > 0)) break;
      }
      if (locked > 0 && have < want - 1e-12) stuck = true;
    }
  }
  const vol = Math.min(want, have);
  if (!(vol > 0)) return locked > 0 ? { ok: false, msg: SOS_LOCKED + cxMsg(cancelled), locked: true, ...(cancelled.length ? { cancelled } : {}) } : { ok: false, msg: '빗썸에 그 코인이 없어요 (이미 팔렸을 수 있음)' + cxMsg(cancelled), gone: true };
  if (px > 0 && vol * px < SOS.minKRW) return { ok: false, msg: `5천원보다 적어 못 팔아요 (빗썸 앱에서)${stuck ? ` · ${SOS_LOCKED}` : ''}`, ...(stuck ? { locked: true } : {}) };
  const aid = book ? `a${now().toString(36)}${Math.random().toString(36).slice(2, 7)}` : '';
  if (book) book.add({ m, uuid: '', vol: +fmtQ(vol), at: now(), sent: false, pend: 1, aid }); // 보내기 전에 (시간 초과·결과 모름도 남게)
  let o;
  try { o = await api.sellMarket(m, fmtQ(vol)); } catch (e) { if (book && definite(e)) book.set(aid, { pend: 0, vol: 0, sent: true }); throw e; }
  const row = { m, uuid: String(o?.uuid || ''), vol, at: now(), sent: false, ...(freed ? { freed } : {}), ...(aid ? { aid } : {}) };
  if (book) book.set(aid, o?.uuid ? { pend: 0, uuid: row.uuid } : {}); // uuid 없음 = 결과 모름 (pend 그대로 · 다음에 빗썸으로 확인)
  log(row);
  const msg = (o?.uuid ? '팔았어요' : '주문 결과를 몰라요 (빗썸 앱에서 확인)') + cxMsg(cancelled);
  return { ok: !!o?.uuid, msg: stuck ? `${msg} · 일부는 ${SOS_LOCKED}` : msg, row, ...(stuck ? { locked: true } : {}), ...(freed ? { freed, cancelled } : {}) };
}

// 판 기록 (서버가 돌아오면 알림)
export function sosLog(ls = globalThis.localStorage) {
  const read = () => { try { const a = JSON.parse(ls?.getItem(SOS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const write = a => { try { ls?.setItem(SOS_KEY, JSON.stringify(a.slice(-SOS.logMax))); } catch { /* 메모리만 */ } };
  return {
    all: read,
    add(row) { const a = read(); a.push(row); write(a); },
    set(aid, patch) { if (!aid) return; const a = read(); for (const r of a) if (r.aid === aid) Object.assign(r, patch); write(a); },
    unsent: () => read().filter(r => !r.sent && r.uuid),
    mark(uuid) { const a = read(); for (const r of a) if (r.uuid === uuid) r.sent = true; write(a); },
  };
}
// 서버가 돌아온 뒤: 판 것마다 extsell (같은 uuid 는 서버가 한 번만)
export async function flushExtsell({ log, cmd }) {
  let n = 0;
  for (const r of log.unsent()) {
    try { const x = await cmd('extsell', { m: r.m, uuid: r.uuid }); if (x?.ok) { log.mark(r.uuid); n++; } } catch { /* 다음에 */ }
  }
  return n;
}

// 🤝 v228.32 같은 코인에 서버 몫이 둘(코드 몫 · 회의 몫)이면 🆘 는 코인 하나로 (양 = 합 · 산 값 = 양 가중 평균 · 생긴 때 = 먼저 · 서버 매도 기록 = 합침)
//  → 한 번에 그 코인 서버 몫 전부를 팖 (예전엔 첫 몫 양만 팔고 둘째 줄이 카드에서 빠졌음)
export function lotsByCoin(list) {
  const out = [], at = new Map();
  for (const p of Array.isArray(list) ? list : []) {
    if (!p || typeof p.m !== 'string') continue;
    const k = at.get(p.m);
    if (k == null) { at.set(p.m, out.length); const { i, l, ...o } = p; out.push(o); continue; }
    const a = out[k], qa = +a.q || 0, qb = +p.q || 0, q = qa + qb;
    out[k] = { ...a, q, e: q > 0 ? ((+a.e || 0) * qa + (+p.e || 0) * qb) / q : a.e, o: Math.min(+a.o || Infinity, +p.o || Infinity) || 0, ...(Array.isArray(a.ask) && Array.isArray(p.ask) ? { ask: [...a.ask, ...p.ask] } : { ask: undefined }), lots: (a.lots || 1) + 1 };
    if (out[k].ask === undefined) delete out[k].ask;
  }
  return out;
}
const won = n => (Number.isFinite(+n) ? Math.round(+n).toLocaleString('ko-KR') : '—');
// 카드 (보유 · 지금 값 · 손익 · 팔기 · 모두 팔기 · 빗썸 앱)
export function sosCardHtml({ state = 'arm', pos = [], prices = {}, esc = s => String(s ?? ''), msg = '', unknown = false, cachedAt = 0 } = {}) {
  const head = `<div class="sos-h"><b>${esc(SOS_MSG.head)}</b></div>`;
  const app = `<a class="btn sos-app" href="${BITHUMB_APP}" data-sos-app="1">${esc(SOS_MSG.app)}</a>`;
  if (state === 'relay') return head + `<p class="note">${esc(SOS_MSG.allDown)}</p><div class="btnrow">${app}</div>`;
  const rows = (pos || []).map(p => {
    const px = +prices[p.m] || 0, pct = px > 0 && p.e > 0 ? (px / p.e - 1) * 100 : null;
    return `<li><b>${esc(p.n || String(p.m).replace(/^KRW-/, ''))}</b> <small class="muted">${esc(won(p.q * (px || p.e)))}원${pct == null ? '' : ` · ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`}</small> <button type="button" data-sos-sell="${esc(p.m)}">팔기</button></li>`;
  }).join('');
  // 🔧 v228 2회차: 서버 상태(snap)를 아직 못 받음 → '보유 없음' 이라고 하지 않음 (마지막으로 받은 보유 · 없으면 빗썸 앱에서 확인)
  const none = unknown ? '<li class="muted">서버 보유를 아직 못 받았어요 · 빗썸 앱에서 확인해 주세요</li>' : '<li class="muted">서버가 알던 보유 없음</li>';
  const old = unknown && rows ? `<p class="note">마지막으로 받은 서버 보유${cachedAt ? ` (${esc(new Date(cachedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }))})` : ''} · 그 뒤 바뀌었을 수 있어요</p>` : '';
  return head + old + `<ul class="sos-pos">${rows || none}</ul>`
    + `<div class="btnrow">${pos?.length ? '<button type="button" data-sos-all="1">모두 팔기</button>' : ''}${app}</div>`
    + `<p class="note">${esc(SOS_MSG.note)}</p>` + (msg ? `<p class="note sos-msg">${esc(msg)}</p>` : '');
}
// 빗썸 앱 열기: 앱 주소 → 1.2초 안에 안 열리면 모바일 웹
export function openBithumb({ win = globalThis, setT = setTimeout } = {}) {
  try { win.location.href = BITHUMB_APP; } catch { /* 웹으로 */ }
  setT(() => { try { if (!win.document?.hidden) win.open(BITHUMB_WEB, '_blank'); } catch { /* 그대로 */ } }, 1200);
}
