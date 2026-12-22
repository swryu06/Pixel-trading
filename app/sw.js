// 앱 파일만 캐시합니다 (시세·AI 요청은 캐시하지 않음)
const V = 'pt-v188';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/main.js', 'js/office.js', 'js/font3x5.js', 'js/engine.js', 'js/engine-rules.js', 'js/engine-watch.js', 'js/engine-shadow.js', 'js/engine-sell.js', 'js/agents.js', 'js/llm.js', 'js/ai.js', 'js/sim.js', 'js/analog.js', 'js/scene2.js', 'js/simup.js', 'js/scorelearn.js', 'js/scenes.js', 'js/tutor.js', 'js/acecode.js', 'js/live.js', 'js/breadth.js', 'js/simview.js', 'js/autopsy.js', 'js/simtalk.js', 'js/market.js', 'js/ta.js', 'js/bithumb.js', 'js/risk.js', 'js/broker.js', 'js/journal.js', 'js/store.js', 'js/schedule.js', 'js/redact.js', 'js/relay-script.js', 'js/news.js', 'js/rebound.js', 'js/chart.js', 'js/community.js', 'js/sellmeet.js', 'js/social.js', 'js/tape.js', 'js/names.js', 'js/upbit.js', 'js/binance.js', 'js/bcheck.js', 'js/review.js', 'js/meetgate.js', 'js/upgate.js', 'js/entry.js', 'js/backup.js', 'js/duel.js', 'js/codecrew.js', 'js/tune.js', 'js/backtest.js', 'vendor/anthropic.mjs', 'vendor/upstream.mjs', 'vendor/tradingagents-specs.mjs', 'vendor/lightweight-charts.mjs', 'fonts/Galmuri11.woff2', 'fonts/Galmuri11-Bold.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'js/engine-fast.js', 'js/fastlane.js', 'js/surgediag.js', 'js/waitscore.js', 'js/newswatch.js', 'js/taropromo.js', 'js/tarolearn.js', 'js/kit.js', 'js/jobs.js', 'js/chief.js', 'js/numbers.js', 'js/inspect.js', 'js/debatestats.js', 'js/mcap.js', 'js/newnums.js', 'js/rescue.js', 'js/shortshadow.js', 'js/themelane.js', 'js/upticks.js', 'js/talk.js', 'js/scorebar.js', 'js/links.js', 'js/errlog.js', 'js/owner.js', 'js/maker.js', 'js/hourgate.js', 'js/dash.js', 'js/proof175.js', 'js/kimp.js', 'js/macro.js', 'js/feelearn.js', 'js/combo.js', 'js/widescan.js', 'js/v175.js', 'js/famcrit.js', 'js/protgate.js', 'js/levers.js', 'js/settingsui.js', 'js/evgate.js', 'js/idb.js', 'js/consensus.js', 'js/cnbonus.js', 'js/tourney.js', 'js/v183.js', 'js/biglane.js', 'js/bigdca.js', 'js/opendebate.js'];
// cache: 'reload' → 폰의 HTTP 캐시(10분)에 남은 옛 파일이 새 버전 캐시에 섞이지 않게 서버에서 새로 받음
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/bithumb/') || u.pathname.endsWith('.mp4')) return; // 영상은 부분 요청(Range)이라 캐시 안 거침
  // 새 버전을 먼저 받고, 안 되면 캐시
  // cache: 'no-cache' → 폰의 HTTP 캐시(GitHub Pages 10분)를 건너뛰고 서버에 새 버전이 있는지 항상 확인
  // 🛟 GitHub Pages 오류(503·404)·배포 중이거나 4초 안에 답이 없으면 받아 둔 앱으로 켬. 오류 페이지는 저장하지 않음
  const got = fetch(e.request, { cache: 'no-cache' });
  const net = got.then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; });
  let t; const late = new Promise((_, no) => { t = setTimeout(() => no(new Error('느림')), 4000); });
  e.respondWith(Promise.race([net, late]).finally(() => clearTimeout(t)).catch(() => caches.match(e.request).then(m => m || got))); // 저장본이 없으면 서버 답 그대로
});
