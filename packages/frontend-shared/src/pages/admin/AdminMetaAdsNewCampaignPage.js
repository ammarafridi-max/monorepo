'use client';

import AdsCampaignBuilder from '../../components/admin/AdsCampaignBuilder';
import { metaCampaignPlatform } from '../../components/admin/metaCampaignPlatform';

export default function AdminMetaAdsNewCampaignPage({ basePath = '/admin/meta-ads', ...props }) {
  return <AdsCampaignBuilder platform={metaCampaignPlatform} backHref={basePath} backLabel="Meta Ads" {...props} />;
}
