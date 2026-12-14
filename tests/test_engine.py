"""엔진 자동 테스트. 실행: python3 -m unittest discover -s tests -v
토스 모의 서버(mock_toss.py)를 띄워 실주문 경로까지 시험한다. 실제 토스·AI 에는 접속하지 않는다."""
import datetime as dt
import os
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from engine import core as C  # noqa: E402
from engine.breaker import Breaker  # noqa: E402
from engine.broker import DemoBroker, TossBroker  # noqa: E402
from engine.config import Config  # noqa: E402
from engine.redact import redact, register  # noqa: E402
from engine.research import Research  # noqa: E402
from engine.retention import plan_reap  # noqa: E402
from engine.ticks import align  # noqa: E402
from engine import backtest as BT, strategy as S  # noqa: E402
from engine.perf import Tracker, market_date  # noqa: E402
from mock_toss import MockToss  # noqa: E402
from mock_telegram import TOKEN, MockTelegram  # noqa: E402

C.Engine.pause = lambda self, sec=0: None
DEFAULTS = {k: getattr(Config, k) for k in dir(Config) if k.isupper()}
PORT = [18900]


def bull_candles(b, syms):
    """모든 애널리스트가 강세로 보도록 상승 캔들을 깐다."""
    for s in syms:
        b.hist[s] = [{"o": 100 * 1.003 ** i, "h": 100 * 1.003 ** i * 1.001, "l": 100 * 1.003 ** i * .999,
                      "c": 100 * 1.003 ** (i + 1), "v": 1000 + (500 if i == 59 else 0)} for i in range(60)]
        b.px[s] = b.hist[s][-1]["c"]


class Base(unittest.TestCase):
    def setUp(self):
        for k, v in DEFAULTS.items():
            setattr(Config, k, v)
        self.tmp = tempfile.TemporaryDirectory()
        Config.DATA_DIR = Path(self.tmp.name)
        Config.TA_ENABLED = False
        Config.APPROVAL_MODE = "auto"

    def tearDown(self):
        self.tmp.cleanup()

    def demo(self):
        syms = [s for s, _ in Config.symbols()]
        b = DemoBroker(syms)
        b._step = lambda s: None
        bull_candles(b, syms)
        return C.Engine(Config, b), b

    def logs(self, e, n=8):
        return [l[2] for l in e.s["log"][-n:]]


class LiveBase(Base):
    """토스 모의 서버 + 실주문 모드"""
    def setUp(self):
        super().setUp()
        PORT[0] += 1
        self.m = MockToss().start(PORT[0])
        self.m.price["005930"] = 71200
        Config.BASE_URL = f"http://127.0.0.1:{PORT[0]}"
        Config.CLIENT_ID, Config.CLIENT_SECRET, Config.ACCOUNT_SEQ = "id", "secret", ""
        Config.SYMBOLS = "005930=삼성전자"
        Config.PROTECT_CHECK_SEC = 0
        Config.FILL_TIMEOUT_SEC = 2

    def tearDown(self):
        self.m.stop()
        super().tearDown()

    def engine(self):
        e = C.Engine(Config, TossBroker(Config, live=True))
        e.s["last"]["005930"] = self.m.price["005930"]
        return e

    def buy(self, e, q=10):
        p0 = self.m.price["005930"]
        e.execute("005930", {"n": "ACE", "q": q, "stop": p0 * .99, "tp": p0 * 1.02, "loss": .1, "rr": 2}, p0)


# ---------------- 안전장치 ----------------
class TestLimits(Base):
    def test_daily_order_limit(self):
        Config.MAX_ORDERS_PER_DAY = 2
        e, b = self.demo()
        for s in ["005930", "000660", "NVDA", "TSLA"]:
            e.analyze(s)
        self.assertEqual(e.s["day"]["orders"], 2)
        self.assertIn("하루 주문 2회", e.blocked())

    def test_daily_loss_limit_trips_and_stays(self):
        Config.CAPITAL_KRW, Config.CAPITAL_USD = 200_000, 10
        e, b = self.demo()
        e.s["positions"] = [{"symbol": "005930", "qty": 5, "entry": 71200, "base": 71200, "stop": 60000, "tp": 90000,
                             "by": "ACE", "cur": "KRW", "opened": "x"}]
        b.px["005930"] = 71200 * .97
        e.monitor()
        self.assertTrue(e.s["day"]["trip"])
        b.px["005930"] = 71200  # 회복해도
        e.monitor()
        self.assertIn("손실", e.blocked())  # 그날은 계속 막힘

    def test_fees_reduce_pnl(self):
        e, b = self.demo()
        e.execute("005930", {"n": "ACE", "q": 10, "stop": 70000, "tp": 73000, "loss": .1, "rr": 2}, 71200)
        self.assertLess(e.s["day"]["realized_krw"], 0)  # 매수 수수료가 반영됨
        b.px["005930"] = 69000
        e.monitor()
        exp = (69000 - 71200) * 10 - 71200 * 10 * Config.SIM_FEE_PCT / 100 \
            - 69000 * 10 * (Config.SIM_FEE_PCT + Config.SIM_SELL_TAX_KR_PCT) / 100
        self.assertAlmostEqual(e.s["day"]["realized_krw"], exp, places=2)


class TestRiskTeamWithoutPlans(Base):
    def test_no_plans_means_no_review(self):
        Config.CAPITAL_KRW = 100  # 1주도 못 사는 자본 → 계획 없음
        e, b = self.demo()
        e.analyze("005930")
        self.assertEqual([e.view["agents"][r][0] for r in ("GUARD", "SHIELD", "LOCK")], ["심사할 계획 없음"] * 3)
        self.assertNotIn("모든 계획 통과", " ".join(self.logs(e, 12)))


class TestApproval(Base):
    def test_ask_flow(self):
        Config.APPROVAL_MODE = "ask"
        e, b = self.demo()
        for s in ["005930", "000660", "NVDA"]:
            e.analyze(s)
        A = e.open_asks()
        self.assertEqual(len(A), 3)
        e.answer_ask(A[0]["id"], True)
        e.answer_ask(A[1]["id"], False)
        b.px[A[2]["symbol"]] *= 1.03
        e.answer_ask(A[2]["id"], True)
        e.process_asks()
        self.assertEqual([p["symbol"] for p in e.s["positions"]], [A[0]["symbol"]])
        self.assertFalse(e.answer_ask(A[0]["id"], True))  # 닫힌 요청은 다시 못 바꿈


class TestBreaker(unittest.TestCase):
    def test_ladder(self):
        b, t = Breaker(5, 3), 1000.0
        levels = []
        for i in range(7):
            b.record_error(t + i)
            levels.append(b.beat(t + i)[0])
        self.assertEqual(levels[4:6], ["steering", "constrained"])
        self.assertEqual(b.beat(t + 60)[0], "constrained")   # 조용해져도 증거가 남아 있는 동안 유지
        self.assertEqual(b.beat(t + 400)[0], "steering")     # 그 뒤 한 단계씩 회복
        self.assertEqual(b.beat(t + 401)[0], "healthy")

    def test_hard_stop_off_never_stops(self):
        b = Breaker(5, 3, hard_stop=False)
        for i in range(20):
            b.record_error(i)
            b.beat(i)
        self.assertEqual(b.level, "constrained")


class TestUtil(unittest.TestCase):
    def test_redact(self):
        register("tossSecretXYZ")
        self.assertNotIn("sk-ant", redact("key sk-ant-api03-abcdefghijklmnopqrstuv"))
        self.assertNotIn("tossSecretXYZ", redact("bad tossSecretXYZ"))
        self.assertEqual(redact("주문 005930 14주 @70,000"), "주문 005930 14주 @70,000")

    def test_retention_never_wipes(self):
        now = time.time()
        self.assertEqual(plan_reap([("a", now - 9e6)], 1, now), (["a"], []))
        keep, drop = plan_reap([(f"f{i}", now - i * 21600) for i in range(400)], 200, now, 30)
        self.assertEqual((len(keep), len(drop)), (230, 170))

    def test_ticks(self):
        self.assertEqual(align("005930", 71234, "down"), 71200)
        self.assertEqual(align("005930", 71234, "up"), 71300)
        self.assertEqual(align("005930", 1999.6, "down"), 1999)
        self.assertEqual(align("NVDA", 138.456, "down"), 138.45)

    def test_verdict_parse(self):
        v = Research.parse('report...\nVERDICT {"action":"buy","confidence":"72.5","summary":"요약"}')
        self.assertEqual((v["action"], v["confidence"]), ("BUY", 72))
        self.assertIsNone(Research.parse("no verdict here"))


# ---------------- 실주문 경로 (토스 모의 서버) ----------------
class TestProtection(LiveBase):
    def test_buy_places_oco_with_valid_ticks(self):
        e = self.engine()
        self.buy(e)
        p = e.s["positions"][0]
        self.assertTrue(p["prot"])
        c = self.m.conds[p["prot"]]
        self.assertEqual(c["quantity"], "10")
        self.assertGreater(float(c["first"]["triggerPrice"]), 71200)
        self.assertLess(float(c["second"]["orderPrice"]), float(c["second"]["triggerPrice"]))  # 손절 지정가는 감시가 아래

    def test_oco_sells_while_engine_off(self):
        e = self.engine()
        self.buy(e)
        cid = e.s["positions"][0]["prot"]
        del e  # 엔진 꺼짐
        self.m.set_price("005930", 70400)  # 손절 감시가 아래로
        self.assertEqual(self.m.conds[cid]["status"], "COMPLETED")
        e2 = self.engine()  # 다시 켜짐 (state.json 에서 이어받음)
        self.m.price["005930"] = 70400
        e2.monitor()
        self.assertEqual(e2.s["positions"], [])
        self.assertIn("손절(토스 조건주문)", " ".join(self.logs(e2)))
        sells = [o for o in self.m.orders.values() if o["side"] == "SELL"]
        self.assertEqual(len(sells), 1)  # 엔진이 또 팔지 않음
        j = e2.track.trades()  # 꺼진 사이 토스가 판 거래도 일지에 남음 (실제 수수료·세금 반영)
        self.assertEqual((len(j), j[0]["why"]), (1, "손절(토스 조건주문)"))
        self.assertLess(j[0]["pnl_krw"], (j[0]["exit"] - j[0]["entry"]) * j[0]["q"])

    def test_engine_backup_stop_cancels_oco_first(self):
        e = self.engine()
        self.buy(e)
        cid = e.s["positions"][0]["prot"]
        self.m.oco_watch = False  # 토스가 감시하지 않는 시간이라 OCO 가 안 나감
        self.m.set_price("005930", 70000)
        e.monitor()
        self.assertEqual(e.s["positions"], [])
        self.assertEqual(self.m.conds[cid]["first"]["status"], "CANCELED")
        sells = [o for o in self.m.orders.values() if o["side"] == "SELL"]
        self.assertEqual(len(sells), 1)

    def test_no_double_sell_when_oco_firing(self):
        e = self.engine()
        self.buy(e)
        cid = e.s["positions"][0]["prot"]
        c = self.m.conds[cid]
        c["status"], c["second"]["triggeredOrderId"] = "ORDERING", None  # 발동 중 (주문 생성 전)
        self.m.price["005930"] = 70000
        Config.PROTECT_CHECK_SEC = 999
        e._prot_checked = time.time()
        e.monitor()
        self.assertEqual([o for o in self.m.orders.values() if o["side"] == "SELL"], [])
        self.assertEqual(len(e.s["positions"]), 1)

    def test_manual_partial_sell_reprotects(self):
        e = self.engine()
        self.buy(e)
        old = e.s["positions"][0]["prot"]
        self.m.hold["005930"] = 4  # 사용자가 앱에서 6주 팔았음
        e.monitor()
        p = e.s["positions"][0]
        self.assertEqual(p["qty"], 4)
        self.assertNotEqual(p["prot"], old)
        self.assertEqual(self.m.conds[p["prot"]]["quantity"], "4")


class TestRecovery(LiveBase):
    def test_crash_before_order_id_saved(self):
        e = self.engine()
        orig = e._placed
        e._placed = lambda pend: (lambda oid: (_ for _ in ()).throw(RuntimeError("💥 crash")))
        with self.assertRaises(RuntimeError):
            self.buy(e)
        self.assertEqual(len(e.s["pending"]), 1)
        self.assertIsNone(e.s["pending"][0]["order_id"])
        del e, orig
        e2 = self.engine()  # 재시작
        e2.reconcile()
        self.assertEqual(e2.s["pending"], [])
        self.assertEqual(len(e2.s["positions"]), 1)
        self.assertTrue(e2.s["positions"][0]["prot"])  # 보호도 걸림
        self.assertEqual(len([o for o in self.m.orders.values() if o["side"] == "BUY"]), 1)  # 다시 사지 않음

    def test_pending_never_placed_is_cleared(self):
        e = self.engine()
        e._pending_add("BUY", "005930", 10, 71200, plan={"n": "ACE", "stop": 70000, "tp": 73000})
        e.s["pending"][0]["at"] = (dt.datetime.now(C.KST) - dt.timedelta(minutes=5)).isoformat(timespec="seconds")
        e.reconcile()
        self.assertEqual(e.s["pending"], [])
        self.assertEqual(e.s["positions"], [])

    def test_unfilled_buy_is_canceled(self):
        self.m.fill_buys = False
        e = self.engine()
        self.buy(e)
        self.assertEqual(e.s["positions"], [])
        self.assertTrue(all(o["status"] == "CANCELED" for o in self.m.orders.values()))

    def test_unprotected_position_gets_protected_on_start(self):
        e = self.engine()
        self.m.hold["005930"] = 10
        e.s["positions"] = [{"symbol": "005930", "qty": 10, "entry": 71200, "base": 71200, "stop": 70500, "tp": 72600,
                             "by": "ZEN", "cur": "KRW", "opened": "t", "prot": None}]
        e.reconcile()
        self.assertTrue(e.s["positions"][0]["prot"])


# ---------------- 전략·백테스트 ----------------
def bar(t, o, h, l, c, v=1000):
    return {"t": t, "o": o, "h": h, "l": l, "c": c, "v": v}


class TestStrategy(unittest.TestCase):
    def test_atr(self):
        day = [bar(i, 100, 102, 98, 100) for i in range(20)]
        self.assertAlmostEqual(S.atr(day), 4.0)
        day.append(bar(20, 110, 111, 109, 110))  # 갭: 전일 종가 100 → 고가 111 = 11
        self.assertAlmostEqual(S.atr(day), (4 * 13 + 11) / 14)

    def test_plan_is_risk_sized(self):
        cap = 10_000_000
        pl = S.make_plan("ACE", 50_000, 1_000, cap, cap)  # 손절폭 1.5 ATR = 1,500원
        self.assertAlmostEqual(pl["stop"], 48_500)
        self.assertAlmostEqual(pl["tp"], 53_000)
        self.assertLessEqual(pl["loss"], S.TRADERS["ACE"]["risk"] + 1e-9)  # 손실위험이 위험 한도 이하
        self.assertEqual(pl["q"], 13)  # 10,000,000 × 0.2% / 1,500 = 13.3주
        wide = S.make_plan("ACE", 50_000, 100, cap, cap)  # 변동이 작으면 비중 한도(20%)가 먼저 걸림
        self.assertEqual(wide["q"], 40)
        self.assertIsNone(S.make_plan("ACE", 50_000, 1_000, cap, 10_000))  # 돈이 모자라면 계획 없음

    def test_stop_width_is_clamped(self):
        pl = S.make_plan("BLITZ", 10_000, 1, 10_000_000, 10_000_000)
        self.assertAlmostEqual(10_000 - pl["stop"], 10_000 * S.MIN_STOP)
        pl = S.make_plan("ZEN", 10_000, 5_000, 10_000_000, 10_000_000)
        self.assertAlmostEqual(10_000 - pl["stop"], 10_000 * S.MAX_STOP)

    def test_pct_mode_matches_old_rule(self):
        pl = S.make_plan("ACE", 50_000, 1_000, 10_000_000, 10_000_000, "pct")
        self.assertAlmostEqual(pl["stop"], 50_000 * .992)
        self.assertEqual(pl["q"], 40)

    def test_all_traders_can_pass_review(self):
        cap = 10_000_000
        plans = [S.make_plan(n, 50_000, 1_000, cap, cap) for n in S.TRADERS]
        _, live = S.review(plans)
        self.assertEqual(len(live), 3)  # 위험 기준 수량이라 리스크팀 심사에 막히지 않음


class TestBacktest(Base):
    def run_bt(self, bars, mode="atr"):
        return BT.simulate(Config, {"005930": bars}, 1400, mode, slip=0)

    @staticmethod
    def date(i):
        return (dt.date(2026, 1, 1) + dt.timedelta(days=i)).isoformat()

    def rising(self, n=30):
        out, p = [], 50_000.0
        for i in range(n):
            o, c = p, p * 1.004
            out.append(bar(self.date(i), o, c * 1.001, o * .999, c, 1000 + (600 if i == n - 1 else 0)))
            p = c
        return out

    def test_gap_down_sells_at_open_with_costs(self):
        Config.MAX_HOLD_DAYS = 0
        bars = self.rising(23)
        p0 = bars[-1]["c"]
        bars.append(bar("2026-02-01", p0 * .9, p0 * .91, p0 * .89, p0 * .9))  # 다음 날 10% 갭 하락
        r = self.run_bt(bars)
        t = r["trade_list"][0]
        self.assertEqual(t["why"], "손절(갭)")
        self.assertAlmostEqual(t["exit"], p0 * .9)
        gross = (t["exit"] - t["entry"]) * t["q"]
        self.assertLess(t["pnl_krw"], gross)  # 수수료·세금이 빠짐
        self.assertGreater(r["fees_krw"], 0)

    def test_same_day_stop_and_target_counts_as_stop(self):
        Config.MAX_HOLD_DAYS = 0
        bars = self.rising(23)
        p0 = bars[-1]["c"]
        bars.append(bar("2026-02-01", p0, p0 * 1.2, p0 * .8, p0))
        self.assertEqual(self.run_bt(bars)["trade_list"][0]["why"], "손절")

    def test_time_exit(self):
        Config.MAX_HOLD_DAYS = 3
        bars = self.rising(23)
        p0 = bars[-1]["c"]
        for i in range(5):  # 손절도 목표도 안 닿고 옆으로
            bars.append(bar(self.date(23 + i), p0, p0 * 1.001, p0 * .999, p0))
        r = self.run_bt(bars)
        self.assertEqual(r["trade_list"][0]["why"], "기간만료")
        self.assertEqual(r["trade_list"][0]["days"], 3)

    def test_synthetic_runs_and_reports(self):
        data = BT.synthetic(["005930", "NVDA"], 200)
        for m in ("atr", "pct"):
            r = BT.simulate(Config, data, 1400, m)
            self.assertGreater(r["trades"], 0)
            self.assertEqual(len(r["curve"]), 200)
            self.assertTrue(-100 < r["return_pct"] < 1000)

    def test_csv_loader(self):
        d = Path(self.tmp.name)
        (d / "005930.csv").write_text("Date,Open,High,Low,Close,Adj Close,Volume\n"
                                      "2026-01-03,2,3,1,2,2,10\n2026-01-02,1,2,1,1,1,10\n", encoding="utf-8")
        rows = BT.load_csv(d, ["005930"])["005930"]
        self.assertEqual([r["t"] for r in rows], ["2026-01-02", "2026-01-03"])  # 날짜순 정렬


class TestTimeExitEngine(Base):
    def test_engine_sells_after_max_hold_days(self):
        Config.MAX_HOLD_DAYS = 14
        e, b = self.demo()
        old = (dt.datetime.now(C.KST) - dt.timedelta(days=15)).isoformat(timespec="seconds")
        e.s["positions"] = [{"symbol": "005930", "qty": 5, "entry": 1, "base": 1, "stop": 0, "tp": 1e12,
                             "by": "ZEN", "cur": "KRW", "opened": old}]
        e.monitor()
        self.assertEqual(e.s["positions"], [])
        self.assertIn("보유 14일 경과 정리", " ".join(self.logs(e)))


class TestCandlePaging(LiveBase):
    def test_history_pages_back(self):
        from engine.toss import TossClient
        api = lambda: TossClient(Config.BASE_URL, "id", "secret")  # noqa: E731
        rows = api().candle_history("005930", "1d", 420)
        self.assertEqual(len(rows), 420)
        self.assertEqual(len({r["t"] for r in rows}), 420)
        self.assertTrue(all(a["t"] < b["t"] for a, b in zip(rows, rows[1:])))  # 오래된 순, 중복 없음
        self.assertEqual(len(api().candle_history("005930", "1d", 999)), 450)  # 끝에서 멈춤


# ---------------- 성적·예측 채점 ----------------
class TestTracking(Base):
    def days(self, start, closes):
        d0 = dt.date.fromisoformat(start)
        return [bar((d0 + dt.timedelta(days=i)).isoformat(), c, c, c, c) for i, c in enumerate(closes)]

    def test_predict_once_per_day_and_evaluate(self):
        t = Tracker(Config.DATA_DIR, "dry")
        when = dt.datetime(2026, 3, 2, 10, 0, tzinfo=C.KST)
        self.assertTrue(t.predict("TA", "005930", "BUY", 100, conf=70, when=when))
        self.assertFalse(t.predict("TA", "005930", "AVOID", 100, when=when))  # 같은 날 두 번째는 무시
        t.predict("TA", "000660", "AVOID", 100, conf=65, when=when)
        t.predict("TA", "NVDA", "HOLD", 100, conf=50, when=when)
        up = self.days("2026-03-02", [100, 101, 102, 103, 104, 110, 111, 112, 113, 114, 120])  # 3/2 당일은 제외
        down = self.days("2026-03-02", [100, 99, 98, 97, 96, 95, 94, 93, 92, 91, 90])
        candles = {"005930": up, "000660": up, "NVDA": down}
        self.assertEqual(t.evaluate(lambda s: candles[s][:6]), 3)  # 5일 뒤만 채점 가능
        self.assertEqual(t.evaluate(lambda s: candles[s]), 3)      # 10일 뒤까지
        self.assertEqual(t.evaluate(lambda s: candles[s]), 0)      # 다 끝난 것은 다시 안 함
        h5 = t.pred_stats(t.predictions())["TA"]["h"]["5"]
        self.assertAlmostEqual(h5["buy_avg"], 10.0)
        self.assertAlmostEqual(h5["avoid_avg"], 10.0)
        self.assertEqual(h5["hit_rate"], 50.0)        # BUY 맞음, AVOID 틀림, HOLD 는 제외
        self.assertAlmostEqual(h5["base_up"], 200 / 3)
        self.assertEqual(h5["strong_n"], 1)
        self.assertEqual(t.pred_stats(Tracker(Config.DATA_DIR, "live").predictions()), {})  # 모드별 분리

    def test_us_prediction_uses_new_york_date(self):
        kst_morning = dt.datetime(2026, 3, 3, 4, 0, tzinfo=C.KST)  # 뉴욕은 3/2 장중
        self.assertEqual(market_date("NVDA", kst_morning), "2026-03-02")
        self.assertEqual(market_date("005930", kst_morning), "2026-03-03")

    def test_closed_trade_goes_to_journal_with_net_pnl(self):
        e, b = self.demo()
        e.execute("005930", {"n": "ACE", "q": 10, "stop": 70000, "tp": 73000, "loss": .1, "rr": 2,
                             "ctx": {"score": 3, "ta": "BUY", "ta_conf": 72}}, 71200)
        b.px["005930"] = 73500
        e.monitor()
        j = e.track.trades()
        self.assertEqual(len(j), 1)
        exp = (73500 - 71200) * 10 - 71200 * 10 * Config.SIM_FEE_PCT / 100 \
            - 73500 * 10 * (Config.SIM_FEE_PCT + Config.SIM_SELL_TAX_KR_PCT) / 100
        self.assertAlmostEqual(j[0]["pnl_krw"], exp, places=2)
        self.assertEqual((j[0]["ta"], j[0]["ta_conf"], j[0]["score"]), ("BUY", 72, 3))
        st = e.perf_summary(0)["trades"]
        self.assertEqual((st["trades"], st["win_rate"]), (1, 100.0))
        self.assertEqual(Tracker(Config.DATA_DIR, "dry").trades(), [])  # demo 기록은 dry 성적에 안 섞임

    def test_rules_prediction_recorded_by_analyze(self):
        e, b = self.demo()
        e.analyze("005930")
        p = [x for x in e.track.predictions() if x["src"] == "RULES"]
        self.assertEqual(len(p), 1)
        self.assertEqual(p[0]["action"], "BUY")

    def test_readiness(self):
        t = Tracker(Config.DATA_DIR, "dry")
        none = t.trade_stats([], 1e7)
        r = t.readiness(none, {}, None, ta_enabled=True)
        self.assertEqual(len(r), 6)
        self.assertFalse(any(ok for _, ok, _ in r))
        good = [{"pnl_krw": 30_000 if i % 2 else -10_000, "ret_pct": 1, "at": "2026-03-01T10:00", "by": "ACE",
                 "symbol": "005930", "why": "목표"} for i in range(40)]
        st = t.trade_stats(good, 1e7)
        bt = {"source": "toss", "results": [{"stop_mode": "atr", "trades": 40, "profit_factor": 1.3}]}
        r = dict((a, ok) for a, ok, _ in t.readiness(st, {}, bt, ta_enabled=False))
        self.assertTrue(all(r.values()), r)


class TestTaPrediction(Base):
    def test_ta_verdict_is_recorded_for_scoring(self):
        fake = Path(self.tmp.name) / "fake_ta.py"
        fake.write_text('print("report\\nVERDICT {\\"action\\":\\"BUY\\",\\"confidence\\":77,\\"summary\\":\\"ok\\"}")')
        Config.TA_ENABLED, Config.TA_CMD = True, f"{sys.executable} {fake}"
        e, b = self.demo()
        e.research._run("005930")
        p = [x for x in e.track.predictions() if x["src"] == "TA"]
        self.assertEqual((p[0]["action"], p[0]["conf"]), ("BUY", 77))
        self.assertAlmostEqual(p[0]["price"], b.px["005930"])


# ---------------- 텔레그램 ----------------
class TestTelegram(Base):
    CHAT = 5550001

    def setUp(self):
        super().setUp()
        PORT[0] += 1
        self.tg = MockTelegram().start(PORT[0])
        Config.TELEGRAM_BOT_TOKEN, Config.TELEGRAM_CHAT_ID = TOKEN, str(self.CHAT)
        Config.TELEGRAM_API, Config.TELEGRAM_POLL_SEC = f"http://127.0.0.1:{PORT[0]}", 1
        from engine.notify import Telegram
        Telegram.DEDUPE_SEC = 600
        self.e, self.b = self.demo()

    def tearDown(self):
        self.e.tg.stop()
        self.tg.stop()
        super().tearDown()

    def test_trade_and_warning_alerts(self):
        self.e.execute("005930", {"n": "ACE", "q": 10, "stop": 70000, "tp": 73000, "loss": .1, "rr": 2}, 71200)
        self.b.px["005930"] = 69000
        self.e.monitor()
        self.e.say("GUARD", "⚠ 조건주문 등록 실패: 테스트")
        self.e.say("GUARD", "⚠ 조건주문 등록 실패: 테스트")  # 같은 내용은 한 번만
        self.e.say("TARO", "5일선 위")                         # 일반 대화는 안 보냄
        got = self.tg.wait_for(lambda m: "조건주문 등록 실패" in m["text"])
        self.assertTrue(got)
        time.sleep(1.5)
        t = self.tg.texts()
        self.assertTrue(any("🟢 삼성전자 10주 매수" in x and x.startswith("[🎮DEMO]") for x in t), t)
        self.assertTrue(any("📉 삼성전자 손절가 도달 청산" in x for x in t), t)
        self.assertEqual(sum("조건주문 등록 실패" in x for x in t), 1)
        self.assertFalse(any("5일선" in x for x in t))

    def test_commands_only_from_my_chat(self):
        self.tg.push_message(999, "/kill")               # 남의 채팅
        time.sleep(1.5)
        self.assertFalse(self.e.s["kill"])
        self.tg.push_message(self.CHAT, "/kill")
        self.assertTrue(self.tg.wait_for(lambda m: "긴급정지했습니다" in m["text"]))
        self.assertTrue(self.e.s["kill"])
        self.tg.push_message(self.CHAT, "/status@my_bot")
        st = self.tg.wait_for(lambda m: m["text"].startswith("모드 DEMO"))
        self.assertIn("⛔ 긴급정지", st[0]["text"])
        self.tg.push_message(self.CHAT, "/resume")
        self.assertTrue(self.tg.wait_for(lambda m: "해제했습니다" in m["text"]))
        self.assertFalse(self.e.s["kill"])
        self.assertTrue(all(str(m["chat_id"]) == str(self.CHAT) for m in self.tg.sent))  # 내 채팅에만 보냄

    def test_approve_by_button(self):
        Config.APPROVAL_MODE = "ask"
        self.e.analyze("005930")
        ask = self.e.open_asks()[0]
        req = self.tg.wait_for(lambda m: "결재 요청" in m["text"] and "reply_markup" in m)
        kb = req[0]["reply_markup"]["inline_keyboard"][0]
        self.assertEqual(kb[0]["callback_data"], f"ask:{ask['id']}:approve")
        self.tg.push_button(999, kb[0]["callback_data"])  # 남이 누른 버튼은 무시
        time.sleep(1.5)
        self.assertFalse(self.e.open_asks()[0].get("a"))
        self.tg.push_button(self.CHAT, kb[0]["callback_data"])
        end = time.time() + 8
        while time.time() < end and not any(c[0] == "editMessageText" for c in self.tg.calls):
            time.sleep(.05)
        self.e.process_asks()
        self.assertEqual([p["symbol"] for p in self.e.s["positions"]], ["005930"])

    def test_rate_limit_retry_and_daily_summary(self):
        self.tg.rate_limit_once = True
        now = dt.datetime.now(C.KST).replace(hour=15, minute=45)
        self.assertTrue(self.e.daily_summary(now))
        self.assertFalse(self.e.daily_summary(now))  # 하루 한 번
        self.assertTrue(self.tg.wait_for(lambda m: "📋 하루 요약" in m["text"]))
        late = now.replace(hour=20)
        self.e._daily_sent.clear()
        self.assertFalse(self.e.daily_summary(late))  # 한참 지나 켜졌으면 보내지 않음

    def test_token_never_logged(self):
        from engine.notify import Telegram, TelegramError
        bad = Telegram(TOKEN, "1", "http://127.0.0.1:1")  # 연결 실패
        with self.assertRaises(TelegramError) as c:
            bad.call("getMe")
        self.assertNotIn(TOKEN, str(c.exception))
        self.assertNotIn(TOKEN, redact(f"url bot{TOKEN}/sendMessage"))


if __name__ == "__main__":
    unittest.main()
