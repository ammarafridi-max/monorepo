import { randomUUID } from "node:crypto";
import { AppError } from "@travel-suite/utils";

const dubaiDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", dateStyle: "short" });
const PREPARATION_MS = 60_000;
const MAIL_TIMEOUT_MS = 15_000;

export function deliveryState(order, now = new Date()) {
  const attempt = order.fulfillmentDelivery;
  if (order.reservationSentAt || attempt?.status === "SENT") return "SENT";
  if (attempt?.status === "PREPARING" && attempt.leaseUntil <= now) return "FAILED";
  if (attempt?.status === "SENDING" && now - attempt.startedAt > MAIL_TIMEOUT_MS + 15_000) return "REVIEW";
  return attempt?.status ?? "PENDING";
}

function syncStatus(status) {
  return {
    "fulfillmentHandoff.nextAttemptAt": new Date(),
    "fulfillmentHandoff.status": status,
  };
}

export function createReservationDelivery({ tickets, environment, storage, sendEmail, sender }) {
  return async ({ sourceOrderId, subject, body, file, agentId, agentName }) => {
    if (!file?.buffer?.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
      throw new AppError("A valid reservation PDF is required.", 400);
    }
    if (typeof subject !== "string" || !subject.trim() || subject.length > 500 ||
        typeof body !== "string" || !body.trim() || body.length > 20_000 ||
        typeof agentId !== "string" || !agentId || agentId.length > 100 ||
        typeof agentName !== "string" || agentName.length > 200) {
      throw new AppError("Valid subject, body, and agent details are required.", 400);
    }

    const scope = { sessionId: sourceOrderId, "fulfillmentHandoff.environment": environment };
    const order = await tickets.findOne(scope).select("+fulfillmentDelivery").lean();
    if (!order) throw new AppError("Order not found.", 404);
    const state = deliveryState(order);
    if (state === "SENT") return { deliveryStatus: "SENT" };
    if (state === "REVIEW") throw new AppError("Check Brevo for the previous attempt before sending again.", 409);
    if (state === "PREPARING" || state === "SENDING") throw new AppError("A send is already in progress.", 409);
    if (order.paymentStatus !== "PAID" || ["REFUNDED", "DELIVERED"].includes(order.orderStatus)) {
      throw new AppError("This order is no longer eligible for delivery.", 409);
    }
    if (!order.email) throw new AppError("This order has no customer email.", 409);
    const scheduled = order.ticketDelivery?.deliveryDate?.slice(0, 10);
    if (!order.ticketDelivery?.immediate && scheduled && dubaiDate.format(new Date()) < scheduled) {
      throw new AppError("This reservation is scheduled for a later delivery date.", 409);
    }

    const now = new Date();
    const attemptId = randomUUID();
    const eligibility = {
      ...scope,
      paymentStatus: "PAID",
      orderStatus: { $nin: ["REFUNDED", "DELIVERED"] },
      reservationSentAt: null,
      email: order.email,
      "ticketDelivery.immediate": order.ticketDelivery?.immediate ?? null,
      "ticketDelivery.deliveryDate": order.ticketDelivery?.deliveryDate ?? null,
    };
    const claimed = await tickets.updateOne({
      ...eligibility,
      $or: [
        { "fulfillmentDelivery.status": { $exists: false } },
        { "fulfillmentDelivery.status": "FAILED" },
        { "fulfillmentDelivery.status": "PREPARING", "fulfillmentDelivery.leaseUntil": { $lte: now } },
      ],
    }, {
      $set: {
        fulfillmentDelivery: {
          attemptId, status: "PREPARING", startedAt: now, leaseUntil: new Date(+now + PREPARATION_MS),
          sender, agentId, agentName,
        },
      },
    });
    if (!claimed.modifiedCount) throw new AppError("The order changed. Refresh before sending.", 409);

    const attempt = { ...scope, "fulfillmentDelivery.attemptId": attemptId };
    const finishFailure = (previous, status) => tickets.updateOne(
      { ...attempt, "fulfillmentDelivery.status": previous },
      {
        $set: { "fulfillmentDelivery.status": status, "fulfillmentDelivery.finishedAt": new Date(), ...syncStatus(status) },
        $inc: { "fulfillmentHandoff.revision": 1 },
      },
    );

    let stored;
    try {
      stored = await storage.saveAuthenticatedFile(file.buffer, `${sourceOrderId}/${attemptId}/reservation-file`, {
        resourceType: "image",
      });
    } catch {
      await finishFailure("PREPARING", "FAILED");
      throw new AppError("The PDF could not be stored. You can retry.", 502);
    }

    const reservationFile = { publicId: stored.publicId, format: stored.format || "pdf", resourceType: stored.resourceType || "image" };
    const ready = await tickets.updateOne({
      ...eligibility, ...attempt, "fulfillmentDelivery.status": "PREPARING",
      "fulfillmentDelivery.leaseUntil": { $gt: new Date() },
    }, {
      $set: {
        "fulfillmentDelivery.status": "SENDING", "fulfillmentDelivery.startedAt": new Date(),
        "fulfillmentDelivery.file": reservationFile,
        ...syncStatus("SENDING"),
      },
      $inc: { "fulfillmentHandoff.revision": 1 },
    });
    if (!ready.modifiedCount) {
      await finishFailure("PREPARING", "FAILED");
      throw new AppError("The order changed before the email could be sent. Refresh before retrying.", 409);
    }

    const text = body.trim();
    const html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
    let result;
    try {
      result = await sendEmail({
        email: order.email,
        subject: subject.trim(),
        textContent: text,
        htmlContent: html,
        attachment: [{ name: "reservation-file.pdf", content: file.buffer.toString("base64") }],
        signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
      });
    } catch {
      // A transport failure can happen after the provider accepts the message.
    }
    if (!result?.ok) {
      const rejected = result?.status >= 400 && result.status < 500 && ![408, 409].includes(result.status);
      await finishFailure("SENDING", rejected ? "FAILED" : "REVIEW");
      throw new AppError(rejected
        ? "Brevo rejected the email. You can retry."
        : "Email delivery could not be confirmed. Check Brevo before sending again.", rejected ? 502 : 409);
    }

    const sentAt = new Date();
    const sending = { ...attempt, "fulfillmentDelivery.status": "SENDING" };
    const resultUpdate = {
      $set: {
        "fulfillmentDelivery.status": "SENT", "fulfillmentDelivery.finishedAt": sentAt,
        ...(result.messageId && { "fulfillmentDelivery.providerMessageId": result.messageId }),
        reservationSentAt: sentAt,
        reservationFile,
        reservationUrl: null,
        ...syncStatus("SENT"),
      },
      $push: {
        events: { at: sentAt, byName: agentName, action: "RESERVATION_SENT", from: order.orderStatus, to: "DELIVERED", detail: order.email },
      },
      $inc: { "fulfillmentHandoff.revision": 1 },
    };
    let sent = await tickets.updateOne({ ...sending, paymentStatus: "PAID", orderStatus: { $ne: "REFUNDED" } }, {
      ...resultUpdate,
      $set: { ...resultUpdate.$set, orderStatus: "DELIVERED" },
    });
    if (!sent.modifiedCount) sent = await tickets.updateOne(sending, resultUpdate);
    if (!sent.modifiedCount) throw new AppError("Email was accepted but its status could not be recorded. Check Brevo.", 409);
    return { deliveryStatus: "SENT", reservationSentAt: sentAt };
  };
}
