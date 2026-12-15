import { Router } from 'express';
import { AppError } from '@travel-suite/utils';

const objectIdPattern = /^[a-f\d]{24}$/i;

const placeOut = (place) => ({
  id: place._id, name: place.name, address: place.address || null, latitude: place.latitude, longitude: place.longitude,
});

function fieldsOf(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const address = typeof body?.address === 'string' ? body.address.trim() : '';
  const latitude = Number(body?.latitude);
  const longitude = Number(body?.longitude);
  if (!name || name.length > 80) throw new AppError('Give the place a name of up to 80 characters.', 400);
  if (address.length > 200) throw new AppError('Keep the address under 200 characters.', 400);
  if (body?.latitude === '' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      body?.longitude === '' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new AppError('Enter valid map coordinates.', 400);
  }
  return { name, address, latitude, longitude };
}

function requireId(id) {
  if (!objectIdPattern.test(id ?? '')) throw new AppError('Not found.', 404);
  return id;
}

async function saving(work) {
  try {
    return await work();
  } catch (err) {
    if (err?.code === 11000) throw new AppError('A place with that name already exists.', 409);
    throw err;
  }
}

export function createPlacesRouter({ Place, scope }) {
  const router = Router();
  const send = (res, data, code = 200) => res.status(code).json({ status: 'success', data });

  router.get('/places', async (_req, res) => {
    const places = await Place.find(scope).collation({ locale: 'en', strength: 2 }).sort({ name: 1 }).limit(200).lean();
    send(res, { items: places.map(placeOut) });
  });

  router.post('/places', async (req, res) => {
    const fields = fieldsOf(req.body);
    const place = await saving(() => Place.create({ ...scope, ...fields, createdBy: req.inboxUser.id, updatedBy: req.inboxUser.id }));
    send(res, placeOut(place), 201);
  });

  router.patch('/places/:id', async (req, res) => {
    const fields = fieldsOf(req.body);
    const place = await saving(() => Place.findOneAndUpdate(
      { ...scope, _id: requireId(req.params.id) },
      { $set: { ...fields, updatedBy: req.inboxUser.id } },
      { new: true },
    ).lean());
    if (!place) throw new AppError('Not found.', 404);
    send(res, placeOut(place));
  });

  router.delete('/places/:id', async (req, res) => {
    await Place.deleteOne({ ...scope, _id: requireId(req.params.id) });
    res.sendStatus(204);
  });

  return router;
}
