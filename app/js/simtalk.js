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

// ⚡ 스캘핑 시완: 관문이 아니라 참고 자료 (손절 거리표 · 박스 돌파 · 변동성 날씨 · 돌파 성적)
export function scalpReport(snap) {
  const list = snap.sim || [];
  if (!list.length) return null;
  const top = list.filter(s => s.top).length, hot = list.filter(s => s.hot && !s.top).length;
  const bos = list.filter(s => s.breakout), fresh = bos.filter(s => !s.breakout.late);
  const storm = list.filter(s => s.weather?.tier === 'storm');
  const st = snap.boStats, sq = snap.sqStats;
  const sqs = list.filter(s => s.squeeze?.fired);
  const sqLine = !sq?.n ? '' : !sq.enough ? `스퀴즈 해제 성적: ${sq.n}번뿐이라 가점 보류`
    : `스퀴즈 해제 ${sq.n}번, 30분 뒤 평균 ${sgn(sq.avg)}% (비용 뺌) · 오른 비율 ${sq.winRate}%${sq.avg > 0 ? ' → 막 풀린 코인 점수 +0.5' : ' → 가점 안 줌'}`;
  const boLine = !st?.n ? '최근 박스 돌파 성적: 기록 없음'
    : !st.enough ? `최근 박스 돌파 성적: ${st.n}번뿐이라 판단 보류`
    : `최근 약 3일 박스 돌파 ${st.n}번, 30분 뒤 평균 ${sgn(st.avg)}% (비용 뺌) · 오른 비율 ${st.winRate}%${st.avg < 0 ? ' → 돌파 매수는 절반 크기' : ''}`;
  const knnTxt = k => (k?.gd || k?.gw) && !((k.calN ? k.evCal : k.ev) - k.baseEv <= 0) /* 🛡 v228.x candscene sgHide 와 같음 (+ 예측만 숨김) */ ? `비슷한 장면 ${k.n}번 · 🛡 장면 예측 이 구간 안 맞음` : k ? `비슷한 장면 ${k.n}번 승률 ${k.calN ? k.pWinCal : k.pWin}% · 평균 ${sgn(k.calN ? k.evCal : k.ev)}% (기준선 ${sgn(k.baseEv)}%)` : '';
  const brief = s => `${coin(s)}${s.knn ? ` ${knnTxt(s.knn)} ·` : ''} 손절 -${s.stopPct}%${s.stopMap ? (() => { const r = s.stopMap.rows.find(x => x.stop === s.stopMap.recommend); return r ? ` (20분 안 흔들림 ${r.pNoise20}%)` : ''; })() : ''}${s.weather ? ` · ${s.weather.word}` : ''}`;
  const picks = snap.picks || [];
  const text = `코인 ${list.length}개를 봤어요 (거래대금 상위 ${top}개${hot ? ` + 최근 1시간 급등 ${hot}개` : ''}). `
    + (fresh.length ? `⚡ 1시간 박스 돌파 중: ${fresh.slice(0, 3).map(s => `${coin(s)} +${s.breakout.upPct}% (거래대금 ${s.breakout.volX}배)`).join(', ')}. ` : '')
    + (storm.length ? `🌪 변동성 폭풍: ${storm.slice(0, 3).map(coin).join(', ')} (사면 절반 크기). ` : '')
    + (sqs.length ? `🗜 스퀴즈 해제: ${sqs.slice(0, 3).map(coin).join(', ')}. ` : '')
    + `${boLine}. ` + (sq?.n ? `${sqLine}. ` : '')
    + (picks.length ? `회의 후보 참고: ${picks.slice(0, 3).map(p => brief({ ...p.sim, name: p.name })).join(' / ')}.` : '');
  const row = r => `손절 -${r.stop}% / 목표 +${r.target}% → 목표 먼저 ${r.pWin}% · 손절 먼저 ${r.pLoss}% · 20분 안 흔들림 손절 ${r.pNoise20}% · 평균 ${sgn(r.ev)}%`;
  const note = {
    summary: text,
    sections: [{
      h: '코인별 참고 자료 (관문 아님)',
      items: list.slice(0, 14).map(s => ({
        t: `${s.breakout && !s.breakout.late ? '⚡' : s.breakout ? '⏱' : '·'} ${coin(s)}${s.hot && !s.top ? ' (급등 후보, 절반 크기)' : ''} · 추천 손절 -${s.stopPct}% / 목표 +${s.targetPct}%${s.weather ? ` · 날씨 ${s.weather.word}` : ''}`,
        sub: [
          s.squeeze?.fired ? `🗜 스퀴즈 해제 (${s.squeeze.onBars}봉 압축 → ${s.squeeze.agoBars ? `${s.squeeze.agoBars * 5}분 전` : '방금'} 풀림, 모멘텀 +${s.squeeze.up ? ' 커지는 중' : ''})` : s.squeeze?.on ? '🗜 압축 중 (아직 안 풀림)' : '',
          s.breakout ? `박스 위 +${s.breakout.upPct}% · 거래대금 ${s.breakout.volX}배 · 박스 폭 ${s.breakout.widthPct}%${s.breakout.late ? ' · 1% 넘게 지나쳐서 늦음' : ''}` : '',
          s.knn ? `🔎 ${knnTxt(s.knn)} · ${s.knn.coins}개 코인에서 찾음${s.knn.calN ? ` · 채점 ${s.knn.calN}건으로 보정 (보정 전 ${s.knn.pWin}% · ${sgn(s.knn.ev)}%)` : ''}` : '',
          s.weather ? `최근 1시간 흔들림이 지난 ${s.weather.hours}시간 중 하위 ${s.weather.pctile}% 위치 (×${s.weather.mult})` : '',
          ...(s.stopMap?.rows || []).map(row),
          s.stopMap?.note || '',
        ].filter(Boolean).join('\n'),
      })),
    }, {
      h: '이렇게 계산했어요',
      items: [
        { t: '🔎 비슷한 장면 찾기', sub: '후보 코인 전부의 최근 약 3일 5분봉(수만 개 순간)에서 지금과 가장 비슷했던 60개를 찾습니다. 비교하는 것: 15분·1시간 수익(그 코인 흔들림 기준), RSI, 거래대금(평소 대비), 1시간 범위 안 위치, 20EMA와 거리, 최근 흔들림, 비트코인 1시간 흐름, 시간대. 그때 샀다면 지금과 같은 손절·목표(ATR 배수)로 20분 점검·60분 정리 규칙을 따라가 비용 뺀 승률·평균을 셉니다. 기준선은 아무 때나 샀을 때 평균. 60분 뒤 실제로 채점해서 예측이 치우치면 자동으로 당깁니다. 체결·호가는 과거 기록이 없어 못 씁니다 (하준·재윤이 실시간으로 봄).' },
        { t: '손절 거리표', sub: '최근 약 3일 5분봉의 모든 시점에서 샀다면, 손절 0.5·0.7·0.9·1.2% 중 무엇에 먼저 닿았는지 셉니다 (60분 안, 같은 봉이면 손절 먼저, 비용 뺌). 20분 안에 그냥 흔들림으로 손절될 확률이 35% 이하인 가장 좁은 손절을 추천합니다.' },
        { t: '박스 돌파', sub: '지난 1시간(5분봉 12개) 최고가를 넘고 거래대금이 평소(20봉 평균)의 1.5배 이상이면 돌파. 박스 위로 1% 넘게 지나쳤으면 늦은 신호로 봅니다. 1분마다 감시해서 돌파가 보이면 정기 분석 전이라도 그 코인부터 회의합니다.' },
        { t: '돌파 성적', sub: '후보 코인들의 최근 약 3일에서 같은 돌파 신호 뒤 30분 수익(비용 뺌)을 셉니다. 10번 미만이면 판단 보류, 평균이 마이너스면 돌파 매수 크기를 절반으로 줄입니다.' },
        { t: '변동성 날씨', sub: '최근 1시간 흔들림을 그 코인의 지난 약 3일과 비교합니다. 하위 50% 맑음(×1) · 50~80% 흐림(×0.75) · 상위 20% 폭풍(×0.5)으로 살 금액을 줄입니다.' },
        { t: '늦은 신호 금지', sub: '회의가 본 가격에서 10분 넘게 지났거나 1% 넘게 움직였으면 사지 않습니다. 올라서 늦었으면 회의가 본 가격까지 내려오는지 20분 지켜봅니다.' },
        { t: '채점', sub: '추천 손절이 30분 안에 실제로 걸렸는지, 20분 안 흔들림 확률이 실제와 맞는지 기록 탭에서 채점합니다.' },
      ],
    }],
  };
  return { text, note };
}
