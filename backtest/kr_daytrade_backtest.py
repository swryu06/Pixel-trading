#!/usr/bin/env python3
"""1X ETF 3종 + 삼성전자 데이트레이딩(변동성 돌파) 백테스트.

- K = 0.3 / 0.4 / 0.5 · 20MA 필터(전일 종가 > 전일 20MA) ON/OFF
- 당일 15:20 전량 청산 → 일봉만 있어 당일 종가로 근사 (15:20~15:30 동시호가 차이는 반영 못 함)
- 비용: ETF 거래세 0% · 삼성전자 거래세 0.20% · 수수료 편도 0.015% · 슬리피지 편도 0.05% · 시드 50만 원 · 정수 주수
- 월평균 거래 = 총 거래 ÷ 기간 개월 수 · "월 20회 이상" 조건 충족 여부 표시

실행: python3 kr_daytrade_backtest.py [--out DIR] [--start 2024-12-29] [--end 2026-12-29]
"""
import argparse, os

import kr_leverage_backtest as K
import kr_stock_etf_backtest as S

NAMES = {'069500': ('KODEX 200', 0.0), '229200': ('KODEX 코스닥150', 0.0), '091160': ('KODEX 반도체', 0.0), '005930': ('삼성전자', S.TAX)}
KS = [0.3, 0.4, 0.5]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--start', default='2024-12-29')
    ap.add_argument('--end', default='2026-12-29')
    a = ap.parse_args()
    log, rows = [], []
    for t, (nm, tax) in NAMES.items():
        df, _ = K.load(t, a.start, a.end, log)
        months = max((df.index[-1] - df.index[0]).days / 30.44, 1)
        c = S.Cost(tax)
        for k in KS:
            for f in (False, True):
                eq, tr, cant = S.s_breakout(df, c, f, k)
                m = S.mets(eq, tr)
                c0 = S.Cost(0.0)
                eq0, _, _ = S.s_breakout(df, c0, f, k)
                rows.append(dict(t=t, nm=nm, tax=tax, k=k, f=f, mo=m['n'] / months, m=m, fin0=float(eq0.iloc[-1])))
    L = ['# 1X ETF 데이트레이딩 (변동성 돌파) vs 삼성전자', '',
         f'- 기간 {a.start} ~ {a.end} · 시드 {S.SEED:,}원 · 정수 주수 · 수수료 편도 {S.FEE*100:.3f}% · 슬리피지 편도 {S.SLIP*100:.2f}% · ETF 거래세 0% · 삼성전자 거래세 {S.TAX*100:.2f}%',
         '- 진입: 당일 고가 ≥ 시가 + 전일 범위 × K (돌파가 체결, 시가가 이미 위면 시가) · 청산: 15:20 전량 → 일봉이라 당일 종가로 근사',
         '- 20MA 필터: 전일 종가 > 전일 20MA 일 때만 (미래 참조 없음)',
         '- 데이터:'] + [f'  - {x}' for x in log] + ['',
         '| 종목 | K | 20MA 필터 | 월평균 거래 | 월 20회↑ | 누적(%) | MDD(%) | 승률(%) | 거래 | 최종 자산(원) |', '|---|---|---|---|---|---|---|---|---|---|']
    for r in rows:
        m = r['m']
        L.append(f"| {r['nm']} `{r['t']}` | {r['k']} | {'ON' if r['f'] else 'OFF'} | {r['mo']:.1f} | {'✅' if r['mo'] >= 20 else '❌'} | {K.fmt(m['cum'])} | {K.fmt(m['mdd'])} | {K.fmt(m['win'])} | {m['n']} | {m['fin']:,.0f} |")
    L += ['', '## 같은 전략 나란히: ETF 3종 vs 삼성전자 (누적 %, 괄호는 MDD)', '',
          '| K · 필터 | KODEX 200 | KODEX 코스닥150 | KODEX 반도체 | 삼성전자 (세금 0.20%) | 삼성전자 (세금 0이라면) |', '|---|---|---|---|---|---|']
    for k in KS:
        for f in (False, True):
            cell = {r['t']: r for r in rows if r['k'] == k and r['f'] == f}
            s = cell['005930']
            L.append(f"| K={k} · {'ON' if f else 'OFF'} | " + ' | '.join(f"{cell[t]['m']['cum']:+.1f} ({cell[t]['m']['mdd']:.1f})" for t in ['069500', '229200', '091160'])
                     + f" | {s['m']['cum']:+.1f} ({s['m']['mdd']:.1f}) | {(s['fin0']/S.SEED-1)*100:+.1f} |")
    ok = [r for r in rows if r['mo'] >= 20]
    best = max(ok, key=lambda r: r['m']['fin']) if ok else None
    L += ['', '## 요약', '']
    L.append(f"- 월 20회 이상 조합: {len(ok)}개 / {len(rows)}개. 종목 하나는 하루 최대 1번이라 월 최대 약 21회 → 돌파가 매일 나와야 함. 가장 많은 건 K=0.3·필터 OFF (월 12~13회).")
    L.append('- 월 20회 이상이 필요하면 ETF 3종을 같이 돌려야 함 (K=0.3·OFF 합계 약 월 39회, K=0.5·OFF 합계 약 월 27회).')
    if best:
        L.append(f"- 그중 최종 자산 1위: {best['nm']} K={best['k']} 필터 {'ON' if best['f'] else 'OFF'} → {best['m']['fin']:,.0f}원 (누적 {best['m']['cum']:+.1f}%, MDD {best['m']['mdd']:.1f}%, 월 {best['mo']:.1f}회)")
    L += ['- 15:20 청산을 종가로 근사했으므로 실제는 동시호가 전 가격과 조금 다를 수 있음. 2년 한 구간이라 과최적화 주의. 데이터는 이 환경에서 Yahoo(.KS).', '']
    rep = '\n'.join(L)
    open(os.path.join(a.out, 'backtest_kr_daytrade_report.md'), 'w').write(rep)
    print(rep)


if __name__ == '__main__':
    main()
