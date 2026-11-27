import { validateBrand } from './schema.js';
import airportrides from './brands/airportrides.js';
import mdt from './brands/mdt.js';
import thedt from './brands/thedt.js';
import dt365 from './brands/dt365.js';
import onward365 from './brands/onward365.js';
import travl from './brands/travl.js';
import travelr from './brands/travelr.js';
import emirateslimo from './brands/emirateslimo.js';
import visawadi from './brands/visawadi.js';

const brands = { airportrides, dt365, emirateslimo, mdt, onward365, thedt, travelr, travl, visawadi };

for (const config of Object.values(brands)) {
  validateBrand(config);
}

export function getBrandKey() {
  const key = process.env.NEXT_PUBLIC_BRAND ?? process.env.BRAND;
  if (!key) {
    throw new Error(
      'Brand not configured. Set BRAND (backend/Node) or NEXT_PUBLIC_BRAND (Next.js) env var.'
    );
  }
  return key;
}

export function getBrand(key) {
  const resolvedKey = key ?? getBrandKey();
  const brand = brands[resolvedKey];
  if (!brand) {
    throw new Error(
      `Unknown brand key "${resolvedKey}". Valid keys: ${Object.keys(brands).join(', ')}`
    );
  }
  return brand;
}

export { brands };
export default getBrand;
