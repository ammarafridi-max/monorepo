import { getDummyTicketPricingServerApi } from '@travel-suite/frontend-shared/services/apiPricing';
import { brand } from '@/config';

const RETRY_DELAY_MS = 750;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const toPriceMap = (options) => Object.fromEntries(options.map((o) => [o.validity, o.price]));

export async function getUsdPrices() {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) await wait(RETRY_DELAY_MS);
    try {
      const data = await getDummyTicketPricingServerApi('USD');
      const options = Array.isArray(data?.options) ? data.options : [];
      if (data?.currency === 'USD' && options.length > 0) return toPriceMap(options);
    } catch {
      continue;
    }
  }
  return toPriceMap(brand.ticketPricing.options);
}

export const usd = (n) => `USD ${Number(n)}`;

export const usdTiers = (prices) => [
  { label: '2 days', price: usd(prices['2 Days']) },
  { label: '7 days', price: usd(prices['7 Days']) },
  { label: '14 days', price: usd(prices['14 Days']) },
];
