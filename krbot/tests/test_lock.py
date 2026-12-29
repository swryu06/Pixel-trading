"""실전 주문 잠금 · 분석기가 설정을 안 건드리는지 (점검용)."""
import hashlib
import json
import os
import re
import sys
import tempfile
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from analyzer import param_advisor as P  # noqa: E402
from bots import kr_bot as K, us_bot as U  # noqa: E402
from core import lock  # noqa: E402
from core.db import DB  # noqa: E402
from core.toss_client import TossClient, TossError  # noqa: E402

ENV = {'KRBOT_LIVE_CONFIRM': 'yes', 'USBOT_LIVE_CONFIRM': 'yes', 'LIVE_ORDERS_LOCKED': 'False'}


class T(unittest.TestCase):
    def test_every_order_method_locked_without_network(self):
        def net(*a, **k):
            raise AssertionError('네트워크를 부름')
        with mock.patch.dict(os.environ, ENV):
            c = TossClient({'k1': 'a', 'k2': 'b'}, allow_orders=True, opener=net)
            for f in (lambda: c.place_order('091160', 'BUY', 1, 'KRW', 'x'), lambda: c.place_order_amount('AAPL', 'BUY', 5, 'x'),
                      lambda: c.place_order_us_qty('AAPL', 'SELL', 1, 'x'), lambda: c.cancel('1')):
                with self.assertRaises(TossError) as e:
                    f()
                self.assertEqual(e.exception.code, 'orders-locked')
            self.assertFalse(U.UsExecutor({}, client=mock.Mock(allow_orders=True), live=True).live)
            with self.assertRaises(RuntimeError):
                K.LiveBroker(c, 1)

    def test_live_flag_env_and_settings_do_not_unlock(self):
        d = tempfile.mkdtemp()
        with mock.patch.dict(os.environ, ENV):
            for M, f in ((K, 'settings_kr.json'), (U, 'settings_us.json')):
                with open(os.path.join(ROOT, 'config', f), encoding='utf-8') as h:
                    j = json.load(h)
                p = os.path.join(d, f)
                with open(p, 'w', encoding='utf-8') as h:
                    json.dump(dict(j, mode='live'), h)
                self.assertEqual(M.main(['--live', '--config', p, '--db', os.path.join(d, 't.db')]), 2)
        self.assertTrue(lock.locked())

    def test_code_never_turns_lock_off(self):
        for b, _, fs in os.walk(ROOT):
            if os.path.basename(b) == 'tests':
                continue
            for f in fs:
                if f.endswith('.py'):
                    with open(os.path.join(b, f), encoding='utf-8') as h:
                        s = h.read()
                    self.assertIsNone(re.search(r'LIVE_ORDERS_LOCKED\s*=(?!=)(?!\s*True\b)', s), f); self.assertNotIn('_unlock', s, f)

    def test_advisor_writes_only_proposal(self):
        h = lambda: [hashlib.sha256(open(os.path.join(ROOT, 'config', f), 'rb').read()).hexdigest() for f in ('settings_kr.json', 'settings_us.json')]  # noqa: E731
        a, d = h(), tempfile.mkdtemp()
        obj = P.run(DB(':memory:'), os.path.join(d, 'proposal.json'))
        self.assertEqual(h(), a); self.assertEqual(os.listdir(d), ['proposal.json']); self.assertEqual(obj['pending_count'], 0); self.assertIn('자료 부족', P.summary(obj))
        for f in ('settings_kr.json', 'settings_us.json', 'x.json'):
            with self.assertRaises(ValueError):
                P.write_proposal({}, os.path.join(d, f))


if __name__ == '__main__':
    unittest.main()
