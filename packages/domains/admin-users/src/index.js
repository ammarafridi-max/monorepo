import { createAdminUsersService } from './service.js';
import { createAdminUsersController } from './controller.js';
import { createAdminUsersRouterFromParts } from './router.js';

export { createAdminBadgesRouter } from './badges.router.js';

export function createAdminUsersRouter({ AdminUser, auth, access, organizations = [] }) {
  const organizationKeys = new Set(organizations.map(({ key }) => key));
  const service = createAdminUsersService({ AdminUser, access, organizations });
  const controller = createAdminUsersController({ service, access, organizationKeys });
  return createAdminUsersRouterFromParts({
    controller,
    auth,
    managesMemberships: service.managesMemberships,
    readOnly: service.readOnly,
    organizationKeys,
  });
}
