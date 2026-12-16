import { useEffect, useRef, useState } from 'react';
import { createOrganizationApi } from './api.js';
import { originOf } from './organizations.js';

export const tabCounters = {
  chats: 'unreadChats',
  tickets: 'pendingDummyTickets',
  hotelBookings: 'pendingHotelBookings',
  limoOrders: 'pendingChauffeurBookings',
};

export function hasPending(counts) {
  return Object.values(counts ?? {}).some((value) => Number(value) > 0);
}

export function usePendingCounts(hubApi, organizations, enabled, refreshKey = null) {
  const [counts, setCounts] = useState({});
  const apis = useRef({ hubApi: null, byKey: {} });
  const keys = organizations.filter(({ key, available }) => available && originOf(key)).map(({ key }) => key).join(',');

  useEffect(() => {
    if (!enabled || !hubApi || !keys) return undefined;
    if (apis.current.hubApi !== hubApi) apis.current = { hubApi, byKey: {} };
    let active = true;
    keys.split(',').forEach((key) => {
      const api = apis.current.byKey[key] ??= createOrganizationApi({ origin: originOf(key), organization: key, hubApi });
      api('/admin-badges')
        .then((result) => { if (active) setCounts((current) => ({ ...current, [key]: result?.data ?? {} })); })
        .catch(() => {});
    });
    return () => { active = false; };
  }, [enabled, hubApi, keys, refreshKey]);

  return counts;
}
