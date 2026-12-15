import VisaLeadSchema from './schemas/visa-lead.schema.js';
import VisaSchema from '@travel-suite/visa/schema';
import { createVisaLeadService } from './service.js';
import { createVisaLeadController } from './controller.js';
import { createVisaLeadRouterFromParts } from './router.js';
import { getOrRegisterModel } from '@travel-suite/utils/model';


export function createVisaLeadRouter({ db, auth, notifications, metaCapi, openaiCapi, googleAds, frontendUrl, staffAlerts = null }) {
  const VisaLead = getOrRegisterModel(db, 'visa-lead', VisaLeadSchema);
  const Visa     = getOrRegisterModel(db, 'visa', VisaSchema);

  const service    = createVisaLeadService({ VisaLead, Visa, notifications, metaCapi, openaiCapi, googleAds, frontendUrl, staffAlerts });
  const controller = createVisaLeadController({ service });
  const router     = createVisaLeadRouterFromParts({ controller, auth });
  return { router, service, controller };
}
