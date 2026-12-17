import { Router } from 'express';
import { AppError } from '@travel-suite/utils';

const objectIdPattern = /^[a-f\d]{24}$/i;
const leadStatuses = ['new', 'contacted', 'qualified', 'converted', 'lost'];
const pageSize = 25;

function requireId(id) {
  if (!objectIdPattern.test(id ?? '')) throw new AppError('Not found.', 404);
  return id;
}

function pageOf(value) {
  const page = Number.parseInt(value, 10);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function searchOf(value) {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || value.length > 100) throw new AppError('Invalid search.', 400);
  return value.trim() || undefined;
}

const personName = (person) => person?.name || [person?.firstName, person?.lastName].filter(Boolean).join(' ') || null;

export function whatsappDigits(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `971${digits.slice(1)}`;
  return digits;
}

const noteOut = (note) => ({ id: note._id, text: note.text, author: personName(note.createdBy), createdAt: note.createdAt });
const activityOut = (entry) => ({
  id: entry._id, action: entry.action, from: entry.fromValue ?? null, to: entry.toValue ?? null,
  by: personName(entry.performedBy), at: entry.performedAt,
});

const leadSummary = (lead) => ({
  id: lead._id,
  name: personName(lead),
  phone: lead.phone,
  nationality: lead.nationality,
  country: lead.visaCountryName,
  packageName: lead.packageRequested,
  applicantCount: lead.applicantCount,
  status: lead.status,
  assignedTo: personName(lead.assignedTo),
  createdAt: lead.createdAt,
});

export function createRecordsRouter({ leads, applications, models: { VisaLead, Contact, Conversation }, scope }) {
  const router = Router();
  const send = (res, data) => res.json({ status: 'success', data });

  async function conversationFor(phone) {
    const waId = whatsappDigits(phone);
    if (!/^\d{6,15}$/.test(waId)) return null;
    const contact = await Contact.findOne({ ...scope, waId }).select('_id').lean();
    if (!contact) return null;
    const conversation = await Conversation.findOne({ ...scope, contactId: contact._id }).select('_id').lean();
    return conversation ? String(conversation._id) : null;
  }

  async function leadDetail(id) {
    const lead = await leads.getLeadById(id);
    if (!lead) throw new AppError('Lead not found.', 404);
    const plain = lead.toObject ? lead.toObject() : lead;
    return {
      ...leadSummary(plain),
      email: plain.email || null,
      source: plain.source,
      conversationId: await conversationFor(plain.phone),
      notes: (plain.notes ?? []).map(noteOut).reverse(),
      activity: (plain.activityLog ?? []).map(activityOut).reverse(),
    };
  }

  async function leadFor(waId) {
    if (!/^\d{6,15}$/.test(waId)) return null;
    const pattern = waId.slice(-9).split('').join('\\D*');
    const candidates = await VisaLead.find({ phone: { $regex: `${pattern}\\D*$` } })
      .select('name firstName lastName phone visaCountryName createdAt').sort({ createdAt: -1 }).limit(20).lean();
    return candidates.find((lead) => whatsappDigits(lead.phone) === waId) ?? null;
  }

  router.get('/conversations/:id/template-fill', async (req, res) => {
    const conversation = await Conversation.findOne({ ...scope, _id: requireId(req.params.id) }).select('contactId').lean();
    if (!conversation) throw new AppError('Conversation not found.', 404);
    const contact = await Contact.findOne({ ...scope, _id: conversation.contactId }).select('waId name savedName').lean();
    const lead = contact ? await leadFor(contact.waId) : null;
    const fullName = contact?.savedName || personName(lead) || contact?.name || '';
    send(res, { name: fullName.trim().split(/\s+/)[0] || null, visa: lead?.visaCountryName || null });
  });

  router.get('/leads', async (req, res) => {
    const status = req.query.status && req.query.status !== 'all' ? String(req.query.status) : undefined;
    if (status && !leadStatuses.includes(status)) throw new AppError('Invalid status filter.', 400);
    const page = pageOf(req.query.page);
    const result = await leads.getAdminLeads({ page, limit: pageSize, status, search: searchOf(req.query.search) });
    const counts = await VisaLead.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    send(res, {
      items: result.leads.map(leadSummary),
      page: result.pagination.page,
      nextPage: result.pagination.hasNextPage ? result.pagination.page + 1 : null,
      total: result.pagination.total,
      counts: Object.fromEntries(counts.map(({ _id, count }) => [_id, count])),
    });
  });

  router.get('/leads/:id', async (req, res) => send(res, await leadDetail(requireId(req.params.id))));

  router.patch('/leads/:id/status', async (req, res) => {
    const id = requireId(req.params.id);
    await leads.updateStatus({ id, status: req.body?.status, performedBy: req.inboxUser.id });
    send(res, await leadDetail(id));
  });

  router.post('/leads/:id/notes', async (req, res) => {
    const id = requireId(req.params.id);
    if (typeof req.body?.text !== 'string') throw new AppError('Note text is required', 400);
    await leads.addNote({ id, text: req.body.text, performedBy: req.inboxUser.id });
    send(res, await leadDetail(id));
  });

  router.get('/applications', async (req, res) => {
    const queue = req.query.queue ? String(req.query.queue) : 'all';
    const page = pageOf(req.query.page);
    const result = await applications.adminList({ page, limit: pageSize, queue, search: searchOf(req.query.search) });
    send(res, {
      items: result.applications.map((app) => ({
        id: app._id,
        ref: app.applicationRef,
        country: app.destinationCountry,
        status: app.status,
        customer: personName(app.user),
        assignedTo: personName(app.assignedTo),
        fileCompleteness: app.completeness ?? 0,
        customerCompleteness: app.customerCompleteness ?? 0,
        toReview: app.uploadedCount ?? 0,
        rejected: app.rejectedCount ?? 0,
        readyToSubmit: Boolean(app.readyToSubmit),
        escalated: app.reminderState === 'ESCALATED',
        daysQuiet: app.daysQuiet ?? null,
        lastActivityAt: app.effectiveLastAction ?? app.createdAt,
      })),
      page: result.pagination.page,
      nextPage: result.pagination.hasNextPage ? result.pagination.page + 1 : null,
      total: result.pagination.total,
    });
  });

  router.get('/applications/:id', async (req, res) => {
    const app = await applications.adminGetById(requireId(req.params.id));
    const lead = app.visaLead?._id ? await VisaLead.findById(app.visaLead._id).select('phone').lean() : null;
    send(res, {
      id: app._id,
      ref: app.applicationRef,
      country: app.destinationCountry,
      packageName: app.packageName || null,
      status: app.status,
      visaType: app.visaTypeKey,
      customer: { name: personName(app.user), email: app.user?.email ?? null, phone: lead?.phone ?? null },
      conversationId: lead?.phone ? await conversationFor(lead.phone) : null,
      assignedTo: personName(app.assignedTo),
      travelDates: { from: app.intendedTravelDates?.from ?? null, to: app.intendedTravelDates?.to ?? null },
      appointment: { status: app.appointmentStatus, date: app.appointmentDate ?? null, center: app.vfsCenter || null },
      fileCompleteness: app.fileCompleteness ?? app.fileCompletenessPercent ?? 0,
      customerCompleteness: app.customerCompleteness ?? app.customerCompletenessPercent ?? 0,
      readyToSubmit: Boolean(app.readyToSubmit),
      applicants: (app.applicants ?? []).map((applicant) => ({
        id: applicant._id,
        name: personName(applicant) || 'Applicant',
        isPrimary: Boolean(applicant.isPrimary),
        nationality: applicant.nationality || null,
        documents: (applicant.documents ?? [])
          .filter((document) => document.effectiveStatus !== 'NOT_APPLICABLE')
          .map((document) => ({
            id: document._id,
            label: document.label,
            status: document.effectiveStatus ?? document.status,
            optional: Boolean(document.isOptional),
            rejectionReason: document.rejectionReason || null,
          })),
      })),
      notes: (app.notes ?? []).map(noteOut).reverse(),
      activity: (app.activityLog ?? []).map(activityOut).reverse(),
    });
  });

  return router;
}
