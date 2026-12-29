# 며칠 보유(스윙) 후보 · 앞(~2022) 고르기 · 뒤(2023~) 확인 · 초과 = 같은 날 같은 목록 평균 대비
import json,os,numpy as np,pandas as pd,itertools
COST={'US':.0033,'KR':.0045}; KE=.0025 # KR ETF 는 거래세 없음
L={}
for f in os.listdir('d1'):
    k,mc,s=f[:-5].split('_',2); b=pd.DataFrame(json.load(open('d1/'+f)),columns=list('tohlcv')); b.index=pd.to_datetime(b.t,unit='s',utc=True).dt.tz_convert('Asia/Seoul' if mc=='KR' else 'America/New_York').dt.strftime('%Y-%m-%d'); L.setdefault((mc,k),{})[s]=b[~b.index.duplicated()]
IX={'US':'QQQ','KR':'069500.KS'}; out=[]
for (mc,k),D in L.items():
    ix=L[(mc,'E')][IX[mc]]; P={c:pd.DataFrame({s:d[c] for s,d in D.items()}).reindex(ix.index) for c in 'ohlcv'}; o,h,l,c,v=[P[x] for x in 'ohlcv']
    liq=(v.rolling(20).mean().rank(axis=1,ascending=False)<=30)&c.shift(60).notna(); r=lambda n:c/c.shift(n)-1; vol=c.pct_change(fill_method=None).rolling(20).std(); im=(ix.c/ix.c.shift(20)-1)>0
    Z={'20일 강세':r(20),'60일 강세':r(60),'추세 속 3일 눌림':(-r(3)/vol).where(r(60)>0),'20일 새고점+거래량':(v/v.rolling(20).mean()).where(c>=c.rolling(20).max()),'5일 급락 반등':(-r(5)/vol),'저변동 강세':(r(60)/vol).where(r(20)>0)}
    for zn,z in Z.items():
        z=z.where(liq)
        for H,g in itertools.product((3,5,10,20),('늘','시장오름')):
            f=(c.shift(-H)/o.shift(-1)-1); cost=KE if (mc,k)==('KR','E') else COST[mc]; zz=z[im] if g=='시장오름' else z; zz=zz.dropna(how='all'); 
            top=zz.rank(axis=1,ascending=False)<=1; fz=f.reindex(zz.index); p=fz.where(top).mean(axis=1)-cost; b=f.where(liq).mean(axis=1).reindex(zz.index); q=pd.DataFrame({'p':p,'x':p+cost-b}).dropna()
            a=q[q.index<'2023']; e=q[q.index>='2023']
            t=lambda y:y.mean()/y.std()*(len(y)/H)**.5
            out.append((mc,'종목' if k=='S' else 'ETF',zn,g,H,len(a)//H,a.p.mean()*100,t(a.p),a.x.mean()*100,t(a.x),len(e)//H,e.p.mean()*100,t(e.p),e.x.mean()*100,t(e.x),e.p.quantile(.05)*100))
O=pd.DataFrame(out,columns='시장 목록 규칙 문 보유 n 순익 t 초과 tx n2 순익2 t2 초과2 tx2 나쁜5%'.split()).round(2)
for a,o in O.groupby(['시장','목록']):
    print('\n',a,'후보',len(o),'앞·뒤 순익 둘다 +',((o.순익>0)&(o.순익2>0)).sum(),'앞·뒤 초과(비용 전) 둘다 +',((o.초과>0)&(o.초과2>0)).sum()); print(o.sort_values('tx',ascending=False).head(9).drop(columns=['시장','목록']).to_string(index=False))
O.to_csv('swing.csv')
