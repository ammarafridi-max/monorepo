import { AppError } from '@travel-suite/utils';
import validator from 'validator';

export const ADMIN_ROLES = ['admin', 'agent', 'blog-manager', 'support'];
const ALLOWED_ROLES = ADMIN_ROLES;
const ALLOWED_STATUSES = ['ACTIVE', 'INACTIVE'];
const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{7,49}$/;

function normalizeName(value) {
  const name = String(value || '').trim();
  if (!name) throw new AppError('Name is required', 400);
  if (name.length > 100) throw new AppError('Name must be at most 100 characters long', 400);
  return name;
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email) throw new AppError('Email is required', 400);
  if (!validator.isEmail(email)) throw new AppError('Please provide a valid email address', 400);
  return email;
}

function normalizeUsername(value) {
  const username = String(value || '').trim().toLowerCase();
  if (!username) throw new AppError('Username is required', 400);
  if (!USERNAME_REGEX.test(username)) {
    throw new AppError(
      'Username must be 8-50 characters and use lowercase letters, numbers, dots, underscores, or hyphens',
      400,
    );
  }
  return username;
}

function normalizePassword(value) {
  const password = String(value || '');
  if (!password) throw new AppError('Password is required', 400);
  if (password.length < 8) throw new AppError('Password must be at least 8 characters long', 400);
  return password;
}

function normalizeRole(value) {
  const role = String(value || 'agent').trim().toLowerCase();
  if (!ALLOWED_ROLES.includes(role)) {
    throw new AppError(`Role must be one of: ${ALLOWED_ROLES.join(', ')}`, 400);
  }
  return role;
}

function normalizeStatus(value) {
  const status = String(value || 'ACTIVE').trim().toUpperCase();
  if (!ALLOWED_STATUSES.includes(status)) {
    throw new AppError(`Status must be one of: ${ALLOWED_STATUSES.join(', ')}`, 400);
  }
  return status;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function normalizeStringList(value, { field, maxItems, maxLength }) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : [value];
  const cleaned = list.map((item) => String(item || '').trim()).filter(Boolean);
  if (cleaned.length > maxItems) {
    throw new AppError(`${field} may contain at most ${maxItems} entries`, 400);
  }
  for (const item of cleaned) {
    if (item.length > maxLength) {
      throw new AppError(`Each ${field} entry must be at most ${maxLength} characters`, 400);
    }
  }
  return cleaned;
}

function normalizeAuthorSlug(value) {
  const slug = String(value || '').trim().toLowerCase();
  if (!slug) return '';
  if (slug.length > 80) throw new AppError('Author slug must be at most 80 characters', 400);
  if (!SLUG_REGEX.test(slug)) {
    throw new AppError('Author slug must be lowercase words separated by single hyphens', 400);
  }
  return slug;
}

function normalizeAuthorUrl(value) {
  const url = String(value || '').trim();
  if (!url) return '';
  if (!validator.isURL(url, { protocols: ['https'], require_protocol: true })) {
    throw new AppError('Author profile links must be full https URLs', 400);
  }
  return url;
}

export function normalizeAuthorProfile(value = {}) {
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError('authorProfile must be an object', 400);
  }
  const profile = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(value, key);

  if (has('slug')) profile.slug = normalizeAuthorSlug(value.slug);
  if (has('jobTitle')) {
    profile.jobTitle = String(value.jobTitle || '').trim();
    if (profile.jobTitle.length > 120) throw new AppError('Job title must be at most 120 characters', 400);
  }
  if (has('bio')) {
    profile.bio = String(value.bio || '').trim();
    if (profile.bio.length > 1500) throw new AppError('Bio must be at most 1500 characters', 400);
  }
  if (has('credentials')) {
    profile.credentials = normalizeStringList(value.credentials, { field: 'credentials', maxItems: 12, maxLength: 200 });
  }
  if (has('expertise')) {
    profile.expertise = normalizeStringList(value.expertise, { field: 'expertise', maxItems: 20, maxLength: 80 });
  }
  if (has('avatarUrl')) profile.avatarUrl = normalizeAuthorUrl(value.avatarUrl);
  if (has('sameAs')) {
    profile.sameAs = normalizeStringList(value.sameAs, { field: 'sameAs', maxItems: 10, maxLength: 300 }).map(normalizeAuthorUrl);
  }

  return profile;
}

export const createAdminUserSchema = (body = {}) => ({
  name: normalizeName(body.name),
  username: normalizeUsername(body.username),
  email: normalizeEmail(body.email),
  password: normalizePassword(body.password),
  role: normalizeRole(body.role),
  status: normalizeStatus(body.status),
});

export const adminSetPasswordSchema = (body = {}) => {
  const password = normalizePassword(body.password);
  const passwordConfirm = String(body.passwordConfirm || '');
  if (password !== passwordConfirm) throw new AppError('Passwords do not match', 400);
  return { password, passwordConfirm };
};

export const updateMyProfileSchema = (body) => {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const payload = {};

  if (Object.prototype.hasOwnProperty.call(source, 'name')) payload.name = normalizeName(source.name);
  if (Object.prototype.hasOwnProperty.call(source, 'email')) payload.email = normalizeEmail(source.email);
  if (Object.prototype.hasOwnProperty.call(source, 'authorProfile')) {
    const profile = normalizeAuthorProfile(source.authorProfile);
    for (const [key, val] of Object.entries(profile)) payload[`authorProfile.${key}`] = val;
  }

  if (!Object.keys(payload).length) {
    throw new AppError('Please provide a name, email, or author profile field to update', 400);
  }

  return payload;
};

export const updateAdminUserSchema = (body = {}) => {
  const payload = {};

  if (Object.prototype.hasOwnProperty.call(body, 'name')) payload.name = normalizeName(body.name);
  if (Object.prototype.hasOwnProperty.call(body, 'email')) payload.email = normalizeEmail(body.email);
  if (Object.prototype.hasOwnProperty.call(body, 'role')) payload.role = normalizeRole(body.role);
  if (Object.prototype.hasOwnProperty.call(body, 'status')) payload.status = normalizeStatus(body.status);
  if (Object.prototype.hasOwnProperty.call(body, 'authorProfile')) {
    const profile = normalizeAuthorProfile(body.authorProfile);
    for (const [key, val] of Object.entries(profile)) payload[`authorProfile.${key}`] = val;
  }

  if (!Object.keys(payload).length) {
    throw new AppError('At least one admin user field is required', 400);
  }

  return payload;
};

export function normalizeMemberships(value, organizationKeys) {
  if (!Array.isArray(value) || value.length > organizationKeys.size) {
    throw new AppError('memberships must be a list of organization roles', 400);
  }
  const seen = new Set();
  return value.map((entry) => {
    const organization = String(entry?.organization || '').trim().toLowerCase();
    if (!organizationKeys.has(organization)) throw new AppError(`Unknown organization: ${organization || 'blank'}`, 400);
    if (seen.has(organization)) throw new AppError('Assign one role per organization', 400);
    seen.add(organization);
    return { organization, role: normalizeRole(entry?.role) };
  });
}
