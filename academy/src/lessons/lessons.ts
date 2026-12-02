import type { PresetName } from '../fx/presets';
import type { LessonId } from './ids';

/**
 * The eight lessons. Text in *asterisks* is highlighted when rendered.
 * Everything here is educational, not financial advice.
 */
export interface Lesson {
  id: LessonId;
  title: string;
  numeral: string;
  preset: PresetName;
  /** The short line on the hub card. */
  desc: string;
  minutes: number;
  /** Big headline inside the lesson. */
  headline: string;
  /** One-sentence definition under the headline. */
  summary: string;
  idea: string[];
  keyIdeas: { title: string; body: string }[];
  steps: string[];
  mistakes: string[];
  terms: { term: string; def: string }[];
  extra?: 'pairs' | 'stacks' | 'calculator' | 'planner';
  /** The shiny bonus card. */
  bonus?: boolean;
  /** Caption under the figure. */
  figure: string;
}

export const LESSONS: Lesson[] = [
  {
    id: 'internal-liquidity',
    title: 'Internal liquidity',
    numeral: 'I',
    preset: 'internalRange',
    desc: 'What price leaves inside the range. The gaps it returns to fill.',
    minutes: 6,
    headline: 'Inside the range.',
    summary:
      'Internal range liquidity (IRL) is what price leaves unfinished inside a dealing range: fair value gaps, order blocks and inefficient moves it tends to come back to.',
    idea: [
      'Every dealing range has two edges, a high and a low, and everything between them is *internal*. When price moves fast it leaves gaps behind: candles where mostly one side of the market traded. Those areas are inefficient, and price often returns to rebalance them before it continues.',
      'Internal liquidity is where price tends to go *after* it has taken external liquidity. A run above an old high often leads back into a fair value gap inside the range. From there, price reaches for the next external level, and the cycle repeats.',
      'Treat internal levels as places to *watch for a reaction*, not as walls. The cleaner the gap, and the better it agrees with the higher-timeframe bias, the more it is worth.',
    ],
    keyIdeas: [
      { title: 'Fair value gap', body: 'A three-candle pattern where the wicks of the first and third candles do not overlap. The space between them is the gap.' },
      { title: 'Order block', body: 'The last opposing candle before a strong move that breaks structure. Price often returns to it.' },
      { title: 'Premium and discount', body: 'Split the range at 50%, the equilibrium. Above it is premium, where you look to sell. Below it is discount, where you look to buy.' },
      { title: 'Mitigation', body: 'Once price has traded back into a gap, it is mitigated. A level that has already been used is weaker the second time.' },
      { title: 'External → internal → external', body: 'Price tends to alternate: take external liquidity, rebalance internally, then reach for the next external pool.' },
    ],
    steps: [
      'Mark the dealing range: the swing high and swing low that matter on your bias timeframe.',
      'Draw the 50% equilibrium line across it.',
      'Mark the fair value gaps and order blocks inside the range that are still unmitigated.',
      'Keep the ones in discount for buys and the ones in premium for sells.',
      'When price reaches one, look for a reaction on a lower timeframe before acting.',
    ],
    mistakes: [
      'Marking every gap on every timeframe until the chart is noise.',
      'Buying a gap in premium, or selling one in discount, against the bias.',
      'Treating a gap as a guaranteed turn instead of an area to watch.',
      'Forgetting that a gap has already been filled.',
    ],
    terms: [
      { term: 'IRL', def: 'Internal range liquidity' },
      { term: 'FVG', def: 'Fair value gap' },
      { term: 'OB', def: 'Order block' },
      { term: 'EQ', def: 'Equilibrium, the range’s 50% level' },
    ],
    figure: 'A dealing range: gaps inside it, equilibrium at 50%, external liquidity at the edges.',
  },
  {
    id: 'external-liquidity',
    title: 'External liquidity',
    numeral: 'II',
    preset: 'externalSweep',
    desc: 'The highs and lows everyone can see. Where the stops rest.',
    minutes: 6,
    headline: 'Beyond the edges.',
    summary:
      'External range liquidity (ERL) sits outside the dealing range: above old highs and below old lows, where stop orders and breakout entries collect.',
    idea: [
      'Traders who sell place their stops above recent highs. Traders who buy place theirs below recent lows. Breakout traders put their entries in the same places. That clusters orders just beyond obvious swing points, and that cluster is what we call *liquidity*.',
      'Above the highs is *buy-side liquidity* (BSL): buy stops and buy entries. Below the lows is *sell-side liquidity* (SSL). Large participants need opposing orders to fill their size, so price is often drawn toward these pools.',
      'What matters is what happens *after* the pool is taken. A run through a high that closes back inside the range is a *sweep*: the stops were the target, and a reversal may follow. A run that keeps going, with strong candles closing beyond the level, is a *break*: the next external level becomes the draw.',
    ],
    keyIdeas: [
      { title: 'Buy-side liquidity', body: 'Resting buy orders above old highs. A target for longs, and the fuel for a short once it has been swept.' },
      { title: 'Sell-side liquidity', body: 'Resting sell orders below old lows. A target for shorts, and the fuel for a long once it has been swept.' },
      { title: 'Equal highs and lows', body: 'Two or more swings at almost the same price. They are obvious, so they collect more orders and are more likely to be run.' },
      { title: 'Sweep or break', body: 'A sweep trades through and closes back inside. A break closes beyond and holds. The same move, with opposite meanings.' },
      { title: 'Time-based levels', body: 'Previous day, week and month highs and lows, and session highs and lows (Asia, London), are external liquidity everyone is watching.' },
    ],
    steps: [
      'Mark the previous day’s high and low, and the current week’s.',
      'Mark equal highs and equal lows that are still untouched.',
      'Note the session ranges: the Asia high and low before London, the London high and low before New York.',
      'Decide which side is the likely draw, given the higher-timeframe bias.',
      'When a pool is taken, watch the close: back inside (a sweep) or beyond (a break).',
    ],
    mistakes: [
      'Putting your own stop exactly at the obvious high or low.',
      'Entering the moment a level is touched, before seeing how price closes.',
      'Assuming every sweep is a reversal.',
      'Forgetting that the pool on the other side is still there.',
    ],
    terms: [
      { term: 'ERL', def: 'External range liquidity' },
      { term: 'BSL', def: 'Buy-side liquidity, above highs' },
      { term: 'SSL', def: 'Sell-side liquidity, below lows' },
      { term: 'PDH / PDL', def: 'Previous day high / low' },
    ],
    figure: 'Equal highs hold buy-side liquidity. Price sweeps it, closes back inside and turns.',
  },
  {
    id: 'confluence',
    title: 'Confluence',
    numeral: 'III',
    preset: 'smtDivergence',
    desc: 'SMT & cross-pair analysis. When correlated markets disagree.',
    minutes: 7,
    headline: 'When markets disagree.',
    summary:
      'Confluence is several independent reasons pointing the same way. SMT divergence, a crack in the correlation between related markets, is one of the most useful of them.',
    idea: [
      'Some markets normally move together: EURUSD and GBPUSD, the S&P 500 and the Nasdaq. Others move against each other: EURUSD and the dollar index (DXY). When they stop agreeing at a key level, that disagreement is *information*.',
      '*SMT divergence* is when one market makes a new high or low and its partner fails to. EURUSD takes the previous high, but GBPUSD makes a lower high. The market that failed to confirm is showing relative weakness, a hint that the move into the high was a sweep rather than strength.',
      'SMT is *confluence, not a signal on its own*. It matters most at a key level, in the direction of the higher-timeframe bias, and during an active session. Each extra reason you require removes trades, and the ones that remain are better.',
    ],
    keyIdeas: [
      { title: 'Positive correlation', body: 'Markets that move together. Compare highs with highs and lows with lows. Divergence is one failing to match the other.' },
      { title: 'Inverse correlation', body: 'Markets that move opposite, like EURUSD and DXY. Compare a high on one with a low on the other.' },
      { title: 'Bearish SMT', body: 'At a high: one market makes a higher high, its partner a lower high. Look for shorts.' },
      { title: 'Bullish SMT', body: 'At a low: one market makes a lower low, its partner a higher low. Look for longs.' },
      { title: 'Stack the reasons', body: 'Bias, level, liquidity sweep, SMT, time of day. Two or three that agree beat ten that are vaguely present.' },
    ],
    steps: [
      'Pick the correlated partner for what you trade before the session starts.',
      'Put both charts side by side on the same timeframe.',
      'At a key high or low, compare the swing on each chart.',
      'If one confirms and the other does not, note the divergence.',
      'Act on it only if it agrees with your bias and price is at a level.',
    ],
    mistakes: [
      'Comparing markets that are not actually correlated at the moment.',
      'Calling SMT in the middle of a range, far from any level.',
      'Using different timeframes on the two charts.',
      'Trading SMT on its own, with no sweep or structure shift.',
    ],
    terms: [
      { term: 'SMT', def: 'Smart Money Technique: divergence between correlated markets' },
      { term: 'DXY', def: 'US dollar index' },
      { term: 'Correlation', def: 'How closely two markets move together' },
      { term: 'Confluence', def: 'Independent reasons that agree' },
    ],
    extra: 'pairs',
    figure: 'Bearish SMT: one market makes a higher high, its partner a lower high. Both then fall.',
  },
  {
    id: 'entry-points',
    title: 'Entry points',
    numeral: 'IV',
    preset: 'entryReticle',
    desc: 'Where to step in. Precision over prediction.',
    minutes: 7,
    headline: 'Precision, not prediction.',
    summary:
      'An entry is the exact price where your idea offers the best risk for its reward: usually a return into a gap or block after liquidity is taken and structure shifts.',
    idea: [
      'A good entry is not where you think price will turn. It is where the evidence lines up *and* your stop can be small. Most refined entries follow the same sequence: liquidity is taken, price displaces the other way and breaks structure, then it retraces into the gap the displacement left.',
      'The *market structure shift* is the confirmation. After sweeping a high, price breaks below the last higher low with strong, energetic candles. That move often leaves a fair value gap, and the retracement into that gap is the entry.',
      'A limit order at the gap gets the best price but sometimes misses. Waiting for a reaction inside the gap costs a little price but adds confirmation. *Pick one approach per model and use it every time.*',
    ],
    keyIdeas: [
      { title: 'Sweep first', body: 'The best entries come after a pool of liquidity has been taken, not before.' },
      { title: 'Displacement', body: 'A strong, fast move with large-bodied candles. It shows intent and creates the gap you will enter in.' },
      { title: 'Market structure shift', body: 'Price breaks the most recent swing in the new direction. Without it, the sweep might just be a pause.' },
      { title: 'Optimal trade entry', body: 'The 62–79% retracement of the displacement leg. A gap that sits inside it is a strong candidate.' },
      { title: 'Limit or confirmation', body: 'A limit fills at the level. Confirmation waits for a reaction. Both can work; switching between them does not.' },
    ],
    steps: [
      'Confirm the bias and the session before looking for anything.',
      'Wait for a liquidity sweep at a key level.',
      'Look for displacement and a market structure shift the other way.',
      'Mark the fair value gap (or order block) the displacement left.',
      'Entry in the gap, stop beyond the swing, target at the next pool of liquidity.',
    ],
    mistakes: [
      'Entering on the sweep itself, before structure shifts.',
      'Chasing price after it has left the gap.',
      'Taking an entry with no clear invalidation.',
      'Lowering your standards after a few missed trades.',
    ],
    terms: [
      { term: 'MSS', def: 'Market structure shift' },
      { term: 'Displacement', def: 'An energetic move that leaves a gap' },
      { term: 'OTE', def: 'Optimal trade entry, the 62–79% retracement' },
      { term: 'Limit', def: 'An order that waits at your price' },
    ],
    figure: 'Sweep, displacement, structure shift, then the entry on the return into the gap.',
  },
  {
    id: 'invalidation-points',
    title: 'Invalidation points',
    numeral: 'V',
    preset: 'invalidation',
    desc: 'Where the idea is wrong. Decided before the entry.',
    minutes: 5,
    headline: 'Know where you’re wrong.',
    summary:
      'Invalidation is the price, or the event, that proves your idea wrong. It decides where the stop goes, and it is set before you enter, never after.',
    idea: [
      'Every trade idea rests on a few facts: this high was swept, this structure broke, this gap should hold. Invalidation is the point where one of those facts is no longer true. Past it, you no longer have a trade, just a position.',
      'For a short after a sweep of a high, the idea is wrong if price trades back above the high that made the sweep. *That* is where the stop belongs: beyond the level that would prove you wrong, not at an arbitrary number of pips.',
      'Invalidation is not only about price. If a candle closes through the gap you entered in, if the opposing liquidity is taken first, or if the session ends without the move, *the idea may be finished* even though the stop is untouched.',
    ],
    keyIdeas: [
      { title: 'Structural invalidation', body: 'Price trades beyond the swing that created the setup. This is where the stop lives.' },
      { title: 'Gap invalidation', body: 'A candle body closes through the fair value gap you entered in. The level failed; consider getting out early.' },
      { title: 'Time invalidation', body: 'The move should happen in the session you planned it for. If nothing happens, the reason for the trade has expired.' },
      { title: 'Stop first, size second', body: 'The distance to invalidation sets the stop. The stop sets the position size. Never the other way round.' },
      { title: 'Never widen a stop', body: 'Moving the stop further away does not make the idea right. It only makes the loss bigger.' },
    ],
    steps: [
      'Before entering, write down the one price that would prove you wrong.',
      'Place the stop just beyond it, allowing for the spread.',
      'Note any invalidation that is not price: a close through the gap, a time limit.',
      'Size the position from the stop distance.',
      'If the idea is invalidated, exit and log it. Do not re-enter out of frustration.',
    ],
    mistakes: [
      'Placing the stop where the loss feels comfortable instead of where the idea is wrong.',
      'Moving the stop further away as price approaches it.',
      'Holding a position whose reason has expired.',
      'Stops so tight that ordinary noise takes them out.',
    ],
    terms: [
      { term: 'Invalidation', def: 'The point where the idea is wrong' },
      { term: 'Stop loss', def: 'The order that enforces it' },
      { term: 'Spread', def: 'The gap between bid and ask' },
      { term: 'Breakeven', def: 'Stop moved to the entry price' },
    ],
    figure: 'The stop sits beyond the swing that made the setup. A close through the gap ends the idea early.',
  },
  {
    id: 'timeframe-alignment',
    title: 'Timeframe alignment',
    numeral: 'VI',
    preset: 'tfAlign',
    desc: 'Higher frames set the bias. Lower frames time it.',
    minutes: 6,
    headline: 'Top down, every time.',
    summary:
      'Timeframe alignment means the higher timeframe sets the direction, the middle one finds the level, and the lowest one times the entry. When all three agree, the odds are on your side.',
    idea: [
      'A five-minute chart can show a perfect setup that is fighting the daily chart. *Top-down analysis* prevents that: start on the higher timeframe, and only drop down once you know which way you are trading and where.',
      'Use three frames. The *higher* timeframe (weekly or daily) gives the bias: which liquidity is price drawing toward, and is it in premium or discount? The *intermediate* timeframe (4H or 1H) gives the area: the level where you expect a reaction. The *lower* timeframe (15m to 1m) gives the trigger: the sweep, the shift, the entry.',
      'Alignment is the moment all three agree. A lower-timeframe shift that runs against the higher-timeframe draw is usually a retracement, not a reversal. Trade it small, or not at all.',
    ],
    keyIdeas: [
      { title: 'Bias (higher)', body: 'Where is price going? Which external liquidity is the draw, and is price in premium or discount of the range?' },
      { title: 'Area (intermediate)', body: 'Where will it react? The gap, block or level on the 4H or 1H you want price to reach.' },
      { title: 'Trigger (lower)', body: 'When do you act? The sweep and structure shift on the 15m, 5m or 1m inside that area.' },
      { title: 'A real zoom', body: 'Each step down should be a genuine change of scale: Daily → 1H → 5m, or 4H → 15m → 1m. Frames too close together just repeat each other.' },
      { title: 'Wait for the frames to meet', body: 'Most of the work is waiting for the lower timeframe to arrive at the higher-timeframe level.' },
    ],
    steps: [
      'Weekly and daily: mark the draw on liquidity and whether price is in premium or discount.',
      'Decide the bias for the day: bullish, bearish, or no trade.',
      '4H and 1H: mark the levels where you want price to react.',
      'Wait for price to reach one of them during your session.',
      '15m to 1m: enter only on a sweep and shift in the direction of the bias.',
    ],
    mistakes: [
      'Starting on the lowest timeframe and finding reasons afterwards.',
      'Changing the bias every time the 1-minute chart moves.',
      'Using frames so close together (5m and 3m) that they add nothing.',
      'Trading counter-trend shifts at full size.',
    ],
    terms: [
      { term: 'HTF', def: 'Higher timeframe: the bias' },
      { term: 'ITF', def: 'Intermediate timeframe: the area' },
      { term: 'LTF', def: 'Lower timeframe: the trigger' },
      { term: 'PD array', def: 'A premium or discount level: gap, block, high or low' },
    ],
    extra: 'stacks',
    figure: 'Daily bias, hourly area, five-minute trigger. Each frame zooms into the one above.',
  },
  {
    id: 'risk-management',
    title: 'Risk management',
    numeral: 'VII',
    preset: 'riskReward',
    desc: 'The size of the loss, chosen in advance.',
    minutes: 7,
    headline: 'Protect the downside.',
    summary:
      'Risk management decides how much you lose when you are wrong. A fixed risk per trade, a sensible reward-to-risk ratio and hard daily limits keep you in the game long enough for an edge to work.',
    idea: [
      'Every strategy has losing streaks. Ten losses in a row is not rare over a few hundred trades, even with a good win rate. Risk management makes sure a streak is *uncomfortable rather than fatal*.',
      'Risk a fixed, small percentage of the account on each trade, commonly 0.25% to 1%. Measure results in *R*, where 1R is the amount risked: a trade that makes three times its risk is +3R. Thinking in R makes trades comparable and takes the emotional weight out of the money.',
      'Reward-to-risk and win rate work together. At 1:3 you break even at a 25% win rate, before costs. At 1:1 you need more than 50%. Neither is better on its own; *what matters is that the combination is positive over many trades*.',
    ],
    keyIdeas: [
      { title: 'Fixed fractional risk', body: 'Risk the same percentage on every trade. Size shrinks after losses and grows after wins, automatically.' },
      { title: 'R-multiples', body: '1R is the amount risked. Judge every trade, and every strategy, in R rather than money.' },
      { title: 'Break-even win rate', body: '1 ÷ (1 + reward:risk). At 1:2 that is 33%; at 1:3, 25%.' },
      { title: 'Daily loss limit', body: 'A hard stop for the day, for example −2R. When you reach it, you close the platform.' },
      { title: 'Drawdown maths', body: 'A 10% loss needs an 11% gain to recover; a 50% loss needs 100%. Small losses are far cheaper to repair.' },
    ],
    steps: [
      'Choose a risk per trade and write it down (for example 0.5%).',
      'For each trade, measure the distance to invalidation.',
      'Calculate the position size from the risk and the stop distance.',
      'Check the reward-to-risk to the first target meets your minimum.',
      'Stop for the day when you reach the daily loss limit.',
    ],
    mistakes: [
      'Increasing size to win back a loss.',
      'Trading a fixed lot size instead of a fixed percentage.',
      'Moving the stop to avoid taking the loss.',
      'Judging a strategy on a handful of trades.',
    ],
    terms: [
      { term: 'R', def: 'The amount risked on a trade' },
      { term: 'RR', def: 'Reward-to-risk ratio' },
      { term: 'Drawdown', def: 'The fall from a peak in the account' },
      { term: 'Position size', def: 'Risk ÷ (stop distance × value per point)' },
    ],
    extra: 'calculator',
    figure: 'A 1 : 3 position. The risk box is small and fixed; the reward box is the room to the target.',
  },
  {
    id: 'getting-funded',
    title: 'Getting funded',
    numeral: 'VIII',
    preset: 'fundedCoin',
    desc: 'Pass the evaluation. Trade their capital. Keep the rules.',
    minutes: 8,
    headline: 'Trade their capital.',
    summary:
      'Proprietary trading firms let you trade their capital once you pass an evaluation. The rules are simple; following them under pressure is the whole test.',
    idea: [
      'A proprietary trading firm (a *prop firm*) gives you a funded account once you show you can trade within its risk rules. You pay for an evaluation, reach a profit target without breaching the loss limits, and then share in the profits you make on the funded account.',
      'Most evaluations come down to three numbers: a *profit target* (often 8–10% in the first phase and around 5% in the second), a *maximum daily loss* (often around 5%) and a *maximum drawdown* (often around 10%, sometimes trailing). Some add minimum trading days or consistency rules. Read your firm’s exact rules: they differ, and they change.',
      'The drawdown limit is the rule that matters most. You pass by *protecting it*: small risk per trade, a personal daily stop well inside the firm’s, and patience. Many evaluations have no time limit, so there is no reason to rush. Trade the evaluation as if it were already the funded account.',
    ],
    keyIdeas: [
      { title: 'Profit target', body: 'The gain needed to pass a phase. Reach it calmly; there is often no deadline.' },
      { title: 'Daily loss limit', body: 'The most the account may lose in one day, often measured from that day’s starting balance or equity. Breach it and the account fails.' },
      { title: 'Maximum drawdown', body: 'The most the account may fall in total. Static from the starting balance, or trailing the high point. Know which one you have.' },
      { title: 'Risk inside the rules', body: 'With a 10% limit and 0.5% risk, it takes 20 straight losses to fail. At 2% risk, it takes five.' },
      { title: 'Payouts', body: 'Once funded, profits are split, often 80% or more to you. Withdraw regularly: a payout is the only profit that is real.' },
    ],
    steps: [
      'Read the firm’s rules in full: target, daily loss, maximum drawdown (trailing or static), news and holding rules.',
      'Choose a risk per trade that survives at least 10–15 losses in a row.',
      'Set your own daily stop at about half of the firm’s daily limit.',
      'Trade only your model, in your sessions. No new strategies on an evaluation.',
      'Once funded, keep the same risk and plan your first payout.',
    ],
    mistakes: [
      'Raising risk near the end of an evaluation to pass faster.',
      'Not knowing whether the drawdown is trailing or static.',
      'Trading through high-impact news when the rules forbid it.',
      'Buying a new evaluation straight after failing, without reviewing why.',
    ],
    terms: [
      { term: 'Prop firm', def: 'A firm that funds traders who pass its evaluation' },
      { term: 'Phase', def: 'One stage of the evaluation' },
      { term: 'Trailing drawdown', def: 'A loss limit that rises with the account’s high point' },
      { term: 'Profit split', def: 'Your share of what the funded account makes' },
    ],
    extra: 'planner',
    bonus: true,
    figure: 'An evaluation: reach the target before the equity curve touches the drawdown floor.',
  },
];

export const lessonById = (id: LessonId) => LESSONS.find((l) => l.id === id)!;
