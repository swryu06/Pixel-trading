// TradingAgents 의 직원 지침(specs/*.md)을 원문 그대로 앱용 모듈로 만듭니다.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../../vendor/TradingAgents/specs/', import.meta.url);
const body = f => readFileSync(new URL(f, root), 'utf8').replace(/^---[\s\S]*?\n---\n/, '').trim();
const files = {
  quant: 'agents/quant.md', risk: 'agents/risk.md', macro: 'agents/macro.md',
  technicalAnalysis: 'skills/technical-analysis/SKILL.md', riskAssessment: 'skills/risk-assessment/SKILL.md',
  thesisReview: 'skills/thesis-review/SKILL.md', scenarioAnalysis: 'skills/scenario-analysis/SKILL.md', marketBrief: 'skills/market-brief/SKILL.md',
};
const out = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, body(f)]));
writeFileSync(new URL('../../app/vendor/tradingagents-specs.mjs', import.meta.url),
  `// 자동 생성: scripts/app-build/specs.mjs\n// TradingAgents specs, Copyright 2026 Tauric Research, Apache-2.0 (vendor/TradingAgents/LICENSE). 원문 그대로.\nexport const SPECS = ${JSON.stringify(out, null, 1)};\n`);
console.log('specs:', Object.keys(out).join(', '));
