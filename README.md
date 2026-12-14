# 픽셀 트레이딩 펌 · 상시 엔진

픽셀 사무실 데모의 흐름을 서버에서 24시간 돌리는 엔진입니다. 흐름은 애널리스트 → 강세·약세 토론 → 트레이더 → 리스크 심사 → CEO 결재 순서입니다. 토스증권 Open API로 실제 시세를 받고, 원하면 실제 주문까지 냅니다. 폰 브라우저로 볼 수 있는 픽셀 대시보드와 긴급정지 버튼이 있습니다.

> ⚠️ **실제 돈이 오가는 프로그램입니다.** 분석 규칙은 단순한 기술적 신호(이동평균, 20일 수익률, 거래량, 30분 모멘텀)이고, 수익을 보장하지 않습니다. 처음에는 꼭 `dry` 모드로 며칠 지켜본 뒤, 잃어도 되는 작은 금액으로 `live`를 켜세요.

## 실행 모드

| MODE | 시세 | 주문 | 필요한 것 |
|---|---|---|---|
| `demo` | 가상 | 가상 | 없음 |
| `dry` | 토스 실제 시세 | 가상 | API 키, 허용 IP |
| `live` | 토스 실제 시세 | **실제 주문** | API 키, 허용 IP, `LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY` |

## 안전장치

다음 장치는 코드에서 강제됩니다.
- **종목당 최대 투자금**: 이 엔진에 맡긴 자본(`CAPITAL_KRW`/`CAPITAL_USD`)의 30%까지입니다. 실제 매수 가능 금액보다 많이 사지 않습니다.
- **하루 신규 매수 10회**: 매수 주문을 접수하면 체결되지 않아도 1회로 셉니다. 10회를 채우면 그날은 신규 매수를 하지 않습니다.
- **일일 손실 -2%**: 오늘 실현 손익과 보유 포지션의 오늘 평가손익을 원화로 환산해 합칩니다. 이 합이 전체 자본의 -2%에 닿으면 그날은 신규 매수를 막습니다. 나중에 가격이 회복돼도 그날은 풀리지 않습니다.
- **남은 손실 여유 검사**: 손절까지 갔을 때 오늘 한도를 넘길 수 있는 계획은 결재 전에 뺍니다.
- **손절·익절은 한도와 무관하게 항상 실행**: 긴급정지나 한도 도달 중에도 보유 포지션 감시와 손절 매도는 계속됩니다. 위험을 줄이는 쪽이기 때문입니다.
- **장중에만 매매**: 토스 장 운영 API로 정규장인지 확인한 뒤에만 분석하고 주문합니다.
- **매수와 매도 방식**: 매수는 현재가 지정가(호가 단위에 맞춤)로 냅니다. `FILL_TIMEOUT_SEC` 안에 체결되지 않으면 취소합니다.
- **토스 조건주문(OCO)으로 손절·익절 맡기기** (live 모드): 매수가 체결되면 바로 토스에 OCO 조건주문을 겁니다. 익절가 이상이 되거나 손절가 이하가 되면 **토스 서버가** 매도합니다. 그래서 엔진이나 서버가 꺼져 있어도 손절이 나갑니다. 손절 쪽 주문가는 감시가보다 `STOP_SLIPPAGE_PCT`(기본 1%) 낮게 둬서 급락 때도 체결되게 합니다. 조건주문은 `PROTECT_DAYS`(기본 90일) 뒤 만료되며, 만료 3일 전에 엔진이 다시 겁니다. 한국 주식 조건은 KRX 정규장에서만 발동합니다.
- **엔진 감시는 예비 장치**: 토스 조건주문이 안 걸렸거나 발동하지 않으면 엔진이 직접 시장가로 손절합니다. 이때는 조건주문을 먼저 취소하고 팝니다. 이미 조건주문이 발동 중이면 팔지 않습니다. 두 번 팔리는 일을 막기 위해서입니다.
- **재시작 복구**: 주문을 내기 전에 `state.json`에 먼저 적어 둡니다. 엔진이 주문 도중 꺼지면, 다시 켜질 때 토스 주문 내역에서 그 주문을 찾아 체결분을 포지션에 반영하고 조건주문을 겁니다. 다시 사지 않습니다. 꺼진 사이에 토스 조건주문이 팔았다면 그 실제 체결가로 손익을 정리합니다. 이 확인은 시작할 때와 `RECONCILE_SEC`마다 합니다.
- **수수료·세금 반영**: 손익은 토스가 알려 준 실제 수수료·세금을 뺀 값입니다. demo/dry 모드에서는 `SIM_FEE_PCT`(0.015%)와 한국 주식 매도세 `SIM_SELL_TAX_KR_PCT`(0.2%)로 계산합니다.
- **직접 매매 반영**: 토스 앱에서 직접 팔면, 엔진도 다음 감시 때 계좌 보유수량에 맞춰 기록을 줄이고 남은 수량으로 조건주문을 다시 겁니다.
- **중복 주문 방지**: 모든 주문에 `clientOrderId`(멱등성 키)를 붙입니다. 네트워크 재시도 때 같은 주문이 두 번 나가지 않습니다.

## AI 리서치 데스크 (Tauric Research TradingAgents)

[TradingAgents](https://github.com/TauricResearch/TradingAgents)(Apache-2.0)를 **AI 리서치 데스크**로 붙였습니다. 켜면 매매 흐름이 이렇게 바뀝니다.

1. 장중에 종목을 처음 분석할 때 엔진이 백그라운드에서 `tradingagents -p "..."`를 실행합니다. 종목당 하루 한 번만 실행하고, 한 번에 한 종목씩 돌립니다.
2. TradingAgents가 분석을 마치면 마지막 줄에 `VERDICT {"action":"BUY|HOLD|AVOID","confidence":0-100,"summary":"..."}` 형식으로 의견을 냅니다. 엔진은 이 줄을 읽습니다.
3. 이 의견이 기존 애널리스트 점수에 더해지고(BUY +2, AVOID -2), **CEO 결재 조건**이 됩니다. AI가 `BUY`라고 하고 확신도가 `TA_MIN_CONF` 이상이어야 매수합니다. 의견이 아직 없거나 HOLD·AVOID면 매수하지 않습니다.
4. 몇 주를 살지는 트레이더가 정하고, 리스크 팀 심사와 코드의 안전장치(30% / -2% / 10회)는 그대로 적용됩니다. **AI는 매수를 막을 수는 있지만 한도를 넘게 할 수는 없습니다.**
5. 전체 보고서는 `data/research/종목-날짜.md`에 저장됩니다. 대시보드 트레이딩 탭에서 요약을 볼 수 있습니다.

TradingAgents 소스(v1.0.3)는 `vendor/TradingAgents`에 들어 있습니다. 서버에서 한 번만 빌드하면 됩니다(Node 22 이상).
```bash
sh scripts/setup_tradingagents.sh
```
빌드되어 있으면 엔진이 자동으로 이것을 씁니다. 다른 위치의 TradingAgents를 쓰려면 `TA_CMD`로 지정합니다.
`.env`에 `TA_ENABLED=true`와 AI 모델 키(예: `ANTHROPIC_API_KEY`)를 넣습니다. 공시·재무·뉴스까지 쓰려면 `TAURIC_API_KEY`도 넣습니다. Tauric 키가 없으면 Yahoo 가격 데이터만 씁니다. 한국 종목은 Yahoo 표기(`005930.KS`, 코스닥은 `.KQ`)로 넘깁니다. Tauric 데이터의 한국 종목 지원 범위는 확인하지 못했습니다.

비용과 시간: 분석 한 번에 몇 분이 걸리고 LLM 토큰 비용이 듭니다. `TA_DEPTH=full`이면 더 비쌉니다. 기본값으로는 종목 수 × 하루 1회만 실행합니다.

## Munder Difflin에서 가져온 것

[Munder Difflin](https://github.com/HarnessMD/munder-difflin)(MIT)은 AI 에이전트 사무실을 운영하는 데스크톱 앱입니다. 서버에서 도는 이 엔진에 맞는 부분만 파이썬으로 옮겼습니다. 저작권 표시는 `NOTICE`와 `licenses/`에 있습니다.

| 가져온 것 | 원본 | 이 엔진에서 하는 일 |
|---|---|---|
| **비밀값 가리기** | `redactSecrets.ts` | 로그, 대시보드, `engine.log`에 API 키, 토큰, 비밀번호 모양의 문자열이 나가지 않게 `[redacted]`로 바꿉니다. 설정에 넣은 토스·AI 키는 그대로 등록해 확실히 지웁니다. |
| **서킷 브레이커** | `breaker.ts` | 연속 오류(기본 5회)나 같은 주문 거절 반복(3회)을 감지합니다. 단계는 **주의**(분석 간격 2배) → **매수 중단** → (선택) **정지**(긴급정지 켜짐)이고, 한 단계씩 오르고 조용해지면 한 단계씩 회복합니다. |
| **결재 요청 (Ask me)** | `humanAsk.ts` | `APPROVAL_MODE=ask`면 CEO가 바로 사지 않고 대시보드에 결재 요청을 올립니다. 사람이 승인해야 매수하고, 10분이 지나거나 그사이 가격이 1% 넘게 움직이면 취소합니다. |
| **보관 정리** | `retention.ts` | AI 리서치 보고서는 최근 200개와, 최근 30일은 하루 1개씩 남기고 정리합니다. 전부 지우는 일은 없습니다. `engine.log`는 5MB씩 3개까지 보관합니다. |
| **비용 상한** | 토큰 상한 아이디어 | TradingAgents 분석 1회의 토큰 상한(`TA_MAX_TOKENS`)과 하루 분석 횟수 상한(`TA_MAX_RUNS_PER_DAY`)을 둡니다. |

가져오지 않은 것:
- Electron 데스크톱 앱, 터미널 에이전트 실행기, Slack·음성 연동: 데스크톱용이라 서버 엔진과 맞지 않습니다.
- 픽셀 타일셋과 캐릭터 그림: 타일셋은 LimeZu의 별도 라이선스라 재배포하지 않습니다. 캐릭터는 실제 TV 프로그램 인물을 본뜬 것이라 쓰지 않습니다. 대시보드 직원은 원래 우리 그림 그대로입니다.

## 1. 토스증권 준비

1. 토스증권 WTS(웹)에서 **설정 > Open API** 메뉴로 들어가 client_id와 client_secret을 발급받습니다.
2. 같은 메뉴의 **허용 IP 관리**에 엔진을 돌릴 서버의 공인 IP를 등록합니다. 등록하지 않으면 403 오류가 납니다.
   - 그래서 **고정 IP가 있는 서버**가 필요합니다. 집 PC는 IP가 바뀔 수 있어 권장하지 않습니다.

## 2. 서버에 설치

> **가장 쉬운 방법: [deploy/LIGHTSAIL.md](deploy/LIGHTSAIL.md)** (AWS Lightsail, 전부 브라우저에서 끝남)
>
> **Oracle Cloud 무료 서버라면 [deploy/ORACLE.md](deploy/ORACLE.md)를 따르세요.** 서버를 만들 때 cloud-init을 붙여넣고, 서버에서 `sudo pixel-setup`을 한 번 실행하면 끝납니다.

### 직접 설치 (예: Oracle Cloud 무료 VM, AWS Lightsail 등 Ubuntu)

Python 3.9 이상만 있으면 되고, 추가 패키지는 필요 없습니다.

```bash
git clone <이 폴더를 올린 저장소> pixel-trading-engine   # 또는 scp 로 복사
cd pixel-trading-engine
cp .env.example .env && nano .env        # 키, 모드, 자본 입력
python3 -m engine                        # 먼저 앞에서 실행해 로그 확인 (Ctrl+C 로 종료)
```

### 꺼지지 않게 상시 실행 (systemd)

```bash
sudo cp deploy/pixel-trading.service /etc/systemd/system/
sudo sed -i "s|/home/ubuntu|$HOME|g; s|User=ubuntu|User=$USER|" /etc/systemd/system/pixel-trading.service
sudo systemctl daemon-reload
sudo systemctl enable --now pixel-trading   # 서버가 재부팅돼도 자동 시작
journalctl -u pixel-trading -f              # 실시간 로그
```

## 3. 폰에서 대시보드 보기

**안전한 방법 (권장)**: 대시보드는 서버 안에서만 열어 두고 SSH 터널로 접속합니다.
```bash
ssh -L 8787:127.0.0.1:8787 ubuntu@서버IP     # 그다음 브라우저에서 http://localhost:8787
```

**폰 브라우저로 바로 접속하는 방법**: `.env`에 아래처럼 설정하고, 서버 방화벽에서 8787 포트를 엽니다.
```
DASHBOARD_HOST=0.0.0.0
DASHBOARD_TOKEN=아무도 못 맞힐 긴 문자열 (16자 이상)
```
이제 폰에서 `http://서버IP:8787/?token=토큰` 으로 한 번 엽니다. 토큰은 폰에 저장됩니다.
이 방식은 HTTPS가 아니어서 토큰이 암호화되지 않습니다. 오래 쓸 거면 Caddy 같은 리버스 프록시로 HTTPS를 붙이세요.

대시보드에서 할 수 있는 것:
- 사무실 직원들의 진행 상황과 로그를 볼 수 있습니다.
- 오늘 주문 횟수와 손익, 보유 포지션, 주문 기록을 볼 수 있습니다.
- **긴급정지** 버튼으로 신규 매수를 바로 멈추고, 다시 누르면 해제됩니다.

## 파일 구조

```
engine/
  config.py      설정 (.env)
  toss.py        토스증권 Open API 클라이언트 (공식 OpenAPI 명세 v1.2.32 기준)
  broker.py      demo / dry / live 브로커 (조건주문 보호 포함)
  orders.py      주문 실행, 손절·익절, 재시작 복구
  ticks.py       호가 단위 맞춤
  core.py        사무실 파이프라인 + 안전장치 + 상태 저장
  research.py    AI 리서치 데스크 (TradingAgents 호출)
  breaker.py     서킷 브레이커 (Munder Difflin 이식)
  redact.py      비밀값 가리기 (Munder Difflin 이식)
  retention.py   보관 정리 (Munder Difflin 이식)
vendor/TradingAgents/  Tauric Research TradingAgents v1.0.3 소스 (Apache-2.0, LICENSE 포함)
scripts/setup_tradingagents.sh  위 소스 빌드
  dashboard.py   대시보드 웹서버
  dashboard.html 픽셀 대시보드
tests/           자동 테스트 + 토스 모의 서버 (python3 -m unittest discover -s tests)
data/            state.json(포지션, 오늘 한도), engine.log  ← 자동 생성
```

## 알려진 한계

- 손절은 지정가 조건주문입니다. 손절 주문가보다 더 빠르게 급락(갭 하락 등)하면 체결되지 않을 수 있습니다. 그때는 엔진이 켜져 있으면 시장가로 다시 팝니다.
- 엔진 예비 감시는 REST 폴링(기본 15초)입니다.
- 1억 원 이상 주문은 막혀 있습니다(`confirmHighValueOrder`를 보내지 않음). 의도한 동작입니다.
- 미국 주식은 정규장만 매매합니다. 프리장·애프터장·데이마켓은 매매하지 않습니다.
- 엔진은 한 프로세스만 돌리세요. 토스 토큰은 client당 1개만 유효해서, 두 개를 띄우면 서로의 토큰을 무효화합니다.
