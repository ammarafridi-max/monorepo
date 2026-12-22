"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import AdminMetaAdsNewCampaignPage from "@travel-suite/frontend-shared/pages/admin/AdminMetaAdsNewCampaignPage";
import {
  createMetaCampaignApi,
  uploadMetaMediaApi,
} from "@travel-suite/frontend-shared/services/apiMetaAds";
import {
  NEW_META_CAMPAIGN_OPTIONS,
  NEW_META_CAMPAIGN_DEFAULTS,
  generateSampleMetaCopy,
} from "../../../../../data/metaAdsSample";

async function uploadAll(campaign, onProgress) {
  const items = campaign.adSets.flatMap((set) => set.ads.flatMap((ad) => ad.media));
  const uploaded = new Map();
  for (const item of items) {
    if (uploaded.has(item.key)) continue;
    onProgress(uploaded.size + 1, items.length);
    uploaded.set(item.key, await uploadMetaMediaApi(item.file));
  }
  return {
    ...campaign,
    adSets: campaign.adSets.map((set) => ({
      ...set,
      ads: set.ads.map((ad) => ({
        ...ad,
        media: ad.media.map((item) => uploaded.get(item.key)),
      })),
    })),
  };
}

export default function NewMetaAdsCampaignPage() {
  const router = useRouter();

  async function create(campaign) {
    const id = toast.loading("Uploading images and videos…");
    try {
      const ready = await uploadAll(campaign, (n, total) =>
        toast.loading(`Uploading ${n} of ${total}…`, { id }),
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
