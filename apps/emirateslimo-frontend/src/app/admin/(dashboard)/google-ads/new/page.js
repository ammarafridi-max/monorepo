'use client';

import AdminGoogleAdsNewCampaignPage from '@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsNewCampaignPage';
import { GOOGLE_CAMPAIGN_DEFAULTS, GOOGLE_CAMPAIGN_OPTIONS, generateGoogleCopy } from '@/data/googleAds';

export default function NewGoogleAdsCampaignPage() {
  return (
    <AdminGoogleAdsNewCampaignPage
      options={GOOGLE_CAMPAIGN_OPTIONS}
      defaults={GOOGLE_CAMPAIGN_DEFAULTS}
      currency="AED"
      onGenerate={generateGoogleCopy}
    />
  );
}
