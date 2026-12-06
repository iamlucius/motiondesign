# TODO: what only you can fill in

Nothing here was guessed. Every gap is left as a visible TODO, and the renderer warns about any still showing on a slide. Tick items off as you go.

## 1. Brand placeholders → `content/brand/PLACEHOLDERS.md`

Replace the `TODO…` text in the second column. Every carousel picks the value up on its next render.

| Key | What to put | Blocks |
|---|---|---|
| `{{X_HANDLE}}` | Your X handle, e.g. @… | BTC carousel slide 10 |
| `{{WEBSITE_URL}}` | Site home page | CTA slides, articles |
| `{{MFF_REFERRAL_LINK}}` | MyForexFunds affiliate link (**only once the relaunch is live**) | captions, articles |
| `{{MFF_REFERRAL_CODE}}` | Discount/referral code, if MFF gives one | CTA slides |
| `{{MFF_REFERRAL_CTA}}` | The full CTA line, starting "#ad" and ending "(affiliate link)" | end of every educational post; BTC slide 10 |
| `{{FTMO_CERT_IMAGE}}` | Path to your FTMO 1-Step certificate image (put it in `content/brand/art/src/`) | proof / setup posts |
| `{{LINK_EXTERNAL_LIQUIDITY}}` | Article URL | BTC slide 10 + caption |
| `{{LINK_INTERNAL_LIQUIDITY}}` | Article URL | ICT-concept posts |
| `{{LINK_CONFLUENCES}}` | Article URL | SMT / premium-discount posts |
| `{{LINK_ENTRY_POINTS}}` | Article URL | setup posts |
| `{{LINK_INVALIDATION}}` | Article URL | setup posts |
| `{{LINK_TIMEFRAME_ALIGNMENT}}` | Article URL | setup posts |
| `{{LINK_RISK_MANAGEMENT}}` | Article URL | I-009 risk ladder |
| `{{LINK_GETTING_FUNDED}}` | Article URL | prop-firm posts, and the fallback CTA while MFF isn't live |

## 2. Before posting the BTC carousel (`content/carousels/btc-10pct-days/`)

- [ ] Fill `X_HANDLE`, `LINK_EXTERNAL_LIQUIDITY` and (if MFF is live) `MFF_REFERRAL_CTA`, then re-render: `node content/brand/kit/render.mjs content/carousels/btc-10pct-days/render/slides.html`
- [ ] **Decision (compliance #1):** MFF isn't live, so either delete slide 10's "Get funded" row and the ⟨ad⟩ caption lines, or wait until it is.
- [ ] **Decision (compliance #2):** whether referrals go on crypto posts at all. It's suggested you check with a UK financial-promotions adviser before making that standard.
- [ ] Open the Fox Business and Al Jazeera links on slide 2 yourself; this environment couldn't load them (`compliance.md` → Sources checked).
- [ ] Optional: slide 3 wording ("The obvious stops sat under…"), compliance #8.

## 3. Data only you have → `content/stats/data/`

- [ ] **Spot XAUUSD CSV** from your broker (daily + 15m, as far back as it goes; columns `time,open,high,low,close[,volume]`; say the time zone). Until then gold stats use **GC=F futures**, which differ from spot. Needed for I-003 and I-004.
- [ ] **Journal trade exports** with chart screenshots (symbol, TF, date, NY times, entry/stop/target, R). Needed for I-006 (London Judas, "the setup that made me profitable"), I-004 slide 7, I-008's real example, and a follow-up to the BTC carousel if a 4H MSS forms.
- [ ] **Time-sensitive:** I-005 (NFP on gold) needs 5-minute data for 4 Dec 2026. Yahoo only keeps ~60 days, so run that script before early Feb 2027 or export the 5m bars from your platform.

## 4. Check my descriptions of how you trade

- [ ] Killzones in `content/stats/scripts/_data.py` (`SESSIONS_NY`): Asia 20–00, London 02–05, NY AM 07–10, London close 10–12 (NY time). Edit if yours differ.
- [ ] Your three setups and the 2% / 1% / 0.5% risk rules as written in `.claude/agents/ict-educator.md`.
- [ ] Tone, banned phrases and sign-offs in `content/brand/VOICE.md`.

## 5. Prop-firm facts (never quoted from memory)

- [ ] MyForexFunds: is the relaunch live, and are the rules on its own site? Until then I-007 stays **blocked** and no referral goes out.
- [ ] I-002 (FOMC thread, use by 8 Dec): quote your firm's news-trading rule from its own site, with the date you checked.

## 6. Art

- [ ] One or two **public-domain photos of marble busts** (museum open-access, plain background) in `content/brand/art/src/`. The procedural bust (`bust-dots.png`) is too crude to use; the column, globe and *Creation of Adam* are fine. Dither with `content/brand/kit/dither.py` (see `kit/README.md`).

## 7. Trend sources

- [ ] Reddit is blocked by this environment's network policy, and X/TikTok sit behind logins. Either paste posts you're seeing into `content/trends/inbox.md` before each `/trend-scan`, or allow `www.reddit.com` in the environment's network settings.

## 8. After posting

- [ ] Log each post in `content/performance/log.md` about 48 hours after posting (impressions, likes, saves, follows). After 10 posts, hook-writer starts promoting winners into `HOOK_BANK.md`.
