const REPORTED = 'attribution.ga.purchaseReportedAt';

export async function reportGa4PurchaseOnce({ ga4, Model, filter, purchase, logger, label = 'ga4' }) {
  if (!ga4?.isConfigured?.()) return false;
  const claimed = await Model.findOneAndUpdate(
    { ...filter, [REPORTED]: null },
    { $set: { [REPORTED]: new Date() } },
  );
  if (!claimed) return false;

  const ga = claimed.attribution?.ga;
  try {
    const sent = await ga4.trackPurchase({ ...purchase, clientId: ga?.clientId, sessionId: ga?.sessionId });
    if (!sent) await Model.updateOne(filter, { $unset: { [REPORTED]: 1 } });
    return Boolean(sent);
  } catch (err) {
    await Model.updateOne(filter, { $unset: { [REPORTED]: 1 } }).catch(() => {});
    logger?.warn(`[${label}] GA4 purchase event failed`, { transactionId: purchase?.transactionId, error: err.message });
    return false;
  }
}
