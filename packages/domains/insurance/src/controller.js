import { v4 as uuidv4 } from 'uuid';
import { AppError, catchAsync, attributionChannelFilter, escapeRegex, instantRange } from '@travel-suite/utils';
import { normalizeCurrencyCode } from '@travel-suite/utils/currency';

const FALLBACK_PREMIUM_CURRENCY = 'AED';
const EXCLUDED_PLAN_NAME = /travel secure/i;

function withoutExcludedPlans(data) {
  if (!data?.quotes || typeof data.quotes !== 'object') return data;
  const quotes = Object.fromEntries(
    Object.entries(data.quotes).filter(([, quote]) => !EXCLUDED_PLAN_NAME.test(quote?.name ?? '')),
  );
  return { ...data, quotes };
}


function buildApplicationsFilter(query = {}) {
  const queryObj = { ...query };
  const { createdAt, search, createdFrom, createdTo } = queryObj;
  ['page', 'limit', 'search', 'createdAt', 'channel', 'createdFrom', 'createdTo'].forEach((f) => delete queryObj[f]);
  Object.keys(queryObj).forEach((k) => queryObj[k] === 'all' && delete queryObj[k]);

  const filter = { ...queryObj, ...attributionChannelFilter(query.channel) };

  if (createdAt && createdAt !== 'all_time') {
    const now = new Date();
    const map = {
      '6_hours':  6,    '12_hours': 12,    '24_hours': 24,
      '7_days':   7  * 24, '14_days': 14 * 24,
      '30_days':  30 * 24, '90_days': 90 * 24,
    };
    if (map[createdAt]) {
      filter.createdAt = { $gte: new Date(now.getTime() - map[createdAt] * 60 * 60 * 1000) };
    }
  }

  const created = instantRange(createdFrom, createdTo);
  if (created) filter.createdAt = created;

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { email: regex }, { sessionId: regex },
      { 'passengers.firstName': regex }, { 'passengers.lastName': regex },
      { policyNumber: regex }, { policyId: regex }, { transactionId: regex },
    ];
  }

  return filter;
}

export function createInsuranceController({ service, wis, WisNationality, InsuranceApplication, logger, brevo }) {
  const getAllApplications = catchAsync(async (req, res) => {
    const page  = Math.max(1, parseInt(req.query.page,  10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 100);
    const skip  = (page - 1) * limit;

    const filter = buildApplicationsFilter(req.query);

    const [applications, total] = await Promise.all([
      InsuranceApplication.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      InsuranceApplication.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      message: 'Applications retrieved successfully',
      data: applications,
      pagination: { total, page, limit, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 },
    });
  });

  const getApplicationsSummary = catchAsync(async (req, res) => {
    const filter = buildApplicationsFilter(req.query);
    const revenueByCurrencyPromise = InsuranceApplication.aggregate([
      { $match: { ...filter, paymentStatus: 'PAID' } },
      {
        $group: {
          _id: { $ifNull: ['$amountPaid.currency', null] },
          amount: { $sum: { $ifNull: ['$amountPaid.amount', 0] } },
          orders: { $sum: 1 },
        },
      },
      { $sort: { amount: -1 } },
    ]);
    const [summary] = await InsuranceApplication.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalApplications:   { $sum: 1 },
          paidApplications:    { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] },      1, 0] } },
          unpaidApplications:  { $sum: { $cond: [{ $eq: ['$paymentStatus', 'UNPAID'] },    1, 0] } },
          pendingApplications: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PENDING'] },   1, 0] } },
          failedApplications:  { $sum: { $cond: [{ $eq: ['$paymentStatus', 'FAILED'] },    1, 0] } },
          refundedApplications:{ $sum: { $cond: [{ $eq: ['$paymentStatus', 'REFUNDED'] },  1, 0] } },
          totalRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, { $ifNull: ['$amountPaid.amount', 0] }, 0] },
          },
          singleJourneys:   { $sum: { $cond: [{ $eq: ['$journeyType', 'single'] },   1, 0] } },
          annualJourneys:   { $sum: { $cond: [{ $eq: ['$journeyType', 'annual'] },   1, 0] } },
          biennialJourneys: { $sum: { $cond: [{ $eq: ['$journeyType', 'biennial'] }, 1, 0] } },
        },
      },
    ]);

    const revenueByCurrency = (await revenueByCurrencyPromise).map((row) => ({
      currency: row._id,
      amount: Number((row.amount || 0).toFixed(2)),
      orders: row.orders,
    }));
    // Only one currency in the data can honestly label a single total; otherwise the caller must use the split.
    const currencies = revenueByCurrency.filter((row) => row.currency);

    res.status(200).json({
      message: 'Applications summary retrieved successfully',
      data: {
        totalApplications:    summary?.totalApplications    || 0,
        paidApplications:     summary?.paidApplications     || 0,
        unpaidApplications:   summary?.unpaidApplications   || 0,
        pendingApplications:  summary?.pendingApplications  || 0,
        failedApplications:   summary?.failedApplications   || 0,
        refundedApplications: summary?.refundedApplications || 0,
        totalRevenue: {
          currency: currencies.length === 1 ? currencies[0].currency : null,
          amount: Number((summary?.totalRevenue || 0).toFixed(2)),
          mixedCurrencies: currencies.length > 1,
        },
        revenueByCurrency,
        journeyBreakdown: {
          single:   summary?.singleJourneys   || 0,
          annual:   summary?.annualJourneys   || 0,
          biennial: summary?.biennialJourneys || 0,
        },
      },
    });
  });

  const getNationalities = catchAsync(async (req, res) => {
    const nationalities = await WisNationality.find();
    res.status(200).json({ message: 'Nationalities retrieved successfully', data: nationalities });
  });

  const createNationalities = catchAsync(async (req, res) => {
    await WisNationality.deleteMany();
    const nationalities = await wis.fetchWISNationalities();
    const nationalitiesArray = Object.entries(nationalities).map(([id, nationality]) => ({ id, nationality }));
    const data = await WisNationality.create(nationalitiesArray);
    res.status(200).json({ message: 'Nationalities created successfully', data });
  });

  const getInsuranceApplication = catchAsync(async (req, res, next) => {
    const data = await InsuranceApplication.findOne({ sessionId: req.params.sessionId });
    if (!data) return next(new AppError('Insurance application not found', 404));
    res.status(200).json({ message: 'Insurance application retrieved successfully', data });
  });

  const getInsuranceQuotes = catchAsync(async (req, res) => {
    service.validateForm(req.body);
    const formattedBody = wis.buildWISQuotePayload(req.body);
    const data = withoutExcludedPlans(await wis.fetchWISInsuranceQuotes(formattedBody));
    res.status(200).json({ message: 'Insurance quotes retrieved successfully', data });
  });

  const createInsuranceApplication = catchAsync(async (req, res) => {
    const sessionId = req.body.sessionId || uuidv4();
    const payload = {
      ...req.body,
      sessionId,
      affiliateId: req.body.affiliateId || req.headers['x-affiliate-id'],
    };

    service.validateCreateBody(payload);

    const application = await service.createInsuranceMongoDbDocument(payload);

    try {
      const lead = payload.passengers[0];
      await brevo.createContact({ firstName: lead.firstName, lastName: lead.lastName, email: payload.email });
    } catch (err) {
      logger.warn('Brevo createContact failed', { email: payload.email, requestId: req.id, error: err });
    }

    res.status(201).json({
      message: 'Insurance application created successfully',
      data: { sessionId: application.sessionId, id: application._id },
    });
  });

  const updateInsuranceApplication = catchAsync(async (req, res, next) => {
    const { sessionId } = req.params;
    const { paymentStatus } = req.body;

    const allowed = ['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];
    if (paymentStatus && !allowed.includes(paymentStatus)) {
      return next(new AppError(`Invalid paymentStatus. Must be one of: ${allowed.join(', ')}`, 400));
    }

    const updates = {};
    if (paymentStatus) updates.paymentStatus = paymentStatus;

    if (Object.keys(updates).length === 0) {
      return next(new AppError('No valid fields to update', 400));
    }

    const application = await InsuranceApplication.findOneAndUpdate(
      { sessionId },
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!application) return next(new AppError('Insurance application not found', 404));

    if (paymentStatus === 'REFUNDED') {
      await service.retractConversionFromGoogleAds(application);
    }

    if (paymentStatus === 'PAID' || paymentStatus === 'REFUNDED') {
      try {
        await brevo.updateContactAttribute({ email: application.email, attribute: 'PAYMENT_STATUS', value: paymentStatus });
      } catch (err) {
        logger.warn('Brevo updateContactAttribute failed', { email: application.email, paymentStatus, error: err });
      }
    }

    res.status(200).json({ message: 'Insurance application updated successfully', data: application });
  });

  const finalizeInsurance = catchAsync(async (req, res, next) => {
    const { sessionId } = req.body;
    if (!sessionId) return next(new AppError('Session ID is required', 400));

    const payload = {
      ...req.body,
      sessionId,
      affiliateId: req.body.affiliateId || req.headers['x-affiliate-id'],
    };

    service.validateApplicationBody(payload);
    await service.resolveAffiliateForApplication(payload.affiliateId);

    const paymentSyncToken = service.generatePaymentSyncToken();
    const data = wis.buildWISFinalizePayload(payload, { paymentSyncToken });

    const { policy_id, premium, currency: quotedCurrency, directpay } = await wis.finalizeWISInsurance(data);

    // The premium comes from WIS, so its currency has to come from WIS too, never from the browser.
    const currency = normalizeCurrencyCode(quotedCurrency) || FALLBACK_PREMIUM_CURRENCY;
    if (!normalizeCurrencyCode(quotedCurrency)) {
      logger.warn('WIS returned no premium currency; falling back', {
        sessionId,
        policyId: policy_id,
        fallback: FALLBACK_PREMIUM_CURRENCY,
      });
    }

    await service.finalizeInsuranceMongoDbDocument(sessionId, policy_id, premium, currency, paymentSyncToken, {
      fbp: typeof req.body.fbp === 'string' ? req.body.fbp.slice(0, 200) : undefined,
      fbc: typeof req.body.fbc === 'string' ? req.body.fbc.slice(0, 500) : undefined,
      clientIp: req.ip,
      userAgent: req.get('user-agent')?.slice(0, 500),
    }, directpay);

    res.status(200).json({
      message: 'Insurance finalized successfully',
      data: { policyId: policy_id, premium, currency, paymentUrl: directpay },
    });
  });

  const downloadInsurancePolicy = catchAsync(async (req, res, next) => {
    const { policyId, index } = req.params;

    let policy_documents;
    try {
      policy_documents = await wis.downloadWISInsuranceDocuments(policyId);
    } catch (err) {
      logger.warn('WIS document retrieval failed', { policyId, error: err?.message });
      return next(new AppError('Policy documents are not yet available from the insurance provider.', 503));
    }

    if (!policy_documents || !policy_documents[index]) {
      return next(new AppError('Policy document not found', 404));
    }

    res.status(200).json({
      message: 'Policy documents downloaded successfully',
      data: { policyDocuments: policy_documents[index].url },
    });
  });

  const getInsuranceDocuments = catchAsync(async (req, res, next) => {
    const { policyId } = req.params;

    let policy_documents;
    try {
      policy_documents = await wis.downloadWISInsuranceDocuments(policyId);
    } catch (err) {
      logger.warn('WIS document retrieval failed', { policyId, error: err?.message });
      return next(new AppError('Policy documents are not yet available from the insurance provider.', 503));
    }

    if (!policy_documents || policy_documents.length === 0) {
      return next(new AppError('Policy documents not found', 404));
    }

    res.status(200).json({ message: 'Policy documents retrieved successfully', data: policy_documents });
  });

  const confirmInsurancePayment = catchAsync(async (req, res) => {
    const { sessionId } = req.params;
    const paymentSyncToken =
      req.body?.paymentSyncToken || req.query?.paymentSyncToken || req.headers['x-payment-sync-token'];
    const paymentReturnStatus = req.body?.paymentStatus || req.query?.paymentStatus || 'PAID';

    const data = await service.confirmDirectPayInsurance(sessionId, paymentSyncToken, paymentReturnStatus);

    res.status(200).json({
      message:
        data.syncStatus === 'ISSUED'  ? 'Insurance payment verified and policy issued successfully' :
        data.syncStatus === 'FAILED'  ? 'Insurance payment return marked as failed' :
                                        'Insurance payment is still pending confirmation from WIS',
      data,
    });
  });

  const resendPolicyEmail = catchAsync(async (req, res) => {
    const { result, application } = await service.resendPolicyEmail(req.params.sessionId);
    res.status(result.ok ? 200 : 502).json({
      status: result.ok ? 'success' : 'fail',
      message: result.ok
        ? `Policy email sent with ${result.attachments} attachment(s)`
        : `Policy email failed: ${result.error}`,
      data: application,
    });
  });

  const deleteInsuranceApplication = catchAsync(async (req, res, next) => {
    const application = await InsuranceApplication.findOneAndDelete({ sessionId: req.params.sessionId });
    if (!application) return next(new AppError('Insurance application not found', 404));
    res.status(204).json({ data: null });
  });

  return {
    getAllApplications,
    getApplicationsSummary,
    getNationalities,
    createNationalities,
    getInsuranceApplication,
    getInsuranceQuotes,
    createInsuranceApplication,
    updateInsuranceApplication,
    resendPolicyEmail,
    finalizeInsurance,
    downloadInsurancePolicy,
    getInsuranceDocuments,
    confirmInsurancePayment,
    deleteInsuranceApplication,
  };
}
