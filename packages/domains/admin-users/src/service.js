import { AppError, escapeRegex } from '@travel-suite/utils';
import { ADMIN_ROLES } from './validators.js';


const DUPLICATE_KEY_MESSAGES = {
  email: 'Email is already in use by another admin user.',
  username: 'Username is already in use by another admin user.',
  'authorProfile.slug': 'That author slug is already in use.',
};

async function writeMappingDuplicateKey(write) {
  try {
    return await write();
  } catch (err) {
    if (err?.code !== 11000) throw err;
    const fields = Object.keys(err.keyPattern ?? err.keyValue ?? {});
    const message = fields.map((field) => DUPLICATE_KEY_MESSAGES[field]).find(Boolean);
    if (!message) throw err;
    throw new AppError(message, 400);
  }
}

async function ensureEmailIsUnique(AdminUser, email, excludeId = null) {
  if (!email) return;
  const existing = await AdminUser.findOne({
    email,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();
  if (existing) throw new AppError('Email is already in use by another admin user.', 400);
}

async function ensureUsernameIsUnique(AdminUser, username, excludeId = null) {
  if (!username) return;
  const existing = await AdminUser.findOne({
    username,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();
  if (existing) throw new AppError('Username is already in use by another admin user.', 400);
}

const PUBLIC_AUTHOR_FIELDS = 'name authorProfile authorProfiles updatedAt';

async function ensureAuthorSlugIsUnique(AdminUser, slug, excludeId = null) {
  if (!slug) return;
  const existing = await AdminUser.findOne({
    'authorProfile.slug': slug,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();
  if (existing) throw new AppError('That author slug is already in use.', 400);
}

async function ensureLastActiveAdminRemains(AdminUser, { userIdToChange, nextRole, nextStatus }) {
  const current = await AdminUser.findById(userIdToChange).lean();
  if (!current) return;

  const isCurrentlyActiveAdmin = current.role === 'admin' && current.status === 'ACTIVE';
  const staysActiveAdmin = nextRole === 'admin' && nextStatus === 'ACTIVE';

  if (!isCurrentlyActiveAdmin || staysActiveAdmin) return;

  const otherActiveAdmins = await AdminUser.countDocuments({
    _id: { $ne: userIdToChange },
    role: 'admin',
    status: 'ACTIVE',
  });

  if (otherActiveAdmins === 0) {
    throw new AppError('At least one active admin user must remain in the system.', 400);
  }
}

function membershipFilter({ access, organization, role }) {
  const membership = { ...(organization ? { organization } : {}), ...(role ? { role } : {}) };
  const alternatives = [{ memberships: { $elemMatch: membership } }];
  if (!role || role === 'admin') alternatives.push({ isSuperAdmin: true });
  if (access.allowLegacyRole && (!organization || organization === access.organization)) {
    alternatives.push({ memberships: { $exists: false }, ...(role ? { role } : {}) });
  }
  return { $or: alternatives };
}

export function createAdminUsersService({ AdminUser, access, organizations = [] }) {
  const managesMemberships = Boolean(access?.organization && organizations.length);
  const readOnly = managesMemberships && !access.allowLegacyRole;
  const organizationKeys = new Set(organizations.map(({ key }) => key));
  const organization = access?.organization;

  const authorScope = (slugCondition) => {
    if (!organization) return { 'authorProfile.slug': slugCondition };
    const alternatives = [{ authorProfiles: { $elemMatch: { organization, slug: slugCondition } } }];
    if (access.allowLegacyRole) {
      alternatives.push({ authorProfiles: { $exists: false }, 'authorProfile.slug': slugCondition });
    }
    return { $or: alternatives };
  };

  const presentAuthor = (user) => ({
    _id: user._id,
    name: user.name,
    updatedAt: user.updatedAt,
    authorProfile: access ? access.authorProfileOf(user) : user.authorProfile,
  });

  const ensureOrganizationSlugIsUnique = async (slug, excludeId) => {
    if (!slug) return;
    const existing = await AdminUser.exists({ ...authorScope(slug), _id: { $ne: excludeId } });
    if (existing) throw new AppError('That author slug is already in use.', 400);
  };

  const splitAuthorProfileFields = (normalized, user) => {
    if (!access?.usesOrganizationAuthorProfiles(user)) return { fields: normalized, profile: null };
    const fields = {};
    const profile = {};
    for (const [key, value] of Object.entries(normalized)) {
      if (key.startsWith('authorProfile.')) profile[key.slice('authorProfile.'.length)] = value;
      else fields[key] = value;
    }
    return { fields, profile: Object.keys(profile).length ? profile : null };
  };

  const writeUser = async (id, fields, profile, options) => {
    if (!profile) return AdminUser.findByIdAndUpdate(id, fields, options);
    await AdminUser.updateOne(
      { _id: id, 'authorProfiles.organization': { $ne: organization } },
      { $push: { authorProfiles: { organization } } },
    );
    const profileFields = Object.fromEntries(
      Object.entries(profile).map(([key, value]) => [`authorProfiles.$[profile].${key}`, value]),
    );
    return AdminUser.findByIdAndUpdate(id, { ...fields, ...profileFields }, {
      ...options,
      arrayFilters: [{ 'profile.organization': organization }],
    });
  };

  const getAdminUsers = async (query = {}) => {
    const conditions = [];
    if (managesMemberships && !access.allowLegacyRole) {
      conditions.push({ $or: [{ 'memberships.organization': access.organization }, { isSuperAdmin: true }] });
    }
    const role = ['admin', 'agent', 'blog-manager', 'support'].includes(query.role) ? query.role : null;
    const organization = managesMemberships && organizationKeys.has(query.organization) ? query.organization : null;

    if (managesMemberships && (role || organization)) {
      conditions.push(membershipFilter({ access, organization, role }));
    } else if (role) {
      conditions.push({ role });
    }
    if (query.status && ['ACTIVE', 'INACTIVE'].includes(query.status)) {
      conditions.push({ status: query.status });
    }

    const search = String(query.search || query.q || '').trim();
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({ $or: [{ name: regex }, { username: regex }, { email: regex }] });
    }

    return AdminUser.find(conditions.length ? { $and: conditions } : {}).sort({ createdAt: -1 });
  };

  const membershipFields = (memberships) => {
    if (!managesMemberships || memberships === undefined) return {};
    const homeRole = memberships.find(({ organization }) => organization === access.organization)?.role;
    return { memberships, ...(homeRole ? { role: homeRole } : {}) };
  };

  const getAdminUserByUsername = async (username) => {
    if (!username) throw new AppError("Please provide an admin user's username", 400);
    const user = await AdminUser.findOne({ username: String(username).trim().toLowerCase() });
    if (!user) throw new AppError('Could not find admin user!', 404);
    return user;
  };

  const createAdminUser = async (payload) => {
    const { memberships, ...fields } = payload;
    const normalized = {
      ...fields,
      ...membershipFields(managesMemberships ? memberships ?? [] : undefined),
      name: String(payload.name || '').trim(),
      username: String(payload.username || '').trim().toLowerCase(),
      email: String(payload.email || '').trim().toLowerCase(),
    };

    await ensureUsernameIsUnique(AdminUser, normalized.username);
    await ensureEmailIsUnique(AdminUser, normalized.email);

    return writeMappingDuplicateKey(() => AdminUser.create(normalized));
  };

  const updateAdminUserByUsername = async (username, payload, currentUser) => {
    if (!username) throw new AppError("Please provide an admin user's username", 400);
    if (payload.password) throw new AppError('Please use /updateMyPassword to change password', 400);

    const existingUser = await AdminUser.findOne({ username: String(username).trim().toLowerCase() });
    if (!existingUser) throw new AppError('Admin user not found.', 404);

    const { memberships, role, ...fields } = payload;
    const normalized = {
      ...fields,
      ...(!managesMemberships && role !== undefined ? { role } : {}),
      ...membershipFields(memberships),
    };
    if (normalized.name !== undefined) normalized.name = String(normalized.name || '').trim();
    if (normalized.email !== undefined) normalized.email = String(normalized.email || '').trim().toLowerCase();

    const nextRole = normalized.role ?? existingUser.role;
    const nextStatus = normalized.status ?? existingUser.status;

    if (existingUser.isSuperAdmin && (nextStatus !== existingUser.status || memberships !== undefined)) {
      throw new AppError('The Super Admin account is protected.', 403);
    }

    const isSelfEdit = Boolean(currentUser) && String(existingUser._id) === String(currentUser._id);
    if (isSelfEdit) {
      if (nextStatus !== existingUser.status) {
        throw new AppError('You cannot change the status of your own account.', 400);
      }
      if (nextRole !== existingUser.role) {
        throw new AppError('You cannot change your own role.', 400);
      }
    }

    await ensureEmailIsUnique(AdminUser, normalized.email, existingUser._id);
    const { fields: userFields, profile } = splitAuthorProfileFields(normalized, existingUser);
    if (profile) await ensureOrganizationSlugIsUnique(profile.slug, existingUser._id);
    else await ensureAuthorSlugIsUnique(AdminUser, normalized['authorProfile.slug'], existingUser._id);
    await ensureLastActiveAdminRemains(AdminUser, {
      userIdToChange: existingUser._id,
      nextRole,
      nextStatus,
    });

    const updated = await writeMappingDuplicateKey(() =>
      writeUser(existingUser._id, userFields, profile, {
        runValidators: true,
        new: true,
      }),
    );
    if (!updated) throw new AppError('Admin user not found.', 404);
    return updated;
  };

  const deleteAdminUserByUsername = async (username, currentUser) => {
    if (!username) throw new AppError('Username is missing.', 400);

    const user = await AdminUser.findOne({ username: String(username).trim().toLowerCase() });
    if (!user) throw new AppError('Admin user not found with that username.', 404);

    if (currentUser && String(user._id) === String(currentUser._id)) {
      throw new AppError('You cannot delete your own admin account.', 400);
    }
    if (user.isSuperAdmin) throw new AppError('The Super Admin account is protected.', 403);

    await ensureLastActiveAdminRemains(AdminUser, {
      userIdToChange: user._id,
      nextRole: 'agent',
      nextStatus: 'INACTIVE',
    });

    const deleted = await AdminUser.findByIdAndDelete(user._id);
    if (!deleted) throw new AppError('Admin user not found with that username.', 404);
    return deleted;
  };

  const updateMyPassword = async (userId, { currentPassword, password, passwordConfirm }) => {
    if (!currentPassword || !password || !passwordConfirm)
      throw new AppError('Please provide currentPassword, password, and passwordConfirm.', 400);
    if (password !== passwordConfirm)
      throw new AppError('Passwords do not match.', 400);
    if (password.length < 8)
      throw new AppError('New password must be at least 8 characters.', 400);

    const user = await AdminUser.findById(userId).select('+password');
    if (!user) throw new AppError('User not found.', 404);

    const isCorrect = await user.correctPassword(currentPassword, user.password);
    if (!isCorrect) throw new AppError('Current password is incorrect.', 401);

    user.password = password;
    await user.save();
    return user;
  };

  const adminSetUserPassword = async (username, { password, passwordConfirm }, currentUser) => {
    if (!username) throw new AppError("Please provide an admin user's username", 400);
    if (!password || !passwordConfirm) throw new AppError('Please provide password and passwordConfirm.', 400);
    if (password !== passwordConfirm) throw new AppError('Passwords do not match.', 400);
    if (password.length < 8) throw new AppError('New password must be at least 8 characters.', 400);

    const user = await AdminUser.findOne({ username: String(username).trim().toLowerCase() });
    if (!user) throw new AppError('Admin user not found.', 404);

    if (currentUser && String(user._id) === String(currentUser._id)) {
      throw new AppError('Use the change-my-password flow to update your own password.', 400);
    }

    user.password = password;
    await user.save();
    return user;
  };

  const getPublicAuthors = async () => {
    const authors = await AdminUser.find({ status: 'ACTIVE', ...authorScope({ $nin: ['', null] }) })
      .select(PUBLIC_AUTHOR_FIELDS)
      .sort({ name: 1 })
      .lean();
    return authors.map(presentAuthor);
  };

  const getPublicAuthorBySlug = async (slug) => {
    const normalized = String(slug || '').trim().toLowerCase();
    if (!normalized) throw new AppError('Please provide an author slug', 400);
    const author = await AdminUser.findOne({ status: 'ACTIVE', ...authorScope(normalized) })
      .select(PUBLIC_AUTHOR_FIELDS)
      .lean();
    if (!author) throw new AppError('Author not found.', 404);
    return presentAuthor(author);
  };

  const getOrganizations = () => ({ managesMemberships, readOnly, organizations, roles: ADMIN_ROLES });

  return { managesMemberships, readOnly, getOrganizations, getAdminUsers, getAdminUserByUsername, createAdminUser, updateAdminUserByUsername, deleteAdminUserByUsername, updateMyPassword, adminSetUserPassword, getPublicAuthors, getPublicAuthorBySlug };
}
