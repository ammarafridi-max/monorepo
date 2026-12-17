import { Router } from 'express';
import mongoose from 'mongoose';
import { AppError } from '@travel-suite/utils';

export const templateFooter = 'VisaWadi · visawadi.com';
export const templateLanguages = { en: 'English', ar: 'Arabic' };
export const templateCategories = ['UTILITY', 'MARKETING'];
export const templateFills = ['name', 'visa'];
const syncEveryMs = 60_000;
const objectIdPattern = /^[a-f\d]{24}$/i;
const placeholderPattern = /\{\{\s*(\d+)\s*\}\}/g;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

export function metaName(displayName) {
  return displayName.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 100);
}

export function placeholdersIn(body) {
  return [...body.matchAll(placeholderPattern)].map((match) => Number(match[1]));
}

export function checkDraft(input) {
  const displayName = text(input?.displayName);
  const category = text(input?.category).toUpperCase();
  const language = text(input?.language) || 'en';
  const body = text(input?.body);
  const variables = Array.isArray(input?.variables) ? input.variables : [];
  const buttons = Array.isArray(input?.buttons) ? input.buttons.map(text).filter(Boolean) : [];

  if (!displayName || displayName.length > 60) throw new AppError('Give the template a name of up to 60 characters.', 400);
  const name = metaName(displayName);
  if (!name || !/^[a-z]/.test(name)) throw new AppError('Start the template name with a letter.', 400);
  if (!templateCategories.includes(category)) throw new AppError('Choose Utility or Marketing.', 400);
  if (!Object.hasOwn(templateLanguages, language)) throw new AppError('Choose English or Arabic.', 400);
  if (!body || body.length > 1024) throw new AppError('The message must be 1 to 1024 characters.', 400);
  if (/\{\{(?!\s*\d+\s*\}\})|(?<!\{\{\s*\d+\s*)\}\}/.test(body)) throw new AppError('Variables look like {{1}}. Remove any other braces.', 400);

  const used = placeholdersIn(body);
  const count = variables.length;
  if (count > 10) throw new AppError('Use up to 10 variables.', 400);
  const expected = Array.from({ length: count }, (_, index) => index + 1);
  if ([...new Set(used)].sort((a, b) => a - b).join() !== expected.join() || used.length !== count) {
    throw new AppError('Number the variables {{1}}, {{2}} and so on, using each once.', 400);
  }
  if (count) {
    if (/^\s*\{\{/.test(body) || /\}\}\s*$/.test(body)) {
      throw new AppError('WhatsApp does not allow a variable at the very start or end of the message.', 400);
    }
    if (/\}\}\s*\{\{/.test(body)) throw new AppError('Put some words between two variables.', 400);
  }
  const cleanVariables = variables.map((variable, index) => {
    const label = text(variable?.label);
    const example = text(variable?.example).replace(/\s+/g, ' ');
    const fill = variable?.fill ?? null;
    if (!label || label.length > 40) throw new AppError(`Give variable ${index + 1} a label of up to 40 characters.`, 400);
    if (!example || example.length > 200) throw new AppError(`Give variable ${index + 1} an example.`, 400);
    if (fill !== null && !templateFills.includes(fill)) throw new AppError(`Choose how variable ${index + 1} is filled.`, 400);
    return { label, example, fill };
  });

  if (buttons.length > 3) throw new AppError('Add up to 3 quick reply buttons.', 400);
  if (buttons.some((button) => button.length > 25)) throw new AppError('Quick reply buttons can be up to 25 characters.', 400);
  if (new Set(buttons.map((button) => button.toLowerCase())).size !== buttons.length) {
    throw new AppError('Each quick reply button needs a different label.', 400);
  }
  return { displayName, name, category, language, body, variables: cleanVariables, buttons };
}

export function metaComponents({ body, variables, buttons }) {
  return [
    { type: 'BODY', text: body, ...(variables.length && { example: { body_text: [variables.map((variable) => variable.example)] } }) },
    { type: 'FOOTER', text: templateFooter },
    ...(buttons.length ? [{ type: 'BUTTONS', buttons: buttons.map((label) => ({ type: 'QUICK_REPLY', text: label })) }] : []),
  ];
}

export function render(body, values) {
  return body.replace(placeholderPattern, (_, index) => values[Number(index) - 1] ?? '');
}

export function checkValues(values, count) {
  if (!Array.isArray(values) || values.length !== count) throw new AppError('Fill in every variable.', 400);
  return values.map((value, index) => {
    const clean = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
    if (!clean || clean.length > 200) throw new AppError(`Fill in variable ${index + 1} with up to 200 characters.`, 400);
    return clean;
  });
}

const displayNameOf = (name) => {
  const words = name.replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function fromMeta(meta) {
  const components = meta.components ?? [];
  const bodyPart = components.find((part) => part.type === 'BODY');
  const header = components.find((part) => part.type === 'HEADER');
  const footer = components.find((part) => part.type === 'FOOTER');
  const buttons = components.find((part) => part.type === 'BUTTONS')?.buttons ?? [];
  const body = bodyPart?.text ?? '';
  const count = new Set(placeholdersIn(body)).size;
  const examples = bodyPart?.example?.body_text?.[0] ?? [];
  const sendable = Boolean(bodyPart) && !header && !/\{\{\s*[a-z_]/i.test(body) && buttons.every((button) =>
    button.type === 'QUICK_REPLY' || button.type === 'PHONE_NUMBER' || (button.type === 'URL' && !/\{\{/.test(button.url ?? '')));
  return {
    name: meta.name, displayName: displayNameOf(meta.name), language: meta.language, category: meta.category, metaId: meta.id, status: meta.status,
    rejectedReason: meta.rejected_reason && meta.rejected_reason !== 'NONE' ? meta.rejected_reason : null,
    body, footer: footer?.text ?? null,
    buttons: buttons.filter((button) => button.type === 'QUICK_REPLY').map((button) => button.text),
    variables: Array.from({ length: count }, (_, index) => ({
      label: `Variable ${index + 1}`, example: examples[index] ?? '', fill: null,
    })),
    sendable,
  };
}

export function templateOut(template) {
  return {
    id: template._id, name: template.name, displayName: template.displayName || template.name,
    language: template.language, category: template.category, status: template.status,
    rejectedReason: template.rejectedReason ?? null, body: template.body, footer: template.footer ?? null,
    buttons: template.buttons ?? [], variables: template.variables ?? [],
    sendable: template.status === 'APPROVED' && template.sendable !== false,
    createdAt: template.createdAt, updatedAt: template.updatedAt,
  };
}

export function createTemplatesRouter({ Template, Message, scope, whatsapp, logger }) {
  const router = Router();
  const send = (res, data, code = 200) => res.status(code).json({ status: 'success', data });
  let syncedAt = 0;
  let syncing = null;

  async function syncNow() {
    const remote = await whatsapp.listTemplates();
    const seen = new Set();
    for (const meta of remote) {
      const shape = fromMeta(meta);
      seen.add(`${shape.name}:${shape.language}`);
      const { variables, displayName, ...metaFields } = shape;
      await Template.updateOne(
        { ...scope, name: shape.name, language: shape.language },
        {
          $set: {
            metaId: metaFields.metaId, status: metaFields.status, rejectedReason: metaFields.rejectedReason,
            category: metaFields.category, sendable: metaFields.sendable,
          },
          $setOnInsert: {
            ...scope, displayName, body: shape.body, footer: shape.footer,
            buttons: shape.buttons, variables,
          },
        },
        { upsert: true },
      ).catch((err) => { if (err.code !== 11000) throw err; });
    }
    const local = await Template.find({ ...scope, status: { $ne: 'DELETED' }, metaId: { $type: 'string' } }).select('name language').lean();
    const gone = local.filter((template) => !seen.has(`${template.name}:${template.language}`)).map((template) => template._id);
    if (gone.length) await Template.updateMany({ ...scope, _id: { $in: gone } }, { $set: { status: 'DELETED' } });
    syncedAt = Date.now();
  }

  async function sync(force = false) {
    if (!force && Date.now() - syncedAt < syncEveryMs) return true;
    syncing ??= syncNow().finally(() => { syncing = null; });
    try {
      await syncing;
      return true;
    } catch (err) {
      logger?.warn('[staff-inbox] template sync failed', { detail: err.message });
      return false;
    }
  }

  router.get('/templates', async (req, res) => {
    const fresh = await sync(req.query.refresh === '1');
    const templates = await Template.find({ ...scope, status: { $ne: 'DELETED' } }).sort({ updatedAt: -1 }).limit(500).lean();
    send(res, { items: templates.map(templateOut), fresh });
  });

  router.get('/templates/:id', async (req, res) => {
    if (!objectIdPattern.test(req.params.id)) throw new AppError('Template not found.', 404);
    await sync();
    const template = await Template.findOne({ ...scope, _id: req.params.id }).lean();
    if (!template) throw new AppError('Template not found.', 404);
    const since = new Date(Date.now() - 30 * 86_400_000);
    const [stats] = await Message.aggregate([
      { $match: { ...scope, 'template.templateId': new mongoose.Types.ObjectId(req.params.id), sentAt: { $gte: since }, status: { $nin: ['failed', 'unknown', 'sending'] } } },
      { $lookup: {
        from: Message.collection.name,
        let: { conversationId: '$conversationId', sentAt: '$sentAt' },
        pipeline: [
          { $match: { ...scope, direction: 'inbound', $expr: { $and: [{ $eq: ['$conversationId', '$$conversationId'] }, { $gt: ['$sentAt', '$$sentAt'] }] } } },
          { $limit: 1 },
          { $project: { _id: 1 } },
        ],
        as: 'reply',
      } },
      { $group: { _id: null, sent: { $sum: 1 }, replied: { $sum: { $cond: [{ $gt: [{ $size: '$reply' }, 0] }, 1, 0] } }, lastSentAt: { $max: '$sentAt' } } },
    ]);
    send(res, { ...templateOut(template), stats: { sent: stats?.sent ?? 0, replied: stats?.replied ?? 0, lastSentAt: stats?.lastSentAt ?? null } });
  });

  router.post('/templates', async (req, res) => {
    const draft = checkDraft(req.body);
    if (await Template.exists({ ...scope, name: draft.name, language: draft.language, status: { $ne: 'DELETED' } })) {
      throw new AppError('A template with that name already exists. Pick another name.', 409);
    }
    let created;
    try {
      created = await whatsapp.createTemplate({
        name: draft.name, language: draft.language, category: draft.category, components: metaComponents(draft),
      });
    } catch (err) {
      if (err.httpStatus && err.httpStatus < 500) throw new AppError(err.userMessage || err.message || 'WhatsApp did not accept this template.', 422);
      throw new AppError('WhatsApp could not be reached. Try again.', 502);
    }
    const template = await Template.findOneAndUpdate(
      { ...scope, name: draft.name, language: draft.language },
      {
        $set: {
          displayName: draft.displayName, category: created.category || draft.category, body: draft.body, footer: templateFooter,
          buttons: draft.buttons, variables: draft.variables, metaId: created.id, status: created.status || 'PENDING',
          rejectedReason: null, sendable: true, createdBy: req.inboxUser.id,
        },
        $setOnInsert: scope,
      },
      { upsert: true, returnDocument: 'after' },
    ).lean();
    send(res, templateOut(template), 201);
  });

  return router;
}
