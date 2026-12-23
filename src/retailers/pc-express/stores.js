import { GroceryError } from '../../shared/utils/errors.js';
import { stores } from './requests.js';

export async function getStores({ retailer, banner, city }) {
  const locations = await stores({ retailer, banner });
  if (!Array.isArray(locations)) {
    throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getStores returned an invalid location list`, { retailer, operation: 'getStores' });
  }
  return locations.filter((location) => !city || location.address?.town?.toLowerCase() === city.toLowerCase()).map((location) => ({
    retailer, storeId: location.storeId == null ? null : String(location.storeId),
    name: location.name ?? null, address: location.address?.formattedAddress ?? null,
    city: location.address?.town ?? null,
  }));
}
