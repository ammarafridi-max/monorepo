const EMPTY_AUTHOR_PROFILE = Object.freeze({
  slug: '', jobTitle: '', bio: '', credentials: [], expertise: [], avatarUrl: '', sameAs: [],
});

export function createOrganizationAccess({ organization, allowLegacyRole = true } = {}) {
  const roleOf = (user) => {
    if (!user || user.status === 'INACTIVE') return null;
    if (!organization) return user.role;
    if (user.isSuperAdmin) return 'admin';
    if (Array.isArray(user.memberships)) {
      return user.memberships.find((membership) => membership.organization === organization)?.role ?? null;
    }
    return allowLegacyRole ? user.role : null;
  };

  const memberships = (user) => {
    if (Array.isArray(user?.memberships)) {
      return user.memberships.map(({ organization: key, role }) => ({ organization: key, role }));
    }
    return organization && allowLegacyRole && user?.role ? [{ organization, role: user.role }] : [];
  };

  const usesOrganizationAuthorProfiles = (user) =>
    Boolean(organization) && (!allowLegacyRole || Array.isArray(user?.authorProfiles));

  const authorProfileOf = (user) => {
    if (usesOrganizationAuthorProfiles(user)) {
      const entry = user.authorProfiles?.find((profile) => profile.organization === organization);
      if (!entry) return { ...EMPTY_AUTHOR_PROFILE };
      const { organization: _key, ...profile } = entry.toObject ? entry.toObject() : entry;
      return { ...EMPTY_AUTHOR_PROFILE, ...profile };
    }
    const legacy = user?.authorProfile?.toObject ? user.authorProfile.toObject() : user?.authorProfile;
    return { ...EMPTY_AUTHOR_PROFILE, ...legacy };
  };

  return { organization, allowLegacyRole, roleOf, memberships, usesOrganizationAuthorProfiles, authorProfileOf };
}
