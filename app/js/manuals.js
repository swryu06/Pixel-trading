// 📖 v228.255 AI 직원 매뉴얼 (기찬 · 영민 · 민호): 저장소 맨 위 manuals/*.md 를 읽어 지시문에 붙임 · 코드 직원은 안 읽음
//  켤 때 한 번 + 5분마다 뒤에서 확인 (매매는 기다리지 않음: manualOf 는 메모리에 있는 글만 바로 돌려줌)
//  파일이 없거나 비었거나 이상하면 마지막으로 잘 읽은 것, 그것도 없으면 아래 DEF (처음 만든 글과 같음)
//  글이 안 바뀌면 지시문도 글자 하나까지 같음 → 프롬프트 캐시 그대로 · 바뀌면 그때 한 번만 새로 저장
export const MN = Object.freeze({ everyMs: 5 * 60e3, maxLines: 15, maxChars: 1600, timeoutMs: 10e3 });
export const MN_FILE = Object.freeze({ NOVA: 'gichan.md', VIBE: 'youngmin.md', CONS: 'minho.md' });
export const MN_KO = Object.freeze({ NOVA: '기찬', VIBE: '영민', CONS: '민호' });
const DEF = {
  "NOVA": "- 유의종목 지정·입출금 중단·상장폐지·해킹 발생은 그 코인에 강한 악재(-2, 영향 큼), 신규 상장·거래지원·유의종목 해제는 호재입니다.\n- [오답노트] 회고·요약·결산 기사에 나온 '해킹' 단어는 오탐이니 악재로 처리하지 마세요. 지금 새로 일어난 해킹·출금 중단만 악재입니다.\n- [오답노트] 이미 일어난 가격 움직임을 전하는 기사(\"비트코인 하락\", \"ETF 자금 유출 지속\", \"시총 감소\")는 새 정보가 아니라 결과 보도입니다: 중립·작음.\n- 악재·호재는 앞으로 가격을 움직일 새 사건(규제 발표, 해킹, 상장·상장폐지, 대형 매수·매도 계획, 금리 결정 등)에만 붙이세요.\n- 앞으로 몇 시간 가격에 영향을 줄 소식만 점수에 반영하고, 오래됐거나 이미 가격에 반영된 소식은 0에 가깝게 봅니다.\n- 코인 점수는 그 코인을 직접 다룬 기사로만 매기고, 시장 전체 기사는 코인 점수에 넣지 마세요.\n- 제목만으로 판단이 어렵거나 애매하면 중립·작음(0점)입니다.\n- 새 소식이 없는 코인은 0점입니다. 새 소식이 없다는 것만으로 관망을 권하지 마세요.",
  "VIBE": "- 해외(바이낸스) 가격이 국내보다 먼저 움직이는 경우가 많습니다.\n- 관심이 막 붙기 시작한 코인(인기 검색에 새로 등장, 강세 투표 60~80%)은 단기 수급에 유리합니다.\n- 극단적 탐욕(80 이상)·강세 투표 90% 이상·인기 검색 최상위는 이미 다들 아는 과열일 수 있어 추격 위험이 큽니다(역발상).\n- 극단적 공포(20 이하)는 조심할 때지만 투매 뒤 반등 자리일 수도 있습니다.\n- 언급이 막 늘기 시작하고 강세 표시가 많으면 단기 관심 유입, 언급 폭증 + 강세 일색은 고점 추격 위험, 약세 표시·공포 글 급증은 투매 위험입니다.\n- 투표는 표본이 작고 쉽게 쏠리니 보조 근거로만 쓰고, 글이 몇 개뿐이면 의미를 약하게 보세요.\n- 국내에서만 거래되는 코인은 해외 커뮤니티 글이 없는 게 정상입니다. 자료가 없으면 0점이고, 악재가 아닙니다.\n- 과장·홍보 글(펌핑)은 오히려 조심할 신호입니다.",
  "CONS": "- 최악의 시나리오와 꼬리 위험을 봅니다.\n- 유동성: 얇은 호가, 거래대금 꺼짐을 확인하세요.\n- 가격: 갭·급락, 큰 변동성을 확인하세요.\n- 소식: 그 코인의 뉴스·공지를 확인하세요.\n- 필요하면 크기 축소와 손절 상향(더 좁은 손절)을 요구하세요.\n- 반대는 데이터로 확인된 위험이 있을 때만 하고, 못 고르면 반대 대신 크기를 줄이세요."
};
const cur = { ...DEF };
// md 글 → AI 에게 보낼 줄만 (제목 · 안내 주석 · 빈 줄 빼고) · { text, n, cut } | null (못 쓰는 파일)
export function mnParse(md, M = MN) {
  const t = String(md ?? '').replace(/^\uFEFF/, '');
  if (/^\s*<(?:!doctype|html)/i.test(t)) return null; // 오류 페이지
  const all = t.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/[\u2063\u0000-\u0008]/g, '').split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^#/.test(x) && !/^(?:-{3,}|\*{3,}|```.*)$/.test(x));
  const out = []; let len = 0;
  for (const l of all) { if (out.length >= M.maxLines || len + l.length + 1 > M.maxChars) break; out.push(l); len += l.length + 1; }
  return out.length ? { text: out.join('\n'), n: out.length, cut: all.length - out.length } : null;
}
// 지시문에 붙일 글 (바로 · 기다림 없음)
export const manualOf = who => cur[who] ? `\n[${MN_KO[who]} 매뉴얼]\n${cur[who]}` : '';
let busy = false;
// 세 파일 확인 → 바뀐 것만 [{ who, n, cut }] (오류는 조용히 지난 글 그대로)
export async function mnLoad({ fetchImpl = globalThis.fetch, base = new URL('../../manuals/', import.meta.url) } = {}) {
  if (busy) return []; busy = true;
  try {
    return (await Promise.all(Object.entries(MN_FILE).map(async ([who, f]) => {
      try {
        const r = await fetchImpl(new URL(f, base).href, { cache: 'no-cache', signal: AbortSignal.timeout(MN.timeoutMs) });
        const p = r?.ok ? mnParse(await r.text()) : null;
        if (!p || p.text === cur[who]) return null;
        cur[who] = p.text; return { who, n: p.n, cut: p.cut };
      } catch { return null; }
    }))).filter(Boolean);
  } finally { busy = false; }
}
export const mnLine = x => `📖 ${MN_KO[x.who]} 매뉴얼을 새로 읽었어요 (${x.n}줄 · 다음 AI 분석부터)${x.cut ? ` ⚠ 너무 길어서 뒤 ${x.cut}줄은 뺐어요 (${MN.maxLines}줄 · ${MN.maxChars}자까지)` : ''}`;
export const _mnReset = () => Object.assign(cur, DEF); // 테스트용
