"""주문·포지션 관리: 체결, 손절·익절, 토스 조건주문(OCO) 보호, 재시작 복구.

안전 원칙
1. 주문을 내기 '전에' pending 기록을 저장하고, 주문번호를 받으면 바로 또 저장한다.
   → 엔진이 어느 순간에 죽어도, 다시 켜질 때 그 주문을 찾아 결과를 반영할 수 있다.
   (토스의 clientOrderId 멱등성은 10분만 유효하므로, 복구할 때 주문을 다시 보내지 않고 주문 목록에서 찾는다)
2. 실주문 모드에서는 매수 체결 즉시 손절가·목표가를 토스 조건주문(OCO)으로 건다.
   → 엔진이나 서버가 꺼져 있어도 토스가 대신 손절·익절한다.
3. 엔진은 그와 별개로 가격을 계속 본다(백업). 손절가를 넘었는데 OCO가 아직 안 나갔으면
   OCO를 먼저 취소한 뒤 시장가로 판다. OCO가 이미 발동 중이면 팔지 않는다(이중 매도 방지).
4. 수수료·세금은 실계좌는 토스가 알려준 실제 값, 가상 모드는 설정의 추정치로 오늘 손익에 반영한다.
"""
import datetime as dt
import logging
import time
import uuid

from . import strategy as S
from .broker import KST
from .config import currency_of
from .toss import TossError

FINAL = ("FILLED", "CANCELED", "REJECTED")
log = logging.getLogger("engine")


def now_iso():
    return dt.datetime.now(KST).isoformat(timespec="seconds")


class OrdersMixin:
    # ---------- 공통 ----------
    def _pending_add(self, side, sym, qty, price, plan=None, pos_ref=None):
        pend = {"coid": uuid.uuid4().hex, "side": side, "symbol": sym, "qty": qty, "price": price,
                "plan": plan, "pos": pos_ref, "at": now_iso(), "order_id": None}
        with self.lock:
            self.s.setdefault("pending", []).append(pend)
        self.save()
        return pend

    def _pending_done(self, pend):
        with self.lock:
            self.s["pending"] = [p for p in self.s.get("pending", []) if p["coid"] != pend["coid"]]
        self.save()

    def _placed(self, pend):
        def cb(order_id):
            pend["order_id"] = order_id
            self.save()
        return cb

    def _cost_krw(self, cost, cur):
        return self.to_krw(cost or 0.0, cur)

    # ---------- 매수 ----------
    def execute(self, sym, w, p0):
        name = self.names[sym]
        with self.lock:
            self.s["day"]["orders"] += 1  # 접수 시점에 횟수 차감 (미체결이어도 1회)
            ent = self.s["day"].setdefault("ent", {})  # 종목별 오늘 매수 횟수 (단타 재진입 제한)
            ent[sym] = ent.get(sym, 0) + 1
        pend = self._pending_add("BUY", sym, w["q"], p0, plan=w)
        try:
            f = self.b.buy(sym, w["q"], p0, pend["coid"], self._placed(pend))
        except TossError as e:
            self._pending_done(pend)
            self.breaker.record_reject(f"BUY:{sym}:{e.code}")
            self._sys(f"⚠ {name} 매수 주문 거절: {e}")
            return
        except Exception as e:
            # 응답을 못 받음: 주문이 나갔을 수도 있으니 pending 을 남겨 두고 복구 점검에서 확인
            self._sys(f"⚠ {name} 매수 결과를 확인하지 못했습니다 ({e}). 계좌와 대조해 정리합니다")
            raise
        self._finish_buy(pend, f)

    def _finish_buy(self, pend, f):
        sym, w = pend["symbol"], pend["plan"]
        name, cur = self.names.get(sym, sym), currency_of(sym)
        self._pending_done(pend)
        if f["q"] <= 0:
            self._sys(f"{name} 매수가 시간 안에 체결되지 않아 취소했습니다")
            return
        p0, avg = pend["price"], f["avg"]
        buy_cost = self._cost_krw(f["cost"], cur)
        pos = {"symbol": sym, "qty": f["q"], "entry": avg, "base": avg,
               # 계획의 손절·목표 '비율'을 실제 체결가에 맞춰 다시 계산
               "stop": avg * w["stop"] / p0, "tp": avg * w["tp"] / p0,
               "by": w["n"], "cur": cur, "opened": now_iso(), "prot": None, "buy_order": f.get("order_id"),
               "buy_cost_ps": buy_cost / f["q"], "ctx": w.get("ctx") or {}}
        pos["risk0"], pos["hi"] = avg - pos["stop"], avg  # 처음 손절폭(1R)과 진입 뒤 최고가 (본전·추적 손절용)
        with self.lock:
            self.s["day"]["realized_krw"] -= buy_cost  # 매수 수수료는 산 날의 손익에 반영
            self.s["positions"].append(pos)
            self.s["orders"].insert(0, self._order_row("매수", sym, f["q"], avg, w["n"]))
            self.s["orders"] = self.s["orders"][:50]
        self._sys(f"🟢 {name} {f['q']:g}주 매수 @{self.fmt(avg, cur)} 체결 (수수료 {buy_cost:,.0f}원) · "
                          f"손절 {self.fmt(pos['stop'], cur)} / 목표 {self.fmt(pos['tp'], cur)} · "
                          f"오늘 주문 {self.s['day']['orders']}/{self.cfg.MAX_ORDERS_PER_DAY}회",
                 notify=self.cfg.NOTIFY_TRADES)
        self.save()
        self._protect(pos)

    # ---------- 토스 조건주문 보호 ----------
    def _protect(self, p):
        if not self.b.protects or p.get("prot"):
            return
        last = self.s["last"].get(p["symbol"], p["entry"])
        try:
            p["prot"] = self.b.protect(p["symbol"], p["qty"], p["stop"], p["tp"], last)
            p["prot_at"] = now_iso()
            self._sys(f"🛡 {self.names.get(p['symbol'], p['symbol'])} 손절·익절을 토스 조건주문으로 걸었습니다 "
                              f"(서버가 꺼져도 유지)")
        except ValueError as e:
            self._sys(f"⚠ 조건주문을 걸 수 없는 가격입니다 ({e}). 엔진이 직접 감시합니다")
        except TossError as e:
            self._sys(f"⚠ 조건주문 등록 실패: {e}. 다음 점검 때 다시 시도합니다")
        self.save()

    def _check_protections(self):
        """OCO가 발동해 팔렸는지 확인하고, 팔렸으면 실제 체결로 포지션을 정리한다."""
        if not self.b.protects:
            return
        now = time.time()
        if now - getattr(self, "_prot_checked", 0) < self.cfg.PROTECT_CHECK_SEC:
            return
        self._prot_checked = now
        for p in list(self.s["positions"]):
            cid = p.get("prot")
            if not cid:
                continue
            try:
                st = self.b.protection(cid)
            except TossError as e:
                self._sys(f"⚠ 조건주문 조회 실패: {e}")
                continue
            if st["order_id"]:
                f = self.b.fill_of(st["order_id"])
                if f["status"] not in FINAL:
                    continue  # 매도 진행 중, 다음에 다시 확인
                hit = "익절" if st["leg"] == "tp" else "손절"
                p["prot"] = None
                if f["q"] > 0:
                    self._close(p, f, f"{hit}(토스 조건주문)")
                if p in self.s["positions"]:  # 일부만 체결됐거나 미체결: 남은 수량을 다시 보호
                    self._sys(f"⚠ 조건주문 매도가 {f['q']:g}/{p['qty']:g}주만 체결됐습니다. 남은 수량을 다시 보호합니다")
                    self._protect(p)
            elif st["status"] == "EXPIRED" or (st.get("expire") and
                                               st["expire"] <= (dt.date.today() + dt.timedelta(days=3)).isoformat()):
                # 만료(또는 곧 만료): 새로 건다
                if self.b.unprotect(cid):
                    p["prot"] = None
                    self._protect(p)
        self.save()

    # ---------- 매도 / 청산 ----------
    def _close(self, p, f, why):
        q, avg = min(f["q"], p["qty"]), f["avg"]
        pnl = self.to_krw((avg - p["base"]) * q, p["cur"]) - self._cost_krw(f["cost"], p["cur"])
        with self.lock:
            self.s["day"]["realized_krw"] += pnl
            p["qty"] -= q
            if p["qty"] <= 1e-9 and p in self.s["positions"]:
                self.s["positions"].remove(p)
            self.s["orders"].insert(0, self._order_row("매도", p["symbol"], q, avg, p["by"], why))
            self.s["orders"] = self.s["orders"][:50]
        name = self.names.get(p["symbol"], p["symbol"])
        self.say(p["by"], f"{'📉' if avg < p['entry'] else '📈'} {name} {why} 청산 {q:g}주 @{self.fmt(avg, p['cur'])} "
                          f"({(avg / p['entry'] - 1) * 100:+.2f}%, 비용 포함 오늘 손익 반영 {pnl:+,.0f}원)",
                 notify=self.cfg.NOTIFY_TRADES)
        try:
            self._journal(p, q, avg, pnl, why)
        except Exception as e:  # 기록 실패가 매매를 막지 않게
            log.warning("거래 일지 기록 실패: %s", e)
        self.save()

    def _journal(self, p, q, avg, pnl, why):
        """거래 일지: 매수 수수료까지 뺀 순손익, 수익률, 보유일, 진입 당시 근거."""
        ctx = p.get("ctx") or {}
        try:
            days = (dt.datetime.now(KST) - dt.datetime.fromisoformat(p["opened"])).days
        except (KeyError, ValueError):
            days = None
        self.track.record_trade({
            "symbol": p["symbol"], "name": self.names.get(p["symbol"], p["symbol"]), "by": p["by"], "q": q,
            "entry": p["entry"], "exit": avg, "opened": p.get("opened"), "days": days, "why": why,
            "pnl_krw": pnl - p.get("buy_cost_ps", 0.0) * q, "ret_pct": (avg / p["entry"] - 1) * 100 if p["entry"] else 0.0,
            "score": ctx.get("score"), "ta": ctx.get("ta"), "ta_conf": ctx.get("ta_conf")})

    def _sell(self, p, why):
        """엔진이 직접 시장가로 판다. 보호 OCO가 있으면 먼저 취소한다."""
        name = self.names.get(p["symbol"], p["symbol"])
        if p.get("prot"):
            try:
                ok = self.b.unprotect(p["prot"])
            except TossError as e:
                self._sys(f"⚠ 조건주문 취소 실패: {e}. 다음 감시 때 다시 시도합니다")
                return
            if not ok:
                return  # 토스 조건주문이 이미 발동 중: 그쪽 체결을 기다린다 (이중 매도 방지)
            p["prot"] = None
            self.save()
        self.say(p["by"], f"{name} {why} ({self.fmt(self.s['last'].get(p['symbol'], 0), p['cur'])}). 시장가 매도합니다")
        pend = self._pending_add("SELL", p["symbol"], p["qty"], None, pos_ref=p["opened"])
        try:
            f = self.b.sell_market(p["symbol"], p["qty"], pend["coid"], self._placed(pend))
        except TossError as e:
            self._pending_done(pend)
            self.breaker.record_reject(f"SELL:{p['symbol']}:{e.code}")
            self._sys(f"⚠ 매도 주문 거절: {e}. 다음 감시 때 다시 시도합니다")
            self._protect(p)  # 못 팔았으면 보호라도 다시 건다
            return
        self._pending_done(pend)
        if f["q"] <= 0:
            self._sys("⚠ 매도 체결이 확인되지 않았습니다. 다음 감시 때 다시 시도합니다")
            return
        self._close(p, f, why)

    # ---------- 시세 감시 ----------
    def monitor(self):
        syms = sorted({p["symbol"] for p in self.s["positions"]} | {self.view["cur"]})
        px = self.b.prices(syms)
        with self.lock:
            self.s["last"].update(px)
            ch, c = self.view["chart"], px.get(self.view["cur"])
            if ch and c:
                k = ch[-1]
                k["c"], k["h"], k["l"] = c, max(k["h"], c), min(k["l"], c)
        self._check_protections()   # 토스가 대신 판 것부터 반영
        self._sync_holdings()       # 남은 차이는 사용자가 직접 매매한 것
        if time.time() - getattr(self, "_reconciled", 0) >= self.cfg.RECONCILE_SEC:
            self.reconcile()
        for p in list(self.s["positions"]):
            last = px.get(p["symbol"])
            if last is None or not self.b.market_open(p["symbol"]):
                continue
            if self.day:
                p["hi"] = max(p.get("hi", p["entry"]), last)
                self._day_trail(p, last)
            if last <= p["stop"]:
                self._sell(p, "추적 손절" if p.get("trailed") else "손절가 도달")
            elif self.day and self._day_exit(p):
                self._sell(p, self._day_exit(p))
            elif not self.day and self._expired(p):
                self._sell(p, f"보유 {self.cfg.MAX_HOLD_DAYS}일 경과 정리")
            elif last >= p["tp"] and not p.get("prot"):  # 익절은 OCO 가 있으면 토스에 맡긴다
                self._sell(p, "목표가 도달")
        self.blocked()

    # ---------- 단타 청산 규칙 ----------
    def _day_exit(self, p):
        """단타 포지션을 지금 정리해야 하면 이유를, 아니면 빈 문자열."""
        now = dt.datetime.now(KST)
        try:
            opened = dt.datetime.fromisoformat(p["opened"])
        except (KeyError, ValueError):
            opened = now
        ses = self.b.session(p["symbol"])
        if ses:
            if opened < ses[0]:
                return "전날 미청산분 정리"
            if (ses[1] - now).total_seconds() <= self.cfg.DAY_FLATTEN_MIN * 60:
                return f"장 마감 {self.cfg.DAY_FLATTEN_MIN}분 전 청산"
        if self.cfg.DAY_MAX_HOLD_MIN > 0 and (now - opened).total_seconds() >= self.cfg.DAY_MAX_HOLD_MIN * 60:
            return f"보유 {self.cfg.DAY_MAX_HOLD_MIN}분 경과 정리"
        return ""

    def _day_trail(self, p, last):
        """1R 오르면 손절을 본전 위로, 그 뒤로는 최고가-1R 로 따라 올린다. 토스 조건주문도 새 손절가로 다시 건다."""
        if self.cfg.DAY_BREAKEVEN_R <= 0:
            return
        r = p.get("risk0") or 0
        new = S.day_trail(p["entry"], p["stop"], r, p["hi"], self.rt_cost(p["symbol"]), self.cfg.DAY_BREAKEVEN_R)
        if new <= p["stop"] or last <= new:
            return
        if p.get("trailed") and new - p["stop"] < r * .25:  # 조금씩은 옮기지 않음 (조건주문 재등록 줄이기)
            return
        if p.get("prot"):
            try:
                if not self.b.unprotect(p["prot"]):
                    return  # 조건주문이 이미 발동 중
            except TossError as e:
                self._sys(f"⚠ 손절가 올리기 실패 (조건주문 취소 안 됨): {e}")
                return
            p["prot"] = None
        old, p["stop"], p["trailed"] = p["stop"], new, True
        self._sys(f"{self.names.get(p['symbol'], p['symbol'])} 손절가를 올립니다 {self.fmt(old, p['cur'])} → "
                  f"{self.fmt(new, p['cur'])} (본전·추적 손절)", notify=False)
        self._protect(p)
        self.save()

    def _expired(self, p):
        if self.cfg.MAX_HOLD_DAYS <= 0:
            return False
        try:
            opened = dt.datetime.fromisoformat(p["opened"])
        except (KeyError, ValueError):
            return False
        return (dt.datetime.now(KST) - opened).days >= self.cfg.MAX_HOLD_DAYS

    def _sync_holdings(self):
        """실계좌 모드: 사용자가 직접 팔았으면 엔진 포지션도 줄이고, 보호 주문 수량도 맞춘다."""
        h = self.b.holdings()
        if h is None:
            return
        for p in list(self.s["positions"]):
            have = h.get(p["symbol"], 0.0)
            if have + 1e-9 < p["qty"]:
                self._sys(f"{p['symbol']} 계좌 보유수량({have:g})이 엔진 기록({p['qty']:g})보다 적어 맞춥니다")
                if p.get("prot") and self.b.unprotect(p["prot"]):
                    p["prot"] = None
                with self.lock:
                    if have <= 0:
                        self.s["positions"].remove(p)
                    else:
                        p["qty"] = have
                if have > 0:
                    self._protect(p)
                self.save()

    # ---------- 재시작 복구 ----------
    def reconcile(self):
        """주문 도중에 끊긴 기록을 계좌와 대조해 정리하고, 보호가 없는 포지션에 보호를 건다."""
        self._reconciled = time.time()
        for pend in list(self.s.get("pending", [])):
            sym, name = pend["symbol"], self.names.get(pend["symbol"], pend["symbol"])
            try:
                if not pend.get("order_id"):
                    oid = self.b.find_order(sym, pend["side"], pend["qty"], pend["at"])
                    if oid:
                        pend["order_id"] = oid
                        self.save()
                    else:
                        age = time.time() - dt.datetime.fromisoformat(pend["at"]).timestamp()
                        if age > 120 or not self.b.live:
                            self._sys(f"복구 점검: {name} {pend['side']} 주문은 접수되지 않은 것으로 확인돼 기록을 지웁니다")
                            self._pending_done(pend)
                        continue
                f = self.b.fill_of(pend["order_id"])
                if f["status"] not in FINAL:
                    age = time.time() - dt.datetime.fromisoformat(pend["at"]).timestamp()
                    if pend["side"] == "BUY" and age > self.cfg.FILL_TIMEOUT_SEC:
                        self.b.api.cancel_order(pend["order_id"])  # 오래된 미체결 매수는 취소, 다음 점검에서 결과 반영
                    continue
                self._sys(f"복구 점검: {name} {pend['side']} 주문 결과를 반영합니다 ({f['q']:g}주)")
                if pend["side"] == "BUY":
                    self._finish_buy(pend, f)
                else:
                    self._pending_done(pend)
                    p = next((x for x in self.s["positions"] if x["opened"] == pend.get("pos")), None)
                    if p and f["q"] > 0:
                        self._close(p, f, "매도(복구)")
            except TossError as e:
                self._sys(f"⚠ 복구 점검 실패: {e}")
        for p in self.s["positions"]:
            if self.b.protects and not p.get("prot"):
                self._protect(p)
