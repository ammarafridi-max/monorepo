export function createInboxOrganizations({ access, current, names }) {
  return (user) => {
    const memberships = access.memberships(user);
    const listed = memberships.some(({ organization }) => organization === current)
      ? memberships
      : [{ organization: current, role: access.roleOf(user) }, ...memberships];
    return listed
      .filter(({ organization }) => names[organization])
      .map(({ organization, role }) => ({
        key: organization,
        name: names[organization],
        role: organization === current ? access.roleOf(user) : role,
        inbox: organization === current,
      }));
  };
}
