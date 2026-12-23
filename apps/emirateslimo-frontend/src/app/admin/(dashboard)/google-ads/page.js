"use client";

import AdminGoogleAdsPage from "@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsPage";
import {
  getGoogleAdsOverviewApi,
  googleCampaignActions,
} from "@travel-suite/frontend-shared/services/apiGoogleAds";

export default function GoogleAdsPage() {
  return (
    <AdminGoogleAdsPage
      loadOverview={getGoogleAdsOverviewApi}
      actions={googleCampaignActions}
      ownSalesNote="Our sales are paid bookings that came from the ad."
    />
  );
}
