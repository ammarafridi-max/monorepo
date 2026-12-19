'use client';

import AdminMetaAdsPage from '@travel-suite/frontend-shared/pages/admin/AdminMetaAdsPage';
import { loadMetaAdsSample } from '../../../../data/metaAdsSample';

export default function MetaAdsPage() {
  return <AdminMetaAdsPage loadOverview={loadMetaAdsSample} ownSalesNote="Our sales are leads your team marked converted." />;
}
