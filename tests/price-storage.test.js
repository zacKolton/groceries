import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.GROCERY_DATABASE_PATH = ':memory:';
const { savePrice, savePrices, getStoredPrices, getPriceHistory, searchStoredPrices, getLatestPrices, comparePrices } = await import('../src/database/prices.js');
const price = { date: '2026-12-20', retailer: 'superstore', store: '1511', storeAddress: null, productName: 'Milk 4 L', productPrice: 5, productId: '1' };

test('stores daily observations, updates duplicates, and retrieves history', async () => {
  await savePrices([price, { ...price, date: '2026-12-21', productPrice: 6 }]);
  await savePrice({ ...price, date: '2026-12-21', productPrice: 6.5 });
  const history = await getPriceHistory({ retailer: 'superstore', store: '1511', productId: '1' });
  assert.equal(history.length, 2);
  assert.equal(history[0].productPrice, 6.5);
  assert.equal((await getStoredPrices({ startDate: '2026-12-21' })).length, 1);
  assert.equal((await searchStoredPrices({ productName: 'milk' })).length, 2);
  assert.equal((await getLatestPrices({ retailer: 'superstore' }))[0].productPrice, 6.5);
  assert.equal((await comparePrices({ productName: 'Milk 4 L' })).length, 1);
  assert.equal((await comparePrices({ productName: 'Milk' })).length, 0);
});

test('enforces fallback uniqueness for null stores and missing product IDs', async () => {
  const fallback = { ...price, date: '2026-12-22', store: null, productId: null };
  await savePrice(fallback);
  await savePrice({ ...fallback, productPrice: 7 });
  const stored = await getStoredPrices({ date: '2026-12-22', store: null });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].productPrice, 7);
  assert.equal(await savePrices([{ ...price, productPrice: null }]), 0);
  await assert.rejects(savePrices([price, { ...price, productPrice: 'invalid' }]), { code: 'INVALID_PARAMETERS' });
  assert.equal((await getStoredPrices({ date: '2026-12-20' }))[0].productPrice, 5);
  assert.equal((await getLatestPrices({ endDate: '2026-12-20' }))[0].productPrice, 5);
});

test('database itself enforces uniqueness and rolls back a failed batch', async () => {
  const { database } = await import('../src/database/database.js');
  assert.throws(() => database.prepare('INSERT INTO prices (date, retailer, store, storeAddress, productName, productPrice, productId) VALUES (?, ?, ?, ?, ?, ?, ?)').run('2026-12-22', 'superstore', null, null, 'Milk 4 L', 8, null), /UNIQUE/);
  await assert.rejects(savePrices([
    { ...price, date: '2026-12-23' },
    { ...price, date: '2026-12-24', storeAddress: { invalid: true } },
  ]), { code: 'DATABASE_FAILURE' });
  assert.equal((await getStoredPrices({ date: '2026-12-23' })).length, 0);
});

test('preserves advertised units, reference prices and offer details in history', async () => {
  const pie = { ...price, retailer: 'food-fare', store: '1000-1053', productName: 'Beef pie', productId: 'pie', productPrice: 2.5, priceUnit: 'each', referencePrice: 2.99, offerQuantity: 2, offerPrice: 5 };
  const bananas = { ...pie, productName: 'Bananas', productId: 'banana', productPrice: 2.62, priceUnit: 'kg', referencePrice: 2.62, offerQuantity: null, offerPrice: null };
  await savePrices([pie, bananas]);
  assert.deepEqual((await getPriceHistory({ retailer: 'food-fare', productId: 'pie' }))[0], pie);
  assert.deepEqual((await getPriceHistory({ retailer: 'food-fare', productId: 'banana' }))[0], bananas);
  await savePrice({ ...pie, productPrice: 3, referencePrice: 3.5, offerQuantity: null, offerPrice: null });
  const updated = (await getPriceHistory({ retailer: 'food-fare', productId: 'pie' }))[0];
  assert.equal(updated.productPrice, 3);
  assert.equal(updated.referencePrice, 3.5);
  assert.equal(updated.offerQuantity, null);
  assert.equal(updated.offerPrice, null);
});
