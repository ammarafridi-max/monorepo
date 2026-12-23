"use client";

import { use } from "react";
import toast from "react-hot-toast";
import AdminMetaAdsEditCampaignPage from "@travel-suite/frontend-shared/pages/admin/AdminMetaAdsEditCampaignPage";
import { prepareMetaMedia } from "@travel-suite/frontend-shared/components/admin/adsUploads";
import {
  getMetaCampaignStructureApi,
  getMetaCampaignPerformanceApi,
  saveMetaCampaignApi,
  uploadMetaMediaApi,
} from "@travel-suite/frontend-shared/services/apiMetaAds";
import {
  NEW_META_CAMPAIGN_OPTIONS,
  NEW_META_CAMPAIGN_DEFAULTS,
  generateSampleMetaCopy,
} from "../../../../../data/metaAdsSample";

async function save(campaignId, campaign) {
  const id = toast.loading("Uploading images and videos…");
  try {
    const ready = await prepareMetaMedia(
      campaign,
      uploadMetaMediaApi,
      (n, total) => toast.loading(`Uploading ${n} of ${total}…`, { id }),
    );
    toast.loading("Saving to Meta…", { id });
    const result = await saveMetaCampaignApi(campaignId, ready);
    toast.success(result?.changes ? "Saved." : "Nothing to save.", { id });
  } catch (err) {
    toast.error(err.message || "Meta did not accept the changes", {
      id,
      duration: 10000,
    });
  }
}

export default function EditMetaAdsCampaignPage({ params }) {
  const { id } = use(params);
  return (
    <AdminMetaAdsEditCampaignPage
      campaignId={id}
      loadCampaign={getMetaCampaignStructureApi}
      loadPerformance={getMetaCampaignPerformanceApi}
      onSave={save}
      options={NEW_META_CAMPAIGN_OPTIONS}
      defaults={NEW_META_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateSampleMetaCopy}
    />
  );
}
