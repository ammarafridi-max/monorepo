import { createGoogleAccountService } from './account.js';
import { createGoogleAdsService } from './service.js';
import { createGoogleAdsController } from './controller.js';
import { createGoogleAdsRouterFromParts } from './router.js';

export function createGoogleAdsRouter({ adsClient, auth, listOwnSales, countryOptions, languageOptions, maxDailyBudget, logger }) {
  const service = createGoogleAdsService({ adsClient, listOwnSales, countryOptions, languageOptions, maxDailyBudget, logger });
  const account = createGoogleAccountService({ adsClient, logger });
  const controller = createGoogleAdsController({ service, account });
  const router = createGoogleAdsRouterFromParts({ controller, auth });
  return { router, service, account, controller };
}
