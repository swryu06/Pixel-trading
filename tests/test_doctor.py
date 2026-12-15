"""토스 인증 실패 진단 테스트 (gzip 오류 응답, 붙여넣기 실수, 시작 시 인증 확인)."""
import contextlib
import io
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from test_engine import LiveBase  # noqa: E402
from engine import __main__ as M, doctor as D  # noqa: E402
from engine.config import Config  # noqa: E402
from engine.toss import TossClient, TossError, clean_key  # noqa: E402


class Keys(unittest.TestCase):
    def test_clean_key(self):
        self.assertEqual(clean_key(' "abc-123"\n'), "abc-123")
        self.assertEqual(clean_key("ab​c﻿ "), "abc")

    def test_check_value(self):
        self.assertEqual(D.check_value("X", "abc-123"), [])
        self.assertTrue(any("공백" in p for p in D.check_value("X", " abc ")))
        self.assertTrue(any("보이지 않는" in p for p in D.check_value("X", "ab​c")))
        self.assertTrue(any("따옴표" in p for p in D.check_value("X", '"abc"')))
        self.assertEqual(D.check_value("X", ""), ["비어 있음"])


class Auth(LiveBase):
    def test_gzip_invalid_client_readable(self):
        self.m.token_error = (401, "invalid_client")
        with self.assertRaises(TossError) as c:
            TossClient(Config.BASE_URL, "id", "s").prices(["005930"])
        self.assertEqual(c.exception.code, "invalid_client")
        self.assertIn("ID/시크릿", str(c.exception))

    def test_gzip_403_ip(self):
        self.m.token_error = (403, "access_denied")
        with self.assertRaises(TossError) as c:
            TossClient(Config.BASE_URL, "id", "s")._auth()
        self.assertIn("허용 IP", str(c.exception))

    def test_keys_cleaned_before_sending(self):
        TossClient(Config.BASE_URL, ' "id"\n', "sec​")._auth()
        body = [b for m, p, b in self.m.requests if p == "/oauth2/token"][-1]
        self.assertIn("client_id=id&client_secret=sec", body)

    def test_check_auth_stops_on_bad_keys(self):
        self.m.token_error = (401, "invalid_client")
        with self.assertRaises(SystemExit) as c:
            M.check_auth(TossClient(Config.BASE_URL, "id", "s"))
        self.assertIn("engine.doctor", str(c.exception))

    def test_check_auth_ok(self):
        api = TossClient(Config.BASE_URL, "id", "s")
        M.check_auth(api)
        self.assertEqual(api.account_seq, 7)

    def run_doctor(self):
        out = io.StringIO()
        with mock.patch.object(D, "public_ip", return_value="1.2.3.4"), contextlib.redirect_stdout(out):
            rc = D.main([])
        return rc, out.getvalue()

    def test_doctor_pass(self):
        rc, out = self.run_doctor()
        self.assertEqual(rc, 0, out)
        self.assertIn("발급 성공", out)
        self.assertIn("accountSeq=7", out)
        self.assertIn("1.2.3.4", out)

    def test_doctor_invalid_client(self):
        self.m.token_error = (401, "invalid_client")
        rc, out = self.run_doctor()
        self.assertEqual(rc, 1)
        self.assertIn("invalid_client", out)
        self.assertIn("시크릿은 발급할 때 한 번만", out)

    def test_doctor_ip_denied(self):
        self.m.token_error = (403, "access_denied")
        rc, out = self.run_doctor()
        self.assertEqual(rc, 1)
        self.assertIn("허용 IP 관리", out)
        self.assertIn("1.2.3.4", out)

    def test_doctor_wrong_account_seq(self):
        Config.ACCOUNT_SEQ = "99"
        rc, out = self.run_doctor()
        self.assertEqual(rc, 1)
        self.assertIn("TOSS_ACCOUNT_SEQ=99", out)


if __name__ == "__main__":
    unittest.main()


class Screen(LiveBase):
    def test_snapshot_has_deal_for_screen(self):
        e = self.engine()
        e.analyze("005930")
        snap = e.snapshot()
        self.assertEqual(snap["deal"].get("sym"), "005930")
        if e.s["positions"]:  # 결재됐으면 진입·손절·목표가 화면에 나간다
            self.assertTrue({"entry", "stop", "tp"} <= set(snap["deal"]))
