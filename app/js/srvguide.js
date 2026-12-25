// 📱 v228 서버 설치 안내 (srv-guide.html) · 아이폰 한 장 · 단계마다 그림 · 📋 복사 · ✅ 했어요 (localStorage · 비밀 없음) · 이럴 땐
//  설치 명령은 여기 SRV_INSTALL_CMD 하나만 씀 (relay/srv-install.sh 머리글 · server/README.md 와 같은지 tests/app/srvguide.test.mjs 가 확인)
//  전달 서버 비밀번호·빗썸 키는 이 페이지에 절대 안 나옴 (설치 명령에도 안 들어감 · 키는 서버의 sudo pt-keys 안 보이는 칸에만)
export const SRV_SRC = 'https://swryu06.github.io/Pixel-trading';
export const SRV_INSTALL_CMD = `curl -fsSL ${SRV_SRC}/relay/srv-install.sh | sudo bash`;
export const GUIDE_IP = '13.124.119.8'; // ⚙ 서버 고정 IP 가 비었을 때만 보임
export const DONE_KEY = 'pt.srvGuide';
export const GUIDE_URL = 'srv-guide.html';

// ── 그림: 12×10 점 그림 (글자 하나 = 점 하나 · '.' = 빈칸) → 가벼운 SVG
const PAL = { k: '#2a231e', w: '#fffdf9', b: '#cfe3f7', g: '#1a7f45', l: '#8fd19e', r: '#d9363e', o: '#a0522d', y: '#f2c14e', s: '#ddd1c2', d: '#5d544c', p: '#f4e6db' };
const ART = {
  ready: ['............', '...kkkkkk...', '...kwwwwk...', '...kwbbwk...', '...kwbbwk.y.', '...kwwwwk.yy', '...kwwwwk.y.', '...kwwkwk...', '...kkkkkk...', '............'],
  snap: ['............', '...kkk......', '.kkkkkkkkkk.', '.kssskkkssk.', '.kssk.bkssk.', '.ksskbbkssk.', '.ksssskssssk', '.kssssssssk.', '.kkkkkkkkkk.', '............'],
  ssh: ['kkkkkkkkkkkk', 'kddddddddddk', 'kdlddddddddk', 'kddldddddddk', 'kdlddllldddk', 'kddddddddddk', 'kddddddddddk', 'kkkkkkkkkkkk', '....kkkk....', '..kkkkkkkk..'],
  install: ['.....gg.....', '.....gg.....', '.....gg.....', '...gggggg...', '....gggg....', '.....gg.....', '.o........o.', '.o........o.', '.oooooooooo.', '............'],
  keys: ['............', '.yyyy.......', 'yy..yy......', 'y....yyyyyyy', 'yy..yy..y.y.', '.yyyy...y.y.', '............', '.kk.kk.kk.kk', '.kk.kk.kk.kk', '............'],
  ip: ['....gggg....', '...gwwwwg...', '..gwwggwwg..', '..gwgwwgwg..', '..gwwwwwwg..', '..gwwggwwg..', '...gwwwwg...', '....gwwg....', '.....gg.....', '............'],
  check: ['.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwglwwwwwk.', '.kwwwkkkkwk.', '.kwglwwwwwk.', '.kwwwkkkkwk.', '.kwglwwwwwk.', '.kwwwkkkkwk.', '.kkkkkkkkkk.', '............'],
  cloud: ['............', '....bbbb....', '..bbwwwwbb..', '.bwwwwwwwwb.', '.bbbbbbbbbb.', '............', '..kkkkkkkk..', '.kgggglllwk.', '..kkkkkkkk..', '............'],
  done: ['.....yy.....', '.....yy.....', '....yyyy....', 'yyyyyyyyyyyy', '.yyyyyyyyyy.', '..yyyyyyyy..', '..yyy..yyy..', '.yy......yy.', '.y........y.', '............'],
  trash: ['....kkkk....', '.kkkkkkkkkk.', '............', '..kkkkkkkk..', '..ksksksks..', '..ksksksks..', '..ksksksks..', '..ksksksks..', '..kkkkkkkk..', '............'],
  sos: ['....rrrr....', '..rrrrrrrr..', '.rrwwrrwwrr.', '.rrwrrrrwrr.', '.rrwwrrwwrr.', '.rrrrwwrrrr.', '..rrrrrrrr..', '....rrrr....', '............', '............'],
};
export function pixelSvg(name, size = 72) {
  const g = ART[name] || ART.ready;
  let rects = '';
  g.forEach((row, y) => [...row].forEach((c, x) => { if (PAL[c]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAL[c]}"/>`; }));
  return `<svg class="g-art" viewBox="0 0 12 10" width="${size}" height="${Math.round(size * 10 / 12)}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

// ── 단계 (글은 짧고 쉽게) · cmds 는 📋 복사 단추 · help 는 '이럴 땐'
//  ip: ⚙ 서버 고정 IP (없으면 GUIDE_IP)
export function guideSteps(ip = GUIDE_IP) {
  const IP = String(ip || GUIDE_IP).replace(/[^0-9.]/g, '') || GUIDE_IP;
  return [
    { id: 's0', n: 0, art: 'ready', title: '준비', body: [
      '아이폰 하나면 돼요. LTE 도 괜찮아요.',
      '전부 20~30분쯤 걸려요. 설치 기다리는 시간이 대부분이에요.',
      '폰을 충전기에 꽂고 시작하면 좋아요.',
      '새 서버(4GB)는 앱 ⚙ → AWS 전달 서버 → <b>설치 스크립트 복사</b> 로 만든 서버여야 해요 (라이트세일 "시작 스크립트" 에 붙여 넣어 만든 서버).',
      '새 서버 → <b>네트워킹</b> → IPv4 방화벽에 <b>HTTPS (443)</b> 를 미리 추가해 두세요 (없으면 폰 주문이 안 가요).',
      '옛 서버 <b>Ubuntu-1</b> 은 마지막 단계까지 지우지 마세요.',
      '이 안내는 순서대로만 하면 돼요. 끝낸 단계는 ✅ 를 눌러 두세요.',
    ], help: [
      ['중간에 멈춰도 되나요?', '네. ✅ 표시는 이 폰에 남아요. 다시 열면 이어서 하세요.'],
      ['새 서버를 그냥 만들었어요 (시작 스크립트 없이)', '그 서버에는 전달 서버가 없어요. 고정 IP 는 옮기지 마세요. 앱 ⚙ → AWS 전달 서버 → 설치 스크립트 복사 → 라이트세일에서 새 서버(4GB)를 만들 때 "시작 스크립트" 칸에 붙여 넣어 다시 만드세요. 잘못 만든 서버는 지워도 돼요.'],
    ] },
    { id: 's1', n: 1, art: 'snap', title: '라이트세일 스냅샷 먼저', body: [
      '혹시 잘못돼도 되돌릴 수 있게 지금 잘 돌던 옛 서버를 사진 찍어 둬요.',
      '라이트세일 앱이나 웹 → 옛 서버 <b>Ubuntu-1</b> 누르기 → <b>스냅샷</b> 탭 → <b>스냅샷 생성</b> → 이름은 그대로 → <b>생성</b>.',
      '"생성 중" 이어도 다음 단계로 가도 돼요.',
      '스냅샷에는 키가 있을 수 있어요. 남에게 주지 마세요.',
    ], help: [
      ['스냅샷 탭이 안 보여요', '서버 이름을 먼저 눌러 서버 화면으로 들어가세요. 위쪽 탭을 옆으로 밀면 있어요.'],
      ['돈이 드나요?', '조금 들어요 (한 달 몇백 원~). 다 끝나고 새 서버가 잘 되면 지워도 돼요.'],
      ['왜 새 서버가 아니라 Ubuntu-1 이에요?', '새 서버는 아직 빈 서버예요. 되돌릴 가치가 있는 건 지금 돌던 Ubuntu-1 이에요. 새 서버는 10단계에서 자동 스냅샷을 켜요.'],
    ] },
    { id: 's2', n: 2, art: 'ip', title: `고정 IP ${IP} 를 새 서버로`, body: [
      '<b>옮기기 전에 먼저 검사:</b> 새 서버 SSH 를 열어요. 라이트세일 → 새 서버 → <b>터미널 모양 단추</b> (SSH 를 사용하여 연결).',
      '까만 화면에 <code>ubuntu@...:~$</code> 가 보이면 → 아래 📋 복사 → 까만 화면을 한 번 누르고 → 길게 누르기 → <b>붙여넣기</b> → Enter.',
      '<b>active</b> 가 나오면 다음 검사. 다른 글이 나오면 아직 <b>옮기지 마세요</b>.',
      '새 서버를 만든 지 <b>10분이 안 됐으면</b> 설치 중일 수 있어요. <b>5분 기다렸다 다시 붙여 넣기</b>.',
      '10분이 넘었는데도 active 가 아니면 그때 새 서버를 다시 만들어요 (0단계 이럴 땐).',
      '새 서버 → <b>네트워킹</b> → IPv4 방화벽에 <b>HTTPS (443)</b> 가 있어야 옮겨요. 없으면 <b>+ 규칙 추가 → HTTPS → 생성</b> 먼저.',
      '둘 다 되면 옮기기:',
      `라이트세일 → <b>네트워킹</b> → 고정 IP <b>${IP}</b> 누르기.`,
      '붙어 있는 서버가 <b>Ubuntu-1</b> 이면 → <b>분리</b> → <b>연결</b> → 새 서버(4GB) 고르기.',
      '이미 새 서버에 붙어 있으면 그대로 두세요.',
      '옮기는 1~3분 동안 폰 주문이 막힐 수 있어요. 보유가 없거나 적을 때 하세요.',
      '<b>이걸 먼저 끝내야</b> 다음 단계가 맞게 돼요.',
    ], cmds: ['systemctl is-active pt-relay'], help: [
      ['폰 주문이 3분 넘게 막혀요', '고정 IP 를 Ubuntu-1 로 바로 되돌리세요: 라이트세일 → 네트워킹 → 고정 IP → 분리 → 연결 → Ubuntu-1. 폰이 다시 매매해요. 새 서버는 고친 뒤 나중에 다시 옮기세요.'],
      ['옮긴 뒤에 폰 주문이 전부 시간 초과예요', '새 서버 방화벽에 HTTPS (443) 가 없을 수 있어요. 새 서버 → 네트워킹 → IPv4 방화벽 → + 규칙 추가 → HTTPS → 생성. 바로 안 되면 고정 IP 를 Ubuntu-1 로 되돌리세요.'],
      ['active 가 아니에요 (inactive · activating · failed · 없음)', '고정 IP 는 아직 옮기지 마세요. 새 서버를 만든 지 10분이 안 됐으면 설치 중일 수 있어요. 5분 기다렸다 같은 명령을 다시 붙여 넣으세요. 아래 명령으로 설치가 도는지 볼 수 있어요 (글이 계속 바뀌면 설치 중). 만든 지 10분이 넘었는데도 active 가 아니면 그때 0단계 이럴 땐대로 새 서버를 다시 만드세요.', 'sudo tail -n 5 /var/log/cloud-init-output.log'],
      ['SSH 가 처음이에요 · 붙여 넣기가 안 돼요', '까만 화면 아래쪽을 한 번 눌러 커서를 깜빡이게 한 뒤 길게 누르기 → 붙여넣기. 화면이 안 열리면 1분 기다렸다 다시 눌러요. 3단계 이럴 땐도 보세요.'],
      ['옮기면 폰은요?', '폰 앱은 그대로 돌아요. 새 서버가 IP 를 받는 1~3분만 주문이 막힐 수 있어요.'],
      ['Ubuntu-1 에서 서버 매매(☁️ v226)를 쓰고 있었어요', '먼저 앱의 서버 카드에서 보유를 팔고 서버 근무를 끈 뒤 옮기세요.'],
      ['연결할 서버 목록에 새 서버가 없어요', '새 서버가 "실행 중" 이 될 때까지 기다렸다 다시 보세요.'],
      ['고정 IP 숫자가 달라요', '폰 ⚙ 서버 고정 IP 칸과 같은 숫자를 옮기세요. 모르겠으면 여기서 멈추고 물어봐 주세요.'],
    ] },
    { id: 's3', n: 3, art: 'ssh', title: '브라우저 SSH 열기', body: [
      '라이트세일 → 새 서버 → <b>터미널 모양 단추</b> (SSH 를 사용하여 연결).',
      '까만 화면이 열리고 <code>ubuntu@...:~$</code> 가 보이면 성공이에요.',
      '붙여 넣기: 까만 화면을 한 번 누르고 → 길게 누르기 → <b>붙여넣기</b>.',
    ], help: [
      ['까만 화면이 안 열려요', '1분 기다렸다 다시 눌러요. 새 탭이 막혔으면 사파리 설정에서 팝업 차단을 잠깐 끄세요.'],
      ['붙여 넣기가 안 돼요', '화면 아래쪽을 한 번 눌러 커서를 깜빡이게 한 뒤 길게 누르세요. 그래도 안 되면 위 메뉴의 클립보드 칸에 붙여 넣고 보내기.'],
      ['연결이 끊겼어요', '터미널 단추를 다시 누르면 돼요. 서버는 그대로예요.'],
    ] },
    { id: 's4', n: 4, art: 'install', title: '서버 설치 명령', body: [
      '아래 한 줄을 📋 복사 → SSH 화면에 붙여 넣기 → <b>Enter</b>.',
      '몇 분 걸려요. 마지막에 <b>✅</b> 가 나오면 끝이에요.',
      `끝 화면의 <b>서버 IP: ${IP}</b> 인지 꼭 보세요. 다르면 2단계부터.`,
      '이 명령에는 비밀번호나 키가 없어요. 안심하고 붙여 넣으세요.',
    ], cmds: [SRV_INSTALL_CMD], help: [
      ['SSH 가 끊겼어요', '설치는 서버에서 계속돼요. SSH 를 다시 열고 아래 명령으로 결과를 보세요.', 'sudo tail -n 40 /var/log/pt-srv-install.log'],
      ['"이미 설치가 돌고 있어요"', '정상이에요. 앞의 설치가 아직 도는 중이에요. 몇 분 뒤 위 결과 보기 명령으로 확인하세요.'],
      [`"⚠ 서버 IP 가 바뀌었어요 (${IP})" 가 나와요`, `2단계에서 고정 IP 를 옮겨서 그래요. 괄호 안 숫자가 ${IP} 이면 정상이에요. 빗썸·폰 설정은 그대로 두세요.`],
      [`끝 화면의 서버 IP 가 ${IP} 가 아니에요`, '고정 IP 가 아직 새 서버에 없어요. 2단계를 하고 2~3분 뒤 같은 명령을 다시 붙여 넣으세요 (여러 번 돌려도 안전).'],
      ['"전달 서버(pt-relay)가 없습니다"', '먼저 고정 IP 를 Ubuntu-1 로 바로 되돌리세요: 라이트세일 → 네트워킹 → 고정 IP → 분리 → 연결 → Ubuntu-1. (폰 주문이 안 막히게) 이 서버는 설치 스크립트 없이 만들어졌어요. 앱 ⚙ → AWS 전달 서버 → 설치 스크립트 복사 → 라이트세일에서 새 서버(4GB)를 만들 때 "시작 스크립트" 에 붙여 넣어 다시 만들고, 1단계부터 다시 하세요.'],
      ['"서버 모드가 켜져 있어요" 로 멈춤 (업데이트)', '폰에서 "새 매수 멈춤" → 서버 보유가 0 이 될 때까지 기다림 → ⚙ ☁️ 서버 모드 끄기 (0 개라 팔 것 없이 바로 꺼짐) → 같은 명령을 다시 붙여 넣기. 보유가 있을 때 끄면 전부 시장가로 팔려요.'],
      ['"버전이 … 아니에요" 나 "10분 뒤 다시" 로 멈춤', '앱이 막 새로 올라왔을 때 그래요. 10분 뒤 같은 명령을 다시 붙여 넣으세요 (여러 번 돌려도 안전).'],
      ['"메모리가 너무 작아요" 로 멈춤', '4GB 서버면 안 나와요. 다시 돌려도 안 풀려요. 서버 크기를 보고 여기서 멈추고 물어봐 주세요.'],
    ] },
    { id: 's5', n: 5, art: 'keys', title: '빗썸 키 넣기 (sudo pt-keys)', body: [
      '아래 명령을 복사 → 붙여 넣기 → Enter. 하나씩 물어봐요.',
      '<b>입력해도 화면에 아무것도 안 보여요. 정상이에요.</b> 붙여 넣고 Enter 만 누르세요.',
      '1 빗썸 Access Key · 2 빗썸 Secret Key · 3 <b>Claude API 키</b> (폰 앱에 쓰던 키 · <b>서버가 회의하고 새로 사려면 꼭</b>).',
      '4·5 텔레그램 (토큰 · 채팅 ID) 만 없으면 Enter 로 건너뛰어요. 없으면 폰이 꺼진 동안 알림이 안 와요.',
      '<b>키는 어디서?</b> 처음 받을 때 저장해 둔 값을 쓰세요. 폰 ⚙ 칸에서는 복사가 안 돼요.',
      '저장해 둔 게 없으면 <b>새로 발급</b>: 빗썸 → API 관리 → 새 키 (자산조회·주문조회·주문하기만 · 출금 끄기 · 허용 IP ' + IP + ') → 빗썸 화면에서 바로 복사해 이 칸에 붙여 넣기. 끝나면 폰 ⚙ 에도 새 키 넣기.',
      '⚠ 키는 <b>여기 SSH 칸에만</b> 넣어요. 채팅·메모·카톡에는 절대 붙여 넣지 마세요.',
      '빗썸 키는 <b>자산조회 · 주문조회 · 주문하기</b> 만 켜고 <b>출금은 꺼야</b> 해요.',
    ], cmds: ['sudo pt-keys'], help: [
      ['"허용 IP" 문제라고 나와요', `키는 저장됐어요. 서버 IP 부터 보세요 (아래 명령). ${IP} 가 아니면 2단계 (옮긴 지 2분 안 됐으면 2분 기다리기). 맞으면 6단계 허용 IP 확인. 다른 숫자를 빗썸에 넣지 마세요.`, 'cat /var/lib/pt-relay/ip'],
      ['키가 틀렸다고 나와요', '저장 안 됐어요. 빗썸 Secret Key 는 발급할 때 한 번만 보여요. 저장해 둔 값이 없으면 빗썸 → API 관리에서 새 키를 발급하고 (출금 끄기 · 허용 IP ' + IP + ') 빗썸 화면에서 바로 복사해 sudo pt-keys 를 다시 하세요. 폰 ⚙ 에도 새 키를 넣으세요.'],
      ['Claude 키가 없어요 · 복사가 안 돼요', 'console.anthropic.com → API Keys → 새 키 만들기 → 바로 복사해 3 에 붙여 넣기. 폰 ⚙ 에도 같은 키 넣기. 키는 채팅·메모에 붙여 넣지 마세요.'],
      ['잘못 눌렀어요', 'Ctrl-C 로 그만두면 아무것도 저장 안 돼요. 다시 하면 돼요.'],
    ] },
    { id: 's6', n: 6, art: 'ip', title: `빗썸 API 허용 IP = ${IP}`, body: [
      '<b>서버 설치가 끝난 뒤에</b> 해요.',
      `빗썸 앱·웹 → 마이페이지 → <b>API 관리</b> → 내 키 → <b>허용 IP</b> 에 <b>${IP}</b> 넣고 저장.`,
      '권한은 자산조회 · 주문조회 · 주문하기만. <b>출금은 끄기.</b>',
    ], cmds: [IP], help: [
      ['IP 가 맞는지 모르겠어요', `라이트세일 → 네트워킹 → 고정 IP 에 보이는 숫자예요. 폰 ⚙ 서버 고정 IP 칸과 같아야 해요.`],
      ['빗썸이 인증을 또 해요', '빗썸 보안 인증이에요. 문자·OTP 로 끝내면 돼요.'],
    ] },
    { id: 's7', n: 7, art: 'check', title: '서버 스스로 검사 (sudo pt-check)', body: [
      '아래 명령을 복사 → 붙여 넣기 → Enter.',
      '나오는 줄이 <b>전부 ✅</b> 이면 좋아요.',
      '❌ 가 있으면 그 줄에 적힌 대로 하고 다시 검사하세요.',
    ], cmds: ['sudo pt-check'], help: [
      ['❌ 가 있으면 먼저', `서버 IP 가 ${IP} 인지 보세요 (아래 명령). 다르면 2단계 고정 IP 옮기기부터.`, 'cat /var/lib/pt-relay/ip'],
      ['"command not found"', '대신 아래 명령으로 보세요 (상태 보기). 그래도 command not found 면 4단계 설치가 안 끝난 거예요.', 'sudo pt-srv-status'],
      ['빗썸 쪽이 ❌', `서버 IP 가 ${IP} 로 맞으면 6단계 허용 IP 를 다시 보세요. 저장 뒤 1~2분 걸릴 수 있어요.`],
      ['키 쪽이 ❌', '5단계 sudo pt-keys 를 다시 하세요.'],
    ] },
    { id: 's8', n: 8, art: 'cloud', title: '앱에서 ☁️ 서버 모드 켜기', body: [
      '<b>앱을 완전히 닫았다 다시 열기</b> (화면 아래에서 위로 밀어 앱을 닫고 → 다시 열기).',
      '이 앱 ⚙ → AWS 전달 서버 → <b>서버 고정 IP</b> 가 위 IP 인지 확인.',
      '<b>☁️ 서버 모드 켜기</b> → 확인. 기록을 옮기는 동안 (몇 초~1분) 앱을 켜 두세요.',
      '폰의 보유·기록이 서버로 가요. 키는 안 보내요.',
    ], help: [
      ['☁️ 서버 모드 켜기 단추가 안 보여요', `앱을 완전히 닫았다 다시 여세요. 그래도 없으면 ⚙ 서버 고정 IP 가 ${IP} 인지, 4단계 설치가 ✅ 로 끝났는지 보세요.`],
      ['"서버에 빗썸 키가 없어요"', '5단계 sudo pt-keys 를 하세요.'],
      ['"서버가 준비 안 됐어요"', '4단계 설치가 끝났는지 보고, 7단계 검사를 해 보세요.'],
      ['"주문 중이라 잠시 뒤 다시"', '사고파는 중이에요. 1분 뒤 다시 누르세요.'],
    ] },
    { id: 's9', n: 9, art: 'done', title: '확인 (이러면 성공)', body: [
      '앱 위쪽에 <b>☁️ 서버</b> 카드가 보여요.',
      '불빛이 <b>🟢 서버 매매 중</b> 이어야 해요.',
      '🟡 서버 근무 꺼짐이면 서버 카드에서 <b>근무 켜기</b>.',
      '⚙ 에 "☁️ 서버 모드 켜짐 · 서버가 매매해요" 가 보여요.',
      '🟢 이면 이제 폰을 꺼도 서버가 24시간 매매해요. 텔레그램 알림도 서버가 보내요.',
      '서버 대화에 <b>"Claude 키를 넣어 주세요"</b> 가 보이면 성공이 아니에요 (아래 이럴 땐).',
    ], help: [
      ['🔴 연결 끊김', 'LTE 가 약하면 잠깐 그럴 수 있어요. 1분 넘게 계속되면 SSH 에서 sudo pt-check.'],
      ['"설정에서 Claude 키를 넣어 주세요" 가 보여요', '🟢 이어도 서버가 새로 사지 못해요. SSH 에서 sudo pt-keys → 1·2 는 Enter (그대로 둠) → 3 에 Claude 키 → 4·5 Enter. 5단계를 보세요.', 'sudo pt-keys'],
    ] },
    { id: 's10', n: 10, art: 'trash', title: '옛 서버 Ubuntu-1 지우기', body: [
      '다시 확인: 라이트세일 → <b>네트워킹</b> → 고정 IP <b>' + IP + '</b> 가 <b>새 서버</b>에 붙어 있어야 해요 (2단계).',
      '새 서버로 9단계까지 잘 되는 걸 본 뒤에만 지우세요.',
      '라이트세일 → <b>Ubuntu-1</b> → ⋮ → <b>삭제</b> → 확인.',
      '마지막: 라이트세일 → 새 서버 → <b>스냅샷</b> → <b>자동 스냅샷 켜기</b> (매일 · 시간은 새벽).',
      '스냅샷엔 키가 있어요. 남에게 주지 마세요.',
    ], help: [
      ['고정 IP 가 Ubuntu-1 에 붙어 있어요', '지우지 마세요! 2단계부터 다시 하세요 (고정 IP 옮기기 → 4단계 설치 다시 → 6·7단계).'],
      ['옛 스냅샷은요?', '옛 서버 스냅샷에는 키가 있을 수 있어요. 필요 없으면 같이 지우고, 남에게 주지 마세요.'],
    ] },
  ];
}
export const NOTES = [
  { id: 'off', art: 'cloud', title: '☁️ 서버 모드 끄기 = 전부 매도', body: [
    '서버 모드를 <b>끄면 서버가 보유 코인을 전부 팔아요</b> (시장가 · 되돌릴 수 없어요).',
    '다 판 뒤에 이 폰이 보유 0 으로 다시 매매해요.',
    '서버를 잠깐 다시 켜기만 할 때는 끄지 마세요.',
  ] },
  { id: 'sos', art: 'sos', title: '🆘 는 언제?', body: [
    '서버가 답을 안 하거나 멈췄는데 보유가 남았을 때 앱에 🆘 가 떠요.',
    '🆘 로 이 폰에서 바로 팔 수 있어요. 빗썸 앱에서도 꼭 확인하세요.',
  ] },
];

// ── 화면 (글자 그대로 넣는 것 · 사용자 값은 IP 숫자뿐)
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cmdBox = (c, i) => `<div class="g-cmd"><code id="${i}">${escH(c)}</code><button type="button" class="g-copy" data-copy="${escH(c)}">📋 복사</button></div>`;
export function guideHtml({ ip = GUIDE_IP, done = {} } = {}) {
  const steps = guideSteps(ip);
  const card = s => `<section class="g-step${done[s.id] ? ' is-done' : ''}" id="${s.id}">`
    + `<div class="g-head">${pixelSvg(s.art)}<h2><span class="g-n">${s.n}</span> ${escH(s.title)}</h2></div>`
    + `<ul class="g-body">${s.body.map(t => `<li>${t}</li>`).join('')}</ul>`
    + (s.cmds || []).map((c, i) => cmdBox(c, `${s.id}-c${i}`)).join('')
    + (s.help?.length ? `<details class="g-help"><summary>🤔 이럴 땐</summary><dl>${s.help.map(([q, a, c], i) => `<dt>${escH(q)}</dt><dd>${escH(a)}${c ? cmdBox(c, `${s.id}-h${i}`) : ''}</dd>`).join('')}</dl></details>` : '')
    + `<label class="g-done"><input type="checkbox" data-done="${s.id}"${done[s.id] ? ' checked' : ''}> ✅ 했어요</label></section>`;
  const note = s => `<section class="g-step g-note" id="n-${s.id}"><div class="g-head">${pixelSvg(s.art)}<h2>${escH(s.title)}</h2></div><ul class="g-body">${s.body.map(t => `<li>${t}</li>`).join('')}</ul></section>`;
  const n = steps.filter(s => done[s.id]).length;
  return `<p class="g-prog" id="g-prog">${n}/${steps.length} 끝</p>` + steps.map(card).join('') + NOTES.map(note).join('');
}

// ✅ 저장: {s0:true,...} 만 (비밀 없음)
export function loadDone(ls = globalThis.localStorage) {
  try { const o = JSON.parse(ls?.getItem(DONE_KEY) || '{}'); return o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k, v]) => /^s\d{1,2}$/.test(k) && v === true)) : {}; } catch { return {}; }
}
export function saveDone(o, ls = globalThis.localStorage) {
  try { ls?.setItem(DONE_KEY, JSON.stringify(Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => /^s\d{1,2}$/.test(k) && v === true)))); return true; } catch { return false; }
}
// ⚙ 서버 고정 IP 만 읽음 (다른 칸은 안 읽음)
export function settingsIP(ls = globalThis.localStorage) {
  try { const ip = String(JSON.parse(ls?.getItem('pt.settings') || '{}')?.relayIP || '').trim(); return /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : ''; } catch { return ''; }
}

// 📋 복사: 사파리는 누른 순간에만 · navigator.clipboard 먼저 → 안 되면 숨은 칸 선택 복사
export async function copyCmd(text, { doc = globalThis.document, nav = globalThis.navigator } = {}) {
  try { if (nav?.clipboard?.writeText) { await nav.clipboard.writeText(text); return true; } } catch { /* 아래로 */ }
  try {
    const ta = doc.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    doc.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false; try { ok = doc.execCommand('copy'); } catch { ok = false; }
    ta.remove(); return ok;
  } catch { return false; }
}

// srv-guide.html 이 부름
export function mountGuide({ doc = globalThis.document, ls = globalThis.localStorage, nav = globalThis.navigator } = {}) {
  const root = doc.getElementById('guide'); if (!root) return null;
  const ip = settingsIP(ls) || GUIDE_IP;
  let done = loadDone(ls);
  const draw = () => { root.innerHTML = guideHtml({ ip, done }); };
  draw();
  root.addEventListener('click', async e => {
    const b = e.target?.closest?.('[data-copy]'); if (!b) return;
    const t = b.getAttribute('data-copy');
    const ok = await copyCmd(t, { doc, nav });
    if (!ok) { const code = b.previousElementSibling; try { const r = doc.createRange(); r.selectNodeContents(code); const s = doc.defaultView.getSelection(); s.removeAllRanges(); s.addRange(r); } catch { /* 화면만 */ } }
    b.textContent = ok ? '✓ 복사됨' : '길게 눌러 복사'; b.classList.toggle('ok', ok);
    setTimeout(() => { b.textContent = '📋 복사'; b.classList.remove('ok'); }, 2500);
  });
  root.addEventListener('change', e => {
    const c = e.target?.closest?.('[data-done]'); if (!c) return;
    const id = c.getAttribute('data-done');
    if (c.checked) done[id] = true; else delete done[id];
    saveDone(done, ls);
    c.closest('.g-step')?.classList.toggle('is-done', c.checked);
    const p = doc.getElementById('g-prog'); if (p) p.textContent = `${Object.keys(done).length}/${guideSteps(ip).length} 끝`;
  });
  const back = doc.getElementById('g-back');
  if (back) { const inFrame = (() => { try { return doc.defaultView.top !== doc.defaultView; } catch { return true; } })(); back.classList.toggle('hide', inFrame); }
  return { draw, get done() { return done; } };
}

// 앱 안에서 열기: 겹친 창 + iframe (앱 페이지를 떠나지 않음 → 폰 매매·손절 감시가 안 멈춤)
// 닫을 때 onClose (앱이 전달 서버 버전을 다시 봄 · 설치 뒤 ☁️ 서버 모드 켜기 단추가 바로 보이게)
//  onTouch: 안내 안을 만지면 부름 (iframe 안 터치는 앱에 안 닿음 → 🌙 자동 절전이 안내 보는 중에 켜지지 않게)
//  결재 창·🚨 알람이 뜨면 앱이 closeGuide 로 닫음 (안내가 그 위를 가리지 않게)
export function openGuide(doc = globalThis.document, { onClose, onTouch } = {}) {
  let o = doc.getElementById('srv-guide-ov');
  if (!o) {
    o = doc.createElement('div'); o.id = 'srv-guide-ov';
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '서버 설치 안내');
    o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#f3ece3;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top)';
    o.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:3px solid #ddd1c2"><b>📱 서버 설치 안내</b><button type="button" id="srv-guide-x" style="font-size:18px;padding:6px 14px">✕ 닫기</button></div>'
      + `<iframe src="${GUIDE_URL}" title="서버 설치 안내" style="flex:1;border:0;width:100%;background:#f3ece3"></iframe>`;
    doc.body.appendChild(o);
    o.ptClose = () => { o.remove(); try { onClose?.(); } catch { /* 화면만 */ } };
    o.querySelector('#srv-guide-x').addEventListener('click', () => o.ptClose());
    const fr = o.querySelector('iframe');
    if (fr && onTouch) fr.addEventListener?.('load', () => {
      try { const d = fr.contentDocument; for (const ev of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll']) d?.addEventListener(ev, () => { try { onTouch(); } catch { /* 화면만 */ } }, { capture: true, passive: true }); } catch { /* 다른 출처면 못 붙임 */ }
    });
  }
  return o;
}
// 결재·알람이 뜨면 안내 창 닫기 (✅ 표시는 남음 · 다시 열면 이어서) · 닫았으면 true
export function closeGuide(doc = globalThis.document) {
  const o = doc?.getElementById?.('srv-guide-ov'); if (!o) return false;
  if (o.ptClose) o.ptClose(); else o.remove();
  return true;
}
