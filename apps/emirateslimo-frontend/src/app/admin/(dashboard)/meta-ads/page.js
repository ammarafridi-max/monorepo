"use client";

import AdminMetaAdsPage from "@travel-suite/frontend-shared/pages/admin/AdminMetaAdsPage";
import {
  getMetaAdsOverviewApi,
  metaCampaignActions,
} from "@travel-suite/frontend-shared/services/apiMetaAds";

export default function MetaAdsPage() {
  return (
    <AdminMetaAdsPage
      loadOverview={getMetaAdsOverviewApi}
      actions={metaCampaignActions}
      ownSalesNote="Our sales are paid bookings that came from the ad."
    />
  );
}
