#!/usr/bin/env python3
"""통합 포트폴리오 백테스트 (kr_leverage_backtest.py 의 데이터·체결 규칙 그대로 사용).

- 비중: 122630 40% (B 20MA 스윙 익7/손3.5) + 233740 40% (B 익10/손5) + 494310 20% (A 변동성 돌파 K=0.5)
- 494310: 20일선 필터 없음 vs "전일 종가 > 전일 20MA 일 때만 돌파 진입" (미래 참조 없음)
- 칸(sleeve)별로 시드를 나눠 따로 굴리고 합산 (리밸런싱 없음)
- 과최적화 점검: 이전 구간(~2025-11-30) / 최근 1년(2025-12-01~) 을 각각 새로 시작해 돌리고,
  고른 파라미터가 두 구간 모두에서 같은 순위인지 확인

실행: python3 kr_portfolio_backtest.py [--out DIR] [--end YYYY-MM-DD]
"""
import argparse, datetime as dt, math, os

import pandas as pd

import kr_leverage_backtest as K

TOTAL = 500_000
SPLIT = '2025-12-01'
SLEEVES = [  # (종목, 비중, 전략 키)
    ('122630', 0.4, ('B', 0.07, 0.035)),
    ('233740', 0.4, ('B', 0.10, 0.05)),
    ('494310', 0.2, ('A', 0.5)),
]


def breakout_f(df, k, slip, ma_filter):
    """A 돌파 + (선택) 전일 종가 > 전일 20MA 일 때만 진입."""
    ma = df['Close'].rolling(20).mean()
    ok = (df['Close'] > ma).shift(1, fill_value=False)
    cash, eq, trades = K.SEED, [], []
    rng = (df['High'] - df['Low']).shift(1)
    for d, row in df.iterrows():
        r = rng.loc[d]
        if not math.isnan(r) and r > 0 and (not ma_filter or bool(ok.loc[d])):
            tgt = row['Open'] + r * k
            if row['High'] >= tgt:
                px = max(tgt, row['Open'])
                n, cost = K.buy_shares(cash, K.buy_fill(px, slip))
                if n > 0:
                    got = K.sell_cash(n, K.sell_fill(row['Close'], slip))
                    trades.append((got - cost) / cost)
                    cash = cash - cost + got
        eq.append((d, cash))
    return pd.Series(dict(eq)), trades


def run_sleeve(df, seed, spec, slip, ma_filter=False):
    K.SEED = seed
    try:
        if spec[0] == 'B':
            return K.strat_ma20(df, spec[1], spec[2], slip)
        return breakout_f(df, spec[1], slip, ma_filter)
    finally:
        K.SEED = 500_000


def m_of(eq, trades, seed):
    K.SEED = seed
    try:
        return K.metrics(eq, trades)
    finally:
        K.SEED = 500_000


def portfolio(data, start, end, slip, ma_filter):
    parts, trades = {}, []
    for t, w, spec in SLEEVES:
        df = data[t][(data[t].index >= start) & (data[t].index <= end)]
        eq, tr = run_sleeve(df, TOTAL * w, spec, slip, ma_filter and spec[0] == 'A')
        parts[t] = eq; trades += tr
    eq = pd.concat(parts, axis=1).ffill().dropna().sum(axis=1)
    return eq, trades, parts


def spec_name(spec):
    return f'B 익{spec[1]*100:g}/손{spec[2]*100:g}' if spec[0] == 'B' else f'A K={spec[1]}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--end', default=dt.date.today().isoformat())
    a = ap.parse_args()
    log, data = [], {}
    for t, _, _ in SLEEVES:
        data[t], _ = K.load(t, K.COMMON_START, a.end, log)
    start, end = K.COMMON_START, a.end
    L = ['# 통합 포트폴리오 백테스트', '',
         f'- 시드 {TOTAL:,}원 = 122630 40% (B 익7/손3.5) + 233740 40% (B 익10/손5) + 494310 20% (A K=0.5) · 칸별 따로 굴려 합산 (리밸런싱 없음)',
         f'- 비용·체결 규칙은 앞 리포트와 같음 (수수료 편도 {K.FEE*100:.3f}% · 슬리피지 편도 {K.SLIP*100:.2f}% · 정수 주수 · 같은 날 손절/익절이면 손절 먼저)',
         '- 20일선 필터: 494310 돌파는 "전일 종가 > 전일 20MA" 일 때만 진입 (그날 아침에 이미 아는 값)',
         '- 데이터:'] + [f'  - {x}' for x in log] + ['']
    res = {}
    for f in (False, True):
        res[f] = portfolio(data, start, end, K.SLIP, f)
    # 1) 전체 비교
    L += ['## 1. 전체 구간 통합 성과 (슬리피지 포함)', '', '| 버전 | 누적(%) | CAGR(%) | MDD(%) | 승률(%) | 손익비 | 거래 | 최종 자산(원) |', '|---|---|---|---|---|---|---|---|']
    for f in (False, True):
        eq, tr, _ = res[f]
        L.append(K.row_md('494310 필터 ' + ('있음' if f else '없음'), m_of(eq, tr, TOTAL)))
    L += ['', '### 칸별 (전체 구간)', '', '| 칸 | 누적(%) | CAGR(%) | MDD(%) | 승률(%) | 손익비 | 거래 | 최종 자산(원) |', '|---|---|---|---|---|---|---|---|']
    for t, w, spec in SLEEVES:
        df = data[t][data[t].index >= start]
        for f in ((False, True) if spec[0] == 'A' else (False,)):
            eq, tr = run_sleeve(df, TOTAL * w, spec, K.SLIP, f)
            L.append(K.row_md(f'{t} {spec_name(spec)}' + (' + 20MA 필터' if f else ''), m_of(eq, tr, TOTAL * w)))
    # 2) 월별
    L += ['', '## 2. 월별 수익률 (통합, %)', '', '| 월 | 필터 없음 | 필터 있음 |', '|---|---|---|']
    K.SEED = TOTAL
    mo0, mo1 = K.monthly(res[False][0]), K.monthly(res[True][0])
    K.SEED = 500_000
    for d in mo0.index:
        L.append(f"| {d.strftime('%Y-%m')} | {mo0[d]:+.2f} | {mo1.get(d, float('nan')):+.2f} |")
    pos0, pos1 = (mo0 > 0).mean() * 100, (mo1 > 0).mean() * 100
    L += ['', f'- 플러스 달 비율: 필터 없음 {pos0:.0f}% · 필터 있음 {pos1:.0f}% · 최악의 달: {mo0.min():+.1f}% / {mo1.min():+.1f}%', '']
    # 3) 구간 분리 (각각 새로 시작)
    p_before = (start, (pd.Timestamp(SPLIT) - pd.Timedelta(days=1)).date().isoformat())
    p_recent = (SPLIT, end)
    L += ['## 3. 과최적화 점검: 구간을 나눠 각각 새로 시작', '',
          f'- 이전 구간 {p_before[0]} ~ {p_before[1]} · 최근 1년 {p_recent[0]} ~ {p_recent[1]}', '',
          '| 버전 | 구간 | 누적(%) | CAGR(%) | MDD(%) | 거래 |', '|---|---|---|---|---|---|']
    for f in (False, True):
        for nm, (s, e) in (('이전', p_before), ('최근 1년', p_recent)):
            eq, tr, _ = portfolio(data, s, e, K.SLIP, f)
            m = m_of(eq, tr, TOTAL)
            L.append(f"| 필터 {'있음' if f else '없음'} | {nm} | {K.fmt(m['cum'])} | {K.fmt(m['cagr'])} | {K.fmt(m['mdd'])} | {m['n']} |")
    # 파라미터 순위 안정성
    L += ['', '### 고른 파라미터가 두 구간 모두에서 좋은가 (칸별 후보 비교 · CAGR %)', '',
          '| 칸 | 후보 | 이전 CAGR | 최근 1년 CAGR | 이전 순위 | 최근 순위 |', '|---|---|---|---|---|---|']
    stable = []
    for t, w, spec in SLEEVES:
        cands = [('B', tp, sl) for tp, sl in K.TPSL_LIST] + [('A', k) for k in K.K_LIST]
        rows = []
        for c in cands:
            r = []
            for s, e in (p_before, p_recent):
                df = data[t][(data[t].index >= s) & (data[t].index <= e)]
                eq, tr = run_sleeve(df, TOTAL * w, c, K.SLIP, False)
                r.append(m_of(eq, tr, TOTAL * w)['cagr'])
            rows.append((c, r))
        rk = [sorted(rows, key=lambda x: -x[1][i]) for i in (0, 1)]
        for c, r in rows:
            r0 = [x[0] for x in rk[0]].index(c) + 1; r1 = [x[0] for x in rk[1]].index(c) + 1
            mark = ' ◀ 고른 것' if c == spec else ''
            L.append(f'| {t} | {spec_name(c)}{mark} | {K.fmt(r[0])} | {K.fmt(r[1])} | {r0} | {r1} |')
            if c == spec:
                stable.append((t, spec_name(c), r0, r1, len(cands), r[0], r[1]))
    L += ['', '### 판정', '']
    for t, nm, r0, r1, n, c0, c1 in stable:
        verdict = '안정 (두 구간 모두 상위)' if r0 <= 2 and r1 <= 2 else ('한쪽 구간만 좋음 → 과최적화 의심' if min(r0, r1) <= 2 else '두 구간 모두 상위 아님')
        L.append(f'- {t} {nm}: 이전 {r0}위/{n} · 최근 {r1}위/{n} (CAGR {c0:+.1f}% → {c1:+.1f}%) → {verdict}')
    L += ['', '## 주의', '- 구간 나눔은 1번뿐이고 최근 1년은 거친 장이라, 한 구간 결과로 확정하기 어렵습니다.',
          '- 칸별로 따로 굴려 합산하므로 시간이 지나면 비중이 바뀝니다 (리밸런싱 없음).',
          '- 데이터는 앞 리포트와 같은 소스(이 환경에서는 Yahoo .KS)입니다.', '']
    rep = '\n'.join(L)
    open(os.path.join(a.out, 'backtest_kr_portfolio_report.md'), 'w').write(rep)
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(2, 1, figsize=(11, 7), gridspec_kw={'height_ratios': [3, 1.4]})
    for f, lab in ((False, 'portfolio (494310 no filter)'), (True, 'portfolio (494310 MA20 filter)')):
        eq = res[f][0]
        ax[0].plot(eq.index, (eq / TOTAL - 1) * 100, label=lab)
        ax[1].plot(eq.index, (eq / eq.cummax() - 1) * 100, label=lab)
    for a_ in ax:
        a_.axvline(pd.Timestamp(SPLIT), color='#c33', ls='--', lw=0.8); a_.grid(alpha=0.3); a_.legend(fontsize=8)
    ax[0].set_title('Combined portfolio cumulative return % (slippage on) · red line = 2025-12-01 split')
    ax[1].set_title('Drawdown %')
    fig.tight_layout(); fig.savefig(os.path.join(a.out, 'portfolio_equity_curve.png'), dpi=110)
    print(rep)


if __name__ == '__main__':
    main()
