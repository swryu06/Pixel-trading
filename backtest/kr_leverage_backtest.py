#!/usr/bin/env python3
"""국내 상장 레버리지 ETF 일봉 백테스트 (변동성 돌파 · 20일선 스윙 · 단순 보유).

- 데이터: pykrx → FinanceDataReader → Yahoo 차트(.KS) 순서로 되는 것을 자동 선택
- 비용: 거래세 0%, 수수료 편도 0.015%, 슬리피지 편도 0.05% (SLIP 변수로 끄기 가능)
- 시드 500,000원, 정수 주수, 잔돈은 현금
- 미래 참조 없음: 신호는 확정된 값(전일 범위·전일 종가 이평)만 사용, 체결은 그날 장중/다음 날 시가

실행: python3 kr_leverage_backtest.py [--out DIR] [--no-slip]
"""
import argparse, datetime as dt, json, math, os, sys, urllib.request

import pandas as pd

TICKERS = {
    '122630': 'KODEX 레버리지 (코스피200 2X)',
    '233740': 'KODEX 코스닥150레버리지 (2X)',
    '494310': 'KODEX 반도체레버리지 (2X)',
    '252670': 'KODEX 200선물인버스2X',
    '091160': 'KODEX 반도체 (1X)',
}
LEV3 = ['122630', '233740', '494310']
COMMON_START = '2024-10-22'
SEED = 500_000
FEE = 0.00015          # 편도 수수료
SLIP = 0.0005          # 편도 슬리피지
K_LIST = [0.3, 0.5, 0.7]
TPSL_LIST = [(0.05, 0.025), (0.07, 0.035), (0.10, 0.05)]


# ── 데이터 ───────────────────────────────────────────────────────────────
def _norm(df):
    df = df.rename(columns={'시가': 'Open', '고가': 'High', '저가': 'Low', '종가': 'Close', '거래량': 'Volume'})
    df = df[['Open', 'High', 'Low', 'Close']].astype(float)
    df.index = pd.to_datetime(df.index).tz_localize(None).normalize()
    df = df[(df['Open'] > 0) & (df['High'] > 0) & (df['Low'] > 0) & (df['Close'] > 0)]
    return df[~df.index.duplicated(keep='last')].sort_index()


def load_pykrx(t, start, end):
    from pykrx import stock
    df = stock.get_etf_ohlcv_by_date(start.replace('-', ''), end.replace('-', ''), t)
    if df is None or df.empty:
        df = stock.get_market_ohlcv_by_date(start.replace('-', ''), end.replace('-', ''), t)
    if df is None or df.empty:
        raise RuntimeError('pykrx 빈 데이터')
    return _norm(df)


def load_fdr(t, start, end):
    import FinanceDataReader as fdr
    df = fdr.DataReader(t, start, end)
    if df is None or df.empty:
        raise RuntimeError('FDR 빈 데이터')
    return _norm(df)


def load_yahoo(t, start, end):
    p1 = int(dt.datetime.fromisoformat(start).timestamp()) - 86400
    p2 = int(dt.datetime.fromisoformat(end).timestamp()) + 2 * 86400
    url = f'https://query1.finance.yahoo.com/v8/finance/chart/{t}.KS?interval=1d&period1={p1}&period2={p2}'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    j = json.load(urllib.request.urlopen(req, timeout=30))
    r = j['chart']['result'][0]
    q = r['indicators']['quote'][0]
    idx = pd.to_datetime(r['timestamp'], unit='s', utc=True).tz_convert('Asia/Seoul').tz_localize(None).normalize()
    df = pd.DataFrame({'Open': q['open'], 'High': q['high'], 'Low': q['low'], 'Close': q['close']}, index=idx).dropna()
    return _norm(df)


def load(t, start, end, log):
    errs = []
    for name, fn in (('pykrx', load_pykrx), ('FinanceDataReader', load_fdr), ('Yahoo', load_yahoo)):
        try:
            df = fn(t, start, end)
            df = df[(df.index >= start) & (df.index <= end)]
            if len(df) > 30:
                log.append(f'{t}: {name} ({df.index[0].date()} ~ {df.index[-1].date()}, {len(df)}일)')
                return df, name
            errs.append(f'{name}: {len(df)}일뿐')
        except Exception as e:  # 다음 소스로
            errs.append(f'{name}: {str(e)[:80]}')
    raise RuntimeError(f'{t} 데이터 실패: ' + ' / '.join(errs))


# ── 체결 도우미 ──────────────────────────────────────────────────────────
def buy_fill(px, slip):
    return px * (1 + slip)


def sell_fill(px, slip):
    return px * (1 - slip)


def buy_shares(cash, fill):
    n = int(cash // (fill * (1 + FEE)))
    return n, n * fill * (1 + FEE)


def sell_cash(n, fill):
    return n * fill * (1 - FEE)


# ── 전략 ────────────────────────────────────────────────────────────────
def strat_breakout(df, k, slip):
    """A: 당일 고가 ≥ 시가 + 전일 범위×K 면 그 가격(시가가 이미 위면 시가)에 매수 → 당일 종가 청산."""
    cash, eq, trades = SEED, [], []
    rng = (df['High'] - df['Low']).shift(1)
    for d, row in df.iterrows():
        r = rng.loc[d]
        if not math.isnan(r) and r > 0:
            tgt = row['Open'] + r * k
            if row['High'] >= tgt:
                px = max(tgt, row['Open'])
                n, cost = buy_shares(cash, buy_fill(px, slip))
                if n > 0:
                    got = sell_cash(n, sell_fill(row['Close'], slip))
                    trades.append((got - cost) / cost)
                    cash = cash - cost + got
        eq.append((d, cash))
    return pd.Series(dict(eq)), trades


def strat_ma20(df, tp, sl, slip, mode='cross'):
    """B: 종가가 20MA 상향 돌파(전일 ≤, 당일 >) → 다음 날 시가 매수.
    보유 중: 장중 손절가/익절가 도달 시 그 가격(갭이면 시가) 청산. 같은 날 둘 다면 손절 먼저(보수적).
    종가 < 20MA 면 다음 날 시가 청산."""
    ma = df['Close'].rolling(20).mean()
    above = df['Close'] > ma
    sig_buy = (above & ~above.shift(1, fill_value=False)) if mode == 'cross' else above
    sig_sell = df['Close'] < ma
    cash, n, entry, cost, eq, trades = SEED, 0, 0.0, 0.0, [], []
    pend_buy = pend_sell = False
    dates = df.index
    for i, d in enumerate(dates):
        o, h, l, c = df.loc[d, ['Open', 'High', 'Low', 'Close']]
        if n > 0 and pend_sell:
            got = sell_cash(n, sell_fill(o, slip)); trades.append((got - cost) / cost); cash += got; n = 0
        elif n == 0 and pend_buy:
            fill = buy_fill(o, slip); n, cost = buy_shares(cash, fill)
            if n > 0:
                cash -= cost; entry = fill
        pend_buy = pend_sell = False
        if n > 0:
            stop, take = entry * (1 - sl), entry * (1 + tp)
            exit_px = None
            if o <= stop: exit_px = o
            elif o >= take: exit_px = o
            elif l <= stop: exit_px = stop
            elif h >= take: exit_px = take
            if exit_px is not None:
                got = sell_cash(n, sell_fill(exit_px, slip)); trades.append((got - cost) / cost); cash += got; n = 0
        if n > 0 and bool(sig_sell.loc[d]):
            pend_sell = True
        if n == 0 and bool(sig_buy.loc[d]) and i < len(dates) - 1:
            pend_buy = True
        eq.append((d, cash + n * c))
    if n > 0:  # 마지막 날 평가 (거래 기록은 종가 청산 가정)
        got = sell_cash(n, sell_fill(df['Close'].iloc[-1], slip)); trades.append((got - cost) / cost)
    return pd.Series(dict(eq)), trades


def strat_hold(df, slip):
    fill = buy_fill(df['Open'].iloc[0], slip)
    n, cost = buy_shares(SEED, fill)
    cash = SEED - cost
    eq = cash + n * df['Close']
    eq.iloc[-1] = cash + sell_cash(n, sell_fill(df['Close'].iloc[-1], slip))
    return eq, [(eq.iloc[-1] - SEED) / SEED]


# ── 지표 ────────────────────────────────────────────────────────────────
def metrics(eq, trades):
    fin = float(eq.iloc[-1])
    yrs = max((eq.index[-1] - eq.index[0]).days / 365.25, 1e-9)
    cum = fin / SEED - 1
    cagr = (fin / SEED) ** (1 / yrs) - 1 if fin > 0 else -1
    mdd = float((eq / eq.cummax() - 1).min())
    w = [x for x in trades if x > 0]; ls = [x for x in trades if x <= 0]
    win = len(w) / len(trades) if trades else float('nan')
    pr = (sum(w) / len(w)) / abs(sum(ls) / len(ls)) if w and ls and sum(ls) != 0 else float('nan')
    return dict(cum=cum * 100, cagr=cagr * 100, mdd=mdd * 100, win=win * 100, pr=pr, n=len(trades), fin=fin)


def monthly(eq):
    m = eq.resample('ME').last()
    prev = pd.concat([pd.Series([SEED], index=[m.index[0] - pd.offsets.MonthEnd(1)]), m])
    return (prev.pct_change().dropna() * 100)


def fmt(x, nd=1):
    return '—' if x is None or (isinstance(x, float) and math.isnan(x)) else f'{x:,.{nd}f}'


def row_md(name, m):
    return f"| {name} | {fmt(m['cum'])} | {fmt(m['cagr'])} | {fmt(m['mdd'])} | {fmt(m['win'])} | {fmt(m['pr'], 2)} | {m['n']} | {m['fin']:,.0f} |"


HDR = '| 전략 | 누적(%) | CAGR(%) | MDD(%) | 승률(%) | 손익비 | 거래 | 최종 자산(원) |\n|---|---|---|---|---|---|---|---|'


def run_all(df, slip):
    out = {}
    for k in K_LIST:
        out[f'A 변동성돌파 K={k}'] = strat_breakout(df, k, slip)
    for tp, sl in TPSL_LIST:
        out[f'B 20MA스윙 익{tp*100:g}/손{sl*100:g}'] = strat_ma20(df, tp, sl, slip)
    out['C 단순보유'] = strat_hold(df, slip)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--end', default=dt.date.today().isoformat())
    ap.add_argument('--no-slip', action='store_true')
    a = ap.parse_args()
    end = a.end
    start2y = (dt.date.fromisoformat(end) - dt.timedelta(days=730)).isoformat()
    log, data = [], {}
    for t in TICKERS:
        data[t], _ = load(t, min(start2y, COMMON_START), end, log)
    lines = ['# 국내 레버리지 ETF 백테스트 리포트', '',
             f'- 생성: {dt.datetime.now().strftime("%Y-%m-%d %H:%M")} · 시드 {SEED:,}원 · 정수 주수 · 거래세 0% · 수수료 편도 {FEE*100:.3f}% · 슬리피지 편도 {SLIP*100:.2f}% (끈 결과 병기)',
             '- 신호는 확정값만 사용: A는 전일 범위로 만든 당일 돌파가격(장중 주문), B는 전일까지 확정된 종가·20MA → 다음 날 시가 체결. 같은 날 손절·익절 둘 다 닿으면 손절 먼저(보수적).',
             '- 데이터 소스:'] + [f'  - {x}' for x in log] + ['']
    results = {}
    periods = [('공통 구간', COMMON_START), ('최근 2년', start2y)]
    for slip_on in (True, False):
        slip = SLIP if slip_on else 0.0
        for pname, ps in periods:
            for t, nm in TICKERS.items():
                df = data[t][data[t].index >= ps]
                if len(df) < 40:
                    continue
                res = run_all(df, slip)
                results[(slip_on, pname, t)] = res
                if not slip_on and pname != '공통 구간':
                    continue
                lines += [f'## {nm} `{t}` — {pname} ({df.index[0].date()} ~ {df.index[-1].date()}){"" if slip_on else " · 슬리피지 0"}', '', HDR]
                lines += [row_md(k, metrics(*v)) for k, v in res.items()] + ['']
    # 494310 vs 091160
    def m_of(t, key, pn='공통 구간'):
        return metrics(*results[(True, pn, t)][key])
    a2, a1 = m_of('494310', 'C 단순보유'), m_of('091160', 'C 단순보유')
    lines += ['## 494310(반도체 2X) vs 091160(반도체 1X) — 같은 기간 단순 보유', '',
              f"- 2X: 누적 {fmt(a2['cum'])}% · CAGR {fmt(a2['cagr'])}% · MDD {fmt(a2['mdd'])}% · 최종 {a2['fin']:,.0f}원",
              f"- 1X: 누적 {fmt(a1['cum'])}% · CAGR {fmt(a1['cagr'])}% · MDD {fmt(a1['mdd'])}% · 최종 {a1['fin']:,.0f}원",
              f"- 수익 배율 {fmt(a2['cum']/a1['cum'] if a1['cum'] else float('nan'), 2)}배, MDD 배율 {fmt(a2['mdd']/a1['mdd'] if a1['mdd'] else float('nan'), 2)}배. "
              '2X는 일간 2배 추종이라 횡보·급등락이 섞이면 단순 2배보다 덜 벌고(복리 감쇠), 하락 폭은 2배 가까이 커집니다.', '']
    for key in ['A 변동성돌파 K=0.5', 'B 20MA스윙 익7/손3.5']:
        b2, b1 = m_of('494310', key), m_of('091160', key)
        lines.append(f"- {key}: 2X 누적 {fmt(b2['cum'])}%/MDD {fmt(b2['mdd'])}% vs 1X 누적 {fmt(b1['cum'])}%/MDD {fmt(b1['mdd'])}%")
    lines.append('')
    # 추천: 공통 구간, 레버리지 3종 × A/B 파라미터, 점수 = CAGR / |MDD|, 슬리피지 포함
    cand = []
    for t in LEV3:
        for key, v in results[(True, '공통 구간', t)].items():
            if key.startswith('C'):
                continue
            m = metrics(*v)
            if m['n'] < 10:
                continue
            m2 = metrics(*results[(True, '최근 2년', t)][key]) if (True, '최근 2년', t) in results else None
            score = m['cagr'] / max(abs(m['mdd']), 1)
            cand.append((score, t, key, m, m2))
    cand.sort(reverse=True)
    lines += ['## 추천 (레버리지 3종 · 시드 50만 원 · 슬리피지 포함 · 점수 = CAGR ÷ |MDD|)', '',
              '| 순위 | 종목 | 전략·파라미터 | 공통 CAGR | 공통 MDD | 거래 | 최근2년 CAGR | 최근2년 MDD | 점수 |', '|---|---|---|---|---|---|---|---|---|']
    for i, (s, t, key, m, m2) in enumerate(cand[:6], 1):
        lines.append(f"| {i} | {t} | {key} | {fmt(m['cagr'])} | {fmt(m['mdd'])} | {m['n']} | {fmt(m2['cagr']) if m2 else '—'} | {fmt(m2['mdd']) if m2 else '—'} | {fmt(s, 2)} |")
    best = cand[0] if cand else None
    if best:
        _, t, key, m, _m2 = best
        eq, _ = results[(True, '공통 구간', t)][key]
        mo = monthly(eq)
        bh = monthly(results[(True, '공통 구간', t)]['C 단순보유'][0])
        lines += ['', f'### 1위 월별 수익률: {TICKERS[t]} `{t}` · {key} (vs 단순 보유)', '', '| 월 | 전략(%) | 단순 보유(%) |', '|---|---|---|']
        for d, v in mo.items():
            lines.append(f"| {d.strftime('%Y-%m')} | {v:+.2f} | {bh.get(d, float('nan')):+.2f} |")
    lines += ['', '## 주의', '- 과거 2년(사실상 2개 국면) 결과라 과최적화 위험이 큽니다. 파라미터는 K·익절/손절 3단계만 비교했습니다.',
              '- 변동성 돌파는 장중 돌파가격에 체결된다고 가정합니다(실제는 호가·체결 지연으로 더 불리할 수 있음).',
              '- 50만 원 시드는 고가 ETF에서 정수 주수 제약으로 현금이 남습니다 (예: 122630은 한때 20만 원대 → 2~3주만 삼). 마지막 종가: ' + ', '.join(f"{t} {data[t]['Close'].iloc[-1]:,.0f}원" for t in TICKERS) + '.',
              '- 데이터: 이 실행 환경에서는 pykrx(KRX 로그인 필요·KRX 서버 막힘)와 FinanceDataReader(네이버 서버 막힘)가 안 돼서 Yahoo 일봉(.KS)을 썼습니다. 내 PC에서 돌리면 pykrx/FDR가 먼저 쓰입니다.',
              '- 2026년 구간은 하루 ±20% 넘는 날이 여러 번 있는 매우 거친 장이었습니다 (예: 2026-07-31 반도체 2X +60%). 결과가 이 몇 날에 크게 좌우됩니다.', '']
    rep = '\n'.join(lines)
    os.makedirs(a.out, exist_ok=True)
    open(os.path.join(a.out, 'backtest_kr_leverage_report.md'), 'w').write(rep)
    # 차트
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib import font_manager
    fig, axes = plt.subplots(len(TICKERS), 1, figsize=(11, 3.2 * len(TICKERS)), sharex=False)
    for ax, t in zip(axes, TICKERS):
        res = results[(True, '공통 구간', t)]
        for key in ['A 변동성돌파 K=0.5', 'B 20MA스윙 익7/손3.5', 'C 단순보유']:
            e = res[key][0]
            ax.plot(e.index, (e / SEED - 1) * 100, label={'A 변동성돌파 K=0.5': 'A breakout K=0.5', 'B 20MA스윙 익7/손3.5': 'B MA20 swing TP7/SL3.5', 'C 단순보유': 'C buy & hold'}[key])
        ax.set_title(f'{t}  cumulative return % (since {COMMON_START}, slippage on)')
        ax.axhline(0, color='#888', lw=0.6); ax.legend(fontsize=8); ax.grid(alpha=0.3)
    fig.tight_layout(); fig.savefig(os.path.join(a.out, 'equity_curve.png'), dpi=110)
    print(rep)


if __name__ == '__main__':
    main()
