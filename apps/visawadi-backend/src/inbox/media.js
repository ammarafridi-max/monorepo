export const imageTypes = ['image/jpeg', 'image/png'];
export const documentTypes = [
  'application/pdf', 'text/plain',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];
export const sendableTypes = [...imageTypes, ...documentTypes];
export const imageLimit = 5 * 1024 * 1024;
export const fileLimit = 16 * 1024 * 1024;
export const storedLimit = 25 * 1024 * 1024;

const extensions = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'text/plain': 'txt',
  'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'video/mp4': 'mp4', 'video/3gpp': '3gp', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac',
  'audio/amr': 'amr',
};

export const mediaTypes = ['image', 'video', 'audio', 'document', 'sticker'];

export function storageShape(mimeType = '') {
  const base = mimeType.split(';')[0].trim().toLowerCase();
  const format = extensions[base] ?? null;
  if (base.startsWith('image/') || base === 'application/pdf') return { resourceType: 'image', format, suffix: '' };
  if (base.startsWith('video/') || base.startsWith('audio/')) return { resourceType: 'video', format, suffix: '' };
  return { resourceType: 'raw', format: null, suffix: format ? `.${format}` : '' };
}

export function previewLabel({ type, text, location, media }) {
  if (text) return text.slice(0, 140);
  if (type === 'location') return `Location${location?.name ? `: ${location.name}` : ''}`.slice(0, 140);
  if (type === 'document') return media?.filename ? `Document: ${media.filename}`.slice(0, 140) : 'Document';
  return { image: 'Photo', video: 'Video', audio: 'Voice message', sticker: 'Sticker' }[type] ?? 'Attachment';
}
