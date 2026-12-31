#!/usr/bin/env python3
"""4종목 통합 포트폴리오 최종 백테스트 (kr_bot.py 적용 전 확인).

- 091160 KODEX 반도체 35%: A 돌파 K=0.6 · 20MA 필터 끔 · 당일 종가 청산(15:20 근사)
- 229200 KODEX 코스닥150 25%: B 20MA 스윙 익10/손5
- 069500 KODEX 200 20%: B 20MA 스윙 익7/손3.5
- 042700 한미반도체 20%: A 돌파 K=0.5 · 당일 종가 청산 · 거래세 0.20%
- 월 1회 현금 상태 리밸런싱: 매달 첫 거래일 장 전에, 포지션 없는 칸들의 현금을 합쳐 목표 비중대로 다시 나눔
  (보유 중인 B 칸은 그대로 두고, 그 칸의 몫만큼 빼고 나눔)
- 비용: 수수료 편도 0.015% · 슬리피지 편도 0.05% · ETF 거래세 0% · 개별주 0.20% · 정수 주수
- 결측: ① 매수 신호가 났는데 1주도 못 산 날 ② 그 칸 현금 < 시가(1주) 인 날
- 통과 기준: 앞 1년·최근 1년 둘 다 플러스 + 통합 MDD ≥ −15% → config/settings_kr.json 반영

실행: python3 kr_final4_backtest.py [--out DIR] [--no-write]
"""
import argparse, json, math, os

import pandas as pd

import kr_leverage_backtest as K
import kr_stock_etf_backtest as S

START, MID, END = '2024-12-29', '2025-12-29', '2026-12-29'
SEED = 500_000
NAMES = {'091160': 'KODEX 반도체', '229200': 'KODEX 코스닥150', '069500': 'KODEX 200', '042700': '한미반도체'}
BASE = [('091160', 0.35, ('A', 0.6, False)), ('229200', 0.25, ('B', 0.10, 0.05)), ('069500', 0.20, ('B', 0.07, 0.035)), ('042700', 0.20, ('A', 0.5, False))]
ALT = [('091160', 0.35, ('A', 0.6, False)), ('229200', 0.25, ('B', 0.10, 0.05)), ('069500', 0.15, ('B', 0.07, 0.035)), ('042700', 0.25, ('A', 0.5, False))]


def sname(s):
    return f"A 돌파 K={s[1]} 필터{'ON' if s[2] else 'OFF'}" if s[0] == 'A' else f'B 스윙 익{s[1]*100:g}/손{s[2]*100:g}'


def simulate(data, cfg, start, end, rebalance=True):
    dfs = {t: data[t][(data[t].index >= start) & (data[t].index < end)] for t, _, _ in cfg}
    cal = sorted(set().union(*[set(d.index) for d in dfs.values()]))
    st = {}
    for t, w, s in cfg:
        d = dfs[t]; ma = d['Close'].rolling(20).mean(); above = d['Close'] > ma
        st[t] = dict(w=w, s=s, c=S.Cost(0.0 if t != '042700' else S.TAX), cash=SEED * w, n=0, cost=0.0, entry=0.0,
                     pb=False, ps=False, tr=[], cant=0, short=0, rng=(d['High'] - d['Low']).shift(1),
                     ok=above.shift(1, fill_value=False), buy=above & ~above.shift(1, fill_value=False), sell=d['Close'] < ma,
                     last=None, df=d)
    eq, mon = [], None
    for day in cal:
        if rebalance and mon is not None and day.month != mon:
            flat = [x for x in st.values() if x['n'] == 0]
            pool = sum(x['cash'] for x in flat)
            wsum = sum(x['w'] for x in flat)
            for x in flat:
                x['cash'] = pool * x['w'] / wsum if wsum else x['cash']
        mon = day.month
        for t, x in st.items():
            d = x['df']
            if day not in d.index:
                continue
            o, h, l, cl = d.loc[day, ['Open', 'High', 'Low', 'Close']]
            if o * (1 + S.SLIP) * (1 + S.FEE) > x['cash'] + (x['n'] * o if x['n'] else 0) and x['n'] == 0:
                x['short'] += 1
            if x['s'][0] == 'A':
                g = x['rng'].loc[day]
                if not math.isnan(g) and g > 0 and (not x['s'][2] or bool(x['ok'].loc[day])):
                    tgt = o + g * x['s'][1]
                    if h >= tgt:
                        n, cost = x['c'].buy(x['cash'], max(tgt, o))
                        if n == 0:
                            x['cant'] += 1
                        else:
                            got = x['c'].sell(n, cl); x['tr'].append((got - cost) / cost); x['cash'] += got - cost
            else:
                tp, sl = x['s'][1], x['s'][2]
                if x['n'] > 0 and x['ps']:
                    got = x['c'].sell(x['n'], o); x['tr'].append((got - x['cost']) / x['cost']); x['cash'] += got; x['n'] = 0
                elif x['n'] == 0 and x['pb']:
                    m, cst = x['c'].buy(x['cash'], o)
                    if m == 0:
                        x['cant'] += 1
                    else:
                        x['n'], x['cost'], x['entry'] = m, cst, o * (1 + S.SLIP); x['cash'] -= cst
                x['pb'] = x['ps'] = False
                if x['n'] > 0:
                    stop, take = x['entry'] * (1 - sl), x['entry'] * (1 + tp)
                    px = o if (o <= stop or o >= take) else stop if l <= stop else take if h >= take else None
                    if px is not None:
                        got = x['c'].sell(x['n'], px); x['tr'].append((got - x['cost']) / x['cost']); x['cash'] += got; x['n'] = 0
                if x['n'] > 0 and bool(x['sell'].loc[day]):
                    x['ps'] = True
                if x['n'] == 0 and bool(x['buy'].loc[day]):
                    x['pb'] = True
            x['last'] = cl
        eq.append((day, sum(x['cash'] + x['n'] * (x['last'] or 0) for x in st.values())))
    # 마지막 날 보유분 청산 반영
    fin = 0.0
    for x in st.values():
        if x['n'] > 0:
            got = x['c'].sell(x['n'], x['last']); x['tr'].append((got - x['cost']) / x['cost']); fin += x['cash'] + got
        else:
            fin += x['cash']
    eq[-1] = (eq[-1][0], fin)
    e = pd.Series(dict(eq))
    months = max((e.index[-1] - e.index[0]).days / 30.44, 1)
    return dict(eq=e, cum=(fin / SEED - 1) * 100, mdd=float((e / e.cummax() - 1).min()) * 100,
                mo=sum(len(x['tr']) for x in st.values()) / months, days=len(cal),
                sl={t: dict(n=len(x['tr']), mo=len(x['tr']) / months, cant=x['cant'], short=x['short'],
                            win=(sum(r > 0 for r in x['tr']) / len(x['tr']) * 100) if x['tr'] else float('nan')) for t, x in st.items()})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--no-write', action='store_true')
    a = ap.parse_args()
    log, data = [], {}
    for t in NAMES:
        data[t], _ = K.load(t, START, END, log)
    hp = data['042700']
    L = ['# 4종목 통합 포트폴리오 최종 백테스트 (kr_bot.py 적용 전)', '',
         f'- 기간 {START} ~ {END} (앞 1년 ~{MID} · 최근 1년 {MID}~) · 시드 {SEED:,}원 · 정수 주수 · 잔돈 현금',
         '- 비용: 수수료 편도 0.015% · 슬리피지 편도 0.05% · ETF 거래세 0% · 한미반도체 거래세 0.20%',
         '- A 돌파는 당일 종가 청산(15:20 청산 근사) · B 스윙은 전일 종가 신호 → 다음 날 시가 (미래 참조 없음)',
         '- 월 1회 리밸런싱: 매달 첫 거래일 장 전에 포지션 없는 칸들의 현금을 목표 비중대로 다시 나눔 (보유 중 B 칸은 그대로)',
         f"- 한미반도체 시가 범위: {hp['Open'].min():,.0f} ~ {hp['Open'].max():,.0f}원 · 10만 원 넘는 날 {(hp['Open'] > 100_000).sum()}일 · 12.5만 원 넘는 날 {(hp['Open'] > 125_000).sum()}일 / {len(hp)}일",
         '- 데이터:'] + [f'  - {x}' for x in log] + ['']
    res = {}
    for key, cfg in (('기본 35:25:20:20', BASE), ('대안 35:25:15:25', ALT)):
        res[key] = {h: simulate(data, cfg, p, q) for h, (p, q) in {'앞1년': (START, MID), '최근1년': (MID, END), '전체': (START, '2100-01-01')}.items()}
    res['기본 (리밸런싱 없음)'] = {h: simulate(data, BASE, p, q, False) for h, (p, q) in {'앞1년': (START, MID), '최근1년': (MID, END), '전체': (START, '2100-01-01')}.items()}
    L += ['## 1. 통합 성과', '', '| 버전 | 앞 1년(%) | 최근 1년(%) | 전체(%) | 통합 MDD(%) | 월평균 거래 | 통과 |', '|---|---|---|---|---|---|---|']
    passed = {}
    for k, r in res.items():
        ok = r['앞1년']['cum'] > 0 and r['최근1년']['cum'] > 0 and r['전체']['mdd'] >= -15
        passed[k] = ok
        L.append(f"| {k} | {r['앞1년']['cum']:+.1f} | {r['최근1년']['cum']:+.1f} | {r['전체']['cum']:+.1f} | {r['전체']['mdd']:.1f} | {r['전체']['mo']:.1f} | {'✅' if ok else '❌'} |")
    L += ['', '## 2. 칸별 (전체 구간) · 결측', '', '| 버전 | 칸 | 전략 | 거래 | 월평균 | 승률(%) | 신호 났는데 1주 못 산 날 | 현금 < 1주 가격인 날 |', '|---|---|---|---|---|---|---|---|']
    for k, cfg in (('기본 35:25:20:20', BASE), ('대안 35:25:15:25', ALT)):
        for t, w, s in cfg:
            x = res[k]['전체']['sl'][t]
            L.append(f"| {k} | {NAMES[t]} `{t}` {w*100:.0f}% | {sname(s)} | {x['n']} | {x['mo']:.1f} | {K.fmt(x['win'])} | {x['cant']} | {x['short']} / {res[k]['전체']['days']} |")
    b, al = res['기본 35:25:20:20']['전체'], res['대안 35:25:15:25']['전체']
    choice = '대안 35:25:15:25' if (al['sl']['042700']['cant'] < b['sl']['042700']['cant'] and passed['대안 35:25:15:25'] and al['mdd'] >= b['mdd'] - 2) else '기본 35:25:20:20'
    if not passed[choice]:
        choice = next((k for k in ('기본 35:25:20:20', '대안 35:25:15:25') if passed[k]), None)
    L += ['', '## 3. 판정', '',
          f"- 한미반도체 칸 결측: 기본(20%) 신호 놓침 {b['sl']['042700']['cant']}일 · 현금 부족 {b['sl']['042700']['short']}일 → 대안(25%) {al['sl']['042700']['cant']}일 · {al['sl']['042700']['short']}일",
          f"- 선택: {choice or '없음 (통과 못 함 → settings_kr.json 그대로 둠)'}", '']
    if choice and not a.no_write:
        cfg = BASE if choice.startswith('기본') else ALT
        r = res[choice]
        p = os.path.join(a.out, 'config', 'settings_kr.json')
        js = json.load(open(p))
        old = js.get('recommended')
        js['recommended'] = {
            'name': f'4종목 통합 {choice}', 'seed_krw': SEED, 'rebalance': {'freq': 'monthly', 'when': 'first_trading_day_preopen', 'mode': 'flat_sleeves_cash_only'},
            'expected_monthly_trades': round(r['전체']['mo'], 1),
            'backtest': {'first_year_pct': round(r['앞1년']['cum'], 2), 'recent_year_pct': round(r['최근1년']['cum'], 2), 'total_pct': round(r['전체']['cum'], 2), 'mdd_pct': round(r['전체']['mdd'], 2),
                         'missed_buy_days': {t: r['전체']['sl'][t]['cant'] for t, _, _ in cfg}},
            'sleeves': [{'ticker': t, 'name': NAMES[t], 'type': 'STOCK' if t == '042700' else 'ETF', 'weight': w, 'sell_tax_pct': 0.2 if t == '042700' else 0.0,
                         'strategy': ({'type': 'breakout', 'k': s[1], 'ma20_filter': s[2], 'exit': 'close_same_day', 'exit_time': '15:20'} if s[0] == 'A'
                                      else {'type': 'ma20_swing', 'entry': 'ma20_cross_up_next_open', 'take_profit_pct': round(s[1] * 100, 2), 'stop_loss_pct': round(s[2] * 100, 2), 'exit_on_ma20_break': 'next_open'})}
                        for t, w, s in cfg]}
        alts = js.get('alternatives', [])
        if old and not any(x.get('rank') == old.get('rank') and x.get('sleeves') == old.get('sleeves') for x in alts):
            alts.insert(0, old)
        js['alternatives'] = alts
        json.dump(js, open(p, 'w'), ensure_ascii=False, indent=2)
        L.append('- config/settings_kr.json 의 recommended 를 이 구성으로 바꿈 (이전 1위는 alternatives 맨 앞으로).')
    L += ['', '## 주의', '- 15:20 청산은 일봉이라 종가로 근사 · 2년 한 구간 · 091160 A K=0.6 / 042700 A K=0.5는 같은 데이터로 고른 값이라 실전 전 모의 확인 권장 · 데이터 Yahoo(.KS).', '']
    rep = '\n'.join(L)
    open(os.path.join(a.out, 'backtest_kr_final4_report.md'), 'w').write(rep)
    print(rep)


if __name__ == '__main__':
    main()
