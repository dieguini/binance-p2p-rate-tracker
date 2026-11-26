// Pure functions over Binance P2P's public ad search: no network, no SDK, so they are testable.

export const ENDPOINT = 'https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search';

/** The request body for one side of the book. tradeType BUY = ads where a user buys the asset (merchants sell). */
export function searchBody({ asset, fiat, tradeType, rows, payTypes, merchantsOnly }) {
  return {
    asset, fiat, tradeType, page: 1, rows,
    payTypes: payTypes ?? [],
    ...(merchantsOnly ? { publisherType: 'merchant' } : {}),
  };
}

/** Ads of one search response as plain numbers; malformed entries are dropped, never guessed. */
export function parseAds(json) {
  const data = Array.isArray(json?.data) ? json.data : [];
  return data.flatMap((d) => {
    const a = d?.adv;
    const price = Number(a?.price);
    const available = Number(a?.surplusAmount ?? a?.tradableQuantity);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(available)) return [];
    return [{
      price,
      available,
      minFiat: Number(a?.minSingleTransAmount) || null,
      maxFiat: Number(a?.dynamicMaxSingleTransAmount ?? a?.maxSingleTransAmount) || null,
      payTypes: (a?.tradeMethods ?? []).map((m) => m?.identifier ?? m?.tradeMethodName).filter(Boolean),
    }];
  });
}

const round = (n, d = 4) => Math.round(n * 10 ** d) / 10 ** d;
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/** Volume-weighted price to fill `amount` of the asset walking the book; null when the book is too thin. */
export function fillPrice(ads, amount) {
  let left = amount, cost = 0;
  for (const ad of ads) {
    const take = Math.min(left, ad.available);
    cost += take * ad.price; left -= take;
    if (left <= 1e-9) return round(cost / amount);
  }
  return null;
}

/**
 * One snapshot of the market from both sides.
 * asks: ads selling the asset (a user BUYs), best = lowest price.
 * bids: ads buying the asset (a user SELLs), best = highest price.
 * Advertisers' names are never included: the output is aggregates only.
 */
export function snapshot({ asset, fiat, asks, bids, at = new Date(), fillAmounts = [100, 500, 1000] }) {
  const a = [...asks].sort((x, y) => x.price - y.price);
  const b = [...bids].sort((x, y) => y.price - x.price);
  const bestAsk = a[0]?.price ?? null;
  const bestBid = b[0]?.price ?? null;
  const spread = bestAsk != null && bestBid != null ? bestAsk - bestBid : null;
  const pay = {};
  for (const ad of [...a, ...b]) for (const p of ad.payTypes) pay[p] = (pay[p] ?? 0) + 1;
  return {
    timestamp: at.toISOString(),
    asset, fiat,
    bestAsk, bestBid,
    mid: bestAsk != null && bestBid != null ? round((bestAsk + bestBid) / 2) : null,
    spread: spread == null ? null : round(spread),
    spreadPct: spread == null || !bestBid ? null : round((spread / bestBid) * 100, 3),
    top5AskAvg: avg(a.slice(0, 5).map((x) => x.price)) == null ? null : round(avg(a.slice(0, 5).map((x) => x.price))),
    top5BidAvg: avg(b.slice(0, 5).map((x) => x.price)) == null ? null : round(avg(b.slice(0, 5).map((x) => x.price))),
    askDepth: round(a.reduce((s, x) => s + x.available, 0), 2),
    bidDepth: round(b.reduce((s, x) => s + x.available, 0), 2),
    buyFillPrice: Object.fromEntries(fillAmounts.map((n) => [n, fillPrice(a, n)])),
    sellFillPrice: Object.fromEntries(fillAmounts.map((n) => [n, fillPrice(b, n)])),
    adsSeen: { asks: a.length, bids: b.length },
    paymentMethods: Object.fromEntries(Object.entries(pay).sort((x, y) => y[1] - x[1])),
  };
}
