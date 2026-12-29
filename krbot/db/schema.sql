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
