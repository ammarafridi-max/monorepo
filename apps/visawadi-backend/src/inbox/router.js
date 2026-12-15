import { Router } from 'express';
import { createQuickRepliesRouter } from './quick-replies.js';

export function createInboxRouter({ sessions, service, models, scope, mobileRouter, records }) {
  const router = Router();
  const send = (res, data) => res.json({ status: 'success', data });

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use('/session', mobileRouter);
  router.use(sessions.protect);
  router.get('/session', (req, res) => send(res, { user: req.inboxUser, expiresAt: req.inboxSession.expiresAt }));
  router.delete('/session', async (req, res) => {
    await sessions.revoke(req.inboxSession);
    res.sendStatus(204);
  });
  router.put('/device', async (req, res) => {
    await sessions.registerDevice(req.inboxSession, req.body?.token);
    res.sendStatus(204);
  });
  router.delete('/device', async (req, res) => {
    await sessions.unregisterDevice(req.inboxSession);
    res.sendStatus(204);
  });
  router.get('/conversations', async (req, res) => send(res, await service.list({ cursor: req.query.cursor, unread: req.query.unread === '1' })));
  router.post('/conversations/search', async (req, res) => send(res, await service.list(req.body ?? {})));
  router.get('/conversations/:id', async (req, res) => send(res, await service.thread(req.params.id, req.query.cursor)));
  router.patch('/conversations/:id/read', async (req, res) => {
    await service.markRead(req.params.id, req.body?.through);
    res.sendStatus(204);
  });
  router.post('/conversations/:id/replies', async (req, res) => send(res, await service.reply({
    id: req.params.id, text: req.body?.text, clientRequestId: req.body?.clientRequestId, userId: req.inboxUser.id,
  })));
  router.use(createQuickRepliesRouter({ QuickReply: models.QuickReply, scope }));
  if (records) router.use(records);
  return router;
}
