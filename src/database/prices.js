import { database } from './database.js';
import { GroceryError } from '../shared/utils/errors.js';

const insert = database.prepare(`INSERT INTO prices (date, retailer, store, storeAddress, productName, productPrice, productId, priceUnit, referencePrice, offerQuantity, offerPrice)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET storeAddress = excluded.storeAddress,
  productName = excluded.productName, productPrice = excluded.productPrice, priceUnit = excluded.priceUnit,
  referencePrice = excluded.referencePrice, offerQuantity = excluded.offerQuantity, offerPrice = excluded.offerPrice`);

function validate(price) {
  if (!price || typeof price.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(price.date) || typeof price.retailer !== 'string' || !price.retailer || typeof price.productName !== 'string' || !price.productName || (price.productPrice !== null && (typeof price.productPrice !== 'number' || !Number.isFinite(price.productPrice) || price.productPrice < 0)) || (price.productId != null && (typeof price.productId !== 'string' || !price.productId)) || (price.store != null && (typeof price.store !== 'string' || !price.store))) {
    throw new GroceryError('INVALID_PARAMETERS', 'Price must include a date, retailer, product name, a numeric or null price, and string identifiers', { operation: 'savePrices' });
  }
}

export async function savePrice(price) {
  return savePrices([price]);
}

export async function savePrices(prices) {
  if (!Array.isArray(prices)) {
    throw new GroceryError('INVALID_PARAMETERS', 'savePrices requires an array', { operation: 'savePrices' });
  }
  for (let index = 0; index < prices.length; index++) {
    validate(prices[index]);
  }
  let transactionStarted = false;
  let saved = 0;
  try {
    database.exec('BEGIN');
    transactionStarted = true;
    for (let index = 0; index < prices.length; index++) {
      const price = prices[index];
      if (price.productPrice !== null) {
        insert.run(price.date, price.retailer, price.store ?? null, price.storeAddress ?? null, price.productName, price.productPrice, price.productId ?? null, price.priceUnit ?? null, price.referencePrice ?? null, price.offerQuantity ?? null, price.offerPrice ?? null);
        saved++;
      }
    }
    database.exec('COMMIT');
    return saved;
  } catch (error) {
    if (transactionStarted) {
      database.exec('ROLLBACK');
    }
    throw new GroceryError('DATABASE_FAILURE', 'Could not save prices', { operation: 'savePrices' }, error);
  }
}

function getConditions(options) {
  const conditions = [];
  const values = [];
  const fields = ['retailer', 'store', 'productId', 'date'];
  for (let index = 0; index < fields.length; index++) {
    const field = fields[index];
    if (options[field] === null && ['store', 'productId'].includes(field)) {
      conditions.push(`${field} IS NULL`);
    } else if (options[field] !== undefined) {
      conditions.push(`${field} = ?`);
      values.push(options[field]);
    }
  }
  if (options.startDate !== undefined) {
    conditions.push('date >= ?');
    values.push(options.startDate);
  }
  if (options.endDate !== undefined) {
    conditions.push('date <= ?');
    values.push(options.endDate);
  }
  if (options.productName !== undefined) {
    conditions.push("productName LIKE ? ESCAPE '\\'");
    values.push(`%${options.productName.replace(/[\\%_]/g, '\\$&')}%`);
  }
  return { conditions, values };
}

function read(options, latest = false, exactName = false) {
  try {
    const { conditions, values } = getConditions(options);
    if (exactName) {
      conditions.push('productName = ? COLLATE NOCASE');
      values.push(options.productName);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const source = latest ? `(SELECT *, ROW_NUMBER() OVER (PARTITION BY retailer, store, CASE WHEN productId IS NULL THEN 0 ELSE 1 END, COALESCE(productId, productName) ORDER BY date DESC) AS rowNumber FROM prices ${where}) WHERE rowNumber = 1` : `prices ${where}`;
    return database.prepare(`SELECT date, retailer, store, storeAddress, productName, productPrice, productId, priceUnit, referencePrice, offerQuantity, offerPrice FROM ${source} ORDER BY date DESC, retailer, store, productName`).all(...values).map((row) => ({ ...row }));
  } catch (error) {
    throw new GroceryError('DATABASE_FAILURE', 'Could not retrieve stored prices', { operation: 'readPrices' }, error);
  }
}

export async function getStoredPrices(options = {}) {
  return read(options);
}
export async function getPriceHistory(options = {}) {
  return read(options);
}
export async function searchStoredPrices(options = {}) {
  return read(options);
}
export async function getLatestPrices(options = {}) {
  return read(options, true);
}
export async function comparePrices(options = {}) {
  if (typeof options.productName !== 'string' || !options.productName.trim()) {
    throw new GroceryError('INVALID_PARAMETERS', 'comparePrices requires an exact product name', { operation: 'comparePrices' });
  }
  const { productName, ...filters } = options;
  return read({ ...filters, productName }, true, true);
}
