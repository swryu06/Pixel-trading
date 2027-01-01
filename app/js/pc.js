// 🖥 v228.249 PC 화면: 넓은 창(1180px↑) + 마우스일 때만 켜짐 · 폰·태블릿·서버 창은 예전 그대로
//  이미 있는 칸을 옮기기만 함 (새 계산·저장·매매 없음) · 창을 좁히거나 다른 탭으로 가면 제자리로 돌려놓음
export const PC_Q = '(min-width:1180px) and (min-height:600px) and (hover:hover) and (pointer:fine)';
export const pcWant = (mm, srv) => { if (srv) return false; try { return !!mm?.(PC_Q)?.matches; } catch { return false; } };
const TOP = ['#coins', '#mkstrip'], SIDE = ['.frow', '#srv-card-office', '#feed', '#console'], BORROW = ['#today', '#positions']; // BORROW: 트레이딩 탭 칸 (사무실 탭에 있는 동안만 오른쪽에)
export function initPc({ srv = false, win = globalThis, doc = globalThis.document } = {}) {
  const T = doc?.querySelector('#tab-office'), mm = win.matchMedia?.bind(win);
  if (srv || !T || !mm) return null;
  const mk = id => { const e = doc.createElement('div'); e.id = id; return e; }, top = mk('pc-top'), left = mk('pc-left'), side = mk('pc-side');
  let on = false, moved = [], lent = [];
  const move = (e, to, list) => { const m = doc.createComment('pc'); e.before(m); to.append(e); list.push([e, m]); };
  const back = list => { for (const [e, m] of list.splice(0).reverse()) m.replaceWith(e); };
  const lend = () => {
    const want = on && doc.body.dataset.tab === 'office';
    if (want && !lent.length) { const first = side.firstChild; for (const q of BORROW) { const c = doc.querySelector(q)?.closest('.card'); if (c) { move(c, side, lent); side.insertBefore(c, first); } } }
    else if (!want && lent.length) back(lent);
  };
  const apply = () => {
    const w = pcWant(mm, srv);
    if (w !== on) {
      on = w; doc.body.classList.toggle('pc', on);
      if (on) {
        const kids = [...T.children], pick = qs => qs.map(q => kids.find(k => k.matches(q))).filter(Boolean), a = pick(TOP), b = pick(SIDE);
        for (const e of a) move(e, top, moved);
        for (const e of b) move(e, side, moved);
        for (const e of kids) if (!a.includes(e) && !b.includes(e)) move(e, left, moved); // 나머지는 순서 그대로 가운데
        T.append(top, left, side);
      } else { back(lent); back(moved); top.remove(); left.remove(); side.remove(); }
    }
    lend();
    if (w) win.dispatchEvent?.(new win.Event('resize'));
  };
  mm(PC_Q).addEventListener?.('change', apply);
  new win.MutationObserver(lend).observe(doc.body, { attributes: true, attributeFilter: ['data-tab'] });
  // 나중에 이 탭에 새로 붙는 칸도 가운데로 (자리 틀 밖으로 안 새게)
  new win.MutationObserver(ms => { if (on) for (const m of ms) for (const e of m.addedNodes) if (e.nodeType === 1 && e.parentNode === T && e !== top && e !== left && e !== side) move(e, left, moved); }).observe(T, { childList: true });
  apply();
  return { get on() { return on; }, apply };
}
