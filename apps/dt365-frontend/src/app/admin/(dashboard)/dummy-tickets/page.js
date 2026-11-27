'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AdminDummyTicketsPage from '@travel-suite/frontend-shared/pages/admin/AdminDummyTicketsPage';
import { useAdminAuth } from '@travel-suite/frontend-shared/contexts/AdminAuthContext';
import { apiFetch } from '@travel-suite/frontend-shared/services/apiClient';
import OnwardOrders from './OnwardOrders';

export default function Page() {
  const [brand, setBrand] = useState('dt365');
  const { adminUser } = useAdminAuth();
  const { data: access } = useQuery({
    queryKey: ['fulfillment-access', adminUser?._id],
    queryFn: ({ signal }) => apiFetch('/api/admin/fulfillment/access', { signal }),
    enabled: ['admin', 'agent'].includes(adminUser?.role),
    retry: false,
  });

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {access?.onward365 && (
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="ticket-brand" className="font-semibold text-gray-700">Brand</label>
          <select id="ticket-brand" value={brand} onChange={(event) => setBrand(event.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2">
            <option value="dt365">DT365</option>
            <option value="onward365">OnwardTicket365</option>
          </select>
        </div>
      )}
      {brand === 'onward365' && access?.onward365
        ? <OnwardOrders key={adminUser?._id} agent={adminUser} />
        : <AdminDummyTicketsPage />}
    </div>
  );
}
