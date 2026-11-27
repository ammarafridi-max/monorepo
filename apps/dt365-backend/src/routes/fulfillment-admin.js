import { Router } from "express";
import { uploadReservationPdf } from "@travel-suite/tickets";

const PAGE_SIZE = 25;
const brand = "onward365";

export function createFulfillmentAdminRouter({ db, auth, environment, agentIds, sourceUrl, token, sendToken, enabled }) {
  const router = Router();
  const hasAccess = (user) => user.role === "admin" || agentIds.has(String(user._id));
  const scope = { environment, brand };

  router.use(auth.protect, auth.restrictTo("admin", "agent"), (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/access", (req, res) => {
    res.json({ data: { onward365: enabled && hasAccess(req.user) } });
  });

  router.use((req, res, next) => {
    if (!enabled || !hasAccess(req.user)) return res.sendStatus(403);
    next();
  });

  router.get("/orders", async (req, res) => {
    const page = Number(req.query.page ?? 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000) return res.sendStatus(400);

    const orders = await db.collection("fulfillment-queue").find(scope, {
      projection: { _id: 0, sourceOrderId: 1, brand: 1, paidAt: 1, deliveryDate: 1, status: 1 },
    }).sort({ paidAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1).toArray();
    return res.json({ data: { orders: orders.slice(0, PAGE_SIZE), hasNextPage: orders.length > PAGE_SIZE } });
  });


  const findEntry = (sourceOrderId) => db.collection("fulfillment-queue").findOne({
    _id: `${environment}:${brand}:${sourceOrderId.toLowerCase()}`,
    ...scope,
  });
  const sourceEndpoint = (entry, suffix = "") => {
    const endpoint = new URL(`/api/internal/fulfillment/orders/${encodeURIComponent(entry.sourceOrderId)}${suffix}`, sourceUrl);
    endpoint.searchParams.set("environment", environment);
    return endpoint;
  };

  router.get("/orders/:sourceOrderId", async (req, res) => {
    const entry = await findEntry(req.params.sourceOrderId);
    if (!entry) return res.sendStatus(404);
    if (!sourceUrl || !token) return res.status(503).json({ message: "OnwardTicket365 order details are unavailable." });

    try {
      const response = await fetch(sourceEndpoint(entry), {
        redirect: "error",
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      });
      if (response.status === 404) return res.sendStatus(404);
      if (!response.ok) return res.status(502).json({ message: "OnwardTicket365 order details are unavailable." });
      const { data } = await response.json();
      return res.json({ data: { ...data, sendingEnabled: Boolean(sendToken) } });
    } catch {
      return res.status(502).json({ message: "OnwardTicket365 order details are unavailable." });
    }
  });

  router.post("/orders/:sourceOrderId/send-reservation", uploadReservationPdf, async (req, res) => {
    const entry = await findEntry(req.params.sourceOrderId);
    if (!entry) return res.sendStatus(404);
    if (!sourceUrl || !sendToken) return res.status(503).json({ message: "OnwardTicket365 sending is unavailable." });
    if (!req.file) return res.status(400).json({ message: "A reservation PDF is required." });

    const payload = new FormData();
    payload.set("subject", req.body?.subject ?? "");
    payload.set("body", req.body?.body ?? "");
    payload.set("agentId", String(req.user._id));
    payload.set("agentName", req.user.name ?? "");
    payload.set("file", new Blob([req.file.buffer], { type: "application/pdf" }), "reservation-file.pdf");

    try {
      const response = await fetch(sourceEndpoint(entry, "/send-reservation"), {
        method: "POST",
        redirect: "error",
        headers: { Authorization: `Bearer ${sendToken}` },
        signal: AbortSignal.timeout(45_000),
        body: payload,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        const status = [400, 404, 409, 502, 503].includes(response.status) ? response.status : 502;
        return res.status(status).json({ message: result?.message || "Could not send the reservation. Refresh the order before retrying." });
      }
      return res.json(result);
    } catch {
      return res.status(502).json({ message: "The send result is unavailable. Refresh the order to check its status." });
    }
  });

  return router;
}
