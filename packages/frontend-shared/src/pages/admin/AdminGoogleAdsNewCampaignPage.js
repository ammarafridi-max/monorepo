'use client';

import AdsCampaignBuilder from '../../components/admin/AdsCampaignBuilder';

export default function AdminGoogleAdsNewCampaignPage({ basePath = '/admin/google-ads', ...props }) {
  return <AdsCampaignBuilder backHref={basePath} backLabel="Google Ads" {...props} />;
}
