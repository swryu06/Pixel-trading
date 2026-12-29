# 국장 20일 강세 5일 보유: 순서대로 한 번에 하나 · 손절 폭 비교 (시작일 5가지 평균)
import json,os,numpy as np,pandas as pd
D={}
for f in os.listdir('d1'):
    if not f.startswith('S_KR'): continue
    b=pd.DataFrame(json.load(open('d1/'+f)),columns=list('tohlcv')); b.index=pd.to_datetime(b.t,unit='s',utc=True).dt.tz_convert('Asia/Seoul').dt.strftime('%Y-%m-%d'); D[f[5:-5]]=b[~b.index.duplicated()]
ix=sorted(set().union(*[set(d.index) for d in D.values()])); P={c:pd.DataFrame({s:d[c] for s,d in D.items()}).reindex(ix) for c in 'ohlcv'}; o,h,l,c,v=[P[x] for x in 'ohlcv']
z=(c/c.shift(20)-1).where((v.rolling(20).mean().rank(axis=1,ascending=False)<=30)&c.shift(60).notna()); COST=.0045
for lab,flt in (('상위20',20),('상위30',30)):
  zz=(c/c.shift(20)-1).where((v.rolling(20).mean().rank(axis=1,ascending=False)<=flt)&c.shift(60).notna())
  for st in(.99,.12):
    for a,b in(('2017','2023'),('2023','2027')):
        R=[];DD=[]
        for s0 in range(5):
            idx=[i for i in range(61+s0,len(ix)-6,5) if a<=ix[i]<b]; p=[]
            for i in idx:
                r=zz.iloc[i].dropna()
                if r.empty: continue
                s=r.idxmax(); e=o[s].iloc[i+1]; 
                if not e>0: continue
                x=None
                for j in range(i+1,i+6):
                    S=e*(1-st)
                    if l[s].iloc[j]<=S: x=min(S,o[s].iloc[j]) if j>i+1 else S; break
                if x is None: x=c[s].iloc[i+5]
                p.append(x/e-1-COST)
            q=pd.Series(p); R+=p; E=(1+q*.5).cumprod(); DD.append((E/E.cummax()-1).min())
        q=pd.Series(R); print(lab,f'손절 {st:.0%}',a,len(q)//5,f'평균 {q.mean()*100:.2f}% 승률 {(q>0).mean()*100:.0f}% PF {q[q>0].sum()/-q[q<0].sum():.2f} 최악 {q.min()*100:.0f}% 반반낙폭 {np.mean(DD)*100:.0f}%')
