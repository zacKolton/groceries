import { getPrices, savePrices } from '../src/index.js';
import { logger } from '../src/shared/logs/logger.js';

const started = Date.now();
try {
  const options = {};
  const fields = { '--retailer': 'retailer', '--store': 'storeId', '--query': 'query', '--page': 'page', '--page-size': 'pageSize', '--max-pages': 'maxPages' };
  for (let index = 2; index < process.argv.length; index += 2) {
    const field = fields[process.argv[index]];
    const value = process.argv[index + 1];
    if (!field || !value || value.startsWith('--')) {
      throw new Error(`Invalid argument: ${process.argv[index]}`);
    }
    options[field] = ['page', 'pageSize', 'maxPages'].includes(field) ? Number(value) : value;
  }
  logger.info(`Collecting prices: retailer ${options.retailer ?? '(missing)'}, store ${options.storeId ?? '(missing)'}, operation getPrices`);
  const products = await getPrices(options);
  const prices = products.filter((product) => product.productPrice !== null);
  const saved = await savePrices(prices);
  logger.info(`Retrieved ${products.length} products; saved ${saved} daily prices`);
  if (prices.length !== products.length) {
    logger.warn(`Skipped ${products.length - prices.length} products without an unambiguous public price`);
  }
  logger.info(`Collection completed in ${((Date.now() - started) / 1000).toFixed(1)} seconds`);
} catch (error) {
  logger.error(`Collection failed after ${((Date.now() - started) / 1000).toFixed(1)} seconds: ${error.message}`);
  process.exitCode = 1;
}
