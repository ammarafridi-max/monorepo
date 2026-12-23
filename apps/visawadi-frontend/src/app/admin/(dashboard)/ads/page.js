'use client';

import AdminAllAdsPage from '@travel-suite/frontend-shared/pages/admin/AdminAllAdsPage';
import { AD_SOURCES } from '@travel-suite/frontend-shared/components/admin/adsSources';

const SOURCES = [AD_SOURCES.meta, AD_SOURCES.chatgpt];

export default function AllAdsPage() {
  return <AdminAllAdsPage sources={SOURCES} ownSalesNote="Our sales are leads your team marked converted." />;
}
