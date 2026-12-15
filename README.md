# Longtail Desk

Solana long-tail tokens, screened live. Risk first, size second, decision logged.

Built for the CoinGecko x Superteam **Long Tail** hackathon, Trading and
Financial Markets track, during the hackathon window (December 2026).

## What it does

A Solana trader hunting below the top ranks opens one desk and can:

1. **Screen** the live CoinGecko Solana-ecosystem tape (100 tokens by
   volume), filtered to true long-tail size. Stablecoins, wrapped and
   tokenized-stock rows are excluded because they are not long-tail trades.
2. **Read the verdict.** Every token gets a desk score from 0 to 100 and a
   Trade, Watch or Avoid verdict, with the reasons printed next to it.
   The score is computed by this app from CoinGecko fields. It is not a
   CoinGecko field, and the UI says so.
3. **Size the position from the stop.** Account size, risk percent, entry
   and stop produce units, notional and max loss. No leverage is assumed;
   the position is capped at account size.
4. **Check wallet exposure on Solana mainnet.** Paste a public address for
   a read-only SOL balance and token-account count. Nothing is signed.
5. **Log the decision** with score, reasons, entry, stop and max loss,
   kept in the browser and exportable as JSON.

The numbers must be right and the risk visible. The desk never promises
profit and never executes a trade.

## How CoinGecko data is used

CoinGecko is the core of the product. The server reads
`/coins/markets?category=solana-ecosystem` with 7-day sparklines, caches
for 60 seconds, and the desk derives everything from those fields:
turnover against market cap (liquidity), cap size band, 24h move sanity,
and distance from all-time high. Price, volume, cap, 24h high and low,
cap rank and the sparkline are shown with CoinGecko attribution wherever
the data appears.

Without a key the public API is used. Set `COINGECKO_API_KEY` and the
server switches to `pro-api.coingecko.com` with the key kept server-side.

## How Solana is used

Solana mainnet onchain data, read-only through JSON-RPC:
`getBalance` and `getTokenAccountsByOwner` for wallet exposure, valued
at the live CoinGecko SOL price. The server only allows those read
methods through its proxy. No wallet connection, no signing, no custody.

## Run it

Requires Node 18 or newer. No dependencies.

```bash
cp .env.example .env   # optional, works with no key
node server.js         # http://localhost:8080
node test.js           # scoring tests
```

Open `http://localhost:8080/?demo=1` to see the desk pre-filled: top
token selected and sized, wallet check run.

## Scoring, in plain words

Four buckets, 100 points: liquidity 35 (24h volume against market cap),
size 25 (true long-tail band scores full), momentum sanity 25 (orderly
24h moves score, vertical moves score zero), room 15 (distance from
all-time high, deep drawdowns flagged to check the token is alive).
65 and up is Trade, 45 and up is Watch, below is Avoid. Every verdict
prints its reasons. Judges can disagree with the weights; they cannot
miss how a number was made.

## Honest limits

- Public CoinGecko API rate limits apply without a key. The 60-second
  server cache keeps one desk well inside them. If the feed fails, the
  desk says so and offers labelled demo data, never silent fake rows.
- Wallet exposure counts token accounts, it does not value each holding.
- Scores are a screening aid, not financial advice.

Market data by [CoinGecko](https://www.coingecko.com).

## Screenshots

![Longtail Desk demo state](shots/demo.png)

![Longtail Desk desktop](shots/desktop.png)

![Longtail Desk mobile](shots/mobile.png)
