import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

test('initialization upgrades an existing database without losing observations', () => {
  const directory = mkdtempSync(join(tmpdir(), 'grocery-migration-'));
  const databasePath = join(directory, 'prices.sqlite');
  const legacyDatabase = new DatabaseSync(databasePath);
  legacyDatabase.exec(`CREATE TABLE prices (date TEXT NOT NULL, retailer TEXT NOT NULL, store TEXT, storeAddress TEXT, productName TEXT NOT NULL, productPrice REAL NOT NULL, productId TEXT);
    INSERT INTO prices VALUES ('2026-12-21', 'food-fare', '1000-1053', NULL, 'Beef pie', 5, 'pie');`);
  legacyDatabase.close();
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { getStoredPrices, savePrice } from './src/database/prices.js';
    const previous = (await getStoredPrices())[0];
    await savePrice({ ...previous, productPrice: 2.5, priceUnit: 'each', referencePrice: 2.99, offerQuantity: 2, offerPrice: 5 });
    console.log(JSON.stringify({ previous, updated: (await getStoredPrices())[0] }));
  `], { cwd: process.cwd(), env: { ...process.env, GROCERY_DATABASE_PATH: databasePath }, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.previous.productPrice, 5);
  assert.equal(output.previous.priceUnit, null);
  assert.equal(output.updated.productPrice, 2.5);
  assert.equal(output.updated.priceUnit, 'each');
  assert.equal(output.updated.offerQuantity, 2);
  assert.equal(output.updated.offerPrice, 5);
  assert.equal(output.updated.referencePrice, 2.99);
  rmSync(directory, { recursive: true, force: true });
});
