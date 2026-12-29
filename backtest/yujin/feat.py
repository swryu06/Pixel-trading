# 1시간봉 3년: 하루 안에서 사서 그날 파는 규칙의 재료표 (끝난 봉만)
import json,os,numpy as np,pandas as pd
TZ={'KR':'Asia/Seoul','US':'America/New_York'}; IDX={'US':['QQQ','SPY'],'KR':['069500.KS','229200.KS']}
rows=[]
for mc in('US','KR'):
    P={}
    for f in sorted(os.listdir('h1')):
        o=json.load(open('h1/'+f))
        if o['mc']!=mc: continue
        d=pd.DataFrame(o['b'],columns=list('tohlcv')); ts=pd.to_datetime(d.t,unit='s',utc=True).dt.tz_convert(TZ[mc]); d['d']=ts.dt.strftime('%Y-%m-%d'); d['k']=ts.dt.hour*60+ts.dt.minute
        P[o['sym']]=d
    st=570 if mc=='US' else 540; n=5
    def tab(d):
        d=d[(d.k-st)%60==0].copy(); d['i']=(d.k-st)//60; d=d[(d.i>=0)&(d.i<=n)]; return {c:d.pivot_table(index='d',columns='i',values=c) for c in 'ohlcv'}
    T={s:tab(d) for s,d in P.items()}
    ix=T[IDX[mc][0]]
    for s,t in T.items():
        if s in IDX[mc]: continue
        full=t['o'].dropna().index.intersection(ix['o'].dropna().index); 
        o,h,l,c,v=[t[x].reindex(full) for x in 'ohlcv']; io,ic=ix['o'].reindex(full),ix['c'].reindex(full)
        if len(full)<100: continue
        pc=c[n].shift(1); rng=((h.max(axis=1)-l.min(axis=1))/o[0]).rolling(14).mean().shift(1); cumv=v.cumsum(axis=1); trend=c[n].shift(1)/c[n].shift(21)-1
        for i in range(0,n-1):  # i 봉이 끝난 뒤 → i+1 봉 시가에 삼
            tp=(h+l+c)/3; vw=(tp*v).iloc[:,:i+1].sum(axis=1)/cumv[i].replace(0,np.nan); val=(tp*v).iloc[:,:i+1].sum(axis=1)
            r=pd.DataFrame({'mc':mc,'s':s,'d':full,'i':i,'e':o[i+1],'x':(o[n] if mc=='US' else c[n]),'lo':l.iloc[:,i+1:(n if mc=='US' else n+1)].min(axis=1),'hi':h.iloc[:,i+1:(n if mc=='US' else n+1)].max(axis=1),'ret':c[i]/o[0]-1,'gap':o[0]/pc-1,'day':c[i]/pc-1,'bar':c[i]/o[i]-1,'vw':c[i]/vw-1,'hh':c[i]/h.iloc[:,:i+1].max(axis=1)-1,'rng':rng,'rv':cumv[i]/cumv[i].rolling(14).mean().shift(1),'tr':trend,'val':val,'ir':ic[i]/io[0]-1,'ix':(io[n] if mc=='US' else ic[n])/io[i+1]-1})
            rows.append(r)
R=pd.concat(rows).replace([np.inf,-np.inf],np.nan).dropna(); R.to_pickle('h1.pkl'); print(R.groupby(['mc']).agg(n=('s','size'),syms=('s','nunique'),d0=('d','min'),d1=('d','max'))); 
R['f']=(R.x/R.e-1)*100; R['fx']=R.f-R.ix*100
print(R.groupby(['mc','i'])[['f','fx']].mean().round(3))
