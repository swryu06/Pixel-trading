"""성적표: python3 -m engine.report [--mode dry] [--evaluate]

거래 일지, AI·규칙 예측 채점, 실거래 준비도를 터미널에 보여 준다.
--evaluate 를 붙이면 채점이 덜 된 예측을 토스 일봉으로 지금 채점한다 (dry/live 키 필요).
"""
import argparse
import json
from pathlib import Path

from .config import Config
from .perf import HORIZONS, Tracker

SRC = {"TA": "AI 리서치 (TradingAgents)", "RULES": "규칙 신호 (애널리스트 4명)"}


def pct(v, d=2):
    return "-" if v is None else f"{v:+.{d}f}%"


def show_trades(st, mode):
    print(f"\n■ 거래 성적 ({mode} 모드, 청산된 거래 · 수수료·세금 뺀 값)")
    if not st["trades"]:
        print("  아직 청산된 거래가 없습니다")
        return
    print(f"  거래 {st['trades']}회 · 승률 {st['win_rate']:.1f}% · 손익비(PF) {st['profit_factor']:.2f}")
    print(f"  누적 손익 {st['pnl_krw']:+,.0f}원 ({pct(st['pnl_pct'])}) · 최대 낙폭 {st['mdd_krw']:,.0f}원 ({st['mdd_pct']:.2f}%)")
    print(f"  평균 이익 {pct(st['avg_win_pct'])} / 평균 손실 {pct(st['avg_loss_pct'])} · 평균 보유 {st['avg_days']:.1f}일")
    for title, key in (("트레이더별", "by_trader"), ("종목별", "by_symbol"), ("청산 사유별", "by_exit")):
        print(f"  {title}: " + " | ".join(f"{k} {v['trades']}회 {v['wins'] / v['trades'] * 100:.0f}% {v['pnl_krw']:+,.0f}원"
                                         for k, v in st[key].items()))


def show_preds(ps):
    print("\n■ 예측 채점 (의견을 낸 뒤 N거래일 지난 종가로 채점)")
    if not ps:
        print("  아직 기록된 예측이 없습니다")
        return
    for src, s in ps.items():
        print(f"  [{SRC.get(src, src)}] 기록 {s['total']}건")
        for h in HORIZONS:
            x = s["h"][str(h)]
            if not x["n"]:
                print(f"    {h}일 뒤: 아직 채점된 것이 없습니다")
                continue
            hr = "-" if x["hit_rate"] is None else f"{x['hit_rate']:.0f}%"
            print(f"    {h}일 뒤: 채점 {x['n']}건 · 맞힘 {hr} (BUY·AVOID {x['scored']}건) · 그냥 오른 비율 "
                  f"{x['base_up']:.0f}%")
            print(f"      BUY 뒤 평균 {pct(x['buy_avg'])} ({x['buy_n']}건) · AVOID 뒤 {pct(x['avoid_avg'])} "
                  f"({x['avoid_n']}건) · 전체 평균 {pct(x['all_avg'])} · 차이 {pct(x['spread'])}")
            if src == "TA":
                print(f"      확신 {Config.TA_MIN_CONF}+ BUY (실제 매수 조건): {x['strong_n']}건 · 평균 {pct(x['strong_avg'])}")


def main(argv=None):
    ap = argparse.ArgumentParser(description="픽셀 트레이딩 펌 성적표")
    ap.add_argument("--mode", choices=["demo", "dry", "live"], default=Config.MODE)
    ap.add_argument("--evaluate", action="store_true", help="채점 안 된 예측을 토스 일봉으로 지금 채점")
    a = ap.parse_args(argv)
    t = Tracker(Config.DATA_DIR, a.mode)
    if a.evaluate:
        from .toss import TossClient
        api = TossClient(Config.BASE_URL, Config.CLIENT_ID, Config.CLIENT_SECRET, Config.ACCOUNT_SEQ or None)
        print(f"채점: {t.evaluate(lambda s: api.candles(s, '1d', 60))}건")
    cap = Config.CAPITAL_KRW + Config.CAPITAL_USD * 1400  # 화면용 근사 (원/달러 1400)
    st = t.trade_stats(t.trades(), cap)
    show_trades(st, a.mode)
    preds = t.pred_stats(t.predictions(), Config.TA_MIN_CONF)
    show_preds(preds)
    bt = None
    f = Path(Config.DATA_DIR) / "backtest" / "latest.json"
    if f.exists():
        bt = json.loads(f.read_text(encoding="utf-8"))
    dry = st if a.mode == "dry" else t.trade_stats(t.trades("dry"), cap)
    print("\n■ 실거래 준비도 (참고용, 모두 ✓ 이기 전엔 live 를 권하지 않습니다)")
    for item, ok, val in t.readiness(dry, preds, bt, Config.TA_ENABLED, Config.STYLE):
        print(f"  {'✓' if ok else '✗'} {item} — {val}")


if __name__ == "__main__":
    main()
