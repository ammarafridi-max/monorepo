"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import AdminMetaAdsNewCampaignPage from "@travel-suite/frontend-shared/pages/admin/AdminMetaAdsNewCampaignPage";
import { prepareMetaMedia } from "@travel-suite/frontend-shared/components/admin/adsUploads";
import {
  createMetaCampaignApi,
  uploadMetaMediaApi,
} from "@travel-suite/frontend-shared/services/apiMetaAds";
import {
  NEW_META_CAMPAIGN_OPTIONS,
  NEW_META_CAMPAIGN_DEFAULTS,
  generateSampleMetaCopy,
} from "../../../../../data/metaAdsSample";

export default function NewMetaAdsCampaignPage() {
  const router = useRouter();

  async function create(campaign) {
    const id = toast.loading("Uploading images and videos…");
    try {
      const ready = await prepareMetaMedia(
        campaign,
        uploadMetaMediaApi,
        (n, total) => toast.loading(`Uploading ${n} of ${total}…`, { id }),
      );
      toast.loading("Creating the campaign in Meta…", { id });
      await createMetaCampaignApi(ready);
      toast.success("Created and paused. Turn it on when you are ready.", {
        id,
      });
      router.push("/admin/meta-ads");
    } catch (err) {
      toast.error(err.message || "Meta did not accept the campaign", { id });
    }
  }

  return (
    <AdminMetaAdsNewCampaignPage
      options={NEW_META_CAMPAIGN_OPTIONS}
      defaults={NEW_META_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateSampleMetaCopy}
      onCreate={create}
    />
  );
}
