import { Router } from 'express';
import { AppError } from '@travel-suite/utils';

export const tagColors = ['teal', 'blue', 'green', 'amber', 'red', 'purple', 'grey'];
const objectIdPattern = /^[a-f\d]{24}$/i;

export const tagOut = (tag) => ({ id: tag._id, name: tag.name, color: tag.color });

function fieldsOf(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 30) throw new AppError('Give the tag a name of up to 30 characters.', 400);
  if (!tagColors.includes(body?.color)) throw new AppError('Choose a tag colour.', 400);
  return { name, color: body.color };
}

function requireId(id) {
  if (!objectIdPattern.test(id ?? '')) throw new AppError('Not found.', 404);
  return id;
}

async function saving(work) {
  try {
    return await work();
  } catch (err) {
    if (err?.code === 11000) throw new AppError('A tag with that name already exists.', 409);
    throw err;
  }
}

export function createTagsRouter({ Tag, Contact, scope }) {
  const router = Router();
  const send = (res, data, code = 200) => res.status(code).json({ status: 'success', data });

  router.get('/tags', async (_req, res) => {
    const tags = await Tag.find(scope).collation({ locale: 'en', strength: 2 }).sort({ name: 1 }).limit(200).lean();
    send(res, { items: tags.map(tagOut) });
  });

  router.post('/tags', async (req, res) => {
    const fields = fieldsOf(req.body);
    const tag = await saving(() => Tag.create({ ...scope, ...fields, createdBy: req.inboxUser.id, updatedBy: req.inboxUser.id }));
    send(res, tagOut(tag), 201);
  });

  router.patch('/tags/:id', async (req, res) => {
    const fields = fieldsOf(req.body);
    const tag = await saving(() => Tag.findOneAndUpdate(
      { ...scope, _id: requireId(req.params.id) },
      { $set: { ...fields, updatedBy: req.inboxUser.id } },
      { new: true },
    ).lean());
    if (!tag) throw new AppError('Not found.', 404);
    send(res, tagOut(tag));
  });

  router.delete('/tags/:id', async (req, res) => {
    const id = requireId(req.params.id);
    const removed = await Tag.findOneAndDelete({ ...scope, _id: id }).lean();
    if (removed) await Contact.updateMany({ ...scope, tagIds: removed._id }, { $pull: { tagIds: removed._id } });
    res.sendStatus(204);
  });

  return router;
}
