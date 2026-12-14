"""픽셀 사무실 대시보드: 엔진 상태를 폰 브라우저로 보고 긴급정지할 수 있다."""
import hmac
import json
import logging
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

log = logging.getLogger("dashboard")
HTML = (Path(__file__).parent / "dashboard.html").read_bytes()


def serve(engine, host, port, token):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _authed(self):
            if not token:
                return True
            q = parse_qs(urlparse(self.path).query).get("token", [""])[0]
            given = self.headers.get("X-Token") or q
            return hmac.compare_digest(given, token)

        def _send(self, code, body, ctype="application/json; charset=utf-8"):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            path = urlparse(self.path).path
            if path == "/":
                return self._send(200, HTML, "text/html; charset=utf-8")
            if path == "/api/state":
                if not self._authed():
                    return self._send(401, b'{"error":"token"}')
                return self._send(200, json.dumps(engine.snapshot(), ensure_ascii=False).encode())
            self._send(404, b"{}")

        def do_POST(self):
            path = urlparse(self.path).path
            if not self._authed():
                return self._send(401, b'{"error":"token"}')
            if path.startswith("/api/ask/"):
                parts = path.split("/")  # /api/ask/<id>/<approve|reject>
                if len(parts) == 5 and parts[4] in ("approve", "reject"):
                    ok = engine.answer_ask(parts[3], parts[4] == "approve")
                    return self._send(200 if ok else 409, b'{"ok":true}' if ok else b'{"error":"closed"}')
            if path == "/api/flatten":  # 앱을 끄기 전에 보유 전부 정리 (엔진 루프가 처리)
                engine.request_flatten()
                return self._send(200, b'{"ok":true}')
            if path in ("/api/kill", "/api/resume"):
                engine.set_kill(path == "/api/kill")
                return self._send(200, b'{"ok":true}')
            self._send(404, b"{}")

    srv = ThreadingHTTPServer((host, port), H)
    log.info("대시보드: http://%s:%s", host, port)
    srv.serve_forever()
