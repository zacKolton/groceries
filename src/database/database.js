import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GroceryError } from '../shared/utils/errors.js';

const projectDirectory = fileURLToPath(new URL('../../', import.meta.url));
const databasePath = process.env.GROCERY_DATABASE_PATH ?? resolve(projectDirectory, 'data/grocery-prices.sqlite');
let database;
try {
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true });
  }
  database = new DatabaseSync(databasePath);
  database.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  database.exec('BEGIN IMMEDIATE');
  try {
    const columns = database.prepare('PRAGMA table_info(prices)').all().map((column) => column.name);
    const additionalColumns = [
      { name: 'priceUnit', type: 'TEXT' },
      { name: 'referencePrice', type: 'REAL' },
      { name: 'offerQuantity', type: 'INTEGER' },
      { name: 'offerPrice', type: 'REAL' },
    ];
    for (let index = 0; index < additionalColumns.length; index++) {
      const column = additionalColumns[index];
      if (!columns.includes(column.name)) {
        database.exec(`ALTER TABLE prices ADD COLUMN ${column.name} ${column.type}`);
      }
    }
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
} catch (error) {
  throw new GroceryError('DATABASE_FAILURE', 'Could not initialize the price database', { operation: 'initialize' }, error);
}
export { database };
