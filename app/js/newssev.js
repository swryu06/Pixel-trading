// 🚫 뉴스 악재 세기 (가져오는 것 없음 · newswatch·setups·codelane·chartsig 가 같이 씀)
//  막음(block): 그 코인 자체 큰 사고만 — 해킹·탈취·상폐·거래 유의/경고·입출금 중단·프로젝트 상대 소송/제재·팀 체포/잠적·메인넷 멈춤·대량 언락
//  경고(warn): 그 밖의 나쁜 소식 (돈 흐름 통계 '유출 1위' · 가격 하락 기사 · 시장 전체 악재 · 조사설 · 대량 매도 · 사소한 FUD) → 막지 않고 토론·다인·리스크 팀·승우가 보고 정함
// '해제'('유의 종목 지정 해제' 등)는 악재 아님 · '자금 유출'·'순유출'·'유입·유출'(ETF 돈 흐름)·'시장 조사'는 악재 아님
export const NEWS_FREED = /(유의\s?종목|(투자|거래)\s?(유의|주의|경고)|거래\s?(지원\s?)?(일시\s?)?(중단|중지|정지))\s?(지정\s?)?해제/;
export const NEWS_NOTBAD = /(설문|여론|시장)\s?조사|(자금|순|유입\s?[·/,]?\s?)\s?유출/g;
// 🎯 v228.254 '해킹'·'해커'·'탈취' 낱말만으로는 안 막음 (회고·의견 기사 오탐) → 진짜 일어난 표현과 붙어야 막음 · 예방·대비·건수 통계는 뺌 · 낱말만 있으면 경고(막지 않음)
const HACKED = /무단\s*(발행|민팅)|해커(가|의)?\s*공격(?!\s*(을|를)?\s*(대비|방지|예방|우려))|해킹\s*(을|를|이|가)?\s*(당[한해했하]|발생|피해|사고|공격|여파|정황|포착|확인)(?!\s*(을|를)?\s*(예방|방지|대비|막|건수|횟수|통계|현황|추이|순위|사례|가능성|우려|시뮬|보험))|해킹(으로|에\s*(뚫|털|노출))|해커\S{0,2}\s+(\S+\s+){0,4}?(빼돌|훔[쳐친]|탈취)|(자금|자산|코인|토큰|물량|[\d.,]+\s*(만|억|개|달러|원|ETH|BTC)\S*)\s*(을|를|이|가)?\s*(전량\s*|무단\s*)?탈취(?!\s*(예방|방지|대비|우려|가능성))|탈취\s*(당[한해했하]|됐|되[어었며]|돼|발생|피해|사고)/;
export const NEWS_SEVERE = new RegExp([
  // 상장폐지·거래지원 종료·거래 정지
  /상장\s*폐지|상폐|디리스팅|(원화|KRW)\s*마켓\s*(지원\s*)?(종료|제외)|(상장|거래\s*지원)\s*(일시\s*)?(종료|철회|연기|무산|취소|보류|중단|중지|정지)|거래\s*(일시\s*)?(중단|중지|정지)/.source,
  // 거래소 유의·경고 지정
  /(투자|거래)\s*(유의|경고|주의)|(유의|경고|주의)\s*종목|(유의|경고)\s*지정/.source,
  // 입출금 중단 (정기 점검은 setups.routine() 이 알림만으로 돌림)
  /(입\s*[·・/,]?\s*출금|입금|출금|인출)\s*(서비스\s*)?(이|을|가|도)?\s*(일시\s*|전면\s*)?(중단|중지|정지|차단|동결|막[혀힌혔아])/.source,
  // 해킹·탈취·도난·러그풀·파산 · 유출은 키·지갑·고객 자산/정보만 ('달러로 유출 1위' 같은 돈 흐름은 아님)
  HACKED.source,
  /익스플로잇|보안\s*사고|도난|털[려렸린]|러그\s*풀|파산|(부정|무단|비정상|이상)\s*(출금|인출)|(\d+\s*%|과반|취약점|보안|해킹)\s*공격|(지갑|월렛|브릿지|브리지)\S{0,4}\s+(\S+\s+){0,3}?\S*유출|(개인\s*키|프라이빗\s*키|니모닉|시드\s*(구문|문구)|(핫|콜드)\s*월렛|지갑)\s*(이|가)?\s*유출|(고객|이용자)\s*(자산|정보)\s*유출|개인\s*정보\s*유출/.source,
  // 프로젝트 상대 소송·집행·제재
  /소송|피소|기소|고발|고소(?!득)|압수\s*수색|제재|과징금|벌금|영업\s*정지|사기\s*(혐의|의혹)|폰지/.source,
  // 팀·창업자 이탈·체포
  /(대표|창업자|설립자|공동\s*창업자|개발자|개발\s*팀|CEO|CTO)\s*(가|이)?\s*(체포|구속|도주|잠적|출국\s*금지)|먹튀/.source,
  // 메인넷·체인 멈춤 · 치명적 버그
  /(메인넷|체인|블록\s*생성|네트워크)\s*(이|가)?\s*(전면\s*)?(중단|정지|멈춤|마비|다운)|치명적\s*(버그|취약점|결함)/.source,
  // 대량 물량 해제
  /언락|락업\s*해제/.source,
  // English
  /\bdelist(ed|s|ing)?\b|\bhacked\b|\bhack\s+(hits?|drains?|victims?)\b|\b(suffer(s|ed)?|hit\s+by|after|in)\s+(\S+\s+){0,3}?hack\b|\bexploit(ed|s)?\b|\bstolen\b|security\s+breach|\bbreached\b|51%\s*attack|(suspend(s|ed)?|halt(s|ed)?)\s+(\S+\s+){0,2}trading|trading\s+(is\s+|was\s+|has\s+been\s+)?(temporarily\s+)?(suspended|halted)|\b(investment|trading)\s+(warning|caution)\b|\bdrain(ed)?\b|\brug\s*-?pull(ed)?\b|\bbankrupt(cy)?\b|(deposits?|withdrawals?)\s+(are\s+|were\s+|have\s+been\s+)?(temporarily\s+)?(suspend(ed)?|halt(ed)?|paus(e|ed)|frozen)|(suspend(s|ed)?|halt(s|ed)?|pause[sd]?|freez(e|es)|froze)\s+(\S+\s+){0,2}(deposits?|withdrawals?)|\blawsuit\b|\bsue[sd]\b|\bindict(ed|ment)\b|\bcharged\b|\b(SEC|DOJ|CFTC)\s+charges\b|\bsanction(s|ed)?\b|enforcement\s+action|\barrest(ed)?\b|(mainnet|chain|network)\s+(halt(ed|s)?|outage|down)|critical\s+(bug|vulnerability)|token\s+unlocks?|\bunlocks?\s+(\S+\s+){0,3}?tokens?\b/.source,
].join('|'), 'i');
// 경고 낱말 (막지 않음): newswatch 악재 낱말 중 큰 악재가 아닌 것 + 영어 약한 악재
export const NEWS_WARN = /해킹|해커|탈취|\bhack(s|ing|ers?)?\b|유출|조사|수사|압수|대량\s?(매도|매각)|덤핑|사기|취약점|급락|폭락|하락|약세|매도\s?(압력|폭탄|세)|outflow|plunge|crash|dump|sell-?off|bearish|fud/i;
// 큰 악재 검사에서만 빼는 말 (newswatch 분류·보유 코인 알림은 그대로): '주의 종목·유의 지정 해제' · 끝난 소송 ('승소'·'취하'·'종결')
export const NEWS_RESOLVED = /((유의|주의|경고)(\s?종목)?)\s?(지정\s?)?해제|(소송|제재)\s?(에서\s?)?(승소|취하|종결)/g;
export const newsClean = t => String(t || '').replace(new RegExp(NEWS_FREED, 'g'), ' ').replace(NEWS_NOTBAD, ' ').replace(NEWS_RESOLVED, ' ');
// 입출금 멈춤 말 (setups.routine 정기 점검 알림만 거르기와 같은 말)
export const NEWS_WALLET = /(입\s*[·・/,]?\s*출금|입금|출금|인출)\s*(서비스\s*)?(이|을|가|도)?\s*(일시\s*|전면\s*)?(중단|중지|정지|차단|동결|막[혀힌혔아])/;
// 🔧 v226.16 정기 점검·네트워크 업그레이드로 입출금만 잠깐 멈춤 = 알림만 (큰 악재 아님) · 상장폐지·유의·해킹 같은 다른 악재가 같이 있으면 그대로 큰 악재
const MAINT = /정기\s*점검|(시스템|지갑|서버|네트워크)\s*(정기\s*)?점검|(네트워크|메인넷)\s*(업그레이드|업데이트|전환)|하드\s*포크|업그레이드|점검/;
const URGENT = /긴급|비정상|이상\s*(거래|징후|출금)|보안|공격|취약|사고|오류|장애|도난|실패|정지|중단|중지|차단|동결|장기화|지연|무기한|미정|exploit|hack/i; // 정기가 아닌 멈춤은 그대로 큰 악재
//  '예정된' 점검만 알림 (정기·예정·날짜/시간 표시가 있어야) · 실패·체인 정지·장기화·지연·무기한·미정은 큰 악재 (입출금 중단 말 자체는 빼고 봄)
const SCHED = /정기|예정|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*[/.]\s*\d{1,2}|\d{1,2}\s*:\s*\d{2}|\d{1,2}\s*시/;
export const newsRoutine = t0 => { const t = String(t0 || ''), r = t.replace(new RegExp(NEWS_WALLET, 'g'), ' '); return MAINT.test(t) && SCHED.test(t) && !URGENT.test(r) && NEWS_WALLET.test(t) && !NEWS_SEVERE.test(r); };
// 🎯 v228.254 회고·요약·전망 기사 (막지 않음 · 경고로만): 제목이 결산·총정리·돌아보니·회고면 그대로 뺌
//  연도(2026년 …)·전망·겹친은 진짜 사고 기사에도 흔해서, 지금 일어난 조치(출금 중단·거래지원 종료·유의 지정·해킹 발생 …)가 있으면 그대로 막음
const RECAP = /결산|총\s?정리|돌아보|돌아본|되돌아|되짚|회고/, YEAR = /(^|[^\d])20\d\d년(?!\s*\d{1,2}\s*월)/, FORE = /전망|겹친|겹쳐/;
const NOW = new RegExp(`${NEWS_WALLET.source}|해킹\\s*(을|를)?\\s*당[한해했하]|해킹\\s*(이|가)?\\s*발생(?!\\s*(건수|횟수|통계|현황|추이))|(거래|상장)\\s*(지원\\s*)?(일시\\s*)?(종료|중단|중지|정지)|(유의|경고)\\s*(종목\\s*)?지정|(상장\\s*폐지|상폐)\\s*(결정|확정|예정|공지)|(블록\\s*생성|메인넷|체인|네트워크)\\s*(이|가)?\\s*(전면\\s*)?(중단|정지|마비)`);
const recapIn = t => RECAP.test(t) ? 2 : YEAR.test(t) ? (NOW.test(t) ? 0 : 1) : FORE.test(t) ? (NOW.test(t) || /해킹\s*피해|탈취/.test(t) ? 0 : 1) : 0;
// 제목에 사고 표현이 없고 본문에만 있으면 본문의 요약 문구도 봄 (제목이 사고 기사면 본문의 '전망'으로는 안 풀어 줌)
export const newsRecap = (title, body = '') => { const t = newsClean(title), b = newsClean(body); return recapIn(t) > 0 || (!!b && !NEWS_SEVERE.test(t) && recapIn(b) > 0); };
// 큰 악재(막음)? · 정기 점검 입출금 멈춤(알림만)은 아님 (setups.hardVeto 와 같은 규칙)
export const newsSevere = (t, body = '') => { const c = newsClean(body ? `${t || ''} ${body}` : t); return NEWS_SEVERE.test(c) && !newsRoutine(c) && !newsRecap(t, body); };
// newsLog 줄이 큰 악재(막음)인지: 새 줄은 sev ('block'|'warn') · 예전 줄은 제목으로 다시 봄
//  🎯 v228.254 예전 기준으로 'block' 이 붙은 줄(sv 없음)은 해킹 낱말·요약 기사면 제목으로 다시 봄 (남은 오탐이 24시간 안 막게)
export const nlSevere = e => (!e?.sev ? newsSevere(e?.t) : e.sev === 'block' && (e.sv >= 2 || !/해킹|해커|탈취|hack/i.test(e.t || '') && !newsRecap(e.t) || newsSevere(e.t)));
