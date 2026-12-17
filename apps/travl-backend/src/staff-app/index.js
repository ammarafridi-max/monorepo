import { Router } from 'express';
import { AppError } from '@travel-suite/utils';
import { createStaffDevices, isPushToken } from '@travel-suite/backend-app/staff-alerts';
import { createStaffAppSessions } from './sessions.js';

export { createStaffOrganizations } from './organizations.js';

export function createStaffApp({ db, getAdminUser, organizationsOf, signStaffToken, sessionDays = 30 }) {
  const sessions = createStaffAppSessions({ db, getAdminUser, organizationsOf, sessionDays });
  const devices = createStaffDevices({ db });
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
      await devices.unregister(req.staffSession._id);
      await sessions.revoke(req.staffSession);
      res.sendStatus(204);
    });
    routes.put('/device', async (req, res) => {
      const token = req.body?.token;
      if (!isPushToken(token)) throw new AppError('Invalid push token.', 400);
      await devices.register({
        token, userId: req.staffUser._id, sessionId: req.staffSession._id, expiresAt: req.staffSession.expiresAt, channels: req.body?.channels,
      });
      res.sendStatus(204);
    });
    routes.delete('/device', async (req, res) => {
      await devices.unregister(req.staffSession._id);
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

  return { sessions, devices, access, router };
}
