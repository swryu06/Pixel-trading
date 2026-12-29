# krbot · 국내 4칸 봇 (35:25:15:25)

| 칸 | 비중 | 전략 |
|---|---|---|
| 091160 KODEX 반도체 | 35% | A 돌파 K=0.6 · 필터 끔 · 15:20 청산 |
| 229200 KODEX 코스닥150 | 25% | B 20MA 스윙 익10/손5 |
| 069500 KODEX 200 | 15% | B 20MA 스윙 익7/손3.5 |
| 042700 한미반도체 | 25% | A 돌파 K=0.5 · 15:20 청산 · 거래세 0.20% |

```
krbot/
  config/settings_kr.json   설정 (mode: dry 기본)
  core/toss_client.py       토스 API (원화 KRW / 달러 USD 분리 · 주문은 allow_orders 일 때만)
  core/db.py                trades.db 접근
  db/schema.sql             trades.db 스키마 (runs · sleeve_state · orders · trades · equity_daily · rebalances)
  bots/kr_bot.py            08:45~15:30 봇
  tests/test_kr_bot.py      네트워크 없는 테스트
```

## 하루 흐름 (KST)
- 08:45 장 전: 일봉으로 전일 범위·20MA·B 신호 계산 · 매달 첫 거래일이면 포지션 없는 칸들 현금 리밸런싱
- 09:00 첫 시세: A 목표가 = 시가 + 전일 범위 × K · B 대기 주문(매수/매도) 시가에 실행
- 장중 (10초마다): A 목표가 돌파 → 매수(하루 1번) · B 익절/손절
- 15:20: A 보유분 전량 매도
- 15:30: 하루 자산 기록 · 다음 날 B 대기 표시

## 1주도 못 살 때
에러가 아니라 `trades` 에 정상 기록:
`event='skip'`, `reason_tag='skipped_insufficient_cash'`, `cash_krw`(칸 현금), `need_krw`(1주 필요 금액). 같은 날 같은 칸은 1번만.

## 모의 실행 (dry-run) · 주문 API 절대 안 부름
```bash
cd krbot
python3 -m unittest discover -s tests -v            # 1) 테스트 (네트워크 없음)
python3 -m bots.kr_bot --replay 2026-12-28 --db /tmp/kr.db   # 2) 지난 하루 재생 (야후 일봉으로 장중 흉내)
python3 -m bots.kr_bot                                # 3) 오늘 장 실시간 모의 (야후 시세 · 08:45 전이면 기다림)
python3 -m bots.kr_bot --data toss                    # 4) 토스 시세로 모의 (전용 키 필요, 아래)
```
결과 보기:
```bash
sqlite3 db/trades.db "select trade_date,ticker,event,reason_tag,qty,price,pnl_krw from trades order by id desc limit 20"
sqlite3 db/trades.db "select * from equity_daily where ticker='*' order by trade_date"
sqlite3 db/trades.db "select trade_date,ticker,cash_krw,need_krw from trades where reason_tag='skipped_insufficient_cash'"
```

## 토스 키 (중요)
- 토스는 **앱 키 1개당 토큰 1개**입니다. pt-srv 러너(미국 v1.0)와 같은 키로 토큰을 받으면 서로 끊깁니다.
- 그래서 kr_bot 은 **전용 키**를 씁니다: 서버 `/etc/pt-srv/secrets.json` 의 `krbotToss: {k1, k2}` (chmod 600) 또는 환경변수 `KRBOT_TOSS_K1/K2`.
- 러너 키를 같이 쓰려면 `--share-runner-key` (비추천).
- 키는 채팅·git·로그에 절대 넣지 않습니다. 출금·이체·환전 기능은 코드에 없습니다.

## 실전 (나중에, 모의 확인 뒤)
세 가지가 모두 있어야 켜집니다: `settings_kr.json` 의 `"mode": "live"` + `--live` + `KRBOT_LIVE_CONFIRM=yes`.
시작 전 원화 매수 가능 금액이 칸 현금 합계보다 적으면 종료합니다. 하루 주문 20건 · 1회 50만 원 한도.
