import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillPrice, parseAds, searchBody, snapshot } from '../src/book.js';

const ad = (price, available, methods = ['BANK']) => ({
  adv: { price: String(price), surplusAmount: String(available), minSingleTransAmount: '50',
    maxSingleTransAmount: '5000', tradeMethods: methods.map((identifier) => ({ identifier })) },
  advertiser: { nickName: 'someone' },
});

test('parseAds keeps numbers and drops malformed ads', () => {
  const ads = parseAds({ data: [ad(13.2, 100), { adv: { price: 'x' } }, null] });
  assert.equal(ads.length, 1);
  assert.deepEqual(ads[0], { price: 13.2, available: 100, minFiat: 50, maxFiat: 5000, payTypes: ['BANK'] });
  assert.deepEqual(parseAds({}), []);
});

test('searchBody only asks for merchants when told to', () => {
  assert.equal(searchBody({ asset: 'USDT', fiat: 'BOB', tradeType: 'BUY', rows: 10, merchantsOnly: true }).publisherType, 'merchant');
  assert.equal('publisherType' in searchBody({ asset: 'USDT', fiat: 'BOB', tradeType: 'BUY', rows: 10 }), false);
});

test('fillPrice walks the book and is null when it is too thin', () => {
  const asks = [{ price: 10, available: 50 }, { price: 11, available: 100 }];
  assert.equal(fillPrice(asks, 50), 10);
  assert.equal(fillPrice(asks, 100), 10.5);
  assert.equal(fillPrice(asks, 500), null);
});

test('snapshot: best prices, spread, depth, and no advertiser names', () => {
  const asks = parseAds({ data: [ad(13.4, 300, ['BANK', 'QR']), ad(13.3, 200)] });
  const bids = parseAds({ data: [ad(13.1, 400), ad(13.2, 100, ['QR'])] });
  const s = snapshot({ asset: 'USDT', fiat: 'BOB', asks, bids, at: new Date('2026-11-25T12:00:00Z'), fillAmounts: [100] });
  assert.equal(s.bestAsk, 13.3);
  assert.equal(s.bestBid, 13.2);
  assert.equal(s.spread, 0.1);
  assert.equal(s.spreadPct, 0.758);
  assert.equal(s.askDepth, 500);
  assert.deepEqual(s.buyFillPrice, { 100: 13.3 });
  assert.deepEqual(s.paymentMethods, { BANK: 3, QR: 2 });
  assert.equal(JSON.stringify(s).includes('someone'), false);
});

test('snapshot with one empty side has nulls, not NaN', () => {
  const s = snapshot({ asset: 'USDT', fiat: 'BOB', asks: [], bids: parseAds({ data: [ad(13, 10)] }) });
  assert.equal(s.bestAsk, null);
  assert.equal(s.spread, null);
  assert.equal(JSON.stringify(s).includes('NaN'), false);
});
