import { Router } from 'express';
import multer from 'multer';
import { AppError } from '@travel-suite/utils';
import { createQuickRepliesRouter } from './quick-replies.js';
import { createPlacesRouter } from './places.js';
import { createTagsRouter } from './tags.js';
import { createTemplatesRouter } from './templates.js';
import { fileLimit } from './media.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: fileLimit, files: 1, fields: 5 } });

function singleFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError('Files can be up to 16 MB.', 413));
    return next(new AppError('The file could not be read.', 400));
  });
}

export function createInboxRouter({ sessions, service, models, scope, whatsapp, logger, mobileRouter, records, exchange, mail }) {
  const router = Router();
  const send = (res, data) => res.json({ status: 'success', data });

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  if (exchange) {
    router.post('/session/exchange', exchange, async (req, res) => {
      if (req.authenticatedVia !== 'staff-token') throw new AppError('Open the inbox with a staff token.', 401);
      send(res, await sessions.issue(req.user));
    });
  }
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
  router.get('/conversations', async (req, res) => send(res, await service.list({
    cursor: req.query.cursor, unread: req.query.unread === '1', tag: req.query.tag, viewerId: req.inboxUser.id,
  })));
  router.post('/conversations/search', async (req, res) => send(res, await service.list({ ...req.body, viewerId: req.inboxUser.id })));
  router.post('/conversations/bulk', async (req, res) => send(res, await service.bulkUpdate({
    ids: req.body?.ids, mute: req.body?.mute, addTagIds: req.body?.addTagIds, removeTagIds: req.body?.removeTagIds,
    userId: req.inboxUser.id,
  })));
  router.get('/conversations/:id', async (req, res) => send(res, await service.thread(req.params.id, req.query.cursor, req.inboxUser.id)));
  router.patch('/conversations/:id/contact', async (req, res) => send(res, await service.renameContact({
    id: req.params.id, name: req.body?.name ?? null, userId: req.inboxUser.id,
  })));
  router.put('/conversations/:id/tags', async (req, res) => send(res, await service.setTags({
    id: req.params.id, tagIds: req.body?.tagIds, userId: req.inboxUser.id,
  })));
  router.put('/conversations/:id/mute', async (req, res) => send(res, await service.setMuted({
    id: req.params.id, muted: req.body?.muted, userId: req.inboxUser.id,
  })));
  router.patch('/conversations/:id/read', async (req, res) => {
    await service.markRead(req.params.id, req.body?.through);
    res.sendStatus(204);
  });
  router.post('/conversations/:id/replies', async (req, res) => send(res, await service.reply({
    id: req.params.id, text: req.body?.text, clientRequestId: req.body?.clientRequestId, userId: req.inboxUser.id,
    replyTo: req.body?.replyTo ?? null,
  })));
  router.post('/conversations/:id/attachments', singleFile, async (req, res) => send(res, await service.sendAttachment({
    id: req.params.id, file: req.file, caption: req.body?.caption, clientRequestId: req.body?.clientRequestId,
    userId: req.inboxUser.id, replyTo: req.body?.replyTo || null,
  })));
  router.post('/conversations/:id/voice-notes', singleFile, async (req, res) => send(res, await service.sendVoiceNote({
    id: req.params.id, file: req.file, seconds: req.body?.seconds, clientRequestId: req.body?.clientRequestId,
    userId: req.inboxUser.id, replyTo: req.body?.replyTo || null,
  })));
  router.post('/conversations/:id/locations', async (req, res) => send(res, await service.sendPlace({
    id: req.params.id, placeId: req.body?.placeId, clientRequestId: req.body?.clientRequestId,
    userId: req.inboxUser.id, replyTo: req.body?.replyTo ?? null,
  })));
  router.post('/conversations/:id/templates', async (req, res) => send(res, await service.sendTemplate({
    id: req.params.id, templateId: req.body?.templateId, values: req.body?.values ?? [],
    clientRequestId: req.body?.clientRequestId, userId: req.inboxUser.id,
  })));
  router.get('/conversations/:id/messages/:messageId/media', async (req, res) => send(res, await service.mediaLink({
    id: req.params.id, messageId: req.params.messageId,
  })));
  router.put('/conversations/:id/messages/:messageId/reaction', async (req, res) => send(res, await service.react({
    id: req.params.id, messageId: req.params.messageId, emoji: req.body?.emoji,
  })));
  router.use(createQuickRepliesRouter({ QuickReply: models.QuickReply, scope }));
  router.use(createPlacesRouter({ Place: models.Place, scope }));
  router.use(createTagsRouter({ Tag: models.Tag, Contact: models.Contact, scope }));
  router.use(createTemplatesRouter({ Template: models.Template, Message: models.Message, scope, whatsapp, logger }));
  if (records) router.use(records);
  if (mail) router.use(mail);
  return router;
}
