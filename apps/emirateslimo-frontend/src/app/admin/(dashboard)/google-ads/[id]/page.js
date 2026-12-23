'use client';

import { use } from 'react';
import AdminGoogleAdsEditCampaignPage from '@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsEditCampaignPage';
import { GOOGLE_CAMPAIGN_DEFAULTS, GOOGLE_CAMPAIGN_OPTIONS, generateGoogleCopy } from '@/data/googleAds';

export default function EditGoogleAdsCampaignPage({ params }) {
  const { id } = use(params);
  return (
    <AdminGoogleAdsEditCampaignPage
      campaignId={id}
      options={GOOGLE_CAMPAIGN_OPTIONS}
      defaults={GOOGLE_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateGoogleCopy}
    />
  );
}
