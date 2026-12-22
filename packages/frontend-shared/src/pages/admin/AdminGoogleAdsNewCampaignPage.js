'use client';

import AdsCampaignBuilder from '../../components/admin/AdsCampaignBuilder';
import { googleCampaignPlatform } from '../../components/admin/googleCampaignPlatform';

export default function AdminGoogleAdsNewCampaignPage({ basePath = '/admin/google-ads', ...props }) {
  return <AdsCampaignBuilder platform={googleCampaignPlatform} backHref={basePath} backLabel="Google Ads" {...props} />;
}
