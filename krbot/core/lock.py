"""실전 주문 잠금 (바꾸지 말 것).

- 실전 주문은 **서버 앱** (server/toss.mjs) 에서만 낸다. 토스 토큰은 계정에 1개라서
  krbot 이 주문 길을 열면 서버 토큰과 부딪힌다.
- krbot 은 모의(dry-run)·백테스트·분석 전용. 아래 값이 True 인 동안:
  TossClient 의 place_order / place_order_amount / place_order_us_qty / cancel 은 언제나 TossError('orders-locked'),
  LiveBroker 는 만들 수 없고, --live 는 코드 2 로 끝나고, settings 의 mode 'live' 는 무시된다.
- 환경변수·설정 파일·명령줄로는 풀 수 없다 (이 파일은 환경변수를 읽지 않는다).
"""
LIVE_ORDERS_LOCKED = True  # 바꾸지 말 것 · 실전 주문은 서버 앱 담당

LOCK_MSG = 'krbot 은 모의·백테스트·분석 전용입니다. 실전 주문은 서버 앱에서만 냅니다 (잠금 · 풀 수 없음).'


def locked():
    """True 가 아닌 값으로 바뀌어 있어도 False 가 '정확히' 아니면 잠김으로 본다."""
    return LIVE_ORDERS_LOCKED is not False
