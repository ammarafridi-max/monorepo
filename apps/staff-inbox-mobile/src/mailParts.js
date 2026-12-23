const clean = (value) => String(value ?? '').trim();

export function senderLabel(thread) {
  return clean(thread?.name) || clean(thread?.email) || 'Unknown sender';
}

export function recipientsLine(message, mailbox) {
  const people = [...(message?.to ?? []), ...(message?.cc ?? [])];
  if (!people.length) return '';
  const mine = String(mailbox ?? '').toLowerCase();
  const labels = people.map(({ name, email }) => (String(email).toLowerCase() === mine ? 'me' : clean(name) || clean(email)));
  const shown = labels.slice(0, 2).join(', ');
  return `to ${shown}${labels.length > 2 ? ` +${labels.length - 2}` : ''}`;
}

export function threadPreview(thread) {
  return { subject: clean(thread?.subject) || '(no subject)', snippet: clean(thread?.snippet) };
}

export function attachmentLabel({ filename, bytes }) {
  const name = clean(filename);
  if (!name) return 'Attachment';
  const size = bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${name} · ${size}`;
}

export function collapsedLine(message) {
  const line = `${message?.text ?? ''}\n${message?.quoted ?? ''}`.split('\n').map(clean).find(Boolean) ?? '';
  return line.length > 90 ? `${line.slice(0, 89)}…` : line;
}
