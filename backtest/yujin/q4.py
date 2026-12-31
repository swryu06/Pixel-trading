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
G=np.where((kc>kc.rolling(20).mean()).values[:,None],R,np.nan); T=run(hold=10,z=G)
def tot(x): E=np.r_[1,np.cumprod(1+np.asarray(x)*.5)]; return round((E[-1]-1)*100),round((E/np.maximum.accumulate(E)-1).min()*100)
# 1) 매수가 = 신호 다음 날 시가 · 신호 재계산
pos={d:i for i,d in enumerate(ix)}; bad=0; lim=0; gap=[]; K=kc.values; big=[]
for a,b,s,r in T[['in','out','sym','r']].values:
    i=pos[a]-1; j=S.index(s); m=K[i-19:i+1].mean(); 
    seg=P['v'].values
    if not(K[i]>m): bad+=1
    gg=o[i+1,j]/c[i,j]-1; gap.append(gg); lim+=(gg>=.295) or (h[i+1,j]==l[i+1,j])
    big.append((r,a,b,s,round(gg,3)))
print('신호일이 매수 전날이고 20일선 위 아닌 것',bad,'/',len(T),'상한가 시가·하루종일 한 값',lim,'시가 갭 평균',np.mean(gap),'최대',max(gap))
# 미래 값을 망가뜨려도 앞 거래가 같은가
cut=pos['2022-06-02']; P2={x:P[x].copy() for x in P}; rng=np.random.default_rng(0)
for x in P2: P2[x].iloc[cut:]*=rng.uniform(.3,3,P2[x].iloc[cut:].shape)
kc2=kc.copy(); kc2.iloc[cut:]*=rng.uniform(.3,3,len(kc2)-cut); Z=(P2['c']/P2['c'].shift(20)-1).values; g2=np.where((kc2>kc2.rolling(20).mean()).values[:,None],Z,np.nan)
v2=P2['v'].rolling(20).mean().rank(axis=1,ascending=False); sv=(v,o,h,l,c); v=v2;o,h,l,c=[P2[x].values for x in 'ohlc']; T2=run(hold=10,z=g2); v,o,h,l,c=sv
A=T[T.out<ix[cut]].reset_index(drop=True); print('앞 거래',len(A),'같음',A.equals(T2.iloc[:len(A)].reset_index(drop=True)))
# 2) 비용
for cs in (0,.0045,.01,.02): x=run(hold=10,z=G,cost=cs); print('비용',cs,tot(x.r),round(x.r.mean()*100,2))
# 3) 목록
print('종목 수',len(S),'첫날 있던 것',P['c'].iloc[:60].notna().any().sum(),'끝까지 살아 있는 것',P['c'].iloc[-3:].notna().any().sum())
f=P['c'].apply(lambda x:x.first_valid_index()); print('2018년 뒤 등장',(f>'2018').sum()); print(sorted(big,reverse=True)[:6])
print('그날 후보 수 처음/끝',((v<=30)&ok60).sum(axis=1).iloc[[61,300,1000,-1]].tolist(),'값 있는 종목',P['c'].notna().sum(axis=1).iloc[[61,300,1000,-1]].tolist())
s=sorted(big,reverse=True)[0]; d=P['c'][s[3]]; i=pos[s[1]]; print(d.iloc[i-3:i+12].round(0).tolist())
J=c[1:]/c[:-1]-1; print('하루 30% 넘게 뛴 값(자료 이상 의심)',(np.abs(J)>.31).sum())
L=[(a,s,round(r,3)) for a,s,r in T[['in','sym','r']].values if o[pos[a],S.index(s)]/c[pos[a]-1,S.index(s)]-1>=.295 or h[pos[a],S.index(s)]==l[pos[a],S.index(s)]]; print('못 샀을 거래',L)
q=T[~T['in'].isin([x[0] for x in L])]; print('그 거래 빼면',tot(q.r))
w=[(ix[i+1],S[j],round(J[i,j],2)) for i,j in zip(*np.where(np.abs(J)>.31))]; print(w[:20])
print('튄 날을 들고 있던 거래',[(a,b,s,round(r,3),d) for a,b,s,r in T[['in','out','sym','r']].values for d,s2,_ in w if s==s2 and a<=d<=b])
print('튄 뒤 20일 안 신호',[(a,s,round(r,3)) for a,b,s,r in T[['in','out','sym','r']].values for d,s2,_ in w if s==s2 and 0<=pos[a]-1-pos[d]<20])
