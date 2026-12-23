'use client';

import AdminMetaAdsNewCampaignPage from '@travel-suite/frontend-shared/pages/admin/AdminMetaAdsNewCampaignPage';
import { META_CAMPAIGN_DEFAULTS, META_CAMPAIGN_OPTIONS, generateMetaCopy } from '@/data/metaAds';

export default function NewMetaAdsCampaignPage() {
  return (
    <AdminMetaAdsNewCampaignPage
      options={META_CAMPAIGN_OPTIONS}
      defaults={META_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateMetaCopy}
    />
  );
}
