'use client';

import AdsCampaignEditor from '../../components/admin/AdsCampaignEditor';
import { googleCampaignPlatform } from '../../components/admin/googleCampaignPlatform';
import { googleCampaignTabs } from '../../components/admin/googleCampaignTabs';

export default function AdminGoogleAdsEditCampaignPage({
  basePath = '/admin/google-ads',
  loadKeywordStats,
  loadSearchTerms,
  excludeSearch,
  ...props
}) {
  return (
    <AdsCampaignEditor
      platform={googleCampaignPlatform}
      backHref={basePath}
      backLabel="Google Ads"
      extraTabs={googleCampaignTabs({ campaignId: props.campaignId, loadKeywordStats, loadSearchTerms, excludeSearch })}
      {...props}
    />
  );
}
