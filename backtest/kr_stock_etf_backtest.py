#!/usr/bin/env python3
"""한국 개별 상위주 vs 1X ETF 백테스트 (시드 50만 원 · 정수 주수 · 잔돈 현금).

- 개별주: 거래세 0.20%(매도) + 수수료 편도 0.015% + 슬리피지 편도 0.05%
- 1X ETF: 거래세 0% + 수수료 편도 0.015% + 슬리피지 편도 0.05%
- 전략 A: 변동성 돌파 K=0.5 (전일 종가 > 전일 20MA 필터 ON/OFF), 당일 종가 청산
- 전략 B: 20MA 상향 돌파 → 다음 날 시가 매수 · 익절/손절(개별주 +7/−3.5, ETF +4/−2) 또는 20MA 이탈 → 다음 날 시가 매도
- 전략 C: 단순 보유
- 데이터: kr_leverage_backtest.load (pykrx → FDR → Yahoo .KS)
- 매수 불가 일수: 매수 신호(또는 돌파)가 났는데 1주도 못 산 날 · 결측 일수: 다른 종목엔 있는데 이 종목엔 없는 거래일

실행: python3 kr_stock_etf_backtest.py [--out DIR] [--start 2024-12-29] [--end 2026-12-29]
"""
import argparse, math, os

import pandas as pd

import kr_leverage_backtest as K

SEED = 500_000
FEE, SLIP, TAX = 0.00015, 0.0005, 0.0020
STOCKS = {'005930': '삼성전자', '034020': '두산에너빌리티', '042700': '한미반도체', '000660': 'SK하이닉스'}
ETFS = {'069500': 'KODEX 200', '229200': 'KODEX 코스닥150', '091160': 'KODEX 반도체'}


class Cost:
    def __init__(self, tax):
        self.tax = tax

    def buy(self, cash, px):
        fill = px * (1 + SLIP)
        n = int(cash // (fill * (1 + FEE)))
        return n, n * fill * (1 + FEE)

    def sell(self, n, px):
        return n * px * (1 - SLIP) * (1 - FEE - self.tax)


def s_breakout(df, c, ma_filter, k=0.5):
    ma = df['Close'].rolling(20).mean()
    ok = (df['Close'] > ma).shift(1, fill_value=False)
    rng = (df['High'] - df['Low']).shift(1)
    cash, eq, tr, cant = SEED, [], [], 0
    for d, r in df.iterrows():
        g = rng.loc[d]
        if not math.isnan(g) and g > 0 and (not ma_filter or bool(ok.loc[d])):
            tgt = r['Open'] + g * k
            if r['High'] >= tgt:
                n, cost = c.buy(cash, max(tgt, r['Open']))
                if n == 0:
                    cant += 1
                else:
                    got = c.sell(n, r['Close']); tr.append((got - cost) / cost); cash += got - cost
        eq.append((d, cash))
    return pd.Series(dict(eq)), tr, cant


def s_swing(df, c, tp, sl):
    ma = df['Close'].rolling(20).mean()
    above = df['Close'] > ma
    buy_sig = above & ~above.shift(1, fill_value=False)
    sell_sig = df['Close'] < ma
    cash, n, entry, cost, eq, tr, cant = SEED, 0, 0.0, 0.0, [], [], 0
    pb = ps = False
    idx = df.index
    for i, d in enumerate(idx):
        o, h, l, cl = df.loc[d, ['Open', 'High', 'Low', 'Close']]
        if n > 0 and ps:
            got = c.sell(n, o); tr.append((got - cost) / cost); cash += got; n = 0
        elif n == 0 and pb:
            m, cst = c.buy(cash, o)
            if m == 0:
                cant += 1
            else:
                n, cost, entry = m, cst, o * (1 + SLIP); cash -= cst
        pb = ps = False
        if n > 0:
            stop, take = entry * (1 - sl), entry * (1 + tp)
            x = o if (o <= stop or o >= take) else stop if l <= stop else take if h >= take else None
            if x is not None:
                got = c.sell(n, x); tr.append((got - cost) / cost); cash += got; n = 0
        if n > 0 and bool(sell_sig.loc[d]):
            ps = True
        if n == 0 and bool(buy_sig.loc[d]) and i < len(idx) - 1:
            pb = True
        eq.append((d, cash + n * cl))
    if n > 0:
        got = c.sell(n, df['Close'].iloc[-1]); tr.append((got - cost) / cost)
        eq[-1] = (eq[-1][0], cash + got)
    return pd.Series(dict(eq)), tr, cant


def s_hold(df, c):
    n, cost = c.buy(SEED, df['Open'].iloc[0])
    if n == 0:
        return pd.Series(SEED, index=df.index, dtype=float), [], 1
    cash = SEED - cost
    eq = cash + n * df['Close']
    got = c.sell(n, df['Close'].iloc[-1]); eq.iloc[-1] = cash + got
    return eq, [(got - cost) / cost], 0


def mets(eq, tr):
    fin = float(eq.iloc[-1]); yrs = max((eq.index[-1] - eq.index[0]).days / 365.25, 1e-9)
    w = [x for x in tr if x > 0]
    return dict(cum=(fin / SEED - 1) * 100, cagr=((fin / SEED) ** (1 / yrs) - 1) * 100 if fin > 0 else -100,
                mdd=float((eq / eq.cummax() - 1).min()) * 100, win=len(w) / len(tr) * 100 if tr else float('nan'), n=len(tr), fin=fin)


def run(df, tax, is_etf):
    c = Cost(tax)
    tp, sl = (0.04, 0.02) if is_etf else (0.07, 0.035)
    return {
        'A 돌파 K=0.5 필터OFF': s_breakout(df, c, False),
        'A 돌파 K=0.5 필터ON(20MA)': s_breakout(df, c, True),
        f'B 20MA 스윙 익{tp*100:g}/손{sl*100:g}': s_swing(df, c, tp, sl),
        'C 단순 보유': s_hold(df, c),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--start', default='2024-12-29')
    ap.add_argument('--end', default='2026-12-29')
    a = ap.parse_args()
    log, data, skip = [], {}, []
    for t in list(STOCKS) + list(ETFS):
        try:
            df, _ = K.load(t, a.start, a.end, log)
        except Exception as e:
            skip.append(f'{t}: 데이터 실패 ({e})'); continue
        if t == '000660' or df['Open'].min() > SEED / (1 + SLIP) / (1 + FEE):
            mn, mx = df['Open'].min(), df['Open'].max()
            if mn * (1 + SLIP) * (1 + FEE) > SEED:
                skip.append(f'{t} {STOCKS.get(t, ETFS.get(t))}: 기간 내 최저 시가 {mn:,.0f}원(최고 {mx:,.0f}원) > 50만 원 → 1주도 매수 불가라 스킵')
                continue
            days = int((df['Open'] * (1 + SLIP) * (1 + FEE) > SEED).sum())
            log.append(f'{t}: 50만 원으로 1주 못 사는 날 {days}일 / {len(df)}일 (최저 {mn:,.0f} · 최고 {mx:,.0f}원)')
        data[t] = df
    cal = sorted(set().union(*[set(d.index) for d in data.values()]))
    L = ['# 한국 개별 상위주 vs 1X ETF 백테스트', '',
         f'- 기간 {a.start} ~ {a.end} · 시드 {SEED:,}원 · 정수 주수 · 잔돈 현금 · 같은 날 손절/익절 둘 다면 손절 먼저',
         f'- 개별주: 거래세 {TAX*100:.2f}%(매도) + 수수료 편도 {FEE*100:.3f}% + 슬리피지 편도 {SLIP*100:.2f}% · 1X ETF: 거래세 0%',
         '- A는 전일 범위로 만든 돌파가에 장중 체결(시가가 이미 위면 시가), B는 전일 종가 신호 → 다음 날 시가 체결 (미래 참조 없음)',
         '- 데이터:'] + [f'  - {x}' for x in log] + (['- 스킵:'] + [f'  - {x}' for x in skip] if skip else []) + ['']
    allres, taxdiff = [], []
    for t, df in data.items():
        is_etf = t in ETFS
        nm = ETFS.get(t) or STOCKS[t]
        miss = len([d for d in cal if d >= df.index[0] and d not in df.index])
        res = run(df, 0.0 if is_etf else TAX, is_etf)
        L += [f'## {nm} `{t}` ({"1X ETF" if is_etf else "개별주"}) · {df.index[0].date()} ~ {df.index[-1].date()} · 결측 {miss}일', '',
              '| 전략 | 누적(%) | 연환산(%) | MDD(%) | 승률(%) | 거래 | 매수 불가 | 최종 자산(원) |', '|---|---|---|---|---|---|---|---|']
        for k, (eq, tr, cant) in res.items():
            m = mets(eq, tr)
            L.append(f"| {k} | {K.fmt(m['cum'])} | {K.fmt(m['cagr'])} | {K.fmt(m['mdd'])} | {K.fmt(m['win'])} | {m['n']} | {cant} | {m['fin']:,.0f} |")
            allres.append((m['fin'], t, nm, k, m))
        if not is_etf:
            res0 = run(df, 0.0, False)
            for k in res:
                f1, f0 = res[k][0].iloc[-1], res0[k][0].iloc[-1]
                taxdiff.append((t, nm, k, f0, f1, len(res[k][1])))
        L.append('')
    allres.sort(key=lambda x: -x[0])
    L += ['## TOP 3 (최종 자산 기준)', '']
    for i, (fin, t, nm, k, m) in enumerate(allres[:3], 1):
        L.append(f"{i}. {nm} `{t}` · {k}: 최종 {fin:,.0f}원 (누적 {m['cum']:+.1f}% · MDD {m['mdd']:.1f}% · 거래 {m['n']}회)")
    act = [x for x in allres if not x[3].startswith('C')]
    L += ['', '### TOP 3 (매매 전략만 · 단순 보유 제외)', '']
    for i, (fin, t, nm, k, m) in enumerate(act[:3], 1):
        L.append(f"{i}. {nm} `{t}` · {k}: 최종 {fin:,.0f}원 (누적 {m['cum']:+.1f}% · MDD {m['mdd']:.1f}% · 거래 {m['n']}회)")
    L += ['', '## 거래세 0.20%가 깎아먹은 것 (개별주 · 같은 전략을 거래세 0%로 다시 돌린 차이)', '',
          '| 종목 | 전략 | 거래 | 세금 0% 최종 | 세금 0.20% 최종 | 차이(원) | 차이(%p) |', '|---|---|---|---|---|---|---|']
    for t, nm, k, f0, f1, n in taxdiff:
        L.append(f'| {nm} `{t}` | {k} | {n} | {f0:,.0f} | {f1:,.0f} | {f1-f0:+,.0f} | {(f1-f0)/SEED*100:+.1f} |')
    ta = [x for x in taxdiff if x[2].startswith('A') and 'OFF' in x[2]]
    tb = [x for x in taxdiff if x[2].startswith('B')]
    if ta and tb:
        L += ['', f"- 한 줄: 거래세는 거래가 많은 돌파(A·필터OFF)에서 평균 {sum((x[4]-x[3]) for x in ta)/len(ta)/SEED*100:+.1f}%p, 스윙(B)에서 평균 {sum((x[4]-x[3]) for x in tb)/len(tb)/SEED*100:+.1f}%p 깎았습니다 (매도마다 0.20%가 복리로 누적)."]
    L += ['', '## 주의', '- 데이터는 이 환경에서 Yahoo(.KS) 일봉 (pykrx·FDR 서버 접속 불가). 2년 한 구간 결과라 과최적화 주의.', '']
    rep = '\n'.join(L)
    open(os.path.join(a.out, 'backtest_kr_stock_etf_report.md'), 'w').write(rep)
    print(rep)


if __name__ == '__main__':
    main()
