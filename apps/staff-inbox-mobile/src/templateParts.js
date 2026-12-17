const placeholderPattern = /\{\{\s*(\d+)\s*\}\}/g;

const statuses = {
  APPROVED: { label: 'Approved', tone: 'success', stage: 'approved' },
  PENDING: { label: 'In review', tone: 'orange', stage: 'review' },
  IN_APPEAL: { label: 'In review', tone: 'orange', stage: 'review' },
  REJECTED: { label: 'Rejected', tone: 'danger', stage: 'rejected' },
  PAUSED: { label: 'Paused', tone: 'amber', stage: 'other' },
  DISABLED: { label: 'Disabled', tone: 'danger', stage: 'other' },
};

export const templateStages = [
  { key: 'all', label: 'All' },
  { key: 'approved', label: 'Approved' },
  { key: 'review', label: 'In review' },
  { key: 'rejected', label: 'Rejected' },
];

export const categoryLabels = { UTILITY: 'Utility', MARKETING: 'Marketing' };
export const languageLabels = { en: 'English', ar: 'Arabic' };
export const fillLabels = { name: 'Customer name', visa: 'Visa' };

export function templateStatus(status) {
  return statuses[status] ?? { label: status ? status.charAt(0) + status.slice(1).toLowerCase() : 'Unknown', tone: 'muted', stage: 'other' };
}

export function placeholderNumbers(body) {
  return [...new Set([...String(body ?? '').matchAll(placeholderPattern)].map((match) => Number(match[1])))].sort((a, b) => a - b);
}

export function variableCount(body) {
  return placeholderNumbers(body).at(-1) ?? 0;
}

export function segmentsOf(body, values = []) {
  const parts = [];
  let last = 0;
  for (const match of String(body ?? '').matchAll(placeholderPattern)) {
    if (match.index > last) parts.push({ text: body.slice(last, match.index) });
    const number = Number(match[1]);
    const value = values[number - 1];
    parts.push(value ? { text: value, variable: number } : { text: `{{${number}}}`, variable: number, missing: true });
    last = match.index + match[0].length;
  }
  if (last < String(body ?? '').length) parts.push({ text: body.slice(last) });
  return parts;
}

export function renderTemplate(body, values = []) {
  return segmentsOf(body, values).map((part) => part.text).join('');
}

export function cleanValue(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function prefill(template, known = {}) {
  return (template?.variables ?? []).map((variable) => (variable.fill && known[variable.fill]) || '');
}

export function samplePreview(template) {
  return renderTemplate(template.body, (template.variables ?? []).map((variable) => variable.example || variable.label));
}

export function insertVariable(body, at = body.length) {
  const next = variableCount(body) + 1;
  const before = body.slice(0, at);
  const after = body.slice(at);
  const token = `${before && !/\s$/.test(before) ? ' ' : ''}{{${next}}}${after && !/^[\s.,!?]/.test(after) ? ' ' : ''}`;
  return { body: before + token + after, cursor: before.length + token.length, number: next };
}

export function waitingForReply(items, windowOpen) {
  if (windowOpen) return false;
  const latest = items.find((item) => !(item.pending && item.state === 'rejected'));
  return Boolean(latest && latest.direction === 'outbound' && latest.type === 'template' && !['failed', 'unknown'].includes(latest.status));
}

export function sentWhen(value, now = new Date()) {
  if (!value) return null;
  const days = Math.floor((now - new Date(value)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}
