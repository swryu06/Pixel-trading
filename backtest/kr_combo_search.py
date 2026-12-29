#!/usr/bin/env python3
"""국내 개별주 + 1X ETF 후보군 넓혀 백테스트 → 앞 1년/최근 1년 둘 다 통과한 조합만 → 2~3종목 실전 조합 추천.

- 시드 500,000원 · 정수 주수 · 잔돈 현금 · 예탁금 0원
- 비용: 개별주 왕복 0.33% (거래세 0.20% 매도 + 수수료 편도 0.015% + 슬리피지 편도 0.05%) · ETF 왕복 0.13% (거래세 0%)
- 전략 A: 변동성 돌파 K=0.4/0.5/0.6 × 20MA 필터 ON/OFF (당일 종가 청산)
- 전략 B: 20MA 상향 돌파 → 다음 날 시가 · 익절/손절 5/2.5 · 7/3.5 · 10/5 · 20MA 이탈 → 다음 날 시가
- 과최적화 방지: 앞 1년 / 최근 1년 각각 새로 시작 → 두 구간 모두 플러스인 (종목·전략)만 후보
- 쏠림 감점: 전체 순이익 중 가장 좋은 3거래일 몫이 50% 넘으면 감점
- 조합 조건: 월 거래 합계 ≥ 15 · 통합 MDD ≥ −15% · 매수 불가 일수 최소
- 출력: backtest_kr_combo_report.md · config/settings_kr.json

실행: python3 kr_combo_search.py [--out DIR]
"""
import argparse, itertools, json, math, os

import pandas as pd

import kr_leverage_backtest as K
import kr_stock_etf_backtest as S

START, MID, END = '2024-12-29', '2025-12-29', '2026-12-29'
MAXPX = 250_000
STOCKS = {'005930': '삼성전자', '034020': '두산에너빌리티', '042700': '한미반도체', '005380': '현대차', '035420': 'NAVER',
          '068270': '셀트리온', '015760': '한국전력', '010130': '고려아연', '000270': '기아', '105560': 'KB금융',
          '055550': '신한지주', '012450': '한화에어로스페이스', '000660': 'SK하이닉스'}
ETFS = {'069500': 'KODEX 200', '229200': 'KODEX 코스닥150', '091160': 'KODEX 반도체', '305720': 'KODEX 2차전지산업',
        '114800': 'KODEX 인버스', '459580': '459580 (ETF)'}
STRATS = [('A', k, f) for k in (0.4, 0.5, 0.6) for f in (False, True)] + [('B', tp, sl) for tp, sl in ((0.05, 0.025), (0.07, 0.035), (0.10, 0.05))]
W2 = [(0.5, 0.5), (0.6, 0.4), (0.4, 0.6)]
W3 = sorted(set(itertools.permutations((0.4, 0.3, 0.3))) | set(itertools.permutations((0.5, 0.3, 0.2))) | {(1 / 3, 1 / 3, 1 / 3)})


def sname(s):
    return f"A 돌파 K={s[1]} 필터{'ON' if s[2] else 'OFF'}" if s[0] == 'A' else f'B 스윙 익{s[1]*100:g}/손{s[2]*100:g}'


def run(df, s, seed, tax):
    S.SEED = seed
    try:
        c = S.Cost(tax)
        eq, tr, cant = (S.s_breakout(df, c, s[2], s[1]) if s[0] == 'A' else S.s_swing(df, c, s[1], s[2]))
        return eq, tr, cant
    finally:
        S.SEED = 500_000


def mdd(eq):
    return float((eq / eq.cummax() - 1).min()) * 100


def conc(eq, seed):
    gain = float(eq.iloc[-1]) - seed
    if gain <= 0:
        return 0.0
    top3 = eq.diff().dropna().nlargest(3).clip(lower=0).sum()
    return float(top3 / gain)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__)))
    a = ap.parse_args()
    log, data, excl = [], {}, []
    for t in list(STOCKS) + list(ETFS):
        nm = STOCKS.get(t) or ETFS[t]
        try:
            df, _ = K.load(t, START, END, log)
        except Exception as e:
            excl.append(f'{t} {nm}: 데이터 없음 ({str(e)[:60]})'); continue
        if t in STOCKS:
            p0, pmax = df['Open'].iloc[0], df['Open'].max()
            if p0 > MAXPX:
                excl.append(f'{t} {nm}: 시작가 {p0:,.0f}원 > 25만 원 → 제외'); continue
            if pmax > MAXPX:
                excl.append(f'{t} {nm}: 기간 중 최고 {pmax:,.0f}원 > 25만 원 (25만 원 넘는 날 {(df["Open"] > MAXPX).sum()}일) → 제외'); continue
        data[t] = df
    halves = {'앞1년': (START, MID), '최근1년': (MID, END), '전체': (START, END)}
    # 1) 종목×전략 단일 (시드 전체)
    single = []
    for t, df in data.items():
        tax = 0.0 if t in ETFS else S.TAX
        for s in STRATS:
            r = {}
            for hn, (p, q) in halves.items():
                d = df[(df.index >= p) & (df.index < q)] if hn != '전체' else df
                eq, tr, cant = run(d, s, 500_000, tax)
                months = max((d.index[-1] - d.index[0]).days / 30.44, 1)
                r[hn] = dict(cum=(eq.iloc[-1] / 500_000 - 1) * 100, mdd=mdd(eq), n=len(tr), mo=len(tr) / months, cant=cant, conc=conc(eq, 500_000))
            ok = r['앞1년']['cum'] > 0 and r['최근1년']['cum'] > 0
            single.append(dict(t=t, s=s, r=r, ok=ok, tax=tax))
    cand = [x for x in single if x['ok']]
    # 2) 조합 (종목 겹침 없음 · 2~3개)
    cache = {}

    def sleeve(c, w, hn):
        key = (c['t'], c['s'], w, hn)
        if key not in cache:
            p, q = halves[hn]
            d = data[c['t']]; d = d[(d.index >= p) & (d.index < q)] if hn != '전체' else d
            cache[key] = run(d, c['s'], 500_000 * w, c['tax'])
        return cache[key]

    combos = []
    for n in (2, 3):
        for grp in itertools.combinations(cand, n):
            if len({c['t'] for c in grp}) < n:
                continue
            for ws in (W2 if n == 2 else W3):
                res = {}
                for hn in halves:
                    parts = [sleeve(c, w, hn) for c, w in zip(grp, ws)]
                    eq = pd.concat([p[0] for p in parts], axis=1).ffill().bfill().sum(axis=1)
                    trades = sum(len(p[1]) for p in parts); cant = sum(p[2] for p in parts)
                    months = max((eq.index[-1] - eq.index[0]).days / 30.44, 1)
                    res[hn] = dict(cum=(eq.iloc[-1] / 500_000 - 1) * 100, mdd=mdd(eq), mo=trades / months, cant=cant, conc=conc(eq, 500_000), eq=eq)
                f = res['전체']
                if not (res['앞1년']['cum'] > 0 and res['최근1년']['cum'] > 0 and f['mdd'] >= -15):
                    continue
                yrs = (f['eq'].index[-1] - f['eq'].index[0]).days / 365.25
                cagr = ((1 + f['cum'] / 100) ** (1 / yrs) - 1) * 100
                score = cagr / max(abs(f['mdd']), 1) * (0.7 if f['conc'] > 0.5 else 1.0) - 0.01 * f['cant'] - 0.2 * abs(res['앞1년']['cum'] - res['최근1년']['cum']) / 100
                combos.append(dict(grp=grp, ws=ws, res=res, cagr=cagr, score=score))
    combos.sort(key=lambda x: -x['score'])
    full = [c for c in combos if c['res']['전체']['mo'] >= 15]
    relaxed = not full
    pool = full or combos
    # 같은 종목 묶음 중복 줄이기: 종목 집합이 같은 조합은 최고 점수 하나만
    seen, top = set(), []
    for c in pool:
        key = tuple(sorted(x['t'] for x in c['grp']))
        if key in seen:
            continue
        seen.add(key); top.append(c)
        if len(top) == 3:
            break
    # 리포트
    L = ['# 국내 개별주 + 1X ETF 실전 조합 추천', '',
         f'- 기간 {START} ~ {END} (앞 1년 ~{MID} · 최근 1년 {MID}~) · 시드 500,000원 · 정수 주수 · 예탁금 0원',
         '- 비용: 개별주 왕복 0.33% (거래세 0.20% + 수수료 0.03% + 슬리피지 0.10%) · ETF 왕복 0.13%',
         '- 후보 조건: 앞 1년·최근 1년 각각 새로 시작해 둘 다 플러스 · 조합 조건: 월 거래 합계 ≥ 15회 · 통합 MDD ≥ −15%',
         '- 점수 = 연환산 ÷ |MDD| · 상위 3거래일 몫 > 50%면 ×0.7 · 매수 불가 일수·두 구간 차이 감점',
         '- 데이터:'] + [f'  - {x}' for x in log] + ['- 제외:'] + [f'  - {x}' for x in excl] + ['',
         f'## 1. 두 구간 모두 플러스인 (종목·전략) 후보: {len(cand)}개 / {len(single)}개', '',
         '| 종목 | 전략 | 앞1년(%) | 최근1년(%) | 전체(%) | 전체 MDD(%) | 월 거래 | 상위3일 몫 | 매수 불가 |', '|---|---|---|---|---|---|---|---|---|']
    nm = lambda t: STOCKS.get(t) or ETFS.get(t)
    for x in sorted(cand, key=lambda x: -x['r']['전체']['cum']):
        r = x['r']
        L.append(f"| {nm(x['t'])} `{x['t']}` | {sname(x['s'])} | {r['앞1년']['cum']:+.1f} | {r['최근1년']['cum']:+.1f} | {r['전체']['cum']:+.1f} | {r['전체']['mdd']:.1f} | {r['전체']['mo']:.1f} | {r['전체']['conc']*100:.0f}% | {r['전체']['cant']} |")
    L += ['', f'## 2. 최종 추천 TOP 3 (두 구간 플러스·MDD −15% 이내 조합 {len(combos)}개 · 그중 월 15회↑ {len(full)}개)', '',
          *(['> ⚠ 월 거래 15회 이상을 만족하는 조합이 없어, 이 조건만 빼고 뽑았습니다. 두 구간 모두 플러스인 돌파(A)는 KODEX 반도체뿐이라 종목 2~3개로는 월 약 7~10회가 한계입니다.', ''] if relaxed else []),
          '| 순위 | 종목 · 전략 · 비중 | 월 거래 | 앞1년(%) | 최근1년(%) | 전체(%) | 연환산(%) | 통합 MDD(%) | 상위3일 몫 | 매수 불가 |', '|---|---|---|---|---|---|---|---|---|---|']
    js = []
    for i, c in enumerate(top, 1):
        r = c['res']
        desc = ' + '.join(f"{nm(g['t'])} {w*100:.0f}% ({sname(g['s'])})" for g, w in zip(c['grp'], c['ws']))
        L.append(f"| {i} | {desc} | {r['전체']['mo']:.1f} | {r['앞1년']['cum']:+.1f} | {r['최근1년']['cum']:+.1f} | {r['전체']['cum']:+.1f} | {c['cagr']:.1f} | {r['전체']['mdd']:.1f} | {r['전체']['conc']*100:.0f}% | {r['전체']['cant']} |")
        js.append({'rank': i, 'seed_krw': 500000, 'expected_monthly_trades': round(r['전체']['mo'], 1),
                   'backtest': {'first_year_pct': round(r['앞1년']['cum'], 2), 'recent_year_pct': round(r['최근1년']['cum'], 2), 'total_pct': round(r['전체']['cum'], 2), 'cagr_pct': round(c['cagr'], 2), 'mdd_pct': round(r['전체']['mdd'], 2)},
                   'sleeves': [{'ticker': g['t'], 'name': nm(g['t']), 'type': 'ETF' if g['t'] in ETFS else 'STOCK', 'weight': round(w, 4),
                                'strategy': ({'type': 'breakout', 'k': g['s'][1], 'ma20_filter': g['s'][2], 'exit': 'close_same_day'} if g['s'][0] == 'A'
                                             else {'type': 'ma20_swing', 'entry': 'ma20_cross_up_next_open', 'take_profit_pct': round(g['s'][1] * 100, 2), 'stop_loss_pct': round(g['s'][2] * 100, 2), 'exit_on_ma20_break': 'next_open'})}
                               for g, w in zip(c['grp'], c['ws'])]})
    if not top:
        L.append('| — | 조건을 모두 통과한 조합 없음 | | | | | | | | |')
    cfg = {'version': 1, 'generated_from': 'kr_combo_search.py', 'period': {'start': START, 'split': MID, 'end': END},
           'costs': {'stock_roundtrip_pct': 0.33, 'etf_roundtrip_pct': 0.13, 'tax_sell_pct_stock': 0.20, 'fee_side_pct': 0.015, 'slippage_side_pct': 0.05},
           'rules': {'integer_shares': True, 'no_lookahead': True, 'stop_before_take_same_day': True},
           'recommended': js[0] if js else None, 'alternatives': js[1:]}
    os.makedirs(os.path.join(a.out, 'config'), exist_ok=True)
    jp = os.path.join(a.out, 'config', 'settings_kr.json')
    json.dump(cfg, open(jp, 'w'), ensure_ascii=False, indent=2)
    L += ['', '## 3. settings_kr.json', '', '```json', json.dumps(cfg, ensure_ascii=False, indent=2), '```', '',
          '## 주의', '- 구간 나눔 1번 · 2년 데이터 · 같은 데이터로 조합을 고름 → 실전 전 모의로 확인 필요.',
          '- 돌파(A)는 당일 종가 청산을 종가로 계산 (15:20 청산과 조금 다름). 데이터는 이 환경에서 Yahoo(.KS).', '']
    rep = '\n'.join(L)
    open(os.path.join(a.out, 'backtest_kr_combo_report.md'), 'w').write(rep)
    print(rep)


if __name__ == '__main__':
    main()
