import { randomUUID } from 'node:crypto';

const ascii = /^[\x20-\x7e]*$/;
const automatedSender = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|alerts?|bounces?)([+._-].*)?$/i;
const automatedCategories = new Set(['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_UPDATES', 'CATEGORY_FORUMS']);

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    }
    return entities[code.toLowerCase()] ?? match;
  });
}

export function htmlToText(html) {
  return decodeEntities(String(html ?? '')
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .replace(/<a\b[^>]*?href\s*=\s*["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_match, href, inner) => {
      const label = inner.replace(/<[^>]+>/g, '').trim();
      if (!href || /^(mailto:|#)/i.test(href) || label === href || !label) return label || href;
      return `${label} (${href})`;
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[1-6]|blockquote|table|ul|ol)\s*>/gi, '\n\n')
    .replace(/<\/(div|li|tr)\s*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, ''))
    .split('\n').map((line) => line.replace(/[ \t]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitQuoted(body) {
  const text = String(body ?? '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  let cut = lines.findIndex((line, index) => /^On\b.*\bwrote:\s*$/.test(line) ||
    (/^On\b/.test(line) && /\bwrote:\s*$/.test(lines[index + 1] ?? '')));
  if (cut === -1) {
    let start = lines.length;
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      if (lines[index].startsWith('>')) start = index;
      else if (lines[index].trim() !== '') break;
    }
    cut = start < lines.length ? start : -1;
  }
  if (cut === -1) return { text: text.trim(), quoted: '' };
  const kept = lines.slice(0, cut).join('\n').trim();
  if (!kept) return { text: text.trim(), quoted: '' };
  return { text: kept, quoted: lines.slice(cut).join('\n').trim() };
}

function splitAddresses(value) {
  const parts = [];
  let current = '';
  let quoted = false;
  let angle = false;
  for (const char of String(value ?? '')) {
    if (char === '"') quoted = !quoted;
    if (!quoted && char === '<') angle = true;
    if (!quoted && char === '>') angle = false;
    if (char === ',' && !quoted && !angle) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function parseAddress(part) {
  const match = /^(.*?)<([^>]+)>\s*$/.exec(part);
  const email = (match ? match[2] : part).trim();
  const name = match ? match[1].trim().replace(/^"(.*)"$/, '$1').replace(/\\(.)/g, '$1').trim() : '';
  return /@/.test(email) ? { name, email } : null;
}

export function parseAddresses(value) {
  return splitAddresses(value).map(parseAddress).filter(Boolean);
}

const sameEmail = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

function headerMap(headers) {
  const map = {};
  for (const { name, value } of headers ?? []) {
    const key = String(name).toLowerCase();
    if (!(key in map)) map[key] = String(value ?? '');
  }
  return map;
}

function walk(part, visit) {
  if (!part) return;
  visit(part);
  for (const child of part.parts ?? []) walk(child, visit);
}

const decodePart = (part) => Buffer.from(part?.body?.data ?? '', 'base64url').toString('utf8');

export function isAutomated({ from, headers = {}, labelIds = [] }) {
  const local = String(from?.email ?? '').split('@')[0];
  if (automatedSender.test(local)) return true;
  if (headers['list-unsubscribe'] || headers['list-id']) return true;
  if (/^(bulk|list|junk)$/i.test(String(headers.precedence ?? '').trim())) return true;
  const autoSubmitted = String(headers['auto-submitted'] ?? '').trim().toLowerCase();
  if (autoSubmitted && autoSubmitted !== 'no') return true;
  return labelIds.some((label) => automatedCategories.has(label));
}

export function parseGmailMessage(message, mailbox) {
  const headers = headerMap(message.payload?.headers);
  let plain = null;
  let html = null;
  const attachments = [];
  walk(message.payload, (part) => {
    const bodyText = !part.filename && /^text\/(plain|html)$/.test(part.mimeType ?? '');
    if (part.body?.attachmentId && !bodyText) {
      attachments.push({
        attachmentId: part.body.attachmentId, filename: part.filename || 'attachment',
        mimeType: part.mimeType || 'application/octet-stream', bytes: Number(part.body.size ?? 0),
      });
      return;
    }
    if (part.filename) return;
    if (part.mimeType === 'text/plain' && plain === null && part.body?.data) plain = decodePart(part);
    if (part.mimeType === 'text/html' && html === null && part.body?.data) html = decodePart(part);
  });
  const body = plain ?? (html !== null ? htmlToText(html) : '');
  const from = parseAddresses(headers.from)[0] ?? { name: '', email: '' };
  const labelIds = message.labelIds ?? [];
  const direction = sameEmail(from.email, mailbox) ? 'outbound' : 'inbound';
  return {
    gmailMessageId: message.id,
    gmailThreadId: message.threadId,
    labelIds,
    direction,
    from,
    to: parseAddresses(headers.to),
    cc: parseAddresses(headers.cc),
    replyTo: parseAddresses(headers['reply-to'])[0] ?? null,
    subject: headers.subject ?? '',
    sentAt: new Date(Number(message.internalDate) || Date.parse(headers.date) || Date.now()),
    messageIdHeader: headers['message-id'] ?? '',
    references: headers.references ?? '',
    ...splitQuoted(body),
    attachments,
    automated: direction === 'inbound' && isAutomated({ from, headers, labelIds }),
  };
}

export function replyRecipients({ last, mailbox }) {
  const seen = new Set([String(mailbox).toLowerCase()]);
  const take = (list) => list.filter(({ email }) => {
    const key = String(email).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (sameEmail(last.from?.email, mailbox)) {
    const to = take(last.to ?? []);
    return { to, cc: take(last.cc ?? []) };
  }
  const to = take([last.replyTo ?? last.from]);
  seen.add(String(last.from?.email ?? '').toLowerCase());
  return { to, cc: take([...(last.to ?? []), ...(last.cc ?? [])]) };
}

const oneLine = (value) => String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
const encodeWord = (value) => `=?UTF-8?B?${Buffer.from(value).toString('base64')}?=`;
const headerText = (value) => (ascii.test(value) ? value : encodeWord(value));

function formatAddress({ name, email }) {
  const cleanEmail = oneLine(email).replace(/[<>,\s]/g, '');
  const cleanName = oneLine(name);
  if (!cleanName) return cleanEmail;
  return ascii.test(cleanName) ? `"${cleanName.replace(/["\\]/g, '\\$&')}" <${cleanEmail}>` : `${encodeWord(cleanName)} <${cleanEmail}>`;
}

const wrap76 = (base64) => base64.replace(/.{1,76}/g, '$&\r\n').trimEnd();

function filenameParams(filename) {
  const clean = oneLine(filename).replace(/["\\]/g, '') || 'attachment';
  return ascii.test(clean)
    ? { type: `name="${clean}"`, disposition: `filename="${clean}"` }
    : { type: `name="${encodeWord(clean)}"`, disposition: `filename*=UTF-8''${encodeURIComponent(clean)}` };
}

export function buildReply({ mailbox, fromName, to, cc = [], subject, inReplyTo, references, text, signOff = '', attachments = [], messageId }) {
  const cleanSubject = oneLine(subject);
  const replySubject = /^re:/i.test(cleanSubject) ? cleanSubject : `Re: ${cleanSubject}`;
  const chain = [oneLine(references), oneLine(inReplyTo)].filter(Boolean).join(' ');
  const headers = [
    `From: ${formatAddress({ name: fromName, email: mailbox })}`,
    `To: ${to.map(formatAddress).join(', ')}`,
    ...(cc.length ? [`Cc: ${cc.map(formatAddress).join(', ')}`] : []),
    `Subject: ${headerText(replySubject)}`,
    ...(inReplyTo ? [`In-Reply-To: ${oneLine(inReplyTo)}`] : []),
    ...(chain ? [`References: ${chain}`] : []),
    ...(messageId ? [`Message-ID: ${oneLine(messageId)}`] : []),
    'MIME-Version: 1.0',
  ];
  const textPart = [
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(Buffer.from(`${text}${signOff}`).toString('base64')),
  ];
  let mime;
  if (!attachments.length) {
    mime = [...headers, ...textPart].join('\r\n');
  } else {
    const boundary = `mail-${randomUUID()}`;
    const parts = [textPart.join('\r\n'), ...attachments.map(({ filename, mimeType, buffer }) => {
      const params = filenameParams(filename);
      return [
        `Content-Type: ${oneLine(mimeType) || 'application/octet-stream'}; ${params.type}`,
        `Content-Disposition: attachment; ${params.disposition}`,
        'Content-Transfer-Encoding: base64',
        '',
        wrap76(Buffer.from(buffer).toString('base64')),
      ].join('\r\n');
    })];
    mime = [
      ...headers,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      ...parts.map((part) => `--${boundary}\r\n${part}`),
      `--${boundary}--`,
    ].join('\r\n');
  }
  return Buffer.from(mime).toString('base64url');
}

export function signOffFor(staffName, brandName) {
  const first = String(staffName ?? '').trim().split(/\s+/)[0];
  return first ? `\n\n${first}\n${brandName}` : `\n\n${brandName}`;
}
