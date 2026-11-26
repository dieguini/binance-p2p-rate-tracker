// Binance P2P rate tracker: one aggregate snapshot of the P2P book per run (schedule it on Apify
// for a time series). Read-only, public endpoint, no Binance account or key.
import { Actor, log } from 'apify';
import { ENDPOINT, parseAds, searchBody, snapshot } from './book.js';

await Actor.init();
const input = (await Actor.getInput()) ?? {};
const asset = String(input.asset ?? 'USDT').toUpperCase();
const fiats = (input.fiats?.length ? input.fiats : ['BOB']).map((f) => String(f).toUpperCase());
const rows = Math.min(Math.max(Number(input.rows ?? 20), 1), 20);
const merchantsOnly = input.merchantsOnly ?? true;
const payTypes = input.payTypes ?? [];
const fillAmounts = input.fillAmounts?.length ? input.fillAmounts.map(Number) : [100, 500, 1000];

async function side(fiat, tradeType) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'p2p-rate-tracker/1.0' },
        body: JSON.stringify(searchBody({ asset, fiat, tradeType, rows, payTypes, merchantsOnly })),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseAds(await res.json());
    } catch (err) {
      log.warning(`${fiat} ${tradeType} attempt ${attempt} failed: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  return [];
}

let saved = 0;
for (const fiat of fiats) {
  const [asks, bids] = [await side(fiat, 'BUY'), await side(fiat, 'SELL')];
  if (!asks.length && !bids.length) {
    log.error(`No ads for ${asset}/${fiat}: skipped (the pair may not exist on P2P).`);
    continue;
  }
  const snap = snapshot({ asset, fiat, asks, bids, fillAmounts });
  await Actor.pushData(snap);
  log.info(`${asset}/${fiat}: ask ${snap.bestAsk} · bid ${snap.bestBid} · spread ${snap.spreadPct}%`);
  saved++;
}
if (!saved) await Actor.fail('No market data for any requested fiat.');
await Actor.exit();
