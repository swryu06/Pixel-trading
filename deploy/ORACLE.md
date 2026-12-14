# Oracle Cloud 무료 서버에 올리기

전체 15~20분 걸립니다. 직접 하실 일은 **A. 서버 만들기**와 **B. 설치기 한 번 실행**, 두 가지입니다.

## 준비물
- Oracle Cloud 계정 (https://signup.cloud.oracle.com, 카드 인증은 하지만 Always Free 자원은 요금이 나가지 않습니다)
  - 홈 리전은 **South Korea Central (Seoul)** 또는 Chuncheon을 고르세요. 나중에 바꿀 수 없습니다.
- 코드를 올린 GitHub 비공개 저장소와, 그 저장소만 읽을 수 있는 토큰
  - GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate
  - Repository access: *Only select repositories* → 이 저장소 / Permissions: **Contents: Read-only**
- 토스증권 Open API client_id, client_secret
- (AI 리서치를 쓰면) Anthropic 등 AI API 키

## A. 서버 만들기 (Oracle 콘솔)

1. **Compute → Instances → Create instance**
2. **Image**: Canonical **Ubuntu 22.04** (또는 24.04)
3. **Shape**: *Ampere* → **VM.Standard.A1.Flex**, OCPU 1 / 메모리 6GB면 충분합니다 (Always Free).
   - "Out of capacity" 오류가 나면 잠시 뒤에 다시 시도하거나 AD(가용 도메인)를 바꿔 보세요.
4. **Networking**: 기본 VCN, **Assign a public IPv4 address** 체크
5. **Add SSH keys**: *Generate a key pair for me* → **개인 키 저장**을 꼭 누르세요.
6. **Show advanced options → Management → Initialization script** → *Paste cloud-init script*
   → `deploy/oracle-cloud-init.yaml` 내용을 전부 붙여넣습니다. (비밀값은 들어 있지 않습니다)
7. **Create**. 2~3분 뒤 상태가 *Running*이 됩니다. 이후 몇 분 더 자동 설치가 진행됩니다.

### IP를 고정하기 (중요)
토스는 등록된 IP에서 온 요청만 받습니다. 그래서 서버 IP가 바뀌지 않게 해야 합니다.
- 인스턴스 → *Attached VNICs* → VNIC → *IPv4 Addresses* → 공인 IP 편집
- *Reserved public IP* → 새로 만들어 연결합니다. 1개까지 무료입니다.

## B. 설치기 실행

PC 터미널(또는 Oracle 콘솔 우측 상단의 **Cloud Shell**)에서 서버에 접속합니다.

```bash
chmod 600 ~/Downloads/ssh-key-*.key
ssh -i ~/Downloads/ssh-key-*.key ubuntu@서버IP
```

접속되면 아래 명령 한 줄을 입력하고, 물어보는 값을 입력합니다. 키는 화면에 보이지 않습니다.

```bash
sudo pixel-setup
```

`command not found`가 나오면 아직 자동 설치 중인 것입니다. 1~2분 뒤 다시 시도하세요.

설치기가 하는 일:
1. 코드 내려받기: 토큰은 디스크에 남기지 않습니다.
2. `.env` 작성: 비밀값만 담고, 서버 사용자만 읽을 수 있게 합니다. 처음에는 **dry**(가상 주문)로만 켤 수 있습니다.
3. TradingAgents 빌드
4. 상시 실행 등록: 서버가 재부팅돼도 자동으로 시작합니다.
5. 서버 IP와 대시보드 주소 안내

## C. 마무리
1. 설치기가 알려준 **서버 IP를 토스증권 WTS → 설정 → Open API → 허용 IP 관리**에 등록합니다.
2. 대시보드를 엽니다.
   ```bash
   ssh -i ~/Downloads/ssh-key-*.key -L 8787:127.0.0.1:8787 ubuntu@서버IP
   ```
   그다음 브라우저에서 설치기가 알려준 `http://localhost:8787/?token=...` 주소를 엽니다.
3. 며칠 dry로 지켜본 뒤 실제 주문을 켜려면 아래 명령을 실행합니다.
   ```bash
   nano ~/pixel-trading-engine/.env   # MODE=live, LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY
   sudo systemctl restart pixel-trading
   ```

## 코드 업데이트
```bash
cd ~/pixel-trading-engine
git pull https://x-access-token:토큰@github.com/swryu06/Pixel-trading.git
sudo systemctl restart pixel-trading
```
