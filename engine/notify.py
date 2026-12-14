"""텔레그램 알림과 명령.

보내는 것: 엔진 시작·종료, 매수 체결, 청산(손익), 경고(⚠)와 차단(⛔), 브레이커 변화, 긴급정지,
           결재 요청(승인·반려 버튼), 하루 요약(NOTIFY_DAILY_AT).
받는 것:   /status /report /kill /resume /help, 결재 버튼.
           설정한 TELEGRAM_CHAT_ID 에서 온 것만 따른다. 다른 사람이 봇에 말을 걸어도 무시한다.

설정 도우미:
  python3 -m engine.notify --find-chat   봇에게 아무 말이나 보낸 뒤 실행 → 내 chat id 출력
  python3 -m engine.notify --test        시험 메시지 보내기
"""
import json
import logging
import queue
import threading
import time
import urllib.error
import urllib.request

from .redact import redact, register

log = logging.getLogger("engine")

HELP = ("명령\n"
        "/status  지금 상태 (손익, 보유, 한도)\n"
        "/report  성적과 실거래 준비도\n"
        "/kill    긴급정지 (신규 매수 중단, 손절 감시는 계속)\n"
        "/resume  긴급정지 해제\n"
        "/help    이 도움말")


class TelegramError(Exception):
    pass


class Telegram:
    DEDUPE_SEC = 600      # 같은 내용은 10분에 한 번
    BURST = (20, 600)     # 10분에 20건 넘으면 잠시 줄임

    def __init__(self, token, chat_id, api="https://api.telegram.org", poll_sec=50):
        self.token, self.chat = token, str(chat_id)
        self.base = f"{api.rstrip('/')}/bot{token}/"
        self.poll_sec = poll_sec
        register(token)
        self.q = queue.Queue()
        self.sent = {}
        self.times = []
        self.muted_until = 0.0
        self.handler = None
        self._stop = threading.Event()

    # ---------- 저수준 ----------
    def call(self, method, params=None, timeout=15):
        req = urllib.request.Request(self.base + method, data=json.dumps(params or {}).encode(),
                                     headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                d = json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            try:
                d = json.loads(e.read().decode())
            except Exception:
                raise TelegramError(f"HTTP {e.code}") from None
        except (urllib.error.URLError, OSError, ValueError) as e:
            raise TelegramError(redact(str(e))) from None
        if not d.get("ok"):
            retry = (d.get("parameters") or {}).get("retry_after")
            err = TelegramError(redact(f"{d.get('error_code')}: {d.get('description')}"))
            err.retry_after = retry
            raise err
        return d.get("result")

    # ---------- 보내기 ----------
    def send(self, text, buttons=None, force=False):
        """큐에 넣기만 한다 (매매 루프를 막지 않음). buttons = [[(글자, 콜백데이터), ...], ...]"""
        now = time.time()
        if not force:
            if now - self.sent.get(text, 0) < self.DEDUPE_SEC:
                return False
            self.times = [t for t in self.times if now - t < self.BURST[1]]
            if now < self.muted_until:
                return False
            if len(self.times) >= self.BURST[0]:
                self.muted_until = now + 300
                text = "⚠ 알림이 너무 많아 5분 동안 줄입니다 (대시보드에서 확인하세요)"
        self.sent[text] = now
        self.times.append(now)
        self.q.put((text, buttons))
        return True

    def _payload(self, text, buttons):
        p = {"chat_id": self.chat, "text": text[:4000], "disable_web_page_preview": True}
        if buttons:
            p["reply_markup"] = {"inline_keyboard": [[{"text": t, "callback_data": c} for t, c in row]
                                                     for row in buttons]}
        return p

    def _sender(self):
        while not self._stop.is_set() or not self.q.empty():
            try:
                text, buttons = self.q.get(timeout=1)
            except queue.Empty:
                continue
            for attempt in range(3):
                try:
                    self.call("sendMessage", self._payload(text, buttons))
                    break
                except TelegramError as e:
                    wait = getattr(e, "retry_after", None)
                    if wait and attempt < 2:
                        time.sleep(min(int(wait), 60))
                        continue
                    log.warning("텔레그램 전송 실패: %s", e)
                    if not wait:
                        time.sleep(2)
            time.sleep(1.1)  # 한 채팅에 초당 1건 이하

    def flush(self, timeout=5):
        end = time.time() + timeout
        while not self.q.empty() and time.time() < end:
            time.sleep(.1)

    # ---------- 받기 ----------
    def _poller(self):
        offset = None
        while not self._stop.is_set():
            try:
                ups = self.call("getUpdates", {"offset": offset, "timeout": self.poll_sec,
                                               "allowed_updates": ["message", "callback_query"]},
                                timeout=self.poll_sec + 15) or []
            except TelegramError as e:
                log.warning("텔레그램 수신 실패: %s", e)
                self._stop.wait(10)
                continue
            for u in ups:
                offset = u["update_id"] + 1
                try:
                    self._handle(u)
                except Exception as e:  # 명령 처리 오류가 수신을 멈추지 않게
                    log.warning("텔레그램 명령 처리 오류: %s", redact(str(e)))

    def _handle(self, u):
        if not self.handler:
            return
        if "callback_query" in u:
            cq = u["callback_query"]
            chat = str(((cq.get("message") or {}).get("chat") or {}).get("id"))
            if chat != self.chat:
                return
            reply = self.handler.on_button(cq.get("data", ""))
            self.call("answerCallbackQuery", {"callback_query_id": cq["id"], "text": reply[:190]})
            m = cq.get("message") or {}
            if m.get("message_id"):
                self.call("editMessageText", {"chat_id": self.chat, "message_id": m["message_id"],
                                              "text": f"{m.get('text', '')}\n\n→ {reply}"[:4000]})
            return
        m = u.get("message") or {}
        if str((m.get("chat") or {}).get("id")) != self.chat:
            return  # 내 채팅이 아니면 무시
        text = (m.get("text") or "").strip()
        if text.startswith("/"):
            cmd = text.split()[0].split("@")[0].lower()
            self.q.put((self.handler.on_command(cmd), None))

    def start(self, handler, commands=True):
        self.handler = handler
        threading.Thread(target=self._sender, daemon=True).start()
        if commands:
            threading.Thread(target=self._poller, daemon=True).start()
        return self

    def stop(self):
        self.flush()
        self._stop.set()


def main(argv=None):
    import argparse
    from .config import Config
    ap = argparse.ArgumentParser(description="텔레그램 설정 도우미")
    ap.add_argument("--find-chat", action="store_true", help="봇에게 보낸 메시지로 chat id 찾기")
    ap.add_argument("--test", action="store_true", help="시험 메시지 보내기")
    a = ap.parse_args(argv)
    if not Config.TELEGRAM_BOT_TOKEN:
        raise SystemExit(".env 에 TELEGRAM_BOT_TOKEN 이 없습니다")
    tg = Telegram(Config.TELEGRAM_BOT_TOKEN, Config.TELEGRAM_CHAT_ID or "0", Config.TELEGRAM_API)
    if a.find_chat:
        ups = tg.call("getUpdates", {"timeout": 0}) or []
        chats = {}
        for u in ups:
            c = (u.get("message") or {}).get("chat") or {}
            if c.get("id"):
                chats[c["id"]] = c.get("first_name") or c.get("title") or ""
        if not chats:
            raise SystemExit("메시지를 찾지 못했습니다. 텔레그램에서 내 봇에게 아무 말이나 보낸 뒤 다시 실행하세요")
        for cid, nm in chats.items():
            print(f"TELEGRAM_CHAT_ID={cid}   ({nm})")
    if a.test:
        if not Config.TELEGRAM_CHAT_ID:
            raise SystemExit(".env 에 TELEGRAM_CHAT_ID 가 없습니다 (--find-chat 으로 찾으세요)")
        tg.call("sendMessage", tg._payload("✅ 픽셀 트레이딩 펌 알림 연결 완료\n\n" + HELP, None))
        print("보냈습니다. 텔레그램을 확인하세요")


if __name__ == "__main__":
    main()
