import TicketSchema from './schemas/ticket.schema.js';
import TicketPricingSchema from './schemas/pricing.schema.js';
import CurrencySchema from '@travel-suite/currencies/schema';
import { createCurrencyConversionService } from '@travel-suite/currencies/conversion';
import { createTicketService } from './service.js';
import { createAudienceService } from './audience.service.js';
import { createPricingService } from './pricing.service.js';
import { createTicketController } from './controller.js';
import { createTicketRouter } from './router.js';
import { createPricingRouter } from './pricing.router.js';
import { createPaidOrderBus } from './paid-order-bus.js';
import { getOrRegisterModel } from '@travel-suite/utils/model';
import { logger } from '@travel-suite/utils';


export function createTicketsRouter({ db, auth, stripe, paypal, notifications, frontendUrl, AffiliateModel, brevo, reviewListId, reservationStorage, sendEmail, metaCapi, openaiCapi, googleAds, ga4, audienceRecipient = null, brandName = 'Dummy ticket', airlineRules = null, fulfillmentEnvironment = null, defaultPriceBook, staffAlerts = null }) {
  if (!AffiliateModel) {
    throw new Error('createTicketsRouter requires AffiliateModel: pass the Affiliate model registered from @travel-suite/affiliates');
  }

  const Ticket = getOrRegisterModel(db, 'dummy-ticket', TicketSchema);
  const Affiliate = AffiliateModel;
  const TicketPricing = getOrRegisterModel(db, 'dummy-ticket-pricing', TicketPricingSchema);
  const Currency = getOrRegisterModel(db, 'currency', CurrencySchema);

  const currencyService = createCurrencyConversionService({ Currency, fallbackBaseCode: defaultPriceBook?.currency });
  const pricingService = createPricingService({ TicketPricing, Currency, conversionService: currencyService, defaultPriceBook });

  const paidOrderBus = createPaidOrderBus();

  const service = createTicketService({ Ticket, Affiliate, pricingService, currencyService, stripe, paypal, notifications, frontendUrl, brevo, reviewListId, paidOrderBus, reservationStorage, sendEmail, metaCapi, openaiCapi, googleAds, ga4, airlineRules, fulfillmentEnvironment, staffAlerts });
  const audienceService = createAudienceService({
    Ticket,
    Currency,
    sendEmail,
    recipient: audienceRecipient,
    brandName,
    logger,
  });

  const controller = createTicketController({ service, paidOrderBus, audienceService });
  const router = createTicketRouter({ controller, auth, allowPortalSend: !fulfillmentEnvironment });

  const pricingRouter = createPricingRouter({ service: pricingService, auth });

  return {
    router,
    pricingRouter,
    handleStripeSuccess: (session) => service.handleStripeSuccess(session),
    TicketModel: Ticket,
  };
}


export { uploadReservationPdf } from './reservation-upload.js';
export { ticketsToDeliverFilter } from './due.js';
