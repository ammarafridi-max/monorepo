"use client";

import { Megaphone } from "lucide-react";
import AdminAllAdsPage from "@travel-suite/frontend-shared/pages/admin/AdminAllAdsPage";
import GoogleAdsIcon from "@travel-suite/frontend-shared/components/admin/GoogleAdsIcon";
import MetaIcon from "@travel-suite/frontend-shared/components/admin/MetaIcon";
import {
  fromCampaignOverview,
  fromOpenAIOverview,
  withinDays,
} from "@travel-suite/frontend-shared/components/admin/adsSources";
import { getGoogleAdsOverviewApi } from "@travel-suite/frontend-shared/services/apiGoogleAds";
import { getMetaAdsOverviewApi } from "@travel-suite/frontend-shared/services/apiMetaAds";
import { getOpenAIAdsOverviewApi } from "@travel-suite/frontend-shared/services/apiOpenAIAds";

const SOURCES = [
  {
    key: "google",
    name: "Google Ads",
    icon: GoogleAdsIcon,
    href: "/admin/google-ads",
    load: async (range) => fromCampaignOverview(await getGoogleAdsOverviewApi(range)),
  },
  {
    key: "meta",
    name: "Meta Ads",
    icon: MetaIcon,
    href: "/admin/meta-ads",
    load: async (range) => fromCampaignOverview(await getMetaAdsOverviewApi(range)),
  },
  {
    key: "chatgpt",
    name: "ChatGPT Ads",
    icon: Megaphone,
    href: "/admin/chatgpt-ads",
    load: async (range) => fromOpenAIOverview(await getOpenAIAdsOverviewApi(withinDays(range, 90))),
  },
];

export default function AllAdsPage() {
  return <AdminAllAdsPage sources={SOURCES} ownSalesNote="Our sales are paid bookings that came from the ad." />;
}
