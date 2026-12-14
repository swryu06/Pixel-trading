#!/bin/sh
# vendor/TradingAgents (Tauric Research, Apache-2.0) 를 빌드한다. Node 22 이상 필요.
set -e
cd "$(dirname "$0")/../vendor/TradingAgents"
npm ci --ignore-scripts
npm run build
node dist/cli/main.js --version
echo "완료: 엔진이 vendor/TradingAgents 를 자동으로 사용합니다"
