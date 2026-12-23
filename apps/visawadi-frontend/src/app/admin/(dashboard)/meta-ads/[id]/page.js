'use client';

import { use } from 'react';
import AdminMetaAdsEditCampaignPage from '@travel-suite/frontend-shared/pages/admin/AdminMetaAdsEditCampaignPage';
import { META_CAMPAIGN_DEFAULTS, META_CAMPAIGN_OPTIONS, generateMetaCopy } from '@/data/metaAds';

export default function EditMetaAdsCampaignPage({ params }) {
  const { id } = use(params);
  return (
    <AdminMetaAdsEditCampaignPage
      campaignId={id}
      options={META_CAMPAIGN_OPTIONS}
      defaults={META_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateMetaCopy}
    />
  );
}
