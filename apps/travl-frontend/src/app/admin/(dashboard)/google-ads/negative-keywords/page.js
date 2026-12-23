"use client";

import AdminGoogleAdsNegativeKeywordsPage from "@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsNegativeKeywordsPage";
import {
  createGoogleNegativeListApi,
  deleteGoogleNegativeListApi,
  getGoogleNegativesApi,
  saveGoogleCampaignNegativesApi,
  saveGoogleNegativeListApi,
} from "@travel-suite/frontend-shared/services/apiGoogleAds";

const actions = {
  createList: createGoogleNegativeListApi,
  saveList: saveGoogleNegativeListApi,
  deleteList: deleteGoogleNegativeListApi,
  saveCampaign: saveGoogleCampaignNegativesApi,
};

export default function GoogleAdsNegativeKeywordsPage() {
  return (
    <AdminGoogleAdsNegativeKeywordsPage
      loadNegatives={getGoogleNegativesApi}
      actions={actions}
    />
  );
}
