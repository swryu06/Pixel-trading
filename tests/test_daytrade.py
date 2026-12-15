"""단타(STYLE=day) 테스트. 실행: python3 -m unittest discover -s tests -v"""
import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from test_engine import Base, LiveBase  # noqa: E402
from engine import backtest as BT, core as C, strategy as S  # noqa: E402
from engine.config import Config  # noqa: E402
from engine.perf import Tracker  # noqa: E402


def mbar(i, o, c, v=1000, t0=dt.datetime(2026, 3, 2, 9, 0, tzinfo=C.KST)):
    return {"t": (t0 + dt.timedelta(minutes=i)).isoformat(), "o": o, "h": max(o, c) * 1.0005,
            "l": min(o, c) * .9995, "c": c, "v": v}


def rising_minutes(n=60, step=.002, p=50_000.0, day=dt.date(2026, 3, 2), vol_spike=True):
    t0 = dt.datetime(day.year, day.month, day.day, 9, 0, tzinfo=C.KST)
    out = []
    for i in range(n):
        out.append(mbar(i, p, p * (1 + step), 3000 if vol_spike and i >= n - 5 else 1000, t0))
        p *= 1 + step
    return out


class DayBase(Base):
    def setUp(self):
        super().setUp()
        Config.STYLE = "day"
        Config.SYMBOLS = "005930=삼성전자"

    def engine(self):
        e, b = self.demo()
        return e, b

    def session(self, b, since_min, left_min):
        now = dt.datetime.now(C.KST)
        b.session = lambda s: (now - dt.timedelta(minutes=since_min), now + dt.timedelta(minutes=left_min))

    def pos(self, e, entry=100.0, stop=99.0, tp=103.0, opened=None):
        p = {"symbol": "005930", "qty": 10, "entry": entry, "base": entry, "stop": stop, "tp": tp, "by": "ACE",
             "cur": "KRW", "opened": opened or C.dt.datetime.now(C.KST).isoformat(timespec="seconds"),
             "risk0": entry - stop, "hi": entry}
        e.s["positions"] = [p]
        return p


# ---------------- 규칙 ----------------
class TestDayStrategy(unittest.TestCase):
    def test_bull_signals(self):
        bars = rising_minutes()
        sig = S.day_signals(bars, bars[-1]["c"], 15)
        self.assertEqual({k: v for k, (v, _) in sig.items()}, {"TARO": 1, "DIANA": 1, "NOVA": 1, "VIBE": 1})
        self.assertTrue(S.day_entry_ok(sig, 4, 2))

    def test_bear_signals_never_enter(self):
        bars = rising_minutes(step=-.002)
        sig = S.day_signals(bars, bars[-1]["c"], 15)
        score = sum(v for v, _ in sig.values())
        self.assertLessEqual(score, -3)
        self.assertFalse(S.day_entry_ok(sig, score, 2))

    def test_open_range_not_ready(self):
        bars = rising_minutes(10)
        self.assertEqual(S.day_signals(bars, bars[-1]["c"], 15)["DIANA"][0], 0)

    def test_vwap_required(self):
        sig = {"TARO": (-1, ""), "DIANA": (1, ""), "NOVA": (1, ""), "VIBE": (1, "")}
        self.assertFalse(S.day_entry_ok(sig, 2, 2))

    def test_day_stop_clamped(self):
        pl = S.make_plan("BLITZ", 100, 50, 1e7, 1e7, "atr", (S.DAY_MIN_STOP, S.DAY_MAX_STOP))
        self.assertAlmostEqual(100 - pl["stop"], 3.0)  # 상한 3%
        pl = S.make_plan("BLITZ", 100, .0001, 1e7, 1e7, "atr", (S.DAY_MIN_STOP, S.DAY_MAX_STOP))
        self.assertAlmostEqual(100 - pl["stop"], .3)   # 하한 0.3%

    def test_cost_floor(self):
        cost = S.round_trip_cost_pct(.015, .2)
        self.assertAlmostEqual(cost, .23)
        self.assertFalse(S.day_cost_ok({"tp": 100.5}, 100, cost, 3))  # 0.5% < 0.69%
        self.assertTrue(S.day_cost_ok({"tp": 101}, 100, cost, 3))

    def test_trail(self):
        self.assertEqual(S.day_trail(100, 99, 1, 100.9, .23), 99)               # 1R 전: 그대로
        self.assertAlmostEqual(S.day_trail(100, 99, 1, 101, .23), 100.23)       # 1R: 본전+비용
        self.assertAlmostEqual(S.day_trail(100, 99, 1, 102, .23), 101)          # 그 뒤: 최고가-1R
        self.assertEqual(S.day_trail(100, 101.5, 1, 102, .23), 101.5)           # 내리지는 않음

    def test_agg_and_vwap(self):
        bars = [mbar(i, 10, 10, 1) for i in range(10)]
        self.assertEqual(len(S.agg(bars, 5)), 2)
        self.assertEqual(S.agg(bars, 5)[0]["v"], 5)
        self.assertAlmostEqual(S.vwap(bars), 10, places=2)


# ---------------- 엔진 (가상) ----------------
class TestDayEngine(DayBase):
    def test_buys_on_intraday_breakout_with_tight_stop(self):
        e, b = self.engine()
        e.analyze("005930")
        self.assertEqual(len(e.s["positions"]), 1, self.logs(e, 20))
        p = e.s["positions"][0]
        width = 1 - p["stop"] / p["entry"]
        self.assertTrue(S.DAY_MIN_STOP - 1e-9 <= width <= S.DAY_MAX_STOP + 1e-9)
        self.assertAlmostEqual(p["risk0"], p["entry"] - p["stop"])
        self.assertEqual(e.s["day"]["ent"]["005930"], 1)
        self.assertEqual([x for x in e.track.predictions() if x["src"] == "RULES"], [])  # 분 단위 신호는 채점 안 함

    def test_no_buy_during_opening_range(self):
        e, b = self.engine()
        self.session(b, 5, 300)
        e.analyze("005930")
        self.assertEqual(e.s["positions"], [])
        self.assertIn("시가 범위", e.view["stage"])

    def test_no_buy_near_close(self):
        e, b = self.engine()
        self.session(b, 300, 30)
        e.analyze("005930")
        self.assertEqual(e.s["positions"], [])
        self.assertIn("신규 매수 마감", e.view["stage"])

    def test_entry_limit_per_symbol(self):
        Config.DAY_MAX_ENTRIES_PER_SYMBOL = 1
        e, b = self.engine()
        e.analyze("005930")
        e.s["positions"] = []  # 팔았다고 치고
        e.analyze("005930")
        self.assertIn("매수 1회를 다 썼습니다", e.view["stage"])
        self.assertEqual(e.s["day"]["orders"], 1)

    def test_flat_market_fails_cost_floor(self):
        e, b = self.engine()
        h = b.hist["005930"]
        for i, k in enumerate(h):  # 아주 조금씩만 오르는 장: 목표가 비용보다 작다
            p = 50_000 * (1 + .00001 * i)
            k.update(o=p, h=p * 1.00001, l=p * .99999, c=p * 1.00001, v=3000 if i >= 55 else 1000)
        b.px["005930"] = h[-1]["c"]
        e.analyze("005930")
        self.assertEqual(e.s["positions"], [])
        self.assertIn("왕복 비용", " ".join(self.logs(e, 30)))

    def test_flatten_before_close(self):
        e, b = self.engine()
        self.session(b, 300, 10)
        self.pos(e)
        b.px["005930"] = 100.5
        e.monitor()
        self.assertEqual(e.s["positions"], [])
        self.assertIn("장 마감 15분 전 청산", " ".join(self.logs(e)))

    def test_overnight_leftover_sold_at_open(self):
        e, b = self.engine()
        self.session(b, 60, 300)
        y = (dt.datetime.now(C.KST) - dt.timedelta(hours=20)).isoformat(timespec="seconds")
        self.pos(e, opened=y)
        b.px["005930"] = 100.5
        e.monitor()
        self.assertEqual(e.s["positions"], [])
        self.assertIn("전날 미청산분 정리", " ".join(self.logs(e)))

    def test_max_hold_minutes(self):
        Config.DAY_MAX_HOLD_MIN = 30
        e, b = self.engine()
        old = (dt.datetime.now(C.KST) - dt.timedelta(minutes=31)).isoformat(timespec="seconds")
        self.pos(e, opened=old)
        b.px["005930"] = 100.5
        e.monitor()
        self.assertIn("보유 30분 경과 정리", " ".join(self.logs(e)))

    def test_trailing_stop_raises_then_sells(self):
        e, b = self.engine()
        p = self.pos(e)
        b.px["005930"] = 101.2
        e.monitor()
        self.assertGreaterEqual(p["stop"], 100.23 - 1e-9)  # 본전 + 비용 위
        b.px["005930"] = 102.5
        e.monitor()
        self.assertAlmostEqual(p["stop"], 101.5)
        b.px["005930"] = 101.4
        e.monitor()
        self.assertEqual(e.s["positions"], [])
        self.assertIn("추적 손절", " ".join(self.logs(e)))
        self.assertGreater(e.track.trades()[0]["pnl_krw"], 0)  # 추적 손절이라 이익으로 끝남

    def test_swing_style_unchanged(self):
        Config.STYLE = "swing"
        e, b = self.engine()
        self.session(b, 300, 10)
        self.pos(e)
        b.px["005930"] = 100.5
        e.monitor()
        self.assertEqual(len(e.s["positions"]), 1)  # 스윙은 마감 전 청산하지 않음


# ---------------- 엔진 (토스 모의 서버, 실주문 경로) ----------------
class TestDayLive(LiveBase):
    def setUp(self):
        super().setUp()
        Config.STYLE = "day"
        Config.DAY_ENTRY_CUTOFF_MIN = 30  # 모의 서버의 장은 1시간 뒤 끝난다

    def test_analyze_buys_and_protects(self):
        e = self.engine()
        e.analyze("005930")
        self.assertEqual(len(e.s["positions"]), 1, self.logs(e, 25))
        self.assertTrue(e.s["positions"][0]["prot"])

    def test_trailing_reprotects_oco(self):
        e = self.engine()
        self.buy(e)
        p = e.s["positions"][0]
        old = p["prot"]
        self.m.set_price("005930", int(p["entry"] * 1.012) // 100 * 100)  # 1R(1%) 넘게 오름, 목표(2%) 아래
        e.monitor()
        self.assertTrue(p.get("trailed"))
        self.assertNotEqual(p["prot"], old)
        self.assertEqual(self.m.conds[old]["second"]["status"], "CANCELED")
        new = self.m.conds[p["prot"]]
        self.assertEqual(new["status"], "WATCHING")
        self.assertGreaterEqual(new["second"]["tp"], p["entry"])  # 새 손절 감시가가 본전 위

    def test_flatten_cancels_oco_then_sells(self):
        e = self.engine()
        self.buy(e)
        p = e.s["positions"][0]
        cid = p["prot"]
        now = dt.datetime.now(C.KST)
        e.b.session = lambda s: (now - dt.timedelta(hours=5), now + dt.timedelta(minutes=5))
        e.monitor()
        self.assertEqual(e.s["positions"], [])
        self.assertEqual(self.m.conds[cid]["second"]["status"], "CANCELED")
        self.assertEqual(self.m.hold.get("005930", 0), 0)


# ---------------- 백테스트 ----------------
class TestDayBacktest(DayBase):
    def test_synthetic_runs_and_never_holds_overnight(self):
        data = BT.synthetic_minutes(["005930", "NVDA"], 5)
        r = BT.simulate_day(Config, data, 1400)
        self.assertEqual(r["stop_mode"], "day")
        self.assertGreater(r["trades"], 0)
        self.assertEqual(len(r["curve"]), 5)
        for t in r["trade_list"]:
            self.assertEqual(t["in"][:10], t["out"][:10])
            self.assertLess(t["mins"], Config.DAY_MAX_HOLD_MIN + 1)

    def test_flatten_before_close(self):
        Config.DAY_MAX_HOLD_MIN = 0
        Config.DAY_BREAKEVEN_R = 0
        bars = rising_minutes(40)                      # 오전에 강한 상승
        p = bars[-1]["c"]
        bars += [mbar(i, p, p, 1000) for i in range(40, 390)]  # 그 뒤 하루 종일 옆으로
        r = BT.simulate_day(Config, {"005930": bars}, 1400, slip=0, every=40)  # 40번째 봉(09:40)에 판단
        self.assertEqual(r["trades"], 1)
        t = r["trade_list"][0]
        self.assertEqual(t["why"], "마감 전 청산")
        self.assertEqual(t["in"][11:16], "09:40")
        self.assertEqual(t["out"][11:16], "15:15")  # 마지막 봉 15:29, 15분 전

    def test_same_bar_stop_and_target_counts_as_stop(self):
        bars = rising_minutes(40)
        p = bars[-1]["c"]
        bars.append(mbar(40, p, p, 1000))
        big = mbar(41, p, p, 1000)
        big.update(h=p * 1.1, l=p * .9)
        bars += [big] + [mbar(i, p, p) for i in range(42, 120)]
        r = BT.simulate_day(Config, {"005930": bars}, 1400, slip=0, every=40)
        self.assertEqual(r["trade_list"][0]["why"], "손절")

    def test_csv_minutes_loader(self):
        d = Path(self.tmp.name)
        (d / "005930.csv").write_text("Datetime,Open,High,Low,Close,Volume\n"
                                      "2026-01-02 09:01:00,2,3,1,2,10\n2026-01-02 09:00:00,1,2,1,1,10\n", encoding="utf-8")
        rows = BT.load_csv_minutes(d, ["005930"])["005930"]
        self.assertEqual([r["t"][11:16] for r in rows], ["09:00", "09:01"])
        self.assertTrue(rows[0]["t"].endswith("+09:00"))  # 시간대가 없으면 KST

    def test_sessions_split_by_gap(self):
        a = rising_minutes(10)
        b = rising_minutes(10, day=dt.date(2026, 3, 3))
        self.assertEqual([len(s) for s in BT.sessions(a + b)], [10, 10])

    def test_readiness_uses_day_backtest(self):
        t = Tracker(Config.DATA_DIR, "dry")
        bt = {"source": "toss", "results": [{"stop_mode": "day", "trades": 40, "profit_factor": 1.3}]}
        st = t.trade_stats([], 1e7)
        day = dict((a, ok) for a, ok, _ in t.readiness(st, {}, bt, False, "day"))
        swing = dict((a, ok) for a, ok, _ in t.readiness(st, {}, bt, False, "swing"))
        k = "토스 데이터 백테스트 PF 1.1 이상 (거래 30회+)"
        self.assertTrue(day[k])
        self.assertFalse(swing[k])


if __name__ == "__main__":
    unittest.main()


# ---------------- 타임머신 (day-trader-skill 이식) ----------------
from engine import timemachine as TM  # noqa: E402


def drift_days(n_days, drift, n=78, noise=.0005):
    """5분봉 n개짜리 날들. drift = 봉마다 오르내리는 비율."""
    import random as R
    rnd, out = R.Random(1), []
    for _ in range(n_days):
        p, D = 100.0, []
        for _ in range(n):
            c = p * (1 + drift + rnd.gauss(0, noise))
            D.append({"o": p, "h": max(p, c) * 1.0005, "l": min(p, c) * .9995, "c": c})
            p = c
        out.append(D)
    return out


class TestTimeMachine(unittest.TestCase):
    def test_same_seed_same_numbers(self):
        pool = TM.build_pool(drift_days(15, 0), 78)
        a = TM.simulate(pool, 100, 99, 102, 10, 60, 500, seed=3)
        b = TM.simulate(pool, 100, 99, 102, 10, 60, 500, seed=3)
        self.assertEqual(a, b)
        self.assertAlmostEqual(a["p_target"] + a["p_stop"] + a["p_neither"], 1)

    def test_uptrend_passes_downtrend_blocked(self):
        up = TM.judge(drift_days(15, .001), 78, 100, 99, 102, 10, 70, .23, replays=500)
        down = TM.judge(drift_days(15, -.001), 78, 100, 99, 102, 10, 70, .23, replays=500)
        self.assertTrue(up["ok"], up["msg"])
        self.assertFalse(down["ok"], down["msg"])
        self.assertIn("손절 쪽", down["msg"])

    def test_costs_count(self):
        flat = drift_days(15, 0, noise=.0001)  # 거의 안 움직임 → 비용 때문에 마이너스
        r = TM.judge(flat, 78, 100, 99, 102, 10, 70, .23, replays=300)
        self.assertLess(r["mc"]["avg_R_net"], r["mc"]["avg_R"])
        self.assertFalse(r["ok"])

    def test_not_enough_days_skips(self):
        r = TM.judge(drift_days(3, 0), 78, 100, 99, 102, 10, 70, .23)
        self.assertIsNone(r["ok"])

    def test_five_min_and_full_days(self):
        day = rising_minutes(390)
        f = TM.five_min(TM.sessions(day)[0])
        self.assertEqual(len(f), 78)
        half = TM.five_min(TM.sessions(rising_minutes(180, day=dt.date(2026, 3, 3)))[0])
        days, n = TM.full_days([f, f, half])
        self.assertEqual((len(days), n), (2, 78))

    def test_closed_bar_rule(self):
        bars = [mbar(i, 100, 100) for i in range(20)]
        bars.append(mbar(20, 100, 101))  # 진행 중인 봉이 범위를 찔렀지만
        sig = S.day_signals(bars, 101, 15, forming=True)
        self.assertEqual(sig["DIANA"][0], 0)   # 닫힌 봉 기준으론 아직 안쪽
        sig = S.day_signals(bars, 101, 15, forming=False)
        self.assertEqual(sig["DIANA"][0], 1)


class TestTimeMachineEngine(DayBase):
    def test_blocks_buy_when_replays_negative(self):
        e, b = self.engine()
        e.tm_days = lambda s: (drift_days(15, -.002), 78)
        e.analyze("005930")
        self.assertEqual(e.s["positions"], [])
        self.assertIn("반대", e.view["agents"]["TIME"][0])
        self.assertIn("재생", " ".join(self.logs(e, 5)))

    def test_allows_buy_when_replays_positive(self):
        e, b = self.engine()
        e.tm_days = lambda s: (drift_days(15, .002), 78)
        e.analyze("005930")
        self.assertEqual(len(e.s["positions"]), 1, self.logs(e, 10))
        self.assertIn("tm_r", e.s["positions"][0]["ctx"])

    def test_no_data_does_not_block(self):
        e, b = self.engine()  # 데모 시세는 지난 날 자료가 없다
        e.analyze("005930")
        self.assertEqual(len(e.s["positions"]), 1)
        self.assertEqual(e.view["agents"]["TIME"][0], "건너뜀")


class TestFlattenRequest(DayBase):
    def test_flatten_sells_all_and_blocks_buys(self):
        e, b = self.engine()
        e.analyze("005930")
        self.assertEqual(len(e.s["positions"]), 1)
        e.request_flatten()
        self.assertIn("정리하는 중", e.blocked())
        e.flatten_all()
        self.assertEqual(e.s["positions"], [])
        self.assertIn("앱 종료 전 정리", " ".join(self.logs(e)))
        self.assertEqual(e.blocked(), "")

    def test_closed_market_cannot_flatten(self):
        e, b = self.engine()
        self.pos(e)
        b.market_open = lambda s: False
        e.flatten_all()
        self.assertEqual(len(e.s["positions"]), 1)
        self.assertIn("장이 닫혀", " ".join(self.logs(e)))


class TestPauseDetection(DayBase):
    def test_reports_long_pause_once(self):
        e, b = self.engine()
        e._beat = 1000.0
        self.assertEqual(e.check_pause(1060.0), 0)            # 1분: 정상
        self.assertAlmostEqual(e.check_pause(1060.0 + 600), 10)  # 10분 멈춤
        self.assertIn("10분 동안 멈춰", " ".join(self.logs(e, 2)))
        self.assertEqual(e.check_pause(1060.0 + 615), 0)


class TestNoBuyWhileStopping(DayBase):
    def test_stop_blocks_new_buys(self):
        import threading
        e, b = self.engine()
        e._stop_event = threading.Event()
        e._stop_event.set()
        e.analyze("005930")
        self.assertEqual(e.s["positions"], [])
        self.assertIn("끄는 중", e.blocked())
