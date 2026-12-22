// technicalindicators v3.1.0 (MIT) 캔들 패턴만 · tfjs/predictPattern 없음
// 다시 만들기: technicalindicators 3.1.0 의 lib/candlestick 을 이 파일 옆 ./technicalindicators/lib 로 두고
//  npx esbuild@0.24 candles-entry.mjs --bundle --format=esm --outfile=../../app/vendor/candles.mjs
import { abandonedbaby } from './technicalindicators/lib/candlestick/AbandonedBaby.js';
import { bearishengulfingpattern } from './technicalindicators/lib/candlestick/BearishEngulfingPattern.js';
import { bearishhammerstick } from './technicalindicators/lib/candlestick/BearishHammerStick.js';
import { bearishharami } from './technicalindicators/lib/candlestick/BearishHarami.js';
import { bearishharamicross } from './technicalindicators/lib/candlestick/BearishHaramiCross.js';
import { bearishinvertedhammerstick } from './technicalindicators/lib/candlestick/BearishInvertedHammerStick.js';
import { bearishmarubozu } from './technicalindicators/lib/candlestick/BearishMarubozu.js';
import { bearishspinningtop } from './technicalindicators/lib/candlestick/BearishSpinningTop.js';
import { bullishengulfingpattern } from './technicalindicators/lib/candlestick/BullishEngulfingPattern.js';
import { bullishhammerstick } from './technicalindicators/lib/candlestick/BullishHammerStick.js';
import { bullishharami } from './technicalindicators/lib/candlestick/BullishHarami.js';
import { bullishharamicross } from './technicalindicators/lib/candlestick/BullishHaramiCross.js';
import { bullishinvertedhammerstick } from './technicalindicators/lib/candlestick/BullishInvertedHammerStick.js';
import { bullishmarubozu } from './technicalindicators/lib/candlestick/BullishMarubozu.js';
import { bullishspinningtop } from './technicalindicators/lib/candlestick/BullishSpinningTop.js';
import { darkcloudcover } from './technicalindicators/lib/candlestick/DarkCloudCover.js';
import { doji } from './technicalindicators/lib/candlestick/Doji.js';
import { downsidetasukigap } from './technicalindicators/lib/candlestick/DownsideTasukiGap.js';
import { dragonflydoji } from './technicalindicators/lib/candlestick/DragonFlyDoji.js';
import { eveningdojistar } from './technicalindicators/lib/candlestick/EveningDojiStar.js';
import { eveningstar } from './technicalindicators/lib/candlestick/EveningStar.js';
import { gravestonedoji } from './technicalindicators/lib/candlestick/GraveStoneDoji.js';
import { hammerpattern } from './technicalindicators/lib/candlestick/HammerPattern.js';
import { hammerpatternunconfirmed } from './technicalindicators/lib/candlestick/HammerPatternUnconfirmed.js';
import { hangingman } from './technicalindicators/lib/candlestick/HangingMan.js';
import { hangingmanunconfirmed } from './technicalindicators/lib/candlestick/HangingManUnconfirmed.js';
import { morningdojistar } from './technicalindicators/lib/candlestick/MorningDojiStar.js';
import { morningstar } from './technicalindicators/lib/candlestick/MorningStar.js';
import { piercingline } from './technicalindicators/lib/candlestick/PiercingLine.js';
import { shootingstar } from './technicalindicators/lib/candlestick/ShootingStar.js';
import { shootingstarunconfirmed } from './technicalindicators/lib/candlestick/ShootingStarUnconfirmed.js';
import { threeblackcrows } from './technicalindicators/lib/candlestick/ThreeBlackCrows.js';
import { threewhitesoldiers } from './technicalindicators/lib/candlestick/ThreeWhiteSoldiers.js';
import { tweezerbottom } from './technicalindicators/lib/candlestick/TweezerBottom.js';
import { tweezertop } from './technicalindicators/lib/candlestick/TweezerTop.js';
export const PATTERNS = { abandonedbaby,bearishengulfingpattern,bearishhammerstick,bearishharami,bearishharamicross,bearishinvertedhammerstick,bearishmarubozu,bearishspinningtop,bullishengulfingpattern,bullishhammerstick,bullishharami,bullishharamicross,bullishinvertedhammerstick,bullishmarubozu,bullishspinningtop,darkcloudcover,doji,downsidetasukigap,dragonflydoji,eveningdojistar,eveningstar,gravestonedoji,hammerpattern,hammerpatternunconfirmed,hangingman,hangingmanunconfirmed,morningdojistar,morningstar,piercingline,shootingstar,shootingstarunconfirmed,threeblackcrows,threewhitesoldiers,tweezerbottom,tweezertop };
