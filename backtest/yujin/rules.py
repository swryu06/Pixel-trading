# 미리 정한 후보들 (연구 구간 앞 60%로만 고름 → 뒤 40%는 한 번만) · 하루 1종목 · 같은 봉에서 1등
import pandas as pd,numpy as np,itertools,sys
R=pd.read_pickle('h1.pkl').reset_index(drop=True); COST={'US':.33,'KR':.45}
z={'강한종목':lambda A:A.ret/A.rng,'많이빠진종목':lambda A:-A.ret/A.rng,'갭하락되돌림':lambda A:-A.gap/A.rng+np.where(A.bar>0,0,-99),'거래폭발+강세':lambda A:np.where(A.ret>0,A.rv,-99),'한달약세반등':lambda A:np.where(A.ret>0,-A.tr,-99),'한달강세지속':lambda A:np.where(A.ret>0,A.tr,-99),'한달강세눌림':lambda A:np.where(A.ret<0,A.tr,-99),'VWAP위최대':lambda A:A.vw/A.rng}
g={'아무때':lambda A:A.i>=0,'시장오름':lambda A:A.ir>0.003,'시장내림':lambda A:A.ir<-0.003}
def sim(A,sc,i,gate,k,mc):
    B=A[A.i==i]; B=B[gate(B)]; s=pd.Series(np.asarray(sc(B),float),index=B.index); s=s[s>-50]; B=B.loc[s.index]; B=B.loc[s.groupby(B.d).idxmax()]
    st=B.e*(1-k*B.rng); x=np.where(B.lo<=st,st*.999,B.x); return pd.DataFrame({'d':B.d.values,'p':((x/B.e-1)*100-COST[mc]).values,'fx':((x/B.e-1-B.ix)*100).values})
def S(p): n=len(p); return n,p.mean(),p.mean()/p.std()*n**.5 if n>2 else 0,p[p>0].sum()/max(-p[p<0].sum(),1e-9)
out=[]
for mc in('US','KR'):
    A=R[R.mc==mc]; A=A[A.val.groupby([A.d,A.i]).rank(ascending=False)<=30]; ds=sorted(A.d.unique()); cut=ds[int(len(ds)*.6)]
    for zn,gn,i,k in itertools.product(z,g,(0,1,2),(.5,9)):
        T=sim(A,z[zn],i,g[gn],k,mc); a,b=T[T.d<cut],T[T.d>=cut]
        if len(a)<60: continue
        out.append((mc,zn,gn,i+1,k,*S(a.p),*S(b.p),b.fx.mean()))
O=pd.DataFrame(out,columns='mc rule gate hr stop n avg t pf n2 avg2 t2 pf2 ex2'.split()).round(2); O.to_csv('rules.csv')
for mc in('US','KR'):
    o=O[O.mc==mc]; print(mc,'후보',len(o),'연구 이익 후보',(o.avg>0).sum(),'그중 뒤도 이익',((o.avg>0)&(o.avg2>0)).sum(),'| 뒤 이익 전체',(o.avg2>0).sum()); print(o.sort_values('t',ascending=False).head(12).to_string(index=False))
