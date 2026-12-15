export const leadStatuses = [
  { key: 'new', label: 'New', tone: 'teal' },
  { key: 'contacted', label: 'Contacted', tone: 'amber' },
  { key: 'qualified', label: 'Qualified', tone: 'teal' },
  { key: 'converted', label: 'Converted', tone: 'success' },
  { key: 'lost', label: 'Lost', tone: 'muted' },
];

const applicationStatuses = {
  DRAFT: { label: 'Draft', tone: 'muted' },
  INFO_PENDING: { label: 'Info pending', tone: 'amber' },
  INFO_COMPLETE: { label: 'Info complete', tone: 'teal' },
  DOCS_READY: { label: 'Docs ready', tone: 'teal' },
  APPOINTMENT_BOOKED: { label: 'Appointment booked', tone: 'teal' },
  SUBMITTED: { label: 'Submitted', tone: 'teal' },
  DELIVERED: { label: 'Delivered', tone: 'teal' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'muted' },
};

const documentStatuses = {
  REQUIRED: { label: 'Missing', tone: 'muted' },
  UPLOADED: { label: 'To review', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};

export const applicationQueues = [
  { key: 'all', label: 'All' },
  { key: 'needs_review', label: 'Needs review' },
  { key: 'your_turn', label: 'Your turn' },
  { key: 'gone_quiet', label: 'Gone quiet' },
  { key: 'escalated', label: 'Escalated' },
  { key: 'rejected_pending', label: 'Rejected' },
  { key: 'ready_to_submit', label: 'Ready' },
];

export function humanize(value) {
  const text = String(value ?? '').replace(/_/g, ' ').toLowerCase().trim();
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

export function leadStatus(key) {
  return leadStatuses.find((status) => status.key === key) ?? { label: humanize(key), tone: 'muted' };
}

export function applicationStatus(key) {
  return applicationStatuses[key] ?? { label: humanize(key), tone: 'muted' };
}

export function documentStatus(key) {
  return documentStatuses[key] ?? { label: humanize(key), tone: 'muted' };
}

export function activityText({ action, from, to }) {
  if (action === 'created') return 'Created';
  if (action === 'note_added') return 'Added a note';
  if (action === 'assigned') return to === 'unassigned' ? 'Unassigned' : `Assigned to ${to}`;
  if (action === 'status_changed') return `Status changed from ${humanize(from)} to ${humanize(to)}`;
  return humanize(action);
}

const pendingLabels = [
  ['pendingDummyTickets', 'ticket'],
  ['pendingHotelBookings', 'hotel'],
  ['pendingChauffeurBookings', 'chauffeur booking'],
  ['unreadChats', 'chat'],
];

export function pendingText(counts) {
  return pendingLabels
    .filter(([key]) => Number(counts?.[key]) > 0)
    .map(([key, label]) => `${counts[key]} ${label}${Number(counts[key]) === 1 ? '' : 's'} pending`)
    .join(' • ');
}
