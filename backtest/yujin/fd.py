import json,os,urllib.request,concurrent.futures as cf,time
S=[(json.load(open('h1/'+f))['mc'],f.split('_',1)[1][:-5],'S') for f in sorted(os.listdir('h1'))]
S+=[('US',s,'E') for s in 'XLK XLF XLE XLV XLI XLY XLP XLU XLB SMH IBB XBI KRE XHB XRT GDX IWM EEM EFA TLT GLD IYR XOP XME ITA IGV FXI EWZ EWJ INDA QQQ SPY'.split()]
S+=[('KR',s+'.KS','E') for s in '069500 229200 091160 091170 091180 117700 117680 117460 102970 140710 139220 139230 139240 139250 139260 139270 139290 098560 227540 244580 305720 266360 266370 266390 300950 228790 228800 228810 157490 143860'.split()]
def g(a):
    mc,s,k=a; p=f'd1/{k}_{mc}_{s}.json'
    if os.path.exists(p): return 1
    for n in range(4):
        try:
            r=urllib.request.Request(f'https://query1.finance.yahoo.com/v8/finance/chart/{s}?interval=1d&range=10y',headers={'User-Agent':'Mozilla/5.0'}); j=json.load(urllib.request.urlopen(r,timeout=30))['chart']['result'][0]; q=j['indicators']['quote'][0]; ad=j['indicators']['adjclose'][0]['adjclose']
            b=[[t,*[q[c][i]*ad[i]/q['close'][i] for c in('open','high','low','close')],(q['volume'][i] or 0)*q['close'][i]] for i,t in enumerate(j['timestamp']) if q['close'][i] and q['open'][i] and ad[i]]
            json.dump(b,open(p,'w')); return 1
        except Exception as e: err=e; time.sleep(1+n)
    print('X',a,err); return 0
with cf.ThreadPoolExecutor(4) as ex: print(sum(ex.map(g,S)),len(S))
