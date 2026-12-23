"use client";

import { use } from "react";
import toast from "react-hot-toast";
import AdminGoogleAdsEditCampaignPage from "@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsEditCampaignPage";
import { prepareGoogleImages } from "@travel-suite/frontend-shared/components/admin/adsUploads";
import {
  getGoogleCampaignStructureApi,
  getGoogleCampaignPerformanceApi,
  getGoogleKeywordStatsApi,
  getGoogleSearchTermsApi,
  excludeGoogleSearchApi,
  saveGoogleCampaignApi,
  uploadGoogleImageApi,
} from "@travel-suite/frontend-shared/services/apiGoogleAds";
import {
  NEW_CAMPAIGN_OPTIONS,
  NEW_CAMPAIGN_DEFAULTS,
  generateSampleAdCopy,
} from "@/data/googleAdsSample";

async function save(campaignId, campaign) {
  const id = toast.loading("Uploading images…");
  try {
    const ready = await prepareGoogleImages(
      campaign,
      uploadGoogleImageApi,
      (n, total) => toast.loading(`Uploading ${n} of ${total}…`, { id }),
    );
    toast.loading("Saving to Google…", { id });
    const result = await saveGoogleCampaignApi(campaignId, ready);
    if (result?.warning) toast(result.warning, { id, duration: 10000 });
    else toast.success(result?.changes ? "Saved." : "Nothing to save.", { id });
  } catch (err) {
    toast.error(err.message || "Google did not accept the changes", {
      id,
      duration: 10000,
    });
  }
}

export default function EditGoogleAdsCampaignPage({ params }) {
  const { id } = use(params);
  return (
    <AdminGoogleAdsEditCampaignPage
      campaignId={id}
      loadCampaign={getGoogleCampaignStructureApi}
      loadPerformance={getGoogleCampaignPerformanceApi}
      loadKeywordStats={getGoogleKeywordStatsApi}
      loadSearchTerms={getGoogleSearchTermsApi}
      excludeSearch={excludeGoogleSearchApi}
      onSave={save}
      options={NEW_CAMPAIGN_OPTIONS}
      defaults={NEW_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateSampleAdCopy}
    />
  );
}
