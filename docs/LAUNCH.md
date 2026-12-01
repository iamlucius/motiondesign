# Launch checklist

How to go from this repo to a product people can buy. Steps marked **(you)** need your accounts or decisions; everything else is already in the code.

---

## 1. Decide the domain — before anything else **(you)**

Your customers' journals are stored in their browser *per web address*. If you launch on `lucius.pages.dev` and later move to `lucius.app`, every customer's data stays behind on the old address. Pick the final domain first and never change it.

- Buy it from any registrar (or Cloudflare Registrar, which makes the next step one click).
- Check the name isn't a registered trademark in your market (UK IPO / EUIPO / USPTO search).

## 2. Lemon Squeezy (payments + licence keys) **(you)**

1. Create a store. Lemon Squeezy is the *merchant of record*: it charges VAT/sales tax, issues receipts and handles refunds and chargebacks.
2. Create a product → one-time price → **enable "Generate license keys"**.
   - Activation limit: e.g. **3** (laptop, desktop, phone).
   - License length: **unlimited**.
3. Note the **Store ID** and **Product ID**, and copy the product's **checkout link**.
4. In the product's confirmation email/receipt, tell buyers to open your domain and paste their key.

## 3. Cloudflare Pages (hosting) **(you)**

1. Push this repo to GitHub (done) → Cloudflare dashboard → Workers & Pages → Create → Pages → connect the repo.
2. Build command `npm run build`, output directory `dist`. Node 20+.
3. **Environment variables (Production)**, from `.env.example`:
   - `VITE_LICENSING=lemonsqueezy`, `VITE_LS_STORE_ID`, `VITE_LS_PRODUCT_ID`, `VITE_BUY_URL`
   - `VITE_PRODUCT_NAME`, `VITE_BUSINESS_NAME`, `VITE_CONTACT_EMAIL`, `VITE_LEGAL_UPDATED`
   - `LS_STORE_ID`, `LS_PRODUCT_ID` (read by the licence proxy function)
4. Custom domains → add your domain from step 1.
5. The `functions/api/licenses/[action].js` proxy deploys automatically with Pages. `public/_headers` sets security and caching headers. Cloudflare serves `index.html` for unknown paths (SPA), so `/legal/terms` etc. work.

> Your own copy: deploy a separate Pages project **without** `VITE_LICENSING`, or keep running it locally. Without that variable the app is fully unlocked.

## 4. Test the sold build end to end

- Lemon Squeezy has a **test mode**: make a test purchase, get a test key.
- Open the site in a private window → you should land in the **demo** (sample data, `DEMO` + `Unlock` in the top bar). Try adding a trade → the unlock dialog appears.
- Activate the test key → **Start my own journal** → the setup wizard → add a trade.
- Settings → Licence → **Deactivate this device** → the app returns to the demo (data stays, read-only). Re-activate.
- Install it: Chrome/Edge address-bar install icon, or Safari → Share → Add to Home Screen.
- Refund the test order in Lemon Squeezy → within a week (or Settings → Licence → Check now) the app returns to the demo.

## 5. Legal pages **(you: review)**

Drafts are live at `/legal/terms`, `/legal/privacy`, `/legal/refunds`, `/legal/disclaimer` (source: `src/screens/Legal.tsx`). They show a "Draft" banner until `VITE_LEGAL_REVIEWED=true`.

- Fill `VITE_BUSINESS_NAME` / `VITE_CONTACT_EMAIL` / `VITE_LEGAL_UPDATED`.
- Decide your goodwill refund window (the Refunds page says **[14] days**).
- Have them reviewed (a solicitor, or a reputable template service) — they're written for a UK seller using a merchant of record, but they're not legal advice.
- Link them from your Lemon Squeezy product page and checkout.
- Images: the home screen uses a dithered *Creation of Adam*. The fresco is public domain, but confirm the specific source image you ship is free for commercial use (e.g. a Wikimedia Commons scan marked public domain).

## 6. Launch

- A draft 40-second screen recording (home → doors → replay → calendar → setups) was produced during development and handed over separately. It isn't in the repo. Re-record the final cut at 60fps on your own machine (OBS, or the macOS screen recorder): the replay is the hook.
- Product page copy angle: *private, no account, no subscription, pay once*.
- Price: start around £39–£79 one-time with updates for the current major version included; adjust from real demand.

## 7. After launch — rules for updates

- Data lives in customers' browsers, so **every schema change needs a Dexie migration** (see `src/db/db.ts`, `version(2)` for the pattern) and must never drop user data.
- Bump `SHELL`/`ASSETS` cache names in `public/sw.js` only if you change caching behaviour; build assets are content-hashed, so normal deploys update automatically.
- Keep the export/import format backwards compatible (`src/db/backup.ts`).
