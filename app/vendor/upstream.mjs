// 자동 생성: scripts/app-build/build.sh. 원본: vendor/TradingAgents (Apache-2.0, Tauric Research), vendor/munder-difflin (MIT, Chaitanya Giri).

// vendor/TradingAgents/src/compute/indicators.ts
var INDICATOR_NAMES = [
  "sma",
  "ema",
  "rsi",
  "macd",
  "bollinger",
  "atr",
  "adx",
  "stochastic",
  "roc"
];
var PERIODS = {
  sma: { names: "1 or 2 lengths (a fast and a slow line)", defaults: [50, 200] },
  ema: { names: "1 or 2 lengths (a fast and a slow line)", defaults: [20] },
  rsi: { names: "length", defaults: [14] },
  macd: { names: "fast, slow and signal lengths", defaults: [12, 26, 9] },
  bollinger: { names: "length (bands 2 standard deviations wide)", defaults: [20] },
  atr: { names: "length", defaults: [14] },
  adx: { names: "length", defaults: [14] },
  stochastic: { names: "%K length and smoothing", defaults: [14, 3] },
  roc: { names: "sessions", defaults: [20] }
};
function sma(values, n) {
  const out = values.map(() => null);
  let total = 0;
  values.forEach((value, i) => {
    total += value;
    if (i >= n) total -= values[i - n];
    if (i >= n - 1) out[i] = total / n;
  });
  return out;
}
function ema(values, n, seedEnd = n - 1) {
  return smoothed(values, n, 2 / (n + 1), seedEnd);
}
function smoothed(values, n, alpha, seedEnd) {
  const out = values.map(() => null);
  if (seedEnd >= values.length || seedEnd < n - 1) return out;
  let level = 0;
  for (let i = seedEnd - n + 1; i <= seedEnd; i++) level += values[i];
  level /= n;
  out[seedEnd] = level;
  for (let i = seedEnd + 1; i < values.length; i++) {
    level = (values[i] - level) * alpha + level;
    out[i] = level;
  }
  return out;
}
function rsi(closes, n) {
  const out = closes.map(() => null);
  if (closes.length <= n) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= n; i++) {
    const change = closes[i] - closes[i - 1];
    if (change < 0) loss -= change;
    else gain += change;
  }
  gain /= n;
  loss /= n;
  out[n] = strength(gain, loss);
  for (let i = n + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    gain *= n - 1;
    loss *= n - 1;
    if (change < 0) loss -= change;
    else gain += change;
    gain /= n;
    loss /= n;
    out[i] = strength(gain, loss);
  }
  return out;
}
var strength = (gain, loss) => gain + loss === 0 ? null : 100 * gain / (gain + loss);
function macd(closes, fast, slow, signal) {
  const first = slow - 1;
  const slowLine = ema(closes, slow);
  const fastLine = ema(closes, fast, first);
  const line = closes.map(
    (_, i) => i >= first ? fastLine[i] - slowLine[i] : null
  );
  const signalLine = [
    ...line.slice(0, first).map(() => null),
    ...ema(line.slice(first), signal)
  ];
  const histogram = line.map((value, i) => {
    const level = signalLine[i];
    return value === null || level === null || level === void 0 ? null : value - level;
  });
  return { line, signal: signalLine, histogram };
}
function roc(closes, n) {
  return closes.map((close, i) => {
    const before = closes[i - n];
    return i >= n && before !== void 0 && before > 0 ? (close / before - 1) * 100 : null;
  });
}
function stochastic(bars, n, smooth) {
  const { highs, lows, closes } = bars;
  const raw = closes.map((close, i) => {
    if (i < n - 1) return null;
    const high = Math.max(...highs.slice(i - n + 1, i + 1));
    const low = Math.min(...lows.slice(i - n + 1, i + 1));
    return high === low ? null : (close - low) / (high - low) * 100;
  });
  const k = meanOfDefined(raw, smooth);
  return { k, d: meanOfDefined(k, smooth) };
}
function meanOfDefined(values, n) {
  return values.map((_, i) => {
    if (i < n - 1) return null;
    const window = values.slice(i - n + 1, i + 1);
    return window.some((value) => value === null) ? null : window.reduce((sum, value) => sum + value, 0) / n;
  });
}
function bollinger(closes, n, k) {
  const middle = sma(closes, n);
  const width = middle.map((mean2, i) => {
    if (mean2 === null) return null;
    const window = closes.slice(i - n + 1, i + 1);
    return k * Math.sqrt(window.reduce((sum, close) => sum + (close - mean2) ** 2, 0) / n);
  });
  const upper = middle.map((mean2, i) => mean2 === null ? null : mean2 + width[i]);
  const lower = middle.map((mean2, i) => mean2 === null ? null : mean2 - width[i]);
  const percentB = closes.map((close, i) => {
    const spread = width[i];
    return spread === null || spread === void 0 || spread === 0 ? null : (close - lower[i]) / (2 * spread);
  });
  const bandwidth = middle.map(
    (mean2, i) => mean2 === null || mean2 === 0 ? null : 2 * width[i] / mean2 * 100
  );
  return { upper, middle, lower, percentB, bandwidth };
}
function trueRange(bars, i) {
  const { highs, lows, closes } = bars;
  const high = highs[i];
  const low = lows[i];
  const prior = closes[i - 1];
  return Math.max(high - low, Math.abs(high - prior), Math.abs(low - prior));
}
function atr(bars, n) {
  const out = bars.closes.map(() => null);
  if (bars.closes.length <= n) return out;
  let level = 0;
  for (let i = 1; i <= n; i++) level += trueRange(bars, i);
  level /= n;
  out[n] = level;
  for (let i = n + 1; i < bars.closes.length; i++) {
    level = (level * (n - 1) + trueRange(bars, i)) / n;
    out[i] = level;
  }
  return out;
}
function adx(bars, n) {
  const { highs, lows, closes } = bars;
  const plus = closes.map(() => null);
  const minus = closes.map(() => null);
  const index = closes.map(() => null);
  let up = 0;
  let down = 0;
  let range = 0;
  let indexes = 0;
  let level = 0;
  for (let i = 1; i < closes.length; i++) {
    const rise = highs[i] - highs[i - 1];
    const fall = lows[i - 1] - lows[i];
    const upMove = rise > 0 && rise > fall ? rise : 0;
    const downMove = fall > 0 && fall > rise ? fall : 0;
    const tr = trueRange(bars, i);
    if (i < n) {
      up += upMove;
      down += downMove;
      range += tr;
      continue;
    }
    up = up - up / n + upMove;
    down = down - down / n + downMove;
    range = range - range / n + tr;
    const plusDI = range === 0 ? 0 : 100 * up / range;
    const minusDI = range === 0 ? 0 : 100 * down / range;
    plus[i] = plusDI;
    minus[i] = minusDI;
    const spread = plusDI + minusDI === 0 ? 0 : 100 * Math.abs(plusDI - minusDI) / (plusDI + minusDI);
    if (i < 2 * n - 1) indexes += spread;
    else if (i === 2 * n - 1) level = (indexes + spread) / n;
    else level = (level * (n - 1) + spread) / n;
    if (i >= 2 * n - 1) index[i] = level;
  }
  return { plus, minus, adx: index };
}
function factsOf(dates, values, from) {
  const points = [];
  for (let i = from; i < values.length; i++) {
    const value = values[i];
    if (value !== null && value !== void 0) points.push({ i, value });
  }
  const [first] = points;
  const last = points.at(-1);
  if (!first || !last) return null;
  const at = (point) => ({
    date: dates[point.i],
    value: point.value
  });
  let min = first;
  let max = first;
  for (const point of points) {
    if (point.value < min.value) min = point;
    if (point.value > max.value) max = point;
  }
  const meanI = points.reduce((sum, point) => sum + point.i, 0) / points.length;
  const meanV = points.reduce((sum, point) => sum + point.value, 0) / points.length;
  const spread = points.reduce((sum, point) => sum + (point.i - meanI) ** 2, 0);
  const slope = spread === 0 ? null : points.reduce((sum, point) => sum + (point.i - meanI) * (point.value - meanV), 0) / spread;
  return {
    values: points.length,
    start: at(first),
    end: at(last),
    change: last.value - first.value,
    min: at(min),
    max: at(max),
    slope
  };
}
function crossingsOf(dates, a, b, from) {
  const crossings = [];
  let since = null;
  let side = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = typeof b === "number" ? b : b[i];
    if (x === null || x === void 0 || y === null || y === void 0) continue;
    if (i >= from) since ??= dates[i];
    if (x === y) continue;
    const now = x > y ? 1 : -1;
    if (side !== 0 && now !== side && i >= from) {
      crossings.push({ date: dates[i], direction: now > 0 ? "above" : "below" });
    }
    side = now;
  }
  return { since, side: side > 0 ? "above" : side < 0 ? "below" : null, crossings };
}
function indicatorsOf(bars, requests, from) {
  const columns = {};
  const seen = /* @__PURE__ */ new Set();
  const results = [];
  for (const request of requests) {
    const periods = [...request.periods ?? PERIODS[request.name].defaults];
    const label = `${request.name.toUpperCase()}(${periods.join(", ")})`;
    if (seen.has(label)) continue;
    seen.add(label);
    const built = build(bars, request.name, periods);
    if ("error" in built) {
      results.push({ label, error: built.error });
      continue;
    }
    if (bars.closes.length < built.needs) {
      results.push({
        label,
        error: `${built.label} needs ${built.needs} sessions for its first value; the series has ${bars.closes.length}`
      });
      continue;
    }
    for (const line of built.lines) columns[line.column] = line.values;
    results.push({
      name: request.name,
      periods,
      label: built.label,
      definition: built.definition,
      needs: built.needs,
      lines: built.lines.map((line) => ({
        column: line.column,
        label: line.label,
        weight: line.weight,
        latest: latestOf(bars.dates, line.values),
        facts: line.weight === "latest" ? null : factsOf(bars.dates, line.values, from)
      })),
      crossings: built.kinds.map(({ kind, a, b, above, below }) => {
        const { since, side, crossings } = crossingsOf(bars.dates, a, b, from);
        const events = crossings.reverse();
        return {
          kind,
          since,
          side,
          total: events.length,
          events: events.map((one) => ({ date: one.date, event: one.direction === "above" ? above : below }))
        };
      })
    });
  }
  return { columns, results };
}
function latestOf(dates, values) {
  for (let i = values.length - 1; i >= 0; i--) {
    const value = values[i];
    if (value !== null && value !== void 0) return { date: dates[i], value };
  }
  return null;
}
function build(bars, name, periods) {
  const { closes } = bars;
  const counts = {
    sma: [1, 2],
    ema: [1, 2],
    rsi: [1],
    macd: [3],
    bollinger: [1],
    atr: [1],
    adx: [1],
    stochastic: [2],
    roc: [1]
  };
  if (!counts[name].includes(periods.length)) {
    return { error: `${name} takes ${PERIODS[name].names}; ${periods.length} given` };
  }
  const [n = 0, m = 0, s = 0] = periods;
  const ranged = name === "atr" || name === "adx" || name === "stochastic";
  const unranged = bars.closes.filter((_, i) => bars.highs[i] === null || bars.lows[i] === null).length;
  if (ranged && unranged) {
    return {
      error: `${name} needs the high and low of every session; the source does not give them for ${unranged} of ${bars.closes.length}`
    };
  }
  const withRange = bars;
  const close = (line, label) => ({
    kind: `close vs ${label}`,
    a: closes,
    b: line,
    above: "above",
    below: "below"
  });
  switch (name) {
    case "sma":
    case "ema": {
      if (periods.length === 2 && n >= m) {
        return { error: `${name} takes a fast length below the slow one; ${n} and ${m} given` };
      }
      const word = name.toUpperCase();
      const lines = periods.map((length) => ({
        column: `${name}_${length}`,
        label: `${word} ${length}`,
        weight: "lead",
        values: name === "sma" ? sma(closes, length) : ema(closes, length)
      }));
      const [fast, slow] = lines;
      const golden = name === "sma" && n === 50 && m === 200;
      return {
        label: `${word}(${periods.join(", ")})`,
        definition: name === "sma" ? "simple moving average: the mean of the last n closes" : "exponential moving average of closes: alpha 2 / (n + 1), seeded with the simple mean of the first n closes (TA-Lib)",
        needs: Math.max(...periods),
        lines,
        kinds: [
          ...lines.map((line) => close(line.values, line.label)),
          ...fast && slow ? [
            {
              kind: `${fast.label} vs ${slow.label}${golden ? " (golden and death crosses)" : ""}`,
              a: fast.values,
              b: slow.values,
              above: golden ? "golden cross" : "above",
              below: golden ? "death cross" : "below"
            }
          ] : []
        ]
      };
    }
    case "rsi": {
      const values = rsi(closes, n);
      return {
        label: `RSI(${n})`,
        definition: `Wilder's relative strength index: 100 x average gain / (average gain + average loss) of the changes between closes, each average seeded with the plain mean of the first ${n} changes, then smoothed with alpha 1/${n} (TA-Lib); 0 to 100, 70 and 30 the customary thresholds`,
        needs: n + 1,
        lines: [{ column: `rsi_${n}`, label: `RSI ${n}`, weight: "lead", values }],
        kinds: [
          { kind: "RSI vs 70", a: values, b: 70, above: "into above 70", below: "back below 70" },
          { kind: "RSI vs 30", a: values, b: 30, above: "back above 30", below: "into below 30" }
        ]
      };
    }
    case "macd": {
      if (n >= m) return { error: `macd takes a fast length below the slow one; ${n} and ${m} given` };
      const result = macd(closes, n, m, s);
      const suffix = periods.join("_");
      return {
        label: `MACD(${periods.join(", ")})`,
        definition: `Appel's MACD: EMA ${n} of closes minus EMA ${m} (both starting on the slow one's first session, TA-Lib); the signal is the EMA ${s} of the line; the histogram is the line minus the signal; in price units`,
        needs: m + s - 1,
        lines: [
          { column: `macd_${suffix}`, label: "MACD line", weight: "lead", values: result.line },
          { column: `macd_signal_${suffix}`, label: "signal", weight: "latest", values: result.signal },
          {
            column: `macd_histogram_${suffix}`,
            label: "histogram",
            weight: "lead",
            values: result.histogram
          }
        ],
        kinds: [
          { kind: "MACD vs signal", a: result.line, b: result.signal, above: "above", below: "below" },
          { kind: "MACD vs zero", a: result.line, b: 0, above: "above", below: "below" }
        ]
      };
    }
    case "bollinger": {
      const bands = bollinger(closes, n, 2);
      return {
        label: `BOLLINGER(${n})`,
        definition: `Bollinger bands: the simple mean of the last ${n} closes, 2 population standard deviations above and below (TA-Lib); %B places the close between the bands (0 at the lower, 1 at the upper); bandwidth is the bands' distance apart as a percent of the middle`,
        needs: n,
        lines: [
          { column: `bb_upper_${n}`, label: "upper", weight: "latest", values: bands.upper },
          { column: `bb_middle_${n}`, label: "middle", weight: "latest", values: bands.middle },
          { column: `bb_lower_${n}`, label: "lower", weight: "latest", values: bands.lower },
          { column: `bb_percent_b_${n}`, label: "%B", weight: "lead", values: bands.percentB },
          { column: `bb_bandwidth_${n}`, label: "bandwidth %", weight: "lead", values: bands.bandwidth }
        ],
        kinds: [
          {
            kind: "close vs upper band",
            a: closes,
            b: bands.upper,
            above: "outside above",
            below: "back inside"
          },
          {
            kind: "close vs lower band",
            a: closes,
            b: bands.lower,
            above: "back inside",
            below: "outside below"
          }
        ]
      };
    }
    case "atr":
      return {
        label: `ATR(${n})`,
        definition: `Wilder's average true range: the true range (the largest of high - low, |high - prior close| and |low - prior close|) smoothed with alpha 1/${n}, seeded with the mean of the first ${n} (TA-Lib); in price units`,
        needs: n + 1,
        lines: [{ column: `atr_${n}`, label: `ATR ${n}`, weight: "lead", values: atr(withRange, n) }],
        kinds: []
      };
    case "adx": {
      const result = adx(withRange, n);
      return {
        label: `ADX(${n})`,
        definition: `Wilder's directional movement: +DI and -DI are the smoothed upward and downward moves as a percent of the smoothed true range; ADX is the smoothed 100 |+DI - -DI| / (+DI + -DI); Wilder's smoothing over ${n}, as TA-Lib seeds it; ADX above 25 customarily reads as a trend`,
        needs: 2 * n,
        lines: [
          { column: `adx_${n}`, label: `ADX ${n}`, weight: "lead", values: result.adx },
          { column: `plus_di_${n}`, label: "+DI", weight: "facts", values: result.plus },
          { column: `minus_di_${n}`, label: "-DI", weight: "facts", values: result.minus }
        ],
        kinds: [{ kind: "ADX vs 25", a: result.adx, b: 25, above: "above", below: "below" }]
      };
    }
    case "stochastic": {
      const result = stochastic(withRange, n, m);
      return {
        label: `STOCHASTIC(${n}, ${m})`,
        definition: `Lane's slow stochastic: where the close sits in the high-low range of the last ${n} sessions (0 at the low, 100 at the high), %K its simple mean over ${m}, %D the simple mean of %K over ${m} (TA-Lib STOCH); 80 and 20 the customary thresholds`,
        needs: n + 2 * (m - 1),
        lines: [
          { column: `stoch_k_${n}_${m}`, label: "%K", weight: "lead", values: result.k },
          { column: `stoch_d_${n}_${m}`, label: "%D", weight: "facts", values: result.d }
        ],
        kinds: []
      };
    }
    case "roc":
      return {
        label: `ROC(${n})`,
        definition: `rate of change: the percent change of the close over ${n} sessions, 100 (close / close ${n} sessions earlier - 1)`,
        needs: n + 1,
        lines: [{ column: `roc_${n}`, label: `ROC ${n}`, weight: "lead", values: roc(closes, n) }],
        kinds: []
      };
  }
}

// vendor/TradingAgents/src/compute/series.ts
function align(series) {
  for (const one of series) {
    if (one.dates && one.dates.length !== one.values.length) {
      return {
        error: `${one.label} has ${one.dates.length} dates and ${one.values.length} values; give one date per value`
      };
    }
  }
  const undated = series.find((one) => !one.dates);
  if (undated && series.some((one) => one.dates)) {
    return { error: `give dates for every series or for none: ${undated.label} has none` };
  }
  return undated ? byPosition(series) : byDate(series);
}
function simpleReturns(values) {
  return values.slice(1).map((value, i) => value / values[i] - 1);
}
function byDate(series) {
  const maps = series.map((one) => {
    const map = /* @__PURE__ */ new Map();
    one.values.forEach((value, i) => {
      if (value !== null && Number.isFinite(value))
        map.set(one.dates[i], value);
    });
    return map;
  });
  const [first, ...rest] = maps;
  const dates = [...first?.keys() ?? []].filter((date) => rest.every((map) => map.has(date))).sort();
  return { columns: maps.map((map) => dates.map((date) => map.get(date))), dates };
}
function byPosition(series) {
  const lengths = new Set(series.map((one) => one.values.length));
  if (lengths.size > 1) {
    const counts = series.map((one) => `${one.label} has ${one.values.length}`).join(", ");
    return { error: `series without dates must have as many values each: ${counts}` };
  }
  const gap = series.find((one) => one.values.some((value) => value === null || !Number.isFinite(value)));
  if (gap) return { error: `${gap.label} has missing values; give dates so they can be left out` };
  return { columns: series.map((one) => one.values) };
}
function round(value, digits = 2) {
  return Number(value.toFixed(digits));
}

// vendor/TradingAgents/src/compute/risk.ts
var LEAST = { volatility: 20, var: 100, shortfall: 250, beta: 60 };
var ANNUALIZED_DAYS = 90;
var SPLIT_LIKE = -0.45;
function windowStarts(to) {
  const [year, month, day] = to.split("-").map(Number);
  const back = (months) => {
    const lastDay = new Date(Date.UTC(year, month - 1 - months + 1, 0)).getUTCDate();
    return iso(new Date(Date.UTC(year, month - 1 - months, Math.min(day, lastDay))));
  };
  return [
    ["1 week", iso(new Date(Date.UTC(year, month - 1, day - 7)))],
    ["1 month", back(1)],
    ["3 months", back(3)],
    ["6 months", back(6)],
    ["year to date", iso(new Date(Date.UTC(year - 1, 11, 31)))],
    ["1 year", back(12)]
  ];
}
function riskOf(series, riskFreePct = 0) {
  const aligned = align([series]);
  if ("error" in aligned) return aligned;
  const closes = aligned.columns[0];
  const dates = aligned.dates;
  if (closes.length < 2)
    return { error: `${series.label} has ${closes.length} closes; returns need at least 2` };
  if (closes.some((close) => close <= 0)) {
    return { error: `${series.label} has a close at or below zero, so its returns are not defined` };
  }
  const notes = [];
  const daily = simpleReturns(closes);
  const n = daily.length;
  const first = closes[0];
  const last = closes.at(-1);
  const from = dates[0];
  const to = dates.at(-1);
  const span = days(from, to);
  const total = last / first - 1;
  const windows = windowReturns(dates, closes);
  const volatility = n >= LEAST.volatility ? deviation(daily) * Math.sqrt(series.perYear) : null;
  const recent = daily.slice(-20);
  const volatility20 = recent.length >= LEAST.volatility ? deviation(recent) * Math.sqrt(series.perYear) : null;
  if (volatility === null)
    notes.push(
      `volatility, Sharpe and Sortino need at least ${LEAST.volatility} daily returns; there are ${n}`
    );
  const sorted = [...daily].sort((a, b) => a - b);
  const k = Math.ceil(0.05 * n);
  const tail = sorted.slice(0, k);
  const valueAtRisk = n >= LEAST.var ? -sorted[k - 1] : null;
  const shortfall = n >= LEAST.var ? -mean(tail) : null;
  if (n < LEAST.var)
    notes.push(`VaR and expected shortfall need at least ${LEAST.var} daily returns; there are ${n}`);
  else if (n < LEAST.shortfall) notes.push(`expected shortfall rests on ${k} worst days only`);
  const rfDaily = riskFreePct / 100 / series.perYear;
  const sharpe = volatility !== null && volatility > 0 ? mean(daily.map((r) => r - rfDaily)) * series.perYear / volatility : null;
  const shortfalls = daily.map((r) => Math.min(0, r - rfDaily) ** 2);
  const downside = Math.sqrt(mean(shortfalls) * series.perYear);
  const sortino = volatility !== null && downside > 0 ? mean(daily.map((r) => r - rfDaily)) * series.perYear / downside : null;
  const annualized = span >= ANNUALIZED_DAYS ? (1 + total) ** (365 / span) - 1 : null;
  const deepest = drawdown(dates, closes);
  const calmar = annualized !== null && deepest ? annualized / -deepest.depth : null;
  let best = 0;
  let worst = 0;
  daily.forEach((r, i) => {
    if (r > daily[best]) best = i;
    if (r < daily[worst]) worst = i;
    if (r <= SPLIT_LIKE) {
      notes.push(
        `the ${pct(r)} move on ${dates[i + 1]} looks like an unadjusted split or a data error; check it before relying on these figures`
      );
    }
  });
  return {
    label: series.label,
    from,
    to,
    last_close: last,
    returns: n,
    windows,
    total_return_pct: round(total * 100),
    annualized_return_pct: annualized === null ? null : round(annualized * 100),
    volatility_pct: volatility === null ? null : round(volatility * 100),
    volatility_20d_pct: volatility20 === null ? null : round(volatility20 * 100),
    max_drawdown: deepest && {
      depth_pct: round(deepest.depth * 100),
      peak: deepest.peak,
      trough: deepest.trough,
      recovered: deepest.recovered
    },
    var_95_1d_pct: valueAtRisk === null ? null : round(valueAtRisk * 100),
    shortfall_95_1d_pct: shortfall === null ? null : round(shortfall * 100),
    best_day: daily[best] > 0 ? { date: dates[best + 1], return_pct: round(daily[best] * 100) } : null,
    worst_day: daily[worst] < 0 ? { date: dates[worst + 1], return_pct: round(daily[worst] * 100) } : null,
    sharpe: sharpe === null ? null : round(sharpe, 3),
    sortino: sortino === null ? null : round(sortino, 3),
    calmar: calmar === null ? null : round(calmar, 3),
    notes
  };
}
function relativeOf(asset, benchmark, riskFreePct = 0) {
  const aligned = align([asset, benchmark]);
  if ("error" in aligned) return aligned;
  const [a, b] = aligned.columns;
  const dates = aligned.dates;
  if ([...a, ...b].some((close) => close <= 0)) {
    return { error: "a close at or below zero leaves returns undefined" };
  }
  const ra = simpleReturns(a);
  const rb = simpleReturns(b);
  const n = ra.length;
  if (n < LEAST.beta) {
    return {
      error: `${asset.label} and ${benchmark.label} share ${n} daily returns; beta needs at least ${LEAST.beta} (a longer period)`
    };
  }
  const perYear = Math.min(asset.perYear, benchmark.perYear);
  const notes = [];
  if (asset.perYear !== benchmark.perYear) {
    notes.push(
      `aligned on the ${perYear}-session calendar both trade on; a return across a gap spans several days`
    );
  }
  const ma = mean(ra);
  const mb = mean(rb);
  let cov = 0;
  let vb = 0;
  let va = 0;
  ra.forEach((x, i) => {
    const y = rb[i];
    cov += (x - ma) * (y - mb);
    vb += (y - mb) ** 2;
    va += (x - ma) ** 2;
  });
  if (vb === 0) return { error: `${benchmark.label} does not move over these dates` };
  const beta = cov / vb;
  const residuals = ra.map((x, i) => x - ma - beta * (rb[i] - mb));
  const se = Math.sqrt(residuals.reduce((sum, e) => sum + e * e, 0) / (n - 2) / vb);
  const correlation = va === 0 ? 0 : cov / Math.sqrt(va * vb);
  const rf = riskFreePct / 100 / perYear;
  const alpha = (ma - rf - beta * (mb - rf)) * perYear;
  const active = ra.map((x, i) => x - rb[i]);
  const trackingError = deviation(active) * Math.sqrt(perYear);
  const excess = windowStarts(dates.at(-1)).flatMap(([window, start]) => {
    const at = baseIndex(dates, start);
    if (at === void 0) return [];
    const assetReturn = a.at(-1) / a[at] - 1;
    const benchmarkReturn = b.at(-1) / b[at] - 1;
    return [
      {
        window,
        from: dates[at],
        asset_pct: round(assetReturn * 100),
        benchmark_pct: round(benchmarkReturn * 100),
        excess_pct: round((assetReturn - benchmarkReturn) * 100)
      }
    ];
  });
  if (riskFreePct === 0)
    notes.push(
      "with a risk-free rate of 0, alpha is the return in excess of what beta explains, not Jensen's alpha against cash"
    );
  return {
    asset: asset.label,
    benchmark: benchmark.label,
    from: dates[0],
    to: dates.at(-1),
    returns: n,
    beta: round(beta, 4),
    beta_se: round(se, 4),
    correlation: round(correlation, 4),
    r_squared: round(correlation ** 2, 4),
    alpha_pct: round(alpha * 100),
    tracking_error_pct: round(trackingError * 100),
    information_ratio: trackingError > 0 ? round(mean(active) * perYear / trackingError, 3) : null,
    excess,
    notes
  };
}
function windowReturns(dates, closes) {
  const last = closes.at(-1);
  return windowStarts(dates.at(-1)).flatMap(([window, start]) => {
    const at = baseIndex(dates, start);
    return at === void 0 ? [] : [{ window, from: dates[at], return_pct: round((last / closes[at] - 1) * 100) }];
  });
}
function baseIndex(dates, start) {
  for (let i = dates.length - 1; i >= 0; i--) if (dates[i] <= start) return i;
  return void 0;
}
function drawdown(dates, closes) {
  let peak = 0;
  let worst = { depth: 0, peak: 0, trough: 0 };
  closes.forEach((close, i) => {
    if (close > closes[peak]) peak = i;
    const depth = close / closes[peak] - 1;
    if (depth < worst.depth) worst = { depth, peak, trough: i };
  });
  if (worst.depth >= 0) return null;
  const level = closes[worst.peak];
  const back = closes.findIndex((close, i) => i > worst.trough && close >= level);
  return {
    depth: worst.depth,
    peak: dates[worst.peak],
    trough: dates[worst.trough],
    recovered: back < 0 ? null : dates[back]
  };
}
function mean(values) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function deviation(values) {
  const m = mean(values);
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1));
}
function days(from, to) {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5;
}
function iso(date) {
  return date.toISOString().slice(0, 10);
}
function pct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

// vendor/munder-difflin/src/shared/redactSecrets.ts
function redactSecrets(text) {
  if (typeof text !== "string" || !text) return typeof text === "string" ? text : "";
  let s = text;
  s = s.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, "[redacted]");
  s = s.replace(/\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}/g, "[redacted]");
  s = s.replace(
    /(?:sk-(?:ant-)?[A-Za-z0-9_-]{16,}|xox[bpaors]-[A-Za-z0-9-]{10,}|xapp-[A-Za-z0-9-]{10,}|gh[posru]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,})/g,
    "[redacted]"
  );
  s = s.replace(/\b(bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [redacted]");
  s = s.replace(
    /\b((?:[a-z0-9]+[_-])*(?:api[_-]?key|secret[_-]?access[_-]?key|secret|token|password|passwd|pwd|access[_-]?token|refresh[_-]?token|client[_-]?secret|signing[_-]?secret|webhook[_-]?secret|auth[_-]?token|bot[_-]?token|private[_-]?key))["']?(\s*[:=]\s*)(["']?)[^\s"',}]{6,}\3/gi,
    (_m, k) => `${k}=[redacted]`
  );
  s = s.replace(/(?<![A-Za-z0-9_-])(?:sk-(?:ant-)?|xox[bpaors]-|xapp-|gh[posru]_|github_pat_|AKIA|AIza|eyJ)[A-Za-z0-9_-]{4,}$/, "[redacted]");
  return s;
}

// scripts/app-build/shims/node-crypto.js
function createHash() {
  let data = "";
  return {
    update(s) {
      data += String(s);
      return this;
    },
    digest() {
      let h = 0xcbf29ce484222325n;
      const p = 0x100000001b3n;
      for (const b of new TextEncoder().encode(data)) {
        h ^= BigInt(b);
        h = h * p & 0xffffffffffffffffn;
      }
      return h.toString(16).padStart(16, "0");
    }
  };
}

// vendor/munder-difflin/src/main/tokenUsage.ts
var QUARTER = 15 * 6e4;
var KEEP_MS = 33 * 24 * 36e5;
function workTokens(s) {
  const n = (x) => typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0;
  return n(s.input) + n(s.output) + n(s.cacheCreation);
}

// vendor/munder-difflin/src/main/breaker.ts
var LEVELS = ["healthy", "steering", "constrained", "stopped"];
var rank = (l) => LEVELS.indexOf(l);
var actionFor = (l) => l === "steering" ? "steer" : l === "constrained" ? "constrain" : l === "stopped" ? "stop" : "none";
var DEFAULTS = {
  enabled: true,
  hardStop: false,
  repeatedToolLimit: 8,
  errorStormLimit: 5,
  tokenVelocityPerMin: 6e4
  // output tokens/min — coarse backstop, deliberately high
};
var COMPACT_GRACE_MS = 5 * 6e4;
var POST_COMPACT_GRACE_MS = 9e4;
var PROGRESS_TOOL_WINDOW_MS = 3e5;
var NO_PROGRESS_BEATS = 2;
var STALE_EVIDENCE_MS = PROGRESS_TOOL_WINDOW_MS;
var RESEND_COOLDOWN_MS = 10 * 6e4;
var CircuitBreaker = class {
  constructor(getConfig) {
    this.getConfig = getConfig;
  }
  agents = /* @__PURE__ */ new Map();
  cfg() {
    const c = this.getConfig() ?? {};
    return {
      enabled: c.enabled ?? DEFAULTS.enabled,
      hardStop: c.hardStop ?? DEFAULTS.hardStop,
      repeatedToolLimit: c.repeatedToolLimit ?? DEFAULTS.repeatedToolLimit,
      errorStormLimit: c.errorStormLimit ?? DEFAULTS.errorStormLimit,
      tokenVelocityPerMin: c.tokenVelocityPerMin ?? DEFAULTS.tokenVelocityPerMin,
      costCapUsd: c.costCapUsd,
      agentTokenCaps: c.agentTokenCaps
    };
  }
  get(agentId) {
    let s = this.agents.get(agentId);
    if (!s) {
      s = {
        level: "healthy",
        reason: "",
        lastSample: null,
        repeatKey: null,
        repeatCount: 0,
        errorCount: 0,
        compactingUntil: 0,
        lastDistinctToolAt: 0,
        lastUserPromptAt: 0,
        noProgressBeats: 0,
        lastNoProgressAt: 0,
        lastRepeatAt: 0,
        loopJudged: 0,
        lastErrorAt: 0,
        errorJudged: 0,
        lastSampleAt: 0,
        lastSteerAt: Number.NEGATIVE_INFINITY,
        lastConstrainAt: Number.NEGATIVE_INFINITY
      };
      this.agents.set(agentId, s);
    }
    return s;
  }
  /** Drop all state for an agent (call on archive/kill so it can't leak/zombie). */
  forget(agentId) {
    this.agents.delete(agentId);
  }
  /** Current breaker level for an agent (for the live fleet snapshot). */
  levelFor(agentId) {
    return this.agents.get(agentId)?.level ?? "healthy";
  }
  // ── event-driven inputs (fed by HookServer) ──────────────────────────────
  /** A tool call ran. A NEW (name+input) key counts as forward progress (resets
   *  the repeat + error counters and stamps the distinct-tool clock the
   *  no-progress arm reads); the SAME key in a row is the loop signal. */
  recordToolUse(agentId, toolName, toolInput, now = Date.now()) {
    const s = this.get(agentId);
    const key = this.toolKey(toolName, toolInput);
    s.lastRepeatAt = now;
    if (key === s.repeatKey) {
      s.repeatCount += 1;
    } else {
      s.repeatKey = key;
      s.repeatCount = 1;
      s.loopJudged = 0;
      s.errorCount = 0;
      s.errorJudged = 0;
      s.lastDistinctToolAt = now;
    }
  }
  /** An api_error / retry occurred (no forward progress). */
  recordError(agentId, now = Date.now()) {
    const s = this.get(agentId);
    s.errorCount += 1;
    s.lastErrorAt = now;
  }
  /** A human submitted a prompt to this agent (UserPromptSubmit hook). Stamps
   *  the conversation progress clock the no-progress arm reads (#376). Only
   *  that arm gains a way to see this work — the loop, error-storm, velocity
   *  and cap arms are unchanged. */
  recordUserPrompt(agentId, now = Date.now()) {
    this.get(agentId).lastUserPromptAt = now;
  }
  /** Compaction started (PreCompact hook). Exempt the Δoutput-based trips —
   *  compaction burns output tokens while touching no coordination file, which
   *  is exactly the false-positive shape of upstream issue #109 (the harness's
   *  own auto-compact mission tripping its own breaker on idle agents). */
  recordCompactStart(agentId, now = Date.now()) {
    this.get(agentId).compactingUntil = now + COMPACT_GRACE_MS;
  }
  /** Compaction finished (PostCompact, or any SessionStart). Shortens the
   *  exemption to a trailing grace — the burst still lands in the next beat's
   *  cumulative diff. A no-op when no compaction is in flight, so a plain
   *  session start never grants an exemption. */
  recordCompactEnd(agentId, now = Date.now()) {
    const s = this.get(agentId);
    if (s.compactingUntil > now) s.compactingUntil = now + POST_COMPACT_GRACE_MS;
  }
  toolKey(toolName, toolInput) {
    let inp = "";
    try {
      inp = JSON.stringify(toolInput, (_k, v) => typeof v === "string" && v.length > 4096 ? v.slice(0, 4096) : v) ?? "";
    } catch {
      inp = String(toolInput);
    }
    return `${toolName ?? "?"}:${createHash("sha256").update(inp).digest("hex")}`;
  }
  // ── periodic evaluation (called by the heartbeat beat) ────────────────────
  /** Evaluate every agent for this beat and return a decision per agent. The
   *  caller emits each state (keeps the dashboard live) and enforces `action`
   *  when present. */
  tick(inputs, nowMs) {
    const cfg = this.cfg();
    const decisions = [];
    if (!cfg.enabled) {
      for (const { agentId } of inputs) {
        const s = this.get(agentId);
        const changed = s.level !== "healthy";
        s.level = "healthy";
        s.reason = "";
        decisions.push({ state: { agentId, level: "healthy", reason: "", ts: nowMs }, action: "none", changed });
      }
      return decisions;
    }
    let topSpender = null;
    if (typeof cfg.costCapUsd === "number" && cfg.costCapUsd > 0) {
      let total = 0;
      let max = -1;
      for (const i of inputs) {
        const usd = i.sample?.usd ?? 0;
        total += usd;
        if (usd > max) {
          max = usd;
          topSpender = i.agentId;
        }
      }
      if (total <= cfg.costCapUsd) topSpender = null;
    }
    for (const input of inputs) {
      const s = this.get(input.agentId);
      const trip = this.evaluate(
        input,
        s,
        cfg,
        nowMs,
        input.agentId === topSpender,
        cfg.costCapUsd
      );
      if (input.sample) {
        s.lastSample = input.sample;
        s.lastSampleAt = nowMs;
      }
      const ceiling = cfg.hardStop ? "stopped" : "constrained";
      let target = s.level;
      if (trip.tripping) {
        target = LEVELS[Math.min(rank(s.level) + 1, rank(ceiling))];
      } else if (!trip.holding) {
        target = LEVELS[Math.max(rank(s.level) - 1, 0)];
      }
      const changed = target !== s.level;
      const escalated = rank(target) > rank(s.level);
      s.level = target;
      s.reason = trip.tripping ? trip.reason : changed ? "recovering \u2014 signals cleared" : s.reason;
      let action = escalated ? actionFor(target) : "none";
      if (action === "steer") {
        if (nowMs - s.lastSteerAt < RESEND_COOLDOWN_MS) action = "none";
        else s.lastSteerAt = nowMs;
      } else if (action === "constrain") {
        if (nowMs - s.lastConstrainAt < RESEND_COOLDOWN_MS) action = "none";
        else s.lastConstrainAt = nowMs;
      }
      decisions.push({
        state: { agentId: input.agentId, level: target, reason: s.reason, ts: nowMs, ...trip.tripping && trip.cause ? { cause: trip.cause } : {} },
        action,
        changed
      });
    }
    return decisions;
  }
  /** Pure trip evaluation for one agent given its signals + remembered baseline. */
  evaluate(input, s, cfg, nowMs, isTopSpender, costCapUsd) {
    let holding = false;
    if (s.repeatCount >= cfg.repeatedToolLimit) {
      if (s.repeatCount > s.loopJudged) {
        s.loopJudged = s.repeatCount;
        return { tripping: true, reason: `looping: ${s.repeatCount}\xD7 identical tool call (${s.repeatKey?.split(":")[0] ?? "?"})`, cause: "repeat_loop" };
      }
      if (nowMs - s.lastRepeatAt < STALE_EVIDENCE_MS) holding = true;
      else {
        s.repeatCount = 0;
        s.loopJudged = 0;
      }
    }
    if (s.errorCount >= cfg.errorStormLimit) {
      if (s.errorCount > s.errorJudged) {
        s.errorJudged = s.errorCount;
        return { tripping: true, reason: `error storm: ${s.errorCount} consecutive api errors/retries`, cause: "other" };
      }
      if (nowMs - s.lastErrorAt < STALE_EVIDENCE_MS) holding = true;
      else {
        s.errorCount = 0;
        s.errorJudged = 0;
      }
    }
    if (input.limitReason) return { tripping: true, reason: input.limitReason, cause: "spend" };
    const perAgentCap = cfg.agentTokenCaps?.[input.agentId];
    if (typeof perAgentCap === "number" && perAgentCap > 0 && input.sample) {
      const work = workTokens(input.sample);
      if (work > perAgentCap) {
        return { tripping: true, reason: `token limit: ${work.toLocaleString()} work tokens over the agent cap of ${perAgentCap.toLocaleString()}`, cause: "spend" };
      }
    }
    if (isTopSpender && typeof costCapUsd === "number") {
      return { tripping: true, reason: `cost cap: floor total over $${costCapUsd} (top spender $${(input.sample?.usd ?? 0).toFixed(2)})`, cause: "spend" };
    }
    if (input.sample && s.lastSample && nowMs >= s.compactingUntil) {
      const dOut = input.sample.output - s.lastSample.output;
      const dMin = Math.max(input.sample.ts - s.lastSample.ts, nowMs - s.lastSampleAt) / 6e4;
      if (dOut > 0 && dMin > 0) {
        const velocity = dOut / dMin;
        if (velocity > cfg.tokenVelocityPerMin) {
          return { tripping: true, reason: `token velocity ${Math.round(velocity)}/min > ${cfg.tokenVelocityPerMin}/min`, cause: "spend" };
        }
        const toolActive = nowMs - s.lastDistinctToolAt < PROGRESS_TOOL_WINDOW_MS;
        const workActive = typeof input.lastWorkAt === "number" && input.lastWorkAt > 0 && nowMs - input.lastWorkAt < PROGRESS_TOOL_WINDOW_MS;
        const humanActive = nowMs - s.lastUserPromptAt < PROGRESS_TOOL_WINDOW_MS;
        if (!input.progressing && !toolActive && !workActive && !humanActive) {
          if (nowMs - s.lastNoProgressAt > PROGRESS_TOOL_WINDOW_MS) s.noProgressBeats = 0;
          s.lastNoProgressAt = nowMs;
          s.noProgressBeats += 1;
          if (s.noProgressBeats >= NO_PROGRESS_BEATS) {
            return { tripping: true, reason: "no-progress: generating tokens without coordinating (stale log/files)", cause: "no_progress" };
          }
        } else {
          s.noProgressBeats = 0;
        }
      }
    }
    return { tripping: false, reason: "", holding };
  }
};

// vendor/munder-difflin/src/shared/humanAsk.ts
function isDoneCard(card) {
  return card?.status === "done";
}
function askClosed(e) {
  return typeof e.a === "string" && e.a !== "" || typeof e.dismissedAt === "string" && e.dismissedAt !== "";
}
function openQuestion(card) {
  if (isDoneCard(card)) return void 0;
  const qa = card?.humanQA;
  if (!Array.isArray(qa)) return void 0;
  for (let i = qa.length - 1; i >= 0; i--) {
    const e = qa[i];
    if (e && typeof e.q === "string" && !askClosed(e)) return e;
  }
  return void 0;
}
function waitsOnHuman(card) {
  return !!openQuestion(card);
}

// vendor/munder-difflin/src/shared/retention.ts
var FRESH_FLOOR_MS = 6e4;
var RETENTION_POLICIES = {
  costLedger: {
    id: "costLedger",
    label: "Cost ledger",
    kind: "bytes",
    max: 4 * 1024 * 1024,
    why: "costLifetime.ts folds at most 8 MB per pass, so a ledger kept under that always ends up behind the folder saved offset and it refolds from zero instead of reading shifted bytes; lifetime spend survives the trim exactly because the carry lines below preserve it, so the only thing this cap costs is per beat detail that nothing reads."
  },
  hiveLog: {
    id: "hiveLog",
    label: "Hive event log",
    kind: "bytes",
    max: 4 * 1024 * 1024,
    why: "logTail reads the WHOLE file synchronously and the heartbeat calls it on every beat, so the cap is what the main process can afford to re read on a timer rather than what a person might like to browse; 4 MB is roughly 25,000 events, about a week of a busy floor."
  },
  rosterBackups: {
    id: "rosterBackups",
    label: "Roster backups",
    kind: "count",
    max: 50,
    keepDailyDays: 30,
    minAgeMs: FRESH_FLOOR_MS,
    why: "A roster is restored either within minutes of a bad write or from the day something went missing, so keep every backup of the current session plus one per day for a month: at most 80 files instead of the thousands a busy day produces."
  },
  messageArchive: {
    id: "messageArchive",
    label: "Handled messages",
    kind: "count",
    max: 500,
    minAgeMs: FRESH_FLOOR_MS,
    why: "voiceMessages parses every file in inbox/.done and outbox/.sent on every Inbox open and then shows at most 200, so the cap is what main can afford to re read: 500 per folder per agent is more than the surface can ever display."
  },
  spawnRequests: {
    id: "spawnRequests",
    label: "Spawn requests",
    kind: "count",
    max: 200,
    minAgeMs: FRESH_FLOOR_MS,
    why: "Nothing reads a request after the worker starts; the folders exist only so a request is never processed twice, and 200 is enough for a person to see what was asked for recently."
  },
  tasksArchive: {
    id: "tasksArchive",
    label: "Archived cards",
    kind: "count",
    max: 1e3,
    why: "The Archived chip is a list a person scans, and 1000 cards is more than a year of a busy board; this is where the hourly hygiene sweep PUTS what it removes, so without a cap the bloat only moves."
  },
  boardArchive: {
    id: "boardArchive",
    label: "Board archive",
    kind: "bytes",
    max: 2 * 1024 * 1024,
    why: "Each entry is a whole copy of board.md, so this is counted in copies rather than cards: 2 MB is roughly 40 full boards, by which point the oldest copy has been superseded dozens of times."
  },
  memoryBackups: {
    id: "memoryBackups",
    label: "Memory backups",
    kind: "count",
    max: 50,
    minAgeMs: FRESH_FLOOR_MS,
    why: "A memory backup is read when a move out of memory.md went wrong, which is noticed within a day or two; 50 stamps is every move of the last week on a floor of ten agents whose memory is trimmed daily."
  },
  commandHistory: {
    id: "commandHistory",
    label: "Command history",
    kind: "count",
    max: 5e3,
    why: "listHistory clamps any request to 1000 rows, so 5000 is five times the deepest page the UI can ask for and still bounds the table at a few megabytes of SQLite."
  }
};
var COMMAND_HISTORY_LIMIT = RETENTION_POLICIES.commandHistory.max;
function planTrim(lines, policy) {
  const total = lines.reduce((n, l) => n + Math.max(0, l.bytes), 0);
  if (lines.length === 0) return { drop: 0, keep: 0, keepFromByte: 0, bytesDropped: 0, bytesKept: 0 };
  let keep;
  if (policy.kind === "count") {
    keep = Math.min(lines.length, Math.max(1, Math.floor(policy.max)));
  } else {
    let acc = 0;
    keep = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const b = Math.max(0, lines[i].bytes);
      if (keep > 0 && acc + b > policy.max) break;
      acc += b;
      keep++;
    }
  }
  const drop = lines.length - keep;
  let bytesDropped = 0;
  for (let i = 0; i < drop; i++) bytesDropped += Math.max(0, lines[i].bytes);
  return { drop, keep, keepFromByte: bytesDropped, bytesDropped, bytesKept: total - bytesDropped };
}
export {
  CircuitBreaker,
  INDICATOR_NAMES,
  askClosed,
  crossingsOf,
  factsOf,
  indicatorsOf,
  openQuestion,
  planTrim,
  redactSecrets,
  relativeOf,
  riskOf,
  waitsOnHuman
};
