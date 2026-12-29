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

## 서버에서 자동으로 (모의 · 기록 · 제안 · 보고)
```
curl -fsSL https://swryu06.github.io/Pixel-trading/relay/krbot-install.sh | sudo bash   # 설치·업데이트 (실전 서버 pt-srv 는 안 건드림 · 서버 모드 끌 필요 없음)
sudo krbot-status            # 상태 (--test 텔레그램 시험 · --reset 안전 모드 풀기)
```
- `krbot-day` 평일 08:40: 국내 4칸 모의. `krbot-tick` 5분마다 `analyzer/jobs.py`: 실전 기록 옮기기 → 미국 모의(마감 20분 뒤) → 분석 16:30 · 텔레그램 15:35 · 20:00 · 06:10 (미국 겨울 06:25).
- 실전 기록: root 가 서버 거울에서 **정한 칸만** 골라 넘김 (`analyzer/app_import.py`). 빗썸·토스·Claude 키는 옮기지 않음. 봇은 `/etc/pt-srv` 를 못 읽음.
- 자료는 `/var/lib/krbot` (trades.db · us_v1.db · proposal.json). 설정 파일은 읽기 전용.
- krbot/ 을 고치면 `python3 scripts/krbot-files.py` 로 받을 파일 목록을 다시 만들 것.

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
- 러너 키와 같으면 **거부**합니다 (`--share-runner-key` 는 없앰 · 실전 서버의 토큰이 끊기면 매도가 멈춤).
- 키는 채팅·git·로그에 절대 넣지 않습니다. 출금·이체·환전 기능은 코드에 없습니다.

## 실전은 여기서 못 함 (잠금)
krbot 은 모의·백테스트·분석 전용입니다. 실전 주문은 서버 앱만 냅니다 (`core/lock.py`). `--live`·환경변수·설정으로 풀 수 없습니다.

## 유진 미국 주문 실행 (`bots/us_bot.py`) · 소수점(달러 금액)

전략은 없고 **주문 실행만** 합니다. 기본은 dry (주문 API 를 부르지 않음).

토스 공식 문서(`POST /api/v1/orders`)로 확인한 것:
- 소수점 매수 = `orderAmount` (달러) · 시장가만 · 미국만. 소수 수량 매수는 안 됨.
- 소수점 매도 = `orderAmount` 또는 소수 `quantity` (6자리) · 시장가만.
- 접수 시간 = 정규장 시작 ~ 종료 1시간 전 (KST 표준시 23:30~05:00 · 서머타임 22:30~04:00).
- 국내 주식은 소수점 주문 없음 → `kr_bot.py` 는 정수 주만 (그대로).
- 최소 주문 금액은 문서에 없음 (추측 안 함).

동작:
- 접수 시간 밖이면 대기열에 넣고 알림 → 창이 열리면 `--flush` (또는 `tick()`) 때 보냄. 30시간(주말 뺌) 넘으면 버리고 알림. 보낼 때 가격을 새로 받음.
- 금액 주문을 못 쓰면 (설정 `fractional: false` 또는 토스가 거부) 정수 주로 자동 전환, 잔돈은 현금. 1주도 못 사면 `skipped_insufficient_cash`.
- 현금이 모자라면 줄여 사지 않고 건너뜀 · 답을 못 받은 주문은 'unknown' 으로 적고 그날 같은 종목 매수를 멈춤 · 매도는 하루 한도로 막지 않음.
- 체결·건너뜀은 `trade_log` 에 `bot='yujin_us'` 로 적음.
- 주식팀 종목(VOO·SPXL·TQQQ·NVDL·TSLL)과 국내 종목은 거절. 주문 번호는 `yj-` 로 시작. 매도는 유진 장부 수량만.
- 실전 주문은 잠겨 있음 (위 '잠금').

```
python3 -m bots.us_bot --window                       # 지금 접수 창 (KST)
python3 -m bots.us_bot --buy AAPL --usd 5 --px 200    # 모의 매수
python3 -m bots.us_bot --flush                        # 대기열 처리
python3 -m bots.us_bot --safe-reset                   # 유진 안전 모드 풀기
python3 -m unittest tests.test_us_bot tests.test_yujin_edge
```

## 3개 시장 통합 기초 (kr / us / crypto)

- `db/schema.sql` 의 `trade_log`: `market` · 신호가 `signal_px` · 실제 체결가 `fill_px` · 슬리피지 `slippage_pct` · 수수료 `fee` · `mfe_pct` · `mae_pct` · 사유 `reason_tag` · `is_above_20ma`. `DB.log_trade(...)` 로 적음.
- `core/safety.py` `SafeMode`: 허용 IP·API 오류가 3번 연속이면 **그 봇만** 매수 정지 + 알림 1번 (매도는 계속 · 사람이 `reset()` 할 때까지 유지).
- `core/notify.py`: 텔레그램 (환경변수 `KRBOT_TG_TOKEN` · `KRBOT_TG_CHAT` · 없으면 화면에만). 토큰은 채팅·git 에 넣지 않음.
- 통화 분리: `krw_cash()` 는 원화만, `usd_cash()` 는 달러만. 환전·출금·이체 호출은 코드에 없음 (시험이 지킴).
- 웹소켓은 아직 없음 (표준 라이브러리만 써서 REST 만 · 공식 AsyncAPI 로 확인된 뒤 따로).

모의 실행 (전부 dry · 주문 API 안 부름):
```
cd krbot
python3 -m unittest tests.test_kr_bot tests.test_us_bot tests.test_core_safety   # 시험 33개
python3 -m bots.kr_bot --replay 2026-12-24            # 국내 하루 재생 (야후 일봉)
python3 -m bots.us_bot --window                       # 미국 소수점 주문 접수 창
python3 -m bots.us_bot --buy AAPL --usd 5 --px 200    # 미국 모의 금액 주문
sqlite3 db/trades.db "select market,symbol,event,reason_tag,slippage_pct from trade_log order by id desc limit 10"
```
