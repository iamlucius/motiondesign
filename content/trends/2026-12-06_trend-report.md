# Trend report: 2026-12-06

**Window:** Mon 30 Nov – Sun 6 Dec 2026 (plus the week ahead)
**Written by:** trend-scout · **Price check:** `content/stats/scripts/trend_factcheck_2026_12_06.py` → `content/stats/findings/trend_factcheck_2026_12_06.json`
**Sources checked:** web search (news, broker research, prop-firm trade press), myforexfunds.com (fetched directly), Yahoo Finance + Coinbase price data.
**Unreachable this run:** Reddit (blocked by this environment's network policy), X and TikTok (login walls), YouTube view counts. Engagement signals below are therefore **proxies** (how fast and how widely a story was covered, who weighed in), not measured likes or views. TODO: allow `www.reddit.com` in the environment, or paste the week's top r/Forex · r/Daytrading · r/ICT_trading · r/PropFirm posts into `content/trends/inbox.md`.

> Numbers marked **[data]** come from the fact-check script (UTC daily candles; gold = GC=F futures). Numbers marked **[reported]** are as the linked source states them. Where they disagree, the post should quote the **[data]** figure and name the source.

## Summary

| # | Trend | Type | Timeliness | ICT fit | Pillar |
|---|-------|------|-----------|---------|--------|
| 1 | Bitcoin's quantum-scare crash takes the Aug 2024 low | Market move | 5 | 5 | trend-reaction / stats |
| 2 | Fed expected to **hike** on Wed 9 Dec | Macro | 5 | 4 | trend-reaction |
| 3 | NFP: −6k vs ~+90k expected, and hike odds barely moved | Macro | 4 | 4 | trend-reaction |
| 4 | Gold: −39% from the January high, sell-side sweep on 25 Nov | Market move | 4 | 5 | ict-concept / my-setup |
| 5 | USD/JPY back above 160 with Japan and the US warning | Market move | 4 | 4 | ict-concept |
| 6 | AI sell-off: Nasdaq −2.4% on Friday | Market move | 3 | 3 | trend-reaction |
| 7 | MyForexFunds relaunch: announced for 23 Nov, still "relaunching shortly" | Prop-firm | 5 | 2 | prop-firm |
| 8 | Prop-firm rule churn: 38 rule changes in 2026, 13 worse for traders | Prop-firm | 3 | 2 | prop-firm / mistakes |
| 9 | FTMO: discounted 1-Step, futures beta, profit squeeze | Prop-firm | 2 | 2 | prop-firm |

---

## 1. Bitcoin's quantum-scare crash takes the Aug 2024 low

- **What happened:** On 2 Dec the NSA issued an advisory urging faster moves to post-quantum cryptography, citing discoveries disclosed by AI companies, and a joint statement from major tech firms backed it ([Fox Business](https://www.foxbusiness.com/markets/bitcoin-falls-below-50000-nsa-quantum-computing-warning-rattles-crypto-markets), 3 Dec 2026; [Al Jazeera](https://www.aljazeera.com/economy/2026/12/3/bitcoin-plunges-on-encryption-warnings), 3 Dec 2026; [CBS News](https://cbsnews.com/news/bitcoin-cryptography-ai-nsa-warning)). Officials and outside cryptographers said there is no immediate threat to existing systems (same sources). Leverage did the rest: close to $2bn of positions were liquidated **[reported]** ([CryptoSlate](https://cryptoslate.com/bitcoin-crashes-to-two-year-low-as-quantum-fears-mount-and-nearly-2-billion-in-crypto-bets-unravel/)).
  - **[data]** UTC daily closes: 3 Dec −10.4%, 4 Dec −14.0%, 5 Dec −5.2%. Dec 2 close → Dec 5 close: −26.9%.
  - **[data]** The week's low was $40,864 (5 Dec), under the 5 Aug 2024 low of $49,121, and the lowest price since Jan 2024. It is −68% from the $126,198 high of 6 Oct 2025. Last close: $43,018 (5 Dec).
  - **Correction for content:** headlines call it "the biggest drop since FTX" ([cryptonews.net](https://cryptonews.net/news/bitcoin/33844623/), reported −13.66% on 3 Dec, measured on a different clock). On UTC daily candles the worst day was 4 Dec (−14.0%), the worst since **5 Feb 2026**, not since FTX. Use the [data] figure.
- **Why traders care:** It's the biggest market story of the week, it reached people who don't trade, and liquidations hurt a lot of leveraged retail accounts. Prop-firm crypto accounts also had a violent week.
- **Engagement signal (proxy):** Mainstream coverage within 24 hours (Fox Business, Al Jazeera, CBS, Motley Fool), and [Elon Musk weighed in](https://blockonomi.com/elon-musk-weighs-in-on-bitcoin-quantum-fears-as-nsa-warning-hits-btc-price/). "Is quantum a reason to sell?" explainers ([Motley Fool](https://fool.com/investing/2026/12/03/is-the-quantum-scare-a-reason-to-sell-bitcoin), 3 Dec) show search demand.
- **ICT angle:** The Aug 2024 low ($49,121) was the obvious sell-side liquidity (SSL) on the higher timeframe: two years of stops sat below it. The move into it came with displacement (large-bodied daily candles, three red days), which is how external range liquidity (ERL) usually gets taken. The question ICT traders are asking now is the ERL → IRL one: after external liquidity is taken, does price draw back to internal liquidity (the gaps left inside the crash candles)? That question can be answered with data (see idea I-001).
- **Content hooks:** "Quantum didn't crash Bitcoin. Leverage did." · "I checked every day Bitcoin fell 10%+ since 2014. Here's what happened next."
- **Status:** confirmed (price moves verified against data).

## 2. Fed expected to hike on Wednesday 9 December

- **What happened:** Markets price a 25bp **hike** at the 8–9 Dec FOMC, from 3.75–4.00% to 4.00–4.25% **[reported]**. Odds were ~94.6% after the jobs report ([Prime Rates](https://primerates.com/november-payrolls-fall-6000-december-hike-odds-94-6-percent/), 4 Dec 2026), ~92.6% in another reading ([BigGo Finance](https://finance.biggo.com/news/e60e64ba-c58e-4480-8130-5d2047c02df8), 4 Dec 2026), and 100% in mid-November ([Motley Fool](https://www.fool.com/investing/2026/11/16/theres-now-100-chance-fed-rate-hike-in-december-thats-not-worst-news-for-wall-street/), 16 Nov 2026). The Fed held in October with two dissents in favour of a hike ([Schwab](https://www.schwab.com/learn/story/fomc-meeting), 28 Oct 2026). The December meeting brings new projections (dot plot) ([Trading Economics](https://tradingeconomics.com/articles/12042026175734.htm)).
- **Why traders care:** A hiking Fed changes the backdrop for gold, the dollar and BTC. FOMC day is also the classic "don't trade the release" day for funded accounts (check your firm's news rule).
- **Engagement signal (proxy):** Covered by every broker and macro desk this week. "Fed hike" is unusual after years of cuts, which makes it more searchable.
- **ICT angle:** FOMC is a scheduled liquidity event. The typical pattern ICT traders describe is a fake move first (the Judas swing at 14:00 New York), then the real move after the press conference. Use it to teach **"don't trade the first move; wait for the sweep, then the displacement and MSS"**, without promising a direction.
- **Content hooks:** "The Fed is about to hike. Here's my FOMC-day checklist (save this)." · "Why I don't trade 14:00 New York on Fed day."
- **Status:** expected / pricing; the decision itself is on 9 Dec.

## 3. NFP: −6k against roughly +90k expected

- **What happened:** November payrolls fell by 6,000 against roughly +90,000 expected. Unemployment slipped to 4.0% from 4.1%, and earlier months were revised down **[reported]** ([StockAnalysis](https://stockanalysis.com/news/us-jobs-report-november-2026/), [Fox Business](https://foxbusiness.com/economy/us-jobs-report-november-2026), [InvestingLive](https://investinglive.com/news/us-november-non-farm-payrolls-k-vs-90k-expected/), all 4 Dec 2026). Hike odds barely moved ([Prime Rates](https://primerates.com/november-payrolls-fall-6000-december-hike-odds-94-6-percent/)).
- **Why traders care:** A miss that big would normally kill a hike. It didn't, so traders are asking what is driving the Fed (inflation, not jobs). Gold and FX whipsawed on the release.
- **Engagement signal (proxy):** Wide wire coverage. "Unexpected job losses" framing in general news ([Idaho Capital Sun / States Newsroom](https://idahocapitalsun.com/2026/12/04/repub/jobs-shed-nationwide-last-month-government-report-shows/)).
- **ICT angle:** On news candles the first spike often takes liquidity on one side (a stop run), then reverses. Teach the 08:30 NY candle as a **liquidity event, not a signal**: mark the pre-news high/low, wait for one side to be taken, then look for displacement and a fair value gap the other way. A chart replay needs the 1-minute or 5-minute gold chart from 4 Dec (TODO: export from your platform; Yahoo's 5-minute data only goes back 60 days).
- **Content hooks:** "NFP missed by 96k. Here's what gold did in the first 15 minutes." (the number comes from the reported figures; check them before posting)
- **Status:** confirmed.

## 4. Gold: −39% from the January high, with a sell-side sweep on 25 November

- **What happened:** Gold set its record on 28–29 Jan 2026 (spot $5,589 **[reported]**, [Investing News](https://investingnews.com/top-5-gold-stories-2026-2655434466/), 1 Dec 2026). Futures high $5,586 on 29 Jan **[data]**. It fell to a 14-month low in November as yields and the dollar rose ([Investing News](https://investingnews.com/top-5-gold-stories-2026-2655434466/)): spot $3,539 on 20 Nov **[reported]**. On futures, the 20 Nov low ($3,503) was taken on 25 Nov ($3,425, a thin pre-Thanksgiving session) and price closed back above it **[data]**. That's −39% from the January high. Futures closed Friday 4 Dec at $3,783, +10.5% off the low **[data]**.
  - Note: the brief assumed "gold at highs". **It isn't.** Gold is in a deep correction, which is a better story for this audience.
- **Why traders care:** It's the creator's main market. Many retail traders bought the top and are now asking whether this is a bottom.
- **Engagement signal (proxy):** Year-in-review pieces already rank it among the top gold stories of 2026 ([Investing News](https://investingnews.com/top-5-gold-stories-2026-2655434466/), 1 Dec 2026). Goldman cut its gold forecast ([BeInsure](https://beinsure.com/news/gold-price-forecast-fed-rate-hikes-threaten-recovery/)).
- **ICT angle:** A textbook **sell-side sweep**. The 20 Nov low left obvious stops beneath it, 25 Nov ran them in a thin session, and price displaced back up. This sets up two lessons: (a) **ERL → IRL**: after the sweep, the draw is to internal gaps above; (b) **premium/discount on the higher timeframe**: price is in the deep discount half of the Jan–Nov range, which is where the creator's London Judas longs need to come from, if the higher-timeframe trend turns.
- **Content hooks:** "Gold fell 39%. The low that mattered took 3 days to get swept." · "How I'd read gold's November low with one rule."
- **Status:** confirmed. Spot and futures levels differ, so name the instrument.

## 5. USD/JPY back above 160, with Japan and the US warning

- **What happened:** On 4 Dec Japan and the US sent a warning as USD/JPY neared 160 ([BabyPips](https://www.babypips.com/news/headline-japan-us-send-warning-usd-jpy-nears-160-2026-12-04), 4 Dec 2026). **[data]** Close 4 Dec: 160.93. The 2026 high is 163.98 (23 Jul), the highest since 1986 **[reported]** ([Euronext/Reuters](https://live.euronext.com/en/financial-news/yen-records-biggest-weekly-drop-over-two-months-dollar-climbs-week)). Japan is suspected of intervening twice in 2026, in May and July ([BabyPips](https://www.babypips.com/analysis/headline-why-the-boj-guidance-did-more-for-the-yen-than-intervention-2026-07-03)).
- **Why traders care:** Intervention candles are some of the biggest single moves in FX, and they wipe out traders who are short the yen on high leverage.
- **Engagement signal (proxy):** Recurring "intervention watch" headlines. Every previous intervention went viral as a chart.
- **ICT angle:** 160–164 is old highs, i.e. **buy-side liquidity**, and price is drawn to it. But the same zone has an outside risk (intervention) that no PD array can see. The lesson: **know the difference between a liquidity draw and a policy trapdoor**, and size down near known intervention zones.
- **Content hooks:** "USD/JPY at 161: the liquidity is above, the trapdoor is too."
- **Status:** warning confirmed; no intervention confirmed this week.

## 6. AI sell-off: Nasdaq −2.4% on Friday

- **What happened:** On Friday 4 Dec the Nasdaq Composite fell 2.4% and the S&P 500 fell 1.5% **[data]**, led by AI stocks. The S&P finished roughly flat on the week ([AP via La Nación](https://www.lanacion.com.ar/usa/how-major-us-stock-indexes-fared-friday-1242026-nid04122026/), 4 Dec 2026). November was the worst November for stocks since 2008 **[reported]** ([TheStreet](https://pro.thestreet.com/market-commentary/stocks-build-on-best-week-since-april-2025-but-still-close-out-the-worst-november-since-2008)).
- **Why traders care:** It's risk-off across stocks and crypto in the same week as the Fed meeting.
- **Engagement signal (proxy):** Moderate. It was overshadowed by the BTC story.
- **ICT angle:** A good week for an **SMT** lesson: when NQ makes a lower low and ES doesn't (or the reverse), that divergence marks a failing move. TODO: needs a real ES/NQ chart from that day to show it. Don't claim an SMT happened without the chart.
- **Content hooks:** "NQ dropped 2.4%. Did ES confirm it? (SMT in one chart)"
- **Status:** confirmed.

## 7. MyForexFunds relaunch: announced for 23 Nov, still "relaunching shortly"

- **What happened:** MFF announced a relaunch for 23 Nov 2026 under new ownership after its legal win, with a new **Evolution** programme: 1-Step and 2-Step, $5k–$300k, with funded accounts that switch from "Partner" to "Intern" at 2% drawdown ([Finance Magnates](https://www.financemagnates.com/forex/myforexfunds-unveils-evolution-hitting-2-drawdown-gets-you-demoted-to-intern/); [Prop Firm Match](https://propfirmmatch.com/industry-news/myforexfunds-announces-relaunch-for-november-23-2026); [The Prop Journalist](https://thepropjournalist.com/news/my-forex-funds-relaunch/)). On **6 Dec 2026** the homepage still reads **"MyForexFunds Is On Its Way | Relaunching Shortly"**, with a "Get Notified" button ([myforexfunds.com](https://myforexfunds.com/), fetched 6 Dec 2026).
- **Why traders care:** It was one of the biggest prop-firm names before the 2023 shutdown. Former customers are waiting for account restoration, and the "Partner/Intern" switch is a new mechanic people will want explained.
- **Engagement signal (proxy):** Covered across the prop-firm trade press. Restoration updates draw comments from affected traders ([Prop Firm Match](https://propfirmmatch.com/perpetuals/industry-news/myforexfunds-details-account-restoration-plan)).
- **ICT angle:** Weak, which is fine; this is a prop-firm post. The useful angle is **rules arithmetic**: how a 2% switch level interacts with 1% vs 2% risk per trade.
- **Relevance to the creator:** He is becoming an MFF affiliate. **Do not publish referral CTAs until the relaunch is live and the final rules are on MFF's own site.** Every rule quoted must come from MFF's own pages on the posting date.
- **Content hooks:** "MyForexFunds is coming back. Here's what I'll check before I buy an eval."
- **Status:** **unconfirmed launch** (announced date passed; the site still says "relaunching shortly").

## 8. Prop-firm rule churn: 38 changes in 2026, 13 worse for traders

- **What happened:** One tracker logs 38 prop-firm rule changes across 16 firms in 2026, 13 of them worse for traders **[reported]** ([Prop Trading Vibes changelog](https://proptradingvibes.com/changelog), week of 30 Nov–6 Dec 2026). Closures this year include FundedSeat (28 Sep 2026) ([Finance Magnates](https://www.financemagnates.com/forex/futures-prop-firm-fundedseat-closes-due-to-limitations-from-big-trading-platforms/)). Retroactive rule changes drew backlash before (FundingTicks, Dec 2025) ([Finance Magnates](https://financemagnates.com/forex/prop-firm-fundingticks-faces-massive-backlash-after-retroactive-rule-change/)).
- **Why traders care:** Rule changes are the most common reason people lose an account they thought they were trading correctly.
- **Engagement signal (proxy):** Evergreen top theme on r/PropFirm (not measured this run).
- **ICT angle:** None directly. Pair it with risk rules: 2% in evaluations, 1% funded, 0.5% in a losing streak.
- **Content hooks:** "13 prop-firm rule changes this year made it harder to get paid. Read these 4 lines first."
- **Status:** confirmed per tracker. Verify the tracker's counts before quoting them.

## 9. FTMO: discounted 1-Step, futures beta, profit squeeze

- **What happened:** FTMO is running a 20% offer on the $100K 1-Step ([FTMO trading update](https://ftmo.com/au/blog/trading-updates/trading-update-5-nov-2026/), 5 Nov 2026). It launched a futures beta in Aug 2026 ([Finance Magnates](https://www.financemagnates.com/forex/prop-firm-ftmo-launches-futures-beta/)) and reported a 59% profit decline in September **[reported]** ([Finance Magnates FTMO tag](https://www.financemagnates.com/tag/ftmo)).
- **Why traders care:** The creator passed the FTMO 1-Step, so "is the 1-Step worth it at a discount?" is a natural post.
- **Engagement signal (proxy):** Low this week.
- **ICT angle:** None. It's a my-setup / proof post, with the FTMO certificate as proof (TODO: add it to the assets).
- **Status:** confirmed. Check the offer is still live before posting.

---

## Upcoming (next 7 days)

| Date (2026) | Event | Source |
|---|---|---|
| Tue 8 – Wed 9 Dec | **FOMC**: 25bp hike priced; new projections | [Trading Economics](https://tradingeconomics.com/articles/12042026175734.htm), [Admiral Markets](https://admiralmarkets.com/analytics/traders-blog/fed-rate-decision-december-2026-preview) |
| Thu 10 Dec | **US CPI** (November) | [Newsquawk](https://www.newsquawk.com/headlines/week-in-focus-december-7-11th-2026---highlights-include-fomc-us-cpi-rba-rbnz-snb-boc-and-uk-gdp), [Thrive in Markets](https://thriveinmarkets.com/calendar/2026-12-07/) |
| week of 7 Dec | RBA, RBNZ, SNB, BoC decisions; UK GDP | [Newsquawk](https://www.newsquawk.com/headlines/week-in-focus-december-7-11th-2026---highlights-include-fomc-us-cpi-rba-rbnz-snb-boc-and-uk-gdp) |
| TBC | ECB and BoJ December meetings: dates not confirmed by search; check the official calendars | — |
| TBC | MyForexFunds relaunch going live | [myforexfunds.com](https://myforexfunds.com/) |

## Not used / unconfirmed

- **ICT vs Romeotpt "CRT" live-trading challenge** ([Coin Edition](https://coinedition.com/romeotpt-vs-ict-can-a-live-trading-challenge-settle-the-crt-debate/)): undated in search results. Don't treat it as this week's news until a date is confirmed.
- **Gold "Rio Times" $4,472 on 18 Nov**: it conflicts with every other source and the data. Ignored.
- **Coinbase low of $41,679 "lowest since Jan 2024"** ([CryptoTicker](https://cryptoticker.io/en/bitcoin-crash-reasons-nsa-quantum-52000/)): the data shows $40,811 on Coinbase (5 Dec). Use the script's figure.
