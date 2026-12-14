"""시험용 텔레그램 Bot API 흉내. 보낸 메시지를 모으고, 넣어 둔 업데이트(사용자 메시지·버튼)를 돌려준다."""
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = "123456:TEST-token-abcdefghijklmnop"


class MockTelegram:
    def __init__(self):
        self.sent, self.calls, self.updates = [], [], []
        self.next_id = 1
        self.rate_limit_once = False
        self.lock = threading.Lock()

    def push_message(self, chat_id, text):
        with self.lock:
            self.updates.append({"update_id": self.next_id, "message": {"message_id": self.next_id,
                                 "chat": {"id": chat_id, "first_name": "me", "type": "private"}, "text": text}})
            self.next_id += 1

    def push_button(self, chat_id, data, message_text="결재 요청"):
        with self.lock:
            self.updates.append({"update_id": self.next_id, "callback_query": {
                "id": f"cb{self.next_id}", "data": data,
                "message": {"message_id": 99, "chat": {"id": chat_id}, "text": message_text}}})
            self.next_id += 1

    def texts(self):
        return [m["text"] for m in self.sent]

    def wait_for(self, pred, timeout=8):
        end = time.time() + timeout
        while time.time() < end:
            with self.lock:
                hit = [m for m in self.sent if pred(m)]
            if hit:
                return hit
            time.sleep(.05)
        return []

    def start(self, port):
        mock = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _j(self, code, obj):
                b = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
                parts = self.path.strip("/").split("/")
                if len(parts) != 2 or parts[0] != f"bot{TOKEN}":
                    return self._j(401, {"ok": False, "error_code": 401, "description": "Unauthorized"})
                method = parts[1]
                with mock.lock:
                    mock.calls.append((method, body))
                if method == "sendMessage":
                    if mock.rate_limit_once:
                        mock.rate_limit_once = False
                        return self._j(429, {"ok": False, "error_code": 429, "description": "Too Many Requests",
                                             "parameters": {"retry_after": 1}})
                    with mock.lock:
                        mock.sent.append(body)
                    return self._j(200, {"ok": True, "result": {"message_id": len(mock.sent)}})
                if method == "getUpdates":
                    off = body.get("offset") or 0
                    end = time.time() + min(body.get("timeout") or 0, 1)
                    while True:
                        with mock.lock:
                            ups = [u for u in mock.updates if u["update_id"] >= off]
                        if ups or time.time() >= end:
                            return self._j(200, {"ok": True, "result": ups})
                        time.sleep(.05)
                if method == "getMe":
                    return self._j(200, {"ok": True, "result": {"id": 1, "is_bot": True, "username": "pixel_bot"}})
                if method in ("answerCallbackQuery", "editMessageText"):
                    return self._j(200, {"ok": True, "result": True})
                return self._j(404, {"ok": False, "error_code": 404, "description": "Not Found"})

        self.srv = ThreadingHTTPServer(("127.0.0.1", port), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        return self

    def stop(self):
        self.srv.shutdown()
        self.srv.server_close()
