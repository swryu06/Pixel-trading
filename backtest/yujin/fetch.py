import json,os,urllib.request,concurrent.futures as cf,time,sys
S=[]
for f in sorted(os.listdir('d')):
    o=json.load(open('d/'+f)); S.append((f,o['mc'],o['sym']))
def g(a):
    f,mc,s,iv,rg,out=a
    if os.path.exists(f'{out}/{f}'): return 1
    for k in range(4):
        try:
            r=urllib.request.Request(f'https://query1.finance.yahoo.com/v8/finance/chart/{s}?interval={iv}&range={rg}',headers={'User-Agent':'Mozilla/5.0'})
            j=json.load(urllib.request.urlopen(r,timeout=30))['chart']['result'][0]; q=j['indicators']['quote'][0]
            b=[[t,q['open'][i],q['high'][i],q['low'][i],q['close'][i],q['volume'][i] or 0] for i,t in enumerate(j['timestamp']) if q['close'][i] is not None and q['open'][i] is not None]
            json.dump({'mc':mc,'sym':s,'b':b},open(f'{out}/{f}','w')); return 1
        except Exception as e: err=e; time.sleep(2*(k+1))
    print('X',s,iv,err); return 0
J=[(f,mc,s,'5m','60d','d5') for f,mc,s in S]+[(f,mc,s,'60m','730d','h1') for f,mc,s in S]
with cf.ThreadPoolExecutor(4) as ex: print(sum(ex.map(g,J)),len(J))
print([s for _,m,s in S if m=='US'][:80]); print(len([1 for _,m,s in S if m=='KR']))
