# 국장 20일 강세 · 5일 보유 · 손절 12% · 한 번에 1종목 · 이어서 매매 (손절 뒤엔 다음 날 다시) · 비용 왕복 0.45%
import json,os,numpy as np,pandas as pd
D={}
for f in os.listdir('d1'):
    if not f.startswith('S_KR'): continue
    b=pd.DataFrame(json.load(open('d1/'+f)),columns=list('tohlcv')); b.index=pd.to_datetime(b.t,unit='s',utc=True).dt.tz_convert('Asia/Seoul').dt.strftime('%Y-%m-%d'); D[f[5:-5]]=b[~b.index.duplicated()]
ix=sorted(set().union(*[set(d.index) for d in D.values()])); P={c:pd.DataFrame({s:d[c] for s,d in D.items()}).reindex(ix) for c in 'ohlcv'}; S=list(D)
v=P['v'].rolling(20).mean().rank(axis=1,ascending=False); r=P['c']/P['c'].shift(20)-1; ok60=P['c'].shift(60).notna()
o,h,l,c=[P[x].values for x in 'ohlc']; R=r.values
def run(top=30,start=61,pick=None,ban=(),stop=.12,hold=5,cost=.0045,z=None):
    M=((v<=top)&ok60).values.copy(); 
    for b in ban: M[:,S.index(b)]=False
    A=np.where(M,R if z is None else z,np.nan); T=[]; i=start
    while i<len(ix)-1:
        a=A[i]; g=np.flatnonzero(np.isfinite(a)); 
        if not len(g): i+=1; continue
        s=g[np.argmax(a[g])] if pick is None else pick.choice(g); e=o[i+1,s]
        if not e>0: i+=1; continue
        L=e*(1-stop); x=None; last=min(i+hold,len(ix)-1)
        for j in range(i+1,last+1):
            if l[j,s]<=L: x=min(L,o[j,s]) if j>i+1 else L; break
        if x is None:
            j=last; x=c[j,s]
            if not x>0: x=e
        T.append((ix[i+1],ix[j],S[s],x/e-1-cost)); i=j
    return pd.DataFrame(T,columns='in out sym r'.split())
def pf(q): return q[q>0].sum()/-q[q<0].sum()
def line(n,T):
    q=T.r; print(f'{n}: {len(T)}번 평균 {q.mean()*100:+.2f}% 승률 {(q>0).mean()*100:.0f}% PF {pf(q):.2f} t {q.mean()/q.std()*len(q)**.5:.1f}')
for hd in (7,10,15,20):
    B=run(hold=hd); line(f'\n보유 {hd}일',B); B['y']=B['in'].str[:4]
    print({y:round(g.r.mean()*100,1) for y,g in B.groupby('y')}); E=(1+B.r*.5).cumprod(); print('절반씩 최대낙폭',round((E/E.cummax()-1).min()*100),'최악',round(B.r.min()*100))
    pr=B.groupby('sym').r.sum().sort_values(ascending=False); line('많이 번 5종목 빼면',run(hold=hd,ban=pr.index[:5])); q=B.r.sort_values(ascending=False); print('잘된 10번 빼면',round(q.iloc[10:].mean()*100,2),'상위',[round(run(hold=hd,top=t).r.mean()*100,2) for t in(10,15,20,30,40)],'강세일',[round(run(hold=hd,z=(P["c"]/P["c"].shift(n)-1).values).r.mean()*100,2) for n in (10,15,30,40)],'시작',[round(run(hold=hd,start=61+k).r.mean()*100,2) for k in range(hd)])
