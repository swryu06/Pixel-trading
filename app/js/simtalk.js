// SIM 직원의 말풍선·조사 노트 만들기
const sgn = n => (n > 0 ? '+' : '') + n;
const coin = s => s.name || s.market;

export function simReport(snap, cfg) {
  const list = snap.sim || [];
  if (!list.length) return null;
  const paths = (cfg.simPaths || 10000).toLocaleString();
  const passed = list.filter(s => s.pass);
  const line = s => s.mc ? `${coin(s)}: 승률 ${s.mc.pWin}% · 기대 ${sgn(s.mc.ev)}%${s.an?.n ? ` · 과거 비슷한 ${s.an.n}번 중 ${s.an.win}승` : ''}` : `${coin(s)}: ${s.why}`;
  let text;
  if (!snap.gate) text = `코인 ${list.length}개를 ${paths}번씩 시뮬했습니다 (관문 꺼짐). ${passed.length ? '승산: ' + passed.slice(0, 3).map(coin).join(', ') : '승산 있는 코인은 없지만 회의는 엽니다.'}`;
  else if (passed.length) text = `코인 ${list.length}개를 ${paths}번씩 시뮬했습니다. 승산 있는 코인: ${passed.slice(0, 3).map(line).join(' / ')}. 회의 소집합니다!`;
  else {
    const best = list.find(s => s.mc);
    text = `코인 ${list.length}개를 ${paths}번씩 시뮬했는데 수수료를 빼고도 남는 코인이 없습니다${best ? ` (가장 나은 ${coin(best)}: 기대 ${sgn(best.mc.ev)}%, 승률 ${best.mc.pWin}%)` : ''}. 이번 회의는 쉬고 AI 비용을 아낍니다.`;
  }
  const note = {
    summary: text,
    sections: [{
      h: `시뮬 결과 (경로 ${paths}개, 수수료 뺀 값)`,
      items: list.slice(0, 12).map(s => ({
        t: `${s.pass ? '✅' : '❌'} ${line(s)}`,
        sub: s.mc ? `목표 먼저 ${s.mc.pTarget}% · 손절 먼저 ${s.mc.pStop}% · 손절 -${s.stopPct}% · 목표 +${s.targetPct}% · ${s.bars * 15}분 안 · 하위 10% ${s.mc.p10}% / 상위 10% ${s.mc.p90}%${s.pass ? '' : ' · 탈락: ' + s.why}` : '',
      })),
    }, {
      h: '이렇게 계산했어요',
      items: [
        { t: '몬테카를로', sub: '최근 48시간 15분봉 움직임을 4개씩 묶어 무작위로 이어 붙여 앞으로의 경로를 만들고, 우리 손절·목표·수수료 규칙을 그대로 적용했습니다. 한 봉에서 둘 다 닿으면 손절로 셉니다.' },
        { t: '과거 비슷한 순간', sub: '지금과 신호(20EMA 위아래, 20·50EMA 정렬, RSI ±10, 1시간 방향)가 같았던 과거 시점에 샀다면 어땠는지 셉니다.' },
        { t: '한계', sub: '과거 움직임이 비슷하게 이어진다고 가정합니다. 뉴스로 갑자기 튀는 움직임은 못 잡아서, 통과한 코인은 AI 팀이 뉴스까지 보고 다시 판단합니다.' },
      ],
    }],
  };
  return { text, note };
}
