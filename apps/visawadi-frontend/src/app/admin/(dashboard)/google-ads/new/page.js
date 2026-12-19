"use client";

import toast from "react-hot-toast";
import AdminGoogleAdsNewCampaignPage from "@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsNewCampaignPage";
import {
  NEW_CAMPAIGN_OPTIONS,
  NEW_CAMPAIGN_DEFAULTS,
  generateSampleAdCopy,
} from "../../../../../data/googleAdsSample";

export default function NewGoogleAdsCampaignPage() {
  return (
    <AdminGoogleAdsNewCampaignPage
      options={NEW_CAMPAIGN_OPTIONS}
      defaults={NEW_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateSampleAdCopy}
      onCreate={() =>
        toast(
          "Looks good. Sending it to Google comes once the backend is connected.",
        )
      }
    />
  );
}
