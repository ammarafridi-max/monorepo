'use client';
import { useQuery } from '@tanstack/react-query';
import { getAdminUserOrganizationsApi } from '../../services/apiAdminUsers.js';

export function useAdminUserOrganizations() {
  const { data: access, isLoading: isLoadingAccess } = useQuery({
    queryKey: ['admin-users', 'organizations'],
    queryFn: getAdminUserOrganizationsApi,
    staleTime: 5 * 60_000,
  });

  return { access, isLoadingAccess };
}
