// 🎨 v228.228 실험실 친구들 (직접 그린 12칸 도트 · 글자 그림 → SVG)
//  K 테두리 · A 몸 · B 밝은 몸 · W 흰자 · E 눈 · C 포인트
const ART = [
  ['로봇', ['.....CC.....', '.....KK.....', '..KKKKKKKK..', '..KBBBBBBK..', '..KWEBBWEK..', '..KBBBBBBK..', '..KBKKKKBK..', '..KKKKKKKK..', '.CKAAAAAAKC.', '.CKACAACAKC.', '..KAAAAAAK..', '..KK....KK..']],
  ['고양이', ['.K......K...', '.KKK..KKK...', '.KACKKCAK...', '.KAAAAAAK...', '.KEAAAAEK.K.', '.KAACCAAK.KK', '.KKAAAAKK.AK', '..KBBBBAKKAK', '..KBBBBAAAK.', '..KBBBBAAK..', '..KAKKAAK...', '..KK..KKK...']],
  ['슬라임', ['............', '............', '.....KK.....', '....KBBK....', '...KBBAAK...', '..KBAAAAAK..', '.KBEAAAEAAK.', '.KAEAAAEAAK.', 'KAAAKKAAAAAK', 'KACAAAAACAAK', 'KAAAAAAAAAAK', '.KKKKKKKKKK.']],
  ['부엉이', ['.K........K.', '.KK......KK.', '.KAKKKKKKAK.', '.KWWWKKWWWK.', '.KWEWCCWEWK.', '.KWWWCCWWWK.', '.KAAAKKAAAK.', 'KAKBBBBBBKAK', 'KAKBABBABKAK', '.KKBBBBBBKK.', '..KKKKKKKK..', '...CC..CC...']],
  ['유령', ['...KKKKKK...', '..KBBBBBBK..', '.KBBBBBBBBK.', '.KBEEBBEEBK.', '.KBEEBBEEBK.', '.KBCBBBBCBK.', '.KBBBKKBBBK.', '.KBBBBBBBBK.', '.KABBBBBBAK.', '.KAABBBBAAK.', '.KAKAAKAAKK.', '..K.KK.KK...']],
  ['개구리', ['..KK....KK..', '.KWEK..KEWK.', '.KWWKKKKWWK.', '.KAAAAAAAAK.', 'KAAAAAAAAAAK', 'KACKAAAAKCAK', 'KAAAKKKKAAAK', '.KAAAAAAAAK.', '..KBBBBBBK..', '.KABBBBBBAK.', 'KAAKBBBBKAAK', 'KKKKKKKKKKKK']],
  ['곰', ['..KK....KK..', '.KACK..KCAK.', '.KAAKKKKAAK.', '.KAAAAAAAAK.', '.KAEAAAAEAK.', '.KAABKKBAAK.', '.KAABBBBAAK.', '..KKAAAAKK..', '.KAACCCCAAK.', '.KAABBBBAAK.', '..KAABBAAK..', '..KKK..KKK..']],
  ['버섯', ['...KKKKKK...', '..KAAWWAAK..', '.KAAAWWAAAK.', 'KAWWAAAAWWAK', 'KAWWAAAAWWAK', 'KAAAAAAAAAAK', '.KKKKKKKKKK.', '..KBEBBEBK..', '..KBBBBBBK..', '..KBCKKCBK..', '..KBBBBBBK..', '...KKKKKK...']],
];
const PAL = [['#e58a4e', '#ffd9b0', '#e5484d'], ['#5b9be0', '#cfe4fb', '#ffcf4a'], ['#58b87a', '#cdeed8', '#ff8fa3'], ['#a884dc', '#e6daf8', '#ffcf4a'], ['#e0a93b', '#ffeebd', '#d9663c'], ['#e47c98', '#ffdbe4', '#5b9be0'], ['#4fb3b0', '#cdeeec', '#e58a4e']], RIP = ['#a39a92', '#ddd6ce', '#857c74'];
const WORD = { dip: '줍줍', trend: '달리는', brk: '점프하는', sup: '버티는', book: '호가 보는', mkt: '눈치 빠른', desk: '야무진', sqzh: '웅크린', hunt: '사냥하는', meet: '수다쟁이', rev: '되살아난' };
const SEQ = ['st', 'ema', 'stoch', 'bb', 'wall', 'macd', 'box', 'adx', 'ichi', 'vwap', 'rsi', 'hh', 'flow', 'desk', 'sqz', 'vol', 'vp', 'sup', 'hunt', 'disp', 'upb', 'meet', 'retest', 'up3', 'sqzh', 'v:of', 'v:ab', 'v:bi', 'v:wp', 'v:cv', 'v:vw', 'v:cvd', 'v:orb', 'v:fp', 'v:uplead', 'v:flow', 'tg100', 'min06', 'rr12', 'ts20', 'half', 'kelly', 'insp', 'inspRule', 'inspGray', 'aceCode', 'voteEsc', 'h1', 'h2', 'h3', 'b1', 'b2', 'b3', 'b4', 'protRel'];
const at = id => { const i = SEQ.indexOf(id); return i >= 0 ? i : [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0); };
const MEM = new Map();
export function zlArt(id, fam = '') {
  const k = `${id}|${fam === 'rip'}`; if (MEM.has(k)) return MEM.get(k);
  const i = at(id), g = ART[i % ART.length][1], [A, B, C] = fam === 'rip' ? RIP : PAL[(i + Math.floor(i / ART.length)) % PAL.length], P = { K: '#2b2420', A, B, C, W: '#fff', E: fam === 'rip' ? '#857c74' : '#2b2420' };
  let h = ''; g.forEach((r, y) => { for (let x = 0; x < r.length;) { const c = r[x]; let w = 1; while (r[x + w] === c) w++; if (P[c]) h += `<path fill="${P[c]}" d="M${x} ${y}h${w}v1h-${w}z"/>`; x += w; } });
  const s = `<svg class="za" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${h}</svg>`; MEM.set(k, s); return s;
}
export const zlNick = (id, fam) => `${WORD[fam] || '꼼꼼한'} ${ART[at(id) % ART.length][0]}`;
