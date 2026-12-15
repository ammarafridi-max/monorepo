import { createOrganizationAccess } from '@travel-suite/auth';

export function createStaffOrganizations({ organizations, home }) {
  const checks = organizations.map((organization) => ({
    ...organization,
    access: createOrganizationAccess({ organization: organization.key, allowLegacyRole: organization.key === home }),
  }));
  return (user) => checks
    .map(({ key, name, access }) => ({ key, name, role: access.roleOf(user) }))
    .filter(({ role }) => role);
}
