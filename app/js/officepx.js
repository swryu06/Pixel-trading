// 🎨 v228.206 귀여운 픽셀 사무실 테마 (⚙ 사무실 화면 → 픽셀 테마) — 방마다 팀이 있고 가운데가 회의실
//  office.js 의 진짜 상태(일하는 중 · 회의 · 말풍선 · 산책)를 읽어 그리기만 함 · 3D 자리(office.r3)에 끼움 · 매매 코드는 모름
//  그림은 모두 이 파일의 코드로 만든 오리지널
import { nameOf, roleOf } from './names.js';
import { LAB_STAFF, labStaff } from './lab.js';

export const W = 195, H = 358, TOP = 34; // 논리 칸 · TOP: 위 상태 줄 자리(px)
const OUT = '#2b2a3f', SK = '#ffdcb8', MO = 8, MX = 9;
// 방: 열쇠, 팀 색, 위 y, 왼쪽, 오른쪽, 문 x, [x, 앞줄?] 자리들, 바닥 두 색, 높이
export const ZONES = [
  ['ceo', '#a9762b', 0, 0, 74, 64, [[29], [53]], '#a8794f', '#9c6e46'], ['risk', '#2f8a57', 0, 72, 138, 129, [[86], [109], [86, 1], [109, 1]], '#a9bfb2', '#b2c7ba'], ['deb', '#c27718', 0, 136, 195, 185, [[151], [174]], '#cdbd9d', '#d5c6a8'],
  ['an1', '#1f8797', 97, 0, 62, 53, [[17], [40], [17, 1]], '#a3bcc4', '#acc5cc'], ['an2', '#3b68c0', 97, 60, 122, 70, [[82], [105], [105, 1]], '#a7b4d0', '#b0bdd8'], ['trade', '#d0405f', 97, 134, 195, 142, [[151], [176], [151, 1]], '#7f839c', '#878ba4'],
  ['tape', '#2f86b8', 193, 0, 47, 38, [[13], [35]], '#a5c0d1', '#aec9d9', 68],
  ['lab2', '#7a55bd', 273, 0, 72, 60, [[14], [36], [58], [14, 1], [36, 1]], '#b9aecf', '#c2b8d6'], ['lab', '#4d8f3c', 273, 83, 134, 114, [[97], [119], [97, 1]], '#b3c4a9', '#bccdb2'], ['stk', '#34549e', 273, 132, 195, 186, [[147], [169], [147, 1], [169, 1]], '#a3adc9', '#acb6d1'],
];
export const ROOM_KO = { ceo: '대표실', risk: '리스크팀', an1: '분석 1팀', an2: '분석 2팀', tape: '체결팀', deb: '토론팀', trade: '트레이딩룸', lab: '연구 1팀', lab2: '연구 2팀', stk: '주식팀' };
// 방마다 앉는 사람: [키, 옷 색, 머리 모양, 머리 색, 꾸밈] · 'lab:' 연구소 직원 · 'stk:' 주식팀 (이름은 진짜 이름표에서)
export const CREW_AT = {
  ceo: [['ACE', '#23283f', 0, '#5b3a2e', ''], ['CHIEF', '#c2627a', 1, '#a35a34', 'bow']],
  risk: [['NEUT', '#6f7787', 1, '#e8b347', 'glass'], ['AGGR', '#d8642c', 3, '#cf4f2a', ''], ['INSP', '#efe6d6', 2, '#513a5c', 'glass'], ['CONS', '#35506e', 0, '#3b3a50', '']],
  deb: [['BULL', '#c8392f', 3, '#35334a', 'band'], ['BEAR', '#2f5da8', 0, '#8a5a38', 'glass']],
  an1: [['SIM', '#4a7d4c', 5, '#6b5143', 'glass'], ['NOVA', '#d9a441', 0, '#8c5a35', 'cap'], ['VIBE', '#c95b3f', 3, '#bd7b38', 'head']],
  an2: [['TARO', '#3d5fa8', 3, '#3a3850', ''], ['DIANA', '#7a4f9c', 5, '#7f5236', ''], ['LEVI', '#2f3b52', 0, '#46507a', 'glass']],
  trade: [['DESK', '#ef8fae', 2, '#40344f', 'clip'], ['WATCH', '#4f5563', 3, '#45405a', 'head'], ['BGRD', '#4b4a9c', 0, '#8d96a8', 'cap']],
  tape: [['TAPE', '#d9b23a', 0, '#7d4d2f', 'head'], ['lab:fill', '#5f8f7a', 5, '#b0803f', '']],
  lab2: [['lab:report', '#8fb8d8', 0, '#3b3950', ''], ['lab:ref', '#3c3f46', 2, '#cf8b40', ''], ['lab:guard', '#d8a24a', 0, '#624636', 'cap'], ['lab:qual', '#e9a7b4', 4, '#d9728c', 'bow'], ['lab:cfg', '#a99bd8', 4, '#604b7e', '']],
  lab: [['lab:lead', '#f1efe6', 5, '#4c4864', 'glass'], ['lab:stop', '#f1efe6', 3, '#9a6a3c', ''], ['lab:acct', '#f1efe6', 4, '#bb733c', 'bow']],
  stk: [['stk:STK_CODE', '#2f7dc0', 0, '#a05c36', ''], ['stk:WATCH', '#4f5563', 3, '#45405a', 'head'], ['stk:STK_AI', '#b9d3ea', 4, '#4b4668', 'clip'], ['stk:DESK', '#ef8fae', 2, '#40344f', 'clip']],
};
const STK_KO = { STK_CODE: '태민', STK_AI: '아이' };
export const whoName = key => { const [g, id] = key.split(':'); return !id ? nameOf(g) : g === 'lab' ? labStaff(id)?.name || id : STK_KO[id] || nameOf(id); };
// 앉는 자리 [x, y, 앞줄?]
export function seatsOf() {
  const out = {};
  for (const z of ZONES) z[6].forEach(([x, f], i) => { const s = CREW_AT[z[0]][i]; if (s) out[s[0]] = { z, x, y: z[2] + (f ? 77 : z[0] === 'ceo' || z[6].length === 2 ? 41 : 38), f: !!f, i }; });
  return out;
}
// 회의 자리 (뒤 5 · 앞 3) · 정해진 사람이 먼저, 나머지는 빈자리
export const SLOTS = { ACE: [106, 222], INSP: [88, 222], CONS: [124, 222], NEUT: [70, 222], AGGR: [142, 222], BULL: [97, 246, 1], BEAR: [121, 246, 1], x: [73, 246, 1] };
const MT = Object.entries(SLOTS).map(([k, s]) => [k, ...s]);
export function takeSlot(k, taken) { return SLOTS[k] && k !== 'x' && !taken.has(k) ? k : ['x', 'ACE', 'AGGR', 'NEUT', 'CONS', 'INSP', 'BEAR', 'BULL'].find(s => !taken.has(s)) || null; }

// ── 걷는 길: 복도는 한 줄로 이어짐 (윗복도 → 세로 → 가운데 복도 → 세로 → 아랫복도) · 벽을 안 뚫음
const J = [[128, 91], [128, 187], [51, 187], [51, 269]];
const segOf = ([x, y]) => (y === 91 ? 0 : y === 187 ? 2 : y === 269 ? 4 : x === 128 ? 1 : 3);
export function hall(a, b) {
  const s = segOf(a), e = segOf(b), out = [];
  if (s < e) for (let i = s; i < e; i++) out.push(J[i]); else for (let i = s; i > e; i--) out.push(J[i - 1]);
  return [...out, b].map(p => p.slice());
}
// 장소 → 복도에서 들어가는 점들 (첫 점은 복도 위)
export function wayIn(goal, seat) {
  const [g, id] = goal.split(':');
  if (g === 'seat') { const { z, x, y, f } = seat, c = z[2] === 0 ? 91 : z[2] === 97 ? 187 : 269, fy = f ? y + 1 : y - 4; return [[z[5], c], [z[5], fy], [x, fy], [x, y]]; }
  if (g === 'meet') { const [x, y, bk] = SLOTS[id]; return [[51, 216], [60, 216], ...(bk ? [[60, y], [x, y]] : [[x, 216], [x, y]])]; }
  if (g === 'chat') return [[Math.min(190, +id + 9), +goal.split(':')[2]]];
  return [{ water: [22, 91], coffee: [92, 91], window: [165, 91], wc: [4, 187], door: [51, 205] }[g] || [92, 91]];
}
// 지금 있는 곳(들어온 길 in · 위치 x,y)에서 새 장소까지
export function route(x, y, inn, next) {
  const near = (() => { let b = 0, d = Infinity; inn.forEach((q, i) => { const l = Math.hypot(q[0] - x, q[1] - y); if (l < d) { d = l; b = i; } }); return b; })();
  const onHall = [91, 187, 269].includes(y) || ((x === 128 && y > 91 && y < 187) || (x === 51 && y > 187 && y < 269));
  const out = onHall ? [] : inn.slice(0, near + 1).reverse(), from = onHall ? [x, y] : inn[0];
  return [...out, ...hall(from, next[0]), ...next.slice(1)].map(q => q.slice());
}
// 진짜 상태 → 가고 싶은 곳 (순수 함수)
export function goalOf(k, o, { joined = false, seats = null } = {}) {
  if (!o) return 'seat';
  if (o.atMeet || o.atSell || o.atReview || joined) return 'meet';
  if (o.carry && o.carry.ph !== 'back') return 'door';
  if (o.away && o.away.phase !== 'back') {
    const w = o.away.spot === 'chat' && seats?.[o.away.with];
    return w ? `chat:${w.z[5]}:${w.z[2] === 0 ? 91 : w.z[2] === 97 ? 187 : 269}` : o.away.spot === 'chat' ? 'coffee' : o.away.spot;
  }
  return 'seat';
}

let c, T = 0, used = new Set(); // 그리는 동안만 씀 (한 번에 사무실 하나)
/* eslint-disable */
const R=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(x),Math.round(y),w,h)};
const O=(x,y,w,h,f,o=OUT)=>{R(x,y,w,h,o);R(x+1,y+1,w-2,h-2,f)};               // 네모
const K=(x,y,w,h,f,o=OUT)=>{R(x+1,y,w-2,h,o);R(x,y+1,w,h-2,o);R(x+1,y+1,w-2,h-2,f)}; // 모서리 한 칸 깎음
const sh=(h,k)=>{const n=parseInt(h.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(k>1?v+(255-v)*(k-1):v*k)));return`rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`};
const at=(dx,dy,f)=>()=>{c.save();c.translate(dx,dy);f();c.restore()};
const shadow=(x,y,w)=>R(x-(w>>1),y-1,w,2,'rgba(30,34,64,.22)');
// 사람 (머리 16칸)
function man(p,x,y,o={}){
 const [st,hc,ac]=p.look,hi=sh(hc,1.3),lo=sh(hc,.75);x=Math.round(x);const t=Math.round(y)-(o.stand?25:21)+(o.bob?1:0);
 if(o.stand){shadow(x,y,14);const s=o.step||0;R(x-4,y-4-(s>0?1:0),3,4,OUT);R(x+1,y-4-(s<0?1:0),3,4,OUT)}
 if(st===2&&!o.back){R(x-9,t+5,18,13,OUT);R(x-8,t+6,16,11,lo)}
 if(st===4)for(const d of[-1,1]){K(x+(d<0?-12:7),t+6,5,8,hc);R(x+(d<0?-8:7),t+6,1,2,'#ffd23f')}
 // 몸: 정장 윗옷
 const bh=o.stand?9:9;K(x-6,t+13,12,bh,p.cl);R(x-5,t+20,10,1,sh(p.cl,.78));
 if(!o.back){R(x-2,t+14,4,3,'#fff');R(x-1,t+15,2,4,p.i%3===1?'#fff':p.i%3?'#e04a4a':'#3f6fd0')}
 K(x-8,t+14,3,6,p.cl);K(x+5,t+14,3,6,p.cl);if(!o.back){R(x-7,t+18+(o.type?1:0),1,1,SK);R(x+6,t+18+(o.type?0:1),1,1,SK)}
 // 머리
 R(x-6,t,12,14,OUT);R(x-8,t+2,16,10,OUT);R(x-7,t+1,14,12,OUT);
 R(x-6,t+1,12,12,SK);R(x-7,t+2,14,10,SK);
 if(st===3){for(const a of[-6,-1,4]){R(x+a-1,t-2,4,3,OUT);R(x+a,t-1,2,3,hc)}}
 if(st===5){for(const a of[-7,-3,1,4]){R(x+a-1,t-2,5,4,OUT)}for(const a of[-7,-3,1,4])R(x+a,t-1,3,3,hc)}
 if(o.back){R(x-6,t+1,12,11,hc);R(x-7,t+2,14,9,hc);R(x-4,t+2,5,1,hi);R(x-6,t+10,12,1,lo);if(st===2){R(x-7,t+3,14,14,hc);R(x-8,t+4,1,12,OUT);R(x+7,t+4,1,12,OUT);R(x-7,t+17,14,1,OUT)}
 }else{
 R(x-6,t+1,12,4,hc);R(x-7,t+2,14,3,hc);R(x-7,t+5,1,3,hc);R(x+6,t+5,1,3,hc);
 if(st===0){R(x-6,t+5,5,1,hc);R(x+4,t+5,2,1,hc)}
 if(st===1){R(x-7,t+5,2,8,hc);R(x+5,t+5,2,8,hc);R(x-5,t+5,10,1,hc);R(x-8,t+5,1,9,OUT);R(x+7,t+5,1,9,OUT);R(x-7,t+13,2,1,OUT);R(x+5,t+13,2,1,OUT)}
 if(st===2){R(x-7,t+5,2,9,hc);R(x+5,t+5,2,9,hc);R(x,t+5,5,1,hc)}
 if(st===3){R(x-5,t+5,2,1,hc);R(x-1,t+5,2,1,hc);R(x+3,t+5,2,1,hc)}
 if(st===4){R(x-6,t+5,12,1,hc)}
 if(st===5){R(x-6,t+5,3,1,hc);R(x+1,t+5,3,1,hc)}
 R(x-4,t+2,4,1,hi);
 if(o.happy){for(const e of[-5,2]){R(x+e,t+8,1,1,OUT);R(x+e+1,t+7,1,1,OUT);R(x+e+2,t+8,1,1,OUT)}R(x-1,t+10,2,1,'#c5433f')}
 else{if(o.blink){R(x-5,t+8,2,1,OUT);R(x+3,t+8,2,1,OUT)}else for(const e of[-5,3]){R(x+e,t+7,2,3,OUT);R(x+e,t+7,1,1,'#fff')}R(x-1,t+11,2,1,'#b5604a')}
 R(x-6,t+10,2,1,'#ff9c94');R(x+4,t+10,2,1,'#ff9c94');
 if(ac==='glass'){for(const e of[-6,2]){R(x+e,t+6,4,1,'#5a5f80');R(x+e,t+10,4,1,'#5a5f80');R(x+e,t+7,1,3,'#5a5f80');R(x+e+3,t+7,1,3,'#5a5f80')}R(x-2,t+7,4,1,'#5a5f80')}
 if(ac==='band'){R(x-7,t+3,14,2,'#ee3f3f');R(x-1,t+3,2,2,'#fff')}
 if(ac==='clip'){R(x-6,t+3,3,2,'#ffd23f')}}
 if(ac==='bow'){K(x+1,t-2,4,4,'#ff6f91');K(x+5,t-2,4,4,'#ff6f91')}
 if(ac==='head'){R(x-6,t-1,12,1,OUT);K(x-9,t+5,3,5,'#e95d4f');K(x+6,t+5,3,5,'#e95d4f')}
 if(ac==='cap'){R(x-7,t-1,14,6,OUT);R(x-6,t,12,4,'#4a9cc4');if(!o.back){R(x-9,t+4,12,1,OUT)}}
}
// ⚖ v228.235 청문회 화면도 같은 직원 도트를 씀 (그리는 동안만 c 를 빌림)
export const drawMan=(ctx,p,x,y,o={})=>{const c0=c;c=ctx;try{man(p,x,y,{...o,blink:p.blink})}finally{c=c0}};
const cup=(x,y,f)=>{O(x,y,4,5,f);R(x+4,y+1,1,2,OUT);if(Math.sin(T*3+x)>0)R(x+1,y-2,1,1,'#fff')};
const chair=(x,y,f='#4a5170')=>{K(x-8,y-15,16,15,f);R(x-6,y-13,12,1,sh(f,1.25))};
function screen(x,y,w,h,q,line){O(x,y,w,h,'#1d2440');if(line){let v=h/2;for(let i=1;i<w-2;i++){v=Math.max(2,Math.min(h-3,h/2+Math.sin(i*.6+q+Math.floor(T))*h*.25));R(x+i,y+v,1,1,'#58e0a0')}}else for(let i=0;i<(w-3)/3;i++){const a=Math.floor(T*.7),v=Math.sin(i*.9+q+a*.6)*.5+.5,u=Math.sin(i*1.7+q+a)>0;R(x+2+i*3,y+2+Math.round(v*(h-8)),2,4,u?'#ff5a5a':'#4f94ff')}}
function desk(p){
 const x=p.sx,y=p.sy,tr=p.k==='trade',ceo=p.k==='ceo',top=ceo?'#a5653a':'#ecc79a',fr=ceo?'#7a4427':'#cf9f6c';shadow(x,y+12,23);
 O(x-11,y-2,22,14,fr);R(x-10,y-1,20,4,top);R(x-10,y-1,20,1,sh(top==='#a5653a'?'#a5653a':'#ecc79a',1.35));R(x-10,y+3,20,1,sh(fr,.8));
 // 모니터 뒷면 · 받침
 R(x+6,y-1,3,2,OUT);K(x+2,y-9,10,8,'#59617f');R(x+3,y-8,8,1,'#7a83a5');R(x+6,y-6,2,2,p.i%2?'#ffd23f':'#58e0a0');
 if(tr){R(x-8,y-1,3,2,OUT);K(x-12,y-9,10,8,'#59617f');R(x-11,y-8,8,1,'#7a83a5');R(x-8,y-6,2,2,'#ff5a5a')}
 else{const k=p.i%4;if(k===0)cup(x-10,y-5,'#fff');if(k===1){R(x-10,y-3,6,4,OUT);R(x-9,y-3,4,3,'#fff');R(x-8,y-2,2,1,'#8a90ab')}if(k===2){R(x-10,y-4,6,2,'#d0405f');R(x-10,y-2,6,2,'#3b68c0');R(x-10,y,6,1,'#fff')}if(k===3)cup(x-10,y-5,'#e95d4f')}
 R(x-4,y,6,2,'#e8ecf5');R(x-4,y+1,6,1,'#aab2c8'); // 자판
}
const plant=(x,y)=>{shadow(x,y,9);K(x-4,y-7,8,7,'#f4f6fa');R(x-3,y-3,6,2,'#c9d1df');const s=Math.sin(T+x)>.7?1:0;for(const[a,b,w,h]of[[-6+s,-14,5,6],[1+s,-15,5,7],[-3+s,-19,6,12]]){K(x+a,y+b,w,h,'#3f9a57');R(x+a+1,y+b+1,1,h-3,'#7fd08a')}};
const notes=(x,y)=>{R(x,y,3,3,'#ffd23f');R(x+4,y+1,3,3,'#ff8fa6');R(x+1,y+5,3,3,'#8fd8ff')};

const laptop=(x,y,q)=>{K(x-6,y-8,12,8,'#59617f');R(x-5,y-7,10,6,'#1d2440');for(let i=0;i<4;i++){const v=Math.round(Math.sin(i*1.9+q+Math.floor(T*.7))*1.4);R(x-4+i*2,y-5+v,1,3,(i+q)%2?'#ff5a5a':'#58e0a0')}};
// 앞줄 책상 (등이 보이는 자리)
function desk2(p){const x=p.sx,y=p.sy;R(x-11,y-28,22,1,OUT);O(x-11,y-28,22,13,'#cf9f6c');R(x-10,y-27,20,9,'#ecc79a');laptop(x,y-19,p.i);if(p.i%2)cup(x+6,y-24,'#fff');else{R(x+6,y-22,4,3,'#fff');R(x+7,y-21,2,1,'#8a90ab')}}
const back=(x,y)=>{shadow(x,y+3,13);K(x-7,y-10,14,11,'#4a5170');R(x-5,y-8,10,1,'#6a7296');R(x-1,y+1,2,2,OUT)};
const win=(x,y,w,h)=>{O(x,y,w,h,'#8cc9ee');R(x+1,y+h-8,w-2,7,'#b8e0f5');for(let a=1,i=0;a<w-6;a+=6,i++){const u=5+(i*7+x)%8,f=['#7c8fbd','#5f75a8','#93a4cb'][i%3];R(x+a,y+h-1-u,5,u,f);for(let v=y+h+1-u;v<y+h-2;v+=3){R(x+a+1,v,1,1,'#ffe59a');R(x+a+3,v,1,1,(v+i)%2?'#ffe59a':f)}}R(x+(w>>1),y,1,h,OUT);R(x+1,y+1,w-2,1,'#fff')};
const tile=(a,t,w,h,n,f)=>{for(let y=t,j=0;y<t+h;y+=n,j++)for(let x=a,i=0;x<a+w;x+=n,i++)if((i+j)%2)R(x,y,Math.min(n,a+w-x),Math.min(n,t+h-y),f)};
const WC='#f3f0ea',CAP='#c9cfdb';
// 방 하나: 바닥 → 뒷벽 → 옆벽 → 앞쪽 낮은 벽과 문
function rm(z){const[k,f,t,a,b,dx,,f1,f2,h=84]=z,w=b-a,wd=k==='ceo';
 R(a,t,w,h,OUT);R(a+2,t+1,w-4,h-2,f1);if(wd)for(let y=t+26;y<t+82;y+=5){R(a+2,y,w-4,1,f2);for(let x=a+8+(y%2)*9;x<b-3;x+=18)R(x,y,1,Math.min(5,t+80-y),f2)}else tile(a+2,t+24,w-4,h-25,9,f2);
 R(a+2,t+1,w-4,2,CAP);R(a+2,t+3,w-4,21,wd?'#c39a69':WC);if(wd)for(let x=a+7;x<b-3;x+=7)R(x,t+3,1,20,'#ab814f');R(a+2,t+23,w-4,1,sh(f,.9));R(a+2,t+24,w-4,2,'rgba(30,34,64,.16)');
 if(t===0){if(k==='ceo')win(24,8,46,13);else if(k==='risk')win(a+5,8,w-10,13);else win(a+4,8,w-8,13)}
}
function front(z){const[k,f,t,a,b,dx,,f1,,h=84]=z,y=t+h-5;
 // 유리 벽
 for(const[p,q]of[[a,dx-7],[dx+7,b]]){if(q-p<2)continue;R(p,y,q-p,6,OUT);R(p+1,y+1,q-p-2,4,'#c3e0ee');R(p+1,y+1,q-p-2,1,'#eef8fc');R(p+1,y+4,q-p-2,1,sh(f,1.1));for(let x=p+5;x<q-5;x+=13)R(x,y+2,4,1,'#fff')}
 R(dx-7,y,14,6,f1);R(dx-7,y+5,14,1,sh('#d9dee7',.85));
 // 열린 문짝
 R(dx-8,y-10,3,15,OUT);R(dx-7,y-9,1,13,'#c98d52');R(dx-7,y-2,1,1,'#ffd23f')}
function room(){
 // 복도
 R(0,0,W,H,'#d9dee7');tile(0,0,W,H,8,'#d1d7e2');
 for(const z of ZONES)rm(z);
 // 탕비실 · 서버실 바닥과 벽
 {R(161,193,34,68,OUT);R(162,194,32,66,'#5b6382');tile(162,207,32,53,6,'#636b8b');R(162,194,32,2,CAP);R(162,196,32,11,'#7c86a8')}
 c.save();c.translate(MX,MO);
 R(46,190,104,57,OUT);R(47,191,102,55,'#8791ab');for(let x=47,i=0;x<149;x+=6,i++)for(let y=191,j=0;y<246;y+=6,j++)if((i+j)%2)R(x,y,Math.min(6,149-x),Math.min(6,246-y),'#919bb4');
 R(47,191,102,9,'#cfe6f2');R(47,191,102,1,'#fff');for(const x of[46,72,120,149])R(x,190,1,11,OUT);R(47,200,102,1,OUT);O(83,188,28,12,'#fff');R(85,190,10,1,'#8a90ab');R(85,193,4,4,'#4f94ff');R(90,191,4,6,'#ff5a5a');R(97,192,11,1,'#8a90ab');R(97,195,8,1,'#8a90ab');
 R(46,201,2,13,'#8791ab');c.restore();
}
const sofa=(x,y,w,f)=>{shadow(x+(w>>1),y+13,w);K(x,y,w,13,sh(f,.85));K(x+3,y+5,w-6,7,f);R(x+(w>>1),y+6,1,5,sh(f,.8));K(x-1,y+4,4,9,f);K(x+w-3,y+4,4,9,f)};
const rtable=(x,y,w=16)=>{shadow(x,y+4,w);R(x-1,y-2,2,6,OUT);K(x-(w>>1),y-6,w,6,'#dba86a');R(x-(w>>1)+2,y-5,w-4,1,'#f3cd97')};
const files=(x,y)=>{shadow(x+5,y,11);O(x,y-20,11,20,'#8f9ab3');for(let r=0;r<3;r++){R(x+2,y-18+r*6,7,5,'#a9b4ca');R(x+4,y-16+r*6,3,1,OUT)}};
const books=(x,y,w)=>{shadow(x+(w>>1),y,w);O(x,y-24,w,24,'#a9733f');for(let r=0;r<3;r++){R(x+1,y-22+r*7,w-2,6,'#6b4425');for(let i=0;i*3<w-3;i++)R(x+2+i*3,y-21+r*7+(i+r)%2,2,5-(i+r)%2,['#e95d4f','#ffd23f','#3b68c0','#58b07a','#fff'][(i+r)%5])}};
const props=[
 // 대표실: 책장 · 응접 소파
 [28,()=>books(4,28,15)],[70,()=>sofa(7,58,24,'#5b7a9c')],[72,()=>{rtable(42,70,15);cup(39,59,'#fff')}],[44,()=>plant(9,49)],
 // 리스크팀: 서류함
 [30,()=>files(122,30)],[52,()=>plant(130,53)],
 // 토론팀: 화이트보드 · 둥근 탁자
 [74,()=>{shadow(150,76,22);R(142,71,1,5,OUT);R(159,71,1,5,OUT);O(140,56,22,16,'#fff');R(142,58,7,1,'#e04a4a');R(142,61,8,1,'#8a90ab');R(142,64,6,1,'#8a90ab');R(151,57,1,14,'#c9d1df');R(153,58,7,1,'#3b68c0');R(153,61,6,1,'#8a90ab')}],
 // 분석 1팀: 티브이 · 책장 / 분석 2팀: 그래프 · 서류함
 [120,()=>{O(44,107,15,10,'#1d2440');R(45,108,13,5,'#4f94ff');R(45,113,13,3,'#e04a4a');R(47,114,7,1,'#fff')}],[120,()=>notes(4,108)],[172,()=>books(30,172,14)],
 [120,()=>{O(64,107,13,11,'#fff');R(66,114,2,2,'#3b68c0');R(69,111,2,5,'#58b07a');R(72,109,2,7,'#e95d4f')}],[172,()=>files(80,172)],
 // 트레이딩룸: 벽 전체 시세판 · 상황 탁자
 [120,()=>{screen(138,106,18,13,3);screen(156,106,18,13,6,1);screen(174,106,18,13,9)}],[168,()=>{shadow(171,171,34);O(155,157,33,13,'#59617f');R(156,158,31,8,'#6d7697');screen(158,159,13,7,2,1);screen(173,159,13,7,5,1)}],
 // 체결팀: 전광판 / 연구 2팀: 점검표 / 연구 1팀: 냉장고 / 주식팀: 시계 · 화분
 [214,()=>screen(5,202,37,12,7)],[296,()=>{O(4,283,9,12,'#fff');for(let r=0;r<3;r++){R(6,285+r*3,1,1,r<2?'#58b07a':'#e95d4f');R(8,285+r*3,3,1,'#8a90ab')}}],
 [345,()=>{shadow(126,347,11);O(121,323,11,24,'#f4f6fa');R(122,331,9,1,'#8a90ab');R(129,326,1,3,OUT);R(129,333,1,4,OUT)}],
 [296,()=>{K(184,284,8,8,'#fff');R(188,285,1,3,OUT);R(188,288,2,1,OUT)}],[330,()=>plant(187,329)],
 [254,()=>{for(const x of[163,178]){O(x,212,14,42,'#2f3654');for(let r=0;r<8;r++){const v=214+r*4+(r>>2);R(x+2,v,10,3,'#454e74');R(x+3,v+1,1,1,Math.sin(T*5+r*2+x)>0?'#58e0a0':'#2a7a58');R(x+5,v+1,1,1,Math.sin(T*4+r*3+x)>.3?'#ffd23f':'#7a6a2a');R(x+8,v+1,3,1,'#6c76a0')}}}],
 // 회의 탁자 · 의자 · 앞쪽 유리
 [222,at(MX,MO,()=>{for(const m of MT)if(!m[3])chair(m[1],213,'#3d4668')})],
 [232,at(MX,MO,()=>{shadow(97,229,88);O(53,213,88,15,'#a9733f');R(54,214,86,8,'#dba86a');R(54,214,86,1,'#f3cd97');for(const x of[60,78,96,114,131]){R(x,216,5,4,'#fff');R(x+1,217,3,1,'#8a90ab')}K(88,217,5,3,OUT);cup(107,214,'#fff')})],
 [248,at(MX,MO,()=>{for(const m of MT)if(m[3]&&!used.has(m[0]))chair(m[1],243,'#3d4668')})],
 [255.5,at(MX,MO,()=>{R(46,239,104,8,'rgba(207,232,246,.55)');R(46,238,104,1,OUT);R(46,246,104,1,OUT);for(let x=52;x<146;x+=22){R(x,241,6,1,'#fff');R(x-1,243,4,1,'#fff')}for(const x of[46,80,115,149])R(x,236,1,11,OUT)})],
];
function drawCat(cat){const x=Math.round(cat.x),y=Math.round(cat.y),s=!cat.path.length&&cat.home,l=cat.d||1,f='#ffb45c';
 if(s){K(x-6,y-12,14,7,f);R(x+2,y-11,1,3,'#d9853a');R(x+5,y-11,1,3,'#d9853a');K(x-9,y-14,9,8,f);R(x-9,y-16,2,3,OUT);R(x-2,y-16,2,3,OUT);R(x-7,y-10,2,1,OUT);R(x-3,y-10,2,1,OUT);if(Math.floor(T)%3){R(x+1,y-20,3,1,OUT);R(x+2,y-19,1,1,OUT);R(x+1,y-18,3,1,OUT)}return}
 shadow(x,y,11);const k=cat.path.length&&Math.sin(T*12)>0?1:0;R(x-4,y-2,1,2,OUT);R(x+3,y-2+k,1,2-k,OUT);K(x-6,y-8,12,7,f);R(x-1,y-7,1,3,'#d9853a');R(x+1,y-7,1,3,'#d9853a');R(x-l*7,y-12,1,6,OUT);const h=x+l*4;K(h-4,y-13,9,8,f);R(h-4,y-15,2,3,OUT);R(h+3,y-15,2,3,OUT);R(h-2,y-10,1,2,OUT);R(h+2,y-10,1,2,OUT)}
function drawBot(bot){const x=Math.round(bot.x),y=Math.round(bot.y);shadow(x,y+1,12);K(x-6,y-6,12,6,'#fff');R(x-3,y-4,1,2,'#3b68c0');R(x+2,y-4,1,2,'#3b68c0');R(x-5,y-2,10,1,'#aab2c8');if(Math.sin(T*6)>0)R(x-bot.d*8,y,1,1,'#7b869e')}


// 🎨 office.r3 자리에 끼우는 그림 · opt: { onLab(id), onStk(id), held() → 산 코인이 있는 직원 키 }
export function createPx(office, host, { onLab = null, onStk = null, held = null } = {}) {
  const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; };
  const root = el('div', 'pxhost'), box = el('div', 'pxbox'), cv = el('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '팀마다 방이 있고 가운데 회의실이 있는 픽셀 사무실');
  box.append(cv); root.append(box); host.insertBefore(root, office.ov); host.classList.add('pxc');
  const slow = !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  const seats = seatsOf(), P = [], by = {}, bot = { x: 97, y: 269, d: 1 }, cat = { x: 178, y: 215, path: [], home: true, t: 0 };
  let sel = null, slots = {}, joined = new Set(), acc = 1, tm = 0, dead = false, hold = new Set(), heldAt = -1e9;
  const tag = (cls, x, y, t, bg) => { const e = el(cls === 'n' ? 'button' : 'div', cls); if (cls === 'n') e.type = 'button'; e.style.left = x / W * 100 + '%'; e.style.top = y / H * 100 + '%'; if (bg) e.style.background = bg; if (cls === 'n') e.append(el('b', '', t)); else e.textContent = t; box.append(e); return e; };
  for (const z of ZONES) for (const [key, cl, ...look] of CREW_AT[z[0]]) {
    const s = seats[key]; if (!s || office.goneK?.has(key)) continue; // 🧹 v228.284 할 일이 없어진 직원
    const p = { key, k: z[0], cl, look, i: P.length, ph: P.length * 1.7 % 5, sx: s.x, sy: s.y, x: s.x, y: s.y, f: s.f, seat: true, goal: 'seat', inn: wayIn('seat', s), path: [] };
    P.push(p); by[key] = p;
  }
  for (const z of ZONES) tag('z', (z[3] + z[4]) / 2, z[2] + 5, ROOM_KO[z[0]], z[1]);
  tag('z', 178, 198, '서버실', '#3d4668');
  for (const p of P) {
    p.el = tag('n', p.sx, p.sy + (p.f ? 4 : 13), whoName(p.key));
    const [g, id] = p.key.split(':'), ro = !id ? roleOf(g) : g === 'lab' ? labStaff(id)?.role : ROOM_KO.stk; p.el.setAttribute('aria-label', `${whoName(p.key)} ${ro || ''}`);
    p.el.onclick = e => { e.stopPropagation(); sel = p; p.selT = T + 2; if (!id) office.tapWho(g); else if (g === 'lab') onLab?.(id); else onStk?.(STK_KO[id] ? id : 'STK_CODE'); };
  }
  cv.addEventListener('click', e => { if (office.onBoard && api.boardHit(e.clientX, e.clientY)) office.onBoard(); });
  const off = document.createElement('canvas'), bg = document.createElement('canvas'); for (const x of [off, bg]) { x.width = W; x.height = H; }
  const oc = off.getContext('2d'), g = cv.getContext('2d'); c = bg.getContext('2d'); room();
  let lk = '', k1 = 2;
  // 점 크기를 화면 점에 딱 맞춤 (흐리지 않게)
  const size = () => { const d = globalThis.devicePixelRatio || 1, full = Math.min(root.clientWidth, 585); if (!full) return; const f = Math.floor(full * d / W), snap = f * W / d >= full * .95, k = snap ? f : Math.ceil(full * d / W), q = k + '|' + full; if (q === lk) return; lk = q; cv.width = W * k; cv.height = H * k; const w = snap ? f * W / d : full; box.style.width = w + 'px'; k1 = w / W; for (const b of Object.keys(office.bubbles)) office.place(b); };
  function plan() { // 진짜 상태 → 자리
    const O = office.people, on = ['BULL', 'BEAR', 'INSP', 'ZEN'].some(k => O[k]?.atMeet);
    if (!on) joined.clear(); else for (const k of ['ACE', 'AGGR', 'NEUT', 'CONS']) if (O[k]?.busy) joined.add(k); // 결정·리스크 차례가 오면 회의실로 (회의가 끝날 때까지)
    for (const p of P) {
      if (p.key.includes(':')) continue;
      const o = O[p.key]; let w = goalOf(p.key, o, { joined: joined.has(p.key), seats });
      if (w === 'meet') { const s = slots[p.key] || takeSlot(p.key, new Set(Object.values(slots))); if (s) { slots[p.key] = s; w = 'meet:' + s; } else w = 'seat'; }
      else delete slots[p.key];
      if (w === p.goal) continue;
      const nx = wayIn(w, seats[p.key]); p.path = route(p.x, p.y, p.inn, nx); p.inn = nx; p.goal = w; p.seat = false;
    }
  }
  const step = (p, v) => { let d = v; while (p.path.length && d > 0) { const [a, b] = p.path[0], dx = a - p.x, dy = b - p.y, l = Math.hypot(dx, dy); if (l <= d) { p.x = a; p.y = b; p.path.shift(); d -= l; } else { p.x += dx / l * d; p.y += dy / l * d; if (dx) p.d = Math.sign(dx); d = 0; } } };
  function draw() {
    c = oc; used = new Set(P.filter(p => p.goal.startsWith('meet') && !p.path.length).map(p => p.goal.slice(5)));
    c.drawImage(bg, 0, 0);
    const L = props.slice(); for (const z of ZONES) L.push([z[2] + 83.5, () => front(z)]);
    for (const p of P) {
      const o = office.people[p.key], mv = p.path.length > 0, bl = (T + p.ph) % 4.2 < .15, busy = !!o?.busy, re = o && office.reaction?.(p.key)?.kind, happy = (p === sel && p.selT > T) || re === 'cheer' || re === 'clap', at = p.goal.startsWith('meet') && !mv, bk = at && !!SLOTS[p.goal.slice(5)][2];
      L.push(p.f ? [p.sy - 22, () => desk2(p)] : [p.sy + 1, () => desk(p)]);
      const bob = Math.sin(T * (busy ? 5 : 2) + p.ph) > .4;
      if (p.seat) { L.push([p.sy, () => { if (p.f) { man(p, p.sx, p.sy, { back: true, bob }); back(p.sx, p.sy); } else { chair(p.sx, p.sy - 1); man(p, p.sx, p.sy, { bob, blink: bl, type: Math.sin(T * (busy ? 14 : 5) + p.ph * 3) > 0, happy }); } }]); continue; }
      L.push([p.sy - 1, () => (p.f ? back(p.sx, p.sy) : chair(p.sx, p.sy - 1))]);
      if (o?.hidden && !mv) continue; // 🚶 밖에 나감
      L.push([p.y + (at && !bk ? .5 : 0), () => {
        man(p, p.x, p.y, { stand: !at || bk, bob: mv && Math.sin(T * 14) > 0, step: mv ? Math.sin(T * 14) : 0, blink: bl, back: bk || (mv && p.path[0][1] < p.y - 1), happy });
        if (mv && (o?.carry || o?.memo)) { R(p.x + 4, p.y - 11, 6, 7, OUT); R(p.x + 5, p.y - 10, 4, 5, '#fff'); }
        if (bk) K(p.x - 7, p.y - 9, 14, 11, '#3d4668');
      }]);
    }
    L.push([cat.home && !cat.path.length ? 254.2 : cat.y < 262 ? 254.3 : cat.y, () => drawCat(cat)], [bot.y, () => drawBot(bot)]);
    L.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
    size(); g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, cv.width, cv.height);
  }
  function tags() { // 이름표: 일하는 중 노랑 · 산 코인 있음 빨강 · 작동 불빛 점 · 쉬는 연구원 흐리게
    if (T - heldAt > 2) { heldAt = T; try { hold = new Set(held?.() || []); } catch { hold = new Set(); } }
    for (const p of P) {
      const [gp, id] = p.key.split(':'), o = office.people[p.key], st = gp === 'lab' && labStaff(id)?.status;
      const cls = 'n' + (o?.busy ? ' on' : hold.has(p.key) ? ' has' : '') + (st === 'off' ? ' dim' : st === 'warn' ? ' has' : '') + (!id && office.lightOf?.(gp) ? ' l-' + office.lightOf(gp) : '');
      if (p.cls !== cls) p.el.className = p.cls = cls;
    }
  }
  const boardRect = () => { const r = cv.getBoundingClientRect(), k = r.width / W; return { l: r.left + (MX + 80) * k, r: r.left + (MX + 114) * k, t: r.top + (MO + 184) * k, b: r.top + (MO + 201) * k }; };
  const api = {
    skin: 'room', who: P, seats,
    frame(dt) {
      if (dead) return; acc += Math.min(200, dt) / 1000; if (acc < 1 / 12) return; // 초당 12번 (배터리)
      const d = Math.min(.2, acc); acc = 0; tm += slow ? d / 8 : d; T = tm;
      plan();
      for (const p of P) if (p.path.length) {
        step(p, d * (slow ? 5000 : p.goal.startsWith('meet') ? 80 : 60));
        if (!p.path.length && p.goal === 'seat') { p.seat = true; p.x = p.sx; p.y = p.sy; }
        if (office.bubbles[p.key]?.classList.contains('show')) office.place(p.key);
      }
      bot.x += bot.d * d * 8; if (bot.x > 182) bot.d = -1; if (bot.x < 12) bot.d = 1;
      cat.t += d; if (!cat.path.length && cat.t > 14) { cat.t = 0; cat.path = cat.home ? [[157, 269], [97, 269], [43, 269]] : [[97, 269], [157, 269], [178, 215]]; if (cat.home) cat.y = 269; cat.home = !cat.home; }
      step(cat, d * 20); draw(); tags();
    },
    anchor(k) { const p = by[k] || by.INSP || by.ACE; return { x: (cv.offsetLeft + box.offsetLeft) + p.x * k1, y: TOP + (p.y - (p.seat ? 23 : 27)) * k1, h: (p.f ? 28 : 40) * k1 }; },
    boardPoint() { const b = boardRect(); return { x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 }; },
    boardHit(x, y) { const b = boardRect(); return x >= b.l && x <= b.r && y >= b.t && y <= b.b; },
    walking: k => !!by[k]?.path.length,
    rushing: () => P.some(p => p.path.length && p.goal.startsWith('meet')),
    at: (k, key) => { const p = by[k]; return !p || (key === 'seat' ? p.seat : !p.path.length); },
    destroy() { dead = true; root.remove(); host.classList.remove('pxc'); },
  };
  plan(); for (const p of P) if (p.path.length) { step(p, 1e6); p.seat = p.goal === 'seat'; } // 켤 때는 바로 그 자리에
  size();
  return api;
}
