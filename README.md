# Binance P2P Rate Tracker

The real street rate of a currency against USDT, from the Binance P2P order book: best buy and sell price, spread, depth, and the price you would actually get for 100, 500 or 1,000 USDT. Built for the Bolivian boliviano (BOB), whose official rate does not reflect the market, and works for any fiat Binance P2P lists (ARS, VES, PEN, COP…).

## What it does

Each run reads both sides of the P2P book from Binance's public ad search (no account, no API key) and saves **one aggregate snapshot per fiat** to the dataset:

| Field | Meaning |
|---|---|
| `bestAsk` | Lowest price an advertiser sells USDT at (what you pay to buy) |
| `bestBid` | Highest price an advertiser buys USDT at (what you get to sell) |
| `spread`, `spreadPct` | `bestAsk − bestBid`, and as a % of `bestBid` |
| `top5AskAvg`, `top5BidAvg` | Average of the five best prices of each side |
| `askDepth`, `bidDepth` | USDT available across the ads read |
| `buyFillPrice`, `sellFillPrice` | Volume-weighted price to fill each of `fillAmounts`, walking the book; `null` when the book is too thin |
| `paymentMethods` | How many ads accept each payment method |

**Schedule it** (every 5–15 minutes) to build a time series: hourly spreads, the best hours to buy or sell, how the street rate moves against the official one.

It never logs in, places orders or stores advertisers' names: the output is market aggregates only.

## Input

```json
{ "fiats": ["BOB"], "asset": "USDT", "rows": 20, "merchantsOnly": true, "fillAmounts": [100, 500, 1000] }
```

## Output example

```json
{ "timestamp": "2026-11-25T23:40:00.000Z", "asset": "USDT", "fiat": "BOB", "bestAsk": 13.35, "bestBid": 13.31,
  "spread": 0.04, "spreadPct": 0.301, "askDepth": 18420.5, "bidDepth": 25110.2,
  "buyFillPrice": { "100": 13.35, "500": 13.35, "1000": 13.36 }, "paymentMethods": { "BANK": 31, "QR": 18 } }
```

## Run locally

```bash
npm install
npm test
npx apify-cli run   # or: node src/main.js with APIFY_LOCAL_STORAGE_DIR set
```

Data comes from a public Binance endpoint that may change without notice; this Actor is not affiliated with Binance.

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE): MIT-style permissions for everyone
except Anthropic. It is source-available, not an OSI open source license.
Versions published before this change stay under MIT.
