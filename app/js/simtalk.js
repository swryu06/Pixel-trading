// SIM 직원의 말풍선·조사 노트 만들기
const sgn = n => (n > 0 ? '+' : '') + n;
const coin = s => s.name || s.market;

export function simReport(snap, cfg) {
  const list = snap.sim || [];
  if (!list.length) return null;
  const paths = (cfg.simPaths || 10000).toLocaleString();
  const passed = list.filter(s => s.pass), near = list.filter(s => s.near);
  const line = s => s.mc ? `${coin(s)}: 승률 ${s.mc.pWin}% · 기대 ${sgn(s.mc.ev)}%${s.an?.n ? ` · 과거 비슷한 ${s.an.n}번 중 ${s.an.win}승` : ''}` : `${coin(s)}: ${s.why}`;
  // 왜 막혔나: 탈락 이유별 개수
  const tally = { trend: 0, win: 0, past: 0, short: 0, team: 0 };
  for (const s of list.filter(x => !x.pass)) {
    if (/기대 수익/.test(s.why)) tally.trend++;
    if (/승률/.test(s.why)) tally.win++;
    if (/과거/.test(s.why)) tally.past++;
    if (/짧아/.test(s.why)) tally.short++;
    if (s.teamFail) tally.team++;
  }
  const whyLine = [tally.trend && `기대 수익 부족(오르는 힘이 약함) ${tally.trend}`, tally.win && `승률 부족 ${tally.win}`, tally.past && `과거 비슷한 때 성적 나쁨 ${tally.past}`, tally.short && `차트 짧음 ${tally.short}`, tally.team && `시뮬은 통과했지만 팀 기준 미달(하락 추세·과열 등) ${tally.team}`].filter(Boolean).join(', ');
  let text;
  if (!snap.gate) text = `코인 ${list.length}개를 ${paths}번씩 시뮬했습니다 (관문 꺼짐). ${passed.length ? '승산: ' + passed.slice(0, 3).map(coin).join(', ') : '승산 있는 코인은 없지만 회의는 엽니다.'}`;
  else if (passed.length || near.length) text = `코인 ${list.length}개를 ${paths}번씩 시뮬했습니다. ${passed.length ? `승산 있는 코인: ${passed.slice(0, 3).map(line).join(' / ')}. ` : '기준을 넘은 코인은 없습니다. '}${near.length ? `아깝게 탈락한 ${near.map(line).join(' / ')} 도 같이 올립니다 (AI 팀이 더 엄격히 봅니다). ` : ''}회의 소집합니다!`;
  else {
    const best = list.find(s => s.mc);
    text = `코인 ${list.length}개를 ${paths}번씩 시뮬했는데 수수료를 빼고도 남는 코인이 없습니다${best ? ` (가장 나은 ${coin(best)}: 기대 ${sgn(best.mc.ev)}%, 승률 ${best.mc.pWin}%)` : ''}. 이번 회의는 쉬고 AI 비용을 아낍니다.${whyLine ? ` 탈락 이유: ${whyLine} (중복 포함).` : ''}`;
  }
  const note = {
    summary: text,
    sections: [{
      h: `시뮬 결과 (경로 ${paths}개, 수수료 뺀 값)`,
      items: list.slice(0, 12).map(s => ({
        t: `${s.pass ? '✅' : s.near ? '🟡' : '❌'} ${line(s)}`,
        sub: s.mc ? `목표 먼저 ${s.mc.pTarget}% · 손절 먼저 ${s.mc.pStop}% · 손절 -${s.stopPct}% · 목표 +${s.targetPct}%${s.spread != null ? ` · 호가 차이 ${s.spread}% 비용 반영` : ''} · ${s.bars * (s.barMin || 15)}분 안${s.scalp ? ' (20분 점검)' : ''} · 하위 10% ${s.mc.p10}% / 상위 10% ${s.mc.p90}% · 반영한 추세 ${s.scalp ? '16시간' : '48시간'} ${sgn(s.mc.driftPct48h)}% · 변동성 ×${s.mc.volScale}${s.pass ? '' : (s.near ? ' · 아깝게 탈락: ' : ' · 탈락: ') + s.why}` : '',
      })),
    }, {
      h: '이렇게 계산했어요',
      items: [
        ...(list.some(s => s.scalp) ? [{ t: '⚡ 스캘핑 규칙', sub: '5분봉(최근 약 16시간) 움직임으로 앞으로 최대 60분을 봅니다. 산 뒤 20분에 +0.3% 못 가면 정리, 넘으면 최고가를 바짝 따라가며 들고, 목표가면 전량 익절, 60분이면 정리. 손절은 5분봉 ATR로 0.5~1.2%.' }] : []),
        { t: '몬테카를로', sub: '최근 48시간 15분봉 움직임을 4개씩 묶어 무작위로 이어 붙여 앞으로의 경로를 만들고, 앱의 실제 매도 규칙을 그대로 따라갑니다: +1R에서 손절선 본전, 목표가에서 절반 팔고 나머지는 최고가 추적, 시간 손절, 반납 전 정리, 수수료.' },
        { t: '추세는 절반만', sub: '최근 48시간 추세와 5일 추세를 섞은 뒤 절반만 믿습니다. 이미 많이 오른 코인이 계속 오른다고 과하게 가정하지 않기 위해서입니다.' },
        { t: '지금 변동성 기준', sub: '최근 4시간이 평소보다 출렁이면 경로도 더 크게 출렁이게 맞춥니다.' },
        { t: '보수적 체결', sub: '한 봉에서 손절·목표가 둘 다 닿으면 손절 먼저, 시가가 손절선 아래로 떨어져 시작하면 그 시가에 팔린 것으로 셉니다. 기대 수익은 시뮬 오차(2배)를 빼고도 플러스여야 통과합니다.' },
        { t: '과거 비슷한 순간', sub: '지금과 신호(20EMA 위아래, 20·50EMA 정렬, RSI ±10, 1시간 방향)가 같았던 과거 시점에 샀다면 같은 매도 규칙으로 어땠는지 셉니다.' },
        { t: '팀 눈높이 검사', sub: '시뮬을 통과해도 1시간 하락 추세, 과열(RSI 75 이상·1시간 +8% 이상·평균가보다 4% 이상 높음), 선물 롱 과열, 비트코인 급락장(24시간 -3% 이하면 기준 +1)처럼 AI 팀이 늘 거절하는 모양이면 회의 전에 뺍니다. 열린 회의가 매수로 이어지게 해서 관망 회의 비용을 아낍니다.' },
        { t: '한계', sub: '과거 움직임이 비슷하게 이어진다고 가정합니다. 뉴스로 갑자기 튀는 움직임은 못 잡아서, 통과한 코인은 AI 팀이 뉴스까지 보고 다시 판단합니다.' },
      ],
    }],
  };
  return { text, note };
}
