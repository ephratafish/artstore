# Ephrata — portfolio & shop

A SvelteKit 3 site to show and sell original paintings. Buyers pay with telebirr or CBE from their own app, paste the transaction number or receipt link (or the whole SMS), and the payment is checked through [verify.et](https://verify.et) before the order is confirmed.

## Run it

```sh
npm install
cp .env.example .env   # then fill it in
npm run dev
```

With `VERIFY_ET_MOCK=true` and no API key, checkout runs in **test mode** during development: any reference starting with `TEST` passes (`TEST12000` pretends 12,000 birr was paid).

## Make it yours

| What | Where |
| --- | --- |
| Paintings: photos, titles, sizes, prices, text, order, hide or remove | `/studio/works` |
| Name, email, phone, links, portrait, home and About text | `/studio/details` |
| **telebirr / CBE accounts buyers pay to** | `/studio/payments` (asks for the password again) |
| Series names; adding another bank | `src/lib/artworks.ts` → `series`; `src/lib/site.ts` → `paymentMethods` |
| Videos page | `npm run sync:tiktok` pulls new TikToks (needs yt-dlp and ffmpeg) into `src/lib/videos.json` and `static/videos/` |
| FAQ answers | `src/lib/content.ts` |
| Colours and fonts | `src/app.css` (`:root` = dark default, `[data-theme=light]`) |

The lists in `artworks.ts` and `site.ts` are only starting values: once you save something in the studio, the saved version is used and later edits to those files have no effect on it.

Photos are shrunk in the browser to 2000 px before uploading. Studio edits are stored next to the orders: in the `content` and `media` collections in MongoDB, or in `data/content.json` and `data/media/` on disk.

## How a purchase is checked

`src/routes/works/[slug]/buy/+page.server.ts` sends the reference to `POST https://verify.et/api/verify` (`src/lib/server/verify.ts`) along with your account as `settlementAccount`. An order is only created when all of these hold:

- verify.et says the transaction is real and successful
- the amount is at least the price, in ETB
- the money went to **your** account (verify.et's settlement match, the masked receiver account, or the receiver name)
- the payment is less than 14 days old (`maxPaymentAgeDays` in `site.ts`)
- that receipt hasn't already been used for another order

Orders where verify.et couldn't show the receiver or payment date, or had already confirmed the same receipt before, are saved with a ⚠ note in `/studio` to check by hand.

A slow check is resumed, not restarted, when the buyer presses verify again, so it doesn't use extra credits. If verification stops working, look for `[verify.et]` in the server logs: `401`/`403` is the API key (it needs `verification:write`), `402` means you're out of credits.

The official integration notes are installed as a Claude Code skill in `.claude/skills/verify-et-api` (update with `npx skills add NegusNati/verify-et-api`).

If two people pay for the same piece at the same moment, the second order is saved as **refund due** and the buyer is told they'll be refunded.

## Orders

Orders are stored in one of two places, picked automatically:

- **MongoDB**, when `MONGODB_URI` is set. Required on Vercel. Uses the `orders` collection in a database called `ephrata` (change with `MONGODB_DB`). Unique indexes, created automatically, stop a receipt or a painting being used twice.
- **`data/orders.json`** otherwise (git-ignored; it holds customer details). Fine locally and on any host with a permanent disk.

On Vercel without MongoDB, checkout stays closed so nobody pays for an order that can't be saved.

With `MONGODB_URI` in your local `.env`, local orders **and studio edits** go to that same database and show up on the live site. Set `MONGODB_DB=ephrata_dev` locally to keep them apart.

See orders at `/studio`: set `ADMIN_PASSWORD` and sign in at `/studio/login`. Sessions last 14 days; five wrong guesses lock that IP out for 15 minutes; changing the password signs everyone out.

## Deploy

### Vercel

The build switches to `@sveltejs/adapter-vercel` automatically when Vercel builds it.

1. Import the GitHub repo. **Framework Preset: SvelteKit** (leave Build Command and Output Directory on their defaults — don't set `public`).
2. In MongoDB Atlas → **Network Access**, allow `0.0.0.0/0`: Vercel has no fixed IP addresses.
3. **Settings → Environment Variables**: add `MONGODB_URI`, `VERIFY_ET_API_KEY` and `ADMIN_PASSWORD`.
4. Redeploy.

### Any Node host (VPS, Railway, Render, Fly)

```sh
npm run build
node build
```

Set `VERIFY_ET_API_KEY` and `ADMIN_PASSWORD`, and either give it a persistent disk for `ORDERS_FILE` or set `MONGODB_URI`. Also set `BODY_SIZE_LIMIT=5M`, or photo uploads over 512 KB are refused. Mock mode never runs in production.
