const dayMs = 86_400_000;

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function daysAgo(value, now) {
  return Math.round((startOfDay(now) - startOfDay(new Date(value))) / dayMs);
}

export function clockTime(value) {
  const date = new Date(value);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
}

export function listTime(value, now = new Date()) {
  const ago = daysAgo(value, now);
  if (ago <= 0) return clockTime(value);
  if (ago === 1) return 'Yesterday';
  if (ago < 7) return new Date(value).toLocaleDateString(undefined, { weekday: 'short' });
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function dayLabel(value, now = new Date()) {
  const ago = daysAgo(value, now);
  if (ago <= 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago < 7) return new Date(value).toLocaleDateString(undefined, { weekday: 'long' });
  const date = new Date(value);
  return date.toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  });
}

export function sameDay(left, right) {
  return startOfDay(new Date(left)) === startOfDay(new Date(right));
}

export function replyWindow(expiresAt, now = Date.now()) {
  const left = expiresAt ? Date.parse(expiresAt) - now : -1;
  if (!(left > 0)) return { open: false, hours: 0 };
  return { open: true, hours: Math.max(1, Math.floor(left / 3_600_000)) };
}
