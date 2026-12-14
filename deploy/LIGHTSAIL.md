# AWS Lightsail로 서버 열기 (가장 쉬운 방법)

전부 **브라우저 안에서** 끝납니다. 터미널도 SSH 키 파일도 필요 없습니다. 10~15분 걸립니다.

## 준비물
- AWS 계정 (https://aws.amazon.com/ko → 가입, 카드 등록)
- 토스증권 Open API client_id, client_secret
- GitHub 읽기 전용 토큰
  - GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token
  - Repository access: *Only select repositories* → **Pixel-trading**
  - Permissions → Repository permissions → **Contents: Read-only**
- (AI 리서치를 쓰면) Anthropic 등 AI API 키

## 1. 서버 만들기
1. https://lightsail.aws.amazon.com 접속 → **인스턴스 생성 (Create instance)**
2. 위치: **서울 (ap-northeast-2)**
3. 플랫폼 **Linux/Unix** → 블루프린트 **운영 체제(OS) 전용 → Ubuntu 22.04 LTS** (또는 24.04)
4. **시작 스크립트 추가 (Add launch script)** 를 누르고, 저장소의 `deploy/lightsail-launch.sh` 내용을 **전부** 복사해 붙여넣습니다.
   (GitHub에서 파일을 열고 *Raw* 를 누르면 복사하기 쉽습니다. 비밀값은 들어 있지 않습니다)
5. 요금제: 메모리 **2GB** 이상을 권장합니다. AI 리서치를 끄면 1GB도 됩니다.
6. 이름: `pixel-trading` → **인스턴스 생성**

## 2. 고정 IP 붙이기 (토스 등록용, 무료)
1. Lightsail 첫 화면 → **네트워킹 (Networking)** 탭 → **고정 IP 생성 (Create static IP)**
2. 위치 서울, 연결할 인스턴스 `pixel-trading` 선택 → 생성
   (인스턴스에 연결해 두면 무료입니다. 연결하지 않고 두면 요금이 나갑니다)

## 3. 폰에서 대시보드를 보려면 포트 열기
인스턴스 `pixel-trading` → **네트워킹** 탭 → IPv4 방화벽 → **규칙 추가**
- 애플리케이션: *사용자 지정*, 프로토콜: **TCP**, 포트: **8787** → 생성

## 4. 설치기 실행 (브라우저 터미널)
1. 인스턴스 `pixel-trading` 카드의 **터미널 아이콘 (SSH를 사용하여 연결)** 을 누릅니다. 브라우저에 검은 창이 열립니다.
2. 아래를 입력하고 엔터를 누릅니다.
   ```
   sudo pixel-setup
   ```
   `command not found` 가 나오면 아직 시작 스크립트가 도는 중입니다. 2~3분 뒤 다시 시도하세요.
3. 물어보는 값을 입력합니다. 키는 입력해도 화면에 보이지 않는 게 정상입니다.
   - GitHub 저장소: 엔터 (`swryu06/Pixel-trading` 기본값)
   - GitHub 토큰, 토스 client_id / secret
   - 실행 모드: 엔터 (**dry** = 실제 시세 + 가상 주문)
   - 자본, AI 리서치 여부와 키
   - 폰 대시보드: 엔터 (y)
   - 텔레그램 알림: 엔터 (y) → 아래 순서를 따릅니다
     1. 폰 텔레그램에서 **@BotFather** 를 찾아 `/newbot` 을 보냅니다.
     2. 봇 이름을 정하고, 아이디(끝이 `bot`, 예: `my_pixel_bot`)를 정합니다.
     3. BotFather가 준 **토큰**을 복사해 터미널에 붙여 넣습니다. 화면에는 보이지 않습니다.
     4. 방금 만든 봇과의 대화창을 열고 아무 말이나 보냅니다. "연결 완료" 메시지가 오면 끝입니다.
4. 끝나면 **서버 IP**와 **대시보드 주소**가 나옵니다.

## 5. 마무리
1. 나온 IP를 **토스증권 WTS → 설정 → Open API → 허용 IP 관리**에 등록합니다.
2. 나온 대시보드 주소(`http://IP:8787/?token=...`)를 폰에서 열고 즐겨찾기 합니다.
   - 이 주소의 토큰이 대시보드 비밀번호입니다. 남에게 보여주지 마세요.
   - 주소가 `http`라서 통신이 암호화되지 않습니다. 공용 와이파이에서는 열지 마세요.
3. 텔레그램 봇에게 `/status` 를 보내 보세요. 지금 상태가 답으로 옵니다. 명령 목록은 `/help` 입니다.
4. 몇 주 dry로 지켜보고 대시보드 '성적' 탭의 **실거래 준비도**를 확인한 뒤 실제 주문을 켜려면, 브라우저 터미널에서 아래를 실행합니다.
   ```
   nano ~/pixel-trading-engine/.env      # MODE=live, LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY
   sudo systemctl restart pixel-trading
   ```

## 자주 쓰는 명령 (브라우저 터미널)
```
journalctl -u pixel-trading -f          # 실시간 로그 (Ctrl+C 로 나가기)
sudo systemctl restart pixel-trading    # 재시작
sudo systemctl stop pixel-trading       # 완전히 멈추기
```
