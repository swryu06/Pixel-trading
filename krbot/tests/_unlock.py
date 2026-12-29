"""시험 전용 도구. 봇·실행 코드에서 import 하지 말 것.

주문 요청 모양(body)과 실행기 흐름 시험만, 가짜 클라이언트로, 그 시험 함수 안에서만 잠금 값을 잠깐 바꿉니다.
환경변수·설정으로는 잠금을 풀 수 없습니다 (tests/test_lock.py 가 지킴).
"""
from unittest import mock

from core import lock


def unlocked_for_test():
    return mock.patch.object(lock, 'LIVE_ORDERS_LOCKED', False)
