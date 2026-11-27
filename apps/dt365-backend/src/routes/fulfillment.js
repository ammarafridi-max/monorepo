import { timingSafeEqual } from "node:crypto";
import { Router } from "express";

export function createOnwardFulfillmentRouter({ db, token, environment }) {
  const router = Router();
  const expected = Buffer.from(`Bearer ${token}`);

  router.post("/", async (req, res) => {
    const provided = Buffer.from(req.get("authorization") ?? "");
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return res.sendStatus(401);
    }

    const { sourceOrderId, paidAt, deliveryDate, status = "PENDING", revision = 0, environment: sourceEnvironment } = req.body ?? {};
    if (sourceEnvironment !== environment) return res.sendStatus(403);
    if (typeof sourceOrderId !== "string" ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(sourceOrderId) ||
        typeof paidAt !== "string" || !Number.isFinite(Date.parse(paidAt)) ||
        !["PENDING", "SENDING", "FAILED", "REVIEW", "SENT"].includes(status) ||
        !Number.isSafeInteger(revision) || revision < 0 ||
        !(deliveryDate === null || (typeof deliveryDate === "string" && deliveryDate.length <= 40))) {
      return res.sendStatus(400);
    }

    const brand = "onward365";
    const queue = db.collection("fulfillment-queue");
    const key = { _id: `${environment}:${brand}:${sourceOrderId.toLowerCase()}` };
    try {
      await queue.updateOne(key, {
        $setOnInsert: {
          brand,
          environment,
          sourceOrderId,
          paidAt: new Date(paidAt),
          deliveryDate,
          status,
          revision,
          createdAt: new Date(),
        },
      }, { upsert: true });
    } catch (error) {
      if (error.code !== 11000 || !(await queue.findOne(key))) throw error;
    }
    await queue.updateOne({
      ...key,
      $or: [{ revision: { $lt: revision } }, { revision: { $exists: false } }],
    }, { $set: { status, revision, deliveryDate } });
    return res.sendStatus(204);
  });

  return router;
}
