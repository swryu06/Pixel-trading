-- krbot trades.db 스키마 (SQLite). 키·토큰·계좌번호는 절대 저장하지 않음.
PRAGMA journal_mode = WAL;

-- 봇 실행 1회 = 1행
CREATE TABLE IF NOT EXISTS runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at  TEXT NOT NULL,              -- ISO 8601 KST
  ended_at    TEXT,
  mode        TEXT NOT NULL CHECK (mode IN ('dry', 'live')),
  trade_date  TEXT NOT NULL,              -- YYYY-MM-DD (KST)
  note        TEXT
);

-- 칸(sleeve) 상태: 재시작해도 이어서 돌도록 저장
CREATE TABLE IF NOT EXISTS sleeve_state (
  ticker       TEXT PRIMARY KEY,
  mode         TEXT NOT NULL,             -- dry / live 장부를 따로 둠
  cash_krw     REAL NOT NULL,
  qty          INTEGER NOT NULL DEFAULT 0,
  entry_px     REAL,                      -- 슬리피지 포함 진입가 (B 익절/손절 기준)
  cost_krw     REAL,                      -- 수수료 포함 매수 금액
  pending      TEXT,                      -- 'buy_open' / 'sell_open' / NULL (B 다음 날 시가 주문)
  last_close   REAL,
  updated_at   TEXT NOT NULL
);

-- 주문 (dry 는 모의 체결, live 는 토스 주문)
CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id           INTEGER REFERENCES runs(id),
  ts               TEXT NOT NULL,
  mode             TEXT NOT NULL,
  ticker           TEXT NOT NULL,
  side             TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
  order_type       TEXT NOT NULL,         -- MARKET / LIMIT
  qty              INTEGER NOT NULL,
  client_order_id  TEXT UNIQUE,
  toss_order_id    TEXT,
  status           TEXT NOT NULL,         -- SENT / FILLED / PARTIAL_FILLED / CANCELED / REJECTED / UNKNOWN
  filled_qty       INTEGER DEFAULT 0,
  avg_px           REAL,
  commission_krw   REAL DEFAULT 0,
  tax_krw          REAL DEFAULT 0,
  reason           TEXT                   -- breakout_entry / close_1520 / take_profit / stop_loss / ma20_break / ma20_cross_up ...
);

-- 매매 기록 + 건너뜀 기록. event = 'entry' / 'exit' / 'skip'
-- 건너뜀은 에러가 아니라 정상 기록: reason_tag 예) skipped_insufficient_cash
CREATE TABLE IF NOT EXISTS trades (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id       INTEGER REFERENCES runs(id),
  ts           TEXT NOT NULL,
  trade_date   TEXT NOT NULL,
  mode         TEXT NOT NULL,
  ticker       TEXT NOT NULL,
  strategy     TEXT NOT NULL,             -- breakout / ma20_swing
  event        TEXT NOT NULL CHECK (event IN ('entry', 'exit', 'skip')),
  reason_tag   TEXT NOT NULL,             -- breakout_entry / close_1520 / take_profit / stop_loss / ma20_break / ma20_cross_up / skipped_insufficient_cash ...
  qty          INTEGER DEFAULT 0,
  price        REAL,                      -- 체결가 (skip 은 신호 가격)
  cash_krw     REAL,                      -- 그때 칸 현금
  need_krw     REAL,                      -- skip 일 때 1주 사는 데 필요한 돈
  pnl_krw      REAL,                      -- exit 일 때 비용 뺀 손익
  pnl_pct      REAL,
  order_id     INTEGER REFERENCES orders(id)
);
CREATE INDEX IF NOT EXISTS trades_day ON trades (trade_date, ticker);
CREATE INDEX IF NOT EXISTS trades_reason ON trades (reason_tag);

-- 하루 마감 자산
CREATE TABLE IF NOT EXISTS equity_daily (
  trade_date  TEXT NOT NULL,
  mode        TEXT NOT NULL,
  ticker      TEXT NOT NULL,              -- '*' = 합계
  equity_krw  REAL NOT NULL,
  PRIMARY KEY (trade_date, mode, ticker)
);

-- 월 리밸런싱 기록
CREATE TABLE IF NOT EXISTS rebalances (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ts          TEXT NOT NULL,
  mode        TEXT NOT NULL,
  month       TEXT NOT NULL,              -- YYYY-MM
  detail      TEXT NOT NULL,              -- JSON: {ticker: [before, after]}
  UNIQUE (mode, month)
);

-- ── 3개 시장 통합 로그 (kr / us / crypto) · 분석기(analyzer)가 읽음 · 기존 표는 그대로 ──
-- 한 줄 = 진입·청산·건너뜀 하나. 키·토큰·계좌번호는 넣지 않음.
CREATE TABLE IF NOT EXISTS trade_log (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  ts             TEXT NOT NULL,             -- ISO 8601 KST
  trade_date     TEXT NOT NULL,             -- YYYY-MM-DD (KST)
  market         TEXT NOT NULL CHECK (market IN ('kr', 'us', 'crypto')),
  bot            TEXT NOT NULL,             -- kr_bot / us_bot / yujin_us / crypto …
  mode           TEXT NOT NULL CHECK (mode IN ('dry', 'live')),
  symbol         TEXT NOT NULL,
  currency       TEXT NOT NULL CHECK (currency IN ('KRW', 'USD')),
  side           TEXT CHECK (side IN ('BUY', 'SELL')),
  event          TEXT NOT NULL CHECK (event IN ('entry', 'exit', 'skip')),
  strategy       TEXT,
  reason_tag     TEXT NOT NULL,             -- breakout_entry / close_1520 / ma200_break / lock_80_70 / skipped_insufficient_cash …
  qty            REAL DEFAULT 0,            -- 미국은 소수 주
  signal_px      REAL,                      -- 신호가 (주문을 정한 가격)
  fill_px        REAL,                      -- 실제 체결가
  slippage_pct   REAL,                      -- (체결가/신호가 − 1) × 100 · 매수 +면 손해, 매도 −면 손해
  fee            REAL DEFAULT 0,            -- 수수료 + 세금 (currency 단위)
  mfe_pct        REAL,                      -- 보유 중 최고 수익 % (exit 에 적음)
  mae_pct        REAL,                      -- 보유 중 최저 수익 % (exit 에 적음)
  pnl            REAL,
  pnl_pct        REAL,
  is_above_20ma  INTEGER CHECK (is_above_20ma IN (0, 1)),  -- 진입 때 종가가 20일선 위였는지 (모르면 NULL)
  client_order_id TEXT,
  note           TEXT
);
CREATE INDEX IF NOT EXISTS trade_log_day ON trade_log (market, trade_date);
CREATE INDEX IF NOT EXISTS trade_log_reason ON trade_log (reason_tag);

-- 봇별 안전 모드 (API 오류 3번 연속 → 그 봇만 매수 정지 · 매도는 계속)
CREATE TABLE IF NOT EXISTS safe_mode (
  bot         TEXT PRIMARY KEY,
  errors      INTEGER NOT NULL DEFAULT 0,  -- 연속 오류 수
  halted      INTEGER NOT NULL DEFAULT 0,  -- 1 = 매수 정지
  last_code   TEXT,
  since       TEXT,
  updated_at  TEXT NOT NULL
);

-- 보유 중 MFE/MAE 추적 (다시 켜도 이어짐 · 청산 때 trade_log 에 적고 지움)
CREATE TABLE IF NOT EXISTS pos_track (
  bot            TEXT NOT NULL,
  mode           TEXT NOT NULL,
  symbol         TEXT NOT NULL,
  entry_px       REAL NOT NULL,
  mfe_pct        REAL NOT NULL,
  mae_pct        REAL NOT NULL,
  is_above_20ma  INTEGER,
  entry_date     TEXT,
  updated_at     TEXT NOT NULL,
  PRIMARY KEY (bot, mode, symbol)
);

-- 미국 v1.0 모의 하루 자산 (분석기·리포트가 읽음)
CREATE TABLE IF NOT EXISTS us_equity (
  bot        TEXT NOT NULL,              -- us_v1 (매일 모의) / us_v1_replay (백테스트)
  day        TEXT NOT NULL,              -- 뉴욕 날짜
  equity     REAL NOT NULL,
  bh         REAL,                       -- 같은 돈을 규칙 없이 사서 들고 있었으면
  deposits   REAL,
  lev_pct    REAL,
  px         TEXT,                       -- JSON {종목: 종가}
  PRIMARY KEY (bot, day)
);

-- 리포트 보낸 기록 (하루 한 번만)
CREATE TABLE IF NOT EXISTS notify_sent (
  kind  TEXT NOT NULL,                   -- kr_close / daily / us_close
  day   TEXT NOT NULL,                   -- KST 날짜
  ts    TEXT NOT NULL,
  PRIMARY KEY (kind, day)
);

-- 작은 값 저장 (코인 현재 설정 등 · 키·토큰은 넣지 않음)
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
