CREATE TABLE IF NOT EXISTS prices (
  date TEXT NOT NULL,
  retailer TEXT NOT NULL,
  store TEXT,
  storeAddress TEXT,
  productName TEXT NOT NULL,
  productPrice REAL NOT NULL,
  productId TEXT,
  priceUnit TEXT,
  referencePrice REAL,
  offerQuantity INTEGER,
  offerPrice REAL
);
CREATE UNIQUE INDEX IF NOT EXISTS prices_with_id ON prices (date, retailer, (store IS NULL), COALESCE(store, ''), productId) WHERE productId IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS prices_without_id ON prices (date, retailer, (store IS NULL), COALESCE(store, ''), productName) WHERE productId IS NULL;
