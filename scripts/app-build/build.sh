#!/bin/sh
# 아이폰 앱(app/vendor/)에 들어가는 원본 오픈소스 묶음을 다시 만듭니다.
#   app/vendor/upstream.mjs            TradingAgents 계산 코드 + Munder Difflin 코드 (원본 그대로 컴파일)
#   app/vendor/tradingagents-specs.mjs TradingAgents 직원 지침 원문
set -e
cd "$(dirname "$0")/../.."
npx --yes esbuild@0.25.0 scripts/app-build/upstream-entry.ts --bundle --format=esm --platform=browser --target=es2022 \
  --alias:node:crypto=./scripts/app-build/shims/node-crypto.js \
  --alias:node:fs=./scripts/app-build/shims/node-fs.js --alias:node:path=./scripts/app-build/shims/node-fs.js \
  --legal-comments=inline \
  --banner:js="// 자동 생성: scripts/app-build/build.sh. 원본: vendor/TradingAgents (Apache-2.0, Tauric Research), vendor/munder-difflin (MIT, Chaitanya Giri)." \
  --outfile=app/vendor/upstream.mjs
node scripts/app-build/specs.mjs
