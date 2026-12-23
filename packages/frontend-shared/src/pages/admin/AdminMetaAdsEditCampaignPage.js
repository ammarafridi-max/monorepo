'use client';

import AdsCampaignEditor from '../../components/admin/AdsCampaignEditor';
import { metaCampaignPlatform } from '../../components/admin/metaCampaignPlatform';

export default function AdminMetaAdsEditCampaignPage({ basePath = '/admin/meta-ads', ...props }) {
  return <AdsCampaignEditor platform={metaCampaignPlatform} backHref={basePath} backLabel="Meta Ads" {...props} />;
}
