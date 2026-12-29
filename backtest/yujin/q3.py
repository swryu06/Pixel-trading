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
k2=pd.DataFrame(json.load(open('d1/E_KR_069500.KS.json')),columns=list('tohlcv')); k2.index=pd.to_datetime(k2.t,unit='s',utc=True).dt.tz_convert('Asia/Seoul').dt.strftime('%Y-%m-%d'); kc=k2.c.reindex(ix)
T=run(hold=10,z=np.where((kc>kc.rolling(20).mean()).values[:,None],R,np.nan))
def dd(x): E=np.r_[1,np.cumprod(1+np.asarray(x))]; return round((E[-1]-1)*100),round((E/np.maximum.accumulate(E)-1).min()*100)
print(len(T),T['in'].iloc[0],T.out.iloc[-1],'승',(T.r>0).mean(),'평균',T.r.mean(),'절반',dd(T.r*.5),'전액',dd(T.r))
g=T.groupby('sym').r.sum().sort_values(ascending=False); u=T[~T.sym.isin(g.index[:5])]; print('같은 결과에서 상위5종목 거래 빼면',len(u),u.r.mean(),dd(u.r*.5),g.head(5).to_dict())
q=T.r.sort_values(ascending=False); print('상위10거래 빼면',dd(T.r.drop(q.index[:10])*.5))
print({y:round(x.r.mean()*100,1) for y,x in T.groupby(T['in'].str[:4])})
k=k2.c[k2.index>=T['in'].iloc[0]]; print('KODEX',(k.iloc[-1]/k2.o[T['in'].iloc[0]]-1)*100,'MDD',(k/k.cummax()-1).min()*100)
