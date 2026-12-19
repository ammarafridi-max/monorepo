'use client';

import AdminGoogleAdsPage from '@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsPage';
import { loadGoogleAdsSample } from '../../../../data/googleAdsSample';

export default function GoogleAdsPage() {
  return <AdminGoogleAdsPage loadOverview={loadGoogleAdsSample} ownSalesNote="Our sales are leads your team marked converted." />;
}
