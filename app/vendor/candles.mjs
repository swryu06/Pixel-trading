// technicalindicators v3.1.0 (MIT · Copyright (c) 2016 Anand Aravindan · technicalindicators-LICENSE) — 📐 v196 캔들 패턴 판별만 묶음
// esbuild 로 lib/candlestick/*.js 만 묶음 · tfjs·model.bin·predictPattern 없음 · 원본 코드 그대로
// technicalindicators/lib/candlestick/CandlestickFinder.js
var CandlestickFinder = class {
  constructor() {
  }
  approximateEqual(a, b) {
    let left = parseFloat(Math.abs(a - b).toPrecision(4)) * 1;
    let right = parseFloat((a * 1e-3).toPrecision(4)) * 1;
    return left <= right;
  }
  logic(data) {
    throw "this has to be implemented";
  }
  getAllPatternIndex(data) {
    if (data.close.length < this.requiredCount) {
      console.warn("Data count less than data required for the strategy ", this.name);
      return [];
    }
    if (data.reversedInput) {
      data.open.reverse();
      data.high.reverse();
      data.low.reverse();
      data.close.reverse();
    }
    let strategyFn = this.logic;
    return this._generateDataForCandleStick(data).map((current, index) => {
      return strategyFn.call(this, current) ? index : void 0;
    }).filter((hasIndex) => {
      return hasIndex;
    });
  }
  hasPattern(data) {
    if (data.close.length < this.requiredCount) {
      console.warn("Data count less than data required for the strategy ", this.name);
      return false;
    }
    if (data.reversedInput) {
      data.open.reverse();
      data.high.reverse();
      data.low.reverse();
      data.close.reverse();
    }
    let strategyFn = this.logic;
    return strategyFn.call(this, this._getLastDataForCandleStick(data));
  }
  _getLastDataForCandleStick(data) {
    let requiredCount = this.requiredCount;
    if (data.close.length === requiredCount) {
      return data;
    } else {
      let returnVal = {
        open: [],
        high: [],
        low: [],
        close: []
      };
      let i = 0;
      let index = data.close.length - requiredCount;
      while (i < requiredCount) {
        returnVal.open.push(data.open[index + i]);
        returnVal.high.push(data.high[index + i]);
        returnVal.low.push(data.low[index + i]);
        returnVal.close.push(data.close[index + i]);
        i++;
      }
      return returnVal;
    }
  }
  _generateDataForCandleStick(data) {
    let requiredCount = this.requiredCount;
    let generatedData = data.close.map(function(currentData, index) {
      let i = 0;
      let returnVal = {
        open: [],
        high: [],
        low: [],
        close: []
      };
      while (i < requiredCount) {
        returnVal.open.push(data.open[index + i]);
        returnVal.high.push(data.high[index + i]);
        returnVal.low.push(data.low[index + i]);
        returnVal.close.push(data.close[index + i]);
        i++;
      }
      return returnVal;
    }).filter((val, index) => {
      return index <= data.close.length - requiredCount;
    });
    return generatedData;
  }
};

// technicalindicators/lib/candlestick/Doji.js
var Doji = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "Doji";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isOpenEqualsClose = this.approximateEqual(daysOpen, daysClose);
    let isHighEqualsOpen = isOpenEqualsClose && this.approximateEqual(daysOpen, daysHigh);
    let isLowEqualsClose = isOpenEqualsClose && this.approximateEqual(daysClose, daysLow);
    return isOpenEqualsClose && isHighEqualsOpen == isLowEqualsClose;
  }
};
function doji(data) {
  return new Doji().hasPattern(data);
}

// technicalindicators/lib/candlestick/AbandonedBaby.js
var AbandonedBaby = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "AbandonedBaby";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let isFirstBearish = firstdaysClose < firstdaysOpen;
    let dojiExists = new Doji().hasPattern({
      "open": [seconddaysOpen],
      "close": [seconddaysClose],
      "high": [seconddaysHigh],
      "low": [seconddaysLow]
    });
    let gapExists = seconddaysHigh < firstdaysLow && thirddaysLow > seconddaysHigh && thirddaysClose > thirddaysOpen;
    let isThirdBullish = thirddaysHigh < firstdaysOpen;
    return isFirstBearish && dojiExists && gapExists && isThirdBullish;
  }
};
function abandonedbaby(data) {
  return new AbandonedBaby().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishEngulfingPattern.js
var BearishEngulfingPattern = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BearishEngulfingPattern";
    this.requiredCount = 2;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let isBearishEngulfing = firstdaysClose > firstdaysOpen && firstdaysOpen < seconddaysOpen && firstdaysClose < seconddaysOpen && firstdaysOpen > seconddaysClose;
    return isBearishEngulfing;
  }
};
function bearishengulfingpattern(data) {
  return new BearishEngulfingPattern().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishHammerStick.js
var BearishHammerStick = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BearishHammerStick";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isBearishHammer = daysOpen > daysClose;
    isBearishHammer = isBearishHammer && this.approximateEqual(daysOpen, daysHigh);
    isBearishHammer = isBearishHammer && daysOpen - daysClose <= 2 * (daysClose - daysLow);
    return isBearishHammer;
  }
};
function bearishhammerstick(data) {
  return new BearishHammerStick().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishHarami.js
var BearishHarami = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 2;
    this.name = "BearishHarami";
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let isBearishHaramiPattern = firstdaysOpen < seconddaysOpen && firstdaysClose > seconddaysOpen && firstdaysClose > seconddaysClose && firstdaysOpen < seconddaysLow && firstdaysHigh > seconddaysHigh;
    return isBearishHaramiPattern;
  }
};
function bearishharami(data) {
  return new BearishHarami().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishHaramiCross.js
var BearishHaramiCross = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 2;
    this.name = "BearishHaramiCross";
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let isBearishHaramiCrossPattern = firstdaysOpen < seconddaysOpen && firstdaysClose > seconddaysOpen && firstdaysClose > seconddaysClose && firstdaysOpen < seconddaysLow && firstdaysHigh > seconddaysHigh;
    let isSecondDayDoji = this.approximateEqual(seconddaysOpen, seconddaysClose);
    return isBearishHaramiCrossPattern && isSecondDayDoji;
  }
};
function bearishharamicross(data) {
  return new BearishHaramiCross().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishInvertedHammerStick.js
var BearishInvertedHammerStick = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BearishInvertedHammerStick";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isBearishInvertedHammer = daysOpen > daysClose;
    isBearishInvertedHammer = isBearishInvertedHammer && this.approximateEqual(daysClose, daysLow);
    isBearishInvertedHammer = isBearishInvertedHammer && daysOpen - daysClose <= 2 * (daysHigh - daysOpen);
    return isBearishInvertedHammer;
  }
};
function bearishinvertedhammerstick(data) {
  return new BearishInvertedHammerStick().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishMarubozu.js
var BearishMarubozu = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BearishMarubozu";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isBearishMarbozu = this.approximateEqual(daysOpen, daysHigh) && this.approximateEqual(daysLow, daysClose) && daysOpen > daysClose && daysOpen > daysLow;
    return isBearishMarbozu;
  }
};
function bearishmarubozu(data) {
  return new BearishMarubozu().hasPattern(data);
}

// technicalindicators/lib/candlestick/BearishSpinningTop.js
var BearishSpinningTop = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BearishSpinningTop";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let bodyLength = Math.abs(daysClose - daysOpen);
    let upperShadowLength = Math.abs(daysHigh - daysOpen);
    let lowerShadowLength = Math.abs(daysHigh - daysLow);
    let isBearishSpinningTop = bodyLength < upperShadowLength && bodyLength < lowerShadowLength;
    return isBearishSpinningTop;
  }
};
function bearishspinningtop(data) {
  return new BearishSpinningTop().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishEngulfingPattern.js
var BullishEngulfingPattern = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BullishEngulfingPattern";
    this.requiredCount = 2;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let isBullishEngulfing = firstdaysClose < firstdaysOpen && firstdaysOpen > seconddaysOpen && firstdaysClose > seconddaysOpen && firstdaysOpen < seconddaysClose;
    return isBullishEngulfing;
  }
};
function bullishengulfingpattern(data) {
  return new BullishEngulfingPattern().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishHammerStick.js
var BullishHammerStick = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BullishHammerStick";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isBullishHammer = daysClose > daysOpen;
    isBullishHammer = isBullishHammer && this.approximateEqual(daysClose, daysHigh);
    isBullishHammer = isBullishHammer && daysClose - daysOpen <= 2 * (daysOpen - daysLow);
    return isBullishHammer;
  }
};
function bullishhammerstick(data) {
  return new BullishHammerStick().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishHarami.js
var BullishHarami = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 2;
    this.name = "BullishHarami";
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let isBullishHaramiPattern = firstdaysOpen > seconddaysOpen && firstdaysClose < seconddaysOpen && firstdaysClose < seconddaysClose && firstdaysOpen > seconddaysLow && firstdaysHigh > seconddaysHigh;
    return isBullishHaramiPattern;
  }
};
function bullishharami(data) {
  return new BullishHarami().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishHaramiCross.js
var BullishHaramiCross = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 2;
    this.name = "BullishHaramiCross";
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let isBullishHaramiCrossPattern = firstdaysOpen > seconddaysOpen && firstdaysClose < seconddaysOpen && firstdaysClose < seconddaysClose && firstdaysOpen > seconddaysLow && firstdaysHigh > seconddaysHigh;
    let isSecondDayDoji = this.approximateEqual(seconddaysOpen, seconddaysClose);
    return isBullishHaramiCrossPattern && isSecondDayDoji;
  }
};
function bullishharamicross(data) {
  return new BullishHaramiCross().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishInvertedHammerStick.js
var BullishInvertedHammerStick = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BullishInvertedHammerStick";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isBullishInvertedHammer = daysClose > daysOpen;
    isBullishInvertedHammer = isBullishInvertedHammer && this.approximateEqual(daysOpen, daysLow);
    isBullishInvertedHammer = isBullishInvertedHammer && daysClose - daysOpen <= 2 * (daysHigh - daysClose);
    return isBullishInvertedHammer;
  }
};
function bullishinvertedhammerstick(data) {
  return new BullishInvertedHammerStick().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishMarubozu.js
var BullishMarubozu = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BullishMarubozu";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isBullishMarbozu = this.approximateEqual(daysClose, daysHigh) && this.approximateEqual(daysLow, daysOpen) && daysOpen < daysClose && daysOpen < daysHigh;
    return isBullishMarbozu;
  }
};
function bullishmarubozu(data) {
  return new BullishMarubozu().hasPattern(data);
}

// technicalindicators/lib/candlestick/BullishSpinningTop.js
var BullishSpinningTop = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "BullishSpinningTop";
    this.requiredCount = 1;
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let bodyLength = Math.abs(daysClose - daysOpen);
    let upperShadowLength = Math.abs(daysHigh - daysClose);
    let lowerShadowLength = Math.abs(daysOpen - daysLow);
    let isBullishSpinningTop = bodyLength < upperShadowLength && bodyLength < lowerShadowLength;
    return isBullishSpinningTop;
  }
};
function bullishspinningtop(data) {
  return new BullishSpinningTop().hasPattern(data);
}

// technicalindicators/lib/candlestick/DarkCloudCover.js
var DarkCloudCover = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "DarkCloudCover";
    this.requiredCount = 2;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let firstdayMidpoint = (firstdaysClose + firstdaysOpen) / 2;
    let isFirstBullish = firstdaysClose > firstdaysOpen;
    let isSecondBearish = seconddaysClose < seconddaysOpen;
    let isDarkCloudPattern = seconddaysOpen > firstdaysHigh && seconddaysClose < firstdayMidpoint && seconddaysClose > firstdaysOpen;
    return isFirstBullish && isSecondBearish && isDarkCloudPattern;
  }
};
function darkcloudcover(data) {
  return new DarkCloudCover().hasPattern(data);
}

// technicalindicators/lib/candlestick/DownsideTasukiGap.js
var DownsideTasukiGap = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 3;
    this.name = "DownsideTasukiGap";
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let isFirstBearish = firstdaysClose < firstdaysOpen;
    let isSecondBearish = seconddaysClose < seconddaysOpen;
    let isThirdBullish = thirddaysClose > thirddaysOpen;
    let isFirstGapExists = seconddaysHigh < firstdaysLow;
    let isDownsideTasukiGap = seconddaysOpen > thirddaysOpen && seconddaysClose < thirddaysOpen && thirddaysClose > seconddaysOpen && thirddaysClose < firstdaysClose;
    return isFirstBearish && isSecondBearish && isThirdBullish && isFirstGapExists && isDownsideTasukiGap;
  }
};
function downsidetasukigap(data) {
  return new DownsideTasukiGap().hasPattern(data);
}

// technicalindicators/lib/candlestick/DragonFlyDoji.js
var DragonFlyDoji = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 1;
    this.name = "DragonFlyDoji";
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isOpenEqualsClose = this.approximateEqual(daysOpen, daysClose);
    let isHighEqualsOpen = isOpenEqualsClose && this.approximateEqual(daysOpen, daysHigh);
    let isLowEqualsClose = isOpenEqualsClose && this.approximateEqual(daysClose, daysLow);
    return isOpenEqualsClose && isHighEqualsOpen && !isLowEqualsClose;
  }
};
function dragonflydoji(data) {
  return new DragonFlyDoji().hasPattern(data);
}

// technicalindicators/lib/candlestick/EveningDojiStar.js
var EveningDojiStar = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "EveningDojiStar";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let firstdaysMidpoint = (firstdaysOpen + firstdaysClose) / 2;
    let isFirstBullish = firstdaysClose > firstdaysOpen;
    let dojiExists = new Doji().hasPattern({
      "open": [seconddaysOpen],
      "close": [seconddaysClose],
      "high": [seconddaysHigh],
      "low": [seconddaysLow]
    });
    let isThirdBearish = thirddaysOpen > thirddaysClose;
    let gapExists = seconddaysHigh > firstdaysHigh && seconddaysLow > firstdaysHigh && thirddaysOpen < seconddaysLow && seconddaysClose > thirddaysOpen;
    let doesCloseBelowFirstMidpoint = thirddaysClose < firstdaysMidpoint;
    return isFirstBullish && dojiExists && gapExists && isThirdBearish && doesCloseBelowFirstMidpoint;
  }
};
function eveningdojistar(data) {
  return new EveningDojiStar().hasPattern(data);
}

// technicalindicators/lib/candlestick/EveningStar.js
var EveningStar = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "EveningStar";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let firstdaysMidpoint = (firstdaysOpen + firstdaysClose) / 2;
    let isFirstBullish = firstdaysClose > firstdaysOpen;
    let isSmallBodyExists = firstdaysHigh < seconddaysLow && firstdaysHigh < seconddaysHigh;
    let isThirdBearish = thirddaysOpen > thirddaysClose;
    let gapExists = seconddaysHigh > firstdaysHigh && seconddaysLow > firstdaysHigh && thirddaysOpen < seconddaysLow && seconddaysClose > thirddaysOpen;
    let doesCloseBelowFirstMidpoint = thirddaysClose < firstdaysMidpoint;
    return isFirstBullish && isSmallBodyExists && gapExists && isThirdBearish && doesCloseBelowFirstMidpoint;
  }
};
function eveningstar(data) {
  return new EveningStar().hasPattern(data);
}

// technicalindicators/lib/candlestick/GraveStoneDoji.js
var GraveStoneDoji = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 1;
    this.name = "GraveStoneDoji";
  }
  logic(data) {
    let daysOpen = data.open[0];
    let daysClose = data.close[0];
    let daysHigh = data.high[0];
    let daysLow = data.low[0];
    let isOpenEqualsClose = this.approximateEqual(daysOpen, daysClose);
    let isHighEqualsOpen = isOpenEqualsClose && this.approximateEqual(daysOpen, daysHigh);
    let isLowEqualsClose = isOpenEqualsClose && this.approximateEqual(daysClose, daysLow);
    return isOpenEqualsClose && isLowEqualsClose && !isHighEqualsOpen;
  }
};
function gravestonedoji(data) {
  return new GraveStoneDoji().hasPattern(data);
}

// technicalindicators/lib/config.js
var config = {};
function getConfig(key) {
  return config[key];
}

// technicalindicators/lib/Utils/NumberFormatter.js
function format(v) {
  let precision = getConfig("precision");
  if (precision) {
    return parseFloat(v.toPrecision(precision));
  }
  return v;
}

// technicalindicators/lib/indicator/indicator.js
var Indicator = class {
  constructor(input) {
    this.format = input.format || format;
  }
  static reverseInputs(input) {
    if (input.reversedInput) {
      input.values ? input.values.reverse() : void 0;
      input.open ? input.open.reverse() : void 0;
      input.high ? input.high.reverse() : void 0;
      input.low ? input.low.reverse() : void 0;
      input.close ? input.close.reverse() : void 0;
      input.volume ? input.volume.reverse() : void 0;
      input.timestamp ? input.timestamp.reverse() : void 0;
    }
  }
  getResult() {
    return this.result;
  }
};

// technicalindicators/lib/Utils/AverageLoss.js
var AverageLoss = class extends Indicator {
  constructor(input) {
    super(input);
    let values = input.values;
    let period = input.period;
    let format2 = this.format;
    this.generator = function* (period2) {
      var currentValue = yield;
      var counter = 1;
      var lossSum = 0;
      var avgLoss;
      var loss;
      var lastValue = currentValue;
      currentValue = yield;
      while (true) {
        loss = lastValue - currentValue;
        loss = loss > 0 ? loss : 0;
        if (loss > 0) {
          lossSum = lossSum + loss;
        }
        if (counter < period2) {
          counter++;
        } else if (avgLoss === void 0) {
          avgLoss = lossSum / period2;
        } else {
          avgLoss = (avgLoss * (period2 - 1) + loss) / period2;
        }
        lastValue = currentValue;
        avgLoss = avgLoss !== void 0 ? format2(avgLoss) : void 0;
        currentValue = yield avgLoss;
      }
    }(period);
    this.generator.next();
    this.result = [];
    values.forEach((tick) => {
      var result = this.generator.next(tick);
      if (result.value !== void 0) {
        this.result.push(result.value);
      }
    });
  }
  nextValue(price) {
    return this.generator.next(price).value;
  }
};
AverageLoss.calculate = averageloss;
function averageloss(input) {
  Indicator.reverseInputs(input);
  var result = new AverageLoss(input).result;
  if (input.reversedInput) {
    result.reverse();
  }
  Indicator.reverseInputs(input);
  return result;
}

// technicalindicators/lib/Utils/AverageGain.js
var AverageGain = class extends Indicator {
  constructor(input) {
    super(input);
    let values = input.values;
    let period = input.period;
    let format2 = this.format;
    this.generator = function* (period2) {
      var currentValue = yield;
      var counter = 1;
      var gainSum = 0;
      var avgGain;
      var gain;
      var lastValue = currentValue;
      currentValue = yield;
      while (true) {
        gain = currentValue - lastValue;
        gain = gain > 0 ? gain : 0;
        if (gain > 0) {
          gainSum = gainSum + gain;
        }
        if (counter < period2) {
          counter++;
        } else if (avgGain === void 0) {
          avgGain = gainSum / period2;
        } else {
          avgGain = (avgGain * (period2 - 1) + gain) / period2;
        }
        lastValue = currentValue;
        avgGain = avgGain !== void 0 ? format2(avgGain) : void 0;
        currentValue = yield avgGain;
      }
    }(period);
    this.generator.next();
    this.result = [];
    values.forEach((tick) => {
      var result = this.generator.next(tick);
      if (result.value !== void 0) {
        this.result.push(result.value);
      }
    });
  }
  nextValue(price) {
    return this.generator.next(price).value;
  }
};
AverageGain.calculate = averagegain;
function averagegain(input) {
  Indicator.reverseInputs(input);
  var result = new AverageGain(input).result;
  if (input.reversedInput) {
    result.reverse();
  }
  Indicator.reverseInputs(input);
  return result;
}

// technicalindicators/lib/candlestick/HammerPattern.js
var HammerPattern = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "HammerPattern";
    this.requiredCount = 5;
  }
  logic(data) {
    let isPattern = this.downwardTrend(data);
    isPattern = isPattern && this.includesHammer(data);
    isPattern = isPattern && this.hasConfirmation(data);
    return isPattern;
  }
  downwardTrend(data, confirm = true) {
    let end = confirm ? 3 : 4;
    let gains = averagegain({ values: data.close.slice(0, end), period: end - 1 });
    let losses = averageloss({ values: data.close.slice(0, end), period: end - 1 });
    return losses > gains;
  }
  includesHammer(data, confirm = true) {
    let start = confirm ? 3 : 4;
    let end = confirm ? 4 : void 0;
    let possibleHammerData = {
      open: data.open.slice(start, end),
      close: data.close.slice(start, end),
      low: data.low.slice(start, end),
      high: data.high.slice(start, end)
    };
    let isPattern = bearishhammerstick(possibleHammerData);
    isPattern = isPattern || bearishinvertedhammerstick(possibleHammerData);
    isPattern = isPattern || bullishhammerstick(possibleHammerData);
    isPattern = isPattern || bullishinvertedhammerstick(possibleHammerData);
    return isPattern;
  }
  hasConfirmation(data) {
    let possibleHammer = {
      open: data.open[3],
      close: data.close[3],
      low: data.low[3],
      high: data.high[3]
    };
    let possibleConfirmation = {
      open: data.open[4],
      close: data.close[4],
      low: data.low[4],
      high: data.high[4]
    };
    let isPattern = possibleConfirmation.open < possibleConfirmation.close;
    return isPattern && possibleHammer.close < possibleConfirmation.close;
  }
};
function hammerpattern(data) {
  return new HammerPattern().hasPattern(data);
}

// technicalindicators/lib/candlestick/HammerPatternUnconfirmed.js
var HammerPatternUnconfirmed = class extends HammerPattern {
  constructor() {
    super();
    this.name = "HammerPatternUnconfirmed";
  }
  logic(data) {
    let isPattern = this.downwardTrend(data, false);
    isPattern = isPattern && this.includesHammer(data, false);
    return isPattern;
  }
};
function hammerpatternunconfirmed(data) {
  return new HammerPatternUnconfirmed().hasPattern(data);
}

// technicalindicators/lib/candlestick/HangingMan.js
var HangingMan = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "HangingMan";
    this.requiredCount = 5;
  }
  logic(data) {
    let isPattern = this.upwardTrend(data);
    isPattern = isPattern && this.includesHammer(data);
    isPattern = isPattern && this.hasConfirmation(data);
    return isPattern;
  }
  upwardTrend(data, confirm = true) {
    let end = confirm ? 3 : 4;
    let gains = averagegain({ values: data.close.slice(0, end), period: end - 1 });
    let losses = averageloss({ values: data.close.slice(0, end), period: end - 1 });
    return gains > losses;
  }
  includesHammer(data, confirm = true) {
    let start = confirm ? 3 : 4;
    let end = confirm ? 4 : void 0;
    let possibleHammerData = {
      open: data.open.slice(start, end),
      close: data.close.slice(start, end),
      low: data.low.slice(start, end),
      high: data.high.slice(start, end)
    };
    let isPattern = bearishhammerstick(possibleHammerData);
    isPattern = isPattern || bullishhammerstick(possibleHammerData);
    return isPattern;
  }
  hasConfirmation(data) {
    let possibleHammer = {
      open: data.open[3],
      close: data.close[3],
      low: data.low[3],
      high: data.high[3]
    };
    let possibleConfirmation = {
      open: data.open[4],
      close: data.close[4],
      low: data.low[4],
      high: data.high[4]
    };
    let isPattern = possibleConfirmation.open > possibleConfirmation.close;
    return isPattern && possibleHammer.close > possibleConfirmation.close;
  }
};
function hangingman(data) {
  return new HangingMan().hasPattern(data);
}

// technicalindicators/lib/candlestick/HangingManUnconfirmed.js
var HangingManUnconfirmed = class extends HangingMan {
  constructor() {
    super();
    this.name = "HangingManUnconfirmed";
  }
  logic(data) {
    let isPattern = this.upwardTrend(data, false);
    isPattern = isPattern && this.includesHammer(data, false);
    return isPattern;
  }
};
function hangingmanunconfirmed(data) {
  return new HangingManUnconfirmed().hasPattern(data);
}

// technicalindicators/lib/candlestick/MorningDojiStar.js
var MorningDojiStar = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "MorningDojiStar";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let firstdaysMidpoint = (firstdaysOpen + firstdaysClose) / 2;
    let isFirstBearish = firstdaysClose < firstdaysOpen;
    let dojiExists = new Doji().hasPattern({
      "open": [seconddaysOpen],
      "close": [seconddaysClose],
      "high": [seconddaysHigh],
      "low": [seconddaysLow]
    });
    let isThirdBullish = thirddaysOpen < thirddaysClose;
    let gapExists = seconddaysHigh < firstdaysLow && seconddaysLow < firstdaysLow && thirddaysOpen > seconddaysHigh && seconddaysClose < thirddaysOpen;
    let doesCloseAboveFirstMidpoint = thirddaysClose > firstdaysMidpoint;
    return isFirstBearish && dojiExists && isThirdBullish && gapExists && doesCloseAboveFirstMidpoint;
  }
};
function morningdojistar(data) {
  return new MorningDojiStar().hasPattern(data);
}

// technicalindicators/lib/candlestick/MorningStar.js
var MorningStar = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "MorningStar";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let firstdaysMidpoint = (firstdaysOpen + firstdaysClose) / 2;
    let isFirstBearish = firstdaysClose < firstdaysOpen;
    let isSmallBodyExists = firstdaysLow > seconddaysLow && firstdaysLow > seconddaysHigh;
    let isThirdBullish = thirddaysOpen < thirddaysClose;
    let gapExists = seconddaysHigh < firstdaysLow && seconddaysLow < firstdaysLow && thirddaysOpen > seconddaysHigh && seconddaysClose < thirddaysOpen;
    let doesCloseAboveFirstMidpoint = thirddaysClose > firstdaysMidpoint;
    return isFirstBearish && isSmallBodyExists && gapExists && isThirdBullish && doesCloseAboveFirstMidpoint;
  }
};
function morningstar(data) {
  return new MorningStar().hasPattern(data);
}

// technicalindicators/lib/candlestick/PiercingLine.js
var PiercingLine = class extends CandlestickFinder {
  constructor() {
    super();
    this.requiredCount = 2;
    this.name = "PiercingLine";
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let firstdaysMidpoint = (firstdaysOpen + firstdaysClose) / 2;
    let isDowntrend = seconddaysLow < firstdaysLow;
    let isFirstBearish = firstdaysClose < firstdaysOpen;
    let isSecondBullish = seconddaysClose > seconddaysOpen;
    let isPiercingLinePattern = firstdaysLow > seconddaysOpen && seconddaysClose > firstdaysMidpoint;
    return isDowntrend && isFirstBearish && isPiercingLinePattern && isSecondBullish;
  }
};
function piercingline(data) {
  return new PiercingLine().hasPattern(data);
}

// technicalindicators/lib/candlestick/ShootingStar.js
var ShootingStar = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "ShootingStar";
    this.requiredCount = 5;
  }
  logic(data) {
    let isPattern = this.upwardTrend(data);
    isPattern = isPattern && this.includesHammer(data);
    isPattern = isPattern && this.hasConfirmation(data);
    return isPattern;
  }
  upwardTrend(data, confirm = true) {
    let end = confirm ? 3 : 4;
    let gains = averagegain({ values: data.close.slice(0, end), period: end - 1 });
    let losses = averageloss({ values: data.close.slice(0, end), period: end - 1 });
    return gains > losses;
  }
  includesHammer(data, confirm = true) {
    let start = confirm ? 3 : 4;
    let end = confirm ? 4 : void 0;
    let possibleHammerData = {
      open: data.open.slice(start, end),
      close: data.close.slice(start, end),
      low: data.low.slice(start, end),
      high: data.high.slice(start, end)
    };
    let isPattern = bearishinvertedhammerstick(possibleHammerData);
    isPattern = isPattern || bullishinvertedhammerstick(possibleHammerData);
    return isPattern;
  }
  hasConfirmation(data) {
    let possibleHammer = {
      open: data.open[3],
      close: data.close[3],
      low: data.low[3],
      high: data.high[3]
    };
    let possibleConfirmation = {
      open: data.open[4],
      close: data.close[4],
      low: data.low[4],
      high: data.high[4]
    };
    let isPattern = possibleConfirmation.open > possibleConfirmation.close;
    return isPattern && possibleHammer.close > possibleConfirmation.close;
  }
};
function shootingstar(data) {
  return new ShootingStar().hasPattern(data);
}

// technicalindicators/lib/candlestick/ShootingStarUnconfirmed.js
var ShootingStarUnconfirmed = class extends ShootingStar {
  constructor() {
    super();
    this.name = "ShootingStarUnconfirmed";
  }
  logic(data) {
    let isPattern = this.upwardTrend(data, false);
    isPattern = isPattern && this.includesHammer(data, false);
    return isPattern;
  }
};
function shootingstarunconfirmed(data) {
  return new ShootingStarUnconfirmed().hasPattern(data);
}

// technicalindicators/lib/candlestick/ThreeBlackCrows.js
var ThreeBlackCrows = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "ThreeBlackCrows";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let isDownTrend = firstdaysLow > seconddaysLow && seconddaysLow > thirddaysLow;
    let isAllBearish = firstdaysOpen > firstdaysClose && seconddaysOpen > seconddaysClose && thirddaysOpen > thirddaysClose;
    let doesOpenWithinPreviousBody = firstdaysOpen > seconddaysOpen && seconddaysOpen > firstdaysClose && seconddaysOpen > thirddaysOpen && thirddaysOpen > seconddaysClose;
    return isDownTrend && isAllBearish && doesOpenWithinPreviousBody;
  }
};
function threeblackcrows(data) {
  return new ThreeBlackCrows().hasPattern(data);
}

// technicalindicators/lib/candlestick/ThreeWhiteSoldiers.js
var ThreeWhiteSoldiers = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "ThreeWhiteSoldiers";
    this.requiredCount = 3;
  }
  logic(data) {
    let firstdaysOpen = data.open[0];
    let firstdaysClose = data.close[0];
    let firstdaysHigh = data.high[0];
    let firstdaysLow = data.low[0];
    let seconddaysOpen = data.open[1];
    let seconddaysClose = data.close[1];
    let seconddaysHigh = data.high[1];
    let seconddaysLow = data.low[1];
    let thirddaysOpen = data.open[2];
    let thirddaysClose = data.close[2];
    let thirddaysHigh = data.high[2];
    let thirddaysLow = data.low[2];
    let isUpTrend = seconddaysHigh > firstdaysHigh && thirddaysHigh > seconddaysHigh;
    let isAllBullish = firstdaysOpen < firstdaysClose && seconddaysOpen < seconddaysClose && thirddaysOpen < thirddaysClose;
    let doesOpenWithinPreviousBody = firstdaysClose > seconddaysOpen && seconddaysOpen < firstdaysHigh && seconddaysHigh > thirddaysOpen && thirddaysOpen < seconddaysClose;
    return isUpTrend && isAllBullish && doesOpenWithinPreviousBody;
  }
};
function threewhitesoldiers(data) {
  return new ThreeWhiteSoldiers().hasPattern(data);
}

// technicalindicators/lib/candlestick/TweezerBottom.js
var TweezerBottom = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "TweezerBottom";
    this.requiredCount = 5;
  }
  logic(data) {
    return this.downwardTrend(data) && data.low[3] == data.low[4];
  }
  downwardTrend(data) {
    let gains = averagegain({ values: data.close.slice(0, 3), period: 2 });
    let losses = averageloss({ values: data.close.slice(0, 3), period: 2 });
    return losses > gains;
  }
};
function tweezerbottom(data) {
  return new TweezerBottom().hasPattern(data);
}

// technicalindicators/lib/candlestick/TweezerTop.js
var TweezerTop = class extends CandlestickFinder {
  constructor() {
    super();
    this.name = "TweezerTop";
    this.requiredCount = 5;
  }
  logic(data) {
    return this.upwardTrend(data) && data.high[3] == data.high[4];
  }
  upwardTrend(data) {
    let gains = averagegain({ values: data.close.slice(0, 3), period: 2 });
    let losses = averageloss({ values: data.close.slice(0, 3), period: 2 });
    return gains > losses;
  }
};
function tweezertop(data) {
  return new TweezerTop().hasPattern(data);
}

// entry.mjs
var PATTERNS = { abandonedbaby, bearishengulfingpattern, bearishhammerstick, bearishharami, bearishharamicross, bearishinvertedhammerstick, bearishmarubozu, bearishspinningtop, bullishengulfingpattern, bullishhammerstick, bullishharami, bullishharamicross, bullishinvertedhammerstick, bullishmarubozu, bullishspinningtop, darkcloudcover, doji, downsidetasukigap, dragonflydoji, eveningdojistar, eveningstar, gravestonedoji, hammerpattern, hammerpatternunconfirmed, hangingman, hangingmanunconfirmed, morningdojistar, morningstar, piercingline, shootingstar, shootingstarunconfirmed, threeblackcrows, threewhitesoldiers, tweezerbottom, tweezertop };
export {
  PATTERNS
};
