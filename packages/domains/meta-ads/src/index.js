import { createMetaAdsService } from './service.js';
import { createMetaAdsController } from './controller.js';
import { createMetaAdsRouterFromParts } from './router.js';

export function createMetaAdsRouter({ adsClient, auth, pixelId, pageId, listOwnSales, countryOptions, maxDailyBudget, logger }) {
  const service = createMetaAdsService({ adsClient, pixelId, pageId, listOwnSales, countryOptions, maxDailyBudget, logger });
  const controller = createMetaAdsController({ service });
  const router = createMetaAdsRouterFromParts({ controller, auth });
  return { router, service, controller };
}
