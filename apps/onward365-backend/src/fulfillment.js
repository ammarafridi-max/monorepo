import { logger } from "@travel-suite/utils";

export function startFulfillmentWorker({ tickets, environment, endpoint, token }) {
  if (!endpoint || !token) return;

  let running = false;
  const flush = async () => {
    if (running) return;
    running = true;
    try {
      const due = await tickets.find({
        $or: [{ paymentStatus: "PAID" }, { "fulfillmentHandoff.status": { $exists: true } }],
        "fulfillmentHandoff.environment": environment,
        "fulfillmentHandoff.nextAttemptAt": { $lte: new Date() },
      }).sort({ "fulfillmentHandoff.nextAttemptAt": 1 }).limit(20)
        .select("sessionId paidAt ticketDelivery fulfillmentHandoff").lean();

      for (const ticket of due) {
        const filter = {
          _id: ticket._id,
          "fulfillmentHandoff.environment": environment,
          "fulfillmentHandoff.nextAttemptAt": ticket.fulfillmentHandoff.nextAttemptAt,
          "fulfillmentHandoff.revision": ticket.fulfillmentHandoff.revision ?? { $exists: false },
        };
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            redirect: "error",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            signal: AbortSignal.timeout(5000),
            body: JSON.stringify({
              environment,
              sourceOrderId: ticket.sessionId,
              paidAt: ticket.paidAt,
              status: ticket.fulfillmentHandoff.status ?? "PENDING",
              revision: ticket.fulfillmentHandoff.revision ?? 0,
              deliveryDate: ticket.ticketDelivery?.deliveryDate || null,
            }),
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          await tickets.updateOne(filter, {
            $unset: { "fulfillmentHandoff.nextAttemptAt": 1 },
            $set: { "fulfillmentHandoff.syncedAt": new Date() },
          });
        } catch {
          logger.warn("[fulfillment] DT365 handoff will retry", { orderId: ticket.sessionId });
          await tickets.updateOne(filter, {
            $set: { "fulfillmentHandoff.nextAttemptAt": new Date(Date.now() + 60_000) },
          });
        }
      }
    } catch {
      logger.error("[fulfillment] Could not process pending handoffs");
    } finally {
      running = false;
    }
  };

  const timer = setInterval(flush, 10_000);
  timer.unref();
  void flush();
  return () => clearInterval(timer);
}
