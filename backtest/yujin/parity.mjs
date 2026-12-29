import fs from 'node:fs'; const W=await import('/home/user/Pixel-trading/app/js/yjswing.js'); const B='/tmp/claude-0/s/143030396908/scratchpad/yjbt/';
const D={}; for(const f of fs.readdirSync(B+'d1')){ if(!f.startsWith('S_KR')&&f!=='E_KR_069500.KS.json')continue; const b=JSON.parse(fs.readFileSync(B+'d1/'+f)).map(x=>[new Date(x[0]*1e3+9*36e5).toISOString().slice(0,10),x[1],x[2],x[3],x[4],x[5]/x[4]]); D[f.startsWith('E')?'K':f.slice(5,11)]={bars:b}; }
const {t,days}=JSON.parse(fs.readFileSync(B+'ref.json')),pos=new Map(days.map((d,i)=>[d,i])); let same=0,diff=[];
const cut=(b,p)=>{const i=b.findIndex(x=>x[0]>p);const e=i<0?b.length:i;return b.slice(Math.max(0,e-100),e)};
for(const [d,s] of t){const p=days[pos.get(d)-1]; const DD=Object.fromEntries(Object.entries(D).map(([k,x])=>[k,{bars:cut(x.bars,p)}])); const m=W.yjwMarket(DD.K.bars,p),r=W.yjwRank(DD,p,['069500','229200'])[0]; if(m?.up&&r?.sym===s.slice(0,6))same++; else diff.push([d,s,m?.up,r?.sym]);}
console.log('같음',same,'/',t.length,diff.slice(0,8));
