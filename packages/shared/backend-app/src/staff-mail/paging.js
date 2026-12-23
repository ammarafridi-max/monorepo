import mongoose from 'mongoose';
import { AppError } from '@travel-suite/utils';

export const validId = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
const objectId = (value) => new mongoose.Types.ObjectId(value);

export function pagination(value, field) {
  if (!value) return {};
  const [time, id, extra] = typeof value === 'string' ? value.split('.') : [];
  const at = new Date(Number(time));
  if (!/^\d+$/.test(time ?? '') || !Number.isFinite(+at) || !validId(id) || extra !== undefined) {
    throw new AppError('Invalid page cursor.', 400);
  }
  return { $or: [{ [field]: { $lt: at } }, { [field]: at, _id: { $lt: objectId(id) } }] };
}

export function page(items, limit, field) {
  const rows = items.slice(0, limit);
  const last = rows.at(-1);
  return { items: rows, nextCursor: items.length > limit ? `${+last[field]}.${last._id}` : null };
}
