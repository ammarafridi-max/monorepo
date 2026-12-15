import { Router } from 'express';
import { AppError } from '@travel-suite/utils';

const objectIdPattern = /^[a-f\d]{24}$/i;
const titleLimit = 60;
const textLimit = 4096;

const replyOut = (reply) => ({ id: reply._id, title: reply.title, text: reply.text, updatedAt: reply.updatedAt });

function fieldsOf(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!title || title.length > titleLimit) throw new AppError(`Give the quick reply a name of up to ${titleLimit} characters.`, 400);
  if (!text || text.length > textLimit) throw new AppError(`The message must be 1 to ${textLimit} characters.`, 400);
  return { title, text };
}

function requireId(id) {
  if (!objectIdPattern.test(id ?? '')) throw new AppError('Not found.', 404);
  return id;
}

async function saving(work) {
  try {
    return await work();
  } catch (err) {
    if (err?.code === 11000) throw new AppError('A quick reply with that name already exists.', 409);
    throw err;
  }
}

export function createQuickRepliesRouter({ QuickReply, scope }) {
  const router = Router();
  const send = (res, data, code = 200) => res.status(code).json({ status: 'success', data });

  router.get('/quick-replies', async (_req, res) => {
    const replies = await QuickReply.find(scope).collation({ locale: 'en', strength: 2 }).sort({ title: 1 }).limit(500).lean();
    send(res, { items: replies.map(replyOut) });
  });

  router.post('/quick-replies', async (req, res) => {
    const fields = fieldsOf(req.body);
    const reply = await saving(() => QuickReply.create({ ...scope, ...fields, createdBy: req.inboxUser.id, updatedBy: req.inboxUser.id }));
    send(res, replyOut(reply), 201);
  });

  router.patch('/quick-replies/:id', async (req, res) => {
    const fields = fieldsOf(req.body);
    const reply = await saving(() => QuickReply.findOneAndUpdate(
      { ...scope, _id: requireId(req.params.id) },
      { $set: { ...fields, updatedBy: req.inboxUser.id } },
      { new: true },
    ).lean());
    if (!reply) throw new AppError('Not found.', 404);
    send(res, replyOut(reply));
  });

  router.delete('/quick-replies/:id', async (req, res) => {
    await QuickReply.deleteOne({ ...scope, _id: requireId(req.params.id) });
    res.sendStatus(204);
  });

  return router;
}
