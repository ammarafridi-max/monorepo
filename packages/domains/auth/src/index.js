import AdminUserSchema from './admin-user.schema.js';
import AdminOtpSchema from './otp.schema.js';
import { createJwtUtils } from './jwt.js';
import { createAuthService } from './service.js';
import { createOtpService } from './otp.service.js';
import { createAdminAuthMiddleware } from './middleware.js';
import { createOrganizationAccess } from './access.js';
import { createAuthController } from './controller.js';
import { createAuthRouterFromParts } from './router.js';
import * as validators from './validators.js';
import { createStaffTokenSigner, createStaffTokenVerifier } from './staff-token.js';
import { getOrRegisterModel } from '@travel-suite/utils/model';

function registerStaffModel({ db, identityDb, access }) {
  const schema = AdminUserSchema.clone();
  schema.set('toJSON', {
    transform: (_doc, ret) => {
      if (!('authorProfile' in ret) && !('authorProfiles' in ret)) return ret;
      ret.authorProfile = access.authorProfileOf(ret);
      delete ret.authorProfiles;
      return ret;
    },
  });
  const AdminUser = getOrRegisterModel(identityDb, 'admin-user', schema);
  if (identityDb !== db) {
    const local = db.models['admin-user'];
    if (local && local !== AdminUser) throw new Error('admin-user is already registered on the brand connection.');
    db.models['admin-user'] = AdminUser;
  }
  return AdminUser;
}

export { CSRF_HEADER, CSRF_HEADER_VALUE } from '@travel-suite/utils/csrf';
export { ADMIN_ROLES } from './admin-user.schema.js';
export { createOrganizationAccess } from './access.js';
export { createStaffTokenSigner, createStaffTokenVerifier } from './staff-token.js';


export function createAdminAuthMiddlewareFromDb({ db, identityDb = db, organization, jwtSecret }) {
  const access     = createOrganizationAccess({ organization, allowLegacyRole: identityDb === db });
  const AdminUser  = registerStaffModel({ db, identityDb, access });
  const { verifyToken } = createJwtUtils({ jwtSecret, jwtExpiresIn: '30d', cookieExpiresInDays: 30, nodeEnv: process.env.NODE_ENV ?? 'production' });
  return createAdminAuthMiddleware({ AdminUser, verifyToken, access });
}

export function createAuthRouter({ db, identityDb = db, organization, jwtSecret, jwtExpiresIn = '30d', cookieExpiresInDays = 30, nodeEnv = 'production', sendEmail, brandName = 'Admin', loginUrl, logger, issueMobileSession, mobileAccess, staffTokens = {} }) {
  const access     = createOrganizationAccess({ organization, allowLegacyRole: identityDb === db });
  const AdminUser  = registerStaffModel({ db, identityDb, access });
  const AdminOtp   = getOrRegisterModel(identityDb, 'admin-otp', AdminOtpSchema);
  const jwtUtils   = createJwtUtils({ jwtSecret, jwtExpiresIn, cookieExpiresInDays, nodeEnv });
  const service    = createAuthService({ AdminUser });
  const otpService = createOtpService({ AdminUser, AdminOtp, sendEmail, brandName, loginUrl, logger });
  const verifyStaffToken = staffTokens.publicKey && organization
    ? createStaffTokenVerifier({ publicKey: staffTokens.publicKey, organization })
    : null;
  const signStaffToken = staffTokens.privateKey ? createStaffTokenSigner({ privateKey: staffTokens.privateKey }) : null;
  const middleware = createAdminAuthMiddleware({ AdminUser, verifyToken: jwtUtils.verifyToken, verifyStaffToken, access });
  const controller = createAuthController({
    service, otpService, jwtUtils, access, signStaffToken, tokenOrganizations: staffTokens.organizations ?? [],
  });
  const router     = createAuthRouterFromParts({ controller, middleware, validators, db, logger, issuesStaffTokens: Boolean(signStaffToken) });

  const mobileRouter = issueMobileSession && createAuthRouterFromParts({
    controller: createAuthController({ service, otpService, jwtUtils, access: mobileAccess ?? access, issueSession: issueMobileSession }),
    middleware, validators, db, logger, loginOnly: true,
  });

  return { router, mobileRouter, middleware, access, AdminUser, AdminOtp, otpEnabled: otpService.enabled };
}
