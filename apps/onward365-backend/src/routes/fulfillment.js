import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { uploadReservationPdf } from "@travel-suite/tickets";
import { createReservationDelivery, deliveryState } from "./reservation-delivery.js";

export function createFulfillmentDetailsRouter({ tickets, token, sendToken, environment, storage, sendEmail, sender }) {
  const router = Router();

  const authorize = (credential) => {
    const expected = credential && Buffer.from(`Bearer ${credential}`);
    return (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (!expected) return res.sendStatus(404);
      const provided = Buffer.from(req.get("authorization") ?? "");
      if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
        return res.sendStatus(401);
      }
      if (req.query.environment !== environment) return res.sendStatus(403);
      next();
    };
  };

  router.get("/:sourceOrderId", authorize(token), async (req, res) => {
    const order = await tickets.findOne({
      sessionId: req.params.sourceOrderId,
      "fulfillmentHandoff.environment": environment,
    }).select([
      "-_id", "sessionId", "type", "passengers", "email", "phoneNumber", "message",
      "from", "to", "departureDate", "returnDate", "ticketValidity", "ticketDelivery",
      "paymentStatus", "orderStatus", "flightDetails", "reservationSentAt", "fulfillmentDelivery",
    ].join(" ")).lean();

    if (!order) return res.sendStatus(404);
    const { fulfillmentDelivery, ...details } = order;
    return res.json({ data: { ...details, deliveryStatus: deliveryState({ ...details, fulfillmentDelivery }) } });
  });

  const deliver = createReservationDelivery({ tickets, environment, storage, sendEmail, sender });
  router.post("/:sourceOrderId/send-reservation", authorize(sendToken), uploadReservationPdf, async (req, res) => {
    if (!sendEmail) return res.status(503).json({ message: "OnwardTicket365 email delivery is unavailable." });
    const { subject, body, agentId, agentName } = req.body ?? {};
    const data = await deliver({ sourceOrderId: req.params.sourceOrderId, subject, body, agentId, agentName, file: req.file });
    return res.json({ data });
  });

  return router;
}
