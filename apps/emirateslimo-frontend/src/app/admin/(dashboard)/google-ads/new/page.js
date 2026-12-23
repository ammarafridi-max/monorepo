"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import AdminGoogleAdsNewCampaignPage from "@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsNewCampaignPage";
import { prepareGoogleImages } from "@travel-suite/frontend-shared/components/admin/adsUploads";
import {
  createGoogleCampaignApi,
  uploadGoogleImageApi,
} from "@travel-suite/frontend-shared/services/apiGoogleAds";
import {
  NEW_CAMPAIGN_OPTIONS,
  NEW_CAMPAIGN_DEFAULTS,
  generateSampleAdCopy,
} from "@/data/googleAdsSample";

export default function NewGoogleAdsCampaignPage() {
  const router = useRouter();

  async function create(campaign) {
    const id = toast.loading("Uploading images…");
    try {
      const ready = await prepareGoogleImages(
        campaign,
        uploadGoogleImageApi,
        (n, total) => toast.loading(`Uploading ${n} of ${total}…`, { id }),
      );
      toast.loading("Creating the campaign in Google…", { id });
      const result = await createGoogleCampaignApi(ready);
      if (result?.warning) toast(result.warning, { id, duration: 10000 });
      else
        toast.success("Created and paused. Turn it on when you are ready.", {
          id,
        });
      router.push("/admin/google-ads");
    } catch (err) {
      toast.error(err.message || "Google did not accept the campaign", { id });
    }
  }

  return (
    <AdminGoogleAdsNewCampaignPage
      options={NEW_CAMPAIGN_OPTIONS}
      defaults={NEW_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateSampleAdCopy}
      onCreate={create}
    />
  );
}
