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
B=run(); line('전체',B); E=(1+B.r*.5).cumprod(); print('100만원 중 절반씩: 끝',round(E.iloc[-1]*100),'만원 최대낙폭',round((E/E.cummax()-1).min()*100),'%')
B['y']=B['in'].str[:4]
for y,g in B.groupby('y'): print(y,len(g),f'평균 {g.r.mean()*100:+.2f}% 승률 {(g.r>0).mean()*100:.0f}% 합 {g.r.sum()*100:+.0f}% 최악 {g.r.min()*100:.0f}%')
pr=B.groupby('sym').r.sum().sort_values(ascending=False); print('많이 번 종목',pr.head(5).round(2).to_dict()); 
line('많이 번 5종목 빼면',run(ban=pr.index[:5])); q=B.r.sort_values(ascending=False); print('제일 잘된 거래 10번 빼면 평균',round(q.iloc[10:].mean()*100,2))
print('시작일 바꾸기',[round(run(start=61+k).r.mean()*100,2) for k in range(5)])
for t in (10,15,20,25,30,40): line(f'거래대금 상위{t}',run(top=t))
for hd in (3,5,7,10): line(f'보유 {hd}일',run(hold=hd))
for n in (10,15,30,40): line(f'{n}일 강세',run(z=(P["c"]/P["c"].shift(n)-1).values))
g=np.random.default_rng(1); X=[run(pick=g).r.mean()*100 for _ in range(300)]; print('아무거나 고르기 300번 평균',round(np.mean(X),2),'우리보다 좋은 비율',np.mean(np.array(X)>=B.r.mean()*100))
n=30; q=B.r.values; W=[(q[g.integers(0,len(q),50)].mean()>0) and True for _ in range(4000)]; print('50번 했을 때 이익일 확률',np.mean(W))
