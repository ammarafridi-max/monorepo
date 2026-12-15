import { Router } from 'express';
import { AppError } from '@travel-suite/utils';
import { createStaffAppSessions } from './sessions.js';

export { createStaffOrganizations } from './organizations.js';

export function createStaffApp({ db, getAdminUser, organizationsOf, signStaffToken, sessionDays = 30 }) {
  const sessions = createStaffAppSessions({ db, getAdminUser, organizationsOf, sessionDays });
  const access = { roleOf: (user) => (organizationsOf(user).length ? 'staff' : null) };

  const router = ({ mobileRouter }) => {
    const routes = Router();
    const send = (res, data) => res.json({ status: 'success', data });
    routes.use((_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    });
    routes.use('/session', mobileRouter);
    routes.use(sessions.protect);
    routes.get('/session', (req, res) => send(res, { user: sessions.publicUser(req.staffUser), expiresAt: req.staffSession.expiresAt }));
    routes.delete('/session', async (req, res) => {
      await sessions.revoke(req.staffSession);
      res.sendStatus(204);
    });
    routes.post('/organization-token', (req, res) => {
      const key = req.body?.organization;
      const organization = organizationsOf(req.staffUser).find((entry) => entry.key === key);
      if (!organization) throw new AppError('You are not a member of this organization.', 403);
      const { token, expiresAt } = signStaffToken(req.staffUser, organization.key);
      send(res, { token, expiresAt, organization: organization.key, role: organization.role });
    });
    return routes;
  };

  return { sessions, access, router };
}
